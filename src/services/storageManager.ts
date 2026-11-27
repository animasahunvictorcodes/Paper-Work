/**
 * Storage & Local Data Manager (Requirement 0.5 & D2)
 *
 * Manages:
 * - Installed OCR language models (size, remove, cache)
 * - Recent files preference (on/off, clear)
 * - Version history preference (on/off, clear)
 * - Storage usage measurement via navigator.storage.estimate()
 * - Clean deletion of local caches
 */

export interface OcrLanguageInfo {
  code: string;
  name: string;
  sizeBytes: number;
  isInstalled: boolean;
  isRemovable: boolean;
}

export interface StorageEstimateInfo {
  usageBytes: number;
  quotaBytes: number;
  percentUsed: number;
}

const DEFAULT_OCR_LANGUAGES: OcrLanguageInfo[] = [
  {
    code: 'eng',
    name: 'English (Fast)',
    sizeBytes: 4_100_000,
    isInstalled: true,
    isRemovable: false, // Default bundled language
  },
  {
    code: 'spa',
    name: 'Spanish',
    sizeBytes: 3_800_000,
    isInstalled: false,
    isRemovable: true,
  },
  {
    code: 'fra',
    name: 'French',
    sizeBytes: 3_900_000,
    isInstalled: false,
    isRemovable: true,
  },
  {
    code: 'deu',
    name: 'German',
    sizeBytes: 4_050_000,
    isInstalled: false,
    isRemovable: true,
  },
];

class StorageManagerService {
  /**
   * Get installed & available OCR language models
   */
  getOcrLanguages(): OcrLanguageInfo[] {
    try {
      const stored = localStorage.getItem('paperwork_ocr_languages');
      if (stored) {
        const parsed = JSON.parse(stored);
        return DEFAULT_OCR_LANGUAGES.map((lang) => ({
          ...lang,
          isInstalled: parsed.includes(lang.code) || !lang.isRemovable,
        }));
      }
    } catch {}
    return DEFAULT_OCR_LANGUAGES;
  }

  /**
   * Install or remove OCR language
   */
  setOcrLanguageInstalled(code: string, installed: boolean): void {
    try {
      const current = this.getOcrLanguages();
      const target = current.find((l) => l.code === code);
      if (!target || !target.isRemovable) return;

      const installedCodes = current
        .filter((l) => (l.code === code ? installed : l.isInstalled))
        .map((l) => l.code);

      localStorage.setItem('paperwork_ocr_languages', JSON.stringify(installedCodes));
    } catch {}
  }

  /**
   * Recent Files preference (OFF by default for privacy, Requirement D2)
   */
  isRecentFilesEnabled(): boolean {
    try {
      return localStorage.getItem('paperwork_recent_files_enabled') === 'true';
    } catch {
      return false;
    }
  }

  setRecentFilesEnabled(enabled: boolean): void {
    try {
      localStorage.setItem('paperwork_recent_files_enabled', String(enabled));
      if (!enabled) {
        localStorage.removeItem('paperwork_recent_files');
      }
    } catch {}
  }

  /**
   * Version History preference (OFF by default for privacy, Requirement D2)
   */
  isVersionHistoryEnabled(): boolean {
    try {
      return localStorage.getItem('paperwork_version_history_enabled') === 'true';
    } catch {
      return false;
    }
  }

  setVersionHistoryEnabled(enabled: boolean): void {
    try {
      localStorage.setItem('paperwork_version_history_enabled', String(enabled));
      if (!enabled) {
        localStorage.removeItem('paperwork_version_history');
      }
    } catch {}
  }

  /**
   * Query device storage usage and quota
   */
  async getStorageEstimate(): Promise<StorageEstimateInfo> {
    if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
      try {
        const est = await navigator.storage.estimate();
        const usageBytes = est.usage || 0;
        const quotaBytes = est.quota || 1;
        return {
          usageBytes,
          quotaBytes,
          percentUsed: Math.min(100, Math.round((usageBytes / quotaBytes) * 100)),
        };
      } catch {}
    }

    // Fallback: estimate based on localStorage size
    let localUsage = 0;
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k) {
          localUsage += k.length + (localStorage.getItem(k)?.length || 0);
        }
      }
    } catch {}

    return {
      usageBytes: localUsage * 2, // UTF-16 approximation
      quotaBytes: 50_000_000,
      percentUsed: Math.round(((localUsage * 2) / 50_000_000) * 100),
    };
  }

  formatBytes(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
}

export const storageManager = new StorageManagerService();
