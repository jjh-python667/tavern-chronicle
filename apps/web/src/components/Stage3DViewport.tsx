import { useEffect, useRef, type MutableRefObject } from 'react';

export type Stage3DMode = 'opening' | 'hall' | 'dice';
export type Stage3DStyle = 'astrolabe' | 'eldritch' | 'ember';
export type Stage3DDiceOutcome =
  | 'rolling'
  | 'critical'
  | 'success'
  | 'failure'
  | 'fumble'
  | 'san_shock'
  | 'neutral';

export interface Stage3DViewportProps {
  mode: Stage3DMode;
  styleId?: Stage3DStyle;
  actIndex?: 0 | 1 | 2 | 3;
  exiting?: boolean;
  reducedMotion?: boolean;
  interactive?: boolean;
  pointerRef?: MutableRefObject<{ x: number; y: number }>;
  dieKind?: 'd20' | 'd10';
  diceOutcome?: Stage3DDiceOutcome;
  diceLanded?: boolean;
  diceSeed?: string | number;
  className?: string;
}

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

interface PolyMesh {
  vertices: Vec3[];
  faces: number[][];
}

interface Theme3DPalette {
  primaryRgb: [number, number, number];
  secondaryRgb: [number, number, number];
  deepRgb: [number, number, number];
  rimRgb: [number, number, number];
  emberColors: string[];
  rayColor: string;
  gridColor: string;
}

const STYLE_PALETTES: Record<Stage3DStyle, Theme3DPalette> = {
  astrolabe: {
    primaryRgb: [239, 184, 87],
    secondaryRgb: [255, 240, 199],
    deepRgb: [56, 30, 14],
    rimRgb: [255, 214, 130],
    emberColors: ['#fff4d2', '#f3b954', '#ffd88a', '#d98332'],
    rayColor: 'rgba(246, 196, 102, 0.16)',
    gridColor: 'rgba(239, 184, 87, 0.24)'
  },
  eldritch: {
    primaryRgb: [110, 231, 183],
    secondaryRgb: [253, 230, 138],
    deepRgb: [16, 42, 36],
    rimRgb: [167, 243, 208],
    emberColors: ['#fde68a', '#6ee7b7', '#a7f3d0', '#d4a857'],
    rayColor: 'rgba(110, 231, 183, 0.14)',
    gridColor: 'rgba(110, 231, 183, 0.22)'
  },
  ember: {
    primaryRgb: [251, 146, 60],
    secondaryRgb: [254, 240, 138],
    deepRgb: [68, 18, 10],
    rimRgb: [253, 186, 116],
    emberColors: ['#fef08a', '#fb923c', '#f87171', '#fdba74'],
    rayColor: 'rgba(251, 146, 60, 0.17)',
    gridColor: 'rgba(251, 146, 60, 0.24)'
  }
};

const DICE_OUTCOME_PALETTES: Record<
  Stage3DDiceOutcome,
  {
    fillDark: [number, number, number];
    fillLight: [number, number, number];
    edge: string;
    glow: string;
    spark: string[];
  }
> = {
  rolling: {
    fillDark: [36, 23, 12],
    fillLight: [194, 128, 46],
    edge: '#f4c66a',
    glow: 'rgba(239, 184, 87, 0.45)',
    spark: ['#fff2cc', '#f3b954', '#d98332']
  },
  critical: {
    fillDark: [68, 30, 5],
    fillLight: [251, 191, 36],
    edge: '#fef08a',
    glow: 'rgba(251, 191, 36, 0.72)',
    spark: ['#fffbeb', '#fde047', '#fbbf24', '#f97316']
  },
  success: {
    fillDark: [8, 44, 24],
    fillLight: [52, 211, 153],
    edge: '#86efac',
    glow: 'rgba(74, 222, 128, 0.56)',
    spark: ['#dcfce7', '#4ade80', '#34d399', '#fde68a']
  },
  failure: {
    fillDark: [22, 29, 44],
    fillLight: [100, 116, 139],
    edge: '#cbd5e1',
    glow: 'rgba(148, 163, 184, 0.32)',
    spark: ['#cbd5e1', '#94a3b8']
  },
  fumble: {
    fillDark: [62, 10, 14],
    fillLight: [220, 38, 38],
    edge: '#fca5a5',
    glow: 'rgba(239, 68, 68, 0.68)',
    spark: ['#fecaca', '#f87171', '#ef4444', '#7f1d1d']
  },
  san_shock: {
    fillDark: [38, 12, 74],
    fillLight: [168, 85, 247],
    edge: '#e9d5ff',
    glow: 'rgba(168, 85, 247, 0.68)',
    spark: ['#f3e8ff', '#c084fc', '#f43f5e', '#9333ea']
  },
  neutral: {
    fillDark: [38, 28, 18],
    fillLight: [180, 138, 76],
    edge: '#e2ab53',
    glow: 'rgba(226, 171, 83, 0.42)',
    spark: ['#fde68a', '#e2ab53']
  }
};

function normalizeVec3(v: Vec3): Vec3 {
  const len = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / len, y: v.y / len, z: v.z / len };
}

function subVec3(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

function crossVec3(a: Vec3, b: Vec3): Vec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x
  };
}

function dotVec3(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

function orientMeshOutward(vertices: Vec3[], rawFaces: number[][]): PolyMesh {
  const faces = rawFaces.map((face) => {
    const v0 = vertices[face[0]];
    const v1 = vertices[face[1]];
    const v2 = vertices[face[2]];
    const n = crossVec3(subVec3(v1, v0), subVec3(v2, v0));
    let cx = 0;
    let cy = 0;
    let cz = 0;
    for (const idx of face) {
      cx += vertices[idx].x;
      cy += vertices[idx].y;
      cz += vertices[idx].z;
    }
    const center = { x: cx / face.length, y: cy / face.length, z: cz / face.length };
    if (dotVec3(n, center) < 0) {
      return [...face].reverse();
    }
    return face;
  });
  return { vertices, faces };
}

function createIcosahedronMesh(): PolyMesh {
  const phi = (1 + Math.sqrt(5)) / 2;
  const raw: Vec3[] = [
    { x: -1, y: phi, z: 0 },
    { x: 1, y: phi, z: 0 },
    { x: -1, y: -phi, z: 0 },
    { x: 1, y: -phi, z: 0 },
    { x: 0, y: -1, z: phi },
    { x: 0, y: 1, z: phi },
    { x: 0, y: -1, z: -phi },
    { x: 0, y: 1, z: -phi },
    { x: phi, y: 0, z: -1 },
    { x: phi, y: 0, z: 1 },
    { x: -phi, y: 0, z: -1 },
    { x: -phi, y: 0, z: 1 }
  ].map(normalizeVec3);

  const faces: number[][] = [
    [0, 11, 5],
    [0, 5, 1],
    [0, 1, 7],
    [0, 7, 10],
    [0, 10, 11],
    [1, 5, 9],
    [5, 11, 4],
    [11, 10, 2],
    [10, 7, 6],
    [7, 1, 8],
    [3, 9, 4],
    [3, 4, 2],
    [3, 2, 6],
    [3, 6, 8],
    [3, 8, 9],
    [4, 9, 5],
    [2, 4, 11],
    [6, 2, 10],
    [8, 6, 7],
    [9, 8, 1]
  ];
  return orientMeshOutward(raw, faces);
}

function createD10Mesh(): PolyMesh {
  const vertices: Vec3[] = [
    { x: 0, y: 1.05, z: 0 }, // 0 top apex
    { x: 0, y: -1.05, z: 0 } // 1 bottom apex
  ];
  const r = 0.94;
  const h = 0.14;
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5;
    vertices.push({ x: Math.cos(a) * r, y: h, z: Math.sin(a) * r });
  }
  for (let i = 0; i < 5; i++) {
    const a = ((i + 0.5) * Math.PI * 2) / 5;
    vertices.push({ x: Math.cos(a) * r, y: -h, z: Math.sin(a) * r });
  }
  const faces: number[][] = [];
  for (let i = 0; i < 5; i++) {
    const u0 = 2 + i;
    const u1 = 2 + ((i + 1) % 5);
    const l0 = 7 + i;
    const l1 = 7 + ((i + 1) % 5);
    faces.push([0, u0, l0, u1]);
    faces.push([1, l0, u1, l1]);
  }
  return orientMeshOutward(vertices, faces);
}

function createOctahedronMesh(): PolyMesh {
  const vertices: Vec3[] = [
    { x: 0, y: 1, z: 0 },
    { x: 0, y: -1, z: 0 },
    { x: 1, y: 0, z: 0 },
    { x: -1, y: 0, z: 0 },
    { x: 0, y: 0, z: 1 },
    { x: 0, y: 0, z: -1 }
  ];
  const faces: number[][] = [
    [0, 4, 2],
    [0, 2, 5],
    [0, 5, 3],
    [0, 3, 4],
    [1, 2, 4],
    [1, 5, 2],
    [1, 3, 5],
    [1, 4, 3]
  ];
  return orientMeshOutward(vertices, faces);
}

const ICOSAHEDRON = createIcosahedronMesh();
const D10_MESH = createD10Mesh();
const OCTAHEDRON = createOctahedronMesh();

function rotateXYZ(v: Vec3, rx: number, ry: number, rz: number): Vec3 {
  const cx = Math.cos(rx);
  const sx = Math.sin(rx);
  const y1 = v.y * cx - v.z * sx;
  const z1 = v.y * sx + v.z * cx;

  const cy = Math.cos(ry);
  const sy = Math.sin(ry);
  const x2 = v.x * cy + z1 * sy;
  const z2 = -v.x * sy + z1 * cy;

  const cz = Math.cos(rz);
  const sz = Math.sin(rz);
  return {
    x: x2 * cz - y1 * sz,
    y: x2 * sz + y1 * cz,
    z: z2
  };
}

function projectPoint(
  v: Vec3,
  cx: number,
  cy: number,
  fov: number,
  camZ: number
): { x: number; y: number; scale: number; z: number } {
  const dz = Math.max(0.45, camZ - v.z);
  const scale = fov / dz;
  return {
    x: cx + v.x * scale,
    y: cy - v.y * scale,
    scale,
    z: v.z
  };
}

function mixRgb(
  a: [number, number, number],
  b: [number, number, number],
  t: number
): [number, number, number] {
  const k = Math.max(0, Math.min(1, t));
  return [
    Math.round(a[0] + (b[0] - a[0]) * k),
    Math.round(a[1] + (b[1] - a[1]) * k),
    Math.round(a[2] + (b[2] - a[2]) * k)
  ];
}

function rgbaStr(rgb: [number, number, number], alpha: number): string {
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${Math.max(0, Math.min(1, alpha)).toFixed(3)})`;
}

function hashSeed(seed: string | number | undefined): number {
  const str = String(seed ?? 'chronicle');
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

interface TunnelMote {
  x: number;
  y: number;
  z: number;
  speed: number;
  size: number;
  phase: number;
  colorIdx: number;
}

interface HallMote {
  x: number;
  y: number;
  z: number; // 0.35 (far) .. 1.35 (near)
  vx: number;
  vy: number;
  size: number;
  phase: number;
  colorIdx: number;
}

interface DiceSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
}

interface ArmillarySpec {
  radius: number;
  tiltX: number;
  tiltY: number;
  tiltZ: number;
  spinX: number;
  spinY: number;
  spinZ: number;
  lineWidth: number;
  segments: number;
  ticks: number;
  nodes: number;
  useSecondary?: boolean;
}

const OPENING_RINGS: ArmillarySpec[] = [
  {
    radius: 1.72,
    tiltX: 0.42,
    tiltY: 0.15,
    tiltZ: 0.25,
    spinX: 0.16,
    spinY: 0.34,
    spinZ: 0.08,
    lineWidth: 1.55,
    segments: 72,
    ticks: 24,
    nodes: 4
  },
  {
    radius: 1.44,
    tiltX: -0.68,
    tiltY: 0.52,
    tiltZ: -0.35,
    spinX: -0.22,
    spinY: 0.28,
    spinZ: -0.14,
    lineWidth: 1.25,
    segments: 64,
    ticks: 16,
    nodes: 3,
    useSecondary: true
  },
  {
    radius: 1.16,
    tiltX: 1.08,
    tiltY: -0.44,
    tiltZ: 0.62,
    spinX: 0.3,
    spinY: -0.38,
    spinZ: 0.18,
    lineWidth: 1.05,
    segments: 56,
    ticks: 12,
    nodes: 2
  }
];

function drawArmillaryHalf(
  ctx: CanvasRenderingContext2D,
  ring: ArmillarySpec,
  t: number,
  orbitX: number,
  orbitY: number,
  cx: number,
  cy: number,
  fov: number,
  camZ: number,
  scaleFactor: number,
  palette: Theme3DPalette,
  drawBackHalf: boolean,
  alphaScale: number
) {
  const rx = ring.tiltX + t * ring.spinX + orbitY * 0.48;
  const ry = ring.tiltY + t * ring.spinY + orbitX * 0.62;
  const rz = ring.tiltZ + t * ring.spinZ;
  const R = ring.radius * scaleFactor;
  const baseRgb = ring.useSecondary ? palette.secondaryRgb : palette.primaryRgb;

  const pts: Array<{ x: number; y: number; z: number; scale: number }> = [];
  for (let i = 0; i <= ring.segments; i++) {
    const a = (i / ring.segments) * Math.PI * 2;
    const local: Vec3 = { x: Math.cos(a) * R, y: Math.sin(a) * R, z: 0 };
    const world = rotateXYZ(local, rx, ry, rz);
    pts.push(projectPoint(world, cx, cy, fov, camZ));
  }

  ctx.save();
  ctx.lineCap = 'round';

  for (let i = 0; i < ring.segments; i++) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    const zAvg = (p0.z + p1.z) * 0.5;
    const isBack = zAvg < 0;
    if (isBack !== drawBackHalf) continue;

    // Depth cue & specular sheen along front upper-left arc
    const depthFactor = Math.max(0.22, Math.min(1, (zAvg + R) / (2 * R)));
    const specBoost = !isBack && p0.y < cy ? 0.25 : 0;
    const strokeRgb = mixRgb(baseRgb, palette.secondaryRgb, Math.min(1, depthFactor * 0.45 + specBoost));
    const alpha = (isBack ? 0.16 + depthFactor * 0.22 : 0.42 + depthFactor * 0.48) * alphaScale;

    ctx.strokeStyle = rgbaStr(strokeRgb, alpha);
    ctx.lineWidth = ring.lineWidth * (isBack ? 0.78 : 1.05 + depthFactor * 0.45);
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.stroke();
  }

  // Engraved radial degree ticks on the brass gimbal
  if (ring.ticks > 0) {
    for (let i = 0; i < ring.ticks; i++) {
      const a = (i / ring.ticks) * Math.PI * 2;
      const isMajor = i % 4 === 0;
      const innerR = R * (isMajor ? 0.92 : 0.955);
      const outerR = R * (isMajor ? 1.045 : 1.015);
      const w0 = rotateXYZ({ x: Math.cos(a) * innerR, y: Math.sin(a) * innerR, z: 0 }, rx, ry, rz);
      const w1 = rotateXYZ({ x: Math.cos(a) * outerR, y: Math.sin(a) * outerR, z: 0 }, rx, ry, rz);
      const isBack = (w0.z + w1.z) * 0.5 < 0;
      if (isBack !== drawBackHalf) continue;
      const p0 = projectPoint(w0, cx, cy, fov, camZ);
      const p1 = projectPoint(w1, cx, cy, fov, camZ);
      ctx.strokeStyle = rgbaStr(
        isMajor ? palette.secondaryRgb : baseRgb,
        (isBack ? 0.18 : isMajor ? 0.8 : 0.45) * alphaScale
      );
      ctx.lineWidth = isMajor ? 1.35 : 0.75;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
    }
  }

  // Orbiting astrolabe jewel beads
  for (let i = 0; i < ring.nodes; i++) {
    const a = (i / ring.nodes) * Math.PI * 2 + t * 0.35;
    const world = rotateXYZ({ x: Math.cos(a) * R, y: Math.sin(a) * R, z: 0 }, rx, ry, rz);
    const isBack = world.z < 0;
    if (isBack !== drawBackHalf) continue;
    const p = projectPoint(world, cx, cy, fov, camZ);
    const rDot = Math.max(1.8, (isBack ? 2.1 : 3.2) * (p.scale / (fov / camZ)));
    const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, rDot * 3.1);
    grad.addColorStop(0, rgbaStr(palette.secondaryRgb, (isBack ? 0.42 : 0.95) * alphaScale));
    grad.addColorStop(0.35, rgbaStr(palette.primaryRgb, (isBack ? 0.2 : 0.55) * alphaScale));
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(p.x, p.y, rDot * 3.1, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawLitPolyhedron(
  ctx: CanvasRenderingContext2D,
  mesh: PolyMesh,
  rx: number,
  ry: number,
  rz: number,
  offset: Vec3,
  radius: number,
  cx: number,
  cy: number,
  fov: number,
  camZ: number,
  opts: {
    fillDark: [number, number, number];
    fillLight: [number, number, number];
    rimRgb: [number, number, number];
    edgeColor: string;
    fillAlpha: number;
    edgeWidth: number;
    lightDir: Vec3;
    drawBackWireframe?: boolean;
    pulseSpecular?: number;
    frontFacetNumeral?: string;
  }
) {
  const transformed = mesh.vertices.map((v) => {
    const rot = rotateXYZ(v, rx, ry, rz);
    return {
      x: rot.x * radius + offset.x,
      y: rot.y * radius + offset.y,
      z: rot.z * radius + offset.z
    };
  });

  const projected = transformed.map((v) => projectPoint(v, cx, cy, fov, camZ));

  interface RenderFace {
    indices: number[];
    depth: number;
    front: boolean;
    ndotv: number;
    diffuse: number;
    specular: number;
    fresnel: number;
  }

  const renderFaces: RenderFace[] = [];
  const viewDir: Vec3 = { x: 0, y: 0, z: 1 };
  const halfVec = normalizeVec3({
    x: opts.lightDir.x + viewDir.x,
    y: opts.lightDir.y + viewDir.y,
    z: opts.lightDir.z + viewDir.z
  });

  for (const indices of mesh.faces) {
    const v0 = transformed[indices[0]];
    const v1 = transformed[indices[1]];
    const v2 = transformed[indices[2]];
    const n = normalizeVec3(crossVec3(subVec3(v1, v0), subVec3(v2, v0)));
    let zSum = 0;
    for (const idx of indices) zSum += transformed[idx].z;
    const depth = zSum / indices.length;
    const ndotv = dotVec3(n, viewDir);
    const front = ndotv > -0.04;
    const diffuse = Math.max(0, dotVec3(n, opts.lightDir));
    const specRaw = Math.max(0, dotVec3(n, halfVec));
    const specular = Math.pow(specRaw, 10) * (1 + (opts.pulseSpecular ?? 0));
    const fresnel = Math.pow(1 - Math.max(0, ndotv), 2.4);
    renderFaces.push({ indices, depth, front, ndotv, diffuse, specular, fresnel });
  }

  // Painter's algorithm: farthest first (lowest z first since camera looks from +camZ toward -z)
  renderFaces.sort((a, b) => a.depth - b.depth);

  ctx.save();
  ctx.lineJoin = 'round';

  for (const face of renderFaces) {
    if (!face.front && !opts.drawBackWireframe) continue;

    ctx.beginPath();
    for (let i = 0; i < face.indices.length; i++) {
      const p = projected[face.indices[i]];
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.closePath();

    if (!face.front) {
      ctx.strokeStyle = rgbaStr(opts.rimRgb, 0.14);
      ctx.lineWidth = Math.max(0.55, opts.edgeWidth * 0.45);
      ctx.stroke();
      continue;
    }

    const baseMix = mixRgb(opts.fillDark, opts.fillLight, 0.18 + face.diffuse * 0.72);
    const litRgb = mixRgb(baseMix, opts.rimRgb, Math.min(0.85, face.specular * 0.72 + face.fresnel * 0.34));
    ctx.fillStyle = rgbaStr(litRgb, opts.fillAlpha);
    ctx.fill();

    // Subtle specular bevel edge
    ctx.strokeStyle = opts.edgeColor;
    ctx.globalAlpha = Math.min(1, 0.46 + face.diffuse * 0.36 + face.specular * 0.35);
    ctx.lineWidth = opts.edgeWidth;
    ctx.stroke();

    // Optional etched numeral on the most front-facing facet (opening hero D20)
    if (opts.frontFacetNumeral && face.ndotv > 0.78) {
      let fx = 0;
      let fy = 0;
      for (const idx of face.indices) {
        fx += projected[idx].x;
        fy += projected[idx].y;
      }
      fx /= face.indices.length;
      fy /= face.indices.length;
      ctx.globalAlpha = Math.min(0.82, (face.ndotv - 0.74) * 3.1);
      ctx.fillStyle = rgbaStr(opts.rimRgb, 0.95);
      ctx.font = `700 ${Math.max(10, Math.round(radius * 22))}px ui-monospace, Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(opts.frontFacetNumeral, fx, fy);
    }
    ctx.globalAlpha = 1;
  }

  ctx.restore();
}

function drawPerspectiveFloorCompass(
  ctx: CanvasRenderingContext2D,
  t: number,
  orbitX: number,
  orbitY: number,
  cx: number,
  cy: number,
  fov: number,
  camZ: number,
  palette: Theme3DPalette,
  alphaScale: number
) {
  const floorY = -1.65;
  const rings = [1.5, 2.35, 3.25];
  const rx = 0.12 + orbitY * 0.18;
  const ry = orbitX * 0.25 + t * 0.04;

  ctx.save();
  for (let rIdx = 0; rIdx < rings.length; rIdx++) {
    const r = rings[rIdx];
    const segs = 48;
    ctx.beginPath();
    let started = false;
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const world = rotateXYZ({ x: Math.cos(a) * r, y: floorY, z: Math.sin(a) * r }, rx, ry, 0);
      if (world.z > camZ - 0.8) {
        started = false;
        continue;
      }
      const p = projectPoint(world, cx, cy, fov, camZ);
      if (!started) {
        ctx.moveTo(p.x, p.y);
        started = true;
      } else {
        ctx.lineTo(p.x, p.y);
      }
    }
    ctx.strokeStyle = rgbaStr(palette.primaryRgb, (0.16 - rIdx * 0.038) * alphaScale);
    ctx.lineWidth = rIdx === 0 ? 1.1 : 0.8;
    ctx.stroke();
  }

  // 8 radial azimuth lines on the tabletop compass floor
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const w0 = rotateXYZ({ x: Math.cos(a) * 1.15, y: floorY, z: Math.sin(a) * 1.15 }, rx, ry, 0);
    const w1 = rotateXYZ({ x: Math.cos(a) * 3.3, y: floorY, z: Math.sin(a) * 3.3 }, rx, ry, 0);
    if (w0.z > camZ - 0.8 || w1.z > camZ - 0.8) continue;
    const p0 = projectPoint(w0, cx, cy, fov, camZ);
    const p1 = projectPoint(w1, cx, cy, fov, camZ);
    ctx.strokeStyle = rgbaStr(palette.primaryRgb, (i % 2 === 0 ? 0.14 : 0.08) * alphaScale);
    ctx.lineWidth = i % 2 === 0 ? 1 : 0.7;
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.stroke();
  }
  ctx.restore();
}

export function Stage3DViewport({
  mode,
  styleId = 'astrolabe',
  actIndex = 0,
  exiting = false,
  reducedMotion = false,
  interactive = true,
  pointerRef,
  dieKind = 'd20',
  diceOutcome = 'rolling',
  diceLanded = false,
  diceSeed,
  className = ''
}: Stage3DViewportProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const renderStaticRef = useRef<(() => void) | null>(null);
  const stateRef = useRef({
    actIndex,
    exiting,
    diceOutcome,
    diceLanded,
    styleId,
    dieKind
  });

  stateRef.current = {
    actIndex,
    exiting,
    diceOutcome,
    diceLanded,
    styleId,
    dieKind
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof window === 'undefined') return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const MAX_PIXELS = 2_200_000;
    const targetFps = mode === 'dice' ? 48 : 32;
    const frameInterval = 1000 / targetFps;

    let width = 0;
    let height = 0;
    let rafId = 0;
    let lastTs = 0;
    let startTs = 0;
    let localPointerX = 0;
    let localPointerY = 0;
    let smoothOrbitX = 0;
    let smoothOrbitY = 0;
    let exitProgress = 0;
    let act1Pulse = 0;
    let prevAct = stateRef.current.actIndex;

    // Dice physical roll state
    const seedVal = hashSeed(diceSeed);
    let diceRx = seedVal * Math.PI * 2;
    let diceRy = (seedVal * 3.7) % (Math.PI * 2);
    let diceRz = (seedVal * 1.9) % (Math.PI * 2);
    let diceVx = 6.4 + seedVal * 3.8;
    let diceVy = 7.2 + ((seedVal * 5.1) % 3.4);
    let diceVz = 3.1 + ((seedVal * 2.3) % 2.4);
    let landedAtSec: number | null = stateRef.current.diceLanded ? 0 : null;
    const diceSparks: DiceSpark[] = [];
    let sparksSpawned = false;

    // Tunnel motes for opening mode
    const tunnelMotes: TunnelMote[] = [];
    // Atmospheric motes for hall mode
    const hallMotes: HallMote[] = [];

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const vw = Math.max(48, Math.round(rect.width || canvas.parentElement?.clientWidth || window.innerWidth));
      const vh = Math.max(48, Math.round(rect.height || canvas.parentElement?.clientHeight || window.innerHeight));
      const rawDpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const cappedDpr = Math.min(rawDpr, Math.sqrt(MAX_PIXELS / Math.max(1, vw * vh)));
      const dpr = Math.max(0.75, cappedDpr);
      width = vw;
      height = vh;
      canvas.width = Math.round(vw * dpr);
      canvas.height = Math.round(vh * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const seedScene = () => {
      tunnelMotes.length = 0;
      hallMotes.length = 0;

      if (mode === 'opening') {
        const count = width < 640 ? 48 : 82;
        for (let i = 0; i < count; i++) {
          tunnelMotes.push({
            x: (Math.random() - 0.5) * 6.8,
            y: (Math.random() - 0.5) * 4.8,
            z: -4.8 + Math.random() * 7.8,
            speed: 0.42 + Math.random() * 0.95,
            size: 1.0 + Math.random() * 2.4,
            phase: Math.random() * Math.PI * 2,
            colorIdx: i % 4
          });
        }
      } else if (mode === 'hall') {
        const count = width < 640 ? 22 : 38;
        for (let i = 0; i < count; i++) {
          const depth = 0.35 + Math.random() * 1.05;
          hallMotes.push({
            x: Math.random() * width,
            y: Math.random() * height,
            z: depth,
            vx: (Math.random() - 0.5) * 0.24 * depth,
            vy: -(0.14 + Math.random() * 0.36) * depth,
            size: (0.9 + Math.random() * 1.9) * depth,
            phase: Math.random() * Math.PI * 2,
            colorIdx: i % 4
          });
        }
      }
    };

    const spawnDiceBurst = (outcome: Stage3DDiceOutcome) => {
      diceSparks.length = 0;
      const pal = DICE_OUTCOME_PALETTES[outcome] ?? DICE_OUTCOME_PALETTES.neutral;
      const count =
        outcome === 'critical' ? 28 : outcome === 'fumble' || outcome === 'san_shock' ? 22 : outcome === 'success' ? 16 : 8;
      const cx = width * 0.5;
      const cy = height * 0.5;
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
        const spd = (outcome === 'critical' ? 1.8 : 1.3) + Math.random() * 2.8;
        diceSparks.push({
          x: cx + Math.cos(angle) * 10,
          y: cy + Math.sin(angle) * 10,
          vx: Math.cos(angle) * spd,
          vy: Math.sin(angle) * spd,
          size: 1.4 + Math.random() * 2.2,
          life: 0,
          maxLife: 24 + Math.random() * 18,
          color: pal.spark[i % pal.spark.length]
        });
      }
    };

    resize();
    seedScene();

    const onPointerMove = (e: PointerEvent) => {
      if (!interactive || width <= 0 || height <= 0) return;
      localPointerX = Math.max(-1, Math.min(1, (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2));
      localPointerY = Math.max(-1, Math.min(1, (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2));
    };

    if (interactive && !pointerRef && mode !== 'dice') {
      window.addEventListener('pointermove', onPointerMove, { passive: true });
    }

    const renderOpening = (t: number, dt: number) => {
      const { styleId: curStyle, actIndex: curAct, exiting: isExiting } = stateRef.current;
      const palette = STYLE_PALETTES[curStyle] ?? STYLE_PALETTES.astrolabe;

      if (curAct === 1 && prevAct !== 1) {
        act1Pulse = 1;
      }
      prevAct = curAct;
      act1Pulse = Math.max(0, act1Pulse - dt * 0.75);

      if (isExiting) {
        exitProgress = Math.min(1, exitProgress + dt * 1.9);
      } else {
        exitProgress = Math.max(0, exitProgress - dt * 3);
      }

      ctx.clearRect(0, 0, width, height);

      const cx = width * 0.5;
      const cy = height * (width < 640 ? 0.36 : 0.41);
      const minDim = Math.min(width, height);
      const introDolly = Math.min(1, t / 1.35);
      const easeOutCubic = 1 - Math.pow(1 - introDolly, 3);
      const camZ = 6.2 - easeOutCubic * 1.1 - exitProgress * 2.4;
      const fov = minDim * (width < 640 ? 0.72 : 0.78);
      const globalScale = (width < 640 ? 0.82 : 0.98) * (0.86 + easeOutCubic * 0.14);

      // 1. Volumetric golden cathedral light cones
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const rayCount = width < 640 ? 6 : 9;
      for (let i = 0; i < rayCount; i++) {
        const baseA = (i / rayCount) * Math.PI * 2 + t * 0.045 + smoothOrbitX * 0.14;
        const spread = 0.09 + (i % 2) * 0.04;
        const len = Math.max(width, height) * 0.78;
        const grad = ctx.createRadialGradient(cx, cy, 12, cx, cy, len);
        grad.addColorStop(0, palette.rayColor);
        grad.addColorStop(0.5, rgbaStr(palette.primaryRgb, 0.04));
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, len, baseA - spread, baseA + spread);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // 2. 3D perspective compass floor below centerpiece
      drawPerspectiveFloorCompass(ctx, t, smoothOrbitX, smoothOrbitY, cx, cy, fov, camZ, palette, 0.92);

      // 3. Far-field 3D tunnel motes (z < 0)
      const projectedMotes: Array<{ x: number; y: number; z: number; alpha: number; r: number; color: string }> = [];
      for (let i = 0; i < tunnelMotes.length; i++) {
        const m = tunnelMotes[i];
        if (!reducedMotion) {
          m.z += m.speed * dt * (1 + exitProgress * 4.5);
          m.phase += dt * 2.4;
          if (curStyle === 'ember') {
            m.y += dt * 0.42;
            if (m.y > 2.6) m.y = -2.6;
          }
          if (m.z > camZ - 0.55) {
            m.z = -4.6;
            m.x = (Math.random() - 0.5) * 6.8;
            m.y = (Math.random() - 0.5) * 4.8;
          }
        }
        const world = rotateXYZ({ x: m.x, y: m.y, z: m.z }, smoothOrbitY * 0.16, smoothOrbitX * 0.22, 0);
        if (world.z >= camZ - 0.45) continue;
        const p = projectPoint(world, cx, cy, fov, camZ);
        const depthNorm = Math.max(0, Math.min(1, (world.z + 4.8) / 8.2));
        const twinkle = 0.62 + 0.38 * Math.sin(m.phase);
        const r = Math.max(0.75, m.size * (0.45 + depthNorm * 1.15));
        const alpha = (0.14 + depthNorm * 0.72) * twinkle * (1 - exitProgress * 0.35);
        const color = palette.emberColors[m.colorIdx % palette.emberColors.length];
        projectedMotes.push({ x: p.x, y: p.y, z: world.z, alpha, r, color });
      }

      // Draw far motes & subtle constellation links
      ctx.save();
      for (let i = 0; i < projectedMotes.length; i++) {
        const pm = projectedMotes[i];
        if (pm.z >= 0) continue;
        ctx.globalAlpha = pm.alpha * 0.75;
        ctx.fillStyle = pm.color;
        ctx.beginPath();
        ctx.arc(pm.x, pm.y, pm.r, 0, Math.PI * 2);
        ctx.fill();
      }
      if (curStyle !== 'ember') {
        ctx.strokeStyle = rgbaStr(palette.secondaryRgb, 0.14);
        ctx.lineWidth = 0.6;
        const maxD2 = width < 640 ? 64 * 64 : 96 * 96;
        for (let i = 0; i < Math.min(projectedMotes.length, 36); i++) {
          const a = projectedMotes[i];
          if (a.z >= 0) continue;
          for (let j = i + 1; j < Math.min(projectedMotes.length, i + 6); j++) {
            const b = projectedMotes[j];
            if (b.z >= 0) continue;
            const dx = a.x - b.x;
            const dy = a.y - b.y;
            const d2 = dx * dx + dy * dy;
            if (d2 < maxD2) {
              ctx.globalAlpha = (1 - d2 / maxD2) * 0.16;
              ctx.beginPath();
              ctx.moveTo(a.x, a.y);
              ctx.lineTo(b.x, b.y);
              ctx.stroke();
            }
          }
        }
      }
      ctx.restore();

      // 4. Back halves of the 3 nested 3D brass armillary rings
      for (const ring of OPENING_RINGS) {
        drawArmillaryHalf(
          ctx,
          ring,
          t,
          smoothOrbitX,
          smoothOrbitY,
          cx,
          cy,
          fov,
          camZ,
          globalScale,
          palette,
          true,
          1 - exitProgress * 0.4
        );
      }

      // 5. Flanking floating 3D crystal octahedra (adds unmistakable mid-ground 3D parallax volume)
      const lightDir = normalizeVec3({
        x: 0.55 + Math.sin(t * 0.7) * 0.35 + smoothOrbitX * 0.4,
        y: 0.72 + Math.cos(t * 0.55) * 0.25 - smoothOrbitY * 0.3,
        z: 0.85
      });

      if (width >= 520) {
        const satSpread = width < 900 ? 2.15 : 2.55;
        const satLeft: Vec3 = {
          x: -satSpread * globalScale + Math.sin(t * 0.6) * 0.12,
          y: 0.36 + Math.cos(t * 0.85) * 0.16,
          z: -0.55 + Math.sin(t * 0.4) * 0.28
        };
        const satRight: Vec3 = {
          x: satSpread * globalScale + Math.cos(t * 0.55) * 0.12,
          y: -0.22 + Math.sin(t * 0.8) * 0.15,
          z: 0.25 + Math.cos(t * 0.45) * 0.25
        };
        drawLitPolyhedron(
          ctx,
          OCTAHEDRON,
          t * 0.52 + smoothOrbitY * 0.4,
          t * 0.74 + smoothOrbitX * 0.5,
          t * 0.25,
          satLeft,
          0.26 * globalScale,
          cx,
          cy,
          fov,
          camZ,
          {
            fillDark: palette.deepRgb,
            fillLight: palette.primaryRgb,
            rimRgb: palette.secondaryRgb,
            edgeColor: rgbaStr(palette.secondaryRgb, 0.7),
            fillAlpha: 0.44,
            edgeWidth: 1.05,
            lightDir,
            drawBackWireframe: true
          }
        );
        drawLitPolyhedron(
          ctx,
          OCTAHEDRON,
          -t * 0.48 + smoothOrbitY * 0.4,
          -t * 0.68 + smoothOrbitX * 0.5,
          t * 0.31,
          satRight,
          0.22 * globalScale,
          cx,
          cy,
          fov,
          camZ,
          {
            fillDark: palette.deepRgb,
            fillLight: palette.primaryRgb,
            rimRgb: palette.secondaryRgb,
            edgeColor: rgbaStr(palette.secondaryRgb, 0.68),
            fillAlpha: 0.42,
            edgeWidth: 1.0,
            lightDir,
            drawBackWireframe: true
          }
        );
      }

      // 6. Central Hero 3D Polyhedral D20 Icosahedron (framing the gilded centerpiece)
      const d20Radius = 0.84 * globalScale * (1 + act1Pulse * 0.12);
      drawLitPolyhedron(
        ctx,
        ICOSAHEDRON,
        t * 0.34 + smoothOrbitY * 0.55,
        t * 0.52 + smoothOrbitX * 0.68,
        t * 0.14,
        { x: 0, y: 0, z: 0 },
        d20Radius,
        cx,
        cy,
        fov,
        camZ,
        {
          fillDark: palette.deepRgb,
          fillLight: palette.primaryRgb,
          rimRgb: palette.secondaryRgb,
          edgeColor: rgbaStr(palette.secondaryRgb, 0.84),
          fillAlpha: 0.34,
          edgeWidth: 1.25,
          lightDir,
          drawBackWireframe: true,
          pulseSpecular: act1Pulse * 0.9,
          frontFacetNumeral: '20'
        }
      );

      // 7. Act II golden 3D perspective pulse ring
      if (act1Pulse > 0.01) {
        const pProgress = 1 - act1Pulse;
        const ringR = (1.1 + pProgress * 2.4) * globalScale;
        ctx.save();
        ctx.beginPath();
        for (let i = 0; i <= 48; i++) {
          const a = (i / 48) * Math.PI * 2;
          const world = rotateXYZ({ x: Math.cos(a) * ringR, y: Math.sin(a) * ringR, z: 0 }, 0.32 + smoothOrbitY * 0.3, smoothOrbitX * 0.35, 0);
          const p = projectPoint(world, cx, cy, fov, camZ);
          if (i === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        }
        ctx.closePath();
        ctx.strokeStyle = rgbaStr(palette.secondaryRgb, act1Pulse * 0.72);
        ctx.lineWidth = 2.4 * act1Pulse + 0.6;
        ctx.stroke();
        ctx.restore();
      }

      // 8. Front halves of the 3 nested 3D brass armillary rings (true interlocking 3D depth!)
      for (const ring of OPENING_RINGS) {
        drawArmillaryHalf(
          ctx,
          ring,
          t,
          smoothOrbitX,
          smoothOrbitY,
          cx,
          cy,
          fov,
          camZ,
          globalScale,
          palette,
          false,
          1 - exitProgress * 0.4
        );
      }

      // 9. Near-field foreground 3D embers & bokeh streaks (z >= 0)
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < projectedMotes.length; i++) {
        const pm = projectedMotes[i];
        if (pm.z < 0) continue;
        const glowR = pm.r * 3.0;
        const g = ctx.createRadialGradient(pm.x, pm.y, 0, pm.x, pm.y, glowR);
        g.addColorStop(0, pm.color);
        g.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.globalAlpha = Math.min(0.95, pm.alpha);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(pm.x, pm.y, glowR, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };

    const renderHall = (t: number, dt: number) => {
      const { styleId: curStyle } = stateRef.current;
      const palette = STYLE_PALETTES[curStyle] ?? STYLE_PALETTES.astrolabe;
      ctx.clearRect(0, 0, width, height);

      // 1. Warm diagonal candlelight volumetric perspective beams
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const beamOrigins = [
        { x: width * 0.12 + smoothOrbitX * 16, spread: width * 0.28, alpha: 0.11 },
        { x: width * 0.78 - smoothOrbitX * 22, spread: width * 0.34, alpha: 0.13 }
      ];
      for (let i = 0; i < beamOrigins.length; i++) {
        const b = beamOrigins[i];
        const pulse = 0.8 + 0.2 * Math.sin(t * 0.9 + i * 2.1);
        const grad = ctx.createLinearGradient(b.x, 0, b.x + b.spread * 0.35, height);
        grad.addColorStop(0, rgbaStr(palette.primaryRgb, b.alpha * pulse));
        grad.addColorStop(0.65, rgbaStr(palette.secondaryRgb, b.alpha * 0.35 * pulse));
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(b.x - b.spread * 0.2, 0);
        ctx.lineTo(b.x + b.spread * 0.24, 0);
        ctx.lineTo(b.x + b.spread * 0.72, height);
        ctx.lineTo(b.x - b.spread * 0.45, height);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // 2. Refined slow-turning 3D brass armillary silhouette anchored on right side of hero header
      if (width >= 480) {
        const ax = width * 0.86 + smoothOrbitX * 10;
        const ay = height * 0.54 + smoothOrbitY * 6;
        const fov = Math.min(width, height) * 1.95;
        const camZ = 5.4;
        const hallScale = 0.64;
        drawArmillaryHalf(ctx, OPENING_RINGS[0], t * 0.42, smoothOrbitX * 0.7, smoothOrbitY * 0.7, ax, ay, fov, camZ, hallScale, palette, true, 0.38);
        drawArmillaryHalf(ctx, OPENING_RINGS[1], t * 0.38, smoothOrbitX * 0.7, smoothOrbitY * 0.7, ax, ay, fov, camZ, hallScale, palette, true, 0.34);
        drawLitPolyhedron(
          ctx,
          ICOSAHEDRON,
          t * 0.24 + smoothOrbitY * 0.35,
          t * 0.34 + smoothOrbitX * 0.45,
          0.12,
          { x: 0, y: 0, z: 0 },
          0.42 * hallScale,
          ax,
          ay,
          fov,
          camZ,
          {
            fillDark: palette.deepRgb,
            fillLight: palette.primaryRgb,
            rimRgb: palette.secondaryRgb,
            edgeColor: rgbaStr(palette.primaryRgb, 0.46),
            fillAlpha: 0.16,
            edgeWidth: 0.9,
            lightDir: normalizeVec3({ x: 0.6, y: 0.8, z: 0.7 }),
            drawBackWireframe: true
          }
        );
        drawArmillaryHalf(ctx, OPENING_RINGS[0], t * 0.42, smoothOrbitX * 0.7, smoothOrbitY * 0.7, ax, ay, fov, camZ, hallScale, palette, false, 0.42);
        drawArmillaryHalf(ctx, OPENING_RINGS[1], t * 0.38, smoothOrbitX * 0.7, smoothOrbitY * 0.7, ax, ay, fov, camZ, hallScale, palette, false, 0.36);
      }

      // 3. 3D depth-layered floating candle-embers & golden dust motes
      ctx.save();
      for (let i = 0; i < hallMotes.length; i++) {
        const m = hallMotes[i];
        if (!reducedMotion) {
          m.phase += dt * 1.8;
          m.x += (m.vx + Math.sin(m.phase * 0.7) * 0.14) * (dt * 60);
          m.y += m.vy * (dt * 60);
          if (m.y < -8) {
            m.y = height + 6;
            m.x = Math.random() * width;
          }
          if (m.x < -8) m.x = width + 6;
          if (m.x > width + 8) m.x = -6;
        }
        const px = m.x + smoothOrbitX * 10 * m.z;
        const py = m.y + smoothOrbitY * 6 * m.z;
        const twinkle = 0.55 + 0.45 * Math.sin(m.phase);
        const color = palette.emberColors[m.colorIdx % palette.emberColors.length];
        const glowR = m.size * 2.8;
        const g = ctx.createRadialGradient(px, py, 0, px, py, glowR);
        g.addColorStop(0, color);
        g.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.globalAlpha = Math.min(0.65, (0.18 + m.z * 0.22) * twinkle);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(px, py, glowR, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };

    const renderDice = (t: number, dt: number) => {
      const { diceLanded: isLanded, diceOutcome: curOutcome, dieKind: curDie } = stateRef.current;
      const pal = DICE_OUTCOME_PALETTES[isLanded ? curOutcome : 'rolling'] ?? DICE_OUTCOME_PALETTES.neutral;
      ctx.clearRect(0, 0, width, height);

      const cx = width * 0.5;
      const cy = height * 0.5;
      const minDim = Math.min(width, height);
      const fov = minDim * 2.55;
      const camZ = 4.6;

      if (isLanded && landedAtSec === null) {
        landedAtSec = t;
      }

      const sinceLand = landedAtSec !== null ? Math.max(0, t - landedAtSec) : 0;
      // Hades-inspired 60ms micro-hitstop impact freeze right before shockwave & spark burst
      const HITSTOP_SEC = 0.06;
      const inHitstop = isLanded && !reducedMotion && sinceLand < HITSTOP_SEC;
      const postHitstop = Math.max(0, sinceLand - HITSTOP_SEC);

      if (isLanded && !reducedMotion && !inHitstop && !sparksSpawned) {
        sparksSpawned = true;
        spawnDiceBurst(curOutcome);
      }

      // Update 3D tumbling orientation
      if (!reducedMotion) {
        if (!isLanded) {
          diceRx += diceVx * dt;
          diceRy += diceVy * dt;
          diceRz += diceVz * dt;
          diceVx = Math.max(3.2, diceVx * (1 - dt * 0.45));
          diceVy = Math.max(3.8, diceVy * (1 - dt * 0.42));
        } else if (!inHitstop) {
          // Smooth elastic settle to a heroic display angle after micro-hitstop
          const targetRx = curDie === 'd20' ? 0.32 : 0.18;
          const targetRy = curDie === 'd20' ? 0.54 + Math.sin(t * 1.4) * 0.08 : 0.31 + Math.sin(t * 1.2) * 0.08;
          const targetRz = 0;
          const settleLerp = Math.min(1, dt * 11);
          diceRx += (targetRx - diceRx) * settleLerp;
          diceRy += (targetRy - diceRy) * settleLerp;
          diceRz += (targetRz - diceRz) * settleLerp;
        }
      } else {
        diceRx = curDie === 'd20' ? 0.32 : 0.18;
        diceRy = curDie === 'd20' ? 0.54 : 0.31;
        diceRz = 0;
      }

      // Soft ambient glow halo behind die
      const haloR = minDim * (isLanded && curOutcome === 'critical' ? 0.54 : 0.46);
      const halo = ctx.createRadialGradient(cx, cy, 4, cx, cy, haloR);
      halo.addColorStop(0, pal.glow);
      halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, haloR, 0, Math.PI * 2);
      ctx.fill();

      // Elastic landing bounce scale (peaks right after 60ms micro-hitstop!)
      let bounce = inHitstop ? 1.12 : 1;
      if (isLanded && !reducedMotion && !inHitstop && postHitstop < 0.46) {
        const p = postHitstop / 0.46;
        bounce = 1 + Math.sin(p * Math.PI) * 0.16 * (1 - p);
      }

      // Expanding double shockwave ring on landing (extra dramatic for critical / fumble / san_shock)
      if (isLanded && !reducedMotion && !inHitstop && postHitstop < 0.72) {
        const p = postHitstop / 0.72;
        const ringAlpha = (1 - p) * (curOutcome === 'critical' || curOutcome === 'fumble' ? 0.94 : 0.64);
        ctx.save();
        ctx.strokeStyle = pal.edge;
        ctx.globalAlpha = Math.max(0, ringAlpha);
        ctx.lineWidth = curOutcome === 'critical' ? 2.8 : 1.9;
        ctx.beginPath();
        ctx.arc(cx, cy, minDim * (0.24 + p * 0.34), 0, Math.PI * 2);
        ctx.stroke();

        if (curOutcome === 'critical' || curOutcome === 'fumble' || curOutcome === 'san_shock' || curOutcome === 'success') {
          const p2 = Math.max(0, (postHitstop - 0.09) / 0.62);
          if (p2 > 0 && p2 < 1) {
            ctx.globalAlpha = (1 - p2) * 0.6;
            ctx.lineWidth = 1.3;
            ctx.beginPath();
            ctx.arc(cx, cy, minDim * (0.18 + p2 * 0.4), 0, Math.PI * 2);
            ctx.stroke();
          }
        }
        ctx.restore();
      }

      // Draw real 3D polyhedron (Icosahedron for D20, Pentagonal Trapezohedron for D10/D100)
      const mesh = curDie === 'd20' ? ICOSAHEDRON : D10_MESH;
      const lightDir = normalizeVec3({
        x: 0.48 + Math.sin(t * 2.2) * 0.25,
        y: 0.78,
        z: 0.9
      });
      drawLitPolyhedron(
        ctx,
        mesh,
        diceRx,
        diceRy,
        diceRz,
        { x: 0, y: 0, z: 0 },
        0.72 * bounce,
        cx,
        cy,
        fov,
        camZ,
        {
          fillDark: pal.fillDark,
          fillLight: pal.fillLight,
          rimRgb: curOutcome === 'critical' ? [255, 250, 210] : [255, 244, 224],
          edgeColor: pal.edge,
          fillAlpha: 0.92,
          edgeWidth: 1.5,
          lightDir,
          drawBackWireframe: false,
          pulseSpecular: isLanded && curOutcome === 'critical' ? 0.8 : 0.2
        }
      );

      // Fumble crimson crack accent across the front of the die
      if (isLanded && curOutcome === 'fumble') {
        ctx.save();
        ctx.strokeStyle = 'rgba(254, 202, 202, 0.85)';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(cx - minDim * 0.18, cy - minDim * 0.2);
        ctx.lineTo(cx - minDim * 0.04, cy - minDim * 0.03);
        ctx.lineTo(cx + minDim * 0.06, cy + minDim * 0.05);
        ctx.lineTo(cx + minDim * 0.2, cy + minDim * 0.19);
        ctx.moveTo(cx - minDim * 0.04, cy - minDim * 0.03);
        ctx.lineTo(cx - minDim * 0.15, cy + minDim * 0.12);
        ctx.stroke();
        ctx.restore();
      }

      // Radial landing sparks
      for (let i = diceSparks.length - 1; i >= 0; i--) {
        const s = diceSparks[i];
        s.x += s.vx;
        s.y += s.vy;
        s.vx *= 0.92;
        s.vy *= 0.92;
        s.life += 1;
        const fade = Math.max(0, 1 - s.life / s.maxLife);
        ctx.save();
        ctx.globalAlpha = fade;
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size * (0.4 + 0.6 * fade), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        if (s.life >= s.maxLife) {
          diceSparks.splice(i, 1);
        }
      }
    };

    const drawFrame = (ts: number) => {
      if (document.hidden) {
        rafId = 0;
        return;
      }
      if (lastTs && ts - lastTs < frameInterval) {
        rafId = window.requestAnimationFrame(drawFrame);
        return;
      }
      if (!startTs) startTs = ts;
      const dt = lastTs ? Math.min(0.06, (ts - lastTs) / 1000) : 0.016;
      lastTs = ts;
      const elapsedSec = (ts - startTs) / 1000;

      // Damped pointer orbit interpolation
      const targetX = pointerRef ? pointerRef.current.x : localPointerX;
      const targetY = pointerRef ? pointerRef.current.y : localPointerY;
      smoothOrbitX += (targetX - smoothOrbitX) * Math.min(1, dt * 5.2);
      smoothOrbitY += (targetY - smoothOrbitY) * Math.min(1, dt * 5.2);

      if (mode === 'opening') renderOpening(elapsedSec, dt);
      else if (mode === 'hall') renderHall(elapsedSec, dt);
      else renderDice(elapsedSec, dt);

      if (!reducedMotion) {
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    const renderStaticOnce = () => {
      if (mode === 'opening') renderOpening(1.4, 0.016);
      else if (mode === 'hall') renderHall(1.2, 0.016);
      else renderDice(0.4, 0.016);
    };
    renderStaticRef.current = renderStaticOnce;

    const startLoop = () => {
      if (reducedMotion) {
        renderStaticOnce();
        return;
      }
      if (!rafId && !document.hidden) {
        lastTs = 0;
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    const onVisibility = () => {
      if (document.hidden) {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else {
        startLoop();
      }
    };

    const onResize = () => {
      resize();
      seedScene();
      if (reducedMotion) renderStaticOnce();
    };

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && canvas.parentElement) {
      ro = new ResizeObserver(() => onResize());
      ro.observe(canvas.parentElement);
    }

    startLoop();
    window.addEventListener('resize', onResize);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      renderStaticRef.current = null;
      if (rafId) window.cancelAnimationFrame(rafId);
      ro?.disconnect();
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibility);
      if (interactive && !pointerRef && mode !== 'dice') {
        window.removeEventListener('pointermove', onPointerMove);
      }
      canvas.width = 0;
      canvas.height = 0;
    };
  }, [mode, reducedMotion, interactive, pointerRef, diceSeed]);

  // Redraw static 3D frame on state changes when prefers-reduced-motion is active
  useEffect(() => {
    if (reducedMotion) {
      renderStaticRef.current?.();
    }
  }, [reducedMotion, mode, styleId, actIndex, exiting, dieKind, diceOutcome, diceLanded]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none block ${className}`}
    />
  );
}
