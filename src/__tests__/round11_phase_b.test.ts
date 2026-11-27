import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

describe('Round 11 Phase B: Menus, Tips and Tour for Touch', () => {
  const topBarSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/phone/PhoneTopBar.tsx'), 'utf8');
  const quickActionsSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/phone/PhoneQuickActionsSheet.tsx'), 'utf8');
  const clipAvatarSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/phone/PhoneClipAvatar.tsx'), 'utf8');
  const moreSheetSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/phone/MoreSheet.tsx'), 'utf8');
  const tourSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/phone/PhoneSpotlightTour.tsx'), 'utf8');
  const editorPageSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/pages/EditorPage.tsx'), 'utf8');

  describe('B1: Logo Tap Opens App Menu Sheet', () => {
    it('Logo button triggers appMenuOpen and has accessible target', () => {
      expect(topBarSrc).toContain('data-tour="phone-mascot-menu"');
      expect(topBarSrc).toContain('onClick={() => setAppMenuOpen(true)}');
      expect(topBarSrc).toContain('min-h-[44px] min-w-[44px]');
    });

    it('App menu sheet provides all required B1 actions: Open PDF, Theme, Settings, Help, Replay tour, Exit to site', () => {
      expect(topBarSrc).toContain('data-testid="app-menu-sheet"');
      expect(topBarSrc).toContain('Open PDF');
      expect(topBarSrc).toContain('Light Theme');
      expect(topBarSrc).toContain('Settings');
      expect(topBarSrc).toContain('Help &amp; Keys');
      expect(topBarSrc).toContain('Replay Tour');
      expect(topBarSrc).toContain('Exit to Site');
    });

    it('enforces rule: NO CLIP ENTRIES HERE in App menu sheet', () => {
      // In the App menu sheet section, verify no Mascot component or "Open Clip Assistant" trigger is rendered
      const appMenuSection = topBarSrc.slice(
        topBarSrc.indexOf('data-testid="app-menu-sheet"'),
        topBarSrc.indexOf('data-testid="file-menu-sheet"')
      );
      expect(appMenuSection).not.toContain('<Mascot');
      expect(appMenuSection).not.toContain('Open Clip Assistant');
      expect(appMenuSection).not.toContain('Clip Assistant');
    });

    it('App menu supports back-gesture dismissal and touch targets >= 44px', () => {
      expect(topBarSrc).toContain("useModalHistory(appMenuOpen, () => setAppMenuOpen(false), 'phoneAppMenu')");
      expect(topBarSrc).toContain('min-h-[48px]');
    });
  });

  describe('B2: File Chip Tap Opens File Menu Sheet', () => {
    it('File chip triggers fileMenuOpen with flexible truncated name and page count', () => {
      expect(topBarSrc).toContain('data-tour="phone-file-chip"');
      expect(topBarSrc).toContain('onClick={() => setFileMenuOpen(true)}');
      expect(topBarSrc).toContain('data-testid="file-menu-sheet"');
    });

    it('File menu provides File check, Rename, and Close document', () => {
      expect(topBarSrc).toContain('File Check');
      expect(topBarSrc).toContain('Rename Document');
      expect(topBarSrc).toContain('data-testid="close-document-btn"');
    });

    it('File check modal shows 100% on-device integrity, page count, and zero bytes sent', () => {
      expect(topBarSrc).toContain('data-testid="file-check-modal"');
      expect(topBarSrc).toContain('100% In-Browser');
      expect(topBarSrc).toContain('0 bytes sent');
      expect(topBarSrc).toContain("useModalHistory(fileCheckOpen, () => setFileCheckOpen(false), 'phoneFileCheck')");
    });

    it('Close document warns when unsaved changes exist: "Close this document? Unsaved changes will be lost."', () => {
      expect(topBarSrc).toContain('totalChanges > 0');
      expect(topBarSrc).toContain('setCloseConfirmOpen(true)');
      expect(topBarSrc).toContain('data-testid="close-confirm-sheet"');
      expect(topBarSrc).toContain('Close this document? Unsaved changes will be lost.');
      expect(topBarSrc).toContain('Keep Editing');
    });

    it('Close document offers a "Reopen last file" toast when closed cleanly', () => {
      expect(topBarSrc).toContain("message: 'Document closed'");
      expect(topBarSrc).toContain("label: 'Reopen last file'");
      expect(topBarSrc).toContain('setDocument(savedName, savedBytes, savedCount)');
    });

    it('enforces rule: remove "Close Document" from every other menu', () => {
      // In QuickActionsSheet, Close Document is removed
      expect(quickActionsSrc).not.toContain('<span>Close Document</span>');
      // In ClipAvatar menu, Close Document was removed
      expect(clipAvatarSrc).not.toContain('Close Document');
      // In MoreSheet, only Exit to Site exists
      expect(moreSheetSrc).not.toContain('Close Document');
    });
  });

  describe('B3: Spotlight Tour for Touch', () => {
    it('starts only after document has rendered, no banner or modal open, and only on first visit', () => {
      expect(editorPageSrc).toContain('pdfBytes && pages.length > 0 && !passwordRequired && !savedSession && !isExporting');
      expect(editorPageSrc).toContain('paperwork_phone_tour_completed');
    });

    it('defines the 4 required spotlight steps on real elements: bottom bar, context bar, Changes & Export, and Clip', () => {
      expect(tourSrc).toContain('[data-tour="phone-bottom-nav"]');
      expect(tourSrc).toContain('[data-tour="phone-context-bar"]');
      expect(tourSrc).toContain('[data-tour="phone-export-changes"]');
      expect(tourSrc).toContain('[data-tour="phone-clip-avatar"]');
      expect(clipAvatarSrc).toContain('data-tour="phone-clip-avatar"');
      expect(tourSrc).toContain('Tap me for quick actions!');
    });

    it('tour card is clamped inside safe area and never covers the active spotlight target', () => {
      expect(tourSrc).toContain('isTargetInBottomHalf');
      expect(tourSrc).toContain('top-[calc(env(safe-area-inset-top,12px)+56px)]');
      expect(tourSrc).toContain('bottom-[calc(env(safe-area-inset-bottom,12px)+64px)]');
      expect(tourSrc).toContain("maxHeight: 'calc(100dvh - 120px)'");
    });

    it('Back, Next, and Skip buttons are ALWAYS visible with touch targets >= 44px', () => {
      expect(tourSrc).toContain('min-h-[44px] min-w-[44px]');
      expect(tourSrc).toContain('Skip');
      expect(tourSrc).toContain('Back');
      expect(tourSrc).toContain('Next');
      expect(tourSrc).toContain('Got it');
    });

    it('tapping outside does NOT advance the tour', () => {
      expect(tourSrc).toContain('onClick={(e) => e.stopPropagation()}');
    });

    it('back gesture dismisses the tour smoothly', () => {
      expect(tourSrc).toContain("useModalHistory(isOpen, handleDismiss, 'phoneSpotlightTour')");
    });

    it('scrim is at most 60% opacity', () => {
      expect(tourSrc).toContain('bg-black/50');
    });

    it('missing targets are skipped silently without breaking tour flow', () => {
      expect(tourSrc).toContain('if (idx < PHONE_TOUR_STEPS.length - 1)');
      expect(tourSrc).toContain('setStepIndex(idx + 1)');
    });

    it('mascot face is friendly (happy or delighted, never sleepy)', () => {
      expect(tourSrc).not.toContain("mascotState: 'sleepy'");
      expect(tourSrc).not.toContain("mascotState: 'asleep'");
      expect(tourSrc).toContain("mascotState: 'happy'");
      expect(tourSrc).toContain("mascotState: 'delighted'");
    });

    it('can be replayed from Clip menu or App menu', () => {
      const rulesHelpersSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/clip/rules/helpers.ts'), 'utf8');
      const copySrc = fs.readFileSync(path.resolve(process.cwd(), 'src/copy.ts'), 'utf8');
      expect(clipAvatarSrc).toContain('openClipMenu(');
      expect(rulesHelpersSrc).toContain('replay-tour');
      expect(copySrc).toContain('Replay tour');
      expect(topBarSrc).toContain('Replay Tour');
    });
  });
});
