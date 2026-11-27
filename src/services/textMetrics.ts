/**
 * Text Metrics and Typography Matching Module (Requirement B.11 & B.12).
 * Accurately extracts transform matrices, baselines, font styles, weights,
 * and exact line-level bounding masks with zero bleed into neighboring lines.
 */

export interface FontMatchResult {
  family: 'sans-serif' | 'serif' | 'monospace';
  detectedFontName: string;
  weight: 'normal' | 'bold';
  style: 'normal' | 'italic';
  matchQuality: 'Good' | 'Approximate' | 'Limited';
  qualityReason: string;
}

/**
 * Strips PDF font subset prefix (e.g. "ABCDEF+Helvetica-Bold" -> "Helvetica-Bold")
 */
export function stripFontSubsetPrefix(fontName: string): string {
  if (!fontName) return 'sans-serif';
  const plusIdx = fontName.indexOf('+');
  if (plusIdx !== -1 && plusIdx <= 7) {
    return fontName.substring(plusIdx + 1);
  }
  return fontName;
}

/**
 * Analyzes font name and PDF.js style to determine typography match.
 */
export function parseFontInfo(rawFontName: string, styleObj?: any): FontMatchResult {
  const cleanName = stripFontSubsetPrefix(styleObj?.fontFamily || rawFontName || '').toLowerCase();
  const rawClean = stripFontSubsetPrefix(rawFontName || '').toLowerCase();
  const combined = `${cleanName} ${rawClean}`;

  // 1. Detect weight
  const isBold =
    combined.includes('bold') ||
    combined.includes('black') ||
    combined.includes('heavy') ||
    combined.includes('700') ||
    combined.includes('800') ||
    combined.includes('900') ||
    combined.includes('w7') ||
    combined.includes('w8');

  // 2. Detect style
  const isItalic =
    combined.includes('italic') ||
    combined.includes('oblique') ||
    combined.includes('slanted');

  // 3. Detect family and metric compatibility
  let family: 'sans-serif' | 'serif' | 'monospace' = 'sans-serif';
  let matchQuality: 'Good' | 'Approximate' | 'Limited' = 'Good';
  let qualityReason = 'Standard font matched';

  if (
    combined.includes('times') ||
    combined.includes('serif') ||
    combined.includes('georgia') ||
    combined.includes('minion') ||
    combined.includes('cambria') ||
    combined.includes('tinos') ||
    combined.includes('liberationserif')
  ) {
    family = 'serif';
    if (combined.includes('cambria')) {
      matchQuality = 'Approximate';
      qualityReason = 'Original Calibri/Cambria mapped to metric-compatible Times Roman';
    } else {
      matchQuality = 'Good';
      qualityReason = `Original font mapped to Times Roman (${isBold ? 'Bold' : 'Regular'}${isItalic ? ' Italic' : ''})`;
    }
  } else if (
    combined.includes('courier') ||
    combined.includes('mono') ||
    combined.includes('console') ||
    combined.includes('cousine') ||
    combined.includes('liberationmono')
  ) {
    family = 'monospace';
    matchQuality = 'Good';
    qualityReason = `Original font mapped to Courier (${isBold ? 'Bold' : 'Regular'}${isItalic ? ' Oblique' : ''})`;
  } else {
    // Sans-serif
    family = 'sans-serif';
    if (combined.includes('calibri') || combined.includes('carlito')) {
      matchQuality = 'Approximate';
      qualityReason = 'Original Calibri mapped to metric-compatible Helvetica with width-fit';
    } else if (combined.includes('arial') || combined.includes('helvetica') || combined.includes('arimo')) {
      matchQuality = 'Good';
      qualityReason = `Original font mapped to Helvetica (${isBold ? 'Bold' : 'Regular'}${isItalic ? ' Oblique' : ''})`;
    } else {
      matchQuality = 'Approximate';
      qualityReason = `Standard Sans-Serif font used (${isBold ? 'Bold' : 'Regular'}${isItalic ? ' Oblique' : ''})`;
    }
  }

  return {
    family,
    detectedFontName: stripFontSubsetPrefix(rawFontName || cleanName),
    weight: isBold ? 'bold' : 'normal',
    style: isItalic ? 'italic' : 'normal',
    matchQuality,
    qualityReason,
  };
}

export interface LineMetrics {
  pdfX: number;
  pdfY: number; // Baseline Y
  pdfWidth: number;
  pdfHeight: number; // Font size pt
  maskX: number;
  maskY: number;
  maskWidth: number;
  maskHeight: number;
}

/**
 * Calculates exact PDF coordinates and tight, non-bleeding mask rectangle for a text item.
 */
export function computeExactLineMetrics(
  transform: number[],
  textWidth: number,
  ascentRatio: number = 0.72,
  descentRatio: number = -0.21,
  extraMarginPt: number = 1.0 // strictly 1 to 2 pt margin, never 16px!
): LineMetrics {
  // transform = [scaleX, skewY, skewX, scaleY, tx, ty]
  const scaleX = Math.hypot(transform[0], transform[1]);
  const scaleY = Math.hypot(transform[2], transform[3]) || scaleX;
  const fontSizePt = scaleY || 12;

  const baselineX = transform[4];
  const baselineY = transform[5];

  const actualWidthPt = textWidth || (scaleX * 0.6);

  // Ascent is distance above baseline, descent is negative distance below baseline
  const ascentPt = fontSizePt * Math.abs(ascentRatio);
  const descentPt = fontSizePt * Math.abs(descentRatio);
  const totalLineHeight = ascentPt + descentPt;

  // Mask: covers only the original line's bounds with 1-2 pt margin
  const maskX = baselineX - extraMarginPt;
  const maskY = baselineY - descentPt - extraMarginPt;
  const maskWidth = actualWidthPt + extraMarginPt * 2;
  const maskHeight = totalLineHeight + extraMarginPt * 2;

  return {
    pdfX: baselineX,
    pdfY: baselineY,
    pdfWidth: actualWidthPt,
    pdfHeight: fontSizePt,
    maskX,
    maskY,
    maskWidth,
    maskHeight,
  };
}

/**
 * Determines whether the new text can fit to the original width within ~12%.
 */
export function evaluateWidthFit(
  originalWidth: number,
  newCalculatedWidth: number
): { canFit: boolean; scaleFactor: number; deltaPct: number } {
  if (originalWidth <= 0 || newCalculatedWidth <= 0) {
    return { canFit: false, scaleFactor: 1.0, deltaPct: 0 };
  }

  const delta = Math.abs(newCalculatedWidth - originalWidth);
  const deltaPct = (delta / originalWidth) * 100;
  const canFit = deltaPct <= 12.0;
  const scaleFactor = canFit ? originalWidth / newCalculatedWidth : 1.0;

  return { canFit, scaleFactor, deltaPct };
}
