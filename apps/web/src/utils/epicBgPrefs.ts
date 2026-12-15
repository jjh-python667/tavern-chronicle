const STORAGE_KEY = 'tavern_epic_bg_enabled';

type Listener = (enabled: boolean) => void;
const listeners = new Set<Listener>();

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function isEpicBgEnabled(): boolean {
  if (prefersReducedMotion()) return false;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === '0' || raw === 'false') return false;
  } catch {
    // ignore storage errors
  }
  return true;
}

export function setEpicBgEnabled(enabled: boolean): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, enabled ? '1' : '0');
  } catch {
    // ignore storage errors
  }
  for (const fn of listeners) fn(enabled);
}

export function subscribeEpicBg(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
