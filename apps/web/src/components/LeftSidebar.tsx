import { useState } from 'react';
import {
  BookMarked,
  Bot,
  ChevronDown,
  ChevronRight,
  Edit3,
  Eye,
  EyeOff,
  Image as ImageIcon,
  KeyRound,
  Lock,
  Plus,
  ScrollText,
  Sparkles,
  Trash2,
  X
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import type { HandoutRecord } from '../types/api';

export type LeftSidebarTab = 'lore' | 'clues' | 'memory';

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
    refreshRollingSummary,
    updateCharacterCard
  } = useAppStore();
  const [tab, setTab] = useState<LeftSidebarTab>('lore');
  const [expandedLore, setExpandedLore] = useState<Record<string, boolean>>({});
  const [showAdd, setShowAdd] = useState(false);
  const [title, setTitle] = useState('');
  const [keys, setKeys] = useState('');
  const [content, setContent] = useState('');
  const [visibility, setVisibility] = useState<'public' | 'gm_secret'>('public');
  const [targetSeatByClue, setTargetSeatByClue] = useState<Record<string, string>>({});
  const [summaryBusy, setSummaryBusy] = useState(false);
  const [lightboxHandout, setLightboxHandout] = useState<HandoutRecord | null>(null);
  const [showCardEditor, setShowCardEditor] = useState(false);
  const [cardBusy, setCardBusy] = useState(false);
  const [cardError, setCardError] = useState<string | null>(null);
  const [cardForm, setCardForm] = useState<{
    name: string;
    description: string;
    personality: string;
    scenario: string;
    narrativeGuidance: string;
    avatarDataUrl: string | null;
  }>({
    name: '',
    description: '',
    personality: '',
    scenario: '',
    narrativeGuidance: '',
    avatarDataUrl: null
  });

  if (!campaignState) return null;
  const { character, loreEntries, projectedState, campaign, seats } = campaignState;
  const isHostOrGm = !seatSession && viewMode === 'gm_debug';
  const playerSeats = seats.filter((s) => s.role === 'player');
  const aiNpcSeats = seats.filter((s) => s.role === 'ai_npc');
  const secretLoreWithClues = loreEntries.filter((l) => l.visibility === 'gm_secret' && l.unlockClueId);
  const discoveredIds = new Set(projectedState.discoveredClues.map((c) => c.id));
  const handouts = projectedState.handouts ?? [];
  const clueCount = projectedState.discoveredClues.length + handouts.length;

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

  const openCardEditor = () => {
    if (!character) return;
    setCardForm({
      name: character.name ?? '',
      description: character.description ?? '',
      personality: character.personality ?? '',
      scenario: character.scenario ?? '',
      narrativeGuidance: character.narrativeGuidance ?? '',
      avatarDataUrl: character.avatarDataUrl ?? null
    });
    setCardError(null);
    setShowCardEditor(true);
  };

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setCardError('请选择图片文件（PNG / JPG / WebP）');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setCardError('头像图片大小不能超过 2 MB');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCardError(null);
        setCardForm((prev) => ({ ...prev, avatarDataUrl: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveCard = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = cardForm.name.trim();
    if (!cleanName) {
      setCardError('角色名称不能为空');
      return;
    }
    const patch: {
      name?: string;
      description?: string;
      personality?: string;
      scenario?: string;
      narrativeGuidance?: string;
      avatarDataUrl?: string | null;
    } = {};
    if (cleanName !== (character?.name ?? '')) patch.name = cleanName;
    if (cardForm.description !== (character?.description ?? '')) patch.description = cardForm.description;
    if (cardForm.personality !== (character?.personality ?? '')) patch.personality = cardForm.personality;
    if (cardForm.scenario !== (character?.scenario ?? '')) patch.scenario = cardForm.scenario;
    if (cardForm.narrativeGuidance !== (character?.narrativeGuidance ?? '')) {
      patch.narrativeGuidance = cardForm.narrativeGuidance;
    }
    if (cardForm.avatarDataUrl !== (character?.avatarDataUrl ?? null)) {
      patch.avatarDataUrl = cardForm.avatarDataUrl;
    }
    if (Object.keys(patch).length === 0) {
      setShowCardEditor(false);
      return;
    }
    setCardBusy(true);
    setCardError(null);
    try {
      const ok = await updateCharacterCard(patch);
      if (ok) {
        setShowCardEditor(false);
      } else {
        setCardError(useAppStore.getState().errorBanner || '保存角色卡失败，请检查输入长度或网络连接');
      }
    } catch (err) {
      setCardError(err instanceof Error ? err.message : '保存角色卡失败');
    } finally {
      setCardBusy(false);
    }
  };

  return (
    <aside
      className={
        isDrawer
          ? 'flex w-76 max-w-[85vw] h-full shrink-0 border-r border-[var(--border)] bg-[var(--bg-panel)] flex-col min-h-0 shadow-2xl'
          : 'flex w-64 xl:w-68 shrink-0 border-r border-[var(--border)] bg-[var(--bg-panel)] flex-col min-h-0'
      }
    >
      {/* Compact Character Card Header */}
      <div className="p-3 border-b border-[var(--border)] space-y-1.5 shrink-0">
        <div className="flex items-start gap-2.5">
          {character?.avatarDataUrl ? (
            <img
              src={character.avatarDataUrl}
              alt={character.name}
              className="w-10 h-10 rounded-lg object-cover border border-[var(--border)] shrink-0"
            />
          ) : (
            <div className="w-10 h-10 rounded-lg bg-[var(--accent-soft)] border border-[var(--border)] flex items-center justify-center text-[var(--accent)] font-bold text-sm shrink-0">
              {character?.name?.slice(0, 1) ?? campaign.name.slice(0, 1)}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="text-xs sm:text-sm font-semibold truncate">{character?.name ?? campaign.name}</div>
            <div className="text-[10px] text-[var(--text-muted)] truncate mt-0.5">
              {campaign.mode === 'human_gm' ? '真人 KP + 副手' : campaign.mode === 'ai_gm' ? 'AI-GM 跑团' : '自由酒馆'} · {campaign.rulesetPackId}
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {!seatSession && character && (
              <button
                type="button"
                onClick={openCardEditor}
                className="p-1 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--accent)] cursor-pointer"
                title="编辑角色卡设定与头像"
              >
                <Edit3 className="w-3.5 h-3.5" />
              </button>
            )}
            {isDrawer && onCloseDrawer && (
              <button
                type="button"
                onClick={onCloseDrawer}
                className="p-1 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-muted)] cursor-pointer"
                title="关闭侧栏"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
        {character?.description && (
          <p className="text-[11px] text-[var(--text-muted)] line-clamp-2 leading-relaxed">{character.description}</p>
        )}
      </div>

      {/* Reference Tabs */}
      <div className="px-2.5 py-2 border-b border-[var(--border)] bg-[var(--bg-elevated)]/40 grid grid-cols-3 gap-1 shrink-0 text-[11px]">
        <button
          type="button"
          onClick={() => setTab('lore')}
          className={`py-1 px-1.5 rounded-md font-medium truncate cursor-pointer ${
            tab === 'lore'
              ? 'bg-[var(--accent)] text-[var(--accent-fg)] font-semibold'
              : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
          }`}
        >
          世界书 ({loreEntries.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('clues')}
          className={`py-1 px-1.5 rounded-md font-medium truncate cursor-pointer ${
            tab === 'clues'
              ? 'bg-[var(--accent)] text-[var(--accent-fg)] font-semibold'
              : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
          }`}
        >
          线索 ({clueCount})
        </button>
        <button
          type="button"
          onClick={() => setTab('memory')}
          className={`py-1 px-1.5 rounded-md font-medium truncate cursor-pointer ${
            tab === 'memory'
              ? 'bg-[var(--accent)] text-[var(--accent-fg)] font-semibold'
              : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
          }`}
        >
          纪要{aiNpcSeats.length > 0 ? `·队友` : ''}
        </button>
      </div>

      {/* Tab Content */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {tab === 'lore' && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[var(--text-muted)] inline-flex items-center gap-1.5">
                <BookMarked className="w-3.5 h-3.5 text-[var(--accent)]" />
                设定与世界书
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

            {loreEntries.length === 0 ? (
              <div className="rounded-lg border border-dashed border-[var(--border)] p-3 text-xs text-[var(--text-muted)]">
                当前战役暂无公开世界书条目。
              </div>
            ) : (
              <div className="space-y-1.5">
                {loreEntries.map((entry) => {
                  const isOpen = Boolean(expandedLore[entry.id]);
                  return (
                    <div
                      key={entry.id}
                      className={`rounded-lg border p-2 text-xs space-y-1 ${
                        entry.visibility === 'gm_secret'
                          ? 'border-[var(--warning)]/40 bg-[var(--bg-elevated)]'
                          : 'border-[var(--border)] bg-[var(--bg-elevated)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <button
                          type="button"
                          onClick={() => setExpandedLore((p) => ({ ...p, [entry.id]: !p[entry.id] }))}
                          className="min-w-0 flex-1 text-left flex items-center gap-1 font-medium cursor-pointer"
                        >
                          {isOpen ? (
                            <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                          ) : (
                            <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                          )}
                          <span className="truncate">{entry.title}</span>
                        </button>
                        <div className="flex items-center gap-0.5 shrink-0">
                          {entry.visibility === 'gm_secret' && (
                            <span className="px-1 py-0.5 rounded bg-[var(--warning)]/20 text-[var(--warning)] text-[10px]">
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
                        <div className="text-[10px] text-[var(--text-muted)] truncate pl-4">
                          词：{entry.keys.join('、')}
                        </div>
                      )}
                      {isOpen && (
                        <p className="text-[11px] text-[var(--text-main)] leading-relaxed whitespace-pre-wrap pt-1 pl-4 border-t border-[var(--border)]/60">
                          {entry.content}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {tab === 'clues' && (
          <div className="space-y-4">
            {/* Discovered Clues */}
            <div className="space-y-2">
              <div className="text-xs font-semibold text-[var(--text-muted)] inline-flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5 text-[var(--accent)]" />
                可见线索 ({projectedState.discoveredClues.length})
              </div>
              {projectedState.discoveredClues.length === 0 ? (
                <div className="rounded-lg border border-dashed border-[var(--border)] p-2.5 text-xs text-[var(--text-muted)]">
                  暂无已解锁线索。调查、掷骰成功或 KP 披露后将出现在此。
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
            </div>

            {/* Handouts Gallery */}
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

            {/* GM Quick Reveal */}
            {isHostOrGm && secretLoreWithClues.length > 0 && (
              <div className="pt-2 border-t border-[var(--border)] space-y-1.5">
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

        {tab === 'memory' && (
          <div className="space-y-4">
            {/* Rolling Story Summary */}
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

            {/* AI Companion NPCs */}
            {!seatSession && aiNpcSeats.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-semibold text-[var(--text-muted)] inline-flex items-center gap-1.5">
                  <Bot className="w-3.5 h-3.5 text-[var(--accent)]" />
                  AI 队友 / 配角 ({aiNpcSeats.length})
                </div>
                <div className="space-y-1.5">
                  {aiNpcSeats.map((npc) => (
                    <div
                      key={npc.id}
                      className="rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] p-2.5 text-xs flex items-center justify-between gap-2"
                    >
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
          </div>
        )}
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

      {showCardEditor && character && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !cardBusy && setShowCardEditor(false)}
        >
          <form
            onSubmit={handleSaveCard}
            className="w-full max-w-xl max-h-[88vh] overflow-y-auto rounded-2xl border border-[var(--border)] bg-[var(--bg-panel)] p-5 space-y-3.5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border)]">
              <div>
                <h3 className="text-sm font-semibold">编辑角色卡设定</h3>
                <p className="text-[11px] text-[var(--text-muted)]">
                  {'支持头像替换，及 {{char}} / {{user}} 角色扮演宏文本'}
                </p>
              </div>
              <button
                type="button"
                disabled={cardBusy}
                onClick={() => setShowCardEditor(false)}
                className="p-1 rounded hover:bg-[var(--bg-elevated)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-3">
              {cardForm.avatarDataUrl ? (
                <img
                  src={cardForm.avatarDataUrl}
                  alt={cardForm.name}
                  className="w-14 h-14 rounded-xl object-cover border border-[var(--border)] shrink-0"
                />
              ) : (
                <div className="w-14 h-14 rounded-xl bg-[var(--accent-soft)] border border-[var(--border)] flex items-center justify-center text-[var(--accent)] font-bold text-lg shrink-0">
                  {cardForm.name.slice(0, 1) || '?'}
                </div>
              )}
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <label className="cursor-pointer rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] px-2.5 py-1.5 hover:border-[var(--accent)]">
                  上传新头像 (≤ 2MB)
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarUpload}
                    className="hidden"
                  />
                </label>
                {cardForm.avatarDataUrl && (
                  <button
                    type="button"
                    onClick={() => setCardForm((prev) => ({ ...prev, avatarDataUrl: null }))}
                    className="rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-[var(--text-muted)] hover:text-[var(--danger)] cursor-pointer"
                  >
                    移除头像
                  </button>
                )}
              </div>
            </div>

            <label className="block space-y-1">
              <span className="text-xs text-[var(--text-muted)]">角色名 ({'{{char}}'})</span>
              <input
                value={cardForm.name}
                onChange={(e) => setCardForm((prev) => ({ ...prev, name: e.target.value }))}
                className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-3 py-1.5 text-sm outline-none focus:border-[var(--accent)]"
                required
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs text-[var(--text-muted)]">角色外貌 / 背景介绍 (Description)</span>
              <textarea
                rows={3}
                value={cardForm.description}
                onChange={(e) => setCardForm((prev) => ({ ...prev, description: e.target.value }))}
                className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-3 py-2 text-xs leading-relaxed outline-none focus:border-[var(--accent)]"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs text-[var(--text-muted)]">性格特征 (Personality)</span>
              <textarea
                rows={2}
                value={cardForm.personality}
                onChange={(e) => setCardForm((prev) => ({ ...prev, personality: e.target.value }))}
                className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-3 py-2 text-xs leading-relaxed outline-none focus:border-[var(--accent)]"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs text-[var(--text-muted)]">所处情景 (Scenario)</span>
              <textarea
                rows={2}
                value={cardForm.scenario}
                onChange={(e) => setCardForm((prev) => ({ ...prev, scenario: e.target.value }))}
                className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-3 py-2 text-xs leading-relaxed outline-none focus:border-[var(--accent)]"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs text-[var(--text-muted)]">叙事文风 / 扮演指导 (System Prompt)</span>
              <textarea
                rows={3}
                value={cardForm.narrativeGuidance}
                onChange={(e) => setCardForm((prev) => ({ ...prev, narrativeGuidance: e.target.value }))}
                className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-3 py-2 text-xs leading-relaxed outline-none focus:border-[var(--accent)]"
              />
            </label>

            {cardError && (
              <div className="rounded-lg border border-[var(--danger)]/50 bg-[var(--danger)]/10 px-3 py-2 text-xs text-[var(--danger)]">
                {cardError}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border)]">
              <button
                type="button"
                disabled={cardBusy}
                onClick={() => setShowCardEditor(false)}
                className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs hover:bg-[var(--bg-elevated)] cursor-pointer"
              >
                取消
              </button>
              <button
                type="submit"
                disabled={cardBusy}
                className="rounded-lg bg-[var(--accent)] text-[var(--bg-main)] font-semibold px-4 py-1.5 text-xs hover:opacity-90 disabled:opacity-50 cursor-pointer"
              >
                {cardBusy ? '保存中...' : '保存修改'}
              </button>
            </div>
          </form>
        </div>
      )}
    </aside>
  );
}
