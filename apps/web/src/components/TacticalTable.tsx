import { useRef, useState } from 'react';
import type { FogShape, MapPoint, MapToken, TacticalMapState } from '@tavern/core';
import {
  ArrowDown, ArrowLeft, ArrowRight, ArrowUp, CloudFog, Eye, EyeOff, Grid2X2, ImageUp,
  List, Lock, LockOpen, Magnet, Map as MapIcon, MapPin, Move, Plus, Ruler, Trash2, Users, X
} from 'lucide-react';
import { apiJson, generateClientId } from '../api/client';
import { useAppStore } from '../store/useAppStore';
import type { CampaignStateResponse } from '../types/api';
import { MapCanvas, type Tool } from './MapCanvas';

const colors = ['#177969', '#3568af', '#8549a0', '#a26828'];
type Panel = 'grid' | 'add' | 'fog';
type Grid = TacticalMapState['grid'];

function GridForm({ board, save, blank }: {
  board: TacticalMapState; save: (grid: Grid) => void; blank: () => void;
}) {
  const [grid, set] = useState(board.grid);
  function number(key: 'offsetX' | 'offsetY' | 'size' | 'unitScale', label: string, min: number, max: number) {
    return <label>{label}<input type="number" min={min} max={max} step="any" required defaultValue={grid[key]}
      onChange={e => set({ ...grid, [key]: e.target.valueAsNumber })} /></label>;
  }
  return <form className="map-form" onSubmit={e => { e.preventDefault(); save(grid); }}>
    <label><input type="checkbox" checked={grid.enabled} onChange={e => set({ ...grid, enabled: e.target.checked })} />显示网格</label>
    <label>线色<input type="color" defaultValue={grid.color ?? '#bbdaef'} onChange={e => set({ ...grid, color: e.target.value })} /></label>
    {number('size', '格宽 px', 4, 2048)}
    {number('unitScale', '每格', 0.001, 10000)}
    <label>单位<input maxLength={12} required value={grid.unitLabel} onChange={e => set({ ...grid, unitLabel: e.target.value })} /></label>
    {number('offsetX', '水平偏移', -16384, 16384)}
    {number('offsetY', '垂直偏移', -16384, 16384)}
    <button className="primary" disabled={!grid.unitLabel.trim()}>应用</button>
    {board.assetId && <button type="button" onClick={blank}>换空白底板</button>}
  </form>;
}

// Place new pieces in the nearest free cells, working outwards from the centre.
function place(board: TacticalMapState, pieces: MapToken[]) {
  const { grid, width, height } = board;
  const occupied = [...board.tokens];
  const center = (v: number, offset: number) => offset + (Math.floor((v / 2 - offset) / grid.size) + .5) * grid.size;
  const cx = center(width, grid.offsetX), cy = center(height, grid.offsetY);
  for (const piece of pieces) {
    piece.x = width / 2;
    piece.y = height / 2;
    // Allow room for nameplates first, then fall back to touching cells on small boards.
    cells: for (const spacing of [4, 1]) {
      for (let r = 0; r <= 16; r++) {
        for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
          if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
          const x = cx + i * grid.size * spacing, y = cy + j * grid.size * Math.min(spacing, 3);
          if (x <= 0 || x >= width || y <= 0 || y >= height) continue;
          const gap = (t: MapToken) => Math.max((piece.size + t.size) / 2, Math.min(spacing, 3));
          if (occupied.some(t => Math.hypot(t.x - x, t.y - y) < grid.size * gap(t))) continue;
          Object.assign(piece, { x, y });
          break cells;
        }
      }
    }
    occupied.push(piece);
  }
  return pieces;
}

export function TacticalTable({ state }: { state: CampaignStateResponse }) {
  const { viewMode, seatSession, mapBusy, isStreaming, mapCommand } = useAppStore();
  const { tacticalMap: board, investigators, rulesetPackId } = state.projectedState;
  const gm = !seatSession && viewMode === 'gm_debug';
  const actorId = seatSession ? seatSession.seat.actorId : state.seats.find(s => s.role === 'player')?.actorId;
  const file = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [snap, setSnap] = useState(true);
  const [polygon, setPolygon] = useState(false);
  const [tool, setTool] = useState<Tool>('move');
  const [viewStyle, setViewStyle] = useState<'canvas' | 'list'>(() =>
    typeof window !== 'undefined' && window.innerWidth < 640 ? 'list' : 'canvas'
  );
  const [panel, setPanel] = useState<Panel>();
  const [selected, setSelected] = useState<string>();
  const token = board?.tokens.find(t => t.id === selected);
  const busy = uploading || mapBusy || isStreaming;
  const missing = Object.values(investigators).filter(a => !board?.tokens.some(t => t.actorId === a.id && t.kind === 'pc'));
  const switchTool = (mode: Tool, next?: Panel) => {
    setTool(mode);
    setSelected(undefined);
    setPanel(next);
  };
  const toggle = (next: Panel) => {
    const open = panel !== next;
    switchTool(open && next === 'fog' ? 'cover' : 'move', open ? next : undefined);
  };

  async function newBoard(source?: File) {
    if (busy || !gm) return;
    if (board && (board.tokens.length || board.fog.shapes.length) &&
        !window.confirm('替换底板会清空当前地图的棋子和迷雾。继续吗？')) return;
    setUploading(true);
    try {
      let assetId: string | null = null;
      let width = 1152, height = 640;
      if (source) {
        if (source.size > 6 * 1024 * 1024 || !['image/png','image/jpeg','image/webp'].includes(source.type))
          throw new Error('请选择不超过 6 MiB 的 PNG、JPEG 或 WebP 图片');
        const bitmap = await createImageBitmap(source);
        width = bitmap.width;
        height = bitmap.height;
        bitmap.close();
        if (Math.max(width, height) > 16384) throw new Error('底图长宽不能超过 16384 像素');
        const uploaded = await apiJson<{ assetId: string }>('/api/campaigns/' + state.campaign.id + '/assets',
          { method: 'POST', body: source, headers: { 'Content-Type': source.type } });
        assetId = uploaded.assetId;
        const current = useAppStore.getState().campaignState;
        if (current?.activeBranch.id !== state.activeBranch.id ||
            current.activeBranch.headRevisionId !== state.activeBranch.headRevisionId) {
          throw new Error('上传期间战局有变化，请确认地图后重试');
        }
      }
      const dnd = rulesetPackId.includes('dnd');
      const grid: Grid = { enabled: true, size: Math.max(4, Math.round(width / 18)), offsetX: 0, offsetY: 0,
        unitScale: dnd ? 5 : 1.5, unitLabel: dnd ? '英尺' : '米' };
      if (await mapCommand('SET_TACTICAL_MAP', { assetId, width, height, grid, reset: true })) switchTool('move');
    } catch (e) {
      useAppStore.setState({ errorBanner: e instanceof Error ? e.message : '无法上传底图' });
    } finally {
      setUploading(false);
    }
  }

  const upload = gm && <>
    <input hidden ref={file} type="file" accept="image/png,image/jpeg,image/webp" onChange={e => {
      const chosen = e.target.files?.[0];
      e.target.value = '';
      if (chosen) void newBoard(chosen);
    }} />
    <button disabled={busy} title="上传底图 · PNG / JPEG / WebP，最大 6 MiB" onClick={() => file.current?.click()}>
      <ImageUp />{!board ? '上传底图' : <span>底图</span>}
    </button>
  </>;
  if (!board) return <div className="map-tools justify-center border-b border-[var(--border)] min-h-20">
    {gm ? <>
      <button className="primary" disabled={busy} onClick={() => void newBoard()}><Grid2X2 />启用网格底板</button>
      {upload}
    </> : seatSession ? '等待主持人铺设地图' : '切换到「KP 幕后」即可铺设地图'}
  </div>;

  const add = async (tokens: MapToken[]) => {
    if (await mapCommand('UPSERT_MAP_TOKEN', { tokens: place(board, tokens) })) switchTool('move');
  };
  const fog = board.fog.shapes;
  const updateFog = (shapes: FogShape[]) => mapCommand('UPDATE_MAP_FOG', { enabled: !!shapes.length, shapes });
  const coverAll = () => updateFog([{ id: generateClientId('fog'), mode: 'cover', points: [
    { x: 0, y: 0 }, { x: board.width, y: 0 }, { x: board.width, y: board.height }, { x: 0, y: board.height }
  ] }]);
  const addFog = (mode: 'cover' | 'reveal', points: MapPoint[]) =>
    updateFog([...fog, { id: generateClientId('fog'), mode, points }]);

  const formatDistance = (a: MapToken, b: MapToken): string => {
    const px = Math.hypot(a.x - b.x, a.y - b.y);
    const cells = px / Math.max(1, board.grid.size);
    const dist = cells * board.grid.unitScale;
    const rounded = dist >= 10 ? Math.round(dist) : Math.round(dist * 10) / 10;
    return `${rounded} ${board.grid.unitLabel}`;
  };

  const toGridCoords = (t: MapToken): string => {
    const col = Math.max(1, Math.floor((t.x - board.grid.offsetX) / Math.max(1, board.grid.size)) + 1);
    const row = Math.max(1, Math.floor((t.y - board.grid.offsetY) / Math.max(1, board.grid.size)) + 1);
    return `(${col}, ${row})`;
  };

  const anchorToken =
    board.tokens.find((t) => t.id === selected) ??
    board.tokens.find((t) => actorId && t.actorId === actorId) ??
    board.tokens.find((t) => t.kind === 'pc') ??
    board.tokens[0] ??
    null;

  const stepToken = (t: MapToken, dxCells: number, dyCells: number) => {
    if (busy) return;
    const step = Math.max(8, board.grid.size);
    const nx = Math.max(8, Math.min(board.width - 8, Math.round(t.x + dxCells * step)));
    const ny = Math.max(8, Math.min(board.height - 8, Math.round(t.y + dyCells * step)));
    void mapCommand('MOVE_MAP_TOKEN', { id: t.id, x: nx, y: ny });
  };

  const kindLabel: Record<MapToken['kind'], string> = {
    pc: '调查员',
    npc: 'NPC',
    monster: '敌人',
    prop: '物件'
  };

  return <section aria-label="战术地图" className="tactical-table relative flex flex-col border-b border-[var(--border)]"
    onKeyDown={event => {
      if (event.key === 'Escape' && !event.nativeEvent.isComposing) {
        event.stopPropagation();
        switchTool('move');
      }
    }}>
    <div className="map-tools justify-center">
      <button
        type="button"
        title={viewStyle === 'list' ? '切回 2D 网格地图画布' : '切换精简站位 / 距离列表视图（手机竖屏推荐）'}
        aria-pressed={viewStyle === 'list'}
        onClick={() => setViewStyle((v) => (v === 'list' ? 'canvas' : 'list'))}
      >
        {viewStyle === 'list' ? <MapIcon /> : <List />}
        <span>{viewStyle === 'list' ? '切回画布' : '站位列表'}</span>
      </button>
      {viewStyle === 'canvas' && (
        <>
          <button title="移动 · 拖空白平移，滚轮或双指缩放" aria-pressed={tool === 'move' && !panel}
            onClick={() => switchTool('move')}><Move /><span>移动</span></button>
          <button title="测距 · 拖出直尺" aria-pressed={tool === 'measure'} onClick={() => switchTool('measure')}><Ruler /><span>测距</span></button>
          <button title="标点 · Alt + 单击" aria-pressed={tool === 'ping'} onClick={() => switchTool('ping')}><MapPin /><span>标点</span></button>
          <button title="吸附格心 · 按住 Shift 暂时自由移动" disabled={!board.grid.enabled}
            aria-pressed={board.grid.enabled && snap} onClick={() => setSnap(!snap)}><Magnet /><span>吸附</span></button>
        </>
      )}
      {gm && <>
        <i className="mx-1 h-4 border-l border-[var(--border-strong)]" />
        {upload}
        <button title="网格设置" aria-pressed={panel === 'grid'} onClick={() => toggle('grid')}><Grid2X2 /><span>网格</span></button>
        <button title="导入调查员" disabled={busy || !missing.length} onClick={() => void add(missing.slice(0, 64).map((a,i) => ({
          id: generateClientId('pc'), actorId: a.id, kind: 'pc', label: a.name.slice(0, 64), size: 1,
          x: 0, y: 0, color: colors[i % colors.length], locked: false, hidden: false
        })))}><Users /><span>导入</span></button>
        <button title="添加棋子" aria-pressed={panel === 'add'} onClick={() => toggle('add')}><Plus /><span>棋子</span></button>
        {viewStyle === 'canvas' && (
          <button title="战争迷雾" aria-pressed={panel === 'fog'} onClick={() => toggle('fog')}><CloudFog /><span>迷雾</span></button>
        )}
      </>}
    </div>
    {gm && (panel || (viewStyle === 'canvas' && token)) && <div className={'map-tools map-controls justify-center' +
      (viewStyle === 'canvas' && token ? ' absolute top-11 left-2 max-w-[calc(100%-1rem)] z-10 rounded-md shadow' : '')}>
      {panel === 'grid' && <GridForm board={board} blank={() => void newBoard()}
        save={async grid => {
          const { assetId, width, height } = board;
          if (await mapCommand('SET_TACTICAL_MAP', { assetId, width, height, grid })) switchTool('move');
        }} />}
      {panel === 'add' && <form className="map-form" onSubmit={e => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        void add([{ id: generateClientId('piece'), label: String(data.get('label')).trim(),
          kind: data.get('kind') as MapToken['kind'], x: 0, y: 0, size: Number(data.get('size')),
          color: String(data.get('color')), hidden: data.has('hidden'), locked: false }]);
      }}>
        <select aria-label="类型" name="kind"><option value="monster">怪物</option><option value="npc">NPC</option><option value="prop">物件</option></select>
        <input name="label" aria-label="名称" maxLength={64} placeholder="名称" required pattern=".*\S.*" />
        <input name="color" aria-label="颜色" type="color" defaultValue="#ad4840" />
        <label>格<input name="size" type="number" min=".25" max="8" step=".25" defaultValue="1" required /></label>
        <label><input type="checkbox" name="hidden" defaultChecked />隐藏</label>
        <button className="primary" disabled={busy}>放置</button>
      </form>}
      {panel === 'fog' && <>
        <button aria-pressed={tool === 'cover'} onClick={() => setTool('cover')}>覆盖</button>
        <button aria-pressed={tool === 'reveal'} onClick={() => setTool('reveal')}>揭开</button>
        <button title="切换矩形或多边形" onClick={() => setPolygon(!polygon)}>{polygon ? '逐点多边形' : '拖动矩形'}</button>
        <button disabled={busy} onClick={coverAll}>全遮</button>
        <button disabled={busy || !fog.length} onClick={() => updateFog(fog.slice(0, -1))}>撤一步</button>
        <button disabled={busy || !fog.length} onClick={() => updateFog([])}>清除迷雾</button>
      </>}
      {viewStyle === 'canvas' && token && <>
        <strong className="max-w-32">{token.label}</strong>
        <button disabled={busy} title={token.hidden ? '公开棋子' : '隐藏棋子'}
          onClick={() => mapCommand('UPSERT_MAP_TOKEN', { ...token, hidden: !token.hidden })}>
          {token.hidden ? <><EyeOff />仅 KP</> : <><Eye />公开</>}
        </button>
        <button disabled={busy} title={token.locked ? '解锁棋子' : '锁定棋子'}
          onClick={() => mapCommand('UPSERT_MAP_TOKEN', { ...token, locked: !token.locked })}>
          {token.locked ? <><Lock />已锁定</> : <><LockOpen />可移动</>}
        </button>
        <button title="移除棋子" disabled={busy} onClick={() => mapCommand('REMOVE_MAP_TOKEN', { id: token.id })}><Trash2 /></button>
      </>}
      <button title="关闭工具" onClick={() => switchTool('move')}><X /></button>
    </div>}
    {viewStyle === 'list' ? (
      <div className="flex-1 overflow-y-auto bg-[var(--bg-app)]/70 p-2.5 space-y-2 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-[var(--text-muted)]">
          <span>
            精简站位 / 距离列表 · 每格 {board.grid.unitScale} {board.grid.unitLabel}
            {anchorToken ? ` · 测距基准：${anchorToken.label}` : ''}
          </span>
          <button
            type="button"
            onClick={() => setViewStyle('canvas')}
            className="text-[var(--accent)] hover:underline cursor-pointer shrink-0"
          >
            展开 2D 画布
          </button>
        </div>
        {board.tokens.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[var(--border)] bg-[var(--bg-panel)]/70 p-4 text-center text-[var(--text-muted)]">
            当前地图尚未放置棋子{gm ? '，可点上方「导入」或「棋子」添加。' : '，等待主持人布置站位。'}
          </div>
        ) : (
          <div className="space-y-1.5">
            {board.tokens.map((t) => {
              const isAnchor = anchorToken?.id === t.id;
              const canMoveToken = gm || (!t.locked && Boolean(actorId && t.actorId === actorId));
              return (
                <div
                  key={t.id}
                  onClick={() => setSelected(t.id)}
                  className={`rounded-xl border px-2.5 py-2 bg-[var(--bg-panel)] flex flex-wrap items-center justify-between gap-2 cursor-pointer ${
                    isAnchor ? 'border-[var(--accent)] bg-[var(--accent-soft)]/25' : 'border-[var(--border)]'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-3 h-3 rounded-full shrink-0 border border-white/30"
                      style={{ backgroundColor: t.color }}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-semibold text-[var(--text-main)] truncate max-w-[140px]">
                          {t.label}
                        </span>
                        <span className="px-1.5 py-0.2 rounded bg-[var(--bg-elevated)] border border-[var(--border)] text-[10px] text-[var(--text-muted)]">
                          {kindLabel[t.kind]}
                        </span>
                        {t.hidden && (
                          <span className="px-1.5 py-0.2 rounded bg-[var(--warning)]/15 text-[var(--warning)] text-[10px]">
                            仅 KP
                          </span>
                        )}
                      </div>
                      <div className="font-mono text-[10px] text-[var(--text-muted)] mt-0.5">
                        格位 {toGridCoords(t)}
                        {anchorToken && !isAnchor ? ` · 距「${anchorToken.label}」约 ${formatDistance(anchorToken, t)}` : ' · 当前测距基准'}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                    {canMoveToken && (
                      <div className="inline-flex items-center gap-0.5 rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] p-0.5">
                        <button
                          type="button"
                          disabled={busy}
                          aria-label={`将 ${t.label} 向上移动一格`}
                          onClick={() => stepToken(t, 0, -1)}
                          className="w-8 h-8 sm:w-7 sm:h-7 rounded flex items-center justify-center hover:bg-[var(--bg-panel)]"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          aria-label={`将 ${t.label} 向下移动一格`}
                          onClick={() => stepToken(t, 0, 1)}
                          className="w-8 h-8 sm:w-7 sm:h-7 rounded flex items-center justify-center hover:bg-[var(--bg-panel)]"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          aria-label={`将 ${t.label} 向左移动一格`}
                          onClick={() => stepToken(t, -1, 0)}
                          className="w-8 h-8 sm:w-7 sm:h-7 rounded flex items-center justify-center hover:bg-[var(--bg-panel)]"
                        >
                          <ArrowLeft className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          aria-label={`将 ${t.label} 向右移动一格`}
                          onClick={() => stepToken(t, 1, 0)}
                          className="w-8 h-8 sm:w-7 sm:h-7 rounded flex items-center justify-center hover:bg-[var(--bg-panel)]"
                        >
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                    {gm && (
                      <>
                        <button
                          type="button"
                          disabled={busy}
                          title={t.hidden ? '公开棋子' : '隐藏棋子'}
                          onClick={() => void mapCommand('UPSERT_MAP_TOKEN', { ...t, hidden: !t.hidden })}
                          className="w-8 h-8 sm:w-7 sm:h-7 rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] flex items-center justify-center"
                        >
                          {t.hidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          title="移除棋子"
                          onClick={() => void mapCommand('REMOVE_MAP_TOKEN', { id: t.id })}
                          className="w-8 h-8 sm:w-7 sm:h-7 rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--danger)] flex items-center justify-center"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    ) : (
      <MapCanvas key={board.assetId ?? 'grid'} campaignId={state.campaign.id} branchId={state.activeBranch.id}
        board={board} actors={investigators} gm={gm} actorId={actorId} tool={tool} snap={snap}
        selected={selected} select={id => { setSelected(id); setPanel(undefined); }}
        polygon={polygon} addFog={addFog} />
    )}
  </section>;
}
