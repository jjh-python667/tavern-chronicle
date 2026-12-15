import { useEffect, useRef, useState } from 'react';
import {
  computeActiveContradictions,
  computePunchCardConflicts,
  resolveActiveLoopSliceId
} from '@tavern/core/browser';
import { AlertTriangle, Archive, ArrowLeftRight, GitCompare, KeyRound, Radio } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';

export default function MetaNarrativeDrawerSection() {
  const { campaignState, selectedInvId, seatSession, viewMode, sendTurn, isStreaming } = useAppStore();
  const [openDiffId, setOpenDiffId] = useState<string | null>(null);
  const [depositItem, setDepositItem] = useState('');
  const [radioDraft, setRadioDraft] = useState('');

  const auditRequested = useAppStore(s => s.auditRequested);
  const firstConflict = campaignState && auditRequested
    ? computePunchCardConflicts(campaignState.projectedState).find(c => c.hasConflict)?.card.id : undefined;
  const auditRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!auditRequested) return;
    if (firstConflict) {
      setOpenDiffId(firstConflict);
      auditRef.current?.focus();
      auditRef.current?.scrollIntoView({ block: 'center' });
    }
    useAppStore.setState({ auditRequested: false });
  }, [auditRequested, firstConflict]);

  const meta = campaignState?.projectedState.meta;
  if (!campaignState || !meta) return null;
  const { projectedState, campaign } = campaignState;

  const isHostOrGm = !seatSession && viewMode === 'gm_debug';
  const seatRole: 'gm' | 'player' = !seatSession ? 'gm' : 'player';
  const actingActorId =
    (seatSession?.seat.actorId && projectedState.investigators[seatSession.seat.actorId]
      ? seatSession.seat.actorId
      : '') ||
    (selectedInvId && projectedState.investigators[selectedInvId] ? selectedInvId : '') ||
    Object.values(projectedState.investigators).find((i) => !i.isEnemy)?.id ||
    '';
  const actor = actingActorId ? projectedState.investigators[actingActorId] : undefined;

  const diffMode = campaign.deductionDifficulty ?? projectedState.director?.deductionDifficulty ?? 'classic_mystery';
  const isStoryImmersion = diffMode === 'story_immersion';

  const ls = meta.loopSlice;
  const activeSliceId = ls?.enabled ? resolveActiveLoopSliceId(projectedState, seatSession?.seat.id, actingActorId) : undefined;
  const activeSliceDef = ls?.slices.find((s) => s.id === activeSliceId);

  const partnerLabel = ls?.slices.find(s => s.id === ls.soloPartner?.sliceId)?.label ?? '另一轮';
  const lm = meta.logMutation;
  const punchConflicts = lm?.enabled ? computePunchCardConflicts(projectedState) : [];
  const punchedClueIds = new Set((lm?.punchCards ?? []).map((p) => p.clueId));
  const punchableClues = projectedState.discoveredClues.filter((c) => !punchedClueIds.has(c.id));
  const punchRemaining = lm ? Math.max(0, lm.maxPunchCards - lm.punchCards.length) : 0;

  const cb = meta.contradictionBoard;
  const visibleClueIds = new Set(projectedState.discoveredClues.map((c) => c.id));
  const activeContradictions = cb?.enabled ? computeActiveContradictions(projectedState, visibleClueIds) : [];
  const clueMap = new Map(projectedState.discoveredClues.map((c) => [c.id, c]));

  if (!ls?.enabled && !lm?.enabled && !cb?.enabled) return null;

  return (
    <div className="space-y-3 pt-2 border-t border-[var(--border)]">
      {/* 1. Loop Slice & Anchor Vault */}
      {ls?.enabled && (
        <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] p-2.5 space-y-2 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-[var(--accent)] inline-flex items-center gap-1.5">
              <Archive className="w-3.5 h-3.5" />
              {ls.anchorVaultName || '跨轨传输锚点'}
            </span>
            {activeSliceDef && (
              <span className="px-1.5 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent)] text-[10px] font-mono">
                {activeSliceDef.label}
              </span>
            )}
          </div>
          {ls.anchorVault.length === 0 ? (
            <div className="text-[11px] text-[var(--text-muted)]">暂未存入跨轨物资。投递后其他轮回切片队友可领取。</div>
          ) : (
            <div className="space-y-1.5">
              {ls.anchorVault.map((entry) => (
                <div
                  key={entry.id}
                  className="rounded border border-[var(--border)] bg-[var(--bg-panel)] px-2 py-1.5 flex items-center justify-between gap-2 text-[11px]"
                >
                  <div className="min-w-0">
                    <div className="font-semibold truncate text-[var(--text-main)]">{entry.itemName}</div>
                    <div className="text-[10px] text-[var(--text-muted)]">
                      {entry.depositedByName} 存入
                      {entry.claimedByName ? ` · 已被 ${entry.claimedByName} 取走` : ' · 待领取'}
                    </div>
                  </div>
                  {!entry.claimedByActorId && actingActorId && (
                    <button
                      type="button"
                      disabled={isStreaming}
                      onClick={() =>
                        void sendTurn({
                          directCommand: {
                            actionType: 'CLAIM_ANCHOR_ITEM',
                            seatRole,
                            payload: { actorId: actingActorId, entryId: entry.id }
                          }
                        })
                      }
                      className="px-2 py-1 rounded border border-[var(--accent)]/60 bg-[var(--accent-soft)] text-[var(--accent)] font-semibold text-[10px] cursor-pointer disabled:opacity-40 shrink-0"
                    >
                      取走
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
          {actor && actor.inventory.length > 0 && (
            <div className="flex gap-1.5 pt-1">
              <select
                value={depositItem}
                onChange={(e) => setDepositItem(e.target.value)}
                className="flex-1 min-w-0 rounded border border-[var(--border)] bg-[var(--bg-input)] px-2 py-1 text-[11px]"
              >
                <option value="">选择随身物品投入跨轨锚点...</option>
                {actor.inventory.map((item, idx) => (
                  <option key={`${item}_${idx}`} value={item}>
                    {item}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={isStreaming || !depositItem}
                onClick={async () => {
                  const chosen = depositItem;
                  if (!chosen) return;
                  const ok = await sendTurn({
                    directCommand: {
                      actionType: 'DEPOSIT_ANCHOR_ITEM',
                      seatRole,
                      payload: { actorId: actor.id, itemName: chosen }
                    }
                  });
                  if (ok) setDepositItem('');
                }}
                className="px-2.5 py-1 rounded bg-[var(--accent)] text-[var(--accent-fg)] text-[11px] font-semibold cursor-pointer disabled:opacity-40 shrink-0"
              >
                投递
              </button>
            </div>
          )}

          {ls.soloPartner?.active && actingActorId && (
            <div className="mt-2 pt-2 border-t border-[var(--border)]/70 space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="font-semibold text-[var(--info)] inline-flex items-center gap-1">
                  <Radio className="w-3.5 h-3.5" />
                  {ls.soloPartner.radioChannelLabel} · {ls.soloPartner.partnerName}
                </span>
                <span className="px-1.5 py-0.5 rounded bg-[var(--info)]/15 text-[var(--info)] text-[10px] font-mono">
                  托管 {partnerLabel}
                </span>
              </div>
              {ls.soloPartner.relayedLog.length > 0 && (
                <div className="rounded border border-[var(--border)] bg-[var(--bg-panel)] p-1.5 space-y-1 max-h-24 overflow-y-auto text-[10px]">
                  {ls.soloPartner.relayedLog.slice(-3).map((entry, idx) => (
                    <div key={`${entry.round}_${idx}`} className="leading-snug text-[var(--text-main)]">
                      <span className="font-semibold text-[var(--info)]">[{ls.soloPartner!.partnerName}] </span>
                      <span>{entry.reply.replaceAll('loop_N_plus_1', '第 N+1 轮')}</span>
                    </div>
                  ))}
                </div>
              )}
              {ls.soloPartner.inventory.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {ls.soloPartner.inventory.map((item) => (
                    <button
                      key={item}
                      type="button"
                      disabled={isStreaming}
                      onClick={() =>
                        void sendTurn({
                          directCommand: {
                            actionType: 'RELAY_PARTNER_RADIO',
                            seatRole,
                            payload: {
                              actorId: actingActorId,
                              message: `请通过传输管把「${item}」送过来`,
                              requestItem: item
                            }
                          }
                        })
                      }
                      className="px-2 py-0.5 rounded border border-[var(--info)]/45 bg-[var(--info)]/10 text-[var(--info)] text-[10px] cursor-pointer disabled:opacity-40"
                    >
                      + 请搭档送回：{item}
                    </button>
                  ))}
                </div>
              )}
              <div className="flex gap-1.5">
                <input
                  type="text"
                  maxLength={180}
                  value={radioDraft}
                  onChange={(e) => setRadioDraft(e.target.value)}
                  placeholder={`呼叫 ${ls.soloPartner.partnerName}（${partnerLabel}）互通情报...`}
                  className="flex-1 min-w-0 rounded border border-[var(--border)] bg-[var(--bg-input)] px-2 py-1 text-[11px]"
                />
                <button
                  type="button"
                  disabled={isStreaming || !radioDraft.trim()}
                  onClick={async () => {
                    const msg = radioDraft.trim();
                    if (!msg) return;
                    const ok = await sendTurn({
                      directCommand: {
                        actionType: 'RELAY_PARTNER_RADIO',
                        seatRole,
                        payload: { actorId: actingActorId, message: msg }
                      }
                    });
                    if (ok) setRadioDraft('');
                  }}
                  className="px-2.5 py-1 rounded bg-[var(--info)] text-white text-[11px] font-semibold cursor-pointer disabled:opacity-40 shrink-0"
                >
                  跨轨呼叫
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 2. Punch Card Snapshot & Silent History Conflict Diff */}
      {lm?.enabled && (
        <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] p-2.5 space-y-2 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-[var(--text-main)] inline-flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5 text-[var(--accent)]" />
              机械打孔备忘卡
            </span>
            <span className="text-[10px] font-mono text-[var(--text-muted)]">
              剩余孔位 {punchRemaining}/{lm.maxPunchCards}
            </span>
          </div>

          {actingActorId && punchRemaining > 0 && punchableClues.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {punchableClues.slice(0, 4).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  disabled={isStreaming}
                  onClick={() =>
                    void sendTurn({
                      directCommand: {
                        actionType: 'PUNCH_CLUE_CARD',
                        seatRole,
                        payload: { actorId: actingActorId, clueId: c.id }
                      }
                    })
                  }
                  className="px-2 py-0.5 rounded border border-[var(--border)] bg-[var(--bg-panel)] hover:border-[var(--accent)] text-[10px] text-[var(--text-main)] cursor-pointer disabled:opacity-40"
                >
                  + 打孔存档：{c.title}
                </button>
              ))}
            </div>
          )}

          {punchConflicts.length > 0 && (
            <div className="space-y-1.5">
              {punchConflicts.map((item) => {
                const diffOpen = openDiffId === item.card.id || (isStoryImmersion && item.hasConflict);
                return (
                  <div
                    key={item.card.id}
                    className={`rounded border p-2 text-[11px] space-y-1 ${
                      item.hasConflict
                        ? 'border-[var(--danger)]/75 bg-[var(--danger)]/10'
                        : 'border-[var(--border)] bg-[var(--bg-panel)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-semibold truncate text-[var(--text-main)]">{item.card.title}</span>
                      {item.hasConflict ? (
                        <button
                          type="button"
                          ref={item.card.id === firstConflict ? auditRef : undefined}
                          onClick={() => setOpenDiffId(openDiffId === item.card.id ? null : item.card.id)}
                          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--danger)] text-white text-[10px] font-semibold cursor-pointer shrink-0"
                        >
                          <GitCompare className="w-3 h-3" />
                          ⚠ 校验冲突
                        </button>
                      ) : (
                        <span className="text-[10px] font-mono text-[var(--success)]">校验一致</span>
                      )}
                    </div>
                    {diffOpen && item.diff && (
                      <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-[var(--danger)]/30 text-[10px]">
                        <div className="rounded border border-[var(--border)] bg-[var(--bg-panel)] p-1.5">
                          <div className="font-semibold text-[var(--accent)] mb-0.5">打孔原始快照</div>
                          <div className="text-[var(--text-main)] leading-relaxed">{item.diff.original}</div>
                        </div>
                        <div className="rounded border border-[var(--danger)]/50 bg-[var(--bg-panel)] p-1.5">
                          <div className="font-semibold text-[var(--danger)] mb-0.5">当前档案记录</div>
                          <div className="text-[var(--text-main)] leading-relaxed">{item.diff.mutated}</div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 3. Contradiction Board & Echo Resonance */}
      {cb?.enabled && (diffMode !== 'abyss_hardcore' || isHostOrGm) && (
        <div className="rounded-lg border border-[var(--danger)]/45 bg-[var(--bg-elevated)] p-2.5 space-y-2 text-xs">
          <div className="font-semibold text-[var(--danger)] inline-flex items-center gap-1.5">
            <ArrowLeftRight className="w-3.5 h-3.5" />
            线索矛盾连线板
          </div>
          {activeContradictions.length === 0 ? (
            <div className="text-[11px] text-[var(--text-muted)]">暂未集齐互斥硬证，继续搜证以建立对照连线。</div>
          ) : (
            <div className="space-y-1.5">
              {activeContradictions.map((pair) => {
                const titleA = clueMap.get(pair.clueAId)?.title ?? pair.clueAId;
                const titleB = clueMap.get(pair.clueBId)?.title ?? pair.clueBId;
                const costLabel = isStoryImmersion || cb.resonanceCost.stat === 'none'
                  ? '免费残响共鸣'
                  : `消耗 ${cb.resonanceCost.amount} ${cb.resonanceCost.stat === 'san' ? '理智' : '幸运'}共鸣`;
                return (
                  <div key={pair.id} className="rounded border border-[var(--danger)]/60 bg-[var(--bg-panel)] p-2 space-y-1.5 text-[11px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[var(--danger)] inline-flex items-center gap-1">
                        <AlertTriangle className="w-3 h-3 shrink-0" />
                        [{pair.conflictLabel}] {pair.title}
                      </span>
                    </div>
                    <div className="text-[10px] text-[var(--text-muted)]">
                      {titleA} ↔ {titleB}
                    </div>
                    {pair.revealed && pair.resonanceHint ? (
                      <div className="rounded border border-[var(--accent)]/40 bg-[var(--accent-soft)]/50 p-1.5 text-[11px] text-[var(--text-main)] leading-relaxed">
                        {pair.resonanceHint}
                      </div>
                    ) : (
                      actingActorId && (
                        <button
                          type="button"
                          disabled={isStreaming}
                          onClick={() =>
                            void sendTurn({
                              directCommand: {
                                actionType: 'TRIGGER_ECHO_RESONANCE',
                                seatRole,
                                payload: { actorId: actingActorId, pairId: pair.id }
                              }
                            })
                          }
                          className="w-full py-1 rounded border border-[var(--accent)]/60 bg-[var(--accent-soft)] text-[var(--accent)] font-semibold text-[10px] cursor-pointer disabled:opacity-40"
                        >
                          残响共鸣（{costLabel}）
                        </button>
                      )
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
