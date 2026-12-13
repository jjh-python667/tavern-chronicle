import { createHash, randomUUID } from 'node:crypto';
import { gunzipSync, gzipSync } from 'node:zlib';
import { getRulesetPack } from '@tavern/core';
import type { Campaign } from '@tavern/core';
import { z } from 'zod';
import { withTransaction } from './connection.js';
import { NotFoundError, type Repository, ValidationFailedError } from './repository.js';

export const ARCHIVE_MAX_COMPRESSED_BYTES = 32 * 1024 * 1024;
export const ARCHIVE_MAX_UNCOMPRESSED_BYTES = 64 * 1024 * 1024;
const ALLOWED_ASSET_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const MAX_SINGLE_ASSET_BYTES = 6 * 1024 * 1024;

interface RawRow {
  [key: string]: unknown;
}

const ArchivePayloadSchema = z.object({
  campaign: z.object({
    id: z.string().min(1),
    name: z.string().min(1),
    mode: z.enum(['tavern', 'ai_gm', 'human_gm']),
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

function remapEventPayload(
  eventType: string,
  payloadJson: string,
  seatMap: Map<string, string>,
  assetMap: Map<string, string>
): string {
  let obj: Record<string, unknown>;
  try {
    obj = JSON.parse(payloadJson) as Record<string, unknown>;
  } catch {
    return payloadJson;
  }
  if (typeof obj.targetSeatId === 'string' && seatMap.has(obj.targetSeatId)) {
    obj.targetSeatId = seatMap.get(obj.targetSeatId);
  }
  if (typeof obj.senderSeatId === 'string' && seatMap.has(obj.senderSeatId)) {
    obj.senderSeatId = seatMap.get(obj.senderSeatId);
  }
  if (eventType === 'TACTICAL_MAP_SET' && typeof obj.assetId === 'string' && assetMap.has(obj.assetId)) {
    obj.assetId = assetMap.get(obj.assetId);
  }
  return JSON.stringify(obj);
}

function remapSnapshotState(
  stateJson: string,
  seatMap: Map<string, string>,
  assetMap: Map<string, string>
): string {
  let state: Record<string, unknown>;
  try {
    state = JSON.parse(stateJson) as Record<string, unknown>;
  } catch {
    return stateJson;
  }
  const map = state.tacticalMap as Record<string, unknown> | null | undefined;
  if (map && typeof map.assetId === 'string' && assetMap.has(map.assetId)) {
    map.assetId = assetMap.get(map.assetId);
  }
  if (Array.isArray(state.discoveredClues)) {
    for (const clue of state.discoveredClues as Array<Record<string, unknown>>) {
      if (typeof clue.visibleSeatId === 'string' && seatMap.has(clue.visibleSeatId)) {
        clue.visibleSeatId = seatMap.get(clue.visibleSeatId);
      }
    }
  }
  if (Array.isArray(state.handouts)) {
    for (const h of state.handouts as Array<Record<string, unknown>>) {
      if (typeof h.visibleSeatId === 'string' && seatMap.has(h.visibleSeatId)) {
        h.visibleSeatId = seatMap.get(h.visibleSeatId);
      }
    }
  }
  return JSON.stringify(state);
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
  const bytes = gzipSync(Buffer.from(JSON.stringify(envelope), 'utf8'));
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
    throw new ValidationFailedError(`存档内容校验失败: ${payloadParsed.error.issues[0]?.message ?? ''}`);
  }
  const data = payloadParsed.data;

  // Verify ruleset is registered
  try {
    getRulesetPack(data.campaign.ruleset_pack_id);
  } catch {
    throw new ValidationFailedError(`该存档依赖未安装的规则包: ${data.campaign.ruleset_pack_id}`);
  }

  // Validate asset MIME types & byte sizes before touching DB
  const decodedAssets = data.assets.map((a) => {
    if (!ALLOWED_ASSET_MIMES.has(a.mime_type)) {
      throw new ValidationFailedError(`不支持的存档资源类型: ${a.mime_type}`);
    }
    const buf = Buffer.from(a.data_base64, 'base64');
    if (buf.length === 0 || buf.length > MAX_SINGLE_ASSET_BYTES) {
      throw new ValidationFailedError(`存档图片资源大小异常: ${a.id}`);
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
      `INSERT INTO campaigns (id, name, mode, ruleset_pack_id, ruleset_version, active_branch_id, character_id, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      newCampaignId,
      data.campaign.name,
      data.campaign.mode,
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
        remapEventPayload(e.event_type, e.payload_json, seatMap, assetMap),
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
      if (bId && rId && nId) {
        db.prepare(
          `INSERT INTO branch_narration_choices (branch_id, revision_id, narration_id) VALUES (?, ?, ?)`
        ).run(bId, rId, nId);
      }
    }

    for (const t of data.branchTextEdits) {
      const bId = branchMap.get(t.branch_id);
      const rId = revMap.get(t.revision_id);
      const recId = narMap.get(t.record_id) ?? eventMap.get(t.record_id);
      if (bId && rId && recId) {
        db.prepare(
          `INSERT INTO branch_text_edits (branch_id, revision_id, record_id, content) VALUES (?, ?, ?, ?)`
        ).run(bId, rId, recId, t.content);
      }
    }

    for (const snap of data.snapshots) {
      const revId = revMap.get(snap.revision_id);
      if (!revId) continue;
      db.prepare(
        `INSERT INTO snapshots (revision_id, campaign_id, state_json, created_at) VALUES (?, ?, ?, ?)`
      ).run(revId, newCampaignId, remapSnapshotState(snap.state_json, seatMap, assetMap), snap.created_at);
    }

    for (const l of data.loreEntries) {
      db.prepare(
        `INSERT INTO lore_entries (id, campaign_id, title, keys_json, secondary_keys_json, content, visibility, unlock_clue_id, priority, enabled, constant)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        `lore_${randomUUID().slice(0, 10)}`,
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

    const imported = repo.getCampaign(newCampaignId)!;
    // Sanity check deterministic replay on active branch head right inside transaction
    const head = repo.getBranch(newActiveBranchId)!.headRevisionId;
    repo.reconstructStateAtRevision(imported, head);
    return imported;
  });
}
