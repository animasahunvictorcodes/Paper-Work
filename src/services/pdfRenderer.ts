import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { thumbnailCache, releaseCanvas, releaseBitmap } from './lruCache';
import { parseFontInfo, computeExactLineMetrics } from './textMetrics';
import { deviceTierService } from './deviceTier';
import type { Annotation } from '../store/editorStore';

// Ensure worker uses local bundled file (bundled by Vite, no CDN)
if (typeof window !== 'undefined') {
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;
}

export interface FormFieldInfo {
  id: string;
  name: string;
  type: 'text' | 'checkbox' | 'radio' | 'select' | 'button';
  value: string | boolean;
  options?: { value: string; label: string }[];
  x: number;
  y: number;
  width: number;
  height: number;
  readOnly: boolean;
}

export interface RenderPageResult {
  width: number;
  height: number;
  viewportWidth: number;
  viewportHeight: number;
}

export interface DocumentOutlineItem {
  title: string;
  pageIndex?: number;
  items?: DocumentOutlineItem[];
}

export interface TextItemInfo {
  str: string;
  x: number;
  y: number;
  width: number;
  height: number;
  fontName: string;
  pdfX?: number; // baseline X in PDF points
  pdfY?: number; // baseline Y in PDF points
  pdfWidth?: number; // width in PDF points
  pdfHeight?: number; // font size in pt
  transform?: number[];
  ascentRatio?: number;
  descentRatio?: number;
  family?: 'sans-serif' | 'serif' | 'monospace';
  weight?: 'normal' | 'bold';
  style?: 'normal' | 'italic';
  matchQuality?: 'Good' | 'Approximate' | 'Limited';
  qualityReason?: string;
}

class PdfRendererService {
  private docCache: Map<string, Promise<pdfjsLib.PDFDocumentProxy>> = new Map();
  private activeCanvasTasks: WeakMap<HTMLCanvasElement, any> = new WeakMap();
  private renderCounter = 0;

  constructor() {
    this.initVisibilityListener();
  }

  public initVisibilityListener(): void {
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') {
          // Requirement 5.2: Free thumbnail caches when tab is hidden to conserve device RAM
          thumbnailCache.clear();
        }
      });
    }
  }

  clearCache() {
    for (const promise of this.docCache.values()) {
      promise.then((doc) => doc.destroy?.()).catch(() => {});
    }
    this.docCache.clear();
    thumbnailCache.clear();
  }

  async loadDocument(
    data: Uint8Array,
    docId?: string,
    password?: string
  ): Promise<pdfjsLib.PDFDocumentProxy> {
    // Generate cache key based on docId or buffer fingerprint
    const key = docId || `${data.byteLength}_${data.length > 0 ? data[0] : 0}_${data.length > 10 ? data[10] : 0}_${password || ''}`;

    if (this.docCache.has(key)) {
      try {
        return await this.docCache.get(key)!;
      } catch {
        // If cached promise rejected, remove it and try fresh
        this.docCache.delete(key);
      }
    }

    // Always clone buffer slice so the original Uint8Array in Zustand store is never detached by Web Worker transfer
    const dataClone = data.slice();

    const isBrowser = typeof window !== 'undefined';
    const base = isBrowser ? `${window.location.origin}${import.meta.env.BASE_URL || '/'}` : '';

    // Requirement C1: Bundle standard_fonts and cmaps, useSystemFonts: false, cMapPacked: true
    // Prevents mobile fallback font letter-spacing defects across main canvas, thumbnails, and edit preview
    const loadingTask = (pdfjsLib as any).getDocument({
      data: dataClone,
      password,
      isEvalSupported: false,
      enableScripting: false,
      useSystemFonts: false,
      cMapPacked: true,
      cMapUrl: isBrowser ? `${base}cmaps/` : undefined,
      standardFontDataUrl: isBrowser ? `${base}standard_fonts/` : undefined,
    });

    const promise = loadingTask.promise;
    // Evict oldest cached document proxy when > 2 docs are cached to prevent worker OOM on large PDFs
    if (this.docCache.size >= 2) {
      const oldestKey = this.docCache.keys().next().value;
      if (oldestKey !== undefined && oldestKey !== key) {
        const oldestPromise = this.docCache.get(oldestKey);
        this.docCache.delete(oldestKey);
        oldestPromise?.then((doc) => doc.destroy?.()).catch(() => {});
      }
    }
    this.docCache.set(key, promise);
    return await promise;
  }

  async renderPageToCanvas(
    pdfDoc: pdfjsLib.PDFDocumentProxy,
    pageNumber: number, // 1-based for PDF.js
    canvas: HTMLCanvasElement,
    scale: number = 1.0,
    rotation: number = 0
  ): Promise<RenderPageResult> {
    // Cancel any previous render still in flight on this canvas to prevent multiple concurrent operations
    const prevTask = this.activeCanvasTasks.get(canvas);
    if (prevTask) {
      try {
        prevTask.cancel();
      } catch {
        // ignore cancellation
      }
      this.activeCanvasTasks.delete(canvas);
    }

    const page = await pdfDoc.getPage(pageNumber);
    const tierProfile = deviceTierService.getProfile();
    const maxDpr = tierProfile.maxDpr;
    const dpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, maxDpr) : 1;
    const effectiveRotation = (page.rotate + rotation) % 360;

    // Requirement A.5: Clamp canvas size to ~16 million pixels (iOS Safari limit) to avoid crashes
    const rawViewport = page.getViewport({ scale: scale * dpr, rotation: effectiveRotation });
    const maxPixels = 16_000_000;
    let renderScale = scale * dpr;

    if (rawViewport.width * rawViewport.height > maxPixels) {
      const clampFactor = Math.sqrt(maxPixels / (rawViewport.width * rawViewport.height));
      renderScale = Math.max(0.4, scale * dpr * clampFactor);
    }

    const viewport = page.getViewport({ scale: renderScale, rotation: effectiveRotation });
    const cssViewport = page.getViewport({ scale, rotation: effectiveRotation });

    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    canvas.style.width = `${Math.floor(cssViewport.width)}px`;
    canvas.style.height = `${Math.floor(cssViewport.height)}px`;

    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not get 2D context');

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const renderContext = {
      canvasContext: ctx,
      viewport: viewport,
    };

    const renderTask = page.render(renderContext);
    this.activeCanvasTasks.set(canvas, renderTask);

    try {
      await renderTask.promise;
    } catch (err: any) {
      // If task was cancelled because user scrolled or clicked another page, return dimensions cleanly
      if (err?.name === 'RenderingCancelledException') {
        return {
          width: cssViewport.viewBox[2],
          height: cssViewport.viewBox[3],
          viewportWidth: cssViewport.width,
          viewportHeight: cssViewport.height,
        };
      }
      // Memory resilience (Requirement 5.2): Purge caches and retry once at lower quality
      console.warn('[PdfRenderer] Render failed, retrying at 75% quality...', err);
      this.clearCache();
      try {
        const retryViewport = page.getViewport({ scale: renderScale * 0.75, rotation: effectiveRotation });
        canvas.width = Math.floor(retryViewport.width);
        canvas.height = Math.floor(retryViewport.height);
        const retryCtx = canvas.getContext('2d');
        if (retryCtx) {
          retryCtx.fillStyle = '#ffffff';
          retryCtx.fillRect(0, 0, canvas.width, canvas.height);
          const retryTask = page.render({ canvasContext: retryCtx, viewport: retryViewport });
          await retryTask.promise;
          return {
            width: cssViewport.viewBox[2],
            height: cssViewport.viewBox[3],
            viewportWidth: cssViewport.width,
            viewportHeight: cssViewport.height,
          };
        }
      } catch (retryErr) {
        console.error('[PdfRenderer] Secondary render attempt failed:', retryErr);
        throw new Error('Device memory limit reached. Try closing other tabs or switching to Lite Mode in Settings.');
      }
      throw err;
    } finally {
      if (this.activeCanvasTasks.get(canvas) === renderTask) {
        this.activeCanvasTasks.delete(canvas);
      }
      try {
        if (tierProfile.isLiteMode) {
          page.cleanup();
        }
      } catch {}

      // Requirement A.3: Periodically call doc.cleanup() to evict font glyph caches
      this.renderCounter++;
      if (this.renderCounter % 35 === 0) {
        try {
          pdfDoc.cleanup();
        } catch {}
      }
    }

    return {
      width: cssViewport.viewBox[2],
      height: cssViewport.viewBox[3],
      viewportWidth: cssViewport.width,
      viewportHeight: cssViewport.height,
    };
  }

  cancelCanvasRender(canvas: HTMLCanvasElement | null): void {
    if (!canvas) return;
    const prevTask = this.activeCanvasTasks.get(canvas);
    if (prevTask) {
      try {
        prevTask.cancel();
      } catch {
        // ignore cancellation
      }
      this.activeCanvasTasks.delete(canvas);
    }
  }

  getCachedThumbnail(pageNumber: number, rotation: number = 0): string | null {
    const widths = [140, 160, 180, 200, 220, 240, 120, 100];
    for (const w of widths) {
      const cached = thumbnailCache.get(`thumb_${pageNumber}_r${rotation}_w${w}`);
      if (cached?.dataUrl) return cached.dataUrl;
    }
    return null;
  }

  async generateThumbnail(
    pdfDoc: pdfjsLib.PDFDocumentProxy,
    pageNumber: number,
    rotation: number = 0,
    targetWidth: number = 140
  ): Promise<string> {
    const cacheKey = `thumb_${pageNumber}_r${rotation}_w${targetWidth}`;
    const cached = thumbnailCache.get(cacheKey);
    if (cached?.dataUrl) {
      return cached.dataUrl;
    }

    const page = await pdfDoc.getPage(pageNumber);
    const effectiveRotation = (page.rotate + rotation) % 360;
    const unscaledViewport = page.getViewport({ scale: 1.0, rotation: effectiveRotation });
    const dpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1;
    const scale = (targetWidth / unscaledViewport.width) * dpr;
    const viewport = page.getViewport({ scale, rotation: effectiveRotation });

    const canvas = document.createElement('canvas');
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);

    const ctx = canvas.getContext('2d');
    if (!ctx) return '';

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({
      canvasContext: ctx,
      viewport: viewport,
    }).promise;

    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);

    // Save in bounded LRU cache with accurate byte accounting (Requirement A.3)
    const byteSize = Math.floor(canvas.width * canvas.height * 4);
    thumbnailCache.set(cacheKey, { dataUrl, width: canvas.width, height: canvas.height }, byteSize);

    // Cleanup canvas and page proxy immediately
    releaseCanvas(canvas);
    try {
      page.cleanup();
    } catch {}

    return dataUrl;
  }

  async extractTextLayer(
    pdfDoc: pdfjsLib.PDFDocumentProxy,
    pageNumber: number,
    scale: number = 1.0,
    rotation: number = 0
  ): Promise<TextItemInfo[]> {
    const page = await pdfDoc.getPage(pageNumber);
    const effectiveRotation = (page.rotate + rotation) % 360;
    const viewport = page.getViewport({ scale, rotation: effectiveRotation });
    const textContent = await page.getTextContent();

    interface RawItemWithBaseline extends TextItemInfo {
      baselineY: number;
    }

    const rawItems: RawItemWithBaseline[] = [];

    for (const item of textContent.items) {
      if ('str' in item && typeof item.str === 'string' && item.str.length > 0) {
        // Transform PDF coordinates to viewport coordinates
        const tx = pdfjsLib.Util.transform(viewport.transform, item.transform);
        const fontHeight = Math.hypot(tx[2], tx[3]);
        const width = item.width * scale;

        const styleObj = textContent.styles[item.fontName];
        const fontMeta = parseFontInfo(item.fontName, styleObj);
        const ascent = styleObj?.ascent ?? 0.72;
        const descent = styleObj?.descent ?? -0.21;

        const metrics = computeExactLineMetrics(
          item.transform,
          item.width,
          ascent,
          descent,
          1.0
        );

        rawItems.push({
          str: item.str,
          x: tx[4],
          y: tx[5] - fontHeight,
          baselineY: tx[5],
          width: Math.max(width, 2),
          height: fontHeight,
          fontName: fontMeta.detectedFontName,
          pdfX: metrics.pdfX,
          pdfY: metrics.pdfY,
          pdfWidth: metrics.pdfWidth,
          pdfHeight: metrics.pdfHeight,
          transform: item.transform,
          ascentRatio: ascent,
          descentRatio: descent,
          family: fontMeta.family,
          weight: fontMeta.weight,
          style: fontMeta.style,
          matchQuality: fontMeta.matchQuality,
          qualityReason: fontMeta.qualityReason,
        });
      }
    }

    if (rawItems.length === 0) return [];

    // Group items into lines based on baseline Y proximity
    // Sort all items primarily by baseline Y, then X
    rawItems.sort((a, b) => {
      const yDiff = a.baselineY - b.baselineY;
      if (Math.abs(yDiff) > 8) {
        return yDiff;
      }
      return a.x - b.x;
    });

    // Cluster items into lines by baseline proximity (within 8px tolerance or 45% fontHeight)
    const lines: RawItemWithBaseline[][] = [];
    for (const item of rawItems) {
      // Find matching line where baseline is close
      let foundLine = false;
      for (const line of lines) {
        const lineAvgY = line[0].baselineY;
        const tolerance = Math.max(line[0].height * 0.6, 12);
        if (Math.abs(item.baselineY - lineAvgY) <= tolerance) {
          line.push(item);
          foundLine = true;
          break;
        }
      }
      if (!foundLine) {
        lines.push([item]);
      }
    }

    const mergedItems: TextItemInfo[] = [];

    // Process and merge each line along its horizontal axis
    for (const line of lines) {
      mergedItems.push(...this.mergeLineItems(line));
    }

    // Filter out purely empty whitespace items from final result
    return mergedItems.filter(item => item.str.trim().length > 0);
  }

  // Helper to merge adjacent text items along a single horizontal baseline
  private mergeLineItems(line: TextItemInfo[]): TextItemInfo[] {
    if (line.length === 0) return [];
    // Sort items horizontally left-to-right
    line.sort((a, b) => a.x - b.x);

    const merged: TextItemInfo[] = [];
    let current = { ...line[0] };

    for (let i = 1; i < line.length; i++) {
      const next = line[i];
      const currentEnd = current.x + current.width;
      const gap = next.x - currentEnd;

      // Generous gap threshold to capture kerning splits and adjacent words
      // Kerning can produce negative gaps (overlaps down to -24px) or positive gaps
      const maxWordGap = Math.max(current.height * 2.8, 54);

      if (gap >= -24 && gap <= maxWordGap) {
        // Kerning split (same word) if gap is small or overlapping
        const isSameWord = gap <= 8;
        const needsSpace =
          !isSameWord &&
          !current.str.endsWith(' ') &&
          !next.str.startsWith(' ') &&
          current.str.trim().length > 0;

        current.str = current.str + (needsSpace ? ' ' : '') + next.str;
        current.width = Math.max(current.width, next.x + next.width - current.x);
        current.height = Math.max(current.height, next.height);
        current.fontName = current.fontName || next.fontName;
        if (next.pdfWidth && current.pdfWidth) {
          current.pdfWidth = (current.pdfWidth || 0) + (next.pdfWidth || 0);
        }
      } else {
        merged.push(current);
        current = { ...next };
      }
    }

    merged.push(current);
    return merged;
  }

  // AcroForm fields extractor
  async extractFormFields(
    pdfDoc: pdfjsLib.PDFDocumentProxy,
    pageNumber: number,
    scale: number = 1.0,
    rotation: number = 0
  ): Promise<FormFieldInfo[]> {
    try {
      const page = await pdfDoc.getPage(pageNumber);
      const effectiveRotation = (page.rotate + rotation) % 360;
      const viewport = page.getViewport({ scale, rotation: effectiveRotation });
      const annotations = await page.getAnnotations();

      const fields: FormFieldInfo[] = [];

      for (const a of annotations) {
        if (a.subtype === 'Widget' && a.rect) {
          const vRect = viewport.convertToViewportRectangle(a.rect);
          const vx = Math.min(vRect[0], vRect[2]);
          const vy = Math.min(vRect[1], vRect[3]);
          const vw = Math.abs(vRect[2] - vRect[0]);
          const vh = Math.abs(vRect[3] - vRect[1]);

          let type: FormFieldInfo['type'] = 'text';
          if (a.fieldType === 'Tx') {
            type = 'text';
          } else if (a.fieldType === 'Btn') {
            if (a.radioButton) {
              type = 'radio';
            } else if (a.checkBox) {
              type = 'checkbox';
            } else {
              type = 'button';
            }
          } else if (a.fieldType === 'Ch') {
            type = 'select';
          }

          const options = a.options?.map((opt: any) => ({
            value: opt.exportValue || opt.displayValue || '',
            label: opt.displayValue || opt.exportValue || '',
          }));

          fields.push({
            id: a.id || a.fieldName || `field-${fields.length}`,
            name: a.fieldName || `field-${fields.length}`,
            type,
            value: a.fieldValue ?? (type === 'checkbox' ? false : ''),
            options,
            x: vx / viewport.width,
            y: vy / viewport.height,
            width: Math.max(vw / viewport.width, 0.02),
            height: Math.max(vh / viewport.height, 0.015),
            readOnly: !!a.readOnly,
          });
        }
      }

      return fields;
    } catch {
      return [];
    }
  }

  // Extracts existing PDF vector annotations and parses supported types
  async extractExistingAnnotations(
    pdfDoc: pdfjsLib.PDFDocumentProxy,
    pageNumber: number,
    scale: number = 1.0,
    rotation: number = 0
  ): Promise<{ supported: Annotation[]; unsupported: { pageIndex: number; subtype: string; rect?: number[] }[] }> {
    try {
      const page = await pdfDoc.getPage(pageNumber);
      const effectiveRotation = (page.rotate + rotation) % 360;
      const viewport = page.getViewport({ scale, rotation: effectiveRotation });
      const rawAnnotations = await page.getAnnotations();

      const supported: Annotation[] = [];
      const unsupported: { pageIndex: number; subtype: string; rect?: number[] }[] = [];

      for (const a of rawAnnotations) {
        if (a.subtype === 'Widget') continue; // Handled by extractFormFields

        const subtype = a.subtype;
        if (!a.rect || a.rect.length < 4) {
          unsupported.push({ pageIndex: pageNumber - 1, subtype });
          continue;
        }

        const vRect = viewport.convertToViewportRectangle(a.rect);
        const vx = Math.min(vRect[0], vRect[2]);
        const vy = Math.min(vRect[1], vRect[3]);
        const vw = Math.abs(vRect[2] - vRect[0]);
        const vh = Math.abs(vRect[3] - vRect[1]);

        const normX = vx / viewport.width;
        const normY = vy / viewport.height;
        const normW = vw / viewport.width;
        const normH = vh / viewport.height;

        let color = '#c53a27';
        if (Array.isArray(a.color) && a.color.length >= 3) {
          const r = Math.round(a.color[0] * 255).toString(16).padStart(2, '0');
          const g = Math.round(a.color[1] * 255).toString(16).padStart(2, '0');
          const b = Math.round(a.color[2] * 255).toString(16).padStart(2, '0');
          color = `#${r}${g}${b}`;
        }

        const baseId = a.id || `pdf_annot_${pageNumber}_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;

        if (subtype === 'Highlight') {
          supported.push({
            id: baseId,
            type: 'highlight',
            pageIndex: pageNumber - 1,
            x: normX,
            y: normY,
            width: normW,
            height: normH,
            color: color || '#facc15',
            strokeWidth: 16,
            opacity: a.opacity ?? 0.5,
            isOriginalPdfAnnot: true,
            pdfSubtype: subtype,
            quadPoints: a.quadPoints,
          });
        } else if (subtype === 'Underline') {
          supported.push({
            id: baseId,
            type: 'underline',
            pageIndex: pageNumber - 1,
            x: normX,
            y: normY,
            width: normW,
            height: normH,
            color: color || '#2563eb',
            strokeWidth: 2,
            isOriginalPdfAnnot: true,
            pdfSubtype: subtype,
            quadPoints: a.quadPoints,
          });
        } else if (subtype === 'StrikeOut') {
          supported.push({
            id: baseId,
            type: 'strikeout',
            pageIndex: pageNumber - 1,
            x: normX,
            y: normY,
            width: normW,
            height: normH,
            color: color || '#dc2626',
            strokeWidth: 2,
            isOriginalPdfAnnot: true,
            pdfSubtype: subtype,
            quadPoints: a.quadPoints,
          });
        } else if (subtype === 'Square') {
          supported.push({
            id: baseId,
            type: 'rect',
            pageIndex: pageNumber - 1,
            x: normX,
            y: normY,
            width: normW,
            height: normH,
            color,
            strokeWidth: a.borderStyle?.width || 2,
            opacity: a.opacity ?? 1,
            isOriginalPdfAnnot: true,
            pdfSubtype: subtype,
          });
        } else if (subtype === 'Circle') {
          supported.push({
            id: baseId,
            type: 'circle',
            pageIndex: pageNumber - 1,
            x: normX,
            y: normY,
            width: normW,
            height: normH,
            color,
            strokeWidth: a.borderStyle?.width || 2,
            opacity: a.opacity ?? 1,
            isOriginalPdfAnnot: true,
            pdfSubtype: subtype,
          });
        } else if (subtype === 'Line') {
          supported.push({
            id: baseId,
            type: 'line',
            pageIndex: pageNumber - 1,
            x: normX,
            y: normY,
            width: normW,
            height: normH,
            color,
            strokeWidth: a.borderStyle?.width || 2,
            opacity: a.opacity ?? 1,
            isOriginalPdfAnnot: true,
            pdfSubtype: subtype,
          });
        } else if (subtype === 'Ink') {
          const points: { x: number; y: number }[] = [];
          if (Array.isArray(a.inkLists)) {
            for (const path of a.inkLists) {
              if (Array.isArray(path)) {
                for (let k = 0; k < path.length; k += 2) {
                  const ptV = viewport.convertToViewportPoint(path[k], path[k + 1]);
                  points.push({ x: ptV[0] / viewport.width, y: ptV[1] / viewport.height });
                }
              }
            }
          }
          supported.push({
            id: baseId,
            type: 'draw',
            pageIndex: pageNumber - 1,
            x: normX,
            y: normY,
            width: normW,
            height: normH,
            points: points.length > 0 ? points : undefined,
            color,
            strokeWidth: a.borderStyle?.width || 3,
            opacity: a.opacity ?? 1,
            isOriginalPdfAnnot: true,
            pdfSubtype: subtype,
          });
        } else if (subtype === 'FreeText') {
          supported.push({
            id: baseId,
            type: 'text',
            pageIndex: pageNumber - 1,
            x: normX,
            y: normY,
            width: Math.max(normW, 0.1),
            height: Math.max(normH, 0.03),
            text: a.contents || '',
            fontSize: a.fontSize || 14,
            color,
            strokeWidth: 1,
            isOriginalPdfAnnot: true,
            pdfSubtype: subtype,
          });
        } else if (subtype === 'Text') {
          supported.push({
            id: baseId,
            type: 'sticky-note',
            pageIndex: pageNumber - 1,
            x: normX,
            y: normY,
            width: 0.04,
            height: 0.04,
            comment: a.contents || '',
            color: '#eab308',
            strokeWidth: 1,
            isOriginalPdfAnnot: true,
            pdfSubtype: subtype,
          });
        } else if (subtype === 'Stamp') {
          supported.push({
            id: baseId,
            type: 'stamp',
            pageIndex: pageNumber - 1,
            x: normX,
            y: normY,
            width: Math.max(normW, 0.15),
            height: Math.max(normH, 0.05),
            stampText: a.contents || 'APPROVED',
            color: color || '#16a34a',
            strokeWidth: 2,
            isOriginalPdfAnnot: true,
            pdfSubtype: subtype,
          });
        } else {
          unsupported.push({
            pageIndex: pageNumber - 1,
            subtype,
            rect: a.rect,
          });
        }
      }

      return { supported, unsupported };
    } catch {
      return { supported: [], unsupported: [] };
    }
  }

  async extractOutline(pdfDoc: pdfjsLib.PDFDocumentProxy): Promise<DocumentOutlineItem[]> {
    try {
      const rawOutline = await pdfDoc.getOutline();
      if (!rawOutline || rawOutline.length === 0) return [];

      const processItems = async (items: any[]): Promise<DocumentOutlineItem[]> => {
        const result: DocumentOutlineItem[] = [];
        for (const item of items) {
          let pageIndex: number | undefined;
          if (item.dest) {
            try {
              let explicitDest = item.dest;
              if (typeof item.dest === 'string') {
                explicitDest = await pdfDoc.getDestination(item.dest);
              }
              if (Array.isArray(explicitDest) && explicitDest[0]) {
                pageIndex = await pdfDoc.getPageIndex(explicitDest[0]);
              }
            } catch {
              // ignore destination resolution failure
            }
          }

          let subItems: DocumentOutlineItem[] | undefined;
          if (item.items && item.items.length > 0) {
            subItems = await processItems(item.items);
          }

          result.push({
            title: item.title || 'Untitled Section',
            pageIndex,
            items: subItems,
          });
        }
        return result;
      };

      return await processItems(rawOutline);
    } catch {
      return [];
    }
  }
}

export const pdfRenderer = new PdfRendererService();
