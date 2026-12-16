/**
 * Shared CoC 7e Deterministic Adjudication & Dual-LLM Judge Layer
 * for AI-Native Flagship Theaters (`module_thirteenth_lot` & `module_platform_four`).
 *
 * Pure, deterministic, 100% browser-safe (ZERO Zod or Node imports).
 */

import type { ScenarioCategoryId, ScenarioRadarScores } from '../modules/taxonomy.js';

export type FlagshipDifficultyMode = 'guided' | 'standard' | 'hardcore';
export type FlagshipCheckDifficulty = 'REGULAR' | 'HARD' | 'EXTREME';
export type FlagshipCheckTier = 'CRITICAL' | 'EXTREME' | 'HARD' | 'REGULAR' | 'FAILURE' | 'FUMBLE';

export interface FlagshipD100Result {
  skillName: string;
  skillValue: number;
  difficulty: FlagshipCheckDifficulty;
  target: number;
  roll: number;
  tensRolls: number[];
  onesRoll: number;
  bonusDice: number;
  penaltyDice: number;
  tier: FlagshipCheckTier;
  success: boolean;
  summary: string;
}

export interface FlagshipJudgeOutput {
  requires_roll: boolean;
  skill_name: string | null;
  difficulty: FlagshipCheckDifficulty;
  hit_fracture_npc?: string | null;
  panic_delta?: Record<string, number>;
  trust_delta?: Record<string, number>;
  platter_awakening_delta?: number;
  exposure_delta?: number;
  tide_delta?: number;
  pawn_secret_quality?: 'accepted' | 'rejected' | null;
  allowed_facts_for_narrator: string[];
}

export type FlagshipTheaterId = 'module_thirteenth_lot' | 'module_platform_four';

export interface FlagshipTheaterMeta {
  id: FlagshipTheaterId;
  title: string;
  subtitle: string;
  badge: string;
  kpRecommendation: 'ai_required';
  kpBadgeLabel: string;
  kpReason: string;
  categoryId: ScenarioCategoryId;
  starRating: 1 | 2 | 3 | 4 | 5;
  estimatedDuration: string;
  recommendedPlayers: string;
  palette: {
    bg: string;
    accent: string;
    secondary: string;
  };
  pitch: string;
  signatureMechanics: string[];
  radar: ScenarioRadarScores;
  axisNotes: Record<keyof ScenarioRadarScores, string>;
}

export const FLAGSHIP_THEATER_CATALOG: readonly FlagshipTheaterMeta[] = [
  {
    id: 'module_thirteenth_lot',
    title: '第十三件拍品：未寄出的晚宴',
    subtitle: '暗金哥特盲拍博弈 · 静默篡改与镜像指控',
    badge: '✦ AI 专属旗舰 · 盲拍博弈',
    kpRecommendation: 'ai_required',
    kpBadgeLabel: '🔴 硬性推荐 AI KP',
    kpReason: '内置 5 位多智能体 NPC 确定性盲拍、Judge 反敷衍黑历史审验、静默日志篡改与第三幕风格克隆镜像 Boss。',
    categoryId: 'folk_retro',
    starRating: 4,
    estimatedDuration: '90–150 分钟',
    recommendedPlayers: '1 人沉浸（AI 专属旗舰）',
    palette: {
      bg: '#161210',
      accent: '#C9A25B',
      secondary: '#7A1C1C'
    },
    pitch:
      '暴风雪封锁渡鸦岬古堡，十三件与 1915 年沉船案相关的拍品按三轮开锤。筹码不足时，你只能把技能、理智甚至亲手写下的黑历史押给典当台——而每押一次，餐桌上的银皿都在悄然改写你的记忆。',
    signatureMechanics: [
      '5 智能体暗标+明叫盲拍引擎',
      '拍桌拖拽质证 & 面具碎裂三态',
      '反敷衍黑历史典当台',
      '静默历史篡改 & 留声机红线 Diff',
      '第三幕玩家语气克隆镜像 Boss'
    ],
    radar: {
      deduction: 4.5,
      lethality: 3.5,
      horror: 4.0,
      combat: 2.5,
      social: 5.0,
      replay: 5.0
    },
    axisNotes: {
      deduction: '13 件拍品与 5 位宾客暗线交织，留声机红线 Diff 揭露银皿静默篡改细节。',
      lethality: '理智典当与终局硬拆银皿具备真实代价，合理规划筹码与火漆赎回至关重要。',
      horror: '暗金哥特暴风雪古堡搭配记忆篡改与镜像替身指控，心理寒意步步逼近。',
      combat: '以筹码博弈、走廊私聊挑拨与拍桌质证为主，保留硬拆银皿的决死战斗结局。',
      social: '五位性格迥异的 NPC 各自心怀鬼胎，挑拨离间、诚实沙漏与面具击碎爽感拉满。',
      replay: '三轮 13 件拍品竞拍走势千变万化，通向唱票归还、灰色脱身与硬拆银皿三结局。'
    }
  },
  {
    id: 'module_platform_four',
    title: '白昼溺亡于第四站台',
    subtitle: '1998 工业胶片认知恐怖 · 显影三层视听侵蚀',
    badge: '✦ AI 专属旗舰 · 认知恐怖',
    kpRecommendation: 'ai_required',
    kpBadgeLabel: '🔴 硬性推荐 AI KP',
    kpReason: '核心依赖显影值双模型防剧透防火墙、真·记忆质押上下文清洗与 1968 磁带玩家原话回声劫持。',
    categoryId: 'locked_room_meta',
    starRating: 5,
    estimatedDuration: '120–180 分钟',
    recommendedPlayers: '1 人硬核烧脑（AI 专属旗舰）',
    palette: {
      bg: '#07131A',
      accent: '#38BDF8',
      secondary: '#EAECEF'
    },
    pitch:
      '1998 年苍白刺眼的无影站台下，压着 1968 年 47 名矿工溺毙的漆黑井道。拨动显影值在干涸表层与齐胸黑水间下潜上浮，旋转叠合双层蓝图，甚至亲手将挚亲之名永久涂黑来换取一线生机。',
    signatureMechanics: [
      '显影值 0–100 三档视听侵蚀与闭气倒计时',
      '800×600 双层 SVG 90° 旋转校准蓝图',
      '跨层供电联动开关机关',
      '真·记忆质押涂黑 & 上下文遗忘防火墙',
      '1968 透水磁带劫持玩家第一幕原话'
    ],
    radar: {
      deduction: 5.0,
      lethality: 4.5,
      horror: 5.0,
      combat: 2.5,
      social: 4.0,
      replay: 5.0
    },
    axisNotes: {
      deduction: '跨 1998/1968 双层机关、47 人名录拼图与 90° 旋转蓝图校准构成硬核推理闭环。',
      lethality: '深层实时闭气倒计时超时呛水掉血，全局潮位时钟满 6 格直接触发永昼潮汐团灭。',
      horror: '无影冷白、色差重影、水下摩斯电码、记忆永久涂黑与原话磁带劫持，界面级认知恐怖天花板。',
      combat: '重点在显影调频、跨层合闸、解救同伴与电磁配平，蛮力炸毁钟摆必堕坏结局。',
      social: '老站长谎言揭穿、营救摄影师周晚与唤醒档案馆干事徐明记忆环环相扣。',
      replay: '显影于晨光（真结局蝴蝶效应档案）、新的空白页与永昼潮汐三大确定性结局。'
    }
  }
] as const;

export function getFlagshipTheaterMeta(id: FlagshipTheaterId): FlagshipTheaterMeta {
  return FLAGSHIP_THEATER_CATALOG.find((item) => item.id === id) ?? FLAGSHIP_THEATER_CATALOG[0];
}

export function rollDiceExpr(count: number, sides: number, rng: () => number = Math.random): number {
  let total = 0;
  for (let i = 0; i < count; i++) {
    total += Math.floor(rng() * sides) + 1;
  }
  return total;
}

/**
 * Deterministic CoC 7e D100 adjudication with bonus/penalty tens dice.
 */
export function rollCoC7eD100(
  skillName: string,
  skillValue: number,
  difficulty: FlagshipCheckDifficulty = 'REGULAR',
  options?: { bonusDice?: number; penaltyDice?: number; rng?: () => number }
): FlagshipD100Result {
  const rng = options?.rng ?? Math.random;
  const bonusDice = Math.max(0, options?.bonusDice ?? 0);
  const penaltyDice = Math.max(0, options?.penaltyDice ?? 0);
  const net = bonusDice - penaltyDice;
  const tensCount = 1 + Math.abs(net);

  const onesRoll = Math.floor(rng() * 10);
  const tensRolls: number[] = [];
  for (let i = 0; i < tensCount; i++) {
    tensRolls.push(Math.floor(rng() * 10));
  }

  const combine = (tens: number, ones: number): number => {
    const val = tens * 10 + ones;
    return val === 0 ? 100 : val;
  };

  const candidates = tensRolls.map((t) => combine(t, onesRoll));
  const roll =
    net > 0 ? Math.min(...candidates) : net < 0 ? Math.max(...candidates) : candidates[0];

  const hardTarget = Math.max(1, Math.floor(skillValue / 2));
  const extremeTarget = Math.max(1, Math.floor(skillValue / 5));
  const target =
    difficulty === 'EXTREME' ? extremeTarget : difficulty === 'HARD' ? hardTarget : skillValue;

  const fumbleThreshold = skillValue < 50 ? 96 : 100;
  let tier: FlagshipCheckTier;
  if (roll === 1) {
    tier = 'CRITICAL';
  } else if (roll >= fumbleThreshold) {
    tier = 'FUMBLE';
  } else if (roll <= extremeTarget) {
    tier = 'EXTREME';
  } else if (roll <= hardTarget) {
    tier = 'HARD';
  } else if (roll <= skillValue) {
    tier = 'REGULAR';
  } else {
    tier = 'FAILURE';
  }

  const success =
    tier === 'CRITICAL' ||
    (difficulty === 'REGULAR' && (tier === 'REGULAR' || tier === 'HARD' || tier === 'EXTREME')) ||
    (difficulty === 'HARD' && (tier === 'HARD' || tier === 'EXTREME')) ||
    (difficulty === 'EXTREME' && tier === 'EXTREME');

  const tierLabelMap: Record<FlagshipCheckTier, string> = {
    CRITICAL: '大成功',
    EXTREME: '极难成功',
    HARD: '困难成功',
    REGULAR: '常规成功',
    FAILURE: '检定失败',
    FUMBLE: '大失败'
  };

  const modNote =
    net > 0 ? `（含 ${net} 枚奖励骰）` : net < 0 ? `（含 ${Math.abs(net)} 枚惩罚骰）` : '';

  return {
    skillName,
    skillValue,
    difficulty,
    target,
    roll,
    tensRolls,
    onesRoll,
    bonusDice,
    penaltyDice,
    tier,
    success,
    summary: `【${skillName}】${roll}/${target}${modNote} → ${tierLabelMap[tier]}`
  };
}

export interface SecretQualityVerdict {
  accepted: boolean;
  reason: string;
  score: number;
}

/**
 * Deterministic anti-slop black-history secret validator (used standalone offline
 * and as a deterministic guard ahead of the LLM Judge).
 */
export function evaluatePawnSecretQuality(rawText: string): SecretQualityVerdict {
  const cleaned = rawText.replace(/\s+/g, ' ').trim();
  const compact = cleaned.replace(/\s+/g, '');

  if (compact.length < 20) {
    return {
      accepted: false,
      score: 10,
      reason: `黑历史字数不足（当前 ${compact.length}/20 字），银皿拒绝收下敷衍之词。请写清具体人物、时间或隐秘代价。`
    };
  }

  // Reject keyboard/digit spam or laughter flooding (e.g. "哈哈哈哈 12345678901234567890")
  if (/(.)\1{3,}/.test(compact)) {
    return {
      accepted: false,
      score: 5,
      reason: '检测到连续重复字符或敷衍语气词，典当台拒收此秘密，未发放筹码。'
    };
  }

  const digitsAndPunct = (compact.match(/[0-9a-zA-Z!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?~`！，。？]/g) ?? []).length;
  const cjkChars = (compact.match(/[\u4e00-\u9fff]/g) ?? []).length;

  if (digitsAndPunct / compact.length > 0.45 && cjkChars < 12) {
    return {
      accepted: false,
      score: 8,
      reason: '内容包含过多无意义数字或符号，无法通过典当台真实性审核，未发放筹码。'
    };
  }

  if (/123456|234567|qwerty|asdfgh|哈哈哈哈|呵呵呵呵|测试测试|随便写写|凑字数/i.test(compact)) {
    return {
      accepted: false,
      score: 5,
      reason: '典当台识破了敷衍填充词（如“哈哈哈哈 / 123456 / 凑字数”），请写下真正不可告人的过往罪行或代价。'
    };
  }

  const uniqueChars = new Set(Array.from(compact)).size;
  if (uniqueChars < 11) {
    return {
      accepted: false,
      score: 15,
      reason: '语义信息密度过低，银皿嗤笑了一声将羊皮纸退回，未发放筹码。'
    };
  }

  // Reject purely trivial daily complaints lacking any guilt/secret context
  const trivialOnly = /^(我)?(昨天|今天|刚才)?(没吃饭|睡懒觉|迟到了|忘了带伞|喝了凉水|打翻茶杯)/.test(compact);
  const hasSecretDepth =
    /(隐瞒|伪造|偷|骗|背叛|抛弃|害|死|杀|火|钱|债|罪|谎|顶替|冒名|证据|秘密|告密|私吞|销毁|目击|逃|遗嘱|实验室|病人|船|矿|家|真相|代价)/.test(
      compact
    );

  if (trivialOnly && !hasSecretDepth) {
    return {
      accepted: false,
      score: 20,
      reason: '这点鸡毛蒜皮的小事喂不饱千面银皿——典当台拒收，请写下一件真正会动摇你声誉或良心的隐秘往事。'
    };
  }

  const score = Math.min(100, 65 + (hasSecretDepth ? 25 : 5) + Math.min(10, Math.floor((uniqueChars - 11) / 2)));
  return {
    accepted: true,
    score,
    reason: '火漆印稳稳压下，银皿发出一声满足的低鸣——你的隐秘往事已被典当台永久收录。'
  };
}

/**
 * Safely extracts and parses a JSON object from an LLM Judge response.
 */
export function parseJudgeJsonResponse(raw: string): Partial<FlagshipJudgeOutput> | null {
  if (!raw || typeof raw !== 'string') return null;
  const stripped = raw
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/```(?:json)?/gi, '')
    .replace(/```/g, '')
    .trim();
  const start = stripped.indexOf('{');
  const end = stripped.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    const parsed = JSON.parse(stripped.slice(start, end + 1)) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    for (const delta of [parsed.panic_delta, parsed.trust_delta]) {
      if (delta == null) continue;
      if (typeof delta !== 'object' || Array.isArray(delta) || !Object.values(delta).every(Number.isFinite)) return null;
    }
    return {
      requires_roll: Boolean(parsed.requires_roll),
      skill_name: typeof parsed.skill_name === 'string' ? parsed.skill_name : null,
      difficulty:
        parsed.difficulty === 'EXTREME' || parsed.difficulty === 'HARD' ? parsed.difficulty : 'REGULAR',
      hit_fracture_npc: typeof parsed.hit_fracture_npc === 'string' ? parsed.hit_fracture_npc : null,
      panic_delta:
        parsed.panic_delta && typeof parsed.panic_delta === 'object'
          ? (parsed.panic_delta as Record<string, number>)
          : undefined,
      trust_delta:
        parsed.trust_delta && typeof parsed.trust_delta === 'object'
          ? (parsed.trust_delta as Record<string, number>)
          : undefined,
      platter_awakening_delta:
        typeof parsed.platter_awakening_delta === 'number' ? parsed.platter_awakening_delta : 0,
      exposure_delta: typeof parsed.exposure_delta === 'number' ? parsed.exposure_delta : 0,
      tide_delta: typeof parsed.tide_delta === 'number' ? parsed.tide_delta : 0,
      pawn_secret_quality:
        parsed.pawn_secret_quality === 'accepted' || parsed.pawn_secret_quality === 'rejected'
          ? parsed.pawn_secret_quality
          : null,
      allowed_facts_for_narrator: Array.isArray(parsed.allowed_facts_for_narrator)
        ? parsed.allowed_facts_for_narrator.filter((x): x is string => typeof x === 'string')
        : []
    };
  } catch {
    return null;
  }
}
