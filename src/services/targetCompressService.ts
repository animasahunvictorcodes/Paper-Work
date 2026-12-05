import { PDFDocument, PDFName, PDFStream } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import { yieldToMain } from './yieldToMain';
import { pdfRenderer } from './pdfRenderer';

export interface SpaceBreakdown {
  totalBytes: number;
  pageCount: number;
  imageBytes: number;
  fontBytes: number;
  contentBytes: number;
  metadataBytes: number;
  imagePercent: number;
  fontPercent: number;
  contentPercent: number;
  metadataPercent: number;
  minWithFlatteningBytes: number;
  minWithoutFlatteningBytes: number;
}

export interface TargetCompressOptions {
  targetBytes: number; // in bytes
  allowFlattening?: boolean; // Text flattening fallback
  samplePageIndex?: number; // for preview
  signal?: AbortSignal;
  onProgress?: (stage: string, percent: number) => void;
}

export interface TargetCompressResult {
  success: boolean;
  compressedBytes?: Uint8Array;
  originalBytes: number;
  finalBytes: number;
  savingsPercent: number;
  verified: boolean;
  requiresFlatteningPrompt?: boolean;
  bestPossibleWithoutFlatteningBytes?: number;
  error?: string;
}

const MIN_BYTES_PER_FLATTENED_PAGE = 16 * 1024; // ~16 KB/page floor for legible JPEG + PDF page wrapper

export class TargetCompressService {
  /**
   * Compute minimum physically achievable bytes with and without text flattening.
   */
  computeMinimumBounds(
    totalBytes: number,
    pageCount: number,
    imageBytes: number,
    fontBytes: number,
    contentBytes: number
  ): { minWithFlatteningBytes: number; minWithoutFlatteningBytes: number } {
    const safePages = Math.max(1, pageCount);
    const minWithFlatteningBytes = Math.min(
      totalBytes,
      Math.max(12 * 1024, safePages * MIN_BYTES_PER_FLATTENED_PAGE)
    );
    const irreducibleBase = fontBytes * 0.85 + contentBytes * 0.75 + 10240;
    const minWithoutFlatteningBytes = Math.min(
      totalBytes,
      Math.max(
        minWithFlatteningBytes,
        Math.round(irreducibleBase + imageBytes * 0.15)
      )
    );
    return { minWithFlatteningBytes, minWithoutFlatteningBytes };
  }

  /**
   * Pre-flight space analysis: fast stream inspection (uses worker-backed PDF.js for >80 MB PDFs
   * to avoid blocking the main thread on massive files).
   */
  async analyzePdfSpace(pdfBytes: Uint8Array): Promise<SpaceBreakdown> {
    const totalBytes = pdfBytes.byteLength;
    if (totalBytes === 0) {
      return {
        totalBytes: 0,
        pageCount: 0,
        imageBytes: 0,
        fontBytes: 0,
        contentBytes: 0,
        metadataBytes: 0,
        imagePercent: 0,
        fontPercent: 0,
        contentPercent: 0,
        metadataPercent: 0,
        minWithFlatteningBytes: 0,
        minWithoutFlatteningBytes: 0,
      };
    }

    // Fast path for very large PDFs (> 80 MB): avoid synchronous multi-hundred-MB pdf-lib parse on modal open
    if (totalBytes > 80 * 1024 * 1024) {
      let pageCount = 1;
      try {
        const proxy = await pdfRenderer.loadDocument(pdfBytes);
        pageCount = proxy.numPages || 1;
      } catch {
        pageCount = Math.max(1, Math.round(totalBytes / (500 * 1024)));
      }
      const imageBytes = Math.round(totalBytes * 0.65);
      const fontBytes = Math.round(totalBytes * 0.18);
      const contentBytes = Math.round(totalBytes * 0.12);
      const metadataBytes = Math.max(0, totalBytes - (imageBytes + fontBytes + contentBytes));
      const { minWithFlatteningBytes, minWithoutFlatteningBytes } = this.computeMinimumBounds(
        totalBytes,
        pageCount,
        imageBytes,
        fontBytes,
        contentBytes
      );

      return {
        totalBytes,
        pageCount,
        imageBytes,
        fontBytes,
        contentBytes,
        metadataBytes,
        imagePercent: 65,
        fontPercent: 18,
        contentPercent: 12,
        metadataPercent: 5,
        minWithFlatteningBytes,
        minWithoutFlatteningBytes,
      };
    }

    try {
      const pdfDoc = await PDFDocument.load(pdfBytes, { updateMetadata: false, ignoreEncryption: true });
      const pageCount = pdfDoc.getPageCount();
      const context = pdfDoc.context;
      const indirectObjects = context.enumerateIndirectObjects();

      let imageBytes = 0;
      let fontBytes = 0;
      let contentBytes = 0;

      for (const [, obj] of indirectObjects) {
        if (obj instanceof PDFStream) {
          const streamLen = obj.getContents().byteLength;
          const dict = obj.dict;
          const subtype = dict.get(PDFName.of('Subtype'))?.toString();
          const type = dict.get(PDFName.of('Type'))?.toString();

          if (subtype === '/Image' || subtype === '/DCTDecode' || subtype === '/JPXDecode') {
            imageBytes += streamLen;
          } else if (
            type === '/Font' ||
            type === '/FontDescriptor' ||
            subtype === '/Type1C' ||
            subtype === '/CIDFontType0C' ||
            subtype === '/OpenType'
          ) {
            fontBytes += streamLen;
          } else {
            contentBytes += streamLen;
          }
        }
      }

      const metadataBytes = Math.max(0, totalBytes - (imageBytes + fontBytes + contentBytes));
      const { minWithFlatteningBytes, minWithoutFlatteningBytes } = this.computeMinimumBounds(
        totalBytes,
        pageCount,
        imageBytes,
        fontBytes,
        contentBytes
      );

      return {
        totalBytes,
        pageCount,
        imageBytes,
        fontBytes,
        contentBytes,
        metadataBytes,
        imagePercent: Math.round((imageBytes / totalBytes) * 100),
        fontPercent: Math.round((fontBytes / totalBytes) * 100),
        contentPercent: Math.round((contentBytes / totalBytes) * 100),
        metadataPercent: Math.round((metadataBytes / totalBytes) * 100),
        minWithFlatteningBytes,
        minWithoutFlatteningBytes,
      };
    } catch (err) {
      console.warn('Space analysis error, using fallback estimation:', err);
      const estImages = Math.round(totalBytes * 0.65);
      const estFonts = Math.round(totalBytes * 0.2);
      const estContent = Math.round(totalBytes * 0.1);
      const estMeta = totalBytes - (estImages + estFonts + estContent);
      const estPages = Math.max(1, Math.round(totalBytes / (200 * 1024)));
      const { minWithFlatteningBytes, minWithoutFlatteningBytes } = this.computeMinimumBounds(
        totalBytes,
        estPages,
        estImages,
        estFonts,
        estContent
      );

      return {
        totalBytes,
        pageCount: estPages,
        imageBytes: estImages,
        fontBytes: estFonts,
        contentBytes: estContent,
        metadataBytes: estMeta,
        imagePercent: 65,
        fontPercent: 20,
        contentPercent: 10,
        metadataPercent: 5,
        minWithFlatteningBytes,
        minWithoutFlatteningBytes,
      };
    }
  }

  /**
   * Compresses the PDF to reach targetBytes using fast progressive strategies.
   * Skips redundant Stages 1 & 2 when flattening is required and approved, and uses
   * single-pass load/save + cooperative yielding to avoid main-thread freezes.
   */
  async compressToTarget(
    pdfBytes: Uint8Array,
    options: TargetCompressOptions
  ): Promise<TargetCompressResult> {
    const { targetBytes, allowFlattening = false, signal, onProgress } = options;
    const originalBytes = pdfBytes.byteLength;

    if (originalBytes <= targetBytes) {
      return {
        success: true,
        compressedBytes: pdfBytes,
        originalBytes,
        finalBytes: originalBytes,
        savingsPercent: 0,
        verified: true,
      };
    }

    onProgress?.('Analyzing document structure...', 8);
    await yieldToMain();
    if (signal?.aborted) throw new Error('Compression cancelled');

    const breakdown = await this.analyzePdfSpace(pdfBytes);
    const bestPossibleWithoutFlattening = breakdown.minWithoutFlatteningBytes;

    // If target is mathematically unreachable without rasterization and user has not allowed flattening:
    if (targetBytes < bestPossibleWithoutFlattening && !allowFlattening) {
      return {
        success: false,
        originalBytes,
        finalBytes: bestPossibleWithoutFlattening,
        savingsPercent: Math.round(((originalBytes - bestPossibleWithoutFlattening) / originalBytes) * 100),
        verified: false,
        requiresFlatteningPrompt: true,
        bestPossibleWithoutFlatteningBytes: bestPossibleWithoutFlattening,
      };
    }

    // Enforce physical minimum floor even with flattening
    if (targetBytes < breakdown.minWithFlatteningBytes) {
      return {
        success: false,
        originalBytes,
        finalBytes: breakdown.minWithFlatteningBytes,
        savingsPercent: 0,
        verified: false,
        bestPossibleWithoutFlatteningBytes: bestPossibleWithoutFlattening,
        error: `Target size is too small for ${breakdown.pageCount} pages (minimum ~${(
          breakdown.minWithFlatteningBytes /
          (1024 * 1024)
        ).toFixed(2)} MB).`,
      };
    }

    // Fast path: when flattening is approved and target is far below vector minimum, skip slow Stage 1+2 save
    if (allowFlattening && targetBytes < bestPossibleWithoutFlattening * 0.85) {
      onProgress?.('Preparing page rasterization...', 20);
      await yieldToMain();
      if (signal?.aborted) throw new Error('Compression cancelled');

      const flattened = await this.flattenDocumentToTarget(pdfBytes, targetBytes, signal, onProgress);
      onProgress?.('Verifying document integrity...', 96);
      const verified = await this.verifyPdf(flattened);
      const finalBytes = flattened.byteLength;
      return {
        success: finalBytes <= targetBytes || allowFlattening,
        compressedBytes: flattened,
        originalBytes,
        finalBytes,
        savingsPercent: Math.round(((originalBytes - finalBytes) / originalBytes) * 100),
        verified,
      };
    }

    // Single-pass Stage 1 (Metadata/Thumb strip) + Stage 2 (In-place image recompression)
    onProgress?.('Stage 1: Stripping metadata and thumbnails...', 20);
    await yieldToMain();
    if (signal?.aborted) throw new Error('Compression cancelled');

    const pdfDoc = await PDFDocument.load(pdfBytes, { updateMetadata: false });
    pdfDoc.catalog.delete(PDFName.of('Metadata'));
    pdfDoc.catalog.delete(PDFName.of('PieceInfo'));
    const pages = pdfDoc.getPages();
    for (let i = 0; i < pages.length; i++) {
      pages[i].node.delete(PDFName.of('Thumb'));
      if (i > 0 && i % 100 === 0) {
        if (signal?.aborted) throw new Error('Compression cancelled');
        await yieldToMain();
      }
    }

    // Recompress embedded images in the same loaded PDFDocument (avoids double load+save)
    if (breakdown.imageBytes > 50000) {
      const remainingRatio = targetBytes / originalBytes;
      const imageQuality = Math.max(0.4, Math.min(0.75, remainingRatio * 0.85));
      await this.recompressImagesInDoc(pdfDoc, imageQuality, signal, onProgress);
    }

    onProgress?.('Optimizing compressed PDF streams...', 72);
    await yieldToMain();
    if (signal?.aborted) throw new Error('Compression cancelled');

    let currentPdfBytes = await pdfDoc.save({ useObjectStreams: true });

    if (currentPdfBytes.byteLength > targetBytes && allowFlattening) {
      const flattened = await this.flattenDocumentToTarget(currentPdfBytes, targetBytes, signal, onProgress);
      if (flattened) {
        currentPdfBytes = flattened;
      }
    }

    onProgress?.('Verifying document integrity...', 95);
    const verified = await this.verifyPdf(currentPdfBytes);
    const finalBytes = currentPdfBytes.byteLength;

    return {
      success: finalBytes <= targetBytes || allowFlattening,
      compressedBytes: currentPdfBytes,
      originalBytes,
      finalBytes,
      savingsPercent: Math.round(((originalBytes - finalBytes) / originalBytes) * 100),
      verified,
    };
  }

  /**
   * Re-encodes embedded image streams in-place with cooperative yielding & progress updates
   */
  private async recompressImagesInDoc(
    pdfDoc: PDFDocument,
    quality: number,
    signal?: AbortSignal,
    onProgress?: (stage: string, percent: number) => void
  ): Promise<void> {
    const context = pdfDoc.context;
    const indirectObjects = context.enumerateIndirectObjects();
    const imageEntries: [any, PDFStream, number, number][] = [];

    for (const [ref, obj] of indirectObjects) {
      if (obj instanceof PDFStream) {
        const dict = obj.dict;
        if (dict.get(PDFName.of('Subtype'))?.toString() === '/Image') {
          const width = Number(dict.get(PDFName.of('Width'))?.toString() || 0);
          const height = Number(dict.get(PDFName.of('Height'))?.toString() || 0);
          if (width >= 200 && height >= 200) {
            imageEntries.push([ref, obj, width, height]);
          }
        }
      }
    }

    for (let idx = 0; idx < imageEntries.length; idx++) {
      if (signal?.aborted) throw new Error('Compression cancelled');
      const [ref, obj, width, height] = imageEntries[idx];

      if (idx % 6 === 0) {
        const pct = 30 + Math.round((idx / Math.max(1, imageEntries.length)) * 38);
        onProgress?.(`Stage 2: Recompressing image ${idx + 1} of ${imageEntries.length}...`, pct);
        await yieldToMain();
      }

      try {
        const rawBytes = obj.getContents();
        const reencoded = await this.reencodeImageBytes(rawBytes, width, height, quality);
        if (reencoded && reencoded.byteLength < rawBytes.byteLength * 0.9) {
          const newStream = context.flateStream(reencoded, {
            Type: PDFName.of('XObject'),
            Subtype: PDFName.of('Image'),
            Width: obj.dict.get(PDFName.of('Width')),
            Height: obj.dict.get(PDFName.of('Height')),
            ColorSpace: PDFName.of('DeviceRGB'),
            BitsPerComponent: 8,
            Filter: PDFName.of('DCTDecode'),
          });
          context.assign(ref, newStream);
        }
      } catch {
        // Skip unsupported color spaces / decode formats
      }
    }
  }

  /**
   * Decode and re-encode image bytes using OffscreenCanvas/createImageBitmap when available,
   * falling back to HTMLImageElement + DOM Canvas.
   */
  private async reencodeImageBytes(
    imageBytes: Uint8Array,
    width: number,
    height: number,
    quality: number
  ): Promise<Uint8Array | null> {
    if (typeof window === 'undefined') return null;

    const maxDim = 1500;
    const blob = new Blob([imageBytes as unknown as BlobPart], { type: 'image/jpeg' });

    if (typeof createImageBitmap !== 'undefined' && typeof OffscreenCanvas !== 'undefined') {
      try {
        const bitmap = await createImageBitmap(blob);
        const scale = Math.min(1, maxDim / Math.max(1, bitmap.width || width, bitmap.height || height));
        const targetW = Math.max(1, Math.round((bitmap.width || width) * scale));
        const targetH = Math.max(1, Math.round((bitmap.height || height) * scale));
        const canvas = new OffscreenCanvas(targetW, targetH);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          bitmap.close();
          return null;
        }
        ctx.drawImage(bitmap, 0, 0, targetW, targetH);
        bitmap.close();
        const resBlob = await canvas.convertToBlob({ type: 'image/jpeg', quality });
        return new Uint8Array(await resBlob.arrayBuffer());
      } catch {
        // Fall through to DOM Image fallback
      }
    }

    return new Promise((resolve) => {
      try {
        const url = URL.createObjectURL(blob);
        const img = new Image();
        img.onload = () => {
          URL.revokeObjectURL(url);
          try {
            const natW = img.naturalWidth || width;
            const natH = img.naturalHeight || height;
            const scale = Math.min(1, maxDim / Math.max(1, natW, natH));
            const targetW = Math.max(1, Math.round(natW * scale));
            const targetH = Math.max(1, Math.round(natH * scale));
            const canvas = document.createElement('canvas');
            canvas.width = targetW;
            canvas.height = targetH;
            const ctx = canvas.getContext('2d');
            if (!ctx) {
              resolve(null);
              return;
            }
            ctx.drawImage(img, 0, 0, targetW, targetH);
            canvas.toBlob(
              async (resBlob) => {
                canvas.width = 0;
                canvas.height = 0;
                if (!resBlob) {
                  resolve(null);
                  return;
                }
                resolve(new Uint8Array(await resBlob.arrayBuffer()));
              },
              'image/jpeg',
              quality
            );
          } catch {
            resolve(null);
          }
        };
        img.onerror = () => {
          URL.revokeObjectURL(url);
          resolve(null);
        };
        img.src = url;
      } catch {
        resolve(null);
      }
    });
  }

  /**
   * Rasterizes pages as flat JPEG images with per-page progress, GPU cleanup, and cooperative yielding
   */
  private async flattenDocumentToTarget(
    pdfBytes: Uint8Array,
    targetBytes: number,
    signal?: AbortSignal,
    onProgress?: (stage: string, percent: number) => void
  ): Promise<Uint8Array> {
    const proxy = await pdfRenderer.loadDocument(pdfBytes);
    const numPages = proxy.numPages;
    const targetDoc = await PDFDocument.create();

    const budgetPerPage = Math.max(MIN_BYTES_PER_FLATTENED_PAGE, Math.floor(targetBytes / Math.max(1, numPages)));
    const renderScale = budgetPerPage < 30000 ? 0.78 : budgetPerPage < 55000 ? 1.0 : 1.25;
    const jpegQuality = budgetPerPage < 30000 ? 0.36 : budgetPerPage < 55000 ? 0.48 : 0.65;

    for (let i = 1; i <= numPages; i++) {
      if (signal?.aborted) throw new Error('Compression cancelled');

      const pct = 25 + Math.round((i / numPages) * 65);
      onProgress?.(`Stage 3: Flattening page ${i} of ${numPages}...`, pct);

      const page = await proxy.getPage(i);
      const viewport = page.getViewport({ scale: renderScale });

      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.floor(viewport.width));
      canvas.height = Math.max(1, Math.floor(viewport.height));
      const ctx = canvas.getContext('2d')!;

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      await page.render({ canvasContext: ctx, viewport }).promise;

      const jpgBlob: Blob | null = await new Promise((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/jpeg', jpegQuality)
      );
      // Immediately release GPU canvas memory for large multi-hundred page documents
      canvas.width = 0;
      canvas.height = 0;

      if (jpgBlob) {
        const jpgBuffer = await jpgBlob.arrayBuffer();
        const embeddedJpg = await targetDoc.embedJpg(new Uint8Array(jpgBuffer));
        const baseViewport = page.getViewport({ scale: 1.0 });
        const newPage = targetDoc.addPage([baseViewport.width, baseViewport.height]);
        newPage.drawImage(embeddedJpg, {
          x: 0,
          y: 0,
          width: baseViewport.width,
          height: baseViewport.height,
        });
      }

      page.cleanup();
      if (i % 2 === 0) {
        await yieldToMain();
      }
    }

    onProgress?.('Finalizing compressed PDF...', 92);
    return await targetDoc.save({ useObjectStreams: true });
  }

  /**
   * Re-opens generated PDF with PDF.js to verify it is non-corrupt
   */
  async verifyPdf(bytes: Uint8Array): Promise<boolean> {
    try {
      const doc = await pdfjsLib.getDocument({ data: bytes.slice() }).promise;
      const valid = doc.numPages > 0;
      doc.destroy();
      return valid;
    } catch (err) {
      console.warn('PDF verification failed:', err);
      return false;
    }
  }

  /**
   * Generates a side-by-side or toggled before/after sample canvas for preview at 100%
   */
  async renderPreviewPage(
    pdfBytes: Uint8Array,
    pageNumber: number,
    canvas: HTMLCanvasElement,
    scale: number = 1.0
  ): Promise<void> {
    const proxy = await pdfRenderer.loadDocument(pdfBytes);
    const page = await proxy.getPage(pageNumber);
    const viewport = page.getViewport({ scale });

    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({ canvasContext: ctx, viewport }).promise;
    page.cleanup();
  }
}

export const targetCompressService = new TargetCompressService();
