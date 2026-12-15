import { useMemo, useState } from 'react';
import { BookOpen, Copy, Search, Send, Sparkles, X } from 'lucide-react';
import {
  COMPENDIUM_ENTRIES,
  type CompendiumCategory,
  type CompendiumEntry,
  type CompendiumRuleset
} from '../data/compendiumData';
import { copyTextSafe } from '../api/client';
import { useAppStore } from '../store/useAppStore';
import { useDialogFocus } from '../utils/useDialogFocus';
import { toast } from './Feedback';

const CATEGORY_TABS: Array<{ id: CompendiumCategory; label: string }> = [
  { id: 'all', label: '全部词条' },
  { id: 'skill', label: '技能与检定' },
  { id: 'spell', label: '法术与戏法' },
  { id: 'condition', label: '战斗状态' },
  { id: 'rule', label: '核心规则' }
];

export function RulesCompendiumModal({
  open,
  onClose
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { campaignState, setComposerDraft } = useAppStore();
  const initialRuleset: CompendiumRuleset =
    campaignState?.campaign.rulesetPackId === 'dnd5e-subset' ? 'dnd5e-subset' : 'coc7e-subset';
  const [ruleset, setRuleset] = useState<CompendiumRuleset>(initialRuleset);
  const [category, setCategory] = useState<CompendiumCategory>('all');
  const [query, setQuery] = useState('');
  const dialogRef = useDialogFocus(open);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return COMPENDIUM_ENTRIES.filter((entry) => {
      if (entry.ruleset !== ruleset) return false;
      if (category !== 'all' && entry.category !== category) return false;
      if (!q) return true;
      return (
        entry.name.toLowerCase().includes(q) ||
        entry.enName.toLowerCase().includes(q) ||
        entry.summary.toLowerCase().includes(q) ||
        entry.detail.toLowerCase().includes(q) ||
        entry.badge.toLowerCase().includes(q)
      );
    });
  }, [ruleset, category, query]);

  if (!open) return null;

  const insertCommand = (entry: CompendiumEntry) => {
    if (!entry.command) return;
    const cid = campaignState?.campaign.id;
    if (cid) {
      setComposerDraft(cid, entry.command);
      toast(`已将「${entry.command}」填入输入框，可直接发送或补充描述`);
      onClose();
      return;
    }
    void copyTextSafe(entry.command).then((ok) => {
      if (ok) toast(`已复制指令：${entry.command}`);
    });
  };

  return (
    <div
      className="desk-overlay fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="规则与法术速查词典"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[90dvh] rounded-2xl border border-[var(--border)] bg-[var(--bg-panel)] shadow-2xl overflow-hidden flex flex-col"
      >
        <div className="px-5 py-3.5 border-b border-[var(--border)] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <BookOpen className="w-5 h-5 text-[var(--accent)] shrink-0" />
            <div className="min-w-0">
              <h2 className="text-base font-semibold truncate">规则与法术/技能速查词典</h2>
              <p className="text-[11px] text-[var(--text-muted)] truncate">
                CoC 7e 与 D&amp;D 5e 常用技能、法术、状态与核心规则，随搜随查、一键带入桌面
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="关闭规则速查词典"
            onClick={onClose}
            className="p-1.5 rounded hover:bg-[var(--bg-elevated)] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-3 border-b border-[var(--border)] bg-[var(--bg-elevated)]/60 space-y-2.5 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center rounded-lg border border-[var(--border)] bg-[var(--bg-input)] p-0.5 text-xs">
              {(
                [
                  ['coc7e-subset', 'CoC 7e 克苏鲁的呼唤'],
                  ['dnd5e-subset', 'D&D 5e 龙与地下城']
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setRuleset(id);
                    setCategory('all');
                  }}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                    ruleset === id
                      ? 'bg-[var(--accent)] text-[var(--accent-fg)] font-semibold'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="relative flex-1 min-w-[180px]">
              <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-2.5 pointer-events-none" />
              <input
                type="search"
                aria-label="搜索规则或法术词条"
                placeholder="搜技能、法术、状态（如 火球术 / 疗伤 / 侦查 / 幸运）…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] pl-8 pr-3 py-1.5 text-xs"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            {CATEGORY_TABS.filter((c) => {
              if (c.id === 'all') return true;
              if (ruleset === 'coc7e-subset' && (c.id === 'spell' || c.id === 'condition')) return false;
              if (ruleset === 'dnd5e-subset' && c.id === 'skill') return false;
              return true;
            }).map((tab) => (
              <button
                key={tab.id}
                type="button"
                aria-pressed={category === tab.id}
                onClick={() => setCategory(tab.id)}
                className={`px-2.5 py-1 rounded-full border cursor-pointer ${
                  category === tab.id
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                    : 'border-[var(--border)] bg-[var(--bg-panel)] text-[var(--text-muted)]'
                }`}
              >
                {tab.label}
              </button>
            ))}
            <span className="ml-auto text-[10px] text-[var(--text-muted)]">共 {filtered.length} 条</span>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          {filtered.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--border)] p-8 text-center text-xs text-[var(--text-muted)]">
              没有找到匹配「{query}」的词条，试试换个关键词或切换全部视图。
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              {filtered.map((entry) => (
                <div
                  key={entry.id}
                  className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3.5 flex flex-col justify-between gap-2"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-bold text-sm text-[var(--text-main)]">{entry.name}</div>
                        <div className="text-[10px] text-[var(--text-muted)] font-mono">{entry.enName}</div>
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-[var(--accent-soft)] border border-[var(--accent)]/35 text-[var(--accent)] text-[10px] font-semibold shrink-0">
                        {entry.badge}
                      </span>
                    </div>
                    <p className="text-[11px] font-medium text-[var(--text-main)] leading-relaxed">{entry.summary}</p>
                    <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">{entry.detail}</p>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border)]/70">
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await copyTextSafe(`${entry.name} (${entry.badge})：${entry.summary} ${entry.detail}`);
                        if (ok) toast(`已复制「${entry.name}」说明`);
                      }}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[var(--border)] bg-[var(--bg-panel)] hover:border-[var(--accent)] text-[10px] text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
                    >
                      <Copy className="w-3 h-3" />
                      复制说明
                    </button>

                    {entry.command && (
                      <button
                        type="button"
                        onClick={() => insertCommand(entry)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[var(--accent)] text-[var(--accent-fg)] font-semibold text-[11px] cursor-pointer"
                      >
                        <Send className="w-3 h-3" />
                        带入桌面 ({entry.command})
                      </button>
                    )}
                    {!entry.command && (
                      <span className="inline-flex items-center gap-1 text-[10px] text-[var(--text-muted)]">
                        <Sparkles className="w-3 h-3 text-[var(--accent)]" />
                        规则速查
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
