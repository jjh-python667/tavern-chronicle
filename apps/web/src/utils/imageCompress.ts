/**
 * Compresses an uploaded image File onto an offscreen canvas into a compact JPEG/WebP Data URL
 * so custom character portraits and scene backdrops stay fast in SQLite & WebSocket payloads.
 */
export async function compressImageFileToDataUrl(
  file: File,
  options: { maxWidth: number; maxHeight: number; quality?: number }
): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('请选择有效的图片文件（PNG / JPG / WebP）');
  }
  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('读取图片文件失败'));
    reader.readAsDataURL(file);
  });

  if (typeof document === 'undefined') {
    return rawDataUrl;
  }

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('解析图片失败'));
      el.src = rawDataUrl;
    });

    const scale = Math.min(1, options.maxWidth / Math.max(1, img.width), options.maxHeight / Math.max(1, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return rawDataUrl;
    ctx.drawImage(img, 0, 0, width, height);
    const quality = options.quality ?? 0.84;
    const webp = canvas.toDataURL('image/webp', quality);
    if (webp.startsWith('data:image/webp')) {
      return webp;
    }
    return canvas.toDataURL('image/jpeg', quality);
  } catch {
    return rawDataUrl;
  }
}
