import { useEffect, useRef, useState } from 'react';
import { Clapperboard, Dices, Music, SlidersHorizontal, Sparkles, Volume2, VolumeX } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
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
  const {
    sfxEnabled,
    diceAnimEnabled,
    vfxEnabled,
    cutsceneEnabled,
    toggleSfx,
    toggleDiceAnim,
    toggleVfx,
    toggleCutscene
  } = useAppStore();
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
        className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] cursor-pointer shrink-0 ${
          enabled
            ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-medium'
            : 'border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:border-[var(--accent)] hover:text-[var(--text-main)]'
        }`}
        title="音画设置：离线氛围音 / 掷骰音效 / 全桌动效骰盘"
      >
        {enabled ? <Music className="w-3.5 h-3.5" /> : <SlidersHorizontal className="w-3.5 h-3.5" />}
        <span className="hidden md:inline">{enabled ? AMBIENT_PRESET_LABELS[effectivePreset] : '音画'}</span>
      </button>

      {open && (
        <div className="absolute right-0 mt-1.5 w-64 rounded-xl border border-[var(--border)] bg-[var(--bg-panel)] shadow-2xl p-3 text-xs space-y-3 z-40">
          {/* Quick Table AV Switches */}
          <div className="space-y-1.5 pb-2.5 border-b border-[var(--border)]">
            <div className="text-[11px] font-semibold text-[var(--text-muted)]">史诗演出与桌面反馈</div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={toggleCutscene}
                aria-pressed={cutsceneEnabled}
                className={`px-2 py-1.5 rounded-lg border text-[11px] inline-flex items-center justify-center gap-1 cursor-pointer ${
                  cutsceneEnabled
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-medium'
                    : 'border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--text-muted)]'
                }`}
              >
                <Clapperboard className="w-3.5 h-3.5" />
                <span>过场动画</span>
              </button>
              <button
                type="button"
                onClick={toggleVfx}
                aria-pressed={vfxEnabled}
                className={`px-2 py-1.5 rounded-lg border text-[11px] inline-flex items-center justify-center gap-1 cursor-pointer ${
                  vfxEnabled
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-medium'
                    : 'border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--text-muted)]'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>粒子特效</span>
              </button>
              <button
                type="button"
                onClick={toggleDiceAnim}
                aria-pressed={diceAnimEnabled}
                className={`px-2 py-1.5 rounded-lg border text-[11px] inline-flex items-center justify-center gap-1 cursor-pointer ${
                  diceAnimEnabled
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-medium'
                    : 'border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--text-muted)]'
                }`}
              >
                <Dices className="w-3.5 h-3.5" />
                <span>动效骰盘</span>
              </button>
              <button
                type="button"
                onClick={toggleSfx}
                aria-pressed={sfxEnabled}
                className={`px-2 py-1.5 rounded-lg border text-[11px] inline-flex items-center justify-center gap-1 cursor-pointer ${
                  sfxEnabled
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-medium'
                    : 'border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--text-muted)]'
                }`}
              >
                {sfxEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                <span>{sfxEnabled ? '音效开启' : '音效静音'}</span>
              </button>
            </div>
          </div>

          {/* Offline Ambient Soundscape */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-[var(--text-main)] inline-flex items-center gap-1.5">
                <Music className="w-3.5 h-3.5 text-[var(--accent)]" />
                场景氛围音
              </span>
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
                <span>氛围音量</span>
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
        </div>
      )}
    </div>
  );
}
