/**
 * Open-Source TRPG Inspired Solo & GM Oracle Spark Tables.
 * Original Chinese adaptation inspired by CC-BY / open-license procedures:
 * - Ironsworn / Starforged (CC-BY 4.0) Action × Theme & Yes/No Oracles
 * - Blades in the Dark SRD (CC-BY 3.0) Devil's Bargain & Flashback Hooks
 * - Cairn (CC-BY-SA 4.0) & Mausritter (CC-BY 4.0) Omens, Curios & Camp Beats
 * - Mothership-inspired non-lethal Panic / Stress Sparks
 *
 * Pure browser-safe module with zero external dependencies.
 */

export type CoreOracleSparkCategory =
  | 'action_theme'
  | 'npc_quirk'
  | 'scene_twist'
  | 'rumor'
  | 'folk_omen'
  | 'wonder_loot';

export type ExtendedOracleSparkCategory =
  | 'devils_bargain'
  | 'flashback_hook'
  | 'panic_omen'
  | 'solo_camp';

export type OracleSparkCategory = CoreOracleSparkCategory | ExtendedOracleSparkCategory;

export type OracleOdds = 'almost_certain' | 'likely' | 'fifty_fifty' | 'unlikely' | 'small_chance';

export interface OracleSparkResult {
  category: OracleSparkCategory;
  label: string;
  text: string;
  roll: number;
}

export interface OracleYesNoResult {
  odds: OracleOdds;
  oddsLabel: string;
  roll: number;
  threshold: number;
  answer: '极度肯定（是，且更有利）' | '是' | '否' | '极度否定（否，且节外生枝）';
  extreme: boolean;
}

const ACTIONS = [
  '隐瞒', '追查', '打破', '守护', '交易', '伪造', '唤醒', '封锁', '背叛', '修补',
  '窃取', '引诱', '召唤', '遗忘', '试探', '追踪', '揭露', '转移', '妥协', '逆转',
  '潜入', '反制', '献祭', '破译', '共鸣', '赎回', '伪装', '孤注一掷', '唤回', '拆解',
  '牵制', '点燃', '倾听', '结盟', '割舍', '倒转'
];

const THEMES = [
  '旧誓言', '秘密通道', '失踪者', '古老遗物', '停摆的钟', '脆弱同盟', '潮水与雾', '虚假身份', '债务与代价', '禁闭之门',
  '微弱光火', '被抹去的记录', '沉睡的守卫', '突发灾厄', '意外援手', '血脉线索', '失窃信物', '失衡的仪式', '暗流谣言', '最后的退路',
  '未寄之信', '错位时刻', '暗室余温', '旧日同窗', '无声证人', '倒悬星图', '双面契约', '潮汐密码', '失声乐谱', '半枚徽章',
  '最后筹码', '禁区回响', '假面恩情', '沉船遗产', '微光萤火', '风眼航标'
];

const NPC_QUIRKS = [
  '每次撒谎前都会下意识摩挲袖口或怀表链',
  '说话格外客气，但从不直视对方超过三秒',
  '随身带着一本字迹极密的小账本，拒绝让人翻看最后一页',
  '总爱把话题引向天气或陈年旧事，似乎在替某人拖延时间',
  '听见特定地名时手上的杯子微微一顿，却强装镇定',
  '对微不足道的小恩惠格外感激，会悄悄塞给你一条私下忠告',
  '习惯把重要物件藏在最显眼的旧铁盒或帽檐夹层里',
  '嘴上说着“别多管闲事”，脚步却一直在往关键方向挪',
  '声称自己失忆或记不清时间，但衣角沾着新鲜的泥灰或机油',
  '极度讨厌噪音，只要压低嗓音就能明显卸下防备',
  '似乎在暗中观察队伍里最安静的那个人',
  '手里握着半张撕裂的旧车票或徽章，正在等能拼上另一半的人',
  '说话总先数三秒再回答，像在脑海里核对另一套台词',
  '只要递上一口热茶或点心，原本绷紧的肩膀就会立刻松下来',
  '对机械滴答声格外敏感，会在钟摆错拍时猛地停住话头',
  '口袋里永远藏着两支不同颜色的粉笔，路过门框总爱悄悄画记号',
  '嘴硬心软，一边嫌弃你们冒失一边却递来最靠谱的备用工具',
  '每当提到十年前的旧事，手指就会无意识轻敲三下桌面',
  '说话时爱用旧戏文或航海俚语打比方，字句里藏着真正警告',
  '看起来只是个爱打瞌睡的看门人，背影却透着久经沙场的警觉'
];

const SCENE_TWISTS = [
  '一盏原本稳定的灯火骤然摇曳熄灭，角落里露出一道反光',
  '门外或头顶传来规律却不属于人类节奏的三下轻叩',
  '某个原本锁死的暗格因为震动松开了一条缝，滑出半页字条',
  '熟悉的气味（潮湿海藻、松脂、焦糖或旧纸灰）突然变浓',
  '原本敌对或冷漠的第三方突然现身，似乎也在找同一件东西',
  '一条看似死路的墙面后传来微弱穿堂风，说明后方另有空间',
  '现场某件物品的时间刻度或摆放角度与刚才记忆中不太一样',
  '远处的钟声、雾号或雷鸣刚好盖住了你们差点暴露的动静',
  '地面或桌面浮现出只有侧光才能看清的刻痕与指引箭头',
  '一名意想不到的熟人或信使留下了一个带暗号的小包裹',
  '原本安全的退路出现异动，逼迫小队在前进与迂回间立刻抉择',
  '某个不起眼的小道具此刻恰好能派上意料之外的大用场',
  '脚下地板发出空洞回响，移开地毯竟露出一道布满新鲜划痕的活板门',
  '一台早已断电的旧装置突然自行亮起三秒，吐出半截坐标或频率',
  '窗外骤起怪风将半张残页卷到脚边，上面的字迹与你们刚查的档案如出一辙',
  '原本守在关键通道的守卫突然被另一侧异响引开，留出黄金十秒窗口',
  '水面或玻璃倒影比真实动作慢了半拍，清晰指出了暗藏开关的位置',
  '一只不怕人的琥珀眼流浪猫跳上高柜，用爪子轻轻拨动了一枚反光钥匙',
  '空气温度骤降两度，呼出的白雾里竟凝出一串指向隐秘角落的脚印',
  '原本沉默的配角忽然压低声音：“如果你们真想活着走出这里，先别推那扇门。”'
];

const RUMORS = [
  '有人说每逢大潮或暴雨夜，老建筑的地下总会传出像时钟上弦一样的声响',
  '失踪者在出事前一晚，曾向本地一位沉默的匠人借过一把特制钥匙',
  '传闻这片区域原本有两条路，官方地图只画了危险的那一条',
  '附近常有人看见微光在无人房间里移动，但走近后只剩一缕冷灰',
  '老一辈坚持认为，只要按古老口令或礼节敲门，守卫就不会发起攻击',
  '一份本该在十年前销毁的清单，最近被人重新抄录并拆成了两半',
  '真正贵重的不是失窃物本身，而是它内部夹层藏着的星图或坐标',
  '某位看起来最胆小的目击者，其实亲眼看见了幕后推手的背影',
  '本地酒馆或集市流传着一条暗号：提对名字就能换来一次免费协助',
  '最近总有小物件不翼而飞，痕迹全都指向高处的钟楼或阁楼',
  '听说把停摆的老怀表倒拨三圈，能听见当年表匠藏在发条里的最后一句遗言',
  '有人在雾夜里听到 19Hz 的低沉回响，竟和百里外某座孤岛的雾号一模一样',
  '守夜人私下传言，最可怕的从来不是锁死的门，而是从内部焊死却没留焊枪的房间',
  '若在危急时递上一份热茶或刚出炉的肉桂点心，连最顽固的守卫都会松口三分',
  '古老账本里凡是记着「七三九」的死当物品，多半不是金银而是镇灾的信物',
  '上一支失败的探索队在离开前，把真正的逃生密道画在了某幅油画或告示板背面',
  '传闻若能在午夜钟响前集齐两件成对的信物，便能无需流血便化解百年执念',
  '酒馆老客总说，摸过门口那只琥珀眼黑猫的冒险者，当晚总能撞见意想不到的彩蛋'
];

const FOLK_OMENS = [
  '屋檐滴水骤然慢了一拍，青石板上的水纹竟逆着巷口往里倒流',
  '无人拨动的黄铜算盘珠“啪”地清脆滑落三颗，恰好拼出失踪日期',
  '雨幕深处传来半句咿呀水磨调戏腔，唱到转折处戛然而止',
  '旧灯笼的油纸内侧映出一道额外人影，掀开帘子却空无一人',
  '供桌香炉里的三炷清香一高两低，青烟笔直指着角落某口旧箱',
  '井水倒影里月亮的缺口与抬头所见完全相反，水面泛起细碎铜锈香',
  '墙根老猫弓背盯着紧闭的雕花木窗，直到远处更鼓敲响才缓缓退开',
  '一张泛黄旧当票被穿堂风卷落脚边，背面的红印日期竟是明晚子时',
  '巷尾摇橹声由远及近，探头望去河面只有一只缓缓旋转的红纸船',
  '青瓷碗沿渗出冰冷细露，指尖轻叩竟发出类似古钟余韵的低鸣',
  '窗纸上掠过一双并排的水袖剪影，院里却连一只飞蛾都没有',
  '原本熄灭的炭炉无风自明，火舌短暂跳出青蓝光晕照亮梁上暗记',
  '门槛内侧的青苔一夜之间长成了指向地库方位的细长箭纹',
  '雨滴落在油纸伞面上忽然敲出“三短一长”的规整更鼓节拍',
  '旧铜镜面起了一层霜白水雾，仿佛刚有人凑近呵过一口冷气',
  '茶盏里的茶叶齐齐竖直浮起，茶汤倒影里多出一座灯火通明的古戏台',
  '廊下风铃在无风的死寂中轻晃三声，紧接着暗渠深处传来潮水退去的叹息',
  '门环上系着的红绳无端解开了死结，顺着风向直直指向最深处的那扇锁门'
];

const WONDER_LOOTS = [
  '一枚会指向最近密门或风眼的微型黄铜星帆指北针',
  '半瓶封存着晨露微光的萤火玻璃瓶，摇晃后可照亮整间暗室',
  '刻有古代风车纹样的银质口哨，吹响后能让发条守卫停顿一回合',
  '一本夹着干压银杏叶的旧航行手记，末页画着被划掉的捷径草图',
  '三颗浸过松脂与蜂蜜的暖身润喉糖，分给队友后立刻提振士气',
  '一串系着红绳的民国老铜钱，关键时刻或许能换来江湖人的方便',
  '一块轻如羽毛的浮空蓝晶碎片，在强风或高空坠落时微微发亮托举',
  '一支雕着猫头鹰羽纹的象牙袖珍望远镜，能看清百米外暗处记号',
  '一卷用蜡纸封好的古旧乐谱，哼出副歌能让焦躁的灵体暂时平静',
  '一只装着星砂的黄铜怀表壳，虽已停摆却在接近真相时微微发烫',
  '两粒由老铜甲虫手工揉制的蜂蜡消音塞，连铜钟贴上都能瞬间噤声',
  '一小瓶清冽的夜绽兰银露，轻嗅一口即可驱散心底盘桓的寒意',
  '一枚印着 1874 年灯塔浮雕的古老守望铜币，投掷时似乎格外偏爱正面',
  '一包用油纸裹好的暖呼呼肉桂脆饼，对任何喜甜生灵都有奇效',
  '一张尚未打孔的空白机械校验卡，可永久定格一条绝不被篡改的记忆',
  '一截刻着矮人祝酒符文的旧锡酒壶，晃动时散发令人安心的烤麦芽香',
  '半枚青瓷莲花平安扣，在接近暗渠或密室机关时会发出微弱清鸣',
  '一枚镀金的微型二十面骰吊坠，据说曾在酒馆壁炉边见证过百场传奇'
];

export const DEVILS_BARGAIN_SPARKS: string[] = [
  '【魔鬼交易 · 声响换破局】你可强行拿到眼前线索或打开锁门，但巨大声响会让公开危机时钟立刻 +1！',
  '【魔鬼交易 · 燃尽照明】你借最后一道强光看清了隐藏暗记，但手电/油灯随即耗尽，场景转入昏暗！',
  '【魔鬼交易 · 欠下人情】在场某位警惕的 NPC 愿意立刻替你解围或指路，但你必须答应替 TA 保守一个棘手秘密。',
  '【魔鬼交易 · 时间透支】你终于拼出缺失的一角真相，代价是潮水/暴雨/敌军推进了一大步。',
  '【魔鬼交易 · 留痕脱身】你惊险穿过险地抢得先机，却在现场遗落了一件能暴露行踪的私人物品。',
  '【魔鬼交易 · 硬扛擦伤】你不顾危险探手抢回关键道具，虽稳稳得手却承受 1–2 点皮外擦伤或震荡。',
  '【魔鬼交易 · 惊鸿直视】你强撑着直视禁忌符号记下了真名或频率，但脑海久久回荡低语（承受少量理智压力）。',
  '【魔鬼交易 · 拆东补西】你用随身工具的某个零件临时修好了眼前机关，但那件工具接下来暂时无法再用。',
  '【魔鬼交易 · 暴露底牌】你为了赢下交涉故意亮出了己方真实筹码，对方虽松口让步却开始对你步步设防。',
  '【魔鬼交易 · 孤注一掷】你把退路彻底封死换来一次毫无后顾之忧的全力突破，此后只能向前不能回头！'
];

export const FLASHBACK_HOOK_SPARKS: string[] = [
  '【闪回筹备 · 备用暗器/工具】“其实出发前我多塞了一截细铁丝/备用电池在靴筒里！”（消耗少量幸运或势头）',
  '【闪回筹备 · 提前踩点】“昨晚路过这里时，我就记下了后窗和水管的位置。”',
  '【闪回筹备 · 旧日人脉】“这位守卫/线人欠我师父半份人情——提这个名号或许管用。”',
  '【闪回筹备 · 暗号约定】“进门前咱们对过手势：我敲两下桌面，你就从侧翼动手！”',
  '【闪回筹备 · 预留退路】“别慌，来之前我在门口门轴塞了枚小木楔，它绝不会彻底反锁。”',
  '【闪回筹备 · 临行查档】“我在图书馆/酒馆随手抄了半页冷门笔记，正好对上眼前这枚纹章！”',
  '【闪回筹备 · 贴身护符】“奶奶临行塞的安神香囊/幸运铜币我还贴身戴着，关键时刻能定定神。”',
  '【闪回筹备 · 调包妙计】“我兜里揣着一只外观一模一样的假怀表/空木匣，现在刚好用来瞒天过海！”',
  '【闪回筹备 · 顺手牵羊】“刚才擦肩而过时，我其实早就顺走了那张备忘纸条的一角。”',
  '【闪回筹备 · 默契掩护】“早在进这间屋子前，我就让搭档守在外面窗台随时接应！”'
];

export const PANIC_OMEN_SPARKS: string[] = [
  '【高压应激 · 肾上腺素飙升】心跳震耳欲聋，你的手虽微微发抖，视野却在危机中诡异地收束得无比清晰！',
  '【高压应激 · 呼吸错拍】你下意识屏住呼吸数秒，反而意外听见了墙壁或地板下极其微弱的异响。',
  '【高压应激 · 疑影重重】余光里每个晃动的影子都像有人逼近，你本能握紧武器随时准备先发制人。',
  '【高压应激 · 执念微颤】你反复核对刚刚找到的物证，生怕记忆被什么东西悄悄改写了一行。',
  '【高压应激 · 护短本能】恐惧没有让你退缩，反而激发了你拼死护住身旁同伴或关键证物的冲动！',
  '【高压应激 · 黑色幽默】荒诞到极点的处境让你忍不住脱口而出了一句冷笑话，竟意外缓和了僵冷空气。',
  '【高压应激 · 寒意刺骨】后颈汗毛倒竖，你强烈预感下一扇门后藏着整场调查最不愿直面的真相。',
  '【高压应激 · 强迫整备】你飞快把松脱的绑带、手电或护甲扣紧两格，用机械动作强行压住心底波澜。',
  '【高压应激 · 恍惚既视】眼前这一幕竟让你产生“我们是不是已经经历过一遍”的强烈错觉。',
  '【高压应激 · 孤勇回光】退路仿佛消失的一瞬，心底反而彻底平静——既然逃不掉，那就掀翻牌桌！'
];

export const SOLO_CAMP_SPARKS: string[] = [
  '【篝火幕间 · 往事一角】趁片刻喘息烤干衣袖，搭档低声聊起当年为何踏上这条冒险路，眼神在火光里格外真诚。',
  '【篝火幕间 · 整理手记】把零散线索摊在膝头重新排布，昏黄灯光下忽然有两个不起眼的细节对上了号！',
  '【篝火幕间 · 分食热饮】一壶温茶或半块肉桂点心在掌心传递，紧张的肩膀终于卸下一半疲惫。',
  '【篝火幕间 · 内心直觉】安静下来时，直觉在心底轻声敲门：“刚才那个 NPC 停顿的半秒，绝对藏着真话。”',
  '【篝火幕间 · 检修装备】给手电擦去水汽、替刀刃或扳手上油，清脆的金属咬合声让人重拾底气。',
  '【篝火幕间 · 轻声打赌】搭档笑着跟你打赌下一扇门后是财宝还是麻烦，冲淡了单人探险的孤寂感。',
  '【篝火幕间 · 窗外异景】远方的星光、雾海或细雨在此刻美得像一幅油画，让你想起这场旅程为何值得坚持。',
  '【篝火幕间 · 秘密誓约】你在心底默念本次冒险最想守护的人或真相，决心无论代价都要走到终点。',
  '【篝火幕间 · 轻松吐槽】回想起刚才那次狼狈却惊险的举动，连一向严肃的随行搭档都忍不住笑出声来。',
  '【篝火幕间 · 意外信物】抖落外套尘土时，竟从口袋夹层掉出一枚不知何时沾上的奇特徽记或纸角。'
];

/**
 * Core 6 Oracle Spark categories (strictly 6 entries for backward compatibility with existing tests & UI).
 */
export const ORACLE_SPARK_CATEGORIES: Array<{ id: CoreOracleSparkCategory; label: string; hint: string }> = [
  { id: 'action_theme', label: '行动×主题', hint: 'Ironsworn 经典双词灵感，激发即兴剧情方向' },
  { id: 'npc_quirk', label: 'NPC 怪癖', hint: '一秒赋予路人或关键人物立体记忆点' },
  { id: 'scene_twist', label: '场景突变', hint: '冷场或转场时立刻抛出一个扣人心弦的小变数' },
  { id: 'rumor', label: '酒馆传闻', hint: '随时塞给玩家的半真半假线索钩子' },
  { id: 'folk_omen', label: '民俗异象', hint: '中式志怪与悬疑氛围专用诡谲兆头' },
  { id: 'wonder_loot', label: '奇观小物', hint: '随手奖励玩家的奇幻道具、信物与探索惊喜' }
];

/**
 * Supplemental v4.0 Open-Source inspired Oracle tables (Blades in the Dark / Mothership / BG3 Camp).
 */
export const EXTENDED_ORACLE_CATEGORIES: Array<{ id: ExtendedOracleSparkCategory; label: string; hint: string }> = [
  { id: 'devils_bargain', label: '魔鬼交易', hint: 'Blades in the Dark 灵感：自愿承接戏剧代价换取破局' },
  { id: 'flashback_hook', label: '闪回筹备', hint: '倒叙宣告“出发前早有布置”，瞬间化险为夷' },
  { id: 'panic_omen', label: '高压应激', hint: 'Mothership 灵感：紧张时刻的角色心流与戏骨演出' },
  { id: 'solo_camp', label: '篝火幕间', hint: 'BG3 / Ironsworn 灵感：单人旅伴闲聊、复盘与暖心喘息' }
];

export const ALL_ORACLE_SPARK_CATEGORIES: Array<{ id: OracleSparkCategory; label: string; hint: string }> = [
  ...ORACLE_SPARK_CATEGORIES,
  ...EXTENDED_ORACLE_CATEGORIES
];

export const ORACLE_ODDS_OPTIONS: Array<{ id: OracleOdds; label: string; threshold: number }> = [
  { id: 'almost_certain', label: '几乎必然 (90%)', threshold: 90 },
  { id: 'likely', label: '很可能 (75%)', threshold: 75 },
  { id: 'fifty_fifty', label: '五五开 (50%)', threshold: 50 },
  { id: 'unlikely', label: '不太可能 (25%)', threshold: 25 },
  { id: 'small_chance', label: '一线生机 (10%)', threshold: 10 }
];

function randomInt(max: number, randomFn: () => number): number {
  const n = Math.floor(randomFn() * max);
  return Math.max(0, Math.min(max - 1, n));
}

export function rollOracleSpark(category: OracleSparkCategory, randomFn: () => number = Math.random): OracleSparkResult {
  if (category === 'action_theme') {
    const aIdx = randomInt(ACTIONS.length, randomFn);
    const tIdx = randomInt(THEMES.length, randomFn);
    const roll = aIdx * 3 + (tIdx % 3) + 1;
    return {
      category,
      label: '行动 × 主题',
      text: `「${ACTIONS[aIdx]}」+「${THEMES[tIdx]}」`,
      roll
    };
  }
  const tableMap: Record<Exclude<OracleSparkCategory, 'action_theme'>, { label: string; items: string[] }> = {
    npc_quirk: { label: 'NPC 怪癖', items: NPC_QUIRKS },
    scene_twist: { label: '场景突变', items: SCENE_TWISTS },
    rumor: { label: '酒馆传闻', items: RUMORS },
    folk_omen: { label: '民俗异象', items: FOLK_OMENS },
    wonder_loot: { label: '奇观小物', items: WONDER_LOOTS },
    devils_bargain: { label: '魔鬼交易', items: DEVILS_BARGAIN_SPARKS },
    flashback_hook: { label: '闪回筹备', items: FLASHBACK_HOOK_SPARKS },
    panic_omen: { label: '高压应激', items: PANIC_OMEN_SPARKS },
    solo_camp: { label: '篝火幕间', items: SOLO_CAMP_SPARKS }
  };
  const table = tableMap[category] ?? tableMap.rumor;
  const idx = randomInt(table.items.length, randomFn);
  return {
    category,
    label: table.label,
    text: table.items[idx],
    roll: idx + 1
  };
}

export function rollDevilsBargainSpark(randomFn: () => number = Math.random): OracleSparkResult {
  return rollOracleSpark('devils_bargain', randomFn);
}

export function rollFlashbackHookSpark(randomFn: () => number = Math.random): OracleSparkResult {
  return rollOracleSpark('flashback_hook', randomFn);
}

export function rollPanicOmenSpark(randomFn: () => number = Math.random): OracleSparkResult {
  return rollOracleSpark('panic_omen', randomFn);
}

export function rollSoloCampSpark(randomFn: () => number = Math.random): OracleSparkResult {
  return rollOracleSpark('solo_camp', randomFn);
}

export function rollYesNoOracle(odds: OracleOdds, randomFn: () => number = Math.random): OracleYesNoResult {
  const meta = ORACLE_ODDS_OPTIONS.find((o) => o.id === odds) ?? ORACLE_ODDS_OPTIONS[2];
  const roll = randomInt(100, randomFn) + 1; // 1..100
  const yes = roll <= meta.threshold;
  const isDoubles = roll % 11 === 0 || roll === 1 || roll === 100;
  const answer = yes
    ? isDoubles || roll <= Math.max(5, Math.floor(meta.threshold * 0.2))
      ? '极度肯定（是，且更有利）'
      : '是'
    : isDoubles || roll >= Math.min(96, meta.threshold + Math.floor((100 - meta.threshold) * 0.85))
      ? '极度否定（否，且节外生枝）'
      : '否';
  return {
    odds: meta.id,
    oddsLabel: meta.label,
    roll,
    threshold: meta.threshold,
    answer,
    extreme: answer.startsWith('极度')
  };
}
