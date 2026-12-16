# 《白昼溺亡于第四站台》Antigravity 开发规格书 (`module_platform_four`)

> 模块定位：高难度 · 硬核烧脑与认知/界面恐怖旗舰本（硬性推荐 AI KP）
> 核心规则：CoC 7e 确定性 D100 检定 + 显影值三档视听侵蚀 + 真·上下文遗忘引擎 + SVG 双层旋转蓝图
> 模块 ID：`module_platform_four`

## 1. 核心确定性状态机
- `RealityLayer`: `'SURFACE_1998'` (0–30) | `'OVERLAP_DUAL'` (31–70) | `'DEEP_1968'` (71–100)
- `LocationId`: `'train_car_04' | 'waiting_hall' | 'signal_tower' | 'morgue_temp' | 'zero_pump_room'`
- 核心状态：`tideClock` (0–6 满格触发永昼潮汐坏结局)、`player.exposure` (0–100)、`breathTimerSec` (`guided 90s / standard 60s / hardcore 40s`)、`collectedMinerNamesCount` (0–47)、`worldFlags`（含 `powerSwitch1998On` 跨层供电开关、`safe1968Opened`、`zhouWanStatus`、`xuMingMemoryRestored`、`chenGuodongExposed`）、`blueprint`、`redactedMemories`、`playerAct1Quotes`。
- 3 位核心 NPC：`chen_guodong`（陈国栋，62 岁退休老站长）、`zhou_wan`（周晚，27 岁地方报社摄影师，潮位 3 前未救化为敌对溺尸）、`xu_ming`（徐明，48 岁县档案馆干事，恢复记忆后助念 47 名矿工真名）。

## 2. 旗舰组件树与视听侵蚀规范
- **DiegeticExposureLayer**：顶层 `data-layer` 实时驱动 CSS 与 Web Audio：
  - `0–30 SURFACE_1998`：高对比冷白 `#EAECEF`、全局强制 `box-shadow: none !important`（无影站台）、干涩低噪风声 + 50Hz 电流啸叫；
  - `31–70 OVERLAP_DUAL`：青/红通道色差错位 + 底部半透明黑水 SVG 波浪 + 滴水与远处铁管敲击声 + 跨层互动开启（精细/远程 +1 惩罚骰）；
  - `71–100 DEEP_1968`：深海暗蓝黑 `#07131A` + 重度暗角 + 水波折射 + 顶部红色 `BreathCountdownHUD`（超时自动触发呛水体质检定并掉血）+ 低通水下闷响 + 三短三长三短敲管摩斯电码；
  - 主动调频开关：`[直视无影苍穹 / 触摸旧物 (+15 显影)]` 与 `[强光手电 / 刻意遗忘检定 (-15 显影)]`。
- **BlueprintOverlayWorkbench**：`800×600` 双层 SVG 蓝图，固定 1998 表层站台图（十字锚点 `(420, 310)`）+ 可拖拽/调透明度/顺时针旋转 90° 的 1968 青色矿井叠图；确定性 `checkBlueprintAlignment` 判定 `normalizedRot === 90 && distance <= tolerancePx`（`guided 28 / standard 18 / hardcore 10`），校准成功亮起金色脉冲环解锁 `zero_pump_room`。
- **MemoryRedactionStamp**：点击角色卡核心羁绊砸下印章永久涂黑为 `████████████`（不可撤销），即时压低 `tideClock - 1` 或转化致命检定为大成功；后端将 `keywordsToBlock` 写入 `redactedMemories`，正则清洗 Rolling Summary 为 `[空白缺失]`，并在 `buildScopedNarratorPrompt` 中注入最高优先级【真·记忆抹除协议】冷静否认该词条存在。
- **EchoTapeHijacker**：采集第一幕玩家 2–3 句 >12 字原话，在 `signal_tower` 深层播放磁带时将其无缝嵌入 1968 透水事故临终磁带录音（带 `[滋——]`、冰冷水声、拍门声与质问）。

## 3. 三结局与 DoD 验收清单
- 真结局《显影于晨光》（蓝图解锁 + 集齐 47 人名 + 徐明恢复记忆 + 电磁反向共振）+ 蝴蝶效应档案页；苦涩结局《新的空白页》+ 最终涂黑印章；坏结局《永昼潮汐》（`tideClock >= 6` 或暴力破坏钟摆）+ 电子钟永定 `14:07`。
- DoD 必测：三档显影视听管线（15/55/85）与闭气超时扣血；双层蓝图 0° 拒锁 / 90° 容差内解锁；跨层总闸联动（未合闸返回“无电力供应”）；真·记忆涂黑与 AI 冷静否认；回声劫持磁带包含玩家第一幕原话。
