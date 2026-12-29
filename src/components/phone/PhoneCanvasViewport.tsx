import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useEditorStore } from '../../store/editorStore';
import { useMascot } from '../../context/MascotContext';
import { pdfRenderer, RenderPageResult } from '../../services/pdfRenderer';
import { renderScheduler } from '../../services/renderScheduler';
import { AnnotationLayer } from '../editor/AnnotationLayer';
import { CropOverlay } from '../editor/CropOverlay';
import { useCropStore } from '../../store/cropStore';
import { FloatingObjectToolbar } from './FloatingObjectToolbar';
import { PhonePageNavigator } from './PhonePageNavigator';
import { Maximize2, RefreshCw, AlertCircle, Clock, ChevronLeft, ChevronRight } from 'lucide-react';
import { toastManager } from '../../services/toastManager';

interface PhoneCanvasViewportProps {
  onOpenTextEdit?: (item: any) => void;
}

export const PhoneCanvasViewport: React.FC<PhoneCanvasViewportProps> = ({
  onOpenTextEdit,
}) => {
  const {
    pages,
    currentPageIndex,
    setCurrentPageIndex,
    activeTool,
    setActiveTool,
    sourceDocs,
    annotations,
    redactions,
    watermark,
    pageNumbers,
    touchMode,
    redactTouchMode,
    showTextAreas,
    setFormFieldsForPage,
    removeRedaction,
    addRedaction,
    isGestureActive,
    setIsGestureActive,
  } = useEditorStore();

  const { clipSide, emit } = useMascot();

  const containerRef = useRef<HTMLDivElement>(null);
  const pageWrapperRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Overlay state: page indicator auto-fades after 2s of inactivity (Requirement A2)
  const [pageIndicatorVisible, setPageIndicatorVisible] = useState(true);
  const pageFadeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const gestureEndTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showPageIndicatorBriefly = useCallback(() => {
    setPageIndicatorVisible(true);
    if (pageFadeTimerRef.current) clearTimeout(pageFadeTimerRef.current);
    pageFadeTimerRef.current = setTimeout(() => {
      setPageIndicatorVisible(false);
    }, 2000);
  }, []);

  useEffect(() => {
    showPageIndicatorBriefly();
  }, [currentPageIndex, showPageIndicatorBriefly]);

  // Transform state (Requirement M1.5) + live mutable ref for stale-free 60-120Hz gestures
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [scale, setScale] = useState(1);
  const [fitScale, setFitScale] = useState(1);
  const [isFitted, setIsFitted] = useState(true);
  const isUserMovedRef = useRef(false);
  const transformRef = useRef({ pan: { x: 0, y: 0 }, scale: 1 });
  const lastViewportWidthRef = useRef<number>(typeof window !== 'undefined' ? window.innerWidth : 0);

  // Keep transformRef in sync whenever state changes externally
  useEffect(() => {
    transformRef.current = { pan, scale };
  }, [pan, scale]);

  // Canvas dimension state
  const [canvasDims, setCanvasDims] = useState<{ width: number; height: number }>({ width: 0, height: 0 });
  const [isRendering, setIsRendering] = useState(false);
  const [renderSlowWarning, setRenderSlowWarning] = useState(false);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [textItems, setTextItems] = useState<any[]>([]);
  const [nearTapIndex, setNearTapIndex] = useState<number | null>(null);

  // Redaction selection & drawing on mobile
  const [selectedRedactId, setSelectedRedactId] = useState<string | null>(null);
  const [currentRedactBox, setCurrentRedactBox] = useState<{ x: number; y: number; width: number; height: number } | null>(null);
  const redactDragRef = useRef<{ startX: number; startY: number; origBox?: any } | null>(null);

  const activePage = pages[currentPageIndex];
  const cropDraft = useCropStore((s) => s.drafts[currentPageIndex]);
  const isCroppingActive = activeTool === 'crop' && (Boolean(cropDraft) || !activePage?.crop);
  const appliedCrop = !isCroppingActive && activePage?.crop ? activePage.crop : null;
  const renderSeqRef = useRef(0);
  const renderTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTapRef = useRef<{ time: number; x: number; y: number } | null>(null);

  // Pointer tracking for multi-touch (pinch-to-zoom & two-finger pan)
  const activePointersRef = useRef<Map<number, { x: number; y: number; type: string }>>(new Map());
  const prevPinchDistRef = useRef<number | null>(null);
  const prevPinchMidRef = useRef<{ x: number; y: number } | null>(null);
  const singlePointerStartRef = useRef<{ x: number; y: number; startPanX: number; startPanY: number } | null>(null);

  // RAF throttling for buttery 60fps pan & zoom on mobile low-end devices
  const rafMoveRef = useRef<number | null>(null);
  const pendingTransformRef = useRef<{ pan: { x: number; y: number }; scale: number } | null>(null);

  const scheduleTransformUpdate = useCallback((newPan: { x: number; y: number }, newScale: number) => {
    transformRef.current = { pan: newPan, scale: newScale };
    pendingTransformRef.current = { pan: newPan, scale: newScale };
    if (rafMoveRef.current === null) {
      rafMoveRef.current = requestAnimationFrame(() => {
        if (pendingTransformRef.current && pageWrapperRef.current) {
          const { pan: p, scale: s } = pendingTransformRef.current;
          pageWrapperRef.current.style.transform = `translate3d(${p.x}px, ${p.y}px, 0) scale(${s})`;
        }
        rafMoveRef.current = null;
      });
    }
  }, []);

  // Check if a drawing tool is currently active
  const isDrawingTool =
    (activeTool === 'annotate' && touchMode === 'draw') ||
    (activeTool === 'redact' && redactTouchMode === 'draw');

  // Clamp pan so page can never leave the view completely (Requirement M1.5)
  const clampPan = useCallback(
    (targetX: number, targetY: number, targetScale: number): { x: number; y: number } => {
      const container = containerRef.current;
      if (!container || canvasDims.width === 0 || canvasDims.height === 0) {
        return { x: targetX, y: targetY };
      }

      const cW = container.clientWidth;
      const cH = container.clientHeight;
      const pW = canvasDims.width * targetScale;
      const pH = canvasDims.height * targetScale;

      // Keep at least 48px visible inside the viewport bounds
      const minX = -(pW - 48);
      const maxX = cW - 48;
      const minY = -(pH - 48);
      const maxY = cH - 48;

      // If page is smaller than container, allow centering
      const effectiveMinX = pW < cW ? (cW - pW) / 2 - 32 : minX;
      const effectiveMaxX = pW < cW ? (cW - pW) / 2 + 32 : maxX;
      const effectiveMinY = pH < cH ? Math.max(12, (cH - pH) / 2 - 32) : minY;
      const effectiveMaxY = pH < cH ? Math.max(12, (cH - pH) / 2 + 32) : maxY;

      return {
        x: Math.max(effectiveMinX, Math.min(effectiveMaxX, targetX)),
        y: Math.max(effectiveMinY, Math.min(effectiveMaxY, targetY)),
      };
    },
    [canvasDims]
  );

  // Fit Width calculation (Requirement M1.5)
  const computeFit = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;

    const cW = container.clientWidth;
    const cH = container.clientHeight;
    if (cW <= 0 || cH <= 0) return;

    const baseW = canvasDims.width > 0 ? canvasDims.width : 595;
    const baseH = canvasDims.height > 0 ? canvasDims.height : 842;

    // 16px total padding (8px each side)
    const targetScale = Math.min(3.0, Math.max(0.2, (cW - 16) / baseW));
    const targetPanX = (cW - baseW * targetScale) / 2;
    const targetPanY = Math.max(12, (cH - baseH * targetScale) / 2);

    setFitScale(targetScale);
    return {
      scale: targetScale,
      pan: { x: targetPanX, y: targetPanY },
    };
  }, [canvasDims]);

  // Reset to Fit Width
  const resetToFit = useCallback(() => {
    const fit = computeFit();
    if (fit) {
      setScale(fit.scale);
      setPan(fit.pan);
      setIsFitted(true);
      isUserMovedRef.current = false;
    }
  }, [computeFit]);

  // Trigger Fit Width on open, orientation change, and real horizontal resize (ignore soft-keyboard height jumps)
  useEffect(() => {
    const handleResize = () => {
      const nextWidth = window.innerWidth;
      if (nextWidth === lastViewportWidthRef.current) {
        return;
      }
      lastViewportWidthRef.current = nextWidth;
      if (!isUserMovedRef.current) {
        resetToFit();
      } else {
        setPan((prev) => clampPan(prev.x, prev.y, transformRef.current.scale));
      }
    };

    const handleOrientation = () => {
      lastViewportWidthRef.current = window.innerWidth;
      if (!isUserMovedRef.current) {
        resetToFit();
      } else {
        setPan((prev) => clampPan(prev.x, prev.y, transformRef.current.scale));
      }
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleOrientation);
    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleOrientation);
    };
  }, [resetToFit, clampPan]);

  // Track tool switches: restore crisp Fit Width when exiting edit-text mode
  const prevToolRef = useRef(activeTool);
  useEffect(() => {
    if (prevToolRef.current === 'edit-text' && activeTool !== 'edit-text') {
      resetToFit();
    }
    prevToolRef.current = activeTool;
  }, [activeTool, resetToFit]);

  // Prevent browser/page-level zoom on mobile canvas (iOS Safari gesture events & trackpad pinch)
  // so only the PDF page zooms inside the viewport while chrome stays fixed.
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const preventGesture = (e: Event) => {
      e.preventDefault();
    };

    const handlePinchWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const cRect = el.getBoundingClientRect();
      const midX = e.clientX - cRect.left;
      const midY = e.clientY - cRect.top;
      const curScale = transformRef.current.scale;
      const curPan = transformRef.current.pan;
      const factor = Math.exp(-e.deltaY * 0.005);
      const newScale = Math.max(fitScale * 0.4, Math.min(4.0, curScale * factor));
      const pageAnchorX = (midX - curPan.x) / curScale;
      const pageAnchorY = (midY - curPan.y) / curScale;
      const clamped = clampPan(midX - pageAnchorX * newScale, midY - pageAnchorY * newScale, newScale);
      scheduleTransformUpdate(clamped, newScale);
      setIsFitted(false);
      isUserMovedRef.current = true;
    };

    el.addEventListener('wheel', handlePinchWheel, { passive: false });
    el.addEventListener('gesturestart', preventGesture, { passive: false });
    el.addEventListener('gesturechange', preventGesture, { passive: false });
    el.addEventListener('gestureend', preventGesture, { passive: false });

    return () => {
      el.removeEventListener('wheel', handlePinchWheel);
      el.removeEventListener('gesturestart', preventGesture);
      el.removeEventListener('gesturechange', preventGesture);
      el.removeEventListener('gestureend', preventGesture);
    };
  }, [fitScale, clampPan, scheduleTransformUpdate]);

  // Page change: reset to fit unless user has locked view
  useEffect(() => {
    if (!isUserMovedRef.current) {
      resetToFit();
    }
  }, [currentPageIndex, resetToFit]);

  // Keyboard page navigation (ArrowLeft / ArrowRight / PageUp / PageDown)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const activeTag = (document.activeElement?.tagName || '').toLowerCase();
      if (
        activeTag === 'input' ||
        activeTag === 'textarea' ||
        (document.activeElement as HTMLElement)?.isContentEditable
      ) {
        return;
      }

      if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        if (currentPageIndex < pages.length - 1) {
          e.preventDefault();
          setCurrentPageIndex(currentPageIndex + 1);
        }
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        if (currentPageIndex > 0) {
          e.preventDefault();
          setCurrentPageIndex(currentPageIndex - 1);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentPageIndex, pages.length, setCurrentPageIndex]);

  // Active page attributes
  const activePageId = activePage?.id;
  const activeSourceDocId = activePage?.sourceDocId;
  const activeSourcePageIndex = activePage?.sourcePageIndex;
  const activeRotation = activePage?.rotation || 0;
  const activeDocBytes = activeSourceDocId ? sourceDocs[activeSourceDocId] : null;

  const resetToFitRef = useRef(resetToFit);
  resetToFitRef.current = resetToFit;

  // Page Rendering with 10-second timeout recovery (Requirement M1.7)
  const loadAndRenderPage = useCallback(async () => {
    if (!activeSourceDocId || !activeDocBytes || activeSourcePageIndex === undefined) return;

    const seq = ++renderSeqRef.current;
    setIsRendering(true);
    setRenderSlowWarning(false);
    setRenderError(null);

    // 10-second timeout timer (Requirement M1.7)
    if (renderTimeoutRef.current) clearTimeout(renderTimeoutRef.current);
    renderTimeoutRef.current = setTimeout(() => {
      if (seq === renderSeqRef.current) {
        setRenderSlowWarning(true);
      }
    }, 10000);

    try {
      const docProxy = await pdfRenderer.loadDocument(activeDocBytes, activeSourceDocId);
      if (seq !== renderSeqRef.current || !canvasRef.current) return;

      // Render crisp base canvas (optimized to 1.0x on phone viewports to prevent memory pressure)
      const renderRes: RenderPageResult = await pdfRenderer.renderPageToCanvas(
        docProxy,
        activeSourcePageIndex + 1,
        canvasRef.current,
        1.0,
        activeRotation
      );

      if (seq === renderSeqRef.current) {
        setCanvasDims((prev) => {
          if (prev.width === renderRes.viewportWidth && prev.height === renderRes.viewportHeight) {
            return prev;
          }
          return {
            width: renderRes.viewportWidth,
            height: renderRes.viewportHeight,
          };
        });

        // Form fields extraction (matched to 1.0 canvas scale)
        const fields = await pdfRenderer.extractFormFields(
          docProxy,
          activeSourcePageIndex + 1,
          1.0,
          activeRotation
        );
        if (seq === renderSeqRef.current && fields.length > 0) {
          setFormFieldsForPage(currentPageIndex, fields);
        }

        // Text layer extraction for edit-text tool (matched to 1.0 canvas scale so tap targets align)
        if (activeTool === 'edit-text') {
          const texts = await pdfRenderer.extractTextLayer(
            docProxy,
            activeSourcePageIndex + 1,
            1.0,
            activeRotation
          );
          if (seq === renderSeqRef.current) {
            setTextItems(texts);
          }
        }

        setIsRendering(false);
        setRenderSlowWarning(false);
        if (!isUserMovedRef.current) {
          requestAnimationFrame(() => resetToFitRef.current());
        }
      }
    } catch (err: any) {
      if (seq === renderSeqRef.current) {
        console.error('Mobile page render failed:', err);
        setIsRendering(false);
        setRenderSlowWarning(false);
        setRenderError(err?.message || 'Could not render this page.');
      }
    } finally {
      if (renderTimeoutRef.current) {
        clearTimeout(renderTimeoutRef.current);
        renderTimeoutRef.current = null;
      }
    }
  }, [
    activeSourceDocId,
    activeDocBytes,
    activeSourcePageIndex,
    activeRotation,
    currentPageIndex,
    activeTool,
    setFormFieldsForPage,
  ]);

  useEffect(() => {
    const canvasEl = canvasRef.current;
    loadAndRenderPage();
    return () => {
      if (renderTimeoutRef.current) clearTimeout(renderTimeoutRef.current);
      pdfRenderer.cancelCanvasRender(canvasEl);
    };
  }, [loadAndRenderPage]);

  // Touch & Pointer Gesture Handlers (Requirement M1.5 & M1.6)
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // Palm rejection: if pen active, reject touch pointers (Requirement M1.6)
    const hasPen = Array.from(activePointersRef.current.values()).some((p) => p.type === 'pen');
    if (hasPen && e.pointerType === 'touch') {
      return;
    }

    // Check if the touch target is an interactive child: annotation, handle, redaction box, button, input
    const targetEl = e.target as HTMLElement | null;
    const isInteractive = targetEl?.closest?.(
      '[data-annotation="true"], [data-handle="true"], [data-interactive="true"], button, input, textarea, select, [contenteditable="true"]'
    );

    if (isInteractive) {
      // Do NOT capture pointer on the viewport and do NOT start page panning!
      singlePointerStartRef.current = null;
      lastTapRef.current = null;
      return;
    }

    const { pendingSignature, setPendingSignature, addAnnotation, setAnnotationSubTool } = useEditorStore.getState();
    if (pendingSignature && canvasRef.current) {
      const rect = canvasRef.current.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const tapNormX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        const tapNormY = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
        const sigW = 0.28;
        const sigH = 0.10;

        addAnnotation({
          type: 'signature',
          pageIndex: currentPageIndex,
          x: Math.max(0, Math.min(1 - sigW, tapNormX - sigW / 2)),
          y: Math.max(0, Math.min(1 - sigH, tapNormY - sigH / 2)),
          width: sigW,
          height: sigH,
          color: '#000000',
          strokeWidth: 1,
          imageDataUrl: pendingSignature,
        });

        setPendingSignature(null);
        setActiveTool('annotate');
        setAnnotationSubTool('select');
        emit('signature-placed', { priority: 'success' });
        toastManager.show({
          message: 'Signature placed! Drag to move, handles to resize.',
          type: 'success',
          durationMs: 3000,
        });
        singlePointerStartRef.current = null;
        lastTapRef.current = null;
        return;
      }
    }

    // Direct touch-to-draw for Redact tool on mobile
    if (activeTool === 'redact' && redactTouchMode === 'draw' && canvasRef.current) {
      const rect = canvasRef.current.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const normX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        const normY = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
        redactDragRef.current = { startX: normX, startY: normY };
        setCurrentRedactBox({ x: normX, y: normY, width: 0, height: 0 });
        singlePointerStartRef.current = null;
        lastTapRef.current = null;
        return;
      }
    }

    activePointersRef.current.set(e.pointerId, {
      x: e.clientX,
      y: e.clientY,
      type: e.pointerType,
    });

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}

    const count = activePointersRef.current.size;

    // Double-tap detection for 1-finger taps
    if (count === 1) {
      const now = Date.now();
      if (lastTapRef.current && now - lastTapRef.current.time < 300) {
        const dist = Math.hypot(e.clientX - lastTapRef.current.x, e.clientY - lastTapRef.current.y);
        if (dist < 25) {
          // Double-tap triggered! Toggle Fit and 200% (Requirement M1.5)
          if (Math.abs(scale - fitScale) < 0.15) {
            // Zoom to 2.0 around tap point
            const container = containerRef.current;
            if (container) {
              const cRect = container.getBoundingClientRect();
              const tapX = e.clientX - cRect.left;
              const tapY = e.clientY - cRect.top;
              const pageX = (tapX - pan.x) / scale;
              const pageY = (tapY - pan.y) / scale;
              const newScale = 2.0;
              const newPan = clampPan(tapX - pageX * newScale, tapY - pageY * newScale, newScale);
              setScale(newScale);
              setPan(newPan);
              setIsFitted(false);
              isUserMovedRef.current = true;
            }
          } else {
            resetToFit();
          }
          lastTapRef.current = null;
          return;
        }
      }
      lastTapRef.current = { time: now, x: e.clientX, y: e.clientY };

      // Initialize single finger pan if not drawing
      if (!isDrawingTool) {
        singlePointerStartRef.current = {
          x: e.clientX,
          y: e.clientY,
          startPanX: pan.x,
          startPanY: pan.y,
        };
      }

      showPageIndicatorBriefly();
      if (gestureEndTimerRef.current) clearTimeout(gestureEndTimerRef.current);
      setIsGestureActive(true);
    } else if (count === 2) {
      // 2-finger gesture initialized: pinch zoom & 2-finger pan
      singlePointerStartRef.current = null;
      const pts = Array.from(activePointersRef.current.values());
      prevPinchDistRef.current = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      prevPinchMidRef.current = {
        x: (pts[0].x + pts[1].x) / 2,
        y: (pts[0].y + pts[1].y) / 2,
      };
      setIsGestureActive(true);
      emit('startled', { duration: 500, priority: 'ambient' });
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    // Redaction drawing update on mobile
    if (redactDragRef.current && canvasRef.current) {
      const rect = canvasRef.current.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const curX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        const curY = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
        const minX = Math.min(redactDragRef.current.startX, curX);
        const minY = Math.min(redactDragRef.current.startY, curY);
        const w = Math.abs(curX - redactDragRef.current.startX);
        const h = Math.abs(curY - redactDragRef.current.startY);
        setCurrentRedactBox({ x: minX, y: minY, width: w, height: h });
        return;
      }
    }

    if (!activePointersRef.current.has(e.pointerId)) return;

    activePointersRef.current.set(e.pointerId, {
      x: e.clientX,
      y: e.clientY,
      type: e.pointerType,
    });

    const count = activePointersRef.current.size;

    if (count === 2 && prevPinchDistRef.current && prevPinchMidRef.current) {
      // Pinch Zoom & Two-Finger Pan using live mutable transformRef (no stale React state)
      const pts = Array.from(activePointersRef.current.values());
      const curDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const curMid = {
        x: (pts[0].x + pts[1].x) / 2,
        y: (pts[0].y + pts[1].y) / 2,
      };

      const container = containerRef.current;
      if (!container) return;
      const cRect = container.getBoundingClientRect();
      const midX = curMid.x - cRect.left;
      const midY = curMid.y - cRect.top;

      const curScale = transformRef.current.scale;
      const curPan = transformRef.current.pan;
      const ratio = curDist / prevPinchDistRef.current;
      const newScale = Math.max(fitScale * 0.4, Math.min(4.0, curScale * ratio));

      // Anchor point on the page under the pinch center
      const pageAnchorX = (midX - curPan.x) / curScale;
      const pageAnchorY = (midY - curPan.y) / curScale;

      // Pan delta between frames
      const deltaX = curMid.x - prevPinchMidRef.current.x;
      const deltaY = curMid.y - prevPinchMidRef.current.y;

      const targetPanX = midX - pageAnchorX * newScale + deltaX;
      const targetPanY = midY - pageAnchorY * newScale + deltaY;

      const clamped = clampPan(targetPanX, targetPanY, newScale);
      scheduleTransformUpdate(clamped, newScale);
      setIsFitted(false);
      isUserMovedRef.current = true;

      prevPinchDistRef.current = curDist;
      prevPinchMidRef.current = curMid;
    } else if (count === 1 && singlePointerStartRef.current && !isDrawingTool) {
      // 1-finger pan when not drawing (with small slop threshold so gentle taps open text lines reliably)
      const deltaX = e.clientX - singlePointerStartRef.current.x;
      const deltaY = e.clientY - singlePointerStartRef.current.y;
      if (Math.hypot(deltaX, deltaY) < 4 && isFitted) {
        return;
      }

      const curScale = transformRef.current.scale;
      const targetPanX = singlePointerStartRef.current.startPanX + deltaX;
      const targetPanY = singlePointerStartRef.current.startPanY + deltaY;

      const clamped = clampPan(targetPanX, targetPanY, curScale);
      scheduleTransformUpdate(clamped, curScale);
      setIsFitted(false);
      isUserMovedRef.current = true;
    }
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    // Commit completed redaction box on mobile touch release
    if (redactDragRef.current && currentRedactBox) {
      if (currentRedactBox.width > 0.02 && currentRedactBox.height > 0.01) {
        addRedaction(currentPageIndex, currentRedactBox);
        toastManager.show({
          message: 'Redaction mark added. Tap Export to permanently burn.',
          type: 'info',
          durationMs: 3000,
        });
      }
      redactDragRef.current = null;
      setCurrentRedactBox(null);
    }

    if (rafMoveRef.current !== null) {
      cancelAnimationFrame(rafMoveRef.current);
      rafMoveRef.current = null;
    }
    if (pendingTransformRef.current) {
      transformRef.current = pendingTransformRef.current;
      setPan(pendingTransformRef.current.pan);
      setScale(pendingTransformRef.current.scale);
      pendingTransformRef.current = null;
    } else if (activePointersRef.current.size <= 1) {
      setPan(transformRef.current.pan);
      setScale(transformRef.current.scale);
    }

    activePointersRef.current.delete(e.pointerId);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {}

    if (activePointersRef.current.size < 2) {
      prevPinchDistRef.current = null;
      prevPinchMidRef.current = null;
    }
    if (activePointersRef.current.size === 0) {
      // Natural horizontal swipe gesture to change pages when fitted & not drawing
      if (singlePointerStartRef.current && !isDrawingTool && isFitted && pages.length > 1) {
        const deltaX = e.clientX - singlePointerStartRef.current.x;
        const deltaY = e.clientY - singlePointerStartRef.current.y;
        if (Math.abs(deltaX) > 60 && Math.abs(deltaY) < 50) {
          if (deltaX < 0 && currentPageIndex < pages.length - 1) {
            // Swiped left -> next page
            setCurrentPageIndex(currentPageIndex + 1);
          } else if (deltaX > 0 && currentPageIndex > 0) {
            // Swiped right -> prev page
            setCurrentPageIndex(currentPageIndex - 1);
          }
        }
      }
      singlePointerStartRef.current = null;

      // Requirement A2: Overlays return 600ms after gesture ends
      if (gestureEndTimerRef.current) clearTimeout(gestureEndTimerRef.current);
      gestureEndTimerRef.current = setTimeout(() => {
        setIsGestureActive(false);
      }, 600);
    }
  };

  const pageRedactions = redactions[currentPageIndex] || [];

  const handleTextItemTap = (item: any, idx: number) => {
    setNearTapIndex(idx);
    const dimsW = canvasDims.width || canvasRef.current?.width || 360;
    const dimsH = canvasDims.height || canvasRef.current?.height || 500;

    if (containerRef.current) {
      const containerHeight = containerRef.current.clientHeight;
      const containerWidth = containerRef.current.clientWidth;
      const targetScale = Math.max(scale, 1.25);
      const itemCenterY = (item.y || 0) + (item.height || 16) / 2;
      const itemCenterX = (item.x || 0) + (item.width || 50) / 2;

      // Requirement M3.4: Zoom and scroll line into upper 40% (approx 25% of viewport height)
      // so the keyboard and bottom sheet don't cover it
      const targetY = containerHeight * 0.25;
      const targetX = containerWidth * 0.5;

      const newPanY = targetY - itemCenterY * targetScale;
      const newPanX = targetX - itemCenterX * targetScale;

      const clamped = clampPan(newPanX, newPanY, targetScale);
      setScale(targetScale);
      setPan(clamped);
      setIsFitted(false);
      isUserMovedRef.current = true;
    }

    const fontLower = (item.fontName || '').toLowerCase();
    const isSerif = /times|serif|georgia|garamond|cambria/.test(fontLower);
    const isMono = /courier|mono|consolas|menlo|code/.test(fontLower);

    onOpenTextEdit?.({
      originalText: item.str ?? item.originalText ?? '',
      currentText: item.str ?? item.currentText ?? '',
      x: dimsW > 0 ? (item.x || 0) / dimsW : 0.1,
      y: dimsH > 0 ? (item.y || 0) / dimsH : 0.1,
      width: dimsW > 0 ? Math.max((item.width || 40) / dimsW, 0.05) : 0.3,
      height: dimsH > 0 ? Math.max((item.height || 16) / dimsH, 0.025) : 0.04,
      fontSize: item.pdfHeight || Math.round((item.height || 16) * 0.85) || 14,
      fontFamily: item.family || (isSerif ? 'serif' : isMono ? 'monospace' : 'sans-serif'),
      fontWeight: item.weight || 'normal',
      fontStyle: item.style || 'normal',
      color: item.color || '#000000',
      backgroundColor: item.backgroundColor || '#ffffff',
      paddingX: 2,
      targetPageIndex: currentPageIndex,
      modalCanvasWidth: dimsW,
      modalCanvasHeight: dimsH,
      pdfX: item.pdfX,
      pdfY: item.pdfY,
      pdfWidth: item.pdfWidth,
      pdfHeight: item.pdfHeight,
      ascentPt: item.ascentRatio ? (item.pdfHeight || 14) * item.ascentRatio : undefined,
      descentPt: item.descentRatio ? (item.pdfHeight || 14) * Math.abs(item.descentRatio) : undefined,
      matchQuality: item.matchQuality || 'Good',
      qualityReason: item.qualityReason || 'Metric-compatible font match',
      fitToWidth: true,
    });
  };

  const handlePageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!canvasRef.current) return;

    const rect = canvasRef.current.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    // Requirement M3.4: detect near tap on text items and open TextEditModal if tapped cleanly
    if (activeTool === 'edit-text' && textItems.length > 0) {
      const clickX = (e.clientX - rect.left) / transformRef.current.scale;
      const clickY = (e.clientY - rect.top) / transformRef.current.scale;
      let closestIdx: number | null = null;
      let minDistance = 36;
      textItems.forEach((t, i) => {
        const clampedX = Math.max(t.x || 0, Math.min(clickX, (t.x || 0) + (t.width || 20)));
        const clampedY = Math.max(t.y || 0, Math.min(clickY, (t.y || 0) + (t.height || 14)));
        const dist = Math.hypot(clickX - clampedX, clickY - clampedY);
        if (dist < minDistance) {
          minDistance = dist;
          closestIdx = i;
        }
      });
      setNearTapIndex(closestIdx);
      if (closestIdx !== null) {
        handleTextItemTap(textItems[closestIdx], closestIdx);
      }
    }
  };

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      className="relative flex-1 w-full overflow-hidden select-none bg-paper-200/60 dark:bg-paper-950 touch-none"
      style={{ touchAction: 'none' }}
    >
      {/* Transform Layer for Continuous Hardware-Accelerated Pan and Zoom */}
      <div
        ref={pageWrapperRef}
        className="absolute top-0 left-0 will-change-transform origin-top-left"
        style={{
          transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${scale})`,
          transformOrigin: '0 0',
        }}
      >
        <div
          className={
            appliedCrop && canvasDims.width > 0
              ? 'relative overflow-hidden shadow-2xl bg-white border border-paper-300 dark:border-paper-800'
              : 'relative shadow-2xl bg-white border border-paper-300 dark:border-paper-800'
          }
          style={
            appliedCrop && canvasDims.width > 0
              ? {
                  width: `${Math.round(canvasDims.width * appliedCrop.width)}px`,
                  height: `${Math.round(canvasDims.height * appliedCrop.height)}px`,
                }
              : undefined
          }
        >
        <div
          onClick={handlePageClick}
          className="relative bg-white"
          style={
            appliedCrop && canvasDims.width > 0
              ? {
                  width: `${canvasDims.width}px`,
                  height: `${canvasDims.height}px`,
                  marginLeft: `${-Math.round(canvasDims.width * appliedCrop.x)}px`,
                  marginTop: `${-Math.round(canvasDims.height * appliedCrop.y)}px`,
                }
              : undefined
          }
        >
          {/* Instant cached thumbnail preview behind canvas while decoding */}
          {isRendering && activeSourcePageIndex !== undefined && (() => {
            const thumb = pdfRenderer.getCachedThumbnail(activeSourcePageIndex + 1, activeRotation);
            return thumb ? (
              <img
                src={thumb}
                alt=""
                aria-hidden="true"
                className="absolute inset-0 w-full h-full object-fill pointer-events-none select-none z-0"
              />
            ) : null;
          })()}

          {/* Base PDF Canvas */}
          <canvas
            ref={canvasRef}
            onContextMenu={(e) => e.preventDefault()}
            className={`block relative z-10 bg-white transition-opacity duration-150 ${isRendering && canvasDims.width === 0 ? 'opacity-0' : 'opacity-100'}`}
            style={{
              width: canvasDims.width > 0 ? `${canvasDims.width}px` : '100%',
              height: canvasDims.height > 0 ? `${canvasDims.height}px` : '100%',
            }}
          />

          {/* Interactive Annotation Layer */}
          {activeTool !== 'crop' && canvasDims.width > 0 && (
            <AnnotationLayer
              pageIndex={currentPageIndex}
              canvasWidth={canvasDims.width}
              canvasHeight={canvasDims.height}
              onEditTextAnnotation={(ann) =>
                onOpenTextEdit?.({
                  ...ann,
                  originalText: ann.originalText ?? ann.text ?? '',
                  currentText: ann.text ?? ann.originalText ?? '',
                  targetPageIndex: currentPageIndex,
                  modalCanvasWidth: canvasDims.width || 360,
                  modalCanvasHeight: canvasDims.height || 500,
                })
              }
            />
          )}

          {/* Crop Overlay */}
          {isCroppingActive && canvasDims.width > 0 && (
            <CropOverlay
              canvasWidth={canvasDims.width}
              canvasHeight={canvasDims.height}
            />
          )}

          {/* Redactions Display */}
          {pageRedactions.map((r) => (
            <div
              key={r.id}
              data-interactive="true"
              onClick={(e) => {
                e.stopPropagation();
                setSelectedRedactId(selectedRedactId === r.id ? null : r.id);
              }}
              className={`absolute bg-black z-30 cursor-pointer ${
                selectedRedactId === r.id ? 'ring-2 ring-accent' : ''
              }`}
              style={{
                left: `${r.x * 100}%`,
                top: `${r.y * 100}%`,
                width: `${r.width * 100}%`,
                height: `${r.height * 100}%`,
              }}
            >
              {selectedRedactId === r.id && (
                <button
                  type="button"
                  data-interactive="true"
                  onClick={(e) => {
                    e.stopPropagation();
                    removeRedaction(currentPageIndex, r.id);
                    setSelectedRedactId(null);
                    toastManager.show({
                      message: 'Redaction removed',
                      type: 'info',
                      durationMs: 2000,
                    });
                  }}
                  className="absolute -top-5 -right-5 w-11 h-11 min-w-[44px] min-h-[44px] rounded-full bg-accent text-white flex items-center justify-center font-bold text-base shadow-md cursor-pointer z-40 active:scale-95"
                  title="Remove redaction"
                  aria-label="Remove redaction"
                >
                  &times;
                </button>
              )}
            </div>
          ))}

          {/* Current In-progress Redaction Box */}
          {currentRedactBox && (
            <div
              className="absolute bg-black/80 border-2 border-red-500 z-30 pointer-events-none"
              style={{
                left: `${currentRedactBox.x * 100}%`,
                top: `${currentRedactBox.y * 100}%`,
                width: `${currentRedactBox.width * 100}%`,
                height: `${currentRedactBox.height * 100}%`,
              }}
            />
          )}

          {/* Text Layer for Edit-Text Tool (Requirement M3.4) */}
          {activeTool === 'edit-text' && (
            <div className="absolute inset-0 z-20 pointer-events-auto">
              {textItems.map((item, idx) => {
                const showOutline = showTextAreas || nearTapIndex === idx;
                return (
                  <div
                    key={idx}
                    data-interactive="true"
                    data-testid="edit-text-item"
                    role="button"
                    tabIndex={0}
                    aria-label={`Edit text: ${item.str}`}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleTextItemTap(item, idx);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        e.stopPropagation();
                        handleTextItemTap(item, idx);
                      }
                    }}
                    className={`absolute cursor-pointer rounded-xs transition-colors ${
                      showOutline
                        ? 'border border-dashed border-paper-400/50 bg-paper-500/5'
                        : 'hover:border hover:border-dashed hover:border-paper-500/40 hover:bg-paper-500/10'
                    }`}
                    style={{
                      left: item.x,
                      top: item.y,
                      width: Math.max(item.width, 16),
                      height: Math.max(item.height, 20),
                    }}
                    title={`Tap to edit: "${item.str}"`}
                  />
                );
              })}
            </div>
          )}

          {/* Watermark Overlay Preview */}
          {watermark && watermark.text && (
            <div
              className="absolute inset-0 flex items-center justify-center pointer-events-none z-10"
              style={{
                transform: `rotate(${watermark.rotation}deg)`,
                opacity: watermark.opacity,
                color: watermark.color,
                fontSize: `${watermark.fontSize * 1.5}px`,
                fontFamily: '"Bricolage Grotesque", system-ui, sans-serif',
                fontWeight: 'bold',
              }}
            >
              {watermark.text}
            </div>
          )}

          {/* Page Numbers Overlay Preview */}
          {pageNumbers && pageNumbers.format && (
            <div
              className={`absolute pointer-events-none z-10 px-4 py-2 font-sans ${
                pageNumbers.position.includes('bottom') ? 'bottom-2' : 'top-2'
              } ${
                pageNumbers.position.includes('center')
                  ? 'left-1/2 -translate-x-1/2'
                  : pageNumbers.position.includes('right')
                  ? 'right-2'
                  : 'left-2'
              }`}
              style={{
                color: pageNumbers.color,
                fontSize: `${pageNumbers.fontSize * 1.5}px`,
              }}
            >
              {pageNumbers.format
                .replace('{total}', String(pages.length))
                .replace('1', String(currentPageIndex + 1))}
            </div>
          )}
        </div>
        </div>
      </div>

      {/* Rendering Spinner on Initial Load (Zero flicker once canvas is measured) */}
      {isRendering && canvasDims.width === 0 && !renderSlowWarning && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-paper-50 dark:bg-paper-950 z-30 space-y-2 pointer-events-none">
          <div className="w-7 h-7 rounded-full border-2 border-accent border-t-transparent animate-spin" />
          <span className="text-xs font-sans font-semibold text-paper-800 dark:text-paper-200">
            Rendering page {currentPageIndex + 1}…
          </span>
        </div>
      )}

      {/* Discreet Accent Line on subsequent page renders (no opaque backdrop flash) */}
      {isRendering && canvasDims.width > 0 && !renderSlowWarning && (
        <div className="absolute top-0 left-0 right-0 h-0.5 bg-accent/80 z-30 animate-pulse pointer-events-none" />
      )}

      {/* 10-Second Slow Render Recovery Warning (Requirement M1.7) */}
      {renderSlowWarning && isRendering && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-40 bg-paper-900 text-white dark:bg-paper-100 dark:text-paper-900 px-4 py-3 rounded-xl shadow-2xl border border-amber-500/50 flex flex-col items-center gap-2 max-w-[280px] w-full text-center animate-float-up">
          <div className="flex items-center gap-1.5 text-amber-400 font-sans text-xs font-bold">
            <Clock className="w-4 h-4 animate-pulse" />
            <span>Still working…</span>
          </div>
          <p className="text-[11px] font-sans text-paper-300 dark:text-paper-700">
            This page is taking longer than usual to render on this device.
          </p>
          <div className="flex items-center gap-2 pt-1 w-full justify-center">
            <button
              type="button"
              onClick={loadAndRenderPage}
              className="px-3 py-1 bg-accent text-white rounded font-sans text-xs font-bold hover:brightness-110 flex items-center gap-1"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Retry</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setIsRendering(false);
                setRenderSlowWarning(false);
              }}
              className="px-3 py-1 bg-paper-800 dark:bg-paper-200 text-paper-100 dark:text-paper-900 rounded font-sans text-xs"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Render Error Dialog with Retry (Requirement M1.7) */}
      {renderError && (
        <div className="absolute inset-0 z-40 flex flex-col items-center justify-center p-6 bg-paper-50/95 dark:bg-paper-950/95 text-center space-y-3">
          <AlertCircle className="w-10 h-10 text-red-500" />
          <div className="space-y-1">
            <h3 className="text-sm font-sans font-bold text-paper-900 dark:text-paper-100">
              Could not render page {currentPageIndex + 1}
            </h3>
            <p className="text-xs font-sans text-paper-500 max-w-[260px]">
              {renderError}
            </p>
          </div>
          <button
            type="button"
            onClick={loadAndRenderPage}
            className="px-4 py-2 bg-accent text-white rounded-lg font-sans text-xs font-bold flex items-center gap-1.5 shadow-flat-sm hover:brightness-110"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Retry Rendering</span>
          </button>
        </div>
      )}

      {/* Floating Object Toolbar (Requirement M2.3) */}
      <FloatingObjectToolbar
        pageWidth={canvasDims.width || 595}
        pageHeight={canvasDims.height || 842}
        scale={scale}
        pan={pan}
        containerWidth={containerRef.current?.clientWidth || 360}
        containerHeight={containerRef.current?.clientHeight || 640}
      />

      {/* Page Indicator Pill: translucent at bottom-left, fades after 2s inactivity, returns on page change (Requirement A2) */}
      {pages.length > 0 && (
        <div
          data-testid="page-indicator-pill"
          className={`absolute bottom-3 ${clipSide === 'right' ? 'left-3' : 'right-3'} z-30 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-paper-900/80 dark:bg-paper-800/80 backdrop-blur-md text-white border border-paper-700/60 shadow-lg font-sans text-xs select-none transition-all duration-300 ${
            pageIndicatorVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
          } ${isGestureActive ? '!opacity-35 !pointer-events-none' : ''}`}
          role="status"
          aria-label={`Page ${currentPageIndex + 1} of ${pages.length}`}
        >
          <button
            type="button"
            onClick={() => {
              showPageIndicatorBriefly();
              if (currentPageIndex > 0) setCurrentPageIndex(currentPageIndex - 1);
            }}
            disabled={currentPageIndex <= 0}
            className="p-0.5 rounded hover:bg-white/20 disabled:opacity-30 disabled:pointer-events-none transition-colors"
            aria-label="Previous page"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              showPageIndicatorBriefly();
              setActiveTool('organize');
            }}
            className="font-bold px-1 hover:underline tracking-tight"
            title="View all pages"
          >
            {currentPageIndex + 1} / {pages.length}
          </button>
          <button
            type="button"
            onClick={() => {
              showPageIndicatorBriefly();
              if (currentPageIndex < pages.length - 1) setCurrentPageIndex(currentPageIndex + 1);
            }}
            disabled={currentPageIndex >= pages.length - 1}
            className="p-0.5 rounded hover:bg-white/20 disabled:opacity-30 disabled:pointer-events-none transition-colors"
            aria-label="Next page"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Floating "Fit" Recovery Button: stacked directly above Clip with 8px gap (Requirement A2 & M1.5) */}
      {!isFitted && !isRendering && (
        <button
          type="button"
          onClick={resetToFit}
          data-testid="fit-recovery-btn"
          className={`absolute bottom-[76px] ${clipSide === 'right' ? 'right-3' : 'left-3'} z-30 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-paper-900/90 dark:bg-paper-100/90 text-white dark:text-paper-900 shadow-xl border border-paper-700 dark:border-paper-300 font-sans text-xs font-bold active:scale-95 transition-all hover:brightness-110 ${
            isGestureActive ? 'opacity-35 pointer-events-none' : 'opacity-100'
          }`}
          title="Fit page to width"
          aria-label="Fit page to width"
        >
          <Maximize2 className="w-3.5 h-3.5 text-accent" />
          <span>Fit</span>
        </button>
      )}
    </div>
  );
};
