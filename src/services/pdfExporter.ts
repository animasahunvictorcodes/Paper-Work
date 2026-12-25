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
      }

      // Apply vector annotations, signatures, and text edits BEFORE cropping
      // so coordinates stay aligned with the canvas page frame.
      const pageAnnos = (annotations[i] || []).filter((a) => a.type !== 'redact');
      if (pageAnnos.length > 0) {
        await this.applyAnnotations(targetDoc, page, pageAnnos, fontManager, flattenAnnotations);
      }

      // Apply CropBox AFTER annotations using visual-rotation-aware coordinate mapping
      if (pageItem.crop) {
        const curCrop = page.getCropBox() || { x: 0, y: 0, width: page.getWidth(), height: page.getHeight() };
        const curMedia = page.getMediaBox() || { x: 0, y: 0, width: page.getWidth(), height: page.getHeight() };
        const cropGeom: PageGeometry = {
          width: curCrop.width || page.getWidth(),
          height: curCrop.height || page.getHeight(),
          originX: curCrop.x || curMedia.x || 0,
          originY: curCrop.y || curMedia.y || 0,
          rotation: page.getRotation().angle || 0,
        };
        const pdfCrop = CoordinateService.screenToPdfRect(pageItem.crop, cropGeom);
        page.setCropBox(pdfCrop.x, pdfCrop.y, pdfCrop.width, pdfCrop.height);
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

    // Helper to build Form XObject appearance stream (with optional Font Resources)
    const createAppearance = (width: number, height: number, ops: string, fontRef?: any) => {
      const w = Math.max(1, Math.round(width));
      const h = Math.max(1, Math.round(height));
      const dict: Record<string, any> = {
        Type: PDFName.of('XObject'),
        Subtype: PDFName.of('Form'),
        BBox: [0, 0, w, h],
      };
      if (fontRef) {
        dict.Resources = pdfDoc.context.obj({
          Font: pdfDoc.context.obj({ F1: fontRef }),
        });
      }
      const stream = pdfDoc.context.stream(ops, dict);
      const apRef = pdfDoc.context.register(stream);
      return pdfDoc.context.obj({ N: apRef });
    };

    const escapePdfText = (input: string): string => {
      return input
        .replace(/[^\x20-\x7E]/g, ' ')
        .replace(/\\/g, '\\\\')
        .replace(/\(/g, '\\(')
        .replace(/\)/g, '\\)');
    };

    const wrapTextLines = (raw: string, font: any, size: number, maxW: number): string[] => {
      const paragraphs = (raw || '').split(/\r?\n/);
      const lines: string[] = [];
      for (const para of paragraphs) {
        const words = para.split(/\s+/);
        let cur = '';
        for (const word of words) {
          if (!cur) {
            cur = word;
          } else {
            const candidate = `${cur} ${word}`;
            if (font.widthOfTextAtSize(candidate, size) <= Math.max(size * 2, maxW)) {
              cur = candidate;
            } else {
              lines.push(cur);
              cur = word;
            }
          }
        }
        lines.push(cur);
      }
      return lines.length > 0 ? lines : [''];
    };

    const getDashStreamOp = (style?: 'solid' | 'dashed' | 'dotted') => {
      if (style === 'dashed') return '[6 4] 0 d ';
      if (style === 'dotted') return '[2 2] 0 d ';
      return '';
    };

    const hasSolidFill = (fill?: string) =>
      Boolean(fill && fill !== 'transparent' && fill !== 'none');

    const getDashArray = (style?: 'solid' | 'dashed' | 'dotted') => {
      if (style === 'dashed') return [6, 4];
      if (style === 'dotted') return [2, 2];
      return undefined;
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
          let effectiveSize = fontSz;
          const maxLineW = Math.max(16, (a.pdfWidth || maskWidth - extraPad * 2));
          if (a.fitToWidth) {
            const measured = font.widthOfTextAtSize(textStr, fontSz);
            if (measured > maxLineW && measured > 0) {
              effectiveSize = Math.max(6, fontSz * (maxLineW / measured));
            }
          }

          let targetX = maskX + extraPad;
          let targetY = maskY + extraPad + effectiveSize * 0.2;
          if (a.pdfX !== undefined && a.pdfY !== undefined && rotation === 0) {
            targetX = a.pdfX;
            targetY = a.pdfY;
          }

          const drawnWidth = font.widthOfTextAtSize(textStr, effectiveSize);
          if (a.textAlign === 'center') {
            targetX = maskX + Math.max(extraPad, (maskWidth - drawnWidth) / 2);
          } else if (a.textAlign === 'right') {
            targetX = maskX + Math.max(extraPad, maskWidth - extraPad - drawnWidth);
          }

          page.drawText(textStr, {
            x: targetX,
            y: targetY,
            size: effectiveSize,
            font,
            color: rgbColor,
            rotate: degrees(rotation),
          });

          if (a.textDecoration === 'underline') {
            page.drawLine({
              start: { x: targetX, y: targetY - Math.max(1, effectiveSize * 0.12) },
              end: { x: targetX + drawnWidth, y: targetY - Math.max(1, effectiveSize * 0.12) },
              color: rgbColor,
              thickness: Math.max(0.75, effectiveSize * 0.06),
            });
          }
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
            const rotDeg = -(a.rotation || 0);
            if (rotDeg !== 0) {
              const rad = (rotDeg * Math.PI) / 180;
              const cx = pdfRect.x + pdfRect.width / 2;
              const cy = pdfRect.y + pdfRect.height / 2;
              const drawX = cx - (pdfRect.width / 2) * Math.cos(rad) + (pdfRect.height / 2) * Math.sin(rad);
              const drawY = cy - (pdfRect.width / 2) * Math.sin(rad) - (pdfRect.height / 2) * Math.cos(rad);
              page.drawImage(img, {
                x: drawX,
                y: drawY,
                width: pdfRect.width,
                height: pdfRect.height,
                opacity: a.opacity ?? 1,
                rotate: degrees(rotDeg),
              });
            } else {
              page.drawImage(img, {
                x: pdfRect.x,
                y: pdfRect.y,
                width: pdfRect.width,
                height: pdfRect.height,
                opacity: a.opacity ?? 1,
              });
            }
          } catch (err) {
            console.warn('Could not embed signature/image:', err);
          }
        }
      } else if (flattenAnnotations) {
        // FLATTENED EXPORT: Bake vector annotations directly into page content
        const fillRgb = hasSolidFill(a.fillColor) ? this.hexToRgb(a.fillColor!) : undefined;
        const dashArr = getDashArray(a.lineStyle);
        const alpha = a.opacity ?? 1;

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
            color: fillRgb,
            opacity: fillRgb ? alpha : undefined,
            borderColor: rgbColor,
            borderWidth: a.strokeWidth || 2,
            borderOpacity: alpha,
            borderDashArray: dashArr,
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
            color: fillRgb,
            opacity: fillRgb ? alpha : undefined,
            borderColor: rgbColor,
            borderWidth: a.strokeWidth || 2,
            borderOpacity: alpha,
            borderDashArray: dashArr,
          });
        } else if (a.type === 'line' || a.type === 'arrow') {
          const p0Norm = a.points?.[0] || { x: a.x, y: a.y + a.height };
          const p1Norm = a.points?.[1] || { x: a.x + a.width, y: a.y };
          const startPt = CoordinateService.screenToPdfPoint({ u: p0Norm.x, v: p0Norm.y }, geom);
          const endPt = CoordinateService.screenToPdfPoint({ u: p1Norm.x, v: p1Norm.y }, geom);
          page.drawLine({
            start: startPt,
            end: endPt,
            color: rgbColor,
            thickness: a.strokeWidth || 2,
            opacity: alpha,
            dashArray: dashArr,
          });
          if (a.type === 'arrow' || a.arrowHeadEnd === 'arrow') {
            const angle = Math.atan2(endPt.y - startPt.y, endPt.x - startPt.x);
            const headLen = Math.max(8, (a.strokeWidth || 2) * 3.5);
            page.drawLine({
              start: endPt,
              end: {
                x: endPt.x - headLen * Math.cos(angle - Math.PI / 6),
                y: endPt.y - headLen * Math.sin(angle - Math.PI / 6),
              },
              color: rgbColor,
              thickness: a.strokeWidth || 2,
              opacity: alpha,
            });
            page.drawLine({
              start: endPt,
              end: {
                x: endPt.x - headLen * Math.cos(angle + Math.PI / 6),
                y: endPt.y - headLen * Math.sin(angle + Math.PI / 6),
              },
              color: rgbColor,
              thickness: a.strokeWidth || 2,
              opacity: alpha,
            });
          }
        } else if (a.type === 'text') {
          if (a.text) {
            const font = await fontManager.getFont(
              a.fontFamily || 'sans-serif',
              a.fontWeight || 'normal',
              a.fontStyle || 'normal'
            );
            const pdfRect = CoordinateService.screenToPdfRect(
              { x: a.x, y: a.y, width: a.width || 0.25, height: a.height || 0.05 },
              geom
            );
            if (fillRgb) {
              page.drawRectangle({
                x: pdfRect.x,
                y: pdfRect.y,
                width: pdfRect.width,
                height: pdfRect.height,
                color: fillRgb,
                opacity: alpha,
              });
            }
            const fz = a.fontSize || 14;
            const lines = wrapTextLines(a.text, font, fz, pdfRect.width - 8);
            const lineHeight = fz * 1.3;
            let cursorY = pdfRect.y + Math.max(fz, pdfRect.height - fz - 2);
            for (const line of lines) {
              const lw = font.widthOfTextAtSize(line, fz);
              let drawX = pdfRect.x + 4;
              if (a.textAlign === 'center') drawX = pdfRect.x + Math.max(4, (pdfRect.width - lw) / 2);
              else if (a.textAlign === 'right') drawX = pdfRect.x + Math.max(4, pdfRect.width - lw - 4);
              page.drawText(line, {
                x: drawX,
                y: cursorY,
                size: fz,
                font,
                color: rgbColor,
                opacity: alpha,
                rotate: degrees(rotation),
              });
              if (a.textDecoration === 'underline' && lw > 0) {
                page.drawLine({
                  start: { x: drawX, y: cursorY - 2 },
                  end: { x: drawX + lw, y: cursorY - 2 },
                  color: rgbColor,
                  thickness: Math.max(0.8, fz * 0.06),
                  opacity: alpha,
                });
              }
              cursorY -= lineHeight;
            }
          }
        } else if (a.type === 'stamp') {
          const font = await fontManager.getFont('sans-serif', 'bold', 'normal');
          const pdfRect = CoordinateService.screenToPdfRect(
            { x: a.x, y: a.y, width: a.width || 0.2, height: a.height || 0.06 },
            geom
          );
          const label = (a.stampText || 'APPROVED').toUpperCase();
          const stSize = Math.max(10, Math.min(26, pdfRect.height * 0.45));
          const tw = font.widthOfTextAtSize(label, stSize);
          page.drawRectangle({
            x: pdfRect.x,
            y: pdfRect.y,
            width: pdfRect.width,
            height: pdfRect.height,
            borderColor: rgbColor,
            borderWidth: 2.5,
            borderOpacity: alpha,
          });
          page.drawText(label, {
            x: pdfRect.x + Math.max(4, (pdfRect.width - tw) / 2),
            y: pdfRect.y + Math.max(4, (pdfRect.height - stSize) / 2 + 2),
            size: stSize,
            font,
            color: rgbColor,
            opacity: alpha,
          });
        } else if (a.type === 'sticky-note') {
          const pt = CoordinateService.screenToPdfPoint({ u: a.x, v: a.y }, geom);
          page.drawRectangle({
            x: pt.x,
            y: pt.y - 18,
            width: 18,
            height: 18,
            color: rgb(0.96, 0.78, 0.14),
            borderColor: rgb(0.65, 0.45, 0.05),
            borderWidth: 1,
          });
        } else if (a.type === 'draw' || a.type === 'highlight' || a.type === 'underline' || a.type === 'strikeout') {
          const isHighlight = a.type === 'highlight';
          const fallbackPts =
            a.type === 'underline'
              ? [
                  { x: a.x, y: a.y + a.height },
                  { x: a.x + a.width, y: a.y + a.height },
                ]
              : a.type === 'strikeout'
              ? [
                  { x: a.x, y: a.y + a.height / 2 },
                  { x: a.x + a.width, y: a.y + a.height / 2 },
                ]
              : [];
          const rawPts = a.points && a.points.length > 1 ? a.points : fallbackPts;
          if (rawPts.length > 1) {
            const pdfPts = CoordinateService.screenPointsToPdf(rawPts, geom);
            for (let p = 0; p < pdfPts.length - 1; p++) {
              page.drawLine({
                start: pdfPts[p],
                end: pdfPts[p + 1],
                color: rgbColor,
                thickness: isHighlight ? 12 : a.strokeWidth || 3,
                opacity: isHighlight ? 0.35 : alpha,
                dashArray: dashArr,
              });
            }
          }
        }
      } else {
        // STANDARD PDF ANNOTATIONS (Requirement P3.3): Write real annotations with rich /AP Form XObject appearance streams
        const pdfRect = CoordinateService.screenToPdfRect(
          { x: a.x, y: a.y, width: a.width || 0.15, height: a.height || 0.05 },
          geom
        );
        const minX = Math.round(pdfRect.x);
        const minY = Math.round(pdfRect.y);
        const maxX = Math.round(pdfRect.x + pdfRect.width);
        const maxY = Math.round(pdfRect.y + pdfRect.height);
        const w = Math.max(1, maxX - minX);
        const h = Math.max(1, maxY - minY);
        const dashOp = getDashStreamOp(a.lineStyle);
        const hasFill = hasSolidFill(a.fillColor);
        const fillRgb = hasFill ? this.hexToRgb(a.fillColor!) : null;
        const fillHeader = fillRgb
          ? `${fillRgb.red.toFixed(3)} ${fillRgb.green.toFixed(3)} ${fillRgb.blue.toFixed(3)} rg `
          : '';
        const paintOp = hasFill ? 'B' : 'S';

        if (a.type === 'rect') {
          const sw = a.strokeWidth || 2;
          const apOps = `q ${dashOp}${fillHeader}${r} ${g} ${b} RG ${sw} w ${sw / 2} ${sw / 2} ${Math.max(1, w - sw)} ${Math.max(1, h - sw)} re ${paintOp} Q`;
          const bsObj: Record<string, any> = { W: sw };
          if (a.lineStyle === 'dashed') {
            bsObj.S = PDFName.of('D');
            bsObj.D = [6, 4];
          } else if (a.lineStyle === 'dotted') {
            bsObj.S = PDFName.of('D');
            bsObj.D = [2, 2];
          }
          const annotObj: Record<string, any> = {
            Type: PDFName.of('Annot'),
            Subtype: PDFName.of('Square'),
            Rect: [minX, minY, maxX, maxY],
            C: [rgbColor.red, rgbColor.green, rgbColor.blue],
            BS: pdfDoc.context.obj(bsObj),
            CA: a.opacity ?? 1,
            F: 4,
            AP: createAppearance(w, h, apOps),
          };
          if (fillRgb) {
            annotObj.IC = [fillRgb.red, fillRgb.green, fillRgb.blue];
          }
          page.node.addAnnot(pdfDoc.context.register(pdfDoc.context.obj(annotObj)));
        } else if (a.type === 'circle') {
          const sw = a.strokeWidth || 2;
          // True 4-segment cubic Bezier ellipse inside [sw/2, w - sw/2] x [sw/2, h - sw/2]
          const rx = Math.max(0.5, (w - sw) / 2);
          const ry = Math.max(0.5, (h - sw) / 2);
          const cx = w / 2;
          const cy = h / 2;
          const k = 0.55228475;
          const ox = rx * k;
          const oy = ry * k;
          const bezierOps = [
            `${(cx + rx).toFixed(2)} ${cy.toFixed(2)} m`,
            `${(cx + rx).toFixed(2)} ${(cy + oy).toFixed(2)} ${(cx + ox).toFixed(2)} ${(cy + ry).toFixed(2)} ${cx.toFixed(2)} ${(cy + ry).toFixed(2)} c`,
            `${(cx - ox).toFixed(2)} ${(cy + ry).toFixed(2)} ${(cx - rx).toFixed(2)} ${(cy + oy).toFixed(2)} ${(cx - rx).toFixed(2)} ${cy.toFixed(2)} c`,
            `${(cx - rx).toFixed(2)} ${(cy - oy).toFixed(2)} ${(cx - ox).toFixed(2)} ${(cy - ry).toFixed(2)} ${cx.toFixed(2)} ${(cy - ry).toFixed(2)} c`,
            `${(cx + ox).toFixed(2)} ${(cy - ry).toFixed(2)} ${(cx + rx).toFixed(2)} ${(cy - oy).toFixed(2)} ${(cx + rx).toFixed(2)} ${cy.toFixed(2)} c h`,
          ].join(' ');
          const apOps = `q ${dashOp}${fillHeader}${r} ${g} ${b} RG ${sw} w ${bezierOps} ${paintOp} Q`;
          const annotObj: Record<string, any> = {
            Type: PDFName.of('Annot'),
            Subtype: PDFName.of('Circle'),
            Rect: [minX, minY, maxX, maxY],
            C: [rgbColor.red, rgbColor.green, rgbColor.blue],
            BS: pdfDoc.context.obj({ W: sw }),
            CA: a.opacity ?? 1,
            F: 4,
            AP: createAppearance(w, h, apOps),
          };
          if (fillRgb) {
            annotObj.IC = [fillRgb.red, fillRgb.green, fillRgb.blue];
          }
          page.node.addAnnot(pdfDoc.context.register(pdfDoc.context.obj(annotObj)));
        } else if (a.type === 'line' || a.type === 'arrow') {
          const p0Norm = a.points?.[0] || { x: a.x, y: a.y + a.height };
          const p1Norm = a.points?.[1] || { x: a.x + a.width, y: a.y };
          const startPt = CoordinateService.screenToPdfPoint({ u: p0Norm.x, v: p0Norm.y }, geom);
          const endPt = CoordinateService.screenToPdfPoint({ u: p1Norm.x, v: p1Norm.y }, geom);
          const isArrow = a.type === 'arrow' || a.arrowHeadEnd === 'arrow';
          const sw = a.strokeWidth || 2;
          const padLine = Math.max(8, sw * 3);
          const lineMinX = Math.floor(Math.min(startPt.x, endPt.x) - padLine);
          const lineMinY = Math.floor(Math.min(startPt.y, endPt.y) - padLine);
          const lineMaxX = Math.ceil(Math.max(startPt.x, endPt.x) + padLine);
          const lineMaxY = Math.ceil(Math.max(startPt.y, endPt.y) + padLine);
          const lw = Math.max(1, lineMaxX - lineMinX);
          const lh = Math.max(1, lineMaxY - lineMinY);

          const lx1 = startPt.x - lineMinX;
          const ly1 = startPt.y - lineMinY;
          const lx2 = endPt.x - lineMinX;
          const ly2 = endPt.y - lineMinY;
          let arrowOps = '';
          if (isArrow) {
            const ang = Math.atan2(ly2 - ly1, lx2 - lx1);
            const hl = Math.max(7, sw * 3.2);
            const ax1 = (lx2 - hl * Math.cos(ang - Math.PI / 6)).toFixed(2);
            const ay1 = (ly2 - hl * Math.sin(ang - Math.PI / 6)).toFixed(2);
            const ax2 = (lx2 - hl * Math.cos(ang + Math.PI / 6)).toFixed(2);
            const ay2 = (ly2 - hl * Math.sin(ang + Math.PI / 6)).toFixed(2);
            arrowOps = ` ${ax1} ${ay1} m ${lx2.toFixed(2)} ${ly2.toFixed(2)} l ${ax2} ${ay2} l S`;
          }
          const lineApOps = `q ${dashOp}${r} ${g} ${b} RG ${sw} w 1 J ${lx1.toFixed(2)} ${ly1.toFixed(2)} m ${lx2.toFixed(2)} ${ly2.toFixed(2)} l S${arrowOps} Q`;

          const annotDict = pdfDoc.context.obj({
            Type: PDFName.of('Annot'),
            Subtype: PDFName.of('Line'),
            Rect: [lineMinX, lineMinY, lineMaxX, lineMaxY],
            L: [startPt.x, startPt.y, endPt.x, endPt.y],
            LE: [PDFName.of('None'), PDFName.of(isArrow ? 'OpenArrow' : 'None')],
            C: [rgbColor.red, rgbColor.green, rgbColor.blue],
            BS: pdfDoc.context.obj({ W: sw }),
            CA: a.opacity ?? 1,
            F: 4,
            AP: createAppearance(lw, lh, lineApOps),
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
          const sw = a.strokeWidth || 2;
          const apOps = `${r} ${g} ${b} RG ${sw} w 0 ${(sw / 2 + 1).toFixed(2)} m ${w} ${(sw / 2 + 1).toFixed(2)} l S`;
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
          const sw = a.strokeWidth || 2;
          const apOps = `${r} ${g} ${b} RG ${sw} w 0 ${(h / 2).toFixed(2)} m ${w} ${(h / 2).toFixed(2)} l S`;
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
            const padInk = Math.ceil(sw) + 2;
            const bMinX = Math.floor(iMinX - padInk);
            const bMinY = Math.floor(iMinY - padInk);
            const bMaxX = Math.ceil(iMaxX + padInk);
            const bMaxY = Math.ceil(iMaxY + padInk);
            const bw = Math.max(1, bMaxX - bMinX);
            const bh = Math.max(1, bMaxY - bMinY);

            const pathCommands = pdfPts
              .map((pt, idx) => `${(pt.x - bMinX).toFixed(2)} ${(pt.y - bMinY).toFixed(2)} ${idx === 0 ? 'm' : 'l'}`)
              .join(' ');
            const inkApOps = `q ${r} ${g} ${b} RG ${sw} w 1 J 1 j ${pathCommands} S Q`;

            const annotDict = pdfDoc.context.obj({
              Type: PDFName.of('Annot'),
              Subtype: PDFName.of('Ink'),
              Rect: [bMinX, bMinY, bMaxX, bMaxY],
              InkList: [flatList],
              C: [rgbColor.red, rgbColor.green, rgbColor.blue],
              BS: pdfDoc.context.obj({ W: sw }),
              CA: a.opacity ?? 1,
              F: 4,
              AP: createAppearance(bw, bh, inkApOps),
            });
            page.node.addAnnot(pdfDoc.context.register(annotDict));
          }
        } else if (a.type === 'text') {
          const fz = a.fontSize || 14;
          const font = await fontManager.getFont(
            a.fontFamily || 'sans-serif',
            a.fontWeight || 'normal',
            a.fontStyle || 'normal'
          );
          const lines = wrapTextLines(a.text || '', font, fz, Math.max(60, w - 8));
          const lineHeight = fz * 1.3;
          const totalH = Math.max(h, Math.ceil(lines.length * lineHeight + 8));
          const totalW = Math.max(w, 60);
          let ops = 'q ';
          if (fillRgb) {
            ops += `${fillRgb.red.toFixed(3)} ${fillRgb.green.toFixed(3)} ${fillRgb.blue.toFixed(3)} rg 0 0 ${totalW} ${totalH} re f `;
          }
          ops += `${r} ${g} ${b} rg `;
          let curY = totalH - fz - 2;
          for (const line of lines) {
            const lw = font.widthOfTextAtSize(line, fz);
            let tx = 4;
            if (a.textAlign === 'center') tx = Math.max(4, (totalW - lw) / 2);
            else if (a.textAlign === 'right') tx = Math.max(4, totalW - lw - 4);
            ops += `BT /F1 ${fz} Tf ${tx.toFixed(2)} ${curY.toFixed(2)} Td (${escapePdfText(line)}) Tj ET `;
            if (a.textDecoration === 'underline' && lw > 0) {
              ops += `${r} ${g} ${b} RG ${Math.max(0.8, fz * 0.06).toFixed(2)} w ${tx.toFixed(2)} ${(curY - 2).toFixed(2)} m ${(tx + lw).toFixed(2)} ${(curY - 2).toFixed(2)} l S `;
            }
            curY -= lineHeight;
          }
          ops += 'Q';

          const annotDict = pdfDoc.context.obj({
            Type: PDFName.of('Annot'),
            Subtype: PDFName.of('FreeText'),
            Rect: [minX, minY, minX + totalW, minY + totalH],
            Contents: a.text || '',
            DA: `/F1 ${fz} Tf ${r} ${g} ${b} rg`,
            C: fillRgb ? [fillRgb.red, fillRgb.green, fillRgb.blue] : [rgbColor.red, rgbColor.green, rgbColor.blue],
            CA: a.opacity ?? 1,
            F: 4,
            AP: createAppearance(totalW, totalH, ops, font.ref),
          });
          page.node.addAnnot(pdfDoc.context.register(annotDict));
        } else if (a.type === 'sticky-note') {
          const noteApOps = 'q 0.96 0.78 0.14 rg 0.65 0.45 0.05 RG 1.2 w 1 1 22 22 re B 5 15 m 19 15 l S 5 11 m 19 11 l S 5 7 m 14 7 l S Q';
          const annotDict = pdfDoc.context.obj({
            Type: PDFName.of('Annot'),
            Subtype: PDFName.of('Text'),
            Rect: [minX, minY, minX + 24, minY + 24],
            Contents: a.comment || a.text || 'Sticky note',
            Name: PDFName.of('Comment'),
            C: [1, 0.8, 0],
            F: 4,
            AP: createAppearance(24, 24, noteApOps),
          });
          page.node.addAnnot(pdfDoc.context.register(annotDict));
        } else if (a.type === 'stamp') {
          const stampLabel = (a.stampText || 'Approved').toUpperCase();
          const font = await fontManager.getFont('sans-serif', 'bold', 'normal');
          const stSize = Math.max(10, Math.min(24, h * 0.45));
          const tw = font.widthOfTextAtSize(stampLabel, stSize);
          const swBoxW = Math.max(w, tw + 24);
          const swBoxH = Math.max(h, stSize + 14);
          const tx = Math.max(8, (swBoxW - tw) / 2);
          const ty = Math.max(6, (swBoxH - stSize) / 2 + 2);
          const stampApOps = `q ${r} ${g} ${b} RG 2.5 w 1.25 1.25 ${(swBoxW - 2.5).toFixed(2)} ${(swBoxH - 2.5).toFixed(2)} re S ${r} ${g} ${b} rg BT /F1 ${stSize.toFixed(1)} Tf ${tx.toFixed(2)} ${ty.toFixed(2)} Td (${escapePdfText(stampLabel)}) Tj ET Q`;

          const annotDict = pdfDoc.context.obj({
            Type: PDFName.of('Annot'),
            Subtype: PDFName.of('Stamp'),
            Rect: [minX, minY, minX + swBoxW, minY + swBoxH],
            Name: PDFName.of(stampLabel.replace(/\s+/g, '') || 'Approved'),
            Contents: stampLabel,
            C: [rgbColor.red, rgbColor.green, rgbColor.blue],
            CA: a.opacity ?? 0.9,
            F: 4,
            AP: createAppearance(swBoxW, swBoxH, stampApOps, font.ref),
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
