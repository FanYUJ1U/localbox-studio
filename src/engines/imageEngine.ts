import JSZip from 'jszip';

const extensions = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
} as const;

type ImageFormat = keyof typeof extensions;

export interface ImageBatchOptions {
  format: ImageFormat;
  quality: number;
  maxWidth?: number;
  maxHeight?: number;
  keepAspect?: boolean;
  watermarkText?: string;
  watermarkMode?: 'tiled' | 'corner';
  watermarkColor?: string;
  watermarkOpacity?: number;
}

export interface ProcessedImageItem {
  originalName: string;
  outputName: string;
  originalSize: number;
  outputSize: number;
  width: number;
  height: number;
  blob: Blob;
  previewUrl: string;
}

function pixelSize(value: number): number {
  return Number.isFinite(value) ? Math.max(1, Math.floor(value)) : 1;
}

export function computeTargetDimensions(
  srcW: number,
  srcH: number,
  maxW?: number,
  maxH?: number,
  keepAspect = true,
): { width: number; height: number } {
  const sourceWidth = pixelSize(srcW);
  const sourceHeight = pixelSize(srcH);
  const width = maxW !== undefined && maxW > 0 && Number.isFinite(maxW)
    ? Math.min(sourceWidth, pixelSize(maxW))
    : sourceWidth;
  const height = maxH !== undefined && maxH > 0 && Number.isFinite(maxH)
    ? Math.min(sourceHeight, pixelSize(maxH))
    : sourceHeight;
  if (!keepAspect) return { width, height };

  const scale = Math.min(width / sourceWidth, height / sourceHeight);
  return {
    width: Math.max(1, Math.min(width, Math.round(sourceWidth * scale))),
    height: Math.max(1, Math.min(height, Math.round(sourceHeight * scale))),
  };
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';

  const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
  let unit = 0;
  while (bytes >= 1024 && unit < units.length - 1) {
    bytes /= 1024;
    unit += 1;
  }
  const value = Number(bytes.toFixed(Math.min(unit, 2)));
  return `${value} ${units[unit]}`;
}

export function buildOutputFilename(origName: string, format: ImageFormat, suffix = ''): string {
  const dot = origName.lastIndexOf('.');
  const base = dot > 0 ? origName.slice(0, dot) : origName;
  return `${base}${suffix}${extensions[format]}`;
}

async function loadImage(file: File): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function createContext(width: number, height: number): CanvasRenderingContext2D {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Could not create a 2D canvas.');
  return context;
}

function encodeCanvas(canvas: HTMLCanvasElement, format: ImageFormat, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob?.type === format) resolve(blob);
      else reject(new Error(`Could not encode the canvas as ${format}.`));
    }, format, quality);
  });
}

function drawWatermark(context: CanvasRenderingContext2D, text: string, options: ImageBatchOptions): void {
  const { width, height } = context.canvas;
  const fontSize = Math.max(8, Math.min(64, Math.round(Math.min(width, height) * 0.05)));
  const font = `${fontSize}px "Noto Sans CJK SC", "Microsoft YaHei", "PingFang SC", "Yu Gothic", "Malgun Gothic", sans-serif`;
  context.save();
  context.font = font;
  context.fillStyle = options.watermarkColor ?? '#fff';
  context.globalAlpha = Math.max(0, Math.min(1, options.watermarkOpacity ?? 0.3));

  if (options.watermarkMode === 'tiled') {
    const textWidth = Math.min(width, Math.ceil(context.measureText(text).width));
    const tile = createContext(textWidth + fontSize * 3, Math.ceil(textWidth / 2) + fontSize * 3);
    tile.translate(tile.canvas.width / 2, tile.canvas.height / 2);
    tile.rotate(-Math.PI / 6);
    tile.font = font;
    tile.fillStyle = context.fillStyle;
    tile.textAlign = 'center';
    tile.textBaseline = 'middle';
    tile.fillText(text, 0, 0, textWidth);

    const pattern = context.createPattern(tile.canvas, 'repeat');
    if (pattern) {
      const left = (width - tile.canvas.width) / 2;
      const top = (height - tile.canvas.height) / 2;
      context.translate(left, top);
      context.fillStyle = pattern;
      context.fillRect(-left, -top, width, height);
    }
  } else {
    const margin = Math.min(fontSize, width / 4, height / 4);
    context.textAlign = 'right';
    context.textBaseline = 'bottom';
    context.fillText(text, width - margin, height - margin, width - 2 * margin);
  }
  context.restore();
}

export async function processImageBatch(
  files: File[],
  options: ImageBatchOptions,
): Promise<{ items: ProcessedImageItem[]; zipBlob: Blob; totalOriginalSize: number; totalOutputSize: number }> {
  const zip = new JSZip();
  const usedNames = new Set<string>();
  const nextSuffix = new Map<string, number>();
  const items: ProcessedImageItem[] = [];
  let totalOriginalSize = 0;
  let totalOutputSize = 0;

  try {
    for (const file of files) {
      const image = await loadImage(file);
      const { width, height } = computeTargetDimensions(
        image.naturalWidth, image.naturalHeight, options.maxWidth, options.maxHeight, options.keepAspect,
      );
      const context = createContext(width, height);
      if (options.format === 'image/jpeg') {
        context.fillStyle = '#fff';
        context.fillRect(0, 0, width, height);
      }
      context.drawImage(image, 0, 0, width, height);
      if (options.watermarkText?.trim()) drawWatermark(context, options.watermarkText, options);
      const blob = await encodeCanvas(context.canvas, options.format, options.quality);

      const outputName = buildOutputFilename(file.name, options.format);
      const archiveSourceName = file.name.replace(/[\\/]/g, '_');
      let zipName = buildOutputFilename(archiveSourceName, options.format);
      const nameKey = zipName.toLowerCase();
      let suffix = nextSuffix.get(nameKey) ?? 2;
      while (usedNames.has(zipName.toLowerCase())) {
        zipName = buildOutputFilename(archiveSourceName, options.format, `_${suffix}`);
        suffix += 1;
      }
      nextSuffix.set(nameKey, suffix);
      usedNames.add(zipName.toLowerCase());
      zip.file(zipName, await blob.arrayBuffer());

      items.push({
        originalName: file.name,
        outputName,
        originalSize: file.size,
        outputSize: blob.size,
        width,
        height,
        blob,
        previewUrl: URL.createObjectURL(blob),
      });
      totalOriginalSize += file.size;
      totalOutputSize += blob.size;
    }

    const zipBlob = await zip.generateAsync({ type: 'blob' });
    return { items, zipBlob, totalOriginalSize, totalOutputSize };
  } catch (error) {
    for (const item of items) URL.revokeObjectURL(item.previewUrl);
    throw error;
  }
}

export async function stitchImages(
  files: File[],
  options: {
    direction: 'vertical' | 'horizontal';
    gap: number;
    background: string;
    maxWidth: number;
    format?: 'image/png' | 'image/jpeg';
    quality?: number;
  },
): Promise<{ blob: Blob; fileName: string; width: number; height: number }> {
  if (files.length === 0) throw new Error('Select at least one image to stitch.');

  const vertical = options.direction === 'vertical';
  const gap = Number.isFinite(options.gap) ? Math.max(0, Math.round(options.gap)) : 0;
  const images: HTMLImageElement[] = [];
  let length = 0;
  let breadth = 0;
  for (const file of files) {
    const image = await loadImage(file);
    images.push(image);
    length += vertical ? image.naturalHeight : image.naturalWidth;
    breadth = Math.max(breadth, vertical ? image.naturalWidth : image.naturalHeight);
  }
  length += gap * (images.length - 1);
  const fullWidth = vertical ? breadth : length;
  const fullHeight = vertical ? length : breadth;
  const { width, height } = computeTargetDimensions(fullWidth, fullHeight, options.maxWidth);
  const scaleX = width / fullWidth;
  const scaleY = height / fullHeight;
  const format = options.format ?? 'image/png';
  const context = createContext(width, height);
  if (format === 'image/jpeg') {
    context.fillStyle = '#fff';
    context.fillRect(0, 0, width, height);
  }
  context.fillStyle = options.background;
  context.fillRect(0, 0, width, height);

  let offset = 0;
  for (const image of images) {
    const x = vertical ? 0 : offset;
    const y = vertical ? offset : 0;
    const imageWidth = image.naturalWidth;
    const imageHeight = image.naturalHeight;
    context.drawImage(image, x * scaleX, y * scaleY, imageWidth * scaleX, imageHeight * scaleY);
    offset += (vertical ? imageHeight : imageWidth) + gap;
  }

  const blob = await encodeCanvas(context.canvas, format, options.quality);
  return { blob, fileName: buildOutputFilename('stitched', format), width, height };
}
