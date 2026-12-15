import type { MapDoor, MapLight } from '@tavern/core';

// Keep preset door identities out of downloadable assets. The GM's setup
// command records the actual doors, so replay never depends on this catalog.
export const PRIVATE_LIGHTS: Record<string, MapLight[]> = {
  map_orpheus_liner: [{ id: 'orp_emergency_aux', label: '夹层旁路指示器', x: 705, y: 473, range: 142, color: '#acffd3', secret: true, enabled: false }],
  map_dorm_404: [{ id: 'd4_signal_aux', label: '隔音层检修灯', x: 480, y: 164, range: 120, color: '#fc9c89', secret: true, enabled: false }]
};

export const PRESET_DOORS: Record<string, MapDoor[]> = {
  map_orpheus_liner: [
    { id: 'orp_d_salon_corr', x1: 420, y1: 215, x2: 420, y2: 295, open: true, label: '沙龙防风门' },
    { id: 'orp_d_salon_inf', x1: 420, y1: 465, x2: 420, y2: 535, open: false, label: '医务室侧门' },
    { id: 'orp_d_obs_weld', x1: 820, y1: 210, x2: 820, y2: 300, open: false, locked: true, label: '观测厅焊死气密门' },
    { id: 'orp_d_breaker', x1: 820, y1: 500, x2: 820, y2: 580, open: false, locked: true, label: '配电室密码门' },
    { id: 'orp_d_conduit_sec', x1: 560, y1: 375, x2: 630, y2: 375, open: false, secret: true, label: '维修竖井暗格' }
  ],
  map_blackwood_manor: [
    { id: 'bm_d_study', x1: 410, y1: 210, x2: 410, y2: 285, open: false, label: '书房橡木门' },
    { id: 'bm_d_dining', x1: 410, y1: 515, x2: 410, y2: 595, open: true, label: '宴会厅双开大门' },
    { id: 'bm_d_conservatory', x1: 860, y1: 510, x2: 860, y2: 590, open: false, locked: true, label: '玻璃暖房铜锁门' },
    { id: 'bm_d_secret_safe', x1: 610, y1: 390, x2: 685, y2: 390, open: false, secret: true, label: '壁炉背面密门' }
  ],
  map_starfall_academy: [
    { id: 'sa2_d_gate', x1: 430, y1: 355, x2: 430, y2: 445, open: true, label: '钟楼拱形石门' },
    { id: 'sa2_d_library', x1: 830, y1: 220, x2: 830, y2: 295, open: false, locked: true, label: '秘法藏书室符文门' },
    { id: 'sa2_d_greenhouse', x1: 830, y1: 520, x2: 830, y2: 595, open: false, label: '草药温室玻璃门' },
    { id: 'sa2_d_rune_sec', x1: 605, y1: 175, x2: 685, y2: 175, open: false, secret: true, label: '星盘机关密室门' }
  ],
  map_watchmaker_shop: [
    { id: 'ws_d_partition', x1: 690, y1: 355, x2: 690, y2: 440, open: false, label: '前店后仓木门' },
    { id: 'ws_d_alley', x1: 1210, y1: 520, x2: 1210, y2: 600, open: false, locked: true, label: '后巷铁门' },
    { id: 'ws_d_floor_sec', x1: 500, y1: 565, x2: 575, y2: 565, open: false, secret: true, label: '地板暗格夹层' }
  ],
  map_dorm_404: [
    { id: 'dorm_404_side', x1: 940, y1: 312, x2: 1010, y2: 312, open: false, label: '楼梯防火门' },
    { id: 'd4_d_404', x1: 706, y1: 312, x2: 766, y2: 312, open: false, locked: true, label: '404 声学实验室铁门' },
    { id: 'd4_d_bot', x1: 694, y1: 492, x2: 758, y2: 492, open: true, label: '南侧器材室门' }
  ],
  map_celadon_pawnshop: [
    { id: 'cp_d_hall_n', x1: 356, y1: 248, x2: 356, y2: 326, open: true, label: '当铺正门屏风' },
    { id: 'cp_d_vault', x1: 924, y1: 522, x2: 924, y2: 598, open: false, locked: true, label: '樟木地库铜锁门' },
    { id: 'cp_d_secret_altar', x1: 1126, y1: 536, x2: 1210, y2: 536, open: false, secret: true, label: '当柜后神龛暗门' }
  ],
  map_greystone_ruins: [
    { id: 'gs_d_west_gate', x1: 438, y1: 318, x2: 438, y2: 472, open: true, label: '残破石拱正门' },
    { id: 'gs_d_altar_n', x1: 896, y1: 170, x2: 896, y2: 255, open: false, label: '北侧祭坛石门' },
    { id: 'gs_d_altar_s', x1: 896, y1: 538, x2: 896, y2: 618, open: false, locked: true, label: '神龛锁链铁门' }
  ],
  map_mist_train: [
    { id: 'mist_train_side', x1: 1084, y1: 390, x2: 1084, y2: 462, open: false, label: '卧铺折叠门' },
    { id: 'mt_d_vestibule', x1: 540, y1: 365, x2: 540, y2: 446, open: false, label: '餐车连廊风挡门' },
    { id: 'mt_d_sleeper', x1: 722, y1: 365, x2: 722, y2: 446, open: false, locked: true, label: '卧铺车厢检票门' }
  ],
  map_fog_lighthouse: [
    { id: 'fog_lighthouse_side', x1: 152, y1: 274, x2: 118, y2: 368, open: false, label: '塔西卸货门' },
    { id: 'fl_d_tower_gate', x1: 424, y1: 360, x2: 424, y2: 432, open: true, label: '灯塔底室厚铁门' },
    { id: 'fl_d_cave_grate', x1: 1014, y1: 360, x2: 1004, y2: 540, open: false, locked: true, label: '海蚀洞防潮铁栅门' }
  ],
  map_acorn_bell: [
    { id: 'acorn_bell_side', x1: 196, y1: 502, x2: 312, y2: 508, open: false, label: '磨坊水闸' },
    { id: 'ab_d_mill_door', x1: 416, y1: 278, x2: 432, y2: 356, open: true, label: '橡木水车磨坊门' }
  ],
  map_sky_ark: [
    { id: 'sky_ark_side', x1: 786, y1: 294, x2: 786, y2: 492, open: false, label: '炉舱东闸' },
    { id: 'sa_d_core_l', x1: 520, y1: 294, x2: 520, y2: 492, open: false, locked: true, label: '以太核心舱防爆门' },
    { id: 'sa_d_stern', x1: 1022, y1: 310, x2: 1022, y2: 486, open: true, label: '舵楼舱室对开门' }
  ],
  map_tavern_crossroads: [
    { id: 'tc_d_foyer', x1: 310, y1: 274, x2: 374, y2: 274, open: true, label: '玄关挡风木门' },
    { id: 'tc_d_pantry', x1: 492, y1: 548, x2: 544, y2: 548, open: false, locked: true, label: '地下酒窖活板门' },
    { id: 'tc_d_booth_sec', x1: 856, y1: 472, x2: 974, y2: 472, open: false, secret: true, label: '丝绒包厢暗帘门' }
  ]
};
