import { useEffect, useRef, useState } from 'react';
import { Music, Volume2, VolumeX } from 'lucide-react';
import {
  AMBIENT_PRESET_LABELS,
  detectAmbientPreset,
  getAmbientVolume,
  setAmbientVolume,
  startAmbient,
  stopAmbient,
  type AmbientPreset
} from '../utils/ambientAudio';

interface AmbientControlProps {
  location: string;
  tension: string;
  campaignName: string;
}

export function AmbientControl({ location, tension, campaignName }: AmbientControlProps) {
  const [open, setOpen] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [preset, setPreset] = useState<AmbientPreset>('auto');
  const [volume, setVolume] = useState(() => getAmbientVolume());
  const boxRef = useRef<HTMLDivElement | null>(null);

  const effectivePreset =
    preset === 'auto' ? detectAmbientPreset(location, tension, campaignName) : preset;

  useEffect(() => {
    if (enabled) {
      startAmbient(effectivePreset, volume);
    } else {
      stopAmbient();
    }
  }, [enabled, effectivePreset]);

  useEffect(() => {
    return () => {
      stopAmbient();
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

  return (
    <div className="relative" ref={boxRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] cursor-pointer ${
          enabled
            ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-medium'
            : 'border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:border-[var(--accent)] hover:text-[var(--text-main)]'
        }`}
        title="离线场景氛围环境音（纯本地合成，无需外网）"
      >
        <Music className="w-3.5 h-3.5" />
        <span className="hidden md:inline">{enabled ? AMBIENT_PRESET_LABELS[effectivePreset] : '氛围音'}</span>
      </button>

      {open && (
        <div className="absolute right-0 mt-1.5 w-60 rounded-xl border border-[var(--border)] bg-[var(--bg-panel)] shadow-2xl p-3 text-xs space-y-2.5 z-40">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-[var(--text-main)]">场景氛围音（离线合成）</span>
            <button
              type="button"
              onClick={() => setEnabled((v) => !v)}
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold cursor-pointer ${
                enabled
                  ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                  : 'border border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--text-muted)]'
              }`}
            >
              {enabled ? '播放中' : '已关闭'}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1">
            {(Object.keys(AMBIENT_PRESET_LABELS) as AmbientPreset[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setPreset(key);
                  if (!enabled) setEnabled(true);
                }}
                className={`px-2 py-1 rounded-md border text-[11px] text-left cursor-pointer truncate ${
                  preset === key
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-medium'
                    : 'border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
                }`}
              >
                {AMBIENT_PRESET_LABELS[key]}
              </button>
            ))}
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
              <span className="inline-flex items-center gap-1">
                {enabled ? <Volume2 className="w-3 h-3 text-[var(--accent)]" /> : <VolumeX className="w-3 h-3" />}
                音量
              </span>
              <span className="font-mono">{Math.round(volume * 100)}%</span>
            </div>
            <input
              type="range"
              min={5}
              max={100}
              value={Math.round(volume * 100)}
              onChange={(e) => {
                const next = Number(e.target.value) / 100;
                setVolume(next);
                setAmbientVolume(next);
              }}
              className="w-full accent-[var(--accent)] cursor-pointer"
            />
          </div>
          <div className="text-[10px] text-[var(--text-muted)] leading-snug">
            当前自动匹配：{AMBIENT_PRESET_LABELS[effectivePreset]}
          </div>
        </div>
      )}
    </div>
  );
}
