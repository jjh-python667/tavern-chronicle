const STORAGE_KEY = 'tavern_epic_bg_enabled';

type Listener = (enabled: boolean) => void;
const listeners = new Set<Listener>();

export function prefersReducedMotion(): boolean {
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
  for (const fn of listeners) fn(enabled && !prefersReducedMotion());
}

export function subscribeEpicBg(fn: Listener): () => void {
  listeners.add(fn);
  const motion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  const sync = () => fn(isEpicBgEnabled());
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY || event.key === null) sync();
  };
  motion?.addEventListener('change', sync);
  window.addEventListener('storage', onStorage);
  sync();
  return () => {
    listeners.delete(fn);
    motion?.removeEventListener('change', sync);
    window.removeEventListener('storage', onStorage);
  };
}
