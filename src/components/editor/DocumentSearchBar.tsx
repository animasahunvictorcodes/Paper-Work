import React, { useEffect, useRef, useState } from 'react';
import {
  Search,
  ChevronUp,
  ChevronDown,
  X,
  Loader2,
  CaseSensitive,
  Replace,
  ReplaceAll,
  List,
  CheckSquare,
  Square,
} from 'lucide-react';
import { useEditorStore } from '../../store/editorStore';
import { documentSearch, SearchMatch } from '../../services/documentSearch';
import { useMascot } from '../../context/MascotContext';

export const DocumentSearchBar: React.FC = () => {
  const {
    pages,
    sourceDocs,
    isSearchOpen,
    setIsSearchOpen,
    searchQuery,
    setSearchQuery,
    isSearchCaseSensitive,
    setIsSearchCaseSensitive,
    searchMatches,
    setSearchMatches,
    currentSearchMatchIndex,
    setCurrentSearchMatchIndex,
    nextSearchMatch,
    prevSearchMatch,
    isLargeDocument,
    addAnnotation,
    pushHistory,
  } = useEditorStore();

  const { emit } = useMascot();
  const [isSearching, setIsSearching] = useState(false);
  const [searchProgress, setSearchProgress] = useState<{ current: number; total: number; matches: number } | null>(null);
  const [isReplaceMode, setIsReplaceMode] = useState(false);
  const [replaceQuery, setReplaceQuery] = useState('');
  const [showMatchList, setShowMatchList] = useState(false);
  const [selectedMatchIds, setSelectedMatchIds] = useState<Set<string>>(new Set());

  const inputRef = useRef<HTMLInputElement>(null);
  const replaceInputRef = useRef<HTMLInputElement>(null);
  const searchTimeoutRef = useRef<any>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  // Sync selected match IDs when matches change
  useEffect(() => {
    setSelectedMatchIds(new Set(searchMatches.slice(0, 200).map((m) => m.id)));
  }, [searchMatches]);

  // Focus input automatically on open
  useEffect(() => {
    if (isSearchOpen && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isSearchOpen]);

  // Execute search when query or case sensitivity changes
  useEffect(() => {
    if (!isSearchOpen) return;

    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }

    if (!searchQuery.trim()) {
      setSearchMatches([]);
      setIsSearching(false);
      setSearchProgress(null);
      return;
    }

    setIsSearching(true);
    setSearchProgress({ current: 0, total: pages.length, matches: 0 });

    searchTimeoutRef.current = setTimeout(async () => {
      const controller = new AbortController();
      abortControllerRef.current = controller;

      try {
        const results = await documentSearch.searchDocument({
          sourceDocs,
          pages,
          query: searchQuery,
          caseSensitive: isSearchCaseSensitive,
          signal: controller.signal,
          chunkSize: isLargeDocument ? 25 : 50,
          onProgress: (scanned, total, matches) => {
            setSearchProgress({ current: scanned, total, matches });
          },
        });

        if (!controller.signal.aborted) {
          setSearchMatches(results);
          setIsSearching(false);
          setSearchProgress(null);

          if (results.length > 0) {
            emit('hint', {
              expression: 'delighted',
              speech: `Found ${results.length} match${results.length > 1 ? 'es' : ''}.`,
              priority: 'hint',
              duration: 2500,
            });
          } else {
            emit('hint', {
              expression: 'confused',
              speech: 'No matches found.',
              priority: 'hint',
              duration: 2500,
            });
          }
        }
      } catch (err: any) {
        if (err?.name !== 'AbortError') {
          console.warn('Search failed:', err);
        }
        setIsSearching(false);
      }
    }, 250);

    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
        abortControllerRef.current = null;
      }
    };
  }, [searchQuery, isSearchCaseSensitive, isSearchOpen, pages, sourceDocs, isLargeDocument, setSearchMatches, emit]);

  if (!isSearchOpen) return null;

  const currentDisplayIndex =
    searchMatches.length > 0 && currentSearchMatchIndex >= 0
      ? currentSearchMatchIndex + 1
      : 0;

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (e.shiftKey) {
        prevSearchMatch();
      } else {
        nextSearchMatch();
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      setIsSearchOpen(false);
    }
  };

  return (
    <div
      role="search"
      aria-label="Document search"
      className="absolute top-3 right-3 sm:right-6 z-40 flex flex-col bg-paper-50 dark:bg-paper-900 border-2 border-paper-900 dark:border-paper-700 rounded-xl shadow-2xl animate-float-up text-xs font-sans select-none"
    >
      <div className="flex items-center gap-1 p-1.5">
        {/* Search Icon / Loader */}
        <div className="pl-1.5 text-paper-500 dark:text-paper-400 shrink-0">
          {isSearching ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-accent" />
          ) : (
            <Search className="w-3.5 h-3.5" />
          )}
        </div>

        {/* Query Input */}
        <input
          ref={inputRef}
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Find in document..."
          className="w-32 sm:w-48 bg-transparent text-paper-900 dark:text-paper-100 placeholder:text-paper-400 dark:placeholder:text-paper-500 outline-none text-xs px-1"
          aria-label="Find in document"
        />

        {/* Match Counter / Progress */}
        <div className="px-1.5 py-0.5 text-[11px] font-bold text-paper-600 dark:text-paper-300 whitespace-nowrap shrink-0">
          {isSearching && searchProgress ? (
            <span className="text-paper-500">
              p.{searchProgress.current}/{searchProgress.total} ({searchProgress.matches})
            </span>
          ) : searchQuery.trim() ? (
            searchMatches.length > 0 ? (
              <span>
                {currentDisplayIndex} / {searchMatches.length}
              </span>
            ) : (
              <span className="text-red-500">0 found</span>
            )
          ) : null}
        </div>

        {/* Case-Sensitive Toggle */}
        <button
          onClick={() => setIsSearchCaseSensitive(!isSearchCaseSensitive)}
          className={`p-1 rounded transition-colors focus-visible:ring-2 focus-visible:ring-accent ${
            isSearchCaseSensitive
              ? 'bg-accent/15 text-accent font-bold'
              : 'text-paper-500 hover:text-paper-800 dark:hover:text-paper-200 hover:bg-paper-200 dark:hover:bg-paper-800'
          }`}
          title={isSearchCaseSensitive ? 'Match Case (Active)' : 'Match Case'}
          aria-label="Toggle match case"
          aria-pressed={isSearchCaseSensitive}
        >
          <CaseSensitive className="w-3.5 h-3.5" />
        </button>

        {/* Prev Match Button */}
        <button
          onClick={prevSearchMatch}
          disabled={searchMatches.length === 0}
          className="p-1 rounded hover:bg-paper-200 dark:hover:bg-paper-800 text-paper-700 dark:text-paper-300 disabled:opacity-30 focus-visible:ring-2 focus-visible:ring-accent"
          title="Previous match (Shift+Enter)"
          aria-label="Previous match"
        >
          <ChevronUp className="w-3.5 h-3.5" />
        </button>

        {/* Next Match Button */}
        <button
          onClick={nextSearchMatch}
          disabled={searchMatches.length === 0}
          className="p-1 rounded hover:bg-paper-200 dark:hover:bg-paper-800 text-paper-700 dark:text-paper-300 disabled:opacity-30 focus-visible:ring-2 focus-visible:ring-accent"
          title="Next match (Enter)"
          aria-label="Next match"
        >
          <ChevronDown className="w-3.5 h-3.5" />
        </button>

        {/* Toggle Replace Mode */}
        <button
          onClick={() => setIsReplaceMode(!isReplaceMode)}
          className={`p-1 rounded transition-colors focus-visible:ring-2 focus-visible:ring-accent ${
            isReplaceMode
              ? 'bg-accent/15 text-accent font-bold'
              : 'text-paper-500 hover:text-paper-800 dark:hover:text-paper-200 hover:bg-paper-200 dark:hover:bg-paper-800'
          }`}
          title={isReplaceMode ? 'Hide Replace' : 'Show Find & Replace'}
          aria-label="Toggle Replace Mode"
        >
          <Replace className="w-3.5 h-3.5" />
        </button>

        {/* Close Button */}
        <button
          onClick={() => {
            if (abortControllerRef.current) abortControllerRef.current.abort();
            setIsSearchOpen(false);
          }}
          className="p-1 rounded hover:bg-paper-200 dark:hover:bg-paper-800 text-paper-400 hover:text-paper-900 dark:hover:text-paper-100 transition-colors focus-visible:ring-2 focus-visible:ring-accent ml-0.5"
          title="Close search (Escape)"
          aria-label="Close search"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Find and Replace Input Row (Requirement P3.4) */}
      {isReplaceMode && (
        <div className="flex items-center gap-1.5 px-2 py-1.5 border-t border-paper-200 dark:border-paper-800 bg-paper-100/50 dark:bg-paper-950/40">
          <input
            ref={replaceInputRef}
            type="text"
            value={replaceQuery}
            onChange={(e) => setReplaceQuery(e.target.value)}
            placeholder="Replace with..."
            className="w-32 sm:w-48 bg-transparent text-paper-900 dark:text-paper-100 placeholder:text-paper-400 dark:placeholder:text-paper-500 outline-none text-xs px-1 border-b border-paper-300 dark:border-paper-700 focus:border-accent"
          />

          <button
            type="button"
            onClick={() => {
              if (currentSearchMatchIndex >= 0 && searchMatches[currentSearchMatchIndex]) {
                const current = searchMatches[currentSearchMatchIndex];
                pushHistory();
                addAnnotation({
                  type: 'text-edit',
                  pageIndex: current.pageIndex,
                  x: current.box.x,
                  y: current.box.y,
                  width: Math.max(current.box.width, 0.05),
                  height: Math.max(current.box.height, 0.02),
                  color: '#000000',
                  backgroundColor: '#ffffff',
                  strokeWidth: 1,
                  fontSize: 14,
                  fontFamily: 'sans-serif',
                  fontWeight: 'normal',
                  fontStyle: 'normal',
                  text: replaceQuery,
                  originalText: current.text,
                  matchQuality: 'Good',
                  qualityReason: 'Find and replace match',
                });
                nextSearchMatch();
              }
            }}
            disabled={searchMatches.length === 0}
            className="px-2 py-1 bg-paper-200 dark:bg-paper-800 hover:bg-paper-300 dark:hover:bg-paper-700 text-paper-800 dark:text-paper-200 rounded font-bold text-[11px] disabled:opacity-30"
            title="Replace current match"
          >
            Replace
          </button>

          <button
            type="button"
            onClick={() => {
              const batchCap = 200;
              const targets = searchMatches.slice(0, batchCap);
              if (targets.length === 0) return;
              pushHistory();
              for (const m of targets) {
                addAnnotation({
                  type: 'text-edit',
                  pageIndex: m.pageIndex,
                  x: m.box.x,
                  y: m.box.y,
                  width: Math.max(m.box.width, 0.05),
                  height: Math.max(m.box.height, 0.02),
                  color: '#000000',
                  backgroundColor: '#ffffff',
                  strokeWidth: 1,
                  fontSize: 14,
                  fontFamily: 'sans-serif',
                  fontWeight: 'normal',
                  fontStyle: 'normal',
                  text: replaceQuery,
                  originalText: m.text,
                  matchQuality: 'Good',
                  qualityReason: 'Batch find and replace match',
                });
              }
              emit('hint', {
                expression: 'happy',
                speech: `Replaced ${targets.length} match${targets.length > 1 ? 'es' : ''}${searchMatches.length > batchCap ? ' (batch capped at 200)' : ''}.`,
                priority: 'hint',
                duration: 3000,
              });
              setSearchMatches(searchMatches.slice(batchCap));
            }}
            disabled={searchMatches.length === 0}
            className="px-2 py-1 bg-accent hover:bg-accent-hover text-white rounded font-bold text-[11px] disabled:opacity-30"
            title="Replace all matches (capped at 200 per batch)"
          >
            Replace All ({Math.min(searchMatches.length, 200)})
          </button>

          <button
            type="button"
            onClick={() => setShowMatchList(!showMatchList)}
            className={`p-1 rounded text-paper-600 dark:text-paper-400 hover:bg-paper-200 dark:hover:bg-paper-800 ${showMatchList ? 'bg-paper-200 dark:bg-paper-800 text-accent font-bold' : ''}`}
            title="Toggle match list preview"
          >
            <List className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Match List with Checkboxes & Before/After Preview (Requirement P3.4) */}
      {isReplaceMode && showMatchList && searchMatches.length > 0 && (
        <div className="max-h-56 overflow-y-auto border-t border-paper-200 dark:border-paper-800 p-2 space-y-1 bg-white dark:bg-paper-950 rounded-b-xl">
          <div className="flex items-center justify-between pb-1 mb-1 border-b border-paper-200 dark:border-paper-800 text-[10px] text-paper-500 font-bold">
            <span>Matches ({searchMatches.length}, cap 200/batch)</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedMatchIds(new Set(searchMatches.slice(0, 200).map((m) => m.id)))}
                className="text-accent hover:underline"
              >
                Select all
              </button>
              <button
                type="button"
                onClick={() => setSelectedMatchIds(new Set())}
                className="text-paper-500 hover:underline"
              >
                Clear
              </button>
            </div>
          </div>
          {searchMatches.slice(0, 50).map((m, idx) => {
            const isChecked = selectedMatchIds.has(m.id);
            return (
              <div
                key={m.id}
                onClick={() => {
                  useEditorStore.getState().setCurrentPageIndex(m.pageIndex);
                  setCurrentSearchMatchIndex(idx);
                }}
                className="flex items-center gap-2 p-1 rounded hover:bg-paper-100 dark:hover:bg-paper-900 cursor-pointer text-[11px]"
              >
                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={(e) => {
                    e.stopPropagation();
                    const next = new Set(selectedMatchIds);
                    if (e.target.checked) next.add(m.id);
                    else next.delete(m.id);
                    setSelectedMatchIds(next);
                  }}
                  className="w-3.5 h-3.5 accent-accent"
                />
                <span className="font-bold text-paper-600 shrink-0">p.{m.pageIndex + 1}</span>
                <span className="truncate max-w-[100px] text-paper-800 dark:text-paper-200 line-through opacity-70">
                  {m.text}
                </span>
                <span className="text-paper-400 font-sans">→</span>
                <span className="truncate max-w-[100px] text-emerald-700 dark:text-emerald-400 font-bold">
                  {replaceQuery || '(empty)'}
                </span>
              </div>
            );
          })}
          {searchMatches.length > 50 && (
            <div className="text-[10px] text-center text-paper-500 pt-1">
              + {searchMatches.length - 50} more matches...
            </div>
          )}
        </div>
      )}

      {/* Progress Bar when scanning (Item 6 & 10) */}
      {isSearching && searchProgress && searchProgress.total > 0 && (
        <div className="w-full h-1 bg-paper-200 dark:bg-paper-800 rounded-b overflow-hidden">
          <div
            className="h-full bg-accent transition-all duration-150"
            style={{ width: `${Math.round((searchProgress.current / searchProgress.total) * 100)}%` }}
          />
        </div>
      )}
    </div>
  );
};
