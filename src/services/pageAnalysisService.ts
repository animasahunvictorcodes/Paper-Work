import { PDFDocument } from 'pdf-lib';
import { PageItem } from '../store/editorStore';
import { pdfRenderer } from './pdfRenderer';

/**
 * Parses a human page-range expression (e.g. "1-3, 5, 8-10") into deduplicated 0-based indices.
 */
export function parsePageRangeExpression(rangeStr: string, totalPages: number): number[] {
  const parts = rangeStr.split(',').map((s) => s.trim()).filter(Boolean);
  const selected: number[] = [];
  const seen = new Set<number>();

  const pushIdx = (idx: number) => {
    if (idx >= 0 && idx < totalPages && !seen.has(idx)) {
      seen.add(idx);
      selected.push(idx);
    }
  };

  for (const part of parts) {
    if (part.includes('-')) {
      const [startStr, endStr] = part.split('-');
      const start = Math.max(1, Number(startStr.trim()));
      const end = Math.min(totalPages, Number(endStr.trim()));
      if (!Number.isNaN(start) && !Number.isNaN(end) && start <= end) {
        for (let p = start; p <= end; p++) {
          pushIdx(p - 1);
        }
      }
    } else {
      const p = Number(part);
      if (!Number.isNaN(p)) {
        pushIdx(p - 1);
      }
    }
  }

  return selected;
}

export async function createBlankPdfPageBytes(
  widthPt = 595.28,
  heightPt = 841.89
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.addPage([widthPt, heightPt]);
  return doc.save();
}

export async function resolveBlankPageDimensions(
  preset: 'match' | 'a4' | 'letter',
  sourceDocs: Record<string, Uint8Array>,
  referencePage?: PageItem
): Promise<{ width: number; height: number }> {
  if (preset === 'a4') return { width: 595.28, height: 841.89 };
  if (preset === 'letter') return { width: 612, height: 792 };

  if (referencePage) {
    const bytes = sourceDocs[referencePage.sourceDocId];
    if (bytes) {
      try {
        const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
        const page = doc.getPage(referencePage.sourcePageIndex);
        if (page) {
          const { width, height } = page.getSize();
          const rot = ((referencePage.rotation % 360) + 360) % 360;
          return rot === 90 || rot === 270
            ? { width: height, height: width }
            : { width, height };
        }
      } catch {
        // Fallback to A4 portrait below
      }
    }
  }

  return { width: 595.28, height: 841.89 };
}

/**
 * Scans rendered page luminance and text layers to locate nearly empty / blank scanned pages.
 */
export async function findBlankPageIndices(
  sourceDocs: Record<string, Uint8Array>,
  pages: PageItem[]
): Promise<number[]> {
  const blankIndices: number[] = [];

  for (let i = 0; i < pages.length; i++) {
    const p = pages[i];
    const bytes = sourceDocs[p.sourceDocId];
    if (!bytes) continue;

    try {
      const proxy = await pdfRenderer.loadDocument(bytes, p.sourceDocId);
      const textItems = await pdfRenderer.extractTextLayer(
        proxy,
        p.sourcePageIndex + 1,
        1.0,
        p.rotation
      );
      const hasText = textItems.some((item) => item.str.trim().length > 0);
      if (hasText) continue;

      const offCanvas = document.createElement('canvas');
      await pdfRenderer.renderPageToCanvas(
        proxy,
        p.sourcePageIndex + 1,
        offCanvas,
        0.25,
        p.rotation
      );

      const ctx = offCanvas.getContext('2d');
      if (ctx && offCanvas.width > 0 && offCanvas.height > 0) {
        const img = ctx.getImageData(0, 0, offCanvas.width, offCanvas.height).data;
        let nonWhiteCount = 0;
        let sampled = 0;
        for (let k = 0; k < img.length; k += 16) {
          sampled++;
          if (img[k] < 240 || img[k + 1] < 240 || img[k + 2] < 240) {
            nonWhiteCount++;
          }
        }
        const ratio = sampled > 0 ? nonWhiteCount / sampled : 0;
        if (ratio < 0.004) {
          blankIndices.push(i);
        }
      }
      offCanvas.width = 0;
      offCanvas.height = 0;
    } catch {
      // Skip pages that cannot be sampled safely
    }
  }

  return blankIndices;
}
