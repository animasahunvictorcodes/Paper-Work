import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileText } from 'lucide-react';
import { ToolQuickFlow, QuickFlowResult } from './ToolQuickFlow';
import { estimateOperationMemory } from '../../services/engine/memoryBudgeter';
import { classifyPdfError, PdfOperationError } from '../../services/engine/errorTaxonomy';
import { buildOutputFileName } from '../../services/engine/fileName';
import { useEditorStore } from '../../store/editorStore';

export const PdfToImageQuickFlow: React.FC = () => {
  const navigate = useNavigate();
  const { setDocument, resetEditor, setActiveTool } = useEditorStore();

  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [format, setFormat] = useState<'png' | 'jpeg'>('png');
  const [dpi, setDpi] = useState<72 | 150 | 300>(150);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progressPercent, setProgressPercent] = useState(0);
  const [progressStage, setProgressStage] = useState('');
  const [error, setError] = useState<PdfOperationError | null>(null);
  const [result, setResult] = useState<QuickFlowResult | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const budget = file ? estimateOperationMemory('convert-image', file.size) : null;

  const handleFilesSelected = async (fileList: FileList) => {
    const f = fileList[0];
    if (!f) return;
    setError(null);
    setFile(f);
    try {
      const { pdfRenderer } = await import('../../services/pdfRenderer');
      const doc = await pdfRenderer.loadDocument(new Uint8Array(await f.arrayBuffer()));
      setPageCount(doc.numPages);
    } catch (err) {
      setError(classifyPdfError(err));
    }
  };

  const handleProcess = async () => {
    if (!file) return;
    setError(null);
    setIsProcessing(true);
    setProgressPercent(10);
    setProgressStage('Rendering PDF pages locally...');

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const { pdfRenderer } = await import('../../services/pdfRenderer');
      const doc = await pdfRenderer.loadDocument(bytes);
      const scale = dpi / 72;
      const mime = format === 'png' ? 'image/png' : 'image/jpeg';
      const ext = format === 'png' ? 'png' : 'jpg';
      const images: { name: string; bytes: Uint8Array }[] = [];

      for (let i = 1; i <= doc.numPages; i++) {
        if (controller.signal.aborted) throw new Error('Operation cancelled');
        setProgressPercent(Math.round(((i - 1) / doc.numPages) * 85));
        setProgressStage(`Rendering page ${i} of ${doc.numPages} at ${dpi} DPI...`);

        const canvas = document.createElement('canvas');
        await pdfRenderer.renderPageToCanvas(doc, i, canvas, scale, 0);
        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve, mime, format === 'jpeg' ? 0.9 : undefined)
        );
        canvas.width = 0;
        canvas.height = 0;
        if (!blob) throw new Error(`Could not encode page ${i} as ${ext.toUpperCase()}.`);
        images.push({
          name: `${file.name.replace(/\.pdf$/i, '')}-page-${i}.${ext}`,
          bytes: new Uint8Array(await blob.arrayBuffer()),
        });
      }

      if (images.length === 1) {
        setResult({
          bytes: images[0].bytes,
          fileName: images[0].name,
          mimeType: mime,
          summaryText: `1 ${ext.toUpperCase()} image at ${dpi} DPI · ${(images[0].bytes.byteLength / 1024).toFixed(1)} KB`,
        });
      } else {
        setProgressPercent(92);
        setProgressStage('Packaging images into ZIP...');
        const JSZip = (await import('jszip')).default;
        const zip = new JSZip();
        images.forEach((img) => zip.file(img.name, img.bytes));
        const zipBytes = await zip.generateAsync({ type: 'uint8array' });
        setResult({
          bytes: zipBytes,
          fileName: buildOutputFileName(file.name, `${ext}-${dpi}dpi`, 'zip'),
          mimeType: 'application/zip',
          summaryText: `${images.length} ${ext.toUpperCase()} images in ZIP · ${(zipBytes.byteLength / 1024).toFixed(1)} KB`,
        });
      }
    } catch (err) {
      setError(classifyPdfError(err));
    } finally {
      setIsProcessing(false);
      abortRef.current = null;
    }
  };

  const handleOpenInEditor = async () => {
    if (!file) return;
    const bytes = new Uint8Array(await file.arrayBuffer());
    resetEditor();
    setDocument(file.name, bytes, pageCount || 1);
    setActiveTool('convert');
    navigate('/editor?tool=convert&mode=to-image');
  };

  const optionsSlot = file ? (
    <div className="p-3 rounded-lg border border-paper-300 dark:border-paper-700 bg-white dark:bg-paper-900 space-y-2 text-xs">
      <div className="grid grid-cols-2 gap-1.5">
        {(['png', 'jpeg'] as const).map((fmt) => (
          <button
            key={fmt}
            type="button"
            onClick={() => setFormat(fmt)}
            className={`min-h-[34px] px-2 py-1 rounded border font-semibold ${
              format === fmt
                ? 'bg-accent text-white border-accent'
                : 'border-paper-300 dark:border-paper-700'
            }`}
          >
            {fmt === 'png' ? 'PNG' : 'JPG'}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-3 gap-1.5">
        {([72, 150, 300] as const).map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => setDpi(d)}
            className={`min-h-[34px] px-2 py-1 rounded border font-semibold ${
              dpi === d
                ? 'bg-accent text-white border-accent'
                : 'border-paper-300 dark:border-paper-700'
            }`}
          >
            {d} DPI
          </button>
        ))}
      </div>
    </div>
  ) : null;

  return (
    <ToolQuickFlow
      accept="application/pdf"
      multiple={false}
      dropLabel={file ? 'Replace PDF to convert' : 'Drop a PDF here to export images'}
      dropSublabel="Export pages as PNG or JPG at 72, 150, or 300 DPI locally (ZIP for multi-page)."
      selectButtonLabel={file ? 'Choose Different PDF' : 'Select PDF File'}
      processButtonLabel="Convert to Images"
      canProcess={Boolean(file)}
      isProcessing={isProcessing}
      progressPercent={progressPercent}
      progressStage={progressStage}
      error={error}
      budget={budget}
      result={result}
      nextSteps={[
        { slug: 'image-to-pdf', label: 'Images to PDF' },
        { slug: 'compress-pdf', label: 'Compress PDF' },
        { slug: 'pdf-to-text', label: 'PDF to Text' },
      ]}
      onFilesSelected={handleFilesSelected}
      onPrefetch={() => {
        void import('../../services/pdfRenderer');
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
      fileListSlot={
        file ? (
          <div className="flex items-center gap-2 px-3 py-2 rounded-lg border border-paper-300 dark:border-paper-700 bg-white dark:bg-paper-900 text-xs">
            <FileText className="w-4 h-4 text-accent shrink-0" />
            <span className="truncate font-semibold">{file.name}</span>
            <span className="text-paper-500 shrink-0">
              {pageCount > 0 ? `${pageCount} pages · ` : ''}{(file.size / 1024).toFixed(0)} KB
            </span>
          </div>
        ) : null
      }
      optionsSlot={optionsSlot}
    />
  );
};
