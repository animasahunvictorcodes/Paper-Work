/**
 * Integration Test Suite with Fixture Corpus & Hostile Fuzzing (Requirement P5.1)
 *
 * Runs comprehensive end-to-end integration checks against the 10-fixture corpus:
 * - Rotated pages (0, 90, 180, 270)
 * - CropBox offset
 * - Digitally signed PDF (/ByteRange and /Sig detection)
 * - Interactive form fields (/AcroForm)
 * - Scanned/image-only documents
 * - Huge page dimensions (10,000 x 10,000 pt canvas clamping)
 * - Non-Latin scripts (Arabic, Hebrew, Japanese, Cyrillic)
 * - High-density annotation load (100+ annotations)
 * - Hostile corrupt/truncated file fuzzing (must never crash or hang)
 */

import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import { PDFDocument } from 'pdf-lib';
import { FileValidator } from '../services/fileValidator';
import { pdfRenderer } from '../services/pdfRenderer';

const fixturesDir = path.resolve(__dirname, '../../test-fixtures');

describe('P5.1: Fixture Corpus Integration & Hostile File Hardening', () => {
  it('P5.1a: Rotated pages (0°, 90°, 180°, 270°) load with correct orientation and dimensions', async () => {
    const fileBytes = fs.readFileSync(path.join(fixturesDir, 'rotated.pdf'));
    const doc = await pdfjsLib.getDocument({ data: new Uint8Array(fileBytes) }).promise;

    expect(doc.numPages).toBe(4);
    const p1 = await doc.getPage(1);
    const p2 = await doc.getPage(2);
    const p3 = await doc.getPage(3);
    const p4 = await doc.getPage(4);

    expect(p1.rotate).toBe(0);
    expect(p2.rotate).toBe(90);
    expect(p3.rotate).toBe(180);
    expect(p4.rotate).toBe(270);
  });

  it('P5.1b: CropBox offset [50, 50, 450, 650] is parsed and respected by viewport', async () => {
    const fileBytes = fs.readFileSync(path.join(fixturesDir, 'cropbox.pdf'));
    const doc = await pdfjsLib.getDocument({ data: new Uint8Array(fileBytes) }).promise;
    const page = await doc.getPage(1);

    const viewport = page.getViewport({ scale: 1.0 });
    // CropBox width: 450 - 50 = 400; height: 650 - 50 = 600
    expect(viewport.width).toBe(400);
    expect(viewport.height).toBe(600);
  });

  it('P5.1c: Digitally signed PDF triggers signature detection and warning', async () => {
    const fileBytes = fs.readFileSync(path.join(fixturesDir, 'signed.pdf'));
    const magic = FileValidator.validatePdfMagicBytes(new Uint8Array(fileBytes));
    expect(magic.isValid).toBe(true);

    const inspection = FileValidator.inspectPdfFeatures(new Uint8Array(fileBytes));
    expect(inspection.isDigitallySigned).toBe(true);
    expect(inspection.warnings.some((w) => w.toLowerCase().includes('digital signature'))).toBe(true);
  });

  it('P5.1d: Interactive AcroForm fields are parsed without crash', async () => {
    const fileBytes = fs.readFileSync(path.join(fixturesDir, 'forms.pdf'));
    const pdfDoc = await PDFDocument.load(fileBytes);
    const form = pdfDoc.getForm();
    const fields = form.getFields();

    expect(fields.length).toBeGreaterThan(0);
    expect(fields[0].getName()).toBe('applicant_name');
  });

  it('P5.1e: Scanned / image-only PDF validates cleanly', async () => {
    const fileBytes = fs.readFileSync(path.join(fixturesDir, 'scanned.pdf'));
    const magic = FileValidator.validatePdfMagicBytes(new Uint8Array(fileBytes));
    expect(magic.isValid).toBe(true);

    const doc = await pdfjsLib.getDocument({ data: new Uint8Array(fileBytes) }).promise;
    expect(doc.numPages).toBe(1);
  });

  it('P5.1f: Huge page (10,000 x 10,000 pt) clamped to <= 16M pixels', async () => {
    const fileBytes = fs.readFileSync(path.join(fixturesDir, 'huge_page.pdf'));
    const doc = await pdfjsLib.getDocument({ data: new Uint8Array(fileBytes) }).promise;
    const page = await doc.getPage(1);

    const maxPixels = 16_000_000;
    const rawViewport = page.getViewport({ scale: 1.0 });
    const rawPixels = rawViewport.width * rawViewport.height; // 100,000,000 pixels

    expect(rawPixels).toBeGreaterThan(maxPixels);

    const clampFactor = Math.sqrt(maxPixels / rawPixels);
    const clampedScale = Math.max(0.4, 1.0 * clampFactor);
    const clampedViewport = page.getViewport({ scale: clampedScale });

    expect(clampedViewport.width * clampedViewport.height).toBeLessThanOrEqual(maxPixels);
  });

  it('P5.1g: Non-Latin scripts (Arabic, Hebrew, Japanese, Cyrillic) preserve Unicode metadata', async () => {
    const fileBytes = fs.readFileSync(path.join(fixturesDir, 'non_latin.pdf'));
    const pdfDoc = await PDFDocument.load(fileBytes);
    const title = pdfDoc.getTitle();

    expect(title).toBeDefined();
    expect(title).toContain('مرحبا');
    expect(title).toContain('שלום');
    expect(title).toContain('日本語');
    expect(title).toContain('Тест');
  });

  it('P5.1h: High-density annotation load (100+ annotations) extracts cleanly', async () => {
    const fileBytes = fs.readFileSync(path.join(fixturesDir, 'many_annotations.pdf'));
    const doc = await pdfjsLib.getDocument({ data: new Uint8Array(fileBytes) }).promise;
    const annos = await pdfRenderer.extractExistingAnnotations(doc, 1, 1.0, 0);

    expect(annos.supported.length).toBe(100);
    expect(annos.supported[0].type).toBe('rect');
  });

  it('P5.1i: Fuzzing - Corrupt and truncated file safely rejected by PDF parser', async () => {
    const fileBytes = fs.readFileSync(path.join(fixturesDir, 'corrupt_truncated.pdf'));
    // Header might pass magic byte check (it has %PDF-), but parser must catch truncation gracefully
    let threwError = false;
    try {
      await pdfjsLib.getDocument({ data: new Uint8Array(fileBytes) }).promise;
    } catch (err: any) {
      threwError = true;
      expect(err).toBeDefined();
    }
    expect(threwError).toBe(true);
  });

  it('P5.1j: Fuzzing - Random binary junk safely rejected by magic-byte check', async () => {
    const fileBytes = fs.readFileSync(path.join(fixturesDir, 'corrupt_garbage.bin'));
    const magic = FileValidator.validatePdfMagicBytes(new Uint8Array(fileBytes));

    expect(magic.isValid).toBe(false);
    expect(magic.error).toContain('%PDF-');
  });
});
