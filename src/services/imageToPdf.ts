import { PDFDocument } from 'pdf-lib';

export interface ImageToPdfOptions {
  pageSize?: 'fit' | 'a4' | 'letter';
  margin?: number;
}

/**
 * Converts an image File/Blob to a PNG Uint8Array using an offscreen canvas.
 * This guarantees support for WebP, AVIF, BMP, SVG, and other formats that pdf-lib cannot embed directly.
 */
async function fileToPngBytes(file: File | Blob): Promise<Uint8Array> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error(`Failed to decode image: ${file instanceof File ? file.name : 'image'}`));
      img.src = objectUrl;
    });

    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth || img.width || 800;
    canvas.height = img.naturalHeight || img.height || 600;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not get 2D canvas context');
    ctx.drawImage(img, 0, 0);

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('Could not serialize canvas to PNG blob');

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

  const { pageSize = 'fit', margin = 0 } = options;
  const pdfDoc = await PDFDocument.create();

  for (let i = 0; i < fileArray.length; i++) {
    const file = fileArray[i];
    const arrayBuffer = await file.arrayBuffer();
    const rawBytes = new Uint8Array(arrayBuffer);

    let embeddedImage;
    const isPng = file.type === 'image/png' || file.name.toLowerCase().endsWith('.png');
    const isJpg =
      file.type === 'image/jpeg' ||
      file.type === 'image/jpg' ||
      file.name.toLowerCase().endsWith('.jpg') ||
      file.name.toLowerCase().endsWith('.jpeg');

    try {
      if (isPng) {
        embeddedImage = await pdfDoc.embedPng(rawBytes);
      } else if (isJpg) {
        embeddedImage = await pdfDoc.embedJpg(rawBytes);
      } else {
        // WebP, AVIF, GIF, etc. -> Convert via Canvas to PNG
        const pngBytes = await fileToPngBytes(file);
        embeddedImage = await pdfDoc.embedPng(pngBytes);
      }
    } catch {
      // If direct embed fails (e.g. invalid color space or corrupt header), fallback to Canvas
      const pngBytes = await fileToPngBytes(file);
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
