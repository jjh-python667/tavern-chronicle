# 《第十三件拍品：未寄出的晚宴》Antigravity 开发规格书 (`module_thirteenth_lot`)

> 模块定位：中高难度 · 进阶博弈与悬疑旗舰本（硬性推荐 AI KP）
> 核心规则：CoC 7e 确定性 D100 检定 + 多智能体盲拍引擎 + 静默日志篡改系统 + 风格克隆镜像 Boss
> 模块 ID：`module_thirteenth_lot`

## 1. 核心确定性状态机
- `BanquetAct`: `'ACT_1_ARRIVAL' | 'ACT_2_FRACTURE' | 'ACT_3_CLIMAX' | 'ENDED'`
- `DifficultyMode`: `'guided' | 'standard' | 'hardcore'`
- `currentPhase`: `'EXPLORE_AND_WHISPER' | 'AUCTION_BIDDING' | 'CONFRONTATION' | 'CLIMAX_RITUAL'`
- 初始 `playerChips = 5`（黑曜石筹码），`platterAwakening = 0`（0–10 银皿苏醒度），三轮拍卖共 13 件拍品（`lot_01` ~ `lot_13`）。
- 5 位核心 NPC 多智能体：`victor`（维克多·范斯）、`clara`（克拉拉伯爵夫人）、`heinrich`（海因里希·克劳斯博士，前两轮强制保留 ≥5 筹码决战 Lot #13）、`oliver`（奥利弗·布莱克）、`margaret`（玛格丽特 / 真名艾琳·莫尔）。

## 2. 旗舰组件树与机制规范
- **美学与音效**：暗金哥特维多利亚（`#161210` 深胡桃木、`#C9A25B` 暗金、`#7A1C1C` 血绸）+ Web Audio 合成环境音（暴风雪壁炉、拍卖木槌、瓷器碎裂、留声机失真沙沙声）。
- **AuctionArena**：暗标 + 最高两人明叫加价混合盲拍，后端确定性 `computeNpcBid` 演算，筹码永不为负；`lot_04` 解锁精确 `panicLevel` 与意向拍品提示。
- **WhisperTabs**：每轮固定幕间行动点（`guided 4 / standard 3 / hardcore 2`），单独私聊 5 位 NPC 影响 `panicLevel` 与 `trustToPlayer`；`lot_08` 诚实沙漏强制关闭谎言 1 轮。
- **EvidenceSlamBoard**：拖拽/点选拍品砸向 NPC 头像，命中 `fractureTriggers` 触发全屏微震 + 瓷器碎裂音效 + 面具裂纹 SVG 动画，`maskIntegrity - 1` 并立即切换 Prompt 人格阶段。
- **PawnDrawer**：技能典当（>40 非战斗技能抵 20 换 2 筹码）、理智典当（扣 1D6 SAN 换 2 筹码）、黑历史典当（复古打字机手打 ≥20 字经 Judge 反敷衍审核，真实秘密换 3 筹码）；每次典当 `platterAwakening + 1` 并触发静默篡改；`lot_12` 可赎回 1 项并令 `platterAwakening - 2`。
- **TranscriptDiffInspector**：`platterAwakening` 跨过 `2 / 4 / 6` 静默篡改历史（`十二副银质餐具 -> 十一副银质餐具`、`保重你们的声誉 -> 记清你们的长相`、`玛格丽特 -> 第十三位客人`）；获得 `lot_07` 解锁留声机红线 Diff 校验开关。
- **第三幕风格克隆镜像 Boss (`MIRROR_PLATTER_BOSS`)**：采集 `playerStyleSamples` 与 `pawnedAssets` 克隆玩家语气当众指控，出示 `lot_11` 或用 `lot_12` 赎回可造成剧烈认知排异。

## 3. 三结局与 DoD 验收清单
- 结局通路：`唱票归还仪式（真结局）`、`坐视反派拍得脱身（灰色结局）`、`直接硬拆银皿（战斗结局）`。
- DoD 必测：筹码守恒与海因里希保留 ≥5 筹码；拖拽质证 `lot_03 -> clara` 精准降 `maskIntegrity` 并切换 `personaPhases["1"]`；`platterAwakening >= 2` 静默篡改与 `lot_07` 红线 Diff；反敷衍审核拒收 `"哈哈哈哈 12345678901234567890"`；三结局通路全通。
