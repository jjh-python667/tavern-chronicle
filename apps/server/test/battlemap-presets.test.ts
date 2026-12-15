import { expect, it } from 'vitest';
import type { MapPoint } from '@tavern/core';
import { PRESET_DOORS } from '../src/engine/preset-doors.js';
import { BATTLEMAP_PRESETS } from '../../web/src/utils/battlemapPresets.js';

function distance(p: MapPoint, a: MapPoint, b: MapPoint) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
}

it.each(BATTLEMAP_PRESETS)('$id has continuous jambs and unobstructed interaction targets', map => {
  const presetDoors = PRESET_DOORS[map.id];
  expect(presetDoors.length).toBeGreaterThan(0);
  const parts = [...presetDoors, ...map.walls, ...map.hotspots, ...map.lights];
  expect(new Set(parts.map(p => p.id)).size).toBe(parts.length);
  const segments = map.walls.flatMap(w => w.points.slice(1).map((b, i) => [w.points[i], b]));
  const doors = presetDoors.map(d => [{ x: d.x1, y: d.y1 }, { x: d.x2, y: d.y2 }]);
  const wallDistance = (p: MapPoint) => Math.min(...segments.map(([a, b]) => distance(p, a, b)));
  for (const p of [...segments.flat(), ...doors.flat(), ...map.lights, ...map.hotspots, ...map.spawnPoints]) {
    expect(p.x >= 0 && p.x <= map.width && p.y >= 0 && p.y <= map.height).toBe(true);
  }
  for (const [a, b] of doors) {
    expect(a).not.toEqual(b);
    expect.soft(wallDistance(a)).toBe(0);
    expect.soft(wallDistance(b)).toBe(0);
    const center = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    expect(wallDistance(center)).toBeGreaterThan(0);
    for (const h of map.hotspots) expect.soft(Math.hypot(h.x - center.x, h.y - center.y), h.id).toBeGreaterThanOrEqual(map.grid.size);
  }
  for (const p of map.spawnPoints) {
    const radius = map.grid.size * 0.4;
    expect.soft(wallDistance(p)).toBeGreaterThan(radius);
    for (const [a, b] of doors) expect.soft(distance(p, a, b)).toBeGreaterThan(radius);
    for (const h of map.hotspots) expect.soft(Math.hypot(h.x - p.x, h.y - p.y), h.id).toBeGreaterThanOrEqual(map.grid.size);
  }
});
