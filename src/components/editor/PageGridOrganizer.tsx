import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  ArrowLeft,
  RotateCw,
  RotateCcw,
  Trash2,
  Copy,
  Scissors,
  CheckSquare,
  Square,
  Check,
  LayoutGrid,
  ZoomIn,
  ZoomOut,
  GripVertical,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  FilePlus2,
  ArrowUpDown,
} from 'lucide-react';
import { useEditorStore, PageItem } from '../../store/editorStore';
import { pdfRenderer } from '../../services/pdfRenderer';
import { Mascot } from '../brand/Mascot';
import { useMascot } from '../../context/MascotContext';
import { sounds } from '../../services/soundEffects';
import { toastManager } from '../../services/toastManager';
import * as pdfjsLib from 'pdfjs-dist';

interface PageGridOrganizerProps {
  onSplitRange?: (range: string) => void;
}

export const PageGridOrganizer: React.FC<PageGridOrganizerProps> = ({ onSplitRange }) => {
  const {
    pages,
    sourceDocs,
    currentPageIndex,
    setCurrentPageIndex,
    rotatePage,
    deletePage,
    duplicatePage,
    reorderPages,
    selectedPageIndices,
    setSelectedPageIndices,
    togglePageSelection,
    selectAllPages,
    selectOddPages,
    selectEvenPages,
    clearPageSelection,
    batchRotateSelected,
    batchDeleteSelected,
    batchDuplicateSelected,
    reversePages,
    insertBlankPage,
    undo,
    isGridOrganizerOpen,
    setIsGridOrganizerOpen,
  } = useEditorStore();

  const handleDeletePage = (index: number) => {
    deletePage(index);
    sounds.playTrashScrap();
    toastManager.show({
      message: `Page ${index + 1} deleted.`,
      type: 'info',
      action: {
        label: 'Undo',
        onClick: () => {
          undo();
          sounds.playPop();
        },
      },
    });
  };

  const handleBatchDelete = () => {
    const count = selectedPageIndices.length;
    batchDeleteSelected();
    sounds.playTrashScrap();
    toastManager.show({
      message: `${count} page${count > 1 ? 's' : ''} deleted.`,
      type: 'info',
      action: {
        label: 'Undo',
        onClick: () => {
          undo();
          sounds.playPop();
        },
      },
    });
  };

  const { emit } = useMascot();
  const [thumbnails, setThumbnails] = useState<Record<string, string>>({});
  const [cardSize, setCardSize] = useState<'sm' | 'md' | 'lg'>('md');
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [lastClickedIndex, setLastClickedIndex] = useState<number | null>(null);

  // Generate page thumbnails efficiently
  useEffect(() => {
    let isCancelled = false;

    const generateAll = async () => {
      const docProxies: Record<string, pdfjsLib.PDFDocumentProxy> = {};

      for (const p of pages) {
        if (isCancelled) break;
        const cacheKey = `${p.id}_rot${p.rotation}`;
        if (thumbnails[cacheKey]) continue;

        try {
          if (!docProxies[p.sourceDocId]) {
            const bytes = sourceDocs[p.sourceDocId];
            if (bytes) {
              docProxies[p.sourceDocId] = await pdfRenderer.loadDocument(bytes, p.sourceDocId);
            }
          }

          const proxy = docProxies[p.sourceDocId];
          if (proxy) {
            const thumbUrl = await pdfRenderer.generateThumbnail(
              proxy,
              p.sourcePageIndex + 1,
              p.rotation,
              cardSize === 'lg' ? 260 : cardSize === 'md' ? 200 : 150
            );
            if (!isCancelled) {
              setThumbnails((prev) => ({ ...prev, [cacheKey]: thumbUrl }));
            }
            await new Promise((r) => setTimeout(r, 20));
          }
        } catch (err) {
          console.warn(`Grid thumbnail failed for page ${p.sourcePageIndex}:`, err);
        }
      }
    };

    if (isGridOrganizerOpen) {
      generateAll();
    }

    return () => {
      isCancelled = true;
    };
  }, [pages, sourceDocs, isGridOrganizerOpen, cardSize]);

  // Keyboard navigation inside Grid Organizer
  useEffect(() => {
    if (!isGridOrganizerOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (['INPUT', 'TEXTAREA'].includes(tag)) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        setIsGridOrganizerOpen(false);
      } else if ((e.ctrlKey || e.metaKey) && (e.key === 'a' || e.key === 'A')) {
        e.preventDefault();
        selectAllPages();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedPageIndices.length > 0) {
          e.preventDefault();
          batchDeleteSelected();
          sounds.playTrashScrap();
        }
      } else if (e.key === 'r' || e.key === 'R') {
        if (selectedPageIndices.length > 0) {
          e.preventDefault();
          batchRotateSelected(90);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    isGridOrganizerOpen,
    selectedPageIndices,
    setIsGridOrganizerOpen,
    selectAllPages,
    batchDeleteSelected,
    batchRotateSelected,
  ]);

  if (!isGridOrganizerOpen) return null;

  const handleCardClick = (e: React.MouseEvent, index: number) => {
    if (e.shiftKey && lastClickedIndex !== null) {
      const start = Math.min(lastClickedIndex, index);
      const end = Math.max(lastClickedIndex, index);
      const range = Array.from({ length: end - start + 1 }, (_, i) => start + i);
      const newSelected = Array.from(new Set([...selectedPageIndices, ...range]));
      setSelectedPageIndices(newSelected);
    } else if (e.ctrlKey || e.metaKey) {
      togglePageSelection(index);
    } else {
      togglePageSelection(index);
    }
    setLastClickedIndex(index);
  };

  const handleOpenPage = (index: number) => {
    setCurrentPageIndex(index);
    setIsGridOrganizerOpen(false);
    sounds.playPaperRustle();
  };

  const handleDragStart = (e: React.DragEvent, index: number) => {
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(index));
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverIndex !== index) {
      setDragOverIndex(index);
    }
  };

  const handleDrop = (e: React.DragEvent, targetIndex: number) => {
    e.preventDefault();
    if (draggedIndex !== null && draggedIndex !== targetIndex) {
      reorderPages(draggedIndex, targetIndex);
      sounds.playPaperRustle();
      emit('hint', {
        expression: 'working',
        speech: `Moved page ${draggedIndex + 1} to ${targetIndex + 1}.`,
        priority: 'hint',
        duration: 2000,
      });
    }
    setDraggedIndex(null);
    setDragOverIndex(null);
  };

  const handleExtractSelected = () => {
    if (selectedPageIndices.length === 0 || !onSplitRange) return;
    const sorted = [...selectedPageIndices].sort((a, b) => a - b);
    const rangeStr = sorted.map((i) => i + 1).join(',');
    onSplitRange(rangeStr);
  };

  // Card size grid class
  const gridColsClass =
    cardSize === 'sm'
      ? 'grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8'
      : cardSize === 'lg'
      ? 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4'
      : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Page Grid Organizer"
      className="fixed inset-0 z-50 bg-paper-100 dark:bg-paper-950 flex flex-col animate-fade-in select-none"
    >
      {/* Top Header & Batch Control Bar */}
      <div className="h-14 bg-paper-50 dark:bg-paper-900 border-b border-paper-300 dark:border-paper-800 px-3 sm:px-6 flex items-center justify-between gap-2 shrink-0 z-10 shadow-xs">
        {/* Left: Back / Done Button & Title */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            onClick={() => setIsGridOrganizerOpen(false)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-paper-200 dark:bg-paper-800 hover:bg-paper-300 dark:hover:bg-paper-700 text-paper-900 dark:text-paper-100 text-xs font-sans font-bold transition-colors focus-visible:ring-2 focus-visible:ring-accent"
            title="Return to standard editor canvas (Esc)"
          >
            <ArrowLeft className="w-4 h-4 text-accent" />
            <span className="hidden sm:inline">Done Organizing</span>
            <span className="sm:hidden">Done</span>
          </button>

          <div className="flex items-center gap-2">
            <span className="font-bold text-sm text-paper-900 dark:text-paper-100 tracking-tight hidden md:inline">
              Page Organizer
            </span>
            <span className="px-2 py-0.5 rounded text-[11px] font-sans font-bold bg-accent/15 text-accent">
              {pages.length} Pages
            </span>
          </div>
        </div>

        {/* Center: Multi-selection pills */}
        <div className="flex items-center gap-1 sm:gap-1.5 text-xs font-sans">
          <button
            onClick={selectAllPages}
            className="px-2 py-1 rounded hover:bg-paper-200 dark:hover:bg-paper-800 text-paper-700 dark:text-paper-300 font-semibold transition-colors"
          >
            All
          </button>
          <button
            onClick={selectOddPages}
            className="px-2 py-1 rounded hover:bg-paper-200 dark:hover:bg-paper-800 text-paper-700 dark:text-paper-300 font-semibold transition-colors hidden xs:inline"
          >
            Odd
          </button>
          <button
            onClick={selectEvenPages}
            className="px-2 py-1 rounded hover:bg-paper-200 dark:hover:bg-paper-800 text-paper-700 dark:text-paper-300 font-semibold transition-colors hidden xs:inline"
          >
            Even
          </button>
          <button
            type="button"
            onClick={() => void insertBlankPage(currentPageIndex, 'match')}
            className="px-2 py-1 rounded border border-paper-300 dark:border-paper-700 hover:border-accent hover:text-accent text-paper-800 dark:text-paper-200 font-semibold flex items-center gap-1 transition-colors"
            title="Insert blank page after current page"
          >
            <FilePlus2 className="w-3.5 h-3.5 text-accent" />
            <span className="hidden sm:inline">Blank Page</span>
          </button>
          {pages.length > 1 && (
            <button
              type="button"
              onClick={reversePages}
              className="px-2 py-1 rounded border border-paper-300 dark:border-paper-700 hover:border-accent text-paper-800 dark:text-paper-200 font-semibold flex items-center gap-1 transition-colors"
              title="Reverse page order"
            >
              <ArrowUpDown className="w-3.5 h-3.5 text-accent" />
              <span className="hidden sm:inline">Reverse</span>
            </button>
          )}
          {selectedPageIndices.length > 0 && (
            <button
              onClick={clearPageSelection}
              className="px-2 py-1 rounded hover:bg-paper-200 dark:hover:bg-paper-800 text-accent font-semibold transition-colors"
            >
              Clear
            </button>
          )}

          {selectedPageIndices.length > 0 && (
            <span className="text-[11px] font-bold text-accent hidden sm:inline ml-1">
              ({selectedPageIndices.length} selected)
            </span>
          )}
        </div>

        {/* Right: Card Zoom & Close */}
        <div className="flex items-center gap-1.5 shrink-0">
          {/* Card size selector */}
          <div className="hidden sm:flex items-center bg-paper-200 dark:bg-paper-800 p-0.5 rounded border border-paper-300 dark:border-paper-700">
            {(['sm', 'md', 'lg'] as const).map((size) => (
              <button
                key={size}
                onClick={() => setCardSize(size)}
                className={`px-2 py-0.5 rounded text-[10px] font-heading font-bold uppercase transition-colors ${
                  cardSize === size
                    ? 'bg-paper-900 text-white dark:bg-paper-100 dark:text-paper-900 shadow-xs'
                    : 'text-paper-600 dark:text-paper-400 hover:text-paper-900'
                }`}
              >
                {size === 'sm' ? 'S' : size === 'md' ? 'M' : 'L'}
              </button>
            ))}
          </div>

          <button
            onClick={() => setIsGridOrganizerOpen(false)}
            className="p-1.5 rounded-lg text-paper-400 hover:text-paper-900 dark:hover:text-paper-100 hover:bg-paper-200 dark:hover:bg-paper-800 transition-colors"
            aria-label="Close page organizer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Floating Batch Actions Bar (when pages are selected) */}
      {selectedPageIndices.length > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-30 bg-paper-900 dark:bg-paper-100 text-white dark:text-paper-900 px-4 py-2 rounded-xl shadow-2xl border border-paper-700 dark:border-paper-300 flex items-center gap-3 animate-float-up text-xs font-sans select-none">
          <span className="font-bold">
            {selectedPageIndices.length} page{selectedPageIndices.length > 1 ? 's' : ''}
          </span>
          <div className="h-4 w-px bg-paper-700 dark:bg-paper-300" />

          {/* Rotate CCW */}
          <button
            onClick={() => batchRotateSelected(-90)}
            className="flex items-center gap-1 px-2 py-1 rounded hover:bg-paper-800 dark:hover:bg-paper-200 transition-colors"
            title="Rotate selected 90° CCW"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">-90°</span>
          </button>

          {/* Rotate CW */}
          <button
            onClick={() => batchRotateSelected(90)}
            className="flex items-center gap-1 px-2 py-1 rounded hover:bg-paper-800 dark:hover:bg-paper-200 transition-colors"
            title="Rotate selected 90° CW (R)"
          >
            <RotateCw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">+90°</span>
          </button>

          {/* Duplicate */}
          <button
            onClick={batchDuplicateSelected}
            className="flex items-center gap-1 px-2 py-1 rounded hover:bg-paper-800 dark:hover:bg-paper-200 transition-colors"
            title="Duplicate selected pages"
          >
            <Copy className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Duplicate</span>
          </button>

          {/* Extract */}
          {onSplitRange && (
            <button
              onClick={handleExtractSelected}
              className="flex items-center gap-1 px-2 py-1 rounded hover:bg-paper-800 dark:hover:bg-paper-200 transition-colors"
              title="Extract selected pages into new PDF"
            >
              <Scissors className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Extract</span>
            </button>
          )}

          {/* Delete */}
          <button
            onClick={handleBatchDelete}
            className="flex items-center gap-1 px-2 py-1 rounded bg-red-600 hover:bg-red-700 text-white font-bold transition-colors ml-1"
            title="Delete selected pages (Del)"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Delete</span>
          </button>
        </div>
      )}

      {/* Main Grid View Area */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 md:p-8">
        <div className={`grid ${gridColsClass} gap-4 sm:gap-6 max-w-7xl mx-auto`}>
          {pages.map((p, idx) => {
            const cacheKey = `${p.id}_rot${p.rotation}`;
            const thumbUrl = thumbnails[cacheKey];
            const isSelected = selectedPageIndices.includes(idx);
            const isCurrent = idx === currentPageIndex;
            const isDragOver = dragOverIndex === idx;

            return (
              <div
                key={p.id}
                draggable
                onDragStart={(e) => handleDragStart(e, idx)}
                onDragOver={(e) => handleDragOver(e, idx)}
                onDrop={(e) => handleDrop(e, idx)}
                onClick={(e) => handleCardClick(e, idx)}
                onDoubleClick={() => handleOpenPage(idx)}
                className={`group relative flex flex-col rounded-xl overflow-hidden bg-white dark:bg-paper-900 border-2 transition-all cursor-pointer ${
                  isSelected
                    ? 'border-accent shadow-lg ring-2 ring-accent/30'
                    : isCurrent
                    ? 'border-paper-900 dark:border-paper-100 shadow-md'
                    : 'border-paper-300 dark:border-paper-800 hover:border-paper-400 dark:hover:border-paper-600 shadow-xs hover:shadow-md'
                } ${isDragOver ? 'scale-105 border-accent' : ''}`}
              >
                {/* Card Header: Checkbox & Page Number */}
                <div className="flex items-center justify-between px-2.5 py-1.5 bg-paper-100 dark:bg-paper-800/80 border-b border-paper-200 dark:border-paper-700 text-xs font-sans">
                  <div
                    onClick={(e) => {
                      e.stopPropagation();
                      togglePageSelection(idx);
                    }}
                    className="p-0.5 rounded text-paper-700 dark:text-paper-300 hover:text-accent transition-colors"
                    title={isSelected ? 'Deselect page' : 'Select page'}
                  >
                    {isSelected ? (
                      <CheckSquare className="w-4 h-4 text-accent fill-accent/15" />
                    ) : (
                      <Square className="w-4 h-4" />
                    )}
                  </div>

                  <span className="font-bold text-paper-800 dark:text-paper-200">
                    Page {idx + 1}
                  </span>

                  <div
                    onClick={(e) => {
                      e.stopPropagation();
                      handleOpenPage(idx);
                    }}
                    className="opacity-0 group-hover:opacity-100 p-0.5 rounded text-paper-500 hover:text-accent transition-opacity"
                    title="Open in studio view"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </div>
                </div>

                {/* Card Body: Thumbnail Image */}
                <div className="flex-1 min-h-[160px] flex items-center justify-center p-3 bg-paper-50 dark:bg-paper-950/40 relative">
                  {thumbUrl ? (
                    <img
                      src={thumbUrl}
                      alt={`Thumbnail of page ${idx + 1}`}
                      className="max-w-full max-h-[220px] object-contain shadow-xs rounded border border-paper-200 dark:border-paper-700 pointer-events-none"
                    />
                  ) : (
                    <div className="w-full h-36 bg-paper-200 dark:bg-paper-800 animate-pulse rounded" />
                  )}

                  {/* Drag Handle Indicator */}
                  <div className="absolute bottom-2 left-2 p-1 rounded bg-paper-900/60 text-white opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                    <GripVertical className="w-3.5 h-3.5" />
                  </div>
                </div>

                {/* Card Footer: Quick Actions with Accessible Move & Instant Preview (Requirement 2.3) */}
                <div className="flex items-center justify-between px-2 py-1 bg-paper-100 dark:bg-paper-800/80 border-t border-paper-200 dark:border-paper-700 opacity-90 group-hover:opacity-100 transition-opacity">
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (idx > 0) reorderPages(idx, idx - 1);
                      }}
                      disabled={idx === 0}
                      className="p-1 rounded text-paper-600 dark:text-paper-400 hover:text-accent hover:bg-paper-200 dark:hover:bg-paper-700 disabled:opacity-20 transition-colors"
                      title="Move page earlier"
                      aria-label={`Move page ${idx + 1} left`}
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (idx < pages.length - 1) reorderPages(idx, idx + 1);
                      }}
                      disabled={idx === pages.length - 1}
                      className="p-1 rounded text-paper-600 dark:text-paper-400 hover:text-accent hover:bg-paper-200 dark:hover:bg-paper-700 disabled:opacity-20 transition-colors"
                      title="Move page later"
                      aria-label={`Move page ${idx + 1} right`}
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center gap-0.5">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        rotatePage(idx, -90);
                      }}
                      className="p-1 rounded text-paper-600 dark:text-paper-400 hover:text-accent hover:bg-paper-200 dark:hover:bg-paper-700 transition-colors"
                      title="Rotate 90° CCW"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        rotatePage(idx, 90);
                      }}
                      className="p-1 rounded text-paper-600 dark:text-paper-400 hover:text-accent hover:bg-paper-200 dark:hover:bg-paper-700 transition-colors"
                      title="Rotate 90° CW"
                    >
                      <RotateCw className="w-3.5 h-3.5" />
                    </button>

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        duplicatePage(idx);
                        sounds.playPaperRustle();
                      }}
                      className="p-1 rounded text-paper-600 dark:text-paper-400 hover:text-accent hover:bg-paper-200 dark:hover:bg-paper-700 transition-colors"
                      title="Duplicate page"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeletePage(idx);
                      }}
                      className="p-1 rounded text-paper-600 dark:text-paper-400 hover:text-red-600 hover:bg-paper-200 dark:hover:bg-paper-700 transition-colors"
                      title="Delete page"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
