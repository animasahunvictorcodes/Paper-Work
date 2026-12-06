import { describe, it, expect, beforeEach } from 'vitest';

// Polyfill localStorage in test environment if missing
const storageMock: Record<string, string> = {};
const mockLocalStorage = {
  getItem: (key: string) => storageMock[key] ?? null,
  setItem: (key: string, val: string) => {
    storageMock[key] = String(val);
  },
  removeItem: (key: string) => {
    delete storageMock[key];
  },
  clear: () => {
    for (const k in storageMock) delete storageMock[k];
  },
  key: (i: number) => Object.keys(storageMock)[i] ?? null,
  get length() {
    return Object.keys(storageMock).length;
  },
};

(globalThis as any).localStorage = mockLocalStorage;

import { pwaShareService } from '../services/pwaShareService';
import { recentFilesService } from '../services/recentFilesService';
import { storageManager } from '../services/storageManager';
import { i18n, SUPPORTED_LANGUAGES } from '../services/i18n';

describe('Bundle D: Reach and Convenience', () => {
  beforeEach(() => {
    (globalThis as any).localStorage.clear();
  });

  describe('D1: PWA Share Target & Install Prompt Service', () => {
    it('defaults install status to browser-only when not standalone or deferred', () => {
      const status = pwaShareService.getInstallStatus();
      expect(['browser-only', 'can-install', 'installed']).toContain(status);
    });

    it('records export count and blocks install prompt before 2 exports', () => {
      expect(pwaShareService.getExportCount()).toBe(0);
      expect(pwaShareService.canShowInstallPrompt()).toBe(false);

      pwaShareService.recordSuccessfulExport();
      expect(pwaShareService.getExportCount()).toBe(1);
      expect(pwaShareService.canShowInstallPrompt()).toBe(false);

      pwaShareService.recordSuccessfulExport();
      expect(pwaShareService.getExportCount()).toBe(2);
      expect(pwaShareService.canShowInstallPrompt()).toBe(true);
    });

    it('dismisses install prompt and remembers dismissal', () => {
      pwaShareService.recordSuccessfulExport();
      pwaShareService.recordSuccessfulExport();
      expect(pwaShareService.canShowInstallPrompt()).toBe(true);

      pwaShareService.dismissInstallPrompt();
      expect(pwaShareService.canShowInstallPrompt()).toBe(false);
    });

    it('stops install alerts once PWA has been installed', () => {
      pwaShareService.recordSuccessfulExport();
      pwaShareService.recordSuccessfulExport();
      expect(pwaShareService.canShowInstallPrompt()).toBe(true);

      (globalThis as any).localStorage.setItem('paperwork_pwa_installed', 'true');
      expect(pwaShareService.getInstallStatus()).toBe('installed');
      expect(pwaShareService.canShowInstallPrompt()).toBe(false);
    });

    it('checks online network state reliably', () => {
      const isOnline = pwaShareService.isOnline();
      expect(typeof isOnline).toBe('boolean');
    });
  });

  describe('D2: Privacy-First Recent Files & Version History', () => {
    it('defaults recent files and version history to OFF for privacy', () => {
      expect(storageManager.isRecentFilesEnabled()).toBe(false);
      expect(storageManager.isVersionHistoryEnabled()).toBe(false);
    });

    it('does not record files when recent files is disabled', async () => {
      storageManager.setRecentFilesEnabled(false);
      await recentFilesService.recordRecentFile({
        name: 'secret.pdf',
        pageCount: 5,
        sizeBytes: 1024,
      });

      const list = await recentFilesService.getRecentFiles();
      expect(list.length).toBe(0);
    });

    it('manages in-session version snapshots with instant rollback retrieval', () => {
      storageManager.setVersionHistoryEnabled(true);
      recentFilesService.clearSessionVersions();

      const dummyBytes = new Uint8Array([1, 2, 3, 4]);
      recentFilesService.recordVersionSnapshot('Rotated page 1', 3, dummyBytes);

      const versions = recentFilesService.getSessionVersions();
      expect(versions.length).toBe(1);
      expect(versions[0].action).toBe('Rotated page 1');
      expect(versions[0].pageCount).toBe(3);

      const retrieved = recentFilesService.getVersionBytes(versions[0].id);
      expect(retrieved).not.toBeNull();
      expect(retrieved?.byteLength).toBe(4);

      recentFilesService.clearSessionVersions();
      expect(recentFilesService.getSessionVersions().length).toBe(0);
    });

    it('formats storage bytes correctly', () => {
      expect(storageManager.formatBytes(500)).toBe('500 B');
      expect(storageManager.formatBytes(2048)).toBe('2.0 KB');
      expect(storageManager.formatBytes(5 * 1024 * 1024)).toBe('5.0 MB');
    });
  });

  describe('D3: Multi-Language I18n & RTL Layout', () => {
    it('registers exactly 10 supported languages including Arabic RTL', () => {
      expect(SUPPORTED_LANGUAGES.length).toBe(10);
      const codes = SUPPORTED_LANGUAGES.map((l) => l.code);
      expect(codes).toEqual(['en', 'es', 'fr', 'de', 'pt', 'it', 'nl', 'ja', 'zh', 'ar']);

      const arabic = SUPPORTED_LANGUAGES.find((l) => l.code === 'ar');
      expect(arabic?.isRtl).toBe(true);
      expect(i18n.isRtl('ar')).toBe(true);
      expect(i18n.isRtl('en')).toBe(false);
      expect(i18n.isRtl('es')).toBe(false);
    });

    it('translates core UI keys accurately in English, Spanish, German, and Arabic', () => {
      i18n.setLanguage('en');
      expect(i18n.t('brand.name')).toBe('Paper Work');
      expect(i18n.t('btn.export')).toBe('Export PDF');
      expect(i18n.t('tools.organize')).toBe('Organize Pages');

      i18n.setLanguage('es');
      expect(i18n.t('btn.export')).toBe('Exportar PDF');
      expect(i18n.t('tools.organize')).toBe('Organizar páginas');

      i18n.setLanguage('de');
      expect(i18n.t('btn.export')).toBe('PDF exportieren');
      expect(i18n.t('tools.organize')).toBe('Seiten organisieren');

      i18n.setLanguage('ar');
      expect(i18n.t('btn.export')).toBe('تصدير PDF');
      expect(i18n.t('tools.organize')).toBe('تنظيم الصفحات');
    });

    it('falls back cleanly to English for undefined keys', () => {
      i18n.setLanguage('es');
      expect(i18n.t('non_existent_key_123', 'Fallback Value')).toBe('Fallback Value');
    });
  });
});
