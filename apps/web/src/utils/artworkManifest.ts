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

export const APP_ICON_URL = assetUrl('app-icon-192.png');

/**
 * Centralized static visual artwork manifest (Batch 1 delivered, Batch 2 reserved).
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
  }
};

export function resolvePosterArtwork(theme: SceneArtTheme): StaticArtworkAsset | null {
  return POSTER_ARTWORK_MANIFEST[theme] ?? null;
}

export function resolveSceneArtwork(theme: SceneArtTheme): StaticArtworkAsset | null {
  return SCENE_ARTWORK_MANIFEST[theme] ?? null;
}
