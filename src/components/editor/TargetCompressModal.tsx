import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useEditorStore } from '../../store/editorStore';
import { useActiveShell } from '../../hooks/useActiveShell';
import {
  targetCompressService,
  SpaceBreakdown,
  TargetCompressResult,
} from '../../services/targetCompressService';
import { Dialog } from '../ui/Dialog';
import { Sheet } from '../ui/Sheet';
import { Banner } from '../ui/Banner';
import { Chip } from '../ui/Chip';
import { toastManager } from '../../services/toastManager';
import {
  Minimize2,
  FileCheck,
  AlertTriangle,
  Loader2,
  Download,
  RotateCcw,
  Eye,
  Sliders,
  CheckCircle2,
} from 'lucide-react';

interface TargetCompressModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const TargetCompressModal: React.FC<TargetCompressModalProps> = ({
  isOpen,
  onClose,
}) => {
  const isPhone = useActiveShell() === 'phone';
  const { pdfBytes, fileName, setDocument, pages } = useEditorStore();

  const [breakdown, setBreakdown] = useState<SpaceBreakdown | null>(null);
  const [selectedPreset, setSelectedPreset] = useState<string>('p1');
  const [customValue, setCustomValue] = useState<string>('1.5');
  const [customUnit, setCustomUnit] = useState<'KB' | 'MB'>('MB');
  const [allowFlattening, setAllowFlattening] = useState(false);

  const [isCompressing, setIsCompressing] = useState(false);
  const [progressStage, setProgressStage] = useState('');
  const [progressPercent, setProgressPercent] = useState(0);
  const [compressResult, setCompressResult] = useState<TargetCompressResult | null>(null);

  // Before / After Preview State
  const [previewMode, setPreviewMode] = useState<'before' | 'after'>('before');
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const originalSizeBytes = pdfBytes ? pdfBytes.byteLength : 0;
  const originalSizeMb = (originalSizeBytes / (1024 * 1024)).toFixed(2);
  const pageCount = breakdown?.pageCount || Math.max(1, pages.length);
  const minAllowedBytes = Math.min(
    originalSizeBytes,
    breakdown?.minWithFlatteningBytes || Math.max(12 * 1024, pageCount * 16 * 1024)
  );

  const formatSizeLabel = (bytes: number): string => {
    if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    const mb = bytes / (1024 * 1024);
    return mb >= 100 ? `${Math.round(mb)} MB` : `${mb.toFixed(1)} MB`;
  };

  // Document-aware presets: only physically possible sizes are selectable
  const presets = React.useMemo(() => {
    if (originalSizeBytes <= 10 * 1024 * 1024) {
      const fixed = [
        { id: '500k', label: '500 KB', bytes: 500 * 1024 },
        { id: '1m', label: '1 MB', bytes: 1 * 1024 * 1024 },
        { id: '2m', label: '2 MB', bytes: 2 * 1024 * 1024 },
        { id: '5m', label: '5 MB', bytes: 5 * 1024 * 1024 },
      ];
      return fixed.map((p) => ({
        ...p,
        disabled: p.bytes < minAllowedBytes || p.bytes >= originalSizeBytes,
      }));
    }

    const candidates = [
      { id: 'min', bytes: minAllowedBytes },
      { id: '25pct', bytes: Math.round(originalSizeBytes * 0.25) },
      { id: '50pct', bytes: Math.round(originalSizeBytes * 0.5) },
      { id: '75pct', bytes: Math.round(originalSizeBytes * 0.75) },
    ];
    const seen = new Set<number>();
    return candidates
      .map((c) => {
        const clamped = Math.max(minAllowedBytes, Math.min(originalSizeBytes - 1024, c.bytes));
        const roundedMb = Math.max(1, Math.round(clamped / (1024 * 1024)));
        const bytes = Math.max(minAllowedBytes, roundedMb * 1024 * 1024);
        const isDuplicate = seen.has(bytes);
        seen.add(bytes);
        return {
          id: c.id,
          label: formatSizeLabel(bytes),
          bytes,
          disabled: bytes < minAllowedBytes || bytes >= originalSizeBytes || isDuplicate,
        };
      });
  }, [originalSizeBytes, minAllowedBytes]);

  // Calculate target bytes from chosen preset
  const getTargetBytes = useCallback((): number => {
    if (selectedPreset === 'custom') {
      const num = parseFloat(customValue) || 0;
      return customUnit === 'MB' ? Math.round(num * 1024 * 1024) : Math.round(num * 1024);
    }
    const found = presets.find((p) => p.id === selectedPreset && !p.disabled);
    if (found) return found.bytes;
    const firstValid = presets.find((p) => !p.disabled);
    return firstValid ? firstValid.bytes : minAllowedBytes;
  }, [selectedPreset, customValue, customUnit, presets, minAllowedBytes]);

  const targetBytes = getTargetBytes();
  const isTargetValid =
    originalSizeBytes > 0 &&
    targetBytes >= minAllowedBytes &&
    targetBytes < originalSizeBytes;

  // Pre-flight space analysis on open & auto-select first valid preset
  useEffect(() => {
    if (isOpen && pdfBytes) {
      setCompressResult(null);
      setIsCompressing(false);
      setProgressPercent(0);
      targetCompressService.analyzePdfSpace(pdfBytes).then((data) => {
        setBreakdown(data);
        const minMb = Math.max(0.1, Number((data.minWithFlatteningBytes / (1024 * 1024)).toFixed(1)));
        setCustomValue(String(minMb));
        setCustomUnit('MB');
      });
    }
  }, [isOpen, pdfBytes]);

  useEffect(() => {
    if (selectedPreset !== 'custom') {
      const cur = presets.find((p) => p.id === selectedPreset);
      if (!cur || cur.disabled) {
        const firstValid = presets.find((p) => !p.disabled);
        setSelectedPreset(firstValid ? firstValid.id : 'custom');
      }
    }
  }, [presets, selectedPreset]);

  // Render sample preview canvas
  useEffect(() => {
    if (isOpen && pdfBytes && previewCanvasRef.current) {
      const bytesToRender =
        previewMode === 'after' && compressResult?.compressedBytes
          ? compressResult.compressedBytes
          : pdfBytes;

      targetCompressService.renderPreviewPage(bytesToRender, 1, previewCanvasRef.current, 1.0).catch(() => {});
    }
  }, [isOpen, pdfBytes, previewMode, compressResult]);

  const handleStartCompress = async () => {
    if (!pdfBytes) return;

    const targetBytes = getTargetBytes();
    if (targetBytes >= originalSizeBytes) {
      toastManager.show('Target size is larger than current document size.', 'info');
      return;
    }

    setIsCompressing(true);
    setProgressPercent(10);
    setProgressStage('Starting compression ladder...');
    abortControllerRef.current = new AbortController();

    try {
      const result = await targetCompressService.compressToTarget(pdfBytes, {
        targetBytes,
        allowFlattening,
        signal: abortControllerRef.current.signal,
        onProgress: (stage, percent) => {
          setProgressStage(stage);
          setProgressPercent(percent);
        },
      });

      setCompressResult(result);

      if (result.requiresFlatteningPrompt) {
        toastManager.show(
          'Target is unreachable without flattening text. Review prompt below.',
          'warning'
        );
      } else if (result.success) {
        toastManager.show(
          `Compressed by ${result.savingsPercent}% to ${(result.finalBytes / (1024 * 1024)).toFixed(2)} MB.`,
          'success'
        );
      }
    } catch (err: any) {
      if (err?.message !== 'Compression cancelled') {
        toastManager.show(err?.message || 'Compression failed.', 'error');
      }
    } finally {
      setIsCompressing(false);
      abortControllerRef.current = null;
    }
  };

  const handleCancel = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsCompressing(false);
    setProgressStage('');
  };

  const handleDownload = () => {
    if (!compressResult?.compressedBytes) return;
    const blob = new Blob([compressResult.compressedBytes as unknown as BlobPart], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName.replace(/\.pdf$/i, '') + '-compressed.pdf';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toastManager.show('Compressed PDF downloaded.', 'success');
  };

  const handleApplyToEditor = async () => {
    if (!compressResult?.compressedBytes) return;
    let pageCount = useEditorStore.getState().pages.length || 1;
    try {
      const { PDFDocument } = await import('pdf-lib');
      const doc = await PDFDocument.load(compressResult.compressedBytes, { ignoreEncryption: true });
      pageCount = doc.getPageCount() || pageCount;
    } catch {
      // fallback to store page count
    }
    setDocument(
      fileName.replace(/\.pdf$/i, '') + '-compressed.pdf',
      compressResult.compressedBytes,
      pageCount
    );
    toastManager.show('Applied compressed document to editor.', 'success');
    onClose();
  };

  const renderContent = () => (
    <div className="flex flex-col space-y-4 text-paper-900 dark:text-paper-100 text-sm">
      {/* Current File Size Header */}
      <div className="flex items-center justify-between p-3 rounded-xl bg-paper-100 dark:bg-paper-800/60 border border-paper-200 dark:border-paper-700">
        <div>
          <span className="text-xs font-sans text-paper-500 block">Current File Size</span>
          <span className="text-lg font-bold font-sans text-paper-900 dark:text-paper-100">
            {originalSizeMb} MB
          </span>
        </div>
        <div className="text-right">
          <span className="text-xs font-sans text-paper-500 block">Target Size</span>
          <span className="text-lg font-bold font-sans text-accent">
            {(getTargetBytes() / (1024 * 1024)).toFixed(2)} MB
          </span>
        </div>
      </div>

      {/* Pre-flight Space Breakdown Bar */}
      {breakdown && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-sans">
            <span className="font-bold text-paper-700 dark:text-paper-300">Space Breakdown</span>
            <span className="text-paper-500">{(breakdown.totalBytes / (1024 * 1024)).toFixed(2)} MB total</span>
          </div>

          {/* Stacked Percentage Bar */}
          <div className="w-full h-3 rounded-full bg-paper-200 dark:bg-paper-800 overflow-hidden flex">
            <div
              style={{ width: `${breakdown.imagePercent}%` }}
              className="bg-blue-500 transition-all"
              title={`Images: ${breakdown.imagePercent}% (${(breakdown.imageBytes / 1024).toFixed(0)} KB)`}
            />
            <div
              style={{ width: `${breakdown.fontPercent}%` }}
              className="bg-purple-500 transition-all"
              title={`Fonts: ${breakdown.fontPercent}% (${(breakdown.fontBytes / 1024).toFixed(0)} KB)`}
            />
            <div
              style={{ width: `${breakdown.contentPercent}%` }}
              className="bg-emerald-500 transition-all"
              title={`Content & Vectors: ${breakdown.contentPercent}% (${(breakdown.contentBytes / 1024).toFixed(0)} KB)`}
            />
            <div
              style={{ width: `${breakdown.metadataPercent}%` }}
              className="bg-paper-400 transition-all"
              title={`Structure & Metadata: ${breakdown.metadataPercent}% (${(breakdown.metadataBytes / 1024).toFixed(0)} KB)`}
            />
          </div>

          {/* Legend */}
          <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] font-sans text-paper-600 dark:text-paper-400">
            <div className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-xs bg-blue-500 inline-block" />
              <span>Images ({breakdown.imagePercent}%)</span>
            </div>
            <div className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-xs bg-purple-500 inline-block" />
              <span>Fonts ({breakdown.fontPercent}%)</span>
            </div>
            <div className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500 inline-block" />
              <span>Vectors ({breakdown.contentPercent}%)</span>
            </div>
            <div className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-xs bg-paper-400 inline-block" />
              <span>Meta ({breakdown.metadataPercent}%)</span>
            </div>
          </div>
        </div>
      )}

      {/* Target Size Presets */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <label className="text-xs font-bold uppercase tracking-wider text-paper-600 dark:text-paper-400">
            Target Size Presets
          </label>
          <span className="text-[11px] font-sans text-paper-500">
            Min possible: <strong className="text-paper-800 dark:text-paper-200">{formatSizeLabel(minAllowedBytes)}</strong> ({pageCount}p)
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
          {presets.map((preset) => (
            <button
              key={preset.id}
              type="button"
              disabled={preset.disabled}
              onClick={() => setSelectedPreset(preset.id)}
              title={preset.disabled ? `Unavailable for ${pageCount}-page (${originalSizeMb} MB) PDF` : `Target ${preset.label}`}
              className={`py-2 px-3 text-xs rounded-lg border font-medium min-h-[44px] transition-colors ${
                preset.disabled
                  ? 'opacity-40 cursor-not-allowed border-paper-200 dark:border-paper-800 bg-paper-100 dark:bg-paper-900 text-paper-400'
                  : selectedPreset === preset.id
                    ? 'border-accent bg-accent/10 text-accent font-bold'
                    : 'border-paper-300 dark:border-paper-700 bg-white dark:bg-paper-900 text-paper-700 dark:text-paper-300'
              }`}
            >
              {preset.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setSelectedPreset('custom')}
            className={`py-2 px-3 text-xs rounded-lg border font-medium min-h-[44px] transition-colors ${
              selectedPreset === 'custom'
                ? 'border-accent bg-accent/10 text-accent font-bold'
                : 'border-paper-300 dark:border-paper-700 bg-white dark:bg-paper-900 text-paper-700 dark:text-paper-300'
            }`}
          >
            Custom
          </button>
        </div>
      </div>

      {/* Custom target input */}
      {selectedPreset === 'custom' && (
        <div className="space-y-2 p-3 rounded-lg bg-paper-100 dark:bg-paper-800/60 border border-paper-200 dark:border-paper-700">
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 text-paper-500 shrink-0" />
            <input
              type="number"
              step="0.5"
              min={customUnit === 'MB' ? Number((minAllowedBytes / (1024 * 1024)).toFixed(1)) : Math.ceil(minAllowedBytes / 1024)}
              value={customValue}
              onChange={(e) => setCustomValue(e.target.value)}
              className="w-28 px-2.5 py-1.5 text-xs rounded bg-white dark:bg-paper-900 border border-paper-300 dark:border-paper-700 min-h-[44px]"
            />
            <div className="flex rounded border border-paper-300 dark:border-paper-700 overflow-hidden">
              <button
                type="button"
                onClick={() => setCustomUnit('KB')}
                className={`px-3 py-1.5 text-xs font-sans font-bold min-h-[44px] ${
                  customUnit === 'KB' ? 'bg-accent text-white' : 'bg-white dark:bg-paper-900'
                }`}
              >
                KB
              </button>
              <button
                type="button"
                onClick={() => setCustomUnit('MB')}
                className={`px-3 py-1.5 text-xs font-sans font-bold min-h-[44px] ${
                  customUnit === 'MB' ? 'bg-accent text-white' : 'bg-white dark:bg-paper-900'
                }`}
              >
                MB
              </button>
            </div>
          </div>
          {!isTargetValid && (
            <p className="text-[11px] font-sans text-amber-700 dark:text-amber-300">
              {targetBytes < minAllowedBytes
                ? `Minimum achievable size for ${pageCount} pages is ${formatSizeLabel(minAllowedBytes)}.`
                : `Target must be smaller than the original ${originalSizeMb} MB file.`}
            </p>
          )}
        </div>
      )}

      {/* Honest text-flattening prompt when target is mathematically unreachable */}
      {compressResult?.requiresFlatteningPrompt && (
        <Banner variant="warning" title="Flattening required for target size">
          <div className="space-y-2">
            <p className="text-xs font-medium">
              Best possible without flattening text:{' '}
              <strong className="font-bold">
                {((compressResult.bestPossibleWithoutFlatteningBytes || 0) / (1024 * 1024)).toFixed(2)} MB
              </strong>
              . Text fonts and vector drawings take up fixed bytes.
            </p>
            <div className="flex items-center gap-2 pt-1">
              <input
                type="checkbox"
                id="allowFlatteningCheckbox"
                checked={allowFlattening}
                onChange={(e) => setAllowFlattening(e.target.checked)}
                className="w-4 h-4 rounded border-paper-300 text-accent focus:ring-accent"
              />
              <label
                htmlFor="allowFlatteningCheckbox"
                className="text-xs font-semibold text-paper-900 dark:text-paper-100 cursor-pointer"
              >
                Allow flattening pages to go smaller (text becomes non-selectable image)
              </label>
            </div>
          </div>
        </Banner>
      )}

      {/* Before/After Sample Preview Toggle at 100% */}
      <div className="space-y-1.5 border-t border-paper-200 dark:border-paper-800 pt-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-bold text-paper-700 dark:text-paper-300">
            <Eye className="w-3.5 h-3.5 text-paper-500" />
            <span>Sample Page Preview (100% Zoom)</span>
          </div>

          {compressResult?.compressedBytes && (
            <div className="flex items-center bg-paper-200 dark:bg-paper-800 p-0.5 rounded-lg text-xs font-sans">
              <button
                onClick={() => setPreviewMode('before')}
                className={`px-2.5 py-1 rounded min-h-[36px] font-bold transition-colors ${
                  previewMode === 'before'
                    ? 'bg-white dark:bg-paper-900 text-paper-900 dark:text-paper-100 shadow-xs'
                    : 'text-paper-600 dark:text-paper-400'
                }`}
              >
                Original
              </button>
              <button
                onClick={() => setPreviewMode('after')}
                className={`px-2.5 py-1 rounded min-h-[36px] font-bold transition-colors ${
                  previewMode === 'after'
                    ? 'bg-accent text-white shadow-xs'
                    : 'text-paper-600 dark:text-paper-400'
                }`}
              >
                Compressed
              </button>
            </div>
          )}
        </div>

        {/* Scrollable 100% Preview Viewport */}
        <div className="w-full h-44 overflow-auto rounded-lg border border-paper-300 dark:border-paper-700 bg-paper-200 dark:bg-paper-950 p-2 flex items-center justify-center">
          <canvas ref={previewCanvasRef} className="shadow-md bg-white max-w-none" />
        </div>
      </div>

      {/* Progress Bar during compression */}
      {isCompressing && (
        <div className="space-y-2 p-3 rounded-xl bg-paper-100 dark:bg-paper-800/80 border border-paper-200 dark:border-paper-700">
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
            Cancel Compression
          </button>
        </div>
      )}

      {/* Compression Results Card */}
      {compressResult && compressResult.success && (
        <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-700 text-emerald-900 dark:text-emerald-100 space-y-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span className="font-bold text-xs">Compression Succeeded & Verified</span>
          </div>
          <div className="text-xs font-sans flex items-center justify-between">
            <span>
              {(compressResult.originalBytes / (1024 * 1024)).toFixed(2)} MB &rarr;{' '}
              <strong className="font-bold text-emerald-700 dark:text-emerald-300">
                {(compressResult.finalBytes / (1024 * 1024)).toFixed(2)} MB
              </strong>
            </span>
            <span className="font-bold text-emerald-700 dark:text-emerald-300">
              -{compressResult.savingsPercent}%
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              onClick={handleDownload}
              className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold min-h-[44px] transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download</span>
            </button>
            <button
              onClick={handleApplyToEditor}
              className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg border border-emerald-600 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 text-xs font-bold min-h-[44px] transition-colors"
            >
              <FileCheck className="w-3.5 h-3.5" />
              <span>Open in Editor</span>
            </button>
          </div>
        </div>
      )}

      {/* Main Trigger Button */}
      {!compressResult?.success && (
        <button
          onClick={handleStartCompress}
          disabled={isCompressing || !isTargetValid}
          className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-accent text-white font-bold text-sm shadow-sm hover:opacity-95 disabled:opacity-50 min-h-[48px] transition-all"
        >
          {isCompressing ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Compressing PDF...</span>
            </>
          ) : (
            <>
              <Minimize2 className="w-4 h-4" />
              <span>Compress to Target Size</span>
            </>
          )}
        </button>
      )}
    </div>
  );

  if (isPhone) {
    return (
      <Sheet isOpen={isOpen} onClose={onClose} title="Compress to Target Size">
        <div className="p-4 pb-8 overflow-y-auto max-h-[85dvh]">{renderContent()}</div>
      </Sheet>
    );
  }

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title="Compress to Target Size"
      maxWidth="max-w-xl"
    >
      <div className="p-6 overflow-y-auto max-h-[85dvh]">{renderContent()}</div>
    </Dialog>
  );
};
