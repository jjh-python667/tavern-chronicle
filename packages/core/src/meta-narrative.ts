import type { DeductionDifficulty } from './director.js';
import type {
  Command,
  EventDraft,
  GameEvent,
  Seat,
  WorldState
} from './types.js';
import type { ValidationResult } from './rulesets/interface.js';

export type NarrativeFilterStage = 'disguised' | 'glitching' | 'exposed';

export interface LoopSliceDef {
  id: string;
  label: string;
  description?: string;
}

export interface SoloPartnerConfig {
  enabled: boolean;
  partnerName: string;
  partnerRole?: string;
  sliceId: string;
  radioChannelLabel?: string;
  initialInventory?: string[];
  relayReplies?: string[];
}

export interface SoloPartnerState {
  active: boolean;
  partnerName: string;
  partnerRole?: string;
  sliceId: string;
  radioChannelLabel: string;
  inventory: string[];
  relayReplies: string[];
  relayedLog: Array<{
    round: number;
    fromSliceId: string;
    message: string;
    reply: string;
    deliveredItem?: string;
  }>;
}

export interface LoopSliceConfig {
  enabled: boolean;
  slices: LoopSliceDef[];
  defaultSliceId: string;
  anchorVaultName?: string;
  initialSeatSlices?: Record<string, string>;
  soloPartner?: SoloPartnerConfig;
}

export interface AnchorVaultItem {
  id: string;
  itemName: string;
  note?: string;
  depositedByActorId: string;
  depositedByName: string;
  fromSliceId: string;
  targetSliceId?: string | null;
  depositedRound: number;
  claimedByActorId?: string | null;
  claimedByName?: string | null;
  claimedRound?: number | null;
}

export interface LoopSliceState {
  enabled: boolean;
  slices: LoopSliceDef[];
  defaultSliceId: string;
  seatSlices: Record<string, string>;
  actorSlices: Record<string, string>;
  anchorVaultName: string;
  anchorVault: AnchorVaultItem[];
  soloPartner?: SoloPartnerState;
}

export interface TruthBreachRule {
  id: string;
  title: string;
  message: string;
  triggerOnExtremeSkill?: string;
  triggerOnClueId?: string;
}

export interface NarrativeFilterConfig {
  enabled: boolean;
  personaName?: string;
  initialStage?: NarrativeFilterStage;
  stagePrompts: Record<NarrativeFilterStage, string>;
  truthBreaches?: TruthBreachRule[];
}

export interface NarrativeFilterState {
  enabled: boolean;
  personaName?: string;
  stage: NarrativeFilterStage;
  stagePrompts: Record<NarrativeFilterStage, string>;
  truthBreaches: TruthBreachRule[];
  triggeredBreachIds: string[];
}

export interface ClueMutationTrigger {
  onClueId?: string;
  onClockId?: string;
  minClockValue?: number;
  onStage?: NarrativeFilterStage;
}

export interface ClueVersionEntry {
  alphaSummary: string;
  betaSummary: string;
  betaTitle?: string;
  triggerCondition?: ClueMutationTrigger;
}

export interface PunchCardRecord {
  id: string;
  clueId: string;
  title: string;
  recordedSummary: string;
  recordedHash: string;
  recordedRound: number;
  actorId: string;
  actorName: string;
  visibleSeatId?: string | null;
}

export interface PunchCardConflictView {
  card: PunchCardRecord;
  hasConflict: boolean;
  currentTitle: string;
  currentSummary: string;
  currentHash: string;
  diff?: {
    original: string;
    mutated: string;
  };
}

export interface LogMutationConfig {
  enabled: boolean;
  maxPunchCards?: number;
  clueVersions: Record<string, ClueVersionEntry>;
}

export interface LogMutationState {
  enabled: boolean;
  maxPunchCards: number;
  clueVersions: Record<string, ClueVersionEntry>;
  activeVersions: Record<string, 'alpha' | 'beta'>;
  punchCards: PunchCardRecord[];
}

export interface BlindZoneConfig {
  enabled: boolean;
  channelLabel?: string;
  sensorOfflineByLocation?: Record<string, boolean>;
  globalSensorOffline?: boolean;
}

export interface BlindZoneState {
  enabled: boolean;
  channelLabel: string;
  sensorOfflineByLocation: Record<string, boolean>;
  globalSensorOffline: boolean;
}

export interface ContradictionPairDef {
  id: string;
  title: string;
  clueAId: string;
  clueBId: string;
  conflictLabel?: string;
  resonanceHint: string;
}

export interface ContradictionBoardConfig {
  enabled: boolean;
  pairs: ContradictionPairDef[];
  resonanceCost?: { stat: 'luck' | 'san' | 'none'; amount: number };
}

export interface ContradictionBoardState {
  enabled: boolean;
  pairs: ContradictionPairDef[];
  revealedResonanceIds: string[];
  resonanceCost: { stat: 'luck' | 'san' | 'none'; amount: number };
}

export interface ActiveContradictionView {
  id: string;
  title: string;
  clueAId: string;
  clueBId: string;
  conflictLabel: string;
  revealed: boolean;
  resonanceHint?: string;
}

export interface ModuleMetaNarrativeConfig {
  loopSlice?: LoopSliceConfig;
  narrativeFilter?: NarrativeFilterConfig;
  logMutation?: LogMutationConfig;
  blindZone?: BlindZoneConfig;
  contradictionBoard?: ContradictionBoardConfig;
}

export interface MetaNarrativeState {
  loopSlice?: LoopSliceState;
  narrativeFilter?: NarrativeFilterState;
  logMutation?: LogMutationState;
  blindZone?: BlindZoneState;
  contradictionBoard?: ContradictionBoardState;
}

export const META_ACTIONS = [
  'ASSIGN_LOOP_SLICE',
  'DEPOSIT_ANCHOR_ITEM',
  'CLAIM_ANCHOR_ITEM',
  'SET_NARRATIVE_FILTER',
  'EMIT_TRUTH_BREACH',
  'PUNCH_CLUE_CARD',
  'MUTATE_CLUE_VERSION',
  'TOGGLE_SENSOR_ZONE',
  'TRIGGER_ECHO_RESONANCE',
  'RELAY_PARTNER_RADIO'
] as const;

export type MetaAction = (typeof META_ACTIONS)[number];

const META_EVENTS: readonly string[] = [
  'LOOP_SLICE_ASSIGNED',
  'ANCHOR_ITEM_DEPOSITED',
  'ANCHOR_ITEM_CLAIMED',
  'NARRATIVE_FILTER_UPDATED',
  'TRUTH_BREACH_DETECTED',
  'PUNCH_CARD_RECORDED',
  'CLUE_HISTORY_MUTATED',
  'SENSOR_ZONE_UPDATED',
  'ECHO_RESONANCE_TRIGGERED',
  'PARTNER_RADIO_RELAYED'
];

export function isMetaAction(actionType: string): actionType is MetaAction {
  return (META_ACTIONS as readonly string[]).includes(actionType);
}

export function isMetaEvent(eventType: string): boolean {
  return META_EVENTS.includes(eventType);
}

/**
 * Deterministic 32-bit FNV-1a hex digest used for offline mechanical punch-card verification.
 */
export function hashClueText(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0').toUpperCase();
}

export function createInitialMetaState(config?: ModuleMetaNarrativeConfig | null): MetaNarrativeState | undefined {
  if (!config) return undefined;
  const meta: MetaNarrativeState = {};

  if (config.loopSlice?.enabled) {
    meta.loopSlice = {
      enabled: true,
      slices: structuredClone(config.loopSlice.slices),
      defaultSliceId: config.loopSlice.defaultSliceId,
      seatSlices: structuredClone(config.loopSlice.initialSeatSlices ?? {}),
      actorSlices: {},
      anchorVaultName: config.loopSlice.anchorVaultName?.trim() || '气动锚点传输管',
      anchorVault: [],
      ...(config.loopSlice.soloPartner?.enabled
        ? {
            soloPartner: {
              active: true,
              partnerName: config.loopSlice.soloPartner.partnerName,
              ...(config.loopSlice.soloPartner.partnerRole
                ? { partnerRole: config.loopSlice.soloPartner.partnerRole }
                : {}),
              sliceId: config.loopSlice.soloPartner.sliceId,
              radioChannelLabel: config.loopSlice.soloPartner.radioChannelLabel?.trim() || '对讲机跨轨搭档频道',
              inventory: [...(config.loopSlice.soloPartner.initialInventory ?? [])],
              relayReplies: [...(config.loopSlice.soloPartner.relayReplies ?? [])],
              relayedLog: []
            }
          }
        : {})
    };
  }
  if (config.narrativeFilter?.enabled) {
    meta.narrativeFilter = {
      enabled: true,
      ...(config.narrativeFilter.personaName ? { personaName: config.narrativeFilter.personaName } : {}),
      stage: config.narrativeFilter.initialStage ?? 'disguised',
      stagePrompts: structuredClone(config.narrativeFilter.stagePrompts),
      truthBreaches: structuredClone(config.narrativeFilter.truthBreaches ?? []),
      triggeredBreachIds: []
    };
  }
  if (config.logMutation?.enabled) {
    const activeVersions: Record<string, 'alpha' | 'beta'> = {};
    for (const key of Object.keys(config.logMutation.clueVersions)) {
      activeVersions[key] = 'alpha';
    }
    meta.logMutation = {
      enabled: true,
      maxPunchCards: Math.max(1, config.logMutation.maxPunchCards ?? 6),
      clueVersions: structuredClone(config.logMutation.clueVersions),
      activeVersions,
      punchCards: []
    };
  }
  if (config.blindZone?.enabled) {
    meta.blindZone = {
      enabled: true,
      channelLabel: config.blindZone.channelLabel?.trim() || '物理盲区频道',
      sensorOfflineByLocation: structuredClone(config.blindZone.sensorOfflineByLocation ?? {}),
      globalSensorOffline: Boolean(config.blindZone.globalSensorOffline)
    };
  }
  if (config.contradictionBoard?.enabled) {
    meta.contradictionBoard = {
      enabled: true,
      pairs: structuredClone(config.contradictionBoard.pairs),
      revealedResonanceIds: [],
      resonanceCost: config.contradictionBoard.resonanceCost ?? { stat: 'luck', amount: 3 }
    };
  }
  return Object.keys(meta).length > 0 ? meta : undefined;
}

export function resolveActiveLoopSliceId(
  state: WorldState,
  seatId?: string,
  actorId?: string
): string | undefined {
  const ls = state.meta?.loopSlice;
  if (!ls?.enabled) return undefined;
  if (seatId && ls.seatSlices[seatId]) return ls.seatSlices[seatId];
  if (actorId && ls.actorSlices[actorId]) return ls.actorSlices[actorId];
  return ls.defaultSliceId;
}

/**
 * Determines whether the walkie-talkie opposite-track partner NPC should stay active
 * (enabled for solo/duo sessions or while human players occupy a single loop slice).
 */
export function shouldSoloPartnerBeActive(seats: Seat[], ls?: LoopSliceState | null): boolean {
  if (!ls?.enabled || !ls.soloPartner) return false;
  const claimedHumans = seats.filter(
    (s) => s.role === 'player' && s.controllerType === 'human' && Boolean(s.claimedBy)
  );
  const populatedSlices = new Set<string>([
    ...Object.values(ls.seatSlices),
    ...Object.values(ls.actorSlices)
  ]);
  if (populatedSlices.size >= 2) return false;
  if (claimedHumans.length > 2 && populatedSlices.has(ls.soloPartner.sliceId)) return false;
  return true;
}

export function isCurrentLocationSensorOffline(
  state: WorldState,
  locations?: Array<{ id: string; name: string; sensorOffline?: boolean }>
): boolean {
  const bz = state.meta?.blindZone;
  if (!bz?.enabled) return false;
  if (bz.globalSensorOffline) return true;
  const loc = locations?.find((l) => l.name === state.scene.location);
  if (loc) {
    if (Object.hasOwn(bz.sensorOfflineByLocation, loc.id)) {
      return Boolean(bz.sensorOfflineByLocation[loc.id]);
    }
    if (loc.sensorOffline) return true;
  }
  return Boolean(bz.sensorOfflineByLocation[state.scene.location]);
}

export function computePunchCardConflicts(state: WorldState): PunchCardConflictView[] {
  const cards = state.meta?.logMutation?.punchCards ?? [];
  return cards.map((card) => {
    const liveClue = state.discoveredClues.find((c) => c.id === card.clueId);
    const currentSummary = liveClue?.summary ?? card.recordedSummary;
    const currentTitle = liveClue?.title ?? card.title;
    const currentHash = hashClueText(currentSummary);
    const hasConflict = Boolean(liveClue && (currentHash !== card.recordedHash || currentSummary !== card.recordedSummary));
    return {
      card,
      hasConflict,
      currentTitle,
      currentSummary,
      currentHash,
      ...(hasConflict ? { diff: { original: card.recordedSummary, mutated: currentSummary } } : {})
    };
  });
}

export function computeActiveContradictions(
  state: WorldState,
  visibleClueIds?: Set<string>
): ActiveContradictionView[] {
  const cb = state.meta?.contradictionBoard;
  if (!cb?.enabled) return [];
  const discovered = visibleClueIds ?? new Set(state.discoveredClues.map((c) => c.id));
  const revealedSet = new Set(cb.revealedResonanceIds);
  const out: ActiveContradictionView[] = [];
  for (const pair of cb.pairs) {
    if (!discovered.has(pair.clueAId) || !discovered.has(pair.clueBId)) continue;
    const revealed = revealedSet.has(pair.id);
    out.push({
      id: pair.id,
      title: pair.title,
      clueAId: pair.clueAId,
      clueBId: pair.clueBId,
      conflictLabel: pair.conflictLabel?.trim() || '⚠ 逻辑冲突',
      revealed,
      ...(revealed && pair.resonanceHint ? { resonanceHint: pair.resonanceHint } : {})
    });
  }
  return out;
}

export function projectMetaForAudience(
  meta: MetaNarrativeState | undefined,
  visibleClueIds: Set<string>,
  isGm: boolean,
  deductionDifficulty?: DeductionDifficulty
): MetaNarrativeState | undefined {
  if (!meta) return undefined;
  if (isGm) return meta;

  const projected: MetaNarrativeState = {};
  if (meta.loopSlice) {
    projected.loopSlice = structuredClone(meta.loopSlice);
  }
  if (meta.narrativeFilter) {
    projected.narrativeFilter = {
      enabled: meta.narrativeFilter.enabled,
      ...(meta.narrativeFilter.personaName ? { personaName: meta.narrativeFilter.personaName } : {}),
      stage: meta.narrativeFilter.stage === 'exposed' ? 'exposed' : 'disguised',
      stagePrompts: { disguised: '', glitching: '', exposed: '' },
      truthBreaches: [],
      triggeredBreachIds: [...meta.narrativeFilter.triggeredBreachIds]
    };
  }
  if (meta.logMutation) {
    projected.logMutation = {
      enabled: meta.logMutation.enabled,
      maxPunchCards: meta.logMutation.maxPunchCards,
      // Never expose unpublished alpha/beta alternate strings to players
      clueVersions: {},
      activeVersions: {},
      punchCards: structuredClone(meta.logMutation.punchCards.filter(card => visibleClueIds.has(card.clueId)))
    };
  }
  if (meta.blindZone) {
    // Location visibility is known only when building the exploration graph.
    projected.blindZone = { ...meta.blindZone, sensorOfflineByLocation: {} };
  }
  if (meta.contradictionBoard && meta.contradictionBoard.enabled) {
    const hardcoreHidden = deductionDifficulty === 'abyss_hardcore';
    const revealedSet = new Set(meta.contradictionBoard.revealedResonanceIds);
    projected.contradictionBoard = {
      enabled: !hardcoreHidden,
      pairs: hardcoreHidden
        ? []
        : meta.contradictionBoard.pairs
            .filter((p) => visibleClueIds.has(p.clueAId) && visibleClueIds.has(p.clueBId))
            .map((p) => ({
              id: p.id,
              title: p.title,
              clueAId: p.clueAId,
              clueBId: p.clueBId,
              conflictLabel: p.conflictLabel,
              resonanceHint: revealedSet.has(p.id) ? p.resonanceHint : ''
            })),
      revealedResonanceIds: [...meta.contradictionBoard.revealedResonanceIds],
      resonanceCost: meta.contradictionBoard.resonanceCost
    };
  }
  return projected;
}

function ownsActor(seat: Seat, actorId: string): boolean {
  if (seat.role === 'gm') return true;
  return seat.actorId === actorId;
}

export function validateMetaAction(state: WorldState, command: Command, seat: Seat): ValidationResult {
  switch (command.actionType) {
    case 'ASSIGN_LOOP_SLICE':
    case 'SET_NARRATIVE_FILTER':
    case 'EMIT_TRUTH_BREACH':
    case 'MUTATE_CLUE_VERSION':
    case 'TOGGLE_SENSOR_ZONE': {
      if (seat.role !== 'gm') {
        return { ok: false, error: '仅 GM 席位可执行元叙事控制指令' };
      }
      if (command.actionType === 'ASSIGN_LOOP_SLICE') {
        const ls = state.meta?.loopSlice;
        if (!ls?.enabled) return { ok: false, error: '当前剧本未启用双轨异步切片' };
        const sliceId = String(command.payload.sliceId ?? '');
        if (!ls.slices.some((s) => s.id === sliceId)) return { ok: false, error: `未知轮回切片: ${sliceId}` };
        return { ok: true };
      }
      if (command.actionType === 'SET_NARRATIVE_FILTER') {
        const stage = String(command.payload.stage ?? '');
        if (stage !== 'disguised' && stage !== 'glitching' && stage !== 'exposed') {
          return { ok: false, error: '无效的叙述滤镜阶段' };
        }
        return { ok: true };
      }
      if (command.actionType === 'EMIT_TRUTH_BREACH') {
        if (!String(command.payload.title ?? '').trim() || !String(command.payload.message ?? '').trim()) {
          return { ok: false, error: '物理校验公告标题与正文不能为空' };
        }
        return { ok: true };
      }
      if (command.actionType === 'MUTATE_CLUE_VERSION') {
        const clueId = String(command.payload.clueId ?? '');
        const version = String(command.payload.version ?? 'beta');
        const entry = state.meta?.logMutation?.clueVersions?.[clueId];
        if (!entry) return { ok: false, error: `找不到支持双版本切换的线索: ${clueId}` };
        if (version !== 'alpha' && version !== 'beta') return { ok: false, error: '版本号必须为 alpha 或 beta' };
        return { ok: true };
      }
      return { ok: true };
    }

    case 'DEPOSIT_ANCHOR_ITEM': {
      const ls = state.meta?.loopSlice;
      if (!ls?.enabled) return { ok: false, error: '当前剧本未启用跨轨传输锚点' };
      const actorId = String(command.payload.actorId ?? '');
      const itemName = String(command.payload.itemName ?? '').trim();
      if (!actorId || !itemName) return { ok: false, error: '请指定投递角色与物品名称' };
      if (!ownsActor(seat, actorId)) return { ok: false, error: '只能投递自己角色持有的物品' };
      const inv = state.investigators[actorId];
      if (!inv) return { ok: false, error: `找不到角色: ${actorId}` };
      if (!inv.inventory.includes(itemName)) return { ok: false, error: `随身物品栏中没有「${itemName}」` };
      return { ok: true };
    }

    case 'CLAIM_ANCHOR_ITEM': {
      const ls = state.meta?.loopSlice;
      if (!ls?.enabled) return { ok: false, error: '当前剧本未启用跨轨传输锚点' };
      const actorId = String(command.payload.actorId ?? '');
      const entryId = String(command.payload.entryId ?? '');
      if (!actorId || !entryId) return { ok: false, error: '请指定领取角色与物品编号' };
      if (!ownsActor(seat, actorId)) return { ok: false, error: '只能由自己角色领取跨轨物品' };
      if (!state.investigators[actorId]) return { ok: false, error: `找不到角色: ${actorId}` };
      const entry = ls.anchorVault.find((e) => e.id === entryId);
      if (!entry) return { ok: false, error: '锚点存储区中找不到该物品' };
      if (entry.claimedByActorId) return { ok: false, error: '该物品已被同伴取走' };
      return { ok: true };
    }

    case 'PUNCH_CLUE_CARD': {
      const lm = state.meta?.logMutation;
      if (!lm?.enabled) return { ok: false, error: '当前剧本未启用机械打孔备忘卡' };
      const actorId = String(command.payload.actorId ?? '');
      const clueId = String(command.payload.clueId ?? '');
      if (!actorId || !clueId) return { ok: false, error: '请指定角色与线索 ID' };
      if (!ownsActor(seat, actorId)) return { ok: false, error: '只能为自己的角色打孔留证' };
      if (!state.investigators[actorId]) return { ok: false, error: `找不到角色: ${actorId}` };
      const clue = state.discoveredClues.find((c) => c.id === clueId);
      const visible = clue && (seat.role === 'gm' || (
        (!clue.visibleSeatId || clue.visibleSeatId === seat.id) &&
        (!clue.loopSliceId || clue.loopSliceId === resolveActiveLoopSliceId(state, seat.id, actorId))
      ));
      if (!visible) return { ok: false, error: '该线索尚未对你公开，无法打孔记录' };
      if (lm.punchCards.some((p) => p.clueId === clueId)) {
        return { ok: false, error: '该线索已留存打孔校验卡' };
      }
      if (lm.punchCards.length >= lm.maxPunchCards) {
        return { ok: false, error: `机械打孔备忘卡已达上限 (${lm.maxPunchCards} 张)` };
      }
      return { ok: true };
    }

    case 'TRIGGER_ECHO_RESONANCE': {
      const cb = state.meta?.contradictionBoard;
      if (!cb?.enabled) return { ok: false, error: '当前剧本未启用线索矛盾连线板' };
      if (seat.role !== 'gm' && state.director?.deductionDifficulty === 'abyss_hardcore') {
        return { ok: false, error: '深渊硬核档已关闭残响共鸣，请人工推理破局' };
      }
      const actorId = String(command.payload.actorId ?? '');
      const pairId = String(command.payload.pairId ?? '');
      if (!actorId || !pairId) return { ok: false, error: '请指定触发共鸣的角色与矛盾编号' };
      if (!ownsActor(seat, actorId)) return { ok: false, error: '只能使用自己的角色触发残响共鸣' };
      const inv = state.investigators[actorId];
      if (!inv) return { ok: false, error: `找不到角色: ${actorId}` };
      const pair = cb.pairs.find((p) => p.id === pairId);
      if (!pair) return { ok: false, error: `找不到矛盾条目: ${pairId}` };
      if (cb.revealedResonanceIds.includes(pairId)) {
        return { ok: false, error: '这条逻辑矛盾已经完成残响共鸣' };
      }
      const pubIds = new Set(state.discoveredClues.filter((c) => !c.visibleSeatId).map((c) => c.id));
      if (!pubIds.has(pair.clueAId) || !pubIds.has(pair.clueBId)) {
        return { ok: false, error: '需先共同发现两条冲突硬证再进行残响共鸣' };
      }
      return { ok: true };
    }

    case 'RELAY_PARTNER_RADIO': {
      const ls = state.meta?.loopSlice;
      if (!ls?.enabled || !ls.soloPartner?.active) {
        return { ok: false, error: '当前对局未启用对讲机跨轨搭档，或已有真人玩家分轨协同' };
      }
      const actorId = String(command.payload.actorId ?? '');
      if (!actorId || !ownsActor(seat, actorId)) {
        return { ok: false, error: '只能使用自己的角色呼叫跨轨搭档' };
      }
      if (!state.investigators[actorId]) {
        return { ok: false, error: `找不到角色: ${actorId}` };
      }
      const message = String(command.payload.message ?? '').trim();
      if (!message) {
        return { ok: false, error: '对讲机呼叫内容不能为空' };
      }
      const requestItem =
        typeof command.payload.requestItem === 'string' ? command.payload.requestItem.trim() : '';
      if (requestItem && !ls.soloPartner.inventory.includes(requestItem)) {
        return { ok: false, error: `对轨搭档当前未持有「${requestItem}」` };
      }
      return { ok: true };
    }

    default:
      return { ok: false, error: `未知元叙事操作: ${command.actionType}` };
  }
}

export function adjudicateMetaAction(state: WorldState, command: Command): EventDraft[] {
  switch (command.actionType) {
    case 'ASSIGN_LOOP_SLICE': {
      const sliceId = String(command.payload.sliceId ?? '');
      const seatId = typeof command.payload.seatId === 'string' ? command.payload.seatId : undefined;
      const actorId = typeof command.payload.actorId === 'string' ? command.payload.actorId : undefined;
      return [
        {
          visibility: 'public',
          eventType: 'LOOP_SLICE_ASSIGNED',
          payload: {
            sliceId,
            ...(seatId ? { seatId } : {}),
            ...(actorId ? { actorId } : {}),
            ...(typeof command.payload.soloPartnerActive === 'boolean'
              ? { soloPartnerActive: command.payload.soloPartnerActive }
              : {})
          }
        }
      ];
    }

    case 'DEPOSIT_ANCHOR_ITEM': {
      const actorId = String(command.payload.actorId ?? '');
      const itemName = String(command.payload.itemName ?? '').trim();
      const note = typeof command.payload.note === 'string' ? command.payload.note.trim().slice(0, 120) : '';
      const targetSliceId =
        typeof command.payload.targetSliceId === 'string' && command.payload.targetSliceId.trim()
          ? command.payload.targetSliceId.trim()
          : null;
      const actor = state.investigators[actorId];
      const ls = state.meta?.loopSlice;
      const fromSliceId = resolveActiveLoopSliceId(state, command.seatId, actorId) ?? 'default';
      const idx = (ls?.anchorVault.length ?? 0) + 1;
      const drafts: EventDraft[] = [
        {
          visibility: 'public',
          eventType: 'ANCHOR_ITEM_DEPOSITED',
          payload: {
            entryId: `anchor_${state.round}_${idx}`,
            actorId,
            actorName: actor?.name ?? actorId,
            itemName,
            note,
            fromSliceId,
            targetSliceId,
            round: state.round,
            crossSlice: true
          }
        }
      ];
      if (ls?.soloPartner?.active && fromSliceId !== ls.soloPartner.sliceId) {
        const remainingNote =
          ls.soloPartner.inventory.length > 0
            ? ` 我手头还留着「${ls.soloPartner.inventory.join('」「')}」，随时喊我传回去。`
            : '';
        drafts.push({
          visibility: 'public',
          eventType: 'PARTNER_RADIO_RELAYED',
          payload: {
            actorId,
            actorName: actor?.name ?? actorId,
            partnerName: ls.soloPartner.partnerName,
            fromSliceId,
            targetSliceId: ls.soloPartner.sliceId,
            message: `已通过${ls.anchorVaultName}投递「${itemName}」`,
            reply: `滋滋——${ls.soloPartner.partnerName}在 ${ls.soloPartner.sliceId} 收到了你们送来的「${itemName}」！${remainingNote}`.trim(),
            round: state.round,
            crossSlice: true
          }
        });
      }
      return drafts;
    }

    case 'CLAIM_ANCHOR_ITEM': {
      const actorId = String(command.payload.actorId ?? '');
      const entryId = String(command.payload.entryId ?? '');
      const actor = state.investigators[actorId];
      const entry = state.meta?.loopSlice?.anchorVault.find((e) => e.id === entryId);
      return [
        {
          visibility: 'public',
          eventType: 'ANCHOR_ITEM_CLAIMED',
          payload: {
            entryId,
            itemName: entry?.itemName ?? '',
            actorId,
            actorName: actor?.name ?? actorId,
            round: state.round,
            crossSlice: true
          }
        }
      ];
    }

    case 'SET_NARRATIVE_FILTER': {
      return [
        {
          visibility: 'gm_only',
          eventType: 'NARRATIVE_FILTER_UPDATED',
          payload: {
            stage: String(command.payload.stage),
            ...(command.payload.reason ? { reason: String(command.payload.reason) } : {})
          }
        }
      ];
    }

    case 'EMIT_TRUTH_BREACH': {
      const breachId =
        typeof command.payload.breachId === 'string' && command.payload.breachId.trim()
          ? command.payload.breachId.trim()
          : `breach_r${state.round}_${(state.meta?.narrativeFilter?.triggeredBreachIds.length ?? 0) + 1}`;
      return [
        {
          visibility: 'public',
          eventType: 'TRUTH_BREACH_DETECTED',
          payload: {
            breachId,
            title: String(command.payload.title),
            message: String(command.payload.message),
            crossSlice: true
          }
        }
      ];
    }

    case 'PUNCH_CLUE_CARD': {
      const actorId = String(command.payload.actorId ?? '');
      const clueId = String(command.payload.clueId ?? '');
      const actor = state.investigators[actorId];
      const clue = state.discoveredClues.find((c) => c.id === clueId)!;
      const hash = hashClueText(clue.summary);
      return [
        {
          visibility: clue.visibleSeatId ? 'seat_scoped' : 'public',
          visibleSeatId: clue.visibleSeatId ?? null,
          eventType: 'PUNCH_CARD_RECORDED',
          payload: {
            cardId: `punch_${clue.id}_${state.round}`,
            clueId: clue.id,
            title: clue.title,
            recordedSummary: clue.summary,
            recordedHash: hash,
            recordedRound: state.round,
            actorId,
            actorName: actor?.name ?? actorId,
            visibleSeatId: clue.visibleSeatId ?? null,
            ...(clue.visibleSeatId ? { targetSeatId: clue.visibleSeatId } : {})
          }
        }
      ];
    }

    case 'MUTATE_CLUE_VERSION': {
      const clueId = String(command.payload.clueId ?? '');
      const version = String(command.payload.version ?? 'beta') as 'alpha' | 'beta';
      const entry = state.meta!.logMutation!.clueVersions[clueId];
      return [
        {
          visibility: 'gm_only',
          eventType: 'CLUE_HISTORY_MUTATED',
          payload: {
            clueId,
            version,
            summary: version === 'beta' ? entry.betaSummary : entry.alphaSummary,
            ...(version === 'beta' && entry.betaTitle ? { title: entry.betaTitle } : {}),
            reason: typeof command.payload.reason === 'string' ? command.payload.reason : '静默历史覆写'
          }
        }
      ];
    }

    case 'TOGGLE_SENSOR_ZONE': {
      return [
        {
          visibility: 'public',
          eventType: 'SENSOR_ZONE_UPDATED',
          payload: {
            ...(typeof command.payload.locationId === 'string' ? { locationId: command.payload.locationId } : {}),
            offline: Boolean(command.payload.offline),
            ...(typeof command.payload.global === 'boolean' ? { global: command.payload.global } : {}),
            crossSlice: true
          }
        }
      ];
    }

    case 'TRIGGER_ECHO_RESONANCE': {
      const actorId = String(command.payload.actorId ?? '');
      const pairId = String(command.payload.pairId ?? '');
      const actor = state.investigators[actorId];
      const cb = state.meta!.contradictionBoard!;
      const pair = cb.pairs.find((p) => p.id === pairId)!;
      const isFree = state.director?.deductionDifficulty === 'story_immersion' || cb.resonanceCost.stat === 'none';
      const rawStat = cb.resonanceCost.stat;
      const stat = isFree || rawStat === 'none' ? 'none' : rawStat;
      const maxDeduct = stat === 'luck' ? Math.max(0, actor.luck - 1) : stat === 'san' ? Math.max(0, actor.san - 1) : 0;
      const costAmount = isFree ? 0 : Math.min(cb.resonanceCost.amount, maxDeduct);
      return [
        {
          visibility: 'public',
          eventType: 'ECHO_RESONANCE_TRIGGERED',
          payload: {
            pairId,
            title: pair.title,
            resonanceHint: pair.resonanceHint,
            actorId,
            actorName: actor?.name ?? actorId,
            costStat: stat,
            costAmount
          }
        }
      ];
    }

    case 'RELAY_PARTNER_RADIO': {
      const ls = state.meta!.loopSlice!;
      const sp = ls.soloPartner!;
      const actorId = String(command.payload.actorId ?? '');
      const actor = state.investigators[actorId];
      const message = String(command.payload.message ?? '').trim();
      const requestItem =
        typeof command.payload.requestItem === 'string' ? command.payload.requestItem.trim() : '';
      const fromSliceId = resolveActiveLoopSliceId(state, command.seatId, actorId) ?? ls.defaultSliceId;
      const idx = ls.anchorVault.length + 1;
      const baseReplies = sp.relayReplies.length > 0
        ? sp.relayReplies
        : [`[${sp.partnerName} @ ${sp.sliceId}] 对讲机收到你们的情报，水密隔离门另一侧的时钟同样锁死在 23:59:60。`];
      const matchedReply = baseReplies.find((r) =>
        message.split(/[\s，。！？,.!?]+/).some((w) => w.length >= 2 && r.includes(w))
      );
      const chosenReply =
        matchedReply ?? baseReplies[(state.round + sp.relayedLog.length) % baseReplies.length];
      const reply = requestItem
        ? `${chosenReply} 已将「${requestItem}」装入${ls.anchorVaultName}发回你们所在轨道，请立即查收！`
        : chosenReply;

      const drafts: EventDraft[] = [
        {
          visibility: 'public',
          eventType: 'PARTNER_RADIO_RELAYED',
          payload: {
            actorId,
            actorName: actor?.name ?? actorId,
            partnerName: sp.partnerName,
            fromSliceId,
            targetSliceId: sp.sliceId,
            message,
            reply,
            ...(requestItem ? { deliveredItem: requestItem } : {}),
            round: state.round,
            crossSlice: true
          }
        }
      ];

      if (requestItem) {
        drafts.push({
          visibility: 'public',
          eventType: 'ANCHOR_ITEM_DEPOSITED',
          payload: {
            entryId: `anchor_partner_${state.round}_${idx}`,
            actorId: 'npc_solo_partner',
            actorName: sp.partnerName,
            itemName: requestItem,
            note: `来自 ${sp.sliceId} 跨轨搭档应急投递`,
            fromSliceId: sp.sliceId,
            targetSliceId: fromSliceId,
            round: state.round,
            crossSlice: true
          }
        });
      }
      return drafts;
    }

    default:
      return [];
  }
}

export function applyMetaEvent(
  state: WorldState,
  event: Pick<GameEvent, 'eventType' | 'payload'>
): WorldState {
  const next: WorldState = structuredClone(state);
  if (!next.meta) next.meta = {};

  switch (event.eventType) {
    case 'LOOP_SLICE_ASSIGNED': {
      if (!next.meta.loopSlice) return next;
      const sliceId = String(event.payload.sliceId ?? '');
      if (typeof event.payload.seatId === 'string' && event.payload.seatId) {
        next.meta.loopSlice.seatSlices[event.payload.seatId] = sliceId;
      }
      if (typeof event.payload.actorId === 'string' && event.payload.actorId) {
        next.meta.loopSlice.actorSlices[event.payload.actorId] = sliceId;
      }
      if (next.meta.loopSlice.soloPartner) {
        if (typeof event.payload.soloPartnerActive === 'boolean') {
          next.meta.loopSlice.soloPartner.active = event.payload.soloPartnerActive;
        } else {
          const occupied = new Set<string>([
            next.meta.loopSlice.defaultSliceId,
            ...Object.values(next.meta.loopSlice.seatSlices),
            ...Object.values(next.meta.loopSlice.actorSlices)
          ]);
          next.meta.loopSlice.soloPartner.active = !(
            occupied.has(next.meta.loopSlice.soloPartner.sliceId) && occupied.size >= 2
          );
        }
      }
      return next;
    }

    case 'ANCHOR_ITEM_DEPOSITED': {
      if (!next.meta.loopSlice) return next;
      const actorId = String(event.payload.actorId ?? '');
      const itemName = String(event.payload.itemName ?? '');
      if (actorId === 'npc_solo_partner' && next.meta.loopSlice.soloPartner && itemName) {
        const spIdx = next.meta.loopSlice.soloPartner.inventory.indexOf(itemName);
        if (spIdx >= 0) next.meta.loopSlice.soloPartner.inventory.splice(spIdx, 1);
      } else {
        const inv = next.investigators[actorId];
        if (inv && itemName) {
          const idx = inv.inventory.indexOf(itemName);
          if (idx >= 0) inv.inventory.splice(idx, 1);
        }
      }
      next.meta.loopSlice.anchorVault.push({
        id: String(event.payload.entryId ?? `anchor_${next.round}`),
        itemName,
        ...(event.payload.note ? { note: String(event.payload.note) } : {}),
        depositedByActorId: actorId,
        depositedByName: String(event.payload.actorName ?? actorId),
        fromSliceId: String(event.payload.fromSliceId ?? 'default'),
        targetSliceId: typeof event.payload.targetSliceId === 'string' ? event.payload.targetSliceId : null,
        depositedRound: Number(event.payload.round ?? next.round),
        claimedByActorId: null,
        claimedByName: null,
        claimedRound: null
      });
      return next;
    }

    case 'ANCHOR_ITEM_CLAIMED': {
      if (!next.meta.loopSlice) return next;
      const entryId = String(event.payload.entryId ?? '');
      const actorId = String(event.payload.actorId ?? '');
      const actorName = String(event.payload.actorName ?? actorId);
      const entry = next.meta.loopSlice.anchorVault.find((e) => e.id === entryId);
      if (entry) {
        entry.claimedByActorId = actorId;
        entry.claimedByName = actorName;
        entry.claimedRound = Number(event.payload.round ?? next.round);
        const inv = next.investigators[actorId];
        if (inv && entry.itemName && !inv.inventory.includes(entry.itemName)) {
          inv.inventory.push(entry.itemName);
        }
      }
      return next;
    }

    case 'NARRATIVE_FILTER_UPDATED': {
      if (!next.meta.narrativeFilter) return next;
      const stage = String(event.payload.stage ?? 'disguised');
      if (stage === 'disguised' || stage === 'glitching' || stage === 'exposed') {
        next.meta.narrativeFilter.stage = stage;
      }
      return next;
    }

    case 'TRUTH_BREACH_DETECTED': {
      if (next.meta.narrativeFilter) {
        const breachId = String(event.payload.breachId ?? '');
        if (breachId && !next.meta.narrativeFilter.triggeredBreachIds.includes(breachId)) {
          next.meta.narrativeFilter.triggeredBreachIds.push(breachId);
        }
      }
      return next;
    }

    case 'PUNCH_CARD_RECORDED': {
      if (!next.meta.logMutation) return next;
      const clueId = String(event.payload.clueId ?? '');
      if (clueId && !next.meta.logMutation.punchCards.some((p) => p.clueId === clueId)) {
        next.meta.logMutation.punchCards.push({
          id: String(event.payload.cardId ?? `punch_${clueId}`),
          clueId,
          title: String(event.payload.title ?? clueId),
          recordedSummary: String(event.payload.recordedSummary ?? ''),
          recordedHash: String(event.payload.recordedHash ?? ''),
          recordedRound: Number(event.payload.recordedRound ?? next.round),
          actorId: String(event.payload.actorId ?? ''),
          actorName: String(event.payload.actorName ?? ''),
          visibleSeatId: typeof event.payload.visibleSeatId === 'string' ? event.payload.visibleSeatId : null
        });
      }
      return next;
    }

    case 'CLUE_HISTORY_MUTATED': {
      if (!next.meta.logMutation) return next;
      const clueId = String(event.payload.clueId ?? '');
      const version = event.payload.version === 'alpha' ? 'alpha' : 'beta';
      const summary = String(event.payload.summary ?? '');
      const newTitle = typeof event.payload.title === 'string' ? event.payload.title : undefined;
      next.meta.logMutation.activeVersions[clueId] = version;
      for (const clue of next.discoveredClues) {
        if (clue.id === clueId) {
          clue.summary = summary;
          if (newTitle) clue.title = newTitle;
        }
      }
      return next;
    }

    case 'SENSOR_ZONE_UPDATED': {
      if (!next.meta.blindZone) return next;
      if (typeof event.payload.global === 'boolean') {
        next.meta.blindZone.globalSensorOffline = event.payload.global;
      }
      if (typeof event.payload.locationId === 'string' && event.payload.locationId) {
        next.meta.blindZone.sensorOfflineByLocation[event.payload.locationId] = Boolean(event.payload.offline);
      }
      return next;
    }

    case 'ECHO_RESONANCE_TRIGGERED': {
      if (next.meta.contradictionBoard) {
        const pairId = String(event.payload.pairId ?? '');
        if (pairId && !next.meta.contradictionBoard.revealedResonanceIds.includes(pairId)) {
          next.meta.contradictionBoard.revealedResonanceIds.push(pairId);
        }
      }
      const stat = String(event.payload.costStat ?? 'none');
      const costAmount = Number(event.payload.costAmount ?? 0);
      const actorId = String(event.payload.actorId ?? '');
      const inv = next.investigators[actorId];
      if (inv && costAmount > 0) {
        if (stat === 'luck') inv.luck = Math.max(1, inv.luck - costAmount);
        if (stat === 'san') inv.san = Math.max(1, inv.san - costAmount);
      }
      return next;
    }

    case 'PARTNER_RADIO_RELAYED': {
      if (!next.meta.loopSlice?.soloPartner) return next;
      next.meta.loopSlice.soloPartner.relayedLog = [
        ...next.meta.loopSlice.soloPartner.relayedLog,
        {
          round: Number(event.payload.round ?? next.round),
          fromSliceId: String(event.payload.fromSliceId ?? ''),
          message: String(event.payload.message ?? ''),
          reply: String(event.payload.reply ?? ''),
          ...(typeof event.payload.deliveredItem === 'string' && event.payload.deliveredItem
            ? { deliveredItem: event.payload.deliveredItem }
            : {})
        }
      ].slice(-20);
      return next;
    }

    default:
      return next;
  }
}

/**
 * Evaluates deterministic post-command meta-narrative triggers:
 * 1) Truth breach alerts on extreme/critical skill successes or matching revealed clues
 * 2) Silent alpha -> beta clue history mutations once configured clue/clock/stage preconditions are met
 */
export function evaluateAutoMetaTriggers(
  stateAfterPrimary: WorldState,
  eventsInTurn: EventDraft[]
): EventDraft[] {
  const extra: EventDraft[] = [];
  const nf = stateAfterPrimary.meta?.narrativeFilter;

  if (nf?.enabled && nf.truthBreaches.length > 0) {
    const triggered = new Set(nf.triggeredBreachIds);
    for (const ev of eventsInTurn) {
      if (
        ev.eventType === 'SKILL_CHECK_RESOLVED' &&
        ev.payload.success === true &&
        (ev.payload.tier === 'extreme' || ev.payload.tier === 'critical')
      ) {
        const skillName = String(ev.payload.skillName ?? '');
        for (const rule of nf.truthBreaches) {
          if (rule.triggerOnExtremeSkill === skillName && !triggered.has(rule.id)) {
            triggered.add(rule.id);
            extra.push({
              visibility: 'public',
              eventType: 'TRUTH_BREACH_DETECTED',
              payload: {
                breachId: rule.id,
                title: rule.title,
                message: rule.message,
                crossSlice: true
              }
            });
          }
        }
      } else if (ev.eventType === 'CLUE_REVEALED' && typeof ev.payload.clueId === 'string') {
        for (const rule of nf.truthBreaches) {
          if (rule.triggerOnClueId === ev.payload.clueId && !triggered.has(rule.id)) {
            triggered.add(rule.id);
            extra.push({
              visibility: 'public',
              eventType: 'TRUTH_BREACH_DETECTED',
              payload: {
                breachId: rule.id,
                title: rule.title,
                message: rule.message,
                crossSlice: true
              }
            });
          }
        }
      }
    }
  }

  const lm = stateAfterPrimary.meta?.logMutation;
  if (lm?.enabled) {
    const discoveredIds = new Set(stateAfterPrimary.discoveredClues.map((c) => c.id));
    for (const [clueId, entry] of Object.entries(lm.clueVersions)) {
      if (lm.activeVersions[clueId] !== 'alpha' || !discoveredIds.has(clueId) || !entry.triggerCondition) {
        continue;
      }
      const cond = entry.triggerCondition;
      let satisfied = false;
      if (cond.onClueId && discoveredIds.has(cond.onClueId)) satisfied = true;
      if (cond.onClockId) {
        const clk = stateAfterPrimary.clocks?.find((c) => c.id === cond.onClockId);
        if (clk && clk.current >= (cond.minClockValue ?? 1)) satisfied = true;
      }
      if (cond.onStage && nf?.stage === cond.onStage) satisfied = true;
      if (satisfied) {
        extra.push({
          visibility: 'gm_only',
          eventType: 'CLUE_HISTORY_MUTATED',
          payload: {
            clueId,
            version: 'beta',
            summary: entry.betaSummary,
            ...(entry.betaTitle ? { title: entry.betaTitle } : {}),
            reason: '因果条件触发静默覆写'
          }
        });
      }
    }
  }

  return extra;
}
