import { useEffect, useState } from 'react';
import { Archive, Download, PlusCircle, Sparkles, Trash2, UserPlus, X } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { AvatarBadge } from './AvatarBadge';
import { CharacterStudioWizard } from './CharacterStudioWizard';

export function RosterModal({ onClose }: { onClose: () => void }) {
  const {
    campaignState,
    rosterCharacters,
    loadRoster,
    saveToRoster,
    deleteFromRoster,
    importFromRoster,
    generateInvestigator
  } = useAppStore();
  const [filterRule, setFilterRule] = useState<'all' | 'coc7e-subset' | 'dnd5e-subset'>('all');
  const [studioOpen, setStudioOpen] = useState(false);
  const [studioRuleset, setStudioRuleset] = useState<'coc7e-subset' | 'dnd5e-subset'>(() =>
    campaignState?.campaign.rulesetPackId === 'dnd5e-subset' ? 'dnd5e-subset' : 'coc7e-subset'
  );
  const [busyId, setBusyId] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void loadRoster().catch((e) => setError(e instanceof Error ? e.message : '加载人物档案库失败'));
  }, [loadRoster]);

  const activeCamp = campaignState?.campaign;
  const activeHeroes = campaignState
    ? Object.values(campaignState.projectedState.investigators).filter((i) => !i.isEnemy)
    : [];
  const filtered = rosterCharacters.filter((c) => filterRule === 'all' || c.rulesetPackId === filterRule);

  const handleSaveCurrentHero = async (heroId: string) => {
    if (!activeCamp || (activeCamp.rulesetPackId !== 'coc7e-subset' && activeCamp.rulesetPackId !== 'dnd5e-subset')) {
      return;
    }
    const hero = activeHeroes.find((h) => h.id === heroId);
    if (!hero) return;
    setBusyId(heroId);
    setError(null);
    setStatus(null);
    try {
      const saved = await saveToRoster({
        rulesetPackId: activeCamp.rulesetPackId,
        investigator: hero,
        sourceCampaignName: activeCamp.name
      });
      setStatus(`已将「${saved.name}」归档到全局跨团档案库（含立绘、成长技能与装备），下次开新团可一键继承！`);
    } catch (e) {
      setError(e instanceof Error ? e.message : '存入档案库失败');
    } finally {
      setBusyId(null);
    }
  };

  const handleImport = async (rosterId: string, name: string) => {
    setBusyId(rosterId);
    setError(null);
    setStatus(null);
    try {
      const ok = await importFromRoster(rosterId);
      if (ok) {
        setStatus(`已将老兵角色「${name}」导入当前战役右侧角色栏！`);
        onClose();
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleExportJson = (rec: (typeof rosterCharacters)[number]) => {
    const blob = new Blob([JSON.stringify(rec.investigator, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${rec.name.replace(/[<>:"/\\|?*]/g, '-')}.character.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  return (
    <div className="desk-overlay fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="roster-modal-title"
        className="w-full max-w-3xl max-h-[90dvh] rounded-2xl border border-[var(--border)] bg-[var(--bg-panel)] shadow-2xl overflow-hidden flex flex-col"
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[var(--border)] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Archive className="w-5 h-5 text-[var(--accent)] shrink-0" />
            <div className="min-w-0">
              <h2 id="roster-modal-title" className="text-base font-semibold truncate">
                跨团人物卡档案库 ({rosterCharacters.length})
              </h2>
              <p className="text-[11px] text-[var(--text-muted)] truncate">
                保存成长后的调查员与冒险者（含立绘、技能、装备与经历），随时继承到新战役继续跑团
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setStudioOpen((v) => !v)}
              className="px-2.5 py-1.5 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] font-semibold text-xs inline-flex items-center gap-1 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {studioOpen ? '收起工坊' : '引导式新车卡'}
            </button>
            <button
              type="button"
              aria-label="关闭人物档案库"
              onClick={onClose}
              className="p-1.5 rounded hover:bg-[var(--bg-elevated)] cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 text-xs">
          {studioOpen && (
            <div className="space-y-2.5">
              <div className="flex items-center gap-2 text-xs">
                <span className="text-[var(--text-muted)]">选择新车卡规则：</span>
                {(['coc7e-subset', 'dnd5e-subset'] as const).map((rId) => (
                  <button
                    key={rId}
                    type="button"
                    onClick={() => setStudioRuleset(rId)}
                    className={`px-2.5 py-1 rounded-lg border text-[11px] cursor-pointer ${
                      studioRuleset === rId
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                        : 'border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--text-muted)]'
                    }`}
                  >
                    {rId === 'coc7e-subset' ? 'CoC 7e 调查员' : 'D&D 5e 冒险者'}
                  </button>
                ))}
              </div>
              <CharacterStudioWizard
                key={studioRuleset}
                rulesetPackId={studioRuleset}
                submitLabel="存入跨团档案库"
                onGenerate={generateInvestigator}
                onCancel={() => setStudioOpen(false)}
                onComplete={async (built) => {
                  const saved = await saveToRoster({
                    rulesetPackId: studioRuleset,
                    investigator: built,
                    sourceCampaignName: activeCamp?.name ?? '车卡工坊'
                  });
                  setStudioOpen(false);
                  setStatus(`已创建并归档新角色「${saved.name}」(${saved.occupation})，可直接导入同规则战役！`);
                }}
              />
            </div>
          )}
          {status && (
            <div role="status" className="rounded-lg border border-[var(--success)]/50 bg-[var(--success)]/10 p-3 text-[var(--success)]">
              {status}
            </div>
          )}
          {error && (
            <div role="alert" className="rounded-lg border border-[var(--danger)]/50 bg-[var(--danger)]/10 p-3 text-[var(--danger)]">
              {error}
            </div>
          )}

          {/* Quick Save From Current Campaign */}
          {activeCamp && activeHeroes.length > 0 && (
            <div className="rounded-xl border border-[var(--accent)]/40 bg-[var(--accent-soft)]/50 p-3.5 space-y-2">
              <div className="font-semibold text-[var(--accent)] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                从当前战役《{activeCamp.name}》一键归档角色：
              </div>
              <div className="flex flex-wrap gap-2">
                {activeHeroes.map((hero) => (
                  <button
                    key={hero.id}
                    type="button"
                    disabled={busyId === hero.id}
                    onClick={() => void handleSaveCurrentHero(hero.id)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-panel)] hover:border-[var(--accent)] text-xs cursor-pointer disabled:opacity-50"
                  >
                    <AvatarBadge name={hero.name} avatarDataUrl={hero.avatarDataUrl} size="xs" />
                    <span className="font-medium text-[var(--text-main)]">{hero.name}</span>
                    <span className="text-[10px] text-[var(--text-muted)]">({hero.occupation})</span>
                    <PlusCircle className="w-3.5 h-3.5 text-[var(--accent)]" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Filter pills */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {(
                [
                  { id: 'all', label: `全部 (${rosterCharacters.length})` },
                  {
                    id: 'coc7e-subset',
                    label: `CoC 7e (${rosterCharacters.filter((c) => c.rulesetPackId === 'coc7e-subset').length})`
                  },
                  {
                    id: 'dnd5e-subset',
                    label: `D&D 5e (${rosterCharacters.filter((c) => c.rulesetPackId === 'dnd5e-subset').length})`
                  }
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setFilterRule(item.id)}
                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium cursor-pointer ${
                    filterRule === item.id
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                      : 'border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--text-muted)]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--border)] p-8 text-center text-[var(--text-muted)] space-y-1.5">
              <div className="font-semibold text-[var(--text-main)]">档案库里还没有归档角色</div>
              <p className="text-[11px]">
                点击上方当前战役里的角色按钮，或在任意「角色卡详情」弹窗中点「存入跨团档案库」，即可把历练过的调查员/冒险者永久珍藏并带进下一团！
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filtered.map((rec) => {
                const inv = rec.investigator;
                const isDnd = rec.rulesetPackId === 'dnd5e-subset';
                const canImportHere = Boolean(activeCamp && activeCamp.rulesetPackId === rec.rulesetPackId);
                const topSkills = Object.entries(inv.skills)
                  .sort((a, b) => b[1] - a[1])
                  .slice(0, 4);
                return (
                  <div
                    key={rec.id}
                    className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3.5 flex flex-col justify-between gap-2.5"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start gap-2.5">
                        <AvatarBadge name={rec.name} avatarDataUrl={rec.avatarDataUrl} size="lg" />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="font-bold text-sm text-[var(--text-main)] truncate">{rec.name}</span>
                            <span className="px-1.5 py-0.5 rounded bg-[var(--info)]/15 text-[var(--info)] text-[10px] font-semibold shrink-0">
                              {isDnd ? 'D&D 5e' : 'CoC 7e'}
                            </span>
                          </div>
                          <div className="text-[11px] text-[var(--text-muted)] truncate">{rec.occupation}</div>
                          <div className="text-[10px] text-[var(--text-muted)] mt-0.5">
                            历战 <strong className="text-[var(--accent)]">{rec.sessionsPlayed}</strong> 团
                            {rec.sourceCampaignName ? ` · 源自《${rec.sourceCampaignName}》` : ''}
                          </div>
                        </div>
                      </div>

                      <div className="font-mono text-[11px] text-[var(--accent)] flex flex-wrap gap-x-2.5">
                        <span>HP {inv.hp}/{inv.maxHp}</span>
                        {isDnd ? (
                          <>
                            <span>AC {inv.ac ?? 12}</span>
                            <span>Lv.{inv.level ?? 1}</span>
                          </>
                        ) : (
                          <>
                            <span>SAN {inv.san}/{inv.maxSan}</span>
                            <span>幸运 {inv.luck}</span>
                          </>
                        )}
                      </div>

                      {topSkills.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {topSkills.map(([sk, val]) => (
                            <span
                              key={sk}
                              className="px-1.5 py-0.5 rounded bg-[var(--bg-panel)] border border-[var(--border)] text-[10px] font-mono text-[var(--text-muted)]"
                            >
                              {sk} {isDnd ? (val >= 0 ? `+${val}` : val) : val}
                            </span>
                          ))}
                        </div>
                      )}

                      {inv.inventory.length > 0 && (
                        <div className="text-[10px] text-[var(--text-muted)] truncate">
                          随身：{inv.inventory.slice(0, 4).join('、')}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-1.5 pt-2 border-t border-[var(--border)]">
                      <button
                        type="button"
                        disabled={!canImportHere || busyId === rec.id}
                        onClick={() => void handleImport(rec.id, rec.name)}
                        title={
                          canImportHere
                            ? '将此角色完整继承并导入当前战役'
                            : `当前战役为 ${activeCamp?.rulesetPackId === 'dnd5e-subset' ? 'D&D 5e' : 'CoC 7e'}，仅支持同规则体系继承`
                        }
                        className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] font-semibold text-[11px] cursor-pointer disabled:opacity-40"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        导入当前战役
                      </button>
                      <button
                        type="button"
                        onClick={() => handleExportJson(rec)}
                        className="p-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-panel)] hover:border-[var(--accent)] cursor-pointer"
                        title="导出为角色卡 JSON"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (!window.confirm(`确认从跨团档案库永久删除「${rec.name}」吗？此操作不可撤销。`)) return;
                          void deleteFromRoster(rec.id);
                        }}
                        className="p-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-panel)] hover:border-[var(--danger)] text-[var(--danger)] cursor-pointer"
                        title="从档案库删除"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
