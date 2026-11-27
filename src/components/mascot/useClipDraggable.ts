import { useState, useRef, useEffect, useCallback } from 'react';
import { useMascot } from '../../context/MascotContext';
import { sounds } from '../../services/soundEffects';

interface UseClipDraggableOptions {
  enabled: boolean;
  onDropAction?: (type: string, element: HTMLElement) => void;
}

export type ScreenCorner = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';

export function useClipDraggable({ enabled, onDropAction }: UseClipDraggableOptions) {
  const {
    isClipPickedUp,
    setIsClipPickedUp,
    resetClipPosition: contextResetPosition,
    emit,
    hushClip,
  } = useMascot();

  const [dangleAngle, setDangleAngle] = useState(0);
  const [scaleTransform, setScaleTransform] = useState('scale(1)');
  const [isCollidingWall, setIsCollidingWall] = useState(false);
  const [screenPos, setScreenPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [snappedCorner, setSnappedCorner] = useState<ScreenCorner | null>(null);
  const [hoveredTargetType, setHoveredTargetType] = useState<string | null>(null);

  const isDraggingRef = useRef(false);
  const grabOffsetRef = useRef({ x: 28, y: 32 });
  const startClientPosRef = useRef({ x: 0, y: 0 });
  const lastXRef = useRef(0);
  const wasCollidingRef = useRef(false);
  const lastBumpTimeRef = useRef(0);
  const touchTimerRef = useRef<number | null>(null);
  const idleReturnTimerRef = useRef<number | null>(null);
  const hoveredElRef = useRef<HTMLElement | null>(null);

  const clearHoveredTarget = useCallback(() => {
    if (hoveredElRef.current) {
      hoveredElRef.current.classList.remove('clip-drop-hover');
      hoveredElRef.current = null;
    }
    setHoveredTargetType(null);
  }, []);

  const resetClipPosition = useCallback(() => {
    setSnappedCorner(null);
    setIsDragging(false);
    setIsCollidingWall(false);
    setScaleTransform('scale(1)');
    setDangleAngle(0);
    contextResetPosition();
    sounds.playPop();
  }, [contextResetPosition]);

  const setIsDragging = useCallback(
    (val: boolean) => {
      isDraggingRef.current = val;
      setIsClipPickedUp(val);
    },
    [setIsClipPickedUp]
  );

  // Handle pointer down (mouse or touch)
  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      if (!enabled) return;
      if ((e.target as HTMLElement)?.closest('button[data-fold-btn="true"]')) {
        return; // Folded corner button has independent click handler
      }

      if (idleReturnTimerRef.current) {
        clearTimeout(idleReturnTimerRef.current);
      }

      const clientX = e.clientX;
      const clientY = e.clientY;
      startClientPosRef.current = { x: clientX, y: clientY };
      lastXRef.current = clientX;
      wasCollidingRef.current = false;

      const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
      grabOffsetRef.current = {
        x: Math.max(10, Math.min(rect.width - 10, clientX - rect.left)),
        y: Math.max(10, Math.min(rect.height - 10, clientY - rect.top)),
      };

      setScreenPos({ x: rect.left, y: rect.top });

      if (e.pointerType === 'touch') {
        // Touch: 320ms press to initiate pickup
        touchTimerRef.current = window.setTimeout(() => {
          setIsDragging(true);
          setSnappedCorner(null);
          sounds.playPop();
          emit('pickup', {
            expression: 'curious',
            speech: 'Wheee! Where are we flying?',
            priority: 'hint',
            duration: 2000,
          });
        }, 320);
      }
      // Note: Do not take pointer capture eagerly on pointerdown so that clicks
      // pass through cleanly to the inner Mascot button and open the Clip menu!
    },
    [enabled, setIsDragging, emit]
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      if (!enabled) return;

      const clientX = e.clientX;
      const clientY = e.clientY;

      // Check distance threshold to initiate dragging (prevents accidental tiny jitters)
      if (!isDraggingRef.current) {
        const dx = Math.abs(clientX - startClientPosRef.current.x);
        const dy = Math.abs(clientY - startClientPosRef.current.y);

        if (touchTimerRef.current && (dx > 8 || dy > 8)) {
          clearTimeout(touchTimerRef.current);
          touchTimerRef.current = null;
          setIsDragging(true);
          setSnappedCorner(null);
          sounds.playPop();
          try {
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
          } catch {
            // pointer capture fallback
          }
          emit('pickup', {
            expression: 'curious',
            priority: 'hint',
            duration: 1800,
          });
          return;
        }

        if (e.buttons === 1 && (dx > 6 || dy > 6)) {
          setIsDragging(true);
          setSnappedCorner(null);
          sounds.playPop();
          try {
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
          } catch {
            // pointer capture fallback
          }
          emit('pickup', {
            expression: 'curious',
            priority: 'hint',
            duration: 1800,
          });
        }
      }

      if (!isDraggingRef.current) return;

      // Viewport bounds
      const PADDING = 12;
      const MASCOT_WIDTH = 56;
      const MASCOT_HEIGHT = 64;

      const minX = PADDING;
      const maxX = Math.max(minX, window.innerWidth - MASCOT_WIDTH - PADDING);
      const minY = PADDING;
      const maxY = Math.max(minY, window.innerHeight - MASCOT_HEIGHT - PADDING);

      const rawX = clientX - grabOffsetRef.current.x;
      const rawY = clientY - grabOffsetRef.current.y;

      // Screen edge wall collision checks
      const hitLeft = rawX <= minX;
      const hitRight = rawX >= maxX;
      const hitTop = rawY <= minY;
      const hitBottom = rawY >= maxY;
      const isColliding = hitLeft || hitRight || hitTop || hitBottom;

      const clampedX = Math.max(minX, Math.min(maxX, rawX));
      const clampedY = Math.max(minY, Math.min(maxY, rawY));
      setScreenPos({ x: clampedX, y: clampedY });

      // Wall crash physical reaction (squash and stretch)
      if (isColliding) {
        setIsCollidingWall(true);

        if ((hitLeft || hitRight) && (hitTop || hitBottom)) {
          setScaleTransform('scale(0.8) rotate(10deg)');
        } else if (hitLeft || hitRight) {
          setScaleTransform('scaleX(0.72) scaleY(1.22)');
          setDangleAngle(hitRight ? 14 : -14);
        } else {
          setScaleTransform('scaleX(1.22) scaleY(0.72)');
          setDangleAngle(0);
        }

        const now = Date.now();
        if (!wasCollidingRef.current || now - lastBumpTimeRef.current > 350) {
          sounds.playThump();
          lastBumpTimeRef.current = now;

          const WALL_QUIPS = [
            'Bonk! That is a wall.',
            'Ouch! The screen edge!',
            'Wall collision!',
            'Cannot fly past the screen!',
            'Glass barrier!'
          ];
          const quip = WALL_QUIPS[Math.floor(Math.random() * WALL_QUIPS.length)];
          emit('wall_bump', {
            expression: 'surprised',
            speech: quip,
            priority: 'hint',
            duration: 2000,
          });
        }
      } else {
        setIsCollidingWall(false);
        setScaleTransform('scale(1)');

        const deltaX = clientX - lastXRef.current;
        const targetAngle = Math.max(-18, Math.min(18, deltaX * 1.5));
        setDangleAngle(targetAngle);
      }

      lastXRef.current = clientX;
      wasCollidingRef.current = isColliding;

      // Hit-test drop target under pointer
      const hitElement = document.elementFromPoint(clientX, clientY) as HTMLElement | null;
      const dropTarget = hitElement?.closest('[data-clip-drop-target]') as HTMLElement | null;

      if (dropTarget !== hoveredElRef.current) {
        clearHoveredTarget();
        if (dropTarget) {
          hoveredElRef.current = dropTarget;
          const targetType = dropTarget.getAttribute('data-clip-drop-target') || 'unknown';
          dropTarget.classList.add('clip-drop-hover');
          setHoveredTargetType(targetType);
        }
      }
    },
    [enabled, setIsDragging, emit, clearHoveredTarget]
  );

  const handlePointerUp = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      if (!enabled) return;

      if (touchTimerRef.current) {
        clearTimeout(touchTimerRef.current);
        touchTimerRef.current = null;
      }

      if (!isDraggingRef.current) return;

      setIsDragging(false);
      setScaleTransform('scale(1)');
      setDangleAngle(0);
      setIsCollidingWall(false);

      const targetEl = hoveredElRef.current;
      const targetType = hoveredTargetType;
      clearHoveredTarget();

      const PADDING = 12;
      const MASCOT_WIDTH = 56;
      const MASCOT_HEIGHT = 64;
      const minX = PADDING;
      const maxX = Math.max(minX, window.innerWidth - MASCOT_WIDTH - PADDING);
      const minY = PADDING;
      const maxY = Math.max(minY, window.innerHeight - MASCOT_HEIGHT - PADDING);

      const currentX = screenPos.x;
      const currentY = screenPos.y;

      // Corner snap detection
      const CORNER_DIST = 100;
      let targetCorner: ScreenCorner | null = null;

      if (currentX <= minX + CORNER_DIST && currentY <= minY + CORNER_DIST) {
        targetCorner = 'top-left';
      } else if (currentX >= maxX - CORNER_DIST && currentY <= minY + CORNER_DIST) {
        targetCorner = 'top-right';
      } else if (currentX <= minX + CORNER_DIST && currentY >= maxY - CORNER_DIST) {
        targetCorner = 'bottom-left';
      } else if (currentX >= maxX - CORNER_DIST && currentY >= maxY - CORNER_DIST) {
        targetCorner = 'bottom-right';
      }

      if (targetCorner) {
        // Snap tightly into the corner against the wall
        const cornerCoords: Record<ScreenCorner, { x: number; y: number }> = {
          'top-left': { x: minX, y: minY },
          'top-right': { x: maxX, y: minY },
          'bottom-left': { x: minX, y: maxY },
          'bottom-right': { x: maxX, y: maxY },
        };
        setScreenPos(cornerCoords[targetCorner]);
        setSnappedCorner(targetCorner);
        sounds.playThump();

        emit('corner_snap', {
          expression: 'proud',
          speech: 'Corner secured against the wall.',
          priority: 'hint',
          duration: 3000,
        });
        return;
      }

      if (targetEl && targetType) {
        // Dropped on interactive target!
        sounds.playStamp();
        emit('drop_target', {
          expression: 'happy',
          effect: 'sparkle',
          priority: 'success',
          duration: 2500,
        });

        if (onDropAction) {
          onDropAction(targetType, targetEl);
        } else {
          targetEl.click();
        }

        setTimeout(() => {
          resetClipPosition();
        }, 1200);
      } else {
        // Snap to nearest screen edge (left or right) (Requirement 2.4)
        const snapLeftX = minX;
        const snapRightX = maxX;
        const nearestEdgeX = currentX < (minX + maxX) / 2 ? snapLeftX : snapRightX;
        setScreenPos({ x: nearestEdgeX, y: currentY });
        sounds.playThump();

        emit('edge_snap', {
          expression: 'proud',
          speech: 'Snapped to screen edge.',
          priority: 'hint',
          duration: 2500,
        });

        idleReturnTimerRef.current = window.setTimeout(() => {
          resetClipPosition();
        }, 8000);
      }
    },
    [
      enabled,
      hoveredTargetType,
      clearHoveredTarget,
      screenPos,
      setIsDragging,
      emit,
      onDropAction,
      resetClipPosition,
    ]
  );

  return {
    isDragging: isClipPickedUp,
    dangleAngle,
    scaleTransform,
    isCollidingWall,
    screenPos,
    snappedCorner,
    hoveredTargetType,
    resetClipPosition,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
  };
}
