const SFX_STORAGE_KEY = 'tavern_sfx_enabled';

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') {
    return null;
  }
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) {
    return null;
  }
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctor();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

export function getSfxEnabled(): boolean {
  try {
    const raw = window.localStorage.getItem(SFX_STORAGE_KEY);
    return raw === null ? true : raw === 'true';
  } catch {
    return true;
  }
}

export function setSfxEnabled(enabled: boolean): void {
  try {
    window.localStorage.setItem(SFX_STORAGE_KEY, String(enabled));
  } catch {
    // ignore storage failures
  }
}

function playTone(
  freqStart: number,
  freqEnd: number,
  durationSec: number,
  type: OscillatorType,
  gainPeak: number,
  delaySec = 0
): void {
  const ctx = getAudioContext();
  if (!ctx) {
    return;
  }
  try {
    const startAt = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, startAt);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), startAt + durationSec);
    gain.gain.setValueAtTime(0.0001, startAt);
    gain.gain.exponentialRampToValueAtTime(gainPeak, startAt + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, startAt + durationSec);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startAt);
    osc.stop(startAt + durationSec + 0.02);
  } catch {
    // ignore audio playback restrictions before user gesture
  }
}

export function playDiceRollSfx(): void {
  if (!getSfxEnabled()) {
    return;
  }
  playTone(320, 170, 0.055, 'triangle', 0.05, 0);
  playTone(430, 220, 0.055, 'triangle', 0.045, 0.065);
  playTone(280, 140, 0.075, 'sine', 0.055, 0.13);
}

export function playClueChimeSfx(): void {
  if (!getSfxEnabled()) {
    return;
  }
  playTone(587.33, 587.33, 0.16, 'sine', 0.045, 0);
  playTone(880, 880, 0.28, 'sine', 0.04, 0.1);
}

export function playCritSfx(): void {
  if (!getSfxEnabled()) return;
  playTone(523.25, 523.25, 0.14, 'triangle', 0.055, 0);
  playTone(659.25, 659.25, 0.16, 'triangle', 0.055, 0.08);
  playTone(783.99, 1046.5, 0.34, 'sine', 0.065, 0.16);
}

export function playFumbleSfx(): void {
  if (!getSfxEnabled()) return;
  playTone(185, 110, 0.24, 'sawtooth', 0.045, 0);
  playTone(130, 72, 0.35, 'triangle', 0.05, 0.12);
}

export function playSanShockSfx(): void {
  if (!getSfxEnabled()) return;
  playTone(440, 210, 0.38, 'sine', 0.05, 0);
  playTone(110, 62, 0.22, 'triangle', 0.055, 0.06);
  playTone(104, 58, 0.28, 'triangle', 0.05, 0.32);
}

export function playCombatHitSfx(): void {
  if (!getSfxEnabled()) return;
  playTone(210, 75, 0.11, 'sawtooth', 0.055, 0);
  playTone(340, 140, 0.09, 'triangle', 0.04, 0.04);
}
