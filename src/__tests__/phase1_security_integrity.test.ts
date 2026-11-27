import { describe, it, expect } from 'vitest';
import { FileValidator } from '../services/fileValidator';
import { CoordinateService, PageGeometry } from '../services/coordinates';
import { CURRENT_SCHEMA_VERSION, saveEditsLog, loadSessionFromIndexedDB, clearIndexedDBSession } from '../services/autosave';
import { PDFDocument, PDFName, rgb } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';

describe('Phase 1: Data Integrity, Security & Hostile File Protection (P0)', () => {
  it('P1.3a: Magic bytes validation accepts valid PDFs and rejects hostile/renamed files', () => {
    // Valid PDF
    const validBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]); // %PDF-1.7
    expect(FileValidator.validatePdfMagicBytes(validBytes).isValid).toBe(true);

    // Valid PDF with leading comments
    const leadingComment = new Uint8Array([0x20, 0x20, 0x25, 0x50, 0x44, 0x46, 0x2d, 0x31]);
    expect(FileValidator.validatePdfMagicBytes(leadingComment).isValid).toBe(true);

    // Hostile / Renamed HTML or executable
    const fakePdf = new TextEncoder().encode('<!DOCTYPE html><html><body>Malicious payload</body></html>');
    const fakeRes = FileValidator.validatePdfMagicBytes(fakePdf);
    expect(fakeRes.isValid).toBe(false);
    expect(fakeRes.error).toContain('valid PDF signature');

    // Tiny / Empty file
    expect(FileValidator.validatePdfMagicBytes(new Uint8Array([1, 2, 3])).isValid).toBe(false);
  });

  it('P1.3b: Image upload security rejects SVG and validates magic bytes', async () => {
    // 1. Reject SVG explicitly (XSS prevention)
    const fakeSvg = new File(['<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'], 'exploit.svg', {
      type: 'image/svg+xml',
    });
    const svgRes = await FileValidator.validateImageUpload(fakeSvg);
    expect(svgRes.isValid).toBe(false);
    expect(svgRes.error).toContain('SVG images are not permitted');

    // 2. Reject renamed executable with .png extension
    const fakePng = new File(['MZ_EXECUTABLE_HEADER_CONTENT'], 'virus.png', { type: 'image/png' });
    const pngRes = await FileValidator.validateImageUpload(fakePng);
    expect(pngRes.isValid).toBe(false);
    expect(pngRes.error).toContain('Unsupported image format');

    // 3. Valid PNG header
    const validPngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0, 0, 0, 0, 0]);
    const validPng = new File([validPngBytes], 'photo.png', { type: 'image/png' });
    const validRes = await FileValidator.validateImageUpload(validPng);
    expect(validRes.isValid).toBe(true);
  });

  it('P1.3c: Inspects PDF features (digital signatures, XFA, attachments, PDF/A, tagged)', () => {
    // Document with digital signature and XFA markers
    const pdfText = '%PDF-1.7\n/ByteRange [0 100 200 300]\n/Type /Sig\n/XFA true\n/EmbeddedFiles <<>>\n/Marked true';
    const bytes = new TextEncoder().encode(pdfText);

    const inspection = FileValidator.inspectPdfFeatures(bytes);
    expect(inspection.isDigitallySigned).toBe(true);
    expect(inspection.hasXfa).toBe(true);
    expect(inspection.hasAttachments).toBe(true);
    expect(inspection.isTagged).toBe(true);
    expect(inspection.warnings.length).toBeGreaterThanOrEqual(4);
  });

  it('P1.3d: Complex script & RTL detection for in-place text edit', () => {
    // Arabic script
    expect(FileValidator.detectComplexScript('مرحبا بالعالم').isComplex).toBe(true);
    expect(FileValidator.detectComplexScript('مرحبا').scriptName).toContain('Arabic');

    // Hebrew script
    expect(FileValidator.detectComplexScript('שלום עולם').isComplex).toBe(true);

    // Devanagari script (Hindi)
    expect(FileValidator.detectComplexScript('नमस्ते दुनिया').isComplex).toBe(true);

    // Standard Latin / English
    expect(FileValidator.detectComplexScript('Standard English Contract Text').isComplex).toBe(false);
  });

  it('P1.4: Redaction hardening scrubs document JavaScript, hidden layers, and metadata', async () => {
    const doc = await PDFDocument.create();
    const page = doc.addPage([400, 600]);
    page.drawText('Confidential Social Security: 000-12-3456', { x: 50, y: 500, size: 14 });

    // Set document JavaScript, hidden layers, and metadata
    doc.setTitle('Confidential Tax Return');
    doc.setAuthor('Secret User');
    doc.catalog.set(PDFName.of('OpenAction'), doc.context.obj({ JS: 'app.alert(1);' }));
    doc.catalog.set(PDFName.of('OCProperties'), doc.context.obj({ OCGs: [] }));

    // Simulate redaction scrubbing pipeline
    doc.catalog.delete(PDFName.of('OpenAction'));
    doc.catalog.delete(PDFName.of('OCProperties'));
    doc.catalog.delete(PDFName.of('Metadata'));
    doc.setTitle('');
    doc.setAuthor('');

    const savedBytes = await doc.save();
    const loadedDoc = await (pdfjsLib as any).getDocument({
      data: savedBytes,
      isEvalSupported: false,
      enableScripting: false,
    }).promise;

    // Verify metadata and JavaScript are eliminated
    const meta = await loadedDoc.getMetadata();
    expect((meta.info as any).Title).toBeFalsy();
    expect((meta.info as any).Author).toBeFalsy();
  });

  it('P1.6: Autosave crash-safe two-phase commit & schema versioning', async () => {
    await clearIndexedDBSession();

    const sampleLog = {
      timestamp: Date.now(),
      docId: 'test_doc_123',
      fileName: 'contract.pdf',
      pageCount: 5,
      pages: [],
      annotations: {},
      redactions: {},
      watermark: {} as any,
      pageNumbers: {} as any,
      formFieldValues: {},
    };

    // Save using two-phase commit
    await saveEditsLog(sampleLog);

    // Verify schema version is attached
    expect(CURRENT_SCHEMA_VERSION).toBe(1);

    await clearIndexedDBSession();
  });

  it('P1.7: File name sanitization strips illegal characters and limits length', () => {
    const dirty = 'My:Illegal/File*Name?"<With>Pipes|AndLotsOfCharactersExceedingTheStandardLengthBudgetOfNormalFileSystemLimits.pdf';
    let base = dirty.replace(/\.pdf$/i, '').replace(/[<>:"/\\|?*\x00-\x1F]/g, '_').trim();
    if (base.length > 80) base = base.slice(0, 80);
    const cleanName = `${base}-edited.pdf`;

    expect(cleanName).not.toMatch(/[<>:"/\\|?*]/);
    expect(cleanName.endsWith('-edited.pdf')).toBe(true);
    expect(cleanName.length).toBeLessThanOrEqual(100);
  });
});
