import { createHash } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';
import { afterEach, describe, expect, it } from 'vitest';
import { FixedDiceSource, MODULE_GREYSTONE_RUINS, MODULE_MIDNIGHT_DORM_404, type WorldState } from '@tavern/core';
import { exportCampaignArchive, importCampaignArchive } from '../src/db/archive.js';
import { createServerApp } from '../src/app.js';

const PNG_1X1 = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360000000020001e221bc330000000049454e44ae426082',
  'hex'
);

const tempDirs: string[] = [];
afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    rmSync(dir, { recursive: true, force: true });
  }
});

function makeTempDb(): string {
  const dir = mkdtempSync(join(tmpdir(), 'trpg-archive-test-'));
  tempDirs.push(dir);
  return join(dir, 'test.db');
}

describe('v1.0 .trpgarchive full campaign export & restore', () => {
  it('remaps private recipients, snapshots, branch edits and choices on repeated restores', async () => {
    const { app, repo, orchestrator } = await createServerApp({ dbPath: ':memory:' });
    try {
      const camp = repo.createCampaignFromModule({ modulePack: MODULE_MIDNIGHT_DORM_404, mode: 'human_gm' });
      const target = repo.getSeats(camp.id).find(s => s.role === 'player' && !s.claimedBy)!;
      const root = repo.getBranch(camp.activeBranchId)!.headRevisionId;
      const opening = repo.getNarrationsForRevision(root)[0];
      repo.forkBranch({ campaignId: camp.id, sourceBranchId: camp.activeBranchId, fromRevisionId: root });
      repo.updateNarrationContent(camp.id, opening.id, '分支校对');
      const active = repo.getCampaign(camp.id)!.activeBranchId;
      for (const [actionType, payload] of [
        ['WHISPER', { text: '密语' }],
        ['REQUEST_CHECK', { skillName: '侦查' }],
        ['SHARE_HANDOUT', { handoutId: 'letter', title: '信件' }],
        ['REVEAL_CLUE', { clueId: 'secret', title: '暗号', summary: '私有线索' }]
      ] as const) {
        const response = await app.inject({
          method: 'POST', url: `/api/campaigns/${camp.id}/turns`,
          payload: { branchId: active, expectedRevisionId: repo.getBranch(active)!.headRevisionId,
            directCommand: { actionType, seatRole: 'gm', payload: { ...payload, targetSeatId: target.id } } }
        });
        expect(response.statusCode).toBe(200);
      }
      const checkAll = await app.inject({
        method: 'POST', url: `/api/campaigns/${camp.id}/turns`,
        payload: { branchId: active, expectedRevisionId: repo.getBranch(active)!.headRevisionId,
          directCommand: { actionType: 'REQUEST_CHECK', seatRole: 'gm', payload: { targetSeatId: 'all', skillName: '聆听' } } }
      });
      expect(checkAll.statusCode).toBe(200);
      const { bytes } = exportCampaignArchive(repo, camp.id);
      const ids = new Set([camp.id]);
      for (let i = 0; i < 2; i++) {
        const restored = importCampaignArchive(repo, bytes);
        ids.add(restored.id);
        const view = orchestrator.getCampaignView(restored.id, undefined, 'gm');
        const recipient = view.seats.find(s => s.actorId === target.actorId)!;
        expect(recipient.id).not.toBe(target.id);
        expect(view.timeline[0].activeNarration?.content).toBe('分支校对');
        const main = view.branches.find(b => !b.parentBranchId)!;
        expect(orchestrator.getCampaignView(restored.id, main.id, 'gm').timeline[0].activeNarration?.content).toBe(opening.content);
        const events = view.timeline.flatMap(turn => turn.events);
        expect(events.at(-1)?.payload.targetSeatId).toBe('all');
        expect(events.filter(e => e.payload.targetSeatId === recipient.id)).toHaveLength(4);
        expect(events.find(e => e.eventType === 'PRIVATE_MESSAGE_SENT')?.payload.senderSeatId).toBe(view.seats.find(s => s.role === 'gm')!.id);
        expect(view.projectedState.handouts?.[0].visibleSeatId).toBe(recipient.id);
        expect(view.projectedState.discoveredClues[0].visibleSeatId).toBe(recipient.id);
      }
      expect(ids.size).toBe(3);
    } finally {
      await app.close();
    }
  });

  it('replays a legacy D&D snapshot without map, scenario tracks, spell slots or temporary HP', async () => {
    const { app, repo, orchestrator } = await createServerApp({ dbPath: ':memory:' });
    try {
      const camp = repo.createCampaignFromModule({ modulePack: MODULE_GREYSTONE_RUINS, mode: 'human_gm' });
      const root = repo.getBranch(camp.activeBranchId)!.headRevisionId;
      const state: WorldState = repo.reconstructStateAtRevision(camp, root).state;
      delete state.tacticalMap;
      delete state.clocks;
      delete state.npcTracks;
      for (const actor of Object.values(state.investigators)) {
        delete actor.spellSlots;
        delete actor.tempHp;
      }
      repo.db.prepare('UPDATE snapshots SET state_json = ? WHERE revision_id = ?').run(JSON.stringify(state), root);
      const result = await app.inject({
        method: 'POST', url: `/api/campaigns/${camp.id}/turns`,
        payload: { branchId: camp.activeBranchId, expectedRevisionId: root, input: '/rest long' }
      });
      expect(result.body).toContain('REST_TAKEN');
      const restored = importCampaignArchive(repo, exportCampaignArchive(repo, camp.id).bytes);
      const view = orchestrator.getCampaignView(restored.id).projectedState;
      expect(view).toEqual(orchestrator.getCampaignView(camp.id).projectedState);
      expect(view.clocks).toBeUndefined();
      expect(Object.values(view.investigators)[0].spellSlots).toBeUndefined();
    } finally {
      await app.close();
    }
  });

  it('rejects broken links, mismatched snapshots and late uniqueness failures atomically', async () => {
    const { app, repo } = await createServerApp({ dbPath: ':memory:' });
    try {
      const camp = repo.createCampaignFromModule({ modulePack: MODULE_MIDNIGHT_DORM_404, mode: 'human_gm' });
      const envelope = JSON.parse(gunzipSync(exportCampaignArchive(repo, camp.id).bytes).toString());
      const original = JSON.parse(envelope.payloadJson);
      const root = original.revisions[0];
      const branch = original.branches[0];
      const child = { ...root, id: 'child', parent_revision_id: root.id, seq_no: 1 };
      const advance = {
        id: 'advance', revision_id: child.id, seq_in_rev: 0, event_type: 'CLOCK_ADVANCED',
        visibility: 'public', visible_seat_id: null, created_at: root.created_at,
        payload_json: JSON.stringify({ clockId: 'clk_campus_patrol', visibility: 'public', current: 1, max: 6 })
      };
      const count = () => ['campaigns', 'characters', 'seats', 'revisions', 'branches', 'snapshots', 'narrations', 'lore_entries']
        .map(table => repo.db.prepare(`SELECT count(*) AS count FROM ${table}`).get()!.count);
      const before = count();
      for (const change of [
        { branches: [{ ...branch, head_revision_id: child.id }], revisions: [root, child], events: [advance] },
        { branches: [{ ...branch, parent_branch_id: 'missing' }] },
        { revisions: [root, { ...root, id: 'orphan', parent_revision_id: root.id, seq_no: 1 }] },
        { revisions: [{ ...root, parent_revision_id: root.id }] },
        { branchTextEdits: [{ branch_id: branch.id, revision_id: root.id, record_id: 'missing', content: '校对' }] },
        { branchNarrationChoices: [{ ...original.branchNarrationChoices[0], narration_id: 'missing' }] },
        { campaign: { ...original.campaign, ruleset_pack_id: 'dnd5e-subset' } },
        { snapshots: [{ ...original.snapshots[0], state_json: '{}' }] },
        { snapshots: [...original.snapshots, original.snapshots[0]] },
        { loreEntries: [...original.loreEntries, original.loreEntries[0]] }
      ]) {
        const payloadJson = JSON.stringify({ ...original, ...change });
        const sha256 = createHash('sha256').update(payloadJson).digest('hex');
        const response = await app.inject({
          method: 'POST', url: '/api/campaigns/import-archive', headers: { 'content-type': 'application/octet-stream' },
          payload: gzipSync(JSON.stringify({ ...envelope, payloadJson, sha256 }))
        });
        expect(response.statusCode).toBe(400);
        expect(response.body).not.toMatch(/sqlite|constraint|stack|payloadJson/i);
        expect(count()).toEqual(before);
        expect(repo.getCampaign(camp.id)).toEqual(camp);
      }
    } finally {
      await app.close();
    }
  });

  it('exports and restores campaign with branches, text edits, hidden clues, and map assets with 100% replay parity', async () => {
    const dbA = makeTempDb();
    const dbB = makeTempDb();
    const srvA = await createServerApp({ dbPath: dbA, rng: new FixedDiceSource({ d100Results: [15] }) });
    const srvB = await createServerApp({ dbPath: dbB });

    try {
      const camp = srvA.repo.createCampaignFromModule({ modulePack: MODULE_MIDNIGHT_DORM_404, mode: 'ai_gm' });
      const room = srvA.repo.getCampaignRoom(camp.id);
      const guestSeat = srvA.repo.getSeats(camp.id).find((s) => s.role === 'player' && !s.claimedBy)!;
      const joined = await srvA.app.inject({
        method: 'POST',
        url: '/api/rooms/join',
        payload: { roomCode: room.roomCode, playerName: '访客', seatId: guestSeat.id }
      });
      expect(joined.statusCode).toBe(200);
      const guestToken = (joined.json() as { token: string }).token;

      // Upload tactical map asset & attach map + hidden monster token
      const up = await srvA.app.inject({
        method: 'POST',
        url: `/api/campaigns/${camp.id}/assets`,
        headers: { 'content-type': 'image/png' },
        payload: PNG_1X1
      });
      expect(up.statusCode).toBe(200);
      const { assetId } = up.json() as { assetId: string };

      const head = () => srvA.repo.getBranch(camp.activeBranchId)!.headRevisionId;
      await srvA.app.inject({
        method: 'POST',
        url: `/api/campaigns/${camp.id}/turns`,
        payload: {
          branchId: camp.activeBranchId,
          expectedRevisionId: head(),
          directCommand: {
            actionType: 'SET_TACTICAL_MAP',
            seatRole: 'gm',
            payload: {
              assetId,
              width: 640,
              height: 480,
              grid: { enabled: true, size: 64, unitLabel: '米', unitScale: 1.5, offsetX: 0, offsetY: 0 },
              reset: true
            }
          }
        }
      });

      await srvA.app.inject({
        method: 'POST',
        url: `/api/campaigns/${camp.id}/turns`,
        payload: {
          branchId: camp.activeBranchId,
          expectedRevisionId: head(),
          directCommand: {
            actionType: 'UPSERT_MAP_TOKEN',
            seatRole: 'gm',
            payload: { id: 'tok_ghost', label: '回声体', kind: 'monster', x: 120, y: 120, size: 1, color: '#ad4840', hidden: true, locked: false }
          }
        }
      });

      // Play a turn and edit opening narration on active branch
      await srvA.app.inject({
        method: 'POST',
        url: `/api/campaigns/${camp.id}/turns`,
        payload: { branchId: camp.activeBranchId, expectedRevisionId: head(), input: '走进值班室检查登记簿' }
      });
      const origView = srvA.orchestrator.getCampaignView(camp.id, undefined, 'gm');
      const openNarId = origView.timeline[0].activeNarration!.id;
      srvA.repo.updateNarrationContent(camp.id, openNarId, '校对后的开场白');
      const origGmViewAfterEdit = srvA.orchestrator.getCampaignView(camp.id, undefined, 'gm');

      // Guest cannot export or import archives (403)
      const guestExport = await srvA.app.inject({
        method: 'GET',
        url: `/api/campaigns/${camp.id}/archive`,
        headers: { 'x-seat-token': guestToken }
      });
      expect(guestExport.statusCode).toBe(403);

      // Host exports archive
      const expRes = await srvA.app.inject({
        method: 'GET',
        url: `/api/campaigns/${camp.id}/archive`
      });
      expect(expRes.statusCode).toBe(200);
      const archiveBuf = expRes.rawPayload;
      expect(archiveBuf.length).toBeGreaterThan(100);

      // Guest cannot import
      const guestImport = await srvA.app.inject({
        method: 'POST',
        url: '/api/campaigns/import-archive',
        headers: { 'x-seat-token': guestToken, 'content-type': 'application/octet-stream' },
        payload: archiveBuf
      });
      expect(guestImport.statusCode).toBe(403);

      // Tampered checksum rejected with 400
      const envObj = JSON.parse(gunzipSync(archiveBuf).toString('utf8')) as { sha256: string; payloadJson: string };
      envObj.payloadJson = envObj.payloadJson.replace('校对后的开场白', '篡改内容');
      const tampered = gzipSync(Buffer.from(JSON.stringify(envObj), 'utf8'));
      const tamperRes = await srvA.app.inject({
        method: 'POST',
        url: '/api/campaigns/import-archive',
        headers: { 'content-type': 'application/octet-stream' },
        payload: tampered
      });
      expect(tamperRes.statusCode).toBe(400);

      // Malformed gzip rejected with 400
      const badRes = await srvA.app.inject({
        method: 'POST',
        url: '/api/campaigns/import-archive',
        headers: { 'content-type': 'application/octet-stream' },
        payload: Buffer.from('not-a-gzip-archive')
      });
      expect(badRes.statusCode).toBe(400);

      // Import into SAME database (no ID collision, original untouched) AND fresh database B
      const impSame = await srvA.app.inject({
        method: 'POST',
        url: '/api/campaigns/import-archive',
        headers: { 'content-type': 'application/octet-stream' },
        payload: archiveBuf
      });
      expect(impSame.statusCode).toBe(200);
      const sameCamp = (impSame.json() as { campaign: { id: string } }).campaign;
      expect(sameCamp.id).not.toBe(camp.id);

      const impFresh = await srvB.app.inject({
        method: 'POST',
        url: '/api/campaigns/import-archive',
        headers: { 'content-type': 'application/octet-stream' },
        payload: archiveBuf
      });
      expect(impFresh.statusCode).toBe(200);
      const freshCamp = (impFresh.json() as { campaign: { id: string } }).campaign;

      const freshGmView = srvB.orchestrator.getCampaignView(freshCamp.id, undefined, 'gm');
      expect(freshGmView.timeline[0].activeNarration?.content).toBe('校对后的开场白');
      expect(freshGmView.projectedState.discoveredClues).toEqual(origGmViewAfterEdit.projectedState.discoveredClues);
      expect(freshGmView.projectedState.scene).toEqual(origGmViewAfterEdit.projectedState.scene);
      expect(freshGmView.projectedState.tacticalMap?.tokens).toEqual(origGmViewAfterEdit.projectedState.tacticalMap?.tokens);

      // Remapped asset is fetchable under new campaign ID
      const newAssetId = freshGmView.projectedState.tacticalMap!.assetId!;
      expect(newAssetId).not.toBe(assetId);
      const assetFetch = await srvB.app.inject({
        method: 'GET',
        url: `/api/campaigns/${freshCamp.id}/assets/${newAssetId}`
      });
      expect(assetFetch.statusCode).toBe(200);
      expect(assetFetch.rawPayload.equals(PNG_1X1)).toBe(true);
    } finally {
      await srvA.app.close();
      await srvB.app.close();
    }
  });
});
