import type {
  Branch,
  Campaign,
  CampaignMode,
  CharacterCard,
  ContextTelemetry,
  GameEvent,
  HandoutRecord,
  InitiativeEntry,
  InitiativeState,
  InvestigatorState,
  LlmPreset,
  LlmProviderKind,
  LlmSettings,
  LoreEntry,
  ModulePack,
  Narration,
  Revision,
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

export interface RoomInfo {
  roomCode: string;
  gmToken: string;
  seats: Seat[];
  onlineMembers: OnlineMember[];
}

export interface NetworkInfo {
  host: string;
  port: number;
  isLanEnabled: boolean;
  lanUrls: string[];
  virtualLanUrls: string[];
  staticUiReady: boolean;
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

export interface CampaignStateResponse {
  campaign: Campaign;
  branches: Branch[];
  activeBranch: Branch;
  seats: Seat[];
  character: CharacterCard | null;
  loreEntries: LoreEntry[];
  projectedState: WorldState;
  timeline: TimelineEntry[];
  onlineMembers: OnlineMember[];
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

export type ModuleListItem = ModulePack & { isBuiltin: boolean };

export interface LocalRuntimeDiscovery {
  id: 'ollama' | 'lmstudio' | 'koboldcpp';
  label: string;
  baseUrl: string;
  status: 'ready' | 'empty' | 'offline';
  models: string[];
  hint: string;
}

export type {
  Branch,
  Campaign,
  CampaignMode,
  CharacterCard,
  ContextTelemetry,
  GameEvent,
  HandoutRecord,
  InitiativeEntry,
  InitiativeState,
  InvestigatorState,
  LlmPreset,
  LlmProviderKind,
  LlmSettings,
  LoreEntry,
  ModulePack,
  Narration,
  Revision,
  Seat,
  WorldState
};
