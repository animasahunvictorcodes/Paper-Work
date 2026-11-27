export interface Point {
  x: number;
  y: number;
}

export interface Quad {
  tl: Point;
  tr: Point;
  br: Point;
  bl: Point;
}

export type ScanFilterType = 'bw' | 'color' | 'grayscale' | 'original';

class DocumentScannerService {
  /**
   * Request mobile camera video stream
   */
  async startCamera(
    facingMode: 'environment' | 'user' = 'environment'
  ): Promise<MediaStream> {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('Camera access is not supported on this browser or context.');
    }

    try {
      return await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: facingMode },
          width: { ideal: 1920, min: 640 },
          height: { ideal: 1080, min: 480 },
        },
        audio: false,
      });
    } catch {
      // Fast fallback for low-end mobile devices and legacy phone camera hardware
      return await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: facingMode },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });
    }
  }

  /**
   * Capture high-res frame from video
   */
  captureVideoFrame(video: HTMLVideoElement): HTMLCanvasElement {
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    return canvas;
  }

  /**
   * Detect 4 corners of document on image (with safe fallback)
   */
  detectDocumentCorners(canvas: HTMLCanvasElement): Quad {
    const w = canvas.width;
    const h = canvas.height;

    const insetX = w * 0.08;
    const insetY = h * 0.08;
    const defaultQuad: Quad = {
      tl: { x: insetX, y: insetY },
      tr: { x: w - insetX, y: insetY },
      br: { x: w - insetX, y: h - insetY },
      bl: { x: insetX, y: h - insetY },
    };

    if (typeof document === 'undefined') {
      return defaultQuad;
    }

    // Fast scale down for analysis (400px width)
    const scale = Math.min(1, 400 / w);
    const sw = Math.round(w * scale);
    const sh = Math.round(h * scale);

    const smallCanvas = document.createElement('canvas');
    smallCanvas.width = sw;
    smallCanvas.height = sh;
    const sctx = smallCanvas.getContext('2d', { willReadFrequently: true })!;
    sctx.drawImage(canvas, 0, 0, sw, sh);

    try {
      const imgData = sctx.getImageData(0, 0, sw, sh);
      const data = imgData.data;

      // Greyscale luminance and edge thresholding
      const lum = new Uint8Array(sw * sh);
      for (let i = 0; i < data.length; i += 4) {
        lum[i / 4] = (data[i] * 299 + data[i + 1] * 587 + data[i + 2] * 114) / 1000;
      }

      // Find extreme bounding points with paper luminance
      let minX = sw, maxX = 0, minY = sh, maxY = 0;
      const threshold = 110;

      for (let y = 10; y < sh - 10; y += 4) {
        for (let x = 10; x < sw - 10; x += 4) {
          const val = lum[y * sw + x];
          if (val > threshold) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }

      // If a distinct paper shape was detected
      if (maxX - minX > sw * 0.4 && maxY - minY > sh * 0.4) {
        return {
          tl: { x: (minX / sw) * w, y: (minY / sh) * h },
          tr: { x: (maxX / sw) * w, y: (minY / sh) * h },
          br: { x: (maxX / sw) * w, y: (maxY / sh) * h },
          bl: { x: (minX / sw) * w, y: (maxY / sh) * h },
        };
      }
    } catch {}

    // Clean default: 10% inset rectangle
    return {
      tl: { x: w * 0.1, y: h * 0.1 },
      tr: { x: w * 0.9, y: h * 0.1 },
      br: { x: w * 0.9, y: h * 0.9 },
      bl: { x: w * 0.1, y: h * 0.9 },
    };
  }

  /**
   * Planar Perspective Warp: Transforms an arbitrary quadrilateral into a rectangular sheet
   */
  warpPerspective(
    sourceCanvas: HTMLCanvasElement,
    quad: Quad,
    aspectRatio = 1 / 1.414 // Standard A4 / Letter paper
  ): HTMLCanvasElement {
    const topWidth = Math.hypot(quad.tr.x - quad.tl.x, quad.tr.y - quad.tl.y);
    const bottomWidth = Math.hypot(quad.br.x - quad.bl.x, quad.br.y - quad.bl.y);
    const avgWidth = Math.round((topWidth + bottomWidth) / 2);

    const outWidth = Math.max(800, Math.min(2400, avgWidth));
    const outHeight = Math.round(outWidth / aspectRatio);

    const destCanvas = document.createElement('canvas');
    destCanvas.width = outWidth;
    destCanvas.height = outHeight;
    const ctx = destCanvas.getContext('2d')!;

    // Triangular mesh subdivision (12x12 grid) for smooth, accurate homography
    const GRID_SIZE = 12;

    for (let gy = 0; gy < GRID_SIZE; gy++) {
      for (let gx = 0; gx < GRID_SIZE; gx++) {
        const u0 = gx / GRID_SIZE;
        const v0 = gy / GRID_SIZE;
        const u1 = (gx + 1) / GRID_SIZE;
        const v1 = (gy + 1) / GRID_SIZE;

        // Destination coords
        const dx0 = u0 * outWidth;
        const dy0 = v0 * outHeight;
        const dx1 = u1 * outWidth;
        const dy1 = v1 * outHeight;

        // Source bilinear interpolation coords
        const p00 = this.interpolateQuad(quad, u0, v0);
        const p10 = this.interpolateQuad(quad, u1, v0);
        const p01 = this.interpolateQuad(quad, u0, v1);
        const p11 = this.interpolateQuad(quad, u1, v1);

        // Render Triangle 1: (p00, p10, p01) -> (d00, d10, d01)
        this.renderTriangle(ctx, sourceCanvas, p00, p10, p01, dx0, dy0, dx1, dy0, dx0, dy1);

        // Render Triangle 2: (p10, p11, p01) -> (d10, d11, d01)
        this.renderTriangle(ctx, sourceCanvas, p10, p11, p01, dx1, dy0, dx1, dy1, dx0, dy1);
      }
    }

    return destCanvas;
  }

  private interpolateQuad(q: Quad, u: number, v: number): Point {
    const topX = q.tl.x + (q.tr.x - q.tl.x) * u;
    const topY = q.tl.y + (q.tr.y - q.tl.y) * u;
    const botX = q.bl.x + (q.br.x - q.bl.x) * u;
    const botY = q.bl.y + (q.br.y - q.bl.y) * u;

    return {
      x: topX + (botX - topX) * v,
      y: topY + (botY - topY) * v,
    };
  }

  private renderTriangle(
    ctx: CanvasRenderingContext2D,
    img: HTMLCanvasElement,
    s0: Point,
    s1: Point,
    s2: Point,
    d0x: number,
    d0y: number,
    d1x: number,
    d1y: number,
    d2x: number,
    d2y: number
  ) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(d0x, d0y);
    ctx.lineTo(d1x, d1y);
    ctx.lineTo(d2x, d2y);
    ctx.closePath();
    ctx.clip();

    // Affine transform matrix solving mapping from source triangle to dest triangle
    const den = (s0.x - s2.x) * (s1.y - s2.y) - (s1.x - s2.x) * (s0.y - s2.y);
    if (Math.abs(den) > 0.0001) {
      const a = ((d0x - d2x) * (s1.y - s2.y) - (d1x - d2x) * (s0.y - s2.y)) / den;
      const b = ((d1x - d2x) * (s0.x - s2.x) - (d0x - d2x) * (s1.x - s2.x)) / den;
      const c = ((d0y - d2y) * (s1.y - s2.y) - (d1y - d2y) * (s0.y - s2.y)) / den;
      const d = ((d1y - d2y) * (s0.x - s2.x) - (d0y - d2y) * (s1.x - s2.x)) / den;
      const e = d0x - a * s0.x - b * s0.y;
      const f = d0y - c * s0.x - d * s0.y;

      ctx.transform(a, c, b, d, e, f);
      ctx.drawImage(img, 0, 0);
    }

    ctx.restore();
  }

  /**
   * Apply document enhancement filters
   */
  applyFilter(canvas: HTMLCanvasElement, filter: ScanFilterType): HTMLCanvasElement {
    if (filter === 'original') return canvas;

    const out = document.createElement('canvas');
    out.width = canvas.width;
    out.height = canvas.height;
    const ctx = out.getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(canvas, 0, 0);

    const imgData = ctx.getImageData(0, 0, out.width, out.height);
    const d = imgData.data;

    // Filter 1: Clean B&W / Text Crisp (Local adaptive thresholding)
    if (filter === 'bw') {
      const lum = new Uint8Array(out.width * out.height);
      for (let i = 0; i < d.length; i += 4) {
        lum[i / 4] = (d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000;
      }

      // Fast block average threshold
      const BLOCK = 16;
      for (let by = 0; by < out.height; by += BLOCK) {
        for (let bx = 0; bx < out.width; bx += BLOCK) {
          let sum = 0;
          let count = 0;
          for (let y = by; y < Math.min(out.height, by + BLOCK); y++) {
            for (let x = bx; x < Math.min(out.width, bx + BLOCK); x++) {
              sum += lum[y * out.width + x];
              count++;
            }
          }
          const avg = sum / (count || 1);
          const thresh = avg * 0.90; // 10% darker than local paper

          for (let y = by; y < Math.min(out.height, by + BLOCK); y++) {
            for (let x = bx; x < Math.min(out.width, bx + BLOCK); x++) {
              const idx = (y * out.width + x) * 4;
              const val = lum[y * out.width + x] < thresh ? 24 : 255;
              d[idx] = val;
              d[idx + 1] = val;
              d[idx + 2] = val;
            }
          }
        }
      }
    }

    // Filter 2: Color Document (White-point stretch & saturation boost)
    if (filter === 'color') {
      for (let i = 0; i < d.length; i += 4) {
        // High-pass contrast curve
        d[i] = Math.min(255, Math.pow(d[i] / 255, 0.88) * 270);
        d[i + 1] = Math.min(255, Math.pow(d[i + 1] / 255, 0.88) * 270);
        d[i + 2] = Math.min(255, Math.pow(d[i + 2] / 255, 0.88) * 270);
      }
    }

    // Filter 3: Grayscale
    if (filter === 'grayscale') {
      for (let i = 0; i < d.length; i += 4) {
        const grey = (d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000;
        // Contrast boost
        const boosted = Math.min(255, Math.max(0, (grey - 110) * 1.35 + 120));
        d[i] = boosted;
        d[i + 1] = boosted;
        d[i + 2] = boosted;
      }
    }

    ctx.putImageData(imgData, 0, 0);
    return out;
  }
}

export const documentScanner = new DocumentScannerService();
