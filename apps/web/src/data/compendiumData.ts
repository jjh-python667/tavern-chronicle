export type CompendiumRuleset = 'coc7e-subset' | 'dnd5e-subset';
export type CompendiumCategory = 'all' | 'skill' | 'spell' | 'condition' | 'rule';

export interface CompendiumEntry {
  id: string;
  ruleset: CompendiumRuleset;
  category: Exclude<CompendiumCategory, 'all'>;
  name: string;
  enName: string;
  badge: string;
  summary: string;
  detail: string;
  command?: string;
}

export const COMPENDIUM_ENTRIES: CompendiumEntry[] = [
  // ================= CoC 7e Skills (18) =================
  {
    id: 'coc_sk_spot', ruleset: 'coc7e-subset', category: 'skill', name: '侦查', enName: 'Spot Hidden',
    badge: '基础 25%', summary: '观察现场隐藏物品、暗门、血迹、脚印或埋伏者。',
    detail: '视觉排查最常用技能，允许一次孤注一掷（Push），失败后通常引发噪音或暴露行踪。', command: '/r 侦查'
  },
  {
    id: 'coc_sk_listen', ruleset: 'coc7e-subset', category: 'skill', name: '聆听', enName: 'Listen',
    badge: '基础 20%', summary: '隔墙偷听对话、分辨黑暗走廊的脚步声与低语。',
    detail: '黑暗场景、浓雾、隔门探察时的首选技能；大失败可能听见幻听并损失 1 点 SAN。', command: '/r 聆听'
  },
  {
    id: 'coc_sk_library', ruleset: 'coc7e-subset', category: 'skill', name: '图书馆使用', enName: 'Library Use',
    badge: '基础 20%', summary: '从档案馆、旧报纸、日记簿或校园学籍册翻找线索。',
    detail: '每次检索通常耗时 1–4 小时，高成功等级能直接发现被刻意撕毁或涂改的页边批注。', command: '/r 图书馆使用'
  },
  {
    id: 'coc_sk_psych', ruleset: 'coc7e-subset', category: 'skill', name: '心理学', enName: 'Psychology',
    badge: '基础 10%', summary: '察言观色，判断 NPC 是否在撒谎、隐瞒或心虚。',
    detail: '规则上通常由 KP 暗骰裁决；可直接在 NPC 卡片点击「察言观色」触发互动记录。', command: '/r 心理学'
  },
  {
    id: 'coc_sk_fasttalk', ruleset: 'coc7e-subset', category: 'skill', name: '话术', enName: 'Fast Talk',
    badge: '基础 5%', summary: '短时间内用花言巧语唬住守卫、宿管或混入禁区。',
    detail: '见效快但破绽大，数小时后对方往往会回过味来；持久劝说建议改用「说服」。', command: '/r 话术'
  },
  {
    id: 'coc_sk_persuade', ruleset: 'coc7e-subset', category: 'skill', name: '说服', enName: 'Persuade',
    badge: '基础 10%', summary: '有理有据地长期打动、拉拢 NPC 或争取官方配合。',
    detail: '耗时较久但稳定可靠，成功后能让警惕或中立 NPC 提升信任态度。', command: '/r 说服'
  },
  {
    id: 'coc_sk_charm', ruleset: 'coc7e-subset', category: 'skill', name: '魅惑', enName: 'Charm',
    badge: '基础 15%', summary: '凭借亲和力、仪态或幽默迅速博得对方好感。',
    detail: '适合非正式场合套近乎、讨要钥匙或缓和紧张气氛。', command: '/r 魅惑'
  },
  {
    id: 'coc_sk_intimidate', ruleset: 'coc7e-subset', category: 'skill', name: '威吓', enName: 'Intimidate',
    badge: '基础 15%', summary: '依靠气势、武器亮明或把柄迫使对方吐露实情。',
    detail: '虽然见效迅速，但可能把 NPC 推向「敌对」或招致事后报复。', command: '/r 威吓'
  },
  {
    id: 'coc_sk_stealth', ruleset: 'coc7e-subset', category: 'skill', name: '潜行', enName: 'Stealth',
    badge: '基础 20%', summary: '放轻脚步贴近警戒区、绕过守卫或躲在柜后避风头。',
    detail: '与哨兵的「侦查 / 聆听」对抗；黑暗或噪声环境 KP 常给予奖励骰。', command: '/r 潜行'
  },
  {
    id: 'coc_sk_brawl', ruleset: 'coc7e-subset', category: 'skill', name: '格斗', enName: 'Fighting (Brawl)',
    badge: '基础 25%', summary: '近身搏击、制服窃贼、破门踹锁或使用短刀棍棒。',
    detail: '遇袭时也可选择「反击」而非「闪避」，双方同步比拼成功等级，反击成功还能顺势造成伤害！', command: '/r 格斗'
  },
  {
    id: 'coc_sk_dodge', ruleset: 'coc7e-subset', category: 'skill', name: '闪避', enName: 'Dodge',
    badge: '基础 DEX/2', summary: '躲开近战挥砍、落石陷阱或飞扑而来的怪物。',
    detail: '在近战对抗中，防守方与攻击方平手时由「闪避方」获胜；高敏捷角色生存核心。', command: '/r 闪避'
  },
  {
    id: 'coc_sk_firstaid', ruleset: 'coc7e-subset', category: 'skill', name: '急救', enName: 'First Aid',
    badge: '基础 30%', summary: '战地紧急包扎，恢复 1d3 HP 并稳住濒死伤员。',
    detail: '同一次重伤后通常只能在危急 1 小时内做一次成功急救；濒死状态急救成功可脱离立即死亡。', command: '/r 急救'
  },
  {
    id: 'coc_sk_medicine', ruleset: 'coc7e-subset', category: 'skill', name: '医学', enName: 'Medicine',
    badge: '基础 1%', summary: '专业手术、验尸死因推断、毒理分析与深度疗伤。',
    detail: '医疗条件下成功医学可恢复 1d4 HP，常可与「急救」配合连续施治。', command: '/r 医学'
  },
  {
    id: 'coc_sk_occult', ruleset: 'coc7e-subset', category: 'skill', name: '神秘学', enName: 'Occult',
    badge: '基础 5%', summary: '辨识民俗忌讳、古籍咒印、招魂阵法与伪装仪式。',
    detail: '区别于高危的「克苏鲁神话」，神秘学涵盖民间巫蛊、宗教符号与炼金典故。', command: '/r 神秘学'
  },
  {
    id: 'coc_sk_mythos', ruleset: 'coc7e-subset', category: 'skill', name: '克苏鲁神话', enName: 'Cthulhu Mythos',
    badge: '初始 0%', summary: '直视不可名状真相后留下的禁忌知识。',
    detail: '该技能会永久降低你的理智上限（99 - 克苏鲁神话）；不可常规学习提升。', command: '/r 克苏鲁神话'
  },
  {
    id: 'coc_sk_track', ruleset: 'coc7e-subset', category: 'skill', name: '追踪', enName: 'Track',
    badge: '基础 10%', summary: '沿着泥地鞋印、滴落油渍、拖拽痕迹追寻失踪目标。',
    detail: '暴雨或人群踩踏后会提高为困难或极难检定。', command: '/r 追踪'
  },
  {
    id: 'coc_sk_locksmith', ruleset: 'coc7e-subset', category: 'skill', name: '锁匠 / 机械', enName: 'Locksmith',
    badge: '基础 1%', summary: '无损开启挂锁档案柜、保险箱或停电老旧闸刀。',
    detail: '未携带合适工具时难度提升或附加惩罚骰；成功不惊动屋内守卫。', command: '/r 锁匠'
  },
  {
    id: 'coc_sk_history', ruleset: 'coc7e-subset', category: 'skill', name: '历史 / 科学', enName: 'History',
    badge: '基础 5%', summary: '考据建筑建造年代、旧日惨案背景或机械声学原理。',
    detail: '能替调查团提前排雷或解读老旧铭牌日期暗号。', command: '/r 历史'
  },

  // ================= CoC 7e Rules (8) =================
  {
    id: 'coc_rl_grades', ruleset: 'coc7e-subset', category: 'rule', name: '1d100 四档成功等级', enName: 'Success Levels',
    badge: '核心规则', summary: '骰出数值 <= 目标值即成功；越低越强！',
    detail: '常规成功 <= 技能；困难成功 <= 技能/2；极难成功 <= 技能/5；出目 1 为大成功（01），96–100 视情况大失败。'
  },
  {
    id: 'coc_rl_luck', ruleset: 'coc7e-subset', category: 'rule', name: '消耗幸运改命', enName: 'Spending Luck',
    badge: '翻盘神技', summary: '检定只差几分没过？直接扣除等量「幸运值」强行凑成成功！',
    detail: '普通检定与困难检定可按差值 1:1 烧幸运；大失败或理智/幸运检定本身不可靠幸运强改。', command: '使用技能点与幸运'
  },
  {
    id: 'coc_rl_push', ruleset: 'coc7e-subset', category: 'rule', name: '孤注一掷 (Push Roll)', enName: 'Pushed Roll',
    badge: '高风险重投', summary: '非战斗/非SC检定失败后，若能给出「更拼命的新方式」可请求重投。',
    detail: '若第二次仍旧失败，KP 会施加实质代价（砸坏道具、发出巨响、被当场抓住或掉血）。'
  },
  {
    id: 'coc_rl_bonus', ruleset: 'coc7e-subset', category: 'rule', name: '奖励骰与惩罚骰', enName: 'Bonus & Penalty Dice',
    badge: '十位骰调整', summary: '额外多投一颗十位数 1d10：奖励选较小十位，惩罚选较大十位。',
    detail: '黑暗无光、受伤、时间紧迫常见 1 个惩罚骰；队友配合助阵或道具辅助可得 1 个奖励骰。'
  },
  {
    id: 'coc_rl_wound', ruleset: 'coc7e-subset', category: 'rule', name: '重伤与濒死机制', enName: 'Major Wound & Dying',
    badge: '生存边界', summary: '单次承受 >= floor(最大HP/2) 伤害即进入「重伤」，需 CON 检定防昏迷。',
    detail: '重伤状态下 HP 归零将陷入「濒死」，每轮需做体质检定保命直到他人成功「急救」稳住伤势。'
  },
  {
    id: 'coc_rl_san', ruleset: 'coc7e-subset', category: 'rule', name: '理智检定 (SC) 与疯狂', enName: 'Sanity Check',
    badge: '精神防御', summary: '直面超自然异象时掷 1d100 <= 当前 SAN：成功掉少、失败掉多。',
    detail: '单次掉 5+ SAN 需过 INT 检定防「临时疯狂 (1d10 轮)」；1 小时累计掉 1/5 当前 SAN 触发「不定性疯狂」。', command: '/sc 0/1d6 见证异象'
  },
  {
    id: 'coc_rl_combat', ruleset: 'coc7e-subset', category: 'rule', name: '闪避 vs 反击抉择', enName: 'Combat Defense',
    badge: '近战博弈', summary: '被近战攻击时可选「闪避」（保命优先，平手防方胜）或「反击」（高险换伤）。',
    detail: '选反击并赢过对方成功等级时，不仅躲开或吃下攻击，还能当场回敬武器/拳脚伤害！'
  },
  {
    id: 'coc_rl_growth', ruleset: 'coc7e-subset', category: 'rule', name: '幕间技能成长', enName: 'Skill Improvement',
    badge: '幕后变强', summary: '本场成功用过的技能可勾选，在幕间/结团掷 1d100。',
    detail: '掷出结果 > 当前技能值（或 >= 96）即可增加 1d10 点熟练度；可通过右侧人物卡「成长」一键结算。'
  },

  // ================= D&D 5e Spells (16) =================
  {
    id: 'dnd_sp_firebolt', ruleset: 'dnd5e-subset', category: 'spell', name: '火焰箭', enName: 'Fire Bolt',
    badge: '0环 戏法', summary: '120 尺远程法术攻击，命中造成 1d10 火焰伤害，可点燃可燃物。',
    detail: '不消耗法术位，最可靠的稳定远程法系输出手段。', command: '/cast 火焰箭 0'
  },
  {
    id: 'dnd_sp_light', ruleset: 'dnd5e-subset', category: 'spell', name: '光亮术 / 微光', enName: 'Light',
    badge: '0环 戏法', summary: '触碰一件物体使其散发明亮白光（半径 20 尺明亮 + 20 尺微光），驱散普通黑暗。',
    detail: '无人类黑暗视觉队友的地下城必备戏法，不消耗法术位。', command: '/cast 光亮术 0'
  },
  {
    id: 'dnd_sp_magehand', ruleset: 'dnd5e-subset', category: 'spell', name: '法师之手', enName: 'Mage Hand',
    badge: '0环 戏法', summary: '在 30 尺内召唤隐形飘浮魔手，远程推门、拾取可疑道具或试探陷阱。',
    detail: '不能攻击或举起超过 10 磅物体，但最适合“防老六机关”。', command: '/cast 法师之手 0'
  },
  {
    id: 'dnd_sp_guidance', ruleset: 'dnd5e-subset', category: 'spell', name: '神导术', enName: 'Guidance',
    badge: '0环 专注', summary: '触碰队友，使其在 1 分钟内任意一次属性/技能检定额外加 1d4！',
    detail: '团队合作核心戏法（需保持专注），开锁/交涉前记得拍一个。', command: '/cast 神导术 0'
  },
  {
    id: 'dnd_sp_missile', ruleset: 'dnd5e-subset', category: 'spell', name: '魔法飞弹', enName: 'Magic Missile',
    badge: '1环 塑能', summary: '射出 3 枚必中力场飞弹（每枚 1d4+1 力场伤害），可分摊或集火同一目标。',
    detail: '无需掷攻击检定，100% 稳定补刀、逼迫敌人做专注豁免的神技。', command: '/cast 魔法飞弹 1'
  },
  {
    id: 'dnd_sp_cure', ruleset: 'dnd5e-subset', category: 'spell', name: '疗伤术', enName: 'Cure Wounds',
    badge: '1环 塑能', summary: '近战触碰恢复 1d8 + 施法关键属性调整值 生命值。',
    detail: '单次奶量高于治愈真言，适合稳住前排坦克血线。', command: '/cast 疗伤术 1'
  },
  {
    id: 'dnd_sp_healword', ruleset: 'dnd5e-subset', category: 'spell', name: '治愈真言', enName: 'Healing Word',
    badge: '1环 附赠动作', summary: '仅需附赠动作，60 尺远程拉起倒地队友（恢复 1d4 + 调整值）。',
    detail: '因为只消耗附赠动作，主动作还能继续挥锤或放戏法，D&D 5e 性价比最高救人术。', command: '/cast 治愈真言 1'
  },
  {
    id: 'dnd_sp_shield', ruleset: 'dnd5e-subset', category: 'spell', name: '护盾术', enName: 'Shield',
    badge: '1环 反应', summary: '被命中时以反应触发，直到下回合开始 AC 骤增 +5，且免疫魔法飞弹！',
    detail: '法系救命王牌，能瞬间弹开哥布林甚至 Boss 的致命斩击。', command: '/cast 护盾术 1'
  },
  {
    id: 'dnd_sp_bless', ruleset: 'dnd5e-subset', category: 'spell', name: '祝福术', enName: 'Bless',
    badge: '1环 专注', summary: '最多 3 名友军在 1 分钟内攻击检定与豁免检定全部额外 +1d4！',
    detail: '全队输出与抗控倍增器，遇到 Boss 战第一回合开局神技。', command: '/cast 祝福术 1'
  },
  {
    id: 'dnd_sp_guiding', ruleset: 'dnd5e-subset', category: 'spell', name: '曳光弹', enName: 'Guiding Bolt',
    badge: '1环 塑能', summary: '120 尺远程 4d6 光耀伤害，命中后下一位攻击该敌人的队友获得优势！',
    detail: '1 环最高爆发伤害之一，兼具高伤与帮盗贼/战士铺垫优势效果。', command: '/cast 曳光弹 1'
  },
  {
    id: 'dnd_sp_faerie', ruleset: 'dnd5e-subset', category: 'spell', name: '妖火', enName: 'Faerie Fire',
    badge: '1环 专注', summary: '20 尺立方区域高亮显形所有敌人（包含隐身目标），对其攻击全员享优势。',
    detail: '敏系敌人与隐身怪的天敌，全队立刻收益。', command: '/cast 妖火 1'
  },
  {
    id: 'dnd_sp_sleep', ruleset: 'dnd5e-subset', category: 'spell', name: '睡眠术', enName: 'Sleep',
    badge: '1环 惑控', summary: '无豁免按剩余血量从低到高催眠总共 5d8 生命值的生物，持续 1 分钟。',
    detail: '1–2 级遭遇战清场神器，也能不伤人命生擒守卫。', command: '/cast 睡眠术 1'
  },
  {
    id: 'dnd_sp_mistystep', ruleset: 'dnd5e-subset', category: 'spell', name: '迷踪步', enName: 'Misty Step',
    badge: '2环 附赠动作', summary: '瞬移最多 30 尺至可见空位，直接摆脱擒抱、束缚、地牢铁栏或包围圈。',
    detail: '只占附赠动作，脱困调整站位无懈可击。', command: '/cast 迷踪步 2'
  },
  {
    id: 'dnd_sp_holdperson', ruleset: 'dnd5e-subset', category: 'spell', name: '定身术', enName: 'Hold Person',
    badge: '2环 专注', summary: '目标每回合感知豁免，失败则陷入「麻痹」—— 5 尺内近战命中必定暴击！',
    detail: '只要队友紧接着冲上去平砍，就是翻倍骰伤害的毁灭连招。', command: '/cast 定身术 2'
  },
  {
    id: 'dnd_sp_invis', ruleset: 'dnd5e-subset', category: 'spell', name: '隐形术', enName: 'Invisibility',
    badge: '2环 专注', summary: '至多 1 小时完全隐形，潜伏侦察首选；发起攻击或施法后显形。',
    detail: '侦察敌营、救走人质与潜入禁区的核心 2 环辅助术。', command: '/cast 隐形术 2'
  },
  {
    id: 'dnd_sp_fireball', ruleset: 'dnd5e-subset', category: 'spell', name: '火球术', enName: 'Fireball',
    badge: '3环 AOE', summary: '150 尺外半径 20 尺火海爆炸！敏捷豁免，8d6 火焰伤害（半伤成功）。',
    detail: '跑团史最经典的清场核弹，注意别炸到近战位上的自己队友。', command: '/cast 火球术 3'
  },

  // ================= D&D 5e Conditions (8) =================
  {
    id: 'dnd_c_prone', ruleset: 'dnd5e-subset', category: 'condition', name: '倒地 (Prone)', enName: 'Prone',
    badge: '常见状态', summary: '5尺内近战打你获优势，5尺外远程打你获劣势；起身耗一半移动力。',
    detail: '自己主动卧倒可防敌方远程弓箭集火，近战接近前再起身。'
  },
  {
    id: 'dnd_c_blind', ruleset: 'dnd5e-subset', category: 'condition', name: '目盲 (Blinded)', enName: 'Blinded',
    badge: '控场状态', summary: '攻击获得劣势，所有人攻击你获得优势，依赖视觉的检定自动失败。',
    detail: '黑暗区域内无黑暗视觉时相当于被全员按目盲规则对待。'
  },
  {
    id: 'dnd_c_grappled', ruleset: 'dnd5e-subset', category: 'condition', name: '受擒 (Grappled)', enName: 'Grappled',
    badge: '位移限制', summary: '移动速度降为 0，仍可正常攻击或施法；耗主动作过运动/杂技挣脱。',
    detail: '瞬移类法术（迷踪步）或推撞强制脱离距离即可解除。'
  },
  {
    id: 'dnd_c_restrained', ruleset: 'dnd5e-subset', category: 'condition', name: '束缚 (Restrained)', enName: 'Restrained',
    badge: '强控状态', summary: '速度归 0，攻击与敏捷豁免受劣势，敌方打你获优势。',
    detail: '常见于蛛网、藤蔓或铁链陷阱。'
  },
  {
    id: 'dnd_c_frightened', ruleset: 'dnd5e-subset', category: 'condition', name: '恐慌 (Frightened)', enName: 'Frightened',
    badge: '心理状态', summary: '恐惧源在视野内时攻击与属性检定均获劣势，且不可主动靠近恐惧源。',
    detail: '善用掩体切断视线即可暂时绕过劣势。'
  },
  {
    id: 'dnd_c_charmed', ruleset: 'dnd5e-subset', category: 'condition', name: '魅惑 (Charmed)', enName: 'Charmed',
    badge: '社交控场', summary: '无法攻击魅惑源，对方与你进行的社交属性检定享有优势。',
    detail: '注意：魅惑不等于完全傀儡控制，不会让受术者主动自杀。'
  },
  {
    id: 'dnd_c_poisoned', ruleset: 'dnd5e-subset', category: 'condition', name: '中毒 (Poisoned)', enName: 'Poisoned',
    badge: '减益状态', summary: '所有攻击检定与属性检定均处于劣势。',
    detail: '可用「次级复原术」或抗毒药水直接净化。'
  },
  {
    id: 'dnd_c_paralyzed', ruleset: 'dnd5e-subset', category: 'condition', name: '麻痹 (Paralyzed)', enName: 'Paralyzed',
    badge: '致命硬控', summary: '无法行动、自动失败力敏豁免，5 尺内任意命中自动转为重击（暴击）！',
    detail: '高危状态，队友应第一时间打断施法者的专注或拉出危区。'
  },

  // ================= D&D 5e Core Rules (8) =================
  {
    id: 'dnd_rl_d20', ruleset: 'dnd5e-subset', category: 'rule', name: '1d20 检定与 DC', enName: 'Ability Check & DC',
    badge: '核心规则', summary: '掷 1d20 + 对应属性调整值 + 熟练加值（通常 +2），>= 目标 DC 即成功。',
    detail: '常见难度参考：简单 10、中等 15、困难 20、极难 25。', command: '/r 察觉'
  },
  {
    id: 'dnd_rl_adv', ruleset: 'dnd5e-subset', category: 'rule', name: '优势与劣势', enName: 'Advantage & Disadvantage',
    badge: '概率魔术', summary: '同时掷 2 颗 d20：优势取较大值，劣势取较小值；多个来源不叠加，一正一负抵消。',
    detail: '大致等同于 +4~+5 期望修正，团队协助、偷袭位置或妖火皆可触发。'
  },
  {
    id: 'dnd_rl_crit', ruleset: 'dnd5e-subset', category: 'rule', name: '重击（大成功 Natural 20）', enName: 'Critical Hit',
    badge: '暴击翻倍', summary: '攻击检定裸骰出 20 时必定命中（无视 AC），所有伤害骰数量翻倍后再加固定修正！',
    detail: '例如原伤害 1d8+3，重击时变为 2d8+3。'
  },
  {
    id: 'dnd_rl_conc', ruleset: 'dnd5e-subset', category: 'rule', name: '法术专注机制', enName: 'Concentration',
    badge: '施法维持', summary: '同一时间最多维持 1 个「专注」法术；受伤时需过 CON 豁免（DC = max(10, 伤害/2)）。',
    detail: '零生命倒地或被击晕会立刻打断专注效果。'
  },
  {
    id: 'dnd_rl_shortrest', ruleset: 'dnd5e-subset', category: 'rule', name: '短休 (Short Rest)', enName: 'Short Rest',
    badge: '1 小时喘息', summary: '安全休息 1 小时，可消耗「生命骰」掷骰 + 体质调整值回血。',
    detail: '部分职业资源（如战士复苏、吟游诗人的激励或邪术师槽位）也在短休回满。', command: '/rest short'
  },
  {
    id: 'dnd_rl_longrest', ruleset: 'dnd5e-subset', category: 'rule', name: '长休 (Long Rest)', enName: 'Long Rest',
    badge: '8 小时整备', summary: '安稳过夜后回满全部生命值、全部法术位，并恢复至少一半上限的生命骰。',
    detail: '24 小时内最多受益一次长休。', command: '/rest long'
  },
  {
    id: 'dnd_rl_death', ruleset: 'dnd5e-subset', category: 'rule', name: '死亡豁免 (Death Saves)', enName: 'Death Saving Throws',
    badge: '生死一线', summary: '0 HP 倒地后每回合掷 1d20（无调整）：>=10 记 1 成功，<10 记 1 失败。',
    detail: '攒满 3 次成功伤势稳定，攒满 3 次失败角色阵亡；裸骰 20 直接醒来并恢复 1 HP！', command: '/death'
  },
  {
    id: 'dnd_rl_opportunity', ruleset: 'dnd5e-subset', category: 'rule', name: '借机攻击', enName: 'Opportunity Attack',
    badge: '近战脱身', summary: '未用「撤离 (Disengage)」动作就离开敌方触及范围，敌方可用「反应」砍你一刀！',
    detail: '游荡者可以用「灵巧动作 (附赠撤离)」安然脱身。'
  }
];
