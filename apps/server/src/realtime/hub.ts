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

export class RealtimeHub {
  private readonly rooms = new Map<string, Set<RoomConnection>>();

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
