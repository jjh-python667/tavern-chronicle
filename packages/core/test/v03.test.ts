import { describe, expect, it } from 'vitest';
import {
  BUILTIN_MODULE_PACKS,
  Coc7eSubsetRuleset,
  Dnd5eSubsetRuleset,
  FixedDiceSource,
  assembleContext,
  expandRoleplayMacros,
  generateCoc7eInvestigator,
  generateDnd5eHero,
  importCharacterCard,
  parseSlashCommand,
  projectWorldStateForAudience,
  summarizeEventForPrompt
} from '../src/index.js';
import type { Campaign, GameEvent, LoreEntry, Narration, Revision } from '../src/index.js';

describe('Phase 3 v0.3 rulesets, chargen, slash commands & fog-of-war', () => {
  it('generates valid CoC 7e and D&D 5e characters and exposes 5 pure-TRPG builtin modules', () => {
    expect(BUILTIN_MODULE_PACKS).toHaveLength(9);
    expect(BUILTIN_MODULE_PACKS.every((m) => m.rulesetPackId === 'coc7e-subset' || m.rulesetPackId === 'dnd5e-subset')).toBe(true);
    const ruins = BUILTIN_MODULE_PACKS.find((m) => m.id === 'mod_greystone_ruins');
    expect(ruins).toBeTruthy();
    expect(ruins!.rulesetPackId).toBe('dnd5e-subset');

    const cocRng = new FixedDiceSource({
      notationTotals: [12, 11, 13, 10, 12, 9, 14, 11, 10]
    });
    const cocInv = generateCoc7eInvestigator('陈默', '私家侦探', cocRng, 'inv_coc_gen');
    expect(cocInv.id).toBe('inv_coc_gen');
    expect(cocInv.maxHp).toBeGreaterThanOrEqual(2);
    expect(cocInv.san).toBe(cocInv.attributes!['意志']);
    expect(cocInv.luck).toBe(45);

    const dndRng = new FixedDiceSource({
      notationTotals: [16, 14, 15, 10, 13, 8]
    });
    const dndHero = generateDnd5eHero('艾拉', '人类圣骑士', dndRng, 'inv_dnd_gen');
    expect(dndHero.id).toBe('inv_dnd_gen');
    expect(dndHero.level).toBe(1);
    expect(dndHero.ac).toBeGreaterThanOrEqual(10);
    expect(dndHero.maxSan).toBe(0);
    expect(dndHero.skills['察觉']).toBeTypeOf('number');
  });

  it('evaluates D&D 5e d20 rolls with modifiers, advantage, disadvantage, and DC tiers', () => {
    const baseState = Dnd5eSubsetRuleset.createInitialState({
      investigators: {
        inv_hero: {
          id: 'inv_hero',
          name: '索林',
          occupation: '矮人战士',
          hp: 14,
          maxHp: 14,
          san: 0,
          maxSan: 0,
          mp: 0,
          maxMp: 0,
          luck: 0,
          ac: 16,
          level: 1,
          attributes: { STR: 16, DEX: 12, CON: 14, INT: 10, WIS: 12, CHA: 10 },
          skills: { 察觉: 3, 运动: 5, 隐匿: 1 },
          inventory: ['长剑'],
          conditions: []
        }
      }
    });

    // Advantage picks higher of (4, 16) = 16; +3 modifier = 19 >= DC 15 (hard)
    const advRng = new FixedDiceSource({ notationTotals: [4, 16] });
    const advEvents = Dnd5eSubsetRuleset.adjudicate(
      baseState,
      {
        commandId: 'c1',
        campaignId: 'camp1',
        branchId: 'b1',
        expectedRevisionId: 'r0',
        seatId: 's1',
        actionType: 'ATTEMPT_CHECK',
        payload: {
          actorId: 'inv_hero',
          skillName: '察觉',
          difficulty: 'hard',
          bonusDice: 1,
          penaltyDice: 0
        }
      },
      advRng
    );
    expect(advEvents[0].eventType).toBe('SKILL_CHECK_RESOLVED');
    expect(advEvents[0].payload.dieType).toBe('d20');
    expect(advEvents[0].payload.roll).toBe(16);
    expect(advEvents[0].payload.total).toBe(19);
    expect(advEvents[0].payload.requiredThreshold).toBe(15);
    expect(advEvents[0].payload.success).toBe(true);

    // Disadvantage picks lower of (18, 5) = 5; +1 modifier = 6 < DC 10
    const disRng = new FixedDiceSource({ notationTotals: [18, 5] });
    const disEvents = Dnd5eSubsetRuleset.adjudicate(
      baseState,
      {
        commandId: 'c2',
        campaignId: 'camp1',
        branchId: 'b1',
        expectedRevisionId: 'r0',
        seatId: 's1',
        actionType: 'ATTEMPT_CHECK',
        payload: {
          actorId: 'inv_hero',
          skillName: '隐匿',
          difficulty: 'regular',
          bonusDice: 0,
          penaltyDice: 1
        }
      },
      disRng
    );
    expect(disEvents[0].payload.roll).toBe(5);
    expect(disEvents[0].payload.success).toBe(false);
  });

  it('parses .st stat sheets, /burn luck, push rolls, and advantage/disadvantage slash commands', () => {
    const stRes = parseSlashCommand('.st 侦查75 力量60 HP13 幸运65', 'inv_1');
    expect(stRes.kind).toBe('direct');
    if (stRes.kind === 'direct') {
      expect(stRes.actionType).toBe('UPDATE_INVESTIGATOR');
      expect(stRes.payload.hp).toBe(13);
      expect(stRes.payload.luck).toBe(65);
      expect((stRes.payload.skills as Record<string, number>)['侦查']).toBe(75);
      expect((stRes.payload.attributes as Record<string, number>)['力量']).toBe(60);
    }

    const burnRes = parseSlashCommand('/burn 8 图书馆', 'inv_1');
    expect(burnRes.kind).toBe('direct');
    if (burnRes.kind === 'direct') {
      expect(burnRes.actionType).toBe('BURN_LUCK');
      expect(burnRes.payload.amount).toBe(8);
      expect(burnRes.payload.skillName).toBe('图书馆');
    }

    const pushRes = parseSlashCommand('/rc 侦查 孤注一掷', 'inv_1');
    expect(pushRes.kind).toBe('direct');
    if (pushRes.kind === 'direct') {
      expect(pushRes.actionType).toBe('ATTEMPT_CHECK');
      expect(pushRes.payload.pushed).toBe(true);
    }

    const advRes = parseSlashCommand('/rc 察觉 优势', 'inv_1');
    expect(advRes.kind).toBe('direct');
    if (advRes.kind === 'direct') {
      expect(advRes.actionType).toBe('ATTEMPT_CHECK');
      expect(advRes.payload.bonusDice).toBe(1);
    }
  });

  it('rolls CoC bouts of madness on >=5 SAN loss, burns luck, and filters seat-scoped handouts', () => {
    let state = Coc7eSubsetRuleset.createInitialState({
      investigators: {
        inv_coc: {
          id: 'inv_coc',
          name: '林夏',
          occupation: '记者',
          hp: 10,
          maxHp: 10,
          san: 55,
          maxSan: 99,
          mp: 10,
          maxMp: 10,
          luck: 50,
          skills: { 侦查: 60 },
          inventory: [],
          conditions: []
        }
      }
    });

    // SAN check fails with roll 80, loss 6 (>=5 triggers madnessSymptom + condition)
    const sanRng = new FixedDiceSource({ d100Results: [80], notationTotals: [6, 3] });
    const sanEvents = Coc7eSubsetRuleset.adjudicate(
      state,
      {
        commandId: 'c_san',
        campaignId: 'camp1',
        branchId: 'b1',
        expectedRevisionId: 'r0',
        seatId: 's1',
        actionType: 'SAN_CHECK',
        payload: { actorId: 'inv_coc', successLoss: '1', failureLoss: '1d10', reason: '深渊凝视' }
      },
      sanRng
    );
    expect(sanEvents[0].payload.temporaryInsanityTriggered).toBe(true);
    expect(typeof sanEvents[0].payload.madnessSymptom).toBe('string');
    state = Coc7eSubsetRuleset.reduce(state, sanEvents[0]);
    expect(state.investigators.inv_coc.san).toBe(49);
    expect(state.investigators.inv_coc.conditions).toContain('临时性疯狂');

    // Burn luck deducts luck
    const burnEvents = Coc7eSubsetRuleset.adjudicate(
      state,
      {
        commandId: 'c_burn',
        campaignId: 'camp1',
        branchId: 'b1',
        expectedRevisionId: 'r1',
        seatId: 's1',
        actionType: 'BURN_LUCK',
        payload: { actorId: 'inv_coc', amount: 12, skillName: '侦查' }
      },
      new FixedDiceSource()
    );
    state = Coc7eSubsetRuleset.reduce(state, burnEvents[0]);
    expect(state.investigators.inv_coc.luck).toBe(38);

    // Seat-scoped handout projection isolation
    const handoutEvents = Coc7eSubsetRuleset.adjudicate(
      state,
      {
        commandId: 'c_handout',
        campaignId: 'camp1',
        branchId: 'b1',
        expectedRevisionId: 'r2',
        seatId: 'gm',
        actionType: 'SHARE_HANDOUT',
        payload: {
          handoutId: 'h_secret_map',
          title: '地下室草图',
          caption: '只有玩家A看到的地图',
          targetSeatId: 'seat_a'
        }
      },
      new FixedDiceSource()
    );
    expect(handoutEvents[0].visibility).toBe('seat_scoped');
    state = Coc7eSubsetRuleset.reduce(state, handoutEvents[0]);
    expect(state.handouts).toHaveLength(1);

    const viewA = projectWorldStateForAudience(state, 'player', 'seat_a');
    const viewB = projectWorldStateForAudience(state, 'player', 'seat_b');
    expect(viewA.handouts).toHaveLength(1);
    expect(viewB.handouts).toHaveLength(0);
  });

  it('expands roleplay macros, formats d20 prompt events, and imports alternate_greetings', () => {
    const expanded = expandRoleplayMacros(
      '{{char}} 对 {{user}} 点点头，然后翻开 {{CHAR}} 的笔记本看向 {{USER}}。',
      { charName: '艾琳', userName: '陈默' }
    );
    expect(expanded).toBe('艾琳 对 陈默 点点头，然后翻开 艾琳 的笔记本看向 陈默。');

    const d20Event: GameEvent = {
      id: 'ev_dnd_1',
      campaignId: 'camp_dnd',
      revisionId: 'rev_1',
      seqInRev: 1,
      visibility: 'public',
      visibleSeatId: null,
      eventType: 'SKILL_CHECK_RESOLVED',
      payload: {
        actorId: 'hero_1',
        actorName: '艾拉',
        skillName: '察觉',
        dieType: 'd20',
        requiredThreshold: 15,
        difficulty: 'regular',
        roll: 14,
        modifier: 4,
        total: 18,
        tier: 'regular',
        success: true
      }
    };
    const promptLine = summarizeEventForPrompt(d20Event);
    expect(promptLine).toContain('DC 15');
    expect(promptLine).toContain('1d20=14');
    expect(promptLine).not.toContain('d100');

    const imported = importCharacterCard({
      kind: 'json',
      data: {
        data: {
          name: 'Lyra',
          description: '钟楼守望者',
          personality: '沉着',
          scenario: '雨夜钟楼',
          first_mes: '欢迎来到这里，{{user}}。',
          alternate_greetings: ['第一条备选开场：{{char}}看着{{user}}。', '   ', '第二条备选开场']
        }
      }
    });
    expect(imported.character.name).toBe('Lyra');
    expect(imported.character.firstMes).toBe('欢迎来到这里，{{user}}。');
    expect((imported.character.rawExtensions as Record<string, unknown> | undefined)?.alternate_greetings).toEqual([
      '第一条备选开场：{{char}}看着{{user}}。',
      '第二条备选开场'
    ]);
  });

  it('inserts literal macro names, strips <think> from history/lore scan, and budgets expanded macros & persona', () => {
    const literalExpanded = expandRoleplayMacros('{{char}} -> {{user}}', {
      charName: '$$&{{user}}',
      userName: "$'Bob$"
    });
    expect(literalExpanded).toBe("$$&{{user}} -> $'Bob$");

    const campaign: Campaign = {
      id: 'camp_budget',
      name: '预算测试',
      mode: 'tavern',
      rulesetPackId: 'freeform-tavern',
      rulesetVersion: '1.0.0',
      activeBranchId: 'br_1',
      characterId: null,
      createdAt: '2026-12-10T00:00:00Z'
    };
    const rev0: Revision = {
      id: 'rev_0',
      campaignId: campaign.id,
      parentRevisionId: null,
      seqNo: 0,
      commandId: null,
      createdAt: '2026-12-10T00:00:00Z'
    };
    const thinkNar: Narration = {
      id: 'nar_0',
      campaignId: campaign.id,
      revisionId: 'rev_0',
      audience: 'public',
      swipeIndex: 0,
      isActive: true,
      content: '<think>地窖机关暗门</think>走廊里只有雨声。',
      modelId: 'mock',
      createdAt: '2026-12-10T00:00:01Z'
    };
    const loreEntries: LoreEntry[] = [
      {
        id: 'lore_think_trigger',
        campaignId: campaign.id,
        title: '推理误触发条目',
        keys: ['地窖机关暗门'],
        content: '绝不应被思考标签里的关键词唤醒。',
        visibility: 'public',
        priority: 100,
        enabled: true
      },
      {
        id: 'lore_macro_explode',
        campaignId: campaign.id,
        title: '宏膨胀超预算条目',
        keys: [],
        constant: true,
        content: '{{user}} '.repeat(1200),
        visibility: 'public',
        priority: 50,
        enabled: true
      }
    ];

    const state = Coc7eSubsetRuleset.createInitialState({});
    const longPersonaName = '旅者甲'.repeat(20);
    const longPersonaDesc = '外貌特征非常详尽。'.repeat(250);

    const ctx = assembleContext({
      campaign,
      projectedState: state,
      revisionChain: [rev0],
      allAncestryEvents: [],
      activeNarrationsByRevision: { rev_0: thinkNar },
      loreEntries,
      audience: 'public_narrator',
      purpose: 'narrate',
      tokenLimit: 4096,
      maxOutputTokens: 512,
      userPersonaName: longPersonaName,
      userPersonaDesc: longPersonaDesc
    });

    const fullPrompt = ctx.messages.map((m) => m.content).join('\n');
    expect(fullPrompt).not.toContain('地窖机关暗门');
    expect(fullPrompt).not.toContain('绝不应被思考标签里的关键词唤醒');
    expect(fullPrompt).toContain('走廊里只有雨声。');
    expect(ctx.telemetry.includedLoreIds).toEqual([]);
    expect(ctx.telemetry.droppedLoreTitles).toContain('宏膨胀超预算条目');
    expect(ctx.telemetry.totalPromptTokens).toBeLessThan(4096);
  });
});
