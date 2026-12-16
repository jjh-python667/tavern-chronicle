# v4.3 交付审计 · TRPG Chronicle 2.0.0

本轮从 `7137ced` 开发，审计基线为 `11d3d92..7137ced` 的 73 个文件。抽查核心、服务端与浏览器端的状态流，用 OpenAI 兼容适配器模拟异常上游。没有把用户数据发给外部模型，也没有用第二个模型独立复核代码。

## 复现与修复

| 复现方式 | 原行为与本版处理 |
| --- | --- |
| 5 枚筹码出价 6，结局后再操作，重复删档 | 曾自动截断或接受动作。超额出价与结局后提交返回 400，存档不存在时读、删均为 404。延迟完成的动作写回前复查存档，避免覆盖较新的进度或恢复已删除的记录。 |
| 触发银皿改写后检查动作响应与重新读取 | 原响应携带改写前的台词。现在宿主保存原文，在获得第七件拍品前从客户端记录移除 originalText，解锁后可校验。开场当时读过的正常台词无法从玩家记忆中撤回。 |
| 先提及羁绊，再涂黑、追问、播放磁带、续玩 | 旧日志、关键词、原始标签、回声与提示词能复原姓名。持久化与响应均清理文本，按稳定 ID 在服务端恢复匹配词。命中后本地否认，不把追问传给模型。海报逐项检查涂黑标记。旧档在读取时投影，下一次保存后落盘，无批量迁移。 |
| 模拟流返回 Authorization 与凭据 URL，裁判返回字符串增量 | 旧逻辑会回显敏感内容或把非数字写成 null。现在丢弃敏感输出和不合法数值，回退离线逻辑。镜像样本按 JSON 编码，用户素材与系统指令分离，网页按文本显示。 |
| 深层潜航切后台 | 原版仍有 2 个计时器与 1 个音频上下文。现在静音、隐藏、关闭和卸载会停表、释放上下文，50/60 Hz 底噪增益上限 0.045，切层采用线性渐变。剧场默认环境音关闭，静音期间闭气计时暂停。 |
| 缺 ID、空 ID、原型属性名等 4 个模组输入 | 原分类函数崩溃。规范化导入元数据，分值缺失时显示占位。档案 Escape 归还焦点。开场与舞台响应系统减少动态效果和页面隐藏。 |
| 版本检查 | 健康接口原先固定报告 1.2.0。与根包、Tauri、Cargo 和锁文件同步为 2.0.0，标识仍为 com.tavernchronicle.app。 |

新增后端测试首轮 14 项中有 5 项失败，追加的异常增量测试也先复现失败。更新了两条旧测试断言，原断言分别要求在未解锁响应和涂黑后提示词中保留原文。15 套既有 Edge 脚本原样保留。

## 排除的疑点与验证边界

- 跨剧场错用 ID 已双向拒绝。负数、小数、非法枚举、JSON 中无效数值及 50 KB 输入受边界校验。未解锁泵房和未供电保险柜返回业务拒绝，重复证物不会继续降低同一宾客的假面值。
- 401、403、429、500、超时异常、断连、空流、非法 JSON、敏感回显都通过本地 fetch 桩测试，涵盖晚宴裁判和站台旁白。测试不消耗真实凭据。提示词隔离能减少指令混入，不能保证任意第三方模型都遵守规则。
- 抽查 6 款小游戏、28 枚彩蛋、旅伴与合击。公共屏使用独立视图，线索来自投影状态，访客令牌测试检查私密标记和时间线。小游戏自带的谜题文本不属于房主私密记录。未改服务端暗门表、掷骰公式、战争迷雾、Swipe 或 Fork。
- 真实付费模型长局、耳机实听与手机软键盘仍需真机体验。双主题、雷达比较与窄屏由浏览器回归抽验，未做整站无障碍认证。

## 串行终检

| 项目 | 结果 |
| --- | --- |
| 环境 | Windows PowerShell 5.1，Node 26.13.1，Vitest 单 worker，Edge 无头浏览器，SQLite 内存库或独立临时目录 |
| Core 构建与全仓类型检查 | 通过，0 错误 |
| Vitest | Core 29 文件 163 项，Server 29 文件 152 项，共 315/315，0 跳过 |
| 生产构建 | index 276,937 B，vendor-misc 26,006 B，结团导出分包 2.88 kB。76 个 JS 文件中 ZodError 与 _zod 命中 0，Vite/Rollup 告警 0 |
| 300 局模拟 | 5,146 条指令，2,700 次掷骰，56,451 ms。崩溃、软锁、泄密、重复勋章局均为 0。976 次失败都有后续 |
| Edge | 16/16。新增套件检查两种视口、10 个槽位、JPEG/SVG 降级、恢复与确认删档、双向错用存档、音频与计时器。两张下载图均有完整 PNG 签名，大小分别为 1,667,780 B 和 1,706,540 B。绘制记录含 12 个黑块，无被涂黑姓名。 |
| 资源与版本 | 20 张位图按目标尺寸实解码，详情见[美术清单](ASSETS_MANIFEST.md)。[5 张截图](README.md#实机预览)均为 1280×800 WebP，按顺序为 114840、77082、47194、103102、34874 字节。 |
| Windows | Cargo release + custom-protocol 用时 3 分 06 秒，EXE 27,017,728 B。镜像 296 个文件，26,658,684 B，逐文件 SHA-256 相同。临时 Sidecar 进程已退出，中间资源与冒烟数据库已清理，保留 target/release/resources。 |
| Sidecar | /、/api/health、/api/modules、/api/flagships 均 200。版本 2.0.0，10 个内置模组与 20 个社区扩展，2 部旗舰，测试库初始存档 0。教学本独立计数。 |
| 作品集 | prepare:pages、qa --check-docs 通过，7/7 项检查，127 个输出文件同步。个人 README 无旧项目数据。 |

### Edge 逐套记录

原版 UX 脚本使用逐字节一致的临时副本，固定截图输出落在临时目录。旧版美术测试主动模拟 WebP 与 JPEG 加载失败，检查矢量兜底，属于预期路径。双主题对比度抽测 16.45∶1 和 15.96∶1。战图检查覆盖 16 条受保护字符串、8 个访客帧和 9 个公共屏帧。

| 脚本 | 结果 | 耗时（秒） |
| --- | --- | ---: |
| [check-v43-closure](scripts/check-v43-closure.mjs) | 通过 | 18.7 |
| [check-v42-double-flagship](scripts/check-v42-double-flagship.mjs) | 通过 | 15.5 |
| [check-v41-taxonomy-radar](scripts/check-v41-taxonomy-radar.mjs) | 通过 | 18.5 |
| [check-v40-masterpiece](scripts/check-v40-masterpiece.mjs) | 通过 | 21 |
| [check-v30-aaa](scripts/check-v30-aaa.mjs) | 通过 | 16.3 |
| [check-v25-visuals-and-maps](scripts/check-v25-visuals-and-maps.mjs) | 通过 | 40.5 |
| [check-orpheus-e2e](scripts/check-orpheus-e2e.mjs) | 通过 | 28.2 |
| [check-v21-ui](scripts/check-v21-ui.mjs) | 通过 | 31.5 |
| [check-beginner-journey](scripts/check-beginner-journey.mjs) | 通过 | 25.1 |
| [check-mobile](scripts/check-mobile.mjs) | 通过 | 15.7 |
| [check-v24-maps-interactions](scripts/check-v24-maps-interactions.mjs) | 通过 | 38.1 |
| [check-v22-ui](scripts/check-v22-ui.mjs) | 通过 | 26 |
| [check-v20-ui](scripts/check-v20-ui.mjs) | 通过 | 18.3 |
| [check-v17-ui](scripts/check-v17-ui.mjs) | 通过 | 48.9 |
| [check-v14-ui](scripts/check-v14-ui.mjs) | 通过 | 32 |
| [check-ux-audit](scripts/check-ux-audit.mjs) | 通过 | 29.4 |
