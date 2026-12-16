import {
  AMBIENT_PRESET_LABELS,
  detectAmbientPreset,
  getAudioPrefs,
  getEffectiveAmbientGain,
  getSharedAudioContext,
  setStoredAmbientVolume,
  subscribeAudioPrefs,
  type AmbientPreset,
  type ConcreteAmbientPreset
} from './audioMixer';

export { AMBIENT_PRESET_LABELS, detectAmbientPreset, type AmbientPreset, type ConcreteAmbientPreset };

interface ActiveGraph {
  ctx: AudioContext;
  master: GainNode;
  warmthBus: BiquadFilterNode;
  sources: Array<AudioScheduledSourceNode>;
  timers: number[];
  preset: ConcreteAmbientPreset;
}

const MAX_AMBIENT_CEILING = 0.2;
let activeGraph: ActiveGraph | null = null;
let prefsSubscribed = false;

function ensurePrefsSync(): void {
  if (prefsSubscribed) return;
  prefsSubscribed = true;
  subscribeAudioPrefs(() => {
    applyLiveAmbientGain();
  });
}

function applyLiveAmbientGain(): void {
  if (!activeGraph) return;
  try {
    const now = activeGraph.ctx.currentTime;
    const raw = getEffectiveAmbientGain() * MAX_AMBIENT_CEILING;
    const target = raw <= 0.0001 ? 0 : raw;
    activeGraph.master.gain.cancelScheduledValues(now);
    activeGraph.master.gain.setValueAtTime(activeGraph.master.gain.value, now);
    activeGraph.master.gain.linearRampToValueAtTime(target, now + 0.08);
  } catch {
    // ignore WebAudio scheduling errors
  }
}

/**
 * Generates a short organic hearth-ember crackle impulse buffer (click-free windowed pop).
 */
function createCrackleImpulseBuffer(ctx: AudioContext): AudioBuffer {
  const len = Math.max(64, Math.floor(ctx.sampleRate * 0.022));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const ch = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) {
    const t = i / len;
    const attack = Math.min(1, t * 18);
    const decay = Math.pow(1 - t, 3.6);
    ch[i] = (Math.random() * 2 - 1) * attack * decay;
  }
  return buffer;
}

/**
 * Generates a warm brown-pink noise loop with a cosine crossfade at the wrap boundary
 * so looping never produces periodic clicks or pops.
 */
function createSeamlessWarmNoiseBuffer(ctx: AudioContext, seconds = 4): AudioBuffer {
  const length = Math.max(1024, Math.floor(ctx.sampleRate * seconds));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  const fadeSamples = Math.min(Math.floor(ctx.sampleRate * 0.22), Math.floor(length / 6));

  let last = 0;
  const raw = new Float32Array(length + fadeSamples);
  for (let i = 0; i < raw.length; i++) {
    const white = Math.random() * 2 - 1;
    last = (last + 0.025 * white) / 1.025;
    raw[i] = Math.max(-0.9, Math.min(0.9, last * 2.8));
  }

  for (let i = 0; i < length; i++) {
    data[i] = raw[i];
  }
  // Equal-power crossfade overlap tail into head for a completely click-free loop
  for (let i = 0; i < fadeSamples; i++) {
    const t = i / fadeSamples;
    const fadeIn = Math.sin(t * Math.PI * 0.5);
    const fadeOut = Math.cos(t * Math.PI * 0.5);
    data[i] = raw[i] * fadeIn + raw[length + i] * fadeOut;
  }

  return buffer;
}

function teardownGraph(g: ActiveGraph): void {
  for (const t of g.timers) window.clearInterval(t);
  try {
    const now = g.ctx.currentTime;
    g.master.gain.cancelScheduledValues(now);
    g.master.gain.setValueAtTime(g.master.gain.value, now);
    g.master.gain.linearRampToValueAtTime(0, now + 0.34);
    window.setTimeout(() => {
      for (const s of g.sources) {
        try {
          s.stop();
        } catch {
          // already stopped
        }
      }
      try {
        g.master.disconnect();
        g.warmthBus.disconnect();
      } catch {
        // already disconnected
      }
    }, 420);
  } catch {
    // ignore WebAudio teardown issues
  }
}

export function stopAmbient(): void {
  if (!activeGraph) return;
  const g = activeGraph;
  activeGraph = null;
  teardownGraph(g);
}

export function setAmbientVolume(volume: number): void {
  setStoredAmbientVolume(volume);
}

export function getAmbientVolume(): number {
  return getAudioPrefs().ambientVolume;
}

export function isAmbientRunning(): boolean {
  return activeGraph !== null;
}

export function startAmbient(preset: ConcreteAmbientPreset, volume?: number): boolean {
  if (typeof window === 'undefined') return false;
  ensurePrefsSync();
  if (volume !== undefined) {
    setStoredAmbientVolume(volume);
  }

  if (activeGraph && activeGraph.preset === preset) {
    applyLiveAmbientGain();
    return true;
  }
  stopAmbient();

  const ctx = getSharedAudioContext(true);
  if (!ctx) return false;

  try {
    const now = ctx.currentTime;
    const rawTarget = getEffectiveAmbientGain() * MAX_AMBIENT_CEILING;
    const targetGain = rawTarget <= 0.0001 ? 0 : rawTarget;

    // Master warmth lowpass bus prevents ear-fatiguing sibilance & harsh upper harmonics
    const warmthBus = ctx.createBiquadFilter();
    warmthBus.type = 'lowpass';
    warmthBus.frequency.value =
      preset === 'arcane' ? 1750 : preset === 'storm' ? 1400 : preset === 'tavern' ? 1320 : 920;
    warmthBus.Q.value = 0.55;

    const master = ctx.createGain();
    master.gain.setValueAtTime(0, now);
    master.gain.linearRampToValueAtTime(targetGain, now + 0.9);
    warmthBus.connect(master);
    master.connect(ctx.destination);

    const sources: AudioScheduledSourceNode[] = [];
    const timers: number[] = [];

    // Seamless filtered warm noise bed
    const warmNoiseBuf = createSeamlessWarmNoiseBuffer(ctx, 4.5);
    const noise = ctx.createBufferSource();
    noise.buffer = warmNoiseBuf;
    noise.loop = true;

    const filter = ctx.createBiquadFilter();
    const noiseGain = ctx.createGain();
    if (preset === 'storm') {
      filter.type = 'bandpass';
      filter.frequency.value = 520;
      filter.Q.value = 0.55;
      noiseGain.gain.value = 0.52;
    } else if (preset === 'train') {
      filter.type = 'lowpass';
      filter.frequency.value = 300;
      noiseGain.gain.value = 0.58;
    } else if (preset === 'arcane') {
      filter.type = 'bandpass';
      filter.frequency.value = 720;
      filter.Q.value = 1.1;
      noiseGain.gain.value = 0.14;
    } else if (preset === 'tense') {
      filter.type = 'lowpass';
      filter.frequency.value = 190;
      noiseGain.gain.value = 0.38;
    } else {
      filter.type = 'bandpass';
      filter.frequency.value = 360;
      filter.Q.value = 0.78;
      noiseGain.gain.value = 0.28;
    }
    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(warmthBus);
    noise.start(now);
    sources.push(noise);

    // Subtle low hearth rumble bed for cozy tavern / stormy indoor hearth scenes
    if (preset === 'tavern' || preset === 'storm') {
      const rumble = ctx.createBufferSource();
      rumble.buffer = warmNoiseBuf;
      rumble.loop = true;
      const rumbleFilter = ctx.createBiquadFilter();
      rumbleFilter.type = 'lowpass';
      rumbleFilter.frequency.value = 135;
      rumbleFilter.Q.value = 0.65;
      const rumbleGain = ctx.createGain();
      rumbleGain.gain.value = preset === 'tavern' ? 0.24 : 0.13;
      rumble.connect(rumbleFilter);
      rumbleFilter.connect(rumbleGain);
      rumbleGain.connect(warmthBus);
      rumble.start(now);
      sources.push(rumble);
    }

    // Warm multi-voice breathing harmonic pad (gentle detuning + pad lowpass prevents listening fatigue)
    const padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.value = preset === 'arcane' ? 860 : preset === 'tense' ? 420 : 620;
    padFilter.Q.value = 0.5;

    const droneBus = ctx.createGain();
    droneBus.gain.value = 1;
    const breathLfo = ctx.createOscillator();
    const breathDepth = ctx.createGain();
    breathLfo.type = 'sine';
    breathLfo.frequency.value = preset === 'tense' ? 0.15 : 0.085;
    breathDepth.gain.value = 0.2;
    breathLfo.connect(breathDepth);
    breathDepth.connect(droneBus.gain);
    breathLfo.start(now);
    sources.push(breathLfo);

    padFilter.connect(droneBus);
    droneBus.connect(warmthBus);

    const padVoices: Array<{ freq: number; detuneHz: number; level: number; type: OscillatorType }> =
      preset === 'arcane'
        ? [
            { freq: 196, detuneHz: -0.25, level: 0.075, type: 'sine' },
            { freq: 293.66, detuneHz: 0.3, level: 0.06, type: 'triangle' },
            { freq: 369.99, detuneHz: -0.2, level: 0.032, type: 'sine' }
          ]
        : preset === 'tense'
          ? [
              { freq: 65.41, detuneHz: -0.18, level: 0.105, type: 'sine' },
              { freq: 98.0, detuneHz: 0.22, level: 0.085, type: 'triangle' },
              { freq: 155.56, detuneHz: -0.15, level: 0.032, type: 'sine' }
            ]
          : preset === 'storm'
            ? [
                { freq: 110, detuneHz: -0.22, level: 0.068, type: 'sine' },
                { freq: 164.81, detuneHz: 0.26, level: 0.052, type: 'triangle' },
                { freq: 246.94, detuneHz: -0.18, level: 0.026, type: 'sine' }
              ]
            : preset === 'train'
              ? [
                  { freq: 82.41, detuneHz: -0.16, level: 0.072, type: 'sine' },
                  { freq: 123.47, detuneHz: 0.2, level: 0.044, type: 'triangle' }
                ]
              : [
                  // Cozy warm tavern hearth fifth + ninth pad
                  { freq: 130.81, detuneHz: -0.24, level: 0.072, type: 'sine' },
                  { freq: 196.0, detuneHz: 0.28, level: 0.056, type: 'triangle' },
                  { freq: 293.66, detuneHz: -0.2, level: 0.028, type: 'sine' }
                ];

    for (const voice of padVoices) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = voice.type;
      osc.frequency.value = voice.freq + voice.detuneHz;
      g.gain.value = voice.level;
      osc.connect(g);
      g.connect(padFilter);
      osc.start(now);
      sources.push(osc);
    }

    // Subtle procedural hearth-fire crackle texture for warm indoor scenes (routed via warmthBus -> master)
    if (preset === 'tavern' || preset === 'storm') {
      const crackleBuf = createCrackleImpulseBuffer(ctx);
      const crackleInterval = preset === 'tavern' ? 390 : 720;
      const crackleTimer = window.setInterval(() => {
        if (!activeGraph || activeGraph.ctx !== ctx || ctx.state !== 'running' || getEffectiveAmbientGain() <= 0.0001) {
          return;
        }
        const chance = preset === 'tavern' ? 0.68 : 0.42;
        if (Math.random() > chance) return;
        const burstCount = Math.random() < 0.34 ? 2 : 1;
        const baseNow = ctx.currentTime;
        for (let b = 0; b < burstCount; b++) {
          const offset = b * (0.045 + Math.random() * 0.12) + Math.random() * 0.14;
          const src = ctx.createBufferSource();
          src.buffer = crackleBuf;
          const bp = ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.value = 1150 + Math.random() * 1350;
          bp.Q.value = 2.4 + Math.random() * 1.8;
          const g = ctx.createGain();
          const peak = (preset === 'tavern' ? 0.055 : 0.032) * (0.55 + Math.random() * 0.9);
          g.gain.setValueAtTime(0.0001, baseNow + offset);
          g.gain.linearRampToValueAtTime(peak, baseNow + offset + 0.003);
          g.gain.exponentialRampToValueAtTime(0.0001, baseNow + offset + 0.022);
          src.connect(bp);
          bp.connect(g);
          g.connect(warmthBus);
          src.start(baseNow + offset);
        }
      }, crackleInterval);
      timers.push(crackleTimer);
    }

    // Soft rhythmic accents (smooth ADSR attack/release, routed through warmthBus)
    if (preset === 'train' || preset === 'arcane' || preset === 'tense') {
      const intervalMs = preset === 'train' ? 1050 : preset === 'arcane' ? 1850 : 1300;
      const timer = window.setInterval(() => {
        if (!activeGraph || activeGraph.ctx !== ctx || ctx.state !== 'running' || getEffectiveAmbientGain() <= 0.0001) {
          return;
        }
        const t0 = ctx.currentTime;
        const hit = (delay: number, freq: number, dur: number, peak: number) => {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = preset === 'arcane' ? 'sine' : 'triangle';
          osc.frequency.setValueAtTime(freq, t0 + delay);
          osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq * 0.68), t0 + delay + dur);
          g.gain.setValueAtTime(0.0001, t0 + delay);
          g.gain.linearRampToValueAtTime(peak, t0 + delay + 0.032);
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + delay + dur);
          osc.connect(g);
          g.connect(warmthBus);
          osc.start(t0 + delay);
          osc.stop(t0 + delay + dur + 0.03);
        };
        if (preset === 'train') {
          hit(0, 108, 0.11, 0.16);
          hit(0.2, 90, 0.11, 0.12);
        } else if (preset === 'arcane') {
          hit(0, 587.33, 0.28, 0.055);
        } else {
          hit(0, 68, 0.22, 0.2);
          hit(0.26, 58, 0.24, 0.14);
        }
      }, intervalMs);
      timers.push(timer);
    }

    activeGraph = { ctx, master, warmthBus, sources, timers, preset };
    return true;
  } catch {
    return false;
  }
}
