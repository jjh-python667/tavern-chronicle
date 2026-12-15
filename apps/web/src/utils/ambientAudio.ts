import {
  getAudioPrefs,
  getEffectiveAmbientGain,
  getSharedAudioContext,
  setStoredAmbientVolume,
  subscribeAudioPrefs
} from './audioMixer';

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
    const target = getEffectiveAmbientGain() * MAX_AMBIENT_CEILING;
    activeGraph.master.gain.cancelScheduledValues(now);
    activeGraph.master.gain.setValueAtTime(activeGraph.master.gain.value, now);
    activeGraph.master.gain.linearRampToValueAtTime(target, now + 0.08);
  } catch {
    // ignore WebAudio scheduling errors
  }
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
    const targetGain = getEffectiveAmbientGain() * MAX_AMBIENT_CEILING;

    // Master warmth lowpass bus prevents ear-fatiguing sibilance & harsh upper harmonics
    const warmthBus = ctx.createBiquadFilter();
    warmthBus.type = 'lowpass';
    warmthBus.frequency.value =
      preset === 'arcane' ? 1650 : preset === 'storm' ? 1350 : preset === 'tavern' ? 1200 : 880;
    warmthBus.Q.value = 0.55;

    const master = ctx.createGain();
    master.gain.setValueAtTime(0, now);
    master.gain.linearRampToValueAtTime(targetGain, now + 0.9);
    warmthBus.connect(master);
    master.connect(ctx.destination);

    const sources: AudioScheduledSourceNode[] = [];
    const timers: number[] = [];

    // Seamless filtered warm noise bed
    const noise = ctx.createBufferSource();
    noise.buffer = createSeamlessWarmNoiseBuffer(ctx, 4.5);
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
      filter.frequency.value = 380;
      filter.Q.value = 0.8;
      noiseGain.gain.value = 0.3;
    }
    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(warmthBus);
    noise.start(now);
    sources.push(noise);

    // Subtle breathing harmonic drone (slow LFO modulation prevents listening fatigue)
    const droneBus = ctx.createGain();
    droneBus.gain.value = 1;
    const breathLfo = ctx.createOscillator();
    const breathDepth = ctx.createGain();
    breathLfo.type = 'sine';
    breathLfo.frequency.value = preset === 'tense' ? 0.16 : 0.09;
    breathDepth.gain.value = 0.18;
    breathLfo.connect(breathDepth);
    breathDepth.connect(droneBus.gain);
    breathLfo.start(now);
    sources.push(breathLfo);
    droneBus.connect(warmthBus);

    const droneFreqs =
      preset === 'arcane'
        ? [196, 293.66]
        : preset === 'tense'
          ? [65.41, 98.0]
          : preset === 'storm'
            ? [110, 164.81]
            : preset === 'train'
              ? [82.41]
              : [130.81, 196];

    for (const freq of droneFreqs) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      g.gain.value = preset === 'arcane' ? 0.085 : preset === 'tense' ? 0.12 : 0.065;
      osc.connect(g);
      g.connect(droneBus);
      osc.start(now);
      sources.push(osc);
    }

    // Soft rhythmic accents (smooth ADSR attack/release, routed through warmthBus)
    if (preset === 'train' || preset === 'arcane' || preset === 'tense') {
      const intervalMs = preset === 'train' ? 1050 : preset === 'arcane' ? 1850 : 1300;
      const timer = window.setInterval(() => {
        if (!activeGraph || activeGraph.ctx !== ctx || ctx.state !== 'running') return;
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
