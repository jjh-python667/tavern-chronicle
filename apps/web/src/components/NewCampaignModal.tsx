import { useState } from 'react';
import { Dices } from 'lucide-react';
import { DEDUCTION_DIFFICULTY_LIST, PLAY_STYLE_LIST, getPlayStyleMeta } from '@tavern/core/browser';
import { useAppStore } from '../store/useAppStore';
import type { CampaignMode, CampaignPlayStyle, DeductionDifficulty, InvestigatorState } from '../types/api';
import { ModalShell } from './ModalShell';

export function NewCampaignModal({ onClose }: { onClose: () => void }) {
  const { createCampaign, generateInvestigator } = useAppStore();
  const [name, setName] = useState('');
  const [mode, setMode] = useState<CampaignMode>('ai_gm');
  const [playStyle, setPlayStyle] = useState<CampaignPlayStyle>('classic');
  const [directorEnabled, setDirectorEnabled] = useState(true);
  const [deductionDifficulty, setDeductionDifficulty] = useState<DeductionDifficulty>('classic_mystery');
  const [rulesetPackId, setRulesetPackId] = useState<'coc7e-subset' | 'dnd5e-subset'>('coc7e-subset');
  const [investigatorName, setInvestigatorName] = useState('沈砚');
  const [investigatorOccupation, setInvestigatorOccupation] = useState('考古学者');
  const [generatedInv, setGeneratedInv] = useState<InvestigatorState | null>(null);
  const [genBusy, setGenBusy] = useState(false);
  const [openingNarration, setOpeningNarration] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await createCampaign({
      name: name.trim(),
      mode,
      playStyle,
      directorEnabled: deductionDifficulty === 'abyss_hardcore' ? false : directorEnabled,
      deductionDifficulty,
      rulesetPackId,
      investigatorName,
      investigatorOccupation,
      investigator: generatedInv
        ? {
            ...generatedInv,
            name: investigatorName.trim() || generatedInv.name,
            occupation: investigatorOccupation.trim() || generatedInv.occupation
          }
        : undefined,
      openingNarration: openingNarration.trim() || undefined
    });
    onClose();
  };

  return (
    <ModalShell title="新建跑团战役" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-3.5 text-xs sm:text-sm">
        <label className="space-y-1 block">
          <span className="text-xs text-[var(--text-muted)]">战役名称</span>
          <input
            required
            type="text"
            placeholder="例如：阿卡姆密大图书馆之夜"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-3 py-2 text-xs"
          />
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="space-y-1 block">
            <span className="text-xs text-[var(--text-muted)]">开团主持模式</span>
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value as CampaignMode)}
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-3 py-2 text-xs"
            >
              <option value="ai_gm">AI-GM 全自动主持</option>
              <option value="human_gm">真人 KP / DM + AI 副手 (好友联机推荐)</option>
            </select>
          </label>

          <label className="space-y-1 block">
            <span className="text-xs text-[var(--text-muted)]">跑团规则体系</span>
            <select
              value={rulesetPackId}
              onChange={(e) => {
                const nextRule = e.target.value as 'coc7e-subset' | 'dnd5e-subset';
                setRulesetPackId(nextRule);
                setGeneratedInv(null);
                if (nextRule === 'dnd5e-subset' && investigatorOccupation === '考古学者') {
                  setInvestigatorOccupation('人类战士');
                } else if (nextRule === 'coc7e-subset' && investigatorOccupation === '人类战士') {
                  setInvestigatorOccupation('考古学者');
                }
              }}
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-3 py-2 text-xs"
            >
              <option value="coc7e-subset">CoC 7e 子集 (d100 + SAN 狂气)</option>
              <option value="dnd5e-subset">D&D 5e 子集 (d20 + 调整值 + 优劣势)</option>
            </select>
          </label>
        </div>

        {/* Play Style Selector */}
        <div className="space-y-1.5">
          <div className="text-xs text-[var(--text-muted)]">游玩节奏与难度模式</div>
          <div className="grid grid-cols-2 gap-1.5">
            {PLAY_STYLE_LIST.map((style) => {
              const active = style.id === playStyle;
              return (
                <button
                  key={style.id}
                  type="button"
                  onClick={() => setPlayStyle(style.id)}
                  className={`rounded-xl border p-2 text-left cursor-pointer transition-colors ${
                    active
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                      : 'border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <div className={`text-xs font-semibold ${active ? 'text-[var(--accent)]' : 'text-[var(--text-main)]'}`}>
                    {style.badge} {style.name}
                  </div>
                  <div className="text-[10px] text-[var(--text-muted)] mt-0.5 line-clamp-1">{style.tagline}</div>
                </button>
              );
            })}
          </div>
          <div className="text-[10px] text-[var(--text-muted)] px-1 leading-relaxed">
            <strong className="text-[var(--text-main)]">机制与后果：</strong>
            {getPlayStyleMeta(playStyle).howItWorks} {getPlayStyleMeta(playStyle).consequence}
          </div>
          <details className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)]/60 px-3 py-2 text-xs">
            <summary className="cursor-pointer font-medium text-[var(--text-muted)] hover:text-[var(--text-main)]">
              更多设置（动态导演与推理档位）
            </summary>
            <div className="mt-2 space-y-2">
              <div className="grid grid-cols-3 gap-1.5">
                {DEDUCTION_DIFFICULTY_LIST.map((d) => {
                  const active = d.id === deductionDifficulty;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => {
                        setDeductionDifficulty(d.id);
                        if (d.directorForcedOff) setDirectorEnabled(false);
                      }}
                      className={`rounded-lg border p-1.5 text-left cursor-pointer ${
                        active ? 'border-[var(--accent)] bg-[var(--accent-soft)]' : 'border-[var(--border)] bg-[var(--bg-panel)]'
                      }`}
                    >
                      <div className="text-[11px] font-semibold">{d.badge} {d.name}</div>
                    </button>
                  );
                })}
              </div>
              <label className="flex items-center justify-between gap-2 text-[11px]">
                <span>启用动态导演（卡关轻扶助，不改骰子概率）</span>
                <input
                  type="checkbox"
                  disabled={deductionDifficulty === 'abyss_hardcore'}
                  checked={deductionDifficulty !== 'abyss_hardcore' && directorEnabled}
                  onChange={(e) => setDirectorEnabled(e.target.checked)}
                />
              </label>
              {deductionDifficulty === 'abyss_hardcore' && (
                <div className="text-[10px] text-[var(--warning)]">深渊硬核档将强制锁定动态导演关闭。</div>
              )}
            </div>
          </details>
        </div>

        <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3 space-y-2.5">
            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1 block">
                <span className="text-xs text-[var(--text-muted)]">
                  {rulesetPackId === 'dnd5e-subset' ? '冒险者姓名' : '调查员姓名'}
                </span>
                <input
                  type="text"
                  value={investigatorName}
                  onChange={(e) => setInvestigatorName(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-3 py-2 text-xs"
                />
              </label>
              <label className="space-y-1 block">
                <span className="text-xs text-[var(--text-muted)]">
                  {rulesetPackId === 'dnd5e-subset' ? '职业 / 种族' : '职业'}
                </span>
                <input
                  type="text"
                  value={investigatorOccupation}
                  onChange={(e) => setInvestigatorOccupation(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-3 py-2 text-xs"
                />
              </label>
            </div>

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                disabled={genBusy}
                onClick={async () => {
                  setGenBusy(true);
                  try {
                    const inv = await generateInvestigator(
                      rulesetPackId,
                      investigatorName.trim() || '主角',
                      investigatorOccupation.trim() || '冒险者'
                    );
                    setGeneratedInv(inv);
                  } finally {
                    setGenBusy(false);
                  }
                }}
                className="px-2.5 py-1 rounded-lg border border-[var(--accent)]/50 bg-[var(--accent-soft)] text-[var(--accent)] text-xs font-medium inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
              >
                <Dices className="w-3.5 h-3.5" />
                {rulesetPackId === 'dnd5e-subset' ? '4d6k3 骰子车卡预览' : '3d6×5 骰子车卡预览'}
              </button>
              {generatedInv && (
                <span className="text-[11px] font-mono text-[var(--success)]">
                  HP {generatedInv.maxHp}
                  {rulesetPackId === 'dnd5e-subset'
                    ? ` · AC ${generatedInv.ac ?? 12} · Lv.${generatedInv.level ?? 1}`
                    : ` · SAN ${generatedInv.san} · 幸运 ${generatedInv.luck}`}
                </span>
              )}
            </div>
            {generatedInv?.attributes && (
              <div className="text-[11px] font-mono text-[var(--text-muted)] flex flex-wrap gap-x-2.5 gap-y-1">
                {Object.entries(generatedInv.attributes).map(([k, v]) => (
                  <span key={k}>
                    {k}:{v}
                  </span>
                ))}
              </div>
            )}
          </div>

        <label className="space-y-1 block">
          <span className="text-xs text-[var(--text-muted)]">开场白（可选）</span>
          <textarea
            rows={3}
            placeholder="留空则使用默认场景开场白..."
            value={openingNarration}
            onChange={(e) => setOpeningNarration(e.target.value)}
            className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-3 py-2 text-xs resize-none"
          />
        </label>

        <div className="flex justify-end gap-2 desk-actions border-t border-[var(--border)]">
          <button type="button" onClick={onClose} className="px-3 py-1.5 rounded-lg border border-[var(--border)] text-xs cursor-pointer">
            取消
          </button>
          <button type="submit" className="px-4 py-1.5 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] font-semibold text-xs cursor-pointer">
            立即创建
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
