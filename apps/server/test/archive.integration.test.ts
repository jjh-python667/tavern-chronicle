import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';
import { afterEach, describe, expect, it } from 'vitest';
import { FixedDiceSource, MODULE_MIDNIGHT_DORM_404 } from '@tavern/core';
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
