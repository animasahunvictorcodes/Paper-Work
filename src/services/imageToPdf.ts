import { PDFDocument } from 'pdf-lib';

export interface ImageToPdfOptions {
  pageSize?: 'fit' | 'a4' | 'letter';
  margin?: number;
  maxDimension?: number;
  jpegQuality?: number;
}

/**
 * Decodes an image File/Blob via HTMLImageElement + Canvas, optionally downscaling to maxDimension
 * and encoding as JPEG (on white background) or PNG.
 */
async function encodeImageViaCanvas(
  file: File | Blob,
  mime: 'image/jpeg' | 'image/png',
  maxDimension: number,
  quality: number
): Promise<Uint8Array> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error(`Failed to decode image: ${file instanceof File ? file.name : 'image'}`));
      img.src = objectUrl;
    });

    const natW = img.naturalWidth || img.width || 800;
    const natH = img.naturalHeight || img.height || 600;
    const scale = Math.min(1, maxDimension / Math.max(natW, natH));
    const targetW = Math.max(1, Math.round(natW * scale));
    const targetH = Math.max(1, Math.round(natH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not get 2D canvas context');
    if (mime === 'image/jpeg') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, targetW, targetH);
    }
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, mime, mime === 'image/jpeg' ? quality : undefined)
    );
    canvas.width = 0;
    canvas.height = 0;
    if (!blob) throw new Error(`Could not serialize canvas to ${mime}`);

    const buffer = await blob.arrayBuffer();
    return new Uint8Array(buffer);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Converts 1 or more image files into a single multi-page PDF document.
 */
export async function convertImagesToPdf(
  files: FileList | File[],
  options: ImageToPdfOptions = {}
): Promise<{ pdfBytes: Uint8Array; pageCount: number; fileName: string }> {
  const fileArray = Array.from(files);
  if (fileArray.length === 0) {
    throw new Error('No image files provided');
  }

  const { pageSize = 'fit', margin = 0, maxDimension = 1600, jpegQuality = 0.80 } = options;
  const pdfDoc = await PDFDocument.create();

  for (let i = 0; i < fileArray.length; i++) {
    const file = fileArray[i];
    const arrayBuffer = await file.arrayBuffer();
    const rawBytes = new Uint8Array(arrayBuffer);

    let embeddedImage;
    const lowerName = file.name.toLowerCase();
    const isPng = file.type === 'image/png' || lowerName.endsWith('.png');
    const isJpg =
      file.type === 'image/jpeg' ||
      file.type === 'image/jpg' ||
      lowerName.endsWith('.jpg') ||
      lowerName.endsWith('.jpeg');

    try {
      if (isJpg && rawBytes.byteLength <= 220 * 1024) {
        embeddedImage = await pdfDoc.embedJpg(rawBytes);
      } else if (isPng && rawBytes.byteLength <= 150 * 1024) {
        embeddedImage = await pdfDoc.embedPng(rawBytes);
      } else {
        // Downscale oversized photos/screenshots and re-encode as compact JPEG when smaller
        const jpgBytes = await encodeImageViaCanvas(file, 'image/jpeg', maxDimension, jpegQuality);
        if (isJpg && rawBytes.byteLength <= jpgBytes.byteLength) {
          embeddedImage = await pdfDoc.embedJpg(rawBytes);
        } else if (isPng && rawBytes.byteLength <= jpgBytes.byteLength) {
          embeddedImage = await pdfDoc.embedPng(rawBytes);
        } else {
          embeddedImage = await pdfDoc.embedJpg(jpgBytes);
        }
      }
    } catch {
      // Fallback: if direct embed or JPEG encoding fails, try PNG via Canvas
      const pngBytes = await encodeImageViaCanvas(file, 'image/png', maxDimension, 1);
      embeddedImage = await pdfDoc.embedPng(pngBytes);
    }

    let pWidth = embeddedImage.width;
    let pHeight = embeddedImage.height;

    if (pageSize === 'a4') {
      pWidth = 595.28;
      pHeight = 841.89;
    } else if (pageSize === 'letter') {
      pWidth = 612;
      pHeight = 792;
    } else {
      // Normalize large pixel dimensions to standard PDF page bounds (<= 842pt longest side)
      const maxPt = 842;
      const maxSide = Math.max(pWidth, pHeight);
      if (maxSide > maxPt) {
        const ptScale = maxPt / maxSide;
        pWidth = Math.round(pWidth * ptScale * 100) / 100;
        pHeight = Math.round(pHeight * ptScale * 100) / 100;
      }
    }

    const newPage = pdfDoc.addPage([pWidth, pHeight]);
    const availableW = pWidth - margin * 2;
    const availableH = pHeight - margin * 2;

    const imgAspect = embeddedImage.width / embeddedImage.height;
    const pageAspect = availableW / availableH;

    let drawW = availableW;
    let drawH = availableH;

    if (imgAspect > pageAspect) {
      drawH = availableW / imgAspect;
    } else {
      drawW = availableH * imgAspect;
    }

    const drawX = margin + (availableW - drawW) / 2;
    const drawY = margin + (availableH - drawH) / 2;

    newPage.drawImage(embeddedImage, {
      x: drawX,
      y: drawY,
      width: drawW,
      height: drawH,
    });
  }

  const pdfBytes = await pdfDoc.save();
  const baseName = fileArray[0].name.replace(/\.[^/.]+$/, '');
  const outFileName = fileArray.length === 1 ? `${baseName}.pdf` : `${baseName}_converted.pdf`;

  return {
    pdfBytes,
    pageCount: fileArray.length,
    fileName: outFileName,
  };
}
