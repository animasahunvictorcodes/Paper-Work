import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useEditorStore } from '../../store/editorStore';
import { useActiveShell } from '../../hooks/useActiveShell';
import {
  smartRedactService,
  SmartRedactPreset,
  SmartRedactMatch,
  SMART_REDACT_MAX_MATCHES,
} from '../../services/smartRedactService';
import { Dialog } from '../ui/Dialog';
import { Sheet } from '../ui/Sheet';
import { Banner } from '../ui/Banner';
import { Chip } from '../ui/Chip';
import { toastManager } from '../../services/toastManager';
import {
  ShieldAlert,
  Search,
  CheckSquare,
  Square,
  ArrowRight,
  AlertTriangle,
  Loader2,
  FileSearch,
  Settings2,
} from 'lucide-react';

interface SmartRedactModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigateToOcr?: () => void;
}

export const SmartRedactModal: React.FC<SmartRedactModalProps> = ({
  isOpen,
  onClose,
  onNavigateToOcr,
}) => {
  const isPhone = useActiveShell() === 'phone';
  const {
    sourceDocs,
    pages,
    currentPageIndex,
    setCurrentPageIndex,
    addRedaction,
    setActiveTool,
  } = useEditorStore();

  const [preset, setPreset] = useState<SmartRedactPreset>('email');
  const [customQuery, setCustomQuery] = useState('');
  const [isCaseSensitive, setIsCaseSensitive] = useState(false);
  const [minDigits, setMinDigits] = useState(8);
  const [paddingPt, setPaddingPt] = useState<0 | 2 | 4>(2);
  const [pageScope, setPageScope] = useState<'all' | 'current'>('all');

  const [isScanning, setIsScanning] = useState(false);
  const [matches, setMatches] = useState<SmartRedactMatch[]>([]);
  const [selectedMatchIds, setSelectedMatchIds] = useState<Set<string>>(new Set());
  const [pagesWithoutText, setPagesWithoutText] = useState<number[]>([]);
  const [reachedCap, setReachedCap] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  const [hasScanned, setHasScanned] = useState(false);
  const [progress, setProgress] = useState({ scanned: 0, total: 0 });

  // Reset results when modal opens
  useEffect(() => {
    if (isOpen) {
      setMatches([]);
      setSelectedMatchIds(new Set());
      setPagesWithoutText([]);
      setReachedCap(false);
      setTimedOut(false);
      setHasScanned(false);
      setProgress({ scanned: 0, total: pages.length });
    }
  }, [isOpen, pages.length]);

  const handleScan = useCallback(async () => {
    if (preset === 'customText' && !customQuery.trim()) {
      toastManager.show('Please enter text to search for.', 'error');
      return;
    }
    if (preset === 'customRegex' && !customQuery.trim()) {
      toastManager.show('Please enter a regular expression.', 'error');
      return;
    }

    setIsScanning(true);
    setHasScanned(false);
    setReachedCap(false);
    setTimedOut(false);

    try {
      const targetPages = pageScope === 'current' ? [currentPageIndex] : undefined;

      const result = await smartRedactService.scanDocument(sourceDocs, pages, {
        preset,
        customQuery: customQuery.trim(),
        isCaseSensitive,
        minDigitsForLongNumber: minDigits,
        paddingPt,
        targetPages,
        onProgress: (scanned, total) => {
          setProgress({ scanned, total });
        },
      });

      setMatches(result.matches);
      setSelectedMatchIds(new Set(result.matches.map((m) => m.id)));
      setPagesWithoutText(result.pagesWithoutText);
      setReachedCap(result.reachedCap);
      setTimedOut(result.timedOut);
      setHasScanned(true);

      if (result.matches.length === 0) {
        toastManager.show('No matches found for this pattern.', 'info');
      } else {
        toastManager.show(
          `Found ${result.matches.length} ${
            result.matches.length === 1 ? 'match' : 'matches'
          }.`,
          'success'
        );
      }
    } catch (err: any) {
      toastManager.show(err?.message || 'Error running smart redact scan.', 'error');
    } finally {
      setIsScanning(false);
    }
  }, [
    preset,
    customQuery,
    isCaseSensitive,
    minDigits,
    paddingPt,
    pageScope,
    currentPageIndex,
    sourceDocs,
    pages,
  ]);

  const handleToggleMatch = (id: string) => {
    setSelectedMatchIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handleSelectAll = () => {
    setSelectedMatchIds(new Set(matches.map((m) => m.id)));
  };

  const handleDeselectAll = () => {
    setSelectedMatchIds(new Set());
  };

  const handleApplyRedactions = () => {
    const selectedMatches = matches.filter((m) => selectedMatchIds.has(m.id));
    if (selectedMatches.length === 0) {
      toastManager.show('No matches selected to redact.', 'info');
      return;
    }

    for (const match of selectedMatches) {
      addRedaction(match.pageIndex, match.box);
    }

    toastManager.show(
      `Marked ${selectedMatches.length} ${
        selectedMatches.length === 1 ? 'item' : 'items'
      } for redaction. Export will permanently flatten pages.`,
      'success'
    );

    setActiveTool('redact');
    onClose();
  };

  const groupedMatches = useMemo(() => {
    const map = new Map<number, SmartRedactMatch[]>();
    for (const match of matches) {
      const list = map.get(match.pageIndex) || [];
      list.push(match);
      map.set(match.pageIndex, list);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a - b);
  }, [matches]);

  const renderContent = () => (
    <div className="flex flex-col h-full space-y-4 text-paper-900 dark:text-paper-100 text-sm">
      {/* Honest Disclaimer Banner */}
      <Banner variant="warning" title="Review before redaction">
        Patterns find likely matches, not every match. Verify each selection before exporting.
      </Banner>

      {/* Preset Selector */}
      <div className="space-y-2">
        <label className="text-xs font-bold uppercase tracking-wider text-paper-600 dark:text-paper-400">
          Pattern Preset
        </label>
        <div className="flex flex-wrap gap-1.5">
          <Chip active={preset === 'email'} onClick={() => setPreset('email')}>
            Email Addresses
          </Chip>
          <Chip active={preset === 'phone'} onClick={() => setPreset('phone')}>
            Phone Numbers
          </Chip>
          <Chip active={preset === 'longNumber'} onClick={() => setPreset('longNumber')}>
            Long Numbers (Card / Tax)
          </Chip>
          <Chip active={preset === 'date'} onClick={() => setPreset('date')}>
            Dates
          </Chip>
          <Chip active={preset === 'url'} onClick={() => setPreset('url')}>
            Web Links
          </Chip>
          <Chip active={preset === 'customText'} onClick={() => setPreset('customText')}>
            Exact Text
          </Chip>
          <Chip active={preset === 'customRegex'} onClick={() => setPreset('customRegex')}>
            Custom Regex
          </Chip>
        </div>
      </div>

      {/* Custom query input if text or regex */}
      {(preset === 'customText' || preset === 'customRegex') && (
        <div className="space-y-1.5 p-3 rounded-lg bg-paper-100 dark:bg-paper-800/60 border border-paper-200 dark:border-paper-700">
          <label className="text-xs font-medium text-paper-700 dark:text-paper-300">
            {preset === 'customText' ? 'Exact text to match' : 'Regular Expression (ReDoS guarded)'}
          </label>
          <input
            type="text"
            value={customQuery}
            onChange={(e) => setCustomQuery(e.target.value)}
            placeholder={
              preset === 'customText'
                ? 'e.g. Confidential, John Doe, Internal Only'
                : 'e.g. [A-Z]{2}\\d{6}'
            }
            className="w-full px-3 py-2 text-sm rounded bg-white dark:bg-paper-900 border border-paper-300 dark:border-paper-700 focus:outline-none focus:ring-1 focus:ring-accent min-h-[44px]"
          />
          <div className="flex items-center gap-2 pt-1">
            <input
              type="checkbox"
              id="caseSensitiveToggle"
              checked={isCaseSensitive}
              onChange={(e) => setIsCaseSensitive(e.target.checked)}
              className="rounded border-paper-300 text-accent focus:ring-accent w-4 h-4"
            />
            <label
              htmlFor="caseSensitiveToggle"
              className="text-xs text-paper-600 dark:text-paper-400 cursor-pointer select-none"
            >
              Case sensitive matching
            </label>
          </div>
        </div>
      )}

      {/* Long number min-digits configuration */}
      {preset === 'longNumber' && (
        <div className="flex items-center gap-3 p-3 rounded-lg bg-paper-100 dark:bg-paper-800/60 border border-paper-200 dark:border-paper-700">
          <Settings2 className="w-4 h-4 text-paper-500 shrink-0" />
          <span className="text-xs text-paper-700 dark:text-paper-300 flex-1">
            Minimum consecutive digits:
          </span>
          <select
            value={minDigits}
            onChange={(e) => setMinDigits(Number(e.target.value))}
            className="px-2.5 py-1 text-xs rounded bg-white dark:bg-paper-900 border border-paper-300 dark:border-paper-700 min-h-[36px]"
          >
            <option value={4}>4 digits (PIN / Partial)</option>
            <option value={8}>8 digits (Default)</option>
            <option value={9}>9 digits (SSN / Tax)</option>
            <option value={12}>12 digits (IBAN / Account)</option>
            <option value={16}>16 digits (Credit Card)</option>
          </select>
        </div>
      )}

      {/* Scope and Padding Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {/* Page Scope */}
        <div className="space-y-1.5">
          <label className="text-xs font-bold uppercase tracking-wider text-paper-600 dark:text-paper-400">
            Scan Scope
          </label>
          <div className="flex gap-2">
            <button
              onClick={() => setPageScope('all')}
              className={`flex-1 py-2 px-3 text-xs rounded-lg border font-medium min-h-[44px] transition-colors ${
                pageScope === 'all'
                  ? 'border-accent bg-accent/10 text-accent font-bold'
                  : 'border-paper-300 dark:border-paper-700 bg-white dark:bg-paper-900 text-paper-700 dark:text-paper-300'
              }`}
            >
              All Pages ({pages.length})
            </button>
            <button
              onClick={() => setPageScope('current')}
              className={`flex-1 py-2 px-3 text-xs rounded-lg border font-medium min-h-[44px] transition-colors ${
                pageScope === 'current'
                  ? 'border-accent bg-accent/10 text-accent font-bold'
                  : 'border-paper-300 dark:border-paper-700 bg-white dark:bg-paper-900 text-paper-700 dark:text-paper-300'
              }`}
            >
              Page {currentPageIndex + 1} Only
            </button>
          </div>
        </div>

        {/* Box Padding */}
        <div className="space-y-1.5">
          <label className="text-xs font-bold uppercase tracking-wider text-paper-600 dark:text-paper-400">
            Redaction Box Padding
          </label>
          <div className="flex gap-1.5">
            {([0, 2, 4] as const).map((pt) => (
              <button
                key={pt}
                onClick={() => setPaddingPt(pt)}
                className={`flex-1 py-2 px-2 text-xs rounded-lg border font-medium min-h-[44px] transition-colors ${
                  paddingPt === pt
                    ? 'border-accent bg-accent/10 text-accent font-bold'
                    : 'border-paper-300 dark:border-paper-700 bg-white dark:bg-paper-900 text-paper-700 dark:text-paper-300'
                }`}
              >
                {pt === 0 ? 'Tight (0pt)' : pt === 2 ? 'Normal (2pt)' : 'Generous (4pt)'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Scan Action */}
      <button
        onClick={handleScan}
        disabled={isScanning}
        className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-paper-900 dark:bg-paper-100 text-white dark:text-paper-900 font-bold text-sm shadow-sm hover:opacity-95 disabled:opacity-50 min-h-[48px] transition-all"
      >
        {isScanning ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Scanning pages ({progress.scanned} of {progress.total})...</span>
          </>
        ) : (
          <>
            <Search className="w-4 h-4" />
            <span>Find Pattern Matches</span>
          </>
        )}
      </button>

      {/* Pages without text warning */}
      {pagesWithoutText.length > 0 && (
        <Banner variant="info" title="No text found on some pages">
          <span>
            No text found on{' '}
            {pagesWithoutText.length === 1
              ? `page ${pagesWithoutText[0] + 1}`
              : `${pagesWithoutText.length} pages`}. Run OCR first if this document is scanned.{' '}
            {onNavigateToOcr && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onNavigateToOcr();
                }}
                className="underline font-bold hover:text-accent ml-1"
              >
                Open OCR
              </button>
            )}
          </span>
        </Banner>
      )}

      {/* Results Section */}
      {hasScanned && (
        <div className="flex-1 flex flex-col min-h-0 border-t border-paper-200 dark:border-paper-800 pt-3 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-paper-900 dark:text-paper-100">
              {matches.length} {matches.length === 1 ? 'match found' : 'matches found'}
              {reachedCap && ' (Capped at 5,000)'}
              {timedOut && ' (Scan timed out after 3s)'}
            </span>

            {matches.length > 0 && (
              <div className="flex items-center gap-2">
                <button
                  onClick={handleSelectAll}
                  className="text-xs text-accent hover:underline min-h-[36px] px-2 flex items-center"
                >
                  Select all
                </button>
                <span className="text-paper-300 dark:text-paper-700">|</span>
                <button
                  onClick={handleDeselectAll}
                  className="text-xs text-paper-500 hover:text-paper-800 dark:hover:text-paper-200 min-h-[36px] px-2 flex items-center"
                >
                  Clear all
                </button>
              </div>
            )}
          </div>

          {/* Virtualized/Scrollable Matches List */}
          <div className="flex-1 overflow-y-auto max-h-[320px] rounded-lg border border-paper-200 dark:border-paper-800 divide-y divide-paper-200 dark:divide-paper-800 bg-white dark:bg-paper-950 p-1">
            {matches.length === 0 ? (
              <div className="p-8 text-center text-xs text-paper-400 font-mono">
                No matching patterns detected in the selected pages.
              </div>
            ) : (
              groupedMatches.map(([pageIdx, pageMatches]) => (
                <div key={pageIdx} className="p-2 space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-mono font-bold text-paper-600 dark:text-paper-400 bg-paper-100 dark:bg-paper-900 px-2 py-1 rounded">
                    <span>
                      Page {pageIdx + 1} ({pageMatches.length} {pageMatches.length === 1 ? 'match' : 'matches'})
                    </span>
                    <button
                      onClick={() => {
                        setCurrentPageIndex(pageIdx);
                        toastManager.show(`Viewing page ${pageIdx + 1}`, 'info');
                      }}
                      className="flex items-center gap-1 text-[11px] text-accent hover:underline min-h-[32px] px-2"
                    >
                      <span>Jump</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>

                  <div className="space-y-1 pl-2">
                    {pageMatches.map((m) => {
                      const isSelected = selectedMatchIds.has(m.id);
                      return (
                        <div
                          key={m.id}
                          onClick={() => handleToggleMatch(m.id)}
                          className={`flex items-center justify-between p-2 rounded cursor-pointer transition-colors text-xs font-mono min-h-[44px] ${
                            isSelected
                              ? 'bg-accent/10 border border-accent/40 text-paper-900 dark:text-paper-100'
                              : 'bg-paper-50 dark:bg-paper-900/50 border border-transparent text-paper-600 dark:text-paper-400 hover:bg-paper-100 dark:hover:bg-paper-800'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0 pr-2">
                            {isSelected ? (
                              <CheckSquare className="w-4 h-4 text-accent shrink-0" />
                            ) : (
                              <Square className="w-4 h-4 text-paper-400 shrink-0" />
                            )}
                            <span className="truncate font-semibold">{m.text}</span>
                          </div>
                          <span className="text-[10px] text-paper-400 shrink-0">
                            Box ~{Math.round(m.box.width * 100)}% w
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Redact Action Button */}
          {matches.length > 0 && (
            <button
              onClick={handleApplyRedactions}
              disabled={selectedMatchIds.size === 0}
              className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-accent text-white font-bold text-sm shadow-sm hover:opacity-95 disabled:opacity-40 min-h-[48px] transition-all"
            >
              <ShieldAlert className="w-4 h-4" />
              <span>Mark for Redaction ({selectedMatchIds.size} selected)</span>
            </button>
          )}
        </div>
      )}
    </div>
  );

  if (isPhone) {
    return (
      <Sheet
        isOpen={isOpen}
        onClose={onClose}
        title="Smart Redact (Patterns)"
      >
        <div className="p-4 pb-8 overflow-y-auto max-h-[80dvh]">{renderContent()}</div>
      </Sheet>
    );
  }

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title="Smart Redact (Pattern Blackout)"
      maxWidth="max-w-2xl"
    >
      <div className="p-6 overflow-y-auto max-h-[80dvh]">{renderContent()}</div>
    </Dialog>
  );
};
