/**
 * Export Diagnostics Module (Requirement A.1 & A.5).
 * Inspects PDF structure, object types, duplicate streams, and performance timing.
 */

export interface LargestImageInfo {
  width: number;
  height: number;
  bytes: number;
}

export interface RasterizedPageInfo {
  pageIndex: number;
  reason: 'redaction' | 'strong-compression' | 'custom';
  bytes: number;
}

export interface ExportDiagnostics {
  inputBytes: number;
  outputBytes: number;
  ratio: number; // outputBytes / inputBytes
  pipeline: 'in-place' | 'batched-merge';
  pageCount: number;
  modifiedPageCount: number;
  rasterizedPageCount: number;
  rasterizedPages: RasterizedPageInfo[];
  breakdown: {
    pageContentBytes: number;
    imageBytes: number;
    imageCount: number;
    largestImages: LargestImageInfo[];
    fontBytes: number;
    fontCount: number;
    otherBytes: number;
  };
  duplicates: {
    duplicateObjectCount: number;
    wastedBytes: number;
  };
  timing: {
    prepareMs: number;
    modifyMs: number;
    rasterizeMs: number;
    serializeMs: number;
    verifyMs: number;
    totalMs: number;
  };
  isWithinBudget: boolean; // ratio <= 1.05 or within expected size
  warnings: string[];
}

/**
 * Analyzes raw PDF bytes to extract object counts, font sizes, image sizes, and duplicates.
 */
export function analyzePdfBytes(
  pdfBytes: Uint8Array,
  inputBytes: number,
  pipeline: 'in-place' | 'batched-merge',
  pageCount: number,
  modifiedPageCount: number,
  rasterizedPages: RasterizedPageInfo[],
  timing: ExportDiagnostics['timing']
): ExportDiagnostics {
  const outputBytes = pdfBytes.byteLength;
  const ratio = inputBytes > 0 ? parseFloat((outputBytes / inputBytes).toFixed(4)) : 1;

  let pageContentBytes = 0;
  let imageBytes = 0;
  let imageCount = 0;
  const largestImages: LargestImageInfo[] = [];
  let fontBytes = 0;
  let fontCount = 0;
  let otherBytes = 0;

  // Stream hash tracking for duplicate object detection
  const streamHashes = new Map<string, number>();
  let duplicateObjectCount = 0;
  let wastedBytes = 0;

  // Simple string-based parser on binary string to inspect PDF objects
  try {
    const latin1Text = new TextDecoder('latin1').decode(pdfBytes);

    // Match stream blocks: stream\r?\n(.*?)\r?\nendstream
    const streamRegex = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
    let match: RegExpExecArray | null;

    while ((match = streamRegex.exec(latin1Text)) !== null) {
      const streamContent = match[1];
      const streamLen = streamContent.length;

      // Identify object context preceding the stream
      const objStartIndex = latin1Text.lastIndexOf('obj', match.index);
      const objHeader = objStartIndex !== -1 ? latin1Text.slice(objStartIndex, match.index) : '';

      // Simple fast hash of stream content
      const hashKey = `${streamLen}_${streamContent.slice(0, 32)}_${streamContent.slice(-32)}`;
      if (streamHashes.has(hashKey)) {
        duplicateObjectCount++;
        wastedBytes += streamLen;
      } else {
        streamHashes.set(hashKey, streamLen);
      }

      if (objHeader.includes('/Subtype /Image') || objHeader.includes('/Subtype/Image')) {
        imageCount++;
        imageBytes += streamLen;

        // Try to read width/height
        const wMatch = /\/Width\s+(\d+)/.exec(objHeader);
        const hMatch = /\/Height\s+(\d+)/.exec(objHeader);
        const width = wMatch ? parseInt(wMatch[1], 10) : 0;
        const height = hMatch ? parseInt(hMatch[1], 10) : 0;

        largestImages.push({ width, height, bytes: streamLen });
      } else if (
        objHeader.includes('/FontFile') ||
        objHeader.includes('/FontDescriptor') ||
        objHeader.includes('/Type /Font') ||
        objHeader.includes('/Type/Font')
      ) {
        fontCount++;
        fontBytes += streamLen;
      } else {
        pageContentBytes += streamLen;
      }
    }

    // Sort largest images descending
    largestImages.sort((a, b) => b.bytes - a.bytes);

    otherBytes = Math.max(0, outputBytes - (pageContentBytes + imageBytes + fontBytes));
  } catch (err) {
    console.warn('PDF stream analysis warning:', err);
    otherBytes = outputBytes;
  }

  const warnings: string[] = [];
  if (ratio > 1.5 && rasterizedPages.length === 0) {
    warnings.push(`Output size is ${(ratio * 100).toFixed(0)}% of input without rasterization.`);
  }
  if (ratio > 3.0) {
    warnings.push(`Critical size inflation detected: output is ${(ratio).toFixed(1)}x larger than original.`);
  }
  if (duplicateObjectCount > 5) {
    warnings.push(`Detected ${duplicateObjectCount} duplicate objects wasting ${(wastedBytes / 1024).toFixed(1)} KB.`);
  }

  return {
    inputBytes,
    outputBytes,
    ratio,
    pipeline,
    pageCount,
    modifiedPageCount,
    rasterizedPageCount: rasterizedPages.length,
    rasterizedPages,
    breakdown: {
      pageContentBytes,
      imageBytes,
      imageCount,
      largestImages: largestImages.slice(0, 5),
      fontBytes,
      fontCount,
      otherBytes,
    },
    duplicates: {
      duplicateObjectCount,
      wastedBytes,
    },
    timing,
    isWithinBudget: ratio <= 1.05 || (rasterizedPages.length > 0 && outputBytes < inputBytes * 2),
    warnings,
  };
}

let lastExportDiagnostics: ExportDiagnostics | null = null;

export function setLastExportDiagnostics(diag: ExportDiagnostics): void {
  lastExportDiagnostics = diag;
}

export function getLastExportDiagnostics(): ExportDiagnostics | null {
  return lastExportDiagnostics;
}
