import type { DeductionDifficulty, DirectorAction, DirectorState } from './director.js';
import type { MetaAction, MetaNarrativeState } from './meta-narrative.js';

export type CampaignMode = 'tavern' | 'ai_gm' | 'human_gm';
export type CampaignPlayStyle = 'story' | 'classic' | 'roguelike' | 'oneshot';
export type SeatRole = 'gm' | 'player' | 'ai_npc';
export type ControllerType = 'human' | 'llm';
export type EventVisibility = 'public' | 'gm_only' | 'seat_scoped';
export type LoreVisibility = 'public' | 'gm_secret';
export type AudienceScope = 'gm' | 'player' | 'public_narrator';
export type CheckDifficulty = 'regular' | 'hard' | 'extreme';
export type CheckTier = 'critical' | 'extreme' | 'hard' | 'regular' | 'failure' | 'fumble';
export type LlmProviderKind = 'mock' | 'openai-compat' | 'anthropic' | 'gemini';

export interface Campaign {
  id: string;
  name: string;
  mode: CampaignMode;
  playStyle?: CampaignPlayStyle;
  directorEnabled?: boolean;
  deductionDifficulty?: DeductionDifficulty;
  rulesetPackId: string;
  rulesetVersion: string;
  activeBranchId: string;
  characterId: string | null;
  createdAt: string;
}

export interface Seat {
  id: string;
  campaignId: string;
  name: string;
  role: SeatRole;
  controllerType: ControllerType;
  actorId?: string | null;
  claimedBy?: string | null;
  roleHint?: string | null;
}

export interface Branch {
  id: string;
  campaignId: string;
  name: string;
  headRevisionId: string;
  parentBranchId: string | null;
  forkedFromRevisionId: string | null;
  createdAt: string;
}

export interface Revision {
  id: string;
  campaignId: string;
  parentRevisionId: string | null;
  seqNo: number;
  commandId: string | null;
  createdAt: string;
}

export type MapAction = typeof import('./schemas.js').MAP_ACTIONS[number];
export type TacticalMapState = import('zod').infer<typeof import('./schemas.js').TacticalMapStateSchema>;
export type MapToken = TacticalMapState['tokens'][number];
export type FogShape = TacticalMapState['fog']['shapes'][number];
export type MapWall = NonNullable<TacticalMapState['walls']>[number];
export type MapDoor = NonNullable<TacticalMapState['doors']>[number];
export type MapLightPatch = ReturnType<typeof import('./schemas.js').ToggleMapLightPayloadSchema.parse>;
export type MapLight = NonNullable<TacticalMapState['lights']>[number];
export type MapPoint = FogShape['points'][number];

export type ActionType =
  | MapAction
  | 'SPEAK'
  | 'ATTEMPT_CHECK'
  | 'SAN_CHECK'
  | 'ADJUST_STAT'
  | 'ADD_ITEM'
  | 'REMOVE_ITEM'
  | 'REVEAL_CLUE'
  | 'GM_SECRET_NOTE'
  | 'ESTABLISH_FACT'
  | 'ROLL_DICE'
  | 'WHISPER'
  | 'ADD_INVESTIGATOR'
  | 'GM_PUBLISH_NARRATION'
  | 'UPDATE_INVESTIGATOR'
  | 'BURN_LUCK'
  | 'REQUEST_CHECK'
  | 'SHARE_HANDOUT'
  | 'CHANGE_SCENE'
  | 'SET_INITIATIVE'
  | 'UPDATE_SUMMARY'
  | 'RESOLVE_COC_COMBAT'
  | 'APPLY_HEALING'
  | 'GROW_SKILLS'
  | 'RESOLVE_DND_ATTACK'
  | 'SAVING_THROW'
  | 'CAST_SPELL'
  | 'DEATH_SAVE'
  | 'UPDATE_CONDITION'
  | 'TAKE_REST'
  | 'ADVANCE_CLOCK'
  | 'UPDATE_NPC_ATTITUDE'
  | 'DRAW_DESTINY'
  | 'SPEND_MOMENTUM'
  | 'RESOLVE_DESTINY_CHOICE'
  | 'INTERVENE_DESTINY'
  | 'REVEAL_DESTINY_EVENT'
  | 'NUDGE_OMEN'
  | 'USE_ITEM'
  | 'SUBMIT_DEDUCTION'
  | DirectorAction
  | MetaAction;

export interface Command {
  commandId: string;
  campaignId: string;
  branchId: string;
  expectedRevisionId: string;
  seatId: string;
  actionType: ActionType;
  payload: Record<string, unknown>;
}

export interface GameEvent {
  id: string;
  campaignId: string;
  revisionId: string;
  seqInRev: number;
  visibility: EventVisibility;
  visibleSeatId?: string | null;
  eventType: string;
  payload: Record<string, unknown>;
  createdAt: string;
}

export interface EventDraft {
  visibility: EventVisibility;
  visibleSeatId?: string | null;
  eventType: string;
  payload: Record<string, unknown>;
}

export interface Narration {
  id: string;
  campaignId: string;
  revisionId: string;
  audience: 'public' | 'gm';
  swipeIndex: number;
  isActive: boolean;
  content: string;
  modelId: string;
  createdAt: string;
}

export interface Snapshot {
  revisionId: string;
  campaignId: string;
  state: WorldState;
}

export interface LoreEntry {
  id: string;
  campaignId: string;
  title: string;
  keys: string[];
  secondaryKeys?: string[];
  content: string;
  visibility: LoreVisibility;
  unlockClueId?: string | null;
  priority: number;
  enabled: boolean;
  constant?: boolean;
}

export interface CharacterCard {
  id: string;
  name: string;
  avatarDataUrl?: string | null;
  description: string;
  personality: string;
  scenario: string;
  firstMes: string;
  mesExample: string;
  /** Sandboxed card prompt — never overrides host security/ruleset invariants */
  narrativeGuidance: string;
  rawExtensions: Record<string, unknown>;
  specVersion: 'v1' | 'v2' | 'v3' | 'custom';
}

export interface InvestigatorState {
  id: string;
  name: string;
  occupation: string;
  hp: number;
  maxHp: number;
  san: number;
  maxSan: number;
  mp: number;
  maxMp: number;
  luck: number;
  ac?: number;
  level?: number;
  tempHp?: number;
  spellSlots?: Record<string, { current: number; max: number }>;
  hitDice?: { current: number; max: number; die: string };
  deathSaves?: { successes: number; failures: number };
  savingThrowProficiencies?: string[];
  checkedSkills?: string[];
  sanLostInSession?: number;
  attributes?: Record<string, number>;
  skills: Record<string, number>;
  inventory: string[];
  /** Structured uses. Old saves keep a plain string inventory and still resolve known names. */
  gear?: GearItem[];
  /** The next skill check gains one bonus die, then this clears. */
  pendingBonusDie?: boolean;
  conditions: string[];
  notes?: string;
  avatarDataUrl?: string | null;
  isEnemy?: boolean;
  defaultAttack?: {
    name: string;
    skillOrBonus: number;
    damage: string;
  };
}

export interface PublicLocationNode {
  id: string;
  name: string;
  publicDescription: string;
  connectedTo: string[];
  locked: boolean;
  visited: boolean;
  current: boolean;
  sensorOffline?: boolean;
}

export interface DiscoveredClue {
  handoutTemplate?: string;
  id: string;
  title: string;
  summary: string;
  visibleSeatId?: string | null;
  loopSliceId?: string;
}

export interface HandoutRecord {
  id: string;
  title: string;
  caption: string;
  imageDataUrl?: string | null;
  visibleSeatId?: string | null;
}

export interface InitiativeEntry {
  actorId: string;
  name: string;
  score: number;
  isNpc?: boolean;
}

export interface InitiativeState {
  active: boolean;
  round: number;
  turnIndex: number;
  entries: InitiativeEntry[];
}

export interface SecretNote {
  id: string;
  title: string;
  content: string;
  rollSummary?: string;
}

export type NpcAttitude = 'hostile' | 'wary' | 'neutral' | 'friendly' | 'trusted';

export interface ClockState {
  id: string;
  title: string;
  current: number;
  max: number;
  visibility: 'public' | 'gm_only';
  onCompleteNote?: string;
}

export type GearKind = 'consumable' | 'tool' | 'key_item';

export type GearEffectType = 'heal_hp' | 'restore_san' | 'grant_bonus_die' | 'grant_momentum' | 'clear_darkness';

export interface GearEffect {
  type: GearEffectType;
  notation?: string;
  amount?: number;
}

export interface GearItem {
  id: string;
  name: string;
  kind: GearKind;
  uses: number;
  maxUses: number;
  effect: GearEffect;
  exhausted?: boolean;
}

export interface DeductionDef {
  id: string;
  title: string;
  requiredClueIds: string[];
  /** Optional public non-spoiler investigation lead shown on the deduction board. */
  hint?: string;
  summary: string;
  unlockClueId?: string;
  unlockClueTitle?: string;
  unlockClueSummary?: string;
  momentumReward?: number;
  bondReward?: number;
  clockAdvance?: { clockId: string; delta: number };
}

export interface NpcTrackState {
  id: string;
  name: string;
  attitude: NpcAttitude;
  locationId?: string;
  publicSummary: string;
  gmAgenda?: string;
  /** Public voice. Safe to show to the table. */
  personality?: string;
  /** Public skills this person responds to. */
  favoredSkills?: string[];
  /** Public memories of what the party actually did. Capped at 5. */
  memories?: string[];
  /** Hidden until the GM view, or until attitude is friendly or trusted. */
  secretHint?: string;
}

export interface WorldState {
  tacticalMap?: TacticalMapState | null;
  rulesetPackId: string;
  rulesetVersion: string;
  round: number;
  scene: {
    location: string;
    time: string;
    tension: string;
    backdropDataUrl?: string | null;
  };
  investigators: Record<string, InvestigatorState>;
  discoveredClues: DiscoveredClue[];
  handouts?: HandoutRecord[];
  initiative?: InitiativeState;
  clocks?: ClockState[];
  npcTracks?: NpcTrackState[];
  momentum?: number;
  /** 0–6. At 6 the engine resets to 0 and draws one destiny event. */
  omenTension?: number;
  /** Recent destiny card ids, newest last. Kept short so a card is not drawn twice in a row. */
  recentDestinyIds?: string[];
  /** 0–2 while building, resets when resonance fires. */
  partyBond?: number;
  /** Pending choice / hidden destiny. Absent on old saves. */
  openDestiny?: import('./destiny-deck.js').OpenDestiny | null;
  /** Scenario-authored cards mixed into the deck at draw time. */
  moduleDestinyEvents?: import('./destiny-deck.js').DestinyCard[];
  /** Last five flavor-line ids, so narration does not repeat. */
  recentFlavorLineIds?: string[];
  /** Short authoritative drama hint for the host and the offline engine. */
  lastRollDrama?: string;
  /** Authored reasoning chains. Unsolved answers stay off the player projection. */
  deductions?: DeductionDef[];
  solvedDeductionIds?: string[];
  /** A light source has cleared the environmental darkness penalty. */
  illuminated?: boolean;
  /** Environmental darkness imposes a penalty die/disadvantage on sight checks until cleared. */
  sceneDarkness?: boolean;
  /** Tracks consecutive failed checks to pace omen tension organically. */
  consecutiveFailures?: number;
  /** Deterministic count of social attitude promotions per NPC (capped at 2). */
  npcTrustAdvances?: Record<string, number>;
  /** Deterministic count of social check successes per NPC toward attitude shift. */
  npcSocialHits?: Record<string, number>;
  /** AI Director dynamic difficulty state (GM-only in multiplayer projection). */
  director?: DirectorState;
  /** Optional 4 meta-narrative extension hooks state. */
  meta?: MetaNarrativeState;
  rollingSummary?: string;
  secretNotes: SecretNote[];
  facts: string[];
}

export interface RosterCharacterRecord {
  id: string;
  name: string;
  occupation: string;
  rulesetPackId: string;
  avatarDataUrl?: string | null;
  investigator: InvestigatorState;
  sourceCampaignName?: string | null;
  sessionsPlayed: number;
  updatedAt: string;
}

export interface DiceRollRecord {
  notation: string;
  rolls: number[];
  total: number;
  detail?: string;
}

export interface D100RollRecord {
  total: number;
  unitsDie: number;
  tensDice: number[];
  chosenTens: number;
  bonusDice: number;
  penaltyDice: number;
}

export interface LlmPreset {
  id: string;
  name: string;
  provider: LlmProviderKind;
  baseUrl: string;
  apiKey: string;
  model: string;
  gmIntentProvider?: LlmProviderKind;
  gmIntentBaseUrl?: string;
  gmIntentApiKey?: string;
  gmIntentModel?: string;
}

export type NarrationLength = 'concise' | 'standard' | 'literary';
export type NarrationTone = 'noir' | 'lighthearted' | 'epic';

export interface LlmSettings {
  provider: LlmProviderKind;
  baseUrl: string;
  apiKey: string;
  model: string;
  gmIntentProvider?: LlmProviderKind;
  gmIntentBaseUrl?: string;
  gmIntentApiKey?: string;
  gmIntentModel?: string;
  savedPresets?: LlmPreset[];
  customSystemPrompt?: string;
  narrationLength?: NarrationLength;
  narrationTone?: NarrationTone;
  autoSummaryInterval?: number;
  topP?: number;
  frequencyPenalty?: number;
  presencePenalty?: number;
  userPersonaName?: string;
  userPersonaDesc?: string;
  contextWindowTokens: number;
  maxOutputTokens: number;
  temperature: number;
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface ContextTelemetry {
  campaignId: string;
  revisionId: string;
  audience: AudienceScope;
  purpose: 'intent' | 'narrate';
  tokenLimit: number;
  maxOutputTokens: number;
  reservedTokens: number;
  stateLedgerTokens?: number;
  rollingSummaryTokens?: number;
  recentTurnsTokens: number;
  recentTurnsCount?: number;
  summarySource?: 'async_llm' | 'state_digest' | 'none';
  loreTokens: number;
  personaTokens: number;
  totalPromptTokens: number;
  includedLoreIds: string[];
  includedLoreTitles: string[];
  droppedLoreTitles?: string[];
  loreTriggerReasons?: Array<{ title: string; reason: string }>;
  excludedSecretCount: number;
  excludedCrossBranchCount: number;
  excludedCrossSliceCount?: number;
}

export interface AiSuggestedChoice {
  id: string;
  label: string;
  actionText: string;
  tag: string;
  risk?: 'safe' | 'moderate' | 'risky';
  skillHint?: string;
}
