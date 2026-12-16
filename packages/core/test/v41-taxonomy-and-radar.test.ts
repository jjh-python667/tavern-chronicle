import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ALL_TAXONOMY_MODULE_IDS,
  BUILTIN_MODULE_PACKS,
  SCENARIO_CATEGORIES,
  SCENARIO_RADAR_AXES,
  SCENARIO_TAXONOMY_SEEDS,
  TUTORIAL_MODULE_PACK,
  computeCompositeChallenge,
  computeTierAdjustedRadar,
  getModuleDifficultyProfile,
  inferKnownModuleId,
  resolveScenarioTaxonomy
} from '../src/index.js';
import * as browserEntry from '../src/browser.js';

describe('v4.1 Scenario Taxonomy & 6-Axis Difficulty Radar', () => {
  const officialModules = [TUTORIAL_MODULE_PACK, ...BUILTIN_MODULE_PACKS];
  const communityDir = resolve(__dirname, '../../../content/community-modules');
  const communityModules = readdirSync(communityDir)
    .filter((f) => f.endsWith('.trpg.json'))
    .sort()
    .map((f) => JSON.parse(readFileSync(resolve(communityDir, f), 'utf8')) as {
      id: string;
      title: string;
      rulesetPackId: string;
      tags?: string[];
      estimatedDuration?: string;
    });

  it('covers 100% of all 31 playable worlds (11 official + 20 community) with handcrafted profiles', () => {
    expect(officialModules.length).toBe(11);
    expect(communityModules.length).toBe(20);
    expect(ALL_TAXONOMY_MODULE_IDS.length).toBe(31);

    const categoryIds = new Set(SCENARIO_CATEGORIES.map((c) => c.id));
    const categoryTotals: Record<string, number> = {};

    for (const mod of [...officialModules, ...communityModules]) {
      const profile = resolveScenarioTaxonomy({
        id: mod.id,
        title: mod.title,
        rulesetPackId: mod.rulesetPackId,
        tags: mod.tags,
        estimatedDuration: mod.estimatedDuration
      });

      expect(profile.isHandcrafted, `${mod.id} should have a handcrafted taxonomy seed`).toBe(true);
      expect(categoryIds.has(profile.category.id)).toBe(true);
      expect(profile.starRating).toBeGreaterThanOrEqual(1);
      expect(profile.starRating).toBeLessThanOrEqual(5);
      expect(profile.soloFriendly).toBeGreaterThanOrEqual(1);
      expect(profile.soloFriendly).toBeLessThanOrEqual(5);
      expect(profile.bestFor.length).toBeGreaterThan(6);
      expect(profile.vibeKeywords.length).toBe(3);
      expect(profile.topAxes.length).toBe(2);
      expect(profile.archetypeLabel.length).toBeGreaterThan(2);

      for (const axis of SCENARIO_RADAR_AXES) {
        const val = profile.baseRadar[axis.key];
        expect(val, `${mod.id}.${axis.key}`).toBeGreaterThanOrEqual(1);
        expect(val, `${mod.id}.${axis.key}`).toBeLessThanOrEqual(5);
        expect(profile.axisNotes[axis.key].length, `${mod.id}.${axis.key} note`).toBeGreaterThan(8);
      }

      categoryTotals[profile.category.id] = (categoryTotals[profile.category.id] ?? 0) + 1;
    }

    // Ensure every one of the 6 categories is well-populated (at least 4 scenarios each)
    for (const cat of SCENARIO_CATEGORIES) {
      expect(categoryTotals[cat.id] ?? 0, `category ${cat.id} count`).toBeGreaterThanOrEqual(4);
    }
  });

  it('aligns baseline star ratings with v4.0 ModuleDifficultyProfile for all 11 official worlds', () => {
    for (const mod of officialModules) {
      const tax = resolveScenarioTaxonomy(mod.id, 'classic');
      const diff = getModuleDifficultyProfile(mod.id, 'classic');
      expect(tax.starRating, mod.id).toBe(diff.starRating);
      expect(tax.effectiveStarRating, mod.id).toBe(diff.effectiveStarRating);
    }
  });

  it('monotonically adjusts 6-axis radar and composite challenge across story / classic / hardcore tiers', () => {
    for (const moduleId of ALL_TAXONOMY_MODULE_IDS) {
      const story = resolveScenarioTaxonomy(moduleId, 'story');
      const classic = resolveScenarioTaxonomy(moduleId, 'classic');
      const hardcore = resolveScenarioTaxonomy(moduleId, 'hardcore');

      expect(story.effectiveStarRating).toBeLessThanOrEqual(classic.effectiveStarRating);
      expect(classic.effectiveStarRating).toBeLessThanOrEqual(hardcore.effectiveStarRating);
      expect(story.compositeChallenge).toBeLessThanOrEqual(classic.compositeChallenge);
      expect(classic.compositeChallenge).toBeLessThanOrEqual(hardcore.compositeChallenge);

      for (const axis of ['deduction', 'lethality', 'horror', 'combat'] as const) {
        expect(story.adjustedRadar[axis]).toBeLessThanOrEqual(classic.adjustedRadar[axis]);
        expect(classic.adjustedRadar[axis]).toBeLessThanOrEqual(hardcore.adjustedRadar[axis]);
        expect(story.adjustedRadar[axis]).toBeGreaterThanOrEqual(1);
        expect(hardcore.adjustedRadar[axis]).toBeLessThanOrEqual(5);
      }
      // Social & replay never shrink in story mode
      expect(story.adjustedRadar.social).toBeGreaterThanOrEqual(classic.adjustedRadar.social);
      expect(story.adjustedRadar.replay).toBeGreaterThanOrEqual(classic.adjustedRadar.replay);
    }
  });

  it('infers sensible categories and radar scores for custom/imported modules without throwing', () => {
    const customSciFi = resolveScenarioTaxonomy({
      id: 'mod_custom_station_9',
      title: '轨道站深海潜艇失联',
      rulesetPackId: 'coc7e-subset',
      tags: ['科幻', '密室', '克苏鲁'],
      cluesCount: 10,
      clocksCount: 3,
      estimatedDuration: '3小时'
    });
    expect(customSciFi.isHandcrafted).toBe(false);
    expect(customSciFi.category.id).toBe('locked_room_meta');
    expect(customSciFi.pace.id).toBe('campaign');
    expect(computeCompositeChallenge(customSciFi.adjustedRadar)).toBeGreaterThanOrEqual(3);

    const customCozy = resolveScenarioTaxonomy({
      id: 'mod_custom_bakery',
      title: '森林小狐狸轻松快递',
      rulesetPackId: 'dnd5e-subset',
      tags: ['童话', '治愈'],
      estimatedDuration: '20分钟'
    });
    expect(customCozy.isHandcrafted).toBe(false);
    expect(customCozy.category.id).toBe('cozy_heist');
    expect(customCozy.pace.id).toBe('quick');

    // Minimal empty input never yields NaN
    const minimal = resolveScenarioTaxonomy({ id: 'mod_custom_empty' });
    for (const axis of SCENARIO_RADAR_AXES) {
      expect(Number.isFinite(minimal.adjustedRadar[axis.key])).toBe(true);
    }
  });

  it('infers known official and community module IDs from campaign titles cleanly', () => {
    expect(inferKnownModuleId('零秒乘客：俄耳甫斯号')).toBe('mod_orpheus_zero_second');
    expect(inferKnownModuleId('青瓷雨夜：古镇当铺的第七口箱')).toBe('mod_celadon_pawnshop');
    expect(inferKnownModuleId('新手实训：失窃的星铜怀表')).toBe('mod_tutorial_watch');
    expect(inferKnownModuleId('深海潜艇：马里亚纳 11000 米失联录')).toBe('mod_comm_mariana_sub');
    expect(inferKnownModuleId('猫头鹰驿站：翡翠森林的快递风波')).toBe('mod_comm_owl_post');
    expect(inferKnownModuleId('完全陌生的自建战役名称')).toBeNull();
  });

  it('keeps all public taxonomy metadata 100% spoiler-free', () => {
    const serialized = JSON.stringify(SCENARIO_TAXONOMY_SEEDS);
    const forbiddenSpoilers = [
      '317Hz',
      '德尔菲-99',
      '老轮机长即二十年后',
      '门从内焊死而焊枪在门外',
      '零号乘客'
    ];
    for (const token of forbiddenSpoilers) {
      expect(serialized, `taxonomy must not leak spoiler token: ${token}`).not.toContain(token);
    }
  });

  it('re-exports taxonomy and radar APIs from the zero-Zod browser entry', () => {
    expect(browserEntry.SCENARIO_CATEGORIES.length).toBe(6);
    expect(browserEntry.SCENARIO_RADAR_AXES.length).toBe(6);
    expect(typeof browserEntry.resolveScenarioTaxonomy).toBe('function');
    expect(typeof browserEntry.inferKnownModuleId).toBe('function');
    const adjusted = computeTierAdjustedRadar(
      { deduction: 4, lethality: 3, horror: 3, combat: 2, social: 4, replay: 4 },
      'hardcore'
    );
    expect(adjusted.lethality).toBeGreaterThan(3);
  });
});
