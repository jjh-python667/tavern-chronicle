import { MonsterSeal } from '../art/Plate';
import type { RoomZone } from '../utils/battleZones';
import { area, rangeText, type Shape } from '../utils/range';
import { useEffect, useId, useMemo, useRef, useState, type PointerEvent } from 'react';
import type { MapDoor, MapPoint, MapToken, MapWall, TacticalMapState, WorldState } from '@tavern/core';
import { Minus, Plus, Scan, X } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { buildAuthHeaders, getApiBaseUrl } from '../api/client';
import { type BattlemapHotspot, resolveBattlemapPreset } from '../utils/battlemapPresets';
import { playDoorSfx, playUiSoftTapSfx } from '../utils/sfx';
import { computeVisibilityPolygon } from '../utils/visionRaycast';

export type Tool = 'move' | 'select' | 'measure' | 'ping' | 'cover' | 'reveal' | 'wall' | 'light';
export interface ExternalMapPing {
  branchId: string;
  playerName: string;
  x: number;
  y: number;
  color: string;
  time: number;
}
type Camera = { x: number; y: number; scale: number };
type Gesture = {
  tool: Tool;
  start: MapPoint;
  current: MapPoint;
  screen: MapPoint;
  camera: Camera;
  token?: MapToken;
  groupTokens?: MapToken[];
  moved: boolean;
};

const clamp = (v: number, max: number) => Math.max(0, Math.min(v, max));
const distance = (a: MapPoint, b: MapPoint) => Math.hypot(a.x - b.x, a.y - b.y);
const points = (list: MapPoint[]) => list.map((p) => `${p.x},${p.y}`).join(' ');
function rectangle(a: MapPoint, b: MapPoint) {
  return [a, { x: b.x, y: a.y }, b, { x: a.x, y: b.y }];
}

// Choose the first free nameplate position in screen pixels. Selected tokens get priority.
function layoutPieces(
  board: TacticalMapState,
  gesture: Gesture | undefined,
  selectedSet: Set<string>,
  s: number
) {
  const delta =
    gesture?.token && gesture.moved
      ? { dx: gesture.current.x - gesture.token.x, dy: gesture.current.y - gesture.token.y }
      : { dx: 0, dy: 0 };
  const movingGroupIds = new Set((gesture?.groupTokens ?? []).map((t) => t.id));

  const pieces = board.tokens.map((t) => {
    let p: MapPoint = t;
    if (gesture?.token && gesture.moved) {
      if (t.id === gesture.token.id) {
        p = gesture.current;
      } else if (movingGroupIds.has(t.id)) {
        p = {
          x: clamp(t.x + delta.dx, board.width),
          y: clamp(t.y + delta.dy, board.height)
        };
      }
    }
    const r = Math.max(8 / s, board.grid.size * t.size * 0.4);
    const label =
      (t.hidden ? '隐 · ' : '') +
      (t.locked ? '锁 · ' : '') +
      (t.label.length > 10 ? `${t.label.slice(0, 9)}…` : t.label);
    return { t, p, r, label, labelY: 0 };
  });

  const boxes = pieces.map(({ p, r }) => ({ x: p.x * s, y: p.y * s, w: r * s, h: r * s }));
  pieces.sort((a, b) => Number(selectedSet.has(a.t.id)) - Number(selectedSet.has(b.t.id)));
  for (let i = pieces.length - 1; i >= 0; i--) {
    const piece = pieces[i];
    const x = piece.p.x * s;
    const w = piece.label.length * 6 + 2;
    for (const sign of [1, -1]) {
      const offset = sign * (piece.r * s + 12);
      const y = piece.p.y * s + offset;
      if (boxes.some((b) => Math.abs(x - b.x) < w + b.w && Math.abs(y - b.y) < 8 + b.h)) continue;
      boxes.push({ x, y, w, h: 8 });
      piece.labelY = (offset + 4) / s;
      break;
    }
    if (selectedSet.has(piece.t.id) && !piece.labelY) piece.labelY = piece.r + 16 / s;
  }
  return pieces;
}

export function MapCanvas({
  campaignId,
  branchId,
  board,
  actors,
  gm,
  actorId,
  tool,
  selected,
  selectedIds = [],
  select,
  onSelectIds,
  snap,
  polygon,
  addFog,
  onAddWall,
  onToggleLight,
  onToggleDoor,
  hotspots,
  showHotspots = false,
  onInvestigateHotspot,
  onFillHotspotDraft,
  readOnly = false,
  displayCode,
  shape = '直线测距', origin, zones = [], focusZone, externalPing
}: {
  campaignId: string;
  branchId: string;
  board: TacticalMapState;
  actors: WorldState['investigators'];
  gm: boolean;
  actorId?: string | null;
  tool: Tool;
  selected?: string;
  selectedIds?: string[];
  select: (id?: string) => void;
  onSelectIds?: (ids: string[]) => void;
  snap: boolean;
  polygon: boolean;
  addFog: (mode: 'cover' | 'reveal', points: MapPoint[]) => void;
  onAddWall?: (points: MapPoint[]) => void;
  onToggleLight?: (pt: MapPoint) => void;
  onToggleDoor?: (doorId: string, patch?: { open?: boolean; locked?: boolean; secret?: boolean }) => void;
  hotspots?: BattlemapHotspot[];
  showHotspots?: boolean;
  onInvestigateHotspot?: (action: string) => void;
  onFillHotspotDraft?: (draft: string) => void;
  readOnly?: boolean;
  displayCode?: string;
  shape?: Shape;
  origin?: MapToken;
  zones?: RoomZone[];
  focusZone?: RoomZone;
  externalPing?: ExternalMapPing | null;
}) {
  const svg = useRef<SVGSVGElement>(null);
  const uid = useId();
  const { assetId, presetId, width, height, grid, fog, walls = [], lights = [], dynamicVision } = board;
  const doors: MapDoor[] = board.doors ?? [];
  const preset = useMemo(() => resolveBattlemapPreset(presetId), [presetId]);
  const [image, setImage] = useState('');
  const [presetFallback, setPresetFallback] = useState(false);
  const [camera, setCamera] = useState<Camera>({ x: 0, y: 0, scale: 1 });
  const [gesture, setGesture] = useState<Gesture>();
  const [measure, setMeasure] = useState<MapPoint[]>([]);
  const [vertices, setVertices] = useState<MapPoint[]>([]);
  const [activeHotspotId, setActiveHotspotId] = useState<string | null>(null);
  const [doorId, setDoorId] = useState<string>();
  const door = doors.find(d => d.id === doorId);
  const [flash, setFlash] = useState(false);
  const anchor = origin ?? board.tokens.find(t => t.id === selected) ?? board.tokens.find(t => actorId && t.actorId === actorId) ?? board.tokens.find(t => t.kind === 'pc');
  const [activeDoorNotice, setActiveDoorNotice] = useState<string | null>(null);
  const pointers = useRef(new Map<number, MapPoint>());
  const suppressTap = useRef(false);
  const pinch = useRef<{ center: MapPoint; span: number; camera: Camera } | null>(null);
  const { mapCommand, pingMap, mapPing, isStreaming, mapBusy } = useAppStore();
  const [pulse, setPulse] = useState<ExternalMapPing | null>(null);
  const effectivePing = externalPing !== undefined ? externalPing : mapPing;

  const visibleHotspots = useMemo(
    () => (showHotspots && !readOnly ? (hotspots ?? []).filter((h) => gm || !h.secret) : []),
    [hotspots, showHotspots, readOnly, gm]
  );
  const activeHotspot = useMemo(
    () => visibleHotspots.find((h) => h.id === activeHotspotId) ?? null,
    [visibleHotspots, activeHotspotId]
  );

  const editable = gm && !readOnly && !mapBusy && !isStreaming;
  const movable = (t: MapToken) =>
    !readOnly &&
    !mapBusy &&
    !isStreaming &&
    (gm || (t.kind === 'pc' && !t.locked && Boolean(actorId) && t.actorId === actorId));

  const selectedSet = useMemo(() => {
    const set = new Set<string>(selectedIds);
    if (selected) set.add(selected);
    return set;
  }, [selected, selectedIds]);

  const toWorld = (p: MapPoint, cam = camera) => ({
    x: (p.x - cam.x) / cam.scale,
    y: (p.y - cam.y) / cam.scale
  });
  const bounded = (p: MapPoint) => ({ x: clamp(p.x, width), y: clamp(p.y, height) });
  const screen = (e: PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - box.left, y: e.clientY - box.top };
  };

  function fitted() {
    const box = svg.current!.getBoundingClientRect();
    const scale = Math.max(0.001, Math.min(box.width / width, box.height / height) * 0.96);
    return { x: (box.width - width * scale) / 2, y: (box.height - height * scale) / 2, scale };
  }
  function zoom(cam: Camera, factor: number, center: MapPoint, target = center) {
    const base = fitted().scale;
    const scale = Math.max(base * 0.45, Math.min(base * 24, cam.scale * factor));
    const anchor = toWorld(center, cam);
    return { scale, x: target.x - anchor.x * scale, y: target.y - anchor.y * scale };
  }
  function zoomCenter(factor: number) {
    const box = svg.current!.getBoundingClientRect();
    setCamera(zoom(camera, factor, { x: box.width / 2, y: box.height / 2 }));
  }

  useEffect(() => {
    const el = svg.current!;
    let previous: Camera | undefined;
    const fit = () => {
      const next = fitted();
      const prev = previous;
      previous = next;
      setCamera((cam) => {
        if (!prev || (cam.scale === prev.scale && cam.x === prev.x && cam.y === prev.y)) return next;
        return {
          ...cam,
          x: cam.x + next.x - prev.x + (width * (next.scale - prev.scale)) / 2,
          y: cam.y + next.y - prev.y + (height * (next.scale - prev.scale)) / 2
        };
      });
    };
    const observer = new ResizeObserver(fit);
    observer.observe(el);
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const box = el.getBoundingClientRect();
      const anchor = { x: e.clientX - box.left, y: e.clientY - box.top };
      setCamera((cam) => zoom(cam, Math.exp(-e.deltaY * 0.0016), anchor));
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => {
      observer.disconnect();
      el.removeEventListener('wheel', wheel);
    };
  }, [width, height]);

  useEffect(() => {
    if (!focusZone || !svg.current) return;
    const bounds = focusZone.bounds;
    const el = svg.current;
    let frame = 0;
    setFlash(true);
    el.scrollIntoView({ block: 'nearest' });
    const timer = window.setTimeout(() => setFlash(false), 2300);
    frame = requestAnimationFrame(() => {
      const { width, height } = el.getBoundingClientRect();
      const scale = Math.min(width / bounds.width, height / bounds.height) * 0.88;
      const x = width / 2 - (bounds.x + bounds.width / 2) * scale;
      const y = height / 2 - (bounds.y + bounds.height / 2) * scale;
      const start = performance.now();
      const from = camera.scale === 1 ? fitted() : camera;
      function step(now: number) {
        const f = 1 - Math.pow(1 - Math.min(1, (now - start) / 400), 3);
        setCamera({ x: from.x + (x - from.x) * f, y: from.y + (y - from.y) * f, scale: from.scale + (scale - from.scale) * f });
        if (f < 1) frame = requestAnimationFrame(step);
      }
      frame = requestAnimationFrame(step);
    });
    return () => { clearTimeout(timer); cancelAnimationFrame(frame); };
  }, [focusZone, branchId]);

  useEffect(() => {
    setPresetFallback(false);
    setImage('');
    if (!assetId) return;
    const abort = new AbortController();
    let url = '';
    void (async () => {
      const q = displayCode ? `?displayCode=${encodeURIComponent(displayCode)}` : '';
      const path = `/api/campaigns/${campaignId}/assets/${assetId}${q}`;
      const headers = displayCode ? { 'x-display-code': displayCode } : buildAuthHeaders(false);
      const res = await fetch((await getApiBaseUrl()) + path, { headers, signal: abort.signal });
      if (!res.ok) throw new Error();
      const blob = await res.blob();
      if (!abort.signal.aborted) {
        url = URL.createObjectURL(blob);
        setImage(url);
      }
    })().catch(() => {
      if (!abort.signal.aborted) setImage('error');
    });
    return () => {
      abort.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [assetId, campaignId, displayCode]);

  useEffect(() => {
    if (!effectivePing || effectivePing.branchId !== branchId || Date.now() - effectivePing.time > 1600) return;
    setPulse(effectivePing);
    const timer = window.setTimeout(() => setPulse(null), 1600);
    return () => clearTimeout(timer);
  }, [effectivePing, branchId]);

  useEffect(() => {
    setMeasure([]);
    setDoorId(undefined);
    setGesture(undefined);
    setVertices([]);
  }, [tool, polygon, origin?.id]);

  const lastLights = useRef(lights);
  useEffect(() => {
    if (lights.some(l => lastLights.current.some(old => old.id === l.id && (old.enabled === false) !== (l.enabled === false)))) playUiSoftTapSfx();
    lastLights.current = lights;
  }, [lights]);

  useEffect(() => {
    setActiveHotspotId(null);
    setActiveDoorNotice(null);
  }, [presetId, assetId]);

  const effectiveOccluderWalls = useMemo<MapWall[]>(() => {
    const closedDoors = doors.filter((d) => !d.open);
    if (!closedDoors.length) return walls;
    return [
      ...walls,
      ...closedDoors.map((d) => ({
        id: `__door_${d.id}`,
        points: [
          { x: d.x1, y: d.y1 },
          { x: d.x2, y: d.y2 }
        ]
      }))
    ];
  }, [walls, doors]);

  // Precompute 2D raycast visibility polygons for PC tokens and static light sources
  const visionData = useMemo(() => {
    if (!dynamicVision && !lights.length) return null;
    const visionRange = Math.max(grid.size * 6, 384);
    const pcPolys: MapPoint[][] = [];
    for (const t of board.tokens) {
      if (dynamicVision && t.kind === 'pc' && !t.hidden) {
        pcPolys.push(computeVisibilityPolygon({ x: t.x, y: t.y }, visionRange, effectiveOccluderWalls, width, height));
      }
    }
    const lightPolys = lights.filter(l => l.enabled !== false && (gm || !l.secret)).map((lt) => ({
      light: lt,
      poly: computeVisibilityPolygon({ x: lt.x, y: lt.y }, lt.range, effectiveOccluderWalls, width, height)
    }));
    return { pcPolys, lightPolys };
  }, [gm, dynamicVision, board.tokens, effectiveOccluderWalls, lights, grid.size, width, height]);

  function handleDoorInteract(door: MapDoor) {
    if (readOnly || mapBusy || isStreaming || !onToggleDoor) return;
    setActiveHotspotId(null);
    setDoorId(door.id);
    if (gm && (door.secret || door.locked)) { setActiveDoorNotice(null); return; }
    if (!gm && door.locked) {
      playDoorSfx('locked');
      setActiveDoorNotice(`「${door.label ?? '门扇'}」已上锁，需先寻找钥匙/撬锁或由房主解锁`);
      return;
    }
    setActiveDoorNotice(null);
    const nextOpen = !door.open;
    playDoorSfx(nextOpen ? 'open' : 'close');
    onToggleDoor(door.id, { open: nextOpen });
  }

  function down(e: PointerEvent<SVGSVGElement>) {
    if (e.button !== 0 && e.button !== 1) return;
    if (!pointers.current.size) suppressTap.current = false;
    const marker = !readOnly && (e.target as Element).closest('[data-door],[data-hotspot],[data-switch]');
    if (marker && e.pointerType !== 'touch') return;
    const el = e.currentTarget;
    el.focus({ preventScroll: true });
    const pos = screen(e);
    const tokenId = (e.target as Element).closest('[data-token]')?.getAttribute('data-token');
    pointers.current.set(e.pointerId, pos);
    if (pointers.current.size > 1) {
      suppressTap.current = true;
      // A second contact turns a pending marker tap into a canvas gesture.
      for (const id of pointers.current.keys()) el.setPointerCapture(id);
      const [a, b] = pointers.current.values();
      pinch.current = { center: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, span: distance(a, b), camera };
      setGesture(undefined);
      return;
    }
    if (marker) return;
    setDoorId(undefined);
    setActiveDoorNotice(null);
    el.setPointerCapture(e.pointerId);
    const start = toWorld(pos);
    const effectiveMode: Tool = readOnly
      ? 'move'
      : e.altKey
        ? 'ping'
        : e.button === 1
          ? 'move'
          : tool === 'select' && tokenId && !e.shiftKey && selectedSet.has(tokenId)
            ? 'move'
            : tool === 'move' && e.shiftKey && !tokenId
              ? 'select'
              : tool;

    const clickedToken =
      effectiveMode === 'move' && e.button === 0 && !readOnly
        ? board.tokens.find((t) => t.id === tokenId)
        : undefined;

    if (!readOnly && (effectiveMode === 'move' || effectiveMode === 'select') && e.button === 0) {
      if (clickedToken) {
        select(clickedToken.id);
        if (!selectedSet.has(clickedToken.id)) {
          onSelectIds?.([clickedToken.id]);
        }
      } else if (effectiveMode === 'move') {
        select(undefined);
        onSelectIds?.([]);
      }
    }

    const activeToken = clickedToken && movable(clickedToken) ? clickedToken : undefined;
    const activeGroup =
      activeToken && selectedSet.has(activeToken.id) && selectedSet.size > 1
        ? board.tokens.filter((t) => selectedSet.has(t.id) && movable(t))
        : undefined;

    setGesture({
      tool: effectiveMode,
      start,
      current: start,
      camera,
      screen: pos,
      moved: false,
      token: activeToken,
      groupTokens: activeGroup
    });
  }

  function update(g: Gesture, pos: MapPoint, free: boolean) {
    const raw = toWorld(pos, g.camera);
    const moved = g.moved || distance(pos, g.screen) > 3;
    let current = bounded(raw);
    if (g.token && moved) {
      const adjust = (v: number, offset: number) =>
        snap && grid.enabled && !free ? offset + (Math.floor((v - offset) / grid.size) + 0.5) * grid.size : v;
      current = bounded({
        x: adjust(g.token.x + raw.x - g.start.x, grid.offsetX),
        y: adjust(g.token.y + raw.y - g.start.y, grid.offsetY)
      });
    }
    return { ...g, moved, current };
  }

  function move(e: PointerEvent<SVGSVGElement>) {
    if (!pointers.current.has(e.pointerId)) return;
    const pos = screen(e);
    pointers.current.set(e.pointerId, pos);
    if (pinch.current && pointers.current.size >= 2) {
      const [a, b] = pointers.current.values();
      const p = pinch.current;
      setCamera(
        zoom(p.camera, distance(a, b) / Math.max(p.span, 1), p.center, {
          x: (a.x + b.x) / 2,
          y: (a.y + b.y) / 2
        })
      );
      return;
    }
    if (!gesture) return;
    const g = update(gesture, pos, e.shiftKey);
    setGesture(g);
    if (g.tool === 'move' && !g.token) {
      setCamera({ ...g.camera, x: g.camera.x + pos.x - g.screen.x, y: g.camera.y + pos.y - g.screen.y });
    }
  }

  function finish(e: PointerEvent<SVGSVGElement>) {
    pointers.current.delete(e.pointerId);
    pinch.current = null;
    setGesture(undefined);
    if (!gesture || e.type !== 'pointerup') return;
    const g = update(gesture, screen(e), e.shiftKey);
    const a = bounded(g.start);
    const b = g.current;

    if (readOnly) return;

    if (g.tool === 'ping' && distance(a, g.start) === 0) pingMap(b.x, b.y);
    if (g.tool === 'measure') setMeasure(g.moved ? [origin ?? a, b] : []);

    if (g.tool === 'select' && g.moved) {
      const minX = Math.min(a.x, b.x);
      const maxX = Math.max(a.x, b.x);
      const minY = Math.min(a.y, b.y);
      const maxY = Math.max(a.y, b.y);
      const picked = board.tokens
        .filter((t) => movable(t) && t.x >= minX && t.x <= maxX && t.y >= minY && t.y <= maxY)
        .map((t) => t.id);
      onSelectIds?.(picked);
      select(picked[0]);
      return;
    }

    if (editable && (g.tool === 'cover' || g.tool === 'reveal')) {
      if (polygon) setVertices((list) => [...list, b].slice(0, 128));
      else if (g.moved && a.x !== b.x && a.y !== b.y) addFog(g.tool, rectangle(a, b));
    }

    if (editable && g.tool === 'wall') {
      setVertices((list) => [...list, b].slice(0, 64));
      return;
    }

    if (editable && g.tool === 'light' && !g.moved) {
      onToggleLight?.(b);
      return;
    }

    if (g.token && g.moved && movable(g.token) && distance(g.token, b) > 0.01) {
      const dx = b.x - g.token.x;
      const dy = b.y - g.token.y;
      if (g.groupTokens && g.groupTokens.length > 1) {
        const moves = g.groupTokens.map((t) => ({
          id: t.id,
          x: clamp(t.x + dx, width),
          y: clamp(t.y + dy, height)
        }));
        void mapCommand('MOVE_MAP_TOKEN', { moves });
      } else {
        void mapCommand('MOVE_MAP_TOKEN', { id: g.token.id, ...b });
      }
    }
  }

  const line = gesture?.tool === 'measure' ? [origin ?? bounded(gesture.start), gesture.current] : measure;
  const region = line.length === 2 ? area(shape, line[0], line[1], board.tokens, grid.size) : null;
  const ruler = region ? shape + ' ' + rangeText(grid, line[0], line[1]) + ' · 覆盖 ' + region.count + ' 枚' : '';
  const s = camera.scale;
  const rect = { width, height };
  const fogShape = gesture && (gesture.tool === 'cover' || gesture.tool === 'reveal') ? gesture : null;
  const selectShape = gesture && gesture.tool === 'select' && gesture.moved ? gesture : null;
  const preview =
    tool === 'wall' || polygon
      ? vertices
      : fogShape
        ? rectangle(bounded(fogShape.start), fogShape.current)
        : [];
  const outline = { stroke: '#10151e', strokeWidth: 3 / s, paintOrder: 'stroke', fill: '#fff', fontSize: 12 / s };
  const url = (part: string) => `url(#${uid}${part})`;

  const boardImageUrl =
    image && image !== 'error'
      ? image
      : preset
        ? presetFallback
          ? preset.src
          : preset.webp
        : '';

  const maskActive = Boolean(fog.enabled || dynamicVision);

  return (
    <div className="relative min-h-0 flex-1 overflow-hidden bg-[#0e1219]">
      <svg
        ref={svg}
        aria-label="战术画布"
        tabIndex={0}
        className="absolute inset-0 size-full touch-none select-none outline-none"
        style={{
          cursor:
            readOnly || tool === 'move' ? (gesture ? 'grabbing' : 'grab') : tool === 'select' ? 'default' : 'crosshair'
        }}
        onClickCapture={e => {
          if (suppressTap.current && e.detail > 0) {
            e.preventDefault();
            e.stopPropagation();
          }
        }}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={finish}
        onPointerCancel={finish}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            setVertices([]);
            setMeasure([]);
            setGesture(undefined);
            setActiveHotspotId(null);
            setActiveDoorNotice(null);
          }
        }}
      >
        <defs>
          <pattern
            id={`${uid}grid`}
            patternUnits="userSpaceOnUse"
            x={grid.offsetX}
            y={grid.offsetY}
            width={grid.size}
            height={grid.size}
          >
            <path
              d={`M0 ${grid.size}V0H${grid.size}`}
              stroke={grid.color ?? '#bbdaef'}
              strokeWidth={1.6 / s}
              fill="none"
              opacity={0.34}
            />
          </pattern>

          <mask id={`${uid}fog`} maskUnits="userSpaceOnUse" x={0} y={0} {...rect}>
            <rect {...rect} fill={dynamicVision ? 'white' : 'black'} />
            {visionData?.pcPolys.map((poly, idx) => (
              <polygon key={`vis_pc_${idx}`} fill="black" points={points(poly)} />
            ))}
            {dynamicVision && visionData?.lightPolys.map(({ light, poly }) => (
              <polygon key={`vis_lt_${light.id}`} fill="black" points={points(poly)} />
            ))}
            {fog.enabled &&
              fog.shapes.map((f) => (
                <polygon key={f.id} fill={f.mode === 'cover' ? 'white' : 'black'} points={points(f.points)} />
              ))}
          </mask>

          {visionData?.lightPolys.map(({ light, poly }) => (
            <g key={`defs_${light.id}`}>
              <clipPath id={`${uid}lclip_${light.id}`}>
                <polygon points={points(poly)} />
              </clipPath>
              <radialGradient
                id={`${uid}lgrad_${light.id}`}
                gradientUnits="userSpaceOnUse"
                cx={light.x}
                cy={light.y}
                r={light.range}
              >
                <stop offset="0%" stopColor={light.color ?? '#fbbf24'} stopOpacity={Math.min(0.42, 0.24 * (light.intensity ?? 1))} />
                <stop offset="55%" stopColor={light.color ?? '#fbbf24'} stopOpacity={0.1} />
                <stop offset="100%" stopColor={light.color ?? '#fbbf24'} stopOpacity={0} />
              </radialGradient>
            </g>
          ))}
        </defs>

        <g transform={`translate(${camera.x} ${camera.y}) scale(${s})`}>
          <rect {...rect} fill="#17110b" stroke="#5c4632" strokeWidth={1.2 / s} />

          {boardImageUrl && (
            <image
              {...rect}
              href={boardImageUrl}
              preserveAspectRatio="none"
              onError={() => {
                if (image && image !== 'error') {
                  setImage('error');
                } else if (preset && !presetFallback) {
                  setPresetFallback(true);
                }
              }}
            />
          )}

          {/* Warm flickering candlelit / lantern raycast light pools under grid/tokens */}
          {visionData?.lightPolys.map(({ light }) => (
            <rect
              key={`glow_${light.id}`}
              {...rect}
              fill={`url(#${uid}lgrad_${light.id})`}
              clipPath={`url(#${uid}lclip_${light.id})`}
              style={{ mixBlendMode: 'screen' }}
              pointerEvents="none"
            >
              <animate
                attributeName="opacity"
                values="0.88;1;0.82;0.96;0.88"
                dur="4.4s"
                repeatCount="indefinite"
              />
            </rect>
          ))}

          {grid.enabled && grid.size * s >= 4 && <rect {...rect} fill={url('grid')} />}

          {/* Interactive doors (closed doors block dynamic raycast vision above; secret closed doors only show to GM) */}
          {doors
            .filter((d) => gm || !d.secret || d.open)
            .map((d) => {
              const mx = (d.x1 + d.x2) / 2;
              const my = (d.y1 + d.y2) / 2;
              const dx = d.x2 - d.x1;
              const dy = d.y2 - d.y1;
              const len = Math.max(1, Math.hypot(dx, dy));
              // Swung-open leaf angle (~75 deg around hinge d.x1, d.y1)
              const cosA = Math.cos(1.28);
              const sinA = Math.sin(1.28);
              const sx = d.x1 + dx * cosA - dy * sinA;
              const sy = d.y1 + dx * sinA + dy * cosA;
              const stroke = d.locked
                ? '#f43f5e'
                : d.secret && !d.open
                  ? '#c084fc'
                  : d.open
                    ? '#34d399'
                    : '#f59e0b';
              const interactive = !readOnly && Boolean(onToggleDoor);
              return (
                <g
                  key={d.id}
                  data-door={d.id}
                  data-door-open={d.open ? '1' : '0'}
                  style={{ cursor: interactive ? 'pointer' : undefined }}
                  onClick={interactive ? (e) => { e.stopPropagation(); handleDoorInteract(d); } : undefined}
                >
                  <title>
                    {[
                      d.label ?? '门扇',
                      d.open ? '已开启（视野穿透 · 点击关闭）' : d.locked ? '已上锁（阻挡视野）' : '已关闭（阻挡视野 · 点击推开）',
                      d.secret ? '暗门' : ''
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </title>
                  {d.open ? (
                    <>
                      <line
                        x1={d.x1}
                        y1={d.y1}
                        x2={d.x2}
                        y2={d.y2}
                        stroke={stroke}
                        strokeWidth={2 / s}
                        strokeDasharray={`${5 / s} ${4 / s}`}
                        opacity={0.45}
                      />
                      <line
                        x1={d.x1}
                        y1={d.y1}
                        x2={sx}
                        y2={sy}
                        stroke={stroke}
                        strokeWidth={4 / s}
                        strokeLinecap="round"
                      />
                    </>
                  ) : (
                    <>
                      <line
                        x1={d.x1}
                        y1={d.y1}
                        x2={d.x2}
                        y2={d.y2}
                        stroke="#0f172a"
                        strokeWidth={8 / s}
                        strokeLinecap="round"
                        opacity={0.7}
                      />
                      <line
                        x1={d.x1}
                        y1={d.y1}
                        x2={d.x2}
                        y2={d.y2}
                        stroke={stroke}
                        strokeWidth={4.5 / s}
                        strokeDasharray={d.secret ? `${6 / s} ${4 / s}` : undefined}
                        strokeLinecap="round"
                      />
                    </>
                  )}
                  <circle
                    cx={mx}
                    cy={my}
                    r={Math.min(11 / s, Math.max(7 / s, len * 0.16))}
                    fill="#0f172a"
                    stroke={stroke}
                    strokeWidth={1.8 / s}
                  />
                  <text
                    x={mx}
                    y={my}
                    textAnchor="middle"
                    dy=".35em"
                    fontSize={9 / s}
                    fill={stroke}
                    fontWeight="700"
                    pointerEvents="none"
                  >
                    {d.locked ? '锁' : d.secret && !d.open ? '密' : d.open ? '开' : '门'}
                  </text>
                  {interactive && (
                    <line
                      x1={d.x1}
                      y1={d.y1}
                      x2={d.x2}
                      y2={d.y2}
                      stroke="transparent"
                      strokeWidth={22 / s}
                      strokeLinecap="round"
                    />
                  )}
                </g>
              );
            })}

          {/* Interactive Tactical Scene Hotspots (rendered beneath miniatures so tokens always drag cleanly) */}
          {visibleHotspots.length > 0 && (
            <g>
              {visibleHotspots.map((hs) => {
                const selectedHs = activeHotspotId === hs.id;
                return (
                  <g
                    key={hs.id}
                    data-hotspot={hs.id}
                    transform={`translate(${hs.x} ${hs.y})`}
                    style={{ cursor: 'pointer' }}
                    onClick={(e) => {
                      e.stopPropagation();
                      playUiSoftTapSfx();
                      setActiveDoorNotice(null);
                      setActiveHotspotId((cur) => (cur === hs.id ? null : hs.id));
                    }}
                  >
                    <title>{hs.title}</title>
                    <circle r={13 / s} fill="transparent" />
                    <circle
                      r={14 / s}
                      fill="none"
                      stroke={selectedHs ? '#38bdf8' : '#fbbf24'}
                      strokeWidth={1.6 / s}
                      opacity={0.7}
                      pointerEvents="none"
                    >
                      <animate attributeName="r" from={11 / s} to={19 / s} dur="2.2s" repeatCount="indefinite" />
                      <animate attributeName="opacity" from="0.8" to="0.1" dur="2.2s" repeatCount="indefinite" />
                    </circle>
                    <circle
                      r={11.5 / s}
                      fill={selectedHs ? '#0c4a6e' : '#1e293b'}
                      fillOpacity={0.92}
                      stroke={selectedHs ? '#38bdf8' : '#fbbf24'}
                      strokeWidth={2 / s}
                    />
                    <text textAnchor="middle" dy=".36em" fontSize={12 / s} pointerEvents="none">
                      {hs.icon}
                    </text>
                  </g>
                );
              })}
            </g>
          )}

          {/* Live Token Drag Movement Trail & Distance Ruler */}
          {gesture?.token && gesture.moved && (
            <g pointerEvents="none">
              <line
                x1={gesture.token.x}
                y1={gesture.token.y}
                x2={gesture.current.x}
                y2={gesture.current.y}
                stroke="#fbbf24"
                strokeWidth={2.5 / s}
                strokeDasharray={`${6 / s} ${4 / s}`}
                opacity={0.9}
              />
              <circle cx={gesture.token.x} cy={gesture.token.y} r={4.5 / s} fill="#fbbf24" opacity={0.85} />
              <g transform={`translate(${(gesture.token.x + gesture.current.x) / 2} ${(gesture.token.y + gesture.current.y) / 2 - 12 / s})`}>
                <rect
                  x={-28 / s}
                  y={-9 / s}
                  width={56 / s}
                  height={18 / s}
                  rx={6 / s}
                  fill="#1a120b"
                  fillOpacity={0.92}
                  stroke="#fbbf24"
                  strokeWidth={1 / s}
                />
                <text
                  textAnchor="middle"
                  dy=".35em"
                  fontSize={10 / s}
                  fill="#fde68a"
                  fontWeight="700"
                >
                  {rangeText(grid, gesture.token, gesture.current)}
                </text>
              </g>
            </g>
          )}

          {layoutPieces(board, gesture, selectedSet, s).map(({ t, p, r, label, labelY }) => {
            const actor = t.actorId ? actors[t.actorId] : undefined;
            const hp = actor ? clamp(actor.hp / Math.max(1, actor.maxHp), 1) : 0;
            const status = hp <= 0.3 ? '#fb726b' : hp <= 0.6 || actor?.conditions.length ? '#f9bf57' : '#69ebbc';
            const isSel = selectedSet.has(t.id);
            return (
              <g
                key={t.id}
                data-token={t.id}
                transform={`translate(${p.x} ${p.y})`}
                opacity={t.hidden ? 0.62 : 1}
                style={{
                  cursor: !readOnly && movable(t) && (tool === 'move' || (tool === 'select' && isSel)) ? 'grab' : undefined
                }}
              >
                <title>
                  {[
                    t.label,
                    actor && `HP ${actor.hp}/${actor.maxHp}`,
                    actor?.conditions.join('、'),
                    t.locked && '已锁定',
                    t.hidden && '仅 KP 可见'
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </title>
                {isSel && (
                  <circle
                    r={r + 4.5 / s}
                    stroke="#ffd385"
                    strokeWidth={1.8 / s}
                    strokeDasharray={selectedSet.size > 1 ? `${4 / s} ${2.5 / s}` : undefined}
                    fill="none"
                  />
                )}
                <circle r={r} stroke={actor ? '#10151e' : '#ebeff7'} strokeWidth={2 / s} fill={t.color} />
                {actor && (
                  <circle
                    r={r}
                    fill="none"
                    stroke={status}
                    strokeWidth={2.5 / s}
                    pathLength={1}
                    strokeDasharray={`${hp} 1`}
                    transform="rotate(-90)"
                  />
                )}
                <text textAnchor="middle" dy=".35em" fontSize={r * 1.16} fill="white" fontWeight="600">
                  {Array.from(t.label)[0]}
                </text>
                {(actor?.isEnemy || t.kind === 'monster') && <MonsterSeal name={actor?.name ?? t.label} r={r}/>}
                {labelY !== 0 && (
                  <text textAnchor="middle" y={labelY} pointerEvents="none" {...outline}>
                    {label}
                  </text>
                )}
              </g>
            );
          })}

          {maskActive && (
            <rect
              {...rect}
              mask={url('fog')}
              pointerEvents="none"
              fill="#070a10"
              opacity={gm ? 0.54 : dynamicVision ? 0.94 : 1}
            />
          )}

          {/* GM-only Wall & Light authoring overlay */}
          {gm && !readOnly && (
            <g pointerEvents="none">
              {walls.map((w) => (
                <polyline
                  key={w.id}
                  points={points(w.points)}
                  fill="none"
                  stroke="#f59e0b"
                  strokeWidth={2.2 / s}
                  strokeDasharray={`${6 / s} ${3 / s}`}
                  opacity={0.78}
                />
              ))}

            </g>
          )}

          {!readOnly && zones.map(z => (
            <g key={z.id} data-zone={z.id} pointerEvents="none">
              {flash && focusZone?.id === z.id && <rect {...z.bounds} data-highlight={z.id} fill="#fde68a22" stroke="#fde68a" strokeWidth={3 / s} />}
              <text {...outline} x={z.bounds.x + z.bounds.width / 2} y={z.bounds.y + 16 / s} textAnchor="middle">
                {z.name.split(' · ')[0]}
              </text>
            </g>
          ))}
          {!readOnly && tool === 'move' && lights.filter(l => gm || !l.secret).map(l => {
            // Offset switch handles from the physical glow to leave props and tokens clickable.
            const side = l.x > width * 0.8 ? -1 : 1;
            return <g key={l.id} data-switch={l.id} data-enabled={l.enabled !== false}
              transform={`translate(${l.x + side * 29 / s} ${l.y - 22 / s}) scale(${1 / s})`}
              className="cursor-pointer" onClick={() => {
                if (mapBusy || isStreaming || (!gm && l.locked)) return;
                void mapCommand('TOGGLE_MAP_LIGHT', { id: l.id });
              }}>
              <title>{l.label ?? l.id} · {l.locked ? '锁定' : l.enabled === false ? '点亮' : '熄灭'}</title>
              <circle r="10" stroke={l.color ?? '#ffd78c'} fill="#151826" />
              <path d="M0 -7V0 M-4 -4A5.5 5.5 0 1 0 4 -4" stroke={l.enabled === false ? '#9196a4' : '#ffdf95'} strokeWidth="2" fill="none"/>
            </g>;
          })}

          {selectShape && (
            <polygon
              points={points(rectangle(bounded(selectShape.start), selectShape.current))}
              stroke="#ffd385"
              strokeWidth={1.6 / s}
              strokeDasharray={`${5 / s} ${3 / s}`}
              fill="#ffd38522"
              pointerEvents="none"
            />
          )}

          {preview.length > 0 && (
            <g stroke={tool === 'wall' ? '#f59e0b' : '#ffd385'} strokeWidth={1.8 / s} pointerEvents="none">
              {tool === 'wall' ? (
                <polyline points={points(preview)} fill="none" strokeDasharray={`${5 / s} ${3 / s}`} />
              ) : (
                <polygon points={points(preview)} strokeDasharray={`${4 / s}`} fill="#ffd38533" />
              )}
              {preview.map((p, i) => (
                <circle key={i} cx={p.x} cy={p.y} r={2.5 / s} fill="#fff" />
              ))}
            </g>
          )}

          {ruler && (
            <g>
              {region && <g data-area={shape} fill="#ffc75638" stroke="#ffd385" strokeWidth={1.6 / s} pointerEvents="none">
                {shape === '圆形半径' && <circle cx={line[0].x} cy={line[0].y} r={region.radius}/>}
                {shape === '锥形扇区' && <path d={region.path}/>}
              </g>}
              <polyline points={points(line)} fill="none" stroke="#ffd385" strokeWidth={2 / s} />
              <text {...outline} textAnchor="middle" x={(line[0].x + line[1].x) / 2} y={(line[0].y + line[1].y) / 2 - 8 / s}>
                {ruler}
              </text>
            </g>
          )}

          {pulse && (
            <g key={pulse.time} pointerEvents="none" transform={`translate(${pulse.x} ${pulse.y})`}>
              <circle r={4 / s} fill={pulse.color} />
              <circle r={4 / s} fill="none" stroke={pulse.color} strokeWidth={3 / s}>
                <animate attributeName="r" from={4 / s} to={38 / s} dur="0.8s" repeatCount={2} />
                <animate attributeName="opacity" from="1" to="0" dur="0.8s" repeatCount={2} />
              </circle>
              <text {...outline} y={-13 / s} textAnchor="middle">
                {pulse.playerName}
              </text>
            </g>
          )}
        </g>
      </svg>

      {assetId && !preset && (!image || image === 'error') && (
        <span className="absolute top-2 left-2 text-xs text-white bg-black/60 px-2 py-1 rounded">
          {image ? '底图读取失败' : '加载底图…'}
        </span>
      )}

      {focusZone && !activeHotspot && !activeDoorNotice && (
        <div
          role="note"
          className="pointer-events-none absolute top-2 right-2 max-w-[260px] rounded-xl border border-amber-400/45 bg-[#18110b]/92 text-amber-50 px-3 py-2 shadow-xl backdrop-blur-md space-y-1 text-[11px] z-10"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-amber-300 truncate">{focusZone.name}</span>
            {focusZone.lighting && (
              <span className="px-1.5 py-0.2 rounded-full bg-amber-500/15 border border-amber-400/35 text-[9px] text-amber-200 shrink-0">
                {focusZone.lighting === 'bright' ? '明亮' : focusZone.lighting === 'dim' ? '微光' : '昏暗'}
              </span>
            )}
          </div>
          {focusZone.terrain && (
            <div className="text-[10px] text-amber-200/90 font-medium">⛰️ {focusZone.terrain}</div>
          )}
          <div className="text-[10px] text-amber-100/80 leading-snug">
            {focusZone.tacticalNote ?? focusZone.hint}
          </div>
        </div>
      )}

      {vertices.length > 0 && (
        <div className="map-tools absolute top-2 left-2 rounded-md shadow-lg">
          <button type="button" onClick={() => setVertices(vertices.slice(0, -1))}>
            撤点
          </button>
          <button
            type="button"
            disabled={(tool === 'wall' ? vertices.length < 2 : vertices.length < 3) || !editable}
            onClick={() => {
              if (tool === 'wall') {
                onAddWall?.(vertices);
              } else if (tool === 'cover' || tool === 'reveal') {
                addFog(tool, vertices);
              }
              setVertices([]);
            }}
          >
            {tool === 'wall' ? `确认墙体 (${vertices.length})` : `闭合 ${vertices.length}`}
          </button>
        </div>
      )}

      <div className="map-tools absolute right-2 bottom-2 rounded-md shadow">
        <button type="button" title="缩小" onClick={() => zoomCenter(0.8)}>
          <Minus />
        </button>
        <button type="button" title="放大" onClick={() => zoomCenter(1.25)}>
          <Plus />
        </button>
        <button type="button" title="适应窗口" onClick={() => setCamera(fitted())}>
          <Scan />
        </button>
      </div>

      {gm && door && !activeHotspot && <div className="map-tools absolute left-2 bottom-2 max-w-[75%] rounded-md shadow-lg" data-door-menu={door.id}>
        <button onClick={() => onToggleDoor?.(door.id, { open: !door.open })}>{door.open ? '关闭' : '开启'}</button>
        <button onClick={() => onToggleDoor?.(door.id, { locked: !door.locked })}>{door.locked ? '解锁' : '上锁'}</button>
        <button onClick={() => onToggleDoor?.(door.id, door.secret ? { secret: false } : { secret: true, open: false })}>{door.secret ? '显露' : '隐藏'}</button>
        <button onClick={() => setDoorId(undefined)}>×</button>
      </div>}
      {activeDoorNotice && !activeHotspot && (
        <div
          role="status"
          className="absolute bottom-2 left-2 right-16 sm:right-auto sm:max-w-sm rounded-xl border border-rose-400/50 bg-slate-950/92 text-slate-100 px-3 py-2 shadow-xl backdrop-blur-md flex items-start justify-between gap-2 text-xs z-20"
        >
          <span className="leading-relaxed">🔒 {activeDoorNotice}
            <button onClick={() => onFillHotspotDraft?.('我检查' + (door?.label ?? '门扇') + '的门锁并尝试撬锁。')}>🔑 检查门锁</button></span>
          <button
            type="button"
            aria-label="关闭门锁提示"
            onClick={() => setActiveDoorNotice(null)}
            className="text-slate-400 hover:text-white cursor-pointer shrink-0 p-0.5"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {activeHotspot && (
        <div
          role="dialog"
          aria-label={`探索点：${activeHotspot.title}`}
          className="absolute bottom-2 left-2 right-2 sm:right-auto sm:w-80 rounded-xl border border-amber-400/45 bg-slate-950/92 text-slate-100 p-3 shadow-2xl backdrop-blur-md space-y-2 text-xs z-20"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="font-semibold text-amber-200 flex items-center gap-1.5">
                <span>{activeHotspot.icon}</span>
                <span className="truncate">{activeHotspot.title}</span>
              </div>
              {activeHotspot.checkHint && (
                <span className="inline-block mt-1 px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-400/35 text-[10px] text-amber-200">
                  推荐检定：{activeHotspot.checkHint}
                </span>
              )}
            </div>
            <button
              type="button"
              aria-label="关闭地图热点卡片"
              onClick={() => setActiveHotspotId(null)}
              className="text-slate-400 hover:text-white cursor-pointer shrink-0 p-0.5"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <p className="text-[11px] text-slate-200/90 leading-relaxed">{activeHotspot.desc}</p>
          {anchor && <p className="text-xs text-amber-200">距 {anchor.label} {rangeText(grid, anchor, activeHotspot)}</p>}
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            {onInvestigateHotspot && (
              <button
                type="button"
                onClick={() => {
                  onInvestigateHotspot(activeHotspot.suggestedAction);
                  setActiveHotspotId(null);
                }}
                className="px-2.5 py-1 rounded-lg bg-amber-400 text-slate-950 font-semibold hover:brightness-105 cursor-pointer"
              >
                ⚡ 立即调查
              </button>
            )}
            {onFillHotspotDraft && (
              <button
                type="button"
                onClick={() => {
                  onFillHotspotDraft(activeHotspot.suggestedAction);
                  setActiveHotspotId(null);
                }}
                className="px-2.5 py-1 rounded-lg border border-slate-600 bg-slate-900 hover:border-amber-400 text-slate-100 cursor-pointer"
              >
                ✍ 填入行动框
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                pingMap(activeHotspot.x, activeHotspot.y);
                setActiveHotspotId(null);
              }}
              className="px-2 py-1 rounded-lg border border-slate-700 bg-slate-900/80 hover:border-sky-400 text-slate-200 cursor-pointer"
            >
              📍 标记坐标
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
