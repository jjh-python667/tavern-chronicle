import { useState } from 'react';
import { Check, Play, Vote, X } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';

export function PartyPollBar({
  composerOpen,
  onCloseComposer
}: {
  composerOpen: boolean;
  onCloseComposer: () => void;
}) {
  const { activePoll, seatSession, campaignState, isStreaming, createPoll, votePoll, closePoll, sendTurn } =
    useAppStore();
  const [question, setQuestion] = useState('下一步全队怎么行动？');
  const [opt1, setOpt1] = useState('一起抱团谨慎搜查当前区域');
  const [opt2, setOpt2] = useState('分头行动，加快探索进度');
  const [opt3, setOpt3] = useState('先找 NPC 交谈打探情报');

  const selfSeatId = seatSession?.seat.id ?? campaignState?.seats.find((s) => s.role === 'player')?.id ?? 'host';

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
            >
              <X className="w-3.5 h-3.5" />
            </button>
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
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => votePoll(opt.id)}
                  className={`relative w-full text-left rounded-lg border px-2.5 py-1.5 overflow-hidden cursor-pointer transition-colors ${
                    voted
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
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
        </div>
      )}
    </div>
  );
}
