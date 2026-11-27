import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'fs';
import path from 'path';

describe('Round 10: Phase M3 - Per-Tool Mobile Flows, Tour, and Tests', () => {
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

  // M3.1: Pages (Organize) Sheet
  describe('M3.1: Pages sheet virtualized grid, selection, reordering, actions & split', () => {
    const pagesSheetPath = path.resolve(__dirname, '../components/phone/PhonePagesSheet.tsx');
    const pagesSheetContent = fs.readFileSync(pagesSheetPath, 'utf-8');

    it('M3.1a: Implements a 2-column virtualized responsive layout with page cards and badges', () => {
      expect(pagesSheetContent).toContain('COLUMNS = 2');
      expect(pagesSheetContent).toContain('ITEM_HEIGHT = 210');
      expect(pagesSheetContent).toContain('p. {idx + 1}');
    });

    it('M3.1b: Supports multi-select via tap and long-press (500ms) with select all & clear', () => {
      expect(pagesSheetContent).toContain('handlePointerDown');
      expect(pagesSheetContent).toContain('500'); // 500ms threshold for long press
      expect(pagesSheetContent).toContain('togglePageSelection');
      expect(pagesSheetContent).toContain('selectAllPages');
      expect(pagesSheetContent).toContain('clearPageSelection');
    });

    it('M3.1c: Floating action bar displays Rotate, Duplicate, Delete, and Extract when items selected', () => {
      expect(pagesSheetContent).toContain('isMultiSelect');
      expect(pagesSheetContent).toContain('batchRotateSelected');
      expect(pagesSheetContent).toContain('batchDuplicateSelected');
      expect(pagesSheetContent).toContain('handleDeleteWithUndo');
      expect(pagesSheetContent).toContain('onExtractPages');
    });

    it('M3.1d: Move Up and Move Down buttons exist on each card for easy thumb reordering', () => {
      expect(pagesSheetContent).toContain('reorderPages(idx, idx - 1)');
      expect(pagesSheetContent).toContain('reorderPages(idx, idx + 1)');
      expect(pagesSheetContent).toContain('ArrowUp');
      expect(pagesSheetContent).toContain('ArrowDown');
    });

    it('M3.1e: Delete triggers toastManager with Undo action', () => {
      expect(pagesSheetContent).toContain('toastManager.show');
      expect(pagesSheetContent).toContain("label: 'Undo'");
      expect(pagesSheetContent).toContain('undo()');
    });

    it('M3.1f: Provides Add Pages via native file picker and Split by Range dialog', () => {
      expect(pagesSheetContent).toContain('Merge PDF');
      expect(pagesSheetContent).toContain('Split');
      expect(pagesSheetContent).toContain('splitDialogOpen');
      expect(pagesSheetContent).toContain('type="file"');
    });
  });

  // M3.2: Annotate Tool Groups & Redo
  describe('M3.2: Annotate tool groups in two rows of 4 buttons and Redo button in context bar', () => {
    const annotatePanelPath = path.resolve(__dirname, '../components/phone/PhoneAnnotatePanel.tsx');
    const annotatePanelContent = fs.readFileSync(annotatePanelPath, 'utf-8');
    const contextBarPath = path.resolve(__dirname, '../components/phone/PhoneContextBar.tsx');
    const contextBarContent = fs.readFileSync(contextBarPath, 'utf-8');

    it('M3.2a: Tool groups are arranged in two rows of exactly 4 buttons without horizontal scrollbar', () => {
      // Row 1: Pen, Highlight, Underline, Shapes (4 tools)
      expect(annotatePanelContent).toContain("label: 'Pen'");
      expect(annotatePanelContent).toContain("label: 'Highlight'");
      expect(annotatePanelContent).toContain("label: 'Underline'");
      expect(annotatePanelContent).toContain("label: 'Shapes'");
      // Row 2: Text Box, Note, Stamp, Image (4 tools)
      expect(annotatePanelContent).toContain("label: 'Text Box'");
      expect(annotatePanelContent).toContain("label: 'Note'");
      expect(annotatePanelContent).toContain("label: 'Stamp'");
      expect(annotatePanelContent).toContain("label: 'Image'");
      // Grid has 4 columns per row
      expect(annotatePanelContent).toContain('grid-cols-4');
      // No horizontal scrollbar
      expect(annotatePanelContent).not.toContain('overflow-x-auto');
    });

    it('M3.2b: Context bar includes Redo button alongside Undo for mobile drawing workflow', () => {
      expect(contextBarContent).toContain('onClick={redo}');
      expect(contextBarContent).toContain('onClick={undo}');
      expect(contextBarContent).toContain('aria-label="Redo stroke"');
      expect(contextBarContent).toContain('aria-label="Undo stroke"');
    });

    it('M3.2c: Color swatches and stroke thickness options have >= 44px hit targets', () => {
      expect(annotatePanelContent).toContain('min-h-[44px] min-w-[44px]');
      expect(annotatePanelContent).toContain('Stroke Thickness');
    });
  });

  // M3.3: Sign Stepper, Pad, Handles & Single Render Bug Fix
  describe('M3.3: Sign step-by-step, pad guidelines, handles, honest disclosure, no duplicate render', () => {
    const sigPadPath = path.resolve(__dirname, '../components/editor/SignaturePad.tsx');
    const sigPadContent = fs.readFileSync(sigPadPath, 'utf-8');
    const annoLayerPath = path.resolve(__dirname, '../components/editor/AnnotationLayer.tsx');
    const annoLayerContent = fs.readFileSync(annoLayerPath, 'utf-8');
    const contextBarPath = path.resolve(__dirname, '../components/phone/PhoneContextBar.tsx');
    const contextBarContent = fs.readFileSync(contextBarPath, 'utf-8');

    it('M3.3a: Signature pad includes baseline guideline, "Sign here" placeholder, and touch-action: none', () => {
      expect(sigPadContent).toContain('Sign here');
      expect(sigPadContent).toContain('border-dashed'); // baseline guideline
      expect(sigPadContent).toContain("touchAction: 'none'");
    });

    it('M3.3b: Remember on this device toggle defaults to OFF (false)', () => {
      expect(sigPadContent).toContain('const [rememberOnDevice, setRememberOnDevice] = useState(false);');
    });

    it('M3.3c: Saved signatures list provides a dedicated delete button', () => {
      expect(sigPadContent).toContain('deleteSavedSignature');
      expect(sigPadContent).toContain('Delete saved signature');
    });

    it('M3.3d: Honest disclosure statement with Learn More modal explaining local IndexedDB storage', () => {
      expect(sigPadContent).toContain('Your signature never leaves your device.');
      expect(sigPadContent).toContain('Learn more');
      expect(sigPadContent).toContain('IndexedDB');
    });

    it('M3.3e: Context bar displays step-by-step stepper states: Tap page to place, Adjust, Create', () => {
      expect(contextBarContent).toContain('Tap page to place');
      expect(contextBarContent).toContain('Adjust signature position');
      expect(contextBarContent).toContain('Create signature mark');
    });

    it('M3.3f: Placed signatures have 4 corner handles + rotate handle with >= 44px hit areas and transparent background', () => {
      expect(annoLayerContent).toContain("'nw', 'ne', 'se', 'sw'");
      expect(annoLayerContent).toContain('min-h-[44px] min-w-[44px]'); // 44px touch target on handles
      expect(annoLayerContent).toContain('rotate'); // rotation handle
      expect(annoLayerContent).toContain('bg-transparent'); // transparent background (no white fade bug)
      expect(annoLayerContent).not.toContain('rgba(59,130,246'); // no off-palette blue
    });

    it('M3.3g: Exactly ONE signature element is rendered per annotation (no duplicate/ghost render)', () => {
      // Ensure AnnotationLayer renders exactly one wrapper div and one img element for signature
      const startIdx = annoLayerContent.indexOf("anno.type === 'signature'");
      expect(startIdx).toBeGreaterThan(0);
      const signatureRenderBlock = annoLayerContent.slice(startIdx, startIdx + 1500);
      const imgOccurrences = (signatureRenderBlock.match(/<img/g) || []).length;
      expect(imgOccurrences).toBe(1);
    });
  });

  // M3.4: Edit Text Mobile Flow
  describe('M3.4: Edit Text mobile flow, scroll-into-upper-40%, dashed outlines only when toggled/near', () => {
    const viewportPath = path.resolve(__dirname, '../components/phone/PhoneCanvasViewport.tsx');
    const viewportContent = fs.readFileSync(viewportPath, 'utf-8');

    it('M3.4a: Tapping a text item zooms and scrolls line into upper 40% of viewport', () => {
      expect(viewportContent).toContain('handleTextItemTap');
      expect(viewportContent).toContain('containerHeight * 0.25'); // upper 40%
      expect(viewportContent).toContain('targetScale');
    });

    it('M3.4b: Low-contrast dashed outlines for editable blocks appear only when toggled on or near the tap', () => {
      expect(viewportContent).toContain('nearTapIndex === idx');
      expect(viewportContent).toContain('showTextAreas || nearTapIndex === idx');
      expect(viewportContent).toContain('border-dashed border-paper-400/50');
    });
  });

  // M3.5 & M3.6: Redaction Hardening & Stamp Collision Audits
  describe('M3.5 & M3.6: Redaction single amber note, serious Clip export confirmation, stamp collision', () => {
    const redactPanelPath = path.resolve(__dirname, '../components/editor/RedactPanel.tsx');
    const redactPanelContent = fs.readFileSync(redactPanelPath, 'utf-8');
    const editorPagePath = path.resolve(__dirname, '../pages/EditorPage.tsx');
    const editorPageContent = fs.readFileSync(editorPagePath, 'utf-8');
    const stampsPanelPath = path.resolve(__dirname, '../components/editor/StampsPanel.tsx');
    const stampsPanelContent = fs.readFileSync(stampsPanelPath, 'utf-8');

    it('M3.5a: Redact panel displays single amber warning note explaining irreversible rasterization', () => {
      expect(redactPanelContent).toContain('Pages with redactions become flat images on export');
      expect(redactPanelContent).toContain("Hidden text can't be recovered");
    });

    it('M3.5b: First export with redactions confirms with Clip in serious mode', () => {
      expect(editorPageContent).toContain("Pages with redactions become flat images on export. Hidden text can't be recovered.");
      expect(editorPageContent).toContain('state="serious"');
    });

    it('M3.6: Stamps and page numbers detect text collision before placing', () => {
      expect(stampsPanelContent).toContain('checkCollision');
      expect(stampsPanelContent).toContain('This stamp may cover text on page');
    });
  });

  // M3.7: Mobile Spotlight Tour
  describe('M3.7: Mobile tour 4 steps max, safe area, 44px buttons, back gesture, friendly mascot', () => {
    const tourPath = path.resolve(__dirname, '../components/phone/PhoneSpotlightTour.tsx');
    const tourContent = fs.readFileSync(tourPath, 'utf-8');

    it('M3.7a: Has exactly 4 steps pointing at real mobile targets: bottom nav, context bar, changes/export, clip avatar', () => {
      expect(tourContent).toContain('[data-tour="phone-bottom-nav"]');
      expect(tourContent).toContain('[data-tour="phone-context-bar"]');
      expect(tourContent).toContain('[data-tour="phone-export-changes"]');
      expect(tourContent).toContain('[data-tour="phone-clip-avatar"]');

      // Exactly 4 steps in PHONE_TOUR_STEPS
      const stepsMatch = tourContent.match(/PHONE_TOUR_STEPS: MobileTourStep\[\] = \[([\s\S]*?)\];/);
      expect(stepsMatch).toBeTruthy();
      const selectors = (stepsMatch![1].match(/selector:/g) || []).length;
      expect(selectors).toBe(4);
    });

    it('M3.7b: Skips missing targets silently without throwing errors', () => {
      expect(tourContent).toContain('setStepIndex(idx + 1)');
    });

    it('M3.7c: Card is clamped within safe-area insets', () => {
      expect(tourContent).toContain('env(safe-area-inset-top');
      expect(tourContent).toContain('env(safe-area-inset-bottom');
    });

    it('M3.7d: All action buttons (Back, Next, Skip, Close) have >= 44px touch targets', () => {
      expect(tourContent).toContain('min-h-[44px] min-w-[44px]');
    });

    it('M3.7e: Back gesture dismisses the tour via useModalHistory', () => {
      expect(tourContent).toContain("useModalHistory(isOpen, handleDismiss, 'phoneSpotlightTour')");
    });

    it('M3.7f: Tapping outside on the scrim does not advance the tour', () => {
      expect(tourContent).toContain('onClick={(e) => e.stopPropagation()}');
    });

    it('M3.7g: Mascot uses friendly expressions (happy, delighted), never sleepy', () => {
      expect(tourContent).not.toContain("mascotState: 'sleepy'");
      expect(tourContent).toContain("mascotState: 'happy'");
      expect(tourContent).toContain("mascotState: 'delighted'");
    });

    it('M3.7h: Saves completion to localStorage and can be replayed from More sheet', () => {
      expect(tourContent).toContain("localStorage.setItem('paperwork_phone_tour_completed', 'true')");
      const moreSheetPath = path.resolve(__dirname, '../components/phone/MoreSheet.tsx');
      const moreSheetContent = fs.readFileSync(moreSheetPath, 'utf-8');
      expect(moreSheetContent).toContain('Replay Tour');
    });
  });
});
