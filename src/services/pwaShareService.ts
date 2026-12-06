/**
 * PWA Share Target, Install Prompt & Offline Status Service (Requirement D1 & Round 13 Phase 4)
 *
 * Capabilities:
 * - Web Share Target API Level 2 (POST multi-file extraction from CacheStorage with unique shareId)
 * - Platform install status tracking (Installed, Can Install, Browser Only)
 * - Calm install prompt trigger & iOS manual guidance
 * - Standalone display-mode detection
 * - Offline / online status listener and diagnostics records
 */

export type PwaInstallStatus = 'installed' | 'can-install' | 'browser-only';

export interface OfflineGroupStatus {
  total: number;
  cached: number;
  missing: number;
  missingUrls: string[];
  ready: boolean;
}

export interface OfflineStatusReport {
  hasCacheStorage: boolean;
  hasActiveCache: boolean;
  isOfflineReady: boolean;
  totalRequired: number;
  totalCached: number;
  totalMissing: number;
  groups: {
    appShell: OfflineGroupStatus;
    pdfjs: OfflineGroupStatus;
    fonts: OfflineGroupStatus;
    glyphsAndCmaps: OfflineGroupStatus;
  };
}

const FALLBACK_MANIFEST = {
  appShell: ['/', '/index.html', '/editor', '/manifest.json', '/favicon.svg'],
  pdfjs: ['/pdf.worker.min.mjs'],
  fonts: ['/fonts/fonts.css', '/fonts/inter-latin.woff2', '/fonts/bricolage-grotesque-latin.woff2'],
  glyphsAndCmaps: [
    '/standard_fonts/LiberationSans-Regular.ttf',
    '/standard_fonts/LiberationSans-Bold.ttf',
    '/standard_fonts/FoxitFixed.pfb',
    '/standard_fonts/FoxitSerif.pfb',
    '/cmaps/Identity-H.bcmap',
    '/cmaps/UniJIS-UTF16-H.bcmap',
  ],
};

export interface SharedFileItem {
  file: File;
  name: string;
  type: string;
  timestamp: number;
  shareId?: string;
}

export interface ShareEventRecord {
  timestamp: number;
  fileCount: number;
  fileNames: string[];
  success: boolean;
  error?: string;
}

class PwaShareService {
  private deferredPrompt: any = null;
  private listeners: Set<(status: PwaInstallStatus) => void> = new Set();
  private onlineListeners: Set<(isOnline: boolean) => void> = new Set();
  private lastShareEvent: ShareEventRecord | null = null;

  constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        this.deferredPrompt = e;
        this.notifyInstallListeners();
      });

      window.addEventListener('appinstalled', () => {
        this.deferredPrompt = null;
        try {
          localStorage.setItem('paperwork_pwa_installed', 'true');
        } catch {}
        this.notifyInstallListeners();
      });

      window.addEventListener('online', () => this.notifyOnlineListeners(true));
      window.addEventListener('offline', () => this.notifyOnlineListeners(false));

      try {
        const stored = localStorage.getItem('paperwork_last_share_event');
        if (stored) {
          this.lastShareEvent = JSON.parse(stored);
        }
      } catch {}
    }
  }

  /**
   * Check for files delivered via PWA Web Share Target
   */
  async checkSharedFiles(targetShareId?: string): Promise<SharedFileItem[]> {
    const hasCaches = typeof caches !== 'undefined' || (typeof window !== 'undefined' && 'caches' in window);
    if (!hasCaches) return [];

    try {
      const cache = await caches.open('paperwork-shared-files');
      const keys = await cache.keys();
      if (!keys || keys.length === 0) return [];

      const items: SharedFileItem[] = [];
      for (const req of keys) {
        const reqUrl = typeof req === 'string' ? req : (req && req.url ? req.url : '');
        // Match /shared-file/:shareId/:index or legacy /shared-file-N
        if (targetShareId && !reqUrl.includes(targetShareId)) {
          continue;
        }

        const res = await cache.match(req);
        if (res) {
          const rawName = res.headers.get('X-File-Name');
          const name = rawName ? decodeURIComponent(rawName) : 'shared_document.pdf';
          const type = res.headers.get('Content-Type') || 'application/pdf';
          const timestamp = parseInt(res.headers.get('X-Shared-Timestamp') || '0', 10) || Date.now();
          const shareId = res.headers.get('X-Share-Id') || undefined;
          const blob = await res.blob();
          const file = new File([blob], name, { type });
          items.push({ file, name, type, timestamp, shareId });

          // Non-destructive handoff: delete temporary cached copy immediately
          await cache.delete(req);
        }
      }

      if (items.length > 0) {
        const record: ShareEventRecord = {
          timestamp: Date.now(),
          fileCount: items.length,
          fileNames: items.map((i) => i.name),
          success: true,
        };
        this.recordShareEvent(record);
      }

      // Clean query params from URL if present (?shared=... or ?share-target=true)
      if (window.location.search.includes('shared=') || window.location.search.includes('share-target')) {
        const url = new URL(window.location.href);
        url.searchParams.delete('shared');
        url.searchParams.delete('share-target');
        url.searchParams.delete('share_error');
        window.history.replaceState({}, document.title, url.pathname + (url.search ? url.search : ''));
      }

      return items;
    } catch (err: any) {
      console.warn('Error checking shared files cache:', err);
      const errorRecord: ShareEventRecord = {
        timestamp: Date.now(),
        fileCount: 0,
        fileNames: [],
        success: false,
        error: err?.message || 'Cache inspection failed',
      };
      this.recordShareEvent(errorRecord);
      return [];
    }
  }

  /**
   * Record share event into local diagnostics buffer
   */
  recordShareEvent(record: ShareEventRecord): void {
    this.lastShareEvent = record;
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem('paperwork_last_share_event', JSON.stringify(record));
      } catch {}
    }
  }

  /**
   * Get the last recorded share event for diagnostics
   */
  getLastShareEvent(): ShareEventRecord | null {
    return this.lastShareEvent;
  }

  /**
   * Determine current PWA installation status
   */
  getInstallStatus(): PwaInstallStatus {
    try {
      if (typeof localStorage !== 'undefined' && localStorage.getItem('paperwork_pwa_installed') === 'true') {
        return 'installed';
      }
    } catch {}

    if (typeof window === 'undefined') return 'browser-only';

    // Check if running in standalone mode (installed PWA)
    const hasDocument = typeof document !== 'undefined';
    const isStandalone =
      (typeof window.matchMedia === 'function' && window.matchMedia('(display-mode: standalone)').matches) ||
      (window.navigator as any).standalone === true ||
      (hasDocument && document.referrer && document.referrer.includes('android-app://'));

    if (isStandalone) {
      try {
        localStorage.setItem('paperwork_pwa_installed', 'true');
      } catch {}
      return 'installed';
    }

    // If beforeinstallprompt has fired, installation is supported natively
    if (this.deferredPrompt) return 'can-install';

    return 'browser-only';
  }

  /**
   * Boolean check for standalone mode
   */
  isStandalone(): boolean {
    return this.getInstallStatus() === 'installed';
  }

  /**
   * Increment exported document count
   */
  recordSuccessfulExport(): void {
    if (typeof localStorage === 'undefined') return;
    try {
      const current = parseInt(localStorage.getItem('paperwork_export_count') || '0', 10);
      localStorage.setItem('paperwork_export_count', String(current + 1));
    } catch {}
  }

  /**
   * Get total successful exports completed on this device
   */
  getExportCount(): number {
    if (typeof localStorage === 'undefined') return 0;
    try {
      return parseInt(localStorage.getItem('paperwork_export_count') || '0', 10);
    } catch {
      return 0;
    }
  }

  /**
   * Device and platform checks
   */
  isIos(): boolean {
    if (typeof window === 'undefined') return false;
    return /iphone|ipad|ipod/.test(window.navigator.userAgent.toLowerCase());
  }

  isAndroid(): boolean {
    if (typeof window === 'undefined') return false;
    return /android/i.test(window.navigator.userAgent);
  }

  isMobile(): boolean {
    if (typeof window === 'undefined') return false;
    return (
      window.innerWidth <= 768 ||
      /android|iphone|ipad|ipod|mobile/i.test(window.navigator.userAgent)
    );
  }

  /**
   * Should a gentle install prompt be presented?
   */
  canShowInstallPrompt(force = false): boolean {
    const status = this.getInstallStatus();
    if (status === 'installed') return false;
    if (force) return true;
    // Alert immediately when browser signals native installability ('can-install'),
    // or after 2 exports for manual install guidance ('browser-only')
    if (status !== 'can-install' && this.getExportCount() < 2) return false;

    try {
      const dismissed = localStorage.getItem('paperwork_install_dismissed');
      if (dismissed) {
        const dismissedAt = parseInt(dismissed, 10);
        if (Date.now() - dismissedAt < 7 * 24 * 60 * 60 * 1000) {
          return false;
        }
      }
    } catch {}

    return true;
  }

  /**
   * Dismiss the install prompt for 7 days
   */
  dismissInstallPrompt(): void {
    try {
      localStorage.setItem('paperwork_install_dismissed', Date.now().toString());
    } catch {}
  }

  /**
   * Trigger the native browser install prompt
   */
  async promptInstall(): Promise<boolean> {
    if (!this.deferredPrompt) return false;

    try {
      this.deferredPrompt.prompt();
      const choice = await this.deferredPrompt.userChoice;
      this.deferredPrompt = null;
      if (choice.outcome === 'accepted') {
        try {
          localStorage.setItem('paperwork_pwa_installed', 'true');
        } catch {}
      }
      this.notifyInstallListeners();
      return choice.outcome === 'accepted';
    } catch (err) {
      console.warn('Install prompt failed:', err);
      return false;
    }
  }

  private async loadOfflineManifest(): Promise<typeof FALLBACK_MANIFEST> {
    try {
      if (typeof fetch !== 'undefined') {
        const res = await fetch('/offline-manifest.json');
        if (res.ok) {
          const data = await res.json();
          if (data && Array.isArray(data.appShell)) {
            return {
              appShell: data.appShell || [],
              pdfjs: data.pdfjs || [],
              fonts: data.fonts || [],
              glyphsAndCmaps: data.glyphsAndCmaps || [],
            };
          }
        }
      }
    } catch {}
    return FALLBACK_MANIFEST;
  }

  /**
   * Verify real offline cache state across all asset groups via caches.has and caches.match
   */
  async checkOfflineStatus(): Promise<OfflineStatusReport> {
    const emptyGroup = (): OfflineGroupStatus => ({
      total: 0,
      cached: 0,
      missing: 0,
      missingUrls: [],
      ready: false,
    });

    const hasCaches = typeof caches !== 'undefined' || (typeof window !== 'undefined' && 'caches' in window);
    if (!hasCaches) {
      return {
        hasCacheStorage: false,
        hasActiveCache: false,
        isOfflineReady: false,
        totalRequired: 0,
        totalCached: 0,
        totalMissing: 0,
        groups: {
          appShell: emptyGroup(),
          pdfjs: emptyGroup(),
          fonts: emptyGroup(),
          glyphsAndCmaps: emptyGroup(),
        },
      };
    }

    try {
      const manifest = await this.loadOfflineManifest();
      const cacheName = (manifest as { cacheName?: string }).cacheName || 'paperwork-v1.1.1';
      const hasActiveCache =
        typeof caches.has === 'function' ? await caches.has(cacheName) : true;

      const inspectGroup = async (urls: string[]): Promise<OfflineGroupStatus> => {
        if (!hasActiveCache) {
          return {
            total: urls.length,
            cached: 0,
            missing: urls.length,
            missingUrls: [...urls],
            ready: false,
          };
        }
        const cache = await caches.open(cacheName);
        let cached = 0;
        const missingUrls: string[] = [];
        for (const url of urls) {
          const matchFromOpen =
            typeof cache?.match === 'function'
              ? await cache.match(url, { ignoreVary: true, ignoreSearch: true })
              : null;
          const matchGlobal =
            !matchFromOpen && typeof caches.match === 'function'
              ? await caches.match(url, { ignoreVary: true, ignoreSearch: true })
              : null;
          if (matchFromOpen || matchGlobal) {
            cached++;
          } else {
            missingUrls.push(url);
          }
        }
        return {
          total: urls.length,
          cached,
          missing: missingUrls.length,
          missingUrls,
          ready: urls.length > 0 && missingUrls.length === 0,
        };
      };

      const [appShell, pdfjs, fonts, glyphsAndCmaps] = await Promise.all([
        inspectGroup(manifest.appShell),
        inspectGroup(manifest.pdfjs),
        inspectGroup(manifest.fonts),
        inspectGroup(manifest.glyphsAndCmaps),
      ]);

      const totalRequired = appShell.total + pdfjs.total + fonts.total + glyphsAndCmaps.total;
      const totalCached = appShell.cached + pdfjs.cached + fonts.cached + glyphsAndCmaps.cached;
      const totalMissing = appShell.missing + pdfjs.missing + fonts.missing + glyphsAndCmaps.missing;

      return {
        hasCacheStorage: true,
        hasActiveCache,
        isOfflineReady: hasActiveCache && totalRequired > 0 && totalMissing === 0,
        totalRequired,
        totalCached,
        totalMissing,
        groups: { appShell, pdfjs, fonts, glyphsAndCmaps },
      };
    } catch {
      return {
        hasCacheStorage: true,
        hasActiveCache: false,
        isOfflineReady: false,
        totalRequired: 0,
        totalCached: 0,
        totalMissing: 0,
        groups: {
          appShell: emptyGroup(),
          pdfjs: emptyGroup(),
          fonts: emptyGroup(),
          glyphsAndCmaps: emptyGroup(),
        },
      };
    }
  }

  /**
   * Make everything available offline (downloads all missing required assets into Cache Storage)
   */
  async makeEverythingAvailableOffline(): Promise<{
    total: number;
    cached: number;
    missing: number;
    success: boolean;
  }> {
    const hasCaches = typeof caches !== 'undefined' || (typeof window !== 'undefined' && 'caches' in window);
    if (!hasCaches) {
      return { total: 0, cached: 0, missing: 0, success: false };
    }

    try {
      const statusBefore = await this.checkOfflineStatus();
      const allMissing = [
        ...statusBefore.groups.appShell.missingUrls,
        ...statusBefore.groups.pdfjs.missingUrls,
        ...statusBefore.groups.fonts.missingUrls,
        ...statusBefore.groups.glyphsAndCmaps.missingUrls,
      ];

      const manifest = await this.loadOfflineManifest();
      const targets =
        allMissing.length > 0
          ? allMissing
          : [
              ...manifest.appShell,
              ...manifest.pdfjs,
              ...manifest.fonts,
              ...manifest.glyphsAndCmaps,
            ];

      const cache = await caches.open('paperwork-v1.1.1');
      const canPutViaFetch =
        typeof cache.put === 'function' &&
        typeof window !== 'undefined' &&
        typeof window.location?.origin === 'string' &&
        window.location.origin.startsWith('http');

      let directCachedCount = 0;
      const BATCH_SIZE = 16;
      for (let i = 0; i < targets.length; i += BATCH_SIZE) {
        const batch = targets.slice(i, i + BATCH_SIZE);
        await Promise.allSettled(
          batch.map(async (url) => {
            try {
              if (canPutViaFetch) {
                const absUrl = new URL(url, window.location.origin).toString();
                const res = await fetch(new Request(absUrl, { cache: 'reload' }));
                if (res && res.ok) {
                  await cache.put(url, res);
                  directCachedCount++;
                }
              } else if (typeof cache.add === 'function') {
                await cache.add(url);
                directCachedCount++;
              }
            } catch (e) {
              console.warn(`Offline cache failed for ${url}:`, e);
            }
          })
        );
      }

      if (typeof cache.match === 'function') {
        const statusAfter = await this.checkOfflineStatus();
        return {
          total: statusAfter.totalRequired,
          cached: statusAfter.totalCached,
          missing: statusAfter.totalMissing,
          success: statusAfter.isOfflineReady,
        };
      }

      return {
        total: targets.length,
        cached: directCachedCount,
        missing: Math.max(0, targets.length - directCachedCount),
        success: directCachedCount > 0,
      };
    } catch {
      return { total: 0, cached: 0, missing: 0, success: false };
    }
  }

  /**
   * Network connection state
   */
  isOnline(): boolean {
    if (typeof navigator === 'undefined' || typeof navigator.onLine !== 'boolean') {
      return true;
    }
    return navigator.onLine;
  }

  subscribeInstallStatus(listener: (status: PwaInstallStatus) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  subscribeOnlineStatus(listener: (isOnline: boolean) => void): () => void {
    this.onlineListeners.add(listener);
    return () => this.onlineListeners.delete(listener);
  }

  private notifyInstallListeners(): void {
    const status = this.getInstallStatus();
    this.listeners.forEach((fn) => fn(status));
  }

  private notifyOnlineListeners(isOnline: boolean): void {
    this.onlineListeners.forEach((fn) => fn(isOnline));
  }
}

export const pwaShareService = new PwaShareService();
