import { FlagshipArt } from './FlagshipArt';
import { PosterButton } from './PosterButton';
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  MUTATION_RULES,
  getNpcActivePersona,
  type AuctionResolutionResult,
  type BanquetEndingId,
  type BanquetGameState,
  type BanquetNpcId,
  type FlagshipDifficultyMode as DifficultyMode,
  type TranscriptRecord
} from '@tavern/core/browser';
import {
  Coins,
  Eye,
  Flame,
  Gavel,
  Hourglass,
  MessageSquare,
  Radio,
  Scale,
  ShieldAlert,
  Sparkles,
  Volume2,
  VolumeX,
  X
} from 'lucide-react';
import { apiJson } from '../../api/client';
import {
  useFlagshipSound,
  playGavelKnockSfx,
  playPorcelainShatterSfx,
  playTypewriterClackSfx
} from '../../utils/flagshipAudio';

const NPC_ORDER: BanquetNpcId[] = ['victor', 'clara', 'heinrich', 'oliver', 'margaret'];

const WHISPER_HINTS: Record<BanquetNpcId, string[]> = {
  victor: ['这台留声机的蜡筒音轨似乎有些古怪，你确定今晚摆了十二副银质餐具吗？'],
  clara: ['我听说海因里希博士打算不惜一切代价拍下那张 1915 年的头等舱船票。'],
  heinrich: ['阿喀琉斯号保险柜里的鉴定回执，博士难道不担心落入外人手里吗？'],
  oliver: ['1915 年圣玛丽精神病院那张处方笺，医生你晚上睡得安稳吗？'],
  margaret: ['你端茶时手指在发抖——那只镶海蓝宝石的全家福银框，和你有关吧？']
};

function renderDiffText(rec: TranscriptRecord, diffEnabled: boolean) {
  if (!diffEnabled || !rec.isMutated) {
    return <span>{rec.displayedText}</span>;
  }
  // Highlight every matched MUTATION_RULES replacement inline
  let parts: Array<{ text: string; kind: 'plain' | 'removed' | 'added' }> = [
    { text: rec.displayedText, kind: 'plain' }
  ];
  for (const rule of MUTATION_RULES) {
    if (!rec.originalText.includes(rule.find) || !rec.displayedText.includes(rule.replace)) continue;
    const next: typeof parts = [];
    for (const seg of parts) {
      if (seg.kind !== 'plain' || !seg.text.includes(rule.replace)) {
        next.push(seg);
        continue;
      }
      const chunks = seg.text.split(rule.replace);
      chunks.forEach((chunk, i) => {
        if (chunk) next.push({ text: chunk, kind: 'plain' });
        if (i < chunks.length - 1) {
          next.push({ text: rule.find, kind: 'removed' });
          next.push({ text: rule.replace, kind: 'added' });
        }
      });
    }
    parts = next;
  }

  return (
    <span>
      {parts.map((seg, idx) =>
        seg.kind === 'removed' ? (
          <del key={idx} className="mx-0.5 rounded bg-rose-950/80 px-1 text-rose-300 line-through decoration-rose-400">
            {seg.text}
          </del>
        ) : seg.kind === 'added' ? (
          <ins
            key={idx}
            className="mx-0.5 rounded bg-red-700/75 px-1 font-bold text-amber-100 no-underline ring-1 ring-red-400/70"
          >
            → {seg.text}
          </ins>
        ) : (
          <span key={idx}>{seg.text}</span>
        )
      )}
    </span>
  );
}

function PorcelainMaskSvg({ integrity, max }: { integrity: number; max: number }) {
  const cracked = integrity < max;
  const shattered = integrity <= 0;
  return (
    <svg viewBox="0 0 40 40" className="h-9 w-9 shrink-0" aria-hidden="true">
      <circle
        cx="20"
        cy="20"
        r="17"
        fill={shattered ? '#3a0e0e' : '#241b16'}
        stroke={shattered ? '#dc2626' : '#C9A25B'}
        strokeWidth="1.5"
      />
      {/* Stylized Venetian porcelain mask */}
      <path
        d="M11 17 Q20 12 29 17 Q28 27 20 30 Q12 27 11 17 Z"
        fill={shattered ? '#521515' : '#e7dcc8'}
        fillOpacity={shattered ? '0.6' : '0.92'}
        stroke="#C9A25B"
        strokeWidth="0.9"
      />
      <ellipse cx="16" cy="19.5" rx="2.4" ry="1.4" fill="#161210" />
      <ellipse cx="24" cy="19.5" rx="2.4" ry="1.4" fill="#161210" />
      {cracked && (
        <path
          d="M20 12 L18 19 L22 23 L19 30"
          fill="none"
          stroke="#b91c1c"
          strokeWidth={shattered ? '2.2' : '1.5'}
          strokeLinecap="round"
        />
      )}
      {shattered && (
        <path
          d="M12 16 L18 20 L28 16 M14 25 L22 23 L27 26"
          fill="none"
          stroke="#ef4444"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}

export interface ThirteenthLotTheaterProps {
  open: boolean;
  resumeSessionId?: string;
  initialDifficulty?: DifficultyMode;
  onClose: () => void;
}

export function ThirteenthLotTheater({
  open,
  resumeSessionId,
  initialDifficulty = 'standard',
  onClose
}: ThirteenthLotTheaterProps) {
  const [difficulty, setDifficulty] = useState<DifficultyMode>(initialDifficulty);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [state, setState] = useState<BanquetGameState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [stageTab, setStageTab] = useState<'auction' | 'whisper' | 'climax'>('auction');
  const [bidAmount, setBidAmount] = useState<number>(1);
  const [lastAuction, setLastAuction] = useState<AuctionResolutionResult | null>(null);

  const [whisperNpc, setWhisperNpc] = useState<BanquetNpcId>('clara');
  const [whisperText, setWhisperText] = useState('');

  const [selectedEvidenceId, setSelectedEvidenceId] = useState<string | null>(null);
  const [dragOverNpc, setDragOverNpc] = useState<BanquetNpcId | null>(null);
  const [shaking, setShaking] = useState(false);

  const [pawnOpen, setPawnOpen] = useState(false);
  const [pawnTab, setPawnTab] = useState<'skill' | 'sanity' | 'secret'>('secret');
  const [pawnSkillKey, setPawnSkillKey] = useState('侦查');
  const [secretInput, setSecretInput] = useState('');

  const [diffMode, setDiffMode] = useState(false);
  const [sfxEnabled, setSfxEnabled] = useState(true);
  useFlagshipSound(open && sfxEnabled);
  useEffect(() => {
    if (!shaking) return;
    const timer = window.setTimeout(() => setShaking(false), 420);
    return () => window.clearTimeout(timer);
  }, [shaking]);
  const [mirrorInput, setMirrorInput] = useState('');

  const startSession = async (diff: DifficultyMode, savedId?: string) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    setLastAuction(null);
    setDiffMode(false);
    setSelectedEvidenceId(null);
    try {
      const res = await apiJson<{ sessionId: string; state: BanquetGameState }>(
        savedId ? '/api/flagships/sessions/' + encodeURIComponent(savedId) : '/api/flagships/module_thirteenth_lot/sessions',
        savedId ? undefined : { method: 'POST', body: JSON.stringify({ difficulty: diff }) }
      );
      if (res.state.moduleId !== 'module_thirteenth_lot') throw new Error('剧场与存档不匹配');
      setSessionId(res.sessionId);
      setDifficulty(res.state.difficulty);
      setState(res.state);
      const firstLot = res.state.lots[0];
      setBidAmount(firstLot ? firstLot.startingPrice : 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : '初始化《第十三件拍品》失败');
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    if (!sessionId) {
      void startSession(difficulty, resumeSessionId);
    }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (pawnOpen) setPawnOpen(false);
        else onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, pawnOpen, onClose]);

  const currentLot = useMemo(() => {
    if (!state) return null;
    return state.lots.find((l) => l.ownerId === 'UNSOLD' && l.lotNumber >= state.currentLotIndex + 1)
      ?? state.lots.find((l) => l.ownerId === 'UNSOLD')
      ?? null;
  }, [state]);

  useEffect(() => {
    if (currentLot) {
      setBidAmount(currentLot.startingPrice);
    }
  }, [currentLot?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const runAction = async (payload: Record<string, unknown>) => {
    if (!sessionId) return null;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await apiJson<{ sessionId: string; state: BanquetGameState; detail: unknown }>(
        `/api/flagships/thirteenth-lot/${sessionId}/action`,
        { method: 'POST', body: JSON.stringify(payload) }
      );
      setState(res.state);
      return res;
    } catch (err) {
      setError(err instanceof Error ? err.message : '操作失败');
      return null;
    } finally {
      setBusy(false);
    }
  };

  const handleBid = async (bidVal: number) => {
    if (!currentLot) return;
    const res = await runAction({ type: 'bid', lotId: currentLot.id, bid: bidVal });
    if (res) {
      if (sfxEnabled) playGavelKnockSfx();
      const detail = res.detail as AuctionResolutionResult;
      setLastAuction(detail);
      setNotice(
        detail.winnerId === 'player'
          ? `拍得第 ${detail.lot.lotNumber} 件拍品《${detail.lot.name}》！已收入左侧证物手牌栏。`
          : detail.winnerId === 'UNSOLD'
            ? `第 ${detail.lot.lotNumber} 件拍品流拍，银皿苏醒度上升！`
            : `${detail.winnerName} 以 ${detail.winningBid} 枚筹码拍走了《${detail.lot.name}》。`
      );
    }
  };

  const handleSlamEvidence = async (evidenceId: string, npcId: BanquetNpcId) => {
    const res = await runAction({ type: 'slam_evidence', evidenceId, npcId });
    if (res) {
      const detail = res.detail as { hit: boolean; narrative: string };
      setSelectedEvidenceId(null);
      setNotice(detail.narrative);
      if (detail.hit) {
        if (sfxEnabled) playPorcelainShatterSfx();
        setShaking(true);
      }
    }
  };

  const handleWhisper = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!whisperText.trim()) return;
    const res = await runAction({ type: 'whisper', npcId: whisperNpc, message: whisperText.trim() });
    if (res) {
      setWhisperText('');
      const detail = res.detail as { reply: string };
      setNotice(detail.reply);
    }
  };

  const handlePawnSecret = async () => {
    const res = await runAction({ type: 'pawn_secret', secretText: secretInput });
    if (res) {
      const detail = res.detail as { accepted: boolean; message: string };
      if (detail.accepted) {
        if (sfxEnabled) playGavelKnockSfx();
        setSecretInput('');
        setNotice(detail.message);
      } else {
        setError(detail.message);
      }
    }
  };

  const handleEnding = async (route: BanquetEndingId) => {
    const res = await runAction({ type: 'trigger_ending', route });
    if (res && sfxEnabled) {
      playGavelKnockSfx();
    }
  };

  if (!open) return null;

  const ownedLots = state ? state.lots.filter((l) => l.ownerId === 'player') : [];
  const ownsLot08 = ownedLots.some((l) => l.id === 'lot_08');
  const ownsLot11 = ownedLots.some((l) => l.id === 'lot_11');
  const ownsLot12 = ownedLots.some((l) => l.id === 'lot_12');
  const nonCombatSkills = state
    ? Object.entries(state.player.skills).filter(([k, v]) => !['斗殴', '射击', '闪避'].includes(k) && v > 40)
    : [];

  const content = (
    <div
      data-flagship-theater="module_thirteenth_lot"
      className={`fixed inset-0 z-[75] flex flex-col overflow-hidden text-[#F2E8D5] ${shaking ? 'flagship-shake' : ''}`}
      style={{
        background:
          'radial-gradient(ellipse 90% 60% at 50% 0%, rgba(122,28,28,0.28), transparent 62%), linear-gradient(180deg, #161210 0%, #0f0b09 100%)'
      }}
    >
      {/* Top Victorian Dark-Gold Header */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#C9A25B]/35 bg-[#1b1411]/95 px-3 py-2 sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#C9A25B]/60 bg-[#7A1C1C]/40 text-[#C9A25B]">
            <Gavel className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <h1 className="font-chronicle truncate text-sm font-bold text-[#F5E6C8] sm:text-base">
                《第十三件拍品：未寄出的晚宴》
              </h1>
              <span className="rounded-full border border-rose-400/50 bg-rose-950/70 px-2 py-0.2 text-[10px] font-bold text-rose-200">
                🔴 AI 专属旗舰
              </span>
              {state && (
                <span className="rounded-full border border-[#C9A25B]/45 bg-[#C9A25B]/15 px-2 py-0.2 text-[10px] font-semibold text-[#C9A25B]">
                  第 {state.auctionRound}/3 轮 ·{' '}
                  {state.act === 'ACT_1_ARRIVAL'
                    ? '第一幕 · 赴宴落座'
                    : state.act === 'ACT_2_FRACTURE'
                      ? '第二幕 · 假面裂痕'
                      : state.act === 'ACT_3_CLIMAX'
                        ? '第三幕 · 银盘终局'
                        : '终幕 · 烛火余烬'}
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2.5 text-[11px] text-[#BFA98A]">
              <span className="inline-flex items-center gap-1 font-mono font-bold text-[#E6C37A]">
                <Coins className="h-3.5 w-3.5" />
                筹码 {state?.playerChips ?? 5}
              </span>
              <span className="inline-flex items-center gap-1 font-mono text-rose-300">
                <Flame className="h-3.5 w-3.5" />
                银皿苏醒 {state?.platterAwakening ?? 0}/10
              </span>
              <span className="font-mono">
                HP {state?.player.hp ?? 12} · SAN {state?.player.san ?? 65}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Difficulty Switcher / Restart */}
          <select
            aria-label="晚宴难度模式"
            value={difficulty}
            disabled={busy}
            onChange={(e) => {
              const next = e.target.value as DifficultyMode;
              setDifficulty(next);
              void startSession(next);
            }}
            className="rounded-lg border border-[#C9A25B]/40 bg-[#120d0b] px-2 py-1 text-[11px] text-[#E6C37A]"
          >
            <option value="guided">引导模式 (4 私聊点)</option>
            <option value="standard">标准博弈 (3 私聊点)</option>
            <option value="hardcore">硬核模式 (2 私聊点)</option>
          </select>

          {/* TranscriptDiffInspector Toggle (unlocked via Lot #07) */}
          {state?.diffInspectorUnlocked && (
            <button
              type="button"
              aria-pressed={diffMode}
              onClick={() => setDiffMode((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                diffMode
                  ? 'border-red-400 bg-red-900/75 text-amber-100 shadow-sm'
                  : 'border-[#C9A25B]/60 bg-[#2a1d14] text-[#E6C37A] hover:border-[#C9A25B]'
              }`}
            >
              <Radio className="h-3.5 w-3.5" />
              <span>校验留声机原始母带</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setPawnOpen((v) => !v)}
            className="inline-flex items-center gap-1 rounded-lg border border-[#C9A25B]/60 bg-[#7A1C1C]/50 px-2.5 py-1 text-[11px] font-bold text-[#F3D79B] hover:bg-[#7A1C1C]/80 cursor-pointer"
          >
            <Scale className="h-3.5 w-3.5" />
            <span>暗金典当台</span>
          </button>

          <button
            type="button"
            onClick={() => setSfxEnabled((v) => !v)}
            aria-label="切换音效"
            className="rounded-lg border border-[#C9A25B]/30 bg-[#120d0b] p-1.5 text-[#C9A25B] hover:border-[#C9A25B] cursor-pointer"
          >
            {sfxEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="离开第十三件拍品剧场"
            className="rounded-lg border border-[#C9A25B]/35 bg-[#120d0b] px-2.5 py-1 text-xs text-[#E6D5B8] hover:border-[#C9A25B] cursor-pointer inline-flex items-center gap-1"
          >
            <X className="h-3.5 w-3.5" />
            <span>返回</span>
          </button>
        </div>
      </header>

      {/* Main 2-Column Interactive Stage */}
      <div className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto lg:grid-cols-12 lg:overflow-hidden">
        {/* LEFT COLUMN: EvidenceSlamBoard Hand Deck */}
        <aside className="flex flex-col gap-3 border-b border-[#C9A25B]/25 bg-[#120e0c]/90 p-3 lg:col-span-3 lg:overflow-y-auto lg:border-b-0 lg:border-r">
          <div className="space-y-1">
            <h2 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#C9A25B]">
              <Sparkles className="h-3.5 w-3.5" />
              <span>拍桌质证手牌栏 ({ownedLots.length + (state?.unlockedTestimonies.length ?? 0)})</span>
            </h2>
            <p className="text-[10.5px] leading-relaxed text-[#9C8870]">
              将任意拍品或证词<strong>拖拽至右侧 NPC 头像</strong>，或先点选卡片再点击目标的「当众拍桌质证」击碎假面！
            </p>
          </div>

          {ownedLots.length === 0 && (state?.unlockedTestimonies.length ?? 0) === 0 ? (
            <div className="rounded-xl border border-dashed border-[#C9A25B]/30 bg-[#1a1411]/60 p-4 text-center text-[11px] text-[#9C8870]">
              尚未拍得任何拍品。在拍卖大厅竞价赢取证物，即可解锁隐藏真相并当众拍桌质证！
            </div>
          ) : (
            <div className="space-y-2">
              {ownedLots.map((lot) => {
                const selected = selectedEvidenceId === lot.id;
                return (
                  <div
                    key={lot.id}
                    draggable
                    data-evidence-card={lot.id}
                    onDragStart={(e) => {
                      e.dataTransfer.setData('text/plain', lot.id);
                      setSelectedEvidenceId(lot.id);
                    }}
                    onClick={() => setSelectedEvidenceId(selected ? null : lot.id)}
                    className={`cursor-grab rounded-xl border p-2.5 text-xs transition-all active:cursor-grabbing ${
                      selected
                        ? 'border-[#E6C37A] bg-[#2f2218] shadow-[0_0_16px_rgba(201,162,91,0.3)]'
                        : 'border-[#C9A25B]/30 bg-[#1b1512] hover:border-[#C9A25B]/70'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-bold text-[#F5E6C8]">
                        Lot #{String(lot.lotNumber).padStart(2, '0')} · {lot.name}
                      </span>
                      {selected && (
                        <span className="rounded bg-[#C9A25B] px-1.5 py-0.2 text-[9.5px] font-bold text-[#161210]">
                          待质证
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-[10.5px] leading-relaxed text-[#D8C3A5]">{lot.unlockClueText}</p>
                  </div>
                );
              })}

              {state?.unlockedTestimonies.map((t) => {
                const selected = selectedEvidenceId === t.id;
                return (
                  <div
                    key={t.id}
                    draggable
                    data-evidence-card={t.id}
                    onDragStart={(e) => {
                      e.dataTransfer.setData('text/plain', t.id);
                      setSelectedEvidenceId(t.id);
                    }}
                    onClick={() => setSelectedEvidenceId(selected ? null : t.id)}
                    className={`cursor-grab rounded-xl border p-2.5 text-xs transition-all ${
                      selected
                        ? 'border-rose-400 bg-rose-950/60'
                        : 'border-rose-500/40 bg-rose-950/30 hover:border-rose-400'
                    }`}
                  >
                    <div className="font-bold text-rose-200">📜 关键证词 · {t.label}</div>
                    <p className="mt-1 text-[10.5px] leading-relaxed text-rose-100/85">{t.text}</p>
                  </div>
                );
              })}
            </div>
          )}

          {/* Special Artifact Controls */}
          {ownsLot08 && state && !state.honestHourglassUsed && (
            <div className="rounded-xl border border-purple-400/50 bg-purple-950/30 p-2.5 space-y-1.5 text-[11px]">
              <div className="flex items-center gap-1 font-bold text-purple-200">
                <Hourglass className="h-3.5 w-3.5" />
                <span>诚实沙漏 (Lot #08) · 强制真话 1 轮</span>
              </div>
              <div className="flex flex-wrap gap-1">
                {NPC_ORDER.map((id) => (
                  <button
                    key={id}
                    type="button"
                    disabled={busy}
                    onClick={() => void runAction({ type: 'honest_hourglass', npcId: id })}
                    className="rounded border border-purple-400/40 bg-purple-900/40 px-2 py-0.5 text-[10px] text-purple-100 hover:bg-purple-800/70 cursor-pointer"
                  >
                    锁定 {state.npcs[id].displayName.split('（')[0].slice(0, 3)}
                  </button>
                ))}
              </div>
            </div>
          )}
        </aside>

        {/* RIGHT / CENTER STAGE: 5 NPC Agents + Auction/Whisper/Climax + Chronicle */}
        <main className="flex min-h-0 flex-col gap-3 p-3 sm:p-4 lg:col-span-9 lg:overflow-y-auto">
          {error && (
            <div role="alert" className="rounded-xl border border-red-500/60 bg-red-950/75 px-3.5 py-2 text-xs text-red-100">
              {error}
            </div>
          )}
          {notice && (
            <div role="status" className="rounded-xl border border-[#C9A25B]/55 bg-[#2a1f16]/90 px-3.5 py-2 text-xs text-[#F5E6C8]">
              {notice}
            </div>
          )}

          {/* 5 Core NPC Multi-Agent Bar (also live Drop Zones for EvidenceSlamBoard) */}
          {state && (
            <section className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-5">
              {NPC_ORDER.map((npcId) => {
                const npc = state.npcs[npcId];
                const isDropOver = dragOverNpc === npcId;
                const activeBid = lastAuction?.bids.find((b) => b.bidderId === npcId);
                const panicTell = Boolean(activeBid?.panicTell);
                const topLotId = Object.entries(npc.lotWeights).sort((a, b) => b[1] - a[1])[0]?.[0];
                const topLotName = state.lots.find((l) => l.id === topLotId)?.name;
                return (
                  <div
                    key={npcId}
                    data-npc-card={npcId}
                    data-mask-integrity={npc.maskIntegrity}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOverNpc(npcId);
                    }}
                    onDragLeave={() => setDragOverNpc((cur) => (cur === npcId ? null : cur))}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragOverNpc(null);
                      const evId = e.dataTransfer.getData('text/plain') || selectedEvidenceId;
                      if (evId) void handleSlamEvidence(evId, npcId);
                    }}
                    className={`relative rounded-xl border p-2.5 text-xs transition-all ${
                      isDropOver
                        ? 'scale-[1.02] border-red-400 bg-red-950/60 shadow-[0_0_20px_rgba(248,113,113,0.45)]'
                        : panicTell
                          ? 'border-amber-400/80 bg-[#251b14] shadow-[0_0_14px_rgba(251,191,36,0.28)]'
                          : 'border-[#C9A25B]/30 bg-[#1a1411]/95'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <div className="relative shrink-0">
                        <FlagshipArt slot={`npc-${npcId}`} alt={npc.displayName.split('（')[0]} />
                        <span className="pointer-events-none absolute -bottom-1 -right-2 origin-bottom-right scale-[.59]">
                          <PorcelainMaskSvg integrity={npc.maskIntegrity} max={npc.maxMaskIntegrity} />
                        </span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-bold text-[#F5E6C8]">
                          {npc.displayName.split('（')[0]}
                        </div>
                        <div className="truncate text-[10px] text-[#B89F7D]">{npc.title}</div>
                      </div>
                    </div>

                    <div className="mt-2 flex items-center justify-between text-[10px] font-mono">
                      <span className={npc.maskIntegrity <= 0 ? 'font-bold text-rose-400' : 'text-[#D8C3A5]'}>
                        假面 {npc.maskIntegrity}/{npc.maxMaskIntegrity}
                      </span>
                      <span className="text-[#C9A25B]">筹码 {npc.hiddenChips}</span>
                    </div>

                    {state.binocularsUnlocked ? (
                      <div className="mt-1 rounded bg-amber-500/15 px-1.5 py-0.5 text-[9.5px] text-amber-200">
                        <Eye className="mr-1 inline h-2.5 w-2.5" />
                        恐慌 {npc.panicLevel} · 意向：{topLotName?.slice(0, 6)}
                      </div>
                    ) : panicTell ? (
                      <div className="mt-1 text-[9.5px] text-amber-300">✦ 抬价时指尖微颤（露出破绽）</div>
                    ) : null}

                    <p className="mt-1.5 line-clamp-2 text-[10px] leading-snug text-[#B8A58B]">
                      {getNpcActivePersona(npc)}
                    </p>

                    {selectedEvidenceId && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleSlamEvidence(selectedEvidenceId, npcId)}
                        className="mt-2 w-full rounded-lg border border-red-400/70 bg-[#7A1C1C] px-2 py-1 text-[10.5px] font-bold text-amber-100 hover:bg-red-800 cursor-pointer"
                      >
                        当众拍桌质证！
                      </button>
                    )}
                  </div>
                );
              })}
            </section>
          )}

          {/* Stage Switcher Tabs */}
          <div className="flex flex-wrap items-center gap-1.5 border-b border-[#C9A25B]/25 pb-2 text-xs">
            <button
              type="button"
              onClick={() => setStageTab('auction')}
              aria-pressed={stageTab === 'auction'}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-bold cursor-pointer ${
                stageTab === 'auction'
                  ? 'bg-[#C9A25B] text-[#161210]'
                  : 'border border-[#C9A25B]/30 bg-[#1a1411] text-[#D8C3A5]'
              }`}
            >
              <Gavel className="h-3.5 w-3.5" />
              <span>盲拍大厅</span>
            </button>
            <button
              type="button"
              onClick={() => setStageTab('whisper')}
              aria-pressed={stageTab === 'whisper'}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-bold cursor-pointer ${
                stageTab === 'whisper'
                  ? 'bg-[#C9A25B] text-[#161210]'
                  : 'border border-[#C9A25B]/30 bg-[#1a1411] text-[#D8C3A5]'
              }`}
            >
              <MessageSquare className="h-3.5 w-3.5" />
              <span>走廊私聊 ({state?.whisperPointsRemaining ?? 0} 点)</span>
            </button>
            <button
              type="button"
              onClick={() => setStageTab('climax')}
              aria-pressed={stageTab === 'climax'}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-bold cursor-pointer ${
                stageTab === 'climax'
                  ? 'bg-[#7A1C1C] text-amber-100 ring-1 ring-red-400/60'
                  : 'border border-rose-500/35 bg-[#1f1212] text-rose-200'
              }`}
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              <span>第三幕镜像对峙 & 终局</span>
            </button>
          </div>

          {/* TAB 1: AuctionArena */}
          {stageTab === 'auction' && state && (
            <section className="rounded-2xl border border-[#C9A25B]/45 bg-[#1b1411]/95 p-4 space-y-3">
              {currentLot ? (
                <>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <span className="inline-block rounded-full border border-[#C9A25B]/45 bg-[#C9A25B]/15 px-2.5 py-0.5 text-[10.5px] font-bold text-[#E6C37A]">
                        第 {currentLot.round} 轮 · Lot #{String(currentLot.lotNumber).padStart(2, '0')} / 13
                      </span>
                      <h3 className="font-chronicle text-lg font-bold text-[#FFF3DA]">{currentLot.name}</h3>
                      <p className="text-xs leading-relaxed text-[#D5C1A3]">{currentLot.publicDesc}</p>
                    </div>
                    <div className="rounded-xl border border-[#C9A25B]/40 bg-[#120d0b] px-3 py-2 text-right">
                      <div className="text-[10px] text-[#A89275]">起拍底价</div>
                      <div className="font-mono text-lg font-bold text-[#E6C37A]">
                        {currentLot.startingPrice} 枚筹码
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 border-t border-[#C9A25B]/20 pt-3">
                    <label className="inline-flex items-center gap-2 text-xs text-[#D5C1A3]">
                      <span>你的暗标出价：</span>
                      <input
                        type="number"
                        aria-label="暗标出价筹码"
                        min={currentLot.startingPrice}
                        max={Math.max(currentLot.startingPrice, state.playerChips)}
                        value={bidAmount}
                        onChange={(e) => setBidAmount(Number(e.target.value))}
                        className="w-20 rounded-lg border border-[#C9A25B]/50 bg-[#120d0b] px-2.5 py-1.5 font-mono text-sm font-bold text-[#F5E6C8]"
                      />
                    </label>
                    <button
                      type="button"
                      disabled={busy || state.playerChips < currentLot.startingPrice}
                      onClick={() => void handleBid(bidAmount)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#C9A25B] px-4 py-2 text-xs font-bold text-[#161210] hover:brightness-110 cursor-pointer disabled:opacity-40"
                    >
                      <Gavel className="h-3.5 w-3.5" />
                      <span>递交暗标 · 落槌竞拍</span>
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleBid(0)}
                      className="rounded-xl border border-[#C9A25B]/35 bg-[#120d0b] px-3 py-2 text-xs text-[#C7B296] hover:border-[#C9A25B] cursor-pointer disabled:opacity-40"
                    >
                      放弃本件（观望 NPC 出价）
                    </button>
                    {state.playerChips < currentLot.startingPrice && (
                      <button
                        type="button"
                        onClick={() => setPawnOpen(true)}
                        className="text-xs font-semibold text-amber-300 underline cursor-pointer"
                      >
                        筹码不足？前往暗金典当台换筹码
                      </button>
                    )}
                  </div>
                </>
              ) : (
                <div className="space-y-2 text-center py-3">
                  <div className="text-sm font-bold text-[#E6C37A]">三轮 13 件拍品已全部落槌！</div>
                  <p className="text-xs text-[#C7B296]">千面银皿的血绸已经掀开，请切入「第三幕镜像对峙 & 终局」决定晚宴归宿。</p>
                  <button
                    type="button"
                    onClick={() => setStageTab('climax')}
                    className="rounded-xl bg-[#7A1C1C] px-4 py-2 text-xs font-bold text-amber-100 cursor-pointer"
                  >
                    进入第三幕终局
                  </button>
                </div>
              )}

              {lastAuction && (
                <div className="rounded-xl border border-[#C9A25B]/25 bg-[#120d0b]/90 p-2.5 text-[11px] space-y-1.5">
                  <div className="flex items-center justify-between text-[#C9A25B] font-semibold">
                    <span>
                      上件落槌回放：Lot #{lastAuction.lot.lotNumber}《{lastAuction.lot.name}》
                      {lastAuction.outcryOccurred ? '（触发最高两人明叫加价）' : ''}
                    </span>
                    <span>
                      得标：{lastAuction.winnerName} ({lastAuction.winningBid} 筹码)
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {lastAuction.bids.map((b) => (
                      <span
                        key={b.bidderId}
                        className={`rounded border px-2 py-0.5 font-mono text-[10px] ${
                          b.bidderId === lastAuction.winnerId
                            ? 'border-[#C9A25B] bg-[#C9A25B]/20 text-[#FFF3DA]'
                            : 'border-[#C9A25B]/20 bg-[#1a1411] text-[#A89275]'
                        }`}
                      >
                        {b.displayName.split('（')[0]}: {b.finalBid}
                        {b.panicTell ? ' ⚠' : ''}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}

          {/* TAB 2: WhisperTabs */}
          {stageTab === 'whisper' && state && (
            <section className="rounded-2xl border border-[#C9A25B]/40 bg-[#1b1411]/95 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {NPC_ORDER.map((id) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setWhisperNpc(id)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                        whisperNpc === id
                          ? 'bg-[#C9A25B] text-[#161210]'
                          : 'border border-[#C9A25B]/30 bg-[#120d0b] text-[#D5C1A3]'
                      }`}
                    >
                      {state.npcs[id].displayName.split('（')[0]}
                      {state.honestHourglassTarget === id ? ' ⏳真话锁定' : ''}
                    </button>
                  ))}
                </div>
                <span className="font-mono text-xs text-[#E6C37A]">
                  本轮剩余行动点：{state.whisperPointsRemaining}
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {WHISPER_HINTS[whisperNpc].map((hint, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setWhisperText(hint)}
                    className="rounded-full border border-[#C9A25B]/35 bg-[#251b14] px-2.5 py-1 text-[10.5px] text-[#E6C37A] hover:border-[#C9A25B] cursor-pointer"
                  >
                    💡 快捷试探：{hint.slice(0, 26)}…
                  </button>
                ))}
              </div>

              <form onSubmit={handleWhisper} className="flex gap-2">
                <input
                  type="text"
                  value={whisperText}
                  onChange={(e) => setWhisperText(e.target.value)}
                  placeholder={`对 ${state.npcs[whisperNpc].displayName} 透风、挑拨或套话...`}
                  className="min-w-0 flex-1 rounded-xl border border-[#C9A25B]/45 bg-[#120d0b] px-3 py-2 text-xs text-[#F5E6C8] outline-none focus:border-[#E6C37A]"
                />
                <button
                  type="submit"
                  disabled={busy || state.whisperPointsRemaining <= 0 || !whisperText.trim()}
                  className="rounded-xl bg-[#C9A25B] px-4 py-2 text-xs font-bold text-[#161210] cursor-pointer disabled:opacity-40"
                >
                  走廊私聊
                </button>
              </form>
            </section>
          )}

          {/* TAB 3: Act 3 Mirror Boss & 3 Endings */}
          {stageTab === 'climax' && state && (
            <section className="rounded-2xl border border-rose-500/45 bg-[#1e1212]/95 p-4 space-y-3">
              <div className="space-y-1">
                <h3 className="font-chronicle text-base font-bold text-rose-200">
                  第三幕 · 第十三把椅子的「风格克隆镜像 Boss」
                </h3>
                <p className="text-xs text-rose-100/80 leading-relaxed">
                  千面银皿已采集你本局的 {state.playerStyleSamples.length} 句真实发言与{' '}
                  {state.pawnedAssets.filter((p) => p.type === 'SECRET' && !p.isReclaimed).length} 条未赎回黑历史，
                  准备坐上第十三把椅子冒充你的身份！
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={mirrorInput}
                  onChange={(e) => setMirrorInput(e.target.value)}
                  placeholder="向第十三把椅子上的镜像体喊话对峙..."
                  className="min-w-0 flex-1 rounded-xl border border-rose-400/45 bg-[#120b0b] px-3 py-2 text-xs text-rose-100"
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void runAction({ type: 'mirror_confront', message: mirrorInput })}
                  className="rounded-xl border border-rose-400/60 bg-rose-900/70 px-3 py-2 text-xs font-bold text-amber-100 cursor-pointer"
                >
                  召唤镜像对峙
                </button>
                {ownsLot11 && !state.cloneCounterUsed && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void runAction({ type: 'mirror_confront', message: mirrorInput, useCaptainHat: true })
                    }
                    className="rounded-xl bg-amber-400 px-3 py-2 text-xs font-bold text-slate-950 cursor-pointer"
                  >
                    🎩 出示船长礼帽 (Lot #11) 强制排异！
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 gap-2 border-t border-rose-500/25 pt-3 sm:grid-cols-3">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleEnding('true_ritual')}
                  className="rounded-xl border border-[#C9A25B] bg-[#2a2015] p-3 text-left hover:bg-[#3a2c1c] cursor-pointer"
                >
                  <div className="text-xs font-bold text-[#F5D793]">✦ 唱票归还仪式（真结局）</div>
                  <div className="mt-1 text-[10.5px] text-[#C7B296]">当众唱诵阿喀琉斯号遇难者真名并归还拍品，彻底破契。</div>
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleEnding('grey_escape')}
                  className="rounded-xl border border-slate-500/50 bg-[#1a1817] p-3 text-left hover:border-slate-400 cursor-pointer"
                >
                  <div className="text-xs font-bold text-slate-200">🕯️ 坐视反派拍得脱身（灰色结局）</div>
                  <div className="mt-1 text-[10.5px] text-slate-400">放弃压轴竞价明哲保身，活着离开渡鸦岬古堡。</div>
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleEnding('combat_shatter')}
                  className="rounded-xl border border-red-500/60 bg-[#2a1212] p-3 text-left hover:bg-[#3b1818] cursor-pointer"
                >
                  <div className="text-xs font-bold text-red-200">⚔️ 直接硬拆银皿（战斗结局）</div>
                  <div className="mt-1 text-[10.5px] text-red-200/75">无视拍卖规则，硬撼诅咒以暴力熔毁千面银皿！</div>
                </button>
              </div>
            </section>
          )}

          {/* Chronicle Transcript Stream + Diff Inspector */}
          {state && (
            <section className="flex-1 space-y-2 rounded-2xl border border-[#C9A25B]/25 bg-[#120e0c]/90 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold text-[#C9A25B]">
                  晚宴纪实与留声机记录 ({state.transcripts.length})
                </h3>
                {diffMode && (
                  <span className="rounded-full bg-red-900/80 px-2 py-0.5 text-[10px] font-bold text-amber-100">
                    🔴 红线校验模式开启：红线删除 = 原始母带 · 血红高亮 = 银皿静默篡改
                  </span>
                )}
              </div>
              <div className="space-y-2">
                {state.transcripts.map((rec) => (
                  <div
                    key={rec.id}
                    data-transcript-id={rec.id}
                    data-mutated={rec.isMutated ? 'true' : 'false'}
                    className={`rounded-xl border px-3 py-2 text-xs leading-relaxed ${
                      rec.kind === 'mirror_boss'
                        ? 'border-red-500/60 bg-red-950/45 text-rose-100'
                        : rec.isMutated && diffMode
                          ? 'border-red-500/70 bg-[#261212] text-[#F5E6C8]'
                          : 'border-[#C9A25B]/20 bg-[#1a1411] text-[#E6D8C2]'
                    }`}
                  >
                    <div className="mb-0.5 flex items-center justify-between text-[10px] font-semibold text-[#C9A25B]">
                      <span>{rec.speaker}</span>
                      {rec.isMutated && diffMode && (
                        <span className="text-red-300">⚠ 检测到静默篡改（第 {rec.mutatedAtTurn ?? 0} 回合）</span>
                      )}
                    </div>
                    {renderDiffText(rec, diffMode)}
                  </div>
                ))}
              </div>
            </section>
          )}
        </main>
      </div>

      {/* Bottom Slide-Up PawnDrawer */}
      {pawnOpen && state && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="暗金色秘密典当抽屉"
          className="fixed inset-x-0 bottom-0 z-[80] max-h-[72dvh] overflow-y-auto rounded-t-3xl border-t-2 border-[#C9A25B] bg-[#18120e] p-4 shadow-[0_-20px_60px_rgba(0,0,0,0.85)] sm:px-6"
        >
          <div className="mx-auto max-w-4xl space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-chronicle text-base font-bold text-[#F5D793]">
                  暗金色秘密典当台（每次典当必令银皿苏醒 +1 并触发静默篡改）
                </h2>
                <p className="text-[11px] text-[#B89F7D]">
                  当前筹码：{state.playerChips} · 银皿苏醒度：{state.platterAwakening}/10
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPawnOpen(false)}
                aria-label="关闭典当抽屉"
                className="rounded-lg border border-[#C9A25B]/40 p-1.5 text-[#C9A25B] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex gap-2 text-xs">
              <button
                type="button"
                onClick={() => setPawnTab('secret')}
                className={`rounded-lg px-3 py-1.5 font-bold cursor-pointer ${
                  pawnTab === 'secret' ? 'bg-[#C9A25B] text-[#161210]' : 'border border-[#C9A25B]/35 text-[#D8C3A5]'
                }`}
              >
                🖋️ 黑历史典当 (+3 筹码)
              </button>
              <button
                type="button"
                onClick={() => setPawnTab('skill')}
                className={`rounded-lg px-3 py-1.5 font-bold cursor-pointer ${
                  pawnTab === 'skill' ? 'bg-[#C9A25B] text-[#161210]' : 'border border-[#C9A25B]/35 text-[#D8C3A5]'
                }`}
              >
                📚 技能典当 (-20 换 +2 筹码)
              </button>
              <button
                type="button"
                onClick={() => setPawnTab('sanity')}
                className={`rounded-lg px-3 py-1.5 font-bold cursor-pointer ${
                  pawnTab === 'sanity' ? 'bg-[#C9A25B] text-[#161210]' : 'border border-[#C9A25B]/35 text-[#D8C3A5]'
                }`}
              >
                👁️ 理智典当 (-1D6 SAN 换 +2 筹码)
              </button>
            </div>

            {pawnTab === 'secret' && (
              <div className="space-y-2 rounded-xl border border-[#C9A25B]/40 bg-[#110c0a] p-3">
                <p className="text-[11px] text-[#C7B296]">
                  复古打字机要求手打至少 <strong>20 字</strong> 真实具体的角色秘密/罪行。裁判层会直接拒收敷衍内容，且未赎回的黑历史将在第三幕成为镜像 Boss 的武器！
                </p>
                <textarea
                  rows={3}
                  aria-label="角色黑历史输入"
                  value={secretInput}
                  onChange={(e) => {
                    setSecretInput(e.target.value);
                    if (sfxEnabled) playTypewriterClackSfx();
                  }}
                  placeholder="例如：三年前我在伦敦港为了偿还赌债，亲手销毁了失踪船员寄给遗孀的真实航海遗嘱，并冒名顶替了他的调查执照……"
                  className="w-full rounded-lg border border-[#C9A25B]/45 bg-[#1b1411] p-2.5 font-mono text-xs text-[#F5E6C8] outline-none focus:border-[#E6C37A]"
                />
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] text-[#B89F7D]">
                    字数：{secretInput.replace(/\s+/g, '').length} / 20+
                  </span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handlePawnSecret()}
                    className="rounded-xl bg-[#C9A25B] px-4 py-1.5 text-xs font-bold text-[#161210] cursor-pointer disabled:opacity-40"
                  >
                    敲印提交典当 (+3 筹码)
                  </button>
                </div>
              </div>
            )}

            {pawnTab === 'skill' && (
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#C9A25B]/40 bg-[#110c0a] p-3 text-xs">
                <select
                  aria-label="选择要抵押的非战斗技能"
                  value={pawnSkillKey}
                  onChange={(e) => setPawnSkillKey(e.target.value)}
                  className="rounded-lg border border-[#C9A25B]/45 bg-[#1b1411] px-3 py-1.5 text-[#F5E6C8]"
                >
                  {nonCombatSkills.map(([k, v]) => (
                    <option key={k} value={k}>
                      {k}（当前 {v} → 抵押后 {v - 20}）
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={busy || nonCombatSkills.length === 0}
                  onClick={() => void runAction({ type: 'pawn_skill', skillKey: pawnSkillKey })}
                  className="rounded-xl bg-[#C9A25B] px-4 py-1.5 font-bold text-[#161210] cursor-pointer disabled:opacity-40"
                >
                  确认抵押技能 (+2 筹码)
                </button>
              </div>
            )}

            {pawnTab === 'sanity' && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#C9A25B]/40 bg-[#110c0a] p-3 text-xs">
                <span className="text-[#D5C1A3]">
                  向千面银皿献祭 1D6 理智值（当前 SAN {state.player.san}/{state.player.maxSan}），立刻换取 2 枚黑曜石筹码。
                </span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void runAction({ type: 'pawn_sanity' })}
                  className="rounded-xl bg-[#7A1C1C] px-4 py-1.5 font-bold text-amber-100 cursor-pointer disabled:opacity-40"
                >
                  献祭 1D6 理智 (+2 筹码)
                </button>
              </div>
            )}

            {state.pawnedAssets.length > 0 && (
              <div className="space-y-1.5 border-t border-[#C9A25B]/25 pt-2">
                <div className="text-[11px] font-semibold text-[#C9A25B]">已典当清单</div>
                <div className="flex flex-wrap gap-2">
                  {state.pawnedAssets.map((p) => (
                    <div
                      key={p.id}
                      className="inline-flex items-center gap-2 rounded-lg border border-[#C9A25B]/35 bg-[#120d0b] px-2.5 py-1 text-[11px]"
                    >
                      <span className={p.isReclaimed ? 'line-through text-emerald-400' : 'text-[#E6D5B8]'}>
                        [{p.type}] {p.label.slice(0, 32)}
                      </span>
                      {ownsLot12 && !state.reclaimUsed && !p.isReclaimed && (
                        <button
                          type="button"
                          onClick={() => void runAction({ type: 'reclaim_pawn', pawnId: p.id })}
                          className="rounded bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold text-white cursor-pointer"
                        >
                          火漆印赎回
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Ending Settlement Overlay */}
      {state?.ending && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={state.ending.title}
          className="fixed inset-0 z-[85] flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
        >
          <div className="max-h-[94dvh] overflow-y-auto w-full max-w-xl space-y-4 rounded-3xl border-2 border-[#C9A25B] bg-[#19120e] p-6 shadow-2xl">
            <span className="inline-block rounded-full bg-[#C9A25B] px-3 py-0.5 text-xs font-bold text-[#161210]">
              {state.ending.badge}
            </span>
            <h2 className="font-chronicle text-2xl font-bold text-[#FFF3DA]">{state.ending.title}</h2>
            <PosterButton state={state} />
            <p className="text-sm leading-relaxed text-[#E6D5B8]">{state.ending.epilogue}</p>
            <ul className="space-y-1.5 rounded-xl border border-[#C9A25B]/30 bg-[#120d0b] p-3 text-xs text-[#D5C1A3]">
              {state.ending.epilogueHighlights.map((h, i) => (
                <li key={i}>✦ {h}</li>
              ))}
            </ul>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => void startSession(difficulty)}
                className="rounded-xl border border-[#C9A25B]/50 px-4 py-2 text-xs font-bold text-[#E6C37A] cursor-pointer"
              >
                开启新一局
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl bg-[#C9A25B] px-4 py-2 text-xs font-bold text-[#161210] cursor-pointer"
              >
                返回跑团编年史
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(content, document.body) : content;
}
