export interface UsableItemAction {
  kind: 'attack' | 'heal' | 'check';
  buttonLabel: string;
  hint: string;
  weaponName?: string;
  damage?: string;
  attackBonus?: number;
  skillName?: string;
  healMode?: 'first_aid' | 'medicine' | 'potion';
  healAmount?: string;
}

function extractDiceFormula(text: string): string | null {
  const m = text.match(/(\d+d\d+(?:[+-]\d+)?)/i);
  return m ? m[1] : null;
}

/**
 * Infers an executable tabletop action from an inventory item label (supports explicit dice notation
 * like "左轮手枪 (1d10)" as well as common TRPG item names).
 */
export function resolveItemAction(itemLabel: string, isDnd: boolean): UsableItemAction | null {
  const raw = itemLabel.trim();
  if (!raw) return null;
  const formula = extractDiceFormula(raw);

  // Healing consumables & kits
  if (/治疗药水|回复药|红药|生命药水|草药/.test(raw)) {
    return {
      kind: 'heal',
      buttonLabel: '饮用回血',
      hint: `使用「${raw}」立即回复生命值`,
      healMode: 'potion',
      healAmount: formula ?? (isDnd ? '2d4+2' : '1d4+1')
    };
  }
  if (/急救|医药|绷带|医疗包|手术/.test(raw)) {
    return {
      kind: 'heal',
      buttonLabel: '包扎急救',
      hint: `使用「${raw}」为角色急救或稳住濒死伤势`,
      healMode: /医学|手术/.test(raw) ? 'medicine' : 'first_aid'
    };
  }

  // Weapons
  if (/手枪|左轮|步枪|猎枪|霰弹/.test(raw)) {
    return {
      kind: 'attack',
      buttonLabel: '举枪射击',
      hint: `使用「${raw}」发起远程攻击`,
      weaponName: raw,
      skillName: isDnd ? '远程攻击' : '射击',
      damage: formula ?? '1d10'
    };
  }
  if (/弓|弩|飞刀|法杖|魔杖/.test(raw)) {
    return {
      kind: 'attack',
      buttonLabel: '远程攻击',
      hint: `使用「${raw}」发起攻击`,
      weaponName: raw,
      skillName: isDnd ? '远程攻击' : '射击',
      damage: formula ?? (isDnd ? '1d6+3' : '1d6')
    };
  }
  if (/长剑|短剑|战锤|战斧|匕首|弯刀|矛|枪|警棍|撬棍|铁棍|木棒|武器/.test(raw)) {
    return {
      kind: 'attack',
      buttonLabel: '挥击攻击',
      hint: `使用「${raw}」向敌人发起近战攻击`,
      weaponName: raw,
      skillName: isDnd ? '近战攻击' : '格斗',
      damage: formula ?? (isDnd ? '1d8+3' : '1d6')
    };
  }

  // Investigation & utility tools
  if (/开锁|万能钥匙|撬锁/.test(raw)) {
    return {
      kind: 'check',
      buttonLabel: '开锁检定',
      hint: `使用「${raw}」尝试开锁`,
      skillName: isDnd ? '巧手' : '撬锁'
    };
  }
  if (/手电|提灯|火把|相机|放大镜|望远镜/.test(raw)) {
    return {
      kind: 'check',
      buttonLabel: '照明侦查',
      hint: `使用「${raw}」仔细观察黑暗或隐蔽细节`,
      skillName: isDnd ? '察觉' : '侦查'
    };
  }
  if (/古籍|日记|典籍|法术书|笔记|档案/.test(raw)) {
    return {
      kind: 'check',
      buttonLabel: '查阅考证',
      hint: `翻阅「${raw}」检索关键知识`,
      skillName: isDnd ? '奥秘' : '图书馆使用'
    };
  }
  if (formula) {
    return {
      kind: 'attack',
      buttonLabel: `攻击 ${formula}`,
      hint: `使用「${raw}」发起攻击`,
      weaponName: raw,
      skillName: isDnd ? '近战攻击' : '格斗',
      damage: formula
    };
  }

  return null;
}
