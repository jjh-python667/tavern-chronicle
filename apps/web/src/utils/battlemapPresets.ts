import type { MapLight, MapWall } from '@tavern/core';
import type { SceneArtTheme } from './sceneTheme';

export interface BattlemapPreset {
  id: string;
  title: string;
  subtitle: string;
  rulesetHint: 'coc7e-subset' | 'dnd5e-subset';
  themes: SceneArtTheme[];
  webp: string;
  src: string;
  width: number;
  height: number;
  grid: {
    enabled: boolean;
    size: number;
    unitLabel: string;
    unitScale: number;
    offsetX: number;
    offsetY: number;
    color: string;
  };
  walls: MapWall[];
  lights: MapLight[];
}

function mapAssetUrl(rel: string): string {
  const metaEnv = (import.meta as ImportMeta & { env?: { BASE_URL?: string } }).env;
  const base = (metaEnv?.BASE_URL || '/').replace(/\/+$/, '');
  return `${base}/${rel.replace(/^\/+/, '')}`;
}

export const BATTLEMAP_PRESETS: BattlemapPreset[] = [
  {
    id: 'map_dorm_404',
    title: '旧实验楼四楼 · 声学实验室与配电间',
    subtitle: '暴雨停电夜 · 红灯走廊 / 棋盘地砖实验室 / 跳闸配电箱',
    rulesetHint: 'coc7e-subset',
    themes: ['campus'],
    webp: mapAssetUrl('assets/battlemaps/map_dorm_404.webp'),
    src: mapAssetUrl('assets/battlemaps/map_dorm_404.jpg'),
    width: 1280,
    height: 800,
    grid: { enabled: true, size: 64, unitLabel: '米', unitScale: 1.5, offsetX: 0, offsetY: 0, color: '#93c5fd' },
    walls: [
      { id: 'd4_outer_top', points: [{ x: 34, y: 24 }, { x: 1246, y: 24 }, { x: 1246, y: 774 }, { x: 34, y: 774 }, { x: 34, y: 24 }] },
      { id: 'd4_corr_top_l', points: [{ x: 340, y: 312 }, { x: 706, y: 312 }] },
      { id: 'd4_corr_top_r', points: [{ x: 766, y: 312 }, { x: 1138, y: 312 }] },
      { id: 'd4_corr_bot_l', points: [{ x: 342, y: 492 }, { x: 694, y: 492 }] },
      { id: 'd4_corr_bot_r', points: [{ x: 758, y: 492 }, { x: 1132, y: 492 }] },
      { id: 'd4_stair_div', points: [{ x: 856, y: 24 }, { x: 856, y: 274 }] },
      { id: 'd4_mid_div', points: [{ x: 644, y: 24 }, { x: 644, y: 266 }] },
      { id: 'd4_bot_div', points: [{ x: 648, y: 500 }, { x: 648, y: 774 }] }
    ],
    lights: [
      { id: 'd4_l1', x: 822, y: 368, range: 260, color: '#f87171', intensity: 1.15 },
      { id: 'd4_l2', x: 1164, y: 632, range: 200, color: '#93c5fd', intensity: 1.0 },
      { id: 'd4_l3', x: 240, y: 180, range: 220, color: '#94a3b8', intensity: 0.75 }
    ]
  },
  {
    id: 'map_celadon_pawnshop',
    title: '永安典当铺合院 · 正厅与樟木地库',
    subtitle: '1933 江南雨夜 · 高柜当铺 / 青石天井 / 暗格地库',
    rulesetHint: 'coc7e-subset',
    themes: ['celadon_town'],
    webp: mapAssetUrl('assets/battlemaps/map_celadon_pawnshop.webp'),
    src: mapAssetUrl('assets/battlemaps/map_celadon_pawnshop.jpg'),
    width: 1280,
    height: 800,
    grid: { enabled: true, size: 64, unitLabel: '米', unitScale: 1.5, offsetX: 0, offsetY: 0, color: '#fcd34d' },
    walls: [
      { id: 'cp_outer', points: [{ x: 34, y: 42 }, { x: 1246, y: 42 }, { x: 1246, y: 760 }, { x: 34, y: 760 }, { x: 34, y: 42 }] },
      { id: 'cp_left_wall_t', points: [{ x: 356, y: 42 }, { x: 356, y: 248 }] },
      { id: 'cp_left_wall_m', points: [{ x: 356, y: 326 }, { x: 356, y: 522 }] },
      { id: 'cp_left_wall_b', points: [{ x: 356, y: 598 }, { x: 356, y: 760 }] },
      { id: 'cp_right_wall_t', points: [{ x: 924, y: 42 }, { x: 924, y: 248 }] },
      { id: 'cp_right_wall_m', points: [{ x: 924, y: 326 }, { x: 924, y: 522 }] },
      { id: 'cp_right_wall_b', points: [{ x: 924, y: 598 }, { x: 924, y: 760 }] },
      { id: 'cp_vault_div', points: [{ x: 932, y: 536 }, { x: 1126, y: 536 }] }
    ],
    lights: [
      { id: 'cp_l1', x: 196, y: 300, range: 260, color: '#fbbf24', intensity: 1.1 },
      { id: 'cp_l2', x: 196, y: 492, range: 240, color: '#f59e0b', intensity: 1.05 },
      { id: 'cp_l3', x: 1104, y: 658, range: 220, color: '#fbbf24', intensity: 1.0 }
    ]
  },
  {
    id: 'map_greystone_ruins',
    title: '灰岩哨站 · 矮人太阳石遗迹',
    subtitle: '暮色松林 / 断柱中庭 / 哥布林营火与祭坛',
    rulesetHint: 'dnd5e-subset',
    themes: ['dnd_ruins'],
    webp: mapAssetUrl('assets/battlemaps/map_greystone_ruins.webp'),
    src: mapAssetUrl('assets/battlemaps/map_greystone_ruins.jpg'),
    width: 1280,
    height: 800,
    grid: { enabled: true, size: 64, unitLabel: '英尺', unitScale: 5, offsetX: 0, offsetY: 0, color: '#bbdaef' },
    walls: [
      { id: 'gs_nw', points: [{ x: 438, y: 318 }, { x: 438, y: 62 }, { x: 710, y: 62 }] },
      { id: 'gs_ne', points: [{ x: 822, y: 62 }, { x: 1244, y: 62 }, { x: 1244, y: 736 }] },
      { id: 'gs_sw', points: [{ x: 438, y: 472 }, { x: 438, y: 736 }, { x: 640, y: 736 }] },
      { id: 'gs_se', points: [{ x: 752, y: 736 }, { x: 1244, y: 736 }] },
      { id: 'gs_altar_n', points: [{ x: 896, y: 62 }, { x: 896, y: 170 }] },
      { id: 'gs_altar_m', points: [{ x: 896, y: 255 }, { x: 896, y: 538 }] },
      { id: 'gs_altar_s', points: [{ x: 896, y: 618 }, { x: 896, y: 736 }] }
    ],
    lights: [
      { id: 'gs_l1', x: 826, y: 620, range: 320, color: '#fb923c', intensity: 1.25 },
      { id: 'gs_l2', x: 1084, y: 400, range: 230, color: '#fde68a', intensity: 0.85 }
    ]
  },
  {
    id: 'map_mist_train',
    title: '雾港末班车 · 餐车与一等卧铺车厢',
    subtitle: '1928 暴雪海岸铁轨 / 连廊风挡 / 包厢窄道',
    rulesetHint: 'coc7e-subset',
    themes: ['train'],
    webp: mapAssetUrl('assets/battlemaps/map_mist_train.webp'),
    src: mapAssetUrl('assets/battlemaps/map_mist_train.jpg'),
    width: 1280,
    height: 800,
    grid: { enabled: true, size: 64, unitLabel: '米', unitScale: 1.5, offsetX: 0, offsetY: 0, color: '#bae6fd' },
    walls: [
      { id: 'mt_l_top', points: [{ x: 12, y: 274 }, { x: 540, y: 274 }, { x: 540, y: 365 }] },
      { id: 'mt_l_bot', points: [{ x: 12, y: 542 }, { x: 540, y: 542 }, { x: 540, y: 446 }] },
      { id: 'mt_galley', points: [{ x: 112, y: 274 }, { x: 112, y: 486 }] },
      { id: 'mt_r_top', points: [{ x: 722, y: 365 }, { x: 722, y: 274 }, { x: 1268, y: 274 }] },
      { id: 'mt_r_bot', points: [{ x: 722, y: 446 }, { x: 722, y: 542 }, { x: 1268, y: 542 }] },
      { id: 'mt_c1', points: [{ x: 868, y: 356 }, { x: 868, y: 542 }] },
      { id: 'mt_c2', points: [{ x: 966, y: 356 }, { x: 966, y: 542 }] },
      { id: 'mt_c3', points: [{ x: 1084, y: 356 }, { x: 1084, y: 542 }] },
      { id: 'mt_c4', points: [{ x: 1188, y: 356 }, { x: 1188, y: 542 }] }
    ],
    lights: [
      { id: 'mt_l1', x: 210, y: 406, range: 260, color: '#fbbf24', intensity: 1.1 },
      { id: 'mt_l2', x: 430, y: 406, range: 260, color: '#fbbf24', intensity: 1.1 },
      { id: 'mt_l3', x: 954, y: 420, range: 230, color: '#f59e0b', intensity: 1.0 },
      { id: 'mt_l4', x: 1140, y: 420, range: 220, color: '#f59e0b', intensity: 1.0 }
    ]
  },
  {
    id: 'map_fog_lighthouse',
    title: '雾灯守望塔 · 栈桥与海蚀潮洞',
    subtitle: '1928 灰岬孤岛 · 螺旋楼梯塔室 / 木栈桥 / 藏船海洞',
    rulesetHint: 'coc7e-subset',
    themes: ['lighthouse'],
    webp: mapAssetUrl('assets/battlemaps/map_fog_lighthouse.webp'),
    src: mapAssetUrl('assets/battlemaps/map_fog_lighthouse.jpg'),
    width: 1280,
    height: 800,
    grid: { enabled: true, size: 64, unitLabel: '米', unitScale: 1.5, offsetX: 0, offsetY: 0, color: '#7dd3fc' },
    walls: [
      {
        id: 'fl_tower_n',
        points: [
          { x: 424, y: 360 }, { x: 402, y: 278 }, { x: 332, y: 222 }, { x: 238, y: 218 },
          { x: 152, y: 274 }, { x: 118, y: 368 }, { x: 138, y: 472 }, { x: 214, y: 546 },
          { x: 318, y: 556 }, { x: 400, y: 500 }, { x: 424, y: 432 }
        ]
      },
      { id: 'fl_cave_top', points: [{ x: 1014, y: 360 }, { x: 1084, y: 170 }, { x: 1244, y: 158 }] },
      { id: 'fl_cave_bot', points: [{ x: 1004, y: 540 }, { x: 1160, y: 632 }, { x: 1266, y: 632 }] }
    ],
    lights: [
      { id: 'fl_l1', x: 276, y: 408, range: 320, color: '#fbbf24', intensity: 1.2 },
      { id: 'fl_l2', x: 1204, y: 256, range: 260, color: '#f59e0b', intensity: 1.1 }
    ]
  },
  {
    id: 'map_acorn_bell',
    title: '微光鼠堡 · 苔原水车磨坊与树根集市',
    subtitle: '微缩绘本奇幻 · 溪流木桥 / 齿轮水磨坊 / 蘑菇集市摊位',
    rulesetHint: 'dnd5e-subset',
    themes: ['acorn_bell'],
    webp: mapAssetUrl('assets/battlemaps/map_acorn_bell.webp'),
    src: mapAssetUrl('assets/battlemaps/map_acorn_bell.jpg'),
    width: 1280,
    height: 800,
    grid: { enabled: true, size: 64, unitLabel: '英尺', unitScale: 5, offsetX: 0, offsetY: 0, color: '#bef264' },
    walls: [
      {
        id: 'ab_mill_arc',
        points: [
          { x: 416, y: 278 }, { x: 362, y: 204 }, { x: 268, y: 176 }, { x: 162, y: 208 },
          { x: 110, y: 300 }, { x: 118, y: 418 }, { x: 196, y: 502 }, { x: 312, y: 508 },
          { x: 404, y: 446 }, { x: 432, y: 356 }
        ]
      }
    ],
    lights: [
      { id: 'ab_l1', x: 280, y: 344, range: 280, color: '#fde047', intensity: 1.15 },
      { id: 'ab_l2', x: 646, y: 210, range: 240, color: '#fef08a', intensity: 1.0 },
      { id: 'ab_l3', x: 836, y: 468, range: 260, color: '#fde047', intensity: 1.1 },
      { id: 'ab_l4', x: 1020, y: 418, range: 250, color: '#facc15', intensity: 1.05 }
    ]
  },
  {
    id: 'map_sky_ark',
    title: '云海方舟 · 信风号星象与引擎甲板',
    subtitle: '浮空飞艇甲板 · 黄铜星盘艏楼 / 以太水晶核心舱 / 双舵艉楼',
    rulesetHint: 'dnd5e-subset',
    themes: ['sky_ark'],
    webp: mapAssetUrl('assets/battlemaps/map_sky_ark.webp'),
    src: mapAssetUrl('assets/battlemaps/map_sky_ark.jpg'),
    width: 1280,
    height: 800,
    grid: { enabled: true, size: 64, unitLabel: '英尺', unitScale: 5, offsetX: 0, offsetY: 0, color: '#fcd34d' },
    walls: [
      { id: 'sa_engine_t', points: [{ x: 520, y: 294 }, { x: 786, y: 294 }] },
      { id: 'sa_engine_b', points: [{ x: 520, y: 492 }, { x: 786, y: 492 }] },
      { id: 'sa_stern_bulk_t', points: [{ x: 1022, y: 170 }, { x: 1022, y: 310 }] },
      { id: 'sa_stern_bulk_b', points: [{ x: 1022, y: 486 }, { x: 1022, y: 626 }] }
    ],
    lights: [
      { id: 'sa_l1', x: 664, y: 394, range: 360, color: '#67e8f9', intensity: 1.3 },
      { id: 'sa_l2', x: 222, y: 394, range: 290, color: '#fcd34d', intensity: 1.15 },
      { id: 'sa_l3', x: 1124, y: 394, range: 240, color: '#fbbf24', intensity: 1.0 }
    ]
  },
  {
    id: 'map_tavern_crossroads',
    title: '提灯者十字路口酒馆 · 炉火大厅与密窖',
    subtitle: '通用奇幻 / 自由跑团 · 吧台酒桶 / 丝绒包厢 / 地下密道台阶',
    rulesetHint: 'dnd5e-subset',
    themes: ['manor', 'tutorial', 'dnd_academy'],
    webp: mapAssetUrl('assets/battlemaps/map_tavern_crossroads.webp'),
    src: mapAssetUrl('assets/battlemaps/map_tavern_crossroads.jpg'),
    width: 1280,
    height: 800,
    grid: { enabled: true, size: 64, unitLabel: '英尺', unitScale: 5, offsetX: 0, offsetY: 0, color: '#fde68a' },
    walls: [
      { id: 'tc_outer', points: [{ x: 236, y: 108 }, { x: 432, y: 108 }, { x: 432, y: 184 }, { x: 1044, y: 184 }, { x: 1044, y: 654 }, { x: 804, y: 654 }, { x: 804, y: 718 }, { x: 326, y: 718 }, { x: 326, y: 548 }, { x: 236, y: 548 }, { x: 236, y: 108 }] },
      { id: 'tc_foyer_l', points: [{ x: 236, y: 274 }, { x: 310, y: 274 }] },
      { id: 'tc_foyer_r', points: [{ x: 374, y: 274 }, { x: 432, y: 274 }] },
      { id: 'tc_pantry_l', points: [{ x: 326, y: 548 }, { x: 492, y: 548 }] },
      { id: 'tc_pantry_r', points: [{ x: 544, y: 548 }, { x: 702, y: 548 }] },
      { id: 'tc_booth_top', points: [{ x: 804, y: 472 }, { x: 856, y: 472 }] },
      { id: 'tc_booth_top_r', points: [{ x: 974, y: 472 }, { x: 1044, y: 472 }] },
      { id: 'tc_booth_left', points: [{ x: 804, y: 472 }, { x: 804, y: 654 }] }
    ],
    lights: [
      { id: 'tc_l1', x: 280, y: 408, range: 320, color: '#fb923c', intensity: 1.25 },
      { id: 'tc_l2', x: 642, y: 354, range: 290, color: '#fde68a', intensity: 1.0 },
      { id: 'tc_l3', x: 924, y: 562, range: 220, color: '#fbbf24', intensity: 0.95 },
      { id: 'tc_l4', x: 336, y: 180, range: 200, color: '#fcd34d', intensity: 0.95 }
    ]
  }
];

export function resolveBattlemapPreset(id?: string | null): BattlemapPreset | null {
  if (!id) return null;
  return BATTLEMAP_PRESETS.find((m) => m.id === id) ?? null;
}

export function sortBattlemapPresetsForTheme(theme: SceneArtTheme): BattlemapPreset[] {
  return [...BATTLEMAP_PRESETS].sort((a, b) => {
    const aMatch = a.themes.includes(theme) ? 0 : 1;
    const bMatch = b.themes.includes(theme) ? 0 : 1;
    return aMatch - bMatch;
  });
}
