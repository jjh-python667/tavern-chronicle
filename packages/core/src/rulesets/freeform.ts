import {
  EstablishFactPayloadSchema,
  GmPublishNarrationPayloadSchema,
  RevealCluePayloadSchema,
  RollDicePayloadSchema,
  SpeakPayloadSchema,
  WhisperPayloadSchema
} from '../schemas.js';
import { assertValidDiceNotation, type DiceSource } from '../dice.js';
import type { Command, EventDraft, GameEvent, Seat, WorldState } from '../types.js';
import type { RulesetPack, ValidationResult } from './interface.js';

export const FreeformTavernRuleset: RulesetPack = {
  manifest: {
    packId: 'freeform-tavern',
    version: '1.0.0',
    name: '自由酒馆 (Freeform Tavern)',
    description: '高自由度沉浸叙事与角色扮演，无需强制掷骰，支持可选正史事实记录与自由骰子。',
    supportedActions: ['SPEAK', 'ESTABLISH_FACT', 'ROLL_DICE', 'REVEAL_CLUE', 'WHISPER', 'GM_PUBLISH_NARRATION']
  },

  createInitialState(seed?: Partial<WorldState>): WorldState {
    return {
      rulesetPackId: 'freeform-tavern',
      rulesetVersion: '1.0.0',
      round: seed?.round ?? 0,
      scene: seed?.scene ?? {
        location: '提灯者酒馆',
        time: '雨夜 21:30',
        tension: '微醺与低语'
      },
      investigators: seed?.investigators ?? {},
      discoveredClues: seed?.discoveredClues ?? [],
      secretNotes: seed?.secretNotes ?? [],
      facts: seed?.facts ?? []
    };
  },

  validate(_state: WorldState, command: Command, seat: Seat): ValidationResult {
    switch (command.actionType) {
      case 'SPEAK': {
        const res = SpeakPayloadSchema.safeParse(command.payload);
        return res.success ? { ok: true } : { ok: false, error: res.error.message };
      }
      case 'ESTABLISH_FACT': {
        const res = EstablishFactPayloadSchema.safeParse(command.payload);
        return res.success ? { ok: true } : { ok: false, error: res.error.message };
      }
      case 'ROLL_DICE': {
        const res = RollDicePayloadSchema.safeParse(command.payload);
        if (!res.success) return { ok: false, error: res.error.message };
        if (res.data.secret && seat.role !== 'gm') {
          return { ok: false, error: '仅 GM 席位可以投掷暗骰' };
        }
        try {
          assertValidDiceNotation(res.data.notation);
        } catch (err) {
          return { ok: false, error: err instanceof Error ? err.message : '无效骰子表达式' };
        }
        return { ok: true };
      }
      case 'REVEAL_CLUE': {
        if (seat.role !== 'gm') {
          return { ok: false, error: '仅 GM 席位可以披露线索' };
        }
        const res = RevealCluePayloadSchema.safeParse(command.payload);
        return res.success ? { ok: true } : { ok: false, error: res.error.message };
      }
      case 'WHISPER': {
        const res = WhisperPayloadSchema.safeParse(command.payload);
        return res.success ? { ok: true } : { ok: false, error: res.error.message };
      }
      case 'GM_PUBLISH_NARRATION': {
        if (seat.role !== 'gm') {
          return { ok: false, error: '仅 GM 席位可以发布主持人旁白' };
        }
        const res = GmPublishNarrationPayloadSchema.safeParse(command.payload);
        return res.success ? { ok: true } : { ok: false, error: res.error.message };
      }
      default:
        return { ok: false, error: `自由酒馆模式不支持动作类型: ${command.actionType}` };
    }
  },

  adjudicate(_state: WorldState, command: Command, rng: DiceSource): EventDraft[] {
    switch (command.actionType) {
      case 'SPEAK': {
        const p = SpeakPayloadSchema.parse(command.payload);
        return [
          {
            visibility: 'public',
            eventType: 'DIALOGUE_SPOKEN',
            payload: { actorId: p.actorId, actorName: p.actorName ?? p.actorId, text: p.text }
          }
        ];
      }
      case 'ESTABLISH_FACT': {
        const p = EstablishFactPayloadSchema.parse(command.payload);
        return [
          {
            visibility: 'public',
            eventType: 'FACT_ESTABLISHED',
            payload: { fact: p.fact }
          }
        ];
      }
      case 'ROLL_DICE': {
        const p = RollDicePayloadSchema.parse(command.payload);
        const rec = rng.roll(p.notation);
        return [
          {
            visibility: p.secret ? 'gm_only' : 'public',
            eventType: 'DICE_ROLLED',
            payload: {
              label: p.label ?? '自由投骰',
              notation: rec.notation,
              rolls: rec.rolls,
              total: rec.total,
              detail: rec.detail ?? ''
            }
          }
        ];
      }
      case 'REVEAL_CLUE': {
        const p = RevealCluePayloadSchema.parse(command.payload);
        const targetSeatId = p.targetSeatId ?? null;
        return [
          {
            visibility: targetSeatId ? 'seat_scoped' : 'public',
            visibleSeatId: targetSeatId,
            eventType: 'CLUE_REVEALED',
            payload: {
              clueId: p.clueId,
              title: p.title,
              summary: p.summary,
              unlockLoreIds: p.unlockLoreIds ?? [],
              targetSeatId
            }
          }
        ];
      }
      case 'WHISPER': {
        const p = WhisperPayloadSchema.parse(command.payload);
        return [
          {
            visibility: 'seat_scoped',
            visibleSeatId: p.targetSeatId,
            eventType: 'PRIVATE_MESSAGE_SENT',
            payload: {
              senderSeatId: p.senderSeatId,
              senderName: p.senderName,
              targetSeatId: p.targetSeatId,
              targetName: p.targetName ?? p.targetSeatId,
              text: p.text
            }
          }
        ];
      }
      case 'GM_PUBLISH_NARRATION': {
        const p = GmPublishNarrationPayloadSchema.parse(command.payload);
        const targetSeatId = p.targetSeatId ?? null;
        return [
          {
            visibility: targetSeatId ? 'seat_scoped' : 'public',
            visibleSeatId: targetSeatId,
            eventType: 'GM_NARRATION_PUBLISHED',
            payload: {
              text: p.text,
              targetSeatId,
              authorName: p.authorName ?? '酒馆主持人'
            }
          }
        ];
      }
      default:
        return [];
    }
  },

  reduce(state: WorldState, event: Pick<GameEvent, 'eventType' | 'payload'>): WorldState {
    const next: WorldState = structuredClone(state);
    switch (event.eventType) {
      case 'DIALOGUE_SPOKEN': {
        next.round += 1;
        return next;
      }
      case 'FACT_ESTABLISHED': {
        const fact = String(event.payload.fact ?? '').trim();
        if (fact && !next.facts.includes(fact)) {
          next.facts.push(fact);
        }
        return next;
      }
      case 'CLUE_REVEALED': {
        const clueId = String(event.payload.clueId ?? '');
        const title = String(event.payload.title ?? '');
        const summary = String(event.payload.summary ?? '');
        const targetSeatId =
          typeof event.payload.targetSeatId === 'string' && event.payload.targetSeatId
            ? event.payload.targetSeatId
            : null;
        if (clueId) {
          const existing = next.discoveredClues.find((c) => c.id === clueId);
          if (!existing) {
            next.discoveredClues.push({ id: clueId, title, summary, visibleSeatId: targetSeatId });
          } else if (existing.visibleSeatId && !targetSeatId) {
            existing.title = title;
            existing.summary = summary;
            existing.visibleSeatId = null;
          }
        }
        return next;
      }
      case 'GM_NARRATION_PUBLISHED': {
        if (!event.payload.targetSeatId) {
          next.round += 1;
        }
        return next;
      }
      default:
        return next;
    }
  }
};
