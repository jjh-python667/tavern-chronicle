import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Music, SlidersHorizontal, VolumeX } from 'lucide-react';
import { safeLocalGet, safeLocalSet } from '../utils/safeStorage';
import {
  AMBIENT_PRESET_LABELS,
  detectAmbientPreset,
  getAudioPrefs,
  installAudioGestureUnlock,
  subscribeAudioPrefs,
  type AmbientPreset
} from '../utils/audioMixer';
import { getEpicBgSettings, subscribeEpicBgSettings } from '../utils/epicBgPrefs';

const AmbientControlPopover = lazy(() => import('./AmbientControlPopover'));

interface AmbientControlProps {
  location: string;
  tension: string;
  campaignName: string;
}

export function AmbientControl({ location, tension, campaignName }: AmbientControlProps) {
  const [size, setSize] = useState(() => safeLocalGet('chronicle.reading') ?? 'standard');
  useEffect(() => {
    document.documentElement.dataset.reading = size;
    safeLocalSet('chronicle.reading', size);
  }, [size]);
  const [open, setOpen] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [preset, setPreset] = useState<AmbientPreset>('auto');
  const [audioPrefs, setAudioPrefs] = useState(() => getAudioPrefs());
  const [epicBg, setEpicBg] = useState(() => getEpicBgSettings());
  const boxRef = useRef<HTMLDivElement | null>(null);

  const effectivePreset =
    preset === 'auto' ? detectAmbientPreset(location, tension, campaignName) : preset;

  useEffect(() => {
    installAudioGestureUnlock();
    const unsubAudio = subscribeAudioPrefs((next) => setAudioPrefs(next));
    const unsubEpic = subscribeEpicBgSettings((next) => setEpicBg(next));
    return () => {
      unsubAudio();
      unsubEpic();
    };
  }, []);

  useEffect(() => {
    let active = true;
    if (enabled) {
      void import('../utils/ambientAudio').then((m) => {
        if (active) m.startAmbient(effectivePreset);
      });
    } else {
      void import('../utils/ambientAudio').then((m) => m.stopAmbient());
    }
    return () => {
      active = false;
    };
  }, [enabled, effectivePreset]);

  useEffect(() => {
    return () => {
      void import('../utils/ambientAudio').then((m) => m.stopAmbient());
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const activeVisual = enabled && !audioPrefs.masterMuted;

  return (
    <div className="relative" ref={boxRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] cursor-pointer shrink-0 ${
          audioPrefs.masterMuted
            ? 'border-[var(--danger)]/45 bg-[var(--danger)]/10 text-[var(--danger)]'
            : activeVisual
              ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-medium'
              : 'border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:border-[var(--accent)] hover:text-[var(--text-main)]'
        }`}
        title="音画设置：总静音 / 离线氛围音 / 桌内音效独立音量 / 动效骰盘"
      >
        {audioPrefs.masterMuted ? (
          <VolumeX className="w-3.5 h-3.5" />
        ) : activeVisual ? (
          <Music className="w-3.5 h-3.5" />
        ) : (
          <SlidersHorizontal className="w-3.5 h-3.5" />
        )}
        <span className="hidden md:inline">
          {audioPrefs.masterMuted ? '已静音' : activeVisual ? AMBIENT_PRESET_LABELS[effectivePreset] : '音画'}
        </span>
      </button>

      {open && (
        <Suspense fallback={null}>
          <AmbientControlPopover
            size={size}
            setSize={setSize}
            audioPrefs={audioPrefs}
            enabled={enabled}
            setEnabled={setEnabled}
            preset={preset}
            setPreset={setPreset}
            effectivePreset={effectivePreset}
            epicBg={epicBg}
          />
        </Suspense>
      )}
    </div>
  );
}
