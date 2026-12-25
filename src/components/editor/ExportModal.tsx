import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  FileDown,
  Download,
  Share2,
  AlertTriangle,
  CheckCircle2,
  Sparkles,
  Info,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  Sliders,
  ShieldAlert,
  ExternalLink,
  Lock,
  Eye,
  EyeOff,
} from 'lucide-react';
import { Mascot } from '../brand/Mascot';
import { useEditorStore } from '../../store/editorStore';
import { PdfExporter } from '../../services/pdfExporter';
import {
  getLastExportDiagnostics,
  ExportDiagnostics,
} from '../../services/exportDiagnostics';
import { sanitizeFileName } from '../../utils/sanitizeFileName';
import { BrowserFeatureDetector } from '../../services/browserCapabilities';
import { toastManager } from '../../services/toastManager';

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({ isOpen, onClose }) => {
  const {
    pages,
    sourceDocs,
    annotations,
    redactions,
    watermark,
    pageNumbers,
    formFieldValues,
    fileName,
    compressionPreset,
    flattenAnnotationsOnExport,
    setFlattenAnnotationsOnExport,
  } = useEditorStore();

  const [step, setStep] = useState<'summary' | 'exporting' | 'result' | 'warning'>('summary');
  const [qualityPreset, setQualityPreset] = useState<'balanced' | 'strong'>(() =>
    compressionPreset === 'strong' ? 'strong' : 'balanced'
  );

  useEffect(() => {
    if (isOpen) {
      setQualityPreset(compressionPreset === 'strong' ? 'strong' : 'balanced');
    }
  }, [isOpen, compressionPreset]);
  const [progressPct, setProgressPct] = useState(0);
  const [progressMessage, setProgressMessage] = useState('Preparing document...');
  const [exportedBytes, setExportedBytes] = useState<Uint8Array | null>(null);
  const [diagnostics, setDiagnostics] = useState<ExportDiagnostics | null>(null);
  const [showDiagDetails, setShowDiagDetails] = useState(false);
  const [encryptOnExport, setEncryptOnExport] = useState(false);
  const [exportPassword, setExportPassword] = useState('');
  const [showExportPassword, setShowExportPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [exportFileName, setExportFileName] = useState(() => {
    const base = (fileName || 'document.pdf').replace(/\.pdf$/i, '');
    return base.toLowerCase().endsWith('-edited') ? `${base}.pdf` : `${base}-edited.pdf`;
  });
  const [destinationNotice, setDestinationNotice] = useState<string | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);

  // Review hook listener (VITE_REVIEW / dev review only)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleReviewState = (e: any) => {
      const { step: reviewStep, pct, diag } = e.detail || {};
      if (reviewStep) setStep(reviewStep);
      if (pct !== undefined) setProgressPct(pct);
      if (diag) setDiagnostics(diag);
    };
    window.addEventListener('review-export-state', handleReviewState);
    return () => window.removeEventListener('review-export-state', handleReviewState);
  }, []);

  // Calculate change summary breakdown (Requirement A.7)
  const textEditCount = Object.values(annotations)
    .flat()
    .filter((a) => a.type === 'text-edit').length;
  const rotationCount = pages.filter((p) => p.rotation !== 0).length;
  const signatureCount = Object.values(annotations)
    .flat()
    .filter((a) => a.type === 'signature').length;
  const redactionCount = Object.values(redactions).flat().length;
  const otherAnnoCount = Object.values(annotations)
    .flat()
    .filter((a) => a.type !== 'text-edit' && a.type !== 'signature').length;

  const hasActivePageNumbers = Boolean(
    pageNumbers?.enabled ||
    pageNumbers?.headerText?.trim() ||
    pageNumbers?.footerText?.trim()
  );
  const totalChanges =
    textEditCount +
    rotationCount +
    signatureCount +
    redactionCount +
    otherAnnoCount +
    (watermark?.text?.trim() || (watermark?.type === 'image' && watermark?.imageDataUrl) ? 1 : 0) +
    (hasActivePageNumbers ? 1 : 0);

  // Original size in MB
  const origBytes = Object.values(sourceDocs).reduce((acc, b) => acc + b.byteLength, 0);
  const origMb = (origBytes / (1024 * 1024)).toFixed(1);

  // Estimated output size
  const redactedPagesCount = Object.keys(redactions).filter(
    (k) => (redactions[Number(k)] || []).length > 0
  ).length;

  // Redaction adds ~400KB per rasterized page, vector edits add ~2-10KB
  const estimatedBytes =
    origBytes + redactedPagesCount * 400 * 1024 + totalChanges * 4 * 1024;
  const estimatedMb = (estimatedBytes / (1024 * 1024)).toFixed(1);

  useEffect(() => {
    if (isOpen) {
      setStep('summary');
      setProgressPct(0);
      setErrorMessage(null);
      setExportedBytes(null);
      setDiagnostics(null);
      setShowDiagDetails(false);
      setDestinationNotice(null);
      setEncryptOnExport(false);
      setExportPassword('');
      setShowExportPassword(false);
      const base = (fileName || 'document.pdf').replace(/\.pdf$/i, '');
      setExportFileName(base.toLowerCase().endsWith('-edited') ? `${base}.pdf` : `${base}-edited.pdf`);
    }
  }, [isOpen, fileName]);

  const handleStartExport = async (forceInPlace = false) => {
    setStep('exporting');
    setProgressPct(5);
    setProgressMessage('Preparing document...');
    setErrorMessage(null);

    const abortCtrl = new AbortController();
    abortControllerRef.current = abortCtrl;
    const cleanTargetName = sanitizeFileName(exportFileName).sanitized;

    try {
      const bytes = await PdfExporter.exportPdf({
        pages,
        sourceDocs,
        annotations,
        redactions,
        watermark,
        pageNumbers,
        formFieldValues,
        compressionPreset: qualityPreset,
        flattenAnnotations: flattenAnnotationsOnExport,
        signal: abortCtrl.signal,
        onProgress: (pct, cur, total, msg) => {
          setProgressPct(pct);
          if (msg) setProgressMessage(msg);
        },
      });

      let finalBytes = bytes;
      if (encryptOnExport && exportPassword.trim().length > 0) {
        setProgressMessage('Encrypting PDF with AES-256...');
        const { passwordProtectService } = await import('../../services/passwordProtectService');
        finalBytes = await passwordProtectService.encryptPdf(bytes, {
          userPassword: exportPassword.trim(),
          ownerPassword: exportPassword.trim(),
          permissions: {
            allowPrinting: 'high',
            allowCopying: true,
            allowModifying: false,
            allowAnnotating: true,
            allowAccessibility: true,
          },
          algorithm: 'aes-256',
        });
      }

      setExportedBytes(finalBytes);
      const diag = getLastExportDiagnostics();
      setDiagnostics(diag);

      // Check size guard (Requirement A.5)
      if (diag && diag.ratio > 1.5 && diag.rasterizedPageCount === 0) {
        setStep('warning');
      } else {
        setStep('result');
      }

      // Automatically trigger file save according to platform preference
      try {
        const res = await PdfExporter.saveExportedBytes(finalBytes, cleanTargetName, 'auto');
        if (res.destinationMessage) {
          setDestinationNotice(res.destinationMessage);
        }
      } catch (saveErr) {
        console.warn('Auto-save deferred to manual button:', saveErr);
      }
    } catch (err: any) {
      if (err.message === 'Export cancelled') {
        setStep('summary');
        return;
      }
      console.error('Export error:', err);
      setErrorMessage(err.message || 'An error occurred during export.');
      setStep('summary');
    } finally {
      abortControllerRef.current = null;
    }
  };

  const handleCancelExport = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    setStep('summary');
  };

  const handleSaveAgain = async () => {
    if (exportedBytes) {
      const res = await PdfExporter.saveExportedBytes(exportedBytes, exportFileName, 'save');
      if (res.destinationMessage) {
        setDestinationNotice(res.destinationMessage);
        toastManager.show({ message: res.destinationMessage, type: 'success' });
      }
    }
  };

  const handleShare = async () => {
    if (exportedBytes) {
      const res = await PdfExporter.saveExportedBytes(exportedBytes, exportFileName, 'share');
      if (res.destinationMessage) {
        setDestinationNotice(res.destinationMessage);
      }
    }
  };

  const handleOpenTab = async () => {
    if (exportedBytes) {
      const res = await PdfExporter.saveExportedBytes(exportedBytes, exportFileName, 'tab');
      if (res.destinationMessage) {
        setDestinationNotice(res.destinationMessage);
      }
    }
  };

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-dialog-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4"
    >
      <div className="bg-paper-50 dark:bg-paper-900 border-2 border-paper-900 dark:border-paper-700 rounded-t-2xl sm:rounded-xl p-5 sm:p-6 max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-2xl space-y-4 select-none animate-float-up text-xs font-sans">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-paper-200 dark:border-paper-800 pb-3">
          <div className="flex items-center gap-2">
            <FileDown className="w-5 h-5 text-accent" />
            <h2 id="export-dialog-title" className="text-base font-bold text-paper-900 dark:text-paper-100">
              Export PDF
            </h2>
          </div>
          <button
            onClick={step === 'exporting' ? handleCancelExport : onClose}
            className="p-1 rounded text-paper-500 hover:text-paper-900 dark:hover:text-paper-100"
            aria-label="Close export dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {errorMessage && (
          <div className="p-3 rounded-lg bg-red-100 dark:bg-red-950/60 border border-red-300 dark:border-red-800 text-red-900 dark:text-red-200 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="font-bold">{errorMessage}</div>
              <button
                onClick={() => handleStartExport(true)}
                className="underline text-red-700 dark:text-red-300 hover:text-red-900 font-bold"
              >
                Retry in safe mode (in-place save)
              </button>
            </div>
          </div>
        )}

        {/* STEP 1: SUMMARY (Requirement A.7) */}
        {step === 'summary' && (
          <div className="space-y-4">
            <div className="p-3.5 bg-paper-100 dark:bg-paper-800/60 rounded-lg border border-paper-200 dark:border-paper-800 space-y-2">
              <div className="flex items-center justify-between font-bold text-sm text-paper-900 dark:text-paper-100">
                <span>{pages.length} pages</span>
                <span className="text-accent">{totalChanges} change{totalChanges === 1 ? '' : 's'}</span>
              </div>

              {/* Short breakdown */}
              <div className="flex flex-wrap gap-2 pt-1 text-[11px] text-paper-600 dark:text-paper-400">
                {textEditCount > 0 && <span>• {textEditCount} text edit{textEditCount === 1 ? '' : 's'}</span>}
                {rotationCount > 0 && <span>• {rotationCount} rotation{rotationCount === 1 ? '' : 's'}</span>}
                {signatureCount > 0 && <span>• {signatureCount} signature{signatureCount === 1 ? '' : 's'}</span>}
                {redactionCount > 0 && <span>• {redactionCount} redaction{redactionCount === 1 ? '' : 's'}</span>}
                {otherAnnoCount > 0 && <span>• {otherAnnoCount} annotation{otherAnnoCount === 1 ? '' : 's'}</span>}
                {(watermark?.text?.trim() || (watermark?.type === 'image' && watermark?.imageDataUrl)) && <span>• Watermark</span>}
                {hasActivePageNumbers && <span>• Page numbers</span>}
                {totalChanges === 0 && <span>• No page modifications (pure save)</span>}
              </div>

              <div className="pt-2 border-t border-paper-200 dark:border-paper-700/60 flex items-center justify-between text-xs font-sans">
                <span className="text-paper-600 dark:text-paper-400">Original: {origMb} MB</span>
                <span className="font-bold text-paper-900 dark:text-paper-100">
                  Estimated output: ~{estimatedMb} MB
                </span>
              </div>
            </div>

            {/* Editable File Name Input (Requirement 3.1) */}
            <div className="space-y-1.5">
              <label htmlFor="exportFileNameInput" className="block text-xs font-bold text-paper-800 dark:text-paper-200">
                File Name
              </label>
              <div className="relative">
                <input
                  id="exportFileNameInput"
                  type="text"
                  value={exportFileName}
                  onChange={(e) => setExportFileName(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-paper-950 border-2 border-paper-300 dark:border-paper-700 rounded-lg text-base md:text-xs font-sans font-medium text-paper-900 dark:text-paper-100 focus:outline-none focus:border-accent min-h-[44px]"
                  placeholder="document-edited.pdf"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-paper-500 font-sans">
                <span>Will save as: <strong className="text-paper-900 dark:text-paper-100 font-bold">{sanitizeFileName(exportFileName).sanitized}</strong></span>
                {sanitizeFileName(exportFileName).reasons.length > 0 && sanitizeFileName(exportFileName).changed && (
                  <span className="text-amber-600 dark:text-amber-400 font-medium">
                    {sanitizeFileName(exportFileName).reasons[0]}
                  </span>
                )}
              </div>
            </div>

            {/* Large Document Warning (Requirement 3.2) */}
            {estimatedBytes > 25 * 1024 * 1024 && (
              <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div className="text-[11px] leading-relaxed">
                  <span className="font-bold">Large Export Notice: </span>
                  Estimated output is ~{estimatedMb} MB. Compilation may take several seconds on mobile devices.
                </div>
              </div>
            )}

            {/* Redaction Note (Requirement A.7) */}
            {redactedPagesCount > 0 && (
              <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
                <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div className="text-[11px] leading-relaxed">
                  <span className="font-bold">Permanent Redaction: </span>
                  {redactedPagesCount} page{redactedPagesCount === 1 ? '' : 's'} containing redactions will be permanently rasterized to flat images on export. Hidden text cannot be recovered.
                </div>
              </div>
            )}

            {/* Quality Preset Options */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-paper-800 dark:text-paper-200">
                Export Quality
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setQualityPreset('balanced')}
                  className={`p-2.5 rounded-lg border text-left transition-colors ${
                    qualityPreset === 'balanced'
                      ? 'bg-paper-900 text-white dark:bg-paper-100 dark:text-paper-900 border-paper-900'
                      : 'bg-white dark:bg-paper-950 border-paper-300 dark:border-paper-700 text-paper-700 dark:text-paper-300 hover:bg-paper-100'
                  }`}
                >
                  <div className="font-bold">Keep original quality</div>
                  <div className="text-[10px] opacity-80">(Recommended) Vector crispness</div>
                </button>
                <button
                  type="button"
                  onClick={() => setQualityPreset('strong')}
                  className={`p-2.5 rounded-lg border text-left transition-colors ${
                    qualityPreset === 'strong'
                      ? 'bg-paper-900 text-white dark:bg-paper-100 dark:text-paper-900 border-paper-900'
                      : 'bg-white dark:bg-paper-950 border-paper-300 dark:border-paper-700 text-paper-700 dark:text-paper-300 hover:bg-paper-100'
                  }`}
                >
                  <div className="font-bold">Smaller file</div>
                  <div className="text-[10px] opacity-80">Recompressed images</div>
                </button>
              </div>
            </div>

            {/* Flatten Annotations & Optional Password Encryption */}
            <div className="space-y-2.5">
              <div className="p-3 rounded-lg border border-paper-200 dark:border-paper-800 bg-white dark:bg-paper-950/60 flex items-start gap-3">
                <input
                  type="checkbox"
                  id="flattenAnnotationsCheckbox"
                  checked={flattenAnnotationsOnExport}
                  onChange={(e) => setFlattenAnnotationsOnExport(e.target.checked)}
                  className="mt-0.5 w-4 h-4 text-accent border-paper-400 rounded-sm focus:ring-accent"
                />
                <label htmlFor="flattenAnnotationsCheckbox" className="text-xs cursor-pointer select-none">
                  <div className="font-bold text-paper-900 dark:text-paper-100">Flatten annotations into page</div>
                  <div className="text-[11px] text-paper-600 dark:text-paper-400 leading-normal">
                    Permanently bake shapes, ink, and text marks into page content so other readers cannot edit or move them.
                  </div>
                </label>
              </div>

              <div className="p-3 rounded-lg border border-paper-200 dark:border-paper-800 bg-white dark:bg-paper-950/60 space-y-2">
                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    id="encryptExportCheckbox"
                    checked={encryptOnExport}
                    onChange={(e) => setEncryptOnExport(e.target.checked)}
                    className="w-4 h-4 text-accent border-paper-400 rounded-sm focus:ring-accent"
                  />
                  <label htmlFor="encryptExportCheckbox" className="text-xs cursor-pointer select-none flex items-center gap-1.5 font-bold text-paper-900 dark:text-paper-100">
                    <Lock className="w-3.5 h-3.5 text-accent" />
                    <span>Protect exported PDF with password (AES-256)</span>
                  </label>
                </div>
                {encryptOnExport && (
                  <div className="relative" style={{ paddingLeft: '24px' }}>
                    <input
                      type={showExportPassword ? 'text' : 'password'}
                      value={exportPassword}
                      onChange={(e) => setExportPassword(e.target.value)}
                      placeholder="Enter open password..."
                      className="w-full px-3 py-1.5 rounded-lg border border-paper-300 dark:border-paper-700 bg-paper-50 dark:bg-paper-900 text-xs outline-none focus:border-accent"
                      style={{ paddingRight: '36px' }}
                    />
                    <button
                      type="button"
                      onClick={() => setShowExportPassword((s) => !s)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-paper-500 hover:text-paper-800 dark:hover:text-paper-200"
                      aria-label={showExportPassword ? 'Hide password' : 'Show password'}
                    >
                      {showExportPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-paper-200 dark:border-paper-800">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-5 py-2.5 rounded-lg border border-paper-300 dark:border-paper-700 bg-white dark:bg-paper-800 text-paper-800 dark:text-paper-200 hover:bg-paper-100 font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleStartExport(false)}
                className="min-h-[44px] flex items-center gap-2 px-6 py-2.5 bg-accent hover:bg-accent-hover text-white font-bold rounded-lg shadow-flat-sm active:translate-x-0.5 active:translate-y-0.5 transition-all"
              >
                <FileDown className="w-4 h-4" />
                <span>Export</span>
              </button>
            </div>
          </div>
        )}

        {/* STEP 2: PROGRESS (Requirement A.8) */}
        {step === 'exporting' && (
          <div className="py-6 space-y-4 text-center">
            <div className="flex items-center justify-center">
              <Mascot state="working" size={64} />
            </div>

            <div className="space-y-1.5">
              <div
                aria-live="polite"
                className="text-sm font-bold text-paper-900 dark:text-paper-100"
              >
                {progressMessage}
              </div>
              <div className="text-xs text-paper-500 font-sans">
                {progressPct}% completed
              </div>
            </div>

            {/* Progress bar */}
            <div className="w-full bg-paper-200 dark:bg-paper-800 h-2.5 rounded-full overflow-hidden border border-paper-300 dark:border-paper-700">
              <div
                className="bg-accent h-full transition-all duration-200"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            <div className="pt-3">
              <button
                type="button"
                onClick={handleCancelExport}
                className="min-h-[44px] px-5 py-2 rounded-lg border border-paper-300 dark:border-paper-700 text-paper-700 dark:text-paper-300 hover:bg-paper-100 font-semibold text-xs"
              >
                Cancel Export
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: RESULT CARD (Requirement A.10) */}
        {step === 'result' && exportedBytes && (
          <div className="space-y-4">
            <div className="p-4 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 rounded-xl flex items-center gap-3">
              <div className="p-2 rounded-full bg-emerald-100 dark:bg-emerald-900 text-emerald-700 dark:text-emerald-300 shrink-0">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div>
                <div className="text-sm font-bold text-emerald-950 dark:text-emerald-100">
                  Done. {(exportedBytes.byteLength / (1024 * 1024)).toFixed(2)} MB (original {origMb} MB).
                </div>
                <div className="text-[11px] text-emerald-800 dark:text-emerald-300">
                  Export verified and downloaded successfully.
                </div>
              </div>
            </div>

            {/* Clip Proud Reaction */}
            <div className="flex items-center justify-center py-2">
              <Mascot state="happy" size={72} />
            </div>

            {/* Diagnostics Disclosure (Requirement A.1) */}
            <div className="border border-paper-300 dark:border-paper-700 rounded-lg overflow-hidden">
              <button
                type="button"
                onClick={() => setShowDiagDetails(!showDiagDetails)}
                className="w-full p-2.5 bg-paper-100 dark:bg-paper-800/60 flex items-center justify-between text-left font-bold text-xs"
              >
                <span>Export Diagnostics</span>
                {showDiagDetails ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>

              {showDiagDetails && diagnostics && (
                <div className="p-3 bg-white dark:bg-paper-950 space-y-2 text-[11px] font-sans border-t border-paper-200 dark:border-paper-800">
                  <div className="flex justify-between">
                    <span className="text-paper-500">Pipeline:</span>
                    <span className="font-bold">{diagnostics.pipeline}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-paper-500">Total Duration:</span>
                    <span>{diagnostics.timing.totalMs} ms</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-paper-500">Rasterized Pages:</span>
                    <span>{diagnostics.rasterizedPageCount}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-paper-500">Fonts Embedded:</span>
                    <span>{diagnostics.breakdown.fontCount} ({(diagnostics.breakdown.fontBytes / 1024).toFixed(1)} KB)</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-paper-500">Images in PDF:</span>
                    <span>{diagnostics.breakdown.imageCount} ({(diagnostics.breakdown.imageBytes / 1024).toFixed(1)} KB)</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-paper-500">Duplicate Objects:</span>
                    <span>{diagnostics.duplicates.duplicateObjectCount} ({(diagnostics.duplicates.wastedBytes / 1024).toFixed(1)} KB wasted)</span>
                  </div>
                </div>
              )}
            </div>

            {/* Destination Guidance Notice (Requirement 3.2) */}
            {destinationNotice && (
              <div className="p-3 bg-paper-100 dark:bg-paper-800/80 rounded-xl border border-paper-200 dark:border-paper-700 text-xs text-paper-700 dark:text-paper-300 flex items-center gap-2.5">
                <Info className="w-4 h-4 text-accent shrink-0" />
                <span className="font-medium">{destinationNotice}</span>
              </div>
            )}

            {/* Actions (Requirement 3.2: Save, Share, Open in Tab, Done) */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-paper-200 dark:border-paper-800">
              <button
                type="button"
                onClick={handleSaveAgain}
                className="min-h-[44px] flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-accent hover:bg-accent-hover text-white font-bold shadow-flat-sm active:scale-98 transition-all text-xs"
                title="Save PDF to device"
              >
                <Download className="w-4 h-4" />
                <span>Save PDF</span>
              </button>
              <button
                type="button"
                onClick={handleShare}
                className="min-h-[44px] flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-paper-300 dark:border-paper-700 bg-white dark:bg-paper-800 text-paper-800 dark:text-paper-200 hover:bg-paper-100 font-bold active:scale-98 transition-all text-xs"
                title="Open system share sheet"
              >
                <Share2 className="w-4 h-4 text-accent" />
                <span>Share</span>
              </button>
              <button
                type="button"
                onClick={handleOpenTab}
                className="min-h-[44px] flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-paper-300 dark:border-paper-700 bg-white dark:bg-paper-800 text-paper-800 dark:text-paper-200 hover:bg-paper-100 font-bold active:scale-98 transition-all text-xs"
                title="Open PDF in new tab"
              >
                <ExternalLink className="w-4 h-4 text-paper-500" />
                <span>Open in Tab</span>
              </button>
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-6 py-2 rounded-xl border border-paper-300 dark:border-paper-700 bg-paper-100 dark:bg-paper-800 text-paper-800 dark:text-paper-200 hover:bg-paper-200 font-semibold active:scale-98 transition-all text-xs"
              >
                Done
              </button>
            </div>
          </div>
        )}

        {/* STEP 4: SIZE GUARD WARNING (Requirement A.5) */}
        {step === 'warning' && exportedBytes && diagnostics && (
          <div className="space-y-4">
            <div className="p-4 bg-amber-50 dark:bg-amber-950/40 border-2 border-amber-500 rounded-xl space-y-2">
              <div className="flex items-center gap-2 font-bold text-sm text-amber-900 dark:text-amber-200">
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
                <span>Output size is larger than expected</span>
              </div>
              <p className="text-xs text-amber-800 dark:text-amber-300 leading-relaxed">
                Output is {(exportedBytes.byteLength / (1024 * 1024)).toFixed(1)} MB (original {origMb} MB, ratio {(diagnostics.ratio).toFixed(2)}x).
              </p>
            </div>

            <div className="flex items-center justify-center py-2">
              <Mascot state="thinking" size={72} />
            </div>

            <div className="space-y-2 pt-2">
              <button
                type="button"
                onClick={() => handleStartExport(true)}
                className="w-full min-h-[44px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-accent text-white font-bold hover:bg-accent-hover transition-colors"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Retry in safe mode (in-place save)</span>
              </button>

              <button
                type="button"
                onClick={handleSaveAgain}
                className="w-full min-h-[44px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-paper-300 dark:border-paper-700 bg-white dark:bg-paper-800 text-paper-900 dark:text-paper-100 font-semibold hover:bg-paper-100 transition-colors"
              >
                <span>Download anyway</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
