import React, { useRef, useState, useEffect, useCallback } from 'react';
import { useEditorStore, Annotation, AnnotationSubTool } from '../../store/editorStore';
import {
  simplifyPoints,
  smoothPointsToSvgPath,
  strokeIntersectsPoint,
  pointInRect,
  Point,
} from '../../utils/geometry';
import {
  Trash2,
  Copy,
  Lock,
  Unlock,
  ArrowUp,
  ArrowDown,
  MessageSquare,
  X,
  Check,
  RotateCw,
} from 'lucide-react';
import { sounds } from '../../services/soundEffects';

interface AnnotationLayerProps {
  pageIndex: number;
  canvasWidth: number;
  canvasHeight: number;
  onEditTextAnnotation?: (anno: Annotation) => void;
}

export const AnnotationLayer: React.FC<AnnotationLayerProps> = ({
  pageIndex,
  canvasWidth,
  canvasHeight,
  onEditTextAnnotation,
}) => {
  const {
    activeTool,
    annotationSubTool,
    setAnnotationSubTool,
    strokeColor,
    fillColor,
    strokeWidth,
    lineStyle,
    arrowHeadStyle,
    fontSize,
    opacity,
    textAlign,
    recentColors,
    snapToGrid,
    gridSize,
    touchMode,
    annotations,
    selectedAnnotationIds,
    pendingSignature,
    setPendingSignature,
    addAnnotation,
    updateAnnotation,
    deleteAnnotation,
    selectAnnotations,
    toggleAnnotationSelection,
    clearAnnotationSelection,
    duplicateSelectedAnnotations,
    copySelectedAnnotations,
    pasteAnnotations,
    deleteSelectedAnnotations,
    nudgeSelectedAnnotations,
    bringForward,
    sendBackward,
    bringToFront,
    sendToBack,
    toggleLockAnnotation,
    setStrokeColor,
    setFillColor,
    setStrokeWidth,
    setLineStyle,
    setFontSize,
    setOpacity,
  } = useEditorStore();

  const containerRef = useRef<HTMLDivElement>(null);

  // Drawing state
  const [isDrawing, setIsDrawing] = useState(false);
  const [currentPoints, setCurrentPoints] = useState<Point[]>([]);
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);

  // Marquee selection box
  const [marqueeBox, setMarqueeBox] = useState<{
    startX: number;
    startY: number;
    currentX: number;
    currentY: number;
  } | null>(null);

  // Moving state
  const [draggingAnno, setDraggingAnno] = useState<{
    id: string;
    startX: number;
    startY: number;
    initialAnnos: { id: string; origX: number; origY: number }[];
  } | null>(null);

  // Resizing state
  const [resizingAnno, setResizingAnno] = useState<{
    id: string;
    handle: 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
    aspectRatio: number;
  } | null>(null);

  // Rotating state
  const [rotatingAnno, setRotatingAnno] = useState<{
    id: string;
    centerX: number;
    centerY: number;
    startAngle: number;
    origRotation: number;
  } | null>(null);

  // Alignment guide lines
  const [activeGuides, setActiveGuides] = useState<{
    vertical?: number;
    horizontal?: number;
  }>({});

  // Active sticky note comment popup
  const [activeCommentId, setActiveCommentId] = useState<string | null>(null);
  const [commentDraft, setCommentDraft] = useState('');

  // Ghost placement position for Tap-to-Place (Requirement 2.1)
  const [ghostPos, setGhostPos] = useState<{ x: number; y: number } | null>(null);

  // Multi-touch tracking for pinch-to-resize (Requirement 2.1)
  const activePointersRef = useRef<Map<number, { clientX: number; clientY: number }>>(new Map());
  const pinchStartRef = useRef<{
    annoId: string;
    initialDistance: number;
    initialW: number;
    initialH: number;
    initialX: number;
    initialY: number;
  } | null>(null);

  const pageAnnos = annotations[pageIndex] || [];

  // Helper to convert client coordinates to normalized (0..1) page coordinates
  const getNormalizedCoords = useCallback(
    (clientX: number, clientY: number) => {
      if (!containerRef.current) return { x: 0, y: 0 };
      const rect = containerRef.current.getBoundingClientRect();
      const rawX = (clientX - rect.left) / rect.width;
      const rawY = (clientY - rect.top) / rect.height;

      if (!snapToGrid) {
        return {
          x: Math.max(0, Math.min(1, rawX)),
          y: Math.max(0, Math.min(1, rawY)),
        };
      }

      // Grid snap
      const cellW = (gridSize || 20) / rect.width;
      const cellH = (gridSize || 20) / rect.height;
      return {
        x: Math.max(0, Math.min(1, Math.round(rawX / cellW) * cellW)),
        y: Math.max(0, Math.min(1, Math.round(rawY / cellH) * cellH)),
      };
    },
    [snapToGrid, gridSize]
  );

  // Keyboard shortcut listener: V, P, H, E, T, R + Arrow keys + Copy/Paste
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (document.activeElement?.tagName || '').toLowerCase();
      if (
        tag === 'input' ||
        tag === 'textarea' ||
        (document.activeElement as HTMLElement)?.isContentEditable
      ) {
        return;
      }

      // Tool switching shortcuts
      if (!e.ctrlKey && !e.metaKey && !e.altKey) {
        const key = e.key.toLowerCase();
        if (key === 'v') {
          setAnnotationSubTool('select');
          return;
        }
        if (key === 'p') {
          setAnnotationSubTool('draw');
          return;
        }
        if (key === 'h') {
          setAnnotationSubTool('highlight');
          return;
        }
        if (key === 'e') {
          setAnnotationSubTool('eraser');
          return;
        }
        if (key === 't') {
          setAnnotationSubTool('text');
          return;
        }
        if (key === 'r') {
          setAnnotationSubTool('rect');
          return;
        }
      }

      // Clipboard shortcuts
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') {
        if (selectedAnnotationIds.length > 0) {
          e.preventDefault();
          copySelectedAnnotations();
        }
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v') {
        e.preventDefault();
        pasteAnnotations(pageIndex);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
        if (selectedAnnotationIds.length > 0) {
          e.preventDefault();
          duplicateSelectedAnnotations();
        }
        return;
      }

      // Delete selected
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedAnnotationIds.length > 0) {
          e.preventDefault();
          deleteSelectedAnnotations();
          return;
        }
      }

      // Arrow-key nudging: 1 pt normal (~0.0015), 10 pt with Shift (~0.015)
      if (selectedAnnotationIds.length > 0) {
        const delta = e.shiftKey ? 0.015 : 0.0015;
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          nudgeSelectedAnnotations(-delta, 0);
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          nudgeSelectedAnnotations(delta, 0);
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          nudgeSelectedAnnotations(0, -delta);
        } else if (e.key === 'ArrowDown') {
          e.preventDefault();
          nudgeSelectedAnnotations(0, delta);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    selectedAnnotationIds,
    pageIndex,
    setAnnotationSubTool,
    copySelectedAnnotations,
    pasteAnnotations,
    duplicateSelectedAnnotations,
    deleteSelectedAnnotations,
    nudgeSelectedAnnotations,
  ]);

  // Global pointer move and up for drag, resize, rotate, and marquee selection
  useEffect(() => {
    const handleGlobalPointerMove = (e: PointerEvent) => {
      const { x: curX, y: curY } = getNormalizedCoords(e.clientX, e.clientY);

      // Auto-pan viewport if dragging or resizing near edges (Requirement 2.1)
      if (draggingAnno || resizingAnno) {
        const scrollParent = containerRef.current?.closest('.overflow-auto') as HTMLElement | null;
        if (scrollParent) {
          const rect = scrollParent.getBoundingClientRect();
          const margin = 35;
          let panX = 0;
          let panY = 0;
          if (e.clientX < rect.left + margin) panX = -10;
          else if (e.clientX > rect.right - margin) panX = 10;
          if (e.clientY < rect.top + margin) panY = -10;
          else if (e.clientY > rect.bottom - margin) panY = 10;

          if (panX !== 0 || panY !== 0) {
            scrollParent.scrollBy({ left: panX, top: panY });
          }
        }
      }

      // Multi-touch pinch-to-resize update (Requirement 2.1)
      if (activePointersRef.current.has(e.pointerId)) {
        activePointersRef.current.set(e.pointerId, { clientX: e.clientX, clientY: e.clientY });
      }
      if (activePointersRef.current.size === 2 && pinchStartRef.current) {
        const pts = Array.from(activePointersRef.current.values());
        const curDist = Math.hypot(pts[1].clientX - pts[0].clientX, pts[1].clientY - pts[0].clientY);
        const ratio = curDist / pinchStartRef.current.initialDistance;
        const targetAnno = pageAnnos.find((a) => a.id === pinchStartRef.current?.annoId);
        if (targetAnno && !targetAnno.isLocked) {
          const newW = Math.max(0.04, Math.min(1.0, pinchStartRef.current.initialW * ratio));
          const newH = Math.max(0.02, Math.min(1.0, pinchStartRef.current.initialH * ratio));
          const newX = Math.max(0, pinchStartRef.current.initialX - (newW - pinchStartRef.current.initialW) / 2);
          const newY = Math.max(0, pinchStartRef.current.initialY - (newH - pinchStartRef.current.initialH) / 2);
          updateAnnotation(pinchStartRef.current.annoId, {
            width: newW,
            height: newH,
            x: newX,
            y: newY,
          });
          return;
        }
      }

      if (marqueeBox) {
        setMarqueeBox((prev) => (prev ? { ...prev, currentX: curX, currentY: curY } : null));
        return;
      }

      if (draggingAnno) {
        const dx = curX - draggingAnno.startX;
        const dy = curY - draggingAnno.startY;

        // Snapping guides calculation
        const guides: { vertical?: number; horizontal?: number } = {};
        const snapThreshold = 0.01;

        // Page center guides
        if (Math.abs(curX - 0.5) < snapThreshold) guides.vertical = 0.5;
        if (Math.abs(curY - 0.5) < snapThreshold) guides.horizontal = 0.5;

        setActiveGuides(guides);

        for (const item of draggingAnno.initialAnnos) {
          const newX = Math.max(0, Math.min(0.96, item.origX + dx));
          const newY = Math.max(0, Math.min(0.96, item.origY + dy));
          updateAnnotation(item.id, { x: newX, y: newY });
        }
        return;
      }

      if (resizingAnno) {
        const { handle, origX, origY, origW, origH, aspectRatio } = resizingAnno;
        const dx = curX - resizingAnno.startX;
        const dy = curY - resizingAnno.startY;

        let nextX = origX;
        let nextY = origY;
        let nextW = origW;
        let nextH = origH;

        if (handle.includes('e')) nextW = Math.max(0.02, origW + dx);
        if (handle.includes('s')) nextH = Math.max(0.015, origH + dy);
        if (handle.includes('w')) {
          const clampedDx = Math.min(dx, origW - 0.02);
          nextX = origX + clampedDx;
          nextW = origW - clampedDx;
        }
        if (handle.includes('n')) {
          const clampedDy = Math.min(dy, origH - 0.015);
          nextY = origY + clampedDy;
          nextH = origH - clampedDy;
        }

        // Shift key: lock aspect ratio
        if (e.shiftKey && aspectRatio > 0) {
          nextH = (nextW * (canvasWidth / canvasHeight)) / aspectRatio;
        }

        updateAnnotation(resizingAnno.id, {
          x: Math.max(0, nextX),
          y: Math.max(0, nextY),
          width: Math.min(1, Math.max(0.02, nextW)),
          height: Math.min(1, Math.max(0.015, nextH)),
        });
        return;
      }

      if (rotatingAnno) {
        if (!containerRef.current) return;
        const rect = containerRef.current.getBoundingClientRect();
        const centerClientX = rect.left + rotatingAnno.centerX * rect.width;
        const centerClientY = rect.top + rotatingAnno.centerY * rect.height;

        const currentAngle =
          (Math.atan2(e.clientY - centerClientY, e.clientX - centerClientX) * 180) / Math.PI;
        let deltaAngle = currentAngle - rotatingAnno.startAngle;
        let newRot = ((rotatingAnno.origRotation + deltaAngle) % 360 + 360) % 360;

        // Shift key: snap to 15° and 45° increments
        if (e.shiftKey) {
          newRot = Math.round(newRot / 15) * 15;
        }

        updateAnnotation(rotatingAnno.id, { rotation: Math.round(newRot) });
      }
    };

    const handleGlobalPointerUp = () => {
      if (marqueeBox) {
        // Select all annotations intersecting marquee rectangle
        const minX = Math.min(marqueeBox.startX, marqueeBox.currentX);
        const minY = Math.min(marqueeBox.startY, marqueeBox.currentY);
        const w = Math.abs(marqueeBox.currentX - marqueeBox.startX);
        const h = Math.abs(marqueeBox.currentY - marqueeBox.startY);

        if (w > 0.01 || h > 0.01) {
          const inside = pageAnnos
            .filter((a) => {
              const ax = a.x;
              const ay = a.y;
              const aw = a.width || 0.05;
              const ah = a.height || 0.05;
              return !(ax > minX + w || ax + aw < minX || ay > minY + h || ay + ah < minY);
            })
            .map((a) => a.id);

          selectAnnotations(inside);
        }
        setMarqueeBox(null);
      }

      setDraggingAnno(null);
      setResizingAnno(null);
      setRotatingAnno(null);
      setActiveGuides({});
      activePointersRef.current.clear();
      pinchStartRef.current = null;
    };

    if (draggingAnno || resizingAnno || rotatingAnno || marqueeBox) {
      window.addEventListener('pointermove', handleGlobalPointerMove);
      window.addEventListener('pointerup', handleGlobalPointerUp);
      return () => {
        window.removeEventListener('pointermove', handleGlobalPointerMove);
        window.removeEventListener('pointerup', handleGlobalPointerUp);
      };
    }
  }, [
    draggingAnno,
    resizingAnno,
    rotatingAnno,
    marqueeBox,
    pageAnnos,
    canvasWidth,
    canvasHeight,
    getNormalizedCoords,
    selectAnnotations,
    updateAnnotation,
  ]);

  // Pointer event handlers for active drawing, shapes, and eraser
  const handlePointerDown = (e: React.PointerEvent) => {
    activePointersRef.current.set(e.pointerId, { clientX: e.clientX, clientY: e.clientY });

    // Multi-touch pinch-to-resize initialization (Requirement 2.1)
    if (activePointersRef.current.size === 2 && selectedAnnotationIds.length > 0) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[1].clientX - pts[0].clientX, pts[1].clientY - pts[0].clientY);
      const targetAnno = pageAnnos.find((a) => selectedAnnotationIds.includes(a.id));
      if (targetAnno && !targetAnno.isLocked && dist > 10) {
        pinchStartRef.current = {
          annoId: targetAnno.id,
          initialDistance: dist,
          initialW: targetAnno.width,
          initialH: targetAnno.height,
          initialX: targetAnno.x,
          initialY: targetAnno.y,
        };
        return;
      }
    }

    // Tap-to-Place for Pending Signature (Requirement 2.1)
    if (pendingSignature) {
      const { x, y } = getNormalizedCoords(e.clientX, e.clientY);
      const placeX = Math.max(0, Math.min(0.70, x - 0.15));
      const placeY = Math.max(0, Math.min(0.88, y - 0.06));
      addAnnotation({
        type: 'signature',
        pageIndex,
        x: placeX,
        y: placeY,
        width: 0.30,
        height: 0.12,
        color: '#000000',
        strokeWidth: 1,
        imageDataUrl: pendingSignature,
      });
      setPendingSignature(null);
      setGhostPos(null);
      sounds.playStamp();
      return;
    }

    if (activeTool !== 'annotate') return;

    // Palm Rejection: Filter out large touch contacts (contact radius/width > 24px) (Requirement 2.2)
    if (e.pointerType === 'touch') {
      const isPalm = (
        ((e as any).width && (e as any).width > 24) ||
        ((e as any).height && (e as any).height > 24) ||
        ((e.nativeEvent as any).radiusX && (e.nativeEvent as any).radiusX > 18) ||
        ((e.nativeEvent as any).radiusY && (e.nativeEvent as any).radiusY > 18)
      );
      if (isPalm) return;
    }

    // Palm rejection: If pen is active and pointer is touch, reject touch
    if (touchMode === 'pan' && e.pointerType === 'touch') return;

    const { x, y } = getNormalizedCoords(e.clientX, e.clientY);

    // Eraser Tool (E)
    if (annotationSubTool === 'eraser') {
      const hitAnno = pageAnnos.find((a) => {
        if (a.isLocked) return false;
        if (a.type === 'draw' || a.type === 'highlight') {
          return a.points && strokeIntersectsPoint(a.points, { x, y }, 0.03);
        }
        return pointInRect({ x, y }, { x: a.x, y: a.y, width: a.width, height: a.height });
      });

      if (hitAnno) {
        sounds.playTrashScrap();
        deleteAnnotation(hitAnno.id);
      }
      return;
    }

    // Select Tool (V): Marquee selection when clicking empty space
    if (annotationSubTool === 'select') {
      setMarqueeBox({
        startX: x,
        startY: y,
        currentX: x,
        currentY: y,
      });
      if (!e.shiftKey) {
        clearAnnotationSelection();
      }
      return;
    }

    // Pen / Freehand Highlight
    if (annotationSubTool === 'draw' || annotationSubTool === 'highlight') {
      setIsDrawing(true);
      const initialPressure = e.pressure > 0 ? e.pressure : 0.5;
      setCurrentPoints([{ x, y, pressure: initialPressure }]);
      return;
    }

    // Text box Tool (T)
    if (annotationSubTool === 'text') {
      sounds.playStamp();
      addAnnotation({
        type: 'text',
        pageIndex,
        x,
        y,
        width: 0.25,
        height: 0.04,
        color: strokeColor,
        strokeWidth: 1,
        fontSize,
        text: 'Text',
        opacity,
        textAlign,
      });
      setAnnotationSubTool('select');
      return;
    }

    // Sticky note Tool
    if (annotationSubTool === 'sticky-note') {
      sounds.playStamp();
      addAnnotation({
        type: 'sticky-note',
        pageIndex,
        x,
        y,
        width: 0.04,
        height: 0.04,
        color: '#eab308',
        strokeWidth: 1,
        comment: 'Note',
        opacity: 1,
      });
      setAnnotationSubTool('select');
      return;
    }

    // Preset Stamps
    if (annotationSubTool === 'stamp') {
      sounds.playStamp();
      addAnnotation({
        type: 'stamp',
        pageIndex,
        x,
        y,
        width: 0.2,
        height: 0.06,
        color: strokeColor,
        strokeWidth: 3,
        stampText: 'APPROVED',
        opacity: 0.9,
      });
      setAnnotationSubTool('select');
      return;
    }

    // Image Upload Tool
    if (annotationSubTool === 'image') {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/png,image/jpeg';
      input.onchange = (uploadEvent) => {
        const file = (uploadEvent.target as HTMLInputElement).files?.[0];
        if (file) {
          const reader = new FileReader();
          reader.onload = (loadEvt) => {
            const dataUrl = loadEvt.target?.result as string;
            addAnnotation({
              type: 'image',
              pageIndex,
              x,
              y,
              width: 0.25,
              height: 0.2,
              imageDataUrl: dataUrl,
              strokeWidth: 0,
              color: 'transparent',
            });
          };
          reader.readAsDataURL(file);
        }
      };
      input.click();
      return;
    }

    // Geometric Shapes: Rectangle, Circle, Line, Arrow, Underline, Strikeout
    if (
      annotationSubTool === 'rect' ||
      annotationSubTool === 'circle' ||
      annotationSubTool === 'line' ||
      annotationSubTool === 'arrow' ||
      annotationSubTool === 'underline' ||
      annotationSubTool === 'strikeout'
    ) {
      setIsDrawing(true);
      setDragStart({ x, y });
    }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const { x, y } = getNormalizedCoords(e.clientX, e.clientY);
    if (pendingSignature) {
      setGhostPos({ x, y });
    }

    if (!isDrawing) return;

    // Palm rejection during stroke
    if (e.pointerType === 'touch') {
      const isPalm = (
        ((e as any).width && (e as any).width > 24) ||
        ((e as any).height && (e as any).height > 24) ||
        ((e.nativeEvent as any).radiusX && (e.nativeEvent as any).radiusX > 18) ||
        ((e.nativeEvent as any).radiusY && (e.nativeEvent as any).radiusY > 18)
      );
      if (isPalm) return;
    }

    // Coalesced pointer events for ultra-smooth ink strokes
    const events = (e.nativeEvent as any).getCoalescedEvents
      ? (e.nativeEvent as any).getCoalescedEvents()
      : [e];

    if (annotationSubTool === 'draw' || annotationSubTool === 'highlight') {
      const newPts: Point[] = [];
      for (const ev of events) {
        const coords = getNormalizedCoords(ev.clientX, ev.clientY);
        // Minimum distance threshold to filter jitter (< 2px normalized)
        const lastPt = currentPoints[currentPoints.length - 1] || newPts[newPts.length - 1];
        if (lastPt) {
          const distSq = (coords.x - lastPt.x) ** 2 + (coords.y - lastPt.y) ** 2;
          if (distSq < 0.000004) continue;
        }
        const pressure = ev.pressure > 0 ? ev.pressure : 0.5;
        newPts.push({ ...coords, pressure });
      }
      if (newPts.length > 0) {
        setCurrentPoints((prev) => [...prev, ...newPts]);
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    activePointersRef.current.delete(e.pointerId);
    if (activePointersRef.current.size < 2) {
      pinchStartRef.current = null;
    }

    if (!isDrawing) return;
    const { x, y } = getNormalizedCoords(e.clientX, e.clientY);

    if (annotationSubTool === 'draw' || annotationSubTool === 'highlight') {
      if (currentPoints.length > 1) {
        // Ramer-Douglas-Peucker simplification to keep stroke byte budgets small
        const simplified = simplifyPoints(currentPoints, 0.001);
        const isHighlight = annotationSubTool === 'highlight';

        addAnnotation({
          type: annotationSubTool,
          pageIndex,
          x: 0,
          y: 0,
          width: 1,
          height: 1,
          points: simplified,
          color: strokeColor,
          strokeWidth: isHighlight ? 16 : strokeWidth,
          opacity: isHighlight ? 0.45 : opacity,
        });
      }
      setCurrentPoints([]);
    } else if (
      (annotationSubTool === 'rect' ||
        annotationSubTool === 'circle' ||
        annotationSubTool === 'line' ||
        annotationSubTool === 'arrow' ||
        annotationSubTool === 'underline' ||
        annotationSubTool === 'strikeout') &&
      dragStart
    ) {
      const w = Math.abs(x - dragStart.x);
      const h = Math.abs(y - dragStart.y);

      if (w > 0.005 || h > 0.005) {
        addAnnotation({
          type: annotationSubTool,
          pageIndex,
          x: Math.min(dragStart.x, x),
          y: Math.min(dragStart.y, y),
          width: Math.max(0.01, w),
          height: Math.max(0.01, h),
          color: strokeColor,
          fillColor: fillColor !== 'transparent' ? fillColor : undefined,
          strokeWidth,
          lineStyle,
          arrowHeadEnd: annotationSubTool === 'arrow' ? arrowHeadStyle : undefined,
          opacity,
        });
      }
      setDragStart(null);
    }

    setIsDrawing(false);
  };

  // Find the primary selected annotation for the contextual toolbar
  const primarySelectedAnno = pageAnnos.find((a) => selectedAnnotationIds.includes(a.id));

  return (
    <div
      ref={containerRef}
      onContextMenu={(e) => e.preventDefault()}
      className={`absolute inset-0 z-20 ${
        activeTool === 'annotate' || activeTool === 'sign'
          ? annotationSubTool === 'select'
            ? 'cursor-default pointer-events-auto'
            : annotationSubTool === 'eraser'
            ? 'cursor-crosshair pointer-events-auto'
            : 'cursor-crosshair pointer-events-auto'
          : 'pointer-events-none'
      }`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
    >
      {/* Visual Alignment Guides */}
      {activeGuides.vertical !== undefined && (
        <div
          className="absolute top-0 bottom-0 border-l border-dashed border-accent z-40 pointer-events-none"
          style={{ left: `${activeGuides.vertical * 100}%` }}
        />
      )}
      {activeGuides.horizontal !== undefined && (
        <div
          className="absolute left-0 right-0 border-t border-dashed border-accent z-40 pointer-events-none"
          style={{ top: `${activeGuides.horizontal * 100}%` }}
        />
      )}

      {/* Marquee Selection Rectangle */}
      {marqueeBox && (
        <div
          className="absolute border border-dashed border-accent bg-accent/15 pointer-events-none z-30"
          style={{
            left: `${Math.min(marqueeBox.startX, marqueeBox.currentX) * 100}%`,
            top: `${Math.min(marqueeBox.startY, marqueeBox.currentY) * 100}%`,
            width: `${Math.abs(marqueeBox.currentX - marqueeBox.startX) * 100}%`,
            height: `${Math.abs(marqueeBox.currentY - marqueeBox.startY) * 100}%`,
          }}
        />
      )}

      {/* Tap-to-Place Ghost Preview (Requirement 2.1) */}
      {pendingSignature && ghostPos && (
        <div
          data-testid="ghost-signature-preview"
          className="absolute pointer-events-none z-50 border-2 border-dashed border-accent bg-accent/15 rounded-md shadow-2xl flex flex-col items-center justify-center p-1 backdrop-blur-xs transition-transform duration-75"
          style={{
            left: `${Math.max(0, Math.min(0.70, ghostPos.x - 0.15)) * 100}%`,
            top: `${Math.max(0, Math.min(0.88, ghostPos.y - 0.06)) * 100}%`,
            width: '30%',
            height: '12%',
          }}
        >
          <img
            src={pendingSignature}
            alt="Ghost signature preview"
            className="w-full h-full object-contain opacity-75 pointer-events-none"
          />
          <div className="absolute -bottom-7 px-2 py-0.5 rounded-full bg-paper-900 text-white dark:bg-paper-100 dark:text-paper-900 text-[10px] font-sans font-bold shadow-md whitespace-nowrap">
            Tap to place signature here
          </div>
        </div>
      )}

      {/* Existing Page Annotations */}
      {pageAnnos.map((anno) => {
        const isSelected = selectedAnnotationIds.includes(anno.id);

        // Vector Ink (Draw / Pen) or Freehand Highlight
        if (anno.type === 'draw' || anno.type === 'highlight') {
          if (!anno.points || anno.points.length < 2) return null;
          const isHighlight = anno.type === 'highlight';
          const pathD = smoothPointsToSvgPath(anno.points, canvasWidth, canvasHeight);

          return (
            <svg
              key={anno.id}
              data-annotation="true"
              className="absolute inset-0 w-full h-full pointer-events-auto"
              style={isHighlight ? { mixBlendMode: 'multiply' } : undefined}
              onClick={(e) => {
                e.stopPropagation();
                toggleAnnotationSelection(anno.id, e.shiftKey);
              }}
            >
              <path
                d={pathD}
                stroke={anno.color}
                strokeWidth={isHighlight ? 16 : anno.strokeWidth || 3}
                strokeOpacity={isHighlight ? 0.45 : (anno.opacity ?? 1)}
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
                className={isSelected ? 'filter drop-shadow-[0_0_2px_var(--color-accent)]' : ''}
              />
            </svg>
          );
        }

        // Rectangles and Circles / Ellipses
        if (anno.type === 'rect' || anno.type === 'circle') {
          const isCircle = anno.type === 'circle';
          return (
            <div
              key={anno.id}
              data-annotation="true"
              onClick={(e) => {
                e.stopPropagation();
                toggleAnnotationSelection(anno.id, e.shiftKey);
              }}
              onPointerDown={(e) => {
                if (anno.isLocked) return;
                e.stopPropagation();
                if (!selectedAnnotationIds.includes(anno.id)) {
                  toggleAnnotationSelection(anno.id, e.shiftKey);
                }
                const { x, y } = getNormalizedCoords(e.clientX, e.clientY);
                setDraggingAnno({
                  id: anno.id,
                  startX: x,
                  startY: y,
                  initialAnnos: pageAnnos
                    .filter((a) => selectedAnnotationIds.includes(a.id) || a.id === anno.id)
                    .map((a) => ({ id: a.id, origX: a.x, origY: a.y })),
                });
              }}
              className={`absolute pointer-events-auto cursor-move transition-shadow ${
                isCircle ? 'rounded-full' : 'rounded-none'
              } ${isSelected ? 'ring-2 ring-accent ring-offset-1' : ''}`}
              style={{
                left: `${anno.x * 100}%`,
                top: `${anno.y * 100}%`,
                width: `${anno.width * 100}%`,
                height: `${anno.height * 100}%`,
                borderWidth: `${anno.strokeWidth || 2}px`,
                borderColor: anno.color,
                borderStyle: anno.lineStyle || 'solid',
                backgroundColor: anno.fillColor || 'transparent',
                opacity: anno.opacity ?? 1,
              }}
            >
              {/* 8 Resize Handles on Selection with >= 44px mobile touch targets (Requirement 2.1) */}
              {isSelected && !anno.isLocked && (
                <>
                  {(['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'] as const).map((handle) => {
                    const pos =
                      handle === 'nw' ? '-top-3.5 -left-3.5' :
                      handle === 'n' ? '-top-3.5 left-1/2 -translate-x-1/2' :
                      handle === 'ne' ? '-top-3.5 -right-3.5' :
                      handle === 'e' ? 'top-1/2 -right-3.5 -translate-y-1/2' :
                      handle === 'se' ? '-bottom-3.5 -right-3.5' :
                      handle === 's' ? '-bottom-3.5 left-1/2 -translate-x-1/2' :
                      handle === 'sw' ? '-bottom-3.5 -left-3.5' :
                      'top-1/2 -left-3.5 -translate-y-1/2';
                    const cursor =
                      handle === 'n' || handle === 's' ? 'cursor-ns-resize' :
                      handle === 'e' || handle === 'w' ? 'cursor-ew-resize' :
                      handle === 'nw' || handle === 'se' ? 'cursor-nwse-resize' : 'cursor-nesw-resize';
                    return (
                      <div
                        key={handle}
                        data-handle="true"
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          const { x, y } = getNormalizedCoords(e.clientX, e.clientY);
                          setResizingAnno({
                            id: anno.id,
                            handle,
                            startX: x,
                            startY: y,
                            origX: anno.x,
                            origY: anno.y,
                            origW: anno.width,
                            origH: anno.height,
                            aspectRatio: anno.width / (anno.height || 0.01),
                          });
                        }}
                        className={`absolute ${pos} min-h-[44px] min-w-[44px] flex items-center justify-center z-30 ${cursor}`}
                        title={`Drag to resize (${handle})`}
                        aria-label={`Resize handle ${handle}`}
                      >
                        <div className="w-3.5 h-3.5 bg-accent border-2 border-white rounded-xs shadow-xs pointer-events-none" />
                      </div>
                    );
                  })}
                </>
              )}
            </div>
          );
        }

        // Lines and Arrows
        if (anno.type === 'line' || anno.type === 'arrow' || anno.type === 'underline' || anno.type === 'strikeout') {
          return (
            <svg
              key={anno.id}
              data-annotation="true"
              className="absolute inset-0 w-full h-full pointer-events-auto"
              onClick={(e) => {
                e.stopPropagation();
                toggleAnnotationSelection(anno.id, e.shiftKey);
              }}
            >
              <defs>
                <marker
                  id={`arrow-${anno.id}`}
                  viewBox="0 0 10 10"
                  refX="5"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 0 L 10 5 L 0 10 z" fill={anno.color} />
                </marker>
              </defs>
              <line
                x1={anno.x * canvasWidth}
                y1={(anno.y + (anno.type === 'strikeout' ? anno.height / 2 : anno.height)) * canvasHeight}
                x2={(anno.x + anno.width) * canvasWidth}
                y2={anno.y * canvasHeight}
                stroke={anno.color}
                strokeWidth={anno.strokeWidth || 2}
                strokeDasharray={anno.lineStyle === 'dashed' ? '6 4' : anno.lineStyle === 'dotted' ? '2 2' : undefined}
                markerEnd={anno.type === 'arrow' ? `url(#arrow-${anno.id})` : undefined}
                className={isSelected ? 'filter drop-shadow-[0_0_2px_var(--color-accent)]' : ''}
              />
            </svg>
          );
        }

        // Text box (T)
        if (anno.type === 'text') {
          return (
            <div
              key={anno.id}
              data-annotation="true"
              onClick={(e) => {
                e.stopPropagation();
                toggleAnnotationSelection(anno.id, e.shiftKey);
              }}
              onPointerDown={(e) => {
                if (anno.isLocked) return;
                e.stopPropagation();
                if (!selectedAnnotationIds.includes(anno.id)) {
                  toggleAnnotationSelection(anno.id, e.shiftKey);
                }
                const { x, y } = getNormalizedCoords(e.clientX, e.clientY);
                setDraggingAnno({
                  id: anno.id,
                  startX: x,
                  startY: y,
                  initialAnnos: pageAnnos
                    .filter((a) => selectedAnnotationIds.includes(a.id) || a.id === anno.id)
                    .map((a) => ({ id: a.id, origX: a.x, origY: a.y })),
                });
              }}
              className={`absolute pointer-events-auto leading-normal cursor-move select-text ${
                isSelected ? 'ring-2 ring-accent p-1 rounded-sm' : ''
              }`}
              style={{
                left: `${anno.x * 100}%`,
                top: `${anno.y * 100}%`,
                color: anno.color,
                fontSize: `${anno.fontSize || 14}px`,
                fontFamily: anno.fontFamily || 'sans-serif',
                fontWeight: anno.fontWeight || 'normal',
                fontStyle: anno.fontStyle || 'normal',
                textAlign: anno.textAlign || 'left',
                opacity: anno.opacity ?? 1,
              }}
            >
              {anno.text}
            </div>
          );
        }

        // Sticky note (Text annotation)
        if (anno.type === 'sticky-note') {
          const isOpen = activeCommentId === anno.id;
          return (
            <div
              key={anno.id}
              data-annotation="true"
              style={{
                left: `${anno.x * 100}%`,
                top: `${anno.y * 100}%`,
              }}
              className="absolute pointer-events-auto z-30"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => {
                  setActiveCommentId(isOpen ? null : anno.id);
                  setCommentDraft(anno.comment || '');
                }}
                className={`w-7 h-7 rounded-full bg-amber-400 hover:bg-amber-500 text-amber-950 flex items-center justify-center shadow-md transition-transform active:scale-95 ${
                  isSelected ? 'ring-2 ring-accent' : ''
                }`}
                title="Sticky Note (Click to view comment)"
              >
                <MessageSquare className="w-3.5 h-3.5 fill-amber-950" />
              </button>

              {/* Comment popover */}
              {isOpen && (
                <div className="absolute left-8 top-0 w-60 p-3 bg-yellow-100 dark:bg-yellow-950/90 text-yellow-950 dark:text-yellow-100 border border-yellow-300 dark:border-yellow-700 rounded-lg shadow-xl text-xs font-sans space-y-2 z-50 animate-float-up">
                  <div className="flex items-center justify-between font-bold text-[11px] text-yellow-800 dark:text-yellow-300">
                    <span>Note Comment</span>
                    <button
                      type="button"
                      onClick={() => setActiveCommentId(null)}
                      className="p-0.5 rounded hover:bg-yellow-200 dark:hover:bg-yellow-900"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                  <textarea
                    value={commentDraft}
                    onChange={(e) => setCommentDraft(e.target.value)}
                    rows={3}
                    className="w-full p-1.5 text-xs bg-white/80 dark:bg-black/40 rounded border border-yellow-300 dark:border-yellow-800 outline-none resize-none"
                    placeholder="Type note comment..."
                  />
                  <div className="flex justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        updateAnnotation(anno.id, { comment: commentDraft.trim() });
                        setActiveCommentId(null);
                      }}
                      className="px-2.5 py-1 bg-yellow-400 hover:bg-yellow-500 text-yellow-950 font-bold rounded text-[11px] shadow-xs"
                    >
                      Save
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        }

        // Stamps: Approved, Draft, Confidential, Final, Custom
        if (anno.type === 'stamp') {
          return (
            <div
              key={anno.id}
              onClick={(e) => {
                e.stopPropagation();
                toggleAnnotationSelection(anno.id, e.shiftKey);
              }}
              onPointerDown={(e) => {
                if (anno.isLocked) return;
                e.stopPropagation();
                if (!selectedAnnotationIds.includes(anno.id)) {
                  toggleAnnotationSelection(anno.id, e.shiftKey);
                }
                const { x, y } = getNormalizedCoords(e.clientX, e.clientY);
                setDraggingAnno({
                  id: anno.id,
                  startX: x,
                  startY: y,
                  initialAnnos: pageAnnos
                    .filter((a) => selectedAnnotationIds.includes(a.id) || a.id === anno.id)
                    .map((a) => ({ id: a.id, origX: a.x, origY: a.y })),
                });
              }}
              className={`absolute pointer-events-auto cursor-move font-sans font-black uppercase tracking-widest px-3 py-1.5 border-4 rounded-md select-none transform -rotate-6 transition-all ${
                isSelected ? 'ring-2 ring-accent' : ''
              }`}
              style={{
                left: `${anno.x * 100}%`,
                top: `${anno.y * 100}%`,
                color: anno.color,
                borderColor: anno.color,
                opacity: anno.opacity ?? 0.85,
              }}
            >
              {anno.stampText || 'APPROVED'}
            </div>
          );
        }

        // Signatures and Images
        if (anno.type === 'signature' || anno.type === 'image') {
          return (
            <div
              key={anno.id}
              data-annotation="true"
              onClick={(e) => { e.stopPropagation(); toggleAnnotationSelection(anno.id, e.shiftKey); }}
              onPointerDown={(e) => {
                if (anno.isLocked) return;
                e.stopPropagation();
                if (!selectedAnnotationIds.includes(anno.id)) toggleAnnotationSelection(anno.id, e.shiftKey);
                const { x, y } = getNormalizedCoords(e.clientX, e.clientY);
                setDraggingAnno({
                  id: anno.id,
                  startX: x,
                  startY: y,
                  initialAnnos: pageAnnos
                    .filter((a) => selectedAnnotationIds.includes(a.id) || a.id === anno.id)
                    .map((a) => ({ id: a.id, origX: a.x, origY: a.y })),
                });
              }}
              className={`absolute pointer-events-auto cursor-move select-none bg-transparent ${
                isSelected ? 'ring-2 ring-accent rounded-sm' : ''
              }`}
              style={{
                left: `${anno.x * 100}%`,
                top: `${anno.y * 100}%`,
                width: `${anno.width * 100}%`,
                height: `${anno.height * 100}%`,
                transform: anno.rotation ? `rotate(${anno.rotation}deg)` : undefined,
              }}
            >
              <img
                src={anno.imageDataUrl}
                alt="Signature or image mark"
                className="w-full h-full object-contain pointer-events-none select-none bg-transparent"
              />
              {isSelected && !anno.isLocked && (
                <>
                  {/* Top Rotate Handle */}
                  <div
                    data-handle="true"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      updateAnnotation(anno.id, {
                        rotation: ((anno.rotation || 0) + 90) % 360,
                      });
                    }}
                    className="absolute -top-7 left-1/2 -translate-x-1/2 min-h-[44px] min-w-[44px] flex items-center justify-center z-30 cursor-pointer"
                    title="Tap to rotate 90°"
                    aria-label="Rotate signature"
                  >
                    <div className="w-5 h-5 bg-paper-100 dark:bg-paper-800 border border-accent rounded-full shadow-md flex items-center justify-center text-accent">
                      <RotateCw className="w-3 h-3" />
                    </div>
                  </div>

                  {/* 4 Corner Handles with >= 44px touch hit area */}
                  {(['nw', 'ne', 'se', 'sw'] as const).map((handle) => {
                    const pos =
                      handle === 'nw' ? '-top-3 -left-3' :
                      handle === 'ne' ? '-top-3 -right-3' :
                      handle === 'se' ? '-bottom-3 -right-3' :
                      '-bottom-3 -left-3';
                    const cursor =
                      handle === 'nw' || handle === 'se' ? 'cursor-nwse-resize' : 'cursor-nesw-resize';
                    return (
                      <div
                        key={handle}
                        data-handle="true"
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          const { x, y } = getNormalizedCoords(e.clientX, e.clientY);
                          setResizingAnno({
                            id: anno.id,
                            handle,
                            startX: x,
                            startY: y,
                            origX: anno.x,
                            origY: anno.y,
                            origW: anno.width,
                            origH: anno.height,
                            aspectRatio: anno.width / (anno.height || 0.01),
                          });
                        }}
                        className={`absolute ${pos} min-h-[44px] min-w-[44px] flex items-center justify-center z-30 ${cursor}`}
                        title="Drag to resize"
                        aria-label={`Resize ${handle}`}
                      >
                        <div className="w-3.5 h-3.5 bg-accent border-2 border-white rounded-full shadow-sm pointer-events-none" />
                      </div>
                    );
                  })}
                </>
              )}
            </div>
          );
        }

        // Text Edit in-place overlays
        if (anno.type === 'text-edit') {
          const pad = anno.maskPadding ?? 16;
          const origW = anno.width * canvasWidth;
          const origH = anno.height * canvasHeight;
          const minW = Math.max(origW + pad * 2, 40);
          const minH = Math.max(origH + 6, (anno.fontSize || 14) + 6);
          const isSerif = anno.fontFamily === 'serif';
          const isMono = anno.fontFamily === 'monospace';

          return (
            <div
              key={anno.id}
              onClick={(e) => {
                e.stopPropagation();
                toggleAnnotationSelection(anno.id, e.shiftKey);
                if (onEditTextAnnotation) onEditTextAnnotation(anno);
              }}
              className={`absolute pointer-events-auto rounded-xs flex items-center z-20 cursor-pointer shadow-xs transition-shadow group ${
                isSelected ? 'ring-2 ring-blue-500' : 'hover:ring-1 hover:ring-blue-400'
              }`}
              style={{
                left: `${anno.x * 100}%`,
                top: `${anno.y * 100}%`,
                transform: `translateX(-${pad}px) translateY(-2px)`,
                minWidth: `${minW}px`,
                minHeight: `${minH}px`,
                padding: '2px 8px',
                fontSize: `${anno.fontSize}px`,
                fontFamily: isSerif ? 'Georgia, serif' : isMono ? 'monospace' : 'sans-serif',
                fontWeight: anno.fontWeight || 'normal',
                fontStyle: anno.fontStyle || 'normal',
                color: anno.color,
                backgroundColor: anno.backgroundColor || '#ffffff',
                border: '1px solid rgba(59, 130, 246, 0.5)',
              }}
              title="Click to edit text line"
            >
              <span className="leading-none select-text whitespace-nowrap">{anno.text}</span>
            </div>
          );
        }

        return null;
      })}

      {/* In-progress drawing preview */}
      {isDrawing && currentPoints.length > 1 && (
        <svg
          className="absolute inset-0 w-full h-full pointer-events-none"
          style={annotationSubTool === 'highlight' ? { mixBlendMode: 'multiply' } : undefined}
        >
          <path
            d={smoothPointsToSvgPath(currentPoints, canvasWidth, canvasHeight)}
            stroke={strokeColor}
            strokeWidth={annotationSubTool === 'highlight' ? 16 : strokeWidth}
            strokeOpacity={annotationSubTool === 'highlight' ? 0.45 : opacity}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </svg>
      )}

      {/* Floating Contextual Properties Toolbar for Selected Object (Requirement 2.1 - Collision-Aware) */}
      {primarySelectedAnno && (
        <div
          data-testid="annotation-context-toolbar"
          onPointerDown={(e) => e.stopPropagation()}
          onPointerUp={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          className="absolute z-50 flex flex-wrap items-center gap-1.5 max-w-[94%] p-1.5 bg-paper-50 dark:bg-paper-900 border-2 border-paper-900 dark:border-paper-700 rounded-xl shadow-2xl text-xs font-sans select-none animate-float-up"
          style={{
            left: `${Math.max(0.02, Math.min(0.70, primarySelectedAnno.x)) * 100}%`,
            top: `${
              primarySelectedAnno.y < 0.12
                ? (primarySelectedAnno.y + (primarySelectedAnno.height || 0.05) + 0.02) * 100
                : (primarySelectedAnno.y - 0.08) * 100
            }%`,
          }}
        >
          {/* Stroke Color Picker */}
          <input
            type="color"
            value={primarySelectedAnno.color}
            onChange={(e) => updateAnnotation(primarySelectedAnno.id, { color: e.target.value })}
            className="w-6 h-6 rounded border border-paper-400 p-0 cursor-pointer shrink-0"
            title="Stroke Color"
          />

          {/* Recent Colors Swatches */}
          <div className="flex items-center gap-1 border-r border-paper-300 dark:border-paper-700 pr-1.5 shrink-0">
            {recentColors.slice(0, 4).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => updateAnnotation(primarySelectedAnno.id, { color: c })}
                className="w-4 h-4 rounded-full border border-black/20"
                style={{ backgroundColor: c }}
                title={`Color: ${c}`}
              />
            ))}
          </div>

          {/* Stroke Width Selector */}
          <div className="flex items-center gap-1 border-r border-paper-300 dark:border-paper-700 pr-1.5 shrink-0">
            {[1, 2, 4, 8].map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => updateAnnotation(primarySelectedAnno.id, { strokeWidth: w })}
                className={`w-5 h-5 rounded flex items-center justify-center text-[10px] font-bold ${
                  primarySelectedAnno.strokeWidth === w
                    ? 'bg-paper-900 text-white dark:bg-paper-100 dark:text-paper-900'
                    : 'bg-paper-200 dark:bg-paper-800'
                }`}
              >
                {w}
              </button>
            ))}
          </div>

          {/* Z-Order Buttons */}
          <button
            type="button"
            onClick={() => bringForward(primarySelectedAnno.id)}
            className="p-1 rounded hover:bg-paper-200 dark:hover:bg-paper-800 text-paper-700 dark:text-paper-300"
            title="Bring Forward"
          >
            <ArrowUp className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => sendBackward(primarySelectedAnno.id)}
            className="p-1 rounded hover:bg-paper-200 dark:hover:bg-paper-800 text-paper-700 dark:text-paper-300"
            title="Send Backward"
          >
            <ArrowDown className="w-3.5 h-3.5" />
          </button>

          {/* Lock Toggle */}
          <button
            type="button"
            onClick={() => toggleLockAnnotation(primarySelectedAnno.id)}
            className={`p-1 rounded hover:bg-paper-200 dark:hover:bg-paper-800 ${
              primarySelectedAnno.isLocked ? 'text-amber-600 font-bold' : 'text-paper-600'
            }`}
            title={primarySelectedAnno.isLocked ? 'Locked (Click to Unlock)' : 'Lock object'}
          >
            {primarySelectedAnno.isLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
          </button>

          {/* Duplicate Button */}
          <button
            type="button"
            onClick={duplicateSelectedAnnotations}
            className="p-1 rounded hover:bg-paper-200 dark:hover:bg-paper-800 text-paper-700 dark:text-paper-300"
            title="Duplicate (Ctrl+D)"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>

          {/* Delete Button */}
          <button
            type="button"
            onClick={deleteSelectedAnnotations}
            className="p-1 rounded hover:bg-red-100 text-red-600 dark:hover:bg-red-950/40"
            title="Delete (Delete / Backspace)"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
