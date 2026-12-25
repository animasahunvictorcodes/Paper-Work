/**
 * Unified PdfEngine Abstraction (Round 16, A1 / A4 / A5).
 *
 * Provides structural PDF operations behind one testable interface.
 * Phase 0 decision: `pdf-lib` (MIT) is the active default engine because
 * no `qpdf-wasm` package is bundled and `pdf-lib` already meets Phase 0 speed
 * baselines with zero extra WASM download. A future self-hosted `qpdf-wasm`
 * adapter can plug into this exact interface and run the same contract tests.
 */

import { PDFDocument, degrees } from 'pdf-lib';
import { classifyPdfError } from './errorTaxonomy';

export interface EngineProgress {
  percent: number;
  stage: string;
}

export interface EngineCallOptions {
  signal?: AbortSignal;
  onProgress?: (progress: EngineProgress) => void;
}

export interface MergeInput {
  bytes: Uint8Array;
  name: string;
  pageIndices?: number[]; // 0-based subset; omit for all pages
}

export interface PdfCheckResult {
  valid: boolean;
  pageCount: number;
  encrypted: boolean;
  warnings: string[];
}

export interface VerificationResult {
  ok: boolean;
  pageCount: number;
  error?: string;
}

export interface PdfEngine {
  readonly id: string;
  merge(inputs: MergeInput[], options?: EngineCallOptions): Promise<Uint8Array>;
  extract(bytes: Uint8Array, pageIndices: number[], options?: EngineCallOptions): Promise<Uint8Array>;
  deletePages(bytes: Uint8Array, removeIndices: number[], options?: EngineCallOptions): Promise<Uint8Array>;
  rotate(bytes: Uint8Array, rotations: Record<number, number> | number, options?: EngineCallOptions): Promise<Uint8Array>;
  reorder(bytes: Uint8Array, order: number[], options?: EngineCallOptions): Promise<Uint8Array>;
  splitByRanges(
    bytes: Uint8Array,
    ranges: number[][],
    options?: EngineCallOptions
  ): Promise<Uint8Array[]>;
  flatten(bytes: Uint8Array, options?: EngineCallOptions): Promise<Uint8Array>;
  repair(bytes: Uint8Array, options?: EngineCallOptions): Promise<{ bytes: Uint8Array; recoveredPages: number; warnings: string[] }>;
  check(bytes: Uint8Array): Promise<PdfCheckResult>;
}

function assertNotAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    throw new Error('Operation cancelled');
  }
}

export class PdfLibEngine implements PdfEngine {
  readonly id = 'pdf-lib';

  async merge(inputs: MergeInput[], options?: EngineCallOptions): Promise<Uint8Array> {
    if (!inputs.length) {
      throw classifyPdfError(new Error('No input PDFs provided'));
    }

    const merged = await PDFDocument.create();
    const total = inputs.length;

    for (let i = 0; i < total; i++) {
      assertNotAborted(options?.signal);
      const item = inputs[i];
      options?.onProgress?.({
        percent: Math.round((i / total) * 85),
        stage: `Merging ${item.name} (${i + 1} of ${total})...`,
      });

      let src: PDFDocument;
      try {
        src = await PDFDocument.load(item.bytes, { updateMetadata: false });
      } catch (err) {
        throw classifyPdfError(err);
      }

      const indices =
        item.pageIndices && item.pageIndices.length > 0
          ? item.pageIndices.filter((idx) => idx >= 0 && idx < src.getPageCount())
          : src.getPageIndices();

      const copied = await merged.copyPages(src, indices);
      for (const page of copied) {
        merged.addPage(page);
      }
    }

    assertNotAborted(options?.signal);
    options?.onProgress?.({ percent: 92, stage: 'Saving merged PDF...' });
    return merged.save({ useObjectStreams: true });
  }

  async extract(bytes: Uint8Array, pageIndices: number[], options?: EngineCallOptions): Promise<Uint8Array> {
    assertNotAborted(options?.signal);
    options?.onProgress?.({ percent: 20, stage: 'Loading PDF...' });
    const src = await PDFDocument.load(bytes, { updateMetadata: false });
    const out = await PDFDocument.create();
    const valid = pageIndices.filter((idx) => idx >= 0 && idx < src.getPageCount());
    const copied = await out.copyPages(src, valid);
    copied.forEach((p) => out.addPage(p));
    assertNotAborted(options?.signal);
    options?.onProgress?.({ percent: 85, stage: 'Saving extracted pages...' });
    return out.save({ useObjectStreams: true });
  }

  async deletePages(bytes: Uint8Array, removeIndices: number[], options?: EngineCallOptions): Promise<Uint8Array> {
    assertNotAborted(options?.signal);
    options?.onProgress?.({ percent: 20, stage: 'Loading PDF...' });
    const doc = await PDFDocument.load(bytes, { updateMetadata: false });
    const uniqueDesc = Array.from(new Set(removeIndices))
      .filter((i) => i >= 0 && i < doc.getPageCount())
      .sort((a, b) => b - a);

    for (const idx of uniqueDesc) {
      doc.removePage(idx);
    }
    assertNotAborted(options?.signal);
    options?.onProgress?.({ percent: 85, stage: 'Saving PDF...' });
    return doc.save({ useObjectStreams: true });
  }

  async rotate(
    bytes: Uint8Array,
    rotations: Record<number, number> | number,
    options?: EngineCallOptions
  ): Promise<Uint8Array> {
    assertNotAborted(options?.signal);
    options?.onProgress?.({ percent: 25, stage: 'Loading PDF...' });
    const doc = await PDFDocument.load(bytes, { updateMetadata: false });
    const pages = doc.getPages();
    for (let i = 0; i < pages.length; i++) {
      const delta = typeof rotations === 'number' ? rotations : rotations[i] || 0;
      if (delta !== 0) {
        const cur = pages[i].getRotation().angle;
        pages[i].setRotation(degrees(((cur + delta) % 360 + 360) % 360));
      }
    }
    assertNotAborted(options?.signal);
    options?.onProgress?.({ percent: 85, stage: 'Saving rotated PDF...' });
    return doc.save({ useObjectStreams: true });
  }

  async reorder(bytes: Uint8Array, order: number[], options?: EngineCallOptions): Promise<Uint8Array> {
    return this.extract(bytes, order, options);
  }

  async splitByRanges(
    bytes: Uint8Array,
    ranges: number[][],
    options?: EngineCallOptions
  ): Promise<Uint8Array[]> {
    const src = await PDFDocument.load(bytes, { updateMetadata: false });
    const outputs: Uint8Array[] = [];
    for (let i = 0; i < ranges.length; i++) {
      assertNotAborted(options?.signal);
      options?.onProgress?.({
        percent: Math.round((i / Math.max(1, ranges.length)) * 90),
        stage: `Building part ${i + 1} of ${ranges.length}...`,
      });
      const valid = ranges[i].filter((idx) => idx >= 0 && idx < src.getPageCount());
      if (!valid.length) continue;
      const part = await PDFDocument.create();
      const copied = await part.copyPages(src, valid);
      copied.forEach((p) => part.addPage(p));
      outputs.push(await part.save({ useObjectStreams: true }));
    }
    return outputs;
  }

  async flatten(bytes: Uint8Array, options?: EngineCallOptions): Promise<Uint8Array> {
    assertNotAborted(options?.signal);
    options?.onProgress?.({ percent: 25, stage: 'Flattening forms...' });
    const doc = await PDFDocument.load(bytes, { updateMetadata: false });
    try {
      const form = doc.getForm();
      form.flatten();
    } catch {
      // No interactive form present
    }
    assertNotAborted(options?.signal);
    options?.onProgress?.({ percent: 85, stage: 'Saving flattened PDF...' });
    return doc.save({ useObjectStreams: true });
  }

  async repair(
    bytes: Uint8Array,
    options?: EngineCallOptions
  ): Promise<{ bytes: Uint8Array; recoveredPages: number; warnings: string[] }> {
    assertNotAborted(options?.signal);
    options?.onProgress?.({ percent: 20, stage: 'Attempting tolerant PDF load...' });
    const warnings: string[] = [];
    try {
      const src = await PDFDocument.load(bytes, {
        ignoreEncryption: true,
        updateMetadata: false,
      });
      const pageCount = src.getPageCount();
      const rebuilt = await PDFDocument.create();
      let recovered = 0;
      for (let i = 0; i < pageCount; i++) {
        try {
          const [p] = await rebuilt.copyPages(src, [i]);
          rebuilt.addPage(p);
          recovered++;
        } catch {
          warnings.push(`Page ${i + 1} could not be recovered.`);
        }
      }
      if (recovered === 0) {
        throw new Error('No readable pages found in this PDF.');
      }
      const saved = await rebuilt.save({ useObjectStreams: true });
      return { bytes: saved, recoveredPages: recovered, warnings };
    } catch (err) {
      throw classifyPdfError(err);
    }
  }

  async check(bytes: Uint8Array): Promise<PdfCheckResult> {
    const warnings: string[] = [];
    if (!bytes || bytes.byteLength < 5) {
      return { valid: false, pageCount: 0, encrypted: false, warnings: ['File is empty or too small.'] };
    }
    try {
      const doc = await PDFDocument.load(bytes, {
        ignoreEncryption: true,
        updateMetadata: false,
      });
      const encrypted = Boolean((doc as any).isEncrypted);
      if (encrypted) {
        warnings.push('Document is encrypted.');
      }
      return {
        valid: doc.getPageCount() > 0,
        pageCount: doc.getPageCount(),
        encrypted,
        warnings,
      };
    } catch (err) {
      return {
        valid: false,
        pageCount: 0,
        encrypted: false,
        warnings: [err instanceof Error ? err.message : String(err)],
      };
    }
  }
}

export async function verifyPdfOutput(
  bytes: Uint8Array,
  expectedPageCount?: number
): Promise<VerificationResult> {
  try {
    const reopened = await PDFDocument.load(bytes, {
      ignoreEncryption: true,
      updateMetadata: false,
    });
    const actualPages = reopened.getPageCount();
    if (actualPages <= 0) {
      return { ok: false, pageCount: 0, error: 'Output PDF contains zero pages.' };
    }
    if (typeof expectedPageCount === 'number' && actualPages !== expectedPageCount) {
      return {
        ok: false,
        pageCount: actualPages,
        error: `Expected ${expectedPageCount} pages, got ${actualPages}.`,
      };
    }
    return { ok: true, pageCount: actualPages };
  } catch (err) {
    return {
      ok: false,
      pageCount: 0,
      error: err instanceof Error ? err.message : 'Failed to reopen output PDF.',
    };
  }
}

export { buildOutputFileName } from './fileName';

export const defaultPdfEngine: PdfEngine = new PdfLibEngine();
