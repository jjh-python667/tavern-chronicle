import type { SceneArtTheme } from '../components/SceneIllustration';

export interface StaticArtworkAsset {
  id: string;
  /** Optional WebP primary source (preferred by <picture> when available). */
  webp?: string;
  /** Fallback static raster source (JPEG / PNG) relative to Vite BASE_URL. */
  src: string;
  width: number;
  height: number;
  alt: string;
  objectPosition?: string;
  fallbackTheme: SceneArtTheme;
  batch: 1 | 2;
}

function assetUrl(relativePath: string): string {
  const metaEnv = (import.meta as ImportMeta & { env?: { BASE_URL?: string } }).env;
  const base = (metaEnv?.BASE_URL || '/').replace(/\/+$/, '');
  const clean = relativePath.replace(/^\/+/, '');
  return `${base}/${clean}`;
}

export interface StaticPortraitAsset {
  id: string;
  webp: string;
  src: string;
  alt: string;
}

export const APP_ICON_URL = assetUrl('app-icon-192.png');

/**
 * Centralized static visual artwork manifest (Batch 1 + Batch 2 complete across all 6 official modules).
 * Entries not present here seamlessly fall back to procedural <SceneIllustration /> SVGs
 * without emitting broken image requests.
 */
export const POSTER_ARTWORK_MANIFEST: Partial<Record<SceneArtTheme, StaticArtworkAsset>> = {
  tutorial: {
    id: 'poster_tutorial',
    webp: assetUrl('assets/artwork/poster-tutorial-watch.webp'),
    src: assetUrl('assets/artwork/poster-tutorial-watch.jpg'),
    width: 1200,
    height: 675,
    alt: '老钟表匠工作台与碎裂展罩上的星铜粉末轨迹',
    objectPosition: 'center 42%',
    fallbackTheme: 'tutorial',
    batch: 1
  },
  campus: {
    id: 'poster_dorm_404',
    webp: assetUrl('assets/artwork/poster-midnight-404.webp'),
    src: assetUrl('assets/artwork/poster-midnight-404.jpg'),
    width: 1200,
    height: 675,
    alt: '暴雨停电夜里的旧理学实验楼与四楼暗红应急灯光',
    objectPosition: 'center 38%',
    fallbackTheme: 'campus',
    batch: 1
  },
  dnd_ruins: {
    id: 'poster_greystone',
    webp: assetUrl('assets/artwork/poster-greystone-ruins.webp'),
    src: assetUrl('assets/artwork/poster-greystone-ruins.jpg'),
    width: 1200,
    height: 675,
    alt: '暮色松林中的风化矮人太阳石拱门与石像鬼',
    objectPosition: 'center 45%',
    fallbackTheme: 'dnd_ruins',
    batch: 1
  },
  train: {
    id: 'poster_mist_train',
    webp: assetUrl('assets/artwork/poster-mist-train.webp'),
    src: assetUrl('assets/artwork/poster-mist-train.jpg'),
    width: 1200,
    height: 675,
    alt: '暴风雪海岸铁轨停靠的 1928 蒸汽特快与尾厢铜铃',
    objectPosition: 'center 48%',
    fallbackTheme: 'train',
    batch: 1
  },
  dnd_academy: {
    id: 'poster_starfall',
    webp: assetUrl('assets/artwork/scene-starfall-academy.webp'),
    src: assetUrl('assets/artwork/scene-starfall-academy.jpg'),
    width: 1200,
    height: 675,
    alt: '星坠学院深夜回廊与悬空黄铜星盘秘法钟楼',
    objectPosition: 'center 44%',
    fallbackTheme: 'dnd_academy',
    batch: 2
  },
  manor: {
    id: 'poster_manor',
    webp: assetUrl('assets/artwork/scene-blackwood-manor.webp'),
    src: assetUrl('assets/artwork/scene-blackwood-manor.jpg'),
    width: 1200,
    height: 675,
    alt: '暴雨雷电夜的布莱克伍德维多利亚古宅门厅与螺旋楼梯',
    objectPosition: 'center 46%',
    fallbackTheme: 'manor',
    batch: 2
  }
};

export const SCENE_ARTWORK_MANIFEST: Partial<Record<SceneArtTheme, StaticArtworkAsset>> = {
  tutorial: {
    id: 'scene_tutorial',
    webp: assetUrl('assets/artwork/scene-tutorial-watch.webp'),
    src: assetUrl('assets/artwork/scene-tutorial-watch.jpg'),
    width: 1200,
    height: 675,
    alt: '黄昏微雨中的老钟表铺前厅与通向储藏室的星铜脚印',
    objectPosition: 'center 52%',
    fallbackTheme: 'tutorial',
    batch: 1
  },
  campus: {
    id: 'scene_campus',
    webp: assetUrl('assets/artwork/scene-midnight-404.webp'),
    src: assetUrl('assets/artwork/scene-midnight-404.jpg'),
    width: 1200,
    height: 675,
    alt: '停电暴雨夜的旧理学实验楼走廊、值班室与尽头暗红应急光',
    objectPosition: 'center 48%',
    fallbackTheme: 'campus',
    batch: 1
  },
  train: {
    id: 'scene_train',
    webp: assetUrl('assets/artwork/scene-mist-train.webp'),
    src: assetUrl('assets/artwork/scene-mist-train.jpg'),
    width: 1200,
    height: 675,
    alt: '1928 雾港特快暖气餐车内部、红茶桌椅、风雪车窗与远端铜铃门',
    objectPosition: 'center 48%',
    fallbackTheme: 'train',
    batch: 2
  },
  dnd_ruins: {
    id: 'scene_dnd_ruins',
    webp: assetUrl('assets/artwork/scene-greystone-ruins.webp'),
    src: assetUrl('assets/artwork/scene-greystone-ruins.jpg'),
    width: 1200,
    height: 675,
    alt: '暮雨松林边缘的矮人太阳石遗迹拱门、营地火把与石阶入口',
    objectPosition: 'center 48%',
    fallbackTheme: 'dnd_ruins',
    batch: 2
  },
  dnd_academy: {
    id: 'scene_dnd_academy',
    webp: assetUrl('assets/artwork/scene-starfall-academy.webp'),
    src: assetUrl('assets/artwork/scene-starfall-academy.jpg'),
    width: 1200,
    height: 675,
    alt: '星坠学院星辉广场回廊、湿润石砖与环绕黄铜星盘的秘法钟楼',
    objectPosition: 'center 45%',
    fallbackTheme: 'dnd_academy',
    batch: 2
  },
  manor: {
    id: 'scene_manor',
    webp: assetUrl('assets/artwork/scene-blackwood-manor.webp'),
    src: assetUrl('assets/artwork/scene-blackwood-manor.jpg'),
    width: 1200,
    height: 675,
    alt: '布莱克伍德庄园雷雨门厅、黑胡桃木螺旋楼梯与摇曳炉火煤油灯',
    objectPosition: 'center 46%',
    fallbackTheme: 'manor',
    batch: 2
  }
};

export const PORTRAIT_ARTWORK_MANIFEST: Record<string, StaticPortraitAsset> = {
  林晓: {
    id: 'portrait_linxiao',
    webp: assetUrl('assets/artwork/portraits/linxiao.webp'),
    src: assetUrl('assets/artwork/portraits/linxiao.jpg'),
    alt: '林晓 · 见习私家侦探半身立绘'
  },
  陈默: {
    id: 'portrait_chenmo',
    webp: assetUrl('assets/artwork/portraits/chenmo.webp'),
    src: assetUrl('assets/artwork/portraits/chenmo.jpg'),
    alt: '陈默 · 物理系大三生半身立绘'
  },
  林夏: {
    id: 'portrait_linxia',
    webp: assetUrl('assets/artwork/portraits/linxia.webp'),
    src: assetUrl('assets/artwork/portraits/linxia.jpg'),
    alt: '林夏 · 校报摄影记者半身立绘'
  },
  顾岚: {
    id: 'portrait_gulan',
    webp: assetUrl('assets/artwork/portraits/gulan.webp'),
    src: assetUrl('assets/artwork/portraits/gulan.jpg'),
    alt: '顾岚 · 医学院实习生半身立绘'
  },
  赵阳: {
    id: 'portrait_zhaoyang',
    webp: assetUrl('assets/artwork/portraits/zhaoyang.webp'),
    src: assetUrl('assets/artwork/portraits/zhaoyang.jpg'),
    alt: '赵阳 · 校散打队成员半身立绘'
  }
};

export function resolvePosterArtwork(theme: SceneArtTheme): StaticArtworkAsset | null {
  return POSTER_ARTWORK_MANIFEST[theme] ?? null;
}

export function resolveSceneArtwork(theme: SceneArtTheme): StaticArtworkAsset | null {
  return SCENE_ARTWORK_MANIFEST[theme] ?? null;
}

export function resolvePortraitArtwork(name: string): StaticPortraitAsset | null {
  const clean = name.trim();
  return clean ? PORTRAIT_ARTWORK_MANIFEST[clean] ?? null : null;
}
