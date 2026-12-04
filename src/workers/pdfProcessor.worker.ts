/**
 * Dedicated Web Worker for CPU-intensive PDF processing:
 * - PDF 2.0 AES-256 (R=6) & RC4-128 encryption
 * - Vector-preserving PDF decryption
 * - Heavy pdf-lib object-stream optimization & OffscreenCanvas image recompression
 */

import { PDFDocument, PDFName, PDFRawStream } from 'pdf-lib';
import { passwordProtectService, type PasswordProtectOptions } from '../services/passwordProtectService';

export type PdfWorkerRequest =
  | {
      id: string;
      type: 'encrypt';
      pdfBytes: ArrayBuffer;
      options: PasswordProtectOptions;
    }
  | {
      id: string;
      type: 'unlockVector';
      pdfBytes: ArrayBuffer;
      password: string;
    }
  | {
      id: string;
      type: 'optimizePdf';
      pdfBytes: ArrayBuffer;
      recompressImages?: boolean;
      maxDim?: number;
      quality?: number;
    };

export type PdfWorkerResponse =
  | { id: string; type: 'progress'; pct: number; message: string }
  | { id: string; type: 'result'; pdfBytes: ArrayBuffer }
  | { id: string; type: 'error'; message: string };

const ctx = self as unknown as {
  onmessage: ((ev: MessageEvent<PdfWorkerRequest>) => void) | null;
  postMessage: (msg: PdfWorkerResponse, transfer?: Transferable[]) => void;
};

async function recompressImagesInWorker(
  doc: PDFDocument,
  maxDim: number,
  quality: number,
  onProgress: (pct: number, msg: string) => void
): Promise<void> {
  if (typeof OffscreenCanvas === 'undefined' || typeof createImageBitmap === 'undefined') {
    return;
  }

  const objects = doc.context.enumerateIndirectObjects();
  let processed = 0;
  for (const [ref, obj] of objects) {
    if (!(obj instanceof PDFRawStream)) continue;
    const subtype = obj.dict.lookup(PDFName.of('Subtype'));
    const filter = obj.dict.lookup(PDFName.of('Filter'));
    if (
      subtype instanceof PDFName &&
      subtype.asString() === '/Image' &&
      filter instanceof PDFName &&
      filter.asString() === '/DCTDecode' &&
      obj.contents.byteLength > 120 * 1024
    ) {
      try {
        const rawCopy = new Uint8Array(new ArrayBuffer(obj.contents.byteLength));
        rawCopy.set(obj.contents);
        const blob = new Blob([rawCopy], { type: 'image/jpeg' });
        const bitmap = await createImageBitmap(blob);
        const scale = Math.min(1, maxDim / Math.max(1, bitmap.width, bitmap.height));
        const targetW = Math.max(1, Math.round(bitmap.width * scale));
        const targetH = Math.max(1, Math.round(bitmap.height * scale));
        const canvas = new OffscreenCanvas(targetW, targetH);
        const c2d = canvas.getContext('2d');
        if (c2d) {
          c2d.fillStyle = '#ffffff';
          c2d.fillRect(0, 0, targetW, targetH);
          c2d.drawImage(bitmap, 0, 0, targetW, targetH);
          bitmap.close();
          const outBlob = await canvas.convertToBlob({ type: 'image/jpeg', quality });
          const outBytes = new Uint8Array(await outBlob.arrayBuffer());
          if (outBytes.byteLength < obj.contents.byteLength * 0.9) {
            obj.dict.set(PDFName.of('Width'), doc.context.obj(targetW));
            obj.dict.set(PDFName.of('Height'), doc.context.obj(targetH));
            obj.dict.set(PDFName.of('Length'), doc.context.obj(outBytes.byteLength));
            doc.context.assign(ref, PDFRawStream.of(obj.dict, outBytes));
          }
        } else {
          bitmap.close();
        }
        processed++;
        if (processed % 5 === 0) {
          onProgress(50, `Recompressed ${processed} embedded images...`);
        }
      } catch {
        // Skip unsupported color spaces or malformed JPEG streams safely
      }
    }
  }
}

ctx.onmessage = async (ev: MessageEvent<PdfWorkerRequest>) => {
  const req = ev.data;
  const sendProgress = (pct: number, message: string) => {
    ctx.postMessage({ id: req.id, type: 'progress', pct, message });
  };

  try {
    if (req.type === 'encrypt') {
      sendProgress(20, 'Deriving AES-256 encryption keys...');
      const result = await passwordProtectService.encryptPdfDirect(
        new Uint8Array(req.pdfBytes),
        req.options
      );
      const out = new Uint8Array(new ArrayBuffer(result.byteLength));
      out.set(result);
      ctx.postMessage({ id: req.id, type: 'result', pdfBytes: out.buffer }, [out.buffer]);
      return;
    }

    if (req.type === 'unlockVector') {
      sendProgress(25, 'Decrypting PDF objects...');
      const result = await passwordProtectService.unlockPdfVectorDirect(
        new Uint8Array(req.pdfBytes),
        req.password
      );
      const out = new Uint8Array(new ArrayBuffer(result.byteLength));
      out.set(result);
      ctx.postMessage({ id: req.id, type: 'result', pdfBytes: out.buffer }, [out.buffer]);
      return;
    }

    if (req.type === 'optimizePdf') {
      sendProgress(15, 'Loading PDF structure in worker...');
      const doc = await PDFDocument.load(new Uint8Array(req.pdfBytes), {
        ignoreEncryption: true,
        updateMetadata: false,
      });
      if (req.recompressImages) {
        sendProgress(35, 'Compressing embedded images in worker...');
        await recompressImagesInWorker(
          doc,
          req.maxDim ?? 1400,
          req.quality ?? 0.76,
          sendProgress
        );
      }
      sendProgress(80, 'Serializing compressed object streams...');
      const saved = await doc.save({ useObjectStreams: true });
      const out = new Uint8Array(new ArrayBuffer(saved.byteLength));
      out.set(saved);
      ctx.postMessage({ id: req.id, type: 'result', pdfBytes: out.buffer }, [out.buffer]);
      return;
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    ctx.postMessage({ id: req.id, type: 'error', message });
  }
};
