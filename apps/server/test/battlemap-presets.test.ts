import { expect, it } from 'vitest';
import type { MapPoint } from '@tavern/core';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { BUILTIN_MODULE_PACKS, TUTORIAL_MODULE_PACK } from '@tavern/core';
import { roomPoints, visiblePoints } from '../../web/src/utils/sceneHotspots.js';
import { PRIVATE_LIGHTS, PRESET_DOORS } from '../src/engine/preset-doors.js';
import { BATTLEMAP_PRESETS } from '../../web/src/utils/battlemapPresets.js';

function distance(p: MapPoint, a: MapPoint, b: MapPoint) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
}

it.each(BATTLEMAP_PRESETS)('$id has continuous jambs and unobstructed interaction targets', map => {
  const presetDoors = PRESET_DOORS[map.id];
  expect(presetDoors.length).toBeGreaterThan(0);
  expect(map.hotspots.length).toBeGreaterThanOrEqual(4);
  expect(map.hotspots.length).toBeLessThanOrEqual(5);
  expect(map.zones.length).toBeGreaterThan(1);
  for (const { bounds: { x, y, width, height }, name, hint } of map.zones) {
    expect(x >= 0 && y >= 0 && width > 0 && height > 0 && x + width <= map.width && y + height <= map.height && !!name && !!hint).toBe(true);
  }
  const parts = [...map.zones, ...(PRIVATE_LIGHTS[map.id] ?? []), ...presetDoors, ...map.walls, ...map.hotspots, ...map.lights];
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
  for (const h of map.hotspots) {
    expect.soft(wallDistance(h), h.id).toBeGreaterThan(20);
    for (const other of map.hotspots) if (h !== other) {
      expect.soft(Math.hypot(h.x - other.x, h.y - other.y), h.id).toBeGreaterThanOrEqual(map.grid.size);
    }
  }
  for (const p of map.spawnPoints) {
    const radius = map.grid.size * 0.4;
    expect.soft(wallDistance(p)).toBeGreaterThan(radius);
    for (const [a, b] of doors) expect.soft(distance(p, a, b)).toBeGreaterThan(radius);
    for (const h of map.hotspots) expect.soft(Math.hypot(h.x - p.x, h.y - p.y), h.id).toBeGreaterThanOrEqual(map.grid.size);
  }
});

it('resolves every official location and filters private points before rendering', async () => {
  const rooms = [TUTORIAL_MODULE_PACK, ...BUILTIN_MODULE_PACKS].flatMap(p => p.locations ?? []);
  expect(rooms).toHaveLength(41);
  expect(BATTLEMAP_PRESETS).toHaveLength(12);
  for (const room of rooms) {
    const { id, points } = await roomPoints(room.name, 'manor');
    expect(id).toBe(room.id);
    expect((await roomPoints(id, 'train')).points).toEqual(points);
    expect(BATTLEMAP_PRESETS.flatMap(p => p.zones).filter(z => z.locationId === id)).toHaveLength(1);
    expect(points.length >= 2 && points.length <= 4).toBe(true);
    expect(visiblePoints([{ ...points[0], secret: true }, { ...points[1], unlockClueId: 'locked' }], false, [])).toEqual([]);
  }
});

it('keeps private preset identifiers and labels out of every built web chunk', () => {
  const path = fileURLToPath(new URL('../../web/dist/assets/', import.meta.url));
  const privateParts = [...Object.values(PRESET_DOORS).flat(), ...Object.values(PRIVATE_LIGHTS).flat()].filter(p => p.secret);
  expect(privateParts.length).toBeGreaterThan(6);
  // Clean checkouts build after unit tests. The browser gate repeats this scan unconditionally.
  if (existsSync(path)) for (const file of readdirSync(path).filter(f => f.endsWith('.js'))) {
    const js = readFileSync(path + file, 'utf8');
    for (const p of privateParts) for (const value of [p.id, p.label!]) expect(js.includes(value), file + ' ' + value).toBe(false);
  }
});
