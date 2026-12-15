import type { MapPoint, MapWall } from '@tavern/core';

interface Segment {
  ax: number;
  ay: number;
  bx: number;
  by: number;
}

function raySegmentIntersect(
  ox: number,
  oy: number,
  dx: number,
  dy: number,
  seg: Segment,
  maxDist: number
): number {
  const sx = seg.bx - seg.ax;
  const sy = seg.by - seg.ay;
  const denom = dx * sy - dy * sx;
  if (Math.abs(denom) < 1e-8) return maxDist;
  const qpx = seg.ax - ox;
  const qpy = seg.ay - oy;
  const t = (qpx * sy - qpy * sx) / denom;
  if (t < 0 || t > maxDist) return maxDist;
  const u = (qpx * dy - qpy * dx) / denom;
  if (u < -1e-6 || u > 1 + 1e-6) return maxDist;
  return t;
}

/**
 * Computes a clean 2D visibility polygon from an origin point clipped to `range`,
 * wall segments, and map boundaries.
 */
export function computeVisibilityPolygon(
  origin: MapPoint,
  range: number,
  walls: readonly MapWall[],
  width: number,
  height: number
): MapPoint[] {
  const ox = origin.x;
  const oy = origin.y;
  const pad = range * 1.25;
  const minX = Math.max(0, ox - pad);
  const maxX = Math.min(width, ox + pad);
  const minY = Math.max(0, oy - pad);
  const maxY = Math.min(height, oy + pad);

  const segments: Segment[] = [
    { ax: minX, ay: minY, bx: maxX, by: minY },
    { ax: maxX, ay: minY, bx: maxX, by: maxY },
    { ax: maxX, ay: maxY, bx: minX, by: maxY },
    { ax: minX, ay: maxY, bx: minX, by: minY }
  ];

  const angles: number[] = [];
  const circleSteps = 32;
  for (let i = 0; i < circleSteps; i++) {
    angles.push(-Math.PI + (Math.PI * 2 * i) / circleSteps);
  }

  for (const wall of walls) {
    for (let i = 0; i < wall.points.length; i++) {
      const pt = wall.points[i];
      if (Math.abs(pt.x - ox) <= pad && Math.abs(pt.y - oy) <= pad) {
        const a = Math.atan2(pt.y - oy, pt.x - ox);
        angles.push(a - 0.00025, a, a + 0.00025);
      }
      if (i > 0) {
        const prev = wall.points[i - 1];
        const segMinX = Math.min(prev.x, pt.x);
        const segMaxX = Math.max(prev.x, pt.x);
        const segMinY = Math.min(prev.y, pt.y);
        const segMaxY = Math.max(prev.y, pt.y);
        if (segMaxX >= minX && segMinX <= maxX && segMaxY >= minY && segMinY <= maxY) {
          segments.push({ ax: prev.x, ay: prev.y, bx: pt.x, by: pt.y });
        }
      }
    }
  }

  const hits: Array<{ angle: number; x: number; y: number }> = [];
  for (const angle of angles) {
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    let bestT = range;
    for (let i = 0; i < segments.length; i++) {
      const t = raySegmentIntersect(ox, oy, dx, dy, segments[i], bestT);
      if (t < bestT) bestT = t;
    }
    hits.push({
      angle,
      x: Math.max(0, Math.min(width, ox + dx * bestT)),
      y: Math.max(0, Math.min(height, oy + dy * bestT))
    });
  }

  hits.sort((a, b) => a.angle - b.angle);
  return hits.map(({ x, y }) => ({ x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 }));
}
