import React, { useState, useRef } from 'react';
import {
  RotateCcw,
  RotateCw,
  Copy,
  Trash2,
  FileDown,
  Scissors,
  Plus,
  ArrowUpToLine,
  ArrowDownToLine,
  AlertCircle,
  FolderOpen,
  FilePlus2,
  ArrowUpDown,
  ScanSearch,
} from 'lucide-react';
import { useEditorStore } from '../../store/editorStore';
import { parsePageRange } from '../../utils/pageRange';
import { findBlankPageIndices } from '../../services/pageAnalysisService';
import { toastManager } from '../../services/toastManager';

interface OrganizePanelProps {
  onAddFiles?: (files: FileList) => void;
  onSplitRange?: (range: string) => void;
  onSplitAll?: () => void;
  onSplitEveryN?: (chunkSize: number) => void;
}

export const OrganizePanel: React.FC<OrganizePanelProps> = ({
  onAddFiles,
  onSplitRange,
  onSplitAll,
  onSplitEveryN,
}) => {
  const {
    pages,
    sourceDocs,
    currentPageIndex,
    selectedPageIndices,
    setSelectedPageIndices,
    clearPageSelection,
    batchRotateSelected,
    batchDeleteSelected,
    batchDuplicateSelected,
    reorderBatchPages,
    reorderPages,
    reversePages,
    insertBlankPage,
  } = useEditorStore();

  const [splitRange, setSplitRange] = useState('');
  const [splitEveryN, setSplitEveryN] = useState(2);
  const [blankPreset, setBlankPreset] = useState<'match' | 'a4' | 'letter'>('match');
  const [isScanningBlank, setIsScanningBlank] = useState(false);
  const [rangeError, setRangeError] = useState<string | null>(null);
  const [parsedPreviewPages, setParsedPreviewPages] = useState<number[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const hasSelection = selectedPageIndices.length > 0;

  // Validate range string (e.g. "1-3, 5")
  const validateRange = (val: string): boolean => {
    if (!val.trim()) {
      setRangeError(null);
      setParsedPreviewPages([]);
      return false;
    }
    const res = parsePageRange(val, pages.length);
    if (!res.valid) {
      setRangeError(res.error || 'Invalid page range');
      setParsedPreviewPages([]);
      return false;
    }
    setRangeError(null);
    setParsedPreviewPages(res.pages);
    return true;
  };

  const handleRangeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setSplitRange(val);
    validateRange(val);
  };

  const handleExtractRangeClick = () => {
    if (validateRange(splitRange) && onSplitRange) {
      onSplitRange(splitRange);
    }
  };

  const handleMoveToStart = () => {
    if (!hasSelection) return;
    reorderBatchPages(selectedPageIndices, 0);
  };

  const handleMoveToEnd = () => {
    if (!hasSelection) return;
    reorderBatchPages(selectedPageIndices, pages.length - 1);
  };

  const handleExtractSelectedPages = () => {
    if (!hasSelection || !onSplitRange) return;
    const sorted = [...selectedPageIndices].sort((a, b) => a - b);
    const rangeStr = sorted.map((i) => i + 1).join(',');
    onSplitRange(rangeStr);
  };

  return (
    <div className="p-4 space-y-4 text-xs font-sans select-none">
      {/* ─── CARD 1: Selected pages (Item 29) ─── */}
      <div className="p-3 bg-white dark:bg-paper-950 rounded-xl border border-paper-300 dark:border-paper-800 space-y-2.5 shadow-xs">
        <div className="flex items-center justify-between">
          <span className="font-bold text-paper-900 dark:text-paper-100 uppercase tracking-wider text-[11px]">
            Selected Pages
          </span>
          {hasSelection && (
            <button
              onClick={clearPageSelection}
              className="text-[10px] text-paper-500 hover:text-paper-900 dark:hover:text-paper-200 underline"
            >
              Clear selection
            </button>
          )}
        </div>

        {hasSelection ? (
          <div className="text-[11px] text-accent font-bold">
            {selectedPageIndices.length} page{selectedPageIndices.length > 1 ? 's' : ''} selected
          </div>
        ) : (
          <div className="text-[11px] text-paper-500 leading-relaxed">
            Select one or more pages in the left sidebar to use batch actions.
          </div>
        )}

        <div className="grid grid-cols-2 gap-1.5 pt-1">
          <button
            onClick={() => batchRotateSelected(-90)}
            disabled={!hasSelection}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-paper-100 dark:bg-paper-900 hover:bg-paper-200 dark:hover:bg-paper-800 disabled:opacity-40 disabled:text-paper-500 text-paper-800 dark:text-paper-200 font-bold transition-colors disabled:cursor-not-allowed"
            title={hasSelection ? 'Rotate selected 90° CCW' : 'Select pages first'}
          >
            <RotateCcw className="w-3.5 h-3.5 text-paper-500" />
            <span>Rotate left</span>
          </button>

          <button
            onClick={() => batchRotateSelected(90)}
            disabled={!hasSelection}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-paper-100 dark:bg-paper-900 hover:bg-paper-200 dark:hover:bg-paper-800 disabled:opacity-40 disabled:text-paper-500 text-paper-800 dark:text-paper-200 font-bold transition-colors disabled:cursor-not-allowed"
            title={hasSelection ? 'Rotate selected 90° CW' : 'Select pages first'}
          >
            <RotateCw className="w-3.5 h-3.5 text-paper-500" />
            <span>Rotate right</span>
          </button>

          <button
            onClick={batchDuplicateSelected}
            disabled={!hasSelection}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-paper-100 dark:bg-paper-900 hover:bg-paper-200 dark:hover:bg-paper-800 disabled:opacity-40 disabled:text-paper-500 text-paper-800 dark:text-paper-200 font-bold transition-colors disabled:cursor-not-allowed"
            title={hasSelection ? 'Duplicate selected pages' : 'Select pages first'}
          >
            <Copy className="w-3.5 h-3.5 text-paper-500" />
            <span>Duplicate</span>
          </button>

          <button
            onClick={handleExtractSelectedPages}
            disabled={!hasSelection}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-paper-100 dark:bg-paper-900 hover:bg-paper-200 dark:hover:bg-paper-800 disabled:opacity-40 disabled:text-paper-500 text-paper-800 dark:text-paper-200 font-bold transition-colors disabled:cursor-not-allowed"
            title={hasSelection ? 'Extract selected into new PDF' : 'Select pages first'}
          >
            <FileDown className="w-3.5 h-3.5 text-paper-500" />
            <span>Extract</span>
          </button>

          <button
            onClick={handleMoveToStart}
            disabled={!hasSelection}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-paper-100 dark:bg-paper-900 hover:bg-paper-200 dark:hover:bg-paper-800 disabled:opacity-40 disabled:text-paper-500 text-paper-800 dark:text-paper-200 font-bold transition-colors disabled:cursor-not-allowed"
            title={hasSelection ? 'Move selected pages to document start' : 'Select pages first'}
          >
            <ArrowUpToLine className="w-3.5 h-3.5 text-paper-500" />
            <span>Move to start</span>
          </button>

          <button
            onClick={handleMoveToEnd}
            disabled={!hasSelection}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-paper-100 dark:bg-paper-900 hover:bg-paper-200 dark:hover:bg-paper-800 disabled:opacity-40 disabled:text-paper-500 text-paper-800 dark:text-paper-200 font-bold transition-colors disabled:cursor-not-allowed"
            title={hasSelection ? 'Move selected pages to document end' : 'Select pages first'}
          >
            <ArrowDownToLine className="w-3.5 h-3.5 text-paper-500" />
            <span>Move to end</span>
          </button>
        </div>

        <button
          onClick={batchDeleteSelected}
          disabled={!hasSelection || pages.length <= selectedPageIndices.length}
          className="w-full flex items-center justify-center gap-1.5 py-1.5 px-3 rounded bg-red-50 dark:bg-red-950/40 hover:bg-red-100 dark:hover:bg-red-900/40 text-red-600 dark:text-red-400 font-bold border border-red-200 dark:border-red-800 disabled:opacity-30 transition-colors"
          title={
            !hasSelection
              ? 'Select pages first'
              : pages.length <= selectedPageIndices.length
              ? 'Cannot delete all pages in document'
              : 'Delete selected pages'
          }
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Delete selected</span>
        </button>
      </div>

      {/* ─── CARD 2: Split card (Item 29) ─── */}
      <div className="p-3 bg-white dark:bg-paper-950 rounded-xl border border-paper-300 dark:border-paper-800 space-y-2.5 shadow-xs">
        <span className="font-bold text-paper-900 dark:text-paper-100 uppercase tracking-wider text-[11px] block">
          Split &amp; Extract
        </span>

        <div className="space-y-1">
          <label className="text-[11px] text-paper-600 dark:text-paper-400">
            Page Range (e.g. 1-3, 5):
          </label>
          <div className="flex gap-1.5">
            <input
              type="text"
              value={splitRange}
              onChange={handleRangeChange}
              placeholder={`1-${Math.min(pages.length, 3)}`}
              className="flex-1 px-2.5 py-1.5 rounded bg-paper-50 dark:bg-paper-900 border border-paper-300 dark:border-paper-700 text-paper-900 dark:text-paper-100 outline-none focus:border-accent text-base md:text-xs"
            />
            <button
              onClick={handleExtractRangeClick}
              disabled={!splitRange.trim() || Boolean(rangeError)}
              className="px-3 py-1.5 rounded bg-accent text-white font-bold disabled:opacity-40 hover:bg-accent-hover transition-colors shrink-0"
            >
              Extract
            </button>
          </div>
          {parsedPreviewPages.length > 0 && !rangeError && (
            <div className="flex items-center gap-1 flex-wrap pt-1">
              <span className="text-[10px] text-paper-500 font-semibold">Will extract:</span>
              {parsedPreviewPages.slice(0, 7).map((pg) => (
                <span key={pg} className="px-1.5 py-0.5 rounded bg-accent/15 text-accent text-[10px] font-bold">
                  p.{pg}
                </span>
              ))}
              {parsedPreviewPages.length > 7 && (
                <span className="text-[10px] text-paper-500 font-semibold">
                  +{parsedPreviewPages.length - 7} more
                </span>
              )}
            </div>
          )}
          {rangeError && (
            <div className="flex items-center gap-1 text-[11px] text-red-500 pt-0.5">
              <AlertCircle className="w-3 h-3 shrink-0" />
              <span>{rangeError}</span>
            </div>
          )}
        </div>

        <button
          onClick={onSplitAll}
          className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded border border-paper-300 dark:border-paper-700 hover:bg-paper-100 dark:hover:bg-paper-900 text-paper-800 dark:text-paper-200 font-bold transition-colors"
        >
          <Scissors className="w-3.5 h-3.5 text-paper-500" />
          <span>Split into ZIP</span>
        </button>

        {onSplitEveryN && pages.length > 1 && (
          <div className="pt-2 border-t border-paper-200 dark:border-paper-800 flex items-center gap-1.5">
            <span className="text-[11px] text-paper-600 dark:text-paper-400 shrink-0">Every</span>
            <input
              type="number"
              min={1}
              max={Math.max(1, pages.length)}
              value={splitEveryN}
              onChange={(e) => setSplitEveryN(Math.max(1, Number(e.target.value) || 1))}
              className="px-2 py-1 rounded bg-paper-50 dark:bg-paper-900 border border-paper-300 dark:border-paper-700 text-center"
              style={{ width: '52px' }}
              aria-label="Pages per chunk"
            />
            <span className="text-[11px] text-paper-600 dark:text-paper-400 shrink-0">pages</span>
            <button
              type="button"
              onClick={() => onSplitEveryN(splitEveryN)}
              className="flex-1 py-1 px-2.5 rounded bg-paper-200 dark:bg-paper-800 hover:bg-paper-300 dark:hover:bg-paper-700 text-paper-900 dark:text-paper-100 font-bold text-[11px]"
            >
              Split ZIP
            </button>
          </div>
        )}
      </div>

      {/* ─── CARD 3: Add pages / Blank Page / Order Utilities ─── */}
      <div className="p-3 bg-white dark:bg-paper-950 rounded-xl border border-paper-300 dark:border-paper-800 space-y-2.5 shadow-xs">
        <span className="font-bold text-paper-900 dark:text-paper-100 uppercase tracking-wider text-[11px] block">
          Insert &amp; Arrange
        </span>

        <input
          ref={fileInputRef}
          type="file"
          accept="application/pdf,image/png,image/jpeg,image/webp,image/avif"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files && e.target.files.length > 0 && onAddFiles) {
              onAddFiles(e.target.files);
            }
          }}
        />

        <button
          onClick={() => fileInputRef.current?.click()}
          className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded border-2 border-dashed border-paper-300 dark:border-paper-700 hover:border-paper-900 dark:hover:border-paper-300 text-paper-800 dark:text-paper-200 font-bold transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Merge another PDF or images</span>
        </button>

        {/* Insert Blank Page */}
        <div className="flex items-center gap-1.5 pt-1">
          <select
            value={blankPreset}
            onChange={(e) => setBlankPreset(e.target.value as any)}
            aria-label="Blank page size"
            className="px-2 py-1.5 rounded border border-paper-300 dark:border-paper-700 bg-paper-50 dark:bg-paper-900 text-[11px]"
          >
            <option value="match">Match Page</option>
            <option value="a4">A4</option>
            <option value="letter">Letter</option>
          </select>
          <button
            type="button"
            onClick={async () => {
              await insertBlankPage(currentPageIndex, blankPreset);
              toastManager.show({
                message: `Inserted blank page after page ${currentPageIndex + 1}.`,
                type: 'success',
                durationMs: 2000,
              });
            }}
            className="flex-1 py-1.5 px-2.5 rounded border border-paper-300 dark:border-paper-700 hover:border-accent hover:text-accent font-bold text-[11px] flex items-center justify-center gap-1"
          >
            <FilePlus2 className="w-3.5 h-3.5 text-accent" />
            <span>Insert Blank</span>
          </button>
        </div>

        {/* Reverse & Blank Detector */}
        <div className="grid grid-cols-2 gap-1.5 pt-1">
          <button
            type="button"
            disabled={pages.length < 2}
            onClick={() => {
              reversePages();
              toastManager.show({ message: 'Reversed all pages.', type: 'info', durationMs: 1800 });
            }}
            className="py-1.5 px-2 rounded border border-paper-200 dark:border-paper-800 hover:border-paper-400 text-[11px] font-semibold flex items-center justify-center gap-1 disabled:opacity-40"
            title="Reverse current page order"
          >
            <ArrowUpDown className="w-3.5 h-3.5 text-accent" />
            <span>Reverse</span>
          </button>
          <button
            type="button"
            disabled={isScanningBlank || pages.length === 0}
            onClick={async () => {
              setIsScanningBlank(true);
              try {
                const blanks = await findBlankPageIndices(sourceDocs, pages);
                if (blanks.length === 0) {
                  toastManager.show({ message: 'No blank pages detected.', type: 'info' });
                } else {
                  setSelectedPageIndices(blanks);
                  toastManager.show({
                    message: `Selected ${blanks.length} blank page${blanks.length === 1 ? '' : 's'} — click Delete to remove.`,
                    type: 'success',
                  });
                }
              } finally {
                setIsScanningBlank(false);
              }
            }}
            className="py-1.5 px-2 rounded border border-paper-200 dark:border-paper-800 hover:border-paper-400 text-[11px] font-semibold flex items-center justify-center gap-1 disabled:opacity-40"
            title="Scan and select empty/blank pages"
          >
            <ScanSearch className="w-3.5 h-3.5 text-accent" />
            <span>{isScanningBlank ? 'Scanning...' : 'Find Blanks'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
