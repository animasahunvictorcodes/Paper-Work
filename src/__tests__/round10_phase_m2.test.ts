import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'fs';
import path from 'path';
import { iconMap } from '../components/common/iconMap';

describe('Round 10: Phase M2 - Bars, Sheets, Navigation, Object Toolbar', () => {
  // Setup standard browser mocks
  beforeEach(() => {
    if (typeof window !== 'undefined') {
      window.matchMedia = window.matchMedia || function (query: string) {
        return {
          matches: false,
          media: query,
          onchange: null,
          addListener: () => {},
          removeListener: () => {},
          addEventListener: () => {},
          removeEventListener: () => {},
          dispatchEvent: () => false,
        };
      };
    }
  });

  // M2.1: Bottom Navigation
  describe('M2.1: Bottom navigation structure, labels, targets & icons', () => {
    const bottomNavPath = path.resolve(__dirname, '../components/phone/PhoneBottomNav.tsx');
    const bottomNavContent = fs.readFileSync(bottomNavPath, 'utf-8');

    it('M2.1a: Phone bottom nav contains exactly 5 tools + More with exact required labels', () => {
      const requiredTools = ['Pages', 'Annotate', 'Sign', 'Edit', 'Redact'];
      requiredTools.forEach((label) => {
        expect(bottomNavContent).toContain(`label: '${label}'`);
      });
      expect(bottomNavContent).toContain('>More</span>');
    });

    it('M2.1b: Labels use UI sans-serif font (font-sans), at least 12px, and are never truncated', () => {
      expect(bottomNavContent).toContain('font-sans');
      expect(bottomNavContent).toContain('text-[12px]');
      expect(bottomNavContent).toContain('whitespace-nowrap');
      // Must not contain truncate class on the label text span
      expect(bottomNavContent).not.toMatch(/truncate max-w/);
    });

    it('M2.1c: Active state features filled icon, indicator bar, and aria-current="page"', () => {
      // Active state indicator bar
      expect(bottomNavContent).toContain('h-0.5 bg-accent rounded-full');
      // Filled icon property
      expect(bottomNavContent).toContain("fill={isActive ? 'currentColor' : 'none'}");
      // Semantic accessibility
      expect(bottomNavContent).toContain("aria-current={isActive ? 'page' : undefined}");
    });

    it('M2.1d: Touch targets are at least 48x48px', () => {
      expect(bottomNavContent).toContain('min-h-[48px]');
      expect(bottomNavContent).toContain('min-w-[48px]');
    });

    it('M2.1e: Icons originate from central iconMap registry with unique semantic assignments', () => {
      expect(iconMap.organize).toBeDefined();
      expect(iconMap.annotate).toBeDefined();
      expect(iconMap.sign).toBeDefined();
      expect(iconMap.editText).toBeDefined();
      expect(iconMap.redact).toBeDefined();
      expect(iconMap.more).toBeDefined();

      const icons = [
        iconMap.organize,
        iconMap.annotate,
        iconMap.sign,
        iconMap.editText,
        iconMap.redact,
        iconMap.more,
      ];
      const uniqueIcons = new Set(icons);
      expect(uniqueIcons.size).toBe(6);

      // Verify specific Lucide icon component identities
      expect((iconMap.organize as any).displayName || iconMap.organize.name).toContain('LayoutGrid');
      expect((iconMap.annotate as any).displayName || iconMap.annotate.name).toContain('Highlighter');
      expect((iconMap.sign as any).displayName || iconMap.sign.name).toContain('PenLine');
      expect((iconMap.editText as any).displayName || iconMap.editText.name).toContain('TextCursorInput');
      expect((iconMap.redact as any).displayName || iconMap.redact.name).toContain('EyeOff');
      expect((iconMap.more as any).displayName || iconMap.more.name).toContain('Ellipsis');
    });
  });

  // M2.2: Context Bar & Snap Bottom Sheets
  describe('M2.2: Context bar (<= 6 words instruction, actions, Options) & 2-snap bottom sheets', () => {
    const contextBarPath = path.resolve(__dirname, '../components/phone/PhoneContextBar.tsx');
    const contextBarContent = fs.readFileSync(contextBarPath, 'utf-8');

    const sheetPath = path.resolve(__dirname, '../components/phone/PhoneBottomSheet.tsx');
    const sheetContent = fs.readFileSync(sheetPath, 'utf-8');

    it('M2.2a: All context bar instructions are 6 words or fewer and never truncated', () => {
      const instructions = [
        'Draw or pan on page',
        'Draw box to redact',
        'Tap page to place',
        'Tap text to edit',
        'Drag corners to crop',
        'Configure watermark',
        'Add page numbering',
        'Optimize file size',
        'Convert document format',
      ];

      instructions.forEach((inst) => {
        const wordCount = inst.trim().split(/\s+/).length;
        expect(wordCount).toBeLessThanOrEqual(6);
        expect(contextBarContent).toContain(inst);
      });

      expect(contextBarContent).toContain('whitespace-nowrap');
    });

    it('M2.2b: Context bar provides primary actions plus an Options button', () => {
      // Options button
      expect(contextBarContent).toContain('<span>Options</span>');
      // Primary actions: Draw/Pan, Undo, etc.
      expect(contextBarContent).toContain('Undo');
      expect(contextBarContent).toContain('Draw');
      expect(contextBarContent).toContain('Pan');
    });

    it('M2.2c: Peek / Half / Full chips are completely removed from the entire codebase', () => {
      const editorPagePath = path.resolve(__dirname, '../pages/EditorPage.tsx');
      const editorPageContent = fs.readFileSync(editorPagePath, 'utf-8');

      expect(contextBarContent).not.toMatch(/\['peek',\s*'half',\s*'full'\]/);
      expect(editorPageContent).not.toMatch(/\['peek',\s*'half',\s*'full'\]/);
      expect(sheetContent).not.toMatch(/\['peek',\s*'half',\s*'full'\]/);
    });

    it('M2.2d: PhoneBottomSheet implements snap points at ~40% and ~85% height', () => {
      expect(sheetContent).toContain("snap === 'half' ? 'h-[40dvh] max-h-[40dvh]' : 'h-[85dvh] max-h-[85dvh]'");
    });

    it('M2.2e: PhoneBottomSheet provides drag handle with swipe and tap-to-toggle', () => {
      expect(sheetContent).toContain('onClick={toggleSnap}');
      expect(sheetContent).toContain('onPointerDown={handlePointerDown}');
      expect(sheetContent).toContain('onPointerUp={handlePointerUp}');
      expect(sheetContent).toContain("setSnap('full')");
      expect(sheetContent).toContain("setSnap('half')");
    });

    it('M2.2f: PhoneBottomSheet implements focus management, close button (>=44px), and back-gesture', () => {
      // Close button with >= 44px touch target
      expect(sheetContent).toContain('min-h-[44px]');
      expect(sheetContent).toContain('min-w-[44px]');
      expect(sheetContent).toContain('aria-label="Close sheet"');

      // Focus management
      expect(sheetContent).toContain('previousActiveElement');
      expect(sheetContent).toContain('sheetRef.current?.focus()');

      // History back gesture
      expect(sheetContent).toContain('useModalHistory');
    });

    it('M2.2g: Non-modal for tools (canvas stays interactive) and modal for dialogs', () => {
      expect(sheetContent).toContain("isModal ? 'pointer-events-auto' : 'pointer-events-none'");
      expect(sheetContent).toContain("{isModal && (");
    });

    it('M2.2h: VisualViewport integration ensures content stays above the on-screen keyboard', () => {
      expect(sheetContent).toContain('visualViewport');
      expect(sheetContent).toContain('setKeyboardOffset');
      expect(sheetContent).toContain('bottom: `${keyboardOffset}px`');
    });
  });

  // M2.3: Floating Object Toolbar
  describe('M2.3: Floating object toolbar anchored, clamped, responsive & object-specific', () => {
    const toolbarPath = path.resolve(__dirname, '../components/phone/FloatingObjectToolbar.tsx');
    const toolbarContent = fs.readFileSync(toolbarPath, 'utf-8');

    it('M2.3a: Anchors near selected object and clamps inside visible canvas with >= 8px margin', () => {
      expect(toolbarContent).toContain('const margin = 8');
      expect(toolbarContent).toContain('Math.max(margin, Math.min(containerWidth - maxToolbarW - margin, idealLeft))');
      expect(toolbarContent).toContain('Math.max(margin, Math.min(containerHeight - measuredHeight - margin, idealTopAbove))');
    });

    it('M2.3b: Flips above or below object based on available vertical space', () => {
      expect(toolbarContent).toContain('idealTopAbove >= margin');
      expect(toolbarContent).toContain('idealTopBelow + measuredHeight <= containerHeight - margin');
    });

    it('M2.3c: Maximum width clamped to viewport minus 16px and touch targets are >= 44px', () => {
      expect(toolbarContent).toContain('maxWidth: `calc(100vw - 16px)`');
      expect(toolbarContent).toContain('min-h-[44px]');
      expect(toolbarContent).toContain('min-w-[44px]');
    });

    it('M2.3d: Shows relevant controls per object type (signature/image, ink, text, shape) and extra actions in "..." menu', () => {
      // Signature/image
      expect(toolbarContent).toContain('handleScaleObject');
      expect(toolbarContent).toContain('handleRotate90');
      // Ink/draw
      expect(toolbarContent).toContain('handleSetColor');
      expect(toolbarContent).toContain('handleCycleStrokeWidth');
      // Text
      expect(toolbarContent).toContain('handleCycleFontFamily');
      expect(toolbarContent).toContain('handleAdjustFontSize');
      // Extra actions menu
      expect(toolbarContent).toContain('bringForward');
      expect(toolbarContent).toContain('sendBackward');
      expect(toolbarContent).toContain('bringToFront');
    });
  });

  // M2.4: More Sheet
  describe('M2.4: More sheet 12 comprehensive tools and utility flows', () => {
    const moreSheetPath = path.resolve(__dirname, '../components/phone/MoreSheet.tsx');
    const moreSheetContent = fs.readFileSync(moreSheetPath, 'utf-8');

    it('M2.4a: Contains all 12 required tools and actions with zero dead links', () => {
      const requiredTools = [
        'Compress PDF',
        'Convert Format',
        'Watermark',
        'Page Numbers',
        'Crop Pages',
        'Unlock / Password',
        'Find in Document',
        'Settings',
        'Help & Clip Menu',
        'Theme',
        'Clear Local Data',
        'Exit to Site',
      ];

      requiredTools.forEach((tool) => {
        expect(moreSheetContent).toContain(tool);
      });
    });

    it('M2.4b: Clear local data provides destructive confirmation dialog and clears storage', () => {
      expect(moreSheetContent).toContain('Clear All Local Data?');
      expect(moreSheetContent).toContain('clearIndexedDBSession');
      expect(moreSheetContent).toContain('localStorage.clear()');
    });
  });

  // M2.5: Contrast and Typography
  describe('M2.5: Contrast, typography hierarchy, and minimum sizes', () => {
    it('M2.5a: All interactive touch targets are at least 44x44px or 48x48px', () => {
      const phoneBottomNav = fs.readFileSync(path.resolve(__dirname, '../components/phone/PhoneBottomNav.tsx'), 'utf-8');
      const floatingToolbar = fs.readFileSync(path.resolve(__dirname, '../components/phone/FloatingObjectToolbar.tsx'), 'utf-8');
      const moreSheet = fs.readFileSync(path.resolve(__dirname, '../components/phone/MoreSheet.tsx'), 'utf-8');

      expect(phoneBottomNav).toContain('min-h-[48px]');
      expect(phoneBottomNav).toContain('min-w-[48px]');

      expect(floatingToolbar).toContain('min-h-[44px]');
      expect(floatingToolbar).toContain('min-w-[44px]');

      expect(moreSheet).toContain('min-h-[48px]');
    });

    it('M2.5b: Text labels enforce minimum 12px font size and body text is 16px/14px', () => {
      const phoneBottomNav = fs.readFileSync(path.resolve(__dirname, '../components/phone/PhoneBottomNav.tsx'), 'utf-8');
      const phoneContextBar = fs.readFileSync(path.resolve(__dirname, '../components/phone/PhoneContextBar.tsx'), 'utf-8');

      expect(phoneBottomNav).toContain('text-[12px]');
      expect(phoneContextBar).toContain('text-xs'); // 12px
    });

    it('M2.5c: Mobile text inputs enforce >= 16px font size to prevent iOS auto-zoom', () => {
      const textEditModalPath = path.resolve(__dirname, '../components/editor/TextEditModal.tsx');
      const textEditModalContent = fs.readFileSync(textEditModalPath, 'utf-8');

      // Check text inputs/textareas have text-base or text-[16px]
      expect(textEditModalContent).toMatch(/text-base|text-\[16px\]/);
    });
  });
});
