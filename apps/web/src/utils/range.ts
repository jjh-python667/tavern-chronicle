import type { MapPoint, MapToken, TacticalMapState } from '@tavern/core';

export type Shape = '直线测距' | '圆形半径' | '锥形扇区';
export function rangeText(grid: TacticalMapState['grid'], from: MapPoint, to: MapPoint) {
  return (Math.hypot(to.x - from.x, to.y - from.y) / grid.size * grid.unitScale).toFixed(1) + ' ' + grid.unitLabel;
}
export function area(shape: Shape, a: MapPoint, b: MapPoint, tokens: MapToken[], width: number) {
  const radius = Math.hypot(b.x - a.x, b.y - a.y);
  const angle = Math.atan2(b.y - a.y, b.x - a.x);
  const edge = (sign: number) => {
    const t = angle + sign * Math.PI / 6;
    return [a.x + radius * Math.cos(t), a.y + radius * Math.sin(t)].join(' ');
  };
  const count = tokens.filter(t => {
    const dx = t.x - a.x, dy = t.y - a.y;
    const d = Math.hypot(dx, dy);
    const along = dx * Math.cos(angle) + dy * Math.sin(angle);
    if (shape === '直线测距') return along >= 0 && along <= radius && Math.abs(dy * Math.cos(angle) - dx * Math.sin(angle)) <= width / 2;
    return d <= radius && (shape === '圆形半径' || along >= d * Math.cos(Math.PI / 6));
  }).length;
  return { radius, count, path: ['M', a.x, a.y, 'L', edge(-1), 'A', radius, radius, 0, 0, 1, edge(1), 'Z'].join(' ') };
}
