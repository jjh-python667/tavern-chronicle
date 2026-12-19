import { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpenCheck,
  Compass,
  Cpu,
  GraduationCap,
  Image as ImageIcon,
  Play,
  Radar,
  Sparkles,
  Swords,
  Users,
  X
} from 'lucide-react';
import { resolveScenarioTaxonomy, type DifficultyTierKey } from '@tavern/core/browser';
import { useAppStore } from '../store/useAppStore';
import { APP_ICON_URL, resolvePosterArtwork } from '../utils/artworkManifest';
import { getEpicBgSettings, getViewportMotionCapabilities, subscribeEpicBgSettings } from '../utils/epicBgPrefs';
import { ArtworkBackdrop } from './ArtworkBackdrop';
import { markOnboardingSeen } from '../utils/onboardingState';
import { ScenarioDossierModal } from './ScenarioDossierModal';
import { type SceneArtTheme } from './SceneIllustration';
import { Stage3DViewport } from './Stage3DViewport';

interface StoryPoster {
  id: string;
  kind: 'tutorial' | 'module';
  moduleId?: string;
  theme: SceneArtTheme;
  badge: string;
  badgeTone: string;
  moodRibbon: string;
  stars: string;
  difficultyLabel: string;
  title: string;
  subtitle: string;
  meta: string;
  pitch: string;
}

const FEATURED_POSTERS: StoryPoster[] = [
  {
    id: 'poster_tutorial',
    kind: 'tutorial',
    theme: 'tutorial',
    badge: '零基础推荐 · 2 分钟',
    badgeTone: 'bg-amber-400/95 text-slate-950',
    moodRibbon: 'from-amber-400/80 via-yellow-200/60 to-transparent',
    stars: '★☆☆☆☆',
    difficultyLabel: '轻松入门',
    title: '《失窃的星铜怀表》',
    subtitle: '互动探案初体验',
    meta: '单人教学 · 含实战对抗',
    pitch: '打烊前，陈伯的怀表不见了。先细查钟表铺前厅，再跟着湿鞋印找到储藏室。'
  },
  {
    id: 'poster_dorm_404',
    kind: 'module',
    moduleId: 'mod_midnight_dorm_404',
    theme: 'campus',
    badge: '同学开黑首推',
    badgeTone: 'bg-rose-500/90 text-white',
    moodRibbon: 'from-rose-400/80 via-amber-300/45 to-transparent',
    stars: '★★★☆☆',
    difficultyLabel: '校园悬疑',
    title: '《子夜四〇四》',
    subtitle: '旧实验楼校园微恐',
    meta: 'CoC 7e · 1–4 人 · 4 张预设卡',
    pitch: '暴雨停电的周五深夜，封闭五年的 404 声学实验室亮起暗红灯，失踪的室友去哪了？'
  },
  {
    id: 'poster_acorn_bell',
    kind: 'module',
    moduleId: 'mod_acorn_bell',
    theme: 'acorn_bell',
    badge: '微缩童话奇幻 · 新',
    badgeTone: 'bg-lime-400/95 text-slate-950',
    moodRibbon: 'from-lime-400/80 via-amber-200/50 to-transparent',
    stars: '★★☆☆☆',
    difficultyLabel: '绘本奇幻',
    title: '《微光鼠堡：失落的橡果钟》',
    subtitle: '微光森林 · 绘本冒险',
    meta: 'D&D 5e · 1–4 人 · 轻松奇幻',
    pitch: '挥舞绣花针细剑与黄铜纽扣盾！潜入苔藓水车磨坊与发条阁楼，在猫头鹰领主醒来前找回橡果钟。'
  },
  {
    id: 'poster_celadon',
    kind: 'module',
    moduleId: 'mod_celadon_pawnshop',
    theme: 'celadon_town',
    badge: '民国中式悬疑 · 新',
    badgeTone: 'bg-teal-400/95 text-slate-950',
    moodRibbon: 'from-teal-300/85 via-amber-300/50 to-transparent',
    stars: '★★★★☆',
    difficultyLabel: '民俗志怪',
    title: '《青瓷雨夜：古镇当铺的第七口箱》',
    subtitle: '1933 江南烟雨与死当秘辛',
    meta: 'CoC 7e · 1–4 人 · 民俗志怪',
    pitch: '江南古镇冷雨倒灌，百年老当铺七口死当樟木箱深夜传出咿呀戏腔与算盘声，揭开青瓷镇水秘闻！'
  }
];

const MORE_QUICK_WORLDS: Array<{ moduleId: string; title: string; tag: string; highlight?: boolean }> = [
  { moduleId: 'mod_sky_ark', title: '《云海方舟》', tag: 'D&D · 飞艇空岛 · 新', highlight: true },
  { moduleId: 'mod_fog_lighthouse', title: '《雾灯守望塔》', tag: 'CoC · 孤岛灯塔' },
  { moduleId: 'mod_mist_harbor_express', title: '《雾港末班车》', tag: 'CoC · 蒸汽列车' },
  { moduleId: 'mod_starfall_academy', title: '《星坠学院》', tag: 'D&D · 奇幻学院' },
  { moduleId: 'mod_blackwood_manor', title: '《布莱克伍德庄园》', tag: 'CoC · 暴雨古宅' },
  { moduleId: 'mod_greystone_ruins', title: '《灰岩哨站》', tag: 'D&D · 经典地城' }
];

export function WelcomeHallModal({
  open,
  isGuest,
  onClose,
  onOpenJoin,
  onOpenModules,
  onOpenGallery,
  onOpenSettings,
  onOpenManual
}: {
  open: boolean;
  isGuest: boolean;
  onClose: () => void;
  onOpenJoin: () => void;
  onOpenModules: () => void;
  onOpenGallery?: () => void;
  onOpenSettings: () => void;
  onOpenManual: () => void;
}) {
  const { beginnerMode, toggleBeginnerMode, launchTutorial, launchModule, settings } = useAppStore();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dossierId, setDossierId] = useState<string | null>(null);
  const [bgSettings, setBgSettings] = useState(() => getEpicBgSettings());
  useEffect(() => subscribeEpicBgSettings(setBgSettings), []);
  const motionCaps = getViewportMotionCapabilities(bgSettings.motionQuality);
  const hallParallax = motionCaps.parallaxEnabled;
  const hallReducedMotion = bgSettings.reducedMotion || bgSettings.motionQuality === 'static';

  if (!open) return null;

  const setExperienceMode = (wantBeginner: boolean) => {
    if (beginnerMode !== wantBeginner) {
      toggleBeginnerMode();
    }
  };

  const handleClose = () => {
    markOnboardingSeen();
    onClose();
  };

  const handleStartPoster = async (poster: StoryPoster) => {
    if (busyId) return;
    setBusyId(poster.id);
    setError(null);
    markOnboardingSeen();
    try {
      if (poster.kind === 'tutorial') {
        await launchTutorial();
      } else if (poster.moduleId) {
        await launchModule(poster.moduleId, {
          mode: 'ai_gm',
          playStyle: beginnerMode ? 'story' : 'classic'
        });
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : '开团失败，请稍后重试');
    } finally {
      setBusyId(null);
    }
  };

  const handleLaunchFromDossier = async (moduleId: string, tier: DifficultyTierKey) => {
    if (busyId) return;
    setBusyId(moduleId);
    setError(null);
    markOnboardingSeen();
    try {
      if (moduleId === 'mod_tutorial_watch') {
        await launchTutorial();
      } else {
        await launchModule(moduleId, {
          mode: 'ai_gm',
          playStyle: tier === 'story' ? 'story' : tier === 'hardcore' ? 'roguelike' : 'classic',
          directorEnabled: tier !== 'hardcore',
          deductionDifficulty:
            tier === 'story' ? 'story_immersion' : tier === 'hardcore' ? 'abyss_hardcore' : 'classic_mystery'
        });
      }
      setDossierId(null);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : '开团失败，请稍后重试');
    } finally {
      setBusyId(null);
    }
  };

  const handlePosterTiltMove = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (!hallParallax) return;
    const card = e.currentTarget;
    const rect = card.getBoundingClientRect();
    const px = (e.clientX - rect.left) / Math.max(1, rect.width);
    const py = (e.clientY - rect.top) / Math.max(1, rect.height);
    const rotY = Math.max(-7, Math.min(7, (px - 0.5) * 14));
    const rotX = Math.max(-5.5, Math.min(5.5, (0.5 - py) * 11));
    card.style.transform = `perspective(880px) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) translateY(-2px)`;

    const layer = card.querySelector<HTMLElement>('[data-poster-parallax]');
    if (layer) {
      const nx = Math.max(-6, Math.min(6, (px - 0.5) * -12));
      const ny = Math.max(-4, Math.min(4, (py - 0.5) * -8));
      layer.style.transform = `translate3d(${nx.toFixed(1)}px, ${ny.toFixed(1)}px, 0) scale(1.06)`;
    }

    const glint = card.querySelector<HTMLElement>('[data-poster-glint]');
    if (glint) {
      glint.style.opacity = '1';
      glint.style.background = `radial-gradient(240px circle at ${Math.round(px * 100)}% ${Math.round(py * 100)}%, rgba(255, 232, 168, 0.28), rgba(239, 184, 87, 0.08) 42%, transparent 72%)`;
    }
  };

  const handlePosterTiltLeave = (e: React.MouseEvent<HTMLButtonElement>) => {
    const card = e.currentTarget;
    card.style.transform = '';
    const layer = card.querySelector<HTMLElement>('[data-poster-parallax]');
    if (layer) layer.style.transform = '';
    const glint = card.querySelector<HTMLElement>('[data-poster-glint]');
    if (glint) glint.style.opacity = '0';
  };

  const usingBuiltin = !settings || settings.provider === 'mock';
  const tutorial = FEATURED_POSTERS.find(poster => poster.kind === 'tutorial');

  return (
    <div
      className="desk-overlay fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-4"
      onClick={handleClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="欢迎来到跑团编年史"
        onClick={(e) => e.stopPropagation()}
        className="chronicle-beat-in w-full max-w-4xl max-h-[95dvh] rounded-3xl border border-[var(--border-strong)] bg-[var(--bg-panel)] shadow-[0_24px_70px_rgba(0,0,0,0.68)] overflow-hidden flex flex-col"
      >
        {/* 3A Theatrical Hero Header with real-time 3D ember & candlelight beams */}
        <div className="relative overflow-hidden px-4 sm:px-6 pt-2 pb-1.5 border-b border-[var(--border)] bg-gradient-to-br from-[var(--accent-soft)] via-[var(--bg-panel)] to-[var(--bg-elevated)] shrink-0">
          {/* Subtle real-time 3D floating ember/dust field & brass armillary silhouette */}
          <Stage3DViewport
            mode="hall"
            styleId="astrolabe"
            reducedMotion={hallReducedMotion}
            interactive={hallParallax}
            className="absolute inset-0 w-full h-full opacity-85"
          />

          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-8 opacity-45 epic-aurora-drift"
            style={{
              background:
                'radial-gradient(ellipse 58% 64% at 14% 18%, color-mix(in srgb, var(--accent) 30%, transparent), transparent 72%), radial-gradient(ellipse 52% 58% at 86% 78%, rgba(245, 158, 11, 0.2), transparent 70%)'
            }}
          />

          {/* Top gilded filigree accent */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-0 inset-x-10 h-px bg-gradient-to-r from-transparent via-[var(--accent)]/60 to-transparent"
          />

          <button
            type="button"
            onClick={handleClose}
            aria-label="关闭启程大厅"
            className="absolute right-3.5 top-3 z-20 p-1.5 rounded-lg hover:bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="relative z-10 flex items-center gap-3 sm:gap-3.5 pr-8">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl overflow-hidden border border-[var(--accent)]/65 bg-[#1b1108] shadow-[0_0_20px_rgba(234,179,84,0.28)] shrink-0">
              <img
                src={APP_ICON_URL}
                alt="跑团编年史图标"
                className="w-full h-full object-cover block"
                draggable={false}
              />
            </div>
            <div className="space-y-0.5 min-w-0">
              <div className="inline-flex items-center gap-1.5 text-[10.5px] font-semibold tracking-wider text-[var(--accent)]">
                <Sparkles className="w-3 h-3" />
                <span>跑团编年史 · 3D 启程剧场大厅</span>
              </div>
              <h1 className="font-chronicle text-sm sm:text-xl font-bold text-[var(--text-main)] tracking-wide leading-tight">
                欢迎入座，今晚想开启哪一段故事？
              </h1>
              <p className="hidden sm:block text-[11.5px] text-[var(--text-muted)] leading-snug">
                {isGuest ? '由房主选择剧本。已有邀请码，可以直接加入房间。' : '选一张海报开团。朋友已经建好房间？用下方的邀请码入口加入。'}
              </p>
            </div>
          </div>

          {!isGuest && tutorial && (
            <div className="relative z-10 mt-1.5 flex items-center gap-2 rounded-xl border border-[var(--accent)]/30 bg-[var(--bg-panel)]/85 py-1 pl-2.5 pr-1">
              <Compass className="hidden sm:block w-4 h-4 shrink-0 text-[var(--accent)]" />
              <div className="min-w-0 flex-1 text-xs">
                <span className="hidden sm:inline font-semibold text-[var(--accent)]">今晚推荐体验路径 · </span>
                <span className="font-medium text-[var(--text-main)]">钟表铺探案</span>
                <span className="block sm:inline sm:ml-2 text-[11px] text-[var(--text-muted)]">
                  {usingBuiltin ? '离线可玩，无需密钥' : '跟着提示掷出第一颗骰子'}
                </span>
              </div>
              <button
                type="button"
                disabled={Boolean(busyId)}
                aria-busy={busyId === tutorial.id}
                onClick={() => void handleStartPoster(tutorial)}
                className="inline-flex min-h-11 sm:min-h-9 shrink-0 items-center gap-1 rounded-lg bg-[var(--accent)] px-3 text-xs font-bold text-[var(--accent-fg)] hover:brightness-110 disabled:opacity-60 cursor-pointer"
              >
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                {busyId === tutorial.id ? '正在开场…' : '开始 2 分钟教学'}
              </button>
            </div>
          )}

          {/* Beginner vs Veteran Instant Experience Toggle */}
          <div className="relative z-10 mt-1.5 grid grid-cols-2 gap-2 text-xs">
            <button
              type="button"
              onClick={() => setExperienceMode(true)}
              aria-pressed={beginnerMode}
              className={`text-left rounded-xl border px-2.5 sm:px-3 py-1.5 flex items-start gap-2 cursor-pointer transition-all ${
                beginnerMode
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] shadow-sm'
                  : 'border-[var(--border)] bg-[var(--bg-elevated)]/75 hover:border-[var(--border-strong)]'
              }`}
            >
              <GraduationCap className={`w-4 h-4 mt-0.5 shrink-0 ${beginnerMode ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'}`} />
              <div className="min-w-0">
                <div className="font-semibold text-[var(--text-main)] flex items-center gap-1.5 leading-snug">
                  <span>我是跑团新手<span className="hidden sm:inline"> · 沉浸剧场模式</span></span>
                  {beginnerMode && (
                    <span className="hidden sm:inline px-1.5 py-0.2 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-[10px] font-bold">
                      已选
                    </span>
                  )}
                </div>
                <div className="hidden sm:block text-[10.5px] text-[var(--text-muted)] leading-tight">
                  看胜率，点选行动，旅伴随行提示。
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setExperienceMode(false)}
              aria-pressed={!beginnerMode}
              className={`text-left rounded-xl border px-2.5 sm:px-3 py-1.5 flex items-start gap-2 cursor-pointer transition-all ${
                !beginnerMode
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] shadow-sm'
                  : 'border-[var(--border)] bg-[var(--bg-elevated)]/75 hover:border-[var(--border-strong)]'
              }`}
            >
              <Swords className={`w-4 h-4 mt-0.5 shrink-0 ${!beginnerMode ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'}`} />
              <div className="min-w-0">
                <div className="font-semibold text-[var(--text-main)] flex items-center gap-1.5 leading-snug">
                  <span>我是老手 / KP<span className="hidden sm:inline"> · 完整桌面</span></span>
                  {!beginnerMode && (
                    <span className="hidden sm:inline px-1.5 py-0.2 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-[10px] font-bold">
                      已选
                    </span>
                  )}
                </div>
                <div className="hidden sm:block text-[10.5px] text-[var(--text-muted)] leading-tight">
                  完整属性、先攻与 KP 幕后工具。
                </div>
              </div>
            </button>
          </div>
        </div>

        {/* Illustrated 3D Story Posters Grid */}
        <div className="flex-1 overflow-y-auto px-3 sm:px-6 py-2 space-y-1.5">
          {error && (
            <div className="rounded-xl border border-[var(--danger)]/50 bg-[var(--danger)]/10 px-3.5 py-2 text-xs text-[var(--danger)]">
              {error}
            </div>
          )}

          {!isGuest && (
            <div className="relative">
            <button
              type="button"
              disabled={Boolean(busyId)}
              onClick={async () => {
                if (busyId) return;
                setBusyId('mod_orpheus_zero_second');
                setError(null);
                markOnboardingSeen();
                try {
                  await launchModule('mod_orpheus_zero_second', {
                    mode: 'ai_gm',
                    playStyle: beginnerMode ? 'story' : 'classic',
                    directorEnabled: true,
                    deductionDifficulty: 'story_immersion'
                  });
                  onClose();
                } catch (err) {
                  setError(err instanceof Error ? err.message : '开团失败，请稍后重试');
                } finally {
                  setBusyId(null);
                }
              }}
              className="group relative overflow-hidden w-full text-left rounded-2xl border border-sky-400/50 bg-gradient-to-r from-sky-500/14 via-[var(--bg-elevated)] to-[var(--bg-elevated)] hover:border-sky-300 hover:shadow-[0_10px_28px_-10px_rgba(56,189,248,0.4)] px-3 py-1.5 pr-32 sm:pr-36 flex items-center gap-3 cursor-pointer transition-all disabled:opacity-60"
            >
              <div className="hidden sm:block relative w-24 h-12 rounded-xl overflow-hidden border border-sky-400/40 shrink-0 bg-slate-950 shadow-inner">
                {(() => {
                  const orpheusPoster = resolvePosterArtwork('orpheus');
                  return orpheusPoster ? (
                    <img
                      src={orpheusPoster.webp ?? orpheusPoster.src}
                      alt={orpheusPoster.alt}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      loading="eager"
                      decoding="async"
                      onError={(e) => {
                        const img = e.currentTarget;
                        if (img.dataset.fallbackApplied === '1') return;
                        img.dataset.fallbackApplied = '1';
                        img.src = orpheusPoster.src;
                      }}
                    />
                  ) : (
                    <ArtworkBackdrop
                      asset={null}
                      fallbackTheme="orpheus"
                      alt="《零秒乘客：俄耳甫斯号》"
                    />
                  );
                })()}
                <span className="absolute bottom-0.5 right-1 px-1 py-0.2 rounded bg-black/75 text-sky-200 text-[9px] font-mono">
                  CoC 7e
                </span>
              </div>
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="px-1.5 py-0.2 rounded-full bg-sky-400 text-slate-950 text-[10px] font-bold">
                    ✦ 旗舰长篇 · 🕰️ 密室深海
                  </span>
                  <span className="px-1.5 py-0.2 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--accent)]/35 text-[10px] font-medium">
                    首开推荐：剧情沉浸档
                  </span>
                  <span className="hidden sm:inline text-[10px] text-amber-300/90 font-mono" aria-hidden="true">
                    ★★★★★
                  </span>
                  <span className="hidden md:inline text-[10px] text-[var(--text-muted)]">
                    深海闰秒悬疑 · 3–5 小时
                  </span>
                </div>
                <div className="font-chronicle text-sm sm:text-base font-bold text-[var(--text-main)] truncate">
                  《零秒乘客：俄耳甫斯号》
                </div>
                <p className="hidden sm:block text-[10.5px] text-[var(--text-muted)] truncate">
                  1999年闰秒 23:59:60 锁死邮轮：同桌不同轮、不可靠 AI、静默改史与物理盲区反杀（1–4 人均完整可玩）。
                </p>
              </div>
              <span className="absolute right-3 top-1/2 -translate-y-1/2 inline-flex items-center gap-1 font-semibold rounded-xl px-2.5 py-1.5 bg-sky-400 text-slate-950 text-xs shrink-0 motion-safe:group-hover:translate-x-0.5 transition-transform shadow-sm">
                <Play className="w-3 h-3 fill-current" />
                <span>{busyId === 'mod_orpheus_zero_second' ? '部署中...' : '启航旗舰本'}</span>
              </span>
            </button>
            <button
              type="button"
              data-radar-trigger="mod_orpheus_zero_second"
              onClick={() => setDossierId('mod_orpheus_zero_second')}
              aria-label="打开旗舰本六维难度雷达"
              title="查看分类与六维难度雷达"
              className="hidden sm:inline-flex items-center gap-1 absolute right-[104px] top-1/2 -translate-y-1/2 z-20 rounded-lg border border-sky-400/50 bg-[var(--bg-panel)]/90 px-2 py-1 text-[10.5px] font-semibold text-sky-300 hover:border-sky-300 hover:bg-[var(--bg-panel)] cursor-pointer shadow-xs"
            >
              <Radar className="w-3 h-3" />
              <span>雷达</span>
            </button>
            </div>
          )}

          {/* 4 Curated Featured Story Poster Cards with real 3D Tilt & Specular Light Glint */}
          <div className="grid grid-cols-2 gap-2">
            {FEATURED_POSTERS.map((poster) => {
              const isLoading = busyId === poster.id;
              const targetModId = poster.kind === 'tutorial' ? 'mod_tutorial_watch' : (poster.moduleId ?? '');
              const tax = targetModId ? resolveScenarioTaxonomy(targetModId, beginnerMode ? 'story' : 'classic') : null;
              return (
                <div key={poster.id} className="relative h-full">
                <button
                  type="button"
                  disabled={Boolean(busyId) || isGuest}
                  onMouseMove={handlePosterTiltMove}
                  onMouseLeave={handlePosterTiltLeave}
                  onClick={() => void handleStartPoster(poster)}
                  style={{ willChange: hallParallax ? 'transform' : undefined }}
                  className="choice-card-lift group relative w-full h-full text-left rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] hover:shadow-[0_14px_30px_-10px_rgba(234,179,84,0.34)] overflow-hidden flex flex-col cursor-pointer transition-[transform,border-color,box-shadow] duration-200 ease-out disabled:opacity-60"
                >
                  {/* Dynamic golden specular sheen overlay (desktop hover) */}
                  <div
                    data-poster-glint
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 z-20 opacity-0 transition-opacity duration-200"
                  />

                  {/* Top genre mood ribbon */}
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute top-0 inset-x-0 z-10 h-[2px] bg-gradient-to-r ${poster.moodRibbon}`}
                  />

                  {/* Illustrated Poster Cover */}
                  <div className="relative h-[68px] sm:h-[64px] w-full overflow-hidden">
                    <div data-poster-parallax className="w-full h-full transition-transform duration-300 ease-out">
                      <ArtworkBackdrop
                        asset={resolvePosterArtwork(poster.theme)}
                        fallbackTheme={poster.theme}
                        alt={poster.title}
                        priority
                        className="transition-transform duration-500 group-hover:scale-105"
                      />
                    </div>
                    <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/32 to-transparent p-2 sm:p-2.5 flex flex-col justify-between">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className={`px-2 py-0.2 rounded-full text-[9.5px] sm:text-[10px] font-bold shadow-sm ${poster.badgeTone}`}>
                          {poster.badge}
                        </span>
                        <span className="hidden sm:inline-flex items-center gap-1 text-[9.5px] text-amber-200/95 bg-black/55 border border-amber-300/20 px-1.5 py-0.2 rounded-full backdrop-blur-xs">
                          <span className="font-mono tracking-tighter text-amber-300">{poster.stars}</span>
                          <span className="text-slate-200/90">{poster.meta}</span>
                        </span>
                      </div>
                      <div className="flex items-end justify-between gap-1 pr-14 sm:pr-20">
                        <div className="min-w-0">
                          <div className="font-chronicle text-xs sm:text-[15px] font-bold text-white leading-tight drop-shadow truncate">
                            {poster.title}
                          </div>
                          <div className="hidden sm:block text-[10.5px] text-amber-200/90 leading-tight">{poster.subtitle}</div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Poster Pitch + Play CTA */}
                  <div className="px-2 py-1 sm:px-3 sm:py-1.5 flex-1 flex flex-col justify-between gap-1">
                    <p className="hidden sm:block text-[11px] text-[var(--text-muted)] leading-snug line-clamp-2">{poster.pitch}</p>
                    <div className="flex items-center justify-center sm:justify-between text-xs sm:pt-1 border-t border-[var(--border)]/60">
                      <span className="hidden sm:inline text-[10.5px] text-[var(--text-muted)] truncate">
                        {tax ? `${tax.category.badge} ${tax.category.shortLabel} · 挑战 ${tax.compositeChallenge.toFixed(1)}/5` : poster.difficultyLabel}
                      </span>
                      <span className="inline-flex items-center gap-1 font-semibold rounded-lg px-2.5 py-1 bg-[var(--accent)] text-[var(--accent-fg)] motion-safe:group-hover:translate-x-0.5 transition-transform shadow-xs shrink-0">
                        <Play className="w-3 h-3 fill-current" />
                        <span>{isLoading ? '正在布置剧场...' : '3 秒开团'}</span>
                      </span>
                    </div>
                  </div>
                </button>
                {targetModId && !isGuest && (
                  <button
                    type="button"
                    data-radar-trigger={targetModId}
                    onClick={() => setDossierId(targetModId)}
                    aria-label="打开六维难度雷达"
                    title="查看分类与六维难度雷达"
                    className="absolute top-[41px] sm:top-[38px] right-2 z-30 inline-flex items-center gap-0.5 rounded-md border border-amber-300/40 bg-black/72 px-1.5 py-0.5 text-[9.5px] font-semibold text-amber-200 hover:border-amber-300 hover:bg-black/90 backdrop-blur-xs cursor-pointer"
                  >
                    <Radar className="w-2.5 h-2.5" />
                    <span className="hidden sm:inline">{tax?.category.shortLabel ?? poster.difficultyLabel}</span>
                    <span className="sm:hidden">雷达</span>
                  </button>
                )}
                </div>
              );
            })}
          </div>

          {!isGuest && (
            <div className="rounded-xl border border-[var(--border)]/80 bg-[var(--bg-elevated)]/65 px-2.5 py-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="text-[var(--text-muted)] font-medium mr-1 shrink-0">更多官方剧本一键直达：</span>
              {MORE_QUICK_WORLDS.map((w) => {
                const tax = resolveScenarioTaxonomy(w.moduleId, beginnerMode ? 'story' : 'classic');
                const richTooltip = `${tax.category.badge} ${tax.category.label} · ${'★'.repeat(tax.effectiveStarRating)} · ${tax.topAxes.map((t) => `${t.axis.shortLabel}${t.score.toFixed(1)}`).join('/')} · ${w.tag}`;
                return (
                <button
                  key={w.moduleId}
                  title={richTooltip}
                  type="button"
                  disabled={Boolean(busyId)}
                  onClick={() =>
                    void handleStartPoster({
                      id: w.moduleId,
                      kind: 'module',
                      moduleId: w.moduleId,
                      theme: 'sky_ark',
                      badge: '',
                      badgeTone: '',
                      moodRibbon: '',
                      stars: '',
                      difficultyLabel: '',
                      title: w.title,
                      subtitle: '',
                      meta: '',
                      pitch: ''
                    })
                  }
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border cursor-pointer transition-colors disabled:opacity-50 ${
                    w.highlight
                      ? 'border-[var(--accent)]/60 bg-[var(--accent-soft)] text-[var(--accent)] font-semibold hover:bg-[var(--accent)] hover:text-[var(--accent-fg)]'
                      : 'border-[var(--border)] bg-[var(--bg-panel)] text-[var(--text-main)] hover:border-[var(--accent)] hover:text-[var(--accent)]'
                  }`}
                >
                  <span>{w.highlight ? `✦ ${w.title}` : w.title}</span>
                  <span className="sr-only">{w.tag}</span>
                </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Warm Quick-Action Footer */}
        <div className="px-4 sm:px-6 py-2 border-t border-[var(--border)] bg-[var(--bg-elevated)]/70 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => {
                markOnboardingSeen();
                onClose();
                onOpenJoin();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--accent)]/50 bg-[var(--accent-soft)] text-[var(--accent)] font-semibold hover:brightness-110 cursor-pointer"
            >
              <Users className="w-3.5 h-3.5" />
              <span>我有邀请码，加入同学房间</span>
            </button>
            {!isGuest && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    markOnboardingSeen();
                    onClose();
                    onOpenModules();
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg-panel)] hover:border-[var(--accent)] text-[var(--text-main)] cursor-pointer"
                >
                  <BookOpenCheck className="w-3.5 h-3.5 text-[var(--accent)]" />
                  <span>全部 11 套官方剧本 / 导入模组</span>
                </button>
                {onOpenGallery && (
                  <button
                    type="button"
                    onClick={() => {
                      markOnboardingSeen();
                      onClose();
                      onOpenGallery();
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg-panel)] hover:border-[var(--accent)] text-[var(--text-main)] cursor-pointer"
                  >
                    <ImageIcon className="w-3.5 h-3.5 text-[var(--accent)]" />
                    <span>插画图鉴 (134)</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    markOnboardingSeen();
                    onClose();
                    onOpenSettings();
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg-panel)] hover:border-[var(--accent)] text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
                  title="接入 DeepSeek / 硅基流动 / 本地 Ollama 让剧情更加天马行空"
                >
                  <Cpu className="w-3.5 h-3.5 text-[var(--accent)]" />
                  <span>{usingBuiltin ? '接入真实 AI (30 秒)' : 'AI 模型设置'}</span>
                </button>
              </>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                markOnboardingSeen();
                onClose();
                onOpenManual();
              }}
              className="text-[11px] text-[var(--text-muted)] hover:text-[var(--text-main)] underline cursor-pointer"
            >
              联机与规则手册
            </button>
            <button
              type="button"
              onClick={handleClose}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg-panel)] hover:border-[var(--accent)] font-medium cursor-pointer"
            >
              <span>进入当前桌面</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {dossierId && (
        <ScenarioDossierModal
          open
          scenario={{ id: dossierId }}
          initialTier={beginnerMode ? 'story' : 'classic'}
          launchBusy={Boolean(busyId)}
          onClose={() => setDossierId(null)}
          onLaunch={(tier) => handleLaunchFromDossier(dossierId, tier)}
        />
      )}
    </div>
  );
}
