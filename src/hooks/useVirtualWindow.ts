import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { renderScheduler } from '../services/renderScheduler';

export interface VirtualWindowOptions {
  totalCount: number;
  estimateItemHeight: (index: number) => number;
  overscan?: number;
  containerRef: React.RefObject<HTMLElement>;
}

export interface VirtualItem {
  index: number;
  offsetTop: number;
  height: number;
}

export interface VirtualWindowResult {
  virtualItems: VirtualItem[];
  totalHeight: number;
  startIndex: number;
  endIndex: number;
  setItemHeight: (index: number, height: number) => void;
  resetMeasurements: () => void;
  scrollToIndex: (index: number, align?: 'auto' | 'start' | 'center' | 'end') => void;
}

export function useVirtualWindow({
  totalCount,
  estimateItemHeight,
  overscan = 4,
  containerRef,
}: VirtualWindowOptions): VirtualWindowResult {
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(600);
  const [measureVersion, setMeasureVersion] = useState(0);
  const measuredHeights = useRef<Record<number, number>>({});
  const measureRafRef = useRef<number | null>(null);

  const scheduleMeasureFlush = useCallback(() => {
    if (typeof window === 'undefined') return;
    if (measureRafRef.current !== null) return;
    measureRafRef.current = window.requestAnimationFrame(() => {
      measureRafRef.current = null;
      setMeasureVersion((v) => v + 1);
    });
  }, []);

  useEffect(() => {
    return () => {
      if (measureRafRef.current !== null && typeof window !== 'undefined') {
        window.cancelAnimationFrame(measureRafRef.current);
      }
    };
  }, []);

  // Record item height lazily and trigger layout recomputation on next frame
  const setItemHeight = useCallback(
    (index: number, height: number) => {
      if (height > 0 && Math.abs((measuredHeights.current[index] || 0) - height) > 1) {
        measuredHeights.current[index] = height;
        scheduleMeasureFlush();
      }
    },
    [scheduleMeasureFlush]
  );

  const resetMeasurements = useCallback(() => {
    measuredHeights.current = {};
    setMeasureVersion((v) => v + 1);
  }, []);

  const getItemHeight = useCallback(
    (index: number) => {
      return measuredHeights.current[index] || estimateItemHeight(index);
    },
    [estimateItemHeight]
  );

  // Compute positions of all items
  const { offsets, totalHeight } = useMemo(() => {
    const offs = new Float64Array(totalCount);
    let running = 0;
    for (let i = 0; i < totalCount; i++) {
      offs[i] = running;
      running += getItemHeight(i);
    }
    return { offsets: offs, totalHeight: running };
  }, [totalCount, getItemHeight, measureVersion]);

  // Handle passive scroll & viewport resize listeners
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    let ticking = false;
    const updateViewport = () => {
      if (el) {
        setViewportHeight(el.clientHeight || 600);
      }
    };

    updateViewport();

    const onScroll = () => {
      renderScheduler.notifyScroll();
      if (!ticking) {
        window.requestAnimationFrame(() => {
          if (el) {
            setScrollTop(el.scrollTop);
          }
          ticking = false;
        });
        ticking = true;
      }
    };

    let prevWidth = el.clientWidth;
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => {
      updateViewport();
      if (el && Math.abs(el.clientWidth - prevWidth) > 2) {
        prevWidth = el.clientWidth;
        resetMeasurements();
      }
    }) : null;
    if (ro) ro.observe(el);

    el.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', updateViewport, { passive: true });

    return () => {
      if (ro) ro.disconnect();
      el.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', updateViewport);
    };
  }, [containerRef, resetMeasurements]);

  // Binary search for visible start index
  const startIndex = useMemo(() => {
    if (totalCount === 0) return 0;
    let low = 0;
    let high = totalCount - 1;

    while (low <= high) {
      const mid = (low + high) >> 1;
      const top = offsets[mid];
      if (top < scrollTop) {
        low = mid + 1;
      } else if (top > scrollTop) {
        high = mid - 1;
      } else {
        return Math.max(0, mid - overscan);
      }
    }
    return Math.max(0, high - overscan);
  }, [offsets, totalCount, scrollTop, overscan]);

  // Calculate visible end index
  const endIndex = useMemo(() => {
    if (totalCount === 0) return 0;
    const bottom = scrollTop + viewportHeight;
    let idx = startIndex;
    while (idx < totalCount && offsets[idx] < bottom) {
      idx++;
    }
    return Math.min(totalCount - 1, idx + overscan);
  }, [offsets, totalCount, scrollTop, viewportHeight, startIndex, overscan]);

  // Generate virtual slice
  const virtualItems = useMemo(() => {
    if (totalCount === 0) return [];
    const items: VirtualItem[] = [];
    for (let i = startIndex; i <= endIndex; i++) {
      items.push({
        index: i,
        offsetTop: offsets[i],
        height: getItemHeight(i),
      });
    }
    return items;
  }, [startIndex, endIndex, offsets, getItemHeight, totalCount]);

  // Scroll to a specific item
  const scrollToIndex = useCallback(
    (index: number, align: 'auto' | 'start' | 'center' | 'end' = 'auto') => {
      const el = containerRef.current;
      if (!el || index < 0 || index >= totalCount) return;

      const targetOffset = offsets[index];
      const itemH = getItemHeight(index);
      const curScroll = el.scrollTop;
      const vh = el.clientHeight;

      if (align === 'start') {
        el.scrollTop = targetOffset;
      } else if (align === 'end') {
        el.scrollTop = targetOffset - vh + itemH;
      } else if (align === 'center') {
        el.scrollTop = targetOffset - vh / 2 + itemH / 2;
      } else {
        // Auto: scroll only if outside visible window
        if (targetOffset < curScroll) {
          el.scrollTop = targetOffset;
        } else if (targetOffset + itemH > curScroll + vh) {
          el.scrollTop = targetOffset - vh + itemH;
        }
      }
    },
    [offsets, getItemHeight, totalCount, containerRef]
  );

  return {
    virtualItems,
    totalHeight,
    startIndex,
    endIndex,
    setItemHeight,
    resetMeasurements,
    scrollToIndex,
  };
}
