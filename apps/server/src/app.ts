import { existsSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { dirname, join } from 'node:path';
import { createHash, randomUUID, timingSafeEqual } from 'node:crypto';
import cors from '@fastify/cors';
import fastifyStatic from '@fastify/static';
import websocket from '@fastify/websocket';
import Fastify, { type FastifyInstance, type FastifyRequest } from 'fastify';
import mammoth from 'mammoth';
import {
  ActionTypeSchema,
  isMapAction,
  CampaignModeSchema,
  CampaignPlayStyleSchema,
  DeductionDifficultySchema,
  DEMO_COC_INVESTIGATOR,
  InvestigatorStateSchema,
  LiveDiceSource,
  LlmSettingsSchema,
  LoreEntryInputSchema,
  ModulePackSchema,
  TUTORIAL_MODULE_PACK,
  classifyLlmConnectionError,
  expandRoleplayMacros,
  generateCoc7eInvestigator,
  generateDnd5eHero,
  importCharacterCard,
  importWorldInfoJson,
  isCurrentLocationSensorOffline,
  listRulesetPacks,
  moduleDetails,
  parseMarkdownScenario,
  sanitizeApiKey,
  sanitizeBaseUrl,
  sanitizeDiagnosticsPayload,
  sanitizeLlmSettingsInput,
  serializeModuleToMarkdown,
  validateModulePack
} from '@tavern/core';
import type { AudienceScope, DiceSource, InvestigatorState, ModulePack } from '@tavern/core';
import { z } from 'zod';
import { checkpointSqlite, openSqlite } from './db/connection.js';
import { NotFoundError, Repository, RevisionConflictError, ValidationFailedError, ForbiddenError } from './db/repository.js';
import { initSchema } from './db/schema.js';
import { ARCHIVE_MAX_COMPRESSED_BYTES, exportCampaignArchive, importCampaignArchive } from './db/archive.js';
import { TurnOrchestrator, type SsePacket, type TurnOrchestratorOptions } from './engine/orchestrator.js';
import { matchesImage } from './image-asset.js';
import type { LlmAdapter } from './llm/adapter.js';
import { resolveAdapters } from './llm/factory.js';
import { collectSafeModelAdvisories, isEmbeddingModelId, isVisionModelId } from './llm/quality.js';
import { getLlmTransportMetrics } from './llm/resilience.js';
import { RealtimeHub, type RealtimeHubOptions, type RoomConnection } from './realtime/hub.js';
import { extractActionId, RoomIdempotencyCache } from './realtime/idempotency.js';
import { QuickTunnelManager, type TunnelStatus } from './realtime/tunnel.js';

// SQLite command IDs share a global primary key across campaigns and operations.
function actionCommandId(...scope: string[]): string {
  return 'action:' + createHash('sha256').update(JSON.stringify(scope)).digest('hex');
}

export interface RuntimeNetworkState {
  host: string;
  port: number;
  staticUiReady: boolean;
}

export interface CreateAppOptions {
  dbPath: string;
  staticDir?: string;
  rng?: DiceSource;
  adapterOverride?: { narrator: LlmAdapter; gmIntent: LlmAdapter };
  tunnelOverride?: Pick<QuickTunnelManager, 'getStatus' | 'installBinary' | 'start' | 'stop'>;
  hubOptions?: RealtimeHubOptions;
  orchestratorOptions?: TurnOrchestratorOptions;
  joinRateLimitPerMin?: number;
  gmToken?: string;
  runtimeInfo?: RuntimeNetworkState;
}

class SlidingRateLimiter {
  private readonly buckets = new Map<string, number[]>();

  consume(key: string, limit: number, windowMs = 60_000): { allowed: boolean; retryAfterSec: number } {
    const now = Date.now();
    const cutoff = now - windowMs;
    const prev = this.buckets.get(key) ?? [];
    const recent = prev.filter((ts) => ts > cutoff);
    if (recent.length >= limit) {
      const oldest = recent[0] ?? now;
      const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
      this.buckets.set(key, recent);
      return { allowed: false, retryAfterSec };
    }
    recent.push(now);
    this.buckets.set(key, recent);
    if (this.buckets.size > 500) {
      const oldestKey = this.buckets.keys().next().value;
      if (oldestKey !== undefined) this.buckets.delete(oldestKey);
    }
    return { allowed: true, retryAfterSec: 0 };
  }
}

class RateLimitError extends Error {
  readonly statusCode = 429;
  constructor(
    message: string,
    public readonly retryAfterSec: number
  ) {
    super(message);
    this.name = 'RateLimitError';
  }
}

class AuthError extends Error {
  constructor(
    public readonly statusCode: 401 | 403,
    message: string
  ) {
    super(message);
    this.name = 'AuthError';
  }
}

interface CallerContext {
  kind: 'host' | 'gm' | 'seat';
  isHost: boolean;
  isGmAuthorized: boolean;
  seatId?: string;
  playerName: string;
  campaignId?: string;
}

function isLoopbackIp(ip?: string): boolean {
  return ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1';
}

function hasProxyHeaders(req: FastifyRequest): boolean {
  return Boolean(
    req.headers['x-forwarded-for'] ||
      req.headers.forwarded ||
      req.headers['cf-connecting-ip'] ||
      req.headers['x-real-ip']
  );
}

function isAllowedOrigin(origin: string | undefined, hostHeader: string | undefined): boolean {
  if (!origin) return true;
  if (origin === 'tauri://localhost' || origin === 'http://tauri.localhost' || origin === 'https://tauri.localhost') {
    return true;
  }
  try {
    const parsed = new URL(origin);
    if (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1' || parsed.hostname === '[::1]') {
      return true;
    }
    if (hostHeader && parsed.host.toLowerCase() === hostHeader.toLowerCase()) {
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

function decodeHtmlEntities(raw: string): string {
  return raw
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");
}

function htmlToScenarioMarkdown(html: string): string {
  const withHeadings = html
    .replace(/<h1[^>]*>([\s\S]*?)<\/h1>/gi, (_, t) => `\n# ${t.replace(/<[^>]+>/g, '').trim()}\n`)
    .replace(/<h2[^>]*>([\s\S]*?)<\/h2>/gi, (_, t) => `\n## ${t.replace(/<[^>]+>/g, '').trim()}\n`)
    .replace(/<h[3-6][^>]*>([\s\S]*?)<\/h[3-6]>/gi, (_, t) => `\n### ${t.replace(/<[^>]+>/g, '').trim()}\n`)
    .replace(/<\/(p|div|li|tr|blockquote)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '');

  return decodeHtmlEntities(withHeadings)
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function isTailscaleCgnat(ip: string): boolean {
  const parts = ip.split('.').map(Number);
  return parts.length === 4 && parts[0] === 100 && parts[1] >= 64 && parts[1] <= 127;
}

function collectNetworkUrls(host: string, port: number) {
  const lanUrls: string[] = [];
  const virtualLanUrls: string[] = [];
  const interfaces = networkInterfaces();
  for (const entries of Object.values(interfaces)) {
    for (const info of entries ?? []) {
      if (info.family !== 'IPv4' || info.internal) continue;
      const url = `http://${info.address}:${port}`;
      if (isTailscaleCgnat(info.address)) {
        virtualLanUrls.push(url);
      } else {
        lanUrls.push(url);
      }
    }
  }
  return {
    host,
    port,
    isLanEnabled: host === '0.0.0.0' || host === '::',
    lanUrls,
    virtualLanUrls
  };
}

function formatSse(pkt: SsePacket): string {
  return `event: ${pkt.event}\ndata: ${JSON.stringify(pkt.data)}\n\n`;
}

export async function createServerApp(options: CreateAppOptions): Promise<{
  app: FastifyInstance;
  repo: Repository;
  orchestrator: TurnOrchestrator;
  hub: RealtimeHub;
}> {
  const db = openSqlite(options.dbPath);
  initSchema(db);

  const repo = new Repository(db, options.rng);
  repo.ensureDemoSeed();

  const hub = new RealtimeHub(options.hubOptions);
  const httpIdempotency = new RoomIdempotencyCache<unknown>();
  const joinLimiter = new SlidingRateLimiter();
  const startedAtMs = Date.now();
  const tunnelDataDir = options.dbPath === ':memory:' ? process.cwd() : dirname(options.dbPath);
  const tunnel = options.tunnelOverride ?? new QuickTunnelManager(tunnelDataDir);
  const orchestrator = new TurnOrchestrator(
    repo,
    options.rng,
    options.adapterOverride,
    hub,
    options.orchestratorOptions
  );
  const app = Fastify({ logger: false, bodyLimit: 12 * 1024 * 1024 });

  const staticUiReady = Boolean(options.staticDir && existsSync(join(options.staticDir, 'index.html')));
  const runtimeInfo: RuntimeNetworkState = options.runtimeInfo ?? {
    host: '127.0.0.1',
    port: 3456,
    staticUiReady
  };
  runtimeInfo.staticUiReady = staticUiReady;

  await app.register(cors, {
    delegator: (req, cb) => {
      const origin = typeof req.headers.origin === 'string' ? req.headers.origin : undefined;
      const hostHeader = typeof req.headers.host === 'string' ? req.headers.host : undefined;
      cb(null, {
        origin: isAllowedOrigin(origin, hostHeader),
        methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'x-seat-token', 'x-gm-token', 'x-action-id', 'x-display-code']
      });
    }
  });
  await app.register(websocket);

  app.addHook('onRequest', async (req, reply) => {
    const origin = typeof req.headers.origin === 'string' ? req.headers.origin : undefined;
    const hostHeader = typeof req.headers.host === 'string' ? req.headers.host : undefined;
    if (origin && !isAllowedOrigin(origin, hostHeader)) {
      return reply.status(403).send({ error: `拒绝未授权跨域请求 Origin: ${origin}` });
    }
  });

  app.addHook('onSend', async (_req, reply, payload) => {
    reply.header('X-Content-Type-Options', 'nosniff');
    reply.header('Referrer-Policy', 'no-referrer');
    reply.header('X-Frame-Options', 'SAMEORIGIN');
    return payload;
  });

  function resolveCaller(
    req: FastifyRequest,
    campaignId?: string,
    queryOverride?: { token?: string; gmToken?: string }
  ): CallerContext {
    const seatToken =
      (typeof req.headers['x-seat-token'] === 'string' ? req.headers['x-seat-token'] : undefined) ??
      queryOverride?.token;
    const gmTokenHeader =
      (typeof req.headers['x-gm-token'] === 'string' ? req.headers['x-gm-token'] : undefined) ??
      queryOverride?.gmToken;

    if (seatToken) {
      const resolved = repo.resolveSeatToken(seatToken);
      if (!resolved) throw new AuthError(401, '无效的席位令牌');
      if (campaignId && resolved.campaignId !== campaignId) throw new AuthError(403, '席位不属于该战役');
      return {
        kind: 'seat',
        isHost: false,
        isGmAuthorized: resolved.seat.role === 'gm',
        seatId: resolved.seatId,
        playerName: resolved.playerName,
        campaignId: resolved.campaignId
      };
    }

    if (gmTokenHeader) {
      if (options.gmToken && gmTokenHeader === options.gmToken) {
        return { kind: 'gm', isHost: true, isGmAuthorized: true, playerName: '守密人 (KP)', campaignId };
      }
      if (campaignId && repo.getCampaignRoom(campaignId).gmToken === gmTokenHeader) {
        return { kind: 'gm', isHost: false, isGmAuthorized: true, playerName: '守密人 (KP)', campaignId };
      }
      throw new AuthError(401, '无效的 GM 口令');
    }

    if (isLoopbackIp(req.ip) && !hasProxyHeaders(req)) {
      return {
        kind: 'host',
        isHost: true,
        isGmAuthorized: !options.gmToken,
        playerName: '房主'
      };
    }

    throw new AuthError(401, '远程访客请先通过房间邀请码加入');
  }

  function assertHost(req: FastifyRequest): CallerContext {
    const caller = resolveCaller(req);
    if (!caller.isHost) {
      throw new AuthError(403, '仅本机房主可执行该操作');
    }
    return caller;
  }

  async function requireHost(req: FastifyRequest): Promise<void> {
    assertHost(req);
  }

  app.setErrorHandler((err, _req, reply) => {
    if (err instanceof RateLimitError) {
      reply.header('Retry-After', String(err.retryAfterSec));
      return reply.status(429).send({ error: err.message });
    }
    if (
      err instanceof AuthError ||
      err instanceof ForbiddenError ||
      err instanceof RevisionConflictError ||
      err instanceof ValidationFailedError ||
      err instanceof NotFoundError
    ) {
      return reply.status(err.statusCode).send({ error: err.message });
    }
    if (err instanceof z.ZodError) {
      return reply.status(400).send({ error: err.issues.map((i) => i.message).join('; ') });
    }
    const { statusCode: status = 500, code } = err as { statusCode?: number; code?: string };
    if (code === 'FST_ERR_CTP_INVALID_JSON_BODY' || code === 'FST_ERR_CTP_EMPTY_JSON_BODY') {
      return reply.status(400).send({ error: '请求 JSON 格式无效' });
    }
    if (code === 'FST_ERR_CTP_BODY_TOO_LARGE') {
      return reply.status(413).send({ error: '上传文件体积超出限制，已安全中止导入，现有数据未受影响。' });
    }
    if (status >= 500) return reply.status(status).send({ error: '服务端处理请求失败' });
    return reply.status(status).send({ error: err instanceof Error ? err.message : '未知服务端错误' });
  });

  app.get('/api/health', async () => ({
    ok: true,
    version: '1.2.0',
    uptimeSec: Math.round((Date.now() - startedAtMs) / 1000),
    sqliteWal: true,
    rulesets: listRulesetPacks().map((r) => r.manifest)
  }));

  app.get('/api/health/metrics', async (req) => {
    assertHost(req);
    return {
      ok: true,
      uptimeSec: Math.round((Date.now() - startedAtMs) / 1000),
      memoryRssMb: Math.round((process.memoryUsage().rss / (1024 * 1024)) * 10) / 10,
      storage: repo.getStorageMetrics(),
      integrity: repo.verifyDatabaseIntegrity(),
      realtime: hub.getHubMetrics(),
      llmTransport: getLlmTransportMetrics()
    };
  });

  app.get('/api/network-info', async (req) => {
    assertHost(req);
    const reqHost = req.headers.host;
    const headerPort = reqHost && reqHost.includes(':') ? Number(reqHost.split(':')[1]) : NaN;
    const effectivePort = Number.isFinite(headerPort) && headerPort > 0 ? headerPort : runtimeInfo.port;
    return {
      ...collectNetworkUrls(runtimeInfo.host, effectivePort),
      staticUiReady: runtimeInfo.staticUiReady,
      tunnel: tunnel.getStatus()
    };
  });

  app.post('/api/network/tunnel/install', async (req) => {
    assertHost(req);
    const status: TunnelStatus = await tunnel.installBinary();
    return { tunnel: status };
  });

  app.post('/api/network/tunnel/start', async (req) => {
    assertHost(req);
    const reqHost = req.headers.host;
    const headerPort = reqHost && reqHost.includes(':') ? Number(reqHost.split(':')[1]) : NaN;
    const effectivePort = Number.isFinite(headerPort) && headerPort > 0 ? headerPort : runtimeInfo.port;
    const status: TunnelStatus = await tunnel.start(effectivePort);
    return { tunnel: status };
  });

  app.post('/api/network/tunnel/stop', async (req) => {
    assertHost(req);
    const status: TunnelStatus = tunnel.stop();
    return { tunnel: status };
  });

  // Global Cross-Campaign Character Roster Archive
  app.get('/api/roster', async (req) => {
    assertHost(req);
    const q = req.query as { rulesetPackId?: string };
    return { characters: repo.listRosterCharacters(q.rulesetPackId || undefined) };
  });

  app.post('/api/roster', async (req) => {
    assertHost(req);
    const Body = z.object({
      id: z.string().optional(),
      rulesetPackId: z.enum(['coc7e-subset', 'dnd5e-subset']),
      investigator: InvestigatorStateSchema,
      sourceCampaignName: z.string().max(120).nullable().optional()
    });
    const b = Body.parse(req.body);
    if (
      typeof b.investigator.avatarDataUrl === 'string' &&
      b.investigator.avatarDataUrl.length > 0 &&
      !b.investigator.avatarDataUrl.startsWith('data:image/')
    ) {
      throw new ValidationFailedError('角色立绘仅支持图片 Data URL');
    }
    const character = repo.saveRosterCharacter(b);
    return { character };
  });

  app.delete('/api/roster/:rosterId', async (req) => {
    assertHost(req);
    const { rosterId } = req.params as { rosterId: string };
    repo.deleteRosterCharacter(rosterId);
    return { ok: true };
  });

  app.post('/api/campaigns/:id/roster/import', async (req, reply) => {
    assertHost(req);
    const { id } = req.params as { id: string };
    const Body = z.object({ rosterId: z.string().min(1) });
    const b = Body.parse(req.body);
    const actionId = extractActionId(req.body, req.headers['x-action-id']);
    const run = async () => {
      const camp = repo.getCampaign(id);
      if (!camp) throw new NotFoundError(`找不到战役: ${id}`);
      const saved = repo.getRosterCharacter(b.rosterId);
      if (!saved) throw new NotFoundError(`找不到档案库角色: ${b.rosterId}`);
      if (saved.rulesetPackId !== camp.rulesetPackId) {
        throw new ValidationFailedError(
          `规则体系不匹配：角色「${saved.name}」属于 ${saved.rulesetPackId}，无法导入 ${camp.rulesetPackId} 战役`
        );
      }
      const branch = repo.getBranch(camp.activeBranchId)!;
      const gmSeat = repo.getSeats(id).find((s) => s.role === 'gm') ?? repo.getSeats(id)[0];
      const importedInv: InvestigatorState = {
        ...structuredClone(saved.investigator),
        id: `${camp.rulesetPackId === 'dnd5e-subset' ? 'hero' : 'inv'}_roster_${randomUUID().slice(0, 6)}`,
        isEnemy: false
      };
      const commitRes = repo.commitCommandAtomic({
        commandId: actionId ? actionCommandId('roster', id, actionId) : `cmd_roster_${randomUUID().slice(0, 10)}`,
        campaignId: camp.id,
        branchId: branch.id,
        expectedRevisionId: branch.headRevisionId,
        seatId: gmSeat.id,
        actionType: 'ADD_INVESTIGATOR',
        payload: { investigator: importedInv }
      });
      if (!commitRes.idempotentHit) {
        hub.broadcastHeadUpdated(camp.id, branch.id, commitRes.revision.id);
        hub.broadcastAdjudicated(camp.id, {
          branchId: branch.id,
          revision: commitRes.revision,
          events: commitRes.events,
          state: commitRes.state
        });
        hub.broadcastRefresh(camp.id, branch.id);
      }
      return { investigator: importedInv, revision: commitRes.revision };
    };
    if (!actionId) return run();
    const { value, replayed } = await httpIdempotency.runOnce(id, `roster_import:${actionId}`, run);
    if (replayed) reply.header('x-idempotent-replay', 'true');
    return value;
  });

  function isMatchingDisplayCode(campaignId: string, candidate?: string): boolean {
    if (!candidate) return false;
    const clean = candidate.trim().toUpperCase();
    if (!clean) return false;
    try {
      const room = repo.getCampaignRoom(campaignId);
      const a = createHash('sha256').update(clean).digest();
      const b = createHash('sha256').update(room.roomCode.trim().toUpperCase()).digest();
      return timingSafeEqual(a, b);
    } catch {
      return false;
    }
  }

  // Public room preview, display lookup & join endpoints for classmates on LAN / Virtual LAN
  app.get('/api/rooms/preview', async (req) => {
    const q = req.query as { code?: string };
    if (!q.code) throw new ValidationFailedError('缺少房间邀请码 code');
    return repo.getRoomPreviewByCode(q.code);
  });

  app.get('/api/rooms/display', async (req) => {
    const remoteIp = req.ip || 'unknown';
    const isLocal = isLoopbackIp(remoteIp) && !hasProxyHeaders(req);
    const limit = options.joinRateLimitPerMin ?? (isLocal ? 120 : 30);
    const gate = joinLimiter.consume(`display:${remoteIp}`, limit);
    if (!gate.allowed) {
      throw new RateLimitError(`公共屏查询过于频繁，请 ${gate.retryAfterSec} 秒后再试`, gate.retryAfterSec);
    }
    const q = req.query as { code?: string };
    if (!q.code) throw new ValidationFailedError('缺少房间邀请码 code');
    return repo.getDisplayRoomByCode(q.code);
  });

  app.post('/api/chargen', async (req) => {
    const Body = z.object({
      rulesetPackId: z.string().default('coc7e-subset'),
      name: z.string().default('新成员'),
      occupation: z.string().default('调查员')
    });
    const b = Body.parse(req.body ?? {});
    const rng = new LiveDiceSource();
    const investigator =
      b.rulesetPackId === 'dnd5e-subset'
        ? generateDnd5eHero(b.name, b.occupation, rng)
        : generateCoc7eInvestigator(b.name, b.occupation, rng);
    return { investigator };
  });

  app.post('/api/rooms/join', async (req) => {
    const remoteIp = req.ip || 'unknown';
    const isLocal = isLoopbackIp(remoteIp) && !hasProxyHeaders(req);
    const limit = options.joinRateLimitPerMin ?? (isLocal ? 120 : 20);
    const gate = joinLimiter.consume(remoteIp, limit);
    if (!gate.allowed) {
      throw new RateLimitError(`加入房间尝试过于频繁，请 ${gate.retryAfterSec} 秒后再试`, gate.retryAfterSec);
    }
    const Body = z.object({
      roomCode: z.string().min(1),
      playerName: z.string().min(1),
      seatId: z.string().optional(),
      occupation: z.string().optional(),
      investigator: InvestigatorStateSchema.optional()
    });
    const b = Body.parse(req.body);
    const joined = repo.joinRoom(b);
    const camp = repo.getCampaign(joined.campaignId)!;
    const branch = repo.getBranch(camp.activeBranchId);
    if (branch) {
      hub.broadcastHeadUpdated(joined.campaignId, branch.id, branch.headRevisionId);
    }
    hub.broadcastRefresh(joined.campaignId, camp.activeBranchId);
    return joined;
  });

  app.post('/api/rooms/leave', async (req) => {
    const token = typeof req.headers['x-seat-token'] === 'string' ? req.headers['x-seat-token'] : '';
    if (!token) throw new AuthError(401, '缺少席位令牌');
    const released = repo.revokeSeatToken(token);
    if (released) {
      hub.disconnectSeat(released.campaignId, released.seatId);
      const camp = repo.getCampaign(released.campaignId);
      if (camp) {
        hub.broadcastRefresh(released.campaignId, camp.activeBranchId);
      }
    }
    return { ok: true };
  });

  app.post('/api/campaigns/:id/seats/:seatId/release', async (req) => {
    const { id, seatId } = req.params as { id: string; seatId: string };
    const caller = resolveCaller(req, id);
    if (!caller.isGmAuthorized) {
      throw new AuthError(403, '仅房主或 GM 可释放玩家席位');
    }
    repo.releaseSeat(id, seatId);
    hub.disconnectSeat(id, seatId);
    const camp = repo.getCampaign(id);
    if (camp) {
      hub.broadcastRefresh(id, camp.activeBranchId);
    }
    return { ok: true, seats: repo.getSeats(id) };
  });

  app.get('/api/campaigns', async (req) => {
    const caller = resolveCaller(req);
    const all = repo.listCampaigns();
    return {
      campaigns: caller.kind === 'seat' ? all.filter((c) => c.id === caller.campaignId) : all,
      rulesets: listRulesetPacks().map((r) => r.manifest)
    };
  });

  app.post('/api/campaigns', async (req) => {
    assertHost(req);
    const Body = z.object({
      name: z.string().min(1),
      mode: z.enum(['ai_gm', 'human_gm']),
      playStyle: CampaignPlayStyleSchema.optional(),
      directorEnabled: z.boolean().optional(),
      deductionDifficulty: DeductionDifficultySchema.optional(),
      rulesetPackId: z.enum(['coc7e-subset', 'dnd5e-subset']),
      investigatorName: z.string().optional(),
      investigatorOccupation: z.string().optional(),
      investigator: InvestigatorStateSchema.optional(),
      openingNarration: z.string().optional()
    });
    const b = Body.parse(req.body);
    let investigator: InvestigatorState | undefined;
    if (b.rulesetPackId === 'coc7e-subset' || b.rulesetPackId === 'dnd5e-subset') {
      investigator = b.investigator
        ? { ...structuredClone(b.investigator), id: 'inv_player' }
        : b.rulesetPackId === 'dnd5e-subset'
          ? generateDnd5eHero(b.investigatorName?.trim() || '冒险者', b.investigatorOccupation?.trim() || '人类战士', new LiveDiceSource(), 'inv_player')
          : {
              ...structuredClone(DEMO_COC_INVESTIGATOR),
              id: 'inv_player',
              name: b.investigatorName?.trim() || '新调查员',
              occupation: b.investigatorOccupation?.trim() || '自由调查员'
            };
    }
    const campaign = repo.createCampaign({
      name: b.name,
      mode: b.mode,
      playStyle: b.playStyle ?? 'classic',
      directorEnabled: b.directorEnabled,
      deductionDifficulty: b.deductionDifficulty,
      rulesetPackId: b.rulesetPackId,
      investigator,
      openingNarration: b.openingNarration
    });
    return { campaign };
  });

  app.delete('/api/campaigns/:id', async (req) => {
    assertHost(req);
    const { id } = req.params as { id: string };
    hub.purgeCampaign(id);
    orchestrator.purgeCampaign(id);
    httpIdempotency.clearRoom(id);
    repo.deleteCampaign(id);
    return { ok: true };
  });

  app.patch('/api/campaigns/:id', async (req) => {
    assertHost(req);
    const { id } = req.params as { id: string };
    const Body = z
      .object({
        name: z.string().min(1).max(120).optional(),
        playStyle: CampaignPlayStyleSchema.optional()
      })
      .refine((v) => v.name !== undefined || v.playStyle !== undefined, {
        message: '请提供要更新的战役名称或游玩模式'
      });
    const b = Body.parse(req.body);
    let campaign = repo.getCampaign(id);
    if (!campaign) throw new NotFoundError(`找不到战役: ${id}`);
    if (b.name !== undefined) {
      campaign = repo.renameCampaign(id, b.name);
    }
    if (b.playStyle !== undefined) {
      campaign = repo.updateCampaignPlayStyle(id, b.playStyle);
    }
    hub.broadcastRefresh(id, campaign.activeBranchId);
    return { campaign };
  });

  app.patch('/api/campaigns/:id/director', async (req) => {
    assertHost(req);
    const { id } = req.params as { id: string };
    const Body = z.object({
      directorEnabled: z.boolean().optional(),
      deductionDifficulty: DeductionDifficultySchema.optional()
    });
    const b = Body.parse(req.body ?? {});
    const existing = repo.getCampaign(id);
    if (!existing) throw new NotFoundError(`找不到战役: ${id}`);
    const campaign = repo.updateCampaignDirectorConfig(id, b);
    const branch = repo.getBranch(campaign.activeBranchId);
    const seats = repo.getSeats(id);
    const gmSeat = seats.find((s) => s.role === 'gm') ?? seats[0];
    if (branch && gmSeat) {
      const commitRes = repo.commitCommandAtomic({
        commandId: `cmd_dir_${randomUUID().slice(0, 10)}`,
        campaignId: id,
        branchId: branch.id,
        expectedRevisionId: branch.headRevisionId,
        seatId: gmSeat.id,
        actionType: 'UPDATE_DIRECTOR_CONFIG',
        payload: {
          enabled: campaign.directorEnabled,
          deductionDifficulty: campaign.deductionDifficulty
        }
      });
      hub.broadcastHeadUpdated(id, branch.id, commitRes.revision.id);
      hub.broadcastAdjudicated(id, {
        branchId: branch.id,
        revision: commitRes.revision,
        events: commitRes.events,
        state: commitRes.state
      });
    }
    hub.broadcastRefresh(id, campaign.activeBranchId);
    return { campaign };
  });

  app.get('/api/campaigns/:id/blind-zone', async (req) => {
    const { id } = req.params as { id: string };
    const caller = resolveCaller(req, id);
    const camp = repo.getCampaign(id);
    if (!camp) throw new NotFoundError(`找不到战役: ${id}`);
    const query = req.query as { branchId?: string };
    const branchId =
      caller.kind === 'seat' ? camp.activeBranchId : (query.branchId || camp.activeBranchId);
    return { messages: hub.getBlindZoneMessages(id, branchId) };
  });

  app.post('/api/campaigns/:id/blind-zone', async (req) => {
    const { id } = req.params as { id: string };
    const caller = resolveCaller(req, id);
    const camp = repo.getCampaign(id);
    if (!camp) throw new NotFoundError(`找不到战役: ${id}`);
    const Body = z.object({
      text: z.string().trim().min(1).max(320),
      branchId: z.string().min(1).optional()
    });
    const b = Body.parse(req.body);
    const branchId =
      caller.kind === 'seat' ? camp.activeBranchId : (b.branchId || camp.activeBranchId);
    const branch = repo.getBranch(branchId);
    if (!branch || branch.campaignId !== id) throw new NotFoundError(`找不到分支: ${branchId}`);
    const { state } = repo.reconstructStateAtRevision(camp, branch.headRevisionId);
    const charCard = repo.getCharacter(camp.characterId);
    const locations = moduleDetails(charCard).locations;
    if (!isCurrentLocationSensorOffline(state, locations)) {
      throw new ValidationFailedError('当前区域传感器仍在线，尚未进入物理盲区频道');
    }
    const seats = repo.getSeats(id);
    const actingSeat = seats.find((s) => s.id === caller.seatId) ?? seats.find((s) => s.role === 'player') ?? seats[0];
    const message = hub.postBlindZoneHttpMessage(id, branch.id, {
      seatId: actingSeat?.id ?? 'host',
      playerName: caller.playerName,
      actorId: actingSeat?.actorId ?? null,
      text: b.text
    });
    return { message };
  });

  app.patch('/api/campaigns/:id/character', async (req) => {
    assertHost(req);
    const { id } = req.params as { id: string };
    const Body = z.object({
      name: z.string().min(1).max(120).optional(),
      description: z.string().max(12000).optional(),
      personality: z.string().max(8000).optional(),
      scenario: z.string().max(8000).optional(),
      narrativeGuidance: z.string().max(8000).optional(),
      avatarDataUrl: z.string().max(3_500_000).nullable().optional()
    });
    const b = Body.parse(req.body);
    if (typeof b.avatarDataUrl === 'string' && !b.avatarDataUrl.startsWith('data:image/')) {
      throw new ValidationFailedError('角色头像仅支持 base64 图片格式 (data:image/...)');
    }
    const character = repo.updateCharacterCard(id, b);
    const camp = repo.getCampaign(id);
    if (camp) {
      hub.broadcastRefresh(id, camp.activeBranchId);
    }
    return { character };
  });

  app.get('/api/campaigns/:id/room', async (req) => {
    const { id } = req.params as { id: string };
    const caller = resolveCaller(req, id);
    if (!caller.isGmAuthorized) {
      throw new AuthError(403, '仅房主或 GM 可查看房间管理口令');
    }
    const room = repo.getCampaignRoom(id);
    const seats = repo.getSeats(id);
    return {
      roomCode: room.roomCode,
      gmToken: room.gmToken,
      allowJoin: room.allowJoin,
      seats,
      onlineMembers: hub.getOnlineMembers(id)
    };
  });

  app.post('/api/campaigns/:id/room/rotate', async (req) => {
    const { id } = req.params as { id: string };
    const caller = resolveCaller(req, id);
    if (!caller.isGmAuthorized) throw new AuthError(403, '仅房主或 GM 可重置邀请码');
    const room = repo.rotateRoomCode(id);
    return { roomCode: room.roomCode };
  });

  app.post('/api/campaigns/:id/room/toggle-join', async (req) => {
    const { id } = req.params as { id: string };
    const caller = resolveCaller(req, id);
    if (!caller.isHost && !caller.isGmAuthorized) {
      throw new AuthError(403, '仅房主或 GM 可锁定或开放房间加入');
    }
    const Body = z.object({ allowJoin: z.boolean() });
    const b = Body.parse(req.body);
    const room = repo.setRoomAllowJoin(id, b.allowJoin);
    return { allowJoin: room.allowJoin };
  });

  app.get('/api/campaigns/:id/state', async (req) => {
    const { id } = req.params as { id: string };
    const query = req.query as { branchId?: string; audience?: string; displayCode?: string };
    const displayCode =
      (typeof req.headers['x-display-code'] === 'string' ? req.headers['x-display-code'] : undefined) ??
      query.displayCode;
    const requestedGm = query.audience === 'gm';
    if (displayCode !== undefined) {
      if (requestedGm) {
        throw new AuthError(403, '公共屏视图无权访问 GM 幕后视图');
      }
      if (!isMatchingDisplayCode(id, displayCode)) {
        throw new AuthError(401, '无效的公共屏房间码');
      }
      return orchestrator.getCampaignView(id, query.branchId, 'public_narrator', undefined);
    }
    const caller = resolveCaller(req, id);
    if (requestedGm && !caller.isGmAuthorized) {
      throw new AuthError(403, '无权访问 GM 幕后视图');
    }
    if (caller.kind === 'host' && query.audience === 'public_narrator') {
      return orchestrator.getCampaignView(id, query.branchId, 'public_narrator', undefined);
    }
    const audience: AudienceScope =
      caller.kind === 'seat' ? (caller.isGmAuthorized && requestedGm ? 'gm' : 'player') : requestedGm ? 'gm' : 'player';
    return orchestrator.getCampaignView(id, query.branchId, audience, caller.seatId);
  });

  const assetLimit = 6 * 1024 * 1024;
  app.addContentTypeParser(['image/png', 'image/jpeg', 'image/webp'], {
    parseAs: 'buffer', bodyLimit: assetLimit
  }, (_req, bytes, done) => done(null, bytes));
  app.addContentTypeParser(['application/octet-stream', 'application/gzip'], {
    parseAs: 'buffer', bodyLimit: ARCHIVE_MAX_COMPRESSED_BYTES
  }, (_req, bytes, done) => done(null, bytes));

  app.post('/api/campaigns/:id/assets', { bodyLimit: assetLimit }, async req => {
    const { id } = req.params as { id: string };
    const caller = resolveCaller(req, id);
    if (!caller.isHost && !caller.isGmAuthorized) throw new AuthError(403, '仅主持人可上传地图');
    const bytes = req.body;
    const mime = req.headers['content-type']?.split(';')[0].trim().toLowerCase();
    if (!Buffer.isBuffer(bytes) || !mime || !matchesImage(bytes, mime)) {
      throw new ValidationFailedError('请选择有效的 PNG、JPEG 或 WebP 图片');
    }
    return repo.saveAsset(id, mime, bytes);
  });

  app.get('/api/campaigns/:id/assets/:assetId', async (req, reply) => {
    const { id, assetId } = req.params as { id: string; assetId: string };
    const query = req.query as { displayCode?: string };
    const displayCode =
      (typeof req.headers['x-display-code'] === 'string' ? req.headers['x-display-code'] : undefined) ??
      query.displayCode;
    if (!isMatchingDisplayCode(id, displayCode)) {
      resolveCaller(req, id);
    }
    repo.assertAsset(id, assetId);
    const etag = '"' + assetId + '"';
    reply.header('Cache-Control', 'private, no-cache').header('ETag', etag)
      .header('X-Content-Type-Options', 'nosniff').header('Vary', 'x-seat-token, x-gm-token, x-display-code, Origin');
    if (req.headers['if-none-match'] === etag) return reply.code(304).send();
    const asset = repo.getAsset(id, assetId);
    return reply.type(asset.mimeType).send(asset.bytes);
  });

  // Realtime WebSocket endpoint with per-seat audience isolation, seq replay & heartbeat
  app.get('/api/campaigns/:id/ws', { websocket: true }, (socket, req) => {
    const { id } = req.params as { id: string };
    const q = req.query as {
      token?: string;
      gmToken?: string;
      displayCode?: string;
      branchId?: string;
      audience?: string;
      last_seen_seq?: string;
      room_epoch?: string;
    };
    const requestedGm = q.audience === 'gm';
    let isDisplayOnly = false;
    let caller: CallerContext;
    if (q.displayCode) {
      if (requestedGm || !isMatchingDisplayCode(id, q.displayCode)) {
        socket.send(JSON.stringify({ type: 'error', error: '无效的公共屏房间码' }));
        socket.close(4001, 'Unauthorized');
        return;
      }
      isDisplayOnly = true;
      caller = {
        kind: 'seat',
        isHost: false,
        isGmAuthorized: false,
        seatId: '__display__',
        playerName: '剧场公共屏',
        campaignId: id
      };
    } else {
      try {
        caller = resolveCaller(req, id, { token: q.token, gmToken: q.gmToken });
        if (caller.kind === 'host' && q.audience === 'public_narrator') {
          isDisplayOnly = true;
        }
      } catch (err) {
        socket.send(JSON.stringify({ type: 'error', error: err instanceof Error ? err.message : '未授权连接' }));
        socket.close(4001, 'Unauthorized');
        return;
      }
    }

    const seats = repo.getSeats(id);
    const audience: 'gm' | 'player' = requestedGm && caller.isGmAuthorized ? 'gm' : 'player';
    const gmSeat = seats.find((s) => s.role === 'gm');
    const fallbackSeat = seats.find((s) => s.role === 'player') ?? seats[0];

    const activeId = repo.getCampaign(id)?.activeBranchId;
    if (!activeId || (q.branchId && (repo.getBranch(q.branchId)?.campaignId !== id ||
        (caller.kind === 'seat' && q.branchId !== activeId)))) {
      socket.close(4003, 'Invalid branch');
      return;
    }
    const connection: RoomConnection = {
      socket,
      campaignId: id,
      branchId: q.branchId || activeId,
      pinned: Boolean(q.branchId) && caller.kind !== 'seat' && !isDisplayOnly,
      ready: false,
      isDisplayOnly,
      seatId: isDisplayOnly
        ? '__display__'
        : audience === 'gm'
          ? (gmSeat?.id ?? 'gm')
          : (caller.seatId ?? fallbackSeat?.id ?? 'host'),
      playerName: isDisplayOnly ? '剧场公共屏' : caller.playerName,
      audience
    };

    const parsedLastSeq =
      q.last_seen_seq !== undefined && /^\d+$/.test(q.last_seen_seq.trim())
        ? Number.parseInt(q.last_seen_seq.trim(), 10)
        : q.last_seen_seq === undefined ? undefined : NaN;
    const resumeOpts =
      parsedLastSeq !== undefined
        ? {
            lastSeenSeq: parsedLastSeq,
            roomEpoch: typeof q.room_epoch === 'string' && q.room_epoch.trim() ? q.room_epoch.trim() : undefined
          }
        : undefined;

    const detach = hub.addConnection(connection, resumeOpts);

    socket.on('pong', () => hub.markAlive(connection));

    socket.on('message', (raw: Buffer | string) => {
      try {
        if (raw.length > 4096) return;
        hub.markAlive(connection);
        const msg = JSON.parse(raw.toString()) as Record<string, unknown>;
        if (msg.type === 'pong') return;
        if (msg.type === 'ping') {
          hub.handleClientPing(connection, msg);
          return;
        }
        if (!hub.allowIncomingMessage(connection)) return;
        if (msg.type === 'sync_resume') {
          const rawSeq = msg.last_seen_seq ?? msg.lastSeenSeq;
          const rawEpoch = msg.room_epoch ?? msg.roomEpoch;
          hub.handleSyncResume(connection, {
            lastSeenSeq: typeof rawSeq === 'number' ? rawSeq : Number(rawSeq),
            roomEpoch: typeof rawEpoch === 'string' ? rawEpoch : undefined
          });
          return;
        }
        if (connection.isDisplayOnly) return;
        if (msg.type === 'map_ping') hub.ping(connection, msg);
        if (msg.type === 'set_ready') hub.setReady(connection, Boolean(msg.ready), msg);
        if (msg.type === 'reset_ready') hub.resetAllReady(connection, caller.isHost || caller.isGmAuthorized, msg);
        if (msg.type === 'typing') hub.typing(connection, msg);
        if (msg.type === 'poll_create') hub.createPoll(connection, msg);
        if (msg.type === 'poll_vote') hub.votePoll(connection, msg);
        if (msg.type === 'poll_close') hub.closePoll(connection, msg, caller.isHost || caller.isGmAuthorized);
        if (msg.type === 'offer_assist') hub.offerAssist(connection, msg);
        if (msg.type === 'consume_assist') hub.consumeAssist(connection, msg);
        if (msg.type === 'ooc_chat') hub.sendOocChat(connection, msg);
        if (msg.type === 'blind_zone_chat') {
          const campNow = repo.getCampaign(id);
          const brNow = campNow ? repo.getBranch(connection.branchId) : null;
          let offlineOk = false;
          if (campNow && brNow && brNow.campaignId === id) {
            const { state: stNow } = repo.reconstructStateAtRevision(campNow, brNow.headRevisionId);
            const charNow = repo.getCharacter(campNow.characterId);
            offlineOk = isCurrentLocationSensorOffline(stNow, moduleDetails(charNow).locations);
          }
          const seatObj = repo.getSeats(id).find((s) => s.id === connection.seatId);
          hub.sendBlindZoneChat(connection, msg, {
            allowWhenSensorOffline: offlineOk,
            actorId: seatObj?.actorId ?? null
          });
        }
        if (msg.type === 'table_reaction') hub.sendReaction(connection, msg);
        if (msg.type === 'turn_spotlight') hub.setTurnSpotlight(connection, msg, caller.isHost || caller.isGmAuthorized);
      } catch {
        // ignore malformed frames
      }
    });

    socket.on('close', detach);
  });

  app.post('/api/campaigns/:id/turns', async (req, reply) => {
    const { id } = req.params as { id: string };
    const caller = resolveCaller(req, id);
    const Body = z.object({
      branchId: z.string().min(1),
      expectedRevisionId: z.string().min(1),
      commandId: z.string().refine((id) => !id.startsWith('action:')).optional(),
      action_id: z.string().min(1).max(128).optional(),
      actionId: z.string().min(1).max(128).optional(),
      input: z.string().optional(),
      actingActorId: z.string().min(1).optional(),
      beginnerMode: z.boolean().optional(),
      directCommand: z
        .object({
          actionType: ActionTypeSchema,
          payload: z.record(z.string(), z.unknown()),
          seatRole: z.enum(['player', 'gm']).optional()
        })
        .optional()
    });
    const body = Body.parse(req.body);
    const headerActionId = extractActionId(undefined, req.headers['x-action-id']);
    const resolvedActionId = body.action_id ?? body.actionId ?? headerActionId ?? undefined;
    const effectiveCommandId = resolvedActionId
      ? actionCommandId('turn', id, body.branchId, caller.seatId ?? caller.kind, resolvedActionId)
      : body.commandId;
    const mapTurn = Boolean(body.directCommand && isMapAction(body.directCommand.actionType));
    const gmAuthorized = caller.isGmAuthorized || (mapTurn && caller.isHost);
    if (body.directCommand?.seatRole === 'gm' && !gmAuthorized) {
      throw new AuthError(403, '无权以 GM 身份提交命令');
    }
    if (
      caller.kind === 'seat' &&
      !caller.isGmAuthorized &&
      body.directCommand &&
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
        'TOGGLE_SENSOR_ZONE',
        'SET_TACTICAL_MAP', 'UPSERT_MAP_TOKEN', 'REMOVE_MAP_TOKEN', 'UPDATE_MAP_FOG'
      ].includes(body.directCommand.actionType)
    ) {
      throw new AuthError(403, `玩家无权执行 ${body.directCommand.actionType}`);
    }

    const origin = typeof req.headers.origin === 'string' ? req.headers.origin : undefined;
    const hostHeader = typeof req.headers.host === 'string' ? req.headers.host : undefined;
    const sseHeaders: Record<string, string> = {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive'
    };
    if (origin && isAllowedOrigin(origin, hostHeader)) {
      sseHeaders['Access-Control-Allow-Origin'] = origin;
    }
    if (!mapTurn) reply.raw.writeHead(200, sseHeaders);

    const abortController = new AbortController();
    const onDisconnect = () => {
      if (!reply.raw.writableEnded) {
        abortController.abort();
      }
    };
    reply.raw.on('close', onDisconnect);
    req.raw.on('aborted', onDisconnect);

    try {
      await orchestrator.executeTurn(
        {
          campaignId: id,
          callerSeatId: caller.seatId,
          isGmAuthorized: gmAuthorized,
          signal: abortController.signal,
          branchId: body.branchId,
          expectedRevisionId: body.expectedRevisionId,
          commandId: effectiveCommandId,
          actionIdUsed: Boolean(resolvedActionId),
          input: body.input,
          actingActorId: body.actingActorId,
          beginnerMode: body.beginnerMode,
          directCommand: body.directCommand
        },
        (pkt) => {
          if (!reply.raw.writableEnded) {
            if (!reply.raw.headersSent) reply.raw.writeHead(200, sseHeaders);
            reply.raw.write(formatSse(pkt));
          }
        }
      );
    } catch (err) {
      if (!reply.raw.headersSent) throw err;
      if (!reply.raw.writableEnded) {
        reply.raw.write(
          formatSse({
            event: 'error',
            data: {
              statusCode: (err as { statusCode?: number }).statusCode ?? 500,
              error: err instanceof Error ? err.message : '执行回合失败'
            }
          })
        );
      }
    } finally {
      reply.raw.off('close', onDisconnect);
      req.raw.off('aborted', onDisconnect);
      if (reply.raw.headersSent && !reply.raw.writableEnded) {
        reply.raw.end();
      }
    }
  });

  // Human GM + AI Co-Pilot endpoints
  app.post('/api/campaigns/:id/gm/assist', async (req) => {
    const { id } = req.params as { id: string };
    const caller = resolveCaller(req, id);
    if (!caller.isGmAuthorized) throw new AuthError(403, '仅 GM 可调用 AI 副手起草');
    const Body = z.object({
      branchId: z.string().min(1),
      instruction: z.string().default(''),
      includeSecrets: z.boolean().default(true)
    });
    const b = Body.parse(req.body);
    return orchestrator.generateGmAssistDraft({ campaignId: id, ...b });
  });

  app.post('/api/campaigns/:id/gm/publish', async (req, reply) => {
    const { id } = req.params as { id: string };
    const caller = resolveCaller(req, id);
    if (!caller.isGmAuthorized) throw new AuthError(403, '仅 GM 可发布正式主持人旁白');
    const Body = z.object({
      branchId: z.string().min(1),
      expectedRevisionId: z.string().min(1),
      text: z.string().min(1),
      targetSeatId: z.string().nullable().optional(),
      authorName: z.string().optional()
    });
    const b = Body.parse(req.body);
    const actionId = extractActionId(req.body, req.headers['x-action-id']);
    if (!actionId) return orchestrator.publishGmNarration({ campaignId: id, ...b });
    const { value, replayed } = await httpIdempotency.runOnce(
      id,
      `gm_publish:${caller.seatId ?? 'gm'}:${actionId}`,
      () => orchestrator.publishGmNarration({ campaignId: id, ...b })
    );
    if (replayed) reply.header('x-idempotent-replay', 'true');
    return value;
  });

  app.post('/api/campaigns/:id/ai-npc/act', async (req, reply) => {
    const { id } = req.params as { id: string };
    const caller = resolveCaller(req, id);
    if (!caller.isHost && !caller.isGmAuthorized) throw new AuthError(403, '仅房主或 GM 可触发 AI 队友行动');
    const Body = z.object({
      branchId: z.string().min(1),
      expectedRevisionId: z.string().min(1),
      npcSeatId: z.string().min(1),
      prompt: z.string().optional()
    });
    const b = Body.parse(req.body);
    const actionId = extractActionId(req.body, req.headers['x-action-id']);
    if (!actionId) return orchestrator.runAiNpcTurn({ campaignId: id, ...b });
    const { value, replayed } = await httpIdempotency.runOnce(
      id,
      `ai_npc_act:${caller.seatId ?? 'host'}:${actionId}`,
      () => orchestrator.runAiNpcTurn({ campaignId: id, ...b })
    );
    if (replayed) reply.header('x-idempotent-replay', 'true');
    return value;
  });

  app.post('/api/campaigns/:id/revisions/:revId/swipe', async (req, reply) => {
    const { id, revId } = req.params as { id: string; revId: string };
    const caller = resolveCaller(req, id);
    if (!caller.isHost && !caller.isGmAuthorized) {
      throw new AuthError(403, '仅房主或 GM 可重写时间线旁白');
    }
    const Body = z.object({ branchId: z.string().min(1), beginnerMode: z.boolean().optional() });
    const body = Body.parse(req.body);

    const origin = typeof req.headers.origin === 'string' ? req.headers.origin : undefined;
    const hostHeader = typeof req.headers.host === 'string' ? req.headers.host : undefined;
    const sseHeaders: Record<string, string> = {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive'
    };
    if (origin && isAllowedOrigin(origin, hostHeader)) {
      sseHeaders['Access-Control-Allow-Origin'] = origin;
    }
    reply.raw.writeHead(200, sseHeaders);

    const abortController = new AbortController();
    const onDisconnect = () => {
      if (!reply.raw.writableEnded) {
        abortController.abort();
      }
    };
    reply.raw.on('close', onDisconnect);
    req.raw.on('aborted', onDisconnect);

    try {
      await orchestrator.swipeRevision(
        {
          campaignId: id,
          branchId: body.branchId,
          revisionId: revId,
          beginnerMode: body.beginnerMode,
          signal: abortController.signal
        },
        (pkt) => {
          if (!reply.raw.writableEnded) {
            reply.raw.write(formatSse(pkt));
          }
        }
      );
    } catch (err) {
      if (!reply.raw.writableEnded) {
        reply.raw.write(
          formatSse({
            event: 'error',
            data: { error: err instanceof Error ? err.message : '重写旁白失败' }
          })
        );
      }
    } finally {
      reply.raw.off('close', onDisconnect);
      req.raw.off('aborted', onDisconnect);
      if (!reply.raw.writableEnded) {
        reply.raw.end();
      }
    }
  });

  app.patch('/api/campaigns/:id/narrations/:narrationId', async (req) => {
    const { id, narrationId } = req.params as { id: string; narrationId: string };
    const caller = resolveCaller(req, id);
    if (!caller.isHost && !caller.isGmAuthorized) {
      throw new AuthError(403, '仅房主或 GM 可编辑叙事文本');
    }
    const Body = z.object({ content: z.string().min(1) });
    const b = Body.parse(req.body);
    const updated = repo.updateNarrationContent(id, narrationId, b.content);
    const camp = repo.getCampaign(id);
    if (camp) hub.broadcastRefresh(id, camp.activeBranchId);
    return { narration: updated };
  });

  app.patch('/api/campaigns/:id/events/:eventId', async (req) => {
    const { id, eventId } = req.params as { id: string; eventId: string };
    const caller = resolveCaller(req, id);
    if (!caller.isHost && !caller.isGmAuthorized) {
      throw new AuthError(403, '仅房主或 GM 可编辑对话文本');
    }
    const Body = z.object({ text: z.string().min(1) });
    const b = Body.parse(req.body);
    const updated = repo.updateDialogueEventText(id, eventId, b.text);
    const camp = repo.getCampaign(id);
    if (camp) hub.broadcastRefresh(id, camp.activeBranchId);
    return { event: updated };
  });

  app.post('/api/campaigns/:id/summary', async (req, reply) => {
    const { id } = req.params as { id: string };
    const caller = resolveCaller(req, id);
    if (!caller.isHost && !caller.isGmAuthorized) {
      throw new AuthError(403, '仅房主或 GM 可更新剧情纪要');
    }
    const Body = z.object({
      branchId: z.string().min(1),
      expectedRevisionId: z.string().min(1),
      manualText: z.string().optional()
    });
    const b = Body.parse(req.body);
    const actionId = extractActionId(req.body, req.headers['x-action-id']);
    if (!actionId) return orchestrator.generateRollingSummary({ campaignId: id, ...b });
    const { value, replayed } = await httpIdempotency.runOnce(
      id,
      `summary:${caller.seatId ?? 'host'}:${actionId}`,
      () => orchestrator.generateRollingSummary({ campaignId: id, ...b })
    );
    if (replayed) reply.header('x-idempotent-replay', 'true');
    return value;
  });

  app.post('/api/campaigns/:id/revisions/:revId/select-narration', async (req) => {
    const { id, revId } = req.params as { id: string; revId: string };
    const caller = resolveCaller(req, id);
    if (!caller.isHost && !caller.isGmAuthorized) {
      throw new AuthError(403, '仅房主或 GM 可切换叙事候选版本');
    }
    const Body = z.object({ branchId: z.string().min(1), narrationId: z.string().min(1) });
    const b = Body.parse(req.body);
    const res = repo.selectNarrationChoice({
      campaignId: id,
      branchId: b.branchId,
      revisionId: revId,
      narrationId: b.narrationId
    });
    hub.broadcastRefresh(id, res.activeBranch.id);
    return res;
  });

  app.post('/api/campaigns/:id/fork', async (req, reply) => {
    const { id } = req.params as { id: string };
    const caller = resolveCaller(req, id);
    if (!caller.isHost && !caller.isGmAuthorized) {
      throw new AuthError(403, '仅房主或 GM 可分叉时间线');
    }
    const Body = z.object({
      sourceBranchId: z.string().min(1),
      fromRevisionId: z.string().min(1),
      name: z.string().optional()
    });
    const b = Body.parse(req.body);
    const actionId = extractActionId(req.body, req.headers['x-action-id']);
    const run = async () => {
      const branch = repo.forkBranch({
        campaignId: id,
        sourceBranchId: b.sourceBranchId,
        fromRevisionId: b.fromRevisionId,
        name: b.name
      });
      hub.broadcastRefresh(id, branch.id);
      return { branch };
    };
    if (!actionId) return run();
    const { value, replayed } = await httpIdempotency.runOnce(id, `fork:${caller.seatId ?? 'host'}:${actionId}`, run);
    if (replayed) reply.header('x-idempotent-replay', 'true');
    return value;
  });

  app.post('/api/campaigns/:id/switch-branch', async (req) => {
    const { id } = req.params as { id: string };
    const caller = resolveCaller(req, id);
    if (!caller.isHost && !caller.isGmAuthorized) {
      throw new AuthError(403, '仅房主或 GM 可切换全局活跃分支');
    }
    const Body = z.object({ branchId: z.string().min(1) });
    const b = Body.parse(req.body);
    const branch = repo.switchBranch(id, b.branchId);
    hub.broadcastRefresh(id, branch.id);
    return { branch };
  });

  app.post('/api/campaigns/:id/lore', async (req) => {
    const { id } = req.params as { id: string };
    const caller = resolveCaller(req, id);
    if (!caller.isHost && !caller.isGmAuthorized) {
      throw new AuthError(403, '仅房主或 GM 可添加世界书设定');
    }
    const parsed = LoreEntryInputSchema.parse(req.body);
    const entry = repo.addLoreEntry(id, parsed);
    return { entry };
  });

  app.patch('/api/campaigns/:id/lore/:loreId', async (req) => {
    const { id, loreId } = req.params as { id: string; loreId: string };
    const caller = resolveCaller(req, id);
    if (!caller.isHost && !caller.isGmAuthorized) throw new AuthError(403, '仅房主或 GM 可修改世界书');
    const Body = z.object({
      enabled: z.boolean().optional(),
      visibility: z.enum(['public', 'gm_secret']).optional(),
      title: z.string().optional(),
      content: z.string().optional()
    });
    repo.updateLoreEntry(id, loreId, Body.parse(req.body));
    return { ok: true };
  });

  app.delete('/api/campaigns/:id/lore/:loreId', async (req) => {
    const { id, loreId } = req.params as { id: string; loreId: string };
    const caller = resolveCaller(req, id);
    if (!caller.isHost && !caller.isGmAuthorized) throw new AuthError(403, '仅房主或 GM 可删除世界书');
    repo.deleteLoreEntry(id, loreId);
    return { ok: true };
  });

  // Preset & Custom Module Packs
  app.get('/api/modules', async (req) => {
    assertHost(req);
    return { modules: repo.listModulePacks() };
  });

  app.post('/api/modules/validate', { onRequest: requireHost }, async (req, reply) => {
    const parsed = ModulePackSchema.safeParse(req.body);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      const path = issue?.path.join('.');
      const error = path ? `模组字段 ${path} 无效：${issue.message}` : '模组结构校验失败';
      return reply.status(400).send({
        error,
        valid: false,
        issues: [{ severity: 'error', code: 'SCHEMA_INVALID', message: error }]
      });
    }
    return validateModulePack(parsed.data);
  });

  app.post('/api/modules/serialize-markdown', { onRequest: requireHost }, async (req) => {
    const pack = ModulePackSchema.parse(req.body);
    return { markdown: serializeModuleToMarkdown(pack) };
  });

  app.post('/api/modules/import', async (req) => {
    assertHost(req);
    const Body = z.object({
      kind: z.enum(['module_json', 'markdown', 'docx_base64']),
      payload: z.unknown(),
      titleHint: z.string().optional()
    });
    const b = Body.parse(req.body);
    let pack: ModulePack;
    if (b.kind === 'module_json') {
      if (!b.payload || typeof b.payload !== 'object' || Array.isArray(b.payload)) {
        throw new ValidationFailedError('模组 JSON 格式无效：顶层必须为合法的模组对象，已安全中止导入。');
      }
      const rawJsonSize = Buffer.byteLength(JSON.stringify(b.payload), 'utf8');
      if (rawJsonSize > 4 * 1024 * 1024) {
        throw new ValidationFailedError('模组 JSON 体积超过 4 MiB 上限，已安全中止导入。');
      }
      const parsedMod = ModulePackSchema.safeParse(b.payload);
      if (!parsedMod.success) {
        throw new ValidationFailedError('模组 JSON 格式无效或缺少必要字段，已安全中止导入，未改动现有数据。');
      }
      pack = parsedMod.data;
    } else if (b.kind === 'docx_base64') {
      if (typeof b.payload !== 'string') {
        throw new ValidationFailedError('Word (.docx) 内容格式无效，请重新选择有效文件。');
      }
      const b64 = b.payload.replace(/^data:[^;]+;base64,/, '').trim();
      if (!b64) throw new ValidationFailedError('DOCX 文件内容不能为空');
      if (b64.length > Math.ceil((8 * 1024 * 1024 * 4) / 3) + 128) {
        throw new ValidationFailedError('Word (.docx) 文件超过 8 MiB 上限，已安全中止导入。');
      }
      const buf = Buffer.from(b64, 'base64');
      if (buf.length > 8 * 1024 * 1024) {
        throw new ValidationFailedError('Word (.docx) 文件超过 8 MiB 上限，已安全中止导入。');
      }
      // Valid .docx files are ZIP containers beginning with PK\x03\x04
      if (buf.length < 4 || buf[0] !== 0x50 || buf[1] !== 0x4b || buf[2] !== 0x03 || buf[3] !== 0x04) {
        throw new ValidationFailedError('Word (.docx) 文件已损坏或不是有效的 .docx 文档，已安全中止导入，未改动现有数据。');
      }
      let md = '';
      try {
        const result = await mammoth.convertToHtml({ buffer: buf });
        md = htmlToScenarioMarkdown(result.value);
      } catch {
        throw new ValidationFailedError('Word (.docx) 文件已损坏或格式不受支持，已安全中止导入，未改动现有数据。');
      }
      if (!md.trim()) throw new ValidationFailedError('未能从 DOCX 文档中提取出可读正文');
      pack = parseMarkdownScenario(md, b.titleHint);
    } else {
      if (typeof b.payload !== 'string') {
        throw new ValidationFailedError('剧本文本格式无效，请传入纯文本内容。');
      }
      const rawText = b.payload;
      if (!rawText.trim()) throw new ValidationFailedError('剧本文本不能为空');
      if (Buffer.byteLength(rawText, 'utf8') > 2 * 1024 * 1024) {
        throw new ValidationFailedError('剧本文本超过 2 MiB 上限，已安全中止导入，未改动现有数据。');
      }
      pack = parseMarkdownScenario(rawText, b.titleHint);
    }
    const saved = repo.saveCustomModulePack(pack);
    return { module: saved };
  });

  app.post('/api/modules/:moduleId/launch', async (req) => {
    assertHost(req);
    const { moduleId } = req.params as { moduleId: string };
    const Body = z.object({
      name: z.string().optional(),
      mode: CampaignModeSchema.optional(),
      playStyle: CampaignPlayStyleSchema.optional(),
      directorEnabled: z.boolean().optional(),
      deductionDifficulty: DeductionDifficultySchema.optional()
    });
    const b = Body.parse(req.body ?? {});
    const mod = repo.getModulePack(moduleId);
    if (!mod) throw new NotFoundError(`找不到模组包: ${moduleId}`);
    const campaign = repo.createCampaignFromModule({
      modulePack: mod,
      name: b.name,
      mode: b.mode,
      playStyle: b.playStyle,
      directorEnabled: b.directorEnabled,
      deductionDifficulty: b.deductionDifficulty
    });
    return { campaign };
  });

  app.post('/api/tutorial/launch', async (req) => {
    assertHost(req);
    const Body = z.object({
      playStyle: CampaignPlayStyleSchema.optional(),
      directorEnabled: z.boolean().optional(),
      deductionDifficulty: DeductionDifficultySchema.optional()
    });
    const b = Body.parse(req.body ?? {});
    const campaign = repo.createCampaignFromModule({
      modulePack: TUTORIAL_MODULE_PACK,
      name: TUTORIAL_MODULE_PACK.title,
      mode: 'ai_gm',
      playStyle: b.playStyle ?? 'story',
      directorEnabled: b.directorEnabled,
      deductionDifficulty: b.deductionDifficulty
    });
    return { campaign };
  });

  app.get('/api/campaigns/:id/export-module', async (req) => {
    const { id } = req.params as { id: string };
    const query = req.query as { format?: string };
    const caller = resolveCaller(req, id);
    if (!caller.isGmAuthorized) throw new AuthError(403, '仅 GM 可导出完整模组包');
    const mod = repo.exportCampaignAsModule(id);
    if (query.format === 'markdown') {
      return { module: mod, markdown: serializeModuleToMarkdown(mod) };
    }
    return { module: mod };
  });

  app.get('/api/campaigns/:id/archive', async (req, reply) => {
    const { id } = req.params as { id: string };
    const caller = resolveCaller(req, id);
    if (!caller.isHost && !caller.isGmAuthorized) {
      throw new AuthError(403, '仅房主或 GM 可导出完整战役存档');
    }
    const archive = exportCampaignArchive(repo, id);
    return reply
      .header('Content-Type', 'application/octet-stream')
      .header('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(archive.filename)}`)
      .send(archive.bytes);
  });

  app.post('/api/campaigns/import-archive', {
    onRequest: requireHost,
    bodyLimit: 4 * Math.ceil(ARCHIVE_MAX_COMPRESSED_BYTES / 3) + 1024
  }, async (req) => {
    let bytes: Buffer;
    if (Buffer.isBuffer(req.body)) {
      bytes = req.body;
    } else {
      const Body = z.object({ archiveBase64: z.base64().min(1) });
      const parsedBody = Body.safeParse(req.body);
      if (!parsedBody.success) {
        throw new ValidationFailedError('存档文件格式无效，请选择完整的 .trpgarchive 存档包。');
      }
      bytes = Buffer.from(parsedBody.data.archiveBase64, 'base64');
    }
    if (!bytes.length) {
      throw new ValidationFailedError('存档文件为空，已安全中止导入，现有战役未受影响。');
    }
    if (bytes.length > ARCHIVE_MAX_COMPRESSED_BYTES) {
      throw new ValidationFailedError('存档文件超过 32 MiB 体积上限，已安全中止导入。');
    }
    const campaign = importCampaignArchive(repo, bytes);
    return { campaign };
  });

  app.get('/api/campaigns/:id/export-log', async (req, reply) => {
    const { id } = req.params as { id: string };
    const query = req.query as { branchId?: string; audience?: string; format?: string };
    const caller = resolveCaller(req, id);
    const requestedGm = query.audience === 'gm';
    if (requestedGm && !caller.isGmAuthorized) {
      throw new AuthError(403, '无权导出 GM 视角完整战报');
    }
    const audience: AudienceScope =
      caller.kind === 'seat' ? (caller.isGmAuthorized && requestedGm ? 'gm' : 'player') : requestedGm ? 'gm' : 'player';
    const format: 'markdown' | 'html' = query.format === 'markdown' ? 'markdown' : 'html';
    const out = orchestrator.exportSessionLog(id, query.branchId, audience, caller.seatId, format);
    return reply
      .header('Content-Type', out.contentType)
      .header('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(out.filename)}`)
      .send(out.body);
  });

  app.post('/api/cards/import', async (req) => {
    assertHost(req);
    const Body = z.object({
      kind: z.enum(['png_base64', 'card_json', 'worldinfo_json']),
      payload: z.unknown(),
      targetCampaignId: z.string().optional(),
      createCampaign: z.boolean().default(true)
    });
    const b = Body.parse(req.body);

    if (b.kind === 'worldinfo_json') {
      if (!b.targetCampaignId) throw new ValidationFailedError('导入世界书需要指定目标战役');
      if (!b.payload || typeof b.payload !== 'object') {
        throw new ValidationFailedError('世界书 JSON 格式无效，已安全中止导入，现有数据未受影响。');
      }
      let drafts: ReturnType<typeof importWorldInfoJson>;
      try {
        drafts = importWorldInfoJson(b.payload);
      } catch (err) {
        if (err instanceof ValidationFailedError) throw err;
        throw new ValidationFailedError('导入的角色卡或世界书格式无效，已安全中止导入，现有数据未受影响。');
      }
      if (drafts.length === 0) {
        throw new ValidationFailedError('世界书文件未包含任何有效条目，已安全中止导入，现有数据未受影响。');
      }
      const created = repo.addLoreEntriesBatch(b.targetCampaignId, drafts);
      return { importedLoreCount: created.length, loreEntries: created };
    }

    let parsed: ReturnType<typeof importCharacterCard>;
    try {
      parsed =
        b.kind === 'png_base64'
          ? importCharacterCard({
              kind: 'png',
              bytes: Buffer.from(String(b.payload).replace(/^data:image\/png;base64,/, ''), 'base64')
            })
          : importCharacterCard({ kind: 'json', data: b.payload });
    } catch (err) {
      if (err instanceof ValidationFailedError) throw err;
      throw new ValidationFailedError('导入的角色卡或世界书格式无效，已安全中止导入，现有数据未受影响。');
    }

    if (b.createCampaign) {
      const userName = repo.getSettings().userPersonaName?.trim() || '旅者';
      const macroVars = { charName: parsed.character.name, userName };
      const rawAlt = parsed.character.rawExtensions?.alternate_greetings;
      const alternateGreetings = Array.isArray(rawAlt)
        ? rawAlt.map((g) => expandRoleplayMacros(String(g ?? ''), macroVars)).filter(Boolean)
        : [];
      const campaign = repo.createCampaign({
        name: `${parsed.character.name} · 调查团`,
        mode: 'ai_gm',
        rulesetPackId: 'coc7e-subset',
        investigator: structuredClone(DEMO_COC_INVESTIGATOR),
        characterCard: parsed.character,
        loreEntries: parsed.loreEntries,
        openingNarration: expandRoleplayMacros(parsed.character.firstMes, macroVars),
        alternateGreetings
      });
      return {
        character: parsed.character,
        importedLoreCount: parsed.loreEntries.length,
        campaign
      };
    }

    if (b.targetCampaignId) {
      repo.addLoreEntriesBatch(b.targetCampaignId, parsed.loreEntries);
    }
    repo.saveCharacter(parsed.character);
    return {
      character: parsed.character,
      importedLoreCount: parsed.loreEntries.length
    };
  });

  app.get('/api/settings', async (req) => {
    assertHost(req);
    return { settings: repo.getSettings() };
  });

  app.put('/api/settings', async (req) => {
    assertHost(req);
    const bodyObj = req.body && typeof req.body === 'object' && !Array.isArray(req.body)
      ? sanitizeLlmSettingsInput(req.body as Record<string, unknown>)
      : req.body;
    const next = LlmSettingsSchema.parse(bodyObj);
    return { settings: repo.saveSettings(next) };
  });

  app.get('/api/diagnostics', async (req) => {
    assertHost(req);
    const settings = repo.getSettings();
    const campaigns = repo.listCampaigns();
    const tunnelStatus = tunnel.getStatus();

    let safeBaseUrl = '';
    if (settings.baseUrl) {
      try {
        const parsed = new URL(settings.baseUrl);
        safeBaseUrl = parsed.origin;
      } catch {
        safeBaseUrl = '[INVALID_URL]';
      }
    }

    const rawBundle = {
      exportedAt: new Date().toISOString(),
      server: {
        nodeVersion: process.version,
        platform: process.platform,
        arch: process.arch,
        lanEnabled: runtimeInfo.host === '0.0.0.0' || runtimeInfo.host === '::',
        staticUiReady: runtimeInfo.staticUiReady
      },
      llmConfig: {
        provider: settings.provider,
        baseUrl: safeBaseUrl,
        model: settings.model,
        hasApiKey: Boolean(settings.apiKey?.trim()),
        dualModelEnabled: Boolean(
          settings.gmIntentProvider || settings.gmIntentModel || settings.gmIntentBaseUrl || settings.gmIntentApiKey
        ),
        gmIntentProvider: settings.gmIntentProvider ?? null,
        gmIntentModel: settings.gmIntentModel ?? null,
        hasGmIntentApiKey: Boolean(settings.gmIntentApiKey?.trim()),
        contextWindowTokens: settings.contextWindowTokens,
        maxOutputTokens: settings.maxOutputTokens,
        autoSummaryInterval: settings.autoSummaryInterval ?? 12
      },
      tunnel: {
        state: tunnelStatus.state,
        binaryAvailable: tunnelStatus.binaryAvailable,
        hasActivePublicUrl: Boolean(tunnelStatus.publicUrl),
        error: tunnelStatus.error ? '穿透服务异常' : null
      },
      campaigns: {
        totalCount: campaigns.length
      },
      storage: repo.getStorageMetrics(),
      realtime: hub.getHubMetrics(),
      llmTransport: getLlmTransportMetrics()
    };

    return { diagnostics: sanitizeDiagnosticsPayload(rawBundle) };
  });

  app.post('/api/settings/test', async (req) => {
    assertHost(req);
    const bodyObj = req.body && typeof req.body === 'object' && !Array.isArray(req.body)
      ? sanitizeLlmSettingsInput(req.body as Record<string, unknown>)
      : req.body;
    const cfg = LlmSettingsSchema.parse(bodyObj);
    const { narrator, gmIntent } = resolveAdapters(cfg);

    const runCheck = async (
      adapter: LlmAdapter,
      provider: string,
      baseUrl: string,
      model: string
    ) => {
      try {
        const res = await adapter.testConnection(cfg);
        if (res.ok) {
          const advisories = collectSafeModelAdvisories({
            provider,
            baseUrl,
            model,
            contextWindowTokens: cfg.contextWindowTokens,
            maxOutputTokens: cfg.maxOutputTokens,
            frequencyPenalty: cfg.frequencyPenalty
          });
          return {
            ok: true,
            detail: advisories.length > 0 ? `模型连接成功（${advisories.join('；')}）` : '模型连接成功'
          };
        }
        const guidance = classifyLlmConnectionError({
          provider,
          baseUrl,
          model,
          rawError: res.detail
        });
        return { ok: false, detail: `${guidance.title}：${guidance.summary}`, guidance };
      } catch (err) {
        const raw = err instanceof Error ? err.message : '连接异常';
        const guidance = classifyLlmConnectionError({
          provider,
          baseUrl,
          model,
          rawError: raw
        });
        return { ok: false, detail: `${guidance.title}：${guidance.summary}`, guidance };
      }
    };

    const main = await runCheck(narrator, cfg.provider, cfg.baseUrl, cfg.model);
    if (!main.ok || !(cfg.gmIntentProvider || cfg.gmIntentModel || cfg.gmIntentBaseUrl || cfg.gmIntentApiKey)) {
      return main;
    }
    const judgeProvider = cfg.gmIntentProvider ?? cfg.provider;
    const judgeBaseUrl = cfg.gmIntentBaseUrl?.trim() || cfg.baseUrl;
    const judgeModel = cfg.gmIntentModel?.trim() || cfg.model;
    const judge = await runCheck(gmIntent, judgeProvider, judgeBaseUrl, judgeModel);
    return {
      ok: judge.ok,
      detail: '叙事 · ' + main.detail + ' / 判官 · ' + judge.detail,
      ...(judge.ok ? {} : { guidance: judge.guidance })
    };
  });

  app.get('/api/settings/local-models', async (req) => {
    assertHost(req);
    type RuntimeResult = {
      id: 'ollama' | 'lmstudio' | 'koboldcpp';
      label: string;
      baseUrl: string;
      status: 'ready' | 'empty' | 'offline';
      models: string[];
      hint: string;
    };

    const probeOllama = async (): Promise<RuntimeResult> => {
      const baseUrl = 'http://127.0.0.1:11434/v1';
      try {
        const res = await fetch('http://127.0.0.1:11434/api/tags', {
          signal: AbortSignal.timeout(1200)
        });
        if (!res.ok) {
          return { id: 'ollama', label: 'Ollama 本地', baseUrl, status: 'offline', models: [], hint: `服务异常 (HTTP ${res.status})` };
        }
        const json = (await res.json()) as { models?: Array<{ name?: string }> };
        const models = (json.models ?? [])
          .map((m) => String(m.name ?? '').trim())
          .filter((name) => Boolean(name) && !isEmbeddingModelId(name))
          .sort((a, b) => Number(isVisionModelId(a)) - Number(isVisionModelId(b)));
        return {
          id: 'ollama',
          label: 'Ollama 本地',
          baseUrl,
          status: models.length > 0 ? 'ready' : 'empty',
          models,
          hint: models.length > 0 ? `检测到 ${models.length} 个本机离线模型，点选即用` : '服务已启动，但尚未下载模型（可运行 ollama pull qwen2.5:7b）'
        };
      } catch {
        return { id: 'ollama', label: 'Ollama 本地', baseUrl, status: 'offline', models: [], hint: '服务未启动 (11434)' };
      }
    };

    const probeOpenAiModels = async (
      id: 'lmstudio' | 'koboldcpp',
      label: string,
      baseUrl: string,
      port: number
    ): Promise<RuntimeResult> => {
      try {
        const res = await fetch(`${baseUrl}/models`, {
          signal: AbortSignal.timeout(1200)
        });
        if (!res.ok) {
          return { id, label, baseUrl, status: 'offline', models: [], hint: `服务异常 (HTTP ${res.status})` };
        }
        const json = (await res.json()) as { data?: Array<{ id?: string }> };
        const models = (json.data ?? []).map((m) => String(m.id ?? '')).filter(Boolean);
        return {
          id,
          label,
          baseUrl,
          status: models.length > 0 ? 'ready' : 'empty',
          models,
          hint: models.length > 0 ? `检测到 ${models.length} 个已加载模型，点选即用` : '服务已启动，但尚未加载模型'
        };
      } catch {
        return { id, label, baseUrl, status: 'offline', models: [], hint: `服务未启动 (${port})` };
      }
    };

    const runtimes = await Promise.all([
      probeOllama(),
      probeOpenAiModels('lmstudio', 'LM Studio 本地', 'http://127.0.0.1:1234/v1', 1234),
      probeOpenAiModels('koboldcpp', 'KoboldCPP 本地', 'http://127.0.0.1:5001/v1', 5001)
    ]);
    return { runtimes };
  });

  app.post('/api/settings/fetch-models', async (req) => {
    assertHost(req);
    const Body = z.object({
      provider: z.enum(['openai-compat', 'anthropic', 'gemini']),
      baseUrl: z.string().trim().min(1).max(500),
      apiKey: z.string().max(500).default('')
    });
    const rawBody = req.body && typeof req.body === 'object' && !Array.isArray(req.body)
      ? {
          ...(req.body as Record<string, unknown>),
          ...(typeof (req.body as Record<string, unknown>).baseUrl === 'string'
            ? { baseUrl: sanitizeBaseUrl(String((req.body as Record<string, unknown>).baseUrl)) }
            : {}),
          ...(typeof (req.body as Record<string, unknown>).apiKey === 'string'
            ? { apiKey: sanitizeApiKey(String((req.body as Record<string, unknown>).apiKey)) }
            : {})
        }
      : req.body;
    const b = Body.parse(rawBody);

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(b.baseUrl);
    } catch {
      throw new ValidationFailedError('Base URL 格式无效，仅支持 http:// 或 https://');
    }
    if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
      throw new ValidationFailedError('Base URL 格式无效，仅支持 http:// 或 https://');
    }

    const cleanBase = sanitizeBaseUrl(b.baseUrl).replace(/\/+$/, '');
    const cleanKey = sanitizeApiKey(b.apiKey);

    const extractOpenAiStyleModels = (json: unknown): string[] => {
      const obj = json && typeof json === 'object' ? (json as Record<string, unknown>) : {};
      const list = Array.isArray(obj.data)
        ? obj.data
        : Array.isArray(obj.models)
          ? obj.models
          : Array.isArray(json)
            ? json
            : [];
      const unique = new Set<string>();
      for (const item of list) {
        const id =
          typeof item === 'string'
            ? item.trim()
            : item && typeof item === 'object'
              ? String((item as { id?: unknown; name?: unknown }).id ?? (item as { name?: unknown }).name ?? '').trim()
              : '';
        if (id) unique.add(id);
      }
      return Array.from(unique).sort((a, b) => a.localeCompare(b));
    };

    const extractErrorSnippet = async (res: Response): Promise<string> => {
      try {
        const raw = (await res.text()).replace(/\s+/g, ' ').trim();
        const sanitized = cleanKey ? raw.split(cleanKey).join('***') : raw;
        return sanitized.slice(0, 240);
      } catch {
        return '';
      }
    };

    try {
      let models: string[] = [];
      let suggestedBaseUrl: string | undefined;

      if (b.provider === 'openai-compat') {
        const headers: Record<string, string> = { Accept: 'application/json' };
        if (cleanKey) headers.Authorization = `Bearer ${cleanKey}`;

        let res = await fetch(`${cleanBase}/models`, {
          headers,
          signal: AbortSignal.timeout(10_000)
        });
        if (res.status === 404 && !/\/v\d+$/i.test(cleanBase)) {
          const fallbackUrl = `${cleanBase}/v1`;
          const retry = await fetch(`${fallbackUrl}/models`, {
            headers,
            signal: AbortSignal.timeout(10_000)
          });
          if (retry.ok) {
            res = retry;
            suggestedBaseUrl = fallbackUrl;
          }
        }
        if (!res.ok) {
          const snippet = await extractErrorSnippet(res);
          return {
            ok: false,
            models: [],
            detail: `拉取失败 (HTTP ${res.status})${snippet ? `: ${snippet}` : ''}`
          };
        }
        models = extractOpenAiStyleModels(await res.json());
      } else if (b.provider === 'anthropic') {
        const url = /\/v\d+$/i.test(cleanBase) ? `${cleanBase}/models` : `${cleanBase}/v1/models`;
        const headers: Record<string, string> = {
          Accept: 'application/json',
          'anthropic-version': '2023-06-01'
        };
        if (cleanKey) headers['x-api-key'] = cleanKey;

        const res = await fetch(url, {
          headers,
          signal: AbortSignal.timeout(10_000)
        });
        if (!res.ok) {
          const snippet = await extractErrorSnippet(res);
          return {
            ok: false,
            models: [],
            detail: `拉取失败 (HTTP ${res.status})${snippet ? `: ${snippet}` : ''}`
          };
        }
        models = extractOpenAiStyleModels(await res.json());
      } else {
        const url = `${cleanBase}/models${cleanKey ? `?key=${encodeURIComponent(cleanKey)}` : ''}`;
        const res = await fetch(url, {
          headers: { Accept: 'application/json' },
          signal: AbortSignal.timeout(10_000)
        });
        if (!res.ok) {
          const snippet = await extractErrorSnippet(res);
          return {
            ok: false,
            models: [],
            detail: `拉取失败 (HTTP ${res.status})${snippet ? `: ${snippet}` : ''}`
          };
        }
        const json = (await res.json()) as {
          models?: Array<{ name?: string; supportedGenerationMethods?: unknown }>;
        };
        const unique = new Set<string>();
        for (const m of json.models ?? []) {
          if (
            Array.isArray(m.supportedGenerationMethods) &&
            !m.supportedGenerationMethods.includes('generateContent')
          ) {
            continue;
          }
          const cleanName = String(m.name ?? '')
            .replace(/^models\//i, '')
            .trim();
          if (cleanName) unique.add(cleanName);
        }
        models = Array.from(unique).sort((a, b) => a.localeCompare(b));
      }

      if (models.length === 0) {
        return {
          ok: true,
          models: [],
          detail: '接口已连通，但未返回可用模型（请直接手动输入模型 ID）',
          ...(suggestedBaseUrl ? { suggestedBaseUrl } : {})
        };
      }
      return {
        ok: true,
        models,
        detail: `成功拉取 ${models.length} 个可用模型`,
        ...(suggestedBaseUrl ? { suggestedBaseUrl } : {})
      };
    } catch {
      return {
        ok: false,
        models: [],
        detail: '连接超时或无法访问该地址，请检查 Base URL、API Key 与网络环境'
      };
    }
  });

  if (options.staticDir && existsSync(options.staticDir)) {
    await app.register(fastifyStatic, {
      root: options.staticDir,
      prefix: '/'
    });
    app.setNotFoundHandler((req, reply) => {
      if (req.url.startsWith('/api/')) {
        return reply.status(404).send({ error: `Not Found: ${req.url}` });
      }
      return reply.sendFile('index.html', join(options.staticDir!));
    });
  }

  app.addHook('onClose', async () => {
    orchestrator.close();
    hub.close();
    tunnel.stop();
    checkpointSqlite(db, options.dbPath);
    db.close();
  });

  return { app, repo, orchestrator, hub };
}
