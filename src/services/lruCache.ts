/**
 * Bounded LRU Cache with byte-based eviction (Requirement A.3).
 * Automatically releases GPU memory, closes ImageBitmaps, and cleans up PDF.js page proxies.
 */

export interface CacheEntry<T> {
  value: T;
  byteSize: number;
  lastAccessed: number;
  onEvict?: (val: T) => void;
}

export class BoundedLRUCache<T> {
  private map = new Map<string, CacheEntry<T>>();
  private currentBytes = 0;
  private maxBytes: number;
  private name: string;

  constructor(name: string, maxBytes: number) {
    this.name = name;
    this.maxBytes = maxBytes;
  }

  public setMaxBytes(bytes: number) {
    this.maxBytes = bytes;
    this.evictToLimit();
  }

  public getMaxBytes(): number {
    return this.maxBytes;
  }

  public getTotalBytes(): number {
    return this.currentBytes;
  }

  public getCount(): number {
    return this.map.size;
  }

  public has(key: string): boolean {
    return this.map.has(key);
  }

  public get(key: string): T | undefined {
    const entry = this.map.get(key);
    if (!entry) return undefined;

    // Refresh LRU position
    entry.lastAccessed = performance.now();
    this.map.delete(key);
    this.map.set(key, entry);
    return entry.value;
  }

  public set(key: string, value: T, byteSize: number, onEvict?: (val: T) => void): void {
    // If key exists, delete first to accurately account for size
    if (this.map.has(key)) {
      this.delete(key);
    }

    const entry: CacheEntry<T> = {
      value,
      byteSize: Math.max(byteSize, 1024), // min 1KB
      lastAccessed: performance.now(),
      onEvict,
    };

    this.map.set(key, entry);
    this.currentBytes += entry.byteSize;
    this.evictToLimit();
  }

  public delete(key: string): boolean {
    const entry = this.map.get(key);
    if (!entry) return false;

    this.map.delete(key);
    this.currentBytes -= entry.byteSize;
    if (entry.onEvict) {
      try {
        entry.onEvict(entry.value);
      } catch (err) {
        console.warn(`[LRU ${this.name}] Eviction callback error:`, err);
      }
    }
    return true;
  }

  public clear(): void {
    for (const [_, entry] of this.map) {
      if (entry.onEvict) {
        try {
          entry.onEvict(entry.value);
        } catch {}
      }
    }
    this.map.clear();
    this.currentBytes = 0;
  }

  private evictToLimit(): void {
    if (this.currentBytes <= this.maxBytes) return;

    // Map iteration order is insertion / update order -> oldest is first
    const iterator = this.map.entries();
    while (this.currentBytes > this.maxBytes && this.map.size > 0) {
      const next = iterator.next();
      if (next.done) break;

      const [oldestKey, entry] = next.value;
      this.map.delete(oldestKey);
      this.currentBytes -= entry.byteSize;

      if (entry.onEvict) {
        try {
          entry.onEvict(entry.value);
        } catch (err) {
          console.warn(`[LRU ${this.name}] Eviction error:`, err);
        }
      }
    }
  }
}

import { deviceTierService } from './deviceTier';

// Device memory detection for tuning cache ceilings (Item 3 & 14 & Round 13 Phase 5)
const isMobileDevice =
  typeof window !== 'undefined' &&
  (window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768);

const isLowMemory =
  typeof navigator !== 'undefined' &&
  'deviceMemory' in navigator &&
  (navigator as any).deviceMemory <= 4;

const isLite = typeof window !== 'undefined' && deviceTierService.isLiteMode();

export const THUMBNAIL_CACHE_LIMIT = isLite ? 15 * 1024 * 1024 : (isLowMemory || isMobileDevice ? 25 * 1024 * 1024 : 40 * 1024 * 1024);
export const MAIN_PAGE_CACHE_LIMIT = isLite ? 30 * 1024 * 1024 : (isLowMemory || isMobileDevice ? 60 * 1024 * 1024 : 120 * 1024 * 1024);

export interface RenderedThumbnail {
  dataUrl?: string;
  bitmap?: ImageBitmap;
  width: number;
  height: number;
}

export interface RenderedMainPage {
  canvas?: HTMLCanvasElement;
  bitmap?: ImageBitmap;
  width: number;
  height: number;
  cssWidth: number;
  cssHeight: number;
}

export const thumbnailCache = new BoundedLRUCache<RenderedThumbnail>(
  'Thumbnails',
  THUMBNAIL_CACHE_LIMIT
);

export const mainPageCache = new BoundedLRUCache<RenderedMainPage>(
  'MainPages',
  MAIN_PAGE_CACHE_LIMIT
);

/**
 * Helper to safely release canvas backing store memory.
 */
export function releaseCanvas(canvas: HTMLCanvasElement | null | undefined): void {
  if (!canvas) return;
  try {
    const ctx = canvas.getContext('2d');
    if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    canvas.width = 0;
    canvas.height = 0;
  } catch {}
}

/**
 * Helper to safely release ImageBitmap.
 */
export function releaseBitmap(bitmap: ImageBitmap | null | undefined): void {
  if (!bitmap) return;
  try {
    if (typeof bitmap.close === 'function') {
      bitmap.close();
    }
  } catch {}
}
