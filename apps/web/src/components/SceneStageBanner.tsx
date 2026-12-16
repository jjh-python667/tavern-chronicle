import { useRoomPoints } from '../utils/useRoomPoints';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Compass, Expand, Image as ImageIcon, MapPin, Music, Sparkles, Volume2, Wind, X } from 'lucide-react';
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
import type { SceneHotspot } from '../utils/sceneHotspots';
import { ArtworkBackdrop } from './ArtworkBackdrop';
import { detectSceneArtTheme } from '../utils/sceneTheme';
import { playUiSoftTapSfx } from '../utils/sfx';

interface SceneStageBannerProps {
  campaignName: string;
  rulesetPackId: string;
  location: string;
  time: string;
  tension: string;
  backdropDataUrl?: string | null;
  canEditScene?: boolean;
  locate?: (id: string) => void;
  onOpenSceneEditor?: () => void;
  onInvestigateHotspot?: (action: string) => void;
  onFillHotspotDraft?: (draft: string) => void;
}

export function SceneStageBanner({
  campaignName,
  rulesetPackId,
  location,
  time,
  tension,
  backdropDataUrl,
  canEditScene,
  locate,
  onOpenSceneEditor,
  onInvestigateHotspot,
  onFillHotspotDraft
}: SceneStageBannerProps) {
  const [audioPlaying, setAudioPlaying] = useState(false);
  const [inspectOpen, setInspectOpen] = useState(false);
  const [hotspotsVisible, setHotspotsVisible] = useState(true);
  const [activeHotspotId, setActiveHotspotId] = useState<string | null>(null);
  const [bgSettings, setBgSettings] = useState(() => getEpicBgSettings());
  const parallaxWrapRef = useRef<HTMLDivElement | null>(null);
  const sheenRef = useRef<HTMLDivElement | null>(null);
  const artTheme = detectSceneArtTheme(campaignName, location, rulesetPackId);
  const sceneAsset = resolveSceneArtwork(artTheme);
  const image = backdropDataUrl?.startsWith('data:image/')
    ? { src: backdropDataUrl, alt: location, width: 1280, height: 720 }
    : sceneAsset;
  const ambientPreset = detectAmbientPreset(location, tension, campaignName);
  const { points: hotspots, visited, roomId } = useRoomPoints(location, artTheme);
  const activeHotspot: SceneHotspot | null = useMemo(
    () => (hotspotsVisible ? hotspots.find((h) => h.id === activeHotspotId) ?? null : null),
    [hotspotsVisible, hotspots, activeHotspotId]
  );

  useEffect(() => {
    setActiveHotspotId(null);
  }, [artTheme, location]);

  useEffect(() => subscribeEpicBgSettings(setBgSettings), []);
  const epicBgOn = bgSettings.enabled;
  const reduced = bgSettings.reducedMotion && !bgSettings.userOverrideReduced;
  const motionCaps = getViewportMotionCapabilities(bgSettings.motionQuality);

  useEffect(() => {
    if (!inspectOpen && !activeHotspotId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        if (inspectOpen) setInspectOpen(false);
        else setActiveHotspotId(null);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [inspectOpen, activeHotspotId]);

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
        const relX = (e.clientX - rect.left) / Math.max(1, rect.width);
        const relY = (e.clientY - rect.top) / Math.max(1, rect.height);
        const nx = Math.max(-6, Math.min(6, (relX - 0.5) * -12));
        const ny = Math.max(-4, Math.min(4, (relY - 0.5) * -8));
        const ry = Math.max(-1.4, Math.min(1.4, (relX - 0.5) * 2.8));
        const rx = Math.max(-1.1, Math.min(1.1, (relY - 0.5) * -2.2));
        parallaxWrapRef.current.style.transform = `perspective(900px) translate3d(${nx.toFixed(1)}px, ${ny.toFixed(1)}px, 0) rotateY(${ry.toFixed(2)}deg) rotateX(${rx.toFixed(2)}deg) scale(1.035)`;
        if (sheenRef.current) {
          sheenRef.current.style.opacity = '1';
          sheenRef.current.style.background = `radial-gradient(280px circle at ${(relX * 100).toFixed(1)}% ${(relY * 100).toFixed(1)}%, rgba(255, 232, 176, 0.17), rgba(234, 179, 84, 0.04) 45%, transparent 72%)`;
        }
      }}
      onMouseLeave={() => {
        if (parallaxWrapRef.current) parallaxWrapRef.current.style.transform = '';
        if (sheenRef.current) sheenRef.current.style.opacity = '0';
      }}
      className="group max-w-[780px] mx-auto relative rounded-2xl overflow-hidden border border-[var(--border-strong)]/80 ring-1 ring-inset ring-amber-200/15 h-36 sm:h-40 shadow-[0_12px_28px_-12px_rgba(0,0,0,0.68)] select-none"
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

      {/* Cinematic volumetric light sweep & warm brass 3D specular frame sheen (before hotspots to preserve DOM adjacency) */}
      {motionCaps.kenBurnsEnabled && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 -left-1/3 w-1/2 epic-light-sweep"
        />
      )}
      <div
        ref={sheenRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-2xl shadow-[inset_0_1px_0_rgba(255,236,192,0.22),inset_0_-24px_32px_rgba(10,6,3,0.42)]"
      />

      {/* Interactive Scene Hotspot Pins over artwork */}
      {hotspotsVisible && hotspots.length > 0 && (
        <div className="pointer-events-none absolute inset-0 z-10">
          {hotspots.map((hs) => {
            const active = activeHotspotId === hs.id;
            return (
              <button
                key={hs.id}
                type="button"
                data-scene-hotspot={hs.id}
                aria-label={`探索场景热点：${hs.title}${visited.includes(hs.id) ? ' ✓ 已勘察' : ''}`}
                aria-pressed={active}
                title={hs.title}
                onClick={() => {
                  playUiSoftTapSfx();
                  setActiveHotspotId((cur) => (cur === hs.id ? null : hs.id));
                }}
                style={{ left: `${hs.xPct}%`, top: `clamp(58px, ${hs.yPct}%, calc(100% - 80px))` }}
                className={`pointer-events-auto touch-manipulation absolute -translate-x-1/2 -translate-y-1/2 w-7 h-7 rounded-full border backdrop-blur-xs flex items-center justify-center text-xs shadow-lg transition-all cursor-pointer ${
                  active
                    ? 'border-sky-300 bg-sky-950/90 ring-2 ring-sky-400/60'
                    : 'border-amber-300/75 bg-slate-950/75 hover:border-amber-200 hover:bg-slate-900/90'
                }`}
              >
                <span aria-hidden="true">{visited.includes(hs.id) ? '✓' : hs.icon}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Atmospheric vignette & warm reading scrim */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/88 via-black/34 to-black/14 flex flex-col justify-between p-3.5 sm:p-4">
        <div className="flex items-center justify-between gap-2 relative z-20 pointer-events-auto">
          <span className="min-w-0 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-black/50 border border-white/15 backdrop-blur-xs text-[10px] font-medium text-amber-200/95 tracking-wide">
            <Sparkles className="w-3 h-3 text-amber-300" />
            <span className="truncate">{tension || '沉浸剧场'}</span>
          </span>

          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0 whitespace-nowrap">
            {hotspots.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setHotspotsVisible((v) => !v);
                  if (hotspotsVisible) setActiveHotspotId(null);
                }}
                aria-pressed={hotspotsVisible}
                aria-label="场景探索点"
                className={`opacity-85 hover:opacity-100 inline-flex items-center gap-1 px-2 py-1 rounded-full border backdrop-blur-xs text-[10px] transition-all cursor-pointer ${
                  hotspotsVisible
                    ? 'border-amber-300/65 bg-amber-400/20 text-amber-100'
                    : 'border-white/20 bg-black/45 text-slate-300 hover:border-amber-300/50 hover:text-white'
                }`}
                title={hotspotsVisible ? '隐藏场景中的可调查热点' : '显示场景中的可调查热点'}
              >
                <Compass className="w-3 h-3" />
                <span className="hidden sm:inline">探索点 ({hotspots.length})</span>
              </button>
            )}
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

    {activeHotspot && (
      <div
        role="region"
        aria-label={`场景探索点：${activeHotspot.title}`}
        className="chronicle-beat-in max-w-[780px] mx-auto rounded-2xl border border-[var(--accent)]/45 bg-[var(--bg-panel)]/95 px-3.5 py-2.5 shadow-lg space-y-2 text-xs"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex flex-wrap items-center gap-1.5">
            <span className="font-semibold text-[var(--text-main)] inline-flex items-center gap-1">
              <span>{activeHotspot.icon}</span>
              <span>{activeHotspot.title}{visited.includes(activeHotspot.id) && ' ✓ 已勘察'}</span>
            </span>
            {activeHotspot.checkHint && (
              <span className="px-1.5 py-0.5 rounded-md bg-[var(--accent-soft)] text-[var(--accent)] text-[10px] font-medium">
                推荐：{activeHotspot.checkHint}
              </span>
            )}
          </div>
          <button
            type="button"
            aria-label="收起探索点详情"
            onClick={() => setActiveHotspotId(null)}
            className="p-0.5 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
        <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">{activeHotspot.flavor}</p>
        <div className="flex flex-wrap items-center gap-2">
          {locate && roomId && <button className="text-xs text-[var(--accent)] cursor-pointer" onClick={() => locate(roomId)}>🗺️ 在战图中查看</button>}
          {onInvestigateHotspot && (
            <button
              type="button"
              onClick={() => {
                onInvestigateHotspot(activeHotspot.actionDraft);
                setActiveHotspotId(null);
              }}
              className="px-2.5 py-1 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] font-semibold hover:brightness-105 cursor-pointer"
            >
              🔍 立即调查
            </button>
          )}
          {onFillHotspotDraft && (
            <button
              type="button"
              onClick={() => {
                onFillHotspotDraft(activeHotspot.actionDraft);
                setActiveHotspotId(null);
              }}
              className="px-2.5 py-1 rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] text-[var(--text-main)] cursor-pointer"
            >
              ✍ 填入行动框
            </button>
          )}
        </div>
      </div>
    )}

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
