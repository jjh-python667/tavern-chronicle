import type {
  AiSuggestedChoice,
  BestiaryTemplate,
  Branch,
  Campaign,
  CampaignMode,
  CampaignPlayStyle,
  CharacterCard,
  ContextTelemetry,
  DeductionDifficulty,
  DirectorState,
  DirectorTier,
  GameEvent,
  HandoutRecord,
  InitiativeEntry,
  InitiativeState,
  InvestigatorState,
  LlmPreset,
  LlmProviderKind,
  LlmSettings,
  LoreEntry,
  MetaNarrativeState,
  ModulePack,
  Narration,
  NarrativeFilterStage,
  PublicLocationNode,
  Revision,
  RosterCharacterRecord,
  Seat,
  WorldState
} from '@tavern/core';

export type UiViewMode = 'trpg' | 'gm_debug';

export interface OnlineMember {
  seatId: string;
  playerName: string;
  audience: 'gm' | 'player';
  ready?: boolean;
}

export interface SeatSession {
  token: string;
  campaignId: string;
  roomCode: string;
  seat: Seat;
  playerName: string;
}

export type WsConnectionStatus = 'connecting' | 'connected' | 'reconnecting' | 'disconnected';
export type WsSyncStatus = 'idle' | 'reconnecting' | 'syncing' | 'synced';
export interface TurnStageStatus {
  stage: 'idle' | 'judging' | 'narrating';
  label: string;
  resetStream?: boolean;
}

export interface OocChatMessage {
  id: string;
  seatId: string;
  playerName: string;
  audience: 'gm' | 'player';
  text: string;
  createdAt: number;
}

export interface BlindZoneMessage {
  id: string;
  seatId: string;
  playerName: string;
  actorId?: string | null;
  text: string;
  createdAt: number;
}

export interface TurnSpotlight {
  branchId: string;
  targetSeatId: string;
  targetName: string;
  note?: string;
  setBy: string;
  updatedAt: number;
}

export interface TableReaction {
  id: string;
  seatId: string;
  playerName: string;
  emoji: string;
  label: string;
  ts: number;
}

export interface RoomInfo {
  roomCode: string;
  gmToken: string;
  allowJoin?: boolean;
  seats: Seat[];
  onlineMembers: OnlineMember[];
}

export interface TunnelStatus {
  state: 'idle' | 'installing' | 'starting' | 'running' | 'error';
  publicUrl: string | null;
  binaryAvailable: boolean;
  binaryPath: string | null;
  error: string | null;
  installHint: string;
}

export interface NetworkInfo {
  host: string;
  port: number;
  isLanEnabled: boolean;
  lanUrls: string[];
  virtualLanUrls: string[];
  staticUiReady: boolean;
  tunnel?: TunnelStatus;
}

export interface RoomPreviewSeat extends Seat {
  investigator?: {
    id: string;
    name: string;
    occupation: string;
    hp: number;
    maxHp: number;
    san: number;
    maxSan: number;
    luck: number;
    ac?: number;
    level?: number;
    topSkills: Array<{ name: string; value: number }>;
    notes?: string;
  };
}

export interface RoomPreview {
  campaignId: string;
  campaignName: string;
  mode: CampaignMode;
  playStyle?: CampaignPlayStyle;
  rulesetPackId: string;
  roomCode: string;
  worldSynopsis?: string;
  scene?: WorldState['scene'];
  seats: RoomPreviewSeat[];
}

export interface TimelineEntry {
  revision: Revision;
  events: GameEvent[];
  activeNarration: Narration | null;
  narrations: Narration[];
}

export interface TablePoll {
  id: string;
  branchId: string;
  question: string;
  createdBy: string;
  createdBySeatId: string;
  options: Array<{ id: string; label: string }>;
  votes: Record<string, { optionId: string; playerName: string }>;
  createdAt: number;
}

export interface TableAssist {
  id: string;
  branchId: string;
  helperSeatId: string;
  helperName: string;
  targetActorId: string;
  note: string;
  createdAt: number;
}

export interface DiceStageRoll {
  id: string;
  actorName: string;
  title: string;
  dieLabel: string;
  value: number;
  maxFace: number;
  formula: string;
  outcome: 'critical' | 'success' | 'failure' | 'fumble' | 'san_shock' | 'neutral';
  badgeText: string;
  subtitle?: string;
  band?: 'critical' | 'strong' | 'narrow_win' | 'success' | 'narrow_loss' | 'failure' | 'fumble';
  margin?: number;
  pairKey?: string;
  flavorLine?: string;
  faces?: {
    tens?: number[];
    chosenTens?: number;
    units?: number;
    d20s?: number[];
    kept?: number;
  };
  consequences?: { id: string; label: string }[];
}

export interface CutsceneBanner {
  id: string;
  kind: 'chapter' | 'scene' | 'encounter' | 'destiny' | 'crisis' | 'victory';
  eyebrow: string;
  title: string;
  subtitle?: string;
  durationMs?: number;
}

export interface VfxBurst {
  id: string;
  kind:
    | 'combat_hit'
    | 'combat_crit'
    | 'spell_nova'
    | 'heal_motes'
    | 'clue_starburst'
    | 'san_glitch'
    | 'fumble_recoil'
    | 'destiny_card'
    | 'momentum_surge';
  label?: string;
  sublabel?: string;
  createdAt: number;
}

export interface CampaignStateResponse {
  campaign: Campaign;
  branches: Branch[];
  activeBranch: Branch;
  seats: Seat[];
  character: CharacterCard | null;
  loreEntries: LoreEntry[];
  projectedState: WorldState;
  timeline: TimelineEntry[];
  explorationLocations?: PublicLocationNode[];
  isTutorial?: boolean;
  activePoll?: TablePoll | null;
  pendingAssists?: TableAssist[];
  oocMessages?: OocChatMessage[];
  blindZoneMessages?: BlindZoneMessage[];
  turnSpotlight?: TurnSpotlight | null;
  onlineMembers: OnlineMember[];
  suggestedChoices?: AiSuggestedChoice[];
  lastTelemetry: ContextTelemetry | null;
}

export interface RulesetManifestSummary {
  packId: string;
  version: string;
  name: string;
  description: string;
  supportedActions: string[];
}

export interface CampaignsListResponse {
  campaigns: Campaign[];
  rulesets: RulesetManifestSummary[];
}

export interface SseHandlers {
  onStage?: (stage: TurnStageStatus) => void;
  onAdjudicated?: (data: {
    revision: Revision;
    events: GameEvent[];
    state: WorldState;
    path: string;
  }) => void;
  onDelta?: (delta: string) => void;
  onDone?: (data: Record<string, unknown>) => void;
  onError?: (err: string) => void;
}

export type ModuleListItem = ModulePack & { isBuiltin: boolean; source?: 'official' | 'community' | 'custom' };

export interface LocalRuntimeDiscovery {
  id: 'ollama' | 'lmstudio' | 'koboldcpp';
  label: string;
  baseUrl: string;
  status: 'ready' | 'empty' | 'offline';
  models: string[];
  hint: string;
}

export type {
  AiSuggestedChoice,
  BestiaryTemplate,
  Branch,
  Campaign,
  CampaignMode,
  CampaignPlayStyle,
  CharacterCard,
  ContextTelemetry,
  DeductionDifficulty,
  DirectorState,
  DirectorTier,
  GameEvent,
  HandoutRecord,
  InitiativeEntry,
  InitiativeState,
  InvestigatorState,
  LlmPreset,
  LlmProviderKind,
  LlmSettings,
  LoreEntry,
  MetaNarrativeState,
  ModulePack,
  Narration,
  NarrativeFilterStage,
  PublicLocationNode,
  Revision,
  RosterCharacterRecord,
  Seat,
  WorldState
};
