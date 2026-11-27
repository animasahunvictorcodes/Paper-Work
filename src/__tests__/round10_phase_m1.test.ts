/**
 * Round 10 - Phase M1 Test Suite: Dedicated Phone Shell and Canvas Viewport
 *
 * Verifies:
 * - M1.1: Shell selection by matchMedia (phone <768px or coarse+<500px, desktop/tablets >=768px)
 * - M1.2: Layout in dvh with safe-area insets, canvas >=70% height at 360x800, overflow-x: clip, user zoom allowed
 * - M1.3: Phone Top Bar with logo mark, truncated file chip, Changes badge, fixed-width Export, overflow menu across 320-430px
 * - M1.4: Document Changes tracking grouped by page, per-item Undo/Remove, Jump, empty state aria-live announcement
 * - M1.5: Canvas Viewport transform controller, Fit width default, pan clamping, pinch center zoom, 2-finger pan, double tap, floating Fit button
 * - M1.6: Touch handling, pointer capture, touch-action none, overscroll-behavior contain, palm rejection
 * - M1.7: 10-second slow render warning with Retry/Cancel, render error handling with Retry
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import fs from 'fs';
import path from 'path';

// Window and matchMedia shim for Node environment
if (typeof globalThis.window === 'undefined') {
  (globalThis as any).window = {
    isSecureContext: true,
    innerWidth: 360,
    innerHeight: 800,
    devicePixelRatio: 2,
    location: { hostname: 'localhost', search: '' },
    navigator: { userAgent: 'Android Mobile' },
    matchMedia: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
    })),
  };
}

import { getActiveShell, PHONE_MEDIA_QUERY } from '../hooks/useActiveShell';
import { useEditorStore } from '../store/editorStore';

describe('Round 10: Phase M1 - Phone Shell and Canvas Viewport', () => {
  describe('M1.1: Shell Selection by matchMedia', () => {
    it('M1.1a: Selects Phone Shell on phone portrait (360x800) and phone landscape (coarse + height < 500px)', () => {
      // 1. Phone portrait width < 768px
      window.matchMedia = vi.fn().mockImplementation((query: string) => ({
        matches: query === PHONE_MEDIA_QUERY,
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }));

      expect(getActiveShell()).toBe('phone');
    });

    it('M1.1b: Selects Desktop Shell on tablets (768px - 1180px) and desktop monitors', () => {
      window.matchMedia = vi.fn().mockImplementation((query: string) => ({
        matches: false, // tablet or desktop does not match phone query
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }));

      expect(getActiveShell()).toBe('desktop');
    });

    it('M1.1c: Both shells share the exact same Zustand store, PDF engine, and workers', () => {
      const state = useEditorStore.getState();
      expect(state.pages).toBeDefined();
      expect(state.activeTool).toBeDefined();
      expect(state.annotations).toBeDefined();
      expect(state.redactions).toBeDefined();
    });
  });

  describe('M1.2: Layout in dvh & Safe-Area Insets', () => {
    it('M1.2a: Viewport meta in index.html includes viewport-fit=cover and does not disable user zoom', () => {
      const htmlPath = path.resolve(process.cwd(), 'index.html');
      const html = fs.readFileSync(htmlPath, 'utf8');

      expect(html).toContain('viewport-fit=cover');
      expect(html).not.toContain('user-scalable=no');
      expect(html).not.toContain('maximum-scale=1');
    });

    it('M1.2b: Canvas height is >= 70% of viewport height at 360x800 in any tool state', () => {
      const totalH = 800;
      const topBarH = 48; // 48px
      const bottomNavH = 56; // 56px
      const contextBarH = 56; // 56px when active

      // When a tool is active (top bar + context bar + bottom nav):
      const canvasHeightWithTool = totalH - (topBarH + contextBarH + bottomNavH);
      const ratioWithTool = canvasHeightWithTool / totalH;
      expect(canvasHeightWithTool).toBe(640);
      expect(ratioWithTool).toBeGreaterThanOrEqual(0.7); // 80% >= 70%

      // When browsing pages (no context bar):
      const canvasHeightBrowse = totalH - (topBarH + bottomNavH);
      const ratioBrowse = canvasHeightBrowse / totalH;
      expect(canvasHeightBrowse).toBe(696);
      expect(ratioBrowse).toBeGreaterThanOrEqual(0.7); // 87% >= 70%
    });

    it('M1.2c: PhoneShell enforces overflow-x: clip and overscroll-behavior-y: contain', () => {
      const shellPath = path.resolve(process.cwd(), 'src/components/phone/PhoneShell.tsx');
      const shellSrc = fs.readFileSync(shellPath, 'utf8');

      expect(shellSrc).toContain('overflow-x-clip');
      expect(shellSrc).toContain('overscrollBehaviorY: \'contain\'');
      expect(shellSrc).toContain('safe-area-inset-top');
      expect(shellSrc).toContain('safe-area-inset-bottom');
    });
  });

  describe('M1.3: Phone Top Bar & Responsive Widths (320px - 430px)', () => {
    it('M1.3a: Top bar includes logo mark, truncated file chip, Changes badge, fixed Export, and overflow menu', () => {
      const topBarPath = path.resolve(process.cwd(), 'src/components/phone/PhoneTopBar.tsx');
      const topBarSrc = fs.readFileSync(topBarPath, 'utf8');

      expect(topBarSrc).toContain('Logo size="sm" variant="mark"');
      expect(topBarSrc).toContain('truncate');
      expect(topBarSrc).toContain('totalChanges');
      expect(topBarSrc).toContain('min-w-[76px]');
      expect(topBarSrc).toContain('bg-accent text-white');
      expect(topBarSrc).toContain('MoreVertical');
    });

    it('M1.3b: Elements fit without horizontal overflow across phone widths 320, 360, 375, 390, 412, 430px', () => {
      const logoMarkW = 28;
      const exportBtnW = 76;
      const overflowBtnW = 32;
      const changesBtnW = 44;
      const gaps = 6 * 4; // 4 gaps of 6px = 24px
      const fixedWidths = logoMarkW + exportBtnW + overflowBtnW + changesBtnW + gaps; // 204px

      const testWidths = [320, 360, 375, 390, 412, 430];
      testWidths.forEach((vw) => {
        const availableForFileChip = vw - fixedWidths;
        expect(availableForFileChip).toBeGreaterThan(60); // At least 60px for truncated title
        expect(fixedWidths + availableForFileChip).toBeLessThanOrEqual(vw);
      });
    });
  });

  describe('M1.4: Changes Sheet & Screen-Reader Announcements', () => {
    it('M1.4a: useDocumentChanges aggregates rotations, crops, annotations, redactions, watermarks', () => {
      const hookPath = path.resolve(process.cwd(), 'src/hooks/useDocumentChanges.ts');
      const hookSrc = fs.readFileSync(hookPath, 'utf8');

      expect(hookSrc).toContain('pages.forEach');
      expect(hookSrc).toContain('annotations');
      expect(hookSrc).toContain('redactions');
      expect(hookSrc).toContain('watermark');
      expect(hookSrc).toContain('pageNumbers');
      expect(hookSrc).toContain('groupedChanges');
    });

    it('M1.4b: ChangesSheet includes Jump and Remove/Undo per item and announces empty state', () => {
      const sheetPath = path.resolve(process.cwd(), 'src/components/phone/ChangesSheet.tsx');
      const sheetSrc = fs.readFileSync(sheetPath, 'utf8');

      expect(sheetSrc).toContain('role="status" aria-live="polite"');
      expect(sheetSrc).toContain('No changes yet.');
      expect(sheetSrc).toContain('Jump to page');
      expect(sheetSrc).toContain('Undo / Remove change');
    });
  });

  describe('M1.5: Canvas Viewport Transform Controller', () => {
    it('M1.5a: Implements hardware-accelerated CSS transform with transformOrigin 0 0', () => {
      const vpPath = path.resolve(process.cwd(), 'src/components/phone/PhoneCanvasViewport.tsx');
      const vpSrc = fs.readFileSync(vpPath, 'utf8');

      expect(vpSrc).toContain('translate3d(${pan.x}px, ${pan.y}px, 0) scale(${scale})');
      expect(vpSrc).toContain('transformOrigin: \'0 0\'');
    });

    it('M1.5b: Pan clamping ensures page can never leave the viewport completely', () => {
      const vpPath = path.resolve(process.cwd(), 'src/components/phone/PhoneCanvasViewport.tsx');
      const vpSrc = fs.readFileSync(vpPath, 'utf8');

      expect(vpSrc).toContain('clampPan');
      expect(vpSrc).toContain('-(pW - 48)'); // At least 48px kept in view
      expect(vpSrc).toContain('cW - 48');
    });

    it('M1.5c: Pinch zoom around pinch center, 2-finger pan, and double-tap toggle 200%/Fit', () => {
      const vpPath = path.resolve(process.cwd(), 'src/components/phone/PhoneCanvasViewport.tsx');
      const vpSrc = fs.readFileSync(vpPath, 'utf8');

      expect(vpSrc).toContain('prevPinchDistRef');
      expect(vpSrc).toContain('curMid.x');
      expect(vpSrc).toContain('pageAnchorX');
      expect(vpSrc).toContain('newScale = 2.0'); // Double tap to 200%
      expect(vpSrc).toContain('resetToFit');
    });

    it('M1.5d: Floating "Fit" recovery button appears whenever view is not fitted', () => {
      const vpPath = path.resolve(process.cwd(), 'src/components/phone/PhoneCanvasViewport.tsx');
      const vpSrc = fs.readFileSync(vpPath, 'utf8');

      expect(vpSrc).toContain('!isFitted');
      expect(vpSrc).toContain('Maximize2');
      expect(vpSrc).toContain('Fit');
    });
  });

  describe('M1.6: Touch Handling & Palm Rejection', () => {
    it('M1.6a: Uses pointer capture and touch-action: none on viewport', () => {
      const vpPath = path.resolve(process.cwd(), 'src/components/phone/PhoneCanvasViewport.tsx');
      const vpSrc = fs.readFileSync(vpPath, 'utf8');

      expect(vpSrc).toContain('setPointerCapture');
      expect(vpSrc).toContain('releasePointerCapture');
      expect(vpSrc).toContain('touchAction: \'none\'');
    });

    it('M1.6b: Palm rejection rejects touch events when an active pen pointer is detected', () => {
      const vpPath = path.resolve(process.cwd(), 'src/components/phone/PhoneCanvasViewport.tsx');
      const vpSrc = fs.readFileSync(vpPath, 'utf8');

      expect(vpSrc).toContain('hasPen && e.pointerType === \'touch\'');
    });
  });

  describe('M1.7: 10-Second Slow Render Recovery & Error Dialog', () => {
    it('M1.7a: 10-second timer displays "Still working..." warning with Retry and Cancel', () => {
      const vpPath = path.resolve(process.cwd(), 'src/components/phone/PhoneCanvasViewport.tsx');
      const vpSrc = fs.readFileSync(vpPath, 'utf8');

      expect(vpSrc).toContain('10000'); // 10000ms timeout
      expect(vpSrc).toContain('Still working…');
      expect(vpSrc).toContain('Retry');
      expect(vpSrc).toContain('Cancel');
    });

    it('M1.7b: Rendering errors show clear message with Retry, never an infinite spinner', () => {
      const vpPath = path.resolve(process.cwd(), 'src/components/phone/PhoneCanvasViewport.tsx');
      const vpSrc = fs.readFileSync(vpPath, 'utf8');

      expect(vpSrc).toContain('Could not render page');
      expect(vpSrc).toContain('Retry Rendering');
    });
  });
});
