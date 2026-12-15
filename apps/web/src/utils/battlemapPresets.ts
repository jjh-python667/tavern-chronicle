import { zones, type RoomZone } from './battleZones';
import type { MapLight, MapPoint, MapWall } from '@tavern/core';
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
  zones: RoomZone[];
  walls: MapWall[];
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
    zones: zones.map_orpheus_liner,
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
    lights: [
      { id: 'orp_l1', x: 240, y: 320, label: '沙龙主灯', range: 300, color: '#fbbf24', intensity: 1.1 },
      { id: 'orp_l2', x: 620, y: 230, label: '走廊壁灯', range: 260, color: '#f8fafc', intensity: 0.95 },
      { id: 'orp_l3', x: 1015, y: 280, label: '观测厅星光', range: 280, color: '#7dd3fc', intensity: 1.0 },
      { id: 'orp_l4', x: 1020, y: 605, label: '配电箱断路器', range: 220, color: '#38bdf8', intensity: 1.15 }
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
        desc: '台面泛着冷光，一旁摆着盖布和金属托盘。',
        suggestedAction: '我戴上手套检查冷检台和托盘上的痕迹。',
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
    zones: zones.map_blackwood_manor,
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
    lights: [
      { id: 'bm_l1', x: 240, y: 380, label: '门厅吊灯', range: 280, color: '#fbbf24', intensity: 1.1 },
      { id: 'bm_l2', x: 630, y: 230, label: '书房壁炉', range: 260, color: '#fb923c', intensity: 1.05 },
      { id: 'bm_l3', x: 635, y: 550, label: '宴会厅烛台', range: 290, color: '#fde68a', intensity: 1.1 },
      { id: 'bm_l4', x: 1035, y: 380, label: '暖房月灯', range: 280, color: '#93c5fd', intensity: 0.85 }
    ],
    hotspots: [
      { id: 'detail_1_0', x: 630, y: 585, title: '宴会长桌', icon: '✧',
        desc: '侧光掠过宴会长桌，边缘的纹理格外清晰。', suggestedAction: '我靠近宴会长桌，仔细寻找近期使用留下的痕迹。' },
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
        desc: '铁栅外积着灰白的纸屑。',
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
    zones: zones.map_starfall_academy,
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
    lights: [
      { id: 'sa2_l1', x: 245, y: 390, label: '星泉荧光', range: 300, color: '#60a5fa', intensity: 1.15 },
      { id: 'sa2_l2', x: 630, y: 400, label: '星盘晶核', range: 320, color: '#fcd34d', intensity: 1.2 },
      { id: 'sa2_l3', x: 1020, y: 245, label: '书库符灯', range: 250, color: '#c084fc', intensity: 1.05 },
      { id: 'sa2_l4', x: 1020, y: 560, label: '温室叶灯', range: 250, color: '#4ade80', intensity: 1.0 }
    ],
    hotspots: [
      { id: 'detail_2_0', x: 1020, y: 577, title: '温室药圃', icon: '✧',
        desc: '侧光掠过温室药圃，边缘的纹理格外清晰。', suggestedAction: '我靠近温室药圃，仔细寻找近期使用留下的痕迹。' },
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
    zones: zones.map_watchmaker_shop,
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
    lights: [
      { id: 'ws_l1', x: 310, y: 340, label: '柜台吊灯', range: 320, color: '#fbbf24', intensity: 1.2 },
      { id: 'ws_l2', x: 520, y: 430, label: '工作台绿灯', range: 240, color: '#fde68a', intensity: 0.95 },
      { id: 'ws_l3', x: 960, y: 390, label: '后仓油灯', range: 230, color: '#94a3b8', intensity: 0.8 }
    ],
    hotspots: [
      { id: 'detail_3_0', x: 963, y: 252, title: '木箱封签', icon: '✧',
        desc: '侧光掠过木箱封签，边缘的纹理格外清晰。', suggestedAction: '我靠近木箱封签，仔细寻找近期使用留下的痕迹。' },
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
    zones: zones.map_dorm_404,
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
      { id: 'd4_corr_top_r', points: [{ x: 766, y: 312 }, { x: 940, y: 312 }] },
      { id: 'd4_corr_top_r_end', points: [{ x: 1010, y: 312 }, { x: 1138, y: 312 }] },
      { id: 'd4_corr_bot_l', points: [{ x: 342, y: 492 }, { x: 694, y: 492 }] },
      { id: 'd4_corr_bot_r', points: [{ x: 758, y: 492 }, { x: 1132, y: 492 }] },
      { id: 'd4_stair_div', points: [{ x: 856, y: 24 }, { x: 856, y: 274 }] },
      { id: 'd4_mid_div', points: [{ x: 644, y: 24 }, { x: 644, y: 266 }] },
      { id: 'd4_bot_div', points: [{ x: 648, y: 500 }, { x: 648, y: 774 }] }
    ],
    lights: [
      { id: 'd4_l1', x: 822, y: 368, label: '四楼配电闸·应急红灯', range: 260, color: '#f87171', intensity: 1.15 },
      { id: 'd4_l2', x: 1164, y: 632, label: '配电间照明', range: 200, color: '#93c5fd', intensity: 1.0 },
      { id: 'd4_l3', x: 240, y: 180, label: '值班台灯', range: 220, color: '#94a3b8', intensity: 0.75 }
    ],
    hotspots: [
      { id: 'detail_4_0', x: 933, y: 420, title: '走廊红灯', icon: '✧',
        desc: '侧光掠过走廊红灯，边缘的纹理格外清晰。', suggestedAction: '我靠近走廊红灯，仔细寻找近期使用留下的痕迹。' },
      {
        id: 'd4_hs_door',
        x: 640,
        y: 363,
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
        desc: '台灯照着一本摊开的值班登记簿。',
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
    zones: zones.map_celadon_pawnshop,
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
    lights: [
      { id: 'cp_l1', x: 196, y: 300, label: '当铺灯笼', range: 260, color: '#fbbf24', intensity: 1.1 },
      { id: 'cp_l2', x: 196, y: 492, label: '账房灯', range: 240, color: '#f59e0b', intensity: 1.05 },
      { id: 'cp_l3', x: 1104, y: 658, label: '地库油灯', range: 220, color: '#fbbf24', intensity: 1.0 }
    ],
    hotspots: [
      { id: 'detail_5_0', x: 1030, y: 203, title: '东厢戏服', icon: '✧',
        desc: '侧光掠过东厢戏服，边缘的纹理格外清晰。', suggestedAction: '我靠近东厢戏服，仔细寻找近期使用留下的痕迹。' },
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
    zones: zones.map_greystone_ruins,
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
      { id: 'gs_l1', x: 826, y: 620, label: '哥布林营火', range: 320, color: '#fb923c', intensity: 1.25 },
      { id: 'gs_l2', x: 1084, y: 400, label: '太阳石棱镜', range: 230, color: '#fde68a', intensity: 0.85 }
    ],
    hotspots: [
      { id: 'detail_6_0', x: 302, y: 240, title: '林间路标', icon: '✧',
        desc: '侧光掠过林间路标，边缘的纹理格外清晰。', suggestedAction: '我靠近林间路标，仔细寻找近期使用留下的痕迹。' },
      { id: 'detail_6_1', x: 638, y: 345, title: '断柱铭文', icon: '✧',
        desc: '侧光掠过断柱铭文，边缘的纹理格外清晰。', suggestedAction: '我靠近断柱铭文，仔细寻找近期使用留下的痕迹。' },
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
    zones: zones.map_mist_train,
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
      { id: 'mt_c3', points: [{ x: 1084, y: 356 }, { x: 1084, y: 390 }] },
      { id: 'mt_c3_end', points: [{ x: 1084, y: 462 }, { x: 1084, y: 542 }] },
      { id: 'mt_c4', points: [{ x: 1188, y: 356 }, { x: 1188, y: 542 }] }
    ],
    lights: [
      { id: 'mt_l1', x: 210, y: 406, label: '餐桌煤气灯', range: 260, color: '#fbbf24', intensity: 1.1 },
      { id: 'mt_l2', x: 430, y: 406, label: '风挡灯', range: 260, color: '#fbbf24', intensity: 1.1 },
      { id: 'mt_l3', x: 954, y: 420, label: '卧铺阅读灯', range: 230, color: '#f59e0b', intensity: 1.0 },
      { id: 'mt_l4', x: 1140, y: 420, label: '车尾信号灯', range: 220, color: '#f59e0b', intensity: 1.0 }
    ],
    hotspots: [
      { id: 'detail_7_0', x: 205, y: 308, title: '餐车暖气', icon: '✧',
        desc: '侧光掠过餐车暖气，边缘的纹理格外清晰。', suggestedAction: '我靠近餐车暖气，仔细寻找近期使用留下的痕迹。' },
      { id: 'detail_7_1', x: 1146, y: 453, title: '尾车行李架', icon: '✧',
        desc: '侧光掠过尾车行李架，边缘的纹理格外清晰。', suggestedAction: '我靠近尾车行李架，仔细寻找近期使用留下的痕迹。' },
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
        x: 1012,
        y: 465,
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
    zones: zones.map_fog_lighthouse,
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
        id: 'fl_tower_n', points: [{ x: 424, y: 360 }, { x: 402, y: 278 }, { x: 332, y: 222 }, { x: 238, y: 218 }, { x: 152, y: 274 }] },
      { id: 'fl_tower_n_end', points: [{ x: 118, y: 368 }, { x: 138, y: 472 }, { x: 214, y: 546 }, { x: 318, y: 556 }, { x: 400, y: 500 }, { x: 424, y: 432 }]
      },
      { id: 'fl_cave_top', points: [{ x: 1014, y: 360 }, { x: 1084, y: 170 }, { x: 1244, y: 158 }] },
      { id: 'fl_cave_bot', points: [{ x: 1004, y: 540 }, { x: 1160, y: 632 }, { x: 1266, y: 632 }] }
    ],
    lights: [
      { id: 'fl_l1', x: 276, y: 408, label: '菲涅耳灯室主光束', range: 320, color: '#fbbf24', intensity: 1.2 },
      { id: 'fl_l2', x: 1204, y: 256, label: '潮洞马灯', range: 260, color: '#f59e0b', intensity: 1.1 }
    ],
    hotspots: [
      { id: 'detail_8_0', x: 635, y: 391, title: '栈桥系缆桩', icon: '✧',
        desc: '侧光掠过栈桥系缆桩，边缘的纹理格外清晰。', suggestedAction: '我靠近栈桥系缆桩，仔细寻找近期使用留下的痕迹。' },
      { id: 'detail_8_1', x: 282, y: 249, title: '塔室旋梯', icon: '✧',
        desc: '侧光掠过塔室旋梯，边缘的纹理格外清晰。', suggestedAction: '我靠近塔室旋梯，仔细寻找近期使用留下的痕迹。' },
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
    zones: zones.map_acorn_bell,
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
        id: 'ab_mill_arc', points: [{ x: 416, y: 278 }, { x: 362, y: 204 }, { x: 268, y: 176 }, { x: 162, y: 208 }, { x: 110, y: 300 }, { x: 118, y: 418 }, { x: 196, y: 502 }] },
      { id: 'ab_mill_arc_end', points: [{ x: 312, y: 508 }, { x: 404, y: 446 }, { x: 432, y: 356 }]
      }
    ],
    lights: [
      { id: 'ab_l1', x: 280, y: 344, label: '水车灯', range: 280, color: '#fde047', intensity: 1.15 },
      { id: 'ab_l2', x: 646, y: 210, label: '集市荧果', range: 240, color: '#fef08a', intensity: 1.0 },
      { id: 'ab_l3', x: 836, y: 468, label: '摊位提灯', range: 260, color: '#fde047', intensity: 1.1 },
      { id: 'ab_l4', x: 1020, y: 418, label: '树根琥珀灯', range: 250, color: '#facc15', intensity: 1.05 }
    ],
    hotspots: [
      { id: 'detail_9_0', x: 580, y: 260, title: '木桥绳结', icon: '✧',
        desc: '侧光掠过木桥绳结，边缘的纹理格外清晰。', suggestedAction: '我靠近木桥绳结，仔细寻找近期使用留下的痕迹。' },
      { id: 'detail_9_1', x: 1050, y: 324, title: '橡果货架', icon: '✧',
        desc: '侧光掠过橡果货架，边缘的纹理格外清晰。', suggestedAction: '我靠近橡果货架，仔细寻找近期使用留下的痕迹。' },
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
        desc: '松果账本上还留有蜂蜜墨水的香气。',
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
    zones: zones.map_sky_ark,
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
      { id: 'sa_l1', x: 664, y: 394, label: '以太水晶炉心稳压光', range: 360, color: '#67e8f9', intensity: 1.3 },
      { id: 'sa_l2', x: 222, y: 394, label: '星盘投射灯', range: 290, color: '#fcd34d', intensity: 1.15 },
      { id: 'sa_l3', x: 1124, y: 394, label: '舵楼照明', range: 240, color: '#fbbf24', intensity: 1.0 }
    ],
    hotspots: [
      { id: 'detail_10_0', x: 172, y: 370, title: '艏楼星盘', icon: '✧',
        desc: '侧光掠过艏楼星盘，边缘的纹理格外清晰。', suggestedAction: '我靠近艏楼星盘，仔细寻找近期使用留下的痕迹。' },
      { id: 'detail_10_1', x: 890, y: 390, title: '甲板锚索', icon: '✧',
        desc: '侧光掠过甲板锚索，边缘的纹理格外清晰。', suggestedAction: '我靠近甲板锚索，仔细寻找近期使用留下的痕迹。' },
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
    zones: zones.map_tavern_crossroads,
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
    lights: [
      { id: 'tc_l1', x: 280, y: 408, label: '大厅炉火', range: 320, color: '#fb923c', intensity: 1.25 },
      { id: 'tc_l2', x: 642, y: 354, label: '吧台提灯', range: 290, color: '#fde68a', intensity: 1.0 },
      { id: 'tc_l3', x: 924, y: 562, label: '窖藏油灯', range: 220, color: '#fbbf24', intensity: 0.95 },
      { id: 'tc_l4', x: 336, y: 180, label: '玄关灯', range: 200, color: '#fcd34d', intensity: 0.95 }
    ],
    hotspots: [
      { id: 'detail_11_0', x: 686, y: 315, title: '委托木板', icon: '✧',
        desc: '侧光掠过委托木板，边缘的纹理格外清晰。', suggestedAction: '我靠近委托木板，仔细寻找近期使用留下的痕迹。' },
      { id: 'detail_11_1', x: 935, y: 310, title: '包厢账单', icon: '✧',
        desc: '侧光掠过包厢账单，边缘的纹理格外清晰。', suggestedAction: '我靠近包厢账单，仔细寻找近期使用留下的痕迹。' },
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
        desc: '旧橡木桶整齐地排在潮湿的石阶旁。',
        suggestedAction: '我轻轻敲击酒窖最内侧几只橡木桶，辨认回音。',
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
