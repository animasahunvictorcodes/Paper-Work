/**
 * Bates Numbering & Legal Stamping Service (Bundle C3)
 *
 * Implements legal/compliance Bates numbering and document production stamping:
 * - Configurable prefix, starting sequence number, zero-padding width, and suffix
 * - 6 standard legal placement positions (Top L/C/R, Bottom L/C/R) with point margin offsets
 * - Flexible page scope (All pages, Skip cover page, Custom range)
 * - Standard PDF font embedding (Helvetica, Courier, Times) with high-contrast legibility pill
 * - Production Bates Index Log generation (CSV format for legal e-discovery records)
 * - 100% vector-level text injection via pdf-lib (zero page rasterization or resolution degradation)
 */

import { PDFDocument, rgb, StandardFonts, PDFPage, PDFFont, Color } from 'pdf-lib';

export type BatesPosition =
  | 'top-left'
  | 'top-center'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-center'
  | 'bottom-right';

export type BatesFontFamily = 'Helvetica' | 'Courier' | 'TimesRoman';

export interface BatesOptions {
  prefix: string;
  startNumber: number;
  paddingDigits: number; // e.g. 4, 6, 8
  suffix: string;
  position: BatesPosition;
  marginX: number; // points (default 36 = 0.5 in)
  marginY: number; // points (default 36 = 0.5 in)
  pageScope: 'all' | 'skip-cover' | 'custom';
  customPageRange?: string; // e.g. "2-10, 15"
  fontFamily: BatesFontFamily;
  fontSize: number; // 8 - 14 pt
  color: 'black' | 'gray' | 'red' | 'blue';
  includeBackgroundPill: boolean;
}

export interface BatesLogEntry {
  pageNumber: number;
  batesNumber: string;
  timestamp: string;
}

export class BatesNumberingService {
  /**
   * Format a Bates number string from configuration.
   */
  formatBatesNumber(
    seqNumber: number,
    prefix: string,
    paddingDigits: number,
    suffix: string
  ): string {
    const padded = String(Math.max(0, seqNumber)).padStart(paddingDigits, '0');
    return `${prefix || ''}${padded}${suffix || ''}`;
  }

  /**
   * Parse a page range string (e.g. "1-3, 5, 7-10") into a set of 1-based page numbers.
   */
  parsePageRange(rangeStr: string, totalPages: number): Set<number> {
    const pages = new Set<number>();
    if (!rangeStr.trim()) return pages;

    const parts = rangeStr.split(',');
    for (const part of parts) {
      const trimmed = part.trim();
      if (trimmed.includes('-')) {
        const [startStr, endStr] = trimmed.split('-');
        const s = parseInt(startStr, 10);
        const e = parseInt(endStr, 10);
        if (!isNaN(s) && !isNaN(e)) {
          const from = Math.max(1, Math.min(s, e));
          const to = Math.min(totalPages, Math.max(s, e));
          for (let p = from; p <= to; p++) pages.add(p);
        }
      } else {
        const p = parseInt(trimmed, 10);
        if (!isNaN(p) && p >= 1 && p <= totalPages) {
          pages.add(p);
        }
      }
    }

    return pages;
  }

  /**
   * Applies Bates numbering across target pages of a PDF document.
   */
  async applyBatesNumbering(
    pdfBytes: Uint8Array,
    options: BatesOptions
  ): Promise<{ pdfBytes: Uint8Array; log: BatesLogEntry[] }> {
    const pdfDoc = await PDFDocument.load(pdfBytes.slice());
    const pages = pdfDoc.getPages();
    const totalPages = pages.length;

    // Font selection
    let font: PDFFont;
    switch (options.fontFamily) {
      case 'Courier':
        font = await pdfDoc.embedFont(StandardFonts.CourierBold);
        break;
      case 'TimesRoman':
        font = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);
        break;
      case 'Helvetica':
      default:
        font = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
        break;
    }

    // Color mapping
    let textColor: Color;
    switch (options.color) {
      case 'gray':
        textColor = rgb(0.35, 0.35, 0.35);
        break;
      case 'red':
        textColor = rgb(0.8, 0.15, 0.15);
        break;
      case 'blue':
        textColor = rgb(0.1, 0.25, 0.7);
        break;
      case 'black':
      default:
        textColor = rgb(0, 0, 0);
        break;
    }

    // Determine target page indices
    let targetPages: number[] = [];
    if (options.pageScope === 'all') {
      targetPages = pages.map((_, i) => i + 1);
    } else if (options.pageScope === 'skip-cover') {
      targetPages = pages.map((_, i) => i + 1).slice(1);
    } else if (options.pageScope === 'custom' && options.customPageRange) {
      const set = this.parsePageRange(options.customPageRange, totalPages);
      targetPages = Array.from(set).sort((a, b) => a - b);
    } else {
      targetPages = pages.map((_, i) => i + 1);
    }

    const log: BatesLogEntry[] = [];
    let currentNumber = options.startNumber;
    const nowIso = new Date().toISOString();

    for (const pageNum of targetPages) {
      const pageIndex = pageNum - 1;
      if (pageIndex < 0 || pageIndex >= totalPages) continue;

      const page = pages[pageIndex];
      const { width, height } = page.getSize();
      const batesStr = this.formatBatesNumber(
        currentNumber,
        options.prefix,
        options.paddingDigits,
        options.suffix
      );

      const textWidth = font.widthOfTextAtSize(batesStr, options.fontSize);
      const textHeight = font.heightAtSize(options.fontSize);

      // Calculate coordinates from standard placement
      const marginX = options.marginX ?? 36;
      const marginY = options.marginY ?? 36;
      let x = marginX;
      let y = marginY;

      switch (options.position) {
        case 'top-left':
          x = marginX;
          y = height - marginY - textHeight;
          break;
        case 'top-center':
          x = (width - textWidth) / 2;
          y = height - marginY - textHeight;
          break;
        case 'top-right':
          x = width - marginX - textWidth;
          y = height - marginY - textHeight;
          break;
        case 'bottom-left':
          x = marginX;
          y = marginY;
          break;
        case 'bottom-center':
          x = (width - textWidth) / 2;
          y = marginY;
          break;
        case 'bottom-right':
          x = width - marginX - textWidth;
          y = marginY;
          break;
      }

      // Optional high-contrast background pill
      if (options.includeBackgroundPill) {
        page.drawRectangle({
          x: x - 4,
          y: y - 2,
          width: textWidth + 8,
          height: textHeight + 4,
          color: rgb(1, 1, 1),
          borderColor: rgb(0.8, 0.8, 0.8),
          borderWidth: 0.5,
          opacity: 0.92,
        });
      }

      // Draw the Bates number
      page.drawText(batesStr, {
        x,
        y,
        size: options.fontSize,
        font,
        color: textColor,
      });

      log.push({
        pageNumber: pageNum,
        batesNumber: batesStr,
        timestamp: nowIso,
      });

      currentNumber++;
    }

    const outputBytes = await pdfDoc.save();
    return { pdfBytes: outputBytes, log };
  }

  /**
   * Generates a CSV index string from a Bates numbering run.
   */
  generateBatesIndexCsv(fileName: string, log: BatesLogEntry[]): string {
    const headers = ['DocumentName', 'PageNumber', 'BatesNumber', 'StampedAt'];
    const rows = log.map((entry) => [
      `"${fileName.replace(/"/g, '""')}"`,
      entry.pageNumber.toString(),
      `"${entry.batesNumber.replace(/"/g, '""')}"`,
      `"${entry.timestamp}"`,
    ]);
    return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  }
}

export const batesNumberingService = new BatesNumberingService();
