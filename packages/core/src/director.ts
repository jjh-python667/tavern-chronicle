import type {
  Command,
  EventDraft,
  GameEvent,
  InvestigatorState,
  Seat,
  WorldState
} from './types.js';
import type { ValidationResult } from './rulesets/interface.js';

export type DirectorTier =
  | 'ASSIST_STRONG'
  | 'ASSIST_LIGHT'
  | 'BALANCED'
  | 'PRESSURE_LIGHT'
  | 'PRESSURE_HIGH';

export type DeductionDifficulty = 'story_immersion' | 'classic_mystery' | 'abyss_hardcore';

export interface DeductionDifficultyMeta {
  id: DeductionDifficulty;
  name: string;
  badge: string;
  tagline: string;
  directorForcedOff: boolean;
  autoContradictionBoard: boolean;
  punchAutoDiffModal: boolean;
  freeEchoResonance: boolean;
}

export const DEDUCTION_DIFFICULTY_LIST: DeductionDifficultyMeta[] = [
  {
    id: 'story_immersion',
    name: '剧情沉浸档',
    badge: '🕊️',
    tagline: '开启矛盾连线板、打孔卡自动对比弹窗、动态导演积极介入与免费残响共鸣（首开推荐）',
    directorForcedOff: false,
    autoContradictionBoard: true,
    punchAutoDiffModal: true,
    freeEchoResonance: true
  },
  {
    id: 'classic_mystery',
    name: '经典推理档',
    badge: '🧭',
    tagline: '保留矛盾连线板与轻度导演，残响共鸣消耗少量幸运/理智，打孔卡弱闪烁提示',
    directorForcedOff: false,
    autoContradictionBoard: true,
    punchAutoDiffModal: false,
    freeEchoResonance: false
  },
  {
    id: 'abyss_hardcore',
    name: '深渊硬核档',
    badge: '🕳️',
    tagline: '关闭自动连线与动态导演（强制锁定 BALANCED），全靠玩家手记与推理复盘',
    directorForcedOff: true,
    autoContradictionBoard: false,
    punchAutoDiffModal: false,
    freeEchoResonance: false
  }
];

export const DEDUCTION_DIFFICULTY_MAP: Record<DeductionDifficulty, DeductionDifficultyMeta> = {
  story_immersion: DEDUCTION_DIFFICULTY_LIST[0],
  classic_mystery: DEDUCTION_DIFFICULTY_LIST[1],
  abyss_hardcore: DEDUCTION_DIFFICULTY_LIST[2]
};

export function getDeductionDifficultyMeta(diff?: DeductionDifficulty | null): DeductionDifficultyMeta {
  if (diff && diff in DEDUCTION_DIFFICULTY_MAP) {
    return DEDUCTION_DIFFICULTY_MAP[diff];
  }
  return DEDUCTION_DIFFICULTY_MAP.classic_mystery;
}

export const DIRECTOR_TIER_ORDER: DirectorTier[] = [
  'ASSIST_STRONG',
  'ASSIST_LIGHT',
  'BALANCED',
  'PRESSURE_LIGHT',
  'PRESSURE_HIGH'
];

export const DIRECTOR_TIER_LABELS: Record<DirectorTier, string> = {
  ASSIST_STRONG: '强扶助 (ASSIST_STRONG)',
  ASSIST_LIGHT: '轻扶助 (ASSIST_LIGHT)',
  BALANCED: '平衡 (BALANCED)',
  PRESSURE_LIGHT: '轻施压 (PRESSURE_LIGHT)',
  PRESSURE_HIGH: '高施压 (PRESSURE_HIGH)'
};

export interface DirectorSignals {
  turnsSinceKeyClue: number;
  recentFailStreak: number;
  avgResourceRatio: number;
  silentPlayerTurns: Record<string, number>;
}

export interface DirectorHintEntry {
  id: string;
  clueId?: string;
  trickId?: string;
  tier: 'L1' | 'L2' | 'L3';
  text: string;
  requiresClueIds?: string[];
  suppressIfClueIds?: string[];
}

export interface DevilsBargainOffer {
  id: string;
  title: string;
  costHint: string;
  dramaticPayoff: string;
  promptNote: string;
}

export interface DirectorDifficultyTuning {
  id: DeductionDifficulty;
  failStreakAssistThreshold: number;
  stallAssistThreshold: number;
  allowPressureEscalation: boolean;
  devilsBargainMode: 'proactive' | 'on_streak' | 'off';
  soloNudgeThresholdTurns: number;
  clockPressureBias: -1 | 0 | 1;
  summary: string;
}

export const DIRECTOR_DIFFICULTY_TUNING: Record<DeductionDifficulty, DirectorDifficultyTuning> = {
  story_immersion: {
    id: 'story_immersion',
    failStreakAssistThreshold: 1,
    stallAssistThreshold: 2,
    allowPressureEscalation: false,
    devilsBargainMode: 'proactive',
    soloNudgeThresholdTurns: 2,
    clockPressureBias: -1,
    summary: '剧情沉浸：首次关键失手即提供 Fail-Forward 与魔鬼交易选项，永不额外升压，单人 2 轮无推进自动触发旅伴搭话。'
  },
  classic_mystery: {
    id: 'classic_mystery',
    failStreakAssistThreshold: 2,
    stallAssistThreshold: 2,
    allowPressureEscalation: true,
    devilsBargainMode: 'on_streak',
    soloNudgeThresholdTurns: 3,
    clockPressureBias: 0,
    summary: '经典博弈：连败或停滞 2 轮启动温和扶助并在挫败时给出魔鬼交易；队伍势如破竹时适度拉高紧迫感。'
  },
  abyss_hardcore: {
    id: 'abyss_hardcore',
    failStreakAssistThreshold: 99,
    stallAssistThreshold: 99,
    allowPressureEscalation: false,
    devilsBargainMode: 'off',
    soloNudgeThresholdTurns: 0,
    clockPressureBias: 1,
    summary: '深渊硬核：强制锁定 BALANCED，彻底关闭导演提示、Fail-Forward 与魔鬼交易，全靠玩家记录与战术自救。'
  }
};

export function getDirectorDifficultyTuning(diff?: DeductionDifficulty | null): DirectorDifficultyTuning {
  if (diff && diff in DIRECTOR_DIFFICULTY_TUNING) {
    return DIRECTOR_DIFFICULTY_TUNING[diff];
  }
  return DIRECTOR_DIFFICULTY_TUNING.classic_mystery;
}

export const DEVILS_BARGAIN_CATALOG: DevilsBargainOffer[] = [
  {
    id: 'db_loud_breakthrough',
    title: '险中求胜 · 声响惊动暗处',
    costHint: '弄出明显声响（令危机时钟 +1 或引来巡逻注意）',
    dramaticPayoff: '仍强行撬开/摸到核心线索的一角，避免原地卡死',
    promptNote: '允许玩家选择弄出声响惊动守卫或推动环境压力，以此硬扛拿到眼前线索或打开通路。'
  },
  {
    id: 'db_time_debt',
    title: '透支时辰 · 危机逼近一步',
    costHint: '多耽搁宝贵一刻钟（公开危机倒计时 +1）',
    dramaticPayoff: '反复核验后终于拼出缺失细节，稳稳把剧情往前推',
    promptNote: '允许玩家以时间流逝、大潮/暴雨/倒计时逼近为代价，换取一次柳暗花明的突破。'
  },
  {
    id: 'db_gear_strain',
    title: '器物折损 · 燃尽最后余光',
    costHint: '一件照明或工具出现故障/耗尽一次使用机会',
    dramaticPayoff: '在灯火熄灭或扳手折断前的刹那成功抢出关键物品或信息',
    promptNote: '允许玩家以手电没电、油灯熄灭或工具卡损为戏剧代价，在最后半秒完成险中脱困。'
  },
  {
    id: 'db_social_favor',
    title: '人情暗债 · 暴露一行软肋',
    costHint: '欠下在场 NPC 一份人情，或被迫透露己方一项真实意图',
    dramaticPayoff: '换取对方松口指路、放行或交出意料之外的私密线索',
    promptNote: '允许玩家通过向警惕的 NPC 交底或立下承诺，换取局势立刻转活。'
  },
  {
    id: 'db_nerve_price',
    title: '惊鸿一瞥 · 承受心神震荡',
    costHint: '承受轻微伤痛或心神损耗（1–2 点 HP/SAN/幸运）',
    dramaticPayoff: '在剧痛或寒意袭来的一瞬强行记住诡异铭文、声音频率或敌方破绽',
    promptNote: '允许玩家硬顶恐惧或擦伤换取关键洞察，凸显跑团的孤勇与悲壮张力。'
  },
  {
    id: 'db_leave_trace',
    title: '留痕破局 · 幕后黑手察觉',
    costHint: '在现场留下明显痕迹或失手遗落随身小物',
    dramaticPayoff: '立刻抢占先机突入下一间关键密室，不再停滞不前',
    promptNote: '允许玩家留下蛛丝马迹招致幕后反派警觉，换取毫不拖泥带水的剧情突进。'
  }
];

export function pickDevilsBargainForBeat(seed: number, rulesetPackId?: string): DevilsBargainOffer {
  const offset = rulesetPackId === 'dnd5e-subset' ? 2 : 0;
  const idx = Math.abs(Math.floor(seed) + offset) % DEVILS_BARGAIN_CATALOG.length;
  return DEVILS_BARGAIN_CATALOG[idx];
}

export interface DirectorDirective {
  tier: DirectorTier;
  lockedReason?: 'abyss_hardcore' | 'disabled' | null;
  failForwardEnabled: boolean;
  activeHint?: {
    id: string;
    tier: 'L1' | 'L2' | 'L3';
    text: string;
    trickId?: string;
  } | null;
  pacingAdjustment: {
    clockDeltaMod: -1 | 0 | 1;
    patrolThresholdDelta: -1 | 0 | 1;
    note: string;
  };
  spotlightTarget?: {
    seatId: string;
    actorName: string;
    silentTurns: number;
  } | null;
  /** Blades-in-the-Dark inspired non-dice-cheating narrative bargain offered on key failures */
  devilsBargainOffer?: DevilsBargainOffer | null;
  /** Solo-play companion/inner-voice prompt nudge when a lone player stalls */
  soloCompanionNudge?: {
    actorName: string;
    turnsStalled: number;
    promptNote: string;
  } | null;
}

export interface DirectorLogEntry {
  round: number;
  fromTier: DirectorTier;
  toTier: DirectorTier;
  reason: string;
  levers: string[];
}

export interface DirectorState {
  enabled: boolean;
  deductionDifficulty: DeductionDifficulty;
  tier: DirectorTier;
  lockedReason?: 'abyss_hardcore' | 'disabled' | null;
  cooldownRemaining: number;
  lastTierChangeRound: number;
  signals: DirectorSignals;
  deliveredHintIds: string[];
  activeDirective?: DirectorDirective | null;
  history: DirectorLogEntry[];
}

export const DIRECTOR_ACTIONS = ['UPDATE_DIRECTOR_CONFIG'] as const;
export type DirectorAction = (typeof DIRECTOR_ACTIONS)[number];

export function isDirectorAction(actionType: string): actionType is DirectorAction {
  return (DIRECTOR_ACTIONS as readonly string[]).includes(actionType);
}

export function isDirectorEvent(eventType: string): boolean {
  return eventType === 'DIRECTOR_UPDATED' || eventType === 'DIRECTOR_CONFIG_UPDATED';
}

function buildLockedDirective(lockedReason: 'abyss_hardcore' | 'disabled'): DirectorDirective {
  return {
    tier: 'BALANCED',
    lockedReason,
    failForwardEnabled: false,
    activeHint: null,
    pacingAdjustment: {
      clockDeltaMod: 0,
      patrolThresholdDelta: 0,
      note: lockedReason === 'abyss_hardcore' ? '深渊硬核锁定 BALANCED，无导演介入' : '动态导演已关闭'
    },
    spotlightTarget: null,
    devilsBargainOffer: null,
    soloCompanionNudge: null
  };
}

export function createInitialDirectorState(opts?: {
  enabled?: boolean;
  deductionDifficulty?: DeductionDifficulty;
}): DirectorState {
  const deductionDifficulty = opts?.deductionDifficulty ?? 'classic_mystery';
  const requestedEnabled = opts?.enabled ?? true;
  const effectiveEnabled = deductionDifficulty === 'abyss_hardcore' ? false : requestedEnabled;
  const lockedReason: 'abyss_hardcore' | 'disabled' | null =
    deductionDifficulty === 'abyss_hardcore' ? 'abyss_hardcore' : !effectiveEnabled ? 'disabled' : null;

  return {
    enabled: effectiveEnabled,
    deductionDifficulty,
    tier: 'BALANCED',
    lockedReason,
    cooldownRemaining: 0,
    lastTierChangeRound: 0,
    signals: {
      turnsSinceKeyClue: 0,
      recentFailStreak: 0,
      avgResourceRatio: 1,
      silentPlayerTurns: {}
    },
    deliveredHintIds: [],
    activeDirective: lockedReason
      ? buildLockedDirective(lockedReason)
      : {
          tier: 'BALANCED',
          lockedReason: null,
          failForwardEnabled: false,
          activeHint: null,
          pacingAdjustment: { clockDeltaMod: 0, patrolThresholdDelta: 0, note: '标准节奏' },
          spotlightTarget: null,
          devilsBargainOffer: null,
          soloCompanionNudge: null
        },
    history: []
  };
}

function computeAvgResourceRatio(investigators: Record<string, InvestigatorState>): number {
  const pcs = Object.values(investigators).filter((inv) => !inv.isEnemy);
  if (pcs.length === 0) return 1;
  let total = 0;
  for (const inv of pcs) {
    const hpRatio = inv.maxHp > 0 ? Math.max(0, Math.min(1, inv.hp / inv.maxHp)) : 1;
    const secondaryRatio =
      inv.ac !== undefined
        ? (() => {
            const slots = Object.values(inv.spellSlots ?? {});
            if (slots.length === 0) return hpRatio;
            const cur = slots.reduce((s, p) => s + p.current, 0);
            const max = slots.reduce((s, p) => s + p.max, 0);
            return max > 0 ? Math.max(0, Math.min(1, cur / max)) : hpRatio;
          })()
        : inv.maxSan > 0
          ? Math.max(0, Math.min(1, inv.san / inv.maxSan))
          : 1;
    total += (hpRatio + secondaryRatio) / 2;
  }
  return Math.round((total / pcs.length) * 100) / 100;
}

function selectActiveHint(
  tier: DirectorTier,
  deductionDifficulty: DeductionDifficulty,
  turnsSinceKeyClue: number,
  discoveredClueIds: Set<string>,
  deliveredHintIds: string[],
  moduleHints: DirectorHintEntry[]
): DirectorDirective['activeHint'] {
  if (moduleHints.length === 0) return null;
  const maxAllowedTierRank =
    tier === 'ASSIST_STRONG'
      ? 3
      : tier === 'ASSIST_LIGHT'
        ? 2
        : deductionDifficulty === 'story_immersion' && tier === 'BALANCED' && turnsSinceKeyClue >= 2
          ? 1
          : 0;
  if (maxAllowedTierRank === 0) return null;

  const delivered = new Set(deliveredHintIds);
  const rankOf = (t: 'L1' | 'L2' | 'L3') => (t === 'L3' ? 3 : t === 'L2' ? 2 : 1);

  const eligible = moduleHints.filter((h) => {
    if (delivered.has(h.id)) return false;
    if (rankOf(h.tier) > maxAllowedTierRank) return false;
    if (h.clueId && !h.trickId && discoveredClueIds.has(h.clueId)) return false;
    if (h.requiresClueIds?.some((id) => !discoveredClueIds.has(id))) return false;
    if (h.suppressIfClueIds?.some((id) => discoveredClueIds.has(id))) return false;
    return true;
  });
  if (eligible.length === 0) return null;

  const desiredRank =
    tier === 'ASSIST_STRONG'
      ? turnsSinceKeyClue >= 4
        ? 3
        : 2
      : 1;
  // Prefer highest eligible tier up to desiredRank first, otherwise lowest available eligible tier
  const preferred = eligible
    .filter((h) => rankOf(h.tier) <= desiredRank)
    .sort((a, b) => rankOf(b.tier) - rankOf(a.tier));
  const chosen = preferred[0] ?? eligible.sort((a, b) => rankOf(a.tier) - rankOf(b.tier))[0];
  return chosen
    ? {
        id: chosen.id,
        tier: chosen.tier,
        text: chosen.text,
        ...(chosen.trickId ? { trickId: chosen.trickId } : {})
      }
    : null;
}

function pacingForTier(tier: DirectorTier): DirectorDirective['pacingAdjustment'] {
  switch (tier) {
    case 'ASSIST_STRONG':
      return { clockDeltaMod: -1, patrolThresholdDelta: 1, note: '强扶助节奏：放缓非致命倒计时并延后巡逻/封锁阈值' };
    case 'ASSIST_LIGHT':
      return { clockDeltaMod: -1, patrolThresholdDelta: 0, note: '轻扶助节奏：适度减缓非致命危机倒计时' };
    case 'PRESSURE_LIGHT':
      return { clockDeltaMod: 0, patrolThresholdDelta: -1, note: '轻施压节奏：略微收紧环境警觉与巡逻触发门槛' };
    case 'PRESSURE_HIGH':
      return { clockDeltaMod: 1, patrolThresholdDelta: -1, note: '高施压节奏：加快非致命危机推进并紧逼反派动向' };
    default:
      return { clockDeltaMod: 0, patrolThresholdDelta: 0, note: '标准节奏' };
  }
}

export function evaluateDirectorStep(
  prevInput: DirectorState | undefined,
  input: {
    round: number;
    state: WorldState;
    eventsInTurn: Array<Pick<GameEvent, 'eventType' | 'payload'>>;
    seats: Seat[];
    actingSeatId?: string;
    moduleHints?: DirectorHintEntry[];
  }
): { next: DirectorState; changed: boolean; logEntry?: DirectorLogEntry } {
  const prev = prevInput ?? createInitialDirectorState();

  const hadKeyProgress = input.eventsInTurn.some(
    (e) =>
      e.eventType === 'CLUE_REVEALED' ||
      e.eventType === 'DEDUCTION_SOLVED' ||
      e.eventType === 'SCENE_CHANGED' ||
      e.eventType === 'FACT_ESTABLISHED'
  );
  const turnsSinceKeyClue = hadKeyProgress ? 0 : prev.signals.turnsSinceKeyClue + 1;

  let recentFailStreak = prev.signals.recentFailStreak;
  let hadCheckFailureThisTurn = false;
  for (const ev of input.eventsInTurn) {
    if (ev.eventType === 'SKILL_CHECK_RESOLVED' || ev.eventType === 'SAN_CHECK_RESOLVED') {
      if (ev.payload.success === true) {
        recentFailStreak = 0;
      } else {
        recentFailStreak += 1;
        hadCheckFailureThisTurn = true;
      }
    } else if (ev.eventType === 'COC_COMBAT_RESOLVED') {
      if (ev.payload.winner === 'attacker') {
        recentFailStreak = 0;
      } else {
        recentFailStreak += 1;
        hadCheckFailureThisTurn = true;
      }
    } else if (ev.eventType === 'DND_ATTACK_RESOLVED') {
      if (ev.payload.hit === true) {
        recentFailStreak = 0;
      } else {
        recentFailStreak += 1;
        hadCheckFailureThisTurn = true;
      }
    } else if (ev.eventType === 'SAVING_THROW_RESOLVED') {
      if (ev.payload.success === true) {
        recentFailStreak = 0;
      } else {
        recentFailStreak += 1;
        hadCheckFailureThisTurn = true;
      }
    }
  }

  const avgResourceRatio = computeAvgResourceRatio(input.state.investigators);

  const humanSeats = input.seats.filter((s) => s.role === 'player' && s.controllerType === 'human');
  const nextSilentTurns: Record<string, number> = {};
  if (humanSeats.length >= 2) {
    for (const seat of humanSeats) {
      if (input.actingSeatId && seat.id === input.actingSeatId) {
        nextSilentTurns[seat.id] = 0;
      } else {
        nextSilentTurns[seat.id] = (prev.signals.silentPlayerTurns[seat.id] ?? 0) + 1;
      }
    }
  }

  const signals: DirectorSignals = {
    turnsSinceKeyClue,
    recentFailStreak,
    avgResourceRatio,
    silentPlayerTurns: nextSilentTurns
  };

  if (prev.deductionDifficulty === 'abyss_hardcore' || !prev.enabled) {
    const lockedReason: 'abyss_hardcore' | 'disabled' =
      prev.deductionDifficulty === 'abyss_hardcore' ? 'abyss_hardcore' : 'disabled';
    const changed = prev.tier !== 'BALANCED' || prev.lockedReason !== lockedReason;
    const logEntry: DirectorLogEntry | undefined = changed
      ? {
          round: input.round,
          fromTier: prev.tier,
          toTier: 'BALANCED',
          reason: lockedReason === 'abyss_hardcore' ? '深渊硬核档强制锁定 BALANCED' : '动态导演开关关闭',
          levers: ['所有动态介入已关闭']
        }
      : undefined;
    return {
      changed,
      logEntry,
      next: {
        ...prev,
        enabled: false,
        tier: 'BALANCED',
        lockedReason,
        cooldownRemaining: 0,
        signals,
        activeDirective: buildLockedDirective(lockedReason),
        history: logEntry ? [...prev.history, logEntry].slice(-30) : prev.history
      }
    };
  }

  const tuning = getDirectorDifficultyTuning(prev.deductionDifficulty);

  let targetTier: DirectorTier = 'BALANCED';
  const reasonParts: string[] = [];
  if (turnsSinceKeyClue >= 4 || recentFailStreak >= 3 || avgResourceRatio <= 0.32) {
    targetTier = 'ASSIST_STRONG';
    if (turnsSinceKeyClue >= 4) reasonParts.push(`连续 ${turnsSinceKeyClue} 回合未解锁关键推进`);
    if (recentFailStreak >= 3) reasonParts.push(`团队连续 ${recentFailStreak} 次检定失利`);
    if (avgResourceRatio <= 0.32) reasonParts.push(`队伍资源降至 ${(avgResourceRatio * 100).toFixed(0)}%`);
  } else if (
    turnsSinceKeyClue >= tuning.stallAssistThreshold ||
    recentFailStreak >= tuning.failStreakAssistThreshold ||
    avgResourceRatio <= 0.5
  ) {
    targetTier = 'ASSIST_LIGHT';
    if (turnsSinceKeyClue >= tuning.stallAssistThreshold) reasonParts.push(`${turnsSinceKeyClue} 回合暂无关键线索`);
    if (recentFailStreak >= tuning.failStreakAssistThreshold) reasonParts.push(`连败 ${recentFailStreak} 次`);
    if (avgResourceRatio <= 0.5) reasonParts.push(`资源水位 ${(avgResourceRatio * 100).toFixed(0)}%`);
  } else if (
    tuning.allowPressureEscalation &&
    turnsSinceKeyClue === 0 &&
    recentFailStreak === 0 &&
    avgResourceRatio >= 0.85 &&
    (input.state.momentum ?? 0) >= 2
  ) {
    targetTier = 'PRESSURE_HIGH';
    reasonParts.push(`全队资源充沛(${(avgResourceRatio * 100).toFixed(0)}%)且势头高涨`);
  } else if (
    tuning.allowPressureEscalation &&
    turnsSinceKeyClue === 0 &&
    recentFailStreak === 0 &&
    avgResourceRatio >= 0.72 &&
    input.round >= 3
  ) {
    targetTier = 'PRESSURE_LIGHT';
    reasonParts.push('队伍推进顺利，适度提升紧张感');
  } else {
    targetTier = 'BALANCED';
  }

  const curIdx = DIRECTOR_TIER_ORDER.indexOf(prev.tier);
  const targetIdx = DIRECTOR_TIER_ORDER.indexOf(targetTier);
  let nextTier: DirectorTier = prev.tier;
  let cooldownRemaining = Math.max(0, prev.cooldownRemaining - 1);
  let lastTierChangeRound = prev.lastTierChangeRound;

  if (targetIdx !== curIdx && prev.cooldownRemaining === 0) {
    const step = targetIdx > curIdx ? 1 : -1;
    nextTier = DIRECTOR_TIER_ORDER[curIdx + step];
    cooldownRemaining = 3;
    lastTierChangeRound = input.round;
  }

  const discoveredIds = new Set(input.state.discoveredClues.map((c) => c.id));
  const activeHint = selectActiveHint(
    nextTier,
    prev.deductionDifficulty,
    turnsSinceKeyClue,
    discoveredIds,
    prev.deliveredHintIds,
    input.moduleHints ?? []
  );

  const failForwardEnabled = nextTier === 'ASSIST_LIGHT' || nextTier === 'ASSIST_STRONG';
  const pacingAdjustment = pacingForTier(nextTier);

  let spotlightTarget: DirectorDirective['spotlightTarget'] = null;
  if (humanSeats.length >= 2) {
    const mostSilent = humanSeats
      .map((seat) => ({ seat, count: nextSilentTurns[seat.id] ?? 0 }))
      .sort((a, b) => b.count - a.count)[0];
    if (mostSilent && mostSilent.count >= 2) {
      const actor = mostSilent.seat.actorId ? input.state.investigators[mostSilent.seat.actorId] : undefined;
      spotlightTarget = {
        seatId: mostSilent.seat.id,
        actorName: actor?.name || mostSilent.seat.claimedBy || mostSilent.seat.name,
        silentTurns: mostSilent.count
      };
    }
  }

  let devilsBargainOffer: DevilsBargainOffer | null = null;
  if (
    tuning.devilsBargainMode === 'proactive' &&
    (hadCheckFailureThisTurn || (failForwardEnabled && recentFailStreak >= 1))
  ) {
    devilsBargainOffer = pickDevilsBargainForBeat(input.round + recentFailStreak, input.state.rulesetPackId);
  } else if (
    tuning.devilsBargainMode === 'on_streak' &&
    hadCheckFailureThisTurn &&
    (recentFailStreak >= 2 || failForwardEnabled)
  ) {
    devilsBargainOffer = pickDevilsBargainForBeat(input.round + recentFailStreak, input.state.rulesetPackId);
  }

  let soloCompanionNudge: DirectorDirective['soloCompanionNudge'] = null;
  if (
    humanSeats.length === 1 &&
    tuning.soloNudgeThresholdTurns > 0 &&
    turnsSinceKeyClue >= tuning.soloNudgeThresholdTurns
  ) {
    const soloSeat = humanSeats[0];
    const actor = soloSeat.actorId ? input.state.investigators[soloSeat.actorId] : undefined;
    const actorName = actor?.name || soloSeat.claimedBy || soloSeat.name;
    soloCompanionNudge = {
      actorName,
      turnsStalled: turnsSinceKeyClue,
      promptNote: `当前为「${actorName}」单人冒险，已连续 ${turnsSinceKeyClue} 轮未触发关键突破；请让随行搭档或主角敏锐的内心直觉自然抛出一句陪伴式吐槽、环境微细节或小悬念，邀请玩家大胆尝试下一步。`
    };
  }

  const activeDirective: DirectorDirective = {
    tier: nextTier,
    lockedReason: null,
    failForwardEnabled,
    activeHint,
    pacingAdjustment,
    spotlightTarget,
    devilsBargainOffer,
    soloCompanionNudge
  };

  const nextDelivered = activeHint ? [...prev.deliveredHintIds, activeHint.id] : prev.deliveredHintIds;
  const tierChanged = nextTier !== prev.tier;
  const logNeeded = tierChanged || Boolean(activeHint) || Boolean(spotlightTarget) || Boolean(devilsBargainOffer);
  let logEntry: DirectorLogEntry | undefined;
  if (logNeeded && (tierChanged || activeHint || devilsBargainOffer)) {
    const levers: string[] = [];
    if (failForwardEnabled) levers.push('Fail-Forward 开启');
    if (activeHint) levers.push(`解锁 ${activeHint.tier} 提示(${activeHint.id})`);
    if (devilsBargainOffer) levers.push(`提供魔鬼交易(${devilsBargainOffer.title})`);
    if (soloCompanionNudge) levers.push(`单人旅伴互动(${soloCompanionNudge.actorName})`);
    if (pacingAdjustment.clockDeltaMod !== 0 || pacingAdjustment.patrolThresholdDelta !== 0) {
      levers.push(pacingAdjustment.note);
    }
    if (spotlightTarget) {
      levers.push(`聚光灯引导 -> ${spotlightTarget.actorName}(静默 ${spotlightTarget.silentTurns} 轮)`);
    }
    logEntry = {
      round: input.round,
      fromTier: prev.tier,
      toTier: nextTier,
      reason: reasonParts.join('；') || `档位调节 -> ${nextTier}`,
      levers
    };
  }

  return {
    changed: tierChanged || Boolean(activeHint) || Boolean(spotlightTarget),
    logEntry,
    next: {
      ...prev,
      tier: nextTier,
      lockedReason: null,
      cooldownRemaining,
      lastTierChangeRound,
      signals,
      deliveredHintIds: nextDelivered,
      activeDirective,
      history: logEntry ? [...prev.history, logEntry].slice(-30) : prev.history
    }
  };
}

export function formatDirectorPromptDirectives(directive?: DirectorDirective | null): string {
  if (!directive || directive.lockedReason) return '';
  const lines: string[] = [];
  if (directive.activeHint) {
    lines.push(
      `[隐形导演 · 世界观内提示 (${directive.activeHint.tier})]` +
        ` 请以感官细节或 NPC 口吻自然融入以下提示，严禁剧透超出本条之外的任何秘密或答案：${directive.activeHint.text}`
    );
  }
  if (directive.failForwardEnabled) {
    lines.push(
      '[隐形导演 · Fail-Forward] 本轮若玩家关键检定失败，请配合系统已判定的代价推动局势向前，绝不冷场卡死。'
    );
  }
  if (directive.devilsBargainOffer) {
    lines.push(
      `[隐形导演 · 魔鬼交易可选 (严禁改骰)] 本轮检定须严格尊重系统已判定的真实骰点，绝不篡改结果；可在旁白结尾给出一条「魔鬼交易」选择——「${directive.devilsBargainOffer.title}」：允许玩家自愿承担代价（${directive.devilsBargainOffer.costHint}），换取戏剧性进展（${directive.devilsBargainOffer.dramaticPayoff}）。`
    );
  }
  if (directive.pacingAdjustment.note && directive.tier !== 'BALANCED') {
    lines.push(`[隐形导演 · 节奏基调 (${directive.tier})] ${directive.pacingAdjustment.note}`);
  }
  if (directive.spotlightTarget) {
    lines.push(
      `[隐形导演 · 聚光灯平衡] 「${directive.spotlightTarget.actorName}」已连续 ${directive.spotlightTarget.silentTurns} 轮未发言，请在结尾将环境异常或 NPC 目光优先落向 TA 所在视角，邀请其介入。`
    );
  }
  if (directive.soloCompanionNudge) {
    lines.push(`[隐形导演 · 单人旅伴互动] ${directive.soloCompanionNudge.promptNote}`);
  }
  return lines.join('\n');
}

export function validateDirectorAction(_state: WorldState, command: Command, seat: Seat): ValidationResult {
  if (seat.role !== 'gm') {
    return { ok: false, error: '仅 GM 席位可调整隐形导演设置' };
  }
  if (command.actionType === 'UPDATE_DIRECTOR_CONFIG') {
    const p = command.payload;
    if (
      p.deductionDifficulty !== undefined &&
      p.deductionDifficulty !== 'story_immersion' &&
      p.deductionDifficulty !== 'classic_mystery' &&
      p.deductionDifficulty !== 'abyss_hardcore'
    ) {
      return { ok: false, error: '无效的推理档位' };
    }
    return { ok: true };
  }
  return { ok: false, error: `未知导演指令: ${command.actionType}` };
}

export function adjudicateDirectorAction(state: WorldState, command: Command): EventDraft[] {
  if (command.actionType !== 'UPDATE_DIRECTOR_CONFIG') return [];
  const cur = state.director ?? createInitialDirectorState();
  const nextDifficulty: DeductionDifficulty =
    command.payload.deductionDifficulty === 'story_immersion' ||
    command.payload.deductionDifficulty === 'classic_mystery' ||
    command.payload.deductionDifficulty === 'abyss_hardcore'
      ? command.payload.deductionDifficulty
      : cur.deductionDifficulty;
  const reqEnabled =
    typeof command.payload.enabled === 'boolean' ? command.payload.enabled : cur.enabled;
  const effectiveEnabled = nextDifficulty === 'abyss_hardcore' ? false : reqEnabled;

  return [
    {
      visibility: 'gm_only',
      eventType: 'DIRECTOR_CONFIG_UPDATED',
      payload: {
        enabled: effectiveEnabled,
        deductionDifficulty: nextDifficulty,
        round: state.round
      }
    }
  ];
}

export function applyDirectorEvent(
  state: WorldState,
  event: Pick<GameEvent, 'eventType' | 'payload'>
): WorldState {
  const next: WorldState = structuredClone(state);
  if (event.eventType === 'DIRECTOR_UPDATED') {
    const d = event.payload.director as DirectorState | undefined;
    if (d && typeof d === 'object') {
      next.director = structuredClone(d);
    }
    return next;
  }
  if (event.eventType === 'DIRECTOR_CONFIG_UPDATED') {
    const prev = next.director ?? createInitialDirectorState();
    const diff =
      event.payload.deductionDifficulty === 'story_immersion' ||
      event.payload.deductionDifficulty === 'classic_mystery' ||
      event.payload.deductionDifficulty === 'abyss_hardcore'
        ? event.payload.deductionDifficulty
        : prev.deductionDifficulty;
    const enabled = diff === 'abyss_hardcore' ? false : Boolean(event.payload.enabled ?? prev.enabled);
    const lockedReason: 'abyss_hardcore' | 'disabled' | null =
      diff === 'abyss_hardcore' ? 'abyss_hardcore' : !enabled ? 'disabled' : null;
    const nextTier: DirectorTier = lockedReason ? 'BALANCED' : prev.tier;
    const entry: DirectorLogEntry = {
      round: Number(event.payload.round ?? next.round),
      fromTier: prev.tier,
      toTier: nextTier,
      reason:
        diff === 'abyss_hardcore'
          ? '切换至深渊硬核档（锁定 BALANCED）'
          : enabled
            ? `配置更新（档位:${getDeductionDifficultyMeta(diff).name}，导演开启）`
            : '手动关闭动态导演（锁定 BALANCED）',
      levers: lockedReason ? ['动态介入已暂停'] : ['等待下一回合评估']
    };
    next.director = {
      ...prev,
      enabled,
      deductionDifficulty: diff,
      tier: nextTier,
      lockedReason,
      cooldownRemaining: lockedReason ? 0 : prev.cooldownRemaining,
      activeDirective: lockedReason
        ? buildLockedDirective(lockedReason)
        : prev.activeDirective
          ? { ...prev.activeDirective, lockedReason: null }
          : null,
      history: [...prev.history, entry].slice(-30)
    };
    return next;
  }
  return next;
}
