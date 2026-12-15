import { toast } from '../components/Feedback';
import type { MapAction, Revision, TacticalMapState, WorldState } from '@tavern/core';
import { create } from 'zustand';
import {
  apiJson,
  connectCampaignWebSocket,
  downloadFromApi,
  generateActionId,
  generateClientId,
  getStoredSeatSession,
  setDesktopLanMode,
  storeSeatSession,
  streamPostSse
} from '../api/client';
import type {
  BestiaryTemplate,
  BlindZoneMessage,
  Campaign,
  CampaignMode,
  CampaignPlayStyle,
  CampaignStateResponse,
  CampaignsListResponse,
  CutsceneBanner,
  DeductionDifficulty,
  DiceStageRoll,
  GameEvent,
  InitiativeState,
  InvestigatorState,
  LlmSettings,
  LocalRuntimeDiscovery,
  ModuleListItem,
  ModulePack,
  NetworkInfo,
  OnlineMember,
  OocChatMessage,
  RoomInfo,
  RoomPreview,
  RosterCharacterRecord,
  RulesetManifestSummary,
  SeatSession,
  TableAssist,
  TablePoll,
  TableReaction,
  TunnelStatus,
  TurnSpotlight,
  TurnStageStatus,
  UiViewMode,
  VfxBurst,
  WsConnectionStatus,
  WsSyncStatus
} from '../types/api';
import {
  getSfxEnabled,
  playClueChimeSfx,
  playCombatHitSfx,
  playCritSfx,
  playCutsceneStingSfx,
  playDestinyCardSfx,
  playBandSting,
  playDiceRollSfx,
  playFumbleSfx,
  playOmenTick,
  playHealSfx,
  playMomentumSfx,
  playPageTurnSfx,
  playSanShockSfx,
  setSfxEnabled
} from '../utils/sfx';
import { safeLocalGet, safeLocalRemove, safeLocalSet } from '../utils/safeStorage';

function resolveEffectiveAudience(
  mode: UiViewMode,
  hasSeatSession: boolean
): 'player' | 'gm' {
  if (hasSeatSession) return 'player';
  if (mode === 'gm_debug') return 'gm';
  return 'player';
}

let stateRequestSeq = 0;
let wsSessionSeq = 0;
let turnSubmitLock = false;
const lastQuickActionAt = new Map<string, number>();
let realtime: Awaited<ReturnType<typeof connectCampaignWebSocket>> | null = null;
type MapPing = { branchId: string; playerName: string; x: number; y: number; color: string; time: number };

const DRAFT_KEY_PREFIX = 'trpg_draft_';
function readPersistedDraft(campaignId: string): string {
  return safeLocalGet(`${DRAFT_KEY_PREFIX}${campaignId}`) ?? '';
}

function writePersistedDraft(campaignId: string, text: string): void {
  if (text.length > 0) {
    safeLocalSet(`${DRAFT_KEY_PREFIX}${campaignId}`, text);
  } else {
    safeLocalRemove(`${DRAFT_KEY_PREFIX}${campaignId}`);
  }
}

function isQuickDebounceBlocked(key: string, windowMs = 350): boolean {
  const now = Date.now();
  const prev = lastQuickActionAt.get(key) ?? 0;
  if (now - prev < windowMs) return true;
  lastQuickActionAt.set(key, now);
  return false;
}

let errorBannerSeq = 0;

function applyFriendlyTurnError(
  raw: string,
  getSettings: () => LlmSettings | null,
  applyImmediate: (banner: string) => void,
  updateBannerOnly: (banner: string) => void
): void {
  const seq = ++errorBannerSeq;
  if (!raw) {
    applyImmediate('本次行动响应失败，请检查网络或安全重试。');
    return;
  }
  const looksUpstreamOrTransport =
    /HTTP\s*(?:4\d\d|5\d\d)|\b(?:401|402|403|404|408|429|500|502|503|504)\b|timeout|timed out|aborted|fetch failed|failed to fetch|network|offline|unauthorized|invalid_api_key|quota|rate limit|not found|cors|<!doctype|<html|unexpected token|unexpected end|空流|意外中断|empty stream|empty response|econn|enotfound|响应超时/i.test(
      raw
    );
  if (!looksUpstreamOrTransport) {
    applyImmediate(raw);
    return;
  }
  applyImmediate('连接或模型响应异常，请检查网络与模型设置后点击「安全重试」。');
  const settings = getSettings();
  const provider = settings?.provider && settings.provider !== 'mock' ? settings.provider : 'openai-compat';
  void import('@tavern/core/browser')
    .then(({ formatUserFacingLlmError }) => {
      if (errorBannerSeq !== seq) return;
      updateBannerOnly(
        formatUserFacingLlmError({
          provider,
          baseUrl: settings?.baseUrl ?? '',
          model: settings?.model ?? '',
          rawError: raw
        })
      );
    })
    .catch(() => {});
}

function withBoard(st: CampaignStateResponse, headRevisionId: string, tacticalMap: TacticalMapState | undefined | null) {
  return { ...st, activeBranch: { ...st.activeBranch, headRevisionId },
    branches: st.branches.map(b => b.id === st.activeBranch.id ? { ...b, headRevisionId } : b),
    projectedState: { ...st.projectedState, tacticalMap } };
}

const BEGINNER_MODE_KEY = 'trpg_beginner_mode';
const DICE_ANIM_KEY = 'trpg_dice_anim';
const VFX_ENABLED_KEY = 'trpg_vfx_enabled';
const CUTSCENE_ENABLED_KEY = 'trpg_cutscene_enabled';
const CUSTOM_BESTIARY_KEY = 'trpg_custom_bestiary_v1';

function loadBeginnerMode(): boolean {
  return safeLocalGet(BEGINNER_MODE_KEY) !== '0';
}

function loadDiceAnimEnabled(): boolean {
  return safeLocalGet(DICE_ANIM_KEY) !== '0';
}

function loadVfxEnabled(): boolean {
  return safeLocalGet(VFX_ENABLED_KEY) !== '0';
}

function loadCutsceneEnabled(): boolean {
  return safeLocalGet(CUTSCENE_ENABLED_KEY) !== '0';
}

function loadCustomBestiary(): BestiaryTemplate[] {
  try {
    const raw = safeLocalGet(CUSTOM_BESTIARY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as BestiaryTemplate[]) : [];
  } catch {
    return [];
  }
}

function extractDiceStageRoll(events: GameEvent[]): DiceStageRoll | null {
  for (const ev of events) {
    const p = ev.payload;
    if (ev.eventType === 'SKILL_CHECK_RESOLVED') {
      const isD20 = p.dieType === 'd20';
      const tier = String(p.tier ?? '');
      const ok = Boolean(p.success);
      const outcome: DiceStageRoll['outcome'] =
        tier === 'critical' ? 'critical' : tier === 'fumble' ? 'fumble' : ok ? 'success' : 'failure';
      const badgeMap: Record<string, string> = {
        critical: isD20 ? '大成功 Nat 20!' : '大成功！',
        extreme: '极难成功',
        hard: '困难成功',
        regular: '检定成功',
        failure: '检定失败',
        fumble: isD20 ? '大失败 Nat 1!' : '大失败！'
      };
      return {
        id: ev.id,
        actorName: String(p.actorName ?? '调查员'),
        title: `${String(p.skillName ?? '')}检定`,
        dieLabel: isD20 ? '1d20' : '1d100',
        value: Number(p.roll ?? 0),
        maxFace: isD20 ? 20 : 100,
        formula: isD20
          ? `1d20(${String(p.roll)}) ${Number(p.modifier ?? 0) >= 0 ? '+' : ''}${String(p.modifier ?? 0)} = ${String(p.total ?? p.roll)} vs DC ${String(p.requiredThreshold)}`
          : `1d100 = ${String(p.roll)} / ≤${String(p.requiredThreshold)}`,
        outcome,
        badgeText: badgeMap[tier] ?? (ok ? '成功' : '失败'),
        subtitle: typeof p.reason === 'string' && p.reason.trim() ? p.reason.slice(0, 48) : undefined
      };
    }
    if (ev.eventType === 'SAN_CHECK_RESOLVED') {
      const shock = Boolean(p.temporaryInsanityTriggered) || Boolean(p.indefiniteInsanityTriggered) || Number(p.sanLoss ?? 0) >= 5;
      return {
        id: ev.id,
        actorName: String(p.actorName ?? '调查员'),
        title: '理智检定 (SAN)',
        dieLabel: '1d100',
        value: Number(p.roll ?? 0),
        maxFace: 100,
        formula: `${String(p.roll)} / SAN ${String(p.currentSan)} · 损失 -${String(p.sanLoss)}`,
        outcome: shock ? 'san_shock' : p.success ? 'success' : 'failure',
        badgeText: shock ? '理智崩塌！' : p.success ? '守住理智' : `SAN -${String(p.sanLoss)}`,
        subtitle: typeof p.madnessSymptom === 'string' && p.madnessSymptom ? `疯狂症状：${p.madnessSymptom}` : String(p.reason ?? '')
      };
    }
    if (ev.eventType === 'COC_COMBAT_RESOLVED') {
      const won = p.winner === 'attacker';
      const counter = p.winner === 'defender' && p.defenseMode === 'fight_back';
      return {
        id: ev.id,
        actorName: String(p.actorName ?? '攻击者'),
        title: `${String(p.attackSkill ?? '格斗')} → ${String(p.targetName ?? '目标')}`,
        dieLabel: '1d100',
        value: Number(p.attackRoll ?? 0),
        maxFace: 100,
        formula: won
          ? `命中 · 造成 ${String(p.damage ?? 0)} 伤害${p.majorWoundTriggered ? '（重伤！）' : ''}`
          : counter
            ? `遭反击 · 受 ${String(p.damage ?? 0)} 伤害`
            : '攻击未命中',
        outcome: p.attackTier === 'critical' ? 'critical' : p.attackTier === 'fumble' ? 'fumble' : won ? 'success' : 'failure',
        badgeText: won ? `命中 -${String(p.damage ?? 0)} HP` : counter ? '被反击！' : '未命中'
      };
    }
    if (ev.eventType === 'DND_ATTACK_RESOLVED') {
      const hit = Boolean(p.hit);
      return {
        id: ev.id,
        actorName: String(p.actorName ?? '冒险者'),
        title: `${String(p.attackName ?? '攻击')} → ${String(p.targetName ?? '目标')}`,
        dieLabel: '1d20',
        value: Number(p.roll ?? 0),
        maxFace: 20,
        formula: `1d20(${String(p.roll)})+${String(p.attackBonus ?? 0)}=${String(p.total ?? 0)} vs AC ${String(p.targetAc ?? 12)}`,
        outcome: p.critical ? 'critical' : Number(p.roll) === 1 ? 'fumble' : hit ? 'success' : 'failure',
        badgeText: hit ? `${p.critical ? '暴击！' : '命中'} -${String(p.damage ?? 0)} HP` : '未命中'
      };
    }
    if (ev.eventType === 'SAVING_THROW_RESOLVED') {
      const ok = Boolean(p.success);
      return {
        id: ev.id,
        actorName: String(p.actorName ?? '冒险者'),
        title: `${String(p.ability ?? '')}豁免`,
        dieLabel: '1d20',
        value: Number(p.roll ?? 0),
        maxFace: 20,
        formula: `总值 ${String(p.total ?? 0)} vs DC ${String(p.dc ?? 12)}`,
        outcome: Number(p.roll) === 20 ? 'critical' : Number(p.roll) === 1 ? 'fumble' : ok ? 'success' : 'failure',
        badgeText: ok ? '豁免成功' : '豁免失败'
      };
    }
    if (ev.eventType === 'DEATH_SAVE_RESOLVED') {
      const out = String(p.outcome ?? '');
      return {
        id: ev.id,
        actorName: String(p.actorName ?? '冒险者'),
        title: '死亡豁免',
        dieLabel: '1d20',
        value: Number(p.roll ?? 0),
        maxFace: 20,
        formula: `1d20 = ${String(p.roll ?? 0)}`,
        outcome: out === 'revive' ? 'critical' : out === 'crit_fail' ? 'fumble' : out === 'success' ? 'success' : 'failure',
        badgeText: out === 'revive' ? '奇迹苏醒！' : out === 'crit_fail' ? '双倍失败！' : out === 'success' ? '成功 +1' : '失败 +1'
      };
    }
    if (ev.eventType === 'DICE_ROLLED') {
      return {
        id: ev.id,
        actorName: String(p.label ?? '投骰'),
        title: String(p.notation ?? '1d100'),
        dieLabel: String(p.notation ?? 'd'),
        value: Number(p.total ?? 0),
        maxFace: String(p.notation ?? '').includes('100') ? 100 : 20,
        formula: `${String(p.notation)} = ${String(p.total)}`,
        outcome: 'neutral',
        badgeText: `结果 ${String(p.total)}`
      };
    }
  }
  return null;
}

function extractDiceStageQueue(events: GameEvent[]): DiceStageRoll[] {
  const queue: DiceStageRoll[] = [];
  for (const ev of events) {
    const one = extractDiceStageRoll([ev]);
    if (!one) continue;
    const p = ev.payload;
    const band = typeof p.band === 'string' ? (p.band as DiceStageRoll['band']) : undefined;
    const tens = Array.isArray(p.tensDice) ? (p.tensDice as number[]) : undefined;
    const d20s = Array.isArray(p.rolls) ? (p.rolls as number[]) : undefined;
    queue.push({
      ...one,
      band,
      margin: typeof p.margin === 'number' ? p.margin : undefined,
      pairKey: ev.id,
      flavorLine: typeof p.flavorLine === 'string' ? p.flavorLine : undefined,
      consequences: Array.isArray(p.consequences) ? (p.consequences as { id: string; label: string }[]) : undefined,
      faces: {
        ...(tens && tens.length > 1 ? { tens, chosenTens: Number(p.chosenTens ?? tens[0]), units: Number(p.unitsDie ?? 0) } : {}),
        ...(d20s && d20s.length > 1 ? { d20s, kept: Number(p.roll ?? d20s[0]) } : {})
      }
    });
    const damage = Number(p.damage ?? p.sanLoss ?? 0);
    if ((ev.eventType === 'SAN_CHECK_RESOLVED' || ev.eventType === 'COC_COMBAT_RESOLVED' || ev.eventType === 'DND_ATTACK_RESOLVED') && damage > 0) {
      queue.push({
        id: `${ev.id}:follow`,
        pairKey: ev.id,
        actorName: one.actorName,
        title: ev.eventType === 'SAN_CHECK_RESOLVED' ? '理智损失' : '伤害',
        dieLabel: ev.eventType === 'DND_ATTACK_RESOLVED' ? String(p.damageNotation ?? 'dmg') : 'dmg',
        value: damage,
        maxFace: Math.max(4, damage),
        formula: ev.eventType === 'SAN_CHECK_RESOLVED' ? `SAN -${damage}` : `${damage} 点伤害`,
        outcome: one.outcome,
        badgeText: ev.eventType === 'SAN_CHECK_RESOLVED' ? `SAN -${damage}` : `-${damage}`,
        band
      });
    }
  }
  return queue;
}

const seenStageEventIds = new Set<string>();
const seenVfxEventIds = new Set<string>();
let activeStreamController: AbortController | null = null;
let typingPruneTimer: number | null = null;

interface AppStore {
  mapBusy: boolean;
  mapPing: MapPing | null;
  pingMap: (x: number, y: number) => void;
  mapCommand: (action: MapAction, payload: object) => Promise<boolean>;
  loading: boolean;
  campaigns: Campaign[];
  rulesets: RulesetManifestSummary[];
  activeCampaignId: string | null;
  campaignState: CampaignStateResponse | null;
  viewMode: UiViewMode;
  theme: 'dark' | 'light';
  settings: LlmSettings | null;
  isStreaming: boolean;
  turnStage: TurnStageStatus;
  streamingText: string;
  streamingEvents: GameEvent[];
  remoteTurnStage: TurnStageStatus;
  remoteStreamingText: string;
  remoteStreamingRevisionId: string | null;
  errorBanner: string | null;

  // Phase 2 Multiplayer & Module state
  wsStatus: WsConnectionStatus;
  wsSyncStatus: WsSyncStatus;
  wsLatencyMs: number | null;
  seatSession: SeatSession | null;
  pendingJoinCode: string | null;
  onlineMembers: OnlineMember[];
  oocMessages: OocChatMessage[];
  blindZoneMessages: BlindZoneMessage[];
  oocUnreadCount: number;
  oocOpen: boolean;
  turnSpotlight: TurnSpotlight | null;
  tableReactions: TableReaction[];
  modules: ModuleListItem[];
  rosterCharacters: RosterCharacterRecord[];
  roomInfo: RoomInfo | null;
  networkInfo: NetworkInfo | null;
  gmDraft: {
    campaignId: string;
    branchId: string;
    sourceRevisionId: string;
    draftText: string;
    suggestedChecks: string[];
  } | null;
  isDrafting: boolean;
  sfxEnabled: boolean;
  clueBoardRequested: boolean;
  requestClueBoard: () => void;
  selectedInvId: string;
  selectInvestigator: (id: string) => void;
  beginnerMode: boolean;
  diceAnimEnabled: boolean;
  vfxEnabled: boolean;
  cutsceneEnabled: boolean;
  activeDiceStage: DiceStageRoll[];
  settledDiceIds: string[];
  diceFastMotion: boolean;
  activeCutscene: CutsceneBanner | null;
  vfxBursts: VfxBurst[];
  customBestiary: BestiaryTemplate[];
  activePoll: TablePoll | null;
  pendingAssists: TableAssist[];
  selfReady: boolean;
  typingMembers: Array<{ seatId: string; playerName: string; expiresAt: number }>;
  composerDrafts: Record<string, string>;
  lastFailedTurn: {
    campaignId: string;
    options: {
      input?: string;
      actingActorId?: string;
      directCommand?: { actionType: string; payload: Record<string, unknown>; seatRole?: 'player' | 'gm' };
    };
  } | null;

  setComposerDraft: (campaignId: string, text: string) => void;
  retryLastFailedTurn: () => Promise<boolean>;
  setTheme: (theme: 'dark' | 'light') => void;
  toggleSfx: () => void;
  toggleBeginnerMode: () => void;
  toggleDiceAnim: () => void;
  toggleVfx: () => void;
  toggleCutscene: () => void;
  triggerCutscene: (banner: Omit<CutsceneBanner, 'id'>) => void;
  dismissCutscene: () => void;
  pushVfxBurst: (burst: Omit<VfxBurst, 'id' | 'createdAt'>) => void;
  importCustomBestiary: (templates: BestiaryTemplate[]) => number;
  clearCustomBestiary: () => void;
  dismissDiceStage: () => void;
  toggleDiceFast: () => void;
  commitDiceSettle: (stage: DiceStageRoll) => void;
  triggerTableEventsFeedback: (events: GameEvent[]) => void;
  createPoll: (question: string, options: string[]) => boolean;
  votePoll: (optionId: string) => boolean;
  closePoll: () => boolean;
  offerAssist: (targetActorId: string, note?: string, helperName?: string) => boolean;
  consumeAssist: (targetActorId?: string, assistId?: string) => void;
  toggleReady: () => void;
  resetAllReady: () => boolean;
  sendTyping: (active: boolean) => void;
  sendOocMessage: (text: string) => boolean;
  sendBlindZoneMessage: (text: string) => Promise<boolean>;
  setOocOpen: (open: boolean) => void;
  sendTableReaction: (emoji: string, label: string) => boolean;
  setTurnSpotlight: (targetSeatId: string | null, targetName?: string, note?: string) => boolean;
  reconnectRealtimeNow: () => void;
  abortActiveStream: () => void;
  setViewMode: (mode: UiViewMode) => Promise<void>;
  clearError: () => void;
  clearPendingJoinCode: () => void;

  bootstrap: () => Promise<void>;
  refreshCampaignList: () => Promise<void>;
  loadCampaignState: (campaignId: string, branchId?: string, modeOverride?: UiViewMode) => Promise<void>;
  selectCampaign: (campaignId: string) => Promise<void>;
  connectRealtime: (campaignId: string, mode?: UiViewMode) => Promise<void>;

  sendTurn: (params: {
    input?: string;
    actingActorId?: string;
    directCommand?: { actionType: string; payload: Record<string, unknown>; seatRole?: 'player' | 'gm' };
  }) => Promise<boolean>;
  swipeRevision: (revisionId: string) => Promise<void>;
  selectNarration: (revisionId: string, narrationId: string) => Promise<void>;
  forkBranch: (fromRevisionId: string, name?: string) => Promise<void>;
  switchBranch: (branchId: string) => Promise<void>;

  addLore: (entry: {
    title: string;
    keys: string[];
    content: string;
    visibility: 'public' | 'gm_secret';
    unlockClueId?: string | null;
    constant?: boolean;
  }) => Promise<void>;
  toggleLore: (loreId: string, enabled: boolean) => Promise<void>;
  deleteLore: (loreId: string) => Promise<void>;

  createCampaign: (payload: {
    name: string;
    mode: CampaignMode;
    playStyle?: CampaignPlayStyle;
    directorEnabled?: boolean;
    deductionDifficulty?: DeductionDifficulty;
    rulesetPackId: string;
    investigatorName?: string;
    investigatorOccupation?: string;
    investigator?: InvestigatorState;
    openingNarration?: string;
  }) => Promise<void>;
  renameCampaign: (name: string) => Promise<boolean>;
  setCampaignPlayStyle: (playStyle: CampaignPlayStyle) => Promise<boolean>;
  updateDirectorConfig: (patch: { directorEnabled?: boolean; deductionDifficulty?: DeductionDifficulty }) => Promise<boolean>;
  deleteCampaign: (campaignId: string) => Promise<boolean>;
  updateCharacterCard: (patch: {
    name?: string;
    description?: string;
    personality?: string;
    scenario?: string;
    narrativeGuidance?: string;
    avatarDataUrl?: string | null;
  }) => Promise<boolean>;

  saveSettings: (next: LlmSettings) => Promise<void>;
  testSettings: (cfg: LlmSettings) => Promise<{ ok: boolean; detail: string }>;
  detectLocalModels: () => Promise<LocalRuntimeDiscovery[]>;
  fetchRemoteModels: (payload: {
    provider: 'openai-compat' | 'anthropic' | 'gemini';
    baseUrl: string;
    apiKey: string;
  }) => Promise<{ ok: boolean; models: string[]; detail: string; suggestedBaseUrl?: string }>;

  // Phase 2 Actions
  loadModules: () => Promise<void>;
  launchModule: (moduleId: string, options?: { name?: string; mode?: CampaignMode; playStyle?: CampaignPlayStyle; directorEnabled?: boolean; deductionDifficulty?: DeductionDifficulty }) => Promise<void>;
  launchTutorial: () => Promise<void>;
  drawDestinyCard: (actorId?: string) => Promise<boolean>;
  spendMomentum: (actorId: string, purpose?: string) => Promise<boolean>;
  importModule: (payload: { kind: 'module_json' | 'markdown' | 'docx_base64'; payload: unknown; titleHint?: string }) => Promise<ModulePack>;
  exportCurrentModule: () => Promise<ModulePack | null>;

  fetchRoomAndNetwork: () => Promise<void>;
  rotateRoomCode: () => Promise<void>;
  toggleRoomAllowJoin: (allowJoin: boolean) => Promise<void>;
  installQuickTunnel: () => Promise<TunnelStatus>;
  startQuickTunnel: () => Promise<TunnelStatus>;
  stopQuickTunnel: () => Promise<TunnelStatus>;
  loadRoster: () => Promise<void>;
  saveToRoster: (payload: {
    id?: string;
    rulesetPackId: 'coc7e-subset' | 'dnd5e-subset';
    investigator: InvestigatorState;
    sourceCampaignName?: string | null;
  }) => Promise<RosterCharacterRecord>;
  deleteFromRoster: (rosterId: string) => Promise<void>;
  importFromRoster: (rosterId: string) => Promise<boolean>;
  releaseSeat: (seatId: string) => Promise<void>;
  toggleLanMode: (enabled: boolean) => Promise<void>;
  previewRoom: (code: string) => Promise<RoomPreview>;
  joinRoom: (payload: {
    roomCode: string;
    playerName: string;
    seatId?: string;
    occupation?: string;
    investigator?: InvestigatorState;
  }) => Promise<void>;
  restoreSeatSession: (session: SeatSession) => Promise<boolean>;
  leaveRoomSession: () => Promise<void>;
  exportSessionLog: (format: 'html' | 'markdown') => Promise<void>;
  exportCampaignArchive: () => Promise<void>;
  importCampaignArchiveFile: (file: File) => Promise<boolean>;

  requestGmDraft: (instruction: string, includeSecrets?: boolean) => Promise<void>;
  publishGmNarration: (text: string, targetSeatId?: string | null) => Promise<boolean>;
  clearGmDraft: () => void;
  triggerAiNpc: (npcSeatId: string, prompt?: string) => Promise<void>;

  // Phase 3 Actions
  generateInvestigator: (rulesetPackId: string, name?: string, occupation?: string) => Promise<InvestigatorState>;
  updateInvestigator: (actorId: string, patch: Partial<InvestigatorState>) => Promise<boolean>;
  requestCheck: (payload: {
    targetSeatId: string;
    targetName?: string;
    actorId?: string;
    skillName: string;
    difficulty?: 'regular' | 'hard' | 'extreme';
    reason?: string;
  }) => Promise<boolean>;
  shareHandout: (payload: {
    title: string;
    caption: string;
    imageDataUrl?: string;
    targetSeatId?: string | null;
  }) => Promise<boolean>;
  changeScene: (payload: { location: string; time: string; tension: string; backdropDataUrl?: string | null }) => Promise<boolean>;
  updateInitiative: (payload: InitiativeState) => Promise<boolean>;
  burnLuck: (payload: {
    actorId: string;
    amount: number;
    skillName: string;
    previousRoll?: number;
    requiredThreshold?: number;
    reason?: string;
  }) => Promise<boolean>;
  editNarration: (narrationId: string, content: string) => Promise<boolean>;
  editEventText: (eventId: string, text: string) => Promise<boolean>;
  refreshRollingSummary: (manualText?: string) => Promise<string | null>;
}

export const useAppStore = create<AppStore>((set, get) => ({
  mapBusy: false,
  mapPing: null,
  loading: true,
  campaigns: [],
  rulesets: [],
  activeCampaignId: null,
  campaignState: null,
  viewMode: 'trpg',
  theme: 'dark',
  settings: null,
  isStreaming: false,
  turnStage: { stage: 'idle', label: '' },
  streamingText: '',
  streamingEvents: [],
  remoteTurnStage: { stage: 'idle', label: '' },
  remoteStreamingText: '',
  remoteStreamingRevisionId: null,
  errorBanner: null,

  wsStatus: 'disconnected',
  wsSyncStatus: 'idle',
  wsLatencyMs: null,
  seatSession: getStoredSeatSession(),
  pendingJoinCode: null,
  onlineMembers: [],
  oocMessages: [],
  blindZoneMessages: [],
  oocUnreadCount: 0,
  oocOpen: false,
  turnSpotlight: null,
  tableReactions: [],
  modules: [],
  rosterCharacters: [],
  roomInfo: null,
  networkInfo: null,
  gmDraft: null,
  isDrafting: false,
  sfxEnabled: getSfxEnabled(),
  clueBoardRequested: false,
  requestClueBoard: () => set({ clueBoardRequested: true }),
  selectedInvId: '',
  selectInvestigator: (id) => set({ selectedInvId: id }),
  beginnerMode: loadBeginnerMode(),
  diceAnimEnabled: loadDiceAnimEnabled(),
  vfxEnabled: loadVfxEnabled(),
  cutsceneEnabled: loadCutsceneEnabled(),
  activeDiceStage: [],
  settledDiceIds: [],
  diceFastMotion: safeLocalGet('trpg_dice_fast') === '1',
  activeCutscene: null,
  vfxBursts: [],
  customBestiary: loadCustomBestiary(),
  activePoll: null,
  pendingAssists: [],
  selfReady: false,
  typingMembers: [],
  composerDrafts: {},
  lastFailedTurn: null,

  setComposerDraft: (campaignId, text) => {
    writePersistedDraft(campaignId, text);
    set((s) => {
      if ((s.composerDrafts[campaignId] ?? '') === text) return s;
      return { composerDrafts: { ...s.composerDrafts, [campaignId]: text } };
    });
  },

  retryLastFailedTurn: async () => {
    const last = get().lastFailedTurn;
    if (!last || last.campaignId !== get().activeCampaignId || get().isStreaming) return false;
    return get().sendTurn(last.options);
  },

  setTheme: (theme) => {
    document.documentElement.setAttribute('data-theme', theme);
    set({ theme });
    toast(theme === 'dark' ? '已切换至暗色剧场' : '已切换至护眼羊皮纸', 'info');
  },

  toggleSfx: () => {
    const next = !get().sfxEnabled;
    setSfxEnabled(next);
    set({ sfxEnabled: next });
  },

  toggleBeginnerMode: () => {
    const next = !get().beginnerMode;
    safeLocalSet(BEGINNER_MODE_KEY, next ? '1' : '0');
    set({ beginnerMode: next });
  },

  toggleDiceAnim: () => {
    const next = !get().diceAnimEnabled;
    safeLocalSet(DICE_ANIM_KEY, next ? '1' : '0');
    set({ diceAnimEnabled: next, ...(next ? {} : { activeDiceStage: [] }) });
  },

  toggleVfx: () => {
    const next = !get().vfxEnabled;
    safeLocalSet(VFX_ENABLED_KEY, next ? '1' : '0');
    set({ vfxEnabled: next, ...(next ? {} : { vfxBursts: [] }) });
  },

  toggleCutscene: () => {
    const next = !get().cutsceneEnabled;
    safeLocalSet(CUTSCENE_ENABLED_KEY, next ? '1' : '0');
    set({ cutsceneEnabled: next, ...(next ? {} : { activeCutscene: null }) });
  },

  triggerCutscene: (banner) => {
    if (!get().cutsceneEnabled) return;
    const id = generateClientId('cutscene');
    set({ activeCutscene: { ...banner, id } });
    if (get().sfxEnabled) {
      playCutsceneStingSfx(banner.kind);
    }
  },

  dismissCutscene: () => set({ activeCutscene: null }),

  pushVfxBurst: (burst) => {
    if (!get().vfxEnabled) return;
    const id = generateClientId('vfx');
    const createdAt = Date.now();
    const item: VfxBurst = { ...burst, id, createdAt };
    set((s) => ({ vfxBursts: [...s.vfxBursts.slice(-6), item] }));
    window.setTimeout(() => {
      set((s) => ({ vfxBursts: s.vfxBursts.filter((b) => b.id !== id) }));
    }, 1700);
  },

  importCustomBestiary: (templates) => {
    const existing = get().customBestiary;
    const byId = new Map<string, BestiaryTemplate>();
    for (const item of existing) byId.set(item.id, item);
    for (const item of templates) byId.set(item.id, item);
    const merged = Array.from(byId.values());
    safeLocalSet(CUSTOM_BESTIARY_KEY, JSON.stringify(merged));
    set({ customBestiary: merged });
    return templates.length;
  },

  clearCustomBestiary: () => {
    safeLocalRemove(CUSTOM_BESTIARY_KEY);
    set({ customBestiary: [] });
  },

  dismissDiceStage: () => set((s) => {
    const head = s.activeDiceStage[0];
    if (!head) return { activeDiceStage: [] };
    const pair = head.pairKey;
    const rest = pair ? s.activeDiceStage.filter((roll) => roll.pairKey !== pair) : s.activeDiceStage.slice(1);
    return { activeDiceStage: rest };
  }),

  toggleDiceFast: () => set((s) => {
    const next = !s.diceFastMotion;
    safeLocalSet('trpg_dice_fast', next ? '1' : '0');
    return { diceFastMotion: next };
  }),

  commitDiceSettle: (stage) => {
    set((s) => ({
      settledDiceIds: s.settledDiceIds.includes(stage.id)
        ? s.settledDiceIds
        : [...s.settledDiceIds, stage.id].slice(-80)
    }));
    const band =
      stage.band ??
      (stage.outcome === 'critical'
        ? 'critical'
        : stage.outcome === 'fumble'
          ? 'fumble'
          : stage.outcome === 'san_shock'
            ? 'san_shock'
            : stage.outcome === 'success'
              ? 'success'
              : 'failure');
    if (get().sfxEnabled) {
      playBandSting(band);
    }
    if (!get().vfxEnabled) return;
    if (band === 'fumble') {
      document.documentElement.classList.add('table-shake');
      window.setTimeout(() => document.documentElement.classList.remove('table-shake'), 320);
      get().pushVfxBurst({ kind: 'fumble_recoil', label: '大失败' });
    } else if (band === 'critical') {
      get().pushVfxBurst({ kind: 'combat_crit', label: '大成功', sublabel: stage.badgeText });
    } else if (band === 'narrow_loss') {
      get().pushVfxBurst({ kind: 'san_glitch', label: '只差一线' });
    }
  },

  triggerTableEventsFeedback: (events) => {
    const incoming = extractDiceStageQueue(events).filter((stage) => !seenStageEventIds.has(stage.id));
    for (const stage of incoming) {
      seenStageEventIds.add(stage.id);
      if (seenStageEventIds.size > 120) {
        const first = seenStageEventIds.values().next().value;
        if (first) seenStageEventIds.delete(first);
      }
    }
    if (incoming.length > 0) {
      if (get().diceAnimEnabled) {
        set((s) => ({ activeDiceStage: [...s.activeDiceStage, ...incoming].slice(-8) }));
      } else {
        for (const stage of incoming) get().commitDiceSettle(stage);
      }
    }

    // Trigger canvas VFX bursts & dramatic cutscenes (deduplicated per event id)
    for (const ev of events) {
      if (seenVfxEventIds.has(ev.id)) continue;
      seenVfxEventIds.add(ev.id);
      if (seenVfxEventIds.size > 160) {
        const first = seenVfxEventIds.values().next().value;
        if (first) seenVfxEventIds.delete(first);
      }
      const p = ev.payload;

      // Independent omen tension tick so failed SAN/combat checks never have their primary VFX swallowed
      if (ev.eventType === 'OMEN_NUDGED' || (typeof p.omenDelta === 'number' && Number(p.omenDelta) > 0)) {
        if (get().sfxEnabled && Number(p.omenDelta ?? 1) > 0) playOmenTick();
      }

      if (ev.eventType === 'DESTINY_CARD_DRAWN' || ev.eventType === 'DESTINY_REVEALED') {
        const isHiddenCard = ev.eventType === 'DESTINY_CARD_DRAWN' && Boolean(p.hidden);
        if (!isHiddenCard) {
          if (get().sfxEnabled) playDestinyCardSfx();
          get().pushVfxBurst({
            kind: 'destiny_card',
            label: `🃏 ${String(p.title ?? '命运事件')}`,
            sublabel: String(p.effectHint ?? p.subtitle ?? '')
          });
          get().triggerCutscene({
            kind: 'destiny',
            eyebrow: '命运牌翻开 · 局势突变',
            title: String(p.title ?? '命运转折'),
            subtitle: String(p.description ?? p.effectHint ?? ''),
            durationMs: 2200
          });
        }
      } else if (ev.eventType === 'DEDUCTION_SOLVED') {
        get().pushVfxBurst({
          kind: 'clue_starburst',
          label: `🧩 推理成立`,
          sublabel: String(p.title ?? '')
        });
        if (get().sfxEnabled) playClueChimeSfx();
      } else if (ev.eventType === 'ITEM_USED') {
        const hpDelta = Number(p.hpDelta ?? 0);
        if (hpDelta > 0) {
          get().pushVfxBurst({ kind: 'heal_motes', label: `💚 +${hpDelta} HP`, sublabel: String(p.itemName ?? '') });
          if (get().sfxEnabled) playHealSfx();
        } else if (Boolean(p.illuminatedScene)) {
          get().pushVfxBurst({ kind: 'clue_starburst', label: '🔦 驱散昏暗', sublabel: String(p.itemName ?? '') });
          if (get().sfxEnabled) playClueChimeSfx();
        }
      } else if (ev.eventType === 'COC_COMBAT_RESOLVED') {
        const dmg = Number(p.damage ?? 0);
        if (p.winner === 'attacker' && dmg > 0) {
          get().pushVfxBurst({
            kind: p.attackTier === 'critical' ? 'combat_crit' : 'combat_hit',
            label: `${p.attackTier === 'critical' ? '⚡ 暴击 ' : '⚔️ '}-${dmg} HP`,
            sublabel: String(p.targetName ?? '')
          });
        } else if (p.winner === 'defender' && p.defenseMode === 'fight_back' && dmg > 0) {
          get().pushVfxBurst({
            kind: 'combat_hit',
            label: `🛡️ 反击 -${dmg} HP`,
            sublabel: String(p.actorName ?? '')
          });
        }
      } else if (ev.eventType === 'DND_ATTACK_RESOLVED') {
        const dmg = Number(p.damage ?? 0);
        if (p.hit && dmg > 0) {
          get().pushVfxBurst({
            kind: p.critical ? 'combat_crit' : 'combat_hit',
            label: `${p.critical ? '⚡ 暴击 ' : '⚔️ '}-${dmg} HP`,
            sublabel: String(p.targetName ?? '')
          });
        }
      } else if (ev.eventType === 'SPELL_CAST') {
        get().pushVfxBurst({
          kind: 'spell_nova',
          label: `✨ ${String(p.spellName ?? '奥术法术')}`,
          sublabel: Number(p.slotLevel ?? 0) > 0 ? `${String(p.slotLevel)} 环法术` : '戏法'
        });
      } else if (ev.eventType === 'HEALING_APPLIED' || ev.eventType === 'REST_TAKEN') {
        const amt = Number(p.amount ?? p.hpRestored ?? 0);
        if (amt > 0) {
          get().pushVfxBurst({ kind: 'heal_motes', label: `💚 +${amt} HP`, sublabel: String(p.targetName ?? p.actorName ?? '') });
          if (get().sfxEnabled) playHealSfx();
        }
      } else if (ev.eventType === 'SAN_CHECK_RESOLVED') {
        const loss = Number(p.sanLoss ?? 0);
        if (loss > 0) {
          get().pushVfxBurst({
            kind: 'san_glitch',
            label: `🧠 SAN -${loss}`,
            sublabel: typeof p.madnessSymptom === 'string' && p.madnessSymptom ? p.madnessSymptom : undefined
          });
        }
      } else if (ev.eventType === 'CLUE_REVEALED') {
        get().pushVfxBurst({
          kind: 'clue_starburst',
          label: `🔑 发现线索`,
          sublabel: String(p.title ?? '')
        });
        if (get().sfxEnabled) playClueChimeSfx();
      } else if (ev.eventType === 'HANDOUT_SHARED' || ev.eventType === 'CHECK_REQUESTED') {
        if (get().sfxEnabled) playClueChimeSfx();
      } else if (ev.eventType === 'MOMENTUM_SPENT') {
        get().pushVfxBurst({
          kind: 'momentum_surge',
          label: '🔥 燃放团队势头！',
          sublabel: String(p.purpose ?? '奖励骰 / 优势')
        });
        if (get().sfxEnabled) playMomentumSfx();
      } else if (ev.eventType === 'SCENE_CHANGED') {
        if (get().sfxEnabled) playPageTurnSfx();
        get().triggerCutscene({
          kind: 'scene',
          eyebrow: '场景转场',
          title: String(p.location ?? '新区域'),
          subtitle: `${String(p.time ?? '')} · ${String(p.tension ?? '')}`,
          durationMs: 1900
        });
      } else if (ev.eventType === 'INVESTIGATOR_ADDED') {
        const inv = p.investigator as { name?: string; occupation?: string; isEnemy?: boolean } | undefined;
        if (inv?.isEnemy) {
          get().triggerCutscene({
            kind: 'encounter',
            eyebrow: '突发遭遇 · 战斗打响',
            title: inv.name || '敌对目标现身',
            subtitle: inv.occupation || '请立即准备检定或展开对抗！',
            durationMs: 2000
          });
        }
      } else if (ev.eventType === 'CLOCK_ADVANCED') {
        const cur = Number(p.current ?? 0);
        const max = Number(p.max ?? 4);
        if (p.visibility === 'public' && cur >= max) {
          get().triggerCutscene({
            kind: 'crisis',
            eyebrow: '进度时钟满格 · 危机触发',
            title: String(p.title ?? '危机降临'),
            subtitle: typeof p.note === 'string' && p.note ? p.note : '局势已经迈入关键拐点！',
            durationMs: 2300
          });
        }
      }
    }
  },

  createPoll: (question, options) => {
    if (isQuickDebounceBlocked('poll_create')) return false;
    const sent = realtime?.send({ type: 'poll_create', action_id: generateActionId(), question, options });
    if (!sent) set({ errorBanner: '联机连接尚未就绪，暂时无法发起队伍表决。' });
    return Boolean(sent);
  },

  votePoll: (optionId) => {
    if (isQuickDebounceBlocked(`poll_vote:${optionId}`)) return false;
    const sent = realtime?.send({ type: 'poll_vote', action_id: generateActionId(), optionId });
    if (!sent) set({ errorBanner: '联机连接尚未就绪，暂时无法投票。' });
    return Boolean(sent);
  },

  closePoll: () => {
    if (isQuickDebounceBlocked('poll_close')) return false;
    return Boolean(realtime?.send({ type: 'poll_close', action_id: generateActionId() }));
  },

  offerAssist: (targetActorId, note, helperName) => {
    const sent = realtime?.send({ type: 'offer_assist', action_id: generateActionId(), targetActorId, note, helperName });
    if (!sent) set({ errorBanner: '联机连接尚未就绪，暂时无法发送协助。' });
    return Boolean(sent);
  },

  consumeAssist: (targetActorId, assistId) => {
    realtime?.send({ type: 'consume_assist', action_id: generateActionId(), targetActorId, assistId });
  },

  toggleReady: () => {
    const next = !get().selfReady;
    const sent = realtime?.send({ type: 'set_ready', action_id: generateActionId(), ready: next });
    if (sent) {
      set({ selfReady: next });
    } else {
      set({ errorBanner: '联机连接尚未就绪，请稍候重试准备状态。' });
    }
  },

  resetAllReady: () => {
    const sent = realtime?.send({ type: 'reset_ready', action_id: generateActionId() });
    if (sent) set({ selfReady: false });
    return Boolean(sent);
  },

  sendTyping: (active) => {
    realtime?.send({ type: 'typing', active });
  },

  sendOocMessage: (text) => {
    const clean = text.trim();
    if (!clean) return false;
    const sent = realtime?.send({ type: 'ooc_chat', action_id: generateActionId(), text: clean });
    if (!sent) set({ errorBanner: '联机连接尚未就绪，暂时无法发送桌外消息。' });
    return Boolean(sent);
  },

  sendBlindZoneMessage: async (text) => {
    const clean = text.trim();
    const st = get().campaignState;
    if (!clean || !st) return false;
    if (realtime?.send({ type: 'blind_zone_chat', action_id: generateActionId(), text: clean })) {
      return true;
    }
    try {
      const res = await apiJson<{ message: BlindZoneMessage }>(`/api/campaigns/${st.campaign.id}/blind-zone`, {
        method: 'POST',
        body: JSON.stringify({ text: clean, branchId: st.activeBranch.id })
      });
      set((s) => ({
        blindZoneMessages: s.blindZoneMessages.some((m) => m.id === res.message.id)
          ? s.blindZoneMessages
          : [...s.blindZoneMessages, res.message].slice(-60)
      }));
      return true;
    } catch (err) {
      set({ errorBanner: err instanceof Error ? err.message : '物理盲区频道发送失败' });
      return false;
    }
  },

  setOocOpen: (open) => {
    set((s) => ({ oocOpen: open, ...(open ? { oocUnreadCount: 0 } : { oocUnreadCount: s.oocUnreadCount }) }));
  },

  sendTableReaction: (emoji, label) => {
    return Boolean(realtime?.send({ type: 'table_reaction', action_id: generateActionId(), emoji, label }));
  },

  setTurnSpotlight: (targetSeatId, targetName, note) => {
    return Boolean(
      realtime?.send({
        type: 'turn_spotlight',
        action_id: generateActionId(),
        targetSeatId: targetSeatId ?? '',
        ...(targetName ? { targetName } : {}),
        ...(note ? { note } : {})
      })
    );
  },

  reconnectRealtimeNow: () => {
    if (realtime) {
      realtime.reconnectNow();
    } else {
      const id = get().activeCampaignId;
      if (id) void get().connectRealtime(id);
    }
  },

  abortActiveStream: () => {
    activeStreamController?.abort();
    activeStreamController = null;
  },

  setViewMode: async (mode) => {
    if (get().seatSession && mode === 'gm_debug') return;
    const id = get().activeCampaignId;
    const branchId = get().campaignState?.activeBranch.id;
    if (mode === get().viewMode) return;
    set({ viewMode: mode, campaignState: null, gmDraft: null });
    if (id) {
      await get().loadCampaignState(id, branchId, mode);
      await get().connectRealtime(id, mode);
    }
  },

  clearError: () => {
    ++errorBannerSeq;
    set({ errorBanner: null });
  },
  clearPendingJoinCode: () => set({ pendingJoinCode: null }),
  clearGmDraft: () => set({ gmDraft: null }),

  connectRealtime: async (campaignId, modeOverride) => {
    const mySeq = ++wsSessionSeq;
    realtime?.close();
    realtime = null;
    set({
      selfReady: false,
      typingMembers: [],
      remoteStreamingText: '',
      remoteStreamingRevisionId: null,
      wsStatus: 'connecting',
      wsSyncStatus: 'idle',
      wsLatencyMs: null
    });
    const mode = modeOverride ?? get().viewMode;
    const audience = resolveEffectiveAudience(mode, Boolean(get().seatSession));
    try {
      const connection = await connectCampaignWebSocket(
        campaignId,
        audience,
        (msg) => {
          if (mySeq !== wsSessionSeq || get().activeCampaignId !== campaignId) return;
          if (get().viewMode !== mode) return;
          if (msg.type === 'map_ping') {
            set({ mapPing: { ...msg, time: Date.now() } as MapPing });
          } else if (msg.type === 'ooc_message' && msg.message && typeof msg.message === 'object') {
            const incoming = msg.message as OocChatMessage;
            set((s) => {
              if (s.oocMessages.some((m) => m.id === incoming.id)) return s;
              return {
                oocMessages: [...s.oocMessages, incoming].slice(-40),
                oocUnreadCount: s.oocOpen ? 0 : s.oocUnreadCount + 1
              };
            });
          } else if (msg.type === 'blind_zone_message' && msg.message && typeof msg.message === 'object') {
            const incoming = msg.message as BlindZoneMessage;
            set((s) => {
              if (s.blindZoneMessages.some((m) => m.id === incoming.id)) return s;
              return { blindZoneMessages: [...s.blindZoneMessages, incoming].slice(-60) };
            });
          } else if (msg.type === 'table_reaction') {
            if (msg.replay === true) return;
            const st = get().campaignState;
            if (!st || !msg.branchId || msg.branchId === st.activeBranch.id) {
              const id = generateClientId('react');
              const reaction: TableReaction = {
                id,
                seatId: String(msg.seatId ?? ''),
                playerName: String(msg.playerName ?? '队友'),
                emoji: String(msg.emoji ?? '✨'),
                label: String(msg.label ?? ''),
                ts: typeof msg.ts === 'number' ? msg.ts : Date.now()
              };
              set((s) => ({ tableReactions: [...s.tableReactions.slice(-5), reaction] }));
              window.setTimeout(() => {
                set((s) => ({ tableReactions: s.tableReactions.filter((r) => r.id !== id) }));
              }, 3200);
            }
          } else if (msg.type === 'turn_spotlight') {
            const st = get().campaignState;
            if (!st || msg.branchId === st.activeBranch.id) {
              const spot = (msg.spotlight as TurnSpotlight | null) ?? null;
              set({ turnSpotlight: spot });
              if (spot && get().sfxEnabled) {
                const selfSeatId =
                  get().seatSession?.seat.id ?? st?.seats.find((s) => s.role === 'player')?.id;
                if (selfSeatId && spot.targetSeatId === selfSeatId) {
                  playClueChimeSfx();
                }
              }
            }
          } else if (msg.type === 'ready_reset') {
            set({ selfReady: false });
          } else if (msg.type === 'turn_stage') {
            const st = get().campaignState;
            if (!get().isStreaming && (!st || !msg.branchId || msg.branchId === st.activeBranch.id)) {
              const stage =
                msg.stage === 'judging' || msg.stage === 'narrating' || msg.stage === 'idle'
                  ? msg.stage
                  : 'idle';
              const label = typeof msg.label === 'string' ? msg.label : '';
              set({
                remoteTurnStage: { stage, label },
                ...(stage === 'idle' ? { remoteStreamingText: '', remoteStreamingRevisionId: null } : {})
              });
            }
          } else if (msg.type === 'narration_delta' && typeof msg.delta === 'string') {
            const st = get().campaignState;
            if (!get().isStreaming && (!st || !msg.branchId || msg.branchId === st.activeBranch.id)) {
              const revId = typeof msg.revisionId === 'string' ? msg.revisionId : null;
              set((s) => ({
                remoteStreamingRevisionId: revId,
                remoteStreamingText:
                  revId && s.remoteStreamingRevisionId === revId
                    ? s.remoteStreamingText + msg.delta
                    : String(msg.delta)
              }));
            }
          } else if (msg.type === 'poll_updated') {
            const st = get().campaignState;
            if (!st || msg.branchId === st.activeBranch.id) {
              set({ activePoll: (msg.poll as TablePoll | null) ?? null });
            }
          } else if (msg.type === 'assists_updated' && Array.isArray(msg.assists)) {
            const st = get().campaignState;
            if (!st || msg.branchId === st.activeBranch.id) {
              set({ pendingAssists: msg.assists as TableAssist[] });
            }
          } else if (msg.type === 'turn_adjudicated' && msg.mapOnly) {
            const st = get().campaignState;
            if (st && msg.branchId === st.activeBranch.id) {
              const { id } = msg.revision as { id: string };
              set({ campaignState: withBoard(st, id, (msg.state as { tacticalMap: TacticalMapState }).tacticalMap) });
            } else void get().loadCampaignState(campaignId);
          } else if (msg.type === 'presence' && Array.isArray(msg.members)) {
            set({ onlineMembers: msg.members as OnlineMember[] });
          } else if (msg.type === 'member_typing') {
            const st = get().campaignState;
            if (st && msg.branchId === st.activeBranch.id && typeof msg.seatId === 'string') {
              const now = Date.now();
              const seatId = msg.seatId;
              const playerName = typeof msg.playerName === 'string' ? msg.playerName : '队友';
              const active = Boolean(msg.active);
              const nextList = get().typingMembers.filter((m) => m.seatId !== seatId && m.expiresAt > now);
              if (active) {
                nextList.push({ seatId, playerName, expiresAt: now + 6000 });
                if (typingPruneTimer !== null) clearTimeout(typingPruneTimer);
                typingPruneTimer = window.setTimeout(() => {
                  const cutoff = Date.now();
                  set((s) => ({ typingMembers: s.typingMembers.filter((m) => m.expiresAt > cutoff) }));
                }, 6200);
              }
              set({ typingMembers: nextList });
            }
          } else if (!get().isStreaming && msg.type === 'head_updated') {
            const st = get().campaignState;
            if (st && st.activeBranch.id === msg.branchId && typeof msg.headRevisionId === 'string') {
              set({ campaignState: { ...st, activeBranch: { ...st.activeBranch, headRevisionId: msg.headRevisionId } } });
            }
          } else if (msg.type === 'turn_adjudicated' || msg.type === 'state_sync') {
            if (msg.type === 'turn_adjudicated' && Array.isArray(msg.events) && msg.replay !== true) {
              get().triggerTableEventsFeedback(msg.events as GameEvent[]);
            }
            if (msg.type === 'turn_adjudicated' && !get().isStreaming) {
              const st = get().campaignState;
              const rev = msg.revision as Revision | undefined;
              if (st && msg.branchId === st.activeBranch.id && msg.state && rev && Array.isArray(msg.events)) {
                const already = st.timeline.some((entry) => entry.revision.id === rev.id);
                set({
                  campaignState: {
                    ...st,
                    activeBranch: { ...st.activeBranch, headRevisionId: rev.id },
                    projectedState: msg.state as WorldState,
                    timeline: already
                      ? st.timeline
                      : [
                          ...st.timeline,
                          { revision: rev, events: msg.events as GameEvent[], activeNarration: null, narrations: [] }
                        ]
                  }
                });
              }
            }
            if (msg.type === 'state_sync') {
              set({
                remoteTurnStage: { stage: 'idle', label: '' },
                remoteStreamingText: '',
                remoteStreamingRevisionId: null
              });
            }
            if (!get().isStreaming) {
              void get().loadCampaignState(campaignId);
            }
          }
        },
        {
          onStatusChange: (wsStatus, latencyMs) => {
            if (mySeq !== wsSessionSeq) return;
            set((s) => ({
              wsStatus,
              wsLatencyMs: latencyMs === undefined ? s.wsLatencyMs : latencyMs
            }));
          },
          onSyncStatusChange: (wsSyncStatus) => {
            if (mySeq !== wsSessionSeq) return;
            set({ wsSyncStatus });
          },
          onResyncRequired: () => {
            if (mySeq === wsSessionSeq && get().activeCampaignId === campaignId) {
              void get().loadCampaignState(campaignId);
            }
          },
          onAuthRevoked: () => {
            if (mySeq !== wsSessionSeq) return;
            storeSeatSession(null);
            set({
              seatSession: null,
              campaignState: null,
              activeCampaignId: null,
              errorBanner: '当前房间席位已被房主释放或令牌已过期，请重新加入房间。'
            });
            void get().bootstrap();
          }
        }
      );
      if (mySeq !== wsSessionSeq) {
        connection.close();
        return;
      }
      realtime = connection;
    } catch {
      // Ignore transient WS connect issues
    }
  },

  bootstrap: async () => {
    set({ loading: true, errorBanner: null });
    const params = new URLSearchParams(window.location.search);
    const joinCode = params.get('join')?.trim().toUpperCase() || null;
    const storedSeat = getStoredSeatSession();

    if (joinCode && !storedSeat) {
      set({ pendingJoinCode: joinCode, loading: false });
      return;
    }

    try {
      const listData = await apiJson<CampaignsListResponse>('/api/campaigns');
      if (!storedSeat) {
        const settingsData = await apiJson<{ settings: LlmSettings }>('/api/settings');
        set({ settings: settingsData.settings });
      }
      const first =
        (storedSeat ? listData.campaigns.find((c) => c.id === storedSeat.campaignId) : undefined) ??
        listData.campaigns[0] ??
        null;
      const defaultMode: UiViewMode = !storedSeat && first?.mode === 'human_gm' ? 'gm_debug' : 'trpg';
      set({
        seatSession: storedSeat,
        campaigns: listData.campaigns,
        rulesets: listData.rulesets,
        activeCampaignId: first?.id ?? null,
        viewMode: defaultMode
      });
      if (first) {
        await get().loadCampaignState(first.id, first.activeBranchId, defaultMode);
        await get().connectRealtime(first.id, defaultMode);
      }
    } catch (err) {
      if (storedSeat) {
        storeSeatSession(null);
        set({ seatSession: null, pendingJoinCode: joinCode });
      } else {
        set({ errorBanner: err instanceof Error ? err.message : '初始化失败' });
      }
    } finally {
      set({ loading: false });
    }
  },

  refreshCampaignList: async () => {
    const listData = await apiJson<CampaignsListResponse>('/api/campaigns');
    set({ campaigns: listData.campaigns, rulesets: listData.rulesets });
  },

  loadCampaignState: async (campaignId, branchId, modeOverride) => {
    const seq = ++stateRequestSeq;
    const mode = modeOverride ?? get().viewMode;
    const audience = resolveEffectiveAudience(mode, Boolean(get().seatSession));
    const qs = new URLSearchParams({ audience });
    if (branchId) qs.set('branchId', branchId);
    const data = await apiJson<CampaignStateResponse>(`/api/campaigns/${campaignId}/state?${qs.toString()}`);
    if (seq !== stateRequestSeq) return;
    if (get().activeCampaignId && get().activeCampaignId !== campaignId) return;
    const expectedAudience = resolveEffectiveAudience(get().viewMode, Boolean(get().seatSession));
    if (expectedAudience !== audience) return;
    set((s) => {
      const existingDraft = s.composerDrafts[campaignId];
      const persisted = existingDraft === undefined ? readPersistedDraft(campaignId) : existingDraft;
      return {
        campaignState: data,
        activeCampaignId: campaignId,
        activePoll: data.activePoll ?? null,
        pendingAssists: data.pendingAssists ?? [],
        oocMessages: data.oocMessages ?? s.oocMessages,
        blindZoneMessages: data.blindZoneMessages ?? [],
        turnSpotlight: data.turnSpotlight ?? null,
        onlineMembers: data.onlineMembers ?? s.onlineMembers,
        ...(existingDraft === undefined && persisted
          ? { composerDrafts: { ...s.composerDrafts, [campaignId]: persisted } }
          : {})
      };
    });
  },

  selectCampaign: async (campaignId) => {
    const prevId = get().activeCampaignId;
    const camp = get().campaigns.find((c) => c.id === campaignId);
    const nextMode: UiViewMode = !get().seatSession && camp?.mode === 'human_gm' ? 'gm_debug' : 'trpg';
    ++errorBannerSeq;
    set({ selectedInvId: '', activeCampaignId: campaignId, campaignState: null, viewMode: nextMode, errorBanner: null, gmDraft: null });
    await get().loadCampaignState(campaignId, undefined, nextMode);
    await get().connectRealtime(campaignId, nextMode);
    if (camp && prevId && prevId !== campaignId) {
      const loaded = get().campaignState;
      get().triggerCutscene({
        kind: 'chapter',
        eyebrow: camp.rulesetPackId === 'dnd5e-subset' ? 'D&D 5e · 冒险启程' : 'CoC 7e · 帷幕拉开',
        title: camp.name,
        subtitle: loaded ? `${loaded.projectedState.scene.location} · ${loaded.projectedState.scene.time}` : undefined,
        durationMs: 1850
      });
    }
  },

  pingMap: (x, y) => {
    const state = get().campaignState;
    if (!state) return;
    const sent = realtime?.send({
      type: 'map_ping', branchId: state.activeBranch.id, x, y,
      color: get().viewMode === 'gm_debug' ? '#ffc362' : '#54e5d2'
    });
    if (!sent) set({ errorBanner: '联机连接尚未就绪，暂时无法标点。' });
  },

  mapCommand: async (actionType, payload) => {
    const { campaignState: st, viewMode, seatSession, mapBusy, isStreaming } = get();
    if (!st || mapBusy || isStreaming) return false;
    const id = st.campaign.id;
    const branchId = st.activeBranch.id;
    const expectedRevisionId = st.activeBranch.headRevisionId;
    const gm = !seatSession && viewMode === 'gm_debug';
    set({ mapBusy: true, errorBanner: null });
    try {
      const mapActionId = generateActionId();
      await streamPostSse('/api/campaigns/' + id + '/turns', {
        branchId, expectedRevisionId, action_id: mapActionId, commandId: mapActionId,
        directCommand: { actionType, payload, seatRole: gm ? 'gm' : 'player' }
      }, {
        onAdjudicated: ({ state, revision }) => {
          const current = get().campaignState;
          if (current?.campaign.id !== id || current.activeBranch.id !== branchId || get().viewMode !== viewMode ||
              ![expectedRevisionId, revision.id].includes(current.activeBranch.headRevisionId)) return;
          set({ campaignState: withBoard(current, revision.id, state.tacticalMap) });
        },
        onError: msg => { throw new Error(msg); }
      });
      return true;
    } catch (err) {
      if (get().activeCampaignId === id) {
        set({ errorBanner: err instanceof Error ? err.message : '地图操作失败' });
        await get().loadCampaignState(id).catch(() => {});
      }
      return false;
    } finally {
      set({ mapBusy: false });
    }
  },

  sendTurn: async ({ input, directCommand, actingActorId }) => {
    const st = get().campaignState;
    if (!st || turnSubmitLock || get().isStreaming) return false;
    turnSubmitLock = true;
    const startCampaignId = st.campaign.id;
    const startBranchId = st.activeBranch.id;
    const retryPayload = { input, actingActorId, directCommand };
    let hadError = false;
    let adjudicated = false;
    const controller = new AbortController();
    activeStreamController = controller;
    get().sendTyping(false);
    const initialStageLabel = directCommand
      ? st.campaign.rulesetPackId === 'dnd5e-subset'
        ? '地下城主结算中…'
        : '守密人结算中…'
      : '判定规则与检定条件中…';
    ++errorBannerSeq;
    set({
      isStreaming: true,
      turnStage: { stage: directCommand ? 'narrating' : 'judging', label: initialStageLabel },
      streamingText: '',
      streamingEvents: [],
      remoteTurnStage: { stage: 'idle', label: '' },
      remoteStreamingText: '',
      remoteStreamingRevisionId: null,
      errorBanner: null,
      lastFailedTurn: null
    });

    // Single UUID action_id per user action submission so network/conflict retries are strictly idempotent
    const actionId = generateActionId();
    const executeAttempt = async (expectedRevisionId: string): Promise<{ conflict: boolean }> => {
      let conflict = false;
      hadError = false;
      try {
        await streamPostSse(
          `/api/campaigns/${startCampaignId}/turns`,
          {
            branchId: startBranchId,
            expectedRevisionId,
            action_id: actionId,
            commandId: actionId,
            input,
            actingActorId,
            beginnerMode: get().beginnerMode,
            directCommand
          },
          {
            onStage: (stageInfo) => {
              if (get().activeCampaignId === startCampaignId) {
                set((s) => ({
                  turnStage: stageInfo,
                  streamingText: stageInfo.resetStream ? '' : s.streamingText
                }));
              }
            },
            onAdjudicated: (data) => {
              adjudicated = true;
              if (get().activeCampaignId === startCampaignId) {
                set({ streamingEvents: data.events });
                get().triggerTableEventsFeedback(data.events);
              }
            },
            onDelta: (delta) => {
              if (get().activeCampaignId === startCampaignId) {
                set((s) => ({ streamingText: s.streamingText + delta }));
              }
            },
            onError: (msg) => {
              if (!adjudicated && msg.includes('版本冲突')) {
                conflict = true;
                return;
              }
              hadError = true;
              applyFriendlyTurnError(
                msg,
                () => get().settings,
                (errorBanner) =>
                  set({
                    errorBanner,
                    ...(!adjudicated ? { lastFailedTurn: { campaignId: startCampaignId, options: retryPayload } } : {})
                  }),
                (errorBanner) => set({ errorBanner })
              );
            }
          },
          { signal: controller.signal }
        );
      } catch (err) {
        if (!adjudicated && err instanceof Error && err.message.includes('版本冲突')) {
          return { conflict: true };
        }
        throw err;
      }
      return { conflict };
    };

    try {
      const first = await executeAttempt(st.activeBranch.headRevisionId);
      if (first.conflict && !adjudicated && !controller.signal.aborted) {
        // Multi-player simultaneous action conflict: refresh head revision once and transparently retry
        await get().loadCampaignState(startCampaignId, startBranchId);
        const refreshed = get().campaignState;
        if (refreshed && refreshed.campaign.id === startCampaignId && refreshed.activeBranch.id === startBranchId) {
          const second = await executeAttempt(refreshed.activeBranch.headRevisionId);
          if (second.conflict) {
            hadError = true;
            set({ errorBanner: '队友正在同时提交行动，请稍候半秒再试一次。' });
          }
        }
      }
      return !hadError;
    } catch (err) {
      if (!controller.signal.aborted) {
        const raw = err instanceof Error ? err.message : '发送回合失败';
        applyFriendlyTurnError(
          raw,
          () => get().settings,
          (errorBanner) =>
            set({
              errorBanner,
              ...(!adjudicated ? { lastFailedTurn: { campaignId: startCampaignId, options: retryPayload } } : {})
            }),
          (errorBanner) => set({ errorBanner })
        );
      }
      return adjudicated;
    } finally {
      turnSubmitLock = false;
      if (activeStreamController === controller) {
        activeStreamController = null;
      }
      set({ isStreaming: false, turnStage: { stage: 'idle', label: '' }, streamingText: '', streamingEvents: [] });
      if (get().activeCampaignId === startCampaignId) {
        await get().loadCampaignState(startCampaignId).catch(() => set({ errorBanner: '回合同步失败，请检查连接后刷新时间线。' }));
      }
    }
  },

  swipeRevision: async (revisionId) => {
    const st = get().campaignState;
    if (!st || turnSubmitLock || get().isStreaming) return;
    turnSubmitLock = true;
    const startCampaignId = st.campaign.id;
    const startBranchId = st.activeBranch.id;
    const controller = new AbortController();
    activeStreamController = controller;
    ++errorBannerSeq;
    set({
      isStreaming: true,
      turnStage: {
        stage: 'narrating',
        label: st.campaign.rulesetPackId === 'dnd5e-subset' ? '地下城主重写旁白中…' : '守密人重写旁白中…'
      },
      streamingText: '',
      errorBanner: null
    });

    try {
      await streamPostSse(
        `/api/campaigns/${startCampaignId}/revisions/${revisionId}/swipe`,
        { branchId: startBranchId, beginnerMode: get().beginnerMode },
        {
          onStage: (stageInfo) => {
            if (get().activeCampaignId === startCampaignId) {
              set((s) => ({
                turnStage: stageInfo,
                streamingText: stageInfo.resetStream ? '' : s.streamingText
              }));
            }
          },
          onDelta: (delta) => {
            if (get().activeCampaignId === startCampaignId) {
              set((s) => ({ streamingText: s.streamingText + delta }));
            }
          },
          onError: (msg) =>
            applyFriendlyTurnError(
              msg,
              () => get().settings,
              (errorBanner) => set({ errorBanner }),
              (errorBanner) => set({ errorBanner })
            )
        },
        { signal: controller.signal }
      );
    } catch (err) {
      if (!controller.signal.aborted) {
        const raw = err instanceof Error ? err.message : '重写旁白失败';
        applyFriendlyTurnError(
          raw,
          () => get().settings,
          (errorBanner) => set({ errorBanner }),
          (errorBanner) => set({ errorBanner })
        );
      }
    } finally {
      turnSubmitLock = false;
      if (activeStreamController === controller) {
        activeStreamController = null;
      }
      set({ isStreaming: false, turnStage: { stage: 'idle', label: '' }, streamingText: '' });
      if (get().activeCampaignId === startCampaignId) {
        await get().loadCampaignState(startCampaignId).catch(() => set({ errorBanner: '回合同步失败，请检查连接后刷新时间线。' }));
      }
    }
  },

  selectNarration: async (revisionId, narrationId) => {
    const st = get().campaignState;
    if (!st) return;
    const res = await apiJson<{ activeBranch: { id: string } }>(
      `/api/campaigns/${st.campaign.id}/revisions/${revisionId}/select-narration`,
      {
        method: 'POST',
        body: JSON.stringify({ branchId: st.activeBranch.id, narrationId })
      }
    );
    await get().loadCampaignState(st.campaign.id, res.activeBranch.id);
  },

  forkBranch: async (fromRevisionId, name) => {
    const st = get().campaignState;
    if (!st) return;
    const res = await apiJson<{ branch: { id: string } }>(`/api/campaigns/${st.campaign.id}/fork`, {
      method: 'POST',
      body: JSON.stringify({
        action_id: generateActionId(),
        sourceBranchId: st.activeBranch.id,
        fromRevisionId,
        name
      })
    });
    await get().loadCampaignState(st.campaign.id, res.branch.id);
  },

  switchBranch: async (branchId) => {
    const st = get().campaignState;
    if (!st) return;
    await apiJson(`/api/campaigns/${st.campaign.id}/switch-branch`, {
      method: 'POST',
      body: JSON.stringify({ branchId })
    });
    await get().loadCampaignState(st.campaign.id, branchId);
  },

  addLore: async (entry) => {
    const st = get().campaignState;
    if (!st) return;
    await apiJson(`/api/campaigns/${st.campaign.id}/lore`, {
      method: 'POST',
      body: JSON.stringify(entry)
    });
    await get().loadCampaignState(st.campaign.id, st.activeBranch.id);
  },

  toggleLore: async (loreId, enabled) => {
    const st = get().campaignState;
    if (!st) return;
    await apiJson(`/api/campaigns/${st.campaign.id}/lore/${loreId}`, {
      method: 'PATCH',
      body: JSON.stringify({ enabled })
    });
    await get().loadCampaignState(st.campaign.id, st.activeBranch.id);
  },

  deleteLore: async (loreId) => {
    const st = get().campaignState;
    if (!st) return;
    await apiJson(`/api/campaigns/${st.campaign.id}/lore/${loreId}`, { method: 'DELETE' });
    await get().loadCampaignState(st.campaign.id, st.activeBranch.id);
  },

  createCampaign: async (payload) => {
    const res = await apiJson<{ campaign: Campaign }>('/api/campaigns', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    await get().refreshCampaignList();
    const nextMode: UiViewMode = res.campaign.mode === 'human_gm' ? 'gm_debug' : 'trpg';
    set({ selectedInvId: '', viewMode: nextMode, activeCampaignId: res.campaign.id, gmDraft: null });
    await get().loadCampaignState(res.campaign.id, res.campaign.activeBranchId, nextMode);
    await get().connectRealtime(res.campaign.id, nextMode);
    get().triggerCutscene({
      kind: 'chapter',
      eyebrow: '新战役序章',
      title: res.campaign.name,
      subtitle: get().campaignState?.projectedState.scene.location,
      durationMs: 2100
    });
  },

  renameCampaign: async (name) => {
    const st = get().campaignState;
    if (!st || !name.trim()) return false;
    try {
      await apiJson<{ campaign: Campaign }>(`/api/campaigns/${st.campaign.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ name: name.trim() })
      });
      await get().refreshCampaignList();
      await get().loadCampaignState(st.campaign.id, st.activeBranch.id);
      return true;
    } catch (err) {
      set({ errorBanner: err instanceof Error ? err.message : '重命名战役失败' });
      return false;
    }
  },

  setCampaignPlayStyle: async (playStyle) => {
    const st = get().campaignState;
    if (!st) return false;
    try {
      await apiJson<{ campaign: Campaign }>(`/api/campaigns/${st.campaign.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ playStyle })
      });
      await get().refreshCampaignList();
      await get().loadCampaignState(st.campaign.id, st.activeBranch.id);
      toast('剧情风格已切换', 'info');
      return true;
    } catch (err) {
      set({ errorBanner: err instanceof Error ? err.message : '切换游玩模式失败' });
      return false;
    }
  },

  updateDirectorConfig: async (patch) => {
    const st = get().campaignState;
    if (!st) return false;
    try {
      await apiJson<{ campaign: Campaign }>(`/api/campaigns/${st.campaign.id}/director`, {
        method: 'PATCH',
        body: JSON.stringify(patch)
      });
      await get().refreshCampaignList();
      await get().loadCampaignState(st.campaign.id, st.activeBranch.id);
      toast('已更新导演与推理档位设置', 'info');
      return true;
    } catch (err) {
      set({ errorBanner: err instanceof Error ? err.message : '更新导演设置失败' });
      return false;
    }
  },

  deleteCampaign: async (campaignId) => {
    try {
      await apiJson(`/api/campaigns/${campaignId}`, { method: 'DELETE' });
      await get().refreshCampaignList();
      const remaining = get().campaigns;
      if (get().activeCampaignId === campaignId) {
        if (remaining.length > 0) {
          await get().selectCampaign(remaining[0].id);
        } else {
          set({ activeCampaignId: null, campaignState: null, gmDraft: null });
        }
      }
      return true;
    } catch (err) {
      set({ errorBanner: err instanceof Error ? err.message : '删除战役失败' });
      return false;
    }
  },

  updateCharacterCard: async (patch) => {
    const st = get().campaignState;
    if (!st) return false;
    try {
      await apiJson(`/api/campaigns/${st.campaign.id}/character`, {
        method: 'PATCH',
        body: JSON.stringify(patch)
      });
      await get().loadCampaignState(st.campaign.id, st.activeBranch.id);
      return true;
    } catch (err) {
      set({ errorBanner: err instanceof Error ? err.message : '更新角色卡失败' });
      return false;
    }
  },

  saveSettings: async (next) => {
    const res = await apiJson<{ settings: LlmSettings }>('/api/settings', {
      method: 'PUT',
      body: JSON.stringify(next)
    });
    set({ settings: res.settings });
  },

  testSettings: async (cfg) => {
    return apiJson<{ ok: boolean; detail: string }>('/api/settings/test', {
      method: 'POST',
      body: JSON.stringify(cfg)
    });
  },

  detectLocalModels: async () => {
    const res = await apiJson<{ runtimes: LocalRuntimeDiscovery[] }>('/api/settings/local-models');
    return res.runtimes;
  },

  fetchRemoteModels: async (payload) => {
    return apiJson<{ ok: boolean; models: string[]; detail: string; suggestedBaseUrl?: string }>(
      '/api/settings/fetch-models',
      {
        method: 'POST',
        body: JSON.stringify(payload)
      }
    );
  },

  loadModules: async () => {
    const res = await apiJson<{ modules: ModuleListItem[] }>('/api/modules');
    set({ modules: res.modules });
  },

  launchModule: async (moduleId, options) => {
    const res = await apiJson<{ campaign: Campaign }>(`/api/modules/${moduleId}/launch`, {
      method: 'POST',
      body: JSON.stringify(options ?? {})
    });
    await get().refreshCampaignList();
    const nextMode: UiViewMode = res.campaign.mode === 'human_gm' ? 'gm_debug' : 'trpg';
    set({ selectedInvId: '', viewMode: nextMode, activeCampaignId: res.campaign.id, gmDraft: null });
    await get().loadCampaignState(res.campaign.id, res.campaign.activeBranchId, nextMode);
    await get().connectRealtime(res.campaign.id, nextMode);
    get().triggerCutscene({
      kind: 'chapter',
      eyebrow: res.campaign.rulesetPackId === 'dnd5e-subset' ? 'D&D 5e · 冒险启程' : 'CoC 7e · 档案启封',
      title: res.campaign.name,
      subtitle: get().campaignState?.projectedState.scene.location,
      durationMs: 2200
    });
  },

  launchTutorial: async () => {
    const res = await apiJson<{ campaign: Campaign }>('/api/tutorial/launch', {
      method: 'POST',
      body: JSON.stringify({ playStyle: 'story' })
    });
    await get().refreshCampaignList();
    set({ selectedInvId: '', viewMode: 'trpg', activeCampaignId: res.campaign.id, gmDraft: null, beginnerMode: true });
    safeLocalSet(BEGINNER_MODE_KEY, '1');
    await get().loadCampaignState(res.campaign.id, res.campaign.activeBranchId, 'trpg');
    await get().connectRealtime(res.campaign.id, 'trpg');
    get().triggerCutscene({
      kind: 'chapter',
      eyebrow: '2 分钟实战实训 · 帷幕拉开',
      title: '失窃的星铜怀表',
      subtitle: '跟着上方 5 步任务栏，亲手完成一次调查寻证与实战对抗！',
      durationMs: 2300
    });
  },

  drawDestinyCard: async (actorId) => {
    if (isQuickDebounceBlocked('draw_destiny', 400)) return false;
    return get().sendTurn({
      directCommand: {
        actionType: 'DRAW_DESTINY',
        seatRole: 'gm',
        payload: {
          ...(actorId ? { actorId } : {}),
          seatRole: 'gm'
        }
      }
    });
  },

  spendMomentum: async (actorId, purpose) => {
    if (isQuickDebounceBlocked('spend_momentum', 400)) return false;
    const ok = await get().sendTurn({
      directCommand: {
        actionType: 'SPEND_MOMENTUM',
        payload: {
          actorId,
          purpose: purpose || '获得 +1 奖励骰 / 优势'
        }
      }
    });
    if (ok) toast('已消耗势头');
    return ok;
  },

  importModule: async (payload) => {
    const res = await apiJson<{ module: ModulePack }>('/api/modules/import', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    await get().loadModules();
    return res.module;
  },

  exportCurrentModule: async () => {
    const id = get().activeCampaignId;
    if (!id) return null;
    const res = await apiJson<{ module: ModulePack }>(`/api/campaigns/${id}/export-module`);
    return res.module;
  },

  fetchRoomAndNetwork: async () => {
    const id = get().activeCampaignId;
    if (!id) return;
    const [net, room] = await Promise.all([
      apiJson<NetworkInfo>('/api/network-info'),
      apiJson<RoomInfo>(`/api/campaigns/${id}/room`)
    ]);
    set({ networkInfo: net, roomInfo: room });
  },

  rotateRoomCode: async () => {
    const id = get().activeCampaignId;
    if (!id) return;
    await apiJson(`/api/campaigns/${id}/room/rotate`, { method: 'POST', body: JSON.stringify({}) });
    await get().fetchRoomAndNetwork();
  },

  toggleRoomAllowJoin: async (allowJoin) => {
    const id = get().activeCampaignId;
    if (!id) return;
    const res = await apiJson<{ allowJoin: boolean }>(`/api/campaigns/${id}/room/toggle-join`, {
      method: 'POST',
      body: JSON.stringify({ allowJoin })
    });
    set((s) => (s.roomInfo ? { roomInfo: { ...s.roomInfo, allowJoin: res.allowJoin } } : s));
  },

  installQuickTunnel: async () => {
    const res = await apiJson<{ tunnel: TunnelStatus }>('/api/network/tunnel/install', {
      method: 'POST',
      body: JSON.stringify({})
    });
    set((s) => (s.networkInfo ? { networkInfo: { ...s.networkInfo, tunnel: res.tunnel } } : s));
    return res.tunnel;
  },

  startQuickTunnel: async () => {
    const res = await apiJson<{ tunnel: TunnelStatus }>('/api/network/tunnel/start', {
      method: 'POST',
      body: JSON.stringify({})
    });
    set((s) => (s.networkInfo ? { networkInfo: { ...s.networkInfo, tunnel: res.tunnel } } : s));
    return res.tunnel;
  },

  stopQuickTunnel: async () => {
    const res = await apiJson<{ tunnel: TunnelStatus }>('/api/network/tunnel/stop', {
      method: 'POST',
      body: JSON.stringify({})
    });
    set((s) => (s.networkInfo ? { networkInfo: { ...s.networkInfo, tunnel: res.tunnel } } : s));
    return res.tunnel;
  },

  loadRoster: async () => {
    const res = await apiJson<{ characters: RosterCharacterRecord[] }>('/api/roster');
    set({ rosterCharacters: res.characters });
  },

  saveToRoster: async (payload) => {
    const res = await apiJson<{ character: RosterCharacterRecord }>('/api/roster', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    await get().loadRoster();
    toast('角色已归档');
    return res.character;
  },

  deleteFromRoster: async (rosterId) => {
    await apiJson(`/api/roster/${rosterId}`, { method: 'DELETE' });
    await get().loadRoster();
  },

  importFromRoster: async (rosterId) => {
    const id = get().activeCampaignId;
    if (!id) return false;
    try {
      await apiJson(`/api/campaigns/${id}/roster/import`, {
        method: 'POST',
        body: JSON.stringify({ action_id: generateActionId(), rosterId })
      });
      await get().loadCampaignState(id, get().campaignState?.activeBranch.id);
      return true;
    } catch (err) {
      set({ errorBanner: err instanceof Error ? err.message : '导入档案库角色失败' });
      return false;
    }
  },

  releaseSeat: async (seatId) => {
    const id = get().activeCampaignId;
    if (!id) return;
    await apiJson(`/api/campaigns/${id}/seats/${seatId}/release`, {
      method: 'POST',
      body: JSON.stringify({})
    });
    await get().fetchRoomAndNetwork();
    await get().loadCampaignState(id, get().campaignState?.activeBranch.id);
  },

  toggleLanMode: async (enabled) => {
    await setDesktopLanMode(enabled);
    await get().fetchRoomAndNetwork();
    const id = get().activeCampaignId;
    if (id) {
      await get().connectRealtime(id);
    }
  },

  previewRoom: async (code) => {
    return apiJson<RoomPreview>(`/api/rooms/preview?code=${encodeURIComponent(code.trim().toUpperCase())}`);
  },

  joinRoom: async (payload) => {
    const res = await apiJson<SeatSession>('/api/rooms/join', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    storeSeatSession(res);
    set({ selectedInvId: '', seatSession: res, pendingJoinCode: null, activeCampaignId: res.campaignId, errorBanner: null });
    await get().refreshCampaignList();
    const camp = get().campaigns.find((c) => c.id === res.campaignId);
    const nextMode: UiViewMode = 'trpg';
    set({ viewMode: nextMode });
    await get().loadCampaignState(res.campaignId, camp?.activeBranchId, nextMode);
    await get().connectRealtime(res.campaignId, nextMode);
  },

  restoreSeatSession: async (session) => {
    storeSeatSession(session);
    set({ selectedInvId: '', seatSession: session, pendingJoinCode: null, activeCampaignId: session.campaignId, errorBanner: null, viewMode: 'trpg' });
    try {
      await get().refreshCampaignList();
      const camp = get().campaigns.find((c) => c.id === session.campaignId);
      await get().loadCampaignState(session.campaignId, camp?.activeBranchId, 'trpg');
      await get().connectRealtime(session.campaignId, 'trpg');
      return true;
    } catch {
      storeSeatSession(null);
      set({ seatSession: null, activeCampaignId: null, campaignState: null });
      return false;
    }
  },

  leaveRoomSession: async () => {
    if (get().seatSession) {
      await apiJson('/api/rooms/leave', { method: 'POST', body: JSON.stringify({}) }).catch(() => {});
    }
    realtime?.close();
    realtime = null;
    storeSeatSession(null);
    set({ seatSession: null, campaignState: null, activeCampaignId: null });
    await get().bootstrap();
  },

  exportSessionLog: async (format) => {
    const st = get().campaignState;
    if (!st) return;
    const audience = resolveEffectiveAudience(get().viewMode, Boolean(get().seatSession));
    const qs = new URLSearchParams({
      format,
      audience,
      branchId: st.activeBranch.id
    });
    const ext = format === 'markdown' ? 'md' : 'html';
    await downloadFromApi(
      `/api/campaigns/${st.campaign.id}/export-log?${qs.toString()}`,
      `${st.campaign.name}-战报.${ext}`
    );
    toast('战报已导出');
  },

  exportCampaignArchive: async () => {
    const st = get().campaignState;
    if (!st) return;
    await downloadFromApi(
      `/api/campaigns/${st.campaign.id}/archive`,
      `${st.campaign.name}.trpgarchive`
    );
    toast('存档已导出');
  },

  importCampaignArchiveFile: async (file) => {
    if (!file || file.size === 0) {
      set({ errorBanner: '存档文件为空，已安全中止导入，现有战役未受影响。' });
      return false;
    }
    if (file.size > 32 * 1024 * 1024) {
      set({ errorBanner: '存档文件超过 32 MiB 体积上限，已安全中止导入。' });
      return false;
    }
    try {
      const res = await apiJson<{ campaign: Campaign }>('/api/campaigns/import-archive', {
        method: 'POST',
        headers: { 'Content-Type': 'application/octet-stream' },
        body: file
      });
      await get().refreshCampaignList();
      await get().selectCampaign(res.campaign.id);
      return true;
    } catch (err) {
      set({ errorBanner: err instanceof Error ? err.message : '导入 .trpgarchive 存档失败，已安全中止，现有数据未受影响。' });
      return false;
    }
  },

  requestGmDraft: async (instruction, includeSecrets = true) => {
    const st = get().campaignState;
    if (!st) return;
    const targetCampaignId = st.campaign.id;
    const targetBranchId = st.activeBranch.id;
    const targetRevId = st.activeBranch.headRevisionId;
    ++errorBannerSeq;
    set({ isDrafting: true, errorBanner: null });
    try {
      const res = await apiJson<{ draftText: string; suggestedChecks: string[] }>(
        `/api/campaigns/${targetCampaignId}/gm/assist`,
        {
          method: 'POST',
          body: JSON.stringify({
            branchId: targetBranchId,
            instruction,
            includeSecrets
          })
        }
      );
      const cur = get().campaignState;
      if (!cur || cur.campaign.id !== targetCampaignId || cur.activeBranch.id !== targetBranchId) {
        return;
      }
      set({
        gmDraft: {
          campaignId: targetCampaignId,
          branchId: targetBranchId,
          sourceRevisionId: targetRevId,
          draftText: res.draftText,
          suggestedChecks: res.suggestedChecks
        }
      });
    } catch (err) {
      const raw = err instanceof Error ? err.message : 'AI 副手起草失败';
      applyFriendlyTurnError(
        raw,
        () => get().settings,
        (errorBanner) => set({ errorBanner }),
        (errorBanner) => set({ errorBanner })
      );
    } finally {
      set({ isDrafting: false });
    }
  },

  publishGmNarration: async (text, targetSeatId = null) => {
    const st = get().campaignState;
    if (!st || !text.trim()) return false;
    try {
      await apiJson(`/api/campaigns/${st.campaign.id}/gm/publish`, {
        method: 'POST',
        body: JSON.stringify({
          action_id: generateActionId(),
          branchId: st.activeBranch.id,
          expectedRevisionId: st.activeBranch.headRevisionId,
          text: text.trim(),
          targetSeatId
        })
      });
      set({ gmDraft: null });
      await get().loadCampaignState(st.campaign.id, st.activeBranch.id);
      return true;
    } catch (err) {
      set({ errorBanner: err instanceof Error ? err.message : '发布 KP 叙事失败' });
      return false;
    }
  },

  triggerAiNpc: async (npcSeatId, prompt) => {
    const st = get().campaignState;
    if (!st) return;
    await apiJson(`/api/campaigns/${st.campaign.id}/ai-npc/act`, {
      method: 'POST',
      body: JSON.stringify({
        action_id: generateActionId(),
        branchId: st.activeBranch.id,
        expectedRevisionId: st.activeBranch.headRevisionId,
        npcSeatId,
        prompt
      })
    });
    await get().loadCampaignState(st.campaign.id, st.activeBranch.id);
  },

  generateInvestigator: async (rulesetPackId, name, occupation) => {
    const res = await apiJson<{ investigator: InvestigatorState }>('/api/chargen', {
      method: 'POST',
      body: JSON.stringify({ rulesetPackId, name, occupation })
    });
    return res.investigator;
  },

  updateInvestigator: async (actorId, patch) => {
    return get().sendTurn({
      directCommand: {
        actionType: 'UPDATE_INVESTIGATOR',
        payload: {
          actorId,
          ...patch
        }
      }
    });
  },

  requestCheck: async (payload) => {
    return get().sendTurn({
      directCommand: {
        actionType: 'REQUEST_CHECK',
        seatRole: 'gm',
        payload: {
          targetSeatId: payload.targetSeatId,
          targetName: payload.targetName,
          actorId: payload.actorId,
          skillName: payload.skillName,
          difficulty: payload.difficulty ?? 'regular',
          reason: payload.reason ?? '',
          seatRole: 'gm'
        }
      }
    });
  },

  shareHandout: async (payload) => {
    return get().sendTurn({
      directCommand: {
        actionType: 'SHARE_HANDOUT',
        seatRole: 'gm',
        payload: {
          handoutId: generateClientId('handout'),
          title: payload.title,
          caption: payload.caption,
          imageDataUrl: payload.imageDataUrl,
          targetSeatId: payload.targetSeatId ?? null,
          seatRole: 'gm'
        }
      }
    });
  },

  changeScene: async (payload) => {
    return get().sendTurn({
      directCommand: {
        actionType: 'CHANGE_SCENE',
        seatRole: 'gm',
        payload: {
          location: payload.location,
          time: payload.time,
          tension: payload.tension,
          ...(payload.backdropDataUrl !== undefined ? { backdropDataUrl: payload.backdropDataUrl } : {}),
          seatRole: 'gm'
        }
      }
    });
  },

  updateInitiative: async (payload) => {
    return get().sendTurn({
      directCommand: {
        actionType: 'SET_INITIATIVE',
        seatRole: 'gm',
        payload: {
          active: payload.active,
          round: payload.round,
          turnIndex: payload.turnIndex,
          entries: payload.entries,
          seatRole: 'gm'
        }
      }
    });
  },

  burnLuck: async (payload) => {
    const ok = await get().sendTurn({
      directCommand: {
        actionType: 'BURN_LUCK',
        payload: {
          actorId: payload.actorId,
          amount: payload.amount,
          skillName: payload.skillName,
          previousRoll: payload.previousRoll,
          requiredThreshold: payload.requiredThreshold,
          reason: payload.reason
        }
      }
    });
    if (ok) toast('已消耗幸运');
    return ok;
  },

  editNarration: async (narrationId, content) => {
    const st = get().campaignState;
    if (!st || !content.trim()) return false;
    try {
      await apiJson(`/api/campaigns/${st.campaign.id}/narrations/${narrationId}`, {
        method: 'PATCH',
        body: JSON.stringify({ content: content.trim() })
      });
      await get().loadCampaignState(st.campaign.id, st.activeBranch.id);
      return true;
    } catch (err) {
      set({ errorBanner: err instanceof Error ? err.message : '编辑旁白失败' });
      return false;
    }
  },

  editEventText: async (eventId, text) => {
    const st = get().campaignState;
    if (!st || !text.trim()) return false;
    try {
      await apiJson(`/api/campaigns/${st.campaign.id}/events/${eventId}`, {
        method: 'PATCH',
        body: JSON.stringify({ text: text.trim() })
      });
      await get().loadCampaignState(st.campaign.id, st.activeBranch.id);
      return true;
    } catch (err) {
      set({ errorBanner: err instanceof Error ? err.message : '编辑记录失败' });
      return false;
    }
  },

  refreshRollingSummary: async (manualText) => {
    const st = get().campaignState;
    if (!st) return null;
    try {
      const res = await apiJson<{ summary: string }>(`/api/campaigns/${st.campaign.id}/summary`, {
        method: 'POST',
        body: JSON.stringify({
          action_id: generateActionId(),
          branchId: st.activeBranch.id,
          expectedRevisionId: st.activeBranch.headRevisionId,
          manualText
        })
      });
      await get().loadCampaignState(st.campaign.id, st.activeBranch.id);
      return res.summary;
    } catch (err) {
      set({ errorBanner: err instanceof Error ? err.message : '更新剧情纪要失败' });
      return null;
    }
  }
}));
