import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileText, Trash2 } from 'lucide-react';
import { ToolQuickFlow, QuickFlowResult } from './ToolQuickFlow';
import { estimateOperationMemory } from '../../services/engine/memoryBudgeter';
import { classifyPdfError, PdfOperationError } from '../../services/engine/errorTaxonomy';
import { buildOutputFileName } from '../../services/engine/fileName';
import { useEditorStore } from '../../store/editorStore';

type CompressLevel = 'low' | 'recommended' | 'extreme';

const LEVEL_CONFIG: Record<CompressLevel, { label: string; maxDim: number; quality: number; desc: string }> = {
  low: { label: 'Low', maxDim: 2000, quality: 0.88, desc: 'Highest image quality, gentle size reduction.' },
  recommended: { label: 'Recommended', maxDim: 1400, quality: 0.76, desc: 'Balanced sharpness and smaller size.' },
  extreme: { label: 'Extreme', maxDim: 960, quality: 0.56, desc: 'Smallest file size; softens high-res photos.' },
};

export const CompressQuickFlow: React.FC = () => {
  const navigate = useNavigate();
  const { setDocument, resetEditor, setActiveTool } = useEditorStore();

  const [files, setFiles] = useState<File[]>([]);
  const [level, setLevel] = useState<CompressLevel>('recommended');
  const [isProcessing, setIsProcessing] = useState(false);
  const [progressPercent, setProgressPercent] = useState(0);
  const [progressStage, setProgressStage] = useState('');
  const [error, setError] = useState<PdfOperationError | null>(null);
  const [result, setResult] = useState<QuickFlowResult | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const totalBytes = files.reduce((s, f) => s + f.size, 0);
  const budget = files.length > 0 ? estimateOperationMemory('compress', totalBytes) : null;

  const handleFilesSelected = (fileList: FileList) => {
    setError(null);
    setFiles((prev) => [...prev, ...Array.from(fileList)]);
  };

  const handleProcess = async () => {
    if (!files.length) return;
    setError(null);
    setIsProcessing(true);
    setProgressPercent(10);
    setProgressStage('Optimizing PDF locally...');

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const cfg = LEVEL_CONFIG[level];
      const { pdfWorkerClient } = await import('../../services/pdfWorkerClient');
      const { PDFDocument } = await import('pdf-lib');
      const { verifyPdfOutput } = await import('../../services/engine/pdfEngine');

      const outputs: { name: string; bytes: Uint8Array; origSize: number; pageCount: number }[] = [];

      for (let i = 0; i < files.length; i++) {
        if (controller.signal.aborted) throw new Error('Operation cancelled');
        const f = files[i];
        const origBytes = new Uint8Array(await f.arrayBuffer());
        setProgressPercent(Math.round(((i + 0.2) / files.length) * 85));
        setProgressStage(`Compressing ${f.name} (${i + 1} of ${files.length})...`);

        const outBytes = await pdfWorkerClient.optimizePdf(origBytes, {
          recompressImages: true,
          maxDim: cfg.maxDim,
          quality: cfg.quality,
          signal: controller.signal,
          onProgress: (pct, msg) => {
            setProgressPercent(Math.min(90, Math.round(((i + pct / 100) / files.length) * 85)));
            setProgressStage(msg);
          },
          fallback: async () => {
            const doc = await PDFDocument.load(origBytes, { ignoreEncryption: true, updateMetadata: false });
            return doc.save({ useObjectStreams: true });
          },
        });

        const finalBytes = outBytes.byteLength <= origBytes.byteLength ? outBytes : origBytes;
        const verified = await verifyPdfOutput(finalBytes);
        if (!verified.ok) throw new Error(verified.error || 'Verification failed.');

        outputs.push({
          name: buildOutputFileName(f.name, 'compressed', 'pdf'),
          bytes: finalBytes,
          origSize: origBytes.byteLength,
          pageCount: verified.pageCount,
        });
      }

      if (outputs.length === 1) {
        const single = outputs[0];
        const pct = Math.max(0, Math.round((1 - single.bytes.byteLength / Math.max(1, single.origSize)) * 100));
        setResult({
          bytes: single.bytes,
          fileName: single.name,
          mimeType: 'application/pdf',
          pageCount: single.pageCount,
          summaryText: `${(single.origSize / 1024).toFixed(1)} KB → ${(single.bytes.byteLength / 1024).toFixed(1)} KB (${pct}% saved)`,
        });
      } else {
        const JSZip = (await import('jszip')).default;
        const zip = new JSZip();
        let totalOut = 0;
        for (const item of outputs) {
          zip.file(item.name, item.bytes);
          totalOut += item.bytes.byteLength;
        }
        const zipBytes = await zip.generateAsync({ type: 'uint8array' });
        const pct = Math.max(0, Math.round((1 - totalOut / Math.max(1, totalBytes)) * 100));
        setResult({
          bytes: zipBytes,
          fileName: buildOutputFileName(files[0].name, 'compressed-batch', 'zip'),
          mimeType: 'application/zip',
          summaryText: `${outputs.length} files compressed (${pct}% total savings) · ${(zipBytes.byteLength / 1024).toFixed(1)} KB ZIP`,
        });
      }
    } catch (err) {
      setError(classifyPdfError(err));
    } finally {
      setIsProcessing(false);
      abortRef.current = null;
    }
  };

  const handleOpenInEditor = (res: QuickFlowResult) => {
    if (res.mimeType === 'application/zip') {
      navigate('/editor?tool=compress');
      return;
    }
    resetEditor();
    setDocument(res.fileName, res.bytes, res.pageCount || 1);
    setActiveTool('compress');
    navigate('/editor?tool=compress');
  };

  const fileListSlot =
    files.length > 0 ? (
      <div className="rounded-lg border border-paper-300 dark:border-paper-700 bg-white dark:bg-paper-900 divide-y divide-paper-200 dark:divide-paper-800">
        {files.map((f, idx) => (
          <div key={`${f.name}_${idx}`} className="flex items-center justify-between gap-2 px-3 py-2 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <FileText className="w-4 h-4 text-accent shrink-0" />
              <span className="truncate font-semibold text-paper-900 dark:text-paper-100">{f.name}</span>
              <span className="text-paper-500 shrink-0">{(f.size / 1024).toFixed(0)} KB</span>
            </div>
            <button
              type="button"
              onClick={() => setFiles((prev) => prev.filter((_, i) => i !== idx))}
              aria-label={`Remove ${f.name}`}
              className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded border border-paper-300 dark:border-paper-700 text-paper-600 hover:text-red-600"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    ) : null;

  const optionsSlot = files.length > 0 ? (
    <div className="p-3 rounded-lg border border-paper-300 dark:border-paper-700 bg-white dark:bg-paper-900 space-y-2 text-xs">
      <div className="grid grid-cols-3 gap-1.5">
        {(['low', 'recommended', 'extreme'] as const).map((lv) => (
          <button
            key={lv}
            type="button"
            onClick={() => setLevel(lv)}
            className={`min-h-[36px] px-2 py-1 rounded border font-semibold ${
              level === lv
                ? 'bg-accent text-white border-accent'
                : 'border-paper-300 dark:border-paper-700 text-paper-800 dark:text-paper-200'
            }`}
          >
            {LEVEL_CONFIG[lv].label}
          </button>
        ))}
      </div>
      <p className="text-[11px] text-paper-500">
        {LEVEL_CONFIG[level].desc} Text stays crisp and selectable unless you explicitly flatten in the editor.
      </p>
    </div>
  ) : null;

  return (
    <ToolQuickFlow
      accept="application/pdf"
      multiple={true}
      dropLabel={files.length > 0 ? 'Add more PDFs to compress' : 'Drop PDFs here to compress, or browse'}
      dropSublabel="Shrink embedded images and object streams locally. Batch multiple PDFs into one ZIP."
      selectButtonLabel={files.length > 0 ? 'Add PDFs' : 'Select PDF File'}
      processButtonLabel={`Compress ${files.length} file${files.length === 1 ? '' : 's'}`}
      canProcess={files.length > 0}
      isProcessing={isProcessing}
      progressPercent={progressPercent}
      progressStage={progressStage}
      error={error}
      budget={budget}
      result={result}
      nextSteps={[
        { slug: 'merge-pdf', label: 'Merge PDFs' },
        { slug: 'split-pdf', label: 'Split PDF' },
        { slug: 'protect-pdf', label: 'Protect PDF' },
      ]}
      onFilesSelected={handleFilesSelected}
      onPrefetch={() => {
        void import('../../services/pdfWorkerClient');
      }}
      onProcess={handleProcess}
      onCancel={() => abortRef.current?.abort()}
      onReset={() => {
        setFiles([]);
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
