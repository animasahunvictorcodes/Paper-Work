/**
 * Unified Coordinate Service for Paper Work
 *
 * Implements bi-directional coordinate transformation between:
 * 1. Screen Normalized Space: (u, v) in [0, 1] where (0, 0) is top-left of the visible,
 *    rotated, and cropped page as viewed by the user.
 * 2. PDF User Space: (x, y) in PDF points (1/72 inch default) where (0, 0) is bottom-left,
 *    accounting for CropBox, MediaBox offsets, visual rotation (0, 90, 180, 270), and UserUnit.
 */

export interface PageGeometry {
  /** Page width in PDF points from CropBox (or MediaBox) */
  width: number;
  /** Page height in PDF points from CropBox (or MediaBox) */
  height: number;
  /** CropBox origin X offset in PDF user space (defaults to 0) */
  originX?: number;
  /** CropBox origin Y offset in PDF user space (defaults to 0) */
  originY?: number;
  /** Visual page rotation in degrees clockwise: 0, 90, 180, or 270 */
  rotation: number;
  /** UserUnit multiplier (PDF 1.6+, default 1.0) */
  userUnit?: number;
}

export interface ScreenPoint {
  /** Normalized X [0, 1] from left of visible screen */
  u: number;
  /** Normalized Y [0, 1] from top of visible screen */
  v: number;
}

export interface PdfPoint {
  /** X coordinate in PDF user space */
  x: number;
  /** Y coordinate in PDF user space */
  y: number;
}

export interface ScreenRect {
  /** Normalized X [0, 1] */
  x: number;
  /** Normalized Y [0, 1] */
  y: number;
  /** Normalized width [0, 1] */
  width: number;
  /** Normalized height [0, 1] */
  height: number;
}

export interface PdfRect {
  /** Bottom-left X in PDF user space */
  x: number;
  /** Bottom-left Y in PDF user space */
  y: number;
  /** Width in PDF points */
  width: number;
  /** Height in PDF points */
  height: number;
  /** Optional rotation in degrees to apply to the drawn object */
  rotationDegrees?: number;
}

export class CoordinateService {
  /**
   * Normalizes rotation to 0, 90, 180, or 270 degrees.
   */
  static normalizeRotation(deg: number = 0): number {
    return ((deg % 360) + 360) % 360;
  }

  /**
   * Converts a screen normalized point (u, v) in [0, 1] to PDF user space (x, y).
   */
  static screenToPdfPoint(pt: ScreenPoint, geom: PageGeometry): PdfPoint {
    const rot = this.normalizeRotation(geom.rotation);
    const originX = geom.originX || 0;
    const originY = geom.originY || 0;
    const W = geom.width;
    const H = geom.height;
    const scale = geom.userUnit || 1.0;

    let rawX = 0;
    let rawY = 0;

    switch (rot) {
      case 0:
        rawX = originX + pt.u * W;
        rawY = originY + (1 - pt.v) * H;
        break;
      case 90:
        // Clockwise 90deg: screen top is PDF right, screen left is PDF bottom
        rawX = originX + pt.v * W;
        rawY = originY + pt.u * H;
        break;
      case 180:
        // Clockwise 180deg: screen top is PDF bottom, screen left is PDF right
        rawX = originX + (1 - pt.u) * W;
        rawY = originY + pt.v * H;
        break;
      case 270:
        // Clockwise 270deg: screen top is PDF left, screen left is PDF top
        rawX = originX + (1 - pt.v) * W;
        rawY = originY + (1 - pt.u) * H;
        break;
      default:
        rawX = originX + pt.u * W;
        rawY = originY + (1 - pt.v) * H;
        break;
    }

    return {
      x: rawX * scale,
      y: rawY * scale,
    };
  }

  /**
   * Converts a PDF user space point (x, y) back to screen normalized (u, v) in [0, 1].
   */
  static pdfToScreenPoint(pt: PdfPoint, geom: PageGeometry): ScreenPoint {
    const rot = this.normalizeRotation(geom.rotation);
    const originX = geom.originX || 0;
    const originY = geom.originY || 0;
    const W = geom.width;
    const H = geom.height;
    const scale = geom.userUnit || 1.0;

    const unscaledX = pt.x / scale;
    const unscaledY = pt.y / scale;

    const relX = (unscaledX - originX) / W;
    const relY = (unscaledY - originY) / H;

    let u = 0;
    let v = 0;

    switch (rot) {
      case 0:
        u = relX;
        v = 1 - relY;
        break;
      case 90:
        u = relY;
        v = relX;
        break;
      case 180:
        u = 1 - relX;
        v = relY;
        break;
      case 270:
        u = 1 - relY;
        v = 1 - relX;
        break;
      default:
        u = relX;
        v = 1 - relY;
        break;
    }

    return {
      u: Math.max(0, Math.min(1, u)),
      v: Math.max(0, Math.min(1, v)),
    };
  }

  /**
   * Transforms a normalized screen rectangle to an unrotated PDF user space rectangle.
   * Handles visual page rotation so the drawn rectangle visually matches the user's on-screen box.
   */
  static screenToPdfRect(rect: ScreenRect, geom: PageGeometry): PdfRect {
    const rot = this.normalizeRotation(geom.rotation);
    const originX = geom.originX || 0;
    const originY = geom.originY || 0;
    const W = geom.width;
    const H = geom.height;
    const scale = geom.userUnit || 1.0;

    let x = 0;
    let y = 0;
    let width = 0;
    let height = 0;

    switch (rot) {
      case 0:
        x = originX + rect.x * W;
        y = originY + (1 - rect.y - rect.height) * H;
        width = rect.width * W;
        height = rect.height * H;
        break;
      case 90:
        // Screen width corresponds to PDF Y height; Screen height corresponds to PDF X width
        x = originX + rect.y * W;
        y = originY + rect.x * H;
        width = rect.height * W;
        height = rect.width * H;
        break;
      case 180:
        x = originX + (1 - rect.x - rect.width) * W;
        y = originY + rect.y * H;
        width = rect.width * W;
        height = rect.height * H;
        break;
      case 270:
        x = originX + (1 - rect.y - rect.height) * W;
        y = originY + (1 - rect.x - rect.width) * H;
        width = rect.height * W;
        height = rect.width * H;
        break;
      default:
        x = originX + rect.x * W;
        y = originY + (1 - rect.y - rect.height) * H;
        width = rect.width * W;
        height = rect.height * H;
        break;
    }

    return {
      x: x * scale,
      y: y * scale,
      width: width * scale,
      height: height * scale,
      rotationDegrees: rot,
    };
  }

  /**
   * Transforms an unrotated PDF user space rectangle back to screen normalized rectangle.
   */
  static pdfToScreenRect(rect: PdfRect, geom: PageGeometry): ScreenRect {
    const scale = geom.userUnit || 1.0;
    const p1 = this.pdfToScreenPoint({ x: rect.x, y: rect.y }, geom);
    const p2 = this.pdfToScreenPoint(
      { x: rect.x + rect.width / scale, y: rect.y + rect.height / scale },
      geom
    );

    const minU = Math.min(p1.u, p2.u);
    const maxU = Math.max(p1.u, p2.u);
    const minV = Math.min(p1.v, p2.v);
    const maxV = Math.max(p1.v, p2.v);

    return {
      x: minU,
      y: minV,
      width: maxU - minU,
      height: maxV - minV,
    };
  }

  /**
   * Transforms freehand stroke points from normalized screen coordinates to PDF user points.
   */
  static screenPointsToPdf(points: { x: number; y: number }[], geom: PageGeometry): PdfPoint[] {
    return points.map((p) => this.screenToPdfPoint({ u: p.x, v: p.y }, geom));
  }
}
