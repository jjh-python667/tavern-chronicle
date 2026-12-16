import { rangeText, type Shape } from '../utils/range';
import { useEffect, useRef, useState } from 'react';
import type { FogShape, MapDoor, MapLight, MapPoint, MapToken, MapWall, TacticalMapState } from '@tavern/core';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BoxSelect,
  CloudFog,
  Compass,
  DoorOpen,
  Eye,
  EyeOff,
  FileUp,
  Grid2X2,
  ImageUp,
  Images,
  Lightbulb,
  List,
  Lock,
  LockOpen,
  Magnet,
  Map as MapIcon,
  MapPin,
  Maximize2,
  Minimize2,
  Move,
  Plus,
  Ruler,
  Shield,
  Sparkles,
  Sun,
  Trash2,
  Users,
  X
} from 'lucide-react';
import { apiJson, generateClientId } from '../api/client';
import { useAppStore } from '../store/useAppStore';
import type { CampaignStateResponse } from '../types/api';
import {
  type BattlemapPreset,
  recommendBattlemapForTheme,
  resolveBattlemapPreset,
  sortBattlemapPresetsForTheme
} from '../utils/battlemapPresets';
import { detectSceneArtTheme } from '../utils/sceneTheme';
import { playDoorSfx } from '../utils/sfx';
import { parseUniversalVttFile } from '../utils/uvttParser';
import { toast } from './Feedback';
import { MapCanvas, type Tool } from './MapCanvas';

const colors = ['#177969', '#3568af', '#8549a0', '#a26828'];
type Panel = 'presets' | 'grid' | 'add' | 'fog' | 'vision';
type Grid = TacticalMapState['grid'];

function GridForm({ board, save, blank }: { board: TacticalMapState; save: (grid: Grid) => void; blank: () => void }) {
  const [grid, set] = useState(board.grid);
  function number(key: 'offsetX' | 'offsetY' | 'size' | 'unitScale', label: string, min: number, max: number) {
    return (
      <label>
        {label}
        <input
          type="number"
          min={min}
          max={max}
          step="any"
          required
          defaultValue={grid[key]}
          onChange={(e) => set({ ...grid, [key]: e.target.valueAsNumber })}
        />
      </label>
    );
  }
  return (
    <form
      className="map-form"
      onSubmit={(e) => {
        e.preventDefault();
        save(grid);
      }}
    >
      <label>
        <input type="checkbox" checked={grid.enabled} onChange={(e) => set({ ...grid, enabled: e.target.checked })} />
        显示网格
      </label>
      <label>
        线色
        <input type="color" defaultValue={grid.color ?? '#bbdaef'} onChange={(e) => set({ ...grid, color: e.target.value })} />
      </label>
      {number('size', '格宽 px', 4, 2048)}
      {number('unitScale', '每格', 0.001, 10000)}
      <label>
        单位
        <input maxLength={12} required value={grid.unitLabel} onChange={(e) => set({ ...grid, unitLabel: e.target.value })} />
      </label>
      {number('offsetX', '水平偏移', -16384, 16384)}
      {number('offsetY', '垂直偏移', -16384, 16384)}
      <button className="primary" disabled={!grid.unitLabel.trim()}>
        应用
      </button>
      {(board.assetId || board.presetId) && (
        <button type="button" onClick={blank}>
          换空白底板
        </button>
      )}
    </form>
  );
}

// Place new pieces in the nearest free cells, working outwards from the centre.
function place(board: TacticalMapState, pieces: MapToken[]) {
  const { grid, width, height } = board;
  const occupied = [...board.tokens];
  const center = (v: number, offset: number) => offset + (Math.floor((v / 2 - offset) / grid.size) + 0.5) * grid.size;
  const cx = center(width, grid.offsetX);
  const cy = center(height, grid.offsetY);
  for (const piece of pieces) {
    piece.x = width / 2;
    piece.y = height / 2;
    cells: for (const spacing of [4, 1]) {
      for (let r = 0; r <= 16; r++) {
        for (let j = -r; j <= r; j++)
          for (let i = -r; i <= r; i++) {
            if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
            const x = cx + i * grid.size * spacing;
            const y = cy + j * grid.size * Math.min(spacing, 3);
            if (x <= 0 || x >= width || y <= 0 || y >= height) continue;
            const gap = (t: MapToken) => Math.max((piece.size + t.size) / 2, Math.min(spacing, 3));
            if (occupied.some((t) => Math.hypot(t.x - x, t.y - y) < grid.size * gap(t))) continue;
            Object.assign(piece, { x, y });
            break cells;
          }
      }
    }
    occupied.push(piece);
  }
  return pieces;
}

export function TacticalTable({
  roomId, onExplore, onSheet, state,
  onInvestigateHotspot,
  onFillHotspotDraft
}: {
  roomId?: string;
  onExplore?: (id: string) => void;
  onSheet?: (id: string) => void;
  state: CampaignStateResponse;
  onInvestigateHotspot?: (action: string) => void;
  onFillHotspotDraft?: (draft: string) => void;
}) {
  const { selectInvestigator, selectedInvId, pingMap, viewMode, seatSession, mapBusy, isStreaming, mapCommand } = useAppStore();
  const { tacticalMap: board, investigators, rulesetPackId, scene } = state.projectedState;
  const gm = !seatSession && viewMode === 'gm_debug';
  const actorId = seatSession ? seatSession.seat.actorId : selectedInvId || state.seats.find((s) => s.role === 'player')?.actorId;
  const file = useRef<HTMLInputElement>(null);
  const uvttFile = useRef<HTMLInputElement>(null);

  const [uploading, setUploading] = useState(false);
  const [snap, setSnap] = useState(true);
  const [polygon, setPolygon] = useState(false);
  const [shape, setShape] = useState<Shape>('直线测距');
  const [fromToken, setFromToken] = useState(false);
  const [showZones, setShowZones] = useState(Boolean(roomId));
  const [focusId, setFocusId] = useState<string | undefined>(roomId);
  const [strip, setStrip] = useState('');
  const [tool, setTool] = useState<Tool>('move');
  const [fullscreen, setFullscreen] = useState(false);
  const [showHotspots, setShowHotspots] = useState(true);
  const [doorsPanelOpen, setDoorsPanelOpen] = useState(false);
  const [viewStyle, setViewStyle] = useState<'canvas' | 'list'>(() =>
    typeof window !== 'undefined' && window.innerWidth < 640 ? 'list' : 'canvas'
  );
  const [panel, setPanel] = useState<Panel>();
  const [selected, setSelected] = useState<string>();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const token = board?.tokens.find((t) => t.id === selected);
  const busy = uploading || mapBusy || isStreaming;
  const pcs = Object.values(investigators).filter(actor => !actor.isEnemy);
  const missing = pcs.filter((a) => !board?.tokens.some((t) => t.actorId === a.id && t.kind === 'pc'));
  const currentTheme = detectSceneArtTheme(state.campaign.name, scene.location, rulesetPackId);
  const recommendedPreset = recommendBattlemapForTheme(currentTheme);
  const sortedPresets = sortBattlemapPresetsForTheme(currentTheme);
  const activePreset = resolveBattlemapPreset(board?.presetId);

  const zones = (activePreset?.zones ?? []).filter(z => !z.locationId || gm ||
    state.explorationLocations?.some(l => l.id === z.locationId && !l.locked));
  const focusZone = focusId ? zones.find(z => z.locationId === focusId || z.id === focusId) : undefined;
  useEffect(() => {
    if (!roomId) return;
    setViewStyle('canvas');
    setFocusId(roomId);
    setShowZones(true);
  }, [roomId]);

  const switchTool = (mode: Tool, next?: Panel) => {
    setFromToken(false);
    setTool(mode);
    setSelected(undefined);
    if (mode !== 'select') setSelectedIds([]);
    setPanel(next);
  };

  const toggle = (next: Panel) => {
    const open = panel !== next;
    switchTool(open && next === 'fog' ? 'cover' : 'move', open ? next : undefined);
  };

  async function applyPresetBoard(preset: BattlemapPreset) {
    if (busy || !gm) return;
    if (
      board &&
      (board.tokens.length || board.fog.shapes.length) &&
      !window.confirm(`切换到「${preset.title}」将重置当前地图的棋子与手动迷雾。继续吗？`)
    ) {
      return;
    }
    const ok = await mapCommand('SET_TACTICAL_MAP', {
      assetId: null,
      presetId: preset.id,
      width: preset.width,
      height: preset.height,
      grid: preset.grid,
      walls: preset.walls,
      usePresetDoors: true,
      lights: preset.lights,
      dynamicVision: true,
      reset: true
    });
    if (ok) {
      switchTool('move');
      setViewStyle('canvas');
      toast(`已铺设「${preset.title}」与动态光墙`);
    }
  }

  async function handleSmartAutoSetup(targetPreset = recommendedPreset) {
    if (busy || !gm) return;
    const ok = await mapCommand('SET_TACTICAL_MAP', {
      assetId: null,
      presetId: targetPreset.id,
      width: targetPreset.width,
      height: targetPreset.height,
      grid: targetPreset.grid,
      walls: targetPreset.walls,
      usePresetDoors: true,
      lights: targetPreset.lights,
      dynamicVision: true,
      reset: true
    });
    if (!ok) return;
    const party = pcs.slice(0, 8);
    if (party.length > 0) {
      const skeletonBoard: TacticalMapState = {
        assetId: null,
        presetId: targetPreset.id,
        width: targetPreset.width,
        height: targetPreset.height,
        grid: targetPreset.grid,
        walls: targetPreset.walls,
        lights: targetPreset.lights,
        dynamicVision: true,
        tokens: [],
        fog: { enabled: false, shapes: [] }
      };
      const rawTokens: MapToken[] = party.map((actor, i) => {
        const sp = targetPreset.spawnPoints[i % Math.max(1, targetPreset.spawnPoints.length)];
        return {
          id: generateClientId('pc'),
          actorId: actor.id,
          kind: 'pc',
          label: actor.name.slice(0, 64),
          size: 1,
          x: sp ? sp.x : targetPreset.width / 2,
          y: sp ? sp.y : targetPreset.height / 2,
          color: colors[i % colors.length],
          locked: false,
          hidden: false
        };
      });
      const placedTokens =
        targetPreset.spawnPoints.length >= party.length ? rawTokens : place(skeletonBoard, rawTokens);
      if (!await mapCommand('UPSERT_MAP_TOKEN', { tokens: placedTokens })) return;
    }
    switchTool('move');
    setViewStyle('canvas');
    toast(`已一键部署「${targetPreset.title.split(' · ')[0]}」战局（含光墙、门扇与全员入场）`);
  }

  async function importUvttFile(chosen: File) {
    if (busy || !gm) return;
    if (
      board &&
      (board.tokens.length || board.fog.shapes.length) &&
      !window.confirm('导入 .dd2vtt 地图会重置当前地图的棋子和迷雾。继续吗？')
    ) {
      return;
    }
    setUploading(true);
    try {
      const parsed = await parseUniversalVttFile(chosen);
      const uploaded = await apiJson<{ assetId: string }>(`/api/campaigns/${state.campaign.id}/assets`, {
        method: 'POST',
        body: parsed.imageBlob,
        headers: { 'Content-Type': parsed.mimeType }
      });
      const current = useAppStore.getState().campaignState;
      if (
        current?.activeBranch.id !== state.activeBranch.id ||
        current.activeBranch.headRevisionId !== state.activeBranch.headRevisionId
      ) {
        throw new Error('上传期间战局有变化，请确认地图后重试');
      }
      const dnd = rulesetPackId.includes('dnd');
      const ok = await mapCommand('SET_TACTICAL_MAP', {
        assetId: uploaded.assetId,
        presetId: null,
        width: parsed.width,
        height: parsed.height,
        grid: {
          enabled: true,
          size: parsed.gridSize,
          offsetX: 0,
          offsetY: 0,
          unitScale: dnd ? 5 : 1.5,
          unitLabel: dnd ? '英尺' : '米'
        },
        walls: parsed.walls,
        lights: parsed.lights,
        dynamicVision: parsed.walls.length > 0 || parsed.lights.length > 0,
        reset: true
      });
      if (ok) {
        switchTool('move');
        setViewStyle('canvas');
        toast(`导入成功：${parsed.walls.length} 道墙体 · ${parsed.lights.length} 处光源`);
      }
    } catch (e) {
      useAppStore.setState({ errorBanner: e instanceof Error ? e.message : '导入 .dd2vtt 失败' });
    } finally {
      setUploading(false);
    }
  }

  async function newBoard(source?: File) {
    if (busy || !gm) return;
    if (
      board &&
      (board.tokens.length || board.fog.shapes.length) &&
      !window.confirm('替换底板会清空当前地图的棋子和迷雾。继续吗？')
    ) {
      return;
    }
    setUploading(true);
    try {
      let assetId: string | null = null;
      let width = 1152;
      let height = 640;
      if (source) {
        if (source.size > 6 * 1024 * 1024 || !['image/png', 'image/jpeg', 'image/webp'].includes(source.type)) {
          throw new Error('请选择不超过 6 MiB 的 PNG、JPEG 或 WebP 图片');
        }
        const bitmap = await createImageBitmap(source);
        width = bitmap.width;
        height = bitmap.height;
        bitmap.close();
        if (Math.max(width, height) > 16384) throw new Error('底图长宽不能超过 16384 像素');
        const uploaded = await apiJson<{ assetId: string }>(`/api/campaigns/${state.campaign.id}/assets`, {
          method: 'POST',
          body: source,
          headers: { 'Content-Type': source.type }
        });
        assetId = uploaded.assetId;
        const current = useAppStore.getState().campaignState;
        if (
          current?.activeBranch.id !== state.activeBranch.id ||
          current.activeBranch.headRevisionId !== state.activeBranch.headRevisionId
        ) {
          throw new Error('上传期间战局有变化，请确认地图后重试');
        }
      }
      const dnd = rulesetPackId.includes('dnd');
      const grid: Grid = {
        enabled: true,
        size: Math.max(4, Math.round(width / 18)),
        offsetX: 0,
        offsetY: 0,
        unitScale: dnd ? 5 : 1.5,
        unitLabel: dnd ? '英尺' : '米'
      };
      if (await mapCommand('SET_TACTICAL_MAP', { assetId, presetId: null, width, height, grid, reset: true })) {
        switchTool('move');
      }
    } catch (e) {
      useAppStore.setState({ errorBanner: e instanceof Error ? e.message : '无法上传底图' });
    } finally {
      setUploading(false);
    }
  }

  const uploadControls = gm && (
    <>
      <input
        hidden
        ref={file}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={(e) => {
          const chosen = e.target.files?.[0];
          e.target.value = '';
          if (chosen) void newBoard(chosen);
        }}
      />
      <button disabled={busy} title="上传底图 · PNG / JPEG / WebP，最大 6 MiB" onClick={() => file.current?.click()}>
        <ImageUp />
        {!board ? '上传底图' : <span>底图</span>}
      </button>

      <input
        hidden
        ref={uvttFile}
        type="file"
        accept=".dd2vtt,.uvtt,.json"
        onChange={(e) => {
          const chosen = e.target.files?.[0];
          e.target.value = '';
          if (chosen) void importUvttFile(chosen);
        }}
      />
      <button
        disabled={busy}
        title="导入 Dungeon Alchemist / Dungeondraft 地图 (.dd2vtt / .uvtt)，自动识别网格、墙体与光源"
        onClick={() => uvttFile.current?.click()}
      >
        <FileUp />
        <span>{!board ? '导入 .dd2vtt' : 'VTT'}</span>
      </button>
    </>
  );

  const presetPickerGrid = gm && panel === 'presets' && (
    <div className="border-t border-[var(--border)] bg-[var(--bg-panel)] p-2.5 space-y-2 max-h-60 overflow-y-auto">
      <div className="flex items-center justify-between text-[11px]">
        <span className="font-semibold text-[var(--text-main)] inline-flex items-center gap-1.5">
          <Images className="w-3.5 h-3.5 text-[var(--accent)]" />
          内置顶视战棋地图库 (12 套 · 预置动态光墙、交互门与探索热点)
        </span>
        <button
          type="button"
          onClick={() => setPanel(undefined)}
          className="text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer px-1.5"
        >
          收起
        </button>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {sortedPresets.map((p) => {
          const matched = p.themes.includes(currentTheme);
          const active = board?.presetId === p.id;
          return (
            <button
              key={p.id}
              type="button"
              disabled={busy}
              onClick={() => void applyPresetBoard(p)}
              className={`group text-left rounded-lg border overflow-hidden bg-[var(--bg-elevated)] transition-colors cursor-pointer ${
                active ? 'border-[var(--accent)] ring-1 ring-[var(--accent)]' : 'border-[var(--border)] hover:border-[var(--accent)]'
              }`}
            >
              <div className="relative h-16 w-full bg-[#0e1219] overflow-hidden">
                <picture>
                  <source srcSet={p.webp} type="image/webp" />
                  <img
                    src={p.src}
                    alt={p.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    loading="lazy"
                  />
                </picture>
                {matched && (
                  <span className="absolute top-1 left-1 px-1.5 py-0.2 rounded bg-amber-400/95 text-slate-950 text-[9px] font-bold">
                    本团匹配
                  </span>
                )}
              </div>
              <div className="p-1.5 space-y-0.5">
                <div className="text-[11px] font-semibold text-[var(--text-main)] truncate">{p.title.split(' · ')[0]}</div>
                <div className="text-[9px] text-[var(--text-muted)] truncate">{p.subtitle}</div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );

  if (!board) {
    return (
      <div className="border-b border-[var(--border)]">
        <div className="map-tools justify-center min-h-20">
          {gm ? (
            <>
              <button
                type="button"
                className="primary"
                disabled={busy}
                title={`一键铺设最契合当前剧本的「${recommendedPreset.title.split(' · ')[0]}」并放置调查员`}
                onClick={() => void handleSmartAutoSetup(recommendedPreset)}
              >
                <Sparkles />
                <span>⚡ 一键部署本场战图</span>
              </button>
              <button disabled={busy} onClick={() => void newBoard()}>
                <Grid2X2 />
                启用网格底板
              </button>
              <button
                type="button"
                disabled={busy}
                aria-pressed={panel === 'presets'}
                title="选用内置 12 套高清顶视战棋地图"
                onClick={() => toggle('presets')}
              >
                <Images />
                <span>地图库 (12)</span>
              </button>
              {uploadControls}
            </>
          ) : seatSession ? (
            '等待主持人铺设地图'
          ) : (
            '切换到「KP 幕后」即可铺设地图'
          )}
        </div>
        {presetPickerGrid}
      </div>
    );
  }

  const add = async (tokens: MapToken[]) => {
    if (await mapCommand('UPSERT_MAP_TOKEN', { tokens: place(board, tokens) })) switchTool('move');
  };
  const fog = board.fog.shapes;
  const walls: MapWall[] = board.walls ?? [];
  const doors: MapDoor[] = board.doors ?? [];
  const visibleDoors = doors.filter((d) => gm || !d.secret || d.open);
  const visibleHotspotCount = (activePreset?.hotspots ?? []).filter((h) => gm || !h.secret).length;
  const lights: MapLight[] = board.lights ?? [];

  const updateFog = (shapes: FogShape[]) => mapCommand('UPDATE_MAP_FOG', { enabled: Boolean(shapes.length), shapes });
  const coverAll = () =>
    updateFog([
      {
        id: generateClientId('fog'),
        mode: 'cover',
        points: [
          { x: 0, y: 0 },
          { x: board.width, y: 0 },
          { x: board.width, y: board.height },
          { x: 0, y: board.height }
        ]
      }
    ]);
  const addFog = (mode: 'cover' | 'reveal', pts: MapPoint[]) =>
    updateFog([...fog, { id: generateClientId('fog'), mode, points: pts }]);

  const commitVisionBoard = (patch: Partial<{ walls: MapWall[]; lights: MapLight[]; dynamicVision: boolean }>) =>
    void mapCommand('SET_TACTICAL_MAP', {
      assetId: board.assetId ?? null,
      presetId: board.presetId ?? null,
      width: board.width,
      height: board.height,
      grid: board.grid,
      walls: patch.walls ?? walls,
      doors,
      lights: patch.lights ?? lights,
      dynamicVision: patch.dynamicVision ?? Boolean(board.dynamicVision),
      reset: false
    });

  const handleToggleDoor = (doorId: string, patch?: { open?: boolean; locked?: boolean; secret?: boolean }) => {
    if (busy) return;
    void mapCommand('TOGGLE_MAP_DOOR', { id: doorId, ...(patch ?? {}) });
  };

  const handleAddWall = (pts: MapPoint[]) => {
    if (!gm || busy || pts.length < 2) return;
    commitVisionBoard({
      walls: [...walls, { id: generateClientId('wall'), points: pts }],
      dynamicVision: true
    });
  };

  const handleToggleLight = (pt: MapPoint) => {
    if (!gm || busy) return;
    const hitIdx = lights.findIndex((l) => Math.hypot(l.x - pt.x, l.y - pt.y) <= 22);
    if (hitIdx >= 0) {
      commitVisionBoard({ lights: lights.filter((_, idx) => idx !== hitIdx) });
    } else {
      commitVisionBoard({
        lights: [
          ...lights,
          { id: generateClientId('light'), x: pt.x, y: pt.y, range: Math.max(board.grid.size * 5, 280), color: '#fbbf24', intensity: 1.1 }
        ],
        dynamicVision: true
      });
    }
  };

  const formatDistance = (a: MapToken, b: MapToken): string => {
    const px = Math.hypot(a.x - b.x, a.y - b.y);
    const cells = px / Math.max(1, board.grid.size);
    const dist = cells * board.grid.unitScale;
    const rounded = Number(dist.toFixed(1));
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
    const nx = Math.max(0, Math.min(board.width, t.x + dxCells * board.grid.size));
    const ny = Math.max(0, Math.min(board.height, t.y + dyCells * board.grid.size));
    if (nx === t.x && ny === t.y) return;
    void mapCommand('MOVE_MAP_TOKEN', { id: t.id, x: nx, y: ny });
  };

  const kindLabel: Record<MapToken['kind'], string> = {
    pc: '调查员',
    npc: 'NPC',
    monster: '敌人',
    prop: '物件'
  };

  return (
    <section
      aria-label="战术地图"
      className={
        fullscreen
          ? 'fixed inset-0 z-[44] h-[100dvh] flex flex-col bg-[var(--bg-app)]'
          : 'tactical-table relative flex flex-col border-b border-[var(--border)]'
      }
      onKeyDown={(event) => {
        if (event.key === 'Escape' && !event.nativeEvent.isComposing) {
          event.stopPropagation();
          if (panel || tool !== 'move') {
            switchTool('move');
          } else if (fullscreen) {
            setFullscreen(false);
          }
        }
      }}
    >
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
            <button
              type="button"
              title="移动 · 拖空白平移，滚轮或双指缩放"
              aria-pressed={tool === 'move' && !panel}
              onClick={() => switchTool('move')}
            >
              <Move />
              <span>移动</span>
            </button>
            <button
              type="button"
              title="框选 · 左键拖框同时选中多枚可移动棋子，拖其中一枚全队齐步移动（亦可按住 Shift 框选）"
              aria-pressed={tool === 'select'}
              onClick={() => switchTool('select')}
            >
              <BoxSelect />
              <span>框选</span>
            </button>
            <button type="button" title="测距 · 拖出直尺" aria-pressed={tool === 'measure'} onClick={() => switchTool('measure')}>
              <Ruler />
              <span>测距</span>
            </button>
            <select className="text-xs max-w-24 bg-[var(--bg-panel)]" aria-label="范围模板" value={shape}
              onChange={e => { setShape(e.target.value as Shape); setTool('measure'); }}>
              <option>直线测距</option><option>圆形半径</option><option>锥形扇区</option>
            </select>
            <button type="button" title="标点 · Alt + 单击" aria-pressed={tool === 'ping'} onClick={() => switchTool('ping')}>
              <MapPin />
              <span>标点</span>
            </button>
            <button
              type="button"
              title="吸附格心 · 按住 Shift 暂时自由移动"
              disabled={!board.grid.enabled}
              aria-pressed={board.grid.enabled && snap}
              onClick={() => setSnap(!snap)}
            >
              <Magnet />
              <span>吸附</span>
            </button>
          </>
        )}

        <button
          type="button"
          title={fullscreen ? '退出全屏战棋桌 (Esc)' : '全屏展开战棋桌面'}
          aria-pressed={fullscreen}
          onClick={() => {
            if (!fullscreen && viewStyle === 'list') setViewStyle('canvas');
            setFullscreen((v) => !v);
          }}
        >
          {fullscreen ? <Minimize2 /> : <Maximize2 />}
          <span>{fullscreen ? '退出全屏' : '全屏'}</span>
        </button>

        {viewStyle === 'canvas' && visibleHotspotCount > 0 && (
          <button
            type="button"
            aria-label={`热点 (${visibleHotspotCount})`}
            title="显示或隐藏地图上的可勘察场景热点"
            aria-pressed={showHotspots}
            onClick={() => setShowHotspots((v) => !v)}
          >
            <Compass />
            <span>热点 ({visibleHotspotCount})</span>
          </button>
        )}

        {zones.length > 0 && <button aria-pressed={showZones} onClick={() => setShowZones(v => !v)}>区域铭牌</button>}
        {['房间区域', '光源/机关', '战图热点'].map(label => <button key={label} aria-pressed={strip === label}
          onClick={() => { setDoorsPanelOpen(false); setStrip(strip === label ? '' : label); }}>{label}</button>)}
        {visibleDoors.length > 0 && (
          <button
            type="button"
            aria-label={`门扇 (${visibleDoors.length})`}
            title="开关或管理地图门扇（关闭门扇将实时阻断动态视野）"
            aria-pressed={doorsPanelOpen}
            onClick={() => { setStrip(''); setDoorsPanelOpen((v) => !v); }}
          >
            <DoorOpen />
            <span>门扇 ({visibleDoors.length})</span>
          </button>
        )}

        {gm && (
          <>
            <i className="mx-1 h-4 border-l border-[var(--border-strong)]" />
            <button type="button" title="更换内置战棋地图 (12 套)" aria-pressed={panel === 'presets'} onClick={() => toggle('presets')}>
              <Images />
              <span>地图库</span>
            </button>
            {uploadControls}
            <button type="button" title="网格设置" aria-pressed={panel === 'grid'} onClick={() => toggle('grid')}>
              <Grid2X2 />
              <span>网格</span>
            </button>
            <button
              type="button"
              title="导入调查员"
              disabled={busy || !missing.length}
              onClick={() =>
                void add(
                  missing.slice(0, 64).map((a, i) => ({
                    id: generateClientId('pc'),
                    actorId: a.id,
                    kind: 'pc',
                    label: a.name.slice(0, 64),
                    size: 1,
                    x: 0,
                    y: 0,
                    color: colors[i % colors.length],
                    locked: false,
                    hidden: false
                  }))
                )
              }
            >
              <Users />
              <span>导入</span>
            </button>
            <button type="button" title="添加棋子" aria-pressed={panel === 'add'} onClick={() => toggle('add')}>
              <Plus />
              <span>棋子</span>
            </button>
            {viewStyle === 'canvas' && (
              <>
                <button type="button" title="战争迷雾" aria-pressed={panel === 'fog'} onClick={() => toggle('fog')}>
                  <CloudFog />
                  <span>迷雾</span>
                </button>
                <button type="button" title="动态视野、墙体与光源" aria-pressed={panel === 'vision'} onClick={() => toggle('vision')}>
                  <Sun />
                  <span>光墙</span>
                </button>
              </>
            )}
          </>
        )}
      </div>

      {roomId && activePreset !== recommendedPreset && gm && <button className="text-xs p-1" onClick={() => void applyPresetBoard(recommendedPreset)}>部署对应战图 · {recommendedPreset.title}</button>}
      {strip && <div className="map-tools max-h-32 overflow-y-auto" aria-label={strip}>
        {strip === '房间区域' && zones.map(z => <div key={z.id} className="flex flex-wrap items-center text-xs">
          <button title={z.hint} onClick={() => { setFocusId(z.id); setViewStyle('canvas'); setShowZones(true); setStrip(''); }}>{z.name}</button>
          {z.locationId && <button onClick={() => onExplore?.(z.locationId!)}>探索地点 ↗</button>}
        </div>)}
        {strip === '光源/机关' && lights.filter(l => gm || !l.secret).map(l => {
          const change = (patch = {}) => void mapCommand('TOGGLE_MAP_LIGHT', { id: l.id, ...patch });
          return <div key={l.id} className="flex flex-wrap">
            <button disabled={busy || (!gm && l.locked)} onClick={() => change()}>{l.enabled === false ? '○' : '☀'} {l.label ?? '光源'}</button>
            {gm && <>
              <button disabled={busy} onClick={() => change({ locked: !l.locked })}>{l.locked ? '解锁' : '锁定'}</button>
              <button disabled={busy} onClick={() => change({ secret: !l.secret })}>{l.secret ? '显露' : '隐藏'}</button>
            </>}
          </div>;
        })}
        {strip === '战图热点' && activePreset?.hotspots.filter(h => gm || !h.secret).map(h =>
          <div key={h.id} className="flex flex-wrap items-center text-xs">{h.title} {anchorToken && '距 ' + anchorToken.label + ' ' + rangeText(board.grid, anchorToken, h)}
            <button disabled={busy} onClick={() => onInvestigateHotspot?.(h.suggestedAction)}>立即调查</button>
            <button onClick={() => onFillHotspotDraft?.(h.suggestedAction)}>填入行动</button>
            <button onClick={() => pingMap(h.x,h.y)}>标点</button>
          </div>)}
      </div>}
      {token && <div className="map-tools" aria-label="棋子快捷操作">
        {token.actorId && investigators[token.actorId] && <>
          {!seatSession && !investigators[token.actorId].isEnemy && <button onClick={() => selectInvestigator(token.actorId!)}>设为行动者</button>}
          {(!seatSession || actorId === token.actorId) && <button onClick={() => { setFullscreen(false); onSheet?.(token.actorId!); }}>角色卡</button>}
        </>}
        <button onClick={() => { setViewStyle('canvas'); setFromToken(true); setTool('measure'); }}>从此测距</button>
        {gm && <>
          <button disabled={busy} onClick={() => void mapCommand('UPSERT_MAP_TOKEN', { ...token, hidden: !token.hidden })}>{token.hidden ? '现身' : '隐身'}</button>
          <button disabled={busy} onClick={() => void mapCommand('UPSERT_MAP_TOKEN', { ...token, locked: !token.locked })}>{token.locked ? '解锁' : '锁定'}</button>
          <button disabled={busy} onClick={() => void mapCommand('REMOVE_MAP_TOKEN', { id: token.id })}>移出</button>
        </>}
      </div>}
      {selectedIds.length > 1 && viewStyle === 'canvas' && (
        <div className="px-3 py-1 bg-[var(--accent-soft)] border-t border-[var(--accent)]/30 text-[11px] text-[var(--accent)] flex items-center justify-center gap-3">
          <span>已框选 {selectedIds.length} 枚棋子 · 拖任意选中棋子即可齐步移动</span>
          <button type="button" className="underline cursor-pointer" onClick={() => setSelectedIds([])}>
            取消框选
          </button>
        </div>
      )}

      {doorsPanelOpen && visibleDoors.length > 0 && (
        <div className="px-3 py-1.5 border-t border-[var(--border)] bg-[var(--bg-elevated)]/90 flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="text-[var(--text-muted)] font-medium mr-1">门扇开关与光墙控制：</span>
          {visibleDoors.map((d) => {
            const lockedOutForPlayer = !gm && Boolean(d.locked);
            return (
              <div
                key={d.id}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border border-[var(--border)] bg-[var(--bg-panel)]"
              >
                <span className={d.open ? 'text-emerald-400' : d.locked ? 'text-rose-400' : d.secret ? 'text-purple-400' : 'text-amber-400'}>
                  {d.locked ? '🔒' : d.secret ? '🗝️' : d.open ? '🟢' : '🟠'}
                </span>
                <span className="font-medium text-[var(--text-main)]">{d.label ?? d.id}</span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    if (lockedOutForPlayer) {
                      playDoorSfx('locked');
                      onFillHotspotDraft?.('我检查' + (d.label ?? '门扇') + '的门锁并尝试撬锁。');
                      toast(`「${d.label ?? '门扇'}」已上锁，需在剧情中解锁或由房主打开`);
                      return;
                    }
                    playDoorSfx(d.open ? 'close' : 'open');
                    handleToggleDoor(d.id, { open: !d.open });
                  }}
                  className="px-1.5 py-0.2 rounded bg-[var(--accent-soft)] text-[var(--accent)] font-semibold hover:brightness-110 cursor-pointer disabled:opacity-50"
                >
                  {d.open ? '关门' : lockedOutForPlayer ? '检查门锁' : '开门'}
                </button>
                {gm && (
                  <>
                    <button
                      type="button"
                      disabled={busy}
                      title={d.locked ? '解锁' : '上锁'}
                      onClick={() => handleToggleDoor(d.id, { locked: !d.locked })}
                      className="px-1 py-0.2 rounded border border-[var(--border)] text-[10px] text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
                    >
                      {d.locked ? '解锁' : '上锁'}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      title={d.secret ? '公开为普通门' : '设为仅KP可见暗门'}
                      onClick={() => handleToggleDoor(d.id, { secret: !d.secret })}
                      className="px-1 py-0.2 rounded border border-[var(--border)] text-[10px] text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
                    >
                      {d.secret ? '公开' : '暗门'}
                    </button>
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}

      {presetPickerGrid}

      {gm && panel !== 'presets' && (panel || (viewStyle === 'canvas' && token)) && (
        <div
          className={
            'map-tools map-controls justify-center' +
            (viewStyle === 'canvas' && token && !panel
              ? ' absolute top-11 left-2 max-w-[calc(100%-1rem)] z-10 rounded-md shadow'
              : '')
          }
        >
          {panel === 'grid' && (
            <GridForm
              board={board}
              blank={() => void newBoard()}
              save={async (grid) => {
                const { assetId, presetId, width, height } = board;
                if (await mapCommand('SET_TACTICAL_MAP', { assetId: assetId ?? null, presetId: presetId ?? null, width, height, grid })) {
                  switchTool('move');
                }
              }}
            />
          )}
          {panel === 'add' && (
            <form
              className="map-form"
              onSubmit={(e) => {
                e.preventDefault();
                const data = new FormData(e.currentTarget);
                void add([
                  {
                    id: generateClientId('piece'),
                    label: String(data.get('label')).trim(),
                    kind: data.get('kind') as MapToken['kind'],
                    x: 0,
                    y: 0,
                    size: Number(data.get('size')),
                    color: String(data.get('color')),
                    hidden: data.has('hidden'),
                    locked: false
                  }
                ]);
              }}
            >
              <select aria-label="类型" name="kind">
                <option value="monster">怪物</option>
                <option value="npc">NPC</option>
                <option value="prop">物件</option>
              </select>
              <input name="label" aria-label="名称" maxLength={64} placeholder="名称" required pattern=".*\S.*" />
              <input name="color" aria-label="颜色" type="color" defaultValue="#ad4840" />
              <label>
                格
                <input name="size" type="number" min=".25" max="8" step=".25" defaultValue="1" required />
              </label>
              <label>
                <input type="checkbox" name="hidden" defaultChecked />
                隐藏
              </label>
              <button className="primary" disabled={busy}>
                放置
              </button>
            </form>
          )}
          {panel === 'fog' && (
            <>
              <button type="button" aria-pressed={tool === 'cover'} onClick={() => setTool('cover')}>
                覆盖
              </button>
              <button type="button" aria-pressed={tool === 'reveal'} onClick={() => setTool('reveal')}>
                揭开
              </button>
              <button type="button" title="切换矩形或多边形" onClick={() => setPolygon(!polygon)}>
                {polygon ? '逐点多边形' : '拖动矩形'}
              </button>
              <button type="button" disabled={busy} onClick={coverAll}>
                全遮
              </button>
              <button type="button" disabled={busy || !fog.length} onClick={() => updateFog(fog.slice(0, -1))}>
                撤一步
              </button>
              <button type="button" disabled={busy || !fog.length} onClick={() => {
                if (window.confirm('确认清除地图上的所有战争迷雾吗？此操作无法撤销。')) {
                  updateFog([]);
                }
              }}>
                清除迷雾
              </button>
            </>
          )}
          {panel === 'vision' && (
            <>
              <button
                type="button"
                aria-pressed={Boolean(board.dynamicVision)}
                disabled={busy}
                onClick={() => commitVisionBoard({ dynamicVision: !board.dynamicVision })}
              >
                <Eye />
                <span>{board.dynamicVision ? '动态视野：开' : '动态视野：关'}</span>
              </button>
              <button type="button" aria-pressed={tool === 'wall'} onClick={() => setTool(tool === 'wall' ? 'move' : 'wall')}>
                <Shield />
                <span>画墙 ({walls.length})</span>
              </button>
              <button type="button" aria-pressed={tool === 'light'} onClick={() => setTool(tool === 'light' ? 'move' : 'light')}>
                <Lightbulb />
                <span>点光源 ({lights.length})</span>
              </button>
              <button
                type="button"
                disabled={busy || !walls.length}
                onClick={() => commitVisionBoard({ walls: walls.slice(0, -1) })}
              >
                撤一道墙
              </button>
              <button
                type="button"
                disabled={busy || (!walls.length && !lights.length)}
                onClick={() => {
                  if (window.confirm('确认清空所有光墙与光源并关闭动态视野吗？此操作无法撤销。')) {
                    commitVisionBoard({ walls: [], lights: [], dynamicVision: false });
                  }
                }}
              >
                清空光墙
              </button>
            </>
          )}
          {viewStyle === 'canvas' && token && (
            <>
              <strong className="max-w-32 truncate">{token.label}</strong>
              <button
                type="button"
                disabled={busy}
                title={token.hidden ? '公开棋子' : '隐藏棋子'}
                onClick={() => mapCommand('UPSERT_MAP_TOKEN', { ...token, hidden: !token.hidden })}
              >
                {token.hidden ? (
                  <>
                    <EyeOff />
                    仅 KP
                  </>
                ) : (
                  <>
                    <Eye />
                    公开
                  </>
                )}
              </button>
              <button
                type="button"
                disabled={busy}
                title={token.locked ? '解锁棋子' : '锁定棋子'}
                onClick={() => mapCommand('UPSERT_MAP_TOKEN', { ...token, locked: !token.locked })}
              >
                {token.locked ? (
                  <>
                    <Lock />
                    已锁定
                  </>
                ) : (
                  <>
                    <LockOpen />
                    可移动
                  </>
                )}
              </button>
              <button
                type="button"
                title="移除棋子"
                disabled={busy}
                onClick={() => {
                  if (window.confirm('确认从地图移除该棋子吗？')) {
                    mapCommand('REMOVE_MAP_TOKEN', { id: token.id });
                  }
                }}
              >
                <Trash2 />
              </button>
            </>
          )}
          <button type="button" title="关闭工具" onClick={() => switchTool('move')}>
            <X />
          </button>
        </div>
      )}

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
                const canMoveToken = gm || (t.kind === 'pc' && !t.locked && Boolean(actorId && t.actorId === actorId));
                return (
                  <div
                    key={t.id}
                    onClick={() => setSelected(t.id)}
                    className={`rounded-xl border px-2.5 py-2 bg-[var(--bg-panel)] flex flex-wrap items-center justify-between gap-2 cursor-pointer ${
                      isAnchor ? 'border-[var(--accent)] bg-[var(--accent-soft)]/25' : 'border-[var(--border)]'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-3 h-3 rounded-full shrink-0 border border-white/30" style={{ backgroundColor: t.color }} />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-semibold text-[var(--text-main)] truncate max-w-[140px]">{t.label}</span>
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
                    <div className="flex flex-wrap items-center gap-1" onClick={(e) => e.stopPropagation()}>
                      {canMoveToken && (
                        <div className="inline-flex items-center gap-0.5 rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] p-0.5">
                          <button
                            type="button"
                            disabled={busy}
                            aria-label={`将 ${t.label} 向上移动一格`}
                            onClick={() => stepToken(t, 0, -1)}
                            className="w-11 h-11 sm:w-7 sm:h-7 rounded flex items-center justify-center hover:bg-[var(--bg-panel)]"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            aria-label={`将 ${t.label} 向下移动一格`}
                            onClick={() => stepToken(t, 0, 1)}
                            className="w-11 h-11 sm:w-7 sm:h-7 rounded flex items-center justify-center hover:bg-[var(--bg-panel)]"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            aria-label={`将 ${t.label} 向左移动一格`}
                            onClick={() => stepToken(t, -1, 0)}
                            className="w-11 h-11 sm:w-7 sm:h-7 rounded flex items-center justify-center hover:bg-[var(--bg-panel)]"
                          >
                            <ArrowLeft className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            aria-label={`将 ${t.label} 向右移动一格`}
                            onClick={() => stepToken(t, 1, 0)}
                            className="w-11 h-11 sm:w-7 sm:h-7 rounded flex items-center justify-center hover:bg-[var(--bg-panel)]"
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
                            className="w-11 h-11 sm:w-7 sm:h-7 rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] flex items-center justify-center"
                          >
                            {t.hidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            title="移除棋子"
                            onClick={() => {
                              if (window.confirm('确认从地图移除该棋子吗？')) {
                                void mapCommand('REMOVE_MAP_TOKEN', { id: t.id });
                              }
                            }}
                            className="w-11 h-11 sm:w-7 sm:h-7 rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--danger)] flex items-center justify-center"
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
        <MapCanvas
          key={`${board.assetId ?? board.presetId ?? 'grid'}`}
          campaignId={state.campaign.id}
          branchId={state.activeBranch.id}
          shape={shape}
          origin={fromToken ? token : undefined}
          zones={showZones ? zones : []}
          focusZone={focusZone}
          board={board}
          actors={investigators}
          gm={gm}
          actorId={actorId}
          tool={tool}
          snap={snap}
          selected={selected}
          selectedIds={selectedIds}
          select={(id) => {
            setSelected(id);
            if (!id) setSelectedIds([]);
            if (tool !== 'select') setPanel(undefined);
          }}
          onSelectIds={setSelectedIds}
          polygon={polygon}
          addFog={addFog}
          onAddWall={handleAddWall}
          onToggleLight={handleToggleLight}
          onToggleDoor={handleToggleDoor}
          hotspots={activePreset?.hotspots}
          showHotspots={showHotspots}
          onInvestigateHotspot={onInvestigateHotspot}
          onFillHotspotDraft={onFillHotspotDraft}
        />
      )}
    </section>
  );
}
