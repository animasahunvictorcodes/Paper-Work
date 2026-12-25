import React, { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Upload,
  ArrowRight,
  Download,
  Share2,
  RotateCcw,
  X,
  AlertCircle,
  ShieldCheck,
  CheckCircle2,
  ExternalLink,
} from 'lucide-react';
import type { PdfOperationError } from '../../services/engine/errorTaxonomy';
import type { MemoryBudgetEstimate } from '../../services/engine/memoryBudgeter';
import { networkMonitor } from '../../services/networkMonitor';

export interface QuickFlowResult {
  bytes: Uint8Array;
  fileName: string;
  mimeType?: string;
  pageCount?: number;
  summaryText?: string;
}

export interface ToolQuickFlowProps {
  accept: string;
  multiple?: boolean;
  dropLabel: string;
  dropSublabel: string;
  selectButtonLabel: string;
  processButtonLabel: string;
  canProcess: boolean;
  isProcessing: boolean;
  progressPercent: number;
  progressStage: string;
  error: PdfOperationError | null;
  budget?: MemoryBudgetEstimate | null;
  result: QuickFlowResult | null;
  bytesSent?: number;
  nextSteps?: { slug: string; label: string }[];
  onFilesSelected: (files: FileList) => void;
  onPrefetch?: () => void;
  onProcess: () => void;
  onCancel: () => void;
  onReset: () => void;
  onOpenInEditor: (result: QuickFlowResult) => void;
  onResultFileNameChange?: (name: string) => void;
  fileListSlot?: React.ReactNode;
  optionsSlot?: React.ReactNode;
}

export const ToolQuickFlow: React.FC<ToolQuickFlowProps> = ({
  accept,
  multiple = false,
  dropLabel,
  dropSublabel,
  selectButtonLabel,
  processButtonLabel,
  canProcess,
  isProcessing,
  progressPercent,
  progressStage,
  error,
  budget,
  result,
  bytesSent,
  nextSteps = [],
  onFilesSelected,
  onPrefetch,
  onProcess,
  onCancel,
  onReset,
  onOpenInEditor,
  onResultFileNameChange,
  fileListSlot,
  optionsSlot,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [liveBytesSent, setLiveBytesSent] = useState<number>(() =>
    networkMonitor.getBytesSent()
  );
  const dropDescId = useId();
  const budgetWarningId = useId();

  useEffect(() => {
    if (bytesSent !== undefined) return;
    return networkMonitor.subscribe((bytes) => {
      setLiveBytesSent(bytes);
    });
  }, [bytesSent]);

  const effectiveBytesSent = bytesSent !== undefined ? bytesSent : liveBytesSent;

  const handleDownload = () => {
    if (!result) return;
    const copy = new Uint8Array(new ArrayBuffer(result.bytes.byteLength));
    copy.set(result.bytes);
    const blob = new Blob([copy], { type: result.mimeType || 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = result.fileName;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  };

  const canShare =
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof File !== 'undefined';

  const handleShare = async () => {
    if (!result || !canShare) return;
    try {
      const copy = new Uint8Array(new ArrayBuffer(result.bytes.byteLength));
      copy.set(result.bytes);
      const file = new File([copy], result.fileName, {
        type: result.mimeType || 'application/pdf',
      });
      await navigator.share({ files: [file], title: result.fileName });
    } catch {
      // User dismissed share sheet
    }
  };

  if (result) {
    const sizeKb = (result.bytes.byteLength / 1024).toFixed(1);
    return (
      <div
        data-testid="quickflow-result"
        className="p-6 rounded-xl bg-white dark:bg-paper-900 border border-paper-300 dark:border-paper-700 shadow-flat-sm space-y-4 font-sans"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-accent shrink-0" />
            <div>
              <h3 className="text-base font-bold text-paper-900 dark:text-paper-100">
                Ready to download
              </h3>
              <p className="text-xs text-paper-600 dark:text-paper-400">
                {result.summaryText ||
                  `${result.pageCount ? `${result.pageCount} pages · ` : ''}${sizeKb} KB`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onReset}
            className="min-h-[44px] px-3 py-1.5 rounded border border-paper-300 dark:border-paper-700 text-xs font-semibold text-paper-700 dark:text-paper-300 hover:bg-paper-100 dark:hover:bg-paper-800 flex items-center gap-1"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Process another</span>
          </button>
        </div>

        <label className="block space-y-1">
          <span className="text-xs font-semibold text-paper-600 dark:text-paper-400">
            Output file name
          </span>
          <input
            type="text"
            value={result.fileName}
            onChange={(e) => onResultFileNameChange?.(e.target.value)}
            className="w-full px-3 py-2 rounded border border-paper-300 dark:border-paper-700 bg-paper-50 dark:bg-paper-950 text-sm text-paper-900 dark:text-paper-100"
          />
        </label>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownload}
            className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 text-sm font-bold text-white bg-accent hover:bg-accent-hover rounded shadow-flat-sm"
          >
            <Download className="w-4 h-4" />
            <span>Download</span>
          </button>
          {canShare && (
            <button
              type="button"
              onClick={handleShare}
              className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-paper-900 dark:text-paper-100 bg-paper-100 dark:bg-paper-800 hover:bg-paper-200 dark:hover:bg-paper-700 rounded border border-paper-300 dark:border-paper-700"
            >
              <Share2 className="w-4 h-4" />
              <span>Share</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onOpenInEditor(result)}
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-paper-900 dark:text-paper-100 bg-white dark:bg-paper-900 hover:bg-paper-100 dark:hover:bg-paper-800 rounded border border-paper-300 dark:border-paper-700"
          >
            <ExternalLink className="w-4 h-4 text-accent" />
            <span>Open in editor</span>
          </button>
        </div>

        {nextSteps.length > 0 && (
          <div className="pt-3 border-t border-paper-200 dark:border-paper-800 flex flex-wrap items-center gap-2 text-xs">
            <span className="text-paper-500 font-semibold">Next steps:</span>
            {nextSteps.map((step) => (
              <Link
                key={step.slug}
                to={`/${step.slug}`}
                className="px-2.5 py-1 rounded border border-paper-300 dark:border-paper-700 hover:border-accent text-paper-800 dark:text-paper-200 font-medium"
              >
                {step.label}
              </Link>
            ))}
          </div>
        )}

        <div className="text-xs text-paper-500 flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4 text-accent shrink-0" />
          <span>{effectiveBytesSent} B sent to servers. Processed 100% locally on your device.</span>
        </div>
      </div>
    );
  }

  return (
    <div
      className="space-y-4 font-sans"
      onMouseEnter={onPrefetch}
      onFocus={onPrefetch}
    >
      {/* Drop zone */}
      <div
        role="button"
        tabIndex={0}
        aria-describedby={dropDescId}
        onDragOver={(e) => {
          e.preventDefault();
          onPrefetch?.();
          setIsDragOver(true);
        }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragOver(false);
          if (e.dataTransfer.files) onFilesSelected(e.dataTransfer.files);
        }}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onPrefetch?.();
            inputRef.current?.click();
          }
        }}
        className={`p-8 sm:p-10 rounded-xl border-2 border-dashed transition-colors cursor-pointer flex flex-col items-center justify-center text-center ${
          isDragOver
            ? 'border-accent bg-accent/5 dark:bg-accent/10'
            : 'border-paper-400 dark:border-paper-700 hover:border-paper-900 dark:hover:border-paper-400 bg-paper-100/50 dark:bg-paper-900/50'
        }`}
      >
        <div className="w-12 h-12 rounded bg-paper-200 dark:bg-paper-800 flex items-center justify-center mb-3">
          <Upload className="w-6 h-6 text-accent" />
        </div>
        <h3 className="text-base sm:text-lg font-black text-paper-900 dark:text-paper-100 mb-1">
          {dropLabel}
        </h3>
        <p id={dropDescId} className="text-xs text-paper-500 max-w-sm mb-4">{dropSublabel}</p>
        <span className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold text-white bg-accent hover:bg-accent-hover rounded shadow-flat-sm">
          <span>{selectButtonLabel}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </span>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            onFilesSelected(e.target.files);
            e.target.value = '';
          }
        }}
      />

      {fileListSlot}
      {optionsSlot}

      {/* Memory budget warning */}
      {budget && budget.warning && (
        <div
          id={budgetWarningId}
          className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-900 dark:text-amber-200 space-y-1"
        >
          <p className="font-semibold">{budget.warning}</p>
          {budget.suggestedLighterPath && <p>{budget.suggestedLighterPath}</p>}
        </div>
      )}

      {/* Structured Error Panel (A8) */}
      {error && (
        <div
          role="alert"
          className="p-3.5 rounded-lg bg-red-500/10 border border-red-500/40 text-xs text-paper-900 dark:text-paper-100 space-y-2"
        >
          <div className="flex items-center gap-1.5 font-bold text-red-700 dark:text-red-400">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error.whatHappened}</span>
          </div>
          <p className="text-paper-700 dark:text-paper-300">{error.why}</p>
          <p className="font-semibold">{error.whatToDo}</p>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {canProcess && (
              <button
                type="button"
                onClick={onProcess}
                className="min-h-[44px] px-3 py-1.5 rounded border border-paper-300 dark:border-paper-700 text-xs font-semibold text-paper-900 dark:text-paper-100 bg-white dark:bg-paper-900 hover:bg-paper-100 dark:hover:bg-paper-800"
              >
                Try again
              </button>
            )}
            <button
              type="button"
              onClick={onReset}
              className="min-h-[44px] px-3 py-1.5 rounded border border-paper-300 dark:border-paper-700 text-xs font-semibold text-paper-700 dark:text-paper-300 hover:bg-paper-100 dark:hover:bg-paper-800"
            >
              Start over
            </button>
          </div>
        </div>
      )}

      {/* Process / Progress row */}
      {isProcessing ? (
        <div className="p-4 rounded-lg bg-white dark:bg-paper-900 border border-paper-300 dark:border-paper-700 space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-paper-800 dark:text-paper-200">
            <span>{progressStage || 'Processing...'}</span>
            <span>{progressPercent}%</span>
          </div>
          <div className="w-full h-2 rounded bg-paper-200 dark:bg-paper-800 overflow-hidden">
            <div
              className="h-full bg-accent transition-all"
              style={{ width: `${Math.max(4, Math.min(100, progressPercent))}%` }}
            />
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={onCancel}
              className="min-h-[44px] px-3 py-1 rounded border border-paper-300 dark:border-paper-700 text-xs font-semibold text-paper-700 dark:text-paper-300 hover:bg-paper-100 dark:hover:bg-paper-800 flex items-center gap-1"
            >
              <X className="w-3.5 h-3.5" />
              <span>Cancel</span>
            </button>
          </div>
        </div>
      ) : (
        canProcess && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onProcess}
              disabled={budget?.level === 'block'}
              aria-describedby={budget?.warning ? budgetWarningId : undefined}
              className="min-h-[44px] inline-flex items-center gap-2 px-6 py-2.5 text-sm font-bold text-white bg-accent hover:bg-accent-hover disabled:opacity-40 rounded shadow-flat-sm"
            >
              <span>{processButtonLabel}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onReset}
              className="min-h-[44px] px-4 py-2.5 text-sm font-semibold text-paper-700 dark:text-paper-300 border border-paper-300 dark:border-paper-700 rounded hover:bg-paper-100 dark:hover:bg-paper-800"
            >
              Clear list
            </button>
          </div>
        )
      )}

      <div className="text-xs font-sans text-paper-500 flex items-center gap-2">
        <ShieldCheck className="w-4 h-4 text-accent shrink-0" />
        <span>Files stay in your browser. Zero server uploads.</span>
      </div>
    </div>
  );
};
