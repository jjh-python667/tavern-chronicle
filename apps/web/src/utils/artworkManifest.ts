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
  batch: 1 | 2 | 3 | 4;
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
 * Centralized static visual artwork manifest (Batch 1–5: 36 artworks / 72 WebP+JPEG files across all 11 official modules).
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
    webp: assetUrl('assets/artwork/poster-starfall-academy.webp'),
    src: assetUrl('assets/artwork/poster-starfall-academy.jpg'),
    width: 1200,
    height: 675,
    alt: '星坠学院浮空秘法钟楼与旋转镀金黄铜星盘',
    objectPosition: 'center 42%',
    fallbackTheme: 'dnd_academy',
    batch: 3
  },
  lighthouse: {
    id: 'poster_lighthouse',
    webp: assetUrl('assets/artwork/poster-lighthouse.webp'),
    src: assetUrl('assets/artwork/poster-lighthouse.jpg'),
    width: 1200,
    height: 675,
    alt: '1928 灰岬海雾石礁灯塔、穿透浓雾的琥珀光柱与摇曳小艇',
    objectPosition: 'center 46%',
    fallbackTheme: 'lighthouse',
    batch: 3
  },
  acorn_bell: {
    id: 'poster_acorn_bell',
    webp: assetUrl('assets/artwork/poster-acorn-bell.webp'),
    src: assetUrl('assets/artwork/poster-acorn-bell.jpg'),
    width: 1200,
    height: 675,
    alt: '树根集市暮色萤火、披着秋叶披风的鼠族游侠与橡果钟磨坊',
    objectPosition: 'center 48%',
    fallbackTheme: 'acorn_bell',
    batch: 3
  },
  manor: {
    id: 'poster_manor',
    webp: assetUrl('assets/artwork/poster-blackwood-manor.webp'),
    src: assetUrl('assets/artwork/poster-blackwood-manor.jpg'),
    width: 1200,
    height: 675,
    alt: '暴雨松林山丘上的布莱克伍德维多利亚哥特古宅与暖光书房窗',
    objectPosition: 'center 44%',
    fallbackTheme: 'manor',
    batch: 3
  },
  celadon_town: {
    id: 'poster_celadon',
    webp: assetUrl('assets/artwork/poster-celadon-pawnshop.webp'),
    src: assetUrl('assets/artwork/poster-celadon-pawnshop.jpg'),
    width: 1200,
    height: 675,
    alt: '1933 江南雨夜古镇石拱桥、乌篷船与红灯笼掩映的百年当铺巷口',
    objectPosition: 'center 48%',
    fallbackTheme: 'celadon_town',
    batch: 4
  },
  sky_ark: {
    id: 'poster_sky_ark',
    webp: assetUrl('assets/artwork/poster-sky-ark.webp'),
    src: assetUrl('assets/artwork/poster-sky-ark.jpg'),
    width: 1200,
    height: 675,
    alt: '晚霞云海之上航行的黄铜螺旋桨魔导飞艇「信风号」与浮空风车古城',
    objectPosition: 'center 45%',
    fallbackTheme: 'sky_ark',
    batch: 4
  },
  orpheus: {
    id: 'poster_orpheus',
    webp: assetUrl('assets/artwork/poster-orpheus.webp'),
    src: assetUrl('assets/artwork/poster-orpheus.jpg'),
    width: 1200,
    height: 675,
    alt: '1999年12月31日凝固在南太平洋闰秒极夜中的「俄耳甫斯号」科考邮轮与声呐齿轮环',
    objectPosition: 'center 44%',
    fallbackTheme: 'orpheus',
    batch: 4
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
  lighthouse: {
    id: 'scene_lighthouse',
    webp: assetUrl('assets/artwork/scene-lighthouse.webp'),
    src: assetUrl('assets/artwork/scene-lighthouse.jpg'),
    width: 1200,
    height: 675,
    alt: '1928 灰岬塔顶菲涅耳水晶棱镜灯室、雨夜玻璃窗与海图桌',
    objectPosition: 'center 46%',
    fallbackTheme: 'lighthouse',
    batch: 3
  },
  acorn_bell: {
    id: 'scene_acorn_bell',
    webp: assetUrl('assets/artwork/scene-acorn-bell.webp'),
    src: assetUrl('assets/artwork/scene-acorn-bell.jpg'),
    width: 1200,
    height: 675,
    alt: '微缩奇幻苔藓橡木水车磨坊内部、巨大黄铜发条齿轮与萤火提灯',
    objectPosition: 'center 48%',
    fallbackTheme: 'acorn_bell',
    batch: 3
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
  },
  celadon_town: {
    id: 'scene_celadon',
    webp: assetUrl('assets/artwork/scene-celadon-pawnshop.webp'),
    src: assetUrl('assets/artwork/scene-celadon-pawnshop.jpg'),
    width: 1200,
    height: 675,
    alt: '1933 永安当铺高柜大堂、青瓷架、黄铜算盘与地库微光樟木箱',
    objectPosition: 'center 48%',
    fallbackTheme: 'celadon_town',
    batch: 4
  },
  sky_ark: {
    id: 'scene_sky_ark',
    webp: assetUrl('assets/artwork/scene-sky-ark.webp'),
    src: assetUrl('assets/artwork/scene-sky-ark.jpg'),
    width: 1200,
    height: 675,
    alt: '浮空城日晷星象天文台、旋转镀金黄铜星盘与晚霞云海风车群',
    objectPosition: 'center 46%',
    fallbackTheme: 'sky_ark',
    batch: 4
  },
  orpheus: {
    id: 'scene_orpheus',
    webp: assetUrl('assets/artwork/scene-orpheus.webp'),
    src: assetUrl('assets/artwork/scene-orpheus.jpg'),
    width: 1200,
    height: 675,
    alt: '「俄耳甫斯号」头等舱沙龙大厅、停止在23:59:60的黄铜航海精密时计与气动传输管墙',
    objectPosition: 'center 46%',
    fallbackTheme: 'orpheus',
    batch: 4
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
  },
  沈砚: {
    id: 'portrait_shenyan',
    webp: assetUrl('assets/artwork/portraits/shenyan.webp'),
    src: assetUrl('assets/artwork/portraits/shenyan.jpg'),
    alt: '沈砚 · 1928 海事测绘员半身立绘'
  },
  陆知微: {
    id: 'portrait_luzhiwei',
    webp: assetUrl('assets/artwork/portraits/luzhiwei.webp'),
    src: assetUrl('assets/artwork/portraits/luzhiwei.jpg'),
    alt: '陆知微 · 海洋民俗学者半身立绘'
  },
  '榛果·针剑': {
    id: 'portrait_hazel',
    webp: assetUrl('assets/artwork/portraits/hazel.webp'),
    src: assetUrl('assets/artwork/portraits/hazel.jpg'),
    alt: '榛果·针剑 · 鼠族游侠半身立绘'
  },
  '苔丝·灯芯': {
    id: 'portrait_tess',
    webp: assetUrl('assets/artwork/portraits/tess.webp'),
    src: assetUrl('assets/artwork/portraits/tess.jpg'),
    alt: '苔丝·灯芯 · 萤火秘术师半身立绘'
  },
  许航: {
    id: 'portrait_xuhang',
    webp: assetUrl('assets/artwork/portraits/xuhang.webp'),
    src: assetUrl('assets/artwork/portraits/xuhang.jpg'),
    alt: '许航 · 1928 海事轮机修配师半身立绘'
  },
  '栗壳·橡盾': {
    id: 'portrait_like',
    webp: assetUrl('assets/artwork/portraits/like.webp'),
    src: assetUrl('assets/artwork/portraits/like.jpg'),
    alt: '栗壳·橡盾 · 鼠族发条卫士半身立绘'
  },
  顾长风: {
    id: 'portrait_guchangfeng',
    webp: assetUrl('assets/artwork/portraits/guchangfeng.webp'),
    src: assetUrl('assets/artwork/portraits/guchangfeng.jpg'),
    alt: '顾长风 · 1933 报社民俗记者半身立绘'
  },
  许安澜: {
    id: 'portrait_xuanlan',
    webp: assetUrl('assets/artwork/portraits/xuanlan.webp'),
    src: assetUrl('assets/artwork/portraits/xuanlan.jpg'),
    alt: '许安澜 · 1933 巡捕房见习法医半身立绘'
  },
  '琉璃·星械': {
    id: 'portrait_liuli',
    webp: assetUrl('assets/artwork/portraits/liuli.webp'),
    src: assetUrl('assets/artwork/portraits/liuli.jpg'),
    alt: '琉璃·星械 · 魔导发条机关师半身立绘'
  }
};

/**
 * Reserved static artwork slots (all 11 official modules now carry live WebP+JPEG assets above).
 */
export const RESERVED_STATIC_ARTWORK_PATHS: Partial<
  Record<SceneArtTheme, { posterWebp: string; posterSrc: string; sceneWebp: string; sceneSrc: string }>
> = {};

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
