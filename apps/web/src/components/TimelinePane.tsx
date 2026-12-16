import { computePunchCardConflicts } from '@tavern/core/browser';
import { useComposerKeys } from './useComposerKeys';
import { useReadingTools } from './useReadingTools';
import { includesEvent } from '../utils/reading';
import { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  BookOpen,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Compass,
  Ear,
  Edit3,
  Flame,
  Gamepad2,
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
  Puzzle,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Square,
  Swords,
  Users,
  Vote,
  WifiOff,
  X,
  Zap
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { AmbientControl } from './AmbientControl';
import { ClockDial } from './ClockDial';
import { SceneStageBanner } from './SceneStageBanner';
import { ChronicleProse } from './ChronicleProse';
import { EventBadgeCard } from './TimelineEventCard';

const DiceStageOverlay = lazy(() => import('./DiceStageOverlay').then((m) => ({ default: m.DiceStageOverlay })));

const PartyPollBar = lazy(() => import('./PartyPollBar').then((m) => ({ default: m.PartyPollBar })));
const KpCopilotPanel = lazy(() => import('./KpCopilotPanel'));
const BlindZoneChannel = lazy(() => import('./BlindZoneChannel'));
const TutorialQuestHud = lazy(() => import('./TutorialQuestHud').then((m) => ({ default: m.TutorialQuestHud })));
const ExplorationMap = lazy(() => import('./ExplorationMap').then((m) => ({ default: m.ExplorationMap })));
const TacticalTable = lazy(() => import('./TacticalTable').then((m) => ({ default: m.TacticalTable })));
import {
  ACTION_STANCE_TABS,
  buildBeginnerActionOptions,
  buildBeginnerCompassTip,
  buildMicroBranchOptions,
  buildRoleplayStarters,
  type BeginnerActionOption
} from '../utils/beginnerGuide';
import { getEpicBgSettings, subscribeEpicBgSettings } from '../utils/epicBgPrefs';
import { detectSceneArtTheme } from '../utils/sceneTheme';
import { playUiSoftTapSfx } from '../utils/sfx';
import { useRoomPoints } from '../utils/useRoomPoints';

const DynamicStageBackdrop = lazy(() => import('./DynamicStageBackdrop'));

export function TimelinePane({
  onSheet, shortcutsBlocked = false,
  leftRailOpen = false,
  rightRailOpen = false,
  zenMode = false,
  onToggleLeftRail,
  onToggleRightRail,
  onToggleZenMode,
  onOpenRightBranchTab,
  onOpenRecap,
  onOpenModules,
  onOpenSettings,
  onOpenMiniGames
}: {
  onSheet?: (id: string) => void;
  shortcutsBlocked?: boolean;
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
  onOpenMiniGames?: () => void;
} = {}) {
  const {
    campaignState,
    viewMode,
    theme,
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
    beginnerMode,
    selectedInvId,
    activePoll,
    vfxBursts,
    typingMembers,
    composerDrafts,
    setComposerDraft,
    sendTyping,
    abortActiveStream,
    clearError,
    lastFailedTurn,
    retryLastFailedTurn,
    sendTurn,
    swipeRevision,
    selectNarration,
    forkBranch,
    changeScene,
    burnLuck,
    editNarration,
    editEventText
  } = useAppStore();
  useEffect(() => {
    const show = () => locateRoom();
    window.addEventListener('chronicle:show-board', show);
    return () => window.removeEventListener('chronicle:show-board', show);
  }, []);
  const [mapRoom, setMapRoom] = useState<string>();
  function locateRoom(id?: string) {
    setExploreOpen(false);
    setMapRoom(id);
    setMapOpen(true);
  }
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
  const [openTurnMenuId, setOpenTurnMenuId] = useState<string | null>(null);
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
  const [helpPanel, setHelpPanel] = useState<string | null>(null);
  const [actionVariant, setActionVariant] = useState(0);
  const [aiChoiceDeckActive, setAiChoiceDeckActive] = useState(false);
  const startersOpen = helpPanel === 'starters';
  const cheatSheetOpen = helpPanel === 'cheat';
  useEffect(() => {
    if (!helpPanel || shortcutsBlocked) return;
    const dismiss = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.isComposing || document.querySelector('[aria-modal="true"]')) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      setHelpPanel(null);
    };
    window.addEventListener('keydown', dismiss, true);
    return () => window.removeEventListener('keydown', dismiss, true);
  }, [helpPanel, shortcutsBlocked]);
  const [bgSettings, setBgSettings] = useState(() => getEpicBgSettings());
  useEffect(() => subscribeEpicBgSettings(setBgSettings), []);
  const [signalTearTick, setSignalTearTick] = useState(0);
  const [edgeHalo, setEdgeHalo] = useState<{ kind: 'critical' | 'fumble' | 'madness' | 'discovery' | null; tick: number }>({
    kind: null,
    tick: 0
  });
  const lastBurstIdRef = useRef('');
  const lastBreachKeyRef = useRef('');

  const bzState = campaignState?.projectedState.meta?.blindZone;
  const currentExploreLoc = campaignState?.explorationLocations?.find(
    (l) => l.name === campaignState.projectedState.scene.location
  );
  const blindZoneOffline = Boolean(
    bzState?.enabled &&
      (bzState.globalSensorOffline ||
        (currentExploreLoc &&
          (Object.hasOwn(bzState.sensorOfflineByLocation, currentExploreLoc.id)
            ? bzState.sensorOfflineByLocation[currentExploreLoc.id]
            : currentExploreLoc.sensorOffline)) ||
        bzState.sensorOfflineByLocation[campaignState?.projectedState.scene.location ?? ''])
  );
  const inCombatNow = Boolean(
    campaignState && Object.values(campaignState.projectedState.investigators).some((i) => i.isEnemy && i.hp > 0)
  );
  const lowSanityNow = Boolean(
    campaignState &&
      Object.values(campaignState.projectedState.investigators)
        .filter((i) => !i.isEnemy && i.maxSan > 0)
        .some((p) => p.san <= 25 || p.san / p.maxSan <= 0.35)
  );
  const artThemeNow = campaignState
    ? detectSceneArtTheme(campaignState.campaign.name, campaignState.projectedState.scene.location, campaignState.campaign.rulesetPackId)
    : 'manor';
  const { points: roomHotspots, visited: visitedHotspots } = useRoomPoints(
    campaignState?.projectedState.scene.location ?? '',
    artThemeNow
  );
  const modulePresetNow =
    typeof campaignState?.character?.rawExtensions?.atmospherePreset === 'string'
      ? campaignState.character.rawExtensions.atmospherePreset
      : null;

  useEffect(() => {
    const newest = vfxBursts.at(-1);
    if (!newest || newest.id === lastBurstIdRef.current) return;
    lastBurstIdRef.current = newest.id;
    const mapped =
      newest.kind === 'combat_crit'
        ? 'critical'
        : newest.kind === 'fumble_recoil'
          ? 'fumble'
          : newest.kind === 'san_glitch'
            ? 'madness'
            : newest.kind === 'clue_starburst'
              ? 'discovery'
              : null;
    if (mapped) {
      setEdgeHalo((prev) => ({ kind: mapped, tick: prev.tick + 1 }));
    }
  }, [vfxBursts]);

  const latestTurnBreachKey = (() => {
    const lastEvs = campaignState?.timeline.at(-1)?.events ?? [];
    const hit = lastEvs.some((ev) => ev.eventType === 'TRUTH_BREACH_DETECTED' || ev.eventType === 'CLUE_HISTORY_MUTATED');
    const breachCount = campaignState?.projectedState.meta?.narrativeFilter?.triggeredBreachIds?.length ?? 0;
    const mutatedCount = Object.values(campaignState?.projectedState.meta?.logMutation?.activeVersions ?? {}).filter(
      (v) => v === 'beta'
    ).length;
    if (!hit && breachCount === 0 && mutatedCount === 0) return '';
    return `${campaignState?.timeline.at(-1)?.revision.id ?? ''}:${breachCount}:${mutatedCount}:${hit ? 1 : 0}`;
  })();

  useEffect(() => {
    if (!latestTurnBreachKey) return;
    if (lastBreachKeyRef.current && latestTurnBreachKey !== lastBreachKeyRef.current) {
      setSignalTearTick((t) => t + 1);
    }
    lastBreachKeyRef.current = latestTurnBreachKey;
  }, [latestTurnBreachKey]);
  const nearBottomRef = useRef(true);
  const readingAnchorRef = useRef<{ revId: string; deltaTop: number } | null>(null);
  const prevBeginnerModeRef = useRef(beginnerMode);
  const typingIdleRef = useRef<number | null>(null);
  const submitGuardRef = useRef(false);
  const reader = useReadingTools(campaignState?.timeline, shortcutsBlocked || Boolean(lightboxHandout),
    onToggleLeftRail, onToggleRightRail, onToggleZenMode);
  const { stage: scrollContainerRef, input: textareaRef } = reader;
  const keys = useComposerKeys(JSON.stringify([activeCampaignKey, campaignState?.activeBranch.id, seatSession?.seat.id, viewMode]),
    input, setInput, campaignState?.campaign.rulesetPackId === 'dnd5e-subset', Boolean(whisperTargetSeatId));
  const [unread, setUnread] = useState(false);
  const lastTurn = campaignState?.timeline.at(-1);
  const latest = lastTurn?.activeNarration?.id ?? lastTurn?.revision.id;
  useEffect(() => {
    if (!nearBottomRef.current && (latest || remoteStreamingText)) setUnread(true);
  }, [latest, remoteStreamingText]);
  useEffect(() => {
    setActionVariant(0);
    setHelpPanel(null);
  }, [latest]);
  useEffect(() => setHelpPanel(null), [selectedInvId, beginnerMode, choicesExpanded]);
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
    setUnread(false);
    bottomRef.current?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : behavior });
  };

  useEffect(() => {
    if (nearBottomRef.current && !reader.open) {
      scrollToBottom('auto');
    }
  }, [campaignState?.timeline.length, remoteStreamingText, streamingText, streamingEvents.length, isStreaming]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(44, Math.min(el.scrollHeight, 144))}px`;
  }, [input]);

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
    if (submitGuardRef.current || isStreaming) return;
    submitGuardRef.current = true;
    const diffFlag = difficulty === 'hard' ? ' 困难' : difficulty === 'extreme' ? ' 极难' : '';
    void sendTurn({ input: `/rc ${skillName}${diffFlag}` }).finally(() => {
      submitGuardRef.current = false;
    });
  }, [sendTurn, isStreaming]);
  const handlePushRoll = useCallback((skillName: string) => {
    if (submitGuardRef.current || isStreaming) return;
    submitGuardRef.current = true;
    void sendTurn({ input: `/rc ${skillName} 孤注一掷` }).finally(() => {
      submitGuardRef.current = false;
    });
  }, [sendTurn, isStreaming]);

  if (!campaignState) {
    return <main className="flex-1 flex items-center justify-center text-sm text-[var(--text-muted)]">正在加载战役时间线...</main>;
  }

  const { campaign, branches, timeline, activeBranch, seats, projectedState } = campaignState;
  const gmSeat = seats.find((s) => s.role === 'gm');
  const selfSeatId = seatSession?.seat.id ?? gmSeat?.id ?? '';
  const whisperCandidates = seats.filter((s) => s.id !== selfSeatId);
  const showHumanGmCopilot = !seatSession && viewMode === 'gm_debug';

  const defaultActor = Object.values(projectedState.investigators).find(i => !i.isEnemy);
  const selected = projectedState.investigators[selectedInvId];
  const actingActorId = !seatSession && selected && !selected.isEnemy && selected.id !== defaultActor?.id
    ? selected.id : undefined;
  const selfActorId = seatSession?.seat.actorId ?? actingActorId ?? defaultActor?.id;
  const sendAction = async (text: string) => {
    if (submitGuardRef.current || isStreaming) return false;
    submitGuardRef.current = true;
    try {
      const ok = await sendTurn({ input: text, actingActorId });
      if (ok) keys.remember(text);
      return ok;
    } finally {
      submitGuardRef.current = false;
    }
  };
  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const text = input.trim();
    if (!text || isStreaming || submitGuardRef.current) return;
    if (whisperTargetSeatId) {
      const target = seats.find((s) => s.id === whisperTargetSeatId);
      if (target) {
        submitGuardRef.current = true;
        try {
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
        } finally {
          submitGuardRef.current = false;
        }
        return;
      }
    }
    if (await sendAction(text)) setInput('');
  };

  const isDnd = campaign.rulesetPackId === 'dnd5e-subset';
  const liveAiChoices = !whisperTargetSeatId ? (campaignState.suggestedChoices ?? []) : [];
  const baseBeginnerOptions = beginnerMode && (!seatSession || seatSession.seat.actorId) ? buildBeginnerActionOptions(campaignState, selfActorId, actionVariant, roomHotspots, seatSession?.seat.id) : [];
  const aiMappedOptions: BeginnerActionOption[] = liveAiChoices.slice(0, 4).map((c) => ({
    id: `live_${c.id}`,
    iconKind: c.tag.includes('交') || c.tag.includes('试') ? 'talk' : c.tag.includes('战') || c.tag.includes('果') || c.tag.includes('激') ? 'combat' : c.tag.includes('听') ? 'listen' : c.tag.includes('照') ? 'lamp' : 'search',
    label: c.label,
    branchTag: c.tag,
    highlightTag: 'AI 实时',
    shortPitch: c.actionText,
    actionText: c.actionText,
    skillBadge: c.skillHint ? `${c.skillHint} · AI 实时` : 'AI 实时剧情分支',
    oddsPercent: c.risk === 'safe' ? 80 : c.risk === 'risky' ? 45 : 65,
    oddsLabel: c.risk === 'safe' ? '稳妥' : c.risk === 'risky' ? '险招' : '适中',
    risk: c.risk === 'safe' ? 'safe' : c.risk === 'risky' ? 'risky' : 'check',
    riskLabel: c.risk === 'safe' ? '低风险' : c.risk === 'risky' ? '高风险' : '中风险',
    howItWorks: `由主持人结合本轮刚刚发生的剧情实时生成的单拍分支（标签：${c.tag}），点击后仍由服务端公平规则引擎裁决。`,
    consequence: c.risk === 'risky' ? '回报更高但可能惊动隐患或触发关键检定。' : c.risk === 'safe' ? '推进稳健，适合先摸清局势与细节。' : '紧扣当前悬念推进下一拍剧情。'
  }));
  const showAiDeck = aiChoiceDeckActive && aiMappedOptions.length >= 2;
  const beginnerOptions = showAiDeck ? aiMappedOptions : baseBeginnerOptions;
  const microBranchOptions = beginnerMode && (!seatSession || seatSession.seat.actorId) ? buildMicroBranchOptions(campaignState, selfActorId, roomHotspots, visitedHotspots, seatSession?.seat.id) : [];
  const compassTip = beginnerMode ? buildBeginnerCompassTip(campaignState, selfActorId, seatSession?.seat.id) : null;
  const roleplayStarters = beginnerMode && startersOpen ? buildRoleplayStarters(campaignState) : [];
  const selectedBeginnerOpt = helpPanel
    ? beginnerOptions.find((o) => o.id === helpPanel) ?? null
    : null;
  const triggerBeginnerOption = (opt: BeginnerActionOption) => {
    if (submitGuardRef.current || isStreaming) return;
    playUiSoftTapSfx();
    setHelpPanel(null);
    if (opt.uiAction === 'open_clues') {
      if (!leftRailOpen && onToggleLeftRail) {
        onToggleLeftRail();
      }
      useAppStore.getState().requestClueBoard();
      return;
    }
    if (opt.directCommand) {
      submitGuardRef.current = true;
      void sendTurn({ directCommand: { ...opt.directCommand, seatRole: actingActorId ? 'gm' : 'player' } }).finally(() => {
        submitGuardRef.current = false;
      });
      return;
    }
    void sendAction(opt.actionText);
  };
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
      void sendAction(chip.run);
    } else if (chip.insert) {
      const prefix = chip.insert;
      setInput(prev => prev.startsWith(prefix) ? prev : prefix + prev);
      textareaRef.current?.focus();
    }
  };

  return (
    <main className="relative flex-1 flex flex-col min-w-0 min-h-0 bg-[var(--bg-app)]">
      {projectedState.meta?.logMutation?.enabled && computePunchCardConflicts(projectedState).some(c => c.hasConflict) && (
        <button type="button" className="self-center rounded-b-lg px-3 py-1 text-xs font-semibold text-[var(--danger)] bg-[var(--bg-panel)] border border-[var(--danger)]/60 cursor-pointer"
          onClick={() => {
            if (!leftRailOpen) onToggleLeftRail?.();
            useAppStore.setState({ auditRequested: true });
          }}>
          ⚠ 档案校验异常
        </button>
      )}
      {/* Unified Single-Row Scene Header & Rail Toggles */}
      <div className="shrink-0 border-b border-[var(--border)] bg-[var(--bg-panel)]/90 px-3 sm:px-5 py-1.5">
        <div className="scene-toolbar max-w-[780px] mx-auto flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5 min-w-0 flex-1 overflow-hidden">
            {onToggleLeftRail && (
              <button
                type="button"
                aria-pressed={leftRailOpen}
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
                  setMapRoom(undefined);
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
              {onOpenMiniGames && (
                <button
                  type="button"
                  onClick={onOpenMiniGames}
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] cursor-pointer text-[var(--accent)] hover:bg-[var(--accent-soft)]"
                  title="打开桌边小游戏（拨针开锁 / 共振调谐 / 黄铜塔罗 / 符文星阵 / 吹牛骰盅 / 密文转轮）"
                  aria-label="桌边小游戏"
                >
                  <Gamepad2 size={13} />
                  <span className="hidden xl:inline">仪式</span>
                </button>
              )}
            </div>
            {reader.button}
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
                aria-pressed={rightRailOpen}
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
                    const { compressImageFileToDataUrl } = await import('../utils/imageCompress');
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
        {exploreOpen && (
          <ExplorationMap initialId={mapRoom}
            onClose={() => setExploreOpen(false)}
            onOpenTacticalMap={locateRoom}
            onInvestigateLocation={(action) => {
              if (submitGuardRef.current || isStreaming) return;
              submitGuardRef.current = true;
              void sendTurn({ input: action, actingActorId }).finally(() => {
                submitGuardRef.current = false;
              });
            }}
          />
        )}
        {mapOpen && (
          <TacticalTable
            onSheet={onSheet}
            roomId={mapRoom}
            onExplore={(id) => { setMapRoom(id); setMapOpen(false); setExploreOpen(true); }}
            key={activeBranch.id}
            state={campaignState}
            onInvestigateHotspot={(action) => {
              if (submitGuardRef.current || isStreaming) return;
              submitGuardRef.current = true;
              void sendTurn({ input: action, actingActorId }).finally(() => {
                submitGuardRef.current = false;
              });
            }}
            onFillHotspotDraft={(draft) => {
              setInput(draft);
              notifyTyping(draft);
              textareaRef.current?.focus();
            }}
          />
        )}
      </Suspense>
      <Suspense fallback={null}>
        <DiceStageOverlay />
      </Suspense>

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
          <div role="alert" className="rounded-lg border border-[var(--danger)]/60 bg-[var(--danger)]/10 px-3 py-2 text-xs text-[var(--danger)] flex items-center justify-between gap-2">
            <span>{errorBanner}</span>
            <div className="flex items-center gap-2 shrink-0">
              {lastFailedTurn && lastFailedTurn.campaignId === campaign.id && !isStreaming && (
                <button
                  type="button"
                  onClick={() => void retryLastFailedTurn()}
                  className="px-2 py-0.5 rounded border border-[var(--danger)]/60 bg-[var(--bg-panel)] hover:border-[var(--accent)] text-[11px] font-semibold cursor-pointer"
                >
                  安全重试
                </button>
              )}
              <button type="button" onClick={clearError} className="underline cursor-pointer shrink-0">
                关闭
              </button>
            </div>
          </div>
        </div>
      )}

      {reader.panel}
      {reader.progress}
      {/* Living Three-Layer Dynamic Backdrop + Timeline Messages */}
      <div className="relative flex-1 min-h-0 flex flex-col overflow-hidden">
        <Suspense fallback={null}>
          <DynamicStageBackdrop
            artTheme={artThemeNow}
            campaignName={campaign.name}
            location={projectedState.scene.location}
            rulesetPackId={campaign.rulesetPackId}
            moduleAtmospherePreset={modulePresetNow}
            backdropDataUrl={projectedState.scene.backdropDataUrl}
            themeMode={theme}
            isDarkScene={Boolean(projectedState.sceneDarkness && !projectedState.illuminated)}
            inCombat={inCombatNow}
            omenTension={projectedState.omenTension ?? 0}
            lowSanity={lowSanityNow}
            blindZoneOffline={blindZoneOffline}
            signalTearTick={signalTearTick}
            edgeHaloKind={edgeHalo.kind}
            edgeHaloTick={edgeHalo.tick}
            motionQuality={bgSettings.motionQuality}
          />
        </Suspense>
        <div
          data-tension={projectedState.scene.tension}
          ref={scrollContainerRef}
          onScroll={(e) => {
            const el = e.currentTarget;
            const near = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
            reader.measure();
            if (near) setUnread(false);
            nearBottomRef.current = near;
            if (near !== isNearBottom) {
              setIsNearBottom(near);
            }
            if (!near) {
              captureReadingAnchor();
            }
          }}
          className="chronicle-stage-bg relative z-10 flex-1 overflow-y-auto px-3 sm:px-6 py-4 space-y-5"
        >
        <SceneStageBanner
          locate={locateRoom}
          campaignName={campaign.name}
          rulesetPackId={campaign.rulesetPackId}
          location={projectedState.scene.location}
          time={projectedState.scene.time}
          tension={projectedState.scene.tension}
          backdropDataUrl={projectedState.scene.backdropDataUrl}
          canEditScene={!seatSession}
          onInvestigateHotspot={(action) => {
            if (submitGuardRef.current || isStreaming) return;
            submitGuardRef.current = true;
            void sendTurn({ input: action, actingActorId }).finally(() => {
              submitGuardRef.current = false;
            });
          }}
          onFillHotspotDraft={(draft) => {
            setInput(draft);
            notifyTyping(draft);
            textareaRef.current?.focus();
          }}
          onOpenSceneEditor={() => {
            setSceneLocation(projectedState.scene.location);
            setSceneTime(projectedState.scene.time);
            setSceneTension(projectedState.scene.tension);
            setSceneBackdrop(projectedState.scene.backdropDataUrl ?? null);
            setSceneEditorOpen(true);
          }}
        />

        {campaignState.isTutorial && (
          <Suspense fallback={null}>
            <TutorialQuestHud
              onOpenExploreMap={() => setExploreOpen(true)}
              onOpenRecap={onOpenRecap}
              onOpenModules={onOpenModules}
            />
          </Suspense>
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

        {reader.empty}
        {timeline.map((item, turnIdx) => {
          const { revision, narrations } = item;
          const activeNarration = reader.filter === '全部' || reader.filter === '仅剧情' ? item.activeNarration : null;
          const events = reader.filter === '全部' ? item.events : item.events.filter(ev => includesEvent(ev.eventType, reader.filter));
          if (!activeNarration && !events.length) return null;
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
                          <div data-turn-menu className={isLatestTurn || menuOpen ? 'relative' : 'relative transition-opacity md:opacity-45 group-hover:opacity-100 focus-within:opacity-100'}>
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
                    <>
                      <ChronicleProse content={activeNarration.content} />
                      {!isStreaming &&
                        !seatSession &&
                        isLatestTurn &&
                        /提前截断|响应超时|连接中断|已手动中止生成|安全策略拦截|未返回有效正文|未能写出正文/.test(
                          activeNarration.content
                        ) && (
                          <div className="pt-1 flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => void swipeRevision(revision.id)}
                              className="px-2.5 py-1 rounded-lg border border-[var(--accent)]/60 bg-[var(--accent-soft)] text-[var(--accent)] hover:brightness-110 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <RefreshCw className="w-3.5 h-3.5" />
                              一键重写旁白（锁死骰点不重投）
                            </button>
                          </div>
                        )}
                    </>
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
      </div>

      {/* Scroll-to-latest Pill */}
      {!isNearBottom && (
        <div className="pointer-events-none relative w-full max-w-[780px] mx-auto px-3 sm:px-6 flex justify-end -mt-9 mb-2 z-20">
          <button
            type="button"
            onClick={() => { reader.close(); requestAnimationFrame(() => scrollToBottom('smooth')); }}
            className="pointer-events-auto inline-flex items-center gap-1 px-3 py-1 rounded-full border border-[var(--accent)]/60 bg-[var(--bg-panel)]/95 text-[var(--accent)] shadow-lg text-xs font-medium cursor-pointer hover:brightness-110"
          >
            <ArrowDown className="w-3.5 h-3.5" />
            {unread && <><i className="size-2 rounded-full bg-current motion-safe:animate-pulse" />有新动态 · </>}回到最新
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
            <Suspense fallback={null}><KpCopilotPanel /></Suspense>
          )}

          {projectedState.meta?.blindZone?.enabled && (
            <Suspense fallback={null}><BlindZoneChannel /></Suspense>
          )}

          {(activePoll || pollComposerOpen) && (
            <Suspense fallback={null}>
              <PartyPollBar
                composerOpen={pollComposerOpen}
                onCloseComposer={() => setPollComposerOpen(false)}
              />
            </Suspense>
          )}

          {typingMembers.length > 0 && (
            <div className="flex items-center gap-1.5 text-[11px] text-[var(--accent)] px-1">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)] animate-pulse" />
              <span>{typingMembers.map((m) => m.playerName).join('、')} 正在输入行动...</span>
            </div>
          )}

          {beginnerMode && !whisperTargetSeatId && beginnerOptions.length > 0 && !isStreaming && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 px-0.5">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-[11px] font-semibold text-[var(--accent)] inline-flex items-center gap-1 shrink-0">
                    <Sparkles className="w-3 h-3" />
                    <span>{showAiDeck ? 'AI 实时分支' : actionVariant % 4 === 0 ? '建议行动' : ACTION_STANCE_TABS[actionVariant % ACTION_STANCE_TABS.length]}</span>
                    {actingActorId && <span className="hidden sm:inline truncate max-w-20">· {selected.name}</span>}
                  </span>
                  {compassTip && (
                    <span
                      className={`hidden sm:inline truncate text-[10px] ${
                        compassTip.tone === 'warning'
                          ? 'text-[var(--warning)] font-medium'
                          : compassTip.tone === 'success'
                            ? 'text-[var(--success)] font-medium'
                            : 'text-[var(--text-muted)]'
                      }`}
                      title={compassTip.text}
                    >
                      · {compassTip.text}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {choicesExpanded && (
                    <>
                      <div className="stance-tabs-strip hidden md:inline-flex items-center gap-0.5 rounded-md border border-[var(--border)] bg-[var(--bg-elevated)] p-0.5">
                        {aiMappedOptions.length >= 2 && (
                          <button
                            type="button"
                            aria-pressed={showAiDeck}
                            onClick={() => {
                              playUiSoftTapSfx();
                              setAiChoiceDeckActive((v) => !v);
                              setHelpPanel(null);
                            }}
                            className={`px-1.5 py-0.5 rounded text-[10px] cursor-pointer transition-colors ${
                              showAiDeck
                                ? 'bg-[var(--accent)] text-[var(--accent-fg)] font-semibold'
                                : 'text-[var(--accent)] hover:bg-[var(--accent-soft)] font-medium'
                            }`}
                            title="切换为本轮 AI 结合最新旁白实时生成的专属剧情选项"
                          >
                            ✨ AI 实时
                          </button>
                        )}
                        {ACTION_STANCE_TABS.map((stanceLabel, idx) => {
                          const activeStance = !showAiDeck && actionVariant % ACTION_STANCE_TABS.length === idx;
                          return (
                            <button
                              key={stanceLabel}
                              type="button"
                              aria-pressed={activeStance}
                              onClick={() => {
                                playUiSoftTapSfx();
                                setAiChoiceDeckActive(false);
                                setActionVariant(idx);
                                setHelpPanel(null);
                              }}
                              className={`px-1.5 py-0.5 rounded text-[10px] cursor-pointer transition-colors ${
                                activeStance
                                  ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                                  : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                              }`}
                            >
                              {stanceLabel}
                            </button>
                          );
                        })}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          playUiSoftTapSfx();
                          setAiChoiceDeckActive(false);
                          setActionVariant((v) => (v + 1) % 4);
                          setHelpPanel(null);
                        }}
                        className="px-1.5 py-0.5 rounded border border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] hover:text-[var(--accent)] text-[10px] text-[var(--text-muted)] inline-flex items-center gap-0.5 cursor-pointer"
                        title="切换下一组剧情走向与行动思路（共 4 组 16 项）"
                      >
                        <RefreshCw className="w-2.5 h-2.5" />
                        <span>换一批</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setHelpPanel(startersOpen ? null : 'starters');
                        }}
                        aria-label="台词起头"
                        aria-pressed={startersOpen}
                        className={`px-1.5 py-0.5 rounded border text-[10px] inline-flex items-center gap-0.5 cursor-pointer ${
                          startersOpen
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-medium'
                            : 'border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:border-[var(--accent)] hover:text-[var(--text-main)]'
                        }`}
                        title="不会写行动台词？点一下自动帮你起头"
                      >
                        <Edit3 className="w-2.5 h-2.5" />
                        <span className="hidden xs:inline sm:inline">台词起头</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setHelpPanel(cheatSheetOpen ? null : 'cheat');
                        }}
                        aria-pressed={cheatSheetOpen}
                        className={`px-1.5 py-0.5 rounded border text-[10px] inline-flex items-center gap-0.5 cursor-pointer ${
                          cheatSheetOpen
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-medium'
                            : 'border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:border-[var(--accent)] hover:text-[var(--text-main)]'
                        }`}
                        title="10 秒看懂本局骰点、血量与推理规则"
                      >
                        <BookOpen className="w-2.5 h-2.5" />
                        <span>规则小抄</span>
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => setChoicesExpanded((v) => !v)}
                    className="text-[10px] text-[var(--text-muted)] hover:text-[var(--text-main)] inline-flex items-center gap-0.5 cursor-pointer shrink-0"
                  >
                    {choicesExpanded ? '收起' : '展开建议'}
                    {choicesExpanded ? <ChevronDown className="w-3 h-3" /> : <ChevronUp className="w-3 h-3" />}
                  </button>
                </div>
              </div>

              {/* Optional 10-Second Inline Beginner Cheat Sheet */}
              {choicesExpanded && cheatSheetOpen && (
                <div className="chronicle-beat-in rounded-xl border border-[var(--accent)]/45 bg-[var(--bg-elevated)] px-3 py-2 text-[11px] space-y-1.5 shadow-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[var(--accent)]">
                      {isDnd ? 'D&D 5e · 10 秒新手规则小抄' : 'CoC 7e · 10 秒新手规则小抄'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setHelpPanel(null)}
                      aria-label="关闭规则小抄"
                      className="p-0.5 rounded hover:bg-[var(--bg-panel)] text-[var(--text-muted)] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[10px] text-[var(--text-muted)] leading-relaxed">
                    <div>
                      <strong className="text-[var(--text-main)]">🎲 怎么算成功：</strong>
                      {isDnd
                        ? '掷 1d20 + 技能加值 ≥ 难度（一般 12）即成功，点数越高越好；骰出 20 大成功！'
                        : '掷 1d100 ≤ 你的技能值即成功，点数越小越好；失败也能靠「烧幸运」救回来！'}
                    </div>
                    <div>
                      <strong className="text-[var(--text-main)]">🧩 怎么推进剧情：</strong>
                      搜出 2–3 条线索后打开左侧「线索推理板」拼真相（猜错绝不扣血）；黑暗时点照明卡片可驱暗 +1 势头。
                    </div>
                    <div>
                      <strong className="text-[var(--text-main)]">💬 怎么自由扮演：</strong>
                      不用背任何指令！用大白话直接说“我想做什么”，或者点卡片右上角的 ✏️ 先改成自己的话再发。
                    </div>
                    <div>
                      <strong className="text-[var(--text-main)]">⚡ 快捷键：</strong>
                      键盘 <kbd className="px-1 rounded border border-[var(--border)]">1</kbd>–<kbd className="px-1 rounded border border-[var(--border)]">4</kbd> 选卡 ·{' '}
                      <kbd className="px-1 rounded border border-[var(--border)]">Z</kbd> 禅模式 · 点任意检定卡的「看懂这次判定」可随时复习。
                    </div>
                  </div>
                </div>
              )}

              {/* Optional Natural-Chinese Roleplay Sentence Starters */}
              {choicesExpanded && startersOpen && roleplayStarters.length > 0 && (
                <div className="chronicle-beat-in rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)]/85 px-2.5 py-2 flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="text-[10px] text-[var(--text-muted)] shrink-0">点一下帮我起头：</span>
                  {roleplayStarters.map((chip) => (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => {
                        playUiSoftTapSfx();
                        setInput(chip.draft);
                        notifyTyping(chip.draft);
                        setHelpPanel(null);
                        textareaRef.current?.focus();
                      }}
                      className="px-2 py-0.5 rounded-full border border-[var(--border)] bg-[var(--bg-panel)] hover:border-[var(--accent)] hover:text-[var(--accent)] text-[11px] text-[var(--text-main)] cursor-pointer transition-colors"
                    >
                      「{chip.label}」
                    </button>
                  ))}
                </div>
              )}

              {/* Optional Mechanic & Consequence Preview Popover when user clicks "?" on a card */}
              {choicesExpanded && selectedBeginnerOpt && (
                <div className="chronicle-beat-in rounded-xl border border-[var(--accent)]/45 bg-[var(--bg-elevated)] px-3 py-2 text-[11px] space-y-1.5 shadow-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[var(--text-main)] truncate">
                      {selectedBeginnerOpt.label} · 规则与后果透视
                    </span>
                    <button
                      type="button"
                      onClick={() => setHelpPanel(null)}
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
                  {beginnerOptions.map((opt, idx) => {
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
                                : opt.iconKind === 'lamp'
                                  ? Flame
                                  : opt.iconKind === 'combat'
                                    ? Swords
                                    : opt.iconKind === 'deduce'
                                      ? Puzzle
                                      : opt.iconKind === 'travel'
                                        ? Compass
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
                          showAiDeck ? 'ai-choice-card ' : ''
                        }${
                          inspecting
                            ? 'border-[var(--accent)]'
                            : opt.highlightTag
                              ? 'border-[var(--accent)]/45'
                              : 'border-[var(--border)]'
                        }`}
                      >
                        <button
                          type="button"
                          aria-label={`建议行动 ${idx + 1} · ${opt.riskLabel} · ${opt.oddsLabel}`}
                          aria-description={`${opt.label} · ${opt.shortPitch}`}
                          disabled={isStreaming}
                          onClick={() => triggerBeginnerOption(opt)}
                          className="flex-1 text-left px-2.5 py-1.5 min-w-0 space-y-0.5 cursor-pointer disabled:opacity-45"
                        >
                          <div className="flex flex-col items-start sm:flex-row sm:items-center justify-between gap-1">
                            <span className="max-w-full inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-main)] group-hover:text-[var(--accent)] truncate">
                              <kbd className="hidden lg:inline opacity-45 text-[10px]">{idx + 1}</kbd>
                              <ChoiceIcon className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                              <span className="whitespace-normal line-clamp-2 sm:truncate sm:block">{opt.label}</span>
                            </span>
                            <span className="inline-flex items-center gap-1 shrink-0">
                              {opt.highlightTag && (
                                <span className="hidden md:inline px-1.5 py-0.2 rounded-full bg-[var(--accent)]/15 text-[var(--accent)] text-[9px] font-semibold">
                                  {opt.highlightTag}
                                </span>
                              )}
                              {!opt.highlightTag && opt.branchTag && (
                                <span className="hidden lg:inline px-1.5 py-0.2 rounded-full border border-[var(--border)] bg-[var(--bg-panel)]/70 text-[var(--text-muted)] text-[9px]">
                                  {opt.branchTag}
                                </span>
                              )}
                              <span className={`px-1.5 py-0.2 rounded-full border text-[10px] font-medium shrink-0 ${oddsTone}`}>
                                {opt.oddsLabel}
                              </span>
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
                            onClick={() => setHelpPanel(inspecting ? null : opt.id)}
                            aria-expanded={inspecting}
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

              {choicesExpanded && (liveAiChoices.length > 0 || microBranchOptions.length > 0) && (
                <div className="micro-branch-strip flex items-center gap-1.5 overflow-x-auto pt-0.5 pb-0.5 text-[10px]">
                  <span className="text-[var(--accent)] shrink-0 font-semibold">
                    {liveAiChoices.length > 0 ? '✨ AI 实时：' : '细化走向：'}
                  </span>
                  {liveAiChoices.map((choice, cIdx) => (
                    <button
                      key={choice.id}
                      type="button"
                      aria-label={`AI 实时选项 ${cIdx + 1} · ${choice.tag}`}
                      disabled={isStreaming}
                      onClick={() => {
                        playUiSoftTapSfx();
                        setHelpPanel(null);
                        void sendAction(choice.actionText);
                      }}
                      title={`${choice.tag} · ${choice.actionText}`}
                      className="micro-branch-chip shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full border border-[var(--accent)]/45 bg-[var(--accent-soft)]/60 hover:border-[var(--accent)] hover:bg-[var(--accent-soft)] text-[var(--text-main)] cursor-pointer disabled:opacity-45 transition-colors"
                    >
                      <span aria-hidden="true">✦</span>
                      <span>{choice.label}</span>
                      <span className="hidden lg:inline text-[9px] text-[var(--accent)]">· {choice.tag}</span>
                    </button>
                  ))}
                  {microBranchOptions.map((chip) => (
                    <button
                      key={chip.id}
                      type="button"
                      disabled={isStreaming}
                      onClick={() => {
                        playUiSoftTapSfx();
                        setHelpPanel(null);
                        void sendAction(chip.actionText);
                      }}
                      title={`${chip.branchTag} · 点击发送单拍微步行动`}
                      className="micro-branch-chip shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full border border-[var(--border)] bg-[var(--bg-elevated)]/80 hover:border-[var(--accent)] hover:text-[var(--accent)] text-[var(--text-main)] cursor-pointer disabled:opacity-45 transition-colors"
                    >
                      <span aria-hidden="true">{chip.icon}</span>
                      <span>{chip.label}</span>
                      <span className="hidden lg:inline text-[9px] text-[var(--text-muted)]">· {chip.branchTag}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {!beginnerMode && !whisperTargetSeatId && !isStreaming && liveAiChoices.length > 0 && (
            <div className="micro-branch-strip flex items-center gap-1.5 overflow-x-auto pt-0.5 pb-0.5 text-[10px]">
              <span className="text-[var(--accent)] shrink-0 font-semibold">✨ AI 实时分支：</span>
              {liveAiChoices.map((choice, cIdx) => (
                <button
                  key={choice.id}
                  type="button"
                  aria-label={`AI 实时选项 ${cIdx + 1} · ${choice.tag}`}
                  onClick={() => {
                    playUiSoftTapSfx();
                    void sendAction(choice.actionText);
                  }}
                  title={`${choice.tag} · ${choice.actionText}`}
                  className="micro-branch-chip shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full border border-[var(--accent)]/40 bg-[var(--accent-soft)]/50 hover:border-[var(--accent)] text-[var(--text-main)] cursor-pointer transition-colors"
                >
                  <span aria-hidden="true">✦</span>
                  <span>{choice.label}</span>
                </button>
              ))}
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
        <form onSubmit={handleSubmit} className="relative w-full max-w-[780px] mx-auto mt-1.5 shrink-0 flex gap-2 items-end">
          {keys.menu}
          <textarea
            ref={textareaRef}
            aria-label="行动输入"
            onFocus={keys.reset}
            rows={1}
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              keys.reset();
              notifyTyping(e.target.value);
            }}
            onBlur={() => sendTyping(false)}
            onKeyDown={(e) => {
              if (keys.handle(e)) return;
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
              className="scene-primary-cta touch-target-mobile h-11 px-4 rounded-xl bg-[var(--accent)] text-[var(--accent-fg)] font-semibold text-sm inline-flex items-center justify-center gap-1.5 disabled:opacity-40 cursor-pointer shrink-0"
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
