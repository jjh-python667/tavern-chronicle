import { describe, expect, it } from 'vitest';
import {
  Coc7eSubsetRuleset,
  DEMO_COC_CHARACTER,
  DEMO_COC_INVESTIGATOR,
  DEMO_COC_LORE,
  FixedDiceSource,
  assembleContext,
  replayState
} from '../src/index.js';
import type { Campaign, GameEvent, LoreEntry, Narration, Revision, Seat } from '../src/index.js';

describe('Core System Invariants (Replay & Fog of War)', () => {
  const campaign: Campaign = {
    id: 'camp_coc',
    name: '布莱克伍德庄园',
    mode: 'ai_gm',
    rulesetPackId: 'coc7e-subset',
    rulesetVersion: '1.0.0',
    activeBranchId: 'br_main',
    characterId: DEMO_COC_CHARACTER.id,
    createdAt: '2026-12-10T00:00:00Z'
  };

  const gmSeat: Seat = { id: 'seat_gm', campaignId: 'camp_coc', name: 'KP', role: 'gm', controllerType: 'llm' };
  const loreEntries: LoreEntry[] = DEMO_COC_LORE.map((e, i) => ({ ...e, id: `lore_${i}`, campaignId: 'camp_coc' }));

  it('guarantees zero secret leakage to public_narrator and player, then unlocks on CLUE_REVEALED', () => {
    const initial = Coc7eSubsetRuleset.createInitialState({
      investigators: { [DEMO_COC_INVESTIGATOR.id]: structuredClone(DEMO_COC_INVESTIGATOR) }
    });

    const rev0: Revision = {
      id: 'rev_0',
      campaignId: 'camp_coc',
      parentRevisionId: null,
      seqNo: 0,
      commandId: null,
      createdAt: '2026-12-10T00:00:00Z'
    };

    const gmSecretDrafts = Coc7eSubsetRuleset.adjudicate(
      initial,
      {
        commandId: 'cmd_sec',
        campaignId: 'camp_coc',
        branchId: 'br_main',
        expectedRevisionId: 'rev_0',
        seatId: gmSeat.id,
        actionType: 'GM_SECRET_NOTE',
        payload: { title: '暗骰潜行', content: '食尸鬼在楼梯阴影处潜伏', hiddenRollNotation: '1d100' }
      },
      new FixedDiceSource({ notationTotals: [19] })
    );

    const rev1: Revision = {
      id: 'rev_1',
      campaignId: 'camp_coc',
      parentRevisionId: 'rev_0',
      seqNo: 1,
      commandId: 'cmd_sec',
      createdAt: '2026-12-10T00:01:00Z'
    };

    const eventsBeforeReveal: GameEvent[] = [
      {
        id: 'ev_1',
        campaignId: 'camp_coc',
        revisionId: 'rev_1',
        seqInRev: 0,
        visibility: gmSecretDrafts[0].visibility,
        eventType: gmSecretDrafts[0].eventType,
        payload: gmSecretDrafts[0].payload,
        createdAt: '2026-12-10T00:01:00Z'
      }
    ];

    const stateAfterSecret = replayState(Coc7eSubsetRuleset, initial, eventsBeforeReveal);

    // Even when user explicitly types trigger words like "书桌 暗格 密信 地下室 食尸鬼",
    // public_narrator and player MUST NOT see unrevealed gm_secret lore or gm_only events!
    const narratorCtxBefore = assembleContext({
      campaign,
      projectedState: stateAfterSecret,
      revisionChain: [rev0, rev1],
      allAncestryEvents: eventsBeforeReveal,
      activeNarrationsByRevision: {} as Record<string, Narration>,
      loreEntries,
      characterCard: DEMO_COC_CHARACTER,
      audience: 'public_narrator',
      purpose: 'narrate',
      tokenLimit: 16384,
      maxOutputTokens: 1024,
      latestUserInput: '我检查书房书桌、暗格、密信以及地下室有没有食尸鬼。'
    });

    const narratorPromptStr = narratorCtxBefore.messages.map((m) => m.content).join('\n');
    expect(narratorPromptStr).not.toContain('SECRET_CULT_LETTER');
    expect(narratorPromptStr).not.toContain('SECRET_GHOUL_LAIR');
    expect(narratorPromptStr).not.toContain('食尸鬼在楼梯阴影处潜伏');
    expect(narratorCtxBefore.telemetry.excludedSecretCount).toBeGreaterThanOrEqual(3);

    // Meanwhile GM intent context DOES see secrets!
    const gmCtx = assembleContext({
      campaign,
      projectedState: stateAfterSecret,
      revisionChain: [rev0, rev1],
      allAncestryEvents: eventsBeforeReveal,
      activeNarrationsByRevision: {},
      loreEntries,
      characterCard: DEMO_COC_CHARACTER,
      audience: 'gm',
      purpose: 'intent',
      tokenLimit: 16384,
      maxOutputTokens: 1024,
      latestUserInput: '我检查书房书桌。'
    });
    expect(gmCtx.messages.map((m) => m.content).join('\n')).toContain('SECRET_CULT_LETTER');

    // Now commit explicit CLUE_REVEALED for clue_cult_letter
    const revealEvent: GameEvent = {
      id: 'ev_2',
      campaignId: 'camp_coc',
      revisionId: 'rev_2',
      seqInRev: 0,
      visibility: 'public',
      eventType: 'CLUE_REVEALED',
      payload: { clueId: 'clue_cult_letter', title: '邪教密信', summary: '书桌暗格内发现献祭名单' },
      createdAt: '2026-12-10T00:02:00Z'
    };
    const rev2: Revision = {
      id: 'rev_2',
      campaignId: 'camp_coc',
      parentRevisionId: 'rev_1',
      seqNo: 2,
      commandId: 'cmd_rev',
      createdAt: '2026-12-10T00:02:00Z'
    };
    const eventsAfterReveal = [...eventsBeforeReveal, revealEvent];
    const stateAfterReveal = replayState(Coc7eSubsetRuleset, initial, eventsAfterReveal);

    const narratorCtxAfter = assembleContext({
      campaign,
      projectedState: stateAfterReveal,
      revisionChain: [rev0, rev1, rev2],
      allAncestryEvents: eventsAfterReveal,
      activeNarrationsByRevision: {},
      loreEntries,
      characterCard: DEMO_COC_CHARACTER,
      audience: 'public_narrator',
      purpose: 'narrate',
      tokenLimit: 16384,
      maxOutputTokens: 1024,
      latestUserInput: '查看书桌暗格里的密信'
    });
    const afterStr = narratorCtxAfter.messages.map((m) => m.content).join('\n');
    expect(afterStr).toContain('SECRET_CULT_LETTER');
    expect(afterStr).not.toContain('SECRET_GHOUL_LAIR');
  });
});
