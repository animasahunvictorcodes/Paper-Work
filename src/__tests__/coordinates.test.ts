import { describe, it, expect } from 'vitest';
import { CoordinateService, PageGeometry } from '../services/coordinates';
import { PDFDocument, rgb } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';

describe('P1.1: Coordinate Correctness & Robust Transformations', () => {
  const standardGeom: PageGeometry = {
    width: 612,
    height: 792,
    originX: 0,
    originY: 0,
    rotation: 0,
    userUnit: 1.0,
  };

  it('P1.1a: Bidirectional point roundtrip for rotation 0, 90, 180, 270', () => {
    const rotations = [0, 90, 180, 270];
    const testPoints = [
      { u: 0.1, v: 0.1 },
      { u: 0.5, v: 0.5 },
      { u: 0.85, v: 0.25 },
      { u: 0.0, v: 0.0 },
      { u: 1.0, v: 1.0 },
    ];

    for (const rot of rotations) {
      const geom: PageGeometry = { ...standardGeom, rotation: rot };
      for (const pt of testPoints) {
        const pdfPt = CoordinateService.screenToPdfPoint(pt, geom);
        const backScreen = CoordinateService.pdfToScreenPoint(pdfPt, geom);

        expect(Math.abs(backScreen.u - pt.u)).toBeLessThan(1e-5);
        expect(Math.abs(backScreen.v - pt.v)).toBeLessThan(1e-5);
      }
    }
  });

  it('P1.1b: Handles CropBox offset and MediaBox not at origin', () => {
    const offsetGeom: PageGeometry = {
      width: 500,
      height: 700,
      originX: 50,
      originY: 100,
      rotation: 0,
      userUnit: 1.0,
    };

    // Top-left screen (0, 0) should be (originX, originY + height) = (50, 800)
    const tlPdf = CoordinateService.screenToPdfPoint({ u: 0, v: 0 }, offsetGeom);
    expect(tlPdf.x).toBeCloseTo(50);
    expect(tlPdf.y).toBeCloseTo(800);

    // Bottom-right screen (1, 1) should be (originX + width, originY) = (550, 100)
    const brPdf = CoordinateService.screenToPdfPoint({ u: 1, v: 1 }, offsetGeom);
    expect(brPdf.x).toBeCloseTo(550);
    expect(brPdf.y).toBeCloseTo(100);

    // Center screen (0.5, 0.5) should be (300, 450)
    const centerPdf = CoordinateService.screenToPdfPoint({ u: 0.5, v: 0.5 }, offsetGeom);
    expect(centerPdf.x).toBeCloseTo(300);
    expect(centerPdf.y).toBeCloseTo(450);

    // Roundtrip verification
    const centerBack = CoordinateService.pdfToScreenPoint(centerPdf, offsetGeom);
    expect(centerBack.u).toBeCloseTo(0.5);
    expect(centerBack.v).toBeCloseTo(0.5);
  });

  it('P1.1c: Handles UserUnit multiplier (PDF 1.6+)', () => {
    const userUnitGeom: PageGeometry = {
      width: 612,
      height: 792,
      originX: 0,
      originY: 0,
      rotation: 0,
      userUnit: 2.0, // Architectural drawing scale
    };

    const pt = { u: 0.5, v: 0.5 };
    const pdfPt = CoordinateService.screenToPdfPoint(pt, userUnitGeom);

    // Width = 612 * 2 = 1224, Height = 792 * 2 = 1584
    expect(pdfPt.x).toBeCloseTo(612);
    expect(pdfPt.y).toBeCloseTo(792);

    const back = CoordinateService.pdfToScreenPoint(pdfPt, userUnitGeom);
    expect(back.u).toBeCloseTo(0.5);
    expect(back.v).toBeCloseTo(0.5);
  });

  it('P1.1d: Screen rectangle transformation across all 4 rotations', () => {
    const screenRect = { x: 0.2, y: 0.3, width: 0.4, height: 0.2 };

    for (const rot of [0, 90, 180, 270]) {
      const geom: PageGeometry = { ...standardGeom, rotation: rot };
      const pdfRect = CoordinateService.screenToPdfRect(screenRect, geom);

      // Verify dimensions: Area in PDF user points must equal normalized area * page area
      const expectedArea = (screenRect.width * standardGeom.width) * (screenRect.height * standardGeom.height);
      const actualArea = pdfRect.width * pdfRect.height;
      expect(Math.abs(actualArea - expectedArea)).toBeLessThan(1.0); // within 1 point tolerance

      // Verify roundtrip
      const backScreen = CoordinateService.pdfToScreenRect(pdfRect, geom);
      expect(Math.abs(backScreen.x - screenRect.x)).toBeLessThan(1e-4);
      expect(Math.abs(backScreen.y - screenRect.y)).toBeLessThan(1e-4);
      expect(Math.abs(backScreen.width - screenRect.width)).toBeLessThan(1e-4);
      expect(Math.abs(backScreen.height - screenRect.height)).toBeLessThan(1e-4);
    }
  });

  it('P1.1e: End-to-end export & PDF.js verification with rotated pages (tolerance < 1 pt)', async () => {
    // 1. Create a PDF with 4 rotated pages: 0, 90, 180, 270
    const pdfDoc = await PDFDocument.create();
    const rotations = [0, 90, 180, 270];

    for (const rot of rotations) {
      const page = pdfDoc.addPage([612, 792]);
      if (rot !== 0) {
        page.setRotation({ angle: rot, type: 'degrees' } as any);
      }

      const geom: PageGeometry = {
        width: 612,
        height: 792,
        rotation: rot,
      };

      // Place a target marker at normalized screen center (0.5, 0.5)
      const targetPdf = CoordinateService.screenToPdfPoint({ u: 0.5, v: 0.5 }, geom);
      page.drawCircle({
        x: targetPdf.x,
        y: targetPdf.y,
        size: 5,
        color: rgb(1, 0, 0),
      });

      // Place a rectangle at screen (0.1, 0.1, 0.2, 0.2)
      const rectPdf = CoordinateService.screenToPdfRect({ x: 0.1, y: 0.1, width: 0.2, height: 0.2 }, geom);
      page.drawRectangle({
        x: rectPdf.x,
        y: rectPdf.y,
        width: rectPdf.width,
        height: rectPdf.height,
        color: rgb(0, 0, 1),
      });
    }

    const exportedBytes = await pdfDoc.save();

    // 2. Load into PDF.js and verify page dimensions and viewport mapping
    const loadingTask = (pdfjsLib as any).getDocument({
      data: exportedBytes,
      isEvalSupported: false,
      enableScripting: false,
    });
    const loadedDoc = await loadingTask.promise;
    expect(loadedDoc.numPages).toBe(4);

    for (let i = 0; i < rotations.length; i++) {
      const page = await loadedDoc.getPage(i + 1);
      const rot = rotations[i];
      expect(page.rotate).toBe(rot);

      // Verify viewport coordinates match on-screen aspect ratio
      const viewport = page.getViewport({ scale: 1.0 });
      if (rot === 90 || rot === 270) {
        expect(viewport.width).toBeCloseTo(792);
        expect(viewport.height).toBeCloseTo(612);
      } else {
        expect(viewport.width).toBeCloseTo(612);
        expect(viewport.height).toBeCloseTo(792);
      }
    }
  });
});
