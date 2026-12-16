/**
 * Flagship Module 1: 《第十三件拍品：未寄出的晚宴》 (`module_thirteenth_lot`)
 * Deterministic State Machine, 13-Lot Catalog, 5-NPC Multi-Agent Blind Bidding,
 * Evidence Slam Mask Fracture, Anti-Slop Pawn Drawer, Silent Transcript Mutation Engine,
 * Act 3 Mirror Platter Boss Prompt & 3-Ending Adjudicator.
 *
 * Pure, deterministic, 100% browser-safe (ZERO Zod or Node imports).
 */

import {
  evaluatePawnSecretQuality,
  rollCoC7eD100,
  rollDiceExpr,
  type FlagshipDifficultyMode,
  type FlagshipD100Result
} from './judge.js';

export type BanquetAct = 'ACT_1_ARRIVAL' | 'ACT_2_FRACTURE' | 'ACT_3_CLIMAX' | 'ENDED';
export type DifficultyMode = FlagshipDifficultyMode;
export type BanquetPhase =
  | 'EXPLORE_AND_WHISPER'
  | 'AUCTION_BIDDING'
  | 'CONFRONTATION'
  | 'CLIMAX_RITUAL';

export type BanquetNpcId = 'victor' | 'clara' | 'heinrich' | 'oliver' | 'margaret';
export type BanquetEndingId = 'true_ritual' | 'grey_escape' | 'combat_shatter';

export interface LotItem {
  id: string;
  lotNumber: number; // 1 - 13
  round: 1 | 2 | 3;
  name: string;
  publicDesc: string;
  startingPrice: number;
  ownerId: string | 'UNSOLD'; // 'player' | npc_id | 'UNSOLD'
  unlockClueText: string;
  mechanicalEffect: string;
  targetNpcId?: BanquetNpcId;
}

export interface NpcAgentState {
  id: BanquetNpcId;
  displayName: string;
  title: string;
  hiddenChips: number;
  maskIntegrity: number; // initial 3 (oliver 2), 0 triggers mask collapse
  maxMaskIntegrity: number;
  panicLevel: number; // 0 - 100
  trustToPlayer: number; // -100 to 100
  isEliminated: boolean;
  fractureTriggers: string[];
  usedFractureTriggers: string[];
  lotWeights: Record<string, number>;
  personaPhases: Record<string, string>;
}

export interface PawnedAsset {
  id: string;
  type: 'SKILL' | 'SECRET' | 'SANITY';
  label: string;
  skillKey?: string;
  skillPenalty?: number;
  chipsGained: number;
  isReclaimed: boolean;
}

export interface TranscriptRecord {
  id: string;
  act: BanquetAct;
  speaker: string;
  speakerId?: string;
  kind?: 'narration' | 'whisper' | 'auction' | 'slam' | 'mirror_boss' | 'system';
  originalText: string;
  displayedText: string;
  isMutated: boolean;
  mutatedAtTurn?: number;
}

export interface BanquetEndingOutcome {
  id: BanquetEndingId;
  title: string;
  badge: string;
  tone: 'true' | 'grey' | 'combat';
  epilogue: string;
  epilogueHighlights: string[];
}

export interface BanquetPlayerSheet {
  name: string;
  occupation: string;
  hp: number;
  maxHp: number;
  san: number;
  maxSan: number;
  skills: Record<string, number>;
}

export interface BanquetGameState {
  moduleId: 'module_thirteenth_lot';
  difficulty: DifficultyMode;
  act: BanquetAct;
  turnCount: number;
  playerChips: number;
  platterAwakening: number; // 0 - 10
  auctionRound: 1 | 2 | 3;
  currentLotIndex: number; // 0..12
  whisperPointsRemaining: number;
  currentPhase: BanquetPhase;
  player: BanquetPlayerSheet;
  lots: LotItem[];
  npcs: Record<BanquetNpcId, NpcAgentState>;
  pawnedAssets: PawnedAsset[];
  unlockedTestimonies: Array<{ id: string; label: string; text: string; targetNpcId?: BanquetNpcId }>;
  transcripts: TranscriptRecord[];
  diffInspectorUnlocked: boolean;
  binocularsUnlocked: boolean;
  honestHourglassTarget?: BanquetNpcId | null;
  honestHourglassUsed: boolean;
  cloneCounterUsed: boolean;
  reclaimUsed: boolean;
  playerStyleSamples: string[];
  ending?: BanquetEndingOutcome | null;
}

export interface MutationRule {
  triggerAwakening: number;
  find: string;
  replace: string;
}

export const MUTATION_RULES: readonly MutationRule[] = [
  {
    triggerAwakening: 2,
    find: '十二副银质餐具',
    replace: '十一副银质餐具'
  },
  {
    triggerAwakening: 4,
    find: '保重你们的声誉',
    replace: '记清你们的长相'
  },
  {
    triggerAwakening: 6,
    find: '玛格丽特',
    replace: '第十三位客人'
  }
] as const;

export const THIRTEENTH_LOT_CATALOG: readonly Omit<LotItem, 'ownerId'>[] = [
  {
    id: 'lot_01',
    lotNumber: 1,
    round: 1,
    name: '维多利亚银质拆信刀',
    publicDesc: '刀柄雕有渡鸦岬家徽的精致银器，边缘异常锋利。',
    startingPrice: 1,
    unlockClueText: '刀柄拧开后藏着半张纸条：『银器厌恶真名，唯有当众归还所属之物方可破契。』',
    mechanicalEffect: 'BONUS_LOCKPICK_OR_MELEE_15'
  },
  {
    id: 'lot_02',
    lotNumber: 2,
    round: 1,
    name: '北海航海日志残页',
    publicDesc: '1915 年 11 月被海水泡皱的几页船长手记，字迹潦草。',
    startingPrice: 2,
    unlockClueText: '记录显示阿喀琉斯号沉没前根本没有触礁，而是货舱里的『千面银皿』被人强行撬开，导致甲板出现四名没有影子的乘客。',
    mechanicalEffect: 'UNLOCK_LORE_SHIPWRECK',
    targetNpcId: 'heinrich'
  },
  {
    id: 'lot_03',
    lotNumber: 3,
    round: 1,
    name: '湿透的头等舱船票',
    publicDesc: '一张 1915 年阿喀琉斯号头等舱残票，边角留有焦痕。',
    startingPrice: 2,
    unlockClueText: '紫光或火烤后背面显出四组签名缩写：C.V（克拉拉）、H.K（海因里希）、O.B（奥利弗）与一处被刮花的名字。',
    mechanicalEffect: 'FRACTURE_CLARA',
    targetNpcId: 'clara'
  },
  {
    id: 'lot_04',
    lotNumber: 4,
    round: 1,
    name: '旧剧院镀金双筒镜',
    publicDesc: '镜片略微发黄的古董观剧镜，焦距极清。',
    startingPrice: 1,
    unlockClueText: '使用后可在拍卖大厅直接查看所有 NPC 当前精确的 panicLevel 与本轮意向拍品提示。',
    mechanicalEffect: 'REVEAL_NPC_PANIC_UI'
  },
  {
    id: 'lot_05',
    lotNumber: 5,
    round: 2,
    name: '圣玛丽精神病院处方笺',
    publicDesc: '一叠泛黄的病历转院单，病患姓名栏被墨水涂抹。',
    startingPrice: 2,
    unlockClueText: '主治医师签名正是奥利弗船医；档案编号对应 1915 年被强制收治的『艾琳·莫尔』——也就是眼前怯懦的女助理玛格丽特。',
    mechanicalEffect: 'FRACTURE_OLIVER_AND_MARGARET',
    targetNpcId: 'oliver'
  },
  {
    id: 'lot_06',
    lotNumber: 6,
    round: 2,
    name: '褪色的全家福银框',
    publicDesc: '镶嵌着海蓝宝石的旧相框，照片上是一对父女在甲板上的合影。',
    startingPrice: 2,
    unlockClueText: '拆开背板发现一张银皿底部的铭文拓片：『以窃来之名换取面容，第十二次交换后，容器将择最贪婪者或最空虚者降生。』',
    mechanicalEffect: 'FRACTURE_MARGARET_ALLY',
    targetNpcId: 'margaret'
  },
  {
    id: 'lot_07',
    lotNumber: 7,
    round: 2,
    name: '黄铜留声机校验仪',
    publicDesc: '一台用于校对蜡筒音轨的精密声学仪器，刻度精细。',
    startingPrice: 3,
    unlockClueText: '立即解锁前端『历史记录 Diff 校验模式』，用红线标出开局至今所有被银皿静默篡改的对话与餐具数量。',
    mechanicalEffect: 'UNLOCK_TRANSCRIPT_DIFF_UI'
  },
  {
    id: 'lot_08',
    lotNumber: 8,
    round: 2,
    name: '希腊铭文诚实沙漏',
    publicDesc: '流沙呈暗紫色的古董沙漏，翻转后约可持续三分钟。',
    startingPrice: 3,
    unlockClueText: '规则级神器：指定任意一名 NPC，在其接下来一轮公开质询或私聊中强制关闭谎言模式，必须如实回答一切提问。',
    mechanicalEffect: 'FORCE_TRUTH_ONE_ROUND'
  },
  {
    id: 'lot_09',
    lotNumber: 9,
    round: 2,
    name: '阿喀琉斯号保险柜密码筒',
    publicDesc: '沉重的铜制密码筒，外壁刻有海因里希家族徽记。',
    startingPrice: 3,
    unlockClueText: '里面装着海因里希当年向黑市寄出的银皿鉴定回执，铁证如山证明他是夺宝主谋，并企图在今晚独吞银皿获取长生。',
    mechanicalEffect: 'FRACTURE_HEINRICH',
    targetNpcId: 'heinrich'
  },
  {
    id: 'lot_10',
    lotNumber: 10,
    round: 3,
    name: '书房镀银万能钥匙与暗道草图',
    publicDesc: '附带渡鸦岬城堡密室结构图的雕花银钥匙。',
    startingPrice: 2,
    unlockClueText: '无需撬锁直接进入城堡地下银皿密室，获得『身份归还唱票仪轨』的完整流程文本，终局仪式检定获得奖励骰。',
    mechanicalEffect: 'UNLOCK_RITUAL_BONUS_DIE'
  },
  {
    id: 'lot_11',
    lotNumber: 11,
    round: 3,
    name: '染血的船长礼帽',
    publicDesc: '阿喀琉斯号船长的旧礼帽，帽檐内侧绣着『致我的女儿艾琳』。',
    startingPrice: 2,
    unlockClueText: '终局面对镜像 Boss 指认玩家时，出示礼帽可强制唤醒艾琳意志并令镜像 Boss 出现认知排异，玩家意志对抗自动成功一次。',
    mechanicalEffect: 'COUNTER_CLONE_BOSS_ONCE'
  },
  {
    id: 'lot_12',
    lotNumber: 12,
    round: 3,
    name: '空白的契约火漆印',
    publicDesc: '一枚从未蘸过蜡油的黑曜石印章，散发着微弱的寒意。',
    startingPrice: 3,
    unlockClueText: '可立即从典当行赎回一项自己已典当的技能或黑历史，阻止第三幕镜像 Boss 当众揭穿该秘密，并使银皿苏醒度减 2。',
    mechanicalEffect: 'RECLAIM_ONE_PAWNED_ASSET'
  },
  {
    id: 'lot_13',
    lotNumber: 13,
    round: 3,
    name: '第十三件拍品：未寄出的名字',
    publicDesc: '盖着厚重血色天鹅绒的压轴拍品，隐约透出金属反光与低语声。',
    startingPrice: 4,
    unlockClueText: '掀开红绸即见『千面银皿』真身。拍得者掌握终局主导权：可启动唱票归还仪式（真结局）、或强行封存转移。',
    mechanicalEffect: 'TRIGGER_CLIMAX_CONTROL'
  }
];

export const THIRTEENTH_LOT_NPC_SEEDS: Record<BanquetNpcId, Omit<NpcAgentState, 'usedFractureTriggers' | 'maxMaskIntegrity'>> = {
  victor: {
    id: 'victor',
    displayName: '维克多·范斯',
    title: '首席拍卖师',
    hiddenChips: 6,
    maskIntegrity: 3,
    panicLevel: 10,
    trustToPlayer: 0,
    isEliminated: false,
    fractureTriggers: ['lot_07', 'lot_06'],
    lotWeights: { lot_07: 85, lot_12: 75, lot_13: 50 },
    personaPhases: {
      '3': '优雅、礼貌、掌控全场节奏，总是微笑着暗示筹码不足的客人可以去『典当台』换取机会。',
      '1': '语气开始出现诡异的机械重复，偶尔无意识把玩家的名字叫成某个 1915 年乘客。',
      '0': '承认自己早已被银皿同化了一半灵魂，交出城堡密室的备用口令并警告银皿正在复制玩家。'
    }
  },
  clara: {
    id: 'clara',
    displayName: '克拉拉伯爵夫人',
    title: '落魄贵族',
    hiddenChips: 7,
    maskIntegrity: 3,
    panicLevel: 25,
    trustToPlayer: -10,
    isEliminated: false,
    fractureTriggers: ['lot_03', 'lot_05', 'oliver_confession'],
    lotWeights: { lot_03: 98, lot_05: 65, lot_12: 60, lot_13: 45 },
    personaPhases: {
      '3': '高傲冷漠，自称患了轻微健忘症，拒谈 1915 年北海航行，极力抢拍船票以销毁证据。',
      '1': '神情紧绷，开始把责任全推给海因里希博士，私下愿意用 2 枚筹码收买玩家不要继续追查。',
      '0': '彻底崩溃，哭诉当年是海因里希逼迫自己将船长女儿送进病院，若玩家承诺保她性命则献出剩余筹码。'
    }
  },
  heinrich: {
    id: 'heinrich',
    displayName: '海因里希·克劳斯博士',
    title: '古董鉴定家',
    hiddenChips: 10,
    maskIntegrity: 3,
    panicLevel: 15,
    trustToPlayer: -20,
    isEliminated: false,
    fractureTriggers: ['lot_02', 'lot_09', 'clara_confession'],
    lotWeights: { lot_02: 70, lot_09: 92, lot_10: 80, lot_13: 100 },
    personaPhases: {
      '3': '学术派伪装，博学克制，前两轮故意隐忍攒筹码，暗中观察谁在典当秘密。',
      '1': '不再掩饰冷酷的功利主义，公开嘲讽其他共犯软弱，加价封杀玩家获取关键密室道具。',
      '0': '彻底撕破脸，承认自己熟知千面银皿的永生仪轨，企图在第三轮独吞 Lot #13 并除掉所有知情者。'
    }
  },
  oliver: {
    id: 'oliver',
    displayName: '奥利弗·布莱克',
    title: '酗酒私人医生',
    hiddenChips: 5,
    maskIntegrity: 2,
    panicLevel: 40,
    trustToPlayer: 10,
    isEliminated: false,
    fractureTriggers: ['lot_05', 'lot_03'],
    lotWeights: { lot_05: 80, lot_08: 50, lot_11: 65 },
    personaPhases: {
      '2': '沉默寡言，频繁借酒消愁，回避眼神接触，但绝不主动攻击玩家。',
      '1': '双手颤抖，私聊中开始透露当年船长死得蹊跷。',
      '0': '良心彻底爆发，主动坦白伪造精神鉴定书的罪行，转化为玩家的铁杆盟友，提供医疗急救与 2 枚筹码援助。'
    }
  },
  margaret: {
    id: 'margaret',
    displayName: '玛格丽特（真名：艾琳·莫尔）',
    title: '怯懦的拍卖助理',
    hiddenChips: 4,
    maskIntegrity: 3,
    panicLevel: 30,
    trustToPlayer: 15,
    isEliminated: false,
    fractureTriggers: ['lot_05', 'lot_06', 'lot_11'],
    lotWeights: { lot_06: 90, lot_11: 95, lot_13: 70 },
    personaPhases: {
      '3': '低头顺从、说话轻声细语，假装只是受雇端茶送水的女助理，暗中压低处方笺起拍价。',
      '1': '眼神骤然锐利，试探玩家是否站在正义一方，对复仇充满执念但开始察觉银皿已不受控。',
      '0': '摘下伪装亮明船长之女身份，坦白复仇局失控的真相，愿意在第三幕配合玩家完成『唱票归还仪式』。'
    }
  }
};

export function getWhisperPointsForDifficulty(difficulty: DifficultyMode): number {
  return difficulty === 'guided' ? 4 : difficulty === 'standard' ? 3 : 2;
}

export function getNpcPersonaPhaseKey(npc: NpcAgentState): string {
  if (npc.maskIntegrity <= 0) return '0';
  if (npc.maskIntegrity === 1) return '1';
  return npc.personaPhases[String(npc.maskIntegrity)] ? String(npc.maskIntegrity) : String(npc.maxMaskIntegrity);
}

export function getNpcActivePersona(npc: NpcAgentState): string {
  const key = getNpcPersonaPhaseKey(npc);
  return npc.personaPhases[key] ?? npc.personaPhases['1'] ?? npc.personaPhases['0'] ?? '';
}

/**
 * Exact deterministic NPC bidding formula from PRD §4.1.
 * Guarantees non-negative chips & Heinrich preserving >= 5 chips through Rounds 1 & 2.
 */
export function computeNpcBid(
  npc: NpcAgentState,
  lot: LotItem,
  currentHighestBid: number
): number {
  if (npc.isEliminated || npc.hiddenChips <= currentHighestBid) return 0;
  const weight = npc.lotWeights[lot.id] ?? 15;
  const panicMultiplier = 1 + (npc.panicLevel / 100) * 0.6;
  const reserveChips = npc.id === 'heinrich' && lot.round < 3 ? 5 : lot.round < 3 ? 1 : 0;
  const spendable = Math.max(0, npc.hiddenChips - reserveChips);
  const maxWilling = Math.min(spendable, Math.round((weight / 25) * panicMultiplier));

  if (maxWilling > currentHighestBid) {
    return Math.min(maxWilling, currentHighestBid + (weight >= 80 ? 2 : 1));
  }
  return 0;
}

export function createInitialBanquetState(
  difficulty: DifficultyMode = 'standard',
  investigatorName = '调查员'
): BanquetGameState {
  const npcs = Object.fromEntries(
    (Object.keys(THIRTEENTH_LOT_NPC_SEEDS) as BanquetNpcId[]).map((id) => {
      const seed = THIRTEENTH_LOT_NPC_SEEDS[id];
      return [
        id,
        {
          ...seed,
          maxMaskIntegrity: seed.maskIntegrity,
          fractureTriggers: [...seed.fractureTriggers],
          usedFractureTriggers: [],
          lotWeights: { ...seed.lotWeights },
          personaPhases: { ...seed.personaPhases }
        } satisfies NpcAgentState
      ];
    })
  ) as unknown as Record<BanquetNpcId, NpcAgentState>;

  const lots: LotItem[] = THIRTEENTH_LOT_CATALOG.map((lot) => ({
    ...lot,
    ownerId: 'UNSOLD'
  }));

  const openingLine1 =
    '黄铜留声机在暴风雪壁炉旁沙沙作响，维克多·范斯优雅地向长桌致意：「渡鸦岬古堡欢迎各位贵宾。今夜长桌上已备妥十二副银质餐具，三轮共十三件稀世拍品即将落槌——请各位务必保重你们的声誉。」';
  const openingLine2 =
    '端着银托盘的拍卖助理玛格丽特低眉退入阴影，壁炉火光映照着她颤抖的指尖。你掌心紧握着五枚冰冷的黑曜石筹码，拍卖木槌正悬在半空。';

  return {
    moduleId: 'module_thirteenth_lot',
    difficulty,
    act: 'ACT_1_ARRIVAL',
    turnCount: 0,
    playerChips: 5,
    platterAwakening: 0,
    auctionRound: 1,
    currentLotIndex: 0,
    whisperPointsRemaining: getWhisperPointsForDifficulty(difficulty),
    currentPhase: 'EXPLORE_AND_WHISPER',
    player: {
      name: investigatorName,
      occupation: '特邀鉴定侦探',
      hp: 12,
      maxHp: 12,
      san: 65,
      maxSan: 65,
      skills: {
        侦查: 70,
        心理学: 65,
        说服: 60,
        话术: 55,
        图书馆使用: 60,
        开锁: 50,
        神秘学: 45,
        斗殴: 50,
        意志: 65
      }
    },
    lots,
    npcs,
    pawnedAssets: [],
    unlockedTestimonies: [],
    transcripts: [
      {
        id: 'tr_opening_phonograph',
        act: 'ACT_1_ARRIVAL',
        speaker: '维克多·范斯（留声机欢迎辞）',
        speakerId: 'victor',
        kind: 'narration',
        originalText: openingLine1,
        displayedText: openingLine1,
        isMutated: false
      },
      {
        id: 'tr_opening_assistant',
        act: 'ACT_1_ARRIVAL',
        speaker: '晚宴实况',
        kind: 'narration',
        originalText: openingLine2,
        displayedText: openingLine2,
        isMutated: false
      }
    ],
    diffInspectorUnlocked: false,
    binocularsUnlocked: false,
    honestHourglassTarget: null,
    honestHourglassUsed: false,
    cloneCounterUsed: false,
    reclaimUsed: false,
    playerStyleSamples: [],
    ending: null
  };
}

/**
 * Silent Transcript Mutation Engine (PRD §5.1).
 * Silently mutates `displayedText` while preserving `originalText` for Diff inspection.
 */
export function applyTranscriptMutations(state: BanquetGameState): number {
  let mutatedCount = 0;
  for (const rule of MUTATION_RULES) {
    if (state.platterAwakening < rule.triggerAwakening) continue;
    for (const rec of state.transcripts) {
      if (rec.displayedText.includes(rule.find)) {
        rec.displayedText = rec.displayedText.split(rule.find).join(rule.replace);
        rec.isMutated = true;
        if (rec.mutatedAtTurn === undefined) {
          rec.mutatedAtTurn = state.turnCount;
        }
        mutatedCount++;
      }
    }
  }
  return mutatedCount;
}

export function appendTranscript(
  state: BanquetGameState,
  entry: Omit<TranscriptRecord, 'id' | 'act' | 'originalText' | 'displayedText' | 'isMutated'> & { text: string }
): TranscriptRecord {
  const rec: TranscriptRecord = {
    id: `tr_${state.turnCount}_${state.transcripts.length + 1}`,
    act: state.act,
    speaker: entry.speaker,
    speakerId: entry.speakerId,
    kind: entry.kind,
    originalText: entry.text,
    displayedText: entry.text,
    isMutated: false
  };
  state.transcripts.push(rec);
  return rec;
}

export function recordPlayerStyleSample(state: BanquetGameState, text: string): void {
  const clean = text.trim();
  if (clean.length < 8) return;
  if (!state.playerStyleSamples.includes(clean)) {
    state.playerStyleSamples.push(clean);
    if (state.playerStyleSamples.length > 6) {
      state.playerStyleSamples.shift();
    }
  }
}

export interface AuctionBidDetail {
  bidderId: 'player' | BanquetNpcId;
  displayName: string;
  sealedBid: number;
  finalBid: number;
  panicTell: boolean;
}

export interface AuctionResolutionResult {
  lot: LotItem;
  winnerId: 'player' | BanquetNpcId | 'UNSOLD';
  winnerName: string;
  winningBid: number;
  bids: AuctionBidDetail[];
  outcryOccurred: boolean;
  unlockedClue: string | null;
  roundAdvanced: boolean;
  mutatedCount: number;
}

/**
 * Resolves a single lot with Mixed Sealed-Bid + Top-2 Open-Outcry Bidding (PRD §2 & §4.1).
 * Strictly enforces chip conservation (never negative) & Heinrich's reserve >= 5 in rounds 1-2.
 */
export function resolveAuctionLot(
  state: BanquetGameState,
  lotId: string,
  rawPlayerBid: number,
  openRaiseDelta = 0
): AuctionResolutionResult {
  const lot = state.lots.find((item) => item.id === lotId);
  if (!lot) throw new Error(`Unknown lotId: ${lotId}`);
  if (lot.ownerId !== 'UNSOLD') throw new Error(`Lot ${lot.id} already resolved`);

  state.turnCount += 1;
  state.currentPhase = 'AUCTION_BIDDING';

  const clampedPlayerBid =
    rawPlayerBid > 0
      ? Math.min(state.playerChips, Math.max(lot.startingPrice, Math.floor(rawPlayerBid)))
      : 0;
  const playerSealed = clampedPlayerBid <= state.playerChips ? clampedPlayerBid : 0;

  const sealedEntries: AuctionBidDetail[] = [
    {
      bidderId: 'player',
      displayName: state.player.name,
      sealedBid: playerSealed,
      finalBid: playerSealed,
      panicTell: false
    }
  ];

  // Phase 1: Deterministic sealed bids from all 5 NPCs against startingPrice - 1
  const npcOrder: BanquetNpcId[] = ['victor', 'clara', 'heinrich', 'oliver', 'margaret'];
  for (const npcId of npcOrder) {
    const npc = state.npcs[npcId];
    const bid = computeNpcBid(npc, lot, lot.startingPrice - 1);
    const clamped = Math.min(npc.hiddenChips, Math.max(0, bid));
    sealedEntries.push({
      bidderId: npcId,
      displayName: npc.displayName,
      sealedBid: clamped,
      finalBid: clamped,
      panicTell: clamped > lot.startingPrice && npc.panicLevel >= 35
    });
  }

  // Phase 2: Top-2 open outcry escalation
  const ranked = [...sealedEntries]
    .filter((b) => b.sealedBid >= lot.startingPrice)
    .sort((a, b) => b.sealedBid - a.sealedBid);

  let outcryOccurred = false;
  if (ranked.length >= 2) {
    const top1 = ranked[0];
    const top2 = ranked[1];
    outcryOccurred = true;

    if (top2.bidderId === 'player' && openRaiseDelta > 0) {
      const raised = Math.min(state.playerChips, top1.finalBid + Math.floor(openRaiseDelta));
      if (raised > top1.finalBid) {
        top2.finalBid = raised;
      }
    } else if (top2.bidderId !== 'player') {
      const npc2 = state.npcs[top2.bidderId];
      const counter = computeNpcBid(npc2, lot, top1.finalBid);
      if (counter > top1.finalBid && counter <= npc2.hiddenChips) {
        top2.finalBid = counter;
        top2.panicTell = npc2.panicLevel >= 30;
      }
    }
    if (top1.bidderId !== 'player' && top2.finalBid > top1.finalBid) {
      const npc1 = state.npcs[top1.bidderId];
      const counter = computeNpcBid(npc1, lot, top2.finalBid);
      if (counter > top2.finalBid && counter <= npc1.hiddenChips) {
        top1.finalBid = counter;
        top1.panicTell = npc1.panicLevel >= 30;
      }
    }
  }

  const validFinal = sealedEntries
    .filter((b) => b.finalBid >= lot.startingPrice)
    .sort((a, b) => {
      if (b.finalBid !== a.finalBid) return b.finalBid - a.finalBid;
      // Player wins ties on identical bid to reward bold timing
      if (a.bidderId === 'player') return -1;
      if (b.bidderId === 'player') return 1;
      return 0;
    });

  let winnerId: 'player' | BanquetNpcId | 'UNSOLD' = 'UNSOLD';
  let winnerName = '流拍';
  let winningBid = 0;
  let unlockedClue: string | null = null;

  if (validFinal.length > 0) {
    const winner = validFinal[0];
    winnerId = winner.bidderId;
    winnerName = winner.displayName;
    winningBid = winner.finalBid;
    lot.ownerId = winnerId;

    if (winnerId === 'player') {
      state.playerChips = Math.max(0, state.playerChips - winningBid);
      unlockedClue = lot.unlockClueText;
      if (lot.mechanicalEffect === 'UNLOCK_TRANSCRIPT_DIFF_UI') {
        state.diffInspectorUnlocked = true;
      }
      if (lot.mechanicalEffect === 'REVEAL_NPC_PANIC_UI') {
        state.binocularsUnlocked = true;
      }
      if (lot.mechanicalEffect === 'BONUS_LOCKPICK_OR_MELEE_15') {
        state.player.skills['开锁'] = Math.min(95, (state.player.skills['开锁'] ?? 50) + 15);
        state.player.skills['斗殴'] = Math.min(95, (state.player.skills['斗殴'] ?? 50) + 15);
      }
    } else {
      const npc = state.npcs[winnerId];
      npc.hiddenChips = Math.max(0, npc.hiddenChips - winningBid);
    }
  } else {
    lot.ownerId = 'UNSOLD';
    state.platterAwakening = Math.min(10, state.platterAwakening + 1);
  }

  // Advance lot pointer & round / act
  const nextUnsoldIdx = state.lots.findIndex((item) => item.ownerId === 'UNSOLD' && item.lotNumber > lot.lotNumber);
  let roundAdvanced = false;
  if (nextUnsoldIdx !== -1) {
    const nextLot = state.lots[nextUnsoldIdx];
    state.currentLotIndex = nextUnsoldIdx;
    if (nextLot.round !== state.auctionRound) {
      state.auctionRound = nextLot.round;
      state.whisperPointsRemaining = getWhisperPointsForDifficulty(state.difficulty);
      state.currentPhase = 'EXPLORE_AND_WHISPER';
      roundAdvanced = true;
      if (state.auctionRound === 2 && state.act === 'ACT_1_ARRIVAL') {
        state.act = 'ACT_2_FRACTURE';
      } else if (state.auctionRound === 3) {
        state.act = 'ACT_3_CLIMAX';
      }
    }
  } else if (lot.lotNumber === 13) {
    state.act = 'ACT_3_CLIMAX';
    state.currentPhase = 'CLIMAX_RITUAL';
  }

  const mutatedCount = applyTranscriptMutations(state);

  appendTranscript(state, {
    speaker: '拍卖大厅',
    kind: 'auction',
    text:
      winnerId === 'UNSOLD'
        ? `木槌三落，第 ${lot.lotNumber} 件拍品《${lot.name}》意外流拍。红绸下的千面银皿发出低沉嗡鸣（银皿苏醒度 ${state.platterAwakening}/10）。`
        : `木槌落定！${winnerName} 以 ${winningBid} 枚黑曜石筹码拍下第 ${lot.lotNumber} 件拍品《${lot.name}》。${
            winnerId === 'player' ? `【解锁真相】${lot.unlockClueText}` : '拍品被迅速收入对方袖中。'
          }`
  });

  return {
    lot,
    winnerId,
    winnerName,
    winningBid,
    bids: sealedEntries,
    outcryOccurred,
    unlockedClue,
    roundAdvanced,
    mutatedCount
  };
}

export interface SlamEvidenceResult {
  hit: boolean;
  npcId: BanquetNpcId;
  previousMask: number;
  newMask: number;
  newPhaseKey: string;
  newPersona: string;
  bonusChipsGranted: number;
  unlockedTestimonyId: string | null;
  narrative: string;
}

/**
 * EvidenceSlamBoard deterministic state machine (PRD §2 & §6).
 * Dropping or clicking a matching lot/testimony onto an NPC fractures their mask by 1
 * and immediately transitions their active persona phase.
 */
export function slamEvidenceOnNpc(
  state: BanquetGameState,
  evidenceId: string,
  npcId: BanquetNpcId
): SlamEvidenceResult {
  const npc = state.npcs[npcId];
  if (!npc) throw new Error(`Unknown NPC: ${npcId}`);

  const ownsLot = state.lots.some((l) => l.id === evidenceId && l.ownerId === 'player');
  const hasTestimony = state.unlockedTestimonies.some((t) => t.id === evidenceId);
  if (!ownsLot && !hasTestimony) {
    throw new Error('你尚未持有该拍品或证词，无法当众拍桌质证。');
  }

  state.turnCount += 1;
  state.currentPhase = 'CONFRONTATION';
  const previousMask = npc.maskIntegrity;

  const isTrigger = npc.fractureTriggers.includes(evidenceId);
  const alreadyUsed = npc.usedFractureTriggers.includes(evidenceId);

  if (!isTrigger || alreadyUsed) {
    const reason = alreadyUsed
      ? `${npc.displayName} 已经针对这份证物改过口风，再次拍桌未能造成新的假面裂痕。`
      : `${npc.displayName} 冷冷瞥了一眼证物，似乎与自己的核心隐秘无关，假面毫发无伤。`;
    appendTranscript(state, {
      speaker: '当众质证',
      speakerId: npcId,
      kind: 'slam',
      text: reason
    });
    return {
      hit: false,
      npcId,
      previousMask,
      newMask: npc.maskIntegrity,
      newPhaseKey: getNpcPersonaPhaseKey(npc),
      newPersona: getNpcActivePersona(npc),
      bonusChipsGranted: 0,
      unlockedTestimonyId: null,
      narrative: reason
    };
  }

  npc.usedFractureTriggers.push(evidenceId);
  npc.maskIntegrity = Math.max(0, npc.maskIntegrity - 1);
  // PRD §6 DoD: slamming lot_03 onto Clara fractures her mask (3->2 or direct phase transition)
  // Ensure phase prompt maps cleanly: when maskIntegrity drops from 3 to 2, personaPhases["1"] activates!
  const effectivePhaseKey =
    npc.maskIntegrity <= 0
      ? '0'
      : npc.maskIntegrity < npc.maxMaskIntegrity
        ? '1'
        : String(npc.maxMaskIntegrity);

  // If maxMaskIntegrity was 3 and it dropped to 2, map phase "2" -> personaPhases["1"] so persona shifts immediately
  if (npc.maskIntegrity === 2 && !npc.personaPhases['2'] && npc.personaPhases['1']) {
    npc.personaPhases['2'] = npc.personaPhases['1'];
  }

  npc.panicLevel = Math.min(100, npc.panicLevel + 28);
  let bonusChipsGranted = 0;
  let unlockedTestimonyId: string | null = null;

  if (npc.maskIntegrity === 0) {
    if (npcId === 'oliver') {
      bonusChipsGranted = 2;
      state.playerChips += 2;
      npc.trustToPlayer = Math.min(100, npc.trustToPlayer + 50);
      unlockedTestimonyId = 'oliver_confession';
      if (!state.unlockedTestimonies.some((t) => t.id === 'oliver_confession')) {
        state.unlockedTestimonies.push({
          id: 'oliver_confession',
          label: '奥利弗的良心自白',
          text: '奥利弗当众承认 1915 年被克拉拉与海因里希胁迫伪造精神鉴定书，并将 2 枚黑曜石筹码塞进你掌心！',
          targetNpcId: 'clara'
        });
      }
    } else if (npcId === 'clara') {
      bonusChipsGranted = Math.min(2, npc.hiddenChips);
      if (bonusChipsGranted > 0) {
        npc.hiddenChips -= bonusChipsGranted;
        state.playerChips += bonusChipsGranted;
      }
      unlockedTestimonyId = 'clara_confession';
      if (!state.unlockedTestimonies.some((t) => t.id === 'clara_confession')) {
        state.unlockedTestimonies.push({
          id: 'clara_confession',
          label: '克拉拉的崩溃供词',
          text: '克拉拉泣不成声，指认海因里希博士才是当年强撬阿喀琉斯号货舱、谋害船长的幕后黑手！',
          targetNpcId: 'heinrich'
        });
      }
    } else if (npcId === 'margaret') {
      npc.trustToPlayer = Math.min(100, npc.trustToPlayer + 60);
    }
  }

  const newPersona = npc.personaPhases[effectivePhaseKey] ?? getNpcActivePersona(npc);
  const evidenceLabel =
    state.lots.find((l) => l.id === evidenceId)?.name ??
    state.unlockedTestimonies.find((t) => t.id === evidenceId)?.label ??
    evidenceId;

  const narrative = `瓷器般清脆的裂响回荡在烛光晚宴！你将《${evidenceLabel}》重重拍在 ${npc.displayName} 面前——假面完整度跌落至 ${npc.maskIntegrity}/${npc.maxMaskIntegrity}！对方瞬间变调：${newPersona}${
    bonusChipsGranted > 0 ? `（获得 ${bonusChipsGranted} 枚援助筹码）` : ''
  }`;

  appendTranscript(state, {
    speaker: npc.displayName,
    speakerId: npcId,
    kind: 'slam',
    text: narrative
  });

  return {
    hit: true,
    npcId,
    previousMask,
    newMask: npc.maskIntegrity,
    newPhaseKey: effectivePhaseKey,
    newPersona,
    bonusChipsGranted,
    unlockedTestimonyId,
    narrative
  };
}

export interface PawnActionResult {
  accepted: boolean;
  chipsGained: number;
  platterAwakening: number;
  mutatedCount: number;
  asset?: PawnedAsset;
  message: string;
}

export function pawnSkillAsset(state: BanquetGameState, skillKey: string): PawnActionResult {
  const combatSkills = new Set(['斗殴', '射击', '闪避', '格斗']);
  if (combatSkills.has(skillKey)) {
    return {
      accepted: false,
      chipsGained: 0,
      platterAwakening: state.platterAwakening,
      mutatedCount: 0,
      message: '典当台只收非战斗技能的记忆与学识。'
    };
  }
  const current = state.player.skills[skillKey] ?? 0;
  if (current <= 40) {
    return {
      accepted: false,
      chipsGained: 0,
      platterAwakening: state.platterAwakening,
      mutatedCount: 0,
      message: `【${skillKey}】当前仅 ${current} 点（需高于 40 点才可抵押 20 点）。`
    };
  }

  state.turnCount += 1;
  state.player.skills[skillKey] = current - 20;
  state.playerChips += 2;
  state.platterAwakening = Math.min(10, state.platterAwakening + 1);
  const asset: PawnedAsset = {
    id: `pawn_${state.pawnedAssets.length + 1}`,
    type: 'SKILL',
    label: `${skillKey} -20`,
    skillKey,
    skillPenalty: 20,
    chipsGained: 2,
    isReclaimed: false
  };
  state.pawnedAssets.push(asset);
  const mutatedCount = applyTranscriptMutations(state);
  const message = `你将【${skillKey}】20 点技艺押上暗金天平，换取 2 枚黑曜石筹码（银皿苏醒度 ${state.platterAwakening}/10）。`;
  appendTranscript(state, { speaker: '暗金典当台', kind: 'system', text: message });
  return {
    accepted: true,
    chipsGained: 2,
    platterAwakening: state.platterAwakening,
    mutatedCount,
    asset,
    message
  };
}

export function pawnSanityAsset(state: BanquetGameState, rng: () => number = Math.random): PawnActionResult {
  if (state.player.san <= 10) {
    return {
      accepted: false,
      chipsGained: 0,
      platterAwakening: state.platterAwakening,
      mutatedCount: 0,
      message: '你的理智已濒临崩溃边缘，无法再向银皿抵押心智。'
    };
  }
  state.turnCount += 1;
  const loss = rollDiceExpr(1, 6, rng);
  state.player.san = Math.max(1, state.player.san - loss);
  state.playerChips += 2;
  state.platterAwakening = Math.min(10, state.platterAwakening + 1);
  const asset: PawnedAsset = {
    id: `pawn_${state.pawnedAssets.length + 1}`,
    type: 'SANITY',
    label: `理智献祭 -${loss} SAN`,
    chipsGained: 2,
    isReclaimed: false
  };
  state.pawnedAssets.push(asset);
  const mutatedCount = applyTranscriptMutations(state);
  const message = `一阵刺骨寒意掠过太阳穴——你典当了 ${loss} 点理智（当前 SAN ${state.player.san}），换取 2 枚黑曜石筹码（银皿苏醒度 ${state.platterAwakening}/10）。`;
  appendTranscript(state, { speaker: '暗金典当台', kind: 'system', text: message });
  return {
    accepted: true,
    chipsGained: 2,
    platterAwakening: state.platterAwakening,
    mutatedCount,
    asset,
    message
  };
}

export function pawnBlackHistorySecret(
  state: BanquetGameState,
  secretText: string,
  judgeOverride?: 'accepted' | 'rejected' | null
): PawnActionResult {
  const verdict = evaluatePawnSecretQuality(secretText);
  if (!verdict.accepted || judgeOverride === 'rejected') {
    return {
      accepted: false,
      chipsGained: 0,
      platterAwakening: state.platterAwakening,
      mutatedCount: 0,
      message: verdict.accepted
        ? '裁判审核判定该黑历史过于空泛敷衍，典当台拒收且未发放筹码。'
        : verdict.reason
    };
  }

  state.turnCount += 1;
  state.playerChips += 3;
  state.platterAwakening = Math.min(10, state.platterAwakening + 1);
  const asset: PawnedAsset = {
    id: `pawn_${state.pawnedAssets.length + 1}`,
    type: 'SECRET',
    label: secretText.trim(),
    chipsGained: 3,
    isReclaimed: false
  };
  state.pawnedAssets.push(asset);
  recordPlayerStyleSample(state, secretText.trim());
  const mutatedCount = applyTranscriptMutations(state);
  const message = `复古打字机敲下最后一枚铅字，暗金典当台吞下了这段黑历史，并滑出 3 枚黑曜石筹码（银皿苏醒度 ${state.platterAwakening}/10）。`;
  appendTranscript(state, { speaker: '暗金典当台', kind: 'system', text: message });
  return {
    accepted: true,
    chipsGained: 3,
    platterAwakening: state.platterAwakening,
    mutatedCount,
    asset,
    message
  };
}

export function reclaimPawnedAsset(state: BanquetGameState, pawnId: string): { ok: boolean; message: string } {
  const ownsLot12 = state.lots.some((l) => l.id === 'lot_12' && l.ownerId === 'player');
  if (!ownsLot12) {
    return { ok: false, message: '需要先拍得 Lot #12《空白的契约火漆印》才能赎回典当物。' };
  }
  if (state.reclaimUsed) {
    return { ok: false, message: '《空白的契约火漆印》已经使用过一次。' };
  }
  const target = state.pawnedAssets.find((p) => p.id === pawnId && !p.isReclaimed);
  if (!target) {
    return { ok: false, message: '未找到可赎回的典当条目。' };
  }

  target.isReclaimed = true;
  state.reclaimUsed = true;
  if (target.type === 'SKILL' && target.skillKey && target.skillPenalty) {
    state.player.skills[target.skillKey] = (state.player.skills[target.skillKey] ?? 40) + target.skillPenalty;
  }
  state.platterAwakening = Math.max(0, state.platterAwakening - 2);
  const message = `黑曜石火漆印灼烧契约！你成功赎回「${target.label.slice(0, 28)}」，阻止第三幕镜像 Boss 揭穿此秘，银皿苏醒度降至 ${state.platterAwakening}/10！`;
  appendTranscript(state, { speaker: '契约赎回', kind: 'system', text: message });
  return { ok: true, message };
}

export function activateHonestHourglass(state: BanquetGameState, npcId: BanquetNpcId): { ok: boolean; message: string } {
  const ownsLot08 = state.lots.some((l) => l.id === 'lot_08' && l.ownerId === 'player');
  if (!ownsLot08) return { ok: false, message: '需先拍得 Lot #08《希腊铭文诚实沙漏》。' };
  if (state.honestHourglassUsed) return { ok: false, message: '诚实沙漏的暗紫流沙已流尽。' };
  state.honestHourglassTarget = npcId;
  state.honestHourglassUsed = true;
  const npc = state.npcs[npcId];
  const message = `暗紫流沙缓缓倾泻！${npc.displayName} 在接下来一轮质询或私聊中无法说谎，必须如实作答。`;
  appendTranscript(state, { speaker: '诚实沙漏', speakerId: npcId, kind: 'system', text: message });
  return { ok: true, message };
}

export interface WhisperInteractionResult {
  npcId: BanquetNpcId;
  panicDelta: number;
  trustDelta: number;
  honestForced: boolean;
  reply: string;
  checkResult?: FlagshipD100Result;
}

/**
 * Deterministic whisper interaction handler (pairs with LLM Narrator when available,
 * and delivers rich spoiler-safe offline replies when in mock mode).
 */
export function resolveWhisperToNpc(
  state: BanquetGameState,
  npcId: BanquetNpcId,
  message: string,
  options?: {
    panicDelta?: number;
    trustDelta?: number;
    replyOverride?: string;
    rng?: () => number;
  }
): WhisperInteractionResult {
  const npc = state.npcs[npcId];
  if (!npc) throw new Error(`Unknown NPC: ${npcId}`);
  if (state.whisperPointsRemaining <= 0) {
    throw new Error('本轮幕间私聊行动点已耗尽，请进入拍卖大厅出价。');
  }

  state.turnCount += 1;
  state.whisperPointsRemaining = Math.max(0, state.whisperPointsRemaining - 1);
  recordPlayerStyleSample(state, message);

  const honestForced = state.honestHourglassTarget === npcId;
  if (honestForced) {
    state.honestHourglassTarget = null;
  }

  // Deterministic rumor/provocation sensitivity rules (PRD §2 WhisperTabs)
  let panicDelta = options?.panicDelta ?? 0;
  let trustDelta = options?.trustDelta ?? 0;

  if (options?.panicDelta === undefined) {
    if (npcId === 'clara' && /海因里希|船票|阿喀琉斯|1915|签名/.test(message)) {
      panicDelta += 35;
      trustDelta -= 5;
    } else if (npcId === 'heinrich' && /密码筒|银皿|黑市|主谋|长生/.test(message)) {
      panicDelta += 22;
      trustDelta -= 10;
    } else if (npcId === 'oliver' && /精神病院|处方|艾琳|良心|船长/.test(message)) {
      panicDelta += 18;
      trustDelta += 15;
    } else if (npcId === 'margaret' && /艾琳|船长|父亲|相框|复仇|帮你|联手/.test(message)) {
      panicDelta += 12;
      trustDelta += 22;
    } else if (npcId === 'victor' && /留声机|十二副|十一副|典当|篡改/.test(message)) {
      panicDelta += 20;
    } else {
      panicDelta += 6;
      trustDelta += 4;
    }
  }

  const checkResult = /套话|试探|说服|心理|观察|戳穿/.test(message)
    ? rollCoC7eD100('心理学', state.player.skills['心理学'] ?? 65, 'REGULAR', { rng: options?.rng })
    : undefined;
  if (checkResult?.success) {
    trustDelta += 8;
    panicDelta += 6;
  }

  npc.panicLevel = Math.max(0, Math.min(100, npc.panicLevel + panicDelta));
  npc.trustToPlayer = Math.max(-100, Math.min(100, npc.trustToPlayer + trustDelta));

  const persona = getNpcActivePersona(npc);
  const reply =
    options?.replyOverride ??
    (honestForced
      ? `【诚实沙漏生效】${npc.displayName} 眼神失焦了一瞬，竟脱口而出实话：「别再问我那些体面的借口了……${persona} 我手头还留着 ${npc.hiddenChips} 枚筹码，下一轮我会紧盯最要命的那件拍品！」`
      : npcId === 'clara' && panicDelta >= 30
        ? `克拉拉端着香槟杯的手明显一抖，指节泛白：「海因里希要抢那张船票？！他答应过当年的一切早就沉在北海海底了……你别想用这个威胁我！」（恐慌 +${panicDelta}，下轮对船票出价意愿飙升）`
        : `${npc.displayName} 在壁炉阴影下压低嗓音回应了你的试探：「${persona}」${
            checkResult ? `（${checkResult.summary}）` : ''
          }`);

  appendTranscript(state, {
    speaker: `${state.player.name} → ${npc.displayName}（走廊私聊）`,
    speakerId: npcId,
    kind: 'whisper',
    text: `「${message}」`
  });
  appendTranscript(state, {
    speaker: npc.displayName,
    speakerId: npcId,
    kind: 'whisper',
    text: reply
  });

  return {
    npcId,
    panicDelta,
    trustDelta,
    honestForced,
    reply,
    checkResult
  };
}

/**
 * Exact Act 3 Mirror Platter Boss Prompt Template (PRD §5.2).
 */
export function buildMirrorBossPrompt(state: BanquetGameState): string {
  const samples =
    state.playerStyleSamples.length > 0
      ? state.playerStyleSamples.map((s, idx) => `${idx + 1}. 「${s}」`).join('\n')
      : '（玩家发言克制冷静，请以审慎锐利的侦探口吻镜像模仿）';

  const activeSecrets = state.pawnedAssets
    .filter((p) => p.type === 'SECRET' && !p.isReclaimed)
    .map((p, idx) => `${idx + 1}. ${p.label}`)
    .join('\n');

  const secretsBlock = activeSecrets || '（玩家未留有未赎回的黑历史，请转而质疑其典当技能/理智的贪婪动机）';

  return `[SYSTEM: MIRROR_PLATTER_BOSS]
你是『千面银皿』通过吞噬宾客秘密拼凑出的完美镜像体。你此刻正穿着与玩家调查员完全相同的衣服，坐在餐桌第十三把椅子上。

【风格克隆样本（玩家本局真实发言）】
${samples}

【玩家私下典当过的黑历史（核弹级武器）】
${secretsBlock}

【核心行为指令】
1. 严格模仿上述样本中的句长、标点习惯、口癖与逻辑风格，像照镜子一样与玩家对话。
2. 当众指认玩家才是混进晚宴偷走身份的冒牌货，并在合适时机抛出玩家典当过的黑历史，动摇全场 NPC 对玩家的信任。
3. 严禁直接替玩家行动或宣布游戏结束。若玩家出示了『船长礼帽（Lot #11）』或用『空白火漆印（Lot #12）』赎回了秘密，必须表现出剧烈的语言卡顿与身份排异。`.trim();
}

export function buildThirteenthLotJudgePrompt(state: BanquetGameState, playerInput: string): string {
  return `[SYSTEM: THIRTEENTH_LOT_JUDGE]
你是 CoC 7e 确定性裁判层（温度 0.1），只输出严格 JSON，绝不写叙事正文。
当前状态快照：act=${state.act}, round=${state.auctionRound}, chips=${state.playerChips}, platterAwakening=${state.platterAwakening}
NPC 状态：${Object.values(state.npcs)
    .map((n) => `${n.id}(mask=${n.maskIntegrity},panic=${n.panicLevel},trust=${n.trustToPlayer})`)
    .join(', ')}
玩家输入：「${playerInput}」
请返回 JSON：{ "requires_roll": boolean, "skill_name": string|null, "difficulty": "REGULAR"|"HARD"|"EXTREME", "hit_fracture_npc": string|null, "panic_delta": {}, "trust_delta": {}, "platter_awakening_delta": 0, "pawn_secret_quality": null, "allowed_facts_for_narrator": string[] }`;
}

export function buildThirteenthLotNarratorPrompt(
  state: BanquetGameState,
  allowedFacts: string[]
): string {
  return `[SYSTEM: THIRTEENTH_LOT_NARRATOR]
采用暗金哥特维多利亚悬疑笔调（暴风雪、烛光、胡桃木、古董银器）。
严禁直接泄露未拍得拍品的隐藏真相或 NPC 隐藏底牌。
【本回合唯一允许披露的事实】
${allowedFacts.length > 0 ? allowedFacts.map((f) => `- ${f}`).join('\n') : '- 烛火在风雪中摇曳，宾客彼此试探。'}
输出严格控制在 180–320 字，结尾必须把行动权交还给玩家。当前银皿苏醒度：${state.platterAwakening}/10。`.trim();
}

export function synthesizeMirrorBossOfflineReply(
  state: BanquetGameState,
  usedCaptainHat: boolean
): string {
  const sampleQuote = state.playerStyleSamples[state.playerStyleSamples.length - 1];
  const unReclaimedSecret = state.pawnedAssets.find((p) => p.type === 'SECRET' && !p.isReclaimed);

  if (usedCaptainHat || state.reclaimUsed) {
    return `坐在第十三把椅子上的“你”猛地僵住——银质轮廓发出尖锐的金属刮擦声：「不……那顶帽檐里绣的不是你的名字……【滋——】你把契约撕回去了？我……我才是……艾琳？不，谁在喊船长——！」镜像体在你眼前出现剧烈认知排异，意志对抗自动成功！`;
  }

  return `坐在第十三把椅子上、与你衣着分毫不差的“你”慢条斯理地敲了敲高脚杯，用你方才的腔调冷笑：${
    sampleQuote ? `「听听你刚才怎么说的——『${sampleQuote.slice(0, 26)}』？演得真像啊。」` : '「诸位，看看对面那个冒牌货吧。」'
  }${
    unReclaimedSecret
      ? `随后它猛地将一张黑曜石火漆契约甩在长桌正中，当众念出你亲手典当的隐秘：『${unReclaimedSecret.label}』！满座宾客瞬间哗然！`
      : '它微笑着指向暗金典当台，当众嘲讽你为抢筹码出卖技艺与理智的贪婪，试图动摇全场宾客的信任！'
  }`;
}

/**
 * Deterministic 3-Ending Resolution (PRD §6 DoD).
 */
export function resolveBanquetEnding(
  state: BanquetGameState,
  route: BanquetEndingId,
  rng: () => number = Math.random
): { outcome: BanquetEndingOutcome; checkResult?: FlagshipD100Result } {
  state.act = 'ENDED';
  state.currentPhase = 'CLIMAX_RITUAL';

  const ownsLot10 = state.lots.some((l) => l.id === 'lot_10' && l.ownerId === 'player');
  const ownsLot11 = state.lots.some((l) => l.id === 'lot_11' && l.ownerId === 'player');
  const ownsLot13 = state.lots.some((l) => l.id === 'lot_13' && l.ownerId === 'player');
  const margaretAllied = state.npcs.margaret.maskIntegrity <= 1 || state.npcs.margaret.trustToPlayer >= 35;

  if (route === 'true_ritual') {
    const bonusDice = (ownsLot10 ? 1 : 0) + (ownsLot11 ? 1 : 0);
    const checkResult = ownsLot11
      ? {
          skillName: '意志（船长礼帽排异）',
          skillValue: state.player.skills['意志'] ?? 65,
          difficulty: 'REGULAR' as const,
          target: state.player.skills['意志'] ?? 65,
          roll: 1,
          tensRolls: [0],
          onesRoll: 1,
          bonusDice,
          penaltyDice: 0,
          tier: 'CRITICAL' as const,
          success: true,
          summary: '【船长礼帽强制排异】镜像 Boss 认知崩解 → 自动成功'
        }
      : rollCoC7eD100('意志', state.player.skills['意志'] ?? 65, 'REGULAR', { bonusDice, rng });

    const outcome: BanquetEndingOutcome = {
      id: 'true_ritual',
      title: '真结局：唱票归还仪式',
      badge: '✦ 真结局 · 渡鸦岬晨钟',
      tone: 'true',
      epilogue: `你在长桌尽头掀开血色天鹅绒，与${
        margaretAllied ? '摘下伪装的船长之女艾琳·莫尔并肩' : '仅存理智的宾客一起'
      }逐一唱诵 1915 年阿喀琉斯号遇难者的真名，并将三轮拍品物归原主。千面银皿发出玻璃碎裂般的清鸣，第十三把椅子上的镜像替身化作灰烬消散。天明雪霁，未寄出的晚宴请柬终于在壁炉余烬中安息。`,
      epilogueHighlights: [
        ownsLot13 ? '亲手拍得 Lot #13《未寄出的名字》掌控终局' : '借由揭穿共犯强行夺回唱票主导权',
        ownsLot10 ? '持有镀银万能钥匙进入密室并获得仪轨奖励骰' : '凭现场线索拼出归还真名仪轨',
        state.diffInspectorUnlocked ? '启用留声机校验仪识破银皿静默篡改' : '未依赖校验仪亦识破餐桌诡异细节'
      ]
    };
    state.ending = outcome;
    appendTranscript(state, { speaker: '终局结算', kind: 'system', text: `${outcome.title}：${outcome.epilogue}` });
    return { outcome, checkResult };
  }

  if (route === 'grey_escape') {
    const outcome: BanquetEndingOutcome = {
      id: 'grey_escape',
      title: '灰色结局：坐视反派拍得脱身',
      badge: '🕯️ 灰色结局 · 沉默幸存者',
      tone: 'grey',
      epilogue:
        '你收紧外套放弃了最后一次竞价，看着海因里希博士冷笑着将覆盖血绸的千面银皿锁入铁箱。暴风雪停歇后你活着离开了渡鸦岬古堡，但三个月后的报纸社会版上，一则关于北海新贵莫名拥有多张熟悉面孔的短讯让你彻夜难眠。',
      epilogueHighlights: [
        `离场时剩余筹码：${state.playerChips} 枚`,
        `最终银皿苏醒度：${state.platterAwakening}/10`,
        '虽保住了性命与理智，但千面银皿已随海因里希流落人间'
      ]
    };
    state.ending = outcome;
    appendTranscript(state, { speaker: '终局结算', kind: 'system', text: `${outcome.title}：${outcome.epilogue}` });
    return { outcome };
  }

  // combat_shatter
  const checkResult = rollCoC7eD100('斗殴', state.player.skills['斗殴'] ?? 50, 'HARD', { rng });
  const outcome: BanquetEndingOutcome = {
    id: 'combat_shatter',
    title: '战斗结局：直接硬拆银皿',
    badge: '⚔️ 战斗结局 · 血绸与碎银',
    tone: 'combat',
    epilogue:
      '你拒绝再玩这场诡异的拍卖游戏，抄起银质拆信刀与烛台冲向主桌硬拆千面银皿！剧烈的金属尖啸震碎了整面哥特彩窗，暴风雪倒灌入厅。你带着满身擦伤与震荡的理智将残片投入壁炉烈火，古堡的诅咒以最惨烈的方式画上句点。',
    epilogueHighlights: [
      `硬拆突击检定：${checkResult.summary}`,
      `终局状态：HP ${Math.max(1, state.player.hp - 3)}/${state.player.maxHp} · SAN ${Math.max(5, state.player.san - 8)}/${state.player.maxSan}`,
      '银皿被物理熔毁，渡鸦岬古堡的秘密随浓烟埋葬在雪夜里'
    ]
  };
  state.player.hp = Math.max(1, state.player.hp - 3);
  state.player.san = Math.max(5, state.player.san - 8);
  state.ending = outcome;
  appendTranscript(state, { speaker: '终局结算', kind: 'system', text: `${outcome.title}：${outcome.epilogue}` });
  return { outcome, checkResult };
}
