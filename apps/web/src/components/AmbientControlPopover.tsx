import { ATMOSPHERE_PRESET_META, MOTION_QUALITY_META, type MotionQuality } from '@tavern/core/browser';
import { Clapperboard, Dices, Music, Sparkles, Volume2, VolumeX, Wind } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import {
  AMBIENT_PRESET_LABELS,
  setMasterMuted,
  setStoredAmbientVolume,
  type AudioMixerPrefs,
  type AmbientPreset
} from '../utils/audioMixer';
import {
  EPIC_BG_INTENSITY_LABELS,
  setEpicBgIntensity,
  setEpicBgMood,
  setMotionQuality,
  type EpicBgIntensity,
  type EpicBgMood,
  type EpicBgSettings
} from '../utils/epicBgPrefs';
import { playUiSoftTapSfx, setSfxVolume } from '../utils/sfx';

const EPIC_BG_MOOD_LABELS: Record<EpicBgMood, string> = {
  auto: '自动跟随当前场景',
  warm_rain_dust: ATMOSPHERE_PRESET_META.warm_rain_dust.label,
  cold_fog_flicker: ATMOSPHERE_PRESET_META.cold_fog_flicker.label,
  steam_drift: ATMOSPHERE_PRESET_META.steam_drift.label,
  torch_embers: ATMOSPHERE_PRESET_META.torch_embers.label,
  stardust_motes: ATMOSPHERE_PRESET_META.stardust_motes.label,
  manor_storm: ATMOSPHERE_PRESET_META.manor_storm.label,
  orpheus_abyss: ATMOSPHERE_PRESET_META.orpheus_abyss.label,
  celadon_rain: ATMOSPHERE_PRESET_META.celadon_rain.label,
  lighthouse_gale: ATMOSPHERE_PRESET_META.lighthouse_gale.label,
  firefly_glade: ATMOSPHERE_PRESET_META.firefly_glade.label,
  sky_wind_gold: ATMOSPHERE_PRESET_META.sky_wind_gold.label
};

const LEGACY_BG_MOOD_OPTIONS: ReadonlyArray<readonly [string, string]> = [
  ['arcane', '秘法星轨 · 符文奥能'],
  ['embers', '炉火余烬 · 遗迹篝火'],
  ['fireflies', '林间萤火 · 翡翠夏夜'],
  ['sky_wind', '云海晚风 · 流金暮霞'],
  ['rain_storm', '暴雨古宅 · 雷鸣微光'],
  ['rain_crimson', '诡夜红灯 · 细雨校园'],
  ['rain_celadon', '江南烟雨 · 青瓷灯笼'],
  ['lighthouse_rain', '灯塔狂澜 · 探照光束'],
  ['snow', '暴风飞雪 · 寒夜霜星'],
  ['stardust', '星尘剧场 · 鎏金微尘']
];

interface AmbientControlPopoverProps {
  size: string;
  setSize: (next: string) => void;
  audioPrefs: AudioMixerPrefs;
  enabled: boolean;
  setEnabled: React.Dispatch<React.SetStateAction<boolean>>;
  preset: AmbientPreset;
  setPreset: (next: AmbientPreset) => void;
  effectivePreset: Exclude<AmbientPreset, 'auto'>;
  epicBg: EpicBgSettings;
}

export default function AmbientControlPopover({
  size,
  setSize,
  audioPrefs,
  enabled,
  setEnabled,
  preset,
  setPreset,
  effectivePreset,
  epicBg
}: AmbientControlPopoverProps) {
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

  return (
    <div className="absolute right-0 mt-1.5 max-h-[calc(var(--app-vvh,100dvh)-9rem)] overflow-y-auto w-68 max-w-[calc(100vw-1rem)] rounded-xl border border-[var(--border)] bg-[var(--bg-panel)] shadow-2xl p-3 text-xs space-y-3 z-40">
      <div className="flex items-center gap-1" role="group" aria-label="阅读字号">
        <span className="mr-auto">阅读字号</span>
        {[['compact', '紧凑', 'A-'], ['standard', '标准', 'A'], ['large', '舒适大字', 'A+']].map(([id, label, glyph]) => (
          <button
            key={id}
            type="button"
            title={label}
            aria-pressed={size === id}
            onClick={() => setSize(id)}
            className="rounded-lg px-3 py-2 bg-[var(--bg-elevated)] aria-pressed:bg-[var(--accent-soft)] aria-pressed:text-[var(--accent)]"
          >
            {glyph}
          </button>
        ))}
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
              className={`px-2 py-1 rounded-lg border text-left truncate cursor-pointer ${
                preset === key
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-medium'
                  : 'border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
              }`}
            >
              {key === 'auto' ? `自动(${AMBIENT_PRESET_LABELS[effectivePreset]})` : AMBIENT_PRESET_LABELS[key]}
            </button>
          ))}
        </div>
      </div>

      {/* Dynamic Stage Atmosphere Controls */}
      <div className="space-y-2 pt-2.5 border-t border-[var(--border)]">
        <div className="flex items-center justify-between gap-2">
          <span className="font-semibold text-[var(--text-main)] inline-flex items-center gap-1.5">
            <Wind className="w-3.5 h-3.5 text-[var(--accent)]" />
            画面动效与剧场氛围
          </span>
          <span className="text-[10px] font-semibold text-[var(--accent)]">
            {MOTION_QUALITY_META[epicBg.motionQuality].label}
          </span>
        </div>
        <div className="grid grid-cols-3 gap-1" role="group" aria-label="画面动效">
          {(['cinema', 'balanced', 'static'] as MotionQuality[]).map((q) => (
            <button
              key={q}
              type="button"
              aria-pressed={epicBg.motionQuality === q}
              onClick={() => setMotionQuality(q)}
              className={`py-1 rounded-md border text-[11px] cursor-pointer ${
                epicBg.motionQuality === q
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                  : 'border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--text-muted)]'
              }`}
            >
              {MOTION_QUALITY_META[q].label}
            </button>
          ))}
        </div>
        {epicBg.reducedMotion && !epicBg.userOverrideReduced && (
          <div className="text-[10px] text-[var(--warning)]">
            系统已启用「减少动态效果」，已默认降级为纯静态省电。
          </div>
        )}
        <select
          aria-label="动态背景氛围"
          value={epicBg.rawMood ?? epicBg.mood}
          onChange={(e) => setEpicBgMood(e.target.value)}
          className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-2 py-1.5 text-[11px] text-[var(--text-main)]"
        >
          {(Object.keys(EPIC_BG_MOOD_LABELS) as EpicBgMood[]).map((k) => (
            <option key={k} value={k}>
              {EPIC_BG_MOOD_LABELS[k]}
            </option>
          ))}
          <optgroup label="经典预设别名">
            {LEGACY_BG_MOOD_OPTIONS.map(([val, label]) => (
              <option key={val} value={val}>
                {label}
              </option>
            ))}
          </optgroup>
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
  );
}
