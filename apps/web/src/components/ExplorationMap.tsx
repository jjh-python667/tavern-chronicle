import { AvatarBadge } from './AvatarBadge';
import { useRoomPoints } from '../utils/useRoomPoints';
import { useMemo, useState } from 'react';
import { Compass, Footprints, Lock, Map as MapIcon, MapPin, ShieldOff, Users, X } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import type { PublicLocationNode } from '../types/api';

function NodeProgress({ id }: { id: string }) {
  const { visited, points, roomId } = useRoomPoints(id);
  if (!roomId) return null;
  return <g transform="translate(47 18)" pointerEvents="none">
    <title>已勘察 {visited.length}/{points.length}</title>
    <rect x="-12" y="-7" width="24" height="14" rx="7" fill="var(--bg-panel)" stroke="var(--border-strong)"/>
    <text y="3" fontSize="9" textAnchor="middle" fill="var(--text-main)">{visited.length}/{points.length}</text>
  </g>;
}

interface ExplorationMapProps {
  onClose?: () => void;
  initialId?: string;
  onOpenTacticalMap?: (id?: string) => void;
  onInvestigateLocation?: (action: string) => void;
}

export function ExplorationMap({ initialId, onClose, onOpenTacticalMap, onInvestigateLocation }: ExplorationMapProps) {
  const { campaignState, seatSession, viewMode, isStreaming, sendTurn, changeScene } = useAppStore();
  const [selectedId, setSelectedId] = useState<string | null>(initialId ?? null);

  const locations = campaignState?.explorationLocations ?? [];
  const currentLoc = locations.find((l) => l.current) ?? locations[0] ?? null;

  const layout = useMemo(() => {
    const count = locations.length;
    if (count === 0) return { width: 520, height: 220, coords: new Map<string, { x: number; y: number }>() };
    const width = 560;
    const height = count <= 4 ? 200 : 250;
    const coords = new Map<string, { x: number; y: number }>();

    if (count <= 4) {
      const cols = Math.min(count, 4);
      const stepX = width / (cols + 1);
      locations.forEach((loc, idx) => {
        const y = idx % 2 === 0 ? 78 : 132;
        coords.set(loc.id, { x: Math.round(stepX * (idx + 1)), y });
      });
    } else {
      const cx = width / 2;
      const cy = height / 2;
      const rx = width * 0.36;
      const ry = height * 0.34;
      locations.forEach((loc, idx) => {
        const angle = (idx / count) * Math.PI * 2 - Math.PI / 2;
        coords.set(loc.id, {
          x: Math.round(cx + rx * Math.cos(angle)),
          y: Math.round(cy + ry * Math.sin(angle))
        });
      });
    }
    return { width, height, coords };
  }, [locations]);

  const { visited, points, roomId } = useRoomPoints(selectedId ?? currentLoc?.id ?? '');
  const npcsByLocation = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const npc of campaignState?.projectedState.npcTracks ?? []) {
      if (!npc.locationId) continue;
      const list = map.get(npc.locationId) ?? [];
      list.push(npc.name);
      map.set(npc.locationId, list);
    }
    return map;
  }, [campaignState?.projectedState.npcTracks]);

  if (!campaignState || locations.length === 0) return null;

  const selected: PublicLocationNode | null =
    locations.find((l) => l.id === selectedId) ?? currentLoc ?? locations[0] ?? null;
  const adjacentIds = new Set(currentLoc?.connectedTo ?? []);
  const isGm = !seatSession && viewMode === 'gm_debug';
  const visitedCount = locations.filter((l) => l.visited || l.current).length;
  const blindZone = campaignState.projectedState.meta?.blindZone;
  const isSensorOffline = (loc: PublicLocationNode) =>
    Boolean(blindZone?.enabled && (isGm || !loc.locked || loc.current) &&
      (blindZone.globalSensorOffline || (blindZone.sensorOfflineByLocation[loc.id] ?? loc.sensorOffline)));

  // Deduplicate undirected edges
  const edges: Array<{ key: string; from: { x: number; y: number }; to: { x: number; y: number }; locked: boolean; active: boolean }> = [];
  const seenEdges = new Set<string>();
  for (const loc of locations) {
    const p1 = layout.coords.get(loc.id);
    if (!p1) continue;
    for (const targetId of loc.connectedTo) {
      const pairKey = [loc.id, targetId].sort().join('::');
      if (seenEdges.has(pairKey)) continue;
      const target = locations.find((l) => l.id === targetId);
      const p2 = layout.coords.get(targetId);
      if (!target || !p2) continue;
      seenEdges.add(pairKey);
      edges.push({
        key: pairKey,
        from: p1,
        to: p2,
        locked: loc.locked || target.locked,
        active: loc.current || target.current
      });
    }
  }

  const handleMoveTo = async (loc: PublicLocationNode) => {
    if (isStreaming || loc.current) return;
    if (loc.locked && !isGm) return;
    if (isGm || campaignState.campaign.mode === 'human_gm') {
      if (!seatSession) {
        await changeScene({
          location: loc.name,
          time: campaignState.projectedState.scene.time,
          tension: campaignState.projectedState.scene.tension
        });
        return;
      }
    }
    await sendTurn({ input: `我沿着通道前往「${loc.name}」。` });
  };

  const canReachSelected = Boolean(
    selected &&
      !selected.current &&
      (isGm || (!selected.locked && (adjacentIds.size === 0 || adjacentIds.has(selected.id))))
  );

  return (
    <div className="border-b border-[var(--border)] bg-[var(--bg-panel)]/95 px-3 sm:px-6 py-2.5 shrink-0">
      <div className="max-w-[780px] mx-auto space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5 font-semibold text-[var(--accent)]">
            <Compass className="w-4 h-4" />
            <span>探索地点图（单击详情 · 双击相邻地点直达）</span>
            <span className="px-1.5 py-0.5 rounded-full bg-[var(--accent-soft)] text-[10px] font-mono">
              已探 {visitedCount}/{locations.length}
            </span>
          </div>
          <div className="flex items-center gap-3 text-[10px] text-[var(--text-muted)]">
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-[var(--accent)]" />当前位置
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-[var(--success)]" />相邻可达
            </span>
            <span className="inline-flex items-center gap-1">
              <Lock className="w-2.5 h-2.5 text-[var(--warning)]" />待线索解锁
            </span>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="收起探索地点图"
                className="p-0.5 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-muted)] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-app)]/80 overflow-hidden">
          <svg
            viewBox={`0 0 ${layout.width} ${layout.height}`}
            className="w-full h-36 sm:h-40 select-none"
            role="img"
            aria-label="模组地点连通探索图"
          >
            {/* Connection Lines */}
            {edges.map((e) => (
              <line
                key={e.key}
                x1={e.from.x}
                y1={e.from.y}
                x2={e.to.x}
                y2={e.to.y}
                stroke={e.active ? 'var(--accent)' : 'var(--border-strong)'}
                strokeWidth={e.active ? 2.4 : 1.6}
                strokeDasharray={e.locked ? '5 4' : undefined}
                strokeOpacity={e.locked ? 0.5 : 0.85}
              />
            ))}

            {/* Location Nodes */}
            {locations.map((loc) => {
              const pos = layout.coords.get(loc.id);
              if (!pos) return null;
              const isAdj = adjacentIds.has(loc.id) && !loc.locked;
              const isSelected = selected?.id === loc.id;
              const strokeColor = loc.current
                ? 'var(--accent)'
                : loc.locked
                  ? 'var(--warning)'
                  : isAdj
                    ? 'var(--success)'
                    : 'var(--border-strong)';
              const label = loc.name.length > 9 ? `${loc.name.slice(0, 8)}…` : loc.name;
              const locNpcs = npcsByLocation.get(loc.id) ?? [];
              const canQuickTravel = !loc.current && (isGm || (!loc.locked && (adjacentIds.size === 0 || adjacentIds.has(loc.id))));

              return (
                <g
                  key={loc.id}
                  transform={`translate(${pos.x}, ${pos.y})`}
                  onClick={() => setSelectedId(loc.id)}
                  onDoubleClick={() => {
                    if (canQuickTravel) void handleMoveTo(loc);
                  }}
                  className="cursor-pointer"
                >
                  <title>{canQuickTravel ? `${loc.name}（双击直接前往）` : loc.name}</title>
                  {loc.current && (
                    <circle r="27" fill="var(--accent)" fillOpacity="0.16" className="animate-pulse" />
                  )}
                  <rect
                    x="-58"
                    y="-22"
                    width="116"
                    height="44"
                    rx="12"
                    fill={isSelected ? 'var(--bg-elevated)' : 'var(--bg-panel)'}
                    stroke={strokeColor}
                    strokeWidth={isSelected || loc.current ? 2.4 : 1.5}
                    strokeDasharray={loc.locked ? '4 3' : undefined}
                  />
                  {!loc.locked && <NodeProgress id={loc.id}/> }
                  {locNpcs.length > 0 && !loc.locked && (
                    <g transform="translate(51, -18)">
                      <circle r="7.5" fill="var(--accent)" />
                      <text y="3" textAnchor="middle" fill="var(--accent-fg)" fontSize="8.5" fontWeight="600">
                        {locNpcs.length}
                      </text>
                    </g>
                  )}
                  {isSensorOffline(loc) && (
                    <g transform="translate(-50, -18)">
                      <title>该区域监控传感器离线 · 盲区频道可用</title>
                      <circle r="7.5" fill="#0f766e" stroke="#5eead4" strokeWidth="1" />
                      <text y="3" textAnchor="middle" fill="#ecfeff" fontSize="8" fontWeight="700">
                        盲
                      </text>
                    </g>
                  )}
                  <text
                    y="-2"
                    textAnchor="middle"
                    fill="var(--text-main)"
                    fontSize="11.5"
                    fontWeight={loc.current ? '600' : '500'}
                  >
                    {label}
                  </text>
                  <text
                    y="13"
                    textAnchor="middle"
                    fill={loc.current ? 'var(--accent)' : loc.locked ? 'var(--warning)' : isAdj ? 'var(--success)' : 'var(--text-muted)'}
                    fontSize="9"
                  >
                    {loc.current ? '● 所在位置' : loc.locked ? '🔒 需线索解锁' : isAdj ? '↗ 相邻可前往' : loc.visited ? '已探索' : '未踏足'}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {selected && (
          <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-2 text-xs flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="font-semibold text-[var(--text-main)] flex items-center gap-1.5">
                {selected.locked ? (
                  <Lock className="w-3.5 h-3.5 text-[var(--warning)] shrink-0" />
                ) : (
                  <MapPin className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                )}
                <span>{selected.name}</span>
                {selected.current && (
                  <span className="px-1.5 py-0.2 rounded bg-[var(--accent-soft)] text-[var(--accent)] text-[10px]">
                    当前所在
                  </span>
                )}
                {isSensorOffline(selected) && (
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded bg-teal-500/15 border border-teal-400/40 text-teal-300 text-[10px]">
                    <ShieldOff className="w-2.5 h-2.5" />
                    信号盲区
                  </span>
                )}
              </div>
              <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">{selected.publicDescription}</p>
              {!selected.locked && (npcsByLocation.get(selected.id)?.length ?? 0) > 0 && (
                <div className="pt-0.5 flex flex-wrap items-center gap-1.5 text-[10px] text-[var(--accent)]">
                  <Users className="w-3 h-3 shrink-0" />
                  {npcsByLocation.get(selected.id)?.map(name => <AvatarBadge key={name} name={name} size="sm"/>)}
                  <span>在场人物：{(npcsByLocation.get(selected.id) ?? []).join('、')}</span>
                </div>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              {!selected.locked && (
                <button
                  type="button"
                  disabled={isStreaming}
                  onClick={() => {
                    const action = `我仔细勘察「${selected.name}」周围的环境线索与异常细节。`;
                    if (onInvestigateLocation) onInvestigateLocation(action);
                    else void sendTurn({ input: action });
                  }}
                  className="px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-panel)] hover:border-[var(--accent)] text-[var(--text-main)] text-xs inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                >
                  🔍 勘察此处
                </button>
              )}
              {(isGm || !selected.locked) && roomId && <button className="text-xs text-[var(--accent)] cursor-pointer" onClick={() => onOpenTacticalMap?.(roomId)}>🗺️ 定位至战图房间 · 已勘察 {visited.length}/{points.length}</button>}
              {onOpenTacticalMap && (
                <button
                  type="button"
                  onClick={() => onOpenTacticalMap()}
                  className="px-2.5 py-1.5 rounded-lg border border-[var(--accent)]/45 bg-[var(--accent-soft)] text-[var(--accent)] font-medium text-xs inline-flex items-center gap-1 cursor-pointer hover:brightness-110"
                >
                  <MapIcon className="w-3.5 h-3.5" />
                  展开 2D 战图
                </button>
              )}
              {!selected.current && (
                <button
                  type="button"
                  disabled={isStreaming || !canReachSelected}
                  onClick={() => void handleMoveTo(selected)}
                  className="px-3 py-1.5 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] font-semibold text-xs inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 shrink-0"
                  title={
                    selected.locked && !isGm
                      ? '此地点尚未解锁，先在已开放区域调查寻找线索'
                      : !canReachSelected
                        ? '与当前位置未直接连通，请先移动到相邻房间'
                        : `立即前往「${selected.name}」`
                  }
                >
                  <Footprints className="w-3.5 h-3.5" />
                  {selected.locked && !isGm ? '已上锁' : canReachSelected ? '一键前往' : '未连通'}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
