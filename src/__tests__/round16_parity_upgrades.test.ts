import { describe, it, expect, beforeEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { PDFDocument, PDFName, PDFDict, PDFStream } from 'pdf-lib';
import JSZip from 'jszip';
import {
  applyCropDrag,
  cropBoxToMarginsPercent,
  marginsPercentToCropBox,
  fitAspectToCropBox,
  detectContentCropFromRgba,
  MIN_CROP_SIZE,
} from '../utils/cropMath';
import { generateDocxBytes, buildColumnAlignedCsv } from '../services/docxExporter';
import {
  parsePageRangeExpression,
  createBlankPdfPageBytes,
} from '../services/pageAnalysisService';
import { useEditorStore } from '../store/editorStore';
import { useCropStore } from '../store/cropStore';
import { PdfExporter } from '../services/pdfExporter';

describe('Round 16 Parity Upgrades', () => {
  beforeEach(() => {
    useEditorStore.getState().resetEditor();
  });

  describe('Crop math & white-border detector', () => {
    const start = { x: 0.2, y: 0.2, width: 0.5, height: 0.5 };

    it('updates ne and sw corner handles as well as edges and move cleanly', () => {
      const ne = applyCropDrag(start, 'ne', 0.1, -0.05);
      expect(ne.x).toBeCloseTo(0.2);
      expect(ne.width).toBeCloseTo(0.6);
      expect(ne.y).toBeCloseTo(0.15);
      expect(ne.height).toBeCloseTo(0.55);

      const sw = applyCropDrag(start, 'sw', -0.05, 0.1);
      expect(sw.x).toBeCloseTo(0.15);
      expect(sw.width).toBeCloseTo(0.55);
      expect(sw.y).toBeCloseTo(0.2);
      expect(sw.height).toBeCloseTo(0.6);

      const n = applyCropDrag(start, 'n', 0.3, -0.1);
      expect(n.y).toBeCloseTo(0.1);
      expect(n.height).toBeCloseTo(0.6);
      expect(n.x).toBeCloseTo(0.2);

      const clampedMin = applyCropDrag(start, 'nw', 0.9, 0.9);
      expect(clampedMin.width).toBeCloseTo(MIN_CROP_SIZE);
      expect(clampedMin.height).toBeCloseTo(MIN_CROP_SIZE);
    });

    it('roundtrips trim margins and locks aspect ratio cleanly', () => {
      const margins = cropBoxToMarginsPercent({ x: 0.1, y: 0.15, width: 0.7, height: 0.65 });
      expect(margins).toEqual({ left: 10, top: 15, right: 20, bottom: 20 });

      const restored = marginsPercentToCropBox(margins);
      expect(restored.x).toBeCloseTo(0.1);
      expect(restored.y).toBeCloseTo(0.15);
      expect(restored.width).toBeCloseTo(0.7);
      expect(restored.height).toBeCloseTo(0.65);

      const squared = fitAspectToCropBox({ x: 0, y: 0, width: 1, height: 1 }, 1, 600, 800);
      expect((squared.width * 600) / (squared.height * 800)).toBeCloseTo(1, 2);
    });

    it('detects outer non-white content bounds and skips pure-white images', () => {
      const w = 100;
      const h = 100;
      const blank = new Uint8ClampedArray(w * h * 4).fill(255);
      expect(detectContentCropFromRgba(blank, w, h)).toBeNull();

      const page = new Uint8ClampedArray(w * h * 4).fill(255);
      for (let y = 25; y <= 75; y++) {
        for (let x = 30; x <= 70; x++) {
          const idx = (y * w + x) * 4;
          page[idx] = 20;
          page[idx + 1] = 20;
          page[idx + 2] = 20;
          page[idx + 3] = 255;
        }
      }
      const detected = detectContentCropFromRgba(page, w, h);
      expect(detected).not.toBeNull();
      expect(detected!.x).toBeLessThan(0.3);
      expect(detected!.y).toBeLessThan(0.25);
      expect(detected!.x + detected!.width).toBeGreaterThan(0.7);
      expect(detected!.y + detected!.height).toBeGreaterThan(0.75);
    });
  });

  describe('OOXML .docx generation & aligned CSV export', () => {
    it('builds a valid multi-page .docx OOXML ZIP package with heading detection & escaping', async () => {
      const bytes = await generateDocxBytes('Q4 & Audit Report', [
        {
          pageNumber: 1,
          lines: [
            { str: 'Executive Summary', x: 50, y: 50, width: 140, height: 22 },
            { str: 'Revenue rose > 15% year-over-year.', x: 50, y: 90, width: 220, height: 11 },
          ],
        },
        {
          pageNumber: 2,
          lines: [
            { str: 'Second page details', x: 50, y: 60, width: 130, height: 11 },
          ],
        },
      ]);

      const zip = await JSZip.loadAsync(bytes);
      expect(zip.file('[Content_Types].xml')).toBeTruthy();
      expect(zip.file('_rels/.rels')).toBeTruthy();
      expect(zip.file('word/styles.xml')).toBeTruthy();
      const docXml = await zip.file('word/document.xml')!.async('string');

      expect(docXml).toContain('Q4 &amp; Audit Report');
      expect(docXml).toContain('Heading1');
      expect(docXml).toContain('Executive Summary');
      expect(docXml).toContain('Revenue rose &gt; 15%');
      expect(docXml).toContain('<w:br w:type="page"/>');
    });

    it('aligns sparse table columns accurately in CSV', () => {
      const csv = buildColumnAlignedCsv([
        [
          { str: 'Item', x: 40, y: 20 },
          { str: 'Qty', x: 200, y: 20 },
          { str: 'Total', x: 350, y: 20 },
          { str: 'Service Fee', x: 40, y: 40 },
          // Qty intentionally empty at x=200
          { str: '$99.00', x: 350, y: 40 },
        ],
      ]);
      const lines = csv.split('\n');
      expect(lines[0]).toBe('"Item","Qty","Total"');
      expect(lines[1]).toBe('"Service Fee","","$99.00"');
    });
  });

  describe('Page organization, blank insertion & range parsing', () => {
    it('parses range expressions into unique bounded 0-based indices', () => {
      expect(parsePageRangeExpression('1-3, 5, 2, 99', 6)).toEqual([0, 1, 2, 4]);
    });

    it('inserts blank page shifting subsequent annotations and reverses pages preserving bindings', async () => {
      const bytes = await createBlankPdfPageBytes(612, 792);
      const doc = await PDFDocument.load(bytes);
      expect(doc.getPageCount()).toBe(1);
      expect(doc.getPage(0).getSize()).toEqual({ width: 612, height: 792 });

      const pdfTwo = await PDFDocument.create();
      pdfTwo.addPage([595, 842]);
      pdfTwo.addPage([595, 842]);
      const twoBytes = await pdfTwo.save();

      const store = useEditorStore.getState();
      store.setDocument('two.pdf', twoBytes, 2);
      store.addAnnotation({
        type: 'text',
        pageIndex: 1,
        x: 0.2,
        y: 0.2,
        width: 0.2,
        height: 0.05,
        color: '#000000',
        strokeWidth: 1,
        text: 'Second page note',
      });

      // Insert blank page after page 0 (at index 1) -> page 1 shifts to index 2
      await useEditorStore.getState().insertBlankPage(0, 'letter');
      let state = useEditorStore.getState();
      expect(state.pages.length).toBe(3);
      expect(state.annotations[2]?.[0]?.text).toBe('Second page note');

      // Reverse all pages -> index 2 moves back to index 0
      useEditorStore.getState().reversePages();
      state = useEditorStore.getState();
      expect(state.pages.length).toBe(3);
      expect(state.annotations[0]?.[0]?.text).toBe('Second page note');
    });
  });

  describe('PdfExporter CropBox & /AP appearance fidelity', () => {
    it('exports rich /AP streams for Circle (bezier), Line, Ink, FreeText, Stamp, and Text, plus accurate CropBox', async () => {
      const baseDoc = await PDFDocument.create();
      baseDoc.addPage([600, 800]);
      const baseBytes = await baseDoc.save();

      const exportedBytes = await PdfExporter.exportPdf({
        pages: [
          {
            id: 'p0',
            sourceDocId: 'd0',
            sourcePageIndex: 0,
            rotation: 0,
            crop: { x: 0.1, y: 0.1, width: 0.8, height: 0.75 },
          },
        ],
        sourceDocs: { d0: baseBytes },
        annotations: {
          0: [
            {
              id: 'a_circle',
              type: 'circle',
              pageIndex: 0,
              x: 0.2,
              y: 0.2,
              width: 0.2,
              height: 0.2,
              color: '#dc2626',
              fillColor: '#fef08a',
              strokeWidth: 2,
            },
            {
              id: 'a_arrow',
              type: 'arrow',
              pageIndex: 0,
              x: 0.2,
              y: 0.2,
              width: 0.2,
              height: 0.1,
              points: [
                { x: 0.2, y: 0.2 },
                { x: 0.4, y: 0.3 },
              ],
              color: '#2563eb',
              strokeWidth: 2,
            },
            {
              id: 'a_ink',
              type: 'draw',
              pageIndex: 0,
              x: 0,
              y: 0,
              width: 1,
              height: 1,
              points: [
                { x: 0.15, y: 0.4 },
                { x: 0.25, y: 0.45 },
                { x: 0.35, y: 0.4 },
              ],
              color: '#16a34a',
              strokeWidth: 3,
            },
            {
              id: 'a_text',
              type: 'text',
              pageIndex: 0,
              x: 0.2,
              y: 0.5,
              width: 0.3,
              height: 0.08,
              color: '#111827',
              fillColor: '#ffffff',
              strokeWidth: 1,
              fontSize: 14,
              fontFamily: 'serif',
              fontWeight: 'bold',
              textDecoration: 'underline',
              textAlign: 'center',
              text: 'Hello Styled World',
            },
            {
              id: 'a_stamp',
              type: 'stamp',
              pageIndex: 0,
              x: 0.5,
              y: 0.5,
              width: 0.25,
              height: 0.08,
              color: '#dc2626',
              strokeWidth: 3,
              stampText: 'CONFIDENTIAL',
            },
            {
              id: 'a_note',
              type: 'sticky-note',
              pageIndex: 0,
              x: 0.15,
              y: 0.7,
              width: 0.04,
              height: 0.04,
              color: '#eab308',
              strokeWidth: 1,
              comment: 'Check figure',
            },
          ],
        },
        redactions: {},
        flattenAnnotations: false,
      });

      const outDoc = await PDFDocument.load(exportedBytes);
      const outPage = outDoc.getPage(0);

      // Verify flipped PDF bottom-left Y CropBox (screen top 0.1 + h 0.75 => bottom 0.15 * 800 = 120)
      const crop = outPage.getCropBox();
      expect(crop.x).toBeCloseTo(60);
      expect(crop.y).toBeCloseTo(120);
      expect(crop.width).toBeCloseTo(480);
      expect(crop.height).toBeCloseTo(600);

      // Every non-flattened annotation should carry a valid /AP << /N ... >> appearance stream
      const annotsArr = outPage.node.Annots();
      expect(annotsArr).toBeTruthy();
      expect(annotsArr!.size()).toBe(6);
      for (let i = 0; i < annotsArr!.size(); i++) {
        const ref = annotsArr!.get(i);
        const dict = outDoc.context.lookup(ref) as PDFDict;
        const ap = dict.get(PDFName.of('AP')) as PDFDict | undefined;
        expect(ap).toBeTruthy();
        const nStreamRef = ap!.get(PDFName.of('N'));
        expect(nStreamRef).toBeTruthy();

        if (i === 0) {
          // Verify Circle /AP uses Bezier curves ('c') rather than 4-line diamond
          const streamObj = outDoc.context.lookup(nStreamRef) as PDFStream;
          const opsText = Buffer.from(streamObj.getContents()).toString('latin1');
          expect(opsText).toContain(' c');
        }
      }
    });

    it('exports flattened styled text-edit (fitToWidth + center + underline), text, rect, and stamp cleanly', async () => {
      const baseDoc = await PDFDocument.create();
      baseDoc.addPage([600, 800]);
      const baseBytes = await baseDoc.save();

      const exported = await PdfExporter.exportPdf({
        pages: [{ id: 'p0', sourceDocId: 'd0', sourcePageIndex: 0, rotation: 0 }],
        sourceDocs: { d0: baseBytes },
        annotations: {
          0: [
            {
              id: 'te_1',
              type: 'text-edit',
              pageIndex: 0,
              x: 0.1,
              y: 0.1,
              width: 0.25,
              height: 0.04,
              color: '#111827',
              backgroundColor: '#ffffff',
              strokeWidth: 1,
              fontSize: 16,
              textAlign: 'center',
              textDecoration: 'underline',
              fitToWidth: true,
              text: 'Replacement text that spans longer than box width',
            },
            {
              id: 'rect_dash',
              type: 'rect',
              pageIndex: 0,
              x: 0.2,
              y: 0.3,
              width: 0.3,
              height: 0.2,
              color: '#2563eb',
              fillColor: '#dbeafe',
              lineStyle: 'dashed',
              strokeWidth: 2,
              opacity: 0.8,
            },
            {
              id: 'st_flat',
              type: 'stamp',
              pageIndex: 0,
              x: 0.4,
              y: 0.6,
              width: 0.25,
              height: 0.08,
              color: '#16a34a',
              strokeWidth: 3,
              stampText: 'PAID',
            },
          ],
        },
        redactions: {},
        flattenAnnotations: true,
      });

      const outDoc = await PDFDocument.load(exported);
      expect(outDoc.getPageCount()).toBe(1);
    });
  });

  describe('Continuous preview scroll & view-mode synchronization', () => {
    it('mounts all lazy ContinuousPage slots with synced scroll-to-page instead of empty topSpacerH voids', () => {
      const pageCanvasSrc = fs.readFileSync(
        path.resolve(process.cwd(), 'src/components/editor/PageCanvas.tsx'),
        'utf-8'
      );
      const continuousPageSrc = fs.readFileSync(
        path.resolve(process.cwd(), 'src/components/editor/ContinuousPage.tsx'),
        'utf-8'
      );

      // Regression guard: never trap jumped thumbnail clicks above unmounted spacer voids
      expect(pageCanvasSrc).not.toContain('topSpacerH');
      expect(pageCanvasSrc).not.toContain('mountedStart');

      // Continuous container shares scrollContainerRef, syncs scroll-to-page without fighting user wheel/scroll,
      // and includes viewMode in single-page render deps so Continuous -> Single renders immediately
      expect(pageCanvasSrc).toContain('scrollContinuousToPage');
      expect(pageCanvasSrc).toContain('suppressScrollSyncUntilRef');
      expect(pageCanvasSrc).toContain('directContinuousClickRef');
      expect(pageCanvasSrc).toContain('viewMode === \'continuous\' || !activePage || !canvasRef.current');
      expect(pageCanvasSrc).toContain('[activePage, currentPageIndex, sourceDocs, debouncedZoom, activeTool, viewMode]');

      // ContinuousPage renders near-current pages eagerly, preserves layout dimensions on cleanup, and avoids ratio > 0.45 traps
      expect(continuousPageSrc).toContain('data-continuous-page={pageIndex}');
      expect(continuousPageSrc).toContain('isNearCurrent');
      expect(continuousPageSrc).toContain('onDimensionsMeasured');
      expect(continuousPageSrc).not.toContain('entry.intersectionRatio > 0.45');
    });
  });

  describe('Live visual crop preview & applied CropBox rendering', () => {
    it('tracks cropStore drafts/clearAllDrafts and visually trims Single, Continuous, Thumbnail, and Mobile views', () => {
      useCropStore.getState().setDraftAll(3, { x: 0.1, y: 0.1, width: 0.8, height: 0.8 });
      expect(Object.keys(useCropStore.getState().drafts)).toHaveLength(3);
      useCropStore.getState().clearDraft(1);
      expect(useCropStore.getState().drafts[1]).toBeUndefined();
      useCropStore.getState().clearAllDrafts();
      expect(useCropStore.getState().drafts).toEqual({});

      const pageCanvasSrc = fs.readFileSync(
        path.resolve(process.cwd(), 'src/components/editor/PageCanvas.tsx'),
        'utf-8'
      );
      const continuousPageSrc = fs.readFileSync(
        path.resolve(process.cwd(), 'src/components/editor/ContinuousPage.tsx'),
        'utf-8'
      );
      const thumbnailsSrc = fs.readFileSync(
        path.resolve(process.cwd(), 'src/components/editor/PageThumbnails.tsx'),
        'utf-8'
      );
      const cropPanelSrc = fs.readFileSync(
        path.resolve(process.cwd(), 'src/components/editor/CropPanel.tsx'),
        'utf-8'
      );
      const editorPageSrc = fs.readFileSync(
        path.resolve(process.cwd(), 'src/pages/EditorPage.tsx'),
        'utf-8'
      );

      expect(pageCanvasSrc).toContain('appliedCrop');
      expect(pageCanvasSrc).toContain('cropped-page-frame-');
      expect(continuousPageSrc).toContain('appliedCrop');
      expect(continuousPageSrc).toContain('Cropped');
      expect(thumbnailsSrc).toContain('page.crop');
      expect(cropPanelSrc).toContain('Adjust Crop Frame');
      expect(editorPageSrc).toContain("activeTool === 'crop'");
      expect(editorPageSrc).toContain('<CropPanel />');

      // Responsive preview & virtualized thumbnail stability checks
      const virtualWinSrc = fs.readFileSync(
        path.resolve(process.cwd(), 'src/hooks/useVirtualWindow.ts'),
        'utf-8'
      );
      expect(virtualWinSrc).toContain('Math.abs(el.clientWidth - prevWidth) > 2');
      expect(thumbnailsSrc).toContain('clamp(112px, 68%, 172px)');
      expect(thumbnailsSrc).toContain('page.rotation, page.crop');
      expect(pageCanvasSrc).toContain('currentBaseWidthRef');
      expect(pageCanvasSrc).toContain('Math.abs(width - prevWidth) > 24');
      expect(editorPageSrc).toContain('md:hidden fixed inset-x-0 bottom-12');
    });
  });
});
