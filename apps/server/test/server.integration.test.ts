import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { FixedDiceSource } from '@tavern/core';
import { createServerApp } from '../src/app.js';

function parseSseFrames(raw: string): Array<{ event: string; data: Record<string, unknown> }> {
  const blocks = raw.split(/\r?\n\r?\n/).filter((b) => b.trim().length > 0);
  return blocks.map((b) => {
    let event = 'message';
    let dataLine = '{}';
    for (const line of b.split(/\r?\n/)) {
      if (line.startsWith('event:')) event = line.slice(6).trim();
      if (line.startsWith('data:')) dataLine = line.slice(5).trim();
    }
    return { event, data: JSON.parse(dataLine) as Record<string, unknown> };
  });
}

describe('Server Integration & Architectural Invariants', () => {
  const tempDirs: string[] = [];

  afterEach(() => {
    while (tempDirs.length > 0) {
      const dir = tempDirs.pop()!;
      rmSync(dir, { recursive: true, force: true });
    }
  });

  function makeTempDb(): string {
    const dir = mkdtempSync(join(tmpdir(), 'tavern-chronicle-test-'));
    tempDirs.push(dir);
    return join(dir, 'test.db');
  }

  it('enforces restart deterministic replay, Swipe without re-roll, auto-fork on child Swipe, Fork isolation, and Fog-of-War', async () => {
    const dbPath = makeTempDb();
    const fixedRng = new FixedDiceSource({ d100Results: [23, 89], notationTotals: [4] });

    // 1. Start server #1
    const s1 = await createServerApp({ dbPath, rng: fixedRng });
    const listRes = await s1.app.inject({ method: 'GET', url: '/api/campaigns' });
    expect(listRes.statusCode).toBe(200);
    const campaigns = listRes.json().campaigns as Array<{ id: string; rulesetPackId: string; activeBranchId: string }>;
    const coc = campaigns.find((c) => c.rulesetPackId === 'coc7e-subset')!;
    expect(coc).toBeTruthy();

    // Verify Fog-of-War on initial player view: secret lore is hidden!
    const initPlayerView = await s1.app.inject({
      method: 'GET',
      url: `/api/campaigns/${coc.id}/state?audience=player`
    });
    const initJson = initPlayerView.json();
    expect(JSON.stringify(initJson.loreEntries)).not.toContain('SECRET_CULT_LETTER');
    expect(JSON.stringify(initJson.loreEntries)).not.toContain('SECRET_GHOUL_LAIR');

    const rootRevId = initJson.activeBranch.headRevisionId as string;

    // 2. Execute turn 1 (skill check -> rolls d100 = 23) + Fog-of-War check on narrator telemetry
    const turn1Res = await s1.app.inject({
      method: 'POST',
      url: `/api/campaigns/${coc.id}/turns`,
      payload: {
        branchId: coc.activeBranchId,
        expectedRevisionId: rootRevId,
        commandId: 'cmd_turn_1',
        input: '我仔细查看书桌和暗格里有没有密信'
      }
    });
    expect(turn1Res.statusCode).toBe(200);
    const turn1Frames = parseSseFrames(turn1Res.body);
    const adj1 = turn1Frames.find((f) => f.event === 'adjudicated')!;
    const done1 = turn1Frames.find((f) => f.event === 'done')!;
    expect(adj1).toBeTruthy();
    expect(done1).toBeTruthy();

    const rev1 = adj1.data.revision as { id: string; seqNo: number };
    const ev1 = (adj1.data.events as Array<{ payload: Record<string, unknown> }>)[0];
    expect(ev1.payload.roll).toBe(23);
    expect(ev1.payload.success).toBe(true);

    // Public narrator telemetry MUST exclude all secret lore even though user typed "书桌 暗格 密信"
    const telemetry1 = done1.data.telemetry as { excludedSecretCount: number; includedLoreTitles: string[] };
    expect(telemetry1.excludedSecretCount).toBeGreaterThanOrEqual(2);
    expect(telemetry1.includedLoreTitles.join(' ')).not.toContain('GM秘密');
    expect(String((done1.data.narration as { content: string }).content)).not.toContain('SECRET_CULT_LETTER');

    // 3. Idempotency & Concurrency guard
    const dupRes = await s1.app.inject({
      method: 'POST',
      url: `/api/campaigns/${coc.id}/turns`,
      payload: {
        branchId: coc.activeBranchId,
        expectedRevisionId: rootRevId,
        commandId: 'cmd_turn_1',
        input: '重复发送'
      }
    });
    const dupFrames = parseSseFrames(dupRes.body);
    expect((dupFrames.find((f) => f.event === 'adjudicated')!.data.revision as { id: string }).id).toBe(rev1.id);

    const staleRes = await s1.app.inject({
      method: 'POST',
      url: `/api/campaigns/${coc.id}/turns`,
      payload: {
        branchId: coc.activeBranchId,
        expectedRevisionId: rootRevId,
        commandId: 'cmd_turn_stale',
        input: '/rc 聆听'
      }
    });
    const staleFrames = parseSseFrames(staleRes.body);
    expect(staleFrames.find((f) => f.event === 'error')!.data.statusCode).toBe(409);

    // 4. Swipe on rev1 (no downstream turns yet) -> must keep roll = 23 and produce swipeIndex = 1
    const swipe1Res = await s1.app.inject({
      method: 'POST',
      url: `/api/campaigns/${coc.id}/revisions/${rev1.id}/swipe`,
      payload: { branchId: coc.activeBranchId }
    });
    const swipe1Done = parseSseFrames(swipe1Res.body).find((f) => f.event === 'done')!;
    expect((swipe1Done.data.narration as { swipeIndex: number }).swipeIndex).toBe(1);
    expect(swipe1Done.data.autoForked).toBe(false);

    // 5. Execute turn 2 (/hp -2) on main branch, then Swipe rev1 again -> MUST auto-fork to preserve rev2!
    const turn2Res = await s1.app.inject({
      method: 'POST',
      url: `/api/campaigns/${coc.id}/turns`,
      payload: {
        branchId: coc.activeBranchId,
        expectedRevisionId: rev1.id,
        commandId: 'cmd_turn_2',
        input: '/hp -2 划伤手臂'
      }
    });
    const turn2Done = parseSseFrames(turn2Res.body).find((f) => f.event === 'done')!;
    const rev2Id = (turn2Done.data.revision as { id: string }).id;
    expect(rev2Id).toBeTruthy();

    const swipeWithChildRes = await s1.app.inject({
      method: 'POST',
      url: `/api/campaigns/${coc.id}/revisions/${rev1.id}/swipe`,
      payload: { branchId: coc.activeBranchId }
    });
    const swipeWithChildDone = parseSseFrames(swipeWithChildRes.body).find((f) => f.event === 'done')!;
    expect(swipeWithChildDone.data.autoForked).toBe(true);
    const forkedSwipeBranch = swipeWithChildDone.data.activeBranch as { id: string; headRevisionId: string };
    expect(forkedSwipeBranch.id).not.toBe(coc.activeBranchId);
    expect(forkedSwipeBranch.headRevisionId).toBe(rev1.id);

    // 6. Fork directly from rootRevId and roll a new action (rolls d100 = 89 -> failure!)
    const forkRes = await s1.app.inject({
      method: 'POST',
      url: `/api/campaigns/${coc.id}/fork`,
      payload: {
        sourceBranchId: coc.activeBranchId,
        fromRevisionId: rootRevId,
        name: '改走强行破门分支'
      }
    });
    const branchB = forkRes.json().branch as { id: string; headRevisionId: string };
    expect(branchB.headRevisionId).toBe(rootRevId);

    const branchBTurnRes = await s1.app.inject({
      method: 'POST',
      url: `/api/campaigns/${coc.id}/turns`,
      payload: {
        branchId: branchB.id,
        expectedRevisionId: rootRevId,
        commandId: 'cmd_branch_b_1',
        input: '/rc 撬锁'
      }
    });
    const branchBAdj = parseSseFrames(branchBTurnRes.body).find((f) => f.event === 'adjudicated')!;
    const branchBEv = (branchBAdj.data.events as Array<{ payload: Record<string, unknown> }>)[0];
    expect(branchBEv.payload.roll).toBe(89);
    expect(branchBEv.payload.success).toBe(false);

    // 7. Reveal clue on main branch -> player view & narrator now see clue_cult_letter!
    await s1.app.inject({
      method: 'POST',
      url: `/api/campaigns/${coc.id}/switch-branch`,
      payload: { branchId: coc.activeBranchId }
    });
    const revealTurn = await s1.app.inject({
      method: 'POST',
      url: `/api/campaigns/${coc.id}/turns`,
      payload: {
        branchId: coc.activeBranchId,
        expectedRevisionId: rev2Id,
        commandId: 'cmd_reveal_1',
        directCommand: {
          actionType: 'REVEAL_CLUE',
          payload: { clueId: 'clue_cult_letter', title: '邪教密信', summary: '书桌暗格内藏着献祭名单' },
          seatRole: 'gm'
        }
      }
    });
    expect(revealTurn.statusCode).toBe(200);

    // Close server #1 completely!
    await s1.app.close();

    // 8. Cold restart server #2 on SAME SQLite WAL file (Invariant I-1 & I-2)
    // Pass a completely different DiceSource [100] to prove replay NEVER re-rolls!
    const s2 = await createServerApp({ dbPath, rng: new FixedDiceSource({ d100Results: [100] }) });

    const replayedMain = (
      await s2.app.inject({
        method: 'GET',
        url: `/api/campaigns/${coc.id}/state?branchId=${coc.activeBranchId}&audience=player`
      })
    ).json();

    expect(replayedMain.projectedState.investigators.inv_linmo.hp).toBe(9);
    expect(replayedMain.projectedState.discoveredClues.map((c: { id: string }) => c.id)).toContain('clue_cult_letter');
    // Secret lore unlocked by clue_cult_letter is now visible, while ghoul lair remains hidden!
    expect(JSON.stringify(replayedMain.loreEntries)).toContain('SECRET_CULT_LETTER');
    expect(JSON.stringify(replayedMain.loreEntries)).not.toContain('SECRET_GHOUL_LAIR');
    // Original roll 23 preserved verbatim without re-rolling 100!
    const rev1Timeline = replayedMain.timeline.find((t: { revision: { id: string } }) => t.revision.id === rev1.id);
    expect(rev1Timeline.events[0].payload.roll).toBe(23);
    expect(rev1Timeline.narrations).toHaveLength(3); // original + 2 swipes!

    // Branch B state was NOT affected by main branch HP loss or clue reveal!
    const replayedB = (
      await s2.app.inject({
        method: 'GET',
        url: `/api/campaigns/${coc.id}/state?branchId=${branchB.id}&audience=player`
      })
    ).json();
    expect(replayedB.projectedState.investigators.inv_linmo.hp).toBe(11);
    expect(replayedB.projectedState.discoveredClues).toHaveLength(0);

    await s2.app.close();
  });

  it('prevents secret leakage in adjudicated SSE, rejects unauthorized reveal/cross-branch swipe/fork, deduplicates concurrent commandId narrations, and deletes lore cleanly', async () => {
    const dbPath = makeTempDb();
    let narratorCalls = 0;
    const slowAdapter = {
      modelId: 'slow-test-model',
      async proposeIntent() {
        return { actionType: 'SPEAK' as const, payload: { actorId: 'inv_linmo', text: '试探提问' } };
      },
      async streamNarration(_input: unknown, onDelta: (c: string) => void) {
        narratorCalls += 1;
        await new Promise((r) => setTimeout(r, 60));
        const txt = `第${narratorCalls}次生成文本`;
        onDelta(txt);
        return txt;
      },
      async testConnection() {
        return { ok: true, detail: 'ok' };
      }
    };

    const s = await createServerApp({
      dbPath,
      gmToken: 'secret-gm-token',
      adapterOverride: { narrator: slowAdapter, gmIntent: slowAdapter }
    });
    const listRes = await s.app.inject({ method: 'GET', url: '/api/campaigns' });
    const coc = (listRes.json().campaigns as Array<{ id: string; rulesetPackId: string; activeBranchId: string }>).find(
      (c) => c.rulesetPackId === 'coc7e-subset'
    )!;
    const initState = (
      await s.app.inject({ method: 'GET', url: `/api/campaigns/${coc.id}/state?audience=player` })
    ).json();
    const rootRevId = initState.activeBranch.headRevisionId as string;

    // 1. GM secret access requires gmToken when configured
    const unauthGmView = await s.app.inject({
      method: 'GET',
      url: `/api/campaigns/${coc.id}/state?audience=gm`
    });
    expect(unauthGmView.statusCode).toBe(403);

    // 2. GM_SECRET_NOTE via /turns must NOT include secretNotes in SSE adjudicated.state
    const secretTurn = await s.app.inject({
      method: 'POST',
      url: `/api/campaigns/${coc.id}/turns`,
      headers: { 'x-gm-token': 'secret-gm-token' },
      payload: {
        branchId: coc.activeBranchId,
        expectedRevisionId: rootRevId,
        commandId: 'cmd_gm_secret_1',
        directCommand: {
          actionType: 'GM_SECRET_NOTE',
          payload: { title: '幕后陷阱', content: 'SECRET_TRAP_FLOOR' },
          seatRole: 'gm'
        }
      }
    });
    const secretFrames = parseSseFrames(secretTurn.body);
    const secretAdj = secretFrames.find((f) => f.event === 'adjudicated')!;
    expect(JSON.stringify(secretAdj.data)).not.toContain('SECRET_TRAP_FLOOR');
    expect((secretAdj.data.state as { secretNotes: unknown[] }).secretNotes).toHaveLength(0);
    const rev1Id = (secretAdj.data.revision as { id: string }).id;

    // 3. Player seat cannot run /reveal
    const playerReveal = await s.app.inject({
      method: 'POST',
      url: `/api/campaigns/${coc.id}/turns`,
      payload: {
        branchId: coc.activeBranchId,
        expectedRevisionId: rev1Id,
        commandId: 'cmd_player_reveal_deny',
        input: '/reveal clue_cult_letter 试图强行解锁'
      }
    });
    const revealErr = parseSseFrames(playerReveal.body).find((f) => f.event === 'error');
    expect(revealErr).toBeTruthy();

    // 4. Concurrent duplicate commandId calls narrator ONLY ONCE (single-flight)
    const [dupA, dupB] = await Promise.all([
      s.app.inject({
        method: 'POST',
        url: `/api/campaigns/${coc.id}/turns`,
        payload: {
          branchId: coc.activeBranchId,
          expectedRevisionId: rev1Id,
          commandId: 'cmd_concurrent_1',
          input: '敲响木门'
        }
      }),
      s.app.inject({
        method: 'POST',
        url: `/api/campaigns/${coc.id}/turns`,
        payload: {
          branchId: coc.activeBranchId,
          expectedRevisionId: rev1Id,
          commandId: 'cmd_concurrent_1',
          input: '敲响木门'
        }
      })
    ]);
    expect(narratorCalls).toBe(1);
    const rev2Id = (parseSseFrames(dupA.body).find((f) => f.event === 'done')!.data.revision as { id: string }).id;
    expect((parseSseFrames(dupB.body).find((f) => f.event === 'done')!.data.revision as { id: string }).id).toBe(rev2Id);

    // 5. Fork branch B from rootRevId; cross-branch swipe & commandId reuse rejected
    const forkBRes = await s.app.inject({
      method: 'POST',
      url: `/api/campaigns/${coc.id}/fork`,
      payload: { sourceBranchId: coc.activeBranchId, fromRevisionId: rootRevId, name: 'B线' }
    });
    const branchBId = forkBRes.json().branch.id as string;

    const crossBranchSwipe = await s.app.inject({
      method: 'POST',
      url: `/api/campaigns/${coc.id}/revisions/${rev2Id}/swipe`,
      payload: { branchId: branchBId }
    });
    expect(parseSseFrames(crossBranchSwipe.body).find((f) => f.event === 'error')).toBeTruthy();

    const crossCmdReuse = await s.app.inject({
      method: 'POST',
      url: `/api/campaigns/${coc.id}/turns`,
      payload: {
        branchId: branchBId,
        expectedRevisionId: rootRevId,
        commandId: 'cmd_concurrent_1',
        input: '跨分支复用同一 commandId'
      }
    });
    expect(parseSseFrames(crossCmdReuse.body).find((f) => f.event === 'error')!.data.statusCode).toBe(409);

    // 6. DELETE lore entry without request body succeeds cleanly
    const loreId = initState.loreEntries[0].id as string;
    const delRes = await s.app.inject({
      method: 'DELETE',
      url: `/api/campaigns/${coc.id}/lore/${loreId}`
    });
    expect(delRes.statusCode).toBe(200);

    await s.app.close();
  });
});
