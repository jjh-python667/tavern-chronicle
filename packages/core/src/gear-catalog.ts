import type { GearEffect, GearItem } from './types.js';

export interface GearTemplate {
  kind: GearItem['kind'];
  uses: number;
  effect: GearEffect;
}

/** Known item names. A plain string inventory still resolves these. */
export const GEAR_CATALOG: Record<string, GearTemplate> = {
  急救绷带: { kind: 'consumable', uses: 2, effect: { type: 'heal_hp', notation: '1d3' } },
  便携急救包: { kind: 'consumable', uses: 2, effect: { type: 'heal_hp', notation: '1d3' } },
  备用绷带: { kind: 'consumable', uses: 2, effect: { type: 'heal_hp', notation: '1d3' } },
  急救包: { kind: 'consumable', uses: 2, effect: { type: 'heal_hp', notation: '1d3' } },
  外科医药箱: { kind: 'consumable', uses: 3, effect: { type: 'heal_hp', notation: '1d3' } },
  安神镇静剂: { kind: 'consumable', uses: 1, effect: { type: 'restore_san', amount: 1 } },
  镇静嗅盐: { kind: 'consumable', uses: 1, effect: { type: 'restore_san', amount: 1 } },
  强光手电: { kind: 'tool', uses: 3, effect: { type: 'clear_darkness' } },
  黄铜手电: { kind: 'tool', uses: 3, effect: { type: 'clear_darkness' } },
  袖珍手电: { kind: 'tool', uses: 3, effect: { type: 'clear_darkness' } },
  撬锁工具: { kind: 'tool', uses: 3, effect: { type: 'grant_bonus_die' } },
  盗贼工具组: { kind: 'tool', uses: 3, effect: { type: 'grant_bonus_die' } },
  治疗药水: { kind: 'consumable', uses: 1, effect: { type: 'heal_hp', notation: '2d4+2' } },
  圣水: { kind: 'consumable', uses: 1, effect: { type: 'restore_san', amount: 2 } },
  烟雾弹: { kind: 'consumable', uses: 1, effect: { type: 'grant_bonus_die' } },
  防风煤油灯: { kind: 'tool', uses: 3, effect: { type: 'clear_darkness' } },
  安神香囊: { kind: 'consumable', uses: 2, effect: { type: 'restore_san', amount: 2 } },
  朱砂符纸: { kind: 'consumable', uses: 2, effect: { type: 'grant_bonus_die' } },
  魔导照明晶: { kind: 'tool', uses: 3, effect: { type: 'clear_darkness' } },
  风语药剂: { kind: 'consumable', uses: 2, effect: { type: 'heal_hp', notation: '2d4+2' } },
  星尘罗盘: { kind: 'tool', uses: 2, effect: { type: 'grant_bonus_die' } },
  铜哨信号: { kind: 'tool', uses: 2, effect: { type: 'grant_momentum' } }
};

export function gearEffectLabel(effect: GearEffect): string {
  switch (effect.type) {
    case 'heal_hp':
      return '治疗';
    case 'restore_san':
      return '安神';
    case 'grant_bonus_die':
      return '奖励骰';
    case 'grant_momentum':
      return '势头';
    case 'clear_darkness':
      return '照明';
    default:
      return '道具';
  }
}

export function isMedicalEffect(effect: GearEffect): boolean {
  return effect.type === 'heal_hp' || effect.type === 'restore_san';
}

export function makeGear(id: string, name: string, template: GearTemplate = GEAR_CATALOG[name]): GearItem | null {
  if (!template) return null;
  return {
    id,
    name,
    kind: template.kind,
    uses: template.uses,
    maxUses: template.uses,
    effect: { ...template.effect }
  };
}

export function starterGearFor(investigatorId: string, rulesetPackId: string): GearItem[] {
  const names =
    rulesetPackId === 'dnd5e-subset'
      ? ['治疗药水', '圣水', '烟雾弹']
      : ['急救绷带', '安神镇静剂', '强光手电'];
  return names
    .map((name, index) => makeGear(`${investigatorId}_gear_${index}`, name))
    .filter((item): item is GearItem => Boolean(item));
}
