import { get, set, del, clear } from 'idb-keyval';
import {
  PageItem,
  Annotation,
  WatermarkConfig,
  PageNumberConfig,
} from '../store/editorStore';

const AUTOSAVE_EDITS_KEY = 'paperwork_autosave_edits';
const AUTOSAVE_TEMP_KEY = 'paperwork_autosave_temp';
const AUTOSAVE_ORIGINAL_PREFIX = 'paperwork_orig_';
const SAVED_SIGNATURES_KEY = 'paperwork_saved_signatures';
export const CURRENT_SCHEMA_VERSION = 1;

export interface SavedEditsLog {
  schemaVersion: number;
  timestamp: number;
  docId: string;
  fileName: string;
  pageCount: number;
  pages: PageItem[];
  annotations: Record<number, Annotation[]>;
  redactions: Record<number, { id: string; x: number; y: number; width: number; height: number }[]>;
  watermark: WatermarkConfig;
  pageNumbers: PageNumberConfig;
  formFieldValues: Record<string, string | boolean>;
}

export interface SavedSession {
  schemaVersion: number;
  timestamp: number;
  fileName: string;
  pdfBytes: Uint8Array;
  sourceDocs: Record<string, Uint8Array>;
  pages: PageItem[];
  annotations: Record<number, Annotation[]>;
  redactions: Record<number, { id: string; x: number; y: number; width: number; height: number }[]>;
  watermark: WatermarkConfig;
  pageNumbers: PageNumberConfig;
  formFieldValues: Record<string, string | boolean>;
}

/**
 * P1.6: Request persistent storage to prevent automatic browser evictions.
 */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.persist) {
      const isPersisted = await navigator.storage.persist();
      return isPersisted;
    }
  } catch {}
  return false;
}

/**
 * P1.6: Detect if running on Safari / WebKit where ITP can purge storage after 7 days of inactivity.
 */
export function isSafariStoragePurgeRisk(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  const isSafari = /Safari/.test(ua) && !/Chrome|Chromium|Edg|CriOS/.test(ua);
  const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  return isSafari || isIOS;
}

/**
 * Check browser storage estimate.
 * Returns false if quota is too tight or unavailable.
 */
export async function checkStorageAvailable(requiredBytes: number): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.estimate) {
      const estimate = await navigator.storage.estimate();
      const quota = estimate.quota || 0;
      const usage = estimate.usage || 0;
      const remaining = quota - usage;
      // Require at least 2x the file size plus 10MB safety margin
      if (remaining < requiredBytes * 2 + 10 * 1024 * 1024) {
        return false;
      }
    }
    return true;
  } catch {
    return true;
  }
}

/**
 * Save original document bytes once per session (Item 11).
 */
export async function saveOriginalDocument(docId: string, bytes: Uint8Array): Promise<boolean> {
  try {
    // If file is very large (> 60MB), check storage quota first
    if (bytes.byteLength > 60 * 1024 * 1024) {
      const canFit = await checkStorageAvailable(bytes.byteLength);
      if (!canFit) return false;
    }
    await set(`${AUTOSAVE_ORIGINAL_PREFIX}${docId}`, bytes);
    return true;
  } catch (err) {
    console.warn('Saving original document to IndexedDB failed:', err);
    return false;
  }
}

/**
 * Save operations log with crash-safe two-phase commit (P1.6).
 * Writes to a temporary record first, commits to primary, and cleans up temporary.
 */
export async function saveEditsLog(log: Omit<SavedEditsLog, 'schemaVersion'>): Promise<void> {
  try {
    const versionedLog: SavedEditsLog = {
      ...log,
      schemaVersion: CURRENT_SCHEMA_VERSION,
    };

    // Phase 1: Write to temporary record
    await set(AUTOSAVE_TEMP_KEY, versionedLog);

    // Phase 2: Commit to primary key
    await set(AUTOSAVE_EDITS_KEY, versionedLog);

    // Phase 3: Remove temporary record
    await del(AUTOSAVE_TEMP_KEY);
  } catch (err) {
    console.warn('Saving edits log to IndexedDB failed:', err);
  }
}

/**
 * Restore complete session from original bytes + operations log with schema version guard.
 */
export async function loadSessionFromIndexedDB(): Promise<SavedSession | null> {
  try {
    // Check primary record first, fallback to temp if crash happened mid-commit
    let edits = await get<SavedEditsLog>(AUTOSAVE_EDITS_KEY);
    if (!edits) {
      edits = await get<SavedEditsLog>(AUTOSAVE_TEMP_KEY);
    }
    if (!edits || !edits.docId) return null;

    // Discard incompatible schema versions safely
    if (edits.schemaVersion !== CURRENT_SCHEMA_VERSION && edits.schemaVersion !== undefined) {
      console.warn(`[Autosave] Incompatible schema version ${edits.schemaVersion}, discarding safely.`);
      await clearIndexedDBSession();
      return null;
    }

    const originalBytes = await get<Uint8Array>(`${AUTOSAVE_ORIGINAL_PREFIX}${edits.docId}`);
    if (!originalBytes) return null;

    return {
      schemaVersion: CURRENT_SCHEMA_VERSION,
      timestamp: edits.timestamp,
      fileName: edits.fileName,
      pdfBytes: originalBytes,
      sourceDocs: { [edits.docId]: originalBytes },
      pages: edits.pages,
      annotations: edits.annotations || {},
      redactions: edits.redactions || {},
      watermark: edits.watermark,
      pageNumbers: edits.pageNumbers,
      formFieldValues: edits.formFieldValues || {},
    };
  } catch (err) {
    console.warn('Loading autosave session failed:', err);
    return null;
  }
}

/**
 * Clears active autosave session and its original document bytes.
 */
export async function clearIndexedDBSession(): Promise<void> {
  try {
    const edits = await get<SavedEditsLog>(AUTOSAVE_EDITS_KEY);
    if (edits?.docId) {
      await del(`${AUTOSAVE_ORIGINAL_PREFIX}${edits.docId}`);
    }
    await del(AUTOSAVE_EDITS_KEY);
  } catch (err) {
    console.warn('Clearing autosave failed:', err);
  }
}

export async function loadSavedSignatures(): Promise<string[]> {
  try {
    const stored = await get<string[]>(SAVED_SIGNATURES_KEY);
    return Array.isArray(stored) ? stored.filter((s) => typeof s === 'string') : [];
  } catch {
    return [];
  }
}

export async function persistSavedSignatures(signatures: string[]): Promise<void> {
  try {
    await set(SAVED_SIGNATURES_KEY, signatures);
  } catch {
    // Non-fatal if storage unavailable
  }
}

export async function clearAllLocalData(): Promise<void> {
  try {
    await clear();
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem('pw_saved_signatures');
    }
  } catch (err) {
    console.warn('Clear all local data failed:', err);
  }
}
