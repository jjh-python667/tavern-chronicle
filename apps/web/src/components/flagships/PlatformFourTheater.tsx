import { FlagshipArt } from './FlagshipArt';
import { PosterButton } from './PosterButton';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  PLATFORM4_LOCATIONS,
  PLATFORM4_NPCS,
  checkBlueprintAlignment,
  getRealityLayer,
  type FlagshipDifficultyMode,
  type LocationId,
  type Platform4EndingId,
  type Platform4GameState
} from '@tavern/core/browser';
import {
  AlertTriangle,
  Compass,
  Droplets,
  Eye,
  Flashlight,
  KeyRound,
  Layers,
  Lock,
  MapPin,
  Power,
  Radio,
  RotateCw,
  Search,
  Send,
  SlidersHorizontal,
  Stamp,
  Timer,
  Users,
  Volume2,
  VolumeX,
  X
} from 'lucide-react';
import { apiJson } from '../../api/client';
import {
  useFlagshipSound,
  createPlatform4AmbientController,
  playBlueprintLockSfx,
  playStampThudSfx
} from '../../utils/flagshipAudio';

const LOCATION_ORDER: LocationId[] = [
  'train_car_04',
  'waiting_hall',
  'signal_tower',
  'morgue_temp',
  'zero_pump_room'
];

export interface PlatformFourTheaterProps {
  open: boolean;
  resumeSessionId?: string;
  initialDifficulty?: FlagshipDifficultyMode;
  onClose: () => void;
}

export function PlatformFourTheater({
  open,
  resumeSessionId,
  initialDifficulty = 'standard',
  onClose
}: PlatformFourTheaterProps) {
  const [difficulty, setDifficulty] = useState<FlagshipDifficultyMode>(initialDifficulty);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [state, setState] = useState<Platform4GameState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [chatInput, setChatInput] = useState('');
  const [audioOn, setAudioOn] = useState(false);
  const running = useFlagshipSound(open && audioOn && !state?.ending);
  const [debugOpen, setDebugOpen] = useState(false);
  const [blueprintOpen, setBlueprintOpen] = useState(false);
  const [redactOpen, setRedactOpen] = useState(false);
  const [redactBenefit, setRedactBenefit] = useState<'lower_tide' | 'force_critical'>('lower_tide');

  // Local smooth blueprint drag preview synced with backend on drop/lock
  const [bpX, setBpX] = useState(250);
  const [bpY, setBpY] = useState(220);
  const [bpRot, setBpRot] = useState(0);
  const [bpOpacity, setBpOpacity] = useState(0.72);
  const dragOriginRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  // Live breath countdown HUD in DEEP_1968
  const [breathLeft, setBreathLeft] = useState(60);
  const ambientRef = useRef<ReturnType<typeof createPlatform4AmbientController> | null>(null);

  const layer = state ? getRealityLayer(state.player.exposure) : 'SURFACE_1998';

  const startSession = async (diff: FlagshipDifficultyMode, savedId?: string) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await apiJson<{ sessionId: string; state: Platform4GameState }>(
        savedId ? '/api/flagships/sessions/' + encodeURIComponent(savedId) : '/api/flagships/module_platform_four/sessions',
        savedId ? undefined : { method: 'POST', body: JSON.stringify({ difficulty: diff }) }
      );
      if (res.state.moduleId !== 'module_platform_four') throw new Error('剧场与存档不匹配');
      setSessionId(res.sessionId);
      setDifficulty(res.state.difficulty);
      setState(res.state);
      setBpX(res.state.blueprint.overlayX);
      setBpY(res.state.blueprint.overlayY);
      setBpRot(res.state.blueprint.overlayRotationDeg);
      setBpOpacity(res.state.blueprint.overlayOpacity);
      setBreathLeft(res.state.player.maxBreathSec);
    } catch (err) {
      setError(err instanceof Error ? err.message : '初始化《白昼溺亡于第四站台》失败');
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
    ambientRef.current = createPlatform4AmbientController();
    return () => {
      ambientRef.current?.dispose();
      ambientRef.current = null;
    };
  }, [open]);

  useEffect(() => {
    ambientRef.current?.setLayer(layer, running);
  }, [layer, running]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (blueprintOpen) setBlueprintOpen(false);
        else if (redactOpen) setRedactOpen(false);
        else onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, blueprintOpen, redactOpen, onClose]);

  const runAction = async (payload: Record<string, unknown>) => {
    if (!sessionId) return null;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await apiJson<{ sessionId: string; state: Platform4GameState; detail: unknown }>(
        `/api/flagships/platform-four/${sessionId}/action`,
        { method: 'POST', body: JSON.stringify(payload) }
      );
      setState(res.state);
      setBpX(res.state.blueprint.overlayX);
      setBpY(res.state.blueprint.overlayY);
      setBpRot(res.state.blueprint.overlayRotationDeg);
      setBpOpacity(res.state.blueprint.overlayOpacity);
      return res;
    } catch (err) {
      setError(err instanceof Error ? err.message : '操作执行失败');
      return null;
    } finally {
      setBusy(false);
    }
  };

  // Real-time BreathCountdownHUD tick when in DEEP_1968
  useEffect(() => {
    if (!open || !state || state.ending || layer !== 'DEEP_1968') {
      if (state) setBreathLeft(state.player.maxBreathSec);
      return;
    }
    if (!running) return;
    const id = window.setInterval(() => {
      setBreathLeft((prev) => {
        if (prev <= 1) {
          void runAction({ type: 'breath_timeout' });
          return state.player.maxBreathSec;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [open, running, layer, state?.ending, state?.player.maxBreathSec, sessionId]); // eslint-disable-line react-hooks/exhaustive-deps

  const previewAligned = useMemo(() => {
    if (!state) return false;
    return checkBlueprintAlignment(
      {
        ...state.blueprint,
        overlayX: bpX,
        overlayY: bpY,
        overlayRotationDeg: bpRot,
        overlayOpacity: bpOpacity
      },
      state.difficulty
    );
  }, [state, bpX, bpY, bpRot, bpOpacity]);

  const handleAlignCommit = async (
    nextX = bpX,
    nextY = bpY,
    nextRot = bpRot,
    nextOp = bpOpacity
  ) => {
    const res = await runAction({
      type: 'align_blueprint',
      overlayX: nextX,
      overlayY: nextY,
      overlayRotationDeg: nextRot,
      overlayOpacity: nextOp
    });
    if (res) {
      const detail = res.detail as { aligned: boolean; newlyUnlocked: boolean; message: string };
      setNotice(detail.message);
      if (detail.aligned) {
        playBlueprintLockSfx();
      }
    }
  };

  const handleRedact = async (memoryKey: string) => {
    const res = await runAction({ type: 'redact_memory', memoryKey, benefit: redactBenefit });
    if (res) {
      playStampThudSfx();
      const detail = res.detail as { message: string };
      setNotice(detail.message);
    }
  };

  const handleChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    const msg = chatInput.trim();
    setChatInput('');
    await runAction({ type: 'chat', message: msg });
  };

  const handleSvgPointerDown = (e: React.PointerEvent<SVGGElement>) => {
    if (!svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const scaleX = 800 / Math.max(1, rect.width);
    const scaleY = 600 / Math.max(1, rect.height);
    dragOriginRef.current = {
      startX: e.clientX * scaleX,
      startY: e.clientY * scaleY,
      origX: bpX,
      origY: bpY
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGGElement>) => {
    if (!dragOriginRef.current || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const scaleX = 800 / Math.max(1, rect.width);
    const scaleY = 600 / Math.max(1, rect.height);
    const nx = Math.max(40, Math.min(760, Math.round(dragOriginRef.current.origX + (e.clientX * scaleX - dragOriginRef.current.startX))));
    const ny = Math.max(40, Math.min(560, Math.round(dragOriginRef.current.origY + (e.clientY * scaleY - dragOriginRef.current.startY))));
    setBpX(nx);
    setBpY(ny);
  };

  const handleSvgPointerUp = () => {
    if (!dragOriginRef.current) return;
    dragOriginRef.current = null;
    void handleAlignCommit(bpX, bpY, bpRot, bpOpacity);
  };

  if (!open) return null;

  const isSurface = layer === 'SURFACE_1998';
  const cardSurfaceClass = isSurface
    ? 'border-[#B8C0CC] bg-[#F7F8FA] text-[#161C24]'
    : layer === 'OVERLAP_DUAL'
      ? 'border-cyan-400/35 bg-[#121e28]/90 text-[#e6f0f7]'
      : 'border-sky-400/35 bg-[#0a1a24]/92 text-[#d8eef7]';

  const mutedTextClass = isSurface ? 'text-[#4B5563]' : 'text-sky-200/75';
  const canUnlockTrueEnding = Boolean(
    state &&
      state.blueprint.isAlignedUnlocked &&
      state.player.collectedMinerNamesCount >= 47 &&
      state.worldFlags.xuMingMemoryRestored
  );

  const content = (
    <div
      data-flagship-theater="module_platform_four"
      data-layer={layer}
      className="fixed inset-0 z-[75] flex flex-col overflow-hidden transition-colors duration-300"
    >
      {/* OVERLAP_DUAL Animated Black Water Wave at Bottom */}
      {layer === 'OVERLAP_DUAL' && (
        <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 bottom-0 z-[1] h-24 overflow-hidden opacity-55">
          <svg viewBox="0 0 1200 120" preserveAspectRatio="none" className="p4-water-wave h-full w-[200%]">
            <path
              d="M0,48 C150,90 300,10 450,52 C600,94 750,14 900,52 C1050,90 1150,24 1200,48 L1200,120 L0,120 Z"
              fill="#02080d"
            />
          </svg>
        </div>
      )}

      {/* DEEP_1968 Top Red BreathCountdownHUD */}
      {layer === 'DEEP_1968' && state && !state.ending && (
        <div
          data-testid="breath-countdown-hud"
          role="status"
          className="relative z-20 flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-red-500/70 bg-red-950/92 px-4 py-1.5 text-xs text-red-100"
        >
          <div className="flex items-center gap-2 font-bold">
            <Timer className="h-4 w-4 animate-pulse text-red-300" />
            <span>深层潜航 · 水下闭气倒计时{running ? '：' : '（静音暂停）'}</span>
            <span className="rounded bg-red-900 px-2 py-0.5 font-mono text-sm text-white">
              {breathLeft}s / {state.player.maxBreathSec}s
            </span>
            <span className="hidden sm:inline text-[11px] font-normal text-red-200">
              超时将自动触发呛水体质检定并扣减体力（· · · — — — · · ·）
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void runAction({ type: 'breath_timeout' })}
              className="rounded border border-red-400/70 bg-red-900/70 px-2 py-0.5 text-[10.5px] font-semibold hover:bg-red-800 cursor-pointer"
            >
              模拟呛水超时
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void runAction({ type: 'adjust_exposure', delta: -15 })}
              className="rounded bg-amber-300 px-2.5 py-0.5 text-[11px] font-bold text-slate-950 cursor-pointer"
            >
              强光上浮 (-15)
            </button>
          </div>
        </div>
      )}

      {/* Top Industrial Film Header */}
      <header
        className={`relative z-10 flex shrink-0 flex-wrap items-center justify-between gap-2 border-b px-3 py-2 sm:px-5 ${cardSurfaceClass}`}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <div
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${
              isSurface ? 'border-slate-400 bg-slate-200 text-slate-800' : 'border-sky-400/60 bg-sky-950/70 text-sky-300'
            }`}
          >
            <Droplets className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <h1 className="font-chronicle truncate text-sm font-bold sm:text-base">
                《白昼溺亡于第四站台》
              </h1>
              <span className="rounded-full border border-rose-500/50 bg-rose-600/20 px-2 py-0.2 text-[10px] font-bold text-rose-500">
                🔴 AI 专属旗舰
              </span>
              <span
                data-testid="active-layer-badge"
                className={`rounded-full border px-2 py-0.2 font-mono text-[10px] font-bold ${
                  isSurface
                    ? 'border-slate-500 bg-white text-slate-800'
                    : layer === 'OVERLAP_DUAL'
                      ? 'border-cyan-400 bg-cyan-950/80 text-cyan-200'
                      : 'border-red-400 bg-red-950/80 text-red-200'
                }`}
              >
                {layer === 'SURFACE_1998' ? '1998 表层' : layer === 'OVERLAP_DUAL' ? '双层叠影' : '1968 深层'} · 显影 {state?.player.exposure ?? 15}/100
              </span>
            </div>
            <div className={`flex flex-wrap items-center gap-2.5 font-mono text-[11px] ${mutedTextClass}`}>
              <span>潮位时钟 {state?.tideClock ?? 0}/6</span>
              <span>HP {state?.player.hp ?? 12}/{state?.player.maxHp ?? 12}</span>
              <span>SAN {state?.player.sanity ?? 65}</span>
              <span>矿工真名 {state?.player.collectedMinerNamesCount ?? 0}/47</span>
              <span>1998总闸：{state?.worldFlags.powerSwitch1998On ? '已合闸' : '断开'}</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <select
            aria-label="第四站台难度模式"
            value={difficulty}
            disabled={busy}
            onChange={(e) => {
              const next = e.target.value as FlagshipDifficultyMode;
              setDifficulty(next);
              void startSession(next);
            }}
            className={`rounded-lg border px-2 py-1 text-[11px] ${cardSurfaceClass}`}
          >
            <option value="guided">引导模式 (闭气90s · 容差28px)</option>
            <option value="standard">标准硬核 (闭气60s · 容差18px)</option>
            <option value="hardcore">深渊硬核 (闭气40s · 容差10px)</option>
          </select>

          <button
            type="button"
            onClick={() => setBlueprintOpen(true)}
            className="inline-flex items-center gap-1 rounded-lg border border-sky-500/60 bg-sky-500/15 px-2.5 py-1 text-[11px] font-bold text-sky-600 dark:text-sky-300 cursor-pointer"
          >
            <Layers className="h-3.5 w-3.5" />
            <span>双层旋转蓝图</span>
          </button>

          <button
            type="button"
            onClick={() => setRedactOpen(true)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-500/60 bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-white cursor-pointer"
          >
            <Stamp className="h-3.5 w-3.5" />
            <span>记忆质押印章</span>
          </button>

          <button
            type="button"
            onClick={() => setDebugOpen((v) => !v)}
            aria-label="展开显影调试面板"
            title="显影值快捷校准面板（测试三档视听侵蚀）"
            className={`rounded-lg border p-1.5 cursor-pointer ${cardSurfaceClass}`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setAudioOn((v) => !v)}
            aria-label="切换站台环境音轨"
            className={`rounded-lg border p-1.5 cursor-pointer ${cardSurfaceClass}`}
          >
            {audioOn ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="离开第四站台剧场"
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs cursor-pointer ${cardSurfaceClass}`}
          >
            <X className="h-3.5 w-3.5" />
            <span>返回</span>
          </button>
        </div>
      </header>

      {/* Collapsible Exposure Calibration Debug Bar */}
      {debugOpen && state && (
        <div
          data-testid="exposure-debug-panel"
          className={`relative z-10 flex flex-wrap items-center gap-2 border-b px-4 py-2 text-xs ${cardSurfaceClass}`}
        >
          <span className="font-semibold">显影值精确调频：</span>
          {[15, 55, 85].map((val) => (
            <button
              key={val}
              type="button"
              disabled={busy}
              onClick={() => void runAction({ type: 'adjust_exposure', absoluteValue: val })}
              className="rounded border border-sky-500/60 bg-sky-500/15 px-2.5 py-0.5 font-mono text-[11px] font-bold cursor-pointer"
            >
              设为 {val} ({val <= 30 ? '表层' : val <= 70 ? '重影' : '深层'})
            </button>
          ))}
          <input
            type="range"
            aria-label="显影值滑杆"
            min={0}
            max={100}
            value={state.player.exposure}
            onChange={(e) => void runAction({ type: 'adjust_exposure', absoluteValue: Number(e.target.value) })}
            className="w-40"
          />
        </div>
      )}

      {/* Main Layout */}
      <div className="relative z-10 grid min-h-0 flex-1 grid-cols-1 overflow-y-auto lg:grid-cols-12 lg:overflow-hidden">
        {/* LEFT COLUMN: Active Exposure Switches, Locations, NPCs & Redacted Bonds */}
        <aside className={`flex flex-col gap-3 border-b p-3 lg:col-span-4 lg:overflow-y-auto lg:border-b-0 lg:border-r ${cardSurfaceClass}`}>
          {/* Active Diegetic Exposure Tuning Switches (PRD §2.1) */}
          <div className="space-y-1.5 rounded-xl border border-current/15 p-2.5">
            <div className="flex items-center justify-between text-xs font-bold">
              <span>主动显影调频开关（浮力下潜 / 上浮）</span>
              <span className="font-mono">{state?.player.exposure ?? 15}/100</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                disabled={busy}
                onClick={() => void runAction({ type: 'adjust_exposure', delta: 15 })}
                className="inline-flex items-center justify-center gap-1 rounded-lg border border-sky-500/60 bg-sky-600/20 px-2 py-2 text-[11px] font-bold cursor-pointer"
              >
                <Eye className="h-3.5 w-3.5" />
                <span>直视无影苍穹 (+15)</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void runAction({ type: 'adjust_exposure', delta: -15 })}
                className="inline-flex items-center justify-center gap-1 rounded-lg border border-amber-500/60 bg-amber-500/20 px-2 py-2 text-[11px] font-bold cursor-pointer"
              >
                <Flashlight className="h-3.5 w-3.5" />
                <span>强光手电上浮 (-15)</span>
              </button>
            </div>
          </div>

          {/* 5 Locations Navigation */}
          {state && (
            <div className="space-y-1.5">
              <div className="flex items-center gap-1 text-xs font-bold">
                <MapPin className="h-3.5 w-3.5" />
                <span>灰烬口镇 · 第四站台地点</span>
              </div>
              <div className="space-y-1">
                {LOCATION_ORDER.map((locId) => {
                  const def = PLATFORM4_LOCATIONS[locId];
                  const unlocked = state.unlockedLocations.includes(locId);
                  const active = state.currentLocation === locId;
                  return (
                    <button
                      key={locId}
                      type="button"
                      data-location-btn={locId}
                      disabled={busy || !unlocked}
                      onClick={() => void runAction({ type: 'move', locationId: locId })}
                      className={`flex w-full items-center justify-between rounded-lg border px-2.5 py-1.5 text-left text-xs cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${
                        active
                          ? 'border-sky-500 bg-sky-500/20 font-bold'
                          : 'border-current/15 hover:border-sky-400/60'
                      }`}
                    >
                      <span className="truncate">{def.name}</span>
                      {!unlocked ? (
                        <span className="inline-flex items-center gap-1 text-[10px]">
                          <Lock className="h-3 w-3" /> 需蓝图90°解锁
                        </span>
                      ) : active ? (
                        <span className="text-[10px] font-mono">当前</span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 3 Core NPCs & Ally Actions */}
          {state && (
            <div className="space-y-1.5">
              <div className="flex items-center gap-1 text-xs font-bold">
                <Users className="h-3.5 w-3.5" />
                <span>关键人物状态机</span>
              </div>
              <div className="space-y-1.5 text-[11px]">
                <div className="rounded-lg border border-current/15 p-2 space-y-1">
                  <div className="flex justify-between font-bold">
                    <FlagshipArt slot="npc-chen-guodong" alt={PLATFORM4_NPCS.chen_guodong.name} layer={layer} />
                    <span>{PLATFORM4_NPCS.chen_guodong.name}</span>
                    <span>{state.worldFlags.chenGuodongExposed ? '⚠ 伪装揭穿' : '表层热心'}</span>
                  </div>
                  <p className={`text-[10.5px] ${mutedTextClass}`}>{PLATFORM4_NPCS.chen_guodong.surfacePersona}</p>
                </div>

                <div className="rounded-lg border border-current/15 p-2 space-y-1">
                  <div className="flex items-center justify-between gap-1 font-bold">
                    <FlagshipArt slot="npc-zhou-wan" alt={PLATFORM4_NPCS.zhou_wan.name} layer={layer} />
                    <span>{PLATFORM4_NPCS.zhou_wan.name}</span>
                    <span className="text-[10px]">
                      {state.worldFlags.zhouWanStatus === 'SAVED'
                        ? '✦ 已救出'
                        : state.worldFlags.zhouWanStatus === 'HOSTILE_CORPSE'
                          ? '⚠ 溺亡尸变'
                          : state.worldFlags.zhouWanStatus === 'DROWNING'
                            ? '⚠ 溺水险情'
                            : '清醒'}
                    </span>
                  </div>
                  {state.worldFlags.zhouWanStatus !== 'SAVED' && state.worldFlags.zhouWanStatus !== 'HOSTILE_CORPSE' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void runAction({ type: 'rescue_zhou_wan' })}
                      className="rounded border border-sky-500/60 bg-sky-500/15 px-2 py-0.5 text-[10.5px] font-bold cursor-pointer"
                    >
                      拉低显影施救周晚（获取 90° 底片提示）
                    </button>
                  )}
                </div>

                <div className="rounded-lg border border-current/15 p-2 space-y-1">
                  <div className="flex items-center justify-between gap-1 font-bold">
                    <FlagshipArt slot="npc-xu-ming" alt={PLATFORM4_NPCS.xu_ming.name} layer={layer} />
                    <span>{PLATFORM4_NPCS.xu_ming.name}</span>
                    <span>{state.worldFlags.xuMingMemoryRestored ? '✦ 已觉醒' : '受遗忘污染'}</span>
                  </div>
                  {!state.worldFlags.xuMingMemoryRestored && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void runAction({ type: 'restore_xu_ming' })}
                      className="rounded border border-emerald-500/60 bg-emerald-500/15 px-2 py-0.5 text-[10.5px] font-bold cursor-pointer"
                    >
                      以 47 名矿工名牌唤醒徐明 ({state.player.collectedMinerNamesCount}/47)
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Character Memory Bond Preview (Shows ████████████ immediately when redacted!) */}
          {state && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-bold">
                <span>调查员核心羁绊卡</span>
                <button
                  type="button"
                  onClick={() => setRedactOpen(true)}
                  className="text-[10.5px] underline cursor-pointer"
                >
                  质押涂黑
                </button>
              </div>
              <div className="space-y-1 text-[11px]">
                {state.player.memoryBonds.map((b) => (
                  <div
                    key={b.key}
                    data-bond-key={b.key}
                    data-redacted={b.redacted ? 'true' : 'false'}
                    className="flex items-center justify-between rounded border border-current/15 px-2 py-1 font-mono"
                  >
                    <span className="text-[10px] opacity-70">[{b.category}]</span>
                    <span className={b.redacted ? 'bg-black px-1 text-white tracking-widest' : 'font-sans'}>
                      {b.redacted ? '████████████' : b.label}
                    </span>
                  </div>
                ))}
              </div>
              <div className="rounded border border-current/15 p-2 text-[10px] leading-relaxed">
                <div className="font-bold opacity-80">滚动记忆摘要（涂黑自动清洗）：</div>
                <p className={mutedTextClass}>{state.rollingSummary}</p>
              </div>
            </div>
          )}
        </aside>

        {/* RIGHT MAIN STAGE: Current Location Mechanics + Chronicle + Endings */}
        <main className="flex min-h-0 flex-col gap-3 p-3 sm:p-4 lg:col-span-8 lg:overflow-y-auto">
          {error && (
            <div role="alert" className="rounded-xl border border-red-500 bg-red-600/20 px-3 py-2 text-xs font-semibold text-red-500">
              {error}
            </div>
          )}
          {notice && (
            <div role="status" className={`rounded-xl border px-3 py-2 text-xs font-medium ${cardSurfaceClass}`}>
              {notice}
            </div>
          )}

          {/* Current Location Contextual Actions Deck */}
          {state && (
            <section className={`rounded-2xl border p-3.5 space-y-2.5 ${cardSurfaceClass}`}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-0.5">
                  <h2 className="font-chronicle text-base font-bold">
                    {PLATFORM4_LOCATIONS[state.currentLocation].name}
                  </h2>
                  <p className={`text-xs leading-relaxed ${mutedTextClass}`}>
                    {isSurface
                      ? PLATFORM4_LOCATIONS[state.currentLocation].surfaceDesc
                      : PLATFORM4_LOCATIONS[state.currentLocation].deepDesc}
                  </p>
                </div>
                <span className="rounded border border-current/20 px-2 py-0.5 text-[10px]">
                  {state.blueprint.hasSurfaceMap1998 ? '✓1998表层图' : '缺1998图'} ·{' '}
                  {state.blueprint.hasDeepMap1968 ? '✓1968深层图' : '缺1968图'}
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void runAction({ type: 'investigate' })}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-sky-500/70 bg-sky-500/20 px-3 py-1.5 text-xs font-bold cursor-pointer"
                >
                  <Search className="h-3.5 w-3.5" />
                  <span>现场勘查 / 搜证检定</span>
                </button>

                {state.currentLocation === 'signal_tower' && (
                  <>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void runAction({ type: 'toggle_power_switch' })}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/70 bg-amber-500/20 px-3 py-1.5 text-xs font-bold cursor-pointer"
                    >
                      <Power className="h-3.5 w-3.5" />
                      <span>{state.worldFlags.powerSwitch1998On ? '拉断 1998 总闸' : '扳合 1998 电源总闸'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void runAction({ type: 'open_safe' })}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/70 bg-cyan-500/20 px-3 py-1.5 text-xs font-bold cursor-pointer"
                    >
                      <KeyRound className="h-3.5 w-3.5" />
                      <span>开启 1968 磁力保险柜</span>
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void runAction({ type: 'play_echo_tape' })}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/70 bg-rose-500/20 px-3 py-1.5 text-xs font-bold cursor-pointer"
                    >
                      <Radio className="h-3.5 w-3.5" />
                      <span>播放 1968 老式磁带（回声劫持）</span>
                    </button>
                  </>
                )}

                {state.currentLocation === 'zero_pump_room' && !isSurface && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    <button
                      type="button"
                      disabled={busy || !canUnlockTrueEnding}
                      onClick={() => void runAction({ type: 'trigger_ending', route: 'dawn_exposure' })}
                      className="rounded-xl bg-amber-400 px-3 py-1.5 text-xs font-bold text-slate-950 cursor-pointer disabled:opacity-45"
                    >
                      ✦ 启动电磁反向共振（真结局《显影于晨光》）
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void runAction({ type: 'trigger_ending', route: 'new_blank_page' })}
                      className="rounded-xl border border-current/40 px-3 py-1.5 text-xs font-bold cursor-pointer"
                    >
                      ⬛ 重启遗忘封印（《新的空白页》）
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void runAction({ type: 'trigger_ending', route: 'eternal_tide' })}
                      className="rounded-xl bg-red-700 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                    >
                      💣 强行炸毁无影钟摆
                    </button>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* Narrative & Echo Tape Log Stream */}
          {state && (
            <section className={`flex-1 space-y-2 rounded-2xl border p-3.5 ${cardSurfaceClass}`}>
              <div className="flex items-center justify-between text-xs font-bold">
                <span>站台实录与双层感知记录 ({state.logs.length})</span>
                <span className={`font-mono text-[10px] ${mutedTextClass}`}>
                  已采集第一幕原话：{state.player.playerAct1Quotes.length}/3
                </span>
              </div>
              <div className="space-y-2">
                {state.logs.map((entry) => (
                  <div
                    key={entry.id}
                    data-log-kind={entry.kind}
                    className={`p4-bubble rounded-xl border px-3 py-2 text-xs leading-relaxed ${
                      entry.kind === 'echo_tape'
                        ? 'border-rose-500/70 bg-rose-950/55 font-mono text-rose-100'
                        : entry.kind === 'redaction'
                          ? 'border-slate-500 bg-black/85 font-mono text-white'
                          : entry.kind === 'breath_alert'
                            ? 'border-red-500 bg-red-950/75 text-red-100'
                            : 'border-current/15 bg-current/[0.03]'
                    }`}
                  >
                    <div className="mb-0.5 flex items-center justify-between text-[10px] font-semibold opacity-75">
                      <span>{entry.speaker}</span>
                      <span className="font-mono">{entry.layer}</span>
                    </div>
                    <p className="whitespace-pre-wrap">{entry.text}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Player Dialogue / Action Composer */}
          <form onSubmit={handleChat} className="flex gap-2">
            <input
              type="text"
              aria-label="第四站台自由对话输入"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="输入你的观察、口癖或向站台人物追问（超过 12 字的原话将被 1968 磁带暗中记住）..."
              className={`min-w-0 flex-1 rounded-xl border px-3 py-2 text-xs outline-none ${cardSurfaceClass}`}
            />
            <button
              type="submit"
              disabled={busy || !chatInput.trim()}
              className="inline-flex items-center gap-1 rounded-xl bg-sky-500 px-4 py-2 text-xs font-bold text-slate-950 cursor-pointer disabled:opacity-40"
            >
              <Send className="h-3.5 w-3.5" />
              <span>发送</span>
            </button>
          </form>
        </main>
      </div>

      {/* BlueprintOverlayWorkbench Modal (800 x 600 Dual-Layer Rotating SVG Blueprint) */}
      {blueprintOpen && state && (
        <div
          className="fixed inset-0 z-[82] flex items-center justify-center bg-black/80 p-2 sm:p-4 backdrop-blur-xs"
          onClick={() => setBlueprintOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="双层旋转工程蓝图工作台"
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-cyan-400/50 bg-[#08131b] text-sky-100 shadow-2xl"
          >
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-cyan-500/30 px-4 py-3">
              <div>
                <h2 className="font-chronicle text-base font-bold text-cyan-200">
                  双层旋转工程蓝图 (800×600)
                </h2>
                <p className="text-[11px] text-sky-300/80">
                  拖动青色 1968 深层矿井叠图并顺时针旋转至 90°，与 1998 表层「旧变电站十字锚点 (420, 310)」精准重合以解锁零号泵房！
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBlueprintOpen(false)}
                aria-label="关闭蓝图工作台"
                className="rounded-lg border border-cyan-500/40 p-1.5 text-cyan-200 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-4 space-y-3">
              {(!state.blueprint.hasSurfaceMap1998 || !state.blueprint.hasDeepMap1968) && (
                <div className="rounded-xl border border-amber-400/50 bg-amber-950/40 px-3 py-2 text-xs text-amber-200">
                  ⚠ 尚缺图纸：{!state.blueprint.hasSurfaceMap1998 && '【1998 表层站台图（候车厅勘查获取）】'}{' '}
                  {!state.blueprint.hasDeepMap1968 && '【1968 深层矿井图（信号塔表层合闸→深层开保险柜获取）】'}
                </div>
              )}

              {/* 800 x 600 Dual-Layer Interactive SVG Canvas */}
              <div className="overflow-hidden rounded-xl border border-cyan-500/40 bg-[#050d14]">
                <svg
                  ref={svgRef}
                  viewBox="0 0 800 600"
                  data-testid="blueprint-svg-canvas"
                  className="mx-auto block h-auto max-h-[58vh] w-full max-w-[780px] touch-none select-none"
                >
                  {/* Grid background */}
                  <defs>
                    <pattern id="p4-bp-grid" width="40" height="40" patternUnits="userSpaceOnUse">
                      <path d="M 40 0 L 0 0 0 40" fill="none" stroke="rgba(56,189,248,0.14)" strokeWidth="1" />
                    </pattern>
                  </defs>
                  <rect width="800" height="600" fill="url(#p4-bp-grid)" />

                  {/* Base Layer: 1998 Surface Station Map */}
                  <g opacity={state.blueprint.hasSurfaceMap1998 ? 1 : 0.35}>
                    <rect x="90" y="90" width="620" height="420" fill="none" stroke="#94a3b8" strokeWidth="2" />
                    <line x1="90" y1="210" x2="710" y2="210" stroke="#64748b" strokeDasharray="8 5" strokeWidth="2" />
                    <line x1="90" y1="400" x2="710" y2="400" stroke="#64748b" strokeDasharray="8 5" strokeWidth="2" />
                    <rect x="130" y="120" width="160" height="70" fill="rgba(148,163,184,0.12)" stroke="#cbd5e1" strokeWidth="1.5" />
                    <text x="210" y="160" textAnchor="middle" fill="#e2e8f0" fontSize="14">候车厅 (1998)</text>
                    <rect x="520" y="120" width="150" height="70" fill="rgba(148,163,184,0.12)" stroke="#cbd5e1" strokeWidth="1.5" />
                    <text x="595" y="160" textAnchor="middle" fill="#e2e8f0" fontSize="14">旧信号塔</text>
                    <text x="160" y="430" fill="#94a3b8" fontSize="13">1–4 号站台铁轨线</text>

                    {/* Target Substation Crosshair Anchor at (420, 310) */}
                    <g data-testid="blueprint-anchor-target">
                      <circle
                        cx="420"
                        cy="310"
                        r={state.blueprint.isAlignedUnlocked || previewAligned ? 24 : 16}
                        fill={state.blueprint.isAlignedUnlocked || previewAligned ? 'rgba(250,204,21,0.25)' : 'none'}
                        stroke={state.blueprint.isAlignedUnlocked || previewAligned ? '#facc15' : '#f8fafc'}
                        strokeWidth={state.blueprint.isAlignedUnlocked || previewAligned ? '3' : '1.8'}
                      />
                      <line x1="400" y1="310" x2="440" y2="310" stroke="#facc15" strokeWidth="2" />
                      <line x1="420" y1="290" x2="420" y2="330" stroke="#facc15" strokeWidth="2" />
                      <text x="450" y="305" fill="#fde68a" fontSize="13" fontWeight="700">
                        旧变电站十字锚点 (420, 310)
                      </text>
                    </g>
                  </g>

                  {/* Draggable + Rotatable 1968 Deep Mine Cyan Overlay */}
                  {state.blueprint.hasDeepMap1968 && (
                    <g
                      data-testid="blueprint-deep-overlay"
                      transform={`translate(${bpX}, ${bpY}) rotate(${bpRot})`}
                      opacity={bpOpacity}
                      onPointerDown={handleSvgPointerDown}
                      onPointerMove={handleSvgPointerMove}
                      onPointerUp={handleSvgPointerUp}
                      className="cursor-grab active:cursor-grabbing"
                    >
                      <rect
                        x="-140"
                        y="-100"
                        width="280"
                        height="200"
                        fill="rgba(34,211,238,0.12)"
                        stroke="#22d3ee"
                        strokeWidth="2.2"
                      />
                      <path d="M-140,0 L140,0 M0,-100 L0,100" stroke="#22d3ee" strokeDasharray="6 4" strokeWidth="1.5" />
                      <circle cx="0" cy="0" r="12" fill="rgba(34,211,238,0.35)" stroke="#67e8f9" strokeWidth="2" />
                      {/* Orientation North Arrow */}
                      <polygon points="0,-88 -10,-66 10,-66" fill="#22d3ee" />
                      <text x="16" y="-72" fill="#67e8f9" fontSize="12" fontWeight="700">1968 矿井叠层 (↑{bpRot}°)</text>
                      <text x="-126" y="84" fill="#a5f3fc" fontSize="11">零号泵房竖井通道</text>
                    </g>
                  )}

                  {/* Locked Golden Pulse Banner */}
                  {state.blueprint.isAlignedUnlocked && (
                    <g>
                      <rect x="230" y="20" width="340" height="40" rx="10" fill="rgba(250,204,21,0.22)" stroke="#facc15" strokeWidth="2" />
                      <text x="400" y="45" textAnchor="middle" fill="#fef08a" fontSize="16" fontWeight="700">
                        ✦ 零号泵房 · 坐标确认（已解锁入口）
                      </text>
                    </g>
                  )}
                </svg>
              </div>

              {/* Blueprint Interactive Controls */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-cyan-500/30 bg-[#0b1b26] p-3 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={busy || !state.blueprint.hasDeepMap1968}
                    onClick={() => {
                      const nextRot = (bpRot + 90) % 360;
                      setBpRot(nextRot);
                      void handleAlignCommit(bpX, bpY, nextRot, bpOpacity);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/60 bg-cyan-500/20 px-3 py-1.5 font-bold text-cyan-200 cursor-pointer disabled:opacity-40"
                  >
                    <RotateCw className="h-3.5 w-3.5" />
                    <span>顺时针旋转 90° (当前 {bpRot}°)</span>
                  </button>

                  <label className="inline-flex items-center gap-1.5">
                    <span>X</span>
                    <input
                      type="number"
                      aria-label="蓝图 X 坐标"
                      value={bpX}
                      onChange={(e) => setBpX(Number(e.target.value))}
                      className="w-16 rounded border border-cyan-500/40 bg-[#050d14] px-1.5 py-1 font-mono"
                    />
                  </label>
                  <label className="inline-flex items-center gap-1.5">
                    <span>Y</span>
                    <input
                      type="number"
                      aria-label="蓝图 Y 坐标"
                      value={bpY}
                      onChange={(e) => setBpY(Number(e.target.value))}
                      className="w-16 rounded border border-cyan-500/40 bg-[#050d14] px-1.5 py-1 font-mono"
                    />
                  </label>
                  <label className="inline-flex items-center gap-1.5">
                    <span>透明度 {Math.round(bpOpacity * 100)}%</span>
                    <input
                      type="range"
                      aria-label="蓝图叠层透明度"
                      min={0.1}
                      max={1}
                      step={0.05}
                      value={bpOpacity}
                      onChange={(e) => setBpOpacity(Number(e.target.value))}
                      className="w-24"
                    />
                  </label>
                </div>

                <button
                  type="button"
                  disabled={busy || !state.blueprint.hasSurfaceMap1998 || !state.blueprint.hasDeepMap1968}
                  onClick={() => void handleAlignCommit(bpX, bpY, bpRot, bpOpacity)}
                  className="inline-flex items-center gap-1 rounded-xl bg-amber-400 px-4 py-1.5 font-bold text-slate-950 cursor-pointer disabled:opacity-40"
                >
                  <Compass className="h-3.5 w-3.5" />
                  <span>校验并锁定坐标</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MemoryRedactionStamp Modal */}
      {redactOpen && state && (
        <div
          className="fixed inset-0 z-[82] flex items-center justify-center bg-black/80 p-3 backdrop-blur-xs"
          onClick={() => setRedactOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="记忆质押涂黑印章"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg space-y-3 rounded-2xl border-2 border-slate-500 bg-[#0e1116] p-5 text-slate-100 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-chronicle text-base font-bold">记忆质押涂黑印章</h2>
              <button
                type="button"
                onClick={() => setRedactOpen(false)}
                aria-label="关闭记忆质押"
                className="rounded p-1 hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs leading-relaxed text-slate-300">
              点击任意核心羁绊砸下不可撤销的黑色涂抹印章（永久变为 <code className="bg-black px-1">████████████</code>），换取即时生机。后端将立即清洗历史摘要，并在后续对话中冷静否认此人/此物存在过。
            </p>
            <div className="flex gap-2 text-xs">
              <button
                type="button"
                onClick={() => setRedactBenefit('lower_tide')}
                aria-pressed={redactBenefit === 'lower_tide'}
                className={`flex-1 rounded-lg border py-1.5 font-bold cursor-pointer ${
                  redactBenefit === 'lower_tide' ? 'border-sky-400 bg-sky-500/20 text-sky-200' : 'border-slate-700 text-slate-400'
                }`}
              >
                收益：全局潮位 -1 格
              </button>
              <button
                type="button"
                onClick={() => setRedactBenefit('force_critical')}
                aria-pressed={redactBenefit === 'force_critical'}
                className={`flex-1 rounded-lg border py-1.5 font-bold cursor-pointer ${
                  redactBenefit === 'force_critical' ? 'border-amber-400 bg-amber-500/20 text-amber-200' : 'border-slate-700 text-slate-400'
                }`}
              >
                收益：下次致命检定强制大成功
              </button>
            </div>

            <div className="space-y-2">
              {state.player.memoryBonds.map((b) => (
                <div
                  key={b.key}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-700 bg-slate-900/90 px-3 py-2 text-xs"
                >
                  <div>
                    <div className="text-[10px] text-slate-400">{b.category}</div>
                    <div className={b.redacted ? 'font-mono bg-black px-1.5 text-white' : 'font-semibold'}>
                      {b.redacted ? '████████████' : b.label}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busy || b.redacted}
                    onClick={() => void handleRedact(b.key)}
                    className="rounded-lg bg-red-800 px-3 py-1 text-[11px] font-bold text-white hover:bg-red-700 cursor-pointer disabled:bg-slate-800 disabled:text-slate-500"
                  >
                    {b.redacted ? '已永久抹除' : '砸印涂黑'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 3-Ending Settlement Overlay */}
      {state?.ending && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={state.ending.title}
          className="fixed inset-0 z-[85] flex items-center justify-center bg-black/88 p-4 backdrop-blur-sm"
        >
          <div className="max-h-[94dvh] overflow-y-auto w-full max-w-xl space-y-4 rounded-3xl border-2 border-sky-400/70 bg-[#08131b] p-6 text-sky-100 shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <span className="rounded-full bg-sky-400 px-3 py-0.5 text-xs font-bold text-slate-950">
                {state.ending.badge}
              </span>
              {state.ending.frozenClock && (
                <span className="rounded border border-red-500 bg-red-950 px-3 py-0.5 font-mono text-lg font-bold text-red-300">
                  {state.ending.frozenClock}
                </span>
              )}
            </div>
            <h2 className="font-chronicle text-2xl font-bold text-white">{state.ending.title}</h2>
            <PosterButton state={state} />
            <p className="text-sm leading-relaxed text-sky-100/90">{state.ending.epilogue}</p>
            <ul className="space-y-1.5 rounded-xl border border-sky-500/30 bg-[#050d14] p-3 text-xs text-sky-200/90">
              {state.ending.butterflyDossier.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => void startSession(difficulty)}
                className="rounded-xl border border-sky-400/50 px-4 py-2 text-xs font-bold text-sky-200 cursor-pointer"
              >
                重新挑战第四站台
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl bg-sky-400 px-4 py-2 text-xs font-bold text-slate-950 cursor-pointer"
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
