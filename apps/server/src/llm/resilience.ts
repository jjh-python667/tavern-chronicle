export interface RetryFetchOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  maxRetryAfterMs?: number;
  provider?: string;
  operation?: string;
}

export interface LlmTransportMetrics {
  requests: number;
  retries: number;
  recoveredAfterRetry: number;
  terminalFailures: number;
  avgLatencyMs: number;
  lastErrorStatus: number | null;
}

const RETRYABLE_STATUSES = new Set([408, 429, 500, 502, 503, 504]);

const metricsState = {
  requests: 0,
  retries: 0,
  recoveredAfterRetry: 0,
  terminalFailures: 0,
  totalLatencyMs: 0,
  completedRequests: 0,
  lastErrorStatus: null as number | null
};

export function getLlmTransportMetrics(): LlmTransportMetrics {
  return {
    requests: metricsState.requests,
    retries: metricsState.retries,
    recoveredAfterRetry: metricsState.recoveredAfterRetry,
    terminalFailures: metricsState.terminalFailures,
    avgLatencyMs:
      metricsState.completedRequests > 0
        ? Math.round(metricsState.totalLatencyMs / metricsState.completedRequests)
        : 0,
    lastErrorStatus: metricsState.lastErrorStatus
  };
}

export function resetLlmTransportMetrics(): void {
  metricsState.requests = 0;
  metricsState.retries = 0;
  metricsState.recoveredAfterRetry = 0;
  metricsState.terminalFailures = 0;
  metricsState.totalLatencyMs = 0;
  metricsState.completedRequests = 0;
  metricsState.lastErrorStatus = null;
}

function parseRetryAfterMs(header: string | null, capMs: number): number | null {
  if (!header) return null;
  const seconds = Number(header.trim());
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(capMs, Math.round(seconds * 1000));
  }
  const dateMs = Date.parse(header);
  if (Number.isFinite(dateMs)) {
    const delta = dateMs - Date.now();
    if (delta > 0) return Math.min(capMs, delta);
  }
  return null;
}

function abortableSleep(ms: number, signal?: AbortSignal | null): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  if (signal?.aborted) {
    return Promise.reject(signal.reason ?? new Error('Aborted'));
  }
  return new Promise((resolve, reject) => {
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal?.reason ?? new Error('Aborted'));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    timer.unref?.();
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

function isAbortError(err: unknown, signal?: AbortSignal | null): boolean {
  if (signal?.aborted) return true;
  if (err instanceof Error && (err.name === 'AbortError' || err.name === 'TimeoutError')) return true;
  return false;
}

/**
 * Resilient upstream LLM fetch with bounded exponential backoff on transient HTTP 408/429/5xx
 * and temporary network resets. Never retries client 4xx (400/401/403/404) or user aborts.
 */
export async function fetchWithRetry(
  url: string,
  init: RequestInit,
  options: RetryFetchOptions = {}
): Promise<Response> {
  const maxRetries = Math.max(0, options.maxRetries ?? 2);
  const baseDelayMs = Math.max(20, options.baseDelayMs ?? 300);
  const maxRetryAfterMs = Math.max(100, options.maxRetryAfterMs ?? 4000);
  const signal = init.signal;
  const startedAt = performance.now();
  metricsState.requests += 1;

  let attempt = 0;
  let didRetry = false;

  while (true) {
    try {
      const res = await fetch(url, init);
      if (res.ok || !RETRYABLE_STATUSES.has(res.status) || attempt >= maxRetries || signal?.aborted) {
        const elapsed = performance.now() - startedAt;
        metricsState.totalLatencyMs += elapsed;
        metricsState.completedRequests += 1;
        if (res.ok) {
          if (didRetry) metricsState.recoveredAfterRetry += 1;
        } else {
          metricsState.terminalFailures += 1;
          metricsState.lastErrorStatus = res.status;
        }
        return res;
      }

      const retryAfterMs = parseRetryAfterMs(res.headers.get('retry-after'), maxRetryAfterMs);
      // Drain body cleanly so underlying keep-alive socket can be reused
      try {
        await res.body?.cancel();
      } catch {
        // ignore drain cancel errors
      }
      const jitter = Math.round(Math.random() * 120);
      const delayMs = retryAfterMs ?? Math.min(maxRetryAfterMs, baseDelayMs * 2 ** attempt + jitter);
      attempt += 1;
      didRetry = true;
      metricsState.retries += 1;
      await abortableSleep(delayMs, signal);
    } catch (err) {
      if (isAbortError(err, signal) || attempt >= maxRetries) {
        const elapsed = performance.now() - startedAt;
        metricsState.totalLatencyMs += elapsed;
        metricsState.completedRequests += 1;
        metricsState.terminalFailures += 1;
        throw err;
      }
      const jitter = Math.round(Math.random() * 120);
      const delayMs = Math.min(maxRetryAfterMs, baseDelayMs * 2 ** attempt + jitter);
      attempt += 1;
      didRetry = true;
      metricsState.retries += 1;
      await abortableSleep(delayMs, signal);
    }
  }
}

export async function consumeStreamBody(
  body: ReadableStream<Uint8Array>,
  signal: AbortSignal | undefined,
  onChunk: (chunk: Uint8Array) => void
): Promise<void> {
  const reader = body.getReader();
  const cancel = () => { void reader.cancel(signal?.reason).catch(() => {}); };
  signal?.addEventListener('abort', cancel, { once: true });
  try {
    if (signal?.aborted) return cancel();
    while (true) {
      const { value, done } = await reader.read();
      if (done || signal?.aborted) break;
      if (value) onChunk(value);
    }
  } catch (error) {
    cancel();
    throw error;
  } finally {
    signal?.removeEventListener('abort', cancel);
    reader.releaseLock();
  }
}
