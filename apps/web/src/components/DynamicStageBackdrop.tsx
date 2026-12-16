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

const DISCOVERY_BLOOM_EVENT = 'tavern:discovery-bloom';

export function triggerStageDiscoveryBloom(): void {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(new CustomEvent(DISCOVERY_BLOOM_EVENT));
  } catch {
    // ignore environments without CustomEvent support
  }
}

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
  edgeHaloKind?: 'critical' | 'fumble' | 'madness' | 'discovery' | null;
  edgeHaloTick?: number;
  discoveryBloomTick?: number;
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
  depth: 0 | 1 | 2; // 0 = far dust, 1 = mid weather/motes, 2 = near foreground bokeh
  kind: 'streak' | 'puff' | 'mote' | 'wind' | 'bokeh' | 'petal';
}

interface VolumetricPalette {
  shaftA: string;
  shaftB: string;
  ribbonA: string;
  ribbonB: string;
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
      return ['245, 206, 132', '176, 198, 224', '255, 232, 176'];
    case 'cold_fog_flicker':
      return ['134, 214, 232', '248, 113, 113', '186, 230, 253'];
    case 'steam_drift':
      return ['216, 230, 245', '251, 191, 36', '245, 218, 162'];
    case 'torch_embers':
      return ['251, 146, 60', '253, 210, 116', '254, 240, 180'];
    case 'stardust_motes':
      return ['196, 165, 253', '147, 197, 253', '245, 200, 108'];
    case 'manor_storm':
      return ['165, 196, 228', '234, 190, 118', '252, 224, 164'];
    case 'orpheus_abyss':
      return ['96, 196, 242', '148, 163, 184', '186, 236, 255'];
    case 'celadon_rain':
      return ['152, 224, 212', '249, 115, 86', '253, 218, 164'];
    case 'lighthouse_gale':
      return ['168, 214, 232', '251, 191, 36', '254, 240, 184'];
    case 'firefly_glade':
      return ['190, 242, 100', '253, 224, 120', '254, 243, 199'];
    case 'sky_wind_gold':
      return ['253, 214, 122', '255, 244, 214', '251, 191, 36'];
  }
}

function volumetricPaletteForPreset(
  preset: AtmospherePresetId,
  isLight: boolean,
  inCombat: boolean,
  omenTension: number
): VolumetricPalette {
  if (inCombat) {
    return isLight
      ? {
          shaftA: 'rgba(185, 28, 28, 0.08)',
          shaftB: 'rgba(217, 119, 6, 0.07)',
          ribbonA: 'rgba(185, 28, 28, 0.09)',
          ribbonB: 'rgba(194, 65, 12, 0.07)'
        }
      : {
          shaftA: 'rgba(249, 115, 22, 0.14)',
          shaftB: 'rgba(220, 38, 38, 0.11)',
          ribbonA: 'rgba(234, 88, 12, 0.16)',
          ribbonB: 'rgba(185, 28, 28, 0.14)'
        };
  }
  if (omenTension >= 4) {
    return isLight
      ? {
          shaftA: 'rgba(124, 58, 237, 0.07)',
          shaftB: 'rgba(180, 122, 42, 0.08)',
          ribbonA: 'rgba(109, 40, 217, 0.08)',
          ribbonB: 'rgba(180, 83, 9, 0.06)'
        }
      : {
          shaftA: 'rgba(167, 139, 250, 0.15)',
          shaftB: 'rgba(245, 194, 107, 0.12)',
          ribbonA: 'rgba(139, 92, 246, 0.15)',
          ribbonB: 'rgba(234, 179, 84, 0.11)'
        };
  }
  if (isLight) {
    switch (preset) {
      case 'orpheus_abyss':
      case 'cold_fog_flicker':
        return {
          shaftA: 'rgba(56, 138, 168, 0.08)',
          shaftB: 'rgba(100, 130, 150, 0.06)',
          ribbonA: 'rgba(46, 114, 138, 0.08)',
          ribbonB: 'rgba(156, 118, 64, 0.06)'
        };
      case 'celadon_rain':
        return {
          shaftA: 'rgba(20, 118, 110, 0.08)',
          shaftB: 'rgba(194, 92, 58, 0.06)',
          ribbonA: 'rgba(45, 146, 136, 0.08)',
          ribbonB: 'rgba(186, 114, 62, 0.06)'
        };
      case 'stardust_motes':
        return {
          shaftA: 'rgba(109, 40, 217, 0.07)',
          shaftB: 'rgba(180, 128, 46, 0.08)',
          ribbonA: 'rgba(109, 40, 217, 0.07)',
          ribbonB: 'rgba(180, 128, 46, 0.06)'
        };
      default:
        return {
          shaftA: 'rgba(202, 138, 42, 0.10)',
          shaftB: 'rgba(180, 114, 48, 0.07)',
          ribbonA: 'rgba(194, 132, 48, 0.09)',
          ribbonB: 'rgba(148, 102, 46, 0.06)'
        };
    }
  }
  switch (preset) {
    case 'orpheus_abyss':
      return {
        shaftA: 'rgba(56, 189, 248, 0.13)',
        shaftB: 'rgba(125, 211, 252, 0.08)',
        ribbonA: 'rgba(14, 116, 144, 0.16)',
        ribbonB: 'rgba(56, 189, 248, 0.09)'
      };
    case 'cold_fog_flicker':
      return {
        shaftA: 'rgba(103, 212, 232, 0.12)',
        shaftB: 'rgba(248, 113, 113, 0.06)',
        ribbonA: 'rgba(56, 152, 178, 0.14)',
        ribbonB: 'rgba(148, 163, 184, 0.09)'
      };
    case 'stardust_motes':
      return {
        shaftA: 'rgba(167, 139, 250, 0.14)',
        shaftB: 'rgba(245, 200, 108, 0.11)',
        ribbonA: 'rgba(139, 92, 246, 0.15)',
        ribbonB: 'rgba(96, 165, 250, 0.10)'
      };
    case 'celadon_rain':
      return {
        shaftA: 'rgba(94, 214, 198, 0.12)',
        shaftB: 'rgba(249, 115, 86, 0.09)',
        ribbonA: 'rgba(45, 168, 156, 0.14)',
        ribbonB: 'rgba(244, 114, 78, 0.10)'
      };
    case 'firefly_glade':
      return {
        shaftA: 'rgba(190, 242, 100, 0.11)',
        shaftB: 'rgba(253, 224, 120, 0.11)',
        ribbonA: 'rgba(132, 204, 22, 0.12)',
        ribbonB: 'rgba(234, 179, 84, 0.10)'
      };
    case 'torch_embers':
      return {
        shaftA: 'rgba(251, 146, 60, 0.15)',
        shaftB: 'rgba(253, 210, 116, 0.11)',
        ribbonA: 'rgba(234, 88, 12, 0.16)',
        ribbonB: 'rgba(245, 158, 11, 0.12)'
      };
    case 'sky_wind_gold':
      return {
        shaftA: 'rgba(253, 214, 122, 0.16)',
        shaftB: 'rgba(255, 244, 214, 0.11)',
        ribbonA: 'rgba(245, 180, 72, 0.15)',
        ribbonB: 'rgba(254, 240, 188, 0.10)'
      };
    case 'steam_drift':
      return {
        shaftA: 'rgba(245, 194, 107, 0.13)',
        shaftB: 'rgba(203, 213, 225, 0.09)',
        ribbonA: 'rgba(216, 230, 245, 0.12)',
        ribbonB: 'rgba(245, 194, 107, 0.10)'
      };
    case 'lighthouse_gale':
      return {
        shaftA: 'rgba(251, 191, 36, 0.14)',
        shaftB: 'rgba(148, 198, 228, 0.10)',
        ribbonA: 'rgba(125, 178, 212, 0.14)',
        ribbonB: 'rgba(251, 191, 36, 0.09)'
      };
    default:
      // warm_rain_dust, manor_storm
      return {
        shaftA: 'rgba(245, 200, 118, 0.15)',
        shaftB: 'rgba(234, 179, 84, 0.10)',
        ribbonA: 'rgba(217, 148, 56, 0.14)',
        ribbonB: 'rgba(186, 138, 76, 0.09)'
      };
  }
}

function makeParticle(
  w: number,
  h: number,
  preset: AtmospherePresetId,
  colors: string[],
  inCombat: boolean,
  blindZoneOffline: boolean,
  index: number
): Particle {
  const hue = colors[Math.floor(Math.random() * colors.length)];
  const boost = blindZoneOffline ? 0.65 : inCombat ? 1.32 : 1;

  // Stratify across 3 Z-depth planes while staying strictly inside the single particle cap:
  // ~35% near foreground soft bokeh (depth 2), ~25% far distant dust (depth 0), ~40% mid atmospheric particles (depth 1)
  const depth: 0 | 1 | 2 = index % 3 === 0 ? 2 : index % 4 === 1 ? 0 : 1;

  // Near Foreground Bokeh Sparks (Depth 2): out-of-focus cinematic depth discs & warm petals
  if (depth === 2 && !blindZoneOffline) {
    const isPetal = (preset === 'celadon_rain' || preset === 'firefly_glade') && Math.random() < 0.4;
    return {
      x: Math.random() * w,
      y: Math.random() * h,
      vx:
        preset === 'sky_wind_gold' || preset === 'steam_drift'
          ? (0.48 + Math.random() * 0.6) * boost
          : (Math.random() - 0.5) * 0.42,
      vy:
        preset === 'torch_embers' || inCombat
          ? -(0.35 + Math.random() * 0.55) * boost
          : isPetal
            ? 0.28 + Math.random() * 0.34
            : -(0.12 + Math.random() * 0.28) * boost,
      size: isPetal ? 3.8 + Math.random() * 2.8 : 4.2 + Math.random() * 4.8,
      alpha: isPetal ? 0.22 + Math.random() * 0.22 : 0.13 + Math.random() * 0.18,
      phase: Math.random() * Math.PI * 2,
      speed: 0.016 + Math.random() * 0.018,
      hue: colors[index % colors.length] ?? hue,
      depth: 2,
      kind: isPetal ? 'petal' : 'bokeh'
    };
  }

  // Far Plane Subtle Crisp Motes (Depth 0)
  if (depth === 0) {
    return {
      x: Math.random() * w,
      y: Math.random() * h,
      vx: (Math.random() - 0.5) * 0.16,
      vy: -(0.06 + Math.random() * 0.14) * boost,
      size: 1.0 + Math.random() * 1.1,
      alpha: 0.14 + Math.random() * 0.2,
      phase: Math.random() * Math.PI * 2,
      speed: 0.012 + Math.random() * 0.014,
      hue,
      depth: 0,
      kind: 'mote'
    };
  }

  // Mid Plane Weather / Streaks / Puffs / Embers (Depth 1)
  if (
    !blindZoneOffline &&
    (preset === 'warm_rain_dust' || preset === 'manor_storm' || preset === 'celadon_rain' || preset === 'lighthouse_gale')
  ) {
    const isDustOrEmber = Math.random() < (preset === 'warm_rain_dust' ? 0.46 : 0.28);
    if (isDustOrEmber) {
      return {
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.26,
        vy: -(0.14 + Math.random() * 0.3) * boost,
        size: 1.7 + Math.random() * 2.1,
        alpha: 0.22 + Math.random() * 0.34,
        phase: Math.random() * Math.PI * 2,
        speed: 0.018 + Math.random() * 0.02,
        hue: preset === 'warm_rain_dust' ? colors[0] : colors[1] ?? colors[0],
        depth: 1,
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
      depth: 1,
      kind: 'streak'
    };
  }

  if (!blindZoneOffline && preset === 'steam_drift') {
    const isWarmGlint = Math.random() < 0.32;
    return {
      x: Math.random() * w,
      y: Math.random() * h,
      vx: isWarmGlint ? 0.65 + Math.random() * 0.7 : 0.28 + Math.random() * 0.38,
      vy: -0.06 + (Math.random() - 0.5) * 0.12,
      size: isWarmGlint ? 2.2 + Math.random() * 2.4 : 12 + Math.random() * 16,
      alpha: isWarmGlint ? 0.24 + Math.random() * 0.32 : 0.06 + Math.random() * 0.08,
      phase: Math.random() * Math.PI * 2,
      speed: 0.015 + Math.random() * 0.015,
      hue: isWarmGlint ? colors[1] ?? colors[0] : colors[0],
      depth: 1,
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
      depth: 1,
      kind: isLowFog ? 'puff' : 'mote'
    };
  }

  if (!blindZoneOffline && preset === 'sky_wind_gold') {
    const isStreak = Math.random() < 0.32;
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
      depth: 1,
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
      depth: 1,
      kind: 'mote'
    };
  }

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
    depth: 1,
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
  discoveryBloomTick = 0,
  motionQuality: motionQualityProp,
  enabled: enabledProp
}: DynamicStageBackdropProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const farPlaneRef = useRef<HTMLDivElement | null>(null);
  const midPlaneRef = useRef<HTMLDivElement | null>(null);
  const mouseTargetRef = useRef({ x: 0, y: 0 });
  const mouseSmoothRef = useRef({ x: 0, y: 0 });
  const discoveryBoostRef = useRef(0);

  const [bgSettings, setBgSettings] = useState<EpicBgSettings>(() => getEpicBgSettings());
  const [failedWebp, setFailedWebp] = useState('');
  const [viewportNarrow, setViewportNarrow] = useState(() => isNarrowViewport());
  const [coarsePointer, setCoarsePointer] = useState(() => isCoarsePointer());
  const [activeTear, setActiveTear] = useState(false);
  const [activeHalo, setActiveHalo] = useState<'critical' | 'fumble' | 'madness' | 'discovery' | null>(null);
  const [discoveryBloomSeq, setDiscoveryBloomSeq] = useState(0);
  const [activeDiscoveryBloom, setActiveDiscoveryBloom] = useState(false);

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

  const [still, setStill] = useState(() => document.hidden || window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setStill(document.hidden || query.matches);
    query.addEventListener('change', sync);
    document.addEventListener('visibilitychange', sync);
    return () => {
      query.removeEventListener('change', sync);
      document.removeEventListener('visibilitychange', sync);
    };
  }, []);

  const effectiveQuality: MotionQuality =
    still || enabledProp === false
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

  // Short perimeter halo feedback on critical / fumble / SAN shock / discovery
  useEffect(() => {
    if (!edgeHaloTick || !edgeHaloKind || !caps.stateFiltersEnabled) {
      setActiveHalo(null);
      return;
    }
    setActiveHalo(edgeHaloKind);
    const timer = window.setTimeout(() => setActiveHalo(null), edgeHaloKind === 'discovery' ? 1280 : 920);
    return () => window.clearTimeout(timer);
  }, [edgeHaloTick, edgeHaloKind, caps.stateFiltersEnabled]);

  // Discovery / Easter-Egg Golden Bloom (via prop or window custom event)
  useEffect(() => {
    if (!discoveryBloomTick) return;
    setDiscoveryBloomSeq((s) => s + 1);
  }, [discoveryBloomTick]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onBloom = () => setDiscoveryBloomSeq((s) => s + 1);
    window.addEventListener(DISCOVERY_BLOOM_EVENT, onBloom);
    return () => window.removeEventListener(DISCOVERY_BLOOM_EVENT, onBloom);
  }, []);

  useEffect(() => {
    if (!discoveryBloomSeq || !caps.stateFiltersEnabled) {
      setActiveDiscoveryBloom(false);
      discoveryBoostRef.current = 0;
      return;
    }
    setActiveDiscoveryBloom(true);
    discoveryBoostRef.current = 1;
    const timer = window.setTimeout(() => {
      setActiveDiscoveryBloom(false);
      discoveryBoostRef.current = 0;
    }, 1350);
    return () => window.clearTimeout(timer);
  }, [discoveryBloomSeq, caps.stateFiltersEnabled]);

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
  const volPalette = useMemo(
    () => volumetricPaletteForPreset(preset, isLight, inCombat, omenTension),
    [preset, isLight, inCombat, omenTension]
  );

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

  // Desktop-only 3-Plane 3D Depth Parallax (Far 4px + perspective tilt, Mid 12px volumetric shafts, Foreground Canvas bokeh up to 22px)
  useEffect(() => {
    const farEl = farPlaneRef.current;
    const midEl = midPlaneRef.current;
    if (!caps.parallaxEnabled || typeof window === 'undefined') {
      mouseTargetRef.current = { x: 0, y: 0 };
      if (farEl) farEl.style.transform = '';
      if (midEl) midEl.style.transform = '';
      return;
    }
    const onMove = (e: MouseEvent) => {
      if (document.hidden) return;
      const nx = Math.max(-1, Math.min(1, (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2));
      const ny = Math.max(-1, Math.min(1, (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2));
      mouseTargetRef.current = { x: nx, y: ny };

      if (farPlaneRef.current) {
        const fx = (-nx * 4.5).toFixed(1);
        const fy = (-ny * 3.2).toFixed(1);
        const ry = (nx * 0.72).toFixed(2);
        const rx = (-ny * 0.52).toFixed(2);
        farPlaneRef.current.style.transform = `perspective(1200px) translate3d(${fx}px, ${fy}px, 0) rotateY(${ry}deg) rotateX(${rx}deg) scale(1.05)`;
      }
      if (midPlaneRef.current) {
        const mx = (-nx * 12).toFixed(1);
        const my = (-ny * 8).toFixed(1);
        midPlaneRef.current.style.transform = `translate3d(${mx}px, ${my}px, 0)`;
      }
    };
    const onLeave = () => {
      mouseTargetRef.current = { x: 0, y: 0 };
      if (farPlaneRef.current) farPlaneRef.current.style.transform = '';
      if (midPlaneRef.current) midPlaneRef.current.style.transform = '';
    };
    window.addEventListener('mousemove', onMove, { passive: true });
    window.addEventListener('mouseleave', onLeave, { passive: true });
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseleave', onLeave);
      mouseTargetRef.current = { x: 0, y: 0 };
      if (farPlaneRef.current) farPlaneRef.current.style.transform = '';
      if (midPlaneRef.current) midPlaneRef.current.style.transform = '';
    };
  }, [caps.parallaxEnabled]);

  // Single Visibility-Aware Canvas rendering Depth-Stratified Particles (Far Dust + Mid Weather + Near Foreground Bokeh)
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
      const areaEstimate = Math.floor((width * height) / 24000);
      const strictCap = Math.min(44, caps.maxParticles);
      const count = Math.min(strictCap, Math.max(Math.min(12, strictCap), areaEstimate));
      particles = Array.from({ length: count }, (_, idx) =>
        makeParticle(width, height, preset, colors, inCombat, blindZoneOffline, idx)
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

        // Smoothly interpolate mouse parallax inside canvas loop (zero React re-renders)
        if (caps.parallaxEnabled) {
          const lerp = Math.min(0.28, 0.08 * step);
          mouseSmoothRef.current.x += (mouseTargetRef.current.x - mouseSmoothRef.current.x) * lerp;
          mouseSmoothRef.current.y += (mouseTargetRef.current.y - mouseSmoothRef.current.y) * lerp;
        } else {
          mouseSmoothRef.current.x = 0;
          mouseSmoothRef.current.y = 0;
        }

        const mx = mouseSmoothRef.current.x;
        const my = mouseSmoothRef.current.y;
        const bloomBoost = discoveryBoostRef.current > 0 ? 1.45 : 1;
        const intensityScale =
          (isDarkScene ? 0.58 : isLight ? 0.72 : 1) * intensityMul * (blindZoneOffline ? 0.68 : 1) * bloomBoost;

        for (const p of particles) {
          p.phase += p.speed * step;
          const sway = p.speed > 0 ? Math.sin(p.phase) * (p.depth === 2 ? 0.34 : 0.22) : 0;
          p.x += (p.vx + sway) * step;
          p.y += p.vy * step;

          if (p.x < -48) p.x = width + 24;
          if (p.x > width + 48) p.x = -24;
          if (p.y < -36) p.y = height + 24;
          if (p.y > height + 36) p.y = -24;

          // Depth-scaled parallax offset (Near foreground bokeh moves furthest for true 3D depth)
          const pxFactor = p.depth === 2 ? -22 : p.depth === 1 ? -10 : -4;
          const pyFactor = p.depth === 2 ? -15 : p.depth === 1 ? -6.5 : -2.5;
          const drawX = p.x + mx * pxFactor;
          const drawY = p.y + my * pyFactor;

          const pulse = p.speed > 0 ? 0.62 + 0.38 * Math.sin(p.phase * 1.4) : 1;
          const a = Math.max(0.03, Math.min(0.82, p.alpha * pulse * intensityScale));
          const activeHue = discoveryBoostRef.current > 0 && p.depth === 2 ? '253, 224, 120' : p.hue;

          if (p.kind === 'streak') {
            ctx.strokeStyle = `rgba(${activeHue}, ${a})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(drawX, drawY);
            ctx.lineTo(drawX + p.vx * 2.1, drawY + p.size);
            ctx.stroke();
          } else if (p.kind === 'wind') {
            const grad = ctx.createLinearGradient(drawX, drawY, drawX + p.size, drawY - 3);
            grad.addColorStop(0, `rgba(${activeHue}, 0)`);
            grad.addColorStop(0.5, `rgba(${activeHue}, ${a})`);
            grad.addColorStop(1, `rgba(${activeHue}, 0)`);
            ctx.strokeStyle = grad;
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(drawX, drawY);
            ctx.lineTo(drawX + p.size, drawY - 3);
            ctx.stroke();
          } else if (p.kind === 'bokeh') {
            // Soft out-of-focus foreground bokeh disc + delicate specular rim
            const glowR = p.size * 3.4;
            const grad = ctx.createRadialGradient(drawX, drawY, 0, drawX, drawY, glowR);
            grad.addColorStop(0, `rgba(${activeHue}, ${Math.min(0.55, a * 1.15)})`);
            grad.addColorStop(0.38, `rgba(${activeHue}, ${a * 0.48})`);
            grad.addColorStop(0.75, `rgba(${activeHue}, ${a * 0.14})`);
            grad.addColorStop(1, `rgba(${activeHue}, 0)`);
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(drawX, drawY, glowR, 0, Math.PI * 2);
            ctx.fill();

            if (!isLight && a > 0.1) {
              ctx.strokeStyle = `rgba(${activeHue}, ${a * 0.22})`;
              ctx.lineWidth = 0.8;
              ctx.beginPath();
              ctx.arc(drawX, drawY, p.size * 1.55, 0, Math.PI * 2);
              ctx.stroke();
            }
          } else if (p.kind === 'petal') {
            ctx.save();
            ctx.translate(drawX, drawY);
            ctx.rotate(p.phase * 0.85);
            ctx.fillStyle = `rgba(${activeHue}, ${a * 0.72})`;
            ctx.beginPath();
            ctx.ellipse(0, 0, p.size * 1.25, p.size * 0.52, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          } else {
            const mul =
              p.kind === 'puff'
                ? 2.8
                : preset === 'firefly_glade' || preset === 'stardust_motes'
                  ? 3.1
                  : 2.2;
            const glowR = p.size * mul;
            const grad = ctx.createRadialGradient(drawX, drawY, 0, drawX, drawY, glowR);
            grad.addColorStop(0, `rgba(${activeHue}, ${a})`);
            grad.addColorStop(0.45, `rgba(${activeHue}, ${a * 0.42})`);
            grad.addColorStop(1, `rgba(${activeHue}, 0)`);
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(drawX, drawY, glowR, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // Restrained constellation filaments for arcane & sky presets
        if (!blindZoneOffline && !isLight && (preset === 'stardust_motes' || preset === 'sky_wind_gold')) {
          ctx.save();
          ctx.strokeStyle =
            preset === 'stardust_motes' ? 'rgba(167, 139, 250, 0.34)' : 'rgba(245, 200, 108, 0.28)';
          ctx.lineWidth = 0.6;
          const maxDistSq = 104 * 104;
          for (let i = 0; i < particles.length; i++) {
            if (particles[i].depth === 2) continue;
            for (let j = i + 1; j < Math.min(particles.length, i + 6); j++) {
              if (particles[j].depth === 2) continue;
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
  }, [
    caps.canvasEnabled,
    caps.maxDpr,
    caps.maxParticles,
    caps.parallaxEnabled,
    preset,
    isLight,
    isDarkScene,
    inCombat,
    intensityMul,
    blindZoneOffline
  ]);

  const layer1Opacity = isDarkScene
    ? 'opacity-[0.12]'
    : isLight
      ? 'opacity-[0.14]'
      : bgSettings.intensity === 'vivid'
        ? 'opacity-[0.40]'
        : 'opacity-[0.31]';

  return (
    <div
      aria-hidden="true"
      data-atmosphere-preset={preset}
      data-motion-quality={effectiveQuality}
      className="pointer-events-none absolute inset-0 overflow-hidden select-none z-0"
    >
      {/* Plane 1 (Far Scenic Plane): Crisp Artwork + Crossfade + Slow Ken Burns + 3D Perspective Tilt */}
      <div
        ref={farPlaneRef}
        className={`absolute -inset-8 transition-[opacity,filter,transform] duration-500 ease-out ${layer1Opacity} ${
          blindZoneOffline && caps.stateFiltersEnabled ? 'saturate-[0.25] contrast-[1.04] brightness-[0.92]' : ''
        }`}
      >
        {fadingPrev && (
          <div
            key={fadingPrev.key}
            className="absolute inset-0 z-[1] blur-[18px] stage-crossfade-out pointer-events-none"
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
          className={`w-full h-full ${isLight ? 'blur-[10px] saturate-[1.08]' : 'blur-[6px] saturate-[1.2] contrast-[1.07]'} ${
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

      {/* Plane 2 (Mid Atmospheric Plane): Volumetric Angled God-Rays + Drifting Fog/Cloud/Ember Ribbons */}
      {caps.stateFiltersEnabled && !blindZoneOffline && (
        <div
          ref={midPlaneRef}
          className="absolute -inset-12 transition-transform duration-300 ease-out will-change-transform"
        >
          {/* Volumetric Angled Tyndall Light Shafts */}
          <div
            className={`epic-aurora-drift absolute inset-0 ${
              isLight ? 'opacity-45' : isDarkScene ? 'opacity-35' : bgSettings.intensity === 'vivid' ? 'opacity-90' : 'opacity-72'
            }`}
            style={{
              background: `linear-gradient(118deg, transparent 8%, ${volPalette.shaftA} 21%, transparent 33%, ${volPalette.shaftB} 52%, transparent 65%, ${volPalette.shaftA} 80%, transparent 94%)`
            }}
          />
          <div
            className={`stage-hearth-glow absolute inset-0 ${isLight ? 'opacity-30' : isDarkScene ? 'opacity-28' : 'opacity-62'}`}
            style={{
              background: `conic-gradient(from 148deg at 22% -10%, transparent 0deg, ${volPalette.shaftA} 18deg, transparent 36deg, ${volPalette.shaftB} 54deg, transparent 74deg)`
            }}
          />

          {/* Preset-Specific Atmospheric Accents */}
          {(preset === 'lighthouse_gale' || artTheme === 'lighthouse') && !isDarkScene && (
            <div className="epic-lighthouse-beam absolute -top-24 left-1/2 w-[140%] h-[70%] -translate-x-1/2 opacity-42" />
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

          {/* Mid-Depth Atmospheric Fog / Cloud / Ember Ribbons */}
          <div
            className={`epic-mist-drift absolute -inset-x-16 bottom-0 h-1/2 ${
              isLight ? 'opacity-26' : isDarkScene ? 'opacity-32' : 'opacity-58'
            }`}
            style={{
              background: `radial-gradient(ellipse 68% 55% at 32% 100%, ${volPalette.ribbonA}, transparent 72%), radial-gradient(ellipse 62% 52% at 74% 96%, ${volPalette.ribbonB}, transparent 74%)`
            }}
          />

          <div
            className={`stage-hearth-glow absolute inset-0 ${
              isLight ? 'opacity-24' : 'opacity-65'
            }`}
            style={{
              background: isLight
                ? 'radial-gradient(ellipse 72% 48% at 50% 0%, rgba(217, 152, 56, 0.14), transparent 72%)'
                : 'radial-gradient(ellipse 68% 44% at 50% -6%, rgba(234, 179, 84, 0.22), transparent 68%), radial-gradient(ellipse 56% 40% at 88% 92%, rgba(217, 119, 6, 0.14), transparent 72%)'
            }}
          />

          {/* High Omen Tension Chromatic Shimmer / Combat Warm Ember Wash */}
          <div
            className={`epic-aurora-drift absolute inset-0 transition-opacity duration-700 ${
              isLight ? 'opacity-35' : 'opacity-76'
            }`}
            style={{
              background: inCombat
                ? 'radial-gradient(ellipse 66% 48% at 18% 16%, rgba(220, 68, 55, 0.22), transparent 68%), radial-gradient(ellipse 58% 46% at 84% 84%, rgba(234, 118, 22, 0.18), transparent 70%)'
                : omenTension >= 4
                  ? 'radial-gradient(ellipse 64% 46% at 76% 14%, rgba(167, 139, 250, 0.23), transparent 68%), radial-gradient(ellipse 58% 44% at 20% 82%, rgba(245, 194, 107, 0.16), transparent 70%)'
                  : 'radial-gradient(ellipse 70% 48% at 50% 8%, var(--scene-glow, color-mix(in srgb, var(--accent) 22%, transparent)), transparent 74%)'
            }}
          />
        </div>
      )}

      {/* Plane 3 (Near Foreground Depth Canvas): Single Visibility-Aware Canvas (Far Motes + Mid Weather + Near Bokeh) */}
      {caps.canvasEnabled && <canvas ref={canvasRef} className="absolute inset-0 w-full h-full block" />}

      {/* Layer 3: Warm Reading-Protection Scrim (Protects >= 15:1 Text Contrast) */}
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
                : 'radial-gradient(ellipse 64% 58% at 50% 44%, rgba(6, 10, 20, 0.28), rgba(3, 6, 14, 0.76) 100%)'
              : inCombat
                ? isLight
                  ? 'radial-gradient(ellipse 76% 70% at 50% 48%, rgba(247, 241, 228, 0.2) 52%, rgba(185, 28, 28, 0.14) 100%)'
                  : 'radial-gradient(ellipse 72% 66% at 50% 48%, rgba(20, 12, 9, 0.2) 52%, rgba(165, 28, 24, 0.22) 100%)'
                : isLight
                  ? 'radial-gradient(ellipse 78% 74% at 50% 46%, rgba(247, 241, 228, 0.24) 52%, rgba(124, 78, 34, 0.11) 100%)'
                  : 'radial-gradient(ellipse 76% 72% at 50% 46%, rgba(19, 13, 9, 0.22) 50%, rgba(11, 7, 4, 0.64) 100%)'
        }}
      />

      {/* Reactive Perimeter Shaders (Edges Only — Never Obscure Center Text) */}
      {inCombat && caps.stateFiltersEnabled && !blindZoneOffline && !isLight && (
        <div
          className="stage-hearth-glow absolute inset-0"
          style={{
            boxShadow: 'inset 0 0 76px rgba(220, 56, 38, 0.22), inset 0 0 130px rgba(217, 119, 6, 0.12)'
          }}
        />
      )}

      {omenTension >= 4 && !inCombat && caps.stateFiltersEnabled && !blindZoneOffline && !isLight && (
        <div
          className="stage-hearth-glow absolute inset-0"
          style={{
            boxShadow: 'inset 0 0 68px rgba(147, 51, 234, 0.18), inset 0 0 112px rgba(234, 179, 84, 0.11)'
          }}
        />
      )}

      {lowSanity && caps.stateFiltersEnabled && !blindZoneOffline && (
        <div className="stage-low-san-vignette absolute inset-0" />
      )}

      {activeHalo && caps.stateFiltersEnabled && (
        <div
          key={`${activeHalo}_${edgeHaloTick}`}
          className={`absolute inset-0 ${
            activeHalo === 'critical' || activeHalo === 'discovery'
              ? 'stage-edge-halo-critical'
              : activeHalo === 'fumble'
                ? 'stage-edge-halo-fumble'
                : 'stage-edge-halo-madness'
          }`}
        />
      )}

      {(activeDiscoveryBloom || activeHalo === 'discovery') && caps.stateFiltersEnabled && (
        <div
          key={`bloom_${discoveryBloomSeq}_${edgeHaloTick}`}
          className="stage-edge-halo-critical absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 68% 42% at 50% 4%, rgba(254, 240, 138, 0.22), rgba(234, 179, 84, 0.08) 48%, transparent 74%)',
            boxShadow: 'inset 0 0 74px rgba(251, 191, 36, 0.34), inset 0 0 24px rgba(254, 243, 199, 0.22)'
          }}
        />
      )}

      {activeTear && caps.stateFiltersEnabled && (
        <div key={signalTearTick} className="stage-signal-tear absolute inset-0" />
      )}
    </div>
  );
}
