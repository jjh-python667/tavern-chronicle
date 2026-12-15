import { useEffect } from 'react';
import { Sparkles, Swords, Compass, AlertTriangle, Trophy, BookOpen } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import type { CutsceneBanner } from '../types/api';

const KIND_THEME: Record<
  CutsceneBanner['kind'],
  { accentText: string; lineBg: string; glowBg: string; icon: typeof Sparkles }
> = {
  chapter: {
    accentText: 'text-amber-300',
    lineBg: 'from-transparent via-amber-400/90 to-transparent',
    glowBg: 'radial-gradient(ellipse at center, rgba(226, 171, 83, 0.22) 0%, rgba(12, 14, 19, 0.78) 68%, rgba(8, 10, 14, 0.9) 100%)',
    icon: BookOpen
  },
  scene: {
    accentText: 'text-sky-300',
    lineBg: 'from-transparent via-sky-400/85 to-transparent',
    glowBg: 'radial-gradient(ellipse at center, rgba(56, 189, 248, 0.18) 0%, rgba(12, 14, 19, 0.76) 68%, rgba(8, 10, 14, 0.88) 100%)',
    icon: Compass
  },
  encounter: {
    accentText: 'text-rose-300',
    lineBg: 'from-transparent via-rose-500/95 to-transparent',
    glowBg: 'radial-gradient(ellipse at center, rgba(225, 29, 72, 0.28) 0%, rgba(12, 14, 19, 0.82) 68%, rgba(8, 10, 14, 0.92) 100%)',
    icon: Swords
  },
  destiny: {
    accentText: 'text-violet-300',
    lineBg: 'from-transparent via-violet-400/90 to-transparent',
    glowBg: 'radial-gradient(ellipse at center, rgba(168, 85, 247, 0.25) 0%, rgba(12, 14, 19, 0.8) 68%, rgba(8, 10, 14, 0.92) 100%)',
    icon: Sparkles
  },
  crisis: {
    accentText: 'text-red-300',
    lineBg: 'from-transparent via-red-500/95 to-transparent',
    glowBg: 'radial-gradient(ellipse at center, rgba(220, 38, 38, 0.3) 0%, rgba(12, 14, 19, 0.84) 68%, rgba(8, 10, 14, 0.94) 100%)',
    icon: AlertTriangle
  },
  victory: {
    accentText: 'text-emerald-300',
    lineBg: 'from-transparent via-amber-300/95 to-transparent',
    glowBg: 'radial-gradient(ellipse at center, rgba(16, 185, 129, 0.24) 0%, rgba(12, 14, 19, 0.78) 68%, rgba(8, 10, 14, 0.9) 100%)',
    icon: Trophy
  }
};

export function CinematicCutsceneOverlay() {
  const { activeCutscene, cutsceneEnabled, dismissCutscene } = useAppStore();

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
        background: `radial-gradient(ellipse at center, var(--scene-glow, rgba(226, 171, 83, 0.16)) 0%, transparent 62%), ${spec.glowBg}`
      }}
      className="fixed inset-0 z-[45] flex flex-col items-center justify-center cursor-pointer select-none backdrop-blur-[2px]"
    >
      {/* Top cinema letterbox bar */}
      <div className="cutscene-bar-top fixed top-0 inset-x-0 h-[10vh] max-h-20 bg-black/90 border-b border-white/10" />

      {/* Center theatrical chapter title */}
      <div className="cutscene-card-in relative max-w-2xl w-full px-6 text-center space-y-3">
        <div className={`inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.22em] font-semibold ${spec.accentText}`}>
          <Icon className="w-3.5 h-3.5" />
          <span>{activeCutscene.eyebrow}</span>
        </div>

        <div className={`cutscene-line-expand mx-auto h-px w-56 bg-gradient-to-r ${spec.lineBg}`} />

        <h2 className="font-chronicle text-2xl sm:text-4xl font-bold text-white drop-shadow-[0_2px_16px_rgba(0,0,0,0.85)] tracking-wide">
          {activeCutscene.title}
        </h2>

        {activeCutscene.subtitle && (
          <p className="text-xs sm:text-sm text-slate-200/90 max-w-lg mx-auto leading-relaxed">
            {activeCutscene.subtitle}
          </p>
        )}

        <div className={`cutscene-line-expand mx-auto h-px w-40 bg-gradient-to-r ${spec.lineBg}`} />

        <div className="pt-2 text-[10px] text-slate-400/80 tracking-widest">
          点击任意处或按 Esc 跳过过场
        </div>
      </div>

      {/* Bottom cinema letterbox bar */}
      <div className="cutscene-bar-bottom fixed bottom-0 inset-x-0 h-[10vh] max-h-20 bg-black/90 border-t border-white/10" />
    </div>
  );
}
