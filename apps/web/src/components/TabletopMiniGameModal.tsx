import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Compass,
  Dices,
  KeyRound,
  Lock,
  Radio,
  RotateCcw,
  RotateCw,
  Send,
  Sparkles,
  Trophy,
  X
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { triggerStageDiscoveryBloom } from './DynamicStageBackdrop';
import { safeLocalGet, safeLocalSet } from '../utils/safeStorage';
import { detectSceneArtTheme, type SceneArtTheme } from '../utils/sceneTheme';
import {
  playBrassClickSfx,
  playCipherTickSfx,
  playCupShakeSfx,
  playDestinyCardSfx,
  playEasterEggFanfareSfx,
  playHarmonicLockSfx,
  playRuneSnapSfx,
  playUiSoftTapSfx,
  triggerHaptic
} from '../utils/sfx';
import { useDialogFocus } from '../utils/useDialogFocus';

type MiniGameTab = 'lockpick' | 'oscilloscope' | 'tarot' | 'rune_circuit' | 'liars_dice' | 'cipher_wheel';

// ============================================================================
// Game 3 Data: 12 Brass Fate Tarot Cards
// ============================================================================
interface TarotCardDef {
  id: string;
  numeral: string;
  title: string;
  emblem: string;
  upright: string;
  reversed: string;
  actionDraft: (loc: string) => string;
}

const TAROT_DECK: TarotCardDef[] = [
  {
    id: 'lantern',
    numeral: 'I',
    title: '提灯守夜人',
    emblem: '☀',
    upright: '阴影深处必有回声。主动照亮被忽略的角落，往往先一步避开暗算。',
    reversed: '过于耀眼的光源会暴露行踪，不妨先借微光潜伏观察。',
    actionDraft: (loc) => `我在「${loc}」压低光源，借着斜射的微光仔细排查角落和门框背后的阴影。`
  },
  {
    id: 'hourglass',
    numeral: 'II',
    title: '倒转沙漏',
    emblem: '⌛',
    upright: '错位的时间留下细微破绽——核对旧记录、时间戳或温差会带来突破。',
    reversed: '切忌在原地空耗时间，此刻果断迈出下一步胜过反复迟疑。',
    actionDraft: (loc) => `我留意「${loc}」里所有计时物件、温度变化与残留痕迹，核对前后顺序是否对得上。`
  },
  {
    id: 'copper_key',
    numeral: 'III',
    title: '红铜钥匙',
    emblem: '⚷',
    upright: '锁住的门后往往藏着真正的转折点，尝试巧手开锁或寻找暗槽机关。',
    reversed: '强行撬动可能触发警报，先在门外或桌底找寻备用线索更稳妥。',
    actionDraft: (loc) => `我贴近「${loc}」里最反常的锁孔与暗缝，仔细试探机括走向准备巧手开启。`
  },
  {
    id: 'raven',
    numeral: 'IV',
    title: '雾中渡鸦',
    emblem: '❖',
    upright: '有人在隐瞒最关键的一句话。观察眼神停顿与口风松动，真相便会浮现。',
    reversed: '沉默有时比追问更有压迫感——抛出一枚诱饵，让对方自己露馅。',
    actionDraft: (loc) => `我在「${loc}」不动声色抛出一句试探，专注盯紧对方一瞬间的眼神与呼吸变化。`
  },
  {
    id: 'scales',
    numeral: 'V',
    title: '断裂天平',
    emblem: '⚖',
    upright: '险中求胜的时刻到了！用一点筹码或果断赌注换取扭转乾坤的主动权。',
    reversed: '先保全血量与理智，护住受伤同伴比逞一时之勇更重要。',
    actionDraft: (loc) => `我迅速权衡「${loc}」的险情与退路，先抢占最有利的位置再正面破局。`
  },
  {
    id: 'gear',
    numeral: 'VI',
    title: '星穹齿轮',
    emblem: '⚙',
    upright: '看似零散的器物与线索其实彼此咬合——立刻对照已有证据寻找共同点。',
    reversed: '齿轮卡死时硬拧只会折断，试着反方向或换一名队友的专长切入。',
    actionDraft: (loc) => `我把目前在「${loc}」发现的细节串联起来，寻找与旧线索彼此呼应的机关结构。`
  },
  {
    id: 'mask',
    numeral: 'VII',
    title: '缄默面具',
    emblem: '◈',
    upright: '伪装与示弱也是上佳策略。顺着对方的话锋套出暗线，比当面揭穿更安全。',
    reversed: '面具已有裂纹，直接摊牌或许能瞬间震慑对方。',
    actionDraft: (loc) => `我在「${loc}」装作毫不知情，顺着眼前气氛不动声色地把话题引向最敏感的疑点。`
  },
  {
    id: 'ember',
    numeral: 'VIII',
    title: '炉心火种',
    emblem: '🜂',
    upright: '同伴间的默契就是最强底牌！互相掩护、交换情报能化险为夷。',
    reversed: '独自冒进极易孤立无援，先与身边同伴打好手势再行动。',
    actionDraft: (loc) => `我低声向同伴打了个手势，在「${loc}」快速分工：一人戒备出口，一人贴近探查。`
  },
  {
    id: 'silver_ferry',
    numeral: 'IX',
    title: '银月渡船',
    emblem: '☽',
    upright: '跨越边界往往只需一枚恰当的信物或一句旧日暗语，切勿空手渡河。',
    reversed: '水面之下暗流涌动，贸然换景前请确认身后退路是否仍然畅通。',
    actionDraft: (loc) => `我在「${loc}」翻检随身信物与旧票据，试图找到能打通下一道关卡的关键凭证。`
  },
  {
    id: 'mithril_pendulum',
    numeral: 'X',
    title: '秘银钟摆',
    emblem: '✦',
    upright: '屏息凝神捕捉细微频率与节奏——重复出现的节拍正指明隐藏机关的位置。',
    reversed: '被表象噪音牵着鼻子走会错过真迹，先让自己冷静一拍再出手。',
    actionDraft: (loc) => `我在「${loc}」静立片刻细听环境中的节拍、回声与微弱震动，顺着规律寻觅源头。`
  },
  {
    id: 'wild_foxfire',
    numeral: 'XI',
    title: '荒野狐火',
    emblem: '✧',
    upright: '看似离奇的传闻或不起眼的民间小物，往往藏着出其不意的彩蛋破局之道。',
    reversed: '追逐诱人的幻影容易误入歧途，先辨明火光究竟是指路还是诱饵。',
    actionDraft: (loc) => `我留意「${loc}」里最不起眼的古怪陈设与民俗细节，准备用非常规的巧思试探一番。`
  },
  {
    id: 'brass_astrolabe',
    numeral: 'XII',
    title: '星铜星盘',
    emblem: '☉',
    upright: '全局脉络已然交汇！此刻最适合收束线索、推演真凶或直指核心谜底。',
    reversed: '星轨尚缺最后一枚拼图，不妨回望最初的起点再核对一遍遗漏的细节。',
    actionDraft: (loc) => `我在「${loc}」停下脚步，将所有时间、人物与物证在脑中拼合成完整推理，准备当场对质！`
  }
];

// ============================================================================
// Game 4 Data & Solver: 3x3 Rotating Brass Rune Circuit
// ============================================================================
type ConduitShape = 'straight' | 'corner' | 'tee' | 'cross';

interface CircuitTile {
  shape: ConduitShape;
  turns: number; // monotonic clockwise 90-deg turns (active rot = turns % 4)
}

interface CircuitTemplate {
  name: string;
  subtitle: string;
  cells: Array<{ shape: ConduitShape; solvedRot: number }>;
}

// Directions: 0=N, 1=E, 2=S, 3=W
const SHAPE_BASE_PORTS: Record<ConduitShape, readonly number[]> = {
  straight: [1, 3], // W <-> E
  corner: [0, 1], // N <-> E
  tee: [0, 1, 3], // W <-> E + N
  cross: [0, 1, 2, 3]
};

const CIRCUIT_TEMPLATES: CircuitTemplate[] = [
  {
    name: '星轨蛇行阵',
    subtitle: '中枢双折黄铜导能阵',
    cells: [
      { shape: 'straight', solvedRot: 0 },
      { shape: 'corner', solvedRot: 2 },
      { shape: 'corner', solvedRot: 1 },
      { shape: 'tee', solvedRot: 1 },
      { shape: 'tee', solvedRot: 0 },
      { shape: 'corner', solvedRot: 2 },
      { shape: 'corner', solvedRot: 0 },
      { shape: 'straight', solvedRot: 0 },
      { shape: 'corner', solvedRot: 0 }
    ]
  },
  {
    name: '双环星枢阵',
    subtitle: '七节点长回路高阶星阵',
    cells: [
      { shape: 'corner', solvedRot: 2 },
      { shape: 'straight', solvedRot: 0 },
      { shape: 'corner', solvedRot: 2 },
      { shape: 'straight', solvedRot: 1 },
      { shape: 'corner', solvedRot: 1 },
      { shape: 'corner', solvedRot: 2 },
      { shape: 'corner', solvedRot: 0 },
      { shape: 'corner', solvedRot: 3 },
      { shape: 'corner', solvedRot: 0 }
    ]
  },
  {
    name: '十字天枢阵',
    subtitle: '上行折返秘法星盘阵',
    cells: [
      { shape: 'tee', solvedRot: 2 },
      { shape: 'straight', solvedRot: 0 },
      { shape: 'corner', solvedRot: 2 },
      { shape: 'corner', solvedRot: 0 },
      { shape: 'tee', solvedRot: 1 },
      { shape: 'corner', solvedRot: 3 },
      { shape: 'straight', solvedRot: 1 },
      { shape: 'corner', solvedRot: 0 },
      { shape: 'straight', solvedRot: 0 }
    ]
  },
  {
    name: '四象汇流阵',
    subtitle: '双通道菱形共振星阵',
    cells: [
      { shape: 'tee', solvedRot: 2 },
      { shape: 'corner', solvedRot: 2 },
      { shape: 'corner', solvedRot: 1 },
      { shape: 'corner', solvedRot: 0 },
      { shape: 'cross', solvedRot: 0 },
      { shape: 'corner', solvedRot: 2 },
      { shape: 'corner', solvedRot: 0 },
      { shape: 'corner', solvedRot: 0 },
      { shape: 'tee', solvedRot: 0 }
    ]
  }
];

function getOpenPorts(shape: ConduitShape, turns: number): number[] {
  const rot = ((turns % 4) + 4) % 4;
  return SHAPE_BASE_PORTS[shape].map((d) => (d + rot) % 4);
}

function evaluateRuneCircuit(tiles: CircuitTile[]): { energized: boolean[]; solved: boolean } {
  const energized = Array<boolean>(9).fill(false);
  // Source Star enters (0,0) from West (dir 3)
  if (!getOpenPorts(tiles[0].shape, tiles[0].turns).includes(3)) {
    return { energized, solved: false };
  }
  const queue: number[] = [0];
  energized[0] = true;
  const deltas: Array<[number, number, number, number]> = [
    [-1, 0, 0, 2], // N -> S
    [0, 1, 1, 3], // E -> W
    [1, 0, 2, 0], // S -> N
    [0, -1, 3, 1] // W -> E
  ];
  while (queue.length > 0) {
    const idx = queue.shift()!;
    const r = Math.floor(idx / 3);
    const c = idx % 3;
    const ports = getOpenPorts(tiles[idx].shape, tiles[idx].turns);
    for (const [dr, dc, outDir, oppDir] of deltas) {
      if (!ports.includes(outDir)) continue;
      const nr = r + dr;
      const nc = c + dc;
      if (nr < 0 || nr > 2 || nc < 0 || nc > 2) continue;
      const nIdx = nr * 3 + nc;
      if (energized[nIdx]) continue;
      if (getOpenPorts(tiles[nIdx].shape, tiles[nIdx].turns).includes(oppDir)) {
        energized[nIdx] = true;
        queue.push(nIdx);
      }
    }
  }
  // Seal Node accepts flow from East (dir 1) of (2,2)
  const solved = energized[8] && getOpenPorts(tiles[8].shape, tiles[8].turns).includes(1);
  return { energized, solved };
}

function createScrambledCircuit(templateIdx: number): CircuitTile[] {
  const tpl = CIRCUIT_TEMPLATES[templateIdx % CIRCUIT_TEMPLATES.length];
  const tiles: CircuitTile[] = tpl.cells.map((cell) => {
    if (cell.shape === 'cross') return { shape: 'cross', turns: 0 };
    const scramble = cell.shape === 'straight' ? (Math.random() < 0.72 ? 1 : 0) : 1 + Math.floor(Math.random() * 3);
    return { shape: cell.shape, turns: (cell.solvedRot + scramble) % 4 };
  });
  // Guarantee never already solved on initial deal
  if (evaluateRuneCircuit(tiles).solved) {
    tiles[0] = { ...tiles[0], turns: (tiles[0].turns + 1) % 4 };
    tiles[8] = { ...tiles[8], turns: (tiles[8].turns + 1) % 4 };
  }
  return tiles;
}

// ============================================================================
// Game 5 Helpers: Tavern Liar's Dice (Perudo — 3d6 vs 3d6, Wild 1s)
// ============================================================================
interface LiarBid {
  qty: number;
  face: number;
  by: 'player' | 'keeper';
}

const LIARS_BEST_STREAK_KEY = 'tavern_liars_best_streak_v1';

function roll3d6(): [number, number, number] {
  return [1 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 6)];
}

function countWildMatches(dice: number[], face: number): number {
  if (face === 1) return dice.filter((d) => d === 1).length;
  return dice.filter((d) => d === face || d === 1).length;
}

function isBidHigher(qty: number, face: number, current: LiarBid | null): boolean {
  if (!current) return qty >= 1 && qty <= 6 && face >= 1 && face <= 6;
  return qty > current.qty || (qty === current.qty && face > current.face);
}

function nextMinimumBid(current: LiarBid | null): { qty: number; face: number } | null {
  if (!current) return { qty: 2, face: 3 };
  if (current.face < 6) return { qty: current.qty, face: current.face + 1 };
  if (current.qty < 6) return { qty: current.qty + 1, face: 1 };
  return null;
}

function decideKeeperMove(
  keeperDice: number[],
  playerBid: LiarBid
): { kind: 'challenge'; quip: string } | { kind: 'bid'; qty: number; face: number; quip: string } {
  const ownMatch = countWildMatches(keeperDice, playerBid.face);
  const expected = ownMatch + Math.round(3 * (playerBid.face === 1 ? 1 / 6 : 1 / 3));
  const atCeiling = playerBid.qty >= 6 && playerBid.face >= 6;
  if (atCeiling) {
    return { kind: 'challenge', quip: '老橡木一巴掌拍在橡木吧台上：「六个六？你小子把酒馆当神殿摇了！开盅！」' };
  }

  const bluff = Math.random() < 0.22;
  if ((playerBid.qty >= expected + 1.4 || (playerBid.qty >= 5 && ownMatch <= 1)) && !bluff) {
    return {
      kind: 'challenge',
      quip: `老橡木眯起眼敲了敲黄铜盅：「${playerBid.qty} 颗 ${playerBid.face} 点？我手里可没这么多——质疑开盅！」`
    };
  }

  // Evaluate best raise among same-qty higher-face or qty+1
  let bestSame: { face: number; score: number } | null = null;
  for (let f = playerBid.face + 1; f <= 6; f++) {
    const score = countWildMatches(keeperDice, f) + (f === 1 ? 0.5 : 1);
    if (!bestSame || score > bestSame.score) bestSame = { face: f, score };
  }

  if (bestSame && (bestSame.score >= playerBid.qty || (bluff && playerBid.qty <= 4))) {
    return {
      kind: 'bid',
      qty: playerBid.qty,
      face: bestSame.face,
      quip: bluff
        ? `老橡木抿了口黑麦酒，嘴角一扬：「胆子不小，但我改叫 ${playerBid.qty} 个 ${bestSame.face} 点！」`
        : `老橡木手指轻扣骰盅：「顺你的数，我叫 ${playerBid.qty} 个 ${bestSame.face} 点，接不接？」`
    };
  }

  if (playerBid.qty < 6) {
    let bestRaiseFace = 2;
    let bestScore = -1;
    for (let f = 1; f <= 6; f++) {
      const s = countWildMatches(keeperDice, f) + (f === 1 ? 0.45 : 1);
      if (s > bestScore) {
        bestScore = s;
        bestRaiseFace = f;
      }
    }
    const nextQty = playerBid.qty + 1;
    if (bestScore + 0.6 >= nextQty || (bluff && nextQty <= 4)) {
      return {
        kind: 'bid',
        qty: nextQty,
        face: bestRaiseFace,
        quip: `老橡木推了推铜杯：「再加一码——我叫 ${nextQty} 个 ${bestRaiseFace} 点！有种就开我！」`
      };
    }
  }

  return {
    kind: 'challenge',
    quip: `老橡木哈哈一笑，掀开半边杯檐：「这把吹得太满啦，咱们开盅见真章！」`
  };
}

function DieFaceSvg({ value, highlight, wild }: { value: number; highlight?: boolean; wild?: boolean }) {
  const pips: Record<number, Array<[number, number]>> = {
    1: [[20, 20]],
    2: [[11, 11], [29, 29]],
    3: [[11, 11], [20, 20], [29, 29]],
    4: [[11, 11], [29, 11], [11, 29], [29, 29]],
    5: [[11, 11], [29, 11], [20, 20], [11, 29], [29, 29]],
    6: [[11, 10], [29, 10], [11, 20], [29, 20], [11, 30], [29, 30]]
  };
  return (
    <svg viewBox="0 0 40 40" className="w-10 h-10 sm:w-11 sm:h-11 drop-shadow">
      <rect
        x="2"
        y="2"
        width="36"
        height="36"
        rx="8"
        fill={highlight ? '#2d2010' : '#1b140d'}
        stroke={wild ? '#52d681' : highlight ? '#f5c25b' : '#6e5338'}
        strokeWidth={highlight || wild ? '2.2' : '1.5'}
      />
      {(pips[value] ?? pips[1]).map(([cx, cy], idx) => (
        <circle
          key={idx}
          cx={cx}
          cy={cy}
          r={value === 1 ? 4.4 : 3.1}
          fill={value === 1 ? '#f59e0b' : highlight ? '#fef3c7' : '#e5d4bb'}
        />
      ))}
    </svg>
  );
}

// ============================================================================
// Game 6 Data: Concentric Brass Cipher Wheel (Campaign-Themed Secret Mottos)
// ============================================================================
const OUTER_RUNES = ['☉', '☽', '☿', '♀', '♂', '♃', '♄', '✧', '❖', '⌘', '⚷', '☥'] as const;
const ROMAN_RING = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'] as const;

interface CipherMotto {
  id: string;
  theme: SceneArtTheme | 'universal';
  tag: string;
  secret: string;
  loreHint: string;
  actionDraft: (loc: string) => string;
}

const CIPHER_MOTTOS: CipherMotto[] = [
  {
    id: 'cipher_campus',
    theme: 'campus',
    tag: '子夜四〇四 · 声学暗铭',
    secret: '三一七反相止回声',
    loreHint: '实验楼暖气管敲三下会传回老周留下的摩斯暗语与相位笔记。',
    actionDraft: (loc) => `我借着密文转轮破译出的「三一七反相止回声」，在「${loc}」轻敲三下暖气管并留意墙体回声与黑板反常细节！`
  },
  {
    id: 'cipher_celadon',
    theme: 'celadon_town',
    tag: '青瓷雨夜 · 典当暗账',
    secret: '七三九算盘镇青瓷',
    loreHint: '永安典紫檀柜暗格与清零算盘的拨珠口诀相合，藏着旧年戏票存根。',
    actionDraft: (loc) => `我按密文转轮译出的「七三九算盘镇青瓷」，在「${loc}」细查柜台算盘、木匣夹层与青瓷釉面落款。`
  },
  {
    id: 'cipher_orpheus',
    theme: 'orpheus',
    tag: '俄耳甫斯号 · 闰秒密电',
    secret: '双轨折叠破零秒',
    loreHint: '倒放怀表滴答或核对零号打孔卡，能察觉主系统之外的静默通道。',
    actionDraft: (loc) => `我对照密文转轮破译出的「双轨折叠破零秒」，在「${loc}」检查怀表指针与打孔卡暗纹，寻找跨越零秒的破绽。`
  },
  {
    id: 'cipher_tutorial',
    theme: 'tutorial',
    tag: '星铜怀表 · 匠师刻铭',
    secret: '逆转发条现星图',
    loreHint: '老钟表匠陈伯习惯在表盖内侧留星图刻痕，逆转半扣便能触动暗簧。',
    actionDraft: (loc) => `我依照密文转轮解出的「逆转发条现星图」，在「${loc}」轻按表盖内侧与抽屉暗扣寻找微雕记号。`
  },
  {
    id: 'cipher_manor',
    theme: 'manor',
    tag: '布莱克伍德 · 庄园私密',
    secret: '炉灰锡兰听旧乐',
    loreHint: '壁炉余烬、锡兰红茶香与肖像画旁的黄铜八音盒，暗藏夫人未竟遗言。',
    actionDraft: (loc) => `我带着密文转轮译出的「炉灰锡兰听旧乐」，在「${loc}」检查壁炉灰烬、茶具残留与肖像画后的暗格八音盒。`
  },
  {
    id: 'cipher_ruins',
    theme: 'dnd_ruins',
    tag: '灰岩哨站 · 矮人酒铭',
    secret: '太阳石酒唤锤印',
    loreHint: '向矮人博林提起失落的太阳石麦酒，或许能得知矿工留下的粉笔暗记。',
    actionDraft: (loc) => `我顺着密文转轮译出的「太阳石酒唤锤印」，在「${loc}」搜寻石壁上的先祖锤印与粉笔暗记，并试探打听太阳石麦酒的传闻。`
  },
  {
    id: 'cipher_train',
    theme: 'train',
    tag: '雾港特快 · 蒸汽密语',
    secret: '十九赫兹连双界',
    loreHint: '餐车红茶与铜铃三响的间隙里，蒸汽汽笛正发出低频异常共振。',
    actionDraft: (loc) => `我结合密文转轮解出的「十九赫兹连双界」，在「${loc}」聆听车厢低频震颤与铜铃回响，排查异常隔间。`
  },
  {
    id: 'cipher_academy',
    theme: 'dnd_academy',
    tag: '星坠学院 · 秘法藏书',
    secret: '银杏书签引星露',
    loreHint: '园丁魔像钟爱夹着发光银杏叶的旧书签，或许会为你指明禁书暗门。',
    actionDraft: (loc) => `我循着密文转轮破译的「银杏书签引星露」，在「${loc}」留意书架间的银杏书签、发条鸟与微光星露痕迹。`
  },
  {
    id: 'cipher_lighthouse',
    theme: 'lighthouse',
    tag: '雾灯守望塔 · 海潮暗码',
    secret: '潮退海盐藏诗笺',
    loreHint: '海蚀洞退潮后的漂流瓶与老船夫烟斗旁，留着 1919 年的潮汐线索。',
    actionDraft: (loc) => `我依据密文转轮解出的「潮退海盐藏诗笺」，在「${loc}」排查海盐结晶、漂流瓶与旧日志中的潮汐暗记。`
  },
  {
    id: 'cipher_acorn',
    theme: 'acorn_bell',
    tag: '微光鼠堡 · 林间密语',
    secret: '肉桂饼干安猫头鹰',
    loreHint: '献上温热的肉桂饼干或松果蜜，连脾气古怪的猫头鹰领主也会打盹休战。',
    actionDraft: (loc) => `我记住密文转轮译出的「肉桂饼干安猫头鹰」，在「${loc}」翻看行囊里的肉桂饼干与松果蜜，准备用巧妙礼节化解危机！`
  },
  {
    id: 'cipher_sky',
    theme: 'sky_ark',
    tag: '云海方舟 · 飞艇暗令',
    secret: '向七号敬礼启船歌',
    loreHint: '按旧发条礼节向守望偶七号敬礼，能唤醒尘封的高空八音盒航标。',
    actionDraft: (loc) => `我照着密文转轮解出的「向七号敬礼启船歌」，在「${loc}」郑重行了一记发条礼节并查看船舵与八音盒机括。`
  },
  {
    id: 'cipher_universal_scroll',
    theme: 'universal',
    tag: '编年史酒馆 · 跨界秘闻',
    secret: '零号羊皮卷藏暗格',
    loreHint: '敲三下橡木桌底暗格，或向琥珀眼黑猫问安，也许会触发跨世界彩蛋！',
    actionDraft: (loc) => `我在「${loc}」轻敲三下身旁木桌并留意暗格与黑猫踪迹，暗中寻访传说中的「零号羊皮卷」线索。`
  }
];

function buildCipherSequence(theme: SceneArtTheme): CipherMotto[] {
  const matched = CIPHER_MOTTOS.filter((m) => m.theme === theme);
  const universal = CIPHER_MOTTOS.filter((m) => m.theme === 'universal');
  const others = CIPHER_MOTTOS.filter((m) => m.theme !== theme && m.theme !== 'universal');
  return [...matched, ...universal, ...others];
}

function randomLockTarget(): { center: number; width: number } {
  return { center: Math.round(45 + Math.random() * 270), width: 34 };
}

function angleDiff(a: number, b: number): number {
  return Math.abs(((a - b + 540) % 360) - 180);
}

function buildWavePath(freq: number, amp: number, phase: number, width = 320, height = 108): string {
  const pts: string[] = [];
  const mid = height / 2;
  for (let x = 0; x <= width; x += 4) {
    const t = (x / width) * Math.PI * 2;
    const y = mid + Math.sin(t * freq + phase) * amp;
    pts.push(`${x === 0 ? 'M' : 'L'}${x},${y.toFixed(1)}`);
  }
  return pts.join(' ');
}

function randomCipherTarget(): number {
  return 2 + Math.floor(Math.random() * 9); // 2..10 so initial 0 is never solved
}

export function TabletopMiniGameModal({
  open,
  onClose,
  onUseActionDraft
}: {
  open: boolean;
  onClose: () => void;
  onUseActionDraft?: (draft: string, sendNow: boolean) => void;
}) {
  const { campaignState } = useAppStore();
  const dialogRef = useDialogFocus(open);
  const location = campaignState?.projectedState.scene.location || '当前场景';
  const campaignName = campaignState?.campaign.name || '';
  const rulesetPackId = campaignState?.campaign.rulesetPackId || '';
  const artTheme = useMemo(
    () => detectSceneArtTheme(campaignName, location, rulesetPackId),
    [campaignName, location, rulesetPackId]
  );

  const [tab, setTab] = useState<MiniGameTab>('lockpick');

  // --- Mini-game 1: Brass Lockpick Dial ---
  const [pinIndex, setPinIndex] = useState(0); // 0..3 (3 = unlocked)
  const [needleAngle, setNeedleAngle] = useState(0);
  const [targetArc, setTargetArc] = useState(() => randomLockTarget());
  const [lockNotice, setLockNotice] = useState('指针扫过金色凹槽时按下空格或点击「拨动弹子」');
  const [lockMisses, setLockMisses] = useState(0);
  const [lockSolvedCount, setLockSolvedCount] = useState(0);
  const needleRef = useRef(0);
  const dirRef = useRef(1);

  useEffect(() => {
    if (!open || tab !== 'lockpick' || pinIndex >= 3) return;
    let raf = 0;
    let last = performance.now();
    const speed = 128 + pinIndex * 42;
    const step = (now: number) => {
      if (document.hidden) {
        last = now;
        raf = requestAnimationFrame(step);
        return;
      }
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      needleRef.current = (needleRef.current + dirRef.current * speed * dt + 360) % 360;
      setNeedleAngle(needleRef.current);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [open, tab, pinIndex]);

  const strikePin = useCallback(() => {
    if (pinIndex >= 3) return;
    const diff = angleDiff(needleRef.current, targetArc.center);
    if (diff <= targetArc.width / 2 + 4) {
      const next = pinIndex + 1;
      setPinIndex(next);
      dirRef.current *= -1;
      if (next >= 3) {
        playHarmonicLockSfx();
        triggerStageDiscoveryBloom();
        triggerHaptic([18, 40, 26]);
        setLockSolvedCount((c) => c + 1);
        setLockNotice('咔哒！三道黄铜弹子全数落位，手感火候恰到好处！');
      } else {
        playBrassClickSfx();
        triggerHaptic(14);
        setTargetArc({ center: Math.round(35 + Math.random() * 290), width: Math.max(24, 34 - next * 4) });
        setLockNotice(`第 ${next} 道弹子咬合成功！继续锁定第 ${next + 1} 道……`);
      }
    } else {
      playUiSoftTapSfx();
      triggerHaptic([10, 25, 10]);
      setLockMisses((m) => m + 1);
      setLockNotice('稍微偏了一点，稳住呼吸再听准金属轻响。');
    }
  }, [pinIndex, targetArc]);

  const resetLock = () => {
    playBrassClickSfx();
    setPinIndex(0);
    setLockMisses(0);
    setTargetArc(randomLockTarget());
    setLockNotice('指针扫过金色凹槽时按下空格或点击「拨动弹子」');
  };

  useEffect(() => {
    if (!open || tab !== 'lockpick') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        strikePin();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, tab, strikePin]);

  // --- Mini-game 2: 19Hz / Astrolabe Harmonic Tuner ---
  const [targetSignal, setTargetSignal] = useState(() => ({
    freq: 2.2 + Math.round(Math.random() * 14) * 0.2,
    amp: 24 + Math.round(Math.random() * 18),
    phase: Number((Math.random() * 4.2).toFixed(1))
  }));
  const [userFreq, setUserFreq] = useState(2.0);
  const [userAmp, setUserAmp] = useState(28);
  const [userPhase, setUserPhase] = useState(1.0);
  const [tunerLockedPlayed, setTunerLockedPlayed] = useState(false);

  const syncPercent = useMemo(() => {
    const fErr = Math.abs(userFreq - targetSignal.freq) / 3.5;
    const aErr = Math.abs(userAmp - targetSignal.amp) / 28;
    const pRaw = Math.abs(userPhase - targetSignal.phase) % (Math.PI * 2);
    const pErr = Math.min(pRaw, Math.PI * 2 - pRaw) / Math.PI;
    return Math.max(0, Math.min(100, Math.round((1 - (fErr * 0.45 + aErr * 0.28 + pErr * 0.27)) * 100)));
  }, [userFreq, userAmp, userPhase, targetSignal]);

  const isTunerLocked = syncPercent >= 92;
  useEffect(() => {
    if (isTunerLocked && !tunerLockedPlayed) {
      setTunerLockedPlayed(true);
      playHarmonicLockSfx();
      triggerStageDiscoveryBloom();
      triggerHaptic([16, 36, 22]);
    } else if (!isTunerLocked && tunerLockedPlayed) {
      setTunerLockedPlayed(false);
    }
  }, [isTunerLocked, tunerLockedPlayed]);

  const resetTuner = () => {
    playBrassClickSfx();
    setTargetSignal({
      freq: Number((1.6 + Math.round(Math.random() * 16) * 0.2).toFixed(1)),
      amp: 20 + Math.round(Math.random() * 20),
      phase: Number((Math.random() * 5.2).toFixed(1))
    });
    setTunerLockedPlayed(false);
  };

  // --- Mini-game 3: 3D Brass Fate Tarot (12 Rich Cards + Gold Foil Shimmer) ---
  const drawThreeCards = useCallback(() => {
    const pool = [...TAROT_DECK].sort(() => Math.random() - 0.5).slice(0, 3);
    return pool.map((card) => ({ card, reversed: Math.random() < 0.36, flipped: false }));
  }, []);

  const [tarotSpread, setTarotSpread] = useState(() => drawThreeCards());
  const [selectedTarotIdx, setSelectedTarotIdx] = useState<number | null>(null);

  const flipTarot = (idx: number) => {
    playDestinyCardSfx();
    triggerHaptic(16);
    setTarotSpread((prev) => prev.map((slot, i) => (i === idx ? { ...slot, flipped: true } : slot)));
    setSelectedTarotIdx(idx);
  };

  const redrawTarot = () => {
    playBrassClickSfx();
    setTarotSpread(drawThreeCards());
    setSelectedTarotIdx(null);
  };

  // --- Mini-game 4: Arcane Rune Circuit (3x3 Rotating Conduit Puzzle) ---
  const [circuitTplIdx, setCircuitTplIdx] = useState(0);
  const [circuitTiles, setCircuitTiles] = useState<CircuitTile[]>(() => createScrambledCircuit(0));
  const [circuitMoves, setCircuitMoves] = useState(0);
  const [circuitWins, setCircuitWins] = useState(0);
  const circuitVictoryPlayedRef = useRef(false);

  const circuitEval = useMemo(() => evaluateRuneCircuit(circuitTiles), [circuitTiles]);

  useEffect(() => {
    if (circuitEval.solved && !circuitVictoryPlayedRef.current) {
      circuitVictoryPlayedRef.current = true;
      setCircuitWins((w) => w + 1);
      playRuneSnapSfx(true);
      playHarmonicLockSfx();
      triggerStageDiscoveryBloom();
    } else if (!circuitEval.solved) {
      circuitVictoryPlayedRef.current = false;
    }
  }, [circuitEval.solved]);

  const rotateCircuitTile = (idx: number) => {
    if (circuitEval.solved) return;
    setCircuitTiles((prev) => {
      const next = prev.map((t, i) => (i === idx ? { ...t, turns: t.turns + 1 } : t));
      const evalNext = evaluateRuneCircuit(next);
      playRuneSnapSfx(evalNext.energized[idx] && !evalNext.solved);
      return next;
    });
    setCircuitMoves((m) => m + 1);
  };

  const nextCircuitPuzzle = () => {
    playBrassClickSfx();
    const nextIdx = (circuitTplIdx + 1) % CIRCUIT_TEMPLATES.length;
    setCircuitTplIdx(nextIdx);
    setCircuitTiles(createScrambledCircuit(nextIdx));
    setCircuitMoves(0);
    circuitVictoryPlayedRef.current = false;
  };

  // --- Mini-game 5: Tavern Liar's Dice (3d6 vs 3d6, Wild 1s) ---
  const [liarPhase, setLiarPhase] = useState<'idle' | 'shaking' | 'player_turn' | 'keeper_thinking' | 'showdown'>('idle');
  const [playerDice, setPlayerDice] = useState<[number, number, number]>([2, 4, 6]);
  const [keeperDice, setKeeperDice] = useState<[number, number, number]>([1, 3, 5]);
  const [currentBid, setCurrentBid] = useState<LiarBid | null>(null);
  const [draftQty, setDraftQty] = useState(2);
  const [draftFace, setDraftFace] = useState(3);
  const [keeperQuip, setKeeperQuip] = useState('老橡木擦拭着黄铜骰盅：「来一局吹牛骰？双方各摇 3 颗，1 点作百搭！」');
  const [showdownInfo, setShowdownInfo] = useState<{
    winner: 'player' | 'keeper';
    actual: number;
    bid: LiarBid;
    detail: string;
  } | null>(null);
  const [liarStreak, setLiarStreak] = useState(0);
  const [liarBestStreak, setLiarBestStreak] = useState(() => {
    const saved = Number(safeLocalGet(LIARS_BEST_STREAK_KEY) || '0');
    return Number.isFinite(saved) && saved > 0 ? saved : 0;
  });
  const liarTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (liarTimerRef.current !== null) window.clearTimeout(liarTimerRef.current);
    };
  }, []);

  const startLiarRound = () => {
    if (liarTimerRef.current !== null) window.clearTimeout(liarTimerRef.current);
    playCupShakeSfx();
    setLiarPhase('shaking');
    setCurrentBid(null);
    setShowdownInfo(null);
    setKeeperQuip('咔啦咔啦……双方用力摇动黄铜骰盅，扣在橡木桌面上！');
    liarTimerRef.current = window.setTimeout(() => {
      const pDice = roll3d6();
      const kDice = roll3d6();
      setPlayerDice(pDice);
      setKeeperDice(kDice);
      // Pre-select a smart opening draft based on player's own highest non-1 die
      const nonWild = pDice.find((d) => d !== 1) ?? 4;
      setDraftQty(2);
      setDraftFace(nonWild);
      setLiarPhase('player_turn');
      setKeeperQuip('老橡木按住铜盅轻笑：「轮到你先叫价——报出桌上总计至少有几颗几点！」');
    }, 420);
  };

  const resolveLiarShowdown = (caller: 'player' | 'keeper', bid: LiarBid, quip?: string) => {
    const allDice = [...playerDice, ...keeperDice];
    const actual = countWildMatches(allDice, bid.face);
    const bidSucceeded = actual >= bid.qty;
    const winner: 'player' | 'keeper' = bidSucceeded ? bid.by : caller;
    const wildNote = bid.face === 1 ? '（直接叫 1 点不享百搭）' : '（含 1 点百搭）';
    const detail = `开盅核验：全场共有 ${actual} 颗匹配「${bid.face} 点」${wildNote}，${
      bidSucceeded ? `达到 ${bid.qty} 颗，叫价方胜！` : `不足 ${bid.qty} 颗，质疑成功！`
    }`;

    setShowdownInfo({ winner, actual, bid, detail });
    setLiarPhase('showdown');
    if (winner === 'player') {
      const nextStreak = liarStreak + 1;
      setLiarStreak(nextStreak);
      if (nextStreak > liarBestStreak) {
        setLiarBestStreak(nextStreak);
        safeLocalSet(LIARS_BEST_STREAK_KEY, String(nextStreak));
      }
      if (nextStreak >= 2) {
        playEasterEggFanfareSfx();
        triggerStageDiscoveryBloom();
      } else {
        playHarmonicLockSfx();
      }
      setKeeperQuip(
        quip ??
          (nextStreak >= 2
            ? `老橡木大笑着给你添满麦酒：「连赢 ${nextStreak} 局！今晚酒馆里的暗话你随便打听！」`
            : '老橡木摇头服输：「好眼光！这杯算我的，再摇一盅？」')
      );
    } else {
      setLiarStreak(0);
      playUiSoftTapSfx();
      setKeeperQuip(quip ?? '老橡木得意地收起铜杯：「姜还是老的辣！不服就再摇一局！」');
    }
  };

  const submitPlayerBid = () => {
    if (liarPhase !== 'player_turn') return;
    if (!isBidHigher(draftQty, draftFace, currentBid)) return;
    playBrassClickSfx();
    const bid: LiarBid = { qty: draftQty, face: draftFace, by: 'player' };
    setCurrentBid(bid);
    setLiarPhase('keeper_thinking');
    setKeeperQuip('老橡木摩挲着下巴，盯着你的眼神琢磨虚实……');

    if (liarTimerRef.current !== null) window.clearTimeout(liarTimerRef.current);
    liarTimerRef.current = window.setTimeout(() => {
      const move = decideKeeperMove(keeperDice, bid);
      if (move.kind === 'challenge') {
        resolveLiarShowdown('keeper', bid, move.quip);
      } else {
        playBrassClickSfx();
        const kBid: LiarBid = { qty: move.qty, face: move.face, by: 'keeper' };
        setCurrentBid(kBid);
        const minNext = nextMinimumBid(kBid);
        if (minNext) {
          setDraftQty(minNext.qty);
          setDraftFace(minNext.face);
        }
        setKeeperQuip(move.quip);
        setLiarPhase('player_turn');
      }
    }, 460);
  };

  const playerCallChallenge = () => {
    if (liarPhase !== 'player_turn' || !currentBid || currentBid.by !== 'keeper') return;
    playCupShakeSfx();
    resolveLiarShowdown('player', currentBid);
  };

  // --- Mini-game 6: Concentric Brass Cipher Wheel ---
  const cipherDeck = useMemo(() => buildCipherSequence(artTheme), [artTheme]);
  const [cipherIdx, setCipherIdx] = useState(0);
  const [cipherVisualStep, setCipherVisualStep] = useState(0);
  const [cipherTarget, setCipherTarget] = useState(() => randomCipherTarget());
  const cipherCelebratedRef = useRef(false);

  const activeCipher = cipherDeck[cipherIdx % cipherDeck.length];
  const cipherOffset = ((cipherVisualStep % 12) + 12) % 12;
  const cipherDist = Math.min(Math.abs(cipherOffset - cipherTarget), 12 - Math.abs(cipherOffset - cipherTarget));
  const isCipherSolved = cipherDist === 0;

  useEffect(() => {
    setCipherIdx(0);
    setCipherVisualStep(0);
    setCipherTarget(randomCipherTarget());
    cipherCelebratedRef.current = false;
  }, [artTheme]);

  useEffect(() => {
    if (isCipherSolved && !cipherCelebratedRef.current) {
      cipherCelebratedRef.current = true;
      playEasterEggFanfareSfx();
      triggerStageDiscoveryBloom();
    } else if (!isCipherSolved) {
      cipherCelebratedRef.current = false;
    }
  }, [isCipherSolved]);

  const stepCipherWheel = (delta: number) => {
    const nextVisual = cipherVisualStep + delta;
    const nextOff = ((nextVisual % 12) + 12) % 12;
    const nextDist = Math.min(Math.abs(nextOff - cipherTarget), 12 - Math.abs(nextOff - cipherTarget));
    setCipherVisualStep(nextVisual);
    playCipherTickSfx(nextDist === 0 || nextDist === 1);
  };

  const nextCipherPuzzle = () => {
    playBrassClickSfx();
    setCipherIdx((i) => (i + 1) % cipherDeck.length);
    setCipherVisualStep(0);
    setCipherTarget(randomCipherTarget());
    cipherCelebratedRef.current = false;
  };

  const decodedDisplayChars = useMemo(() => {
    const chars = Array.from(activeCipher.secret);
    return chars.map((ch, idx) => {
      if (cipherDist === 0) return { text: ch, clear: true };
      if (cipherDist === 1 && idx % 2 === 0) return { text: ch, clear: true };
      if (cipherDist === 2 && idx % 4 === 0) return { text: ch, clear: true };
      const rune = OUTER_RUNES[(idx * 3 + cipherOffset + cipherTarget) % OUTER_RUNES.length];
      return { text: rune, clear: false };
    });
  }, [activeCipher.secret, cipherDist, cipherOffset, cipherTarget]);

  if (!open) return null;

  const activeTarot = selectedTarotIdx !== null ? tarotSpread[selectedTarotIdx] : null;
  const arcStartRad = ((targetArc.center - targetArc.width / 2 - 90) * Math.PI) / 180;
  const arcEndRad = ((targetArc.center + targetArc.width / 2 - 90) * Math.PI) / 180;
  const r = 74;
  const arcX1 = 100 + Math.cos(arcStartRad) * r;
  const arcY1 = 100 + Math.sin(arcStartRad) * r;
  const arcX2 = 100 + Math.cos(arcEndRad) * r;
  const arcY2 = 100 + Math.sin(arcEndRad) * r;
  const needleRad = ((needleAngle - 90) * Math.PI) / 180;
  const nx = 100 + Math.cos(needleRad) * 82;
  const ny = 100 + Math.sin(needleRad) * 82;

  const lockDraft =
    pinIndex >= 3
      ? `在「${location}」我顺着手感轻巧拨动锁芯暗扣，试图无声解开眼前的锁具或暗格。`
      : `在「${location}」我仔细试探锁芯与暗缝结构，准备尝试撬锁或拆解机关。`;
  const tunerDraft = isTunerLocked
    ? `我将仪器频率与相位精准校准至 ${Math.round(targetSignal.freq * 95)}Hz 共振档位，借着读数变化排查「${location}」隐藏的异常信号！`
    : `我在「${location}」调试随身仪器与监听频率，试图捕捉空气中微弱的异常回响。`;
  const circuitDraft = `我在「${location}」理顺了现场符文回路与机括的能量流向，随着金色导能阵贯通，试图唤醒暗藏的封印或密门！`;
  const liarsDraft =
    liarStreak > 0
      ? `我在「${location}」稳住神色，借着方才在酒馆吹牛骰盅连胜 ${liarStreak} 局的胆魄与读心手感，不动声色地试探眼前人物的底牌与暗话！`
      : `我在「${location}」拿出在酒馆摇骰盅对赌的从容架势，故意抛出一句半真半假的试探套出对手口风。`;

  const canPlayerRaise = liarPhase === 'player_turn' && isBidHigher(draftQty, draftFace, currentBid);
  const activeCircuitTpl = CIRCUIT_TEMPLATES[circuitTplIdx % CIRCUIT_TEMPLATES.length];

  return (
    <div
      className="desk-overlay fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-5"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="桌边小游戏与互动仪式"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-panel)] shadow-2xl overflow-hidden flex flex-col"
      >
        {/* Header */}
        <div className="px-4 sm:px-5 py-3 border-b border-[var(--border)] bg-gradient-to-r from-[var(--accent-soft)] via-[var(--bg-panel)] to-[var(--bg-elevated)] flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[11px] font-semibold text-[var(--accent)] tracking-wider">
              TABLETOP RITUALS · 六大桌边互动小游戏
            </div>
            <h2 className="font-chronicle text-base sm:text-lg font-bold text-[var(--text-main)] truncate">
              桌边小游戏与灵感占卜
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭桌边小游戏"
            className="p-1.5 rounded-lg hover:bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 6 Mode Tabs (Responsive 2x3 on mobile, 3x2 / flex-wrap on desktop, zero overflow) */}
        <div className="px-3.5 sm:px-4 pt-3 pb-1 grid grid-cols-2 sm:grid-cols-3 gap-1.5 text-xs">
          {(
            [
              { id: 'lockpick', label: '黄铜拨针开锁', icon: Lock },
              { id: 'oscilloscope', label: '共振示波调谐', icon: Radio },
              { id: 'tarot', label: '黄铜塔罗占卜', icon: Sparkles },
              { id: 'rune_circuit', label: '秘法符文星阵', icon: Compass },
              { id: 'liars_dice', label: '酒馆吹牛骰盅', icon: Dices },
              { id: 'cipher_wheel', label: '密文转轮破译', icon: KeyRound }
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  playUiSoftTapSfx();
                  setTab(item.id);
                }}
                className={`inline-flex items-center justify-center sm:justify-start gap-1.5 px-2.5 py-1.5 rounded-lg border font-medium cursor-pointer transition-all ${
                  active
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] shadow-[inset_0_1px_0_rgba(255,232,176,0.2)]'
                    : 'border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
          {/* ===================== GAME 1: BRASS LOCKPICK ===================== */}
          {tab === 'lockpick' && (
            <div className="flex flex-col items-center gap-3 text-center">
              <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
                {[0, 1, 2].map((i) => (
                  <span
                    key={i}
                    className={`px-2.5 py-0.5 rounded-full border font-mono ${
                      i < pinIndex
                        ? 'border-[var(--success)] bg-[var(--success)]/15 text-[var(--success)] font-bold'
                        : i === pinIndex
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                          : 'border-[var(--border)] text-[var(--text-muted)]'
                    }`}
                  >
                    弹子 {i + 1} {i < pinIndex ? '✓' : ''}
                  </span>
                ))}
                {lockSolvedCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-amber-400/15 border border-amber-400/40 text-amber-300 font-mono text-[11px]">
                    已开 {lockSolvedCount} 锁
                  </span>
                )}
              </div>

              <svg viewBox="0 0 200 200" className="w-48 h-48 select-none drop-shadow-lg">
                <defs>
                  <radialGradient id="lockDialGrad" cx="50%" cy="42%" r="58%">
                    <stop offset="0%" stopColor="#2c2015" />
                    <stop offset="100%" stopColor="#120c07" />
                  </radialGradient>
                </defs>
                <circle cx="100" cy="100" r="92" fill="none" stroke="var(--accent)" strokeOpacity="0.24" strokeWidth="1.5" strokeDasharray="4 5" />
                <circle cx="100" cy="100" r="88" fill="url(#lockDialGrad)" stroke="var(--border-strong)" strokeWidth="2.5" />
                {Array.from({ length: 12 }, (_, idx) => {
                  const rad = ((idx * 30 - 90) * Math.PI) / 180;
                  return (
                    <line
                      key={idx}
                      x1={100 + Math.cos(rad) * 81}
                      y1={100 + Math.sin(rad) * 81}
                      x2={100 + Math.cos(rad) * 86}
                      y2={100 + Math.sin(rad) * 86}
                      stroke="var(--accent)"
                      strokeOpacity="0.42"
                      strokeWidth="1.4"
                    />
                  );
                })}
                <circle cx="100" cy="100" r="74" fill="none" stroke="var(--border)" strokeWidth="10" />
                <path
                  d={`M ${arcX1} ${arcY1} A ${r} ${r} 0 0 1 ${arcX2} ${arcY2}`}
                  fill="none"
                  stroke={pinIndex >= 3 ? 'var(--success)' : 'var(--accent)'}
                  strokeWidth="12"
                  strokeLinecap="round"
                />
                <circle cx="100" cy="100" r="30" fill="var(--bg-elevated)" stroke="var(--accent)" strokeWidth="1.5" />
                <line x1="100" y1="100" x2={nx} y2={ny} stroke="#fff3d6" strokeWidth="3.2" strokeLinecap="round" />
                <circle cx="100" cy="100" r="7" fill="var(--accent)" />
              </svg>

              <p className="text-xs text-[var(--text-muted)] max-w-md">
                {lockNotice}
                {lockMisses > 0 ? `（已试探 ${lockMisses} 次）` : ''}
              </p>

              <div className="flex flex-wrap items-center justify-center gap-2">
                {pinIndex < 3 ? (
                  <button
                    type="button"
                    onClick={strikePin}
                    className="px-4 py-2 rounded-xl bg-[var(--accent)] text-[var(--accent-fg)] font-semibold text-xs cursor-pointer shadow-md"
                  >
                    拨动弹子（空格）
                  </button>
                ) : (
                  <>
                    {onUseActionDraft && (
                      <button
                        type="button"
                        onClick={() => {
                          onUseActionDraft(lockDraft, true);
                          onClose();
                        }}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--accent)] text-[var(--accent-fg)] font-semibold text-xs cursor-pointer shadow-md"
                      >
                        <Send className="w-3.5 h-3.5" />
                        带着手感发起开锁行动
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={resetLock}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] text-xs cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      再开一把锁
                    </button>
                  </>
                )}
              </div>
            </div>
          )}

          {/* ===================== GAME 2: HARMONIC OSCILLOSCOPE ===================== */}
          {tab === 'oscilloscope' && (
            <div className="space-y-3">
              <div className="rounded-xl border border-[var(--border-strong)] bg-[#100c08] p-3 shadow-inner">
                <div className="flex items-center justify-between text-[11px] mb-2">
                  <span className="text-[var(--text-muted)]">虚线：神秘信号 · 实线：你的校准波</span>
                  <span
                    className={`font-mono font-bold ${
                      isTunerLocked ? 'text-[var(--success)]' : 'text-[var(--accent)]'
                    }`}
                  >
                    同步率 {syncPercent}% {isTunerLocked ? '· 已锁定共振！' : ''}
                  </span>
                </div>
                <svg viewBox="0 0 320 108" className="w-full h-28 rounded-lg bg-[#150f0a] border border-[var(--border)]">
                  {[27, 54, 81].map((y) => (
                    <line key={y} x1="0" y1={y} x2="320" y2={y} stroke="var(--border)" strokeOpacity="0.45" strokeDasharray="3 5" />
                  ))}
                  {[80, 160, 240].map((x) => (
                    <line key={x} x1={x} y1="0" x2={x} y2="108" stroke="var(--border)" strokeOpacity="0.35" strokeDasharray="2 6" />
                  ))}
                  <path
                    d={buildWavePath(targetSignal.freq, targetSignal.amp, targetSignal.phase)}
                    fill="none"
                    stroke="rgba(234, 179, 84, 0.52)"
                    strokeWidth="2"
                    strokeDasharray="5 4"
                  />
                  <path
                    d={buildWavePath(userFreq, userAmp, userPhase)}
                    fill="none"
                    stroke={isTunerLocked ? '#52d681' : '#f8d284'}
                    strokeOpacity="0.28"
                    strokeWidth="6.5"
                  />
                  <path
                    d={buildWavePath(userFreq, userAmp, userPhase)}
                    fill="none"
                    stroke={isTunerLocked ? '#52d681' : '#f8d284'}
                    strokeWidth="2.6"
                  />
                </svg>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                <label className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-2.5 space-y-1">
                  <div className="flex justify-between">
                    <span className="text-[var(--text-muted)]">频率 Freq</span>
                    <span className="font-mono text-[var(--accent)]">{userFreq.toFixed(1)}</span>
                  </div>
                  <input
                    type="range"
                    min="1.4"
                    max="5.2"
                    step="0.1"
                    value={userFreq}
                    onChange={(e) => setUserFreq(Number(e.target.value))}
                    className="w-full accent-[var(--accent)]"
                  />
                </label>
                <label className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-2.5 space-y-1">
                  <div className="flex justify-between">
                    <span className="text-[var(--text-muted)]">振幅 Amp</span>
                    <span className="font-mono text-[var(--accent)]">{userAmp}</span>
                  </div>
                  <input
                    type="range"
                    min="14"
                    max="44"
                    step="1"
                    value={userAmp}
                    onChange={(e) => setUserAmp(Number(e.target.value))}
                    className="w-full accent-[var(--accent)]"
                  />
                </label>
                <label className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-2.5 space-y-1">
                  <div className="flex justify-between">
                    <span className="text-[var(--text-muted)]">相位 Phase</span>
                    <span className="font-mono text-[var(--accent)]">{userPhase.toFixed(1)}</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="6.2"
                    step="0.1"
                    value={userPhase}
                    onChange={(e) => setUserPhase(Number(e.target.value))}
                    className="w-full accent-[var(--accent)]"
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={resetTuner}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] text-xs cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  换一道神秘信号
                </button>
                {onUseActionDraft && (
                  <button
                    type="button"
                    onClick={() => {
                      onUseActionDraft(tunerDraft, false);
                      onClose();
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] font-semibold text-xs cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    填入读数行动草稿
                  </button>
                )}
              </div>
            </div>
          )}

          {/* ===================== GAME 3: 12-CARD FOIL BRASS TAROT ===================== */}
          {tab === 'tarot' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                <span>从 12 张鎏金命运牌中点选翻开，为你下一回合抽取扮演灵感（绝不篡改服务端骰点）。</span>
                <span className="shrink-0 font-mono text-[10px] text-[var(--accent)]">12 ARCANA</span>
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                {tarotSpread.map((slot, idx) => (
                  <button
                    key={slot.card.id}
                    type="button"
                    onClick={() => flipTarot(idx)}
                    className="brass-card-scene h-40 sm:h-44 text-left cursor-pointer group"
                  >
                    <div
                      data-flipped={slot.flipped ? 'true' : 'false'}
                      className="brass-card-inner relative w-full h-full"
                    >
                      <div className="brass-card-face absolute inset-0 rounded-xl border border-[var(--accent)]/65 bg-gradient-to-b from-[#2f2013] via-[#1d130b] to-[#120b07] flex flex-col items-center justify-center p-2 shadow-lg group-hover:border-[var(--accent)] transition-colors">
                        <div className="w-full h-full rounded-lg border border-[var(--accent)]/25 flex flex-col items-center justify-center">
                          <span className="text-[10px] tracking-[0.22em] text-[var(--accent)]/80">FATE</span>
                          <span className="font-chronicle text-2xl text-[var(--accent)] my-1">✦</span>
                          <span className="text-[11px] text-[var(--text-muted)]">点击翻牌</span>
                        </div>
                      </div>
                      <div
                        className="brass-card-face brass-card-back absolute inset-0 rounded-xl border border-[var(--accent)] bg-gradient-to-b from-[var(--accent-soft)] via-[var(--bg-elevated)] to-[var(--bg-panel)] p-2.5 flex flex-col justify-between shadow-lg overflow-hidden"
                        style={{
                          backgroundImage:
                            'linear-gradient(128deg, rgba(255, 243, 204, 0.16) 0%, transparent 32%, rgba(234, 179, 84, 0.18) 54%, transparent 74%, rgba(255, 236, 179, 0.14) 100%)'
                        }}
                      >
                        <div className="flex items-center justify-between text-[10px] text-[var(--accent)] font-mono">
                          <span>{slot.card.numeral}</span>
                          <span>{slot.reversed ? '逆位' : '正位'}</span>
                        </div>
                        <div className="text-center space-y-0.5">
                          <div className="text-base leading-none text-[var(--accent)]" aria-hidden="true">
                            {slot.card.emblem}
                          </div>
                          <div className="font-chronicle text-xs sm:text-sm font-bold text-[var(--text-main)]">
                            {slot.card.title}
                          </div>
                        </div>
                        <div className="text-[10px] text-[var(--text-muted)] line-clamp-3 leading-snug">
                          {slot.reversed ? slot.card.reversed : slot.card.upright}
                        </div>
                      </div>
                    </div>
                  </button>
                ))}
              </div>

              {activeTarot && (
                <div className="rounded-xl border border-[var(--accent)]/50 bg-[var(--accent-soft)]/50 p-3 text-xs space-y-2">
                  <div className="font-semibold text-[var(--accent)]">
                    {activeTarot.card.emblem} 「{activeTarot.card.numeral} · {activeTarot.card.title}」·{' '}
                    {activeTarot.reversed ? '逆位警示' : '正位启示'}
                  </div>
                  <p className="text-[var(--text-main)] leading-relaxed">
                    {activeTarot.reversed ? activeTarot.card.reversed : activeTarot.card.upright}
                  </p>
                  {onUseActionDraft && (
                    <button
                      type="button"
                      onClick={() => {
                        onUseActionDraft(activeTarot.card.actionDraft(location), false);
                        onClose();
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] font-semibold text-xs cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      把此启示填入行动输入框
                    </button>
                  )}
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={redrawTarot}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] text-xs cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  重新洗牌
                </button>
              </div>
            </div>
          )}

          {/* ===================== GAME 4: ARCANE RUNE CIRCUIT (3x3) ===================== */}
          {tab === 'rune_circuit' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <span className="font-semibold text-[var(--accent)]">✦ {activeCircuitTpl.name}</span>
                  <span className="text-[var(--text-muted)] ml-1.5">· {activeCircuitTpl.subtitle}</span>
                </div>
                <div className="flex items-center gap-2 font-mono text-[11px]">
                  <span className="text-[var(--text-muted)]">旋转 {circuitMoves} 次</span>
                  {circuitWins > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-amber-400/15 border border-amber-400/40 text-amber-300">
                      已贯通 {circuitWins} 阵
                    </span>
                  )}
                </div>
              </div>

              <p className="text-xs text-[var(--text-muted)]">
                点击任意黄铜符文砖顺时针旋转 90°，将金色秘法流从左上「源星 ✦」一路引至右下「封印星核 ◈」。
              </p>

              {/* 3x3 Rotating Brass Conduit Grid with Source & Seal Nodes */}
              <div className="flex items-center justify-center gap-2 sm:gap-3 py-1">
                <div className="flex flex-col items-center self-start mt-5 sm:mt-6 shrink-0">
                  <div className="w-9 h-9 rounded-full border border-amber-300/80 bg-amber-400/20 text-amber-200 flex items-center justify-center shadow-[0_0_14px_rgba(245,194,107,0.45)] text-sm font-bold">
                    ✦
                  </div>
                  <span className="text-[10px] text-amber-300 mt-1">源星</span>
                </div>

                <div
                  className={`grid grid-cols-3 gap-1.5 p-2 rounded-2xl border transition-all ${
                    circuitEval.solved
                      ? 'border-[var(--success)] bg-emerald-950/25 shadow-[0_0_24px_rgba(82,214,129,0.24)]'
                      : 'border-[var(--border-strong)] bg-[#130d08]'
                  }`}
                >
                  {circuitTiles.map((tile, idx) => {
                    const powered = circuitEval.energized[idx];
                    const strokeColor = circuitEval.solved
                      ? '#52d681'
                      : powered
                        ? '#f8d284'
                        : '#786049';
                    return (
                      <button
                        key={idx}
                        type="button"
                        data-rune-tile={idx}
                        aria-label={`符文星砖 ${idx + 1}${powered ? '（已充能）' : ''}`}
                        onClick={() => rotateCircuitTile(idx)}
                        className={`w-16 h-16 sm:w-20 sm:h-20 rounded-xl border relative overflow-hidden cursor-pointer transition-colors ${
                          circuitEval.solved
                            ? 'border-[var(--success)]/70 bg-emerald-950/35'
                            : powered
                              ? 'border-amber-300/75 bg-amber-950/35 shadow-[inset_0_0_14px_rgba(245,194,107,0.22)]'
                              : 'border-[var(--border)] bg-[#1b140e] hover:border-[var(--accent)]/60'
                        }`}
                      >
                        <svg
                          viewBox="0 0 64 64"
                          className="w-full h-full transition-transform duration-200 ease-out"
                          style={{ transform: `rotate(${tile.turns * 90}deg)` }}
                        >
                          <circle cx="32" cy="32" r="24" fill="none" stroke="rgba(234,179,84,0.12)" strokeWidth="1" strokeDasharray="3 4" />
                          {tile.shape === 'straight' && (
                            <>
                              {powered && <line x1="0" y1="32" x2="64" y2="32" stroke={strokeColor} strokeOpacity="0.28" strokeWidth="14" />}
                              <line x1="0" y1="32" x2="64" y2="32" stroke={strokeColor} strokeWidth="6.5" strokeLinecap="round" />
                            </>
                          )}
                          {tile.shape === 'corner' && (
                            <>
                              {powered && (
                                <path d="M 32 0 Q 32 32 64 32" fill="none" stroke={strokeColor} strokeOpacity="0.28" strokeWidth="14" />
                              )}
                              <path d="M 32 0 Q 32 32 64 32" fill="none" stroke={strokeColor} strokeWidth="6.5" strokeLinecap="round" />
                            </>
                          )}
                          {tile.shape === 'tee' && (
                            <>
                              {powered && (
                                <path d="M 0 32 L 64 32 M 32 32 L 32 0" fill="none" stroke={strokeColor} strokeOpacity="0.28" strokeWidth="14" />
                              )}
                              <path d="M 0 32 L 64 32 M 32 32 L 32 0" fill="none" stroke={strokeColor} strokeWidth="6.5" strokeLinecap="round" />
                            </>
                          )}
                          {tile.shape === 'cross' && (
                            <>
                              {powered && (
                                <path d="M 0 32 L 64 32 M 32 0 L 32 64" fill="none" stroke={strokeColor} strokeOpacity="0.28" strokeWidth="14" />
                              )}
                              <path d="M 0 32 L 64 32 M 32 0 L 32 64" fill="none" stroke={strokeColor} strokeWidth="6.5" strokeLinecap="round" />
                            </>
                          )}
                          <circle cx="32" cy="32" r="5" fill={powered ? '#fff7d6' : '#3a2b1f'} stroke={strokeColor} strokeWidth="2" />
                        </svg>
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-col items-center self-end mb-5 sm:mb-6 shrink-0">
                  <div
                    className={`w-9 h-9 rounded-full border flex items-center justify-center text-sm font-bold transition-all ${
                      circuitEval.solved
                        ? 'border-[var(--success)] bg-[var(--success)]/25 text-[var(--success)] shadow-[0_0_18px_rgba(82,214,129,0.65)] scale-105'
                        : 'border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-muted)]'
                    }`}
                  >
                    ◈
                  </div>
                  <span className={`text-[10px] mt-1 ${circuitEval.solved ? 'text-[var(--success)] font-bold' : 'text-[var(--text-muted)]'}`}>
                    星核
                  </span>
                </div>
              </div>

              {circuitEval.solved && (
                <div className="rounded-xl border border-[var(--success)]/50 bg-[var(--success)]/10 p-3 text-xs space-y-2">
                  <div className="font-semibold text-[var(--success)]">
                    ✦ 符文星阵全线贯通！（共用 {circuitMoves} 步）金色奥能涌入封印星核！
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {onUseActionDraft && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            onUseActionDraft(circuitDraft, false);
                            onClose();
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] font-semibold text-xs cursor-pointer"
                        >
                          <Send className="w-3.5 h-3.5" />
                          填入符文回路草稿
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onUseActionDraft(circuitDraft, true);
                            onClose();
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-semibold text-xs cursor-pointer"
                        >
                          直接携阵势行动
                        </button>
                      </>
                    )}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-[var(--text-muted)]">
                  已充能节点：{circuitEval.energized.filter(Boolean).length} / 9
                </span>
                <button
                  type="button"
                  onClick={nextCircuitPuzzle}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] text-xs cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  换一座星阵
                </button>
              </div>
            </div>
          )}

          {/* ===================== GAME 5: TAVERN LIAR'S DICE ===================== */}
          {tab === 'liars_dice' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-[var(--text-muted)]">
                  双方各 3 颗骰（共 6 颗）· <strong className="text-[var(--accent)]">1 点为万能百搭</strong>（直叫 1 点除外）
                </span>
                <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-amber-300">
                  <Trophy className="w-3.5 h-3.5" />
                  连胜 {liarStreak} · 最高 {liarBestStreak}
                </span>
              </div>

              {/* Tavern Keeper Cup Area */}
              <div className="rounded-xl border border-[var(--border-strong)] bg-gradient-to-b from-[#1d140c] to-[#130d08] p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-amber-200">🍺 酒馆老板 · 老橡木</span>
                  {currentBid && (
                    <span className="px-2 py-0.5 rounded-full border border-[var(--accent)]/60 bg-[var(--accent-soft)] text-[var(--accent)] font-mono text-[11px] font-bold">
                      当前叫价：{currentBid.qty} 个 {currentBid.face} 点（{currentBid.by === 'player' ? '你' : '老板'}）
                    </span>
                  )}
                </div>

                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-2">
                    {liarPhase === 'showdown' ? (
                      keeperDice.map((val, idx) => {
                        const targetFace = showdownInfo?.bid.face ?? 0;
                        const isMatch = targetFace > 0 && (val === targetFace || (targetFace !== 1 && val === 1));
                        return (
                          <DieFaceSvg
                            key={idx}
                            value={val}
                            highlight={isMatch}
                            wild={targetFace !== 1 && val === 1}
                          />
                        );
                      })
                    ) : (
                      [0, 1, 2].map((i) => (
                        <div
                          key={i}
                          className={`w-10 h-10 sm:w-11 sm:h-11 rounded-xl border border-amber-400/45 bg-gradient-to-b from-[#332214] to-[#1a1109] flex items-center justify-center font-chronicle text-amber-300/80 shadow-inner ${
                            liarPhase === 'shaking' ? 'dice-stage-shake' : ''
                          }`}
                        >
                          ?
                        </div>
                      ))
                    )}
                  </div>
                  <p className="text-xs text-[var(--text-main)] leading-relaxed flex-1 min-w-[180px]">
                    {keeperQuip}
                  </p>
                </div>
              </div>

              {/* Player Cup Area */}
              <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-[var(--text-main)] mb-1.5">🎲 你的黄铜骰盅</div>
                  <div className="flex items-center gap-2">
                    {liarPhase === 'idle' ? (
                      <span className="text-xs text-[var(--text-muted)]">点击「摇动黄铜骰盅」开始本局博弈</span>
                    ) : (
                      playerDice.map((val, idx) => {
                        const targetFace = showdownInfo?.bid.face ?? 0;
                        const isMatch = targetFace > 0 && (val === targetFace || (targetFace !== 1 && val === 1));
                        return (
                          <div key={idx} className={liarPhase === 'shaking' ? 'dice-stage-shake' : ''}>
                            <DieFaceSvg
                              value={val}
                              highlight={liarPhase === 'showdown' ? isMatch : false}
                              wild={liarPhase === 'showdown' && targetFace !== 1 && val === 1}
                            />
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                {liarPhase === 'idle' || liarPhase === 'showdown' ? (
                  <button
                    type="button"
                    onClick={startLiarRound}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--accent)] text-[var(--accent-fg)] font-semibold text-xs cursor-pointer shadow-md"
                  >
                    <Dices className="w-4 h-4" />
                    {liarPhase === 'showdown' ? '再来一盅' : '摇动黄铜骰盅'}
                  </button>
                ) : null}
              </div>

              {/* Player Bid / Challenge Controls */}
              {liarPhase === 'player_turn' && (
                <div className="rounded-xl border border-[var(--accent)]/40 bg-[var(--bg-input)] p-3 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[var(--text-muted)]">数量</span>
                      <div className="inline-flex items-center gap-1">
                        {[1, 2, 3, 4, 5, 6].map((q) => (
                          <button
                            key={q}
                            type="button"
                            onClick={() => {
                              playUiSoftTapSfx();
                              setDraftQty(q);
                            }}
                            className={`w-7 h-7 rounded-lg border font-mono text-xs font-bold cursor-pointer ${
                              draftQty === q
                                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                                : 'border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--text-muted)]'
                            }`}
                          >
                            {q}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[var(--text-muted)]">点数</span>
                      <div className="inline-flex items-center gap-1">
                        {[1, 2, 3, 4, 5, 6].map((f) => (
                          <button
                            key={f}
                            type="button"
                            onClick={() => {
                              playUiSoftTapSfx();
                              setDraftFace(f);
                            }}
                            className={`w-7 h-7 rounded-lg border font-mono text-xs font-bold cursor-pointer ${
                              draftFace === f
                                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                                : 'border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--text-muted)]'
                            }`}
                          >
                            {f}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      disabled={!canPlayerRaise}
                      onClick={submitPlayerBid}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--accent)] text-[var(--accent-fg)] font-semibold text-xs cursor-pointer shadow-sm"
                    >
                      叫价：{draftQty} 个 {draftFace} 点
                    </button>

                    {currentBid?.by === 'keeper' && (
                      <button
                        type="button"
                        onClick={playerCallChallenge}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-400/70 bg-rose-500/20 text-rose-200 font-semibold text-xs cursor-pointer hover:bg-rose-500/30"
                      >
                        质疑开盅!
                      </button>
                    )}
                  </div>
                </div>
              )}

              {showdownInfo && (
                <div
                  className={`rounded-xl border p-3 text-xs space-y-2 ${
                    showdownInfo.winner === 'player'
                      ? 'border-[var(--success)]/55 bg-[var(--success)]/10'
                      : 'border-rose-400/45 bg-rose-950/20'
                  }`}
                >
                  <div className={`font-semibold ${showdownInfo.winner === 'player' ? 'text-[var(--success)]' : 'text-rose-300'}`}>
                    {showdownInfo.winner === 'player' ? '🏆 你赢下了这局酒馆吹牛骰！' : '🍺 本局老橡木略胜一筹！'}
                  </div>
                  <p className="text-[var(--text-main)]">{showdownInfo.detail}</p>
                  {onUseActionDraft && (
                    <button
                      type="button"
                      onClick={() => {
                        onUseActionDraft(liarsDraft, false);
                        onClose();
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] font-semibold text-xs cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      带着赌桌气势填入行动框
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ===================== GAME 6: CONCENTRIC BRASS CIPHER WHEEL ===================== */}
          {tab === 'cipher_wheel' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[var(--accent)]">✦ {activeCipher.tag}</span>
                <span
                  className={`font-mono text-[11px] font-bold ${
                    isCipherSolved
                      ? 'text-[var(--success)]'
                      : cipherDist === 1
                        ? 'text-amber-300'
                        : cipherDist === 2
                          ? 'text-[var(--accent)]'
                          : 'text-[var(--text-muted)]'
                  }`}
                >
                  {isCipherSolved
                    ? '密匙咬合 · 破译成功！'
                    : cipherDist === 1
                      ? '极近共振 · 仅差 1 格！'
                      : cipherDist === 2
                        ? '黄铜微震 · 接近密匙'
                        : `转轮偏移刻度 ${cipherOffset + 1} / 12`}
                </span>
              </div>

              {/* Encrypted -> Decoded Glyph Strip */}
              <div
                className={`rounded-xl border p-3 text-center transition-all ${
                  isCipherSolved
                    ? 'border-[var(--success)] bg-[var(--success)]/12 shadow-[0_0_20px_rgba(82,214,129,0.2)]'
                    : 'border-[var(--border-strong)] bg-[#140e09]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
                  {decodedDisplayChars.map((item, i) => (
                    <span
                      key={i}
                      className={`inline-flex items-center justify-center w-8 h-9 sm:w-9 sm:h-10 rounded-lg border font-chronicle text-sm sm:text-base font-bold transition-all ${
                        isCipherSolved
                          ? 'border-[var(--success)] bg-[var(--success)]/20 text-[var(--success)]'
                          : item.clear
                            ? 'border-amber-300/75 bg-amber-400/18 text-amber-200'
                            : 'border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--text-muted)]'
                      }`}
                    >
                      {item.text}
                    </span>
                  ))}
                </div>
              </div>

              {/* Concentric Rotating Brass Cipher Wheel SVG */}
              <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                <svg viewBox="0 0 220 220" className="w-48 h-48 sm:w-52 sm:h-52 select-none shrink-0 drop-shadow-xl">
                  <defs>
                    <radialGradient id="cipherOuterGrad" cx="50%" cy="45%" r="55%">
                      <stop offset="0%" stopColor="#2c2014" />
                      <stop offset="100%" stopColor="#120c07" />
                    </radialGradient>
                    <radialGradient id="cipherInnerGrad" cx="50%" cy="40%" r="55%">
                      <stop offset="0%" stopColor="#3c2a18" />
                      <stop offset="100%" stopColor="#1b120b" />
                    </radialGradient>
                  </defs>

                  {/* Fixed Outer Brass Ring */}
                  <circle cx="110" cy="110" r="102" fill="url(#cipherOuterGrad)" stroke="var(--accent)" strokeOpacity="0.6" strokeWidth="2" />
                  <circle cx="110" cy="110" r="76" fill="none" stroke="var(--border-strong)" strokeWidth="1.5" />
                  {OUTER_RUNES.map((rune, i) => {
                    const rad = ((i * 30 - 90) * Math.PI) / 180;
                    const rx = 110 + Math.cos(rad) * 89;
                    const ry = 110 + Math.sin(rad) * 89;
                    return (
                      <text
                        key={i}
                        x={rx}
                        y={ry + 4}
                        textAnchor="middle"
                        fontSize="12"
                        fill={i === 0 ? '#fde68a' : '#d6b47c'}
                      >
                        {rune}
                      </text>
                    );
                  })}

                  {/* Top Fixed Alignment Pointer */}
                  <polygon
                    points="110,4 104,15 116,15"
                    fill={isCipherSolved ? '#52d681' : '#f5c25b'}
                  />

                  {/* Rotatable Inner Brass Ring */}
                  <g
                    style={{
                      transform: `rotate(${cipherVisualStep * 30}deg)`,
                      transformOrigin: '110px 110px',
                      transition: 'transform 240ms cubic-bezier(0.22, 1, 0.36, 1)'
                    }}
                    onClick={() => stepCipherWheel(1)}
                    className="cursor-pointer"
                  >
                    <circle
                      cx="110"
                      cy="110"
                      r="71"
                      fill="url(#cipherInnerGrad)"
                      stroke={isCipherSolved ? '#52d681' : '#eab354'}
                      strokeWidth="2.2"
                    />
                    <circle cx="110" cy="110" r="44" fill="none" stroke="var(--accent)" strokeOpacity="0.35" strokeWidth="1" strokeDasharray="3 4" />
                    {ROMAN_RING.map((num, i) => {
                      const rad = ((i * 30 - 90) * Math.PI) / 180;
                      const nxPos = 110 + Math.cos(rad) * 57;
                      const nyPos = 110 + Math.sin(rad) * 57;
                      return (
                        <g key={num}>
                          <line
                            x1={110 + Math.cos(rad) * 44}
                            y1={110 + Math.sin(rad) * 44}
                            x2={110 + Math.cos(rad) * 48}
                            y2={110 + Math.sin(rad) * 48}
                            stroke="#eab354"
                            strokeOpacity="0.45"
                            strokeWidth="1"
                          />
                          <text
                            x={nxPos}
                            y={nyPos + 3.5}
                            textAnchor="middle"
                            fontSize="9"
                            fontFamily="ui-monospace, monospace"
                            fill={i === 0 ? '#fef08a' : '#c9ae8c'}
                          >
                            {num}
                          </text>
                        </g>
                      );
                    })}
                    {/* Brass key notch at inner index 0 */}
                    <circle cx="110" cy="43" r="3.5" fill={isCipherSolved ? '#52d681' : '#f5c25b'} />
                  </g>

                  {/* Center Jewel Hub */}
                  <circle
                    cx="110"
                    cy="110"
                    r="21"
                    fill="#140d08"
                    stroke={isCipherSolved ? '#52d681' : 'var(--accent)'}
                    strokeWidth="2"
                  />
                  <text
                    x="110"
                    y="115"
                    textAnchor="middle"
                    fontSize="14"
                    fill={isCipherSolved ? '#52d681' : '#f5c25b'}
                  >
                    {isCipherSolved ? '✓' : '✦'}
                  </text>
                </svg>

                <div className="flex-1 w-full space-y-2.5 text-xs">
                  <p className="text-[var(--text-muted)] leading-relaxed">
                    拨动内层黄铜密文环，观察上方符文共振与清晰度，直到整句剧本秘密暗语完全锁合显形！
                  </p>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => stepCipherWheel(-1)}
                      className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] cursor-pointer font-medium"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      逆转一格
                    </button>
                    <button
                      type="button"
                      onClick={() => stepCipherWheel(1)}
                      className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] cursor-pointer font-medium"
                    >
                      <RotateCw className="w-3.5 h-3.5" />
                      顺转一格
                    </button>
                  </div>

                  <label className="block rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-2 space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span className="text-[var(--text-muted)]">精细拨盘刻度</span>
                      <span className="font-mono text-[var(--accent)]">{ROMAN_RING[cipherOffset]}</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="11"
                      step="1"
                      value={cipherOffset}
                      onChange={(e) => {
                        const targetOff = Number(e.target.value);
                        const diff = targetOff - cipherOffset;
                        if (diff !== 0) stepCipherWheel(diff);
                      }}
                      className="w-full accent-[var(--accent)]"
                    />
                  </label>
                </div>
              </div>

              {isCipherSolved && (
                <div className="rounded-xl border border-[var(--success)]/50 bg-[var(--success)]/10 p-3 text-xs space-y-2">
                  <div className="font-semibold text-[var(--success)]">
                    ✦ 破译秘闻：「{activeCipher.secret}」
                  </div>
                  <p className="text-[var(--text-main)] leading-relaxed">{activeCipher.loreHint}</p>
                  {onUseActionDraft && (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onUseActionDraft(activeCipher.actionDraft(location), false);
                          onClose();
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] font-semibold text-xs cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" />
                        携破译秘闻填入行动框
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onUseActionDraft(activeCipher.actionDraft(location), true);
                          onClose();
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-semibold text-xs cursor-pointer"
                      >
                        立即按此密文线索行动
                      </button>
                    </div>
                  )}
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={nextCipherPuzzle}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] text-xs cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  换一段密文
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
