import type { MapLight, MapPoint, MapWall } from '@tavern/core';

export interface ParsedUniversalVtt {
  imageBlob: Blob;
  mimeType: 'image/png' | 'image/jpeg' | 'image/webp';
  width: number;
  height: number;
  gridSize: number;
  walls: MapWall[];
  lights: MapLight[];
}

function detectImageMime(bytes: Uint8Array): 'image/png' | 'image/jpeg' | 'image/webp' {
  if (bytes.length >= 4 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return 'image/png';
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
  ) {
    return 'image/webp';
  }
  throw new Error('地图文件内嵌图片不是有效的 PNG / JPEG / WebP 格式');
}

function decodeBase64Bytes(raw: string): Uint8Array {
  const clean = raw.replace(/^data:image\/[a-z0-9.+-]+;base64,/i, '').replace(/\s+/g, '');
  const binary = window.atob(clean);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function normalizeColorHex(raw: unknown): string {
  if (typeof raw !== 'string') return '#fbbf24';
  const clean = raw.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{6}$/.test(clean)) return `#${clean}`;
  if (/^[0-9a-fA-F]{8}$/.test(clean)) return `#${clean.slice(0, 6)}`;
  return '#fbbf24';
}

function clampPt(x: number, y: number, w: number, h: number): MapPoint {
  return {
    x: Math.round(Math.max(0, Math.min(w, Number.isFinite(x) ? x : 0)) * 100) / 100,
    y: Math.round(Math.max(0, Math.min(h, Number.isFinite(y) ? y : 0)) * 100) / 100
  };
}

/**
 * Parses Universal VTT (.dd2vtt / .uvtt) exports from Dungeon Alchemist, Dungeondraft, etc.
 * Extracts the embedded map bitmap, grid pixel scale, walls (line_of_sight + closed portals), and lights.
 */
export async function parseUniversalVttFile(file: File): Promise<ParsedUniversalVtt> {
  if (file.size > 14 * 1024 * 1024) {
    throw new Error('地图文件过大，请选择不超过 14 MiB 的 .dd2vtt / .uvtt 文件');
  }
  let doc: Record<string, unknown>;
  try {
    doc = JSON.parse(await file.text()) as Record<string, unknown>;
  } catch {
    throw new Error('无法解析地图 JSON，请确认选择的是有效的 .dd2vtt / .uvtt 文件');
  }

  if (typeof doc.image !== 'string' || !doc.image.trim()) {
    throw new Error('该 VTT 地图文件缺少内嵌 image 底图数据');
  }

  const rawBytes = decodeBase64Bytes(doc.image);
  if (rawBytes.byteLength > 6 * 1024 * 1024) {
    throw new Error('该地图内嵌底图超过 6 MiB 上传上限，请在制图软件降低导出分辨率后重试');
  }

  const mimeType = detectImageMime(rawBytes);
  const imageBlob = new Blob([rawBytes.slice().buffer], { type: mimeType });
  const bitmap = await createImageBitmap(imageBlob);
  const width = Math.min(16384, bitmap.width);
  const height = Math.min(16384, bitmap.height);
  bitmap.close();

  const res = (doc.resolution && typeof doc.resolution === 'object' ? doc.resolution : {}) as Record<string, unknown>;
  const rawPpg = Number(res.pixels_per_grid);
  const mapOrigin = (res.map_origin && typeof res.map_origin === 'object' ? res.map_origin : {}) as Record<string, unknown>;
  const ox = Number(mapOrigin.x) || 0;
  const oy = Number(mapOrigin.y) || 0;
  const mapSizeObj = (res.map_size && typeof res.map_size === 'object' ? res.map_size : {}) as Record<string, unknown>;
  const cols = Number(mapSizeObj.x);
  const ppg = Number.isFinite(rawPpg) && rawPpg >= 4
    ? rawPpg
    : Number.isFinite(cols) && cols > 0
      ? Math.max(16, width / cols)
      : Math.max(32, Math.round(width / 18));

  const gridSize = Math.max(4, Math.min(2048, Math.round(ppg)));

  const walls: MapWall[] = [];
  const rawLos = Array.isArray(doc.line_of_sight) ? doc.line_of_sight : [];
  for (let i = 0; i < rawLos.length && walls.length < 512; i++) {
    const poly = rawLos[i];
    if (!Array.isArray(poly) || poly.length < 2) continue;
    const pts: MapPoint[] = [];
    for (let j = 0; j < poly.length && pts.length < 64; j++) {
      const node = poly[j] as Record<string, unknown>;
      if (!node || typeof node !== 'object') continue;
      pts.push(clampPt((Number(node.x) - ox) * ppg, (Number(node.y) - oy) * ppg, width, height));
    }
    if (pts.length >= 2) {
      walls.push({ id: `uvtt_w_${walls.length}`, points: pts });
    }
  }

  const rawPortals = Array.isArray(doc.portals) ? doc.portals : [];
  for (let i = 0; i < rawPortals.length && walls.length < 512; i++) {
    const portal = rawPortals[i] as Record<string, unknown>;
    if (!portal || typeof portal !== 'object' || portal.closed === false) continue;
    const bounds = Array.isArray(portal.bounds) ? portal.bounds : [];
    if (bounds.length < 2) continue;
    const pts: MapPoint[] = bounds.slice(0, 64).map((node) => {
      const pt = node as Record<string, unknown>;
      return clampPt((Number(pt?.x) - ox) * ppg, (Number(pt?.y) - oy) * ppg, width, height);
    });
    if (pts.length >= 2) {
      walls.push({ id: `uvtt_p_${walls.length}`, points: pts });
    }
  }

  const lights: MapLight[] = [];
  const rawLights = Array.isArray(doc.lights) ? doc.lights : [];
  for (let i = 0; i < rawLights.length && lights.length < 128; i++) {
    const lt = rawLights[i] as Record<string, unknown>;
    if (!lt || typeof lt !== 'object') continue;
    const pos = lt.position as Record<string, unknown> | undefined;
    if (!pos) continue;
    const pt = clampPt((Number(pos.x) - ox) * ppg, (Number(pos.y) - oy) * ppg, width, height);
    const rawRange = Number(lt.range);
    const range = Math.max(32, Math.min(4096, Math.round((Number.isFinite(rawRange) && rawRange > 0 ? rawRange : 4) * ppg)));
    const rawIntensity = Number(lt.intensity);
    const intensity = Math.max(0.2, Math.min(2, Number.isFinite(rawIntensity) ? rawIntensity : 1));
    lights.push({
      id: `uvtt_l_${lights.length}`,
      x: pt.x,
      y: pt.y,
      range,
      color: normalizeColorHex(lt.color),
      intensity
    });
  }

  return { imageBlob, mimeType, width, height, gridSize, walls, lights };
}
