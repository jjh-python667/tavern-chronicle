/**
 * v4.1 Scenario Taxonomy (6 Core Genres) & 6-Axis Difficulty Radar Engine.
 * Covers ALL 31 built-in playable worlds (11 official + 20 community expansions)
 * plus intelligent heuristic classification for custom/imported modules.
 *
 * Pure, deterministic, 100% browser-safe (ZERO Zod or Node imports, ZERO spoilers).
 */

import type { DeductionDifficulty } from '../director.js';
import type { CampaignPlayStyle } from '../types.js';
import {
  getModuleDifficultyProfile,
  normalizeDifficultyTier,
  type DifficultyTierKey,
  type ModuleDifficultyProfile
} from './easter-eggs.js';

export type ScenarioCategoryId =
  | 'locked_room_meta'
  | 'folk_retro'
  | 'urban_campus'
  | 'arcane_steampunk'
  | 'dungeon_epic'
  | 'cozy_heist';

export type ScenarioToneId =
  | 'warm_whimsical'
  | 'suspense_mystery'
  | 'thriller_horror'
  | 'heroic_adventure';

export type ScenarioPaceId = 'quick' | 'oneshot' | 'campaign';

export type ScenarioDifficultyBand = 'beginner' | 'intermediate' | 'hardcore';

export type RadarAxisKey =
  | 'deduction'
  | 'lethality'
  | 'horror'
  | 'combat'
  | 'social'
  | 'replay';

export type ScenarioRadarScores = Record<RadarAxisKey, number>;

export interface ScenarioCategoryMeta {
  id: ScenarioCategoryId;
  label: string;
  shortLabel: string;
  badge: string;
  accentColor: string;
  accentSoft: string;
  accentBorder: string;
  tagline: string;
}

export interface ScenarioToneMeta {
  id: ScenarioToneId;
  label: string;
  badge: string;
}

export interface ScenarioPaceMeta {
  id: ScenarioPaceId;
  label: string;
  durationHint: string;
}

export interface ScenarioDifficultyBandMeta {
  id: ScenarioDifficultyBand;
  label: string;
  shortLabel: string;
  badge: string;
}

export interface RadarAxisMeta {
  key: RadarAxisKey;
  label: string;
  shortLabel: string;
  icon: string;
  description: string;
}

export const SCENARIO_CATEGORIES: readonly ScenarioCategoryMeta[] = [
  {
    id: 'locked_room_meta',
    label: '密室诡计 · 科幻深海',
    shortLabel: '密室深海',
    badge: '🕰️',
    accentColor: '#38bdf8',
    accentSoft: 'rgba(56, 189, 248, 0.16)',
    accentBorder: 'rgba(56, 189, 248, 0.48)',
    tagline: '孤境封闭空间、时间循环诡计与极地深海压迫感'
  },
  {
    id: 'folk_retro',
    label: '民俗志怪 · 民国哥特',
    shortLabel: '民俗哥特',
    badge: '🏮',
    accentColor: '#2dd4bf',
    accentSoft: 'rgba(45, 212, 191, 0.16)',
    accentBorder: 'rgba(45, 212, 191, 0.48)',
    tagline: '江南古镇、民国风华、丝路秘闻与维多利亚哥特古宅'
  },
  {
    id: 'urban_campus',
    label: '都市怪谈 · 校园探案',
    shortLabel: '都市怪谈',
    badge: '🌃',
    accentColor: '#fb7185',
    accentSoft: 'rgba(251, 113, 133, 0.16)',
    accentBorder: 'rgba(251, 113, 133, 0.48)',
    tagline: '雨夜旧楼、午夜地铁、港风城寨与零门槛探案破冰'
  },
  {
    id: 'arcane_steampunk',
    label: '魔导学院 · 蒸汽浮空',
    shortLabel: '魔导蒸汽',
    badge: '⚙️',
    accentColor: '#a78bfa',
    accentSoft: 'rgba(167, 139, 250, 0.16)',
    accentBorder: 'rgba(167, 139, 250, 0.48)',
    tagline: '浮空城遗迹、奥术钟楼、星界铁道与精密机械解谜'
  },
  {
    id: 'dungeon_epic',
    label: '地城远征 · 热血史诗',
    shortLabel: '地城史诗',
    badge: '⚔️',
    accentColor: '#f59e0b',
    accentSoft: 'rgba(245, 158, 11, 0.16)',
    accentBorder: 'rgba(245, 158, 11, 0.48)',
    tagline: '战术地城探索、高燃强敌对决、远征寻宝与破釜沉舟'
  },
  {
    id: 'cozy_heist',
    label: '童话轻奇幻 · 潜行妙趣',
    shortLabel: '童话妙趣',
    badge: '🌿',
    accentColor: '#34d399',
    accentSoft: 'rgba(52, 211, 153, 0.16)',
    accentBorder: 'rgba(52, 211, 153, 0.48)',
    tagline: '微缩童话绘本、机智盗贼潜行、轻喜剧与温情治愈'
  }
] as const;

export const SCENARIO_CATEGORY_MAP: Record<ScenarioCategoryId, ScenarioCategoryMeta> =
  Object.fromEntries(SCENARIO_CATEGORIES.map((c) => [c.id, c])) as Record<
    ScenarioCategoryId,
    ScenarioCategoryMeta
  >;

export const SCENARIO_TONE_MAP: Record<ScenarioToneId, ScenarioToneMeta> = {
  warm_whimsical: { id: 'warm_whimsical', label: '轻松治愈', badge: '☀️' },
  suspense_mystery: { id: 'suspense_mystery', label: '悬疑推理', badge: '🔎' },
  thriller_horror: { id: 'thriller_horror', label: '幽闭惊悚', badge: '🕯️' },
  heroic_adventure: { id: 'heroic_adventure', label: '热血冒险', badge: '🔥' }
};

export const SCENARIO_PACE_MAP: Record<ScenarioPaceId, ScenarioPaceMeta> = {
  quick: { id: 'quick', label: '极速体验', durationHint: '5–30 分钟' },
  oneshot: { id: 'oneshot', label: '一晚短团', durationHint: '1–2 小时' },
  campaign: { id: 'campaign', label: '沉浸长篇', durationHint: '2–5 小时' }
};

export const SCENARIO_DIFFICULTY_BANDS: readonly ScenarioDifficultyBandMeta[] = [
  { id: 'beginner', label: '新手推荐 (1–2★)', shortLabel: '新手友好', badge: '🌱' },
  { id: 'intermediate', label: '进阶博弈 (3★)', shortLabel: '进阶博弈', badge: '🧭' },
  { id: 'hardcore', label: '硬核烧脑 (4–5★)', shortLabel: '硬核烧脑', badge: '🔥' }
] as const;

export const SCENARIO_RADAR_AXES: readonly RadarAxisMeta[] = [
  {
    key: 'deduction',
    label: '推理解谜',
    shortLabel: '推理',
    icon: '🔍',
    description: '线索网密度、诡计复杂度与信息复盘门槛'
  },
  {
    key: 'lethality',
    label: '生存致死',
    shortLabel: '生存',
    icon: '💀',
    description: '生命值威胁烈度、陷阱代价与行动失误风险'
  },
  {
    key: 'horror',
    label: '精神压迫',
    shortLabel: '压迫',
    icon: '👁️',
    description: '理智 SAN 冲击、幽闭恐慌与诡异心理张力'
  },
  {
    key: 'combat',
    label: '战术博弈',
    shortLabel: '战术',
    icon: '⚔️',
    description: '战图走位、地形机关利用、法术与遭遇战比重'
  },
  {
    key: 'social',
    label: '交涉演绎',
    shortLabel: '交涉',
    icon: '🎭',
    description: 'NPC 心理周旋、阵营站队、嘴炮破局与情感线深度'
  },
  {
    key: 'replay',
    label: '分支自由',
    shortLabel: '自由',
    icon: '🌿',
    description: '多结局广度、奇招路线、探索自由度与重玩价值'
  }
] as const;

export interface ScenarioTaxonomySeed {
  moduleId: string;
  title: string;
  category: ScenarioCategoryId;
  secondaryCategory?: ScenarioCategoryId;
  tone: ScenarioToneId;
  pace: ScenarioPaceId;
  starRating: 1 | 2 | 3 | 4 | 5;
  soloFriendly: 1 | 2 | 3 | 4 | 5;
  bestFor: string;
  vibeKeywords: [string, string, string];
  radar: ScenarioRadarScores;
  axisNotes: Partial<Record<RadarAxisKey, string>>;
  /** Clean title aliases for inferring active campaign module ID */
  matchAliases?: string[];
}

export interface ScenarioClassificationInput {
  id: string;
  title?: string;
  subtitle?: string;
  rulesetPackId?: string;
  tags?: readonly string[];
  estimatedDuration?: string;
  cluesCount?: number;
  locationsCount?: number;
  clocksCount?: number;
}

export interface ScenarioTaxonomyProfile {
  moduleId: string;
  title: string;
  isHandcrafted: boolean;
  category: ScenarioCategoryMeta;
  secondaryCategory: ScenarioCategoryMeta | null;
  tone: ScenarioToneMeta;
  pace: ScenarioPaceMeta;
  starRating: 1 | 2 | 3 | 4 | 5;
  effectiveStarRating: 1 | 2 | 3 | 4 | 5;
  activeTier: DifficultyTierKey;
  difficultyBand: ScenarioDifficultyBand;
  difficultyBandMeta: ScenarioDifficultyBandMeta;
  soloFriendly: 1 | 2 | 3 | 4 | 5;
  bestFor: string;
  vibeKeywords: string[];
  /** Baseline Classic-tier 6-axis radar scores (1.0 .. 5.0) */
  baseRadar: ScenarioRadarScores;
  /** Tier-adjusted 6-axis radar scores reflecting story / classic / hardcore pacing */
  adjustedRadar: ScenarioRadarScores;
  /** Weighted overall challenge index (1.0 .. 5.0) for the active tier */
  compositeChallenge: number;
  /** Top 2 signature dimensions for concise card summary */
  topAxes: Array<{ axis: RadarAxisMeta; score: number }>;
  /** Poetic radar silhouette classification label */
  archetypeLabel: string;
  /** Spoiler-free per-axis commentary */
  axisNotes: Record<RadarAxisKey, string>;
  /** Linked v4.0 difficulty pacing & ending profile */
  difficultyProfile: ModuleDifficultyProfile;
}

/**
 * Handcrafted taxonomy & 6-axis difficulty radar profiles for ALL 31 playable worlds:
 * - 11 Official Campaigns (1 tutorial + 10 built-in)
 * - 20 Community Expansion Campaigns (content/community-modules/*.trpg.json)
 */
export const SCENARIO_TAXONOMY_SEEDS: Record<string, ScenarioTaxonomySeed> = {
  // =========================================================================
  // 11 OFFICIAL CAMPAIGNS
  // =========================================================================
  mod_tutorial_watch: {
    moduleId: 'mod_tutorial_watch',
    title: '新手实训：失窃的星铜怀表',
    category: 'urban_campus',
    secondaryCategory: 'cozy_heist',
    tone: 'warm_whimsical',
    pace: 'quick',
    starRating: 1,
    soloFriendly: 5,
    bestFor: '首次接触跑团的零基础玩家 · 2 分钟建立桌面手感',
    vibeKeywords: ['零门槛实训', '老街探案', '温情双线'],
    radar: { deduction: 2.0, lethality: 1.0, horror: 1.0, combat: 1.5, social: 3.5, replay: 3.0 },
    axisNotes: {
      deduction: '四拍清晰引导，轻松学会搜证、听音与线索串联。',
      lethality: '极低致死风险，重点在于体验自由宣言与检定手感。',
      horror: '温暖煤油灯老街氛围，零恐怖惊吓。',
      combat: '末尾包含一次轻快截击对抗，亦可纯靠嘴炮和平化解。',
      social: '与老钟表匠陈伯及关键人物对话可解锁暖心师徒伏笔。',
      replay: '别看篇幅短，依然支持和解、智擒与追查买主三条收尾。'
    },
    matchAliases: ['失窃的星铜怀表', '星铜怀表']
  },

  mod_midnight_dorm_404: {
    moduleId: 'mod_midnight_dorm_404',
    title: '子夜四〇四：旧实验楼怪谈',
    category: 'urban_campus',
    secondaryCategory: 'locked_room_meta',
    tone: 'suspense_mystery',
    pace: 'oneshot',
    starRating: 3,
    soloFriendly: 5,
    bestFor: '同学语音开黑首推 · 喜欢都市怪谈与轻度微恐的玩家',
    vibeKeywords: ['校园微恐', '声学怪谈', '开黑首推'],
    radar: { deduction: 4.0, lethality: 2.5, horror: 3.5, combat: 2.0, social: 4.0, replay: 4.0 },
    axisNotes: {
      deduction: '多楼层时间线与声学异常环环相扣，拼图感极佳。',
      lethality: '直面风险可控，但贸然破坏设备会令局面急转直下。',
      horror: '停电暴雨夜与模仿熟人声音的 19Hz 低频营造出恰到好处的鸡皮疙瘩。',
      combat: '偏探索解谜与规避，正面硬拼并非最优解。',
      social: '与室友、学姐和值班人员的吐槽与信任互动极富青春代入感。',
      replay: '支持完美消弭、断电脱逃与温情隐藏彩蛋等多条结局。'
    },
    matchAliases: ['子夜四〇四', '旧实验楼怪谈']
  },

  mod_celadon_pawnshop: {
    moduleId: 'mod_celadon_pawnshop',
    title: '青瓷雨夜：古镇当铺的第七口箱',
    category: 'folk_retro',
    secondaryCategory: 'locked_room_meta',
    tone: 'suspense_mystery',
    pace: 'oneshot',
    starRating: 3,
    soloFriendly: 5,
    bestFor: '偏爱民国烟雨、中式志怪与厚重文化韵味的调查员',
    vibeKeywords: ['民国江南', '民俗志怪', '中式推理'],
    radar: { deduction: 4.0, lethality: 3.0, horror: 3.5, combat: 2.5, social: 4.5, replay: 4.5 },
    axisNotes: {
      deduction: '当票账册、戏台曲牌与地库七箱彼此呼应，抽丝剥茧感十足。',
      lethality: '河水倒灌与古宅机关构成持续生存威胁，需合理管理道具。',
      horror: '雨巷水磨调戏腔与死当旧约带来沉静幽微的中式阴森意境。',
      combat: '以避险破禁与道具应对为主，保留紧要关头的惊险交锋。',
      social: '古镇掌柜、戏班旧人与族老各有隐衷，嘴炮与察言观色收益极高。',
      replay: '四大特色结局与多处烟雨支线，值得二刷深挖百年镇水秘辛。'
    },
    matchAliases: ['青瓷雨夜', '第七口箱']
  },

  mod_sky_ark: {
    moduleId: 'mod_sky_ark',
    title: '云海方舟：风蚀浮空城遗迹',
    category: 'arcane_steampunk',
    secondaryCategory: 'dungeon_epic',
    tone: 'heroic_adventure',
    pace: 'oneshot',
    starRating: 3,
    soloFriendly: 5,
    bestFor: '热爱天空之城浪漫、蒸汽魔导与热血奇观冒险的玩家',
    vibeKeywords: ['浮空飞艇', '雷暴奇观', '热血外交'],
    radar: { deduction: 3.0, lethality: 3.0, horror: 1.5, combat: 4.0, social: 4.0, replay: 4.5 },
    axisNotes: {
      deduction: '星盘机关与风车动力谜题明快直观，不卡节奏。',
      lethality: '高空雷暴风压与发条守卫具备实打实的压迫感。',
      horror: '以壮阔赤霞云海与探索史诗感为主，心理惊悚极低。',
      combat: '悬桥机动、法术掩护与飞艇抢滩让 D&D 5e 战斗大放异彩。',
      social: '与空贼团斗智甚至化敌为友，外交路线爽感十足。',
      replay: '支持双城共明、空贼结盟、险胜突围等高燃多分支结局。'
    },
    matchAliases: ['云海方舟', '风蚀浮空城']
  },

  mod_acorn_bell: {
    moduleId: 'mod_acorn_bell',
    title: '微光鼠堡：失落的橡果钟',
    category: 'cozy_heist',
    secondaryCategory: 'dungeon_epic',
    tone: 'warm_whimsical',
    pace: 'oneshot',
    starRating: 2,
    soloFriendly: 5,
    bestFor: '喜欢吉卜力式微缩童话、潜行奇招与零暴力和平通关的玩家',
    vibeKeywords: ['微缩童话', '绘本潜行', '治愈友好'],
    radar: { deduction: 2.5, lethality: 2.0, horror: 1.0, combat: 2.5, social: 4.5, replay: 4.5 },
    axisNotes: {
      deduction: '机关路径清晰有趣，考验对微缩环境尺度的巧妙想象。',
      lethality: '若惊动庞大猫头鹰领主颇为惊险，但逃生与巧思空间充裕。',
      horror: '纯粹温暖的秋晨童话绘本基调，全年龄轻松畅玩。',
      combat: '纽扣圆盾配绣花针细剑趣味满满，但也可全程无伤潜行通关。',
      social: '镇民交互与跨物种和平交涉是本剧本最动人的高光。',
      replay: '和平之约、无声神偷、萤火突围四线并行，创意解法极多。'
    },
    matchAliases: ['微光鼠堡', '失落的橡果钟']
  },

  mod_fog_lighthouse: {
    moduleId: 'mod_fog_lighthouse',
    title: '雾灯守望塔：沉雾中的回声',
    category: 'locked_room_meta',
    secondaryCategory: 'folk_retro',
    tone: 'thriller_horror',
    pace: 'oneshot',
    starRating: 4,
    soloFriendly: 4,
    bestFor: '偏爱经典孤岛克苏鲁、涨潮紧迫感与诗意救赎的调查员',
    vibeKeywords: ['孤岛灯塔', '大潮倒计时', '经典克苏鲁'],
    radar: { deduction: 4.0, lethality: 4.0, horror: 4.5, combat: 2.5, social: 3.5, replay: 4.0 },
    axisNotes: {
      deduction: '灯塔日志、菲涅耳透镜与海底七拍雾号共同拼出三十年海难脉络。',
      lethality: '大潮封路与断光危机步步紧逼，错误动线将陷入孤岛绝境。',
      horror: '墨黑雾海、潮湿盐雾与非人呼唤带来纯正拉夫克拉夫特式孤寂压迫。',
      combat: '以险境逃生、照明争夺与机械抢修为主，正面缠斗代价高昂。',
      social: '与守塔旧人与老船夫的试探交锋能撬开最关键的引渡线索。',
      replay: '从万船归港的诗意真结局到绝望深海吞没，张力跨度极大。'
    },
    matchAliases: ['雾灯守望塔', '沉雾中的回声']
  },

  mod_mist_harbor_express: {
    moduleId: 'mod_mist_harbor_express',
    title: '雾港末班车：失踪的第七节车厢',
    category: 'locked_room_meta',
    secondaryCategory: 'urban_campus',
    tone: 'suspense_mystery',
    pace: 'oneshot',
    starRating: 2,
    soloFriendly: 5,
    bestFor: '暴风雪山庄密室入门首推 · 喜欢蒸汽列车推理与人性抉择的玩家',
    vibeKeywords: ['蒸汽列车', '暴风雪密室', '道德抉择'],
    radar: { deduction: 3.5, lethality: 2.5, horror: 3.0, combat: 2.0, social: 4.5, replay: 4.0 },
    axisNotes: {
      deduction: '六节车厢动线清晰直观，极适合第一次体验密室搜证的队伍。',
      lethality: '锅炉失压与寒雾蔓延节奏克制，给予充足缓冲与修正机会。',
      horror: '风雪夜班车与多出的铜铃车门自带经典灵异悬疑质感。',
      combat: '偏重搜证、车厢机关与危机抢险，战斗压力轻量。',
      social: '车厢各色乘客都有隐秘过去，逐一深聊极具侦探剧满足感。',
      replay: '在稳妥自保与体面救赎间的道德分岔让结局回味悠长。'
    },
    matchAliases: ['雾港末班车', '第七节车厢']
  },

  mod_starfall_academy: {
    moduleId: 'mod_starfall_academy',
    title: '星坠学院：失控的秘法钟楼',
    category: 'arcane_steampunk',
    secondaryCategory: 'cozy_heist',
    tone: 'heroic_adventure',
    pace: 'oneshot',
    starRating: 2,
    soloFriendly: 5,
    bestFor: 'D&D 5e 新手开黑首选 · 享受魔法学院解谜与施法高光的冒险者',
    vibeKeywords: ['奇幻学院', '星象谜题', '5e 新手首推'],
    radar: { deduction: 3.5, lethality: 2.0, horror: 1.5, combat: 3.5, social: 3.5, replay: 4.0 },
    axisNotes: {
      deduction: '星图符石与禁书廊暗线设计巧妙，团队分头调查效率拉满。',
      lethality: '容错率友好，即使触发魔像警戒也有多种脱身与智取手段。',
      horror: '整体洋溢奇幻学院庆典气息，仅在高空裂隙处略具危机感。',
      combat: '兼顾奥术法术创意施展与压轴高空魔导对决，节奏爽快。',
      social: '教导主任、学徒与发条信使皮普让校园互动鲜活有趣。',
      replay: '四重结局与极光彩蛋鼓励不同职业组合尝试花式解法。'
    },
    matchAliases: ['星坠学院', '秘法钟楼']
  },

  mod_blackwood_manor: {
    moduleId: 'mod_blackwood_manor',
    title: '布莱克伍德庄园的回声',
    category: 'folk_retro',
    secondaryCategory: 'locked_room_meta',
    tone: 'thriller_horror',
    pace: 'oneshot',
    starRating: 4,
    soloFriendly: 4,
    bestFor: '硬派经典 CoC 爱好者 · 追求哥特古宅压迫感与硬核求生的玩家',
    vibeKeywords: ['维多利亚古宅', '哥特惊悚', '硬派 CoC'],
    radar: { deduction: 4.0, lethality: 4.5, horror: 4.5, combat: 3.0, social: 3.5, replay: 4.0 },
    axisNotes: {
      deduction: '家族遗产、藏书暗格与地下祭坛线索层层递进，细节控狂喜。',
      lethality: '山洪断路、午夜暗表与古神仪式三重夹击，失误代价沉重。',
      horror: '暴雨悬崖古宅、滴水不漏的老管家与地下低语将压抑感拉满。',
      combat: '既有古宅潜入周旋，也可能在地下酒窖爆发命悬一线的恶战。',
      social: '试探老管家与家族成员口风极需分寸，打草惊蛇会加速危机。',
      replay: '终结仪式、执掌秘密或烈火逃生等多种收束，重玩张力强劲。'
    },
    matchAliases: ['布莱克伍德庄园']
  },

  mod_greystone_ruins: {
    moduleId: 'mod_greystone_ruins',
    title: '灰岩哨站：哥布林遗迹',
    category: 'dungeon_epic',
    tone: 'heroic_adventure',
    pace: 'oneshot',
    starRating: 3,
    soloFriendly: 4,
    bestFor: '热爱战术地图走位、地形伏击与经典 D&D 地下城冒险的队伍',
    vibeKeywords: ['经典地城', '战术地形', '阴谋反转'],
    radar: { deduction: 2.5, lethality: 3.5, horror: 1.5, combat: 5.0, social: 3.0, replay: 4.0 },
    axisNotes: {
      deduction: '表层清剿任务下藏着一条出人意料的幕后暗线等待深挖。',
      lethality: '白骨绊索、高台伏兵与号角增援具备正统地城致死威胁。',
      horror: '偏硬朗冒险热血基调，几乎没有精神污染压力。',
      combat: '战图推柱、绕后伏击、矮人机关与强敌团战全面拉满！',
      social: '既能与矮人老铁匠建立深厚情谊，也能靠奇谋说服怯懦斥候。',
      replay: '正面强攻、外交奇谋与揭破真凶三种打法体验截然不同。'
    },
    matchAliases: ['灰岩哨站', '哥布林遗迹']
  },

  mod_orpheus_zero_second: {
    moduleId: 'mod_orpheus_zero_second',
    title: '零秒乘客：俄耳甫斯号',
    category: 'locked_room_meta',
    secondaryCategory: 'folk_retro',
    tone: 'thriller_horror',
    pace: 'campaign',
    starRating: 5,
    soloFriendly: 4,
    bestFor: '硬核推理控 / 元叙事发烧友 · 首开强烈建议选「剧情沉浸档」',
    vibeKeywords: ['3A 旗舰长篇', '六重元叙事', '不可靠 AI'],
    radar: { deduction: 5.0, lethality: 4.5, horror: 5.0, combat: 3.0, social: 4.5, replay: 5.0 },
    axisNotes: {
      deduction: '双轨时间切片、静默历史覆写、打孔卡核对与逆向密室六重咬合，脑力天花板！',
      lethality: '闰秒畸变度持续攀升，盲目重启或草率行动会让终局危机成倍恶化。',
      horror: '当连叙述者本身都不可轻信、记录悄然变脸时，心理压迫无出其右。',
      combat: '聚焦盲区反侦察、配电切网与双轨同步博弈，策略性远大于无脑拼刀。',
      social: '同桌跨轨对讲机协作、识破隐瞒与对抗主脑话术交锋，心理戏登峰造极。',
      replay: '四位调查员专属原罪视角 + 四重震撼结局，二周目处处是伏笔！'
    },
    matchAliases: ['零秒乘客', '俄耳甫斯号']
  },

  // =========================================================================
  // 20 COMMUNITY EXPANSION CAMPAIGNS
  // =========================================================================
  mod_comm_alpine_sanatorium: {
    moduleId: 'mod_comm_alpine_sanatorium',
    title: '雪山疗养院：七号病房的钟摆',
    category: 'locked_room_meta',
    secondaryCategory: 'folk_retro',
    tone: 'thriller_horror',
    pace: 'campaign',
    starRating: 4,
    soloFriendly: 4,
    bestFor: '暴风雪山庄死忠粉 · 喜欢封闭空间心理博弈的 3–4 人桌',
    vibeKeywords: ['雪山孤境', '心理悬疑', '钟摆怪谈'],
    radar: { deduction: 4.5, lethality: 3.5, horror: 4.5, combat: 2.0, social: 4.0, replay: 4.0 },
    axisNotes: {
      deduction: '病房记录、作息时钟与雪崩孤立时间线严密咬合。',
      horror: '大雪封山与寂静走廊里的规律钟摆声令人神经紧绷。',
      social: '医生、护工与病患各执一词，分辨真话与妄想极具挑战。'
    },
    matchAliases: ['雪山疗养院', '七号病房']
  },

  mod_comm_amber_heist: {
    moduleId: 'mod_comm_amber_heist',
    title: '琥珀酒馆劫案：盗贼公会的三把钥匙',
    category: 'cozy_heist',
    secondaryCategory: 'dungeon_epic',
    tone: 'warm_whimsical',
    pace: 'oneshot',
    starRating: 2,
    soloFriendly: 5,
    bestFor: '想玩一场欢乐城市潜行、花式整活与临场救场的轻松团',
    vibeKeywords: ['城市潜行', '劫案喜剧', '盗贼公会'],
    radar: { deduction: 3.0, lethality: 2.0, horror: 1.0, combat: 3.0, social: 4.5, replay: 4.5 },
    axisNotes: {
      social: '伪装混入、调虎离山与临场胡扯是整场劫案的灵魂笑点。',
      replay: '三把钥匙可按任意顺序组合声东击西，套路层出不穷。'
    },
    matchAliases: ['琥珀酒馆劫案', '盗贼公会的三把钥匙']
  },

  mod_comm_antarctic_icecore: {
    moduleId: 'mod_comm_antarctic_icecore',
    title: '极地科考站：冰芯里的第三种心跳',
    category: 'locked_room_meta',
    tone: 'thriller_horror',
    pace: 'campaign',
    starRating: 4,
    soloFriendly: 4,
    bestFor: '致敬《怪形》式科幻克苏鲁 · 热爱极寒生存与猜忌张力的玩家',
    vibeKeywords: ['南极科幻', '极寒孤立', '克苏鲁'],
    radar: { deduction: 4.0, lethality: 4.5, horror: 5.0, combat: 3.0, social: 3.5, replay: 4.0 },
    axisNotes: {
      lethality: '极夜暴风雪与电力配给让每一次外出采样都如履薄冰。',
      horror: '远古冰芯苏醒的异质心跳与封闭科考站猜疑感直接拉满。'
    },
    matchAliases: ['极地科考站', '第三种心跳']
  },

  mod_comm_astral_station: {
    moduleId: 'mod_comm_astral_station',
    title: '星界列车站：误点千年的银翼旅团',
    category: 'arcane_steampunk',
    secondaryCategory: 'cozy_heist',
    tone: 'heroic_adventure',
    pace: 'oneshot',
    starRating: 3,
    soloFriendly: 5,
    bestFor: '钟情星界奇幻浪漫、多元宇宙列车与轻史诗冒险的旅者',
    vibeKeywords: ['星界铁道', '轻史诗', '奇幻浪漫'],
    radar: { deduction: 3.0, lethality: 2.5, horror: 1.5, combat: 3.5, social: 4.0, replay: 4.5 },
    axisNotes: {
      social: '跨越位面的候车旅人与银翼乘务组充满诗意与戏剧张力。',
      replay: '月台岔轨与星界票据选择通向截然不同的旅程终点。'
    },
    matchAliases: ['星界列车站', '银翼旅团']
  },

  mod_comm_bronze_museum: {
    moduleId: 'mod_comm_bronze_museum',
    title: '博物院惊魂夜：青铜饕餮的低语',
    category: 'folk_retro',
    secondaryCategory: 'urban_campus',
    tone: 'suspense_mystery',
    pace: 'campaign',
    starRating: 3,
    soloFriendly: 5,
    bestFor: '博物馆夜游爱好者 · 喜欢文物考古与现代都市微恐结合的玩家',
    vibeKeywords: ['考古调查', '博物院夜游', '青铜古器'],
    radar: { deduction: 4.0, lethality: 3.0, horror: 3.5, combat: 2.5, social: 3.5, replay: 4.0 },
    axisNotes: {
      deduction: '铭文拓片、展柜布防与失踪馆藏构成严谨的博物院探案闭环。',
      horror: '闭馆后的漆黑展厅与低沉金石共振自带沉浸式微恐氛围。'
    },
    matchAliases: ['博物院惊魂夜', '青铜饕餮']
  },

  mod_comm_clockwork_bell: {
    moduleId: 'mod_comm_clockwork_bell',
    title: '发条钟表城：停摆大本钟的十二齿轮',
    category: 'arcane_steampunk',
    secondaryCategory: 'dungeon_epic',
    tone: 'heroic_adventure',
    pace: 'campaign',
    starRating: 3,
    soloFriendly: 4,
    bestFor: '蒸汽朋克与大型机械机关谜题爱好者',
    vibeKeywords: ['蒸汽朋克', '机械机关城', '高塔解谜'],
    radar: { deduction: 4.0, lethality: 3.0, horror: 1.5, combat: 4.0, social: 3.0, replay: 4.0 },
    axisNotes: {
      deduction: '十二齿轮传动逻辑与钟楼升降路线构成精巧的空间谜题。',
      combat: '在运转的巨大黄铜齿轮阵中闪转腾挪与构装体交手相当带感。'
    },
    matchAliases: ['发条钟表城', '十二齿轮']
  },

  mod_comm_coral_corsair: {
    moduleId: 'mod_comm_coral_corsair',
    title: '珊瑚海盗王：沉没星辰号的藏宝图',
    category: 'dungeon_epic',
    secondaryCategory: 'cozy_heist',
    tone: 'heroic_adventure',
    pace: 'campaign',
    starRating: 3,
    soloFriendly: 4,
    bestFor: '2–4 人热血开黑 · 想要航海寻宝、群岛夺旗与爽快混战的队伍',
    vibeKeywords: ['海盗群岛', '航海寻宝', '热血开黑'],
    radar: { deduction: 2.5, lethality: 3.5, horror: 1.5, combat: 4.5, social: 4.0, replay: 4.5 },
    axisNotes: {
      combat: '甲板接舷战、暗礁夺宝与海怪遭遇令动作戏从头燃到尾。',
      social: '与各方海盗船长吹牛结盟或黑吃黑充满加勒比式欢脱张力。'
    },
    matchAliases: ['珊瑚海盗王', '沉没星辰号']
  },

  mod_comm_dragonbone_library: {
    moduleId: 'mod_comm_dragonbone_library',
    title: '龙骨图书馆：失控的活体魔典',
    category: 'arcane_steampunk',
    tone: 'suspense_mystery',
    pace: 'campaign',
    starRating: 3,
    soloFriendly: 4,
    bestFor: '喜爱奥术谜题、活体魔典异变与学院派奇幻调查的 3–4 人桌',
    vibeKeywords: ['奥术解谜', '魔典异变', '宏大书海'],
    radar: { deduction: 4.0, lethality: 3.0, horror: 2.5, combat: 3.5, social: 3.5, replay: 4.0 },
    axisNotes: {
      deduction: '失控书页改写楼层规则，需善用奥术学识破译禁书目录。',
      combat: '活体典籍与纸页构装体提供别具一格的法术机制战斗。'
    },
    matchAliases: ['龙骨图书馆', '活体魔典']
  },

  mod_comm_dunhuang_post: {
    moduleId: 'mod_comm_dunhuang_post',
    title: '敦煌残卷：沙海古驿站的夜歌',
    category: 'folk_retro',
    tone: 'suspense_mystery',
    pace: 'campaign',
    starRating: 4,
    soloFriendly: 4,
    bestFor: '钟爱大漠孤烟、民国丝路考古与苍凉民俗悬疑的调查员',
    vibeKeywords: ['丝路大漠', '民国考古', '民俗怪谈'],
    radar: { deduction: 4.0, lethality: 3.5, horror: 4.0, combat: 3.0, social: 4.0, replay: 4.5 },
    axisNotes: {
      deduction: '残卷壁画、古驿商旅与风沙异象交织出宏阔的历史谜局。',
      horror: '黄沙埋骨的荒漠夜歌与神秘商队带来独特苍茫诡谲感。'
    },
    matchAliases: ['敦煌残卷', '沙海古驿站']
  },

  mod_comm_frostgiant_forge: {
    moduleId: 'mod_comm_frostgiant_forge',
    title: '霜巨人锻炉：永冬山巅的熄火圣锤',
    category: 'dungeon_epic',
    tone: 'heroic_adventure',
    pace: 'campaign',
    starRating: 4,
    soloFriendly: 3,
    bestFor: '追求硬核北欧史诗战、高寒地城资源管理与巨兽对决的 D&D 团',
    vibeKeywords: ['北欧史诗', '高寒地城', '硬核 Boss 战'],
    radar: { deduction: 2.0, lethality: 4.5, horror: 2.0, combat: 5.0, social: 2.5, replay: 4.0 },
    axisNotes: {
      lethality: '极寒环境消耗叠加巨神级重击，极考验队伍配合与续航。',
      combat: '史诗级多阶段 Boss 战与熔炉地形互动，D&D 战斗党不容错过！'
    },
    matchAliases: ['霜巨人锻炉', '熄火圣锤']
  },

  mod_comm_glass_pyramid: {
    moduleId: 'mod_comm_glass_pyramid',
    title: '沙漏商队：玻璃金字塔的古墓诅咒',
    category: 'dungeon_epic',
    secondaryCategory: 'arcane_steampunk',
    tone: 'heroic_adventure',
    pace: 'campaign',
    starRating: 4,
    soloFriendly: 4,
    bestFor: '喜爱沙漠古墓探险、时间沙漏机关与诅咒博弈的冒险小队',
    vibeKeywords: ['沙漠古墓', '沙漏机关', '诅咒冒险'],
    radar: { deduction: 3.5, lethality: 4.0, horror: 2.5, combat: 4.5, social: 3.0, replay: 4.0 },
    axisNotes: {
      deduction: '折射镜阵与倒流沙漏机关将解谜与地城闯关合二为一。',
      lethality: '古墓诅咒与流沙陷阱环伺，每一步都需谨慎探路。'
    },
    matchAliases: ['沙漏商队', '玻璃金字塔']
  },

  mod_comm_glowshroom_market: {
    moduleId: 'mod_comm_glowshroom_market',
    title: '地下蘑菇市集：发光菌丝的商战委托',
    category: 'cozy_heist',
    secondaryCategory: 'arcane_steampunk',
    tone: 'warm_whimsical',
    pace: 'campaign',
    starRating: 2,
    soloFriendly: 5,
    bestFor: '喜爱奇幻市井烟火、商业谈判与轻松探索幽暗地域的玩家',
    vibeKeywords: ['荧光市集', '奇幻商战', '轻松冒险'],
    radar: { deduction: 3.0, lethality: 2.0, horror: 1.5, combat: 2.5, social: 5.0, replay: 4.5 },
    axisNotes: {
      social: '与地底各族商贩讨价还价、合纵连横是全场最痛快的玩法！',
      replay: '多方委托与商业站队带来意想不到的多线喜剧结局。'
    },
    matchAliases: ['地下蘑菇市集', '发光菌丝']
  },

  mod_comm_kowloon_1989: {
    moduleId: 'mod_comm_kowloon_1989',
    title: '霓虹暗巷：1989 九龙城寨录音机',
    category: 'urban_campus',
    secondaryCategory: 'folk_retro',
    tone: 'suspense_mystery',
    pace: 'oneshot',
    starRating: 3,
    soloFriendly: 5,
    bestFor: '偏爱复古港风、赛博霓虹烟火与卡带都市怪谈的调查员',
    vibeKeywords: ['89 港风', '九龙城寨', '磁带微恐'],
    radar: { deduction: 4.0, lethality: 3.0, horror: 3.5, combat: 3.0, social: 4.5, replay: 4.0 },
    axisNotes: {
      deduction: '立体迷宫般的城寨天台与旧卡带录音串联起尘封江湖往事。',
      social: '茶餐厅老板、城寨街坊与江湖旧识个个有戏，广式市井味十足。'
    },
    matchAliases: ['霓虹暗巷', '九龙城寨']
  },

  mod_comm_mariana_sub: {
    moduleId: 'mod_comm_mariana_sub',
    title: '深海潜艇：马里亚纳 11000 米失联录',
    category: 'locked_room_meta',
    tone: 'thriller_horror',
    pace: 'campaign',
    starRating: 5,
    soloFriendly: 4,
    bestFor: '深海幽闭恐惧挑战者 · 追求高压极限求生与克苏鲁巨物压迫的硬核桌',
    vibeKeywords: ['万米深海', '幽闭潜艇', '高压求生'],
    radar: { deduction: 4.0, lethality: 5.0, horror: 5.0, combat: 3.0, social: 3.5, replay: 4.0 },
    axisNotes: {
      lethality: '水压、氧气与艇壳裂缝三重死线，一处舱室失守便是灭顶之灾。',
      horror: '万米无光海沟的金属呻吟与声呐未知巨影压迫感直冲天灵盖！'
    },
    matchAliases: ['深海潜艇：', '马里亚纳']
  },

  mod_comm_metro_line_zero: {
    moduleId: 'mod_comm_metro_line_zero',
    title: '零号地铁线：末班之后的换乘站',
    category: 'urban_campus',
    secondaryCategory: 'locked_room_meta',
    tone: 'suspense_mystery',
    pace: 'campaign',
    starRating: 3,
    soloFriendly: 5,
    bestFor: '宿舍同学群开黑绝配 · 热爱现代规则怪谈与都市传说探索的玩家',
    vibeKeywords: ['地铁怪谈', '现代都市', '同学开黑'],
    radar: { deduction: 4.0, lethality: 3.0, horror: 4.0, combat: 2.0, social: 4.0, replay: 4.5 },
    axisNotes: {
      deduction: '站台时刻表、换乘规则与异常广播组成紧凑的规则怪谈谜局。',
      horror: '日常通勤地铁在末班后滑入异境，熟悉场景带来的反差微恐极强。'
    },
    matchAliases: ['零号地铁线', '末班之后的换乘站']
  },

  mod_comm_midnight_projector: {
    moduleId: 'mod_comm_midnight_projector',
    title: '旧放映室：没有片尾字幕的午夜场',
    category: 'urban_campus',
    tone: 'thriller_horror',
    pace: 'campaign',
    starRating: 3,
    soloFriendly: 4,
    bestFor: '电影迷与高校怪谈爱好者 · 喜欢胶片戏中戏叙事诡计的队伍',
    vibeKeywords: ['午夜影院', '胶片怪谈', '戏中戏'],
    radar: { deduction: 4.0, lethality: 3.0, horror: 4.0, combat: 2.0, social: 3.5, replay: 4.5 },
    axisNotes: {
      deduction: '银幕内外镜头剪辑与现实放映室互为镜像，推理反转巧妙。',
      horror: '老式 35mm 胶片嗒嗒声与永远不落幕的午夜场令人背脊发凉。'
    },
    matchAliases: ['旧放映室', '午夜场']
  },

  mod_comm_mirror_circus: {
    moduleId: 'mod_comm_mirror_circus',
    title: '镜面迷宫：偷走影子的戏法马戏团',
    category: 'cozy_heist',
    secondaryCategory: 'arcane_steampunk',
    tone: 'suspense_mystery',
    pace: 'campaign',
    starRating: 3,
    soloFriendly: 5,
    bestFor: '喜爱奇幻嘉年华、魔术戏法解谜与奇幻微悬疑的玩家',
    vibeKeywords: ['镜面迷宫', '戏法马戏团', '奇幻解谜'],
    radar: { deduction: 4.0, lethality: 2.5, horror: 2.5, combat: 3.0, social: 4.0, replay: 4.5 },
    axisNotes: {
      deduction: '折射幻象与魔术师障眼法需要跳出常规视角才能识破。',
      social: '各怀绝技的马戏团艺人与古怪团长让剧场演绎趣味横生。'
    },
    matchAliases: ['镜面迷宫', '戏法马戏团']
  },

  mod_comm_owl_post: {
    moduleId: 'mod_comm_owl_post',
    title: '猫头鹰驿站：翡翠森林的快递风波',
    category: 'cozy_heist',
    tone: 'warm_whimsical',
    pace: 'oneshot',
    starRating: 1,
    soloFriendly: 5,
    bestFor: '零压治愈入坑首选 · 想轻松体验奇幻跑团欢乐日常的新手与休闲桌',
    vibeKeywords: ['治愈奇幻', '奇幻快递', '新手极友好'],
    radar: { deduction: 2.0, lethality: 1.0, horror: 1.0, combat: 2.0, social: 4.5, replay: 4.0 },
    axisNotes: {
      lethality: '全平台最温和的奇幻冒险之一，几乎没有致命翻车风险。',
      social: '替森林邻里派件解围、处理鸡飞狗跳的小乌龙，满屏暖意。'
    },
    matchAliases: ['猫头鹰驿站', '翡翠森林']
  },

  mod_comm_saltlake_stele: {
    moduleId: 'mod_comm_saltlake_stele',
    title: '盐湖古镇：潮水退去后的白骨碑',
    category: 'folk_retro',
    tone: 'thriller_horror',
    pace: 'campaign',
    starRating: 4,
    soloFriendly: 4,
    bestFor: '钟爱西部公路悬疑、荒原小镇秘教与沉郁宿命感的调查员',
    vibeKeywords: ['荒原公路', '盐湖古镇', '秘教怪谈'],
    radar: { deduction: 4.0, lethality: 4.0, horror: 4.5, combat: 3.0, social: 3.5, replay: 4.0 },
    axisNotes: {
      lethality: '荒原孤镇孤立无援，一旦触怒古镇暗流将面临严峻围堵。',
      horror: '干涸盐壳下露出的白骨古碑与冷漠镇民营造强烈公路诡异感。'
    },
    matchAliases: ['盐湖古镇', '白骨碑']
  },

  mod_comm_shanghai_paramount: {
    moduleId: 'mod_comm_shanghai_paramount',
    title: '百乐门夜曲：1936 消失的头牌歌女',
    category: 'folk_retro',
    secondaryCategory: 'urban_campus',
    tone: 'suspense_mystery',
    pace: 'campaign',
    starRating: 3,
    soloFriendly: 5,
    bestFor: '民国谍战悬疑控 · 享受爵士舞厅交际、多方势力周旋的社交推理桌',
    vibeKeywords: ['1936 上海', '爵士舞厅', '交际推理'],
    radar: { deduction: 4.5, lethality: 3.0, horror: 3.0, combat: 2.5, social: 5.0, replay: 4.5 },
    axisNotes: {
      deduction: '舞厅秘闻、租界暗线与歌女失踪之谜层层反转，韵味十足。',
      social: '十里洋场的名流、报馆记者与青帮旧势交锋，社交演绎天花板！'
    },
    matchAliases: ['百乐门夜曲', '头牌歌女']
  }
};

export const ALL_TAXONOMY_MODULE_IDS = Object.keys(SCENARIO_TAXONOMY_SEEDS);

function roundHalf(n: number): number {
  const clamped = Math.max(1, Math.min(5, n));
  return Math.round(clamped * 2) / 2;
}

function clampStar(n: number): 1 | 2 | 3 | 4 | 5 {
  if (n <= 1) return 1;
  if (n >= 5) return 5;
  return Math.round(n) as 1 | 2 | 3 | 4 | 5;
}

/**
 * Computes tier-adjusted radar scores without altering actual dice probabilities:
 * reflects AI Director hint cadence, Fail-Forward grace, and crisis clock speed.
 */
export function computeTierAdjustedRadar(
  base: ScenarioRadarScores,
  tier: DifficultyTierKey
): ScenarioRadarScores {
  if (tier === 'classic') {
    return { ...base };
  }
  if (tier === 'story') {
    return {
      deduction: roundHalf(base.deduction - 0.6),
      lethality: roundHalf(base.lethality - 0.9),
      horror: roundHalf(base.horror - 0.7),
      combat: roundHalf(base.combat - 0.5),
      social: roundHalf(base.social + 0.2),
      replay: roundHalf(base.replay + 0.2)
    };
  }
  // hardcore
  return {
    deduction: roundHalf(base.deduction + 0.6),
    lethality: roundHalf(base.lethality + 0.9),
    horror: roundHalf(base.horror + 0.6),
    combat: roundHalf(base.combat + 0.6),
    social: roundHalf(base.social),
    replay: roundHalf(base.replay)
  };
}

export function computeCompositeChallenge(radar: ScenarioRadarScores): number {
  const weighted =
    radar.deduction * 0.28 +
    radar.lethality * 0.28 +
    radar.horror * 0.22 +
    radar.combat * 0.14 +
    radar.social * 0.08;
  return Math.round(Math.max(1, Math.min(5, weighted)) * 10) / 10;
}

export function resolveDifficultyBand(starRating: number): ScenarioDifficultyBand {
  if (starRating <= 2) return 'beginner';
  if (starRating >= 4) return 'hardcore';
  return 'intermediate';
}

function resolveArchetypeLabel(radar: ScenarioRadarScores, starRating: number): string {
  if (radar.deduction >= 4.5 && radar.horror >= 4.5 && radar.replay >= 4.5) {
    return '殿堂级烧脑元叙事';
  }
  if (radar.combat >= 4.5 && radar.lethality >= 3.5) {
    return '高燃战术地城';
  }
  if (radar.horror >= 4.5 && radar.lethality >= 4.0) {
    return '高压幽闭求生';
  }
  if (radar.social >= 4.5 && radar.horror <= 2.0) {
    return '温情演绎妙趣';
  }
  if (radar.social >= 4.5 && radar.deduction >= 4.0) {
    return '群像社交推理';
  }
  if (radar.deduction >= 4.0 && radar.horror >= 3.5) {
    return '抽丝剥茧悬疑';
  }
  if (radar.combat >= 3.5 && radar.replay >= 4.0) {
    return '奇观冒险远征';
  }
  if (starRating <= 2) {
    return '零压入坑佳作';
  }
  return '均衡沉浸跑团';
}

function defaultAxisNote(axis: RadarAxisKey, score: number): string {
  const band = score >= 4 ? 'high' : score >= 2.5 ? 'mid' : 'low';
  switch (axis) {
    case 'deduction':
      return band === 'high'
        ? '线索链路密集且环环相扣，善用线索推理板能极大提升破局效率。'
        : band === 'mid'
          ? '调查节奏明快清晰，结合场景互动与对话即可稳步拼合真相。'
          : '推理门槛温和直观，重点在于享受探索过程与临场发挥。';
    case 'lethality':
      return band === 'high'
        ? '危险与失误代价显著，合理保留体力、道具与掩护至关重要。'
        : band === 'mid'
          ? '存在适度危机倒计时与惊险场面，保持谨慎即可稳健通关。'
          : '致死风险极低，可放心尝试天马行空的自由行动。';
    case 'horror':
      return band === 'high'
        ? '心理压迫与未知诡异氛围浓烈，需时刻留意理智水位与照明。'
        : band === 'mid'
          ? '兼具悬疑紧张感与可读性，不会过度惊悚却充满沉浸回味。'
          : '画风明亮或偏冒险热血，心理惊悚压力极轻。';
    case 'combat':
      return band === 'high'
        ? '战术走位、地形机关与技能对抗占比突出，战图操作爽感十足。'
        : band === 'mid'
          ? '包含适度动作冲突与危机对抗，也保留智取绕开的余地。'
          : '以搜证探索与角色扮演为主，几乎不依赖硬碰硬战斗。';
    case 'social':
      return band === 'high'
        ? '人物群像鲜活立体，通过交涉、察言观色或结盟可撬动关键转折。'
        : band === 'mid'
          ? '适度穿插 NPC 对话与阵营选择，扮演空间自然顺畅。'
          : '重心偏向环境探索与正面挑战，社交周旋负担较轻。';
    case 'replay':
      return band === 'high'
        ? '拥有多条分支结局、隐藏彩蛋与多种解法，非常值得多周目体验。'
        : band === 'mid'
          ? '保留多路径推进与不同收尾走向，换个策略会收获新惊喜。'
          : '紧凑聚焦的线性高光体验，一气呵成读完主线。';
  }
}

function inferCustomSeed(input: ScenarioClassificationInput): ScenarioTaxonomySeed {
  const hay = `${input.title ?? ''} ${input.subtitle ?? ''} ${(input.tags ?? []).join(' ')}`.toLowerCase();
  const isDnd = input.rulesetPackId === 'dnd5e-subset' || /d&d|dnd|奇幻|地城|龙|魔导|海盗/.test(hay);
  const isCoc = input.rulesetPackId === 'coc7e-subset' || /coc|克苏鲁|调查|理智|怪谈|悬疑|恐怖/.test(hay);

  let category: ScenarioCategoryId = isDnd ? 'dungeon_epic' : 'urban_campus';
  if (/深海|潜艇|极地|南极|雪山|列车|灯塔|邮轮|密室|科幻|太空|闰秒/.test(hay)) {
    category = 'locked_room_meta';
  } else if (/民俗|民国|古镇|庄园|古宅|敦煌|上海|青铜|盐湖|哥特|戏/.test(hay)) {
    category = 'folk_retro';
  } else if (/学院|蒸汽|发条|浮空|飞艇|星界|魔导|图书馆|钟楼|奥术/.test(hay)) {
    category = 'arcane_steampunk';
  } else if (/童话|治愈|轻松|劫案|盗贼|鼠|猫头鹰|马戏|市集|快递/.test(hay)) {
    category = 'cozy_heist';
  } else if (/校园|都市|地铁|放映|城寨|霓虹|实验楼|新手/.test(hay)) {
    category = 'urban_campus';
  }

  const tone: ScenarioToneId =
    category === 'cozy_heist'
      ? 'warm_whimsical'
      : category === 'dungeon_epic' || category === 'arcane_steampunk'
        ? 'heroic_adventure'
        : /恐怖|深海|极地|庄园|盐湖|惊悚|克苏鲁/.test(hay)
          ? 'thriller_horror'
          : 'suspense_mystery';

  const dur = input.estimatedDuration ?? '';
  const pace: ScenarioPaceId = /分钟/.test(dur) && !/90|120|150/.test(dur)
    ? 'quick'
    : /3|4|5/.test(dur)
      ? 'campaign'
      : 'oneshot';

  const clueBonus = (input.cluesCount ?? 5) >= 8 ? 1 : 0;
  const clockBonus = (input.clocksCount ?? 2) >= 3 ? 0.5 : 0;

  const radar: ScenarioRadarScores = {
    deduction: roundHalf((isCoc ? 3.5 : 2.5) + clueBonus * 0.5),
    lethality: roundHalf((category === 'cozy_heist' ? 2.0 : 3.0) + clockBonus),
    horror: roundHalf(isCoc ? 3.5 : 1.5),
    combat: roundHalf(isDnd ? 4.0 : 2.5),
    social: 3.5,
    replay: roundHalf(3.5 + ((input.locationsCount ?? 4) >= 5 ? 0.5 : 0))
  };

  const starRating = clampStar(computeCompositeChallenge(radar));

  return {
    moduleId: input.id,
    title: input.title || '自定义跑团剧本',
    category,
    tone,
    pace,
    starRating,
    soloFriendly: 4,
    bestFor: isDnd ? '自定义奇幻冒险小队 · 支持自由探索与战图推进' : '自定义悬疑调查桌 · 支持自由搜证与联机协作',
    vibeKeywords: [
      SCENARIO_CATEGORY_MAP[category].shortLabel,
      SCENARIO_TONE_MAP[tone].label,
      SCENARIO_PACE_MAP[pace].label
    ],
    radar,
    axisNotes: {}
  };
}

/**
 * Infers a known official or community moduleId from a campaign title or explicit id.
 */
export function inferKnownModuleId(
  moduleIdOrCampaignName?: string | null
): string | null {
  if (typeof moduleIdOrCampaignName !== 'string') return null;
  const trimmed = moduleIdOrCampaignName.trim();
  if (!trimmed) return null;
  if (Object.hasOwn(SCENARIO_TAXONOMY_SEEDS, trimmed)) return trimmed;

  const lower = trimmed.toLowerCase();
  for (const seed of Object.values(SCENARIO_TAXONOMY_SEEDS)) {
    if (lower.includes(seed.title.toLowerCase())) return seed.moduleId;
    if (seed.matchAliases?.some((alias) => lower.includes(alias.toLowerCase()))) {
      return seed.moduleId;
    }
  }
  return null;
}

/**
 * Resolves full scenario category, taxonomy metadata, and 6-axis difficulty radar
 * (both baseline and active difficulty-tier adjusted) for ANY official, community,
 * or custom user-imported module.
 */
export function resolveScenarioTaxonomy(
  input: string | ScenarioClassificationInput,
  playStyleOrDiff?: CampaignPlayStyle | DeductionDifficulty | DifficultyTierKey | string | null
): ScenarioTaxonomyProfile {
  const raw = typeof input === 'string' ? { id: input } : input;
  const normalizedInput: ScenarioClassificationInput = {
    ...raw,
    id: typeof raw?.id === 'string' && raw.id && !Object.hasOwn(Object.prototype, raw.id)
      ? raw.id : 'mod_custom_unknown',
    title: typeof raw?.title === 'string' ? raw.title : '',
    tags: Array.isArray(raw?.tags) ? raw.tags : []
  };

  const isExplicitCustomModule = normalizedInput.id.startsWith('mod_custom');
  const matchedId =
    SCENARIO_TAXONOMY_SEEDS[normalizedInput.id]
      ? normalizedInput.id
      : isExplicitCustomModule
        ? null
        : inferKnownModuleId(normalizedInput.title ?? normalizedInput.id);

  const isHandcrafted = Boolean(matchedId && SCENARIO_TAXONOMY_SEEDS[matchedId]);
  const seed = isHandcrafted
    ? SCENARIO_TAXONOMY_SEEDS[matchedId!]
    : inferCustomSeed(normalizedInput);

  const activeTier = normalizeDifficultyTier(playStyleOrDiff);
  const difficultyProfile = getModuleDifficultyProfile(seed.moduleId, activeTier);
  const starDelta = activeTier === 'story' ? -1 : activeTier === 'hardcore' ? 1 : 0;
  const effectiveStarRating = clampStar(seed.starRating + starDelta);

  const baseRadar: ScenarioRadarScores = { ...seed.radar };
  const adjustedRadar = computeTierAdjustedRadar(baseRadar, activeTier);
  const compositeChallenge = computeCompositeChallenge(adjustedRadar);

  const difficultyBand = resolveDifficultyBand(seed.starRating);
  const difficultyBandMeta =
    SCENARIO_DIFFICULTY_BANDS.find((b) => b.id === difficultyBand) ?? SCENARIO_DIFFICULTY_BANDS[1];

  const topAxes = [...SCENARIO_RADAR_AXES]
    .map((axis) => ({ axis, score: adjustedRadar[axis.key] }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 2);

  const axisNotes = Object.fromEntries(
    SCENARIO_RADAR_AXES.map((axis) => [
      axis.key,
      seed.axisNotes[axis.key] ?? defaultAxisNote(axis.key, baseRadar[axis.key])
    ])
  ) as Record<RadarAxisKey, string>;

  return {
    moduleId: seed.moduleId,
    title: normalizedInput.title || seed.title,
    isHandcrafted,
    category: SCENARIO_CATEGORY_MAP[seed.category],
    secondaryCategory: seed.secondaryCategory ? SCENARIO_CATEGORY_MAP[seed.secondaryCategory] : null,
    tone: SCENARIO_TONE_MAP[seed.tone],
    pace: SCENARIO_PACE_MAP[seed.pace],
    starRating: seed.starRating,
    effectiveStarRating,
    activeTier,
    difficultyBand,
    difficultyBandMeta,
    soloFriendly: seed.soloFriendly,
    bestFor: seed.bestFor,
    vibeKeywords: [...seed.vibeKeywords],
    baseRadar,
    adjustedRadar,
    compositeChallenge,
    topAxes,
    archetypeLabel: resolveArchetypeLabel(adjustedRadar, effectiveStarRating),
    axisNotes,
    difficultyProfile: {
      ...difficultyProfile,
      title: normalizedInput.title || seed.title,
      starRating: seed.starRating,
      effectiveStarRating,
      soloFriendlyRating: seed.soloFriendly
    }
  };
}
