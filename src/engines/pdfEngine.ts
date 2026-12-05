import { PDFDocument } from 'pdf-lib';

export async function inspectPdf(bytes: Uint8Array): Promise<{ pageCount: number }> {
  const pdf = await PDFDocument.load(bytes);
  return { pageCount: pdf.getPageCount() };
}

export async function mergePdfs(
  items: Array<{ name: string; bytes: Uint8Array }>
): Promise<Uint8Array> {
  if (items.length === 0) throw new Error('Select at least one PDF to merge.');

  const merged = await PDFDocument.create();
  for (const { name, bytes } of items) {
    try {
      const pdf = await PDFDocument.load(bytes);
      const pages = await merged.copyPages(pdf, pdf.getPageIndices());
      for (const page of pages) merged.addPage(page);
    } catch (cause) {
      throw new Error(`Could not load or copy pages from PDF "${name}".`, { cause });
    }
  }
  return merged.save({ addDefaultPage: false });
}

export function parsePageRange(rangeExpr: string, maxPages: number): number[] {
  if (!rangeExpr.trim()) throw new Error('Page range is empty.');
  if (!Number.isSafeInteger(maxPages) || maxPages < 1) {
    throw new Error('Page range requires a positive page count.');
  }

  const pages = new Set<number>();
  for (const part of rangeExpr.split(',')) {
    const token = part.trim();
    const match = /^(-?\d+)(?:\s*-\s*(-?\d+))?$/.exec(token);
    if (!match) throw new Error(`Invalid page range token "${token}".`);

    const first = Number(match[1]);
    const last = Number(match[2] ?? match[1]);
    if (first < 1 || first > maxPages || last < 1 || last > maxPages) {
      throw new Error(`Page range "${token}" is out of bounds (1–${maxPages}).`);
    }
    if (first > last) throw new Error(`Page range "${token}" is reversed.`);

    for (let page = first; page <= last; page++) pages.add(page);
  }
  return [...pages];
}

export async function splitPdf(bytes: Uint8Array, rangeExpr: string): Promise<Uint8Array> {
  const source = await PDFDocument.load(bytes);
  const indices = parsePageRange(rangeExpr, source.getPageCount()).map((page) => page - 1);
  const result = await PDFDocument.create();
  const pages = await result.copyPages(source, indices);
  for (const page of pages) result.addPage(page);
  return result.save();
}

function canvasContext(operation: string): CanvasRenderingContext2D {
  const context = typeof document === 'undefined'
    ? null
    : document.createElement('canvas').getContext('2d');
  if (!context) throw new Error(`${operation} requires browser DOM Canvas with a 2D context.`);
  return context;
}

function canvasPng(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Could not encode the canvas as PNG.'));
    }, 'image/png');
  }).then(async (blob) => new Uint8Array(await blob.arrayBuffer()));
}

async function convertImageToPng(name: string, bytes: Uint8Array, mimeType: string) {
  const context = canvasContext(`Converting "${name}" (${mimeType}) to PNG`);
  const source = new Blob([new Uint8Array(bytes)], { type: mimeType });
  const { canvas } = context;

  try {
    if (typeof createImageBitmap === 'function') {
      const bitmap = await createImageBitmap(source);
      try {
        canvas.width = bitmap.width;
        canvas.height = bitmap.height;
        context.drawImage(bitmap, 0, 0);
      } finally {
        bitmap.close();
      }
    } else {
      const url = URL.createObjectURL(source);
      try {
        const image = document.createElement('img');
        image.src = url;
        await image.decode();
        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
        context.drawImage(image, 0, 0);
      } finally {
        URL.revokeObjectURL(url);
      }
    }
    return await canvasPng(canvas);
  } catch (cause) {
    throw new Error(`Could not convert image "${name}" (${mimeType}) to PNG.`, { cause });
  }
}

export async function imagesToPdf(
  images: Array<{ name: string; bytes: Uint8Array; mimeType: string }>
): Promise<Uint8Array> {
  if (images.length === 0) throw new Error('Select at least one image to create a PDF.');

  const pdf = await PDFDocument.create();
  for (const { name, bytes, mimeType } of images) {
    const format = mimeType.trim().toLowerCase();
    const image = format === 'image/jpeg' || format === 'image/jpg'
      ? await pdf.embedJpg(bytes)
      : await pdf.embedPng(format === 'image/png' ? bytes : await convertImageToPng(name, bytes, format));
    const { width, height } = image;
    if (width <= 0 || height <= 0) throw new Error(`Image "${name}" has invalid dimensions.`);
    const page = pdf.addPage([width, height]);
    page.drawImage(image, { x: 0, y: 0, width, height });
  }
  return pdf.save();
}

export async function watermarkPdfWithPng(
  pdfBytes: Uint8Array,
  watermarkPngBytes: Uint8Array,
  { opacity, scale, tiled = true }: { opacity: number; scale: number; tiled?: boolean }
): Promise<Uint8Array> {
  if (!Number.isFinite(opacity) || opacity < 0 || opacity > 1) {
    throw new Error('Watermark opacity must be between 0 and 1.');
  }
  const pdf = await PDFDocument.load(pdfBytes);
  const image = await pdf.embedPng(watermarkPngBytes);
  const { width, height } = image.scale(scale);
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    throw new Error('Watermark scale must yield finite, positive dimensions.');
  }

  const stepX = width + Math.max(12, width * 0.25);
  const stepY = height + Math.max(12, height * 0.25);
  for (const page of pdf.getPages()) {
    const box = page.getCropBox();
    const cols = tiled ? Math.max(1, Math.floor((box.width - width) / stepX) + 1) : 1;
    const rows = tiled ? Math.max(1, Math.floor((box.height - height) / stepY) + 1) : 1;
    const left = box.x + (box.width - width - (cols - 1) * stepX) / 2;
    const bottom = box.y + (box.height - height - (rows - 1) * stepY) / 2;
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        page.drawImage(image, { x: left + col * stepX, y: bottom + row * stepY, width, height, opacity });
      }
    }
  }
  return pdf.save({ addDefaultPage: false });
}

export async function renderWatermarkTilePng(
  text: string,
  { color = '#000000', fontSize = 28, angleDeg = -30, width = 320, height = 180 }:
    { color?: string; fontSize?: number; angleDeg?: number; width?: number; height?: number } = {}
): Promise<Uint8Array> {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) {
    throw new Error('Watermark canvas width and height must be positive integers.');
  }
  const context = canvasContext('Rendering watermark text');
  const { canvas } = context;
  canvas.width = width;
  canvas.height = height;
  context.translate(width / 2, height / 2);
  context.rotate(angleDeg * Math.PI / 180);
  context.fillStyle = color;
  context.font = `${fontSize}px "Noto Sans CJK SC", "Microsoft YaHei", "PingFang SC", sans-serif`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(text, 0, 0, width * 0.85);
  return canvasPng(canvas);
}
