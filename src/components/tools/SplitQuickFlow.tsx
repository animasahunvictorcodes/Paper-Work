import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileText } from 'lucide-react';
import { ToolQuickFlow, QuickFlowResult } from './ToolQuickFlow';
import { estimateOperationMemory } from '../../services/engine/memoryBudgeter';
import { classifyPdfError, PdfOperationError } from '../../services/engine/errorTaxonomy';
import { buildOutputFileName } from '../../services/engine/fileName';
import { useEditorStore } from '../../store/editorStore';

export type SplitMode = 'ranges' | 'every-n' | 'single';

export function buildSplitRanges(
  mode: SplitMode,
  totalPages: number,
  rangeText: string,
  everyN: number
): number[][] {
  if (totalPages <= 0) return [];
  if (mode === 'single') {
    return Array.from({ length: totalPages }, (_, i) => [i]);
  }
  if (mode === 'every-n') {
    const step = Math.max(1, Math.floor(everyN) || 1);
    const out: number[][] = [];
    for (let i = 0; i < totalPages; i += step) {
      out.push(Array.from({ length: Math.min(step, totalPages - i) }, (_, k) => i + k));
    }
    return out;
  }
  // Custom comma-separated groups: "1-3, 4-6" -> two separate output PDFs
  const groups = rangeText.split(',').map((s) => s.trim()).filter(Boolean);
  const parts: number[][] = [];
  for (const grp of groups) {
    if (grp.includes('-')) {
      const [aStr, bStr] = grp.split('-');
      const a = Math.max(1, Number(aStr.trim()));
      const b = Math.min(totalPages, Number(bStr.trim()));
      if (!Number.isNaN(a) && !Number.isNaN(b) && a <= b) {
        parts.push(Array.from({ length: b - a + 1 }, (_, k) => a - 1 + k));
      }
    } else {
      const p = Number(grp);
      if (!Number.isNaN(p) && p >= 1 && p <= totalPages) {
        parts.push([p - 1]);
      }
    }
  }
  return parts;
}

export const SplitQuickFlow: React.FC = () => {
  const navigate = useNavigate();
  const { setDocument, resetEditor, setActiveTool } = useEditorStore();

  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState<number>(0);
  const [mode, setMode] = useState<SplitMode>('ranges');
  const [rangeText, setRangeText] = useState('1-2');
  const [everyN, setEveryN] = useState(2);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progressPercent, setProgressPercent] = useState(0);
  const [progressStage, setProgressStage] = useState('');
  const [error, setError] = useState<PdfOperationError | null>(null);
  const [result, setResult] = useState<QuickFlowResult | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const budget = file ? estimateOperationMemory('split', file.size) : null;

  const handleFilesSelected = async (fileList: FileList) => {
    const f = fileList[0];
    if (!f) return;
    setError(null);
    setFile(f);
    try {
      const { defaultPdfEngine } = await import('../../services/engine/pdfEngine');
      const check = await defaultPdfEngine.check(new Uint8Array(await f.arrayBuffer()));
      setPageCount(check.pageCount);
      if (check.pageCount > 1) {
        setRangeText(`1-${Math.ceil(check.pageCount / 2)}, ${Math.ceil(check.pageCount / 2) + 1}-${check.pageCount}`);
      } else {
        setRangeText('1');
      }
    } catch (err) {
      setError(classifyPdfError(err));
    }
  };

  const handleProcess = async () => {
    if (!file) return;
    setError(null);
    setIsProcessing(true);
    setProgressPercent(10);
    setProgressStage('Splitting PDF...');

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const { defaultPdfEngine, verifyPdfOutput } = await import('../../services/engine/pdfEngine');
      const check = await defaultPdfEngine.check(bytes);
      const groups = buildSplitRanges(mode, check.pageCount, rangeText, everyN);
      if (!groups.length) {
        throw new Error('No valid page ranges selected. Use e.g. 1-3, 4-6.');
      }

      const parts = await defaultPdfEngine.splitByRanges(bytes, groups, {
        signal: controller.signal,
        onProgress: (p) => {
          setProgressPercent(p.percent);
          setProgressStage(p.stage);
        },
      });

      if (parts.length === 1) {
        const verified = await verifyPdfOutput(parts[0], groups[0].length);
        if (!verified.ok) throw new Error(verified.error || 'Verification failed.');
        setResult({
          bytes: parts[0],
          fileName: buildOutputFileName(file.name, 'split', 'pdf'),
          mimeType: 'application/pdf',
          pageCount: verified.pageCount,
          summaryText: `1 PDF created · ${verified.pageCount} pages · ${(parts[0].byteLength / 1024).toFixed(1)} KB`,
        });
      } else {
        setProgressPercent(92);
        setProgressStage('Packaging ZIP archive...');
        const JSZip = (await import('jszip')).default;
        const zip = new JSZip();
        const base = file.name.replace(/\.pdf$/i, '');
        for (let i = 0; i < parts.length; i++) {
          const verified = await verifyPdfOutput(parts[i], groups[i].length);
          if (!verified.ok) throw new Error(verified.error || `Part ${i + 1} failed verification.`);
          zip.file(`${base}-part-${i + 1}.pdf`, parts[i]);
        }
        const zipBytes = await zip.generateAsync({ type: 'uint8array' });
        setResult({
          bytes: zipBytes,
          fileName: buildOutputFileName(file.name, 'split-parts', 'zip'),
          mimeType: 'application/zip',
          summaryText: `${parts.length} PDF files bundled in ZIP · ${(zipBytes.byteLength / 1024).toFixed(1)} KB`,
        });
      }
    } catch (err) {
      setError(classifyPdfError(err));
    } finally {
      setIsProcessing(false);
      abortRef.current = null;
    }
  };

  const handleOpenInEditor = async (res: QuickFlowResult) => {
    if (res.mimeType === 'application/zip' && file) {
      const bytes = new Uint8Array(await file.arrayBuffer());
      resetEditor();
      setDocument(file.name, bytes, pageCount || 1);
      setActiveTool('organize');
      navigate('/editor?tool=organize');
      return;
    }
    resetEditor();
    setDocument(res.fileName, res.bytes, res.pageCount || 1);
    setActiveTool('organize');
    navigate('/editor?tool=organize');
  };

  const fileListSlot = file ? (
    <div className="flex items-center gap-2 px-3 py-2 rounded-lg border border-paper-300 dark:border-paper-700 bg-white dark:bg-paper-900 text-xs">
      <FileText className="w-4 h-4 text-accent shrink-0" />
      <span className="truncate font-semibold text-paper-900 dark:text-paper-100">{file.name}</span>
      <span className="text-paper-500 shrink-0">
        {pageCount > 0 ? `${pageCount} pages · ` : ''}{(file.size / 1024).toFixed(0)} KB
      </span>
    </div>
  ) : null;

  const optionsSlot = file ? (
    <div className="p-3 rounded-lg border border-paper-300 dark:border-paper-700 bg-white dark:bg-paper-900 space-y-2.5 text-xs">
      <div className="grid grid-cols-3 gap-1.5">
        {(
          [
            { id: 'ranges', label: 'Custom ranges' },
            { id: 'every-n', label: 'Every N pages' },
            { id: 'single', label: 'Single pages' },
          ] as const
        ).map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setMode(m.id)}
            className={`min-h-[36px] px-2 py-1 rounded border font-semibold ${
              mode === m.id
                ? 'bg-accent text-white border-accent'
                : 'border-paper-300 dark:border-paper-700 text-paper-800 dark:text-paper-200 hover:bg-paper-100 dark:hover:bg-paper-800'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      {mode === 'ranges' && (
        <label className="block space-y-1">
          <span className="font-semibold text-paper-600 dark:text-paper-400">
            Ranges (comma-separated, one PDF per group)
          </span>
          <input
            type="text"
            value={rangeText}
            onChange={(e) => setRangeText(e.target.value)}
            placeholder="e.g. 1-3, 4-6"
            className="w-full px-2.5 py-1.5 rounded border border-paper-300 dark:border-paper-700 bg-paper-50 dark:bg-paper-950 text-paper-900 dark:text-paper-100"
          />
        </label>
      )}

      {mode === 'every-n' && (
        <label className="flex items-center gap-2">
          <span className="font-semibold text-paper-600 dark:text-paper-400">Pages per file:</span>
          <input
            type="number"
            min={1}
            max={Math.max(1, pageCount)}
            value={everyN}
            onChange={(e) => setEveryN(Math.max(1, Number(e.target.value) || 1))}
            className="w-20 px-2 py-1 rounded border border-paper-300 dark:border-paper-700 bg-paper-50 dark:bg-paper-950 text-paper-900 dark:text-paper-100"
          />
        </label>
      )}

      {pageCount > 0 && (
        <p className="text-[11px] text-paper-500">
          Will create {buildSplitRanges(mode, pageCount, rangeText, everyN).length} output file(s).
        </p>
      )}
    </div>
  ) : null;

  return (
    <ToolQuickFlow
      accept="application/pdf"
      multiple={false}
      dropLabel={file ? 'Replace PDF to split' : 'Drop a PDF here to split, or browse'}
      dropSublabel="Split by custom ranges, every N pages, or single pages (downloaded as a ZIP)."
      selectButtonLabel={file ? 'Choose Different PDF' : 'Select PDF File'}
      processButtonLabel="Split PDF"
      canProcess={Boolean(file)}
      isProcessing={isProcessing}
      progressPercent={progressPercent}
      progressStage={progressStage}
      error={error}
      budget={budget}
      result={result}
      nextSteps={[
        { slug: 'merge-pdf', label: 'Merge PDFs' },
        { slug: 'compress-pdf', label: 'Compress PDF' },
        { slug: 'organize-pdf', label: 'Organize Pages' },
      ]}
      onFilesSelected={handleFilesSelected}
      onPrefetch={() => {
        void import('../../services/engine/pdfEngine');
      }}
      onProcess={handleProcess}
      onCancel={() => abortRef.current?.abort()}
      onReset={() => {
        setFile(null);
        setPageCount(0);
        setResult(null);
        setError(null);
      }}
      onOpenInEditor={handleOpenInEditor}
      onResultFileNameChange={(name) =>
        setResult((prev) => (prev ? { ...prev, fileName: name } : prev))
      }
      fileListSlot={fileListSlot}
      optionsSlot={optionsSlot}
    />
  );
};
