import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

describe('Round 10 Mobile Rescue: Canvas Flicker Fix & Mascot Responsiveness', () => {
  describe('Canvas Flicker Fix (PhoneCanvasViewport)', () => {
    const viewportPath = path.resolve(process.cwd(), 'src/components/phone/PhoneCanvasViewport.tsx');
    const viewportSrc = fs.readFileSync(viewportPath, 'utf8');

    it('guards setCanvasDims with dimension equality to prevent state reference cycling', () => {
      expect(viewportSrc).toContain('prev.width === renderRes.viewportWidth && prev.height === renderRes.viewportHeight');
      expect(viewportSrc).toContain('return prev');
    });

    it('stores resetToFit in a ref so loadAndRenderPage does not depend on resetToFit callback identity', () => {
      expect(viewportSrc).toContain('resetToFitRef.current = resetToFit');
      expect(viewportSrc).toContain('const resetToFitRef = useRef(resetToFit);');
      // Verify loadAndRenderPage dependency array does not include resetToFit
      expect(viewportSrc).not.toMatch(/const loadAndRenderPage = useCallback\([\s\S]*?\], \[[^\]]*resetToFit[^\]]*\]\);/);
    });

    it('does not apply continuous transition-transform to pageWrapperRef (prevents fighting with pointer events)', () => {
      expect(viewportSrc).not.toContain('transition-transform duration-75');
      expect(viewportSrc).toContain('will-change-transform origin-top-left');
    });

    it('uses non-intrusive accent progress indicator on subsequent renders instead of fullscreen strobe backdrop', () => {
      expect(viewportSrc).toContain('isRendering && canvasDims.width > 0');
      expect(viewportSrc).toContain('h-0.5 bg-accent/80');
    });
  });

  describe('Mascot Global Mounting & Menus (App.tsx & Layout.tsx)', () => {
    const appPath = path.resolve(process.cwd(), 'src/App.tsx');
    const layoutPath = path.resolve(process.cwd(), 'src/components/layout/Layout.tsx');
    const appSrc = fs.readFileSync(appPath, 'utf8');
    const layoutSrc = fs.readFileSync(layoutPath, 'utf8');

    it('mounts ClipMenu inside Layout wrapped by MascotProvider so Clip menu is accessible without duplication', () => {
      expect(layoutSrc).toContain('<ClipMenu />');
      expect(layoutSrc).toContain('<QuickActionsPalette />');
      expect(appSrc).toContain('<MascotProvider>');
      expect(appSrc).toContain('<ErrorBoundary>');
    });
  });

  describe('Mascot Mobile Responsiveness (Mascot.tsx & ClipFoldNote.tsx)', () => {
    const mascotPath = path.resolve(process.cwd(), 'src/components/brand/Mascot.tsx');
    const mascotSrc = fs.readFileSync(mascotPath, 'utf8');
    const foldNotePath = path.resolve(process.cwd(), 'src/components/mascot/ClipFoldNote.tsx');
    const foldNoteSrc = fs.readFileSync(foldNotePath, 'utf8');

    it('Mascot includes viewport-aware speech positioning (both horizontal and vertical)', () => {
      expect(mascotSrc).toContain('speechVertical');
      expect(mascotSrc).toContain("rect.top < 70");
      expect(mascotSrc).toContain("setSpeechVertical('bottom')");
    });

    it('Mascot button includes touch-manipulation and active:scale-95 feedback', () => {
      expect(mascotSrc).toContain('touch-manipulation');
      expect(mascotSrc).toContain('active:scale-95');
    });

    it('ClipFoldNote is clamped to mobile viewport and has backdrop overlay', () => {
      expect(foldNoteSrc).toContain('fixed inset-x-4 top-20');
      expect(foldNoteSrc).toContain('bg-black/40 backdrop-blur-xs');
      expect(foldNoteSrc).toContain("useModalHistory(true, onClose, 'clipFoldNote')");
    });
  });

  describe('Phone Shell & TopBar Mascot Integration (PhoneShell.tsx & PhoneTopBar.tsx & MoreSheet.tsx)', () => {
    const topBarPath = path.resolve(process.cwd(), 'src/components/phone/PhoneTopBar.tsx');
    const topBarSrc = fs.readFileSync(topBarPath, 'utf8');
    const shellPath = path.resolve(process.cwd(), 'src/components/phone/PhoneShell.tsx');
    const shellSrc = fs.readFileSync(shellPath, 'utf8');
    const moreSheetPath = path.resolve(process.cwd(), 'src/components/phone/MoreSheet.tsx');
    const moreSheetSrc = fs.readFileSync(moreSheetPath, 'utf8');

    it('PhoneTopBar menu sheet implements App Menu Sheet without Clip entries (Round 11 B1)', () => {
      expect(topBarSrc).toContain('data-testid="app-menu-sheet"');
      expect(topBarSrc).toContain('Paper Work');
      expect(topBarSrc).toContain('100% On-Device');
      expect(topBarSrc).toContain("useModalHistory(appMenuOpen, () => setAppMenuOpen(false), 'phoneAppMenu')");
    });

    it('PhoneShell provides floating interactive Clip Mascot helper button with tool prop', () => {
      // Round 11 A1/A3: PhoneClipAvatar and PhoneQuickActionsSheet replaces MobileClipCompanion
      expect(shellSrc).toContain('<PhoneClipAvatar');
      expect(shellSrc).toContain('<PhoneQuickActionsSheet');

      // Verify PhoneClipAvatar component implements Round 15 context bubble on tap and Clip menu on hold
      const avatarPath = path.resolve(process.cwd(), 'src/components/phone/PhoneClipAvatar.tsx');
      const avatarSrc = fs.readFileSync(avatarPath, 'utf8');
      expect(avatarSrc).toContain('openContextBubble(');
      expect(avatarSrc).toContain('openClipMenu(');
      expect(avatarSrc).toContain('getToolProp(activeTool)');
      expect(avatarSrc).toContain('clipToolTips');
    });

    it('MoreSheet provides Help & Clip Menu button connected to openClipMenu', () => {
      expect(moreSheetSrc).toContain('Help & Clip Menu');
      expect(moreSheetSrc).toContain('openClipMenu()');
    });
  });

  describe('Mobile & Studio Page Navigation (PhonePageNavigator, Gestures, Tablet Toolbar)', () => {
    const navPath = path.resolve(process.cwd(), 'src/components/phone/PhonePageNavigator.tsx');
    const navSrc = fs.readFileSync(navPath, 'utf8');
    const viewportPath = path.resolve(process.cwd(), 'src/components/phone/PhoneCanvasViewport.tsx');
    const viewportSrc = fs.readFileSync(viewportPath, 'utf8');
    const desktopToolbarPath = path.resolve(process.cwd(), 'src/components/editor/EditorToolbar.tsx');
    const desktopToolbarSrc = fs.readFileSync(desktopToolbarPath, 'utf8');

    it('renders page navigation in PhoneCanvasViewport with accessible touch targets', () => {
      // Round 11 A2: Page indicator pill at bottom-left with accessible next/prev and jump
      expect(viewportSrc).toContain('data-testid="page-indicator-pill"');
      expect(navSrc).toContain('aria-label="Previous page"');
      expect(navSrc).toContain('aria-label="Next page"');
      expect(navSrc).toContain('min-w-[40px] min-h-[40px]');
    });

    it('PhonePageNavigator bounds navigation buttons and announces page change', () => {
      expect(navSrc).toContain('isFirstPage = currentPageIndex <= 0');
      expect(navSrc).toContain('isLastPage = currentPageIndex >= totalPages - 1');
      expect(navSrc).toContain('disabled={isFirstPage}');
      expect(navSrc).toContain('disabled={isLastPage}');
      expect(navSrc).toContain('aria-live="polite"');
      expect(navSrc).toContain('setCurrentPageIndex(currentPageIndex - 1)');
      expect(navSrc).toContain('setCurrentPageIndex(currentPageIndex + 1)');
    });

    it('PhonePageNavigator includes Quick Jump to Page sheet with slider and stepper', () => {
      expect(navSrc).toContain('Jump to Page');
      expect(navSrc).toContain('type="range"');
      expect(navSrc).toContain('type="number"');
      expect(navSrc).toContain('useModalHistory(jumpSheetOpen');
      expect(navSrc).toContain('onOpenOrganizer');
    });

    it('PhoneCanvasViewport supports horizontal swipe gestures for page flipping when fitted', () => {
      expect(viewportSrc).toContain('Math.abs(deltaX) > 60');
      expect(viewportSrc).toContain('deltaX < 0 && currentPageIndex < pages.length - 1');
      expect(viewportSrc).toContain('deltaX > 0 && currentPageIndex > 0');
      expect(viewportSrc).toContain('setCurrentPageIndex(currentPageIndex + 1)');
      expect(viewportSrc).toContain('setCurrentPageIndex(currentPageIndex - 1)');
    });

    it('PhoneCanvasViewport supports keyboard arrow and PageUp/PageDown navigation', () => {
      expect(viewportSrc).toContain('ArrowLeft');
      expect(viewportSrc).toContain('ArrowRight');
      expect(viewportSrc).toContain('PageUp');
      expect(viewportSrc).toContain('PageDown');
    });

    it('EditorToolbar collapses page navigation smoothly under ResizeObserver while preserving More menu access on tablets', () => {
      expect(desktopToolbarSrc).toContain('showPageNav = toolbarWidth >= 1110');
      expect(desktopToolbarSrc).toContain('!showPageNav && totalPages > 0');
    });
  });

  describe('Phone Context Bar Mascot Integration (PhoneContextBar.tsx)', () => {
    const contextBarPath = path.resolve(process.cwd(), 'src/components/phone/PhoneContextBar.tsx');
    const contextBarSrc = fs.readFileSync(contextBarPath, 'utf8');

    it('enforces One Clip Only rule (A1): context bar does not duplicate mascots', () => {
      expect(contextBarSrc).not.toContain('<Mascot');
      expect(contextBarSrc).not.toContain('import { Mascot }');
    });
  });

  describe('Clean Defaults & Mobile Pages Preview & Moveable Mascot', () => {
    it('Watermark defaults to empty string so user documents never stamp CONFIDENTIAL by default', () => {
      const storePath = path.resolve(process.cwd(), 'src/store/editorStore.ts');
      const storeSrc = fs.readFileSync(storePath, 'utf8');
      expect(storeSrc).toContain("watermark: {\n    type: 'text',\n    text: '',");
    });

    it('PhonePagesSheet renders real thumbnail previews via PhonePageThumbnailItem', () => {
      const sheetPath = path.resolve(process.cwd(), 'src/components/phone/PhonePagesSheet.tsx');
      const sheetSrc = fs.readFileSync(sheetPath, 'utf8');
      expect(sheetSrc).toContain('PhonePageThumbnailItem');
      expect(sheetSrc).toContain('pdfRenderer.generateThumbnail');
      expect(sheetSrc).toContain('thumbnailCache.get(cacheKey)');
      expect(sheetSrc).toContain('renderScheduler.schedule');
    });

    it('MobileClipCompanion is moveable/draggable so it never blocks page buttons or navigation', () => {
      const companionPath = path.resolve(process.cwd(), 'src/components/phone/MobileClipCompanion.tsx');
      const companionSrc = fs.readFileSync(companionPath, 'utf8');
      expect(companionSrc).toContain('handlePointerDown');
      expect(companionSrc).toContain('handlePointerMove');
      expect(companionSrc).toContain('handlePointerUp');
      expect(companionSrc).toContain('setPointerCapture');
      expect(companionSrc).toContain('releasePointerCapture');
      expect(companionSrc).toContain('cursor-grab');
      expect(companionSrc).toContain('touch-none');
      expect(companionSrc).toContain('clip_mobile_pos');
      expect(companionSrc).toContain('GripVertical');
    });
  });
});
