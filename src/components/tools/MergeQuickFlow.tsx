import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowUp, ArrowDown, Trash2, FileText } from 'lucide-react';
import { ToolQuickFlow, QuickFlowResult } from './ToolQuickFlow';
import { estimateOperationMemory } from '../../services/engine/memoryBudgeter';
import { classifyPdfError, PdfOperationError } from '../../services/engine/errorTaxonomy';
import { buildOutputFileName } from '../../services/engine/fileName';
import { useEditorStore } from '../../store/editorStore';

interface QueuedFile {
  id: string;
  file: File;
  pageRange: string;
}

export const MergeQuickFlow: React.FC = () => {
  const navigate = useNavigate();
  const { setDocument, resetEditor, setActiveTool } = useEditorStore();

  const [files, setFiles] = useState<QueuedFile[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progressPercent, setProgressPercent] = useState(0);
  const [progressStage, setProgressStage] = useState('');
  const [error, setError] = useState<PdfOperationError | null>(null);
  const [result, setResult] = useState<QuickFlowResult | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const totalBytes = files.reduce((sum, item) => sum + item.file.size, 0);
  const budget = files.length > 0 ? estimateOperationMemory('merge', totalBytes) : null;

  const prefetchEngine = () => {
    void import('../../services/engine/pdfEngine');
  };

  const handleFilesSelected = (fileList: FileList) => {
    setError(null);
    const added = Array.from(fileList).map((file, idx) => ({
      id: `${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
      file,
      pageRange: '',
    }));
    setFiles((prev) => [...prev, ...added]);
  };

  const updateRange = (id: string, pageRange: string) => {
    setFiles((prev) => prev.map((item) => (item.id === id ? { ...item, pageRange } : item)));
  };

  const moveItem = (index: number, delta: number) => {
    setFiles((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  const removeItem = (id: string) => {
    setFiles((prev) => prev.filter((item) => item.id !== id));
  };

  const handleProcess = async () => {
    if (files.length === 0) return;
    setError(null);
    setIsProcessing(true);
    setProgressPercent(5);
    setProgressStage('Loading local PDF engine...');

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const { defaultPdfEngine, verifyPdfOutput } = await import('../../services/engine/pdfEngine');
      const inputs = [];

      for (let i = 0; i < files.length; i++) {
        if (controller.signal.aborted) throw new Error('Operation cancelled');
        const { file: f, pageRange } = files[i];
        const isImage =
          f.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp)$/i.test(f.name);
        if (isImage) {
          const { convertImagesToPdf } = await import('../../services/imageToPdf');
          const converted = await convertImagesToPdf([f]);
          inputs.push({ bytes: converted.pdfBytes, name: f.name });
        } else {
          const bytes = new Uint8Array(await f.arrayBuffer());
          let pageIndices: number[] | undefined;
          if (pageRange.trim()) {
            const check = await defaultPdfEngine.check(bytes);
            if (check.pageCount > 0) {
              const { parsePageRangeExpression } = await import('../../services/pageAnalysisService');
              const parsed = parsePageRangeExpression(pageRange, check.pageCount);
              if (parsed.length > 0) pageIndices = parsed;
            }
          }
          inputs.push({ bytes, name: f.name, pageIndices });
        }
      }

      const mergedBytes = await defaultPdfEngine.merge(inputs, {
        signal: controller.signal,
        onProgress: (p) => {
          setProgressPercent(p.percent);
          setProgressStage(p.stage);
        },
      });

      setProgressPercent(96);
      setProgressStage('Verifying merged PDF...');
      const check = await verifyPdfOutput(mergedBytes);
      if (!check.ok) {
        throw new Error(check.error || 'Output verification failed.');
      }

      const outputName = buildOutputFileName(files[0].file.name, 'merged', 'pdf');
      setResult({
        bytes: mergedBytes,
        fileName: outputName,
        mimeType: 'application/pdf',
        pageCount: check.pageCount,
        summaryText: `${files.length} file${files.length === 1 ? '' : 's'} merged · ${check.pageCount} pages · ${(mergedBytes.byteLength / 1024).toFixed(1)} KB`,
      });
    } catch (err) {
      setError(classifyPdfError(err));
    } finally {
      setIsProcessing(false);
      abortRef.current = null;
    }
  };

  const handleOpenInEditor = (res: QuickFlowResult) => {
    resetEditor();
    setDocument(res.fileName, res.bytes, res.pageCount || 1);
    setActiveTool('organize');
    navigate('/editor?tool=organize');
  };

  const fileListSlot =
    files.length > 0 ? (
      <div className="rounded-lg border border-paper-300 dark:border-paper-700 bg-white dark:bg-paper-900 divide-y divide-paper-200 dark:divide-paper-800">
        {files.map((item, idx) => (
          <div key={item.id} className="flex items-center justify-between gap-2 px-3 py-2 text-xs">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <FileText className="w-4 h-4 text-accent shrink-0" />
              <span className="truncate font-semibold text-paper-900 dark:text-paper-100">
                {idx + 1}. {item.file.name}
              </span>
              <span className="text-paper-500 shrink-0">
                {(item.file.size / 1024).toFixed(0)} KB
              </span>
              {item.file.type === 'application/pdf' || item.file.name.toLowerCase().endsWith('.pdf') ? (
                <input
                  type="text"
                  value={item.pageRange}
                  onChange={(e) => updateRange(item.id, e.target.value)}
                  placeholder="All pages"
                  aria-label={`Page range for ${item.file.name}`}
                  className="w-24 px-2 py-1 rounded border border-paper-300 dark:border-paper-700 bg-paper-50 dark:bg-paper-950 text-[11px] text-paper-900 dark:text-paper-100"
                />
              ) : null}
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => moveItem(idx, -1)}
                disabled={idx === 0}
                aria-label={`Move ${item.file.name} up`}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded border border-paper-300 dark:border-paper-700 disabled:opacity-30 hover:bg-paper-100 dark:hover:bg-paper-800"
              >
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => moveItem(idx, 1)}
                disabled={idx === files.length - 1}
                aria-label={`Move ${item.file.name} down`}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded border border-paper-300 dark:border-paper-700 disabled:opacity-30 hover:bg-paper-100 dark:hover:bg-paper-800"
              >
                <ArrowDown className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => removeItem(item.id)}
                aria-label={`Remove ${item.file.name}`}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded border border-paper-300 dark:border-paper-700 text-paper-600 hover:text-red-600 hover:bg-paper-100 dark:hover:bg-paper-800"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    ) : null;

  return (
    <ToolQuickFlow
      accept="application/pdf,image/png,image/jpeg,image/webp,image/gif,image/bmp"
      multiple={true}
      dropLabel={
        files.length > 0
          ? 'Add more PDFs or images to merge'
          : 'Drop PDFs or images here to merge, or browse'
      }
      dropSublabel="Combine multiple PDFs and images in order right in your browser. Zero uploads."
      selectButtonLabel={files.length > 0 ? 'Add Files' : 'Select PDF Files'}
      processButtonLabel={`Merge ${files.length} file${files.length === 1 ? '' : 's'}`}
      canProcess={files.length >= 2}
      isProcessing={isProcessing}
      progressPercent={progressPercent}
      progressStage={progressStage}
      error={error}
      budget={budget}
      result={result}
      nextSteps={[
        { slug: 'compress-pdf', label: 'Compress PDF' },
        { slug: 'add-page-numbers', label: 'Add Page Numbers' },
        { slug: 'organize-pdf', label: 'Organize Pages' },
      ]}
      onFilesSelected={handleFilesSelected}
      onPrefetch={prefetchEngine}
      onProcess={handleProcess}
      onCancel={() => abortRef.current?.abort()}
      onReset={() => {
        setFiles([]);
        setResult(null);
        setError(null);
        setProgressPercent(0);
        setProgressStage('');
      }}
      onOpenInEditor={handleOpenInEditor}
      onResultFileNameChange={(name) =>
        setResult((prev) => (prev ? { ...prev, fileName: name } : prev))
      }
      fileListSlot={fileListSlot}
    />
  );
};
