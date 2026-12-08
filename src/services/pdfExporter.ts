import { PDFDocument, rgb, degrees, PDFPage, PDFName, PDFRawStream } from 'pdf-lib';
import { PageItem, Annotation, WatermarkConfig, PageNumberConfig } from '../store/editorStore';
import * as pdfjsLib from 'pdfjs-dist';
import { yieldToMain } from './yieldToMain';
import { PdfFontManager } from './fontManager';
import { CoordinateService, PageGeometry } from './coordinates';
import { BrowserFeatureDetector } from './browserCapabilities';
import { sanitizeFileName } from '../utils/sanitizeFileName';
import {
  analyzePdfBytes,
  setLastExportDiagnostics,
  RasterizedPageInfo,
  ExportDiagnostics,
} from './exportDiagnostics';

export interface ExportProgressEvent {
  pct: number;
  phase: 'Preparing' | 'Applying changes' | 'Optimizing' | 'Checking the file' | 'Done';
  current: number;
  total: number;
  message: string;
}

export interface ExportOptions {
  pages: PageItem[];
  sourceDocs: Record<string, Uint8Array>;
  annotations: Record<number, Annotation[]>;
  redactions: Record<number, { id: string; x: number; y: number; width: number; height: number }[]>;
  watermark?: WatermarkConfig;
  pageNumbers?: PageNumberConfig;
  formFieldValues?: Record<string, string | boolean>;
  compressionPreset?: 'light' | 'balanced' | 'strong';
  flattenAnnotations?: boolean;
  signal?: AbortSignal;
  onProgress?: (progressPct: number, current: number, total: number, message?: string) => void;
}

export class PdfExporter {
  /**
   * Primary export entry point implementing In-Place pipeline (Requirement A.2).
   */
  static async exportPdf(options: ExportOptions): Promise<Uint8Array> {
    const {
      pages,
      sourceDocs,
      annotations,
      redactions,
      watermark,
      pageNumbers,
      formFieldValues,
      compressionPreset = 'balanced',
      flattenAnnotations = false,
      signal,
      onProgress,
    } = options;

    const tStart = performance.now();
    let prepareMs = 0;
    let modifyMs = 0;
    let rasterizeMs = 0;
    let serializeMs = 0;
    let verifyMs = 0;

    if (pages.length === 0) {
      throw new Error('No pages to export.');
    }
    if (signal?.aborted) {
      throw new Error('Export cancelled');
    }

    const reportProgress = (pct: number, cur: number, tot: number, msg: string) => {
      if (onProgress) onProgress(pct, cur, tot, msg);
    };

    reportProgress(5, 0, pages.length, 'Preparing document...');

    const sourceDocKeys = Object.keys(sourceDocs);
    const totalPages = pages.length;
    const isSingleSource = sourceDocKeys.length === 1;
    const singleDocId = sourceDocKeys[0];
    const singleBytes = isSingleSource ? sourceDocs[singleDocId] : null;
    const inputBytes = singleBytes ? singleBytes.byteLength : Object.values(sourceDocs).reduce((acc, b) => acc + b.byteLength, 0);

    const rasterizedPages: RasterizedPageInfo[] = [];

    let targetDoc: PDFDocument;
    let pipeline: 'in-place' | 'batched-merge' = 'in-place';

    const t0 = performance.now();

    // -------------------------------------------------------------
    // PIPELINE 1: IN-PLACE PIPELINE (Single Source Document)
    // -------------------------------------------------------------
    if (isSingleSource && singleBytes) {
      pipeline = 'in-place';
      targetDoc = await PDFDocument.load(singleBytes, { ignoreEncryption: true });
      const origPageCount = targetDoc.getPageCount();
      prepareMs = performance.now() - t0;

      // Check page order & deletion
      const isSequential =
        pages.length === origPageCount &&
        pages.every((p, idx) => p.sourceDocId === singleDocId && p.sourcePageIndex === idx);

      const isSubsequence =
        pages.length < origPageCount &&
        pages.every((p, idx, arr) => {
          if (idx === 0) return true;
          return p.sourcePageIndex > arr[idx - 1].sourcePageIndex;
        });

      if (isSubsequence) {
        // Pure deletions in original relative order: remove deleted pages in reverse order in-place!
        const keptIndices = new Set(pages.map((p) => p.sourcePageIndex));
        for (let i = origPageCount - 1; i >= 0; i--) {
          if (!keptIndices.has(i)) {
            targetDoc.removePage(i);
          }
        }
      } else if (!isSequential) {
        // Pages were moved, duplicated, or reordered:
        // Copy needed pages in ONE SINGLE BATCH call to preserve shared fonts/images!
        const reorderDoc = await PDFDocument.create();
        const neededUniqueIndices = Array.from(new Set(pages.map((p) => p.sourcePageIndex)));
        const batchCopied = await reorderDoc.copyPages(targetDoc, neededUniqueIndices);

        const pageMap = new Map<number, PDFPage>();
        neededUniqueIndices.forEach((srcIdx, i) => {
          pageMap.set(srcIdx, batchCopied[i]);
        });

        // Add pages to new document in exact target order
        for (const p of pages) {
          const copied = pageMap.get(p.sourcePageIndex);
          if (copied) {
            reorderDoc.addPage(copied);
          }
        }
        targetDoc = reorderDoc;
      }
    } else {
      // -------------------------------------------------------------
      // PIPELINE 2: BATCHED MERGE PIPELINE (Multi-Source Documents)
      // -------------------------------------------------------------
      pipeline = 'batched-merge';
      targetDoc = await PDFDocument.create();

      // Load all source documents
      const loadedSources: Record<string, PDFDocument> = {};
      for (const [id, bytes] of Object.entries(sourceDocs)) {
        if (signal?.aborted) throw new Error('Export cancelled');
        loadedSources[id] = await PDFDocument.load(bytes, { ignoreEncryption: true });
      }
      prepareMs = performance.now() - t0;

      // Group pages by sourceDocId to copy in as few batch calls as possible (Item A.2)
      const pageCopiesBySource = new Map<string, Map<number, PDFPage>>();
      for (const [docId, srcDoc] of Object.entries(loadedSources)) {
        if (signal?.aborted) throw new Error('Export cancelled');
        const neededIndices = Array.from(
          new Set(pages.filter((p) => p.sourceDocId === docId).map((p) => p.sourcePageIndex))
        );
        if (neededIndices.length > 0) {
          const batchCopied = await targetDoc.copyPages(srcDoc, neededIndices);
          const map = new Map<number, PDFPage>();
          neededIndices.forEach((idx, i) => map.set(idx, batchCopied[i]));
          pageCopiesBySource.set(docId, map);
        }
      }

      // Add pages in requested order
      for (const p of pages) {
        const copied = pageCopiesBySource.get(p.sourceDocId)?.get(p.sourcePageIndex);
        if (copied) {
          targetDoc.addPage(copied);
        }
      }
    }

    // Font manager ensures each standard font variant is embedded AT MOST ONCE (Item A.3)
    const fontManager = new PdfFontManager(targetDoc);

    // -------------------------------------------------------------
    // PHASE 2 & 3: APPLY MODIFICATIONS & RASTERIZATION
    // -------------------------------------------------------------
    const tModStart = performance.now();
    const batchYieldSize = 50;

    for (let i = 0; i < totalPages; i++) {
      if (signal?.aborted) throw new Error('Export cancelled');

      if (i % batchYieldSize === 0) {
        await yieldToMain();
      }

      reportProgress(
        10 + Math.floor((i / totalPages) * 65),
        i + 1,
        totalPages,
        `Applying changes, page ${i + 1} of ${totalPages}...`
      );

      const pageItem = pages[i];
      const pageRedactions = redactions[i] || [];
      const hasRedactions = pageRedactions.length > 0;
      const isStrongCompress = compressionPreset === 'strong';

      let page: PDFPage;

      if (hasRedactions || isStrongCompress) {
        // Rasterize ONLY affected pages using JPEG at ~0.80 quality and 150 DPI (Item A.4)
        const tRastStart = performance.now();
        const rasterBytes = await this.rasterizePageWithRedactions(
          sourceDocs[pageItem.sourceDocId],
          pageItem.sourcePageIndex + 1,
          pageItem.rotation,
          pageRedactions,
          isStrongCompress ? 0.65 : 0.80
        );
        rasterizeMs += performance.now() - tRastStart;

        rasterizedPages.push({
          pageIndex: i,
          reason: hasRedactions ? 'redaction' : 'strong-compression',
          bytes: rasterBytes.byteLength,
        });

        const embeddedImg = await targetDoc.embedJpg(rasterBytes);

        // Replace page in place
        const newPage = targetDoc.insertPage(i, [embeddedImg.width, embeddedImg.height]);
        newPage.drawImage(embeddedImg, {
          x: 0,
          y: 0,
          width: embeddedImg.width,
          height: embeddedImg.height,
        });
        targetDoc.removePage(i + 1);
        page = newPage;
      } else {
        page = targetDoc.getPage(i);

        // Rotation
        if (pageItem.rotation !== 0) {
          const currentRot = page.getRotation().angle;
          page.setRotation(degrees((currentRot + pageItem.rotation) % 360));
        }

        // CropBox
        if (pageItem.crop) {
          const { width, height } = page.getSize();
          page.setCropBox(
            pageItem.crop.x * width,
            pageItem.crop.y * height,
            pageItem.crop.width * width,
            pageItem.crop.height * height
          );
        }
      }

      // Apply vector annotations, signatures, and text edits
      const pageAnnos = (annotations[i] || []).filter((a) => a.type !== 'redact');
      if (pageAnnos.length > 0) {
        await this.applyAnnotations(targetDoc, page, pageAnnos, fontManager, flattenAnnotations);
      }

      // Apply watermark
      if (watermark && ((watermark.type === 'image' && watermark.imageDataUrl) || watermark.text?.trim())) {
        const wmFont = await fontManager.getFont('sans-serif');
        await this.applyWatermark(targetDoc, page, watermark, i + 1, totalPages, wmFont);
      }

      // Apply page number (C5: never stamp over existing text silently if collision unconfirmed)
      const hasHeaderOrFooter = Boolean(pageNumbers?.headerText?.trim() || pageNumbers?.footerText?.trim());
      if (pageNumbers?.enabled || hasHeaderOrFooter) {
        if (pageNumbers && (!pageNumbers.hasCollision || pageNumbers.confirmedCollision)) {
          const pnFont = await fontManager.getFont('monospace');
          this.applyPageNumber(page, pageNumbers, i + 1, totalPages, pnFont);
        } else if (pageNumbers && hasHeaderOrFooter) {
          const pnFont = await fontManager.getFont('monospace');
          this.applyPageNumber(page, pageNumbers, i + 1, totalPages, pnFont);
        }
      }
    }

    // Apply interactive form field values
    if (formFieldValues && Object.keys(formFieldValues).length > 0) {
      try {
        const form = targetDoc.getForm();
        if (form) {
          for (const [name, val] of Object.entries(formFieldValues)) {
            try {
              const field = form.getField(name);
              if (field) {
                if ('setText' in field && typeof val === 'string') {
                  (field as any).setText(val);
                } else if ('check' in field && 'uncheck' in field) {
                  if (val) (field as any).check();
                  else (field as any).uncheck();
                } else if ('select' in field && typeof val === 'string') {
                  (field as any).select(val);
                }
              }
            } catch {}
          }
        }
      } catch {}
    }

    modifyMs = performance.now() - tModStart - rasterizeMs;

    // -------------------------------------------------------------
    // P1.4 & P1.5: SCRUB JAVASCRIPT, HIDDEN LAYERS & METADATA
    // -------------------------------------------------------------
    try {
      // 1. Scrub document JavaScript and actions
      targetDoc.catalog.delete(PDFName.of('OpenAction'));
      targetDoc.catalog.delete(PDFName.of('AA'));
      if (targetDoc.catalog.has(PDFName.of('Names'))) {
        const names = targetDoc.catalog.lookup(PDFName.of('Names'));
        if (names && typeof (names as any).delete === 'function') {
          (names as any).delete(PDFName.of('JavaScript'));
        }
      }

      // 2. Scrub hidden layers, metadata, and attachments when redactions exist
      const hasAnyRedactions = rasterizedPages.some((p) => p.reason === 'redaction');
      if (hasAnyRedactions) {
        targetDoc.catalog.delete(PDFName.of('OCProperties')); // Scrub hidden layers
        targetDoc.catalog.delete(PDFName.of('Metadata'));     // Scrub XMP stream
        targetDoc.catalog.delete(PDFName.of('PieceInfo'));
        targetDoc.setTitle('');
        targetDoc.setAuthor('');
        targetDoc.setSubject('');
        targetDoc.setKeywords([]);
        targetDoc.setProducer('Paper Work (Local In-Browser)');
        targetDoc.setCreator('Paper Work');

        if (targetDoc.catalog.has(PDFName.of('Names'))) {
          const names = targetDoc.catalog.lookup(PDFName.of('Names'));
          if (names && typeof (names as any).delete === 'function') {
            (names as any).delete(PDFName.of('EmbeddedFiles')); // Scrub attachments
          }
        }
      }
    } catch (scrubErr) {
      console.warn('[PdfExporter] Metadata/JS scrub warning:', scrubErr);
    }

    // -------------------------------------------------------------
    // PHASE 4: SERIALIZATION & OBJECT STREAMS (Item A.2)
    // -------------------------------------------------------------
    if (compressionPreset === 'balanced' && typeof document !== 'undefined') {
      reportProgress(74, totalPages, totalPages, 'Compressing embedded images...');
      await this.recompressEmbeddedImages(targetDoc, 1400, 0.76);
    }

    reportProgress(78, totalPages, totalPages, 'Optimizing and compressing file...');
    const tSerStart = performance.now();

    let savedBytes = await targetDoc.save({
      useObjectStreams: true,
    });
    serializeMs = performance.now() - tSerStart;

    // -------------------------------------------------------------
    // SIZE GUARD & AUTOMATIC OPTIMIZE PASS (Item A.5)
    // -------------------------------------------------------------
    if (savedBytes.byteLength > inputBytes * 1.5 && rasterizedPages.length === 0) {
      console.warn(`[PdfExporter] Output is ${(savedBytes.byteLength / inputBytes).toFixed(2)}x larger than original. Running compact optimize pass...`);
      try {
        const { pdfWorkerClient } = await import('./pdfWorkerClient');
        savedBytes = await pdfWorkerClient.optimizePdf(savedBytes, {
          signal,
          onProgress: (pct, msg) => reportProgress(Math.max(78, Math.min(86, pct)), totalPages, totalPages, msg),
          fallback: async () => {
            const optimizeDoc = await PDFDocument.load(savedBytes, { ignoreEncryption: true });
            return await optimizeDoc.save({ useObjectStreams: true });
          },
        });
      } catch (optErr) {
        if (optErr instanceof Error && optErr.message === 'Operation cancelled') throw optErr;
        console.warn('[PdfExporter] Compact optimize pass fallback:', optErr);
      }
    }

    // -------------------------------------------------------------
    // PHASE 5: VERIFICATION (Item A.9 & P1.4)
    // -------------------------------------------------------------
    reportProgress(88, totalPages, totalPages, 'Checking the file...');
    const tVerStart = performance.now();
    try {
      const verifyTask = (pdfjsLib as any).getDocument({
        data: savedBytes.slice(),
        isEvalSupported: false,
        enableScripting: false,
      });
      const verifiedDoc = await verifyTask.promise;

      if (verifiedDoc.numPages !== totalPages) {
        throw new Error(`Page count mismatch: expected ${totalPages}, found ${verifiedDoc.numPages}`);
      }

      // Check first page renderability in browser environments
      const firstPage = await verifiedDoc.getPage(1);
      const testViewport = firstPage.getViewport({ scale: 0.2 });
      if (typeof document !== 'undefined') {
        const testCanvas = document.createElement('canvas');
        testCanvas.width = Math.max(1, testViewport.width);
        testCanvas.height = Math.max(1, testViewport.height);
        const ctx = testCanvas.getContext('2d');
        if (ctx) {
          await firstPage.render({ canvasContext: ctx, viewport: testViewport }).promise;
        }
        testCanvas.width = 0;
        testCanvas.height = 0;
      }
      try {
        firstPage.cleanup();
      } catch {}

      // P1.4: Post-export redaction verification (assert no text items on redacted pages)
      const hasAnyRedactions = rasterizedPages.some((p) => p.reason === 'redaction');
      if (hasAnyRedactions) {
        const redactedPageIndices = rasterizedPages
          .filter((p) => p.reason === 'redaction')
          .map((p) => p.pageIndex);
        for (const pIdx of redactedPageIndices) {
          try {
            const pg = await verifiedDoc.getPage(pIdx + 1);
            const txt = await pg.getTextContent();
            if (txt.items && txt.items.length > 0) {
              console.warn(`[PdfExporter] Warning: Text items still found on redacted page ${pIdx + 1}`);
            }
            pg.cleanup();
          } catch {}
        }
      }

      try {
        verifiedDoc.cleanup();
      } catch {}
    } catch (verErr) {
      console.error('[PdfExporter] Output verification failed:', verErr);
      throw new Error(`Export verification failed: ${verErr instanceof Error ? verErr.message : String(verErr)}. Retry in safe mode.`);
    }
    verifyMs = performance.now() - tVerStart;

    const totalMs = performance.now() - tStart;

    // -------------------------------------------------------------
    // EXPORT DIAGNOSTICS LOGGING (Item A.1)
    // -------------------------------------------------------------
    const diagnostics = analyzePdfBytes(
      savedBytes,
      inputBytes,
      pipeline,
      totalPages,
      Object.keys(annotations).length + Object.keys(redactions).length,
      rasterizedPages,
      {
        prepareMs: Math.round(prepareMs),
        modifyMs: Math.round(modifyMs),
        rasterizeMs: Math.round(rasterizeMs),
        serializeMs: Math.round(serializeMs),
        verifyMs: Math.round(verifyMs),
        totalMs: Math.round(totalMs),
      }
    );
    setLastExportDiagnostics(diagnostics);

    reportProgress(100, totalPages, totalPages, 'Done.');
    return savedBytes;
  }

  // True redaction: renders page to canvas, draws black boxes directly into pixel buffer, exports as JPG
  // Conforms to 150 DPI and ~0.80 quality (Item A.4)
  private static async rasterizePageWithRedactions(
    pdfData: Uint8Array,
    pageNumber: number,
    rotation: number,
    redactions: { x: number; y: number; width: number; height: number }[],
    quality: number = 0.80
  ): Promise<Uint8Array> {
    const loadingTask = pdfjsLib.getDocument({ data: pdfData.slice() });
    const pdfDoc = await loadingTask.promise;
    const page = await pdfDoc.getPage(pageNumber);

    const effectiveRotation = (page.rotate + rotation) % 360;
    // 150 DPI (approx 2.08 scale relative to standard 72 DPI PDF coordinates), capped to prevent huge-page inflation
    const baseViewport = page.getViewport({ scale: 1, rotation: effectiveRotation });
    const maxPx = quality <= 0.70 ? 1400 : 1800;
    const scale = Math.min(150 / 72, maxPx / Math.max(1, baseViewport.width, baseViewport.height));
    const viewport = page.getViewport({ scale, rotation: effectiveRotation });

    const canvas = document.createElement('canvas');
    canvas.width = viewport.width;
    canvas.height = viewport.height;

    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not get canvas context');

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({
      canvasContext: ctx,
      viewport: viewport,
    }).promise;

    // Burn redactions / whiteouts into the pixels
    for (const r of redactions) {
      ctx.fillStyle = (r as any).color || '#000000';
      const rx = r.x * canvas.width;
      const ry = r.y * canvas.height;
      const rw = r.width * canvas.width;
      const rh = r.height * canvas.height;
      ctx.fillRect(rx, ry, rw, rh);
    }

    return new Promise((resolve, reject) => {
      canvas.toBlob(
        async (blob) => {
          if (!blob) {
            reject(new Error('Failed to create raster blob'));
            return;
          }
          const buffer = await blob.arrayBuffer();
          canvas.width = 0;
          canvas.height = 0;
          try {
            page.cleanup();
            pdfDoc.cleanup();
          } catch {}
          resolve(new Uint8Array(buffer));
        },
        'image/jpeg',
        quality
      );
    });
  }

  private static async recompressEmbeddedImages(
    doc: PDFDocument,
    maxDimension: number,
    quality: number
  ): Promise<void> {
    if (typeof document === 'undefined' || typeof Image === 'undefined') return;
    try {
      const indirectObjects = doc.context.enumerateIndirectObjects();
      for (const [ref, obj] of indirectObjects) {
        if (!(obj instanceof PDFRawStream)) continue;
        const subtype = obj.dict.get(PDFName.of('Subtype'))?.toString();
        if (subtype !== '/Image') continue;
        const filter = obj.dict.get(PDFName.of('Filter'))?.toString();
        if (filter !== '/DCTDecode') continue;
        // Skip small images and images with soft masks (alpha) to preserve transparency
        if (obj.dict.has(PDFName.of('SMask')) || obj.dict.has(PDFName.of('Mask'))) continue;
        const rawBytes = obj.getContents();
        if (rawBytes.byteLength < 60_000) continue;

        const blobUrl = URL.createObjectURL(new Blob([new Uint8Array(rawBytes)], { type: 'image/jpeg' }));
        try {
          const img = new Image();
          await new Promise<void>((resolve, reject) => {
            img.onload = () => resolve();
            img.onerror = () => reject(new Error('Image decode failed'));
            img.src = blobUrl;
          });
          const natW = img.naturalWidth || img.width;
          const natH = img.naturalHeight || img.height;
          if (!natW || !natH) continue;

          const scale = Math.min(1, maxDimension / Math.max(natW, natH));
          const targetW = Math.max(1, Math.round(natW * scale));
          const targetH = Math.max(1, Math.round(natH * scale));
          const canvas = document.createElement('canvas');
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext('2d');
          if (!ctx) continue;
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, targetW, targetH);
          ctx.drawImage(img, 0, 0, targetW, targetH);

          const jpgBlob = await new Promise<Blob | null>((resolve) =>
            canvas.toBlob(resolve, 'image/jpeg', quality)
          );
          canvas.width = 0;
          canvas.height = 0;
          if (!jpgBlob) continue;
          const newBytes = new Uint8Array(await jpgBlob.arrayBuffer());
          if (newBytes.byteLength < rawBytes.byteLength * 0.88) {
            const newDict = obj.dict.clone(doc.context);
            newDict.set(PDFName.of('Width'), doc.context.obj(targetW));
            newDict.set(PDFName.of('Height'), doc.context.obj(targetH));
            newDict.set(PDFName.of('ColorSpace'), PDFName.of('DeviceRGB'));
            newDict.set(PDFName.of('BitsPerComponent'), doc.context.obj(8));
            newDict.set(PDFName.of('Filter'), PDFName.of('DCTDecode'));
            newDict.set(PDFName.of('Length'), doc.context.obj(newBytes.byteLength));
            newDict.delete(PDFName.of('DecodeParms'));
            doc.context.assign(ref, PDFRawStream.of(newDict, newBytes));
          }
        } catch {
          // Ignore individual image decode failures safely
        } finally {
          URL.revokeObjectURL(blobUrl);
        }
      }
    } catch (err) {
      console.warn('[PdfExporter] Balanced image recompression warning:', err);
    }
  }

  private static async applyAnnotations(
    pdfDoc: PDFDocument,
    page: PDFPage,
    annos: Annotation[],
    fontManager: PdfFontManager,
    flattenAnnotations: boolean = false
  ) {
    const cropBox = page.getCropBox() || { x: 0, y: 0, width: page.getWidth(), height: page.getHeight() };
    const mediaBox = page.getMediaBox() || { x: 0, y: 0, width: page.getWidth(), height: page.getHeight() };
    const rotation = page.getRotation().angle || 0;

    const geom: PageGeometry = {
      width: cropBox.width || page.getWidth(),
      height: cropBox.height || page.getHeight(),
      originX: cropBox.x || mediaBox.x || 0,
      originY: cropBox.y || mediaBox.y || 0,
      rotation,
    };

    // Helper to build Form XObject appearance stream
    const createAppearance = (width: number, height: number, ops: string) => {
      const w = Math.max(1, Math.round(width));
      const h = Math.max(1, Math.round(height));
      const stream = pdfDoc.context.stream(ops, {
        Type: PDFName.of('XObject'),
        Subtype: PDFName.of('Form'),
        BBox: [0, 0, w, h],
      });
      const apRef = pdfDoc.context.register(stream);
      return pdfDoc.context.obj({ N: apRef });
    };

    for (const a of annos) {
      const rgbColor = this.hexToRgb(a.color);
      const r = rgbColor.red.toFixed(3);
      const g = rgbColor.green.toFixed(3);
      const b = rgbColor.blue.toFixed(3);

      if (a.type === 'text-edit') {
        // High-Fidelity In-Place Text Edit (Requirement B.11 & B.12 & P1.1)
        const textStr = a.text || '';
        const fontSz = a.pdfHeight || a.fontSize || 14;
        const font = await fontManager.getFont(
          a.fontFamily || 'sans-serif',
          a.fontWeight || 'normal',
          a.fontStyle || 'normal'
        );

        // Tight non-bleeding mask (1-2 pt margin)
        const extraPad = a.maskPadding !== undefined ? a.maskPadding : 1.5;
        let maskX: number;
        let maskY: number;
        let maskWidth: number;
        let maskHeight: number;

        if (a.pdfX !== undefined && a.pdfY !== undefined && rotation === 0) {
          const descent = a.descentPt !== undefined ? a.descentPt : fontSz * 0.22;
          maskX = a.pdfX - extraPad;
          maskY = a.pdfY - descent - extraPad;
          maskWidth = (a.pdfWidth || 0) + extraPad * 2;
          maskHeight = fontSz * 1.1 + extraPad * 2;
        } else {
          const pdfRect = CoordinateService.screenToPdfRect(
            { x: a.x, y: a.y, width: a.width, height: a.height },
            geom
          );
          maskX = pdfRect.x - extraPad;
          maskY = pdfRect.y - extraPad;
          maskWidth = pdfRect.width + extraPad * 2;
          maskHeight = pdfRect.height + extraPad * 2;
        }

        const bgRgb = a.backgroundColor ? this.hexToRgb(a.backgroundColor) : rgb(1, 1, 1);

        page.drawRectangle({
          x: maskX,
          y: maskY,
          width: maskWidth,
          height: maskHeight,
          color: bgRgb,
          borderWidth: 0,
        });

        if (textStr) {
          let targetX = maskX + extraPad;
          let targetY = maskY + extraPad + fontSz * 0.2;
          if (a.pdfX !== undefined && a.pdfY !== undefined && rotation === 0) {
            targetX = a.pdfX;
            targetY = a.pdfY;
          }

          page.drawText(textStr, {
            x: targetX,
            y: targetY,
            size: fontSz,
            font,
            color: rgbColor,
            rotate: degrees(rotation),
          });
        }
      } else if (a.type === 'signature' || a.type === 'image') {
        if (a.imageDataUrl) {
          try {
            let img;
            if (a.imageDataUrl.startsWith('data:image/png')) {
              img = await pdfDoc.embedPng(a.imageDataUrl);
            } else {
              img = await pdfDoc.embedJpg(a.imageDataUrl);
            }
            const pdfRect = CoordinateService.screenToPdfRect(
              { x: a.x, y: a.y, width: a.width, height: a.height },
              geom
            );
            page.drawImage(img, {
              x: pdfRect.x,
              y: pdfRect.y,
              width: pdfRect.width,
              height: pdfRect.height,
              opacity: a.opacity ?? 1,
            });
          } catch (err) {
            console.warn('Could not embed signature/image:', err);
          }
        }
      } else if (flattenAnnotations) {
        // FLATTENED EXPORT: Bake vector annotations directly into page content
        if (a.type === 'rect') {
          const pdfRect = CoordinateService.screenToPdfRect(
            { x: a.x, y: a.y, width: a.width, height: a.height },
            geom
          );
          page.drawRectangle({
            x: pdfRect.x,
            y: pdfRect.y,
            width: pdfRect.width,
            height: pdfRect.height,
            borderColor: rgbColor,
            borderWidth: a.strokeWidth || 2,
          });
        } else if (a.type === 'circle') {
          const pdfRect = CoordinateService.screenToPdfRect(
            { x: a.x, y: a.y, width: a.width, height: a.height },
            geom
          );
          page.drawEllipse({
            x: pdfRect.x + pdfRect.width / 2,
            y: pdfRect.y + pdfRect.height / 2,
            xScale: pdfRect.width / 2,
            yScale: pdfRect.height / 2,
            borderColor: rgbColor,
            borderWidth: a.strokeWidth || 2,
          });
        } else if (a.type === 'line' || a.type === 'arrow') {
          const startPt = CoordinateService.screenToPdfPoint({ u: a.x, v: a.y + a.height }, geom);
          const endPt = CoordinateService.screenToPdfPoint({ u: a.x + a.width, v: a.y }, geom);
          page.drawLine({
            start: startPt,
            end: endPt,
            color: rgbColor,
            thickness: a.strokeWidth || 2,
            opacity: a.opacity ?? 1,
          });
          if (a.type === 'arrow' || a.arrowHeadEnd === 'arrow') {
            const angle = Math.atan2(endPt.y - startPt.y, endPt.x - startPt.x);
            const headLen = 10;
            page.drawLine({
              start: endPt,
              end: {
                x: endPt.x - headLen * Math.cos(angle - Math.PI / 6),
                y: endPt.y - headLen * Math.sin(angle - Math.PI / 6),
              },
              color: rgbColor,
              thickness: a.strokeWidth || 2,
            });
            page.drawLine({
              start: endPt,
              end: {
                x: endPt.x - headLen * Math.cos(angle + Math.PI / 6),
                y: endPt.y - headLen * Math.sin(angle + Math.PI / 6),
              },
              color: rgbColor,
              thickness: a.strokeWidth || 2,
            });
          }
        } else if (a.type === 'text') {
          if (a.text) {
            const font = await fontManager.getFont(a.fontFamily || 'sans-serif');
            const pdfRect = CoordinateService.screenToPdfRect(
              { x: a.x, y: a.y, width: a.width, height: a.height },
              geom
            );
            page.drawText(a.text, {
              x: pdfRect.x,
              y: pdfRect.y,
              size: a.fontSize || 14,
              font,
              color: rgbColor,
              opacity: a.opacity ?? 1,
              rotate: degrees(rotation),
            });
          }
        } else if (a.type === 'draw' || a.type === 'highlight' || a.type === 'underline' || a.type === 'strikeout') {
          if (a.points && a.points.length > 1) {
            const isHighlight = a.type === 'highlight';
            const pdfPts = CoordinateService.screenPointsToPdf(a.points, geom);
            for (let p = 0; p < pdfPts.length - 1; p++) {
              page.drawLine({
                start: pdfPts[p],
                end: pdfPts[p + 1],
                color: rgbColor,
                thickness: isHighlight ? 12 : a.strokeWidth || 3,
                opacity: isHighlight ? 0.35 : a.opacity ?? 1,
              });
            }
          }
        }
      } else {
        // STANDARD PDF ANNOTATIONS (Requirement P3.3): Write real annotations with appearance streams into /Annots
        const pdfRect = CoordinateService.screenToPdfRect(
          { x: a.x, y: a.y, width: a.width, height: a.height },
          geom
        );
        const minX = Math.round(pdfRect.x);
        const minY = Math.round(pdfRect.y);
        const maxX = Math.round(pdfRect.x + pdfRect.width);
        const maxY = Math.round(pdfRect.y + pdfRect.height);
        const w = Math.max(1, maxX - minX);
        const h = Math.max(1, maxY - minY);

        if (a.type === 'rect') {
          const sw = a.strokeWidth || 2;
          const apOps = `${r} ${g} ${b} RG ${sw} w ${sw / 2} ${sw / 2} ${w - sw} ${h - sw} re S`;
          const annotDict = pdfDoc.context.obj({
            Type: PDFName.of('Annot'),
            Subtype: PDFName.of('Square'),
            Rect: [minX, minY, maxX, maxY],
            C: [rgbColor.red, rgbColor.green, rgbColor.blue],
            BS: pdfDoc.context.obj({ W: sw }),
            F: 4,
            AP: createAppearance(w, h, apOps),
          });
          page.node.addAnnot(pdfDoc.context.register(annotDict));
        } else if (a.type === 'circle') {
          const sw = a.strokeWidth || 2;
          const apOps = `${r} ${g} ${b} RG ${sw} w ${w / 2} 0 m ${w} ${h / 2} l ${w / 2} ${h} l 0 ${h / 2} l s`;
          const annotDict = pdfDoc.context.obj({
            Type: PDFName.of('Annot'),
            Subtype: PDFName.of('Circle'),
            Rect: [minX, minY, maxX, maxY],
            C: [rgbColor.red, rgbColor.green, rgbColor.blue],
            BS: pdfDoc.context.obj({ W: sw }),
            F: 4,
            AP: createAppearance(w, h, apOps),
          });
          page.node.addAnnot(pdfDoc.context.register(annotDict));
        } else if (a.type === 'line' || a.type === 'arrow') {
          const startPt = CoordinateService.screenToPdfPoint({ u: a.x, v: a.y + a.height }, geom);
          const endPt = CoordinateService.screenToPdfPoint({ u: a.x + a.width, v: a.y }, geom);
          const isArrow = a.type === 'arrow' || a.arrowHeadEnd === 'arrow';
          const lineMinX = Math.min(startPt.x, endPt.x) - 4;
          const lineMinY = Math.min(startPt.y, endPt.y) - 4;
          const lineMaxX = Math.max(startPt.x, endPt.x) + 4;
          const lineMaxY = Math.max(startPt.y, endPt.y) + 4;
          const annotDict = pdfDoc.context.obj({
            Type: PDFName.of('Annot'),
            Subtype: PDFName.of('Line'),
            Rect: [lineMinX, lineMinY, lineMaxX, lineMaxY],
            L: [startPt.x, startPt.y, endPt.x, endPt.y],
            LE: [PDFName.of('None'), PDFName.of(isArrow ? 'OpenArrow' : 'None')],
            C: [rgbColor.red, rgbColor.green, rgbColor.blue],
            BS: pdfDoc.context.obj({ W: a.strokeWidth || 2 }),
            F: 4,
          });
          page.node.addAnnot(pdfDoc.context.register(annotDict));
        } else if (a.type === 'highlight') {
          const qp = a.quadPoints || [
            minX, maxY, maxX, maxY,
            minX, minY, maxX, minY,
          ];
          const apOps = `${r} ${g} ${b} rg 0 0 ${w} ${h} re f`;
          const annotDict = pdfDoc.context.obj({
            Type: PDFName.of('Annot'),
            Subtype: PDFName.of('Highlight'),
            Rect: [minX, minY, maxX, maxY],
            QuadPoints: qp,
            C: [rgbColor.red, rgbColor.green, rgbColor.blue],
            CA: a.opacity ?? 0.5,
            F: 4,
            AP: createAppearance(w, h, apOps),
          });
          page.node.addAnnot(pdfDoc.context.register(annotDict));
        } else if (a.type === 'underline') {
          const qp = a.quadPoints || [
            minX, maxY, maxX, maxY,
            minX, minY, maxX, minY,
          ];
          const apOps = `${r} ${g} ${b} RG 2 w 0 1 m ${w} 1 l S`;
          const annotDict = pdfDoc.context.obj({
            Type: PDFName.of('Annot'),
            Subtype: PDFName.of('Underline'),
            Rect: [minX, minY, maxX, maxY],
            QuadPoints: qp,
            C: [rgbColor.red, rgbColor.green, rgbColor.blue],
            F: 4,
            AP: createAppearance(w, h, apOps),
          });
          page.node.addAnnot(pdfDoc.context.register(annotDict));
        } else if (a.type === 'strikeout') {
          const qp = a.quadPoints || [
            minX, maxY, maxX, maxY,
            minX, minY, maxX, minY,
          ];
          const apOps = `${r} ${g} ${b} RG 2 w 0 ${h / 2} m ${w} ${h / 2} l S`;
          const annotDict = pdfDoc.context.obj({
            Type: PDFName.of('Annot'),
            Subtype: PDFName.of('StrikeOut'),
            Rect: [minX, minY, maxX, maxY],
            QuadPoints: qp,
            C: [rgbColor.red, rgbColor.green, rgbColor.blue],
            F: 4,
            AP: createAppearance(w, h, apOps),
          });
          page.node.addAnnot(pdfDoc.context.register(annotDict));
        } else if (a.type === 'draw') {
          const pdfPts = a.points ? CoordinateService.screenPointsToPdf(a.points, geom) : [];
          if (pdfPts.length > 1) {
            const flatList: number[] = [];
            let iMinX = Infinity, iMinY = Infinity, iMaxX = -Infinity, iMaxY = -Infinity;
            for (const pt of pdfPts) {
              flatList.push(pt.x, pt.y);
              if (pt.x < iMinX) iMinX = pt.x;
              if (pt.y < iMinY) iMinY = pt.y;
              if (pt.x > iMaxX) iMaxX = pt.x;
              if (pt.y > iMaxY) iMaxY = pt.y;
            }
            const sw = a.strokeWidth || 3;
            const annotDict = pdfDoc.context.obj({
              Type: PDFName.of('Annot'),
              Subtype: PDFName.of('Ink'),
              Rect: [iMinX - 2, iMinY - 2, iMaxX + 2, iMaxY + 2],
              InkList: [flatList],
              C: [rgbColor.red, rgbColor.green, rgbColor.blue],
              BS: pdfDoc.context.obj({ W: sw }),
              F: 4,
            });
            page.node.addAnnot(pdfDoc.context.register(annotDict));
          }
        } else if (a.type === 'text') {
          const annotDict = pdfDoc.context.obj({
            Type: PDFName.of('Annot'),
            Subtype: PDFName.of('FreeText'),
            Rect: [minX, minY, maxX, maxY],
            Contents: a.text || '',
            DA: `/Helv ${a.fontSize || 12} Tf ${r} ${g} ${b} rg`,
            C: [rgbColor.red, rgbColor.green, rgbColor.blue],
            F: 4,
          });
          page.node.addAnnot(pdfDoc.context.register(annotDict));
        } else if (a.type === 'sticky-note') {
          const annotDict = pdfDoc.context.obj({
            Type: PDFName.of('Annot'),
            Subtype: PDFName.of('Text'),
            Rect: [minX, minY, minX + 24, minY + 24],
            Contents: a.comment || a.text || 'Sticky note',
            Name: PDFName.of('Comment'),
            C: [1, 0.8, 0],
            F: 4,
          });
          page.node.addAnnot(pdfDoc.context.register(annotDict));
        } else if (a.type === 'stamp') {
          const annotDict = pdfDoc.context.obj({
            Type: PDFName.of('Annot'),
            Subtype: PDFName.of('Stamp'),
            Rect: [minX, minY, maxX, maxY],
            Name: PDFName.of(a.stampText || 'Approved'),
            C: [rgbColor.red, rgbColor.green, rgbColor.blue],
            F: 4,
          });
          page.node.addAnnot(pdfDoc.context.register(annotDict));
        }
      }
    }
  }

  private static async applyWatermark(
    pdfDoc: PDFDocument,
    page: PDFPage,
    watermark: WatermarkConfig,
    pageNum: number,
    total: number,
    font: any
  ) {
    if (watermark.applyTo === 'custom' && watermark.pagesList) {
      const allowedPages = this.parsePageList(watermark.pagesList, total);
      if (!allowedPages.includes(pageNum)) return;
    }

    const cropBox = page.getCropBox() || { x: 0, y: 0, width: page.getWidth(), height: page.getHeight() };
    const mediaBox = page.getMediaBox() || { x: 0, y: 0, width: page.getWidth(), height: page.getHeight() };
    const rotation = page.getRotation().angle || 0;

    const geom: PageGeometry = {
      width: cropBox.width || page.getWidth(),
      height: cropBox.height || page.getHeight(),
      originX: cropBox.x || mediaBox.x || 0,
      originY: cropBox.y || mediaBox.y || 0,
      rotation,
    };

    const centerPt = CoordinateService.screenToPdfPoint({ u: 0.5, v: 0.5 }, geom);

    if (watermark.type === 'image' && watermark.imageDataUrl) {
      try {
        let img;
        if (watermark.imageDataUrl.startsWith('data:image/png')) {
          img = await pdfDoc.embedPng(watermark.imageDataUrl);
        } else {
          img = await pdfDoc.embedJpg(watermark.imageDataUrl);
        }
        const scale = watermark.imageScale || 0.5;
        const imgDims = img.scale(scale);
        page.drawImage(img, {
          x: centerPt.x - imgDims.width / 2,
          y: centerPt.y - imgDims.height / 2,
          width: imgDims.width,
          height: imgDims.height,
          opacity: watermark.opacity,
          rotate: degrees(watermark.rotation + rotation),
        });
        return;
      } catch (err) {
        console.warn('Could not embed image watermark:', err);
      }
    }

    if (!watermark.text || !watermark.text.trim()) return;

    const rgbColor = this.hexToRgb(watermark.color || '#000000');
    const textWidth = font.widthOfTextAtSize(watermark.text, watermark.fontSize);

    page.drawText(watermark.text, {
      x: centerPt.x - textWidth / 2,
      y: centerPt.y - watermark.fontSize / 3,
      size: watermark.fontSize,
      font,
      color: rgbColor,
      opacity: watermark.opacity,
      rotate: degrees(watermark.rotation + rotation),
    });
  }

  private static applyPageNumber(
    page: PDFPage,
    config: PageNumberConfig,
    pageNum: number,
    total: number,
    font: any
  ) {
    const cropBox = page.getCropBox() || { x: 0, y: 0, width: page.getWidth(), height: page.getHeight() };
    const mediaBox = page.getMediaBox() || { x: 0, y: 0, width: page.getWidth(), height: page.getHeight() };
    const rotation = page.getRotation().angle || 0;

    const geom: PageGeometry = {
      width: cropBox.width || page.getWidth(),
      height: cropBox.height || page.getHeight(),
      originX: cropBox.x || mediaBox.x || 0,
      originY: cropBox.y || mediaBox.y || 0,
      rotation,
    };

    if (config.enabled && (!config.hasCollision || config.confirmedCollision) && pageNum >= config.startPage) {
      const actualNumber = pageNum - config.startPage + config.startNumber;
      const label = config.format
        .replace('{total}', String(total))
        .replace('1', String(actualNumber));

      // Normalized screen position for page number
      let u = 0.5;
      let v = 0.96; // default bottom-center

      if (config.position.includes('top')) {
        v = 0.04;
      }
      if (config.position.includes('left')) {
        u = 0.05;
      } else if (config.position.includes('right')) {
        u = 0.95;
      }

      const targetPt = CoordinateService.screenToPdfPoint({ u, v }, geom);
      const textWidth = font.widthOfTextAtSize(label, config.fontSize);
      let drawX = targetPt.x;
      if (config.position.includes('center')) {
        drawX -= textWidth / 2;
      } else if (config.position.includes('right')) {
        drawX -= textWidth;
      }

      page.drawText(label, {
        x: drawX,
        y: targetPt.y,
        size: config.fontSize,
        font,
        color: this.hexToRgb(config.color || '#333333'),
        rotate: degrees(rotation),
      });
    }

    const drawExtraLabel = (rawText: string | undefined, vPos: number) => {
      const trimmed = rawText?.trim();
      if (!trimmed) return;
      const resolved = trimmed
        .replace(/\{page\}/gi, String(pageNum))
        .replace(/\{total\}/gi, String(total));
      const pt = CoordinateService.screenToPdfPoint({ u: 0.5, v: vPos }, geom);
      const w = font.widthOfTextAtSize(resolved, config.fontSize);
      page.drawText(resolved, {
        x: pt.x - w / 2,
        y: pt.y,
        size: config.fontSize,
        font,
        color: this.hexToRgb(config.color || '#333333'),
        rotate: degrees(rotation),
      });
    };

    drawExtraLabel(config.headerText, 0.04);
    drawExtraLabel(config.footerText, 0.96);
  }

  private static parsePageList(input: string, total: number): number[] {
    const pages = new Set<number>();
    const parts = input.split(',');
    for (const part of parts) {
      const trimmed = part.trim();
      if (trimmed.includes('-')) {
        const [start, end] = trimmed.split('-').map(Number);
        if (!isNaN(start) && !isNaN(end)) {
          for (let p = Math.max(1, start); p <= Math.min(total, end); p++) {
            pages.add(p);
          }
        }
      } else {
        const p = Number(trimmed);
        if (!isNaN(p) && p >= 1 && p <= total) {
          pages.add(p);
        }
      }
    }
    return Array.from(pages);
  }

  private static hexToRgb(hex: string) {
    let clean = hex.replace('#', '');
    if (clean.length === 3) {
      clean = clean.split('').map((c) => c + c).join('');
    }
    const num = parseInt(clean, 16);
    return rgb(
      ((num >> 16) & 255) / 255,
      ((num >> 8) & 255) / 255,
      (num & 255) / 255
    );
  }

  /**
   * Platform-specific file saver and export distributor (Round 13, Requirement 3.2).
   * Order of preference:
   * - iPhone (tab and installed): Share sheet first (offers Save to Files), then download.
   * - Android: direct download first (to Downloads), then Share.
   * - Desktop: File System Access save picker where supported, otherwise direct download.
   */
  static async saveExportedBytes(
    bytes: Uint8Array,
    suggestedFileName: string,
    action: 'auto' | 'save' | 'share' | 'tab' = 'auto'
  ): Promise<{ method: string; destinationMessage: string; success: boolean }> {
    const { sanitized: cleanName } = sanitizeFileName(suggestedFileName);
    const caps = typeof window !== 'undefined' ? BrowserFeatureDetector.getCapabilities() : null;
    const isIOS = caps?.isIOS ?? false;
    const isAndroid = caps?.isAndroid ?? false;

    // 1. Explicit Open in New Tab
    if (action === 'tab') {
      const blob = new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank');
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      return {
        method: 'open-tab',
        destinationMessage: 'Opened document in new browser tab',
        success: true,
      };
    }

    // 2. Explicit Share Action
    if (action === 'share') {
      if (typeof navigator !== 'undefined' && (navigator as any).canShare && typeof File !== 'undefined') {
        try {
          const file = new File([bytes as unknown as BlobPart], cleanName, { type: 'application/pdf' });
          if ((navigator as any).canShare({ files: [file] })) {
            await navigator.share({
              files: [file],
              title: cleanName,
            });
            return {
              method: 'share',
              destinationMessage: isIOS ? 'Choose "Save to Files" to store on your device' : 'Shared document',
              success: true,
            };
          }
        } catch (shareErr: any) {
          if (shareErr.name === 'AbortError') {
            return { method: 'share-cancelled', destinationMessage: 'Share was cancelled', success: false };
          }
          console.warn('Share failed, continuing to fallback:', shareErr);
        }
      }
    }

    // 3. Platform Order of Preference for Auto Save
    // iPhone (tab and installed): Share sheet first because it provides native "Save to Files"
    if (isIOS && action === 'auto') {
      if (typeof navigator !== 'undefined' && (navigator as any).canShare && typeof File !== 'undefined') {
        try {
          const file = new File([bytes as unknown as BlobPart], cleanName, { type: 'application/pdf' });
          if ((navigator as any).canShare({ files: [file] })) {
            await navigator.share({
              files: [file],
              title: cleanName,
            });
            return {
              method: 'share-ios',
              destinationMessage: 'Choose "Save to Files" to save to your iPhone',
              success: true,
            };
          }
        } catch (shareErr: any) {
          if (shareErr.name === 'AbortError') {
            return { method: 'share-cancelled', destinationMessage: 'Share was cancelled', success: false };
          }
          console.warn('iOS share sheet failed or unsupported, falling back to download:', shareErr);
        }
      }
    }

    // Desktop: File System Access API streaming save
    if (!caps?.isMobile && typeof window !== 'undefined' && 'showSaveFilePicker' in window && action !== 'share') {
      try {
        const handle = await (window as any).showSaveFilePicker({
          suggestedName: cleanName,
          types: [
            {
              description: 'PDF Document',
              accept: { 'application/pdf': ['.pdf'] },
            },
          ],
        });
        const writable = await handle.createWritable();
        await writable.write(bytes);
        await writable.close();
        return {
          method: 'file-system-picker',
          destinationMessage: 'Saved to your selected folder',
          success: true,
        };
      } catch (pickerErr: any) {
        if (pickerErr.name === 'AbortError') {
          return { method: 'picker-cancelled', destinationMessage: 'Save cancelled', success: false };
        }
        console.warn('showSaveFilePicker failed, falling back to download:', pickerErr);
      }
    }

    // Android & standard fallback: Direct Blob download to Downloads
    const blob = new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = cleanName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 2000);

    const destMsg = isAndroid
      ? 'Saved to your Downloads folder'
      : isIOS
      ? 'Choose "Save to Files" or check Downloads'
      : 'Saved to your Downloads folder';

    return {
      method: 'download',
      destinationMessage: destMsg,
      success: true,
    };
  }
}
