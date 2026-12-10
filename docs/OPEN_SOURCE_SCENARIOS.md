# 开源 TRPG 剧本资源与生态工具索引

本文整理了 **Tavern Chronicle（酒馆编年史）** 可直接参考、拆解导入或联动的 GitHub 开源 TRPG 剧本仓库、规则 SRD 文档与周边生态工具。

> 版权提示：绝大多数商业出版模组（如 Chaosium 官方 CoC 模组）受版权保护，请勿直接上传商业原文。推荐优先使用带有 **CC-BY / CC-BY-SA / MIT** 等开放授权的剧本或开源 SRD 文档，并通过本项目的 Markdown 拆解器在本地使用。

---

## 一、开放授权剧本 / SRD / 开源模组仓库

### 1. 克苏鲁与悬疑调查类（CoC 7e / d100）
| 项目 | 协议 / 特点 | 用途与说明 |
| :--- | :--- | :--- |
| [stories-with-dice/cthulhu_eternal_srd](https://github.com/stories-with-dice/cthulhu_eternal_srd) | 开放 d100 规则 SRD | *Cthulhu Eternal* 系统参考文档，结构与传统 d100 调查恐怖规则（CoC / Delta Green）高度兼容，适合二创开源模组。 |
| [danntesilva/tabletop-lab](https://github.com/danntesilva/tabletop-lab) | CC-BY-4.0 (剧本) / MIT (引擎) | 开源结构化角色扮演与调查剧本仓库，`scenarios/` 目录开放共享，适合直接适配导入。 |
| [anamaxlec/COC-TRPG-Skill](https://github.com/anamaxlec/COC-TRPG-Skill) | 中文 CoC 7e AI 主持参考 | 面向中文跑团玩家的 CoC 第 7 版 Skill 仓库，内置短模组思路、车卡与检定规则设计参考。 |
| [xingfanxia/COC_Campaigns](https://github.com/xingfanxia/COC_Campaigns) | 中文模组分类索引 | 简体中文克苏鲁跑团战役与模组检索列表，按年代和类型分类。 |
| [Bluebear171/coc_adv_index](https://github.com/Bluebear171/coc_adv_index) | CoC 模组索引 | 社区整理的 CoC 原创与翻译模组检索表。 |
| [perenesenko/call-of-cthulhu-script](https://github.com/perenesenko/call-of-cthulhu-script) | 结构化剧本编译 | 利用纯文本与 Python 脚本生成标准化 Markdown 调查模组手册，非常适合参考排版格式。 |
| [魔都模组站 (cnmods.net)](https://www.cnmods.net) | 中文跑团模组共享平台 | 国内玩家常用的原创/汉化模组聚集地，下载模组全文后可粘贴进本项目拆解成私有副本。 |

### 2. 奇幻 / OSR / 通用跑团（Markdown / CC 授权）
| 项目 | 协议 / 特点 | 用途与说明 |
| :--- | :--- | :--- |
| [bombasticSlacks/Aspirant](https://github.com/bombasticSlacks/Aspirant) | CC-BY-SA 4.0 | 全库采用结构化 Markdown 编写的开源奇幻 TRPG，规则、世界设定与内容均可自由衍生与导入。 |
| [Obsidian-TTRPG-Community/Old-School-Essentials-Markdown](https://github.com/Obsidian-TTRPG-Community/Old-School-Essentials-Markdown) | 开放 Markdown 资料库 | 为数字桌面（如 Obsidian）整理的经典 OSR 奇幻规则与地城/参考文本库。 |
| [glato/dnd-gm-skillkit](https://github.com/glato/dnd-gm-skillkit) | 开放 Markdown 剧本工具 | 面向 D&D 5e / SRD 的 Prompt 剧本生成工具集（单次团、地城与悬疑钩子）。 |
| [Bobby-Gray/open-tabletop-gm](https://github.com/Bobby-Gray/open-tabletop-gm) | 多规则纯文本 GM 框架 | 跨奇幻 / d100 / 赛博朋克的多类型 Markdown 状态与世界观持久化方案。 |

---

## 二、参考开源 TRPG 生态项目（架构设计灵感来源）

- **SillyTavern**：角色卡（CCv2/CCv3 PNG 内嵌元数据）、WorldInfo 关键词触发、Swipe 多版本旁白候选管理。
- **海豹骰 / SealDice**：中文跑团标准指令文法（`.rc` / `.ra` / `.sc` / `.rh` 与 `b1` 奖励骰 / `p1` 惩罚骰）与规则同义词容错。
- **Story Painter ([sealdice/story-painter](https://github.com/sealdice/story-painter)) & LogPainter / 回声工坊 ([DanDDXuanX/TRPG-Replay-Generator](https://github.com/DanDDXuanX/TRPG-Replay-Generator))**：跑团聊天日志解析、角色气泡着色与美观 HTML/Markdown 战报导出。
- **Foundry VTT**：主持人席位权限划分、玩家定向秘密展示（Handout / Journal）与大厅成员状态同步。

---

## 三、如何把外部剧本一键导入本软件

在客户端顶部点击 **「副本库」→「导入副本 / 一键拆解 TXT·MD 剧本」**，按以下 Markdown 标题约定整理剧本正文即可：

```markdown
# 你的剧本标题
## 开场与背景
写在这里的内容会设为公开开场白与全桌可见世界书。

## 公开地点：一楼值班室
只包含玩家刚进入现场就能看到的公开描写。

## 【GM秘密】值班室撕页的真相
### 补充暗格细节（自动继承上级 GM 秘密锁！）
标题中只要包含「秘密 / 真相 / 黑幕 / GM / KP / 暗格 / 隐藏 / 幕后 / 结局」，
该章节及其下的子章节会自动转为 `gm_secret` 并生成对应的 `unlockClueId` 线索锁：
玩家在解密/检定通过并由 KP 解锁前，既看不到内容，AI 公开旁白模型也检索不到！
```
