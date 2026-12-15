import { describe, expect, it } from 'vitest';
import {
  ALL_BESTIARY_TEMPLATES,
  BUILTIN_MODULE_PACKS,
  COC_DESTINY_DECK,
  DND_DESTINY_DECK,
  GEAR_CATALOG,
  MODULE_CELADON_PAWNSHOP,
  MODULE_SKY_ARK,
  ORACLE_SPARK_CATEGORIES,
  TUTORIAL_MODULE_PACK,
  auditModuleReachability,
  createEnemyFromTemplate,
  rollOracleSpark,
  validateModulePack
} from '../src/index.js';

describe('v2.0 grand expansion: 10 official modules, new gear, bestiary, destiny & oracle tables', () => {
  it('registers all official modules total and validates Celadon Pawnshop & Sky Ark with zero issues and 100% solo reachability', () => {
    const allOfficial = [TUTORIAL_MODULE_PACK, ...BUILTIN_MODULE_PACKS];
    expect(allOfficial.length).toBe(11);
    expect(BUILTIN_MODULE_PACKS.map((m) => m.id)).toContain('mod_celadon_pawnshop');
    expect(BUILTIN_MODULE_PACKS.map((m) => m.id)).toContain('mod_sky_ark');

    for (const mod of [MODULE_CELADON_PAWNSHOP, MODULE_SKY_ARK]) {
      const report = validateModulePack(mod);
      expect(report.valid, `${mod.id}: ${JSON.stringify(report.issues)}`).toBe(true);
      expect(report.issues, `${mod.id}: ${JSON.stringify(report.issues)}`).toEqual([]);

      const reach = auditModuleReachability(mod);
      expect(reach.deadlockFree, `${mod.id}: ${JSON.stringify(reach)}`).toBe(true);
      expect(reach.unreachableLocationIds).toEqual([]);
      expect(reach.unreachableClueIds).toEqual([]);
      expect((mod.destinyEvents ?? []).length).toBe(2);
      expect((mod.deductions ?? []).length).toBe(2);
      expect((mod.npcTracks ?? []).length).toBe(3);
      expect((mod.npcTracks ?? []).every((n) => Boolean(n.personality && n.favoredSkills?.length && n.secretHint))).toBe(true);
      expect((mod.presetInvestigators ?? []).length).toBe(3);
      expect((mod.presetInvestigators ?? []).every((inv) => (inv.gear ?? []).length >= 3)).toBe(true);
    }
  });

  it('includes expanded v2.0 gear, 12 bestiary entries, 6 oracle spark tables, and new universal branching destiny cards', () => {
    for (const gearName of ['防风煤油灯', '安神香囊', '朱砂符纸', '魔导照明晶', '风语药剂', '星尘罗盘', '铜哨信号']) {
      expect(GEAR_CATALOG[gearName], `Missing gear ${gearName}`).toBeTruthy();
    }

    expect(ALL_BESTIARY_TEMPLATES.length).toBeGreaterThanOrEqual(12);
    for (const tplId of ['coc_opera_shade', 'coc_tidal_shadow', 'dnd_cloud_raider', 'dnd_clockwork_sentinel']) {
      const enemy = createEnemyFromTemplate(tplId, '1');
      expect(enemy, `Missing bestiary template ${tplId}`).toBeTruthy();
      expect(enemy?.isEnemy).toBe(true);
    }

    expect(ORACLE_SPARK_CATEGORIES.length).toBe(6);
    for (const catId of ['folk_omen', 'wonder_loot'] as const) {
      const low = rollOracleSpark(catId, () => 0);
      const high = rollOracleSpark(catId, () => 0.9999);
      expect(low.text.length).toBeGreaterThan(8);
      expect(high.text.length).toBeGreaterThan(8);
      expect(low.text).not.toBe(high.text);
    }

    expect(COC_DESTINY_DECK.some((c) => c.id === 'coc_dest_old_photo')).toBe(true);
    expect(COC_DESTINY_DECK.some((c) => c.id === 'coc_dest_rain_clock')).toBe(true);
    expect(DND_DESTINY_DECK.some((c) => c.id === 'dnd_dest_wind_chime')).toBe(true);
    expect(DND_DESTINY_DECK.some((c) => c.id === 'dnd_dest_sky_omen')).toBe(true);
  });
});
