import { useState } from 'react';
import { BookMarked, Bot, Eye, EyeOff, Image as ImageIcon, KeyRound, Lock, Plus, ScrollText, Sparkles, Trash2, X } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import type { HandoutRecord } from '../types/api';

export function LeftSidebar({
  isDrawer = false,
  onCloseDrawer
}: {
  isDrawer?: boolean;
  onCloseDrawer?: () => void;
} = {}) {
  const {
    campaignState,
    viewMode,
    seatSession,
    toggleLore,
    addLore,
    deleteLore,
    sendTurn,
    triggerAiNpc,
    refreshRollingSummary
  } = useAppStore();
  const [showAdd, setShowAdd] = useState(false);
  const [title, setTitle] = useState('');
  const [keys, setKeys] = useState('');
  const [content, setContent] = useState('');
  const [visibility, setVisibility] = useState<'public' | 'gm_secret'>('public');
  const [targetSeatByClue, setTargetSeatByClue] = useState<Record<string, string>>({});
  const [summaryBusy, setSummaryBusy] = useState(false);
  const [lightboxHandout, setLightboxHandout] = useState<HandoutRecord | null>(null);

  if (!campaignState) return null;
  const { character, loreEntries, projectedState, campaign, seats } = campaignState;
  const isHostOrGm = !seatSession && viewMode === 'gm_debug';
  const playerSeats = seats.filter((s) => s.role === 'player');
  const aiNpcSeats = seats.filter((s) => s.role === 'ai_npc');

  const handleAddLore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    await addLore({
      title: title.trim(),
      keys: keys
        .split(/[,，\s]+/)
        .map((k) => k.trim())
        .filter(Boolean),
      content: content.trim(),
      visibility
    });
    setTitle('');
    setKeys('');
    setContent('');
    setShowAdd(false);
  };

  const secretLoreWithClues = loreEntries.filter((l) => l.visibility === 'gm_secret' && l.unlockClueId);
  const discoveredIds = new Set(projectedState.discoveredClues.map((c) => c.id));
  const handouts = projectedState.handouts ?? [];
  const showCluesSection =
    campaign.rulesetPackId !== 'freeform-tavern' ||
    projectedState.discoveredClues.length > 0 ||
    secretLoreWithClues.length > 0;

  return (
    <aside
      className={
        isDrawer
          ? 'flex w-76 max-w-[85vw] h-full shrink-0 border-r border-[var(--border)] bg-[var(--bg-panel)] flex-col min-h-0 shadow-2xl'
          : 'hidden md:flex w-68 xl:w-76 shrink-0 border-r border-[var(--border)] bg-[var(--bg-panel)] flex-col min-h-0'
      }
    >
      {/* Character Card Summary */}
      <div className="p-3.5 border-b border-[var(--border)] space-y-2">
        <div className="flex items-start gap-3">
          {character?.avatarDataUrl ? (
            <img
              src={character.avatarDataUrl}
              alt={character.name}
              className="w-11 h-11 rounded-lg object-cover border border-[var(--border)] shrink-0"
            />
          ) : (
            <div className="w-11 h-11 rounded-lg bg-[var(--accent-soft)] border border-[var(--border)] flex items-center justify-center text-[var(--accent)] font-bold text-base shrink-0">
              {character?.name?.slice(0, 1) ?? campaign.name.slice(0, 1)}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="text-sm font-semibold truncate">{character?.name ?? campaign.name}</div>
            <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
              {campaign.mode === 'human_gm' ? '真人 KP + AI 副手' : campaign.mode === 'ai_gm' ? 'AI-GM 跑团' : '自由酒馆'} · {campaign.rulesetPackId}
            </div>
          </div>
          {isDrawer && onCloseDrawer && (
            <button
              type="button"
              onClick={onCloseDrawer}
              className="p-1 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-muted)] cursor-pointer shrink-0"
              title="关闭侧栏"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
        {character?.description && (
          <p className="text-xs text-[var(--text-muted)] line-clamp-3 leading-relaxed">
            {character.description}
          </p>
        )}
      </div>

      {/* Scrollable Clues + AI NPCs + Summary + Handouts + WorldInfo */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
        {/* Rolling Long-Play Story Summary */}
        {(projectedState.rollingSummary || !seatSession) && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[var(--text-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <ScrollText className="w-3.5 h-3.5 text-[var(--accent)]" />
                长团剧情纪要
              </span>
              {!seatSession && (
                <button
                  type="button"
                  disabled={summaryBusy}
                  onClick={async () => {
                    setSummaryBusy(true);
                    try {
                      await refreshRollingSummary();
                    } finally {
                      setSummaryBusy(false);
                    }
                  }}
                  className="inline-flex items-center gap-1 text-[11px] text-[var(--accent)] hover:underline cursor-pointer disabled:opacity-40"
                >
                  <Sparkles className="w-3 h-3" />
                  {summaryBusy ? '总结中...' : 'AI 刷新纪要'}
                </button>
              )}
            </div>
            <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] p-2.5 text-[11px] leading-relaxed text-[var(--text-muted)] whitespace-pre-wrap">
              {projectedState.rollingSummary ?? '尚未生成长期记忆摘要（长团每隔若干回合可自动归纳，或由房主点击刷新）。'}
            </div>
          </div>
        )}

        {/* Shared Handouts Gallery */}
        {handouts.length > 0 && (
          <div className="space-y-2">
            <div className="text-xs font-semibold text-[var(--text-muted)] inline-flex items-center gap-1.5">
              <ImageIcon className="w-3.5 h-3.5 text-[var(--accent)]" />
              展示物与图片线索 ({handouts.length})
            </div>
            <div className="space-y-1.5">
              {handouts.map((h) => (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => setLightboxHandout(h)}
                  className="w-full text-left rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] p-2 text-xs flex items-start gap-2.5 cursor-pointer"
                >
                  {h.imageDataUrl && (
                    <img
                      src={h.imageDataUrl}
                      alt={h.title}
                      className="w-11 h-11 rounded object-cover border border-[var(--border)] shrink-0"
                    />
                  )}
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-semibold truncate text-[var(--text-main)]">{h.title}</span>
                      {h.visibleSeatId && (
                        <span className="px-1.5 py-0.5 rounded bg-[var(--info)]/15 text-[var(--info)] text-[10px] shrink-0">
                          私密
                        </span>
                      )}
                    </div>
                    {h.caption && <div className="text-[11px] text-[var(--text-muted)] line-clamp-2">{h.caption}</div>}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* AI Companion NPCs */}
        {!seatSession && aiNpcSeats.length > 0 && (
          <div className="space-y-2">
            <div className="text-xs font-semibold text-[var(--text-muted)] inline-flex items-center gap-1.5">
              <Bot className="w-3.5 h-3.5 text-[var(--accent)]" />
              AI 队友 / 配角 ({aiNpcSeats.length})
            </div>
            <div className="space-y-1.5">
              {aiNpcSeats.map((npc) => (
                <div key={npc.id} className="rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] p-2.5 text-xs flex items-center justify-between gap-2">
                  <span className="font-medium truncate">{npc.name}</span>
                  <button
                    type="button"
                    onClick={() => triggerAiNpc(npc.id)}
                    className="px-2 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--accent)]/40 text-[11px] font-medium cursor-pointer shrink-0"
                  >
                    让其发言
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Clues Section */}
        {showCluesSection && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5 text-[var(--accent)]" />
                可见线索 ({projectedState.discoveredClues.length})
              </span>
            </div>
            {projectedState.discoveredClues.length === 0 ? (
              <div className="rounded-lg border border-dashed border-[var(--border)] p-2.5 text-xs text-[var(--text-muted)]">
                暂无已获得线索。调查或检定成功后将解锁。
              </div>
            ) : (
              <div className="space-y-1.5">
                {projectedState.discoveredClues.map((c) => (
                  <div key={c.id} className="rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] p-2.5 text-xs">
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-semibold text-[var(--accent)]">{c.title}</span>
                      {c.visibleSeatId && (
                        <span className="px-1.5 py-0.5 rounded bg-[var(--info)]/15 text-[var(--info)] text-[10px]">私密</span>
                      )}
                    </div>
                    <div className="text-[var(--text-muted)] mt-0.5 leading-relaxed">{c.summary}</div>
                  </div>
                ))}
              </div>
            )}

            {/* GM Quick Reveal (Public or Seat-Scoped) */}
            {isHostOrGm && secretLoreWithClues.length > 0 && (
              <div className="pt-1 space-y-1.5">
                <div className="text-[11px] font-semibold text-[var(--warning)] flex items-center gap-1">
                  <Lock className="w-3 h-3" />
                  GM 秘密线索（支持定向私发）
                </div>
                {secretLoreWithClues.map((l) => {
                  const clueId = l.unlockClueId!;
                  const isRevealed = discoveredIds.has(clueId);
                  const targetSeat = targetSeatByClue[clueId] ?? '';
                  return (
                    <div
                      key={l.id}
                      className="rounded-lg border border-[var(--warning)]/40 bg-[var(--bg-elevated)] p-2.5 text-xs space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium truncate">{l.title}</span>
                        {isRevealed && <span className="text-[11px] text-[var(--success)] shrink-0">已披露</span>}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <select
                          value={targetSeat}
                          onChange={(e) => setTargetSeatByClue((p) => ({ ...p, [clueId]: e.target.value }))}
                          className="flex-1 rounded border border-[var(--border)] bg-[var(--bg-input)] px-1.5 py-1 text-[11px]"
                        >
                          <option value="">全员公开</option>
                          {playerSeats.map((ps) => (
                            <option key={ps.id} value={ps.id}>
                              仅发给: {ps.claimedBy ? `${ps.claimedBy}(${ps.name})` : ps.name}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() =>
                            sendTurn({
                              directCommand: {
                                actionType: 'REVEAL_CLUE',
                                payload: {
                                  clueId,
                                  title: l.title.replace(/^【GM秘密】/, ''),
                                  summary: `已揭开「${l.title.replace(/^【GM秘密】/, '')}」的关键信息。`,
                                  targetSeatId: targetSeat || null
                                },
                                seatRole: 'gm'
                              }
                            })
                          }
                          className="px-2 py-1 rounded bg-[var(--accent)] text-[var(--accent-fg)] text-[11px] font-medium cursor-pointer shrink-0"
                        >
                          披露
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* WorldInfo / Lorebook */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[var(--text-muted)] inline-flex items-center gap-1.5">
              <BookMarked className="w-3.5 h-3.5 text-[var(--accent)]" />
              世界书 ({loreEntries.length})
            </span>
            {!seatSession && (
              <button
                type="button"
                onClick={() => setShowAdd((v) => !v)}
                className="inline-flex items-center gap-1 text-xs text-[var(--accent)] hover:underline cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                添加
              </button>
            )}
          </div>

          {showAdd && (
            <form onSubmit={handleAddLore} className="rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] p-2.5 space-y-2 text-xs">
              <input
                type="text"
                placeholder="条目标题"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded border border-[var(--border)] bg-[var(--bg-input)] px-2 py-1"
              />
              <input
                type="text"
                placeholder="触发关键词（逗号分隔）"
                value={keys}
                onChange={(e) => setKeys(e.target.value)}
                className="w-full rounded border border-[var(--border)] bg-[var(--bg-input)] px-2 py-1"
              />
              <textarea
                rows={3}
                placeholder="世界观内容..."
                value={content}
                onChange={(e) => setContent(e.target.value)}
                className="w-full rounded border border-[var(--border)] bg-[var(--bg-input)] px-2 py-1 resize-none"
              />
              <div className="flex items-center justify-between gap-2">
                <select
                  value={visibility}
                  onChange={(e) => setVisibility(e.target.value as 'public' | 'gm_secret')}
                  className="rounded border border-[var(--border)] bg-[var(--bg-input)] px-2 py-1 text-xs"
                >
                  <option value="public">公开设定</option>
                  <option value="gm_secret">GM 秘密</option>
                </select>
                <button
                  type="submit"
                  className="px-2.5 py-1 rounded bg-[var(--accent)] text-[var(--accent-fg)] font-medium cursor-pointer"
                >
                  保存
                </button>
              </div>
            </form>
          )}

          <div className="space-y-1.5">
            {loreEntries.map((entry) => (
              <div
                key={entry.id}
                className={`rounded-lg border p-2.5 text-xs space-y-1 ${
                  entry.visibility === 'gm_secret'
                    ? 'border-[var(--warning)]/40 bg-[var(--bg-elevated)]'
                    : 'border-[var(--border)] bg-[var(--bg-elevated)]'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="font-medium truncate">{entry.title}</span>
                  <div className="flex items-center gap-1 shrink-0">
                    {entry.visibility === 'gm_secret' && (
                      <span className="px-1.5 py-0.5 rounded bg-[var(--warning)]/20 text-[var(--warning)] text-[10px]">
                        秘密
                      </span>
                    )}
                    {!seatSession && (
                      <>
                        <button
                          type="button"
                          onClick={() => toggleLore(entry.id, !entry.enabled)}
                          className="p-1 text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
                          title={entry.enabled ? '停用' : '启用'}
                        >
                          {entry.enabled ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteLore(entry.id)}
                          className="p-1 text-[var(--text-muted)] hover:text-[var(--danger)] cursor-pointer"
                          title="删除条目"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
                {entry.keys.length > 0 && (
                  <div className="text-[11px] text-[var(--text-muted)] truncate">
                    关键词：{entry.keys.join('、')}
                  </div>
                )}
                <p className="text-[11px] text-[var(--text-muted)] line-clamp-2 leading-relaxed">{entry.content}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
      {lightboxHandout && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setLightboxHandout(null)}
        >
          <div
            className="w-full max-w-2xl rounded-2xl border border-[var(--border)] bg-[var(--bg-panel)] p-4 space-y-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-sm">{lightboxHandout.title}</span>
              <button
                type="button"
                onClick={() => setLightboxHandout(null)}
                className="p-1 rounded hover:bg-[var(--bg-elevated)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {lightboxHandout.imageDataUrl && (
              <img
                src={lightboxHandout.imageDataUrl}
                alt={lightboxHandout.title}
                className="w-full max-h-[65vh] object-contain rounded-xl border border-[var(--border)] bg-black/40"
              />
            )}
            {lightboxHandout.caption && (
              <p className="text-xs text-[var(--text-muted)] leading-relaxed whitespace-pre-wrap">
                {lightboxHandout.caption}
              </p>
            )}
          </div>
        </div>
      )}
    </aside>
  );
}
