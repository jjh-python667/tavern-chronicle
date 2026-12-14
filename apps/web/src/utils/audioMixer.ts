const AUDIO_PREFS_KEY = 'tavern_audio_prefs_v1';
const LEGACY_SFX_KEY = 'tavern_sfx_enabled';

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
    const raw = window.localStorage.getItem(AUDIO_PREFS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AudioMixerPrefs>;
      return {
        masterMuted: Boolean(parsed.masterMuted),
        ambientVolume: clamp01(Number(parsed.ambientVolume), DEFAULT_PREFS.ambientVolume),
        sfxVolume: clamp01(Number(parsed.sfxVolume), DEFAULT_PREFS.sfxVolume)
      };
    }
    // Migrate legacy sfx toggle seamlessly
    const legacy = window.localStorage.getItem(LEGACY_SFX_KEY);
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
  try {
    window.localStorage.setItem(AUDIO_PREFS_KEY, JSON.stringify(cachedPrefs));
  } catch {
    // ignore storage failures
  }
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
      if (sharedCtx && sharedCtx.state === 'suspended') {
        void sharedCtx.resume().catch(() => {});
      }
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
      void sharedCtx.resume().catch(() => {});
    } catch {
      // ignore suspended resume failure prior to gesture
    }
  }

  return sharedCtx;
}
