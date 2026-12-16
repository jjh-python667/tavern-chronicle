import { getRealityLayer, type BanquetGameState, type Platform4GameState } from '@tavern/core';
import { randomBytes, randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import {
  BUILTIN_MODULE_PACKS,
  DEMO_COC_CHARACTER,
  DEMO_COC_INVESTIGATOR,
  DEMO_COC_LORE,
  LiveDiceSource,
  LlmSettingsSchema,
  MODULE_GREYSTONE_RUINS,
  ModulePackSchema,
  TUTORIAL_MODULE_PACK,
  createInitialDirectorState,
  createInitialMetaState,
  evaluateAutoMetaTriggers,
  evaluateDirectorStep,
  generateCoc7eInvestigator,
  generateDnd5eHero,
  getRulesetPack,
  moduleDetails,
  projectWorldStateForAudience,
  resolveActiveLoopSliceId,
  revealDeductionClue,
  rollingDigest,
  replayState,
  validateModulePack
} from '@tavern/core';
import type {
  Branch,
  Campaign,
  CampaignMode,
  CampaignPlayStyle,
  CharacterCard,
  Command,
  DeductionDifficulty,
  DiceSource,
  GameEvent,
  InvestigatorState,
  LlmSettings,
  LoreEntry,
  ModulePack,
  Narration,
  Revision,
  RosterCharacterRecord,
  Seat,
  WorldState
} from '@tavern/core';
import type { Consequence } from '../engine/intent.js';
import { loadCommunityModulePacks } from '../modules/community.js';
import { withTransaction } from './connection.js';

export class ForbiddenError extends Error {
  readonly statusCode = 403;
  constructor(message: string) {
    super(message);
    this.name = 'ForbiddenError';
  }
}

export class RevisionConflictError extends Error {
  readonly statusCode = 409;
  constructor(message: string) {
    super(message);
    this.name = 'RevisionConflictError';
  }
}

export class ValidationFailedError extends Error {
  readonly statusCode = 400;
  constructor(message: string) {
    super(message);
    this.name = 'ValidationFailedError';
  }
}

export class NotFoundError extends Error {
  readonly statusCode = 404;
  constructor(message: string) {
    super(message);
    this.name = 'NotFoundError';
  }
}

interface RawRow {
  [key: string]: unknown;
}

const SQL_IN_CHUNK_SIZE = 400;
const STATE_CACHE_LIMIT = 64;

function chunkIds<T>(items: T[], size = SQL_IN_CHUNK_SIZE): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

interface StateCacheEntry {
  snapRevId: string | null;
  snapJson: string | null;
  eventCount: number;
  state: WorldState;
}

export class Repository {
  private readonly stateCache = new Map<string, StateCacheEntry>();
  private stateCacheHits = 0;
  private stateCacheMisses = 0;

  constructor(
    public readonly db: DatabaseSync,
    private readonly defaultRng: DiceSource = new LiveDiceSource()
  ) {}

  private cacheState(
    campaignId: string,
    revisionId: string,
    entry: StateCacheEntry
  ): void {
    const key = `${campaignId}:${revisionId}`;
    this.stateCache.delete(key);
    this.stateCache.set(key, {
      snapRevId: entry.snapRevId,
      snapJson: entry.snapJson,
      eventCount: entry.eventCount,
      state: structuredClone(entry.state)
    });
    if (this.stateCache.size > STATE_CACHE_LIMIT) {
      const oldest = this.stateCache.keys().next().value;
      if (oldest !== undefined) this.stateCache.delete(oldest);
    }
  }

  private getCachedState(
    campaignId: string,
    revisionId: string,
    snapRevId: string | null,
    snapJson: string | null,
    eventCount: number
  ): WorldState | null {
    const key = `${campaignId}:${revisionId}`;
    const hit = this.stateCache.get(key);
    if (
      !hit ||
      hit.snapRevId !== snapRevId ||
      hit.snapJson !== snapJson ||
      hit.eventCount !== eventCount
    ) {
      this.stateCacheMisses += 1;
      if (hit) this.stateCache.delete(key);
      return null;
    }
    this.stateCacheHits += 1;
    // Refresh LRU recency
    this.stateCache.delete(key);
    this.stateCache.set(key, hit);
    return structuredClone(hit.state);
  }

  invalidateCampaignCache(campaignId: string): void {
    const prefix = `${campaignId}:`;
    for (const key of this.stateCache.keys()) {
      if (key.startsWith(prefix)) this.stateCache.delete(key);
    }
  }

  getStorageMetrics(): {
    campaigns: number;
    revisions: number;
    events: number;
    snapshots: number;
    journalMode: string;
    pageCount: number;
    pageSize: number;
    estimatedDbBytes: number;
    stateCacheSize: number;
    stateCacheHits: number;
    stateCacheMisses: number;
  } {
    const count = (table: string) => Number((this.db.prepare(`SELECT COUNT(*) as cnt FROM ${table}`).get() as { cnt: number }).cnt);
    const jmRow = this.db.prepare('PRAGMA journal_mode').get() as Record<string, unknown> | undefined;
    const pcRow = this.db.prepare('PRAGMA page_count').get() as Record<string, unknown> | undefined;
    const psRow = this.db.prepare('PRAGMA page_size').get() as Record<string, unknown> | undefined;
    const pageCount = Number(pcRow ? Object.values(pcRow)[0] : 0);
    const pageSize = Number(psRow ? Object.values(psRow)[0] : 0);
    return {
      campaigns: count('campaigns'),
      revisions: count('revisions'),
      events: count('events'),
      snapshots: count('snapshots'),
      journalMode: String(jmRow ? Object.values(jmRow)[0] : 'unknown'),
      pageCount,
      pageSize,
      estimatedDbBytes: pageCount * pageSize,
      stateCacheSize: this.stateCache.size,
      stateCacheHits: this.stateCacheHits,
      stateCacheMisses: this.stateCacheMisses
    };
  }

  verifyDatabaseIntegrity(): { ok: boolean; detail: string } {
    try {
      const row = this.db.prepare('PRAGMA quick_check(1)').get() as Record<string, unknown> | undefined;
      const result = String(row ? Object.values(row)[0] : 'unknown');
      return { ok: result.toLowerCase() === 'ok', detail: result };
    } catch (err) {
      return { ok: false, detail: err instanceof Error ? err.message : 'integrity check failed' };
    }
  }

  saveAsset(campaignId: string, mimeType: string, data: Buffer) {
    if (!this.getCampaign(campaignId)) throw new NotFoundError('战役不存在');
    const assetId = 'map_' + randomUUID();
    this.db.prepare(`INSERT INTO campaign_assets (id,campaign_id,mime_type,byte_size,data_blob,created_at)
      VALUES (?, ?, ?, ?, ?, ?)`).run(assetId, campaignId, mimeType, data.length, data, new Date().toISOString());
    return { assetId, mimeType, byteSize: data.length };
  }

  assertAsset(campaignId: string, assetId: string) {
    const row = this.db.prepare('SELECT campaign_id FROM campaign_assets WHERE id = ?').get(assetId);
    if (!row) throw new NotFoundError('地图资源不存在');
    if (row.campaign_id !== campaignId) throw new ForbiddenError('无权访问其他战役的资源');
  }

  getAsset(campaignId: string, assetId: string) {
    const row = this.db.prepare('SELECT mime_type, data_blob FROM campaign_assets WHERE campaign_id = ? AND id = ?')
      .get(campaignId, assetId)!;
    return { mimeType: String(row.mime_type), bytes: Buffer.from(row.data_blob as Uint8Array) };
  }

  listCampaigns(): Campaign[] {
    const rows = this.db
      .prepare('SELECT * FROM campaigns ORDER BY created_at DESC')
      .all() as RawRow[];
    return rows.map((r) => ({
      id: String(r.id),
      name: String(r.name),
      mode: r.mode as CampaignMode,
      playStyle: (r.play_style as CampaignPlayStyle) || 'classic',
      directorEnabled: r.director_enabled === undefined ? true : Number(r.director_enabled) !== 0,
      deductionDifficulty: (r.deduction_difficulty as DeductionDifficulty) || 'classic_mystery',
      rulesetPackId: String(r.ruleset_pack_id),
      rulesetVersion: String(r.ruleset_version),
      activeBranchId: String(r.active_branch_id),
      characterId: r.character_id ? String(r.character_id) : null,
      createdAt: String(r.created_at)
    }));
  }

  getCampaign(campaignId: string): Campaign | null {
    const r = this.db.prepare('SELECT * FROM campaigns WHERE id = ?').get(campaignId) as RawRow | undefined;
    if (!r) return null;
    return {
      id: String(r.id),
      name: String(r.name),
      mode: r.mode as CampaignMode,
      playStyle: (r.play_style as CampaignPlayStyle) || 'classic',
      directorEnabled: r.director_enabled === undefined ? true : Number(r.director_enabled) !== 0,
      deductionDifficulty: (r.deduction_difficulty as DeductionDifficulty) || 'classic_mystery',
      rulesetPackId: String(r.ruleset_pack_id),
      rulesetVersion: String(r.ruleset_version),
      activeBranchId: String(r.active_branch_id),
      characterId: r.character_id ? String(r.character_id) : null,
      createdAt: String(r.created_at)
    };
  }

  deleteCampaign(campaignId: string): void {
    this.invalidateCampaignCache(campaignId);
    this.db.prepare('DELETE FROM campaigns WHERE id = ?').run(campaignId);
  }

  renameCampaign(campaignId: string, name: string): Campaign {
    const clean = name.trim();
    if (!clean) throw new ValidationFailedError('战役名称不能为空');
    const camp = this.getCampaign(campaignId);
    if (!camp) throw new NotFoundError(`找不到战役: ${campaignId}`);
    this.db.prepare('UPDATE campaigns SET name = ? WHERE id = ?').run(clean, campaignId);
    return { ...camp, name: clean };
  }

  updateCampaignPlayStyle(campaignId: string, playStyle: CampaignPlayStyle): Campaign {
    const camp = this.getCampaign(campaignId);
    if (!camp) throw new NotFoundError(`找不到战役: ${campaignId}`);
    this.db.prepare('UPDATE campaigns SET play_style = ? WHERE id = ?').run(playStyle, campaignId);
    return { ...camp, playStyle };
  }

  updateCampaignDirectorConfig(
    campaignId: string,
    patch: { directorEnabled?: boolean; deductionDifficulty?: DeductionDifficulty }
  ): Campaign {
    const camp = this.getCampaign(campaignId);
    if (!camp) throw new NotFoundError(`找不到战役: ${campaignId}`);
    const nextDifficulty: DeductionDifficulty = patch.deductionDifficulty ?? camp.deductionDifficulty ?? 'classic_mystery';
    const nextEnabled =
      nextDifficulty === 'abyss_hardcore'
        ? false
        : patch.directorEnabled !== undefined
          ? patch.directorEnabled
          : (camp.directorEnabled ?? true);
    this.db
      .prepare('UPDATE campaigns SET director_enabled = ?, deduction_difficulty = ? WHERE id = ?')
      .run(nextEnabled ? 1 : 0, nextDifficulty, campaignId);
    return {
      ...camp,
      directorEnabled: nextEnabled,
      deductionDifficulty: nextDifficulty
    };
  }

  updateCharacterCard(
    campaignId: string,
    patch: {
      name?: string;
      description?: string;
      personality?: string;
      scenario?: string;
      narrativeGuidance?: string;
      avatarDataUrl?: string | null;
    }
  ): CharacterCard {
    const camp = this.getCampaign(campaignId);
    if (!camp) throw new NotFoundError(`找不到战役: ${campaignId}`);
    const existing = this.getCharacter(camp.characterId);
    if (!existing) throw new NotFoundError('当前战役未关联角色卡');
    const next: CharacterCard = {
      ...existing,
      ...(patch.name !== undefined ? { name: patch.name.trim() || existing.name } : {}),
      ...(patch.description !== undefined ? { description: patch.description } : {}),
      ...(patch.personality !== undefined ? { personality: patch.personality } : {}),
      ...(patch.scenario !== undefined ? { scenario: patch.scenario } : {}),
      ...(patch.narrativeGuidance !== undefined ? { narrativeGuidance: patch.narrativeGuidance } : {}),
      ...(patch.avatarDataUrl !== undefined ? { avatarDataUrl: patch.avatarDataUrl } : {})
    };
    return this.saveCharacter(next);
  }

  getSeats(campaignId: string): Seat[] {
    const rows = this.db.prepare('SELECT * FROM seats WHERE campaign_id = ?').all(campaignId) as RawRow[];
    return rows.map((r) => ({
      id: String(r.id),
      campaignId: String(r.campaign_id),
      name: String(r.name),
      role: r.role as Seat['role'],
      controllerType: r.controller_type as Seat['controllerType'],
      actorId: r.actor_id ? String(r.actor_id) : null,
      claimedBy: r.claimed_by ? String(r.claimed_by) : null,
      roleHint: r.role_hint ? String(r.role_hint) : null
    }));
  }

  getBranches(campaignId: string): Branch[] {
    const rows = this.db
      .prepare('SELECT * FROM branches WHERE campaign_id = ? ORDER BY created_at ASC')
      .all(campaignId) as RawRow[];
    return rows.map((r) => ({
      id: String(r.id),
      campaignId: String(r.campaign_id),
      name: String(r.name),
      headRevisionId: String(r.head_revision_id),
      parentBranchId: r.parent_branch_id ? String(r.parent_branch_id) : null,
      forkedFromRevisionId: r.forked_from_revision_id ? String(r.forked_from_revision_id) : null,
      createdAt: String(r.created_at)
    }));
  }

  getBranch(branchId: string): Branch | null {
    const r = this.db.prepare('SELECT * FROM branches WHERE id = ?').get(branchId) as RawRow | undefined;
    if (!r) return null;
    return {
      id: String(r.id),
      campaignId: String(r.campaign_id),
      name: String(r.name),
      headRevisionId: String(r.head_revision_id),
      parentBranchId: r.parent_branch_id ? String(r.parent_branch_id) : null,
      forkedFromRevisionId: r.forked_from_revision_id ? String(r.forked_from_revision_id) : null,
      createdAt: String(r.created_at)
    };
  }

  getCharacter(characterId: string | null): CharacterCard | null {
    if (!characterId) return null;
    const r = this.db.prepare('SELECT * FROM characters WHERE id = ?').get(characterId) as RawRow | undefined;
    if (!r) return null;
    return {
      id: String(r.id),
      name: String(r.name),
      avatarDataUrl: r.avatar_data_url ? String(r.avatar_data_url) : null,
      description: String(r.description),
      personality: String(r.personality),
      scenario: String(r.scenario),
      firstMes: String(r.first_mes),
      mesExample: String(r.mes_example),
      narrativeGuidance: String(r.narrative_guidance),
      rawExtensions: JSON.parse(String(r.raw_extensions_json || '{}')),
      specVersion: r.spec_version as CharacterCard['specVersion']
    };
  }

  saveCharacter(card: CharacterCard): CharacterCard {
    this.db
      .prepare(
        `INSERT OR REPLACE INTO characters
        (id, name, avatar_data_url, description, personality, scenario, first_mes, mes_example, narrative_guidance, raw_extensions_json, spec_version)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        card.id,
        card.name,
        card.avatarDataUrl ?? null,
        card.description,
        card.personality,
        card.scenario,
        card.firstMes,
        card.mesExample,
        card.narrativeGuidance,
        JSON.stringify(card.rawExtensions ?? {}),
        card.specVersion
      );
    return card;
  }

  getLoreEntries(campaignId: string): LoreEntry[] {
    const rows = this.db
      .prepare('SELECT * FROM lore_entries WHERE campaign_id = ? ORDER BY priority DESC')
      .all(campaignId) as RawRow[];
    return rows.map((r) => ({
      id: String(r.id),
      campaignId: String(r.campaign_id),
      title: String(r.title),
      keys: JSON.parse(String(r.keys_json)),
      secondaryKeys: JSON.parse(String(r.secondary_keys_json)),
      content: String(r.content),
      visibility: r.visibility as LoreEntry['visibility'],
      unlockClueId: r.unlock_clue_id ? String(r.unlock_clue_id) : null,
      priority: Number(r.priority),
      enabled: Boolean(r.enabled),
      constant: Boolean(r.constant)
    }));
  }

  addLoreEntry(campaignId: string, entry: Omit<LoreEntry, 'id' | 'campaignId'>): LoreEntry {
    const id = `lore_${randomUUID().slice(0, 8)}`;
    this.db
      .prepare(
        `INSERT INTO lore_entries
        (id, campaign_id, title, keys_json, secondary_keys_json, content, visibility, unlock_clue_id, priority, enabled, constant)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        id,
        campaignId,
        entry.title,
        JSON.stringify(entry.keys ?? []),
        JSON.stringify(entry.secondaryKeys ?? []),
        entry.content,
        entry.visibility ?? 'public',
        entry.unlockClueId ?? null,
        entry.priority ?? 100,
        entry.enabled === false ? 0 : 1,
        entry.constant ? 1 : 0
      );
    return { ...entry, id, campaignId };
  }

  addLoreEntriesBatch(campaignId: string, entries: Array<Omit<LoreEntry, 'id' | 'campaignId'>>): LoreEntry[] {
    return withTransaction(this.db, () => entries.map((e) => this.addLoreEntry(campaignId, e)));
  }

  getCommandRecord(commandId: string): {
    commandId: string;
    campaignId: string;
    branchId: string;
    expectedRevisionId: string;
    seatId: string;
    actionType: string;
    revisionId: string;
  } | null {
    const row = this.db.prepare('SELECT * FROM commands WHERE command_id = ?').get(commandId) as RawRow | undefined;
    if (!row) return null;
    return {
      commandId: String(row.command_id),
      campaignId: String(row.campaign_id),
      branchId: String(row.branch_id),
      expectedRevisionId: String(row.expected_revision_id),
      seatId: String(row.seat_id),
      actionType: String(row.action_type),
      revisionId: String(row.revision_id)
    };
  }

  assertRevisionInBranchAncestry(campaignId: string, branchId: string, revisionId: string): Branch {
    const branch = this.getBranch(branchId);
    if (!branch || branch.campaignId !== campaignId) {
      throw new NotFoundError(`找不到分支: ${branchId}`);
    }
    const ancestry = this.getRevisionAncestry(campaignId, branch.headRevisionId);
    if (!ancestry.some((r) => r.id === revisionId)) {
      throw new ValidationFailedError(`版本 ${revisionId} 不属于分支 ${branchId} 的祖先链`);
    }
    return branch;
  }

  updateLoreEntry(campaignId: string, loreId: string, patch: Partial<Pick<LoreEntry, 'enabled' | 'visibility' | 'content' | 'title'>>): void {
    const existing = this.db
      .prepare('SELECT * FROM lore_entries WHERE id = ? AND campaign_id = ?')
      .get(loreId, campaignId) as RawRow | undefined;
    if (!existing) throw new NotFoundError(`找不到世界书条目: ${loreId}`);
    this.db
      .prepare(
        `UPDATE lore_entries
         SET enabled = ?, visibility = ?, content = ?, title = ?
         WHERE id = ? AND campaign_id = ?`
      )
      .run(
        patch.enabled !== undefined ? (patch.enabled ? 1 : 0) : Number(existing.enabled),
        patch.visibility ?? String(existing.visibility),
        patch.content ?? String(existing.content),
        patch.title ?? String(existing.title),
        loreId,
        campaignId
      );
  }

  deleteLoreEntry(campaignId: string, loreId: string): void {
    this.db.prepare('DELETE FROM lore_entries WHERE id = ? AND campaign_id = ?').run(loreId, campaignId);
  }

  getRevisionAncestry(campaignId: string, headRevisionId: string): Revision[] {
    const rows = this.db
      .prepare(
        `WITH RECURSIVE anc AS (
           SELECT id, campaign_id, parent_revision_id, seq_no, command_id, created_at
           FROM revisions
           WHERE id = ? AND campaign_id = ?
           UNION ALL
           SELECT r.id, r.campaign_id, r.parent_revision_id, r.seq_no, r.command_id, r.created_at
           FROM revisions r
           JOIN anc a ON r.id = a.parent_revision_id
         )
         SELECT * FROM anc ORDER BY seq_no ASC`
      )
      .all(headRevisionId, campaignId) as RawRow[];

    return rows.map((r) => ({
      id: String(r.id),
      campaignId: String(r.campaign_id),
      parentRevisionId: r.parent_revision_id ? String(r.parent_revision_id) : null,
      seqNo: Number(r.seq_no),
      commandId: r.command_id ? String(r.command_id) : null,
      createdAt: String(r.created_at)
    }));
  }

  getRevision(revisionId: string): Revision | null {
    const r = this.db.prepare('SELECT * FROM revisions WHERE id = ?').get(revisionId) as RawRow | undefined;
    if (!r) return null;
    return {
      id: String(r.id),
      campaignId: String(r.campaign_id),
      parentRevisionId: r.parent_revision_id ? String(r.parent_revision_id) : null,
      seqNo: Number(r.seq_no),
      commandId: r.command_id ? String(r.command_id) : null,
      createdAt: String(r.created_at)
    };
  }

  getAllCampaignRevisionsCount(campaignId: string): number {
    const row = this.db.prepare('SELECT COUNT(*) as cnt FROM revisions WHERE campaign_id = ?').get(campaignId) as { cnt: number };
    return Number(row.cnt);
  }

  getEventsForRevisions(revisionIds: string[]): GameEvent[] {
    if (revisionIds.length === 0) return [];
    const collected: Array<RawRow & { seq_no: number }> = [];
    for (const batch of chunkIds(revisionIds)) {
      const placeholders = batch.map(() => '?').join(',');
      const rows = this.db
        .prepare(
          `SELECT e.*, r.seq_no
           FROM events e
           JOIN revisions r ON r.id = e.revision_id
           WHERE e.revision_id IN (${placeholders})
           ORDER BY r.seq_no ASC, e.seq_in_rev ASC`
        )
        .all(...batch) as Array<RawRow & { seq_no: number }>;
      collected.push(...rows);
    }
    if (revisionIds.length > SQL_IN_CHUNK_SIZE) {
      collected.sort((a, b) => Number(a.seq_no) - Number(b.seq_no) || Number(a.seq_in_rev) - Number(b.seq_in_rev));
    }

    return collected.map((r) => ({
      id: String(r.id),
      campaignId: String(r.campaign_id),
      revisionId: String(r.revision_id),
      seqInRev: Number(r.seq_in_rev),
      visibility: r.visibility as GameEvent['visibility'],
      visibleSeatId: r.visible_seat_id ? String(r.visible_seat_id) : null,
      eventType: String(r.event_type),
      payload: JSON.parse(String(r.payload_json)),
      createdAt: String(r.created_at)
    }));
  }

  reconstructStateAtRevision(campaign: Campaign, headRevisionId: string): {
    ancestry: Revision[];
    state: WorldState;
    allEvents: GameEvent[];
  } {
    const ruleset = getRulesetPack(campaign.rulesetPackId);
    const ancestry = this.getRevisionAncestry(campaign.id, headRevisionId);
    if (ancestry.length === 0) {
      throw new NotFoundError(`找不到版本链头节点: ${headRevisionId}`);
    }
    const revIds = ancestry.map((r) => r.id);
    const allEvents = this.getEventsForRevisions(revIds);

    let bestSnap: { revision_id: string; state_json: string; seq_no: number } | null = null;
    for (const batch of chunkIds(revIds)) {
      const placeholders = batch.map(() => '?').join(',');
      const snapRow = this.db
        .prepare(
          `SELECT s.revision_id, s.state_json, r.seq_no
           FROM snapshots s
           JOIN revisions r ON r.id = s.revision_id
           WHERE s.revision_id IN (${placeholders})
           ORDER BY r.seq_no DESC
           LIMIT 1`
        )
        .get(...batch) as { revision_id: string; state_json: string; seq_no: number } | undefined;
      if (snapRow && (!bestSnap || Number(snapRow.seq_no) > Number(bestSnap.seq_no))) {
        bestSnap = snapRow;
      }
    }

    const snapRevId = bestSnap ? String(bestSnap.revision_id) : null;
    const snapJson = bestSnap ? String(bestSnap.state_json) : null;
    const cached = this.getCachedState(campaign.id, headRevisionId, snapRevId, snapJson, allEvents.length);
    if (cached) {
      return { ancestry, state: cached, allEvents };
    }

    let baseState: WorldState;
    let suffixEvents: GameEvent[];

    if (bestSnap) {
      const snapSeq = Number(bestSnap.seq_no);
      baseState = JSON.parse(String(bestSnap.state_json)) as WorldState;
      const suffixRevIds = new Set(ancestry.filter((r) => r.seqNo > snapSeq).map((r) => r.id));
      suffixEvents = allEvents.filter((e) => suffixRevIds.has(e.revisionId));
      // v1.9–2.0 snapshots could retain a seat-only copy after a public deduction.
      if (baseState.discoveredClues.some(c => c.visibleSeatId)) {
        for (const ev of allEvents) {
          if (ev.eventType === 'DEDUCTION_SOLVED' && ev.visibility === 'public' && !suffixRevIds.has(ev.revisionId)
              && baseState.discoveredClues.some(c => c.visibleSeatId && c.id === ev.payload.unlockClueId)) {
            revealDeductionClue(baseState, ev.payload);
          }
        }
      }
    } else {
      baseState = ruleset.createInitialState();
      suffixEvents = allEvents;
    }

    const state = replayState(ruleset, baseState, suffixEvents);
    this.cacheState(campaign.id, headRevisionId, {
      snapRevId,
      snapJson,
      eventCount: allEvents.length,
      state
    });
    return { ancestry, state, allEvents };
  }

  getNarrationsForRevision(revisionId: string): Narration[] {
    return this.getNarrationsByRevision([revisionId]).get(revisionId) ?? [];
  }

  getNarrationsByRevision(ids: string[], edits?: Map<string, string>): Map<string, Narration[]> {
    const result = new Map<string, Narration[]>();
    if (!ids.length) return result;
    for (const batch of chunkIds(ids)) {
      const rows = this.db
        .prepare(`SELECT * FROM narrations WHERE revision_id IN (${batch.map(() => '?').join(',')}) ORDER BY swipe_index`)
        .all(...batch);
      for (const r of rows) {
        const revisionId = String(r.revision_id);
        const list = result.get(revisionId) ?? [];
        list.push({
          id: String(r.id), campaignId: String(r.campaign_id), revisionId,
          audience: r.audience as Narration['audience'], swipeIndex: Number(r.swipe_index), isActive: false,
          content: edits?.get(String(r.id)) ?? String(r.content),
          modelId: String(r.model_id), createdAt: String(r.created_at)
        });
        result.set(revisionId, list);
      }
    }
    return result;
  }

  getBranchNarrationChoices(branchId: string): Record<string, string> {
    const rows = this.db
      .prepare('SELECT revision_id, narration_id FROM branch_narration_choices WHERE branch_id = ?')
      .all(branchId) as RawRow[];
    const map: Record<string, string> = {};
    for (const r of rows) {
      map[String(r.revision_id)] = String(r.narration_id);
    }
    return map;
  }

  commitCommandAtomic(
    cmd: Command,
    rng: DiceSource = this.defaultRng,
    effects: Consequence[] = []
  ): {
    idempotentHit: boolean;
    revision: Revision;
    events: GameEvent[];
    state: WorldState;
  } {
    return withTransaction(this.db, () => this.commitCommandWithinTx(cmd, rng, effects));
  }

  private commitCommandWithinTx(
    cmd: Command,
    rng: DiceSource = this.defaultRng,
    effects: Consequence[] = []
  ): {
    idempotentHit: boolean;
    revision: Revision;
    events: GameEvent[];
    state: WorldState;
  } {
    const existingCmd = this.db
        .prepare('SELECT * FROM commands WHERE command_id = ?')
        .get(cmd.commandId) as RawRow | undefined;

      const campaign = this.getCampaign(cmd.campaignId);
      if (!campaign) throw new NotFoundError(`找不到战役: ${cmd.campaignId}`);

      if (existingCmd) {
        if (
          String(existingCmd.campaign_id) !== cmd.campaignId ||
          String(existingCmd.branch_id) !== cmd.branchId ||
          String(existingCmd.expected_revision_id) !== cmd.expectedRevisionId ||
          String(existingCmd.seat_id) !== cmd.seatId ||
          String(existingCmd.action_type) !== cmd.actionType
        ) {
          throw new RevisionConflictError(`commandId ${cmd.commandId} 与已提交命令上下文不一致`);
        }
        const revId = String(existingCmd.revision_id);
        const rev = this.getRevision(revId)!;
        const events = this.getEventsForRevisions([revId]);
        const { state } = this.reconstructStateAtRevision(campaign, revId);
        return { idempotentHit: true, revision: rev, events, state };
      }

      const branch = this.getBranch(cmd.branchId);
      if (!branch || branch.campaignId !== cmd.campaignId) {
        throw new NotFoundError(`找不到分支: ${cmd.branchId}`);
      }
      if (branch.headRevisionId !== cmd.expectedRevisionId) {
        throw new RevisionConflictError(
          `版本冲突: 期望 ${cmd.expectedRevisionId}，但分支当前头版本为 ${branch.headRevisionId}`
        );
      }

      const seats = this.getSeats(cmd.campaignId);
      const seat = seats.find((s) => s.id === cmd.seatId);
      if (!seat) {
        throw new ValidationFailedError(`无效席位: ${cmd.seatId}`);
      }

      const { ancestry, state: currentState, allEvents } = this.reconstructStateAtRevision(campaign, branch.headRevisionId);
      const headRev = ancestry[ancestry.length - 1];
      const ruleset = getRulesetPack(campaign.rulesetPackId);

      const validation = ruleset.validate(currentState, cmd, seat);
      if (!validation.ok) {
        if (seat.role !== 'gm' && (cmd.actionType === 'MOVE_MAP_TOKEN' || validation.error.startsWith('仅 '))) {
          throw new ForbiddenError(validation.error);
        }
        throw new ValidationFailedError(validation.error);
      }
      if (cmd.actionType === 'SET_TACTICAL_MAP' && typeof cmd.payload.assetId === 'string') {
        this.assertAsset(cmd.campaignId, cmd.payload.assetId);
      }

      const drafts = ruleset.adjudicate(currentState, cmd, rng);
      const activeSliceId = currentState.meta?.loopSlice?.enabled
        ? resolveActiveLoopSliceId(
            currentState,
            seat.id,
            typeof cmd.payload.actorId === 'string' ? cmd.payload.actorId : (seat.actorId ?? undefined)
          )
        : undefined;
      const SLICE_LOCAL_EVENTS = new Set([
        'DIALOGUE_SPOKEN',
        'SKILL_CHECK_RESOLVED',
        'SAN_CHECK_RESOLVED',
        'CLUE_REVEALED',
        'DEDUCTION_SOLVED',
        'FACT_ESTABLISHED',
        'GM_SECRET_RECORDED',
        'COC_COMBAT_RESOLVED',
        'DND_ATTACK_RESOLVED',
        'SAVING_THROW_RESOLVED',
        'SPELL_CAST',
        'PUNCH_CARD_RECORDED'
      ]);
      const tagSliceIfLocal = (draft: { eventType: string; payload: Record<string, unknown> }) => {
        if (
          SLICE_LOCAL_EVENTS.has(draft.eventType) &&
          draft.payload.crossSlice !== true &&
          !draft.payload._loopSliceId
        ) {
          const explicitSlice =
            typeof draft.payload.loopSliceId === 'string' && draft.payload.loopSliceId.trim()
              ? draft.payload.loopSliceId.trim()
              : undefined;
          const resolvedSlice = explicitSlice ?? activeSliceId;
          if (resolvedSlice) {
            draft.payload._loopSliceId = resolvedSlice;
          }
        }
      };

      if (campaign.mode === 'ai_gm') {
        const gm = seats.find(s => s.role === 'gm');
        const clockMod = currentState.director?.activeDirective?.pacingAdjustment?.clockDeltaMod ?? 0;
        const apply = (
          effect:
            | Consequence
            | { actionType: 'UPDATE_SUMMARY'; payload: { summary: string } }
            | { actionType: 'ADJUST_STAT'; payload: { actorId: string; stat: 'hp' | 'san' | 'mp' | 'luck'; delta: number; reason?: string } }
        ) => {
          if (!gm) throw new ValidationFailedError('未找到主持席位');
          let effPayload: Record<string, unknown> = effect.payload as Record<string, unknown>;
          if (effect.actionType === 'ADVANCE_CLOCK' && 'nonLethal' in effect && effect.nonLethal && Number(effPayload.delta) > 0 && clockMod !== 0) {
            const adjustedDelta = Math.max(0, Number(effPayload.delta) + clockMod);
            if (adjustedDelta === 0) return;
            effPayload = { ...effPayload, delta: adjustedDelta };
          }
          const followup = { ...cmd, actionType: effect.actionType, payload: effPayload, seatId: gm.id };
          const valid = ruleset.validate(currentState, followup, gm);
          if (!valid.ok) throw new ValidationFailedError(valid.error);
          drafts.push(...ruleset.adjudicate(currentState, followup, rng));
        };
        // Effects are server-only arguments, never deserialized from a player command.
        const check = drafts.find(e => e.eventType === 'SKILL_CHECK_RESOLVED' || e.eventType === 'SAN_CHECK_RESOLVED');
        if (check?.payload.success === true || cmd.actionType === 'SPEAK') {
          effects.forEach(apply);
        } else if (
          check &&
          check.payload.success === false &&
          currentState.director?.activeDirective?.failForwardEnabled === true
        ) {
          const criticalClues = effects.filter(
            (e): e is Extract<Consequence, { actionType: 'REVEAL_CLUE' }> =>
              e.actionType === 'REVEAL_CLUE' && Boolean(e.critical)
          );
          for (const clueEff of criticalClues) {
            apply({
              actionType: 'REVEAL_CLUE',
              payload: { ...clueEff.payload, failForward: true },
              critical: true,
              failForwardCost: clueEff.failForwardCost,
              loopSliceId: clueEff.loopSliceId
            });
            const cost = clueEff.failForwardCost;
            if (cost?.clockId && currentState.clocks?.some((c) => c.id === cost.clockId)) {
              apply({
                actionType: 'ADVANCE_CLOCK',
                payload: { clockId: cost.clockId, delta: cost.clockDelta ?? 1, reason: '强行推进代价' }
              });
            } else {
              const targetActorId = String(check.payload.actorId ?? seat.actorId ?? '');
              const targetActor = currentState.investigators[targetActorId];
              if (targetActor) {
                const stat: 'hp' | 'san' | 'luck' =
                  cost?.stat ?? (campaign.rulesetPackId === 'dnd5e-subset' ? 'hp' : 'san');
                const curVal = Number(targetActor[stat] ?? 0);
                const amt = cost?.amount ?? 1;
                const safeDeduct = Math.min(amt, Math.max(0, curVal - 1));
                if (safeDeduct > 0) {
                  apply({
                    actionType: 'ADJUST_STAT',
                    payload: { actorId: targetActorId, stat, delta: -safeDeduct, reason: '导演 Fail-Forward 代价' }
                  });
                }
              }
            }
          }
        }
        if (check || cmd.actionType === 'SPEAK') {
          const interval = this.getSettings().autoSummaryInterval;
          if (interval && (currentState.round + 1) % interval === 0) {
            drafts.forEach(tagSliceIfLocal);
            const summary = rollingDigest([...allEvents, ...drafts]);
            if (summary) apply({ actionType: 'UPDATE_SUMMARY', payload: { summary } });
          }
        }
      }

      for (const d of drafts) {
        if (d.eventType === 'CLUE_REVEALED') {
          const config = moduleDetails(this.getCharacter(campaign.characterId));
          const template = config.clues.find(c => c.id === d.payload.clueId)?.handoutTemplate;
          if (template) d.payload.handoutTemplate = template;
        }
        tagSliceIfLocal(d);
      }

      // Deterministic auto meta-narrative triggers (truth breaches & silent alpha->beta history mutations)
      let simulatedAfterDrafts = currentState;
      for (const d of drafts) {
        simulatedAfterDrafts = ruleset.reduce(simulatedAfterDrafts, d);
      }
      const autoMetaDrafts = evaluateAutoMetaTriggers(simulatedAfterDrafts, drafts);
      for (const mDraft of autoMetaDrafts) {
        drafts.push(mDraft);
        simulatedAfterDrafts = ruleset.reduce(simulatedAfterDrafts, mDraft);
      }

      // Evaluate AI Director step deterministically after gameplay turns (purely event-sourced, never touches RNG)
      const DIRECTOR_TURN_ACTIONS = new Set([
        'SPEAK',
        'ATTEMPT_CHECK',
        'SAN_CHECK',
        'RESOLVE_COC_COMBAT',
        'RESOLVE_DND_ATTACK',
        'SUBMIT_DEDUCTION',
        'USE_ITEM'
      ]);
      if (simulatedAfterDrafts.director && DIRECTOR_TURN_ACTIONS.has(cmd.actionType)) {
        const charCard = campaign.characterId ? this.getCharacter(campaign.characterId) : null;
        const moduleHints = moduleDetails(charCard).directorHints;
        const { next: nextDirector } = evaluateDirectorStep(simulatedAfterDrafts.director, {
          round: simulatedAfterDrafts.round,
          state: simulatedAfterDrafts,
          eventsInTurn: drafts,
          seats,
          actingSeatId: seat.id,
          moduleHints
        });
        drafts.push({
          visibility: 'gm_only',
          eventType: 'DIRECTOR_UPDATED',
          payload: { director: nextDirector }
        });
      }
      const now = new Date().toISOString();
      const newRevId = `rev_${randomUUID().slice(0, 12)}`;
      const newSeqNo = headRev.seqNo + 1;

      this.db
        .prepare(
          'INSERT INTO revisions (id, campaign_id, parent_revision_id, seq_no, command_id, created_at) VALUES (?, ?, ?, ?, ?, ?)'
        )
        .run(newRevId, cmd.campaignId, headRev.id, newSeqNo, cmd.commandId, now);

      this.db
        .prepare(
          'INSERT INTO commands (command_id, campaign_id, branch_id, expected_revision_id, seat_id, action_type, payload_json, revision_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
        )
        .run(
          cmd.commandId,
          cmd.campaignId,
          cmd.branchId,
          cmd.expectedRevisionId,
          cmd.seatId,
          cmd.actionType,
          JSON.stringify(cmd.payload),
          newRevId,
          now
        );

      const committedEvents: GameEvent[] = [];
      let nextState = currentState;

      drafts.forEach((draft, idx) => {
        const evId = `ev_${randomUUID().slice(0, 12)}`;
        const payloadJson = JSON.stringify(draft.payload);
        const normalizedPayload = JSON.parse(payloadJson) as Record<string, unknown>;
        this.db
          .prepare(
            'INSERT INTO events (id, campaign_id, revision_id, seq_in_rev, visibility, visible_seat_id, event_type, payload_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
          )
          .run(
            evId,
            cmd.campaignId,
            newRevId,
            idx,
            draft.visibility,
            draft.visibleSeatId ?? null,
            draft.eventType,
            payloadJson,
            now
          );
        const ev: GameEvent = {
          id: evId,
          campaignId: cmd.campaignId,
          revisionId: newRevId,
          seqInRev: idx,
          visibility: draft.visibility,
          visibleSeatId: draft.visibleSeatId ?? null,
          eventType: draft.eventType,
          payload: normalizedPayload,
          createdAt: now
        };
        committedEvents.push(ev);
        nextState = ruleset.reduce(nextState, ev);
      });

      this.db.prepare('UPDATE branches SET head_revision_id = ? WHERE id = ?').run(newRevId, cmd.branchId);
      this.db.prepare('UPDATE campaigns SET active_branch_id = ? WHERE id = ?').run(cmd.branchId, cmd.campaignId);

      // Save periodic or clue-boundary snapshot
      const hasClue = committedEvents.some((e) => e.eventType === 'CLUE_REVEALED');
      if (newSeqNo % 8 === 0 || hasClue) {
        this.db
          .prepare('INSERT OR REPLACE INTO snapshots (revision_id, campaign_id, state_json, created_at) VALUES (?, ?, ?, ?)')
          .run(newRevId, cmd.campaignId, JSON.stringify(nextState), now);
      }

      const revision: Revision = {
        id: newRevId,
        campaignId: cmd.campaignId,
        parentRevisionId: headRev.id,
        seqNo: newSeqNo,
        commandId: cmd.commandId,
        createdAt: now
      };

      return { idempotentHit: false, revision, events: committedEvents, state: nextState };
  }

  /**
   * Saves the initial (swipeIndex=0) narration for a newly committed turn on its originating branch.
   * Never auto-forks or mutates active_branch_id even if another turn advanced headRevisionId while streaming.
   */
  saveInitialNarration(params: {
    campaignId: string;
    branchId: string;
    revisionId: string;
    content: string;
    modelId: string;
    audience?: 'public' | 'gm';
  }): Narration {
    return withTransaction(this.db, () => {
      this.assertRevisionInBranchAncestry(params.campaignId, params.branchId, params.revisionId);
      const existing = this.getNarrationsForRevision(params.revisionId);
      if (existing.length > 0) {
        const first = existing.find((n) => n.swipeIndex === 0) ?? existing[0];
        this.db
          .prepare('INSERT OR IGNORE INTO branch_narration_choices (branch_id, revision_id, narration_id) VALUES (?, ?, ?)')
          .run(params.branchId, params.revisionId, first.id);
        return { ...first, isActive: true };
      }
      const now = new Date().toISOString();
      const narId = `nar_${randomUUID().slice(0, 12)}`;
      this.db
        .prepare(
          'INSERT INTO narrations (id, campaign_id, revision_id, audience, swipe_index, content, model_id, created_at) VALUES (?, ?, ?, ?, 0, ?, ?, ?)'
        )
        .run(narId, params.campaignId, params.revisionId, params.audience ?? 'public', params.content, params.modelId, now);
      this.db
        .prepare('INSERT OR IGNORE INTO branch_narration_choices (branch_id, revision_id, narration_id) VALUES (?, ?, ?)')
        .run(params.branchId, params.revisionId, narId);
      return {
        id: narId,
        campaignId: params.campaignId,
        revisionId: params.revisionId,
        audience: params.audience ?? 'public',
        swipeIndex: 0,
        isActive: true,
        content: params.content,
        modelId: params.modelId,
        createdAt: now
      };
    });
  }

  /**
   * Attaches a newly generated Swipe narration to a revision.
   * If `revisionId` already has downstream turns on `branchId`, automatically forks a branch
   * anchored at `revisionId` so existing downstream history on the original branch stays intact!
   */
  attachSwipeNarration(params: {
    campaignId: string;
    branchId: string;
    revisionId: string;
    content: string;
    modelId: string;
    audience?: 'public' | 'gm';
  }): {
    narration: Narration;
    activeBranch: Branch;
    autoForked: boolean;
  } {
    return withTransaction(this.db, () => {
      const branch = this.assertRevisionInBranchAncestry(params.campaignId, params.branchId, params.revisionId);
      const existing = this.getNarrationsForRevision(params.revisionId);
      const nextSwipeIndex = existing.length;
      const now = new Date().toISOString();
      const narId = `nar_${randomUUID().slice(0, 12)}`;

      this.db
        .prepare(
          'INSERT INTO narrations (id, campaign_id, revision_id, audience, swipe_index, content, model_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
        )
        .run(
          narId,
          params.campaignId,
          params.revisionId,
          params.audience ?? 'public',
          nextSwipeIndex,
          params.content,
          params.modelId,
          now
        );

      let targetBranch = branch;
      let autoForked = false;

      if (branch.headRevisionId !== params.revisionId) {
        autoForked = true;
        targetBranch = this.createForkInternal(
          params.campaignId,
          branch.id,
          params.revisionId,
          `旁白分支 #${this.getBranches(params.campaignId).length + 1}`
        );
      }

      this.db
        .prepare('INSERT OR REPLACE INTO branch_narration_choices (branch_id, revision_id, narration_id) VALUES (?, ?, ?)')
        .run(targetBranch.id, params.revisionId, narId);

      this.db.prepare('UPDATE campaigns SET active_branch_id = ? WHERE id = ?').run(targetBranch.id, params.campaignId);

      return {
        narration: {
          id: narId,
          campaignId: params.campaignId,
          revisionId: params.revisionId,
          audience: params.audience ?? 'public',
          swipeIndex: nextSwipeIndex,
          isActive: true,
          content: params.content,
          modelId: params.modelId,
          createdAt: now
        },
        activeBranch: targetBranch,
        autoForked
      };
    });
  }

  getTextEdits(branchId: string): Map<string, string> {
    const rows = this.db.prepare('SELECT record_id, content FROM branch_text_edits WHERE branch_id = ?').all(branchId);
    return new Map(rows.map(r => [String(r.record_id), String(r.content)]));
  }

  private saveTextEdit(campaignId: string, row: RawRow, text: string) {
    const branchId = this.getCampaign(campaignId)!.activeBranchId;
    this.assertRevisionInBranchAncestry(campaignId, branchId, String(row.revision_id));
    this.db.prepare('INSERT OR REPLACE INTO branch_text_edits (branch_id, revision_id, record_id, content) VALUES (?, ?, ?, ?)')
      .run(branchId, String(row.revision_id), String(row.id), text);
  }

  updateNarrationContent(campaignId: string, narrationId: string, content: string): Narration {
    const clean = content.trim();
    if (!clean) throw new ValidationFailedError('叙事文本不能为空');
    const row = this.db
      .prepare('SELECT * FROM narrations WHERE id = ? AND campaign_id = ?')
      .get(narrationId, campaignId) as RawRow | undefined;
    if (!row) throw new NotFoundError(`找不到叙事记录: ${narrationId}`);
    this.saveTextEdit(campaignId, row, clean);
    return {
      id: String(row.id),
      campaignId: String(row.campaign_id),
      revisionId: String(row.revision_id),
      audience: row.audience as Narration['audience'],
      swipeIndex: Number(row.swipe_index),
      isActive: false,
      content: clean,
      modelId: String(row.model_id),
      createdAt: String(row.created_at)
    };
  }

  updateDialogueEventText(campaignId: string, eventId: string, text: string): GameEvent {
    const clean = text.trim();
    if (!clean) throw new ValidationFailedError('消息文本不能为空');
    const row = this.db
      .prepare('SELECT * FROM events WHERE id = ? AND campaign_id = ?')
      .get(eventId, campaignId) as RawRow | undefined;
    if (!row) throw new NotFoundError(`找不到事件记录: ${eventId}`);
    const evType = String(row.event_type);
    if (evType !== 'DIALOGUE_SPOKEN' && evType !== 'GM_NARRATION_PUBLISHED') {
      throw new ValidationFailedError('仅允许编辑角色对话或主持人叙事文本，不可篡改检定骰点记录');
    }
    const payload = JSON.parse(String(row.payload_json)) as Record<string, unknown>;
    payload.text = clean;
    this.saveTextEdit(campaignId, row, clean);
    return {
      id: String(row.id),
      campaignId: String(row.campaign_id),
      revisionId: String(row.revision_id),
      seqInRev: Number(row.seq_in_rev),
      visibility: row.visibility as GameEvent['visibility'],
      visibleSeatId: row.visible_seat_id ? String(row.visible_seat_id) : null,
      eventType: evType,
      payload,
      createdAt: String(row.created_at)
    };
  }

  selectNarrationChoice(params: {
    campaignId: string;
    branchId: string;
    revisionId: string;
    narrationId: string;
  }): { activeBranch: Branch; autoForked: boolean } {
    return withTransaction(this.db, () => {
      const branch = this.assertRevisionInBranchAncestry(params.campaignId, params.branchId, params.revisionId);
      const nar = this.db
        .prepare('SELECT * FROM narrations WHERE id = ? AND revision_id = ?')
        .get(params.narrationId, params.revisionId) as RawRow | undefined;
      if (!nar) {
        throw new NotFoundError(`找不到叙事候选: ${params.narrationId}`);
      }

      let targetBranch = branch;
      let autoForked = false;
      if (branch.headRevisionId !== params.revisionId) {
        autoForked = true;
        targetBranch = this.createForkInternal(
          params.campaignId,
          branch.id,
          params.revisionId,
          `旁白分支 #${this.getBranches(params.campaignId).length + 1}`
        );
      }

      this.db
        .prepare('INSERT OR REPLACE INTO branch_narration_choices (branch_id, revision_id, narration_id) VALUES (?, ?, ?)')
        .run(targetBranch.id, params.revisionId, params.narrationId);

      this.db.prepare('UPDATE campaigns SET active_branch_id = ? WHERE id = ?').run(targetBranch.id, params.campaignId);
      return { activeBranch: targetBranch, autoForked };
    });
  }

  private createForkInternal(
    campaignId: string,
    parentBranchId: string,
    fromRevisionId: string,
    name: string
  ): Branch {
    const rev = this.getRevision(fromRevisionId);
    if (!rev || rev.campaignId !== campaignId) {
      throw new NotFoundError(`找不到分叉锚点版本: ${fromRevisionId}`);
    }
    const ancestry = this.getRevisionAncestry(campaignId, fromRevisionId);
    const parentChoices = this.getBranchNarrationChoices(parentBranchId);
    const newBranchId = `br_${randomUUID().slice(0, 10)}`;
    const now = new Date().toISOString();

    this.db
      .prepare(
        'INSERT INTO branches (id, campaign_id, name, head_revision_id, parent_branch_id, forked_from_revision_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
      )
      .run(newBranchId, campaignId, name, fromRevisionId, parentBranchId, fromRevisionId, now);

    for (const batch of chunkIds(ancestry.map((r) => r.id))) {
      this.db
        .prepare(
          `INSERT INTO branch_text_edits (branch_id, revision_id, record_id, content)
           SELECT ?, revision_id, record_id, content FROM branch_text_edits
           WHERE branch_id = ? AND revision_id IN (${batch.map(() => '?').join(',')})`
        )
        .run(newBranchId, parentBranchId, ...batch);
    }

    for (const ancRev of ancestry) {
      const chosenNarId = parentChoices[ancRev.id];
      if (chosenNarId) {
        this.db
          .prepare('INSERT OR IGNORE INTO branch_narration_choices (branch_id, revision_id, narration_id) VALUES (?, ?, ?)')
          .run(newBranchId, ancRev.id, chosenNarId);
      }
    }

    return {
      id: newBranchId,
      campaignId,
      name,
      headRevisionId: fromRevisionId,
      parentBranchId,
      forkedFromRevisionId: fromRevisionId,
      createdAt: now
    };
  }

  forkBranch(params: {
    campaignId: string;
    sourceBranchId: string;
    fromRevisionId: string;
    name?: string;
  }): Branch {
    return withTransaction(this.db, () => {
      this.assertRevisionInBranchAncestry(params.campaignId, params.sourceBranchId, params.fromRevisionId);
      const branches = this.getBranches(params.campaignId);
      const branchName = params.name?.trim() || `分支 #${branches.length + 1}`;
      const newBranch = this.createForkInternal(
        params.campaignId,
        params.sourceBranchId,
        params.fromRevisionId,
        branchName
      );
      this.db.prepare('UPDATE campaigns SET active_branch_id = ? WHERE id = ?').run(newBranch.id, params.campaignId);
      return newBranch;
    });
  }

  switchBranch(campaignId: string, branchId: string): Branch {
    const branch = this.getBranch(branchId);
    if (!branch || branch.campaignId !== campaignId) {
      throw new NotFoundError(`找不到分支: ${branchId}`);
    }
    this.db.prepare('UPDATE campaigns SET active_branch_id = ? WHERE id = ?').run(branchId, campaignId);
    return branch;
  }

  createCampaign(input: {
    name: string;
    mode: CampaignMode;
    playStyle?: CampaignPlayStyle;
    directorEnabled?: boolean;
    deductionDifficulty?: DeductionDifficulty;
    rulesetPackId: string;
    characterCard?: CharacterCard;
    investigator?: InvestigatorState;
    presetInvestigators?: InvestigatorState[];
    aiNpcs?: Array<{ id: string; name: string; roleHint?: string }>;
    loreEntries?: Array<Omit<LoreEntry, 'id' | 'campaignId'>>;
    openingNarration?: string;
    alternateGreetings?: string[];
    sceneOverride?: WorldState['scene'];
    clocks?: WorldState['clocks'];
    npcTracks?: WorldState['npcTracks'];
    moduleDestinyEvents?: WorldState['moduleDestinyEvents'];
    deductions?: WorldState['deductions'];
    meta?: WorldState['meta'];
  }): Campaign {
    return withTransaction(this.db, () => {
      const ruleset = getRulesetPack(input.rulesetPackId);
      const campaignId = `camp_${randomUUID().slice(0, 8)}`;
      const branchId = `br_${randomUUID().slice(0, 8)}`;
      const rootRevId = `rev_${randomUUID().slice(0, 10)}`;
      const now = new Date().toISOString();
      const deductionDifficulty: DeductionDifficulty = input.deductionDifficulty ?? 'classic_mystery';
      const directorEnabled = deductionDifficulty === 'abyss_hardcore' ? false : (input.directorEnabled ?? true);

      let charId: string | null = null;
      if (input.characterCard) {
        this.saveCharacter(input.characterCard);
        charId = input.characterCard.id;
      }

      this.db
        .prepare(
          'INSERT INTO campaigns (id, name, mode, play_style, director_enabled, deduction_difficulty, ruleset_pack_id, ruleset_version, active_branch_id, character_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        )
        .run(
          campaignId,
          input.name,
          input.mode,
          input.playStyle ?? 'classic',
          directorEnabled ? 1 : 0,
          deductionDifficulty,
          ruleset.manifest.packId,
          ruleset.manifest.version,
          branchId,
          charId,
          now
        );

      const investigatorsList: InvestigatorState[] =
        input.presetInvestigators && input.presetInvestigators.length > 0
          ? input.presetInvestigators
          : input.investigator
            ? [input.investigator]
            : [];

      if (investigatorsList.length > 0) {
        investigatorsList.forEach((inv, idx) => {
          const seatId = idx === 0 ? `seat_player_${campaignId}` : `seat_p${idx + 1}_${campaignId}`;
          this.db
            .prepare(
              'INSERT INTO seats (id, campaign_id, name, role, controller_type, actor_id, claimed_by) VALUES (?, ?, ?, ?, ?, ?, ?)'
            )
            .run(seatId, campaignId, inv.name, 'player', 'human', inv.id, idx === 0 ? '房主' : null);
        });
      } else {
        this.db
          .prepare(
            'INSERT INTO seats (id, campaign_id, name, role, controller_type, actor_id, claimed_by) VALUES (?, ?, ?, ?, ?, ?, ?)'
          )
          .run(`seat_player_${campaignId}`, campaignId, '房主', 'player', 'human', null, '房主');
      }

      this.db
        .prepare(
          'INSERT INTO seats (id, campaign_id, name, role, controller_type, actor_id, claimed_by) VALUES (?, ?, ?, ?, ?, ?, ?)'
        )
        .run(
          `seat_gm_${campaignId}`,
          campaignId,
          input.mode === 'human_gm' ? '真人守密人 (KP)' : input.mode === 'ai_gm' ? 'AI 守密人' : '叙事主持人',
          'gm',
          input.mode === 'human_gm' ? 'human' : 'llm',
          null,
          input.mode === 'human_gm' ? '房主' : null
        );

      for (const npc of input.aiNpcs ?? []) {
        this.db
          .prepare(
            'INSERT INTO seats (id, campaign_id, name, role, controller_type, actor_id, claimed_by, role_hint) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
          )
          .run(`seat_npc_${npc.id}_${campaignId}`, campaignId, npc.name, 'ai_npc', 'llm', npc.id, null, npc.roleHint ?? null);
      }

      this.db
        .prepare(
          'INSERT INTO revisions (id, campaign_id, parent_revision_id, seq_no, command_id, created_at) VALUES (?, ?, ?, ?, ?, ?)'
        )
        .run(rootRevId, campaignId, null, 0, null, now);

      this.db
        .prepare(
          'INSERT INTO branches (id, campaign_id, name, head_revision_id, parent_branch_id, forked_from_revision_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
        )
        .run(branchId, campaignId, '主时间线', rootRevId, null, null, now);

      const invMap: Record<string, InvestigatorState> = {};
      for (const inv of investigatorsList) {
        invMap[inv.id] = inv;
      }
      const initialState = ruleset.createInitialState({
        investigators: invMap,
        scene: input.sceneOverride,
        ...(input.clocks && input.clocks.length > 0 ? { clocks: input.clocks } : {}),
        ...(input.npcTracks && input.npcTracks.length > 0 ? { npcTracks: input.npcTracks } : {}),
        ...(input.moduleDestinyEvents && input.moduleDestinyEvents.length > 0
          ? { moduleDestinyEvents: input.moduleDestinyEvents }
          : {}),
        ...(input.deductions && input.deductions.length > 0 ? { deductions: input.deductions } : {}),
        director: createInitialDirectorState({ enabled: directorEnabled, deductionDifficulty }),
        ...(input.meta ? { meta: input.meta } : {})
      });
      this.db
        .prepare('INSERT INTO snapshots (revision_id, campaign_id, state_json, created_at) VALUES (?, ?, ?, ?)')
        .run(rootRevId, campaignId, JSON.stringify(initialState), now);

      const opening =
        input.openingNarration ||
        input.characterCard?.firstMes ||
        '夜幕垂落，调查刚刚开始。你可以直接描述你的行动，或使用 `/rc 侦查` 进行技能检定。';

      const narId = `nar_${randomUUID().slice(0, 10)}`;
      this.db
        .prepare(
          'INSERT INTO narrations (id, campaign_id, revision_id, audience, swipe_index, content, model_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
        )
        .run(narId, campaignId, rootRevId, 'public', 0, opening, 'opening-scene', now);
      this.db
        .prepare('INSERT INTO branch_narration_choices (branch_id, revision_id, narration_id) VALUES (?, ?, ?)')
        .run(branchId, rootRevId, narId);

      const altList = (input.alternateGreetings ?? []).map((g) => g.trim()).filter(Boolean);
      altList.forEach((altText, idx) => {
        const altNarId = `nar_${randomUUID().slice(0, 10)}`;
        this.db
          .prepare(
            'INSERT INTO narrations (id, campaign_id, revision_id, audience, swipe_index, content, model_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
          )
          .run(altNarId, campaignId, rootRevId, 'public', idx + 1, altText, 'opening-scene', now);
      });

      for (const entry of input.loreEntries ?? []) {
        this.addLoreEntry(campaignId, entry);
      }

      this.ensureRoomInternal(campaignId, now);
      return this.getCampaign(campaignId)!;
    });
  }

  private generateRoomCode(): string {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const bytes = randomBytes(6);
    let out = '';
    for (let i = 0; i < 6; i++) {
      out += alphabet[bytes[i] % alphabet.length];
    }
    return out;
  }

  private ensureRoomInternal(campaignId: string, now = new Date().toISOString()): {
    campaignId: string;
    roomCode: string;
    gmToken: string;
    allowJoin: boolean;
  } {
    const existing = this.db
      .prepare('SELECT * FROM campaign_rooms WHERE campaign_id = ?')
      .get(campaignId) as RawRow | undefined;
    if (existing) {
      return {
        campaignId: String(existing.campaign_id),
        roomCode: String(existing.room_code),
        gmToken: String(existing.gm_token),
        allowJoin: Boolean(existing.allow_join)
      };
    }

    let roomCode = this.generateRoomCode();
    while (this.db.prepare('SELECT 1 FROM campaign_rooms WHERE room_code = ?').get(roomCode)) {
      roomCode = this.generateRoomCode();
    }
    const gmToken = `gm_${randomBytes(12).toString('hex')}`;
    this.db
      .prepare('INSERT INTO campaign_rooms (campaign_id, room_code, gm_token, allow_join, created_at) VALUES (?, ?, ?, 1, ?)')
      .run(campaignId, roomCode, gmToken, now);
    return { campaignId, roomCode, gmToken, allowJoin: true };
  }

  getCampaignRoom(campaignId: string) {
    const camp = this.getCampaign(campaignId);
    if (!camp) throw new NotFoundError(`找不到战役: ${campaignId}`);
    return this.ensureRoomInternal(campaignId);
  }

  rotateRoomCode(campaignId: string) {
    const camp = this.getCampaign(campaignId);
    if (!camp) throw new NotFoundError(`找不到战役: ${campaignId}`);
    let roomCode = this.generateRoomCode();
    while (this.db.prepare('SELECT 1 FROM campaign_rooms WHERE room_code = ?').get(roomCode)) {
      roomCode = this.generateRoomCode();
    }
    this.db.prepare('UPDATE campaign_rooms SET room_code = ? WHERE campaign_id = ?').run(roomCode, campaignId);
    return this.ensureRoomInternal(campaignId);
  }

  setRoomAllowJoin(campaignId: string, allowJoin: boolean) {
    const camp = this.getCampaign(campaignId);
    if (!camp) throw new NotFoundError(`找不到战役: ${campaignId}`);
    this.ensureRoomInternal(campaignId);
    this.db
      .prepare('UPDATE campaign_rooms SET allow_join = ? WHERE campaign_id = ?')
      .run(allowJoin ? 1 : 0, campaignId);
    return this.ensureRoomInternal(campaignId);
  }

  getDisplayRoomByCode(roomCode: string) {
    const code = roomCode.trim().toUpperCase();
    const row = this.db.prepare('SELECT * FROM campaign_rooms WHERE room_code = ?').get(code) as RawRow | undefined;
    if (!row) {
      throw new NotFoundError(`找不到对应的公共屏房间码: ${code}`);
    }
    const campaign = this.getCampaign(String(row.campaign_id));
    if (!campaign) throw new NotFoundError('战役不存在');
    return {
      campaignId: campaign.id,
      branchId: campaign.activeBranchId,
      roomCode: String(row.room_code),
      campaignName: campaign.name,
      rulesetPackId: campaign.rulesetPackId
    };
  }

  getRoomPreviewByCode(roomCode: string) {
    const code = roomCode.trim().toUpperCase();
    const row = this.db.prepare('SELECT * FROM campaign_rooms WHERE room_code = ?').get(code) as RawRow | undefined;
    if (!row || !row.allow_join) {
      throw new NotFoundError(`找不到或未开放房间邀请码: ${code}`);
    }
    const campaign = this.getCampaign(String(row.campaign_id));
    if (!campaign) throw new NotFoundError('战役不存在');
    const charCard = this.getCharacter(campaign.characterId);
    const activeBranch = this.getBranch(campaign.activeBranchId);
    // Strict public projection (Invariant I-4): zero GM secrets / hidden tokens / gmAgenda
    const safeState = activeBranch
      ? projectWorldStateForAudience(
          this.reconstructStateAtRevision(campaign, activeBranch.headRevisionId).state,
          'player'
        )
      : null;
    const rawModuleId =
      charCard?.rawExtensions && typeof charCard.rawExtensions.moduleId === 'string'
        ? charCard.rawExtensions.moduleId
        : null;
    const matchedMod = rawModuleId ? this.getModulePack(rawModuleId) : null;
    const worldSynopsis = (
      matchedMod?.synopsis ||
      charCard?.scenario ||
      charCard?.description ||
      ''
    ).trim();

    const seats = this.getSeats(campaign.id)
      .filter((s) => s.role === 'player')
      .map((s) => {
        const inv = s.actorId && safeState ? safeState.investigators[s.actorId] : undefined;
        const topSkills = inv
          ? Object.entries(inv.skills)
              .sort((a, b) => b[1] - a[1])
              .slice(0, 4)
              .map(([name, value]) => ({ name, value }))
          : [];
        return {
          ...s,
          investigator: inv
            ? {
                id: inv.id,
                name: inv.name,
                occupation: inv.occupation,
                hp: inv.hp,
                maxHp: inv.maxHp,
                san: inv.san,
                maxSan: inv.maxSan,
                luck: inv.luck,
                ac: inv.ac,
                level: inv.level,
                topSkills,
                notes: inv.notes
              }
            : undefined
        };
      });

    return {
      campaignId: campaign.id,
      campaignName: campaign.name,
      mode: campaign.mode,
      playStyle: campaign.playStyle ?? 'classic',
      rulesetPackId: campaign.rulesetPackId,
      roomCode: String(row.room_code),
      worldSynopsis,
      scene: safeState?.scene,
      seats
    };
  }

  joinRoom(params: {
    roomCode: string;
    playerName: string;
    seatId?: string;
    occupation?: string;
    investigator?: InvestigatorState;
  }): {
    token: string;
    campaignId: string;
    roomCode: string;
    seat: Seat;
    playerName: string;
  } {
    const code = params.roomCode.trim().toUpperCase();
    const playerName = params.playerName.trim();
    if (!playerName) throw new ValidationFailedError('玩家昵称不能为空');

    return withTransaction(this.db, () => {
      const roomRow = this.db.prepare('SELECT * FROM campaign_rooms WHERE room_code = ?').get(code) as RawRow | undefined;
      if (!roomRow || !roomRow.allow_join) {
        throw new NotFoundError(`邀请码无效或房间已关闭: ${code}`);
      }
      const campaignId = String(roomRow.campaign_id);
      const campaign = this.getCampaign(campaignId);
      if (!campaign) throw new NotFoundError('战役不存在');

      let targetSeat: Seat | undefined;
      const seats = this.getSeats(campaignId);

      if (params.seatId) {
        targetSeat = seats.find((s) => s.id === params.seatId && s.role === 'player');
        if (!targetSeat) throw new NotFoundError('指定的玩家席位不存在');
        if (targetSeat.claimedBy) {
          throw new RevisionConflictError(`该席位已被「${targetSeat.claimedBy}」认领，请选择其他角色或联系房主释放席位`);
        }
        const upd = this.db
          .prepare(
            "UPDATE seats SET claimed_by = ? WHERE id = ? AND campaign_id = ? AND role = 'player' AND claimed_by IS NULL"
          )
          .run(playerName, targetSeat.id, campaignId);
        if (Number(upd.changes) === 0) {
          throw new RevisionConflictError('该席位已被抢先认领，请选择其他角色');
        }
        targetSeat = { ...targetSeat, claimedBy: playerName };
      } else {
        // Create a fresh player seat (and investigator/hero if CoC or D&D campaign) atomically
        const newSeatId = `seat_guest_${randomUUID().slice(0, 8)}`;
        let newActorId: string | null = null;

        if (campaign.rulesetPackId === 'coc7e-subset' || campaign.rulesetPackId === 'dnd5e-subset') {
          newActorId = `${campaign.rulesetPackId === 'dnd5e-subset' ? 'hero' : 'inv'}_guest_${randomUUID().slice(0, 8)}`;
          const inv: InvestigatorState = params.investigator
            ? {
                ...structuredClone(params.investigator),
                id: newActorId,
                name: params.investigator.name.trim() || playerName,
                occupation: params.investigator.occupation.trim() || params.occupation?.trim() || '同行成员'
              }
            : campaign.rulesetPackId === 'dnd5e-subset'
              ? generateDnd5eHero(playerName, params.occupation?.trim() || '人类战士 (Lv.1)', this.defaultRng, newActorId)
              : generateCoc7eInvestigator(playerName, params.occupation?.trim() || '同行同学', this.defaultRng, newActorId);
          const branch = this.getBranch(campaign.activeBranchId)!;
          this.db
            .prepare(
              'INSERT INTO seats (id, campaign_id, name, role, controller_type, actor_id, claimed_by) VALUES (?, ?, ?, ?, ?, ?, ?)'
            )
            .run(newSeatId, campaignId, inv.name, 'player', 'human', newActorId, playerName);

          this.commitCommandWithinTx({
            commandId: `cmd_join_${randomUUID().slice(0, 10)}`,
            campaignId,
            branchId: branch.id,
            expectedRevisionId: branch.headRevisionId,
            seatId: newSeatId,
            actionType: 'ADD_INVESTIGATOR',
            payload: { investigator: inv }
          });
        } else {
          this.db
            .prepare(
              'INSERT INTO seats (id, campaign_id, name, role, controller_type, actor_id, claimed_by) VALUES (?, ?, ?, ?, ?, ?, ?)'
            )
            .run(newSeatId, campaignId, playerName, 'player', 'human', null, playerName);
        }

        targetSeat = this.getSeats(campaignId).find((s) => s.id === newSeatId)!;
      }

      const token = `tok_${randomBytes(16).toString('hex')}`;
      const now = new Date().toISOString();
      this.db
        .prepare('INSERT INTO seat_tokens (token, campaign_id, seat_id, player_name, created_at) VALUES (?, ?, ?, ?, ?)')
        .run(token, campaignId, targetSeat.id, playerName, now);

      return {
        token,
        campaignId,
        roomCode: code,
        seat: targetSeat,
        playerName
      };
    });
  }

  private resetReleasedSlice(campaignId: string, seatId: string): void {
    const campaign = this.getCampaign(campaignId)!;
    const branch = this.getBranch(campaign.activeBranchId)!;
    const seats = this.getSeats(campaignId);
    const actorId = seats.find(s => s.id === seatId)?.actorId;
    const { state } = this.reconstructStateAtRevision(campaign, branch.headRevisionId);
    const ls = state.meta?.loopSlice;
    if (!ls?.enabled || resolveActiveLoopSliceId(state, seatId, actorId ?? undefined) === ls.defaultSliceId) return;
    this.commitCommandWithinTx({
      commandId: 'cmd_release_' + randomUUID(),
      campaignId, branchId: branch.id, expectedRevisionId: branch.headRevisionId,
      seatId: seats.find(s => s.role === 'gm')!.id,
      actionType: 'ASSIGN_LOOP_SLICE',
      payload: { seatId, actorId, sliceId: ls.defaultSliceId }
    });
  }

  releaseSeat(campaignId: string, seatId: string): void {
    withTransaction(this.db, () => {
      const seat = this.getSeats(campaignId).find((s) => s.id === seatId);
      if (!seat) throw new NotFoundError(`找不到席位: ${seatId}`);
      if (seat.role === 'gm') throw new ValidationFailedError('不能释放 GM 席位');
      this.db.prepare('DELETE FROM seat_tokens WHERE campaign_id = ? AND seat_id = ?').run(campaignId, seatId);
      this.db
        .prepare('UPDATE seats SET claimed_by = NULL WHERE id = ? AND campaign_id = ?')
        .run(seatId, campaignId);
      this.resetReleasedSlice(campaignId, seatId);
    });
  }

  revokeSeatToken(token: string): { campaignId: string; seatId: string } | null {
    return withTransaction(this.db, () => {
      const row = this.db
        .prepare('SELECT campaign_id, seat_id FROM seat_tokens WHERE token = ?')
        .get(token) as RawRow | undefined;
      if (!row) return null;
      const campaignId = String(row.campaign_id);
      const seatId = String(row.seat_id);
      this.db.prepare('DELETE FROM seat_tokens WHERE token = ?').run(token);
      const remaining = this.db
        .prepare('SELECT COUNT(*) AS cnt FROM seat_tokens WHERE campaign_id = ? AND seat_id = ?')
        .get(campaignId, seatId) as RawRow;
      if (Number(remaining.cnt) === 0) {
        this.db
          .prepare("UPDATE seats SET claimed_by = NULL WHERE id = ? AND campaign_id = ? AND role = 'player'")
          .run(seatId, campaignId);
        this.resetReleasedSlice(campaignId, seatId);
      }
      return { campaignId, seatId };
    });
  }

  resolveSeatToken(token: string): {
    token: string;
    campaignId: string;
    seatId: string;
    playerName: string;
    seat: Seat;
  } | null {
    const row = this.db.prepare('SELECT * FROM seat_tokens WHERE token = ?').get(token) as RawRow | undefined;
    if (!row) return null;
    const campaignId = String(row.campaign_id);
    const seatId = String(row.seat_id);
    const seat = this.getSeats(campaignId).find((s) => s.id === seatId);
    if (!seat) return null;
    return {
      token: String(row.token),
      campaignId,
      seatId,
      playerName: String(row.player_name),
      seat
    };
  }

  listModulePacks(): Array<ModulePack & { isBuiltin: boolean; source: 'official' | 'community' | 'custom' }> {
    const official = BUILTIN_MODULE_PACKS.map((m) => ({ ...m, isBuiltin: true, source: 'official' as const }));
    const community = loadCommunityModulePacks().map((m) => ({ ...m, isBuiltin: true, source: 'community' as const }));
    const rows = this.db
      .prepare('SELECT pack_json FROM module_packs ORDER BY created_at DESC')
      .all() as RawRow[];
    const custom = rows.map((r) => ({
      ...(JSON.parse(String(r.pack_json)) as ModulePack),
      isBuiltin: false,
      source: 'custom' as const
    }));
    return [
      ...official,
      ...community,
      ...custom.filter((m) => m.rulesetPackId !== 'freeform-tavern' && m.defaultMode !== 'tavern')
    ];
  }

  getModulePack(moduleId: string): ModulePack | null {
    if (moduleId === TUTORIAL_MODULE_PACK.id) return TUTORIAL_MODULE_PACK;
    const builtin = BUILTIN_MODULE_PACKS.find((m) => m.id === moduleId);
    if (builtin) return builtin;
    const community = loadCommunityModulePacks().find((m) => m.id === moduleId);
    if (community) return community;
    const row = this.db.prepare('SELECT pack_json FROM module_packs WHERE id = ?').get(moduleId) as RawRow | undefined;
    if (!row) return null;
    return JSON.parse(String(row.pack_json)) as ModulePack;
  }

  saveCustomModulePack(packInput: unknown): ModulePack {
    const pack = ModulePackSchema.parse(packInput);
    if (pack.rulesetPackId === 'freeform-tavern' || pack.defaultMode === 'tavern') {
      throw new ValidationFailedError('仅支持导入 CoC 7e 或 D&D 5e 模组');
    }
    const error = validateModulePack(pack).issues.find(issue => issue.severity === 'error');
    if (error) throw new ValidationFailedError(error.message);
    if (
      BUILTIN_MODULE_PACKS.some((module) => module.id === pack.id) ||
      loadCommunityModulePacks().some((module) => module.id === pack.id)
    ) {
      pack.id = `mod_custom_${randomUUID().slice(0, 8)}`;
    }
    const now = new Date().toISOString();
    this.db
      .prepare('INSERT OR REPLACE INTO module_packs (id, title, pack_json, is_builtin, created_at) VALUES (?, ?, ?, 0, ?)')
      .run(pack.id, pack.title, JSON.stringify(pack), now);
    return pack;
  }

  createCampaignFromModule(params: {
    modulePack: ModulePack;
    name?: string;
    mode?: CampaignMode;
    playStyle?: CampaignPlayStyle;
    directorEnabled?: boolean;
    deductionDifficulty?: DeductionDifficulty;
  }): Campaign {
    const mod = params.modulePack;
    if (mod.rulesetPackId === 'freeform-tavern' || (params.mode ?? mod.defaultMode) === 'tavern') {
      throw new ValidationFailedError('新战役仅支持 CoC 7e 或 D&D 5e');
    }
    const charCard: CharacterCard = {
      id: `char_${mod.characterCard.id}_${randomUUID().slice(0, 6)}`,
      name: mod.characterCard.name,
      avatarDataUrl: null,
      description: mod.characterCard.description,
      personality: mod.characterCard.personality,
      scenario: mod.characterCard.scenario,
      firstMes: mod.characterCard.firstMes || mod.openingNarration,
      mesExample: mod.characterCard.mesExample,
      narrativeGuidance: mod.characterCard.narrativeGuidance,
      rawExtensions: {
        moduleId: mod.id,
        clues: mod.clues,
        locations: mod.locations,
        clocks: mod.clocks ?? [],
        npcTracks: mod.npcTracks ?? [],
        destinyEvents: mod.destinyEvents ?? [],
        deductions: mod.deductions ?? [],
        ...(mod.directorHints && mod.directorHints.length > 0 ? { directorHints: mod.directorHints } : {}),
        ...(mod.metaNarrative ? { metaNarrative: mod.metaNarrative } : {}),
        ...(mod.atmospherePreset ? { atmospherePreset: mod.atmospherePreset } : {})
      },
      specVersion: 'custom'
    };

    const mode: CampaignMode = params.mode ?? mod.defaultMode;
    const presets = structuredClone(mod.presetInvestigators);
    if (presets.length === 0) {
      const generate = mod.rulesetPackId === 'dnd5e-subset' ? generateDnd5eHero : generateCoc7eInvestigator;
      presets.push(generate('', '', this.defaultRng, 'inv_player'));
    }
    return this.createCampaign({
      name: params.name?.trim() || mod.title,
      mode,
      playStyle: params.playStyle ?? 'classic',
      directorEnabled: params.directorEnabled,
      deductionDifficulty: params.deductionDifficulty,
      rulesetPackId: mod.rulesetPackId,
      characterCard: charCard,
      presetInvestigators: presets,
      aiNpcs: mod.aiNpcs,
      loreEntries: mod.loreEntries,
      openingNarration: mod.openingNarration,
      sceneOverride: mod.scene,
      clocks: mod.clocks,
      npcTracks: mod.npcTracks,
      moduleDestinyEvents: mod.destinyEvents,
      deductions: mod.deductions,
      meta: createInitialMetaState(mod.metaNarrative)
    });
  }

  exportCampaignAsModule(campaignId: string): ModulePack {
    const camp = this.getCampaign(campaignId);
    if (!camp) throw new NotFoundError(`找不到战役: ${campaignId}`);
    const char = this.getCharacter(camp.characterId);
    const lore = this.getLoreEntries(campaignId);
    const { state } = this.reconstructStateAtRevision(camp, camp.activeBranchId ? this.getBranch(camp.activeBranchId)!.headRevisionId : '');
    const firstNar = this.db
      .prepare(
        `SELECT n.content FROM narrations n
         JOIN revisions r ON r.id = n.revision_id
         WHERE n.campaign_id = ? ORDER BY r.seq_no ASC, n.swipe_index ASC LIMIT 1`
      )
      .get(campaignId) as RawRow | undefined;

    const details = moduleDetails(char);
    const clues = [...details.clues];
    const clueIds = new Set(clues.map(clue => clue.id));
    for (const entry of lore) {
      const id = entry.unlockClueId;
      if (entry.visibility !== 'gm_secret' || !id || clueIds.has(id)) continue;
      clues.push({
        id,
        title: entry.title.replace(/^【GM秘密】/, ''),
        summary: entry.content.slice(0, 100),
        triggerCondition: `关键词: ${entry.keys.join('、')}`
      });
      clueIds.add(id);
    }

    return {
      id: `mod_export_${camp.id}`,
      version: '1.0.0',
      title: camp.name,
      subtitle: '从当前战役导出的模组包',
      recommendedPlayers: `${Math.max(1, Object.keys(state.investigators).length)}-4人`,
      estimatedDuration: '2小时',
      tags: [
        camp.rulesetPackId === 'freeform-tavern'
          ? '自由酒馆'
          : camp.rulesetPackId === 'dnd5e-subset'
            ? 'D&D 5e'
            : 'CoC 7e',
        '导出副本'
      ],
      rulesetPackId:
        camp.rulesetPackId === 'freeform-tavern'
          ? 'freeform-tavern'
          : camp.rulesetPackId === 'dnd5e-subset'
            ? 'dnd5e-subset'
            : 'coc7e-subset',
      defaultMode: camp.mode,
      synopsis: char?.description || camp.name,
      openingNarration: firstNar ? String(firstNar.content) : char?.firstMes || '故事从这里开始。',
      scene: state.scene,
      characterCard: {
        id: char?.id ?? `char_${camp.id}`,
        name: char?.name ?? camp.name,
        description: char?.description ?? '',
        personality: char?.personality ?? '',
        scenario: char?.scenario ?? '',
        firstMes: char?.firstMes ?? '',
        mesExample: char?.mesExample ?? '',
        narrativeGuidance: char?.narrativeGuidance ?? ''
      },
      presetInvestigators: Object.values(state.investigators),
      aiNpcs: this.getSeats(campaignId)
        .filter((s) => s.role === 'ai_npc')
        .map((s) => ({ id: s.actorId ?? s.id, name: s.name, roleHint: s.roleHint ?? '' })),
      locations: details.locations,
      clues,
      clocks: state.clocks ?? details.clocks,
      npcTracks: (state.npcTracks ?? details.npcTracks).map((n) => ({ ...n, gmAgenda: n.gmAgenda ?? '' })),
      destinyEvents: details.destinyEvents.length > 0 ? details.destinyEvents : state.moduleDestinyEvents,
      deductions: state.deductions ?? details.deductions,
      ...(details.directorHints.length > 0 ? { directorHints: details.directorHints } : {}),
      ...(details.metaNarrative ? { metaNarrative: details.metaNarrative } : {}),
      ...(details.atmospherePreset ? { atmospherePreset: details.atmospherePreset } : {}),
      loreEntries: lore.map((l) => ({
        title: l.title,
        keys: l.keys,
        secondaryKeys: l.secondaryKeys,
        content: l.content,
        visibility: l.visibility,
        unlockClueId: l.unlockClueId ?? null,
        priority: l.priority,
        enabled: l.enabled,
        constant: Boolean(l.constant)
      }))
    };
  }

  getSettings(): LlmSettings {
    const row = this.db.prepare('SELECT value_json FROM settings WHERE key = ?').get('llm') as RawRow | undefined;
    if (!row) {
      return LlmSettingsSchema.parse({});
    }
    return LlmSettingsSchema.parse(JSON.parse(String(row.value_json)));
  }

  saveSettings(settings: LlmSettings): LlmSettings {
    const parsed = LlmSettingsSchema.parse(settings);
    this.db
      .prepare('INSERT OR REPLACE INTO settings (key, value_json) VALUES (?, ?)')
      .run('llm', JSON.stringify(parsed));
    return parsed;
  }

  listRosterCharacters(rulesetPackId?: string): RosterCharacterRecord[] {
    const rows = (
      rulesetPackId
        ? this.db
            .prepare('SELECT * FROM roster_characters WHERE ruleset_pack_id = ? ORDER BY updated_at DESC')
            .all(rulesetPackId)
        : this.db.prepare('SELECT * FROM roster_characters ORDER BY updated_at DESC').all()
    ) as RawRow[];
    return rows.map((r) => ({
      id: String(r.id),
      name: String(r.name),
      occupation: String(r.occupation),
      rulesetPackId: String(r.ruleset_pack_id),
      avatarDataUrl: r.avatar_data_url ? String(r.avatar_data_url) : null,
      investigator: JSON.parse(String(r.investigator_json)) as InvestigatorState,
      sourceCampaignName: r.source_campaign_name ? String(r.source_campaign_name) : null,
      sessionsPlayed: Number(r.sessions_played ?? 1),
      updatedAt: String(r.updated_at)
    }));
  }

  getRosterCharacter(rosterId: string): RosterCharacterRecord | null {
    const r = this.db.prepare('SELECT * FROM roster_characters WHERE id = ?').get(rosterId) as RawRow | undefined;
    if (!r) return null;
    return {
      id: String(r.id),
      name: String(r.name),
      occupation: String(r.occupation),
      rulesetPackId: String(r.ruleset_pack_id),
      avatarDataUrl: r.avatar_data_url ? String(r.avatar_data_url) : null,
      investigator: JSON.parse(String(r.investigator_json)) as InvestigatorState,
      sourceCampaignName: r.source_campaign_name ? String(r.source_campaign_name) : null,
      sessionsPlayed: Number(r.sessions_played ?? 1),
      updatedAt: String(r.updated_at)
    };
  }

  saveRosterCharacter(input: {
    id?: string;
    rulesetPackId: string;
    investigator: InvestigatorState;
    sourceCampaignName?: string | null;
  }): RosterCharacterRecord {
    const existing = input.id ? this.getRosterCharacter(input.id) : null;
    const id = existing ? existing.id : `roster_${randomUUID().slice(0, 10)}`;
    const sessionsPlayed = existing ? existing.sessionsPlayed + 1 : 1;
    const now = new Date().toISOString();
    const cleanInv: InvestigatorState = {
      ...structuredClone(input.investigator),
      isEnemy: false
    };
    const avatarDataUrl = cleanInv.avatarDataUrl ?? null;
    this.db
      .prepare(
        `INSERT OR REPLACE INTO roster_characters
         (id, name, occupation, ruleset_pack_id, avatar_data_url, investigator_json, source_campaign_name, sessions_played, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        id,
        cleanInv.name.trim() || '调查员',
        cleanInv.occupation.trim() || '自由调查员',
        input.rulesetPackId,
        avatarDataUrl,
        JSON.stringify(cleanInv),
        input.sourceCampaignName?.trim() || existing?.sourceCampaignName || null,
        sessionsPlayed,
        now
      );
    return this.getRosterCharacter(id)!;
  }

  deleteRosterCharacter(rosterId: string): void {
    this.db.prepare('DELETE FROM roster_characters WHERE id = ?').run(rosterId);
  }

  getBranchMemorySummary(
    branchId: string
  ): { anchorRevisionId: string; anchorSeqNo: number; summaryText: string; updatedAt: string } | null {
    const row = this.db
      .prepare(
        'SELECT anchor_revision_id, anchor_seq_no, summary_text, updated_at FROM branch_memory_summaries WHERE branch_id = ?'
      )
      .get(branchId) as
      | {
          anchor_revision_id: string;
          anchor_seq_no: number;
          summary_text: string;
          updated_at: string;
        }
      | undefined;
    if (!row) return null;
    return {
      anchorRevisionId: row.anchor_revision_id,
      anchorSeqNo: row.anchor_seq_no,
      summaryText: row.summary_text,
      updatedAt: row.updated_at
    };
  }

  upsertBranchMemorySummary(params: {
    branchId: string;
    campaignId: string;
    anchorRevisionId: string;
    anchorSeqNo: number;
    summaryText: string;
  }): void {
    const clean = params.summaryText.trim();
    if (!clean) return;
    this.db
      .prepare(
        `INSERT OR REPLACE INTO branch_memory_summaries
         (branch_id, campaign_id, anchor_revision_id, anchor_seq_no, summary_text, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(
        params.branchId,
        params.campaignId,
        params.anchorRevisionId,
        params.anchorSeqNo,
        clean.slice(0, 2000),
        new Date().toISOString()
      );
  }

  ensureDemoSeed(): void {
    const existing = this.listCampaigns();
    if (existing.length > 0) {
      for (const c of existing) {
        this.ensureRoomInternal(c.id);
      }
      return;
    }

    this.createCampaign({
      name: '布莱克伍德庄园的回声 (CoC 7e)',
      mode: 'ai_gm',
      rulesetPackId: 'coc7e-subset',
      characterCard: DEMO_COC_CHARACTER,
      investigator: structuredClone(DEMO_COC_INVESTIGATOR),
      loreEntries: DEMO_COC_LORE,
      openingNarration: DEMO_COC_CHARACTER.firstMes
    });

    this.createCampaignFromModule({
      modulePack: MODULE_GREYSTONE_RUINS,
      mode: 'ai_gm'
    });
  }

  saveFlagshipSession(params: { id: string; moduleId: string; difficulty: string; state: unknown }): void {
    this.db
      .prepare(
        `INSERT OR REPLACE INTO flagship_sessions (id, module_id, difficulty, state_json, updated_at)
         VALUES (?, ?, ?, ?, ?)`
      )
      .run(params.id, params.moduleId, params.difficulty, JSON.stringify(params.state), new Date().toISOString());
  }

  getFlagshipSession<T = unknown>(
    id: string
  ): { id: string; moduleId: string; difficulty: string; state: T; updatedAt: string } | null {
    const row = this.db
      .prepare('SELECT id, module_id, difficulty, state_json, updated_at FROM flagship_sessions WHERE id = ?')
      .get(id) as
      | { id: string; module_id: string; difficulty: string; state_json: string; updated_at: string }
      | undefined;
    if (!row) return null;
    return {
      id: row.id,
      moduleId: row.module_id,
      difficulty: row.difficulty,
      state: JSON.parse(row.state_json) as T,
      updatedAt: row.updated_at
    };
  }

  listFlagshipSessions(moduleId?: string) {
    const rows = this.db.prepare(
      `SELECT id, module_id, difficulty, updated_at, state_json FROM flagship_sessions
       WHERE (? IS NULL OR module_id = ?) ORDER BY updated_at DESC, rowid DESC LIMIT 30`
    ).all(moduleId ?? null, moduleId ?? null) as Array<{
      id: string; module_id: string; difficulty: string; updated_at: string; state_json: string
    }>;
    return rows.map(row => {
      const state = JSON.parse(row.state_json) as BanquetGameState | Platform4GameState;
      return {
        id: row.id, sessionId: row.id, moduleId: row.module_id, difficulty: row.difficulty,
        updatedAt: row.updated_at, turnCount: state.turnCount, ended: Boolean(state.ending),
        ...(state.moduleId === 'module_thirteenth_lot'
          ? { act: state.act, auctionRound: state.auctionRound, lotsResolved: state.lots.filter(l => l.ownerId !== 'UNSOLD').length }
          : { layer: getRealityLayer(state.player.exposure), tideClock: state.tideClock })
      };
    });
  }

  deleteFlagshipSession(id: string): boolean {
    const res = this.db.prepare('DELETE FROM flagship_sessions WHERE id = ?').run(id);
    return res.changes > 0;
  }
}
