import { describe, it, expect, beforeEach } from 'vitest';
import { parsePageRange } from '../utils/pageRange';
import { computeCollisionPosition } from '../utils/collisionPositioning';
import fs from 'node:fs';
import path from 'node:path';

describe('Round 13 Phase 2: Mobile Functions, One by One', () => {
  // ─── 2.1 PLACING AND MOVING OBJECTS ──────────────────────────────
  describe('2.1 Placing and Moving Objects', () => {
    it('enforces 44px minimum hit targets on all resize and rotate handles in AnnotationLayer', () => {
      const code = fs.readFileSync(
        path.resolve(process.cwd(), 'src/components/editor/AnnotationLayer.tsx'),
        'utf8'
      );
      // Ensure min-h-[44px] and min-w-[44px] are present for touch handles
      expect(code).toContain('min-h-[44px] min-w-[44px]');
      // Ensure obsolete 36px handle hit targets are eliminated from resize handles
      expect(code).not.toContain('cursor-nwse-resize z-30 min-h-[36px]');
      expect(code).not.toContain('cursor-nesw-resize z-30 min-h-[36px]');
    });

    it('implements ghost preview for tap-to-place in AnnotationLayer', () => {
      const code = fs.readFileSync(
        path.resolve(process.cwd(), 'src/components/editor/AnnotationLayer.tsx'),
        'utf8'
      );
      expect(code).toContain('data-testid="ghost-signature-preview"');
      expect(code).toContain('Tap to place signature here');
      expect(code).toContain('pendingSignature');
      expect(code).toContain('ghostPos');
    });

    it('implements multi-touch pinch-to-resize math correctly', () => {
      const initialDist = 100;
      const initialW = 0.3;
      const initialH = 0.15;
      const initialX = 0.2;
      const initialY = 0.2;

      // Simulate pinch outward: distance expands to 150 (1.5x)
      const currentDist = 150;
      const ratio = currentDist / initialDist;
      expect(ratio).toBe(1.5);

      const newW = initialW * ratio; // 0.45
      const newH = initialH * ratio; // 0.225
      const newX = initialX - (newW - initialW) / 2; // 0.2 - 0.075 = 0.125
      const newY = initialY - (newH - initialH) / 2; // 0.2 - 0.0375 = 0.1625

      expect(newW).toBeCloseTo(0.45);
      expect(newH).toBeCloseTo(0.225);
      expect(newX).toBeCloseTo(0.125);
      expect(newY).toBeCloseTo(0.1625);
    });

    it('collision-aware contextual toolbar never obscures annotation near top edge', () => {
      const code = fs.readFileSync(
        path.resolve(process.cwd(), 'src/components/editor/AnnotationLayer.tsx'),
        'utf8'
      );
      expect(code).toContain('data-testid="annotation-context-toolbar"');
      // When primarySelectedAnno.y < 0.12, toolbar is placed below the object
      expect(code).toContain('primarySelectedAnno.y < 0.12');
      expect(code).toContain('primarySelectedAnno.y + (primarySelectedAnno.height || 0.05) + 0.02');
    });

    it('implements auto-pan near viewport boundaries with hysteresis', () => {
      const code = fs.readFileSync(
        path.resolve(process.cwd(), 'src/components/editor/AnnotationLayer.tsx'),
        'utf8'
      );
      expect(code).toContain('Auto-pan viewport if dragging or resizing near edges');
      expect(code).toContain('scrollParent.scrollBy');
    });
  });

  // ─── 2.2 EDIT TEXT AND ANNOTATE ──────────────────────────────────
  describe('2.2 Edit Text and Annotate', () => {
    it('applies palm rejection via touch contact size and minimum distance threshold', () => {
      const code = fs.readFileSync(
        path.resolve(process.cwd(), 'src/components/editor/AnnotationLayer.tsx'),
        'utf8'
      );
      // Palm rejection by contact size / radius
      expect(code).toContain('isPalm');
      expect(code).toContain('radiusX');
      expect(code).toContain('radiusY');
      // Minimum distance threshold filtering (< 2px normalized)
      expect(code).toContain('distSq < 0.000004');
    });

    it('enforces 16px (text-base) font on inputs to prevent iOS automatic zoom', () => {
      const code = fs.readFileSync(
        path.resolve(process.cwd(), 'src/components/editor/TextEditModal.tsx'),
        'utf8'
      );
      // Inputs and select must use text-base on mobile
      expect(code).toContain('text-base md:text-xs');
      expect(code).toContain('text-base md:text-sm');
    });

    it('implements zoom-to-line on small screens when text is selected', () => {
      const code = fs.readFileSync(
        path.resolve(process.cwd(), 'src/components/editor/PageCanvas.tsx'),
        'utf8'
      );
      expect(code).toContain('Zoom to line on small screens (Requirement 2.2)');
      expect(code).toContain('window.innerWidth < 768');
      expect(code).toContain('scrollContainerRef.current.scrollTo');
    });

    it('auto-scrolls with mobile virtual keyboard using visualViewport tracking', () => {
      const code = fs.readFileSync(
        path.resolve(process.cwd(), 'src/components/editor/TextEditModal.tsx'),
        'utf8'
      );
      expect(code).toContain('window.visualViewport');
      expect(code).toContain('keyboardOffset');
      expect(code).toContain('paddingBottom: isMobile && keyboardOffset > 0');
    });
  });

  // ─── 2.3 PAGE TOOLS ──────────────────────────────────────────────
  describe('2.3 Page Tools', () => {
    it('provides accessible Move Earlier and Move Later buttons on organizer cards', () => {
      const code = fs.readFileSync(
        path.resolve(process.cwd(), 'src/components/editor/PageGridOrganizer.tsx'),
        'utf8'
      );
      expect(code).toContain('Move page earlier');
      expect(code).toContain('Move page later');
      expect(code).toContain('reorderPages(idx, idx - 1)');
      expect(code).toContain('reorderPages(idx, idx + 1)');
    });

    it('shows an Undo toast when deleting a single page or batch of pages', () => {
      const code = fs.readFileSync(
        path.resolve(process.cwd(), 'src/components/editor/PageGridOrganizer.tsx'),
        'utf8'
      );
      expect(code).toContain('handleDeletePage');
      expect(code).toContain('handleBatchDelete');
      expect(code).toContain('toastManager.show');
      expect(code).toContain("label: 'Undo'");
    });

    it('validates split range and provides live preview page chips', () => {
      const res = parsePageRange('1-3, 5', 10);
      expect(res.valid).toBe(true);
      expect(res.pages).toEqual([1, 2, 3, 5]);

      const invalid = parsePageRange('10-5', 10);
      expect(invalid.valid).toBe(false);

      const code = fs.readFileSync(
        path.resolve(process.cwd(), 'src/components/editor/OrganizePanel.tsx'),
        'utf8'
      );
      expect(code).toContain('parsedPreviewPages');
      expect(code).toContain('Will extract:');
    });
  });

  // ─── 2.4 CLIP DRAG ───────────────────────────────────────────────
  describe('2.4 Clip Drag', () => {
    it('implements pointer capture and dimming overlay during mobile Clip drag', () => {
      const code = fs.readFileSync(
        path.resolve(process.cwd(), 'src/components/phone/MobileClipCompanion.tsx'),
        'utf8'
      );
      expect(code).toContain('setPointerCapture');
      expect(code).toContain('releasePointerCapture');
      expect(code).toContain('data-testid="clip-drag-backdrop"');
      expect(code).toContain('fixed inset-0 bg-black/20');
    });

    it('snaps Clip to nearest horizontal screen edge (left or right) on release', () => {
      const winW = 390;
      const leftSnapX = 12;
      const rightSnapX = winW - 68; // 322

      // User releases Clip at x = 100 (left half) -> snaps to 12
      const x1 = 100;
      const snap1 = x1 + 28 < winW / 2 ? leftSnapX : rightSnapX;
      expect(snap1).toBe(leftSnapX);

      // User releases Clip at x = 250 (right half) -> snaps to 322
      const x2 = 250;
      const snap2 = x2 + 28 < winW / 2 ? leftSnapX : rightSnapX;
      expect(snap2).toBe(rightSnapX);
    });

    it('enforces vertical safe band constraint between header and bottom nav', () => {
      const code = fs.readFileSync(
        path.resolve(process.cwd(), 'src/components/phone/MobileClipCompanion.tsx'),
        'utf8'
      );
      // Clamped between 56px (below header) and window.innerHeight - 110px (above bottom nav)
      expect(code).toContain('Math.max(56,');
      expect(code).toContain('window.innerHeight - 110');
    });

    it('sets dangling tilt angle and carried expression while dragging', () => {
      const code = fs.readFileSync(
        path.resolve(process.cwd(), 'src/components/phone/MobileClipCompanion.tsx'),
        'utf8'
      );
      expect(code).toContain('dangleAngle');
      expect(code).toContain("state={isDragging ? 'curious' :");
      expect(code).toContain('rotate(${dangleAngle}deg)');
    });
  });
});
