import { useEffect, useRef, useState } from 'react';
import {
  Bot,
  ChevronLeft,
  ChevronRight,
  Dices,
  GitBranch,
  KeyRound,
  Lock,
  RefreshCw,
  Send,
  Sparkles,
  UserPlus
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import type { GameEvent } from '../types/api';

function EventBadgeCard({ ev }: { ev: GameEvent }) {
  const p = ev.payload;
  if (ev.eventType === 'DIALOGUE_SPOKEN') {
    return (
      <div className="flex justify-end">
        <div className="max-w-[82%] rounded-2xl rounded-tr-sm bg-[var(--accent-soft)] border border-[var(--accent)]/40 px-4 py-2.5 text-sm leading-relaxed">
          <div className="text-[11px] text-[var(--accent)] font-medium mb-0.5">
            {String(p.actorName ?? '调查员')}
          </div>
          <div className="whitespace-pre-wrap">{String(p.text ?? '')}</div>
        </div>
      </div>
    );
  }

  if (ev.eventType === 'SKILL_CHECK_RESOLVED') {
    const ok = Boolean(p.success);
    const tierMap: Record<string, string> = {
      critical: '大成功',
      extreme: '极难成功',
      hard: '困难成功',
      regular: '常规成功',
      failure: '失败',
      fumble: '大失败'
    };
    return (
      <div
        className={`rounded-xl border px-3.5 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2 ${
          ok
            ? 'border-[var(--success)]/50 bg-[var(--success)]/10'
            : 'border-[var(--danger)]/50 bg-[var(--danger)]/10'
        }`}
      >
        <div className="flex items-center gap-2">
          <Dices className={`w-4 h-4 ${ok ? 'text-[var(--success)]' : 'text-[var(--danger)]'}`} />
          <span className="font-semibold text-[var(--text-main)]">
            {String(p.actorName)} · {String(p.skillName)}检定
          </span>
          {p.reason ? <span className="text-[var(--text-muted)]">({String(p.reason).slice(0, 32)})</span> : null}
        </div>
        <div className="font-mono font-semibold flex items-center gap-2">
          <span>
            1d100 = {String(p.roll)} / ≤{String(p.requiredThreshold)}
          </span>
          <span
            className={`px-2 py-0.5 rounded ${
              ok ? 'bg-[var(--success)]/20 text-[var(--success)]' : 'bg-[var(--danger)]/20 text-[var(--danger)]'
            }`}
          >
            {tierMap[String(p.tier)] ?? String(p.tier)}
          </span>
        </div>
      </div>
    );
  }

  if (ev.eventType === 'SAN_CHECK_RESOLVED') {
    const ok = Boolean(p.success);
    return (
      <div className="rounded-xl border border-[var(--warning)]/50 bg-[var(--warning)]/10 px-3.5 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2">
        <div className="font-semibold">
          理智检定 · {String(p.reason)} ({String(p.roll)} / {String(p.currentSan)})
        </div>
        <div className="font-mono font-semibold text-[var(--warning)]">
          {ok ? '抵抗成功' : '目睹冲击'} · SAN -{String(p.sanLoss)}
          {p.temporaryInsanityTriggered ? ' 【触发临时疯狂】' : ''}
        </div>
      </div>
    );
  }

  if (ev.eventType === 'CLUE_REVEALED') {
    return (
      <div className="rounded-xl border border-[var(--info)]/50 bg-[var(--info)]/10 px-3.5 py-2.5 text-xs space-y-0.5">
        <div className="font-semibold text-[var(--info)] flex items-center gap-1.5">
          <KeyRound className="w-3.5 h-3.5" />
          线索公开：{String(p.title)}
        </div>
        <div className="text-[var(--text-muted)]">{String(p.summary)}</div>
      </div>
    );
  }

  if (ev.eventType === 'PRIVATE_MESSAGE_SENT') {
    return (
      <div className="rounded-xl border border-[var(--info)]/50 bg-[var(--info)]/10 px-3.5 py-2.5 text-xs space-y-1">
        <div className="font-semibold text-[var(--info)] flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5" />
            私聊密语 · {String(p.senderName ?? '成员')} → {String(p.targetName ?? '对象')}
          </span>
          <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--info)]/20">仅双方与 GM 可见</span>
        </div>
        <div className="whitespace-pre-wrap text-[var(--text-main)]">{String(p.text ?? '')}</div>
      </div>
    );
  }

  if (ev.eventType === 'GM_NARRATION_PUBLISHED') {
    return (
      <div className="rounded-2xl border border-[var(--accent)]/50 bg-[var(--bg-panel)] p-4 shadow-sm space-y-2">
        <div className="flex items-center justify-between gap-2 text-xs pb-1.5 border-b border-[var(--border)]/60">
          <span className="font-semibold text-[var(--accent)]">
            KP 主持人叙事 · {String(p.authorName ?? '主持人')}
          </span>
          {p.targetSeatId ? (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--warning)]/20 text-[var(--warning)] text-[10px]">
              <Lock className="w-3 h-3" />
              仅指定席位可见
            </span>
          ) : (
            <span className="text-[11px] text-[var(--text-muted)]">全桌公开</span>
          )}
        </div>
        <div className="font-chronicle text-[15px] leading-7 whitespace-pre-wrap text-[var(--text-main)]">
          {String(p.text ?? '')}
        </div>
      </div>
    );
  }

  if (ev.eventType === 'INVESTIGATOR_ADDED') {
    const inv = (p.investigator ?? {}) as { name?: string; occupation?: string };
    return (
      <div className="rounded-xl border border-[var(--info)]/40 bg-[var(--info)]/10 px-3.5 py-2 text-xs flex items-center gap-2">
        <UserPlus className="w-3.5 h-3.5 text-[var(--info)]" />
        <span>
          新调查员入团：<strong>{String(inv.name ?? '新调查员')}</strong>
          {inv.occupation ? `（${String(inv.occupation)}）` : ''}
        </span>
      </div>
    );
  }

  if (ev.eventType === 'GM_SECRET_RECORDED' || ev.visibility === 'gm_only') {
    return (
      <div className="rounded-xl border border-[var(--warning)]/50 bg-[var(--warning)]/10 px-3.5 py-2 text-xs flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[var(--warning)] font-medium">
          <Lock className="w-3.5 h-3.5" />
          GM 暗骰 / 秘密笔记：{String(p.title ?? p.label ?? '私密事件')}
        </span>
        <span className="font-mono text-[var(--text-muted)]">
          {p.total !== undefined ? `${String(p.notation)} = ${String(p.total)}` : String(p.content ?? '')}
        </span>
      </div>
    );
  }

  if (ev.eventType === 'DICE_ROLLED') {
    return (
      <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5">
          <Dices className="w-3.5 h-3.5 text-[var(--accent)]" />
          {String(p.label ?? '投骰')}
        </span>
        <span className="font-mono font-semibold text-[var(--accent)]">
          {String(p.notation)} = {String(p.total)} (骰面 {JSON.stringify(p.rolls)})
        </span>
      </div>
    );
  }

  if (ev.eventType === 'STAT_CHANGED') {
    const delta = Number(p.delta ?? 0);
    return (
      <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs flex items-center justify-between">
        <span>
          状态变更：{String(p.stat).toUpperCase()} {p.reason ? `(${String(p.reason)})` : ''}
        </span>
        <span className={`font-mono font-semibold ${delta >= 0 ? 'text-[var(--success)]' : 'text-[var(--danger)]'}`}>
          {delta >= 0 ? `+${delta}` : delta}
        </span>
      </div>
    );
  }

  if (ev.eventType === 'FACT_ESTABLISHED') {
    return (
      <div className="rounded-xl border border-[var(--accent)]/40 bg-[var(--accent-soft)] px-3.5 py-2 text-xs flex items-center gap-1.5">
        <Sparkles className="w-3.5 h-3.5 text-[var(--accent)]" />
        <span>已确认正史：{String(p.fact)}</span>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-2 text-xs text-[var(--text-muted)]">
      [{ev.eventType}] {JSON.stringify(p)}
    </div>
  );
}

export function TimelinePane() {
  const {
    campaignState,
    viewMode,
    seatSession,
    isStreaming,
    streamingText,
    streamingEvents,
    errorBanner,
    gmDraft,
    isDrafting,
    clearError,
    clearGmDraft,
    sendTurn,
    swipeRevision,
    selectNarration,
    forkBranch,
    requestGmDraft,
    publishGmNarration
  } = useAppStore();
  const [input, setInput] = useState('');
  const [whisperTargetSeatId, setWhisperTargetSeatId] = useState('');
  const [gmHint, setGmHint] = useState('');
  const [gmText, setGmText] = useState('');
  const [gmTargetSeatId, setGmTargetSeatId] = useState('');
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [campaignState?.timeline.length, streamingText, streamingEvents.length]);

  useEffect(() => {
    if (gmDraft) {
      setGmText(gmDraft.draftText);
    }
  }, [gmDraft]);

  useEffect(() => {
    setWhisperTargetSeatId('');
    setGmTargetSeatId('');
    setGmText('');
    setGmHint('');
  }, [campaignState?.campaign.id]);

  if (!campaignState) {
    return <main className="flex-1 flex items-center justify-center text-sm text-[var(--text-muted)]">正在加载战役时间线...</main>;
  }

  const { campaign, timeline, activeBranch, seats } = campaignState;
  const gmSeat = seats.find((s) => s.role === 'gm');
  const selfSeatId = seatSession?.seat.id ?? gmSeat?.id ?? '';
  const whisperCandidates = seats.filter((s) => s.id !== selfSeatId);
  const showHumanGmCopilot = !seatSession && (campaign.mode === 'human_gm' || viewMode === 'gm_debug');
  const playerTargetSeats = seats.filter((s) => s.role === 'player' || s.role === 'ai_npc');

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const text = input.trim();
    if (!text || isStreaming) return;
    if (whisperTargetSeatId) {
      const target = seats.find((s) => s.id === whisperTargetSeatId);
      if (target) {
        const ok = await sendTurn({
          directCommand: {
            actionType: 'WHISPER',
            seatRole: !seatSession && (campaign.mode === 'human_gm' || viewMode === 'gm_debug') ? 'gm' : 'player',
            payload: {
              senderSeatId: 'self',
              senderName: 'self',
              targetSeatId: target.id,
              targetName: target.name,
              text
            }
          }
        });
        if (ok) setInput('');
        return;
      }
    }
    const ok = await sendTurn({ input: text });
    if (ok) setInput('');
  };

  const quickChips =
    campaign.mode === 'tavern'
      ? [
          { label: '记为正史 /fact', insert: '/fact ' },
          { label: '自由掷骰 /r 1d20', insert: '/r 1d20 ' }
        ]
      : [
          { label: '/rc 侦查', run: '/rc 侦查' },
          { label: '/rc 聆听', run: '/rc 聆听' },
          { label: '/sc 1/1d6', run: '/sc 1/1d6 面对未知异常' },
          { label: '/r 1d100', run: '/r 1d100' },
          { label: '/fact ', insert: '/fact ' }
        ];

  return (
    <main className="flex-1 flex flex-col min-w-0 min-h-0 bg-[var(--bg-app)]">
      {/* Error Banner */}
      {errorBanner && (
        <div className="mx-4 mt-3 rounded-lg border border-[var(--danger)]/60 bg-[var(--danger)]/10 px-3 py-2 text-xs text-[var(--danger)] flex items-center justify-between gap-2">
          <span>{errorBanner}</span>
          <button type="button" onClick={clearError} className="underline cursor-pointer">
            关闭
          </button>
        </div>
      )}

      {/* Timeline Messages */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 space-y-5">
        {timeline.map((item) => {
          const { revision, events, activeNarration, narrations } = item;
          const activeIdx = activeNarration ? narrations.findIndex((n) => n.id === activeNarration.id) : -1;

          return (
            <div key={revision.id} className="space-y-2.5 max-w-3xl mx-auto">
              {/* Committed Structured Events */}
              {events.map((ev) => (
                <EventBadgeCard key={ev.id} ev={ev} />
              ))}

              {/* Active Narration Card with Swipe & Fork Controls */}
              {activeNarration && (
                <div className="group rounded-2xl border border-[var(--border)] bg-[var(--bg-panel)] p-4 shadow-sm space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--border)]/60 text-xs text-[var(--text-muted)]">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-[var(--accent)]">
                        {campaign.mode === 'tavern'
                          ? campaignState.character?.name ?? '角色旁白'
                          : '守密人叙事'}
                      </span>
                      <span className="font-mono text-[11px]">Rev #{revision.seqNo}</span>
                    </div>

                    {!seatSession && (
                      <div className="flex items-center gap-1.5">
                        {/* Swipe Navigator */}
                        {narrations.length > 1 && (
                          <div className="inline-flex items-center rounded-md border border-[var(--border)] bg-[var(--bg-elevated)]">
                            <button
                              type="button"
                              disabled={isStreaming || activeIdx <= 0}
                              onClick={() => selectNarration(revision.id, narrations[activeIdx - 1].id)}
                              className="p-1 disabled:opacity-35 hover:text-[var(--text-main)] cursor-pointer"
                              title="上一版叙事"
                            >
                              <ChevronLeft className="w-3.5 h-3.5" />
                            </button>
                            <span className="px-1.5 font-mono text-[11px]">
                              {activeIdx + 1}/{narrations.length}
                            </span>
                            <button
                              type="button"
                              disabled={isStreaming || activeIdx >= narrations.length - 1}
                              onClick={() => selectNarration(revision.id, narrations[activeIdx + 1].id)}
                              className="p-1 disabled:opacity-35 hover:text-[var(--text-main)] cursor-pointer"
                              title="下一版叙事"
                            >
                              <ChevronRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}

                        {revision.seqNo > 0 && (
                          <>
                            <button
                              type="button"
                              disabled={isStreaming}
                              onClick={() => swipeRevision(revision.id)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] hover:text-[var(--text-main)] disabled:opacity-40 cursor-pointer"
                              title="沿用同一次骰点与状态，仅重新生成叙事文本"
                            >
                              <RefreshCw className="w-3 h-3" />
                              <span>重写旁白</span>
                            </button>

                            {revision.parentRevisionId && (
                              <button
                                type="button"
                                disabled={isStreaming}
                                onClick={() =>
                                  forkBranch(revision.parentRevisionId!, `改行动分支 (自 Rev #${revision.seqNo - 1})`)
                                }
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--info)] hover:text-[var(--text-main)] disabled:opacity-40 cursor-pointer"
                                title="回到此次行动之前派生新分支，重新做出不同选择并重算状态"
                              >
                                <GitBranch className="w-3 h-3" />
                                <span>改行动分叉</span>
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="font-chronicle text-[15px] leading-7 whitespace-pre-wrap text-[var(--text-main)]">
                    {activeNarration.content}
                  </div>
                </div>
              )}
            </div>
          );
        })}

        {/* Live Streaming Preview */}
        {isStreaming && (
          <div className="space-y-2.5 max-w-3xl mx-auto">
            {streamingEvents.map((ev) => (
              <EventBadgeCard key={ev.id} ev={ev} />
            ))}
            <div className="rounded-2xl border border-[var(--accent)]/60 bg-[var(--bg-panel)] p-4 space-y-2">
              <div className="text-xs text-[var(--accent)] font-medium flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[var(--accent)] animate-pulse" />
                正在推演并流式叙事...
              </div>
              <div className="font-chronicle text-[15px] leading-7 whitespace-pre-wrap">
                {streamingText || '正在等待服务端裁决与模型首字...'}
              </div>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input Composer */}
      <div className="border-t border-[var(--border)] bg-[var(--bg-panel)] px-4 sm:px-6 py-3">
        <div className="max-w-3xl mx-auto space-y-2.5">
          {showHumanGmCopilot && (
            <div className="rounded-xl border border-[var(--warning)]/40 bg-[var(--warning)]/5 p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[var(--warning)] inline-flex items-center gap-1.5">
                  <Bot className="w-3.5 h-3.5" />
                  真人 KP + AI 副手协作台
                </span>
                <div className="flex items-center gap-1.5">
                  <select
                    value={gmTargetSeatId}
                    onChange={(e) => setGmTargetSeatId(e.target.value)}
                    className="rounded border border-[var(--border)] bg-[var(--bg-input)] px-2 py-0.5 text-[11px]"
                  >
                    <option value="">发布范围：全桌公开</option>
                    {playerTargetSeats.map((s) => (
                      <option key={s.id} value={s.id}>
                        仅私发给：{s.name}
                      </option>
                    ))}
                  </select>
                  {(gmDraft || gmText) && (
                    <button
                      type="button"
                      onClick={() => {
                        clearGmDraft();
                        setGmText('');
                      }}
                      className="text-[11px] text-[var(--text-muted)] hover:text-[var(--text-main)] underline cursor-pointer"
                    >
                      清空
                    </button>
                  )}
                </div>
              </div>

              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={gmHint}
                  onChange={(e) => setGmHint(e.target.value)}
                  placeholder="输入给 AI 副手的导演提示（可留空，如：描写走廊异响并提示做聆听检定）"
                  className="flex-1 rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-2.5 py-1.5 text-xs focus:outline-none focus:border-[var(--warning)]"
                />
                <button
                  type="button"
                  disabled={isDrafting}
                  onClick={() =>
                    void requestGmDraft(
                      gmHint.trim() || '请根据当前局势与秘密设定起草一段守密人叙事草稿',
                      true
                    )
                  }
                  className="px-3 py-1.5 rounded-lg border border-[var(--warning)]/60 bg-[var(--warning)]/15 text-[var(--warning)] text-xs font-semibold hover:bg-[var(--warning)]/25 disabled:opacity-40 cursor-pointer shrink-0 inline-flex items-center gap-1"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{isDrafting ? '起草中...' : 'AI 起草旁白'}</span>
                </button>
              </div>

              {gmDraft && gmDraft.suggestedChecks.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="text-[var(--text-muted)]">建议检定：</span>
                  {gmDraft.suggestedChecks.map((chk, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() =>
                        setGmText((prev) => (prev ? `${prev}\n（请进行 ${chk} 检定）` : `（请进行 ${chk} 检定）`))
                      }
                      className="px-2 py-0.5 rounded border border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] cursor-pointer"
                    >
                      + {chk}
                    </button>
                  ))}
                </div>
              )}

              <div className="flex gap-2 items-end">
                <textarea
                  rows={2}
                  value={gmText}
                  onChange={(e) => setGmText(e.target.value)}
                  placeholder="在此亲自撰写或修改 AI 生成的 KP 叙事，点击右侧按钮同步给玩家..."
                  className="flex-1 rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-2.5 py-1.5 text-xs focus:outline-none focus:border-[var(--warning)] resize-none"
                />
                <button
                  type="button"
                  disabled={!gmText.trim() || isStreaming}
                  onClick={async () => {
                    const textToSend = gmText.trim();
                    if (!textToSend) return;
                    const ok = await publishGmNarration(textToSend, gmTargetSeatId || null);
                    if (ok) setGmText('');
                  }}
                  className="h-9 px-3 rounded-lg bg-[var(--warning)] text-black font-semibold text-xs inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>发布 KP 叙事</span>
                </button>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {quickChips.map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  disabled={isStreaming}
                  onClick={() => {
                    if ('run' in chip && chip.run) {
                      void sendTurn({ input: chip.run });
                    } else if ('insert' in chip && chip.insert) {
                      setInput((prev) => (prev.startsWith(chip.insert!) ? prev : chip.insert + prev));
                    }
                  }}
                  className="px-2 py-0.5 rounded-md border border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] text-[11px] text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer disabled:opacity-40"
                >
                  {chip.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              {whisperCandidates.length > 0 && (
                <select
                  value={whisperTargetSeatId}
                  onChange={(e) => setWhisperTargetSeatId(e.target.value)}
                  className="rounded-md border border-[var(--border)] bg-[var(--bg-input)] px-2 py-0.5 text-[11px] text-[var(--text-main)]"
                >
                  <option value="">公开行动</option>
                  {whisperCandidates.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.role === 'gm' ? `私聊给 GM (${s.name})` : `私聊给 ${s.name}`}
                    </option>
                  ))}
                </select>
              )}
              <span className="text-[11px] text-[var(--text-muted)]">分支：{activeBranch.name}</span>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="flex gap-2 items-end">
            <textarea
              rows={2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void handleSubmit();
                }
              }}
              placeholder={
                whisperTargetSeatId
                  ? '输入私聊密语（仅目标席位与 GM 可见，不触发 AI 公开旁白）...'
                  : campaign.mode === 'tavern'
                    ? '输入对话、动作描写，或输入 /fact 确认正史...'
                    : campaign.mode === 'human_gm'
                      ? '描述你的调查行动，或输入 /rc 侦查、/sc 1/1d6（等待真人 KP 裁决/叙事）...'
                      : '描述你的调查行动（AI-GM 自动裁决），或输入 /rc 侦查、/sc 1/1d6、/hp -2...'
              }
              className="flex-1 rounded-xl border border-[var(--border)] bg-[var(--bg-input)] px-3.5 py-2.5 text-sm text-[var(--text-main)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] resize-none"
            />
            <button
              type="submit"
              disabled={isStreaming || !input.trim()}
              className="h-11 px-4 rounded-xl bg-[var(--accent)] text-[var(--accent-fg)] font-semibold text-sm inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer shrink-0"
            >
              <Send className="w-4 h-4" />
              <span>{whisperTargetSeatId ? '私聊' : '发送'}</span>
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
