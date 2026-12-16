import { describe, expect, it } from 'vitest';
import {
  Coc7eSubsetRuleset,
  DEMO_COC_CHARACTER,
  DEMO_COC_INVESTIGATOR,
  Dnd5eSubsetRuleset,
  FixedDiceSource,
  assembleContext,
  estimateTokens,
  formatAuthoritativeStateLedger,
  generateDnd5eHero
} from '../src/index.js';
import { DELPHI_99_PROMPTS } from '../src/modules/orpheus.js';
import type { Campaign, GameEvent, Narration, Revision } from '../src/index.js';

describe('Phase 2: 3-Tier Context Memory Ledger, Budget Trimming & Prompt Hardening', () => {
  const cocCampaign: Campaign = {
    id: 'camp_p2_coc',
    name: '子夜四〇四测试团',
    mode: 'ai_gm',
    rulesetPackId: 'coc7e-subset',
    rulesetVersion: '1.0.0',
    activeBranchId: 'br_main',
    characterId: DEMO_COC_CHARACTER.id,
    createdAt: '2026-12-14T00:00:00Z'
  };

  const dndCampaign: Campaign = {
    ...cocCampaign,
    id: 'camp_p2_dnd',
    name: '灰岩哨站测试团',
    rulesetPackId: 'dnd5e-subset'
  };

  it.each(['', ...Object.values(DELPHI_99_PROMPTS)])('enforces 3-tier token budget trimming, prioritizes asyncRollingSummary with tail preservation, and slims intent judge context (#%#)', (narrativeFilterPrompt) => {
    const state = Coc7eSubsetRuleset.createInitialState({
      investigators: { [DEMO_COC_INVESTIGATOR.id]: structuredClone(DEMO_COC_INVESTIGATOR) }
    });
    state.round = 28;
    state.scene.location = '四楼404实验室';
    state.discoveredClues = [
      { id: 'c1', title: '反向频率公式', summary: '317Hz可中和异常共振', visibleSeatId: null }
    ];
    state.rollingSummary = '早期摘要段落。'.repeat(120) + '\n最新摘要锚点_STATE_TAIL';

    const revisions: Revision[] = [];
    const events: GameEvent[] = [];
    const narrations: Record<string, Narration> = {};
    for (let i = 0; i < 24; i++) {
      const revId = `rev_${i}`;
      revisions.push({
        id: revId,
        campaignId: cocCampaign.id,
        parentRevisionId: i === 0 ? null : `rev_${i - 1}`,
        seqNo: i,
        commandId: `cmd_${i}`,
        createdAt: '2026-12-14T00:00:00Z'
      });
      events.push({
        id: `ev_${i}`,
        campaignId: cocCampaign.id,
        revisionId: revId,
        seqInRev: 0,
        visibility: 'public',
        eventType: 'DIALOGUE_SPOKEN',
        payload: { actorId: DEMO_COC_INVESTIGATOR.id, actorName: '陆明', text: `第${i}轮调查行动记录` },
        createdAt: '2026-12-14T00:00:00Z'
      });
      narrations[revId] = {
        id: `nar_${i}`,
        campaignId: cocCampaign.id,
        revisionId: revId,
        audience: 'public',
        swipeIndex: 0,
        isActive: true,
        content: `第${i}轮长段旁白描写。`.repeat(30),
        modelId: 'mock',
        createdAt: '2026-12-14T00:00:00Z'
      };
    }

    const asyncSummary = '旧前情铺垫。'.repeat(120) + '\n最新后台异步摘要_ASYNC_TAIL';
    const narratorCtx = assembleContext({
      campaign: cocCampaign,
      projectedState: state,
      revisionChain: revisions,
      allAncestryEvents: events,
      activeNarrationsByRevision: narrations,
      loreEntries: [],
      characterCard: DEMO_COC_CHARACTER,
      audience: 'public_narrator',
      purpose: 'narrate',
      tokenLimit: 4096,
      maxOutputTokens: 768,
      customSystemPrompt: '附加设定。'.repeat(800),
      narrativeFilterPrompt,
      asyncRollingSummary: asyncSummary
    });

    const fullPrompt = narratorCtx.messages.map((m) => m.content).join('\n');
    expect(estimateTokens(fullPrompt) + 768).toBeLessThanOrEqual(4096);
    expect(fullPrompt).toContain('单拍微步推进');
    expect(fullPrompt).toContain('仅当已明确触发结局时优雅收束');
    if (narrativeFilterPrompt) expect(fullPrompt).toContain(narrativeFilterPrompt);
    expect(fullPrompt).toContain('[第一层 · 权威状态账本');
    expect(fullPrompt).toContain('四楼404实验室');
    expect(fullPrompt).toContain('反向频率公式');
    expect(fullPrompt).toContain('[第二层 · 滚动剧情摘要');
    expect(fullPrompt).toContain('最新后台异步摘要_ASYNC_TAIL');
    expect(fullPrompt).toContain('第23轮调查行动记录');
    expect(narratorCtx.telemetry.summarySource).toBe('async_llm');
    expect(narratorCtx.telemetry.stateLedgerTokens).toBeGreaterThan(0);
    expect(narratorCtx.telemetry.rollingSummaryTokens).toBeGreaterThan(0);

    // Without async summary, falls back seamlessly to state.rollingSummary preserving newest tail
    const fallbackCtx = assembleContext({
      campaign: cocCampaign,
      projectedState: state,
      revisionChain: revisions,
      allAncestryEvents: events,
      activeNarrationsByRevision: narrations,
      loreEntries: [],
      characterCard: DEMO_COC_CHARACTER,
      audience: 'public_narrator',
      purpose: 'narrate',
      tokenLimit: 4096,
      maxOutputTokens: 768
    });
    expect(fallbackCtx.telemetry.summarySource).toBe('state_digest');
    expect(fallbackCtx.messages[0].content).toContain('最新摘要锚点_STATE_TAIL');

    // Intent judge slims recent turns to <= 6 and omits roleplay persona/mesExample
    const intentCtx = assembleContext({
      campaign: cocCampaign,
      projectedState: state,
      revisionChain: revisions,
      allAncestryEvents: events,
      activeNarrationsByRevision: narrations,
      loreEntries: [],
      characterCard: DEMO_COC_CHARACTER,
      audience: 'gm',
      purpose: 'intent',
      tokenLimit: 32768,
      maxOutputTokens: 256,
      latestUserInput: '仔细检查示波器旋钮'
    });
    expect(intentCtx.telemetry.personaTokens).toBe(0);
    expect(intentCtx.telemetry.recentTurnsCount ?? 0).toBeLessThanOrEqual(6);
    expect(intentCtx.messages[0].content).not.toContain('对话风格示例');
  });

  it('strictly isolates secrets in Layer 1 Authoritative State Ledger even when given unprojected WorldState', () => {
    const rawState = Coc7eSubsetRuleset.createInitialState({
      investigators: { [DEMO_COC_INVESTIGATOR.id]: structuredClone(DEMO_COC_INVESTIGATOR) }
    });
    rawState.secretNotes = [
      { id: 'sec_1', title: '真凶身份', content: 'SECRET_MASTERMIND_DR_LIN', rollSummary: '1d100=12' }
    ];
    rawState.clocks = [
      { id: 'clk_pub', title: '午夜暴雨倒计时', current: 2, max: 4, visibility: 'public' },
      {
        id: 'clk_gm',
        title: 'SECRET_CULT_RITUAL_CLOCK',
        current: 3,
        max: 4,
        visibility: 'gm_only',
        onCompleteNote: 'SECRET_SUMMON_TRIGGER'
      }
    ];
    rawState.npcTracks = [
      {
        id: 'npc_1',
        name: '学姐苏晴',
        attitude: 'wary',
        publicSummary: '神色焦虑',
        gmAgenda: 'SECRET_AGENDA_HIDES_TAPE'
      }
    ];
    rawState.discoveredClues = [
      { id: 'clue_pub', title: '公开门禁卡', summary: '普通门禁', visibleSeatId: null },
      { id: 'clue_mine', title: '我的私密纸条', summary: 'MY_PRIVATE_CLUE', visibleSeatId: 'seat_a' },
      { id: 'clue_other', title: '他人密信', summary: 'OTHER_SEAT_SECRET_CLUE', visibleSeatId: 'seat_b' }
    ];
    rawState.handouts = [
      { id: 'h_pub', title: '公开楼层图', caption: '平面图', visibleSeatId: null },
      { id: 'h_other', title: 'SECRET_OTHER_HANDOUT', caption: '仅乙可见', visibleSeatId: 'seat_b' }
    ];

    const narratorLedger = formatAuthoritativeStateLedger(rawState, 'public_narrator');
    expect(narratorLedger).toContain('午夜暴雨倒计时');
    expect(narratorLedger).toContain('公开门禁卡');
    expect(narratorLedger).toContain('学姐苏晴[警惕]');
    expect(narratorLedger).not.toContain('SECRET_MASTERMIND_DR_LIN');
    expect(narratorLedger).not.toContain('SECRET_CULT_RITUAL_CLOCK');
    expect(narratorLedger).not.toContain('SECRET_SUMMON_TRIGGER');
    expect(narratorLedger).not.toContain('SECRET_AGENDA_HIDES_TAPE');
    expect(narratorLedger).not.toContain('OTHER_SEAT_SECRET_CLUE');
    expect(narratorLedger).not.toContain('MY_PRIVATE_CLUE');
    expect(narratorLedger).not.toContain('SECRET_OTHER_HANDOUT');

    expect(formatAuthoritativeStateLedger(rawState, 'public_narrator', 'seat_a')).not.toContain('我的私密纸条');

    const playerALedger = formatAuthoritativeStateLedger(rawState, 'player', 'seat_a');
    expect(playerALedger).toContain('我的私密纸条');
    expect(playerALedger).not.toContain('OTHER_SEAT_SECRET_CLUE');
    expect(playerALedger).not.toContain('SECRET_MASTERMIND_DR_LIN');
    expect(playerALedger).not.toContain('SECRET_AGENDA_HIDES_TAPE');

    const gmLedger = formatAuthoritativeStateLedger(rawState, 'gm');
    expect(gmLedger).toContain('SECRET_MASTERMIND_DR_LIN');
    expect(gmLedger).toContain('SECRET_CULT_RITUAL_CLOCK');
    expect(gmLedger).toContain('SECRET_AGENDA_HIDES_TAPE');
    expect(gmLedger).toContain('OTHER_SEAT_SECRET_CLUE');
  });

  it('produces distinct CoC 7e vs D&D 5e anti-derail narration prompts and beginner guidance', () => {
    const cocState = Coc7eSubsetRuleset.createInitialState({
      investigators: { [DEMO_COC_INVESTIGATOR.id]: structuredClone(DEMO_COC_INVESTIGATOR) }
    });
    const dndHero = generateDnd5eHero('索林', '战士', new FixedDiceSource({ notationTotals: [4] }));
    const dndState = Dnd5eSubsetRuleset.createInitialState({
      investigators: { [dndHero.id]: dndHero }
    });

    const cocCtx = assembleContext({
      campaign: cocCampaign,
      projectedState: cocState,
      revisionChain: [],
      allAncestryEvents: [],
      activeNarrationsByRevision: {},
      loreEntries: [],
      audience: 'public_narrator',
      purpose: 'narrate',
      tokenLimit: 8192,
      maxOutputTokens: 512,
      beginnerMode: true
    });

    const dndCtx = assembleContext({
      campaign: dndCampaign,
      projectedState: dndState,
      revisionChain: [],
      allAncestryEvents: [],
      activeNarrationsByRevision: {},
      loreEntries: [],
      audience: 'public_narrator',
      purpose: 'narrate',
      tokenLimit: 8192,
      maxOutputTokens: 512,
      beginnerMode: false
    });

    const cocSys = cocCtx.messages[0].content;
    const dndSys = dndCtx.messages[0].content;

    expect(cocSys).toContain('克苏鲁的呼唤 7e 守密人');
    expect(cocSys).toContain('严禁越权与篡改数值');
    expect(cocSys).toContain('严禁剧透');
    expect(cocSys).toContain('去翻译腔与去复读');
    expect(cocSys).toContain('单拍微步推进与互动钩子');
    expect(cocSys).toContain('严禁替玩家移动到其他房间');
    expect(cocSys).toContain('新手友好模式');

    expect(dndSys).toContain('龙与地下城 5e 地下城主');
    expect(dndSys).toContain('严禁越权与篡改数值');
    expect(dndSys).toContain('单拍微步推进与互动钩子');
    expect(dndSys).not.toContain('克苏鲁的呼唤 7e');
    expect(dndSys).not.toContain('新手友好模式');
  });
});
