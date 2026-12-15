import type { InvestigatorState } from './types.js';

export interface BestiaryTemplate {
  id: string;
  rulesetPackId: 'coc7e-subset' | 'dnd5e-subset';
  name: string;
  category: string;
  threat: '低危' | '中危' | '高危';
  summary: string;
  hp: number;
  ac?: number;
  level?: number;
  sanLossHint?: string;
  attributes: Record<string, number>;
  skills: Record<string, number>;
  defaultAttack: {
    name: string;
    skillOrBonus: number;
    damage: string;
  };
}

export const COC_BESTIARY: BestiaryTemplate[] = [
  {
    id: 'coc_cultist',
    rulesetPackId: 'coc7e-subset',
    name: '狂热教徒',
    category: '人类敌对',
    threat: '低危',
    summary: '手持仪式匕首的狂信徒，意志偏执但肉体与常人无异，适合作为前哨遭遇。',
    hp: 11,
    sanLossHint: '0/1',
    attributes: { 力量: 55, 体质: 55, 敏捷: 55, 意志: 60 },
    skills: { 格斗: 45, 闪避: 30, 侦查: 40, 潜行: 45 },
    defaultAttack: { name: '格斗', skillOrBonus: 45, damage: '1d4+2' }
  },
  {
    id: 'coc_ghoul',
    rulesetPackId: 'coc7e-subset',
    name: '墓穴食尸鬼',
    category: '神话生物',
    threat: '中危',
    summary: '潜伏在地下室与墓道中的食腐怪物，利爪与撕咬极具威胁，见之需理智检定。',
    hp: 13,
    sanLossHint: '0/1d6',
    attributes: { 力量: 80, 体质: 65, 敏捷: 65, 意志: 65 },
    skills: { 格斗: 55, 闪避: 40, 潜行: 60, 侦查: 50 },
    defaultAttack: { name: '格斗', skillOrBonus: 55, damage: '1d6+1d4' }
  },
  {
    id: 'coc_deep_one_hybrid',
    rulesetPackId: 'coc7e-subset',
    name: '深潜者混血',
    category: '海渊异种',
    threat: '中危',
    summary: '带着海腥与鳃裂的雾港潜行者，体格强健，擅长使用鱼叉近身突袭。',
    hp: 14,
    sanLossHint: '0/1d6',
    attributes: { 力量: 75, 体质: 70, 敏捷: 55, 意志: 55 },
    skills: { 格斗: 50, 闪避: 35, 侦查: 45 },
    defaultAttack: { name: '格斗', skillOrBonus: 50, damage: '1d8+1d4' }
  },
  {
    id: 'coc_echo_wraith',
    rulesetPackId: 'coc7e-subset',
    name: '共鸣幻影',
    category: '异常灵体',
    threat: '高危',
    summary: '由次声波或禁忌仪式凝聚的扭曲回声体，会冲击调查员神经并引发强烈恐惧。',
    hp: 12,
    sanLossHint: '1/1d8',
    attributes: { 力量: 45, 体质: 60, 敏捷: 75, 意志: 80 },
    skills: { 格斗: 60, 闪避: 50, 聆听: 70 },
    defaultAttack: { name: '格斗', skillOrBonus: 60, damage: '1d6+1' }
  },
  {
    id: 'coc_opera_shade',
    rulesetPackId: 'coc7e-subset',
    name: '戏腔纸傀',
    category: '民俗诡物',
    threat: '中危',
    summary: '被湿气与旧执念驱动的戏班扎纸人偶，步履无声、衣袖暗藏铁丝，常伴随咿呀戏腔现身。',
    hp: 10,
    sanLossHint: '0/1d4',
    attributes: { 力量: 50, 体质: 55, 敏捷: 70, 意志: 70 },
    skills: { 格斗: 50, 闪避: 45, 潜行: 65, 侦查: 50 },
    defaultAttack: { name: '铁丝水袖', skillOrBonus: 50, damage: '1d6+1' }
  },
  {
    id: 'coc_tidal_shadow',
    rulesetPackId: 'coc7e-subset',
    name: '潮影渡客',
    category: '水乡异灵',
    threat: '高危',
    summary: '在暴雨倒灌水巷中撑槁现身的漆黑蓑衣客，所过之处灯火骤暗，木桨重击力道惊人。',
    hp: 15,
    sanLossHint: '1/1d6',
    attributes: { 力量: 75, 体质: 70, 敏捷: 60, 意志: 75 },
    skills: { 格斗: 55, 闪避: 35, 聆听: 60, 潜行: 55 },
    defaultAttack: { name: '沉木船桨', skillOrBonus: 55, damage: '1d8+2' }
  }
];

export const DND_BESTIARY: BestiaryTemplate[] = [
  {
    id: 'dnd_goblin_scout',
    rulesetPackId: 'dnd5e-subset',
    name: '哥布林斥候',
    category: '类人生物',
    threat: '低危',
    summary: '狡猾敏捷的遗迹哨兵，擅长埋伏与撤退，适合 1 级小队热身遭遇。',
    hp: 7,
    ac: 13,
    level: 1,
    attributes: { 力量: 8, 敏捷: 14, 体质: 10, 智力: 10, 感知: 8, 魅力: 8 },
    skills: { 隐匿: 6, 察觉: 1, 近战攻击: 4, 远程攻击: 4 },
    defaultAttack: { name: '弯刀突袭', skillOrBonus: 4, damage: '1d6+2' }
  },
  {
    id: 'dnd_skeleton_guard',
    rulesetPackId: 'dnd5e-subset',
    name: '骷髅卫兵',
    category: '不死生物',
    threat: '低危',
    summary: '披着残破锁甲的亡灵守卫，不知疲倦地拱卫古墓与密室入口。',
    hp: 13,
    ac: 13,
    level: 1,
    attributes: { 力量: 10, 敏捷: 14, 体质: 15, 智力: 6, 感知: 8, 魅力: 5 },
    skills: { 近战攻击: 4, 运动: 2, 察觉: 0 },
    defaultAttack: { name: '生锈短剑', skillOrBonus: 4, damage: '1d6+2' }
  },
  {
    id: 'dnd_shadow_wolf',
    rulesetPackId: 'dnd5e-subset',
    name: '暗影幼狼',
    category: '野兽 / 异界',
    threat: '中危',
    summary: '速度极快的暗影猎手，擅长扑咬后排施法者，建议前排及时嘲讽卡位。',
    hp: 11,
    ac: 13,
    level: 1,
    attributes: { 力量: 12, 敏捷: 15, 体质: 12, 智力: 3, 感知: 12, 魅力: 6 },
    skills: { 隐匿: 4, 察觉: 3, 近战攻击: 4 },
    defaultAttack: { name: '暗影撕咬', skillOrBonus: 4, damage: '2d4+2' }
  },
  {
    id: 'dnd_arcane_construct',
    rulesetPackId: 'dnd5e-subset',
    name: '失控秘法构装体',
    category: '构装生物',
    threat: '高危',
    summary: '魔力过载的黄铜齿轮守卫，护甲厚重且挥击沉重，适合全队配合集火或奥术破解。',
    hp: 22,
    ac: 14,
    level: 2,
    attributes: { 力量: 16, 敏捷: 10, 体质: 16, 智力: 6, 感知: 10, 魅力: 5 },
    skills: { 近战攻击: 5, 运动: 5, 察觉: 2 },
    defaultAttack: { name: '黄铜重击', skillOrBonus: 5, damage: '1d8+3' }
  },
  {
    id: 'dnd_cloud_raider',
    rulesetPackId: 'dnd5e-subset',
    name: '云盗滑翔斥候',
    category: '空贼类人',
    threat: '低危',
    summary: '背负帆布滑翔翼的敏捷空贼，惯用绳钩与轻弩在悬桥和甲板间高速掠袭。',
    hp: 11,
    ac: 14,
    level: 1,
    attributes: { 力量: 10, 敏捷: 16, 体质: 11, 智力: 11, 感知: 12, 魅力: 12 },
    skills: { 隐匿: 5, 察觉: 3, 远程攻击: 5, 近战攻击: 4 },
    defaultAttack: { name: '钩索轻弩', skillOrBonus: 5, damage: '1d6+3' }
  },
  {
    id: 'dnd_clockwork_sentinel',
    rulesetPackId: 'dnd5e-subset',
    name: '古城发条守望偶',
    category: '古代构装体',
    threat: '中危',
    summary: '守卫浮空城天文台与核心锚室的青铜风车人偶，身披星纹护板，按古代口令行事。',
    hp: 19,
    ac: 15,
    level: 2,
    attributes: { 力量: 15, 敏捷: 12, 体质: 16, 智力: 8, 感知: 12, 魅力: 6 },
    skills: { 近战攻击: 5, 察觉: 4, 运动: 4 },
    defaultAttack: { name: '风翼战戟', skillOrBonus: 5, damage: '1d8+2' }
  }
];

export const ALL_BESTIARY_TEMPLATES: BestiaryTemplate[] = [...COC_BESTIARY, ...DND_BESTIARY];

export function listBestiaryByRuleset(rulesetPackId: string): BestiaryTemplate[] {
  return rulesetPackId === 'dnd5e-subset' ? DND_BESTIARY : COC_BESTIARY;
}

export function createEnemyFromTemplate(
  templateId: string,
  suffix = '1',
  customId?: string
): InvestigatorState | null {
  const tpl = ALL_BESTIARY_TEMPLATES.find((t) => t.id === templateId);
  if (!tpl) return null;
  const displayName = suffix ? `${tpl.name} #${suffix}` : tpl.name;
  return {
    id: customId ?? `enemy_${tpl.id}_${suffix}`,
    name: displayName,
    occupation: `${tpl.category} · ${tpl.threat}`,
    hp: tpl.hp,
    maxHp: tpl.hp,
    san: 0,
    maxSan: 0,
    mp: 0,
    maxMp: 0,
    luck: 0,
    ...(tpl.ac !== undefined ? { ac: tpl.ac } : {}),
    ...(tpl.level !== undefined ? { level: tpl.level } : {}),
    attributes: { ...tpl.attributes },
    skills: { ...tpl.skills },
    inventory: [tpl.defaultAttack.name],
    conditions: [],
    notes: `${tpl.summary}${tpl.sanLossHint ? `（目睹理智损失参考：${tpl.sanLossHint}）` : ''}`,
    isEnemy: true,
    defaultAttack: { ...tpl.defaultAttack }
  };
}
