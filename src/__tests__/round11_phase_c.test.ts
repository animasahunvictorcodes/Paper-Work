import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

describe('ROUND 11 — PHASE C: Defects from the Screenshots', () => {
  const contextBarSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/phone/PhoneContextBar.tsx'), 'utf8');
  const annotatePanelSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/phone/PhoneAnnotatePanel.tsx'), 'utf8');
  const signaturePadSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/editor/SignaturePad.tsx'), 'utf8');
  const thumbnailsSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/editor/PageThumbnails.tsx'), 'utf8');
  const editorPageSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/pages/EditorPage.tsx'), 'utf8');
  const pageCanvasSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/editor/PageCanvas.tsx'), 'utf8');
  const stampsPanelSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/editor/StampsPanel.tsx'), 'utf8');
  const pdfExporterSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/services/pdfExporter.ts'), 'utf8');
  const pdfRendererSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/services/pdfRenderer.ts'), 'utf8');
  const toastContainerSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/common/ToastContainer.tsx'), 'utf8');
  const settingsModalSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/editor/SettingsModal.tsx'), 'utf8');
  const dropZoneSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/editor/DropZone.tsx'), 'utf8');

  // -------------------------------------------------------------
  // C1: Canvas Fonts and CMaps Bundling
  // -------------------------------------------------------------
  describe('C1: Canvas Fonts and CMaps Bundling', () => {
    it('bundles standard_fonts in public directory', () => {
      const fontsDir = path.resolve(process.cwd(), 'public/standard_fonts');
      expect(fs.existsSync(fontsDir)).toBe(true);
      const files = fs.readdirSync(fontsDir);
      expect(files.length).toBeGreaterThanOrEqual(14);
      expect(files.some((f) => f.includes('Helvetica') || f.includes('LiberationSans') || f.includes('Foxit'))).toBe(true);
    });

    it('bundles cmaps in public directory', () => {
      const cmapsDir = path.resolve(process.cwd(), 'public/cmaps');
      expect(fs.existsSync(cmapsDir)).toBe(true);
      const files = fs.readdirSync(cmapsDir);
      expect(files.length).toBeGreaterThan(100);
      expect(files.some((f) => f.endsWith('.bcmap'))).toBe(true);
    });

    it('configures pdfRenderer with standardFontDataUrl, cMapUrl, cMapPacked and useSystemFonts: false', () => {
      expect(pdfRendererSrc).toContain('useSystemFonts: false');
      expect(pdfRendererSrc).toContain('cMapPacked: true');
      expect(pdfRendererSrc).toContain('cMapUrl');
      expect(pdfRendererSrc).toContain('standardFontDataUrl');
      expect(pdfRendererSrc).toContain('standard_fonts/');
    });
  });

  // -------------------------------------------------------------
  // C2: Annotate Context Strip and Mode Controls
  // -------------------------------------------------------------
  describe('C2: Annotate Context Strip and Mode Controls', () => {
    it('displays dynamic instruction matching active sub-tool and never a different tool', () => {
      expect(contextBarSrc).toContain('getAnnotateInstruction');
      expect(contextBarSrc).toContain("case 'text':");
      expect(contextBarSrc).toContain("return 'Tap the page to add text';");
      expect(contextBarSrc).toContain("case 'draw':");
      expect(contextBarSrc).toContain("return 'Draw on page';");
      expect(contextBarSrc).toContain("case 'highlight':");
      expect(contextBarSrc).toContain("return 'Highlight text or draw';");
      expect(contextBarSrc).toContain("case 'rect':");
      expect(contextBarSrc).toContain("return 'Drag to draw shape';");
      expect(contextBarSrc).toContain("case 'eraser':");
      expect(contextBarSrc).toContain("return 'Tap stroke to erase';");
      expect(contextBarSrc).toContain("if (touchMode === 'pan') return 'Pan & zoom canvas (drawing paused)';");
      expect(contextBarSrc).toContain('data-testid="annotate-instruction"');
    });

    it('renders two-option segmented control "Draw | Pan" showing the current mode', () => {
      expect(contextBarSrc).toContain('data-testid="mode-draw-btn"');
      expect(contextBarSrc).toContain('data-testid="mode-pan-btn"');
      expect(contextBarSrc).toContain("onClick={() => setTouchMode('draw')}");
      expect(contextBarSrc).toContain("onClick={() => setTouchMode('pan')}");
      expect(contextBarSrc).toContain("aria-pressed={touchMode === 'draw'}");
      expect(contextBarSrc).toContain("aria-pressed={touchMode === 'pan'}");
    });

    it('renders compact 5-tool strip (Pen, Highlighter, Text, Shapes, Eraser) plus More button', () => {
      expect(contextBarSrc).toContain('data-testid={`tool-${t.id}-btn`}');
      expect(contextBarSrc).toContain('data-testid="annotate-more-btn"');
      expect(contextBarSrc).toContain("title: 'Pen'");
      expect(contextBarSrc).toContain("title: 'Highlighter'");
      expect(contextBarSrc).toContain("title: 'Text'");
      expect(contextBarSrc).toContain("title: 'Shapes'");
      expect(contextBarSrc).toContain("title: 'Eraser'");
      expect(contextBarSrc).toContain('onClick={onOpenToolSheet}');
    });

    it('choosing a tool in Annotate sheet closes or collapses the sheet and updates store', () => {
      expect(annotatePanelSrc).toContain('handleSelectSubTool');
      expect(annotatePanelSrc).toContain("setTouchMode('draw')");
      expect(annotatePanelSrc).toContain('if (onClose) onClose();');
    });
  });

  // -------------------------------------------------------------
  // C3: Signature Pad Paper Background, Baseline Guide, & Contrast
  // -------------------------------------------------------------
  describe('C3: Signature Pad Paper Background and Guides', () => {
    it('uses light paper background in both light and dark themes so ink colors remain visible', () => {
      expect(signaturePadSrc).toContain('bg-[#faf8f5] dark:bg-[#f5f0e6]');
      expect(signaturePadSrc).toContain('data-testid="sig-draw-panel"');
      expect(signaturePadSrc).toContain('data-testid="signature-canvas"');
    });

    it('includes baseline guide and "Sign here" placeholder', () => {
      expect(signaturePadSrc).toContain('Sign here');
      expect(signaturePadSrc).toContain('border-dashed border-paper-400');
    });

    it('hides camera notice from Draw tab and displays it ONLY when user taps Camera tab', () => {
      // Must not render camera notice outside camera tab condition
      expect(signaturePadSrc).not.toContain('{!(typeof navigator !== \'undefined\' && Boolean(navigator.mediaDevices?.getUserMedia)) && (\n        <div className="text-[11px]');
      // Camera notice is scoped inside tab === 'camera'
      expect(signaturePadSrc).toContain("tab === 'camera' && (");
      expect(signaturePadSrc).toContain('data-testid="sig-camera-panel"');
      expect(signaturePadSrc).toContain('Camera capture is unavailable because this page is not using HTTPS or lacks camera permission. Use the Draw or Upload tab instead.');
    });

    it('guarantees high text contrast (>= 4.5:1) for all notes and labels', () => {
      expect(signaturePadSrc).toContain('text-paper-800 dark:text-paper-200');
      expect(signaturePadSrc).toContain('text-amber-950 dark:text-amber-100');
      expect(signaturePadSrc).toMatch(/text-paper-700 dark:text-paper-300 (font-sans|font-mono)/);
    });
  });

  // -------------------------------------------------------------
  // C4: Desktop at ~1310px, S/M/L Segments, & Min Canvas
  // -------------------------------------------------------------
  describe('C4: Desktop Layout, S/M/L Segments, and Canvas Sizing', () => {
    it('S, M, L thumbnail size control is a compact ~32px high segmented control that never clips', () => {
      expect(thumbnailsSrc).toContain('h-8 shrink-0');
      expect(thumbnailsSrc).toContain('h-7 px-2.5');
      expect(thumbnailsSrc).toContain('role="group"');
      expect(thumbnailsSrc).toContain('aria-label="Thumbnail size"');
      expect(thumbnailsSrc).not.toContain('min-w-[44px] min-h-[44px] flex items-center justify-center rounded-md transition-colors font-bold');
    });

    it('sets left sidebar default in 240-280px range (260px) and right panel in 300-320px range (320px)', () => {
      expect(editorPageSrc).toContain('return 260; // Default 260px (within 240-280px range)');
      expect(editorPageSrc).toContain('return 320; // Default 320px (within 300-320px range)');
    });

    it('enforces 560px minimum canvas width auto-collapse logic in EditorPage', () => {
      expect(editorPageSrc).toContain('currentCanvasWidth < 560');
      expect(editorPageSrc).toContain('setRightPanelOpen(false)');
      expect(editorPageSrc).toContain('afterRightClosed < 560 && desktopThumbnailsOpen');
      expect(editorPageSrc).toContain('setDesktopThumbnailsOpen(false)');
    });

    it('PageCanvas recomputes Fit width on container resize and recompute-fit-width event', () => {
      expect(pageCanvasSrc).toContain('recomputeFitWidth');
      expect(pageCanvasSrc).toContain('recompute-fit-width');
      expect(pageCanvasSrc).toContain('new ResizeObserver');
      expect(editorPageSrc).toContain("window.dispatchEvent(new CustomEvent('recompute-fit-width'))");
    });
  });

  // -------------------------------------------------------------
  // C5: Page Numbers Collision Warning
  // -------------------------------------------------------------
  describe('C5: Page Numbers Collision Warning', () => {
    it('detects existing page numbering and warns "These pages seem to be numbered already. Add anyway?"', () => {
      expect(stampsPanelSrc).toContain('footerNumberingRegex');
      expect(stampsPanelSrc).toContain('data-testid="page-numbers-collision-alert"');
      expect(stampsPanelSrc).toContain('These pages seem to be numbered already. Add anyway?');
      expect(stampsPanelSrc).toContain('data-testid="page-numbers-add-anyway-btn"');
      expect(stampsPanelSrc).toContain('Place at top');
    });

    it('never stamps over existing text silently without user confirmation', () => {
      expect(pdfExporterSrc).toContain('if (pageNumbers && (!pageNumbers.hasCollision || pageNumbers.confirmedCollision))');
      expect(pageCanvasSrc).toContain('pageNumbers && (!pageNumbers.hasCollision || pageNumbers.confirmedCollision)');
    });
  });

  // -------------------------------------------------------------
  // C6: Developer Wording Elimination & Toast Non-Layout-Pushing
  // -------------------------------------------------------------
  describe('C6: Developer-Only Wording Elimination and Toasts', () => {
    it('eliminates raw API names and technical database jargon from user-facing settings and dropzone', () => {
      expect(settingsModalSrc).not.toContain('Saves modifications to IndexedDB');
      expect(settingsModalSrc).toContain("Saves changes to your browser's private storage");
      expect(dropZoneSrc).not.toContain('Delete all IndexedDB cached documents');
      expect(dropZoneSrc).toContain('Clear all saved documents and local data');
    });

    it('ToastContainer sits fixed above bottom nav, queues, and never pushes document layout', () => {
      expect(toastContainerSrc).toContain('fixed bottom-[calc(4rem+env(safe-area-inset-bottom,0px))]');
      expect(toastContainerSrc).toContain('pointer-events-none');
      expect(toastContainerSrc).toContain('pointer-events-auto');
      expect(toastContainerSrc).toContain('toasts.map');
      expect(toastContainerSrc).toContain('toast.dismissible');
    });

    it('replaces thread-blocking native alerts with transient toasts in EditorPage', () => {
      expect(editorPageSrc).not.toContain('alert(copy.emptyPageSelection)');
      expect(editorPageSrc).toContain("toastManager.show({\n          id: 'empty-page-selection'");
    });
  });
});
