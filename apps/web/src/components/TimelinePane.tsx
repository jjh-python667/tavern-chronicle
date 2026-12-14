import { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  Bot,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Compass,
  Ear,
  Edit3,
  GitBranch,
  HeartPulse,
  HelpCircle,
  Image as ImageIcon,
  MapPin,
  Map as MapIcon,
  Maximize2,
  Megaphone,
  MessageCircle,
  Minimize2,
  MoreHorizontal,
  PanelLeft,
  PanelRight,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Square,
  Target,
  Users,
  Vote,
  WifiOff,
  X,
  Zap
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { AmbientControl } from './AmbientControl';
import { ClockDial } from './ClockDial';
import { DiceStageOverlay } from './DiceStageOverlay';
import { PartyPollBar } from './PartyPollBar';
import { SceneStageBanner } from './SceneStageBanner';
import { TutorialQuestHud } from './TutorialQuestHud';
import { ChronicleProse } from './ChronicleProse';
import { EventBadgeCard } from './TimelineEventCard';

const ExplorationMap = lazy(() => import('./ExplorationMap').then((m) => ({ default: m.ExplorationMap })));
const TacticalTable = lazy(() => import('./TacticalTable').then((m) => ({ default: m.TacticalTable })));
import { buildBeginnerActionOptions } from '../utils/beginnerGuide';
import { compressImageFileToDataUrl } from '../utils/imageCompress';
import { playUiSoftTapSfx } from '../utils/sfx';

export function TimelinePane({
  leftRailOpen = false,
  rightRailOpen = false,
  zenMode = false,
  onToggleLeftRail,
  onToggleRightRail,
  onToggleZenMode,
  onOpenRightBranchTab,
  onOpenRecap,
  onOpenModules,
  onOpenSettings
}: {
  leftRailOpen?: boolean;
  rightRailOpen?: boolean;
  zenMode?: boolean;
  onToggleLeftRail?: () => void;
  onToggleRightRail?: () => void;
  onToggleZenMode?: () => void;
  onOpenRightBranchTab?: () => void;
  onOpenRecap?: () => void;
  onOpenModules?: () => void;
  onOpenSettings?: () => void;
} = {}) {
  const {
    campaignState,
    viewMode,
    settings,
    seatSession,
    onlineMembers,
    isStreaming,
    turnStage,
    streamingText,
    streamingEvents,
    remoteTurnStage,
    remoteStreamingText,
    wsStatus,
    wsSyncStatus,
    reconnectRealtimeNow,
    turnSpotlight,
    tableReactions,
    setTurnSpotlight,
    errorBanner,
    gmDraft,
    isDrafting,
    beginnerMode,
    activePoll,
    typingMembers,
    composerDrafts,
    setComposerDraft,
    sendTyping,
    abortActiveStream,
    clearError,
    clearGmDraft,
    sendTurn,
    swipeRevision,
    selectNarration,
    forkBranch,
    requestGmDraft,
    publishGmNarration,
    requestCheck,
    shareHandout,
    changeScene,
    burnLuck,
    editNarration,
    editEventText
  } = useAppStore();
  const [mapOpen, setMapOpen] = useState(false);
  const [exploreOpen, setExploreOpen] = useState(false);
  const [pollComposerOpen, setPollComposerOpen] = useState(false);
  const [offlineDemoDismissed, setOfflineDemoDismissed] = useState(false);
  const activeCampaignKey = campaignState?.campaign.id ?? '_default';
  const input = composerDrafts[activeCampaignKey] ?? '';
  const setInput = (next: string | ((prev: string) => string)) => {
    const resolved = typeof next === 'function' ? next(useAppStore.getState().composerDrafts[activeCampaignKey] ?? '') : next;
    setComposerDraft(activeCampaignKey, resolved);
  };
  const [whisperTargetSeatId, setWhisperTargetSeatId] = useState('');
  const [gmHint, setGmHint] = useState('');
  const [gmText, setGmText] = useState('');
  const [gmTargetSeatId, setGmTargetSeatId] = useState('');

  // Phase 3 & P0/P1 Layout Controls
  const [kpExpanded, setKpExpanded] = useState(false);
  const [openTurnMenuId, setOpenTurnMenuId] = useState<string | null>(null);
  const [kpTab, setKpTab] = useState<'draft' | 'check' | 'handout'>('draft');
  const [reqTargetSeatId, setReqTargetSeatId] = useState('all');
  const [reqSkillName, setReqSkillName] = useState('侦查');
  const [reqDifficulty, setReqDifficulty] = useState<'regular' | 'hard' | 'extreme'>('regular');
  const [reqReason, setReqReason] = useState('');

  const [handoutTitle, setHandoutTitle] = useState('');
  const [handoutCaption, setHandoutCaption] = useState('');
  const [handoutTargetSeatId, setHandoutTargetSeatId] = useState('');
  const [handoutImageDataUrl, setHandoutImageDataUrl] = useState<string | null>(null);
  const [handoutError, setHandoutError] = useState<string | null>(null);
  const [lightboxHandout, setLightboxHandout] = useState<{
    title: string;
    caption?: string;
    imageDataUrl?: string | null;
  } | null>(null);

  const [sceneEditorOpen, setSceneEditorOpen] = useState(false);
  const [sceneLocation, setSceneLocation] = useState('');
  const [sceneTime, setSceneTime] = useState('');
  const [sceneTension, setSceneTension] = useState('平静');
  const [sceneBackdrop, setSceneBackdrop] = useState<string | null | undefined>(undefined);

  const [editingNarrationId, setEditingNarrationId] = useState<string | null>(null);
  const [editingNarrationText, setEditingNarrationText] = useState('');
  const [narrationSaveBusy, setNarrationSaveBusy] = useState(false);

  const [isNearBottom, setIsNearBottom] = useState(true);
  const [choicesExpanded, setChoicesExpanded] = useState(true);
  const [selectedBeginnerOptId, setSelectedBeginnerOptId] = useState<string | null>(null);
  const nearBottomRef = useRef(true);
  const readingAnchorRef = useRef<{ revId: string; deltaTop: number } | null>(null);
  const prevBeginnerModeRef = useRef(beginnerMode);
  const typingIdleRef = useRef<number | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const captureReadingAnchor = () => {
    const container = scrollContainerRef.current;
    if (!container) return;
    const containerTop = container.getBoundingClientRect().top;
    const nodes = container.querySelectorAll<HTMLElement>('[data-rev-id]');
    for (const node of nodes) {
      const rect = node.getBoundingClientRect();
      if (rect.bottom > containerTop + 8) {
        const revId = node.dataset.revId;
        if (revId) {
          readingAnchorRef.current = { revId, deltaTop: rect.top - containerTop };
        }
        return;
      }
    }
  };

  // Preserve reading anchor (and composer draft via store) smoothly when toggling Beginner <-> Veteran mode
  useLayoutEffect(() => {
    if (prevBeginnerModeRef.current === beginnerMode) return;
    prevBeginnerModeRef.current = beginnerMode;
    const container = scrollContainerRef.current;
    if (!container) return;
    if (nearBottomRef.current) {
      container.scrollTop = container.scrollHeight;
      return;
    }
    const anchor = readingAnchorRef.current;
    if (!anchor) return;
    const target = container.querySelector<HTMLElement>(`[data-rev-id="${anchor.revId}"]`);
    if (target) {
      const containerTop = container.getBoundingClientRect().top;
      const currentDelta = target.getBoundingClientRect().top - containerTop;
      container.scrollTop += currentDelta - anchor.deltaTop;
    }
  }, [beginnerMode]);

  const scrollToBottom = (behavior: ScrollBehavior = 'smooth') => {
    nearBottomRef.current = true;
    setIsNearBottom(true);
    bottomRef.current?.scrollIntoView({ behavior });
  };

  useEffect(() => {
    if (nearBottomRef.current) {
      bottomRef.current?.scrollIntoView({ behavior: isStreaming ? 'auto' : 'smooth' });
    }
  }, [campaignState?.timeline.length, streamingText, streamingEvents.length, isStreaming]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(44, Math.min(el.scrollHeight, 144))}px`;
  }, [input]);

  useEffect(() => {
    if (gmDraft) {
      setGmText(gmDraft.draftText);
      setKpExpanded(true);
    }
  }, [gmDraft]);


  useEffect(() => {
    if (!openTurnMenuId && !lightboxHandout) return;
    const onPointerDown = (e: MouseEvent) => {
      const el = e.target as HTMLElement | null;
      if (!el?.closest('[data-turn-menu]')) {
        setOpenTurnMenuId(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.isComposing) {
        if (lightboxHandout) setLightboxHandout(null);
        else setOpenTurnMenuId(null);
      }
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [openTurnMenuId, lightboxHandout]);

  useEffect(() => {
    return () => {
      if (typingIdleRef.current !== null) clearTimeout(typingIdleRef.current);
    };
  }, []);

  const acceptCheckRequest = useCallback((skillName: string, difficulty?: string) => {
    const diffFlag = difficulty === 'hard' ? ' 困难' : difficulty === 'extreme' ? ' 极难' : '';
    void sendTurn({ input: `/rc ${skillName}${diffFlag}` });
  }, [sendTurn]);
  const handlePushRoll = useCallback((skillName: string) => {
    void sendTurn({ input: `/rc ${skillName} 孤注一掷` });
  }, [sendTurn]);

  if (!campaignState) {
    return <main className="flex-1 flex items-center justify-center text-sm text-[var(--text-muted)]">正在加载战役时间线...</main>;
  }

  const { campaign, branches, timeline, activeBranch, seats, projectedState } = campaignState;
  const gmSeat = seats.find((s) => s.role === 'gm');
  const selfSeatId = seatSession?.seat.id ?? gmSeat?.id ?? '';
  const whisperCandidates = seats.filter((s) => s.id !== selfSeatId);
  const showHumanGmCopilot = !seatSession && viewMode === 'gm_debug';
  const playerTargetSeats = seats.filter((s) => s.role === 'player' || s.role === 'ai_npc');

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const text = input.trim();
    if (!text || isStreaming) return;
    if (whisperTargetSeatId) {
      const target = seats.find((s) => s.id === whisperTargetSeatId);
      if (target) {
        const ok = await sendTurn({
          directCommand: {
            actionType: 'WHISPER',
            seatRole: !seatSession && (campaign.mode === 'human_gm' || viewMode === 'gm_debug') ? 'gm' : 'player',
            payload: {
              senderSeatId: 'self',
              senderName: 'self',
              targetSeatId: target.id,
              targetName: target.name,
              text
            }
          }
        });
        if (ok) setInput('');
        return;
      }
    }
    const ok = await sendTurn({ input: text });
    if (ok) setInput('');
  };

  const isDnd = campaign.rulesetPackId === 'dnd5e-subset';
  const selfActorId = seatSession?.seat.actorId ?? Object.keys(projectedState.investigators)[0] ?? null;
  const beginnerOptions = beginnerMode ? buildBeginnerActionOptions(campaignState, selfActorId) : [];
  const selectedBeginnerOpt = selectedBeginnerOptId
    ? beginnerOptions.find((o) => o.id === selectedBeginnerOptId) ?? null
    : null;
  const publicClocks = (projectedState.clocks ?? []).filter((c) => c.visibility === 'public');
  const singlePublicClock = publicClocks.length === 1 ? publicClocks[0] : null;
  const didFirstAction = timeline.length > 1;
  const notifyTyping = (nextText: string) => {
    if (typingIdleRef.current !== null) {
      clearTimeout(typingIdleRef.current);
      typingIdleRef.current = null;
    }
    if (nextText.trim().length > 0) {
      sendTyping(true);
      typingIdleRef.current = window.setTimeout(() => {
        sendTyping(false);
        typingIdleRef.current = null;
      }, 2500);
    } else {
      sendTyping(false);
    }
  };
  const quickChips = isDnd
      ? [
          { label: '/rc 察觉', run: '/rc 察觉' },
          { label: '/atk', insert: '/atk 武器攻击 +4 1d8+2 AC12 ' },
          { label: '/save', insert: '/save 敏捷 12 ' },
          { label: '/cast', insert: '/cast 1 ' },
          { label: '/rest', insert: '/rest short 1 ' },
          { label: '/rc 调查', run: '/rc 调查' },
          { label: '/rc 隐匿 优势', run: '/rc 隐匿 优势' },
          { label: '/r 1d20', run: '/r 1d20' },
          { label: '/fact ', insert: '/fact ' }
        ]
      : [
          { label: '/rc 侦查', run: '/rc 侦查' },
          { label: '/atk', insert: '/atk ' },
          { label: '/heal', insert: '/heal 急救 ' },
          { label: '/grow', insert: '/grow ' },
          { label: '/rc 聆听', run: '/rc 聆听' },
          { label: '/sc 1/1d6', run: '/sc 1/1d6 面对未知异常' },
          { label: '/r 1d100', run: '/r 1d100' },
          { label: '/fact ', insert: '/fact ' }
        ];

  const useQuickCommand = (chip: typeof quickChips[number]) => {
    if (chip.run) {
      void sendTurn({ input: chip.run });
    } else if (chip.insert) {
      const prefix = chip.insert;
      setInput(prev => prev.startsWith(prefix) ? prev : prefix + prev);
      textareaRef.current?.focus();
    }
  };

  return (
    <main className="relative flex-1 flex flex-col min-w-0 min-h-0 bg-[var(--bg-app)]">
      {/* Unified Single-Row Scene Header & Rail Toggles */}
      <div className="shrink-0 border-b border-[var(--border)] bg-[var(--bg-panel)]/90 px-3 sm:px-5 py-1.5">
        <div className="scene-toolbar max-w-[780px] mx-auto flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5 min-w-0 flex-1 overflow-hidden">
            {onToggleLeftRail && (
              <button
                type="button"
                onClick={onToggleLeftRail}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] font-medium cursor-pointer shrink-0 ${
                  leftRailOpen
                    ? 'border-[var(--accent)]/60 bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
                }`}
                title="展开或收起左侧资料栏（世界书 / 线索 / 纪要）"
              >
                <PanelLeft className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">资料</span>
              </button>
            )}
            <MapPin className="w-3.5 h-3.5 text-[var(--accent)] shrink-0 hidden sm:inline" />
            <span
              className="font-semibold text-[var(--text-main)] truncate min-w-[72px]"
              title={`${projectedState.scene.location} · ${projectedState.scene.time} · ${projectedState.scene.tension}`}
            >
              {projectedState.scene.location}
            </span>
            <span className="px-1.5 py-0.5 rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] text-[10px] text-[var(--warning)] truncate max-w-[100px] hidden 2xl:inline-block shrink-0">
              {projectedState.scene.tension}
            </span>
            {singlePublicClock && (
              <div
                className="hidden sm:inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--bg-input)] pl-0.5 pr-2 py-0.5 shrink-0"
                title={`${singlePublicClock.title} (${singlePublicClock.current}/${singlePublicClock.max})`}
              >
                <ClockDial current={singlePublicClock.current} max={singlePublicClock.max} size={18} title={singlePublicClock.title} />
                <span className="text-[10px] text-[var(--text-muted)] truncate max-w-[84px] hidden 2xl:inline">
                  {singlePublicClock.title}
                </span>
                <span className="font-mono text-[10px] font-semibold text-[var(--accent)]">
                  {singlePublicClock.current}/{singlePublicClock.max}
                </span>
              </div>
            )}
            {onOpenRightBranchTab && branches.length > 1 && (
              <button
                type="button"
                onClick={onOpenRightBranchTab}
                className="hidden lg:inline-flex items-center gap-1 px-2 py-0.5 rounded-full border border-[var(--border)] bg-[var(--bg-input)] hover:border-[var(--accent)] text-[10px] text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer max-w-[100px] shrink-0"
                title="查看或切换时间线分支"
              >
                <GitBranch className="w-3 h-3 text-[var(--accent)] shrink-0" />
                <span className="truncate">{activeBranch.name}</span>
              </button>
            )}
          </div>

          <div className="scene-controls flex items-center gap-1 shrink-0">
            <div className="inline-flex items-center rounded-md border border-[var(--border)] bg-[var(--bg-input)] p-0.5">
              {(campaignState.explorationLocations?.length ?? 0) > 0 && (
                <button
                  type="button"
                  aria-expanded={exploreOpen}
                  onClick={() => {
                    setExploreOpen((v) => !v);
                    if (!exploreOpen) setMapOpen(false);
                  }}
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] cursor-pointer text-[var(--text-muted)] hover:text-[var(--text-main)] aria-expanded:bg-[var(--accent-soft)] aria-expanded:text-[var(--accent)] aria-expanded:font-medium"
                  title="展开或收起可视化探索地点连线图"
                >
                  <Compass size={13} />
                  <span className="hidden sm:inline">探索图</span>
                </button>
              )}
              <button
                type="button"
                aria-expanded={mapOpen}
                onClick={() => {
                  setMapOpen((v) => !v);
                  if (!mapOpen) setExploreOpen(false);
                }}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] cursor-pointer text-[var(--text-muted)] hover:text-[var(--text-main)] aria-expanded:bg-[var(--accent-soft)] aria-expanded:text-[var(--accent)] aria-expanded:font-medium"
                title="展开或收起 2D 战术地图"
              >
                <MapIcon size={13} />
                <span className="hidden sm:inline">战术图</span>
                {!mapOpen && projectedState.tacticalMap && <span className="rounded-full size-1.5 bg-[var(--success)]" />}
              </button>
            </div>
            <AmbientControl
              location={projectedState.scene.location}
              tension={projectedState.scene.tension}
              campaignName={campaign.name}
            />
            {!seatSession && (
              <button
                type="button"
                onClick={() => {
                  if (!sceneEditorOpen) {
                    setSceneLocation(projectedState.scene.location);
                    setSceneTime(projectedState.scene.time);
                    setSceneTension(projectedState.scene.tension);
                    setSceneBackdrop(projectedState.scene.backdropDataUrl ?? null);
                  }
                  setSceneEditorOpen((v) => !v);
                }}
                className="px-2 py-1 rounded-md border border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] text-[11px] cursor-pointer hidden sm:inline-flex"
                title="编辑当前地点、时间与氛围"
              >
                场景
              </button>
            )}
            {onToggleZenMode && (
              <button
                type="button"
                onClick={onToggleZenMode}
                aria-pressed={zenMode}
                className={`hidden lg:inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] font-medium cursor-pointer shrink-0 transition-colors ${
                  zenMode
                    ? 'border-[var(--accent)]/65 bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
                }`}
                title={zenMode ? '退出沉浸阅读（恢复两侧栏）' : '一键进入沉浸阅读（收起左右侧栏，专注剧场正文）'}
              >
                {zenMode ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                <span className="hidden xl:inline">{zenMode ? '还原' : '沉浸'}</span>
              </button>
            )}
            {onToggleRightRail && (
              <button
                type="button"
                onClick={onToggleRightRail}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] font-medium cursor-pointer shrink-0 ${
                  rightRailOpen
                    ? 'border-[var(--accent)]/60 bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
                }`}
                title="展开或收起右侧跑团工具箱（角色卡 / 骰盘 / 分支）"
              >
                <PanelRight className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">桌面</span>
                {projectedState.initiative?.active && (
                  <span className="w-1.5 h-1.5 rounded-full bg-[var(--danger)] animate-pulse" />
                )}
              </button>
            )}
          </div>
        </div>

        {sceneEditorOpen && !seatSession && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!sceneLocation.trim() || !sceneTime.trim()) return;
              const ok = await changeScene({
                location: sceneLocation.trim(),
                time: sceneTime.trim(),
                tension: sceneTension.trim() || '平静',
                ...(sceneBackdrop !== undefined ? { backdropDataUrl: sceneBackdrop } : {})
              });
              if (ok) setSceneEditorOpen(false);
            }}
            className="max-w-[780px] mx-auto mt-2 pt-2 border-t border-[var(--border)]/60 flex flex-wrap items-center gap-2 text-xs"
          >
            <input
              type="text"
              placeholder="地点"
              value={sceneLocation}
              onChange={(e) => setSceneLocation(e.target.value)}
              className="flex-1 min-w-[130px] rounded border border-[var(--border)] bg-[var(--bg-input)] px-2 py-1"
            />
            <input
              type="text"
              placeholder="时间"
              value={sceneTime}
              onChange={(e) => setSceneTime(e.target.value)}
              className="w-36 rounded border border-[var(--border)] bg-[var(--bg-input)] px-2 py-1"
            />
            <input
              type="text"
              placeholder="氛围（如：紧绷/诡谲/战斗）"
              value={sceneTension}
              onChange={(e) => setSceneTension(e.target.value)}
              className="w-36 rounded border border-[var(--border)] bg-[var(--bg-input)] px-2 py-1"
            />
            <label className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] cursor-pointer">
              <ImageIcon className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span>{sceneBackdrop ? '换底图' : '场景底图'}</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (!f) return;
                  try {
                    const dataUrl = await compressImageFileToDataUrl(f, { maxWidth: 1280, maxHeight: 720, quality: 0.8 });
                    setSceneBackdrop(dataUrl);
                  } catch {
                    // ignore invalid image
                  }
                }}
              />
            </label>
            {sceneBackdrop && (
              <button
                type="button"
                onClick={() => setSceneBackdrop(null)}
                className="px-2 py-1 rounded border border-[var(--border)] text-[var(--danger)] hover:border-[var(--danger)] cursor-pointer"
              >
                清除底图
              </button>
            )}
            <button
              type="submit"
              disabled={isStreaming}
              className="px-3 py-1 rounded bg-[var(--accent)] text-[var(--accent-fg)] font-semibold cursor-pointer disabled:opacity-40"
            >
              应用场景
            </button>
          </form>
        )}
      </div>

      {/* Multi-Clock Strip (only when 2+ public clocks exist, or on mobile for single clock) */}
      {publicClocks.length > 0 && (
        <div
          className={`shrink-0 border-b border-[var(--border)] bg-[var(--bg-elevated)]/45 px-3 sm:px-5 py-1 ${
            singlePublicClock ? 'sm:hidden' : ''
          }`}
        >
          <div className="max-w-[780px] mx-auto flex flex-wrap items-center gap-2.5 text-xs">
            {publicClocks.map((clk) => (
              <div
                key={clk.id}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--bg-panel)] pl-1 pr-2.5 py-0.5"
                title={`${clk.title} (${clk.current}/${clk.max})`}
              >
                <ClockDial current={clk.current} max={clk.max} size={20} title={clk.title} />
                <span className="text-[11px] font-medium text-[var(--text-main)]">{clk.title}</span>
                <span className="font-mono text-[10px] font-semibold text-[var(--accent)]">
                  {clk.current}/{clk.max}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <Suspense fallback={null}>
        {exploreOpen && <ExplorationMap onClose={() => setExploreOpen(false)} />}
        {mapOpen && <TacticalTable key={activeBranch.id} state={campaignState} />}
      </Suspense>
      <DiceStageOverlay />

      {/* Restrained Non-Blocking Sync & Reconnect Strip */}
      {(wsStatus === 'reconnecting' || wsSyncStatus !== 'idle') && (
        <div className="mx-auto w-full max-w-[780px] px-3 sm:px-6 pt-2">
          {wsStatus === 'reconnecting' || wsSyncStatus === 'reconnecting' ? (
            <div className="rounded-lg border border-[var(--warning)]/55 bg-[var(--warning)]/12 px-3 py-1.5 text-xs text-[var(--warning)] flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 min-w-0">
                <WifiOff className="w-3.5 h-3.5 shrink-0 animate-pulse" />
                <span className="truncate">连接恢复中…（网络恢复或切回前台后将自动增量补拉）</span>
              </span>
              <button
                type="button"
                onClick={reconnectRealtimeNow}
                className="px-2 py-0.5 rounded-md border border-[var(--warning)]/60 bg-[var(--warning)]/15 hover:bg-[var(--warning)]/25 text-[11px] font-semibold shrink-0 cursor-pointer"
              >
                立即重连
              </button>
            </div>
          ) : wsSyncStatus === 'syncing' ? (
            <div className="rounded-lg border border-[var(--info)]/45 bg-[var(--info)]/10 px-3 py-1.5 text-xs text-[var(--info)] flex items-center gap-2">
              <RefreshCw className="w-3.5 h-3.5 shrink-0 animate-spin" />
              <span>正在同步缺失事件…</span>
            </div>
          ) : (
            <div className="rounded-lg border border-[var(--success)]/45 bg-[var(--success)]/10 px-3 py-1.5 text-xs text-[var(--success)] flex items-center gap-2">
              <Check className="w-3.5 h-3.5 shrink-0" />
              <span>已同步最新桌况</span>
            </div>
          )}
        </div>
      )}

      {/* Quiet Turn-0 Offline Demo Notice (auto-retires after the player's first move; TopBar always shows model status) */}
      {!seatSession && settings?.provider === 'mock' && !offlineDemoDismissed && !didFirstAction && (
        <div className="mx-auto w-full max-w-[780px] px-3 sm:px-6 pt-2">
          <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-panel)]/90 px-3 py-1.5 text-[11px] flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[var(--text-muted)] min-w-0">
              <Sparkles className="w-3 h-3 text-[var(--accent)] shrink-0" />
              <span className="font-medium text-[var(--text-main)] shrink-0">内置剧本引擎</span>
              <span className="truncate">可直接开玩，也可随时接入 DeepSeek 等大模型解锁即兴长记忆</span>
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              {onOpenSettings && (
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="px-2 py-0.5 rounded-md border border-[var(--accent)]/50 bg-[var(--accent-soft)] text-[var(--accent)] font-medium hover:brightness-110 cursor-pointer"
                >
                  接入模型
                </button>
              )}
              <button
                type="button"
                onClick={() => setOfflineDemoDismissed(true)}
                aria-label="收起离线演示提示"
                className="p-0.5 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Error Banner */}
      {errorBanner && (
        <div className="mx-auto w-full max-w-[780px] px-3 sm:px-6 pt-3">
          <div className="rounded-lg border border-[var(--danger)]/60 bg-[var(--danger)]/10 px-3 py-2 text-xs text-[var(--danger)] flex items-center justify-between gap-2">
            <span>{errorBanner}</span>
            <button type="button" onClick={clearError} className="underline cursor-pointer shrink-0">
              关闭
            </button>
          </div>
        </div>
      )}

      {/* Timeline Messages */}
      <div
        ref={scrollContainerRef}
        onScroll={(e) => {
          const el = e.currentTarget;
          const near = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
          nearBottomRef.current = near;
          if (near !== isNearBottom) {
            setIsNearBottom(near);
          }
          if (!near) {
            captureReadingAnchor();
          }
        }}
        className="chronicle-stage-bg flex-1 overflow-y-auto px-3 sm:px-6 py-4 space-y-5"
      >
        <SceneStageBanner
          campaignName={campaign.name}
          rulesetPackId={campaign.rulesetPackId}
          location={projectedState.scene.location}
          time={projectedState.scene.time}
          tension={projectedState.scene.tension}
          backdropDataUrl={projectedState.scene.backdropDataUrl}
          canEditScene={!seatSession}
          onOpenSceneEditor={() => {
            setSceneLocation(projectedState.scene.location);
            setSceneTime(projectedState.scene.time);
            setSceneTension(projectedState.scene.tension);
            setSceneBackdrop(projectedState.scene.backdropDataUrl ?? null);
            setSceneEditorOpen(true);
          }}
        />

        {campaignState.isTutorial && (
          <TutorialQuestHud
            onOpenExploreMap={() => setExploreOpen(true)}
            onOpenRecap={onOpenRecap}
            onOpenModules={onOpenModules}
          />
        )}

        {(() => {
          const activeInv = selfActorId ? projectedState.investigators[selfActorId] : undefined;
          const isDark = Boolean(projectedState.sceneDarkness && !projectedState.illuminated);
          const hasGearBonus = Boolean(activeInv?.pendingBonusDie);
          const omen = projectedState.omenTension ?? 0;
          if (!isDark && !hasGearBonus && omen < 4) return null;
          return (
            <div className="max-w-[780px] mx-auto flex flex-wrap items-center gap-1.5 text-[11px]">
              {isDark && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-[var(--warning)]/55 bg-[var(--warning)]/12 text-[var(--warning)] font-medium">
                  🌑 场景昏暗 · 视觉类检定受阻（使用右侧照明道具可驱散并提振势头）
                </span>
              )}
              {hasGearBonus && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-[var(--accent)]/55 bg-[var(--accent-soft)] text-[var(--accent)] font-medium">
                  ✨ 已备好 1 枚道具奖励骰 · 下次检定自动生效
                </span>
              )}
              {omen >= 4 && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-violet-400/50 bg-violet-500/12 text-violet-300 font-medium">
                  🔥 预兆张力 {omen}/6 · {omen >= 5 ? '风暴将至，随时触发命运转折！' : '暗流渐起'}
                </span>
              )}
            </div>
          );
        })()}

        {timeline.map((item, turnIdx) => {
          const { revision, events, activeNarration, narrations } = item;
          if (!activeNarration && events.length && events.every(e => e.eventType.startsWith('MAP_') || e.eventType === 'TACTICAL_MAP_SET')) return null;
          const activeIdx = activeNarration ? narrations.findIndex((n) => n.id === activeNarration.id) : -1;
          const menuOpen = openTurnMenuId === revision.id;
          const isLatestTurn = turnIdx === timeline.length - 1;

          return (
            <div key={revision.id} data-rev-id={revision.id} className="space-y-2.5 max-w-[780px] mx-auto">
              {/* Committed Structured Events */}
              {events.map((ev) => (
                <EventBadgeCard
                  key={ev.id}
                  ev={ev}
                  isLatestTurn={isLatestTurn}
                  canEdit={!seatSession}
                  isStreaming={isStreaming}
                  beginnerMode={beginnerMode}
                  investigators={projectedState.investigators}
                  seatActorId={seatSession?.seat.actorId ?? null}
                  onEditEvent={editEventText}
                  onBurnLuck={burnLuck}
                  onPushRoll={handlePushRoll}
                  onAcceptCheckRequest={acceptCheckRequest}
                  onPreviewHandout={setLightboxHandout}
                />
              ))}

              {/* Active Narration Card with Swipe & Compact Turn Actions */}
              {activeNarration && (
                <div className="chronicle-beat-in group rounded-2xl border border-[var(--border)] bg-[var(--bg-panel)]/95 px-4 sm:px-6 py-4 sm:py-4.5 shadow-sm space-y-2.5">
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border)]/45 text-xs text-[var(--text-muted)]">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-6 h-6 rounded-full bg-[var(--accent-soft)] border border-[var(--accent)]/40 flex items-center justify-center text-[10px] font-bold text-[var(--accent)] shrink-0">
                        {campaign.rulesetPackId === 'dnd5e-subset' ? 'DM' : 'KP'}
                      </div>
                      <span className="font-semibold text-[var(--accent)] text-xs sm:text-sm truncate">
                        {campaign.rulesetPackId === 'dnd5e-subset' ? '地下城主' : '守密人'}
                      </span>
                      {!beginnerMode && (
                        <span className="font-mono text-[10px] opacity-65">#{revision.seqNo}</span>
                      )}
                    </div>

                    {!seatSession && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        {/* Swipe Navigator */}
                        {narrations.length > 1 && (
                          <div className="inline-flex items-center rounded-md border border-[var(--border)] bg-[var(--bg-elevated)]">
                            <button
                              type="button"
                              disabled={isStreaming || activeIdx <= 0}
                              onClick={() => selectNarration(revision.id, narrations[activeIdx - 1].id)}
                              className="p-1 disabled:opacity-35 hover:text-[var(--text-main)] cursor-pointer"
                              title="上一版叙事"
                            >
                              <ChevronLeft className="w-3.5 h-3.5" />
                            </button>
                            <span className="px-1.5 font-mono text-[11px]">
                              {activeIdx + 1}/{narrations.length}
                            </span>
                            <button
                              type="button"
                              disabled={isStreaming || activeIdx >= narrations.length - 1}
                              onClick={() => selectNarration(revision.id, narrations[activeIdx + 1].id)}
                              className="p-1 disabled:opacity-35 hover:text-[var(--text-main)] cursor-pointer"
                              title="下一版叙事"
                            >
                              <ChevronRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}

                        {revision.seqNo > 0 && (
                          <div className="relative" data-turn-menu>
                            <button
                              type="button"
                              onClick={() => setOpenTurnMenuId(menuOpen ? null : revision.id)}
                              className="p-1 rounded-md border border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
                              title="回合操作（编辑 / 重写旁白 / 分叉）"
                            >
                              <MoreHorizontal className="w-3.5 h-3.5" />
                            </button>
                            {menuOpen && (
                              <div className={`absolute right-0 mt-1 ${beginnerMode ? 'w-56' : 'w-40'} rounded-xl border border-[var(--border)] bg-[var(--bg-panel)] shadow-2xl py-1 text-xs z-30`}>
                                <button
                                  type="button"
                                  disabled={isStreaming}
                                  onClick={() => {
                                    setOpenTurnMenuId(null);
                                    setEditingNarrationId(activeNarration.id);
                                    setEditingNarrationText(activeNarration.content);
                                  }}
                                  className="w-full text-left px-3 py-1.5 hover:bg-[var(--bg-elevated)] flex items-start gap-2 cursor-pointer disabled:opacity-40"
                                >
                                  <Edit3 className="w-3.5 h-3.5 text-[var(--accent)] mt-0.5 shrink-0" />
                                  <div>
                                    <div>编辑本段旁白</div>
                                    {beginnerMode && (
                                      <div className="text-[10px] text-[var(--text-muted)]">只润色文字，不改变骰点</div>
                                    )}
                                  </div>
                                </button>
                                <button
                                  type="button"
                                  disabled={isStreaming}
                                  onClick={() => {
                                    setOpenTurnMenuId(null);
                                    void swipeRevision(revision.id);
                                  }}
                                  className="w-full text-left px-3 py-1.5 hover:bg-[var(--bg-elevated)] flex items-start gap-2 cursor-pointer disabled:opacity-40"
                                >
                                  <RefreshCw className="w-3.5 h-3.5 text-[var(--accent)] mt-0.5 shrink-0" />
                                  <div>
                                    <div>重写旁白 (Swipe)</div>
                                    {beginnerMode && (
                                      <div className="text-[10px] text-[var(--text-muted)]">锁死骰点结果，只让 AI 换一种写法</div>
                                    )}
                                  </div>
                                </button>
                                {revision.parentRevisionId && (
                                  <button
                                    type="button"
                                    disabled={isStreaming}
                                    onClick={() => {
                                      setOpenTurnMenuId(null);
                                      void forkBranch(revision.parentRevisionId!, `改行动分支 (自 Rev #${revision.seqNo - 1})`);
                                    }}
                                    className="w-full text-left px-3 py-1.5 hover:bg-[var(--bg-elevated)] flex items-start gap-2 cursor-pointer disabled:opacity-40"
                                  >
                                    <GitBranch className="w-3.5 h-3.5 text-[var(--info)] mt-0.5 shrink-0" />
                                    <div>
                                      <div>改行动分叉 (Fork)</div>
                                      {beginnerMode && (
                                        <div className="text-[10px] text-[var(--text-muted)]">退回上一回合另开平行线，原线保留</div>
                                      )}
                                    </div>
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {editingNarrationId === activeNarration.id ? (
                    <div className="space-y-2">
                      <textarea
                        rows={5}
                        value={editingNarrationText}
                        onChange={(e) => setEditingNarrationText(e.target.value)}
                        className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-input)] p-3 text-sm leading-relaxed"
                      />
                      <div className="flex justify-end gap-2 text-xs">
                        <button
                          type="button"
                          onClick={() => setEditingNarrationId(null)}
                          className="px-3 py-1 rounded-lg border border-[var(--border)] cursor-pointer"
                        >
                          取消
                        </button>
                        <button
                          type="button"
                          disabled={narrationSaveBusy || !editingNarrationText.trim()}
                          onClick={async () => {
                            setNarrationSaveBusy(true);
                            const ok = await editNarration(activeNarration.id, editingNarrationText);
                            setNarrationSaveBusy(false);
                            if (ok) setEditingNarrationId(null);
                          }}
                          className="px-3 py-1 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] font-semibold cursor-pointer disabled:opacity-40 inline-flex items-center gap-1"
                        >
                          <Check className="w-3.5 h-3.5" />
                          保存修改
                        </button>
                      </div>
                    </div>
                  ) : (
                    <ChronicleProse content={activeNarration.content} />
                  )}
                </div>
              )}
            </div>
          );
        })}

        {/* Live Streaming Preview (Self or Remote Teammate's AI Narration) */}
        {isStreaming ? (
          <div className="space-y-2.5 max-w-[780px] mx-auto">
            {streamingEvents.map((ev) => (
              <EventBadgeCard
                key={ev.id}
                ev={ev}
                isLatestTurn={true}
                canEdit={false}
                isStreaming={isStreaming}
                beginnerMode={beginnerMode}
                investigators={projectedState.investigators}
                seatActorId={seatSession?.seat.actorId ?? null}
                onEditEvent={editEventText}
                onBurnLuck={burnLuck}
                onPushRoll={handlePushRoll}
                onAcceptCheckRequest={acceptCheckRequest}
                onPreviewHandout={setLightboxHandout}
              />
            ))}
            <div className="rounded-2xl border border-[var(--accent)]/60 bg-[var(--bg-panel)] px-4 sm:px-6 py-4 space-y-2 shadow-sm">
              <div className="text-xs text-[var(--accent)] font-medium flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 min-w-0">
                  <span className="w-2 h-2 rounded-full bg-[var(--accent)] animate-pulse shrink-0" />
                  <span className="truncate">
                    ✦{' '}
                    {turnStage.label ||
                      (campaign.rulesetPackId === 'dnd5e-subset'
                        ? '地下城主组织语言中…'
                        : '守密人组织语言中…')}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={abortActiveStream}
                  className="px-2.5 py-1 rounded-md border border-[var(--danger)]/50 bg-[var(--danger)]/15 text-[var(--danger)] hover:bg-[var(--danger)]/25 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Square className="w-3 h-3 fill-current" />
                  停止生成
                </button>
              </div>
              <ChronicleProse
                content={
                  streamingText ||
                  (turnStage.stage === 'judging'
                    ? '正在比对角色技能、线索前置与规则检定条件…'
                    : '命运的丝线正在编织…')
                }
                isStreaming={true}
              />
            </div>
          </div>
        ) : remoteStreamingText || remoteTurnStage.stage !== 'idle' ? (
          <div className="max-w-[780px] mx-auto">
            <div className="rounded-2xl border border-[var(--info)]/55 bg-[var(--bg-panel)] px-4 sm:px-5 py-3.5 space-y-2">
              <div className="text-xs text-[var(--info)] font-medium flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[var(--info)] animate-pulse" />
                <span>
                  {remoteTurnStage.label || 'AI 主持人正在为全桌实时流式叙事…'}
                </span>
              </div>
              <ChronicleProse
                content={
                  remoteStreamingText ||
                  (remoteTurnStage.stage === 'judging'
                    ? '正在判定本轮行动与规则检定条件…'
                    : '等待主持人首字输出…')
                }
                isStreaming={true}
              />
            </div>
          </div>
        ) : null}
        {(() => {
          const totalDed = (projectedState.deductions ?? []).length;
          const solvedDed = (projectedState.solvedDeductionIds ?? []).length;
          const allMysteriesSolved = totalDed > 0 && solvedDed >= totalDed;
          const climaxClock = publicClocks.find((c) => c.current >= c.max);
          if (timeline.length <= 1 || (!allMysteriesSolved && !climaxClock) || !onOpenRecap) return null;
          return (
            <div className="chronicle-beat-in max-w-[780px] mx-auto rounded-2xl border border-[var(--accent)]/60 bg-gradient-to-br from-[var(--accent-soft)]/70 via-[var(--bg-panel)] to-[var(--bg-elevated)] p-4 flex flex-wrap items-center justify-between gap-3 shadow-md">
              <div className="space-y-1 min-w-0">
                <div className="text-sm font-bold text-[var(--accent)] inline-flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 shrink-0" />
                  <span>{allMysteriesSolved ? '本幕全部谜团已破译 · 谢幕时刻！' : `关键时钟「${climaxClock?.title}」已抵达终点`}</span>
                </div>
                <p className="text-xs text-[var(--text-muted)]">
                  你们已经走到本幕的高潮节点——随时可以查看全队桌游荣誉称号，并保存 1080px 典藏高光海报发群留念！
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenRecap}
                className="px-4 py-2 min-h-10 rounded-xl bg-[var(--accent)] text-[var(--accent-fg)] font-semibold text-xs hover:brightness-110 cursor-pointer shrink-0 shadow-xs"
              >
                🏆 查看结团称号与海报
              </button>
            </div>
          );
        })()}
        <div ref={bottomRef} />
      </div>

      {/* Scroll-to-latest Pill */}
      {!isNearBottom && (
        <div className="pointer-events-none w-full max-w-[780px] mx-auto px-3 sm:px-6 flex justify-end -mt-9 mb-2 z-20">
          <button
            type="button"
            onClick={() => scrollToBottom('smooth')}
            className="pointer-events-auto inline-flex items-center gap-1 px-3 py-1 rounded-full border border-[var(--accent)]/60 bg-[var(--bg-panel)]/95 text-[var(--accent)] shadow-lg text-xs font-medium cursor-pointer hover:brightness-110"
          >
            <ArrowDown className="w-3.5 h-3.5" />
            回到最新
          </button>
        </div>
      )}

      {/* Input Composer */}
      <div className="flex flex-col max-h-[calc(var(--app-vvh,100dvh)*0.46)] min-h-0 border-t border-[var(--border)] bg-[var(--bg-panel)] px-3 sm:px-5 pt-2 safe-bottom">
        <div className="w-full max-w-[780px] mx-auto space-y-1.5 overflow-y-auto min-h-0">
          {/* Live Tabletop Reactions & Turn Spotlight Bar */}
          {tableReactions.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              {tableReactions.map((r) => (
                <span
                  key={r.id}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border border-[var(--accent)]/45 bg-[var(--accent-soft)] text-[var(--text-main)] shadow-xs"
                >
                  <span>{r.emoji}</span>
                  <span className="font-semibold text-[var(--accent)]">{r.playerName}</span>
                  {r.label && <span className="text-[var(--text-muted)]">{r.label}</span>}
                </span>
              ))}
            </div>
          )}

          {(() => {
            const selfSeatId = seatSession?.seat.id ?? seats.find((s) => s.role === 'player')?.id;
            const init = projectedState.initiative;
            const activeInitEntry = init?.active ? init.entries[init.turnIndex] : null;
            const isMyInitTurn = Boolean(
              activeInitEntry &&
                ((seatSession?.seat.actorId && activeInitEntry.actorId === seatSession.seat.actorId) ||
                  (!seatSession && activeInitEntry.actorId === selfActorId))
            );
            const isMySpotlight = Boolean(turnSpotlight && selfSeatId && turnSpotlight.targetSeatId === selfSeatId);
            if (!turnSpotlight && !isMyInitTurn) return null;
            return (
              <div
                className={`rounded-lg border px-2.5 py-1 text-[11px] flex items-center justify-between gap-2 ${
                  isMySpotlight || isMyInitTurn
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                    : 'border-[var(--info)]/45 bg-[var(--info)]/10 text-[var(--info)]'
                }`}
              >
                <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
                  <Megaphone className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">
                    {isMySpotlight
                      ? `⚡ 主持人点名：现在轮到你行动了！${turnSpotlight?.note ? `（${turnSpotlight.note}）` : ''}`
                      : turnSpotlight
                        ? `当前行动焦点：${turnSpotlight.targetName}${turnSpotlight.note ? ` · ${turnSpotlight.note}` : ''}`
                        : `⚡ 先攻第 ${init?.round ?? 1} 轮：现在轮到「${activeInitEntry?.name}」行动！`}
                  </span>
                </span>
                {turnSpotlight && !seatSession && (
                  <button
                    type="button"
                    onClick={() => setTurnSpotlight(null)}
                    className="text-[10px] underline shrink-0 cursor-pointer opacity-80 hover:opacity-100"
                  >
                    取消点名
                  </button>
                )}
              </div>
            );
          })()}

          {showHumanGmCopilot && (
            <div className="rounded-xl border border-[var(--warning)]/40 bg-[var(--warning)]/5 overflow-hidden">
              <button
                type="button"
                onClick={() => setKpExpanded((v) => !v)}
                className="w-full px-3 py-2 flex items-center justify-between gap-2 text-xs hover:bg-[var(--warning)]/10 cursor-pointer"
              >
                <span className="font-semibold text-[var(--warning)] inline-flex items-center gap-1.5">
                  <Bot className="w-3.5 h-3.5" />
                  KP / DM 协作台（AI 副手 / 点名检定 / 发图片线索）
                  {(gmDraft || isDrafting) && (
                    <span className="px-1.5 py-0.2 rounded bg-[var(--warning)] text-black text-[10px] font-semibold">
                      {isDrafting ? '起草中' : '有草稿'}
                    </span>
                  )}
                </span>
                {kpExpanded ? (
                  <ChevronDown className="w-4 h-4 text-[var(--warning)]" />
                ) : (
                  <ChevronUp className="w-4 h-4 text-[var(--warning)]" />
                )}
              </button>

              {kpExpanded && (
                <div className="px-3 pb-3 pt-1 border-t border-[var(--warning)]/25 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--bg-input)] p-0.5 text-[11px]">
                      <button
                        type="button"
                        onClick={() => setKpTab('draft')}
                        className={`px-2.5 py-0.5 rounded-md cursor-pointer ${
                          kpTab === 'draft' ? 'bg-[var(--warning)] text-black font-semibold' : 'text-[var(--text-muted)]'
                        }`}
                      >
                        ✍️ 叙事/副手
                      </button>
                      <button
                        type="button"
                        onClick={() => setKpTab('check')}
                        className={`px-2.5 py-0.5 rounded-md cursor-pointer ${
                          kpTab === 'check' ? 'bg-[var(--warning)] text-black font-semibold' : 'text-[var(--text-muted)]'
                        }`}
                      >
                        🎯 点名检定
                      </button>
                      <button
                        type="button"
                        onClick={() => setKpTab('handout')}
                        className={`px-2.5 py-0.5 rounded-md cursor-pointer ${
                          kpTab === 'handout' ? 'bg-[var(--warning)] text-black font-semibold' : 'text-[var(--text-muted)]'
                        }`}
                      >
                        🖼️ 发图片线索
                      </button>
                    </div>
                  </div>

              {kpTab === 'draft' && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <select
                      value={gmTargetSeatId}
                      onChange={(e) => setGmTargetSeatId(e.target.value)}
                      className="rounded border border-[var(--border)] bg-[var(--bg-input)] px-2 py-0.5 text-[11px]"
                    >
                      <option value="">发布范围：全桌公开</option>
                      {playerTargetSeats.map((s) => (
                        <option key={s.id} value={s.id}>
                          仅私发给：{s.name}
                        </option>
                      ))}
                    </select>
                    {(gmDraft || gmText) && (
                      <button
                        type="button"
                        onClick={() => {
                          clearGmDraft();
                          setGmText('');
                        }}
                        className="text-[11px] text-[var(--text-muted)] hover:text-[var(--text-main)] underline cursor-pointer"
                      >
                        清空
                      </button>
                    )}
                  </div>

                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={gmHint}
                      onChange={(e) => setGmHint(e.target.value)}
                      placeholder="输入给 AI 副手的导演提示（可留空，如：描写走廊异响并提示做聆听检定）"
                      className="flex-1 rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-2.5 py-1.5 text-xs focus:outline-none focus:border-[var(--warning)]"
                    />
                    <button
                      type="button"
                      disabled={isDrafting}
                      onClick={() =>
                        void requestGmDraft(
                          gmHint.trim() || '请根据当前局势与秘密设定起草一段守密人叙事草稿',
                          true
                        )
                      }
                      className="px-3 py-1.5 rounded-lg border border-[var(--warning)]/60 bg-[var(--warning)]/15 text-[var(--warning)] text-xs font-semibold hover:bg-[var(--warning)]/25 disabled:opacity-40 cursor-pointer shrink-0 inline-flex items-center gap-1"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{isDrafting ? '起草中...' : 'AI 起草旁白'}</span>
                    </button>
                  </div>

                  {gmDraft && gmDraft.suggestedChecks.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span className="text-[var(--text-muted)]">建议检定：</span>
                      {gmDraft.suggestedChecks.map((chk, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() =>
                            setGmText((prev) => (prev ? `${prev}\n（请进行 ${chk} 检定）` : `（请进行 ${chk} 检定）`))
                          }
                          className="px-2 py-0.5 rounded border border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] cursor-pointer"
                        >
                          + {chk}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="flex gap-2 items-end">
                    <textarea
                      rows={2}
                      value={gmText}
                      onChange={(e) => setGmText(e.target.value)}
                      placeholder="在此亲自撰写或修改 AI 生成的 KP 叙事，点击右侧按钮同步给玩家..."
                      className="flex-1 rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-2.5 py-1.5 text-xs focus:outline-none focus:border-[var(--warning)] resize-none"
                    />
                    <button
                      type="button"
                      disabled={!gmText.trim() || isStreaming}
                      onClick={async () => {
                        const textToSend = gmText.trim();
                        if (!textToSend) return;
                        const ok = await publishGmNarration(textToSend, gmTargetSeatId || null);
                        if (ok) setGmText('');
                      }}
                      className="h-9 px-3 rounded-lg bg-[var(--warning)] text-black font-semibold text-xs inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer shrink-0"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>发布 KP 叙事</span>
                    </button>
                  </div>
                </>
              )}

              {kpTab === 'check' && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!reqSkillName.trim() || isStreaming) return;
                    const targetSeat = playerTargetSeats.find((s) => s.id === reqTargetSeatId);
                    const ok = await requestCheck({
                      targetSeatId: reqTargetSeatId || 'all',
                      targetName: targetSeat?.name ?? '全桌调查员',
                      actorId: targetSeat?.actorId ?? undefined,
                      skillName: reqSkillName.trim(),
                      difficulty: reqDifficulty,
                      reason: reqReason.trim() || '主持人要求进行检定'
                    });
                    if (ok) setReqReason('');
                  }}
                  className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs"
                >
                  <select
                    value={reqTargetSeatId}
                    onChange={(e) => setReqTargetSeatId(e.target.value)}
                    className="rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-2 py-1.5"
                  >
                    <option value="all">全桌玩家</option>
                    {playerTargetSeats.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.claimedBy ? `${s.claimedBy} (${s.name})` : s.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    placeholder="技能名（如 侦查 / 察觉）"
                    value={reqSkillName}
                    onChange={(e) => setReqSkillName(e.target.value)}
                    className="rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-2 py-1.5"
                  />
                  <select
                    value={reqDifficulty}
                    onChange={(e) => setReqDifficulty(e.target.value as 'regular' | 'hard' | 'extreme')}
                    className="rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-2 py-1.5"
                  >
                    <option value="regular">常规难度</option>
                    <option value="hard">困难 (1/2 / DC15)</option>
                    <option value="extreme">极难 (1/5 / DC20)</option>
                  </select>
                  <button
                    type="submit"
                    disabled={isStreaming || !reqSkillName.trim()}
                    className="rounded-lg bg-[var(--warning)] text-black font-semibold px-3 py-1.5 inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-40"
                  >
                    <Target className="w-3.5 h-3.5" />
                    发起点名检定
                  </button>
                  <input
                    type="text"
                    placeholder="事由说明（如：观察书架后方隐藏暗门，可选）"
                    value={reqReason}
                    onChange={(e) => setReqReason(e.target.value)}
                    className="col-span-2 sm:col-span-4 rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-2.5 py-1.5"
                  />
                </form>
              )}

              {kpTab === 'handout' && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!handoutTitle.trim() || isStreaming) return;
                    const ok = await shareHandout({
                      title: handoutTitle.trim(),
                      caption: handoutCaption.trim(),
                      imageDataUrl: handoutImageDataUrl ?? undefined,
                      targetSeatId: handoutTargetSeatId || null
                    });
                    if (ok) {
                      setHandoutTitle('');
                      setHandoutCaption('');
                      setHandoutImageDataUrl(null);
                      setHandoutError(null);
                    }
                  }}
                  className="space-y-2 text-xs"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      placeholder="线索 / 展示物标题"
                      value={handoutTitle}
                      onChange={(e) => setHandoutTitle(e.target.value)}
                      className="rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-2.5 py-1.5"
                    />
                    <select
                      value={handoutTargetSeatId}
                      onChange={(e) => setHandoutTargetSeatId(e.target.value)}
                      className="rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-2 py-1.5"
                    >
                      <option value="">全桌公开展示</option>
                      {playerTargetSeats.map((s) => (
                        <option key={s.id} value={s.id}>
                          仅展示给：{s.name}
                        </option>
                      ))}
                    </select>
                    <label className="rounded-lg border border-dashed border-[var(--border-strong)] hover:border-[var(--accent)] px-2.5 py-1.5 text-center cursor-pointer truncate">
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (!f) return;
                          setHandoutError(null);
                          if (f.size > 2_500_000) {
                            setHandoutError('图片过大（请压缩至 2.5MB 以内）');
                            return;
                          }
                          const reader = new FileReader();
                          reader.onload = () => {
                            const res = typeof reader.result === 'string' ? reader.result : '';
                            if (res.length > 3_400_000) {
                              setHandoutError('图片编码超出大小限制，请选择更小的图片');
                              return;
                            }
                            setHandoutImageDataUrl(res);
                          };
                          reader.readAsDataURL(f);
                        }}
                      />
                      {handoutImageDataUrl ? '已选图片（点击更换）' : '+ 上传图片/地图 (<2.5MB)'}
                    </label>
                  </div>
                  {handoutError && <div className="text-[var(--danger)]">{handoutError}</div>}
                  <div className="flex gap-2 items-end">
                    <input
                      type="text"
                      placeholder="线索文字说明 / 档案摘录（可选）"
                      value={handoutCaption}
                      onChange={(e) => setHandoutCaption(e.target.value)}
                      className="flex-1 rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-2.5 py-1.5"
                    />
                    <button
                      type="submit"
                      disabled={isStreaming || !handoutTitle.trim()}
                      className="px-3 py-1.5 rounded-lg bg-[var(--warning)] text-black font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 shrink-0"
                    >
                      <ImageIcon className="w-3.5 h-3.5" />
                      发送展示物
                    </button>
                  </div>
                </form>
              )}
                </div>
              )}
            </div>
          )}

          <PartyPollBar
            composerOpen={pollComposerOpen}
            onCloseComposer={() => setPollComposerOpen(false)}
          />

          {typingMembers.length > 0 && (
            <div className="flex items-center gap-1.5 text-[11px] text-[var(--accent)] px-1">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)] animate-pulse" />
              <span>{typingMembers.map((m) => m.playerName).join('、')} 正在输入行动...</span>
            </div>
          )}

          {beginnerMode && !whisperTargetSeatId && beginnerOptions.length > 0 && !isStreaming && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 px-0.5">
                <span className="text-[11px] font-semibold text-[var(--accent)] inline-flex items-center gap-1">
                  <Sparkles className="w-3 h-3" />
                  建议行动
                </span>
                <button
                  type="button"
                  onClick={() => setChoicesExpanded((v) => !v)}
                  className="text-[10px] text-[var(--text-muted)] hover:text-[var(--text-main)] inline-flex items-center gap-0.5 cursor-pointer shrink-0"
                >
                  {choicesExpanded ? '收起' : '展开建议'}
                  {choicesExpanded ? <ChevronDown className="w-3 h-3" /> : <ChevronUp className="w-3 h-3" />}
                </button>
              </div>

              {/* Optional Mechanic & Consequence Preview Popover when user clicks "?" on a card */}
              {choicesExpanded && selectedBeginnerOpt && (
                <div className="chronicle-beat-in rounded-xl border border-[var(--accent)]/45 bg-[var(--bg-elevated)] px-3 py-2 text-[11px] space-y-1.5 shadow-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[var(--text-main)] truncate">
                      {selectedBeginnerOpt.label} · 规则与后果透视
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedBeginnerOptId(null)}
                      aria-label="收起行动说明"
                      className="p-0.5 rounded hover:bg-[var(--bg-panel)] text-[var(--text-muted)] cursor-pointer shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[10px] text-[var(--text-muted)] leading-relaxed">
                    <div>
                      <strong className="text-[var(--text-main)]">怎么运行：</strong>
                      {selectedBeginnerOpt.howItWorks}
                    </div>
                    <div>
                      <strong className="text-[var(--text-main)]">可能后果：</strong>
                      {selectedBeginnerOpt.consequence}
                    </div>
                  </div>
                </div>
              )}

              {/* Disco Elysium / BG3 Style Interactive Story Choice Cards (2x2 Grid, zero horizontal clip) */}
              {choicesExpanded && (
                <div className="grid grid-cols-2 gap-1.5">
                  {beginnerOptions.map((opt) => {
                    const ChoiceIcon =
                      opt.iconKind === 'search'
                        ? Search
                        : opt.iconKind === 'talk'
                          ? MessageCircle
                          : opt.iconKind === 'listen'
                            ? Ear
                            : opt.iconKind === 'discuss'
                              ? Users
                              : opt.iconKind === 'heal'
                                ? HeartPulse
                                : Sparkles;
                    const oddsTone =
                      opt.oddsPercent === null || opt.oddsPercent === undefined
                        ? 'border-[var(--info)]/40 bg-[var(--info)]/10 text-[var(--info)]'
                        : opt.oddsPercent >= 70
                          ? 'border-[var(--success)]/45 bg-[var(--success)]/12 text-[var(--success)]'
                          : opt.oddsPercent >= 50
                            ? 'border-[var(--warning)]/45 bg-[var(--warning)]/12 text-[var(--warning)]'
                            : 'border-[var(--danger)]/45 bg-[var(--danger)]/12 text-[var(--danger)]';
                    const inspecting = selectedBeginnerOpt?.id === opt.id;
                    return (
                      <div
                        key={opt.id}
                        className={`choice-card-lift group relative rounded-xl border bg-[var(--bg-elevated)]/90 hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]/35 flex items-stretch overflow-hidden ${
                          inspecting ? 'border-[var(--accent)]' : 'border-[var(--border)]'
                        }`}
                      >
                        <button
                          type="button"
                          disabled={isStreaming}
                          onClick={() => {
                            playUiSoftTapSfx();
                            setSelectedBeginnerOptId(null);
                            void sendTurn({ input: opt.actionText });
                          }}
                          className="flex-1 text-left px-2.5 py-1.5 min-w-0 space-y-0.5 cursor-pointer disabled:opacity-45"
                        >
                          <div className="flex flex-col items-start sm:flex-row sm:items-center justify-between gap-1.5">
                            <span className="max-w-full inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-main)] group-hover:text-[var(--accent)] truncate">
                              <ChoiceIcon className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                              <span className="whitespace-normal line-clamp-2 sm:truncate sm:block">{opt.label}</span>
                            </span>
                            <span className={`px-1.5 py-0.2 rounded-full border text-[10px] font-medium shrink-0 ${oddsTone}`}>
                              {opt.oddsLabel}
                            </span>
                          </div>
                          <div className="hidden sm:line-clamp-1 text-[10px] text-[var(--text-muted)]">
                            {opt.skillBadge ? `${opt.skillBadge} · ` : ''}
                            {opt.shortPitch}
                          </div>
                        </button>
                        <div className="flex flex-col border-l border-[var(--border)]/60 bg-[var(--bg-panel)]/45 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setInput(opt.actionText);
                              notifyTyping(opt.actionText);
                              textareaRef.current?.focus();
                            }}
                            title="填入输入框自行修改台词"
                            className="flex-1 px-1.5 hover:bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--accent)] cursor-pointer flex items-center justify-center"
                          >
                            <Edit3 className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedBeginnerOptId(inspecting ? null : opt.id)}
                            title="查看此选项的骰点机制与可能后果"
                            className={`flex-1 px-1.5 border-t border-[var(--border)]/60 hover:bg-[var(--bg-elevated)] cursor-pointer flex items-center justify-center ${
                              inspecting ? 'text-[var(--accent)] bg-[var(--accent-soft)]' : 'text-[var(--text-muted)] hover:text-[var(--accent)]'
                            }`}
                          >
                            <HelpCircle className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {(!beginnerMode || onlineMembers.length > 1) && (
            <div className="composer-tools">
              <div className="command-strip">
                {!beginnerMode && (
                  <>
                    <label className="command-menu">
                      <Zap size={13} />快捷指令<ChevronDown size={12} />
                      <select value="" aria-label="快捷指令" disabled={isStreaming || Boolean(whisperTargetSeatId)}
                        onChange={e => useQuickCommand(quickChips[Number(e.target.value)])}>
                        <option value="" disabled>快捷指令</option>
                        {quickChips.map((chip, index) => (
                          <option key={chip.label} value={index}>{chip.insert ?? chip.label}</option>
                        ))}
                      </select>
                    </label>
                    {quickChips.slice(0, 5).map(chip => (
                      <button key={chip.label} type="button" disabled={isStreaming || Boolean(whisperTargetSeatId)}
                        title={whisperTargetSeatId ? '切回公开行动后使用' : chip.insert ?? chip.run}
                        onClick={() => useQuickCommand(chip)}
                        className="px-2 py-0.5 rounded-md border border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] text-[11px] text-[var(--text-muted)] hover:text-[var(--text-main)]">
                        {chip.label}
                      </button>
                    ))}
                  </>
                )}
              </div>
              <div className="flex items-center gap-2">
                {(!beginnerMode || onlineMembers.length > 1) && (
                  <button
                    type="button"
                    onClick={() => setPollComposerOpen((v) => !v)}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] cursor-pointer ${
                      pollComposerOpen || activePoll
                        ? 'border-[var(--info)] bg-[var(--info)]/15 text-[var(--info)] font-medium'
                        : 'border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:border-[var(--accent)] hover:text-[var(--text-main)]'
                    }`}
                    title="发起全桌决策投票（适合多人决定分头行动或关键抉择）"
                  >
                    <Vote className="w-3 h-3" />
                    <span>{activePoll ? '表决中' : '表决'}</span>
                  </button>
                )}
                {whisperCandidates.length > 0 && (
                  <select
                    aria-label="发送对象"
                    value={whisperTargetSeatId}
                    onChange={(e) => setWhisperTargetSeatId(e.target.value)}
                    className="max-w-[58vw] rounded-md border border-[var(--border)] bg-[var(--bg-input)] px-2 py-0.5 text-[11px] text-[var(--text-main)]"
                  >
                    <option value="">公开行动</option>
                    {whisperCandidates.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.role === 'gm' ? `私聊给 GM (${s.name})` : `私聊给 ${s.name}`}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>
          )}
        </div>
        <form onSubmit={handleSubmit} className="w-full max-w-[780px] mx-auto mt-1.5 shrink-0 flex gap-2 items-end">
          <textarea
            ref={textareaRef}
            rows={1}
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              notifyTyping(e.target.value);
            }}
            onBlur={() => sendTyping(false)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void handleSubmit();
              }
            }}
            placeholder={
              whisperTargetSeatId
                ? '输入私聊密语（仅目标席位与 GM 可见，不触发 AI 公开旁白）...'
                : campaign.mode === 'human_gm'
                  ? '用大白话描述你的行动，等待主持人裁决…'
                  : beginnerMode
                    ? '说说你想做什么，或点上方卡片…'
                    : isDnd ? '描述行动，或输入 /rc 察觉…' : '描述行动，或输入 /rc 侦查…'
            }
            className="min-w-0 flex-1 min-h-[44px] max-h-36 overflow-y-auto rounded-xl border border-[var(--border)] bg-[var(--bg-input)] px-3.5 py-2.5 text-sm text-[var(--text-main)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] resize-none"
          />
          {isStreaming ? (
            <button
              type="button"
              onClick={abortActiveStream}
              className="touch-target-mobile h-11 px-4 rounded-xl bg-[var(--danger)] text-white font-semibold text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
            >
              <Square className="w-4 h-4 fill-current" />
              <span>停止</span>
            </button>
          ) : (
            <button
              type="submit"
              disabled={!input.trim()}
              className="touch-target-mobile h-11 px-4 rounded-xl bg-[var(--accent)] text-[var(--accent-fg)] font-semibold text-sm inline-flex items-center justify-center gap-1.5 disabled:opacity-40 cursor-pointer shrink-0"
            >
              <Send className="w-4 h-4" />
              <span>{whisperTargetSeatId ? '私聊' : '发送'}</span>
            </button>
          )}
        </form>
      </div>

      {lightboxHandout && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setLightboxHandout(null)}
        >
          <div
            className="w-full max-w-2xl rounded-2xl border border-[var(--border)] bg-[var(--bg-panel)] p-4 space-y-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-sm">{lightboxHandout.title}</span>
              <button
                type="button"
                onClick={() => setLightboxHandout(null)}
                className="p-1 rounded hover:bg-[var(--bg-elevated)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {lightboxHandout.imageDataUrl && (
              <img
                src={lightboxHandout.imageDataUrl}
                alt={lightboxHandout.title}
                className="w-full max-h-[65vh] object-contain rounded-xl border border-[var(--border)] bg-black/40"
              />
            )}
            {lightboxHandout.caption && (
              <p className="text-xs text-[var(--text-muted)] leading-relaxed whitespace-pre-wrap">
                {lightboxHandout.caption}
              </p>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
