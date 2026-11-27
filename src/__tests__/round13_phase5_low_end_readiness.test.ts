import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { deviceTierService } from '../services/deviceTier';
import { pdfRenderer } from '../services/pdfRenderer';
import { BrowserFeatureDetector } from '../services/browserCapabilities';

describe('Round 13 Phase 5: Low-End Devices, Memory Resilience & Readiness', () => {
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
      documentElement: {
        setAttribute: vi.fn(),
        removeAttribute: vi.fn(),
      },
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      visibilityState: 'visible',
    });

    vi.stubGlobal('window', {
      innerWidth: 400,
      devicePixelRatio: 2.0,
      matchMedia: vi.fn().mockReturnValue({ matches: false }),
      navigator: {
        userAgent: 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 Mobile',
        deviceMemory: 2,
        hardwareConcurrency: 2,
      },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe('5.1 Device Tier Detection & Lite Mode Profile', () => {
    it('detects low-end tier accurately when deviceMemory <= 3GB or concurrency <= 2', () => {
      const tier = deviceTierService.runDetection();
      expect(tier).toBe('low');

      const profile = deviceTierService.getProfile();
      expect(profile.isLiteMode).toBe(true);
      expect(profile.maxDpr).toBe(1.25);
      expect(profile.maxThumbnailDpr).toBe(1.0);
      expect(profile.renderConcurrency).toBe(1);
      expect(profile.scanMaxEdge).toBe(1600);
      expect(profile.autosaveIntervalMs).toBe(15000);
      expect(profile.largeDocThreshold).toBe(50);
    });

    it('honors manual override preference in settings', () => {
      deviceTierService.setPreference('standard');
      expect(deviceTierService.getPreference()).toBe('standard');
      expect(deviceTierService.isLiteMode()).toBe(false);

      const profile = deviceTierService.getProfile();
      expect(profile.maxDpr).toBe(2.0);
      expect(profile.renderConcurrency).toBe(2);

      deviceTierService.setPreference('lite');
      expect(deviceTierService.getPreference()).toBe('lite');
      expect(deviceTierService.isLiteMode()).toBe(true);
      expect(deviceTierService.getProfile().maxDpr).toBe(1.25);

      // Reset to auto
      deviceTierService.setPreference('auto');
    });

    it('applies data-lite-mode attribute on document root', () => {
      deviceTierService.setPreference('lite');
      expect(document.documentElement.setAttribute).toHaveBeenCalledWith('data-lite-mode', 'true');

      deviceTierService.setPreference('standard');
      expect(document.documentElement.removeAttribute).toHaveBeenCalledWith('data-lite-mode');

      // Reset
      deviceTierService.setPreference('auto');
    });
  });

  describe('5.2 Memory Resilience & Cache Purging', () => {
    it('provides clearCache on pdfRenderer without throwing', () => {
      expect(() => pdfRenderer.clearCache()).not.toThrow();
    });

    it('subscribes visibilitychange to purge thumbnail cache on tab backgrounding', () => {
      pdfRenderer.initVisibilityListener();
      expect(document.addEventListener).toHaveBeenCalledWith('visibilitychange', expect.any(Function));
    });
  });

  describe('5.3 Compatibility Baseline & Graceful Degradation', () => {
    it('generates a comprehensive browser capability and degradation matrix', () => {
      const caps = BrowserFeatureDetector.getCapabilities();
      expect(caps).toBeDefined();
      expect(typeof caps.isMobile).toBe('boolean');
      expect(typeof caps.maxCanvasPixels).toBe('number');

      const degradation = BrowserFeatureDetector.getDegradationMatrix();
      expect(Array.isArray(degradation)).toBe(true);
      expect(degradation.length).toBeGreaterThan(5);

      const audit = BrowserFeatureDetector.audit();
      expect(audit).toBeDefined();
      expect(typeof audit.isFullySupported).toBe('boolean');
    });
  });
});
