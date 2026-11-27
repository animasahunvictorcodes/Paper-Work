import { PageItem } from '../store/editorStore';
import { pdfRenderer, TextItemInfo } from './pdfRenderer';
import { yieldToMain } from './yieldToMain';
import * as pdfjsLib from 'pdfjs-dist';

export interface SearchMatch {
  id: string;
  pageIndex: number; // 0-based index in pages array
  sourcePageIndex: number;
  text: string;
  matchIndex: number; // 0..totalMatches - 1
  box: {
    x: number; // 0..1 normalized
    y: number; // 0..1 normalized
    width: number; // 0..1 normalized
    height: number; // 0..1 normalized
  };
}

export interface SearchOptions {
  sourceDocs: Record<string, Uint8Array>;
  pages: PageItem[];
  query: string;
  caseSensitive?: boolean;
  signal?: AbortSignal;
  chunkSize?: number;
  onProgress?: (scannedPages: number, totalPages: number, matchesFound: number) => void;
}

class DocumentSearchService {
  private docCache = new Map<string, pdfjsLib.PDFDocumentProxy>();
  // Lazy page text cache to avoid repeated text extractions (Item 6 & 10)
  private textCache = new Map<string, { items: TextItemInfo[]; width: number; height: number }>();

  public clearCache(): void {
    this.docCache.clear();
    this.textCache.clear();
  }

  /**
   * Search incrementally with yielding, cancellation, live progress, and text caching.
   */
  async searchDocument(options: SearchOptions): Promise<SearchMatch[]> {
    const {
      sourceDocs,
      pages,
      query,
      caseSensitive = false,
      signal,
      chunkSize = 50,
      onProgress,
    } = options;

    const trimmed = query.trim();
    if (!trimmed || pages.length === 0) return [];

    const matches: SearchMatch[] = [];
    const normalizedQuery = caseSensitive ? trimmed : trimmed.toLowerCase();
    let globalMatchCounter = 0;
    const totalPages = pages.length;

    for (let pageIdx = 0; pageIdx < totalPages; pageIdx++) {
      if (signal?.aborted) {
        return matches;
      }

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

        for (const item of items) {
          const itemText = caseSensitive ? item.str : item.str.toLowerCase();
          let startIndex = 0;

          while ((startIndex = itemText.indexOf(normalizedQuery, startIndex)) !== -1) {
            const charRatioStart = startIndex / Math.max(item.str.length, 1);
            const charRatioLength = normalizedQuery.length / Math.max(item.str.length, 1);

            const matchX = item.x + charRatioStart * item.width;
            const matchWidth = Math.max(charRatioLength * item.width, 10);

            // Normalize to 0..1
            const normX = Math.max(0, Math.min(1, matchX / width));
            const normY = Math.max(0, Math.min(1, item.y / height));
            const normW = Math.max(0.01, Math.min(1 - normX, matchWidth / width));
            const normH = Math.max(0.008, Math.min(1 - normY, item.height / height));

            matches.push({
              id: `match_${pageIdx}_${globalMatchCounter}`,
              pageIndex: pageIdx,
              sourcePageIndex: page.sourcePageIndex,
              text: item.str.slice(startIndex, startIndex + trimmed.length),
              matchIndex: globalMatchCounter,
              box: {
                x: normX,
                y: normY,
                width: normW,
                height: normH,
              },
            });

            globalMatchCounter++;
            startIndex += normalizedQuery.length;
          }
        }
      } catch (err) {
        console.warn(`Search error on page ${pageIdx}:`, err);
      }

      // Yield every chunkSize pages or report progress
      if ((pageIdx + 1) % chunkSize === 0 || pageIdx === totalPages - 1) {
        if (onProgress) {
          onProgress(pageIdx + 1, totalPages, matches.length);
        }
        await yieldToMain();
      }
    }

    return matches;
  }
}

export const documentSearch = new DocumentSearchService();
