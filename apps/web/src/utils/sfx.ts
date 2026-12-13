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

function playWoodClick(delaySec: number, pitchHz: number, gainPeak: number): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const startAt = ctx.currentTime + delaySec;
    // Short filtered noise transient + woody resonant body for realistic dice clack on wood
    const len = Math.max(1, Math.floor(ctx.sampleRate * 0.028));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.pow(1 - i / len, 3.2);
      ch[i] = (Math.random() * 2 - 1) * env;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(pitchHz * 2.4, startAt);
    bp.Q.value = 2.6;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(gainPeak, startAt);
    nGain.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.032);
    noise.connect(bp);
    bp.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(startAt);

    // Subtle wooden thud body
    playTone(pitchHz, pitchHz * 0.55, 0.045, 'triangle', gainPeak * 0.55, delaySec);
  } catch {
    // ignore before gesture
  }
}

export function playDiceRollSfx(): void {
  if (!getSfxEnabled()) {
    return;
  }
  // 5 decaying wooden-table polyhedral bounces (fast rattle -> heavy final settle)
  playWoodClick(0.0, 520, 0.09);
  playWoodClick(0.055, 640, 0.075);
  playWoodClick(0.115, 480, 0.085);
  playWoodClick(0.195, 590, 0.065);
  playWoodClick(0.305, 420, 0.095);
}

export function playUiSoftTapSfx(): void {
  if (!getSfxEnabled()) return;
  playWoodClick(0, 560, 0.035);
}

export function playPageTurnSfx(): void {
  if (!getSfxEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const startAt = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * 0.16);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const t = i / len;
      const env = Math.sin(Math.PI * t) * (1 - t * 0.4);
      ch[i] = (Math.random() * 2 - 1) * env;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1400, startAt);
    bp.frequency.exponentialRampToValueAtTime(2600, startAt + 0.14);
    bp.Q.value = 1.1;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.04, startAt);
    gain.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.16);
    src.connect(bp);
    bp.connect(gain);
    gain.connect(ctx.destination);
    src.start(startAt);
  } catch {
    // ignore
  }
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

export function playHealSfx(): void {
  if (!getSfxEnabled()) return;
  playTone(440, 440, 0.16, 'sine', 0.04, 0);
  playTone(554.37, 554.37, 0.18, 'sine', 0.04, 0.07);
  playTone(659.25, 880, 0.28, 'sine', 0.045, 0.14);
}

export function playDestinyCardSfx(): void {
  if (!getSfxEnabled()) return;
  playTone(392, 392, 0.14, 'triangle', 0.045, 0);
  playTone(493.88, 493.88, 0.16, 'triangle', 0.045, 0.07);
  playTone(587.33, 783.99, 0.32, 'sine', 0.05, 0.14);
}

export function playMomentumSfx(): void {
  if (!getSfxEnabled()) return;
  playTone(329.63, 440, 0.12, 'triangle', 0.05, 0);
  playTone(440, 659.25, 0.2, 'sine', 0.055, 0.08);
}

export function playCutsceneStingSfx(kind: 'chapter' | 'scene' | 'encounter' | 'destiny' | 'crisis' | 'victory'): void {
  if (!getSfxEnabled()) return;
  if (kind === 'encounter' || kind === 'crisis') {
    playTone(130.81, 98, 0.42, 'sawtooth', 0.04, 0);
    playTone(196, 146.83, 0.36, 'triangle', 0.04, 0.06);
    return;
  }
  if (kind === 'victory') {
    playTone(523.25, 523.25, 0.16, 'triangle', 0.05, 0);
    playTone(659.25, 659.25, 0.18, 'triangle', 0.05, 0.1);
    playTone(783.99, 1046.5, 0.42, 'sine', 0.06, 0.2);
    return;
  }
  playTone(196, 196, 0.34, 'sine', 0.035, 0);
  playTone(293.66, 293.66, 0.4, 'triangle', 0.03, 0.08);
  playTone(392, 392, 0.45, 'sine', 0.03, 0.16);
}
