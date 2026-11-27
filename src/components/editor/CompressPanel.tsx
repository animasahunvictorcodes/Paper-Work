import React, { useState, useRef } from 'react';
import { useEditorStore } from '../../store/editorStore';
import { copy } from '../../copy';
import { Minimize2, AlertCircle, CheckCircle2, Loader2, FolderOpen } from 'lucide-react';
import { PdfExporter } from '../../services/pdfExporter';
import { pdfRenderer } from '../../services/pdfRenderer';

export const CompressPanel: React.FC = () => {
  const {
    fileName,
    pdfBytes,
    sourceDocs,
    pages,
    annotations,
    redactions,
    compressionPreset,
    setCompressionPreset,
    compressionResult,
    setCompressionResult,
    setDocument,
  } = useEditorStore();

  const [isEstimating, setIsEstimating] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSwitchFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;
    const file = e.target.files[0];
    try {
      const buffer = await file.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      const proxy = await pdfRenderer.loadDocument(bytes);
      setDocument(file.name, bytes, proxy.numPages);
      setCompressionResult(null);
    } catch (err) {
      console.warn('Could not switch file:', err);
    }
  };

  const originalSizeMb = pdfBytes
    ? (pdfBytes.byteLength / (1024 * 1024)).toFixed(2)
    : '0.00';

  const handleTestCompress = async () => {
    if (!pdfBytes) return;
    setIsEstimating(true);
    try {
      const compressed = await PdfExporter.exportPdf({
        pages,
        sourceDocs,
        annotations,
        redactions,
        compressionPreset,
      });

      const origBytes = pdfBytes.byteLength;
      const newBytes = compressed.byteLength;
      const pct = Math.max(0, Math.round(((origBytes - newBytes) / origBytes) * 100));

      const origMb = (origBytes / (1024 * 1024)).toFixed(2);
      const newMb = (newBytes / (1024 * 1024)).toFixed(2);

      setCompressionResult({
        originalMb: origMb,
        newMb,
        pct,
      });
    } catch (err) {
      console.warn('Compression test failed:', err);
    } finally {
      setIsEstimating(false);
    }
  };

  return (
    <div className="p-4 bg-paper-50 dark:bg-paper-900 border-l border-paper-300 dark:border-paper-800 w-full lg:w-80 flex flex-col h-full text-sm select-none space-y-4">
      <div className="flex items-center gap-2 font-bold text-paper-900 dark:text-paper-100">
        <Minimize2 className="w-4 h-4 text-accent" />
        <span>{copy.compress.title}</span>
      </div>

      <div className="flex items-center justify-between text-xs font-sans">
        <span className="text-paper-500">
          Size: <strong className="text-paper-900 dark:text-paper-100">{originalSizeMb} MB</strong>
        </span>
        <button
          onClick={() => fileInputRef.current?.click()}
          className="flex items-center gap-1 text-[11px] text-accent hover:underline font-bold"
          title="Compress a different PDF"
        >
          <FolderOpen className="w-3 h-3" />
          <span>Switch PDF</span>
        </button>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf"
        className="hidden"
        onChange={handleSwitchFile}
      />

      {/* Target Size Compression Trigger */}
      <button
        onClick={() => window.dispatchEvent(new CustomEvent('open-target-compress'))}
        className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg bg-accent text-white font-sans text-xs font-bold shadow-xs hover:opacity-95 transition-all min-h-[44px]"
      >
        <Minimize2 className="w-4 h-4" />
        <span>Target Size Mode (500KB / 1MB / Custom)</span>
      </button>

      {/* Preset options */}
      <div className="space-y-2">
        <label
          onClick={() => setCompressionPreset('light')}
          className={`block p-3 rounded border cursor-pointer transition-all ${
            compressionPreset === 'light'
              ? 'border-accent bg-accent/5 dark:bg-accent/10 shadow-flat-sm'
              : 'border-paper-300 dark:border-paper-700 hover:border-paper-400'
          }`}
        >
          <div className="font-bold text-xs">Light Preset</div>
          <div className="text-[11px] text-paper-500 mt-0.5">
            Preserves crisp vector text. Strips metadata and unneeded structural bloat.
          </div>
        </label>

        <label
          onClick={() => setCompressionPreset('balanced')}
          className={`block p-3 rounded border cursor-pointer transition-all ${
            compressionPreset === 'balanced'
              ? 'border-accent bg-accent/5 dark:bg-accent/10 shadow-flat-sm'
              : 'border-paper-300 dark:border-paper-700 hover:border-paper-400'
          }`}
        >
          <div className="font-bold text-xs">Balanced Preset (Recommended)</div>
          <div className="text-[11px] text-paper-500 mt-0.5">
            Optimizes streams and compresses embedded pictures. Best balance for email.
          </div>
        </label>

        <label
          onClick={() => setCompressionPreset('strong')}
          className={`block p-3 rounded border cursor-pointer transition-all ${
            compressionPreset === 'strong'
              ? 'border-accent bg-accent/5 dark:bg-accent/10 shadow-flat-sm'
              : 'border-paper-300 dark:border-paper-700 hover:border-paper-400'
          }`}
        >
          <div className="font-bold text-xs">Strong Preset</div>
          <div className="text-[11px] text-paper-500 mt-0.5">
            Maximum reduction. Rasterizes pages at optimized quality.
          </div>
        </label>
      </div>

      {/* Strong preset warning */}
      {compressionPreset === 'strong' && (
        <div className="p-2.5 rounded bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-1.5">
          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <span>{copy.compress.strongWarning}</span>
        </div>
      )}

      {/* Test / Estimate Button */}
      <button
        onClick={handleTestCompress}
        disabled={isEstimating}
        className="w-full py-2 bg-paper-200 dark:bg-paper-800 hover:bg-paper-300 dark:hover:bg-paper-700 text-paper-900 dark:text-paper-100 font-bold font-sans text-xs rounded border border-paper-300 dark:border-paper-700 flex items-center justify-center gap-1.5"
      >
        {isEstimating ? (
          <>
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            <span>Calculating size...</span>
          </>
        ) : (
          <span>Estimate compressed size</span>
        )}
      </button>

      {/* Result Display */}
      {compressionResult && (
        <div className="p-3 rounded bg-green-50 dark:bg-green-950/40 border border-green-300 dark:border-green-800 text-xs text-green-900 dark:text-green-100 space-y-1">
          <div className="flex items-center gap-1 font-bold">
            <CheckCircle2 className="w-4 h-4 text-green-600 dark:text-green-400" />
            <span>Compression Estimate</span>
          </div>
          <p>
            {copy.compress.result(
              compressionResult.originalMb,
              compressionResult.newMb,
              compressionResult.pct
            )}
          </p>
        </div>
      )}
    </div>
  );
};
