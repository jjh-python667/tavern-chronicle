export interface RoomZone {
  id: string;
  locationId?: string;
  name: string;
  bounds: { x: number; y: number; width: number; height: number };
  hint: string;
  terrain?: string;
  tacticalNote?: string;
  lighting?: 'bright' | 'dim' | 'dark';
}
export const zones: Record<string, RoomZone[]> = {
  map_watchmaker_shop: [
    {
      id: 'zone_loc_watch_front',
      locationId: 'loc_watch_front',
      name: '钟表铺前厅',
      bounds: { x: 35, y: 50, width: 640, height: 690 },
      hint: '展柜绒垫 · 修理账簿 · 街门铜铃',
      terrain: '木柜半掩体 · 碎玻璃警戒区',
      tacticalNote: '柜台可提供半身掩体，临街门铃在有人进出时会发出清脆提示。',
      lighting: 'dim'
    },
    {
      id: 'zone_loc_watch_storage',
      locationId: 'loc_watch_storage',
      name: '老旧储藏室',
      bounds: { x: 710, y: 50, width: 480, height: 690 },
      hint: '后窗插销 · 货箱脚印 · 暗角木箱',
      terrain: '狭窄货道 · 高叠木箱遮蔽',
      tacticalNote: '木箱堆适合潜行埋伏或堵住后窗逃逸路线，光线极暗需注意照明。',
      lighting: 'dark'
    }
  ],
  map_dorm_404: [
    {
      id: 'zone_loc_guard_room',
      locationId: 'loc_guard_room',
      name: '一楼值班室',
      bounds: { x: 60, y: 48, width: 535, height: 245 },
      hint: '值班登记簿 · 搪瓷茶缸 · 备用钥匙墙',
      terrain: '玻璃窗瞭望口 · 单门易守',
      tacticalNote: '可透过值班窗口观察门厅与走廊动静，适合整备手电与急救物资。',
      lighting: 'dim'
    },
    {
      id: 'zone_loc_stairwell',
      locationId: 'loc_stairwell',
      name: '三楼至四楼消防楼梯',
      bounds: { x: 870, y: 46, width: 340, height: 250 },
      hint: '消防门踏板 · 应急指示灯 · 阶梯回声',
      terrain: '高低差转角 · 声学放大通道',
      tacticalNote: '金属步梯极易暴露脚步声，但拐角栏杆能有效阻挡直线视线与冲锋。',
      lighting: 'dark'
    },
    {
      id: 'zone_loc_room_404',
      locationId: 'loc_room_404',
      name: '404 声学隔离实验室',
      bounds: { x: 650, y: 42, width: 200, height: 256 },
      hint: '隔音棉接缝 · 改造示波器 · 隔音柜',
      terrain: '19Hz 共鸣场 · 实验台掩体',
      tacticalNote: '室内处于强低频共振区，贸然砸毁仪器会加剧畸变；调谐至 317Hz 可逆转局势。',
      lighting: 'dim'
    },
    {
      id: 'map_dorm_404_3',
      locationId: 'loc_dorm_breaker',
      name: '地下配电间',
      bounds: { x: 870, y: 520, width: 342, height: 209 },
      hint: '四楼专供闸刀 · 潮湿水泥地 · 备用电池箱',
      terrain: '高压回路 · 窄门瓶颈',
      tacticalNote: '切断四楼回路可迫使广播失声，但同时会让红灯走廊彻底陷入漆黑。',
      lighting: 'dark'
    },
    {
      id: 'map_dorm_404_4',
      locationId: 'loc_dorm_corridor',
      name: '四楼红灯走廊',
      bounds: { x: 164, y: 326, width: 982, height: 147 },
      hint: '频闪红灯 · 锈蚀铁皮柜 · 潮湿鞋印',
      terrain: '狭长直线走廊 · 储物柜盲区',
      tacticalNote: '直线视野长达十余米，铁皮柜后可藏身躲避巡查或突发异响。',
      lighting: 'dim'
    }
  ],
  map_celadon_pawnshop: [
    {
      id: 'zone_loc_cp_pier',
      locationId: 'loc_cp_pier',
      name: '青石烟雨码头',
      bounds: { x: 385, y: 410, width: 500, height: 316 },
      hint: '青石系缆柱 · 乌篷船篷 · 水位石碑',
      terrain: '湿滑石阶 · 河面迷雾遮蔽',
      tacticalNote: '雨夜青石湿滑，剧烈奔跑需留意失足；系缆柱与船篷可做隐蔽掩体。',
      lighting: 'dim'
    },
    {
      id: 'zone_loc_cp_hall',
      locationId: 'loc_cp_hall',
      name: '永安当铺大堂',
      bounds: { x: 55, y: 65, width: 280, height: 645 },
      hint: '典当高柜 · 紫檀算盘梁 · 赎当暗屉',
      terrain: '两米高柜隔断 · 栏栅视野',
      tacticalNote: '传统高柜天然分隔内外堂，隔栅交涉安全且便于观察暗屉机关。',
      lighting: 'bright'
    },
    {
      id: 'zone_loc_cp_stage',
      locationId: 'loc_cp_stage',
      name: '后院戏台回廊',
      bounds: { x: 370, y: 50, width: 535, height: 340 },
      hint: '戏台琵琶 · 回廊戏单 · 红灯笼檐',
      terrain: '高台制高点 · 柱廊回声',
      tacticalNote: '戏台高出地面半丈占据视野优势，两侧木柱利于迂回包抄。',
      lighting: 'dim'
    },
    {
      id: 'zone_loc_cp_vault',
      locationId: 'loc_cp_vault',
      name: '樟木地库暗室',
      bounds: { x: 945, y: 440, width: 300, height: 310 },
      hint: '七口樟木箱 · 莲花青瓷机括 · 暗渠水声',
      terrain: '浅水漫踝 · 重箱障碍',
      tacticalNote: '齐踝积水拖慢步伐，绕箱卡位并优先复位莲花机括可免去苦战。',
      lighting: 'dark'
    },
    {
      id: 'map_celadon_pawnshop_4',
      name: '东厢茶室',
      bounds: { x: 940, y: 62, width: 300, height: 350 },
      hint: '残温青瓷茶盏 · 雕花屏风 · 后巷侧门',
      terrain: '屏风隔断 · 侧翼逃生门',
      tacticalNote: '适合休整包扎或绕开大堂直插戏台侧翼，留意屏风后可能藏人。',
      lighting: 'dim'
    }
  ],
  map_sky_ark: [
    {
      id: 'zone_loc_sa_deck',
      locationId: 'loc_sa_deck',
      name: '「信风号」甲板栈桥',
      bounds: { x: 1030, y: 180, width: 210, height: 430 },
      hint: '双舵罗盘 · 桅索挂扣 · 船舷风帆',
      terrain: '高空侧风 · 桅杆索道',
      tacticalNote: '船舷外即千丈云海，借桅索摆荡可迅速跨越障碍抢占制高点。',
      lighting: 'bright'
    },
    {
      id: 'zone_loc_sa_bridge',
      locationId: 'loc_sa_bridge',
      name: '风车悬桥集市',
      bounds: { x: 378, y: 510, width: 610, height: 205 },
      hint: '悬桥风车 · 商贩秤台 · 黑市悬赏板',
      terrain: '摇晃索桥 · 摊棚半掩体',
      tacticalNote: '强阵风会令远程射击偏移，利用摊棚与石墩卡住桥面瓶颈极为有效。',
      lighting: 'bright'
    },
    {
      id: 'zone_loc_sa_observatory',
      locationId: 'loc_sa_observatory',
      name: '日晷星象天文台',
      bounds: { x: 58, y: 197, width: 403, height: 385 },
      hint: '日晷刻线 · 三层黄铜星盘 · 蓝图夹层',
      terrain: '环形石阶 · 折光棱镜阵',
      tacticalNote: '居高临下俯瞰全岛，旋转折光星盘可引导晚霞金线为锚室减压。',
      lighting: 'bright'
    },
    {
      id: 'zone_loc_sa_core',
      locationId: 'loc_sa_core',
      name: '风暴核心锚室',
      bounds: { x: 515, y: 287, width: 286, height: 213 },
      hint: '以太蓝晶簇 · 锚链绞盘 · 声纹门禁',
      terrain: '奥术磁暴场 · 金属通道',
      tacticalNote: '核心能量周期性脉动，先以口令解除守卫警戒再稳晶可避免硬拼。',
      lighting: 'dim'
    }
  ],
  map_acorn_bell: [
    {
      id: 'zone_loc_mb_square',
      locationId: 'loc_mb_square',
      name: '树根集市广场',
      bounds: { x: 745, y: 325, width: 470, height: 340 },
      hint: '蘑菇摊伞 · 面包炉台 · 空橡果钟架',
      terrain: '开阔广场 · 蘑菇伞掩护',
      tacticalNote: '镇民往来频繁适合打听风声，高大的蘑菇摊伞能遮挡空中视线。',
      lighting: 'bright'
    },
    {
      id: 'zone_loc_mb_mill',
      locationId: 'loc_mb_mill',
      name: '苔藓水车磨坊',
      bounds: { x: 131, y: 277, width: 278, height: 237 },
      hint: '水磨轮轴 · 苔藓水槽 · 面粉袋梯',
      terrain: '水声掩噪 · 旋转木轮',
      tacticalNote: '哗哗水车声天然掩盖脚步，极利于鼠骑士们潜行绕过侦察。',
      lighting: 'dim'
    },
    {
      id: 'zone_loc_mb_rafter',
      locationId: 'loc_mb_rafter',
      name: '发条齿轮阁楼',
      bounds: { x: 150, y: 80, width: 255, height: 180 },
      hint: '发条钥匙孔 · 阁楼横梁 · 蜂蜡工作台',
      terrain: '高空窄梁 · 运转铜齿轮',
      tacticalNote: '横梁狭小考验平衡，但顺着滑轮绳索可无声直达窗棂暗梯。',
      lighting: 'dim'
    },
    {
      id: 'zone_loc_mb_nest',
      locationId: 'loc_mb_nest',
      name: '钟楼猫头鹰旧巢',
      bounds: { x: 799, y: 55, width: 351, height: 245 },
      hint: '松针枝条 · 银白绒羽 · 橡果钟绳',
      terrain: '高噪音枯枝 · 沉睡巨兽领域',
      tacticalNote: '枯枝踩踏会惊醒猫头鹰领主！务必先塞蜂蜡消音或出示银坠示好。',
      lighting: 'dark'
    }
  ],
  map_fog_lighthouse: [
    {
      id: 'zone_loc_lh_dock',
      locationId: 'loc_lh_dock',
      name: '灰岬栈桥与驳船屋',
      bounds: { x: 455, y: 289, width: 485, height: 238 },
      hint: '栈桥缆桩 · 驳船屋浆架 · 油布航海日记',
      terrain: '狂风湿滑栈道 · 木屋避风角',
      tacticalNote: '海风呼啸降低听觉距离，驳船屋内可躲避浪涌并寻找工具补给。',
      lighting: 'dim'
    },
    {
      id: 'zone_loc_lh_watchroom',
      locationId: 'loc_lh_watchroom',
      name: '灯塔底层值班室',
      bounds: { x: 144, y: 363, width: 266, height: 163 },
      hint: '值班海图 · 灯油量尺 · 铜栓暗门',
      terrain: '厚石墙堡垒 · 螺旋阶梯口',
      tacticalNote: '厚重石墙能阻绝雾号低鸣，是全岛最稳固的防守与分析中枢。',
      lighting: 'bright'
    },
    {
      id: 'zone_loc_lh_lantern',
      locationId: 'loc_lh_lantern',
      name: '塔顶菲涅耳灯室',
      bounds: { x: 145, y: 204, width: 264, height: 150 },
      hint: '菲涅耳棱镜 · 青铜卡楔 · 塔顶转台',
      terrain: '360° 全景玻璃 · 强光折射源',
      tacticalNote: '拔除青铜楔重燃主灯后，金色光柱能驱散整片灰岬迷雾并压制暗影。',
      lighting: 'dim'
    },
    {
      id: 'zone_loc_lh_seacave',
      locationId: 'loc_lh_seacave',
      name: '潮汐海蚀洞',
      bounds: { x: 1020, y: 190, width: 242, height: 421 },
      hint: '潮线贝壳 · 七拍共鸣腔 · 盐晶古符',
      terrain: '涨潮险区 · 湿滑岩礁',
      tacticalNote: '大潮倒计时满格前必须撤离！堵住北侧止音阀可立刻削弱深海共鸣。',
      lighting: 'dark'
    }
  ],
  map_mist_train: [
    {
      id: 'zone_loc_dining_car',
      locationId: 'loc_dining_car',
      name: '三号暖气餐车',
      bounds: { x: 125, y: 290, width: 400, height: 234 },
      hint: '餐桌红茶 · 暖气铜阀 · 椅缝烫金旧票',
      terrain: '双排卡座掩体 · 狭窄过道',
      tacticalNote: '列车摇晃中卡座可借力稳住重心，也是向乘客打探旧闻的绝佳舞台。',
      lighting: 'bright'
    },
    {
      id: 'zone_loc_sleeper_car',
      locationId: 'loc_sleeper_car',
      name: '六号头等卧铺车厢',
      bounds: { x: 736, y: 285, width: 347, height: 240 },
      hint: '卧铺铜铃 · 结霜窗沿 · 暗格煤灰手印',
      terrain: '单侧窄廊 · 多门包厢盲区',
      tacticalNote: '包厢门扇密集极易躲藏或伏击，推门前建议先贴耳聆听动静。',
      lighting: 'dim'
    },
    {
      id: 'zone_loc_conductor_cabin',
      locationId: 'loc_conductor_cabin',
      name: '列车长调度室',
      bounds: { x: 541, y: 306, width: 179, height: 211 },
      hint: '调度电报 · 编组时刻簿 · 蒸汽气压表',
      terrain: '紧凑控台 · 双向门锁',
      tacticalNote: '掌握全车广播与气闸控制权，说服列车长能安全调取十年封存编组单。',
      lighting: 'bright'
    },
    {
      id: 'zone_loc_car_seven',
      locationId: 'loc_car_seven',
      name: '封锁的第七节车厢',
      bounds: { x: 1090, y: 290, width: 171, height: 235 },
      hint: '尾车封条 · 23:40 座钟 · 联结风挡',
      terrain: '冰霜低温区 · 晃动联结桥',
      tacticalNote: '寒气刺骨且回响强烈，拨正座钟或拉下紧急脱钩阀将决定列车结局。',
      lighting: 'dark'
    }
  ],
  map_starfall_academy: [
    {
      id: 'zone_loc_star_plaza',
      locationId: 'loc_star_plaza',
      name: '星坠学院 · 正门星辉广场',
      bounds: { x: 57, y: 60, width: 350, height: 650 },
      hint: '星辉喷泉 · 学院布告牌 · 浮雕石阶',
      terrain: '开阔石砖 · 喷泉环绕掩体',
      tacticalNote: '视野极佳利于远程法术与队形展开，星辉喷泉散发微弱奥术充能。',
      lighting: 'bright'
    },
    {
      id: 'zone_loc_alchemy_greenhouse',
      locationId: 'loc_alchemy_greenhouse',
      name: '月光炼金温室',
      bounds: { x: 850, y: 419, width: 373, height: 300 },
      hint: '枯萎星露花圃 · 炼金烧瓶 · 魔像花架',
      terrain: '繁密藤蔓遮蔽 · 易碎药剂台',
      tacticalNote: '藤蔓丛利于游荡者隐匿，注意避免火焰法术引燃架上的挥发炼金油。',
      lighting: 'dim'
    },
    {
      id: 'zone_loc_forbidden_gallery',
      locationId: 'loc_forbidden_gallery',
      name: '星象禁书廊',
      bounds: { x: 850, y: 64, width: 378, height: 315 },
      hint: '星象讲义台 · 禁书暗录 · 悬浮蜡烛',
      terrain: '高耸书架迷宫 · 静音结界',
      tacticalNote: '书架通道适合卡位隔断追兵，查阅借阅暗录可直指开启禁阵的真凶。',
      lighting: 'dim'
    },
    {
      id: 'zone_loc_clocktower_top',
      locationId: 'loc_clocktower_top',
      name: '秘法钟楼顶层',
      bounds: { x: 456, y: 197, width: 345, height: 453 },
      hint: '钟楼主轴 · 裂隙星盘 · 符石凹槽',
      terrain: '奥术引力乱流 · 环形窄廊',
      tacticalNote: '按「先水银后琥珀」顺序嵌入符石，能立刻闭合秘法裂隙终止异变。',
      lighting: 'dim'
    }
  ],
  map_blackwood_manor: [
    {
      id: 'zone_loc_foyer',
      locationId: 'loc_foyer',
      name: '庄园门厅',
      bounds: { x: 53, y: 65, width: 340, height: 674 },
      hint: '门厅挂钟 · 旋梯扶手 · 地毯灰烬',
      terrain: '高耸旋梯制高点 · 大理石地面',
      tacticalNote: '二楼旋梯平台可俯瞰整座门厅，地毯上的炉灰正指向书房与酒窖。',
      lighting: 'dim'
    },
    {
      id: 'zone_loc_study',
      locationId: 'loc_study',
      name: '二楼红木书房',
      bounds: { x: 435, y: 65, width: 395, height: 305 },
      hint: '壁炉灰烬 · 红木书桌暗格 · 橡木反锁门',
      terrain: '书柜遮蔽 · 单门易守',
      tacticalNote: '重木书桌可挡住正面冲撞，暗格与壁炉灰烬藏着仪式名单的核心铁证。',
      lighting: 'dim'
    },
    {
      id: 'map_blackwood_manor_2',
      locationId: 'loc_manor_banquet',
      name: '宴会厅',
      bounds: { x: 430, y: 412, width: 400, height: 315 },
      hint: '长条烛台餐桌 · 家族油画暗签 · 送菜升降梯',
      terrain: '长桌掩体 · 吊灯下方险区',
      tacticalNote: '长桌可迅速翻倒作掩体，墙角隐藏的旧送菜升降井直通地下酒窖！',
      lighting: 'dim'
    },
    {
      id: 'map_blackwood_manor_3',
      locationId: 'loc_manor_conservatory',
      name: '玻璃暖房',
      bounds: { x: 880, y: 60, width: 330, height: 670 },
      hint: '夜绽兰花架 · 沾墓土铁铲 · 酒窖铁锁门',
      terrain: '暴雨玻璃穹顶 · 繁茂花丛掩护',
      tacticalNote: '雷雨拍打玻璃掩盖声音，花丛利于隐蔽，北侧石阶直接通往酒窖墓穴。',
      lighting: 'dark'
    }
  ],
  map_greystone_ruins: [
    {
      id: 'zone_loc_ruins_gate',
      locationId: 'loc_ruins_gate',
      name: '太阳石碎石门楼',
      bounds: { x: 62, y: 117, width: 370, height: 545 },
      hint: '碎石拱门 · 营地泥地 · 朝西热风口',
      terrain: '碎石掩体 · 树冠狙击高点',
      tacticalNote: '哥布林哨兵常借石像鬼阴影放哨，走西侧热风口可巧妙绕开正面埋伏。',
      lighting: 'dim'
    },
    {
      id: 'zone_loc_rune_hall',
      locationId: 'loc_rune_hall',
      name: '矮人锻炉密室',
      bounds: { x: 915, y: 113, width: 315, height: 545 },
      hint: '锻炉风箱 · 四盏太阳石火盆 · 秘银暗门',
      terrain: '石柱掩体 · 机关石板陷阱',
      tacticalNote: '切忌蛮力撬祭坛！按「铁、火、泉」序点燃火盆即可无伤降下石棺屏障。',
      lighting: 'dark'
    },
    {
      id: 'map_greystone_ruins_2',
      locationId: 'loc_ruins_courtyard',
      name: '断柱中庭',
      bounds: { x: 460, y: 96, width: 400, height: 600 },
      hint: '倾倒矮人石柱 · 绊索警铃 · 灰岩护卫徽扣',
      terrain: '半掩体残柱群 · 绊索警戒线',
      tacticalNote: '残柱构成绝佳战术掩体网，但地面拉着哥布林骨铃绊索需先察觉拆除。',
      lighting: 'dim'
    }
  ],
  map_orpheus_liner: [
    {
      id: 'zone_loc_orp_salon',
      locationId: 'loc_orp_salon',
      name: '主甲板沙龙 · 迎新晚宴厅',
      bounds: { x: 50, y: 65, width: 350, height: 645 },
      hint: '23:59:60 航海时计 · 气动管口 · 广播扬声器',
      terrain: '红木圆桌群 · 德尔菲全覆盖监控',
      tacticalNote: '此处位于主脑严密监控下，任何公开讨论都会被德尔菲-99 听见。',
      lighting: 'bright'
    },
    {
      id: 'zone_loc_orp_bulkhead',
      locationId: 'loc_orp_bulkhead',
      name: '二层水密隔离走廊',
      bounds: { x: 439, y: 53, width: 361, height: 300 },
      hint: '厚重水密门框 · 气动管压表 · 门禁刷卡器',
      terrain: '钢铁瓶颈 · 跨轨传输枢纽',
      tacticalNote: '落锁的水密门分割两条轮回轨道，善用墙角气动传输管向另一轨递送关键物证！',
      lighting: 'dim'
    },
    {
      id: 'zone_loc_orp_infirmary',
      locationId: 'loc_orp_infirmary',
      name: '船舱医务与冷检室',
      bounds: { x: 437, y: 404, width: 254, height: 318 },
      hint: '不锈钢冷检台 · 医用冷柜 · 弹道物证袋',
      terrain: '低温无菌舱 · 金属器械架',
      tacticalNote: '可在此进行高精度法医比对触发底层物理校验，拆穿广播粉饰的谎言。',
      lighting: 'bright'
    },
    {
      id: 'zone_loc_orp_archives',
      locationId: 'loc_orp_archives',
      name: '船载中枢终端室',
      bounds: { x: 695, y: 394, width: 119, height: 325 },
      hint: '绿色 CRT 终端 · 纸带打孔机 · 通讯耳机',
      terrain: '窄小机柜间 · 电磁噪声区',
      tacticalNote: '使用机械打孔备忘卡留存离线纸质快照，德尔菲篡改日志时立刻报警！',
      lighting: 'dim'
    },
    {
      id: 'zone_loc_orp_observatory',
      locationId: 'loc_orp_observatory',
      name: '天球观测厅 · 逆向密室',
      bounds: { x: 838, y: 51, width: 383, height: 306 },
      hint: '内向外破损防弹窗 · 滚烫弹壳 · 天球仪',
      terrain: '30 分钟逆时场 · 玻璃穹顶',
      tacticalNote: '房间笼罩在逆时因果场中，四条互斥硬证将在矛盾连线板上直接拉响红线。',
      lighting: 'dim'
    },
    {
      id: 'zone_loc_orp_lower_engine',
      locationId: 'loc_orp_lower_engine',
      name: '底舱轮机与黑匣子锚室',
      bounds: { x: 831, y: 597, width: 215, height: 146 },
      hint: '停摆转速表 · 第 0 轮黑匣子 · 老轮机长',
      terrain: '高温管网掩体 · 强噪音盲区',
      tacticalNote: '低沉的机械余震掩护密谈，老轮机长掌握着二十年前第 0 轮的尘封录像。',
      lighting: 'dark'
    },
    {
      id: 'zone_loc_orp_breaker_3f',
      locationId: 'loc_orp_breaker_3f',
      name: '三楼配电箱检修间',
      bounds: { x: 835, y: 388, width: 383, height: 197 },
      hint: '德尔菲传感总闸 · 电路图纸 · 绝缘手套',
      terrain: '物理盲区开关 · 高压配电柜',
      tacticalNote: '拉下传感总闸即可开启「物理盲区频道」，背着 AI 主脑密谋终局反杀！',
      lighting: 'dark'
    },
    {
      id: 'zone_loc_orp_anchor_core',
      locationId: 'loc_orp_anchor_core',
      name: '闰秒锚点核心舱',
      bounds: { x: 1058, y: 604, width: 171, height: 135 },
      hint: '核心校时盘 · 锚点电磁线圈 · 终局控制台',
      terrain: '闰秒畸变中心 · 双轨同步台',
      tacticalNote: '四重终局的最终舞台——两条时间线同步落子才能永久锁死闰秒寄生体！',
      lighting: 'dark'
    }
  ],
  map_tavern_crossroads: [
    {
      id: 'map_tavern_crossroads_0',
      name: '酒馆玄关',
      bounds: { x: 65, y: 40, width: 410, height: 220 },
      hint: '悬赏告示板 · 雨衣木架 · 门廊铜灯',
      terrain: '双开重木门 · 告示板侧掩',
      tacticalNote: '冒险者接单碰头的门户，可先在此打量进出宾客是否携带武器。',
      lighting: 'dim'
    },
    {
      id: 'map_tavern_crossroads_1',
      name: '炉火大厅',
      bounds: { x: 60, y: 285, width: 400, height: 432 },
      hint: '石砌壁炉 · 圆木酒桌 · 吟游诗人矮台',
      terrain: '温暖火光核心 · 密集木桌掩体',
      tacticalNote: '酒馆最热闹的中心，翻倒橡木桌可瞬间构筑防线，壁炉火光驱散一切阴影。',
      lighting: 'bright'
    },
    {
      id: 'map_tavern_crossroads_2',
      name: '橡木吧台',
      bounds: { x: 486, y: 68, width: 327, height: 452 },
      hint: '黄铜麦酒龙头 · 账簿抽屉 · 老板暗藏短铳',
      terrain: '厚实橡木半掩体 · 高脚凳障碍',
      tacticalNote: '请酒馆老板喝一杯常能套出城中流言，吧台后方留有通往酒窖的暗阶。',
      lighting: 'bright'
    },
    {
      id: 'map_tavern_crossroads_3',
      name: '丝绒包厢',
      bounds: { x: 830, y: 57, width: 360, height: 395 },
      hint: '天鹅绒帷幔 · 密谈圆桌 · 后窗逃生口',
      terrain: '帷幔阻隔视线 · 私密谈判室',
      tacticalNote: '适合与神秘雇主暗中交易，隔帘偷听或翻窗脱身都极为便利。',
      lighting: 'dim'
    },
    {
      id: 'map_tavern_crossroads_4',
      name: '地下酒窖',
      bounds: { x: 487, y: 562, width: 666, height: 182 },
      hint: '陈年橡木酒桶 · 渗水砖墙 · 走私暗道',
      terrain: '重桶掩体阵 · 狭长暗道',
      tacticalNote: '酒桶可滚动制造混乱障碍，尽头松动砖墙背后连着城外旧暗渠。',
      lighting: 'dark'
    }
  ]
};
