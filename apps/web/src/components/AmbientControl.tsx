import { useEffect, useRef, useState } from 'react';
import { Clapperboard, Dices, Music, SlidersHorizontal, Sparkles, Volume2, VolumeX, Wind } from 'lucide-react';
import { safeLocalGet, safeLocalSet } from '../utils/safeStorage';
import { useAppStore } from '../store/useAppStore';
import {
  AMBIENT_PRESET_LABELS,
  detectAmbientPreset,
  getAudioPrefs,
  installAudioGestureUnlock,
  setMasterMuted,
  setStoredAmbientVolume,
  subscribeAudioPrefs,
  type AmbientPreset
} from '../utils/audioMixer';
import {
  EPIC_BG_INTENSITY_LABELS,
  EPIC_BG_MOOD_LABELS,
  getEpicBgSettings,
  setEpicBgEnabled,
  setEpicBgIntensity,
  setEpicBgMood,
  subscribeEpicBgSettings,
  type EpicBgIntensity,
  type EpicBgMood
} from '../utils/epicBgPrefs';
import { playUiSoftTapSfx, setSfxVolume } from '../utils/sfx';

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
        <div className="absolute right-0 mt-1.5 max-h-[calc(var(--app-vvh,100dvh)-9rem)] overflow-y-auto w-68 max-w-[calc(100vw-1rem)] rounded-xl border border-[var(--border)] bg-[var(--bg-panel)] shadow-2xl p-3 text-xs space-y-3 z-40">
          <div className="flex items-center gap-1" role="group" aria-label="阅读字号">
            <span className="mr-auto">阅读字号</span>
            {[['compact', '紧凑', 'A-'], ['standard', '标准', 'A'], ['large', '舒适大字', 'A+']].map(([id, label, glyph]) =>
              <button key={id} type="button" title={label} aria-pressed={size === id} onClick={() => setSize(id)}
                className="rounded-lg px-3 py-2 bg-[var(--bg-elevated)] aria-pressed:bg-[var(--accent-soft)] aria-pressed:text-[var(--accent)]">{glyph}</button>
            )}
          </div>
          {/* Master Mute Header */}
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border)]">
            <span className="font-semibold text-[var(--text-main)]">声画与音量控制</span>
            <button
              type="button"
              onClick={() => setMasterMuted(!audioPrefs.masterMuted)}
              aria-pressed={audioPrefs.masterMuted}
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                audioPrefs.masterMuted
                  ? 'bg-[var(--danger)] text-white'
                  : 'border border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
              }`}
            >
              {audioPrefs.masterMuted ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
              <span>{audioPrefs.masterMuted ? '已总静音' : '总静音'}</span>
            </button>
          </div>

          {/* Independent Volume Sliders */}
          <div className={`space-y-2.5 pb-2.5 border-b border-[var(--border)] ${audioPrefs.masterMuted ? 'opacity-50' : ''}`}>
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                <span>氛围音音量</span>
                <span className="font-mono">{Math.round(audioPrefs.ambientVolume * 100)}%</span>
              </div>
              <input
                type="range"
                aria-label="氛围音音量"
                min={0}
                max={100}
                value={Math.round(audioPrefs.ambientVolume * 100)}
                onChange={(e) => {
                  const next = Number(e.target.value) / 100;
                  setStoredAmbientVolume(next);
                  if (audioPrefs.masterMuted && next > 0) setMasterMuted(false);
                }}
                className="w-full accent-[var(--accent)] cursor-pointer"
              />
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                <span>桌内音效音量</span>
                <span className="font-mono">{sfxEnabled ? `${Math.round(audioPrefs.sfxVolume * 100)}%` : '已关'}</span>
              </div>
              <input
                type="range"
                aria-label="桌内音效音量"
                min={0}
                max={100}
                value={sfxEnabled ? Math.round(audioPrefs.sfxVolume * 100) : 0}
                onChange={(e) => {
                  const next = Number(e.target.value) / 100;
                  if (!sfxEnabled && next > 0) toggleSfx();
                  setSfxVolume(next);
                  if (audioPrefs.masterMuted && next > 0) setMasterMuted(false);
                }}
                onPointerUp={() => playUiSoftTapSfx()}
                className="w-full accent-[var(--accent)] cursor-pointer"
              />
            </div>
          </div>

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
                <span>{sfxEnabled ? '音效开启' : '音效关闭'}</span>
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
                onClick={() => {
                  if (!enabled && audioPrefs.masterMuted) setMasterMuted(false);
                  setEnabled((v) => !v);
                }}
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
                    if (audioPrefs.masterMuted) setMasterMuted(false);
                    if (!enabled) setEnabled(true);
                  }}
                  className={`px-2 py-1.5 rounded-md border text-[11px] text-left cursor-pointer truncate ${
                    preset === key
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-medium'
                      : 'border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
                  }`}
                >
                  {AMBIENT_PRESET_LABELS[key]}
                </button>
              ))}
            </div>

            <div className="text-[10px] text-[var(--text-muted)] leading-relaxed">
              柔化离线 Web Audio 合成，无需外部音频文件；音量与静音偏好自动保存。
            </div>
          </div>

          {/* Dynamic Stage Atmosphere Controls */}
          <div className="space-y-2 pt-2.5 border-t border-[var(--border)]">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-[var(--text-main)] inline-flex items-center gap-1.5">
                <Wind className="w-3.5 h-3.5 text-[var(--accent)]" />
                动态剧场氛围
              </span>
              <button
                type="button"
                aria-pressed={epicBg.enabled}
                onClick={() => setEpicBgEnabled(!epicBg.enabled)}
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold cursor-pointer ${
                  epicBg.enabled
                    ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                    : 'border border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--text-muted)]'
                }`}
              >
                {epicBg.enabled ? '已开启' : '静景'}
              </button>
            </div>
            <select
              aria-label="动态背景氛围"
              value={epicBg.mood}
              onChange={(e) => setEpicBgMood(e.target.value as EpicBgMood)}
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-2 py-1.5 text-[11px] text-[var(--text-main)]"
            >
              {(Object.keys(EPIC_BG_MOOD_LABELS) as EpicBgMood[]).map((k) => (
                <option key={k} value={k}>
                  {EPIC_BG_MOOD_LABELS[k]}
                </option>
              ))}
            </select>
            <div className="grid grid-cols-3 gap-1" role="group" aria-label="氛围粒子浓度">
              {(['soft', 'standard', 'vivid'] as EpicBgIntensity[]).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  aria-pressed={epicBg.intensity === lvl}
                  onClick={() => setEpicBgIntensity(lvl)}
                  className={`py-1 rounded-md border text-[11px] cursor-pointer ${
                    epicBg.intensity === lvl
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                      : 'border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--text-muted)]'
                  }`}
                >
                  {EPIC_BG_INTENSITY_LABELS[lvl]}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
