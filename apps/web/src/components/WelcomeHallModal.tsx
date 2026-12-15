import { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpenCheck,
  Cpu,
  GraduationCap,
  Image as ImageIcon,
  Play,
  Sparkles,
  Swords,
  Users,
  X
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { APP_ICON_URL, resolvePosterArtwork } from '../utils/artworkManifest';
import { getEpicBgSettings, getViewportMotionCapabilities, subscribeEpicBgSettings } from '../utils/epicBgPrefs';
import { ArtworkBackdrop } from './ArtworkBackdrop';
import { markOnboardingSeen } from '../utils/onboardingState';
import { type SceneArtTheme } from './SceneIllustration';

interface StoryPoster {
  id: string;
  kind: 'tutorial' | 'module';
  moduleId?: string;
  theme: SceneArtTheme;
  badge: string;
  badgeTone: string;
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
    title: '《失窃的星铜怀表》',
    subtitle: '互动探案初体验',
    meta: '单人教学 · 含实战对抗',
    pitch: '不用读说明书！跟着剧情点 4 下，亲手体验行动宣言、掷骰找线索、推门追踪与抓捕窃贼。'
  },
  {
    id: 'poster_dorm_404',
    kind: 'module',
    moduleId: 'mod_midnight_dorm_404',
    theme: 'campus',
    badge: '同学开黑首推',
    badgeTone: 'bg-rose-500/90 text-white',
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
  const [bgSettings, setBgSettings] = useState(() => getEpicBgSettings());
  useEffect(() => subscribeEpicBgSettings(setBgSettings), []);
  const hallParallax = getViewportMotionCapabilities(bgSettings.motionQuality).parallaxEnabled;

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

  const usingBuiltin = !settings || settings.provider === 'mock';

  return (
    <div
      className="desk-overlay fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
      onClick={handleClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="欢迎来到跑团编年史"
        onClick={(e) => e.stopPropagation()}
        className="chronicle-beat-in w-full max-w-4xl max-h-[95dvh] rounded-3xl border border-[var(--border-strong)] bg-[var(--bg-panel)] shadow-2xl overflow-hidden flex flex-col"
      >
        {/* Theatrical Hero Header */}
        <div className="relative overflow-hidden px-5 sm:px-6 pt-2 pb-1.5 border-b border-[var(--border)] bg-gradient-to-br from-[var(--accent-soft)] via-[var(--bg-panel)] to-[var(--bg-elevated)] shrink-0">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-8 opacity-45 epic-aurora-drift"
            style={{
              background:
                'radial-gradient(ellipse 55% 60% at 18% 20%, color-mix(in srgb, var(--accent) 24%, transparent), transparent 72%), radial-gradient(ellipse 48% 55% at 86% 78%, rgba(251, 191, 36, 0.14), transparent 70%)'
            }}
          />
          <button
            type="button"
            onClick={handleClose}
            aria-label="关闭启程大厅"
            className="absolute right-4 top-4 p-1.5 rounded-lg hover:bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="flex items-start gap-3 sm:gap-4 pr-8">
            <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl overflow-hidden border border-[var(--accent)]/45 bg-[#0f172a] shadow-md shrink-0 mt-0.5">
              <img
                src={APP_ICON_URL}
                alt="跑团编年史图标"
                className="w-full h-full object-cover block"
                draggable={false}
              />
            </div>
            <div className="space-y-1.5 min-w-0">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-[var(--accent)]">
                <Sparkles className="w-3.5 h-3.5" />
                <span>跑团编年史 · 启程大厅</span>
              </div>
              <h1 className="font-chronicle text-base sm:text-2xl font-bold text-[var(--text-main)] tracking-wide">
                欢迎入座，今晚想开启哪一段故事？
              </h1>
              <p className="hidden sm:block text-xs sm:text-[13px] text-[var(--text-muted)] leading-relaxed max-w-2xl">
                选一张海报，独自入戏或邀好友同桌。离线也能玩。
              </p>
            </div>
          </div>

          {/* Beginner vs Veteran Instant Experience Toggle */}
          <div className="mt-1.5 grid grid-cols-2 gap-2 text-xs">
            <button
              type="button"
              onClick={() => setExperienceMode(true)}
              aria-pressed={beginnerMode}
              className={`text-left rounded-xl border px-3 py-2 flex items-start gap-2.5 cursor-pointer transition-all ${
                beginnerMode
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] shadow-sm'
                  : 'border-[var(--border)] bg-[var(--bg-elevated)]/70 hover:border-[var(--border-strong)]'
              }`}
            >
              <GraduationCap className={`w-4 h-4 mt-0.5 shrink-0 ${beginnerMode ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'}`} />
              <div className="min-w-0">
                <div className="font-semibold text-[var(--text-main)] flex items-center gap-1.5">
                  <span>我是跑团新手<span className="hidden sm:inline"> · 沉浸剧场模式</span></span>
                  {beginnerMode && (
                    <span className="hidden sm:inline px-1.5 py-0.2 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-[10px] font-bold">
                      已选
                    </span>
                  )}
                </div>
                <div className="hidden sm:block text-[11px] text-[var(--text-muted)] mt-0.5">
                  看胜率，点选行动。
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setExperienceMode(false)}
              aria-pressed={!beginnerMode}
              className={`text-left rounded-xl border px-3 py-2 flex items-start gap-2.5 cursor-pointer transition-all ${
                !beginnerMode
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] shadow-sm'
                  : 'border-[var(--border)] bg-[var(--bg-elevated)]/70 hover:border-[var(--border-strong)]'
              }`}
            >
              <Swords className={`w-4 h-4 mt-0.5 shrink-0 ${!beginnerMode ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'}`} />
              <div className="min-w-0">
                <div className="font-semibold text-[var(--text-main)] flex items-center gap-1.5">
                  <span>我是老手 / KP<span className="hidden sm:inline"> · 完整桌面</span></span>
                  {!beginnerMode && (
                    <span className="hidden sm:inline px-1.5 py-0.2 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-[10px] font-bold">
                      已选
                    </span>
                  )}
                </div>
                <div className="hidden sm:block text-[11px] text-[var(--text-muted)] mt-0.5">
                  完整属性、先攻与 KP 工具。
                </div>
              </div>
            </button>
          </div>
        </div>

        {/* Illustrated Story Posters Grid */}
        <div className="flex-1 overflow-y-auto px-3 sm:px-6 py-2 space-y-1.5">
          {error && (
            <div className="rounded-xl border border-[var(--danger)]/50 bg-[var(--danger)]/10 px-3.5 py-2 text-xs text-[var(--danger)]">
              {error}
            </div>
          )}

          {!isGuest && (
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
              className="group w-full text-left rounded-2xl border border-sky-500/45 bg-gradient-to-r from-sky-500/12 via-[var(--bg-elevated)] to-[var(--bg-elevated)] hover:border-sky-400 px-3 py-2 flex items-center gap-3 cursor-pointer transition-colors disabled:opacity-60"
            >
              <div className="hidden sm:block relative w-20 sm:w-28 h-12 sm:h-14 rounded-xl overflow-hidden border border-sky-400/35 shrink-0 bg-slate-950">
                {(() => {
                  const orpheusPoster = resolvePosterArtwork('orpheus');
                  return orpheusPoster ? (
                    <img
                      src={orpheusPoster.webp ?? orpheusPoster.src}
                      alt={orpheusPoster.alt}
                      className="w-full h-full object-cover"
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
                <span className="absolute bottom-1 right-1 px-1.5 py-0.2 rounded bg-black/75 text-sky-200 text-[9px] font-mono">
                  CoC 7e
                </span>
              </div>
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="px-1.5 py-0.2 rounded-full bg-sky-400 text-slate-950 text-[10px] font-bold">
                    ✦ 旗舰长篇 · 高难元叙事
                  </span>
                  <span className="px-1.5 py-0.2 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--accent)]/35 text-[10px] font-medium">
                    首开推荐：剧情沉浸档
                  </span>
                  <span className="hidden sm:inline text-[10px] text-[var(--text-muted)]">
                    深海闰秒悬疑 · 3–5 小时 · 重推理烧脑
                  </span>
                </div>
                <div className="font-chronicle text-sm sm:text-base font-bold text-[var(--text-main)] truncate">
                  《零秒乘客：俄耳甫斯号》
                </div>
                <p className="hidden sm:block text-[11px] text-[var(--text-muted)] truncate">
                  1999年闰秒 23:59:60 锁死邮轮：同桌不同轮、不可靠 AI、静默改史与物理盲区反杀（1–4 人均完整可玩）。
                </p>
              </div>
              <span className="inline-flex items-center gap-1 font-semibold rounded-xl px-2.5 py-1.5 bg-sky-400 text-slate-950 text-xs shrink-0 motion-safe:group-hover:translate-x-0.5 transition-transform">
                <Play className="w-3 h-3 fill-current" />
                <span>{busyId === 'mod_orpheus_zero_second' ? '部署中...' : '启航旗舰本'}</span>
              </span>
            </button>
          )}

          <div className="grid grid-cols-2 gap-2">
            {FEATURED_POSTERS.map((poster) => {
              const isLoading = busyId === poster.id;
              return (
                <button
                  key={poster.id}
                  type="button"
                  disabled={Boolean(busyId) || isGuest}
                  onMouseMove={(e) => {
                    if (!hallParallax) return;
                    const layer = e.currentTarget.querySelector<HTMLElement>('[data-poster-parallax]');
                    if (!layer) return;
                    const rect = e.currentTarget.getBoundingClientRect();
                    const nx = Math.max(-6, Math.min(6, ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * -12));
                    const ny = Math.max(-4, Math.min(4, ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * -8));
                    layer.style.transform = `translate3d(${nx.toFixed(1)}px, ${ny.toFixed(1)}px, 0) scale(1.04)`;
                  }}
                  onMouseLeave={(e) => {
                    const layer = e.currentTarget.querySelector<HTMLElement>('[data-poster-parallax]');
                    if (layer) layer.style.transform = '';
                  }}
                  onClick={() => void handleStartPoster(poster)}
                  className="choice-card-lift group text-left rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] overflow-hidden flex flex-col cursor-pointer disabled:opacity-60"
                >
                  {/* Illustrated Poster Cover */}
                  <div className="relative h-[72px] sm:h-[65px] w-full overflow-hidden">
                    <div data-poster-parallax className="w-full h-full transition-transform duration-300 ease-out">
                      <ArtworkBackdrop
                        asset={resolvePosterArtwork(poster.theme)}
                        fallbackTheme={poster.theme}
                        alt={poster.title}
                        priority
                        className="transition-transform duration-500 group-hover:scale-105"
                      />
                    </div>
                    <div className="absolute inset-0 bg-gradient-to-t from-black/88 via-black/30 to-transparent p-2.5 flex flex-col justify-between">
                      <div className="flex items-center justify-between gap-2">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold shadow-sm ${poster.badgeTone}`}>
                          {poster.badge}
                        </span>
                        <span className="hidden sm:inline text-[10px] text-slate-200/90 bg-black/45 px-2 py-0.5 rounded-full backdrop-blur-xs">
                          {poster.meta}
                        </span>
                      </div>
                      <div>
                        <div className="font-chronicle text-xs sm:text-base font-bold text-white leading-tight drop-shadow">
                          {poster.title}
                        </div>
                        <div className="hidden sm:block text-[11px] text-amber-200/90">{poster.subtitle}</div>
                      </div>
                    </div>
                  </div>

                  {/* Poster Pitch + Play CTA */}
                  <div className="px-2 py-1 sm:px-3 flex-1 flex flex-col justify-between gap-1">
                    <p className="hidden sm:block text-[11.5px] text-[var(--text-muted)] leading-relaxed line-clamp-2">{poster.pitch}</p>
                    <div className="flex items-center justify-center sm:justify-between text-xs sm:pt-1 border-t border-[var(--border)]/60">
                      <span className="hidden sm:inline text-[11px] text-[var(--text-muted)]">
                        {poster.kind === 'tutorial' ? '最适合第一次接触跑团' : '开箱即玩 · 支持好友联机'}
                      </span>
                      <span className="inline-flex items-center gap-1 font-semibold rounded-lg px-2.5 py-1.5 bg-[var(--accent)] text-[var(--accent-fg)] motion-safe:group-hover:translate-x-0.5 transition-transform">
                        <Play className="w-3 h-3 fill-current" />
                        <span>{isLoading ? '正在布置剧场...' : '3 秒开团'}</span>
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {!isGuest && (
            <div className="rounded-xl border border-[var(--border)]/80 bg-[var(--bg-elevated)]/60 px-2 py-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="text-[var(--text-muted)] font-medium mr-1 shrink-0">更多官方剧本一键直达：</span>
              {MORE_QUICK_WORLDS.map((w) => (
                <button
                  key={w.moduleId}
                  title={w.tag}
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
              ))}
            </div>
          )}
        </div>

        {/* Warm Quick-Action Footer */}
        <div className="px-5 sm:px-7 py-2 border-t border-[var(--border)] bg-[var(--bg-elevated)]/65 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
          <div className="flex flex-wrap items-center gap-2">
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
    </div>
  );
}
