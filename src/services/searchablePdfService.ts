import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import { PageItem } from '../store/editorStore';
import { offlineOcrService, OcrPageResult } from './offlineOcrService';
import { yieldToMain } from './yieldToMain';

export interface SearchablePdfOptions {
  ocrResults?: OcrPageResult[];
  signal?: AbortSignal;
  onProgress?: (stage: string, percent: number) => void;
}

export interface SearchablePdfResult {
  searchableBytes: Uint8Array;
  pagesInjected: number;
  wordsInjected: number;
  verified: boolean;
}

export class SearchablePdfService {
  /**
   * Injects an invisible selectable text layer into the PDF based on OCR bounding boxes
   */
  async makeSearchable(
    pdfBytes: Uint8Array,
    options: SearchablePdfOptions = {}
  ): Promise<SearchablePdfResult> {
    const { ocrResults, signal, onProgress } = options;

    onProgress?.('Loading PDF document for text layer injection...', 10);
    const pdfDoc = await PDFDocument.load(pdfBytes, { updateMetadata: false });
    const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const docPages = pdfDoc.getPages();

    let resolvedOcr = ocrResults;

    // If no pre-computed OCR results provided, run OCR on canvas
    if (!resolvedOcr) {
      onProgress?.('Extracting optical text layer...', 30);
      const tempResults: OcrPageResult[] = [];
      const loadingTask = pdfjsLib.getDocument({ data: pdfBytes.slice() });
      const jsDoc = await loadingTask.promise;

      for (let pNum = 1; pNum <= jsDoc.numPages; pNum++) {
        if (signal?.aborted) throw new Error('Searchable PDF generation cancelled');

        const page = await jsDoc.getPage(pNum);
        const viewport = page.getViewport({ scale: 1.5 });
        const canvas = document.createElement('canvas');
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        const ctx = canvas.getContext('2d')!;
        await page.render({ canvasContext: ctx, viewport }).promise;

        onProgress?.(`Recognizing text on page ${pNum} of ${jsDoc.numPages}...`, 30 + Math.round((pNum / jsDoc.numPages) * 40));
        await yieldToMain();

        const pageOcr = await offlineOcrService.recognizeCanvas(canvas, pNum - 1);
        tempResults.push(pageOcr);
        page.cleanup();
      }

      jsDoc.destroy();
      resolvedOcr = tempResults;
    }

    onProgress?.('Injecting invisible vector text layer...', 80);
    await yieldToMain();

    let wordsInjected = 0;
    let pagesInjected = 0;

    for (const pageRes of resolvedOcr) {
      if (signal?.aborted) throw new Error('Searchable PDF generation cancelled');

      const pageIdx = pageRes.pageIndex;
      if (pageIdx < 0 || pageIdx >= docPages.length) continue;

      const page = docPages[pageIdx];
      const { width: pageWidth, height: pageHeight } = page.getSize();

      if (pageRes.words.length > 0) {
        pagesInjected++;
      }

      for (const word of pageRes.words) {
        if (!word.text || !word.text.trim()) continue;

        // Convert normalized coordinates (0..1, origin top-left) to PDF points (origin bottom-left)
        const pdfX = Math.max(0, Math.min(pageWidth, word.box.x * pageWidth));
        const boxW = Math.max(4, word.box.width * pageWidth);
        const boxH = Math.max(4, word.box.height * pageHeight);
        const pdfY = Math.max(0, Math.min(pageHeight, pageHeight - (word.box.y * pageHeight + boxH)));
        
        let fontSize = Math.max(6, Math.min(boxH, 48));
        try {
          const estimatedWidth = font.widthOfTextAtSize(word.text, fontSize);
          if (estimatedWidth > boxW && estimatedWidth > 0) {
            fontSize = Math.max(4, fontSize * (boxW / estimatedWidth));
          }
        } catch {}

        try {
          // Standard invisible text rendering (opacity 0.001 preserves visual background while enabling search)
          page.drawText(word.text, {
            x: pdfX,
            y: pdfY,
            size: fontSize,
            font,
            color: rgb(0, 0, 0),
            opacity: 0.001,
          });
          wordsInjected++;
        } catch {
          // Skip glyphs outside standard Latin font range
        }
      }
    }

    onProgress?.('Saving and verifying searchable PDF...', 95);
    const searchableBytes = await pdfDoc.save({ useObjectStreams: true });

    // Verify with PDF.js that textContent is now present
    const verified = await this.verifyTextContent(searchableBytes);

    return {
      searchableBytes,
      pagesInjected,
      wordsInjected,
      verified,
    };
  }

  /**
   * Verifies that the exported PDF contains extractable text items
   */
  async verifyTextContent(bytes: Uint8Array): Promise<boolean> {
    try {
      const loadingTask = pdfjsLib.getDocument({ data: bytes.slice() });
      const doc = await loadingTask.promise;
      let totalTextChars = 0;

      for (let pNum = 1; pNum <= doc.numPages; pNum++) {
        const page = await doc.getPage(pNum);
        const content = await page.getTextContent();
        for (const item of content.items) {
          if ('str' in item) {
            totalTextChars += (item as any).str.length;
          }
        }
        page.cleanup();
      }

      doc.destroy();
      return totalTextChars > 0;
    } catch (err) {
      console.warn('Searchable PDF verification failed:', err);
      return false;
    }
  }
}

export const searchablePdfService = new SearchablePdfService();
