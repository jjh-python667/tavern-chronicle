import { useEffect, useRef, useState } from 'react';
import {
  BookOpenCheck,
  CheckCircle2,
  Circle,
  Compass,
  Dices,
  GraduationCap,
  MessageSquare,
  ShieldAlert,
  Sparkles,
  Swords,
  Trophy
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';

interface TutorialQuestHudProps {
  onOpenExploreMap: () => void;
  onOpenRecap?: () => void;
  onOpenModules?: () => void;
}

export function TutorialQuestHud({
  onOpenExploreMap,
  onOpenRecap,
  onOpenModules
}: TutorialQuestHudProps) {
  const {
    campaignState,
    isStreaming,
    sendTurn,
    changeScene,
    triggerCutscene
  } = useAppStore();
  const [busyStep, setBusyStep] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const celebratedRef = useRef<string | null>(null);

  if (!campaignState?.isTutorial) return null;

  const { campaign, timeline, projectedState } = campaignState;
  const allEvents = timeline.flatMap((t) => t.events);
  const invs = Object.values(projectedState.investigators);
  const hero = invs.find((i) => !i.isEnemy) ?? invs[0];
  const enemy = invs.find((i) => i.isEnemy);

  // Joining adds an investigator revision, but only an actual declaration advances the lesson.
  const step1Done = timeline.slice(1).some(turn => turn.events.some(e =>
    e.eventType === 'DIALOGUE_SPOKEN' || e.eventType === 'SKILL_CHECK_RESOLVED' || e.eventType === 'COC_COMBAT_RESOLVED'
  ));
  const step2Done = allEvents.some((e) => e.eventType === 'SKILL_CHECK_RESOLVED');
  const step3Done = projectedState.scene.location.includes('储藏室');
  const step4Done = allEvents.some((e) => e.eventType === 'COC_COMBAT_RESOLVED');
  const allComplete = step1Done && step2Done && step3Done && step4Done;

  const completedCount = [step1Done, step2Done, step3Done, step4Done].filter(Boolean).length;

  useEffect(() => {
    if (allComplete && celebratedRef.current !== campaign.id) {
      celebratedRef.current = campaign.id;
      triggerCutscene({
        kind: 'victory',
        eyebrow: '实训圆满通关',
        title: '🎓 新手毕业调查员',
        subtitle: '你已掌握行动宣言、技能检定、地图探索与实战对抗，现在随时可以开启正式模组或联机跑团！',
        durationMs: 2600
      });
    }
  }, [allComplete, campaign.id, triggerCutscene]);

  const activeStage = !step1Done ? 1 : !step2Done ? 2 : !step3Done ? 3 : !step4Done ? 4 : 5;

  const handleStage1 = async () => {
    if (isStreaming || busyStep) return;
    setBusyStep(true);
    try {
      await sendTurn({
        input: '我先轻声安抚焦急的老钟表匠陈伯，问清星铜怀表失窃前后的具体动静，先不急着冲进后屋。'
      });
    } finally {
      setBusyStep(false);
    }
  };

  const handleBranchAction = async (text: string) => {
    if (isStreaming || busyStep) return;
    setBusyStep(true);
    try {
      await sendTurn({ input: text });
    } finally {
      setBusyStep(false);
    }
  };

  const handleListenStep2 = async () => {
    if (isStreaming || busyStep || !hero) return;
    setBusyStep(true);
    try {
      await sendTurn({
        directCommand: {
          actionType: 'ATTEMPT_CHECK',
          payload: {
            actorId: hero.id,
            skillName: '聆听',
            difficulty: 'regular',
            reason: '屏息贴门辨别后方储藏室里的脚步声与动静'
          }
        }
      });
    } finally {
      setBusyStep(false);
    }
  };

  const handleStage2 = async () => {
    if (isStreaming || busyStep || !hero) return;
    setBusyStep(true);
    try {
      await sendTurn({
        directCommand: {
          actionType: 'ATTEMPT_CHECK',
          payload: {
            actorId: hero.id,
            skillName: '侦查',
            difficulty: 'regular',
            reason: '仔细观察展柜碎玻璃与地上的星铜粉末鞋印'
          }
        }
      });
    } finally {
      setBusyStep(false);
    }
  };

  const handleStage3 = async () => {
    if (isStreaming || busyStep) return;
    setBusyStep(true);
    try {
      await changeScene({
        location: '老旧储藏室',
        time: '21:20 · 雨夜',
        tension: '紧绷对峙'
      });
    } finally {
      setBusyStep(false);
    }
  };

  const handleSpawnThief = async () => {
    if (isStreaming || busyStep) return;
    setBusyStep(true);
    try {
      await sendTurn({
        directCommand: {
          actionType: 'ADD_INVESTIGATOR',
          seatRole: 'gm',
          payload: {
            investigator: {
              id: 'enemy_watch_thief',
              name: '偷表贼影卫',
              occupation: '实训对手 · 蒙面窃贼',
              hp: 6,
              maxHp: 6,
              san: 40,
              maxSan: 40,
              luck: 35,
              mp: 6,
              maxMp: 6,
              isEnemy: true,
              defaultAttack: {
                name: '锈铁撬棍',
                skillOrBonus: 40,
                damage: '1d4'
              },
              attributes: { STR: 50, CON: 45, DEX: 50, INT: 45, POW: 40, APP: 40, SIZ: 50, EDU: 40 },
              skills: { 格斗: 40, 闪避: 35, 潜行: 50 },
              inventory: ['失窃的星铜怀表', '锈铁撬棍'],
              conditions: []
            }
          }
        }
      });
    } finally {
      setBusyStep(false);
    }
  };

  const handleFightThief = async () => {
    if (isStreaming || busyStep || !hero || !enemy) return;
    setBusyStep(true);
    try {
      await sendTurn({
        directCommand: {
          actionType: 'RESOLVE_COC_COMBAT',
          payload: {
            actorId: hero.id,
            targetActorId: enemy.id,
            attackSkill: '格斗',
            defenseMode: 'dodge',
            damageNotation: '1d6+1'
          }
        }
      });
    } finally {
      setBusyStep(false);
    }
  };

  const handleThiefCounter = async () => {
    if (isStreaming || busyStep || !hero || !enemy) return;
    setBusyStep(true);
    try {
      await sendTurn({
        directCommand: {
          actionType: 'RESOLVE_COC_COMBAT',
          seatRole: 'gm',
          payload: {
            actorId: enemy.id,
            targetActorId: hero.id,
            attackSkill: '格斗',
            defenseMode: 'dodge',
            damageNotation: enemy.defaultAttack?.damage ?? '1d4',
            seatRole: 'gm'
          }
        }
      });
    } finally {
      setBusyStep(false);
    }
  };

  const steps = [
    { id: 1, title: '发起行动宣言', done: step1Done, icon: MessageSquare },
    { id: 2, title: '掷骰侦查寻证', done: step2Done, icon: Dices },
    { id: 3, title: '前往储藏室', done: step3Done, icon: Compass },
    { id: 4, title: '实战对抗窃贼', done: step4Done, icon: Swords }
  ];

  return (
    <div className="max-w-[780px] mx-auto rounded-2xl border border-[var(--accent)]/55 bg-gradient-to-br from-[var(--accent-soft)] via-[var(--bg-panel)] to-[var(--bg-panel)] p-3.5 shadow-md space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-7 h-7 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] flex items-center justify-center shrink-0 shadow-sm">
            <GraduationCap className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <div className="text-xs sm:text-sm font-bold text-[var(--text-main)] flex items-center gap-1.5">
              <span>新手实训任务：追回星铜怀表</span>
              <span className="px-1.5 py-0.5 rounded-full bg-[var(--accent)]/20 text-[var(--accent)] font-mono text-[10px]">
                {completedCount}/4
              </span>
            </div>
            <div className="text-[11px] text-[var(--text-muted)]">
              {allComplete
                ? '全部实训目标达成！你已完全掌握跑团调查与战斗流程。'
                : '照着当前高亮步骤点一下，2 分钟亲手跑完「行动 → 掷骰 → 探索 → 实战对抗」！'}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          className="text-[11px] text-[var(--text-muted)] hover:text-[var(--text-main)] px-2 py-0.5 rounded border border-[var(--border)] bg-[var(--bg-elevated)] cursor-pointer shrink-0"
        >
          {collapsed ? '展开任务' : '收起'}
        </button>
      </div>

      {/* Progress pills */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[11px]">
        {steps.map((s) => {
          const isCurrent = activeStage === s.id;
          return (
            <div
              key={s.id}
              className={`rounded-lg border px-2 py-1.5 flex items-center gap-1.5 ${
                s.done
                  ? 'border-[var(--success)]/50 bg-[var(--success)]/10 text-[var(--success)]'
                  : isCurrent
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                    : 'border-[var(--border)] bg-[var(--bg-elevated)]/60 text-[var(--text-muted)]'
              }`}
            >
              {s.done ? (
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <Circle className="w-3.5 h-3.5 shrink-0 opacity-70" />
              )}
              <span className="truncate">
                {s.id}. {s.title}
              </span>
            </div>
          );
        })}
      </div>

      {/* Current active step guided action panel */}
      {!collapsed && (
        <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)]/85 p-3 text-xs space-y-2">
          {activeStage === 1 && (
            <>
              <div className="font-semibold text-[var(--text-main)] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[var(--accent)]" />
                第 1 步 · 发起第一次行动宣言
              </div>
              <p className="text-[var(--text-muted)] leading-relaxed">
                跑团最核心的玩法就是<strong>一次只做一小步</strong>并由你决定走向。你可以直接在下方打字，或挑一种开场方向先试探：
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={isStreaming || busyStep}
                  onClick={handleStage1}
                  className="px-3.5 py-1.5 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  一键执行：先安抚陈伯问清经过
                </button>
                <button
                  type="button"
                  disabled={isStreaming || busyStep}
                  onClick={() => handleBranchAction('我暂不搭话，先蹲身靠近碎裂展柜只查看玻璃缺口方向与星铜粉末。')}
                  className="px-3 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-panel)] hover:border-[var(--accent)] text-[var(--text-main)] inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                >
                  分支：先蹲身细看碎裂展柜
                </button>
                <button
                  type="button"
                  disabled={isStreaming || busyStep}
                  onClick={() => handleBranchAction('我停在柜台旁朝后屋门缝轻声发问并侧耳细听，先不推门进入。')}
                  className="px-3 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-panel)] hover:border-[var(--accent)] text-[var(--text-main)] inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                >
                  分支：贴近后屋门缝听动静
                </button>
              </div>
            </>
          )}

          {activeStage === 2 && (
            <>
              <div className="font-semibold text-[var(--text-main)] flex items-center gap-1.5">
                <Dices className="w-3.5 h-3.5 text-[var(--accent)]" />
                第 2 步 · 体验 1d100 技能检定
              </div>
              <p className="text-[var(--text-muted)] leading-relaxed">
                你的角色<strong>林晓</strong>拥有高达 <code>80</code> 的「侦查」技能。掷 <code>1d100</code> 时只要点数 <code>≤ 80</code> 即为成功（越低越好）！若不慎失败，还能在结果卡片上体验「烧幸运挽回」。
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={isStreaming || busyStep}
                  onClick={handleStage2}
                  className="px-3.5 py-1.5 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                >
                  <Dices className="w-3.5 h-3.5" />
                  一键投骰：侦查展柜星铜粉末 (1d100 ≤ 80)
                </button>
                <button
                  type="button"
                  disabled={isStreaming || busyStep}
                  onClick={handleListenStep2}
                  className="px-3 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-panel)] hover:border-[var(--accent)] text-[var(--text-main)] inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                >
                  换一招：先掷「聆听」辨别门后声响 (1d100 ≤ 65)
                </button>
              </div>
            </>
          )}

          {activeStage === 3 && (
            <>
              <div className="font-semibold text-[var(--text-main)] flex items-center gap-1.5">
                <Compass className="w-3.5 h-3.5 text-[var(--accent)]" />
                第 3 步 · 切换区域探索「老旧储藏室」
              </div>
              <p className="text-[var(--text-muted)] leading-relaxed">
                星铜粉末与湿鞋印直指后方的<strong>老旧储藏室</strong>！你可以点击顶部「探索图」浏览连通节点，或点下方按钮直接推门进入并触发场景转场演出。
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={isStreaming || busyStep}
                  onClick={handleStage3}
                  className="px-3.5 py-1.5 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                >
                  <Compass className="w-3.5 h-3.5" />
                  推门进入「老旧储藏室」
                </button>
                <button
                  type="button"
                  disabled={isStreaming || busyStep}
                  onClick={() => handleBranchAction('我先把储藏室木门推开一条窄缝，探眼偷看里面黑影的位置，先不急着跨进去。')}
                  className="px-3 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-panel)] hover:border-[var(--accent)] text-[var(--text-main)] inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                >
                  谨慎分支：推门缝先暗中窥探
                </button>
                <button
                  type="button"
                  onClick={onOpenExploreMap}
                  className="px-3 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-panel)] hover:border-[var(--accent)] text-[var(--text-main)] inline-flex items-center gap-1 cursor-pointer"
                >
                  打开探索图查看连通路线
                </button>
              </div>
            </>
          )}

          {activeStage === 4 && (
            <>
              <div className="font-semibold text-[var(--text-main)] flex items-center gap-1.5">
                <Swords className="w-3.5 h-3.5 text-[var(--danger)]" />
                第 4 步 · 实战对抗「偷表贼影卫」
              </div>
              {!enemy ? (
                <>
                  <p className="text-[var(--text-muted)] leading-relaxed">
                    储藏室窗边闪出一道握着星铜怀表的黑影！先让窃贼现身进入战斗遭遇，再挥动你的「橡木警棍 (1d6+1)」与他过招！
                  </p>
                  <button
                    type="button"
                    disabled={isStreaming || busyStep}
                    onClick={handleSpawnThief}
                    className="px-3.5 py-1.5 rounded-lg bg-[var(--danger)] text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                  >
                    <ShieldAlert className="w-3.5 h-3.5" />
                    堵住「偷表贼影卫 (HP 6)」展开遭遇战
                  </button>
                </>
              ) : (
                <>
                  <p className="text-[var(--text-muted)] leading-relaxed">
                    <strong>{enemy.name}</strong>（当前 HP{' '}
                    <span className="font-mono font-bold text-[var(--danger)]">
                      {enemy.hp}/{enemy.maxHp}
                    </span>
                    ）正试图翻窗逃跑！点击下方发动 <strong>CoC 格斗对抗</strong>（你用格斗 75 对阵对方闪避 35），胜出即造成 <code>1d6+1</code> 伤害并触发斩击特效！
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isStreaming || busyStep}
                      onClick={handleFightThief}
                      className="px-3.5 py-1.5 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                    >
                      <Swords className="w-3.5 h-3.5" />
                      挥动橡木警棍攻击偷表贼！(格斗 75)
                    </button>
                    {enemy.hp > 0 && (
                      <>
                        <button
                          type="button"
                          disabled={isStreaming || busyStep}
                          onClick={handleThiefCounter}
                          className="px-3 py-1.5 rounded-lg border border-[var(--danger)]/50 bg-[var(--danger)]/10 text-[var(--danger)] font-medium inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                        >
                          体验敌方反击 (锈铁撬棍)
                        </button>
                        <button
                          type="button"
                          disabled={isStreaming || busyStep}
                          onClick={() => handleBranchAction('我先横住木箱堵住窗台，大声喝止偷表贼别乱动，试着问出是谁让他来偷星铜怀表的。')}
                          className="px-3 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-panel)] hover:border-[var(--accent)] text-[var(--text-main)] inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                        >
                          交涉分支：先卡住窗口逼问来历
                        </button>
                      </>
                    )}
                  </div>
                </>
              )}
            </>
          )}

          {activeStage === 5 && (
            <div className="space-y-2.5">
              <div className="font-semibold text-[var(--success)] flex items-center gap-1.5">
                <Trophy className="w-4 h-4 text-amber-400" />
                🎓 恭喜通关！你已追回星铜怀表并完成全套新手实训
              </div>
              <p className="text-[var(--text-muted)] leading-relaxed">
                你已经亲手体验了自然语言行动、1d100 技能检定、地图场景探索与真实战斗对抗。现在可以查看你的结团高光称号，或打开模组库挑选 30 套官方与社区剧本（及顶栏 2 部 AI 旗舰剧场，支持 4 种游玩模式与好友联机）！
              </p>
              <div className="flex flex-wrap items-center gap-2">
                {onOpenRecap && (
                  <button
                    type="button"
                    onClick={onOpenRecap}
                    className="px-3.5 py-1.5 rounded-lg bg-amber-500 text-slate-950 font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trophy className="w-3.5 h-3.5" />
                    查看本场高光与毕业称号
                  </button>
                )}
                {onOpenModules && (
                  <button
                    type="button"
                    onClick={onOpenModules}
                    className="px-3.5 py-1.5 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <BookOpenCheck className="w-3.5 h-3.5" />
                    去模组库挑选正式世界观
                  </button>
                )}
                {enemy && enemy.hp > 0 && (
                  <button
                    type="button"
                    disabled={isStreaming || busyStep}
                    onClick={handleFightThief}
                    className="px-3 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-panel)] hover:border-[var(--accent)] cursor-pointer disabled:opacity-40"
                  >
                    继续补刀 (剩余 HP {enemy.hp})
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
