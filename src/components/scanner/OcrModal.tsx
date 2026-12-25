import React, { useState, useEffect, useRef } from 'react';
import { useEditorStore } from '../../store/editorStore';
import { useActiveShell } from '../../hooks/useActiveShell';
import {
  offlineOcrService,
  OcrPageResult,
} from '../../services/offlineOcrService';
import { searchablePdfService } from '../../services/searchablePdfService';
import { Dialog } from '../ui/Dialog';
import { Sheet } from '../ui/Sheet';
import { Banner } from '../ui/Banner';
import { toastManager } from '../../services/toastManager';
import {
  ScanText,
  Copy,
  Download,
  FileCheck,
  CheckCircle2,
  Loader2,
  Search,
  Sparkles,
} from 'lucide-react';

interface OcrModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const OcrModal: React.FC<OcrModalProps> = ({ isOpen, onClose }) => {
  const isPhone = useActiveShell() === 'phone';
  const { sourceDocs, pages, currentPageIndex, fileName, setDocument } = useEditorStore();

  const [scope, setScope] = useState<'all' | 'current'>('all');
  const [isRunning, setIsRunning] = useState(false);
  const [progressStage, setProgressStage] = useState('');
  const [progressPercent, setProgressPercent] = useState(0);
  const [ocrResults, setOcrResults] = useState<OcrPageResult[] | null>(null);
  const [selectedResultTab, setSelectedResultTab] = useState<number>(0);
  const [isGeneratingSearchable, setIsGeneratingSearchable] = useState(false);

  const abortControllerRef = useRef<AbortController | null>(null);

  // Reset state on open
  useEffect(() => {
    if (isOpen) {
      setOcrResults(null);
      setIsRunning(false);
      setProgressPercent(0);
      setProgressStage('');
      setSelectedResultTab(0);
    }
  }, [isOpen]);

  const handleRunOcr = async () => {
    setIsRunning(true);
    setProgressPercent(5);
    setProgressStage('Initializing on-device OCR engine...');
    abortControllerRef.current = new AbortController();

    try {
      const targetPages = scope === 'current' ? [currentPageIndex] : undefined;
      const results = await offlineOcrService.recognizePdfDocument(sourceDocs, pages, {
        targetPages,
        signal: abortControllerRef.current.signal,
        onProgress: (_pIdx, _total, stage, pct) => {
          setProgressStage(stage);
          setProgressPercent(pct);
        },
      });

      setOcrResults(results);
      toastManager.show(
        `OCR complete across ${results.length} ${results.length === 1 ? 'page' : 'pages'}.`,
        'success'
      );
    } catch (err: any) {
      if (err?.message !== 'OCR cancelled') {
        toastManager.show(err?.message || 'OCR extraction failed.', 'error');
      }
    } finally {
      setIsRunning(false);
      abortControllerRef.current = null;
    }
  };

  const handleCancel = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsRunning(false);
    setProgressStage('');
  };

  const fullCombinedText = ocrResults
    ? ocrResults
        .map(
          (r) =>
            `--- Page ${r.pageIndex + 1} (Confidence: ${r.confidence}%) ---\n${r.fullText}`
        )
        .join('\n\n')
    : '';

  const handleCopyText = async () => {
    if (!fullCombinedText) return;
    try {
      await navigator.clipboard.writeText(fullCombinedText);
      toastManager.show('Extracted text copied to clipboard.', 'success');
    } catch {
      toastManager.show('Could not access clipboard.', 'error');
    }
  };

  const handleDownloadTxt = () => {
    if (!fullCombinedText) return;
    const blob = new Blob([fullCombinedText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName.replace(/\.pdf$/i, '') + '-ocr.txt';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toastManager.show('Downloaded extracted text file (.txt).', 'success');
  };

  const handleMakeSearchable = async () => {
    if (!ocrResults || pages.length === 0) return;

    setIsGeneratingSearchable(true);
    try {
      const { PdfExporter } = await import('../../services/pdfExporter');
      const arrangedBytes = await PdfExporter.exportPdf({
        pages,
        sourceDocs,
        annotations: {},
        redactions: {},
      });

      const res = await searchablePdfService.makeSearchable(arrangedBytes, {
        ocrResults,
      });

      // Offer download and load to editor
      const blob = new Blob([res.searchableBytes as unknown as BlobPart], {
        type: 'application/pdf',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName.replace(/\.pdf$/i, '') + '-searchable.pdf';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      setDocument(
        fileName.replace(/\.pdf$/i, '') + '-searchable.pdf',
        res.searchableBytes,
        pages.length
      );

      toastManager.show(
        `Searchable PDF ready! Injected ${res.wordsInjected} words. You can now search with Ctrl+F.`,
        'success'
      );
      onClose();
    } catch (err: any) {
      toastManager.show(err?.message || 'Failed to generate searchable PDF.', 'error');
    } finally {
      setIsGeneratingSearchable(false);
    }
  };

  const renderContent = () => (
    <div className="flex flex-col space-y-4 text-paper-900 dark:text-paper-100 text-sm">
      {/* Privacy Notice Banner */}
      <Banner variant="info" title="100% Private On-Device OCR">
        Optical Character Recognition runs directly in your browser. Not a single pixel or
        letter ever leaves your computer or phone.
      </Banner>

      {/* Scope Selector */}
      {!ocrResults && (
        <div className="space-y-2">
          <label className="text-xs font-bold uppercase tracking-wider text-paper-600 dark:text-paper-400">
            Pages to Process
          </label>
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => setScope('all')}
              className={`py-2 px-3 text-xs rounded-lg border font-medium min-h-[44px] transition-colors ${
                scope === 'all'
                  ? 'border-accent bg-accent/10 text-accent font-bold'
                  : 'border-paper-300 dark:border-paper-700 bg-white dark:bg-paper-900 text-paper-700 dark:text-paper-300'
              }`}
            >
              All Pages ({pages.length})
            </button>
            <button
              onClick={() => setScope('current')}
              className={`py-2 px-3 text-xs rounded-lg border font-medium min-h-[44px] transition-colors ${
                scope === 'current'
                  ? 'border-accent bg-accent/10 text-accent font-bold'
                  : 'border-paper-300 dark:border-paper-700 bg-white dark:bg-paper-900 text-paper-700 dark:text-paper-300'
              }`}
            >
              Page {currentPageIndex + 1} Only
            </button>
          </div>
        </div>
      )}

      {/* Progress View */}
      {isRunning && (
        <div className="p-4 rounded-xl bg-paper-100 dark:bg-paper-800/80 border border-paper-200 dark:border-paper-700 space-y-2.5">
          <div className="flex items-center justify-between text-xs font-sans">
            <span className="flex items-center gap-1.5 font-semibold text-paper-900 dark:text-paper-100">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-accent" />
              <span>{progressStage}</span>
            </span>
            <span className="font-bold text-accent">{progressPercent}%</span>
          </div>
          <div className="w-full h-2 rounded-full bg-paper-200 dark:bg-paper-700 overflow-hidden">
            <div
              style={{ width: `${progressPercent}%` }}
              className="h-full bg-accent transition-all duration-300"
            />
          </div>
          <button
            onClick={handleCancel}
            className="w-full py-1 text-xs font-sans text-red-600 hover:underline min-h-[36px]"
          >
            Cancel OCR
          </button>
        </div>
      )}

      {/* Run Action Button */}
      {!ocrResults && !isRunning && (
        <button
          onClick={handleRunOcr}
          className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-accent text-white font-bold text-sm shadow-sm hover:opacity-95 min-h-[48px] transition-all"
        >
          <ScanText className="w-4 h-4" />
          <span>Recognize Text (Run OCR)</span>
        </button>
      )}

      {/* Results View */}
      {ocrResults && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-paper-900 dark:text-paper-100">
              Extracted Text ({ocrResults.length} {ocrResults.length === 1 ? 'page' : 'pages'})
            </span>

            {/* Page Tab Selector if multi-page */}
            {ocrResults.length > 1 && (
              <div className="flex items-center gap-1 overflow-x-auto max-w-[200px]">
                {ocrResults.map((res, idx) => (
                  <button
                    key={res.pageIndex}
                    onClick={() => setSelectedResultTab(idx)}
                    className={`px-2 py-1 text-[11px] font-sans rounded min-h-[32px] ${
                      selectedResultTab === idx
                        ? 'bg-accent text-white font-bold'
                        : 'bg-paper-200 dark:bg-paper-800 text-paper-700 dark:text-paper-300'
                    }`}
                  >
                    p.{res.pageIndex + 1}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Text Display Viewport */}
          <div className="relative">
            <textarea
              readOnly
              value={
                ocrResults[selectedResultTab]?.fullText ||
                'No text detected on this page.'
              }
              rows={8}
              className="w-full p-3 font-sans text-xs rounded-xl border border-paper-300 dark:border-paper-700 bg-white dark:bg-paper-950 text-paper-900 dark:text-paper-100 focus:outline-none resize-none"
            />
            <div className="absolute bottom-2 right-2 flex items-center gap-1.5 text-[10px] font-sans font-bold bg-paper-100 dark:bg-paper-800 text-paper-600 dark:text-paper-400 px-2 py-0.5 rounded">
              <span>Confidence: {ocrResults[selectedResultTab]?.confidence || 0}%</span>
            </div>
          </div>

          {/* Primary Action: Make Searchable PDF */}
          <button
            onClick={handleMakeSearchable}
            disabled={isGeneratingSearchable}
            className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-accent text-white font-bold text-sm shadow-sm hover:opacity-95 disabled:opacity-50 min-h-[48px] transition-all"
          >
            {isGeneratingSearchable ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Injecting text layer...</span>
              </>
            ) : (
              <>
                <Search className="w-4 h-4" />
                <span>Make PDF Searchable (Inject Selectable Text)</span>
              </>
            )}
          </button>

          {/* Secondary Actions Row */}
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={handleCopyText}
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg border border-paper-300 dark:border-paper-700 bg-white dark:bg-paper-900 text-paper-800 dark:text-paper-200 text-xs font-bold min-h-[44px] hover:bg-paper-100 dark:hover:bg-paper-800 transition-colors"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Copy Text</span>
            </button>

            <button
              onClick={handleDownloadTxt}
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg border border-paper-300 dark:border-paper-700 bg-white dark:bg-paper-900 text-paper-800 dark:text-paper-200 text-xs font-bold min-h-[44px] hover:bg-paper-100 dark:hover:bg-paper-800 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download .txt</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );

  if (isPhone) {
    return (
      <Sheet isOpen={isOpen} onClose={onClose} title="OCR & Searchable PDF">
        <div className="p-4 pb-8 overflow-y-auto max-h-[85dvh]">{renderContent()}</div>
      </Sheet>
    );
  }

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title="OCR & Searchable PDF (100% Offline)"
      maxWidth="max-w-xl"
    >
      <div className="p-6 overflow-y-auto max-h-[85dvh]">{renderContent()}</div>
    </Dialog>
  );
};
