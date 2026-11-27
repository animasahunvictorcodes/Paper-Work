import React, { useState, useEffect, useRef } from 'react';
import { Sheet, Dialog, Stack, Row, Banner, Chip } from '../ui';
import { comparePdfService, ComparisonResult, PageDiffSummary } from '../../services/comparePdfService';
import { generateSamplePdf } from '../../services/sampleDoc';
import { Shield, Upload, Download, ChevronRight } from 'lucide-react';

interface ComparePdfModalProps {
  isOpen: boolean;
  onClose: () => void;
  isMobile: boolean;
  activePdfBytes: Uint8Array | null;
  activeFileName?: string;
  onNotify?: (message: string, type?: 'info' | 'success' | 'warning' | 'error') => void;
}

type DiffViewMode = 'side-by-side' | 'slider' | 'text';

export const ComparePdfModal: React.FC<ComparePdfModalProps> = ({
  isOpen,
  onClose,
  isMobile,
  activePdfBytes,
  activeFileName = 'Current-Document.pdf',
  onNotify,
}) => {
  const [secondaryBytes, setSecondaryBytes] = useState<Uint8Array | null>(null);
  const [secondaryFileName, setSecondaryFileName] = useState<string>('');
  const [isComparing, setIsComparing] = useState(false);
  const [progressMsg, setProgressMsg] = useState('');
  const [result, setResult] = useState<ComparisonResult | null>(null);
  const [activePageIndex, setActivePageIndex] = useState(0);
  const [viewMode, setViewMode] = useState<DiffViewMode>('side-by-side');
  const [sliderPosition, setSliderPosition] = useState(50); // 0-100%
  const [isExporting, setIsExporting] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Reset on open/close
  useEffect(() => {
    if (!isOpen) {
      setResult(null);
      setSecondaryBytes(null);
      setSecondaryFileName('');
      setActivePageIndex(0);
    }
  }, [isOpen]);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const buffer = await file.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      setSecondaryBytes(bytes);
      setSecondaryFileName(file.name);
      runComparison(bytes, file.name);
    } catch {
      onNotify?.('Failed to read comparison PDF file', 'error');
    }
  };

  const handleLoadSample = async () => {
    try {
      const sample = await generateSamplePdf();
      setSecondaryBytes(sample.bytes);
      setSecondaryFileName(sample.fileName);
      runComparison(sample.bytes, sample.fileName);
    } catch {
      onNotify?.('Could not load sample comparison document', 'error');
    }
  };

  const runComparison = async (bytesB: Uint8Array, nameB: string) => {
    if (!activePdfBytes) {
      onNotify?.('No base document is open in the editor', 'warning');
      return;
    }

    setIsComparing(true);
    setProgressMsg('Initializing comparison engine...');

    try {
      const compResult = await comparePdfService.compareDocuments(
        activePdfBytes,
        bytesB,
        activeFileName,
        nameB,
        (_curr, _total, msg) => setProgressMsg(msg)
      );
      setResult(compResult);
      setActivePageIndex(0);
      onNotify?.(
        compResult.hasAnyChanges
          ? `Comparison complete: ${compResult.totalAdditions} additions, ${compResult.totalDeletions} deletions found.`
          : 'Documents are identical in text structure!',
        compResult.hasAnyChanges ? 'info' : 'success'
      );
    } catch (err: any) {
      onNotify?.(`Comparison failed: ${err.message || 'Unknown error'}`, 'error');
    } finally {
      setIsComparing(false);
    }
  };

  const handleExportReport = async () => {
    if (!result) return;
    setIsExporting(true);
    try {
      const reportBytes = await comparePdfService.exportComparisonReport(result);
      const blob = new Blob([new Uint8Array(reportBytes)], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Comparison-Audit-${Date.now()}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      onNotify?.('Comparison audit report exported successfully', 'success');
    } catch {
      onNotify?.('Failed to generate comparison report', 'error');
    } finally {
      setIsExporting(false);
    }
  };

  const handleNextDifference = () => {
    if (!result) return;
    const nextIdx = result.pageSummaries.findIndex(
      (p, idx) => idx > activePageIndex && p.hasChanges
    );
    if (nextIdx !== -1) {
      setActivePageIndex(nextIdx);
    } else {
      // Loop back to start
      const firstIdx = result.pageSummaries.findIndex((p) => p.hasChanges);
      if (firstIdx !== -1) setActivePageIndex(firstIdx);
    }
  };

  const currentSummary: PageDiffSummary | undefined = result?.pageSummaries[activePageIndex];

  const content = (
    <Stack gap="4" className="p-4 overflow-y-auto max-h-[80dvh] text-paper-800 dark:text-paper-100">
      {/* Privacy Guarantee Banner */}
      <Banner variant="info">
        <Row gap="2" align="center">
          <Shield className="w-4 h-4 text-emerald-600" />
          <span className="text-xs font-semibold">100% Private Offline Diff</span>
        </Row>
        <p className="text-xs text-paper-600 dark:text-paper-300 mt-0.5">
          Comparison executes entirely inside your browser. Neither document is uploaded to any server.
        </p>
      </Banner>

      {/* Target Selector if not yet compared */}
      {!result && !isComparing && (
        <Stack gap="3" className="bg-paper-50 dark:bg-paper-800/60 p-4 rounded-xl border border-paper-200 dark:border-paper-700">
          <h4 className="text-sm font-semibold">Choose Revision Document (Document B)</h4>
          <p className="text-xs text-paper-500">
            Compare <strong>{activeFileName}</strong> with a revised or earlier version.
          </p>

          <input
            type="file"
            ref={fileInputRef}
            accept=".pdf,application/pdf"
            className="hidden"
            onChange={handleFileSelect}
          />

          <Row gap="3" className="mt-2">
            <button
              type="button"
              className="flex-1 px-4 py-2.5 rounded-xl bg-paper-900 text-white dark:bg-white dark:text-paper-900 font-semibold text-xs hover:opacity-90 flex items-center justify-center gap-2 shadow-sm min-h-[44px]"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="w-4 h-4" />
              <span>Select PDF to Compare</span>
            </button>

            <button
              type="button"
              className="px-4 py-2.5 rounded-xl border border-paper-300 dark:border-paper-600 font-semibold text-xs hover:bg-paper-100 dark:hover:bg-paper-800 flex items-center justify-center min-h-[44px]"
              onClick={handleLoadSample}
            >
              <span>Try with Sample</span>
            </button>
          </Row>
        </Stack>
      )}

      {/* Loading State */}
      {isComparing && (
        <Stack gap="3" align="center" className="py-8">
          <div className="w-8 h-8 border-3 border-paper-300 border-t-red-600 rounded-full animate-spin" />
          <p className="text-sm font-medium text-paper-600 dark:text-paper-300">{progressMsg}</p>
        </Stack>
      )}

      {/* Results Workspace */}
      {result && !isComparing && (
        <Stack gap="4">
          {/* Top Scorecard Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-paper-100 dark:bg-paper-800/80 p-3 rounded-xl border border-paper-200 dark:border-paper-700 text-center">
            <div>
              <span className="text-[10px] uppercase font-bold text-paper-500">Additions</span>
              <p className="text-base font-bold text-emerald-600">+{result.totalAdditions} words</p>
            </div>
            <div>
              <span className="text-[10px] uppercase font-bold text-paper-500">Deletions</span>
              <p className="text-base font-bold text-rose-600">-{result.totalDeletions} words</p>
            </div>
            <div>
              <span className="text-[10px] uppercase font-bold text-paper-500">Changed Pages</span>
              <p className="text-base font-bold text-amber-600">
                {result.pageSummaries.filter((p) => p.hasChanges).length} / {result.maxPages}
              </p>
            </div>
            <div>
              <span className="text-[10px] uppercase font-bold text-paper-500">Doc B Pages</span>
              <p className="text-base font-bold text-paper-700 dark:text-paper-200">
                {result.docBPageCount} pgs
              </p>
            </div>
          </div>

          {/* Controls: View Mode & Page Navigator */}
          <Row justify="between" align="center" wrap className="gap-2">
            {/* View Mode Chips */}
            <Row gap="2">
              <Chip
                active={viewMode === 'side-by-side'}
                onClick={() => setViewMode('side-by-side')}
              >
                Side by Side
              </Chip>
              <Chip
                active={viewMode === 'text'}
                onClick={() => setViewMode('text')}
              >
                Text Changes
              </Chip>
              <Chip
                active={viewMode === 'slider'}
                onClick={() => setViewMode('slider')}
              >
                Overlay Slider
              </Chip>
            </Row>

            {/* Jump to Diff button */}
            <Row gap="2">
              <button
                type="button"
                className="px-3 py-1.5 rounded-lg border border-paper-300 dark:border-paper-600 text-xs font-semibold hover:bg-paper-100 dark:hover:bg-paper-800 flex items-center gap-1 disabled:opacity-40"
                onClick={handleNextDifference}
                disabled={!result.hasAnyChanges}
              >
                <span>Next Change</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </Row>
          </Row>

          {/* Page Picker Strip */}
          <div className="flex gap-1 overflow-x-auto pb-1 max-w-full">
            {result.pageSummaries.map((p, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setActivePageIndex(idx)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors flex items-center gap-1.5 ${
                  activePageIndex === idx
                    ? 'bg-paper-900 text-white dark:bg-white dark:text-paper-900 shadow-sm'
                    : 'bg-paper-100 hover:bg-paper-200 dark:bg-paper-800 dark:hover:bg-paper-700 text-paper-700 dark:text-paper-300'
                }`}
              >
                <span>P. {p.pageNumber}</span>
                {p.hasChanges ? (
                  <span className="w-2 h-2 rounded-full bg-amber-500" />
                ) : (
                  <span className="w-2 h-2 rounded-full bg-emerald-500/50" />
                )}
              </button>
            ))}
          </div>

          {/* Current Page Summary Pill */}
          {currentSummary && (
            <Row justify="between" align="center" className="text-xs px-2 py-1 bg-paper-50 dark:bg-paper-800/40 rounded border border-paper-200 dark:border-paper-700">
              <span className="text-paper-500">
                Page {currentSummary.pageNumber} of {result.maxPages}
              </span>
              <span>
                {currentSummary.hasChanges ? (
                  <strong className="text-amber-600 font-medium">
                    +{currentSummary.textAdditionsCount} added, -{currentSummary.textDeletionsCount} removed ({currentSummary.visualDeltaPercent}% change)
                  </strong>
                ) : (
                  <strong className="text-emerald-600 font-medium">Identical Page</strong>
                )}
              </span>
            </Row>
          )}

          {/* Diff View Body */}
          {currentSummary && (
            <div className="border border-paper-200 dark:border-paper-700 rounded-xl p-3 bg-white dark:bg-paper-900 min-h-[220px] max-h-[360px] overflow-y-auto">
              {viewMode === 'text' && (
                <div className="text-sm leading-relaxed font-sans space-y-2">
                  <p className="text-xs font-bold text-paper-400 uppercase tracking-wide">
                    Word-Level Inline Diff:
                  </p>
                  <div className="p-3 bg-paper-50 dark:bg-paper-950 rounded-lg font-sans text-xs leading-6 select-text whitespace-pre-wrap">
                    {currentSummary.tokens.length === 0 ? (
                      <span className="text-paper-400 italic">No extractable text on this page.</span>
                    ) : (
                      currentSummary.tokens.map((tok, i) => {
                        if (tok.type === 'added') {
                          return (
                            <span
                              key={i}
                              className="bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 px-1 py-0.5 rounded mx-0.5 font-bold"
                            >
                              +{tok.text}{' '}
                            </span>
                          );
                        }
                        if (tok.type === 'deleted') {
                          return (
                            <span
                              key={i}
                              className="bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 line-through px-1 py-0.5 rounded mx-0.5 font-bold opacity-80"
                            >
                              -{tok.text}{' '}
                            </span>
                          );
                        }
                        return <span key={i} className="text-paper-700 dark:text-paper-300">{tok.text} </span>;
                      })
                    )}
                  </div>
                </div>
              )}

              {viewMode === 'side-by-side' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="border border-paper-200 dark:border-paper-700 rounded-lg p-2.5 bg-paper-50 dark:bg-paper-950">
                    <span className="text-xs font-bold text-paper-500 uppercase block mb-1.5">
                      Doc A: {activeFileName}
                    </span>
                    <div className="text-xs font-sans text-paper-600 dark:text-paper-300 max-h-[200px] overflow-y-auto whitespace-pre-wrap">
                      {currentSummary.tokens
                        .filter((t) => t.type !== 'added')
                        .map((t, i) => (
                          <span
                            key={i}
                            className={t.type === 'deleted' ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 px-0.5' : ''}
                          >
                            {t.text}{' '}
                          </span>
                        ))}
                    </div>
                  </div>

                  <div className="border border-paper-200 dark:border-paper-700 rounded-lg p-2.5 bg-paper-50 dark:bg-paper-950">
                    <span className="text-xs font-bold text-paper-500 uppercase block mb-1.5">
                      Doc B: {result.docBName}
                    </span>
                    <div className="text-xs font-sans text-paper-600 dark:text-paper-300 max-h-[200px] overflow-y-auto whitespace-pre-wrap">
                      {currentSummary.tokens
                        .filter((t) => t.type !== 'deleted')
                        .map((t, i) => (
                          <span
                            key={i}
                            className={t.type === 'added' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 px-0.5' : ''}
                          >
                            {t.text}{' '}
                          </span>
                        ))}
                    </div>
                  </div>
                </div>
              )}

              {viewMode === 'slider' && (
                <Stack gap="3">
                  <Row justify="between" align="center" className="text-xs text-paper-500">
                    <span>Original ({sliderPosition}%)</span>
                    <span>Modified ({100 - sliderPosition}%)</span>
                  </Row>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={sliderPosition}
                    onChange={(e) => setSliderPosition(Number(e.target.value))}
                    className="w-full accent-red-600 cursor-pointer"
                  />
                  <div className="p-4 bg-paper-50 dark:bg-paper-950 rounded-lg border border-paper-200 dark:border-paper-800 text-center text-xs text-paper-600 dark:text-paper-400">
                    {sliderPosition > 50 ? (
                      <p>Displaying Page {currentSummary.pageNumber} baseline view (Original)</p>
                    ) : (
                      <p>Displaying Page {currentSummary.pageNumber} revision view (Modified)</p>
                    )}
                  </div>
                </Stack>
              )}
            </div>
          )}

          {/* Actions Footer */}
          <Row justify="between" align="center" className="pt-2 border-t border-paper-200 dark:border-paper-800">
            <button
              type="button"
              className="px-4 py-2 rounded-xl border border-paper-300 dark:border-paper-600 font-semibold text-xs hover:bg-paper-100 dark:hover:bg-paper-800 min-h-[44px]"
              onClick={() => setResult(null)}
            >
              <span>Compare Another</span>
            </button>

            <button
              type="button"
              className="px-4 py-2 rounded-xl bg-red-600 text-white font-semibold text-xs hover:bg-red-700 flex items-center gap-2 shadow-sm min-h-[44px] disabled:opacity-50"
              onClick={handleExportReport}
              disabled={isExporting}
            >
              <Download className="w-4 h-4" />
              <span>{isExporting ? 'Generating Report...' : 'Export Audit Report'}</span>
            </button>
          </Row>
        </Stack>
      )}
    </Stack>
  );

  if (isMobile) {
    return (
      <Sheet isOpen={isOpen} onClose={onClose} title="Compare PDFs">
        {content}
      </Sheet>
    );
  }

  return (
    <Dialog isOpen={isOpen} onClose={onClose} title="Compare PDFs (Visual & Text Diff)" maxWidth="max-w-3xl">
      {content}
    </Dialog>
  );
};
