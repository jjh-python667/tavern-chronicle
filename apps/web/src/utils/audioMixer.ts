import { safeLocalGet, safeLocalSet } from './safeStorage';

const AUDIO_PREFS_KEY = 'tavern_audio_prefs_v1';
const LEGACY_SFX_KEY = 'tavern_sfx_enabled';

export type AmbientPreset = 'auto' | 'storm' | 'train' | 'arcane' | 'tense' | 'tavern';
export type ConcreteAmbientPreset = Exclude<AmbientPreset, 'auto'>;

export const AMBIENT_PRESET_LABELS: Record<AmbientPreset, string> = {
  auto: '自动匹配场景',
  storm: '雨夜风暴',
  train: '蒸汽列车',
  arcane: '秘法钟楼',
  tense: '诡谲心跳',
  tavern: '暖炉夜话'
};

export function detectAmbientPreset(location: string, tension: string, campaignName: string): ConcreteAmbientPreset {
  const corpus = `${location} ${tension} ${campaignName}`;
  if (/战斗|危急|追击|疯狂|崩塌|血|袭|恐怖/.test(corpus)) return 'tense';
  if (/列车|车厢|雾港|铁轨|站台|蒸汽/.test(corpus)) return 'train';
  if (/学院|钟楼|秘法|遗迹|地城|祭坛|星坠|符文|云海|方舟|浮空城|天文台|信风号|风车/.test(corpus)) return 'arcane';
  if (/暴雨|雨夜|暴风雪|庄园|门厅|雷|实验楼|宿舍|灯塔|灰岬|海蚀洞|雾号|大潮|青瓷|青溪|当铺|戏台|樟木/.test(corpus)) return 'storm';
  return 'tavern';
}

export interface AudioMixerPrefs {
  masterMuted: boolean;
  ambientVolume: number; // 0..1
  sfxVolume: number; // 0..1
}

const DEFAULT_PREFS: AudioMixerPrefs = {
  masterMuted: false,
  ambientVolume: 0.35,
  sfxVolume: 0.65
};

let sharedCtx: AudioContext | null = null;
let unlockInstalled = false;
const listeners = new Set<(prefs: AudioMixerPrefs) => void>();

function clamp01(v: number, fallback: number): number {
  return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : fallback;
}

function loadPrefs(): AudioMixerPrefs {
  if (typeof window === 'undefined') return { ...DEFAULT_PREFS };
  try {
    const raw = safeLocalGet(AUDIO_PREFS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AudioMixerPrefs>;
      return {
        masterMuted: Boolean(parsed.masterMuted),
        ambientVolume: clamp01(Number(parsed.ambientVolume), DEFAULT_PREFS.ambientVolume),
        sfxVolume: clamp01(Number(parsed.sfxVolume), DEFAULT_PREFS.sfxVolume)
      };
    }
    // Migrate legacy sfx toggle seamlessly
    const legacy = safeLocalGet(LEGACY_SFX_KEY);
    if (legacy === 'false') {
      return { ...DEFAULT_PREFS, sfxVolume: 0 };
    }
  } catch {
    // ignore storage failures
  }
  return { ...DEFAULT_PREFS };
}

let cachedPrefs: AudioMixerPrefs = loadPrefs();

function persistPrefs(): void {
  if (typeof window === 'undefined') return;
  safeLocalSet(AUDIO_PREFS_KEY, JSON.stringify(cachedPrefs));
  for (const fn of listeners) {
    try {
      fn({ ...cachedPrefs });
    } catch {
      // ignore subscriber errors
    }
  }
}

export function getAudioPrefs(): AudioMixerPrefs {
  return { ...cachedPrefs };
}

export function subscribeAudioPrefs(fn: (prefs: AudioMixerPrefs) => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function setMasterMuted(muted: boolean): void {
  cachedPrefs = { ...cachedPrefs, masterMuted: Boolean(muted) };
  persistPrefs();
}

export function setStoredAmbientVolume(volume: number): void {
  cachedPrefs = { ...cachedPrefs, ambientVolume: clamp01(volume, cachedPrefs.ambientVolume) };
  persistPrefs();
}

export function setStoredSfxVolume(volume: number): void {
  cachedPrefs = { ...cachedPrefs, sfxVolume: clamp01(volume, cachedPrefs.sfxVolume) };
  persistPrefs();
}

export function getEffectiveAmbientGain(): number {
  if (cachedPrefs.masterMuted) return 0;
  return cachedPrefs.ambientVolume;
}

export function getEffectiveSfxGain(): number {
  if (cachedPrefs.masterMuted) return 0;
  return cachedPrefs.sfxVolume;
}

/**
 * Installs a one-time passive user-gesture listener so iOS Safari / mobile WebViews
 * unlock the shared AudioContext safely on first tap/key without unhandled promise rejections.
 */
export function installAudioGestureUnlock(): void {
  if (unlockInstalled || typeof window === 'undefined') return;
  unlockInstalled = true;

  const unlock = () => {
    try {
      getSharedAudioContext(true);
    } catch {
      // ignore autoplay/unlock restrictions
    }
  };

  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('touchstart', unlock, { passive: true });
  window.addEventListener('keydown', unlock, { passive: true });
}

export function getSharedAudioContext(allowCreate = true): AudioContext | null {
  if (typeof window === 'undefined') return null;
  installAudioGestureUnlock();

  if (sharedCtx && sharedCtx.state === 'closed') {
    sharedCtx = null;
  }

  if (!sharedCtx) {
    if (!allowCreate) return null;
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    try {
      sharedCtx = new Ctor();
    } catch {
      return null;
    }
  }

  if (sharedCtx.state === 'suspended') {
    try {
      const p = sharedCtx.resume();
      if (p && typeof p.catch === 'function') {
        void p.catch(() => {});
      }
    } catch {
      // ignore suspended resume failure prior to gesture
    }
  }

  return sharedCtx;
}
