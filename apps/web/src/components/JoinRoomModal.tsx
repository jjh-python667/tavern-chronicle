import { useEffect, useState } from 'react';
import { getPlayStyleMeta } from '@tavern/core/browser';
import { BookOpen, Dices, LogIn, MapPin, RotateCcw, Shield, Sparkles, Users, X } from 'lucide-react';
import { getRecoverableSeatSession } from '../api/client';
import { useAppStore } from '../store/useAppStore';
import type { InvestigatorState, RoomPreview, SeatSession } from '../types/api';
import { COC_BEGINNER_ARCHETYPES, DND_BEGINNER_ARCHETYPES, MODE_EXPLAINERS } from '../utils/beginnerGuide';

const RANDOM_NAMES = ['陆遥', '沈知意', '顾言', '叶岚', '周景行', '林清晏'];
const RANDOM_OCCUPATIONS = ['私家侦探', '民俗学者', '摄影记者', '法医助理', '古籍修复师', '无线电爱好者'];

export function JoinRoomModal({
  initialCode,
  canDismiss,
  onClose
}: {
  initialCode?: string | null;
  canDismiss: boolean;
  onClose: () => void;
}) {
  const { previewRoom, joinRoom, restoreSeatSession, generateInvestigator, seatSession } = useAppStore();
  const [code, setCode] = useState(initialCode ?? '');
  const [recoverable, setRecoverable] = useState<SeatSession | null>(() =>
    seatSession ? null : getRecoverableSeatSession()
  );
  const [preview, setPreview] = useState<RoomPreview | null>(null);
  const [playerName, setPlayerName] = useState('');
  const [selectedSeatId, setSelectedSeatId] = useState<string>('');
  const [occupation, setOccupation] = useState('私家侦探');
  const [selectedArchetypeId, setSelectedArchetypeId] = useState<string>('');
  const [generatedInv, setGeneratedInv] = useState<InvestigatorState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLookup = async (targetCode: string) => {
    const clean = targetCode.trim().toUpperCase();
    if (!clean) return;
    setBusy(true);
    setError(null);
    try {
      const info = await previewRoom(clean);
      setPreview(info);
      setGeneratedInv(null);
      setSelectedArchetypeId('');
      if (info.rulesetPackId === 'dnd5e-subset') {
        setOccupation('人类战士 (Lv.1)');
      } else {
        setOccupation('私家侦探');
      }
      const unclaimed = info.seats.find((s) => !s.claimedBy);
      setSelectedSeatId(unclaimed ? unclaimed.id : '__new__');
    } catch (err) {
      setPreview(null);
      setError(err instanceof Error ? err.message : '找不到该房间邀请码');
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (initialCode) {
      void handleLookup(initialCode);
    }
  }, [initialCode]);

  useEffect(() => {
    if (!canDismiss) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [canDismiss, onClose]);

  const rollForOccupation = async (targetRuleset: string, nextOcc: string) => {
    setBusy(true);
    try {
      const inv = await generateInvestigator(targetRuleset, playerName.trim() || '新角色', nextOcc);
      setGeneratedInv(inv);
    } catch (err) {
      setError(err instanceof Error ? err.message : '自动车卡失败');
    } finally {
      setBusy(false);
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!preview || !playerName.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await joinRoom({
        roomCode: preview.roomCode,
        playerName: playerName.trim(),
        seatId: selectedSeatId && selectedSeatId !== '__new__' ? selectedSeatId : undefined,
        occupation: selectedSeatId === '__new__' ? occupation : undefined,
        investigator:
          selectedSeatId === '__new__' && generatedInv
            ? { ...generatedInv, name: playerName.trim(), occupation }
            : undefined
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : '加入房间失败');
    } finally {
      setBusy(false);
    }
  };

  const isDnd = preview?.rulesetPackId === 'dnd5e-subset';
  const archetypes = isDnd ? DND_BEGINNER_ARCHETYPES : COC_BEGINNER_ARCHETYPES;

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-2xl max-h-[92dvh] rounded-2xl border border-[var(--border)] bg-[var(--bg-panel)] shadow-2xl overflow-y-auto"
      >
        <div className="px-5 py-3.5 border-b border-[var(--border)] flex items-center justify-between sticky top-0 bg-[var(--bg-panel)] z-10">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-[var(--accent)]" />
            <h2 className="text-base font-semibold">加入好友跑团房间</h2>
          </div>
          {canDismiss && (
            <button
              type="button"
              aria-label="关闭加入房间弹窗"
              onClick={onClose}
              className="p-1 rounded hover:bg-[var(--bg-elevated)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="p-4 sm:p-5 space-y-4 text-xs sm:text-sm">
          {recoverable && !seatSession && (
            <div className="rounded-xl border border-[var(--success)]/45 bg-[var(--success)]/10 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="space-y-0.5 min-w-0">
                <div className="font-semibold text-[var(--success)]">
                  检测到上次未退出的联机席位（{recoverable.roomCode} · {recoverable.playerName}）
                </div>
                <div className="text-[11px] text-[var(--text-muted)]">
                  浏览器切后台或误关标签页？可直接免重新车卡无缝恢复原席位！
                </div>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  setError(null);
                  const ok = await restoreSeatSession(recoverable);
                  setBusy(false);
                  if (ok) {
                    onClose();
                  } else {
                    setRecoverable(null);
                    setError('上次席位令牌已被房主释放或过期，请重新输入邀请码加入。');
                  }
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[var(--success)] text-slate-950 font-semibold text-xs cursor-pointer shrink-0 disabled:opacity-50"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                一键无缝重连
              </button>
            </div>
          )}

          <div className="flex gap-2">
            <input
              type="text"
              placeholder="输入 6 位房间邀请码（如 A7K9P2）"
              value={code}
              onChange={(e) => {
                setCode(e.target.value.toUpperCase());
                setPreview(null);
                setError(null);
              }}
              className="flex-1 rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-3 py-2 font-mono uppercase tracking-wider"
            />
            <button
              type="button"
              disabled={busy || !code.trim()}
              onClick={() => handleLookup(code)}
              className="px-4 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] font-medium cursor-pointer disabled:opacity-40"
            >
              查找房间
            </button>
          </div>

          {error && (
            <div className="rounded-lg border border-[var(--danger)]/50 bg-[var(--danger)]/10 p-3 text-xs text-[var(--danger)]">
              {error}
            </div>
          )}

          {preview && (
            <form onSubmit={handleJoin} className="space-y-4 pt-2 border-t border-[var(--border)]">
              {/* Public Worldview & Rule Overview Card (strictly spoiler-free) */}
              <div className="rounded-xl border border-[var(--accent)]/40 bg-[var(--bg-elevated)] p-3.5 text-xs space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-bold text-sm text-[var(--accent)] inline-flex items-center gap-1.5">
                    <BookOpen className="w-4 h-4 shrink-0" />
                    {preview.campaignName}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                    <span className="px-2 py-0.5 rounded-full bg-[var(--info)]/15 text-[var(--info)] border border-[var(--info)]/30 font-semibold">
                      {isDnd ? 'D&D 5e 奇幻冒险' : 'CoC 7e 悬疑调查'}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-[var(--bg-panel)] border border-[var(--border)] text-[var(--text-muted)]">
                      {preview.mode === 'human_gm' ? '真人 KP 主持' : 'AI-GM 主持'}
                    </span>
                    {preview.playStyle && (() => {
                      const style = getPlayStyleMeta(preview.playStyle);
                      return (
                        <span className="px-2 py-0.5 rounded-full bg-[var(--accent-soft)] border border-[var(--accent)]/40 text-[var(--accent)] font-medium">
                          {style.badge} {style.name}
                        </span>
                      );
                    })()}
                  </div>
                </div>

                {preview.worldSynopsis && (
                  <p className="text-[var(--text-main)] leading-relaxed">{preview.worldSynopsis}</p>
                )}

                {preview.scene && (
                  <div className="inline-flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                    <MapPin className="w-3.5 h-3.5 text-[var(--accent)]" />
                    <span>当前舞台：{preview.scene.location}</span>
                    <span>· {preview.scene.time}</span>
                    <span>· 氛围：{preview.scene.tension}</span>
                  </div>
                )}

                <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-panel)] px-2.5 py-2 text-[11px] text-[var(--text-muted)] space-y-0.5 leading-relaxed">
                  <div>
                    <strong className="text-[var(--text-main)]">怎么玩：</strong>
                    {isDnd
                      ? '输入大白话行动或点下方建议卡即可游玩。检定掷 1d20 + 加值 ≥ DC 算成功（越高越好），法术位消耗后长休回满。'
                      : '输入大白话行动或点下方建议卡即可游玩。检定掷 1d100 ≤ 技能值算成功（越低越好），目睹怪异会扣 SAN，失败可烧幸运救场。'}
                  </div>
                  <div>
                    <strong className="text-[var(--text-main)]">本房模式：</strong>
                    {preview.mode === 'human_gm'
                      ? MODE_EXPLAINERS.human_gm.howItWorks
                      : MODE_EXPLAINERS.ai_gm.howItWorks}
                  </div>
                </div>
              </div>

              {/* Player Nickname */}
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-[var(--text-muted)]">你的联机昵称（全桌队友可见）</span>
                  <button
                    type="button"
                    onClick={() => {
                      setPlayerName(RANDOM_NAMES[Math.floor(Math.random() * RANDOM_NAMES.length)]);
                      if (!isDnd) {
                        setOccupation(RANDOM_OCCUPATIONS[Math.floor(Math.random() * RANDOM_OCCUPATIONS.length)]);
                      }
                    }}
                    className="inline-flex items-center gap-1 text-[11px] text-[var(--accent)] hover:underline cursor-pointer"
                  >
                    <Dices className="w-3 h-3" />
                    帮我随机取名
                  </button>
                </div>
                <input
                  required
                  type="text"
                  placeholder="例如：阿哲"
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-3 py-2 text-xs"
                />
              </div>

              {/* Visual Character Role Cards */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[var(--text-main)] inline-flex items-center gap-1.5">
                    <Shield className="w-3.5 h-3.5 text-[var(--accent)]" />
                    选择要扮演的预设角色卡（新手强烈推荐直接认领）
                  </span>
                  <span className="text-[10px] text-[var(--text-muted)]">开箱即玩 · 零算点</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-64 overflow-y-auto pr-0.5">
                  {preview.seats.map((s) => {
                    const taken = Boolean(s.claimedBy);
                    const inv = s.investigator;
                    const selected = selectedSeatId === s.id;
                    return (
                      <label
                        key={s.id}
                        className={`rounded-xl border p-3 text-xs space-y-1.5 transition-colors ${
                          taken ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
                        } ${
                          selected
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                            : 'border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <input
                              type="radio"
                              name="seatChoice"
                              disabled={taken}
                              checked={selected}
                              onChange={() => setSelectedSeatId(s.id)}
                            />
                            <div className="min-w-0">
                              <div className="font-semibold text-[var(--text-main)] truncate">{s.name}</div>
                              {inv && (
                                <div className="text-[10px] text-[var(--text-muted)] truncate">{inv.occupation}</div>
                              )}
                            </div>
                          </div>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] shrink-0 ${
                              taken
                                ? 'bg-[var(--bg-input)] text-[var(--text-muted)]'
                                : 'bg-[var(--success)]/15 text-[var(--success)] font-medium'
                            }`}
                          >
                            {taken ? `已被 ${s.claimedBy} 认领` : '可认领'}
                          </span>
                        </div>

                        {inv && (
                          <>
                            <div className="font-mono text-[10px] text-[var(--accent)] flex flex-wrap gap-x-2">
                              <span>
                                HP {inv.hp}/{inv.maxHp}
                              </span>
                              {isDnd ? (
                                <>
                                  <span>AC {inv.ac ?? 12}</span>
                                  <span>Lv.{inv.level ?? 1}</span>
                                </>
                              ) : (
                                <>
                                  <span>SAN {inv.san}</span>
                                  <span>幸运 {inv.luck}</span>
                                </>
                              )}
                            </div>
                            {inv.topSkills.length > 0 && (
                              <div className="flex flex-wrap gap-1">
                                {inv.topSkills.map((sk) => (
                                  <span
                                    key={sk.name}
                                    className="px-1.5 py-0.2 rounded bg-[var(--bg-panel)] border border-[var(--border)] text-[10px] font-mono text-[var(--text-muted)]"
                                  >
                                    {sk.name} {isDnd ? (sk.value >= 0 ? `+${sk.value}` : sk.value) : sk.value}
                                  </span>
                                ))}
                              </div>
                            )}
                            {inv.notes && (
                              <p className="text-[10px] leading-relaxed text-[var(--text-muted)]">{inv.notes}</p>
                            )}
                          </>
                        )}
                      </label>
                    );
                  })}

                  <label
                    className={`sm:col-span-2 flex items-center justify-between rounded-xl border px-3 py-2.5 text-xs cursor-pointer ${
                      selectedSeatId === '__new__'
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                        : 'border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="seatChoice"
                        checked={selectedSeatId === '__new__'}
                        onChange={() => setSelectedSeatId('__new__')}
                      />
                      <div>
                        <div className="font-semibold text-[var(--text-main)]">+ 新建我自己的原创角色席位</div>
                        <div className="text-[10px] text-[var(--text-muted)]">
                          点选下方职业模板自动掷骰生成属性，适合预设卡已满或想自定职业时使用
                        </div>
                      </div>
                    </div>
                  </label>
                </div>
              </div>

              {/* New Custom Character Archetype Picker */}
              {selectedSeatId === '__new__' && (
                <div className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[var(--text-main)] inline-flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-[var(--accent)]" />
                      选择新手职业定位（点选即自动掷骰车卡）
                    </span>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void rollForOccupation(preview.rulesetPackId, occupation)}
                      className="inline-flex items-center gap-1 text-[11px] text-[var(--accent)] hover:underline cursor-pointer"
                    >
                      <Dices className="w-3 h-3" />
                      {isDnd ? '重掷 4d6k3 属性' : '重掷 3d6×5 属性'}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {archetypes.map((arch) => {
                      const active = selectedArchetypeId === arch.id;
                      return (
                        <button
                          key={arch.id}
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            setSelectedArchetypeId(arch.id);
                            setOccupation(arch.occupation);
                            void rollForOccupation(preview.rulesetPackId, arch.occupation);
                          }}
                          className={`text-left rounded-lg border p-2.5 text-[11px] space-y-1 cursor-pointer transition-colors ${
                            active
                              ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                              : 'border-[var(--border)] bg-[var(--bg-panel)] hover:border-[var(--accent)]/60'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-semibold text-[var(--text-main)]">{arch.label}</span>
                            <span className="px-1.5 py-0.2 rounded bg-[var(--bg-elevated)] border border-[var(--border)] text-[10px] text-[var(--accent)]">
                              {arch.tag}
                            </span>
                          </div>
                          <div className="text-[10px] text-[var(--text-muted)] leading-relaxed">{arch.howItPlays}</div>
                          <div className="text-[10px] text-[var(--text-muted)] leading-relaxed opacity-90">
                            {arch.consequenceHint}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="space-y-1">
                    <span className="text-[11px] text-[var(--text-muted)]">
                      {isDnd ? '自定义职业 / 种族名称' : '自定义职业名称'}
                    </span>
                    <input
                      type="text"
                      value={occupation}
                      onChange={(e) => setOccupation(e.target.value)}
                      className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-3 py-2 text-xs"
                    />
                  </div>

                  {generatedInv && (
                    <div className="rounded-lg border border-[var(--accent)]/40 bg-[var(--bg-panel)] p-2.5 text-[11px] space-y-1">
                      <div className="font-semibold text-[var(--accent)]">
                        已生成数值：HP {generatedInv.maxHp}
                        {isDnd
                          ? ` · AC ${generatedInv.ac ?? 12} · Lv.${generatedInv.level ?? 1}`
                          : ` · SAN ${generatedInv.san} · 幸运 ${generatedInv.luck}`}
                      </div>
                      {generatedInv.attributes && (
                        <div className="font-mono text-[10px] text-[var(--text-muted)] flex flex-wrap gap-x-2">
                          {Object.entries(generatedInv.attributes).map(([k, v]) => (
                            <span key={k}>
                              {k}:{v}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={busy || !playerName.trim()}
                className="w-full py-2.5 rounded-xl bg-[var(--accent)] text-[var(--accent-fg)] font-semibold text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40"
              >
                <LogIn className="w-4 h-4" />
                加入桌面开始跑团
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
