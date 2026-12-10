import { create } from 'zustand';
import {
  apiJson,
  connectCampaignWebSocket,
  downloadFromApi,
  generateClientId,
  getStoredSeatSession,
  setDesktopLanMode,
  storeSeatSession,
  streamPostSse
} from '../api/client';
import type {
  Campaign,
  CampaignMode,
  CampaignStateResponse,
  CampaignsListResponse,
  GameEvent,
  InitiativeState,
  InvestigatorState,
  LlmSettings,
  LocalRuntimeDiscovery,
  ModuleListItem,
  ModulePack,
  NetworkInfo,
  OnlineMember,
  RoomInfo,
  RoomPreview,
  RulesetManifestSummary,
  SeatSession,
  UiViewMode
} from '../types/api';
import { getSfxEnabled, playClueChimeSfx, playDiceRollSfx, setSfxEnabled } from '../utils/sfx';

function resolveEffectiveAudience(
  mode: UiViewMode,
  campaignMode: CampaignMode | undefined,
  hasSeatSession: boolean
): 'player' | 'gm' {
  if (hasSeatSession) return 'player';
  if (mode === 'gm_debug' || campaignMode === 'human_gm') return 'gm';
  return 'player';
}

let stateRequestSeq = 0;
let wsSessionSeq = 0;
let pendingSync = false;
let wsCleanup: (() => void) | null = null;
let activeStreamController: AbortController | null = null;

function sanitizeStateForPlayerView(cs: CampaignStateResponse): CampaignStateResponse {
  return {
    ...cs,
    loreEntries: cs.loreEntries.filter((l) => l.visibility !== 'gm_secret'),
    projectedState: { ...cs.projectedState, secretNotes: [] },
    timeline: cs.timeline.map((item) => ({
      ...item,
      events: item.events.filter((e) => e.visibility === 'public' || e.visibility === 'seat_scoped')
    }))
  };
}

interface AppStore {
  loading: boolean;
  campaigns: Campaign[];
  rulesets: RulesetManifestSummary[];
  activeCampaignId: string | null;
  campaignState: CampaignStateResponse | null;
  viewMode: UiViewMode;
  theme: 'dark' | 'light';
  settings: LlmSettings | null;
  isStreaming: boolean;
  streamingText: string;
  streamingEvents: GameEvent[];
  errorBanner: string | null;

  // Phase 2 Multiplayer & Module state
  seatSession: SeatSession | null;
  pendingJoinCode: string | null;
  onlineMembers: OnlineMember[];
  modules: ModuleListItem[];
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

  setTheme: (theme: 'dark' | 'light') => void;
  toggleSfx: () => void;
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
    rulesetPackId: string;
    investigatorName?: string;
    investigatorOccupation?: string;
    investigator?: InvestigatorState;
    openingNarration?: string;
  }) => Promise<void>;
  renameCampaign: (name: string) => Promise<boolean>;
  deleteCampaign: (campaignId: string) => Promise<boolean>;
  updateCharacterCard: (patch: {
    name?: string;
    description?: string;
    personality?: string;
    scenario?: string;
    narrativeGuidance?: string;
    avatarDataUrl?: string | null;
  }) => Promise<boolean>;

  importCardOrWorldInfo: (payload: {
    kind: 'png_base64' | 'card_json' | 'worldinfo_json';
    payload: unknown;
    createCampaign: boolean;
    targetCampaignId?: string;
  }) => Promise<{ importedLoreCount: number; campaign?: Campaign }>;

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
  launchModule: (moduleId: string, options?: { name?: string; mode?: CampaignMode }) => Promise<void>;
  importModule: (payload: { kind: 'module_json' | 'markdown' | 'docx_base64'; payload: unknown; titleHint?: string }) => Promise<ModulePack>;
  exportCurrentModule: () => Promise<ModulePack | null>;

  fetchRoomAndNetwork: () => Promise<void>;
  rotateRoomCode: () => Promise<void>;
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
  leaveRoomSession: () => Promise<void>;
  exportSessionLog: (format: 'html' | 'markdown') => Promise<void>;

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
  changeScene: (payload: { location: string; time: string; tension: string }) => Promise<boolean>;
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
  loading: true,
  campaigns: [],
  rulesets: [],
  activeCampaignId: null,
  campaignState: null,
  viewMode: 'trpg',
  theme: 'dark',
  settings: null,
  isStreaming: false,
  streamingText: '',
  streamingEvents: [],
  errorBanner: null,

  seatSession: getStoredSeatSession(),
  pendingJoinCode: null,
  onlineMembers: [],
  modules: [],
  roomInfo: null,
  networkInfo: null,
  gmDraft: null,
  isDrafting: false,
  sfxEnabled: getSfxEnabled(),

  setTheme: (theme) => {
    document.documentElement.setAttribute('data-theme', theme);
    set({ theme });
  },

  toggleSfx: () => {
    const next = !get().sfxEnabled;
    setSfxEnabled(next);
    set({ sfxEnabled: next });
  },

  abortActiveStream: () => {
    activeStreamController?.abort();
    activeStreamController = null;
  },

  setViewMode: async (mode) => {
    if (get().seatSession && mode === 'gm_debug') return;
    const isHumanGmHost = !get().seatSession && get().campaignState?.campaign.mode === 'human_gm';
    set((s) => ({
      viewMode: mode,
      campaignState:
        mode !== 'gm_debug' && !isHumanGmHost && s.campaignState
          ? sanitizeStateForPlayerView(s.campaignState)
          : s.campaignState
    }));
    const id = get().activeCampaignId;
    const branchId = get().campaignState?.activeBranch.id;
    if (id) {
      await get().loadCampaignState(id, branchId, mode);
      await get().connectRealtime(id, mode);
    }
  },

  clearError: () => set({ errorBanner: null }),
  clearPendingJoinCode: () => set({ pendingJoinCode: null }),
  clearGmDraft: () => set({ gmDraft: null }),

  connectRealtime: async (campaignId, modeOverride) => {
    const mySeq = ++wsSessionSeq;
    if (wsCleanup) {
      wsCleanup();
      wsCleanup = null;
    }
    const mode = modeOverride ?? get().viewMode;
    const campMode =
      get().campaigns.find((c) => c.id === campaignId)?.mode ?? get().campaignState?.campaign.mode;
    const audience = resolveEffectiveAudience(mode, campMode, Boolean(get().seatSession));
    try {
      const cleanup = await connectCampaignWebSocket(
        campaignId,
        audience,
        (msg) => {
          if (mySeq !== wsSessionSeq || get().activeCampaignId !== campaignId) return;
          if (msg.type === 'presence' && Array.isArray(msg.members)) {
            set({ onlineMembers: msg.members as OnlineMember[] });
          } else if (msg.type === 'head_updated') {
            const branchId = typeof msg.branchId === 'string' ? msg.branchId : undefined;
            const headRevisionId = typeof msg.headRevisionId === 'string' ? msg.headRevisionId : undefined;
            const st = get().campaignState;
            if (get().isStreaming) {
              pendingSync = true;
            } else if (st && branchId && headRevisionId && st.activeBranch.id === branchId) {
              set({
                campaignState: {
                  ...st,
                  activeBranch: { ...st.activeBranch, headRevisionId }
                }
              });
            } else {
              void get().loadCampaignState(campaignId, branchId);
            }
          } else if (msg.type === 'turn_adjudicated') {
            if (get().isStreaming) {
              pendingSync = true;
            } else {
              const rev = msg.revision as { id?: string } | undefined;
              if (rev?.id) {
                void get().loadCampaignState(campaignId, get().campaignState?.activeBranch.id);
              }
            }
          } else if (msg.type === 'state_sync') {
            if (get().isStreaming) {
              pendingSync = true;
            } else {
              const branchId =
                typeof msg.branchId === 'string' ? msg.branchId : get().campaignState?.activeBranch.id;
              void get().loadCampaignState(campaignId, branchId);
            }
          }
        },
        {
          onReconnect: () => {
            if (mySeq === wsSessionSeq && get().activeCampaignId === campaignId) {
              void get().loadCampaignState(campaignId, get().campaignState?.activeBranch.id);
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
        cleanup();
        return;
      }
      wsCleanup = cleanup;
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
      const defaultMode: UiViewMode = first?.mode === 'tavern' ? 'tavern' : 'trpg';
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
    const campMode =
      get().campaigns.find((c) => c.id === campaignId)?.mode ?? get().campaignState?.campaign.mode;
    const audience = resolveEffectiveAudience(mode, campMode, Boolean(get().seatSession));
    const qs = new URLSearchParams({ audience });
    if (branchId) qs.set('branchId', branchId);
    const data = await apiJson<CampaignStateResponse>(`/api/campaigns/${campaignId}/state?${qs.toString()}`);
    if (seq !== stateRequestSeq) return;
    if (get().activeCampaignId && get().activeCampaignId !== campaignId) return;
    const currentCampMode =
      get().campaigns.find((c) => c.id === campaignId)?.mode ?? data.campaign.mode;
    const expectedAudience = resolveEffectiveAudience(get().viewMode, currentCampMode, Boolean(get().seatSession));
    if (expectedAudience !== audience) return;
    set({
      campaignState: data,
      activeCampaignId: campaignId,
      onlineMembers: data.onlineMembers ?? get().onlineMembers
    });
  },

  selectCampaign: async (campaignId) => {
    const camp = get().campaigns.find((c) => c.id === campaignId);
    const nextMode: UiViewMode = camp?.mode === 'tavern' ? 'tavern' : 'trpg';
    set({ activeCampaignId: campaignId, campaignState: null, viewMode: nextMode, errorBanner: null, gmDraft: null });
    await get().loadCampaignState(campaignId, camp?.activeBranchId, nextMode);
    await get().connectRealtime(campaignId, nextMode);
  },

  sendTurn: async ({ input, directCommand }) => {
    const st = get().campaignState;
    if (!st || get().isStreaming) return false;
    const startCampaignId = st.campaign.id;
    const startBranchId = st.activeBranch.id;
    let resolvedBranchId = startBranchId;
    let hadError = false;
    const controller = new AbortController();
    activeStreamController = controller;
    set({ isStreaming: true, streamingText: '', streamingEvents: [], errorBanner: null });

    try {
      const commandId = generateClientId('cmd');
      await streamPostSse(
        `/api/campaigns/${startCampaignId}/turns`,
        {
          branchId: startBranchId,
          expectedRevisionId: st.activeBranch.headRevisionId,
          commandId,
          input,
          directCommand
        },
        {
          onAdjudicated: (data) => {
            if (get().activeCampaignId === startCampaignId) {
              set({ streamingEvents: data.events });
              if (get().sfxEnabled) {
                const hasDice = data.events.some((e) =>
                  ['SKILL_CHECK_RESOLVED', 'SAN_CHECK_RESOLVED', 'DICE_ROLLED', 'LUCK_BURNED'].includes(e.eventType)
                );
                const hasChime = data.events.some((e) =>
                  ['CLUE_REVEALED', 'HANDOUT_SHARED', 'CHECK_REQUESTED'].includes(e.eventType)
                );
                if (hasDice) playDiceRollSfx();
                else if (hasChime) playClueChimeSfx();
              }
            }
          },
          onDelta: (delta) => {
            if (get().activeCampaignId === startCampaignId) {
              set((s) => ({ streamingText: s.streamingText + delta }));
            }
          },
          onDone: (data) => {
            const b = data.activeBranch as { id?: string } | undefined;
            if (b?.id) resolvedBranchId = b.id;
          },
          onError: (msg) => {
            hadError = true;
            set({ errorBanner: msg });
          }
        },
        { signal: controller.signal }
      );
      if (get().activeCampaignId === startCampaignId) {
        const currentBranch = get().campaignState?.activeBranch.id ?? resolvedBranchId;
        await get().loadCampaignState(
          startCampaignId,
          currentBranch === startBranchId ? resolvedBranchId : currentBranch
        );
      }
      return !hadError;
    } catch (err) {
      if (!controller.signal.aborted) {
        set({ errorBanner: err instanceof Error ? err.message : '发送回合失败' });
      }
      if (get().activeCampaignId === startCampaignId) {
        void get().loadCampaignState(startCampaignId, get().campaignState?.activeBranch.id);
      }
      return controller.signal.aborted;
    } finally {
      if (activeStreamController === controller) {
        activeStreamController = null;
      }
      set({ isStreaming: false, streamingText: '', streamingEvents: [] });
      if (pendingSync && get().activeCampaignId === startCampaignId) {
        pendingSync = false;
        void get().loadCampaignState(startCampaignId, get().campaignState?.activeBranch.id);
      }
    }
  },

  swipeRevision: async (revisionId) => {
    const st = get().campaignState;
    if (!st || get().isStreaming) return;
    const startCampaignId = st.campaign.id;
    const startBranchId = st.activeBranch.id;
    const controller = new AbortController();
    activeStreamController = controller;
    set({ isStreaming: true, streamingText: '', errorBanner: null });
    let nextBranchId = startBranchId;

    try {
      await streamPostSse(
        `/api/campaigns/${startCampaignId}/revisions/${revisionId}/swipe`,
        { branchId: startBranchId },
        {
          onDelta: (delta) => {
            if (get().activeCampaignId === startCampaignId) {
              set((s) => ({ streamingText: s.streamingText + delta }));
            }
          },
          onDone: (data) => {
            const b = data.activeBranch as { id?: string } | undefined;
            if (b?.id) nextBranchId = b.id;
          },
          onError: (msg) => set({ errorBanner: msg })
        },
        { signal: controller.signal }
      );
      if (get().activeCampaignId === startCampaignId) {
        await get().loadCampaignState(startCampaignId, nextBranchId);
      }
    } catch (err) {
      if (!controller.signal.aborted) {
        set({ errorBanner: err instanceof Error ? err.message : '重写旁白失败' });
      } else if (get().activeCampaignId === startCampaignId) {
        void get().loadCampaignState(startCampaignId, nextBranchId);
      }
    } finally {
      if (activeStreamController === controller) {
        activeStreamController = null;
      }
      set({ isStreaming: false, streamingText: '' });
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
    const nextMode: UiViewMode = res.campaign.mode === 'tavern' ? 'tavern' : 'trpg';
    set({ viewMode: nextMode, activeCampaignId: res.campaign.id, gmDraft: null });
    await get().loadCampaignState(res.campaign.id, res.campaign.activeBranchId, nextMode);
    await get().connectRealtime(res.campaign.id, nextMode);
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

  importCardOrWorldInfo: async (payload) => {
    const res = await apiJson<{ importedLoreCount: number; campaign?: Campaign }>('/api/cards/import', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    await get().refreshCampaignList();
    if (res.campaign) {
      set({ viewMode: 'tavern', activeCampaignId: res.campaign.id });
      await get().loadCampaignState(res.campaign.id, res.campaign.activeBranchId, 'tavern');
      await get().connectRealtime(res.campaign.id, 'tavern');
    } else if (get().activeCampaignId) {
      await get().loadCampaignState(get().activeCampaignId!, get().campaignState?.activeBranch.id);
    }
    return res;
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
    const nextMode: UiViewMode =
      res.campaign.mode === 'tavern' ? 'tavern' : res.campaign.mode === 'human_gm' ? 'gm_debug' : 'trpg';
    set({ viewMode: nextMode, activeCampaignId: res.campaign.id, gmDraft: null });
    await get().loadCampaignState(res.campaign.id, res.campaign.activeBranchId, nextMode);
    await get().connectRealtime(res.campaign.id, nextMode);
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
    set({ seatSession: res, pendingJoinCode: null, activeCampaignId: res.campaignId, errorBanner: null });
    await get().refreshCampaignList();
    const camp = get().campaigns.find((c) => c.id === res.campaignId);
    const nextMode: UiViewMode = camp?.mode === 'tavern' ? 'tavern' : 'trpg';
    set({ viewMode: nextMode });
    await get().loadCampaignState(res.campaignId, camp?.activeBranchId, nextMode);
    await get().connectRealtime(res.campaignId, nextMode);
  },

  leaveRoomSession: async () => {
    if (get().seatSession) {
      await apiJson('/api/rooms/leave', { method: 'POST', body: JSON.stringify({}) }).catch(() => {});
    }
    if (wsCleanup) {
      wsCleanup();
      wsCleanup = null;
    }
    storeSeatSession(null);
    set({ seatSession: null, campaignState: null, activeCampaignId: null });
    await get().bootstrap();
  },

  exportSessionLog: async (format) => {
    const st = get().campaignState;
    if (!st) return;
    const audience = resolveEffectiveAudience(get().viewMode, st.campaign.mode, Boolean(get().seatSession));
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
  },

  requestGmDraft: async (instruction, includeSecrets = true) => {
    const st = get().campaignState;
    if (!st) return;
    const targetCampaignId = st.campaign.id;
    const targetBranchId = st.activeBranch.id;
    const targetRevId = st.activeBranch.headRevisionId;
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
      set({ errorBanner: err instanceof Error ? err.message : 'AI 副手起草失败' });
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
    return get().sendTurn({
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
