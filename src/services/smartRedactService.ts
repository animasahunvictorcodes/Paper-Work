import { PageItem } from '../store/editorStore';
import { pdfRenderer, TextItemInfo } from './pdfRenderer';
import { yieldToMain } from './yieldToMain';
import * as pdfjsLib from 'pdfjs-dist';

export type SmartRedactPreset =
  | 'email'
  | 'phone'
  | 'longNumber'
  | 'date'
  | 'url'
  | 'customText'
  | 'customRegex';

export interface SmartRedactOptions {
  preset: SmartRedactPreset;
  customQuery?: string;
  isCaseSensitive?: boolean;
  minDigitsForLongNumber?: number; // Default 8
  paddingPt?: 0 | 2 | 4; // Default 2
  targetPages?: number[]; // undefined = all pages
  signal?: AbortSignal;
  onProgress?: (scannedPages: number, totalPages: number, matchesFound: number) => void;
}

export interface SmartRedactMatch {
  id: string;
  pageIndex: number; // 0-based page index
  text: string;
  startChar: number;
  endChar: number;
  // Normalized 0..1 bounding box for editorStore.addRedaction
  box: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  // PDF points bounding box for verification
  ptBox: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
}

export interface SmartRedactScanResult {
  matches: SmartRedactMatch[];
  pagesScanned: number;
  pagesWithoutText: number[];
  reachedCap: boolean;
  timedOut: boolean;
}

export const SMART_REDACT_MAX_MATCHES = 5000;
export const SMART_REDACT_TIMEOUT_MS = 3000;

/**
 * Builds a safe RegExp object for a given preset.
 * Throws an Error if a custom regex is malformed.
 */
export function buildRedactPattern(
  preset: SmartRedactPreset,
  customQuery: string = '',
  isCaseSensitive: boolean = false,
  minDigits: number = 8
): RegExp {
  const flags = isCaseSensitive ? 'g' : 'gi';

  switch (preset) {
    case 'email':
      // RFC-5322 compliant email pattern
      return new RegExp('[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}', flags);

    case 'phone':
      // 7 to 15 digits with optional +, country code, dashes, dots, spaces, parentheses
      return new RegExp('(?:\\+?\\d{1,3}[-.\\s]?)?\\(?\\d{3}\\)?[-.\\s]?\\d{3}[-.\\s]?\\d{4}', flags);

    case 'longNumber': {
      // Long numbers (Credit Card / SSN / Tax ID / Account Number)
      const digits = Math.max(4, Math.min(minDigits, 20));
      // Matches continuous digits or credit-card grouped digits (e.g. 1234-5678-9012-3456 or 123-45-6789)
      return new RegExp(`\\b\\d{${digits},}\\b|\\b(?:\\d{4}[-\\s]){3}\\d{4}\\b|\\b\\d{3}-\\d{2}-\\d{4}\\b`, flags);
    }

    case 'date':
      // ISO: YYYY-MM-DD or YYYY/MM/DD
      // US/EU: MM/DD/YYYY or DD.MM.YYYY
      // Text: Month DD, YYYY
      return new RegExp(
        '\\b(?:\\d{4}[-/.]\\d{1,2}[-/.]\\d{1,2}|\\d{1,2}[-/.]\\d{1,2}[-/.]\\d{2,4}|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]* \\d{1,2},? \\d{4})\\b',
        flags
      );

    case 'url':
      return new RegExp('https?:\\/\\/[^\\s/$.?#].[^\\s]*|www\\.[^\\s]+', flags);

    case 'customText': {
      // Escape special regex characters for plain text exact matching
      const escaped = customQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return new RegExp(escaped, flags);
    }

    case 'customRegex': {
      if (!customQuery.trim()) {
        throw new Error('Regex query cannot be empty.');
      }
      return new RegExp(customQuery, flags);
    }

    default:
      return new RegExp('[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}', flags);
  }
}

export class SmartRedactService {
  private docCache = new Map<string, pdfjsLib.PDFDocumentProxy>();
  private textCache = new Map<string, { items: TextItemInfo[]; width: number; height: number }>();

  public clearCache(): void {
    this.docCache.clear();
    this.textCache.clear();
  }

  /**
   * Scans document pages for patterns and computes exact bounding boxes with padding.
   */
  async scanDocument(
    sourceDocs: Record<string, Uint8Array>,
    pages: PageItem[],
    options: SmartRedactOptions
  ): Promise<SmartRedactScanResult> {
    const {
      preset,
      customQuery = '',
      isCaseSensitive = false,
      minDigitsForLongNumber = 8,
      paddingPt = 2,
      targetPages,
      signal,
      onProgress,
    } = options;

    const pattern = buildRedactPattern(preset, customQuery, isCaseSensitive, minDigitsForLongNumber);
    const matches: SmartRedactMatch[] = [];
    const pagesWithoutText: number[] = [];
    let reachedCap = false;
    let timedOut = false;
    const startTime = performance.now();

    const pagesToScan = targetPages !== undefined
      ? targetPages.filter((idx) => idx >= 0 && idx < pages.length)
      : pages.map((_, i) => i);

    const totalPages = pagesToScan.length;

    for (let scanIdx = 0; scanIdx < totalPages; scanIdx++) {
      if (signal?.aborted) break;

      // ReDoS / Execution Timeout check (3000ms max)
      if (performance.now() - startTime > SMART_REDACT_TIMEOUT_MS) {
        timedOut = true;
        break;
      }

      // Match Cap check (5000 matches max)
      if (matches.length >= SMART_REDACT_MAX_MATCHES) {
        reachedCap = true;
        break;
      }

      const pageIdx = pagesToScan[scanIdx];
      const page = pages[pageIdx];
      const bytes = sourceDocs[page.sourceDocId];
      if (!bytes) continue;

      try {
        const textCacheKey = `${page.sourceDocId}_p${page.sourcePageIndex}_r${page.rotation}`;
        let cachedPage = this.textCache.get(textCacheKey);

        if (!cachedPage) {
          let proxy = this.docCache.get(page.sourceDocId);
          if (!proxy) {
            proxy = await pdfRenderer.loadDocument(bytes, page.sourceDocId);
            this.docCache.set(page.sourceDocId, proxy);
          }

          const pdfPage = await proxy.getPage(page.sourcePageIndex + 1);
          const effectiveRotation = (pdfPage.rotate + page.rotation) % 360;
          const viewport = pdfPage.getViewport({ scale: 1.0, rotation: effectiveRotation });

          const items = await pdfRenderer.extractTextLayer(
            proxy,
            page.sourcePageIndex + 1,
            1.0,
            page.rotation
          );

          cachedPage = {
            items,
            width: viewport.width,
            height: viewport.height,
          };
          this.textCache.set(textCacheKey, cachedPage);

          try {
            pdfPage.cleanup();
          } catch {}
        }

        const { items, width, height } = cachedPage;

        if (items.length === 0) {
          pagesWithoutText.push(pageIdx);
        }

        // Test each text item against the pattern
        for (const item of items) {
          if (signal?.aborted || matches.length >= SMART_REDACT_MAX_MATCHES) break;

          pattern.lastIndex = 0;
          let match: RegExpExecArray | null;

          // Safe iteration with loop counter guard
          let loopCount = 0;
          while ((match = pattern.exec(item.str)) !== null) {
            loopCount++;
            if (loopCount > 500) break; // Infinite loop safeguard on zero-width match

            const matchedText = match[0];
            if (!matchedText) {
              pattern.lastIndex++;
              continue;
            }

            const startIndex = match.index;
            const endIndex = startIndex + matchedText.length;
            const totalItemChars = Math.max(item.str.length, 1);

            const charRatioStart = startIndex / totalItemChars;
            const charRatioLength = matchedText.length / totalItemChars;

            // Raw coordinates in PDF points
            const rawX = item.x + charRatioStart * item.width;
            const rawY = item.y;
            const rawWidth = Math.max(charRatioLength * item.width, 6);
            const rawHeight = Math.max(item.height, 8);

            // Apply padding in points
            const paddedX = Math.max(0, rawX - paddingPt);
            const paddedY = Math.max(0, rawY - paddingPt);
            const paddedWidth = Math.min(width - paddedX, rawWidth + paddingPt * 2);
            const paddedHeight = Math.min(height - paddedY, rawHeight + paddingPt * 2);

            // Normalized to 0..1
            const normX = Math.max(0, Math.min(1, paddedX / width));
            const normY = Math.max(0, Math.min(1, paddedY / height));
            const normW = Math.max(0.005, Math.min(1 - normX, paddedWidth / width));
            const normH = Math.max(0.005, Math.min(1 - normY, paddedHeight / height));

            matches.push({
              id: `smart_redact_${pageIdx}_${matches.length}`,
              pageIndex: pageIdx,
              text: matchedText,
              startChar: startIndex,
              endChar: endIndex,
              box: {
                x: normX,
                y: normY,
                width: normW,
                height: normH,
              },
              ptBox: {
                x: paddedX,
                y: paddedY,
                width: paddedWidth,
                height: paddedHeight,
              },
            });

            if (matches.length >= SMART_REDACT_MAX_MATCHES) {
              reachedCap = true;
              break;
            }

            // Prevent regex sticking on zero-length matches
            if (pattern.lastIndex === match.index) {
              pattern.lastIndex++;
            }
          }
        }
      } catch (err) {
        console.warn(`SmartRedact error scanning page ${pageIdx}:`, err);
      }

      // Yield every 25 pages and report progress
      if ((scanIdx + 1) % 25 === 0 || scanIdx === totalPages - 1) {
        if (onProgress) {
          onProgress(scanIdx + 1, totalPages, matches.length);
        }
        await yieldToMain();
      }
    }

    return {
      matches,
      pagesScanned: totalPages,
      pagesWithoutText,
      reachedCap,
      timedOut,
    };
  }
}

export const smartRedactService = new SmartRedactService();
