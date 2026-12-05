import { describe, it, expect, beforeEach } from 'vitest';
import { PDFDocument, PDFName, PDFDict, PDFArray, PDFString } from 'pdf-lib';
import {
  smartRedactService,
  buildRedactPattern,
  SMART_REDACT_MAX_MATCHES,
} from '../services/smartRedactService';
import { targetCompressService } from '../services/targetCompressService';
import { documentSanitizer } from '../services/documentSanitizer';

describe('Bundle B1: Smart Redact (Pattern Matching & Coordinates)', () => {
  it('builds RFC-compliant email regex that correctly extracts addresses', () => {
    const pattern = buildRedactPattern('email');
    const sample = 'Please email john.doe@example.com or support@sub.domain.co.uk for help.';
    const matches = Array.from(sample.matchAll(pattern)).map((m) => m[0]);
    expect(matches).toEqual(['john.doe@example.com', 'support@sub.domain.co.uk']);
  });

  it('builds phone number regex detecting international and standard formats', () => {
    const pattern = buildRedactPattern('phone');
    const sample = 'Call +1 (555) 234-5678 or 555-876-5432 or +44 20 7946 0912 today.';
    const matches = Array.from(sample.matchAll(pattern)).map((m) => m[0].trim());
    expect(matches.length).toBeGreaterThanOrEqual(2);
    expect(matches.some((m) => m.includes('555'))).toBe(true);
  });

  it('builds configurable long number regex respecting minDigits', () => {
    const pat8 = buildRedactPattern('longNumber', '', false, 8);
    const sample = 'Order 1234, Account 12345678, Card 1234-5678-9012-3456, Short 999';
    const matches8 = Array.from(sample.matchAll(pat8)).map((m) => m[0]);
    expect(matches8).toContain('12345678');
    expect(matches8).toContain('1234-5678-9012-3456');
    expect(matches8).not.toContain('1234');
    expect(matches8).not.toContain('999');

    const pat4 = buildRedactPattern('longNumber', '', false, 4);
    const matches4 = Array.from(sample.matchAll(pat4)).map((m) => m[0]);
    expect(matches4).toContain('1234');
  });

  it('builds date regex detecting ISO, numeric, and textual date representations', () => {
    const pattern = buildRedactPattern('date');
    const sample = 'Dates: 2024-05-18, 05/18/2024, May 18, 2024, and 18.05.2024.';
    const matches = Array.from(sample.matchAll(pattern)).map((m) => m[0]);
    expect(matches.length).toBeGreaterThanOrEqual(3);
    expect(matches).toContain('2024-05-18');
    expect(matches).toContain('May 18, 2024');
  });

  it('builds web URL regex detecting http, https, and www', () => {
    const pattern = buildRedactPattern('url');
    const sample = 'Visit https://paperwork.local/editor and www.example.org/terms for details.';
    const matches = Array.from(sample.matchAll(pattern)).map((m) => m[0]);
    expect(matches).toContain('https://paperwork.local/editor');
    expect(matches).toContain('www.example.org/terms');
  });

  it('escapes exact text searches safely and catches malformed custom regex', () => {
    const exact = buildRedactPattern('customText', 'Confidential (Do Not Copy)');
    const sample = 'Document is marked Confidential (Do Not Copy) on page 1';
    expect(exact.test(sample)).toBe(true);

    expect(() => buildRedactPattern('customRegex', '')).toThrow();
  });

  it('enforces 5000 match cap constant', () => {
    expect(SMART_REDACT_MAX_MATCHES).toBe(5000);
  });
});

describe('Bundle B2: Target-Size Compress & Pre-Flight Breakdown', () => {
  let samplePdfBytes: Uint8Array;

  beforeEach(async () => {
    const doc = await PDFDocument.create();
    const page = doc.addPage([600, 800]);
    page.drawText('Sample invoice content for testing target size compression.', {
      x: 50,
      y: 750,
      size: 14,
    });
    doc.setTitle('Compress Test Doc');
    samplePdfBytes = await doc.save();
  });

  it('analyzes PDF byte distribution into images, fonts, content, and metadata', async () => {
    const breakdown = await targetCompressService.analyzePdfSpace(samplePdfBytes);
    expect(breakdown.totalBytes).toBe(samplePdfBytes.byteLength);
    expect(breakdown.totalBytes).toBeGreaterThan(0);
    expect(typeof breakdown.fontPercent).toBe('number');
    expect(typeof breakdown.contentPercent).toBe('number');
    expect(typeof breakdown.metadataPercent).toBe('number');
    expect(breakdown.fontPercent + breakdown.contentPercent + breakdown.metadataPercent + breakdown.imagePercent).toBeLessThanOrEqual(105);
  });

  it('evaluates target size and honest flattening requirement when target is mathematically unreachable', async () => {
    // Target 50 bytes (impossible for any PDF without flattening/extreme rasterization)
    const result = await targetCompressService.compressToTarget(samplePdfBytes, {
      targetBytes: 50,
      allowFlattening: false,
    });

    expect(result.requiresFlatteningPrompt).toBe(true);
    expect(result.bestPossibleWithoutFlatteningBytes).toBeGreaterThan(50);
  });

  it('rejects physically impossible target sizes below minWithFlatteningBytes even when flattening is enabled', async () => {
    const breakdown = await targetCompressService.analyzePdfSpace(samplePdfBytes);
    expect(breakdown.pageCount).toBe(1);
    expect(breakdown.minWithFlatteningBytes).toBeGreaterThan(0);

    const result = await targetCompressService.compressToTarget(samplePdfBytes, {
      targetBytes: Math.max(1, breakdown.minWithFlatteningBytes - 1024),
      allowFlattening: true,
    });

    expect(result.success).toBe(false);
    expect(result.error).toContain('Target size is too small');
  });

  it('passes target compression when target is reachable via metadata and stream optimization', async () => {
    // Current size is ~1KB - target 500KB is easily reachable
    const result = await targetCompressService.compressToTarget(samplePdfBytes, {
      targetBytes: 500 * 1024,
      allowFlattening: false,
    });

    expect(result.success).toBe(true);
    expect(result.finalBytes).toBeLessThanOrEqual(500 * 1024);
  });

  it('verifies generated PDF output validity with PDF.js engine', async () => {
    const isValid = await targetCompressService.verifyPdf(samplePdfBytes);
    expect(isValid).toBe(true);

    const isCorrupt = await targetCompressService.verifyPdf(new Uint8Array([1, 2, 3, 4]));
    expect(isCorrupt).toBe(false);
  });
});

describe('Bundle B3: Clean Document (Metadata & Hidden Data Sanitizer)', () => {
  let docWithMetaBytes: Uint8Array;

  beforeEach(async () => {
    const doc = await PDFDocument.create();
    const page = doc.addPage([600, 800]);
    page.drawText('Confidential client agreement.', { x: 50, y: 750, size: 12 });

    // Add metadata info
    doc.setTitle('Original Title');
    doc.setAuthor('Original Author');
    doc.setSubject('Original Subject');
    doc.setKeywords(['secret', 'audit', 'nda']);
    doc.setProducer('Original PDF Producer v9.2');

    // Add hidden layer (OCProperties)
    doc.catalog.set(PDFName.of('OCProperties'), doc.context.obj({}));

    // Add bookmarks outline
    doc.catalog.set(PDFName.of('Outlines'), doc.context.obj({ Count: 3 }));

    docWithMetaBytes = await doc.save();
  });

  it('deeply inspects document and detects info fields, hidden layers, and outlines', async () => {
    const audit = await documentSanitizer.inspectDocument(docWithMetaBytes);

    expect(audit.infoFields.title).toBe('Original Title');
    expect(audit.infoFields.author).toBe('Original Author');
    expect(audit.infoFields.producer).toBe('Original PDF Producer v9.2');
    expect(audit.infoFields.count).toBeGreaterThanOrEqual(4);
    expect(audit.hasHiddenLayers).toBe(true);
    expect(audit.bookmarksCount).toBe(3);
  });

  it('sanitizes metadata and rewrites Producer to Paper Work or blank', async () => {
    const { sanitizedBytes, report } = await documentSanitizer.sanitizeDocument(
      docWithMetaBytes,
      {
        stripInfo: true,
        stripHiddenLayers: true,
        stripBookmarks: true,
        producerChoice: 'paperwork',
      }
    );

    expect(report.strippedInfoFields).toBeGreaterThanOrEqual(4);
    expect(report.strippedHiddenLayers).toBe(true);
    expect(report.strippedBookmarks).toBe(3);

    // Verify sanitized document
    const cleanDoc = await PDFDocument.load(sanitizedBytes, { updateMetadata: false });
    expect(cleanDoc.getProducer()).toContain('Paper Work');
    expect(cleanDoc.getSubject() || '').toBe('');
    expect(cleanDoc.catalog.has(PDFName.of('OCProperties'))).toBe(false);
    expect(cleanDoc.catalog.has(PDFName.of('Outlines'))).toBe(false);
  });

  it('customizes Title and Author cleanly when requested', async () => {
    const { sanitizedBytes } = await documentSanitizer.sanitizeDocument(
      docWithMetaBytes,
      {
        stripInfo: true,
        customTitle: 'Sanitized Agreement 2026',
        customAuthor: 'Paper Work User',
        producerChoice: 'blank',
      }
    );

    const cleanDoc = await PDFDocument.load(sanitizedBytes, { updateMetadata: false });
    expect(cleanDoc.getTitle()).toBe('Sanitized Agreement 2026');
    expect(cleanDoc.getAuthor()).toBe('Paper Work User');
    expect(cleanDoc.getProducer()).toBe('');
  });
});
