import { projectDeductions, projectNpcForAudience } from './gameplay-depth.js';
import { projectMetaForAudience, resolveActiveLoopSliceId } from './meta-narrative.js';
import type { RulesetPack } from './rulesets/interface.js';
import type { AudienceScope, GameEvent, LoreEntry, MapDoor, MapWall, TacticalMapState, WorldState } from './types.js';

/**
 * Deterministically reconstructs WorldState from a snapshot + ordered suffix events.
 * Zero RNG or wall-clock calls occur during replay.
 */
export function replayState(
  ruleset: RulesetPack,
  baseSnapshotState: WorldState,
  suffixEvents: Array<Pick<GameEvent, 'eventType' | 'payload'>>
): WorldState {
  let state = structuredClone(baseSnapshotState);
  for (const ev of suffixEvents) {
    state = ruleset.reduce(state, ev);
  }
  return state;
}

/**
 * Enforces Invariant I-4 (Audience Projection) BEFORE retrieval or narration.
 */
export function filterEventsByAudience(
  events: GameEvent[],
  audience: AudienceScope,
  seatId?: string
): { visible: GameEvent[]; excludedCount: number } {
  if (audience === 'gm') {
    return { visible: events, excludedCount: 0 };
  }
  const visible: GameEvent[] = [];
  let excludedCount = 0;
  for (const ev of events) {
    if (ev.visibility === 'public') {
      visible.push(ev);
    } else if (
      audience === 'player' &&
      ev.visibility === 'seat_scoped' &&
      seatId &&
      (ev.visibleSeatId === seatId || (ev.eventType === 'PRIVATE_MESSAGE_SENT' && ev.payload.senderSeatId === seatId))
    ) {
      visible.push(ev);
    } else {
      excludedCount += 1;
    }
  }
  return { visible, excludedCount };
}

/**
 * Filters WorldInfo/Lorebook entries strictly by audience and revealed clues in the current revision ancestry.
 */
export function filterLoreByAudience(
  loreEntries: LoreEntry[],
  visibleEvents: GameEvent[],
  audience: AudienceScope
): { visibleLore: LoreEntry[]; excludedSecretCount: number } {
  const enabled = loreEntries.filter((e) => e.enabled);
  if (audience === 'gm') {
    return { visibleLore: enabled, excludedSecretCount: 0 };
  }

  const revealedClueIds = new Set<string>();
  for (const ev of visibleEvents) {
    if (ev.eventType === 'CLUE_REVEALED' && typeof ev.payload.clueId === 'string') {
      revealedClueIds.add(ev.payload.clueId);
    }
    if (ev.eventType === 'DEDUCTION_SOLVED' && typeof ev.payload.unlockClueId === 'string' && ev.payload.unlockClueId) {
      revealedClueIds.add(ev.payload.unlockClueId);
    }
  }

  const visibleLore: LoreEntry[] = [];
  let excludedSecretCount = 0;
  for (const entry of enabled) {
    if (entry.visibility === 'public') {
      visibleLore.push(entry);
    } else if (entry.unlockClueId && revealedClueIds.has(entry.unlockClueId)) {
      visibleLore.push(entry);
    } else {
      excludedSecretCount += 1;
    }
  }
  return { visibleLore, excludedSecretCount };
}

/**
 * Filters timeline events by loopSlice when twin-track asynchronous slicing is active.
 * Anchor vault transfers, truth breach system notices, and explicit crossSlice entries pass through.
 */
export function filterEventsByLoopSlice(
  events: GameEvent[],
  activeLoopSliceId?: string
): { visible: GameEvent[]; excludedCount: number; foreignRevisions: Set<string> } {
  // A public notice in the same revision does not make its local narration public.
  const foreignRevisions = new Set<string>();
  if (!activeLoopSliceId) {
    return { visible: events, excludedCount: 0, foreignRevisions };
  }
  const visible: GameEvent[] = [];
  let excludedCount = 0;
  for (const ev of events) {
    if (ev.payload?.crossSlice === true) {
      visible.push(ev);
      continue;
    }
    const evSlice =
      typeof ev.payload?._loopSliceId === 'string' && ev.payload._loopSliceId
        ? ev.payload._loopSliceId
        : typeof ev.payload?.loopSliceId === 'string'
          ? ev.payload.loopSliceId
          : '';
    if (!evSlice || evSlice === activeLoopSliceId) {
      visible.push(ev);
    } else {
      foreignRevisions.add(ev.revisionId);
      excludedCount += 1;
    }
  }
  return { visible, excludedCount, foreignRevisions };
}

function projectTacticalMapForAudience(tacticalMap: TacticalMapState): TacticalMapState {
  if (tacticalMap.lights) {
    tacticalMap = { ...tacticalMap, lights: tacticalMap.lights.filter(l => !l.secret) };
  }
  const tokens = tacticalMap.tokens.filter((t) => !t.hidden);
  if (!tacticalMap.doors?.length) {
    return { ...tacticalMap, tokens };
  }
  const existingWallIds = new Set((tacticalMap.walls ?? []).map((w) => w.id));
  const visibleDoors: MapDoor[] = [];
  const secretWallOccluders: MapWall[] = [];
  let seq = 0;
  for (const door of tacticalMap.doors) {
    if (door.secret && !door.open) {
      while (existingWallIds.has(`sec_wall_${seq}`)) seq += 1;
      const wallId = `sec_wall_${seq}`;
      existingWallIds.add(wallId);
      secretWallOccluders.push({
        id: wallId,
        points: [
          { x: door.x1, y: door.y1 },
          { x: door.x2, y: door.y2 }
        ]
      });
      seq += 1;
    } else {
      visibleDoors.push(door);
    }
  }
  return {
    ...tacticalMap,
    tokens,
    doors: visibleDoors,
    walls: secretWallOccluders.length
      ? [...(tacticalMap.walls ?? []), ...secretWallOccluders]
      : tacticalMap.walls
  };
}

/**
 * Strips GM-only world state (secretNotes) for player or public_narrator views.
 */
export function projectWorldStateForAudience(
  state: WorldState,
  audience: AudienceScope,
  seatId?: string,
  sliceId = resolveActiveLoopSliceId(state, seatId)
): WorldState {
  if (audience === 'gm') {
    return state;
  }
  const { director: _director, ...base } = state;
  const visibleClues = base.discoveredClues.filter(
    (c) => (!sliceId || !c.loopSliceId || c.loopSliceId === sliceId) &&
      (!c.visibleSeatId || (audience === 'player' && Boolean(seatId) && c.visibleSeatId === seatId))
  );
  const visibleClueIds = new Set(visibleClues.map((c) => c.id));
  const projectedMeta = projectMetaForAudience(
    base.meta,
    visibleClueIds,
    false,
    state.director?.deductionDifficulty
  );
  const solvedDeductionIds = sliceId ? base.solvedDeductionIds?.filter(id =>
    state.deductions?.find(d => d.id === id)?.requiredClueIds.every(cid => visibleClueIds.has(cid))
  ) : base.solvedDeductionIds;
  return {
    ...base,
    solvedDeductionIds,
    ...(sliceId ? { rollingSummary: '' } : {}),
    ...(base.tacticalMap ? { tacticalMap: projectTacticalMapForAudience(base.tacticalMap) } : {}),
    secretNotes: [],
    discoveredClues: visibleClues,
    handouts: base.handouts
      ? base.handouts.filter(
          (h) => !h.visibleSeatId || (audience === 'player' && Boolean(seatId) && h.visibleSeatId === seatId)
        )
      : undefined,
    ...(base.clocks
      ? {
          clocks: base.clocks
            .filter((clock) => clock.visibility === 'public')
            .map(({ onCompleteNote: _onCompleteNote, ...clock }) => clock)
        }
      : {}),
    ...(base.npcTracks
      ? {
          npcTracks: base.npcTracks.map((npc) => projectNpcForAudience(npc, false))
        }
      : {}),
    ...(base.deductions ? { deductions: projectDeductions({ ...state, solvedDeductionIds }, false) } : {}),
    ...(projectedMeta !== undefined ? { meta: projectedMeta } : {}),
    ...(base.recentDestinyIds ? { recentDestinyIds: [] } : {}),
    ...(base.moduleDestinyEvents ? { moduleDestinyEvents: [] } : {}),
    ...(base.openDestiny ? { openDestiny: projectOpenDestiny(base.openDestiny, false) } : {})
  };
}

function projectOpenDestiny(open: WorldState['openDestiny'], isGm: boolean): WorldState['openDestiny'] {
  if (!open) return open ?? null;
  if (isGm || !open.hidden || open.revealed) return open;
  return {
    cardId: '',
    title: '',
    subtitle: '',
    description: '',
    effectHint: '',
    kind: 'twist',
    hidden: true,
    revealed: false,
    intervened: open.intervened,
    atmosphereLine: open.atmosphereLine,
    effectsApplied: false,
    momentumDelta: 0,
    luckDelta: 0,
    hpDelta: 0,
    bondDelta: 0,
    actorId: null,
    spawnEnemyTemplateId: null
  };
}
