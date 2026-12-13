import { Coc7eSubsetRuleset } from './coc7e.js';
import { Dnd5eSubsetRuleset } from './dnd5e.js';
import { FreeformTavernRuleset } from './freeform.js';
import type { RulesetPack } from './interface.js';

const REGISTRY: Record<string, RulesetPack> = {
  [FreeformTavernRuleset.manifest.packId]: FreeformTavernRuleset,
  [Coc7eSubsetRuleset.manifest.packId]: Coc7eSubsetRuleset,
  [Dnd5eSubsetRuleset.manifest.packId]: Dnd5eSubsetRuleset
};

export function getRulesetPack(packId: string): RulesetPack {
  const pack = REGISTRY[packId];
  if (!pack) {
    throw new Error(`未注册的规则包: ${packId}`);
  }
  return pack;
}

export function listRulesetPacks(): RulesetPack[] {
  return [Coc7eSubsetRuleset, Dnd5eSubsetRuleset];
}
