/**
 * Privacy-First Recent Files & Version History Service (Requirement D2)
 *
 * Architecture:
 * - OFF by default for strict privacy.
 * - Stored in client-side IndexedDB ('paperwork_privacy_db').
 * - 7-day auto-purge on all historical items.
 * - One-click clear with immediate zero-trace deletion.
 * - In-session version snapshots with instant rollback.
 */

import { storageManager } from './storageManager';

export interface RecentFileItem {
  id: string;
  name: string;
  pageCount: number;
  sizeBytes: number;
  timestamp: number;
  thumbnailDataUrl?: string;
  hasStoredData: boolean;
}

export interface VersionSnapshot {
  id: string;
  timestamp: number;
  action: string;
  pageCount: number;
  sizeBytes: number;
  pdfBytes?: Uint8Array;
}

const DB_NAME = 'paperwork_privacy_db';
const DB_VERSION = 1;
const RECENT_STORE = 'recent_files';
const MAX_RECENT_ITEMS = 12;
const AUTO_PURGE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

class RecentFilesService {
  private dbPromise: Promise<IDBDatabase> | null = null;
  private sessionVersions: VersionSnapshot[] = [];

  private getDb(): Promise<IDBDatabase> {
    if (this.dbPromise) return this.dbPromise;

    if (typeof window === 'undefined' || !window.indexedDB) {
      return Promise.reject(new Error('IndexedDB not supported'));
    }

    this.dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (e: any) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(RECENT_STORE)) {
          const store = db.createObjectStore(RECENT_STORE, { keyPath: 'id' });
          store.createIndex('timestamp', 'timestamp', { unique: false });
        }
      };

      request.onsuccess = (e: any) => {
        resolve(e.target.result);
      };

      request.onerror = (e: any) => {
        reject(e.target.error);
      };
    });

    return this.dbPromise;
  }

  /**
   * Add a file to Recent Files if user has explicitly enabled it
   */
  async recordRecentFile(file: {
    name: string;
    pageCount: number;
    sizeBytes: number;
    thumbnailDataUrl?: string;
    pdfBytes?: Uint8Array;
  }): Promise<void> {
    if (!storageManager.isRecentFilesEnabled()) {
      return; // Privacy gate: disabled by default
    }

    try {
      const db = await this.getDb();
      await this.purgeExpired(db);

      const id = `rec_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      const item = {
        id,
        name: file.name,
        pageCount: file.pageCount,
        sizeBytes: file.sizeBytes,
        timestamp: Date.now(),
        thumbnailDataUrl: file.thumbnailDataUrl,
        blob: file.pdfBytes ? new Blob([file.pdfBytes as any], { type: 'application/pdf' }) : undefined,
        hasStoredData: !!file.pdfBytes,
      };

      const tx = db.transaction(RECENT_STORE, 'readwrite');
      const store = tx.objectStore(RECENT_STORE);
      store.put(item);

      await new Promise<void>((resolve, reject) => {
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch (err) {
      console.warn('Failed to record recent file:', err);
    }
  }

  /**
   * Retrieve list of non-expired recent files (metadata only)
   */
  async getRecentFiles(): Promise<RecentFileItem[]> {
    if (!storageManager.isRecentFilesEnabled()) {
      return [];
    }

    try {
      const db = await this.getDb();
      await this.purgeExpired(db);

      const tx = db.transaction(RECENT_STORE, 'readonly');
      const store = tx.objectStore(RECENT_STORE);
      const index = store.index('timestamp');

      const items: RecentFileItem[] = [];

      return new Promise<RecentFileItem[]>((resolve) => {
        const cursorRequest = index.openCursor(null, 'prev'); // Latest first
        cursorRequest.onsuccess = (e: any) => {
          const cursor = e.target.result;
          if (cursor && items.length < MAX_RECENT_ITEMS) {
            const val = cursor.value;
            items.push({
              id: val.id,
              name: val.name,
              pageCount: val.pageCount,
              sizeBytes: val.sizeBytes,
              timestamp: val.timestamp,
              thumbnailDataUrl: val.thumbnailDataUrl,
              hasStoredData: !!val.blob,
            });
            cursor.continue();
          } else {
            resolve(items);
          }
        };
        cursorRequest.onerror = () => resolve([]);
      });
    } catch {
      return [];
    }
  }

  /**
   * Load the stored PDF blob for a recent file
   */
  async getRecentFileBlob(id: string): Promise<Blob | null> {
    if (!storageManager.isRecentFilesEnabled()) return null;

    try {
      const db = await this.getDb();
      const tx = db.transaction(RECENT_STORE, 'readonly');
      const store = tx.objectStore(RECENT_STORE);

      return new Promise<Blob | null>((resolve) => {
        const req = store.get(id);
        req.onsuccess = () => {
          if (req.result && req.result.blob) {
            resolve(req.result.blob);
          } else {
            resolve(null);
          }
        };
        req.onerror = () => resolve(null);
      });
    } catch {
      return null;
    }
  }

  /**
   * Delete a single recent file
   */
  async removeRecentFile(id: string): Promise<void> {
    try {
      const db = await this.getDb();
      const tx = db.transaction(RECENT_STORE, 'readwrite');
      tx.objectStore(RECENT_STORE).delete(id);
    } catch {}
  }

  /**
   * Rename a recent file record in IndexedDB (Round 13, Requirement 3.1)
   */
  async renameRecentFile(id: string, newName: string): Promise<boolean> {
    try {
      const db = await this.getDb();
      return new Promise<boolean>((resolve) => {
        const tx = db.transaction(RECENT_STORE, 'readwrite');
        const store = tx.objectStore(RECENT_STORE);
        const req = store.get(id);
        req.onsuccess = () => {
          if (req.result) {
            const updated = { ...req.result, name: newName };
            store.put(updated);
            resolve(true);
          } else {
            resolve(false);
          }
        };
        req.onerror = () => resolve(false);
      });
    } catch {
      return false;
    }
  }

  /**
   * One-click clear of ALL recent files (instant zero trace)
   */
  async clearAllRecentFiles(): Promise<void> {
    try {
      const db = await this.getDb();
      const tx = db.transaction(RECENT_STORE, 'readwrite');
      tx.objectStore(RECENT_STORE).clear();
    } catch {}
  }

  /**
   * Purge records older than 7 days
   */
  private async purgeExpired(db: IDBDatabase): Promise<void> {
    const cutoff = Date.now() - AUTO_PURGE_MS;
    const tx = db.transaction(RECENT_STORE, 'readwrite');
    const store = tx.objectStore(RECENT_STORE);
    const index = store.index('timestamp');

    const range = IDBKeyRange.upperBound(cutoff);
    const req = index.openCursor(range);
    req.onsuccess = (e: any) => {
      const cursor = e.target.result;
      if (cursor) {
        cursor.delete();
        cursor.continue();
      }
    };
  }

  // ==========================================
  // In-Session Version History
  // ==========================================

  recordVersionSnapshot(action: string, pageCount: number, pdfBytes: Uint8Array): void {
    if (!storageManager.isVersionHistoryEnabled()) return;

    const snapshot: VersionSnapshot = {
      id: `ver_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      timestamp: Date.now(),
      action,
      pageCount,
      sizeBytes: pdfBytes.byteLength,
      pdfBytes,
    };

    // Keep up to 10 latest snapshots per session
    this.sessionVersions.unshift(snapshot);
    if (this.sessionVersions.length > 10) {
      this.sessionVersions.pop();
    }
  }

  getSessionVersions(): Omit<VersionSnapshot, 'pdfBytes'>[] {
    return this.sessionVersions.map(({ id, timestamp, action, pageCount, sizeBytes }) => ({
      id,
      timestamp,
      action,
      pageCount,
      sizeBytes,
    }));
  }

  getVersionBytes(id: string): Uint8Array | null {
    const v = this.sessionVersions.find((item) => item.id === id);
    return v && v.pdfBytes ? v.pdfBytes : null;
  }

  clearSessionVersions(): void {
    this.sessionVersions = [];
  }
}

export const recentFilesService = new RecentFilesService();
