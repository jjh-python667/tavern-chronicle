import type { SceneArtTheme } from './sceneTheme';

export interface SceneHotspot {
  id: string;
  xPct: number;
  yPct: number;
  title: string;
  icon: string;
  flavor: string;
  actionDraft: string;
  checkHint?: string;
  secret?: boolean;
  unlockClueId?: string;
}

const THEME_HOTSPOTS: Record<SceneArtTheme, SceneHotspot[]> = {
  tutorial: [
    {
      id: 'sh_tut_case',
      xPct: 30,
      yPct: 58,
      title: '碎裂星铜展柜',
      icon: '⌚',
      flavor: '天鹅绒表垫划破一角，细碎的金色星铜粉末一路延伸向后仓门缝。',
      actionDraft: '我凑近碎裂的星铜展柜，用放大镜查看玻璃破口方向与落在地面的金色粉末。',
      checkHint: '侦查 / 追踪'
    },
    {
      id: 'sh_tut_desk',
      xPct: 68,
      yPct: 48,
      title: '未写完的修理账单',
      icon: '🖋️',
      flavor: '黄铜台灯下摊开当天的收表记录，墨迹边缘涂着匆忙划掉的时间标记。',
      actionDraft: '我翻看老钟表匠工作台上的修理登记单，查清星铜怀表昨晚交到谁手里。',
      checkHint: '图书馆使用 / 侦查'
    },
    {
      id: 'sh_tut_door',
      xPct: 84,
      yPct: 64,
      title: '泥水脚印与后窗缝',
      icon: '👣',
      flavor: '雨夜潮气顺着半掩窗格钻进屋来，窗台夹住一丝带着松烟味的纤维。',
      actionDraft: '我顺着泥泞脚印走向后仓窗边，采集窗框边缘留下的衣物纤维。',
      checkHint: '侦查'
    }
  ],
  campus: [
    {
      id: 'sh_cam_redlight',
      xPct: 24,
      yPct: 42,
      title: '频闪应急灯牌',
      icon: '🚨',
      flavor: '红光每次闪烁两秒便停顿半拍，走廊尽头的旧瓷砖墙泛出冷青水雾。',
      actionDraft: '我借着红色应急灯的间隙观察 404 走廊地面水渍和墙角鞋印。',
      checkHint: '侦查'
    },
    {
      id: 'sh_cam_404door',
      xPct: 55,
      yPct: 55,
      title: '反锁的 404 门牌',
      icon: '🚪',
      flavor: '黄铜门锁冰冷刺骨，贴近木板能听见门内共振音响持续低沉嗡鸣。',
      actionDraft: '我伏在 404 室门板上倾听室内动静，并试探门锁是否有松动余地。',
      checkHint: '聆听 / 锁匠'
    },
    {
      id: 'sh_cam_breaker',
      xPct: 81,
      yPct: 46,
      title: '楼梯口跳闸电箱',
      icon: '⚡',
      flavor: '四楼配电箱门虚掩，总闸推杆被人为用绝缘胶布逆向绑住。',
      actionDraft: '我打开配电箱检查四楼各回路的跳闸状态，判断断电究竟是故障还是蓄意为之。',
      checkHint: '电气维修'
    }
  ],
  train: [
    {
      id: 'sh_trn_tea',
      xPct: 33,
      yPct: 62,
      title: '晃动的伯爵红茶',
      icon: '☕',
      flavor: '餐车白桌布上的银质茶壶仍在细微震颤，座位留有一份折角的车务电报。',
      actionDraft: '我拿起餐车空座上的电报残页，并察看对面乘客离开前是否落下了物件。',
      checkHint: '侦查 / 图书馆使用'
    },
    {
      id: 'sh_trn_window',
      xPct: 60,
      yPct: 36,
      title: '结霜车窗倒影',
      icon: '❄️',
      flavor: '车外风雪呼啸拍打玻璃，冰花缝隙外隐约掠过一道紧贴车顶的黑影。',
      actionDraft: '我贴着结霜车窗向外张望暴风雪中的车厢顶部，留意雪地或铁轨旁的异样。',
      checkHint: '侦查'
    },
    {
      id: 'sh_trn_bell',
      xPct: 83,
      yPct: 52,
      title: '包厢连廊铜铃门',
      icon: '🛎️',
      flavor: '包厢门环挂着涂黑铜铃，风挡外寒风灌入却偏偏没有吹响铃舌。',
      actionDraft: '我检查包厢门环上的黑漆铜铃，确认门锁是否从另一侧用暗闩顶死。',
      checkHint: '神秘学 / 侦查'
    }
  ],
  lighthouse: [
    {
      id: 'sh_lgt_lens',
      xPct: 48,
      yPct: 35,
      title: '菲涅耳旋转晶体棱镜',
      icon: '🔦',
      flavor: '巨大玻璃棱镜光束正扫过漆黑礁石海面，齿环内却夹着半片濡湿羊皮纸。',
      actionDraft: '我攀上灯室检修梯停转副齿环，取出夹在晶体底座里的濡湿字条。',
      checkHint: '机械维修 / 攀爬'
    },
    {
      id: 'sh_lgt_log',
      xPct: 24,
      yPct: 64,
      title: '打湿的值班海图桌',
      icon: '🗺️',
      flavor: '航海图正中央被红墨水划出连续三夜“船只无灯靠岸”的经纬标记。',
      actionDraft: '我比对值班日志与海图上的涨落潮时间，推算潮洞石门露出的窗口期。',
      checkHint: '导航 / 侦查'
    },
    {
      id: 'sh_lgt_cliff',
      xPct: 82,
      yPct: 56,
      title: '崖壁绳梯与海风声',
      icon: '🌊',
      flavor: '石窗外海雾深处仿佛有人声伴随木桨拍水声，潮洞方向透出微弱提灯光。',
      actionDraft: '我探身到防风石栏边聆听海蚀洞方向的桨声与人语，确认礁下艇只数量。',
      checkHint: '聆听 / 侦查'
    }
  ],
  acorn_bell: [
    {
      id: 'sh_aco_wheel',
      xPct: 29,
      yPct: 52,
      title: '生苔的黄铜水车齿轮',
      icon: '⚙️',
      flavor: '水车发条咯吱打滑，齿牙间夹住一片沾有蜜蜡香气的银灰色羽毛。',
      actionDraft: '我爬到磨坊水车边检查卡住齿轮的灰羽，并嗅闻其上残留的气味线索。',
      checkHint: '自然 / 调查'
    },
    {
      id: 'sh_aco_lantern',
      xPct: 62,
      yPct: 42,
      title: '萤火琉璃提灯柱',
      icon: '🏮',
      flavor: '鹅卵石木桥边的萤火玻璃灯亮着暖黄微光，柱脚刻有鼠堡驿兵联络暗号。',
      actionDraft: '我蹲在萤火灯柱下拂去青苔，辨识上面新刻的集市暗号与箭矢指路。',
      checkHint: '察觉 / 历史'
    },
    {
      id: 'sh_aco_crate',
      xPct: 82,
      yPct: 64,
      title: '橡果粉货篓',
      icon: '🌰',
      flavor: '未封口的松木货篓倒在一旁，地面白粉里印着一串分叉的小爪印。',
      actionDraft: '我蹲下观察面粉上的小爪印尺寸与步幅，顺着足迹查看去往何处。',
      checkHint: '生存 / 调查'
    }
  ],
  celadon_town: [
    {
      id: 'sh_cel_counter',
      xPct: 28,
      yPct: 56,
      title: '青瓷当铺老柜台',
      icon: '🏮',
      flavor: '算盘珠乱成一片，柜面镇纸下露出半张印有“永安当”乙亥年红印的死当契。',
      actionDraft: '我拂开算盘查看镇纸压着的红印当契日期与暗记花押。',
      checkHint: '会计 / 侦查'
    },
    {
      id: 'sh_cel_rain',
      xPct: 56,
      yPct: 44,
      title: '青石巷檐雨灯笼',
      icon: '☂️',
      flavor: '雨幕映出青石板积水涟漪，远端戏台长廊尽头隐约飘过一丝沉水香。',
      actionDraft: '我举伞查看青石板雨水冲刷后露出的一行新鲜车辙与落粉痕迹。',
      checkHint: '侦查 / 追踪'
    },
    {
      id: 'sh_cel_vase',
      xPct: 80,
      yPct: 60,
      title: '带裂纹的釉里红瓷瓶',
      icon: '🏺',
      flavor: '瓷瓶釉面裂出细密冰纹，瓶口隐约封着一道浸过水银的旧黄纸条。',
      actionDraft: '我打着手电细看釉里红瓷瓶口封纸上的朱砂符文，并不急着直接揭开。',
      checkHint: '神秘学 / 考古学'
    }
  ],
  sky_ark: [
    {
      id: 'sh_sky_helm',
      xPct: 30,
      yPct: 50,
      title: '黄铜日晷主星盘',
      icon: '🧭',
      flavor: '三层镀金星环正在云海暮光里自转，底座指针偏离了航线刻度整整十二度。',
      actionDraft: '我查看浮空星象仪底座的风压刻度，比对主舵罗盘为何发生十二度磁偏。',
      checkHint: '奥秘 / 察觉'
    },
    {
      id: 'sh_sky_prop',
      xPct: 62,
      yPct: 42,
      title: '信风号魔导螺旋桨索',
      icon: '⛵',
      flavor: '悬垂铜链外侧结满风晶冰霜，连接引擎舱的以太铜管正发出不稳定蜂鸣。',
      actionDraft: '我抓稳护栏查看以太稳压阀与铜管接口处的风晶结霜异常。',
      checkHint: '敏捷 / 工具熟练'
    },
    {
      id: 'sh_sky_chart',
      xPct: 82,
      yPct: 60,
      title: '残破浮空城石碑',
      icon: '🗿',
      flavor: '观测台角落矗立的古老石碑已被风蚀，底部却亮起一道新激活的以太纹路。',
      actionDraft: '我拂去观测石碑底座灰尘，解读发光以太纹路与古空岛文献的联系。',
      checkHint: '历史 / 奥秘'
    }
  ],
  dnd_ruins: [
    {
      id: 'sh_rui_arch',
      xPct: 32,
      yPct: 46,
      title: '太阳石古铭文拱门',
      icon: '🪨',
      flavor: '青苔覆盖的矮人石拱刻满战锤与烈日纹章，门柱旁嵌着一截熄灭不久的树脂火把。',
      actionDraft: '我先戒备观察拱门石柱后的盲区，顺便摸一摸火把炭灰判断离去时间。',
      checkHint: '生存 / 察觉'
    },
    {
      id: 'sh_rui_fire',
      xPct: 58,
      yPct: 64,
      title: '中庭余烬与拖痕',
      icon: '🔥',
      flavor: '石阶旁踩烂了一张粗麻旅人行囊，几步外岩石缝隙里闪着一只铁盾徽记反光。',
      actionDraft: '我放轻脚步检查散落的旅人行囊与岩石缝隙里的反光金属物。',
      checkHint: '隐匿 / 调查'
    },
    {
      id: 'sh_rui_gargoyle',
      xPct: 81,
      yPct: 38,
      title: '断柱上的石像鬼雕像',
      icon: '🦅',
      flavor: '暮色下风化石雕的爪底似乎扣着某种机关卡榫，眼神俯瞰整个中庭通道。',
      actionDraft: '我站在掩体后仔细观察断柱上方石像鬼雕像是否连接了落石或箭矢陷阱。',
      checkHint: '察觉 / 调查'
    }
  ],
  dnd_academy: [
    {
      id: 'sh_aca_clock',
      xPct: 34,
      yPct: 38,
      title: '悬空秘法钟楼星盘',
      icon: '🔭',
      flavor: '广场上空旋转的镀金星盘少了一枚东南角楔晶，导致钟声永远停在半夜前夕。',
      actionDraft: '我抬头细看钟楼星盘东南角空缺的嵌槽形状，推算对应魔导晶石材质。',
      checkHint: '奥秘 / 察觉'
    },
    {
      id: 'sh_aca_puddle',
      xPct: 62,
      yPct: 64,
      title: '广场蓝宝石反光石砖',
      icon: '💎',
      flavor: '雨后湿砖隐约倒映出一道非自然星线，墙脚散落半片烧焦羊皮卷。',
      actionDraft: '我蹲身检查石砖积水中折射出的异常法阵路径，拾起湿润焦纸角。',
      checkHint: '奥秘 / 调查'
    },
    {
      id: 'sh_aca_towerdoor',
      xPct: 83,
      yPct: 50,
      title: '藏书室铁栅封印锁',
      icon: '🔐',
      flavor: '大门铜环浮现紫色星宿锁印，似乎需要同时对上院徽纹样与正确时刻口令。',
      actionDraft: '我轻触紫色星宿锁印外缘的防护结界，识别法术派系与解锁条件。',
      checkHint: '奥秘'
    }
  ],
  manor: [
    {
      id: 'sh_man_port',
      xPct: 28,
      yPct: 45,
      title: '旋转木梯与黑胡桃壁钟',
      icon: '🕰️',
      flavor: '黑胡桃落地挂钟指针停死，红毯尽头正上方那幅庄园主肖像的眼神令人不安。',
      actionDraft: '我靠近门厅落地壁钟查看摆锤，再顺势打量楼梯转角肖像画框后有无异状。',
      checkHint: '侦查'
    },
    {
      id: 'sh_man_hearth', xPct: 53, yPct: 50, title: '书房壁炉', icon: '♨',
      flavor: '熄灭的炉膛泛着微光。', actionDraft: '我用火钳小心翻看炉灰。', checkHint: '侦查'
    },
    {
      id: 'sh_man_rain',
      xPct: 83,
      yPct: 40,
      title: '玻璃暖房外暴雨闪电',
      icon: '⛈️',
      flavor: '每次远雷闪白瞬间，植物暖房湿冷玻璃后都仿佛站着一道微弯的轮廓。',
      actionDraft: '我隔着彩绘走廊眺望暴雨中的植物暖房轮廓，同时警惕身后门口动静。',
      checkHint: '侦查 / 聆听'
    }
  ],
  orpheus: [
    {
      id: 'sh_orp_clock',
      xPct: 30,
      yPct: 42,
      title: '凝固的航海黄铜时计',
      icon: '⏱️',
      flavor: '红木墙上的精密航海时计表盘死死卡在 `1999-12-31 23:59:60`，秒针微颤却无法跳过闰秒。',
      actionDraft: '我检查卡在 23:59:60 的黄铜航海时计表盘，同时取出打孔备忘卡记下这一刻的原始时间与现场细节。',
      checkHint: '机械维修 / 侦查'
    },
    {
      id: 'sh_orp_tube',
      xPct: 60,
      yPct: 54,
      title: '嗡嗡作响的气动传输管',
      icon: '📮',
      flavor: '墙体内置的黄铜气动传输管正传出真空抽气回音，管底似乎能越过隔离门连向另一条时间线。',
      actionDraft: '我贴近头等舱气动传输管口倾听气压波动，试探是否有人从另一条轮回发来胶囊。',
      checkHint: '机械维修 / 聆听'
    },
    {
      id: 'sh_orp_crt',
      xPct: 82,
      yPct: 48,
      title: '闪烁的德尔菲-99 监控屏',
      icon: '📟',
      flavor: '绿色 CRT 小屏温顺播报“舱内安全”，但玻璃倒影里的一行底层红字却正飞快闪过。',
      actionDraft: '我盯着 CRT 监控屏角落闪烁的异常校准日志，辨识这台“德尔菲”究竟隐藏了哪些传感器读数。',
      checkHint: '计算机使用 / 侦查'
    }
  ]
};

export function getSceneHotspots(theme: SceneArtTheme, location: string): SceneHotspot[] {
  const list = THEME_HOTSPOTS[theme] ?? THEME_HOTSPOTS.manor;
  const cleanLoc = location.trim();
  if (!cleanLoc) return list;
  // Subtle contextual enrichment so custom or later-act scenes remain responsive
  if (list === THEME_HOTSPOTS.orpheus && /配电|电路|sensor/i.test(cleanLoc)) {
    return [
      {
        id: 'sh_orp_breaker_ctx',
        xPct: 82,
        yPct: 50,
        title: '德尔菲传感总闸断路器',
        icon: '🔌',
        flavor: '红色总闸上方贴有褪色的电路标识。',
        actionDraft: '我对照电路图摸清配电总闸排布，准备寻找物理切断德尔菲传感器监测的时机。',
        checkHint: '电气维修'
      },
      ...list.slice(0, 2)
    ];
  }
  return list;
}

import { loaders, roomRoute } from './roomIndex';

export async function roomPoints(location: string, theme: SceneArtTheme) {
  const route = roomRoute(location);
  if (!route) return { id: '', points: getSceneHotspots(theme, location) };
  const [id, style] = route;
  const rows = (await loaders[style]()).default[id];
  const points: SceneHotspot[] = rows.map(([title, detail], i) => ({
    id: id + '_' + i, title, xPct: i ? 69 : 30, yPct: i ? 48 : 57,
    icon: i ? '✧' : '◎', flavor: '观察方向 · ' + detail,
    actionDraft: '我靠近' + title + '，' + detail + '。'
  }));
  if (id === 'loc_orp_salon') return { id, points: getSceneHotspots(style, '') };
  if (id === 'loc_orp_breaker_3f') points[0] = getSceneHotspots(style, '配电')[0];
  return { id, points };
}

export function visiblePoints(points: SceneHotspot[], gm: boolean, clues: string[]) {
  return points.filter(h => gm || (!h.secret && (!h.unlockClueId || clues.includes(h.unlockClueId))));
}
