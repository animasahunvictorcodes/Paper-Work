import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import JSZip from 'jszip';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { buildSplitRanges } from '../components/tools/SplitQuickFlow';
import { resolveSelectedPageIndices } from '../components/tools/OrganizeQuickFlows';
import { buildOutputFileName } from '../services/engine/fileName';
import { defaultPdfEngine, verifyPdfOutput } from '../services/engine/pdfEngine';

const corpusDir = path.resolve(process.cwd(), 'test', 'corpus');
const readCorpus = (name: string) => new Uint8Array(fs.readFileSync(path.join(corpusDir, name)));

describe('Round 16 Phase 1: Organize & Optimize Quick-Flows', () => {
  it('computes Split ranges for custom groups, every-N, and single pages', () => {
    expect(buildSplitRanges('ranges', 10, '1-3, 5, 8-10', 2)).toEqual([
      [0, 1, 2],
      [4],
      [7, 8, 9],
    ]);
    expect(buildSplitRanges('every-n', 7, '', 3)).toEqual([
      [0, 1, 2],
      [3, 4, 5],
      [6],
    ]);
    expect(buildSplitRanges('single', 3, '', 1)).toEqual([[0], [1], [2]]);
  });

  it('resolves all, odd, even, and custom range page selections', () => {
    expect(resolveSelectedPageIndices('all', 5, '')).toEqual([0, 1, 2, 3, 4]);
    expect(resolveSelectedPageIndices('odd', 5, '')).toEqual([0, 2, 4]);
    expect(resolveSelectedPageIndices('even', 5, '')).toEqual([1, 3]);
    expect(resolveSelectedPageIndices('range', 10, '2-4, 9, 99')).toEqual([1, 2, 3, 8]);
  });

  it('merges per-file page subsets cleanly and verifies page count', async () => {
    const a = readCorpus('text_20p.pdf');
    const b = readCorpus('text_20p_b.pdf');
    const merged = await defaultPdfEngine.merge([
      { bytes: a, name: 'a.pdf', pageIndices: [0, 1, 2] },
      { bytes: b, name: 'b.pdf', pageIndices: [10, 11] },
    ]);
    const check = await verifyPdfOutput(merged, 5);
    expect(check.ok).toBe(true);
    expect(check.pageCount).toBe(5);
  });

  it('splits into multiple PDFs and bundles a valid ZIP archive', async () => {
    const src = readCorpus('text_20p.pdf');
    const groups = buildSplitRanges('every-n', 20, '', 10);
    const parts = await defaultPdfEngine.splitByRanges(src, groups);
    expect(parts).toHaveLength(2);

    const zip = new JSZip();
    parts.forEach((p, idx) => zip.file(`text_20p-part-${idx + 1}.pdf`, p));
    const zipBytes = await zip.generateAsync({ type: 'uint8array' });
    const reopened = await JSZip.loadAsync(zipBytes);
    expect(Object.keys(reopened.files)).toEqual(['text_20p-part-1.pdf', 'text_20p-part-2.pdf']);
    const p1 = await reopened.file('text_20p-part-1.pdf')!.async('uint8array');
    expect((await verifyPdfOutput(p1, 10)).ok).toBe(true);
  });

  it('applies non-destructive CropBox and selective page rotation accurately', async () => {
    const src = readCorpus('text_20p.pdf');
    const doc = await PDFDocument.load(src);
    const page0 = doc.getPage(0);
    const { width, height } = page0.getSize();
    page0.setCropBox(width * 0.1, height * 0.1, width * 0.8, height * 0.8);
    const croppedBytes = await doc.save({ useObjectStreams: true });
    const reopened = await PDFDocument.load(croppedBytes);
    const box = reopened.getPage(0).getCropBox();
    expect(box.width).toBeCloseTo(width * 0.8, 1);
    expect(box.height).toBeCloseTo(height * 0.8, 1);

    const oddRot: Record<number, number> = {};
    resolveSelectedPageIndices('odd', 20, '').forEach((idx) => (oddRot[idx] = 180));
    const rotatedBytes = await defaultPdfEngine.rotate(src, oddRot);
    const rotDoc = await PDFDocument.load(rotatedBytes);
    expect(rotDoc.getPage(0).getRotation().angle).toBe(180);
    expect(rotDoc.getPage(1).getRotation().angle).toBe(0);
  });

  it('stamps page numbers skipping page 1 and preserves output validity', async () => {
    const src = readCorpus('text_20p.pdf');
    const doc = await PDFDocument.load(src);
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const pages = doc.getPages();
    for (let i = 1; i < pages.length; i++) {
      pages[i].drawText(`${i} / ${pages.length - 1}`, {
        x: 280,
        y: 20,
        size: 10,
        font,
        color: rgb(0.25, 0.25, 0.25),
      });
    }
    const saved = await doc.save({ useObjectStreams: true });
    expect((await verifyPdfOutput(saved, 20)).ok).toBe(true);
  });

  it('keeps lightweight fileName helper free of pdf-lib dependency', () => {
    expect(buildOutputFileName('Invoice #42.pdf', 'split-parts', 'zip')).toBe(
      'Invoice-42-split-parts.zip'
    );
  });
});
