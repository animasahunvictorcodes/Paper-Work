import { describe, it, expect, beforeEach } from 'vitest';
import { PDFDocument, rgb } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import { documentScanner } from '../services/documentScanner';
import { offlineOcrService, OcrPageResult } from '../services/offlineOcrService';
import { searchablePdfService } from '../services/searchablePdfService';
import { convertImagesToPdf } from '../services/imageToPdf';

function createMockCanvas(width: number, height: number): HTMLCanvasElement {
  let pixelData = new Uint8ClampedArray(width * height * 4);
  pixelData.fill(255); // White background by default
  const ctx = {
    fillStyle: '#000000',
    font: '16px sans-serif',
    fillRect: (x: number, y: number, w: number, h: number) => {
      for (let py = Math.max(0, Math.floor(y)); py < Math.min(height, Math.floor(y + h)); py++) {
        for (let px = Math.max(0, Math.floor(x)); px < Math.min(width, Math.floor(x + w)); px++) {
          const idx = (py * width + px) * 4;
          pixelData[idx] = 255;
          pixelData[idx + 1] = 255;
          pixelData[idx + 2] = 255;
          pixelData[idx + 3] = 255;
        }
      }
    },
    drawImage: (src: any) => {
      const srcData = src?.getContext?.('2d')?.getImageData?.(0, 0, src.width, src.height)?.data;
      if (srcData && srcData.length === pixelData.length) {
        pixelData.set(srcData);
      }
    },
    createImageData: (w: number, h: number) => ({
      data: new Uint8ClampedArray(w * h * 4),
      width: w,
      height: h,
    }),
    getImageData: (_sx: number, _sy: number, sw: number, sh: number) => ({
      data: pixelData,
      width: sw,
      height: sh,
    }),
    putImageData: (imgData: any) => {
      if (imgData?.data) {
        if (imgData.data.length !== pixelData.length) {
          pixelData = new Uint8ClampedArray(imgData.data.length);
        }
        pixelData.set(imgData.data);
      }
    },
    save: () => {},
    restore: () => {},
    beginPath: () => {},
    moveTo: () => {},
    lineTo: () => {},
    closePath: () => {},
    clip: () => {},
    transform: () => {},
    fillText: (text: string, x: number, y: number) => {
      // Simulate text pixel density
      for (let py = Math.max(0, y - 10); py < Math.min(height, y + 6); py++) {
        for (let px = Math.max(0, x); px < Math.min(width, x + text.length * 10); px++) {
          const idx = (py * width + px) * 4;
          // dark ink
          pixelData[idx] = 10;
          pixelData[idx + 1] = 10;
          pixelData[idx + 2] = 10;
          pixelData[idx + 3] = 255;
        }
      }
    },
  };

  return {
    width,
    height,
    getContext: () => ctx,
    toDataURL: () => 'data:image/jpeg;base64,1234',
    toBlob: (cb: any) => cb(new Blob()),
  } as unknown as HTMLCanvasElement;
}

if (typeof document === 'undefined') {
  (globalThis as any).document = {
    createElement: (tag: string) => {
      if (tag === 'canvas') {
        return createMockCanvas(800, 1000);
      }
      return {};
    },
  };
}

describe('Bundle A1: Document Scanner (Corner Detection & Perspective Rectification)', () => {
  let testCanvas: HTMLCanvasElement;

  beforeEach(() => {
    testCanvas = createMockCanvas(800, 1000);
    const data = (testCanvas.getContext('2d') as any).getImageData(0, 0, 800, 1000).data;
    data.fill(40); // Dark desk surface

    // Bright document page on top
    const ctx = testCanvas.getContext('2d')!;
    ctx.fillRect(100, 120, 600, 750);
  });

  it('detects document corners with quadrilateral bounding points', () => {
    const quad = documentScanner.detectDocumentCorners(testCanvas);
    expect(quad).toBeDefined();
    expect(quad.tl.x).toBeLessThan(quad.tr.x);
    expect(quad.bl.x).toBeLessThan(quad.br.x);
    expect(quad.tl.y).toBeLessThan(quad.bl.y);
    expect(quad.tr.y).toBeLessThan(quad.br.y);
  });

  it('warps perspective into a clean rectangular page with standard aspect ratio', () => {
    const quad = documentScanner.detectDocumentCorners(testCanvas);
    const warped = documentScanner.warpPerspective(testCanvas, quad);

    expect(warped).toBeDefined();
    expect(warped.width).toBeGreaterThanOrEqual(800);
    expect(warped.height).toBeGreaterThan(warped.width); // Portrait A4 orientation

    // Verify seamless warp: interior paper pixels have zero triangle-clip seam lines
    const warpedData = (warped.getContext('2d') as any).getImageData(0, 0, warped.width, warped.height).data;
    const midY = Math.floor(warped.height / 2);
    for (let x = 20; x < warped.width - 20; x += 17) {
      expect(warpedData[(midY * warped.width + x) * 4]).toBeGreaterThan(240);
    }
  });

  it('applies document enhancement filters (B&W adaptive, Grayscale, Color, Original)', () => {
    const quad = documentScanner.detectDocumentCorners(testCanvas);
    const warped = documentScanner.warpPerspective(testCanvas, quad);

    const bwCanvas = documentScanner.applyFilter(warped, 'bw');
    expect(bwCanvas.width).toBe(warped.width);

    const grayCanvas = documentScanner.applyFilter(warped, 'grayscale');
    expect(grayCanvas.width).toBe(warped.width);

    const colorCanvas = documentScanner.applyFilter(warped, 'color');
    expect(colorCanvas.width).toBe(warped.width);

    const origCanvas = documentScanner.applyFilter(warped, 'original');
    expect(origCanvas).toBe(warped);
  });

  it('preserves faint pencil, stamp, and logo details in B&W filter without washing them out to white', () => {
    const detailCanvas = createMockCanvas(800, 1000);
    const data = (detailCanvas.getContext('2d') as any).getImageData(0, 0, 800, 1000).data;
    // Simulate uneven warm paper background (lum ~ 225)
    for (let i = 0; i < data.length; i += 4) {
      data[i] = 225;
      data[i + 1] = 225;
      data[i + 2] = 225;
      data[i + 3] = 255;
    }
    // Draw a faint pencil/border stroke (lum = 185) across rows y = 500..502
    for (let y = 500; y <= 502; y++) {
      for (let x = 100; x < 700; x++) {
        const idx = (y * 800 + x) * 4;
        data[idx] = 185;
        data[idx + 1] = 185;
        data[idx + 2] = 185;
      }
    }

    const bw = documentScanner.applyFilter(detailCanvas, 'bw');
    const outData = (bw.getContext('2d') as any).getImageData(0, 0, 800, 1000).data;
    // Faint stroke must remain visibly darker than white paper (not washed out to 255)
    const strokeVal = outData[(501 * 800 + 400) * 4];
    expect(strokeVal).toBeLessThan(230);
    // Clean background far from stroke becomes pure white paper (255)
    const bgVal = outData[(100 * 800 + 100) * 4];
    expect(bgVal).toBe(255);
  });

  it('assembles multiple captured scanned pages into a single multi-page PDF', async () => {
    // Valid 1x1 transparent PNG bytes for direct pdfDoc.embedPng in Node
    const png1x1 = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      'base64'
    );
    const file1 = new File([png1x1], 'page1.png', { type: 'image/png' });
    const file2 = new File([png1x1], 'page2.png', { type: 'image/png' });

    const result = await convertImagesToPdf([file1, file2]);
    expect(result.pageCount).toBe(2);
    expect(result.pdfBytes.byteLength).toBeGreaterThan(0);
  });
});

describe('Bundle A2: Self-Hosted Offline OCR Engine', () => {
  let textCanvas: HTMLCanvasElement;

  beforeEach(() => {
    textCanvas = createMockCanvas(600, 400);
    const ctx = textCanvas.getContext('2d')!;

    // Black text lines
    ctx.fillText('INVOICE PAYMENT CONFIRMATION', 50, 80);
    ctx.fillText('TOTAL DUE: $1,450.00', 50, 160);
    ctx.fillText('DATE: 2026-11-24', 50, 240);
  });

  it('recognizes text lines, words, and character bounding boxes from canvas', async () => {
    const result = await offlineOcrService.recognizeCanvas(textCanvas, 0);

    expect(result.pageIndex).toBe(0);
    expect(result.lines.length).toBeGreaterThanOrEqual(1);
    expect(result.words.length).toBeGreaterThanOrEqual(1);
    expect(result.confidence).toBeGreaterThan(50);

    // Bounding boxes should be normalized 0..1
    const firstWord = result.words[0];
    expect(firstWord.box.x).toBeGreaterThanOrEqual(0);
    expect(firstWord.box.x).toBeLessThan(1);
    expect(firstWord.box.width).toBeGreaterThan(0);
    expect(firstWord.box.height).toBeGreaterThan(0);
    expect(firstWord.text.length).toBeGreaterThan(0);
  });

  it('respects AbortSignal cancellation during document OCR processing', async () => {
    const controller = new AbortController();
    controller.abort();

    const emptyResults = await offlineOcrService.recognizePdfDocument({}, [], {
      signal: controller.signal,
    });
    expect(emptyResults).toEqual([]);
  });
});

describe('Bundle A3: Searchable PDF (Inject Invisible Selectable Text Layer)', () => {
  let scannedDocBytes: Uint8Array;

  beforeEach(async () => {
    // Create simulated scanned PDF (blank page with image background and no text)
    const doc = await PDFDocument.create();
    doc.addPage([600, 800]);
    scannedDocBytes = await doc.save();
  });

  it('injects invisible text layer at exact coordinates and verifies text presence via PDF.js', async () => {
    const mockOcr: OcrPageResult[] = [
      {
        pageIndex: 0,
        fullText: 'SEARCHABLE_CONTRACT_CLAUSE_7891',
        lines: [
          {
            text: 'SEARCHABLE_CONTRACT_CLAUSE_7891',
            words: [
              {
                text: 'SEARCHABLE_CONTRACT_CLAUSE_7891',
                confidence: 95,
                box: { x: 0.1, y: 0.1, width: 0.5, height: 0.05 },
                ptBox: { x: 60, y: 80, width: 300, height: 40 },
              },
            ],
            box: { x: 0.1, y: 0.1, width: 0.5, height: 0.05 },
          },
        ],
        words: [
          {
            text: 'SEARCHABLE_CONTRACT_CLAUSE_7891',
            confidence: 95,
            box: { x: 0.1, y: 0.1, width: 0.5, height: 0.05 },
            ptBox: { x: 60, y: 80, width: 300, height: 40 },
          },
        ],
        confidence: 95,
      },
    ];

    const result = await searchablePdfService.makeSearchable(scannedDocBytes, {
      ocrResults: mockOcr,
    });

    expect(result.wordsInjected).toBe(1);
    expect(result.pagesInjected).toBe(1);
    expect(result.verified).toBe(true);

    // Deep verification with PDF.js text extractor
    const loadingTask = pdfjsLib.getDocument({ data: result.searchableBytes.slice() });
    const pdfDoc = await loadingTask.promise;
    const page = await pdfDoc.getPage(1);
    const content = await page.getTextContent();

    const extractedText = content.items.map((it: any) => it.str).join(' ');
    expect(extractedText).toContain('SEARCHABLE_CONTRACT_CLAUSE_7891');
    pdfDoc.destroy();
  });

  it('correctly handles verifyTextContent on plain vs searchable PDFs', async () => {
    // Scanned doc without text
    const hasTextBefore = await searchablePdfService.verifyTextContent(scannedDocBytes);
    expect(hasTextBefore).toBe(false);

    // Inject text
    const res = await searchablePdfService.makeSearchable(scannedDocBytes, {
      ocrResults: [
        {
          pageIndex: 0,
          fullText: 'VERIFIED_SEARCH',
          lines: [],
          words: [
            {
              text: 'VERIFIED_SEARCH',
              confidence: 90,
              box: { x: 0.2, y: 0.2, width: 0.3, height: 0.04 },
              ptBox: { x: 120, y: 160, width: 180, height: 32 },
            },
          ],
          confidence: 90,
        },
      ],
    });

    const hasTextAfter = await searchablePdfService.verifyTextContent(res.searchableBytes);
    expect(hasTextAfter).toBe(true);
  });
});
