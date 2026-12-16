import { PRESET_DOORS, PRIVATE_LIGHTS } from './preset-doors.js';
import { randomUUID } from 'node:crypto';
import {
  LiveDiceSource,
  MAP_ACTIONS,
  isMapAction,
  assembleContext,
  buildSessionRecap,
  filterEventsByAudience,
  filterEventsByLoopSlice,
  moduleDetails,
  parseSlashCommand,
  projectWorldStateForAudience,
  resolveActiveLoopSliceId
} from '@tavern/core';
import type {
  ActionType,
  AiSuggestedChoice,
  AudienceScope,
  Branch,
  Campaign,
  Command,
  ContextTelemetry,
  DiceSource,
  DiscoveredClue,
  GameEvent,
  HandoutRecord,
  LlmSettings,
  Narration,
  PublicLocationNode,
  Revision
} from '@tavern/core';
import { ForbiddenError, NotFoundError, Repository, RevisionConflictError, ValidationFailedError } from '../db/repository.js';
import type { IntentProposal, LlmAdapter } from '../llm/adapter.js';
import { stripThinkTags } from '../llm/adapter.js';
import { canSkipRedundantJudgeCall, prepareIntent, type Consequence } from './intent.js';
import { resolveAdapters, resolveContextWindowForRole } from '../llm/factory.js';
import {
  assessNarrationQuality,
  buildNarrationFailureNotice,
  buildReactiveChoicesFallback,
  createChoiceStreamFilter,
  detectLocalRuntimeKind,
  extractSuggestedChoices,
  guardAgainstRailroadedNarration,
  isContextOverflowError,
  resolvePacingOutputCap,
  sanitizeNarrationText,
  type NarrationDefectKind,
  type StreamFinishMeta
} from '../llm/quality.js';
import type { RealtimeHub } from '../realtime/hub.js';

export interface SsePacket {
  event: 'stage' | 'adjudicated' | 'narration_delta' | 'done' | 'error';
  data: unknown;
}

export interface TurnOrchestratorOptions {
  judgeTimeoutMs?: number;
  narratorTimeoutMs?: number;
  summaryTimeoutMs?: number;
  enableAsyncSummaryForOverride?: boolean;
}

function createLinkedTimeoutSignal(
  parentSignal: AbortSignal | undefined,
  timeoutMs: number
): { signal: AbortSignal; didTimeout: () => boolean; cleanup: () => void } {
  const controller = new AbortController();
  let timedOut = false;

  const onParentAbort = () => {
    controller.abort(parentSignal?.reason ?? new Error('Aborted by host'));
  };

  if (parentSignal) {
    if (parentSignal.aborted) {
      controller.abort(parentSignal.reason ?? new Error('Aborted by host'));
    } else {
      parentSignal.addEventListener('abort', onParentAbort, { once: true });
    }
  }

  const timer =
    timeoutMs > 0
      ? setTimeout(() => {
          timedOut = true;
          controller.abort(new Error(`AI 响应超时 (${Math.round(timeoutMs / 1000)}s)`));
        }, timeoutMs)
      : null;

  return {
    signal: controller.signal,
    didTimeout: () => timedOut && !parentSignal?.aborted,
    cleanup: () => {
      if (timer) clearTimeout(timer);
      parentSignal?.removeEventListener('abort', onParentAbort);
    }
  };
}

function isSingleModelPreset(settings: LlmSettings): boolean {
  if (settings.provider === 'mock') return false;
  const hasCustomGmProvider = Boolean(settings.gmIntentProvider && settings.gmIntentProvider !== settings.provider);
  const hasCustomGmModel = Boolean(
    settings.gmIntentModel?.trim() && settings.gmIntentModel.trim() !== settings.model.trim()
  );
  const hasCustomGmUrl = Boolean(
    settings.gmIntentBaseUrl?.trim() &&
      settings.gmIntentBaseUrl.trim().replace(/\/+$/, '') !== settings.baseUrl.trim().replace(/\/+$/, '')
  );
  return !hasCustomGmProvider && !hasCustomGmModel && !hasCustomGmUrl;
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
  private readonly lastChoicesByBranchSlice = new Map<
    string,
    { campaignId: string; revisionId: string; choices: AiSuggestedChoice[] }
  >();
  private readonly pendingInitialNarrations = new Map<string, Promise<Narration>>();
  private readonly pendingCommandCommits = new Map<string, Promise<void>>();
  private readonly pendingAsyncSummaries = new Map<string, Promise<void>>();
  private readonly summaryControllers = new Set<AbortController>();
  private readonly judgeTimeoutMs: number;
  private readonly narratorTimeoutMs: number;
  private readonly summaryTimeoutMs: number;
  private readonly enableAsyncSummaryForOverride: boolean;
  private closed = false;

  constructor(
    private readonly repo: Repository,
    private readonly rng: DiceSource = new LiveDiceSource(),
    private readonly adapterOverride?: { narrator: LlmAdapter; gmIntent: LlmAdapter },
    private readonly hub?: RealtimeHub,
    options?: TurnOrchestratorOptions
  ) {
    this.judgeTimeoutMs = options?.judgeTimeoutMs ?? 25_000;
    this.narratorTimeoutMs = options?.narratorTimeoutMs ?? 90_000;
    this.summaryTimeoutMs = options?.summaryTimeoutMs ?? 15_000;
    this.enableAsyncSummaryForOverride = Boolean(options?.enableAsyncSummaryForOverride);
  }

  close(): void {
    this.closed = true;
    for (const ctrl of this.summaryControllers) {
      try {
        ctrl.abort();
      } catch {
        // ignore abort errors during shutdown
      }
    }
    this.summaryControllers.clear();
  }

  async waitForPendingAsyncSummaries(): Promise<void> {
    await Promise.allSettled(Array.from(this.pendingAsyncSummaries.values()));
  }

  private resolveActiveAsyncSummary(
    branchId: string,
    ancestry: Revision[],
    allEvents: GameEvent[]
  ): string | null {
    const cached = this.repo.getBranchMemorySummary(branchId);
    if (!cached || !cached.summaryText.trim()) return null;
    const revById = new Map(ancestry.map((r) => [r.id, r]));
    // Strict fork/rewind isolation: cached summary MUST belong to current ancestry
    if (!revById.has(cached.anchorRevisionId)) return null;
    // Respect newer explicit/manual SUMMARY_UPDATED events on this ancestry
    for (const ev of allEvents) {
      if (ev.eventType === 'SUMMARY_UPDATED') {
        const rev = revById.get(ev.revisionId);
        if (rev && rev.seqNo > cached.anchorSeqNo) {
          return null;
        }
      }
    }
    return cached.summaryText;
  }

  /**
   * Fires a strictly non-blocking background summary condensation after a turn finishes.
   * Never delays first-token latency, never mutates branch headRevisionId, and feeds ONLY
   * public_narrator-projected state & public events. Errors/timeouts safely preserve rollingDigest.
   */
  private scheduleAsyncSummaryIfNeeded(params: {
    campaignId: string;
    branchId: string;
    anchorRevision: Revision;
    round: number;
    settings: LlmSettings;
    adapters: { narrator: LlmAdapter; gmIntent: LlmAdapter };
  }): void {
    if (this.closed) return;
    const interval = params.settings.autoSummaryInterval ?? 0;
    if (interval <= 0 || params.round <= 0 || params.round % interval !== 0) return;
    const allowForRealLlm = !this.adapterOverride && params.settings.provider !== 'mock';
    if (!allowForRealLlm && !this.enableAsyncSummaryForOverride) return;
    if (this.pendingAsyncSummaries.has(params.branchId)) return;

    const controller = new AbortController();
    this.summaryControllers.add(controller);

    const task = (async () => {
      const timeoutGuard = createLinkedTimeoutSignal(controller.signal, this.summaryTimeoutMs);
      try {
        const campaign = this.repo.getCampaign(params.campaignId);
        if (!campaign || this.closed) return;
        const characterCard = this.repo.getCharacter(campaign.characterId);
        const loreEntries = this.repo.getLoreEntries(campaign.id);
        const { ancestry, state, allEvents } = this.repo.reconstructStateAtRevision(
          campaign,
          params.anchorRevision.id
        );
        // Cached summaries are shared across the branch, not partitioned by track.
        if (state.meta?.loopSlice?.enabled) return;
        const narMap = this.buildNarrationMap(params.branchId, ancestry);

        // Strictly isolated public_narrator view: zero GM secrets, zero /rh, zero private whispers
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
          tokenLimit: Math.min(
            resolveContextWindowForRole(
              params.settings,
              isSingleModelPreset(params.settings) ? 'narrator' : 'gmIntent'
            ),
            8192
          ),
          maxOutputTokens: Math.min(320, params.settings.maxOutputTokens),
          latestUserInput:
            '[后台记忆压缩任务] 请将以上已公开的剧情进展、已确认线索、关键 NPC 互动与未解悬念浓缩为 120~220 字的客观中文前情摘要（严禁编造或剧透未公开信息，不要复述属性数值）。'
        });

        const summaryAdapter = isSingleModelPreset(params.settings)
          ? params.adapters.narrator
          : params.adapters.gmIntent;
        const raw = await summaryAdapter.streamNarration(
          {
            messages: ctx.messages,
            temperature: 0.3,
            maxTokens: Math.min(320, params.settings.maxOutputTokens),
            swipeIndex: 0,
            mode: campaign.mode,
            signal: timeoutGuard.signal
          },
          () => {}
        );
        if (this.closed || timeoutGuard.signal.aborted) return;
        const clean = sanitizeNarrationText(stripThinkTags(raw)).text;
        if (clean.length >= 12) {
          this.repo.upsertBranchMemorySummary({
            branchId: params.branchId,
            campaignId: params.campaignId,
            anchorRevisionId: params.anchorRevision.id,
            anchorSeqNo: params.anchorRevision.seqNo,
            summaryText: clean
          });
        }
      } catch {
        // Safe fallback: swallow async summary failures so deterministic rollingDigest remains intact
      } finally {
        timeoutGuard.cleanup();
        this.summaryControllers.delete(controller);
        this.pendingAsyncSummaries.delete(params.branchId);
      }
    })();

    this.pendingAsyncSummaries.set(params.branchId, task);
  }

  private setTelemetry(campaignId: string, telemetry: ContextTelemetry): void {
    this.lastTelemetryByCampaign.delete(campaignId);
    this.lastTelemetryByCampaign.set(campaignId, telemetry);
    if (this.lastTelemetryByCampaign.size > 50) {
      const oldest = this.lastTelemetryByCampaign.keys().next().value;
      if (oldest !== undefined) this.lastTelemetryByCampaign.delete(oldest);
    }
  }

  private setSuggestedChoices(
    campaignId: string,
    branchId: string,
    sliceId: string | undefined,
    revisionId: string,
    choices: AiSuggestedChoice[]
  ): void {
    const key = `${branchId}:${sliceId ?? 'main'}`;
    this.lastChoicesByBranchSlice.delete(key);
    this.lastChoicesByBranchSlice.set(key, { campaignId, revisionId, choices });
    if (this.lastChoicesByBranchSlice.size > 120) {
      const oldest = this.lastChoicesByBranchSlice.keys().next().value;
      if (oldest !== undefined) this.lastChoicesByBranchSlice.delete(oldest);
    }
  }

  private getSuggestedChoices(
    branchId: string,
    sliceId: string | undefined,
    revisionId: string
  ): AiSuggestedChoice[] {
    const hit = this.lastChoicesByBranchSlice.get(`${branchId}:${sliceId ?? 'main'}`);
    return hit && hit.revisionId === revisionId ? hit.choices : [];
  }

  purgeCampaign(campaignId: string): void {
    this.lastTelemetryByCampaign.delete(campaignId);
    for (const [k, v] of this.lastChoicesByBranchSlice.entries()) {
      if (v.campaignId === campaignId) this.lastChoicesByBranchSlice.delete(k);
    }
  }

  getLastTelemetry(campaignId: string): ContextTelemetry | null {
    return this.lastTelemetryByCampaign.get(campaignId) ?? null;
  }

  private async generateResilientNarration(params: {
    adapter: LlmAdapter;
    settings: LlmSettings;
    campaign: Campaign;
    baseTokenLimit: number;
    swipeIndex: number;
    sceneChangedThisTurn?: boolean;
    isSummary?: boolean;
    signal?: AbortSignal;
    throwOnTerminalError: boolean;
    buildContext: (tokenLimit: number, extraSystemHint?: string) => ReturnType<typeof assembleContext>;
    onDelta: (delta: string) => void;
    onRetryStage: (label: string) => void;
  }): Promise<{ content: string; telemetry: ContextTelemetry; suggestedChoices: AiSuggestedChoice[] }> {
    const runAttempt = async (opts: {
      tokenLimit: number;
      extraSystemHint?: string;
      maxTokens: number;
      frequencyPenalty?: number;
      presencePenalty?: number;
    }) => {
      const ctx = params.buildContext(opts.tokenLimit, opts.extraSystemHint);
      let streamed = '';
      let finishMeta: StreamFinishMeta = {};
      const guard = createLinkedTimeoutSignal(params.signal, this.narratorTimeoutMs);
      const choiceStream = createChoiceStreamFilter((safeDelta) => {
        params.onDelta(safeDelta);
      });
      try {
        const returned = await params.adapter.streamNarration(
          {
            messages: ctx.messages,
            temperature: params.settings.temperature,
            maxTokens: opts.maxTokens,
            topP: params.settings.topP,
            frequencyPenalty: opts.frequencyPenalty,
            presencePenalty: opts.presencePenalty,
            includeReasoning: true,
            swipeIndex: params.swipeIndex,
            mode: params.campaign.mode,
            signal: guard.signal,
            onFinishMeta: (m) => {
              finishMeta = { ...finishMeta, ...m };
            }
          },
          (delta) => {
            streamed += delta;
            choiceStream.push(delta);
          }
        );
        choiceStream.flush();
        const raw = returned.trim() || streamed.trim();
        return {
          ctx,
          raw,
          streamed,
          finishMeta,
          timedOut: false,
          error: null as unknown
        };
      } catch (err) {
        choiceStream.flush();
        return {
          ctx,
          raw: streamed.trim(),
          streamed,
          finishMeta,
          timedOut: guard.didTimeout(),
          error: err
        };
      } finally {
        guard.cleanup();
      }
    };

    const guardBeat = (text: string) => guardAgainstRailroadedNarration(text, {
      sceneChangedThisTurn: Boolean(params.sceneChangedThisTurn),
      narrationLength: params.settings.narrationLength,
      isSummary: Boolean(params.isSummary)
    });
    const first = await runAttempt({
      tokenLimit: params.baseTokenLimit,
      maxTokens: resolvePacingOutputCap(
        params.adapter.modelId,
        params.settings.maxOutputTokens,
        params.settings.narrationLength
      ),
      frequencyPenalty: params.settings.frequencyPenalty,
      presencePenalty: params.settings.presencePenalty
    });

    if (params.signal?.aborted) {
      const extracted = extractSuggestedChoices(first.raw);
      const clean = guardBeat(sanitizeNarrationText(extracted.prose).text);
      return {
        content:
          clean ||
          (params.swipeIndex > 0 ? '（已手动中止重写）' : '（已手动中止生成，可点击重写旁白继续）'),
        telemetry: first.ctx.telemetry,
        suggestedChoices: []
      };
    }

    let retryReason: NarrationDefectKind | 'context_overflow' | null = null;
    let firstAssessment: ReturnType<typeof assessNarrationQuality> | null = null;

    if (first.error) {
      if (first.timedOut) {
        if (params.throwOnTerminalError && !first.raw) {
          throw new Error('AI 重写旁白响应超时，请稍后重试');
        }
        return {
          content: buildNarrationFailureNotice('timeout', guardBeat(first.raw)),
          telemetry: first.ctx.telemetry,
          suggestedChoices: []
        };
      }
      if (isContextOverflowError(first.error)) {
        retryReason = 'context_overflow';
      } else {
        if (params.throwOnTerminalError && !first.raw) {
          throw first.error;
        }
        return {
          content: buildNarrationFailureNotice('network_error', guardBeat(first.raw)),
          telemetry: first.ctx.telemetry,
          suggestedChoices: []
        };
      }
    } else {
      const firstExtracted = extractSuggestedChoices(first.raw);
      firstAssessment = assessNarrationQuality(firstExtracted.prose, {
        ...first.finishMeta,
        maxTokens: params.settings.maxOutputTokens
      });
      if (firstAssessment.kind === 'ok') {
        return {
          content: guardBeat(firstAssessment.sanitized),
          telemetry: first.ctx.telemetry,
          suggestedChoices: firstExtracted.choices
        };
      }
      if (!firstAssessment.shouldRetry) {
        return {
          content: buildNarrationFailureNotice(firstAssessment.kind, guardBeat(firstAssessment.sanitized)),
          telemetry: first.ctx.telemetry,
          suggestedChoices: []
        };
      }
      retryReason = firstAssessment.kind;
    }

    // Automatic single self-healing retry with compacted context & neutral penalties
    const retryStageLabel =
      retryReason === 'reasoning_exhausted'
        ? '推理过程超出额度，正在放大输出上限自动重述…'
        : retryReason === 'empty'
          ? '模型未返回正文，正在精简上下文自动重试…'
          : '检测到输出受限，正在精简上下文自动重述…';
    params.onRetryStage(retryStageLabel);

    const compactLimit = Math.max(2560, Math.min(3584, Math.floor(params.baseTokenLimit * 0.5)));
    const retryHint =
      retryReason === 'reasoning_exhausted'
        ? '【输出要求】请将内部思考控制在 2 句以内，立刻直接输出 2~3 段完整中文跑团旁白正文。'
        : '【输出要求】请直接输出完整的 2~3 段中文跑团旁白正文，不要输出工具标签或提前截断。';
    const retryMaxTokens =
      retryReason === 'reasoning_exhausted'
        ? Math.max(params.settings.maxOutputTokens * 2, 2048)
        : Math.max(params.settings.maxOutputTokens, 1024);

    const second = await runAttempt({
      tokenLimit: compactLimit,
      extraSystemHint: retryHint,
      maxTokens: retryMaxTokens,
      frequencyPenalty: 0,
      presencePenalty: 0
    });

    if (params.signal?.aborted) {
      const extracted = extractSuggestedChoices(second.raw || first.raw);
      const clean = guardBeat(sanitizeNarrationText(extracted.prose).text);
      return {
        content:
          clean ||
          (params.swipeIndex > 0 ? '（已手动中止重写）' : '（已手动中止生成，可点击重写旁白继续）'),
        telemetry: second.ctx.telemetry,
        suggestedChoices: []
      };
    }

    if (second.error) {
      const bestPartial = second.raw.length >= first.raw.length ? second.raw : first.raw;
      if (second.timedOut) {
        if (params.throwOnTerminalError && !bestPartial) {
          throw new Error('AI 重写旁白响应超时，请稍后重试');
        }
        return {
          content: buildNarrationFailureNotice('timeout', guardBeat(bestPartial)),
          telemetry: second.ctx.telemetry,
          suggestedChoices: []
        };
      }
      if (params.throwOnTerminalError && !bestPartial) {
        throw second.error;
      }
      return {
        content: buildNarrationFailureNotice(
          retryReason === 'context_overflow' ? 'length_truncated_short' : 'network_error',
          guardBeat(bestPartial)
        ),
        telemetry: second.ctx.telemetry,
        suggestedChoices: []
      };
    }

    const secondExtracted = extractSuggestedChoices(second.raw);
    const secondAssessment = assessNarrationQuality(secondExtracted.prose, {
      ...second.finishMeta,
      maxTokens: retryMaxTokens
    });
    if (secondAssessment.kind === 'ok') {
      return {
        content: guardBeat(secondAssessment.sanitized),
        telemetry: second.ctx.telemetry,
        suggestedChoices: secondExtracted.choices
      };
    }

    const bestPartial =
      secondAssessment.visibleText.length >= (firstAssessment?.visibleText.length ?? 0)
        ? secondAssessment.sanitized
        : (firstAssessment?.sanitized ?? '');
    return {
      content: buildNarrationFailureNotice(secondAssessment.kind, guardBeat(bestPartial)),
      telemetry: second.ctx.telemetry,
      suggestedChoices: []
    };
  }

  private buildNarrationMap(branchId: string, ancestry: Revision[]): Record<string, Narration | undefined> {
    const edits = this.repo.getTextEdits(branchId);
    const choices = this.repo.getBranchNarrationChoices(branchId);
    const narrations = this.repo.getNarrationsByRevision(ancestry.map(r => r.id), edits);
    const map: Record<string, Narration | undefined> = {};
    for (const rev of ancestry) {
      const list = narrations.get(rev.id) ?? [];
      if (list.length === 0) continue;
      const chosenId = choices[rev.id];
      const active = list.find((n) => n.id === chosenId) ?? list.find((n) => n.swipeIndex === 0) ?? list[0];
      map[rev.id] = { ...active, isActive: true };
    }
    return map;
  }

  async executeTurn(
    params: {
      campaignId: string;
      branchId: string;
      expectedRevisionId: string;
      commandId?: string;
      actionIdUsed?: boolean;
      input?: string;
      callerSeatId?: string;
      isGmAuthorized?: boolean;
      actingActorId?: string;
      beginnerMode?: boolean;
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
    const callerSeat = params.callerSeatId ? seats.find((s) => s.id === params.callerSeatId) : undefined;
    if (params.callerSeatId && !callerSeat) throw new ForbiddenError('席位不属于该战役');
    const actingSeat = callerSeat ?? defaultPlayerSeat;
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
    // Only an authenticated host may speak or roll for a different investigator.
    const selected = params.isGmAuthorized && !params.directCommand && params.actingActorId
      ? state.investigators[params.actingActorId] : undefined;
    if (params.isGmAuthorized && !params.directCommand && params.actingActorId && (!selected?.id || selected.isEnemy)) {
      throw new ValidationFailedError('请选择可操作的队伍角色');
    }
    const defaultActorId =
      selected?.id ?? actingSeat.actorId ?? (callerIsPlayerSeat ? actingSeat.id : Object.keys(state.investigators)[0] ?? actingSeat.id);
    const actingActorName = selected?.name || actingSeat.claimedBy || actingSeat.name;
    const totalCampaignRevs = this.repo.getAllCampaignRevisionsCount(campaign.id);
    const excludedCrossBranchCount = Math.max(0, totalCampaignRevs - ancestry.length);

    let effects: Consequence[] = [];
    let actionType: ActionType;
    let payload: Record<string, unknown>;
    let seatId = selected ? gmSeat.id : actingSeat.id;
    let usedPath: 'ai_gm_two_phase' | 'fast_direct' = 'fast_direct';

    // Single-flight guard across intent proposal + atomic SQLite commit for identical action_id/commandId
    const flightKey = params.commandId
      ? `${campaign.id}:${branch.id}:${actingSeat.id}:${params.commandId}`
      : null;
    if (flightKey) {
      const inFlightCommit = this.pendingCommandCommits.get(flightKey);
      if (inFlightCommit) await inFlightCommit;
    }

    let resolveCommitGate: (() => void) | null = null;
    let rejectCommitGate: ((err: unknown) => void) | null = null;
    let ownsCommitGate = false;
    const ensureCommitGate = () => {
      if (!flightKey || ownsCommitGate) return;
      ownsCommitGate = true;
      const gate = new Promise<void>((res, rej) => {
        resolveCommitGate = res;
        rejectCommitGate = rej;
      });
      // Prevent unhandled rejection warning if no follower awaits this gate
      gate.catch(() => {});
      this.pendingCommandCommits.set(flightKey, gate);
    };
    const releaseCommitGate = (err?: unknown) => {
      if (!ownsCommitGate || !flightKey) return;
      ownsCommitGate = false;
      this.pendingCommandCommits.delete(flightKey);
      if (err !== undefined) {
        rejectCommitGate?.(err);
      } else {
        resolveCommitGate?.();
      }
      resolveCommitGate = null;
      rejectCommitGate = null;
    };

    let commitRes: ReturnType<Repository['commitCommandAtomic']>;
    try {
      const existingCommandRec = params.commandId ? this.repo.getCommandRecord(params.commandId) : null;
      if (existingCommandRec) {
        if (
          existingCommandRec.campaignId !== campaign.id ||
          existingCommandRec.branchId !== branch.id ||
          (!params.actionIdUsed && existingCommandRec.expectedRevisionId !== params.expectedRevisionId)
        ) {
          throw new RevisionConflictError(`commandId ${params.commandId} 与已提交命令上下文不一致`);
        }
        if (
          callerIsPlayerSeat &&
          existingCommandRec.seatId !== actingSeat.id
        ) {
          throw new ForbiddenError('无权访问其他席位的命令记录');
        }
        actionType = existingCommandRec.actionType as ActionType;
        payload = {};
        seatId = existingCommandRec.seatId;
      } else if (params.directCommand) {
        ensureCommitGate();
      actionType = params.directCommand.actionType;
      payload = { ...params.directCommand.payload };
      if (params.directCommand.seatRole === 'gm' || (isMapAction(actionType) && params.isGmAuthorized)) {
        if (!params.isGmAuthorized) {
          throw new ForbiddenError('玩家席位无权以 GM 身份提交命令');
        }
        seatId = gmSeat.id;
        if (actionType === 'SET_TACTICAL_MAP' && payload.reset === true && payload.usePresetDoors === true &&
            payload.doors === undefined && typeof payload.presetId === 'string' && Object.hasOwn(PRESET_DOORS, payload.presetId)) {
          payload.doors = PRESET_DOORS[payload.presetId];
          const hidden = PRIVATE_LIGHTS[payload.presetId];
          if (hidden && Array.isArray(payload.lights)) payload.lights = [...payload.lights, ...hidden];
          delete payload.usePresetDoors;
        }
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
            'UPDATE_SUMMARY',
            'ADVANCE_CLOCK',
            'UPDATE_NPC_ATTITUDE',
            'DRAW_DESTINY',
            'REVEAL_DESTINY_EVENT',
            'NUDGE_OMEN',
            'UPDATE_DIRECTOR_CONFIG',
            'ASSIGN_LOOP_SLICE',
            'SET_NARRATIVE_FILTER',
            'EMIT_TRUTH_BREACH',
            'MUTATE_CLUE_VERSION',
            'TOGGLE_SENSOR_ZONE'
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
          'BURN_LUCK',
          'SPEND_MOMENTUM',
          'RESOLVE_DESTINY_CHOICE',
          'INTERVENE_DESTINY',
          'USE_ITEM',
          'SUBMIT_DEDUCTION',
          'DEPOSIT_ANCHOR_ITEM',
          'CLAIM_ANCHOR_ITEM',
          'PUNCH_CLUE_CARD',
          'TRIGGER_ECHO_RESONANCE',
          'RELAY_PARTNER_RADIO'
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
      if (actionType === 'UPDATE_INVESTIGATOR') {
        const avatar = payload.avatarDataUrl;
        if (typeof avatar === 'string' && avatar.length > 0) {
          if (!avatar.startsWith('data:image/') || avatar.length > 2_500_000) {
            throw new ValidationFailedError('角色立绘仅支持 2.5MB 以内的图片 Data URL');
          }
        }
      }
      if (actionType === 'CHANGE_SCENE') {
        const bg = payload.backdropDataUrl;
        if (typeof bg === 'string' && bg.length > 0) {
          if (!bg.startsWith('data:image/') || bg.length > 3_500_000) {
            throw new ValidationFailedError('场景底图仅支持 3.5MB 以内的图片 Data URL');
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
      ensureCommitGate();
      const rawText = (params.input ?? '').trim();
      if (!rawText) throw new ValidationFailedError('行动内容不能为空');
      const parsed = parseSlashCommand(rawText, defaultActorId, campaign.rulesetPackId);

      if (parsed.kind === 'invalid') {
        throw new ValidationFailedError(parsed.error);
      } else if (parsed.kind === 'direct') {
        actionType = parsed.actionType;
        payload = parsed.payload;
        if (params.isGmAuthorized && (actionType === 'REVEAL_CLUE' || (actionType === 'ROLL_DICE' && payload.secret))) {
          seatId = gmSeat.id;
        }
        if (callerIsPlayerSeat && actionType === 'ROLL_DICE' && Boolean(payload.secret)) {
          throw new ForbiddenError('仅 GM 可投暗骰');
        }
      } else if (campaign.mode === 'tavern' || campaign.mode === 'human_gm') {
        actionType = 'SPEAK';
        payload = { actorId: defaultActorId, actorName: actingActorName, text: parsed.text };
      } else {
        // Path A: Natural language AI-GM Two-Phase Intent Proposal (GM audience)
        const activeSliceId = resolveActiveLoopSliceId(state, seatId, defaultActorId);
        const intent = prepareIntent(characterCard, loreEntries, state, defaultActorId, parsed.text, activeSliceId);
        const skipJudge = canSkipRedundantJudgeCall({
          isSingleModel: isSingleModelPreset(settings),
          hasAdapterOverride: Boolean(this.adapterOverride),
          hasLockedClues: intent.lockedClues.length > 0,
          hasDestination: Boolean(intent.destination),
          userInput: parsed.text
        });

        if (skipJudge) {
          actionType = 'SPEAK';
          payload = { actorId: defaultActorId, actorName: actingActorName, text: parsed.text };
        } else {
          usedPath = 'ai_gm_two_phase';
          const judgeLabel = '判定规则与检定条件中…';
          emit({ event: 'stage', data: { stage: 'judging', label: judgeLabel } });
          this.hub?.broadcastStageStatus(campaign.id, branch.id, 'judging', judgeLabel);

          const narMap = this.buildNarrationMap(branch.id, ancestry);
          const asyncSummary = this.resolveActiveAsyncSummary(branch.id, ancestry, allEvents);
          const gmCtx = assembleContext({
            intentInstruction: intent.instruction,
            campaign,
            projectedState: state,
            revisionChain: ancestry,
            allAncestryEvents: allEvents,
            activeNarrationsByRevision: narMap,
            loreEntries,
            characterCard,
            audience: 'gm',
            purpose: 'intent',
            tokenLimit: resolveContextWindowForRole(settings, 'gmIntent'),
            maxOutputTokens: Math.min(256, settings.maxOutputTokens),
            latestUserInput: parsed.text,
            userPersonaName: settings.userPersonaName,
            userPersonaDesc: settings.userPersonaDesc,
            asyncRollingSummary: asyncSummary,
            excludedCrossBranchCount,
            activeLoopSliceId: activeSliceId
          });

          let proposal: IntentProposal;
          const gmUrl = settings.gmIntentBaseUrl?.trim() || settings.baseUrl;
          const effectiveJudgeTimeoutMs =
            detectLocalRuntimeKind(gmUrl) !== null
              ? Math.max(this.judgeTimeoutMs, 45_000)
              : this.judgeTimeoutMs;
          const judgeGuard = createLinkedTimeoutSignal(params.signal, effectiveJudgeTimeoutMs);
          try {
            const judgePromise = adapters.gmIntent.proposeIntent({
              messages: gmCtx.messages,
              actorId: defaultActorId,
              availableSkills: intent.availableSkills,
              lockedClues: intent.lockedClues,
              destination: intent.destination,
              signal: judgeGuard.signal,
              userInput: parsed.text,
              temperature: settings.temperature,
              maxTokens: Math.min(256, settings.maxOutputTokens)
            });
            // Settle even if a third-party adapter ignores its abort signal.
            proposal = await Promise.race([
              judgePromise,
              new Promise<never>((_, reject) => {
                const signal = judgeGuard.signal;
                signal.throwIfAborted();
                signal.addEventListener('abort', () => reject(signal.reason), { once: true });
              })
            ]);
          } catch (err) {
            if (params.signal?.aborted) throw err;
            proposal = {
              actionType: 'SPEAK',
              payload: { actorId: defaultActorId, text: parsed.text }
            };
          } finally {
            judgeGuard.cleanup();
          }

          params.signal?.throwIfAborted();
          if (callerIsPlayerSeat && this.repo.getCampaign(campaign.id)?.activeBranchId !== branch.id) {
            throw new RevisionConflictError('主持人已切换时间线，请刷新后重试');
          }
          const result = intent.resolve(proposal);
          if (proposal.actionType === 'ATTEMPT_CHECK' && intent.availableSkills.includes(result.skill)) {
            actionType = 'ATTEMPT_CHECK';
            payload = { actorId: defaultActorId, skillName: result.skill, difficulty: result.difficulty, reason: parsed.text };
            effects = result.effects;
          } else if (proposal.actionType === 'SAN_CHECK' && campaign.rulesetPackId === 'coc7e-subset') {
            actionType = 'SAN_CHECK';
            payload = { actorId: defaultActorId, successLoss: '0', failureLoss: result.failureLoss ?? '1d6', reason: parsed.text };
            effects = result.effects;
          } else {
            actionType = 'SPEAK';
            payload = { actorId: defaultActorId, actorName: actingActorName, text: parsed.text };
            if (proposal.actionType === 'REVEAL_CLUE' || proposal.actionType === 'SPEAK') effects = result.effects;
          }
        }
      }
    }

      const commandId = params.commandId || `cmd_${randomUUID().slice(0, 12)}`;
      const cmd: Command = {
        commandId,
        campaignId: campaign.id,
        branchId: branch.id,
        expectedRevisionId: existingCommandRec?.expectedRevisionId ?? params.expectedRevisionId,
        seatId,
        actionType,
        payload
      };

      // Short atomic SQLite transaction (never holds DB lock across LLM streaming!)
      commitRes = this.repo.commitCommandAtomic(cmd, this.rng, effects);
      releaseCommitGate();
    } catch (err) {
      releaseCommitGate(err);
      if (usedPath === 'ai_gm_two_phase') {
        this.hub?.broadcastStageStatus(campaign.id, branch.id, 'idle');
      }
      throw err;
    }
    const responseAudience = isMapAction(actionType) && params.isGmAuthorized && params.directCommand?.seatRole === 'gm'
      ? 'gm' : 'player';
    const { visible: publicCommittedEvents } = filterEventsByLoopSlice(
      filterEventsByAudience(commitRes.events, responseAudience, actingSeat.id).visible,
      responseAudience === 'gm' ? undefined : resolveActiveLoopSliceId(commitRes.state, actingSeat.id)
    );
    const safePlayerState = projectWorldStateForAudience(commitRes.state, responseAudience, actingSeat.id);
    if (callerIsPlayerSeat && commitRes.idempotentHit && commitRes.revision.id !== branch.headRevisionId) {
      safePlayerState.tacticalMap = projectWorldStateForAudience(state, 'player', actingSeat.id).tacticalMap;
    }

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
        branchId: params.branchId,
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
      ...MAP_ACTIONS,
      'UPDATE_INVESTIGATOR',
      'BURN_LUCK',
      'REQUEST_CHECK',
      'SHARE_HANDOUT',
      'CHANGE_SCENE',
      'SET_INITIATIVE',
      'UPDATE_SUMMARY',
      'UPDATE_CONDITION',
      'GROW_SKILLS',
      'ADVANCE_CLOCK',
      'UPDATE_NPC_ATTITUDE',
      'DRAW_DESTINY',
      'SPEND_MOMENTUM',
      'NUDGE_OMEN',
      'UPDATE_DIRECTOR_CONFIG',
      'ASSIGN_LOOP_SLICE',
      'SET_NARRATIVE_FILTER',
      'EMIT_TRUTH_BREACH',
      'MUTATE_CLUE_VERSION',
      'TOGGLE_SENSOR_ZONE',
      'PUNCH_CLUE_CARD',
      'DEPOSIT_ANCHOR_ITEM',
      'CLAIM_ANCHOR_ITEM',
      'TRIGGER_ECHO_RESONANCE'
    ].includes(actionType);
    const skipAiNarratorForHumanGm =
      campaign.mode === 'human_gm';

    if (isSecretOnly || isScopedOnly || isTabletopStateOp || skipAiNarratorForHumanGm) {
      if (usedPath === 'ai_gm_two_phase') {
        this.hub?.broadcastStageStatus(campaign.id, branch.id, 'idle');
      }
      if (!commitRes.idempotentHit) {
        const targetSeatId = isScopedOnly ? (commitRes.events[0].visibleSeatId ?? null) : null;
        // A silent rewrite changes already published text. Refresh projections only.
        if (!isSecretOnly || actionType === 'MUTATE_CLUE_VERSION') {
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
          telemetry: null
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
          telemetry: null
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
          telemetry: null
        }
      });
      return;
    }

    // Build strictly isolated Public Narrator context AFTER commit (Invariant I-4)
    const updatedAncestry = this.repo.getRevisionAncestry(campaign.id, commitRes.revision.id);
    const updatedEvents = this.repo.getEventsForRevisions(updatedAncestry.map((r) => r.id));
    const narMap = this.buildNarrationMap(branch.id, updatedAncestry);
    const activeAsyncSummary = this.resolveActiveAsyncSummary(branch.id, updatedAncestry, updatedEvents);

    const narratingLabel =
      campaign.rulesetPackId === 'dnd5e-subset' ? '地下城主组织语言中…' : '守密人组织语言中…';
    emit({ event: 'stage', data: { stage: 'narrating', label: narratingLabel } });
    this.hub?.broadcastStageStatus(campaign.id, branch.id, 'narrating', narratingLabel);

    const updatedSliceId = resolveActiveLoopSliceId(commitRes.state, actingSeat.id, defaultActorId);
    const nf = commitRes.state.meta?.narrativeFilter;
    const narrativeFilterPrompt =
      nf?.enabled && nf.stagePrompts?.[nf.stage]
        ? `[元叙事叙述滤镜 · ${nf.personaName || '叙事中枢'} (${nf.stage})]\n${nf.stagePrompts[nf.stage]}`
        : null;

    const publicNarratorState = projectWorldStateForAudience(
      commitRes.state,
      'public_narrator',
      undefined,
      updatedSliceId
    );
    const baseNarratorLimit = resolveContextWindowForRole(settings, 'narrator');
    const buildNarratorCtx = (tokenLimit: number, extraSystemHint?: string) =>
      assembleContext({
        campaign,
        projectedState: publicNarratorState,
        revisionChain: updatedAncestry,
        allAncestryEvents: updatedEvents,
        activeNarrationsByRevision: narMap,
        loreEntries,
        characterCard,
        audience: 'public_narrator',
        purpose: 'narrate',
        tokenLimit,
        maxOutputTokens: settings.maxOutputTokens,
        customSystemPrompt: extraSystemHint
          ? [settings.customSystemPrompt, extraSystemHint].filter(Boolean).join('\n\n')
          : settings.customSystemPrompt,
        userPersonaName: settings.userPersonaName,
        userPersonaDesc: settings.userPersonaDesc,
        beginnerMode: params.beginnerMode,
        narrationLength: settings.narrationLength,
        narrationTone: settings.narrationTone,
        asyncRollingSummary: activeAsyncSummary,
        excludedCrossBranchCount,
        activeLoopSliceId: updatedSliceId,
        directorDirective: commitRes.state.director?.activeDirective ?? null,
        narrativeFilterPrompt
      });

    let finalTelemetry: ContextTelemetry | null = null;
    let finalChoices: AiSuggestedChoice[] = [];
    const generationPromise = (async (): Promise<Narration> => {
      const result = await this.generateResilientNarration({
        adapter: adapters.narrator,
        settings,
        campaign,
        baseTokenLimit: baseNarratorLimit,
        swipeIndex: 0,
        sceneChangedThisTurn: commitRes.events.some((e) => e.eventType === 'SCENE_CHANGED'),
        signal: params.signal,
        throwOnTerminalError: false,
        buildContext: buildNarratorCtx,
        onDelta: (delta) => {
          emit({ event: 'narration_delta', data: { delta } });
          this.hub?.broadcastNarrationDelta(campaign.id, branch.id, commitRes.revision.id, delta, null, commitRes.state, updatedSliceId);
        },
        onRetryStage: (label) => {
          emit({ event: 'stage', data: { stage: 'narrating', label, resetStream: true } });
          this.hub?.broadcastStageStatus(campaign.id, branch.id, 'narrating', label);
        }
      });
      finalTelemetry = result.telemetry;
      this.setTelemetry(campaign.id, result.telemetry);
      finalChoices =
        result.suggestedChoices.length >= 2
          ? result.suggestedChoices
          : buildReactiveChoicesFallback({
              projectedState: publicNarratorState,
              prose: result.content,
              rulesetPackId: campaign.rulesetPackId,
              lastEventTypes: publicCommittedEvents.map((e) => e.eventType)
            });
      this.setSuggestedChoices(campaign.id, branch.id, updatedSliceId, commitRes.revision.id, finalChoices);

      return this.repo.saveInitialNarration({
        campaignId: campaign.id,
        branchId: branch.id,
        revisionId: commitRes.revision.id,
        content: result.content,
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
      this.hub?.broadcastStageStatus(campaign.id, branch.id, 'idle');
    }

    if (this.repo.getCampaign(campaign.id)?.activeBranchId === branch.id) {
      this.hub?.broadcastRefresh(campaign.id, branch.id);
    }
    emit({
      event: 'done',
      data: {
        revision: commitRes.revision,
        narration: savedNarration,
        activeBranch: this.repo.getBranch(branch.id),
        autoForked: false,
        telemetry: callerIsPlayerSeat ? null : finalTelemetry,
        suggestedChoices: finalChoices
      }
    });

    // Strictly non-blocking background memory condensation after turn completion
    if (!params.signal?.aborted) {
      this.scheduleAsyncSummaryIfNeeded({
        campaignId: campaign.id,
        branchId: branch.id,
        anchorRevision: commitRes.revision,
        round: commitRes.state.round,
        settings,
        adapters
      });
    }
  }

  /**
   * Generates a new Swipe narration candidate on an existing Revision.
   * NEVER calls Ruleset.adjudicate or rolls dice — keeps committed dice faces & state 100% locked!
   */
  async swipeRevision(
    params: { campaignId: string; branchId: string; revisionId: string; beginnerMode?: boolean; signal?: AbortSignal },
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
    const narMap = this.buildNarrationMap(branch.id, ancestry);
    // Exclude existing narration on target rev so narrator generates a fresh candidate
    delete narMap[rev.id];

    const existingNarrations = this.repo.getNarrationsForRevision(rev.id);
    const totalCampaignRevs = this.repo.getAllCampaignRevisionsCount(campaign.id);
    const activeAsyncSummary = this.resolveActiveAsyncSummary(branch.id, ancestry, allEvents);

    const swipeLabel =
      campaign.rulesetPackId === 'dnd5e-subset' ? '地下城主重写旁白中…' : '守密人重写旁白中…';
    emit({ event: 'stage', data: { stage: 'narrating', label: swipeLabel } });

    const baseSwipeLimit = resolveContextWindowForRole(settings, 'narrator');
    const swipeCmdRec = rev.commandId ? this.repo.getCommandRecord(rev.commandId) : null;
    const swipeActorId = revEvents
      .map((e) => e.payload.actorId)
      .find((v): v is string => typeof v === 'string' && v.length > 0);
    const swipeSliceFromEvent = revEvents
      .map((e) => e.payload._loopSliceId)
      .find((v): v is string => typeof v === 'string' && v.length > 0);
    const swipeLoopSliceId =
      swipeSliceFromEvent ?? resolveActiveLoopSliceId(state, swipeCmdRec?.seatId, swipeActorId);
    const safeState = projectWorldStateForAudience(state, 'public_narrator', undefined, swipeLoopSliceId);
    const swipeNf = state.meta?.narrativeFilter;
    const swipeNarrativeFilterPrompt =
      swipeNf?.enabled && swipeNf.stagePrompts?.[swipeNf.stage]
        ? `[元叙事叙述滤镜 · ${swipeNf.personaName || '叙事中枢'} (${swipeNf.stage})]\n${swipeNf.stagePrompts[swipeNf.stage]}`
        : null;
    const swipeResult = await this.generateResilientNarration({
      adapter: adapters.narrator,
      settings,
      campaign,
      baseTokenLimit: baseSwipeLimit,
      swipeIndex: existingNarrations.length,
      sceneChangedThisTurn: revEvents.some((e) => e.eventType === 'SCENE_CHANGED'),
      signal: params.signal,
      throwOnTerminalError: true,
      buildContext: (tokenLimit, extraSystemHint) =>
        assembleContext({
          campaign,
          projectedState: safeState,
          revisionChain: ancestry,
          allAncestryEvents: allEvents,
          activeNarrationsByRevision: narMap,
          loreEntries,
          characterCard,
          audience: 'public_narrator',
          purpose: 'narrate',
          tokenLimit,
          maxOutputTokens: settings.maxOutputTokens,
          customSystemPrompt: extraSystemHint
            ? [settings.customSystemPrompt, extraSystemHint].filter(Boolean).join('\n\n')
            : settings.customSystemPrompt,
          userPersonaName: settings.userPersonaName,
          userPersonaDesc: settings.userPersonaDesc,
          beginnerMode: params.beginnerMode,
          narrationLength: settings.narrationLength,
          narrationTone: settings.narrationTone,
          asyncRollingSummary: activeAsyncSummary,
          excludedCrossBranchCount: Math.max(0, totalCampaignRevs - ancestry.length),
          activeLoopSliceId: swipeLoopSliceId,
          directorDirective: state.director?.activeDirective ?? null,
          narrativeFilterPrompt: swipeNarrativeFilterPrompt
        }),
      onDelta: (delta) => {
        emit({ event: 'narration_delta', data: { delta } });
      },
      onRetryStage: (label) => {
        emit({ event: 'stage', data: { stage: 'narrating', label, resetStream: true } });
      }
    });
    this.setTelemetry(campaign.id, swipeResult.telemetry);

    const saved = this.repo.attachSwipeNarration({
      campaignId: campaign.id,
      branchId: branch.id,
      revisionId: rev.id,
      content: swipeResult.content,
      modelId: adapters.narrator.modelId,
      audience: 'public'
    });
    const swipeChoices =
      swipeResult.suggestedChoices.length >= 2
        ? swipeResult.suggestedChoices
        : buildReactiveChoicesFallback({
            projectedState: safeState,
            prose: swipeResult.content,
            rulesetPackId: campaign.rulesetPackId,
            lastEventTypes: revEvents.filter((e) => e.visibility === 'public').map((e) => e.eventType)
          });
    this.setSuggestedChoices(campaign.id, saved.activeBranch.id, swipeLoopSliceId, rev.id, swipeChoices);
    this.hub?.broadcastRefresh(campaign.id, saved.activeBranch.id);

    emit({
      event: 'done',
      data: {
        revision: rev,
        narration: saved.narration,
        activeBranch: saved.activeBranch,
        autoForked: saved.autoForked,
        telemetry: swipeResult.telemetry,
        suggestedChoices: swipeChoices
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
      tokenLimit: resolveContextWindowForRole(settings, 'narrator'),
      maxOutputTokens: settings.maxOutputTokens,
      narrationLength: settings.narrationLength,
      narrationTone: settings.narrationTone,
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
    const cleanDraft = sanitizeNarrationText(stripThinkTags(rawDraft)).text;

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
      branchId: params.branchId,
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
      activeLoopSliceId: resolveActiveLoopSliceId(state),
      revisionChain: ancestry,
      allAncestryEvents: allEvents,
      activeNarrationsByRevision: narMap,
      loreEntries,
      characterCard,
      audience: 'public_narrator',
      purpose: 'narrate',
      tokenLimit: resolveContextWindowForRole(settings, 'narrator'),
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
      branchId: params.branchId,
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
        projectedState: projectWorldStateForAudience(state, 'public_narrator', undefined, state.meta?.loopSlice?.enabled ? 'shared' : undefined),
        activeLoopSliceId: state.meta?.loopSlice?.enabled ? 'shared' : undefined,
        revisionChain: ancestry,
        allAncestryEvents: allEvents,
        activeNarrationsByRevision: narMap,
        loreEntries,
        characterCard,
        audience: 'public_narrator',
        purpose: 'narrate',
        tokenLimit: resolveContextWindowForRole(settings, 'narrator'),
        maxOutputTokens: Math.min(500, settings.maxOutputTokens),
        latestUserInput:
          '[长团剧情纪要请求] 请基于以上公开线索、已确认正史与最近回合，提炼一份 150-250 字的紧凑客观前情纪要（严禁剧透未公开设定）。'
      });

      summary = sanitizeNarrationText(
        stripThinkTags(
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
        )
      ).text;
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
      branchId: params.branchId,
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

    const guest = audience === 'player' && Boolean(viewerSeatId);
    if (guest && branchIdParam && branchIdParam !== campaign.activeBranchId) {
      throw new ForbiddenError('访客只能查看当前活跃时间线');
    }
    const branches = this.repo.getBranches(campaign.id).filter(b => !guest || b.id === campaign.activeBranchId);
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
    const sliceId = audience === 'gm' ? undefined : resolveActiveLoopSliceId(state, effectiveSeatId);
    const { visible: visibleEvents, foreignRevisions } = filterEventsByLoopSlice(
      filterEventsByAudience(allEvents, audience, effectiveSeatId).visible, sliceId
    );

    const revealedIds = new Set<string>();
    // IDs are collected only after seat-scoped filtering.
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
      if (ev.eventType === 'DEDUCTION_SOLVED' && typeof ev.payload.unlockClueId === 'string' && ev.payload.unlockClueId) {
        const cid = ev.payload.unlockClueId;
        revealedIds.add(cid);
        if (!visibleClueMap.has(cid) || visibleClueMap.get(cid)?.visibleSeatId) {
          visibleClueMap.set(cid, {
            id: cid,
            title: String(ev.payload.unlockClueTitle || '被推理揭开的线索'),
            summary: String(ev.payload.unlockClueSummary || ev.payload.summary || ''),
            visibleSeatId: null
          });
        }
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
        : allLore.filter((l) => l.enabled && (l.visibility === 'public' || (l.unlockClueId && revealedIds.has(l.unlockClueId))));

    const projectedState = projectWorldStateForAudience(state, audience, effectiveSeatId);
    if (audience !== 'gm') {
      const stateClueById = new Map(projectedState.discoveredClues.map((c) => [c.id, c]));
      projectedState.discoveredClues = Array.from(visibleClueMap.values()).map((c) => {
        const live = stateClueById.get(c.id);
        return live
          ? { ...c, title: live.title, summary: live.summary, ...(live.loopSliceId ? { loopSliceId: live.loopSliceId } : {}) }
          : c;
      });
      projectedState.handouts = Array.from(visibleHandoutMap.values());
    }

    const safeCharacter =
      character && audience !== 'gm' ? { ...character, rawExtensions: undefined } : character;

    // Spoiler-free exploration location graph (Invariant I-4: strips gmNotes & lockedByClueId for players)
    const visitedLocNames = new Set<string>([projectedState.scene.location]);
    for (const ev of visibleEvents) {
      if (ev.eventType === 'SCENE_CHANGED' && typeof ev.payload.location === 'string') {
        visitedLocNames.add(ev.payload.location);
      }
    }
    const rawLocations = moduleDetails(character).locations;
    const explorationLocations: PublicLocationNode[] = rawLocations.map((loc) => {
      const locked = Boolean(loc.lockedByClueId && !revealedIds.has(loc.lockedByClueId));
      const current = projectedState.scene.location === loc.name;
      const visible = audience === 'gm' || !locked || current;
      const override = state.meta?.blindZone?.sensorOfflineByLocation[loc.id];
      if (visible && audience !== 'gm' && projectedState.meta?.blindZone && override !== undefined) {
        projectedState.meta.blindZone.sensorOfflineByLocation[loc.id] = override;
      }
      return {
        id: loc.id,
        name: loc.name,
        publicDescription:
          audience !== 'gm' && locked ? '此区域暂未解锁，需要更多调查线索才能进入。' : loc.publicDescription,
        connectedTo: [...(loc.connectedTo ?? [])],
        locked,
        visited: visitedLocNames.has(loc.name),
        current,
        ...(visible && (override ?? loc.sensorOffline) ? { sensorOffline: true } : {})
      };
    });

    const choices = this.repo.getBranchNarrationChoices(activeBranch.id);
    const edits = this.repo.getTextEdits(activeBranch.id);
    const narrations = this.repo.getNarrationsByRevision(ancestry.map(r => r.id), edits);
    const byRevision = new Map<string, typeof visibleEvents>();
    for (const e of visibleEvents) {
      if (e.eventType === 'DIRECTOR_UPDATED' || e.eventType === 'DIRECTOR_CONFIG_UPDATED') continue;
      const group = byRevision.get(e.revisionId) ?? [];
      group.push(edits.has(e.id) ? { ...e, payload: { ...e.payload, text: edits.get(e.id) } } : e);
      byRevision.set(e.revisionId, group);
    }
    const timeline = ancestry
      .map((rev) => {
        const revEvents = byRevision.get(rev.id) ?? [];
        const rawNars = sliceId && (!revEvents.length || foreignRevisions.has(rev.id))
          ? [] : narrations.get(rev.id) ?? [];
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

    const isTutorial = Boolean(
      character?.rawExtensions && (character.rawExtensions as Record<string, unknown>).moduleId === 'mod_tutorial_watch'
    );

    return {
      campaign,
      branches,
      activeBranch,
      seats: audience === 'gm' ? seats : seats.map(({ roleHint: _roleHint, ...seat }) => seat),
      character: safeCharacter,
      loreEntries: visibleLore,
      projectedState,
      timeline,
      explorationLocations,
      isTutorial,
      activePoll: this.hub?.getPoll(campaign.id, activeBranch.id) ?? null,
      pendingAssists: this.hub?.getAssists(campaign.id, activeBranch.id) ?? [],
      oocMessages: this.hub?.getOocMessages(campaign.id) ?? [],
      turnSpotlight: this.hub?.getTurnSpotlight(campaign.id, activeBranch.id) ?? null,
      onlineMembers: this.hub?.getOnlineMembers(campaign.id) ?? [],
      blindZoneMessages: audience === 'public_narrator' ? [] : this.hub?.getBlindZoneMessages(campaign.id, activeBranch.id) ?? [],
      suggestedChoices: this.getSuggestedChoices(activeBranch.id, sliceId, activeBranch.headRevisionId),
      lastTelemetry: audience === 'gm' ? this.getLastTelemetry(campaign.id) : null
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
          } else if (ev.eventType === 'DEDUCTION_SOLVED') {
            lines.push('> **推理成立**：' + p.title + ' —— ' + p.summary);
            if (p.unlockClueId) lines.push('> **线索**：' + (p.unlockClueTitle || '被推理揭开的线索') + ' —— ' + (p.unlockClueSummary || p.summary));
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
          } else if (ev.eventType === 'COC_COMBAT_RESOLVED') {
            lines.push(
              `> ⚔️ **CoC 对抗**：${String(p.actorName)}（${String(p.attackSkill)} ${String(p.attackRoll)}/${String(p.attackTier)}）→ ${String(p.targetName)} · ${p.winner === 'attacker' ? `命中，伤害 ${String(p.damage)}` : p.winner === 'defender' ? (p.defenseMode === 'fight_back' ? `反击命中，伤害 ${String(p.damage)}` : '被闪避') : '未命中'}${p.majorWoundTriggered ? '【重伤】' : ''}`
            );
          } else if (ev.eventType === 'DND_ATTACK_RESOLVED') {
            lines.push(
              `> ⚔️ **D&D 攻击**：${String(p.actorName)}「${String(p.attackName)}」→ ${String(p.targetName)}(AC ${String(p.targetAc)}) · 1d20(${String(p.roll)})+${String(p.attackBonus)}=${String(p.total)} · ${p.hit ? `${p.critical ? '暴击' : ''}命中，伤害 ${String(p.damage)}` : '未命中'}`
            );
          } else if (ev.eventType === 'SAVING_THROW_RESOLVED') {
            lines.push(
              `> 🛡️ **豁免**：${String(p.actorName)} ${String(p.ability)}豁免 ${String(p.total)} vs DC ${String(p.dc)} (${p.success ? '成功' : '失败'})`
            );
          } else if (ev.eventType === 'SPELL_CAST') {
            lines.push(
              `> ✨ **施法**：${String(p.actorName)} 施放 ${Number(p.slotLevel) === 0 ? '戏法' : `${String(p.slotLevel)}环`}「${String(p.spellName)}」`
            );
          } else if (ev.eventType === 'DEATH_SAVE_RESOLVED') {
            lines.push(`> 💀 **死亡豁免**：${String(p.actorName)} 1d20=${String(p.roll)} (${String(p.outcome)})`);
          } else if (ev.eventType === 'HEALING_APPLIED') {
            lines.push(`> 🩹 **治疗**：${String(p.actorName)} → ${String(p.targetName)} (+${String(p.amount)} HP)`);
          } else if (ev.eventType === 'REST_TAKEN') {
            lines.push(`> ⛺ **休整**：${String(p.actorName)} 完成${p.kind === 'long' ? '长休' : '短休'} (+${String(p.hpRestored ?? 0)} HP)`);
          } else if (ev.eventType === 'SKILLS_GROWN') {
            lines.push(`> 📈 **幕间成长**：${String(p.actorName)} 完成技能成长`);
          } else if (ev.eventType === 'DESTINY_CARD_DRAWN' || ev.eventType === 'DESTINY_REVEALED') {
            lines.push(`> 🃏 **命运事件卡**：【${String(p.title)}】${String(p.summary ?? '')}`);
          } else if (ev.eventType === 'MOMENTUM_SPENT') {
            lines.push(`> 🔥 **燃放势头**：${String(p.actorName)} 消耗 1 点团队势头（${String(p.purpose ?? '强化检定')}）`);
          } else if (ev.eventType === 'TRUTH_BREACH_DETECTED') {
            lines.push(`> 🟥 **底层物理校验**：${String(p.title)} —— ${String(p.message)}`);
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

      const directorLog = audience === 'gm' ? (view.projectedState.director?.history ?? []) : [];
      if (directorLog.length > 0) {
        lines.push('## 隐形导演介入日志 (AI Director)', '');
        for (const h of directorLog) {
          lines.push(`- 回合 ${h.round} · ${h.fromTier} -> ${h.toTier} · ${h.reason}（${h.levers.join('；')}）`);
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
          if (ev.eventType === 'DEDUCTION_SOLVED') {
            const clue = p.unlockClueId ? ' · 线索：' + (p.unlockClueTitle || '被推理揭开的线索') + ' —— ' + (p.unlockClueSummary || p.summary) : '';
            return '<div class="badge clue">推理成立：' + escapeHtml(String(p.title) + ' —— ' + p.summary + clue) + '</div>';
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
          if (ev.eventType === 'DESTINY_CARD_DRAWN' || ev.eventType === 'DESTINY_REVEALED') {
            return `<div class="badge warn">🃏 <b>命运事件卡 · ${escapeHtml(String(p.title ?? ''))}</b> — ${escapeHtml(String(p.summary ?? ''))}</div>`;
          }
          if (ev.eventType === 'MOMENTUM_SPENT') {
            return `<div class="badge ok">🔥 <b>燃放势头</b> · ${escapeHtml(String(p.actorName ?? ''))} 消耗 1 点团队势头（${escapeHtml(String(p.purpose ?? '获得奖励骰/优势'))}）</div>`;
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

    const visibleTimelineEvents = view.timeline.flatMap((t) => t.events);
    const recap = buildSessionRecap(visibleTimelineEvents, view.projectedState);
    const recapAwardsHtml =
      recap.awards.length > 0
        ? `<section class="recap"><div class="recap-head">🏆 本场结团称号与数据统计（检定 ${recap.totals.checks} 次 · 成功 ${recap.totals.successes} 次 · 大成功 ${recap.totals.criticals} · 线索 ${recap.totals.cluesFound} 条）</div><div class="awards">${recap.awards
            .map(
              (a) =>
                `<div class="award"><div class="award-title">${escapeHtml(a.badge)} ${escapeHtml(a.title)} · <b>${escapeHtml(a.actorName)}</b></div><div class="award-meta">${escapeHtml(a.metric)} — ${escapeHtml(a.summary)}</div></div>`
            )
            .join('')}</div></section>`
        : '';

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
  .recap { background: #1d1914; border: 1px solid #6b5332; border-radius: 14px; padding: 14px 16px; margin-bottom: 24px; }
  .recap-head { font-size: 13px; font-weight: 700; color: #e2b874; margin-bottom: 10px; }
  .awards { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 10px; }
  .award { background: #15120f; border: 1px solid #352f28; border-radius: 10px; padding: 8px 10px; }
  .award-title { font-size: 13px; color: #f1ece2; }
  .award-meta { font-size: 12px; color: #a79e90; margin-top: 2px; }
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
    ${recapAwardsHtml}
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
