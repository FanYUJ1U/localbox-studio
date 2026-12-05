import { decodePDFRawStream, PDFArray, PDFDict, PDFDocument, PDFName, PDFNumber, PDFRawStream, type PDFPage } from 'pdf-lib';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  imagesToPdf,
  inspectPdf,
  mergePdfs,
  parsePageRange,
  renderWatermarkTilePng,
  splitPdf,
  watermarkPdfWithPng
} from './pdfEngine';

function fromBase64(value: string) {
  return Uint8Array.from(atob(value), (character) => character.charCodeAt(0));
}

// A 2×2 RGBA PNG with partially transparent pixels and a 3×2 grayscale JPEG.
const png = fromBase64('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFUlEQVR4nGP8YCTXwMDAwMAEIkAYABwIAcSykyuWAAAAAElFTkSuQmCC');
const jpeg = fromBase64(
  '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0' +
  'Hyc5PTgyPC4zNDL/wAALCAACAAMBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAABf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AWf/Z'
);
const invalidBytes = new Uint8Array([1, 2, 3]);

async function makePdf(...widths: number[]) {
  const pdf = await PDFDocument.create();
  for (const width of widths) pdf.addPage([width, 50]);
  return pdf.save();
}

function pageOperators(page: PDFPage) {
  const contents = page.node.Contents();
  expect(contents).toBeInstanceOf(PDFArray);
  if (!(contents instanceof PDFArray)) throw new Error('Expected an array of PDF content streams.');
  return contents.asArray().map((ref) => {
    const stream = page.doc.context.lookup(ref);
    if (!(stream instanceof PDFRawStream)) throw new Error('Expected a PDF content stream.');
    return new TextDecoder().decode(decodePDFRawStream(stream).decode());
  }).join('\n');
}

function mockCanvas() {
  const toBlob = vi.fn((callback: BlobCallback) => callback(new Blob([png], { type: 'image/png' })));
  const canvas = { width: 0, height: 0, toBlob };
  const context = {
    canvas,
    drawImage: vi.fn(),
    translate: vi.fn(),
    rotate: vi.fn(),
    fillText: vi.fn(),
    fillStyle: '',
    font: '',
    textAlign: '',
    textBaseline: ''
  };
  vi.stubGlobal('document', { createElement: vi.fn(() => Object.assign(canvas, { getContext: () => context })) });
  return context;
}

afterEach(() => vi.unstubAllGlobals());

describe('inspectPdf', () => {
  it('counts pages in a real PDF', async () => {
    await expect(inspectPdf(await makePdf(40, 50, 60))).resolves.toEqual({ pageCount: 3 });
  });

  it('rejects invalid PDF data', async () => {
    await expect(inspectPdf(invalidBytes)).rejects.toThrow();
  });
});

describe('mergePdfs', () => {
  it('preserves input order and each source page order', async () => {
    const bytes = await mergePdfs([
      { name: 'first.pdf', bytes: await makePdf(90, 80) },
      { name: 'second.pdf', bytes: await makePdf(70, 60) }
    ]);
    const pdf = await PDFDocument.load(bytes);
    expect(pdf.getPages().map((page) => page.getWidth())).toEqual([90, 80, 70, 60]);
  });

  it('rejects an empty input list', async () => {
    await expect(mergePdfs([])).rejects.toThrow(/at least one PDF/i);
  });

  it('names the file that could not be loaded', async () => {
    await expect(mergePdfs([
      { name: 'valid.pdf', bytes: await makePdf(40) },
      { name: 'broken.pdf', bytes: invalidBytes }
    ])).rejects.toThrow(/could not load.*broken\.pdf/i);
  });
});

describe('parsePageRange', () => {
  it('parses singleton pages and inclusive ranges', () => {
    expect(parsePageRange('1-3, 5, 8-10', 10)).toEqual([1, 2, 3, 5, 8, 9, 10]);
    expect(parsePageRange('1-1', 1)).toEqual([1]);
  });

  it('deduplicates overlapping ranges while preserving first-seen order', () => {
    expect(parsePageRange('5,3-6,2,5,1-3', 6)).toEqual([5, 3, 4, 6, 2, 1]);
  });

  it('accepts whitespace around commas and range separators', () => {
    expect(parsePageRange(' \t 4 - 6 ,\n 1 , 3 ', 6)).toEqual([4, 5, 6, 1, 3]);
  });

  it('rejects reversed ranges', () => {
    expect(() => parsePageRange('5-2', 6)).toThrow(/reversed/i);
  });

  it.each(['0', '-1', '7', '2-7', '0-2', '999999999999999999999'])('rejects out-of-bounds expression %j', (expr) => {
    expect(() => parsePageRange(expr, 6)).toThrow(/out of bounds/i);
  });

  it.each(['foo', '1.5', '1e0', '1 2', '1-', '1-2-3', '1,,2', ',1', '1,'])('rejects malformed expression %j', (expr) => {
    expect(() => parsePageRange(expr, 6)).toThrow(/invalid page range token/i);
  });

  it.each(['', ' \t '])('rejects empty expression %j', (expr) => {
    expect(() => parsePageRange(expr, 6)).toThrow(/empty/i);
  });
});

describe('splitPdf', () => {
  it('copies the selected pages in the requested order without duplicates', async () => {
    const bytes = await splitPdf(await makePdf(10, 20, 30, 40, 50), '5, 2-3, 2, 1');
    const pdf = await PDFDocument.load(bytes);
    expect(pdf.getPages().map((page) => page.getWidth())).toEqual([50, 20, 30, 10]);
  });

  it('validates ranges against the actual PDF page count', async () => {
    await expect(splitPdf(await makePdf(40, 50), '1-3')).rejects.toThrow(/out of bounds/i);
  });
});

describe('imagesToPdf', () => {
  it('embeds PNG and JPEG at full size with one page per image', async () => {
    const bytes = await imagesToPdf([
      { name: 'square.png', bytes: png, mimeType: 'image/png' },
      { name: 'wide.jpg', bytes: jpeg, mimeType: 'image/jpeg' }
    ]);
    const pages = (await PDFDocument.load(bytes)).getPages();
    expect(pages.map((page) => page.getSize())).toEqual([{ width: 2, height: 2 }, { width: 3, height: 2 }]);
    for (const page of pages) {
      const operators = pageOperators(page);
      expect(operators).toContain('1 0 0 1 0 0 cm');
      expect(operators).toContain(`${page.getWidth()} 0 0 ${page.getHeight()} 0 0 cm`);
      expect(operators).toMatch(/\/Image-\d+ Do/);
    }
  });

  it('rejects an empty image list', async () => {
    await expect(imagesToPdf([])).rejects.toThrow(/at least one image/i);
  });

  it('names the image and the DOM Canvas requirement when conversion is unavailable', async () => {
    vi.stubGlobal('document', undefined);
    await expect(imagesToPdf([{ name: 'input.webp', bytes: invalidBytes, mimeType: 'image/webp' }]))
      .rejects.toThrow(/input\.webp.*DOM Canvas/i);
  });

  it('passes non-native image formats through bitmap decoding and PNG encoding', async () => {
    const context = mockCanvas();
    const bitmap = { width: 2, height: 2, close: vi.fn() };
    const createBitmap = vi.fn(async (_source: Blob) => bitmap);
    vi.stubGlobal('createImageBitmap', createBitmap);

    const bytes = await imagesToPdf([{ name: 'input.webp', bytes: invalidBytes, mimeType: 'image/webp' }]);
    expect(createBitmap.mock.calls[0][0].type).toBe('image/webp');
    expect(context.drawImage).toHaveBeenCalledWith(bitmap, 0, 0);
    expect(bitmap.close).toHaveBeenCalledOnce();
    expect(context.canvas).toMatchObject({ width: 2, height: 2 });
    expect(context.canvas.toBlob).toHaveBeenCalledWith(expect.any(Function), 'image/png');
    expect((await PDFDocument.load(bytes)).getPage(0).getSize()).toEqual({ width: 2, height: 2 });
  });
});

describe('watermarkPdfWithPng', () => {
  it('centers a scaled watermark on every page and sets its opacity', async () => {
    const bytes = await watermarkPdfWithPng(await makePdf(40, 60), png, { opacity: 0.35, scale: 3, tiled: false });
    const pages = (await PDFDocument.load(bytes)).getPages();
    expect(pages.map((page) => page.getSize())).toEqual([{ width: 40, height: 50 }, { width: 60, height: 50 }]);
    for (const page of pages) {
      const operators = pageOperators(page);
      expect(operators.match(/\bDo\b/g)).toHaveLength(1);
      expect(operators).toContain(`1 0 0 1 ${(page.getWidth() - 6) / 2} 22 cm`);
      expect(operators).toContain('6 0 0 6 0 0 cm');
      const states = page.node.Resources()?.lookup(PDFName.of('ExtGState'), PDFDict);
      expect(states?.entries().map(([, state]) =>
        page.doc.context.lookup(state, PDFDict).lookup(PDFName.of('ca'), PDFNumber).asNumber()
      )).toEqual([0.35]);
    }
  });

  it('tiles by default with distinct horizontal and vertical positions', async () => {
    const bytes = await watermarkPdfWithPng(await makePdf(50, 60), png, { opacity: 1, scale: 2 });
    for (const page of (await PDFDocument.load(bytes)).getPages()) {
      const operators = pageOperators(page);
      const positions = [...operators.matchAll(/^1 0 0 1 (\d+) (\d+) cm$/gm)];
      expect(operators.match(/\bDo\b/g)?.length).toBeGreaterThan(1);
      expect(new Set(positions.map((position) => position[1])).size).toBeGreaterThan(1);
      expect(new Set(positions.map((position) => position[2])).size).toBeGreaterThan(1);
    }
  });

  it('rejects invalid scale and opacity', async () => {
    const pdf = await makePdf(40);
    await expect(watermarkPdfWithPng(pdf, png, { opacity: 1, scale: 0 })).rejects.toThrow(/scale/i);
    await expect(watermarkPdfWithPng(pdf, png, { opacity: 1.1, scale: 1 })).rejects.toThrow(/opacity/i);
  });
});

describe('renderWatermarkTilePng', () => {
  it('draws rotated CJK text through Canvas and returns PNG bytes', async () => {
    const context = mockCanvas();
    const bytes = await renderWatermarkTilePng('机密', {
      width: 200, height: 100, angleDeg: -45, color: '#a12345', fontSize: 24
    });
    expect(context.canvas).toMatchObject({ width: 200, height: 100 });
    expect(context.translate).toHaveBeenCalledWith(100, 50);
    expect(context.rotate).toHaveBeenCalledWith(-Math.PI / 4);
    expect(context.fillText).toHaveBeenCalledWith('机密', 0, 0, 170);
    expect(context.fillStyle).toBe('#a12345');
    expect(context.font).toContain('24px');
    expect(bytes).toEqual(png);
  });

  it('reports when browser DOM Canvas is unavailable', async () => {
    vi.stubGlobal('document', undefined);
    await expect(renderWatermarkTilePng('机密')).rejects.toThrow(/DOM Canvas/i);
  });
});
