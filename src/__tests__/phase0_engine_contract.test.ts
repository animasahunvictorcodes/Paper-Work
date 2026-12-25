import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import {
  PdfLibEngine,
  verifyPdfOutput,
  buildOutputFileName,
} from '../services/engine/pdfEngine';
import { classifyPdfError, PdfOperationError } from '../services/engine/errorTaxonomy';
import { estimateOperationMemory } from '../services/engine/memoryBudgeter';

const corpusDir = path.resolve(process.cwd(), 'test', 'corpus');
const readCorpus = (name: string) => new Uint8Array(fs.readFileSync(path.join(corpusDir, name)));

describe('Round 16 Phase 0: PdfEngine Contract, Corpus & Core Layer', () => {
  const engine = new PdfLibEngine();

  it('merges two 20-page corpus PDFs into a verified 40-page PDF', async () => {
    const a = readCorpus('text_20p.pdf');
    const b = readCorpus('text_20p_b.pdf');
    const merged = await engine.merge([
      { bytes: a, name: 'text_20p.pdf' },
      { bytes: b, name: 'text_20p_b.pdf' },
    ]);
    const check = await verifyPdfOutput(merged, 40);
    expect(check.ok).toBe(true);
    expect(check.pageCount).toBe(40);
  });

  it('splits, extracts, deletes, rotates, and reorders pages accurately', async () => {
    const src = readCorpus('text_20p.pdf');

    const parts = await engine.splitByRanges(src, [
      [0, 1, 2, 3, 4],
      [5, 6, 7, 8, 9],
    ]);
    expect(parts).toHaveLength(2);
    expect((await verifyPdfOutput(parts[0], 5)).ok).toBe(true);
    expect((await verifyPdfOutput(parts[1], 5)).ok).toBe(true);

    const extracted = await engine.extract(src, [0, 4, 19]);
    expect((await verifyPdfOutput(extracted, 3)).ok).toBe(true);

    const deleted = await engine.deletePages(src, [0, 1, 2]);
    expect((await verifyPdfOutput(deleted, 17)).ok).toBe(true);

    const rotated = await engine.rotate(readCorpus('rotated.pdf'), 90);
    expect((await verifyPdfOutput(rotated, 4)).ok).toBe(true);

    const reordered = await engine.reorder(src, [19, 0, 1]);
    expect((await verifyPdfOutput(reordered, 3)).ok).toBe(true);
  });

  it('flattens AcroForm corpus fixture and preserves page count', async () => {
    const forms = readCorpus('forms.pdf');
    const flattened = await engine.flatten(forms);
    const check = await verifyPdfOutput(flattened, 1);
    expect(check.ok).toBe(true);
  });

  it('handles corrupt and non-PDF corpus files without crashing or hanging', async () => {
    for (const bad of ['corrupt_truncated.pdf', 'corrupt_bad_xref.pdf', 'corrupt_garbage.bin']) {
      const bytes = readCorpus(bad);
      const check = await engine.check(bytes);
      expect(check.valid).toBe(false);
      await expect(engine.repair(bytes)).rejects.toBeInstanceOf(PdfOperationError);
    }
  });

  it('classifies errors into the Round 16 error taxonomy', () => {
    expect(classifyPdfError(new Error('Operation cancelled')).category).toBe('user_input');
    expect(classifyPdfError(new Error('File is encrypted')).category).toBe('file_problem');
    expect(classifyPdfError(new Error('Out of memory')).category).toBe('device_limit');
    expect(classifyPdfError(new Error('Unexpected boom')).category).toBe('app_bug');
  });

  it('estimates memory budgets and flags oversize jobs', () => {
    const small = estimateOperationMemory('merge', 2 * 1024 * 1024);
    expect(small.allowed).toBe(true);
    expect(small.level).toBe('ok');

    const huge = estimateOperationMemory('compress', 300 * 1024 * 1024);
    expect(huge.allowed).toBe(false);
    expect(huge.level).toBe('block');
    expect(huge.warning).toBeTruthy();
  });

  it('sanitizes output filenames using {original}-{action}.pdf convention', () => {
    expect(buildOutputFileName('My Report (Final).pdf', 'merged')).toBe('My-Report-Final-merged.pdf');
    expect(buildOutputFileName('report.pdf', 'compressed')).toBe('report-compressed.pdf');
  });
});
