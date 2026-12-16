import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  ALL_MODULE_DIFFICULTY_IDS,
  ALL_ORACLE_SPARK_CATEGORIES,
  BUILTIN_MODULE_PACKS,
  CAMPAIGN_EASTER_EGGS,
  COC_DESTINY_DECK,
  Coc7eSubsetRuleset,
  DEVILS_BARGAIN_CATALOG,
  DIFFICULTY_PACING_CURVES,
  DIRECTOR_DIFFICULTY_TUNING,
  DND_DESTINY_DECK,
  EXTENDED_ORACLE_CATEGORIES,
  MODULE_ACORN_BELL,
  MODULE_CELADON_PAWNSHOP,
  MODULE_FOG_LIGHTHOUSE,
  MODULE_ORPHEUS_ZERO_SECOND,
  MODULE_SKY_ARK,
  ModulePackSchema,
  ORACLE_SPARK_CATEGORIES,
  ORPHEUS_DIRECTOR_HINTS,
  ORPHEUS_ENDING_MATRIX,
  TUTORIAL_MODULE_PACK,
  auditModuleReachability,
  createInitialDirectorState,
  detectTriggeredEasterEggs,
  evaluateDirectorStep,
  formatDirectorPromptDirectives,
  getDirectorDifficultyTuning,
  getModuleDifficultyProfile,
  listEasterEggsForModule,
  pickDevilsBargainForBeat,
  rollDevilsBargainSpark,
  rollFlashbackHookSpark,
  rollOracleSpark,
  rollPanicOmenSpark,
  rollSoloCampSpark,
  validateModulePack,
  type Seat
} from '../src/index.js';
import * as browserEntry from '../src/browser.js';

describe('v4.0 Flagship Scenarios, Difficulty Balancing, Hidden Easter Eggs & OSS Oracles', () => {
  const allOfficialModules = [TUTORIAL_MODULE_PACK, ...BUILTIN_MODULE_PACKS];

  it('ships 28 handcrafted easter eggs spanning all 11 official modules + universal meta eggs with zero spoilers', () => {
    expect(CAMPAIGN_EASTER_EGGS.length).toBeGreaterThanOrEqual(24);
    expect(new Set(CAMPAIGN_EASTER_EGGS.map((e) => e.id)).size).toBe(CAMPAIGN_EASTER_EGGS.length);

    for (const egg of CAMPAIGN_EASTER_EGGS) {
      expect(egg.title.length).toBeGreaterThan(2);
      expect(egg.badge.length).toBeGreaterThan(0);
      expect(['secret', 'mythic', 'crossover']).toContain(egg.rarity);
      expect(egg.hint.length).toBeGreaterThan(8);
      expect(egg.storyReveal.length).toBeGreaterThan(15);
      expect(egg.rewardNote.length).toBeGreaterThan(6);
      expect(egg.hint).not.toContain('SECRET_');
      expect(egg.storyReveal).not.toContain('SECRET_');
    }

    // Every official module has at least 2 dedicated module easter eggs
    for (const mod of allOfficialModules) {
      const moduleEggs = CAMPAIGN_EASTER_EGGS.filter((e) => e.moduleId === mod.id);
      expect(moduleEggs.length, `${mod.id} should have >= 2 dedicated easter eggs`).toBeGreaterThanOrEqual(2);
      expect(listEasterEggsForModule(mod.id).length).toBeGreaterThanOrEqual(6);
    }

    // At least 4 universal cross-world meta easter eggs
    const universalEggs = CAMPAIGN_EASTER_EGGS.filter((e) => e.moduleId === 'universal');
    expect(universalEggs.length).toBeGreaterThanOrEqual(4);
  });

  it('detects module-scoped & cross-world easter eggs accurately and never duplicates alreadyFoundIds', () => {
    const dormKnock = detectTriggeredEasterEggs('mod_midnight_dorm_404', '我对着墙角暖气片轻轻敲三下试探回音');
    expect(dormKnock.map((e) => e.id)).toContain('egg_dorm_radiator_three_knocks');

    // Already found -> deduplicated
    const dormRepeat = detectTriggeredEasterEggs(
      'mod_midnight_dorm_404',
      '我对着暖气片敲三下',
      [],
      ['egg_dorm_radiator_three_knocks']
    );
    expect(dormRepeat).toEqual([]);

    // Module isolation: Acorn Bell cookie egg does NOT trigger in Dorm 404
    const wrongWorld = detectTriggeredEasterEggs('mod_midnight_dorm_404', '我把肉桂脆饼递给猫头鹰领主');
    expect(wrongWorld.some((e) => e.id === 'egg_acorn_cinnamon_tribute')).toBe(false);

    // Acorn Bell cookie egg DOES trigger in Acorn Bell
    const owlCookie = detectTriggeredEasterEggs('mod_acorn_bell', '我拿出肉桂脆饼递给猫头鹰领主');
    expect(owlCookie.map((e) => e.id)).toContain('egg_acorn_cinnamon_tribute');

    // Greystone Sunstone Ale
    const borinAle = detectTriggeredEasterEggs('mod_greystone_ruins', '我笑着问博林还有没有失落的太阳石麦酒');
    expect(borinAle.map((e) => e.id)).toContain('egg_greystone_sunstone_ale');

    // Mist Harbor 19Hz crossover
    const train19hz = detectTriggeredEasterEggs('mod_mist_harbor_express', '我试着把汽笛听音器调频到 19Hz');
    expect(train19hz.map((e) => e.id)).toContain('egg_express_19hz_whistle');

    // Orpheus watchmaker reverse chime
    const orpWatch = detectTriggeredEasterEggs('mod_orpheus_zero_second', '我把旧铜怀表贴在老轮机长怀表旁倒转对表');
    expect(orpWatch.map((e) => e.id)).toContain('egg_orpheus_watchmaker_reverse');

    // Tutorial watch reverse chime via conjunctive triggerGroups
    const tutWatch = detectTriggeredEasterEggs('mod_tutorial_watch', '我试着把星铜怀表的表冠逆时针轻转半圈');
    expect(tutWatch.map((e) => e.id)).toContain('egg_watch_reverse_chime');

    // Celadon abacus 739
    const celadon739 = detectTriggeredEasterEggs('mod_celadon_pawnshop', '我按七三九拨响黄铜算盘并三叩紫檀柜');
    expect(celadon739.map((e) => e.id)).toContain('egg_celadon_abacus_739');

    // Universal cross-world eggs trigger in any campaign
    const metaScroll = detectTriggeredEasterEggs('mod_sky_ark', '我顺手摸猫，还在甲板缝隙找起了零号羊皮卷');
    expect(metaScroll.map((e) => e.id)).toEqual(
      expect.arrayContaining(['egg_meta_scroll_zero', 'egg_meta_tavern_cat'])
    );
  });

  it('provides balanced 1..5 difficulty profiles & pacing curves across all 11 official modules and playStyles', () => {
    expect(ALL_MODULE_DIFFICULTY_IDS).toHaveLength(11);
    const baselineStars = new Set<number>();

    for (const mod of allOfficialModules) {
      const story = getModuleDifficultyProfile(mod.id, 'story');
      const classic = getModuleDifficultyProfile(mod.id, 'classic');
      const hardcore = getModuleDifficultyProfile(mod.id, 'hardcore');
      const roguelike = getModuleDifficultyProfile(mod.id, 'roguelike');

      baselineStars.add(classic.starRating);
      expect(classic.starRating).toBeGreaterThanOrEqual(1);
      expect(classic.starRating).toBeLessThanOrEqual(5);
      expect(story.effectiveStarRating).toBeLessThanOrEqual(classic.effectiveStarRating);
      expect(hardcore.effectiveStarRating).toBeGreaterThanOrEqual(classic.effectiveStarRating);
      expect(roguelike.activeTier).toBe('hardcore');

      expect(classic.endingCount).toBeGreaterThanOrEqual(3);
      expect(classic.easterEggCount).toBeGreaterThanOrEqual(6);
      expect(classic.storyPotential.length).toBeGreaterThan(6);
      expect(classic.difficultyNotes.story.length).toBeGreaterThan(10);
      expect(classic.difficultyNotes.classic.length).toBeGreaterThan(10);
      expect(classic.difficultyNotes.hardcore.length).toBeGreaterThan(10);

      expect(story.pacingCurve.clockSpeedMultiplier).toBeLessThan(classic.pacingCurve.clockSpeedMultiplier);
      expect(hardcore.pacingCurve.clockSpeedMultiplier).toBeGreaterThan(classic.pacingCurve.clockSpeedMultiplier);
      expect(hardcore.pacingCurve.devilsBargainAvailable).toBe(false);
    }

    // Difficulty ladder spans full 1..5 range across the 11 campaigns
    expect(Array.from(baselineStars).sort()).toEqual([1, 2, 3, 4, 5]);
    expect(DIFFICULTY_PACING_CURVES.story.hintCadenceTurns).toBeGreaterThan(0);
    expect(DIFFICULTY_PACING_CURVES.hardcore.hintCadenceTurns).toBe(0);

    // Custom module fallback never throws
    const fallback = getModuleDifficultyProfile('mod_custom_homebrew', 'classic');
    expect(fallback.starRating).toBe(3);
  });

  it('upgrades AI Director with 3-tier tuning, Blades-style Devil\'s Bargain & Solo Nudge without cheating dice', () => {
    expect(Object.keys(DIRECTOR_DIFFICULTY_TUNING)).toEqual(['story_immersion', 'classic_mystery', 'abyss_hardcore']);
    expect(DEVILS_BARGAIN_CATALOG.length).toBeGreaterThanOrEqual(6);
    expect(pickDevilsBargainForBeat(3, 'coc7e-subset').id).toBeTruthy();

    const gmSeat: Seat = { id: 'seat_gm', campaignId: 'c1', name: 'KP', role: 'gm', controllerType: 'human' };
    const soloSeat: Seat = {
      id: 'seat_solo',
      campaignId: 'c1',
      name: '独行侠',
      role: 'player',
      controllerType: 'human',
      actorId: 'inv_1'
    };
    const state = Coc7eSubsetRuleset.createInitialState({
      investigators: {
        inv_1: {
          id: 'inv_1',
          name: '林晓',
          occupation: '侦探',
          hp: 12,
          maxHp: 12,
          san: 65,
          maxSan: 65,
          mp: 12,
          maxMp: 12,
          luck: 60,
          skills: { 侦查: 70 },
          inventory: [],
          conditions: []
        }
      }
    });

    // 1. story_immersion: first check failure immediately steps to ASSIST_LIGHT + offers non-dice-cheating Devil's Bargain
    const storyInit = createInitialDirectorState({ enabled: true, deductionDifficulty: 'story_immersion' });
    const storyStep1 = evaluateDirectorStep(storyInit, {
      round: 1,
      state,
      eventsInTurn: [{ eventType: 'SKILL_CHECK_RESOLVED', payload: { success: false } }],
      seats: [gmSeat, soloSeat],
      actingSeatId: soloSeat.id
    });
    expect(storyStep1.next.tier).toBe('ASSIST_LIGHT');
    expect(storyStep1.next.activeDirective?.devilsBargainOffer).toBeTruthy();
    const storyPrompt1 = formatDirectorPromptDirectives(storyStep1.next.activeDirective);
    expect(storyPrompt1).toContain('魔鬼交易');
    expect(storyPrompt1).toContain('严禁改骰');

    // Round 2 stalled in solo play -> triggers Solo Companion Nudge
    const storyStep2 = evaluateDirectorStep(storyStep1.next, {
      round: 2,
      state,
      eventsInTurn: [{ eventType: 'DIALOGUE_SPOKEN', payload: { text: '观望' } }],
      seats: [gmSeat, soloSeat],
      actingSeatId: soloSeat.id
    });
    expect(storyStep2.next.activeDirective?.soloCompanionNudge?.actorName).toBe('林晓');
    expect(formatDirectorPromptDirectives(storyStep2.next.activeDirective)).toContain('单人旅伴互动');

    // 2. abyss_hardcore: locked BALANCED, zero Devil's Bargain, zero Solo Nudge, empty prompt
    expect(getDirectorDifficultyTuning('abyss_hardcore').devilsBargainMode).toBe('off');
    const hcInit = createInitialDirectorState({ enabled: true, deductionDifficulty: 'abyss_hardcore' });
    const hcStep = evaluateDirectorStep(hcInit, {
      round: 4,
      state,
      eventsInTurn: [{ eventType: 'SKILL_CHECK_RESOLVED', payload: { success: false } }],
      seats: [gmSeat, soloSeat],
      actingSeatId: soloSeat.id
    });
    expect(hcStep.next.tier).toBe('BALANCED');
    expect(hcStep.next.activeDirective?.devilsBargainOffer).toBeNull();
    expect(hcStep.next.activeDirective?.soloCompanionNudge).toBeNull();
    expect(formatDirectorPromptDirectives(hcStep.next.activeDirective)).toBe('');
  });

  it('enriches Oracle Sparks & Universal Destiny Decks while keeping backward-compatible counts & IDs', () => {
    expect(ORACLE_SPARK_CATEGORIES).toHaveLength(6);
    expect(EXTENDED_ORACLE_CATEGORIES).toHaveLength(4);
    expect(ALL_ORACLE_SPARK_CATEGORIES).toHaveLength(10);

    for (const cat of ALL_ORACLE_SPARK_CATEGORIES) {
      const a = rollOracleSpark(cat.id, () => 0);
      const b = rollOracleSpark(cat.id, () => 0.999);
      expect(a.text.length).toBeGreaterThan(6);
      expect(b.text.length).toBeGreaterThan(6);
      expect(a.text).not.toBe(b.text);
    }
    expect(rollDevilsBargainSpark(() => 0).category).toBe('devils_bargain');
    expect(rollFlashbackHookSpark(() => 0).category).toBe('flashback_hook');
    expect(rollPanicOmenSpark(() => 0).category).toBe('panic_omen');
    expect(rollSoloCampSpark(() => 0).category).toBe('solo_camp');

    expect(COC_DESTINY_DECK.length).toBeGreaterThanOrEqual(24);
    expect(DND_DESTINY_DECK.length).toBeGreaterThanOrEqual(24);
    expect(new Set(COC_DESTINY_DECK.map((c) => c.id)).size).toBe(COC_DESTINY_DECK.length);
    expect(new Set(DND_DESTINY_DECK.map((c) => c.id)).size).toBe(DND_DESTINY_DECK.length);
    expect(COC_DESTINY_DECK.some((c) => c.id === 'coc_dest_devils_bargain')).toBe(true);
    expect(COC_DESTINY_DECK.some((c) => c.id === 'coc_dest_coop_crossfire')).toBe(true);
    expect(DND_DESTINY_DECK.some((c) => c.id === 'dnd_dest_devils_bargain')).toBe(true);
    expect(DND_DESTINY_DECK.some((c) => c.id === 'dnd_dest_coop_combo')).toBe(true);
  });

  it('deepens all 11 official modules with directorHints, 3-choice destiny events & easter-egg lore while honoring every structural invariant', () => {
    expect(BUILTIN_MODULE_PACKS).toHaveLength(10);
    expect(allOfficialModules).toHaveLength(11);

    const totalLocations = allOfficialModules.reduce((acc, m) => acc + (m.locations?.length ?? 0), 0);
    const totalNpcs = allOfficialModules.reduce((acc, m) => acc + (m.npcTracks?.length ?? 0), 0);
    expect(totalLocations).toBe(46);
    expect(totalNpcs).toBe(21);

    // Exact count invariants preserved
    expect(MODULE_FOG_LIGHTHOUSE.destinyEvents).toHaveLength(2);
    expect(MODULE_ACORN_BELL.destinyEvents).toHaveLength(2);
    expect(MODULE_CELADON_PAWNSHOP.destinyEvents).toHaveLength(2);
    expect(MODULE_CELADON_PAWNSHOP.deductions).toHaveLength(2);
    expect(MODULE_SKY_ARK.destinyEvents).toHaveLength(2);
    expect(MODULE_SKY_ARK.deductions).toHaveLength(2);
    expect(ORPHEUS_DIRECTOR_HINTS).toHaveLength(18);
    expect(ORPHEUS_ENDING_MATRIX).toHaveLength(4);

    for (const mod of allOfficialModules) {
      expect(() => ModulePackSchema.parse(mod)).not.toThrow();
      const report = validateModulePack(mod);
      expect(report.valid, `${mod.id}: ${JSON.stringify(report.issues)}`).toBe(true);
      expect(report.issues, `${mod.id}: ${JSON.stringify(report.issues)}`).toEqual([]);

      const reach = auditModuleReachability(mod);
      expect(reach.deadlockFree, `${mod.id}: ${JSON.stringify(reach)}`).toBe(true);
      expect(reach.unreachableLocationIds).toEqual([]);
      expect(reach.unreachableClueIds).toEqual([]);
      expect(reach.unbackedSkillClueIds).toEqual([]);

      // All 11 modules now have progressive directorHints
      expect((mod.directorHints ?? []).length, `${mod.id} missing directorHints`).toBeGreaterThanOrEqual(3);

      // Every branching destinyEvent has 3 nuanced choices (Bold / Clever / Devil's Bargain)
      const branchingCards = (mod.destinyEvents ?? []).filter((c) => (c.choices?.length ?? 0) > 0);
      expect(branchingCards.length, `${mod.id} should have branching destiny cards`).toBeGreaterThanOrEqual(1);
      for (const card of branchingCards) {
        expect(card.choices?.length, `${mod.id}.${card.id} should have 3 nuanced choices`).toBe(3);
      }

      // Every module has dedicated non-constant public easter-egg lore triggers with zero SECRET_ leaks
      const eggLore = mod.loreEntries.filter((l) => l.visibility === 'public' && l.title.includes('彩蛋'));
      expect(eggLore.length, `${mod.id} missing easter-egg lore`).toBeGreaterThanOrEqual(2);
      for (const entry of eggLore) {
        expect(entry.constant).toBe(false);
        expect(entry.content).not.toContain('SECRET_');
      }

      // Strict Fog-of-War anti-spoiler check: public characterCard.narrativeGuidance & public lore never leak gated answers
      const publicSurface = [
        mod.characterCard.narrativeGuidance,
        ...mod.loreEntries.filter((l) => l.visibility === 'public').map((l) => `${l.title} ${l.content}`)
      ].join('\n');
      for (const forbidden of [
        '317Hz',
        '（317）',
        '23:40',
        '盐银封坛',
        '护卫副手',
        '双轨折叠封印',
        'B-07',
        '月桂银坠',
        '青瓷莲花匣',
        '朱砂赎当',
        '双路稳压蓝图',
        '药铺欠条',
        '阿杰',
        '青铜楔'
      ]) {
        expect(publicSurface, `${mod.id} leaked gated spoiler "${forbidden}" in public surface`).not.toContain(
          forbidden
        );
      }
    }

    // Easter eggs & difficulty profiles are browser-exposed and must also stay 100% spoiler-free
    const browserCodexBlob = JSON.stringify({
      eggs: CAMPAIGN_EASTER_EGGS,
      profiles: ALL_MODULE_DIFFICULTY_IDS.map((id) => getModuleDifficultyProfile(id, 'classic'))
    });
    for (const forbidden of [
      '317Hz',
      '317',
      '23:40',
      '盐银封坛',
      '护卫副手',
      '双轨折叠封印',
      'B-07',
      '月桂银坠',
      '青瓷莲花匣',
      '双路稳压蓝图',
      '药铺欠条',
      '阿杰'
    ]) {
      expect(browserCodexBlob, `easter-eggs.ts leaked gated spoiler "${forbidden}"`).not.toContain(forbidden);
    }
  });

  it('keeps browser.ts and all browser-exported v4.0 modules 100% Zod-free', () => {
    expect(browserEntry.CAMPAIGN_EASTER_EGGS.length).toBeGreaterThanOrEqual(24);
    expect(typeof browserEntry.detectTriggeredEasterEggs).toBe('function');
    expect(typeof browserEntry.getModuleDifficultyProfile).toBe('function');
    expect(typeof browserEntry.getDirectorDifficultyTuning).toBe('function');
    expect(typeof browserEntry.rollDevilsBargainSpark).toBe('function');

    const filesToAudit = [
      '../src/browser.ts',
      '../src/modules/easter-eggs.ts',
      '../src/director.ts',
      '../src/oracle-sparks.ts',
      '../src/destiny-deck.ts'
    ];
    for (const rel of filesToAudit) {
      const fullPath = fileURLToPath(new URL(rel, import.meta.url));
      const src = readFileSync(fullPath, 'utf8');
      expect(src, `${rel} must not import zod`).not.toMatch(/from\s+['"]zod['"]/);
      expect(src, `${rel} must not import schema.js`).not.toMatch(/from\s+['"][^'"]*schemas?\.js['"]/);
    }
  });
});
