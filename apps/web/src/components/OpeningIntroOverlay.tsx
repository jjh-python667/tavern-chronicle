import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Flame, MoonStar, Sparkles, Volume2, VolumeX, X } from 'lucide-react';
import { APP_ICON_URL } from '../utils/artworkManifest';
import { getEffectiveSfxGain, getSharedAudioContext } from '../utils/audioMixer';
import { getSfxEnabled } from '../utils/sfx';
import { safeLocalGet, safeLocalRemove, safeLocalSet, safeSessionSet } from '../utils/safeStorage';
import { useDialogFocus } from '../utils/useDialogFocus';

export type OpeningIntroStyle = 'astrolabe' | 'eldritch' | 'ember';

export const INTRO_PLAYED_SESSION_KEY = 'tavern_intro_played';
export const INTRO_DISABLED_STORAGE_KEY = 'tavern_intro_disabled';
export const INTRO_STYLE_STORAGE_KEY = 'tavern_intro_style';

interface IntroThemeSpec {
  id: OpeningIntroStyle;
  label: string;
  shortLabel: string;
  eyebrow: string;
  motto: string;
  acts: [string, string, string, string];
  baseHex: string;
  backdropCss: string;
  haloCss: string;
  accentHex: string;
  secondaryHex: string;
  titleGradient: string;
  lineGradient: string;
  ringColor: string;
  ringSecondary: string;
  particleColors: string[];
  particleMotion: 'orbit' | 'mist' | 'rise';
  chordHz: number[];
  icon: typeof Sparkles;
}

const INTRO_THEMES: Record<OpeningIntroStyle, IntroThemeSpec> = {
  astrolabe: {
    id: 'astrolabe',
    label: '烛影鎏金',
    shortLabel: '鎏金',
    eyebrow: 'GRAND TABLETOP CHRONICLE · EDITION III',
    motto: '炉火映骰 · 雾里见真 · 十一卷长篇异境待启',
    acts: ['I. 铜盘启封', 'II. 烛火落骰', 'III. 编年史题铭', 'IV. 帷幕轻启'],
    baseHex: '#120b06',
    backdropCss:
      'radial-gradient(ellipse 74% 58% at 50% 42%, rgba(238, 179, 78, 0.34) 0%, rgba(56, 30, 14, 0.90) 46%, #100905 100%)',
    haloCss:
      'radial-gradient(circle, rgba(251, 206, 114, 0.52) 0%, rgba(217, 142, 48, 0.18) 46%, transparent 74%)',
    accentHex: '#efb857',
    secondaryHex: '#fff0c7',
    titleGradient: 'linear-gradient(180deg, #fffdf5 0%, #f6d180 46%, #c88228 100%)',
    lineGradient: 'from-transparent via-amber-300/95 to-transparent',
    ringColor: 'rgba(243, 192, 102, 0.72)',
    ringSecondary: 'rgba(255, 232, 182, 0.38)',
    particleColors: ['#fff2cc', '#f3b954', '#ffd88a', '#d98332'],
    particleMotion: 'orbit',
    chordHz: [146.83, 220.0, 293.66, 369.99, 440.0, 587.33],
    icon: Sparkles
  },
  eldritch: {
    id: 'eldritch',
    label: '海雾煤灯',
    shortLabel: '海雾',
    eyebrow: 'GASLAMP & ABYSS · INVESTIGATION ARCHIVE',
    motto: '提灯破雾 · 理性如烛 · 聆听潮汐尽头的低语',
    acts: ['I. 海雾聚拢', 'II. 铜灯破夜', 'III. 秘辛档案', 'IV. 踏入迷雾'],
    baseHex: '#0b100e',
    backdropCss:
      'radial-gradient(ellipse 70% 56% at 50% 43%, rgba(64, 186, 168, 0.24) 0%, rgba(26, 38, 34, 0.92) 46%, #090d0c 100%)',
    haloCss:
      'radial-gradient(circle, rgba(234, 188, 104, 0.36) 0%, rgba(74, 186, 166, 0.18) 48%, transparent 74%)',
    accentHex: '#6ee7b7',
    secondaryHex: '#fde68a',
    titleGradient: 'linear-gradient(180deg, #f5fff8 0%, #a7f3d0 46%, #d4a857 100%)',
    lineGradient: 'from-transparent via-emerald-300/85 to-transparent',
    ringColor: 'rgba(110, 231, 183, 0.56)',
    ringSecondary: 'rgba(253, 230, 138, 0.40)',
    particleColors: ['#fde68a', '#6ee7b7', '#a7f3d0', '#d4a857'],
    particleMotion: 'mist',
    chordHz: [146.83, 220.0, 261.63, 329.63, 440.0, 523.25],
    icon: MoonStar
  },
  ember: {
    id: 'ember',
    label: '绯红炉火',
    shortLabel: '炉火',
    eyebrow: 'CHRONICLE OF HEROES · HEARTH FORGED',
    motto: '炉火长燃 · 契约铭心 · 与同桌挚友共铸传说',
    acts: ['I. 炉火初燃', 'II. 纹章铸成', 'III. 英雄启程', 'IV. 推门入局'],
    baseHex: '#130805',
    backdropCss:
      'radial-gradient(ellipse 72% 56% at 50% 46%, rgba(249, 115, 22, 0.32) 0%, rgba(56, 18, 11, 0.92) 48%, #100604 100%)',
    haloCss:
      'radial-gradient(circle, rgba(251, 146, 60, 0.50) 0%, rgba(220, 38, 38, 0.22) 46%, transparent 74%)',
    accentHex: '#fb923c',
    secondaryHex: '#fef08a',
    titleGradient: 'linear-gradient(180deg, #fffbeb 0%, #fcd34d 45%, #ea580c 100%)',
    lineGradient: 'from-transparent via-orange-400/95 to-transparent',
    ringColor: 'rgba(251, 146, 60, 0.68)',
    ringSecondary: 'rgba(254, 240, 138, 0.40)',
    particleColors: ['#fef08a', '#fb923c', '#f87171', '#fdba74'],
    particleMotion: 'rise',
    chordHz: [130.81, 196.0, 261.63, 329.63, 392.0, 587.33],
    icon: Flame
  }
};

const INTRO_STYLE_LIST: OpeningIntroStyle[] = ['astrolabe', 'eldritch', 'ember'];
const TOTAL_DURATION_MS = 4900;
const EXIT_START_MS = 4050;
const EXIT_TRANSITION_MS = 620;

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
  phase: number;
  angle: number;
  radius: number;
  speed: number;
  color: string;
}

function loadStoredStyle(initialOverride?: OpeningIntroStyle | null): OpeningIntroStyle {
  if (initialOverride && initialOverride in INTRO_THEMES) return initialOverride;
  const saved = safeLocalGet(INTRO_STYLE_STORAGE_KEY);
  if (saved === 'astrolabe' || saved === 'eldritch' || saved === 'ember') return saved;
  return 'astrolabe';
}

function loadAutoPlayEnabled(): boolean {
  return safeLocalGet(INTRO_DISABLED_STORAGE_KEY) !== '1';
}

function playOpeningChime(spec: IntroThemeSpec, allowCreateContext: boolean): boolean {
  if (!getSfxEnabled()) return false;
  const sfxScale = getEffectiveSfxGain();
  if (sfxScale <= 0.001) return false;
  const ctx = getSharedAudioContext(allowCreateContext);
  if (!ctx || ctx.state !== 'running') return false;

  try {
    const now = ctx.currentTime;
    const master = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1600, now);
    filter.frequency.exponentialRampToValueAtTime(2400, now + 1.2);
    filter.frequency.exponentialRampToValueAtTime(900, now + 2.9);
    filter.Q.value = 0.7;

    master.gain.setValueAtTime(Math.max(0.0001, 0.065 * sfxScale), now);
    filter.connect(master);
    master.connect(ctx.destination);

    // Warm orchestral cello fifth sub-drone + gilded harp arpeggio
    const subOsc = ctx.createOscillator();
    const subGain = ctx.createGain();
    subOsc.type = 'sawtooth';
    subOsc.frequency.setValueAtTime(spec.chordHz[0] * 0.5, now);
    subGain.gain.setValueAtTime(0.0001, now);
    subGain.gain.linearRampToValueAtTime(0.18, now + 0.35);
    subGain.gain.exponentialRampToValueAtTime(0.0001, now + 2.65);
    subOsc.connect(subGain);
    subGain.connect(filter);
    subOsc.start(now);
    subOsc.stop(now + 2.7);

    spec.chordHz.forEach((hz, index) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const startAt = now + index * 0.105;
      const dur = 2.1 - index * 0.12;
      const peak = index === 0 ? 0.38 : index === spec.chordHz.length - 1 ? 0.24 : 0.28;

      osc.type = index % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(hz, startAt);

      gain.gain.setValueAtTime(0.0001, startAt);
      gain.gain.linearRampToValueAtTime(peak, startAt + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.0001, startAt + Math.max(0.65, dur));

      osc.connect(gain);
      gain.connect(filter);
      osc.start(startAt);
      osc.stop(startAt + Math.max(0.7, dur + 0.06));
    });
    return true;
  } catch {
    return false;
  }
}

interface OpeningIntroOverlayProps {
  open: boolean;
  initialStyle?: OpeningIntroStyle | null;
  onFinish: () => void;
}

export function OpeningIntroOverlay({ open, initialStyle, onFinish }: OpeningIntroOverlayProps) {
  const [styleId, setStyleId] = useState<OpeningIntroStyle>(() => loadStoredStyle(initialStyle));
  const [runSeed, setRunSeed] = useState(0);
  const [exiting, setExiting] = useState(false);
  const [actIndex, setActIndex] = useState<0 | 1 | 2 | 3>(0);
  const [autoPlay, setAutoPlay] = useState<boolean>(() => loadAutoPlayEnabled());
  const [soundPlayed, setSoundPlayed] = useState(false);
  const [reducedMotion, setReducedMotion] = useState<boolean>(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  );

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const exitingRef = useRef(false);
  const finishedRef = useRef(false);
  const exitTimerRef = useRef<number | null>(null);
  const dialogRef = useDialogFocus(open);

  const spec = INTRO_THEMES[styleId];

  const degreeTicks = useMemo(
    () =>
      Array.from({ length: 72 }, (_, idx) => {
        const angle = (idx * 5 * Math.PI) / 180;
        const isMajor = idx % 6 === 0;
        const r1 = isMajor ? 142 : 148;
        const r2 = 156;
        return {
          key: idx,
          major: isMajor,
          x1: 180 + Math.cos(angle) * r1,
          y1: 180 + Math.sin(angle) * r1,
          x2: 180 + Math.cos(angle) * r2,
          y2: 180 + Math.sin(angle) * r2
        };
      }),
    []
  );

  // Sync external ?intro=<style> override if provided
  useEffect(() => {
    if (initialStyle && initialStyle in INTRO_THEMES) {
      setStyleId(initialStyle);
    }
  }, [initialStyle]);

  // Listen to prefers-reduced-motion changes dynamically
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const triggerExit = useCallback(
    (immediate = false) => {
      if (finishedRef.current) return;
      safeSessionSet(INTRO_PLAYED_SESSION_KEY, '1');
      if (immediate || reducedMotion) {
        finishedRef.current = true;
        onFinish();
        return;
      }
      if (exitingRef.current) return;
      exitingRef.current = true;
      setExiting(true);
      setActIndex(3);
      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current);
      }
      exitTimerRef.current = window.setTimeout(() => {
        exitTimerRef.current = null;
        if (!finishedRef.current) {
          finishedRef.current = true;
          onFinish();
        }
      }, EXIT_TRANSITION_MS);
    },
    [onFinish, reducedMotion]
  );

  // Reset refs when reopened and clean up exit timer on unmount
  useEffect(() => {
    if (!open) return;
    if (exitTimerRef.current !== null) {
      window.clearTimeout(exitTimerRef.current);
      exitTimerRef.current = null;
    }
    exitingRef.current = false;
    finishedRef.current = false;
    setExiting(false);
    setActIndex(0);
    safeSessionSet(INTRO_PLAYED_SESSION_KEY, '1');
    return () => {
      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current);
        exitTimerRef.current = null;
      }
    };
  }, [open, runSeed]);

  // Act progression + auto-complete timeline + subtle audio chime (zero autoplay warnings)
  useEffect(() => {
    if (!open) return;

    const played = playOpeningChime(spec, false);
    setSoundPlayed(played);

    if (reducedMotion) {
      setActIndex(2);
      const tEnd = window.setTimeout(() => triggerExit(true), 3200);
      return () => window.clearTimeout(tEnd);
    }

    const t1 = window.setTimeout(() => setActIndex(1), 950);
    const t2 = window.setTimeout(() => setActIndex(2), 1950);
    const t3 = window.setTimeout(() => triggerExit(false), EXIT_START_MS);
    const tFailsafe = window.setTimeout(() => {
      if (!finishedRef.current) {
        finishedRef.current = true;
        onFinish();
      }
    }, TOTAL_DURATION_MS + 400);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.clearTimeout(tFailsafe);
    };
  }, [open, runSeed, spec, reducedMotion, triggerExit, onFinish]);

  // Keyboard shortcuts: Escape skips; 1/2/3 switches intro theme live
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.isComposing) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        triggerExit(false);
        return;
      }
      if (e.key === '1' || e.key === '2' || e.key === '3') {
        const nextStyle = INTRO_STYLE_LIST[Number(e.key) - 1];
        if (nextStyle) {
          e.preventDefault();
          safeLocalSet(INTRO_STYLE_STORAGE_KEY, nextStyle);
          setStyleId(nextStyle);
          setRunSeed((n) => n + 1);
          if (document.activeElement instanceof HTMLElement) {
            document.activeElement.blur();
          }
          const played = playOpeningChime(INTRO_THEMES[nextStyle], true);
          setSoundPlayed(played);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [open, triggerExit]);

  // Lightweight 30fps DPR-capped Canvas particle stage (zero leaks, pauses when hidden)
  useEffect(() => {
    if (!open || reducedMotion) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let width = 0;
    let height = 0;
    let lastFrame = 0;
    const FRAME_INTERVAL = 1000 / 30;
    const MAX_PIXELS = 2_500_000;
    const particles: Particle[] = [];

    const resize = () => {
      const vw = Math.max(320, window.innerWidth);
      const vh = Math.max(320, window.innerHeight);
      const rawDpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const cappedDpr = Math.min(rawDpr, Math.sqrt(MAX_PIXELS / Math.max(1, vw * vh)));
      const dpr = Math.max(0.75, cappedDpr);
      width = vw;
      height = vh;
      canvas.width = Math.round(vw * dpr);
      canvas.height = Math.round(vh * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const seedParticles = () => {
      particles.length = 0;
      const count = width < 640 ? 28 : 44;
      const cx = width * 0.5;
      const cy = height * 0.46;
      const maxR = Math.min(width, height) * 0.46;

      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + Math.random() * 0.5;
        const radius = maxR * (0.24 + Math.random() * 0.85);
        particles.push({
          x: spec.particleMotion === 'orbit' ? cx + Math.cos(angle) * radius : Math.random() * width,
          y: spec.particleMotion === 'orbit' ? cy + Math.sin(angle) * radius : Math.random() * height,
          vx: (Math.random() - 0.5) * (spec.particleMotion === 'mist' ? 0.55 : 0.32),
          vy:
            spec.particleMotion === 'rise'
              ? -(0.45 + Math.random() * 1.05)
              : spec.particleMotion === 'mist'
                ? (Math.random() - 0.5) * 0.35
                : (Math.random() - 0.5) * 0.2,
          r: spec.particleMotion === 'mist' ? 1.4 + Math.random() * 2.6 : 1.0 + Math.random() * 2.1,
          alpha: 0.22 + Math.random() * 0.62,
          phase: Math.random() * Math.PI * 2,
          angle,
          radius,
          speed: (0.002 + Math.random() * 0.004) * (i % 2 === 0 ? 1 : -1),
          color: spec.particleColors[i % spec.particleColors.length] ?? '#e2ab53'
        });
      }
    };

    resize();
    seedParticles();

    const draw = (ts: number) => {
      if (document.hidden) {
        rafId = 0;
        return;
      }
      if (ts - lastFrame < FRAME_INTERVAL) {
        rafId = window.requestAnimationFrame(draw);
        return;
      }
      lastFrame = ts;

      ctx.clearRect(0, 0, width, height);
      const cx = width * 0.5;
      const cy = height * 0.46;

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.phase += 0.055;
        const twinkle = 0.58 + 0.42 * Math.sin(p.phase);

        if (spec.particleMotion === 'orbit') {
          p.angle += p.speed;
          p.x = cx + Math.cos(p.angle) * p.radius;
          p.y = cy + Math.sin(p.angle) * p.radius * 0.86;
        } else {
          p.x += p.vx + Math.sin(p.phase * 0.6) * 0.18;
          p.y += p.vy;
          if (p.y < -12) {
            p.y = height + 10;
            p.x = Math.random() * width;
          } else if (p.y > height + 12) {
            p.y = -10;
          }
          if (p.x < -12) p.x = width + 10;
          if (p.x > width + 12) p.x = -10;
        }

        ctx.save();
        ctx.globalAlpha = Math.max(0.08, Math.min(0.9, p.alpha * twinkle));
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Faint celestial constellation lines for astrolabe / eldritch moods
      if (spec.particleMotion !== 'rise') {
        ctx.save();
        ctx.strokeStyle = spec.ringSecondary;
        ctx.lineWidth = 0.65;
        const linkDistSq = width < 640 ? 78 * 78 : 112 * 112;
        for (let i = 0; i < particles.length; i++) {
          for (let j = i + 1; j < Math.min(particles.length, i + 7); j++) {
            const dx = particles[i].x - particles[j].x;
            const dy = particles[i].y - particles[j].y;
            const d2 = dx * dx + dy * dy;
            if (d2 < linkDistSq) {
              ctx.globalAlpha = (1 - d2 / linkDistSq) * 0.22;
              ctx.beginPath();
              ctx.moveTo(particles[i].x, particles[i].y);
              ctx.lineTo(particles[j].x, particles[j].y);
              ctx.stroke();
            }
          }
        }
        ctx.restore();
      }

      rafId = window.requestAnimationFrame(draw);
    };

    const startLoop = () => {
      if (!rafId && !document.hidden) {
        rafId = window.requestAnimationFrame(draw);
      }
    };

    const onVisibility = () => {
      if (document.hidden) {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else {
        startLoop();
      }
    };

    const onResize = () => {
      resize();
      seedParticles();
    };

    startLoop();
    window.addEventListener('resize', onResize);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [open, reducedMotion, spec, runSeed]);

  if (!open) return null;

  const handleSelectStyle = (next: OpeningIntroStyle, e: React.MouseEvent) => {
    e.stopPropagation();
    safeLocalSet(INTRO_STYLE_STORAGE_KEY, next);
    setStyleId(next);
    setRunSeed((n) => n + 1);
    const played = playOpeningChime(INTRO_THEMES[next], true);
    setSoundPlayed(played);
  };

  const handleToggleAutoPlay = (e: React.MouseEvent) => {
    e.stopPropagation();
    const next = !autoPlay;
    setAutoPlay(next);
    if (next) safeLocalRemove(INTRO_DISABLED_STORAGE_KEY);
    else safeLocalSet(INTRO_DISABLED_STORAGE_KEY, '1');
  };

  const handleAuditionChime = (e: React.MouseEvent) => {
    e.stopPropagation();
    const played = playOpeningChime(spec, true);
    setSoundPlayed(played);
  };

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label="跑团编年史开场动画"
      data-intro-style={styleId}
      data-intro-exiting={exiting ? 'true' : 'false'}
      onClick={() => triggerExit(false)}
      style={{ backgroundColor: spec.baseHex, backgroundImage: spec.backdropCss }}
      className={`fixed inset-0 z-[70] flex flex-col items-center justify-center overflow-hidden select-none cursor-pointer transition-opacity duration-500 ${
        exiting ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Live ambient stardust / mist / forge-ember canvas */}
      {!reducedMotion && (
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 w-full h-full"
        />
      )}

      {/* Volumetric warm golden sun-rays radiating behind centerpiece */}
      {!reducedMotion && (
        <div
          aria-hidden="true"
          className="intro-sun-rays pointer-events-none absolute inset-[-20%] opacity-45"
          style={{
            background: `repeating-conic-gradient(from 0deg at 50% 45%, transparent 0deg 14deg, ${spec.accentHex}18 14deg 21deg, transparent 21deg 36deg)`
          }}
        />
      )}

      {/* Eldritch rotating lighthouse beam accent */}
      {styleId === 'eldritch' && !reducedMotion && (
        <div
          aria-hidden="true"
          className="epic-lighthouse-beam pointer-events-none absolute -top-12 left-1/2 w-[150vmax] h-[150vmax] opacity-40"
        />
      )}

      {/* Subtle widescreen gold light sweep */}
      {!reducedMotion && (
        <div
          aria-hidden="true"
          key={`sweep-${styleId}-${runSeed}`}
          className="intro-light-sweep pointer-events-none absolute inset-y-0 left-0 w-1/3"
        />
      )}

      {/* Theatrical top & bottom warm velvet letterbox curtains with double gilded trim */}
      <div
        aria-hidden="true"
        className={`intro-curtain-top fixed top-0 inset-x-0 h-[7.5vh] max-h-14 bg-[#140a05]/95 border-b border-amber-300/30 shadow-[0_6px_28px_rgba(0,0,0,0.65)] transition-transform duration-500 ease-out ${
          exiting ? '-translate-y-full' : 'translate-y-0'
        }`}
      />
      <div
        aria-hidden="true"
        className={`intro-curtain-bottom fixed bottom-0 inset-x-0 h-[7.5vh] max-h-14 bg-[#140a05]/95 border-t border-amber-300/30 shadow-[0_-6px_28px_rgba(0,0,0,0.65)] transition-transform duration-500 ease-out ${
          exiting ? 'translate-y-full' : 'translate-y-0'
        }`}
      />

      {/* Copperplate corner filigree ornaments (desktop/tablet) */}
      <div aria-hidden="true" className="hidden sm:block pointer-events-none fixed inset-6 sm:inset-10">
        <span className="absolute top-6 left-2 w-8 h-8 border-t border-l border-amber-300/35" />
        <span className="absolute top-6 right-2 w-8 h-8 border-t border-r border-amber-300/35" />
        <span className="absolute bottom-6 left-2 w-8 h-8 border-b border-l border-amber-300/35" />
        <span className="absolute bottom-6 right-2 w-8 h-8 border-b border-r border-amber-300/35" />
      </div>

      {/* Top HUD: Act badge + Skip button */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="safe-top fixed top-2.5 sm:top-3.5 inset-x-3 sm:inset-x-6 z-20 flex items-center justify-between gap-2"
      >
        <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/50 backdrop-blur-md px-3 py-1 text-[11px] tracking-[0.16em] text-amber-200/90">
          <span
            className="w-1.5 h-1.5 rounded-full animate-pulse"
            style={{ backgroundColor: spec.accentHex }}
          />
          <span>{spec.acts[actIndex]}</span>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            triggerExit(false);
          }}
          className="touch-target-mobile inline-flex items-center gap-1.5 rounded-full border border-amber-200/30 bg-black/55 hover:bg-amber-400/15 hover:border-amber-300/70 backdrop-blur-md px-3.5 py-1.5 text-xs font-medium text-amber-100 transition-colors cursor-pointer"
          aria-label="跳过开场动画"
        >
          <span>跳过开场</span>
          <kbd className="hidden sm:inline rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-amber-200/85">
            Esc
          </kbd>
          <X className="w-3.5 h-3.5 opacity-85" />
        </button>
      </div>

      {/* Center Theatrical Stage */}
      <div
        key={`stage-${styleId}-${runSeed}`}
        className={`relative z-10 flex flex-col items-center justify-center px-5 py-14 text-center max-w-2xl w-full transition-transform duration-500 ${
          exiting ? 'scale-105' : 'scale-100'
        }`}
      >
        {/* Brass Astrolabe + D20 Facet Halo + Platform Medallion */}
        <div className="relative w-44 h-44 sm:w-64 sm:h-64 flex items-center justify-center mb-3 sm:mb-5">
          {/* Warm atmospheric core bloom */}
          <div
            aria-hidden="true"
            style={{ background: spec.haloCss }}
            className="intro-halo-bloom absolute inset-0 rounded-full blur-xl"
          />

          {/* Single expanding golden shockwave ring */}
          {!reducedMotion && (
            <div
              aria-hidden="true"
              style={{ borderColor: spec.accentHex }}
              className="intro-shockwave pointer-events-none absolute w-28 h-28 sm:w-32 sm:h-32 rounded-full border-2"
            />
          )}

          {/* Engraved Concentric Astrolabe SVG */}
          <svg
            aria-hidden="true"
            viewBox="0 0 360 360"
            className="absolute inset-0 w-full h-full overflow-visible"
          >
            {/* Outer astronomical degree dial */}
            <g className="intro-ring-cw" style={{ transformOrigin: '180px 180px' }}>
              <circle
                cx="180"
                cy="180"
                r="156"
                fill="none"
                stroke={spec.ringColor}
                strokeWidth="1.2"
              />
              <circle
                cx="180"
                cy="180"
                r="142"
                fill="none"
                stroke={spec.ringSecondary}
                strokeWidth="0.8"
                strokeDasharray="3 6"
              />
              {degreeTicks.map((t) => (
                <line
                  key={t.key}
                  x1={t.x1}
                  y1={t.y1}
                  x2={t.x2}
                  y2={t.y2}
                  stroke={t.major ? spec.accentHex : spec.ringSecondary}
                  strokeWidth={t.major ? 1.5 : 0.75}
                />
              ))}
              {/* 4 cardinal brass diamonds */}
              <polygon points="180,14 185,22 180,30 175,22" fill={spec.accentHex} />
              <polygon points="180,330 185,338 180,346 175,338" fill={spec.accentHex} />
              <polygon points="14,180 22,175 30,180 22,185" fill={spec.accentHex} />
              <polygon points="330,180 338,175 346,180 338,185" fill={spec.accentHex} />
            </g>

            {/* Middle counter-rotating arcane meridian ring */}
            <g className="intro-ring-ccw" style={{ transformOrigin: '180px 180px' }}>
              <circle
                cx="180"
                cy="180"
                r="118"
                fill="none"
                stroke={spec.ringColor}
                strokeWidth="1.1"
                strokeDasharray="24 10 4 10"
              />
              <circle
                cx="180"
                cy="180"
                r="102"
                fill="none"
                stroke={spec.ringSecondary}
                strokeWidth="0.9"
              />
              {/* D20 icosahedron geometric wireframe */}
              <polygon
                points="180,78 268,129 268,231 180,282 92,231 92,129"
                fill="none"
                stroke={spec.ringColor}
                strokeWidth="1"
                opacity="0.72"
              />
              <polygon
                points="180,96 252,222 108,222"
                fill="none"
                stroke={spec.ringSecondary}
                strokeWidth="0.85"
                opacity="0.65"
              />
              <polygon
                points="180,264 108,138 252,138"
                fill="none"
                stroke={spec.ringSecondary}
                strokeWidth="0.85"
                opacity="0.45"
              />
            </g>
          </svg>

          {/* Centerpiece Platform Emblem Medallion */}
          <div
            className="intro-emblem-pop relative w-24 h-24 sm:w-28 sm:h-28 rounded-3xl p-[2.5px] shadow-[0_0_48px_rgba(226,171,83,0.42)]"
            style={{
              background: `linear-gradient(135deg, ${spec.secondaryHex}, ${spec.accentHex}, rgba(255,255,255,0.22))`
            }}
          >
            <div className="relative w-full h-full rounded-[22px] overflow-hidden bg-[#1a1008] ring-1 ring-amber-200/30">
              <img
                src={APP_ICON_URL}
                alt="跑团编年史徽标"
                className="w-full h-full object-cover block"
                draggable={false}
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-black/25 via-transparent to-white/20"
              />
            </div>
          </div>
        </div>

        {/* Eyebrow */}
        <p className="intro-eyebrow-in text-[10px] sm:text-xs font-semibold uppercase tracking-[0.28em] text-amber-200/85 mb-2.5">
          {spec.eyebrow}
        </p>

        {/* Expanding gilded copperplate hairline */}
        <div className="intro-rule-expand flex items-center justify-center gap-3 w-full max-w-sm mb-3">
          <span className={`h-px flex-1 bg-gradient-to-r ${spec.lineGradient}`} />
          <span
            className="w-2 h-2 rotate-45 border"
            style={{ borderColor: spec.accentHex, backgroundColor: `${spec.accentHex}44` }}
          />
          <span className={`h-px flex-1 bg-gradient-to-r ${spec.lineGradient}`} />
        </div>

        {/* Calligraphic Hero Title */}
        <h1
          style={{
            backgroundImage: spec.titleGradient
          }}
          className="intro-title-reveal font-chronicle text-3xl sm:text-5xl md:text-6xl font-bold bg-clip-text text-transparent drop-shadow-[0_6px_28px_rgba(0,0,0,0.85)] tracking-[0.14em] pl-[0.14em]"
        >
          跑团编年史
        </h1>

        {/* Poetic Motto */}
        <p className="intro-motto-in mt-3 text-xs sm:text-base text-slate-200/92 tracking-[0.16em] font-medium max-w-lg leading-relaxed">
          {spec.motto}
        </p>

        {/* Engraved Craft Pills */}
        <div className="intro-badges-in mt-4 sm:mt-5 flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 text-[11px] text-amber-100/90">
          <span className="rounded-full border border-amber-300/25 bg-amber-950/35 backdrop-blur-sm px-3 py-1 tracking-wide">
            AI 实时分支选项
          </span>
          <span className="rounded-full border border-amber-300/25 bg-amber-950/35 backdrop-blur-sm px-3 py-1 tracking-wide">
            11 卷典藏剧本 · 12 副精绘战图
          </span>
          <span className="rounded-full border border-amber-300/25 bg-amber-950/35 backdrop-blur-sm px-3 py-1 tracking-wide">
            134 幅铜版原画 · 桌边互动
          </span>
        </div>
      </div>

      {/* Bottom Interactive Control Bar (Theme Switcher + Auto-Play Toggle + Sound Preview) */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="safe-bottom fixed bottom-2.5 sm:bottom-3.5 inset-x-3 sm:inset-x-6 z-20 flex flex-wrap items-center justify-between gap-2 text-[11px]"
      >
        {/* Auto-play persistence toggle + chime audition */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleToggleAutoPlay}
            aria-pressed={autoPlay}
            className="touch-target-mobile inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/55 hover:border-amber-300/60 backdrop-blur-md px-3 py-1 text-slate-200/90 transition-colors cursor-pointer"
            title="切换每次打开软件时是否自动播放开场动画（随时可在「更多功能」中重播）"
          >
            <span
              className={`w-2 h-2 rounded-full ${autoPlay ? 'bg-emerald-400' : 'bg-slate-500'}`}
            />
            <span>{autoPlay ? '启动自动播放：开' : '启动自动播放：关'}</span>
          </button>

          <button
            type="button"
            onClick={handleAuditionChime}
            className="touch-target-mobile inline-flex items-center justify-center rounded-full border border-white/15 bg-black/55 hover:border-amber-300/60 backdrop-blur-md p-1.5 text-amber-200/90 transition-colors cursor-pointer"
            aria-label="试听开场和弦音效"
            title={soundPlayed ? '重播开场和弦' : '点击试听开场和弦音效'}
          >
            {soundPlayed ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5 opacity-75" />}
          </button>
        </div>

        {/* 3 Opening Animation Style Switcher Pills */}
        <div
          role="group"
          aria-label="切换开场动画风格"
          className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-black/60 backdrop-blur-md p-1"
        >
          {INTRO_STYLE_LIST.map((id) => {
            const themeSpec = INTRO_THEMES[id];
            const ThemeIcon = themeSpec.icon;
            const active = id === styleId;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={active}
                onClick={(e) => handleSelectStyle(id, e)}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-amber-400/25 text-amber-100 border border-amber-300/60 shadow-sm'
                    : 'text-slate-300/80 hover:text-white border border-transparent'
                }`}
              >
                <ThemeIcon className="w-3 h-3" />
                <span className="hidden sm:inline">{themeSpec.label}</span>
                <span className="sm:hidden">{themeSpec.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom sleek golden progress hairline */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed bottom-0 inset-x-0 h-[2.5px] bg-white/10 z-30"
      >
        <div
          key={`bar-${styleId}-${runSeed}`}
          style={{
            background: `linear-gradient(90deg, ${spec.accentHex}, ${spec.secondaryHex})`,
            animationDuration: `${EXIT_START_MS}ms`
          }}
          className="intro-progress-fill h-full origin-left"
        />
      </div>
    </div>
  );
}
