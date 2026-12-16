/**
 * Flagship Module 2: 《白昼溺亡于第四站台》 (`module_platform_four`)
 * Deterministic State Machine, 3-Tier Exposure Layer (SURFACE_1998 / OVERLAP_DUAL / DEEP_1968),
 * Cross-Layer Power Switch, Dual-Layer 90° Rotating SVG Blueprint Alignment,
 * True Memory Redaction & Rolling Summary Scrubbing, Echo Tape Hijacker,
 * Scoped Narrator Firewall & 3 Deterministic Endings.
 *
 * Pure, deterministic, 100% browser-safe (ZERO Zod or Node imports).
 */

import {
  rollCoC7eD100,
  rollDiceExpr,
  type FlagshipDifficultyMode,
  type FlagshipD100Result,
  type FlagshipJudgeOutput
} from './judge.js';

export type RealityLayer = 'SURFACE_1998' | 'OVERLAP_DUAL' | 'DEEP_1968';
export type LocationId =
  | 'train_car_04'
  | 'waiting_hall'
  | 'signal_tower'
  | 'morgue_temp'
  | 'zero_pump_room';

export type ZhouWanStatus = 'ALIVE' | 'DROWNING' | 'HOSTILE_CORPSE' | 'SAVED';
export type Platform4NpcId = 'chen_guodong' | 'zhou_wan' | 'xu_ming';
export type Platform4EndingId = 'dawn_exposure' | 'new_blank_page' | 'eternal_tide';

export interface RedactedMemory {
  key: string;
  originalLabel: string;
  keywordsToBlock: string[];
  redactedAtTurn: number;
}

export interface MemoryBondSlot {
  key: string;
  category: '重要之人' | '信念' | '珍藏之物' | '羁绊';
  label: string;
  keywordsToBlock: string[];
  redacted: boolean;
}

export interface BlueprintState {
  hasSurfaceMap1998: boolean;
  hasDeepMap1968: boolean;
  overlayX: number;
  overlayY: number;
  overlayRotationDeg: number; // 0 | 90 | 180 | 270
  overlayOpacity: number; // 0.1 - 1.0
  isAlignedUnlocked: boolean;
}

export interface Platform4LocationDef {
  id: LocationId;
  name: string;
  surfaceDesc: string;
  deepDesc: string;
  keySkillHint: string;
}

export interface Platform4NpcDef {
  id: Platform4NpcId;
  name: string;
  surfacePersona: string;
  hiddenTruth: string;
  exposureTrigger?: string;
  postExposeBehavior?: string;
  allyReward?: string;
}

export interface Platform4LogEntry {
  id: string;
  turn: number;
  layer: RealityLayer;
  speaker: string;
  kind: 'narration' | 'player' | 'system' | 'echo_tape' | 'redaction' | 'breath_alert';
  text: string;
}

export interface Platform4EndingOutcome {
  id: Platform4EndingId;
  title: string;
  badge: string;
  tone: 'true' | 'bitter' | 'bad';
  frozenClock?: string;
  epilogue: string;
  butterflyDossier: string[];
}

export interface Platform4GameState {
  moduleId: 'module_platform_four';
  difficulty: FlagshipDifficultyMode;
  turnCount: number;
  tideClock: number; // 0 - 6 (6 triggers eternal_tide bad ending)
  currentLocation: LocationId;
  unlockedLocations: LocationId[];
  rollingSummary: string;
  player: {
    name: string;
    hp: number;
    maxHp: number;
    sanity: number;
    maxSanity: number;
    con: number;
    exposure: number; // 0 - 100
    breathTimerSec: number;
    maxBreathSec: number;
    hasEchoTapePlayed: boolean;
    echoTapeTranscript: string | null;
    playerAct1Quotes: string[];
    memoryBonds: MemoryBondSlot[];
    redactedMemories: RedactedMemory[];
    collectedMinerNamesCount: number; // 0 - 47
    collectedFromSafe: boolean;
    collectedFromMorgue: boolean;
    knowsOwn1968Debt: boolean;
    knowsRotationHint: boolean;
    nextCheckForcedCritical: boolean;
    skills: Record<string, number>;
  };
  worldFlags: {
    powerSwitch1998On: boolean;
    safe1968Opened: boolean;
    zhouWanStatus: ZhouWanStatus;
    xuMingMemoryRestored: boolean;
    chenGuodongExposed: boolean;
    electromagneticResonanceDone: boolean;
  };
  blueprint: BlueprintState;
  logs: Platform4LogEntry[];
  ending?: Platform4EndingOutcome | null;
}

export const PLATFORM4_LOCATIONS: Record<LocationId, Platform4LocationDef> = {
  train_car_04: {
    id: 'train_car_04',
    name: '开局绿皮车厢（04号）',
    surfaceDesc: '熄火的绿皮硬座车厢、反走的机械表、一份发黄的《1998 撤离乘车单》。空气干涩刺眼，窗外毫无影子。',
    deepDesc: '车窗倒影里站满浑身滴水的黑影；行李架缝隙渗出带盐霜的 1968 年旧工牌，脚下水声暗涌。',
    keySkillHint: '侦查（困难）：在乘车单夹层查明自身家族与 1968 矿难的因果债。'
  },
  waiting_hall: {
    id: 'waiting_hall',
    name: '第四站台候车厅',
    surfaceDesc: '蒙尘长椅、被黑墨涂抹过的《灰烬口志》、墙上的 1998 年站台平面图（可直接揭取）。',
    deepDesc: '47 盏排列整齐的铜制矿灯，灯油里漂浮着黑水；检票口立着被水泡胀的 1972 年翻修告示牌。',
    keySkillHint: '图书馆使用 / 侦查（常规）：从《灰烬口志》侧缝读出“1972 年铁轨重建顺时针改向九十度”。'
  },
  signal_tower: {
    id: 'signal_tower',
    name: '旧信号塔与调度室',
    surfaceDesc: '锈死的道岔手柄、可手动扳动的 1998 电源总闸、残缺的撤离名单。',
    deepDesc: '上锁的 1968 磁力保险柜（内藏 1968 矿井叠层图 + 47 人名录残卷）、老式磁带录音机。',
    keySkillHint: '双层联动：须先在表层扳合电源总闸，再下潜至深层方可通电开启保险柜；播放磁带触发回声劫持。'
  },
  morgue_temp: {
    id: 'morgue_temp',
    name: '镇医院临时停尸房',
    surfaceDesc: '空荡的折叠担架、几箱福尔马林、一份老站长陈国栋的退休证明。',
    deepDesc: '墙面渗出海水，浮现 47 个被刮花的姓名牌（补全剩余人名）；解剖台下露出 1968 年矿难唯一幸存者的体检报告。',
    keySkillHint: '医学 / 心理学（常规）：体检报告揭露陈国栋肺部毫无进水痕迹，手腕却有反锁防爆门留下的金属压痕。'
  },
  zero_pump_room: {
    id: 'zero_pump_room',
    name: '零号泵房（终局）',
    surfaceDesc: '表层完全不可见，仅为一堵冰冷无门的水泥死墙。',
    deepDesc: '巨大的环形电磁线圈缠绕着半透明的“无影钟摆”，齐胸黑水急速上涨，47 道模糊人影在水中仰望。',
    keySkillHint: '终局抉择：同步应对水压与电磁反向共振（或质押 1 条记忆稳住阵列），切忌暴力炸毁无影钟摆。'
  }
};

export const PLATFORM4_NPCS: Record<Platform4NpcId, Platform4NpcDef> = {
  chen_guodong: {
    id: 'chen_guodong',
    name: '陈国栋（62 岁，退休老站长）',
    surfacePersona: '热心、沧桑、熟悉站台结构，开局递上热水并极力劝阻玩家不要去碰旧档案与深层物件。',
    hiddenTruth: '1968 年矿难时为了独自逃生反锁了防水隔离门，导致 47 名矿工溺毙。他深知封印失效后自己必死，企图骗玩家去零号泵房成为新一轮遗忘封印的活体配重。',
    exposureTrigger: 'chenGuodongExposed',
    postExposeBehavior: '慈祥伪装瞬间崩塌，情绪极端偏执，若未将其控制，会试图在表层强行拉断信号塔总闸将正在深层的玩家困死在水底。'
  },
  zhou_wan: {
    id: 'zhou_wan',
    name: '周晚（27 岁，地方报社摄影师）',
    surfacePersona: '神经质、浑身湿漉漉（表层玩家看不到水渍），对着空荡荡的站台疯狂按老式海鸥双反相机快门。',
    hiddenTruth: '她的显影值已达 85，是全场唯一拍到零号泵房实景底片的潜在盟友。若玩家在 tideClock 达到 3 之前未对她施救或拉低其显影值，她将在深层彻底溺亡并化为敌对溺尸。',
    allyReward: '获救后交出《半张错位冲洗底片》，直接标出 90 度旋转角提示。'
  },
  xu_ming: {
    id: 'xu_ming',
    name: '徐明（48 岁，县档案馆干事）',
    surfacePersona: '古板官僚，死抱着一个铁皮档案箱，机械地重复『1968 年只是和平迁矿』。',
    hiddenTruth: '他是遇难矿工遗腹子，长期受遗忘封印认知污染，每次试图写下父亲名字笔迹都会自动扭曲成乱码。',
    allyReward: '在停尸房找齐矿工姓名牌并协助其通过一次意志唤醒后，徐明恢复记忆，在终局念出 47 名矿工真名，触发真结局『显影于晨光』。'
  }
};

export function getRealityLayer(exposure: number): RealityLayer {
  if (exposure <= 30) return 'SURFACE_1998';
  if (exposure <= 70) return 'OVERLAP_DUAL';
  return 'DEEP_1968';
}

export function getMaxBreathSeconds(difficulty: FlagshipDifficultyMode): number {
  return difficulty === 'guided' ? 90 : difficulty === 'standard' ? 60 : 40;
}

/**
 * Exact deterministic Dual-Layer Blueprint Alignment algorithm from PRD §2.2.
 */
export function checkBlueprintAlignment(
  bp: BlueprintState,
  difficulty: FlagshipDifficultyMode
): boolean {
  if (!bp.hasSurfaceMap1998 || !bp.hasDeepMap1968) return false;
  const TARGET_ROTATION = 90; // 1972 年站台改造整体旋转 90 度
  const TARGET_X = 420;
  const TARGET_Y = 310;
  const tolerancePx = difficulty === 'guided' ? 28 : difficulty === 'standard' ? 18 : 10;

  const normalizedRot = ((bp.overlayRotationDeg % 360) + 360) % 360;
  const distance = Math.hypot(bp.overlayX - TARGET_X, bp.overlayY - TARGET_Y);
  return normalizedRot === TARGET_ROTATION && distance <= tolerancePx;
}

export function createInitialPlatform4State(
  difficulty: FlagshipDifficultyMode = 'standard',
  investigatorName = '调查员'
): Platform4GameState {
  const maxBreath = getMaxBreathSeconds(difficulty);
  return {
    moduleId: 'module_platform_four',
    difficulty,
    turnCount: 0,
    tideClock: 0,
    currentLocation: 'train_car_04',
    unlockedLocations: ['train_car_04', 'waiting_hall', 'signal_tower', 'morgue_temp'],
    rollingSummary:
      '1998 年秋，你在干涸苍白的灰烬口镇第四站台 04 号绿皮车厢醒来。手机与怀表同时反走，脑海里仍清晰记得妹妹林小满临行前塞给你的旧车票与叮嘱。退休老站长陈国栋提着热水瓶在站台边缘张望。',
    player: {
      name: investigatorName,
      hp: 12,
      maxHp: 12,
      sanity: 65,
      maxSanity: 65,
      con: 60,
      exposure: 15,
      breathTimerSec: maxBreath,
      maxBreathSec: maxBreath,
      hasEchoTapePlayed: false,
      echoTapeTranscript: null,
      playerAct1Quotes: [],
      memoryBonds: [
        {
          key: 'bond_sister_linxiaoman',
          category: '重要之人',
          label: '妹妹林小满（重要之人）',
          keywordsToBlock: ['林小满', '妹妹'],
          redacted: false
        },
        {
          key: 'bond_father_watch',
          category: '珍藏之物',
          label: '父亲留下的上海牌机械表',
          keywordsToBlock: ['上海牌机械表', '父亲的机械表', '旧怀表'],
          redacted: false
        },
        {
          key: 'bond_belief_truth',
          category: '信念',
          label: '绝不向遗忘低头的记者誓言',
          keywordsToBlock: ['记者誓言', '调查记者'],
          redacted: false
        },
        {
          key: 'bond_hometown_home',
          category: '羁绊',
          label: '松花江畔亮着橘灯的老家窗口',
          keywordsToBlock: ['松花江畔', '老家窗口'],
          redacted: false
        }
      ],
      redactedMemories: [],
      collectedMinerNamesCount: 0,
      collectedFromSafe: false,
      collectedFromMorgue: false,
      knowsOwn1968Debt: false,
      knowsRotationHint: false,
      nextCheckForcedCritical: false,
      skills: {
        侦查: 70,
        图书馆使用: 65,
        电气维修: 60,
        医学: 55,
        心理学: 60,
        神秘学: 50,
        游泳: 55,
        意志: 65
      }
    },
    worldFlags: {
      powerSwitch1998On: false,
      safe1968Opened: false,
      zhouWanStatus: 'ALIVE',
      xuMingMemoryRestored: false,
      chenGuodongExposed: false,
      electromagneticResonanceDone: false
    },
    blueprint: {
      hasSurfaceMap1998: false,
      hasDeepMap1968: false,
      overlayX: 250,
      overlayY: 220,
      overlayRotationDeg: 0,
      overlayOpacity: 0.72,
      isAlignedUnlocked: false
    },
    logs: [
      {
        id: 'p4_init_1',
        turn: 0,
        layer: 'SURFACE_1998',
        speaker: '第四站台 · 1998 表层',
        kind: 'narration',
        text: '14:07。刺眼而毫无影子的灰白日光铺满灰烬口镇第四站台。你坐在熄火的 04 号绿皮硬座车厢里，脚边是一份发黄的《1998 撤离乘车单》，耳畔只有干涩风声与 50Hz 广播电流啸叫。'
      }
    ],
    ending: null
  };
}

function appendLog(
  state: Platform4GameState,
  entry: Omit<Platform4LogEntry, 'id' | 'turn' | 'layer'>
): Platform4LogEntry {
  const rec: Platform4LogEntry = {
    id: `p4_${state.turnCount}_${state.logs.length + 1}`,
    turn: state.turnCount,
    layer: getRealityLayer(state.player.exposure),
    ...entry
  };
  state.logs.push(rec);
  return rec;
}

export function scrubRollingSummary(summary: string, redactedMemories: readonly RedactedMemory[]): string {
  let scrubbed = summary;
  for (const mem of redactedMemories) {
    for (const kw of mem.keywordsToBlock) {
      if (!kw.trim()) continue;
      const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      scrubbed = scrubbed.replace(new RegExp(escaped, 'gi'), '[空白缺失]');
    }
  }
  return scrubbed;
}

export function advanceTideClock(state: Platform4GameState, delta: number): void {
  state.tideClock = Math.max(0, Math.min(6, state.tideClock + delta));
  if (state.tideClock >= 3 && state.worldFlags.zhouWanStatus === 'ALIVE') {
    state.worldFlags.zhouWanStatus = 'HOSTILE_CORPSE';
    appendLog(state, {
      speaker: '潮位警报',
      kind: 'system',
      text: '【潮位 3/6】远处站台传来海鸥相机摔碎的脆响——周晚的显影值彻底失控，深层黑水中浮起一道持机而立的惨白溺尸。'
    });
  } else if (state.tideClock === 2 && state.worldFlags.zhouWanStatus === 'ALIVE') {
    state.worldFlags.zhouWanStatus = 'DROWNING';
  }
  if (state.tideClock >= 6 && !state.ending) {
    resolvePlatform4Ending(state, 'eternal_tide');
  }
}

export function adjustExposure(
  state: Platform4GameState,
  delta: number,
  absoluteValue?: number
): { previousLayer: RealityLayer; newLayer: RealityLayer; exposure: number } {
  const previousLayer = getRealityLayer(state.player.exposure);
  const nextVal =
    absoluteValue !== undefined
      ? Math.max(0, Math.min(100, Math.round(absoluteValue)))
      : Math.max(0, Math.min(100, state.player.exposure + delta));
  state.player.exposure = nextVal;
  const newLayer = getRealityLayer(nextVal);
  if (newLayer === 'DEEP_1968' && previousLayer !== 'DEEP_1968') {
    state.player.breathTimerSec = state.player.maxBreathSec;
  }
  appendLog(state, {
    speaker: '显影调频',
    kind: 'system',
    text:
      newLayer === 'SURFACE_1998'
        ? `显影值回落至 ${nextVal}/100（1998 表层）。黑水褪去，站台重新陷入刺目无影的干涸苍白。`
        : newLayer === 'OVERLAP_DUAL'
          ? `显影值升至 ${nextVal}/100（重影交错层）。脚踝传来真实湿冷感，视界边缘出现青红重影与滴水铁管敲击声。`
          : `显影值突破 ${nextVal}/100（1968 深层矿井）！冰冷黑水漫过胸口，三短三长三短的敲管摩斯电码震颤耳膜，闭气倒计时启动！`
  });
  return { previousLayer, newLayer, exposure: nextVal };
}

export function recordPlatform4Quote(state: Platform4GameState, text: string): void {
  const clean = text.trim();
  if (clean.length <= 12) return;
  // Capture early quotes for EchoTapeHijacker (up to 3 distinctive quotes)
  if (!state.player.playerAct1Quotes.includes(clean) && state.player.playerAct1Quotes.length < 3) {
    state.player.playerAct1Quotes.push(clean);
  }
}

export function movePlatform4Location(state: Platform4GameState, target: LocationId): { ok: boolean; message: string } {
  if (!state.unlockedLocations.includes(target)) {
    return {
      ok: false,
      message: '该地点尚未解锁。需在双层工程蓝图工作台将 1968 矿井叠图顺时针旋转 90° 并对准十字锚点以解锁零号泵房。'
    };
  }
  state.turnCount += 1;
  state.currentLocation = target;
  const loc = PLATFORM4_LOCATIONS[target];
  const layer = getRealityLayer(state.player.exposure);
  const desc = layer === 'SURFACE_1998' ? loc.surfaceDesc : loc.deepDesc;
  appendLog(state, {
    speaker: `抵达 · ${loc.name}`,
    kind: 'narration',
    text: desc
  });
  return { ok: true, message: `已进入「${loc.name}」。` };
}

export function togglePowerSwitch1998(state: Platform4GameState): { ok: boolean; message: string } {
  if (state.currentLocation !== 'signal_tower') {
    return { ok: false, message: '请先前往「旧信号塔与调度室」才能操作 1998 电源总闸。' };
  }
  const layer = getRealityLayer(state.player.exposure);
  if (layer !== 'SURFACE_1998') {
    return { ok: false, message: '1998 电源总闸只存在于表层（显影值 0–30），请先上浮至表层再合闸。' };
  }
  state.turnCount += 1;
  state.worldFlags.powerSwitch1998On = !state.worldFlags.powerSwitch1998On;
  const msg = state.worldFlags.powerSwitch1998On
    ? '你用力扳合锈迹斑斑的 1998 电源总闸！老旧变压器发出低沉轰鸣，一道微弱电流沿着地底电缆穿透三十年时间线输往深层调度室。'
    : '你拉断了 1998 电源总闸，信号塔重新归于死寂。';
  appendLog(state, { speaker: '跨层机关', kind: 'system', text: msg });
  return { ok: true, message: msg };
}

export function openSafe1968(
  state: Platform4GameState,
  rng: () => number = Math.random
): { ok: boolean; message: string; checkResult?: FlagshipD100Result } {
  if (state.currentLocation !== 'signal_tower') {
    return { ok: false, message: '1968 磁力保险柜位于「旧信号塔与调度室」。' };
  }
  const layer = getRealityLayer(state.player.exposure);
  if (layer === 'SURFACE_1998') {
    return { ok: false, message: '表层 1998 调度室空无一物，看不到深层磁力保险柜——请提高显影值下潜至重影或深层。' };
  }
  if (!state.worldFlags.powerSwitch1998On) {
    const msg = '无电力供应：1968 磁力保险柜指示灯漆黑一片，必须先上浮至 1998 表层扳合信号塔电源总闸！';
    appendLog(state, { speaker: '磁力保险柜', kind: 'system', text: msg });
    return { ok: false, message: msg };
  }
  if (state.worldFlags.safe1968Opened) {
    return { ok: true, message: '1968 磁力保险柜早已打开，你已取出其中的《1968 矿井叠层蓝图》与矿工名录残卷。' };
  }

  state.turnCount += 1;
  const penaltyDice = layer === 'OVERLAP_DUAL' ? 1 : 0;
  const checkResult = state.player.nextCheckForcedCritical
    ? {
        skillName: '电气维修（记忆质押大成功）',
        skillValue: state.player.skills['电气维修'] ?? 60,
        difficulty: 'REGULAR' as const,
        target: state.player.skills['电气维修'] ?? 60,
        roll: 1,
        tensRolls: [0],
        onesRoll: 1,
        bonusDice: 0,
        penaltyDice: 0,
        tier: 'CRITICAL' as const,
        success: true,
        summary: '【记忆质押生效】强制大成功打开磁力保险柜'
      }
    : rollCoC7eD100('电气维修', state.player.skills['电气维修'] ?? 60, 'REGULAR', { penaltyDice, rng });

  if (state.player.nextCheckForcedCritical) {
    state.player.nextCheckForcedCritical = false;
  }

  state.worldFlags.safe1968Opened = true;
  state.blueprint.hasDeepMap1968 = true;
  if (!state.player.collectedFromSafe) {
    state.player.collectedFromSafe = true;
    state.player.collectedMinerNamesCount = Math.min(47, state.player.collectedMinerNamesCount + 24);
  }
  if (!checkResult.success) {
    state.player.exposure = Math.min(100, state.player.exposure + 12);
  }

  const msg = `磁力锁发出清脆的弹开声！你从冰冷黑水中取出《1968 矿井叠层蓝图》与 24 名遇难矿工名录残卷（当前已集齐 ${state.player.collectedMinerNamesCount}/47 人名）。${
    checkResult.success ? `（${checkResult.summary}，免除显影暴涨）` : `（${checkResult.summary}，强行拉闸令显影值暴涨至 ${state.player.exposure}）`
  }`;
  appendLog(state, { speaker: '1968 磁力保险柜', kind: 'system', text: msg });
  return { ok: true, message: msg, checkResult };
}

export function investigateCurrentLocation(
  state: Platform4GameState,
  rng: () => number = Math.random
): { message: string; checkResult?: FlagshipD100Result } {
  state.turnCount += 1;
  const layer = getRealityLayer(state.player.exposure);
  const penaltyDice = layer === 'OVERLAP_DUAL' ? 1 : 0;

  if (state.currentLocation === 'waiting_hall') {
    const gotMap = !state.blueprint.hasSurfaceMap1998;
    state.blueprint.hasSurfaceMap1998 = true;
    const checkResult = rollCoC7eD100('图书馆使用', state.player.skills['图书馆使用'] ?? 65, 'REGULAR', {
      penaltyDice,
      rng
    });
    if (checkResult.success || layer !== 'SURFACE_1998') {
      state.player.knowsRotationHint = true;
    }
    const msg = `${gotMap ? '你从候车厅斑驳墙面揭下《1998 站台表层平面图》！' : ''}${
      state.player.knowsRotationHint
        ? '你从被黑墨涂抹的《灰烬口志》侧缝辨认出关键一行字：“1972 年铁轨重建，站台整体顺时针改向九十度”。'
        : '《灰烬口志》被厚重黑墨涂抹得难以辨认，不妨再次查阅或提升显影值查看深层告示牌。'
    }（${checkResult.summary}）`;
    appendLog(state, { speaker: '现场勘查', kind: 'narration', text: msg });
    return { message: msg, checkResult };
  }

  if (state.currentLocation === 'train_car_04') {
    const checkResult = rollCoC7eD100('侦查', state.player.skills['侦查'] ?? 70, 'HARD', { penaltyDice, rng });
    if (checkResult.success || layer !== 'SURFACE_1998') {
      state.player.knowsOwn1968Debt = true;
    }
    const msg = state.player.knowsOwn1968Debt
      ? `你在发黄的《1998 撤离乘车单》夹层摸出一枚带盐霜的 1968 旧工牌——上面赫然印着你祖辈的姓氏！你的家族与这场沉没三十年的矿难有着无法逃避的因果债。（${checkResult.summary}）`
      : `绿皮硬座间回荡着机械表反走的滴答声，乘车单夹层似乎还藏着未看清的隐秘。（${checkResult.summary}）`;
    appendLog(state, { speaker: '现场勘查', kind: 'narration', text: msg });
    return { message: msg, checkResult };
  }

  if (state.currentLocation === 'morgue_temp') {
    const checkResult = rollCoC7eD100('医学', state.player.skills['医学'] ?? 55, 'REGULAR', { penaltyDice, rng });
    if (layer !== 'SURFACE_1998') {
      if (!state.player.collectedFromMorgue) {
        state.player.collectedFromMorgue = true;
        state.player.collectedMinerNamesCount = Math.min(47, state.player.collectedMinerNamesCount + 23);
      }
      state.worldFlags.chenGuodongExposed = true;
      const msg = `海水顺着停尸房瓷砖渗出，墙面浮现 23 块被刮花的矿工姓名牌（现已集齐 ${state.player.collectedMinerNamesCount}/47 人名）！解剖台下的 1968 体检报告铁证如山：陈国栋肺部毫无进水痕迹，手腕却有从外侧反锁防爆门留下的深邃金属压痕！陈国栋的伪装被彻底揭穿！（${checkResult.summary}）`;
      appendLog(state, { speaker: '停尸房铁证', kind: 'narration', text: msg });
      return { message: msg, checkResult };
    }
    const msg = `表层停尸房弥漫着福尔马林气味，你找到一份老站长陈国栋的退休证明。表层之下似乎压着更多痕迹，试着提高显影值再看这面墙。（${checkResult.summary}）`;
    appendLog(state, { speaker: '现场勘查', kind: 'narration', text: msg });
    return { message: msg, checkResult };
  }

  if (state.currentLocation === 'signal_tower') {
    const msg =
      layer === 'SURFACE_1998'
        ? '调度室墙上挂着 1998 电源总闸（当前状态：' + (state.worldFlags.powerSwitch1998On ? '已合闸' : '断开') + '），角落堆着残缺的撤离名单。'
        : '深层调度室浸在黑水中，1968 磁力保险柜与一台老式磁带录音机静静矗立在操作台上。';
    appendLog(state, { speaker: '现场勘查', kind: 'narration', text: msg });
    return { message: msg };
  }

  // zero_pump_room
  const msg =
    layer === 'SURFACE_1998'
      ? '在 1998 表层中，这里只是一堵潮湿冰冷的无门水泥死墙。'
      : '环形电磁线圈缠绕着半透明的“无影钟摆”，47 道模糊人影在齐胸黑水中沉默仰望——你已立于终局抉择之前。';
  appendLog(state, { speaker: '零号泵房', kind: 'narration', text: msg });
  return { message: msg };
}

export function updateAndCheckBlueprint(
  state: Platform4GameState,
  patch: Partial<Pick<BlueprintState, 'overlayX' | 'overlayY' | 'overlayRotationDeg' | 'overlayOpacity'>>
): { aligned: boolean; newlyUnlocked: boolean; message: string } {
  if (typeof patch.overlayX === 'number') state.blueprint.overlayX = Math.max(0, Math.min(800, patch.overlayX));
  if (typeof patch.overlayY === 'number') state.blueprint.overlayY = Math.max(0, Math.min(600, patch.overlayY));
  if (typeof patch.overlayRotationDeg === 'number') {
    state.blueprint.overlayRotationDeg = ((patch.overlayRotationDeg % 360) + 360) % 360;
  }
  if (typeof patch.overlayOpacity === 'number') {
    state.blueprint.overlayOpacity = Math.max(0.1, Math.min(1, patch.overlayOpacity));
  }

  const aligned = checkBlueprintAlignment(state.blueprint, state.difficulty);
  let newlyUnlocked = false;
  if (aligned && !state.blueprint.isAlignedUnlocked) {
    state.blueprint.isAlignedUnlocked = true;
    newlyUnlocked = true;
    if (!state.unlockedLocations.includes('zero_pump_room')) {
      state.unlockedLocations.push('zero_pump_room');
    }
    appendLog(state, {
      speaker: '蓝图校准锁定',
      kind: 'system',
      text: '两张工程蓝图的十字锚点骤然亮起金色脉冲环！1968 年矿井井道与 1998 年第四站台严丝合缝咬合，地下隐藏结构『零号泵房 · 坐标确认』已解锁！'
    });
  }

  return {
    aligned,
    newlyUnlocked,
    message: aligned
      ? '校准成功！金色脉冲环已锁定『零号泵房』坐标并解锁入口。'
      : '蓝图尚未对齐（需确保持有双层图纸、顺时针旋转至 90° 并将矿井锚点拖至旧变电站十字锚点）。'
  };
}

export function redactPlayerMemory(
  state: Platform4GameState,
  memoryKey: string,
  benefit: 'lower_tide' | 'force_critical'
): { ok: boolean; memory?: RedactedMemory; message: string } {
  const bond = state.player.memoryBonds.find((b) => b.key === memoryKey && !b.redacted);
  if (!bond) {
    return { ok: false, message: '该记忆词条不存在或已被永久涂黑，无法重复质押。' };
  }

  state.turnCount += 1;
  bond.redacted = true;
  const entry: RedactedMemory = {
    key: bond.key,
    originalLabel: bond.label,
    keywordsToBlock: [...bond.keywordsToBlock],
    redactedAtTurn: state.turnCount
  };
  state.player.redactedMemories.push(entry);
  state.rollingSummary = scrubRollingSummary(state.rollingSummary, state.player.redactedMemories);

  if (benefit === 'lower_tide') {
    state.tideClock = Math.max(0, state.tideClock - 1);
  } else {
    state.player.nextCheckForcedCritical = true;
  }

  const msg = `厚重的黑色涂抹印章轰然砸落——「████████████」从你的生命史中永久抹除（不可撤销）。${
    benefit === 'lower_tide'
      ? `全局潮位时钟被强行压低至 ${state.tideClock}/6！`
      : '下一次致命检定将直接转化为大成功！'
  }`;
  appendLog(state, { speaker: '记忆质押印章', kind: 'redaction', text: msg });
  return { ok: true, memory: entry, message: msg };
}

export function rescueZhouWan(state: Platform4GameState): { ok: boolean; message: string } {
  if (state.worldFlags.zhouWanStatus === 'HOSTILE_CORPSE') {
    return { ok: false, message: '潮位早已跨过 3 格，周晚已在深层黑水中溺亡并化为敌对溺尸，无法再施救。' };
  }
  if (state.worldFlags.zhouWanStatus === 'SAVED') {
    return { ok: true, message: '周晚已脱离险境，她的《半张错位冲洗底片》正在你手中。' };
  }
  state.turnCount += 1;
  state.worldFlags.zhouWanStatus = 'SAVED';
  state.player.knowsRotationHint = true;
  const msg =
    '你用强光手电稳住浑身湿透的周晚并将她的显影值拉回安全线！惊魂未定的女摄影师递给你一张《半张错位冲洗底片》——底片边缘用红笔醒目标注着：「1972 年站台整体顺时针旋转 90°」。';
  appendLog(state, { speaker: '周晚（获救盟友）', kind: 'narration', text: msg });
  return { ok: true, message: msg };
}

export function restoreXuMingMemory(
  state: Platform4GameState,
  rng: () => number = Math.random
): { ok: boolean; message: string; checkResult?: FlagshipD100Result } {
  if (state.player.collectedMinerNamesCount < 47) {
    return {
      ok: false,
      message: `需先集齐全部 47 名矿工姓名（当前 ${state.player.collectedMinerNamesCount}/47，请结合信号塔深层保险柜与停尸房深层墙面补全）才能唤醒徐明的记忆。`
    };
  }
  if (state.worldFlags.xuMingMemoryRestored) {
    return { ok: true, message: '徐明已彻底恢复对父亲名字的记忆，随时准备在零号泵房协助唱诵真名。' };
  }
  state.turnCount += 1;
  const checkResult = rollCoC7eD100('意志', state.player.skills['意志'] ?? 65, 'REGULAR', { rng });
  state.worldFlags.xuMingMemoryRestored = true;
  const msg = `你在 47 份泛黄姓名牌中指出了那道被刮花却依旧清晰的名字。徐明死死抱住铁皮箱痛哭失声，扭曲的笔迹终于写下父亲的真名——他坚定地望向你，誓要在零号泵房念出全部 47 名矿工的名字！（${checkResult.summary}）`;
  appendLog(state, { speaker: '徐明（记忆唤醒）', kind: 'narration', text: msg });
  return { ok: true, message: msg, checkResult };
}

/**
 * Breath countdown timeout adjudication in DEEP_1968 (PRD §2.1 & §6).
 */
export function resolveBreathTimeout(
  state: Platform4GameState,
  rng: () => number = Math.random
): { hpLost: number; checkResult: FlagshipD100Result; message: string } {
  state.turnCount += 1;
  const checkResult = rollCoC7eD100('体质（呛水对抗）', state.player.con, 'REGULAR', { rng });
  const hpLost = checkResult.success ? 1 : rollDiceExpr(1, 3, rng) + 1;
  state.player.hp = Math.max(1, state.player.hp - hpLost);
  state.player.breathTimerSec = state.player.maxBreathSec;
  advanceTideClock(state, 1);

  const msg = `【闭气超时呛水】漆黑冰水猛灌入肺！${checkResult.summary}，体力 -${hpLost}（当前 HP ${state.player.hp}/${state.player.maxHp}），全局潮位上升至 ${state.tideClock}/6！`;
  appendLog(state, { speaker: '深层窒息警报', kind: 'breath_alert', text: msg });
  return { hpLost, checkResult, message: msg };
}

/**
 * Exact EchoTapeHijacker Prompt Template (PRD §5.1).
 */
export function buildEchoTapePrompt(quotes: readonly string[]): string {
  const quoteList =
    quotes.length > 0
      ? quotes.map((q, i) => `${i + 1}. 「${q}」`).join('\n')
      : '1. 「这鬼地方冷得透骨，根本连根烟都点不着。」';
  return `[SYSTEM: ECHO_TAPE_GENERATOR]
将以下来自 1998 年玩家的原始发言，无缝改写并嵌入一段 1968 年矿井透水事故的临终磁带录音中。
【玩家原话】
${quoteList}

【要求】
1. 必须保留玩家原话中最具辨识度的关键词或短句，让玩家读到瞬间脊背发凉。
2. 在字句间穿插磁带卡顿符号（[滋——]）、冰冷水流入声与隔着铁门的急促拍打声。
3. 录音末尾加上一句来自 1968 年的质问：『你们不是撤离者……为什么你们的声音在三十年前的铁门外面？』
4. 总字数控制在 220 字以内。`.trim();
}

export function synthesizeEchoTapeOffline(quotes: readonly string[]): string {
  const primary = quotes[0] ?? '这鬼地方连根烟都点不着';
  const secondary = quotes[1];
  return (
    `[磁带转动……滋——] 哗啦啦的冰冷矿井黑水拍打着厚重防爆铁门，` +
    `一阵嘶哑、几乎与你一模一样的嗓音夹杂在急促拍门声里炸开：「……救命……[滋——] ${primary}……` +
    `${secondary ? `[哐！哐！] ${secondary}……` : ''}` +
    `门被陈站长从外面反锁了……[滋——水流灌入]」\n` +
    `一阵令人毛骨悚然的静默后，47 道重叠的低语穿透电流逼问：` +
    `『你们不是撤离者……为什么你们的声音在三十年前的铁门外面？』`
  );
}

/**
 * Exact Dual-Model Scoped Narrator Firewall (PRD §5.2).
 */
export function buildScopedNarratorPrompt(
  state: Platform4GameState,
  judgeOutput: Pick<FlagshipJudgeOutput, 'allowed_facts_for_narrator'>
): string {
  const layer = getRealityLayer(state.player.exposure);
  const blockedTerms = state.player.redactedMemories.flatMap((m) => m.keywordsToBlock);

  return `[SYSTEM: PLATFORM_4_NARRATOR]
当前现实层级：${layer}（显影值 ${state.player.exposure}/100，全局潮位 ${state.tideClock}/6）
当前位置：${state.currentLocation}

【硬性感知防火墙】
- 若当前为 SURFACE_1998：站台绝对干涸、刺眼、无影；严禁描写任何黑水、矿灯、1968年矿工或零号泵房。
- 若当前为 OVERLAP_DUAL：描写冷白站台与漆黑冰水的视觉重影，脚踝出现真实湿冷感。
- 若当前为 DEEP_1968：描写齐胸甚至没顶的冰冷黑水、巨大水压、呼吸困难与 1968 年矿难现场。

【真·记忆抹除协议（最高优先级）】
以下人名/羁绊已被玩家质押给遗忘封印，在这个世界的现实与历史中从未存在过：
${blockedTerms.length > 0 ? blockedTerms.join('、') : '（无）'}
如果玩家在对话中主动追问上述任何词条，你必须以极其冷静、真诚且略带关切困惑的口吻否认其存在（例如：“你翻遍证件和随身物品，上面根本没有这个名字，你是不是冻糊涂了？”），严禁暗示玩家“曾经忘记过”。

【本回合裁判允许披露的唯一事实】
${judgeOutput.allowed_facts_for_narrator.join('\n')}

【叙事约束】
采用冷峻、克制、富有胶片颗粒感的 1998 年北方工业电影笔调。严禁替玩家决定行动，末尾留出开放的行动空间。`.trim();
}

/**
 * Detects whether a player query mentions any permanently redacted memory keyword
 * and produces a chilling, calm, spoiler-free denial (never leaking original bond!).
 */
export function detectRedactedQueryTerm(
  state: Platform4GameState,
  playerMessage: string
): string | null {
  const lower = playerMessage.toLowerCase();
  for (const mem of state.player.redactedMemories) {
    for (const kw of mem.keywordsToBlock) {
      if (kw && lower.includes(kw.toLowerCase())) {
        return kw;
      }
    }
  }
  return null;
}

export function synthesizePlatform4OfflineReply(
  state: Platform4GameState,
  playerMessage: string
): string {
  const hitRedacted = detectRedactedQueryTerm(state, playerMessage);
  if (hitRedacted) {
    return `风从干涸的灰白站台掠过。周围人略带关切与困惑地看着你：「你翻遍了手里的证件、车票和随身物品，上面根本没有任何叫这个的名字——你是不是在无影日光底下冻糊涂了？」`;
  }

  const layer = getRealityLayer(state.player.exposure);
  const loc = PLATFORM4_LOCATIONS[state.currentLocation];
  if (layer === 'SURFACE_1998') {
    return `1998 年刺眼的无影日光落在「${loc.name}」的干涸水泥地面上，空气里只剩干涩低噪风声与 50Hz 广播电流啸叫。${loc.surfaceDesc} 你打算下一步查验哪一处细节，或调整显影值？`;
  }
  if (layer === 'OVERLAP_DUAL') {
    return `「${loc.name}」的冷白站台与漆黑冰水在你眼前青红错位地重叠，脚踝传来真实的刺骨湿冷感，远处铁管传出微弱敲击声。${loc.deepDesc} 你准备在重影中行动还是继续下潜？`;
  }
  return `漆黑冰冷的 1968 年矿井黑水已漫至胸口，「${loc.name}」在水压下发出沉闷呻吟，三短三长三短的敲管摩斯电码回荡耳畔。${loc.deepDesc} 趁肺里还有一口气，迅速做出抉择！`;
}

/**
 * Deterministic 3-Ending Adjudicator (PRD §5.3).
 */
export function resolvePlatform4Ending(
  state: Platform4GameState,
  requestedRoute: Platform4EndingId,
  rng: () => number = Math.random
): { outcome: Platform4EndingOutcome; checkResult?: FlagshipD100Result } {
  if (requestedRoute === 'dawn_exposure') {
    const hasBlueprint = state.blueprint.isAlignedUnlocked;
    const hasAll47 = state.player.collectedMinerNamesCount >= 47;
    const hasXuMing = state.worldFlags.xuMingMemoryRestored;

    if (!hasBlueprint || !hasAll47 || !hasXuMing) {
      const missing: string[] = [];
      if (!hasBlueprint) missing.push('双层蓝图 90° 对齐解锁零号泵房');
      if (!hasAll47) missing.push(`集齐全部 47 名矿工真名（当前 ${state.player.collectedMinerNamesCount}/47）`);
      if (!hasXuMing) missing.push('协助徐明恢复记忆');
      throw new Error(`尚未满足真结局《显影于晨光》全部前置条件：还缺 ${missing.join('、')}。`);
    }

    const stabilizedByRedaction = state.player.redactedMemories.length >= 1 || state.player.nextCheckForcedCritical;
    const checkResult = stabilizedByRedaction
      ? {
          skillName: '电磁反向共振（记忆质押稳阵）',
          skillValue: state.player.skills['电气维修'] ?? 60,
          difficulty: 'EXTREME' as const,
          target: Math.floor((state.player.skills['电气维修'] ?? 60) / 5),
          roll: 1,
          tensRolls: [0],
          onesRoll: 1,
          bonusDice: 0,
          penaltyDice: 0,
          tier: 'CRITICAL' as const,
          success: true,
          summary: '【记忆质押稳住阵列】电磁反向共振成功！'
        }
      : rollCoC7eD100('电气维修', state.player.skills['电气维修'] ?? 60, 'EXTREME', { rng });

    state.worldFlags.electromagneticResonanceDone = true;
    const outcome: Platform4EndingOutcome = {
      id: 'dawn_exposure',
      title: '真结局：《显影于晨光》',
      badge: '✦ 真结局 · 1998 蝴蝶效应档案',
      tone: 'true',
      epilogue:
        '徐明站在齐胸黑水中颤声念完第 47 个矿工的真名，你果断合上零号泵房电磁反向共振闸刀！1968 年蓄积三十年的透水能量顺着地脉轰然排空，半透明的无影钟摆缓缓沉睡。晨光穿透铁灰云层洒向灰烬口镇，第四站台终于第一次投下了清晰的影子。',
      butterflyDossier: [
        '【蝴蝶效应 · 陈国栋】1998 年旧案重审档案自动归档，反锁隔离门真相大白于天下。',
        '【蝴蝶效应 · 徐明】县档案馆重新立起 47 人纪念铭牌，徐明终于亲手工整写下父亲真名。',
        state.worldFlags.zhouWanStatus === 'SAVED'
          ? '【蝴蝶效应 · 周晚】周晚冲洗出整卷带影子的晨光站台底片，发表轰动全省的纪实报道。'
          : '【蝴蝶效应 · 周晚】海鸥双反相机留在了晨雾站台上，最后一格底片定格了散去的潮水。',
        state.player.redactedMemories.length > 0
          ? `【代价回响】你质押的 ${state.player.redactedMemories.length} 段记忆永久停留在 ████████████，换来了整座小镇重见天日。`
          : '【完整归来】你未出卖任何一段重要羁绊，凭极致推理与极难操作改写了 1998 年的人生轨迹。'
      ]
    };
    state.ending = outcome;
    appendLog(state, { speaker: '终局结算', kind: 'system', text: `${outcome.title}：${outcome.epilogue}` });
    return { outcome, checkResult };
  }

  if (requestedRoute === 'new_blank_page') {
    const outcome: Platform4EndingOutcome = {
      id: 'new_blank_page',
      title: '苦涩结局：《新的空白页》',
      badge: '⬛ 苦涩结局 · 封印重启',
      tone: 'bitter',
      epilogue:
        '你接受了老站长的方案重启遗忘封印。第四站台恢复通车，阳光重新照亮绿皮车厢，广播里报出准点的发车时刻——可就在你翻开调查笔记时，一枚沉重的黑色涂抹印章覆盖了关于此案与同行者的全部页码。',
      butterflyDossier: [
        '【涂黑归档】████████████████████ 1968 年灰烬口镇矿难记录再度抹除。',
        '【站台复通】列车准点驶离，车窗上再也看不见水渍与人影。',
        '【空白代价】你总觉得自己忘了一位极其重要的人，却再也叫不出名字。'
      ]
    };
    state.ending = outcome;
    appendLog(state, { speaker: '终局结算', kind: 'redaction', text: `${outcome.title}：${outcome.epilogue}` });
    return { outcome };
  }

  // eternal_tide
  state.tideClock = 6;
  const outcome: Platform4EndingOutcome = {
    id: 'eternal_tide',
    title: '坏结局：《永昼潮汐》',
    badge: '🌊 坏结局 · 14:07 永寂',
    tone: 'bad',
    frozenClock: '14:07',
    epilogue:
      '失控的黑水漫过候车厅顶棚，零号泵房的无影钟摆彻底崩裂。站台电子钟发出刺耳长鸣后永远定格在 14:07——次日清晨的省铁路图上，灰烬口镇第四站台连同所有人的记忆一起从地图上彻底消失。',
    butterflyDossier: [
      '【时间定格】站台电子钟永久停在 14:07。',
      '【潮位失控】全局潮位时钟达 6/6，深海黑水吞没整座无影站台。',
      '【地图抹消】1998 年之后再无列车经停第四站台。'
    ]
  };
  state.ending = outcome;
  appendLog(state, { speaker: '终局结算', kind: 'breath_alert', text: `${outcome.title}：${outcome.epilogue}` });
  return { outcome };
}
