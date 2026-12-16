import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Compass, Flame, MoonStar, Sparkles, Volume2, VolumeX, X } from 'lucide-react';
import { APP_ICON_URL } from '../utils/artworkManifest';
import { getEffectiveSfxGain, getSharedAudioContext } from '../utils/audioMixer';
import { getSfxEnabled } from '../utils/sfx';
import { safeLocalGet, safeLocalRemove, safeLocalSet, safeSessionSet } from '../utils/safeStorage';
import { useDialogFocus } from '../utils/useDialogFocus';
import { Stage3DViewport } from './Stage3DViewport';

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
  sealRim: string;
  ctaBg: string;
  chordHz: number[];
  icon: typeof Sparkles;
}

const INTRO_THEMES: Record<OpeningIntroStyle, IntroThemeSpec> = {
  astrolabe: {
    id: 'astrolabe',
    label: '烛影鎏金',
    shortLabel: '鎏金',
    eyebrow: 'GRAND TABLETOP CHRONICLE · EDITION IV · 3D THEATER',
    motto: '星盘凌空 · 烛火映骰 · 十一卷长篇异境待君启封',
    acts: ['I. 星盘启封', 'II. 立体落骰', 'III. 编年史题铭', 'IV. 推门入座'],
    baseHex: '#120b06',
    backdropCss:
      'radial-gradient(ellipse 76% 62% at 50% 40%, rgba(238, 179, 78, 0.30) 0%, rgba(56, 30, 14, 0.88) 46%, #100905 100%)',
    haloCss:
      'radial-gradient(circle, rgba(251, 206, 114, 0.56) 0%, rgba(217, 142, 48, 0.22) 45%, transparent 74%)',
    accentHex: '#efb857',
    secondaryHex: '#fff0c7',
    titleGradient: 'linear-gradient(180deg, #fffdf5 0%, #f8d88d 45%, #c88228 100%)',
    lineGradient: 'from-transparent via-amber-300/95 to-transparent',
    ringColor: 'rgba(243, 192, 102, 0.72)',
    ringSecondary: 'rgba(255, 232, 182, 0.38)',
    sealRim: 'rgba(251, 206, 114, 0.65)',
    ctaBg: 'linear-gradient(135deg, #f6d180 0%, #e5a43e 54%, #c77b22 100%)',
    chordHz: [146.83, 220.0, 293.66, 369.99, 440.0, 587.33],
    icon: Sparkles
  },
  eldritch: {
    id: 'eldritch',
    label: '海雾煤灯',
    shortLabel: '海雾',
    eyebrow: 'GASLAMP & ABYSS · 3D INVESTIGATION ARCHIVE',
    motto: '提灯破雾 · 理性如烛 · 聆听潮汐尽头的深海低语',
    acts: ['I. 海雾聚拢', 'II. 铜灯破夜', 'III. 秘辛档案', 'IV. 踏入迷雾'],
    baseHex: '#0b100e',
    backdropCss:
      'radial-gradient(ellipse 74% 58% at 50% 42%, rgba(64, 186, 168, 0.24) 0%, rgba(22, 36, 32, 0.90) 46%, #080d0b 100%)',
    haloCss:
      'radial-gradient(circle, rgba(234, 188, 104, 0.36) 0%, rgba(74, 186, 166, 0.22) 48%, transparent 74%)',
    accentHex: '#6ee7b7',
    secondaryHex: '#fde68a',
    titleGradient: 'linear-gradient(180deg, #f5fff8 0%, #a7f3d0 46%, #d4a857 100%)',
    lineGradient: 'from-transparent via-emerald-300/85 to-transparent',
    ringColor: 'rgba(110, 231, 183, 0.56)',
    ringSecondary: 'rgba(253, 230, 138, 0.40)',
    sealRim: 'rgba(110, 231, 183, 0.6)',
    ctaBg: 'linear-gradient(135deg, #a7f3d0 0%, #5eead4 52%, #d4a857 100%)',
    chordHz: [146.83, 220.0, 261.63, 329.63, 440.0, 523.25],
    icon: MoonStar
  },
  ember: {
    id: 'ember',
    label: '绯红炉火',
    shortLabel: '炉火',
    eyebrow: 'CHRONICLE OF HEROES · 3D HEARTH FORGED',
    motto: '炉火长燃 · 契约铭心 · 与同桌挚友共铸不朽传说',
    acts: ['I. 炉火初燃', 'II. 纹章铸成', 'III. 英雄启程', 'IV. 推门入局'],
    baseHex: '#130805',
    backdropCss:
      'radial-gradient(ellipse 74% 58% at 50% 44%, rgba(249, 115, 22, 0.30) 0%, rgba(56, 18, 11, 0.90) 48%, #100604 100%)',
    haloCss:
      'radial-gradient(circle, rgba(251, 146, 60, 0.52) 0%, rgba(220, 38, 38, 0.22) 46%, transparent 74%)',
    accentHex: '#fb923c',
    secondaryHex: '#fef08a',
    titleGradient: 'linear-gradient(180deg, #fffbeb 0%, #fcd34d 45%, #ea580c 100%)',
    lineGradient: 'from-transparent via-orange-400/95 to-transparent',
    ringColor: 'rgba(251, 146, 60, 0.68)',
    ringSecondary: 'rgba(254, 240, 138, 0.40)',
    sealRim: 'rgba(251, 146, 60, 0.65)',
    ctaBg: 'linear-gradient(135deg, #fde68a 0%, #fb923c 52%, #dc2626 100%)',
    chordHz: [130.81, 196.0, 261.63, 329.63, 392.0, 587.33],
    icon: Flame
  }
};

const INTRO_STYLE_LIST: OpeningIntroStyle[] = ['astrolabe', 'eldritch', 'ember'];
const EXIT_START_MS = 4750;
const EXIT_TRANSITION_MS = 600;
const TOTAL_DURATION_MS = EXIT_START_MS + EXIT_TRANSITION_MS + 150;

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
    filter.frequency.setValueAtTime(1500, now);
    filter.frequency.exponentialRampToValueAtTime(2600, now + 1.25);
    filter.frequency.exponentialRampToValueAtTime(920, now + 3.1);
    filter.Q.value = 0.75;

    master.gain.setValueAtTime(Math.max(0.0001, 0.068 * sfxScale), now);
    filter.connect(master);
    master.connect(ctx.destination);

    // Warm orchestral cello fifth sub-drone + gilded harp arpeggio
    const subOsc = ctx.createOscillator();
    const subGain = ctx.createGain();
    subOsc.type = 'sawtooth';
    subOsc.frequency.setValueAtTime(spec.chordHz[0] * 0.5, now);
    subGain.gain.setValueAtTime(0.0001, now);
    subGain.gain.linearRampToValueAtTime(0.2, now + 0.38);
    subGain.gain.exponentialRampToValueAtTime(0.0001, now + 2.8);
    subOsc.connect(subGain);
    subGain.connect(filter);
    subOsc.start(now);
    subOsc.stop(now + 2.85);

    spec.chordHz.forEach((hz, index) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const startAt = now + index * 0.105;
      const dur = 2.2 - index * 0.12;
      const peak = index === 0 ? 0.38 : index === spec.chordHz.length - 1 ? 0.25 : 0.28;

      osc.type = index % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(hz, startAt);

      gain.gain.setValueAtTime(0.0001, startAt);
      gain.gain.linearRampToValueAtTime(peak, startAt + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.0001, startAt + Math.max(0.7, dur));

      osc.connect(gain);
      gain.connect(filter);
      osc.start(startAt);
      osc.stop(startAt + Math.max(0.75, dur + 0.06));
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
  const [hidden, setHidden] = useState(() => document.hidden);
  useEffect(() => {
    const sync = () => setHidden(document.hidden);
    document.addEventListener('visibilitychange', sync);
    return () => document.removeEventListener('visibilitychange', sync);
  }, []);
  const [reducedMotion, setReducedMotion] = useState<boolean>(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  );

  const pointerRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const stageCardRef = useRef<HTMLDivElement | null>(null);
  const sheenRef = useRef<HTMLDivElement | null>(null);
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
        const r1 = isMajor ? 142 : 149;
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
    if (!open || hidden) return;

    const played = playOpeningChime(spec, false);
    setSoundPlayed(played);

    if (reducedMotion) {
      setActIndex(2);
      const tEnd = window.setTimeout(() => triggerExit(true), 3200);
      return () => window.clearTimeout(tEnd);
    }

    const t1 = window.setTimeout(() => setActIndex(1), 980);
    const t2 = window.setTimeout(() => setActIndex(2), 2050);
    const t3 = window.setTimeout(() => triggerExit(false), EXIT_START_MS);
    const tFailsafe = window.setTimeout(() => {
      if (!finishedRef.current) {
        finishedRef.current = true;
        onFinish();
      }
    }, TOTAL_DURATION_MS + 450);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.clearTimeout(tFailsafe);
    };
  }, [open, hidden, runSeed, spec, reducedMotion, triggerExit, onFinish]);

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

  // Interactive 3D perspective mouse-tilt on stage card + shared pointer orbit for Stage3DViewport
  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (reducedMotion || e.pointerType === 'touch') return;
      const vw = Math.max(1, window.innerWidth);
      const vh = Math.max(1, window.innerHeight);
      const nx = Math.max(-1, Math.min(1, (e.clientX / vw - 0.5) * 2));
      const ny = Math.max(-1, Math.min(1, (e.clientY / vh - 0.5) * 2));
      pointerRef.current.x = nx;
      pointerRef.current.y = ny;

      const card = stageCardRef.current;
      if (card) {
        const rotY = (nx * 7.5).toFixed(2);
        const rotX = (-ny * 5.5).toFixed(2);
        card.style.transform = `perspective(1100px) rotateX(${rotX}deg) rotateY(${rotY}deg) scale(${exitingRef.current ? 1.08 : 1})`;
      }
      const sheen = sheenRef.current;
      if (sheen) {
        const px = Math.round(((nx + 1) * 0.5) * 100);
        const py = Math.round(((ny + 1) * 0.5) * 100);
        sheen.style.background = `radial-gradient(460px circle at ${px}% ${py}%, ${spec.accentHex}24, transparent 68%)`;
      }
    },
    [reducedMotion, spec.accentHex]
  );

  const handlePointerLeave = useCallback(() => {
    pointerRef.current.x = 0;
    pointerRef.current.y = 0;
    if (stageCardRef.current) {
      stageCardRef.current.style.transform = '';
    }
  }, []);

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
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      onClick={() => triggerExit(false)}
      style={{ backgroundColor: spec.baseHex, backgroundImage: spec.backdropCss }}
      data-intro-still={hidden || reducedMotion}
      className={`fixed inset-0 z-[70] flex flex-col items-center justify-center overflow-hidden select-none cursor-pointer transition-opacity duration-500 ${
        exiting ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Real-time 3D math-projected Brass Armillary + D20 Icosahedron + Deep Ember Tunnel */}
      <Stage3DViewport
        key={`stage3d-${styleId}-${runSeed}`}
        mode="opening"
        styleId={styleId}
        actIndex={actIndex}
        exiting={exiting}
        reducedMotion={hidden || reducedMotion}
        pointerRef={pointerRef}
        className="absolute inset-0 w-full h-full"
      />

      {/* Interactive dynamic candlelight specular cursor glow */}
      {!reducedMotion && (
        <div
          ref={sheenRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        />
      )}

      {/* Volumetric warm golden sun-rays radiating behind centerpiece */}
      {!reducedMotion && (
        <div
          aria-hidden="true"
          className="intro-sun-rays pointer-events-none absolute inset-[-20%] opacity-38"
          style={{
            background: `repeating-conic-gradient(from 0deg at 50% 42%, transparent 0deg 14deg, ${spec.accentHex}16 14deg 21deg, transparent 21deg 36deg)`
          }}
        />
      )}

      {/* Eldritch rotating lighthouse beam accent */}
      {styleId === 'eldritch' && !reducedMotion && (
        <div
          aria-hidden="true"
          className="epic-lighthouse-beam pointer-events-none absolute -top-12 left-1/2 w-[150vmax] h-[150vmax] opacity-35"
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

      {/* Deep theatrical velvet vignette */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 72% 68% at 50% 48%, transparent 45%, rgba(6, 3, 2, 0.58) 82%, rgba(4, 2, 1, 0.86) 100%)'
        }}
      />

      {/* Theatrical top & bottom warm velvet letterbox curtains with double gilded trim */}
      <div
        aria-hidden="true"
        className={`intro-curtain-top fixed top-0 inset-x-0 h-[7vh] max-h-14 bg-[#140a05]/95 border-b border-amber-300/35 shadow-[0_8px_32px_rgba(0,0,0,0.7)] transition-transform duration-500 ease-out ${
          exiting ? '-translate-y-full' : 'translate-y-0'
        }`}
      >
        <div className="absolute bottom-[3px] inset-x-8 h-px bg-gradient-to-r from-transparent via-amber-200/30 to-transparent" />
      </div>
      <div
        aria-hidden="true"
        className={`intro-curtain-bottom fixed bottom-0 inset-x-0 h-[7vh] max-h-14 bg-[#140a05]/95 border-t border-amber-300/35 shadow-[0_-8px_32px_rgba(0,0,0,0.7)] transition-transform duration-500 ease-out ${
          exiting ? 'translate-y-full' : 'translate-y-0'
        }`}
      >
        <div className="absolute top-[3px] inset-x-8 h-px bg-gradient-to-r from-transparent via-amber-200/30 to-transparent" />
      </div>

      {/* Copperplate corner filigree ornaments (desktop/tablet) */}
      <div aria-hidden="true" className="hidden sm:block pointer-events-none fixed inset-6 sm:inset-10">
        <span className="absolute top-6 left-2 w-9 h-9 border-t border-l border-amber-300/40" />
        <span className="absolute top-7 left-3 w-3 h-3 border-t border-l border-amber-200/25" />
        <span className="absolute top-6 right-2 w-9 h-9 border-t border-r border-amber-300/40" />
        <span className="absolute top-7 right-3 w-3 h-3 border-t border-r border-amber-200/25" />
        <span className="absolute bottom-6 left-2 w-9 h-9 border-b border-l border-amber-300/40" />
        <span className="absolute bottom-7 left-3 w-3 h-3 border-b border-l border-amber-200/25" />
        <span className="absolute bottom-6 right-2 w-9 h-9 border-b border-r border-amber-300/40" />
        <span className="absolute bottom-7 right-3 w-3 h-3 border-b border-r border-amber-200/25" />
      </div>

      {/* Top HUD: 4-Act Cinematic Timeline Badge + Skip button */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="safe-top fixed top-2.5 sm:top-3.5 inset-x-3 sm:inset-x-6 z-20 flex items-center justify-between gap-2"
      >
        <div className="inline-flex items-center gap-2.5 rounded-full border border-amber-200/20 bg-black/55 backdrop-blur-md px-3 py-1 text-[11px] tracking-[0.14em] text-amber-100/95 shadow-lg">
          <span
            className="w-1.5 h-1.5 rounded-full animate-pulse"
            style={{ backgroundColor: spec.accentHex }}
          />
          <span>{spec.acts[actIndex]}</span>
          <span className="hidden sm:inline-flex items-center gap-1 ml-1 pl-2 border-l border-white/15" aria-hidden="true">
            {[0, 1, 2, 3].map((idx) => (
              <span
                key={idx}
                className="h-1 rounded-full transition-all duration-300"
                style={{
                  width: idx === actIndex ? '14px' : '5px',
                  backgroundColor: idx <= actIndex ? spec.accentHex : 'rgba(255,255,255,0.22)'
                }}
              />
            ))}
          </span>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            triggerExit(false);
          }}
          className="touch-target-mobile inline-flex items-center gap-1.5 rounded-full border border-amber-200/35 bg-black/60 hover:bg-amber-400/18 hover:border-amber-300/80 backdrop-blur-md px-3.5 py-1.5 text-xs font-medium text-amber-100 transition-colors cursor-pointer shadow-lg"
          aria-label="跳过开场动画"
        >
          <span>跳过开场</span>
          <kbd className="hidden sm:inline rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-amber-200/85">
            Esc
          </kbd>
          <X className="w-3.5 h-3.5 opacity-85" />
        </button>
      </div>

      {/* Center Interactive 3D Perspective Theatrical Stage */}
      <div
        ref={stageCardRef}
        key={`stage-${styleId}-${runSeed}`}
        style={{ transformStyle: 'preserve-3d' }}
        className={`relative z-10 flex flex-col items-center justify-center px-4 sm:px-6 py-12 text-center max-w-2xl w-full transition-transform duration-300 ease-out ${
          exiting ? 'scale-110' : 'scale-100'
        }`}
      >
        {/* 3D Astrolabe Seal & Gilded Medallion Crest */}
        <div
          className="relative w-36 h-36 sm:w-52 sm:h-52 flex items-center justify-center mb-3 sm:mb-4"
          style={{ transformStyle: 'preserve-3d' }}
        >
          {/* Warm atmospheric core bloom */}
          <div
            aria-hidden="true"
            style={{ background: spec.haloCss }}
            className="intro-halo-bloom absolute inset-0 rounded-full blur-2xl"
          />

          {/* Expanding golden shockwave ring */}
          {!reducedMotion && (
            <div
              aria-hidden="true"
              style={{ borderColor: spec.accentHex }}
              className="intro-shockwave pointer-events-none absolute w-24 h-24 sm:w-28 sm:h-28 rounded-full border-2"
            />
          )}

          {/* Engraved Concentric Astrolabe Dial SVG (complements 3D Canvas rings) */}
          <svg
            aria-hidden="true"
            viewBox="0 0 360 360"
            className="absolute inset-0 w-full h-full overflow-visible opacity-85"
          >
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
              <polygon points="180,14 185,22 180,30 175,22" fill={spec.accentHex} />
              <polygon points="180,330 185,338 180,346 175,338" fill={spec.accentHex} />
              <polygon points="14,180 22,175 30,180 22,185" fill={spec.accentHex} />
              <polygon points="330,180 338,175 346,180 338,185" fill={spec.accentHex} />
            </g>
            <g className="intro-ring-ccw" style={{ transformOrigin: '180px 180px' }}>
              <circle
                cx="180"
                cy="180"
                r="116"
                fill="none"
                stroke={spec.ringColor}
                strokeWidth="1.05"
                strokeDasharray="20 9 3 9"
              />
            </g>
          </svg>

          {/* Elevated 3D Wax-Seal Medallion Crest (outer translateZ wrapper separated from CSS keyframe transform) */}
          <div style={{ transform: 'translateZ(42px)', transformStyle: 'preserve-3d' }}>
            <div
              className="intro-emblem-pop relative w-20 h-20 sm:w-24 sm:h-24 rounded-3xl p-[2.5px] shadow-[0_14px_48px_rgba(0,0,0,0.68)]"
              style={{
                background: `linear-gradient(135deg, ${spec.secondaryHex}, ${spec.accentHex}, rgba(255,255,255,0.28))`,
                boxShadow: `0 0 46px ${spec.sealRim}, 0 18px 36px rgba(0, 0, 0, 0.65)`
              }}
            >
              <div className="relative w-full h-full rounded-[22px] overflow-hidden bg-[#1a1008] ring-1 ring-amber-200/40">
                <img
                  src={APP_ICON_URL}
                  alt="跑团编年史徽标"
                  className="w-full h-full object-cover block"
                  draggable={false}
                />
                {/* Specular brass crest glint */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-black/30 via-transparent to-white/25"
                />
                {!reducedMotion && (
                  <div
                    aria-hidden="true"
                    className="epic-light-sweep pointer-events-none absolute inset-y-0 -left-1/2 w-1/2 opacity-65"
                  />
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Eyebrow with 3D depth */}
        <div style={{ transform: 'translateZ(26px)' }} className="mb-2">
          <p className="intro-eyebrow-in text-[10px] sm:text-xs font-semibold uppercase tracking-[0.26em] text-amber-200/90 drop-shadow">
            {spec.eyebrow}
          </p>
        </div>

        {/* Expanding gilded copperplate hairline */}
        <div style={{ transform: 'translateZ(30px)' }} className="w-full max-w-sm mb-2.5">
          <div className="intro-rule-expand flex items-center justify-center gap-3 w-full">
            <span className={`h-px flex-1 bg-gradient-to-r ${spec.lineGradient}`} />
            <span
              className="w-2 h-2 rotate-45 border"
              style={{ borderColor: spec.accentHex, backgroundColor: `${spec.accentHex}55` }}
            />
            <span className={`h-px flex-1 bg-gradient-to-r ${spec.lineGradient}`} />
          </div>
        </div>

        {/* Calligraphic Hero Title with 3D depth elevation */}
        <div style={{ transform: 'translateZ(54px)' }}>
          <h1
            style={{
              backgroundImage: spec.titleGradient
            }}
            className="intro-title-reveal font-chronicle text-3xl sm:text-5xl md:text-6xl font-bold bg-clip-text text-transparent drop-shadow-[0_10px_30px_rgba(0,0,0,0.9)] tracking-[0.15em] pl-[0.15em]"
          >
            跑团编年史
          </h1>
        </div>

        {/* Poetic Motto */}
        <div style={{ transform: 'translateZ(32px)' }} className="mt-2.5 max-w-lg">
          <p className="intro-motto-in text-xs sm:text-base text-amber-50/92 tracking-[0.15em] font-medium leading-relaxed drop-shadow-[0_2px_10px_rgba(0,0,0,0.8)]">
            {spec.motto}
          </p>
        </div>

        {/* Engraved 3A Feature Pills */}
        <div style={{ transform: 'translateZ(28px)' }} className="mt-3.5 sm:mt-4">
          <div className="intro-badges-in flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 text-[11px] text-amber-100/92">
            <span className="rounded-full border border-amber-300/30 bg-black/45 backdrop-blur-md px-3 py-1 tracking-wide shadow">
              3D 星盘与多面体掷骰
            </span>
            <span className="rounded-full border border-amber-300/30 bg-black/45 backdrop-blur-md px-3 py-1 tracking-wide shadow">
              11 卷精绘剧本 · AI 实时分支
            </span>
            <span className="rounded-full border border-amber-300/30 bg-black/45 backdrop-blur-md px-3 py-1 tracking-wide shadow">
              134 幅原画 · 单人/联机皆宜
            </span>
          </div>
        </div>

        {/* Dramatic Interactive Primary CTA: Push Open the Doors */}
        <div style={{ transform: 'translateZ(48px)' }} onClick={(e) => e.stopPropagation()} className="mt-4 sm:mt-5">
          <div className="intro-badges-in flex flex-col items-center gap-1.5">
            <button
              type="button"
              onClick={() => triggerExit(false)}
              style={{
                background: spec.ctaBg,
                boxShadow: `0 10px 30px -6px ${spec.sealRim}, inset 0 1px 0 rgba(255,255,255,0.55)`
              }}
              className="group relative overflow-hidden inline-flex items-center gap-2 rounded-full px-5 sm:px-6 py-2 sm:py-2.5 text-xs sm:text-sm font-bold tracking-[0.12em] text-[#1a0e05] transition-transform duration-200 hover:scale-[1.04] active:scale-[0.98] cursor-pointer"
            >
              <Compass className="w-4 h-4 shrink-0" />
              <span>推门入座 · 开启今晚篇章</span>
              <ArrowRight className="w-4 h-4 shrink-0 transition-transform duration-200 group-hover:translate-x-1" />
            </button>
            <span className="hidden sm:inline text-[10px] tracking-[0.2em] text-amber-200/55">
              移动鼠标可微调 3D 视角 · 按 1/2/3 切换剧场氛围
            </span>
          </div>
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
