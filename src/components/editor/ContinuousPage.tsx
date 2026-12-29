import React, { useEffect, useRef, useState } from 'react';
import { PageItem, EditorTool, WatermarkConfig, PageNumberConfig, useEditorStore } from '../../store/editorStore';
import { pdfRenderer, TextItemInfo } from '../../services/pdfRenderer';
import { AnnotationLayer } from './AnnotationLayer';
import { CropOverlay } from './CropOverlay';
import { useCropStore } from '../../store/cropStore';

interface ContinuousPageProps {
  page: PageItem;
  pageIndex: number;
  isCurrent: boolean;
  isNearCurrent?: boolean;
  zoom: number;
  pdfBytes: Uint8Array;
  activeTool: EditorTool;
  watermark: WatermarkConfig;
  pageNumbers: PageNumberConfig;
  totalPages: number;
  redactions: { id: string; x: number; y: number; width: number; height: number; color?: string }[];
  onSelect: (index: number) => void;
  onInView?: (index: number) => void;
  onDimensionsMeasured?: (index: number, unzoomedWidth?: number) => void;
  onTextClick?: (item: TextItemInfo, canvas: HTMLCanvasElement, dimensions: { width: number; height: number }, pageIndex: number) => void;
  onOpenExistingTextEdit?: (anno: any) => void;
}

export const ContinuousPage: React.FC<ContinuousPageProps> = ({
  page,
  pageIndex,
  isCurrent,
  isNearCurrent = false,
  zoom,
  pdfBytes,
  activeTool,
  watermark,
  pageNumbers,
  totalPages,
  redactions,
  onSelect,
  onDimensionsMeasured,
  onTextClick,
  onOpenExistingTextEdit,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [canvasDimensions, setCanvasDimensions] = useState({ width: 0, height: 0 });
  const [textItems, setTextItems] = useState<TextItemInfo[]>([]);
  const [isVisible, setIsVisible] = useState(isNearCurrent);
  const [isRendering, setIsRendering] = useState(false);
  const [hasRendered, setHasRendered] = useState(false);
  const lastRenderedKeyRef = useRef<string>('');
  const isIntersectingRef = useRef(false);

  // Immediately render pages near currentPageIndex without waiting for observer callbacks
  useEffect(() => {
    if (isNearCurrent) {
      setIsVisible(true);
    } else if (totalPages > 12 && !isIntersectingRef.current) {
      // Bound offscreen canvas memory on large PDFs while preserving canvasDimensions height
      setIsVisible(false);
      if (canvasRef.current) {
        canvasRef.current.width = 0;
        canvasRef.current.height = 0;
        lastRenderedKeyRef.current = '';
        setHasRendered(false);
      }
    }
  }, [isNearCurrent, totalPages]);

  // Lazy pre-render using IntersectionObserver with generous margin (no ratio-based page steals)
  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setIsVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          isIntersectingRef.current = entry.isIntersecting;
          if (entry.isIntersecting) {
            setIsVisible(true);
          } else if (totalPages > 12 && !isNearCurrent) {
            setIsVisible(false);
            if (canvasRef.current) {
              canvasRef.current.width = 0;
              canvasRef.current.height = 0;
            }
          }
        }
      },
      { rootMargin: '600px 0px', threshold: 0 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [totalPages, isNearCurrent]);

  // Render canvas once visible; prioritize the clicked/current page ahead of neighbors
  useEffect(() => {
    if (!isVisible || !canvasRef.current || !pdfBytes) return;
    const renderKey = `${page.id}_${page.sourceDocId}_${page.sourcePageIndex}_${zoom}_${page.rotation}_${activeTool === 'edit-text'}`;
    if (lastRenderedKeyRef.current === renderKey && hasRendered) return;

    let isCancelled = false;
    const canvasEl = canvasRef.current;

    const render = async () => {
      if (isCancelled) return;
      setIsRendering(true);
      try {
        const docProxy = await pdfRenderer.loadDocument(pdfBytes, page.sourceDocId);
        if (isCancelled || !canvasRef.current) return;

        const result = await pdfRenderer.renderPageToCanvas(
          docProxy,
          page.sourcePageIndex + 1,
          canvasRef.current,
          zoom * 1.5,
          page.rotation
        );

        if (!isCancelled) {
          lastRenderedKeyRef.current = renderKey;
          setCanvasDimensions({
            width: result.viewportWidth,
            height: result.viewportHeight,
          });
          setHasRendered(true);
          onDimensionsMeasured?.(pageIndex, zoom > 0 ? result.viewportWidth / zoom : undefined);

          if (activeTool === 'edit-text') {
            const texts = await pdfRenderer.extractTextLayer(
              docProxy,
              page.sourcePageIndex + 1,
              zoom * 1.5,
              page.rotation
            );
            if (!isCancelled) {
              setTextItems(texts);
            }
          }
        }
      } catch (err) {
        console.warn(`Continuous render failed on page ${pageIndex}:`, err);
      } finally {
        if (!isCancelled) {
          setIsRendering(false);
        }
      }
    };

    // Clicked/current page renders immediately; neighbor pages yield briefly so it wins the worker
    const timer = isCurrent ? null : setTimeout(() => { void render(); }, 120);
    if (isCurrent) {
      void render();
    }

    return () => {
      isCancelled = true;
      if (timer) clearTimeout(timer);
      pdfRenderer.cancelCanvasRender(canvasEl);
    };
  }, [isVisible, isCurrent, hasRendered, page, pdfBytes, zoom, activeTool, pageIndex, onDimensionsMeasured]);

  const previewThumbUrl = !hasRendered
    ? pdfRenderer.getCachedThumbnail(page.sourcePageIndex + 1, page.rotation)
    : null;

  const cropDraft = useCropStore((s) => s.drafts[pageIndex]);
  const isCroppingActive = activeTool === 'crop' && isCurrent && (Boolean(cropDraft) || !page.crop);
  const appliedCrop = !isCroppingActive && page.crop ? page.crop : null;

  const isSwapped = page.rotation === 90 || page.rotation === 270;
  const fallbackWidth = Math.round((isSwapped ? 842 : 595) * zoom * 1.5);
  const fallbackHeight = Math.round((isSwapped ? 595 : 842) * zoom * 1.5);
  const sheetWidth = canvasDimensions.width > 0 ? canvasDimensions.width : fallbackWidth;
  const sheetHeight = canvasDimensions.height > 0 ? canvasDimensions.height : fallbackHeight;

  return (
    <div
      ref={containerRef}
      data-continuous-page={pageIndex}
      onClick={() => onSelect(pageIndex)}
      className={`relative flex flex-col items-center transition-all cursor-pointer ${
        isCurrent ? 'ring-2 ring-accent ring-offset-4 ring-offset-paper-200 dark:ring-offset-paper-950 rounded-sm' : ''
      }`}
    >
      {/* Page indicator pill */}
      <div className="mb-2 text-xs font-sans font-bold px-2 py-0.5 rounded bg-white dark:bg-paper-900 border border-paper-300 dark:border-paper-700 text-paper-600 dark:text-paper-300 shadow-sm flex flex-wrap items-center justify-center gap-x-2 gap-y-1 max-w-full">
        <span>Page {pageIndex + 1} of {totalPages}</span>
        {page.rotation !== 0 && <span>({page.rotation}°)</span>}
        {appliedCrop && (
          <span className="text-accent">
            &middot; Cropped {Math.round(appliedCrop.width * 100)}%&times;{Math.round(appliedCrop.height * 100)}%
          </span>
        )}
        {appliedCrop && activeTool === 'crop' && isCurrent && (
          <span className="inline-flex items-center gap-1 ml-1" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => useCropStore.getState().setDraft(pageIndex, { ...appliedCrop })}
              className="px-1.5 py-0.5 rounded bg-accent text-white text-[10px] font-semibold hover:bg-accent-hover transition-colors"
            >
              Adjust
            </button>
            <button
              type="button"
              onClick={() => {
                useEditorStore.getState().setPageCrop(pageIndex, undefined);
                useCropStore.getState().clearDraft(pageIndex);
              }}
              className="px-1.5 py-0.5 rounded border border-paper-300 dark:border-paper-700 text-[10px] hover:bg-paper-100 dark:hover:bg-paper-800 transition-colors"
            >
              Reset
            </button>
          </span>
        )}
      </div>

      {/* Page Container */}
      <div
        data-testid={`page-canvas-${pageIndex}`}
        data-page-index={pageIndex}
        className={`relative bg-white shadow-xl transition-colors border border-paper-300 dark:border-paper-700 shrink-0 ${
          appliedCrop ? 'overflow-hidden' : ''
        }`}
        style={{
          width: appliedCrop ? `${Math.round(sheetWidth * appliedCrop.width)}px` : `${sheetWidth}px`,
          height: appliedCrop ? `${Math.round(sheetHeight * appliedCrop.height)}px` : `${sheetHeight}px`,
        }}
      >
        <div
          className="relative"
          style={{
            width: `${sheetWidth}px`,
            height: `${sheetHeight}px`,
            marginLeft: appliedCrop ? `${-Math.round(sheetWidth * appliedCrop.x)}px` : undefined,
            marginTop: appliedCrop ? `${-Math.round(sheetHeight * appliedCrop.y)}px` : undefined,
          }}
        >
        <canvas
          ref={canvasRef}
          className={`block relative z-10 transition-opacity duration-150 ${hasRendered ? 'opacity-100' : 'opacity-0'}`}
          style={{
            width: canvasDimensions.width > 0 ? `${canvasDimensions.width}px` : 'auto',
            height: canvasDimensions.height > 0 ? `${canvasDimensions.height}px` : 'auto',
          }}
        />

        {/* Instant low-res preview from cached sidebar thumbnail while full-res photo decodes */}
        {previewThumbUrl && !hasRendered && (
          <img
            src={previewThumbUrl}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-fill pointer-events-none select-none z-0"
          />
        )}

        {/* Quiet status pill while decoding a heavy page for the first time */}
        {isRendering && !hasRendered && (
          <div className="absolute top-3 right-3 z-20 px-2 py-1 rounded bg-paper-900/80 text-paper-100 text-[11px] font-sans font-semibold pointer-events-none select-none">
            Loading page…
          </div>
        )}

        {/* Text Layer for Edit-Text Tool */}
        {activeTool === 'edit-text' && canvasRef.current && (
          <div className="absolute inset-0 z-20 pointer-events-auto">
            {textItems.map((item, idx) => (
              <div
                key={idx}
                onClick={(e) => {
                  e.stopPropagation();
                  if (onTextClick && canvasRef.current) {
                    onTextClick(item, canvasRef.current, canvasDimensions, pageIndex);
                  }
                }}
                className="absolute border border-blue-400/40 hover:border-blue-600 hover:bg-blue-500/10 cursor-pointer rounded-xs transition-colors"
                style={{
                  left: item.x,
                  top: item.y,
                  width: item.width,
                  height: item.height,
                }}
                title={`Click to edit: "${item.str}"`}
              />
            ))}
          </div>
        )}

        {/* Annotations Layer */}
        {canvasDimensions.width > 0 && activeTool !== 'crop' && (
          <AnnotationLayer
            pageIndex={pageIndex}
            canvasWidth={canvasDimensions.width}
            canvasHeight={canvasDimensions.height}
            onEditTextAnnotation={onOpenExistingTextEdit}
          />
        )}

        {/* Interactive Crop Framing Overlay */}
        {canvasDimensions.width > 0 && isCroppingActive && (
          <CropOverlay
            canvasWidth={canvasDimensions.width}
            canvasHeight={canvasDimensions.height}
          />
        )}

        {/* Redactions Display */}
        {redactions.map((r) => (
          <div
            key={r.id}
            className={`absolute z-30 ${r.color === '#ffffff' ? 'border border-paper-300' : ''}`}
            style={{
              left: `${r.x * 100}%`,
              top: `${r.y * 100}%`,
              width: `${r.width * 100}%`,
              height: `${r.height * 100}%`,
              backgroundColor: r.color || '#000000',
            }}
          />
        ))}

        {/* Watermark Preview */}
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
          ) : watermark.text.trim().length > 0 && canvasDimensions.width > 0 ? (
            <div
              className="absolute inset-0 flex items-center justify-center pointer-events-none z-10 overflow-hidden"
              aria-hidden="true"
            >
              <div
                className="font-bold select-none whitespace-nowrap text-center font-sans"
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

        {/* Page Number Preview (C5: Never stamp over existing text silently if collision unconfirmed) */}
        {pageNumbers?.enabled && (!pageNumbers.hasCollision || pageNumbers.confirmedCollision) && (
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
              .replace('{total}', String(totalPages))
              .replace('1', String(pageIndex + 1))}
          </div>
        )}
        </div>
      </div>
    </div>
  );
};
