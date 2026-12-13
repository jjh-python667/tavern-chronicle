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
  if (/学院|钟楼|秘法|遗迹|地城|祭坛|星坠|符文/.test(corpus)) return 'arcane';
  if (/暴雨|雨夜|暴风雪|庄园|门厅|雷|实验楼|宿舍/.test(corpus)) return 'storm';
  return 'tavern';
}

interface ActiveGraph {
  ctx: AudioContext;
  master: GainNode;
  sources: Array<AudioScheduledSourceNode>;
  timers: number[];
  preset: ConcreteAmbientPreset;
}

let activeGraph: ActiveGraph | null = null;
let currentVolume = 0.25;

function createNoiseBuffer(ctx: AudioContext, seconds = 3): AudioBuffer {
  const length = ctx.sampleRate * seconds;
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    // Soft brown-pink noise for rain/wind/train bed
    last = (last + 0.03 * white) / 1.03;
    data[i] = last * 3.2;
  }
  return buffer;
}

export function stopAmbient(): void {
  if (!activeGraph) return;
  const g = activeGraph;
  activeGraph = null;
  for (const t of g.timers) window.clearInterval(t);
  try {
    const now = g.ctx.currentTime;
    g.master.gain.cancelScheduledValues(now);
    g.master.gain.setTargetAtTime(0.0001, now, 0.12);
    window.setTimeout(() => {
      for (const s of g.sources) {
        try {
          s.stop();
        } catch {
          // already stopped
        }
      }
      g.ctx.close().catch(() => {});
    }, 400);
  } catch {
    // ignore WebAudio teardown issues
  }
}

export function setAmbientVolume(volume: number): void {
  currentVolume = Math.max(0.02, Math.min(1, volume));
  if (activeGraph) {
    try {
      activeGraph.master.gain.setTargetAtTime(currentVolume * 0.22, activeGraph.ctx.currentTime, 0.08);
    } catch {
      // ignore
    }
  }
}

export function getAmbientVolume(): number {
  return currentVolume;
}

export function isAmbientRunning(): boolean {
  return activeGraph !== null;
}

export function startAmbient(preset: ConcreteAmbientPreset, volume = currentVolume): boolean {
  if (typeof window === 'undefined') return false;
  currentVolume = Math.max(0.02, Math.min(1, volume));
  if (activeGraph && activeGraph.preset === preset) {
    setAmbientVolume(currentVolume);
    return true;
  }
  stopAmbient();

  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return false;

  try {
    const ctx = new Ctor();
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, ctx.currentTime);
    master.gain.exponentialRampToValueAtTime(currentVolume * 0.22, ctx.currentTime + 0.6);
    master.connect(ctx.destination);

    const sources: AudioScheduledSourceNode[] = [];
    const timers: number[] = [];

    // Filtered noise bed (rain / wind / train / hearth)
    const noise = ctx.createBufferSource();
    noise.buffer = createNoiseBuffer(ctx, 4);
    noise.loop = true;
    const filter = ctx.createBiquadFilter();
    const noiseGain = ctx.createGain();

    if (preset === 'storm') {
      filter.type = 'bandpass';
      filter.frequency.value = 620;
      filter.Q.value = 0.6;
      noiseGain.gain.value = 0.65;
    } else if (preset === 'train') {
      filter.type = 'lowpass';
      filter.frequency.value = 340;
      noiseGain.gain.value = 0.7;
    } else if (preset === 'arcane') {
      filter.type = 'bandpass';
      filter.frequency.value = 900;
      filter.Q.value = 1.4;
      noiseGain.gain.value = 0.18;
    } else if (preset === 'tense') {
      filter.type = 'lowpass';
      filter.frequency.value = 220;
      noiseGain.gain.value = 0.45;
    } else {
      filter.type = 'bandpass';
      filter.frequency.value = 460;
      filter.Q.value = 0.9;
      noiseGain.gain.value = 0.35;
    }
    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(master);
    noise.start();
    sources.push(noise);

    // Subtle harmonic drone
    const droneFreqs =
      preset === 'arcane'
        ? [220, 329.63]
        : preset === 'tense'
          ? [65.41, 98.0]
          : preset === 'storm'
            ? [110, 164.81]
            : preset === 'train'
              ? [82.41]
              : [146.83, 220];

    for (const freq of droneFreqs) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = preset === 'tense' ? 'triangle' : 'sine';
      osc.frequency.value = freq;
      g.gain.value = preset === 'arcane' ? 0.12 : preset === 'tense' ? 0.18 : 0.08;
      osc.connect(g);
      g.connect(master);
      osc.start();
      sources.push(osc);
    }

    // Gentle rhythmic accents (train rails / arcane clock / tense pulse)
    if (preset === 'train' || preset === 'arcane' || preset === 'tense') {
      const intervalMs = preset === 'train' ? 950 : preset === 'arcane' ? 1400 : 1150;
      const timer = window.setInterval(() => {
        if (!activeGraph || activeGraph.ctx !== ctx) return;
        const now = ctx.currentTime;
        const hit = (delay: number, freq: number, dur: number, peak: number) => {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = preset === 'arcane' ? 'sine' : 'triangle';
          osc.frequency.setValueAtTime(freq, now + delay);
          osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq * 0.6), now + delay + dur);
          g.gain.setValueAtTime(0.0001, now + delay);
          g.gain.exponentialRampToValueAtTime(peak, now + delay + 0.015);
          g.gain.exponentialRampToValueAtTime(0.0001, now + delay + dur);
          osc.connect(g);
          g.connect(master);
          osc.start(now + delay);
          osc.stop(now + delay + dur + 0.02);
        };
        if (preset === 'train') {
          hit(0, 115, 0.09, 0.24);
          hit(0.18, 95, 0.09, 0.18);
        } else if (preset === 'arcane') {
          hit(0, 880, 0.16, 0.08);
        } else {
          hit(0, 72, 0.18, 0.3);
          hit(0.22, 62, 0.2, 0.22);
        }
      }, intervalMs);
      timers.push(timer);
    }

    activeGraph = { ctx, master, sources, timers, preset };
    return true;
  } catch {
    return false;
  }
}
