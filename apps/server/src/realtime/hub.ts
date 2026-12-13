import { isMapEvent, filterEventsByAudience, projectWorldStateForAudience } from '@tavern/core';
import type { GameEvent, Revision, WorldState } from '@tavern/core';
import type { WebSocket } from 'ws';

export interface RoomConnection {
  socket: WebSocket;
  campaignId: string;
  branchId: string;
  pinned?: boolean;
  lastPing?: number;
  lastTyping?: number;
  ready?: boolean;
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

export interface TurnSpotlight {
  branchId: string;
  targetSeatId: string;
  targetName: string;
  note?: string;
  setBy: string;
  updatedAt: number;
}

export class RealtimeHub {
  private readonly rooms = new Map<string, Set<RoomConnection>>();
  private readonly polls = new Map<string, TablePoll>();
  private readonly assists = new Map<string, TableAssist[]>();
  private readonly oocMessages = new Map<string, OocChatMessage[]>();
  private readonly spotlights = new Map<string, TurnSpotlight>();
  private readonly lastChatByConn = new WeakMap<RoomConnection, number>();
  private readonly lastReactionByConn = new WeakMap<RoomConnection, number>();

  private scopeKey(campaignId: string, branchId: string): string {
    return `${campaignId}:${branchId}`;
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

  addConnection(conn: RoomConnection): () => void {
    let set = this.rooms.get(conn.campaignId);
    if (!set) {
      set = new Set();
      this.rooms.set(conn.campaignId, set);
    }
    set.add(conn);
    this.broadcastPresence(conn.campaignId);

    return () => {
      const current = this.rooms.get(conn.campaignId);
      if (current) {
        current.delete(conn);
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
        if (current.size === 0) {
          this.rooms.delete(conn.campaignId);
        } else {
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

  setReady(sender: RoomConnection, ready: boolean): void {
    const room = this.rooms.get(sender.campaignId);
    if (!room?.has(sender)) return;
    const normalized = Boolean(ready);
    for (const conn of room) {
      if (conn === sender || (conn.seatId === sender.seatId && conn.playerName === sender.playerName)) {
        conn.ready = normalized;
      }
    }
    this.broadcastPresence(sender.campaignId);
  }

  resetAllReady(sender: RoomConnection, isHostOrGm: boolean): void {
    if (!isHostOrGm) return;
    const room = this.rooms.get(sender.campaignId);
    if (!room?.has(sender)) return;
    for (const conn of room) {
      conn.ready = false;
    }
    this.broadcastPresence(sender.campaignId);
    for (const conn of room) {
      this.sendJson(conn, {
        type: 'ready_reset',
        by: sender.playerName,
        ts: Date.now()
      });
    }
  }

  sendOocChat(sender: RoomConnection, msg: Record<string, unknown>): void {
    const room = this.rooms.get(sender.campaignId);
    if (!room?.has(sender)) return;
    const text = typeof msg.text === 'string' ? msg.text.trim().slice(0, 240) : '';
    if (!text) return;
    const now = performance.now();
    const last = this.lastChatByConn.get(sender);
    if (last !== undefined && now - last < 300) return;
    this.lastChatByConn.set(sender, now);

    const entry: OocChatMessage = {
      id: `ooc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      seatId: sender.seatId,
      playerName: sender.playerName,
      audience: sender.audience,
      text,
      createdAt: Date.now()
    };
    const prev = this.oocMessages.get(sender.campaignId) ?? [];
    const next = [...prev, entry].slice(-40);
    this.oocMessages.set(sender.campaignId, next);
    for (const conn of room) {
      this.sendJson(conn, { type: 'ooc_message', message: entry });
    }
  }

  sendReaction(sender: RoomConnection, msg: Record<string, unknown>): void {
    const room = this.rooms.get(sender.campaignId);
    if (!room?.has(sender)) return;
    const emoji = typeof msg.emoji === 'string' ? msg.emoji.trim().slice(0, 8) : '';
    const label = typeof msg.label === 'string' ? msg.label.trim().slice(0, 24) : '';
    if (!emoji && !label) return;
    const now = performance.now();
    const last = this.lastReactionByConn.get(sender);
    if (last !== undefined && now - last < 600) return;
    this.lastReactionByConn.set(sender, now);

    for (const conn of room) {
      if (conn.branchId === sender.branchId) {
        this.sendJson(conn, {
          type: 'table_reaction',
          branchId: sender.branchId,
          seatId: sender.seatId,
          playerName: sender.playerName,
          emoji: emoji || '✨',
          label: label || '',
          ts: Date.now()
        });
      }
    }
  }

  setTurnSpotlight(sender: RoomConnection, msg: Record<string, unknown>, isHostOrGm: boolean): void {
    if (!isHostOrGm) return;
    const room = this.rooms.get(sender.campaignId);
    if (!room?.has(sender)) return;
    const key = this.scopeKey(sender.campaignId, sender.branchId);
    const targetSeatId = typeof msg.targetSeatId === 'string' ? msg.targetSeatId.trim().slice(0, 96) : '';
    if (!targetSeatId) {
      this.spotlights.delete(key);
      for (const conn of room) {
        if (conn.branchId === sender.branchId) {
          this.sendJson(conn, { type: 'turn_spotlight', branchId: sender.branchId, spotlight: null });
        }
      }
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
    for (const conn of room) {
      if (conn.branchId === sender.branchId) {
        this.sendJson(conn, { type: 'turn_spotlight', branchId: sender.branchId, spotlight });
      }
    }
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
    for (const conn of room) {
      if (conn.branchId === sender.branchId) {
        this.sendJson(conn, { type: 'poll_updated', branchId: sender.branchId, poll });
      }
    }
  }

  votePoll(sender: RoomConnection, msg: Record<string, unknown>): void {
    const room = this.rooms.get(sender.campaignId);
    if (!room?.has(sender)) return;
    const key = this.scopeKey(sender.campaignId, sender.branchId);
    const poll = this.polls.get(key);
    if (!poll) return;
    const optionId = typeof msg.optionId === 'string' ? msg.optionId : '';
    if (!poll.options.some((o) => o.id === optionId)) return;
    poll.votes[sender.seatId] = { optionId, playerName: sender.playerName };
    for (const conn of room) {
      if (conn.branchId === sender.branchId) {
        this.sendJson(conn, { type: 'poll_updated', branchId: sender.branchId, poll });
      }
    }
  }

  closePoll(sender: RoomConnection): void {
    const room = this.rooms.get(sender.campaignId);
    if (!room?.has(sender)) return;
    const key = this.scopeKey(sender.campaignId, sender.branchId);
    const poll = this.polls.get(key);
    if (!poll) return;
    if (sender.audience !== 'gm' && sender.seatId !== poll.createdBySeatId && sender.playerName !== '房主') {
      return;
    }
    this.polls.delete(key);
    for (const conn of room) {
      if (conn.branchId === sender.branchId) {
        this.sendJson(conn, { type: 'poll_updated', branchId: sender.branchId, poll: null });
      }
    }
  }

  offerAssist(sender: RoomConnection, msg: Record<string, unknown>): void {
    const room = this.rooms.get(sender.campaignId);
    if (!room?.has(sender)) return;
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
    for (const conn of room) {
      if (conn.branchId === sender.branchId) {
        this.sendJson(conn, { type: 'assists_updated', branchId: sender.branchId, assists: next });
      }
    }
  }

  consumeAssist(sender: RoomConnection, msg: Record<string, unknown>): void {
    const room = this.rooms.get(sender.campaignId);
    if (!room?.has(sender)) return;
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
    for (const conn of room) {
      if (conn.branchId === sender.branchId) {
        this.sendJson(conn, { type: 'assists_updated', branchId: sender.branchId, assists: next });
      }
    }
  }

  ping(sender: RoomConnection, msg: Record<string, unknown>): void {
    const { x, y, branchId } = msg;
    if (branchId !== sender.branchId || typeof x !== 'number' || typeof y !== 'number' ||
        !Number.isFinite(x) || !Number.isFinite(y) || x < 0 || y < 0 || x > 16384 || y > 16384) return;
    const room = this.rooms.get(sender.campaignId);
    if (!room?.has(sender)) return;
    const now = performance.now();
    if (sender.lastPing !== undefined && now - sender.lastPing < 350) return;
    sender.lastPing = now;
    const color = typeof msg.color === 'string' && /^#[a-f0-9]{6}$/i.test(msg.color) ? msg.color : '#f6bd55';
    for (const conn of room) {
      if (conn.branchId === branchId) {
        this.sendJson(conn, { type: 'map_ping', branchId, x, y, color, playerName: sender.playerName });
      }
    }
  }

  broadcastPresence(campaignId: string): void {
    const set = this.rooms.get(campaignId);
    if (!set) return;
    const members = this.getOnlineMembers(campaignId);
    for (const conn of set) {
      this.sendJson(conn, { type: 'presence', members });
    }
  }

  broadcastHeadUpdated(campaignId: string, branchId: string, headRevisionId: string): void {
    const set = this.rooms.get(campaignId);
    if (!set) return;
    for (const conn of set) {
      if (conn.pinned && conn.branchId !== branchId) continue;
      conn.branchId = branchId;
      this.sendJson(conn, {
        type: 'head_updated',
        branchId,
        headRevisionId
      });
    }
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
    const set = this.rooms.get(campaignId);
    if (!set) return;
    for (const conn of set) {
      if (conn.branchId !== payload.branchId) continue;
      const { visible } = filterEventsByAudience(payload.events, conn.audience, conn.seatId);
      const mapOnly = payload.events.length > 0 && payload.events.every(e => isMapEvent(e.eventType));
      if (!mapOnly && visible.length === 0 && conn.audience !== 'gm') {
        // Skip broadcasting gm_only or another player's seat_scoped events
        continue;
      }
      const projectedState = projectWorldStateForAudience(payload.state, conn.audience, conn.seatId);
      this.sendJson(conn, {
        type: 'turn_adjudicated',
        branchId: payload.branchId,
        mapOnly,
        revision: payload.revision,
        events: visible,
        state: projectedState
      });
    }
  }

  broadcastNarrationDelta(
    campaignId: string,
    branchId: string,
    revisionId: string,
    delta: string,
    targetSeatId?: string | null
  ): void {
    const set = this.rooms.get(campaignId);
    if (!set) return;
    for (const conn of set) {
      if (conn.branchId !== branchId) continue;
      if (targetSeatId && conn.audience !== 'gm' && conn.seatId !== targetSeatId) {
        continue;
      }
      this.sendJson(conn, {
        type: 'narration_delta',
        branchId,
        revisionId,
        delta
      });
    }
  }

  broadcastRefresh(campaignId: string, branchId: string, targetSeatId?: string | null): void {
    const set = this.rooms.get(campaignId);
    if (!set) return;
    for (const conn of set) {
      if (targetSeatId && conn.audience !== 'gm' && conn.seatId !== targetSeatId) {
        continue;
      }
      if (conn.pinned && conn.branchId !== branchId) continue;
      conn.branchId = branchId;
      this.sendJson(conn, {
        type: 'state_sync',
        branchId
      });
    }
  }
}
