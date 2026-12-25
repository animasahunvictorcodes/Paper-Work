import React, { useEffect, useLayoutEffect, useState, useRef, useCallback, memo } from 'react';
import {
  RotateCw,
  RotateCcw,
  Trash2,
  Copy,
  Plus,
  Scissors,
  Download,
  GripVertical,
  CheckSquare,
  Square,
  Check,
  FileDown,
  X,
  ChevronLeft,
  LayoutGrid,
  Bookmark,
  ChevronDown,
  ChevronUp,
  Loader2,
} from 'lucide-react';
import { useEditorStore, PageItem } from '../../store/editorStore';
import { pdfRenderer, DocumentOutlineItem } from '../../services/pdfRenderer';
import { renderScheduler } from '../../services/renderScheduler';
import { thumbnailCache } from '../../services/lruCache';
import { useVirtualWindow } from '../../hooks/useVirtualWindow';
import { EditorContextMenu } from './EditorContextMenu';
import { useI18n } from '../../services/i18n';
import * as pdfjsLib from 'pdfjs-dist';

interface PageThumbnailsProps {
  onAddFiles: (files: FileList) => void;
  onSplitRange: (range: string) => void;
  onSplitAll: () => void;
  onCollapse?: () => void;
  width?: number;
}

interface ThumbnailCardProps {
  page: PageItem;
  index: number;
  isCurrent: boolean;
  isBatchSelected: boolean;
  thumbSize: 'S' | 'M' | 'L';
  dragTarget: { index: number; placement: 'before' | 'after' } | null;
  sourceDocBytes?: Uint8Array;
  totalPages: number;
  onSelect: (e: React.MouseEvent, index: number) => void;
  onToggleSelect: (index: number) => void;
  onMoveUp: (index: number) => void;
  onMoveDown: (index: number) => void;
  onRotate: (index: number, angle: number) => void;
  onDuplicate: (index: number) => void;
  onDelete: (index: number) => void;
  onDragStart: (e: React.DragEvent, index: number) => void;
  onDragOver: (e: React.DragEvent, index: number) => void;
  onDrop: (e: React.DragEvent) => void;
  onMeasure?: (index: number, height: number) => void;
  onContextMenu?: (e: React.MouseEvent, index: number) => void;
}

const ThumbnailCard = memo(
  ({
    page,
    index,
    isCurrent,
    isBatchSelected,
    thumbSize,
    dragTarget,
    sourceDocBytes,
    totalPages,
    onSelect,
    onToggleSelect,
    onMoveUp,
    onMoveDown,
    onRotate,
    onDuplicate,
    onDelete,
    onDragStart,
    onDragOver,
    onDrop,
    onMeasure,
    onContextMenu,
  }: ThumbnailCardProps) => {
    const isLandscape = page.rotation === 90 || page.rotation === 270;
    const orientLabel = isLandscape ? 'Landscape' : 'Portrait';
    const targetWidth = thumbSize === 'S' ? 90 : thumbSize === 'L' ? 180 : 130;
    const cacheKey = `thumb_${page.sourcePageIndex + 1}_r${page.rotation}_w${targetWidth}`;

    const [thumbUrl, setThumbUrl] = useState<string | null>(() => {
      const cached = thumbnailCache.get(cacheKey);
      return cached?.dataUrl || null;
    });

    useEffect(() => {
      let isMounted = true;
      const cached = thumbnailCache.get(cacheKey);
      if (cached?.dataUrl) {
        setThumbUrl(cached.dataUrl);
        return;
      }

      if (!sourceDocBytes) return;

      const cancelSchedule = renderScheduler.schedule(
        `thumb_${page.id}_${page.rotation}`,
        'normal',
        async (signal) => {
          if (signal.aborted) throw new Error('Cancelled');
          const proxy = await pdfRenderer.loadDocument(sourceDocBytes, page.sourceDocId);
          if (signal.aborted) throw new Error('Cancelled');
          return pdfRenderer.generateThumbnail(
            proxy,
            page.sourcePageIndex + 1,
            page.rotation,
            targetWidth
          );
        },
        (url) => {
          if (isMounted) setThumbUrl(url);
        },
        (err) => {
          // Render cancelled or failed safely
        }
      );

      return () => {
        isMounted = false;
        cancelSchedule();
      };
    }, [page.id, page.sourcePageIndex, page.rotation, page.sourceDocId, targetWidth, sourceDocBytes, cacheKey]);

    const cardRef = useRef<HTMLDivElement>(null);

    useLayoutEffect(() => {
      const el = cardRef.current;
      if (!el || !onMeasure) return;
      const measure = () => {
        const h = el.offsetHeight;
        if (h > 0) onMeasure(index, h);
      };
      measure();
      if (typeof ResizeObserver !== 'undefined') {
        const ro = new ResizeObserver(measure);
        ro.observe(el);
        return () => ro.disconnect();
      }
    }, [index, thumbUrl, thumbSize, page.rotation, page.crop, isCurrent, isBatchSelected, onMeasure]);

    return (
      <div ref={cardRef} className="relative pb-2" style={{ contain: 'content' }}>
        {/* Insertion drop indicator before card */}
        {dragTarget?.index === index && dragTarget?.placement === 'before' && (
          <div className="h-1 bg-accent rounded-full -my-1 mb-1.5 shadow-sm relative z-20 animate-pulse" />
        )}

        <div
          draggable
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === ' ') {
              e.preventDefault();
              onToggleSelect(index);
            }
          }}
          onDragStart={(e) => onDragStart(e, index)}
          onDragOver={(e) => onDragOver(e, index)}
          onDrop={onDrop}
          onClick={(e) => onSelect(e, index)}
          onContextMenu={(e) => onContextMenu?.(e, index)}
          className={`group relative rounded-lg p-2 transition-all cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-accent ${
            isBatchSelected
              ? 'border-2 border-accent bg-accent/15 dark:bg-accent/20 ring-1 ring-accent/30 shadow-flat-sm'
              : isCurrent
              ? 'border-2 border-accent ring-2 ring-accent/30 bg-paper-50 dark:bg-paper-950 shadow-flat-sm'
              : 'border border-paper-300 dark:border-paper-800 hover:border-paper-400 dark:hover:border-paper-700 bg-white dark:bg-paper-950'
          }`}
        >
          {/* Checkbox for touch & multi-select */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleSelect(index);
            }}
            className={`absolute top-2 left-2 z-10 w-6 h-6 rounded flex items-center justify-center transition-all ${
              isBatchSelected
                ? 'bg-accent text-white shadow-sm'
                : 'bg-white/90 dark:bg-paper-900/90 text-paper-400 hover:text-paper-900 dark:hover:text-paper-100 border border-paper-300 dark:border-paper-700 opacity-80 group-hover:opacity-100'
            }`}
            title={isBatchSelected ? 'Deselect page' : 'Select page'}
            aria-label={isBatchSelected ? `Deselect page ${index + 1}` : `Select page ${index + 1}`}
          >
            {isBatchSelected ? (
              <Check className="w-3.5 h-3.5 stroke-[3]" />
            ) : (
              <Square className="w-3.5 h-3.5" />
            )}
          </button>

          {/* Page Number Pill, Orientation/Angle, and Move up/down */}
          <div className="flex items-center justify-between gap-1 mb-1.5 pl-7 min-w-0 flex-nowrap text-xs">
            <div className="flex items-center gap-1 min-w-0 shrink-0">
              <GripVertical className="w-3.5 h-3.5 cursor-grab active:cursor-grabbing text-paper-400 shrink-0" />
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-paper-100 dark:bg-paper-800 border border-paper-300 dark:border-paper-700 text-[11px] font-sans font-bold text-paper-800 dark:text-paper-200 whitespace-nowrap shrink-0">
                {isCurrent && (
                  <span className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse shrink-0" title="Current active page" />
                )}
                <span>{index + 1}</span>
              </span>
            </div>

            <div className="flex items-center gap-0.5 min-w-0">
              <span
                className="text-[10px] font-sans px-1.5 py-0.5 rounded bg-paper-200 dark:bg-paper-800 text-paper-700 dark:text-paper-300 font-semibold whitespace-nowrap truncate"
                title={`${orientLabel}, ${page.rotation}° rotation${page.crop ? ', cropped' : ''}`}
              >
                {orientLabel[0]} &middot; {page.rotation}&deg;
              </span>

              {/* Accessible Move up / Move down buttons */}
              <div className="flex items-center shrink-0">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (index > 0) onMoveUp(index);
                  }}
                  disabled={index === 0}
                  className="min-w-[24px] min-h-[24px] flex items-center justify-center rounded hover:bg-paper-200 dark:hover:bg-paper-800 text-paper-500 hover:text-paper-900 dark:hover:text-paper-100 disabled:opacity-20 transition-colors"
                  title="Move page up"
                  aria-label={`Move page ${index + 1} up`}
                >
                  <ChevronUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (index < totalPages - 1) onMoveDown(index);
                  }}
                  disabled={index === totalPages - 1}
                  className="min-w-[24px] min-h-[24px] flex items-center justify-center rounded hover:bg-paper-200 dark:hover:bg-paper-800 text-paper-500 hover:text-paper-900 dark:hover:text-paper-100 disabled:opacity-20 transition-colors"
                  title="Move page down"
                  aria-label={`Move page ${index + 1} down`}
                >
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Thumbnail Preview Area */}
          <div
            className={`relative mx-auto w-full ${page.crop ? '' : isLandscape ? 'aspect-[1.414/1]' : 'aspect-[1/1.414]'} bg-paper-200/60 dark:bg-paper-800/60 rounded flex items-center justify-center overflow-hidden border border-paper-200 dark:border-paper-800 transition-colors`}
            style={{
              maxWidth:
                thumbSize === 'S'
                  ? '92px'
                  : thumbSize === 'L'
                  ? '100%'
                  : 'clamp(112px, 68%, 172px)',
              ...(page.crop
                ? {
                    aspectRatio: `${Math.max(0.25, ((isLandscape ? 1.414 : 1 / 1.414) * page.crop.width) / page.crop.height)}`,
                  }
                : {}),
            }}
          >
            {page.crop && (
              <span className="absolute top-1 right-1 z-10 px-1 py-0.5 rounded bg-accent text-white text-[9px] font-bold shadow-xs pointer-events-none">
                Crop
              </span>
            )}
            {thumbUrl ? (
              <img
                src={thumbUrl}
                alt={`Thumbnail of page ${index + 1}`}
                className={page.crop ? 'block max-w-none' : 'w-full h-full object-contain'}
                style={
                  page.crop
                    ? {
                        position: 'absolute',
                        width: `${100 / page.crop.width}%`,
                        height: `${100 / page.crop.height}%`,
                        left: `${-(page.crop.x / page.crop.width) * 100}%`,
                        top: `${-(page.crop.y / page.crop.height) * 100}%`,
                      }
                    : undefined
                }
                loading="lazy"
                decoding="async"
              />
            ) : (
              <div className="flex flex-col items-center justify-center gap-1 text-[11px] font-sans text-paper-400">
                <span className="font-bold opacity-60">p.{index + 1}</span>
              </div>
            )}
          </div>

          {/* Quick Actions: Rotate, Duplicate, Delete */}
          <div className="mt-2 flex items-center justify-between border-t border-paper-200 dark:border-paper-800/80 pt-1.5 opacity-90 group-hover:opacity-100">
            <div className="flex items-center gap-0.5">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onRotate(index, -90);
                }}
                className="min-w-[28px] min-h-[28px] flex items-center justify-center rounded hover:bg-paper-200 dark:hover:bg-paper-800 text-paper-600 dark:text-paper-400"
                title="Rotate left 90°"
                aria-label={`Rotate page ${index + 1} left`}
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onRotate(index, 90);
                }}
                className="min-w-[28px] min-h-[28px] flex items-center justify-center rounded hover:bg-paper-200 dark:hover:bg-paper-800 text-paper-600 dark:text-paper-400"
                title="Rotate right 90°"
                aria-label={`Rotate page ${index + 1} right`}
              >
                <RotateCw className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex items-center gap-0.5">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onDuplicate(index);
                }}
                className="min-w-[28px] min-h-[28px] flex items-center justify-center rounded hover:bg-paper-200 dark:hover:bg-paper-800 text-paper-600 dark:text-paper-400"
                title="Duplicate page"
                aria-label={`Duplicate page ${index + 1}`}
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete(index);
                }}
                disabled={totalPages <= 1}
                className="min-w-[28px] min-h-[28px] flex items-center justify-center rounded hover:bg-red-100 dark:hover:bg-red-950/40 text-paper-600 dark:text-paper-400 hover:text-red-600 disabled:opacity-30"
                title="Delete page"
                aria-label={`Delete page ${index + 1}`}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Insertion drop indicator after card */}
        {dragTarget?.index === index && dragTarget?.placement === 'after' && (
          <div className="h-1 bg-accent rounded-full -my-1 mt-1.5 shadow-sm relative z-20 animate-pulse" />
        )}
      </div>
    );
  }
);

export const PageThumbnails: React.FC<PageThumbnailsProps> = ({
  onAddFiles,
  onSplitRange,
  onSplitAll,
  onCollapse,
  width,
}) => {
  const { t } = useI18n();
  const {
    pages,
    currentPageIndex,
    setCurrentPageIndex,
    rotatePage,
    deletePage,
    duplicatePage,
    reorderPages,
    reorderBatchPages,
    sourceDocs,
    selectedPageIndices,
    togglePageSelection,
    selectAllPages,
    selectOddPages,
    selectEvenPages,
    clearPageSelection,
    batchRotateSelected,
    batchDeleteSelected,
    batchDuplicateSelected,
    replacePageWithSource,
    isLargeDocument,
  } = useEditorStore();

  const replaceInputRef = useRef<HTMLInputElement>(null);
  const replaceTargetIndexRef = useRef<number>(0);

  const [sidebarTab, setSidebarTab] = useState<'pages' | 'outline'>('pages');
  const [thumbSize, setThumbSize] = useState<'S' | 'M' | 'L'>('M');
  const [outlineItems, setOutlineItems] = useState<DocumentOutlineItem[]>([]);
  const [isExtractingOutline, setIsExtractingOutline] = useState(false);
  const [expandedOutlineNodes, setExpandedOutlineNodes] = useState<Record<string, boolean>>({});
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragTarget, setDragTarget] = useState<{ index: number; placement: 'before' | 'after' } | null>(null);
  const [lastClickedIndex, setLastClickedIndex] = useState<number | null>(null);
  const [thumbContextMenu, setThumbContextMenu] = useState<{ x: number; y: number; index: number } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Lazy extract outline only when user opens Outline tab (Item 6 & 14)
  useEffect(() => {
    if (sidebarTab !== 'outline' || !pages.length || outlineItems.length > 0 || isExtractingOutline) {
      return;
    }
    const firstPage = pages[0];
    const bytes = sourceDocs[firstPage.sourceDocId];
    if (!bytes) return;

    let isCancelled = false;
    setIsExtractingOutline(true);

    pdfRenderer
      .loadDocument(bytes, firstPage.sourceDocId)
      .then(async (docProxy) => {
        if (isCancelled) return;
        const items = await pdfRenderer.extractOutline(docProxy);
        if (!isCancelled) {
          setOutlineItems(items);
          setIsExtractingOutline(false);
        }
      })
      .catch(() => {
        if (!isCancelled) setIsExtractingOutline(false);
      });

    return () => {
      isCancelled = true;
    };
  }, [sidebarTab, pages, sourceDocs, outlineItems.length, isExtractingOutline]);

  // Virtual windowing for thumbnail cards (Item 1, 7)
  const estimateHeight = useCallback(
    (index: number) => {
      const p = pages[index];
      const isLandscape = p?.rotation === 90 || p?.rotation === 270;
      const baseH =
        thumbSize === 'S'
          ? isLandscape ? 156 : 210
          : thumbSize === 'L'
          ? isLandscape ? 236 : 365
          : isLandscape ? 196 : 276;
      if (!p?.crop) return baseH;
      const chromeH = 92;
      const imgH = Math.max(40, baseH - chromeH);
      const cropScale = Math.max(0.35, Math.min(1.4, p.crop.height / Math.max(0.1, p.crop.width)));
      return Math.round(chromeH + imgH * cropScale);
    },
    [pages, thumbSize]
  );

  const { virtualItems, totalHeight, scrollToIndex, setItemHeight, resetMeasurements, startIndex, endIndex } = useVirtualWindow({
    totalCount: pages.length,
    estimateItemHeight: estimateHeight,
    overscan: isLargeDocument ? 2 : 4,
    containerRef,
  });

  // Re-measure cleanly on S/M/L change (ResizeObserver handles sidebar width drags without wiping existing cards)
  useEffect(() => {
    resetMeasurements();
  }, [thumbSize, resetMeasurements]);

  // Sidebar follows current page (smooth when near, instant when far) with 3-second manual scroll pause (P2.5)
  const isManualScrolling = useRef(false);
  const manualScrollTimer = useRef<any>(null);
  const prevPageRef = useRef(currentPageIndex);

  const handleManualScroll = useCallback(() => {
    isManualScrolling.current = true;
    if (manualScrollTimer.current) clearTimeout(manualScrollTimer.current);
    manualScrollTimer.current = setTimeout(() => {
      isManualScrolling.current = false;
    }, 3000);
  }, []);

  useEffect(() => {
    if (isManualScrolling.current) return;
    const prev = prevPageRef.current;
    prevPageRef.current = currentPageIndex;
    scrollToIndex(currentPageIndex, 'center');
  }, [currentPageIndex, scrollToIndex]);

  const isCurrentPageOffscreen = currentPageIndex < startIndex || currentPageIndex > endIndex;

  const handlePageClick = useCallback(
    (e: React.MouseEvent, index: number) => {
      if (e.shiftKey && lastClickedIndex !== null) {
        const start = Math.min(lastClickedIndex, index);
        const end = Math.max(lastClickedIndex, index);
        const range = Array.from({ length: end - start + 1 }, (_, i) => start + i);
        const newSelected = Array.from(new Set([...selectedPageIndices, ...range]));
        useEditorStore.getState().setSelectedPageIndices(newSelected);
      } else if (e.ctrlKey || e.metaKey) {
        togglePageSelection(index);
      } else {
        setCurrentPageIndex(index);
      }
      setLastClickedIndex(index);
    },
    [lastClickedIndex, selectedPageIndices, togglePageSelection, setCurrentPageIndex]
  );

  const handleExtractSelected = () => {
    if (selectedPageIndices.length === 0) return;
    const sorted = [...selectedPageIndices].sort((a, b) => a - b);
    const rangeStr = sorted.map((i) => i + 1).join(',');
    onSplitRange(rangeStr);
  };

  const handleDragStart = (e: React.DragEvent, index: number) => {
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(index));
  };

  const handleCardDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';

    if (containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const relY = e.clientY - rect.top;
      if (relY < 50) {
        containerRef.current.scrollTop -= 10;
      } else if (relY > rect.height - 50) {
        containerRef.current.scrollTop += 10;
      }
    }

    const cardRect = e.currentTarget.getBoundingClientRect();
    const placement = e.clientY - cardRect.top < cardRect.height / 2 ? 'before' : 'after';
    setDragTarget({ index, placement });
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (draggedIndex !== null && dragTarget !== null) {
      let target = dragTarget.placement === 'after' ? dragTarget.index + 1 : dragTarget.index;
      if (selectedPageIndices.includes(draggedIndex) && selectedPageIndices.length > 1) {
        reorderBatchPages(selectedPageIndices, dragTarget.index);
      } else {
        if (target > draggedIndex) target -= 1;
        if (target !== draggedIndex && target >= 0 && target < pages.length) {
          reorderPages(draggedIndex, target);
        }
      }
    }
    setDraggedIndex(null);
    setDragTarget(null);
  };

  const renderOutlineTree = (items: DocumentOutlineItem[], level = 0): React.ReactNode => {
    return items.map((item, idx) => {
      const key = `${level}-${idx}-${item.title}`;
      const hasChildren = item.items && item.items.length > 0;
      const isExpanded = expandedOutlineNodes[key] !== false;

      return (
        <div key={key} className="space-y-0.5">
          <div
            onClick={() => {
              if (typeof item.pageIndex === 'number' && item.pageIndex >= 0 && item.pageIndex < pages.length) {
                setCurrentPageIndex(item.pageIndex);
              }
            }}
            style={{ paddingLeft: `${Math.min(level * 12 + 6, 32)}px` }}
            className={`flex items-center justify-between gap-1.5 py-1.5 pr-2 rounded text-xs font-sans transition-colors cursor-pointer ${
              typeof item.pageIndex === 'number' && item.pageIndex === currentPageIndex
                ? 'bg-accent/15 text-accent font-bold'
                : 'text-paper-800 dark:text-paper-200 hover:bg-paper-200/80 dark:hover:bg-paper-800'
            }`}
          >
            <div className="flex items-center gap-1 min-w-0">
              {hasChildren ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setExpandedOutlineNodes((prev) => ({ ...prev, [key]: !isExpanded }));
                  }}
                  className="p-0.5 rounded hover:bg-paper-300 dark:hover:bg-paper-700 text-paper-500"
                >
                  <ChevronDown className={`w-3 h-3 transition-transform ${isExpanded ? '' : '-rotate-90'}`} />
                </button>
              ) : (
                <span className="w-4 shrink-0" />
              )}
              <span className="truncate" title={item.title}>
                {item.title}
              </span>
            </div>

            {typeof item.pageIndex === 'number' && (
              <span className="text-[10px] font-sans text-paper-400 shrink-0 px-1 py-0.5 rounded bg-paper-200/60 dark:bg-paper-800/60">
                p.{item.pageIndex + 1}
              </span>
            )}
          </div>

          {hasChildren && isExpanded && (
            <div className="space-y-0.5">{renderOutlineTree(item.items!, level + 1)}</div>
          )}
        </div>
      );
    });
  };

  return (
    <aside
      style={{ width: width ? `${width}px` : undefined }}
      className={`${width ? '' : 'w-56 sm:w-64'} bg-paper-100 dark:bg-paper-900/60 border-r border-paper-300 dark:border-paper-800 flex flex-col h-full select-none shrink-0 overflow-hidden min-w-0`}
    >
      {/* Top action bar: Segmented control + Collapse */}
      <div className="p-2.5 border-b border-paper-300 dark:border-paper-800 space-y-2 shrink-0 min-w-0">
        <div className="flex items-center justify-between gap-1.5 min-w-0">
          <div className="flex items-center gap-0.5 bg-paper-200/90 dark:bg-paper-800/90 p-0.5 rounded-lg text-xs font-sans min-w-0 flex-1">
            <button
              onClick={() => setSidebarTab('pages')}
              className={`flex-1 min-w-0 truncate px-2 py-1 rounded-md transition-colors font-bold ${
                sidebarTab === 'pages'
                  ? 'bg-white dark:bg-paper-900 text-paper-900 dark:text-paper-100 shadow-xs'
                  : 'text-paper-600 dark:text-paper-400 hover:text-paper-900'
              }`}
            >
              {t('editor.pages')} ({pages.length})
            </button>
            <button
              onClick={() => setSidebarTab('outline')}
              className={`flex-1 min-w-0 px-2 py-1 rounded-md transition-colors font-bold flex items-center justify-center gap-1 ${
                sidebarTab === 'outline'
                  ? 'bg-white dark:bg-paper-900 text-paper-900 dark:text-paper-100 shadow-xs'
                  : 'text-paper-600 dark:text-paper-400 hover:text-paper-900'
              }`}
              title="Document Outline & Bookmarks"
            >
              <Bookmark className="w-3 h-3 text-paper-500 shrink-0" />
              <span className="truncate">{t('editor.outline')}{outlineItems.length > 0 ? ` (${outlineItems.length})` : ''}</span>
            </button>
          </div>

          {onCollapse && (
            <button
              onClick={onCollapse}
              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-paper-700 dark:text-paper-300 hover:text-paper-950 dark:hover:text-white hover:bg-paper-200 dark:hover:bg-paper-800 transition-colors shrink-0"
              title="Collapse page thumbnails"
              aria-label="Collapse page thumbnails"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Thumbnail-size segmented control row */}
        <div className="flex items-center justify-between gap-2 min-w-0">
          <span className="text-[11px] font-sans font-semibold text-paper-600 dark:text-paper-400 truncate">
            {t('editor.thumbnails')}
          </span>
          <div
            className="flex items-center bg-paper-200/90 dark:bg-paper-800/90 p-0.5 rounded-lg text-xs font-sans h-8 shrink-0"
            role="group"
            aria-label="Thumbnail size"
          >
            {(['S', 'M', 'L'] as const).map((sz) => (
              <button
                key={sz}
                onClick={() => setThumbSize(sz)}
                className={`h-7 px-2.5 flex items-center justify-center rounded-md transition-colors font-bold text-xs ${
                  thumbSize === sz
                    ? 'bg-white dark:bg-paper-900 text-accent shadow-xs'
                    : 'text-paper-700 dark:text-paper-300 hover:text-paper-950 dark:hover:text-white'
                }`}
                title={`Thumbnail size: ${sz}`}
                aria-label={`Thumbnail size ${sz}`}
                aria-pressed={thumbSize === sz}
              >
                {sz}
              </button>
            ))}
          </div>
        </div>

        {/* Hidden file input for merging */}
        <input
          ref={fileInputRef}
          type="file"
          accept="application/pdf"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files && e.target.files.length > 0) {
              onAddFiles(e.target.files);
            }
          }}
        />
        <input
          ref={replaceInputRef}
          type="file"
          accept="application/pdf"
          className="hidden"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (!file) return;
            try {
              const buffer = await file.arrayBuffer();
              const bytes = new Uint8Array(buffer);
              const proxy = await pdfRenderer.loadDocument(bytes);
              const docId = `replace_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
              const replacementPages = Array.from({ length: proxy.numPages }, (_, idx) => ({
                id: `${docId}_p${idx}`,
                sourceDocId: docId,
                sourcePageIndex: idx,
                rotation: 0,
              }));
              replacePageWithSource(replaceTargetIndexRef.current, docId, bytes, replacementPages);
            } catch (err) {
              console.warn('Replace page failed:', err);
            }
          }}
        />

        <button
          onClick={() => fileInputRef.current?.click()}
          className="w-full flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-bold font-sans rounded-lg border-2 border-dashed border-paper-400 dark:border-paper-700 hover:border-paper-900 dark:hover:border-paper-300 bg-paper-50/50 dark:bg-paper-950/40 text-paper-900 dark:text-paper-100 transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{t('editor.mergeAnother')}</span>
        </button>

        {/* Quick Batch Selection Labeled Chips (P2.5: 4.5:1 contrast and 44px hit areas) */}
        <div className="flex items-center justify-between pt-1 text-xs font-sans text-paper-700 dark:text-paper-300">
          <span className="font-semibold text-paper-900 dark:text-paper-100">{t('editor.select')}</span>
          <div className="flex items-center gap-1">
            <button
              onClick={selectAllPages}
              className="min-h-[44px] px-3 flex items-center justify-center rounded-lg font-bold text-xs bg-paper-200 dark:bg-paper-800 text-paper-900 dark:text-paper-100 hover:bg-paper-300 dark:hover:bg-paper-700 transition-colors"
              aria-label="Select all pages"
            >
              {t('editor.all')}
            </button>
            <button
              onClick={selectOddPages}
              className="min-h-[44px] px-3 flex items-center justify-center rounded-lg font-bold text-xs bg-paper-200 dark:bg-paper-800 text-paper-900 dark:text-paper-100 hover:bg-paper-300 dark:hover:bg-paper-700 transition-colors"
              aria-label="Select odd pages"
            >
              {t('editor.odd')}
            </button>
            <button
              onClick={selectEvenPages}
              className="min-h-[44px] px-3 flex items-center justify-center rounded-lg font-bold text-xs bg-paper-200 dark:bg-paper-800 text-paper-900 dark:text-paper-100 hover:bg-paper-300 dark:hover:bg-paper-700 transition-colors"
              aria-label="Select even pages"
            >
              {t('editor.even')}
            </button>
          </div>
        </div>
      </div>

      {/* Main sidebar body: Pages vs Outline */}
      {sidebarTab === 'outline' ? (
        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {isExtractingOutline ? (
            <div className="py-8 flex flex-col items-center justify-center text-center text-xs font-sans text-paper-500 space-y-2">
              <Loader2 className="w-5 h-5 animate-spin text-accent" />
              <span>Scanning document outline...</span>
            </div>
          ) : outlineItems.length === 0 ? (
            <div className="py-8 px-2 text-center text-xs font-sans text-paper-500 space-y-2">
              <Bookmark className="w-6 h-6 mx-auto text-paper-400 opacity-60" />
              <p className="font-semibold text-paper-800 dark:text-paper-200">No Bookmarks Found</p>
              <p className="text-[11px] leading-relaxed text-paper-500">
                This document does not have an embedded table of contents or bookmarks tree.
              </p>
            </div>
          ) : (
            <div className="space-y-1">
              <div className="text-[10px] font-heading font-bold uppercase tracking-wider text-paper-400 px-1 mb-1">
                Table of Contents
              </div>
              {renderOutlineTree(outlineItems)}
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Virtualized scrollable list of thumbnails (P2.5: follows current page, 3s manual pause) */}
          <div
            ref={containerRef}
            onScroll={handleManualScroll}
            onDragLeave={() => setDragTarget(null)}
            className="flex-1 overflow-y-auto p-3 relative"
            style={{ minHeight: 0 }}
          >
            {/* Floating "Current Page" Button when active page is offscreen (P2.5) */}
            {isCurrentPageOffscreen && (
              <button
                onClick={() => {
                  isManualScrolling.current = false;
                  scrollToIndex(currentPageIndex, 'center');
                }}
                className="sticky top-2 left-1/2 -translate-x-1/2 z-30 mx-auto flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-accent text-white font-sans font-bold text-xs shadow-lg hover:bg-accent-hover transition-all animate-bounce"
                title={`Jump to current page (${currentPageIndex + 1})`}
              >
                <span>Current page (p. {currentPageIndex + 1})</span>
              </button>
            )}

            <div style={{ height: `${totalHeight}px`, position: 'relative', width: '100%' }}>
              {virtualItems.map(({ index, offsetTop }) => {
                const page = pages[index];
                if (!page) return null;
                const isCurrent = index === currentPageIndex;
                const isBatchSelected = selectedPageIndices.includes(index);
                const bytes = sourceDocs[page.sourceDocId];

                return (
                  <div
                    key={page.id}
                    style={{
                      position: 'absolute',
                      top: `${offsetTop}px`,
                      left: 0,
                      right: 0,
                    }}
                  >
                    <ThumbnailCard
                      page={page}
                      index={index}
                      isCurrent={isCurrent}
                      isBatchSelected={isBatchSelected}
                      thumbSize={thumbSize}
                      dragTarget={dragTarget}
                      sourceDocBytes={bytes}
                      totalPages={pages.length}
                      onSelect={handlePageClick}
                      onToggleSelect={togglePageSelection}
                      onMoveUp={(idx) => reorderPages(idx, idx - 1)}
                      onMoveDown={(idx) => reorderPages(idx, idx + 1)}
                      onRotate={rotatePage}
                      onDuplicate={duplicatePage}
                      onDelete={deletePage}
                      onDragStart={handleDragStart}
                      onDragOver={handleCardDragOver}
                      onDrop={handleDrop}
                      onMeasure={setItemHeight}
                      onContextMenu={(e, idx) => {
                        if (e.shiftKey) return;
                        e.preventDefault();
                        setThumbContextMenu({ x: e.clientX, y: e.clientY, index: idx });
                      }}
                    />
                  </div>
                );
              })}
            </div>
          </div>

          {/* Docked Batch Actions Bar */}
          {selectedPageIndices.length > 0 && (
            <div className="p-2.5 bg-paper-900 text-white dark:bg-paper-100 dark:text-paper-900 border-t border-paper-800 dark:border-paper-200 shadow-2xl space-y-2 shrink-0">
              <div className="flex items-center justify-between text-xs font-sans">
                <span className="font-bold">
                  {selectedPageIndices.length} page{selectedPageIndices.length > 1 ? 's' : ''} selected
                </span>
                <button
                  onClick={clearPageSelection}
                  className="text-[11px] underline opacity-80 hover:opacity-100 transition-opacity"
                >
                  Clear
                </button>
              </div>

              <div className="grid grid-cols-4 gap-1">
                <button
                  onClick={() => batchRotateSelected(90)}
                  className="flex flex-col items-center justify-center p-1.5 rounded bg-white/10 dark:bg-black/10 hover:bg-white/20 dark:hover:bg-black/20 text-xs font-sans transition-colors"
                  title="Rotate selected pages 90°"
                >
                  <RotateCw className="w-3.5 h-3.5 mb-0.5" />
                  <span className="text-[10px]">Rotate</span>
                </button>

                <button
                  onClick={batchDuplicateSelected}
                  className="flex flex-col items-center justify-center p-1.5 rounded bg-white/10 dark:bg-black/10 hover:bg-white/20 dark:hover:bg-black/20 text-xs font-sans transition-colors"
                  title="Duplicate selected pages"
                >
                  <Copy className="w-3.5 h-3.5 mb-0.5" />
                  <span className="text-[10px]">Clone</span>
                </button>

                <button
                  onClick={handleExtractSelected}
                  className="flex flex-col items-center justify-center p-1.5 rounded bg-white/10 dark:bg-black/10 hover:bg-white/20 dark:hover:bg-black/20 text-xs font-sans transition-colors"
                  title="Extract selected pages as separate PDF"
                >
                  <FileDown className="w-3.5 h-3.5 mb-0.5" />
                  <span className="text-[10px]">Extract</span>
                </button>

                <button
                  onClick={batchDeleteSelected}
                  disabled={pages.length <= selectedPageIndices.length}
                  className="flex flex-col items-center justify-center p-1.5 rounded bg-red-600/30 dark:bg-red-500/20 hover:bg-red-600/50 text-red-200 dark:text-red-700 disabled:opacity-30 text-xs font-sans transition-colors"
                  title="Delete selected pages"
                >
                  <Trash2 className="w-3.5 h-3.5 mb-0.5" />
                  <span className="text-[10px]">Delete</span>
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {thumbContextMenu && (
        <EditorContextMenu
          x={thumbContextMenu.x}
          y={thumbContextMenu.y}
          onClose={() => setThumbContextMenu(null)}
          items={[
            {
              id: 'rotate-right',
              label: 'Rotate Right 90°',
              icon: <RotateCw className="w-3.5 h-3.5" />,
              onSelect: () => rotatePage(thumbContextMenu.index, 90),
            },
            {
              id: 'rotate-left',
              label: 'Rotate Left 90°',
              icon: <RotateCcw className="w-3.5 h-3.5" />,
              onSelect: () => rotatePage(thumbContextMenu.index, -90),
            },
            {
              id: 'duplicate',
              label: 'Duplicate Page',
              icon: <Copy className="w-3.5 h-3.5" />,
              dividerBefore: true,
              onSelect: () => duplicatePage(thumbContextMenu.index),
            },
            {
              id: 'replace-page',
              label: 'Replace Page with PDF...',
              icon: <Plus className="w-3.5 h-3.5" />,
              onSelect: () => {
                replaceTargetIndexRef.current = thumbContextMenu.index;
                replaceInputRef.current?.click();
              },
            },
            {
              id: 'move-up',
              label: 'Move Page Up',
              icon: <ChevronUp className="w-3.5 h-3.5" />,
              disabled: thumbContextMenu.index === 0,
              onSelect: () => reorderPages(thumbContextMenu.index, thumbContextMenu.index - 1),
            },
            {
              id: 'move-down',
              label: 'Move Page Down',
              icon: <ChevronDown className="w-3.5 h-3.5" />,
              disabled: thumbContextMenu.index >= pages.length - 1,
              onSelect: () => reorderPages(thumbContextMenu.index, thumbContextMenu.index + 1),
            },
            {
              id: 'toggle-select',
              label: selectedPageIndices.includes(thumbContextMenu.index)
                ? 'Deselect Page'
                : 'Select Page',
              icon: <CheckSquare className="w-3.5 h-3.5" />,
              dividerBefore: true,
              onSelect: () => togglePageSelection(thumbContextMenu.index),
            },
            {
              id: 'delete',
              label: 'Delete Page',
              icon: <Trash2 className="w-3.5 h-3.5" />,
              danger: true,
              disabled: pages.length <= 1,
              dividerBefore: true,
              onSelect: () => deletePage(thumbContextMenu.index),
            },
          ]}
        />
      )}
    </aside>
  );
};
