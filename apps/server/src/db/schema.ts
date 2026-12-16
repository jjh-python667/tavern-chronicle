import type { DatabaseSync } from 'node:sqlite';

export function initSchema(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS campaigns (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      mode TEXT NOT NULL,
      play_style TEXT NOT NULL DEFAULT 'classic',
      director_enabled INTEGER NOT NULL DEFAULT 1,
      deduction_difficulty TEXT NOT NULL DEFAULT 'classic_mystery',
      ruleset_pack_id TEXT NOT NULL,
      ruleset_version TEXT NOT NULL,
      active_branch_id TEXT NOT NULL,
      character_id TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS campaign_assets (
      id TEXT PRIMARY KEY,
      campaign_id TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
      mime_type TEXT NOT NULL,
      byte_size INTEGER NOT NULL,
      data_blob BLOB NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS seats (
      id TEXT PRIMARY KEY,
      campaign_id TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      role TEXT NOT NULL,
      controller_type TEXT NOT NULL,
      actor_id TEXT,
      claimed_by TEXT,
      role_hint TEXT
    );

    CREATE TABLE IF NOT EXISTS campaign_rooms (
      campaign_id TEXT PRIMARY KEY REFERENCES campaigns(id) ON DELETE CASCADE,
      room_code TEXT UNIQUE NOT NULL,
      gm_token TEXT NOT NULL,
      allow_join INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS seat_tokens (
      token TEXT PRIMARY KEY,
      campaign_id TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
      seat_id TEXT NOT NULL REFERENCES seats(id) ON DELETE CASCADE,
      player_name TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_seat_tokens_campaign ON seat_tokens(campaign_id);

    CREATE TABLE IF NOT EXISTS module_packs (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      pack_json TEXT NOT NULL,
      is_builtin INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS characters (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      avatar_data_url TEXT,
      description TEXT NOT NULL,
      personality TEXT NOT NULL,
      scenario TEXT NOT NULL,
      first_mes TEXT NOT NULL,
      mes_example TEXT NOT NULL,
      narrative_guidance TEXT NOT NULL,
      raw_extensions_json TEXT NOT NULL,
      spec_version TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS branches (
      id TEXT PRIMARY KEY,
      campaign_id TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      head_revision_id TEXT NOT NULL,
      parent_branch_id TEXT,
      forked_from_revision_id TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS revisions (
      id TEXT PRIMARY KEY,
      campaign_id TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
      parent_revision_id TEXT,
      seq_no INTEGER NOT NULL,
      command_id TEXT,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_revisions_campaign_parent ON revisions(campaign_id, parent_revision_id);

    CREATE TABLE IF NOT EXISTS commands (
      command_id TEXT PRIMARY KEY,
      campaign_id TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
      branch_id TEXT NOT NULL,
      expected_revision_id TEXT NOT NULL,
      seat_id TEXT NOT NULL,
      action_type TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      revision_id TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS events (
      id TEXT PRIMARY KEY,
      campaign_id TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
      revision_id TEXT NOT NULL REFERENCES revisions(id) ON DELETE CASCADE,
      seq_in_rev INTEGER NOT NULL,
      visibility TEXT NOT NULL,
      visible_seat_id TEXT,
      event_type TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_events_rev ON events(revision_id, seq_in_rev);

    CREATE TABLE IF NOT EXISTS narrations (
      id TEXT PRIMARY KEY,
      campaign_id TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
      revision_id TEXT NOT NULL REFERENCES revisions(id) ON DELETE CASCADE,
      audience TEXT NOT NULL,
      swipe_index INTEGER NOT NULL,
      content TEXT NOT NULL,
      model_id TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_narrations_rev ON narrations(revision_id, swipe_index);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_narrations_rev_swipe ON narrations(revision_id, swipe_index);

    CREATE TABLE IF NOT EXISTS branch_narration_choices (
      branch_id TEXT NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
      revision_id TEXT NOT NULL REFERENCES revisions(id) ON DELETE CASCADE,
      narration_id TEXT NOT NULL REFERENCES narrations(id) ON DELETE CASCADE,
      PRIMARY KEY (branch_id, revision_id)
    );

    CREATE TABLE IF NOT EXISTS branch_text_edits (
      branch_id TEXT NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
      revision_id TEXT NOT NULL REFERENCES revisions(id) ON DELETE CASCADE,
      record_id TEXT NOT NULL,
      content TEXT NOT NULL,
      PRIMARY KEY (branch_id, record_id)
    );

    CREATE TABLE IF NOT EXISTS branch_memory_summaries (
      branch_id TEXT PRIMARY KEY REFERENCES branches(id) ON DELETE CASCADE,
      campaign_id TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
      anchor_revision_id TEXT NOT NULL,
      anchor_seq_no INTEGER NOT NULL DEFAULT 0,
      summary_text TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS snapshots (
      revision_id TEXT PRIMARY KEY REFERENCES revisions(id) ON DELETE CASCADE,
      campaign_id TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
      state_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS lore_entries (
      id TEXT PRIMARY KEY,
      campaign_id TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      keys_json TEXT NOT NULL,
      secondary_keys_json TEXT NOT NULL,
      content TEXT NOT NULL,
      visibility TEXT NOT NULL,
      unlock_clue_id TEXT,
      priority INTEGER NOT NULL,
      enabled INTEGER NOT NULL,
      constant INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_lore_campaign ON lore_entries(campaign_id);

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS roster_characters (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      occupation TEXT NOT NULL,
      ruleset_pack_id TEXT NOT NULL,
      avatar_data_url TEXT,
      investigator_json TEXT NOT NULL,
      source_campaign_name TEXT,
      sessions_played INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_roster_ruleset ON roster_characters(ruleset_pack_id, updated_at DESC);

    CREATE TABLE IF NOT EXISTS flagship_sessions (
      id TEXT PRIMARY KEY,
      module_id TEXT NOT NULL,
      difficulty TEXT NOT NULL,
      state_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_flagship_module ON flagship_sessions(module_id, updated_at DESC);

    -- Composite & campaign-scoped indexes to keep long-running multi-branch campaigns O(log N)
    CREATE INDEX IF NOT EXISTS idx_branches_campaign ON branches(campaign_id, created_at ASC);
    CREATE INDEX IF NOT EXISTS idx_seats_campaign ON seats(campaign_id);
    CREATE INDEX IF NOT EXISTS idx_commands_campaign ON commands(campaign_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_events_campaign_rev ON events(campaign_id, revision_id, seq_in_rev);
    CREATE INDEX IF NOT EXISTS idx_snapshots_campaign ON snapshots(campaign_id);
    CREATE INDEX IF NOT EXISTS idx_assets_campaign ON campaign_assets(campaign_id);
    CREATE INDEX IF NOT EXISTS idx_branch_memory_campaign ON branch_memory_summaries(campaign_id);
  `);

  // Safe migration for existing Phase 1 DBs missing actor_id / claimed_by on seats
  const cols = db.prepare('PRAGMA table_info(seats)').all() as Array<{ name: string }>;
  const colNames = new Set(cols.map((c) => c.name));
  if (!colNames.has('actor_id')) {
    db.exec('ALTER TABLE seats ADD COLUMN actor_id TEXT');
  }
  if (!colNames.has('claimed_by')) {
    db.exec('ALTER TABLE seats ADD COLUMN claimed_by TEXT');
  }
  if (!colNames.has('role_hint')) {
    db.exec('ALTER TABLE seats ADD COLUMN role_hint TEXT');
  }

  // Safe migration for existing DBs missing play_style on campaigns
  const campCols = db.prepare('PRAGMA table_info(campaigns)').all() as Array<{ name: string }>;
  const campColNames = new Set(campCols.map((c) => c.name));
  if (!campColNames.has('play_style')) {
    db.exec("ALTER TABLE campaigns ADD COLUMN play_style TEXT NOT NULL DEFAULT 'classic'");
  }
  if (!campColNames.has('director_enabled')) {
    db.exec('ALTER TABLE campaigns ADD COLUMN director_enabled INTEGER NOT NULL DEFAULT 1');
  }
  if (!campColNames.has('deduction_difficulty')) {
    db.exec("ALTER TABLE campaigns ADD COLUMN deduction_difficulty TEXT NOT NULL DEFAULT 'classic_mystery'");
  }
}
