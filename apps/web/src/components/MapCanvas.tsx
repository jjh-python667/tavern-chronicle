import { useEffect, useId, useRef, useState, type PointerEvent } from 'react';
import type { MapPoint, MapToken, TacticalMapState, WorldState } from '@tavern/core';
import { Minus, Plus, Scan } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { buildAuthHeaders, getApiBaseUrl } from '../api/client';

export type Tool = 'move' | 'measure' | 'ping' | 'cover' | 'reveal';
type Camera = { x: number; y: number; scale: number };
type Gesture = {
  tool: Tool; start: MapPoint; current: MapPoint; screen: MapPoint;
  camera: Camera; token?: MapToken; moved: boolean;
};

const clamp = (v: number, max: number) => Math.max(0, Math.min(v, max));
const distance = (a: MapPoint, b: MapPoint) => Math.hypot(a.x - b.x, a.y - b.y);
const points = (list: MapPoint[]) => list.map(p => p.x + ',' + p.y).join(' ');
function rectangle(a: MapPoint, b: MapPoint) {
  return [a, { x: b.x, y: a.y }, b, { x: a.x, y: b.y }];
}

// Choose the first free nameplate position in screen pixels. Selected tokens get priority.
function layoutPieces(board: TacticalMapState, gesture: Gesture | undefined, selected: string | undefined, s: number) {
  const pieces = board.tokens.map(t => {
    const p = gesture?.token?.id === t.id && gesture.moved ? gesture.current : t;
    const r = Math.max(8 / s, board.grid.size * t.size * .4);
    const label = (t.hidden ? '隐 · ' : '') + (t.locked ? '锁 · ' : '') +
      (t.label.length > 10 ? t.label.slice(0, 9) + '…' : t.label);
    return { t, p, r, label, labelY: 0 };
  });
  const boxes = pieces.map(({ p, r }) => ({ x: p.x * s, y: p.y * s, w: r * s, h: r * s }));
  pieces.sort((a, b) => Number(a.t.id === selected) - Number(b.t.id === selected));
  for (let i = pieces.length - 1; i >= 0; i--) {
    const piece = pieces[i];
    const x = piece.p.x * s, w = piece.label.length * 6 + 2;
    for (const sign of [1, -1]) {
      const offset = sign * (piece.r * s + 12);
      const y = piece.p.y * s + offset;
      if (boxes.some(b => Math.abs(x - b.x) < w + b.w && Math.abs(y - b.y) < 8 + b.h)) continue;
      boxes.push({ x, y, w, h: 8 });
      piece.labelY = (offset + 4) / s;
      break;
    }
    if (piece.t.id === selected && !piece.labelY) piece.labelY = piece.r + 16 / s;
  }
  return pieces;
}

export function MapCanvas({ campaignId, branchId, board, actors, gm, actorId, tool, selected, select, snap, polygon, addFog }: {
  campaignId: string; branchId: string; board: TacticalMapState; actors: WorldState['investigators'];
  gm: boolean; actorId?: string | null; tool: Tool; selected?: string;
  select: (id?: string) => void; snap: boolean; polygon: boolean;
  addFog: (mode: 'cover' | 'reveal', points: MapPoint[]) => void;
}) {
  const svg = useRef<SVGSVGElement>(null);
  const uid = useId();
  const { assetId, width, height, grid, fog } = board;
  const [image, setImage] = useState('');
  const [camera, setCamera] = useState<Camera>({ x: 0, y: 0, scale: 1 });
  const [gesture, setGesture] = useState<Gesture>();
  const [measure, setMeasure] = useState<MapPoint[]>([]);
  const [vertices, setVertices] = useState<MapPoint[]>([]);
  const pointers = useRef(new Map<number, MapPoint>());
  const pinch = useRef<{ center: MapPoint; span: number; camera: Camera } | null>(null);
  const { mapCommand, pingMap, mapPing, isStreaming, mapBusy } = useAppStore();
  const [pulse, setPulse] = useState<typeof mapPing>(null);
  const editable = gm && !mapBusy && !isStreaming;
  const movable = (t: MapToken) => !mapBusy && !isStreaming &&
    (gm || (t.kind === 'pc' && !t.locked && actorId && t.actorId === actorId));
  const toWorld = (p: MapPoint, cam = camera) => ({
    x: (p.x - cam.x) / cam.scale, y: (p.y - cam.y) / cam.scale
  });
  const bounded = (p: MapPoint) => ({ x: clamp(p.x, width), y: clamp(p.y, height) });
  const screen = (e: PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - box.left, y: e.clientY - box.top };
  };
  function fitted() {
    const box = svg.current!.getBoundingClientRect();
    const scale = Math.max(0.001, Math.min(box.width / width, box.height / height) * 0.94);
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
      setCamera(cam => {
        if (!prev || (cam.scale === prev.scale && cam.x === prev.x && cam.y === prev.y)) return next;
        // Keep the same focal point when opening the fog tools on a zoomed board.
        return { ...cam,
          x: cam.x + next.x - prev.x + width * (next.scale - prev.scale) / 2,
          y: cam.y + next.y - prev.y + height * (next.scale - prev.scale) / 2 };
      });
    };
    const observer = new ResizeObserver(fit);
    observer.observe(el);
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const box = el.getBoundingClientRect();
      const anchor = { x: e.clientX - box.left, y: e.clientY - box.top };
      setCamera(cam => zoom(cam, Math.exp(-e.deltaY * 0.0016), anchor));
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => { observer.disconnect(); el.removeEventListener('wheel', wheel); };
  }, [width, height]);

  useEffect(() => {
    if (!assetId) return;
    const abort = new AbortController();
    let url = '';
    void (async () => {
      const path = '/api/campaigns/' + campaignId + '/assets/' + assetId;
      const res = await fetch(await getApiBaseUrl() + path, { headers: buildAuthHeaders(false), signal: abort.signal });
      if (!res.ok) throw new Error();
      const blob = await res.blob();
      if (!abort.signal.aborted) {
        url = URL.createObjectURL(blob);
        setImage(url);
      }
    })().catch(() => { if (!abort.signal.aborted) setImage('error'); });
    return () => { abort.abort(); if (url) URL.revokeObjectURL(url); };
  }, [assetId, campaignId]);

  useEffect(() => {
    if (!mapPing || mapPing.branchId !== branchId || Date.now() - mapPing.time > 1600) return;
    setPulse(mapPing);
    const timer = window.setTimeout(() => setPulse(null), 1600);
    return () => clearTimeout(timer);
  }, [mapPing, branchId]);
  useEffect(() => { setMeasure([]); setGesture(undefined); setVertices([]); }, [tool, polygon]);

  function down(e: PointerEvent<SVGSVGElement>) {
    if (e.button !== 0 && e.button !== 1) return;
    const el = e.currentTarget;
    el.focus({ preventScroll: true });
    const pos = screen(e);
    const tokenId = (e.target as Element).closest('[data-token]')?.getAttribute('data-token');
    el.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, pos);
    if (pointers.current.size > 1) {
      const [a, b] = pointers.current.values();
      pinch.current = { center: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, span: distance(a, b), camera };
      setGesture(undefined);
      return;
    }
    const start = toWorld(pos);
    const mode = e.altKey ? 'ping' : e.button === 1 ? 'move' : tool;
    const token = mode === 'move' && e.button === 0 ? board.tokens.find(t => t.id === tokenId) : undefined;
    if (mode === 'move' && e.button === 0) select(token?.id);
    setGesture({ tool: mode, start, current: start, camera, screen: pos, moved: false,
      token: token && movable(token) ? token : undefined });
  }

  function update(g: Gesture, pos: MapPoint, free: boolean) {
    const raw = toWorld(pos, g.camera);
    const moved = g.moved || distance(pos, g.screen) > 3;
    let current = bounded(raw);
    if (g.token && moved) {
      const adjust = (v: number, offset: number) => snap && grid.enabled && !free
        ? offset + (Math.floor((v - offset) / grid.size) + 0.5) * grid.size : v;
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
      setCamera(zoom(p.camera, distance(a, b) / Math.max(p.span, 1), p.center,
        { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }));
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
    const a = bounded(g.start), b = g.current;
    if (g.tool === 'ping' && distance(a, g.start) === 0) pingMap(b.x, b.y);
    if (g.tool === 'measure') setMeasure(g.moved ? [a, b] : []);
    if (editable && (g.tool === 'cover' || g.tool === 'reveal')) {
      if (polygon) setVertices(list => [...list, b].slice(0, 128));
      else if (g.moved && a.x !== b.x && a.y !== b.y) addFog(g.tool, rectangle(a, b));
    }
    if (g.token && g.moved && movable(g.token) && distance(g.token, b) > 0.01) {
      void mapCommand('MOVE_MAP_TOKEN', { id: g.token.id, ...b });
    }
  }

  const line = gesture?.tool === 'measure' ? [bounded(gesture.start), gesture.current] : measure;
  const ruler = line.length === 2 ? (distance(line[0], line[1]) / grid.size * grid.unitScale).toFixed(1) + ' ' + grid.unitLabel : '';
  const s = camera.scale;
  const rect = { width, height };
  const shape = gesture && (gesture.tool === 'cover' || gesture.tool === 'reveal') ? gesture : null;
  const preview = polygon ? vertices : shape ? rectangle(bounded(shape.start), shape.current) : [];
  const outline = { stroke: '#10151e', strokeWidth: 3 / s, paintOrder: 'stroke', fill: '#fff', fontSize: 12 / s };
  const url = (part: string) => 'url(#' + uid + part + ')';

  return <div className="relative min-h-0 flex-1 overflow-hidden bg-[#0e1219]">
    <svg ref={svg} aria-label="战术画布" tabIndex={0}
      className="absolute inset-0 size-full touch-none select-none outline-none"
      style={{ cursor: tool === 'move' ? gesture ? 'grabbing' : 'grab' : 'crosshair' }}
      onPointerDown={down} onPointerMove={move} onPointerUp={finish} onPointerCancel={finish}
      onKeyDown={e => { if (e.key === 'Escape') { setVertices([]); setMeasure([]); setGesture(undefined); } }}>
      <defs>
        <pattern id={uid + 'grid'} patternUnits="userSpaceOnUse" x={grid.offsetX} y={grid.offsetY}
          width={grid.size} height={grid.size}>
          <path d={'M0 ' + grid.size + 'V0H' + grid.size} stroke={grid.color ?? '#bbdaef'}
            strokeWidth={2 / s} fill="none" opacity={0.35} />
        </pattern>
        <mask id={uid + 'fog'} maskUnits="userSpaceOnUse" x={0} y={0} {...rect}>
          <rect {...rect} fill="black" />
          {fog.shapes.map(f => <polygon key={f.id} fill={f.mode === 'cover' ? 'white' : 'black'} points={points(f.points)} />)}
        </mask>
      </defs>
      <g transform={'translate(' + camera.x + ' ' + camera.y + ') scale(' + s + ')'}>
        <rect {...rect} fill="#222f3b" stroke="#52697a" strokeWidth={1 / s} />
        {image && image !== 'error' && <image {...rect} href={image} preserveAspectRatio="none" onError={() => setImage('error')} />}
        {grid.enabled && grid.size * s >= 4 && <rect {...rect} fill={url('grid')} />}
        {layoutPieces(board, gesture, selected, s).map(({ t, p, r, label, labelY }) => {
          const actor = t.actorId ? actors[t.actorId] : undefined;
          const hp = actor ? clamp(actor.hp / Math.max(1, actor.maxHp), 1) : 0;
          const status = hp <= 0.3 ? '#fb726b' : hp <= 0.6 || actor?.conditions.length ? '#f9bf57' : '#69ebbc';
          return <g key={t.id} data-token={t.id} transform={'translate(' + p.x + ' ' + p.y + ')'}
            opacity={t.hidden ? 0.62 : 1} style={{ cursor: tool === 'move' && movable(t) ? 'grab' : undefined }}>
            <title>{[t.label, actor && 'HP ' + actor.hp + '/' + actor.maxHp, actor?.conditions.join('、'), t.locked && '已锁定', t.hidden && '仅 KP 可见'].filter(Boolean).join(' · ')}</title>
            {selected === t.id && <circle r={r + 4 / s} stroke="#ffd385" strokeWidth={1.5 / s} fill="none" />}
            <circle r={r} stroke={actor ? '#10151e' : '#ebeff7'} strokeWidth={2 / s} fill={t.color} />
            {actor && <circle r={r} fill="none" stroke={status} strokeWidth={2.5 / s} pathLength={1}
              strokeDasharray={hp + ' 1'} transform="rotate(-90)" />}
            <text textAnchor="middle" dy=".35em" fontSize={r * 1.16} fill="white" fontWeight="600">{Array.from(t.label)[0]}</text>
            {labelY !== 0 && <text textAnchor="middle" y={labelY} pointerEvents="none" {...outline}>{label}</text>}
          </g>;
        })}
        {fog.enabled && <rect {...rect} mask={url('fog')} pointerEvents="none" fill="#090c11" opacity={gm ? 0.56 : 1} />}
        {preview.length > 0 && <g stroke="#ffd385" strokeWidth={1.5 / s}>
          <polygon points={points(preview)} strokeDasharray={4 / s} fill="#ffd38533" />
          {preview.map((p,i) => <circle key={i} cx={p.x} cy={p.y} r={2 / s} />)}
        </g>}
        {ruler && <g>
          <polyline points={points(line)} fill="none" stroke="#ffd385" strokeWidth={2 / s} />
          <text {...outline} textAnchor="middle" x={(line[0].x + line[1].x) / 2}
            y={(line[0].y + line[1].y) / 2 - 8 / s}>{ruler}</text>
        </g>}
        {pulse && <g key={pulse.time} pointerEvents="none" transform={'translate(' + pulse.x + ' ' + pulse.y + ')'}>
          <circle r={4 / s} fill={pulse.color} />
          <circle r={4 / s} fill="none" stroke={pulse.color} strokeWidth={3 / s}>
            <animate attributeName="r" from={4 / s} to={38 / s} dur="0.8s" repeatCount={2} />
            <animate attributeName="opacity" from="1" to="0" dur="0.8s" repeatCount={2} />
          </circle>
          <text {...outline} y={-13 / s} textAnchor="middle">{pulse.playerName}</text>
        </g>}
      </g>
    </svg>
    {assetId && (!image || image === 'error') && <span className="absolute top-2 left-2 text-white">
      {image ? '底图读取失败' : '加载底图…'}</span>}
    {vertices.length > 0 && <div className="map-tools absolute top-2 left-2 rounded-md">
      <button onClick={() => setVertices(vertices.slice(0, -1))}>撤点</button>
      <button disabled={vertices.length < 3 || !editable} onClick={() => {
        if (tool === 'cover' || tool === 'reveal') addFog(tool, vertices);
        setVertices([]);
      }}>闭合 {vertices.length}</button>
    </div>}
    <div className="map-tools absolute right-2 bottom-2 rounded-md shadow">
      <button title="缩小" onClick={() => zoomCenter(0.8)}><Minus /></button>
      <button title="放大" onClick={() => zoomCenter(1.25)}><Plus /></button>
      <button title="适应窗口" onClick={() => setCamera(fitted())}><Scan /></button>
    </div>
  </div>;
}
