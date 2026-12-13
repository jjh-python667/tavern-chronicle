import { filterEventsByAudience, projectWorldStateForAudience } from '@tavern/core';
import type { GameEvent, Revision, WorldState } from '@tavern/core';
import type { WebSocket } from 'ws';

export interface RoomConnection {
  socket: WebSocket;
  campaignId: string;
  branchId: string;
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
        if (current.size === 0) {
          this.rooms.delete(conn.campaignId);
        } else {
          this.broadcastPresence(conn.campaignId);
        }
      }
    };
  }

  getOnlineMembers(campaignId: string): Array<{ seatId: string; playerName: string; audience: 'gm' | 'player' }> {
    const set = this.rooms.get(campaignId);
    if (!set) return [];
    const seen = new Map<string, { seatId: string; playerName: string; audience: 'gm' | 'player' }>();
    for (const c of set) {
      seen.set(`${c.seatId}:${c.playerName}`, {
        seatId: c.seatId,
        playerName: c.playerName,
        audience: c.audience
      });
    }
    return Array.from(seen.values());
  }

  private sendJson(conn: RoomConnection, msg: unknown): void {
    if (conn.socket.readyState === conn.socket.OPEN) {
      conn.socket.send(JSON.stringify(msg));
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
    payload: { revision: Revision; events: GameEvent[]; state: WorldState }
  ): void {
    const set = this.rooms.get(campaignId);
    if (!set) return;
    for (const conn of set) {
      const { visible } = filterEventsByAudience(payload.events, conn.audience, conn.seatId);
      if (visible.length === 0 && conn.audience !== 'gm') {
        // Skip broadcasting gm_only or another player's seat_scoped events
        continue;
      }
      const projectedState = projectWorldStateForAudience(payload.state, conn.audience, conn.seatId);
      this.sendJson(conn, {
        type: 'turn_adjudicated',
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
      conn.branchId = branchId;
      this.sendJson(conn, {
        type: 'state_sync',
        branchId
      });
    }
  }
}
