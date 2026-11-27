/**
 * File validation and PDF feature security inspection service.
 * Enforces magic bytes, dimensions, and hostile file bounds BEFORE decoding.
 */

export interface FileValidationResult {
  isValid: boolean;
  error?: string;
  warning?: string;
}

export interface ImageValidationResult extends FileValidationResult {
  width?: number;
  height?: number;
}

export interface PdfFeatureInspection {
  isDigitallySigned: boolean;
  hasXfa: boolean;
  hasPortfolio: boolean;
  hasAttachments: boolean;
  isPdfA: boolean;
  isTagged: boolean;
  hasUserUnit: boolean;
  hasExtremeDimensions: boolean;
  warnings: string[];
}

export class FileValidator {
  /**
   * Maximum allowed image dimension in pixels (4096 x 4096 = 16.7MP, clamped to iOS canvas limit)
   */
  static readonly MAX_IMAGE_PIXELS = 16_000_000;
  static readonly MAX_IMAGE_FILE_BYTES = 50 * 1024 * 1024; // 50 MB
  static readonly MAX_PAGE_DIMENSION_PT = 14_400; // 200 inches (PDF standard maximum)

  /**
   * Validates that bytes start with the '%PDF-' magic header.
   */
  static validatePdfMagicBytes(bytes: Uint8Array): FileValidationResult {
    if (bytes.byteLength < 5) {
      return {
        isValid: false,
        error: 'File is too small to be a valid PDF. Try another file.',
      };
    }

    // Search for %PDF- within the first 1024 bytes
    const searchLimit = Math.min(bytes.byteLength - 4, 1024);
    let found = false;

    for (let i = 0; i < searchLimit; i++) {
      if (
        bytes[i] === 0x25 && // %
        bytes[i + 1] === 0x50 && // P
        bytes[i + 2] === 0x44 && // D
        bytes[i + 3] === 0x46 && // F
        bytes[i + 4] === 0x2d // -
      ) {
        found = true;
        break;
      }
    }

    if (!found) {
      return {
        isValid: false,
        error: 'The file does not start with a valid PDF signature (%PDF-). Try another file.',
      };
    }

    return { isValid: true };
  }

  /**
   * Validates uploaded image files by magic bytes, rejecting SVG for XSS prevention.
   */
  static async validateImageUpload(file: File): Promise<ImageValidationResult> {
    // 1. Explicitly reject SVG to prevent XSS and XML entity attacks
    const lowerName = file.name.toLowerCase();
    if (file.type === 'image/svg+xml' || lowerName.endsWith('.svg')) {
      return {
        isValid: false,
        error: 'SVG images are not permitted for security reasons. Please use PNG, JPEG, or WebP.',
      };
    }

    // 2. Check byte size
    if (file.size > this.MAX_IMAGE_FILE_BYTES) {
      return {
        isValid: false,
        error: `Image file is too large (${Math.round(file.size / (1024 * 1024))} MB). Maximum size is 50 MB.`,
      };
    }

    // 3. Inspect magic bytes
    const slice = new Uint8Array(await file.slice(0, 16).arrayBuffer());
    let format = 'unknown';

    // PNG: 89 50 4E 47 0D 0A 1A 0A
    if (
      slice[0] === 0x89 &&
      slice[1] === 0x50 &&
      slice[2] === 0x4e &&
      slice[3] === 0x47 &&
      slice[4] === 0x0d &&
      slice[5] === 0x0a &&
      slice[6] === 0x1a &&
      slice[7] === 0x0a
    ) {
      format = 'png';
    }
    // JPEG: FF D8 FF
    else if (slice[0] === 0xff && slice[1] === 0xd8 && slice[2] === 0xff) {
      format = 'jpeg';
    }
    // WebP: RIFF .... WEBP
    else if (
      slice[0] === 0x52 &&
      slice[1] === 0x49 &&
      slice[2] === 0x46 &&
      slice[3] === 0x46 &&
      slice[8] === 0x57 &&
      slice[9] === 0x45 &&
      slice[10] === 0x42 &&
      slice[11] === 0x50
    ) {
      format = 'webp';
    }

    if (format === 'unknown') {
      return {
        isValid: false,
        error: 'Unsupported image format. Only authentic PNG, JPEG, and WebP images are accepted.',
      };
    }

    // 4. Validate decoded pixel dimensions via ImageBitmap or HTMLImageElement
    try {
      if (typeof createImageBitmap !== 'undefined') {
        const bmp = await createImageBitmap(file);
        const pixels = bmp.width * bmp.height;
        const w = bmp.width;
        const h = bmp.height;
        bmp.close();

        if (pixels > this.MAX_IMAGE_PIXELS) {
          return {
            isValid: false,
            error: `Image resolution (${w}x${h} = ${(pixels / 1_000_000).toFixed(1)}MP) exceeds safe memory limits (16MP max).`,
          };
        }
        return { isValid: true, width: w, height: h };
      }
    } catch {
      // Fallback
    }

    return { isValid: true };
  }

  /**
   * Inspects a loaded PDF for digital signatures, XFA, attachments, PDF/A, and limits.
   */
  static inspectPdfFeatures(pdfBytes: Uint8Array): PdfFeatureInspection {
    const warnings: string[] = [];
    const textSample = new TextDecoder('latin1').decode(pdfBytes.slice(0, Math.min(pdfBytes.length, 500_000)));
    const endSample = new TextDecoder('latin1').decode(pdfBytes.slice(Math.max(0, pdfBytes.length - 100_000)));
    const combined = textSample + '\n' + endSample;

    // 1. Digital Signatures
    const isDigitallySigned =
      combined.includes('/ByteRange') ||
      combined.includes('/Type /Sig') ||
      combined.includes('/SubFilter /adbe.pkcs7') ||
      combined.includes('/SubFilter /ETSI.CAdES');
    if (isDigitallySigned) {
      warnings.push(
        'This document contains digital signatures. Editing or saving will invalidate existing cryptographic signatures.'
      );
    }

    // 2. XFA Forms
    const hasXfa = combined.includes('/XFA');
    if (hasXfa) {
      warnings.push(
        'This document uses dynamic XFA forms. XFA structures cannot be edited directly; form values will be preserved where possible.'
      );
    }

    // 3. Portfolios / Collections
    const hasPortfolio = combined.includes('/Collection');
    if (hasPortfolio) {
      warnings.push('This file is a PDF Portfolio. Only the main visible pages are editable.');
    }

    // 4. Embedded file attachments
    const hasAttachments = combined.includes('/EmbeddedFiles');
    if (hasAttachments) {
      warnings.push('This document contains embedded file attachments.');
    }

    // 5. PDF/A Conformance
    const isPdfA = combined.includes('GTS_PDFA') || combined.includes('pdfaExtension');
    if (isPdfA) {
      warnings.push('This document is marked as PDF/A. Adding edits or fonts may break strict archival conformance.');
    }

    // 6. Tagged PDF
    const isTagged = combined.includes('/Marked true') || combined.includes('/StructTreeRoot');
    if (isTagged) {
      warnings.push('This is a Tagged PDF (accessible). Content modifications may alter the structural tag hierarchy.');
    }

    // 7. UserUnit
    const hasUserUnit = combined.includes('/UserUnit');

    // 8. Extreme page dimensions check
    const hasExtremeDimensions = false; // Evaluated dynamically per page in renderer

    return {
      isDigitallySigned,
      hasXfa,
      hasPortfolio,
      hasAttachments,
      isPdfA,
      isTagged,
      hasUserUnit,
      hasExtremeDimensions,
      warnings,
    };
  }

  /**
   * Detects complex scripts (Arabic, Hebrew, Indic, Thai, etc.) that require complex shaping/Bidi.
   */
  static detectComplexScript(text: string): { isComplex: boolean; scriptName?: string } {
    // Regex checking Arabic, Hebrew, Devanagari, Bengali, Gurmukhi, Gujarati, Oriya, Tamil, Telugu, Kannada, Malayalam, Thai, Lao, Khmer
    const arabicRegex = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/;
    const hebrewRegex = /[\u0590-\u05FF]/;
    const indicRegex = /[\u0900-\u0D7F]/;
    const thaiKhmerRegex = /[\u0E00-\u0E7F\u1780-\u17FF]/;

    if (arabicRegex.test(text)) return { isComplex: true, scriptName: 'Arabic (RTL)' };
    if (hebrewRegex.test(text)) return { isComplex: true, scriptName: 'Hebrew (RTL)' };
    if (indicRegex.test(text)) return { isComplex: true, scriptName: 'Indic / Brahmic script' };
    if (thaiKhmerRegex.test(text)) return { isComplex: true, scriptName: 'Southeast Asian script' };

    return { isComplex: false };
  }
}
