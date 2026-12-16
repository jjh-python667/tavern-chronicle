import { Plate } from './Plate';
import { toast } from '../components/Feedback';
import { useEffect, useState } from 'react';
import { parseSlashCommand } from '@tavern/core/commands/slash';
import { Archive, Camera, Dices, Plus, Save, ScrollText, Trash2, UserCheck, X } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { compressImageFileToDataUrl } from '../utils/imageCompress';
import { AvatarBadge } from './AvatarBadge';
import type { InvestigatorState } from '../types/api';

function formatDndModifier(score: number): string {
  const mod = Math.floor((score - 10) / 2);
  return mod >= 0 ? `+${mod}` : `${mod}`;
}

export function CharacterSheetModal({
  open,
  onClose,
  investigator,
  rulesetPackId
}: {
  open: boolean;
  onClose: () => void;
  investigator: InvestigatorState | null;
  rulesetPackId: string;
}) {
  const { generateInvestigator, updateInvestigator, sendTurn, saveToRoster, campaignState } = useAppStore();
  const [draft, setDraft] = useState<InvestigatorState | null>(null);
  const [newSkillName, setNewSkillName] = useState('');
  const [newSkillValue, setNewSkillValue] = useState('50');
  const [newItemText, setNewItemText] = useState('');
  const [stCommand, setStCommand] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (open && investigator) {
      setDraft({
        ...investigator,
        attributes: { ...(investigator.attributes ?? {}) },
        skills: { ...(investigator.skills ?? {}) },
        inventory: [...(investigator.inventory ?? [])]
      });
      setNotice(null);
    }
  }, [open, investigator]);

  if (!open || !draft) return null;

  const isDnd = rulesetPackId === 'dnd5e-subset';

  const handleRollCharacter = async () => {
    setBusy(true);
    setNotice(null);
    try {
      const rolled = await generateInvestigator(rulesetPackId, draft.name, draft.occupation);
      setDraft({
        ...rolled,
        id: draft.id,
        notes: draft.notes ?? rolled.notes
      });
      setNotice(
        isDnd
          ? '已按 D&D 5e 4d6 drop lowest 重新随机生成角色属性（点击“保存人物卡”后生效）'
          : '已按 CoC 7e 3d6×5 / (2d6+6)×5 重新随机生成调查员属性（点击“保存人物卡”后生效）'
      );
    } catch (err) {
      setNotice(err instanceof Error ? err.message : '随机车卡失败');
    } finally {
      setBusy(false);
    }
  };

  const handleApplySt = async () => {
    const raw = stCommand.trim();
    if (!raw) return;
    const normalized = raw.startsWith('.') || raw.startsWith('/') ? raw : `.st ${raw}`;
    const parsed = parseSlashCommand(normalized, draft.id, rulesetPackId);
    if (parsed.kind !== 'direct' || parsed.actionType !== 'UPDATE_INVESTIGATOR') {
      setNotice(parsed.kind === 'invalid' ? parsed.error : '请使用 .st 录入角色数据');
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const ok = await sendTurn({ directCommand: { actionType: parsed.actionType, payload: parsed.payload } });
      if (ok) {
        setStCommand('');
        setNotice('已执行 .st 属性录入指令并同步至服务端');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      const clampedSkills = Object.fromEntries(
        Object.entries(draft.skills).map(([k, v]) => [k, Math.max(-20, Math.min(99, Math.round(Number(v) || 0)))])
      );
      const clampedAttributes = draft.attributes
        ? Object.fromEntries(
            Object.entries(draft.attributes).map(([k, v]) => [k, Math.round(Number(v) || 0)])
          )
        : undefined;
      const clampedMaxHp = Math.max(1, Math.round(draft.maxHp));
      const clampedMaxSan = Math.max(0, Math.round(draft.maxSan));
      const clampedMaxMp = Math.max(0, Math.round(draft.maxMp));
      const ok = await updateInvestigator(draft.id, {
        name: draft.name.trim() || '调查员',
        occupation: draft.occupation.trim() || '调查员',
        hp: Math.max(0, Math.round(draft.hp)),
        maxHp: clampedMaxHp,
        san: Math.max(0, Math.round(draft.san)),
        maxSan: clampedMaxSan,
        mp: Math.max(0, Math.round(draft.mp)),
        maxMp: clampedMaxMp,
        luck: Math.max(0, Math.min(99, Math.round(draft.luck))),
        ac: draft.ac !== undefined ? Math.max(1, Math.min(40, Math.round(draft.ac))) : undefined,
        level: draft.level !== undefined ? Math.max(1, Math.min(20, Math.round(draft.level))) : undefined,
        attributes: clampedAttributes,
        skills: clampedSkills,
        inventory: draft.inventory,
        notes: draft.notes,
        avatarDataUrl: draft.avatarDataUrl ?? null
      });
      if (ok) {
        toast('角色卡已保存');
        onClose();
      }
    } finally {
      setBusy(false);
    }
  };

  const addSkill = () => {
    const k = newSkillName.trim();
    const v = Number(newSkillValue);
    if (!k || !Number.isFinite(v)) return;
    setDraft((prev) =>
      prev
        ? {
            ...prev,
            skills: { ...prev.skills, [k]: Math.max(-20, Math.min(99, Math.round(v))) }
          }
        : prev
    );
    setNewSkillName('');
    setNewSkillValue('50');
  };

  const addItem = () => {
    const text = newItemText.trim();
    if (!text) return;
    setDraft((prev) =>
      prev && !prev.inventory.includes(text)
        ? { ...prev, inventory: [...prev.inventory, text] }
        : prev
    );
    setNewItemText('');
  };

  const attrEntries = Object.entries(draft.attributes ?? {});
  const skillEntries = Object.entries(draft.skills ?? {});

  return (
    <div className="desk-overlay fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div role="dialog" aria-modal="true" aria-label="角色卡" className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-2xl border border-[var(--border)] bg-[var(--bg-panel)] shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[var(--border)] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <UserCheck className="w-5 h-5 text-[var(--accent)] shrink-0" />
            <h2 className="text-sm sm:text-base font-semibold">角色卡 · {draft.name}</h2>
            <span className="hidden sm:inline px-2 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border)] text-[10px] text-[var(--text-muted)]">
              {isDnd ? 'D&D 5e 子集' : rulesetPackId === 'coc7e-subset' ? 'CoC 7e 子集' : '自由规则'}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {(rulesetPackId === 'coc7e-subset' || rulesetPackId === 'dnd5e-subset') && (
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  setNotice(null);
                  try {
                    const saved = await saveToRoster({
                      rulesetPackId,
                      investigator: draft,
                      sourceCampaignName: campaignState?.campaign.name ?? null
                    });
                    setNotice(`已将「${saved.name}」归档到全局跨团档案库，开新战役可直接继承！`);
                  } catch (err) {
                    setNotice(err instanceof Error ? err.message : '存入跨团档案库失败');
                  } finally {
                    setBusy(false);
                  }
                }}
                className="px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] text-xs inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                title="保存当前角色（含立绘、成长技能与装备）到跨团档案库"
              >
                <Archive className="w-3.5 h-3.5 text-[var(--accent)]" />
                <span className="hidden sm:inline">存入档案库</span>
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={handleRollCharacter}
              className="px-2.5 py-1.5 rounded-lg border border-[var(--accent)]/50 bg-[var(--accent-soft)] text-[var(--accent)] hover:brightness-110 text-xs inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
            >
              <Dices className="w-3.5 h-3.5" />
              随机车卡生成
            </button>
            <button type="button" onClick={onClose} className="p-1.5 rounded hover:bg-[var(--bg-elevated)] cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
          {notice && (
            <div className="rounded-lg border border-[var(--accent)]/50 bg-[var(--accent-soft)] px-3 py-2 text-[11px] text-[var(--text-primary)]">
              {notice}
            </div>
          )}

          {/* Custom Character Portrait / Avatar Uploader */}
          <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <AvatarBadge name={draft.name} avatarDataUrl={draft.avatarDataUrl} size="lg" />
              <div className="min-w-0">
                <div className="font-semibold text-[var(--text-main)]">角色立绘 / 自定义头像</div>
                <div className="text-[11px] text-[var(--text-muted)]">
                  自动压缩为轻量高清图并同步全桌显示，存入跨团档案库时也会一并保留。
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <label className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--accent)]/50 bg-[var(--accent-soft)] text-[var(--accent)] font-semibold text-xs cursor-pointer">
                <Camera className="w-3.5 h-3.5" />
                上传立绘
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (!f) return;
                    try {
                      const compressed = await compressImageFileToDataUrl(f, { maxWidth: 256, maxHeight: 256, quality: 0.84 });
                      setDraft((prev) => (prev ? { ...prev, avatarDataUrl: compressed } : prev));
                      setNotice('已加载新立绘预览，点击底部「保存人物卡」立即同步全桌！');
                    } catch (err) {
                      setNotice(err instanceof Error ? err.message : '加载立绘失败');
                    }
                  }}
                />
              </label>
              {draft.avatarDataUrl && (
                <button
                  type="button"
                  onClick={() => setDraft((prev) => (prev ? { ...prev, avatarDataUrl: null } : prev))}
                  className="px-2 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-panel)] hover:border-[var(--danger)] text-[var(--danger)] text-xs cursor-pointer"
                >
                  清除
                </button>
              )}
            </div>
          </div>

          {/* SealDice .st quick import */}
          <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-1">
              <span className="font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5">
                <ScrollText className="w-3.5 h-3.5 text-[var(--accent)]" />
                海豹骰 / SealDice `.st` 一键录入
              </span>
              <span className="text-[10px] text-[var(--text-muted)]">支持属性、HP/SAN/MP/幸运 与任意技能名</span>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="例如：.st 力量60 侦查75 图书馆65 HP12 SAN65"
                value={stCommand}
                onChange={(e) => setStCommand(e.target.value)}
                className="flex-1 rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-3 py-1.5 font-mono text-xs"
              />
              <button
                type="button"
                disabled={busy || !stCommand.trim()}
                onClick={handleApplySt}
                className="px-3 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-panel)] hover:border-[var(--accent)] font-medium cursor-pointer disabled:opacity-40"
              >
                应用 .st
              </button>
            </div>
          </div>

          {/* Basic identity & vitals */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <label className="space-y-1 col-span-2 sm:col-span-2">
              <span className="text-[var(--text-muted)]">角色姓名</span>
              <input
                type="text"
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-3 py-1.5"
              />
            </label>
            <label className="space-y-1 col-span-2 sm:col-span-2">
              <span className="text-[var(--text-muted)]">{isDnd ? '职业 / 种族' : '职业'}</span>
              <input
                type="text"
                value={draft.occupation}
                onChange={(e) => setDraft({ ...draft, occupation: e.target.value })}
                className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-3 py-1.5"
              />
            </label>

            <label className="space-y-1">
              <span className="text-[var(--text-muted)]">当前 HP</span>
              <input
                type="number"
                value={draft.hp}
                onChange={(e) => setDraft({ ...draft, hp: Number(e.target.value) })}
                className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-3 py-1.5 font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[var(--text-muted)]">上限 HP</span>
              <input
                type="number"
                value={draft.maxHp}
                onChange={(e) => setDraft({ ...draft, maxHp: Math.max(1, Number(e.target.value)) })}
                className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-3 py-1.5 font-mono"
              />
            </label>

            {isDnd ? (
              <>
                <label className="space-y-1">
                  <span className="text-[var(--text-muted)]">护甲等级 (AC)</span>
                  <input
                    type="number"
                    value={draft.ac ?? 12}
                    onChange={(e) => setDraft({ ...draft, ac: Number(e.target.value) })}
                    className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-3 py-1.5 font-mono"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[var(--text-muted)]">冒险者等级 (Lv)</span>
                  <input
                    type="number"
                    value={draft.level ?? 1}
                    onChange={(e) => setDraft({ ...draft, level: Math.max(1, Number(e.target.value)) })}
                    className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-3 py-1.5 font-mono"
                  />
                </label>
              </>
            ) : (
              <>
                <label className="space-y-1">
                  <span className="text-[var(--text-muted)]">当前理智 (SAN)</span>
                  <input
                    type="number"
                    value={draft.san}
                    onChange={(e) => setDraft({ ...draft, san: Number(e.target.value) })}
                    className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-3 py-1.5 font-mono"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[var(--text-muted)]">幸运 (Luck)</span>
                  <input
                    type="number"
                    value={draft.luck}
                    onChange={(e) => setDraft({ ...draft, luck: Number(e.target.value) })}
                    className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-3 py-1.5 font-mono"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[var(--text-muted)]">魔法值 (MP)</span>
                  <input
                    type="number"
                    value={draft.mp}
                    onChange={(e) => setDraft({ ...draft, mp: Number(e.target.value) })}
                    className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-3 py-1.5 font-mono"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[var(--text-muted)]">MP 上限</span>
                  <input
                    type="number"
                    value={draft.maxMp}
                    onChange={(e) => setDraft({ ...draft, maxMp: Math.max(0, Number(e.target.value)) })}
                    className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-3 py-1.5 font-mono"
                  />
                </label>
              </>
            )}
          </div>

          {/* Core Attributes */}
          {attrEntries.length > 0 && (
            <div className="space-y-2">
              <div className="font-semibold text-[var(--text-muted)] uppercase tracking-wider text-[11px]">
                基础属性 ({isDnd ? '属性与调整值' : 'CoC 百分制属性'})
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2">
                {attrEntries.map(([key, val]) => (
                  <label
                    key={key}
                    className="rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] p-2 space-y-1"
                  >
                    <div className="flex items-center justify-between text-[10px] text-[var(--text-muted)]">
                      <span className="font-mono font-semibold">{key}</span>
                      {isDnd && (
                        <span className="text-[var(--accent)] font-mono font-bold">
                          {formatDndModifier(val)}
                        </span>
                      )}
                    </div>
                    <input
                      type="number"
                      value={val}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          attributes: { ...(draft.attributes ?? {}), [key]: Number(e.target.value) }
                        })
                      }
                      className="w-full rounded border border-[var(--border)] bg-[var(--bg-input)] px-2 py-1 font-mono text-xs"
                    />
                  </label>
                ))}
              </div>
            </div>
          )}

          {/* Skills */}
          <div className="space-y-2">
            <div className="font-semibold text-[var(--text-muted)] uppercase tracking-wider text-[11px]">
              技能与熟练加值 ({skillEntries.length})
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {skillEntries.map(([name, val]) => (
                <div
                  key={name}
                  className="flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] px-2.5 py-1.5"
                >
                  <span className="flex-1 font-medium" title={name}>
                    {name}
                  </span>
                  <input
                    type="number"
                    value={val}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        skills: { ...draft.skills, [name]: Number(e.target.value) }
                      })
                    }
                    className="w-14 rounded border border-[var(--border)] bg-[var(--bg-input)] px-1.5 py-0.5 text-right font-mono"
                  />
                  <button
                    type="button"
                    title="移除技能"
                    onClick={() => {
                      const nextSkills = { ...draft.skills };
                      delete nextSkills[name];
                      setDraft({ ...draft, skills: nextSkills });
                    }}
                    className="p-0.5 text-[var(--text-muted)] hover:text-[var(--danger)] cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
            <div className="flex gap-2 pt-1">
              <input
                type="text"
                placeholder="新增技能名（如：心理学 / 隐匿）"
                value={newSkillName}
                onChange={(e) => setNewSkillName(e.target.value)}
                className="flex-1 rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-2.5 py-1.5"
              />
              <input
                type="number"
                value={newSkillValue}
                onChange={(e) => setNewSkillValue(e.target.value)}
                className="w-20 rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-2.5 py-1.5 font-mono"
              />
              <button
                type="button"
                onClick={addSkill}
                className="px-3 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                添加技能
              </button>
            </div>
          </div>

          {/* Inventory */}
          <div className="space-y-2">
            <div className="font-semibold text-[var(--text-muted)] uppercase tracking-wider text-[11px]">
              随身物品 ({draft.inventory.length})
            </div>
            <div className="flex flex-wrap gap-1.5">
              {draft.inventory.map((item, idx) => (
                <span
                  key={`${item}-${idx}`}
                  className="inline-flex items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--bg-elevated)] px-2 py-1 text-[11px]"
                >
                  <Plate inspect name={item} family="gear" className="size-7 rounded"/>{item}
                  <button
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        inventory: draft.inventory.filter((_, i) => i !== idx)
                      })
                    }
                    className="text-[var(--text-muted)] hover:text-[var(--danger)] cursor-pointer"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="添加装备或线索物（如：黄铜手电、治疗药水）"
                value={newItemText}
                onChange={(e) => setNewItemText(e.target.value)}
                className="flex-1 rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-2.5 py-1.5"
              />
              <button
                type="button"
                onClick={addItem}
                className="px-3 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                放入背包
              </button>
            </div>
          </div>

          {/* Notes */}
          <label className="space-y-1 block">
            <span className="font-semibold text-[var(--text-muted)] uppercase tracking-wider text-[11px]">
              人物背景与备注
            </span>
            <textarea
              rows={3}
              value={draft.notes ?? ''}
              onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
              placeholder="记录人物性格、羁绊、特长或临时状态..."
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-3 py-2 text-xs"
            />
          </label>

          <div className="flex justify-end gap-2 desk-actions border-t border-[var(--border)]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-[var(--border)] text-xs cursor-pointer"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
            >
              <Save className="w-3.5 h-3.5" />
              保存人物卡
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
