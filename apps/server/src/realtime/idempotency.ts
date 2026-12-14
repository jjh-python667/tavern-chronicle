interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

/**
 * Per-room bounded TTL idempotency cache with single-flight in-flight coalescing.
 * Prevents duplicate settlement on flaky network retries and rapid double-clicks.
 */
export class RoomIdempotencyCache<T = unknown> {
  private readonly rooms = new Map<string, Map<string, CacheEntry<T>>>();
  private readonly inFlight = new Map<string, Promise<T>>();
  private readonly ttlMs: number;
  private readonly maxPerRoom: number;

  constructor(options?: { ttlMs?: number; maxPerRoom?: number }) {
    this.ttlMs = options?.ttlMs ?? 5 * 60_000;
    this.maxPerRoom = options?.maxPerRoom ?? 500;
  }

  private getRoomMap(roomId: string): Map<string, CacheEntry<T>> {
    let map = this.rooms.get(roomId);
    if (!map) {
      map = new Map();
      this.rooms.set(roomId, map);
    }
    return map;
  }

  private prune(map: Map<string, CacheEntry<T>>, now: number): void {
    for (const [k, entry] of map) {
      if (entry.expiresAt <= now) {
        map.delete(k);
      }
    }
    while (map.size > this.maxPerRoom) {
      const oldestKey = map.keys().next().value;
      if (oldestKey === undefined) break;
      map.delete(oldestKey);
    }
  }

  get(roomId: string, key: string): { hit: true; value: T } | { hit: false } {
    const map = this.rooms.get(roomId);
    if (!map) return { hit: false };
    const entry = map.get(key);
    if (!entry) return { hit: false };
    if (entry.expiresAt <= Date.now()) {
      map.delete(key);
      return { hit: false };
    }
    return { hit: true, value: entry.value };
  }

  set(roomId: string, key: string, value: T): void {
    const now = Date.now();
    const map = this.getRoomMap(roomId);
    map.delete(key);
    map.set(key, { value, expiresAt: now + this.ttlMs });
    this.prune(map, now);
  }

  async runOnce(
    roomId: string,
    key: string,
    fn: () => Promise<T>
  ): Promise<{ value: T; replayed: boolean }> {
    const existing = this.get(roomId, key);
    if (existing.hit) {
      return { value: existing.value, replayed: true };
    }
    const flightKey = `${roomId}::${key}`;
    const pending = this.inFlight.get(flightKey);
    if (pending) {
      const value = await pending;
      return { value, replayed: true };
    }
    const work = fn().then(
      (result) => {
        this.set(roomId, key, result);
        this.inFlight.delete(flightKey);
        return result;
      },
      (err) => {
        this.inFlight.delete(flightKey);
        throw err;
      }
    );
    this.inFlight.set(flightKey, work);
    const value = await work;
    return { value, replayed: false };
  }

  clearRoom(roomId: string): void {
    this.rooms.delete(roomId);
  }
}

export function extractActionId(
  body: unknown,
  headerValue?: string | string[]
): string | null {
  const fromHeader =
    typeof headerValue === 'string'
      ? headerValue.trim()
      : Array.isArray(headerValue)
        ? (headerValue[0] ?? '').trim()
        : '';
  if (fromHeader && fromHeader.length <= 128) {
    return fromHeader;
  }
  if (body && typeof body === 'object') {
    const rec = body as Record<string, unknown>;
    const raw =
      typeof rec.action_id === 'string'
        ? rec.action_id
        : typeof rec.actionId === 'string'
          ? rec.actionId
          : '';
    const trimmed = raw.trim();
    if (trimmed && trimmed.length <= 128) {
      return trimmed;
    }
  }
  return null;
}
