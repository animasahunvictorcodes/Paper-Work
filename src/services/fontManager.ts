import { PDFDocument, StandardFonts, PDFFont } from 'pdf-lib';

/**
 * PDF Font Manager (Requirement A.3).
 * Embeds each font variant at most once per export, reusing that single font object
 * across all text edits, annotations, watermarks, and page numbers.
 */
export class PdfFontManager {
  private embeddedFonts = new Map<string, PDFFont>();
  private pdfDoc: PDFDocument;

  constructor(pdfDoc: PDFDocument) {
    this.pdfDoc = pdfDoc;
  }

  /**
   * Resolves or embeds the appropriate standard font matching family, weight, and style.
   */
  public async getFont(
    family: 'sans-serif' | 'serif' | 'monospace' | string = 'sans-serif',
    weight: 'normal' | 'bold' = 'normal',
    style: 'normal' | 'italic' = 'normal'
  ): Promise<PDFFont> {
    const isBold = weight === 'bold';
    const isItalic = style === 'italic';
    const fam = family.toLowerCase();

    let fontStandard: StandardFonts;

    if (fam.includes('serif') || fam.includes('times') || fam.includes('cambria')) {
      if (isBold && isItalic) fontStandard = StandardFonts.TimesRomanBoldItalic;
      else if (isBold) fontStandard = StandardFonts.TimesRomanBold;
      else if (isItalic) fontStandard = StandardFonts.TimesRomanItalic;
      else fontStandard = StandardFonts.TimesRoman;
    } else if (fam.includes('mono') || fam.includes('courier') || fam.includes('code')) {
      if (isBold && isItalic) fontStandard = StandardFonts.CourierBoldOblique;
      else if (isBold) fontStandard = StandardFonts.CourierBold;
      else if (isItalic) fontStandard = StandardFonts.CourierOblique;
      else fontStandard = StandardFonts.Courier;
    } else {
      // Default: Sans-Serif (Helvetica / Arial / Calibri)
      if (isBold && isItalic) fontStandard = StandardFonts.HelveticaBoldOblique;
      else if (isBold) fontStandard = StandardFonts.HelveticaBold;
      else if (isItalic) fontStandard = StandardFonts.HelveticaOblique;
      else fontStandard = StandardFonts.Helvetica;
    }

    if (!this.embeddedFonts.has(fontStandard)) {
      const font = await this.pdfDoc.embedFont(fontStandard);
      this.embeddedFonts.set(fontStandard, font);
    }

    return this.embeddedFonts.get(fontStandard)!;
  }

  public getEmbeddedCount(): number {
    return this.embeddedFonts.size;
  }
}
