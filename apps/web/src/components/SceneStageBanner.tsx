import { useEffect, useState } from 'react';
import { Expand, Image as ImageIcon, MapPin, Music, Sparkles, Volume2, Wind, X } from 'lucide-react';
import {
  AMBIENT_PRESET_LABELS,
  detectAmbientPreset,
  isAmbientRunning,
  startAmbient,
  stopAmbient
} from '../utils/ambientAudio';
import { resolveSceneArtwork } from '../utils/artworkManifest';
import { isEpicBgEnabled, setEpicBgEnabled, subscribeEpicBg } from '../utils/epicBgPrefs';
import { ArtworkBackdrop } from './ArtworkBackdrop';
import { detectSceneArtTheme } from '../utils/sceneTheme';

interface SceneStageBannerProps {
  campaignName: string;
  rulesetPackId: string;
  location: string;
  time: string;
  tension: string;
  backdropDataUrl?: string | null;
  canEditScene?: boolean;
  onOpenSceneEditor?: () => void;
}

export function SceneStageBanner({
  campaignName,
  rulesetPackId,
  location,
  time,
  tension,
  backdropDataUrl,
  canEditScene,
  onOpenSceneEditor
}: SceneStageBannerProps) {
  const [audioPlaying, setAudioPlaying] = useState(() => isAmbientRunning());
  const [inspectOpen, setInspectOpen] = useState(false);
  const [epicBgOn, setEpicBgOn] = useState(() => isEpicBgEnabled());
  const artTheme = detectSceneArtTheme(campaignName, location, rulesetPackId);
  const sceneAsset = resolveSceneArtwork(artTheme);
  const ambientPreset = detectAmbientPreset(location, tension, campaignName);

  useEffect(() => subscribeEpicBg(setEpicBgOn), []);

  useEffect(() => {
    if (!inspectOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setInspectOpen(false);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [inspectOpen]);

  useEffect(() => {
    const sync = () => setAudioPlaying(isAmbientRunning());
    const id = window.setInterval(sync, 1200);
    return () => window.clearInterval(id);
  }, []);

  const toggleSceneAudio = () => {
    if (isAmbientRunning()) {
      stopAmbient();
      setAudioPlaying(false);
    } else {
      const ok = startAmbient(ambientPreset);
      setAudioPlaying(ok);
    }
  };

  return (
    <>
    <div className="group max-w-[780px] mx-auto relative rounded-2xl overflow-hidden border border-[var(--border)] ring-1 ring-inset ring-white/10 h-32 sm:h-36 shadow-lg select-none">
      {backdropDataUrl ? (
        <img
          src={backdropDataUrl}
          alt={location}
          className={`w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03] ${
            epicBgOn ? 'epic-banner-ken-burns' : ''
          }`}
        />
      ) : (
        <ArtworkBackdrop
          asset={sceneAsset}
          fallbackTheme={artTheme}
          alt={`${campaignName} · ${location}`}
          className={`transition-transform duration-700 ease-out group-hover:scale-[1.03] ${
            epicBgOn ? 'epic-banner-ken-burns' : ''
          }`}
          priority
        />
      )}

      {/* Cinematic volumetric light sweep across the hero painting */}
      {epicBgOn && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 -left-1/3 w-1/2 epic-light-sweep"
        />
      )}

      {/* Atmospheric vignette & warm reading scrim */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/88 via-black/34 to-black/14 flex flex-col justify-between p-3.5 sm:p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-black/50 border border-white/15 backdrop-blur-xs text-[10px] font-medium text-amber-200/95 tracking-wide">
            <Sparkles className="w-3 h-3 text-amber-300" />
            <span>{tension || '沉浸剧场'}</span>
          </span>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setEpicBgEnabled(!epicBgOn)}
              aria-pressed={epicBgOn}
              className={`opacity-80 hover:opacity-100 group-hover:opacity-100 focus-visible:opacity-100 inline-flex items-center gap-1 px-2 py-1 rounded-full border backdrop-blur-xs text-[10px] transition-all cursor-pointer ${
                epicBgOn
                  ? 'border-amber-300/60 bg-amber-400/18 text-amber-100'
                  : 'border-white/20 bg-black/45 text-slate-300 hover:border-amber-300/50 hover:text-white'
              }`}
              title={epicBgOn ? '已开启动态史诗背景与天气粒子，点击切换为静景' : '已切换为静景模式，点击恢复史诗动态背景'}
            >
              <Wind className="w-3 h-3" />
              <span className="hidden sm:inline">{epicBgOn ? '动态背景' : '静景'}</span>
            </button>
            {(backdropDataUrl || sceneAsset) && (
              <button
                type="button"
                onClick={() => setInspectOpen(true)}
                className="opacity-75 hover:opacity-100 group-hover:opacity-100 focus-visible:opacity-100 inline-flex items-center gap-1 px-2 py-1 rounded-full border border-white/20 bg-black/45 text-slate-200 hover:border-amber-300/60 hover:text-white text-[10px] backdrop-blur-xs transition-opacity cursor-pointer"
                title="全屏欣赏当前场景高清插画"
              >
                <Expand className="w-3 h-3" />
                <span>赏画</span>
              </button>
            )}
            <button
              type="button"
              onClick={toggleSceneAudio}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border backdrop-blur-xs text-[11px] font-medium transition-all cursor-pointer ${
                audioPlaying
                  ? 'border-amber-300/70 bg-amber-400/20 text-amber-200 shadow-sm'
                  : 'border-white/20 bg-black/45 text-slate-200 hover:border-amber-300/60 hover:text-white'
              }`}
              title={
                audioPlaying
                  ? `正在播放「${AMBIENT_PRESET_LABELS[ambientPreset]}」，点击静音`
                  : `一键开启离线场景氛围音（${AMBIENT_PRESET_LABELS[ambientPreset]}）`
              }
            >
              {audioPlaying ? <Volume2 className="w-3 h-3 animate-pulse" /> : <Music className="w-3 h-3" />}
              <span>{audioPlaying ? `${AMBIENT_PRESET_LABELS[ambientPreset]}中` : `听氛围音`}</span>
            </button>

            {canEditScene && onOpenSceneEditor && (
              <button
                type="button"
                onClick={onOpenSceneEditor}
                className="opacity-75 hover:opacity-100 group-hover:opacity-100 focus-visible:opacity-100 inline-flex items-center gap-1 px-2 py-1 rounded-full border border-white/20 bg-black/45 text-slate-200 hover:border-amber-300/60 hover:text-white text-[10px] backdrop-blur-xs transition-opacity cursor-pointer"
                title="更换场景底图或地点描述"
              >
                <ImageIcon className="w-3 h-3" />
                <span>换景</span>
              </button>
            )}
          </div>
        </div>

        <div className="space-y-0.5">
          <div className="flex items-center gap-1.5 text-white drop-shadow">
            <MapPin className="w-4 h-4 text-amber-300 shrink-0" />
            <h2 className="font-chronicle text-lg sm:text-xl font-bold tracking-wide truncate">
              {location}
            </h2>
          </div>
          <div className="text-[11px] text-slate-200/85 pl-5.5 truncate">
            {time} · {campaignName}
          </div>
        </div>
      </div>
    </div>

    {inspectOpen && (
      <div
        className="desk-overlay fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
        onClick={() => setInspectOpen(false)}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`场景原画：${location}`}
          onClick={(e) => e.stopPropagation()}
          className="chronicle-beat-in w-full max-w-4xl rounded-2xl border border-white/15 bg-[#0c0e13] overflow-hidden shadow-2xl"
        >
          <div className="flex items-center justify-between gap-2 px-4 py-2.5 border-b border-white/10 text-xs text-slate-200">
            <span className="font-chronicle font-semibold truncate">
              {location} · {campaignName}
            </span>
            <button
              type="button"
              onClick={() => setInspectOpen(false)}
              aria-label="关闭原画预览"
              className="p-1 rounded hover:bg-white/10 text-slate-300 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="relative aspect-video bg-black">
            {backdropDataUrl ? (
              <img src={backdropDataUrl} alt={location} className="w-full h-full object-contain" />
            ) : (
              <ArtworkBackdrop
                asset={sceneAsset}
                fallbackTheme={artTheme}
                alt={`${campaignName} · ${location}`}
                priority
              />
            )}
          </div>
          <div className="px-4 py-2 text-[11px] text-slate-400 flex items-center justify-between gap-2">
            <span className="truncate">{sceneAsset?.alt ?? location}</span>
            <span className="shrink-0 opacity-75">ESC 或点击背景关闭</span>
          </div>
        </div>
      </div>
    )}
    </>
  );
}
