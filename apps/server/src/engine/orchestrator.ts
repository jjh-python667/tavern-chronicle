import { randomUUID } from 'node:crypto';
import {
  LiveDiceSource,
  assembleContext,
  filterEventsByAudience,
  parseSlashCommand,
  projectWorldStateForAudience
} from '@tavern/core';
import type {
  ActionType,
  AudienceScope,
  Branch,
  Command,
  ContextTelemetry,
  DiceSource,
  DiscoveredClue,
  HandoutRecord,
  LoreEntry,
  Narration,
  Revision
} from '@tavern/core';
import { ForbiddenError, NotFoundError, Repository, RevisionConflictError, ValidationFailedError } from '../db/repository.js';
import type { IntentProposal, LlmAdapter } from '../llm/adapter.js';
import { stripThinkTags } from '../llm/adapter.js';
import { resolveAdapters } from '../llm/factory.js';
import type { RealtimeHub } from '../realtime/hub.js';

export interface SsePacket {
  event: 'adjudicated' | 'narration_delta' | 'done' | 'error';
  data: unknown;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export class TurnOrchestrator {
  private readonly lastTelemetryByCampaign = new Map<string, ContextTelemetry>();
  private readonly pendingInitialNarrations = new Map<string, Promise<Narration>>();

  constructor(
    private readonly repo: Repository,
    private readonly rng: DiceSource = new LiveDiceSource(),
    private readonly adapterOverride?: { narrator: LlmAdapter; gmIntent: LlmAdapter },
    private readonly hub?: RealtimeHub
  ) {}

  getLastTelemetry(campaignId: string): ContextTelemetry | null {
    return this.lastTelemetryByCampaign.get(campaignId) ?? null;
  }

  private buildNarrationMap(branchId: string, ancestry: Revision[]): Record<string, Narration | undefined> {
    const choices = this.repo.getBranchNarrationChoices(branchId);
    const map: Record<string, Narration | undefined> = {};
    for (const rev of ancestry) {
      const list = this.repo.getNarrationsForRevision(rev.id);
      if (list.length === 0) continue;
      const chosenId = choices[rev.id];
      const active = list.find((n) => n.id === chosenId) ?? list.find((n) => n.swipeIndex === 0) ?? list[0];
      map[rev.id] = { ...active, isActive: true };
    }
    return map;
  }

  private sanitizeAiGmProposal(params: {
    proposal: IntentProposal;
    defaultActorId: string;
    playerName: string;
    availableSkills: string[];
    rawPlayerText: string;
    loreEntries: LoreEntry[];
    playerSeatId: string;
    gmSeatId: string;
  }): { actionType: ActionType; payload: Record<string, unknown>; seatId: string } {
    const { proposal, defaultActorId, playerName, availableSkills, rawPlayerText, loreEntries, playerSeatId, gmSeatId } = params;
    const p = proposal.payload;

    switch (proposal.actionType) {
      case 'ATTEMPT_CHECK': {
        const reqSkill = String(p.skillName ?? '');
        const skillName =
          reqSkill === '幸运' || availableSkills.includes(reqSkill)
            ? reqSkill
            : availableSkills[0] ?? '侦查';
        const diff = p.difficulty === 'hard' || p.difficulty === 'extreme' ? p.difficulty : 'regular';
        return {
          actionType: 'ATTEMPT_CHECK',
          seatId: playerSeatId,
          payload: {
            actorId: defaultActorId,
            skillName,
            difficulty: diff,
            bonusDice: typeof p.bonusDice === 'number' ? Math.max(0, Math.min(2, Math.trunc(p.bonusDice))) : 0,
            penaltyDice: typeof p.penaltyDice === 'number' ? Math.max(0, Math.min(2, Math.trunc(p.penaltyDice))) : 0,
            pushed: Boolean(p.pushed),
            reason: rawPlayerText
          }
        };
      }
      case 'SAN_CHECK':
        return {
          actionType: 'SAN_CHECK',
          seatId: playerSeatId,
          payload: {
            actorId: defaultActorId,
            successLoss: typeof p.successLoss === 'string' && p.successLoss.trim() ? p.successLoss.trim() : '0',
            failureLoss: typeof p.failureLoss === 'string' && p.failureLoss.trim() ? p.failureLoss.trim() : '1d6',
            reason: rawPlayerText
          }
        };
      case 'REVEAL_CLUE': {
        const clueId = typeof p.clueId === 'string' ? p.clueId : '';
        const matched = loreEntries.find((l) => l.unlockClueId && l.unlockClueId === clueId);
        if (matched) {
          const cleanTitle = matched.title.replace(/^【GM秘密】/, '');
          return {
            actionType: 'REVEAL_CLUE',
            seatId: gmSeatId,
            payload: {
              clueId,
              title: cleanTitle,
              summary: `调查取得突破，解锁了「${cleanTitle}」。`
            }
          };
        }
        return {
          actionType: 'SPEAK',
          seatId: playerSeatId,
          payload: { actorId: defaultActorId, actorName: playerName, text: rawPlayerText }
        };
      }
      default:
        return {
          actionType: 'SPEAK',
          seatId: playerSeatId,
          payload: { actorId: defaultActorId, actorName: playerName, text: rawPlayerText }
        };
    }
  }

  async executeTurn(
    params: {
      campaignId: string;
      branchId: string;
      expectedRevisionId: string;
      commandId?: string;
      input?: string;
      callerSeatId?: string;
      isGmAuthorized?: boolean;
      signal?: AbortSignal;
      directCommand?: {
        actionType: ActionType;
        payload: Record<string, unknown>;
        seatRole?: 'player' | 'gm';
      };
    },
    emit: (pkt: SsePacket) => void
  ): Promise<void> {
    const campaign = this.repo.getCampaign(params.campaignId);
    if (!campaign) throw new NotFoundError(`找不到战役: ${params.campaignId}`);

    const branch = this.repo.getBranch(params.branchId);
    if (!branch || branch.campaignId !== campaign.id) {
      throw new NotFoundError(`找不到分支: ${params.branchId}`);
    }

    const seats = this.repo.getSeats(campaign.id);
    const defaultPlayerSeat = seats.find((s) => s.role === 'player') ?? seats[0];
    const actingSeat =
      (params.callerSeatId ? seats.find((s) => s.id === params.callerSeatId) : undefined) ?? defaultPlayerSeat;
    const gmSeat = seats.find((s) => s.role === 'gm') ?? seats[0];
    const callerIsPlayerSeat = Boolean(params.callerSeatId) && !params.isGmAuthorized;

    if (callerIsPlayerSeat && branch.id !== campaign.activeBranchId) {
      throw new ForbiddenError('玩家席位只能在当前活跃时间线分支提交行动');
    }

    const settings = this.repo.getSettings();
    const adapters = this.adapterOverride ?? resolveAdapters(settings);
    const characterCard = this.repo.getCharacter(campaign.characterId);
    const loreEntries = this.repo.getLoreEntries(campaign.id);

    const { ancestry, state, allEvents } = this.repo.reconstructStateAtRevision(campaign, branch.headRevisionId);
    const defaultActorId = actingSeat.actorId ?? Object.keys(state.investigators)[0] ?? actingSeat.id;
    const actingActorName = actingSeat.claimedBy || actingSeat.name;
    const totalCampaignRevs = this.repo.getAllCampaignRevisionsCount(campaign.id);
    const excludedCrossBranchCount = Math.max(0, totalCampaignRevs - ancestry.length);

    let actionType: ActionType;
    let payload: Record<string, unknown>;
    let seatId = actingSeat.id;
    let usedPath: 'ai_gm_two_phase' | 'fast_direct' = 'fast_direct';

    const existingCommandRec = params.commandId ? this.repo.getCommandRecord(params.commandId) : null;
    if (existingCommandRec) {
      if (
        existingCommandRec.campaignId !== campaign.id ||
        existingCommandRec.branchId !== branch.id ||
        existingCommandRec.expectedRevisionId !== params.expectedRevisionId
      ) {
        throw new RevisionConflictError(`commandId ${params.commandId} 与已提交命令上下文不一致`);
      }
      if (
        callerIsPlayerSeat &&
        existingCommandRec.seatId !== actingSeat.id &&
        (existingCommandRec.seatId !== gmSeat.id ||
          ['ADD_INVESTIGATOR', 'GM_SECRET_NOTE', 'REVEAL_CLUE', 'GM_PUBLISH_NARRATION', 'WHISPER'].includes(
            existingCommandRec.actionType
          ))
      ) {
        throw new ForbiddenError('无权访问其他席位的命令记录');
      }
      actionType = existingCommandRec.actionType as ActionType;
      payload = {};
      seatId = existingCommandRec.seatId;
    } else if (params.directCommand) {
      actionType = params.directCommand.actionType;
      payload = { ...params.directCommand.payload };
      if (params.directCommand.seatRole === 'gm') {
        if (callerIsPlayerSeat) {
          throw new ForbiddenError('玩家席位无权以 GM 身份提交命令');
        }
        seatId = gmSeat.id;
      }
      if (callerIsPlayerSeat) {
        if (
          [
            'ADD_INVESTIGATOR',
            'GM_SECRET_NOTE',
            'REVEAL_CLUE',
            'GM_PUBLISH_NARRATION',
            'REQUEST_CHECK',
            'SHARE_HANDOUT',
            'CHANGE_SCENE',
            'SET_INITIATIVE',
            'UPDATE_SUMMARY'
          ].includes(actionType)
        ) {
          throw new ForbiddenError(`玩家席位无权直接执行 ${actionType}`);
        }
        if (actionType === 'ROLL_DICE' && Boolean(payload.secret)) {
          throw new ForbiddenError('仅 GM 可投暗骰');
        }
      }
      if (
        [
          'SPEAK',
          'ATTEMPT_CHECK',
          'SAN_CHECK',
          'ADJUST_STAT',
          'ADD_ITEM',
          'REMOVE_ITEM',
          'UPDATE_INVESTIGATOR',
          'BURN_LUCK'
        ].includes(actionType)
      ) {
        if (callerIsPlayerSeat || !payload.actorId) {
          payload.actorId = defaultActorId;
        }
        if (callerIsPlayerSeat || !payload.actorName) {
          payload.actorName = actingActorName;
        }
      }
      if (actionType === 'SHARE_HANDOUT') {
        const img = payload.imageDataUrl;
        if (typeof img === 'string' && img.length > 0) {
          if (!img.startsWith('data:image/') || img.length > 3_500_000) {
            throw new ValidationFailedError('仅支持 3.5MB 以内的图片 Data URL 线索物证');
          }
        }
      }
      if (actionType === 'WHISPER') {
        const targetSeat = seats.find((s) => s.id === String(payload.targetSeatId ?? ''));
        if (!targetSeat) {
          throw new ValidationFailedError('无效的私聊目标席位');
        }
        payload.senderSeatId = seatId;
        payload.senderName = seatId === gmSeat.id ? '守密人 (KP)' : actingActorName;
        payload.targetName = targetSeat.name;
      }
    } else {
      const rawText = (params.input ?? '').trim();
      if (!rawText) throw new ValidationFailedError('行动内容不能为空');
      const parsed = parseSlashCommand(rawText, defaultActorId);

      if (parsed.kind === 'invalid') {
        throw new ValidationFailedError(parsed.error);
      } else if (parsed.kind === 'direct') {
        actionType = parsed.actionType;
        payload = parsed.payload;
        if (callerIsPlayerSeat && actionType === 'ROLL_DICE' && Boolean(payload.secret)) {
          throw new ForbiddenError('仅 GM 可投暗骰');
        }
      } else if (campaign.mode === 'tavern' || campaign.mode === 'human_gm') {
        actionType = 'SPEAK';
        payload = { actorId: defaultActorId, actorName: actingActorName, text: parsed.text };
      } else {
        // Path A: Natural language AI-GM Two-Phase Intent Proposal (GM audience)
        usedPath = 'ai_gm_two_phase';
        const narMap = this.buildNarrationMap(branch.id, ancestry);
        const gmCtx = assembleContext({
          campaign,
          projectedState: state,
          revisionChain: ancestry,
          allAncestryEvents: allEvents,
          activeNarrationsByRevision: narMap,
          loreEntries,
          characterCard,
          audience: 'gm',
          purpose: 'intent',
          tokenLimit: settings.contextWindowTokens,
          maxOutputTokens: settings.maxOutputTokens,
          latestUserInput: parsed.text,
          userPersonaName: settings.userPersonaName,
          userPersonaDesc: settings.userPersonaDesc,
          excludedCrossBranchCount
        });

        const inv = state.investigators[defaultActorId];
        const availableSkills = inv ? Object.keys(inv.skills) : ['侦查'];
        const discoveredSet = new Set(state.discoveredClues.map((c) => c.id));
        const lockedClueMap = new Map<string, string>();
        for (const l of loreEntries) {
          if (l.visibility === 'gm_secret' && l.unlockClueId && !discoveredSet.has(l.unlockClueId)) {
            if (!lockedClueMap.has(l.unlockClueId)) {
              lockedClueMap.set(l.unlockClueId, l.title.replace(/^【GM秘密】/, '').trim() || l.unlockClueId);
            }
          }
        }
        const lockedClues = Array.from(lockedClueMap.entries()).map(([clueId, title]) => ({ clueId, title }));

        let proposal: IntentProposal;
        try {
          proposal = await adapters.gmIntent.proposeIntent({
            messages: gmCtx.messages,
            actorId: defaultActorId,
            availableSkills,
            lockedClues,
            userInput: parsed.text,
            temperature: settings.temperature,
            maxTokens: settings.maxOutputTokens
          });
        } catch (err) {
          if (params.signal?.aborted) throw err;
          proposal = {
            actionType: 'SPEAK',
            payload: { actorId: defaultActorId, text: parsed.text }
          };
        }

        const sanitized = this.sanitizeAiGmProposal({
          proposal,
          defaultActorId,
          playerName: actingActorName,
          availableSkills,
          rawPlayerText: parsed.text,
          loreEntries,
          playerSeatId: actingSeat.id,
          gmSeatId: gmSeat.id
        });
        actionType = sanitized.actionType;
        payload = sanitized.payload;
        seatId = sanitized.seatId;
      }
    }

    const commandId = params.commandId || `cmd_${randomUUID().slice(0, 12)}`;
    const cmd: Command = {
      commandId,
      campaignId: campaign.id,
      branchId: branch.id,
      expectedRevisionId: params.expectedRevisionId,
      seatId,
      actionType,
      payload
    };

    // Short atomic SQLite transaction (never holds DB lock across LLM streaming!)
    const commitRes = this.repo.commitCommandAtomic(cmd, this.rng);
    const { visible: publicCommittedEvents } = filterEventsByAudience(
      commitRes.events,
      'player',
      actingSeat.id
    );
    const safePlayerState = projectWorldStateForAudience(commitRes.state, 'player', actingSeat.id);

    emit({
      event: 'adjudicated',
      data: {
        idempotentHit: commitRes.idempotentHit,
        path: usedPath,
        revision: commitRes.revision,
        events: publicCommittedEvents,
        state: safePlayerState
      }
    });

    if (!commitRes.idempotentHit) {
      this.hub?.broadcastHeadUpdated(campaign.id, branch.id, commitRes.revision.id);
      this.hub?.broadcastAdjudicated(campaign.id, {
        revision: commitRes.revision,
        events: commitRes.events,
        state: commitRes.state
      });
    }

    const isSecretOnly =
      commitRes.events.length > 0 && commitRes.events.every((e) => e.visibility === 'gm_only');
    const isScopedOnly =
      commitRes.events.length > 0 && commitRes.events.every((e) => e.visibility === 'seat_scoped');
    const isTabletopStateOp = [
      'UPDATE_INVESTIGATOR',
      'BURN_LUCK',
      'REQUEST_CHECK',
      'SHARE_HANDOUT',
      'CHANGE_SCENE',
      'SET_INITIATIVE',
      'UPDATE_SUMMARY'
    ].includes(actionType);
    const skipAiNarratorForHumanGm =
      campaign.mode === 'human_gm' && actionType === 'SPEAK' && !params.directCommand;

    if (isSecretOnly || isScopedOnly || isTabletopStateOp || skipAiNarratorForHumanGm) {
      if (!commitRes.idempotentHit) {
        const targetSeatId = isScopedOnly ? (commitRes.events[0].visibleSeatId ?? null) : null;
        if (!isSecretOnly) {
          this.hub?.broadcastRefresh(campaign.id, branch.id, targetSeatId);
        }
      }
      emit({
        event: 'done',
        data: {
          revision: commitRes.revision,
          narration: null,
          activeBranch: this.repo.getBranch(branch.id),
          autoForked: false,
          telemetry: this.getLastTelemetry(campaign.id)
        }
      });
      return;
    }

    // Check if an initial narration already exists (idempotent replay)
    const existingNars = this.repo.getNarrationsForRevision(commitRes.revision.id);
    if (existingNars.length > 0) {
      const chosenId = this.repo.getBranchNarrationChoices(branch.id)[commitRes.revision.id];
      const nar =
        existingNars.find((n) => n.id === chosenId) ??
        existingNars.find((n) => n.swipeIndex === 0) ??
        existingNars[0];
      emit({ event: 'narration_delta', data: { delta: nar.content } });
      emit({
        event: 'done',
        data: {
          revision: commitRes.revision,
          narration: { ...nar, isActive: true },
          activeBranch: this.repo.getBranch(branch.id),
          autoForked: false,
          telemetry: this.getLastTelemetry(campaign.id)
        }
      });
      return;
    }

    // Single-flight guard: concurrent duplicate commandId retries wait for the same initial narration
    const pendingInFlight = this.pendingInitialNarrations.get(commitRes.revision.id);
    if (pendingInFlight) {
      const nar = await pendingInFlight;
      emit({ event: 'narration_delta', data: { delta: nar.content } });
      emit({
        event: 'done',
        data: {
          revision: commitRes.revision,
          narration: nar,
          activeBranch: this.repo.getBranch(branch.id),
          autoForked: false,
          telemetry: this.getLastTelemetry(campaign.id)
        }
      });
      return;
    }

    // Build strictly isolated Public Narrator context AFTER commit (Invariant I-4)
    const updatedAncestry = this.repo.getRevisionAncestry(campaign.id, commitRes.revision.id);
    const updatedEvents = this.repo.getEventsForRevisions(updatedAncestry.map((r) => r.id));
    const narMap = this.buildNarrationMap(branch.id, updatedAncestry);

    const narratorCtx = assembleContext({
      campaign,
      projectedState: projectWorldStateForAudience(commitRes.state, 'public_narrator'),
      revisionChain: updatedAncestry,
      allAncestryEvents: updatedEvents,
      activeNarrationsByRevision: narMap,
      loreEntries,
      characterCard,
      audience: 'public_narrator',
      purpose: 'narrate',
      tokenLimit: settings.contextWindowTokens,
      maxOutputTokens: settings.maxOutputTokens,
      customSystemPrompt: settings.customSystemPrompt,
      userPersonaName: settings.userPersonaName,
      userPersonaDesc: settings.userPersonaDesc,
      excludedCrossBranchCount
    });
    this.lastTelemetryByCampaign.set(campaign.id, narratorCtx.telemetry);

    const generationPromise = (async (): Promise<Narration> => {
      let streamedSoFar = '';
      try {
        const content = await adapters.narrator.streamNarration(
          {
            messages: narratorCtx.messages,
            temperature: settings.temperature,
            maxTokens: settings.maxOutputTokens,
            topP: settings.topP,
            frequencyPenalty: settings.frequencyPenalty,
            presencePenalty: settings.presencePenalty,
            includeReasoning: true,
            swipeIndex: 0,
            mode: campaign.mode,
            signal: params.signal
          },
          (delta) => {
            streamedSoFar += delta;
            emit({ event: 'narration_delta', data: { delta } });
            this.hub?.broadcastNarrationDelta(campaign.id, commitRes.revision.id, delta);
          }
        );
        streamedSoFar = content.trim() || streamedSoFar.trim();
      } catch (err) {
        if (!params.signal?.aborted) {
          throw err;
        }
      }

      return this.repo.saveInitialNarration({
        campaignId: campaign.id,
        branchId: branch.id,
        revisionId: commitRes.revision.id,
        content:
          streamedSoFar.trim() ||
          (params.signal?.aborted ? '（已手动中止生成，可点击重写旁白继续）' : '（叙事引擎未返回文本，可点击重写旁白重试）'),
        modelId: adapters.narrator.modelId,
        audience: 'public'
      });
    })();

    this.pendingInitialNarrations.set(commitRes.revision.id, generationPromise);
    let savedNarration: Narration;
    try {
      savedNarration = await generationPromise;
    } finally {
      this.pendingInitialNarrations.delete(commitRes.revision.id);
    }

    this.hub?.broadcastRefresh(campaign.id, branch.id);
    emit({
      event: 'done',
      data: {
        revision: commitRes.revision,
        narration: savedNarration,
        activeBranch: this.repo.getBranch(branch.id),
        autoForked: false,
        telemetry: narratorCtx.telemetry
      }
    });
  }

  /**
   * Generates a new Swipe narration candidate on an existing Revision.
   * NEVER calls Ruleset.adjudicate or rolls dice — keeps committed dice faces & state 100% locked!
   */
  async swipeRevision(
    params: { campaignId: string; branchId: string; revisionId: string; signal?: AbortSignal },
    emit: (pkt: SsePacket) => void
  ): Promise<void> {
    const campaign = this.repo.getCampaign(params.campaignId);
    if (!campaign) throw new NotFoundError(`找不到战役: ${params.campaignId}`);
    const branch = this.repo.getBranch(params.branchId);
    if (!branch || branch.campaignId !== campaign.id) {
      throw new NotFoundError(`找不到分支: ${params.branchId}`);
    }
    const rev = this.repo.getRevision(params.revisionId);
    if (!rev || rev.campaignId !== campaign.id) {
      throw new NotFoundError(`找不到版本: ${params.revisionId}`);
    }
    this.repo.assertRevisionInBranchAncestry(campaign.id, branch.id, rev.id);
    const revEvents = this.repo.getEventsForRevisions([rev.id]);
    if (revEvents.length > 0 && revEvents.every((e) => e.visibility !== 'public')) {
      throw new ValidationFailedError('仅包含 GM 暗骰或私密事件的回合不支持生成公开旁白');
    }

    const settings = this.repo.getSettings();
    const adapters = this.adapterOverride ?? resolveAdapters(settings);
    const characterCard = this.repo.getCharacter(campaign.characterId);
    const loreEntries = this.repo.getLoreEntries(campaign.id);

    const { ancestry, state, allEvents } = this.repo.reconstructStateAtRevision(campaign, rev.id);
    const safeState = projectWorldStateForAudience(state, 'public_narrator');
    const narMap = this.buildNarrationMap(branch.id, ancestry);
    // Exclude existing narration on target rev so narrator generates a fresh candidate
    delete narMap[rev.id];

    const existingNarrations = this.repo.getNarrationsForRevision(rev.id);
    const totalCampaignRevs = this.repo.getAllCampaignRevisionsCount(campaign.id);

    const narratorCtx = assembleContext({
      campaign,
      projectedState: safeState,
      revisionChain: ancestry,
      allAncestryEvents: allEvents,
      activeNarrationsByRevision: narMap,
      loreEntries,
      characterCard,
      audience: 'public_narrator',
      purpose: 'narrate',
      tokenLimit: settings.contextWindowTokens,
      maxOutputTokens: settings.maxOutputTokens,
      customSystemPrompt: settings.customSystemPrompt,
      userPersonaName: settings.userPersonaName,
      userPersonaDesc: settings.userPersonaDesc,
      excludedCrossBranchCount: Math.max(0, totalCampaignRevs - ancestry.length)
    });
    this.lastTelemetryByCampaign.set(campaign.id, narratorCtx.telemetry);

    let streamedSoFar = '';
    try {
      const content = await adapters.narrator.streamNarration(
        {
          messages: narratorCtx.messages,
          temperature: settings.temperature,
          maxTokens: settings.maxOutputTokens,
          topP: settings.topP,
          frequencyPenalty: settings.frequencyPenalty,
          presencePenalty: settings.presencePenalty,
          includeReasoning: true,
          swipeIndex: existingNarrations.length,
          mode: campaign.mode,
          signal: params.signal
        },
        (delta) => {
          streamedSoFar += delta;
          emit({ event: 'narration_delta', data: { delta } });
        }
      );
      streamedSoFar = content.trim() || streamedSoFar.trim();
    } catch (err) {
      if (!params.signal?.aborted) {
        throw err;
      }
    }

    const saved = this.repo.attachSwipeNarration({
      campaignId: campaign.id,
      branchId: branch.id,
      revisionId: rev.id,
      content: streamedSoFar.trim() || (params.signal?.aborted ? '（已手动中止重写）' : '（备选旁白为空）'),
      modelId: adapters.narrator.modelId,
      audience: 'public'
    });
    this.hub?.broadcastRefresh(campaign.id, saved.activeBranch.id);

    emit({
      event: 'done',
      data: {
        revision: rev,
        narration: saved.narration,
        activeBranch: saved.activeBranch,
        autoForked: saved.autoForked,
        telemetry: narratorCtx.telemetry
      }
    });
  }

  async generateGmAssistDraft(params: {
    campaignId: string;
    branchId: string;
    instruction: string;
    includeSecrets: boolean;
  }): Promise<{ draftText: string; suggestedChecks: string[] }> {
    const campaign = this.repo.getCampaign(params.campaignId);
    if (!campaign) throw new NotFoundError(`找不到战役: ${params.campaignId}`);
    const branch = this.repo.getBranch(params.branchId);
    if (!branch || branch.campaignId !== campaign.id) {
      throw new NotFoundError(`找不到分支: ${params.branchId}`);
    }
    const settings = this.repo.getSettings();
    const adapters = this.adapterOverride ?? resolveAdapters(settings);
    const characterCard = this.repo.getCharacter(campaign.characterId);
    const loreEntries = this.repo.getLoreEntries(campaign.id);
    const { ancestry, state, allEvents } = this.repo.reconstructStateAtRevision(campaign, branch.headRevisionId);
    const narMap = this.buildNarrationMap(branch.id, ancestry);

    const audience: AudienceScope = params.includeSecrets ? 'gm' : 'public_narrator';
    const ctx = assembleContext({
      campaign,
      projectedState: projectWorldStateForAudience(state, audience),
      revisionChain: ancestry,
      allAncestryEvents: allEvents,
      activeNarrationsByRevision: narMap,
      loreEntries,
      characterCard,
      audience,
      purpose: 'narrate',
      tokenLimit: settings.contextWindowTokens,
      maxOutputTokens: settings.maxOutputTokens,
      latestUserInput: `[KP 辅助草稿请求] ${params.instruction.trim() || '请结合当前局势写出下一段给玩家的氛围描写，并建议合适的技能检定（不要直接剧透未触发的秘密）。'}`
    });

    const rawDraft = await adapters.narrator.streamNarration(
      {
        messages: ctx.messages,
        temperature: settings.temperature,
        maxTokens: settings.maxOutputTokens,
        swipeIndex: 0,
        mode: campaign.mode
      },
      () => {}
    );
    const cleanDraft = stripThinkTags(rawDraft).trim();

    const suggestedChecks: string[] = [];
    const skills = ['侦查', '聆听', '心理学', '图书馆使用', '潜行', '话术', '急救', '闪避'];
    for (const sk of skills) {
      if (cleanDraft.includes(sk)) suggestedChecks.push(`/rc ${sk}`);
    }
    return {
      draftText: cleanDraft,
      suggestedChecks: suggestedChecks.length ? suggestedChecks.slice(0, 3) : ['/rc 侦查', '/rc 聆听']
    };
  }

  async publishGmNarration(params: {
    campaignId: string;
    branchId: string;
    expectedRevisionId: string;
    text: string;
    targetSeatId?: string | null;
    authorName?: string;
  }) {
    const campaign = this.repo.getCampaign(params.campaignId);
    if (!campaign) throw new NotFoundError(`找不到战役: ${params.campaignId}`);
    const seats = this.repo.getSeats(campaign.id);
    const gmSeat = seats.find((s) => s.role === 'gm') ?? seats[0];
    const text = params.text.trim();
    if (!text) throw new ValidationFailedError('发布的旁白内容不能为空');

    const commitRes = this.repo.commitCommandAtomic(
      {
        commandId: `cmd_gm_${randomUUID().slice(0, 12)}`,
        campaignId: campaign.id,
        branchId: params.branchId,
        expectedRevisionId: params.expectedRevisionId,
        seatId: gmSeat.id,
        actionType: 'GM_PUBLISH_NARRATION',
        payload: {
          text,
          targetSeatId: params.targetSeatId ?? null,
          authorName: params.authorName ?? gmSeat.name
        }
      },
      this.rng
    );

    let narration: Narration | null = null;
    if (!params.targetSeatId) {
      narration = this.repo.saveInitialNarration({
        campaignId: campaign.id,
        branchId: params.branchId,
        revisionId: commitRes.revision.id,
        content: text,
        modelId: 'human-gm-copilot',
        audience: 'public'
      });
    }

    this.hub?.broadcastHeadUpdated(campaign.id, params.branchId, commitRes.revision.id);
    this.hub?.broadcastAdjudicated(campaign.id, {
      revision: commitRes.revision,
      events: commitRes.events,
      state: commitRes.state
    });
    this.hub?.broadcastRefresh(campaign.id, params.branchId, params.targetSeatId ?? null);

    return {
      revision: commitRes.revision,
      events: commitRes.events,
      narration,
      state: commitRes.state
    };
  }

  async runAiNpcTurn(params: {
    campaignId: string;
    branchId: string;
    expectedRevisionId: string;
    npcSeatId: string;
    prompt?: string;
  }) {
    const campaign = this.repo.getCampaign(params.campaignId);
    if (!campaign) throw new NotFoundError(`找不到战役: ${params.campaignId}`);
    const branch = this.repo.getBranch(params.branchId);
    if (!branch || branch.campaignId !== campaign.id) {
      throw new NotFoundError(`找不到分支: ${params.branchId}`);
    }
    const seats = this.repo.getSeats(campaign.id);
    const npcSeat = seats.find((s) => s.id === params.npcSeatId && s.role === 'ai_npc');
    if (!npcSeat) throw new NotFoundError(`找不到 AI NPC 席位: ${params.npcSeatId}`);

    const settings = this.repo.getSettings();
    const adapters = this.adapterOverride ?? resolveAdapters(settings);
    const characterCard = this.repo.getCharacter(campaign.characterId);
    const loreEntries = this.repo.getLoreEntries(campaign.id);
    const { ancestry, state, allEvents } = this.repo.reconstructStateAtRevision(campaign, branch.headRevisionId);
    const narMap = this.buildNarrationMap(branch.id, ancestry);

    // AI-NPC strictly uses public_narrator audience — NEVER leaks GM secrets!
    const ctx = assembleContext({
      campaign,
      projectedState: projectWorldStateForAudience(state, 'public_narrator'),
      revisionChain: ancestry,
      allAncestryEvents: allEvents,
      activeNarrationsByRevision: narMap,
      loreEntries,
      characterCard,
      audience: 'public_narrator',
      purpose: 'narrate',
      tokenLimit: settings.contextWindowTokens,
      maxOutputTokens: settings.maxOutputTokens,
      latestUserInput: `[AI 队友扮演请求] ${npcSeat.name}${npcSeat.roleHint ? `（人物设定：${npcSeat.roleHint}）` : ''}${params.prompt ? `: ${params.prompt}` : ' 根据当前局势以队友口吻简短发言并给出行动建议'}`
    });

    const rawNpcContent = await adapters.narrator.streamNarration(
      {
        messages: ctx.messages,
        temperature: settings.temperature,
        maxTokens: Math.min(400, settings.maxOutputTokens),
        swipeIndex: 0,
        mode: campaign.mode
      },
      () => {}
    );
    const cleanNpc = stripThinkTags(rawNpcContent).trim();

    const commitRes = this.repo.commitCommandAtomic(
      {
        commandId: `cmd_npc_${randomUUID().slice(0, 12)}`,
        campaignId: campaign.id,
        branchId: branch.id,
        expectedRevisionId: params.expectedRevisionId,
        seatId: npcSeat.id,
        actionType: 'SPEAK',
        payload: {
          actorId: npcSeat.actorId ?? npcSeat.id,
          actorName: npcSeat.name,
          text: cleanNpc || '（略作沉思，一时没有开口）'
        }
      },
      this.rng
    );

    this.hub?.broadcastHeadUpdated(campaign.id, branch.id, commitRes.revision.id);
    this.hub?.broadcastAdjudicated(campaign.id, {
      revision: commitRes.revision,
      events: commitRes.events,
      state: commitRes.state
    });
    this.hub?.broadcastRefresh(campaign.id, branch.id);
    return { revision: commitRes.revision, events: commitRes.events };
  }

  async generateRollingSummary(params: {
    campaignId: string;
    branchId: string;
    expectedRevisionId: string;
    manualText?: string;
  }) {
    const campaign = this.repo.getCampaign(params.campaignId);
    if (!campaign) throw new NotFoundError(`找不到战役: ${params.campaignId}`);
    const branch = this.repo.getBranch(params.branchId);
    if (!branch || branch.campaignId !== campaign.id) {
      throw new NotFoundError(`找不到分支: ${params.branchId}`);
    }
    const seats = this.repo.getSeats(campaign.id);
    const gmSeat = seats.find((s) => s.role === 'gm') ?? seats[0];

    let summary = params.manualText?.trim() ?? '';
    if (!summary) {
      const settings = this.repo.getSettings();
      const adapters = this.adapterOverride ?? resolveAdapters(settings);
      const characterCard = this.repo.getCharacter(campaign.characterId);
      const loreEntries = this.repo.getLoreEntries(campaign.id);
      const { ancestry, state, allEvents } = this.repo.reconstructStateAtRevision(campaign, branch.headRevisionId);
      const narMap = this.buildNarrationMap(branch.id, ancestry);

      const ctx = assembleContext({
        campaign,
        projectedState: projectWorldStateForAudience(state, 'public_narrator'),
        revisionChain: ancestry,
        allAncestryEvents: allEvents,
        activeNarrationsByRevision: narMap,
        loreEntries,
        characterCard,
        audience: 'public_narrator',
        purpose: 'narrate',
        tokenLimit: settings.contextWindowTokens,
        maxOutputTokens: Math.min(500, settings.maxOutputTokens),
        latestUserInput:
          '[长团剧情纪要请求] 请基于以上公开线索、已确认正史与最近回合，提炼一份 150-250 字的紧凑客观前情纪要（严禁剧透未公开设定）。'
      });

      summary = stripThinkTags(
        await adapters.narrator.streamNarration(
          {
            messages: ctx.messages,
            temperature: 0.4,
            maxTokens: Math.min(500, settings.maxOutputTokens),
            swipeIndex: 0,
            mode: campaign.mode
          },
          () => {}
        )
      );
    }

    if (!summary) throw new ValidationFailedError('未能生成有效的剧情纪要');

    const commitRes = this.repo.commitCommandAtomic(
      {
        commandId: `cmd_sum_${randomUUID().slice(0, 12)}`,
        campaignId: campaign.id,
        branchId: branch.id,
        expectedRevisionId: params.expectedRevisionId,
        seatId: gmSeat.id,
        actionType: 'UPDATE_SUMMARY',
        payload: { summary }
      },
      this.rng
    );

    this.hub?.broadcastHeadUpdated(campaign.id, branch.id, commitRes.revision.id);
    this.hub?.broadcastAdjudicated(campaign.id, {
      revision: commitRes.revision,
      events: commitRes.events,
      state: commitRes.state
    });
    this.hub?.broadcastRefresh(campaign.id, branch.id);
    return { summary, revision: commitRes.revision, events: commitRes.events };
  }

  getCampaignView(
    campaignId: string,
    branchIdParam?: string,
    audience: AudienceScope = 'player',
    viewerSeatId?: string
  ) {
    const campaign = this.repo.getCampaign(campaignId);
    if (!campaign) throw new NotFoundError(`找不到战役: ${campaignId}`);

    const branches = this.repo.getBranches(campaign.id);
    const activeBranch: Branch =
      (branchIdParam ? branches.find((b) => b.id === branchIdParam) : undefined) ??
      branches.find((b) => b.id === campaign.activeBranchId) ??
      branches[0];

    const seats = this.repo.getSeats(campaign.id);
    const playerSeat = seats.find((s) => s.role === 'player') ?? seats[0];
    const effectiveSeatId = viewerSeatId ?? playerSeat.id;
    const character = this.repo.getCharacter(campaign.characterId);
    const allLore = this.repo.getLoreEntries(campaign.id);

    const { ancestry, state, allEvents } = this.repo.reconstructStateAtRevision(campaign, activeBranch.headRevisionId);
    const { visible: visibleEvents } = filterEventsByAudience(allEvents, audience, effectiveSeatId);

    const revealedIds = new Set<string>();
    const visibleClueMap = new Map<string, DiscoveredClue>();
    const visibleHandoutMap = new Map<string, HandoutRecord>();
    for (const ev of visibleEvents) {
      if (ev.eventType === 'CLUE_REVEALED' && typeof ev.payload.clueId === 'string') {
        const cid = ev.payload.clueId;
        revealedIds.add(cid);
        visibleClueMap.set(cid, {
          id: cid,
          title: String(ev.payload.title ?? cid),
          summary: String(ev.payload.summary ?? ''),
          visibleSeatId: ev.visibleSeatId ?? null
        });
      }
      if (ev.eventType === 'HANDOUT_SHARED' && typeof ev.payload.handoutId === 'string') {
        const hid = ev.payload.handoutId;
        visibleHandoutMap.set(hid, {
          id: hid,
          title: String(ev.payload.title ?? hid),
          caption: String(ev.payload.caption ?? ''),
          imageDataUrl: typeof ev.payload.imageDataUrl === 'string' ? ev.payload.imageDataUrl : null,
          visibleSeatId: ev.visibleSeatId ?? null
        });
      }
    }

    const visibleLore =
      audience === 'gm'
        ? allLore
        : allLore.filter((l) => l.visibility === 'public' || (l.unlockClueId && revealedIds.has(l.unlockClueId)));

    const projectedState = projectWorldStateForAudience(state, audience, effectiveSeatId);
    if (audience !== 'gm') {
      projectedState.discoveredClues = Array.from(visibleClueMap.values());
      projectedState.handouts = Array.from(visibleHandoutMap.values());
    }

    const safeCharacter =
      character && audience !== 'gm' ? { ...character, rawExtensions: undefined } : character;

    const choices = this.repo.getBranchNarrationChoices(activeBranch.id);
    const timeline = ancestry
      .map((rev) => {
        const revEvents = visibleEvents.filter((e) => e.revisionId === rev.id);
        const rawNars = this.repo.getNarrationsForRevision(rev.id);
        const nars = audience === 'gm' ? rawNars : rawNars.filter((n) => n.audience === 'public');
        const chosenId = choices[rev.id];
        const activeNar = nars.find((n) => n.id === chosenId) ?? nars.find((n) => n.swipeIndex === 0) ?? nars[0] ?? null;
        const markedNars = nars.map((n) => ({ ...n, isActive: activeNar ? n.id === activeNar.id : false }));
        return {
          revision: rev,
          events: revEvents,
          activeNarration: activeNar ? { ...activeNar, isActive: true } : null,
          narrations: markedNars
        };
      })
      .filter(
        (item) =>
          audience === 'gm' ||
          item.revision.seqNo === 0 ||
          item.events.length > 0 ||
          item.activeNarration !== null
      );

    return {
      campaign,
      branches,
      activeBranch,
      seats,
      character: safeCharacter,
      loreEntries: visibleLore,
      projectedState,
      timeline,
      onlineMembers: this.hub?.getOnlineMembers(campaign.id) ?? [],
      lastTelemetry: this.getLastTelemetry(campaign.id)
    };
  }

  exportSessionLog(
    campaignId: string,
    branchIdParam: string | undefined,
    audience: AudienceScope,
    viewerSeatId: string | undefined,
    format: 'markdown' | 'html'
  ): { filename: string; contentType: string; body: string } {
    const view = this.getCampaignView(campaignId, branchIdParam, audience, viewerSeatId);
    const safeSlug = view.campaign.name.replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 32) || view.campaign.id;

    if (format === 'markdown') {
      const lines: string[] = [
        `# ${view.campaign.name} — 跑团战报`,
        '',
        `- 分支：${view.activeBranch.name}`,
        `- 导出视角：${audience === 'gm' ? '守密人 (含暗骰与秘密)' : '调查员公开视角'}`,
        `- 场景：${view.projectedState.scene.location} · ${view.projectedState.scene.time}`,
        ''
      ];

      for (const item of view.timeline) {
        lines.push(`## Rev #${item.revision.seqNo}`);
        for (const ev of item.events) {
          const p = ev.payload;
          if (ev.eventType === 'DIALOGUE_SPOKEN') {
            lines.push(`**${String(p.actorName ?? '角色')}**：${String(p.text ?? '')}`);
          } else if (ev.eventType === 'SKILL_CHECK_RESOLVED') {
            if (p.dieType === 'd20') {
              lines.push(
                `> 🎲 **${String(p.actorName)}** 检定【${String(p.skillName)}】：1d20(${String(p.roll)})+${String(p.modifier ?? 0)}=${String(p.total ?? p.roll)} vs DC ${String(p.requiredThreshold)} (${String(p.tier)})`
              );
            } else {
              lines.push(
                `> 🎲 **${String(p.actorName)}** 检定【${String(p.skillName)}】：1d100=${String(p.roll)} / ≤${String(p.requiredThreshold)} (${String(p.tier)})`
              );
            }
          } else if (ev.eventType === 'LUCK_BURNED') {
            lines.push(`> 🔥 **烧幸运**：${String(p.actorName)} 消耗 ${String(p.amount)} 点幸运，将「${String(p.skillName)}」改判为成功`);
          } else if (ev.eventType === 'HANDOUT_SHARED') {
            lines.push(`> 🖼️ **物证卡片**：${String(p.title)} —— ${String(p.caption ?? '')}`);
          } else if (ev.eventType === 'SCENE_CHANGED') {
            lines.push(`> 🎬 **场景切换**：${String(p.location)} · ${String(p.time)} (${String(p.tension)})`);
          } else if (ev.eventType === 'SAN_CHECK_RESOLVED') {
            lines.push(
              `> 🧠 **理智检定**（${String(p.reason)}）：1d100=${String(p.roll)} / ${String(p.currentSan)}，SAN -${String(p.sanLoss)}`
            );
          } else if (ev.eventType === 'DICE_ROLLED') {
            lines.push(`> 🎲 ${String(p.label ?? '投骰')}：${String(p.notation)} = ${String(p.total)}`);
          } else if (ev.eventType === 'CLUE_REVEALED') {
            lines.push(`> 🔑 **线索**：${String(p.title)} —— ${String(p.summary)}`);
          } else if (ev.eventType === 'PRIVATE_MESSAGE_SENT') {
            lines.push(`> 🔒 **私聊** ${String(p.senderName)} → ${String(p.targetName)}：${String(p.text)}`);
          } else if (ev.eventType === 'GM_NARRATION_PUBLISHED') {
            lines.push(`**KP 叙事 (${String(p.authorName ?? '主持人')})**：\n${String(p.text ?? '')}`);
          } else if (ev.eventType === 'GM_SECRET_RECORDED') {
            lines.push(`> 👁️ **GM 秘密笔记** ${String(p.title ?? '')}：${String(p.content ?? '')}`);
          } else if (ev.eventType === 'STAT_CHANGED') {
            lines.push(`> 📊 状态变更：${String(p.stat).toUpperCase()} ${Number(p.delta) >= 0 ? `+${String(p.delta)}` : String(p.delta)}`);
          } else if (ev.eventType === 'FACT_ESTABLISHED') {
            lines.push(`> ✨ 正史设定：${String(p.fact)}`);
          }
        }
        if (item.activeNarration) {
          const cleanNar = stripThinkTags(item.activeNarration.content);
          if (cleanNar) {
            lines.push('', cleanNar);
          }
        }
        lines.push('');
      }

      return {
        filename: `${safeSlug}-log.md`,
        contentType: 'text/markdown; charset=utf-8',
        body: lines.join('\n')
      };
    }

    const blocks: string[] = [];
    for (const item of view.timeline) {
      const evHtml = item.events
        .map((ev) => {
          const p = ev.payload;
          if (ev.eventType === 'DIALOGUE_SPOKEN') {
            return `<div class="bubble player"><div class="speaker">${escapeHtml(String(p.actorName ?? '调查员'))}</div><div>${escapeHtml(String(p.text ?? '')).replace(/\n/g, '<br/>')}</div></div>`;
          }
          if (ev.eventType === 'SKILL_CHECK_RESOLVED') {
            const ok = Boolean(p.success);
            if (p.dieType === 'd20') {
              return `<div class="badge ${ok ? 'ok' : 'fail'}">🎲 <b>${escapeHtml(String(p.actorName))}</b> · ${escapeHtml(String(p.skillName))}检定：<code>1d20(${escapeHtml(String(p.roll))})+${escapeHtml(String(p.modifier ?? 0))}=${escapeHtml(String(p.total ?? p.roll))} vs DC ${escapeHtml(String(p.requiredThreshold))} (${escapeHtml(String(p.tier))})</code></div>`;
            }
            return `<div class="badge ${ok ? 'ok' : 'fail'}">🎲 <b>${escapeHtml(String(p.actorName))}</b> · ${escapeHtml(String(p.skillName))}检定：<code>1d100=${escapeHtml(String(p.roll))} / ≤${escapeHtml(String(p.requiredThreshold))} (${escapeHtml(String(p.tier))})</code></div>`;
          }
          if (ev.eventType === 'LUCK_BURNED') {
            return `<div class="badge warn">🔥 <b>${escapeHtml(String(p.actorName))}</b> 消耗 ${escapeHtml(String(p.amount))} 点幸运，将「${escapeHtml(String(p.skillName))}」改判成功</div>`;
          }
          if (ev.eventType === 'HANDOUT_SHARED') {
            const safeImg =
              typeof p.imageDataUrl === 'string' && p.imageDataUrl.startsWith('data:image/')
                ? `<div style="margin-top:8px"><img src="${escapeHtml(p.imageDataUrl)}" alt="${escapeHtml(String(p.title))}" style="max-width:100%;max-height:360px;border-radius:8px;border:1px solid #352f28" /></div>`
                : '';
            return `<div class="badge clue">🖼️ <b>线索物证：${escapeHtml(String(p.title))}</b> — ${escapeHtml(String(p.caption ?? ''))}${safeImg}</div>`;
          }
          if (ev.eventType === 'SCENE_CHANGED') {
            return `<div class="badge">🎬 场景切换：<b>${escapeHtml(String(p.location))}</b> · ${escapeHtml(String(p.time))} (${escapeHtml(String(p.tension))})</div>`;
          }
          if (ev.eventType === 'SAN_CHECK_RESOLVED') {
            return `<div class="badge warn">🧠 理智检定 · ${escapeHtml(String(p.reason))}：<code>1d100=${escapeHtml(String(p.roll))} / ${escapeHtml(String(p.currentSan))}</code> · SAN -${escapeHtml(String(p.sanLoss))}</div>`;
          }
          if (ev.eventType === 'CLUE_REVEALED') {
            return `<div class="badge clue">🔑 <b>线索：${escapeHtml(String(p.title))}</b> — ${escapeHtml(String(p.summary))}</div>`;
          }
          if (ev.eventType === 'PRIVATE_MESSAGE_SENT') {
            return `<div class="badge secret">🔒 私聊 ${escapeHtml(String(p.senderName))} → ${escapeHtml(String(p.targetName))}：${escapeHtml(String(p.text))}</div>`;
          }
          if (ev.eventType === 'GM_NARRATION_PUBLISHED') {
            return `<div class="narration"><div class="kp-tag">KP 主持人 · ${escapeHtml(String(p.authorName ?? '主持人'))}</div><div>${escapeHtml(String(p.text ?? '')).replace(/\n/g, '<br/>')}</div></div>`;
          }
          if (ev.eventType === 'DICE_ROLLED') {
            return `<div class="badge">🎲 ${escapeHtml(String(p.label ?? '投骰'))}：<code>${escapeHtml(String(p.notation))} = ${escapeHtml(String(p.total))}</code></div>`;
          }
          if (ev.eventType === 'GM_SECRET_RECORDED') {
            return `<div class="badge warn">👁️ GM 秘密：${escapeHtml(String(p.title ?? ''))} ${escapeHtml(String(p.content ?? ''))}</div>`;
          }
          return '';
        })
        .filter(Boolean)
        .join('\n');

      const cleanNar = item.activeNarration ? stripThinkTags(item.activeNarration.content) : '';
      const narHtml = cleanNar
        ? `<div class="narration"><div class="kp-tag">${view.campaign.rulesetPackId === 'dnd5e-subset' ? '地下城主叙事' : '守密人叙事'} · Rev #${item.revision.seqNo}</div><div>${escapeHtml(cleanNar).replace(/\n/g, '<br/>')}</div></div>`
        : '';

      if (evHtml || narHtml) {
        blocks.push(`<section class="turn">${evHtml}${narHtml}</section>`);
      }
    }

    const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${escapeHtml(view.campaign.name)} · 跑团战报</title>
<style>
  body { margin: 0; padding: 32px 16px; background: #141210; color: #f1ece2; font-family: "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif; line-height: 1.75; }
  .wrap { max-width: 820px; margin: 0 auto; }
  header { border-bottom: 1px solid #352f28; padding-bottom: 16px; margin-bottom: 24px; }
  h1 { margin: 0 0 6px; font-size: 24px; color: #e2b874; }
  .meta { font-size: 13px; color: #a79e90; }
  .turn { margin-bottom: 22px; display: flex; flex-direction: column; gap: 10px; }
  .bubble.player { align-self: flex-end; max-width: 82%; background: #2c241b; border: 1px solid #755832; border-radius: 14px 4px 14px 14px; padding: 10px 14px; }
  .speaker { font-size: 12px; font-weight: 700; color: #e2b874; margin-bottom: 2px; }
  .narration { background: #1d1a16; border: 1px solid #352f28; border-radius: 14px; padding: 14px 18px; font-size: 15px; }
  .kp-tag { font-size: 12px; font-weight: 700; color: #e2b874; margin-bottom: 6px; }
  .badge { font-size: 13px; padding: 8px 12px; border-radius: 10px; border: 1px solid #352f28; background: #1a1714; }
  .badge.ok { border-color: #2f7d4d; background: rgba(47,125,77,.14); }
  .badge.fail { border-color: #9e3d3d; background: rgba(158,61,61,.14); }
  .badge.warn { border-color: #b4842c; background: rgba(180,132,44,.14); }
  .badge.clue { border-color: #3a7599; background: rgba(58,117,153,.14); }
  .badge.secret { border-color: #6b5394; background: rgba(107,83,148,.14); }
  code { font-family: ui-monospace, Consolas, monospace; }
</style>
</head>
<body>
  <div class="wrap">
    <header>
      <h1>${escapeHtml(view.campaign.name)} · 跑团战报</h1>
      <div class="meta">分支：${escapeHtml(view.activeBranch.name)} · 视角：${audience === 'gm' ? '守密人完整视图' : '调查员公开视图'} · 导出时间：${escapeHtml(new Date().toLocaleString('zh-CN'))}</div>
    </header>
    ${blocks.join('\n')}
  </div>
</body>
</html>`;

    return {
      filename: `${safeSlug}-log.html`,
      contentType: 'text/html; charset=utf-8',
      body: html
    };
  }
}
