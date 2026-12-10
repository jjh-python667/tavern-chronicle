import { useEffect, useState } from 'react';
import { Dices, LogIn, Users, X } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import type { InvestigatorState, RoomPreview } from '../types/api';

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
  const { previewRoom, joinRoom, generateInvestigator } = useAppStore();
  const [code, setCode] = useState(initialCode ?? '');
  const [preview, setPreview] = useState<RoomPreview | null>(null);
  const [playerName, setPlayerName] = useState('');
  const [selectedSeatId, setSelectedSeatId] = useState<string>('');
  const [occupation, setOccupation] = useState('大学生');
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
      if (info.rulesetPackId === 'dnd5e-subset') {
        setOccupation('精灵游侠');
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

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl border border-[var(--border)] bg-[var(--bg-panel)] shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[var(--border)] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-[var(--accent)]" />
            <h2 className="text-base font-semibold">加入好友跑团 / 酒馆房间</h2>
          </div>
          {canDismiss && (
            <button type="button" onClick={onClose} className="p-1 rounded hover:bg-[var(--bg-elevated)] cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="p-5 space-y-4 text-xs sm:text-sm">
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
            <form onSubmit={handleJoin} className="space-y-3.5 pt-2 border-t border-[var(--border)]">
              <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3 text-xs space-y-1">
                <div className="font-bold text-sm text-[var(--accent)]">{preview.campaignName}</div>
                <div className="text-[var(--text-muted)]">
                  模式：{preview.mode === 'human_gm' ? '真人 KP + AI 副手' : preview.mode === 'ai_gm' ? 'AI-GM 主持' : '自由酒馆'} · 规则：{preview.rulesetPackId}
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-[var(--text-muted)]">你的昵称</span>
                  <button
                    type="button"
                    onClick={() => {
                      setPlayerName(RANDOM_NAMES[Math.floor(Math.random() * RANDOM_NAMES.length)]);
                      setOccupation(RANDOM_OCCUPATIONS[Math.floor(Math.random() * RANDOM_OCCUPATIONS.length)]);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] text-[var(--accent)] hover:underline cursor-pointer"
                  >
                    <Dices className="w-3 h-3" />
                    随机车卡建议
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

              <div className="space-y-1.5">
                <span className="text-xs text-[var(--text-muted)]">选择要扮演的角色席位</span>
                <div className="space-y-1.5 max-h-44 overflow-y-auto">
                  {preview.seats.map((s) => {
                    const taken = Boolean(s.claimedBy);
                    return (
                      <label
                        key={s.id}
                        className={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs cursor-pointer ${
                          selectedSeatId === s.id
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                            : 'border-[var(--border)] bg-[var(--bg-elevated)]'
                        } ${taken ? 'opacity-50' : ''}`}
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="radio"
                            name="seatChoice"
                            disabled={taken}
                            checked={selectedSeatId === s.id}
                            onChange={() => setSelectedSeatId(s.id)}
                          />
                          <span className="font-medium">{s.name}</span>
                        </div>
                        <span className="text-[11px] text-[var(--text-muted)]">
                          {taken ? `已被 ${s.claimedBy} 认领` : '可认领'}
                        </span>
                      </label>
                    );
                  })}
                  <label
                    className={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs cursor-pointer ${
                      selectedSeatId === '__new__'
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                        : 'border-[var(--border)] bg-[var(--bg-elevated)]'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="seatChoice"
                        checked={selectedSeatId === '__new__'}
                        onChange={() => setSelectedSeatId('__new__')}
                      />
                      <span className="font-medium">+ 新建我自己的调查员席位</span>
                    </div>
                  </label>
                </div>
              </div>

              {selectedSeatId === '__new__' && (
                <div className="space-y-2 rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-[var(--text-muted)]">
                      {preview.rulesetPackId === 'dnd5e-subset' ? '新角色职业 / 种族' : '新角色职业'}
                    </span>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          const inv = await generateInvestigator(
                            preview.rulesetPackId,
                            playerName.trim() || '新角色',
                            occupation
                          );
                          setGeneratedInv(inv);
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className="inline-flex items-center gap-1 text-[11px] text-[var(--accent)] hover:underline cursor-pointer"
                    >
                      <Dices className="w-3 h-3" />
                      {preview.rulesetPackId === 'dnd5e-subset'
                        ? '4d6k3 骰子车卡'
                        : '3d6×5 骰子车卡'}
                    </button>
                  </div>
                  <input
                    type="text"
                    value={occupation}
                    onChange={(e) => setOccupation(e.target.value)}
                    className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-3 py-2 text-xs"
                  />
                  {generatedInv && (
                    <div className="rounded-lg border border-[var(--accent)]/40 bg-[var(--bg-panel)] p-2 text-[11px] space-y-1">
                      <div className="font-semibold text-[var(--accent)]">
                        已生成数值：HP {generatedInv.maxHp}
                        {preview.rulesetPackId === 'dnd5e-subset'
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
