import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Lock, Radio, RotateCcw, Send, Sparkles, X } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import {
  playBrassClickSfx,
  playDestinyCardSfx,
  playHarmonicLockSfx,
  playUiSoftTapSfx,
  triggerHaptic
} from '../utils/sfx';
import { useDialogFocus } from '../utils/useDialogFocus';

type MiniGameTab = 'lockpick' | 'oscilloscope' | 'tarot';

interface TarotCardDef {
  id: string;
  numeral: string;
  title: string;
  upright: string;
  reversed: string;
  actionDraft: (loc: string) => string;
}

const TAROT_DECK: TarotCardDef[] = [
  {
    id: 'lantern',
    numeral: 'I',
    title: '提灯守夜人',
    upright: '阴影深处必有回声。主动照亮被忽略的角落，往往先一步避开暗算。',
    reversed: '过于耀眼的光源会暴露行踪，不妨先借微光潜伏观察。',
    actionDraft: (loc) => `我在「${loc}」压低光源，借着斜射的微光仔细排查角落和门框背后的阴影。`
  },
  {
    id: 'hourglass',
    numeral: 'II',
    title: '倒转沙漏',
    upright: '错位的时间留下细微破绽——核对旧记录、时间戳或温差会带来突破。',
    reversed: '切忌在原地空耗时间，此刻果断迈出下一步胜过反复迟疑。',
    actionDraft: (loc) => `我留意「${loc}」里所有计时物件、温度变化与残留痕迹，核对前后顺序是否对得上。`
  },
  {
    id: 'copper_key',
    numeral: 'III',
    title: '红铜钥匙',
    upright: '锁住的门后往往藏着真正的转折点，尝试巧手开锁或寻找暗槽机关。',
    reversed: '强行撬动可能触发警报，先在门外或桌底找寻备用线索更稳妥。',
    actionDraft: (loc) => `我贴近「${loc}」里最反常的锁孔与暗缝，仔细试探机括走向准备巧手开启。`
  },
  {
    id: 'raven',
    numeral: 'IV',
    title: '雾中渡鸦',
    upright: '有人在隐瞒最关键的一句话。观察眼神停顿与口风松动，真相便会浮现。',
    reversed: '沉默有时比追问更有压迫感——抛出一枚诱饵，让对方自己露馅。',
    actionDraft: (loc) => `我在「${loc}」不动声色抛出一句试探，专注盯紧对方一瞬间的眼神与呼吸变化。`
  },
  {
    id: 'scales',
    numeral: 'V',
    title: '断裂天平',
    upright: '险中求胜的时刻到了！用一点筹码或果断赌注换取扭转乾坤的主动权。',
    reversed: '先保全血量与理智，护住受伤同伴比逞一时之勇更重要。',
    actionDraft: (loc) => `我迅速权衡「${loc}」的险情与退路，先抢占最有利的位置再正面破局。`
  },
  {
    id: 'gear',
    numeral: 'VI',
    title: '星穹齿轮',
    upright: '看似零散的器物与线索其实彼此咬合——立刻对照已有证据寻找共同点。',
    reversed: '齿轮卡死时硬拧只会折断，试着反方向或换一名队友的专长切入。',
    actionDraft: (loc) => `我把目前在「${loc}」发现的细节串联起来，寻找与旧线索彼此呼应的机关结构。`
  },
  {
    id: 'mask',
    numeral: 'VII',
    title: '缄默面具',
    upright: '伪装与示弱也是上佳策略。顺着对方的话锋套出暗线，比当面揭穿更安全。',
    reversed: '面具已有裂纹，直接摊牌或许能瞬间震慑对方。',
    actionDraft: (loc) => `我在「${loc}」装作毫不知情，顺着眼前气氛不动声色地把话题引向最敏感的疑点。`
  },
  {
    id: 'ember',
    numeral: 'VIII',
    title: '炉心火种',
    upright: '同伴间的默契就是最强底牌！互相掩护、交换情报能化险为夷。',
    reversed: '独自冒进极易孤立无援，先与身边同伴打好手势再行动。',
    actionDraft: (loc) => `我低声向同伴打了个手势，在「${loc}」快速分工：一人戒备出口，一人贴近探查。`
  }
];

function randomLockTarget(): { center: number; width: number } {
  return { center: Math.round(45 + Math.random() * 270), width: 34 };
}

function angleDiff(a: number, b: number): number {
  const raw = Math.abs(((a - b + 540) % 360) - 180);
  return raw;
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

  const [tab, setTab] = useState<MiniGameTab>('lockpick');

  // --- Mini-game 1: Brass Lockpick Dial ---
  const [pinIndex, setPinIndex] = useState(0); // 0..3 (3 = unlocked)
  const [needleAngle, setNeedleAngle] = useState(0);
  const [targetArc, setTargetArc] = useState(() => randomLockTarget());
  const [lockNotice, setLockNotice] = useState('指针扫过金色凹槽时按下空格或点击「拨动弹子」');
  const [lockMisses, setLockMisses] = useState(0);
  const needleRef = useRef(0);
  const dirRef = useRef(1);

  useEffect(() => {
    if (!open || tab !== 'lockpick' || pinIndex >= 3) return;
    let raf = 0;
    let last = performance.now();
    const speed = 128 + pinIndex * 42; // deg/sec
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
        triggerHaptic([18, 40, 26]);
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
    const score = Math.max(0, Math.min(100, Math.round((1 - (fErr * 0.45 + aErr * 0.28 + pErr * 0.27)) * 100)));
    return score;
  }, [userFreq, userAmp, userPhase, targetSignal]);

  const isTunerLocked = syncPercent >= 92;
  useEffect(() => {
    if (isTunerLocked && !tunerLockedPlayed) {
      setTunerLockedPlayed(true);
      playHarmonicLockSfx();
      triggerHaptic([16, 36, 22]);
    } else if (!isTunerLocked && tunerLockedPlayed) {
      setTunerLockedPlayed(false);
    }
  }, [isTunerLocked, tunerLockedPlayed]);

  const resetTuner = () => {
    setTargetSignal({
      freq: Number((1.6 + Math.round(Math.random() * 16) * 0.2).toFixed(1)),
      amp: 20 + Math.round(Math.random() * 20),
      phase: Number((Math.random() * 5.2).toFixed(1))
    });
    setTunerLockedPlayed(false);
  };

  // --- Mini-game 3: 3D Brass Fate Tarot ---
  const drawThreeCards = useCallback(() => {
    const pool = [...TAROT_DECK].sort(() => Math.random() - 0.5).slice(0, 3);
    return pool.map((card) => ({ card, reversed: Math.random() < 0.38, flipped: false }));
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

  return (
    <div
      className="desk-overlay fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5"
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
        <div className="px-4 sm:px-5 py-3 border-b border-[var(--border)] bg-gradient-to-r from-[var(--accent-soft)] via-[var(--bg-panel)] to-[var(--bg-elevated)] flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[11px] font-semibold text-[var(--accent)] tracking-wider">
              TABLETOP RITUALS · 桌边互动仪式
            </div>
            <h2 className="font-chronicle text-base sm:text-lg font-bold text-[var(--text-main)] truncate">
              桌边小游戏与灵感占卜
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭桌边小游戏"
            className="p-1.5 rounded-lg hover:bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="px-4 pt-3 flex flex-wrap gap-1.5 text-xs">
          {(
            [
              { id: 'lockpick', label: '黄铜拨针开锁', icon: Lock },
              { id: 'oscilloscope', label: '共振示波调谐', icon: Radio },
              { id: 'tarot', label: '黄铜塔罗占卜', icon: Sparkles }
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
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-medium cursor-pointer transition-colors ${
                  active
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
          {tab === 'lockpick' && (
            <div className="flex flex-col items-center gap-3 text-center">
              <div className="flex items-center gap-2 text-xs">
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
              </div>

              <svg viewBox="0 0 200 200" className="w-48 h-48 select-none">
                <circle cx="100" cy="100" r="88" fill="var(--bg-input)" stroke="var(--border-strong)" strokeWidth="2.5" />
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

              <p className="text-xs text-[var(--text-muted)] max-w-md">{lockNotice}{lockMisses > 0 ? `（已试探 ${lockMisses} 次）` : ''}</p>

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

          {tab === 'oscilloscope' && (
            <div className="space-y-3">
              <div className="rounded-xl border border-[var(--border-strong)] bg-[#100c08] p-3">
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
                <svg viewBox="0 0 320 108" className="w-full h-28 rounded-lg bg-[#17110b] border border-[var(--border)]">
                  <line x1="0" y1="54" x2="320" y2="54" stroke="var(--border)" strokeDasharray="3 4" />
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

          {tab === 'tarot' && (
            <div className="space-y-3">
              <p className="text-xs text-[var(--text-muted)]">
                点选任意一张鎏金黄铜命运牌翻开，为你下一回合的剧情扮演抽取灵感启示（纯桌边灵感，绝不篡改服务端骰点）。
              </p>
              <div className="grid grid-cols-3 gap-2.5">
                {tarotSpread.map((slot, idx) => (
                  <button
                    key={slot.card.id}
                    type="button"
                    onClick={() => flipTarot(idx)}
                    className="brass-card-scene h-40 sm:h-44 text-left cursor-pointer"
                  >
                    <div
                      data-flipped={slot.flipped ? 'true' : 'false'}
                      className="brass-card-inner relative w-full h-full"
                    >
                      <div className="brass-card-face absolute inset-0 rounded-xl border border-[var(--accent)]/60 bg-gradient-to-b from-[#2b1d12] via-[#1c130c] to-[#120b07] flex flex-col items-center justify-center p-2 shadow-lg">
                        <span className="text-[10px] tracking-[0.22em] text-[var(--accent)]/80">FATE</span>
                        <span className="font-chronicle text-2xl text-[var(--accent)] my-1">✦</span>
                        <span className="text-[11px] text-[var(--text-muted)]">点击翻牌</span>
                      </div>
                      <div className="brass-card-face brass-card-back absolute inset-0 rounded-xl border border-[var(--accent)] bg-gradient-to-b from-[var(--accent-soft)] via-[var(--bg-elevated)] to-[var(--bg-panel)] p-2.5 flex flex-col justify-between shadow-lg">
                        <div className="flex items-center justify-between text-[10px] text-[var(--accent)] font-mono">
                          <span>{slot.card.numeral}</span>
                          <span>{slot.reversed ? '逆位' : '正位'}</span>
                        </div>
                        <div className="font-chronicle text-xs sm:text-sm font-bold text-[var(--text-main)] text-center">
                          {slot.card.title}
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
                    ✦ 「{activeTarot.card.title}」· {activeTarot.reversed ? '逆位警示' : '正位启示'}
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
        </div>
      </div>
    </div>
  );
}
