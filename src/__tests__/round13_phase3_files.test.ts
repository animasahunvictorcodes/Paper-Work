import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { sanitizeFileName, generateDefaultFileName } from '../utils/sanitizeFileName';
import { detectInAppBrowser, BrowserFeatureDetector } from '../services/browserCapabilities';
import { PdfExporter } from '../services/pdfExporter';
import { recentFilesService } from '../services/recentFilesService';

describe('Round 13 Phase 3: Files - Rename, Export, Download, Open', () => {
  describe('3.1 Filename Sanitization & Validation (sanitizeFileName)', () => {
    it('strips illegal characters (\\ / : * ? " < > |) and control chars', () => {
      const res = sanitizeFileName('Invoice:2026/11*test?.pdf');
      expect(res.sanitized).toBe('Invoice202611test.pdf');
      expect(res.changed).toBe(true);
      expect(res.reasons.some((r) => r.includes('forbidden characters'))).toBe(true);
    });

    it('collapses multiple spaces and trims leading/trailing spaces and dots', () => {
      const res = sanitizeFileName('  ..my   cool   report..  .pdf');
      expect(res.sanitized).toBe('my cool report.pdf');
      expect(res.changed).toBe(true);
      expect(res.reasons.length).toBeGreaterThan(0);
    });

    it('always enforces .pdf extension', () => {
      const res1 = sanitizeFileName('Quarterly_Report');
      expect(res1.sanitized).toBe('Quarterly_Report.pdf');

      const res2 = sanitizeFileName('Final_Presentation.PDF');
      expect(res2.sanitized).toBe('Final_Presentation.pdf');
    });

    it('handles empty, null, or whitespace-only names with sensible fallback', () => {
      const res1 = sanitizeFileName('');
      expect(res1.sanitized).toBe('document.pdf');
      expect(res1.changed).toBe(true);

      const res2 = sanitizeFileName('   ');
      expect(res2.sanitized).toBe('document.pdf');

      const res3 = sanitizeFileName('????');
      expect(res3.sanitized).toBe('document.pdf');
    });

    it('guards against Windows reserved device names (CON, PRN, AUX, NUL, COM1-9, LPT1-9)', () => {
      const resCon = sanitizeFileName('CON.pdf');
      expect(resCon.sanitized).toBe('con-document.pdf');
      expect(resCon.reasons.some((r) => r.includes('reserved device name'))).toBe(true);

      const resAux = sanitizeFileName('aux');
      expect(resAux.sanitized).toBe('aux-document.pdf');

      const resCom = sanitizeFileName('COM3.pdf');
      expect(resCom.sanitized).toBe('com3-document.pdf');
    });

    it('enforces maximum 120 character limit including .pdf', () => {
      const longName = 'a'.repeat(150);
      const res = sanitizeFileName(longName);
      expect(res.sanitized.length).toBe(120);
      expect(res.sanitized.endsWith('.pdf')).toBe(true);
      expect(res.reasons.some((r) => r.includes('Truncated to maximum 120 characters'))).toBe(true);
    });

    it('preserves clean, already valid filenames without unnecessary modification', () => {
      const res = sanitizeFileName('Annual_Tax_Return_2026.pdf');
      expect(res.sanitized).toBe('Annual_Tax_Return_2026.pdf');
      expect(res.changed).toBe(false);
      expect(res.reasons).toEqual([]);
    });

    it('generates sensible timestamped default names for batch tools', () => {
      const fixedDate = new Date(2026, 10, 26, 10, 30);
      expect(generateDefaultFileName('Scan', fixedDate)).toBe('Scan 2026-11-26 10.30.pdf');
      expect(generateDefaultFileName('Merged', fixedDate)).toBe('Merged 2026-11-26 10.30.pdf');
      expect(generateDefaultFileName('Split', fixedDate)).toBe('Split 2026-11-26 10.30.pdf');
      expect(generateDefaultFileName('Extract', fixedDate)).toBe('Extract 2026-11-26 10.30.pdf');
    });
  });

  describe('3.4 In-App Browser Detection (detectInAppBrowser)', () => {
    it('detects Facebook in-app browser', () => {
      const fbUA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_5 like Mac OS X) AppleWebKit/605.1.15 [FBAN/FBIOS;FBAV/400.0.0.0;]';
      const res = detectInAppBrowser(fbUA);
      expect(res.isInApp).toBe(true);
      expect(res.name).toBe('Facebook');
    });

    it('detects Instagram in-app browser', () => {
      const igUA = 'Mozilla/5.0 (Linux; Android 13; SM-G998B) AppleWebKit/537.36 Instagram 250.0.0.21.109 Chrome/110.0.0.0';
      const res = detectInAppBrowser(igUA);
      expect(res.isInApp).toBe(true);
      expect(res.name).toBe('Instagram');
    });

    it('detects TikTok in-app browser', () => {
      const ttUA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_1 like Mac OS X) AppleWebKit/605.1.15 musical_ly_28.0.0';
      const res = detectInAppBrowser(ttUA);
      expect(res.isInApp).toBe(true);
      expect(res.name).toBe('TikTok');
    });

    it('detects WeChat and Line in-app browsers', () => {
      const wxUA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) MicroMessenger/8.0.30 NetType/WIFI';
      expect(detectInAppBrowser(wxUA).isInApp).toBe(true);
      expect(detectInAppBrowser(wxUA).name).toBe('WeChat');

      const lineUA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) Line/12.18.0';
      expect(detectInAppBrowser(lineUA).isInApp).toBe(true);
      expect(detectInAppBrowser(lineUA).name).toBe('Line');
    });

    it('returns false for standard mobile Chrome and mobile Safari', () => {
      const chromeUA = 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 Chrome/120.0.0.0 Mobile Safari/537.36';
      expect(detectInAppBrowser(chromeUA).isInApp).toBe(false);

      const safariUA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
      expect(detectInAppBrowser(safariUA).isInApp).toBe(false);
    });
  });

  describe('3.2 Export and Download Flows (PdfExporter.saveExportedBytes)', () => {
    let mockElement: any;

    beforeEach(() => {
      mockElement = {
        click: vi.fn(),
        setAttribute: vi.fn(),
        href: '',
        download: '',
      };
      (global as any).window = {
        open: vi.fn(),
      };
      (global as any).document = {
        body: {
          appendChild: vi.fn(),
          removeChild: vi.fn(),
        },
        createElement: vi.fn().mockReturnValue(mockElement),
      };
      (global as any).URL = {
        createObjectURL: vi.fn().mockReturnValue('blob:test-url'),
        revokeObjectURL: vi.fn(),
      };
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    it('handles explicit "tab" action by creating object URL and opening new window', async () => {
      const sampleBytes = new Uint8Array([37, 80, 68, 70]); // %PDF
      const res = await PdfExporter.saveExportedBytes(sampleBytes, 'document.pdf', 'tab');
      expect(res.method).toBe('open-tab');
      expect(res.success).toBe(true);
      expect((global as any).window.open).toHaveBeenCalledWith('blob:test-url', '_blank');
    });

    it('handles explicit "share" action when navigator.canShare is available', async () => {
      const sampleBytes = new Uint8Array([37, 80, 68, 70]);
      const mockShare = vi.fn().mockResolvedValue(undefined);

      vi.stubGlobal('navigator', {
        canShare: vi.fn().mockReturnValue(true),
        share: mockShare,
      });

      const res = await PdfExporter.saveExportedBytes(sampleBytes, 'document.pdf', 'share');
      expect(res.method).toBe('share');
      expect(res.success).toBe(true);
      expect(mockShare).toHaveBeenCalled();
      vi.unstubAllGlobals();
    });

    it('gracefully handles user cancellation in share sheet without throwing', async () => {
      const sampleBytes = new Uint8Array([37, 80, 68, 70]);
      const abortError = new Error('User cancelled');
      abortError.name = 'AbortError';

      vi.stubGlobal('navigator', {
        canShare: vi.fn().mockReturnValue(true),
        share: vi.fn().mockRejectedValue(abortError),
      });

      const res = await PdfExporter.saveExportedBytes(sampleBytes, 'document.pdf', 'share');
      expect(res.method).toBe('share-cancelled');
      expect(res.success).toBe(false);
      vi.unstubAllGlobals();
    });

    it('falls back to Blob download on standard platforms with sanitized filename', async () => {
      const sampleBytes = new Uint8Array([37, 80, 68, 70]);
      vi.stubGlobal('navigator', {
        canShare: vi.fn().mockReturnValue(false),
      });

      const res = await PdfExporter.saveExportedBytes(sampleBytes, 'bad:name?.pdf', 'save');
      expect(res.method).toBe('download');
      expect(res.success).toBe(true);
      expect((global as any).document.body.appendChild).toHaveBeenCalled();
      expect((global as any).document.body.removeChild).toHaveBeenCalled();
      vi.unstubAllGlobals();
    });
  });

  describe('3.1 Recent Files Renaming in Storage (recentFilesService)', () => {
    it('exposes renameRecentFile method on service', () => {
      expect(typeof recentFilesService.renameRecentFile).toBe('function');
    });
  });
});
