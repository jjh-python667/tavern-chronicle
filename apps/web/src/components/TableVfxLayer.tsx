import { useEffect, useRef, useState } from 'react';
import { createVisibilityAwareLoop } from '@tavern/core/browser';
import { useAppStore } from '../store/useAppStore';
import { getEpicBgSettings, getViewportMotionCapabilities, subscribeEpicBgSettings } from '../utils/epicBgPrefs';
import type { VfxBurst } from '../types/api';

type ParticleShape = 'dot' | 'spark' | 'diamond' | 'shard';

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
  shape: ParticleShape;
  spin: number;
  angle: number;
}

interface Shockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  alpha: number;
  lineWidth: number;
  delayFrames: number;
  tiltY: number;
  dashed?: boolean;
}

interface SlashArc {
  x: number;
  y: number;
  angle: number;
  life: number;
  maxLife: number;
  color: string;
  coreColor: string;
  length: number;
}

interface SigilPulse {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  color: string;
  points: number;
  rotation: number;
}

interface BrassFlash {
  color: string;
  alpha: number;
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

interface BurstSpec {
  colors: string[];
  ring: string;
  ringSecondary: string;
  flashColor?: string;
  slashes: number;
  sigilPoints?: number;
  shape: ParticleShape;
  ringCount: number;
  count: number;
}

function burstPalette(burst: VfxBurst): BurstSpec {
  const isEasterEgg = Boolean(burst.label && /彩蛋|秘闻|奇遇|隐藏|成就/.test(burst.label));
  if (isEasterEgg) {
    return {
      colors: ['#fffbeb', '#fde047', '#f59e0b', '#c084fc', '#67e8f9'],
      ring: '#fde047',
      ringSecondary: '#c084fc',
      flashColor: 'rgba(251, 191, 36, 0.24)',
      slashes: 0,
      sigilPoints: 8,
      shape: 'diamond',
      ringCount: 3,
      count: 52
    };
  }
  switch (burst.kind) {
    case 'combat_crit':
      return {
        colors: ['#fffbeb', '#fbbf24', '#f97316', '#fde047', '#ef4444'],
        ring: '#fbbf24',
        ringSecondary: '#fff2cc',
        flashColor: 'rgba(251, 191, 36, 0.26)',
        slashes: 2,
        shape: 'spark',
        ringCount: 3,
        count: 50
      };
    case 'combat_hit':
      return {
        colors: ['#fecaca', '#f87171', '#fb923c', '#fca5a5'],
        ring: '#f87171',
        ringSecondary: '#fdba74',
        flashColor: 'rgba(248, 113, 113, 0.14)',
        slashes: 1,
        shape: 'spark',
        ringCount: 2,
        count: 32
      };
    case 'spell_nova':
      return {
        colors: ['#e0f2fe', '#60a5fa', '#c084fc', '#38bdf8', '#e879f9'],
        ring: '#a855f7',
        ringSecondary: '#38bdf8',
        flashColor: 'rgba(168, 85, 247, 0.20)',
        slashes: 0,
        sigilPoints: 6,
        shape: 'diamond',
        ringCount: 3,
        count: 44
      };
    case 'heal_motes':
      return {
        colors: ['#dcfce7', '#4ade80', '#34d399', '#86efac'],
        ring: '#4ade80',
        ringSecondary: '#fde68a',
        slashes: 0,
        shape: 'diamond',
        ringCount: 2,
        count: 32
      };
    case 'clue_starburst':
      return {
        colors: ['#fffbeb', '#fbbf24', '#38bdf8', '#fde68a'],
        ring: '#efb857',
        ringSecondary: '#7dd3fc',
        flashColor: 'rgba(239, 184, 87, 0.18)',
        slashes: 0,
        sigilPoints: 4,
        shape: 'diamond',
        ringCount: 2,
        count: 38
      };
    case 'san_glitch':
      return {
        colors: ['#f3e8ff', '#a855f7', '#dc2626', '#c084fc'],
        ring: '#9333ea',
        ringSecondary: '#ef4444',
        flashColor: 'rgba(147, 51, 234, 0.22)',
        slashes: 0,
        shape: 'shard',
        ringCount: 2,
        count: 34
      };
    case 'fumble_recoil':
      return {
        colors: ['#fecaca', '#dc2626', '#991b1b', '#f87171'],
        ring: '#dc2626',
        ringSecondary: '#fca5a5',
        flashColor: 'rgba(220, 38, 38, 0.20)',
        slashes: 1,
        shape: 'shard',
        ringCount: 2,
        count: 30
      };
    case 'destiny_card':
      return {
        colors: ['#fffbeb', '#e2ab53', '#c084fc', '#f5d08a', '#60a5fa'],
        ring: '#efb857',
        ringSecondary: '#c084fc',
        flashColor: 'rgba(234, 179, 84, 0.22)',
        slashes: 0,
        sigilPoints: 8,
        shape: 'diamond',
        ringCount: 3,
        count: 46
      };
    case 'momentum_surge':
      return {
        colors: ['#fffbeb', '#fbbf24', '#fb923c', '#fde047'],
        ring: '#f59e0b',
        ringSecondary: '#fef08a',
        flashColor: 'rgba(245, 158, 11, 0.22)',
        slashes: 0,
        sigilPoints: 4,
        shape: 'spark',
        ringCount: 2,
        count: 38
      };
  }
}

const CALLOUT_STYLES: Record<VfxBurst['kind'], string> = {
  combat_crit: 'border-amber-300/90 bg-amber-950/92 text-amber-100 shadow-amber-500/40',
  combat_hit: 'border-rose-400/80 bg-rose-950/88 text-rose-100 shadow-rose-500/30',
  spell_nova: 'border-violet-400/80 bg-violet-950/88 text-violet-100 shadow-violet-500/35',
  heal_motes: 'border-emerald-400/80 bg-emerald-950/88 text-emerald-100 shadow-emerald-500/30',
  clue_starburst: 'border-amber-300/85 bg-[#1b130b]/92 text-amber-100 shadow-amber-400/30',
  san_glitch: 'border-purple-400/85 bg-purple-950/92 text-purple-100 shadow-purple-500/40',
  fumble_recoil: 'border-red-500/85 bg-red-950/92 text-red-100 shadow-red-600/35',
  destiny_card: 'border-amber-300/90 bg-indigo-950/92 text-amber-100 shadow-amber-400/35',
  momentum_surge: 'border-orange-400/85 bg-orange-950/92 text-amber-100 shadow-orange-500/35'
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
  const sigilsRef = useRef<SigilPulse[]>([]);
  const flashRef = useRef<BrassFlash | null>(null);
  const spawnedIdsRef = useRef<Set<string>>(new Set());

  const location = campaignState?.projectedState.scene.location ?? '';
  const tension = campaignState?.projectedState.scene.tension ?? '';
  const rulesetPackId = campaignState?.campaign.rulesetPackId ?? 'coc7e-subset';

  // Spawn multi-layered 3A VFX bursts whenever a new VfxBurst is pushed to store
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

      const spec = burstPalette(burst);

      // Multi-ring staggered tabletop perspective shockwaves
      for (let r = 0; r < spec.ringCount; r++) {
        shockwavesRef.current.push({
          x: cx,
          y: cy,
          radius: 16 + r * 6,
          maxRadius:
            (burst.kind === 'combat_crit' || burst.kind === 'destiny_card' ? 260 : 190) + r * 42,
          color: r % 2 === 0 ? spec.ring : spec.ringSecondary,
          alpha: 0.78 - r * 0.14,
          lineWidth: r === 0 ? 3.0 : r === 1 ? 1.8 : 1.1,
          delayFrames: r * 3,
          tiltY: 0.78 + r * 0.06,
          dashed: r === spec.ringCount - 1 && spec.ringCount >= 3
        });
      }

      // Warm brass / thematic radial accent flash
      if (spec.flashColor) {
        flashRef.current = {
          color: spec.flashColor,
          alpha: 0.9
        };
      }

      // Directional combat slash arcs (crossed twin crescents on crit!)
      for (let s = 0; s < spec.slashes; s++) {
        slashesRef.current.push({
          x: cx + (s === 1 ? 8 : -8),
          y: cy + (s === 1 ? -6 : 6),
          angle: s === 0 ? -0.56 + (Math.random() - 0.5) * 0.25 : 0.58 + (Math.random() - 0.5) * 0.25,
          life: s * -2,
          maxLife: 22,
          color: spec.ring,
          coreColor: '#fffbeb',
          length: spec.slashes > 1 ? 210 : 175
        });
      }

      // Rotating arcane / compass / easter-egg geometric sigil pulse
      if (spec.sigilPoints) {
        sigilsRef.current.push({
          x: cx,
          y: cy,
          radius: 26,
          maxRadius: spec.sigilPoints >= 8 ? 168 : 138,
          life: 0,
          maxLife: 32,
          color: spec.ring,
          points: spec.sigilPoints,
          rotation: Math.random() * Math.PI
        });
      }

      // Directional & shaped particle burst
      const particleCount = motionCaps.quality === 'balanced' ? Math.round(spec.count * 0.65) : spec.count;
      for (let i = 0; i < particleCount; i++) {
        const angle = (Math.PI * 2 * i) / particleCount + (Math.random() - 0.5) * 0.38;
        const speed = 2.4 + Math.random() * 6.8;
        const color = spec.colors[i % spec.colors.length];
        particlesRef.current.push({
          x: cx + (Math.random() - 0.5) * 26,
          y: cy + (Math.random() - 0.5) * 22,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - (burst.kind === 'heal_motes' ? 2.6 : 0.7),
          size: 2.2 + Math.random() * 3.6,
          alpha: 0.95,
          life: 0,
          maxLife: 34 + Math.random() * 26,
          color,
          ambient: false,
          shape: spec.shape,
          spin: (Math.random() - 0.5) * 0.25,
          angle: Math.random() * Math.PI * 2
        });
      }
    }
  }, [vfxBursts, vfxEnabled, motionCaps.canvasEnabled, motionCaps.quality]);

  // Visibility-aware Canvas Loop (ambient motes + 3A bursts)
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
      const vw = Math.max(1, window.innerWidth);
      const vh = Math.max(1, window.innerHeight);
      const maxDpr = Math.min(window.devicePixelRatio || 1, Math.min(motionCaps.maxDpr, 1.5));
      const dpr = Math.max(0.75, Math.min(maxDpr, Math.sqrt(2_200_000 / (vw * vh))));
      canvas.width = Math.floor(vw * dpr);
      canvas.height = Math.floor(vh * dpr);
      canvas.style.width = `${vw}px`;
      canvas.style.height = `${vh}px`;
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
      ambient: true,
      shape: 'dot',
      spin: 0,
      angle: 0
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

        // 1. Warm brass / thematic radial flash accent
        if (flashRef.current) {
          const fl = flashRef.current;
          fl.alpha *= 0.84;
          const grad = ctx.createRadialGradient(w * 0.5, h * 0.44, 24, w * 0.5, h * 0.44, Math.max(w, h) * 0.55);
          grad.addColorStop(0, fl.color);
          grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.save();
          ctx.globalAlpha = fl.alpha;
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, w, h);
          ctx.restore();
          if (fl.alpha < 0.025) flashRef.current = null;
        }

        // 2. Multi-ring perspective shockwaves
        for (let i = shockwavesRef.current.length - 1; i >= 0; i--) {
          const sw = shockwavesRef.current[i];
          if (sw.delayFrames > 0) {
            sw.delayFrames -= 1;
            continue;
          }
          sw.radius += (sw.maxRadius - sw.radius) * 0.15 + 2.8;
          sw.alpha *= 0.87;
          ctx.save();
          ctx.translate(sw.x, sw.y);
          ctx.scale(1, sw.tiltY);
          if (sw.dashed) ctx.setLineDash([8, 6]);
          ctx.beginPath();
          ctx.arc(0, 0, sw.radius, 0, Math.PI * 2);
          ctx.strokeStyle = sw.color;
          ctx.globalAlpha = Math.max(0, sw.alpha);
          ctx.lineWidth = sw.lineWidth;
          ctx.stroke();
          ctx.restore();
          if (sw.alpha < 0.03 || sw.radius >= sw.maxRadius) {
            shockwavesRef.current.splice(i, 1);
          }
        }

        // 3. Rotating arcane / compass / easter-egg geometric sigil pulses
        for (let i = sigilsRef.current.length - 1; i >= 0; i--) {
          const sg = sigilsRef.current[i];
          sg.life += 1;
          const t = sg.life / sg.maxLife;
          sg.radius = 24 + (sg.maxRadius - 24) * (1 - Math.pow(1 - t, 3));
          sg.rotation += 0.045;
          const alpha = Math.max(0, (1 - t) * 0.72);
          ctx.save();
          ctx.translate(sg.x, sg.y);
          ctx.rotate(sg.rotation);
          ctx.strokeStyle = sg.color;
          ctx.globalAlpha = alpha;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          for (let k = 0; k <= sg.points * 2; k++) {
            const a = (k / (sg.points * 2)) * Math.PI * 2;
            const r = k % 2 === 0 ? sg.radius : sg.radius * 0.44;
            const px = Math.cos(a) * r;
            const py = Math.sin(a) * r;
            if (k === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.stroke();
          ctx.restore();
          if (sg.life >= sg.maxLife) {
            sigilsRef.current.splice(i, 1);
          }
        }

        // 4. Directional combat slash streaks with bright white-gold core
        for (let i = slashesRef.current.length - 1; i >= 0; i--) {
          const sl = slashesRef.current[i];
          sl.life += 1;
          if (sl.life < 0) continue;
          const t = sl.life / sl.maxLife;
          ctx.save();
          ctx.translate(sl.x, sl.y);
          ctx.rotate(sl.angle);
          const len = sl.length * Math.min(1, t * 2.5);
          const grad = ctx.createLinearGradient(-len, 0, len, 0);
          grad.addColorStop(0, 'transparent');
          grad.addColorStop(0.5, sl.color);
          grad.addColorStop(1, 'transparent');
          ctx.strokeStyle = grad;
          ctx.globalAlpha = Math.max(0, 1 - t);
          ctx.lineWidth = 7 * (1 - t * 0.55);
          ctx.beginPath();
          ctx.moveTo(-len, 0);
          ctx.quadraticCurveTo(0, -28, len, 0);
          ctx.stroke();

          // Hot luminous inner crescent core
          ctx.strokeStyle = sl.coreColor;
          ctx.globalAlpha = Math.max(0, (1 - t) * 0.9);
          ctx.lineWidth = 2.1 * (1 - t * 0.5);
          ctx.beginPath();
          ctx.moveTo(-len * 0.72, -1);
          ctx.quadraticCurveTo(0, -24, len * 0.72, -1);
          ctx.stroke();
          ctx.restore();
          if (sl.life >= sl.maxLife) {
            slashesRef.current.splice(i, 1);
          }
        }

        // 5. Draw & integrate ambient + shaped directional burst particles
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
            p.vx *= 0.935;
            p.vy = p.vy * 0.935 + 0.055;
            p.angle += p.spin;
            const fade = Math.max(0, 1 - p.life / p.maxLife);
            const r = p.size * (0.45 + 0.55 * fade);

            ctx.save();
            ctx.globalAlpha = p.alpha * fade;
            ctx.fillStyle = p.color;
            ctx.strokeStyle = p.color;

            if (p.shape === 'spark') {
              // Directional velocity streak spark
              ctx.lineWidth = Math.max(1.2, r * 0.65);
              ctx.lineCap = 'round';
              ctx.beginPath();
              ctx.moveTo(p.x, p.y);
              ctx.lineTo(p.x - p.vx * 2.6, p.y - p.vy * 2.6);
              ctx.stroke();
            } else if (p.shape === 'diamond') {
              // 4-point brass starlight / clue diamond
              ctx.translate(p.x, p.y);
              ctx.rotate(p.angle);
              ctx.beginPath();
              ctx.moveTo(0, -r * 1.55);
              ctx.lineTo(r * 0.72, 0);
              ctx.lineTo(0, r * 1.55);
              ctx.lineTo(-r * 0.72, 0);
              ctx.closePath();
              ctx.fill();
            } else if (p.shape === 'shard') {
              // Sharp angular fracture shard (fumble / SAN shock)
              ctx.translate(p.x, p.y);
              ctx.rotate(p.angle);
              ctx.beginPath();
              ctx.moveTo(-r * 1.3, -r * 0.4);
              ctx.lineTo(r * 1.4, 0);
              ctx.lineTo(-r * 0.6, r * 1.1);
              ctx.closePath();
              ctx.fill();
            } else {
              ctx.beginPath();
              ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
              ctx.fill();
            }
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
  }, [
    vfxEnabled,
    motionCaps.canvasEnabled,
    motionCaps.quality,
    motionCaps.maxDpr,
    motionCaps.maxParticles,
    location,
    tension,
    rulesetPackId,
    theme
  ]);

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
