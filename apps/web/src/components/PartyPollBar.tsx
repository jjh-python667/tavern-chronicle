import { useState } from 'react';
import { Check, Play, Send, Sparkles, Vote, X } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';

export interface QuickPollPreset {
  id: string;
  label: string;
  badge: string;
  question: string;
  options: [string, string, string];
}

export const QUICK_POLL_PRESETS: QuickPollPreset[] = [
  {
    id: 'split_or_group',
    label: '集体推进 vs 分头搜查',
    badge: '阵型',
    question: '下一步队伍怎么推进？',
    options: [
      '集体抱团稳步推进，互相照应',
      '分头两路同步搜查，加快线索进度',
      '一人盯梢留后路，其余人切入查探'
    ]
  },
  {
    id: 'talk_or_stealth',
    label: '正面交涉 vs 潜行绕后',
    badge: '战术',
    question: '眼下局势怎么破局？',
    options: [
      '正面礼貌交涉套话，摸清对方底细',
      '放轻脚步潜行绕后，寻找侧翼盲区',
      '一人正面打掩护，另一人暗中搜证'
    ]
  },
  {
    id: 'rest_or_strike',
    label: '原地休整 vs 趁夜突击',
    badge: '节奏',
    question: '体力与线索抉择：休整还是突击？',
    options: [
      '原地短暂休整，包扎回复并梳理线索',
      '趁夜果断突击，抢在倒计时前破局',
      '先用道具或侦查试探前路再决定'
    ]
  }
];

export function PartyPollBar({
  composerOpen,
  onCloseComposer
}: {
  composerOpen: boolean;
  onCloseComposer: () => void;
}) {
  const { activePoll, onlineMembers, seatSession, campaignState, isStreaming, createPoll, votePoll, closePoll, sendTurn } =
    useAppStore();
  const [question, setQuestion] = useState('下一步全队怎么行动？');
  const [opt1, setOpt1] = useState('一起抱团谨慎搜查当前区域');
  const [opt2, setOpt2] = useState('分头行动，加快探索进度');
  const [opt3, setOpt3] = useState('先找 NPC 交谈打探情报');

  const selfSeatId = seatSession?.seat.id ?? campaignState?.seats.find((s) => s.role === 'player')?.id ?? 'host';

  const applyPreset = (preset: QuickPollPreset) => {
    setQuestion(preset.question);
    setOpt1(preset.options[0]);
    setOpt2(preset.options[1]);
    setOpt3(preset.options[2]);
  };

  const launchPresetDirectly = (preset: QuickPollPreset) => {
    if (createPoll(preset.question, [...preset.options])) {
      onCloseComposer();
    }
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const opts = [opt1, opt2, opt3].map((s) => s.trim()).filter(Boolean);
    if (!question.trim() || opts.length < 2) return;
    if (createPoll(question.trim(), opts)) {
      onCloseComposer();
    }
  };

  if (!activePoll && !composerOpen) return null;

  const votesList = activePoll ? Object.values(activePoll.votes) : [];
  const totalVotes = votesList.length;
  const myVoteOptionId = activePoll?.votes[selfSeatId]?.optionId ?? null;
  const votedSeatIds = new Set(activePoll ? Object.keys(activePoll.votes) : []);
  const pendingVoters = activePoll
    ? onlineMembers.filter((m) => !votedSeatIds.has(m.seatId)).map((m) => m.playerName)
    : [];

  const optionStats = activePoll
    ? activePoll.options.map((opt) => {
        const voters = Object.values(activePoll.votes)
          .filter((v) => v.optionId === opt.id)
          .map((v) => v.playerName);
        return {
          ...opt,
          count: voters.length,
          voters,
          pct: totalVotes > 0 ? Math.round((voters.length / totalVotes) * 100) : 0
        };
      })
    : [];

  const winner =
    optionStats.length > 0
      ? [...optionStats].sort((a, b) => b.count - a.count)[0]
      : null;

  return (
    <div className="space-y-2">
      {composerOpen && (
        <form
          onSubmit={handleCreate}
          className="rounded-xl border border-[var(--accent)]/45 bg-[var(--bg-elevated)] p-3 text-xs space-y-2"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-[var(--accent)] inline-flex items-center gap-1.5">
              <Vote className="w-3.5 h-3.5" />
              发起全桌队伍决策表决（实时同步）
            </span>
            <button
              type="button"
              onClick={onCloseComposer}
              className="p-0.5 rounded hover:bg-[var(--bg-panel)] text-[var(--text-muted)] cursor-pointer"
              aria-label="关闭队伍表决编辑框"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* 1-Click Tactical Poll Presets */}
          <div className="space-y-1">
            <div className="flex items-center gap-1 text-[10px] text-[var(--text-muted)]">
              <Sparkles className="w-3 h-3 text-[var(--accent)]" />
              <span>一键战术模板（点标题填表，点小纸飞机直接发布）：</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_POLL_PRESETS.map((preset) => (
                <div
                  key={preset.id}
                  className="inline-flex items-center rounded-lg border border-[var(--border)] bg-[var(--bg-panel)] overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => applyPreset(preset)}
                    className="px-2 py-1 text-[11px] hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] transition-colors cursor-pointer"
                    title={`填入模板：${preset.question}`}
                  >
                    <span className="text-[10px] text-[var(--accent)] mr-1">[{preset.badge}]</span>
                    {preset.label}
                  </button>
                  <button
                    type="button"
                    onClick={() => launchPresetDirectly(preset)}
                    className="px-1.5 py-1 border-l border-[var(--border)] text-[var(--accent)] hover:bg-[var(--accent)] hover:text-[var(--accent-fg)] transition-colors cursor-pointer"
                    title={`立即发起「${preset.label}」全桌投票`}
                    aria-label={`一键发起${preset.label}表决`}
                  >
                    <Send className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <input
            type="text"
            required
            maxLength={120}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="表决问题（例：要不要打开第七节车厢门？）"
            className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-2.5 py-1.5"
          />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
            <input
              type="text"
              required
              maxLength={80}
              value={opt1}
              onChange={(e) => setOpt1(e.target.value)}
              placeholder="选项 1"
              className="rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-2 py-1"
            />
            <input
              type="text"
              required
              maxLength={80}
              value={opt2}
              onChange={(e) => setOpt2(e.target.value)}
              placeholder="选项 2"
              className="rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-2 py-1"
            />
            <input
              type="text"
              maxLength={80}
              value={opt3}
              onChange={(e) => setOpt3(e.target.value)}
              placeholder="选项 3（可选）"
              className="rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-2 py-1"
            />
          </div>
          <div className="flex justify-end gap-1.5">
            <button
              type="button"
              onClick={onCloseComposer}
              className="px-2.5 py-1 rounded-md border border-[var(--border)] bg-[var(--bg-panel)] cursor-pointer"
            >
              取消
            </button>
            <button
              type="submit"
              className="px-3 py-1 rounded-md bg-[var(--accent)] text-[var(--accent-fg)] font-semibold cursor-pointer"
            >
              发布给全桌投票
            </button>
          </div>
        </form>
      )}

      {activePoll && (
        <div className="rounded-xl border border-[var(--info)]/45 bg-[var(--bg-elevated)] p-3 text-xs space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-semibold text-[var(--info)] inline-flex items-center gap-1.5">
              <Vote className="w-3.5 h-3.5 shrink-0" />
              <span>队伍表决：{activePoll.question}</span>
              <span className="text-[10px] font-normal text-[var(--text-muted)]">
                （由 {activePoll.createdBy} 发起 · {totalVotes} 票）
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              {winner && totalVotes > 0 && (
                <button
                  type="button"
                  disabled={isStreaming}
                  onClick={() => {
                    closePoll();
                    void sendTurn({ input: `全队表决决定：${winner.label}。` });
                  }}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--accent)] text-[var(--accent-fg)] font-semibold text-[11px] cursor-pointer disabled:opacity-40"
                  title="结束表决并直接执行票数最高的方案"
                >
                  <Play className="w-3 h-3" />
                  执行最高票方案
                </button>
              )}
              {(!seatSession || activePoll.createdBySeatId === selfSeatId) && (
                <button
                  type="button"
                  onClick={closePoll}
                  className="px-2 py-0.5 rounded border border-[var(--border)] bg-[var(--bg-panel)] hover:border-[var(--danger)] text-[10px] text-[var(--text-muted)] cursor-pointer"
                >
                  结束表决
                </button>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            {optionStats.map((opt) => {
              const voted = myVoteOptionId === opt.id;
              const isLeading = winner?.id === opt.id && opt.count > 0;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => votePoll(opt.id)}
                  className={`relative w-full text-left rounded-lg border px-2.5 py-1.5 overflow-hidden cursor-pointer transition-colors ${
                    voted
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                      : isLeading
                        ? 'border-[var(--accent)]/55 bg-[var(--bg-panel)]'
                        : 'border-[var(--border)] bg-[var(--bg-panel)] hover:border-[var(--accent)]/60'
                  }`}
                >
                  <div
                    aria-hidden="true"
                    className="absolute inset-y-0 left-0 bg-[var(--accent)]/12 transition-all pointer-events-none"
                    style={{ width: `${opt.pct}%` }}
                  />
                  <div className="relative flex items-center justify-between gap-2">
                    <span className="font-medium inline-flex items-center gap-1.5">
                      {voted && <Check className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />}
                      {opt.label}
                    </span>
                    <span className="font-mono text-[10px] text-[var(--text-muted)] shrink-0">
                      {opt.count} 票 ({opt.pct}%)
                    </span>
                  </div>
                  {opt.voters.length > 0 && (
                    <div className="relative text-[10px] text-[var(--text-muted)] mt-0.5">
                      已选：{opt.voters.join('、')}
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          {pendingVoters.length > 0 && (
            <div className="text-[10px] text-[var(--text-muted)] flex items-center justify-between gap-2 pt-0.5">
              <span className="truncate">等待表态：{pendingVoters.slice(0, 4).join('、')}</span>
              {onlineMembers.length > 1 && (
                <span className="shrink-0 font-mono">
                  {totalVotes}/{onlineMembers.length} 已投
                </span>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
