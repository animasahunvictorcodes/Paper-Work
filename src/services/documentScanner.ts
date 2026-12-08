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

export type ScanFilterType = 'bw' | 'color' | 'shadow-remove' | 'grayscale' | 'original';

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

      // 1. Greyscale luminance
      const rawLum = new Float32Array(sw * sh);
      for (let i = 0; i < data.length; i += 4) {
        rawLum[i >> 2] = data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
      }

      // 2. 3x3 box blur to suppress sensor noise before edge detection
      const lum = new Float32Array(sw * sh);
      for (let y = 1; y < sh - 1; y++) {
        for (let x = 1; x < sw - 1; x++) {
          const idx = y * sw + x;
          lum[idx] =
            (rawLum[idx - sw - 1] + rawLum[idx - sw] + rawLum[idx - sw + 1] +
             rawLum[idx - 1] + rawLum[idx] + rawLum[idx + 1] +
             rawLum[idx + sw - 1] + rawLum[idx + sw] + rawLum[idx + sw + 1]) / 9;
        }
      }

      // 3. Sobel gradient magnitude
      const mag = new Float32Array(sw * sh);
      let sumMag = 0;
      let countMag = 0;
      for (let y = 2; y < sh - 2; y++) {
        for (let x = 2; x < sw - 2; x++) {
          const idx = y * sw + x;
          const gx =
            -lum[idx - sw - 1] + lum[idx - sw + 1] +
            -2 * lum[idx - 1] + 2 * lum[idx + 1] +
            -lum[idx + sw - 1] + lum[idx + sw + 1];
          const gy =
            -lum[idx - sw - 1] - 2 * lum[idx - sw] - lum[idx - sw + 1] +
            lum[idx + sw - 1] + 2 * lum[idx + sw] + lum[idx + sw + 1];
          const m = Math.abs(gx) + Math.abs(gy);
          mag[idx] = m;
          sumMag += m;
          countMag++;
        }
      }

      const avgMag = sumMag / (countMag || 1);
      const edgeThresh = Math.max(45, avgMag * 2.2);

      // 4. Find extreme 4 corners (min/max x+y and x-y) among strong edge points
      const marginX = Math.max(4, Math.round(sw * 0.03));
      const marginY = Math.max(4, Math.round(sh * 0.03));
      let tlPt: Point | null = null;
      let trPt: Point | null = null;
      let brPt: Point | null = null;
      let blPt: Point | null = null;
      let minSum = Infinity;
      let maxSum = -Infinity;
      let maxDiff = -Infinity;
      let minDiff = Infinity;

      for (let y = marginY; y < sh - marginY; y += 2) {
        for (let x = marginX; x < sw - marginX; x += 2) {
          if (mag[y * sw + x] < edgeThresh) continue;
          const s = x + y;
          const d = x - y;
          if (s < minSum) { minSum = s; tlPt = { x, y }; }
          if (s > maxSum) { maxSum = s; brPt = { x, y }; }
          if (d > maxDiff) { maxDiff = d; trPt = { x, y }; }
          if (d < minDiff) { minDiff = d; blPt = { x, y }; }
        }
      }

      if (tlPt && trPt && brPt && blPt) {
        // Compute shoelace area to reject degenerate/tiny quads
        const area = Math.abs(
          (tlPt.x * trPt.y - trPt.x * tlPt.y) +
          (trPt.x * brPt.y - brPt.x * trPt.y) +
          (brPt.x * blPt.y - blPt.x * brPt.y) +
          (blPt.x * tlPt.y - tlPt.x * blPt.y)
        ) * 0.5;

        if (area > sw * sh * 0.18) {
          return {
            tl: { x: (tlPt.x / sw) * w, y: (tlPt.y / sh) * h },
            tr: { x: (trPt.x / sw) * w, y: (trPt.y / sh) * h },
            br: { x: (brPt.x / sw) * w, y: (brPt.y / sh) * h },
            bl: { x: (blPt.x / sw) * w, y: (blPt.y / sh) * h },
          };
        }
      }
    } catch {} finally {
      smallCanvas.width = 0;
      smallCanvas.height = 0;
    }

    // Clean default: 10% inset rectangle
    return defaultQuad;
  }

  /**
   * Planar Perspective Warp: Exact 3x3 homography + bilinear ImageData resampling
   * (eliminates all triangle-clip anti-aliasing seam lines across the scanned page).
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
    const ctx = destCanvas.getContext('2d', { willReadFrequently: true })!;

    const srcW = sourceCanvas.width;
    const srcH = sourceCanvas.height;
    const srcCtx = sourceCanvas.getContext('2d', { willReadFrequently: true });
    if (!srcCtx || srcW <= 0 || srcH <= 0) {
      return destCanvas;
    }

    const srcData = srcCtx.getImageData(0, 0, srcW, srcH).data;
    const destImg = ctx.createImageData(outWidth, outHeight);
    const dst = destImg.data;

    // Closed-form projective mapping from unit square (u, v) to quad (tl, tr, br, bl)
    const x0 = quad.tl.x, y0 = quad.tl.y;
    const x1 = quad.tr.x, y1 = quad.tr.y;
    const x2 = quad.br.x, y2 = quad.br.y;
    const x3 = quad.bl.x, y3 = quad.bl.y;

    const dx1 = x1 - x2;
    const dx2 = x3 - x2;
    const dx3 = x0 - x1 + x2 - x3;
    const dy1 = y1 - y2;
    const dy2 = y3 - y2;
    const dy3 = y0 - y1 + y2 - y3;

    let a: number, b: number, c: number, d: number, e: number, f: number, g = 0, h = 0;
    const det = dx1 * dy2 - dx2 * dy1;
    if (Math.abs(dx3) < 1e-6 && Math.abs(dy3) < 1e-6 || Math.abs(det) < 1e-6) {
      a = x1 - x0;
      b = x2 - x1;
      c = x0;
      d = y1 - y0;
      e = y2 - y1;
      f = y0;
    } else {
      g = (dx3 * dy2 - dx2 * dy3) / det;
      h = (dx1 * dy3 - dx3 * dy1) / det;
      a = x1 - x0 + g * x1;
      b = x3 - x0 + h * x3;
      c = x0;
      d = y1 - y0 + g * y1;
      e = y3 - y0 + h * y3;
      f = y0;
    }

    const invW = 1 / Math.max(1, outWidth - 1);
    const invH = 1 / Math.max(1, outHeight - 1);
    const maxSx = srcW - 1;
    const maxSy = srcH - 1;

    for (let y = 0; y < outHeight; y++) {
      const v = y * invH;
      const bvPlusC = b * v + c;
      const evPlusF = e * v + f;
      const hvPlus1 = h * v + 1;
      let dstOff = y * outWidth * 4;

      for (let x = 0; x < outWidth; x++) {
        const u = x * invW;
        const w = g * u + hvPlus1;
        const sx = Math.max(0, Math.min(maxSx, (a * u + bvPlusC) / w));
        const sy = Math.max(0, Math.min(maxSy, (d * u + evPlusF) / w));

        const xL = sx | 0;
        const yT = sy | 0;
        const xR = xL < maxSx ? xL + 1 : maxSx;
        const yB = yT < maxSy ? yT + 1 : maxSy;
        const fx = sx - xL;
        const fy = sy - yT;
        const ifx = 1 - fx;
        const ify = 1 - fy;

        const w00 = ifx * ify;
        const w10 = fx * ify;
        const w01 = ifx * fy;
        const w11 = fx * fy;

        const i00 = (yT * srcW + xL) * 4;
        const i10 = (yT * srcW + xR) * 4;
        const i01 = (yB * srcW + xL) * 4;
        const i11 = (yB * srcW + xR) * 4;

        dst[dstOff]     = (srcData[i00]     * w00 + srcData[i10]     * w10 + srcData[i01]     * w01 + srcData[i11]     * w11 + 0.5) | 0;
        dst[dstOff + 1] = (srcData[i00 + 1] * w00 + srcData[i10 + 1] * w10 + srcData[i01 + 1] * w01 + srcData[i11 + 1] * w11 + 0.5) | 0;
        dst[dstOff + 2] = (srcData[i00 + 2] * w00 + srcData[i10 + 2] * w10 + srcData[i01 + 2] * w01 + srcData[i11 + 2] * w11 + 0.5) | 0;
        dst[dstOff + 3] = 255;
        dstOff += 4;
      }
    }

    ctx.putImageData(destImg, 0, 0);
    return destCanvas;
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

    // Filter 1: Clean B&W (Detail-preserving integral-image paper normalization + gentle edge clarity)
    if (filter === 'bw') {
      const W = out.width;
      const H = out.height;
      const lum = new Uint8Array(W * H);
      const hist = new Int32Array(256);
      for (let i = 0; i < d.length; i += 4) {
        const l = Math.round((d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000);
        lum[i >> 2] = l;
        hist[l]++;
      }

      // Estimate 90th-percentile global paper white so dark logos/photos don't hollow out
      const target90 = Math.floor(W * H * 0.9);
      let cum = 0;
      let globalPaper = 220;
      for (let v = 0; v < 256; v++) {
        cum += hist[v];
        if (cum >= target90) {
          globalPaper = Math.max(130, v);
          break;
        }
      }

      // Build summed-area table for local paper illumination
      const integral = new Float64Array((W + 1) * (H + 1));
      const stride = W + 1;
      for (let y = 1; y <= H; y++) {
        let rowSum = 0;
        const lumRow = (y - 1) * W;
        const intRow = y * stride;
        const prevRow = (y - 1) * stride;
        for (let x = 1; x <= W; x++) {
          rowSum += lum[lumRow + x - 1];
          integral[intRow + x] = integral[prevRow + x] + rowSum;
        }
      }

      const radius = Math.max(24, Math.round(W / 24));
      const minPaperRef = globalPaper * 0.72;
      for (let y = 0; y < H; y++) {
        const y0 = Math.max(0, y - radius);
        const y1 = Math.min(H - 1, y + radius);
        const r0 = y0 * stride;
        const r1 = (y1 + 1) * stride;
        for (let x = 0; x < W; x++) {
          const x0 = Math.max(0, x - radius);
          const x1 = Math.min(W - 1, x + radius);
          const area = (y1 - y0 + 1) * (x1 - x0 + 1);
          const localMean =
            (integral[r1 + x1 + 1] - integral[r0 + x1 + 1] - integral[r1 + x0] + integral[r0 + x0]) /
            area;

          const p = lum[y * W + x];
          const paperRef = Math.max(minPaperRef, localMean);
          const ratio = p / paperRef;

          let val: number;
          if (ratio >= 0.975 && p >= 120) {
            val = 255; // Clean white paper background without erasing faint pencil/lines
          } else {
            // Light 4-neighbor high-pass detail boost for crisp small text & thin borders
            const pL = x > 0 ? lum[y * W + x - 1] : p;
            const pR = x < W - 1 ? lum[y * W + x + 1] : p;
            const pU = y > 0 ? lum[(y - 1) * W + x] : p;
            const pD = y < H - 1 ? lum[(y + 1) * W + x] : p;
            const detail = p - (pL + pR + pU + pD) * 0.25;

            const norm = Math.max(0, Math.min(1, ratio / 0.975));
            const curved = Math.pow(norm, 1.35) * 242;
            val = Math.max(0, Math.min(255, Math.round(curved + detail * 0.45)));
          }

          const idx = (y * W + x) * 4;
          d[idx] = val;
          d[idx + 1] = val;
          d[idx + 2] = val;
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

    // Filter 2b: Shadow Remover (Color-preserving local illumination normalization)
    if (filter === 'shadow-remove') {
      const W = out.width;
      const H = out.height;
      const stride = W + 1;
      const integral = new Float64Array(stride * (H + 1));
      const lum = new Float32Array(W * H);

      for (let y = 0; y < H; y++) {
        let rowSum = 0;
        const rowOff = y * W;
        const intOff = (y + 1) * stride;
        const prevOff = y * stride;
        for (let x = 0; x < W; x++) {
          const i = (rowOff + x) * 4;
          const g = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
          lum[rowOff + x] = g;
          rowSum += g;
          integral[intOff + x + 1] = integral[prevOff + x + 1] + rowSum;
        }
      }

      const r = Math.max(12, Math.round(Math.min(W, H) * 0.04));
      for (let y = 0; y < H; y++) {
        const y0 = Math.max(0, y - r);
        const y1 = Math.min(H - 1, y + r);
        const rowOff = y * W;
        for (let x = 0; x < W; x++) {
          const x0 = Math.max(0, x - r);
          const x1 = Math.min(W - 1, x + r);
          const area = (x1 - x0 + 1) * (y1 - y0 + 1);
          const localMean =
            (integral[(y1 + 1) * stride + (x1 + 1)] -
              integral[y0 * stride + (x1 + 1)] -
              integral[(y1 + 1) * stride + x0] +
              integral[y0 * stride + x0]) /
            area;
          const bg = Math.max(45, localMean);
          const gain = Math.min(3.2, 245 / bg);
          const idx = (rowOff + x) * 4;
          d[idx] = Math.min(255, Math.round(d[idx] * gain));
          d[idx + 1] = Math.min(255, Math.round(d[idx + 1] * gain));
          d[idx + 2] = Math.min(255, Math.round(d[idx + 2] * gain));
        }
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
