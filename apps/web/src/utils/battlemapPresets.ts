import type { MapDoor, MapLight, MapPoint, MapWall } from '@tavern/core';
import type { SceneArtTheme } from './sceneTheme';

export interface BattlemapHotspot {
  id: string;
  x: number;
  y: number;
  title: string;
  icon: string;
  desc: string;
  suggestedAction: string;
  checkHint?: string;
  secret?: boolean;
}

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
  doors: MapDoor[];
  lights: MapLight[];
  hotspots: BattlemapHotspot[];
  spawnPoints: MapPoint[];
}

function mapAssetUrl(rel: string): string {
  const metaEnv = (import.meta as ImportMeta & { env?: { BASE_URL?: string } }).env;
  const base = (metaEnv?.BASE_URL || '/').replace(/\/+$/, '');
  return `${base}/${rel.replace(/^\/+/, '')}`;
}

export const BATTLEMAP_PRESETS: BattlemapPreset[] = [
  {
    id: 'map_orpheus_liner',
    title: '俄耳甫斯号 · 主甲板与天球观测厅',
    subtitle: '1999 闰秒封锁 · 头等舱沙龙 / 气动走廊 / 医务室 / 天球观测厅 / 配电室',
    rulesetHint: 'coc7e-subset',
    themes: ['orpheus'],
    webp: mapAssetUrl('assets/battlemaps/map_orpheus_liner.webp'),
    src: mapAssetUrl('assets/battlemaps/map_orpheus_liner.jpg'),
    width: 1280,
    height: 800,
    grid: { enabled: true, size: 64, unitLabel: '米', unitScale: 1.5, offsetX: 0, offsetY: 0, color: '#7dd3fc' },
    walls: [
      { id: 'orp_hull', points: [{ x: 60, y: 90 }, { x: 1210, y: 90 }, { x: 1210, y: 710 }, { x: 60, y: 710 }, { x: 60, y: 90 }] },
      { id: 'orp_salon_n', points: [{ x: 420, y: 90 }, { x: 420, y: 215 }] },
      { id: 'orp_salon_m', points: [{ x: 420, y: 295 }, { x: 420, y: 465 }] },
      { id: 'orp_salon_s', points: [{ x: 420, y: 535 }, { x: 420, y: 710 }] },
      { id: 'orp_mid_l', points: [{ x: 420, y: 375 }, { x: 560, y: 375 }] },
      { id: 'orp_mid_r', points: [{ x: 630, y: 375 }, { x: 820, y: 375 }] },
      { id: 'orp_obs_n', points: [{ x: 820, y: 90 }, { x: 820, y: 210 }] },
      { id: 'orp_obs_m', points: [{ x: 820, y: 300 }, { x: 820, y: 500 }] },
      { id: 'orp_obs_s', points: [{ x: 820, y: 580 }, { x: 820, y: 710 }] },
      { id: 'orp_brk_l', points: [{ x: 820, y: 500 }, { x: 970, y: 500 }] },
      { id: 'orp_brk_r', points: [{ x: 1040, y: 500 }, { x: 1210, y: 500 }] }
    ],
    doors: [
      { id: 'orp_d_salon_corr', x1: 420, y1: 215, x2: 420, y2: 295, open: true, label: '沙龙防风门' },
      { id: 'orp_d_salon_inf', x1: 420, y1: 465, x2: 420, y2: 535, open: false, label: '医务室侧门' },
      { id: 'orp_d_obs_weld', x1: 820, y1: 210, x2: 820, y2: 300, open: false, locked: true, label: '观测厅焊死气密门' },
      { id: 'orp_d_breaker', x1: 820, y1: 500, x2: 820, y2: 580, open: false, locked: true, label: '配电室密码门' },
      { id: 'orp_d_conduit_sec', x1: 560, y1: 375, x2: 630, y2: 375, open: false, secret: true, label: '维修竖井暗格' }
    ],
    lights: [
      { id: 'orp_l1', x: 240, y: 320, range: 300, color: '#fbbf24', intensity: 1.1 },
      { id: 'orp_l2', x: 620, y: 230, range: 260, color: '#f8fafc', intensity: 0.95 },
      { id: 'orp_l3', x: 1015, y: 280, range: 280, color: '#7dd3fc', intensity: 1.0 },
      { id: 'orp_l4', x: 1020, y: 605, range: 220, color: '#38bdf8', intensity: 1.15 }
    ],
    hotspots: [
      {
        id: 'orp_hs_pneumatic',
        x: 595,
        y: 195,
        title: '气动传输管终端',
        icon: '📮',
        desc: '黄铜管道还残留余温，似乎能将小物件投递到另一条时间线切片。',
        suggestedAction: '我凑近气动传输管口，查看管道气压表并尝试摸索里面卡住的铜质胶囊。',
        checkHint: '机械维修 / 侦查'
      },
      {
        id: 'orp_hs_window',
        x: 1165,
        y: 285,
        title: '逆向碎裂的防弹观景窗',
        icon: '🪟',
        desc: '蛛网状裂纹是从舱室内侧向外爆裂的，玻璃碎片却稀奇地朝船外冰海散落。',
        suggestedAction: '我蹲在天球观测厅落地窗边，测量玻璃碎片的飞溅方向并查看弹孔角度。',
        checkHint: '侦查 / 理学'
      },
      {
        id: 'orp_hs_welded',
        x: 724,
        y: 255,
        title: '从内焊死的观测厅门缝',
        icon: '🔥',
        desc: '门栓从里面熔死，但那把冷掉的乙炔焊枪却孤零零躺在走廊外侧的地上。',
        suggestedAction: '我检查观测厅门框上的熔融焊渣痕迹，并拾起走廊外侧的焊枪比对温度。',
        checkHint: '机械维修 / 侦查'
      },
      {
        id: 'orp_hs_breaker',
        x: 1045,
        y: 615,
        title: '德尔菲传感器总闸箱',
        icon: '⚡',
        desc: '老旧绿色 CRT 屏幕不断刷新心率遥测，三楼配电箱下方露出红色物理断路拨片。',
        suggestedAction: '我对照配电箱内侧手绘电路图，辨认哪些传感器回路属于主脑德尔菲的监听节点。',
        checkHint: '电气维修 / 计算机使用'
      },
      {
        id: 'orp_hs_autopsy',
        x: 625,
        y: 555,
        title: '医务室不锈钢验尸台',
        icon: '🩺',
        desc: '尸检报告标明死者已死六小时，但胸腔弹壳表面依然烫得惊人。',
        suggestedAction: '我戴上手套重新检查尸体后背的入创角与旁边托盘上的滚烫弹壳。',
        checkHint: '医学 / 侦查'
      }
    ],
    spawnPoints: [
      { x: 192, y: 256 },
      { x: 256, y: 256 },
      { x: 192, y: 384 },
      { x: 256, y: 384 }
    ]
  },
  {
    id: 'map_blackwood_manor',
    title: '布莱克伍德庄园 · 底层大厅与植物暖房',
    subtitle: '维多利亚暴雨古宅 · 大理石门厅 / 壁炉书房 / 烛火宴会厅 / 玻璃温室',
    rulesetHint: 'coc7e-subset',
    themes: ['manor'],
    webp: mapAssetUrl('assets/battlemaps/map_blackwood_manor.webp'),
    src: mapAssetUrl('assets/battlemaps/map_blackwood_manor.jpg'),
    width: 1280,
    height: 800,
    grid: { enabled: true, size: 64, unitLabel: '米', unitScale: 1.5, offsetX: 0, offsetY: 0, color: '#fcd34d' },
    walls: [
      { id: 'bm_outer', points: [{ x: 70, y: 90 }, { x: 1210, y: 90 }, { x: 1210, y: 710 }, { x: 70, y: 710 }, { x: 70, y: 90 }] },
      { id: 'bm_foyer_n', points: [{ x: 410, y: 90 }, { x: 410, y: 210 }] },
      { id: 'bm_foyer_m', points: [{ x: 410, y: 285 }, { x: 410, y: 515 }] },
      { id: 'bm_foyer_s', points: [{ x: 410, y: 595 }, { x: 410, y: 710 }] },
      { id: 'bm_mid_l', points: [{ x: 410, y: 390 }, { x: 610, y: 390 }] },
      { id: 'bm_mid_r', points: [{ x: 685, y: 390 }, { x: 860, y: 390 }] },
      { id: 'bm_glass_n', points: [{ x: 860, y: 90 }, { x: 860, y: 510 }] },
      { id: 'bm_glass_s', points: [{ x: 860, y: 590 }, { x: 860, y: 710 }] }
    ],
    doors: [
      { id: 'bm_d_study', x1: 410, y1: 210, x2: 410, y2: 285, open: false, label: '书房橡木门' },
      { id: 'bm_d_dining', x1: 410, y1: 515, x2: 410, y2: 595, open: true, label: '宴会厅双开大门' },
      { id: 'bm_d_conservatory', x1: 860, y1: 510, x2: 860, y2: 590, open: false, locked: true, label: '玻璃暖房铜锁门' },
      { id: 'bm_d_secret_safe', x1: 610, y1: 390, x2: 685, y2: 390, open: false, secret: true, label: '壁炉背面密门' }
    ],
    lights: [
      { id: 'bm_l1', x: 240, y: 380, range: 280, color: '#fbbf24', intensity: 1.1 },
      { id: 'bm_l2', x: 630, y: 230, range: 260, color: '#fb923c', intensity: 1.05 },
      { id: 'bm_l3', x: 635, y: 550, range: 290, color: '#fde68a', intensity: 1.1 },
      { id: 'bm_l4', x: 1035, y: 380, range: 280, color: '#93c5fd', intensity: 0.85 }
    ],
    hotspots: [
      {
        id: 'bm_hs_stair',
        x: 215,
        y: 260,
        title: '门厅落地挂钟与旋转梯',
        icon: '🕰️',
        desc: '黑胡桃木大钟摆停在两点四十分，台阶红毯边缘踩着一串未干的泥水鞋印。',
        suggestedAction: '我蹲下查看旋梯脚边的泥水鞋印方向，并打开门厅挂钟玻璃门检查摆锤。',
        checkHint: '侦查 / 追踪'
      },
      {
        id: 'bm_hs_hearth',
        x: 640,
        y: 175,
        title: '书房熄灭壁炉与焦纸灰',
        icon: '🕯️',
        desc: '壁炉铁栅旁还留着半张烧焦的遗嘱纸角，壁炉雕花似乎连着某种隐藏机关。',
        suggestedAction: '我用火钳挑起壁炉里未烧尽的纸灰，同时按压壁炉大理石雕花寻找机关。',
        checkHint: '侦查 / 神秘学'
      },
      {
        id: 'bm_hs_conservatory',
        x: 1045,
        y: 350,
        title: '月光玻璃暖房奇异蕨类',
        icon: '🌿',
        desc: '湿冷玻璃顶外暴雨倾盆，花坛中央一株黑色钟形植物正散发微弱磷光。',
        suggestedAction: '我借着闪电观察玻璃暖房中央的磷光植物与土壤翻动痕迹。',
        checkHint: '博物学 / 侦查'
      }
    ],
    spawnPoints: [
      { x: 192, y: 384 },
      { x: 256, y: 384 },
      { x: 192, y: 512 },
      { x: 256, y: 512 }
    ]
  },
  {
    id: 'map_starfall_academy',
    title: '星坠学院 · 星盘钟楼与秘法藏书室',
    subtitle: '星辉广场喷泉 / 旋转镀金星盘钟楼 / 封印藏书室 / 草药玻璃温室',
    rulesetHint: 'dnd5e-subset',
    themes: ['dnd_academy'],
    webp: mapAssetUrl('assets/battlemaps/map_starfall_academy.webp'),
    src: mapAssetUrl('assets/battlemaps/map_starfall_academy.jpg'),
    width: 1280,
    height: 800,
    grid: { enabled: true, size: 64, unitLabel: '英尺', unitScale: 5, offsetX: 0, offsetY: 0, color: '#c4b5fd' },
    walls: [
      { id: 'sa2_outer', points: [{ x: 60, y: 90 }, { x: 1210, y: 90 }, { x: 1210, y: 710 }, { x: 60, y: 710 }, { x: 60, y: 90 }] },
      { id: 'sa2_gate_n', points: [{ x: 430, y: 90 }, { x: 430, y: 355 }] },
      { id: 'sa2_gate_s', points: [{ x: 430, y: 445 }, { x: 430, y: 710 }] },
      { id: 'sa2_east_n', points: [{ x: 830, y: 90 }, { x: 830, y: 220 }] },
      { id: 'sa2_east_m', points: [{ x: 830, y: 295 }, { x: 830, y: 520 }] },
      { id: 'sa2_east_s', points: [{ x: 830, y: 595 }, { x: 830, y: 710 }] },
      { id: 'sa2_e_div_l', points: [{ x: 830, y: 410 }, { x: 960, y: 410 }] },
      { id: 'sa2_e_div_r', points: [{ x: 1035, y: 410 }, { x: 1210, y: 410 }] },
      { id: 'sa2_alcove', points: [{ x: 520, y: 90 }, { x: 520, y: 175 }, { x: 605, y: 175 }] },
      { id: 'sa2_alcove_r', points: [{ x: 685, y: 175 }, { x: 760, y: 175 }, { x: 760, y: 90 }] }
    ],
    doors: [
      { id: 'sa2_d_gate', x1: 430, y1: 355, x2: 430, y2: 445, open: true, label: '钟楼拱形石门' },
      { id: 'sa2_d_library', x1: 830, y1: 220, x2: 830, y2: 295, open: false, locked: true, label: '秘法藏书室符文门' },
      { id: 'sa2_d_greenhouse', x1: 830, y1: 520, x2: 830, y2: 595, open: false, label: '草药温室玻璃门' },
      { id: 'sa2_d_rune_sec', x1: 605, y1: 175, x2: 685, y2: 175, open: false, secret: true, label: '星盘机关密室门' }
    ],
    lights: [
      { id: 'sa2_l1', x: 245, y: 390, range: 300, color: '#60a5fa', intensity: 1.15 },
      { id: 'sa2_l2', x: 630, y: 400, range: 320, color: '#fcd34d', intensity: 1.2 },
      { id: 'sa2_l3', x: 1020, y: 245, range: 250, color: '#c084fc', intensity: 1.05 },
      { id: 'sa2_l4', x: 1020, y: 560, range: 250, color: '#4ade80', intensity: 1.0 }
    ],
    hotspots: [
      {
        id: 'sa2_hs_fountain',
        x: 245,
        y: 390,
        title: '蓝宝石星泉水池',
        icon: '⛲',
        desc: '泉水倒映出白昼本不可见的星座连线，泉底静静躺着一枚断裂的银月校徽。',
        suggestedAction: '我俯身查看星泉水面反射出的星象位置，并伸手捞起水底的断裂银月校徽。',
        checkHint: '奥秘 / 察觉'
      },
      {
        id: 'sa2_hs_astrolabe',
        x: 630,
        y: 400,
        title: '黄铜星盘大钟主轴',
        icon: '🔭',
        desc: '三圈黄金星轨正逆时针空转，其中一处刻槽明显缺失了某种楔形魔导晶核。',
        suggestedAction: '我检查黄铜星盘中轴上空缺的镶嵌槽，辨认其法阵序列并尝试校准刻环。',
        checkHint: '奥秘 / 调查'
      },
      {
        id: 'sa2_hs_library',
        x: 1020,
        y: 230,
        title: '封印黑皮讲义台',
        icon: '📚',
        desc: '桌案上摊开的星图讲义被人匆忙撕走关键一页，墨迹边缘浮现微弱银光。',
        suggestedAction: '我小心辨识讲义页缘残余的隐形墨水痕迹，寻找藏书室门禁口令线索。',
        checkHint: '调查 / 奥秘'
      }
    ],
    spawnPoints: [
      { x: 192, y: 320 },
      { x: 192, y: 448 },
      { x: 320, y: 320 },
      { x: 320, y: 448 }
    ]
  },
  {
    id: 'map_watchmaker_shop',
    title: '老钟表匠的店铺 · 星铜怀表案发现场',
    subtitle: '新手首案现场 · 钟表工作台 / 碎裂星铜展柜 / 后仓木箱与雨夜后窗',
    rulesetHint: 'coc7e-subset',
    themes: ['tutorial'],
    webp: mapAssetUrl('assets/battlemaps/map_watchmaker_shop.webp'),
    src: mapAssetUrl('assets/battlemaps/map_watchmaker_shop.jpg'),
    width: 1280,
    height: 800,
    grid: { enabled: true, size: 64, unitLabel: '米', unitScale: 1.5, offsetX: 0, offsetY: 0, color: '#fde68a' },
    walls: [
      { id: 'ws_outer_n', points: [{ x: 60, y: 110 }, { x: 1210, y: 110 }, { x: 1210, y: 520 }] },
      { id: 'ws_outer_s', points: [{ x: 1210, y: 600 }, { x: 1210, y: 690 }, { x: 60, y: 690 }, { x: 60, y: 110 }] },
      { id: 'ws_part_n', points: [{ x: 690, y: 110 }, { x: 690, y: 355 }] },
      { id: 'ws_part_s', points: [{ x: 690, y: 440 }, { x: 690, y: 690 }] },
      { id: 'ws_hatch', points: [{ x: 500, y: 565 }, { x: 470, y: 565 }, { x: 470, y: 650 }, { x: 605, y: 650 }, { x: 605, y: 565 }, { x: 575, y: 565 }] }
    ],
    doors: [
      { id: 'ws_d_partition', x1: 690, y1: 355, x2: 690, y2: 440, open: false, label: '前店后仓木门' },
      { id: 'ws_d_alley', x1: 1210, y1: 520, x2: 1210, y2: 600, open: false, locked: true, label: '后巷铁门' },
      { id: 'ws_d_floor_sec', x1: 500, y1: 565, x2: 575, y2: 565, open: false, secret: true, label: '地板暗格夹层' }
    ],
    lights: [
      { id: 'ws_l1', x: 310, y: 340, range: 320, color: '#fbbf24', intensity: 1.2 },
      { id: 'ws_l2', x: 520, y: 430, range: 240, color: '#fde68a', intensity: 0.95 },
      { id: 'ws_l3', x: 960, y: 390, range: 230, color: '#94a3b8', intensity: 0.8 }
    ],
    hotspots: [
      {
        id: 'ws_hs_showcase',
        x: 430,
        y: 410,
        title: '碎裂的星铜怀表展柜',
        icon: '⌚',
        desc: '玻璃展罩碎在绒布内外，金色星铜粉末一路洒向后仓隔断门方向。',
        suggestedAction: '我弯腰拾起展柜碎片旁的铜齿轮零件，并顺着地上金色粉末追踪脚印去向。',
        checkHint: '侦查 / 追踪'
      },
      {
        id: 'ws_hs_workbench',
        x: 245,
        y: 255,
        title: '绿色灯罩钟表工作台',
        icon: '🔬',
        desc: '工作台上摊开未写完的修理单，放大镜旁放着一瓶刚开封的乙醚清洗剂。',
        suggestedAction: '我翻看工作台上的修理登记单与老钟表匠最后的备注字迹。',
        checkHint: '图书馆使用 / 侦查'
      },
      {
        id: 'ws_hs_alley_window',
        x: 1135,
        y: 380,
        title: '雨夜翘开的储藏室后窗',
        icon: '🌧️',
        desc: '半掩的木窗框上有新鲜撬痕，窗台泥水中夹着半根焦糖烟草残梗。',
        suggestedAction: '我检查储藏室后窗框的撬痕高度，并将窗台残烟丝收进证物袋。',
        checkHint: '侦查'
      }
    ],
    spawnPoints: [
      { x: 192, y: 384 },
      { x: 256, y: 448 },
      { x: 320, y: 384 },
      { x: 256, y: 320 }
    ]
  },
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
    doors: [
      { id: 'd4_d_404', x1: 706, y1: 312, x2: 766, y2: 312, open: false, locked: true, label: '404 声学实验室铁门' },
      { id: 'd4_d_bot', x1: 694, y1: 492, x2: 758, y2: 492, open: true, label: '南侧器材室门' }
    ],
    lights: [
      { id: 'd4_l1', x: 822, y: 368, range: 260, color: '#f87171', intensity: 1.15 },
      { id: 'd4_l2', x: 1164, y: 632, range: 200, color: '#93c5fd', intensity: 1.0 },
      { id: 'd4_l3', x: 240, y: 180, range: 220, color: '#94a3b8', intensity: 0.75 }
    ],
    hotspots: [
      {
        id: 'd4_hs_door',
        x: 640,
        y: 312,
        title: '404 实验室反锁铁门',
        icon: '🚪',
        desc: '门后隐约传来低频共振嗡鸣，门锁孔边留有一圈刚被擦拭过的水渍。',
        suggestedAction: '我贴着 404 房门倾听内侧的低频震动，并检查门锁缝隙是否有从里面插上的备用钥匙。',
        checkHint: '聆听 / 锁匠'
      },
      {
        id: 'd4_hs_breaker',
        x: 1150,
        y: 625,
        title: '东端跳闸配电箱',
        icon: '🔌',
        desc: '四楼总闸被人手动拉断并贴上“维修勿合”黄封条，墨迹还没有完全干透。',
        suggestedAction: '我用手电照亮配电箱里的空气开关，检查封条笔迹并判断能否强行合闸恢复走廊灯光。',
        checkHint: '电气维修 / 侦查'
      },
      {
        id: 'd4_hs_duty',
        x: 245,
        y: 175,
        title: '值班室登记薄与半杯热茶',
        icon: '📒',
        desc: '宿管大爷不知去向，桌上登记簿停在晚上十一点四十，纸页夹着一把黄铜钥匙。',
        suggestedAction: '我快速翻阅值班室夜班登记簿，查看今晚最后签进四楼的人名并检查钥匙编号。',
        checkHint: '侦查 / 图书馆使用'
      }
    ],
    spawnPoints: [
      { x: 448, y: 384 },
      { x: 512, y: 384 },
      { x: 448, y: 448 },
      { x: 512, y: 448 }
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
      { id: 'cp_vault_div', points: [{ x: 924, y: 536 }, { x: 1126, y: 536 }] },
      { id: 'cp_vault_end', points: [{ x: 1210, y: 536 }, { x: 1246, y: 536 }] }
    ],
    doors: [
      { id: 'cp_d_hall_n', x1: 356, y1: 248, x2: 356, y2: 326, open: true, label: '当铺正门屏风' },
      { id: 'cp_d_vault', x1: 924, y1: 522, x2: 924, y2: 598, open: false, locked: true, label: '樟木地库铜锁门' },
      { id: 'cp_d_secret_altar', x1: 1126, y1: 536, x2: 1210, y2: 536, open: false, secret: true, label: '当柜后神龛暗门' }
    ],
    lights: [
      { id: 'cp_l1', x: 196, y: 300, range: 260, color: '#fbbf24', intensity: 1.1 },
      { id: 'cp_l2', x: 196, y: 492, range: 240, color: '#f59e0b', intensity: 1.05 },
      { id: 'cp_l3', x: 1104, y: 658, range: 220, color: '#fbbf24', intensity: 1.0 }
    ],
    hotspots: [
      {
        id: 'cp_hs_counter',
        x: 215,
        y: 350,
        title: '高耸榆木典当柜台',
        icon: '🏮',
        desc: '算盘珠停在“七十三”上，当票底册被人撕去昨晚乙亥时的一整页。',
        suggestedAction: '我绕到典当高柜后查看被撕毁当票的压痕，并核对压在镇纸下的银元票据。',
        checkHint: '侦查 / 会计'
      },
      {
        id: 'cp_hs_courtyard',
        x: 560,
        y: 490,
        title: '雨夜青石天井与石水缸',
        icon: '🌧️',
        desc: '檐雨落入浮着浮萍的水缸，石板青苔间拖过一道长而浅的瓷罐划痕。',
        suggestedAction: '我撑伞查看青石天井上的陶瓷划痕延伸方向，同时撩开水缸浮萍查看缸底。',
        checkHint: '侦查'
      },
      {
        id: 'cp_hs_vault',
        x: 1095,
        y: 650,
        title: '樟木地库裂纹青瓷坛',
        icon: '🏺',
        desc: '防潮木架深处摆着一只无字釉里红瓷坛，坛口缠满渗水黄符纸。',
        suggestedAction: '我举灯靠近樟木地库角落的青瓷坛，隔着符纸倾听坛内是否有回响。',
        checkHint: '考古学 / 神秘学'
      }
    ],
    spawnPoints: [
      { x: 192, y: 256 },
      { x: 128, y: 384 },
      { x: 256, y: 256 },
      { x: 256, y: 448 }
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
    doors: [
      { id: 'gs_d_west_gate', x1: 438, y1: 318, x2: 438, y2: 472, open: true, label: '残破石拱正门' },
      { id: 'gs_d_altar_n', x1: 896, y1: 170, x2: 896, y2: 255, open: false, label: '北侧祭坛石门' },
      { id: 'gs_d_altar_s', x1: 896, y1: 538, x2: 896, y2: 618, open: false, locked: true, label: '神龛锁链铁门' }
    ],
    lights: [
      { id: 'gs_l1', x: 826, y: 620, range: 320, color: '#fb923c', intensity: 1.25 },
      { id: 'gs_l2', x: 1084, y: 400, range: 230, color: '#fde68a', intensity: 0.85 }
    ],
    hotspots: [
      {
        id: 'gs_hs_campfire',
        x: 785,
        y: 610,
        title: '未熄哥布林篝火堆',
        icon: '🔥',
        desc: '篝火上还架着半锅铁锅炖汤，旁边散落几支染羽断箭与草绳捆包。',
        suggestedAction: '我压低身形摸到石柱后观察篝火余烬温度，并清点附近是否还有埋伏斥候。',
        checkHint: '潜行 / 察觉'
      },
      {
        id: 'gs_hs_sunstone',
        x: 1075,
        y: 400,
        title: '矮人太阳石祭坛阵眼',
        icon: '☀️',
        desc: '圆盘表面刻满矮人古符文，中央凹槽正对西侧斜射进来的夕阳光束。',
        suggestedAction: '我检查太阳石祭坛中央的凹槽刻痕，尝试辨识矮人古铭文开启机关的条件。',
        checkHint: '历史 / 调查'
      }
    ],
    spawnPoints: [
      { x: 256, y: 320 },
      { x: 256, y: 448 },
      { x: 320, y: 384 },
      { x: 192, y: 384 }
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
    doors: [
      { id: 'mt_d_vestibule', x1: 540, y1: 365, x2: 540, y2: 446, open: false, label: '餐车连廊风挡门' },
      { id: 'mt_d_sleeper', x1: 722, y1: 365, x2: 722, y2: 446, open: false, locked: true, label: '卧铺车厢检票门' }
    ],
    lights: [
      { id: 'mt_l1', x: 210, y: 406, range: 260, color: '#fbbf24', intensity: 1.1 },
      { id: 'mt_l2', x: 430, y: 406, range: 260, color: '#fbbf24', intensity: 1.1 },
      { id: 'mt_l3', x: 954, y: 420, range: 230, color: '#f59e0b', intensity: 1.0 },
      { id: 'mt_l4', x: 1140, y: 420, range: 220, color: '#f59e0b', intensity: 1.0 }
    ],
    hotspots: [
      {
        id: 'mt_hs_tea',
        x: 345,
        y: 410,
        title: '餐车未喝完的伯爵红茶桌',
        icon: '☕',
        desc: '白桌布上茶杯还在轻轻摇晃，旁边的真皮公文包锁扣被人匆忙剪断。',
        suggestedAction: '我检查伯爵红茶座旁被剪断搭扣的公文包，查看里面是否留有车票或电报纸条。',
        checkHint: '侦查'
      },
      {
        id: 'mt_hs_sleeper',
        x: 1025,
        y: 445,
        title: '四号一等卧铺铜铃门',
        icon: '🛎️',
        desc: '门把手系着一枚涂抹黑漆的铜铃，即使列车急刹也丝毫不见摆动。',
        suggestedAction: '我凑近四号卧铺门框倾听室内声响，并观察那枚静止不动的铜铃结构。',
        checkHint: '聆听 / 神秘学'
      }
    ],
    spawnPoints: [
      { x: 192, y: 384 },
      { x: 256, y: 384 },
      { x: 192, y: 448 },
      { x: 320, y: 320 }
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
    doors: [
      { id: 'fl_d_tower_gate', x1: 424, y1: 360, x2: 424, y2: 432, open: true, label: '灯塔底室厚铁门' },
      { id: 'fl_d_cave_grate', x1: 1014, y1: 360, x2: 1004, y2: 540, open: false, locked: true, label: '海蚀洞防潮铁栅门' }
    ],
    lights: [
      { id: 'fl_l1', x: 276, y: 408, range: 320, color: '#fbbf24', intensity: 1.2 },
      { id: 'fl_l2', x: 1204, y: 256, range: 260, color: '#f59e0b', intensity: 1.1 }
    ],
    hotspots: [
      {
        id: 'fl_hs_lens',
        x: 275,
        y: 385,
        title: '灯塔值班海图台与灯油箱',
        icon: '🏮',
        desc: '泛黄海图上用红铅笔圈出一段暗礁潮汐区，灯室钥匙却挂在断掉的铁钩下。',
        suggestedAction: '我对照海图台上的潮汐时刻表，确认海蚀洞涨潮彻底淹没之前的剩余时间。',
        checkHint: '导航 / 侦查'
      },
      {
        id: 'fl_hs_skiff',
        x: 1150,
        y: 440,
        title: '潮洞内拴着的走私木艇',
        icon: '🚣',
        desc: '木艇船舷涂着刮掉一半的海关编号，船底压着几只防水油布包裹的铅盒。',
        suggestedAction: '我踏上栈桥末端检查海蚀洞内木艇的系泊缆绳，并揭开防水油布查看里面货物。',
        checkHint: '力量 / 侦查'
      }
    ],
    spawnPoints: [
      { x: 256, y: 320 },
      { x: 320, y: 320 },
      { x: 256, y: 448 },
      { x: 320, y: 448 }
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
    doors: [
      { id: 'ab_d_mill_door', x1: 416, y1: 278, x2: 432, y2: 356, open: true, label: '橡木水车磨坊门' }
    ],
    lights: [
      { id: 'ab_l1', x: 280, y: 344, range: 280, color: '#fde047', intensity: 1.15 },
      { id: 'ab_l2', x: 646, y: 210, range: 240, color: '#fef08a', intensity: 1.0 },
      { id: 'ab_l3', x: 836, y: 468, range: 260, color: '#fde047', intensity: 1.1 },
      { id: 'ab_l4', x: 1020, y: 418, range: 250, color: '#facc15', intensity: 1.05 }
    ],
    hotspots: [
      {
        id: 'ab_hs_gear',
        x: 270,
        y: 345,
        title: '卡住的黄铜水磨大齿轮',
        icon: '⚙️',
        desc: '齿轮咬合缝里卡着一根沾满松脂的夜枭灰羽，整个磨坊发出咯吱喘息。',
        suggestedAction: '我仔细测量大齿轮间的卡顿位置，拔出那根灰羽查看是否系有偷窃者的记号。',
        checkHint: '巧手 / 自然'
      },
      {
        id: 'ab_hs_market',
        x: 920,
        y: 445,
        title: '树根蘑菇集市琥珀货摊',
        icon: '🍄',
        desc: '松果账本下压着一张用蜂蜜墨水写的交货收据，直指溪流下游猫头鹰旧巢。',
        suggestedAction: '我礼貌询问蘑菇摊主的目击经历，同时核对台面上散落的松果账单。',
        checkHint: '游说 / 察觉'
      }
    ],
    spawnPoints: [
      { x: 512, y: 384 },
      { x: 576, y: 384 },
      { x: 512, y: 448 },
      { x: 576, y: 448 }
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
    doors: [
      { id: 'sa_d_core_l', x1: 520, y1: 294, x2: 520, y2: 492, open: false, locked: true, label: '以太核心舱防爆门' },
      { id: 'sa_d_stern', x1: 1022, y1: 310, x2: 1022, y2: 486, open: true, label: '舵楼舱室对开门' }
    ],
    lights: [
      { id: 'sa_l1', x: 664, y: 394, range: 360, color: '#67e8f9', intensity: 1.3 },
      { id: 'sa_l2', x: 222, y: 394, range: 290, color: '#fcd34d', intensity: 1.15 },
      { id: 'sa_l3', x: 1124, y: 394, range: 240, color: '#fbbf24', intensity: 1.0 }
    ],
    hotspots: [
      {
        id: 'sa_hs_crystal',
        x: 664,
        y: 394,
        title: '共鸣过载的以太水晶炉心',
        icon: '💎',
        desc: '蓝绿色以太闪电顺着铜缆跳动，调压阀上被人塞了一枚逆转风向的青铜符石。',
        suggestedAction: '我谨慎靠近以太炉心外栅，观察调压阀上青铜符石的卡死角度与能量脉冲频率。',
        checkHint: '奥秘 / 工具熟练'
      },
      {
        id: 'sa_hs_helm',
        x: 1120,
        y: 394,
        title: '双舵罗盘与风向海图桌',
        icon: '🧭',
        desc: '罗盘指针狂乱旋转指向下方云洞，海图边缘注明了“风锚断链高度警告”。',
        suggestedAction: '我握稳主舵轮校准偏航角度，同时读出海图边缘的空域坐标警示。',
        checkHint: '敏捷 / 历史'
      }
    ],
    spawnPoints: [
      { x: 256, y: 384 },
      { x: 320, y: 384 },
      { x: 256, y: 448 },
      { x: 320, y: 448 }
    ]
  },
  {
    id: 'map_tavern_crossroads',
    title: '提灯者十字路口酒馆 · 炉火大厅与密窖',
    subtitle: '通用奇幻 / 自由跑团 · 吧台酒桶 / 丝绒包厢 / 地下密道台阶',
    rulesetHint: 'dnd5e-subset',
    themes: [],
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
    doors: [
      { id: 'tc_d_foyer', x1: 310, y1: 274, x2: 374, y2: 274, open: true, label: '玄关挡风木门' },
      { id: 'tc_d_pantry', x1: 492, y1: 548, x2: 544, y2: 548, open: false, locked: true, label: '地下酒窖活板门' },
      { id: 'tc_d_booth_sec', x1: 856, y1: 472, x2: 974, y2: 472, open: false, secret: true, label: '丝绒包厢暗帘门' }
    ],
    lights: [
      { id: 'tc_l1', x: 280, y: 408, range: 320, color: '#fb923c', intensity: 1.25 },
      { id: 'tc_l2', x: 642, y: 354, range: 290, color: '#fde68a', intensity: 1.0 },
      { id: 'tc_l3', x: 924, y: 562, range: 220, color: '#fbbf24', intensity: 0.95 },
      { id: 'tc_l4', x: 336, y: 180, range: 200, color: '#fcd34d', intensity: 0.95 }
    ],
    hotspots: [
      {
        id: 'tc_hs_bar',
        x: 420,
        y: 375,
        title: '酒保橡木吧台与委托木板',
        icon: '🍺',
        desc: '吧台铜钉柱上钉着三张悬赏羊皮纸，酒保眼神却有意无意飘向东南角落的丝绒包厢。',
        suggestedAction: '我走近酒馆吧台点一杯暖麦酒，顺便压低声音向酒保打听丝绒包厢客人的底细。',
        checkHint: '洞悉 / 游说'
      },
      {
        id: 'tc_hs_cellar',
        x: 520,
        y: 620,
        title: '地下密窖空酒桶与石阶',
        icon: '🪜',
        desc: '最深处一只假橡木酒桶后方透出潮湿冷风，石砖上留有新鲜的靴跟擦痕。',
        suggestedAction: '我轻轻敲击酒窖最内侧几只橡木桶分辨哪一只是空心的活动机关。',
        checkHint: '调查'
      }
    ],
    spawnPoints: [
      { x: 320, y: 192 },
      { x: 384, y: 224 },
      { x: 320, y: 320 },
      { x: 384, y: 320 }
    ]
  }
];

export function resolveBattlemapPreset(id?: string | null): BattlemapPreset | null {
  if (!id) return null;
  return BATTLEMAP_PRESETS.find((m) => m.id === id) ?? null;
}

export function recommendBattlemapForTheme(theme: SceneArtTheme): BattlemapPreset {
  return BATTLEMAP_PRESETS.find((m) => m.themes.includes(theme)) ?? BATTLEMAP_PRESETS[0];
}

export function sortBattlemapPresetsForTheme(theme: SceneArtTheme): BattlemapPreset[] {
  return [...BATTLEMAP_PRESETS].sort((a, b) => {
    const aMatch = a.themes.includes(theme) ? 0 : 1;
    const bMatch = b.themes.includes(theme) ? 0 : 1;
    return aMatch - bMatch;
  });
}
