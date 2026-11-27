import React, { useState, useRef, useEffect } from 'react';
import { useEditorStore } from '../../store/editorStore';
import { ChevronLeft, ChevronRight, Grid, Check, X } from 'lucide-react';
import { useModalHistory } from '../../services/modalHistory';

interface PhonePageNavigatorProps {
  className?: string;
  onOpenOrganizer?: () => void;
}

export const PhonePageNavigator: React.FC<PhonePageNavigatorProps> = ({
  className = '',
  onOpenOrganizer,
}) => {
  const { pages, currentPageIndex, setCurrentPageIndex } = useEditorStore();
  const totalPages = pages.length;

  const [jumpSheetOpen, setJumpSheetOpen] = useState(false);
  const [jumpInputVal, setJumpInputVal] = useState(String(currentPageIndex + 1));
  const inputRef = useRef<HTMLInputElement>(null);

  // Sync input value with current page index when it changes externally
  useEffect(() => {
    setJumpInputVal(String(currentPageIndex + 1));
  }, [currentPageIndex]);

  // Back gesture dismisses jump sheet
  useModalHistory(jumpSheetOpen, () => setJumpSheetOpen(false), 'pageJumpSheet');

  if (totalPages <= 1) {
    return null;
  }

  const handlePrev = () => {
    if (currentPageIndex > 0) {
      setCurrentPageIndex(currentPageIndex - 1);
    }
  };

  const handleNext = () => {
    if (currentPageIndex < totalPages - 1) {
      setCurrentPageIndex(currentPageIndex + 1);
    }
  };

  const handleCommitJump = (targetPageNum: number) => {
    const validPage = Math.max(1, Math.min(totalPages, targetPageNum));
    setCurrentPageIndex(validPage - 1);
    setJumpSheetOpen(false);
  };

  const isFirstPage = currentPageIndex <= 0;
  const isLastPage = currentPageIndex >= totalPages - 1;

  return (
    <>
      {/* Floating Glassmorphic Page Navigation Bar */}
      <nav
        aria-label="Document Page Navigation"
        className={`flex items-center gap-1 px-1.5 py-1 bg-paper-900/95 dark:bg-paper-100/95 text-white dark:text-paper-900 rounded-full shadow-2xl border border-paper-700/80 dark:border-paper-300/80 backdrop-blur-md select-none transition-all ${className}`}
      >
        {/* Previous Page Button */}
        <button
          type="button"
          onClick={handlePrev}
          disabled={isFirstPage}
          className={`min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center transition-all ${
            isFirstPage
              ? 'opacity-30 cursor-not-allowed pointer-events-none'
              : 'hover:bg-white/15 dark:hover:bg-black/15 active:scale-90 text-white dark:text-paper-900'
          }`}
          title="Previous page"
          aria-label="Previous page"
        >
          <ChevronLeft className="w-5 h-5 shrink-0" />
        </button>

        {/* Current Page Pill / Tap to Jump */}
        <button
          type="button"
          onClick={() => {
            setJumpInputVal(String(currentPageIndex + 1));
            setJumpSheetOpen(true);
          }}
          className="min-h-[40px] px-2.5 flex items-center gap-1.5 font-sans text-xs font-bold rounded-full hover:bg-white/10 dark:hover:bg-black/10 active:scale-95 transition-all text-white dark:text-paper-900"
          title={`Page ${currentPageIndex + 1} of ${totalPages}. Tap to jump.`}
          aria-label={`Current page ${currentPageIndex + 1} of ${totalPages}. Tap to jump to page`}
        >
          <span className="font-bold text-accent dark:text-accent">
            {currentPageIndex + 1}
          </span>
          <span className="opacity-60 text-[11px]">/</span>
          <span className="opacity-80">{totalPages}</span>
        </button>

        {/* Next Page Button */}
        <button
          type="button"
          onClick={handleNext}
          disabled={isLastPage}
          className={`min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center transition-all ${
            isLastPage
              ? 'opacity-30 cursor-not-allowed pointer-events-none'
              : 'hover:bg-white/15 dark:hover:bg-black/15 active:scale-90 text-white dark:text-paper-900'
          }`}
          title="Next page"
          aria-label="Next page"
        >
          <ChevronRight className="w-5 h-5 shrink-0" />
        </button>
      </nav>

      {/* Screen Reader Page Status Announcer */}
      <div role="status" aria-live="polite" className="sr-only">
        {`Viewing page ${currentPageIndex + 1} of ${totalPages}`}
      </div>

      {/* Quick Jump Bottom Sheet */}
      {jumpSheetOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Jump to page"
          className="fixed inset-0 z-50 flex flex-col justify-end select-none animate-fade-in"
        >
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={() => setJumpSheetOpen(false)}
            aria-hidden="true"
          />

          {/* Sheet Body */}
          <div className="relative z-10 w-full bg-paper-100 dark:bg-paper-900 border-t border-paper-300 dark:border-paper-700 rounded-t-2xl p-4 shadow-2xl space-y-4 pb-[calc(env(safe-area-inset-bottom,16px)+12px)] animate-float-up font-sans">
            {/* Grab handle */}
            <div className="w-full flex justify-center pb-1">
              <div className="w-10 h-1 bg-paper-400 dark:bg-paper-600 rounded-full" />
            </div>

            {/* Header */}
            <div className="flex items-center justify-between pb-2 border-b border-paper-200 dark:border-paper-800">
              <div className="font-sans font-bold text-xs uppercase tracking-wider text-paper-900 dark:text-paper-100">
                Jump to Page
              </div>
              <button
                type="button"
                onClick={() => setJumpSheetOpen(false)}
                className="p-1 rounded-lg text-paper-500 hover:text-paper-900 dark:hover:text-paper-100 min-h-[36px] min-w-[36px] flex items-center justify-center"
                aria-label="Close jump sheet"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Page Stepper & Direct Input */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleCommitJump(parseInt(jumpInputVal, 10) || 1);
              }}
              className="flex items-center justify-center gap-3 py-2"
            >
              <button
                type="button"
                onClick={() => {
                  const val = Math.max(1, (parseInt(jumpInputVal, 10) || 1) - 1);
                  setJumpInputVal(String(val));
                }}
                disabled={(parseInt(jumpInputVal, 10) || 1) <= 1}
                className="w-11 h-11 rounded-xl bg-paper-200 dark:bg-paper-800 border border-paper-300 dark:border-paper-700 flex items-center justify-center text-paper-900 dark:text-paper-100 font-bold active:scale-95 disabled:opacity-40"
                aria-label="Decrease page"
              >
                -
              </button>

              <div className="flex items-center gap-1.5 px-3 py-2 bg-paper-50 dark:bg-paper-950 border-2 border-accent rounded-xl">
                <span className="text-xs font-sans font-bold text-paper-500">Page</span>
                <input
                  ref={inputRef}
                  type="number"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  min={1}
                  max={totalPages}
                  value={jumpInputVal}
                  onChange={(e) => setJumpInputVal(e.target.value)}
                  className="w-14 text-center font-sans font-bold text-base bg-transparent text-paper-950 dark:text-paper-50 outline-none"
                  autoFocus
                />
                <span className="text-xs font-sans font-bold text-paper-400">of {totalPages}</span>
              </div>

              <button
                type="button"
                onClick={() => {
                  const val = Math.min(totalPages, (parseInt(jumpInputVal, 10) || 1) + 1);
                  setJumpInputVal(String(val));
                }}
                disabled={(parseInt(jumpInputVal, 10) || 1) >= totalPages}
                className="w-11 h-11 rounded-xl bg-paper-200 dark:bg-paper-800 border border-paper-300 dark:border-paper-700 flex items-center justify-center text-paper-900 dark:text-paper-100 font-bold active:scale-95 disabled:opacity-40"
                aria-label="Increase page"
              >
                +
              </button>
            </form>

            {/* Range Scrubber Slider */}
            <div className="space-y-1.5 px-1">
              <input
                type="range"
                min={1}
                max={totalPages}
                value={parseInt(jumpInputVal, 10) || currentPageIndex + 1}
                onChange={(e) => setJumpInputVal(e.target.value)}
                className="w-full accent-accent h-2 bg-paper-300 dark:bg-paper-700 rounded-lg cursor-pointer"
                aria-label="Page slider"
              />
              <div className="flex justify-between text-[10px] font-sans text-paper-500">
                <span>Page 1</span>
                <span>Page {totalPages}</span>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-2 pt-2 border-t border-paper-200 dark:border-paper-800">
              {onOpenOrganizer && (
                <button
                  type="button"
                  onClick={() => {
                    setJumpSheetOpen(false);
                    onOpenOrganizer();
                  }}
                  className="flex-1 min-h-[44px] flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-paper-200 dark:bg-paper-800 text-paper-800 dark:text-paper-200 font-sans text-xs font-bold active:scale-95 transition-all"
                >
                  <Grid className="w-4 h-4 text-accent" />
                  <span>All Pages</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => handleCommitJump(parseInt(jumpInputVal, 10) || 1)}
                className="flex-1 min-h-[44px] flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-accent text-accent-contrast font-sans text-xs font-bold shadow-flat-sm active:scale-95 hover:brightness-110 transition-all"
              >
                <Check className="w-4 h-4" />
                <span>Go to Page</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
