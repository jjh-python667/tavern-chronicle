import type { LlmSettings, SeatSession, SseHandlers, WsConnectionStatus } from '../types/api';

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
    const raw = sessionStorage.getItem(SEAT_SESSION_KEY);
    return raw ? (JSON.parse(raw) as SeatSession) : null;
  } catch {
    return null;
  }
}

export function getRecoverableSeatSession(): SeatSession | null {
  try {
    const raw = localStorage.getItem(LAST_SEAT_SESSION_KEY);
    return raw ? (JSON.parse(raw) as SeatSession) : null;
  } catch {
    return null;
  }
}

export function storeSeatSession(session: SeatSession | null): void {
  try {
    if (session) {
      const encoded = JSON.stringify(session);
      sessionStorage.setItem(SEAT_SESSION_KEY, encoded);
      localStorage.setItem(LAST_SEAT_SESSION_KEY, encoded);
    } else {
      sessionStorage.removeItem(SEAT_SESSION_KEY);
      localStorage.removeItem(LAST_SEAT_SESSION_KEY);
    }
  } catch {
    // ignore storage failures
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
  options?: { signal?: AbortSignal }
): Promise<void> {
  const base = await getApiBaseUrl();
  const signal = options?.signal;
  const res = await fetch(`${base}${path}`, {
    method: 'POST',
    headers: buildAuthHeaders(true),
    body: JSON.stringify(body),
    signal
  });

  if (!res.ok || !res.body) {
    const errText = await res.text();
    const message = res.headers.get("content-type")?.includes("application/json") ? JSON.parse(errText).error : errText;
    throw new Error(message || `SSE 连接失败 (${res.status})`);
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
    const data = JSON.parse(dataLine) as Record<string, unknown>;
    if (eventName === 'adjudicated') {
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
    if (signal?.aborted || (err instanceof DOMException && err.name === 'AbortError')) {
      return;
    }
    throw err;
  }
  if (signal?.aborted) {
    return;
  }
  if (buffer.trim()) {
    dispatchBlock(buffer);
  }
  if (!sawDone && !sawError) {
    const errMsg = '流式连接在完成前意外中断';
    handlers.onError?.(errMsg);
    throw new Error(errMsg);
  }
}

export async function connectCampaignWebSocket(
  campaignId: string,
  audience: 'gm' | 'player',
  onMessage: (msg: Record<string, unknown>) => void,
  hooks?: {
    onReconnect?: () => void;
    onAuthRevoked?: () => void;
    onStatusChange?: (status: WsConnectionStatus, latencyMs?: number | null) => void;
  }
): Promise<{ close: () => void; send: (msg: object) => boolean }> {
  const base = await getApiBaseUrl();
  const origin = base || window.location.origin;
  const wsOrigin = origin.replace(/^http/i, 'ws');
  const qs = new URLSearchParams({ audience });
  const seat = getStoredSeatSession();
  if (seat?.token) {
    qs.set('token', seat.token);
  }

  let closed = false;
  let openedOnce = false;
  let retryAttempt = 0;
  let ws: WebSocket | null = null;
  let timer: number | null = null;
  let pingTimer: number | null = null;

  const sendPing = () => {
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'ping', ts: Date.now() }));
    }
  };

  const scheduleReconnect = (immediate = false) => {
    if (closed) return;
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    const backoff = immediate ? 150 : Math.min(6000, 1200 * Math.pow(1.6, retryAttempt));
    retryAttempt = Math.min(6, retryAttempt + 1);
    hooks?.onStatusChange?.('reconnecting', null);
    timer = window.setTimeout(open, backoff);
  };

  const open = () => {
    if (closed) return;
    if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    hooks?.onStatusChange?.(openedOnce ? 'reconnecting' : 'connecting', null);
    ws = new WebSocket(`${wsOrigin}/api/campaigns/${campaignId}/ws?${qs.toString()}`);
    ws.onopen = () => {
      retryAttempt = 0;
      hooks?.onStatusChange?.('connected');
      if (openedOnce) {
        hooks?.onReconnect?.();
      }
      openedOnce = true;
      sendPing();
      pingTimer = window.setInterval(sendPing, 15000);
    };
    ws.onmessage = (ev) => {
      try {
        const parsed = JSON.parse(String(ev.data)) as Record<string, unknown>;
        if (parsed.type === 'pong') {
          if (typeof parsed.ts === 'number') {
            const rtt = Math.max(1, Math.min(9999, Date.now() - parsed.ts));
            hooks?.onStatusChange?.('connected', rtt);
          }
          return;
        }
        onMessage(parsed);
      } catch {
        // ignore invalid frames
      }
    };
    ws.onclose = (ev) => {
      if (pingTimer !== null) {
        clearInterval(pingTimer);
        pingTimer = null;
      }
      if (ev.code === 4001 || ev.code === 4003) {
        closed = true;
        hooks?.onStatusChange?.('disconnected', null);
        hooks?.onAuthRevoked?.();
        return;
      }
      if (!closed) {
        scheduleReconnect(false);
      }
    };
  };

  const handleNetworkResume = () => {
    if (closed) return;
    if (!ws || ws.readyState === WebSocket.CLOSED) {
      scheduleReconnect(true);
    } else if (ws.readyState === WebSocket.OPEN) {
      sendPing();
    }
  };
  const handleVisibility = () => {
    if (document.visibilityState === 'visible') {
      handleNetworkResume();
    }
  };
  window.addEventListener('online', handleNetworkResume);
  document.addEventListener('visibilitychange', handleVisibility);

  open();

  const close = () => {
    closed = true;
    window.removeEventListener('online', handleNetworkResume);
    document.removeEventListener('visibilitychange', handleVisibility);
    if (timer !== null) clearTimeout(timer);
    if (pingTimer !== null) clearInterval(pingTimer);
    if (ws) ws.close();
    hooks?.onStatusChange?.('disconnected', null);
  };
  return {
    close,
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
