import { Coc7eSubsetRuleset } from './coc7e.js';
import { Dnd5eSubsetRuleset } from './dnd5e.js';
import { FreeformTavernRuleset } from './freeform.js';
import type { RulesetPack } from './interface.js';

const BUILTIN_IDS = new Set([
  FreeformTavernRuleset.manifest.packId,
  Coc7eSubsetRuleset.manifest.packId,
  Dnd5eSubsetRuleset.manifest.packId
]);

const REGISTRY: Record<string, RulesetPack> = {
  [FreeformTavernRuleset.manifest.packId]: FreeformTavernRuleset,
  [Coc7eSubsetRuleset.manifest.packId]: Coc7eSubsetRuleset,
  [Dnd5eSubsetRuleset.manifest.packId]: Dnd5eSubsetRuleset
};

export function registerRulesetPack(pack: RulesetPack): void {
  const id = pack.manifest?.packId?.trim();
  if (!id) throw new Error('规则包 manifest.packId 不能为空');
  if (BUILTIN_IDS.has(id)) throw new Error(`禁止覆盖内置规则包: ${id}`);
  REGISTRY[id] = pack;
}

export function unregisterRulesetPack(packId: string): boolean {
  if (BUILTIN_IDS.has(packId)) return false;
  if (!Object.hasOwn(REGISTRY, packId)) return false;
  delete REGISTRY[packId];
  return true;
}

export function getRulesetPack(packId: string): RulesetPack {
  const pack = REGISTRY[packId];
  if (!pack) {
    throw new Error(`未注册的规则包: ${packId}`);
  }
  return pack;
}

export function listRulesetPacks(): RulesetPack[] {
  return Object.values(REGISTRY).filter((p) => p.manifest.packId !== FreeformTavernRuleset.manifest.packId);
}
