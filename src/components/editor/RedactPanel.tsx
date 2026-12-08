import React from 'react';
import { useEditorStore } from '../../store/editorStore';
import { ShieldAlert, AlertTriangle, Trash2, Undo2, ArrowRight, Move, PenTool, Sparkles } from 'lucide-react';

interface RedactPanelProps {
  isPeek?: boolean;
}

export const RedactPanel: React.FC<RedactPanelProps> = ({ isPeek = false }) => {
  const {
    currentPageIndex,
    setCurrentPageIndex,
    redactions,
    clearRedactions,
    redactTouchMode,
    setRedactTouchMode,
    redactColor,
    setRedactColor,
    undo,
    historyPast,
    pages,
  } = useEditorStore();

  const pageRedactions = redactions[currentPageIndex] || [];
  const totalRedactions = Object.values(redactions).flat().length;

  // Pages with redactions for quick jumping
  const pagesWithRedactions = Object.entries(redactions)
    .filter(([_, list]) => list && list.length > 0)
    .map(([pIdx, list]) => ({
      pageIndex: Number(pIdx),
      count: list.length,
    }))
    .sort((a, b) => a.pageIndex - b.pageIndex);

  // Peek bar layout (compact 64-88px height, two rows below 400px - Item 25)
  if (isPeek) {
    return (
      <div className="flex flex-col min-[400px]:flex-row min-[400px]:items-center justify-between gap-1.5 min-[400px]:gap-2 px-3 py-1.5 w-full select-none text-xs">
        {/* Row 1 below 400px: Title, Count, Undo, Clear Page */}
        <div className="flex items-center justify-between min-[400px]:justify-start gap-2 min-w-0">
          <div className="flex items-center gap-1.5 font-bold text-paper-900 dark:text-paper-100 shrink-0">
            <ShieldAlert className="w-4 h-4 text-accent" />
            <span>Redact</span>
          </div>
          <span className="text-[11px] font-sans text-paper-500 truncate">
            {pageRedactions.length} {pageRedactions.length === 1 ? 'box' : 'boxes'}
          </span>

          <div className="flex items-center gap-1 shrink-0 ml-auto min-[400px]:ml-0 min-[400px]:hidden">
            <button
              onClick={undo}
              disabled={historyPast.length === 0}
              className="flex items-center justify-center min-w-[36px] min-h-[36px] px-2 py-1 rounded bg-paper-200 dark:bg-paper-800 text-paper-800 dark:text-paper-200 disabled:opacity-40 font-sans text-[11px]"
              title="Undo (Ctrl+Z)"
              aria-label="Undo"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => clearRedactions(currentPageIndex)}
              disabled={pageRedactions.length === 0}
              className="flex items-center justify-center min-w-[36px] min-h-[36px] px-2 py-1 rounded border border-red-300 dark:border-red-800 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/50 disabled:opacity-40 font-sans text-[11px]"
              title="Clear all redaction boxes on this page"
              aria-label="Clear page redactions"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Row 2 below 400px / Right side above 400px */}
        <div className="flex items-center justify-between min-[400px]:justify-end gap-1.5 shrink-0">
          {/* Draw | Pan Switch with min touch target */}
          <div className="flex items-center bg-paper-200 dark:bg-paper-800 p-0.5 rounded-lg border border-paper-300 dark:border-paper-700 font-sans text-xs w-full min-[400px]:w-auto">
            <button
              onClick={() => setRedactTouchMode('draw')}
              className={`flex-1 min-[400px]:flex-initial flex items-center justify-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-md transition-colors font-bold ${
                redactTouchMode === 'draw'
                  ? 'bg-accent text-white shadow-xs'
                  : 'text-paper-700 dark:text-paper-300 hover:text-paper-900'
              }`}
              title="One finger draws a box"
              aria-label="Draw mode: one finger draws a redaction box"
            >
              <PenTool className="w-3.5 h-3.5" />
              <span>Draw</span>
            </button>
            <button
              onClick={() => setRedactTouchMode('pan')}
              className={`flex-1 min-[400px]:flex-initial flex items-center justify-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-md transition-colors font-bold ${
                redactTouchMode === 'pan'
                  ? 'bg-paper-900 text-white dark:bg-paper-100 dark:text-paper-900 shadow-xs'
                  : 'text-paper-700 dark:text-paper-300 hover:text-paper-900'
              }`}
              title="One finger scrolls canvas"
              aria-label="Pan mode: one finger scrolls canvas"
            >
              <Move className="w-3.5 h-3.5" />
              <span>Pan</span>
            </button>
          </div>

          {/* Desktop/tablet Undo & Clear buttons */}
          <div className="hidden min-[400px]:flex items-center gap-1.5">
            <button
              onClick={() => window.dispatchEvent(new CustomEvent('open-smart-redact'))}
              className="flex items-center gap-1 px-2.5 py-1.5 min-h-[36px] rounded bg-accent/10 border border-accent/30 hover:bg-accent/20 text-accent font-sans text-[11px] font-bold"
              title="Smart Redact (Detect Emails, Phones, Numbers)"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Smart</span>
            </button>

            <button
              onClick={undo}
              disabled={historyPast.length === 0}
              className="flex items-center gap-1 px-2.5 py-1.5 min-h-[36px] rounded bg-paper-200 dark:bg-paper-800 hover:bg-paper-300 text-paper-800 dark:text-paper-200 disabled:opacity-40 font-sans text-[11px]"
              title="Undo (Ctrl+Z)"
              aria-label="Undo"
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span>Undo</span>
            </button>

            <button
              onClick={() => clearRedactions(currentPageIndex)}
              disabled={pageRedactions.length === 0}
              className="flex items-center gap-1 px-2.5 py-1.5 min-h-[36px] rounded border border-red-300 dark:border-red-800 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/50 disabled:opacity-40 font-sans text-[11px]"
              title="Clear all redaction boxes on this page"
              aria-label="Clear page redactions"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Full Expanded Panel (Desktop Right Rail or Expanded Mobile Sheet)
  return (
    <div className="p-4 bg-paper-50 dark:bg-paper-900 border-l border-paper-300 dark:border-paper-800 w-full lg:w-80 flex flex-col h-full text-sm select-none space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 font-bold text-paper-900 dark:text-paper-100">
          <ShieldAlert className="w-4 h-4 text-accent" />
          <span>Redact Document</span>
        </div>

        {/* Draw | Pan Mode Switch */}
        <div className="flex items-center bg-paper-200 dark:bg-paper-800 p-0.5 rounded-md border border-paper-300 dark:border-paper-700 font-sans text-xs">
          <button
            onClick={() => setRedactTouchMode('draw')}
            className={`flex items-center gap-1 px-2.5 py-1 rounded transition-colors font-bold ${
              redactTouchMode === 'draw'
                ? 'bg-accent text-white shadow-xs'
                : 'text-paper-700 dark:text-paper-300 hover:text-paper-900'
            }`}
            title="One finger draws a box"
          >
            <PenTool className="w-3.5 h-3.5" />
            <span>Draw</span>
          </button>
          <button
            onClick={() => setRedactTouchMode('pan')}
            className={`flex items-center gap-1 px-2.5 py-1 rounded transition-colors font-bold ${
              redactTouchMode === 'pan'
                ? 'bg-paper-900 text-white dark:bg-paper-100 dark:text-paper-900 shadow-xs'
                : 'text-paper-700 dark:text-paper-300 hover:text-paper-900'
            }`}
            title="One finger scrolls canvas"
          >
            <Move className="w-3.5 h-3.5" />
            <span>Pan</span>
          </button>
        </div>
      </div>

      {/* Black Redact vs Whiteout Mode */}
      <div className="grid grid-cols-2 gap-1.5 bg-paper-200 dark:bg-paper-800 p-1 rounded-lg border border-paper-300 dark:border-paper-700 font-sans text-xs">
        <button
          type="button"
          onClick={() => setRedactColor('#000000')}
          className={`min-h-[36px] px-2.5 py-1 rounded-md font-bold flex items-center justify-center gap-1.5 transition-colors ${
            redactColor === '#000000'
              ? 'bg-paper-900 text-white shadow-xs'
              : 'text-paper-700 dark:text-paper-300'
          }`}
        >
          <span className="w-2.5 h-2.5 rounded-full bg-black border border-white/40 shrink-0" />
          <span>Blackout</span>
        </button>
        <button
          type="button"
          onClick={() => setRedactColor('#ffffff')}
          className={`min-h-[36px] px-2.5 py-1 rounded-md font-bold flex items-center justify-center gap-1.5 transition-colors ${
            redactColor === '#ffffff'
              ? 'bg-white text-paper-900 shadow-xs border border-paper-300'
              : 'text-paper-700 dark:text-paper-300'
          }`}
        >
          <span className="w-2.5 h-2.5 rounded-full bg-white border border-paper-400 shrink-0" />
          <span>Whiteout</span>
        </button>
      </div>

      {/* Smart Redact (Find & Blackout) trigger */}
      <button
        onClick={() => window.dispatchEvent(new CustomEvent('open-smart-redact'))}
        className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-accent/10 border border-accent/40 text-accent hover:bg-accent hover:text-white font-sans text-xs font-bold transition-all min-h-[40px]"
      >
        <Sparkles className="w-4 h-4" />
        <span>Smart Redact (Find &amp; Blackout)</span>
      </button>

      {/* Requirement A.2: Single short amber note shown ONCE */}
      <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2 leading-relaxed">
        <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
        <p>Pages with redactions become flat images on export. Hidden text can't be recovered.</p>
      </div>

      {/* Touch & mouse tip */}
      <div className="text-xs text-paper-600 dark:text-paper-400 font-sans leading-relaxed bg-paper-100 dark:bg-paper-800/60 p-2.5 rounded border border-paper-200 dark:border-paper-700/60">
        <div>&bull; Draw a box over text or graphics to permanently black them out.</div>
        <div>&bull; Click any box to move, resize, or delete it.</div>
        <div>&bull; Two-finger pan &amp; pinch zoom work at all times.</div>
      </div>

      {/* Redactions Status & Actions for Current Page */}
      <div className="border-t border-paper-200 dark:border-paper-800 pt-3 space-y-2">
        <div className="flex items-center justify-between text-xs font-sans">
          <span className="text-paper-700 dark:text-paper-300 font-bold">
            Page {currentPageIndex + 1} of {pages.length}
          </span>
          <span className="text-paper-500">
            {pageRedactions.length} {pageRedactions.length === 1 ? 'box' : 'boxes'}
          </span>
        </div>

        {pageRedactions.length > 0 && (
          <button
            onClick={() => clearRedactions(currentPageIndex)}
            className="w-full flex items-center justify-center gap-1.5 py-1.5 px-3 rounded text-xs text-red-600 hover:bg-red-50 dark:hover:bg-red-950/50 border border-red-300 dark:border-red-800 font-sans transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear boxes on page {currentPageIndex + 1}</span>
          </button>
        )}
      </div>

      {/* Requirement A.2: List of all redactions per page with jump-to-page */}
      <div className="border-t border-paper-200 dark:border-paper-800 pt-3 space-y-2 flex-1 overflow-y-auto">
        <div className="flex items-center justify-between text-xs font-sans">
          <span className="font-bold text-paper-800 dark:text-paper-200 uppercase tracking-wider text-[10px]">
            All Redactions in Document
          </span>
          <span className="text-paper-500 font-bold">{totalRedactions} total</span>
        </div>

        {pagesWithRedactions.length === 0 ? (
          <div className="py-4 text-center text-xs font-sans text-paper-400">
            No redaction boxes placed yet.
          </div>
        ) : (
          <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
            {pagesWithRedactions.map(({ pageIndex, count }) => {
              const isCurrent = pageIndex === currentPageIndex;
              return (
                <div
                  key={pageIndex}
                  className={`flex items-center justify-between p-2 rounded text-xs font-sans border transition-colors ${
                    isCurrent
                      ? 'bg-accent/10 border-accent text-accent font-bold'
                      : 'bg-white dark:bg-paper-950 border-paper-200 dark:border-paper-800 text-paper-800 dark:text-paper-200'
                  }`}
                >
                  <span>
                    Page {pageIndex + 1}: {count} {count === 1 ? 'box' : 'boxes'}
                  </span>
                  <button
                    onClick={() => setCurrentPageIndex(pageIndex)}
                    className="flex items-center gap-1 px-2 py-0.5 rounded bg-paper-200 dark:bg-paper-800 hover:bg-accent hover:text-white transition-colors text-[11px]"
                    title={`Jump to page ${pageIndex + 1}`}
                  >
                    <span>Jump</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {totalRedactions > 0 && (
          <button
            onClick={() => clearRedactions()}
            className="w-full flex items-center justify-center gap-1.5 py-1.5 px-3 rounded text-xs text-paper-500 hover:text-red-600 hover:bg-paper-200 dark:hover:bg-paper-800 font-sans transition-colors mt-2"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear all redactions in document</span>
          </button>
        )}
      </div>
    </div>
  );
};
