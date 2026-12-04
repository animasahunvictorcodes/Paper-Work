import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { PDFDocument, rgb, degrees, StandardFonts } from 'pdf-lib';
import { PdfFontManager } from '../services/fontManager';
import {
  parseFontInfo,
  computeExactLineMetrics,
  evaluateWidthFit,
  stripFontSubsetPrefix,
} from '../services/textMetrics';
import { analyzePdfBytes } from '../services/exportDiagnostics';

describe('Round 7: Export Size & Regression Guards (Item 15 & 16)', () => {
  const testPdfPath = path.resolve(process.cwd(), 'scripts', 'test-1500-pages.pdf');
  const inputBytes = fs.readFileSync(testPdfPath);
  const inputLen = inputBytes.length;

  it('15a: Export unmodified file stays within 105% budget', async () => {
    const doc = await PDFDocument.load(inputBytes, { ignoreEncryption: true });
    const outputBytes = await doc.save({ useObjectStreams: true });

    const ratio = outputBytes.length / inputLen;
    expect(ratio).toBeLessThanOrEqual(1.05);
  }, 15000);

  it('15b: Rotate and delete pages stays within 105% budget', async () => {
    const doc = await PDFDocument.load(inputBytes, { ignoreEncryption: true });

    // Rotate 3 pages
    doc.getPage(1).setRotation(degrees(90));
    doc.getPage(5).setRotation(degrees(180));
    doc.getPage(10).setRotation(degrees(270));

    // Delete 2 pages
    doc.removePage(100);
    doc.removePage(50);

    const outputBytes = await doc.save({ useObjectStreams: true });
    const ratio = outputBytes.length / inputLen;

    expect(ratio).toBeLessThanOrEqual(1.05);
  });

  it('15c: 20 text edits add tiny delta (tens of KB, far below MBs)', async () => {
    const doc = await PDFDocument.load(inputBytes, { ignoreEncryption: true });
    const fontManager = new PdfFontManager(doc);

    // Apply 20 text edits across 20 pages
    for (let i = 0; i < 20; i++) {
      const page = doc.getPage(i);
      const font = await fontManager.getFont('sans-serif', 'bold', 'normal');

      // Tight 1-2 pt mask
      page.drawRectangle({
        x: 48 - 1,
        y: 760 - 2,
        width: 200 + 2,
        height: 18 + 4,
        color: rgb(1, 1, 1),
      });

      // Exact baseline text
      page.drawText(`Chapter 1: Section ${i + 2} (Edited Line)`, {
        x: 48,
        y: 761.89,
        size: 18,
        font,
        color: rgb(0.1, 0.1, 0.1),
      });
    }

    const outputBytes = await doc.save({ useObjectStreams: true });
    const deltaBytes = outputBytes.length - inputLen;

    // Must be under 50 KB (budget is tens of KB, not MB)
    expect(deltaBytes).toBeLessThan(50 * 1024);
    expect(outputBytes.length / inputLen).toBeLessThanOrEqual(1.05);
  });

  it('15d: Embedded font reuse embeds each font variant at most once', async () => {
    const doc = await PDFDocument.load(inputBytes, { ignoreEncryption: true });
    const fontManager = new PdfFontManager(doc);

    for (let i = 0; i < 30; i++) {
      await fontManager.getFont('sans-serif', 'bold');
      await fontManager.getFont('serif', 'normal');
      await fontManager.getFont('monospace', 'normal');
    }

    // Only 3 unique font variants should be embedded
    expect(fontManager.getEmbeddedCount()).toBe(3);
  });

  it('16: Typography matching and exact line metrics derivation', () => {
    // Arial / Helvetica bold
    const fontMetaArial = parseFontInfo('Arial-BoldMT');
    expect(fontMetaArial.family).toBe('sans-serif');
    expect(fontMetaArial.weight).toBe('bold');
    expect(fontMetaArial.matchQuality).toBe('Good');

    // Times New Roman italic
    const fontMetaTimes = parseFontInfo('TimesNewRomanPS-ItalicMT');
    expect(fontMetaTimes.family).toBe('serif');
    expect(fontMetaTimes.style).toBe('italic');
    expect(fontMetaTimes.matchQuality).toBe('Good');

    // Courier
    const fontMetaCourier = parseFontInfo('CourierNewPSMT');
    expect(fontMetaCourier.family).toBe('monospace');

    // Calibri mapped with width fit
    const fontMetaCalibri = parseFontInfo('Calibri');
    expect(fontMetaCalibri.family).toBe('sans-serif');
    expect(fontMetaCalibri.matchQuality).toBe('Approximate');

    // Subset prefix stripping
    expect(stripFontSubsetPrefix('ABCDEF+Helvetica-Bold')).toBe('Helvetica-Bold');
  });

  it('16b: Exact line metrics calculations with tight non-bleeding mask', () => {
    // [scaleX, skewY, skewX, scaleY, tx, ty]
    const transform = [14, 0, 0, 14, 72, 500];
    const textWidth = 120;
    const ascent = 0.75;
    const descent = -0.25;

    const metrics = computeExactLineMetrics(transform, textWidth, ascent, descent, 1.0);

    expect(metrics.pdfX).toBe(72);
    expect(metrics.pdfY).toBe(500); // Baseline
    expect(metrics.pdfWidth).toBe(120);
    expect(metrics.pdfHeight).toBe(14); // Font size pt

    // Mask must only have 1 pt margin on all sides
    expect(metrics.maskX).toBe(71);
    expect(metrics.maskWidth).toBe(122);
    // Descent is 14 * 0.25 = 3.5, so bottom is 500 - 3.5 - 1 = 495.5
    expect(metrics.maskY).toBeCloseTo(495.5);
    // Total height is (0.75 + 0.25) * 14 + 2 = 16
    expect(metrics.maskHeight).toBeCloseTo(16);
  });

  it('16c: Width fit evaluation within ~12% threshold', () => {
    // 100 pt original vs 108 pt new -> 8% diff -> canFit = true
    const fit8 = evaluateWidthFit(100, 108);
    expect(fit8.canFit).toBe(true);
    expect(fit8.scaleFactor).toBeCloseTo(100 / 108);

    // 100 pt original vs 130 pt new -> 30% diff -> canFit = false
    const fit30 = evaluateWidthFit(100, 130);
    expect(fit30.canFit).toBe(false);
    expect(fit30.scaleFactor).toBe(1.0);
  });

  it('Export Diagnostics correctly analyzes PDF byte structure', () => {
    const timing = {
      prepareMs: 10,
      modifyMs: 20,
      rasterizeMs: 0,
      serializeMs: 50,
      verifyMs: 15,
      totalMs: 95,
    };

    const diag = analyzePdfBytes(inputBytes, inputLen, 'in-place', 1500, 5, [], timing);

    expect(diag.ratio).toBe(1);
    expect(diag.pageCount).toBe(1500);
    expect(diag.pipeline).toBe('in-place');
    expect(diag.isWithinBudget).toBe(true);
    expect(diag.breakdown.pageContentBytes).toBeGreaterThan(0);
  });
});
