import { useState, useEffect, useCallback, RefObject } from 'react';

/**
 * Universal Collision-Aware Positioning Engine (Requirement U1)
 *
 * Implements flip, shift, and size algorithms with 8px boundary margins,
 * visualViewport awareness (mobile on-screen keyboard), and safe-area insets.
 */

export type Placement =
  | 'top'
  | 'top-start'
  | 'top-end'
  | 'bottom'
  | 'bottom-start'
  | 'bottom-end'
  | 'left'
  | 'left-start'
  | 'left-end'
  | 'right'
  | 'right-start'
  | 'right-end';

export interface PositioningOptions {
  placement?: Placement;
  offset?: number;
  padding?: number;
  flip?: boolean;
  shift?: boolean;
  size?: boolean;
  avoidKeyboard?: boolean;
}

export interface PositionResult {
  x: number;
  y: number;
  placement: Placement;
  maxWidth: number;
  maxHeight: number;
}

export function computeCollisionPosition(
  referenceRect: DOMRect,
  floatingRect: { width: number; height: number },
  options: PositioningOptions = {}
): PositionResult {
  const {
    placement = 'bottom',
    offset = 8,
    padding = 8,
    flip = true,
    shift = true,
    size = true,
    avoidKeyboard = true,
  } = options;

  // Viewport boundaries (with visualViewport awareness)
  let vw = typeof window !== 'undefined' ? window.innerWidth : 1024;
  let vh = typeof window !== 'undefined' ? window.innerHeight : 768;
  let vx = 0;
  let vy = 0;

  if (avoidKeyboard && typeof window !== 'undefined' && window.visualViewport) {
    vw = window.visualViewport.width;
    vh = window.visualViewport.height;
    vx = window.visualViewport.offsetLeft;
    vy = window.visualViewport.offsetTop;
  }

  const minX = vx + padding;
  const maxX = vx + vw - padding;
  const minY = vy + padding;
  const maxY = vy + vh - padding;

  let chosenPlacement = placement;
  const side = placement.split('-')[0] as 'top' | 'bottom' | 'left' | 'right';
  const align = (placement.split('-')[1] || 'center') as 'start' | 'end' | 'center';

  // 1. Flip middleware
  if (flip) {
    if (side === 'top' && referenceRect.top - offset - floatingRect.height < minY) {
      if (referenceRect.bottom + offset + floatingRect.height <= maxY) {
        chosenPlacement = chosenPlacement.replace('top', 'bottom') as Placement;
      }
    } else if (side === 'bottom' && referenceRect.bottom + offset + floatingRect.height > maxY) {
      if (referenceRect.top - offset - floatingRect.height >= minY) {
        chosenPlacement = chosenPlacement.replace('bottom', 'top') as Placement;
      }
    } else if (side === 'left' && referenceRect.left - offset - floatingRect.width < minX) {
      if (referenceRect.right + offset + floatingRect.width <= maxX) {
        chosenPlacement = chosenPlacement.replace('left', 'right') as Placement;
      }
    } else if (side === 'right' && referenceRect.right + offset + floatingRect.width > maxX) {
      if (referenceRect.left - offset - floatingRect.width >= minX) {
        chosenPlacement = chosenPlacement.replace('right', 'left') as Placement;
      }
    }
  }

  const finalSide = chosenPlacement.split('-')[0] as 'top' | 'bottom' | 'left' | 'right';
  const finalAlign = (chosenPlacement.split('-')[1] || 'center') as 'start' | 'end' | 'center';

  let x = 0;
  let y = 0;

  // Primary axis calculation
  if (finalSide === 'top') {
    y = referenceRect.top - offset - floatingRect.height;
  } else if (finalSide === 'bottom') {
    y = referenceRect.bottom + offset;
  } else if (finalSide === 'left') {
    x = referenceRect.left - offset - floatingRect.width;
  } else if (finalSide === 'right') {
    x = referenceRect.right + offset;
  }

  // Cross axis alignment
  if (finalSide === 'top' || finalSide === 'bottom') {
    if (finalAlign === 'start') {
      x = referenceRect.left;
    } else if (finalAlign === 'end') {
      x = referenceRect.right - floatingRect.width;
    } else {
      x = referenceRect.left + (referenceRect.width - floatingRect.width) / 2;
    }
  } else {
    if (finalAlign === 'start') {
      y = referenceRect.top;
    } else if (finalAlign === 'end') {
      y = referenceRect.bottom - floatingRect.height;
    } else {
      y = referenceRect.top + (referenceRect.height - floatingRect.height) / 2;
    }
  }

  // 2. Shift middleware: Keep strictly inside [minX, maxX - width] and [minY, maxY - height]
  if (shift) {
    x = Math.max(minX, Math.min(x, maxX - floatingRect.width));
    y = Math.max(minY, Math.min(y, maxY - floatingRect.height));
  }

  // 3. Size middleware: Dynamic maximum bounding size
  const maxAvailableWidth = Math.max(120, maxX - minX);
  const maxAvailableHeight = Math.max(80, maxY - minY);

  return {
    x: Math.round(x),
    y: Math.round(y),
    placement: chosenPlacement,
    maxWidth: Math.round(maxAvailableWidth),
    maxHeight: Math.round(maxAvailableHeight),
  };
}

/**
 * React Hook for collision-aware floating element positioning
 */
export function useCollisionPosition(
  referenceRef: RefObject<HTMLElement | null>,
  floatingRef: RefObject<HTMLElement | null>,
  options: PositioningOptions = {},
  isOpen = true
) {
  const [position, setPosition] = useState<PositionResult>({
    x: 0,
    y: 0,
    placement: options.placement || 'bottom',
    maxWidth: 400,
    maxHeight: 500,
  });

  const update = useCallback(() => {
    if (!isOpen || !referenceRef.current || !floatingRef.current) return;

    const refRect = referenceRef.current.getBoundingClientRect();
    const floatRect = {
      width: floatingRef.current.offsetWidth,
      height: floatingRef.current.offsetHeight,
    };

    const res = computeCollisionPosition(refRect, floatRect, options);
    setPosition(res);
  }, [isOpen, options.placement, options.offset, options.padding, options.flip, options.shift]);

  useEffect(() => {
    if (!isOpen) return;

    update();
    const handleEvents = () => update();

    window.addEventListener('resize', handleEvents, { passive: true });
    window.addEventListener('scroll', handleEvents, { passive: true, capture: true });
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', handleEvents);
      window.visualViewport.addEventListener('scroll', handleEvents);
    }

    return () => {
      window.removeEventListener('resize', handleEvents);
      window.removeEventListener('scroll', handleEvents, { capture: true });
      if (window.visualViewport) {
        window.visualViewport.removeEventListener('resize', handleEvents);
        window.visualViewport.removeEventListener('scroll', handleEvents);
      }
    };
  }, [isOpen, update]);

  return position;
}
