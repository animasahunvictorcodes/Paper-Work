import React, { useEffect, useRef, useState } from 'react';
import { PageItem, EditorTool, WatermarkConfig, PageNumberConfig } from '../../store/editorStore';
import { pdfRenderer, TextItemInfo } from '../../services/pdfRenderer';
import { AnnotationLayer } from './AnnotationLayer';

interface ContinuousPageProps {
  page: PageItem;
  pageIndex: number;
  isCurrent: boolean;
  zoom: number;
  pdfBytes: Uint8Array;
  activeTool: EditorTool;
  watermark: WatermarkConfig;
  pageNumbers: PageNumberConfig;
  totalPages: number;
  redactions: { id: string; x: number; y: number; width: number; height: number }[];
  onSelect: (index: number) => void;
  onInView: (index: number) => void;
  onTextClick?: (item: TextItemInfo, canvas: HTMLCanvasElement, dimensions: { width: number; height: number }, pageIndex: number) => void;
  onOpenExistingTextEdit?: (anno: any) => void;
}

export const ContinuousPage: React.FC<ContinuousPageProps> = ({
  page,
  pageIndex,
  isCurrent,
  zoom,
  pdfBytes,
  activeTool,
  watermark,
  pageNumbers,
  totalPages,
  redactions,
  onSelect,
  onInView,
  onTextClick,
  onOpenExistingTextEdit,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [canvasDimensions, setCanvasDimensions] = useState({ width: 0, height: 0 });
  const [textItems, setTextItems] = useState<TextItemInfo[]>([]);
  const [isVisible, setIsVisible] = useState(false);

  // Lazy render using IntersectionObserver
  useEffect(() => {
    if (!containerRef.current) return;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setIsVisible(true);
            if (entry.intersectionRatio > 0.45) {
              onInView(pageIndex);
            }
          }
        });
      },
      { threshold: [0, 0.25, 0.5, 0.75] }
    );

    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, [pageIndex, onInView]);

  // Render canvas once visible
  useEffect(() => {
    if (!isVisible || !canvasRef.current || !pdfBytes) return;
    let isCancelled = false;

    const render = async () => {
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
          setCanvasDimensions({
            width: result.viewportWidth,
            height: result.viewportHeight,
          });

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
      }
    };

    render();

    return () => {
      isCancelled = true;
    };
  }, [isVisible, page, pdfBytes, zoom, activeTool, pageIndex]);

  return (
    <div
      ref={containerRef}
      onClick={() => onSelect(pageIndex)}
      className={`relative flex flex-col items-center transition-all cursor-pointer ${
        isCurrent ? 'ring-2 ring-accent ring-offset-4 ring-offset-paper-200 dark:ring-offset-paper-950 rounded-sm' : ''
      }`}
    >
      {/* Page indicator pill */}
      <div className="mb-2 text-xs font-sans font-bold px-2 py-0.5 rounded bg-white dark:bg-paper-900 border border-paper-300 dark:border-paper-700 text-paper-600 dark:text-paper-300 shadow-sm flex items-center gap-2">
        <span>Page {pageIndex + 1} of {totalPages}</span>
        {page.rotation !== 0 && <span>({page.rotation}°)</span>}
      </div>

      {/* Page Container */}
      <div
        className="relative bg-white shadow-xl transition-all border border-paper-300 dark:border-paper-700 min-w-0 max-w-full"
        style={{
          width: canvasDimensions.width > 0 ? `${canvasDimensions.width}px` : `${Math.round(595 * zoom)}px`,
          height: canvasDimensions.height > 0 ? `${canvasDimensions.height}px` : `${Math.round(842 * zoom)}px`,
        }}
      >
        <canvas
          ref={canvasRef}
          className="block max-w-full h-auto"
          style={{
            width: canvasDimensions.width > 0 ? `${canvasDimensions.width}px` : 'auto',
            height: canvasDimensions.height > 0 ? `${canvasDimensions.height}px` : 'auto',
          }}
        />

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

        {/* Redactions Display */}
        {redactions.map((r) => (
          <div
            key={r.id}
            className="absolute bg-black z-30"
            style={{
              left: `${r.x * 100}%`,
              top: `${r.y * 100}%`,
              width: `${r.width * 100}%`,
              height: `${r.height * 100}%`,
            }}
          />
        ))}

        {/* Watermark Preview */}
        {watermark && watermark.text.trim().length > 0 && canvasDimensions.width > 0 && (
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
  );
};
