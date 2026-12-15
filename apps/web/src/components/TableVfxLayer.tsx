import { useEffect, useRef, useState } from 'react';
import { createVisibilityAwareLoop } from '@tavern/core/browser';
import { useAppStore } from '../store/useAppStore';
import { getEpicBgSettings, getViewportMotionCapabilities, subscribeEpicBgSettings } from '../utils/epicBgPrefs';
import type { VfxBurst } from '../types/api';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  life: number;
  maxLife: number;
  color: string;
  ambient: boolean;
}

interface Shockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  alpha: number;
}

interface SlashArc {
  x: number;
  y: number;
  angle: number;
  life: number;
  maxLife: number;
  color: string;
}

function resolveAmbientPalette(location: string, tension: string, rulesetPackId: string, theme: 'dark' | 'light') {
  const combined = `${location} ${tension}`;
  if (/战斗|危机|高危|紧绷|遭遇|血|火|失控/.test(combined)) {
    return {
      mode: 'embers' as const,
      colors: theme === 'dark' ? ['#f97316', '#ef4444', '#fbbf24'] : ['#c2410c', '#dc2626', '#d97706'],
      count: 26
    };
  }
  if (/雪|列车|暴风|夜|雨|雾|港|雾都/.test(combined)) {
    return {
      mode: 'snow' as const,
      colors: theme === 'dark' ? ['#cbd5e1', '#93c5fd', '#e2e8f0'] : ['#64748b', '#475569', '#94a3b8'],
      count: 24
    };
  }
  if (rulesetPackId === 'dnd5e-subset' || /遗迹|学院|法阵|星|神殿|龙/.test(combined)) {
    return {
      mode: 'arcane' as const,
      colors: theme === 'dark' ? ['#e2ab53', '#60a5fa', '#c084fc'] : ['#9f671e', '#2563eb', '#7c3aed'],
      count: 22
    };
  }
  return {
    mode: 'dust' as const,
    colors: theme === 'dark' ? ['#e2ab53', '#94a3b8', '#f5d08a'] : ['#9f671e', '#78716c', '#b45309'],
    count: 18
  };
}

function burstPalette(kind: VfxBurst['kind']): { colors: string[]; ring: string; slash?: boolean; count: number } {
  switch (kind) {
    case 'combat_crit':
      return { colors: ['#fbbf24', '#f97316', '#fde047', '#ef4444'], ring: '#fbbf24', slash: true, count: 44 };
    case 'combat_hit':
      return { colors: ['#f87171', '#fb923c', '#fca5a5'], ring: '#f87171', slash: true, count: 28 };
    case 'spell_nova':
      return { colors: ['#60a5fa', '#c084fc', '#38bdf8', '#e879f9'], ring: '#a855f7', count: 38 };
    case 'heal_motes':
      return { colors: ['#4ade80', '#34d399', '#86efac'], ring: '#4ade80', count: 28 };
    case 'clue_starburst':
      return { colors: ['#fbbf24', '#38bdf8', '#fde68a'], ring: '#e2ab53', count: 34 };
    case 'san_glitch':
      return { colors: ['#a855f7', '#dc2626', '#c084fc'], ring: '#9333ea', count: 30 };
    case 'fumble_recoil':
      return { colors: ['#dc2626', '#7f1d1d', '#f87171'], ring: '#dc2626', count: 26 };
    case 'destiny_card':
      return { colors: ['#e2ab53', '#c084fc', '#f5d08a', '#60a5fa'], ring: '#e2ab53', count: 40 };
    case 'momentum_surge':
      return { colors: ['#fbbf24', '#fb923c', '#fde047'], ring: '#f59e0b', count: 32 };
  }
}

const CALLOUT_STYLES: Record<VfxBurst['kind'], string> = {
  combat_crit: 'border-amber-400/80 bg-amber-950/90 text-amber-200 shadow-amber-500/30',
  combat_hit: 'border-rose-400/75 bg-rose-950/85 text-rose-200 shadow-rose-500/25',
  spell_nova: 'border-violet-400/75 bg-violet-950/85 text-violet-100 shadow-violet-500/30',
  heal_motes: 'border-emerald-400/75 bg-emerald-950/85 text-emerald-200 shadow-emerald-500/25',
  clue_starburst: 'border-amber-300/80 bg-slate-950/85 text-amber-200 shadow-amber-400/25',
  san_glitch: 'border-purple-400/80 bg-purple-950/90 text-purple-200 shadow-purple-500/35',
  fumble_recoil: 'border-red-500/80 bg-red-950/90 text-red-200 shadow-red-600/30',
  destiny_card: 'border-amber-300/85 bg-indigo-950/90 text-amber-100 shadow-amber-400/30',
  momentum_surge: 'border-orange-400/85 bg-orange-950/90 text-amber-200 shadow-orange-500/30'
};

export function TableVfxLayer() {
  const { vfxEnabled, vfxBursts, campaignState, theme } = useAppStore();
  const [motionSettings, setMotionSettings] = useState(() => getEpicBgSettings());
  useEffect(() => subscribeEpicBgSettings(setMotionSettings), []);
  const motionCaps = getViewportMotionCapabilities(motionSettings.motionQuality);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const shockwavesRef = useRef<Shockwave[]>([]);
  const slashesRef = useRef<SlashArc[]>([]);
  const spawnedIdsRef = useRef<Set<string>>(new Set());

  const location = campaignState?.projectedState.scene.location ?? '';
  const tension = campaignState?.projectedState.scene.tension ?? '';
  const rulesetPackId = campaignState?.campaign.rulesetPackId ?? 'coc7e-subset';

  // Spawn canvas bursts whenever a new VfxBurst is pushed to store
  useEffect(() => {
    if (!vfxEnabled || !motionCaps.canvasEnabled || typeof window === 'undefined') return;

    const w = window.innerWidth;
    const h = window.innerHeight;
    const cx = w * 0.5;
    const cy = h * 0.44;

    for (const burst of vfxBursts) {
      if (spawnedIdsRef.current.has(burst.id)) continue;
      spawnedIdsRef.current.add(burst.id);
      if (spawnedIdsRef.current.size > 80) {
        const first = spawnedIdsRef.current.values().next().value;
        if (first) spawnedIdsRef.current.delete(first);
      }

      const spec = burstPalette(burst.kind);
      shockwavesRef.current.push({
        x: cx,
        y: cy,
        radius: 18,
        maxRadius: burst.kind === 'combat_crit' || burst.kind === 'destiny_card' ? 240 : 170,
        color: spec.ring,
        alpha: 0.72
      });

      if (spec.slash) {
        slashesRef.current.push({
          x: cx,
          y: cy,
          angle: -0.58 + (Math.random() - 0.5) * 0.4,
          life: 0,
          maxLife: 20,
          color: spec.ring
        });
      }

      for (let i = 0; i < spec.count; i++) {
        const angle = (Math.PI * 2 * i) / spec.count + (Math.random() - 0.5) * 0.4;
        const speed = 2.1 + Math.random() * 6.2;
        const color = spec.colors[i % spec.colors.length];
        particlesRef.current.push({
          x: cx + (Math.random() - 0.5) * 28,
          y: cy + (Math.random() - 0.5) * 24,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - (burst.kind === 'heal_motes' ? 2.4 : 0.6),
          size: 2.2 + Math.random() * 3.4,
          alpha: 0.92,
          life: 0,
          maxLife: 34 + Math.random() * 24,
          color,
          ambient: false
        });
      }
    }
  }, [vfxBursts, vfxEnabled]);

  // Visibility-aware Canvas Loop (ambient motes + bursts)
  useEffect(() => {
    if (!vfxEnabled || !motionCaps.canvasEnabled) return;
    if (typeof window === 'undefined') return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const palette = resolveAmbientPalette(location, tension, rulesetPackId, theme);
    const ambientTargetCount =
      motionCaps.quality === 'balanced'
        ? Math.max(8, Math.round(palette.count * 0.5))
        : Math.min(palette.count, motionCaps.maxParticles);

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, motionCaps.maxDpr);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    // Seed ambient particles
    const existingBursts = particlesRef.current.filter((p) => !p.ambient);
    const ambientSeeds: Particle[] = Array.from({ length: ambientTargetCount }, (_, idx) => ({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      vx: palette.mode === 'snow' ? -0.35 - Math.random() * 0.45 : (Math.random() - 0.5) * 0.32,
      vy:
        palette.mode === 'embers' || palette.mode === 'arcane'
          ? -0.25 - Math.random() * 0.55
          : palette.mode === 'snow'
            ? 0.45 + Math.random() * 0.7
            : -0.1 - Math.random() * 0.25,
      size: palette.mode === 'snow' ? 1.4 + Math.random() * 2 : 1.2 + Math.random() * 2.1,
      alpha: theme === 'dark' ? 0.16 + Math.random() * 0.28 : 0.1 + Math.random() * 0.18,
      life: Math.random() * 120,
      maxLife: 180 + Math.random() * 140,
      color: palette.colors[idx % palette.colors.length],
      ambient: true
    }));
    particlesRef.current = [...ambientSeeds, ...existingBursts];

    const loop = createVisibilityAwareLoop({
      targetFps: 30,
      isHidden: () => typeof document !== 'undefined' && document.hidden,
      requestFrame: (cb) => window.requestAnimationFrame(cb),
      cancelFrame: (id) => window.cancelAnimationFrame(id),
      onFrame: () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      ctx.clearRect(0, 0, w, h);

      // Draw shockwave rings
      for (let i = shockwavesRef.current.length - 1; i >= 0; i--) {
        const sw = shockwavesRef.current[i];
        sw.radius += (sw.maxRadius - sw.radius) * 0.14 + 2.5;
        sw.alpha *= 0.88;
        ctx.save();
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
        ctx.strokeStyle = sw.color;
        ctx.globalAlpha = Math.max(0, sw.alpha);
        ctx.lineWidth = 2.6;
        ctx.stroke();
        ctx.restore();
        if (sw.alpha < 0.03 || sw.radius >= sw.maxRadius) {
          shockwavesRef.current.splice(i, 1);
        }
      }

      // Draw combat slash streaks
      for (let i = slashesRef.current.length - 1; i >= 0; i--) {
        const sl = slashesRef.current[i];
        sl.life += 1;
        const t = sl.life / sl.maxLife;
        ctx.save();
        ctx.translate(sl.x, sl.y);
        ctx.rotate(sl.angle);
        const len = 180 * Math.min(1, t * 2.4);
        const grad = ctx.createLinearGradient(-len, 0, len, 0);
        grad.addColorStop(0, 'transparent');
        grad.addColorStop(0.5, sl.color);
        grad.addColorStop(1, 'transparent');
        ctx.strokeStyle = grad;
        ctx.globalAlpha = Math.max(0, 1 - t);
        ctx.lineWidth = 5 * (1 - t * 0.6);
        ctx.beginPath();
        ctx.moveTo(-len, 0);
        ctx.quadraticCurveTo(0, -24, len, 0);
        ctx.stroke();
        ctx.restore();
        if (sl.life >= sl.maxLife) {
          slashesRef.current.splice(i, 1);
        }
      }

      // Draw & integrate particles
      const list = particlesRef.current;
      for (let i = list.length - 1; i >= 0; i--) {
        const p = list[i];
        p.x += p.vx;
        p.y += p.vy;
        p.life += 1;

        if (p.ambient) {
          if (p.y < -12) p.y = h + 10;
          if (p.y > h + 12) p.y = -10;
          if (p.x < -12) p.x = w + 10;
          if (p.x > w + 12) p.x = -10;
          const pulse = 0.65 + 0.35 * Math.sin(p.life * 0.04);
          ctx.save();
          ctx.globalAlpha = p.alpha * pulse;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else {
          p.vx *= 0.94;
          p.vy = p.vy * 0.94 + 0.05;
          const fade = Math.max(0, 1 - p.life / p.maxLife);
          ctx.save();
          ctx.globalAlpha = p.alpha * fade;
          ctx.fillStyle = p.color;
          ctx.shadowColor = p.color;
          ctx.shadowBlur = 8;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * (0.5 + 0.5 * fade), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          if (p.life >= p.maxLife) {
            list.splice(i, 1);
          }
        }
      }
      }
    });

    document.addEventListener('visibilitychange', loop.syncVisibility);
    loop.syncVisibility();
    return () => {
      document.removeEventListener('visibilitychange', loop.syncVisibility);
      loop.dispose();
      window.removeEventListener('resize', resize);
      canvas.width = 0;
      canvas.height = 0;
    };
  }, [vfxEnabled, motionCaps.canvasEnabled, motionCaps.quality, motionCaps.maxDpr, motionCaps.maxParticles, location, tension, rulesetPackId, theme]);

  if (!vfxEnabled || !motionCaps.canvasEnabled) return null;

  const hasSanGlitch = vfxBursts.some((b) => b.kind === 'san_glitch');

  return (
    <div className="fixed inset-0 z-30 pointer-events-none overflow-hidden" aria-hidden="true">
      <canvas ref={canvasRef} className="w-full h-full block" />
      {hasSanGlitch && <div className="absolute inset-0 vfx-san-glitch" />}
      {vfxBursts
        .filter((b) => b.label)
        .slice(-3)
        .map((burst, idx) => (
          <div
            key={burst.id}
            style={{
              left: `${50 + (idx - 1) * 7}%`,
              top: `${38 - idx * 4}%`
            }}
            className={`vfx-float-callout absolute px-3.5 py-1.5 rounded-full border shadow-xl backdrop-blur-sm text-xs font-bold tracking-wide whitespace-nowrap ${CALLOUT_STYLES[burst.kind]}`}
          >
            <span>{burst.label}</span>
            {burst.sublabel && (
              <span className="ml-1.5 text-[10px] font-normal opacity-85">{burst.sublabel}</span>
            )}
          </div>
        ))}
    </div>
  );
}
