/**
 * Coordinate transform and rotation helpers for PDF pages and annotations.
 */

export function normalizeRotation(current: number, delta: number = 0): number {
  return ((current + delta) % 360 + 360) % 360;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Size {
  width: number;
  height: number;
}

export interface Point {
  x: number;
  y: number;
  pressure?: number;
}

/**
 * Perpendicular distance from a point p to line segment vw
 */
export function distanceToSegmentSquared(p: Point, v: Point, w: Point): number {
  const l2 = (v.x - w.x) * (v.x - w.x) + (v.y - w.y) * (v.y - w.y);
  if (l2 === 0) return (p.x - v.x) * (p.x - v.x) + (p.y - v.y) * (p.y - v.y);
  let t = ((p.x - v.x) * (w.x - v.x) + (p.y - v.y) * (w.y - v.y)) / l2;
  t = Math.max(0, Math.min(1, t));
  const projX = v.x + t * (w.x - v.x);
  const projY = v.y + t * (w.y - v.y);
  return (p.x - projX) * (p.x - projX) + (p.y - projY) * (p.y - projY);
}

export function distanceToSegment(p: Point, v: Point, w: Point): number {
  return Math.sqrt(distanceToSegmentSquared(p, v, w));
}

/**
 * Ramer-Douglas-Peucker (RDP) point simplification algorithm.
 * Reduces point count of strokes by 50-80% while preserving shape fidelity.
 */
export function simplifyPoints(points: Point[], tolerance: number = 0.0015): Point[] {
  if (points.length <= 2) return points;

  let maxDist = 0;
  let index = 0;
  const start = points[0];
  const end = points[points.length - 1];

  for (let i = 1; i < points.length - 1; i++) {
    const dist = distanceToSegment(points[i], start, end);
    if (dist > maxDist) {
      maxDist = dist;
      index = i;
    }
  }

  if (maxDist > tolerance) {
    const left = simplifyPoints(points.slice(0, index + 1), tolerance);
    const right = simplifyPoints(points.slice(index), tolerance);
    return left.slice(0, left.length - 1).concat(right);
  } else {
    return [start, end];
  }
}

/**
 * Generates a smooth SVG path string from points using midpoint quadratic Beziers.
 */
export function smoothPointsToSvgPath(
  points: Point[],
  scaleX: number = 1,
  scaleY: number = 1
): string {
  if (points.length === 0) return '';
  if (points.length === 1) {
    const x = points[0].x * scaleX;
    const y = points[0].y * scaleY;
    return `M ${x} ${y} L ${x + 0.1} ${y + 0.1}`;
  }
  if (points.length === 2) {
    return `M ${points[0].x * scaleX} ${points[0].y * scaleY} L ${points[1].x * scaleX} ${points[1].y * scaleY}`;
  }

  let path = `M ${points[0].x * scaleX} ${points[0].y * scaleY}`;
  for (let i = 1; i < points.length - 1; i++) {
    const xc = ((points[i].x + points[i + 1].x) / 2) * scaleX;
    const yc = ((points[i].y + points[i + 1].y) / 2) * scaleY;
    path += ` Q ${points[i].x * scaleX} ${points[i].y * scaleY}, ${xc} ${yc}`;
  }
  path += ` L ${points[points.length - 1].x * scaleX} ${points[points.length - 1].y * scaleY}`;
  return path;
}

/**
 * Checks if a point collides with a stroke (list of points) within a hit tolerance
 */
export function strokeIntersectsPoint(points: Point[], pt: Point, tolerance: number = 0.02): boolean {
  if (!points || points.length < 2) return false;
  const tolSq = tolerance * tolerance;
  for (let i = 0; i < points.length - 1; i++) {
    if (distanceToSegmentSquared(pt, points[i], points[i + 1]) <= tolSq) {
      return true;
    }
  }
  return false;
}

/**
 * Checks if a point is inside a rectangle (normalized 0..1 coordinates)
 */
export function pointInRect(pt: Point, rect: Rect): boolean {
  return (
    pt.x >= rect.x &&
    pt.x <= rect.x + rect.width &&
    pt.y >= rect.y &&
    pt.y <= rect.y + rect.height
  );
}

/**
 * Snaps a value to a collection of guide lines if within threshold
 */
export function snapToGuide(val: number, guides: number[], threshold: number = 0.01): { val: number; snapped: boolean; guide: number } {
  for (const g of guides) {
    if (Math.abs(val - g) <= threshold) {
      return { val: g, snapped: true, guide: g };
    }
  }
  return { val, snapped: false, guide: val };
}


/**
 * Transforms normalized coordinates (0..1) under rotation (0, 90, 180, 270)
 */
export function rotateNormalizedRect(rect: Rect, rotationDegrees: number): Rect {
  const rot = normalizeRotation(rotationDegrees);
  if (rot === 0) return { ...rect };
  if (rot === 90) {
    return {
      x: 1 - rect.y - rect.height,
      y: rect.x,
      width: rect.height,
      height: rect.width,
    };
  }
  if (rot === 180) {
    return {
      x: 1 - rect.x - rect.width,
      y: 1 - rect.y - rect.height,
      width: rect.width,
      height: rect.height,
    };
  }
  if (rot === 270) {
    return {
      x: rect.y,
      y: 1 - rect.x - rect.width,
      width: rect.height,
      height: rect.width,
    };
  }
  return { ...rect };
}

/**
 * Converts a normalized crop rect (0..1) to PDF point coordinates (CropBox)
 */
export function toPdfCropBox(crop: Rect, pageSize: Size): Rect {
  const x = Math.max(0, Math.min(crop.x, 1));
  const y = Math.max(0, Math.min(crop.y, 1));
  const width = Math.max(0, Math.min(crop.width, 1 - x));
  const height = Math.max(0, Math.min(crop.height, 1 - y));

  return {
    x: x * pageSize.width,
    y: y * pageSize.height,
    width: width * pageSize.width,
    height: height * pageSize.height,
  };
}
