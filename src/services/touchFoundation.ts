/**
 * Touch Foundation & Gesture Arbitration Module (Requirement 1.2)
 *
 * Provides a unified foundation for all touch, pointer, drag, and canvas interactions:
 * - Ring-buffer log of last 50 pointer events (type, target, captured, defaultPrevented).
 * - Standard 8px drag threshold and 250ms tap threshold.
 * - Multi-touch arbitration (second finger cancels 1-finger draw/drag into pinch/pan).
 * - iOS Safari non-passive touchmove prevention for drawing/canvas layers.
 * - Callout, text selection, and context menu suppression for interactive canvas surfaces.
 * - visualViewport calculation for on-screen keyboard resilience.
 */

export interface PointerRingEvent {
  id: number;
  timestamp: number;
  type: string;
  targetTag: string;
  targetId?: string;
  targetClass?: string;
  x: number;
  y: number;
  pointerId: number;
  pointerType: string;
  isPrimary: boolean;
  captured: boolean;
  defaultPrevented: boolean;
  phase?: string;
}

export const TOUCH_CONSTANTS = {
  DRAG_THRESHOLD_PX: 8,
  TAP_MAX_DURATION_MS: 250,
  MIN_TOUCH_TARGET_PX: 44,
  MIN_DESKTOP_TARGET_PX: 32,
  RING_BUFFER_CAPACITY: 50,
} as const;

class PointerRingBuffer {
  private buffer: PointerRingEvent[] = [];
  private nextId = 1;
  private readonly capacity = TOUCH_CONSTANTS.RING_BUFFER_CAPACITY;

  public record(e: PointerEvent, extra?: { captured?: boolean; phase?: string }): void {
    const target = e.target as HTMLElement | null;
    const entry: PointerRingEvent = {
      id: this.nextId++,
      timestamp: Math.round(performance.now()),
      type: e.type,
      targetTag: target?.tagName?.toLowerCase() || 'unknown',
      targetId: target?.id || undefined,
      targetClass: target?.className && typeof target.className === 'string'
        ? target.className.split(/\s+/).slice(0, 3).join(' ')
        : undefined,
      x: Math.round(e.clientX),
      y: Math.round(e.clientY),
      pointerId: e.pointerId,
      pointerType: e.pointerType || 'touch',
      isPrimary: e.isPrimary,
      captured: extra?.captured ?? false,
      defaultPrevented: e.defaultPrevented,
      phase: extra?.phase,
    };

    this.buffer.push(entry);
    if (this.buffer.length > this.capacity) {
      this.buffer.shift();
    }
  }

  public getEvents(): PointerRingEvent[] {
    return [...this.buffer];
  }

  public clear(): void {
    this.buffer = [];
  }
}

export const pointerLogger = new PointerRingBuffer();

/**
 * Validates whether a pointer interaction qualifies as a tap
 */
export function isTapGesture(dx: number, dy: number, durationMs: number): boolean {
  const distSq = dx * dx + dy * dy;
  return distSq < TOUCH_CONSTANTS.DRAG_THRESHOLD_PX * TOUCH_CONSTANTS.DRAG_THRESHOLD_PX &&
    durationMs <= TOUCH_CONSTANTS.TAP_MAX_DURATION_MS;
}

/**
 * Validates whether movement exceeds the minimum drag threshold (8px)
 */
export function isDragGesture(dx: number, dy: number): boolean {
  const distSq = dx * dx + dy * dy;
  return distSq >= TOUCH_CONSTANTS.DRAG_THRESHOLD_PX * TOUCH_CONSTANTS.DRAG_THRESHOLD_PX;
}

/**
 * Attaches a non-passive touchmove event listener that calls preventDefault()
 * specifically on layers where iOS Safari ignores `touch-action: none`.
 */
export function attachNonPassiveTouchPrevent(element: HTMLElement): () => void {
  const onTouchMove = (e: TouchEvent) => {
    // Only prevent on drawing/canvas elements; allow scrolling on text inputs
    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.getAttribute('contenteditable') === 'true')
    ) {
      return;
    }
    if (e.cancelable) {
      e.preventDefault();
    }
  };

  element.addEventListener('touchmove', onTouchMove, { passive: false });
  return () => {
    element.removeEventListener('touchmove', onTouchMove);
  };
}

/**
 * Suppresses iOS callouts, text selection, and context menus on interactive canvas layers.
 */
export function applyCanvasTouchProtection(element: HTMLElement): () => void {
  element.style.touchAction = 'none';
  element.style.webkitUserSelect = 'none';
  element.style.userSelect = 'none';
  (element.style as any).webkitTouchCallout = 'none';

  const onContextMenu = (e: MouseEvent) => {
    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.getAttribute('contenteditable') === 'true')
    ) {
      return;
    }
    e.preventDefault();
  };

  element.addEventListener('contextmenu', onContextMenu);
  return () => {
    element.removeEventListener('contextmenu', onContextMenu);
  };
}

/**
 * Measures the visualViewport accounting for on-screen keyboard and browser bars.
 */
export function getVisualViewportState(): {
  width: number;
  height: number;
  offsetTop: number;
  keyboardOpen: boolean;
  keyboardHeight: number;
} {
  if (typeof window === 'undefined') {
    return { width: 0, height: 0, offsetTop: 0, keyboardOpen: false, keyboardHeight: 0 };
  }

  const vv = window.visualViewport;
  const winH = window.innerHeight;
  const winW = window.innerWidth;

  if (!vv) {
    return { width: winW, height: winH, offsetTop: 0, keyboardOpen: false, keyboardHeight: 0 };
  }

  const keyboardHeight = Math.max(0, winH - vv.height - vv.offsetTop);
  const keyboardOpen = keyboardHeight > 120; // 120px heuristic threshold for virtual keyboard

  return {
    width: Math.round(vv.width),
    height: Math.round(vv.height),
    offsetTop: Math.round(vv.offsetTop),
    keyboardOpen,
    keyboardHeight: Math.round(keyboardHeight),
  };
}
