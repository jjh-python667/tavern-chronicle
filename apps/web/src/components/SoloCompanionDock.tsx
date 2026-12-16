import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  ChevronDown,
  ChevronRight,
  Compass,
  Dices,
  Flame,
  Handshake,
  Lock,
  RefreshCw,
  Sparkles,
  Star,
  X
} from 'lucide-react';
import {
  CAMPAIGN_EASTER_EGGS,
  detectTriggeredEasterEggs,
  getModuleDifficultyProfile,
  rollOracleSpark,
  rollSoloCampSpark,
  type EasterEggDef,
  type EasterEggRarity,
  type OracleSparkCategory
} from '@tavern/core/browser';
import { toast } from './Feedback';
import { useAppStore } from '../store/useAppStore';
import type { CampaignStateResponse, TimelineEntry } from '../types/api';
import { safeLocalGet, safeLocalSet } from '../utils/safeStorage';
import {
  playBrassClickSfx,
  playEasterEggFanfareSfx,
  playMomentumSfx
} from '../utils/sfx';

export interface SoloCompanionDockProps {
  compact?: boolean;
  defaultOpen?: boolean;
}

type VoiceChannel = 'companion' | 'intuition' | 'logic' | 'boldness';
type CodexFilter = 'current' | 'universal' | 'all';

interface CompanionPersona {
  moduleId: string;
  name: string;
  role: string;
  avatar: string;
  campPrompt: (location: string) => string;
  assistPrompt: (location: string) => string;
  sparkPool: OracleSparkCategory[];
  idleLines: string[];
  successLines: string[];
  failLines: string[];
  clueLines: string[];
  combatLines: string[];
}

const EASTER_EGGS_STORAGE_KEY = 'trpg_easter_eggs_v1';

const VOICE_META: Record<VoiceChannel, { label: string; emoji: string; toneClass: string }> = {
  companion: { label: '旅伴', emoji: '🧭', toneClass: 'text-[var(--accent)]' },
  intuition: { label: '直觉', emoji: '👁️', toneClass: 'text-amber-300' },
  logic: { label: '理性', emoji: '🧠', toneClass: 'text-sky-300' },
  boldness: { label: '胆识', emoji: '🔥', toneClass: 'text-rose-300' }
};

const RARITY_META: Record<EasterEggRarity, { label: string; badgeClass: string }> = {
  secret: { label: '秘闻', badgeClass: 'border-[var(--accent)]/45 bg-[var(--accent-soft)] text-[var(--accent)]' },
  mythic: { label: '神话', badgeClass: 'border-amber-400/55 bg-amber-500/15 text-amber-300' },
  crossover: { label: '跨界联动', badgeClass: 'border-purple-400/55 bg-purple-500/15 text-purple-300' }
};

const COMPANION_PERSONAS: Record<string, CompanionPersona> = {
  mod_tutorial_watch: {
    moduleId: 'mod_tutorial_watch',
    name: '表铺学徒·小墨',
    role: '机灵搭档',
    avatar: '🕰️',
    campPrompt: (loc) => `【篝火幕间】我在「${loc}」停下半分钟，给陈伯和小墨递上温茶，和搭档闲聊起这只星铜怀表的来历与旧学徒往事。`,
    assistPrompt: (loc) => `【搭档合击】我朝小墨递了个眼色，请他敲响铜铃制造掩护，我趁势在「${loc}」抓住破绽行动！`,
    sparkPool: ['scene_twist', 'rumor', 'wonder_loot'],
    idleLines: [
      '陈伯手都在抖呢，咱们先顺着柜台的星铜粉往下查，我替你盯紧后屋门栓！',
      '听说逆时针拨一拨星铜怀表的表冠，会有意想不到的声响……等找回来咱们试试？'
    ],
    successLines: [
      '漂亮！不愧是表铺今晚最靠谱的侦探，这一下直接踩在关键点上了！',
      '我就知道你看一眼就能摸出门道！趁热打铁继续推进吧！'
    ],
    failLines: [
      '没事没事，碎玻璃反光太晃眼啦！换个技能试一次，或者让我先帮你引开注意？',
      '跌一小跤不算啥——老钟表匠常说，齿轮卡住的时候轻轻反向拨半格就通了！'
    ],
    clueLines: [
      '这条线索太关键了！星砂、鞋印和后门动静正在慢慢连成一条线！',
      '记牢它！咱们离把星铜怀表完整找回来只差临门一脚啦！'
    ],
    combatLines: [
      '小心木箱边角！我替你挡住窗台退路，你大胆出手压住他！'
    ]
  },
  mod_midnight_dorm_404: {
    moduleId: 'mod_midnight_dorm_404',
    name: '声学社·苏晴',
    role: '校园搭档',
    avatar: '🔦',
    campPrompt: (loc) => `【篝火幕间】我们在「${loc}」避开冷风把强光手电调成暖光低档，和苏晴边暖手边闲聊起五年前声学社的往事与周屿的近况。`,
    assistPrompt: (loc) => `【搭档合击】我请苏晴用手电斜照走廊另一侧吸引低频异响，我借着掩护在「${loc}」果断推进！`,
    sparkPool: ['scene_twist', 'rumor', 'folk_omen'],
    idleLines: [
      '手电电量还够，别一个人往黑处扎。听见 19Hz 嗡鸣变响就立刻喊我。',
      '我总觉得这栋老楼的铸铁暖气管里藏着什么回声……要不咱们一会儿轻敲三下试试？'
    ],
    successLines: [
      '冷静得像开了挂一样！有你在身边，连停电的旧实验楼都没那么渗人了。',
      '干得漂亮！周屿留下的暗号绝对不止表层这么简单，继续顺着挖！'
    ],
    failLines: [
      '别慌，走廊红光太晃眼了。深呼吸稳住 SAN，换条思路或者先歇半拍！',
      '失手一次反倒摸清了这儿的脾气——咱们两个人互相照应，稳着来！'
    ],
    clueLines: [
      '等等……这条线索和五年前那盘磁带对上了！点开推理板拼一拼看看？',
      '好发现！每一条线索都在帮咱们拉近和周屿的距离。'
    ],
    combatLines: [
      '贴紧墙根别被声波晃晕！我拿手电强光帮衬，你抓住破绽反制！'
    ]
  },
  mod_blackwood_manor: {
    moduleId: 'mod_blackwood_manor',
    name: '旧友调查员·阿瑟',
    role: '毒舌搭档',
    avatar: '🕯️',
    campPrompt: (loc) => `【篝火幕间】我们在「${loc}」借着壁炉与煤油灯的余温暂歇片刻，和旧友阿瑟端着热红茶低声闲聊起庄园先祖与老管家的破绽。`,
    assistPrompt: (loc) => `【搭档合击】阿瑟主动上前与古宅阴影周旋打掩护，我趁这难得的空隙在「${loc}」精准切入调查！`,
    sparkPool: ['scene_twist', 'rumor', 'folk_omen'],
    idleLines: [
      '老管家笑得越礼貌，这栋维多利亚老宅地底下藏的东西就越不体面。',
      '留神墙上的旧油画与角落留声机——越是显得古董味十足的摆设，越爱藏机关。'
    ],
    successLines: [
      '精彩！这手洞察力放回伦敦警署也得给你颁枚银勋章。',
      '我就喜欢看老宅里的陈年谎言被你一刀刀剥开的样子！'
    ],
    failLines: [
      '雷声刚好砸下来，算它走运。别在同一个门锁上死磕，咱们绕另一边！',
      '在布莱克伍德庄园里，小小的失利往往意味着更戏剧化的线索马上自己敲门。'
    ],
    clueLines: [
      '绝妙的物证！老管家的滴水不漏，这下终于裂开一道缝了。',
      '把这条别进推理板里——午夜钟声敲响前，咱们得把庄园秘密彻底掀开！'
    ],
    combatLines: [
      '护好煤油灯别熄了！我帮你看住廊柱侧翼，放手应对！'
    ]
  },
  mod_greystone_ruins: {
    moduleId: 'mod_greystone_ruins',
    name: '矮人向导·博林',
    role: '战锤搭档',
    avatar: '🪓',
    campPrompt: (loc) => `【篝火幕间】我们在「${loc}」点起一小堆避风营火，和矮人铁匠博林啃着肉干闲聊起矮人先祖与「失落的太阳石麦酒」传说。`,
    assistPrompt: (loc) => `【搭档合击】博林大喝一声举盾正面吸引哥布林与暗哨注意，我趁机在「${loc}」从侧翼打出完美合击！`,
    sparkPool: ['scene_twist', 'wonder_loot', 'rumor'],
    idleLines: [
      '嘿，别看那帮绿皮爱鬼叫，他们怕黑又爱贪小便宜——拿块肉干说不定都能撬开嘴！',
      '盯紧石柱上的矮人先祖火盆纹路！要是闲下来，我可以跟你讲讲太阳石麦酒的配方。'
    ],
    successLines: [
      '哈哈哈！干得漂亮得像新锻出的秘银战斧一样利落！',
      '好眼力！不愧是跟我并肩进灰岩遗迹的真英雄！'
    ],
    failLines: [
      '啐，碎石滑了脚！没事儿，矮人打铁都要敲十锤才定型，换招再来！',
      '失手就当给敌人演了出虚招——我盾牌还稳着呢，尽管试别的法子！'
    ],
    clueLines: [
      '哼，我就觉得护卫队那群家伙不对劲！这条线索咱们得攥紧了！',
      '先祖锻炉在上，这可是能翻出双倍悬赏的大发现！'
    ],
    combatLines: [
      '前排交给我老博林！你找准空当全力招呼，让他们尝尝合击的厉害！'
    ]
  },
  mod_mist_harbor_express: {
    moduleId: 'mod_mist_harbor_express',
    name: '夜班记者·维拉',
    role: '车厢搭档',
    avatar: '🚂',
    campPrompt: (loc) => `【篝火幕间】我们在「${loc}」找了两张温暖的丝绒卡座倒上热红茶，和邻座记者维拉听着铁轨轰鸣闲聊这趟末班特快的诡异传闻。`,
    assistPrompt: (loc) => `【搭档合击】维拉顺手借问路拖住过道里警惕的视线，我趁列车晃动的节拍在「${loc}」展开默契合击！`,
    sparkPool: ['scene_twist', 'rumor', 'npc_quirk'],
    idleLines: [
      '六节车厢的编组却总有人听见第七节的铜铃……这绝对是今晚头版大新闻。',
      '餐车那只多出来的空茶杯透着古怪，还有窗外汽笛的低频，总让我联想到 19Hz……'
    ],
    successLines: [
      '丝滑！这车摇成这样都没影响你的判断，真有神探范儿！',
      '记进速记本了！刚才这一步直接把列车长的遮羞布掀开一半！'
    ],
    failLines: [
      '车厢刚好过道岔抖了一下，不算你失手！喝口红茶换个角度再摸一次。',
      '别气馁，暴风雪密室里最有意思的往往是“看起来走不通的那条线”。'
    ],
    clueLines: [
      '漂亮的拼图！时间、车票号和铜铃声正在往 23:40 聚拢！',
      '真希望等下车时咱俩都还好好坐着——快把新线索记去推理板！'
    ],
    combatLines: [
      '过道太窄注意重心！我扶住门框替你卡住侧翼！'
    ]
  },
  mod_starfall_academy: {
    moduleId: 'mod_starfall_academy',
    name: '发条小鸮·星羽',
    role: '奥术搭档',
    avatar: '🦉',
    campPrompt: (loc) => `【篝火幕间】我们在「${loc}」的悬浮星灯下稍作休整，给发条小鸮星羽滴上两滴精炼油，边吃星糖饼干边闲聊学院里第八星座的秘闻。`,
    assistPrompt: (loc) => `【搭档合击】发条小鸮星羽振翅洒出一片星尘微光干扰目标并照亮魔力节点，我趁势在「${loc}」施展合击！`,
    sparkPool: ['wonder_loot', 'scene_twist', 'rumor'],
    idleLines: [
      '咕噜叮当！钟楼的星轨又偏了半度，但别慌，有星糖饼干和你的脑瓜准能搞定！',
      '偷偷告诉你，星象禁书廊里藏着关于第八重极光星轨的小秘密哦！'
    ],
    successLines: [
      '叮铃铃！满分奥术发挥！首席导师看了都得给你加五十分学院分！',
      '星尘都在为你鼓掌呢！咱们离稳住秘法钟楼又近一大步！'
    ],
    failLines: [
      '咕呜，魔网脉冲捣乱啦！没关系，换个法术思路或者找块符石借力！',
      '发条转歪一齿而已，轻轻退回半圈重新咬合就完美啦！'
    ],
    clueLines: [
      '哇哦！这组符文和钟楼失控的核心频率完全吻合！',
      '快记下来！这说不定还能顺手揪出禁书廊背后的捣蛋鬼！'
    ],
    combatLines: [
      '小心奥术偏折！我飞到高处帮你盯住构装体弱点！'
    ]
  },
  mod_fog_lighthouse: {
    moduleId: 'mod_fog_lighthouse',
    name: '老船夫·陈叔',
    role: '航海搭档',
    avatar: '⚓',
    campPrompt: (loc) => `【篝火幕间】我们在「${loc}」的避风石角点亮防风油灯暖手，听老船夫陈叔抽着烟斗闲聊灰岬灯塔半世纪前的沉船往事与潮汐歌谣。`,
    assistPrompt: (loc) => `【搭档合击】老船夫陈叔高举防风灯切开浓雾并拉稳安全索，我借着这束暖光在「${loc}」果断推进！`,
    sparkPool: ['scene_twist', 'folk_omen', 'rumor'],
    idleLines: [
      '听那海底的七拍雾号……老海员都懂，面对迷雾得讲规矩，可别硬着头皮撞黑礁。',
      '涨潮前抓紧时间，要是有空也可以试试往雾海打一串「三短一长」归航灯语。'
    ],
    successLines: [
      '稳当！这眼力跟跑了三十年远洋的大副一样老辣！',
      '好！浓雾再厚也盖不住明眼人的判断！'
    ],
    failLines: [
      '海风太大吹晃了油灯，别往心里去——稳住下盘换个法子再查！',
      '大潮还没封死栈桥呢，咱们还有转圜余地，慢慢摸清楚。'
    ],
    clueLines: [
      '原来如此……海因茨老头当年藏下的心事，这下全串起来了。',
      '这条线索千金难换！重燃菲涅耳巨灯的希望就在眼前！'
    ],
    combatLines: [
      '礁石湿滑踩稳了！老汉替你架住后背，绝不让浪里的东西近身！'
    ]
  },
  mod_acorn_bell: {
    moduleId: 'mod_acorn_bell',
    name: '鼠侠搭档·阿栗',
    role: '微缩剑客',
    avatar: '🌰',
    campPrompt: (loc) => `【篝火幕间】我们在「${loc}」的核桃壳暖炉边歇脚，和鼠侠搭档阿栗分吃肉桂脆饼碎、喝半顶针蜂蜜茶，闲聊霜叶镇的可爱冒险。`,
    assistPrompt: (loc) => `【搭档合击】鼠侠搭档阿栗用纽扣圆盾折射萤火微光做掩护，我轻盈借力在「${loc}」完成童话般的精妙合击！`,
    sparkPool: ['wonder_loot', 'scene_twist', 'rumor'],
    idleLines: [
      '别小看咱们只有橡果大！只要动脑筋，连高高在上的猫头鹰领主也能和平谈妥！',
      '嘘……听说烤得暖烘烘的肉桂点心，连最威严的大家伙闻了都会打瞌睡呢！'
    ],
    successLines: [
      '哇塞！像一阵秋风一样轻巧漂亮！霜叶镇吟游鼠今晚肯定把你写进歌里！',
      '小胡须诚不欺我——你这步操作简直满分童话主角！'
    ],
    failLines: [
      '哎呀，沾了满爪子肉桂面粉！拍拍斗篷没事儿，咱们换条暗梯绕过去！',
      '齿轮太大遮住视线啦——没关系，小小冒险者最擅长的就是随机应变！'
    ],
    clueLines: [
      '太棒啦！这条线索说不定能帮咱们不费一兵一卒抱回橡果钟！',
      '快记进小本本！和平真结局就在向咱们招手啦！'
    ],
    combatLines: [
      '纽扣盾举高！我从左翼吸引注意，你用针剑漂亮点中破绽！'
    ]
  },
  mod_celadon_pawnshop: {
    moduleId: 'mod_celadon_pawnshop',
    name: '巡巷更夫·老宋',
    role: '古镇搭档',
    avatar: '🏮',
    campPrompt: (loc) => `【篝火幕间】我们在「${loc}」的青瓦回廊下暂避秋雨，和更夫老宋分吃温热桂花糕，在红纸灯笼暖影里闲聊青溪镇百年前的老戏班与当铺旧约。`,
    assistPrompt: (loc) => `【搭档合击】更夫老宋顺手敲响一声沉稳铜锣震散阴寒并挑亮灯笼掩护，我趁势在「${loc}」细查机关破局！`,
    sparkPool: ['folk_omen', 'scene_twist', 'rumor'],
    idleLines: [
      '青石巷的雨越下越邪乎，大堂紫檀柜上那把停在「七·三·九」的黄铜算盘可得多看两眼。',
      '水乡里的旧事讲个情理二字，别急着蛮力砸箱子，听懂戏腔里的规矩最要紧。'
    ],
    successLines: [
      '好眼力！不愧是走南闯北的明白人，一眼就瞧穿了百年老铺的门道！',
      '清清亮亮、干脆利落，连檐下滴雨声都听着顺耳多了！'
    ],
    failLines: [
      '雨雾蒙了灯罩，一时瞧不真切罢了。歇口气换条路，或者去后院戏台听听动静！',
      '中式老宅的玄机急不得，退半步细琢磨，准能摸着巧劲！'
    ],
    clueLines: [
      '哎哟，这可是镇水旧约的关键凭证！快去推理板把当票和戏谱对一对！',
      '有了这条眉目，咱们赶在子夜潮满前平息雨夜异象大有指望！'
    ],
    combatLines: [
      '当心纸傀袭来！我摇亮灯笼护住你侧身，沉住气破它招架！'
    ]
  },
  mod_sky_ark: {
    moduleId: 'mod_sky_ark',
    name: '瞭望手·小豆',
    role: '飞艇搭档',
    avatar: '⛵',
    campPrompt: (loc) => `【篝火幕间】我们在「${loc}」背靠温暖的黄铜锅炉舱俯瞰赤霞云海，和瞭望手小豆捧着热苹果酒闲聊老船长的云鲸传说与空岛奇遇。`,
    assistPrompt: (loc) => `【搭档合击】瞭望手小豆甩来飞艇抓钩绳并吹响铜哨吸引云盗视线，我乘着高空上升气流在「${loc}」凌空合击！`,
    sparkPool: ['wonder_loot', 'scene_twist', 'rumor'],
    idleLines: [
      '哇，晚霞把整片云海都染成熔金啦！风车悬桥上那尊守望偶·七号好像很懂礼节，跟它行个礼试试？',
      '红隼云盗虽凶，其实未必不能谈条件——先摸清古代星象仪的秘密占住先手！'
    ],
    successLines: [
      '太帅了！！我在信风号桅杆顶上看得一清二楚，简直像天空史诗主角！',
      '风向彻底站到咱们这边啦！继续冲，星帆罗盘就在前方！'
    ],
    failLines: [
      '高空侧风突然吹歪了半寸！抓住缆绳别慌，借下一阵气流漂亮扳回来！',
      '小插曲而已！在云海探险，谁还没被风车叶片晃晕过两回呢！'
    ],
    clueLines: [
      '好耶！这条线索一出来，连雷暴云墙都显得没那么可怕了！',
      '快记进线索板！说不定还能解开双城共明的大团圆秘密呢！'
    ],
    combatLines: [
      '稳住缆绳别跌出栈桥！我吹铜哨扰乱他们阵脚，你迎风突进！'
    ]
  },
  mod_orpheus_zero_second: {
    moduleId: 'mod_orpheus_zero_second',
    name: '跨轨搭档·林昼',
    role: '对讲机战友',
    avatar: '📻',
    campPrompt: (loc) => `【篝火幕间】我在「${loc}」避开广播死角按下对讲机，和另一条切片里的林昼低声闲聊起千禧年前夜的回忆，互相打气抵御 23:59:60 的孤寂。`,
    assistPrompt: (loc) => `【搭档合击】我与对讲机彼端的林昼同步敲响三下暗号，一明一暗牵制德尔菲-99 传感视野，在「${loc}」完成跨轨合击！`,
    sparkPool: ['scene_twist', 'rumor', 'npc_quirk'],
    idleLines: [
      '滋啦……听得清吗？记住，别全信喇叭里德尔菲的甜言蜜语，打孔卡与物理实证不会说谎。',
      '要是觉得孤单就敲两下隔离门——我一直在 N+1 轨守着，咱们一块儿破开这停摆的一秒。'
    ],
    successLines: [
      '漂亮！物理校验站稳了，连主脑广播的语调都明显卡顿了半拍！',
      '我就信你！这道铁证已经足够撕开俄耳甫斯号的表层伪装了！'
    ],
    failLines: [
      '电压刚晃了一下，别责怪自己——主脑就在等你着急，咱们冷静换条路径切入。',
      '没关系，还有 B-07 盲区和打孔卡在手，时间越静止，破绽越藏不住。'
    ],
    clueLines: [
      '快给这条关键物证打孔存档！别让德尔菲在下一轮悄悄把历史改写掉！',
      '对上了！两条时间切片的线索正在咬合，去矛盾连线板试试！'
    ],
    combatLines: [
      '注意时间错位半拍的残影！我在这侧替你报点，抓住硬直出手！'
    ]
  }
};

const DEFAULT_COMPANION: CompanionPersona = {
  moduleId: 'custom',
  name: '酒馆旅伴·阿烛',
  role: '随行搭档',
  avatar: '🔥',
  campPrompt: (loc) => `【篝火幕间】我们在「${loc}」稍作停歇，点起温暖灯火与随行旅伴闲聊几句往事与眼下局势，重整心情。`,
  assistPrompt: (loc) => `【搭档合击】我与随行旅伴打了个默契手势，由 TA 帮我吸引注意与掩护侧翼，我趁势在「${loc}」推进关键一步！`,
  sparkPool: ['scene_twist', 'rumor', 'wonder_loot'],
  idleLines: [
    '一个人跑团也不用拘束——我会一直坐在桌边陪你推演、打掩护、偶尔讲两句冷笑话。',
    '遇到瓶颈时，不妨点点「突发奇遇」或「篝火幕间」，好故事总在松弛处冒出火花！'
  ],
  successLines: [
    '漂亮利落！这一手完全拿捏了全场节奏！',
    '精彩！我就知道跟着你准能撞见好戏！'
  ],
  failLines: [
    '骰子偶尔爱开玩笑，但翻车往往才是跑团最难忘的高光起点——换个思路再来！',
    '别灰心，我在旁边盯着退路呢，随时可以再拼一把！'
  ],
  clueLines: [
    '新线索入袋！距离真相水落石出又近了一步！',
    '这条细节味道很正，待会儿记得去推理板里拼拼看！'
  ],
  combatLines: [
    '稳住阵脚！我帮你盯着侧翼空当，抓住机会漂亮反击！'
  ]
};

function inferModuleId(state: CampaignStateResponse): string {
  if (state.isTutorial) return 'mod_tutorial_watch';
  const corpus = [
    state.character?.id ?? '',
    state.character?.name ?? '',
    state.campaign.name ?? '',
    state.projectedState.scene.location ?? '',
    ...(state.explorationLocations ?? []).map((l) => `${l.id} ${l.name}`)
  ].join(' ');

  if (state.projectedState.meta?.loopSlice?.enabled || /orpheus|零秒乘客|俄耳甫斯|德尔菲-99/i.test(corpus)) {
    return 'mod_orpheus_zero_second';
  }
  if (/char_tutorial|星铜怀表|新手实训|陈伯/.test(corpus)) return 'mod_tutorial_watch';
  if (/char_dorm|子夜四〇四|旧理学实验楼|404|周屿/.test(corpus)) return 'mod_midnight_dorm_404';
  if (/char_celadon|青瓷雨夜|青溪镇|永安典|第七口箱/.test(corpus)) return 'mod_celadon_pawnshop';
  if (/char_skyark|云海方舟|信风号|苍穹遗庭|风车悬桥/.test(corpus)) return 'mod_sky_ark';
  if (/char_acorn|微光鼠堡|橡果钟|霜叶镇/.test(corpus)) return 'mod_acorn_bell';
  if (/char_lighthouse|雾灯守望塔|灰岬|菲涅耳/.test(corpus)) return 'mod_fog_lighthouse';
  if (/char_mist_express|雾港末班车|雾港特快|第七节车厢/.test(corpus)) return 'mod_mist_harbor_express';
  if (/char_starfall|星坠学院|秘法钟楼/.test(corpus)) return 'mod_starfall_academy';
  if (/char_greystone|灰岩哨站|哥布林遗迹|太阳石废墟/.test(corpus)) return 'mod_greystone_ruins';
  if (/布莱克伍德|blackwood/i.test(corpus)) return 'mod_blackwood_manor';
  return 'custom';
}

function loadFoundEasterEggs(): string[] {
  try {
    const raw = safeLocalGet(EASTER_EGGS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function saveFoundEasterEggs(ids: string[]): void {
  safeLocalSet(EASTER_EGGS_STORAGE_KEY, JSON.stringify(ids));
}

function extractPlayerActionText(entry: TimelineEntry): string {
  const parts: string[] = [];
  for (const ev of entry.events) {
    const p = ev.payload as Record<string, unknown>;
    for (const key of ['text', 'reason', 'guess', 'note', 'itemName', 'title']) {
      const val = p?.[key];
      if (typeof val === 'string' && val.trim()) parts.push(val.trim());
    }
  }
  return parts.join(' ');
}

function detectLatestBeat(
  timeline: TimelineEntry[],
  isCombat: boolean,
  isDark: boolean,
  lastDrama?: string
): 'combat' | 'dark' | 'crit' | 'success' | 'fail' | 'clue' | 'idle' {
  if (isCombat) return 'combat';
  if (isDark) return 'dark';
  const latest = timeline[timeline.length - 1];
  if (!latest || latest.revision.seqNo === 0) return 'idle';
  const hasClue = latest.events.some((e) => e.eventType === 'CLUE_REVEALED' || e.eventType === 'DEDUCTION_SOLVED');
  if (hasClue) return 'clue';
  const checkEv = [...latest.events]
    .reverse()
    .find(
      (e) =>
        e.eventType.includes('CHECK') ||
        e.eventType.includes('ATTACK') ||
        e.eventType === 'COC_COMBAT_RESOLVED' ||
        e.eventType === 'SAVING_THROW_RESOLVED'
    );
  if (checkEv) {
    const p = checkEv.payload as Record<string, unknown>;
    const tier = String(p?.tier ?? p?.attackTier ?? '');
    if (tier === 'critical' || p?.critical === true) return 'crit';
    if (tier === 'fumble' || p?.fumble === true) return 'fail';
    if (checkEv.eventType === 'COC_COMBAT_RESOLVED') {
      if (p?.winner === 'attacker') return 'success';
      if (p?.winner === 'defender' || p?.winner === 'none' || p?.attackSuccess === false) return 'fail';
    }
    const ok =
      typeof p?.success === 'boolean'
        ? p.success
        : typeof p?.succeeded === 'boolean'
          ? p.succeeded
          : typeof p?.hit === 'boolean'
            ? p.hit
            : null;
    if (ok === true) return 'success';
    if (ok === false) return 'fail';
  }
  if (lastDrama) {
    if (/大成功|暴击/.test(lastDrama)) return 'crit';
    if (/失败|差一点|落空/.test(lastDrama)) return 'fail';
    if (/成功|险胜/.test(lastDrama)) return 'success';
  }
  return 'idle';
}

function buildInnerVoiceLine(
  voice: VoiceChannel,
  persona: CompanionPersona,
  beat: ReturnType<typeof detectLatestBeat>,
  location: string,
  clueCount: number,
  seed: number
): string {
  if (voice === 'companion') {
    if (beat === 'combat') return persona.combatLines[seed % persona.combatLines.length];
    if (beat === 'dark') return `「${location}」黑得伸手不见五指——快翻翻背包点亮手电、煤油灯或火把，我给你护着后背！`;
    if (beat === 'clue') return persona.clueLines[seed % persona.clueLines.length];
    if (beat === 'crit' || beat === 'success') return persona.successLines[seed % persona.successLines.length];
    if (beat === 'fail') return persona.failLines[seed % persona.failLines.length];
    return persona.idleLines[seed % persona.idleLines.length];
  }
  if (voice === 'intuition') {
    const pool =
      beat === 'clue'
        ? [
            `[直觉 · 灵光] 你刚才拿到的绝不是孤立碎片——试着回忆「${location}」最不起眼的那个声音或气味。`,
            '[直觉 · 共鸣] 空气里的张力变了。有什么藏得很深的暗线，刚刚被你无意碰响了一根弦。'
          ]
        : beat === 'fail'
          ? [
              '[直觉 · 低语] 别盯着刚才失手的地方——余光扫一眼角落，往往藏着第二条更巧妙的暗门。',
              '[直觉 · 预感] 这次落空反而让你避开了正面锋芒。去问问在场沉默最久的那个人吧。'
            ]
          : [
              `[直觉 · 悸动] 「${location}」安静得有点刻意。试着做一件看似闲散的小事——摸猫、敲木头或喝口热茶，或许有隐藏回响。`,
              '[直觉 · 洞察] 真正精彩的世界总藏着彩蛋。留意重复出现的数字、停摆的钟表和旧物件。'
            ];
    return pool[seed % pool.length];
  }
  if (voice === 'logic') {
    const pool =
      clueCount >= 2
        ? [
            `[理性 · 推演] 当前已掌握 ${clueCount} 条线索，具备拼合验证条件——点开「线索推理板」往往能直接解锁深层暗门。`,
            '[理性 · 复盘] 把时间线与人物动机并排对照：谁在撒谎，谁又在刻意隐瞒某件小事？'
          ]
        : beat === 'dark'
          ? ['[理性 · 警告] 昏暗环境会令视觉侦查承受惩罚骰。优先从右侧装备栏启用照明工具是最优解。']
          : [
              `[理性 · 分析] 在「${location}」先观察环境异常，再挑擅长技能切入，必要时借「搭档合击」拿奖励骰提高胜率。`,
              '[理性 · 节奏] 留意体力、理智与进度时钟余量。实在僵持时，用「突发奇遇」破冰最有效率。'
            ];
    return pool[seed % pool.length];
  }
  // boldness
  const pool =
    beat === 'fail'
      ? [
          '[胆识 · 燃魂] 怕什么！最让人拍案叫绝的跑团名场面，十有八九都是从翻车逆转开始的！',
          '[胆识 · 破局] 门打不开就换条奇招，或者干脆和命运做一笔刺激的交易——主角从不冷场！'
        ]
      : beat === 'combat'
        ? ['[胆识 · 沸腾] 轮到你闪耀了！喊出你的合击宣言，让整张桌面记住这一回合！']
        : [
            `[胆识 · 鼓舞] 既然都踏进「${location}」了，就大胆试探最神秘的那条线索吧——大成功偏爱敢出手的人！`,
            '[胆识 · 铁誓] 一个人也要玩出史诗大片的气势！点一下「搭档合击」，咱们漂亮地推进下一幕！'
          ];
  return pool[seed % pool.length];
}

export function SoloCompanionDock({ compact = false, defaultOpen = true }: SoloCompanionDockProps) {
  const {
    campaignState,
    seatSession,
    selectedInvId,
    isStreaming,
    sendTurn,
    offerAssist,
    pushVfxBurst
  } = useAppStore();

  const [open, setOpen] = useState(defaultOpen);
  const [voice, setVoice] = useState<VoiceChannel>('companion');
  const [banterSeed, setBanterSeed] = useState(0);
  const [codexOpen, setCodexOpen] = useState(false);
  const [codexFilter, setCodexFilter] = useState<CodexFilter>('current');
  const [foundEggIds, setFoundEggIds] = useState<string[]>(() => loadFoundEasterEggs());
  const [recentUnlockedEgg, setRecentUnlockedEgg] = useState<EasterEggDef | null>(null);
  const [lastSparkNote, setLastSparkNote] = useState<string | null>(null);
  const scannedRevisionIdsRef = useRef<Set<string>>(new Set());
  const activeCampaignId = campaignState?.campaign.id ?? '';

  useEffect(() => {
    scannedRevisionIdsRef.current.clear();
    setRecentUnlockedEgg(null);
    setLastSparkNote(null);
  }, [activeCampaignId]);

  const moduleId = useMemo(
    () => (campaignState ? inferModuleId(campaignState) : 'custom'),
    [campaignState]
  );

  const persona = COMPANION_PERSONAS[moduleId] ?? DEFAULT_COMPANION;

  const difficultyProfile = useMemo(
    () =>
      getModuleDifficultyProfile(
        moduleId,
        campaignState?.campaign.deductionDifficulty ?? campaignState?.campaign.playStyle ?? 'classic'
      ),
    [moduleId, campaignState?.campaign.deductionDifficulty, campaignState?.campaign.playStyle]
  );

  // Escape key closes Codex modal cleanly
  useEffect(() => {
    if (!codexOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopImmediatePropagation();
      setCodexOpen(false);
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [codexOpen]);

  // Live hidden easter egg detection on player-initiated timeline turns & clue reveals
  useEffect(() => {
    if (!campaignState) return;
    const timeline = campaignState.timeline ?? [];
    const discoveredClueIds = campaignState.projectedState.discoveredClues.map((c) => c.id);
    const playerTurns = timeline.filter((t) => t.revision.seqNo > 0);
    const recentUnscanned = playerTurns
      .slice(-2)
      .filter((t) => !scannedRevisionIdsRef.current.has(t.revision.id));

    if (recentUnscanned.length === 0) return;

    const combinedText = recentUnscanned.map(extractPlayerActionText).filter(Boolean).join(' ');
    for (const entry of recentUnscanned) {
      scannedRevisionIdsRef.current.add(entry.revision.id);
    }

    const newlyFound = detectTriggeredEasterEggs(
      moduleId === 'custom' ? null : moduleId,
      combinedText,
      discoveredClueIds,
      foundEggIds
    );
    if (newlyFound.length === 0) return;

    const nextIds = Array.from(new Set([...foundEggIds, ...newlyFound.map((e) => e.id)]));
    setFoundEggIds(nextIds);
    saveFoundEasterEggs(nextIds);
    const leadEgg = newlyFound[0];
    setRecentUnlockedEgg(leadEgg);
    playEasterEggFanfareSfx();
    try {
      window.dispatchEvent(new CustomEvent('tavern:discovery-bloom'));
    } catch {
      // ignore environments without CustomEvent
    }
    pushVfxBurst({
      kind: 'clue_starburst',
      label: `🥚 发现隐藏彩蛋`,
      sublabel: `${leadEgg.badge} ${leadEgg.title}`
    });
    toast(`🥚 解锁隐藏彩蛋「${leadEgg.badge} ${leadEgg.title}」！已收入彩蛋图鉴`, 'success');
  }, [campaignState, moduleId, foundEggIds, pushVfxBurst]);

  // Solo Vow / Side-Quest 5 milestones (Ironsworn-inspired zero-schema progression)
  const vows = useMemo(() => {
    if (!campaignState) return [];
    const { projectedState, timeline, explorationLocations = [] } = campaignState;
    const clueCount = projectedState.discoveredClues.length;
    const solvedCount = (projectedState.solvedDeductionIds ?? []).length;
    const visitedRooms = explorationLocations.filter((l) => l.visited).length;
    const playerTurnCount = timeline.filter((t) => t.revision.seqNo > 0).length;
    const npcEngaged = (projectedState.npcTracks ?? []).some(
      (n) => (n.memories ?? []).length > 0 || n.attitude === 'friendly' || n.attitude === 'trusted'
    );
    const moduleEggs = CAMPAIGN_EASTER_EGGS.filter(
      (e) => e.moduleId === moduleId || e.moduleId === 'universal'
    );
    const hasFoundEgg = moduleEggs.some((e) => foundEggIds.includes(e.id));

    return [
      { id: 'first_clue', label: '发现首条关键线索', done: clueCount >= 1 },
      { id: 'explore', label: '深入探索多处场景', done: visitedRooms >= 2 || playerTurnCount >= 3 },
      { id: 'social', label: '与场景或人物破冰互动', done: npcEngaged || playerTurnCount >= 2 },
      { id: 'deduce', label: '完成推理或收集 3 条线索', done: solvedCount >= 1 || clueCount >= 3 },
      { id: 'easter_egg', label: '触发一枚隐藏彩蛋秘闻', done: hasFoundEgg }
    ];
  }, [campaignState, moduleId, foundEggIds]);

  const codexList = useMemo(() => {
    if (codexFilter === 'current') {
      return CAMPAIGN_EASTER_EGGS.filter(
        (e) => e.moduleId === moduleId || e.moduleId === 'universal'
      );
    }
    if (codexFilter === 'universal') {
      return CAMPAIGN_EASTER_EGGS.filter((e) => e.moduleId === 'universal');
    }
    return CAMPAIGN_EASTER_EGGS;
  }, [codexFilter, moduleId]);

  if (!campaignState) return null;

  const { projectedState, timeline } = campaignState;
  const location = projectedState.scene.location || '当前区域';
  const isCombat = Boolean(projectedState.initiative?.active);
  const isDark = Boolean(projectedState.sceneDarkness && !projectedState.illuminated);
  const beat = detectLatestBeat(timeline, isCombat, isDark, projectedState.lastRollDrama);
  const activeVoiceLine = buildInnerVoiceLine(
    voice,
    persona,
    beat,
    location,
    projectedState.discoveredClues.length,
    timeline.length + banterSeed
  );

  const vowsDone = vows.filter((v) => v.done).length;
  const totalEggs = CAMPAIGN_EASTER_EGGS.length;
  const foundSet = new Set(foundEggIds);
  const foundTotal = CAMPAIGN_EASTER_EGGS.filter((e) => foundSet.has(e.id)).length;
  const currentModuleEggs = CAMPAIGN_EASTER_EGGS.filter(
    (e) => e.moduleId === moduleId || e.moduleId === 'universal'
  );
  const currentModuleFound = currentModuleEggs.filter((e) => foundSet.has(e.id)).length;

  const primaryActorId =
    seatSession?.seat.actorId ??
    (selectedInvId && projectedState.investigators[selectedInvId] ? selectedInvId : '') ??
    Object.values(projectedState.investigators).find((i) => !i.isEnemy)?.id ??
    '';

  const handleCompanionAssist = () => {
    if (isStreaming) return;
    playMomentumSfx();
    if (primaryActorId) {
      offerAssist(primaryActorId, `${persona.name} 主动上前打掩护`, persona.name);
    }
    void sendTurn({ input: persona.assistPrompt(location) });
  };

  const handleCampBanter = () => {
    if (isStreaming) return;
    playBrassClickSfx();
    const campSpark = rollSoloCampSpark();
    setBanterSeed((n) => n + 1);
    setLastSparkNote(`篝火话题：${campSpark.text}`);
    void sendTurn({ input: `${persona.campPrompt(location)}（幕间插曲：${campSpark.text}）` });
  };

  const handleRandomEncounter = () => {
    if (isStreaming) return;
    playBrassClickSfx();
    const cat = persona.sparkPool[(timeline.length + banterSeed) % persona.sparkPool.length];
    const spark = rollOracleSpark(cat);
    setBanterSeed((n) => n + 1);
    setLastSparkNote(`${spark.label}：${spark.text}`);
    void sendTurn({
      input: `【突发奇遇 · ${spark.label}】在「${location}」探索时突然冒出意外转折——${spark.text}！我立刻顺着这道突如其来的奇遇展开应对。`
    });
  };

  return (
    <section
      aria-label="单人旅伴与彩蛋图鉴"
      className="rounded-xl border border-[var(--accent)]/35 bg-gradient-to-b from-[var(--bg-elevated)] to-[var(--bg-panel)]/95 overflow-hidden shadow-xs"
    >
      {/* Header */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="w-full flex items-center justify-between gap-2 px-2.5 py-2 text-left text-xs hover:bg-[var(--bg-panel)]/60 transition-colors cursor-pointer"
      >
        <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--text-main)] min-w-0">
          {open ? (
            <ChevronDown className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
          )}
          <span aria-hidden="true" className="text-sm leading-none shrink-0">{persona.avatar}</span>
          <span className="truncate">{persona.name}</span>
        </span>
        <span className="inline-flex items-center gap-1 shrink-0">
          <span className="px-1.5 py-0.5 rounded-full border border-[var(--accent)]/35 bg-[var(--accent-soft)] text-[var(--accent)] text-[10px] font-mono">
            🥚 {foundTotal}/{totalEggs}
          </span>
        </span>
      </button>

      {open && (
        <div className={`px-2.5 pb-2.5 pt-1 border-t border-[var(--border)]/70 space-y-2.5 text-xs ${compact ? 'text-[11px]' : ''}`}>
          {/* Disco Elysium-style Inner Voice Selector + Living Companion Banter */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-1">
              <div className="grid grid-cols-4 gap-0.5 flex-1 min-w-0" role="tablist" aria-label="旅伴与内心声音频道">
                {(Object.keys(VOICE_META) as VoiceChannel[]).map((ch) => {
                  const meta = VOICE_META[ch];
                  const active = voice === ch;
                  return (
                    <button
                      key={ch}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => {
                        setVoice(ch);
                        playBrassClickSfx();
                      }}
                      className={`inline-flex items-center justify-center gap-0.5 rounded-md border px-0.5 py-0.5 text-[10px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                        active
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                          : 'border-[var(--border)] bg-[var(--bg-panel)] text-[var(--text-muted)] hover:border-[var(--accent)]/50'
                      }`}
                    >
                      <span aria-hidden="true" className="text-[9px]">{meta.emoji}</span>
                      <span>{meta.label}</span>
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={() => {
                  setBanterSeed((n) => n + 1);
                  playBrassClickSfx();
                }}
                aria-label="换一句旅伴点评"
                title="换一句点评"
                className="p-1 rounded border border-[var(--border)] bg-[var(--bg-panel)] text-[var(--text-muted)] hover:text-[var(--accent)] hover:border-[var(--accent)]/60 cursor-pointer shrink-0"
              >
                <RefreshCw className="w-3 h-3" />
              </button>
            </div>

            <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-panel)]/90 px-2.5 py-2 space-y-1">
              <div className="flex items-center justify-between text-[10px]">
                <span className={`font-semibold ${VOICE_META[voice].toneClass}`}>
                  {voice === 'companion' ? `${persona.avatar} ${persona.name} · ${persona.role}` : `${VOICE_META[voice].emoji} 内心声音 · ${VOICE_META[voice].label}`}
                </span>
                <span className="text-[var(--text-muted)] truncate max-w-[92px]">{location}</span>
              </div>
              <p className="text-[11px] leading-relaxed text-[var(--text-main)]">
                “{activeVoiceLine}”
              </p>
            </div>
          </div>

          {/* Newly Unlocked Easter Egg Fanfare Card */}
          {recentUnlockedEgg && (
            <div className="rounded-lg border border-amber-400/60 bg-amber-500/12 p-2 space-y-1">
              <div className="flex items-center justify-between gap-1 text-[11px]">
                <span className="font-semibold text-amber-300 truncate">
                  🎉 发现彩蛋：{recentUnlockedEgg.badge} {recentUnlockedEgg.title}
                </span>
                <button
                  type="button"
                  onClick={() => setRecentUnlockedEgg(null)}
                  aria-label="关闭彩蛋提示"
                  className="text-amber-200/70 hover:text-amber-200 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
              <p className="text-[10px] text-[var(--text-main)] leading-relaxed line-clamp-2">
                {recentUnlockedEgg.storyReveal}
              </p>
              <button
                type="button"
                onClick={() => {
                  setCodexFilter('current');
                  setCodexOpen(true);
                }}
                className="text-[10px] font-semibold text-amber-300 hover:underline cursor-pointer"
              >
                打开彩蛋图鉴查看完整秘闻 →
              </button>
            </div>
          )}

          {/* 4 Instant Anti-Boredom Solo Actions */}
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              disabled={isStreaming}
              onClick={handleCompanionAssist}
              className="flex items-center justify-center gap-1 rounded-lg border border-[var(--accent)]/45 bg-[var(--accent-soft)] hover:brightness-110 px-2 py-1.5 text-[11px] font-semibold text-[var(--accent)] transition-all cursor-pointer disabled:opacity-40"
              title="让 AI 旅伴上前制造掩护并配合你的下一次行动"
            >
              <Handshake className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">搭档合击</span>
            </button>
            <button
              type="button"
              disabled={isStreaming}
              onClick={handleCampBanter}
              className="flex items-center justify-center gap-1 rounded-lg border border-amber-400/40 bg-amber-500/10 hover:bg-amber-500/18 px-2 py-1.5 text-[11px] font-semibold text-amber-200 transition-all cursor-pointer disabled:opacity-40"
              title="触发一段温暖的篝火幕间闲聊，聊往事、调剂氛围"
            >
              <Flame className="w-3.5 h-3.5 shrink-0 text-amber-300" />
              <span className="truncate">篝火幕间</span>
            </button>
            <button
              type="button"
              disabled={isStreaming}
              onClick={handleRandomEncounter}
              className="flex items-center justify-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--bg-panel)] hover:border-[var(--accent)] px-2 py-1.5 text-[11px] font-medium text-[var(--text-main)] transition-colors cursor-pointer disabled:opacity-40"
              title="抽取 Ironsworn 风格动态神谕火花，立刻注入新鲜突发奇遇"
            >
              <Dices className="w-3.5 h-3.5 shrink-0 text-[var(--accent)]" />
              <span className="truncate">突发奇遇</span>
            </button>
            <button
              type="button"
              onClick={() => {
                playBrassClickSfx();
                setCodexFilter('current');
                setCodexOpen(true);
              }}
              className="flex items-center justify-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--bg-panel)] hover:border-amber-400/70 px-2 py-1.5 text-[11px] font-medium text-[var(--text-main)] transition-colors cursor-pointer"
              title="查看全 11 剧本与跨世界隐藏彩蛋图鉴"
            >
              <BookOpen className="w-3.5 h-3.5 shrink-0 text-amber-300" />
              <span className="truncate">彩蛋图鉴</span>
            </button>
          </div>

          {lastSparkNote && (
            <div className="rounded border border-[var(--border)]/70 bg-[var(--bg-panel)]/60 px-2 py-1 text-[10px] text-[var(--text-muted)] leading-snug">
              <span className="text-[var(--accent)] font-medium">🎲 最近奇遇：</span>
              {lastSparkNote}
            </div>
          )}

          {/* Solo Vow / Ironsworn-style Milestone Brass Progress Bar */}
          <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-panel)]/70 p-2 space-y-1.5">
            <div className="flex items-center justify-between text-[10px]">
              <span className="inline-flex items-center gap-1 font-semibold text-[var(--text-muted)]">
                <Award className="w-3 h-3 text-[var(--accent)]" />
                本局冒险誓约
              </span>
              <span className="font-mono text-[var(--accent)]">
                {vowsDone}/{vows.length}
                {vowsDone === vows.length ? ' 🏆' : ''}
              </span>
            </div>
            <div
              role="progressbar"
              aria-label="本局冒险誓约进度"
              aria-valuemin={0}
              aria-valuenow={vowsDone}
              aria-valuemax={vows.length}
              className="grid grid-cols-5 gap-1"
            >
              {vows.map((vow) => (
                <span
                  key={vow.id}
                  title={`${vow.label}${vow.done ? '（已达成）' : '（进行中）'}`}
                  className={`h-1.5 rounded-full transition-all ${
                    vow.done
                      ? 'bg-gradient-to-r from-amber-400 to-[var(--accent)] shadow-[0_0_6px_rgba(239,184,87,0.45)]'
                      : 'bg-[var(--border-strong)]/50'
                  }`}
                />
              ))}
            </div>
            <div className="flex flex-wrap gap-1">
              {vows.map((vow) => (
                <span
                  key={vow.id}
                  className={`inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[9px] border ${
                    vow.done
                      ? 'border-amber-400/45 bg-amber-500/12 text-amber-200'
                      : 'border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--text-muted)]'
                  }`}
                >
                  <span>{vow.done ? '✓' : '○'}</span>
                  <span>{vow.label}</span>
                </span>
              ))}
            </div>
          </div>

          {/* Active Module Difficulty & Potential Strip */}
          <div className="flex items-center justify-between gap-1.5 px-0.5 text-[10px] text-[var(--text-muted)]">
            <span className="inline-flex items-center gap-1 truncate" title={difficultyProfile.storyPotential}>
              <Compass className="w-3 h-3 text-[var(--accent)] shrink-0" />
              <span className="truncate">{difficultyProfile.pacingCurve.badge} {difficultyProfile.endingCount} 结局</span>
            </span>
            <span
              className="inline-flex items-center gap-0.5 text-amber-300 shrink-0"
              title={difficultyProfile.difficultyNotes[difficultyProfile.activeTier]}
            >
              {Array.from({ length: 5 }, (_, i) => (
                <Star
                  key={i}
                  className={`w-2.5 h-2.5 ${i < difficultyProfile.effectiveStarRating ? 'fill-amber-300 text-amber-300' : 'text-[var(--border-strong)]'}`}
                />
              ))}
            </span>
          </div>
        </div>
      )}

      {/* Easter Egg & Secret Codex Modal */}
      {codexOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-3"
          onClick={() => setCodexOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="隐藏彩蛋与秘闻图鉴"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[86dvh] w-full max-w-2xl flex flex-col rounded-2xl border border-[var(--accent)]/45 bg-[var(--bg-panel)] text-[var(--text-main)] shadow-2xl overflow-hidden"
          >
            {/* Modal Header */}
            <div className="p-4 border-b border-[var(--border)] bg-gradient-to-r from-[var(--bg-elevated)] to-[var(--bg-panel)] space-y-2.5 shrink-0">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-0.5 min-w-0">
                  <h3 className="text-sm sm:text-base font-bold text-[var(--accent)] inline-flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 shrink-0" />
                    隐藏彩蛋与秘闻图鉴
                  </h3>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    在冒险对话中留心传闻细节、尝试奇思妙想，即可永久点亮跨越十一个世界的隐藏秘闻！
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setCodexOpen(false)}
                  aria-label="关闭彩蛋图鉴"
                  className="p-1.5 rounded-lg hover:bg-[var(--bg-elevated)] text-[var(--text-muted)] cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Overall Discovery Progress + Active Module Profile */}
              <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-panel)]/90 p-2.5 space-y-1.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold">
                    当前剧本：{difficultyProfile.title}
                  </span>
                  <span className="font-mono text-[11px] text-[var(--accent)]">
                    总收集 {foundTotal} / {totalEggs}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-[var(--border-strong)]/45 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-400 to-[var(--accent)] transition-all duration-300"
                    style={{ width: `${Math.round((foundTotal / Math.max(1, totalEggs)) * 100)}%` }}
                  />
                </div>
                <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                  {difficultyProfile.pacingCurve.badge} {difficultyProfile.pacingCurve.label} · {difficultyProfile.storyPotential}（{difficultyProfile.difficultyNotes[difficultyProfile.activeTier]}）
                </p>
              </div>

              {/* Filter Tabs */}
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                {[
                  { id: 'current' as const, label: `当前世界 (${currentModuleFound}/${currentModuleEggs.length})` },
                  { id: 'universal' as const, label: '跨世界通用秘闻' },
                  { id: 'all' as const, label: `全部图鉴 (${foundTotal}/${totalEggs})` }
                ].map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={codexFilter === item.id}
                    onClick={() => setCodexFilter(item.id)}
                    className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                      codexFilter === item.id
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:border-[var(--accent)]/60'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
              {codexList.map((egg) => {
                const unlocked = foundSet.has(egg.id);
                const rarity = RARITY_META[egg.rarity];
                return (
                  <div
                    key={egg.id}
                    className={`rounded-xl border p-3 space-y-1.5 transition-colors ${
                      unlocked
                        ? 'border-amber-400/50 bg-gradient-to-r from-amber-500/10 to-[var(--bg-elevated)]'
                        : 'border-dashed border-[var(--border)] bg-[var(--bg-elevated)]/65'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="inline-flex items-center gap-1.5 min-w-0">
                        <span className="text-base leading-none shrink-0" aria-hidden="true">
                          {unlocked ? egg.badge : '🥚'}
                        </span>
                        <span className={`text-xs font-semibold truncate ${unlocked ? 'text-amber-200' : 'text-[var(--text-muted)]'}`}>
                          {unlocked ? egg.title : '??? · 未揭晓秘闻'}
                        </span>
                      </div>
                      <div className="inline-flex items-center gap-1.5 shrink-0">
                        <span className="text-[10px] text-[var(--text-muted)] truncate max-w-[140px]">
                          {egg.moduleTitle}
                        </span>
                        <span className={`px-1.5 py-0.5 rounded-full border text-[10px] font-medium ${rarity.badgeClass}`}>
                          {rarity.label}
                        </span>
                      </div>
                    </div>

                    {unlocked ? (
                      <>
                        <p className="text-xs text-[var(--text-main)] leading-relaxed">
                          {egg.storyReveal}
                        </p>
                        <div className="text-[11px] text-amber-300/90 font-medium">
                          ✦ {egg.rewardNote}
                        </div>
                      </>
                    ) : (
                      <div className="flex items-start gap-1.5 text-[11px] text-[var(--text-muted)] leading-relaxed">
                        <Lock className="w-3.5 h-3.5 shrink-0 mt-0.5 opacity-70" />
                        <span>传闻线索：{egg.hint}</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export default SoloCompanionDock;
