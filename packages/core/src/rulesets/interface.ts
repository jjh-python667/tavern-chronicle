import type { DiceSource } from '../dice.js';
import type { ActionType, Command, EventDraft, GameEvent, Seat, WorldState } from '../types.js';

export interface RulesetManifest {
  packId: string;
  version: string;
  name: string;
  description: string;
  supportedActions: ActionType[];
}

export type ValidationResult = { ok: true } | { ok: false; error: string };

export interface RulesetPack {
  manifest: RulesetManifest;
  createInitialState(seed?: Partial<WorldState>): WorldState;
  validate(state: WorldState, command: Command, seat: Seat): ValidationResult;
  /** Only phase permitted to consume RNG via DiceSource */
  adjudicate(state: WorldState, command: Command, rng: DiceSource): EventDraft[];
  /** 100% pure deterministic state reducer — NEVER calls RNG or clocks */
  reduce(state: WorldState, event: Pick<GameEvent, 'eventType' | 'payload'>): WorldState;
}
