import { safeLocalGet, safeLocalSet } from './safeStorage';
import {
  getAudioPrefs,
  getEffectiveSfxGain,
  getSharedAudioContext,
  setStoredSfxVolume
} from './audioMixer';

const SFX_STORAGE_KEY = 'tavern_sfx_enabled';

let sfxWarmBus: { ctx: AudioContext; filter: BiquadFilterNode } | null = null;

function getSfxDestination(ctx: AudioContext): AudioNode {
  if (sfxWarmBus && sfxWarmBus.ctx === ctx) {
    return sfxWarmBus.filter;
  }
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 2600;
  filter.Q.value = 0.55;
  filter.connect(ctx.destination);
  sfxWarmBus = { ctx, filter };
  return filter;
}

export function getSfxEnabled(): boolean {
  const raw = safeLocalGet(SFX_STORAGE_KEY);
  return raw === null ? true : raw === 'true';
}

export function setSfxEnabled(enabled: boolean): void {
  safeLocalSet(SFX_STORAGE_KEY, String(enabled));
}

export function getSfxVolume(): number {
  return getAudioPrefs().sfxVolume;
}

export function setSfxVolume(volume: number): void {
  setStoredSfxVolume(volume);
}

function getActiveSfxScale(): number {
  if (!getSfxEnabled()) return 0;
  return getEffectiveSfxGain();
}

function playTone(
  freqStart: number,
  freqEnd: number,
  durationSec: number,
  type: OscillatorType,
  gainPeak: number,
  delaySec = 0,
  attackSec = 0.014
): void {
  const scale = getActiveSfxScale();
  if (scale <= 0.001) return;
  const ctx = getSharedAudioContext(true);
  if (!ctx) return;

  try {
    const startAt = ctx.currentTime + delaySec;
    const dest = getSfxDestination(ctx);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const safePeak = Math.max(0.0002, gainPeak * scale);
    const attack = Math.min(attackSec, durationSec * 0.4);

    // Avoid raw harsh sawtooth/square harmonics; map to smooth warm triangle
    osc.type = type === 'sawtooth' || type === 'square' ? 'triangle' : type;
    osc.frequency.setValueAtTime(freqStart, startAt);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), startAt + durationSec);

    gain.gain.setValueAtTime(0.0001, startAt);
    gain.gain.linearRampToValueAtTime(safePeak, startAt + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, startAt + durationSec);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(startAt);
    osc.stop(startAt + durationSec + 0.025);
  } catch {
    // ignore audio playback restrictions before user gesture
  }
}

function playWoodClick(delaySec: number, pitchHz: number, gainPeak: number): void {
  const scale = getActiveSfxScale();
  if (scale <= 0.001) return;
  const ctx = getSharedAudioContext(true);
  if (!ctx) return;

  try {
    const startAt = ctx.currentTime + delaySec;
    const dest = getSfxDestination(ctx);
    const len = Math.max(1, Math.floor(ctx.sampleRate * 0.03));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const t = i / len;
      // Smooth 2ms rise + soft exponential fall eliminates digital click artifacts
      const rise = Math.min(1, t * 12);
      const decay = Math.pow(1 - t, 3.0);
      ch[i] = (Math.random() * 2 - 1) * rise * decay;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(Math.min(1800, pitchHz * 2.1), startAt);
    bp.Q.value = 2.0;

    const nGain = ctx.createGain();
    const safePeak = Math.max(0.0002, gainPeak * scale);
    nGain.gain.setValueAtTime(0.0001, startAt);
    nGain.gain.linearRampToValueAtTime(safePeak, startAt + 0.004);
    nGain.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.036);

    noise.connect(bp);
    bp.connect(nGain);
    nGain.connect(dest);
    noise.start(startAt);

    // Warm wooden body resonance
    playTone(pitchHz, pitchHz * 0.58, 0.05, 'triangle', gainPeak * 0.5, delaySec, 0.006);
  } catch {
    // ignore before gesture
  }
}

export function triggerHaptic(pattern: number | number[] = 12): void {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  }
  try {
    navigator.vibrate(pattern);
  } catch {
    // ignore unsupported browsers
  }
}

export function playBrassClickSfx(): void {
  if (getActiveSfxScale() <= 0.001) return;
  playWoodClick(0, 740, 0.052);
  playTone(980, 620, 0.06, 'triangle', 0.025, 0.012, 0.006);
}

export function playHarmonicLockSfx(): void {
  if (getActiveSfxScale() <= 0.001) return;
  playTone(392, 392, 0.22, 'sine', 0.04, 0, 0.016);
  playTone(587.33, 587.33, 0.26, 'triangle', 0.04, 0.07, 0.016);
  playTone(783.99, 1046.5, 0.42, 'sine', 0.045, 0.14, 0.02);
}

export function playDiceRollSfx(): void {
  triggerHaptic([12, 24, 16]);
  if (getActiveSfxScale() <= 0.001) return;
  playWoodClick(0.0, 480, 0.08);
  playWoodClick(0.058, 590, 0.068);
  playWoodClick(0.12, 450, 0.075);
  playWoodClick(0.2, 540, 0.06);
  playWoodClick(0.31, 390, 0.085);
}

export function playUiSoftTapSfx(): void {
  if (getActiveSfxScale() <= 0.001) return;
  playWoodClick(0, 500, 0.03);
}

export function playPageTurnSfx(): void {
  const scale = getActiveSfxScale();
  if (scale <= 0.001) return;
  const ctx = getSharedAudioContext(true);
  if (!ctx) return;

  try {
    const startAt = ctx.currentTime;
    const dest = getSfxDestination(ctx);
    const len = Math.floor(ctx.sampleRate * 0.17);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const t = i / len;
      const env = Math.sin(Math.PI * t) * (1 - t * 0.35);
      ch[i] = (Math.random() * 2 - 1) * env;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1100, startAt);
    bp.frequency.exponentialRampToValueAtTime(1950, startAt + 0.15);
    bp.Q.value = 1.0;

    const gain = ctx.createGain();
    const safePeak = Math.max(0.0002, 0.034 * scale);
    gain.gain.setValueAtTime(0.0001, startAt);
    gain.gain.linearRampToValueAtTime(safePeak, startAt + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.17);

    src.connect(bp);
    bp.connect(gain);
    gain.connect(dest);
    src.start(startAt);
  } catch {
    // ignore
  }
}

export function playClueChimeSfx(): void {
  if (getActiveSfxScale() <= 0.001) return;
  playTone(523.25, 523.25, 0.2, 'sine', 0.04, 0, 0.018);
  playTone(783.99, 783.99, 0.34, 'sine', 0.036, 0.11, 0.02);
}

export function playCritSfx(): void {
  if (getActiveSfxScale() <= 0.001) return;
  playTone(440, 440, 0.16, 'triangle', 0.045, 0, 0.014);
  playTone(554.37, 554.37, 0.18, 'triangle', 0.045, 0.085, 0.014);
  playTone(659.25, 880, 0.38, 'sine', 0.055, 0.17, 0.02);
}

export function playFumbleSfx(): void {
  if (getActiveSfxScale() <= 0.001) return;
  playTone(174.61, 110, 0.28, 'triangle', 0.045, 0, 0.018);
  playTone(123.47, 73.42, 0.38, 'sine', 0.05, 0.13, 0.022);
}

export function playSanShockSfx(): void {
  if (getActiveSfxScale() <= 0.001) return;
  playTone(392, 196, 0.42, 'sine', 0.042, 0, 0.025);
  playTone(104, 62, 0.26, 'triangle', 0.048, 0.07, 0.02);
  playTone(98, 55, 0.32, 'sine', 0.045, 0.34, 0.025);
}

export function playCombatHitSfx(): void {
  if (getActiveSfxScale() <= 0.001) return;
  playWoodClick(0, 260, 0.075);
  playTone(185, 72, 0.13, 'triangle', 0.052, 0.005, 0.008);
  playTone(290, 130, 0.1, 'sine', 0.035, 0.045, 0.01);
}

export function playHealSfx(): void {
  if (getActiveSfxScale() <= 0.001) return;
  playTone(392, 392, 0.18, 'sine', 0.036, 0, 0.02);
  playTone(493.88, 493.88, 0.2, 'sine', 0.036, 0.08, 0.02);
  playTone(587.33, 783.99, 0.32, 'sine', 0.04, 0.16, 0.022);
}

export type RollBandSting = 'critical' | 'strong' | 'narrow_win' | 'success' | 'narrow_loss' | 'failure' | 'fumble' | 'san_shock';

const rollTickTimers: number[] = [];

export function startRollTicks(fast: boolean): void {
  stopRollTicks();
  if (getActiveSfxScale() <= 0.001) return;
  const gaps = fast ? [0, 90, 180, 280, 390, 520] : [0, 110, 230, 360, 510, 670];
  for (const [i, delay] of gaps.entries()) {
    rollTickTimers.push(window.setTimeout(() => playWoodClick(0, 420 + (i % 3) * 40, 0.045), delay));
  }
}

export function stopRollTicks(): void {
  while (rollTickTimers.length) {
    const id = rollTickTimers.pop();
    if (id !== undefined) window.clearTimeout(id);
  }
}

export function playBandSting(band: RollBandSting): void {
  if (getActiveSfxScale() <= 0.001) return;
  if (band === 'critical') {
    playTone(392, 523.25, 0.22, 'triangle', 0.04, 0, 0.02);
    playTone(659.25, 783.99, 0.32, 'sine', 0.036, 0.12, 0.02);
    return;
  }
  if (band === 'strong' || band === 'success') {
    playTone(349.23, 440, 0.18, 'triangle', 0.034, 0, 0.018);
    playTone(523.25, 523.25, 0.22, 'sine', 0.03, 0.1, 0.018);
    return;
  }
  if (band === 'narrow_win') {
    playTone(311.13, 392, 0.16, 'triangle', 0.032, 0, 0.016);
    playTone(466.16, 587.33, 0.26, 'sine', 0.03, 0.09, 0.018);
    return;
  }
  if (band === 'narrow_loss') {
    playTone(196, 146.83, 0.22, 'sine', 0.034, 0, 0.02);
    playTone(98, 98, 0.28, 'triangle', 0.03, 0.12, 0.03);
    return;
  }
  if (band === 'fumble') {
    playTone(130.81, 82.41, 0.26, 'triangle', 0.04, 0, 0.02);
    playTone(73.42, 55, 0.34, 'sine', 0.036, 0.1, 0.024);
    return;
  }
  if (band === 'san_shock') {
    playSanShockSfx();
    return;
  }
  playTone(220, 174.61, 0.2, 'sine', 0.03, 0, 0.02);
}

export function playOmenTick(): void {
  if (getActiveSfxScale() <= 0.001) return;
  playTone(196, 164.81, 0.16, 'sine', 0.028, 0, 0.02);
}

export function playDoorSfx(kind: 'open' | 'close' | 'locked'): void {
  if (getActiveSfxScale() <= 0.001) return;
  if (kind === 'open') {
    playWoodClick(0, 420, 0.045);
    playTone(210, 310, 0.14, 'triangle', 0.024, 0.02, 0.015);
    return;
  }
  if (kind === 'close') {
    playWoodClick(0, 260, 0.055);
    playTone(170, 95, 0.13, 'triangle', 0.03, 0.01, 0.01);
    return;
  }
  playWoodClick(0, 680, 0.04);
  playWoodClick(0.065, 640, 0.036);
}

export function playDestinyCardSfx(): void {
  if (getActiveSfxScale() <= 0.001) return;
  playTone(392, 392, 0.16, 'triangle', 0.04, 0, 0.016);
  playTone(493.88, 493.88, 0.18, 'triangle', 0.04, 0.08, 0.016);
  playTone(587.33, 783.99, 0.34, 'sine', 0.044, 0.16, 0.02);
}

export function playMomentumSfx(): void {
  if (getActiveSfxScale() <= 0.001) return;
  playTone(329.63, 440, 0.14, 'triangle', 0.044, 0, 0.014);
  playTone(440, 659.25, 0.24, 'sine', 0.048, 0.085, 0.016);
}

export function playCutsceneStingSfx(kind: 'chapter' | 'scene' | 'encounter' | 'destiny' | 'crisis' | 'victory'): void {
  if (getActiveSfxScale() <= 0.001) return;
  if (kind === 'encounter' || kind === 'crisis') {
    playTone(130.81, 98, 0.46, 'triangle', 0.04, 0, 0.028);
    playTone(196, 146.83, 0.4, 'sine', 0.038, 0.07, 0.025);
    return;
  }
  if (kind === 'victory') {
    playTone(440, 440, 0.18, 'triangle', 0.042, 0, 0.016);
    playTone(554.37, 554.37, 0.2, 'triangle', 0.042, 0.1, 0.016);
    playTone(659.25, 880, 0.46, 'sine', 0.05, 0.2, 0.022);
    return;
  }
  playTone(196, 196, 0.38, 'sine', 0.032, 0, 0.025);
  playTone(293.66, 293.66, 0.42, 'triangle', 0.028, 0.09, 0.025);
  playTone(392, 392, 0.48, 'sine', 0.028, 0.18, 0.028);
}

/** Leather dice cup rattle for Liar's Dice & tabletop shake rituals. */
export function playCupShakeSfx(): void {
  triggerHaptic([10, 18, 10, 22, 14]);
  const scale = getActiveSfxScale();
  if (scale <= 0.001) return;
  const ctx = getSharedAudioContext(true);
  if (ctx) {
    try {
      const startAt = ctx.currentTime;
      const dest = getSfxDestination(ctx);
      const len = Math.max(1, Math.floor(ctx.sampleRate * 0.28));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        const t = i / len;
        const env = Math.sin(Math.PI * t) * (0.65 + 0.35 * Math.sin(t * Math.PI * 6));
        ch[i] = (Math.random() * 2 - 1) * env;
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(620, startAt);
      bp.frequency.exponentialRampToValueAtTime(980, startAt + 0.24);
      bp.Q.value = 1.4;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, startAt);
      gain.gain.linearRampToValueAtTime(Math.max(0.0002, 0.024 * scale), startAt + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.28);
      src.connect(bp);
      bp.connect(gain);
      gain.connect(dest);
      src.start(startAt);
    } catch {
      // ignore before gesture
    }
  }
  playWoodClick(0.0, 440, 0.056);
  playWoodClick(0.055, 580, 0.068);
  playWoodClick(0.115, 490, 0.062);
  playWoodClick(0.175, 640, 0.072);
  playWoodClick(0.245, 520, 0.058);
  playWoodClick(0.32, 380, 0.075);
}

/** Crystalline brass conduit snap for Rune Circuit tile rotation & activation. */
export function playRuneSnapSfx(energized = false): void {
  triggerHaptic(energized ? [10, 18, 12] : 9);
  if (getActiveSfxScale() <= 0.001) return;
  playWoodClick(0, energized ? 820 : 620, 0.042);
  if (energized) {
    // Warm C5-G5-C6 crystalline resonance chord
    playTone(523.25, 523.25, 0.24, 'sine', 0.032, 0.006, 0.01);
    playTone(783.99, 783.99, 0.28, 'triangle', 0.028, 0.042, 0.012);
    playTone(1046.5, 1046.5, 0.36, 'sine', 0.034, 0.085, 0.014);
  } else {
    playTone(659.25, 783.99, 0.11, 'sine', 0.024, 0.008, 0.008);
  }
}

/** Mechanical brass detent tick for Cipher Wheel rotation. */
export function playCipherTickSfx(aligned = false): void {
  triggerHaptic(aligned ? 14 : 7);
  if (getActiveSfxScale() <= 0.001) return;
  playWoodClick(0, aligned ? 1120 : 920, aligned ? 0.048 : 0.032);
  playTone(aligned ? 1240 : 1060, aligned ? 1560 : 720, aligned ? 0.14 : 0.042, 'triangle', aligned ? 0.03 : 0.02, 0.004, 0.004);
}

/** Magical harp arpeggio for discovering hidden easter eggs & secret ciphers. */
export function playEasterEggFanfareSfx(): void {
  triggerHaptic([14, 24, 18, 28, 26]);
  if (getActiveSfxScale() <= 0.001) return;
  const notes = [523.25, 659.25, 783.99, 987.77, 1174.66, 1567.98];
  notes.forEach((hz, idx) => {
    const delay = idx * 0.068;
    const isTop = idx === notes.length - 1;
    playTone(hz, hz, isTop ? 0.56 : 0.3, 'sine', isTop ? 0.044 : 0.032, delay, 0.014);
    playTone(hz * 2, hz * 2, isTop ? 0.4 : 0.18, 'triangle', 0.012, delay + 0.01, 0.014);
  });
}
