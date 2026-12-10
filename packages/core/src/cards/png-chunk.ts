const PNG_SIGNATURE = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);

function readUint32BE(buf: Uint8Array, offset: number): number {
  return ((buf[offset] << 24) | (buf[offset + 1] << 16) | (buf[offset + 2] << 8) | buf[offset + 3]) >>> 0;
}

function writeUint32BE(buf: Uint8Array, offset: number, value: number): void {
  buf[offset] = (value >>> 24) & 0xff;
  buf[offset + 1] = (value >>> 16) & 0xff;
  buf[offset + 2] = (value >>> 8) & 0xff;
  buf[offset + 3] = value & 0xff;
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

export function isPng(bytes: Uint8Array): boolean {
  if (bytes.length < 8) return false;
  for (let i = 0; i < 8; i++) {
    if (bytes[i] !== PNG_SIGNATURE[i]) return false;
  }
  return true;
}

export function extractPngTextChunks(bytes: Uint8Array): Record<string, string> {
  if (!isPng(bytes)) {
    throw new Error('无效的 PNG 文件头');
  }
  const result: Record<string, string> = {};
  const decoder = new TextDecoder('latin1');
  let offset = 8;
  let sawIend = false;

  while (offset < bytes.length) {
    if (offset + 12 > bytes.length) {
      throw new Error('PNG 数据块头截断');
    }
    const length = readUint32BE(bytes, offset);
    const type = decoder.decode(bytes.subarray(offset + 4, offset + 8));
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;
    if (length > 0x7fffffff || dataEnd + 4 > bytes.length) {
      throw new Error(`PNG 数据块 ${type} 长度越界或截断`);
    }

    const expectedCrc = readUint32BE(bytes, dataEnd);
    const actualCrc = crc32(bytes.subarray(offset + 4, dataEnd));
    if (expectedCrc !== actualCrc) {
      throw new Error(`PNG 数据块 ${type} CRC 校验失败`);
    }

    if (type === 'tEXt') {
      const chunkData = bytes.subarray(dataStart, dataEnd);
      const sep = chunkData.indexOf(0);
      if (sep > 0) {
        const keyword = decoder.decode(chunkData.subarray(0, sep)).toLowerCase();
        const text = decoder.decode(chunkData.subarray(sep + 1));
        result[keyword] = text;
      }
    }
    offset = dataEnd + 4;
    if (type === 'IEND') {
      sawIend = true;
      break;
    }
  }
  if (!sawIend) {
    throw new Error('PNG 缺少 IEND 结束块');
  }
  return result;
}

/**
 * Utility used in tests and character card export to embed a tEXt chunk before IEND.
 */
export function embedPngTextChunk(pngBytes: Uint8Array, keyword: string, base64Text: string): Uint8Array {
  if (!isPng(pngBytes)) throw new Error('无效的 PNG 文件');
  const encoder = new TextEncoder();
  const kwBytes = encoder.encode(keyword);
  const valBytes = encoder.encode(base64Text);
  const payload = new Uint8Array(kwBytes.length + 1 + valBytes.length);
  payload.set(kwBytes, 0);
  payload[kwBytes.length] = 0;
  payload.set(valBytes, kwBytes.length + 1);

  const typeBytes = encoder.encode('tEXt');
  const crcInput = new Uint8Array(4 + payload.length);
  crcInput.set(typeBytes, 0);
  crcInput.set(payload, 4);
  const crc = crc32(crcInput);

  const newChunk = new Uint8Array(12 + payload.length);
  writeUint32BE(newChunk, 0, payload.length);
  newChunk.set(typeBytes, 4);
  newChunk.set(payload, 8);
  writeUint32BE(newChunk, 8 + payload.length, crc);

  // Locate IEND chunk
  const decoder = new TextDecoder('latin1');
  let offset = 8;
  let iendOffset = pngBytes.length;
  while (offset + 12 <= pngBytes.length) {
    const length = readUint32BE(pngBytes, offset);
    const type = decoder.decode(pngBytes.subarray(offset + 4, offset + 8));
    if (type === 'IEND') {
      iendOffset = offset;
      break;
    }
    offset += 12 + length;
  }

  const out = new Uint8Array(iendOffset + newChunk.length + (pngBytes.length - iendOffset));
  out.set(pngBytes.subarray(0, iendOffset), 0);
  out.set(newChunk, iendOffset);
  out.set(pngBytes.subarray(iendOffset), iendOffset + newChunk.length);
  return out;
}
