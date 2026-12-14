import { describe, expect, it } from 'vitest';
import {
  BUILTIN_MODULE_PACKS,
  MODULE_ACORN_BELL,
  MODULE_FOG_LIGHTHOUSE,
  ORACLE_ODDS_OPTIONS,
  ORACLE_SPARK_CATEGORIES,
  auditModuleReachability,
  classifyLlmConnectionError,
  rollOracleSpark,
  rollYesNoOracle,
  validateModulePack
} from '../src/index.js';

describe('v1.8 open-theme modules, Ironsworn-inspired Oracle Sparks & domestic provider diagnostics', () => {
  it('validates both new open-theme modules (Fog Lighthouse CoC & Acorn Bell D&D) with zero warnings and full solo reachability', () => {
    expect(BUILTIN_MODULE_PACKS.map((m) => m.id)).toContain('mod_fog_lighthouse');
    expect(BUILTIN_MODULE_PACKS.map((m) => m.id)).toContain('mod_acorn_bell');

    for (const mod of [MODULE_FOG_LIGHTHOUSE, MODULE_ACORN_BELL]) {
      const report = validateModulePack(mod);
      expect(report.valid, `${mod.id}: ${JSON.stringify(report.issues)}`).toBe(true);
      expect(report.issues, `${mod.id}: ${JSON.stringify(report.issues)}`).toEqual([]);

      const reach = auditModuleReachability(mod);
      expect(reach.deadlockFree, `${mod.id}: ${JSON.stringify(reach)}`).toBe(true);
      expect(reach.unreachableLocationIds).toEqual([]);
      expect(reach.unreachableClueIds).toEqual([]);
      expect((mod.destinyEvents ?? []).length).toBe(2);
      expect((mod.deductions ?? []).length).toBeGreaterThanOrEqual(2);
      expect((mod.npcTracks ?? []).every((n) => Boolean(n.personality && n.favoredSkills?.length && n.secretHint))).toBe(true);
    }
  });

  it('produces deterministic, bounded Oracle Sparks and Yes/No Oracle rolls across all categories and odds', () => {
    for (const cat of ORACLE_SPARK_CATEGORIES) {
      const low = rollOracleSpark(cat.id, () => 0);
      const high = rollOracleSpark(cat.id, () => 0.9999);
      expect(low.text.length).toBeGreaterThan(4);
      expect(high.text.length).toBeGreaterThan(4);
      expect(low.roll).toBeGreaterThanOrEqual(1);
    }

    for (const opt of ORACLE_ODDS_OPTIONS) {
      const extremeYes = rollYesNoOracle(opt.id, () => 0); // roll = 1
      expect(extremeYes.roll).toBe(1);
      expect(extremeYes.answer).toContain('极度肯定');
      expect(extremeYes.extreme).toBe(true);

      const extremeNo = rollYesNoOracle(opt.id, () => 0.999); // roll = 100
      expect(extremeNo.roll).toBe(100);
      expect(extremeNo.answer).toContain('极度否定');
      expect(extremeNo.extreme).toBe(true);
    }
  });

  it('recognizes newly added domestic and local LLM providers in connection diagnostics', () => {
    const qwen = classifyLlmConnectionError({
      provider: 'openai-compat',
      baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
      rawError: '401 unauthorized'
    });
    expect(qwen.providerLabel).toContain('通义千问');

    const glm = classifyLlmConnectionError({
      provider: 'openai-compat',
      baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
      rawError: '429 rate limit'
    });
    expect(glm.providerLabel).toContain('智谱');

    const kimi = classifyLlmConnectionError({
      provider: 'openai-compat',
      baseUrl: 'https://api.moonshot.cn/v1',
      rawError: '401 invalid key'
    });
    expect(kimi.providerLabel).toContain('Kimi');

    const lmStudio = classifyLlmConnectionError({
      provider: 'openai-compat',
      baseUrl: 'http://127.0.0.1:1234/v1',
      rawError: 'ECONNREFUSED'
    });
    expect(lmStudio.providerLabel).toContain('LM Studio');
  });
});
