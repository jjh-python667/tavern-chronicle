import { Plate } from './Plate';
import { toast } from '../components/Feedback';
import { safeLocalGet, safeLocalSet } from '../utils/safeStorage';
import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import {
  BookMarked,
  Bot,
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  Image as ImageIcon,
  KeyRound,
  Lock,
  Minus,
  Plus,
  Radar,
  ScrollText,
  Send,
  Sparkles,
  StickyNote,
  Trash2,
  Timer,
  Users,
  X
} from 'lucide-react';
import {
  PLAY_STYLE_LIST,
  getPlayStyleMeta,
  inferKnownModuleId,
  resolveScenarioTaxonomy,
  type RadarAxisKey
} from '@tavern/core/browser';
import { ClockDial } from './ClockDial';
import { AvatarBadge } from './AvatarBadge';
import { ScenarioDossierModal } from './ScenarioDossierModal';
import { ScenarioRadarChart, categoryAccentCssVar, categoryBadgeStyle } from './ScenarioRadarChart';
import { useAppStore } from '../store/useAppStore';
import type { CampaignPlayStyle, HandoutRecord } from '../types/api';

const MetaNarrativeDrawerSection = lazy(() => import('./MetaNarrativeDrawerSection'));
const SoloCompanionDock = lazy(() => import('./SoloCompanionDock'));
const CoopSynergyPanel = lazy(() => import('./CoopSynergyPanel'));

export type LeftSidebarTab = 'clues' | 'lore' | 'plot' | 'memory';

const ATTITUDE_LABELS = { hostile: '敌对', wary: '警惕', neutral: '中立', friendly: '友善', trusted: '信任' };
const TRACK_BUTTON = 'grid size-7 place-items-center rounded-md border border-[var(--border)] bg-[var(--bg-panel)] text-[var(--text-muted)] hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:opacity-40';

export function LeftSidebar({
  isDrawer = false,
  onCloseDrawer
}: {
  isDrawer?: boolean;
  onCloseDrawer?: () => void;
} = {}) {
  const {
    campaignState,
    selectedInvId,
    clueBoardRequested, auditRequested,
    viewMode,
    seatSession,
    onlineMembers,
    pendingAssists,
    toggleLore,
    addLore,
    deleteLore,
    sendTurn,
    isStreaming,
    triggerAiNpc,
    offerAssist,
    refreshRollingSummary,
    setCampaignPlayStyle
  } = useAppStore();
  const [tab, setTab] = useState<LeftSidebarTab>('clues');
  const [expandedLore, setExpandedLore] = useState<Record<string, boolean>>({});
  const [clueNotes, setClueNotes] = useState<Record<string, string>>({});
  const [editingNoteClueId, setEditingNoteClueId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [title, setTitle] = useState('');
  const [keys, setKeys] = useState('');
  const [content, setContent] = useState('');
  const [visibility, setVisibility] = useState<'public' | 'gm_secret'>('public');
  const [targetSeatByClue, setTargetSeatByClue] = useState<Record<string, string>>({});
  const [summaryBusy, setSummaryBusy] = useState(false);
  const [lightboxHandout, setLightboxHandout] = useState<HandoutRecord | null>(null);
  const [boardOpen, setBoardOpen] = useState(false);
  useEffect(() => {
    if (!clueBoardRequested) return;
    setTab('clues');
    setBoardOpen(true);
    useAppStore.setState({ clueBoardRequested: false });
  }, [clueBoardRequested]);
  useEffect(() => {
    if (auditRequested) setTab('clues');
  }, [auditRequested]);
  const [pickedClues, setPickedClues] = useState<string[]>([]);
  const [deductionGuess, setDeductionGuess] = useState('');
  const [openNpcId, setOpenNpcId] = useState<string | null>(null);
  const [radarCardOpen, setRadarCardOpen] = useState(false);
  const [radarActiveAxis, setRadarActiveAxis] = useState<RadarAxisKey>('deduction');
  const [dossierOpen, setDossierOpen] = useState(false);

  const activeScenarioTaxonomy = useMemo(() => {
    if (!campaignState) return null;
    const matchedId = inferKnownModuleId(campaignState.campaign.name) ?? campaignState.campaign.id;
    const tierSource =
      campaignState.campaign.deductionDifficulty === 'abyss_hardcore'
        ? 'hardcore'
        : campaignState.campaign.deductionDifficulty === 'story_immersion'
          ? 'story'
          : (campaignState.campaign.playStyle ?? 'classic');
    return resolveScenarioTaxonomy(
      {
        id: matchedId,
        title: campaignState.campaign.name,
        rulesetPackId: campaignState.campaign.rulesetPackId,
        cluesCount: campaignState.projectedState.discoveredClues.length,
        locationsCount: Math.max(3, campaignState.loreEntries.length),
        clocksCount: campaignState.projectedState.clocks?.length ?? 2
      },
      tierSource
    );
  }, [campaignState]);

  useEffect(() => {
    if (!lightboxHandout) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopImmediatePropagation();
      setLightboxHandout(null);
    };
    window.addEventListener('keydown', closeOnEscape, true);
    return () => window.removeEventListener('keydown', closeOnEscape, true);
  }, [lightboxHandout]);

  useEffect(() => {
    if (!boardOpen) return;
    const closeBoardOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopImmediatePropagation();
      setBoardOpen(false);
    };
    window.addEventListener('keydown', closeBoardOnEscape, true);
    return () => window.removeEventListener('keydown', closeBoardOnEscape, true);
  }, [boardOpen]);

  const activeCampId = campaignState?.campaign.id ?? '';
  useEffect(() => {
    if (!activeCampId) return;
    try {
      const raw = safeLocalGet(`trpg_clue_notes_${activeCampId}`);
      setClueNotes(raw ? (JSON.parse(raw) as Record<string, string>) : {});
    } catch {
      setClueNotes({});
    }
  }, [activeCampId]);

  const saveClueNote = (clueId: string, text: string) => {
    const next = { ...clueNotes };
    if (text.trim()) next[clueId] = text.trim();
    else delete next[clueId];
    setClueNotes(next);
    if (activeCampId) {
      if (safeLocalSet(`trpg_clue_notes_${activeCampId}`, JSON.stringify(next))) {
        toast('线索备注已保存');
      } else {
        toast('存储空间不足，备注仅本次可见', 'warning');
      }
    }
    setEditingNoteClueId(null);
  };

  if (!campaignState) return null;
  const { character, loreEntries, projectedState, campaign, seats } = campaignState;
  const isHostOrGm = !seatSession && viewMode === 'gm_debug';
  const playerSeats = seats.filter((s) => s.role === 'player');
  const aiNpcSeats = seats.filter((s) => s.role === 'ai_npc');
  const secretLoreWithClues = loreEntries.filter((l) => l.visibility === 'gm_secret' && l.unlockClueId);
  const discoveredIds = new Set(projectedState.discoveredClues.map((c) => c.id));
  const handouts = projectedState.handouts ?? [];
  const clueCount = projectedState.discoveredClues.length + handouts.length;
  const clocks = projectedState.clocks ?? [];
  const npcTracks = projectedState.npcTracks ?? [];
  const hasPlot = clocks.length > 0 || npcTracks.length > 0;
  const activeTab = tab;
  const referenceTabs: { value: LeftSidebarTab; label: string }[] = [
    { value: 'clues', label: `线索 ${clueCount}` },
    { value: 'lore', label: `设定 ${loreEntries.length}` },
    { value: 'plot', label: '剧情' },
    { value: 'memory', label: '纪要' }
  ];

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

  return (
    <aside
      className={
        isDrawer
          ? 'flex w-76 max-w-[85vw] h-full shrink-0 border-r border-[var(--border)] bg-[var(--bg-panel)] flex-col min-h-0 shadow-2xl'
          : 'flex w-60 xl:w-64 shrink-0 border-r border-[var(--border)] bg-[var(--bg-panel)] flex-col min-h-0'
      }
    >
      {/* Compact Campaign & Ruleset Header */}
      <div className="p-3 border-b border-[var(--border)] space-y-1.5 shrink-0">
        <div className="flex items-start gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-[var(--accent-soft)] border border-[var(--border)] flex items-center justify-center text-[var(--accent)] font-bold text-xs shrink-0">
            {campaign.rulesetPackId === 'dnd5e-subset' ? 'D&D' : 'CoC'}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs sm:text-sm font-semibold truncate">{campaign.name}</div>
            <div className="text-[10px] text-[var(--text-muted)] truncate mt-0.5">
              {campaign.mode === 'human_gm' ? '真人 KP + AI 副手' : 'AI-GM 主持'} ·{' '}
              {campaign.rulesetPackId === 'dnd5e-subset' ? 'D&D 5e' : 'CoC 7e'}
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
        {(() => {
          const styleMeta = getPlayStyleMeta(campaign.playStyle);
          return (
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="text-[var(--text-muted)] shrink-0">游玩模式</span>
              {!seatSession ? (
                <select
                  aria-label="切换游玩模式"
                  value={campaign.playStyle ?? 'classic'}
                  onChange={(e) => void setCampaignPlayStyle(e.target.value as CampaignPlayStyle)}
                  title={`${styleMeta.tagline} — ${styleMeta.howItWorks}`}
                  className="min-w-0 flex-1 rounded-md border border-[var(--border)] bg-[var(--bg-elevated)] px-2 py-0.5 text-[11px] font-medium text-[var(--accent)]"
                >
                  {PLAY_STYLE_LIST.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.badge} {m.name}
                    </option>
                  ))}
                </select>
              ) : (
                <span
                  className="px-2 py-0.5 rounded-full border border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--accent)] font-medium text-[10px]"
                  title={styleMeta.howItWorks}
                >
                  {styleMeta.badge} {styleMeta.name}
                </span>
              )}
            </div>
          );
        })()}
        {(character?.scenario || character?.description) && (
          <p className="text-[11px] text-[var(--text-muted)] line-clamp-2 leading-relaxed">
            {character.scenario || character.description}
          </p>
        )}
      </div>

      <nav aria-label="战役资料" className={`grid shrink-0 gap-1 border-b border-[var(--border)] px-2.5 py-2 text-xs grid-cols-4`}>
        {referenceTabs.map(({ value, label }) => <button key={value} type="button" onClick={() => setTab(value)}
          aria-pressed={activeTab === value}
          className="rounded-md px-1 py-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] aria-pressed:bg-[var(--accent-soft)] aria-pressed:font-semibold aria-pressed:text-[var(--accent)]">
          {label}
        </button>)}
      </nav>

      {/* Tab Content */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {activeTab === 'lore' && (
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
                档案页还空着。与 NPC 交谈，或请主持人公开设定。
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
                                onClick={() => {
                                  if (window.confirm(`确认永久删除世界书条目「${entry.title}」吗？删除后无法恢复。`)) {
                                    deleteLore(entry.id);
                                  }
                                }}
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
                        <p className="clue-expand-in text-[11px] text-[var(--text-main)] leading-relaxed whitespace-pre-wrap pt-1 pl-4 border-t border-[var(--border)]/60">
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

        {activeTab === 'clues' && (
          <div className="space-y-4">
            {/* Discovered Clues */}
            <div className="space-y-2">
              <div className="text-xs font-semibold text-[var(--text-muted)] inline-flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5 text-[var(--accent)]" />
                可见线索 ({projectedState.discoveredClues.length})
              </div>
              {(() => {
                const totalDeductions = (projectedState.deductions ?? []).length;
                const solvedCount = (projectedState.solvedDeductionIds ?? []).length;
                const canTryBoard = projectedState.discoveredClues.filter(c => !c.visibleSeatId).length >= 2 && (totalDeductions === 0 || solvedCount < totalDeductions);
                return (
                  <button
                    type="button"
                    onClick={() => setBoardOpen(true)}
                    className="flex min-h-11 w-full items-center justify-between gap-2 rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] px-3 text-left text-xs text-[var(--text-main)] cursor-pointer transition-colors"
                  >
                    <span className="font-semibold inline-flex items-center gap-1.5">
                      线索推理板
                      {canTryBoard && (
                        <span
                          className="w-2 h-2 rounded-full bg-[var(--accent)] animate-pulse"
                          title="已收集足够线索，可尝试拼合推理！"
                        />
                      )}
                    </span>
                    <span className="text-[var(--text-muted)]">
                      {totalDeductions > 0
                        ? `已破译 ${solvedCount}/${totalDeductions} 条谜团`
                        : `${projectedState.discoveredClues.length} 条线索 / ${solvedCount} 条已破译`}
                    </span>
                  </button>
                );
              })()}
              {projectedState.discoveredClues.length === 0 ? (
                <div className="rounded-lg border border-dashed border-[var(--border)] p-2.5 text-xs text-[var(--text-muted)]">
                  第一条线索还藏在现场。点一张建议行动卡，或试试 /rc 侦查。
                </div>
              ) : (
                <div className="space-y-2">
                  {projectedState.discoveredClues.map((c) => {
                    const note = clueNotes[c.id];
                    const editing = editingNoteClueId === c.id;
                    return (
                      <div key={c.id} className="clue-expand-in rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] p-2.5 text-xs space-y-1.5">
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-semibold text-[var(--accent)]">{c.title}</span>
                          {c.visibleSeatId && (
                            <span className="px-1.5 py-0.5 rounded bg-[var(--info)]/15 text-[var(--info)] text-[10px]">私密</span>
                          )}
                        </div>
                        <div className="text-[var(--text-muted)] leading-relaxed">{c.summary}</div>
                        <Plate clueId={c.id}/>
                        {note && !editing && (
                          <div className="rounded border border-[var(--border)] bg-[var(--bg-elevated)] px-2 py-1 text-[11px] text-[var(--text-main)] leading-relaxed">
                            <span className="font-semibold">推理便签：</span>
                            {note}
                          </div>
                        )}
                        {editing ? (
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              saveClueNote(c.id, noteDraft);
                            }}
                            className="space-y-1"
                          >
                            <input
                              type="text"
                              value={noteDraft}
                              onChange={(e) => setNoteDraft(e.target.value)}
                              placeholder="写下你的推理猜想（留空清除）"
                              autoFocus
                              className="w-full rounded border border-[var(--border)] bg-[var(--bg-input)] px-2 py-1 text-[11px]"
                            />
                            <div className="flex justify-end gap-1 text-[10px]">
                              <button
                                type="button"
                                onClick={() => setEditingNoteClueId(null)}
                                className="px-2 py-0.5 rounded border border-[var(--border)] cursor-pointer"
                              >
                                取消
                              </button>
                              <button
                                type="submit"
                                className="px-2 py-0.5 rounded bg-[var(--accent)] text-[var(--accent-fg)] font-semibold cursor-pointer"
                              >
                                保存便签
                              </button>
                            </div>
                          </form>
                        ) : (
                          <div className="flex flex-wrap items-center justify-between gap-1 pt-1 border-t border-[var(--border)]/50 text-[10px]">
                            <button
                              type="button"
                              onClick={() => {
                                setNoteDraft(note ?? '');
                                setEditingNoteClueId(c.id);
                              }}
                              className="inline-flex items-center gap-1 text-[var(--text-muted)] hover:text-[var(--accent)] cursor-pointer"
                            >
                              <StickyNote className="w-3 h-3" />
                              {note ? '改便签' : '贴便签'}
                            </button>
                            <button
                              type="button"
                              disabled={isStreaming}
                              onClick={() =>
                                void sendTurn({
                                  input: `我重新审视线索「${c.title}」，尝试顺着它追查下一步真相。`
                                })
                              }
                              className="inline-flex items-center gap-1 text-[var(--accent)] hover:underline cursor-pointer disabled:opacity-40"
                            >
                              <Send className="w-3 h-3" />
                              围绕此线索行动
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {projectedState.meta && (
              <Suspense fallback={null}>
                <MetaNarrativeDrawerSection />
              </Suspense>
            )}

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
                          className="min-w-0 flex-1 rounded border border-[var(--border)] bg-[var(--bg-input)] px-1.5 py-1 text-[11px]"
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

        {activeTab === 'plot' && <div className="space-y-5">
          {activeScenarioTaxonomy && (
            <section className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)]/85 p-2.5 text-xs space-y-2">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setRadarCardOpen((prev) => !prev)}
                  aria-expanded={radarCardOpen}
                  className="flex min-w-0 flex-1 items-center gap-1.5 text-left cursor-pointer"
                >
                  {radarCardOpen ? (
                    <ChevronDown className="size-3.5 shrink-0 text-[var(--text-muted)]" />
                  ) : (
                    <ChevronRight className="size-3.5 shrink-0 text-[var(--text-muted)]" />
                  )}
                  <span
                    className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold truncate"
                    style={categoryBadgeStyle(activeScenarioTaxonomy.category.id)}
                  >
                    {activeScenarioTaxonomy.category.badge} {activeScenarioTaxonomy.category.shortLabel}
                  </span>
                  <span className="font-mono text-[10.5px] text-[var(--warning)] shrink-0">
                    {'★'.repeat(activeScenarioTaxonomy.effectiveStarRating)}
                    {'☆'.repeat(5 - activeScenarioTaxonomy.effectiveStarRating)}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setDossierOpen(true)}
                  className="inline-flex items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--bg-panel)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent)] hover:border-[var(--accent)] cursor-pointer shrink-0"
                  title="打开完整剧本六维难度雷达与对比档案"
                >
                  <Radar className="size-3" />
                  <span>雷达</span>
                </button>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-1 text-[10.5px] text-[var(--text-muted)] px-0.5">
                <span className="truncate">{activeScenarioTaxonomy.archetypeLabel}</span>
                <span className="font-mono text-[var(--text-main)]">
                  挑战 {activeScenarioTaxonomy.compositeChallenge.toFixed(1)}/5
                </span>
              </div>
              {radarCardOpen && (
                <div className="space-y-2 border-t border-[var(--border)]/60 pt-2">
                  <div className="flex justify-center">
                    <ScenarioRadarChart
                      scores={activeScenarioTaxonomy.adjustedRadar}
                      baselineScores={
                        activeScenarioTaxonomy.activeTier !== 'classic'
                          ? activeScenarioTaxonomy.baseRadar
                          : undefined
                      }
                      accentColor={categoryAccentCssVar(activeScenarioTaxonomy.category.id)}
                      variant="compact"
                      activeAxis={radarActiveAxis}
                      onSelectAxis={setRadarActiveAxis}
                      title={`${activeScenarioTaxonomy.title}六维难度雷达`}
                    />
                  </div>
                  <p className="rounded-lg border border-[var(--border)]/70 bg-[var(--bg-panel)] px-2 py-1.5 text-[10.5px] leading-relaxed text-[var(--text-muted)]">
                    <strong className="text-[var(--text-main)]">
                      {activeScenarioTaxonomy.adjustedRadar[radarActiveAxis].toFixed(1)}/5：
                    </strong>
                    {activeScenarioTaxonomy.axisNotes[radarActiveAxis]}
                  </p>
                </div>
              )}
            </section>
          )}
          {!hasPlot && <p className="text-xs text-[var(--text-muted)]">剧情尚未展开。和场景里的人聊聊，留意新的关系和倒计时。</p>}
          {clocks.length > 0 && <section className="space-y-2">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)]">
              <Timer className="size-3.5 text-[var(--accent)]" />剧情进度时钟
            </h3>
            {clocks.map((clock) => {
              const isPrivate = clock.visibility === 'gm_only';
              const changeClock = (delta: number) => void sendTurn({ directCommand: {
                actionType: 'ADVANCE_CLOCK', payload: { clockId: clock.id, delta }, seatRole: 'gm'
              } });
              return <div key={clock.id} className={`space-y-2 rounded-lg border bg-[var(--bg-elevated)] p-2.5 text-xs ${
                isPrivate ? 'border-[var(--warning)]/35' : 'border-[var(--border)]'
              }`}>
                <div className="flex items-center gap-2">
                  <ClockDial current={clock.current} max={clock.max} size={30} tone={isPrivate ? 'warning' : 'accent'} title={clock.title} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="min-w-0 flex-1 font-medium">{clock.title}</span>
                      {isPrivate && <span className="inline-flex shrink-0 items-center gap-1 rounded border border-[var(--warning)]/35 px-1 text-[10px] text-[var(--warning)]">
                        <Lock className="size-2.5" />仅 KP
                      </span>}
                      <span className="shrink-0 font-mono text-[var(--text-muted)] tabular-nums">{clock.current}/{clock.max}</span>
                    </div>
                  </div>
                </div>
                <div role="progressbar" aria-label={clock.title} aria-valuemin={0} aria-valuenow={clock.current} aria-valuemax={clock.max}
                  className="grid gap-0.5" style={{ gridTemplateColumns: `repeat(${clock.max}, minmax(0, 1fr))` }}>
                  {Array.from({ length: clock.max }, (_, index) => <span key={index} aria-hidden="true"
                    className={`h-1.5 rounded-sm ${index < clock.current
                      ? isPrivate ? 'bg-[var(--warning)]' : 'bg-[var(--accent)]'
                      : 'bg-[var(--border-strong)]/55'}`} />)}
                </div>
                {clock.current >= clock.max && isHostOrGm && clock.onCompleteNote &&
                  <p className="whitespace-pre-wrap text-[11px] leading-relaxed text-[var(--warning)]">{clock.onCompleteNote}</p>}
                {isHostOrGm && <div className="flex justify-end gap-1">
                  <button type="button" className={TRACK_BUTTON} disabled={isStreaming || clock.current <= 0}
                    aria-label={`减少「${clock.title}」进度`} onClick={() => changeClock(-1)}><Minus className="size-3.5" /></button>
                  <button type="button" className={TRACK_BUTTON} disabled={isStreaming || clock.current >= clock.max}
                    aria-label={`推进「${clock.title}」进度`} onClick={() => changeClock(1)}><Plus className="size-3.5" /></button>
                </div>}
              </div>;
            })}
          </section>}

          {npcTracks.length > 0 && <section className="space-y-2">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)]">
              <Users className="size-3.5 text-[var(--accent)]" />关键 NPC 态度
            </h3>
            {npcTracks.map((npc) => <div key={npc.id} className="space-y-2 rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] p-2.5 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <AvatarBadge name={npc.name} size="xs" />
                <button type="button" className="min-h-9 min-w-0 flex-1 text-left font-medium" onClick={() => setOpenNpcId((current) => current === npc.id ? null : npc.id)}>{npc.name}</button>
                {isHostOrGm ? (
                  <select aria-label={`${npc.name}的态度`} value={npc.attitude} disabled={isStreaming} onChange={(e) => void sendTurn({ directCommand: {
                    actionType: 'UPDATE_NPC_ATTITUDE', payload: { npcId: npc.id, attitude: e.target.value }, seatRole: 'gm'
                  } })} className="rounded-md border border-[var(--border)] bg-[var(--bg-panel)] px-1.5 py-1 text-[11px] disabled:opacity-40">
                    {Object.entries(ATTITUDE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                ) : <span className="rounded border border-[var(--border)] px-1.5 py-0.5 text-[11px] text-[var(--text-muted)]">{ATTITUDE_LABELS[npc.attitude]}</span>}
              </div>
              {npc.publicSummary && <p className="whitespace-pre-wrap text-[11px] leading-relaxed text-[var(--text-muted)]">{npc.publicSummary}</p>}
              {openNpcId === npc.id && (
                <div className="space-y-1 rounded border border-[var(--border)] bg-[var(--bg-panel)] p-2">
                  {npc.personality && <p>性格：{npc.personality}</p>}
                  {npc.favoredSkills && npc.favoredSkills.length > 0 && <p className="text-[var(--text-muted)]">更容易听进去：{npc.favoredSkills.join('、')}（交涉自带优势）</p>}
                  {(npc.memories ?? []).length > 0 && <p className="text-[var(--text-muted)]">记得：{npc.memories?.join('；')}</p>}
                  {npc.secretHint && (
                    <div className="rounded-md border border-[var(--accent)]/45 bg-[var(--accent-soft)]/50 px-2 py-1.5 text-[11px] text-[var(--text-main)]">
                      <span className="font-semibold text-[var(--accent)]">🔓 已撬开的隐秘情报：</span>
                      {npc.secretHint}
                    </div>
                  )}
                  <button
                    type="button"
                    disabled={isStreaming}
                    onClick={() => {
                      const actors = Object.values(projectedState.investigators).filter((row) => !row.isEnemy);
                      const mine = actors.find((row) => row.id === seatSession?.seat.actorId) ?? actors[0];
                      const known = Object.keys(mine?.skills ?? {});
                      const skill = (npc.favoredSkills ?? []).find((name) => known.includes(name)) ?? known[0] ?? '说服';
                      if (!mine) return;
                      void sendTurn({ directCommand: { actionType: 'ATTEMPT_CHECK', payload: { actorId: mine.id, skillName: skill, npcId: npc.id, reason: `向${npc.name}交涉` } } });
                    }}
                    className="min-h-11 w-full rounded-lg bg-[var(--accent)] px-2 text-xs font-semibold text-[var(--accent-fg)] disabled:opacity-40"
                  >
                    向 TA 交涉 / 察言观色
                  </button>
                </div>
              )}
              {isHostOrGm && npc.gmAgenda && <div className="space-y-1 border-l border-[var(--warning)]/50 pl-2">
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--warning)]"><Lock className="size-3" />KP 暗线</span>
                <p className="whitespace-pre-wrap text-[11px] leading-relaxed text-[var(--text-muted)]">{npc.gmAgenda}</p>
              </div>}
            </div>)}
          </section>}
        </div>}

        {activeTab === 'memory' && (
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
                {projectedState.rollingSummary ?? '故事刚刚开始。多走几个回合，或请房主刷新纪要，记下关键转折。'}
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
                  {aiNpcSeats.map((npc) => {
                    const primaryActorId = Object.values(projectedState.investigators).find((i) => !i.isEnemy)?.id;
                    return (
                      <div
                        key={npc.id}
                        className="rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] p-2.5 text-xs space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 font-medium truncate">
                            <AvatarBadge name={npc.name} size="xs" />
                            <span className="truncate">{npc.name}</span>
                          </span>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              disabled={isStreaming}
                              onClick={() => void triggerAiNpc(npc.id)}
                              className="px-2 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--accent)]/40 text-[10px] font-medium cursor-pointer disabled:opacity-40"
                            >
                              发言
                            </button>
                            {primaryActorId && (
                              <button
                                type="button"
                                disabled={isStreaming}
                                onClick={() => {
                                  offerAssist(primaryActorId, `${npc.name} 主动上前搭手掩护`, npc.name);
                                  void triggerAiNpc(npc.id, '简短说明你如何协助调查员完成接下来的行动');
                                }}
                                className="px-2 py-0.5 rounded border border-amber-400/50 bg-amber-500/15 text-amber-300 text-[10px] font-medium cursor-pointer disabled:opacity-40"
                                title="让 AI 队友配合发言，并为你的下次检定提供 +1 奖励骰/优势"
                              >
                                助阵
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* v4.0 Solo Companion, Easter Egg Codex & Co-Op Synergy Docks (lazy-loaded) */}
        <div className="pt-2 border-t border-[var(--border)]/70 space-y-2.5">
          <Suspense fallback={null}>
            <SoloCompanionDock defaultOpen />
          </Suspense>
          <Suspense fallback={null}>
            <CoopSynergyPanel defaultOpen={onlineMembers.length > 1 || pendingAssists.length > 0} />
          </Suspense>
        </div>
      </div>

      {lightboxHandout && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setLightboxHandout(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={lightboxHandout.title}
            className="max-h-[calc(100dvh-2rem)] w-full min-w-0 max-w-2xl space-y-3 overflow-y-auto rounded-xl border border-[var(--border)] bg-[var(--bg-panel)] p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="min-w-0 text-sm font-semibold">{lightboxHandout.title}</span>
              <button
                type="button"
                onClick={() => setLightboxHandout(null)}
                aria-label="关闭展示物"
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
      {boardOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 sm:items-center" onClick={() => setBoardOpen(false)}>
          <div
            role="dialog"
            aria-label="线索推理板"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[85dvh] w-full max-w-md overflow-y-auto rounded-t-2xl border border-[var(--border)] bg-[var(--bg-panel)] p-3 text-[var(--text-main)] sm:rounded-2xl"
          >
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">线索推理板</h3>
              <button type="button" aria-label="关闭推理板" onClick={() => setBoardOpen(false)} className="min-h-9 min-w-9 rounded"><X className="mx-auto size-4" /></button>
            </div>
            {(() => {
              const solvedSet = new Set(projectedState.solvedDeductionIds ?? []);
              const nextHint = (projectedState.deductions ?? []).find((d) => !solvedSet.has(d.id) && d.hint)?.hint;
              return nextHint ? (
                <div className="mb-2 rounded-lg border border-[var(--accent)]/35 bg-[var(--accent-soft)]/45 px-2.5 py-1.5 text-[11px] text-[var(--text-main)] leading-relaxed">
                  <span className="font-semibold text-[var(--accent)]">🔍 当前疑点方向：</span>
                  {nextHint}
                </div>
              ) : null;
            })()}
            <div className="mb-2 grid grid-cols-3 gap-1 text-center text-[11px]">
              {[0, 1, 2].map((slot) => (
                <div key={slot} className="min-h-11 rounded border border-dashed border-[var(--border)] px-1 py-2 text-[var(--text-muted)]">
                  {pickedClues[slot] ? projectedState.discoveredClues.find((clue) => clue.id === pickedClues[slot])?.title ?? '已选' : '空位'}
                </div>
              ))}
            </div>
            <div className="space-y-1.5">
              {projectedState.discoveredClues.some(c => c.visibleSeatId) && (
                <p className="text-xs text-[var(--text-muted)]">推理结果全桌可见。请先让主持人公开单席线索。</p>
              )}
              {projectedState.discoveredClues.filter(c => !c.visibleSeatId).map((clue) => {
                const selected = pickedClues.includes(clue.id);
                return (
                  <div key={clue.id}>
                  <button
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setPickedClues((prev) => selected ? prev.filter((id) => id !== clue.id) : prev.length >= 3 ? prev : [...prev, clue.id])}
                    className={`min-h-11 w-full rounded-lg border px-2 py-2 text-left text-xs ${selected ? 'border-[var(--accent)] bg-[var(--accent-soft)]' : 'border-[var(--border)] bg-[var(--bg-elevated)]'}`}
                  >
                    <span className="font-semibold">{clue.title}</span>
                    <span className="mt-0.5 block text-[var(--text-muted)]">{clue.summary}</span>
                  </button>
                  <Plate clueId={clue.id}/></div>
                );
              })}
            </div>
            <label className="mt-2 block text-[11px] text-[var(--text-muted)]">
              你的推理
              <textarea value={deductionGuess} onChange={(e) => setDeductionGuess(e.target.value)} maxLength={200} rows={2} className="mt-1 w-full rounded border border-[var(--border)] bg-[var(--bg-input)] px-2 py-1 text-xs text-[var(--text-main)]" placeholder="可选，用一句话写下你的判断" />
            </label>
            <button
              type="button"
              disabled={isStreaming || pickedClues.length < 2}
              onClick={() => {
                const actor = !seatSession && projectedState.investigators[selectedInvId];
                void sendTurn({ directCommand: {
                  actionType: 'SUBMIT_DEDUCTION', seatRole: actor ? 'gm' : 'player',
                  payload: { actorId: actor ? actor.id : undefined, clueIds: pickedClues, guess: deductionGuess }
                } });
                setBoardOpen(false);
                setPickedClues([]);
                setDeductionGuess('');
              }}
              className="mt-2 min-h-11 w-full rounded-lg bg-[var(--accent)] px-3 text-sm font-semibold text-[var(--accent-fg)] disabled:opacity-40"
            >
              验证这条推理
            </button>
            <div className="mt-3 space-y-1.5">
              {(projectedState.deductions ?? []).filter((row) => (projectedState.solvedDeductionIds ?? []).includes(row.id) && row.summary).map((row) => (
                <div key={row.id} className="rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] px-2 py-2 text-xs">
                  <div className="font-semibold">{row.title}</div>
                  <p className="mt-1 text-[var(--text-muted)]">{row.summary}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
      {dossierOpen && activeScenarioTaxonomy && (
        <ScenarioDossierModal
          open
          scenario={{
            id: activeScenarioTaxonomy.moduleId,
            title: activeScenarioTaxonomy.title,
            rulesetPackId: campaignState.campaign.rulesetPackId
          }}
          initialTier={activeScenarioTaxonomy.activeTier}
          onClose={() => setDossierOpen(false)}
        />
      )}
    </aside>
  );
}
