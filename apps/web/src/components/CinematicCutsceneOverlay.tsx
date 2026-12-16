import { useEffect, useState } from 'react';
import { Sparkles, Swords, Compass, AlertTriangle, Trophy, BookOpen } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import type { CutsceneBanner } from '../types/api';

const KIND_THEME: Record<
  CutsceneBanner['kind'],
  {
    accentText: string;
    accentHex: string;
    lineBg: string;
    glowBg: string;
    crestBg: string;
    titleGradient: string;
    icon: typeof Sparkles;
  }
> = {
  chapter: {
    accentText: 'text-amber-300',
    accentHex: '#efb857',
    lineBg: 'from-transparent via-amber-400/95 to-transparent',
    glowBg:
      'radial-gradient(ellipse at center, rgba(234, 179, 84, 0.24) 0%, rgba(20, 12, 7, 0.80) 64%, rgba(8, 5, 3, 0.94) 100%)',
    crestBg: 'border-amber-300/45 bg-amber-950/65 text-amber-200 shadow-[0_0_24px_rgba(234,179,84,0.35)]',
    titleGradient: 'linear-gradient(180deg, #fffdf6 0%, #f8d78e 52%, #cb862c 100%)',
    icon: BookOpen
  },
  scene: {
    accentText: 'text-sky-300',
    accentHex: '#7dd3fc',
    lineBg: 'from-transparent via-sky-400/90 to-transparent',
    glowBg:
      'radial-gradient(ellipse at center, rgba(56, 189, 248, 0.20) 0%, rgba(12, 16, 22, 0.78) 64%, rgba(6, 9, 14, 0.92) 100%)',
    crestBg: 'border-sky-300/45 bg-sky-950/65 text-sky-200 shadow-[0_0_24px_rgba(56,189,248,0.32)]',
    titleGradient: 'linear-gradient(180deg, #f8fcff 0%, #bae6fd 52%, #60a5fa 100%)',
    icon: Compass
  },
  encounter: {
    accentText: 'text-rose-300',
    accentHex: '#fb7185',
    lineBg: 'from-transparent via-rose-500/95 to-transparent',
    glowBg:
      'radial-gradient(ellipse at center, rgba(225, 29, 72, 0.30) 0%, rgba(22, 9, 12, 0.84) 64%, rgba(9, 4, 6, 0.95) 100%)',
    crestBg: 'border-rose-400/50 bg-rose-950/70 text-rose-200 shadow-[0_0_28px_rgba(244,63,94,0.4)]',
    titleGradient: 'linear-gradient(180deg, #fff5f7 0%, #fda4af 50%, #e11d48 100%)',
    icon: Swords
  },
  destiny: {
    accentText: 'text-violet-300',
    accentHex: '#c4b5fd',
    lineBg: 'from-transparent via-violet-400/95 to-transparent',
    glowBg:
      'radial-gradient(ellipse at center, rgba(168, 85, 247, 0.26) 0%, rgba(16, 11, 24, 0.82) 64%, rgba(8, 5, 13, 0.94) 100%)',
    crestBg: 'border-violet-300/45 bg-violet-950/68 text-violet-200 shadow-[0_0_26px_rgba(168,85,247,0.38)]',
    titleGradient: 'linear-gradient(180deg, #faf5ff 0%, #ddd6fe 52%, #a855f7 100%)',
    icon: Sparkles
  },
  crisis: {
    accentText: 'text-red-300',
    accentHex: '#f87171',
    lineBg: 'from-transparent via-red-500/95 to-transparent',
    glowBg:
      'radial-gradient(ellipse at center, rgba(220, 38, 38, 0.32) 0%, rgba(24, 8, 8, 0.86) 64%, rgba(10, 4, 4, 0.96) 100%)',
    crestBg: 'border-red-400/55 bg-red-950/72 text-red-200 shadow-[0_0_28px_rgba(239,68,68,0.44)]',
    titleGradient: 'linear-gradient(180deg, #fff5f5 0%, #fca5a5 50%, #dc2626 100%)',
    icon: AlertTriangle
  },
  victory: {
    accentText: 'text-emerald-300',
    accentHex: '#6ee7b7',
    lineBg: 'from-transparent via-amber-300/95 to-transparent',
    glowBg:
      'radial-gradient(ellipse at center, rgba(16, 185, 129, 0.24) 0%, rgba(12, 18, 15, 0.80) 64%, rgba(6, 10, 8, 0.94) 100%)',
    crestBg: 'border-amber-300/50 bg-emerald-950/70 text-amber-200 shadow-[0_0_28px_rgba(251,191,36,0.38)]',
    titleGradient: 'linear-gradient(180deg, #fffef5 0%, #a7f3d0 48%, #eab354 100%)',
    icon: Trophy
  }
};

export function CinematicCutsceneOverlay() {
  const { activeCutscene, cutsceneEnabled, dismissCutscene } = useAppStore();
  const [reducedMotion, setReducedMotion] = useState<boolean>(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  );

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (!activeCutscene) return;
    const ms = activeCutscene.durationMs ?? 2100;
    const timer = window.setTimeout(() => {
      dismissCutscene();
    }, ms);
    return () => window.clearTimeout(timer);
  }, [activeCutscene, dismissCutscene]);

  if (!cutsceneEnabled || !activeCutscene) return null;

  const spec = KIND_THEME[activeCutscene.kind];
  const Icon = spec.icon;

  return (
    <div
      role="status"
      aria-live="polite"
      onClick={dismissCutscene}
      style={{
        background: `radial-gradient(ellipse at center, var(--scene-glow, rgba(226, 171, 83, 0.16)) 0%, transparent 62%), ${spec.glowBg}`,
        perspective: '1000px'
      }}
      className="fixed inset-0 z-[45] flex flex-col items-center justify-center overflow-hidden cursor-pointer select-none backdrop-blur-[3px]"
    >
      {/* Dramatic velvet edge vignette */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 75% 65% at 50% 50%, transparent 40%, rgba(4, 3, 2, 0.62) 82%, rgba(2, 1, 1, 0.88) 100%)'
        }}
      />

      {/* Sweeping golden specular light band */}
      {!reducedMotion && (
        <div
          aria-hidden="true"
          key={`cs-sweep-${activeCutscene.id}`}
          className="intro-light-sweep pointer-events-none absolute inset-y-0 left-0 w-1/3 opacity-70"
        />
      )}

      {/* Top cinema letterbox bar with double gilded trim */}
      <div className="cutscene-bar-top fixed top-0 inset-x-0 h-[9.5vh] max-h-20 bg-[#0d0805]/95 border-b border-amber-300/25 shadow-[0_8px_28px_rgba(0,0,0,0.75)]">
        <div className="absolute bottom-[3px] inset-x-10 h-px bg-gradient-to-r from-transparent via-amber-200/25 to-transparent" />
      </div>

      {/* Center 3D Perspective Theatrical Chapter Intertitle */}
      <div
        key={activeCutscene.id}
        style={{ transformStyle: 'preserve-3d' }}
        className="cutscene-card-in relative max-w-2xl w-full px-6 sm:px-10 py-6 text-center space-y-3"
      >
        {/* Subtle engraved corner brackets (desktop) */}
        <div aria-hidden="true" className="hidden sm:block pointer-events-none absolute inset-0">
          <span
            className="absolute top-0 left-4 w-5 h-5 border-t border-l opacity-50"
            style={{ borderColor: spec.accentHex }}
          />
          <span
            className="absolute top-0 right-4 w-5 h-5 border-t border-r opacity-50"
            style={{ borderColor: spec.accentHex }}
          />
          <span
            className="absolute bottom-0 left-4 w-5 h-5 border-b border-l opacity-50"
            style={{ borderColor: spec.accentHex }}
          />
          <span
            className="absolute bottom-0 right-4 w-5 h-5 border-b border-r opacity-50"
            style={{ borderColor: spec.accentHex }}
          />
        </div>

        {/* Gilded Emblem Crest Medallion */}
        <div className="flex justify-center" style={{ transform: 'translateZ(20px)' }}>
          <span
            className={`inline-flex items-center justify-center w-9 h-9 rounded-full border backdrop-blur-sm ${spec.crestBg}`}
          >
            <Icon className="w-4 h-4" />
          </span>
        </div>

        {/* Eyebrow */}
        <div
          style={{ transform: 'translateZ(24px)' }}
          className={`inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.26em] font-semibold ${spec.accentText}`}
        >
          <span>{activeCutscene.eyebrow}</span>
        </div>

        {/* Pentiment-inspired Top Gilded Horizontal Filigree Rule */}
        <div style={{ transform: 'translateZ(18px)' }} className="mx-auto max-w-sm">
          <div className="cutscene-line-expand flex items-center justify-center gap-2.5">
            <span className={`h-px flex-1 bg-gradient-to-r ${spec.lineBg}`} />
            <span
              className="w-1.5 h-1.5 rotate-45 border"
              style={{ borderColor: spec.accentHex, backgroundColor: `${spec.accentHex}55` }}
            />
            <span
              className="w-2.5 h-2.5 rotate-45 border"
              style={{ borderColor: spec.accentHex }}
            />
            <span
              className="w-1.5 h-1.5 rotate-45 border"
              style={{ borderColor: spec.accentHex, backgroundColor: `${spec.accentHex}55` }}
            />
            <span className={`h-px flex-1 bg-gradient-to-r ${spec.lineBg}`} />
          </div>
        </div>

        {/* 3D Perspective Chapter Title */}
        <h2
          style={{
            transform: 'translateZ(42px)',
            backgroundImage: spec.titleGradient
          }}
          className="font-chronicle text-2xl sm:text-4xl font-bold bg-clip-text text-transparent drop-shadow-[0_6px_22px_rgba(0,0,0,0.92)] tracking-[0.08em]"
        >
          {activeCutscene.title}
        </h2>

        {activeCutscene.subtitle && (
          <p
            style={{ transform: 'translateZ(26px)' }}
            className="text-xs sm:text-sm text-amber-50/90 max-w-lg mx-auto leading-relaxed drop-shadow"
          >
            {activeCutscene.subtitle}
          </p>
        )}

        {/* Bottom Gilded Horizontal Filigree Rule */}
        <div style={{ transform: 'translateZ(18px)' }} className="mx-auto max-w-[220px]">
          <div className="cutscene-line-expand flex items-center justify-center gap-2">
            <span className={`h-px flex-1 bg-gradient-to-r ${spec.lineBg}`} />
            <span
              className="w-1.5 h-1.5 rotate-45"
              style={{ backgroundColor: spec.accentHex }}
            />
            <span className={`h-px flex-1 bg-gradient-to-r ${spec.lineBg}`} />
          </div>
        </div>

        <div className="pt-1.5 text-[10px] text-amber-200/55 tracking-[0.22em]">
          点击任意处或按 Esc 跳过过场
        </div>
      </div>

      {/* Bottom cinema letterbox bar with double gilded trim */}
      <div className="cutscene-bar-bottom fixed bottom-0 inset-x-0 h-[9.5vh] max-h-20 bg-[#0d0805]/95 border-t border-amber-300/25 shadow-[0_-8px_28px_rgba(0,0,0,0.75)]">
        <div className="absolute top-[3px] inset-x-10 h-px bg-gradient-to-r from-transparent via-amber-200/25 to-transparent" />
      </div>
    </div>
  );
}
