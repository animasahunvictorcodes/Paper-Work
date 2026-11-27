import { describe, it, expect, beforeEach, vi } from 'vitest';
import { useEditorStore, PageItem } from '../store/editorStore';
import { parsePageRange } from '../utils/pageRange';
import {
  normalizeRotation,
  rotateNormalizedRect,
  toPdfCropBox,
} from '../utils/geometry';
import {
  BoundedLRUCache,
  releaseCanvas,
  releaseBitmap,
} from '../services/lruCache';
import { renderScheduler } from '../services/renderScheduler';

describe('Editor Test Suite (Item 37)', () => {
  // 1. Page-Order Model
  describe('Page-Order Model (Reorder, Duplicate, Delete, Rotate)', () => {
    beforeEach(() => {
      // Initialize a clean 5-page document in store
      const dummyBytes = new Uint8Array([1, 2, 3]);
      useEditorStore.getState().setDocument('test.pdf', dummyBytes, 5);
    });

    it('reorders pages correctly and maintains current page tracking', () => {
      const store = useEditorStore.getState();
      const initialIds = store.pages.map((p) => p.id);
      expect(initialIds).toHaveLength(5);

      // Reorder page 0 to position 3
      store.reorderPages(0, 3);
      const afterReorder = useEditorStore.getState().pages.map((p) => p.id);
      expect(afterReorder[3]).toBe(initialIds[0]);
      expect(afterReorder[0]).toBe(initialIds[1]);
      expect(afterReorder[1]).toBe(initialIds[2]);
      expect(afterReorder[2]).toBe(initialIds[3]);
      expect(afterReorder[4]).toBe(initialIds[4]);

      // Move last page to first
      useEditorStore.getState().reorderPages(4, 0);
      const afterMoveToFirst = useEditorStore.getState().pages.map((p) => p.id);
      expect(afterMoveToFirst[0]).toBe(initialIds[4]);
    });

    it('duplicates single and batch pages with unique IDs', () => {
      const store = useEditorStore.getState();
      const origCount = store.pages.length;

      // Duplicate page at index 1
      store.duplicatePage(1);
      const pagesAfterDup = useEditorStore.getState().pages;
      expect(pagesAfterDup).toHaveLength(origCount + 1);
      expect(pagesAfterDup[2].sourcePageIndex).toBe(pagesAfterDup[1].sourcePageIndex);
      expect(pagesAfterDup[2].id).toContain('dup');

      // Batch duplicate pages 0 and 2
      useEditorStore.getState().setSelectedPageIndices([0, 2]);
      useEditorStore.getState().batchDuplicateSelected();
      const pagesAfterBatchDup = useEditorStore.getState().pages;
      expect(pagesAfterBatchDup).toHaveLength(origCount + 1 + 2);
    });

    it('deletes pages correctly and protects the last remaining page', () => {
      const store = useEditorStore.getState();
      expect(store.pages).toHaveLength(5);

      // Delete page 2
      store.deletePage(2);
      expect(useEditorStore.getState().pages).toHaveLength(4);

      // Batch delete
      useEditorStore.getState().setSelectedPageIndices([0, 1]);
      useEditorStore.getState().batchDeleteSelected();
      expect(useEditorStore.getState().pages).toHaveLength(2);

      // Delete until 1 page left
      useEditorStore.getState().deletePage(0);
      expect(useEditorStore.getState().pages).toHaveLength(1);

      // Attempt to delete the last page: must be prevented
      useEditorStore.getState().deletePage(0);
      expect(useEditorStore.getState().pages).toHaveLength(1);
    });

    it('rotates single, batch, and all pages with 0-360 degree normalization', () => {
      const store = useEditorStore.getState();
      expect(store.pages[0].rotation).toBe(0);

      // Rotate single page +90
      store.rotatePage(0, 90);
      expect(useEditorStore.getState().pages[0].rotation).toBe(90);

      // Rotate single page +270 (should normalize to 0)
      useEditorStore.getState().rotatePage(0, 270);
      expect(useEditorStore.getState().pages[0].rotation).toBe(0);

      // Rotate with negative delta -90 (should normalize to 270)
      useEditorStore.getState().rotatePage(0, -90);
      expect(useEditorStore.getState().pages[0].rotation).toBe(270);

      // Batch rotate selected
      useEditorStore.getState().setSelectedPageIndices([1, 2]);
      useEditorStore.getState().batchRotateSelected(90);
      const pages = useEditorStore.getState().pages;
      expect(pages[1].rotation).toBe(90);
      expect(pages[2].rotation).toBe(90);

      // Rotate all pages
      useEditorStore.getState().rotateAllPages(180);
      const allPages = useEditorStore.getState().pages;
      expect(allPages[0].rotation).toBe(90); // (270 + 180) % 360 = 90
      expect(allPages[1].rotation).toBe(270); // (90 + 180) % 360 = 270
    });
  });

  // 2. Range Parser
  describe('Range Parser', () => {
    it('parses composite ranges "1-3, 5, 8-10" correctly', () => {
      const res = parsePageRange('1-3, 5, 8-10', 10);
      expect(res.valid).toBe(true);
      expect(res.pages).toEqual([1, 2, 3, 5, 8, 9, 10]);
      expect(res.zeroIndexedPages).toEqual([0, 1, 2, 4, 7, 8, 9]);
    });

    it('handles extra whitespace and deduplicates overlaps', () => {
      const res = parsePageRange('  2 - 4 ,  3 , 1  ', 5);
      expect(res.valid).toBe(true);
      expect(res.pages).toEqual([1, 2, 3, 4]);
    });

    it('returns error for out-of-bounds page numbers', () => {
      const res = parsePageRange('1-3, 12', 10);
      expect(res.valid).toBe(false);
      expect(res.error).toMatch(/out of bounds/i);
    });

    it('returns error for inverted range e.g. "5-2"', () => {
      const res = parsePageRange('5-2', 10);
      expect(res.valid).toBe(false);
      expect(res.error).toMatch(/out of bounds|invalid/i);
    });

    it('returns error for invalid non-numeric tokens', () => {
      const res = parsePageRange('1, abc, 3', 10);
      expect(res.valid).toBe(false);
      expect(res.error).toBeDefined();
    });

    it('handles empty input gracefully', () => {
      const res = parsePageRange('   ', 10);
      expect(res.valid).toBe(false);
      expect(res.error).toBeDefined();
    });
  });

  // 3. Coordinate Transforms & Geometry
  describe('Coordinate Transforms & Geometry', () => {
    it('normalizes rotation angles correctly', () => {
      expect(normalizeRotation(0)).toBe(0);
      expect(normalizeRotation(90)).toBe(90);
      expect(normalizeRotation(360)).toBe(0);
      expect(normalizeRotation(450)).toBe(90);
      expect(normalizeRotation(0, -90)).toBe(270);
      expect(normalizeRotation(180, 180)).toBe(0);
    });

    it('transforms normalized rectangles across all 4 cardinal rotations', () => {
      const rect = { x: 0.1, y: 0.2, width: 0.3, height: 0.4 };

      // 0 deg
      const rot0 = rotateNormalizedRect(rect, 0);
      expect(rot0).toEqual(rect);

      // 90 deg clockwise
      const rot90 = rotateNormalizedRect(rect, 90);
      expect(rot90.x).toBeCloseTo(1 - 0.2 - 0.4); // 0.4
      expect(rot90.y).toBeCloseTo(0.1);
      expect(rot90.width).toBeCloseTo(0.4);
      expect(rot90.height).toBeCloseTo(0.3);

      // 180 deg
      const rot180 = rotateNormalizedRect(rect, 180);
      expect(rot180.x).toBeCloseTo(1 - 0.1 - 0.3); // 0.6
      expect(rot180.y).toBeCloseTo(1 - 0.2 - 0.4); // 0.4

      // 270 deg
      const rot270 = rotateNormalizedRect(rect, 270);
      expect(rot270.x).toBeCloseTo(0.2);
      expect(rot270.y).toBeCloseTo(1 - 0.1 - 0.3); // 0.6
    });

    it('converts normalized crop rect to PDF point crop box with clamping', () => {
      const crop = { x: 0.1, y: 0.2, width: 0.5, height: 0.6 };
      const pageSize = { width: 612, height: 792 }; // Letter

      const cropBox = toPdfCropBox(crop, pageSize);
      expect(cropBox.x).toBeCloseTo(61.2);
      expect(cropBox.y).toBeCloseTo(158.4);
      expect(cropBox.width).toBeCloseTo(306);
      expect(cropBox.height).toBeCloseTo(475.2);

      // Test clamping of overflow coordinates
      const overflowCrop = { x: -0.1, y: 0.5, width: 0.8, height: 0.8 };
      const clampedBox = toPdfCropBox(overflowCrop, pageSize);
      expect(clampedBox.x).toBe(0);
      expect(clampedBox.width).toBeCloseTo(0.8 * 612);
      expect(clampedBox.height).toBeCloseTo(0.5 * 792); // clamped by 1 - y
    });
  });

  // 4. LRU Cache Eviction Logic
  describe('Bounded LRU Cache & Memory Cleanup', () => {
    it('evicts oldest unaccessed entry when byte limit is exceeded', () => {
      const cache = new BoundedLRUCache<string>('TestLRU', 10000);
      const evictSpyA = vi.fn();
      const evictSpyB = vi.fn();

      // Add entry A: 4000 bytes
      cache.set('A', 'valA', 4000, evictSpyA);
      expect(cache.getCount()).toBe(1);
      expect(cache.getTotalBytes()).toBe(4000);

      // Add entry B: 4000 bytes
      cache.set('B', 'valB', 4000, evictSpyB);
      expect(cache.getCount()).toBe(2);
      expect(cache.getTotalBytes()).toBe(8000);

      // Add entry C: 4000 bytes -> exceeds 10000 limit, should evict A
      cache.set('C', 'valC', 4000);
      expect(cache.getCount()).toBe(2);
      expect(cache.has('A')).toBe(false);
      expect(cache.has('B')).toBe(true);
      expect(cache.has('C')).toBe(true);
      expect(evictSpyA).toHaveBeenCalledWith('valA');
      expect(evictSpyB).not.toHaveBeenCalled();
    });

    it('refreshes entry LRU status on get()', () => {
      const cache = new BoundedLRUCache<string>('TestLRU', 10000);
      cache.set('A', 'valA', 4000);
      cache.set('B', 'valB', 4000);

      // Access A -> A is now newest, B becomes oldest
      cache.get('A');

      // Add C: 4000 bytes -> should evict B instead of A!
      cache.set('C', 'valC', 4000);
      expect(cache.has('A')).toBe(true);
      expect(cache.has('B')).toBe(false);
      expect(cache.has('C')).toBe(true);
    });

    it('safely releases canvas and image bitmap without throwing', () => {
      expect(() => releaseCanvas(null)).not.toThrow();
      expect(() => releaseBitmap(null)).not.toThrow();

      const mockBitmap = {
        close: vi.fn(),
      } as unknown as ImageBitmap;
      releaseBitmap(mockBitmap);
      expect(mockBitmap.close).toHaveBeenCalled();
    });
  });

  // 5. Render Scheduler Priority Queue
  describe('Render Scheduler', () => {
    it('executes high priority tasks before low priority tasks', async () => {
      const executionOrder: string[] = [];

      // Temporarily set concurrency to 1 to test queue ordering deterministically
      const originalLimit = renderScheduler.getConcurrency();
      renderScheduler.setConcurrency(1);

      // Block queue with a running task
      let unblockFirstTask: () => void = () => {};
      const blockingPromise = new Promise<void>((resolve) => {
        unblockFirstTask = resolve;
      });

      renderScheduler.schedule('blocker', 'normal', async () => {
        await blockingPromise;
        executionOrder.push('blocker');
      });

      // Queue low priority task
      renderScheduler.schedule('lowTask', 'low', async () => {
        executionOrder.push('lowTask');
      });

      // Queue high priority task
      renderScheduler.schedule('highTask', 'high', async () => {
        executionOrder.push('highTask');
      });

      // Unblock initial task and allow queue to drain
      unblockFirstTask();

      // Wait a tick for scheduler microtasks
      await new Promise((r) => setTimeout(r, 60));

      expect(executionOrder).toEqual(['blocker', 'highTask', 'lowTask']);

      // Restore concurrency
      renderScheduler.setConcurrency(originalLimit);
    });

    it('cancels pending and in-flight tasks via cancel()', async () => {
      const executedSpy = vi.fn();
      const successSpy = vi.fn();

      // 1. Queued task cancellation
      renderScheduler.setConcurrency(1);
      let finishBlocker: () => void = () => {};
      const blocker = new Promise<void>((r) => (finishBlocker = r));

      renderScheduler.schedule('blockerTask', 'normal', async () => {
        await blocker;
      });

      // Schedule second task while concurrency is full -> queued!
      renderScheduler.schedule('queuedTask', 'normal', async () => {
        executedSpy();
      });

      // Cancel queued task before blocker finishes
      renderScheduler.cancel('queuedTask');

      // Finish blocker
      finishBlocker();
      await new Promise((r) => setTimeout(r, 50));

      expect(executedSpy).not.toHaveBeenCalled();

      // 2. In-flight task cancellation with AbortSignal
      let signalReceived: boolean | undefined = undefined;
      let resolveInflight: () => void = () => {};
      const inflightPromise = new Promise<void>((r) => (resolveInflight = r));

      renderScheduler.schedule(
        'inflightTask',
        'high',
        async (signal) => {
          signal.addEventListener('abort', () => {
            signalReceived = true;
          });
          await inflightPromise;
          return 'done';
        },
        successSpy
      );

      // Task is active; now cancel it
      renderScheduler.cancel('inflightTask');
      expect(signalReceived).toBe(true);

      resolveInflight();
      await new Promise((r) => setTimeout(r, 50));

      // onSuccess should not have been called because task was cancelled
      expect(successSpy).not.toHaveBeenCalled();
    });
  });
});
