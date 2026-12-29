import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { pwaShareService } from '../services/pwaShareService';

describe('Round 13 Phase 4: PWA Installability, Offline Precache & Web Share Target', () => {
  const rootDir = path.resolve(__dirname, '../..');
  const manifestPath = path.join(rootDir, 'public/manifest.json');
  const swPath = path.join(rootDir, 'public/sw.js');
  const htaccessPath = path.join(rootDir, 'public/.htaccess');

  beforeEach(() => {
    const storageStore: Record<string, string> = {};
    vi.stubGlobal('localStorage', {
      getItem(key: string) {
        return storageStore[key] || null;
      },
      setItem(key: string, val: string) {
        storageStore[key] = val;
      },
      removeItem(key: string) {
        delete storageStore[key];
      },
      clear() {
        for (const k of Object.keys(storageStore)) delete storageStore[k];
      },
    });

    vi.stubGlobal('document', {
      referrer: '',
      title: 'Paper Work',
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    });

    const mockWindow: any = {
      matchMedia: vi.fn().mockReturnValue({ matches: false }),
      navigator: { userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/124.0.0.0 Mobile' },
      location: { href: 'http://localhost:5173/editor', search: '', pathname: '/editor' },
      history: { replaceState: vi.fn() },
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    };
    Object.defineProperty(mockWindow, 'caches', {
      get() {
        return (globalThis as any).caches;
      },
      configurable: true,
    });

    vi.stubGlobal('window', mockWindow);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe('4.1 Web App Manifest Completeness', () => {
    it('validates manifest exists and contains all required PWA fields', () => {
      expect(fs.existsSync(manifestPath)).toBe(true);
      const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

      expect(manifest.id).toBe('/editor?source=pwa');
      expect(manifest.start_url).toBe('/editor?source=pwa');
      expect(manifest.scope).toBe('/');
      expect(manifest.display).toBe('standalone');
      expect(manifest.orientation).toBe('any');
      expect(manifest.theme_color).toBe('#c53a27');
      expect(manifest.background_color).toBe('#faf9f6');
      expect(Array.isArray(manifest.categories)).toBe(true);
      expect(manifest.categories).toContain('productivity');
    });

    it('validates icons cover 192, 512, and maskable formats', () => {
      const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
      const icons = manifest.icons;
      expect(Array.isArray(icons)).toBe(true);

      const has192 = icons.some((i: any) => i.sizes === '192x192' && i.src === '/icon-192.png');
      const has512 = icons.some((i: any) => i.sizes === '512x512' && i.src === '/icon-512.png');
      const hasMaskable = icons.some((i: any) => i.purpose?.includes('maskable') && i.src === '/icon-maskable-512.png');

      expect(has192).toBe(true);
      expect(has512).toBe(true);
      expect(hasMaskable).toBe(true);

      // Verify physical icon files exist
      expect(fs.existsSync(path.join(rootDir, 'public/icon-192.png'))).toBe(true);
      expect(fs.existsSync(path.join(rootDir, 'public/icon-512.png'))).toBe(true);
      expect(fs.existsSync(path.join(rootDir, 'public/icon-maskable-512.png'))).toBe(true);
      expect(fs.existsSync(path.join(rootDir, 'public/apple-touch-icon.png'))).toBe(true);
    });

    it('validates PWA shortcuts and launch_handler', () => {
      const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
      expect(manifest.launch_handler).toEqual({ client_mode: 'focus-existing' });

      const shortcuts = manifest.shortcuts;
      expect(Array.isArray(shortcuts)).toBe(true);
      const shortcutNames = shortcuts.map((s: any) => s.short_name);
      expect(shortcutNames).toContain('Merge');
      expect(shortcutNames).toContain('Compress');
      expect(shortcutNames).toContain('Sign');
      expect(shortcutNames).toContain('Scan');
    });

    it('validates share_target configuration accepts PDF and image MIME types and extensions', () => {
      const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
      const shareTarget = manifest.share_target;

      expect(shareTarget.action).toBe('/share-target');
      expect(shareTarget.method).toBe('POST');
      expect(shareTarget.enctype).toBe('multipart/form-data');

      const fileField = shareTarget.params.files[0];
      expect(fileField.name).toBe('files');
      expect(fileField.accept).toContain('application/pdf');
      expect(fileField.accept).toContain('.pdf');
      expect(fileField.accept).toContain('image/jpeg');
      expect(fileField.accept).toContain('.jpg');
      expect(fileField.accept).toContain('image/png');
      expect(fileField.accept).toContain('.png');
      expect(fileField.accept).toContain('image/webp');
      expect(fileField.accept).toContain('.webp');
      expect(fileField.accept).toContain('image/avif');
      expect(fileField.accept).toContain('.avif');
    });

    it('validates file_handlers for desktop Chromium file associations', () => {
      const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
      const handlers = manifest.file_handlers;
      expect(Array.isArray(handlers)).toBe(true);

      const pdfHandler = handlers.find((h: any) => h.name === 'PDF document');
      expect(pdfHandler).toBeDefined();
      expect(pdfHandler.accept['application/pdf']).toContain('.pdf');
    });
  });

  describe('4.2 Service Worker & .htaccess Headers', () => {
    it('verifies service worker source contains required precache definitions and share handler', () => {
      expect(fs.existsSync(swPath)).toBe(true);
      const sw = fs.readFileSync(swPath, 'utf8');

      expect(sw).toMatch(/const CACHE_NAME = 'paperwork-v\d+\.\d+\.\d+'/);
      expect(sw).toContain("const SHARED_FILES_CACHE = 'paperwork-shared-files'");
      expect(sw).toContain('/pdf.worker.min.mjs');
      expect(sw).toContain('/fonts/fonts.css');
      expect(sw).toContain('/fonts/inter-latin.woff2');
      expect(sw).toContain('/fonts/bricolage-grotesque-latin.woff2');
      expect(sw).toContain("pathname === '/share-target'");
      expect(sw).toContain("Response.redirect(`/editor?shared=");
    });

    it('verifies .htaccess enforces no-cache on sw.js, manifest, and HTML, with immutable cache for assets', () => {
      expect(fs.existsSync(htaccessPath)).toBe(true);
      const htaccess = fs.readFileSync(htaccessPath, 'utf8');

      expect(htaccess).toMatch(/FilesMatch "\^\(sw\\\.js\|manifest\\\.json\|manifest\\\.webmanifest\)\$"/);
      expect(htaccess).toContain('Header set Cache-Control "no-cache, no-store, must-revalidate"');
      expect(htaccess).toMatch(/FilesMatch "\\\.\(html\)\$"/);
      expect(htaccess).toContain('Header set Cache-Control "no-cache, must-revalidate"');
      expect(htaccess).toMatch(/FilesMatch "\\\.\(js\|mjs\|css\|woff2\|woff\|wasm\)\$"/);
      expect(htaccess).toContain('Header set Cache-Control "max-age=31536000, public, immutable"');
    });
  });

  describe('4.3 Offline Precache & Readiness', () => {
    it('verifies makeEverythingAvailableOffline handles optional assets safely', async () => {
      const mockCache = {
        add: vi.fn().mockResolvedValue(undefined),
      };
      vi.stubGlobal('caches', {
        open: vi.fn().mockResolvedValue(mockCache),
      });

      const res = await pwaShareService.makeEverythingAvailableOffline();
      expect(res.success).toBe(true);
      expect(res.cached).toBeGreaterThan(0);
      expect(mockCache.add).toHaveBeenCalled();
    });
  });

  describe('4.4 Install UX & Platform Status', () => {
    it('detects standalone installed mode accurately', () => {
      (window as any).matchMedia = vi.fn().mockImplementation((query) => ({
        matches: query === '(display-mode: standalone)',
      }));

      expect(pwaShareService.getInstallStatus()).toBe('installed');
      expect(pwaShareService.isStandalone()).toBe(true);
    });

    it('detects browser-only mode when uninstalled without prompt', () => {
      (window as any).matchMedia = vi.fn().mockReturnValue({ matches: false });
      (pwaShareService as any).deferredPrompt = null;

      expect(pwaShareService.getInstallStatus()).toBe('browser-only');
      expect(pwaShareService.isStandalone()).toBe(false);
    });

    it('triggers promptInstall when deferred prompt is captured', async () => {
      const mockPrompt = {
        prompt: vi.fn(),
        userChoice: Promise.resolve({ outcome: 'accepted' }),
      };
      (pwaShareService as any).deferredPrompt = mockPrompt;
      expect(pwaShareService.getInstallStatus()).toBe('can-install');

      const outcome = await pwaShareService.promptInstall();
      expect(outcome).toBe(true);
      expect(mockPrompt.prompt).toHaveBeenCalled();
      expect((pwaShareService as any).deferredPrompt).toBeNull();
    });
  });

  describe('4.5 Web Share Target Level 2 Receiving Handoff', () => {
    it('extracts shared files from cache, triggers diagnostics record, and cleans up cache immediately', async () => {
      const testBlob = new Blob(['%PDF-1.4 test content'], { type: 'application/pdf' });
      const mockRes = {
        headers: {
          get: (h: string) => {
            if (h === 'X-File-Name') return encodeURIComponent('Report_2026.pdf');
            if (h === 'Content-Type') return 'application/pdf';
            if (h === 'X-Shared-Timestamp') return '1700000000000';
            if (h === 'X-Share-Id') return 'share_123';
            return null;
          },
        },
        blob: vi.fn().mockResolvedValue(testBlob),
      };

      const mockRequest = new Request('http://localhost/shared-file/share_123/0');
      const deleteFn = vi.fn().mockResolvedValue(true);

      vi.stubGlobal('caches', {
        open: vi.fn().mockResolvedValue({
          keys: vi.fn().mockResolvedValue([mockRequest]),
          match: vi.fn().mockResolvedValue(mockRes),
          delete: deleteFn,
        }),
      });

      const items = await pwaShareService.checkSharedFiles('share_123');
      expect(items.length).toBe(1);
      expect(items[0].name).toBe('Report_2026.pdf');
      expect(items[0].type).toBe('application/pdf');
      expect(items[0].shareId).toBe('share_123');

      // Verify non-destructive immediate cleanup
      expect(deleteFn).toHaveBeenCalledWith(mockRequest);

      // Verify diagnostics event was recorded
      const lastEvent = pwaShareService.getLastShareEvent();
      expect(lastEvent).toBeDefined();
      expect(lastEvent?.success).toBe(true);
      expect(lastEvent?.fileCount).toBe(1);
      expect(lastEvent?.fileNames).toContain('Report_2026.pdf');
    });

    it('handles multi-file shared bundle cleanly', async () => {
      const blob1 = new Blob(['pdf 1'], { type: 'application/pdf' });
      const blob2 = new Blob(['pdf 2'], { type: 'application/pdf' });

      const mockRes1 = {
        headers: {
          get: (h: string) => (h === 'X-File-Name' ? 'doc1.pdf' : h === 'Content-Type' ? 'application/pdf' : null),
        },
        blob: vi.fn().mockResolvedValue(blob1),
      };
      const mockRes2 = {
        headers: {
          get: (h: string) => (h === 'X-File-Name' ? 'doc2.pdf' : h === 'Content-Type' ? 'application/pdf' : null),
        },
        blob: vi.fn().mockResolvedValue(blob2),
      };

      const req1 = new Request('http://localhost/shared-file/share_multi/0');
      const req2 = new Request('http://localhost/shared-file/share_multi/1');

      vi.stubGlobal('caches', {
        open: vi.fn().mockResolvedValue({
          keys: vi.fn().mockResolvedValue([req1, req2]),
          match: vi.fn().mockImplementation((req) => (req === req1 ? mockRes1 : mockRes2)),
          delete: vi.fn().mockResolvedValue(true),
        }),
      });

      const items = await pwaShareService.checkSharedFiles('share_multi');
      expect(items.length).toBe(2);
      expect(items[0].name).toBe('doc1.pdf');
      expect(items[1].name).toBe('doc2.pdf');

      const lastEvent = pwaShareService.getLastShareEvent();
      expect(lastEvent?.fileCount).toBe(2);
    });
  });
});
