import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { useEditorStore, PageItem } from '../../store/editorStore';
import { pdfRenderer } from '../../services/pdfRenderer';
import { thumbnailCache } from '../../services/lruCache';
import { renderScheduler } from '../../services/renderScheduler';
import { toastManager } from '../../services/toastManager';
import {
  RotateCw,
  Copy,
  Trash2,
  ArrowUp,
  ArrowDown,
  Plus,
  Scissors,
  CheckSquare,
  Square,
  ExternalLink,
  GripVertical,
  X,
} from 'lucide-react';

interface PhonePagesSheetProps {
  onAddFiles?: (files: FileList) => void;
  onSplitRange?: (range: string) => void;
  onExtractPages?: (indices: number[]) => void;
  onClose: () => void;
}

const PhonePageThumbnailItem = React.memo(({
  page,
  index,
  sourceDocBytes,
}: {
  page: PageItem;
  index: number;
  sourceDocBytes?: Uint8Array;
}) => {
  const targetWidth = 140;
  const cacheKey = `thumb_${page.sourcePageIndex + 1}_r${page.rotation}_w${targetWidth}`;

  const [thumbUrl, setThumbUrl] = useState<string | null>(() => {
    const cached = thumbnailCache.get(cacheKey);
    return cached?.dataUrl || null;
  });
  const [loading, setLoading] = useState(!thumbUrl);

  useEffect(() => {
    let isMounted = true;
    const cached = thumbnailCache.get(cacheKey);
    if (cached?.dataUrl) {
      setThumbUrl(cached.dataUrl);
      setLoading(false);
      return;
    }

    if (!sourceDocBytes) return;

    setLoading(true);
    const cancelSchedule = renderScheduler.schedule(
      `phone_thumb_${page.id}_${page.rotation}`,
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
        if (isMounted) {
          setThumbUrl(url);
          setLoading(false);
        }
      },
      () => {
        if (isMounted) setLoading(false);
      }
    );

    return () => {
      isMounted = false;
      cancelSchedule();
    };
  }, [page.id, page.sourcePageIndex, page.rotation, page.sourceDocId, targetWidth, sourceDocBytes, cacheKey]);

  return (
    <div className="w-full h-full flex items-center justify-center relative overflow-hidden bg-white dark:bg-paper-950 p-1">
      {thumbUrl ? (
        <img
          src={thumbUrl}
          alt={`Thumbnail of page ${index + 1}`}
          className="max-h-full max-w-full object-contain pointer-events-none select-none rounded shadow-xs"
          loading="lazy"
        />
      ) : (
        <div className="flex flex-col items-center justify-center p-2 text-center">
          <span className="text-xl font-sans font-bold text-paper-400 dark:text-paper-600">
            {index + 1}
          </span>
          {loading ? (
            <div className="w-3.5 h-3.5 mt-1 border-2 border-accent border-t-transparent rounded-full animate-spin" />
          ) : page.rotation > 0 ? (
            <span className="text-[10px] text-paper-500 font-sans">
              {page.rotation}°
            </span>
          ) : null}
        </div>
      )}
    </div>
  );
});
PhonePageThumbnailItem.displayName = 'PhonePageThumbnailItem';

export const PhonePagesSheet: React.FC<PhonePagesSheetProps> = ({
  onAddFiles,
  onSplitRange,
  onExtractPages,
  onClose,
}) => {
  const {
    pages,
    sourceDocs,
    currentPageIndex,
    setCurrentPageIndex,
    selectedPageIndices,
    setSelectedPageIndices,
    togglePageSelection,
    selectAllPages,
    clearPageSelection,
    batchRotateSelected,
    batchDuplicateSelected,
    batchDeleteSelected,
    reorderPages,
    rotatePage,
    deletePage,
    rotateAllPages,
    undo,
  } = useEditorStore();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [containerHeight, setContainerHeight] = useState(400);
  const [splitDialogOpen, setSplitDialogOpen] = useState(false);
  const [splitRangeInput, setSplitRangeInput] = useState('');
  const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Track scroll position for virtualization
  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    setScrollTop(e.currentTarget.scrollTop);
  };

  useEffect(() => {
    if (containerRef.current) {
      setContainerHeight(containerRef.current.clientHeight || 400);
    }
  }, []);

  const isMultiSelect = selectedPageIndices.length > 0;

  // Long-press handling to enter multi-select mode (Requirement M3.1)
  const handlePointerDown = (index: number) => {
    longPressTimer.current = setTimeout(() => {
      if (!selectedPageIndices.includes(index)) {
        setSelectedPageIndices([...selectedPageIndices, index]);
      }
    }, 500);
  };

  const handlePointerUpOrLeave = () => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  };

  const handleCardClick = (index: number) => {
    if (isMultiSelect) {
      togglePageSelection(index);
    } else {
      setCurrentPageIndex(index);
      onClose();
    }
  };

  // Virtualization constants: 2 columns, estimated item height ~210px
  const COLUMNS = 2;
  const ITEM_HEIGHT = 210;
  const totalRows = Math.ceil(pages.length / COLUMNS);
  const overscan = 4;

  const startRow = Math.max(0, Math.floor(scrollTop / ITEM_HEIGHT) - overscan);
  const endRow = Math.min(totalRows, Math.ceil((scrollTop + containerHeight) / ITEM_HEIGHT) + overscan);

  const visibleIndices = useMemo(() => {
    const indices: number[] = [];
    for (let row = startRow; row < endRow; row++) {
      for (let col = 0; col < COLUMNS; col++) {
        const idx = row * COLUMNS + col;
        if (idx < pages.length) indices.push(idx);
      }
    }
    return indices;
  }, [startRow, endRow, pages.length]);

  const handleDeleteWithUndo = () => {
    const count = selectedPageIndices.length;
    batchDeleteSelected();
    toastManager.show({
      message: `Deleted ${count} ${count === 1 ? 'page' : 'pages'}.`,
      action: {
        label: 'Undo',
        onClick: () => undo(),
        accent: true,
      },
    });
  };

  const handleSplitSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (splitRangeInput.trim() && onSplitRange) {
      onSplitRange(splitRangeInput.trim());
      setSplitDialogOpen(false);
      onClose();
    }
  };

  return (
    <div className="flex flex-col h-full w-full select-none font-sans text-paper-900 dark:text-paper-100">
      {/* Top Action Bar: Merge & Split Buttons */}
      <div className="flex items-center justify-between pb-2 mb-2 border-b border-paper-200 dark:border-paper-800 shrink-0 gap-2">
        <div className="flex items-center gap-1.5">
          <input
            type="file"
            ref={fileInputRef}
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0 && onAddFiles) {
                onAddFiles(e.target.files);
              }
            }}
            accept="application/pdf"
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[44px] px-2.5 py-1.5 bg-paper-200 dark:bg-paper-800 hover:bg-paper-300 dark:hover:bg-paper-700 rounded-xl border border-paper-300 dark:border-paper-700 text-xs font-bold flex items-center gap-1.5"
            title="Append another PDF to document"
          >
            <Plus className="w-4 h-4 text-accent" />
            <span>Merge PDF</span>
          </button>

          {onSplitRange && (
            <button
              type="button"
              onClick={() => setSplitDialogOpen(true)}
              className="min-h-[44px] px-2.5 py-1.5 bg-paper-200 dark:bg-paper-800 hover:bg-paper-300 dark:hover:bg-paper-700 rounded-xl border border-paper-300 dark:border-paper-700 text-xs font-bold flex items-center gap-1.5"
              title="Split pages by range"
            >
              <Scissors className="w-4 h-4 text-accent" />
              <span>Split</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              rotateAllPages(90);
              toastManager.show({
                message: 'All pages rotated 90°',
                type: 'info',
                durationMs: 2000,
              });
            }}
            className="min-h-[44px] px-2.5 py-1.5 bg-paper-200 dark:bg-paper-800 hover:bg-paper-300 dark:hover:bg-paper-700 rounded-xl border border-paper-300 dark:border-paper-700 text-xs font-bold flex items-center gap-1.5"
            title="Rotate all pages 90 degrees"
          >
            <RotateCw className="w-3.5 h-3.5 text-accent" />
            <span>Rotate All</span>
          </button>
        </div>

        {/* Selection mode toggles */}
        <div className="flex items-center gap-1">
          {isMultiSelect ? (
            <button
              type="button"
              onClick={clearPageSelection}
              className="min-h-[44px] px-2.5 py-1 text-xs text-accent font-bold hover:underline"
            >
              Deselect All
            </button>
          ) : (
            <button
              type="button"
              onClick={selectAllPages}
              className="min-h-[44px] px-2.5 py-1 text-xs text-paper-700 dark:text-paper-300 font-bold hover:underline"
            >
              Select All
            </button>
          )}
        </div>
      </div>

      {/* Virtualized Grid Container */}
      <div
        ref={containerRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto overscroll-contain relative min-h-[300px]"
      >
        <div
          style={{ height: `${totalRows * ITEM_HEIGHT}px` }}
          className="relative w-full"
        >
          {visibleIndices.map((idx) => {
            const page = pages[idx];
            const isSelected = selectedPageIndices.includes(idx);
            const isCurrent = currentPageIndex === idx;
            const row = Math.floor(idx / COLUMNS);
            const col = idx % COLUMNS;

            return (
              <div
                key={page.id}
                onPointerDown={() => handlePointerDown(idx)}
                onPointerUp={handlePointerUpOrLeave}
                onPointerLeave={handlePointerUpOrLeave}
                onClick={() => handleCardClick(idx)}
                style={{
                  position: 'absolute',
                  top: `${row * ITEM_HEIGHT}px`,
                  left: col === 0 ? '0%' : '51%',
                  width: '49%',
                  height: `${ITEM_HEIGHT - 12}px`,
                }}
                className={`flex flex-col p-2 rounded-xl border transition-all cursor-pointer ${
                  isSelected
                    ? 'border-accent bg-accent/10 ring-2 ring-accent'
                    : isCurrent
                    ? 'border-paper-800 dark:border-paper-200 bg-paper-100 dark:bg-paper-800'
                    : 'border-paper-300 dark:border-paper-700 bg-paper-50 dark:bg-paper-900/60'
                }`}
              >
                {/* Header: Page Index & Checkbox */}
                <div className="flex items-center justify-between pb-1 text-xs font-sans font-bold">
                  <span className="text-paper-700 dark:text-paper-300">
                    p. {idx + 1}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      togglePageSelection(idx);
                    }}
                    className="p-1 text-paper-500 hover:text-accent"
                    aria-label={`Select page ${idx + 1}`}
                  >
                    {isSelected ? (
                      <CheckSquare className="w-4 h-4 text-accent" />
                    ) : (
                      <Square className="w-4 h-4" />
                    )}
                  </button>
                </div>

                {/* Page Thumbnail Preview Area */}
                <div className="flex-1 bg-white dark:bg-paper-950 border border-paper-200 dark:border-paper-800 rounded-lg overflow-hidden flex items-center justify-center relative shadow-xs">
                  <PhonePageThumbnailItem
                    page={page}
                    index={idx}
                    sourceDocBytes={sourceDocs[page.sourceDocId]}
                  />
                </div>

                {/* Card Controls: Move Up, Move Down, Rotate, Delete (Requirement M3.1) */}
                <div className="flex items-center justify-between pt-1 text-xs">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={(e) => {
                        e.stopPropagation();
                        reorderPages(idx, idx - 1);
                      }}
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded bg-paper-200 dark:bg-paper-800 disabled:opacity-30 active:scale-95 transition-all"
                      title="Move page up"
                      aria-label="Move up"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === pages.length - 1}
                      onClick={(e) => {
                        e.stopPropagation();
                        reorderPages(idx, idx + 1);
                      }}
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded bg-paper-200 dark:bg-paper-800 disabled:opacity-30 active:scale-95 transition-all"
                      title="Move page down"
                      aria-label="Move down"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        rotatePage(idx, 90);
                        toastManager.show({
                          message: `Page ${idx + 1} rotated 90°`,
                          type: 'info',
                          durationMs: 2000,
                        });
                      }}
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded bg-paper-200 dark:bg-paper-800 active:scale-95 transition-all text-paper-800 dark:text-paper-200"
                      title="Rotate page 90 degrees"
                      aria-label={`Rotate page ${idx + 1}`}
                    >
                      <RotateCw className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={pages.length <= 1}
                    onClick={(e) => {
                      e.stopPropagation();
                      deletePage(idx);
                      toastManager.show({
                        message: `Deleted page ${idx + 1}.`,
                        action: {
                          label: 'Undo',
                          onClick: () => undo(),
                          accent: true,
                        },
                      });
                    }}
                    className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded bg-red-100/60 dark:bg-red-950/40 text-red-600 dark:text-red-400 disabled:opacity-30 active:scale-95 transition-all"
                    title="Delete page"
                    aria-label={`Delete page ${idx + 1}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Floating Multi-Select Action Bar (Requirement M3.1: rotate, duplicate, delete with Undo, extract) */}
      {isMultiSelect && (
        <div className="sticky bottom-0 z-20 w-full bg-paper-100 dark:bg-paper-900 border-t border-paper-300 dark:border-paper-700 pt-2 pb-1 px-1 flex items-center justify-between gap-1 shadow-2xl animate-float-up text-xs font-sans">
          <div className="font-bold text-accent px-2">
            {selectedPageIndices.length} {selectedPageIndices.length === 1 ? 'page' : 'pages'}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => batchRotateSelected(90)}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg bg-paper-200 dark:bg-paper-800 hover:bg-paper-300 dark:hover:bg-paper-700"
              title="Rotate selected 90 degrees"
              aria-label="Rotate selected"
            >
              <RotateCw className="w-4 h-4 text-paper-800 dark:text-paper-200" />
            </button>

            <button
              type="button"
              onClick={batchDuplicateSelected}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg bg-paper-200 dark:bg-paper-800 hover:bg-paper-300 dark:hover:bg-paper-700"
              title="Duplicate selected pages"
              aria-label="Duplicate selected"
            >
              <Copy className="w-4 h-4 text-paper-800 dark:text-paper-200" />
            </button>

            {onExtractPages && (
              <button
                type="button"
                onClick={() => onExtractPages(selectedPageIndices)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg bg-paper-200 dark:bg-paper-800 hover:bg-paper-300 dark:hover:bg-paper-700"
                title="Extract selected pages"
                aria-label="Extract selected"
              >
                <ExternalLink className="w-4 h-4 text-paper-800 dark:text-paper-200" />
              </button>
            )}

            <button
              type="button"
              onClick={handleDeleteWithUndo}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg bg-accent/15 text-accent hover:bg-accent hover:text-accent-contrast transition-colors"
              title="Delete selected pages"
              aria-label="Delete selected"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Split Range Dialog */}
      {splitDialogOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Split PDF by Range"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
        >
          <div className="w-full max-w-sm bg-paper-100 dark:bg-paper-900 border border-paper-300 dark:border-paper-700 rounded-2xl p-5 shadow-2xl space-y-4 font-sans animate-float-up">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-paper-900 dark:text-paper-100">
                Split PDF by Range
              </h3>
              <button
                type="button"
                onClick={() => setSplitDialogOpen(false)}
                className="p-1 rounded-lg text-paper-500 hover:text-paper-900 dark:hover:text-paper-100"
                aria-label="Close dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSplitSubmit} className="space-y-3">
              <div>
                <label className="text-xs font-medium text-paper-700 dark:text-paper-300 block mb-1">
                  Page Ranges (e.g. 1-3, 4-8):
                </label>
                <input
                  type="text"
                  placeholder="1-2, 3-5"
                  value={splitRangeInput}
                  onChange={(e) => setSplitRangeInput(e.target.value)}
                  className="w-full px-3 py-2 text-base md:text-sm rounded-xl border border-paper-300 dark:border-paper-700 bg-white dark:bg-paper-950 font-sans"
                  autoFocus
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSplitDialogOpen(false)}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-paper-300 dark:border-paper-700 text-xs font-bold text-paper-700 dark:text-paper-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!splitRangeInput.trim()}
                  className="min-h-[44px] px-4 py-2 bg-accent text-accent-contrast rounded-xl text-xs font-bold shadow-flat-sm disabled:opacity-40"
                >
                  Split PDF
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
