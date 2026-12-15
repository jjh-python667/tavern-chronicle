import { assembleContext, projectWorldStateForAudience } from '@tavern/core';
import { expect, it } from 'vitest';
import { createServerApp } from '../src/app.js';
import { exportCampaignArchive, importCampaignArchive } from '../src/db/archive.js';

async function setup() {
  const { app, repo, orchestrator } = await createServerApp({ dbPath: ':memory:' });
  const { campaign } = (await app.inject({ method: 'POST', url: '/api/modules/mod_celadon_pawnshop/launch',
    payload: { mode: 'human_gm', playStyle: 'classic' } })).json();
  const id = campaign.id;
  const branchId = campaign.activeBranchId;
  const view = (seat?: string) => orchestrator.getCampaignView(id, branchId, 'player', seat);
  const players = view().seats.filter(s => s.role === 'player');
  const actors = Object.values(view().projectedState.investigators);
  const turn = async (args: Record<string, unknown>, token?: string) => {
    const r = await app.inject({ method: 'POST', url: '/api/campaigns/' + id + '/turns',
      headers: token ? { 'x-seat-token': token } : {},
      payload: { branchId, expectedRevisionId: repo.getBranch(branchId)!.headRevisionId, ...args } });
    expect(r.statusCode, r.body).toBe(200);
    expect(r.body).not.toContain('event: error');
    return r.body;
  };
  const gm = (actionType: string, payload: Record<string, unknown>) =>
    turn({ directCommand: { actionType, seatRole: 'gm', payload } });
  const log = (format: 'markdown' | 'html') => orchestrator.exportSessionLog(id, branchId, 'public_narrator', undefined, format).body;
  return { app, repo, orchestrator, id, actors, players, view, gm, turn, log };
}

it('promotes private clues to public text across seats, ledger state, logs and restored archive', async () => {
  const { app, repo, orchestrator, id, actors, players, view, gm, log } = await setup();
  try {
    const clueId = 'clue_cp_ledger';
    await gm('REVEAL_CLUE', { clueId, title: '单席密文', summary: '单席备注', targetSeatId: players[0].id });
    await gm('REVEAL_CLUE', { clueId: 'extra', title: '另一条', summary: '无关' });
    const privateAttempt = await app.inject({ method: 'POST', url: '/api/campaigns/' + id + '/turns',
      payload: { branchId: view().activeBranch.id, expectedRevisionId: view().activeBranch.headRevisionId,
        directCommand: { actionType: 'SUBMIT_DEDUCTION', seatRole: 'gm',
          payload: { actorId: actors[0].id, clueIds: [clueId, 'extra'] } } } });
    expect(privateAttempt.body).toContain('公开');
    expect(JSON.stringify(view('other'))).not.toContain('单席密文');
    for (const cid of ['clue_cp_tally', 'clue_cp_opera']) {
      await gm('REVEAL_CLUE', { clueId: cid, title: cid, summary: '公开' });
    }
    await gm('SUBMIT_DEDUCTION', { actorId: actors[0].id, clueIds: ['clue_cp_tally', 'clue_cp_opera'] });
    const title = '错位莲花机括的归位法';
    for (const v of [view(players[0].id), view('other'), orchestrator.getCampaignView(id, undefined, 'gm')]) {
      expect.soft(v.projectedState.discoveredClues.filter(c => c.id === clueId)).toMatchObject([{ title }]);
      expect(v.loreEntries.some(l => l.unlockClueId === clueId)).toBe(true);
    }
    for (const f of ['markdown', 'html'] as const) {
      expect.soft(log(f)).toContain(title);
      expect(log(f)).not.toContain('单席备注');
    }
    const history = repo.reconstructStateAtRevision(view().campaign, view().activeBranch.headRevisionId);
    const ctx = assembleContext({
      campaign: view().campaign, projectedState: projectWorldStateForAudience(history.state, 'public_narrator'),
      revisionChain: history.ancestry, allAncestryEvents: history.allEvents,
      activeNarrationsByRevision: {}, loreEntries: repo.getLoreEntries(id), audience: 'public_narrator',
      purpose: 'narrate', tokenLimit: 32768, maxOutputTokens: 1024
    });
    expect(ctx.telemetry.loreTriggerReasons).toContainEqual(expect.objectContaining({ reason: '本回合公开' }));
    expect(JSON.stringify(ctx.messages)).toContain('SECRET_CP_LEDGER');
    expect(JSON.stringify(ctx.messages)).not.toContain('单席备注');
    const restored = importCampaignArchive(repo, exportCampaignArchive(repo, id).bytes);
    expect(orchestrator.getCampaignView(restored.id).projectedState).toEqual(view().projectedState);
  } finally { await app.close(); }
});

it('hides blackout details in turn frames, player state and logs until reveal', async () => {
  const { app, view, gm, log } = await setup();
  try {
    const frame = await gm('DRAW_DESTINY', { cardId: 'coc_cp_lantern_out', visibility: 'gm_only' });
    for (const output of [frame, JSON.stringify(view()), log('html'), log('markdown')]) {
      expect(output).not.toMatch(/穿堂冷风吹灭|coc_cp_lantern_out|listen_opera|triggersDarkness/);
    }
    expect(view().projectedState.sceneDarkness).toBeFalsy();
    await gm('REVEAL_DESTINY_EVENT', {});
    expect(view().projectedState.sceneDarkness).toBe(true);
    expect(log('markdown')).toContain('穿堂冷风吹灭');
  } finally { await app.close(); }
});

it('routes host text to selected actor and pins guest retries to their own seat', async () => {
  const { app, repo, id, actors, turn, view } = await setup();
  try {
    await turn({ input: '我来接手', actingActorId: actors[1].id });
    expect.soft(view().timeline.at(-1)?.events[0].payload.actorId).toBe(actors[1].id);
    const { seat, token } = (await app.inject({ method: 'POST', url: '/api/rooms/join',
      payload: { roomCode: repo.getCampaignRoom(id).roomCode, playerName: '访客' } })).json();
    const args = { input: '我在这里', actingActorId: actors.find(a => a.id !== seat.actorId)!.id, action_id: 'v21-retry' };
    await turn(args, token);
    await turn(args, token);
    const events = view().timeline.flatMap(t => t.events).filter(e => e.payload.text === args.input);
    expect(events).toHaveLength(1);
    expect(events[0].payload.actorId).toBe(seat.actorId);
  } finally { await app.close(); }
});

it('restores an old snapshot that retained the private copy after a public deduction', async () => {
  const { app, repo, orchestrator, id, actors, players, view, gm } = await setup();
  try {
    const clueId = 'clue_cp_ledger';
    await gm('REVEAL_CLUE', { clueId, title: '单席密文', summary: '单席备注', targetSeatId: players[0].id });
    const legacyClue = view().projectedState.discoveredClues[0];
    for (const cid of ['clue_cp_tally', 'clue_cp_opera']) {
      await gm('REVEAL_CLUE', { clueId: cid, title: cid, summary: '公开' });
    }
    await gm('SUBMIT_DEDUCTION', { actorId: actors[0].id, clueIds: ['clue_cp_tally', 'clue_cp_opera'] });
    await gm('REVEAL_CLUE', { clueId: 'extra', title: '另一条', summary: '无关' });
    const head = view().activeBranch.headRevisionId;
    const old = orchestrator.getCampaignView(id, undefined, 'gm').projectedState;
    old.discoveredClues[0] = legacyClue;
    repo.db.prepare('UPDATE snapshots SET state_json = ? WHERE revision_id = ?').run(JSON.stringify(old), head);
    expect.soft(orchestrator.getCampaignView(id, undefined, 'gm').projectedState.discoveredClues[0].visibleSeatId).toBeNull();
    const restored = importCampaignArchive(repo, exportCampaignArchive(repo, id).bytes);
    expect(orchestrator.getCampaignView(restored.id, undefined, 'gm').projectedState.discoveredClues[0].title).toBe('错位莲花机括的归位法');
  } finally { await app.close(); }
});

it('allows a guest to light their own lamp once and rejects GM impersonation', async () => {
  const { app, repo, id, players, turn, view, gm } = await setup();
  try {
    const seat = players[0];
    repo.releaseSeat(id, seat.id);
    const actor = view().projectedState.investigators[seat.actorId!];
    const lamp = actor.gear!.find(g => g.effect.type === 'clear_darkness')!;
    const join = await app.inject({ method: 'POST', url: '/api/rooms/join',
      payload: { roomCode: repo.getCampaignRoom(id).roomCode, playerName: '点灯人', seatId: seat.id } });
    expect(join.statusCode, join.body).toBe(200);
    const { token } = join.json();
    await gm('DRAW_DESTINY', { cardId: 'coc_cp_lantern_out', visibility: 'public' });
    const args = { action_id: 'guest-item', directCommand: { actionType: 'USE_ITEM', seatRole: 'player',
      payload: { actorId: actor.id, targetActorId: actor.id, itemId: lamp.id, itemName: lamp.name } } };
    await turn(args, token);
    await turn(args, token);
    const state = view(seat.id).projectedState;
    expect(state.illuminated).toBe(true);
    expect(state.investigators[actor.id].gear!.find(g => g.id === lamp.id)!.uses).toBe(lamp.uses - 1);
    const denied = await app.inject({ method: 'POST', url: '/api/campaigns/' + id + '/turns',
      headers: { 'x-seat-token': token },
      payload: { branchId: view().activeBranch.id, expectedRevisionId: view().activeBranch.headRevisionId,
        directCommand: { ...args.directCommand, seatRole: 'gm' } } });
    expect(denied.statusCode).toBe(403);
  } finally { await app.close(); }
});
