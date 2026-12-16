import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import {
  createVisibilityAwareLoop,
  getMotionCapabilities,
  resolveAtmospherePreset,
  resolveSceneThemeTokens,
  type AtmospherePresetId,
  type MotionQuality
} from '@tavern/core/browser';
import { resolveSceneArtwork } from '../utils/artworkManifest';
import {
  getEpicBgSettings,
  isCoarsePointer,
  isNarrowViewport,
  subscribeEpicBgSettings,
  type EpicBgSettings
} from '../utils/epicBgPrefs';
import type { SceneArtTheme } from '../utils/sceneTheme';

const LazySceneIllustration = lazy(() =>
  import('./SceneIllustration').then((m) => ({ default: m.SceneIllustration }))
);

export interface DynamicStageBackdropProps {
  artTheme: SceneArtTheme;
  campaignName?: string;
  location?: string;
  rulesetPackId?: string;
  moduleAtmospherePreset?: string | null;
  backdropDataUrl?: string | null;
  themeMode: 'dark' | 'light';
  isDarkScene: boolean;
  inCombat: boolean;
  omenTension: number;
  lowSanity?: boolean;
  blindZoneOffline?: boolean;
  signalTearTick?: number;
  edgeHaloKind?: 'critical' | 'fumble' | 'madness' | null;
  edgeHaloTick?: number;
  motionQuality?: MotionQuality;
  enabled?: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
  speed: number;
  hue: string;
  kind: 'streak' | 'puff' | 'mote' | 'wind';
}

function paletteForPreset(
  preset: AtmospherePresetId,
  lightPaper: boolean,
  blindZoneOffline: boolean
): string[] {
  if (blindZoneOffline) {
    return lightPaper ? ['72, 102, 92', '104, 128, 120'] : ['116, 178, 158', '148, 163, 184'];
  }
  if (lightPaper) {
    switch (preset) {
      case 'cold_fog_flicker':
      case 'manor_storm':
      case 'lighthouse_gale':
        return ['94, 114, 134', '148, 124, 92'];
      case 'celadon_rain':
        return ['72, 128, 124', '178, 86, 62'];
      case 'steam_drift':
        return ['106, 134, 162', '166, 138, 96'];
      case 'stardust_motes':
        return ['104, 82, 166', '166, 118, 52'];
      case 'orpheus_abyss':
        return ['46, 114, 138', '100, 124, 146'];
      case 'firefly_glade':
        return ['94, 136, 46', '168, 124, 48'];
      default:
        return ['184, 122, 42', '156, 102, 46'];
    }
  }
  switch (preset) {
    case 'warm_rain_dust':
      return ['235, 198, 128', '176, 198, 224'];
    case 'cold_fog_flicker':
      return ['134, 214, 232', '248, 113, 113'];
    case 'steam_drift':
      return ['216, 230, 245', '251, 191, 36'];
    case 'torch_embers':
      return ['251, 146, 60', '253, 210, 116'];
    case 'stardust_motes':
      return ['196, 165, 253', '147, 197, 253', '245, 200, 108'];
    case 'manor_storm':
      return ['165, 196, 228', '226, 188, 120'];
    case 'orpheus_abyss':
      return ['96, 196, 242', '148, 163, 184'];
    case 'celadon_rain':
      return ['152, 224, 212', '249, 115, 86'];
    case 'lighthouse_gale':
      return ['168, 214, 232', '251, 191, 36'];
    case 'firefly_glade':
      return ['190, 242, 100', '253, 224, 120'];
    case 'sky_wind_gold':
      return ['253, 214, 122', '255, 244, 214'];
  }
}

function makeParticle(
  w: number,
  h: number,
  preset: AtmospherePresetId,
  colors: string[],
  inCombat: boolean,
  blindZoneOffline: boolean
): Particle {
  const hue = colors[Math.floor(Math.random() * colors.length)];
  const boost = blindZoneOffline ? 0.65 : inCombat ? 1.3 : 1;

  if (
    !blindZoneOffline &&
    (preset === 'warm_rain_dust' || preset === 'manor_storm' || preset === 'celadon_rain' || preset === 'lighthouse_gale')
  ) {
    const isDustOrEmber = Math.random() < (preset === 'warm_rain_dust' ? 0.48 : 0.28);
    if (isDustOrEmber) {
      return {
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.26,
        vy: -(0.14 + Math.random() * 0.3) * boost,
        size: 1.6 + Math.random() * 2.2,
        alpha: 0.22 + Math.random() * 0.34,
        phase: Math.random() * Math.PI * 2,
        speed: 0.018 + Math.random() * 0.02,
        hue: preset === 'warm_rain_dust' ? colors[0] : colors[1] ?? colors[0],
        kind: 'mote'
      };
    }
    return {
      x: Math.random() * w,
      y: Math.random() * h,
      vx: -0.85 - Math.random() * 0.7,
      vy: (3.8 + Math.random() * 2.9) * boost,
      size: 10 + Math.random() * 14,
      alpha: preset === 'warm_rain_dust' ? 0.09 + Math.random() * 0.12 : 0.12 + Math.random() * 0.16,
      phase: 0,
      speed: 0,
      hue: preset === 'warm_rain_dust' ? colors[1] ?? colors[0] : colors[0],
      kind: 'streak'
    };
  }

  if (!blindZoneOffline && preset === 'steam_drift') {
    const isWarmGlint = Math.random() < 0.28;
    return {
      x: Math.random() * w,
      y: Math.random() * h,
      vx: isWarmGlint ? 0.65 + Math.random() * 0.7 : 0.28 + Math.random() * 0.38,
      vy: -0.06 + (Math.random() - 0.5) * 0.12,
      size: isWarmGlint ? 2.2 + Math.random() * 2.6 : 12 + Math.random() * 16,
      alpha: isWarmGlint ? 0.24 + Math.random() * 0.32 : 0.06 + Math.random() * 0.08,
      phase: Math.random() * Math.PI * 2,
      speed: 0.015 + Math.random() * 0.015,
      hue: isWarmGlint ? colors[1] ?? colors[0] : colors[0],
      kind: isWarmGlint ? 'mote' : 'puff'
    };
  }

  if (!blindZoneOffline && preset === 'cold_fog_flicker') {
    const isLowFog = Math.random() < 0.35;
    return {
      x: Math.random() * w,
      y: isLowFog ? h * (0.55 + Math.random() * 0.45) : Math.random() * h,
      vx: isLowFog ? 0.2 + Math.random() * 0.3 : (Math.random() - 0.5) * 0.22,
      vy: isLowFog ? -0.04 : -0.14 - Math.random() * 0.2,
      size: isLowFog ? 16 + Math.random() * 18 : 1.5 + Math.random() * 2,
      alpha: isLowFog ? 0.06 + Math.random() * 0.08 : 0.18 + Math.random() * 0.28,
      phase: Math.random() * Math.PI * 2,
      speed: 0.018 + Math.random() * 0.018,
      hue,
      kind: isLowFog ? 'puff' : 'mote'
    };
  }

  if (!blindZoneOffline && preset === 'sky_wind_gold') {
    const isStreak = Math.random() < 0.28;
    return {
      x: Math.random() * w,
      y: Math.random() * h,
      vx: (isStreak ? 1.45 + Math.random() * 1.3 : 0.35 + Math.random() * 0.55) * boost,
      vy: -0.14 - Math.random() * 0.28,
      size: isStreak ? 22 + Math.random() * 30 : 1.6 + Math.random() * 2.3,
      alpha: isStreak ? 0.12 + Math.random() * 0.14 : 0.26 + Math.random() * 0.38,
      phase: Math.random() * Math.PI * 2,
      speed: isStreak ? 0 : 0.022 + Math.random() * 0.02,
      hue,
      kind: isStreak ? 'wind' : 'mote'
    };
  }

  if (!blindZoneOffline && (preset === 'torch_embers' || preset === 'stardust_motes')) {
    return {
      x: Math.random() * w,
      y: Math.random() * h,
      vx: (Math.random() - 0.5) * 0.4,
      vy: -(0.3 + Math.random() * 0.55) * boost,
      size: 1.5 + Math.random() * 2.3,
      alpha: 0.24 + Math.random() * 0.42,
      phase: Math.random() * Math.PI * 2,
      speed: 0.024 + Math.random() * 0.022,
      hue,
      kind: 'mote'
    };
  }

  // orpheus_abyss, firefly_glade & blindZoneOffline
  return {
    x: Math.random() * w,
    y: Math.random() * h,
    vx: (Math.random() - 0.5) * (preset === 'orpheus_abyss' ? 0.18 : 0.32),
    vy: preset === 'orpheus_abyss' ? 0.06 + Math.random() * 0.18 : (Math.random() - 0.5) * 0.26 - 0.06,
    size: 1.6 + Math.random() * 2.4,
    alpha: 0.22 + Math.random() * 0.4,
    phase: Math.random() * Math.PI * 2,
    speed: 0.018 + Math.random() * 0.02,
    hue,
    kind: 'mote'
  };
}

export default function DynamicStageBackdrop({
  artTheme,
  campaignName = '',
  location = '',
  rulesetPackId = '',
  moduleAtmospherePreset,
  backdropDataUrl,
  themeMode,
  isDarkScene,
  inCombat,
  omenTension,
  lowSanity = false,
  blindZoneOffline = false,
  signalTearTick = 0,
  edgeHaloKind = null,
  edgeHaloTick = 0,
  motionQuality: motionQualityProp,
  enabled: enabledProp
}: DynamicStageBackdropProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const parallaxRef = useRef<HTMLDivElement | null>(null);
  const [bgSettings, setBgSettings] = useState<EpicBgSettings>(() => getEpicBgSettings());
  const [failedWebp, setFailedWebp] = useState('');
  const [viewportNarrow, setViewportNarrow] = useState(() => isNarrowViewport());
  const [coarsePointer, setCoarsePointer] = useState(() => isCoarsePointer());
  const [activeTear, setActiveTear] = useState(false);
  const [activeHalo, setActiveHalo] = useState<'critical' | 'fumble' | 'madness' | null>(null);

  useEffect(() => subscribeEpicBgSettings(setBgSettings), []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncVp = () => {
      setViewportNarrow(isNarrowViewport());
      setCoarsePointer(isCoarsePointer());
    };
    window.addEventListener('resize', syncVp, { passive: true });
    return () => window.removeEventListener('resize', syncVp);
  }, []);

  const effectiveQuality: MotionQuality =
    enabledProp === false
      ? 'static'
      : motionQualityProp ?? bgSettings.motionQuality;
  const caps = useMemo(
    () => getMotionCapabilities(effectiveQuality, viewportNarrow, coarsePointer),
    [effectiveQuality, viewportNarrow, coarsePointer]
  );

  const sceneAsset = resolveSceneArtwork(artTheme);
  const image = backdropDataUrl?.startsWith('data:image/')
    ? backdropDataUrl
    : sceneAsset?.webp && sceneAsset.webp !== failedWebp
      ? sceneAsset.webp
      : sceneAsset?.src;

  // Track previous visual for smooth 700ms crossfade on scene/module switch
  const lastVisualRef = useRef<{ key: string; url?: string; theme: SceneArtTheme } | null>(null);
  const [fadingPrev, setFadingPrev] = useState<{ key: string; url?: string; theme: SceneArtTheme } | null>(null);
  useEffect(() => {
    const curKey = `${artTheme}::${image ?? ''}`;
    const prev = lastVisualRef.current;
    if (prev && prev.key !== curKey && caps.transitionsEnabled) {
      setFadingPrev({ key: prev.key, url: prev.url, theme: prev.theme });
      lastVisualRef.current = { key: curKey, url: image, theme: artTheme };
      const timer = window.setTimeout(() => setFadingPrev(null), 740);
      return () => window.clearTimeout(timer);
    }
    lastVisualRef.current = { key: curKey, url: image, theme: artTheme };
  }, [artTheme, image, caps.transitionsEnabled]);

  // Brief 300ms restrained signal micro-tear when history mutates or truth breach triggers
  useEffect(() => {
    if (!signalTearTick || !caps.stateFiltersEnabled) {
      setActiveTear(false);
      return;
    }
    setActiveTear(true);
    const timer = window.setTimeout(() => setActiveTear(false), 320);
    return () => window.clearTimeout(timer);
  }, [signalTearTick, caps.stateFiltersEnabled]);

  // Short perimeter halo feedback on critical / fumble / SAN shock
  useEffect(() => {
    if (!edgeHaloTick || !edgeHaloKind || !caps.stateFiltersEnabled) {
      setActiveHalo(null);
      return;
    }
    setActiveHalo(edgeHaloKind);
    const timer = window.setTimeout(() => setActiveHalo(null), 920);
    return () => window.clearTimeout(timer);
  }, [edgeHaloTick, edgeHaloKind, caps.stateFiltersEnabled]);

  const isLight = themeMode === 'light';
  const preset: AtmospherePresetId =
    bgSettings.mood !== 'auto'
      ? bgSettings.mood
      : resolveAtmospherePreset({
          campaignName,
          location,
          rulesetPackId,
          modulePreset: moduleAtmospherePreset,
          artTheme
        });
  const intensityMul = bgSettings.intensity === 'soft' ? 0.65 : bgSettings.intensity === 'vivid' ? 1.38 : 1;

  // Dynamic adaptive scene CSS variables (--scene-accent / --scene-glow / --scene-tint)
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const tokens = resolveSceneThemeTokens(preset, themeMode, {
      blindZoneOffline,
      inCombat,
      lowSanity
    });
    const root = document.documentElement;
    root.style.setProperty('--scene-accent', tokens.accent);
    root.style.setProperty('--scene-glow', tokens.glow);
    root.style.setProperty('--scene-tint', tokens.tint);
    root.style.setProperty('--stage-light', tokens.accent);
    return () => {
      root.style.removeProperty('--scene-accent');
      root.style.removeProperty('--scene-glow');
      root.style.removeProperty('--scene-tint');
      root.style.removeProperty('--stage-light');
    };
  }, [preset, themeMode, blindZoneOffline, inCombat, lowSanity]);

  // Desktop-only subtle 2.5D mouse parallax (capped <= 7px, zero layout shift, disabled on mobile/balanced/static)
  useEffect(() => {
    const el = parallaxRef.current;
    if (!caps.parallaxEnabled || typeof window === 'undefined') {
      if (el) el.style.transform = '';
      return;
    }
    const maxPx = caps.maxParallaxPx;
    const onMove = (e: MouseEvent) => {
      if (document.hidden || !parallaxRef.current) return;
      const nx = Math.max(-maxPx, Math.min(maxPx, (e.clientX / Math.max(1, window.innerWidth) - 0.5) * -maxPx * 2));
      const ny = Math.max(
        -maxPx * 0.72,
        Math.min(maxPx * 0.72, (e.clientY / Math.max(1, window.innerHeight) - 0.5) * -maxPx * 1.4)
      );
      parallaxRef.current.style.transform = `translate3d(${nx.toFixed(1)}px, ${ny.toFixed(1)}px, 0)`;
    };
    window.addEventListener('mousemove', onMove, { passive: true });
    return () => {
      window.removeEventListener('mousemove', onMove);
      if (parallaxRef.current) parallaxRef.current.style.transform = '';
    };
  }, [caps.parallaxEnabled, caps.maxParallaxPx]);

  // Layer 2 lightweight Canvas particle loop with strict visibility pause + cleanup
  useEffect(() => {
    if (!caps.canvasEnabled) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;
    const colors = paletteForPreset(preset, isLight, blindZoneOffline);
    let particles: Particle[] = [];

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, caps.maxDpr, Math.sqrt(2_500_000 / (width * height)));
      if (particles.length && canvas.width === Math.floor(width * dpr) && canvas.height === Math.floor(height * dpr)) {
        return;
      }
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const areaEstimate = Math.floor((width * height) / 26000);
      const count = Math.min(caps.maxParticles, Math.max(Math.min(10, caps.maxParticles), areaEstimate));
      particles = Array.from({ length: count }, () =>
        makeParticle(width, height, preset, colors, inCombat, blindZoneOffline)
      );
    };

    resize();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    if (ro && canvas.parentElement) ro.observe(canvas.parentElement);

    const loop = createVisibilityAwareLoop({
      targetFps: 30,
      isHidden: () => typeof document !== 'undefined' && document.hidden,
      requestFrame: (cb) => window.requestAnimationFrame(cb),
      cancelFrame: (id) => window.cancelAnimationFrame(id),
      onFrame: (_now, step) => {
        ctx.clearRect(0, 0, width, height);
        const intensityScale = (isDarkScene ? 0.56 : isLight ? 0.72 : 1) * intensityMul * (blindZoneOffline ? 0.68 : 1);

        for (const p of particles) {
          p.phase += p.speed * step;
          const sway = p.speed > 0 ? Math.sin(p.phase) * 0.22 : 0;
          p.x += (p.vx + sway) * step;
          p.y += p.vy * step;

          if (p.x < -40) p.x = width + 20;
          if (p.x > width + 40) p.x = -20;
          if (p.y < -30) p.y = height + 20;
          if (p.y > height + 30) p.y = -20;

          const pulse = p.speed > 0 ? 0.62 + 0.38 * Math.sin(p.phase * 1.4) : 1;
          const a = Math.max(0.03, Math.min(0.8, p.alpha * pulse * intensityScale));

          if (p.kind === 'streak') {
            ctx.strokeStyle = `rgba(${p.hue}, ${a})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(p.x + p.vx * 2.1, p.y + p.size);
            ctx.stroke();
          } else if (p.kind === 'wind') {
            const grad = ctx.createLinearGradient(p.x, p.y, p.x + p.size, p.y - 3);
            grad.addColorStop(0, `rgba(${p.hue}, 0)`);
            grad.addColorStop(0.5, `rgba(${p.hue}, ${a})`);
            grad.addColorStop(1, `rgba(${p.hue}, 0)`);
            ctx.strokeStyle = grad;
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(p.x + p.size, p.y - 3);
            ctx.stroke();
          } else {
            const mul =
              p.kind === 'puff'
                ? 2.8
                : preset === 'firefly_glade' || preset === 'stardust_motes'
                  ? 3.1
                  : 2.2;
            const glowR = p.size * mul;
            const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, glowR);
            grad.addColorStop(0, `rgba(${p.hue}, ${a})`);
            grad.addColorStop(0.45, `rgba(${p.hue}, ${a * 0.42})`);
            grad.addColorStop(1, `rgba(${p.hue}, 0)`);
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(p.x, p.y, glowR, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // Restrained constellation filaments for arcane & sky presets
        if (!blindZoneOffline && !isLight && (preset === 'stardust_motes' || preset === 'sky_wind_gold')) {
          ctx.save();
          ctx.strokeStyle =
            preset === 'stardust_motes' ? 'rgba(167, 139, 250, 0.34)' : 'rgba(245, 200, 108, 0.28)';
          ctx.lineWidth = 0.6;
          const maxDistSq = 100 * 100;
          for (let i = 0; i < particles.length; i++) {
            for (let j = i + 1; j < Math.min(particles.length, i + 6); j++) {
              const dx = particles[i].x - particles[j].x;
              const dy = particles[i].y - particles[j].y;
              const d2 = dx * dx + dy * dy;
              if (d2 < maxDistSq) {
                ctx.globalAlpha = (1 - d2 / maxDistSq) * 0.2 * intensityMul;
                ctx.beginPath();
                ctx.moveTo(particles[i].x, particles[i].y);
                ctx.lineTo(particles[j].x, particles[j].y);
                ctx.stroke();
              }
            }
          }
          ctx.restore();
        }
      }
    });

    document.addEventListener('visibilitychange', loop.syncVisibility);
    loop.syncVisibility();
    return () => {
      document.removeEventListener('visibilitychange', loop.syncVisibility);
      loop.dispose();
      ro?.disconnect();
      canvas.width = 0;
      canvas.height = 0;
    };
  }, [caps.canvasEnabled, caps.maxDpr, caps.maxParticles, preset, isLight, isDarkScene, inCombat, intensityMul, blindZoneOffline]);

  const layer1Opacity = isDarkScene
    ? 'opacity-[0.11]'
    : isLight
      ? 'opacity-[0.13]'
      : bgSettings.intensity === 'vivid'
        ? 'opacity-[0.36]'
        : 'opacity-[0.28]';

  return (
    <div
      aria-hidden="true"
      data-atmosphere-preset={preset}
      data-motion-quality={effectiveQuality}
      className="pointer-events-none absolute inset-0 overflow-hidden select-none z-0"
    >
      {/* Layer 1: Static Image / SVG Fallback + Crossfade + Restrained Ken Burns + Desktop 2.5D Parallax */}
      <div
        ref={parallaxRef}
        className={`absolute -inset-6 transition-[opacity,filter,transform] duration-700 ease-out ${layer1Opacity} ${
          blindZoneOffline && caps.stateFiltersEnabled ? 'saturate-[0.25] contrast-[1.04] brightness-[0.92]' : ''
        }`}
      >
        {fadingPrev && (
          <div
            key={fadingPrev.key}
            className="absolute inset-0 z-[1] blur-[22px] stage-crossfade-out pointer-events-none"
          >
            {fadingPrev.url ? (
              <img src={fadingPrev.url} alt="" className="w-full h-full object-cover" />
            ) : (
              <Suspense fallback={null}>
                <LazySceneIllustration theme={fadingPrev.theme} className="w-full h-full" />
              </Suspense>
            )}
          </div>
        )}

        <div
          className={`w-full h-full ${isLight ? 'blur-[12px] saturate-[1.08]' : 'blur-[8px] saturate-[1.18] contrast-[1.06]'} ${
            caps.kenBurnsEnabled ? 'epic-bg-ken-burns' : 'scale-105'
          }`}
        >
          {image ? (
            <svg className="w-full h-full">
              <image
                href={image}
                width="100%"
                height="100%"
                preserveAspectRatio="xMidYMid slice"
                onError={() => {
                  if (image === sceneAsset?.webp) setFailedWebp(image);
                }}
              />
            </svg>
          ) : (
            <Suspense fallback={<div className="w-full h-full bg-gradient-to-br from-[#0c1424] to-[#1a1822]" />}>
              <LazySceneIllustration theme={artTheme} className="w-full h-full" />
            </Suspense>
          )}
        </div>
      </div>

      {/* Layer 2A: Preset Environmental Lighting Overlays */}
      {caps.stateFiltersEnabled && !blindZoneOffline && (
        <>
          {(preset === 'lighthouse_gale' || artTheme === 'lighthouse') && !isDarkScene && (
            <div className="epic-lighthouse-beam absolute -top-24 left-1/2 w-[140%] h-[70%] -translate-x-1/2 opacity-40" />
          )}
          {!isLight && !isDarkScene && bgSettings.intensity !== 'soft' && (preset === 'manor_storm' || preset === 'lighthouse_gale') && (
            <div className="epic-storm-flash absolute inset-0" />
          )}
          {preset === 'cold_fog_flicker' && !isLight && (
            <div className="epic-tube-flicker absolute inset-0" />
          )}
          {preset === 'orpheus_abyss' && !isLight && (
            <div className="epic-crt-scanlines absolute inset-0" />
          )}
          {(preset === 'torch_embers' || preset === 'celadon_rain' || preset === 'cold_fog_flicker' || preset === 'steam_drift' || preset === 'firefly_glade') && (
            <div
              className={`epic-mist-drift absolute -inset-x-16 bottom-0 h-2/5 ${
                isLight ? 'opacity-20' : 'opacity-45'
              }`}
              style={{
                background:
                  preset === 'torch_embers'
                    ? 'radial-gradient(ellipse 68% 58% at 50% 100%, rgba(249, 115, 22, 0.16), transparent 72%)'
                    : preset === 'firefly_glade'
                      ? 'radial-gradient(ellipse 70% 60% at 45% 100%, rgba(163, 230, 148, 0.14), transparent 72%)'
                      : preset === 'cold_fog_flicker'
                        ? 'radial-gradient(ellipse 75% 65% at 50% 100%, rgba(103, 212, 232, 0.13), transparent 72%)'
                        : 'radial-gradient(ellipse 75% 65% at 50% 100%, rgba(148, 198, 218, 0.15), transparent 72%)'
              }}
            />
          )}
          <div
            className={`stage-hearth-glow absolute -inset-10 pointer-events-none ${
              isLight ? 'opacity-25' : 'opacity-65'
            }`}
            style={{
              background: isLight
                ? 'radial-gradient(ellipse 72% 48% at 50% 0%, rgba(217, 152, 56, 0.14), transparent 72%)'
                : 'radial-gradient(ellipse 68% 44% at 50% -6%, rgba(234, 179, 84, 0.22), transparent 68%), radial-gradient(ellipse 56% 40% at 88% 92%, rgba(217, 119, 6, 0.14), transparent 72%)'
            }}
          />
          <div
            className={`epic-aurora-drift absolute -inset-12 transition-opacity duration-700 ${
              isLight ? 'opacity-36' : 'opacity-72'
            }`}
            style={{
              background: inCombat
                ? 'radial-gradient(ellipse 65% 45% at 22% 18%, rgba(220, 68, 55, 0.18), transparent 70%), radial-gradient(ellipse 55% 45% at 82% 82%, rgba(217, 119, 6, 0.14), transparent 72%)'
                : omenTension >= 4
                  ? 'radial-gradient(ellipse 65% 45% at 75% 15%, rgba(167, 139, 250, 0.19), transparent 70%), radial-gradient(ellipse 55% 45% at 20% 80%, rgba(244, 63, 94, 0.12), transparent 72%)'
                  : 'radial-gradient(ellipse 70% 48% at 50% 8%, var(--scene-glow, color-mix(in srgb, var(--accent) 22%, transparent)), transparent 74%)'
            }}
          />
        </>
      )}

      {/* Layer 2B: Live Visibility-Aware Canvas Particles (Unmounted in Static Mode) */}
      {caps.canvasEnabled && <canvas ref={canvasRef} className="absolute inset-0 w-full h-full block" />}

      {/* Layer 3: Reading-Protection Scrim + State-Reactive Edge Vignettes (Edges Only) */}
      <div
        className="absolute inset-0 transition-all duration-700"
        style={{
          background: blindZoneOffline
            ? isLight
              ? 'radial-gradient(ellipse 76% 72% at 50% 46%, rgba(210, 222, 218, 0.08), rgba(40, 64, 58, 0.18) 100%)'
              : 'radial-gradient(ellipse 72% 68% at 50% 46%, rgba(12, 22, 20, 0.24), rgba(6, 12, 11, 0.72) 100%)'
            : isDarkScene
              ? isLight
                ? 'radial-gradient(ellipse at center, rgba(98, 68, 40, 0.04), rgba(61, 39, 22, 0.19))'
                : 'radial-gradient(ellipse 64% 58% at 50% 44%, rgba(6, 10, 20, 0.26), rgba(3, 6, 14, 0.74) 100%)'
              : inCombat
                ? 'radial-gradient(ellipse 72% 66% at 50% 48%, transparent 54%, rgba(185, 28, 28, 0.15) 100%)'
                : isLight
                  ? 'radial-gradient(ellipse 78% 74% at 50% 46%, rgba(247, 241, 228, 0.22) 52%, rgba(124, 78, 34, 0.11) 100%)'
                  : 'radial-gradient(ellipse 76% 72% at 50% 46%, rgba(19, 13, 9, 0.18) 50%, rgba(11, 7, 4, 0.62) 100%)'
        }}
      />

      {lowSanity && caps.stateFiltersEnabled && !blindZoneOffline && (
        <div className="stage-low-san-vignette absolute inset-0" />
      )}

      {activeHalo && caps.stateFiltersEnabled && (
        <div
          key={`${activeHalo}_${edgeHaloTick}`}
          className={`absolute inset-0 ${
            activeHalo === 'critical'
              ? 'stage-edge-halo-critical'
              : activeHalo === 'fumble'
                ? 'stage-edge-halo-fumble'
                : 'stage-edge-halo-madness'
          }`}
        />
      )}

      {activeTear && caps.stateFiltersEnabled && (
        <div key={signalTearTick} className="stage-signal-tear absolute inset-0" />
      )}
    </div>
  );
}
