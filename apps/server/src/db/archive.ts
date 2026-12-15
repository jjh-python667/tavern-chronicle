import { createHash, randomUUID } from 'node:crypto';
import { gunzipSync, gzipSync } from 'node:zlib';
import { isDeepStrictEqual } from 'node:util';
import { matchesImage } from '../image-asset.js';
import { getRulesetPack, InvestigatorStateSchema, TacticalMapStateSchema, isMapEvent, type WorldState } from '@tavern/core';
import type { Campaign } from '@tavern/core';
import { z } from 'zod';
import { withTransaction } from './connection.js';
import { NotFoundError, type Repository, ValidationFailedError } from './repository.js';

export const ARCHIVE_MAX_COMPRESSED_BYTES = 32 * 1024 * 1024;
export const ARCHIVE_MAX_UNCOMPRESSED_BYTES = 64 * 1024 * 1024;
const MAX_SINGLE_ASSET_BYTES = 6 * 1024 * 1024;

interface RawRow {
  [key: string]: unknown;
}

const ArchivePayloadSchema = z.object({
  campaign: z.object({
    id: z.string().min(1),
    name: z.string().min(1),
    mode: z.enum(['tavern', 'ai_gm', 'human_gm']),
    play_style: z.enum(['story', 'classic', 'roguelike', 'oneshot']).optional(),
    director_enabled: z.number().int().min(0).max(1).optional().default(1),
    deduction_difficulty: z.enum(['story_immersion', 'classic_mystery', 'abyss_hardcore']).optional().default('classic_mystery'),
    ruleset_pack_id: z.string().min(1),
    ruleset_version: z.string().min(1),
    active_branch_id: z.string().min(1),
    character_id: z.string().nullable(),
    created_at: z.string().min(1)
  }),
  character: z
    .object({
      id: z.string().min(1),
      name: z.string().min(1),
      avatar_data_url: z.string().nullable(),
      description: z.string(),
      personality: z.string(),
      scenario: z.string(),
      first_mes: z.string(),
      mes_example: z.string(),
      narrative_guidance: z.string(),
      raw_extensions_json: z.string(),
      spec_version: z.string()
    })
    .nullable(),
  seats: z.array(
    z.object({
      id: z.string().min(1),
      name: z.string().min(1),
      role: z.enum(['gm', 'player', 'ai_npc']),
      controller_type: z.enum(['human', 'llm']),
      actor_id: z.string().nullable().optional(),
      claimed_by: z.string().nullable().optional(),
      role_hint: z.string().nullable().optional()
    })
  ),
  branches: z.array(
    z.object({
      id: z.string().min(1),
      name: z.string().min(1),
      head_revision_id: z.string().min(1),
      parent_branch_id: z.string().nullable(),
      forked_from_revision_id: z.string().nullable(),
      created_at: z.string().min(1)
    })
  ),
  revisions: z.array(
    z.object({
      id: z.string().min(1),
      parent_revision_id: z.string().nullable(),
      seq_no: z.number().int().min(0),
      command_id: z.string().nullable(),
      created_at: z.string().min(1)
    })
  ),
  events: z.array(
    z.object({
      id: z.string().min(1),
      revision_id: z.string().min(1),
      seq_in_rev: z.number().int().min(0),
      visibility: z.enum(['public', 'gm_only', 'seat_scoped']),
      visible_seat_id: z.string().nullable(),
      event_type: z.string().min(1),
      payload_json: z.string(),
      created_at: z.string().min(1)
    })
  ),
  narrations: z.array(
    z.object({
      id: z.string().min(1),
      revision_id: z.string().min(1),
      audience: z.enum(['public', 'gm']),
      swipe_index: z.number().int().min(0),
      content: z.string(),
      model_id: z.string(),
      created_at: z.string().min(1)
    })
  ),
  branchNarrationChoices: z.array(
    z.object({
      branch_id: z.string().min(1),
      revision_id: z.string().min(1),
      narration_id: z.string().min(1)
    })
  ),
  branchTextEdits: z.array(
    z.object({
      branch_id: z.string().min(1),
      revision_id: z.string().min(1),
      record_id: z.string().min(1),
      content: z.string()
    })
  ),
  snapshots: z.array(
    z.object({
      revision_id: z.string().min(1),
      state_json: z.string(),
      created_at: z.string().min(1)
    })
  ),
  loreEntries: z.array(
    z.object({
      id: z.string().min(1),
      title: z.string().min(1),
      keys_json: z.string(),
      secondary_keys_json: z.string(),
      content: z.string(),
      visibility: z.enum(['public', 'gm_secret']),
      unlock_clue_id: z.string().nullable(),
      priority: z.number().int(),
      enabled: z.number().int(),
      constant: z.number().int()
    })
  ),
  assets: z.array(
    z.object({
      id: z.string().min(1),
      mime_type: z.string().min(1),
      byte_size: z.number().int().min(1).max(MAX_SINGLE_ASSET_BYTES),
      data_base64: z.string().min(1),
      created_at: z.string().min(1)
    })
  )
});

const ArchiveEnvelopeSchema = z.object({
  format: z.literal('trpgarchive'),
  schemaVersion: z.literal(1),
  exportedAt: z.string().min(1),
  sha256: z.string().regex(/^[a-f0-9]{64}$/),
  payloadJson: z.string().min(2)
});

function sha256Hex(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

type ArchiveData = z.infer<typeof ArchivePayloadSchema>;

function requireReference(ids: Map<string, string>, id: string): string {
  const mapped = ids.get(id);
  if (!mapped) throw new ValidationFailedError('存档存在无效的关联记录');
  return mapped;
}

function validateHistory(data: ArchiveData) {
  const revisions = new Map(data.revisions.map(r => [r.id, r]));
  const branches = new Map(data.branches.map(b => [b.id, b]));
  const roots = data.revisions.filter(r => r.parent_revision_id === null);
  if (roots.length !== 1 || roots[0].seq_no !== 0 || data.branches.filter(b => b.parent_branch_id === null).length !== 1) {
    throw new ValidationFailedError('存档缺少唯一的起始修订或主分支');
  }
  for (const r of data.revisions) {
    if (r.parent_revision_id !== null && revisions.get(r.parent_revision_id)?.seq_no !== r.seq_no - 1) {
      throw new ValidationFailedError('存档修订祖先链不完整');
    }
  }

  const reachable = new Set<string>();
  const members = new Map<string, Set<string>>();
  const checked = new Set<string>();
  for (const branch of data.branches) {
    const chain = new Set<string>();
    let ancestor = branch;
    while (!checked.has(ancestor.id) && ancestor.parent_branch_id !== null) {
      const parent = branches.get(ancestor.parent_branch_id);
      if (!parent || chain.has(ancestor.id)) throw new ValidationFailedError('存档分支祖先链无效');
      chain.add(ancestor.id);
      ancestor = parent;
    }
    for (const id of chain) checked.add(id);
    const path = new Set<string>();
    let revision = revisions.get(branch.head_revision_id);
    if (!revision) throw new ValidationFailedError('存档分支头修订缺失');
    while (revision) {
      path.add(revision.id);
      reachable.add(revision.id);
      revision = revision.parent_revision_id === null ? undefined : revisions.get(revision.parent_revision_id);
    }
    members.set(branch.id, path);
  }
  if (reachable.size !== data.revisions.length) throw new ValidationFailedError('存档中存在孤立修订');
  for (const b of data.branches) {
    const fork = b.forked_from_revision_id;
    if (b.parent_branch_id === null ? fork !== null :
      !fork || !members.get(b.parent_branch_id)?.has(fork) || !members.get(b.id)?.has(fork)) {
      throw new ValidationFailedError('存档分叉锚点无效');
    }
  }
  const narrations = new Map(data.narrations.map(n => [n.id, n.revision_id]));
  const events = new Map(data.events.map(e => [e.id, e.revision_id]));
  for (const c of data.branchNarrationChoices) {
    if (!members.get(c.branch_id)?.has(c.revision_id) || narrations.get(c.narration_id) !== c.revision_id) {
      throw new ValidationFailedError('分支旁白与修订不匹配');
    }
  }
  for (const t of data.branchTextEdits) {
    const owner = narrations.get(t.record_id) ?? events.get(t.record_id);
    if (!members.get(t.branch_id)?.has(t.revision_id) || owner !== t.revision_id) {
      throw new ValidationFailedError('分支校对与修订不匹配');
    }
  }
  return roots[0].id;
}

const snapshotSchema = z.object({
  rulesetPackId: z.string(), rulesetVersion: z.string(), round: z.number().int().nonnegative(),
  scene: z.object({ location: z.string(), time: z.string(), tension: z.string(), backdropDataUrl: z.string().nullable().optional() }),
  investigators: z.record(z.string(), InvestigatorStateSchema),
  discoveredClues: z.array(z.object({ id: z.string() })),
  secretNotes: z.array(z.object({ id: z.string() })), facts: z.array(z.string()),
  handouts: z.array(z.object({ id: z.string() })).optional(),
  tacticalMap: TacticalMapStateSchema.nullish(),
  clocks: z.array(z.object({ id: z.string(), current: z.number(), max: z.number().positive(), visibility: z.enum(['public', 'gm_only']) })).optional(),
  npcTracks: z.array(z.object({ id: z.string(), name: z.string() })).optional(),
  momentum: z.number().int().min(0).max(3).optional(),
  omenTension: z.number().int().min(0).max(6).optional(),
  partyBond: z.number().int().min(0).max(3).optional(),
  recentDestinyIds: z.array(z.string()).optional(),
  recentFlavorLineIds: z.array(z.string()).optional(),
  lastRollDrama: z.string().optional(),
  moduleDestinyEvents: z.array(z.object({ id: z.string() }).passthrough()).optional(),
  openDestiny: z.object({ cardId: z.string() }).passthrough().nullable().optional(),
  deductions: z.array(z.object({ id: z.string(), title: z.string() }).passthrough()).optional(),
  solvedDeductionIds: z.array(z.string()).optional(),
  illuminated: z.boolean().optional(),
  sceneDarkness: z.boolean().optional(),
  consecutiveFailures: z.number().int().min(0).optional(),
  npcTrustAdvances: z.record(z.string(), z.number().int().min(0)).optional(),
  npcSocialHits: z.record(z.string(), z.number().int().min(0)).optional(),
  director: z.record(z.string(), z.unknown()).optional(),
  meta: z.record(z.string(), z.unknown()).optional()
});

// Remap structural references only. User-authored prose and actor/skill dictionary keys are local to a campaign.
function prepareHistory(data: ArchiveData, seatMap: Map<string, string>, assetMap: Map<string, string>,
  revMap: Map<string, string>, loreMap: Map<string, string>) {
  const rootId = validateHistory(data);
  const pack = getRulesetPack(data.campaign.ruleset_pack_id);
  if (pack.manifest.packId !== data.campaign.ruleset_pack_id) throw new ValidationFailedError('存档规则包无效');
  const references = new Map([
    ['seatId', seatMap], ['visibleSeatId', seatMap], ['targetSeatId', seatMap], ['senderSeatId', seatMap],
    ['assetId', assetMap], ['revisionId', revMap], ['sourceRevisionId', revMap], ['loreEntryId', loreMap]
  ]);
  function remap(json: string, eventType?: string) {
    return JSON.parse(json, (key, value) => {
      if (eventType === 'CHECK_REQUESTED' && key === 'targetSeatId' && value === 'all') return value;
      if ((key === 'seatSlices' || key === 'silentPlayerTurns') && value && typeof value === 'object' && !Array.isArray(value)) {
        return Object.fromEntries(
          Object.entries(value as Record<string, unknown>).map(([k, v]) => [seatMap.get(k) ?? k, v])
        );
      }
      const ids = references.get(key);
      return ids && typeof value === 'string' ? requireReference(ids, value) : value;
    });
  }

  const snapshots = new Map<string, WorldState>();
  for (const snap of data.snapshots) {
    requireReference(revMap, snap.revision_id);
    const state: WorldState = remap(snap.state_json);
    if (!snapshotSchema.safeParse(state).success || state.rulesetPackId !== data.campaign.ruleset_pack_id ||
        state.rulesetVersion !== data.campaign.ruleset_version) {
      throw new ValidationFailedError('存档快照无效或规则包不一致');
    }
    snapshots.set(snap.revision_id, state);
    snap.state_json = JSON.stringify(state);
  }
  const initial = snapshots.get(rootId);
  if (!initial) throw new ValidationFailedError('存档缺少初始快照');
  const dndOnly = new Set(['DND_ATTACK_RESOLVED', 'SPELL_CAST', 'SAVING_THROW_RESOLVED', 'DEATH_SAVE_RESOLVED', 'REST_TAKEN']);
  const cocOnly = new Set(['COC_COMBAT_RESOLVED', 'SAN_CHECK_RESOLVED', 'SKILLS_GROWN']);
  const eventGroups = new Map<string, ArchiveData['events']>();
  for (const e of data.events) {
    requireReference(revMap, e.revision_id);
    if ((initial.rulesetPackId === 'coc7e-subset' && dndOnly.has(e.event_type)) ||
        (initial.rulesetPackId === 'dnd5e-subset' && cocOnly.has(e.event_type))) {
      throw new ValidationFailedError('存档事件与规则包不一致');
    }
    const payload = z.record(z.string(), z.unknown()).parse(remap(e.payload_json, e.event_type));
    const target = e.visible_seat_id === null ? null : requireReference(seatMap, e.visible_seat_id);
    if ((e.event_type === 'CLOCK_ADVANCED' && payload.visibility !== e.visibility) ||
        (e.visibility === 'seat_scoped') !== Boolean(target) ||
        (e.event_type !== 'CHECK_REQUESTED' && (payload.targetSeatId ?? null) !== target) ||
        (e.event_type === 'PRIVATE_MESSAGE_SENT' && (!target || !payload.senderSeatId)) ||
        ((isMapEvent(e.event_type) || e.event_type === 'GM_SECRET_RECORDED') && e.visibility !== 'gm_only')) {
      throw new ValidationFailedError('存档事件可见范围异常');
    }
    e.payload_json = JSON.stringify(payload);
    const group = eventGroups.get(e.revision_id) ?? [];
    group.push(e);
    eventGroups.set(e.revision_id, group);
  }
  // Replay each edge once, including inactive branches, before acquiring the write lock.
  const children = new Map<string, string[]>();
  for (const r of data.revisions) {
    if (r.parent_revision_id === null) continue;
    const group = children.get(r.parent_revision_id) ?? [];
    group.push(r.id);
    children.set(r.parent_revision_id, group);
  }
  const snapshotRows = new Map(data.snapshots.map(row => [row.revision_id, row]));
  // Recognize only exact historical seat copies observed on this ancestry.
  const pending = [{ id: rootId, state: initial, legacy: new Map<string, WorldState['discoveredClues'][number]>() }];
  while (pending.length) {
    let { id, state, legacy } = pending.pop()!;
    const events = eventGroups.get(id) ?? [];
    events.sort((a, b) => a.seq_in_rev - b.seq_in_rev);
    for (const [index, e] of events.entries()) {
      if (id === rootId || e.seq_in_rev !== index) throw new ValidationFailedError('事件序列无效');
      const payload = JSON.parse(e.payload_json);
      if (e.event_type === 'CLOCK_ADVANCED') {
        const clock = state.clocks?.find(c => c.id === payload.clockId);
        if (clock?.visibility === 'gm_only' && e.visibility !== 'gm_only') {
          throw new ValidationFailedError('存档中的私有时钟被公开');
        }
      }
      if (e.event_type === 'DEDUCTION_SOLVED' && payload.unlockClueId && e.visibility === 'public') {
        const prior = state.discoveredClues.find(c => c.id === payload.unlockClueId);
        if (prior?.visibleSeatId) legacy = new Map(legacy).set(prior.id, prior);
      }
      state = pack.reduce(state, { eventType: e.event_type, payload });
    }
    const snap = snapshots.get(id);
    if (snap && !isDeepStrictEqual(JSON.parse(JSON.stringify(state)), snap)) {
      const previous = { ...state, discoveredClues: state.discoveredClues.map(c => legacy.get(c.id) ?? c) };
      if (!legacy.size || !isDeepStrictEqual(JSON.parse(JSON.stringify(previous)), snap)) {
        throw new ValidationFailedError('存档快照与事件重放结果不一致');
      }
      snapshotRows.get(id)!.state_json = JSON.stringify(state);
    }
    for (const child of children.get(id) ?? []) pending.push({ id: child, state, legacy });
  }
}

export function exportCampaignArchive(repo: Repository, campaignId: string): {
  filename: string;
  bytes: Buffer;
} {
  const db = repo.db;
  const campRow = db.prepare('SELECT * FROM campaigns WHERE id = ?').get(campaignId) as RawRow | undefined;
  if (!campRow) {
    throw new NotFoundError(`找不到战役: ${campaignId}`);
  }

  const charId = campRow.character_id ? String(campRow.character_id) : null;
  const charRow = charId
    ? ((db.prepare('SELECT * FROM characters WHERE id = ?').get(charId) as RawRow | undefined) ?? null)
    : null;

  const seats = db.prepare('SELECT id, name, role, controller_type, actor_id, claimed_by, role_hint FROM seats WHERE campaign_id = ?').all(campaignId) as RawRow[];
  const branches = db.prepare('SELECT id, name, head_revision_id, parent_branch_id, forked_from_revision_id, created_at FROM branches WHERE campaign_id = ?').all(campaignId) as RawRow[];
  const revisions = db.prepare('SELECT id, parent_revision_id, seq_no, command_id, created_at FROM revisions WHERE campaign_id = ? ORDER BY seq_no ASC').all(campaignId) as RawRow[];
  const events = db.prepare('SELECT id, revision_id, seq_in_rev, visibility, visible_seat_id, event_type, payload_json, created_at FROM events WHERE campaign_id = ? ORDER BY rowid ASC').all(campaignId) as RawRow[];
  const narrations = db.prepare('SELECT id, revision_id, audience, swipe_index, content, model_id, created_at FROM narrations WHERE campaign_id = ? ORDER BY rowid ASC').all(campaignId) as RawRow[];
  const branchIds = branches.map((b) => String(b.id));
  const branchNarrationChoices =
    branchIds.length > 0
      ? (db
          .prepare(
            `SELECT branch_id, revision_id, narration_id FROM branch_narration_choices WHERE branch_id IN (${branchIds.map(() => '?').join(',')})`
          )
          .all(...branchIds) as RawRow[])
      : [];
  const branchTextEdits =
    branchIds.length > 0
      ? (db
          .prepare(
            `SELECT branch_id, revision_id, record_id, content FROM branch_text_edits WHERE branch_id IN (${branchIds.map(() => '?').join(',')})`
          )
          .all(...branchIds) as RawRow[])
      : [];
  const snapshots = db.prepare('SELECT revision_id, state_json, created_at FROM snapshots WHERE campaign_id = ?').all(campaignId) as RawRow[];
  const loreEntries = db.prepare('SELECT id, title, keys_json, secondary_keys_json, content, visibility, unlock_clue_id, priority, enabled, constant FROM lore_entries WHERE campaign_id = ?').all(campaignId) as RawRow[];
  const rawAssets = db.prepare('SELECT id, mime_type, byte_size, data_blob, created_at FROM campaign_assets WHERE campaign_id = ?').all(campaignId) as RawRow[];

  const payload = {
    campaign: {
      id: String(campRow.id),
      name: String(campRow.name),
      mode: String(campRow.mode),
      play_style: String(campRow.play_style || 'classic'),
      director_enabled: campRow.director_enabled === undefined ? 1 : Number(campRow.director_enabled) ? 1 : 0,
      deduction_difficulty: String(campRow.deduction_difficulty || 'classic_mystery'),
      ruleset_pack_id: String(campRow.ruleset_pack_id),
      ruleset_version: String(campRow.ruleset_version),
      active_branch_id: String(campRow.active_branch_id),
      character_id: charId,
      created_at: String(campRow.created_at)
    },
    character: charRow
      ? {
          id: String(charRow.id),
          name: String(charRow.name),
          avatar_data_url: charRow.avatar_data_url ? String(charRow.avatar_data_url) : null,
          description: String(charRow.description),
          personality: String(charRow.personality),
          scenario: String(charRow.scenario),
          first_mes: String(charRow.first_mes),
          mes_example: String(charRow.mes_example),
          narrative_guidance: String(charRow.narrative_guidance),
          raw_extensions_json: String(charRow.raw_extensions_json),
          spec_version: String(charRow.spec_version)
        }
      : null,
    seats,
    branches,
    revisions,
    events,
    narrations,
    branchNarrationChoices,
    branchTextEdits,
    snapshots,
    loreEntries,
    assets: rawAssets.map((a) => ({
      id: String(a.id),
      mime_type: String(a.mime_type),
      byte_size: Number(a.byte_size),
      data_base64: Buffer.from(a.data_blob as Uint8Array).toString('base64'),
      created_at: String(a.created_at)
    }))
  };

  const payloadJson = JSON.stringify(payload);
  const envelope = {
    format: 'trpgarchive' as const,
    schemaVersion: 1 as const,
    exportedAt: new Date().toISOString(),
    sha256: sha256Hex(payloadJson),
    payloadJson
  };
  const encoded = Buffer.from(JSON.stringify(envelope), 'utf8');
  if (encoded.length > ARCHIVE_MAX_UNCOMPRESSED_BYTES) throw new ValidationFailedError('战役超过存档解压上限');
  const bytes = gzipSync(encoded);
  if (bytes.length > ARCHIVE_MAX_COMPRESSED_BYTES) throw new ValidationFailedError('战役超过存档压缩上限');
  const slug = String(campRow.name).replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 32) || campaignId;
  return { filename: `${slug}.trpgarchive`, bytes };
}

export function importCampaignArchive(repo: Repository, compressedBytes: Buffer): Campaign {
  if (!Buffer.isBuffer(compressedBytes) || compressedBytes.length === 0) {
    throw new ValidationFailedError('存档文件不能为空');
  }
  if (compressedBytes.length > ARCHIVE_MAX_COMPRESSED_BYTES) {
    throw new ValidationFailedError('存档体积超过 32 MiB 上限');
  }

  let rawJson: string;
  try {
    const unzipped = gunzipSync(compressedBytes, { maxOutputLength: ARCHIVE_MAX_UNCOMPRESSED_BYTES });
    rawJson = unzipped.toString('utf8');
  } catch {
    throw new ValidationFailedError('无法解压 .trpgarchive 存档（文件损坏、格式无效或超过 64 MiB 解压上限）');
  }

  let envelopeRaw: unknown;
  try {
    envelopeRaw = JSON.parse(rawJson);
  } catch {
    throw new ValidationFailedError('存档 JSON 格式无效');
  }
  const envParsed = ArchiveEnvelopeSchema.safeParse(envelopeRaw);
  if (!envParsed.success) {
    throw new ValidationFailedError('存档头部结构校验失败');
  }
  const env = envParsed.data;
  if (sha256Hex(env.payloadJson) !== env.sha256) {
    throw new ValidationFailedError('存档 SHA-256 校验失败，文件可能已被篡改或损坏');
  }

  let payloadRaw: unknown;
  try {
    payloadRaw = JSON.parse(env.payloadJson);
  } catch {
    throw new ValidationFailedError('存档载荷 JSON 无效');
  }
  const payloadParsed = ArchivePayloadSchema.safeParse(payloadRaw);
  if (!payloadParsed.success) {
    throw new ValidationFailedError('存档内容校验失败');
  }
  try {
    return restoreCampaign(repo, payloadParsed.data);
  } catch (err) {
    if (err instanceof ValidationFailedError) throw err;
    throw new ValidationFailedError('存档数据损坏或存在冲突记录');
  }
}

function restoreCampaign(repo: Repository, data: ArchiveData): Campaign {
  if ((data.character?.id ?? null) !== data.campaign.character_id ||
      !data.seats.some(s => s.role === 'player') || !data.seats.some(s => s.role === 'gm')) {
    throw new ValidationFailedError('存档角色或席位不完整');
  }
  if (data.character) JSON.parse(data.character.raw_extensions_json);
  for (const entry of data.loreEntries) {
    z.array(z.string()).parse(JSON.parse(entry.keys_json));
    z.array(z.string()).parse(JSON.parse(entry.secondary_keys_json));
  }
  const decodedAssets = data.assets.map(a => {
    const buf = Buffer.from(a.data_base64, 'base64');
    if (buf.length !== a.byte_size || buf.toString('base64') !== a.data_base64 || !matchesImage(buf, a.mime_type)) {
      throw new ValidationFailedError('存档图片资源损坏');
    }
    return { oldId: a.id, mimeType: a.mime_type, bytes: buf, createdAt: a.created_at };
  });

  // Build fresh ID mappings so imports never collide with existing records
  const newCampaignId = `camp_${randomUUID().slice(0, 8)}`;
  const newCharId = data.character ? `char_${randomUUID().slice(0, 10)}` : null;
  const seatMap = new Map<string, string>();
  data.seats.forEach((s, i) => seatMap.set(s.id, `seat_arc_${i}_${randomUUID().slice(0, 6)}`));
  const branchMap = new Map<string, string>();
  data.branches.forEach((b, i) => branchMap.set(b.id, `br_arc_${i}_${randomUUID().slice(0, 6)}`));
  const revMap = new Map<string, string>();
  data.revisions.forEach((r, i) => revMap.set(r.id, `rev_arc_${i}_${randomUUID().slice(0, 8)}`));
  const eventMap = new Map<string, string>();
  data.events.forEach((e, i) => eventMap.set(e.id, `ev_arc_${i}_${randomUUID().slice(0, 8)}`));
  const narMap = new Map<string, string>();
  data.narrations.forEach((n, i) => narMap.set(n.id, `nar_arc_${i}_${randomUUID().slice(0, 8)}`));
  const assetMap = new Map<string, string>();
  decodedAssets.forEach((a) => assetMap.set(a.oldId, `map_${randomUUID()}`));

  const loreMap = new Map(data.loreEntries.map(l => [l.id, `lore_${randomUUID()}`]));
  prepareHistory(data, seatMap, assetMap, revMap, loreMap);

  const newActiveBranchId = branchMap.get(data.campaign.active_branch_id);
  if (!newActiveBranchId) {
    throw new ValidationFailedError('存档引用了不存在的活跃分支');
  }

  return withTransaction(repo.db, () => {
    const db = repo.db;
    if (data.character && newCharId) {
      db.prepare(
        `INSERT INTO characters (id, name, avatar_data_url, description, personality, scenario, first_mes, mes_example, narrative_guidance, raw_extensions_json, spec_version)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        newCharId,
        data.character.name,
        data.character.avatar_data_url,
        data.character.description,
        data.character.personality,
        data.character.scenario,
        data.character.first_mes,
        data.character.mes_example,
        data.character.narrative_guidance,
        data.character.raw_extensions_json,
        data.character.spec_version
      );
    }

    db.prepare(
      `INSERT INTO campaigns (id, name, mode, play_style, director_enabled, deduction_difficulty, ruleset_pack_id, ruleset_version, active_branch_id, character_id, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      newCampaignId,
      data.campaign.name,
      data.campaign.mode,
      data.campaign.play_style ?? 'classic',
      data.campaign.deduction_difficulty === 'abyss_hardcore' ? 0 : (data.campaign.director_enabled ?? 1),
      data.campaign.deduction_difficulty ?? 'classic_mystery',
      data.campaign.ruleset_pack_id,
      data.campaign.ruleset_version,
      newActiveBranchId,
      newCharId,
      data.campaign.created_at
    );

    for (const a of decodedAssets) {
      db.prepare(
        `INSERT INTO campaign_assets (id, campaign_id, mime_type, byte_size, data_blob, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).run(assetMap.get(a.oldId)!, newCampaignId, a.mimeType, a.bytes.length, a.bytes, a.createdAt);
    }

    let firstPlayerClaimed = false;
    for (const s of data.seats) {
      let claimedBy: string | null = null;
      if (s.role === 'player' && !firstPlayerClaimed) {
        claimedBy = '房主';
        firstPlayerClaimed = true;
      } else if (s.role === 'gm' && data.campaign.mode === 'human_gm') {
        claimedBy = '房主';
      }
      db.prepare(
        `INSERT INTO seats (id, campaign_id, name, role, controller_type, actor_id, claimed_by, role_hint)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        seatMap.get(s.id)!,
        newCampaignId,
        s.name,
        s.role,
        s.controller_type,
        s.actor_id ?? null,
        claimedBy,
        s.role_hint ?? null
      );
    }

    for (const r of data.revisions) {
      const parentId = r.parent_revision_id ? revMap.get(r.parent_revision_id) ?? null : null;
      if (r.parent_revision_id && !parentId) {
        throw new ValidationFailedError('存档修订祖先链不完整');
      }
      db.prepare(
        `INSERT INTO revisions (id, campaign_id, parent_revision_id, seq_no, command_id, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).run(revMap.get(r.id)!, newCampaignId, parentId, r.seq_no, null, r.created_at);
    }

    for (const b of data.branches) {
      const headRev = revMap.get(b.head_revision_id);
      if (!headRev) throw new ValidationFailedError('存档分支头修订缺失');
      const parentBr = b.parent_branch_id ? branchMap.get(b.parent_branch_id) ?? null : null;
      const forkedRev = b.forked_from_revision_id ? revMap.get(b.forked_from_revision_id) ?? null : null;
      db.prepare(
        `INSERT INTO branches (id, campaign_id, name, head_revision_id, parent_branch_id, forked_from_revision_id, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      ).run(branchMap.get(b.id)!, newCampaignId, b.name, headRev, parentBr, forkedRev, b.created_at);
    }

    for (const e of data.events) {
      const revId = revMap.get(e.revision_id);
      if (!revId) throw new ValidationFailedError('存档事件引用了不存在的修订');
      const visSeat = e.visible_seat_id ? seatMap.get(e.visible_seat_id) ?? null : null;
      db.prepare(
        `INSERT INTO events (id, campaign_id, revision_id, seq_in_rev, visibility, visible_seat_id, event_type, payload_json, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        eventMap.get(e.id)!,
        newCampaignId,
        revId,
        e.seq_in_rev,
        e.visibility,
        visSeat,
        e.event_type,
        e.payload_json,
        e.created_at
      );
    }

    for (const n of data.narrations) {
      const revId = revMap.get(n.revision_id);
      if (!revId) throw new ValidationFailedError('存档旁白引用了不存在的修订');
      db.prepare(
        `INSERT INTO narrations (id, campaign_id, revision_id, audience, swipe_index, content, model_id, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(narMap.get(n.id)!, newCampaignId, revId, n.audience, n.swipe_index, n.content, n.model_id, n.created_at);
    }

    for (const c of data.branchNarrationChoices) {
      const bId = branchMap.get(c.branch_id);
      const rId = revMap.get(c.revision_id);
      const nId = narMap.get(c.narration_id);
      if (!bId || !rId || !nId) throw new ValidationFailedError('存档分支记录不完整');
      db.prepare(
        `INSERT INTO branch_narration_choices (branch_id, revision_id, narration_id) VALUES (?, ?, ?)`
      ).run(bId, rId, nId);
    }

    for (const t of data.branchTextEdits) {
      const bId = branchMap.get(t.branch_id);
      const rId = revMap.get(t.revision_id);
      const recId = narMap.get(t.record_id) ?? eventMap.get(t.record_id);
      if (!bId || !rId || !recId) throw new ValidationFailedError('存档分支记录不完整');
      db.prepare(
        `INSERT INTO branch_text_edits (branch_id, revision_id, record_id, content) VALUES (?, ?, ?, ?)`
      ).run(bId, rId, recId, t.content);
    }

    for (const snap of data.snapshots) {
      const revId = revMap.get(snap.revision_id);
      if (!revId) throw new ValidationFailedError('存档快照关联无效');
      db.prepare(
        `INSERT INTO snapshots (revision_id, campaign_id, state_json, created_at) VALUES (?, ?, ?, ?)`
      ).run(revId, newCampaignId, snap.state_json, snap.created_at);
    }

    for (const l of data.loreEntries) {
      db.prepare(
        `INSERT INTO lore_entries (id, campaign_id, title, keys_json, secondary_keys_json, content, visibility, unlock_clue_id, priority, enabled, constant)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        loreMap.get(l.id)!,
        newCampaignId,
        l.title,
        l.keys_json,
        l.secondary_keys_json,
        l.content,
        l.visibility,
        l.unlock_clue_id,
        l.priority,
        l.enabled,
        l.constant
      );
    }

    return repo.getCampaign(newCampaignId)!;
  });
}
