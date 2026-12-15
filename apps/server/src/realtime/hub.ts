import { randomUUID } from 'node:crypto';
import { isMapEvent, resolveActiveLoopSliceId, filterEventsByLoopSlice, filterEventsByAudience, projectWorldStateForAudience } from '@tavern/core';
import type { GameEvent, Revision, WorldState } from '@tavern/core';
import type { WebSocket } from 'ws';
import { extractActionId, RoomIdempotencyCache } from './idempotency.js';

export interface RoomConnection {
  socket: WebSocket;
  campaignId: string;
  branchId: string;
  pinned?: boolean;
  lastPing?: number;
  lastTyping?: number;
  lastSeenAt?: number;
  ready?: boolean;
  isDisplayOnly?: boolean;
  seatId: string;
  playerName: string;
  audience: 'gm' | 'player';
}

export interface TablePoll {
  id: string;
  branchId: string;
  question: string;
  createdBy: string;
  createdBySeatId: string;
  options: Array<{ id: string; label: string }>;
  votes: Record<string, { optionId: string; playerName: string }>;
  createdAt: number;
}

export interface TableAssist {
  id: string;
  branchId: string;
  helperSeatId: string;
  helperName: string;
  targetActorId: string;
  note: string;
  createdAt: number;
}

export interface OocChatMessage {
  id: string;
  seatId: string;
  playerName: string;
  audience: 'gm' | 'player';
  text: string;
  createdAt: number;
}

export interface BlindZoneMessage {
  id: string;
  seatId: string;
  playerName: string;
  actorId?: string | null;
  text: string;
  createdAt: number;
}

export interface TurnSpotlight {
  branchId: string;
  targetSeatId: string;
  targetName: string;
  note?: string;
  setBy: string;
  updatedAt: number;
}

type BufferedEventEntry =
  | {
      kind: 'direct_msg';
      room_seq: number;
      room_epoch: string;
      branchId: string | null;
      targetSeatId?: string | null;
      gmOnly?: boolean;
      message: Record<string, unknown>;
    }
  | {
      kind: 'turn_adjudicated';
      room_seq: number;
      room_epoch: string;
      branchId: string;
      revision: Revision;
      events: GameEvent[];
      state: WorldState;
    }
  | {
      kind: 'state_sync';
      room_seq: number;
      room_epoch: string;
      branchId: string;
      targetSeatId?: string | null;
    }
  | {
      kind: 'head_updated';
      room_seq: number;
      room_epoch: string;
      branchId: string;
      headRevisionId: string;
    };

interface RoomSyncState {
  epoch: string;
  seq: number;
  buffer: BufferedEventEntry[];
}

export interface RealtimeHubOptions {
  maxBufferSize?: number;
  heartbeatIntervalMs?: number;
  clientTimeoutMs?: number;
}

export interface SyncResumeOptions {
  lastSeenSeq?: number;
  roomEpoch?: string;
}

export class RealtimeHub {
  private readonly rooms = new Map<string, Set<RoomConnection>>();
  private readonly syncStates = new Map<string, RoomSyncState>();
  private readonly polls = new Map<string, TablePoll>();
  private readonly assists = new Map<string, TableAssist[]>();
  private readonly oocMessages = new Map<string, OocChatMessage[]>();
  private readonly blindZoneMessages = new Map<string, BlindZoneMessage[]>();
  private readonly spotlights = new Map<string, TurnSpotlight>();
  private readonly lastChatByConn = new WeakMap<RoomConnection, number>();
  private readonly lastReactionByConn = new WeakMap<RoomConnection, number>();
  private readonly msgWindowByConn = new WeakMap<RoomConnection, { start: number; count: number }>();
  private readonly wsActionCache = new RoomIdempotencyCache<{ room_seq: number; room_epoch: string }>();
  private readonly maxBufferSize: number;
  private readonly heartbeatIntervalMs: number;
  private readonly clientTimeoutMs: number;
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;

  constructor(options?: RealtimeHubOptions) {
    this.maxBufferSize = Math.max(4, options?.maxBufferSize ?? 200);
    this.heartbeatIntervalMs = Math.max(0, options?.heartbeatIntervalMs ?? 20_000);
    this.clientTimeoutMs = Math.max(100, options?.clientTimeoutMs ?? 50_000);
    if (this.heartbeatIntervalMs > 0) {
      this.heartbeatTimer = setInterval(() => this.runHeartbeatSweep(), this.heartbeatIntervalMs);
      this.heartbeatTimer.unref?.();
    }
  }

  close(): void {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  /**
   * Sliding 5-second per-connection burst guard to prevent abusive WS flooding.
   */
  allowIncomingMessage(conn: RoomConnection, maxPer5s = 40): boolean {
    const now = Date.now();
    const rec = this.msgWindowByConn.get(conn);
    if (!rec || now - rec.start >= 5000) {
      this.msgWindowByConn.set(conn, { start: now, count: 1 });
      return true;
    }
    if (rec.count >= maxPer5s) return false;
    rec.count += 1;
    return true;
  }

  /**
   * Evicts all in-memory room state (buffers, polls, assists, OOC, spotlights, sockets)
   * when a campaign is deleted, eliminating unbounded memory growth over long host uptimes.
   */
  purgeCampaign(campaignId: string): void {
    const set = this.rooms.get(campaignId);
    if (set) {
      for (const conn of Array.from(set)) {
        try {
          conn.socket.close(4010, 'Campaign deleted');
        } catch {
          // ignore close errors
        }
      }
      this.rooms.delete(campaignId);
    }
    this.syncStates.delete(campaignId);
    this.oocMessages.delete(campaignId);
    this.wsActionCache.clearRoom(campaignId);
    const prefix = `${campaignId}:`;
    for (const key of this.blindZoneMessages.keys()) {
      if (key.startsWith(prefix)) this.blindZoneMessages.delete(key);
    }
    for (const key of this.polls.keys()) {
      if (key.startsWith(prefix)) this.polls.delete(key);
    }
    for (const key of this.assists.keys()) {
      if (key.startsWith(prefix)) this.assists.delete(key);
    }
    for (const key of this.spotlights.keys()) {
      if (key.startsWith(prefix)) this.spotlights.delete(key);
    }
  }

  getHubMetrics(): {
    activeRooms: number;
    activeConnections: number;
    trackedSyncRooms: number;
    bufferedEvents: number;
    activePolls: number;
  } {
    let activeConnections = 0;
    for (const set of this.rooms.values()) activeConnections += set.size;
    let bufferedEvents = 0;
    for (const st of this.syncStates.values()) bufferedEvents += st.buffer.length;
    return {
      activeRooms: this.rooms.size,
      activeConnections,
      trackedSyncRooms: this.syncStates.size,
      bufferedEvents,
      activePolls: this.polls.size
    };
  }

  private scopeKey(campaignId: string, branchId: string): string {
    return `${campaignId}:${branchId}`;
  }

  private getOrCreateSyncState(campaignId: string): RoomSyncState {
    let state = this.syncStates.get(campaignId);
    if (!state) {
      state = {
        epoch: `ep_${randomUUID().slice(0, 8)}`,
        seq: 0,
        buffer: []
      };
      this.syncStates.set(campaignId, state);
    }
    return state;
  }

  getRoomSyncMeta(campaignId: string): { room_seq: number; room_epoch: string; oldest_seq: number | null } {
    const state = this.getOrCreateSyncState(campaignId);
    return {
      room_seq: state.seq,
      room_epoch: state.epoch,
      oldest_seq: state.buffer[0]?.room_seq ?? null
    };
  }

  resetRoomEpoch(campaignId: string): { room_seq: number; room_epoch: string } {
    const next: RoomSyncState = {
      epoch: `ep_${randomUUID().slice(0, 8)}`,
      seq: 0,
      buffer: []
    };
    this.syncStates.set(campaignId, next);
    this.wsActionCache.clearRoom(campaignId);
    return { room_seq: next.seq, room_epoch: next.epoch };
  }

  private appendEvent<T extends BufferedEventEntry>(
    campaignId: string,
    build: (seq: number, epoch: string) => T
  ): T {
    const state = this.getOrCreateSyncState(campaignId);
    state.seq += 1;
    const entry = build(state.seq, state.epoch);
    state.buffer.push(entry);
    if (state.buffer.length > this.maxBufferSize) {
      state.buffer.splice(0, state.buffer.length - this.maxBufferSize);
    }
    return entry;
  }

  /**
   * Projects a buffered event strictly for a specific authenticated connection.
   * Guarantees Fog-of-War isolation (GM secrets, /rh rolls, and other players' private whispers
   * are never replayed or broadcast to unauthorized seats).
   */
  private projectEntryForConnection(
    entry: BufferedEventEntry,
    conn: RoomConnection,
    isReplay: boolean
  ): Record<string, unknown> | null {
    const envelope = {
      room_seq: entry.room_seq,
      room_epoch: entry.room_epoch,
      ...(isReplay ? { replay: true } : {})
    };

    if (entry.kind === 'direct_msg') {
      if (conn.isDisplayOnly && entry.message.type === 'blind_zone_message') return null;
      if (entry.branchId && conn.branchId !== entry.branchId) return null;
      if (entry.gmOnly && conn.audience !== 'gm') return null;
      if (entry.targetSeatId && (conn.isDisplayOnly || (conn.audience !== 'gm' && conn.seatId !== entry.targetSeatId))) {
        return null;
      }
      return { ...entry.message, ...envelope };
    }

    if (entry.kind === 'turn_adjudicated') {
      if (conn.branchId !== entry.branchId) return null;
      const scope = conn.isDisplayOnly ? 'public_narrator' : conn.audience;
      const seatArg = conn.isDisplayOnly ? undefined : conn.seatId;
      const { visible } = filterEventsByLoopSlice(
        filterEventsByAudience(entry.events, scope, seatArg).visible,
        scope === 'gm' ? undefined : resolveActiveLoopSliceId(entry.state, seatArg)
      );
      const mapOnly = entry.events.length > 0 && entry.events.every((e) => isMapEvent(e.eventType));
      if (!mapOnly && visible.length === 0 && conn.audience !== 'gm') {
        return null;
      }
      const projectedState = projectWorldStateForAudience(entry.state, scope, seatArg);
      return {
        type: 'turn_adjudicated',
        branchId: entry.branchId,
        mapOnly,
        revision: entry.revision,
        events: visible,
        state: projectedState,
        ...envelope
      };
    }

    if (entry.kind === 'state_sync') {
      if (entry.targetSeatId && (conn.isDisplayOnly || (conn.audience !== 'gm' && conn.seatId !== entry.targetSeatId))) {
        return null;
      }
      if (conn.pinned && conn.branchId !== entry.branchId) return null;
      if (!isReplay) {
        conn.branchId = entry.branchId;
      }
      return {
        type: 'state_sync',
        branchId: entry.branchId,
        ...envelope
      };
    }

    if (entry.kind === 'head_updated') {
      if (conn.pinned && conn.branchId !== entry.branchId) return null;
      if (!isReplay) {
        conn.branchId = entry.branchId;
      }
      return {
        type: 'head_updated',
        branchId: entry.branchId,
        headRevisionId: entry.headRevisionId,
        ...envelope
      };
    }

    return null;
  }

  private dispatchEntry(campaignId: string, entry: BufferedEventEntry): void {
    const set = this.rooms.get(campaignId);
    if (!set) return;
    for (const conn of set) {
      const msg = this.projectEntryForConnection(entry, conn, false);
      if (msg) {
        this.sendJson(conn, msg);
      }
    }
  }

  private runHeartbeatSweep(): void {
    const now = Date.now();
    for (const [campaignId, room] of this.rooms) {
      const meta = this.getRoomSyncMeta(campaignId);
      let evicted = false;
      for (const conn of Array.from(room)) {
        const lastSeen = conn.lastSeenAt ?? now;
        if (now - lastSeen > this.clientTimeoutMs) {
          evicted = true;
          room.delete(conn);
          try {
            if (typeof (conn.socket as unknown as { terminate?: () => void }).terminate === 'function') {
              (conn.socket as unknown as { terminate: () => void }).terminate();
            } else {
              conn.socket.close(4008, 'Heartbeat timeout');
            }
          } catch {
            // ignore close error
          }
          continue;
        }
        if (conn.socket.readyState === conn.socket.OPEN) {
          this.sendJson(conn, {
            type: 'ping',
            ts: now,
            room_seq: meta.room_seq,
            room_epoch: meta.room_epoch
          });
          try {
            if (typeof (conn.socket as unknown as { ping?: () => void }).ping === 'function') {
              (conn.socket as unknown as { ping: () => void }).ping();
            }
          } catch {
            // ignore protocol ping error
          }
        }
      }
      if (room.size === 0) {
        this.rooms.delete(campaignId);
      } else if (evicted) {
        this.broadcastPresence(campaignId);
      }
    }
  }

  markAlive(conn: RoomConnection): void {
    conn.lastSeenAt = Date.now();
  }

  handleClientPing(conn: RoomConnection, msg: Record<string, unknown>): void {
    this.markAlive(conn);
    const meta = this.getRoomSyncMeta(conn.campaignId);
    this.sendJson(conn, {
      type: 'pong',
      ...(typeof msg.ts === 'number' ? { ts: msg.ts } : {}),
      serverTs: Date.now(),
      room_seq: meta.room_seq,
      room_epoch: meta.room_epoch
    });
  }

  handleSyncResume(conn: RoomConnection, opts: SyncResumeOptions): void {
    this.markAlive(conn);
    const room = this.rooms.get(conn.campaignId);
    if (!room?.has(conn)) return;

    const state = this.getOrCreateSyncState(conn.campaignId);
    const rawSeq = opts.lastSeenSeq;
    const clientEpoch = typeof opts.roomEpoch === 'string' && opts.roomEpoch.trim() ? opts.roomEpoch.trim() : undefined;

    if (typeof rawSeq !== 'number' || !Number.isInteger(rawSeq) || rawSeq < 0) {
      this.sendJson(conn, {
        type: 'sync_resync_required',
        reason: 'invalid_seq',
        room_seq: state.seq,
        room_epoch: state.epoch
      });
      return;
    }

    if (clientEpoch && clientEpoch !== state.epoch) {
      this.sendJson(conn, {
        type: 'sync_resync_required',
        reason: 'epoch_mismatch',
        room_seq: state.seq,
        room_epoch: state.epoch
      });
      return;
    }

    if (rawSeq > state.seq) {
      this.sendJson(conn, {
        type: 'sync_resync_required',
        reason: 'seq_ahead',
        room_seq: state.seq,
        room_epoch: state.epoch
      });
      return;
    }

    if (rawSeq === state.seq) {
      this.sendJson(conn, {
        type: 'sync_caught_up',
        replayedCount: 0,
        room_seq: state.seq,
        room_epoch: state.epoch
      });
      return;
    }

    const oldest = state.buffer[0];
    if (!oldest || oldest.room_seq > rawSeq + 1) {
      this.sendJson(conn, {
        type: 'sync_resync_required',
        reason: 'buffer_overflow',
        room_seq: state.seq,
        room_epoch: state.epoch,
        oldest_seq: oldest?.room_seq ?? null
      });
      return;
    }

    // A previously open secret door may now be hidden. Never replay stale board
    // projections, including those embedded in ordinary, non-map turn frames.
    let latest: WorldState | undefined;
    if (conn.audience !== 'gm') {
      for (let i = state.buffer.length - 1; i >= 0; i--) {
        const entry = state.buffer[i];
        if (entry.kind === 'turn_adjudicated' && entry.branchId === conn.branchId) {
          latest = projectWorldStateForAudience(entry.state, conn.isDisplayOnly ? 'public_narrator' : 'player', conn.seatId);
          break;
        }
      }
    }
    let replayedCount = 0;
    for (const entry of state.buffer) {
      if (entry.room_seq <= rawSeq) continue;
      const projected = this.projectEntryForConnection(entry, conn, true);
      if (projected) {
        if (latest && projected.type === 'turn_adjudicated') {
          (projected.state as WorldState).tacticalMap = latest.tacticalMap;
        }
        this.sendJson(conn, projected);
        replayedCount += 1;
      }
    }

    this.sendJson(conn, {
      type: 'sync_caught_up',
      replayedCount,
      room_seq: state.seq,
      room_epoch: state.epoch
    });
  }

  private checkWsActionIdempotency(
    sender: RoomConnection,
    actionType: string,
    msg: Record<string, unknown>
  ): { deduplicated: boolean; actionId: string | null; cacheKey: string | null } {
    const actionId = extractActionId(msg);
    if (!actionId) {
      return { deduplicated: false, actionId: null, cacheKey: null };
    }
    const cacheKey = `ws:${sender.branchId}:${sender.seatId}:${actionType}:${actionId}`;
    const hit = this.wsActionCache.get(sender.campaignId, cacheKey);
    if (hit.hit) {
      this.sendJson(sender, {
        type: 'action_ack',
        action_id: actionId,
        actionType,
        deduplicated: true,
        room_seq: hit.value.room_seq,
        room_epoch: hit.value.room_epoch
      });
      return { deduplicated: true, actionId, cacheKey };
    }
    return { deduplicated: false, actionId, cacheKey };
  }

  private commitWsActionAck(
    sender: RoomConnection,
    actionType: string,
    actionId: string | null,
    cacheKey: string | null,
    seq: number,
    epoch: string
  ): void {
    if (!actionId || !cacheKey) return;
    this.wsActionCache.set(sender.campaignId, cacheKey, { room_seq: seq, room_epoch: epoch });
    this.sendJson(sender, {
      type: 'action_ack',
      action_id: actionId,
      actionType,
      deduplicated: false,
      room_seq: seq,
      room_epoch: epoch
    });
  }

  getPoll(campaignId: string, branchId: string): TablePoll | null {
    return this.polls.get(this.scopeKey(campaignId, branchId)) ?? null;
  }

  getAssists(campaignId: string, branchId: string): TableAssist[] {
    return [...(this.assists.get(this.scopeKey(campaignId, branchId)) ?? [])];
  }

  getOocMessages(campaignId: string): OocChatMessage[] {
    return [...(this.oocMessages.get(campaignId) ?? [])];
  }

  getTurnSpotlight(campaignId: string, branchId: string): TurnSpotlight | null {
    return this.spotlights.get(this.scopeKey(campaignId, branchId)) ?? null;
  }

  addConnection(conn: RoomConnection, resume?: SyncResumeOptions): () => void {
    conn.lastSeenAt = Date.now();
    let set = this.rooms.get(conn.campaignId);
    if (!set) {
      set = new Set();
      this.rooms.set(conn.campaignId, set);
    }
    set.add(conn);

    const meta = this.getRoomSyncMeta(conn.campaignId);
    this.sendJson(conn, {
      type: 'sync_hello',
      branchId: conn.branchId,
      room_seq: meta.room_seq,
      room_epoch: meta.room_epoch
    });

    if (!conn.isDisplayOnly) {
      this.broadcastPresence(conn.campaignId);
    }

    if (resume && resume.lastSeenSeq !== undefined) {
      this.handleSyncResume(conn, resume);
    }

    return () => {
      const current = this.rooms.get(conn.campaignId);
      if (current) {
        current.delete(conn);
        if (!conn.isDisplayOnly) {
          for (const peer of current) {
            if (peer.branchId === conn.branchId) {
              this.sendJson(peer, {
                type: 'member_typing',
                branchId: conn.branchId,
                seatId: conn.seatId,
                playerName: conn.playerName,
                active: false
              });
            }
          }
        }
        if (current.size === 0) {
          this.rooms.delete(conn.campaignId);
        } else if (!conn.isDisplayOnly) {
          this.broadcastPresence(conn.campaignId);
        }
      }
    };
  }

  getOnlineMembers(campaignId: string): Array<{ seatId: string; playerName: string; audience: 'gm' | 'player'; ready: boolean }> {
    const set = this.rooms.get(campaignId);
    if (!set) return [];
    const seen = new Map<string, { seatId: string; playerName: string; audience: 'gm' | 'player'; ready: boolean }>();
    for (const c of set) {
      if (c.isDisplayOnly) continue;
      const key = `${c.seatId}:${c.playerName}`;
      const prev = seen.get(key);
      seen.set(key, {
        seatId: c.seatId,
        playerName: c.playerName,
        audience: c.audience,
        ready: Boolean(prev?.ready || c.ready)
      });
    }
    return Array.from(seen.values());
  }

  private sendJson(conn: RoomConnection, msg: unknown): void {
    if (conn.socket.readyState === conn.socket.OPEN) {
      conn.socket.send(JSON.stringify(msg));
    }
  }

  setReady(sender: RoomConnection, ready: boolean, msg?: Record<string, unknown>): void {
    const room = this.rooms.get(sender.campaignId);
    if (!room?.has(sender)) return;
    const idem = msg ? this.checkWsActionIdempotency(sender, 'set_ready', msg) : { deduplicated: false, actionId: null, cacheKey: null };
    if (idem.deduplicated) return;
    const normalized = Boolean(ready);
    for (const conn of room) {
      if (conn === sender || (conn.seatId === sender.seatId && conn.playerName === sender.playerName)) {
        conn.ready = normalized;
      }
    }
    this.broadcastPresence(sender.campaignId);
    const meta = this.getRoomSyncMeta(sender.campaignId);
    this.commitWsActionAck(sender, 'set_ready', idem.actionId, idem.cacheKey, meta.room_seq, meta.room_epoch);
  }

  resetAllReady(sender: RoomConnection, isHostOrGm: boolean, msg?: Record<string, unknown>): void {
    if (!isHostOrGm) return;
    const room = this.rooms.get(sender.campaignId);
    if (!room?.has(sender)) return;
    const idem = msg ? this.checkWsActionIdempotency(sender, 'reset_ready', msg) : { deduplicated: false, actionId: null, cacheKey: null };
    if (idem.deduplicated) return;
    for (const conn of room) {
      conn.ready = false;
    }
    this.broadcastPresence(sender.campaignId);
    const entry = this.appendEvent(sender.campaignId, (room_seq, room_epoch) => ({
      kind: 'direct_msg',
      room_seq,
      room_epoch,
      branchId: null,
      message: {
        type: 'ready_reset',
        by: sender.playerName,
        ts: Date.now()
      }
    }));
    this.dispatchEntry(sender.campaignId, entry);
    this.commitWsActionAck(sender, 'reset_ready', idem.actionId, idem.cacheKey, entry.room_seq, entry.room_epoch);
  }

  sendOocChat(sender: RoomConnection, msg: Record<string, unknown>): void {
    const room = this.rooms.get(sender.campaignId);
    if (!room?.has(sender)) return;
    const idem = this.checkWsActionIdempotency(sender, 'ooc_chat', msg);
    if (idem.deduplicated) return;

    const text = typeof msg.text === 'string' ? msg.text.trim().slice(0, 240) : '';
    if (!text) return;
    const now = performance.now();
    const last = this.lastChatByConn.get(sender);
    if (last !== undefined && now - last < 300) return;
    this.lastChatByConn.set(sender, now);

    const chatEntry: OocChatMessage = {
      id: `ooc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      seatId: sender.seatId,
      playerName: sender.playerName,
      audience: sender.audience,
      text,
      createdAt: Date.now()
    };
    const prev = this.oocMessages.get(sender.campaignId) ?? [];
    const next = [...prev, chatEntry].slice(-40);
    this.oocMessages.set(sender.campaignId, next);

    const entry = this.appendEvent(sender.campaignId, (room_seq, room_epoch) => ({
      kind: 'direct_msg',
      room_seq,
      room_epoch,
      branchId: null,
      message: { type: 'ooc_message', message: chatEntry }
    }));
    this.dispatchEntry(sender.campaignId, entry);
    this.commitWsActionAck(sender, 'ooc_chat', idem.actionId, idem.cacheKey, entry.room_seq, entry.room_epoch);
  }

  sendReaction(sender: RoomConnection, msg: Record<string, unknown>): void {
    const room = this.rooms.get(sender.campaignId);
    if (!room?.has(sender)) return;
    const idem = this.checkWsActionIdempotency(sender, 'table_reaction', msg);
    if (idem.deduplicated) return;

    const emoji = typeof msg.emoji === 'string' ? msg.emoji.trim().slice(0, 8) : '';
    const label = typeof msg.label === 'string' ? msg.label.trim().slice(0, 24) : '';
    if (!emoji && !label) return;
    const now = performance.now();
    const last = this.lastReactionByConn.get(sender);
    if (last !== undefined && now - last < 600) return;
    this.lastReactionByConn.set(sender, now);

    const entry = this.appendEvent(sender.campaignId, (room_seq, room_epoch) => ({
      kind: 'direct_msg',
      room_seq,
      room_epoch,
      branchId: sender.branchId,
      message: {
        type: 'table_reaction',
        branchId: sender.branchId,
        seatId: sender.seatId,
        playerName: sender.playerName,
        emoji: emoji || '✨',
        label: label || '',
        ts: Date.now()
      }
    }));
    this.dispatchEntry(sender.campaignId, entry);
    this.commitWsActionAck(sender, 'table_reaction', idem.actionId, idem.cacheKey, entry.room_seq, entry.room_epoch);
  }

  setTurnSpotlight(sender: RoomConnection, msg: Record<string, unknown>, isHostOrGm: boolean): void {
    if (!isHostOrGm) return;
    const room = this.rooms.get(sender.campaignId);
    if (!room?.has(sender)) return;
    const idem = this.checkWsActionIdempotency(sender, 'turn_spotlight', msg);
    if (idem.deduplicated) return;

    const key = this.scopeKey(sender.campaignId, sender.branchId);
    const targetSeatId = typeof msg.targetSeatId === 'string' ? msg.targetSeatId.trim().slice(0, 96) : '';
    if (!targetSeatId) {
      this.spotlights.delete(key);
      const entry = this.appendEvent(sender.campaignId, (room_seq, room_epoch) => ({
        kind: 'direct_msg',
        room_seq,
        room_epoch,
        branchId: sender.branchId,
        message: { type: 'turn_spotlight', branchId: sender.branchId, spotlight: null }
      }));
      this.dispatchEntry(sender.campaignId, entry);
      this.commitWsActionAck(sender, 'turn_spotlight', idem.actionId, idem.cacheKey, entry.room_seq, entry.room_epoch);
      return;
    }
    const targetName =
      typeof msg.targetName === 'string' && msg.targetName.trim()
        ? msg.targetName.trim().slice(0, 48)
        : targetSeatId;
    const note = typeof msg.note === 'string' ? msg.note.trim().slice(0, 120) : '';
    const spotlight: TurnSpotlight = {
      branchId: sender.branchId,
      targetSeatId,
      targetName,
      ...(note ? { note } : {}),
      setBy: sender.playerName,
      updatedAt: Date.now()
    };
    this.spotlights.set(key, spotlight);
    const entry = this.appendEvent(sender.campaignId, (room_seq, room_epoch) => ({
      kind: 'direct_msg',
      room_seq,
      room_epoch,
      branchId: sender.branchId,
      message: { type: 'turn_spotlight', branchId: sender.branchId, spotlight }
    }));
    this.dispatchEntry(sender.campaignId, entry);
    this.commitWsActionAck(sender, 'turn_spotlight', idem.actionId, idem.cacheKey, entry.room_seq, entry.room_epoch);
  }

  typing(sender: RoomConnection, msg: Record<string, unknown>): void {
    if (typeof msg.active !== 'boolean') return;
    const room = this.rooms.get(sender.campaignId);
    if (!room?.has(sender)) return;
    const now = performance.now();
    if (msg.active && sender.lastTyping !== undefined && now - sender.lastTyping < 250) return;
    sender.lastTyping = now;
    for (const conn of room) {
      if (conn !== sender && conn.branchId === sender.branchId) {
        this.sendJson(conn, {
          type: 'member_typing',
          branchId: sender.branchId,
          seatId: sender.seatId,
          playerName: sender.playerName,
          active: msg.active
        });
      }
    }
  }

  createPoll(sender: RoomConnection, msg: Record<string, unknown>): void {
    const room = this.rooms.get(sender.campaignId);
    if (!room?.has(sender)) return;
    const idem = this.checkWsActionIdempotency(sender, 'poll_create', msg);
    if (idem.deduplicated) return;

    const question = typeof msg.question === 'string' ? msg.question.trim().slice(0, 120) : '';
    const rawOpts = Array.isArray(msg.options) ? msg.options : [];
    const options = rawOpts
      .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
      .slice(0, 4)
      .map((label, idx) => ({ id: `opt_${idx + 1}`, label: label.trim().slice(0, 80) }));
    if (!question || options.length < 2) return;
    const poll: TablePoll = {
      id: `poll_${Date.now().toString(36)}`,
      branchId: sender.branchId,
      question,
      createdBy: sender.playerName,
      createdBySeatId: sender.seatId,
      options,
      votes: {},
      createdAt: Date.now()
    };
    this.polls.set(this.scopeKey(sender.campaignId, sender.branchId), poll);
    const entry = this.appendEvent(sender.campaignId, (room_seq, room_epoch) => ({
      kind: 'direct_msg',
      room_seq,
      room_epoch,
      branchId: sender.branchId,
      message: { type: 'poll_updated', branchId: sender.branchId, poll: structuredClone(poll) }
    }));
    this.dispatchEntry(sender.campaignId, entry);
    this.commitWsActionAck(sender, 'poll_create', idem.actionId, idem.cacheKey, entry.room_seq, entry.room_epoch);
  }

  votePoll(sender: RoomConnection, msg: Record<string, unknown>): void {
    const room = this.rooms.get(sender.campaignId);
    if (!room?.has(sender)) return;
    const idem = this.checkWsActionIdempotency(sender, 'poll_vote', msg);
    if (idem.deduplicated) return;

    const key = this.scopeKey(sender.campaignId, sender.branchId);
    const poll = this.polls.get(key);
    if (!poll) return;
    const optionId = typeof msg.optionId === 'string' ? msg.optionId : '';
    if (!poll.options.some((o) => o.id === optionId)) return;
    poll.votes[sender.seatId] = { optionId, playerName: sender.playerName };
    const entry = this.appendEvent(sender.campaignId, (room_seq, room_epoch) => ({
      kind: 'direct_msg',
      room_seq,
      room_epoch,
      branchId: sender.branchId,
      message: { type: 'poll_updated', branchId: sender.branchId, poll: structuredClone(poll) }
    }));
    this.dispatchEntry(sender.campaignId, entry);
    this.commitWsActionAck(sender, 'poll_vote', idem.actionId, idem.cacheKey, entry.room_seq, entry.room_epoch);
  }

  closePoll(sender: RoomConnection, msg?: Record<string, unknown>, isHostOrGm = false): void {
    const room = this.rooms.get(sender.campaignId);
    if (!room?.has(sender)) return;
    const idem = msg ? this.checkWsActionIdempotency(sender, 'poll_close', msg) : { deduplicated: false, actionId: null, cacheKey: null };
    if (idem.deduplicated) return;

    const key = this.scopeKey(sender.campaignId, sender.branchId);
    const poll = this.polls.get(key);
    if (!poll) return;
    if (!isHostOrGm && sender.seatId !== poll.createdBySeatId) {
      return;
    }
    this.polls.delete(key);
    const entry = this.appendEvent(sender.campaignId, (room_seq, room_epoch) => ({
      kind: 'direct_msg',
      room_seq,
      room_epoch,
      branchId: sender.branchId,
      message: { type: 'poll_updated', branchId: sender.branchId, poll: null }
    }));
    this.dispatchEntry(sender.campaignId, entry);
    this.commitWsActionAck(sender, 'poll_close', idem.actionId, idem.cacheKey, entry.room_seq, entry.room_epoch);
  }

  offerAssist(sender: RoomConnection, msg: Record<string, unknown>): void {
    const room = this.rooms.get(sender.campaignId);
    if (!room?.has(sender)) return;
    const idem = this.checkWsActionIdempotency(sender, 'offer_assist', msg);
    if (idem.deduplicated) return;

    const targetActorId = typeof msg.targetActorId === 'string' ? msg.targetActorId.trim().slice(0, 96) : '';
    if (!targetActorId) return;
    const note = typeof msg.note === 'string' ? msg.note.trim().slice(0, 120) : '';
    const helperName =
      typeof msg.helperName === 'string' && msg.helperName.trim()
        ? msg.helperName.trim().slice(0, 48)
        : sender.playerName;
    const key = this.scopeKey(sender.campaignId, sender.branchId);
    const prev = this.assists.get(key) ?? [];
    const filtered = prev.filter((a) => !(a.helperSeatId === sender.seatId && a.targetActorId === targetActorId));
    filtered.push({
      id: `assist_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      branchId: sender.branchId,
      helperSeatId: sender.seatId,
      helperName,
      targetActorId,
      note: note || '在旁配合掩护并留意细节',
      createdAt: Date.now()
    });
    const next = filtered.slice(-16);
    this.assists.set(key, next);
    const entry = this.appendEvent(sender.campaignId, (room_seq, room_epoch) => ({
      kind: 'direct_msg',
      room_seq,
      room_epoch,
      branchId: sender.branchId,
      message: { type: 'assists_updated', branchId: sender.branchId, assists: structuredClone(next) }
    }));
    this.dispatchEntry(sender.campaignId, entry);
    this.commitWsActionAck(sender, 'offer_assist', idem.actionId, idem.cacheKey, entry.room_seq, entry.room_epoch);
  }

  consumeAssist(sender: RoomConnection, msg: Record<string, unknown>): void {
    const room = this.rooms.get(sender.campaignId);
    if (!room?.has(sender)) return;
    const idem = this.checkWsActionIdempotency(sender, 'consume_assist', msg);
    if (idem.deduplicated) return;

    const key = this.scopeKey(sender.campaignId, sender.branchId);
    const prev = this.assists.get(key) ?? [];
    const targetActorId = typeof msg.targetActorId === 'string' ? msg.targetActorId : '';
    const assistId = typeof msg.assistId === 'string' ? msg.assistId : '';
    const next = prev.filter((a) => {
      if (assistId && a.id === assistId) return false;
      if (!assistId && targetActorId && a.targetActorId === targetActorId) return false;
      return true;
    });
    if (next.length === prev.length) return;
    if (next.length === 0) this.assists.delete(key);
    else this.assists.set(key, next);
    const entry = this.appendEvent(sender.campaignId, (room_seq, room_epoch) => ({
      kind: 'direct_msg',
      room_seq,
      room_epoch,
      branchId: sender.branchId,
      message: { type: 'assists_updated', branchId: sender.branchId, assists: structuredClone(next) }
    }));
    this.dispatchEntry(sender.campaignId, entry);
    this.commitWsActionAck(sender, 'consume_assist', idem.actionId, idem.cacheKey, entry.room_seq, entry.room_epoch);
  }

  ping(sender: RoomConnection, msg: Record<string, unknown>): void {
    const { x, y, branchId } = msg;
    if (
      branchId !== sender.branchId ||
      typeof x !== 'number' ||
      typeof y !== 'number' ||
      !Number.isFinite(x) ||
      !Number.isFinite(y) ||
      x < 0 ||
      y < 0 ||
      x > 16384 ||
      y > 16384
    ) {
      return;
    }
    const room = this.rooms.get(sender.campaignId);
    if (!room?.has(sender)) return;
    const now = performance.now();
    if (sender.lastPing !== undefined && now - sender.lastPing < 350) return;
    sender.lastPing = now;
    const color = typeof msg.color === 'string' && /^#[a-f0-9]{6}$/i.test(msg.color) ? msg.color : '#f6bd55';
    const entry = this.appendEvent(sender.campaignId, (room_seq, room_epoch) => ({
      kind: 'direct_msg',
      room_seq,
      room_epoch,
      branchId,
      message: { type: 'map_ping', branchId, x, y, color, playerName: sender.playerName }
    }));
    this.dispatchEntry(sender.campaignId, entry);
  }

  broadcastPresence(campaignId: string): void {
    const set = this.rooms.get(campaignId);
    if (!set) return;
    const members = this.getOnlineMembers(campaignId);
    for (const conn of set) {
      this.sendJson(conn, { type: 'presence', members });
    }
  }

  broadcastStageStatus(
    campaignId: string,
    branchId: string,
    stage: 'idle' | 'judging' | 'narrating',
    label?: string
  ): void {
    const entry = this.appendEvent(campaignId, (room_seq, room_epoch) => ({
      kind: 'direct_msg',
      room_seq,
      room_epoch,
      branchId,
      message: { type: 'turn_stage', branchId, stage, ...(label ? { label } : {}) }
    }));
    this.dispatchEntry(campaignId, entry);
  }

  broadcastHeadUpdated(campaignId: string, branchId: string, headRevisionId: string): void {
    const entry = this.appendEvent(campaignId, (room_seq, room_epoch) => ({
      kind: 'head_updated',
      room_seq,
      room_epoch,
      branchId,
      headRevisionId
    }));
    this.dispatchEntry(campaignId, entry);
  }

  disconnectSeat(campaignId: string, seatId: string): void {
    const set = this.rooms.get(campaignId);
    if (!set) return;
    let changed = false;
    for (const conn of Array.from(set)) {
      if (conn.seatId === seatId && conn.audience !== 'gm') {
        changed = true;
        set.delete(conn);
        try {
          conn.socket.close(4001, 'Seat revoked');
        } catch {
          // ignore close errors
        }
      }
    }
    if (set.size === 0) {
      this.rooms.delete(campaignId);
    } else if (changed) {
      this.broadcastPresence(campaignId);
    }
  }

  broadcastAdjudicated(
    campaignId: string,
    payload: { branchId: string; revision: Revision; events: GameEvent[]; state: WorldState }
  ): void {
    const entry = this.appendEvent(campaignId, (room_seq, room_epoch) => ({
      kind: 'turn_adjudicated',
      room_seq,
      room_epoch,
      branchId: payload.branchId,
      revision: payload.revision,
      events: payload.events,
      state: structuredClone(payload.state)
    }));
    this.dispatchEntry(campaignId, entry);
  }

  /**
   * Ephemeral live typewriter chunk — intentionally NOT stored in the room_seq ring buffer
   * so high-frequency streaming tokens never evict durable tabletop events during reconnects.
   * Reconnecting clients catch up via buffered `turn_adjudicated` + `state_sync` events.
   */
  broadcastNarrationDelta(
    campaignId: string,
    branchId: string,
    revisionId: string,
    delta: string,
    targetSeatId?: string | null,
    state?: WorldState,
    sliceId?: string
  ): void {
    const set = this.rooms.get(campaignId);
    if (!set) return;
    const meta = this.getRoomSyncMeta(campaignId);
    for (const conn of set) {
      if (conn.branchId !== branchId) continue;
      if (state && sliceId && conn.audience !== 'gm' && resolveActiveLoopSliceId(state, conn.seatId) !== sliceId) continue;
      if (targetSeatId && conn.audience !== 'gm' && conn.seatId !== targetSeatId) continue;
      this.sendJson(conn, {
        type: 'narration_delta',
        branchId,
        revisionId,
        delta,
        room_epoch: meta.room_epoch
      });
    }
  }

  broadcastRefresh(campaignId: string, branchId: string, targetSeatId?: string | null): void {
    const entry = this.appendEvent(campaignId, (room_seq, room_epoch) => ({
      kind: 'state_sync',
      room_seq,
      room_epoch,
      branchId,
      targetSeatId: targetSeatId ?? null
    }));
    this.dispatchEntry(campaignId, entry);
  }

  getBlindZoneMessages(campaignId: string, branchId: string): BlindZoneMessage[] {
    return (this.blindZoneMessages.get(this.scopeKey(campaignId, branchId)) ?? []).map((m) => ({ ...m }));
  }

  /**
   * Ephemeral physical blind-zone teammate chat: syncs live over WebSocket between players
   * when sensors are offline, and is NEVER written to the database event log or AI context.
   */
  sendBlindZoneChat(
    sender: RoomConnection,
    msg: Record<string, unknown>,
    opts?: { allowWhenSensorOffline?: boolean; actorId?: string | null }
  ): BlindZoneMessage | null {
    const room = this.rooms.get(sender.campaignId);
    if (!room?.has(sender)) return null;
    if (opts?.allowWhenSensorOffline === false) return null;
    const idem = this.checkWsActionIdempotency(sender, 'blind_zone_chat', msg);
    if (idem.deduplicated) return null;

    const text = typeof msg.text === 'string' ? msg.text.trim().slice(0, 320) : '';
    if (!text) return null;
    const entryObj: BlindZoneMessage = {
      id: `bz_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      seatId: sender.seatId,
      playerName: sender.playerName,
      actorId: opts?.actorId ?? null,
      text,
      createdAt: Date.now()
    };
    const key = this.scopeKey(sender.campaignId, sender.branchId);
    const next = [...(this.blindZoneMessages.get(key) ?? []), entryObj].slice(-60);
    this.blindZoneMessages.set(key, next);

    const frame = this.appendEvent(sender.campaignId, (room_seq, room_epoch) => ({
      kind: 'direct_msg',
      room_seq,
      room_epoch,
      branchId: sender.branchId,
      message: { type: 'blind_zone_message', branchId: sender.branchId, message: entryObj }
    }));
    this.dispatchEntry(sender.campaignId, frame);
    this.commitWsActionAck(sender, 'blind_zone_chat', idem.actionId, idem.cacheKey, frame.room_seq, frame.room_epoch);
    return entryObj;
  }

  postBlindZoneHttpMessage(
    campaignId: string,
    branchId: string,
    input: { seatId: string; playerName: string; actorId?: string | null; text: string }
  ): BlindZoneMessage {
    const clean = input.text.trim().slice(0, 320);
    const entryObj: BlindZoneMessage = {
      id: `bz_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      seatId: input.seatId,
      playerName: input.playerName,
      actorId: input.actorId ?? null,
      text: clean,
      createdAt: Date.now()
    };
    const key = this.scopeKey(campaignId, branchId);
    const next = [...(this.blindZoneMessages.get(key) ?? []), entryObj].slice(-60);
    this.blindZoneMessages.set(key, next);
    const frame = this.appendEvent(campaignId, (room_seq, room_epoch) => ({
      kind: 'direct_msg',
      room_seq,
      room_epoch,
      branchId,
      message: { type: 'blind_zone_message', branchId, message: entryObj }
    }));
    this.dispatchEntry(campaignId, frame);
    return entryObj;
  }
}
