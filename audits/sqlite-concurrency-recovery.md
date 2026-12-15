# SQLite 并发与恢复审计

审计对象是 `apps/server/src/db/connection.ts`、`schema.ts`、`repository.ts`、`archive.ts`。没有改这些文件。数字来自 Node `v22.24.0` 上对文件库（不是 `:memory:`）的两次实测：主压测 `2026-12-15T06:52:21.737Z`–`06:52:28.326Z`，补测紧接其后，用来拆开 checkpoint、同一席位的重复命令，以及带角色卡的删除。临时脚本没有入库。

库由 `openSqlite()` 打开。实测 PRAGMA：`journal_mode=wal`，`foreign_keys=1`，`busy_timeout=5000`，`synchronous=1`（NORMAL）。写事务是 `BEGIN IMMEDIATE`（`connection.ts:32`）。

没有名为 `action_id` 的列。幂等键是 `commands.command_id`。下面的重复命令测试打的都是这个主键。

## 1. 十席位抢写、重复命令、连续 Fork / Swipe

单连接上的 `DatabaseSync` 调用是同步的，十个席位在同一连接里不能重叠执行。下表第一行是这条路径。多连接用 10 个 `worker_threads`，每个自己 `openSqlite` 同一文件。墙钟含工作线程冷启动；线程内耗时是提交本身。

| 场景 | 结果 | 耗时 |
| --- | --- | --- |
| 单连接，10 席位拿同一个 `expectedRevisionId` 各写一条新 `command_id` | 1 次新提交，9 次 `RevisionConflictError`。没有双头 | 墙钟 10.88 ms |
| 单连接，同一席位、同一 `command_id`、同一期望修订提交两次 | 第一次 `idempotentHit=false`，第二次 `idempotentHit=true` | 2.57 ms |
| 单连接，同一 `command_id` 换一个席位再提交 | `RevisionConflictError`：`commandId dup_same_conn 与已提交命令上下文不一致` | 含在上面的 2.57 ms 内 |
| 10 个连接抢同一分支、各用新 `command_id`、同一期望修订 | 1 次新提交，9 次版本冲突，成功结果只有 1 个修订 id。0 次 `SQLITE_BUSY` | 墙钟 2474.02 ms；线程内 min 0.88 / p50 1.04 / max 39.10 ms |
| 10 个连接用同一个 `command_id`，但席位不同 | 1 次新提交，9 次上下文不一致，0 次幂等命中。没有插入第二行 | 墙钟 2335.46 ms；线程内 min 0.93 / p50 1.02 / max 25.51 ms |
| 补测：8 个连接，同一席位、同一 `command_id`、同一期望修订 | 1 次新提交，7 次幂等命中，0 失败。该 `command_id` 只有 1 行 | 墙钟 1814.20 ms（含线程启动） |
| 单连接连续 `forkBranch` 20 次，锚在同一旧修订 | 20/20 成功 | 墙钟 9.15 ms；单次 0.35–0.90 ms |
| 单连接对同一旧修订连续 `attachSwipeNarration` 15 次 | 15/15 成功，15 次都自动分叉，swipe 下标 0–14 不重复。结束后分支总数 36（1 条主线 + 20 次快照分叉 + 15 次旁白分叉） | 墙钟 9.50 ms；单次 0.57–0.78 ms |

抢写被 `BEGIN IMMEDIATE` 串行化。输家读到已经前进的头修订，返回 409，没有出现两个胜者，也没有撞上 5 秒忙等。同一席位重放同一 `command_id` 在多连接下仍然只有一行。

未测：多个操作系统进程（只测了同一进程里的 worker 连接）；多连接同时 `forkBranch` / `attachSwipeNarration`（分叉和 Swipe 只做了单连接连续调用）。

## 2. 五百回合、多分支、战术地图、重建、缓存、归档、RSS

战役在 CoC 7e 上写了地图底板、1 个棋子、500 个主线回合，并在第 100、250、400 回合各分出一条支线、每条再写 3 步。地图资源是一张 1×1 PNG。默认每 12 回合的自动纪要也写进了事件，所以事件数多于回合数。

| 项 | 实测 |
| --- | --- |
| 建造耗时 | 1488.42 ms |
| 主线修订 / 主线事件 | 503 / 541 |
| 全库修订 / 事件 / 快照 / 分支 | 512 / 551 / 65 / 4 |
| `getStorageMetrics()` 估算 | 202 页 × 4096 = 827,392 字节。这不含 WAL |
| 此时文件大小 | 主库 765,952 字节，WAL 4,161,232 字节，shm 32,768 字节 |
| 头修订首次重建 | 4.45 ms（缓存未命中） |
| 随后 19 次重建 | 4.18–6.36 ms，平均 4.35 ms |
| 这 20 次的缓存 | 命中 19，未命中 1，命中率 0.95 |
| 建造期间的缓存 | 命中 3，未命中 508，条目数顶到上限 64 |
| 只查祖先链 | 1.11 ms（503 个修订） |
| 只装主线全部事件 | 2.62 ms（541 条） |
| 重建 seq=8 的早期修订 | 0.34 ms |
| 重建后地图 | 底板还在，棋子 1 个 |
| `.trpgarchive` 导出 | 11.27 ms，压缩后 34,598 字节 |
| 导入 | 58.93 ms |
| 导入后对照 | 修订 512=512，事件 551=551，分支 4=4，资源 1 条 |
| `PRAGMA quick_check(1)` | `ok` |

RSS 不能把进程开头的 1027.70 MB 当成这场战役的峰值。写入刚开始时 RSS 是 1027.70 MB，到第 50 回合已经掉到 246.35 MB，而库还在变大。这次下跌和战役数据量相反，不记成战役占用。战役相关的采样是之后的爬升：

| 采样点 | RSS | heapUsed |
| --- | --- | --- |
| 第 50 回合 | 246.35 MB | 52.43 MB |
| 第 100 回合 | 239.68 MB | 51.19 MB |
| 第 250 回合 | 244.93 MB | 57.19 MB |
| 第 450 回合 | 256.93 MB | 70.32 MB |
| 建完 | 264.07 MB | 39.22 MB |
| 导出当时 | 265.21 MB | 88.18 MB |
| 删除前 | 266.69 MB | 89.65 MB |
| 删除后、尚未 gc | 266.69 MB | 89.66 MB |
| `--expose-gc` 之后 | 264.07 MB | 39.19 MB |

这场战役把进程 RSS 从大约 240 MB 抬到 267 MB。删除战役并强制 gc 之后，堆回到 39.19 MB，RSS 几乎不还。状态缓存从 64 条变成 0 条。这场战役没有角色卡，按 `campaign_id` 清点的子表残留都是 0。角色卡残留见下一节的补测。

未测：兆字节级地图图片、远超 512 个修订的战役、导出过程中的分配器峰值（只在回合边界和导出点采样了 `process.memoryUsage()`）。

## 3. 外键、旧快照、删除残留、WAL checkpoint

### 外键与旧表迁移

`foreign_keys=1`。向 `events` 插入不存在的 `campaign_id` / `revision_id`，返回 `ERR_SQLITE_ERROR` / `FOREIGN KEY constraint failed`。

向已有战役插入一行 `commands`，`branch_id`、`seat_id`、`revision_id` 都是假的，插入成功，留下 1 行。这三列在 `schema.ts:99-104` 没有外键。

另建一个只有旧列的库再跑 `initSchema()`：`seats` 补上 `actor_id`、`claimed_by`、`role_hint`，旧行还在，`actor_id` 为 NULL；`campaigns` 补上 `play_style`。

旧快照：把一次公开 `REVEAL_CLUE` 的快照改回「线索仍带 `visibleSeatId`」，并在同一修订上补一条更早序号之外、重放后缀不会再跑到的公开 `DEDUCTION_SOLVED`。`invalidateCampaignCache` 之后重建，该线索 `visibleSeatId` 变为 `null`，标题变成解锁标题。对应 `repository.ts:620-627`。

### 删除分支和删除战役

补测里先写了 40 条发言，再加 1 条重复命令，然后 `DELETE FROM branches`：

| 检查 | 结果 |
| --- | --- |
| 删除前挂在该分支上的命令 | 41 |
| 删除后仍挂在该 `branch_id` 上的命令 | 41 |
| `campaigns.active_branch_id` | 仍是已删除的 `br_d0c9b921` |

`deleteCampaign()` 之后战役行是 0。带角色卡的那场补测里，`characters` 里 `char_followup` 还在，计数为 1。`deleteCampaign()`（`repository.ts:258-260`）只删战役行并清缓存，没有删角色卡。`campaigns.character_id`（`schema.ts:13`）也没有外键。

长战役那场没有角色卡，所以那里的子表残留是 0，不能用来证明角色卡会被带走。

### WAL checkpoint

补测在 40 次写入之后拆开两种 checkpoint。主压测里第一次 `wal_checkpoint(TRUNCATE)` 的返回值是 `busy=0, log=0, checkpointed=0`，当时没有在两次调用之间量文件，所以那一行不拿来解释谁把 WAL 清空。下面以补测为准。

| 步骤 | 主库 | WAL | shm | PRAGMA 返回 |
| --- | --- | --- | --- | --- |
| 写入之后 | 4,096 | 2,480,272 | 32,768 | — |
| `wal_checkpoint(PASSIVE)` | 258,048 | 2,480,272 | 32,768 | busy 0，log 602，checkpointed 602 |
| `wal_checkpoint(TRUNCATE)` | 258,048 | 0 | 32,768 | busy 0，log 0，checkpointed 0 |
| 再调 `checkpointSqlite()` | 258,048 | 0 | 32,768 | 无返回值；这次没有抛错 |

PASSIVE 把 602 帧写进主库，但不缩小 WAL 文件。TRUNCATE 在帧已经写回之后返回全 0，并把 WAL 文件清掉。`checkpointSqlite()`（`connection.ts:22-28`）对 `:memory:` 直接返回，对其余库执行 TRUNCATE，失败则空 `catch`。失败分支这次没有触发。

未测：进程在 `synchronous=NORMAL` 下崩溃或断电之后能否恢复；`checkpointSqlite` 的空 `catch` 实际吞掉一次错误；导入一份真实的 v1.9 生产存档（这次是按该代码路径手工改出来的快照）。

## 发现

没有 P0。没有双提交、没有忙等超时、没有 `quick_check` 失败。

### P1

没有把下面任何一条标成 P1。五百回合的重建是 4 毫秒级，抢写也没有把库写坏。如果一定要盯最可能长成 P1 的结构问题，是缓存命中仍然先把整条祖先和全部事件读出来，见下面第一条 P2。

### P2

1. 状态缓存挡不住读盘。`reconstructStateAtRevision` 先取整条祖先和全部事件（`repository.ts:584-585`），然后才看缓存（`607-609`）。头修订冷读 4.45 ms，热读平均 4.35 ms，其中祖先查询 1.11 ms、装事件 2.62 ms。写路径上每个新头只被重建一次，所以建造期间 508 次未命中、3 次命中是预期，不是命中率计算坏了。缓存上限 64（`repository.ts:82`）在这次建造中被顶满。
2. `commands.branch_id`、`expected_revision_id`、`seat_id`、`revision_id` 没有外键（`schema.ts:99-104`）。假分支的命令能插入。删掉分支行后，41 条命令还在，`active_branch_id` 仍指向已删除分支。当前仓库没有删除分支的业务 API，所以这是表结构缺口，不是这次抢写打出来的线上路径。
3. 删除战役留下角色卡。补测 `deleteCampaign()` 后战役为 0、`char_followup` 仍为 1。`repository.ts:258-260` 不删 `characters`，`schema.ts:13` 也没有级联。
4. `getStorageMetrics()` 只用 `page_count * page_size`（`repository.ts:174-188`）。checkpoint 前主库 765,952 字节、WAL 另有 4,161,232 字节，估算值 827,392 既不等于主库，也不包含 WAL。
5. 导入比导出慢。同一份 34,598 字节的归档，导出 11.27 ms，导入 58.93 ms。导入在拿写锁之前整段重放（`archive.ts:307` 一带）。这个规模还小，回合再上去会先卡在这里。
6. `checkpointSqlite` 把 checkpoint 失败吃掉（`connection.ts:26-28`）。TRUNCATE 的返回行在帧已经落盘时是全 0，不能靠它判断这次有没有写出帧。失败路径未测。

## 建议

1. 重建时先只取「最新快照的修订 id 和事件条数」。和缓存一致就直接克隆内存状态，不要先 `getEventsForRevisions` 整包加载。写路径不必为了每回合的新头去装 500 条历史。
2. 给 `commands.branch_id`、`commands.revision_id`、`commands.seat_id` 加上外键和合适的 `ON DELETE`。`campaigns.active_branch_id` 至少在删除分支时要改到还存在的头，或者禁止出现没有业务入口的裸 `DELETE FROM branches`。
3. `deleteCampaign()` 在没有其他战役引用该 `character_id` 时删掉角色卡。角色卡正文不在战役级联里，删战役后还会留在库里。
4. 存储指标加上 WAL 文件字节，或者在汇报前做一次 PASSIVE checkpoint，避免把「主库页数」说成整库体积。
5. checkpoint 失败要记日志。需要帧数时用 `wal_checkpoint(PASSIVE)` 的返回值；TRUNCATE 用来收文件，不要用它的全 0 返回值判断是否写回成功。
6. 崩溃恢复这次没做。`synchronous=NORMAL` 加上 WAL 是现在的设置；如果要承诺断电不丢已提交事务，再单独做一次 kill -9 试验，不要凭这次压测下结论。
