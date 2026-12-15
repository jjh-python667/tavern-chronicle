import { MAP_ACTIONS } from '../schemas.js';
import { adjudicateMap, applyMapEvent, isMapAction, isMapEvent, validateMap } from '../tactical-map.js';
import { SCENARIO_ACTIONS, adjudicateScenario, applyScenarioEvent, isScenarioAction, isScenarioEvent, validateScenario } from '../scenario-state.js';
import { GAMEPLAY_ACTIONS, adjudicateGameplay, applyGameplayEvent, depthSeed, isGameplayAction, isGameplayEvent, validateGameplay } from '../gameplay-depth.js';
import { DIRECTOR_ACTIONS, adjudicateDirectorAction, applyDirectorEvent, isDirectorAction, isDirectorEvent, validateDirectorAction } from '../director.js';
import { META_ACTIONS, adjudicateMetaAction, applyMetaEvent, isMetaAction, isMetaEvent, validateMetaAction } from '../meta-narrative.js';
import { installRollFeel } from '../roll-feel.js';
import {
  ChangeScenePayloadSchema,
  EstablishFactPayloadSchema,
  GmPublishNarrationPayloadSchema,
  RequestCheckPayloadSchema,
  RevealCluePayloadSchema,
  RollDicePayloadSchema,
  ShareHandoutPayloadSchema,
  SpeakPayloadSchema,
  UpdateSummaryPayloadSchema,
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
    supportedActions: [
      ...MAP_ACTIONS,
      ...SCENARIO_ACTIONS,
      ...GAMEPLAY_ACTIONS,
      ...DIRECTOR_ACTIONS,
      ...META_ACTIONS,
      'SPEAK',
      'ESTABLISH_FACT',
      'ROLL_DICE',
      'REVEAL_CLUE',
      'WHISPER',
      'GM_PUBLISH_NARRATION',
      'REQUEST_CHECK',
      'SHARE_HANDOUT',
      'CHANGE_SCENE',
      'UPDATE_SUMMARY'
    ]
  },

  createInitialState(seed?: Partial<WorldState>): WorldState {
    return {
      rulesetPackId: 'freeform-tavern',
      rulesetVersion: '1.0.0',
      round: seed?.round ?? 0,
      ...(seed?.tacticalMap !== undefined ? { tacticalMap: seed.tacticalMap } : {}),
      ...(seed?.clocks !== undefined ? { clocks: structuredClone(seed.clocks) } : {}),
      ...(seed?.npcTracks !== undefined ? { npcTracks: structuredClone(seed.npcTracks) } : {}),
      ...(seed?.moduleDestinyEvents !== undefined ? { moduleDestinyEvents: structuredClone(seed.moduleDestinyEvents) } : {}),
      ...depthSeed(seed),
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

  validate(state: WorldState, command: Command, seat: Seat): ValidationResult {
    if (isMapAction(command.actionType)) return validateMap(state, command, seat);
    if (isScenarioAction(command.actionType)) return validateScenario(state, command, seat);
    if (isGameplayAction(command.actionType)) return validateGameplay(state, command, seat);
    if (isDirectorAction(command.actionType)) return validateDirectorAction(state, command, seat);
    if (isMetaAction(command.actionType)) return validateMetaAction(state, command, seat);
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
      case 'REQUEST_CHECK': {
        if (seat.role !== 'gm') return { ok: false, error: '仅 GM 可点名要求检定' };
        const res = RequestCheckPayloadSchema.safeParse(command.payload);
        return res.success ? { ok: true } : { ok: false, error: res.error.message };
      }
      case 'SHARE_HANDOUT': {
        if (seat.role !== 'gm') return { ok: false, error: '仅 GM 可分发物证' };
        const res = ShareHandoutPayloadSchema.safeParse(command.payload);
        return res.success ? { ok: true } : { ok: false, error: res.error.message };
      }
      case 'CHANGE_SCENE': {
        if (seat.role !== 'gm') return { ok: false, error: '仅 GM 可切换场景' };
        const res = ChangeScenePayloadSchema.safeParse(command.payload);
        return res.success ? { ok: true } : { ok: false, error: res.error.message };
      }
      case 'UPDATE_SUMMARY': {
        if (seat.role !== 'gm') return { ok: false, error: '仅 GM 可更新剧情纪要' };
        const res = UpdateSummaryPayloadSchema.safeParse(command.payload);
        return res.success ? { ok: true } : { ok: false, error: res.error.message };
      }
      default:
        return { ok: false, error: `自由酒馆模式不支持动作类型: ${command.actionType}` };
    }
  },

  adjudicate(state: WorldState, command: Command, rng: DiceSource): EventDraft[] {
    if (isMapAction(command.actionType)) return adjudicateMap(command.actionType, command.payload);
    if (isScenarioAction(command.actionType)) return adjudicateScenario(state, command, rng);
    if (isGameplayAction(command.actionType)) return adjudicateGameplay(state, command, rng);
    if (isDirectorAction(command.actionType)) return adjudicateDirectorAction(state, command);
    if (isMetaAction(command.actionType)) return adjudicateMetaAction(state, command);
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
              targetSeatId,
              ...(p.loopSliceId ? { loopSliceId: p.loopSliceId } : {}),
              ...(p.failForward ? { failForward: true } : {})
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
      case 'REQUEST_CHECK': {
        const p = RequestCheckPayloadSchema.parse(command.payload);
        return [{ visibility: 'public', eventType: 'CHECK_REQUESTED', payload: p }];
      }
      case 'SHARE_HANDOUT': {
        const p = ShareHandoutPayloadSchema.parse(command.payload);
        const targetSeatId = p.targetSeatId ?? null;
        return [
          {
            visibility: targetSeatId ? 'seat_scoped' : 'public',
            visibleSeatId: targetSeatId,
            eventType: 'HANDOUT_SHARED',
            payload: { ...p, targetSeatId }
          }
        ];
      }
      case 'CHANGE_SCENE': {
        const p = ChangeScenePayloadSchema.parse(command.payload);
        return [{ visibility: 'public', eventType: 'SCENE_CHANGED', payload: p }];
      }
      case 'UPDATE_SUMMARY': {
        const p = UpdateSummaryPayloadSchema.parse(command.payload);
        return [{ visibility: 'public', eventType: 'SUMMARY_UPDATED', payload: p }];
      }
      default:
        return [];
    }
  },

  reduce(state: WorldState, event: Pick<GameEvent, 'eventType' | 'payload'>): WorldState {
    if (isMapEvent(event.eventType)) return applyMapEvent(state, event);
    if (isScenarioEvent(event.eventType)) return applyScenarioEvent(state, event);
    if (isGameplayEvent(event.eventType)) return applyGameplayEvent(state, event);
    if (isDirectorEvent(event.eventType)) return applyDirectorEvent(state, event);
    if (isMetaEvent(event.eventType)) return applyMetaEvent(state, event);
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
            next.discoveredClues.push({
              id: clueId,
              ...(typeof event.payload.handoutTemplate === 'string' ? { handoutTemplate: event.payload.handoutTemplate } : {}),
              title,
              summary,
              visibleSeatId: targetSeatId,
              ...(typeof event.payload._loopSliceId === 'string'
                ? { loopSliceId: event.payload._loopSliceId }
                : typeof event.payload.loopSliceId === 'string' && event.payload.loopSliceId
                ? { loopSliceId: event.payload.loopSliceId }
                : {})
            });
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
      case 'HANDOUT_SHARED': {
        const id = String(event.payload.handoutId ?? '');
        if (!id) return next;
        const list = (next.handouts = next.handouts ?? []);
        const rec = {
          id,
          title: String(event.payload.title ?? ''),
          caption: String(event.payload.caption ?? ''),
          imageDataUrl: typeof event.payload.imageDataUrl === 'string' ? event.payload.imageDataUrl : null,
          visibleSeatId:
            typeof event.payload.targetSeatId === 'string' && event.payload.targetSeatId
              ? event.payload.targetSeatId
              : null
        };
        const idx = list.findIndex((h) => h.id === id);
        if (idx === -1) list.push(rec);
        else list[idx] = rec;
        return next;
      }
      case 'SCENE_CHANGED': {
        next.scene = {
          location: String(event.payload.location ?? next.scene.location),
          time: String(event.payload.time ?? next.scene.time),
          tension: String(event.payload.tension ?? next.scene.tension)
        };
        return next;
      }
      case 'SUMMARY_UPDATED': {
        next.rollingSummary = String(event.payload.summary ?? '');
        return next;
      }
      default:
        return next;
    }
  }
};
installRollFeel(FreeformTavernRuleset);
