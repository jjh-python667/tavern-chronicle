/**
 * Zero-dependency Web Audio API procedural Foley & 3-tier soundscape synthesizer
 * for the v4.2 AI-Native Flagship Theaters (`module_thirteenth_lot` & `module_platform_four`).
 * Strictly honors master mute & volume preferences and never throws before user gesture.
 */

import type { RealityLayer } from '@tavern/core/browser';
import { useEffect, useState } from 'react';
import { getAudioPrefs, subscribeAudioPrefs } from './audioMixer';

let flagshipCtx: AudioContext | null = null;

let active = false;

export function useFlagshipSound(enabled: boolean) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    function sync() {
      active = enabled && !document.hidden && !getAudioPrefs().masterMuted;
      setReady(active);
      if (!active && flagshipCtx) {
        void flagshipCtx.close().catch(() => {});
        flagshipCtx = null;
      }
    }
    sync();
    document.addEventListener('visibilitychange', sync);
    const unsubscribe = subscribeAudioPrefs(sync);
    return () => {
      unsubscribe();
      document.removeEventListener('visibilitychange', sync);
      active = false;
      if (flagshipCtx) void flagshipCtx.close().catch(() => {});
      flagshipCtx = null;
    };
  }, [enabled]);
  return enabled && ready;
}

function getCtx(): AudioContext | null {
  if (!active || typeof window === 'undefined' || document.hidden) return null;
  const prefs = getAudioPrefs();
  if (prefs.masterMuted) return null;
  try {
    const AudioCtor =
      window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return null;
    if (!flagshipCtx) {
      flagshipCtx = new AudioCtor();
    }
    if (flagshipCtx.state === 'suspended') {
      void flagshipCtx.resume().catch(() => {});
    }
    return flagshipCtx;
  } catch {
    return null;
  }
}

function effectiveSfxGain(base = 0.24): number {
  const prefs = getAudioPrefs();
  if (prefs.masterMuted || prefs.sfxVolume <= 0) return 0;
  return base * prefs.sfxVolume;
}

/** Heavy mahogany auction gavel double-knock */
export function playGavelKnockSfx(): void {
  const gainLevel = effectiveSfxGain(0.32);
  if (gainLevel <= 0) return;
  const ctx = getCtx();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    for (const offset of [0, 0.16]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(165, now + offset);
      osc.frequency.exponentialRampToValueAtTime(52, now + offset + 0.09);
      gain.gain.setValueAtTime(0.0001, now + offset);
      gain.gain.linearRampToValueAtTime(gainLevel, now + offset + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.12);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.13);
    }
  } catch {
    // ignore autoplay errors
  }
}

/** Porcelain mask fracture + crystalline shatter cascade */
export function playPorcelainShatterSfx(): void {
  const gainLevel = effectiveSfxGain(0.28);
  if (gainLevel <= 0) return;
  const ctx = getCtx();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const freqs = [1840, 2420, 3180, 1490, 3890];
    freqs.forEach((f, idx) => {
      const t = now + idx * 0.025;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 0.72, t + 0.14);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(gainLevel * (0.7 - idx * 0.08), t + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.18);
    });
  } catch {
    // ignore
  }
}

/** Vintage typewriter mechanical clack */
export function playTypewriterClackSfx(): void {
  const gainLevel = effectiveSfxGain(0.16);
  if (gainLevel <= 0) return;
  const ctx = getCtx();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(920, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.025);
    gain.gain.setValueAtTime(gainLevel, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.03);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.035);
  } catch {
    // ignore
  }
}

/** Heavy rubber memory-redaction stamp thud */
export function playStampThudSfx(): void {
  const gainLevel = effectiveSfxGain(0.36);
  if (gainLevel <= 0) return;
  const ctx = getCtx();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.18);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainLevel, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24);
  } catch {
    // ignore
  }
}

/** Golden harmonic pulse chord when dual-layer blueprint locks at 90° */
export function playBlueprintLockSfx(): void {
  const gainLevel = effectiveSfxGain(0.22);
  if (gainLevel <= 0) return;
  const ctx = getCtx();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    for (const freq of [440, 554.37, 659.25, 880]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(gainLevel * 0.45, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.58);
    }
  } catch {
    // ignore
  }
}

export interface Platform4AudioController {
  setLayer: (layer: RealityLayer, enabled: boolean) => void;
  dispose: () => void;
}

/**
 * 3-tier diegetic Web Audio ambient engine for 《白昼溺亡于第四站台》:
 * - SURFACE_1998: 50Hz electrical hum + dry highpass air
 * - OVERLAP_DUAL: periodic dripping water + distant pipe knock
 * - DEEP_1968: lowpass muffled rumble + ... --- ... (SOS) pipe Morse code
 */
export function createPlatform4AmbientController(): Platform4AudioController {
  let activeLayer: RealityLayer = 'SURFACE_1998';
  let isEnabled = false;
  let humOsc: OscillatorNode | null = null;
  let humGain: GainNode | null = null;
  let intervalId: number | null = null;
  let morseStep = 0;

  const SOS_PATTERN = [1, 0, 1, 0, 1, 0, 0, 2, 0, 2, 0, 2, 0, 0, 1, 0, 1, 0, 1, 0, 0, 0];

  const stopNodes = () => {
    if (intervalId !== null) {
      window.clearInterval(intervalId);
      intervalId = null;
    }
    try {
      if (humOsc && humGain) {
        const osc = humOsc, gain = humGain;
        const now = osc.context.currentTime;
        gain.gain.cancelAndHoldAtTime(now);
        gain.gain.linearRampToValueAtTime(0, now + 0.05);
        osc.onended = () => { osc.disconnect(); gain.disconnect(); };
        osc.stop(now + 0.06);
      }
    } catch {
      // ignore
    }
    humOsc = null;
    humGain = null;
  };

  const triggerPulse = (freq: number, durationSec: number, gainMul: number) => {
    const prefs = getAudioPrefs();
    if (!isEnabled || prefs.masterMuted || prefs.ambientVolume <= 0) return;
    const ctx = getCtx();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.78, now + durationSec);
      const lvl = Math.min(0.18, prefs.ambientVolume * gainMul);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(lvl, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + durationSec + 0.02);
    } catch {
      // ignore
    }
  };

  const rebuild = () => {
    stopNodes();
    const prefs = getAudioPrefs();
    if (!isEnabled || prefs.masterMuted || prefs.ambientVolume <= 0) return;
    const ctx = getCtx();
    if (!ctx) return;
    try {
      humOsc = ctx.createOscillator();
      humGain = ctx.createGain();
      const lvl = Math.min(0.045, prefs.ambientVolume * (activeLayer === 'DEEP_1968' ? 0.14 : 0.07));
      humOsc.type = activeLayer === 'SURFACE_1998' ? 'sawtooth' : 'sine';
      humOsc.frequency.setValueAtTime(
        activeLayer === 'SURFACE_1998' ? 50 : activeLayer === 'OVERLAP_DUAL' ? 74 : 60,
        ctx.currentTime
      );
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(activeLayer === 'DEEP_1968' ? 120 : 210, ctx.currentTime);
      humGain.gain.setValueAtTime(0, ctx.currentTime);
      humGain.gain.linearRampToValueAtTime(lvl, ctx.currentTime + 0.12);
      humOsc.connect(filter);
      filter.connect(humGain);
      humGain.connect(ctx.destination);
      humOsc.start();

      if (activeLayer === 'OVERLAP_DUAL') {
        intervalId = window.setInterval(() => {
          triggerPulse(620 + Math.random() * 240, 0.09, 0.12);
        }, 1650);
      } else if (activeLayer === 'DEEP_1968') {
        morseStep = 0;
        intervalId = window.setInterval(() => {
          const code = SOS_PATTERN[morseStep % SOS_PATTERN.length];
          morseStep += 1;
          if (code === 1) triggerPulse(320, 0.08, 0.18);
          if (code === 2) triggerPulse(290, 0.22, 0.22);
        }, 280);
      }
    } catch {
      // ignore
    }
  };

  return {
    setLayer(layer: RealityLayer, enabled: boolean) {
      activeLayer = layer;
      isEnabled = enabled;
      rebuild();
    },
    dispose() {
      isEnabled = false;
      stopNodes();
    }
  };
}
