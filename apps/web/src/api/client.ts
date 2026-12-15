import type { LlmSettings, SeatSession, SseHandlers, WsConnectionStatus, WsSyncStatus } from '../types/api';
import { safeLocalGet, safeLocalRemove, safeLocalSet, safeSessionGet, safeSessionRemove, safeSessionSet } from '../utils/safeStorage';

declare global {
  interface Window {
    __TAURI__?: {
      core?: {
        invoke: <T = unknown>(cmd: string, args?: Record<string, unknown>) => Promise<T>;
      };
    };
    __TAURI_INTERNALS__?: {
      invoke: <T = unknown>(cmd: string, args?: Record<string, unknown>) => Promise<T>;
    };
  }
}

const SEAT_SESSION_KEY = 'tavern_chronicle_seat_session_v1';
const LAST_SEAT_SESSION_KEY = 'tavern_chronicle_last_seat_v1';
let cachedBaseUrl: string | null = null;

function getTauriInvoke() {
  return window.__TAURI__?.core?.invoke ?? window.__TAURI_INTERNALS__?.invoke ?? null;
}

export function generateClientId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(6);
    crypto.getRandomValues(bytes);
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    return `${prefix}_${hex}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

/** Generates a standard RFC4122-v4 UUID for write action idempotency (`action_id`). */
export function generateActionId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const b = new Uint8Array(16);
    crypto.getRandomValues(b);
    b[6] = (b[6] & 0x0f) | 0x40;
    b[8] = (b[8] & 0x3f) | 0x80;
    const hex = Array.from(b, (v) => v.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }
  return generateClientId('act');
}

export async function copyTextSafe(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to execCommand fallback for plain-HTTP LAN URLs
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export async function downloadFromApi(path: string, fallbackFilename: string): Promise<void> {
  const base = await getApiBaseUrl();
  const res = await fetch(`${base}${path}`, {
    method: 'GET',
    headers: buildAuthHeaders(false)
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || `下载失败 (${res.status})`);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fallbackFilename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function isTauriDesktop(): boolean {
  return getTauriInvoke() !== null;
}

export function getStoredSeatSession(): SeatSession | null {
  try {
    const raw = safeSessionGet(SEAT_SESSION_KEY);
    return raw ? (JSON.parse(raw) as SeatSession) : null;
  } catch {
    return null;
  }
}

export function getRecoverableSeatSession(): SeatSession | null {
  try {
    const raw = safeLocalGet(LAST_SEAT_SESSION_KEY);
    return raw ? (JSON.parse(raw) as SeatSession) : null;
  } catch {
    return null;
  }
}

export function storeSeatSession(session: SeatSession | null): void {
  if (session) {
    const encoded = JSON.stringify(session);
    safeSessionSet(SEAT_SESSION_KEY, encoded);
    safeLocalSet(LAST_SEAT_SESSION_KEY, encoded);
  } else {
    safeSessionRemove(SEAT_SESSION_KEY);
    safeLocalRemove(LAST_SEAT_SESSION_KEY);
  }
}

export async function getApiBaseUrl(): Promise<string> {
  if (cachedBaseUrl !== null) return cachedBaseUrl;
  const invoke = getTauriInvoke();
  if (invoke) {
    const serverUrl = await invoke<string>('get_server_url');
    if (serverUrl && serverUrl.startsWith('http')) {
      cachedBaseUrl = serverUrl.replace(/\/+$/, '');
      return cachedBaseUrl;
    }
    throw new Error('桌面端本地服务返回了无效地址');
  }
  cachedBaseUrl = '';
  return cachedBaseUrl;
}

export async function setDesktopLanMode(enabled: boolean): Promise<string> {
  const invoke = getTauriInvoke();
  if (!invoke) {
    throw new Error('仅独立桌面客户端支持一键切换局域网监听');
  }
  cachedBaseUrl = null;
  try {
    const url = await invoke<string>('set_lan_mode', { enabled });
    cachedBaseUrl = url.replace(/\/+$/, '');
    return cachedBaseUrl;
  } catch (err) {
    cachedBaseUrl = null;
    throw err;
  }
}

export function buildAuthHeaders(hasJsonBody: boolean): Record<string, string> {
  const headers: Record<string, string> = {};
  if (hasJsonBody) {
    headers['Content-Type'] = 'application/json';
  }
  const seat = getStoredSeatSession();
  if (seat?.token) {
    headers['x-seat-token'] = seat.token;
  }
  return headers;
}

export async function apiJson<T>(path: string, init?: RequestInit): Promise<T> {
  const base = await getApiBaseUrl();
  const res = await fetch(`${base}${path}`, {
    ...init,
    headers: {
      ...buildAuthHeaders(init?.body !== undefined),
      ...(init?.headers ?? {})
    }
  });
  const text = await res.text();
  let json: unknown = {};
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    throw new Error(text || `HTTP ${res.status}`);
  }
  if (!res.ok) {
    const msg = (json as { error?: string })?.error || `请求失败 (${res.status})`;
    throw new Error(msg);
  }
  return json as T;
}

export async function streamPostSse(
  path: string,
  body: unknown,
  handlers: SseHandlers,
  options?: { signal?: AbortSignal; idleTimeoutMs?: number }
): Promise<void> {
  const base = await getApiBaseUrl();
  const callerSignal = options?.signal;
  const internalAbort = new AbortController();
  const onCallerAbort = () => internalAbort.abort();
  if (callerSignal?.aborted) {
    internalAbort.abort();
  } else if (callerSignal) {
    callerSignal.addEventListener('abort', onCallerAbort, { once: true });
  }

  let idleTimedOut = false;
  let idleTimer: number | null = null;
  const idleMs = Math.max(5000, options?.idleTimeoutMs ?? 90_000);
  const resetIdleTimer = () => {
    if (idleTimer !== null) clearTimeout(idleTimer);
    idleTimer = window.setTimeout(() => {
      idleTimedOut = true;
      internalAbort.abort();
    }, idleMs);
  };
  const clearIdleTimer = () => {
    if (idleTimer !== null) {
      clearTimeout(idleTimer);
      idleTimer = null;
    }
  };

  try {
    resetIdleTimer();
    const res = await fetch(`${base}${path}`, {
      method: 'POST',
      headers: buildAuthHeaders(true),
      body: JSON.stringify(body),
      signal: internalAbort.signal
    });

    if (!res.ok || !res.body) {
      clearIdleTimer();
      const errText = await res.text().catch(() => '');
      let parsedMsg = errText;
      if (res.headers.get('content-type')?.includes('application/json') && errText) {
        try {
          parsedMsg = String((JSON.parse(errText) as { error?: string }).error || errText);
        } catch {
          parsedMsg = errText;
        }
      }
      throw new Error(parsedMsg || `连接失败 (${res.status})`);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder('utf8');
    let buffer = '';
    let sawDone = false;
    let sawError = false;

    const dispatchBlock = (block: string) => {
      let eventName = 'message';
      let dataLine = '';
      for (const line of block.split(/\r?\n/)) {
        if (line.startsWith('event:')) eventName = line.slice(6).trim();
        else if (line.startsWith('data:')) dataLine += line.slice(5).trim();
      }
      if (!dataLine) return;
      let data: Record<string, unknown>;
      try {
        data = JSON.parse(dataLine) as Record<string, unknown>;
      } catch {
        return;
      }
      if (eventName === 'stage') {
        const stage =
          data.stage === 'judging' || data.stage === 'narrating' || data.stage === 'idle'
            ? data.stage
            : 'narrating';
        handlers.onStage?.({
          stage,
          label: String(data.label ?? ''),
          ...(data.resetStream ? { resetStream: true } : {})
        });
      } else if (eventName === 'adjudicated') {
        handlers.onAdjudicated?.(data as Parameters<NonNullable<SseHandlers['onAdjudicated']>>[0]);
      } else if (eventName === 'narration_delta') {
        handlers.onDelta?.(String(data.delta ?? ''));
      } else if (eventName === 'done') {
        sawDone = true;
        handlers.onDone?.(data);
      } else if (eventName === 'error') {
        sawError = true;
        handlers.onError?.(String(data.error ?? '发生未知错误'));
      }
    };

    try {
      while (true) {
        resetIdleTimer();
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split(/\r?\n\r?\n/);
        buffer = parts.pop() ?? '';
        for (const part of parts) {
          if (part.trim()) dispatchBlock(part);
        }
      }
    } catch (err) {
      if (idleTimedOut) {
        try {
          await reader.cancel();
        } catch {
          // ignore
        }
        const timeoutErr = '响应超时：模型长时间未继续输出，已自动解除锁定，可点击「安全重试」继续。';
        handlers.onError?.(timeoutErr);
        throw new Error(timeoutErr);
      }
      if (callerSignal?.aborted || (err instanceof DOMException && err.name === 'AbortError')) {
        return;
      }
      throw err;
    } finally {
      clearIdleTimer();
    }
    if (callerSignal?.aborted) {
      return;
    }
    if (buffer.trim()) {
      dispatchBlock(buffer);
    }
    if (!sawDone && !sawError) {
      const errMsg = '流式连接在完成前意外中断（空流或中途断流）';
      handlers.onError?.(errMsg);
      throw new Error(errMsg);
    }
  } finally {
    clearIdleTimer();
    if (callerSignal) {
      callerSignal.removeEventListener('abort', onCallerAbort);
    }
  }
}

export async function connectCampaignWebSocket(
  campaignId: string,
  audience: 'gm' | 'player',
  onMessage: (msg: Record<string, unknown>) => void,
  hooks?: {
    onResyncRequired?: (reason: string) => void;
    onAuthRevoked?: () => void;
    onStatusChange?: (status: WsConnectionStatus, latencyMs?: number | null) => void;
    onSyncStatusChange?: (sync: WsSyncStatus) => void;
  }
): Promise<{ close: () => void; send: (msg: object) => boolean; reconnectNow: () => void }> {
  const base = await getApiBaseUrl();
  const origin = base || window.location.origin;
  const wsOrigin = origin.replace(/^http/i, 'ws');
  const seat = getStoredSeatSession();

  let closed = false;
  let openedOnce = false;
  let retryAttempt = 0;
  let lastSeenSeq: number | null = null;
  let roomEpoch: string | null = null;
  let ws: WebSocket | null = null;
  let timer: number | null = null;
  let pingTimer: number | null = null;
  let pongTimeoutTimer: number | null = null;
  let syncedFadeTimer: number | null = null;

  const clearHeartbeatTimers = () => {
    if (pingTimer !== null) {
      clearInterval(pingTimer);
      pingTimer = null;
    }
    if (pongTimeoutTimer !== null) {
      clearTimeout(pongTimeoutTimer);
      pongTimeoutTimer = null;
    }
  };

  const clearPongDeadline = () => {
    if (pongTimeoutTimer !== null) {
      clearTimeout(pongTimeoutTimer);
      pongTimeoutTimer = null;
    }
  };

  const markSyncedBriefly = () => {
    hooks?.onSyncStatusChange?.('synced');
    if (syncedFadeTimer !== null) clearTimeout(syncedFadeTimer);
    syncedFadeTimer = window.setTimeout(() => {
      syncedFadeTimer = null;
      if (!closed) hooks?.onSyncStatusChange?.('idle');
    }, 2200);
  };

  const sendPing = (timeoutMs = 8000) => {
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    try {
      ws.send(JSON.stringify({ type: 'ping', ts: Date.now() }));
      clearPongDeadline();
      pongTimeoutTimer = window.setTimeout(() => {
        pongTimeoutTimer = null;
        if (!closed && ws && ws.readyState === WebSocket.OPEN) {
          // Silent half-open socket detected (e.g., mobile sleep or NAT/Quick Tunnel drop)
          try {
            ws.close(4008, 'Client heartbeat timeout');
          } catch {
            // ignore close error
          }
        }
      }, timeoutMs);
    } catch {
      scheduleReconnect(false);
    }
  };

  const buildWsUrl = (isReconnect: boolean): string => {
    const qs = new URLSearchParams({ audience });
    if (seat?.token) qs.set('token', seat.token);
    if (isReconnect && lastSeenSeq !== null) {
      qs.set('last_seen_seq', String(lastSeenSeq));
      if (roomEpoch) qs.set('room_epoch', roomEpoch);
    }
    return `${wsOrigin}/api/campaigns/${campaignId}/ws?${qs.toString()}`;
  };

  const scheduleReconnect = (immediate = false) => {
    if (closed) return;
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    const baseDelay = Math.min(15_000, 900 * Math.pow(1.7, retryAttempt));
    const jitter = Math.floor(Math.random() * 450);
    const backoff = immediate ? 120 : Math.min(15_000, Math.round(baseDelay + jitter));
    retryAttempt = Math.min(7, retryAttempt + 1);
    hooks?.onStatusChange?.('reconnecting', null);
    hooks?.onSyncStatusChange?.('reconnecting');
    timer = window.setTimeout(() => {
      timer = null;
      open();
    }, backoff);
  };

  const open = () => {
    if (closed) return;
    if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    const isReconnect = openedOnce;
    hooks?.onStatusChange?.(isReconnect ? 'reconnecting' : 'connecting', null);
    if (isReconnect) {
      hooks?.onSyncStatusChange?.('reconnecting');
    }

    const sock = new WebSocket(buildWsUrl(isReconnect));
    ws = sock;

    sock.onopen = () => {
      if (closed || ws !== sock) return;
      retryAttempt = 0;
      hooks?.onStatusChange?.('connected');
      if (isReconnect) {
        hooks?.onSyncStatusChange?.('syncing');
        if (lastSeenSeq === null) {
          hooks?.onResyncRequired?.('no_seq');
        }
      }
      openedOnce = true;
      clearHeartbeatTimers();
      sendPing(8000);
      pingTimer = window.setInterval(() => sendPing(8000), 15_000);
    };

    sock.onmessage = (ev) => {
      if (closed || ws !== sock) return;
      clearPongDeadline();
      try {
        const parsed = JSON.parse(String(ev.data)) as Record<string, unknown>;
        if (parsed.type === 'ping') {
          if (sock.readyState === WebSocket.OPEN) {
            sock.send(JSON.stringify({ type: 'pong', ...(typeof parsed.ts === 'number' ? { ts: parsed.ts } : {}) }));
          }
          return;
        }
        if (parsed.type === 'pong') {
          if (typeof parsed.ts === 'number') {
            const rtt = Math.max(1, Math.min(9999, Date.now() - parsed.ts));
            hooks?.onStatusChange?.('connected', rtt);
          }
          return;
        }
        if (typeof parsed.room_epoch === 'string' && parsed.room_epoch) {
          roomEpoch = parsed.room_epoch;
        }
        if (parsed.type === 'sync_hello') {
          if (lastSeenSeq === null && typeof parsed.room_seq === 'number') {
            lastSeenSeq = parsed.room_seq;
          }
          return;
        }
        if (parsed.type === 'sync_caught_up') {
          if (typeof parsed.room_seq === 'number') {
            lastSeenSeq = Math.max(lastSeenSeq ?? 0, parsed.room_seq);
          }
          markSyncedBriefly();
          return;
        }
        if (parsed.type === 'sync_resync_required') {
          if (typeof parsed.room_seq === 'number') {
            lastSeenSeq = parsed.room_seq;
          }
          hooks?.onSyncStatusChange?.('syncing');
          hooks?.onResyncRequired?.(String(parsed.reason ?? 'resync'));
          markSyncedBriefly();
          return;
        }
        if (typeof parsed.room_seq === 'number') {
          if (lastSeenSeq !== null && parsed.room_seq <= lastSeenSeq && parsed.replay === true) {
            return;
          }
          lastSeenSeq = Math.max(lastSeenSeq ?? 0, parsed.room_seq);
        }
        onMessage(parsed);
      } catch {
        // ignore invalid frames
      }
    };

    sock.onclose = (ev) => {
      if (ws !== sock) return;
      ws = null;
      clearHeartbeatTimers();
      if (ev.code === 4001 || ev.code === 4003) {
        closed = true;
        hooks?.onStatusChange?.('disconnected', null);
        hooks?.onSyncStatusChange?.('idle');
        hooks?.onAuthRevoked?.();
        return;
      }
      if (!closed) {
        scheduleReconnect(false);
      }
    };
  };

  const reconnectNow = () => {
    if (closed) return;
    retryAttempt = 0;
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    if (ws) {
      const old = ws;
      ws = null;
      clearHeartbeatTimers();
      try {
        old.close(4009, 'Manual reconnect');
      } catch {
        // ignore
      }
    }
    open();
  };

  let hiddenSince: number | null = null;
  const handleNetworkOffline = () => {
    if (closed) return;
    hooks?.onStatusChange?.('reconnecting', null);
    hooks?.onSyncStatusChange?.('reconnecting');
  };
  const handleNetworkResume = (forceSync = false) => {
    if (closed) return;
    if (!ws || ws.readyState === WebSocket.CLOSED || ws.readyState === WebSocket.CLOSING) {
      retryAttempt = 0;
      scheduleReconnect(true);
    } else if (ws.readyState === WebSocket.OPEN) {
      // Aggressive 3s liveness check after returning from sleep / background
      sendPing(3000);
      if (forceSync) {
        hooks?.onSyncStatusChange?.('syncing');
        hooks?.onResyncRequired?.('visibility_resume');
        markSyncedBriefly();
      }
    }
  };
  const handleVisibility = () => {
    if (document.visibilityState === 'hidden') {
      hiddenSince = Date.now();
    } else if (document.visibilityState === 'visible') {
      const hiddenMs = hiddenSince !== null ? Date.now() - hiddenSince : 0;
      hiddenSince = null;
      handleNetworkResume(hiddenMs >= 5000);
    }
  };
  const onOnline = () => handleNetworkResume(true);
  window.addEventListener('offline', handleNetworkOffline);
  window.addEventListener('online', onOnline);
  document.addEventListener('visibilitychange', handleVisibility);

  open();

  const close = () => {
    closed = true;
    window.removeEventListener('offline', handleNetworkOffline);
    window.removeEventListener('online', onOnline);
    document.removeEventListener('visibilitychange', handleVisibility);
    if (timer !== null) clearTimeout(timer);
    if (syncedFadeTimer !== null) clearTimeout(syncedFadeTimer);
    clearHeartbeatTimers();
    if (ws) {
      const old = ws;
      ws = null;
      try {
        old.close();
      } catch {
        // ignore
      }
    }
    hooks?.onStatusChange?.('disconnected', null);
    hooks?.onSyncStatusChange?.('idle');
  };
  return {
    close,
    reconnectNow,
    send(msg) {
      if (!ws || ws.readyState !== WebSocket.OPEN) return false;
      ws.send(JSON.stringify(msg));
      return true;
    }
  };
}

export function fetchSettings(): Promise<{ settings: LlmSettings }> {
  return apiJson('/api/settings');
}
