import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import React from 'react';
import { renderToString } from 'react-dom/server';
import fs from 'node:fs';
import path from 'node:path';
import { ErrorBoundary } from '../components/common/ErrorBoundary';
import { Mascot } from '../components/brand/Mascot';
import { pwaShareService } from '../services/pwaShareService';

describe('Round 14 Phase 1: S0 Offline, Hydration & ErrorBoundary Guarantees', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe('1.1 ErrorBoundary & Mascot safety', () => {
    it('renders Mascot outside MascotProvider without throwing useMascot error', () => {
      const html = renderToString(React.createElement(Mascot, { state: 'serious', size: 64 }));
      expect(html).toContain('<svg');
      expect(html).toContain('Clip');
    });

    it('renders ErrorBoundary chunk-failure fallback with Restore session and Reload even outside MascotProvider', () => {
      const chunkErr = new Error('Failed to fetch dynamically imported module: /assets/SettingsModal-abc.js');
      const derived = ErrorBoundary.getDerivedStateFromError(chunkErr);
      expect(derived.hasError).toBe(true);
      expect(derived.error).toBe(chunkErr);

      const boundary = new ErrorBoundary({ children: React.createElement('div', null, 'OK') });
      boundary.state = {
        hasError: true,
        error: chunkErr,
        copiedDiagnostics: false,
      };
      const fallbackTree = boundary.render();
      const html = renderToString(fallbackTree as React.ReactElement);

      expect(html).toContain('Reload to finish updating');
      expect(html).toContain('Restore session');
      expect(html).toContain('Reload');
      expect(html).toContain('<svg');
    });

    it('wraps ErrorBoundary inside MascotProvider in App.tsx', () => {
      const appSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');
      const providerIdx = appSrc.indexOf('<MascotProvider>');
      const boundaryIdx = appSrc.indexOf('<ErrorBoundary>');
      expect(providerIdx).toBeGreaterThan(-1);
      expect(boundaryIdx).toBeGreaterThan(providerIdx);
    });
  });

  describe('1.1 Offline Storage real cache checks', () => {
    beforeEach(() => {
      vi.stubGlobal('window', {
        location: { origin: 'http://localhost:4173' },
      });
    });

    it('reports Not ready when Cache Storage is missing the active cache or cmaps', async () => {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          appShell: ['/editor'],
          pdfjs: ['/pdf.worker.min.mjs'],
          fonts: ['/fonts/inter-latin.woff2'],
          glyphsAndCmaps: ['/cmaps/Identity-H.bcmap', '/standard_fonts/LiberationSans-Regular.ttf'],
        }),
      }));

      const cachedUrls = new Set(['/editor', '/pdf.worker.min.mjs', '/fonts/inter-latin.woff2']);
      const mockCache = {
        match: vi.fn(async (url: string) => (cachedUrls.has(url) ? { ok: true } : undefined)),
      };
      vi.stubGlobal('caches', {
        has: vi.fn().mockResolvedValue(true),
        open: vi.fn().mockResolvedValue(mockCache),
        match: vi.fn(async (url: string) => (cachedUrls.has(url) ? { ok: true } : undefined)),
      });

      const status = await pwaShareService.checkOfflineStatus();
      expect(status.isOfflineReady).toBe(false);
      expect(status.totalMissing).toBe(2);
      expect(status.groups.appShell.ready).toBe(true);
      expect(status.groups.glyphsAndCmaps.ready).toBe(false);
      expect(status.groups.glyphsAndCmaps.missingUrls).toContain('/cmaps/Identity-H.bcmap');
    });

    it('reports Offline ready only when every group passes real cache match', async () => {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          appShell: ['/editor'],
          pdfjs: ['/pdf.worker.min.mjs'],
          fonts: ['/fonts/inter-latin.woff2'],
          glyphsAndCmaps: ['/cmaps/Identity-H.bcmap'],
        }),
      }));

      const mockCache = {
        match: vi.fn(async () => ({ ok: true })),
      };
      vi.stubGlobal('caches', {
        has: vi.fn().mockResolvedValue(true),
        open: vi.fn().mockResolvedValue(mockCache),
        match: vi.fn(async () => ({ ok: true })),
      });

      const status = await pwaShareService.checkOfflineStatus();
      expect(status.isOfflineReady).toBe(true);
      expect(status.totalMissing).toBe(0);
    });

    it('removes hardcoded Ready Offline label from SettingsModal', () => {
      const settingsSrc = fs.readFileSync(
        path.resolve(process.cwd(), 'src/components/editor/SettingsModal.tsx'),
        'utf8'
      );
      expect(settingsSrc).not.toContain('Ready Offline');
      expect(settingsSrc).toContain('checkOfflineStatus()');
      expect(settingsSrc).toContain('Download for offline');
    });
  });

  describe('1.1 & 1.2 SW, Build Manifest & Prerender Contracts', () => {
    it('enables Vite bundler manifest and clean preview routes in vite.config.ts', () => {
      const cfg = fs.readFileSync(path.resolve(process.cwd(), 'vite.config.ts'), 'utf8');
      expect(cfg).toContain('manifest: true');
      expect(cfg).toContain('previewCleanRoutesPlugin');
    });

    it('never fabricates 503 responses and uses ignoreVary in sw.js', () => {
      const sw = fs.readFileSync(path.resolve(process.cwd(), 'public/sw.js'), 'utf8');
      expect(sw).not.toContain('status: 503');
      expect(sw).toContain('ignoreVary: true');
      expect(sw).toContain('ignoreSearch: true');
      expect(sw).toContain('Reload to finish updating');
    });

    it('excludes app-only routes from SSR prerendering in prerender.mjs', () => {
      const pre = fs.readFileSync(path.resolve(process.cwd(), 'scripts/prerender.mjs'), 'utf8');
      expect(pre).toContain("const appOnlyRoutes = ['/editor', '/clip-lab', '/type-specimen', '/diagnostics']");
      expect(pre).not.toMatch(/routesToPrerender\s*=\s*\[[^\]]*?'\/editor'/);
    });
  });
});
