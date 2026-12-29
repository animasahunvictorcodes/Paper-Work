import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useEditorStore } from '../../store/editorStore';
import { pdfRenderer, TextItemInfo } from '../../services/pdfRenderer';
import { AnnotationLayer } from './AnnotationLayer';
import { CropOverlay } from './CropOverlay';
import { useCropStore } from '../../store/cropStore';
import { TextEditModal, TextEditItemData } from './TextEditModal';
import { ContinuousPage } from './ContinuousPage';
import { DocumentSearchBar } from './DocumentSearchBar';
import { EditorContextMenu } from './EditorContextMenu';
import { Type, X, Plus, PenTool, PenLine, ShieldAlert, RotateCw, ZoomIn, ZoomOut, Undo2, Redo2 } from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';

export const PageCanvas: React.FC = () => {
  const {
    pages,
    currentPageIndex,
    setCurrentPageIndex,
    sourceDocs,
    zoom,
    setZoom,
    viewMode,
    activeTool,
    watermark,
    pageNumbers,
    redactions,
    formFieldValues,
    setFormFieldValue,
    formFieldsByPage,
    setFormFieldsForPage,
    isSearchOpen,
    searchMatches,
    currentSearchMatchIndex,
    addRedaction,
    updateRedaction,
    removeRedaction,
    redactTouchMode,
    addAnnotation,
    updateAnnotation,
    deleteAnnotation,
    showTextAreas,
    setShowTextAreas,
    isLargeDocument,
  } = useEditorStore();

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const [canvasDimensions, setCanvasDimensions] = useState({ width: 0, height: 0 });
  const [isPageRendering, setIsPageRendering] = useState(false);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [textItems, setTextItems] = useState<TextItemInfo[]>([]);
  const [editingItem, setEditingItem] = useState<TextEditItemData | null>(null);
  const [editTextToast, setEditTextToast] = useState<{ message: string; showAddBtn?: boolean } | null>(null);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null);
  const pointerStartRef = useRef<{ x: number; y: number; time: number } | null>(null);
  const [isDrawingRedaction, setIsDrawingRedaction] = useState(false);
  const [redactStart, setRedactStart] = useState<{ x: number; y: number } | null>(null);
  const [currentRedactBox, setCurrentRedactBox] = useState<{ x: number; y: number; width: number; height: number } | null>(null);
  const [selectedRedactId, setSelectedRedactId] = useState<string | null>(null);
  const [activeRedactDrag, setActiveRedactDrag] = useState<{
    id: string;
    type: 'move' | 'nw' | 'ne' | 'sw' | 'se';
    startX: number;
    startY: number;
    origBox: { x: number; y: number; width: number; height: number };
  } | null>(null);

  const activePage = pages[currentPageIndex];
  const pageRedactions = redactions[currentPageIndex] || [];
  const cropDraft = useCropStore((s) => s.drafts[currentPageIndex]);
  const isCroppingActive = activeTool === 'crop' && (Boolean(cropDraft) || !activePage?.crop);
  const appliedCrop = !isCroppingActive && activePage?.crop ? activePage.crop : null;
  const initialFitDoneRef = useRef(false);
  const renderSeqRef = useRef(0);

  // AI Citation Highlight Beacon
  const [activeCitation, setActiveCitation] = useState<{
    pageIndex: number;
    box?: { x: number; y: number; width: number; height: number };
    text?: string;
  } | null>(null);

  useEffect(() => {
    let timer: number;
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail) {
        setActiveCitation(detail);
        if (timer) clearTimeout(timer);
        timer = window.setTimeout(() => {
          setActiveCitation(null);
        }, 4500);
      }
    };
    window.addEventListener('highlight-citation', handler);
    return () => {
      window.removeEventListener('highlight-citation', handler);
      if (timer) clearTimeout(timer);
    };
  }, []);

  // Debounce heavy PDF.js canvas re-rendering ~200ms after zoom stops;
  // while zooming, GPU-composited transform: scale(zoom / debouncedZoom) keeps motion 60-120fps.
  const [debouncedZoom, setDebouncedZoom] = useState(zoom);
  const zoomTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (zoomTimerRef.current) clearTimeout(zoomTimerRef.current);
    zoomTimerRef.current = setTimeout(() => {
      setDebouncedZoom(zoom);
    }, 200);
    return () => {
      if (zoomTimerRef.current) clearTimeout(zoomTimerRef.current);
    };
  }, [zoom]);

  const previewScale =
    debouncedZoom > 0 && Math.abs(zoom - debouncedZoom) > 0.005
      ? zoom / debouncedZoom
      : 1;

  // Mobile Pinch-to-Zoom Gesture Handlers
  const initialTouchDistanceRef = useRef<number | null>(null);
  const initialTouchZoomRef = useRef<number>(zoom);

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      initialTouchDistanceRef.current = Math.hypot(dx, dy);
      initialTouchZoomRef.current = zoom;
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 2 && initialTouchDistanceRef.current) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const currentDist = Math.hypot(dx, dy);
      const ratio = currentDist / initialTouchDistanceRef.current;
      const targetZoom = Math.max(0.4, Math.min(3.0, parseFloat((initialTouchZoomRef.current * ratio).toFixed(2))));
      setZoom(targetZoom);
    }
  };

  const handleTouchEnd = () => {
    initialTouchDistanceRef.current = null;
  };

  // Intercept touchpad pinch (Ctrl/Meta + wheel) and Safari gesture events on the PDF canvas
  // so only the PDF page zooms instead of the entire browser window/UI chrome.
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;

    let pendingDeltaY = 0;
    let rafZoomId = 0;

    const handlePinchWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      pendingDeltaY += e.deltaY;
      if (rafZoomId) return;
      rafZoomId = requestAnimationFrame(() => {
        rafZoomId = 0;
        const dy = pendingDeltaY;
        pendingDeltaY = 0;
        const curZoom = useEditorStore.getState().zoom;
        const factor = Math.exp(-dy * 0.004);
        const nextZoom = Math.max(0.4, Math.min(3.0, parseFloat((curZoom * factor).toFixed(3))));
        if (nextZoom !== curZoom) {
          setZoom(nextZoom);
        }
      });
    };

    const preventGesture = (e: Event) => {
      e.preventDefault();
    };

    el.addEventListener('wheel', handlePinchWheel, { passive: false });
    el.addEventListener('gesturestart', preventGesture, { passive: false });
    el.addEventListener('gesturechange', preventGesture, { passive: false });
    el.addEventListener('gestureend', preventGesture, { passive: false });

    return () => {
      if (rafZoomId) cancelAnimationFrame(rafZoomId);
      el.removeEventListener('wheel', handlePinchWheel);
      el.removeEventListener('gesturestart', preventGesture);
      el.removeEventListener('gesturechange', preventGesture);
      el.removeEventListener('gestureend', preventGesture);
    };
  }, [viewMode, setZoom]);

  const currentBaseWidthRef = useRef<number>(918);

  // Recompute Fit width on document load and whenever a panel opens, closes, or resizes (C4)
  const recomputeFitWidth = useCallback(() => {
    const parent = scrollContainerRef.current || containerRef.current?.parentElement;
    if (!parent) return;

    const pad = viewMode === 'continuous'
      ? (parent.clientWidth >= 640 ? 92 : 44)
      : (parent.clientWidth >= 640 ? 84 : 40);
    const availWidth = parent.clientWidth - pad;
    const baseW = Math.max(400, currentBaseWidthRef.current || 918);
    if (availWidth > 0) {
      const idealZoom = Math.max(0.45, Math.min(2.5, availWidth / baseW));
      setZoom(parseFloat(idealZoom.toFixed(2)));
    }
  }, [setZoom, viewMode]);

  useEffect(() => {
    if (!pages.length) {
      initialFitDoneRef.current = false;
      currentBaseWidthRef.current = 918;
      return;
    }
    if (!initialFitDoneRef.current) {
      initialFitDoneRef.current = true;
      recomputeFitWidth();
    }
  }, [pages.length, recomputeFitWidth]);

  useEffect(() => {
    const parent = scrollContainerRef.current || containerRef.current?.parentElement;
    if (!parent) return;

    const handleRecompute = () => {
      recomputeFitWidth();
    };
    window.addEventListener('recompute-fit-width', handleRecompute);

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      let prevWidth = parent.clientWidth;
      observer = new ResizeObserver((entries) => {
        for (const entry of entries) {
          const width = entry.contentRect.width;
          // Ignore scrollbar appearance/disappearance deltas (~17px) to keep manual zoom stable
          if (Math.abs(width - prevWidth) > 24) {
            prevWidth = width;
            recomputeFitWidth();
          }
        }
      });
      observer.observe(parent);
    }

    return () => {
      window.removeEventListener('recompute-fit-width', handleRecompute);
      observer?.disconnect();
    };
  }, [recomputeFitWidth, viewMode, pages.length]);

  const lastScrollPageRef = useRef<number | null>(null);
  const directContinuousClickRef = useRef<number | null>(null);
  const suppressScrollSyncUntilRef = useRef<number>(0);
  const prevViewModeRef = useRef(viewMode);
  const prevZoomRef = useRef(debouncedZoom);
  const pendingScrollTargetRef = useRef<{ pageIndex: number; expiresAt: number } | null>(null);
  const scrollRafRef = useRef<number | null>(null);

  const scrollContinuousToPage = useCallback((targetIndex: number) => {
    const container = scrollContainerRef.current;
    if (!container) return;
    const targetEl = container.querySelector(`[data-continuous-page="${targetIndex}"]`) as HTMLElement | null;
    if (!targetEl) return;
    const cRect = container.getBoundingClientRect();
    const tRect = targetEl.getBoundingClientRect();
    const nextTop = container.scrollTop + (tRect.top - cRect.top) - 16;
    container.scrollTop = Math.max(0, nextTop);
  }, []);

  const handleContinuousUserInteract = useCallback(() => {
    pendingScrollTargetRef.current = null;
  }, []);

  const handleContinuousScroll = useCallback(() => {
    if (scrollRafRef.current !== null) {
      cancelAnimationFrame(scrollRafRef.current);
    }
    scrollRafRef.current = requestAnimationFrame(() => {
      scrollRafRef.current = null;
      if (Date.now() < suppressScrollSyncUntilRef.current) return;
      const container = scrollContainerRef.current;
      if (!container) return;
      const cRect = container.getBoundingClientRect();
      if (cRect.height <= 0) return;

      const pageEls = container.querySelectorAll<HTMLElement>('[data-continuous-page]');
      let bestIdx: number | null = null;
      let bestScore = -1;

      pageEls.forEach((el) => {
        const idxAttr = el.getAttribute('data-continuous-page');
        if (idxAttr === null) return;
        const idx = Number(idxAttr);
        const r = el.getBoundingClientRect();
        const visibleH = Math.min(r.bottom, cRect.bottom) - Math.max(r.top, cRect.top);
        if (visibleH <= 0) return;
        const anchorBonus = r.top <= cRect.top + cRect.height * 0.35 && r.bottom >= cRect.top + cRect.height * 0.2 ? 40 : 0;
        const score = visibleH + anchorBonus;
        if (score > bestScore) {
          bestScore = score;
          bestIdx = idx;
        }
      });

      if (bestIdx !== null && bestIdx !== currentPageIndex) {
        lastScrollPageRef.current = bestIdx;
        setCurrentPageIndex(bestIdx);
      }
    });
  }, [currentPageIndex, setCurrentPageIndex]);

  const handleSelectContinuousPage = useCallback(
    (index: number) => {
      if (index !== currentPageIndex) {
        directContinuousClickRef.current = index;
        setCurrentPageIndex(index);
      }
    },
    [currentPageIndex, setCurrentPageIndex]
  );

  const handleContinuousDimensionsMeasured = useCallback(
    (measuredIdx: number, unzoomedWidth?: number) => {
      if (measuredIdx === currentPageIndex && unzoomedWidth && unzoomedWidth > 0) {
        currentBaseWidthRef.current = unzoomedWidth;
      }
      const pending = pendingScrollTargetRef.current;
      if (!pending || Date.now() >= pending.expiresAt) return;
      if (measuredIdx <= pending.pageIndex) {
        requestAnimationFrame(() => scrollContinuousToPage(pending.pageIndex));
      }
    },
    [currentPageIndex, scrollContinuousToPage]
  );

  useEffect(() => {
    return () => {
      if (scrollRafRef.current !== null) {
        cancelAnimationFrame(scrollRafRef.current);
      }
    };
  }, []);

  // Sync viewport position on page navigation, zoom, or view-mode switch without fighting manual scrolling
  useEffect(() => {
    const switchedToContinuous = prevViewModeRef.current !== 'continuous' && viewMode === 'continuous';
    const zoomChanged = prevZoomRef.current !== debouncedZoom;
    prevViewModeRef.current = viewMode;
    prevZoomRef.current = debouncedZoom;

    if (viewMode === 'single') {
      pendingScrollTargetRef.current = null;
      lastScrollPageRef.current = null;
      directContinuousClickRef.current = null;
      if (scrollContainerRef.current) {
        scrollContainerRef.current.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      }
      return;
    }

    if (viewMode === 'continuous') {
      if (lastScrollPageRef.current === currentPageIndex && !switchedToContinuous && !zoomChanged) {
        lastScrollPageRef.current = null;
        return;
      }
      if (directContinuousClickRef.current === currentPageIndex && !switchedToContinuous && !zoomChanged) {
        directContinuousClickRef.current = null;
        return;
      }
      lastScrollPageRef.current = null;
      directContinuousClickRef.current = null;
      suppressScrollSyncUntilRef.current = Date.now() + 280;
      pendingScrollTargetRef.current = { pageIndex: currentPageIndex, expiresAt: Date.now() + 700 };
      const frame = requestAnimationFrame(() => {
        scrollContinuousToPage(currentPageIndex);
      });
      return () => cancelAnimationFrame(frame);
    }
  }, [currentPageIndex, viewMode, pages.length, debouncedZoom, scrollContinuousToPage]);

  // Keyboard shortcut to delete selected redaction box
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (activeTool !== 'redact' || !selectedRedactId) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) return;
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        removeRedaction(currentPageIndex, selectedRedactId);
        setSelectedRedactId(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeTool, selectedRedactId, currentPageIndex, removeRedaction]);

  // Global pointer move and up handlers for dragging/resizing redaction boxes
  useEffect(() => {
    if (!activeRedactDrag || !containerRef.current) return;

    const onPointerMove = (e: PointerEvent) => {
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const currentX = (e.clientX - rect.left) / rect.width;
      const currentY = (e.clientY - rect.top) / rect.height;
      const dx = currentX - activeRedactDrag.startX;
      const dy = currentY - activeRedactDrag.startY;
      const ob = activeRedactDrag.origBox;

      if (activeRedactDrag.type === 'move') {
        const newX = Math.max(0, Math.min(1 - ob.width, ob.x + dx));
        const newY = Math.max(0, Math.min(1 - ob.height, ob.y + dy));
        updateRedaction(currentPageIndex, activeRedactDrag.id, { x: newX, y: newY });
      } else if (activeRedactDrag.type === 'se') {
        const newW = Math.max(0.01, Math.min(1 - ob.x, ob.width + dx));
        const newH = Math.max(0.01, Math.min(1 - ob.y, ob.height + dy));
        updateRedaction(currentPageIndex, activeRedactDrag.id, { width: newW, height: newH });
      } else if (activeRedactDrag.type === 'sw') {
        const newX = Math.max(0, Math.min(ob.x + ob.width - 0.01, ob.x + dx));
        const newW = ob.width - (newX - ob.x);
        const newH = Math.max(0.01, Math.min(1 - ob.y, ob.height + dy));
        updateRedaction(currentPageIndex, activeRedactDrag.id, { x: newX, width: newW, height: newH });
      } else if (activeRedactDrag.type === 'ne') {
        const newY = Math.max(0, Math.min(ob.y + ob.height - 0.01, ob.y + dy));
        const newW = Math.max(0.01, Math.min(1 - ob.x, ob.width + dx));
        const newH = ob.height - (newY - ob.y);
        updateRedaction(currentPageIndex, activeRedactDrag.id, { y: newY, width: newW, height: newH });
      } else if (activeRedactDrag.type === 'nw') {
        const newX = Math.max(0, Math.min(ob.x + ob.width - 0.01, ob.x + dx));
        const newY = Math.max(0, Math.min(ob.y + ob.height - 0.01, ob.y + dy));
        const newW = ob.width - (newX - ob.x);
        const newH = ob.height - (newY - ob.y);
        updateRedaction(currentPageIndex, activeRedactDrag.id, { x: newX, y: newY, width: newW, height: newH });
      }
    };

    const onPointerUp = () => {
      setActiveRedactDrag(null);
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, [activeRedactDrag, currentPageIndex, updateRedaction]);

  // Render the current page onto the canvas with sequence-based cancellation protection
  useEffect(() => {
    const seq = ++renderSeqRef.current;
    setRenderError(null);

    const render = async () => {
      if (viewMode === 'continuous' || !activePage || !canvasRef.current) return;
      const pdfBytes = sourceDocs[activePage.sourceDocId];
      if (!pdfBytes) return;

      setIsPageRendering(true);
      try {
        const docProxy = await pdfRenderer.loadDocument(pdfBytes, activePage.sourceDocId);
        if (seq !== renderSeqRef.current || !canvasRef.current) return;

        const result = await pdfRenderer.renderPageToCanvas(
          docProxy,
          activePage.sourcePageIndex + 1,
          canvasRef.current,
          debouncedZoom * 1.5, // Crisp rendering scale
          activePage.rotation
        );

        if (seq === renderSeqRef.current) {
          if (debouncedZoom > 0 && result.viewportWidth > 0) {
            currentBaseWidthRef.current = result.viewportWidth / debouncedZoom;
          }
          setCanvasDimensions({
            width: result.viewportWidth,
            height: result.viewportHeight,
          });

          // Extract form fields if present on this page
          const fields = await pdfRenderer.extractFormFields(
            docProxy,
            activePage.sourcePageIndex + 1,
            debouncedZoom * 1.5,
            activePage.rotation
          );
          if (seq === renderSeqRef.current && fields.length > 0) {
            setFormFieldsForPage(currentPageIndex, fields);
          }

          // Extract existing vector annotations on first visit to page
          const existingPageAnnos = useEditorStore.getState().annotations[currentPageIndex];
          if (!existingPageAnnos) {
            const { supported, unsupported } = await pdfRenderer.extractExistingAnnotations(
              docProxy,
              activePage.sourcePageIndex + 1,
              debouncedZoom * 1.5,
              activePage.rotation
            );
            if (seq === renderSeqRef.current) {
              if (supported.length > 0) {
                useEditorStore.setState((s) => ({
                  annotations: {
                    ...s.annotations,
                    [currentPageIndex]: supported,
                  },
                }));
              }
              if (unsupported.length > 0) {
                useEditorStore.setState((s) => ({
                  unsupportedAnnotations: [...s.unsupportedAnnotations, ...unsupported],
                }));
              }
            }
          }

          // Extract text layer if in edit-text mode
          if (activeTool === 'edit-text') {
            const texts = await pdfRenderer.extractTextLayer(
              docProxy,
              activePage.sourcePageIndex + 1,
              debouncedZoom * 1.5,
              activePage.rotation
            );
            if (seq === renderSeqRef.current) {
              setTextItems(texts);
            }
          }
        }
      } catch (err: any) {
        if (seq === renderSeqRef.current && err?.name !== 'RenderingCancelledException') {
          console.warn('Canvas render error:', err);
          setRenderError(`Could not render page ${currentPageIndex + 1}.`);
        }
      } finally {
        if (seq === renderSeqRef.current) {
          setIsPageRendering(false);
        }
      }
    };

    render();
  }, [activePage, currentPageIndex, sourceDocs, debouncedZoom, activeTool, viewMode]);

  // Redaction mouse handlers
  const handleRedactMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (activeTool !== 'redact' || !containerRef.current) return;
    if (activeRedactDrag) return;
    if (redactTouchMode === 'pan' && (e.nativeEvent as any).pointerType === 'touch') return;

    const rect = containerRef.current.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    setSelectedRedactId(null);
    setIsDrawingRedaction(true);
    setRedactStart({ x, y });
    setCurrentRedactBox({ x, y, width: 0, height: 0 });
  };

  const handleRedactMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isDrawingRedaction || !redactStart || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const currentX = (e.clientX - rect.left) / rect.width;
    const currentY = (e.clientY - rect.top) / rect.height;

    const x = Math.min(redactStart.x, currentX);
    const y = Math.min(redactStart.y, currentY);
    const width = Math.abs(currentX - redactStart.x);
    const height = Math.abs(currentY - redactStart.y);

    setCurrentRedactBox({ x, y, width, height });
  };

  const handleRedactMouseUp = () => {
    if (isDrawingRedaction && currentRedactBox && currentRedactBox.width > 0.01) {
      addRedaction(currentPageIndex, currentRedactBox);
    }
    setIsDrawingRedaction(false);
    setRedactStart(null);
    setCurrentRedactBox(null);
  };

  // Text layer item click for in-place text editing
  const handleTextClick = (item: TextItemInfo) => {
    if (activeTool !== 'edit-text' || !canvasDimensions.width) return;
    const isSerif =
      item.fontName.toLowerCase().includes('times') ||
      item.fontName.toLowerCase().includes('serif') ||
      item.fontName.toLowerCase().includes('georgia') ||
      item.fontName.toLowerCase().includes('cambria') ||
      item.fontName.toLowerCase().includes('minion');
    const isMono =
      item.fontName.toLowerCase().includes('courier') ||
      item.fontName.toLowerCase().includes('mono') ||
      item.fontName.toLowerCase().includes('consolas');

    let detectedColor = '#000000';
    let detectedBg = '#ffffff';
    if (canvasRef.current) {
      try {
        const ctx = canvasRef.current.getContext('2d');
        if (ctx) {
          const sampleX = Math.round(item.x + Math.min(item.width / 2, 20));
          const sampleY = Math.round(item.y + item.height * 0.65);
          const pixel = ctx.getImageData(sampleX, sampleY, 3, 3).data;
          let minBrightness = 765;
          let bestR = 0, bestG = 0, bestB = 0;
          for (let p = 0; p < pixel.length; p += 4) {
            const r = pixel[p], g = pixel[p + 1], b = pixel[p + 2];
            const brightness = r + g + b;
            if (brightness < 680 && brightness < minBrightness) {
              minBrightness = brightness;
              bestR = r; bestG = g; bestB = b;
            }
          }
          if (minBrightness < 680) {
            detectedColor = `#${bestR.toString(16).padStart(2, '0')}${bestG.toString(16).padStart(2, '0')}${bestB.toString(16).padStart(2, '0')}`;
          }

          // Sample background color just above the text
          const bgX = Math.round(item.x + Math.min(item.width / 2, 20));
          const bgY = Math.max(0, Math.round(item.y - 3));
          const bgData = ctx.getImageData(bgX, bgY, 1, 1).data;
          if (bgData[3] > 0) {
            detectedBg = `#${bgData[0].toString(16).padStart(2, '0')}${bgData[1].toString(16).padStart(2, '0')}${bgData[2].toString(16).padStart(2, '0')}`;
          }
        }
      } catch {
        // Fallback to black and white
      }
    }

    setEditingItem({
      originalText: item.str,
      currentText: item.str,
      x: item.x / canvasDimensions.width,
      y: item.y / canvasDimensions.height,
      width: item.width / canvasDimensions.width,
      height: item.height / canvasDimensions.height,
      fontSize: item.pdfHeight || Math.round(item.height * 0.85) || 14,
      fontFamily: item.family || (isSerif ? 'serif' : isMono ? 'monospace' : 'sans-serif'),
      fontWeight: item.weight || 'normal',
      fontStyle: item.style || 'normal',
      color: detectedColor,
      backgroundColor: detectedBg,
      paddingX: 2,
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

    // Zoom to line on small screens (Requirement 2.2)
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      if (scrollContainerRef.current) {
        const targetScrollY = Math.max(0, item.y - 120);
        scrollContainerRef.current.scrollTo({ top: targetScrollY, behavior: 'smooth' });
      }
    }
  };

  const handleOpenExistingTextEdit = (anno: any) => {
    setEditingItem({
      id: anno.id,
      originalText: anno.originalText || anno.text || '',
      currentText: anno.text || '',
      x: anno.x,
      y: anno.y,
      width: anno.width,
      height: anno.height,
      fontSize: anno.fontSize || 14,
      fontFamily: anno.fontFamily || 'sans-serif',
      fontWeight: anno.fontWeight || 'normal',
      fontStyle: anno.fontStyle || 'normal',
      color: anno.color || '#000000',
      backgroundColor: anno.backgroundColor || '#ffffff',
      paddingX: anno.maskPadding ?? 2,
      targetPageIndex: anno.pageIndex,
      pdfX: anno.pdfX,
      pdfY: anno.pdfY,
      pdfWidth: anno.pdfWidth,
      pdfHeight: anno.pdfHeight,
      ascentPt: anno.ascentPt,
      descentPt: anno.descentPt,
      matchQuality: anno.matchQuality,
      qualityReason: anno.qualityReason,
      fitToWidth: anno.fitToWidth ?? true,
    });
  };

  const handleContinuousTextClick = (
    item: TextItemInfo,
    canvas: HTMLCanvasElement,
    dims: { width: number; height: number },
    pageIdx: number
  ) => {
    if (activeTool !== 'edit-text' || !dims.width) return;
    const isSerif =
      item.fontName.toLowerCase().includes('times') ||
      item.fontName.toLowerCase().includes('serif') ||
      item.fontName.toLowerCase().includes('georgia') ||
      item.fontName.toLowerCase().includes('cambria') ||
      item.fontName.toLowerCase().includes('minion');
    const isMono =
      item.fontName.toLowerCase().includes('courier') ||
      item.fontName.toLowerCase().includes('mono') ||
      item.fontName.toLowerCase().includes('consolas');

    let detectedColor = '#000000';
    let detectedBg = '#ffffff';
    try {
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const sampleX = Math.round(item.x + Math.min(item.width / 2, 20));
        const sampleY = Math.round(item.y + item.height * 0.65);
        const pixel = ctx.getImageData(sampleX, sampleY, 3, 3).data;
        let minBrightness = 765;
        let bestR = 0, bestG = 0, bestB = 0;
        for (let p = 0; p < pixel.length; p += 4) {
          const r = pixel[p], g = pixel[p + 1], b = pixel[p + 2];
          const brightness = r + g + b;
          if (brightness < 680 && brightness < minBrightness) {
            minBrightness = brightness;
            bestR = r; bestG = g; bestB = b;
          }
        }
        if (minBrightness < 680) {
          detectedColor = `#${bestR.toString(16).padStart(2, '0')}${bestG.toString(16).padStart(2, '0')}${bestB.toString(16).padStart(2, '0')}`;
        }

        const bgX = Math.round(item.x + Math.min(item.width / 2, 20));
        const bgY = Math.max(0, Math.round(item.y - 3));
        const bgData = ctx.getImageData(bgX, bgY, 1, 1).data;
        if (bgData[3] > 0) {
          detectedBg = `#${bgData[0].toString(16).padStart(2, '0')}${bgData[1].toString(16).padStart(2, '0')}${bgData[2].toString(16).padStart(2, '0')}`;
        }
      }
    } catch {
      // Fallback
    }

    setEditingItem({
      originalText: item.str,
      currentText: item.str,
      x: item.x / dims.width,
      y: item.y / dims.height,
      width: item.width / dims.width,
      height: item.height / dims.height,
      fontSize: item.pdfHeight || Math.round(item.height * 0.85) || 14,
      fontFamily: item.family || (isSerif ? 'serif' : isMono ? 'monospace' : 'sans-serif'),
      fontWeight: item.weight || 'normal',
      fontStyle: item.style || 'normal',
      color: detectedColor,
      backgroundColor: detectedBg,
      paddingX: 2,
      targetPageIndex: pageIdx,
      modalCanvasWidth: dims.width,
      modalCanvasHeight: dims.height,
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

    // Zoom to line on small screens (Requirement 2.2)
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      if (scrollContainerRef.current) {
        const targetScrollY = Math.max(0, item.y - 120);
        scrollContainerRef.current.scrollTo({ top: targetScrollY, behavior: 'smooth' });
      }
    }
  };

  const handleSaveTextEdit = (data: {
    text: string;
    fontSize: number;
    fontFamily: 'sans-serif' | 'serif' | 'monospace';
    fontWeight: 'normal' | 'bold';
    fontStyle: 'normal' | 'italic';
    textDecoration?: 'none' | 'underline';
    textAlign?: 'left' | 'center' | 'right';
    color: string;
    backgroundColor: string;
    paddingX: number;
    fitToWidth: boolean;
    pdfX?: number;
    pdfY?: number;
    pdfWidth?: number;
    pdfHeight?: number;
    ascentPt?: number;
    descentPt?: number;
    matchQuality?: 'Good' | 'Approximate' | 'Limited';
    qualityReason?: string;
  }) => {
    if (!editingItem) return;
    const targetIdx = editingItem.targetPageIndex ?? currentPageIndex;

    if (editingItem.id) {
      updateAnnotation(editingItem.id, {
        text: data.text,
        fontSize: data.fontSize,
        fontFamily: data.fontFamily,
        fontWeight: data.fontWeight,
        fontStyle: data.fontStyle,
        textDecoration: data.textDecoration,
        textAlign: data.textAlign,
        color: data.color,
        backgroundColor: data.backgroundColor,
        maskPadding: data.paddingX,
        fitToWidth: data.fitToWidth,
        pdfX: data.pdfX,
        pdfY: data.pdfY,
        pdfWidth: data.pdfWidth,
        pdfHeight: data.pdfHeight,
        ascentPt: data.ascentPt,
        descentPt: data.descentPt,
        matchQuality: data.matchQuality,
        qualityReason: data.qualityReason,
      });
    } else {
      addAnnotation({
        type: 'text-edit',
        pageIndex: targetIdx,
        x: editingItem.x,
        y: editingItem.y,
        width: editingItem.width,
        height: editingItem.height,
        color: data.color,
        backgroundColor: data.backgroundColor,
        strokeWidth: 1,
        fontSize: data.fontSize,
        fontFamily: data.fontFamily,
        fontWeight: data.fontWeight,
        fontStyle: data.fontStyle,
        textDecoration: data.textDecoration,
        textAlign: data.textAlign,
        maskPadding: data.paddingX,
        text: data.text,
        originalText: editingItem.originalText,
        fitToWidth: data.fitToWidth,
        pdfX: data.pdfX,
        pdfY: data.pdfY,
        pdfWidth: data.pdfWidth,
        pdfHeight: data.pdfHeight,
        ascentPt: data.ascentPt,
        descentPt: data.descentPt,
        matchQuality: data.matchQuality,
        qualityReason: data.qualityReason,
      });
    }
    setEditingItem(null);
  };

  const handleAddTextBox = useCallback(() => {
    setEditTextToast(null);
    setEditingItem({
      originalText: '',
      currentText: 'New text',
      x: 0.25,
      y: 0.35,
      width: 0.5,
      height: 0.05,
      fontSize: 14,
      fontFamily: 'sans-serif',
      color: '#000000',
      paddingX: 2,
    });
  }, []);

  useEffect(() => {
    const onAddTextBoxEvent = () => handleAddTextBox();
    window.addEventListener('paperwork-add-textbox', onAddTextBoxEvent);
    return () => window.removeEventListener('paperwork-add-textbox', onAddTextBoxEvent);
  }, [handleAddTextBox]);

  const performTextHitTest = useCallback(
    (clientX: number, clientY: number) => {
      const rect = canvasRef.current?.getBoundingClientRect();
      if (!rect) return;
      const clickX = clientX - rect.left;
      const clickY = clientY - rect.top;

      if (clickX < 0 || clickX > rect.width || clickY < 0 || clickY > rect.height) return;

      if (textItems.length === 0) {
        setEditTextToast({
          message: 'No editable text here. This page may be scanned.',
          showAddBtn: true,
        });
        return;
      }

      let bestDist = Infinity;
      let bestItem: TextItemInfo | null = null;

      for (const item of textItems) {
        const itemLeft = item.x;
        const itemRight = item.x + item.width;
        const itemTop = item.y;
        const itemBottom = item.y + item.height;

        const clampedX = Math.max(itemLeft, Math.min(itemRight, clickX));
        const clampedY = Math.max(itemTop, Math.min(itemBottom, clickY));
        const dist = Math.hypot(clickX - clampedX, clickY - clampedY);

        if (dist < bestDist) {
          bestDist = dist;
          bestItem = item;
        }
      }

      const isTouch = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
      const touchTolerance = isTouch ? 44 : 24;

      if (bestDist <= touchTolerance && bestItem) {
        setEditTextToast(null);
        handleTextClick(bestItem);
      } else {
        setEditTextToast({
          message: 'No editable text here. This page may be scanned.',
          showAddBtn: true,
        });
      }
    },
    [textItems]
  );

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activeTool === 'edit-text') {
      pointerStartRef.current = { x: e.clientX, y: e.clientY, time: Date.now() };
    }
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activeTool !== 'edit-text' || !pointerStartRef.current) return;
    const dx = e.clientX - pointerStartRef.current.x;
    const dy = e.clientY - pointerStartRef.current.y;
    const dt = Date.now() - pointerStartRef.current.time;
    pointerStartRef.current = null;

    if (Math.hypot(dx, dy) < 10 && dt < 350) {
      performTextHitTest(e.clientX, e.clientY);
    }
  };

  if (!activePage) {
    return (
      <div className="flex-1 flex items-center justify-center p-8 text-paper-400 font-sans text-sm">
        No page selected.
      </div>
    );
  }

  // Continuous multi-page vertical scroll mode with lazy viewport rendering & synced scroll-to-page
  if (viewMode === 'continuous') {
    return (
      <div
        ref={scrollContainerRef}
        onScroll={handleContinuousScroll}
        onWheel={handleContinuousUserInteract}
        onPointerDown={handleContinuousUserInteract}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        className="pw-workspace-surface flex-1 overflow-auto bg-paper-200/50 dark:bg-paper-950/70 select-none touch-pan-x touch-pan-y relative"
      >
        <DocumentSearchBar />
        <div className="min-w-full min-h-full flex flex-col items-center p-4 sm:p-8" style={{ width: 'fit-content' }}>
          <div
            className="flex flex-col items-center gap-8 shrink-0"
            style={
              previewScale !== 1
                ? {
                    transform: `scale(${previewScale})`,
                    transformOrigin: 'top center',
                    willChange: 'transform',
                  }
                : undefined
            }
          >
            {pages.map((p, idx) => {
              const pdfBytes = sourceDocs[p.sourceDocId];
              if (!pdfBytes) return null;
              return (
                <ContinuousPage
                  key={p.id}
                  page={p}
                  pageIndex={idx}
                  isCurrent={idx === currentPageIndex}
                  isNearCurrent={Math.abs(idx - currentPageIndex) <= 2}
                  zoom={debouncedZoom}
                  pdfBytes={pdfBytes}
                  activeTool={activeTool}
                  watermark={watermark}
                  pageNumbers={pageNumbers}
                  totalPages={pages.length}
                  redactions={redactions[idx] || []}
                  onSelect={handleSelectContinuousPage}
                  onDimensionsMeasured={handleContinuousDimensionsMeasured}
                  onTextClick={handleContinuousTextClick}
                  onOpenExistingTextEdit={handleOpenExistingTextEdit}
                />
              );
            })}
          </div>

          {editingItem && (
            <TextEditModal
              item={editingItem}
              canvasWidth={editingItem.modalCanvasWidth || canvasDimensions.width || 800}
              canvasHeight={editingItem.modalCanvasHeight || canvasDimensions.height || 1100}
              onSave={handleSaveTextEdit}
              onDelete={
                editingItem.id
                  ? () => {
                      deleteAnnotation(editingItem.id!);
                      setEditingItem(null);
                    }
                  : undefined
              }
              onClose={() => setEditingItem(null)}
            />
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      ref={scrollContainerRef}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      className="pw-workspace-surface flex-1 overflow-auto bg-paper-200/50 dark:bg-paper-950/70 select-none touch-pan-x touch-pan-y relative"
    >
      {/* Floating Fast Search Bar (Ctrl+F) */}
      <DocumentSearchBar />

      {/* Persistent Peek Bar for Mobile/Desktop Edit Text (Item 26) */}
      {activeTool === 'edit-text' && (
        <div className="sticky top-2 z-40 mx-auto max-w-md w-[92%] flex items-center justify-between gap-2 px-3 py-2 bg-paper-100/95 dark:bg-paper-900/95 backdrop-blur-xs border-2 border-paper-900 dark:border-paper-700 rounded-xl shadow-xl text-xs font-sans">
          <div className="flex items-center gap-1.5 font-bold text-paper-800 dark:text-paper-200 truncate">
            <Type className="w-3.5 h-3.5 text-accent shrink-0" />
            <span className="truncate">Edit text. Tap any text on the page.</span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={handleAddTextBox}
              className="px-2 py-1 rounded bg-accent text-white font-bold text-[11px] hover:bg-accent-hover transition-colors flex items-center gap-1"
              title="Add custom text box"
            >
              <Plus className="w-3 h-3" />
              <span>Add text box</span>
            </button>
            <button
              onClick={() => setShowTextAreas(!showTextAreas)}
              className={`px-2 py-1 rounded text-[11px] font-bold border transition-colors ${
                showTextAreas
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'border-paper-300 dark:border-paper-700 text-paper-700 dark:text-paper-300 hover:bg-paper-200'
              }`}
              title="Toggle visible outlines around editable text areas"
            >
              {showTextAreas ? 'Hide areas' : 'Show areas'}
            </button>
          </div>
        </div>
      )}

      <div className="min-w-full min-h-full flex items-start justify-center p-3 sm:p-6 md:p-8" style={{ width: 'fit-content' }}>
        {renderError ? (
          <div className="p-6 rounded-xl bg-white dark:bg-paper-900 border-2 border-red-500 shadow-xl max-w-md text-center space-y-3 m-auto">
            <div className="text-sm font-bold text-red-600 dark:text-red-400">{renderError}</div>
            <div className="text-xs text-paper-600 dark:text-paper-400">
              The page could not be drawn at this scale. You can try zooming out or reloading.
            </div>
            <button
              onClick={() => {
                setRenderError(null);
                setZoom(Math.max(0.45, parseFloat((zoom - 0.15).toFixed(2))));
              }}
              className="px-3 py-1.5 bg-accent text-white text-xs font-sans font-bold rounded shadow-sm hover:bg-accent-hover transition-colors"
            >
              Zoom Out &amp; Retry
            </button>
          </div>
        ) : (
          <div
            className="flex flex-col items-center gap-3 shrink-0"
            style={
              previewScale !== 1
                ? {
                    transform: `scale(${previewScale})`,
                    transformOrigin: 'top center',
                    willChange: 'transform',
                  }
                : undefined
            }
          >
            <div
              className={
                appliedCrop && canvasDimensions.width > 0
                  ? 'relative overflow-hidden bg-white shadow-2xl border border-paper-300 dark:border-paper-700 shrink-0'
                  : 'relative shrink-0'
              }
              style={
                appliedCrop && canvasDimensions.width > 0
                  ? {
                      width: `${Math.round(canvasDimensions.width * appliedCrop.width)}px`,
                      height: `${Math.round(canvasDimensions.height * appliedCrop.height)}px`,
                    }
                  : undefined
              }
              data-testid={appliedCrop ? `cropped-page-frame-${currentPageIndex}` : undefined}
            >
              <div
                ref={containerRef}
                data-page-index={currentPageIndex}
                onContextMenu={(e) => {
                  if (e.shiftKey) return;
                  const tag = (e.target as HTMLElement)?.tagName;
                  if (tag === 'INPUT' || tag === 'TEXTAREA') return;
                  e.preventDefault();
                  setContextMenu({ x: e.clientX, y: e.clientY });
                }}
                className={`relative bg-white transition-colors shrink-0 ${
                  appliedCrop && canvasDimensions.width > 0
                    ? ''
                    : 'shadow-2xl border border-paper-300 dark:border-paper-700 min-w-[280px] min-h-[380px]'
                }`}
                style={{
                  width: canvasDimensions.width > 0 ? `${canvasDimensions.width}px` : undefined,
                  height: canvasDimensions.height > 0 ? `${canvasDimensions.height}px` : undefined,
                  marginLeft:
                    appliedCrop && canvasDimensions.width > 0
                      ? `${-Math.round(canvasDimensions.width * appliedCrop.x)}px`
                      : undefined,
                  marginTop:
                    appliedCrop && canvasDimensions.height > 0
                      ? `${-Math.round(canvasDimensions.height * appliedCrop.y)}px`
                      : undefined,
                }}
                onMouseDown={handleRedactMouseDown}
                onMouseMove={handleRedactMouseMove}
                onMouseUp={handleRedactMouseUp}
                onPointerDown={handleCanvasPointerDown}
                onPointerUp={handleCanvasPointerUp}
              >
            {/* Render Canvas with guaranteed solid white paper background */}
            <canvas
              ref={canvasRef}
              onContextMenu={(e) => {
              if (e.shiftKey) return;
              const tag = (e.target as HTMLElement)?.tagName;
              if (tag === 'INPUT' || tag === 'TEXTAREA') return;
              e.preventDefault();
              setContextMenu({ x: e.clientX, y: e.clientY });
            }}
              className="block bg-white"
              style={{
                width: canvasDimensions.width > 0 ? `${canvasDimensions.width}px` : '100%',
                height: canvasDimensions.height > 0 ? `${canvasDimensions.height}px` : '100%',
              }}
            />

            {/* Loading overlay when page is rendering onto canvas */}
            {isPageRendering && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-white/70 dark:bg-paper-950/70 backdrop-blur-xs z-30 space-y-3 transition-opacity">
                <div className="w-8 h-8 rounded-full border-2 border-accent border-t-transparent animate-spin" />
                <span className="text-xs font-sans font-bold text-paper-800 dark:text-paper-200">
                  Rendering Page {currentPageIndex + 1}...
                </span>
              </div>
            )}

        {/* Text Layer for Edit-Text Tool */}
        {activeTool === 'edit-text' && (
          <div className="absolute inset-0 z-20 pointer-events-auto">
            {textItems.map((item, idx) => (
              <div
                key={idx}
                onClick={() => handleTextClick(item)}
                className={`absolute cursor-pointer rounded-xs transition-colors ${
                  showTextAreas
                    ? 'border border-dashed border-paper-400/50 dark:border-paper-600/50 bg-paper-500/5 hover:border-paper-900/60 dark:hover:border-paper-100/60 hover:bg-paper-500/15'
                    : 'border border-transparent hover:border hover:border-dashed hover:border-paper-500/40 hover:bg-paper-500/10'
                }`}
                style={{
                  left: item.x,
                  top: item.y,
                  width: Math.max(item.width, 10),
                  height: Math.max(item.height, 10),
                }}
                title={`Click to edit: "${item.str}"`}
              />
            ))}
          </div>
        )}

        {/* Interactive Annotations Layer */}
        {activeTool !== 'crop' && (
          <AnnotationLayer
            pageIndex={currentPageIndex}
            canvasWidth={canvasDimensions.width}
            canvasHeight={canvasDimensions.height}
            onEditTextAnnotation={handleOpenExistingTextEdit}
          />
        )}

        {/* Crop Overlay */}
        {isCroppingActive && (
          <CropOverlay
            canvasWidth={canvasDimensions.width}
            canvasHeight={canvasDimensions.height}
          />
        )}

        {/* Redactions Display with Selection, Move, Resize Handles, and Delete */}
        {pageRedactions.map((r) => {
          const isSelected = selectedRedactId === r.id;
          return (
            <div
              key={r.id}
              className={`absolute ${r.color === '#ffffff' ? 'bg-white border border-paper-300' : 'bg-black'} z-30 select-none ${
                activeTool === 'redact'
                  ? isSelected
                    ? 'ring-2 ring-accent shadow-md cursor-move'
                    : 'cursor-pointer hover:ring-1 hover:ring-accent/70'
                  : ''
              }`}
              style={{
                left: `${r.x * 100}%`,
                top: `${r.y * 100}%`,
                width: `${r.width * 100}%`,
                height: `${r.height * 100}%`,
              }}
              onPointerDown={(e) => {
                if (activeTool !== 'redact') return;
                e.stopPropagation();
                setSelectedRedactId(r.id);
                const rect = containerRef.current?.getBoundingClientRect();
                if (!rect) return;
                setActiveRedactDrag({
                  id: r.id,
                  type: 'move',
                  startX: (e.clientX - rect.left) / rect.width,
                  startY: (e.clientY - rect.top) / rect.height,
                  origBox: { x: r.x, y: r.y, width: r.width, height: r.height },
                });
              }}
              title={
                activeTool === 'redact'
                  ? isSelected
                    ? 'Drag to move, corners to resize, Delete to remove'
                    : 'Click to select redaction box'
                  : 'Redacted area'
              }
            >
              {activeTool === 'redact' && isSelected && (
                <>
                  {/* Delete button on top-right */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      removeRedaction(currentPageIndex, r.id);
                      setSelectedRedactId(null);
                    }}
                    className="absolute -top-3 -right-3 z-40 w-6 h-6 rounded-full bg-red-600 hover:bg-red-700 text-white flex items-center justify-center text-xs font-bold shadow-md cursor-pointer"
                    title="Delete redaction box (Delete / Backspace)"
                    aria-label="Delete redaction box"
                  >
                    &times;
                  </button>

                  {/* 4 Corner Resize Handles */}
                  <div
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      const rect = containerRef.current?.getBoundingClientRect();
                      if (!rect) return;
                      setActiveRedactDrag({
                        id: r.id,
                        type: 'nw',
                        startX: (e.clientX - rect.left) / rect.width,
                        startY: (e.clientY - rect.top) / rect.height,
                        origBox: { x: r.x, y: r.y, width: r.width, height: r.height },
                      });
                    }}
                    className="absolute -top-1.5 -left-1.5 w-3.5 h-3.5 bg-accent border-2 border-white rounded-xs cursor-nwse-resize z-40"
                    title="Resize NW"
                  />
                  <div
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      const rect = containerRef.current?.getBoundingClientRect();
                      if (!rect) return;
                      setActiveRedactDrag({
                        id: r.id,
                        type: 'ne',
                        startX: (e.clientX - rect.left) / rect.width,
                        startY: (e.clientY - rect.top) / rect.height,
                        origBox: { x: r.x, y: r.y, width: r.width, height: r.height },
                      });
                    }}
                    className="absolute -top-1.5 -right-1.5 w-3.5 h-3.5 bg-accent border-2 border-white rounded-xs cursor-nesw-resize z-40"
                    title="Resize NE"
                  />
                  <div
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      const rect = containerRef.current?.getBoundingClientRect();
                      if (!rect) return;
                      setActiveRedactDrag({
                        id: r.id,
                        type: 'sw',
                        startX: (e.clientX - rect.left) / rect.width,
                        startY: (e.clientY - rect.top) / rect.height,
                        origBox: { x: r.x, y: r.y, width: r.width, height: r.height },
                      });
                    }}
                    className="absolute -bottom-1.5 -left-1.5 w-3.5 h-3.5 bg-accent border-2 border-white rounded-xs cursor-nesw-resize z-40"
                    title="Resize SW"
                  />
                  <div
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      const rect = containerRef.current?.getBoundingClientRect();
                      if (!rect) return;
                      setActiveRedactDrag({
                        id: r.id,
                        type: 'se',
                        startX: (e.clientX - rect.left) / rect.width,
                        startY: (e.clientY - rect.top) / rect.height,
                        origBox: { x: r.x, y: r.y, width: r.width, height: r.height },
                      });
                    }}
                    className="absolute -bottom-1.5 -right-1.5 w-3.5 h-3.5 bg-accent border-2 border-white rounded-xs cursor-nwse-resize z-40"
                    title="Resize SE"
                  />
                </>
              )}
            </div>
          );
        })}

        {/* Current In-progress Redaction Box */}
        {isDrawingRedaction && currentRedactBox && (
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

        {/* In-Document Search Highlights Overlay */}
        {isSearchOpen && searchMatches.length > 0 && (
          <div className="absolute inset-0 pointer-events-none z-20">
            {searchMatches
              .filter((m) => m.pageIndex === currentPageIndex)
              .map((m) => {
                const isCurrent = m.matchIndex === currentSearchMatchIndex;
                return (
                  <div
                    key={m.id}
                    className={`absolute transition-all rounded-[1px] ${
                      isCurrent
                        ? 'bg-accent/40 border-2 border-accent shadow-sm ring-2 ring-accent/30 animate-pulse'
                        : 'bg-yellow-400/40 border border-yellow-500/70'
                    }`}
                    style={{
                      left: `${m.box.x * 100}%`,
                      top: `${m.box.y * 100}%`,
                      width: `${m.box.width * 100}%`,
                      height: `${m.box.height * 100}%`,
                    }}
                  />
                );
              })}
          </div>
        )}

        {/* AI Citation Beacon Overlay */}
        {activeCitation && activeCitation.pageIndex === currentPageIndex && (
          <div className="absolute inset-0 pointer-events-none z-30">
            {activeCitation.box ? (
              <div
                className="absolute transition-all rounded-md bg-accent/25 border-2 border-accent shadow-lg ring-4 ring-accent/30 animate-pulse"
                style={{
                  left: `${activeCitation.box.x * 100}%`,
                  top: `${activeCitation.box.y * 100}%`,
                  width: `${activeCitation.box.width * 100}%`,
                  height: `${activeCitation.box.height * 100}%`,
                }}
              >
                <div className="absolute -top-7 left-0 px-2 py-0.5 rounded bg-paper-900 text-white text-[10px] font-sans font-bold flex items-center gap-1 shadow-md whitespace-nowrap">
                  <span>Matched in document</span>
                </div>
              </div>
            ) : (
              <div className="absolute inset-x-8 top-12 p-3 bg-accent/90 text-white font-sans text-xs font-bold rounded-xl shadow-2xl flex items-center justify-between animate-float-up pointer-events-auto">
                <span>Passage cited on Page {activeCitation.pageIndex + 1}</span>
                <button
                  type="button"
                  onClick={() => setActiveCitation(null)}
                  className="p-1 rounded hover:bg-white/20"
                >
                  ✕
                </button>
              </div>
            )}
          </div>
        )}

        {/* Interactive AcroForm Fields Overlay */}
        {(formFieldsByPage[currentPageIndex] || []).length > 0 && (
          <div className="absolute inset-0 pointer-events-auto" style={{ zIndex: 25 }}>
            {(formFieldsByPage[currentPageIndex] || []).map((field) => {
              const currentVal =
                formFieldValues[field.name] !== undefined
                  ? formFieldValues[field.name]
                  : field.value;

              return (
                <div
                  key={field.id}
                  className="absolute"
                  style={{
                    left: `${field.x * 100}%`,
                    top: `${field.y * 100}%`,
                    width: `${field.width * 100}%`,
                    height: `${field.height * 100}%`,
                  }}
                >
                  {field.type === 'text' && (
                    <input
                      type="text"
                      value={String(currentVal ?? '')}
                      disabled={field.readOnly}
                      onChange={(e) => setFormFieldValue(field.name, e.target.value)}
                      className="w-full h-full px-1 text-xs bg-blue-50/50 hover:bg-blue-100/60 focus:bg-white text-paper-900 border border-blue-300 focus:border-accent rounded-[1px] outline-none font-sans transition-colors"
                      title={`Field: ${field.name}`}
                    />
                  )}
                  {field.type === 'checkbox' && (
                    <label className="w-full h-full flex items-center justify-center cursor-pointer bg-blue-50/50 hover:bg-blue-100/60 border border-blue-300 rounded-[1px]">
                      <input
                        type="checkbox"
                        checked={!!currentVal}
                        disabled={field.readOnly}
                        onChange={(e) => setFormFieldValue(field.name, e.target.checked)}
                        className="w-3.5 h-3.5 accent-accent cursor-pointer"
                      />
                    </label>
                  )}
                  {field.type === 'radio' && (
                    <label className="w-full h-full flex items-center justify-center cursor-pointer bg-blue-50/50 hover:bg-blue-100/60 border border-blue-300 rounded-[1px]">
                      <input
                        type="radio"
                        name={field.name}
                        checked={!!currentVal}
                        disabled={field.readOnly}
                        onChange={() => setFormFieldValue(field.name, true)}
                        className="w-3.5 h-3.5 accent-accent cursor-pointer"
                      />
                    </label>
                  )}
                  {field.type === 'select' && (
                    <select
                      value={String(currentVal ?? '')}
                      disabled={field.readOnly}
                      onChange={(e) => setFormFieldValue(field.name, e.target.value)}
                      className="w-full h-full px-1 text-xs bg-blue-50/50 hover:bg-blue-100/60 focus:bg-white text-paper-900 border border-blue-300 focus:border-accent rounded-[1px] outline-none font-sans"
                    >
                      {field.options?.map((opt: any, i: number) => (
                        <option key={i} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Live Watermark Preview */}
        {watermark && (
          watermark.type === 'image' && watermark.imageDataUrl ? (
            <div
              className="absolute inset-0 flex items-center justify-center pointer-events-none z-10 overflow-hidden"
              aria-hidden="true"
            >
              <img
                src={watermark.imageDataUrl}
                alt=""
                style={{
                  opacity: watermark.opacity,
                  transform: `rotate(${watermark.rotation}deg) scale(${watermark.imageScale || 0.5})`,
                  maxWidth: '70%',
                  maxHeight: '70%',
                  objectFit: 'contain',
                }}
              />
            </div>
          ) : watermark.text.trim().length > 0 ? (
            <div
              className="absolute inset-0 flex items-center justify-center pointer-events-none z-10 overflow-hidden"
              aria-hidden="true"
            >
              <div
                className="font-bold select-none whitespace-nowrap text-center font-sans tracking-wide"
                style={{
                  color: watermark.color,
                  opacity: watermark.opacity,
                  fontSize: `${watermark.fontSize * (canvasDimensions.width / 600)}px`,
                  transform: `rotate(${watermark.rotation}deg)`,
                }}
              >
                {watermark.text}
              </div>
            </div>
          ) : null
        )}

        {/* Live Page Number Preview (C5: Never stamp over existing text silently if collision unconfirmed) */}
        {pageNumbers?.enabled && pageNumbers && (!pageNumbers.hasCollision || pageNumbers.confirmedCollision) && (
          <div
            className="absolute pointer-events-none z-10 font-sans text-xs select-none"
            style={{
              color: pageNumbers.color,
              fontSize: `${pageNumbers.fontSize}px`,
              bottom: pageNumbers.position.includes('bottom') ? '16px' : 'auto',
              top: pageNumbers.position.includes('top') ? '16px' : 'auto',
              left: pageNumbers.position.includes('left')
                ? '24px'
                : pageNumbers.position.includes('center')
                ? '50%'
                : 'auto',
              right: pageNumbers.position.includes('right') ? '24px' : 'auto',
              transform: pageNumbers.position.includes('center') ? 'translateX(-50%)' : 'none',
            }}
            aria-hidden="true"
          >
              {pageNumbers.format
                .replace('{total}', String(pages.length))
                .replace('1', String(currentPageIndex + 1))}
            </div>
          )}
            </div>
            </div>

            {appliedCrop && (
              <div className="flex items-center gap-2 px-2.5 py-1 rounded-lg bg-white dark:bg-paper-900 border border-paper-300 dark:border-paper-700 shadow-sm text-xs font-sans">
                <span className="font-semibold text-accent">
                  Cropped ({Math.round(appliedCrop.width * 100)}% &times; {Math.round(appliedCrop.height * 100)}%)
                </span>
                {activeTool === 'crop' && (
                  <>
                    <button
                      type="button"
                      onClick={() => useCropStore.getState().setDraft(currentPageIndex, { ...appliedCrop })}
                      className="px-2 py-0.5 rounded bg-accent text-white font-semibold hover:bg-accent-hover transition-colors"
                    >
                      Adjust Crop
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        useEditorStore.getState().setPageCrop(currentPageIndex, undefined);
                        useCropStore.getState().clearDraft(currentPageIndex);
                      }}
                      className="px-2 py-0.5 rounded border border-paper-300 dark:border-paper-700 text-paper-700 dark:text-paper-300 hover:bg-paper-100 dark:hover:bg-paper-800 transition-colors"
                    >
                      Reset
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Floating In-Place Text Edit Modal */}
      {editingItem && (
        <TextEditModal
          item={editingItem}
          canvasWidth={canvasDimensions.width}
          canvasHeight={canvasDimensions.height}
          onSave={handleSaveTextEdit}
          onDelete={
            editingItem.id
              ? () => {
                  deleteAnnotation(editingItem.id!);
                  setEditingItem(null);
                }
              : undefined
          }
          onClose={() => setEditingItem(null)}
        />
      )}

      {/* Fallback Toast for Blank Area Taps (P2.2: one control per function) */}
      {editTextToast && (
        <div
          role="status"
          className="fixed bottom-14 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 px-3.5 py-2.5 bg-paper-900 text-white dark:bg-paper-100 dark:text-paper-900 rounded-xl shadow-2xl text-xs font-sans border-2 border-accent animate-float-up"
        >
          <span>{editTextToast.message} Tap any text line to edit, or use the "Add text box" button in the top bar.</span>
          <button
            onClick={() => setEditTextToast(null)}
            className="p-1 rounded opacity-70 hover:opacity-100"
            aria-label="Dismiss toast"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {contextMenu && (
        <EditorContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          onClose={() => setContextMenu(null)}
          items={[
            {
              id: 'edit-text',
              label: 'Edit Text',
              icon: <Type className="w-3.5 h-3.5 text-accent" />,
              onSelect: () => useEditorStore.getState().setActiveTool('edit-text'),
            },
            {
              id: 'annotate',
              label: 'Annotate',
              icon: <PenLine className="w-3.5 h-3.5 text-accent" />,
              onSelect: () => useEditorStore.getState().setActiveTool('annotate'),
            },
            {
              id: 'sign',
              label: 'Sign & Fill',
              icon: <PenTool className="w-3.5 h-3.5 text-accent" />,
              onSelect: () => useEditorStore.getState().setActiveTool('sign'),
            },
            {
              id: 'redact',
              label: 'Redact Area',
              icon: <ShieldAlert className="w-3.5 h-3.5 text-accent" />,
              onSelect: () => useEditorStore.getState().setActiveTool('redact'),
            },
            {
              id: 'rotate-page',
              label: 'Rotate Page 90°',
              icon: <RotateCw className="w-3.5 h-3.5" />,
              dividerBefore: true,
              onSelect: () => useEditorStore.getState().rotatePage(currentPageIndex, 90),
            },
            {
              id: 'zoom-in',
              label: 'Zoom In',
              icon: <ZoomIn className="w-3.5 h-3.5" />,
              onSelect: () => setZoom(Math.min(3.0, parseFloat((zoom + 0.2).toFixed(2)))),
            },
            {
              id: 'zoom-out',
              label: 'Zoom Out',
              icon: <ZoomOut className="w-3.5 h-3.5" />,
              onSelect: () => setZoom(Math.max(0.4, parseFloat((zoom - 0.2).toFixed(2)))),
            },
            {
              id: 'undo',
              label: 'Undo',
              icon: <Undo2 className="w-3.5 h-3.5" />,
              shortcut: 'Ctrl+Z',
              dividerBefore: true,
              disabled: useEditorStore.getState().historyPast.length === 0,
              onSelect: () => useEditorStore.getState().undo(),
            },
            {
              id: 'redo',
              label: 'Redo',
              icon: <Redo2 className="w-3.5 h-3.5" />,
              shortcut: 'Ctrl+Y',
              disabled: useEditorStore.getState().historyFuture.length === 0,
              onSelect: () => useEditorStore.getState().redo(),
            },
          ]}
        />
      )}
    </div>
  );
};
