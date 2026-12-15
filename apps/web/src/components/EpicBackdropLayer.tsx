import { useEffect, useRef, useState } from 'react';
import { resolveSceneArtwork } from '../utils/artworkManifest';
import {
  getEpicBgSettings,
  subscribeEpicBgSettings,
  type EpicBgMood
} from '../utils/epicBgPrefs';
import type { SceneArtTheme } from '../utils/sceneTheme';

interface EpicBackdropLayerProps {
  artTheme: SceneArtTheme;
  backdropDataUrl?: string | null;
  themeMode: 'dark' | 'light';
  isDarkScene: boolean;
  inCombat: boolean;
  omenTension: number;
  enabled: boolean;
}

type WeatherMode = Exclude<EpicBgMood, 'auto'>;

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
}

function weatherForTheme(artTheme: SceneArtTheme): WeatherMode {
  switch (artTheme) {
    case 'campus':
      return 'rain_crimson';
    case 'celadon_town':
      return 'rain_celadon';
    case 'manor':
      return 'rain_storm';
    case 'lighthouse':
      return 'lighthouse_rain';
    case 'train':
      return 'snow';
    case 'acorn_bell':
      return 'fireflies';
    case 'sky_ark':
      return 'sky_wind';
    case 'dnd_academy':
      return 'arcane';
    case 'dnd_ruins':
      return 'embers';
    default:
      return 'stardust';
  }
}

function paletteForMode(mode: WeatherMode, lightPaper: boolean): string[] {
  if (lightPaper) {
    switch (mode) {
      case 'rain_crimson':
      case 'rain_storm':
      case 'lighthouse_rain':
        return ['94, 114, 134', '148, 124, 92'];
      case 'rain_celadon':
        return ['72, 128, 124', '178, 86, 62'];
      case 'snow':
        return ['120, 146, 174', '168, 152, 130'];
      case 'fireflies':
      case 'sky_wind':
      case 'stardust':
      case 'embers':
        return ['184, 122, 42', '156, 102, 46'];
      case 'arcane':
        return ['74, 112, 168', '166, 118, 52'];
    }
  }
  switch (mode) {
    case 'rain_crimson':
      return ['164, 198, 232', '248, 113, 113'];
    case 'rain_celadon':
      return ['152, 224, 212', '249, 115, 86'];
    case 'rain_storm':
      return ['165, 196, 228', '226, 188, 120'];
    case 'lighthouse_rain':
      return ['168, 214, 232', '251, 191, 36'];
    case 'snow':
      return ['226, 238, 250', '186, 214, 240'];
    case 'fireflies':
      return ['253, 224, 120', '163, 230, 148'];
    case 'sky_wind':
      return ['253, 214, 122', '255, 244, 214'];
    case 'arcane':
      return ['147, 197, 253', '245, 200, 108', '196, 165, 253'];
    case 'embers':
      return ['251, 146, 60', '253, 210, 116'];
    default:
      return ['245, 196, 105', '253, 230, 168'];
  }
}

function makeParticle(w: number, h: number, mode: WeatherMode, colors: string[], inCombat: boolean): Particle {
  const hue = colors[Math.floor(Math.random() * colors.length)];
  const boost = inCombat ? 1.35 : 1;
  if (mode === 'rain_crimson' || mode === 'rain_celadon' || mode === 'rain_storm' || mode === 'lighthouse_rain') {
    const isEmberAccent = Math.random() < 0.24;
    if (isEmberAccent) {
      return {
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.25,
        vy: -(0.18 + Math.random() * 0.35) * boost,
        size: 1.6 + Math.random() * 2.2,
        alpha: 0.22 + Math.random() * 0.36,
        phase: Math.random() * Math.PI * 2,
        speed: 0.018 + Math.random() * 0.02,
        hue: colors[1] ?? colors[0]
      };
    }
    return {
      x: Math.random() * w,
      y: Math.random() * h,
      vx: -0.9 - Math.random() * 0.8,
      vy: (4.2 + Math.random() * 3.2) * boost,
      size: 10 + Math.random() * 14,
      alpha: 0.12 + Math.random() * 0.16,
      phase: 0,
      speed: 0,
      hue: colors[0]
    };
  }
  if (mode === 'snow') {
    return {
      x: Math.random() * w,
      y: Math.random() * h,
      vx: -1.1 - Math.random() * 0.9,
      vy: 0.65 + Math.random() * 0.85,
      size: 1.4 + Math.random() * 2.4,
      alpha: 0.25 + Math.random() * 0.4,
      phase: Math.random() * Math.PI * 2,
      speed: 0.02 + Math.random() * 0.02,
      hue
    };
  }
  if (mode === 'sky_wind') {
    const isStreak = Math.random() < 0.28;
    return {
      x: Math.random() * w,
      y: Math.random() * h,
      vx: (isStreak ? 1.5 + Math.random() * 1.4 : 0.35 + Math.random() * 0.55) * boost,
      vy: -0.15 - Math.random() * 0.32,
      size: isStreak ? 24 + Math.random() * 32 : 1.6 + Math.random() * 2.4,
      alpha: isStreak ? 0.12 + Math.random() * 0.14 : 0.28 + Math.random() * 0.42,
      phase: Math.random() * Math.PI * 2,
      speed: isStreak ? 0 : 0.024 + Math.random() * 0.02,
      hue
    };
  }
  if (mode === 'embers' || mode === 'arcane') {
    return {
      x: Math.random() * w,
      y: Math.random() * h,
      vx: (Math.random() - 0.5) * 0.45,
      vy: -(0.35 + Math.random() * 0.65) * boost,
      size: 1.5 + Math.random() * 2.4,
      alpha: 0.25 + Math.random() * 0.45,
      phase: Math.random() * Math.PI * 2,
      speed: 0.025 + Math.random() * 0.025,
      hue
    };
  }
  // fireflies & stardust
  return {
    x: Math.random() * w,
    y: Math.random() * h,
    vx: (Math.random() - 0.5) * 0.35,
    vy: (Math.random() - 0.5) * 0.28 - 0.08,
    size: 1.8 + Math.random() * 2.6,
    alpha: 0.26 + Math.random() * 0.48,
    phase: Math.random() * Math.PI * 2,
    speed: 0.02 + Math.random() * 0.025,
    hue
  };
}

export default function EpicBackdropLayer({
  artTheme,
  backdropDataUrl,
  themeMode,
  isDarkScene,
  inCombat,
  omenTension,
  enabled
}: EpicBackdropLayerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const parallaxRef = useRef<HTMLDivElement | null>(null);
  const sceneAsset = resolveSceneArtwork(artTheme);
  const [failedWebp, setFailedWebp] = useState('');
  const [bgSettings, setBgSettings] = useState(() => getEpicBgSettings());
  useEffect(() => subscribeEpicBgSettings(setBgSettings), []);

  const image = backdropDataUrl?.startsWith('data:image/') ? backdropDataUrl
    : sceneAsset?.webp && sceneAsset.webp !== failedWebp ? sceneAsset.webp : sceneAsset?.src;
  const isLight = themeMode === 'light';
  const mode: WeatherMode = bgSettings.mood === 'auto' ? weatherForTheme(artTheme) : bgSettings.mood;
  const intensityMul = bgSettings.intensity === 'soft' ? 0.65 : bgSettings.intensity === 'vivid' ? 1.42 : 1;

  // Desktop mouse parallax on Layer 1 blurred artwork echo (disabled on touch/mobile/hidden)
  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return;
    if (window.matchMedia?.('(pointer: coarse)').matches || window.innerWidth < 768) return;
    const onMove = (e: MouseEvent) => {
      if (document.hidden || !parallaxRef.current) return;
      const nx = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * -14;
      const ny = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * -10;
      parallaxRef.current.style.transform = `translate3d(${nx.toFixed(1)}px, ${ny.toFixed(1)}px, 0)`;
    };
    window.addEventListener('mousemove', onMove, { passive: true });
    return () => window.removeEventListener('mousemove', onMove);
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastFrame = 0;
    let width = 0;
    let height = 0;
    const colors = paletteForMode(mode, isLight);
    let particles: Particle[] = [];

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5, Math.sqrt(2_500_000 / (width * height)));
      if (particles.length && canvas.width === Math.floor(width * dpr) && canvas.height === Math.floor(height * dpr)) return;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const targetCount = Math.min(44, Math.max(20, Math.floor((width * height) / 26000)));
      particles = Array.from({ length: targetCount }, () => makeParticle(width, height, mode, colors, inCombat));
    };

    resize();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    if (ro && canvas.parentElement) ro.observe(canvas.parentElement);

    const draw = (now: number) => {
      if (document.hidden) return;
      rafId = window.requestAnimationFrame(draw);
      const elapsed = now - lastFrame;
      if (elapsed < 1000 / 30 - 1) return;
      const step = Math.min(3, elapsed * 0.06);
      lastFrame = now;
      ctx.clearRect(0, 0, width, height);
      const isRainMode =
        mode === 'rain_crimson' || mode === 'rain_celadon' || mode === 'rain_storm' || mode === 'lighthouse_rain';
      const intensityScale = (isDarkScene ? 0.58 : isLight ? 0.72 : 1) * intensityMul;

      for (const p of particles) {
        p.phase += p.speed * step;
        const sway = p.speed > 0 ? Math.sin(p.phase) * 0.25 : 0;
        p.x += (p.vx + sway) * step;
        p.y += p.vy * step;

        if (p.x < -40) p.x = width + 20;
        if (p.x > width + 40) p.x = -20;
        if (p.y < -30) p.y = height + 20;
        if (p.y > height + 30) p.y = -20;

        const pulse = p.speed > 0 ? 0.6 + 0.4 * Math.sin(p.phase * 1.4) : 1;
        const a = Math.max(0.04, Math.min(0.82, p.alpha * pulse * intensityScale));

        if (isRainMode && p.speed === 0) {
          ctx.strokeStyle = `rgba(${p.hue}, ${a})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x + p.vx * 2.2, p.y + p.size);
          ctx.stroke();
        } else if (mode === 'sky_wind' && p.speed === 0) {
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
          const glowR = p.size * (mode === 'fireflies' || mode === 'arcane' || mode === 'stardust' ? 3.2 : 2.1);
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
      // Faint celestial constellation lines for arcane / stardust / sky_wind moods
      if ((mode === 'arcane' || mode === 'stardust' || mode === 'sky_wind') && !isLight) {
        ctx.save();
        ctx.strokeStyle = mode === 'arcane' ? 'rgba(147, 197, 253, 0.4)' : 'rgba(245, 200, 108, 0.32)';
        ctx.lineWidth = 0.6;
        const maxDistSq = 105 * 105;
        for (let i = 0; i < particles.length; i++) {
          for (let j = i + 1; j < Math.min(particles.length, i + 6); j++) {
            const dx = particles[i].x - particles[j].x;
            const dy = particles[i].y - particles[j].y;
            const d2 = dx * dx + dy * dy;
            if (d2 < maxDistSq) {
              ctx.globalAlpha = (1 - d2 / maxDistSq) * 0.22 * intensityMul;
              ctx.beginPath();
              ctx.moveTo(particles[i].x, particles[i].y);
              ctx.lineTo(particles[j].x, particles[j].y);
              ctx.stroke();
            }
          }
        }
        ctx.restore();
      }
    };

    const syncVisibility = () => {
      window.cancelAnimationFrame(rafId);
      if (!document.hidden) {
        lastFrame = performance.now();
        rafId = window.requestAnimationFrame(draw);
      }
    };
    document.addEventListener('visibilitychange', syncVisibility);
    syncVisibility();
    return () => {
      document.removeEventListener('visibilitychange', syncVisibility);
      window.cancelAnimationFrame(rafId);
      ro?.disconnect();
    };
  }, [enabled, mode, isLight, isDarkScene, inCombat, intensityMul]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden select-none z-0"
    >
      {/* Layer 1: Softly Blurred Living World Artwork Echo (Ken Burns Breathing + Desktop Parallax) */}
      {image && (
        <div
          ref={parallaxRef}
          className={`absolute -inset-6 transition-all duration-700 ease-out ${
            isDarkScene
              ? 'opacity-[0.06]'
              : isLight
                ? 'opacity-[0.075]'
                : bgSettings.intensity === 'vivid'
                  ? 'opacity-[0.23]'
                  : 'opacity-[0.18]'
          }`}
        >
          <div
            className={`w-full h-full blur-[22px] saturate-[1.08] ${
              enabled ? 'epic-bg-ken-burns' : 'scale-105'
            }`}
          >
            <svg className="w-full h-full">
              <image href={image} width="100%" height="100%" preserveAspectRatio="xMidYMid slice"
                onError={() => { if (image === sceneAsset?.webp) setFailedWebp(image); }} />
            </svg>
          </div>
        </div>
      )}

      {/* Layer 2: Volumetric Ambient Light / Sweeping Lighthouse Beam / Mist / Distant Storm */}
      {enabled && (mode === 'lighthouse_rain' || artTheme === 'lighthouse') && !isDarkScene && (
        <div className="epic-lighthouse-beam absolute -top-24 left-1/2 w-[140%] h-[70%] -translate-x-1/2 opacity-40" />
      )}
      {enabled && !isLight && !isDarkScene && bgSettings.intensity !== 'soft' &&
        (mode === 'rain_storm' || mode === 'rain_crimson' || mode === 'lighthouse_rain') && (
        <div className="epic-storm-flash absolute inset-0 pointer-events-none" />
      )}
      {enabled && (mode === 'rain_celadon' || mode === 'lighthouse_rain' || mode === 'fireflies') && (
        <div
          className={`epic-mist-drift pointer-events-none absolute -inset-x-16 bottom-0 h-2/5 ${
            isLight ? 'opacity-20' : 'opacity-45'
          }`}
          style={{
            background:
              mode === 'fireflies'
                ? 'radial-gradient(ellipse 70% 60% at 45% 100%, rgba(163, 230, 148, 0.14), transparent 72%)'
                : 'radial-gradient(ellipse 75% 65% at 50% 100%, rgba(148, 198, 218, 0.15), transparent 72%)'
          }}
        />
      )}
      {enabled && (
        <div
          className={`epic-aurora-drift absolute -inset-12 transition-opacity duration-700 ${
            isLight ? 'opacity-35' : 'opacity-65'
          }`}
          style={{
            background: inCombat
              ? 'radial-gradient(ellipse 65% 45% at 22% 18%, rgba(220, 68, 55, 0.16), transparent 70%), radial-gradient(ellipse 55% 45% at 82% 82%, rgba(217, 119, 6, 0.12), transparent 72%)'
              : omenTension >= 4
                ? 'radial-gradient(ellipse 65% 45% at 75% 15%, rgba(167, 139, 250, 0.17), transparent 70%), radial-gradient(ellipse 55% 45% at 20% 80%, rgba(244, 63, 94, 0.1), transparent 72%)'
                : artTheme === 'celadon_town'
                  ? 'radial-gradient(ellipse 60% 42% at 78% 12%, rgba(239, 98, 68, 0.13), transparent 70%), radial-gradient(ellipse 60% 48% at 18% 76%, rgba(45, 212, 191, 0.1), transparent 74%)'
                  : artTheme === 'sky_ark'
                    ? 'radial-gradient(ellipse 72% 48% at 70% 8%, rgba(251, 191, 36, 0.18), transparent 70%), radial-gradient(ellipse 60% 45% at 20% 84%, rgba(245, 158, 11, 0.1), transparent 74%)'
                    : artTheme === 'acorn_bell'
                      ? 'radial-gradient(ellipse 65% 46% at 62% 14%, rgba(250, 204, 21, 0.14), transparent 72%), radial-gradient(ellipse 55% 45% at 24% 82%, rgba(74, 222, 128, 0.09), transparent 74%)'
                      : 'radial-gradient(ellipse 68% 45% at 50% 8%, color-mix(in srgb, var(--stage-light, var(--accent)) 16%, transparent), transparent 74%)'
          }}
        />
      )}

      {/* Layer 3: World-Specific Live Atmospheric Particle Canvas */}
      {enabled && <canvas ref={canvasRef} className="absolute inset-0 w-full h-full block" />}

      {/* Layer 4: Dynamic Darkness / Combat / Tension Vignette Framing */}
      <div
        className="absolute inset-0 transition-all duration-700"
        style={{
          background: isDarkScene
            ? isLight
              ? 'radial-gradient(ellipse at center, rgba(98, 68, 40, 0.04), rgba(61, 39, 22, 0.19))'
              : 'radial-gradient(ellipse 64% 58% at 50% 44%, rgba(6, 10, 20, 0.25), rgba(3, 6, 14, 0.72) 100%)'
            : inCombat
              ? 'radial-gradient(ellipse 72% 66% at 50% 48%, transparent 52%, rgba(185, 28, 28, 0.16) 100%)'
              : isLight
                ? 'radial-gradient(ellipse 78% 74% at 50% 46%, transparent 56%, rgba(104, 70, 36, 0.08) 100%)'
                : 'radial-gradient(ellipse 76% 72% at 50% 46%, transparent 54%, rgba(5, 8, 16, 0.45) 100%)'
        }}
      />
    </div>
  );
}
