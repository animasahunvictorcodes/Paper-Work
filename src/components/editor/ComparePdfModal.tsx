import React, { useState, useEffect, useRef } from 'react';
import { Sheet, Dialog, Stack, Row, Banner, Chip } from '../ui';
import { comparePdfService, ComparisonResult, PageDiffSummary } from '../../services/comparePdfService';
import { pdfRenderer } from '../../services/pdfRenderer';
import { generateSamplePdf } from '../../services/sampleDoc';
import { Shield, Upload, Download, ChevronRight, Eye } from 'lucide-react';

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
  const [showVisualDiffOverlay, setShowVisualDiffOverlay] = useState(true);
  const [isRenderingPreviews, setIsRenderingPreviews] = useState(false);
  const [pagePreviews, setPagePreviews] = useState<{
    aUrl: string | null;
    bUrl: string | null;
    diffUrl: string | null;
  }>({ aUrl: null, bUrl: null, diffUrl: null });

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Reset on open/close
  useEffect(() => {
    if (!isOpen) {
      setResult(null);
      setSecondaryBytes(null);
      setSecondaryFileName('');
      setActivePageIndex(0);
      setPagePreviews({ aUrl: null, bUrl: null, diffUrl: null });
    }
  }, [isOpen]);

  // Render real visual canvases + pixel diff heatmap whenever page changes in visual modes
  useEffect(() => {
    if (!isOpen || !result || !activePdfBytes || !secondaryBytes) return;
    let cancelled = false;

    const renderComparisonVisuals = async () => {
      setIsRenderingPreviews(true);
      try {
        const pageNum = activePageIndex + 1;
        const docA = await pdfRenderer.loadDocument(
          activePdfBytes,
          `compare_a_${activeFileName}_${activePdfBytes.byteLength}`
        );
        const docB = await pdfRenderer.loadDocument(
          secondaryBytes,
          `compare_b_${secondaryFileName}_${secondaryBytes.byteLength}`
        );

        let aUrl: string | null = null;
        let bUrl: string | null = null;
        let diffUrl: string | null = null;

        let canvasA: HTMLCanvasElement | null = null;
        let canvasB: HTMLCanvasElement | null = null;

        if (pageNum <= docA.numPages) {
          canvasA = document.createElement('canvas');
          await pdfRenderer.renderPageToCanvas(docA, pageNum, canvasA, 1.1, 0);
          aUrl = canvasA.toDataURL('image/png');
        }
        if (pageNum <= docB.numPages) {
          canvasB = document.createElement('canvas');
          await pdfRenderer.renderPageToCanvas(docB, pageNum, canvasB, 1.1, 0);
          bUrl = canvasB.toDataURL('image/png');
        }

        if (canvasA && canvasB) {
          const w = Math.max(canvasA.width, canvasB.width);
          const h = Math.max(canvasA.height, canvasB.height);
          const normA = document.createElement('canvas');
          normA.width = w;
          normA.height = h;
          const ctxA = normA.getContext('2d');

          const normB = document.createElement('canvas');
          normB.width = w;
          normB.height = h;
          const ctxB = normB.getContext('2d');

          const diffCanvas = document.createElement('canvas');
          diffCanvas.width = w;
          diffCanvas.height = h;
          const ctxD = diffCanvas.getContext('2d');

          if (ctxA && ctxB && ctxD) {
            ctxA.fillStyle = '#ffffff';
            ctxA.fillRect(0, 0, w, h);
            ctxA.drawImage(canvasA, 0, 0);
            ctxB.fillStyle = '#ffffff';
            ctxB.fillRect(0, 0, w, h);
            ctxB.drawImage(canvasB, 0, 0);

            const dataA = ctxA.getImageData(0, 0, w, h).data;
            const dataB = ctxB.getImageData(0, 0, w, h).data;
            const diffImg = ctxD.createImageData(w, h);
            const out = diffImg.data;

            for (let i = 0; i < dataA.length; i += 4) {
              const delta =
                Math.abs(dataA[i] - dataB[i]) +
                Math.abs(dataA[i + 1] - dataB[i + 1]) +
                Math.abs(dataA[i + 2] - dataB[i + 2]);
              if (delta > 36) {
                out[i] = 220;
                out[i + 1] = 38;
                out[i + 2] = 38;
                out[i + 3] = 155;
              }
            }
            ctxD.putImageData(diffImg, 0, 0);
            diffUrl = diffCanvas.toDataURL('image/png');
          }
          normA.width = normB.width = diffCanvas.width = 0;
        }

        if (canvasA) canvasA.width = 0;
        if (canvasB) canvasB.width = 0;

        if (!cancelled) {
          setPagePreviews({ aUrl, bUrl, diffUrl });
        }
      } catch {
        if (!cancelled) {
          setPagePreviews({ aUrl: null, bUrl: null, diffUrl: null });
        }
      } finally {
        if (!cancelled) {
          setIsRenderingPreviews(false);
        }
      }
    };

    void renderComparisonVisuals();
    return () => {
      cancelled = true;
    };
  }, [isOpen, result, activePdfBytes, secondaryBytes, activePageIndex, activeFileName, secondaryFileName]);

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
      const { PDFDocument, rgb, StandardFonts } = await import('pdf-lib');
      const doc = await PDFDocument.load(sample.bytes.slice());
      const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
      const p0 = doc.getPage(0);
      if (p0) {
        const { width, height } = p0.getSize();
        p0.drawRectangle({
          x: 40,
          y: height - 92,
          width: width - 80,
          height: 28,
          color: rgb(0.99, 0.94, 0.85),
          borderColor: rgb(0.77, 0.23, 0.15),
          borderWidth: 1.5,
        });
        p0.drawText('REVISED v2: Extended warranty clause + 14-day SLA update', {
          x: 50,
          y: height - 82,
          size: 11,
          font: fontBold,
          color: rgb(0.77, 0.23, 0.15),
        });
      }
      if (doc.getPageCount() > 1) {
        const p1 = doc.getPage(1);
        p1.drawText('Addendum Section 4.2: Client data remains 100% local.', {
          x: 50,
          y: 120,
          size: 11,
          font: fontBold,
          color: rgb(0.08, 0.5, 0.24),
        });
      }
      const revisedBytes = await doc.save();
      const revisedName = 'revised-sample-contract.pdf';
      setSecondaryBytes(revisedBytes);
      setSecondaryFileName(revisedName);
      runComparison(revisedBytes, revisedName);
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
                <Stack gap="3">
                  <Row justify="between" align="center" className="text-xs">
                    <span className="text-paper-500">
                      Side-by-side visual page renders ({Math.round(currentSummary.visualDeltaPercent * 10) / 10}% pixel change detected)
                    </span>
                    {pagePreviews.diffUrl && (
                      <button
                        type="button"
                        onClick={() => setShowVisualDiffOverlay((v) => !v)}
                        className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold flex items-center gap-1 ${
                          showVisualDiffOverlay
                            ? 'border-red-500 bg-red-50 dark:bg-red-950 text-red-700 dark:text-red-300'
                            : 'border-paper-300 dark:border-paper-700 text-paper-600 dark:text-paper-400'
                        }`}
                      >
                        <Eye className="w-3 h-3" />
                        <span>{showVisualDiffOverlay ? 'Diff Heatmap On' : 'Diff Heatmap Off'}</span>
                      </button>
                    )}
                  </Row>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="border border-paper-200 dark:border-paper-700 rounded-lg p-2.5 bg-paper-50 dark:bg-paper-950 space-y-2">
                      <span className="text-xs font-bold text-paper-500 uppercase block truncate">
                        Doc A: {activeFileName}
                      </span>
                      {pagePreviews.aUrl ? (
                        <div className="relative w-full rounded border border-paper-200 dark:border-paper-800 bg-white overflow-hidden">
                          <img src={pagePreviews.aUrl} alt={`Original page ${currentSummary.pageNumber}`} className="w-full h-auto block" style={{ maxHeight: '300px', objectFit: 'contain' }} />
                          {showVisualDiffOverlay && pagePreviews.diffUrl && (
                            <img src={pagePreviews.diffUrl} alt="Visual change heatmap" className="absolute inset-0 w-full h-full object-contain pointer-events-none" />
                          )}
                        </div>
                      ) : (
                        <div className="py-10 text-center text-xs text-paper-400">
                          {isRenderingPreviews ? 'Rendering page preview...' : 'Page not present in Doc A'}
                        </div>
                      )}
                      <div className="text-[11px] font-sans text-paper-600 dark:text-paper-300 max-h-36 overflow-y-auto whitespace-pre-wrap pt-1 border-t border-paper-200 dark:border-paper-800">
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

                    <div className="border border-paper-200 dark:border-paper-700 rounded-lg p-2.5 bg-paper-50 dark:bg-paper-950 space-y-2">
                      <span className="text-xs font-bold text-paper-500 uppercase block truncate">
                        Doc B: {result.docBName}
                      </span>
                      {pagePreviews.bUrl ? (
                        <div className="relative w-full rounded border border-paper-200 dark:border-paper-800 bg-white overflow-hidden">
                          <img src={pagePreviews.bUrl} alt={`Modified page ${currentSummary.pageNumber}`} className="w-full h-auto block" style={{ maxHeight: '300px', objectFit: 'contain' }} />
                          {showVisualDiffOverlay && pagePreviews.diffUrl && (
                            <img src={pagePreviews.diffUrl} alt="Visual change heatmap" className="absolute inset-0 w-full h-full object-contain pointer-events-none" />
                          )}
                        </div>
                      ) : (
                        <div className="py-10 text-center text-xs text-paper-400">
                          {isRenderingPreviews ? 'Rendering page preview...' : 'Page not present in Doc B'}
                        </div>
                      )}
                      <div className="text-[11px] font-sans text-paper-600 dark:text-paper-300 max-h-36 overflow-y-auto whitespace-pre-wrap pt-1 border-t border-paper-200 dark:border-paper-800">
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
                </Stack>
              )}

              {viewMode === 'slider' && (
                <Stack gap="3">
                  <Row justify="between" align="center" className="text-xs text-paper-500">
                    <span>Original Left ({sliderPosition}%)</span>
                    {pagePreviews.diffUrl && (
                      <button
                        type="button"
                        onClick={() => setShowVisualDiffOverlay((v) => !v)}
                        className="px-2 py-0.5 rounded border border-paper-300 dark:border-paper-700 text-[11px] font-semibold"
                      >
                        {showVisualDiffOverlay ? 'Hide Red Diff' : 'Show Red Diff'}
                      </button>
                    )}
                    <span>Modified Right ({100 - sliderPosition}%)</span>
                  </Row>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={sliderPosition}
                    onChange={(e) => setSliderPosition(Number(e.target.value))}
                    className="w-full accent-red-600 cursor-pointer"
                    aria-label="Compare overlay split slider"
                  />
                  {pagePreviews.aUrl || pagePreviews.bUrl ? (
                    <div
                      className="relative w-full max-w-lg mx-auto rounded-lg border border-paper-300 dark:border-paper-700 bg-white overflow-hidden select-none shadow-sm"
                      data-testid="compare-slider-stage"
                    >
                      {pagePreviews.aUrl && (
                        <img
                          src={pagePreviews.aUrl}
                          alt={`Original page ${currentSummary.pageNumber}`}
                          className="w-full h-auto block"
                        />
                      )}
                      {pagePreviews.bUrl && (
                        <img
                          src={pagePreviews.bUrl}
                          alt={`Modified page ${currentSummary.pageNumber}`}
                          className="absolute inset-0 w-full h-full object-contain bg-white"
                          style={{ clipPath: `inset(0 0 0 ${sliderPosition}%)` }}
                        />
                      )}
                      {showVisualDiffOverlay && pagePreviews.diffUrl && (
                        <img
                          src={pagePreviews.diffUrl}
                          alt="Visual diff highlight"
                          className="absolute inset-0 w-full h-full object-contain pointer-events-none"
                        />
                      )}
                      <div
                        className="absolute top-0 bottom-0 w-0.5 bg-red-600 pointer-events-none"
                        style={{
                          left: `${sliderPosition}%`,
                          boxShadow: '0 0 8px rgba(220,38,38,0.8)',
                        }}
                      />
                    </div>
                  ) : (
                    <div className="p-6 text-center text-xs text-paper-500">
                      Rendering comparison preview for page {currentSummary.pageNumber}...
                    </div>
                  )}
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
