import { projectDeductions, projectNpcForAudience } from './gameplay-depth.js';
import type { RulesetPack } from './rulesets/interface.js';
import type { AudienceScope, GameEvent, LoreEntry, WorldState } from './types.js';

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
 * Strips GM-only world state (secretNotes) for player or public_narrator views.
 */
export function projectWorldStateForAudience(
  state: WorldState,
  audience: AudienceScope,
  seatId?: string
): WorldState {
  if (audience === 'gm') {
    return state;
  }
  return {
    ...state,
    ...(state.tacticalMap ? { tacticalMap: {
      ...state.tacticalMap,
      tokens: state.tacticalMap.tokens.filter(t => !t.hidden)
    } } : {}),
    secretNotes: [],
    discoveredClues: state.discoveredClues.filter(
      (c) => !c.visibleSeatId || (audience === 'player' && Boolean(seatId) && c.visibleSeatId === seatId)
    ),
    handouts: state.handouts
      ? state.handouts.filter(
          (h) => !h.visibleSeatId || (audience === 'player' && Boolean(seatId) && h.visibleSeatId === seatId)
        )
      : undefined,
    ...(state.clocks
      ? {
          clocks: state.clocks
            .filter((clock) => clock.visibility === 'public')
            .map(({ onCompleteNote: _onCompleteNote, ...clock }) => clock)
        }
      : {}),
    ...(state.npcTracks
      ? {
          npcTracks: state.npcTracks.map((npc) => projectNpcForAudience(npc, false))
        }
      : {}),
    ...(state.deductions ? { deductions: projectDeductions(state, false) } : {}),
    ...(state.recentDestinyIds ? { recentDestinyIds: [] } : {}),
    ...(state.moduleDestinyEvents ? { moduleDestinyEvents: [] } : {}),
    ...(state.openDestiny ? { openDestiny: projectOpenDestiny(state.openDestiny, false) } : {})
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
