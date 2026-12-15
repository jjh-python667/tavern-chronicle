const STORAGE_KEY = 'tavern_epic_bg_enabled';
const MOOD_KEY = 'tavern_epic_bg_mood';
const INTENSITY_KEY = 'tavern_epic_bg_intensity';

export type EpicBgMood =
  | 'auto'
  | 'rain_crimson'
  | 'rain_celadon'
  | 'rain_storm'
  | 'lighthouse_rain'
  | 'snow'
  | 'fireflies'
  | 'sky_wind'
  | 'arcane'
  | 'embers'
  | 'stardust';

export type EpicBgIntensity = 'soft' | 'standard' | 'vivid';

export interface EpicBgSettings {
  enabled: boolean;
  mood: EpicBgMood;
  intensity: EpicBgIntensity;
}

export const EPIC_BG_MOOD_LABELS: Record<EpicBgMood, string> = {
  auto: '自动跟随当前场景',
  rain_storm: '暴雨古宅 · 雷鸣微光',
  rain_crimson: '诡夜红灯 · 细雨校园',
  rain_celadon: '江南烟雨 · 青瓷灯笼',
  lighthouse_rain: '灯塔狂澜 · 探照光束',
  snow: '暴风飞雪 · 寒夜霜星',
  fireflies: '林间萤火 · 翡翠夏夜',
  sky_wind: '云海晚风 · 流金暮霞',
  arcane: '秘法星轨 · 符文奥能',
  embers: '炉火余烬 · 遗迹篝火',
  stardust: '星尘剧场 · 鎏金微尘'
};

export const EPIC_BG_INTENSITY_LABELS: Record<EpicBgIntensity, string> = {
  soft: '柔和',
  standard: '标准',
  vivid: '浓郁'
};

type Listener = (enabled: boolean) => void;
type SettingsListener = (settings: EpicBgSettings) => void;
const listeners = new Set<Listener>();
const settingsListeners = new Set<SettingsListener>();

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

export function getEpicBgMood(): EpicBgMood {
  try {
    const raw = window.localStorage.getItem(MOOD_KEY);
    if (raw && raw in EPIC_BG_MOOD_LABELS) return raw as EpicBgMood;
  } catch {
    // ignore
  }
  return 'auto';
}

export function getEpicBgIntensity(): EpicBgIntensity {
  try {
    const raw = window.localStorage.getItem(INTENSITY_KEY);
    if (raw === 'soft' || raw === 'standard' || raw === 'vivid') return raw;
  } catch {
    // ignore
  }
  return 'standard';
}

export function getEpicBgSettings(): EpicBgSettings {
  return {
    enabled: isEpicBgEnabled(),
    mood: getEpicBgMood(),
    intensity: getEpicBgIntensity()
  };
}

function notifyAll(): void {
  const next = getEpicBgSettings();
  for (const fn of listeners) fn(next.enabled);
  for (const fn of settingsListeners) fn(next);
}

export function setEpicBgEnabled(enabled: boolean): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, enabled ? '1' : '0');
  } catch {
    // ignore storage errors
  }
  notifyAll();
}

export function setEpicBgMood(mood: EpicBgMood): void {
  try {
    window.localStorage.setItem(MOOD_KEY, mood);
  } catch {
    // ignore storage errors
  }
  notifyAll();
}

export function setEpicBgIntensity(intensity: EpicBgIntensity): void {
  try {
    window.localStorage.setItem(INTENSITY_KEY, intensity);
  } catch {
    // ignore storage errors
  }
  notifyAll();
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

export function subscribeEpicBgSettings(fn: SettingsListener): () => void {
  settingsListeners.add(fn);
  const motion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  const sync = () => fn(getEpicBgSettings());
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY || event.key === MOOD_KEY || event.key === INTENSITY_KEY || event.key === null) {
      sync();
    }
  };
  motion?.addEventListener('change', sync);
  window.addEventListener('storage', onStorage);
  sync();
  return () => {
    settingsListeners.delete(fn);
    motion?.removeEventListener('change', sync);
    window.removeEventListener('storage', onStorage);
  };
}
