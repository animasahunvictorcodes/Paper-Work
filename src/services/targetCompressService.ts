import { PDFDocument, PDFName, PDFDict, PDFStream, PDFRawStream } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import { yieldToMain } from './yieldToMain';
import { pdfRenderer } from './pdfRenderer';

export interface SpaceBreakdown {
  totalBytes: number;
  imageBytes: number;
  fontBytes: number;
  contentBytes: number;
  metadataBytes: number;
  imagePercent: number;
  fontPercent: number;
  contentPercent: number;
  metadataPercent: number;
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

export class TargetCompressService {
  /**
   * Pre-flight space analysis: inspects PDF byte distribution
   */
  async analyzePdfSpace(pdfBytes: Uint8Array): Promise<SpaceBreakdown> {
    const totalBytes = pdfBytes.byteLength;
    if (totalBytes === 0) {
      return {
        totalBytes: 0,
        imageBytes: 0,
        fontBytes: 0,
        contentBytes: 0,
        metadataBytes: 0,
        imagePercent: 0,
        fontPercent: 0,
        contentPercent: 0,
        metadataPercent: 0,
      };
    }

    try {
      const pdfDoc = await PDFDocument.load(pdfBytes, { updateMetadata: false, ignoreEncryption: true });
      const context = pdfDoc.context;
      const indirectObjects = context.enumerateIndirectObjects();

      let imageBytes = 0;
      let fontBytes = 0;
      let contentBytes = 0;
      let accountedBytes = 0;

      for (const [_, obj] of indirectObjects) {
        if (obj instanceof PDFStream) {
          const streamLen = obj.getContents().byteLength;
          accountedBytes += streamLen;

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
            // Usually page contents or XObject form
            contentBytes += streamLen;
          }
        }
      }

      // Remaining structure and overhead belongs to metadata/structure
      const metadataBytes = Math.max(0, totalBytes - (imageBytes + fontBytes + contentBytes));

      return {
        totalBytes,
        imageBytes,
        fontBytes,
        contentBytes,
        metadataBytes,
        imagePercent: Math.round((imageBytes / totalBytes) * 100),
        fontPercent: Math.round((fontBytes / totalBytes) * 100),
        contentPercent: Math.round((contentBytes / totalBytes) * 100),
        metadataPercent: Math.round((metadataBytes / totalBytes) * 100),
      };
    } catch (err) {
      console.warn('Space analysis error, using fallback estimation:', err);
      // Heuristic fallback for encrypted or malformed headers
      const estImages = Math.round(totalBytes * 0.65);
      const estFonts = Math.round(totalBytes * 0.20);
      const estContent = Math.round(totalBytes * 0.10);
      const estMeta = totalBytes - (estImages + estFonts + estContent);

      return {
        totalBytes,
        imageBytes: estImages,
        fontBytes: estFonts,
        contentBytes: estContent,
        metadataBytes: estMeta,
        imagePercent: 65,
        fontPercent: 20,
        contentPercent: 10,
        metadataPercent: 5,
      };
    }
  }

  /**
   * Compresses the PDF to reach targetBytes using progressive strategies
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

    onProgress?.('Analyzing document structure...', 10);
    await yieldToMain();
    if (signal?.aborted) throw new Error('Compression cancelled');

    const breakdown = await this.analyzePdfSpace(pdfBytes);

    // Compute theoretical minimum size without text/vector rasterization
    // Fonts & vector text cannot be safely compressed beyond ~15%
    const irreducibleBaseBytes = breakdown.fontBytes * 0.85 + breakdown.contentBytes * 0.75 + 10240;
    const bestPossibleWithoutFlattening = Math.max(
      irreducibleBaseBytes,
      Math.round(irreducibleBaseBytes + breakdown.imageBytes * 0.15)
    );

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

    onProgress?.('Stage 1: Stripping unused metadata and thumbnails...', 25);
    await yieldToMain();
    if (signal?.aborted) throw new Error('Compression cancelled');

    // Strategy 1: Metadata & Unused cleanup
    const pdfDoc = await PDFDocument.load(pdfBytes, { updateMetadata: false });
    pdfDoc.catalog.delete(PDFName.of('Metadata'));
    pdfDoc.catalog.delete(PDFName.of('PieceInfo'));

    // Strip thumbnails on all pages
    const pages = pdfDoc.getPages();
    for (const p of pages) {
      p.node.delete(PDFName.of('Thumb'));
    }

    let currentPdfBytes = await pdfDoc.save({ useObjectStreams: true });
    if (currentPdfBytes.byteLength <= targetBytes) {
      const verified = await this.verifyPdf(currentPdfBytes);
      return {
        success: true,
        compressedBytes: currentPdfBytes,
        originalBytes,
        finalBytes: currentPdfBytes.byteLength,
        savingsPercent: Math.round(((originalBytes - currentPdfBytes.byteLength) / originalBytes) * 100),
        verified,
      };
    }

    // Strategy 2: Image Re-compression & Downsampling
    onProgress?.('Stage 2: Re-encoding images with target quantization...', 50);
    await yieldToMain();
    if (signal?.aborted) throw new Error('Compression cancelled');

    // If still over target, re-compress embedded images
    // We adjust target quality based on how much reduction is needed
    const remainingRatio = targetBytes / currentPdfBytes.byteLength;
    const imageQuality = Math.max(0.40, Math.min(0.75, remainingRatio * 0.85));

    // If the PDF has substantial image payload, we downsample and recompress
    if (breakdown.imageBytes > 50000) {
      try {
        const recompressed = await this.recompressEmbeddedImages(currentPdfBytes, imageQuality, signal);
        if (recompressed && recompressed.byteLength < currentPdfBytes.byteLength) {
          currentPdfBytes = recompressed;
        }
      } catch (err) {
        console.warn('Image recompression pass had partial failure, continuing:', err);
      }
    }

    if (currentPdfBytes.byteLength <= targetBytes) {
      const verified = await this.verifyPdf(currentPdfBytes);
      return {
        success: true,
        compressedBytes: currentPdfBytes,
        originalBytes,
        finalBytes: currentPdfBytes.byteLength,
        savingsPercent: Math.round(((originalBytes - currentPdfBytes.byteLength) / originalBytes) * 100),
        verified,
      };
    }

    // Strategy 3: Full Rasterization (ONLY if user approved text flattening)
    if (allowFlattening) {
      onProgress?.('Stage 3: Flattening pages to reach target size...', 75);
      await yieldToMain();
      if (signal?.aborted) throw new Error('Compression cancelled');

      const flattened = await this.flattenDocumentToTarget(currentPdfBytes, targetBytes, signal);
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
   * Re-encodes embedded image streams to JPEG at the specified quality and downsampling
   */
  private async recompressEmbeddedImages(
    pdfBytes: Uint8Array,
    quality: number,
    signal?: AbortSignal
  ): Promise<Uint8Array | null> {
    const pdfDoc = await PDFDocument.load(pdfBytes, { updateMetadata: false });
    const context = pdfDoc.context;
    const indirectObjects = context.enumerateIndirectObjects();
    let didModify = false;

    for (const [ref, obj] of indirectObjects) {
      if (signal?.aborted) throw new Error('Compression cancelled');

      if (obj instanceof PDFStream) {
        const dict = obj.dict;
        const subtype = dict.get(PDFName.of('Subtype'))?.toString();
        const filter = dict.get(PDFName.of('Filter'))?.toString();

        if (subtype === '/Image') {
          const width = Number(dict.get(PDFName.of('Width'))?.toString() || 0);
          const height = Number(dict.get(PDFName.of('Height'))?.toString() || 0);

          // Only re-encode images of meaningful dimensions
          if (width >= 200 && height >= 200) {
            try {
              const rawBytes = obj.getContents();
              // If it's already a DCT (JPEG) or raw stream, we recompress via OffscreenCanvas / Image
              const reencoded = await this.reencodeImageBytes(rawBytes, width, height, quality);
              if (reencoded && reencoded.byteLength < rawBytes.byteLength * 0.9) {
                // Replace stream contents
                const newStream = context.flateStream(reencoded, {
                  Type: PDFName.of('XObject'),
                  Subtype: PDFName.of('Image'),
                  Width: dict.get(PDFName.of('Width')),
                  Height: dict.get(PDFName.of('Height')),
                  ColorSpace: PDFName.of('DeviceRGB'),
                  BitsPerComponent: 8,
                  Filter: PDFName.of('DCTDecode'),
                });
                context.assign(ref, newStream);
                didModify = true;
              }
            } catch {
              // Ignore non-standard image formats and keep original stream
            }
          }
        }
      }
    }

    if (!didModify) return null;
    return await pdfDoc.save({ useObjectStreams: true });
  }

  /**
   * Helper to decode and re-encode image bytes to JPEG using browser canvas
   */
  private async reencodeImageBytes(
    imageBytes: Uint8Array,
    width: number,
    height: number,
    quality: number
  ): Promise<Uint8Array | null> {
    if (typeof window === 'undefined') return null;

    return new Promise((resolve) => {
      try {
        const blob = new Blob([imageBytes as unknown as BlobPart], { type: 'image/jpeg' });
        const url = URL.createObjectURL(blob);
        const img = new Image();

        img.onload = () => {
          URL.revokeObjectURL(url);
          try {
            // Target downsampling: max dimension 1600px (~150-180 DPI)
            const maxDim = 1600;
            let targetW = img.naturalWidth || width;
            let targetH = img.naturalHeight || height;

            if (targetW > maxDim || targetH > maxDim) {
              const scale = Math.min(maxDim / targetW, maxDim / targetH);
              targetW = Math.round(targetW * scale);
              targetH = Math.round(targetH * scale);
            }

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
                if (!resBlob) {
                  resolve(null);
                  return;
                }
                const buffer = await resBlob.arrayBuffer();
                resolve(new Uint8Array(buffer));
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
   * Rasterizes pages as flat JPEG images to force document into target size
   */
  private async flattenDocumentToTarget(
    pdfBytes: Uint8Array,
    targetBytes: number,
    signal?: AbortSignal
  ): Promise<Uint8Array> {
    const proxy = await pdfRenderer.loadDocument(pdfBytes);
    const numPages = proxy.numPages;
    const targetDoc = await PDFDocument.create();

    // Budget per page in bytes
    const budgetPerPage = Math.max(25000, Math.floor(targetBytes / numPages));
    const renderScale = budgetPerPage < 50000 ? 1.0 : 1.3; // ~110 - 140 DPI
    const jpegQuality = budgetPerPage < 50000 ? 0.45 : 0.65;

    for (let i = 1; i <= numPages; i++) {
      if (signal?.aborted) throw new Error('Compression cancelled');

      const page = await proxy.getPage(i);
      const viewport = page.getViewport({ scale: renderScale });

      const canvas = document.createElement('canvas');
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      const ctx = canvas.getContext('2d')!;

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      await page.render({ canvasContext: ctx, viewport }).promise;

      const jpgBlob: Blob = await new Promise((resolve) =>
        canvas.toBlob((b) => resolve(b!), 'image/jpeg', jpegQuality)
      );
      const jpgBuffer = await jpgBlob.arrayBuffer();
      const embeddedJpg = await targetDoc.embedJpg(new Uint8Array(jpgBuffer));

      // PDF page dimensions in points (72 DPI)
      const baseViewport = page.getViewport({ scale: 1.0 });
      const newPage = targetDoc.addPage([baseViewport.width, baseViewport.height]);
      newPage.drawImage(embeddedJpg, {
        x: 0,
        y: 0,
        width: baseViewport.width,
        height: baseViewport.height,
      });

      page.cleanup();
    }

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
