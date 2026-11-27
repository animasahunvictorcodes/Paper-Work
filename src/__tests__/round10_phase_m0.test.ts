/**
 * Round 10 - Phase M0 Test Suite: Environment, Diagnostics, Honest Messages
 *
 * Verifies:
 * - M0.1: dev:mobile & preview:mobile scripts in package.json, documentation in README.md
 * - M0.2: isSecureContext handling, calm honest messages, no raw API names, camera tab guard
 * - M0.3: Debug overlay (?debug=1), active shell detection (<768px phone, tablet/desktop), pointer event ring buffer
 * - M0.4: Toast manager queue, 5s auto-dismiss, non-layout-pushing fixed placement
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import fs from 'fs';
import path from 'path';

// Window shim for Node test runner
if (typeof globalThis.window === 'undefined') {
  (globalThis as any).window = {
    isSecureContext: true,
    innerWidth: 1024,
    innerHeight: 768,
    devicePixelRatio: 1,
    location: { hostname: 'localhost', search: '' },
    navigator: { userAgent: 'Node.js' },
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

import { BrowserFeatureDetector } from '../services/browserCapabilities';
import { toastManager } from '../services/toastManager';
import { getActiveShell, PHONE_MEDIA_QUERY } from '../hooks/useActiveShell';

describe('Round 10: Phase M0 - Environment, Diagnostics, Honest Messages', () => {
  describe('M0.1: Scripts & Mobile Documentation', () => {
    it('M0.1a: package.json includes dev:mobile and preview:mobile with HTTPS', () => {
      const pkgPath = path.resolve(process.cwd(), 'package.json');
      const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));

      expect(pkg.scripts['dev:mobile']).toBeDefined();
      expect(pkg.scripts['dev:mobile']).toContain('--host 0.0.0.0');
      expect(pkg.scripts['dev:mobile']).toContain('--https');

      expect(pkg.scripts['preview:mobile']).toBeDefined();
      expect(pkg.scripts['preview:mobile']).toContain('--host 0.0.0.0');
      expect(pkg.scripts['preview:mobile']).toContain('--https');
    });

    it('M0.1b: README.md documents phone testing with adb reverse, tunnels, and LAN HTTPS', () => {
      const readmePath = path.resolve(process.cwd(), 'README.md');
      const readme = fs.readFileSync(readmePath, 'utf8');

      expect(readme).toContain('Testing on a Phone');
      expect(readme).toContain('adb reverse tcp:5173 tcp:5173');
      expect(readme).toContain('is treated as a secure context');
      expect(readme).toContain('npm run dev:mobile');
      expect(readme).toContain('npm run preview:mobile');
      expect(readme).toContain('cloudflared tunnel');
      expect(readme).toContain('server.allowedHosts');
      expect(readme).toContain('dev server is slower than the production build');
    });
  });

  describe('M0.2: Secure-Context Handling & Honest Messaging', () => {
    it('M0.2a: Detects non-secure context and produces exact calm, dismissible message', () => {
      // Mock insecure non-localhost environment
      const originalWindow = globalThis.window;
      (globalThis as any).window = {
        isSecureContext: false,
        location: { hostname: '192.168.1.50' },
        navigator: { userAgent: 'Mozilla/5.0 Android' },
      };

      // Reset cache
      (BrowserFeatureDetector as any).cachedReport = null;
      const report = BrowserFeatureDetector.audit();

      expect(report.warnings).toContain(
        "This page isn't using HTTPS, so offline mode, camera and session protection are turned off."
      );

      // Verify no raw developer API names are exposed
      const joinedWarnings = report.warnings.join(' ');
      expect(joinedWarnings).not.toContain('Web Locks API');
      expect(joinedWarnings).not.toContain('OffscreenCanvas');
      expect(joinedWarnings).not.toContain('createImageBitmap');

      globalThis.window = originalWindow;
    });

    it('M0.2b: Localhost is recognized as secure and does not emit insecure warning', () => {
      const originalWindow = globalThis.window;
      (globalThis as any).window = {
        isSecureContext: true,
        location: { hostname: 'localhost' },
        navigator: { userAgent: 'Mozilla/5.0' },
      };

      (BrowserFeatureDetector as any).cachedReport = null;
      const report = BrowserFeatureDetector.audit();

      const insecureWarning = report.warnings.find((w) => w.includes("isn't using HTTPS"));
      expect(insecureWarning).toBeUndefined();

      globalThis.window = originalWindow;
    });

    it('M0.2c: SignaturePad guards camera tab and displays explanation when mediaDevices is missing', () => {
      const padPath = path.resolve(process.cwd(), 'src/components/editor/SignaturePad.tsx');
      const padSrc = fs.readFileSync(padPath, 'utf8');

      // Verify camera tab condition
      expect(padSrc).toContain('Boolean(navigator.mediaDevices?.getUserMedia)');
      expect(padSrc).toContain(
        'Camera capture is unavailable because this page is not using HTTPS or lacks camera permission.'
      );
    });
  });

  describe('M0.3: Debug Overlay (?debug=1) & Shell Detector', () => {
    it('M0.3a: getActiveShell accurately detects phone (<768px or coarse+<500px) vs desktop/tablet', () => {
      const originalMatchMedia = window.matchMedia;

      // Case 1: Phone width (360px portrait)
      window.matchMedia = vi.fn().mockImplementation((query: string) => ({
        matches: query === PHONE_MEDIA_QUERY,
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }));

      expect(getActiveShell()).toBe('phone');

      // Case 2: Desktop or Tablet (>768px portrait)
      window.matchMedia = vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }));

      expect(getActiveShell()).toBe('desktop');

      window.matchMedia = originalMatchMedia;
    });

    it('M0.3b: DebugOverlay component handles pointer events and bounds ring buffer to 20', () => {
      const overlayPath = path.resolve(process.cwd(), 'src/components/common/DebugOverlay.tsx');
      const overlaySrc = fs.readFileSync(overlayPath, 'utf8');

      expect(overlaySrc).toContain("window.location.search.includes('debug=1')");
      expect(overlaySrc).toContain('viewport');
      expect(overlaySrc).toContain('visualViewport');
      expect(overlaySrc).toContain('devicePixelRatio');
      expect(overlaySrc).toContain('isSecureContext');
      expect(overlaySrc).toContain('activeShell');
      expect(overlaySrc).toContain('logsRef.current.length > 20');
      expect(overlaySrc).toContain('safe-area-inset');
    });
  });

  describe('M0.4: Toast Queue & Layout Independence', () => {
    beforeEach(() => {
      vi.useFakeTimers();
      toastManager.clear();
    });

    afterEach(() => {
      vi.useRealTimers();
      toastManager.clear();
    });

    it('M0.4a: Toast manager queues items and auto-dismisses after 5000ms by default', () => {
      const listener = vi.fn();
      const unsubscribe = toastManager.subscribe(listener);

      expect(toastManager.getToasts().length).toBe(0);

      toastManager.show({
        message: 'Test message 1',
      });

      expect(toastManager.getToasts().length).toBe(1);
      expect(toastManager.getToasts()[0].message).toBe('Test message 1');
      expect(toastManager.getToasts()[0].durationMs).toBe(5000);

      // Fast-forward 4999ms - should still be present
      vi.advanceTimersByTime(4999);
      expect(toastManager.getToasts().length).toBe(1);

      // Fast-forward 2ms - should auto-dismiss
      vi.advanceTimersByTime(2);
      expect(toastManager.getToasts().length).toBe(0);

      unsubscribe();
    });

    it('M0.4b: Manual dismissal immediately removes toast from queue', () => {
      const id = toastManager.show({
        message: 'Dismiss me now',
      });

      expect(toastManager.getToasts().length).toBe(1);
      toastManager.dismiss(id);
      expect(toastManager.getToasts().length).toBe(0);
    });

    it('M0.4c: Caps queue to 3 active toasts so viewport is never occluded', () => {
      toastManager.show({ id: 't1', message: 'Toast 1' });
      toastManager.show({ id: 't2', message: 'Toast 2' });
      toastManager.show({ id: 't3', message: 'Toast 3' });
      expect(toastManager.getToasts().length).toBe(3);

      toastManager.show({ id: 't4', message: 'Toast 4' });
      expect(toastManager.getToasts().length).toBe(3);
      // t1 should have been evicted
      expect(toastManager.getToasts().map((t) => t.id)).toEqual(['t2', 't3', 't4']);
    });

    it('M0.4d: ToastContainer positions fixed above bottom nav and never shifts flow layout', () => {
      const containerPath = path.resolve(process.cwd(), 'src/components/common/ToastContainer.tsx');
      const containerSrc = fs.readFileSync(containerPath, 'utf8');

      // Check fixed positioning class above bottom nav (calc(4rem + env(safe-area-inset-bottom)))
      expect(containerSrc).toContain('fixed bottom-[calc(4rem+env(safe-area-inset-bottom,0px))]');
      expect(containerSrc).toContain('pointer-events-none');
      expect(containerSrc).toContain('pointer-events-auto');
    });
  });
});
