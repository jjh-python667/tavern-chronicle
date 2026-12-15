import { useEffect, useState } from 'react';
import { DEDUCTION_DIFFICULTY_LIST, DIRECTOR_TIER_LABELS } from '@tavern/core/browser';
import { Bot, ChevronDown, ChevronUp, Image as ImageIcon, Send, Sparkles, Target } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import type { DeductionDifficulty, NarrativeFilterStage } from '../types/api';

export default function KpCopilotPanel() {
  const { campaignState, gmDraft, isDrafting, clearGmDraft, requestGmDraft, publishGmNarration,
    requestCheck, shareHandout, isStreaming, updateDirectorConfig, sendTurn } = useAppStore();
  const seats = campaignState?.seats ?? [];
  const playerTargetSeats = seats.filter((s) => s.role === 'player' || s.role === 'ai_npc');
  const [gmHint, setGmHint] = useState('');
  const [gmText, setGmText] = useState('');
  const [gmTargetSeatId, setGmTargetSeatId] = useState('');
  const [kpExpanded, setKpExpanded] = useState(false);
  const [kpTab, setKpTab] = useState<'draft' | 'check' | 'handout' | 'director'>('draft');
  const [reqTargetSeatId, setReqTargetSeatId] = useState('all');
  const [reqSkillName, setReqSkillName] = useState('侦查');
  const [reqDifficulty, setReqDifficulty] = useState<'regular' | 'hard' | 'extreme'>('regular');
  const [reqReason, setReqReason] = useState('');

  const [handoutTitle, setHandoutTitle] = useState('');
  const [handoutCaption, setHandoutCaption] = useState('');
  const [handoutTargetSeatId, setHandoutTargetSeatId] = useState('');
  const [handoutImageDataUrl, setHandoutImageDataUrl] = useState<string | null>(null);
  const [handoutError, setHandoutError] = useState<string | null>(null);
  useEffect(() => {
    if (gmDraft) {
      setGmText(gmDraft.draftText);
      setKpExpanded(true);
    }
  }, [gmDraft]);

  return (
    <div className="rounded-xl border border-[var(--warning)]/40 bg-[var(--warning)]/5 overflow-hidden">
      <button
        type="button"
        onClick={() => setKpExpanded((v) => !v)}
        className="w-full px-3 py-2 flex items-center justify-between gap-2 text-xs hover:bg-[var(--warning)]/10 cursor-pointer"
      >
        <span className="font-semibold text-[var(--warning)] inline-flex items-center gap-1.5">
          <Bot className="w-3.5 h-3.5" />
          KP / DM 协作台（AI 副手 / 点名检定 / 发图片线索）
          {(gmDraft || isDrafting) && (
            <span className="px-1.5 py-0.2 rounded bg-[var(--warning)] text-black text-[10px] font-semibold">
              {isDrafting ? '起草中' : '有草稿'}
            </span>
          )}
        </span>
        {kpExpanded ? (
          <ChevronDown className="w-4 h-4 text-[var(--warning)]" />
        ) : (
          <ChevronUp className="w-4 h-4 text-[var(--warning)]" />
        )}
      </button>

      {kpExpanded && (
        <div className="px-3 pb-3 pt-1 border-t border-[var(--warning)]/25 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--bg-input)] p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setKpTab('draft')}
                className={`px-2.5 py-0.5 rounded-md cursor-pointer ${
                  kpTab === 'draft' ? 'bg-[var(--warning)] text-black font-semibold' : 'text-[var(--text-muted)]'
                }`}
              >
                ✍️ 叙事/副手
              </button>
              <button
                type="button"
                onClick={() => setKpTab('check')}
                className={`px-2.5 py-0.5 rounded-md cursor-pointer ${
                  kpTab === 'check' ? 'bg-[var(--warning)] text-black font-semibold' : 'text-[var(--text-muted)]'
                }`}
              >
                🎯 点名检定
              </button>
              <button
                type="button"
                onClick={() => setKpTab('handout')}
                className={`px-2.5 py-0.5 rounded-md cursor-pointer ${
                  kpTab === 'handout' ? 'bg-[var(--warning)] text-black font-semibold' : 'text-[var(--text-muted)]'
                }`}
              >
                🖼️ 发图片线索
              </button>
              <button
                type="button"
                onClick={() => setKpTab('director')}
                className={`px-2.5 py-0.5 rounded-md cursor-pointer ${
                  kpTab === 'director' ? 'bg-[var(--warning)] text-black font-semibold' : 'text-[var(--text-muted)]'
                }`}
              >
                🎬 隐形导演
              </button>
            </div>
          </div>

      {kpTab === 'draft' && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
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
        </>
      )}

      {kpTab === 'check' && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!reqSkillName.trim() || isStreaming) return;
            const targetSeat = playerTargetSeats.find((s) => s.id === reqTargetSeatId);
            const ok = await requestCheck({
              targetSeatId: reqTargetSeatId || 'all',
              targetName: targetSeat?.name ?? '全桌调查员',
              actorId: targetSeat?.actorId ?? undefined,
              skillName: reqSkillName.trim(),
              difficulty: reqDifficulty,
              reason: reqReason.trim() || '主持人要求进行检定'
            });
            if (ok) setReqReason('');
          }}
          className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs"
        >
          <select
            value={reqTargetSeatId}
            onChange={(e) => setReqTargetSeatId(e.target.value)}
            className="rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-2 py-1.5"
          >
            <option value="all">全桌玩家</option>
            {playerTargetSeats.map((s) => (
              <option key={s.id} value={s.id}>
                {s.claimedBy ? `${s.claimedBy} (${s.name})` : s.name}
              </option>
            ))}
          </select>
          <input
            type="text"
            placeholder="技能名（如 侦查 / 察觉）"
            value={reqSkillName}
            onChange={(e) => setReqSkillName(e.target.value)}
            className="rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-2 py-1.5"
          />
          <select
            value={reqDifficulty}
            onChange={(e) => setReqDifficulty(e.target.value as 'regular' | 'hard' | 'extreme')}
            className="rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-2 py-1.5"
          >
            <option value="regular">常规难度</option>
            <option value="hard">困难 (1/2 / DC15)</option>
            <option value="extreme">极难 (1/5 / DC20)</option>
          </select>
          <button
            type="submit"
            disabled={isStreaming || !reqSkillName.trim()}
            className="rounded-lg bg-[var(--warning)] text-black font-semibold px-3 py-1.5 inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-40"
          >
            <Target className="w-3.5 h-3.5" />
            发起点名检定
          </button>
          <input
            type="text"
            placeholder="事由说明（如：观察书架后方隐藏暗门，可选）"
            value={reqReason}
            onChange={(e) => setReqReason(e.target.value)}
            className="col-span-2 sm:col-span-4 rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-2.5 py-1.5"
          />
        </form>
      )}

      {kpTab === 'handout' && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!handoutTitle.trim() || isStreaming) return;
            const ok = await shareHandout({
              title: handoutTitle.trim(),
              caption: handoutCaption.trim(),
              imageDataUrl: handoutImageDataUrl ?? undefined,
              targetSeatId: handoutTargetSeatId || null
            });
            if (ok) {
              setHandoutTitle('');
              setHandoutCaption('');
              setHandoutImageDataUrl(null);
              setHandoutError(null);
            }
          }}
          className="space-y-2 text-xs"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="text"
              placeholder="线索 / 展示物标题"
              value={handoutTitle}
              onChange={(e) => setHandoutTitle(e.target.value)}
              className="rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-2.5 py-1.5"
            />
            <select
              value={handoutTargetSeatId}
              onChange={(e) => setHandoutTargetSeatId(e.target.value)}
              className="rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-2 py-1.5"
            >
              <option value="">全桌公开展示</option>
              {playerTargetSeats.map((s) => (
                <option key={s.id} value={s.id}>
                  仅展示给：{s.name}
                </option>
              ))}
            </select>
            <label className="rounded-lg border border-dashed border-[var(--border-strong)] hover:border-[var(--accent)] px-2.5 py-1.5 text-center cursor-pointer truncate">
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  setHandoutError(null);
                  if (f.size > 2_500_000) {
                    setHandoutError('图片过大（请压缩至 2.5MB 以内）');
                    return;
                  }
                  const reader = new FileReader();
                  reader.onload = () => {
                    const res = typeof reader.result === 'string' ? reader.result : '';
                    if (res.length > 3_400_000) {
                      setHandoutError('图片编码超出大小限制，请选择更小的图片');
                      return;
                    }
                    setHandoutImageDataUrl(res);
                  };
                  reader.readAsDataURL(f);
                }}
              />
              {handoutImageDataUrl ? '已选图片（点击更换）' : '+ 上传图片/地图 (<2.5MB)'}
            </label>
          </div>
          {handoutError && <div className="text-[var(--danger)]">{handoutError}</div>}
          <div className="flex gap-2 items-end">
            <input
              type="text"
              placeholder="线索文字说明 / 档案摘录（可选）"
              value={handoutCaption}
              onChange={(e) => setHandoutCaption(e.target.value)}
              className="flex-1 rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-2.5 py-1.5"
            />
            <button
              type="submit"
              disabled={isStreaming || !handoutTitle.trim()}
              className="px-3 py-1.5 rounded-lg bg-[var(--warning)] text-black font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 shrink-0"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              发送展示物
            </button>
          </div>
        </form>
      )}

      {kpTab === 'director' && (() => {
        const dir = campaignState?.projectedState.director;
        const meta = campaignState?.projectedState.meta;
        const diff = dir?.deductionDifficulty ?? campaignState?.campaign.deductionDifficulty ?? 'classic_mystery';
        const isLockedHardcore = diff === 'abyss_hardcore' || dir?.lockedReason === 'abyss_hardcore';
        const isLockedDisabled = !isLockedHardcore && (dir?.lockedReason === 'disabled' || dir?.enabled === false);
        const tierLabel = dir ? DIRECTOR_TIER_LABELS[dir.tier] : DIRECTOR_TIER_LABELS.BALANCED;
        const silentPairs = Object.entries(dir?.signals.silentPlayerTurns ?? {}).filter(([, v]) => v > 0);
        const dirDirective = dir?.activeDirective;

        return (
          <div className="space-y-2.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="px-2 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border)] font-semibold text-[var(--text-main)]">
                  当前水位：{tierLabel}
                </span>
                {isLockedHardcore && (
                  <span className="px-2 py-0.5 rounded bg-[var(--danger)]/15 text-[var(--danger)] font-semibold text-[11px]">
                    深渊硬核锁定 BALANCED（零扶助）
                  </span>
                )}
                {isLockedDisabled && (
                  <span className="px-2 py-0.5 rounded bg-[var(--bg-elevated)] text-[var(--text-muted)] text-[11px]">
                    动态导演已关闭
                  </span>
                )}
              </div>
              <span className="text-[11px] font-mono text-[var(--text-muted)]">
                冷却：{dir && dir.cooldownRemaining > 0 ? `还需 ${dir.cooldownRemaining} 轮` : '已就绪'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] p-2.5">
              <label className="flex items-center justify-between gap-2 cursor-pointer">
                <span className="font-medium text-[var(--text-main)]">启用动态导演（隐形微调）</span>
                <input
                  type="checkbox"
                  disabled={isLockedHardcore || isStreaming}
                  checked={!isLockedHardcore && (dir?.enabled ?? campaignState?.campaign.directorEnabled ?? true)}
                  onChange={(e) => void updateDirectorConfig({ directorEnabled: e.target.checked })}
                />
              </label>
              <label className="flex items-center justify-between gap-2">
                <span className="text-[var(--text-muted)] shrink-0">推理档位</span>
                <select
                  disabled={isStreaming}
                  value={diff}
                  onChange={(e) =>
                    void updateDirectorConfig({ deductionDifficulty: e.target.value as DeductionDifficulty })
                  }
                  className="rounded border border-[var(--border)] bg-[var(--bg-input)] px-2 py-1 text-[11px]"
                >
                  {DEDUCTION_DIFFICULTY_LIST.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.badge} {d.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {dir && (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[11px]">
                  <div className="rounded border border-[var(--border)] bg-[var(--bg-elevated)] px-2 py-1.5">
                    <div className="text-[var(--text-muted)]">无关键线索轮次</div>
                    <div className="font-mono font-semibold text-[var(--text-main)]">{dir.signals.turnsSinceKeyClue}</div>
                  </div>
                  <div className="rounded border border-[var(--border)] bg-[var(--bg-elevated)] px-2 py-1.5">
                    <div className="text-[var(--text-muted)]">连续失败</div>
                    <div className="font-mono font-semibold text-[var(--text-main)]">{dir.signals.recentFailStreak}</div>
                  </div>
                  <div className="rounded border border-[var(--border)] bg-[var(--bg-elevated)] px-2 py-1.5">
                    <div className="text-[var(--text-muted)]">全队平均资源</div>
                    <div className="font-mono font-semibold text-[var(--text-main)]">
                      {Math.round(dir.signals.avgResourceRatio * 100)}%
                    </div>
                  </div>
                  <div className="rounded border border-[var(--border)] bg-[var(--bg-elevated)] px-2 py-1.5">
                    <div className="text-[var(--text-muted)]">静默玩家席位</div>
                    <div className="font-mono font-semibold text-[var(--text-main)] truncate">
                      {silentPairs.length > 0 ? silentPairs.map(([s, n]) => `${s}:${n}`).join(', ') : '无'}
                    </div>
                  </div>
                </div>

                {dirDirective && (
                  <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-input)] p-2 space-y-1 text-[11px]">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span>
                        <strong>Fail-Forward：</strong>
                        {dirDirective.failForwardEnabled ? '开启（关键线索带代价给牌）' : '关闭'}
                      </span>
                      <span>
                        <strong>节奏修正：</strong>
                        时钟 {dirDirective.pacingAdjustment.clockDeltaMod >= 0 ? `+${dirDirective.pacingAdjustment.clockDeltaMod}` : dirDirective.pacingAdjustment.clockDeltaMod}
                      </span>
                      {dirDirective.spotlightTarget && (
                        <span className="text-[var(--accent)]">
                          <strong>聚光灯：</strong>
                          {dirDirective.spotlightTarget.actorName}（已静默 {dirDirective.spotlightTarget.silentTurns} 轮）
                        </span>
                      )}
                    </div>
                    {dirDirective.activeHint && (
                      <div className="text-[var(--accent)]">
                        <strong>解锁提示 [{dirDirective.activeHint.tier}]：</strong>
                        {dirDirective.activeHint.text}
                      </div>
                    )}
                  </div>
                )}

                {dir.history.length > 0 && (
                  <div className="space-y-1">
                    <div className="text-[11px] font-semibold text-[var(--text-muted)]">介入变更记录 ({dir.history.length})</div>
                    <div className="max-h-28 overflow-y-auto space-y-1 pr-1">
                      {dir.history.slice(-8).reverse().map((h, idx) => (
                        <div key={idx} className="rounded border border-[var(--border)]/70 bg-[var(--bg-elevated)] px-2 py-1 text-[10px]">
                          <span className="font-mono font-semibold">R{h.round}</span> · {h.fromTier} → {h.toTier} · {h.reason}
                          {h.levers.length > 0 && <span className="text-[var(--text-muted)]">（{h.levers.join('；')}）</span>}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}

            {meta && (meta.narrativeFilter?.enabled || meta.blindZone?.enabled || meta.loopSlice?.enabled) && (
              <div className="rounded-lg border border-[var(--warning)]/35 bg-[var(--warning)]/5 p-2 space-y-1.5 text-[11px]">
                <div className="font-semibold text-[var(--warning)]">元叙事控制台（仅 KP 可见）</div>
                <div className="flex flex-wrap items-center gap-2">
                  {meta.narrativeFilter?.enabled && (
                    <label className="inline-flex items-center gap-1.5">
                      <span>叙述滤镜：</span>
                      <select
                        disabled={isStreaming}
                        value={meta.narrativeFilter.stage}
                        onChange={(e) =>
                          void sendTurn({
                            directCommand: {
                              actionType: 'SET_NARRATIVE_FILTER',
                              seatRole: 'gm',
                              payload: { stage: e.target.value as NarrativeFilterStage }
                            }
                          })
                        }
                        className="rounded border border-[var(--border)] bg-[var(--bg-input)] px-1.5 py-0.5"
                      >
                        <option value="disguised">伪装 (disguised)</option>
                        <option value="glitching">裂隙 (glitching)</option>
                        <option value="exposed">撕破面具 (exposed)</option>
                      </select>
                    </label>
                  )}
                  {meta.blindZone?.enabled && (
                    <button
                      type="button"
                      disabled={isStreaming}
                      onClick={() =>
                        void sendTurn({
                          directCommand: {
                            actionType: 'TOGGLE_SENSOR_ZONE',
                            seatRole: 'gm',
                            payload: {
                              global: !meta.blindZone?.globalSensorOffline,
                              offline: !meta.blindZone?.globalSensorOffline
                            }
                          }
                        })
                      }
                      className="px-2 py-0.5 rounded border border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] cursor-pointer"
                    >
                      全局传感器：{meta.blindZone.globalSensorOffline ? '已离线（盲区开启）' : '在线监控'}
                    </button>
                  )}
                  {meta.loopSlice?.enabled && (
                    <span className="text-[var(--text-muted)]">
                      轮回切片：{Object.entries(meta.loopSlice.seatSlices).map(([k, v]) =>
                        (seats.find(s => s.id === k)?.name ?? '船员') + ' · ' +
                        (meta.loopSlice?.slices.find(s => s.id === v)?.label ?? '未分轨')
                      ).join(' / ') || meta.loopSlice.slices.find(s => s.id === meta.loopSlice?.defaultSliceId)?.label}
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
        );
      })()}
        </div>
      )}
    </div>
  );
}
