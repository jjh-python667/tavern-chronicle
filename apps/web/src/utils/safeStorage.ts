import { toast } from '../components/Feedback';

const memLocal = new Map<string, string>();
const memLocalDeleted = new Set<string>();
const memSession = new Map<string, string>();
const memSessionDeleted = new Set<string>();
let degraded = false;
let degradationNotified = false;

function notifyStorageDegraded(): void {
  degraded = true;
  if (degradationNotified || typeof window === 'undefined') return;
  degradationNotified = true;
  try {
    toast('浏览器本地存储受限，已自动切换至内存暂存模式，刷新后部分偏好可能不保留', 'warning');
  } catch {
    // ignore toast failures prior to mount
  }
}

function getStorageArea(kind: 'local' | 'session'): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return kind === 'local' ? window.localStorage : window.sessionStorage;
  } catch {
    return null;
  }
}

export function isStorageDegraded(): boolean {
  return degraded;
}

export function safeLocalGet(key: string): string | null {
  if (degraded) {
    if (memLocalDeleted.has(key)) return null;
    if (memLocal.has(key)) return memLocal.get(key)!;
  }
  const store = getStorageArea('local');
  if (store) {
    try {
      const val = store.getItem(key);
      if (val !== null) return val;
    } catch {
      degraded = true;
    }
  }
  return memLocalDeleted.has(key) ? null : (memLocal.get(key) ?? null);
}

export function safeLocalSet(key: string, value: string): boolean {
  memLocalDeleted.delete(key);
  memLocal.set(key, value);
  const store = getStorageArea('local');
  if (!store) {
    notifyStorageDegraded();
    return false;
  }
  try {
    store.setItem(key, value);
    return true;
  } catch {
    notifyStorageDegraded();
    return false;
  }
}

export function safeLocalRemove(key: string): void {
  memLocal.delete(key);
  memLocalDeleted.add(key);
  const store = getStorageArea('local');
  if (!store) return;
  try {
    store.removeItem(key);
  } catch {
    degraded = true;
  }
}

export function safeSessionGet(key: string): string | null {
  if (degraded) {
    if (memSessionDeleted.has(key)) return null;
    if (memSession.has(key)) return memSession.get(key)!;
  }
  const store = getStorageArea('session');
  if (store) {
    try {
      const val = store.getItem(key);
      if (val !== null) return val;
    } catch {
      degraded = true;
    }
  }
  return memSessionDeleted.has(key) ? null : (memSession.get(key) ?? null);
}

export function safeSessionSet(key: string, value: string): boolean {
  memSessionDeleted.delete(key);
  memSession.set(key, value);
  const store = getStorageArea('session');
  if (!store) {
    notifyStorageDegraded();
    return false;
  }
  try {
    store.setItem(key, value);
    return true;
  } catch {
    notifyStorageDegraded();
    return false;
  }
}

export function safeSessionRemove(key: string): void {
  memSession.delete(key);
  memSessionDeleted.add(key);
  const store = getStorageArea('session');
  if (!store) return;
  try {
    store.removeItem(key);
  } catch {
    degraded = true;
  }
}
