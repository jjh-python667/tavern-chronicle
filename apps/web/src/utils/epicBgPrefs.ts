import {
  ATMOSPHERE_PRESET_IDS,
  MOTION_STORAGE_KEYS,
  getMotionCapabilities,
  isAtmospherePresetId,
  readMotionQualityPreference,
  writeMotionQualityPreference,
  type AtmospherePresetId,
  type MotionCapabilities,
  type MotionPrefStorage,
  type MotionQuality
} from '@tavern/core/browser';
import { safeLocalGet, safeLocalSet } from './safeStorage';

const STORAGE_KEY = MOTION_STORAGE_KEYS.legacyEnabled;
const MOTION_QUALITY_KEY = MOTION_STORAGE_KEYS.quality;
const MOTION_OVERRIDE_KEY = MOTION_STORAGE_KEYS.overrideReduced;
const MOOD_KEY = 'tavern_epic_bg_mood';
const INTENSITY_KEY = 'tavern_epic_bg_intensity';

const motionStorage: MotionPrefStorage = {
  getItem: safeLocalGet,
  setItem: safeLocalSet
};

export type { AtmospherePresetId, MotionQuality, MotionCapabilities };

export type EpicBgMood = 'auto' | AtmospherePresetId;
export type EpicBgIntensity = 'soft' | 'standard' | 'vivid';

export interface EpicBgSettings {
  enabled: boolean;
  motionQuality: MotionQuality;
  reducedMotion: boolean;
  userOverrideReduced: boolean;
  mood: EpicBgMood;
  rawMood: string;
  intensity: EpicBgIntensity;
}

const LEGACY_MOOD_MAP: Record<string, AtmospherePresetId> = {
  rain_crimson: 'cold_fog_flicker',
  rain_celadon: 'celadon_rain',
  rain_storm: 'manor_storm',
  lighthouse_rain: 'lighthouse_gale',
  snow: 'steam_drift',
  fireflies: 'firefly_glade',
  sky_wind: 'sky_wind_gold',
  arcane: 'stardust_motes',
  embers: 'torch_embers',
  stardust: 'warm_rain_dust'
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

export function isNarrowViewport(): boolean {
  if (typeof window === 'undefined') return false;
  return window.innerWidth < 768;
}

export function isCoarsePointer(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(pointer: coarse)').matches;
}

export function isReducedMotionOverridden(): boolean {
  return safeLocalGet(MOTION_OVERRIDE_KEY) === '1';
}

function syncDomMotionAttrs(quality: MotionQuality, userOverrideReduced: boolean): void {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.motionQuality = quality;
  document.documentElement.dataset.motionOverride = userOverrideReduced ? '1' : '0';
}

export function getMotionQuality(): MotionQuality {
  const { quality, userOverrideReduced } = readMotionQualityPreference(motionStorage, {
    prefersReducedMotion: prefersReducedMotion(),
    isNarrowViewport: isNarrowViewport()
  });
  syncDomMotionAttrs(quality, userOverrideReduced);
  return quality;
}

export function getViewportMotionCapabilities(quality = getMotionQuality()): MotionCapabilities {
  return getMotionCapabilities(quality, isNarrowViewport(), isCoarsePointer());
}

export function isEpicBgEnabled(): boolean {
  return getMotionQuality() !== 'static';
}

export function getEpicBgMood(): EpicBgMood {
  const raw = safeLocalGet(MOOD_KEY);
  if (!raw || raw === 'auto') return 'auto';
  if (isAtmospherePresetId(raw)) return raw;
  if (raw in LEGACY_MOOD_MAP) return LEGACY_MOOD_MAP[raw];
  return 'auto';
}

export function getEpicBgIntensity(): EpicBgIntensity {
  const raw = safeLocalGet(INTENSITY_KEY);
  if (raw === 'soft' || raw === 'standard' || raw === 'vivid') return raw;
  return 'standard';
}

export function getEpicBgSettings(): EpicBgSettings {
  const motionQuality = getMotionQuality();
  const raw = safeLocalGet(MOOD_KEY);
  const rawMood =
    !raw || raw === 'auto'
      ? 'auto'
      : isAtmospherePresetId(raw) || raw in LEGACY_MOOD_MAP
        ? raw
        : 'auto';
  return {
    enabled: motionQuality !== 'static',
    motionQuality,
    reducedMotion: prefersReducedMotion(),
    userOverrideReduced: isReducedMotionOverridden(),
    mood: getEpicBgMood(),
    rawMood,
    intensity: getEpicBgIntensity()
  };
}

function notifyAll(): void {
  const next = getEpicBgSettings();
  for (const fn of listeners) fn(next.enabled);
  for (const fn of settingsListeners) fn(next);
}

export function setMotionQuality(quality: MotionQuality): void {
  writeMotionQualityPreference(motionStorage, quality, prefersReducedMotion());
  notifyAll();
}

export function setEpicBgEnabled(enabled: boolean): void {
  if (!enabled) {
    setMotionQuality('static');
  } else {
    const defaultActive: MotionQuality = isNarrowViewport() ? 'balanced' : 'cinema';
    writeMotionQualityPreference(motionStorage, defaultActive, prefersReducedMotion());
    notifyAll();
  }
}

export function setEpicBgMood(mood: EpicBgMood | string): void {
  if (mood !== 'auto' && !ATMOSPHERE_PRESET_IDS.includes(mood as AtmospherePresetId) && !(mood in LEGACY_MOOD_MAP)) return;
  safeLocalSet(MOOD_KEY, mood);
  notifyAll();
}

export function setEpicBgIntensity(intensity: EpicBgIntensity): void {
  safeLocalSet(INTENSITY_KEY, intensity);
  notifyAll();
}

export function subscribeEpicBg(fn: Listener): () => void {
  listeners.add(fn);
  const motion = typeof window !== 'undefined' ? window.matchMedia?.('(prefers-reduced-motion: reduce)') : undefined;
  const sync = () => fn(isEpicBgEnabled());
  const onStorage = (event: StorageEvent) => {
    if (
      event.key === STORAGE_KEY ||
      event.key === MOTION_QUALITY_KEY ||
      event.key === MOTION_OVERRIDE_KEY ||
      event.key === null
    ) {
      sync();
    }
  };
  motion?.addEventListener('change', sync);
  if (typeof window !== 'undefined') window.addEventListener('storage', onStorage);
  sync();
  return () => {
    listeners.delete(fn);
    motion?.removeEventListener('change', sync);
    if (typeof window !== 'undefined') window.removeEventListener('storage', onStorage);
  };
}

export function subscribeEpicBgSettings(fn: SettingsListener): () => void {
  settingsListeners.add(fn);
  const motion = typeof window !== 'undefined' ? window.matchMedia?.('(prefers-reduced-motion: reduce)') : undefined;
  const narrow = typeof window !== 'undefined' ? window.matchMedia?.('(max-width: 767px)') : undefined;
  const sync = () => fn(getEpicBgSettings());
  const onStorage = (event: StorageEvent) => {
    if (
      event.key === STORAGE_KEY ||
      event.key === MOTION_QUALITY_KEY ||
      event.key === MOTION_OVERRIDE_KEY ||
      event.key === MOOD_KEY ||
      event.key === INTENSITY_KEY ||
      event.key === null
    ) {
      sync();
    }
  };
  motion?.addEventListener('change', sync);
  narrow?.addEventListener('change', sync);
  if (typeof window !== 'undefined') window.addEventListener('storage', onStorage);
  sync();
  return () => {
    settingsListeners.delete(fn);
    motion?.removeEventListener('change', sync);
    narrow?.removeEventListener('change', sync);
    if (typeof window !== 'undefined') window.removeEventListener('storage', onStorage);
  };
}
