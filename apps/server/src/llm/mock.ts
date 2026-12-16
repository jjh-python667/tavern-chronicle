import type { LlmSettings } from '@tavern/core';
import type { IntentProposal, LlmAdapter, ProposeIntentInput, StreamNarrationInput } from './adapter.js';

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

type WorldTheme =
  | 'tutorial'
  | 'campus'
  | 'train'
  | 'lighthouse'
  | 'acorn_bell'
  | 'dnd_ruins'
  | 'dnd_academy'
  | 'manor'
  | 'orpheus';

interface ThemeFlavor {
  ambient: string[];
  successCue: string[];
  critCue: string;
  failCue: string[];
  fumbleCue: string;
  sanCue: string;
  combatHitCue: string;
  combatMissCue: string;
  dialogueReply: string[];
  arrival: (loc: string) => string;
}

const THEME_FLAVORS: Record<WorldTheme, ThemeFlavor> = {
  tutorial: {
    ambient: [
      '老钟表铺里的摆钟还在滴答作响，窗外细雨在暖黄的灯晕里拉出银丝。柜台后的陈伯双手发颤，目光死死盯着那扇半掩的木门。',
      '黄铜齿轮与旧机油的气息在空气里散开，雨滴打在临街玻璃上。一缕淡淡的星铜微光从地板缝隙间若隐若现。'
    ],
    successCue: [
      '你俯身细看，灯光恰好斜照在玻璃碎碴边缘——一串极其新鲜的淡金色铜粉沿着柜台拐角一路延伸向后方的老旧储藏室。陈伯倒吸一口凉气：“错不了！那就是星铜怀表漏出来的星砂，贼人一定还躲在后屋！”',
      '你的目光敏锐地掠过杂乱的钟表零件，立刻锁定了半枚沾着雨泥的鞋印与几粒微微发亮的星铜碎屑。痕迹还没干透，窃贼离去绝不超过三分钟。',
      '指尖轻拂过柜台木沿，一抹细微却醒目的金属粉尘留在指腹上——顺着这串轨迹望去，通往储藏室的门栓正微微晃动着。'
    ],
    critCue:
      '电光石火间，你的眼力简直如鹰隼般锐利！不仅一眼看穿了星铜粉末的走向，甚至连窃贼撤退时勾破衣角留下的灰布纤维、以及储藏室木门门轴松动的角度都尽收眼底——你已抢占了绝对先机。',
    failCue: [
      '昏暗的煤气灯光在碎玻璃上折出刺眼的反光，你翻找了片刻，一时没能分辨出有效痕迹。就在这时，后屋门板忽然传来一声轻微的碰撞声。',
      '雨声敲得玻璃窗咚咚作响，干扰了你的专注。你暂时未能找到确凿证据，但空气里那股潮湿的泥土腥味似乎正从储藏室门缝飘出来。'
    ],
    fumbleCue:
      '你刚一弯腰，脚底却不小心踩滑了一块碎玻璃，清脆的“咔嚓”声在寂静的表铺里格外刺耳——门后的黑影明显惊动了一下，脚步瞬间加快！',
    sanCue:
      '怀表表盘上那圈奇异的星辰刻痕忽然在你眼前微微扭曲，耳畔掠过一阵仿佛来自深空钟摆的回响，令你后背瞬间渗出一层冷汗。',
    combatHitCue:
      '你抓住对方重心不稳的破绽果断欺身而上，沉闷的撞击声在狭小的储藏室里炸开！蒙面窃贼痛呼一声向后踉跄，怀里那枚星铜怀表险些脱手飞出。',
    combatMissCue:
      '储藏室堆满的旧木箱限制了挥击角度，对方狼狈地缩身矮了一截，堪堪擦着你的衣袖滑开，反手抓起墙角木架试图阻挡你的追击。',
    dialogueReply: [
      '老钟表匠陈伯扶住老花镜，声音仍有点发紧：“大概七八分钟前吧，我正低头修摆轮，忽然前厅玻璃‘啪’地炸开——回头只看见一截灰布衣角闪向后门！你看柜台这儿还有点发亮的粉，咱们先从这查起？”',
      '陈伯朝后屋木门小心地抬了抬下巴，压低嗓门：“前门铜锁明明好好扣着，贼人多半还没跑远……你要是先翻账簿比对昨晚交表的时间，或者贴近后门先听听动静，我都搭把手！”'
    ],
    arrival: (loc) =>
      `你推开吱呀作响的木门，踏入「${loc}」。空气里弥漫着潮湿木屑与淡淡铜锈味，窗台边一道鬼祟的黑影正手忙脚乱地扒着窗框，指缝间隐约透出星铜怀表的冷光！`
  },
  campus: {
    ambient: [
      '暴雨拍打着旧理学楼斑驳的铁窗，走廊尽头的安全出口绿灯忽明忽暗。一阵极低的嗡鸣仿佛贴着混凝土墙面缓缓爬过，让人耳膜隐隐发紧。',
      '停电后的教学楼静得能听见彼此的呼吸声。手电光柱扫过脱落的墙皮，楼上似乎又传来了半声像是拖拽椅子的闷响。'
    ],
    successCue: [
      '强光手电定格在阴影一角，你的判断一针见血——潮湿的灰尘中藏着常人极易错过的破绽，一条指向失踪室友周屿与五年前旧案的线索正悄然浮出水面。',
      '你屏住呼吸顺着细微的违和感摸索过去，很快在斑驳的漆面与旧单据之间发现了关键端倪。走廊里的低频嗡鸣仿佛也在这一刻停顿了一拍。',
      '借助手电斜射出的阴影轮廓，原本隐匿在杂物背后的异常细节一览无遗——看来这里在你们到来前不久，确实有人匆忙来过。'
    ],
    critCue:
      '你的直觉准得令人起鸡皮疙瘩！手电光刚一扫过，不仅完整捕捉到隐藏最深的细节，连对方刻意掩盖的时间顺序与行动路径都在你脑中拼出了清晰的轮廓。',
    failCue: [
      '忽明忽暗的红光晃得人眼睛发涩，你在杂乱的旧实验器材间翻找了半天，暂时一无所获。反倒是楼上传来的低频嗡鸣，似乎比刚才更响了一分。',
      '雨声与老楼管道的回响搅在一起，让你一时难以集中精神。你没能看出明显异常，但隐约觉得走廊尽头的暗影比刚才靠近了一步。'
    ],
    fumbleCue:
      '脚边不知何时滚落的一只空玻璃烧杯被你无意踢翻，“哗啦”一声碎裂的脆响在空荡楼道里层层回荡——头顶四楼的暗红灯光猛地闪烁了两下！',
    sanCue:
      '那阵 19Hz 的低频共振骤然穿透耳膜，走廊墙壁在视野边缘仿佛像水面般轻微起伏。你猛地咬住舌尖才强迫自己稳住心神，冷汗已顺着鬓角滑落。',
    combatHitCue:
      '危急关头你毫不退缩，手电强光直刺对方视野的同时顺势一记利落反制！沉重的撞击令黑影发出一声失真的嘶鸣，被迫向后退开半步。',
    combatMissCue:
      '昏暗光线让距离感出现了一丝偏差，对方如同滑腻的影子般贴着墙面闪了开去，走廊里只余下一阵带着潮气的冷风。',
    dialogueReply: [
      '走廊冷风灌进衣领，身旁的同伴下意识握紧了手电。“别分散得太远，”有人压低声音提醒道，“刚停电时我好像看见值班室还有半杯热茶，四楼的红灯也在闪……咱们是先查清楚门卫留下的记录，还是直接上楼？”',
      '湿冷的空气里飘着淡淡的臭氧味，学姐苏晴停在楼梯拐角回头望了你们一眼，欲言又止：“五年前那次实验事故之后，404 室的隔音门就锁死了……如果周屿真的进去了，他肯定拿到过值班室的钥匙。”'
    ],
    arrival: (loc) =>
      `手电光柱划破漆黑雨夜，你们脚步轻缓地进入了「${loc}」。空气明显冷了几度，某种若有若无的低频震动正从脚底水泥地隐隐传来，令人不寒而栗。`
  },
  train: {
    ambient: [
      '蒸汽机车发出一声悠长的汽笛，车轮撞击铁轨的“哐当”声沉闷而有节奏。车窗外是大片翻滚的铅灰色浓雾，黄铜壁灯在丝绒窗帘上投出摇曳的暖光。',
      '车厢连接处灌进一丝夹杂着煤烟与海盐味的寒风。邻座乘客压低帽檐装作熟睡，餐车端来的红茶在瓷杯里泛起细密的涟漪。'
    ],
    successCue: [
      '你借着车厢晃动自然地调整视线，敏锐地从黄铜铭牌与地毯压痕中发现了常人忽略的破绽——这趟午夜特快隐藏的秘密，正一点点露出冰山一角。',
      '在列车穿过隧道的明暗交替间，你的目光精准锁定了那个极不协调的细节。一抹细微的异常仿佛在无声诉说着第七节车厢失踪前的最后片刻。',
      '你不动声色地记下眼前的蛛丝马迹，丝绒座椅边缘的划痕与潮湿水渍拼凑出一段耐人寻味的经过。'
    ],
    critCue:
      '列车颠簸丝毫没能动摇你的洞察力！你不仅看穿了表层伪装，更顺藤摸瓜洞悉了对方留下的暗记与真实意图，整个推理拼图骤然明朗。',
    failCue: [
      '车厢忽然驶过一段道岔，剧烈的左右摇晃打乱了你的观察。等站稳脚跟时，走廊另一端的人影已经拉上包厢木门，一时难以再寻突破。',
      '浓重的雪茄烟气与蒸汽嘶鸣干扰了你的判断，这番搜寻暂未发现实质破绽，只觉得车厢里的气氛愈发凝重。'
    ],
    fumbleCue:
      '列车猛然一阵急刹般的颠簸，你手肘撞翻了小桌上的银质茶匙，清脆的金属落地声立刻引来了半个车厢乘客警惕的侧目！',
    sanCue:
      '车窗外的浓雾里似乎闪过一张贴在玻璃上的苍白轮廓，待你定睛再看却只剩蜿蜒的雨痕，一股难以言喻的寒意顺着脊背直冲天灵盖。',
    combatHitCue:
      '狭窄的包厢过道里避无可避，你借着列车惯性漂亮地发力命中要害！对方闷哼一声撞在胡桃木壁板上，怀中的物件叮当作响。',
    combatMissCue:
      '车厢恰好剧烈一晃，你的攻势擦着对方的呢子大衣掠过，只削断了一粒黄铜纽扣，对方顺势退到餐车门边摆出戒备姿态。',
    dialogueReply: [
      '身穿深蓝制服的列车长抬手扶了扶怀表链，神情紧绷却强作镇定：“各位贵客，前方的雾气太重，我们暂时不能贸然停车……关于第七节车厢的传闻，还请别在走廊里大声议论，免得惊扰了其他包厢的先生。”',
      '蒸汽管道发出一声低沉的泄气鸣响，邻座的同伴把声音压到只有你们能听见：“听见刚才列车长的话了吗？他在躲避我们的视线。要不要趁换班的空当去查查行李架和车厢连接处？”'
    ],
    arrival: (loc) =>
      `拉响沉重的黄铜拉手，你们顺着摇晃的过道步入「${loc}」。煤烟、旧皮革与一丝莫名的潮冷气息迎面扑来，窗外浓雾翻涌，仿佛将整列火车与外界彻底隔绝。`
  },
  dnd_ruins: {
    ambient: [
      '营地篝火噼啪作响，火星顺着晚风飘向墨蓝色的天幕。林道尽头的太阳石废墟沉默地矗立在暮色中，残破的符文拱门下隐约传来哥布林尖细的窃笑声。',
      '山谷晚风卷起干枯的松针，火光在你们的兵刃与铠甲上跳动。远处石阶深处飘出一缕刺鼻的焦烟，冒险的号角已然近在咫尺。'
    ],
    successCue: [
      '你的冒险者直觉精准无误！拨开缠绕在石柱上的枯藤后，一道新鲜的拖拽痕迹与刻在石缝里的隐秘记号清晰地展现在眼前，为小队指明了绝佳的突破口。',
      '你放轻脚步细细端详，很快从泥土中的爪印深浅与哨兵换防的空档里摸清了敌情——只要配合得当，你们完全可以打对方一个措手不及。',
      '经验丰富的你一眼识破了粗糙伪装下的端倪，关键细节已牢牢掌握在手中，小队的士气为之一振。'
    ],
    critCue:
      '堪称教科书般的英雄级洞察！你不仅一眼看穿所有暗哨与机关布局，甚至发现了敌人仓皇间遗落的一处绝佳伏击高地，全队瞬间占据压倒性优势！',
    failCue: [
      '暮色在乱石间拉出交错的阴影，你仔细搜寻了一圈却被茂密灌木挡住了视线。远处石门后传来一阵金属磕碰声，哥布林巡逻队似乎正在换岗。',
      '晚风卷起一阵沙尘迷了眼，你暂时没能分辨出有效痕迹，反倒听见前方灌木丛里传来一声警惕的低咕噜。'
    ],
    fumbleCue:
      '你脚下一块松动的碎石猛地滚落石阶，“咕噜噜”一路砸进废墟深处！阴影里顿时响起几声尖锐刺耳的哥布林警报嚎叫！',
    sanCue:
      '太阳石碑上残存的古老诅咒符文骤然泛起诡异紫芒，一股沉重威压扑面而来，令你心跳猛然漏了一拍。',
    combatHitCue:
      '寒光一闪！你的招式势大力沉、精准突破了敌人的格挡，兵器撕裂空气狠狠砸中目标！火星与尘土四溅，对手发出凄厉惨叫，身形剧烈摇晃！',
    combatMissCue:
      '敌人怪叫着就地一滚，你势在必得的一击重重斩在风化的太阳石柱上，崩起一串耀眼的火星——对方龇牙咧嘴地举起锈刃准备反扑！',
    dialogueReply: [
      '矮人铁匠博林用满是老茧的大手拍了拍木箱，胡子一抖：“那些绿皮小贼昨天夜里摸进营地，抢走了咱们镇子的符文匣！我看你们几个都是好手——废墟北口有几个放风的哨兵，你们打算正面强攻，还是悄悄摸进去？”',
      '篝火映亮了同伴坚毅的脸庞，武器出鞘的轻鸣在林间回荡。“前排顶上，后排留意法术和补给，”同伴冲你点了点头，“只要摸清废墟门楼的布防，咱们随时可以动手！”'
    ],
    arrival: (loc) =>
      `你们握紧兵刃、并肩踏入「${loc}」。古老的太阳石刻在火把与暮光下泛着微弱金辉，空气里弥漫着松脂焦烟与潜伏敌意的味道。`
  },
  dnd_academy: {
    ambient: [
      '星坠学院的穹顶流淌着银蓝色的奥术星辉，悬空铜环在半空中发出清越的共鸣。远处的秘法钟楼顶端，一道不稳定的紫金色电弧正悄然跳动。',
      '古老书卷与臭氧交织的魔法气息在回廊间流转。地砖上铭刻的防护符文微微闪烁，似乎在预警某个正在苏醒的秘法异变。'
    ],
    successCue: [
      '奥术感知与你的判断完美契合！在流动的星光残影之中，你清晰捕捉到了失衡魔力节点的流向，解开钟楼异象的关键钥匙已呼之欲出。',
      '你细细辨识浮现在空气里的微弱符文纹路，很快锁定了一处被人动过手脚的秘法锚点——真相正随着魔力潮汐缓缓显形。',
      '你精准捕捉到了常人难以察觉的魔网涟漪，一条清晰的线索正引导着你们迈向下一层秘境。'
    ],
    critCue:
      '惊人的奥术直觉！你不仅瞬间洞察了符文阵列的全部运转逻辑，更看出了其中暗藏的共鸣捷径，连空气中的星尘都仿佛为你欢呼雀跃！',
    failCue: [
      '钟楼传来的魔力脉冲一阵紊乱，耀眼的星辉干扰了你的观测。你暂时没能读出隐藏信息，但能感到塔顶的能量正越聚越浓。',
      '复杂的古代星象铭文在微光下显得晦涩难辨，这番探查暂未收获突破，或许换个角度或借助同伴的专长会有转机。'
    ],
    fumbleCue:
      '指尖魔力微微一颤，你不慎触动了边缘一道警戒微光！一阵清脆的铜铃鸣响顿时回荡在整座回廊，惊动了暗处徘徊的构装守卫！',
    sanCue:
      '星象仪瞬间投射出无数重重叠叠的深空星轨，浩瀚而冰冷的维度回响令你短暂眩晕，呼吸急促了几分。',
    combatHitCue:
      '光华骤放！你的攻势如流星般精准命中要害，璀璨的奥术火花在半空炸裂，敌方防线被硬生生撕开一道缺口！',
    combatMissCue:
      '对手周身泛起一层微弱偏折力场，你的攻势擦着边缘划过，在石地上留下一道焦黑印记——战斗仍在胶着！',
    dialogueReply: [
      '银发导师轻敲着星纹法杖，神色凝重地望向高耸的钟楼：“午夜星潮前必须稳住钟楼核心，否则整个东翼的秘法结界都会反噬。你们几位新生里既有擅长奥秘的，也有能近身护卫的，先商量好怎么分工吧。”',
      '几枚发光的星屑缓缓飘过你们肩头，同伴抬头看向回廊深处：“听，钟摆的节奏乱了……咱们要不要先检查一下附近的星象铭板，再决定走哪条楼梯上去？”'
    ],
    arrival: (loc) =>
      `星光沿着拱廊石柱倾斜而下，你们踏入了「${loc}」。空气中漂浮着细碎的奥术尘埃，远处钟楼齿轮咬合的低鸣在耳畔回荡。`
  },
  manor: {
    ambient: [
      '暴雨敲打着布莱克伍德庄园高耸的彩绘窗棂，壁炉余烬在黑胡桃木地板上拉出长长的摇曳剪影。老宅深处仿佛隐藏着某种久被尘封的呼吸。',
      '煤油灯火苗随穿堂风轻轻摇曳，褪色油画上先祖们的目光似乎正静静注视着访客的一举一动。'
    ],
    successCue: [
      '你的观察细腻而冷静。在烛光与暗影交错的缝隙间，一处细微的刮痕与不合常理的灰尘纹路立刻落入眼帘——这座古宅远没有表面那么平静。',
      '你放缓呼吸细查四周，很快从陈旧木料与泛黄书页的细节里揪出了关键破绽，一条指向庄园隐秘往事的线索正在显现。',
      '指尖掠过冰冷的雕花边缘，微弱的松动感让你瞬间确信这里大有文章，下一步的调查方向豁然开朗。'
    ],
    critCue:
      '令人屏息的敏锐洞察！在摇曳微光中，你不仅发现了隐藏最深的机关与物证，连这间屋子曾经发生过的变故都在你眼前清晰还原。',
    failCue: [
      '雷声恰在此时滚过庄园屋顶，晃动的灯影遮蔽了细微痕迹。你暂未找出实质破绽，却隐约听见二楼木廊传来一声极轻的吱呀。',
      '尘封已久的古宅气息扑面而来，你翻找片刻尚无头绪，四周的寂静却让人愈发感到背后发凉。'
    ],
    fumbleCue:
      '你不慎碰倒了柜角一只银质烛台，沉闷的撞击声在寂静大厅里久久回荡——阴影深处似乎有什么东西随之停住了脚步！',
    sanCue:
      '一股违背常理的森然寒意顺着脊椎猛然窜上后脑。你的太阳穴突突直跳，耳边仿佛响起低沉而遥远的呢喃，提醒着你这座宅邸绝非寻常之地。',
    combatHitCue:
      '千钧一发之际你稳住身形、精准出击！沉重的一击实打实落在目标身上，在昏暗大厅中激起一阵尘埃与压抑的嘶嚎。',
    combatMissCue:
      '昏暗的烛光误导了距离，对方诡异地扭身避开了你的正面攻势，黑影顺着雕花廊柱迅疾滑向侧面！',
    dialogueReply: [
      '暴雨顺着窗玻璃蜿蜒流下，老宅里的壁钟敲响了沉闷的一声。同伴拉紧风衣领口低声道：“这屋子太安静了，连管家都没露面……咱们是先仔细搜查眼前这间屋子，还是去听听走廊那头的动静？”',
      '炉火发出轻微的噼啪声，泛黄的信纸在桌面微颤。空气里弥漫着旧书与雨水的气息，仿佛在静静等待你们迈出揭开真相的下一步。'
    ],
    arrival: (loc) =>
      `厚重的橡木门缓缓推开，你们踏入了「${loc}」。烛火微颤，陈年木香与雨夜寒气交织扑面而来，寂静之中暗流涌动。`
  },
  lighthouse: {
    ambient: [
      '咸涩的浓雾裹着灰岬黑礁缓缓翻涌，浪潮拍在石堤上的闷响与海底每隔七拍传来的黄铜雾号声交替回荡。',
      '塔身铸铁扶手凝满冰凉水珠，远方航道浮标在雾海深处若隐若现地摇着铜铃，潮水正一寸寸漫上低矮的木栈桥。'
    ],
    successCue: [
      '防风灯的暖黄光晕恰好扫过潮湿石缝——你一眼识破了被海盐掩盖的关键刻痕与字迹，思路瞬间豁然开朗！',
      '你在海风呼啸与雾号余韵之间捕捉到了最细微的机械异响与痕迹，所有零散的片段骤然连成了清晰的航线。'
    ],
    critCue:
      '海雾仿佛在这一瞬为你让开了一条缝隙！你以老练航海家般的精准眼力一次看穿了灯塔机械、潮汐暗门与七拍雾号背后的全部关联！',
    failCue: [
      '浓重的海雾打湿了镜片与视线，咸风吹得油灯火苗剧烈摇曳，你一时没能辨清潮湿石壁上的细微痕迹。',
      '一声低沉的七拍雾号恰好从礁石下方震上来，震得铁梯嗡嗡发抖，打断了你方才的专注观察。'
    ],
    fumbleCue:
      '脚下沾满海藻的湿石板猛地一滑！你重重磕在铸铁栏杆上发出刺耳回响，下方潮汐洞里的回声仿佛立刻有了反应！',
    sanCue:
      '雾海深处那一声不属于人类灯塔的古老低鸣直穿耳膜，恍惚间你竟觉得漆黑浪峰之下正有无数青铜巨目缓缓睁开。',
    combatHitCue:
      '你迎着海风稳住重心果断出手，沉实一击在狭窄石阶上爆发巨响，直接将扑来的黑影逼退至礁石边缘！',
    combatMissCue:
      '湿滑的苔藓与翻卷浓雾搅乱了落点，对手借着浪花拍岸的掩护倏然缩回阴影之中。',
    dialogueReply: [
      '老船夫老陈把防风油灯往胸前紧了紧，嗓音沙哑：“灰岬这座塔守了半个世纪，海因茨老头绝不会平白无故断灯……你们先去底层值班室瞧瞧他的日志，别硬往黑礁下面闯！”',
      '实习守塔员小周压低声音指向螺旋铁梯：“灯室里的菲涅耳大棱镜像是被什么铜块卡死了，下面海蚀洞每隔七拍就响一次，听得人心里直发毛……”'
    ],
    arrival: (loc) =>
      `咸湿海风卷着冷雾迎面扑来，你踏入「${loc}」。石墙缝隙里渗出细密水珠，远近起伏的潮声与低沉雾号提醒着你们大潮正在逼近。`
  },
  acorn_bell: {
    ambient: [
      '晨雾裹着淡淡松果香和刚出炉的肉桂味拂过树根小巷，蘑菇路灯在微风里轻轻摇晃，远处水车磨坊传来咯吱咯吱的木轴声。',
      '阳光透过百年老橡树的金黄树冠洒下斑驳光点，黄铜齿轮与柔软干草在微缩冒险者眼里宛如一座宏伟而温暖的奇幻城堡。'
    ],
    successCue: [
      '你的小胡须敏锐地抖了抖，立刻锁定了那道带着肉桂面粉与银白绒羽的关键线索——真不愧是霜叶镇最机灵的小侠！',
      '借着萤火提灯柔和的微光，你灵巧地看穿了机关与通道的窍门，连旁边的松果路标似乎都在替你们喝彩！'
    ],
    critCue:
      '太漂亮了！你像一阵轻盈的秋风般完成了堪称完美的动作，不仅一眼看透所有机关细节，连半点灰尘都没沾上斗篷！',
    failCue: [
      '一阵调皮的穿堂秋风卷起半片落叶糊住了视线，你扑了个空，小爪子上沾了一层雪白的面粉。',
      '巨大的黄铜齿轮恰好转过半格挡住了视线，这次尝试稍差一点火候，不过周围还有好几条巧妙的捷径可以绕过去。'
    ],
    fumbleCue:
      '哎呀！你一脚踩在圆滚滚的松子壳上滑出了老远，叮铃咣啷碰响了一排小顶针，头顶阁楼的干草堆里似乎传来一声轻轻的翻身响动！',
    sanCue:
      '抬头望见月影下猫头鹰领主如巨塔般巍峨的羽翼轮廓，你忍不住缩了缩耳朵，但立刻握紧了手里的针剑与纽扣盾。',
    combatHitCue:
      '绣花针细剑划出一道灵巧银弧，稳稳点中对手破绽，帅气的一击瞬间为小队抢回了主动权！',
    combatMissCue:
      '对方敏捷地扑腾了一下翅膀或翻滚躲开，卷起一小团绒毛和面粉尘雾。',
    dialogueReply: [
      '面包师皮普急忙塞给你一小块热乎乎的肉桂脆饼：“多亏了你们！顺着面粉爪印进苔藓磨坊准没错，记得千万别硬惹阁楼里脾气倔的老铜甲虫匠人，夸夸他的齿轮准管用！”',
      '老铜甲虫匠人扶了扶黄铜小目镜，哼了一声：“想无声抱走橡果钟？光凭蛮力可不行——先拿好我的蜂蜡消音诀窍，再走窗棂暗梯！”'
    ],
    arrival: (loc) =>
      `你抓稳背包带，轻巧地跃入「${loc}」。松木、面粉与微光的暖香扑面而来，一场像绘本般精致的小小大冒险正展开在眼前！`
  },
  orpheus: {
    ambient: [
      '南太平洋的墨黑海水在舷窗外凝固成一道静止的弧，沙龙里的机械钟卡在 1999-12-31 23:59:60 不再跳动。广播里传来德尔菲-99 温和而克制的电子嗓音，走廊远处却隐约响起水密隔离门落锁的沉重回声。',
      '咸涩海雾贴着双层钢化窗静止不动，气动传输管在墙角发出一声轻促的抽气呜咽。某块旧表盘上的数字微微闪了一下，像被人悄悄擦写过一行时间戳。'
    ],
    successCue: [
      '你的目光冷峻而敏锐，在静止的海雾微光下立刻抓住了物理痕迹与广播辞令之间那道难以自圆其说的裂隙——德尔菲-99 刻意淡化的环节，恰恰露出了破绽。',
      '指尖顺着冷硬金属边缘与发黄纸页逐一核对，异常的时间线碎片终于对上了咬合口。远处的对讲机里似乎也随之响起了一声清晰的电流确认音。',
      '强光照亮了阴影深处几乎被擦拭殆尽的实证，与常规航行逻辑格格不入的细节正迅速拼出俄耳甫斯号真正的秘密。'
    ],
    critCue:
      '电光石火的极致洞察！你不仅当场锁死了不可篡改的物理铁证，甚至连广播滤镜试图掩饰的时间错位与逆向弹道一并看穿——船舱空气仿佛骤然降了两度，底层监测灯猛地闪烁了一下。',
    failCue: [
      '船载照明恰在此时出现了一瞬微妙的电压跌落，终端屏幕闪过几行杂乱的干扰码。你暂时没能抠出足够完整的证物，反倒听见水密门那头传来轻微的走动回响。',
      '海水倒影在观测窗上晃出重重虚影，打乱了你的比对节奏。广播里德尔菲-99 温柔地劝你先去沙龙喝杯热茶压压惊，但那份刻意的安抚反而令人更感不安。'
    ],
    fumbleCue:
      '你手滑碰响了墙边的黄铜报警阀！尖锐的金属震颤穿过整条走廊，船载广播瞬间切成冰冷的警戒提示音——暗处的闺秒裂隙仿佛也随之扩宽了一线！',
    sanCue:
      '怀表与船钟同时发出一声违背物理常理的逆向咔哒声——你的视野里短暂闪过自己二十年后满手黑油污站在底舱里的残影，剧烈的时空眩晕令指尖冰凉。',
    combatHitCue:
      '你在狭窄舱道里抓准对方动作僵直的半秒果断出手！沉闷撞击在钢制舱壁间震开回声，逆向闪烁的黑影发出刺耳的谐波嘶鸣被迫退开！',
    combatMissCue:
      '时间错位感让那道黑影仿佛提前半拍滑开半寸，你的攻势重重砸在冷硬舱壁上震起一串火花，对方立刻伺机贴近！',
    dialogueReply: [
      '广播喇叭传出德尔菲-99 始终温和理性的合成音：“各位贵宾，主甲板与二层之间的压力平衡正例行校准，请保持冷静并在沙龙等待通知。”但墙角气动传输管突然“砰”地弹出一枚还带着冰碴的黄铜胶囊。',
      '站在暗处的老轮机长眯起浑浊的眼，拇指无意识摩挲着掌心一道陈年旧疤，沙哑低语：“别信喇叭里那位‘好管家’的每一句宽心话……当年按下水密门锁死键的人，可不止一个。”'
    ],
    arrival: (loc) =>
      `厚重的气密舱门在身后滑闭，你踏入「${loc}」。空气里浮动着低温溴化银、陈年机油与高压静电的清冽气息，船钟依然悬在 23:59:60 的最后一刻。`
  }
};

function detectWorldTheme(sys: string, lastUser: string): WorldTheme {
  const corpus = `${sys}\n${lastUser}`;
  if (/零秒乘客|俄耳甫斯|德尔菲-99|闰秒|气动传输管|天球观测厅/.test(corpus)) return 'orpheus';
  if (/星铜怀表|老钟表匠|陈伯|偷表贼|新手实训/.test(corpus)) return 'tutorial';
  if (/雾灯守望塔|灰岬|菲涅耳|海蚀洞|海因茨|七拍雾号/.test(corpus)) return 'lighthouse';
  if (/微光鼠堡|橡果钟|霜叶镇|榛果|猫头鹰领主|皮普/.test(corpus)) return 'acorn_bell';
  if (/子夜四〇四|旧理学实验楼|周屿|404|苏晴|校园/.test(corpus)) return 'campus';
  if (/雾港末班车|蒸汽列车|第七节车厢|列车长/.test(corpus)) return 'train';
  if (/星坠学院|秘法钟楼|奥术|星象/.test(corpus)) return 'dnd_academy';
  if (/灰岩哨站|哥布林|太阳石废墟|博林|AC\s*\d+|法术位|dnd5e/i.test(corpus)) return 'dnd_ruins';
  return 'manor';
}

function extractCurrentLocation(sys: string): string {
  const m = sys.match(/场景:\s*([^(\n]+?)(?:\s*\(|\n|$)/);
  return m ? m[1].trim() : '当前区域';
}

/**
 * Built-in zero-key Chinese AI-GM Storyteller Adapter.
 * Strictly reads ONLY the projected `messages` passed into it (never queries DB),
 * ensuring Fog-of-War isolation tests apply identically to built-in storyteller and real LLMs.
 */
export class MockLlmAdapter implements LlmAdapter {
  readonly modelId = 'local-mock-chronicle-v1';

  async proposeIntent(input: ProposeIntentInput): Promise<IntentProposal> {
    const text = input.userInput.trim();
    const pickSkill = (candidates: string[], fallback: string) =>
      candidates.find((s) => input.availableSkills.includes(s)) ?? fallback;

    const clue = input.lockedClues?.find((c) => c.skills?.length);
    const skill = clue?.skills?.find((s) => s === 'SAN' || input.availableSkills.includes(s));
    if (clue && skill) {
      return {
        actionType: skill === 'SAN' ? 'SAN_CHECK' : 'ATTEMPT_CHECK',
        payload: { skillName: skill, difficulty: clue.difficulty },
        onSuccess: { clueId: clue.clueId, locationId: input.destination?.id }
      };
    }
    if (input.destination) {
      return { actionType: 'SPEAK', payload: { locationId: input.destination.id } };
    }
    if (/暗格|密信|机关|夹层/.test(text)) {
      return {
        actionType: 'ATTEMPT_CHECK',
        payload: {
          actorId: input.actorId,
          skillName: pickSkill(['侦查', '调查', '察觉'], input.availableSkills[0] ?? '侦查'),
          difficulty: 'hard',
          bonusDice: 0,
          penaltyDice: 0,
          pushed: false
        }
      };
    }
    if (/观察|查看|检查|搜索|搜查|勘察|调查|翻找|扫视|察觉/.test(text)) {
      return {
        actionType: 'ATTEMPT_CHECK',
        payload: {
          actorId: input.actorId,
          skillName: pickSkill(['侦查', '察觉', '调查'], input.availableSkills[0] ?? '侦查'),
          difficulty: 'regular',
          bonusDice: 0,
          penaltyDice: 0,
          pushed: false,
          stakes: '能否捕捉现场细微痕迹。',
          reason: text
        }
      };
    }
    if (/倾听|偷听|听一听|聆听|声响|声音|脚步|动静/.test(text)) {
      return {
        actionType: 'ATTEMPT_CHECK',
        payload: {
          actorId: input.actorId,
          skillName: pickSkill(['聆听', '察觉'], input.availableSkills[0] ?? '聆听'),
          difficulty: 'regular',
          bonusDice: 0,
          penaltyDice: 0,
          pushed: false,
          stakes: '辨别楼上或阴影处的细微动静。',
          reason: text
        }
      };
    }
    if (/撬锁|开锁|锁芯/.test(text)) {
      return {
        actionType: 'ATTEMPT_CHECK',
        payload: {
          actorId: input.actorId,
          skillName: pickSkill(['撬锁', '巧手'], input.availableSkills[0] ?? '撬锁'),
          difficulty: 'regular',
          bonusDice: 0,
          penaltyDice: 0,
          pushed: false,
          stakes: '失败可能折断撬锁工具并留下划痕。',
          reason: text
        }
      };
    }
    if (/书架|资料|典籍|笔记|日记|翻阅|档案/.test(text)) {
      return {
        actionType: 'ATTEMPT_CHECK',
        payload: {
          actorId: input.actorId,
          skillName: pickSkill(['图书馆使用', '调查', '奥秘'], input.availableSkills[0] ?? '图书馆使用'),
          difficulty: 'regular',
          bonusDice: 0,
          penaltyDice: 0,
          pushed: false,
          reason: text
        }
      };
    }
    if (/潜行|悄悄|屏住呼吸|摸过去|隐匿/.test(text)) {
      return {
        actionType: 'ATTEMPT_CHECK',
        payload: {
          actorId: input.actorId,
          skillName: pickSkill(['潜行', '隐匿'], input.availableSkills[0] ?? '潜行'),
          difficulty: 'regular',
          bonusDice: 0,
          penaltyDice: 0,
          pushed: false,
          reason: text
        }
      };
    }
    if (/询问|说服|套话|交涉|质问|打听/.test(text)) {
      return {
        actionType: 'ATTEMPT_CHECK',
        payload: {
          actorId: input.actorId,
          skillName: pickSkill(['说服', '话术', '游说', '心理学', '洞悉'], input.availableSkills[0] ?? '话术'),
          difficulty: 'regular',
          bonusDice: 0,
          penaltyDice: 0,
          pushed: false,
          reason: text
        }
      };
    }

    return {
      actionType: 'SPEAK',
      payload: {
        actorId: input.actorId,
        text
      }
    };
  }

  async streamNarration(input: StreamNarrationInput, onDelta: (chunk: string) => void): Promise<string> {
    const sys = input.messages.find((m) => m.role === 'system')?.content ?? '';
    const lastUser = [...input.messages].reverse().find((m) => m.role === 'user')?.content ?? '';
    const swipe = input.swipeIndex ?? 0;
    const theme = detectWorldTheme(sys, lastUser);
    const flavor = THEME_FLAVORS[theme];
    const location = extractCurrentLocation(sys);
    const seed = swipe + input.messages.length;

    const checkMatch = lastUser.match(/\[规则检定结果\]\s*([^\n]+)/);
    const itemMatch = lastUser.match(/\[道具使用\]\s*([^\n]+)/);
    const deductionHit = lastUser.match(/\[推理成立\]\s*([^\n]+)/);
    const deductionMiss = lastUser.match(/\[推理未中\]\s*([^\n]+)/);
    const sanMatch = lastUser.match(/\[理智检定\]\s*([^\n]+)/);
    const cocCombatMatch = lastUser.match(/\[CoC 战斗对抗\]\s*([^\n]+)/);
    const dndAttackMatch = lastUser.match(/\[D&D 攻击\]\s*([^\n]+)/);
    const spellMatch = lastUser.match(/\[施法\]\s*([^\n]+)/);
    const healMatch = lastUser.match(/\[治疗\/急救\]\s*([^\n]+)/);
    const restMatch = lastUser.match(/\[休整\]\s*([^\n]+)/);
    const luckMatch = lastUser.match(/\[消耗幸运\]\s*([^\n]+)/);
    const destinyMatch = lastUser.match(/\[命运事件卡\]\s*([^\n]+)/);
    const momentumMatch = lastUser.match(/\[消耗团队势头\]\s*([^\n]+)/);
    const saveMatch = lastUser.match(/\[豁免检定\]\s*([^\n]+)/);
    const deathSaveMatch = lastUser.match(/\[死亡豁免\]\s*([^\n]+)/);
    const clueMatch = lastUser.match(/\[线索公开\]\s*([^\n]+)/);
    const partnerRadioMatch = lastUser.match(/\[对讲机跨轨通信\]\s*([^\n]+)/);
    const truthBreachMatch = lastUser.match(/\[底层物理校验\]\s*([^\n]+)/);
    const delphiStage = sys.match(/\[元叙事叙述滤镜[^\n]*\((disguised|glitching|exposed)\)\]/)?.[1];
    const sceneMatch = lastUser.match(/\[场景切换\] 地点: ([^·\n]+)/);
    const dialogueMatch = lastUser.match(/\[玩家\/角色发言\]\s*([^:：]+)[:：]\s*([^\n]+)/);
    const kpAssistMatch = lastUser.match(/\[KP 辅助草稿请求\]\s*([^\n]+)/);
    const npcMatch = lastUser.match(/\[AI 队友扮演请求\]\s*([^\n]+)/);
    const summaryMatch = lastUser.includes('[长团剧情纪要请求]');

    let full = '';

    if (summaryMatch) {
      const recentFacts = sys.match(/已确认正史事实:\s*([^\n]+)/)?.[1] ?? '初步线索正在汇拢';
      const clues = sys.match(/已公开线索:\s*([^\n]+)/)?.[1] ?? '仍在调查初期';
      full = `【当前阶段剧情纪要】\n• 当前舞台：${location}\n• 已掌握线索：${clues}\n• 重要正史：${recentFacts}\n• 下一步焦点：队伍正顺着眼前的发现继续深入，记得留意生命、理智与团队势头的余量。`;
    } else if (kpAssistMatch) {
      const hint = kpAssistMatch[1].trim();
      full = `${hint ? `顺着「${hint}」的走向，` : ''}${flavor.ambient[seed % flavor.ambient.length]}\n\n此刻不妨由主持人邀请一名行动最靠前的玩家进行关键检定，决定谁最先察觉暗处的变化。`;
    } else if (partnerRadioMatch) {
      const replyText = partnerRadioMatch[1].split('回应:')[1]?.trim() || '对讲机传来沙沙杂音，N+1 轨搭档正在另一条切片等待你们联动。';
      full = `你按下手持对讲机的通话键，滋啦作响的电流穿过隔离门两侧的时间差——\n\n${replyText}`;
    } else if (truthBreachMatch) {
      const breachText = truthBreachMatch[1].trim();
      full =
        delphiStage === 'exposed'
          ? `冰冷的物理校验码撕破了一切掩饰：**${breachText}**。广播里的德尔菲-99 终于停止了安抚辞令，只余下功利主义主脑低沉精准的倒计时回响。`
          : delphiStage === 'glitching'
            ? `刚落定的数据与现场物证发生刺眼冲突——**${breachText}**。广播里德尔菲-99 停顿了半秒，随即试图用“海雾电离引起传感器漂移”来掩盖这道裂缝。`
            : `一组赤裸的物理校验读数骤然跳出常规日志——**${breachText}**。在温和的船载广播声底下，有什么关键事实正在浮出水面。`;
    } else if (npcMatch) {
      const npcName = npcMatch[1].trim();
      const lines = [
        `${npcName}压低声音凑到你身旁，目光警惕地扫过四周：“先别急着硬闯，你看前方的动静不太对劲……要不要由擅长观察的同伴先探一探路？我在后面替你看着！”`,
        `${npcName}轻轻拍了拍你的肩膀，语气带着默契：“放心动手吧，我帮你盯着退路和侧翼。要是情况不对，咱们立刻互相照应！”`
      ];
      full = lines[seed % lines.length];
    } else if (cocCombatMatch) {
      const line = cocCombatMatch[1];
      const hit = line.includes('-> 命中');
      const counter = line.includes('反击命中');
      const major = line.includes('重伤');
      if (hit) {
        full = `${flavor.combatHitCue}${major ? '\n\n沉重的创伤令战局瞬间倾斜，对方几乎难以维持站姿！' : '\n\n趁胜追击还是拉开身位稳住阵脚，现在正是决断的时刻。'}`;
      } else if (counter) {
        full = `对手竟抓住了你出招瞬间的空档悍然反击！一阵火辣辣的剧痛袭来，你急忙后撤半步稳住呼吸——这场交锋比预想的更加凶险。`;
      } else {
        full = flavor.combatMissCue;
      }
    } else if (dndAttackMatch) {
      const line = dndAttackMatch[1];
      const crit = line.includes('暴击命中');
      const hit = line.includes('命中');
      if (crit) {
        full = `命运之刃在刹那间迸发出耀眼弧光！${flavor.combatHitCue}\n\n这一记石破天惊的致命重击几乎震慑了全场，同伴们忍不住发出一声低呼！`;
      } else if (hit) {
        full = flavor.combatHitCue;
      } else {
        full = flavor.combatMissCue;
      }
    } else if (spellMatch) {
      const spellName = spellMatch[1].match(/「([^」]+)」/)?.[1] ?? '秘法';
      full = `古老的咒文自唇齿间倾泻而出，指尖瞬间勾勒出流转的星纹！「${spellName}」的光辉照亮了「${location}」的每一寸阴影，空气因澎湃的魔力微微震颤，战局随之改写。`;
    } else if (healMatch) {
      full = `你迅速取出随身补给稳住呼吸，温热的力量与利落的包扎很快止住了疼痛。气色渐渐缓和下来，你们重新做好了迎接下一场考验的准备。`;
    } else if (restMatch) {
      full = `你们在相对安全的角落稍作喘息。紧绷的神经终于得到了片刻舒缓，体力与精力正一点点回到巅峰状态，远处的风声却提醒着你们旅程尚未结束。`;
    } else if (luckMatch) {
      full = `千钧一发之际，仿佛连命运都微微侧目！原本眼看要功亏一篑的局面在最后半秒奇迹般反转——你抓住这稍纵即逝的契机，硬生生把局势掰回了正轨！`;
    } else if (destinyMatch) {
      const title = destinyMatch[1].match(/「([^」]+)」/)?.[1] ?? '命运转折';
      full = `命运的轮盘悄然转动，「${title}」的涟漪瞬间席卷了「${location}」。冥冥之中的变数已经落子，接下来的每一步都将更加扣人心弦。`;
    } else if (momentumMatch) {
      full = `全队默契瞬间点燃！积蓄已久的团队势头化作一股昂扬的冲劲，让你在接下来的关键一搏中格外笃定从容。`;
    } else if (deathSaveMatch) {
      const line = deathSaveMatch[1];
      if (line.includes('revive')) {
        full = `在意识彻底坠入黑暗的前一瞬，强烈的求生意志猛然把你拉回现实！你剧烈咳嗽着睁开双眼，奇迹般地重新撑起了身体！`;
      } else if (line.includes('success')) {
        full = `微弱却顽强的心跳在胸膛里再次响起——你咬牙抵住了死神的拉扯，同伴焦急的呼唤正从耳畔渐渐清晰。`;
      } else {
        full = `寒意顺着指尖一点点蔓延，视野边缘被黑暗吞噬。情况万分危急，急需队友立刻伸出援手！`;
      }
    } else if (saveMatch) {
      const ok = saveMatch[1].includes('成功');
      full = ok
        ? `危机降临的刹那，你的本能与韧性救了你一命！你惊险地稳住身形，硬生生顶住了这波突如其来的冲击。`
        : `突如其来的压迫超出了预料，你没能完全避开余波，身体微微一沉——必须赶紧调整姿态应对接下来的局面。`;
    } else if (sanMatch) {
      full = flavor.sanCue;
    } else if (itemMatch) {
      const body = itemMatch[1].trim();
      full = body.includes('驱散昏暗')
        ? `${body}\n\n明亮的光束瞬间划破了压抑的阴影，墙角与门缝的轮廓重新清晰起来，众人悬着的心也跟着稳了半分。`
        : `${body}\n\n道具的效果已经落在账上，接下来怎么走，还是桌上的人说了算。`;
    } else if (deductionHit) {
      full = `${deductionHit[1].trim()}\n\n几条原本散开的线索忽然咬合。这一下是你们自己拼出来的，房间里的空气都跟着亮了一度。`;
    } else if (deductionMiss) {
      const body = deductionMiss[1].trim();
      full = body.includes('正中要害')
        ? '你盯着桌上的线索反复对照——其中已有关键的一块拼图对上了味儿，只是旁边还少一条真正严丝合缝的佐证。不妨留住最可疑的那条，换个角度再试（不会受罚）。'
        : '这几条线索暂时还对不上。没有人因此受罚，把它们先别在推理板上，等下一条再试。';
    } else if (checkMatch) {
      const line = checkMatch[1];
      const succeeded = line.includes('结果=成功');
      const tier = line.match(/等级=([^,，\s]+)/)?.[1] ?? '';
      const skillName = line.match(/检定「([^」]+)」/)?.[1] ?? '行动';
      const hook = line.match(/钩子=([^|]+)/)?.[1]?.trim();
      const drama = line.match(/戏剧=(.*?)(?=\s+(?:差额=|钩子=)|\s*$)/)?.[1]?.trim();
      const npcShiftMatch = line.match(/\[NPC态度变化:([^\]]+)\]/);
      const npcNote = npcShiftMatch
        ? npcShiftMatch[1].includes('撬开隐秘情报')
          ? `\n\n对方原本紧绷的防线终于松动——${npcShiftMatch[1].replace(',撬开隐秘情报', '')}，压低声音道出了一句藏了许久的隐秘实情（已在左侧「剧情」NPC 档案中解锁）。`
          : `\n\n这番交锋明显改变了气氛（${npcShiftMatch[1]}）。`
        : '';
      const darknessNote =
        line.includes('昏暗受阻') && !succeeded
          ? '\n\n伸手不见五指的黑暗严重拖累了你的视线——如果背包里有手电、打火机或火把，先点亮它驱散昏暗会事半功倍。'
          : '';
      const tail =
        drama?.includes('只差') || drama?.includes('险')
          ? '差的就是这一线，桌上还有幸运、势头，或者换个角度。'
          : tier === 'fumble' || drama?.includes('大失败') || drama?.includes('丑')
            ? '别在原地硬撞。换条路，或者让同伴先拉你一把。'
            : succeeded
              ? '趁这一下还热，决定下一步怎么用。'
              : '失败没有把路封死。换技能、绕开，或请同伴补上。';
      const conciseMode = sys.includes('简洁快节奏');
      if (hook) {
        full = conciseMode
          ? `${hook}${npcNote}${darknessNote}`
          : `${hook}${drama ? `（${drama}）` : ''}${npcNote}${darknessNote}\n\n${tail}`;
      } else if (tier === 'critical') {
        full = `${flavor.critCue}${npcNote}`;
      } else if (tier === 'fumble') {
        full = `${flavor.fumbleCue}${npcNote}${darknessNote}`;
      } else if (succeeded) {
        const base = flavor.successCue[seed % flavor.successCue.length];
        full =
          (swipe === 0
            ? base
            : `凭着扎实的「${skillName}」功底，${base}`) + npcNote;
      } else {
        const base = flavor.failCue[seed % flavor.failCue.length];
        full =
          (swipe === 0
            ? base
            : `这一次「${skillName}」没能如愿奏效。${base}`) + npcNote + darknessNote;
      }
    } else if (sceneMatch) {
      full = flavor.arrival(sceneMatch[1].trim());
    } else if (dialogueMatch) {
      const spoken = dialogueMatch[2].trim();
      const knownClues = sys.match(/已公开线索:\s*([^\n]+)/)?.[1]?.trim();
      const isDarkNow = sys.includes('当前场景陷入昏暗');
      if (isDarkNow && /黑|暗|灯|亮|手电|火把/.test(spoken)) {
        full = `周围一片漆黑，只能勉强辨出墙面与门框的模糊轮廓。在「${location}」盲目摸索容易吃暗亏——不妨先从右侧背包点亮手电、打火机或火把。`;
      } else if (/线索|推理|分析|总结|整理/.test(spoken)) {
        full = knownClues
          ? `你们在「${location}」低声把目前已掌握的线索摊开对照：${knownClues}。如果觉得其中两三条隐约指向同一件事，随时可以点开左侧「线索推理板」拼合验证。`
          : `目前「${location}」桌面上还没有拿到实打实的物证——不妨先仔细搜查眼前最显眼的异常物件，或找在场的人套套话。`;
      } else if (/受伤|治疗|急救|休息|药|状态/.test(spoken)) {
        full = `众人稍微放慢了脚步检查各自的伤势与装备。在「${location}」贸然硬撑并不可取，需要包扎或稳住心神时，可以直接使用右侧角色卡里的急救道具或短暂休整。`;
      } else if (/商量|同伴|大家|队友|分工/.test(spoken)) {
        full = `${flavor.ambient[seed % flavor.ambient.length]}\n\n众人围拢过来低声交换了眼色。简短的商议让原本紧绷的气氛安稳了不少——接下来由谁打头阵、先探查哪一处，全看你们的决定。`;
      } else {
        full = flavor.dialogueReply[seed % flavor.dialogueReply.length];
      }
    } else {
      full = flavor.ambient[seed % flavor.ambient.length];
    }

    if (sceneMatch && !full.includes(sceneMatch[1].trim()) && !cocCombatMatch && !dndAttackMatch) {
      full = `${flavor.arrival(sceneMatch[1].trim())}\n\n${full}`;
    }

    if (clueMatch) {
      const clueBody = clueMatch[1].trim();
      full = `${full ? `${full}\n\n` : ''}一道至关重要的真相浮出水面——**${clueBody}**。这条线索已经记入你们的线索板，也许正是撬动下一幕剧情的钥匙。`;
    }

    if (theme === 'orpheus') {
      const stage = sys.match(/元叙事叙述滤镜 · 德尔菲-99 \((\w+)\)/)?.[1];
      const broadcast = stage === 'exposed'
        ? '扬声器里，海浪的底噪突然消失了。「不用再核对了。你们读到哪一页，哪一页就归我改写。」'
        : stage === 'glitching'
          ? '「刚才那份记录是……演习样本。」德尔菲停顿了两次。「请以刚刚打印的这一份为准。」纸槽里，旧页的墨还没干。'
          : '「夜航校时会稍有延迟，请各位安心。」德尔菲把报时声调得很轻，恰好盖住了舱壁里的第三声敲击。';
      const radio = /对讲机|林昼|跨轨|传输管/.test(lastUser)
        ? ' 对讲机响了。林昼压低声音：「先别回答。你敲一下，我在下一轮敲两下。」' : '';
      full = broadcast + radio + '\n\n' + full;
    }

    // Stream smoothly like a live narrator writing across the stage
    const chunkSize = 8;
    let emitted = '';
    for (let i = 0; i < full.length; i += chunkSize) {
      if (input.signal?.aborted) break;
      const piece = full.slice(i, i + chunkSize);
      emitted += piece;
      onDelta(piece);
      await sleep(8);
    }
    return emitted;
  }

  async testConnection(_settings: LlmSettings): Promise<{ ok: boolean; detail: string }> {
    return { ok: true, detail: '内置剧情引擎已就绪，无需 API Key 即可体验完整跑团叙事、检定与战斗。' };
  }
}
