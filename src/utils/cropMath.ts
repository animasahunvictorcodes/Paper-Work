export interface CropBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type CropHandleMode =
  | 'move'
  | 'nw'
  | 'n'
  | 'ne'
  | 'e'
  | 'se'
  | 's'
  | 'sw'
  | 'w';

export const DEFAULT_CROP_BOX: CropBox = {
  x: 0.1,
  y: 0.1,
  width: 0.8,
  height: 0.8,
};

export const MIN_CROP_SIZE = 0.08;

const clamp = (val: number, min: number, max: number) => Math.max(min, Math.min(max, val));

/**
 * Applies a normalized drag delta (dx, dy) to a crop box for any of the 8 resize handles or body move.
 */
export function applyCropDrag(
  prev: CropBox,
  mode: CropHandleMode,
  dx: number,
  dy: number
): CropBox {
  let { x, y, width, height } = prev;

  if (mode === 'move') {
    return {
      x: clamp(x + dx, 0, 1 - width),
      y: clamp(y + dy, 0, 1 - height),
      width,
      height,
    };
  }

  // Left edge (nw, w, sw)
  if (mode === 'nw' || mode === 'w' || mode === 'sw') {
    const maxRight = x + width;
    const newX = clamp(x + dx, 0, maxRight - MIN_CROP_SIZE);
    width = maxRight - newX;
    x = newX;
  }

  // Right edge (ne, e, se)
  if (mode === 'ne' || mode === 'e' || mode === 'se') {
    width = clamp(width + dx, MIN_CROP_SIZE, 1 - x);
  }

  // Top edge (nw, n, ne)
  if (mode === 'nw' || mode === 'n' || mode === 'ne') {
    const maxBottom = y + height;
    const newY = clamp(y + dy, 0, maxBottom - MIN_CROP_SIZE);
    height = maxBottom - newY;
    y = newY;
  }

  // Bottom edge (sw, s, se)
  if (mode === 'sw' || mode === 's' || mode === 'se') {
    height = clamp(height + dy, MIN_CROP_SIZE, 1 - y);
  }

  return { x, y, width, height };
}

export interface CropMarginsPercent {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export function cropBoxToMarginsPercent(box: CropBox): CropMarginsPercent {
  return {
    top: Math.round(box.y * 1000) / 10,
    left: Math.round(box.x * 1000) / 10,
    right: Math.round((1 - box.x - box.width) * 1000) / 10,
    bottom: Math.round((1 - box.y - box.height) * 1000) / 10,
  };
}

export function marginsPercentToCropBox(margins: CropMarginsPercent): CropBox {
  const minPct = MIN_CROP_SIZE * 100;
  let left = clamp(margins.left, 0, 100 - minPct);
  let right = clamp(margins.right, 0, 100 - left - minPct);
  let top = clamp(margins.top, 0, 100 - minPct);
  let bottom = clamp(margins.bottom, 0, 100 - top - minPct);

  return {
    x: left / 100,
    y: top / 100,
    width: Math.max(MIN_CROP_SIZE, (100 - left - right) / 100),
    height: Math.max(MIN_CROP_SIZE, (100 - top - bottom) / 100),
  };
}

/**
 * Fits a target physical aspect ratio (width / height) centered inside the current crop center.
 */
export function fitAspectToCropBox(
  current: CropBox,
  targetAspectRatio: number,
  pageWidth: number,
  pageHeight: number
): CropBox {
  if (!pageWidth || !pageHeight || targetAspectRatio <= 0) return current;

  const centerX = current.x + current.width / 2;
  const centerY = current.y + current.height / 2;

  const curPxW = current.width * pageWidth;
  const curPxH = current.height * pageHeight;

  let nextPxW = curPxW;
  let nextPxH = nextPxW / targetAspectRatio;

  if (nextPxH > curPxH) {
    nextPxH = curPxH;
    nextPxW = nextPxH * targetAspectRatio;
  }

  let normW = clamp(nextPxW / pageWidth, MIN_CROP_SIZE, 1);
  let normH = clamp(nextPxH / pageHeight, MIN_CROP_SIZE, 1);

  const x = clamp(centerX - normW / 2, 0, 1 - normW);
  const y = clamp(centerY - normH / 2, 0, 1 - normH);

  return { x, y, width: normW, height: normH };
}

/**
 * Scans RGBA image data to locate the bounding box of non-white page content.
 * Returns normalized crop bounds with generous padding, or null if blank/already full.
 */
export function detectContentCropFromRgba(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  whiteThreshold = 244,
  paddingFraction = 0.025
): CropBox | null {
  if (width <= 0 || height <= 0 || data.length < width * height * 4) {
    return null;
  }

  const step = Math.max(1, Math.floor(Math.min(width, height) / 300));
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y += step) {
    const rowOffset = y * width * 4;
    for (let x = 0; x < width; x += step) {
      const idx = rowOffset + x * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const a = data[idx + 3];
      if (a > 24 && (r < whiteThreshold || g < whiteThreshold || b < whiteThreshold)) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    return null;
  }

  const x = clamp(minX / width - paddingFraction, 0, 1 - MIN_CROP_SIZE);
  const y = clamp(minY / height - paddingFraction, 0, 1 - MIN_CROP_SIZE);
  const right = clamp((maxX + step) / width + paddingFraction, x + MIN_CROP_SIZE, 1);
  const bottom = clamp((maxY + step) / height + paddingFraction, y + MIN_CROP_SIZE, 1);

  return {
    x,
    y,
    width: Math.max(MIN_CROP_SIZE, right - x),
    height: Math.max(MIN_CROP_SIZE, bottom - y),
  };
}
