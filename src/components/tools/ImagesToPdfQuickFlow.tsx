import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowUp, ArrowDown, Trash2, Image as ImageIcon } from 'lucide-react';
import { ToolQuickFlow, QuickFlowResult } from './ToolQuickFlow';
import { estimateOperationMemory } from '../../services/engine/memoryBudgeter';
import { classifyPdfError, PdfOperationError } from '../../services/engine/errorTaxonomy';
import { buildOutputFileName } from '../../services/engine/fileName';
import { useEditorStore } from '../../store/editorStore';

interface QueuedImage {
  id: string;
  file: File;
}

export const ImagesToPdfQuickFlow: React.FC = () => {
  const navigate = useNavigate();
  const { setDocument, resetEditor, setActiveTool } = useEditorStore();

  const [images, setImages] = useState<QueuedImage[]>([]);
  const [pageSize, setPageSize] = useState<'fit' | 'a4' | 'letter'>('fit');
  const [margin, setMargin] = useState<number>(0);
  const [outputMode, setOutputMode] = useState<'single' | 'zip'>('single');
  const [quality, setQuality] = useState<number>(0.85);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progressPercent, setProgressPercent] = useState(0);
  const [progressStage, setProgressStage] = useState('');
  const [error, setError] = useState<PdfOperationError | null>(null);
  const [result, setResult] = useState<QuickFlowResult | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const totalBytes = images.reduce((s, i) => s + i.file.size, 0);
  const budget = images.length > 0 ? estimateOperationMemory('convert-image', totalBytes) : null;

  const handleFilesSelected = (fileList: FileList) => {
    setError(null);
    const added = Array.from(fileList).map((file, idx) => ({
      id: `${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
      file,
    }));
    setImages((prev) => [...prev, ...added]);
  };

  const moveItem = (index: number, delta: number) => {
    setImages((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  const handleProcess = async () => {
    if (!images.length) return;
    setError(null);
    setIsProcessing(true);
    setProgressPercent(15);
    setProgressStage('Converting images locally...');

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const { convertImagesToPdf } = await import('../../services/imageToPdf');
      if (outputMode === 'zip' && images.length > 1) {
        const JSZip = (await import('jszip')).default;
        const zip = new JSZip();
        for (let i = 0; i < images.length; i++) {
          if (controller.signal.aborted) throw new Error('Operation cancelled');
          setProgressPercent(Math.round((i / images.length) * 85));
          const converted = await convertImagesToPdf([images[i].file], {
            pageSize,
            margin,
            jpegQuality: quality,
          });
          zip.file(buildOutputFileName(images[i].file.name, 'converted', 'pdf'), converted.pdfBytes);
        }
        const zipBytes = await zip.generateAsync({ type: 'uint8array' });
        setResult({
          bytes: zipBytes,
          fileName: buildOutputFileName(images[0].file.name, 'images-pdf', 'zip'),
          mimeType: 'application/zip',
          summaryText: `${images.length} separate PDF files bundled in ZIP · ${(zipBytes.byteLength / 1024).toFixed(1)} KB`,
        });
      } else {
        const converted = await convertImagesToPdf(
          images.map((item) => item.file),
          { pageSize, margin, jpegQuality: quality }
        );
        setResult({
          bytes: converted.pdfBytes,
          fileName: buildOutputFileName(images[0].file.name, 'images', 'pdf'),
          mimeType: 'application/pdf',
          pageCount: converted.pageCount,
          summaryText: `${converted.pageCount} page(s) created · ${(converted.pdfBytes.byteLength / 1024).toFixed(1)} KB`,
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
      navigate('/editor?tool=organize');
      return;
    }
    resetEditor();
    setDocument(res.fileName, res.bytes, res.pageCount || 1);
    setActiveTool('organize');
    navigate('/editor?tool=organize');
  };

  const fileListSlot =
    images.length > 0 ? (
      <div className="rounded-lg border border-paper-300 dark:border-paper-700 bg-white dark:bg-paper-900 divide-y divide-paper-200 dark:divide-paper-800">
        {images.map((item, idx) => (
          <div key={item.id} className="flex items-center justify-between gap-2 px-3 py-2 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <ImageIcon className="w-4 h-4 text-accent shrink-0" />
              <span className="truncate font-semibold text-paper-900 dark:text-paper-100">
                {idx + 1}. {item.file.name}
              </span>
              <span className="text-paper-500 shrink-0">{(item.file.size / 1024).toFixed(0)} KB</span>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => moveItem(idx, -1)}
                disabled={idx === 0}
                aria-label={`Move ${item.file.name} up`}
                className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded border border-paper-300 dark:border-paper-700 disabled:opacity-30"
              >
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => moveItem(idx, 1)}
                disabled={idx === images.length - 1}
                aria-label={`Move ${item.file.name} down`}
                className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded border border-paper-300 dark:border-paper-700 disabled:opacity-30"
              >
                <ArrowDown className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setImages((prev) => prev.filter((x) => x.id !== item.id))}
                aria-label={`Remove ${item.file.name}`}
                className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded border border-paper-300 dark:border-paper-700 text-paper-600 hover:text-red-600"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    ) : null;

  const optionsSlot = images.length > 0 ? (
    <div className="p-3 rounded-lg border border-paper-300 dark:border-paper-700 bg-white dark:bg-paper-900 space-y-2 text-xs">
      <div className="grid grid-cols-3 gap-1">
        {(['fit', 'a4', 'letter'] as const).map((sz) => (
          <button
            key={sz}
            type="button"
            onClick={() => setPageSize(sz)}
            className={`min-h-[34px] px-2 py-1 rounded border font-semibold ${
              pageSize === sz
                ? 'bg-accent text-white border-accent'
                : 'border-paper-300 dark:border-paper-700 text-paper-800 dark:text-paper-200'
            }`}
          >
            {sz === 'fit' ? 'Fit image' : sz.toUpperCase()}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-1.5">
          <span className="text-paper-600 dark:text-paper-400">Margin (pt)</span>
          <input
            type="number"
            min={0}
            max={72}
            value={margin}
            onChange={(e) => setMargin(Math.max(0, Math.min(72, Number(e.target.value) || 0)))}
            className="w-16 px-2 py-1 rounded border border-paper-300 dark:border-paper-700 bg-paper-50 dark:bg-paper-950"
          />
        </label>
        <label className="flex items-center gap-1.5">
          <span className="text-paper-600 dark:text-paper-400">Quality</span>
          <input
            type="number"
            min={0.3}
            max={1}
            step={0.05}
            value={quality}
            onChange={(e) => setQuality(Math.max(0.3, Math.min(1, Number(e.target.value) || 0.85)))}
            className="w-16 px-2 py-1 rounded border border-paper-300 dark:border-paper-700 bg-paper-50 dark:bg-paper-950"
          />
        </label>
        {images.length > 1 && (
          <button
            type="button"
            onClick={() => setOutputMode(outputMode === 'single' ? 'zip' : 'single')}
            className="px-2.5 py-1 rounded border border-paper-300 dark:border-paper-700 font-semibold"
          >
            {outputMode === 'single' ? 'One PDF' : 'Separate PDFs (ZIP)'}
          </button>
        )}
      </div>
      <p className="text-[11px] text-paper-500">
        Supports JPG, PNG, WebP, GIF (first frame), and BMP. HEIC works only where your browser decodes it natively.
      </p>
    </div>
  ) : null;

  return (
    <ToolQuickFlow
      accept="image/jpeg,image/png,image/webp,image/gif,image/bmp"
      multiple={true}
      dropLabel={images.length > 0 ? 'Add more images' : 'Drop images here to convert to PDF'}
      dropSublabel="JPG, PNG, WebP, GIF, and BMP converted locally with no EXIF location data carried over."
      selectButtonLabel={images.length > 0 ? 'Add Images' : 'Select Images'}
      processButtonLabel={`Convert ${images.length} image${images.length === 1 ? '' : 's'} to PDF`}
      canProcess={images.length > 0}
      isProcessing={isProcessing}
      progressPercent={progressPercent}
      progressStage={progressStage}
      error={error}
      budget={budget}
      result={result}
      nextSteps={[
        { slug: 'compress-pdf', label: 'Compress PDF' },
        { slug: 'merge-pdf', label: 'Merge PDFs' },
        { slug: 'rotate-pdf', label: 'Rotate Pages' },
      ]}
      onFilesSelected={handleFilesSelected}
      onPrefetch={() => {
        void import('../../services/imageToPdf');
      }}
      onProcess={handleProcess}
      onCancel={() => abortRef.current?.abort()}
      onReset={() => {
        setImages([]);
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
