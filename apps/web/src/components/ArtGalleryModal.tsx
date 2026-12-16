import { Plate } from './Plate';
import { plates } from '../art/catalog';
import { BATTLEMAP_PRESETS } from '../utils/battlemapPresets';
import { useDialogFocus } from '../utils/useDialogFocus';
import { ArtworkImage } from './ArtworkImage';
import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Image as ImageIcon, Play, Sparkles, X } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import {
  PORTRAIT_ARTWORK_MANIFEST,
  POSTER_ARTWORK_MANIFEST,
  SCENE_ARTWORK_MANIFEST
} from '../utils/artworkManifest';
import { markOnboardingSeen } from '../utils/onboardingState';
import type { SceneArtTheme } from './SceneIllustration';

const labels = { all: '全部典藏', poster: '剧本海报', scene: '主场景原画', portrait: '角色立绘',
  battlemap: '战术战图', bestiary: '怪物志', gear: '道具图鉴', handouts: '物证样本', npcs: '人物志' };
type GalleryTab = keyof typeof labels;

interface ArtGalleryEntry {
  id: string;
  category: Exclude<GalleryTab, 'all'>;
  engraved?: boolean;
  title: string;
  subtitle: string;
  webp: string;
  src: string;
  alt: string;
  moduleId?: string;
  aspect: 'wide' | 'square';
}

const THEME_META: Record<SceneArtTheme, { title: string; subtitle: string; moduleId?: string }> = {
  tutorial: { title: '《失窃的星铜怀表》', subtitle: '2 分钟互动实训 · CoC 7e', moduleId: 'mod_tutorial_watch' },
  campus: { title: '《子夜四〇四》', subtitle: '旧实验楼校园微恐 · CoC 7e', moduleId: 'mod_midnight_dorm_404' },
  celadon_town: { title: '《青瓷雨夜》', subtitle: '1933 江南古镇民俗悬疑 · CoC 7e', moduleId: 'mod_celadon_pawnshop' },
  sky_ark: { title: '《云海方舟》', subtitle: '蒸汽魔导飞艇与浮空遗迹 · D&D 5e', moduleId: 'mod_sky_ark' },
  acorn_bell: { title: '《微光鼠堡：失落的橡果钟》', subtitle: '微缩童话奇幻冒险 · D&D 5e', moduleId: 'mod_acorn_bell' },
  lighthouse: { title: '《雾灯守望塔》', subtitle: '1928 灰岬孤岛灯塔 · CoC 7e', moduleId: 'mod_fog_lighthouse' },
  train: { title: '《雾港末班车》', subtitle: '暴风雪蒸汽特快悬疑 · CoC 7e', moduleId: 'mod_mist_harbor_express' },
  dnd_academy: { title: '《星坠学院》', subtitle: '秘法钟楼奇幻学院 · D&D 5e', moduleId: 'mod_starfall_academy' },
  manor: { title: '《布莱克伍德庄园》', subtitle: '维多利亚暴雨古宅 · CoC 7e', moduleId: 'mod_blackwood_manor' },
  dnd_ruins: { title: '《灰岩哨站》', subtitle: '哥布林太阳石遗迹 · D&D 5e', moduleId: 'mod_greystone_ruins' },
  orpheus: { title: '《零秒乘客：俄耳甫斯号》', subtitle: '南太平洋闰秒科考邮轮 · CoC 7e', moduleId: 'mod_orpheus_zero_second' }
};

function listArtGalleryEntries(): ArtGalleryEntry[] {
  const entries: ArtGalleryEntry[] = [];
  const themeOrder: SceneArtTheme[] = [
    'orpheus',
    'celadon_town',
    'sky_ark',
    'acorn_bell',
    'lighthouse',
    'campus',
    'tutorial',
    'train',
    'dnd_academy',
    'manor',
    'dnd_ruins'
  ];
  for (const theme of themeOrder) {
    const meta = THEME_META[theme];
    const poster = POSTER_ARTWORK_MANIFEST[theme];
    if (poster) {
      entries.push({
        id: poster.id,
        category: 'poster',
        title: `${meta.title} · 封面海报`,
        subtitle: meta.subtitle,
        webp: poster.webp ?? poster.src,
        src: poster.src,
        alt: poster.alt,
        moduleId: meta.moduleId,
        aspect: 'wide'
      });
    }
  }
  for (const theme of themeOrder) {
    const meta = THEME_META[theme];
    const scene = SCENE_ARTWORK_MANIFEST[theme];
    if (scene) {
      entries.push({
        id: scene.id,
        category: 'scene',
        title: `${meta.title} · 主场景原画`,
        subtitle: meta.subtitle,
        webp: scene.webp ?? scene.src,
        src: scene.src,
        alt: scene.alt,
        moduleId: meta.moduleId,
        aspect: 'wide'
      });
    }
  }
  for (const [name, portrait] of Object.entries(PORTRAIT_ARTWORK_MANIFEST)) {
    const parts = portrait.alt.split(' · ').map((s) => s.trim()).filter(Boolean);
    const rolePart = parts.length > 1 ? parts[parts.length - 1] : '';
    entries.push({
      id: portrait.id,
      category: 'portrait',
      title: name,
      subtitle: rolePart || '官方预设角色立绘',
      webp: portrait.webp,
      src: portrait.src,
      alt: portrait.alt,
      aspect: 'square'
    });
  }
  for (const p of plates) {
    if (p.family === 'community') continue;
    entries.push({ ...p, engraved: true, category: p.family === 'portraits' ? 'portrait' : p.family, alt: p.title, aspect: 'square' });
  }
  for (const map of BATTLEMAP_PRESETS) {
    const meta = THEME_META[map.themes[0]];
    entries.push({ id: map.id, title: map.title, category: 'battlemap', aspect: 'wide', webp: map.webp, src: map.src,
      moduleId: meta?.moduleId, alt: map.subtitle,
      subtitle: (meta?.title ?? '通用') + ' · ' + map.zones.length + ' 区域 · ' + map.hotspots.length + ' 探索点 · ' + map.lights.length + ' 光源' });
  }
  return entries;
}

export function ArtGalleryModal({
  open,
  isGuest,
  onClose
}: {
  open: boolean;
  isGuest: boolean;
  onClose: () => void;
}) {
  const { campaignState, beginnerMode, launchTutorial, launchModule } = useAppStore();
  const [tab, setTab] = useState<GalleryTab>('all');
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [launchingId, setLaunchingId] = useState<string | null>(null);

  const galleryRef = useDialogFocus(open);
  const lightboxRef = useDialogFocus(open && lightboxIdx !== null);
  const allEntries = useMemo(() => listArtGalleryEntries(), []);
  const filtered = useMemo(
    () => (tab === 'all' ? allEntries : allEntries.filter((e) => e.category === tab)),
    [allEntries, tab]
  );

  const activeEntry: ArtGalleryEntry | null =
    lightboxIdx !== null && lightboxIdx >= 0 && lightboxIdx < filtered.length ? filtered[lightboxIdx] : null;

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.isComposing) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (lightboxIdx !== null) {
          setLightboxIdx(null);
        } else {
          onClose();
        }
      } else if (lightboxIdx !== null && e.key === 'ArrowRight') {
        setLightboxIdx((prev) => (prev === null ? null : (prev + 1) % filtered.length));
      } else if (lightboxIdx !== null && e.key === 'ArrowLeft') {
        setLightboxIdx((prev) => (prev === null ? null : (prev - 1 + filtered.length) % filtered.length));
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [open, lightboxIdx, filtered.length, onClose]);

  useEffect(() => {
    setLightboxIdx(null);
  }, [tab, open]);

  if (!open) return null;

  const handleLaunchFromGallery = async (entry: ArtGalleryEntry) => {
    if (!entry.moduleId || launchingId || isGuest) return;
    setLaunchingId(entry.id);
    markOnboardingSeen();
    try {
      if (entry.moduleId === 'mod_tutorial_watch') {
        await launchTutorial();
      } else {
        await launchModule(entry.moduleId, {
          mode: 'ai_gm',
          playStyle: beginnerMode ? 'story' : 'classic'
        });
      }
      setLightboxIdx(null);
      onClose();
    } finally {
      setLaunchingId(null);
    }
  };

  const tabs = (Object.keys(labels) as GalleryTab[]).map(id => ({
    id, label: labels[id] + ' (' + allEntries.filter(e => id === 'all' || e.category === id).length + ')'
  }));
  async function deploy(id: string) {
    const map = BATTLEMAP_PRESETS.find(p => p.id === id);
    const store = useAppStore.getState();
    if (!map || isGuest || !store.campaignState || store.mapBusy) return;
    if (store.campaignState.projectedState.tacticalMap && !window.confirm('替换当前战图并重置棋子和迷雾？')) return;
    const { width, height, grid, walls, lights } = map;
    if (await store.mapCommand('SET_TACTICAL_MAP', { presetId: id, assetId: null, width, height, grid, walls, lights,
      reset: true, usePresetDoors: true, dynamicVision: true })) {
      onClose();
      window.dispatchEvent(new Event('chronicle:show-board'));
    }
  }

  return (
    <div
      className="desk-overlay fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-5"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        ref={galleryRef}
        aria-label="插画与立绘图鉴"
        onClick={(e) => e.stopPropagation()}
        className="chronicle-beat-in w-full max-w-5xl max-h-[92dvh] rounded-3xl border border-[var(--border-strong)] bg-[var(--bg-panel)] shadow-2xl overflow-hidden flex flex-col"
      >
        <div className="px-5 py-3.5 border-b border-[var(--border)] bg-gradient-to-r from-[var(--accent-soft)] via-[var(--bg-panel)] to-[var(--bg-elevated)] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[var(--accent)]/15 border border-[var(--accent)]/40 text-[var(--accent)] flex items-center justify-center shrink-0">
              <ImageIcon className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="font-chronicle text-base sm:text-lg font-bold text-[var(--text-main)] flex items-center gap-1.5">
                <span>复古铜版水彩 · 插画与立绘图鉴</span>
                <span className="px-2 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[10px] font-mono">
                  {allEntries.length} 幅典藏
                </span>
              </h2>
              <p className="text-[11px] text-[var(--text-muted)] truncate">
                官方原画与铜版插画 · 点击放大，方向键翻页
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭插画图鉴"
            className="p-1.5 rounded-lg hover:bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Filter Tabs */}
        <div className="px-5 py-2.5 border-b border-[var(--border)] bg-[var(--bg-elevated)]/40 flex overflow-x-auto items-center gap-1.5 shrink-0">
          {tabs.map((t) => (
            <button
              key={t.id}
              onKeyDown={event => {
                if (!['ArrowLeft','ArrowRight'].includes(event.key)) return;
                event.preventDefault();
                const index = (tabs.indexOf(t) + (event.key === 'ArrowLeft' ? -1 : 1) + tabs.length) % tabs.length;
                setTab(tabs[index].id);
                (event.currentTarget.parentElement?.children[index] as HTMLElement)?.focus();
              }}
              type="button"
              onClick={() => setTab(t.id)}
              aria-pressed={tab === t.id}
              className={`shrink-0 whitespace-nowrap px-3 py-1.5 rounded-full text-xs font-medium cursor-pointer transition-all ${
                tab === t.id
                  ? 'bg-[var(--accent)] text-[var(--accent-fg)] shadow-xs'
                  : 'border border-[var(--border)] bg-[var(--bg-panel)] text-[var(--text-muted)] hover:text-[var(--text-main)] hover:border-[var(--accent)]/50'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Masonry-style Responsive Grid */}
        <div key={tab} className="flex-1 overflow-y-auto p-4 sm:p-5">
          <div
            className={`grid gap-3.5 ${
              tab === 'portrait'
                ? 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5'
                : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
            }`}
          >
            {filtered.map((entry, idx) => (
              <div
                key={entry.id}
                className="group rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)]/80 hover:border-[var(--accent)] overflow-hidden flex flex-col transition-all shadow-xs hover:shadow-md"
              >
                <button
                  type="button"
                  aria-label={'赏析 · ' + entry.title}
                  onClick={() => setLightboxIdx(idx)}
                  className={`relative w-full overflow-hidden bg-[var(--bg-app)] cursor-zoom-in block ${
                    entry.aspect === 'square' ? 'aspect-square' : 'aspect-video'
                  }`}
                >
                  {entry.engraved ? <Plate standee={entry.category === 'bestiary'} name={entry.id} className="w-full h-full object-cover"/> : <ArtworkImage
                    webp={entry.webp}
                    src={entry.src}
                    alt={entry.alt}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                  />}
                  <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-black/60 text-amber-100 text-[10px] backdrop-blur-xs">
                    {labels[entry.category]}
                  </span>
                </button>
                <div className="p-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[var(--text-main)] truncate">{entry.title}</div>
                    <div className="text-[10px] text-[var(--text-muted)] truncate mt-0.5">{entry.subtitle}</div>
                  </div>
                  {entry.moduleId && !isGuest && (
                    <button
                      type="button"
                      disabled={Boolean(launchingId)}
                      onClick={() => void handleLaunchFromGallery(entry)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[var(--accent-soft)] text-[var(--accent)] hover:bg-[var(--accent)] hover:text-[var(--accent-fg)] text-[10px] font-semibold shrink-0 cursor-pointer transition-colors"
                      title={`直接开启${entry.title}`}
                    >
                      <Play className="w-2.5 h-2.5 fill-current" />
                      <span>{launchingId === entry.id ? '开团中' : '开团'}</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* High-Res Interactive Lightbox */}
      {activeEntry && (
        <div
          role="dialog"
          aria-modal="true"
          ref={lightboxRef}
          aria-label={`赏画：${activeEntry.title}`}
          onClick={(e) => {
            e.stopPropagation();
            setLightboxIdx(null);
          }}
          className="fixed inset-0 z-[60] bg-black/92 backdrop-blur-md flex flex-col items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-4xl w-full flex flex-col items-center gap-3"
          >
            <div className="w-full flex items-center justify-between gap-2 text-slate-200 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span className="font-chronicle font-bold text-sm truncate">{activeEntry.title}</span>
                <span className="text-slate-400 font-mono shrink-0">
                  {(lightboxIdx ?? 0) + 1} / {filtered.length}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {activeEntry.category === 'battlemap' && campaignState && !isGuest ?
                  <button className="text-amber-200 cursor-pointer" onClick={() => void deploy(activeEntry.id)}>⚡ 部署到当前战桌</button> :
                  activeEntry.moduleId && !isGuest && (
                  <button
                    type="button"
                    disabled={Boolean(launchingId)}
                    onClick={() => void handleLaunchFromGallery(activeEntry)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-400 text-slate-950 font-bold text-[11px] cursor-pointer hover:brightness-105"
                  >
                    <Play className="w-3 h-3 fill-current" />
                    <span>{launchingId === activeEntry.id ? '布置剧场中...' : '开启此剧本'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setLightboxIdx(null)}
                  aria-label="关闭大图赏析"
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="relative w-full flex items-center justify-center">
              <button
                type="button"
                aria-label="上一幅插画"
                onClick={() => setLightboxIdx((prev) => (prev === null ? 0 : (prev - 1 + filtered.length) % filtered.length))}
                className="absolute left-2 z-10 p-2 rounded-full bg-black/60 hover:bg-black/85 text-white border border-white/15 cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              {activeEntry.engraved ? <Plate standee={activeEntry.category === 'bestiary'} name={activeEntry.id} className="max-w-full max-h-[65dvh] rounded-xl object-contain"/> : <ArtworkImage
                webp={activeEntry.webp}
                src={activeEntry.src}
                alt={activeEntry.alt}
                className={`rounded-2xl border border-white/15 shadow-2xl object-contain ${
                  activeEntry.aspect === 'square' ? 'max-h-[70dvh] w-auto' : 'max-h-[72dvh] w-full'
                }`}
              />}
              <button
                type="button"
                aria-label="下一幅插画"
                onClick={() => setLightboxIdx((prev) => (prev === null ? 0 : (prev + 1) % filtered.length))}
                className="absolute right-2 z-10 p-2 rounded-full bg-black/60 hover:bg-black/85 text-white border border-white/15 cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>

            <div className="text-center space-y-0.5 max-w-2xl">
              <div className="text-xs text-amber-100/90 leading-relaxed">{activeEntry.alt}</div>
              <div className="text-[11px] text-slate-400">
                {activeEntry.subtitle} · 方向键 ← / → 切换 · 按退出键或点击背景关闭
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
