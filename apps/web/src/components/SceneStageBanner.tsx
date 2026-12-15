import { useEffect, useRef, useState } from 'react';
import { Expand, Image as ImageIcon, MapPin, Music, Sparkles, Volume2, Wind, X } from 'lucide-react';
import {
  AMBIENT_PRESET_LABELS,
  detectAmbientPreset
} from '../utils/audioMixer';
import { resolveSceneArtwork } from '../utils/artworkManifest';
import {
  getEpicBgSettings,
  getViewportMotionCapabilities,
  setEpicBgEnabled,
  subscribeEpicBgSettings
} from '../utils/epicBgPrefs';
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
  const [audioPlaying, setAudioPlaying] = useState(false);
  const [inspectOpen, setInspectOpen] = useState(false);
  const [bgSettings, setBgSettings] = useState(() => getEpicBgSettings());
  const parallaxWrapRef = useRef<HTMLDivElement | null>(null);
  const artTheme = detectSceneArtTheme(campaignName, location, rulesetPackId);
  const sceneAsset = resolveSceneArtwork(artTheme);
  const image = backdropDataUrl?.startsWith('data:image/')
    ? { src: backdropDataUrl, alt: location, width: 1280, height: 720 }
    : sceneAsset;
  const ambientPreset = detectAmbientPreset(location, tension, campaignName);

  useEffect(() => subscribeEpicBgSettings(setBgSettings), []);
  const epicBgOn = bgSettings.enabled;
  const reduced = bgSettings.reducedMotion && !bgSettings.userOverrideReduced;
  const motionCaps = getViewportMotionCapabilities(bgSettings.motionQuality);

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
    if (!audioPlaying) return;
    let alive = true;
    const id = window.setInterval(() => {
      void import('../utils/ambientAudio').then((m) => {
        if (alive) setAudioPlaying(m.isAmbientRunning());
      });
    }, 1500);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, [audioPlaying]);

  const toggleSceneAudio = () => {
    void import('../utils/ambientAudio').then((m) => {
      if (m.isAmbientRunning()) {
        m.stopAmbient();
        setAudioPlaying(false);
      } else {
        setAudioPlaying(m.startAmbient(ambientPreset));
      }
    });
  };

  return (
    <>
    <div
      onMouseMove={(e) => {
        if (!motionCaps.parallaxEnabled || !parallaxWrapRef.current) return;
        const rect = e.currentTarget.getBoundingClientRect();
        const nx = Math.max(-6, Math.min(6, ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * -12));
        const ny = Math.max(-4, Math.min(4, ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * -8));
        parallaxWrapRef.current.style.transform = `translate3d(${nx.toFixed(1)}px, ${ny.toFixed(1)}px, 0) scale(1.03)`;
      }}
      onMouseLeave={() => {
        if (parallaxWrapRef.current) parallaxWrapRef.current.style.transform = '';
      }}
      className="group max-w-[780px] mx-auto relative rounded-2xl overflow-hidden border border-[var(--border)] ring-1 ring-inset ring-white/10 h-32 sm:h-36 shadow-lg select-none"
    >
      <div ref={parallaxWrapRef} className="w-full h-full transition-transform duration-300 ease-out">
        <ArtworkBackdrop
          asset={image}
          fallbackTheme={artTheme}
          alt={`${campaignName} · ${location}`}
          className={`transition-transform duration-700 ease-out group-hover:scale-[1.03] ${
            motionCaps.kenBurnsEnabled ? 'epic-banner-ken-burns' : ''
          }`}
          priority
        />
      </div>

      {/* Cinematic volumetric light sweep across the hero painting */}
      {motionCaps.kenBurnsEnabled && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 -left-1/3 w-1/2 epic-light-sweep"
        />
      )}

      {/* Atmospheric vignette & warm reading scrim */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/88 via-black/34 to-black/14 flex flex-col justify-between p-3.5 sm:p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="min-w-0 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-black/50 border border-white/15 backdrop-blur-xs text-[10px] font-medium text-amber-200/95 tracking-wide">
            <Sparkles className="w-3 h-3 text-amber-300" />
            <span className="truncate">{tension || '沉浸剧场'}</span>
          </span>

          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0 whitespace-nowrap">
            <button
              type="button"
              onClick={() => setEpicBgEnabled(!epicBgOn)}
              aria-pressed={epicBgOn}
              aria-label="动态背景"
              disabled={reduced}
              className={`opacity-80 hover:opacity-100 group-hover:opacity-100 focus-visible:opacity-100 inline-flex items-center gap-1 px-2 py-1 rounded-full border backdrop-blur-xs text-[10px] transition-all cursor-pointer ${
                epicBgOn
                  ? 'border-amber-300/60 bg-amber-400/18 text-amber-100'
                  : 'border-white/20 bg-black/45 text-slate-300 hover:border-amber-300/50 hover:text-white'
              }`}
              title={reduced ? '系统已启用减少动态效果，当前为静景' : epicBgOn ? '已开启动态史诗背景与天气粒子，点击切换为静景' : '已切换为静景模式，点击恢复史诗动态背景'}
            >
              <Wind className="w-3 h-3" />
              <span className="hidden sm:inline">{epicBgOn ? '动态背景' : '静景'}</span>
            </button>
            {image && (
              <button
                type="button"
                onClick={() => setInspectOpen(true)}
                className="opacity-75 hover:opacity-100 group-hover:opacity-100 focus-visible:opacity-100 inline-flex items-center gap-1 px-2 py-1 rounded-full border border-white/20 bg-black/45 text-slate-200 hover:border-amber-300/60 hover:text-white text-[10px] backdrop-blur-xs transition-opacity cursor-pointer"
                title="全屏欣赏当前场景高清插画"
              >
                <Expand className="w-3 h-3" />
                <span className="hidden sm:inline">赏画</span>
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
              <span className="max-w-20 sm:max-w-none truncate">{audioPlaying ? `${AMBIENT_PRESET_LABELS[ambientPreset]}中` : `听氛围音`}</span>
            </button>

            {canEditScene && onOpenSceneEditor && (
              <button
                type="button"
                onClick={onOpenSceneEditor}
                className="opacity-75 hover:opacity-100 group-hover:opacity-100 focus-visible:opacity-100 inline-flex items-center gap-1 px-2 py-1 rounded-full border border-white/20 bg-black/45 text-slate-200 hover:border-amber-300/60 hover:text-white text-[10px] backdrop-blur-xs transition-opacity cursor-pointer"
                title="更换场景底图或地点描述"
              >
                <ImageIcon className="w-3 h-3" />
                <span className="hidden sm:inline">换景</span>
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
            <ArtworkBackdrop asset={image} fallbackTheme={artTheme} alt={location} priority />
          </div>
          <div className="px-4 py-2 text-[11px] text-slate-400 flex items-center justify-between gap-2">
            <span className="truncate">{image?.alt ?? location}</span>
            <span className="shrink-0 opacity-75">按退出键或点击背景关闭</span>
          </div>
        </div>
      </div>
    )}
    </>
  );
}
