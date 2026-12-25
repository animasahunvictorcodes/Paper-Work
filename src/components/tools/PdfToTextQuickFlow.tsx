import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileText } from 'lucide-react';
import { ToolQuickFlow, QuickFlowResult } from './ToolQuickFlow';
import { estimateOperationMemory } from '../../services/engine/memoryBudgeter';
import { classifyPdfError, PdfOperationError } from '../../services/engine/errorTaxonomy';
import { buildOutputFileName } from '../../services/engine/fileName';
import { useEditorStore } from '../../store/editorStore';

type ExportFormat = 'txt' | 'md' | 'html' | 'docx' | 'csv';

export const PdfToTextQuickFlow: React.FC = () => {
  const navigate = useNavigate();
  const { setDocument, resetEditor, setActiveTool } = useEditorStore();

  const [file, setFile] = useState<File | null>(null);
  const [format, setFormat] = useState<ExportFormat>('txt');
  const [scannedWarning, setScannedWarning] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progressPercent, setProgressPercent] = useState(0);
  const [progressStage, setProgressStage] = useState('');
  const [error, setError] = useState<PdfOperationError | null>(null);
  const [result, setResult] = useState<QuickFlowResult | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const budget = file ? estimateOperationMemory('extract', file.size) : null;

  const handleFilesSelected = (fileList: FileList) => {
    const f = fileList[0];
    if (!f) return;
    setError(null);
    setScannedWarning(null);
    setFile(f);
  };

  const handleProcess = async () => {
    if (!file) return;
    setError(null);
    setScannedWarning(null);
    setIsProcessing(true);
    setProgressPercent(15);
    setProgressStage('Extracting reading-order text...');

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const { pdfRenderer } = await import('../../services/pdfRenderer');
      const fromSvc = await import('../../services/convertFromPdfService');
      const doc = await pdfRenderer.loadDocument(bytes);
      const pages = [];

      for (let i = 1; i <= doc.numPages; i++) {
        if (controller.signal.aborted) throw new Error('Operation cancelled');
        setProgressPercent(Math.round(((i - 1) / doc.numPages) * 80));
        const textItems = await pdfRenderer.extractTextLayer(doc, i, 1.0, 0);
        pages.push({ pageNumber: i, lines: textItems });
      }

      const scanned = fromSvc.detectScannedPages(pages);
      if (scanned.length > 0) {
        setScannedWarning(
          `Pages ${scanned.slice(0, 6).join(', ')}${scanned.length > 6 ? '...' : ''} appear scanned (little or no selectable text). Open in editor to run OCR first.`
        );
      }

      let outBytes: Uint8Array;
      let mime = 'text/plain;charset=utf-8';
      let ext = 'txt';
      const encoder = new TextEncoder();

      if (format === 'docx') {
        const { generateDocxBytes } = await import('../../services/docxExporter');
        outBytes = await generateDocxBytes(file.name.replace(/\.pdf$/i, ''), pages);
        mime = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
        ext = 'docx';
      } else if (format === 'csv') {
        const { buildColumnAlignedCsv } = await import('../../services/docxExporter');
        outBytes = encoder.encode(buildColumnAlignedCsv(pages.map((p) => p.lines)));
        mime = 'text/csv;charset=utf-8';
        ext = 'csv';
      } else if (format === 'md') {
        outBytes = encoder.encode(fromSvc.formatPagesAsMarkdown(pages));
        mime = 'text/markdown;charset=utf-8';
        ext = 'md';
      } else if (format === 'html') {
        outBytes = encoder.encode(fromSvc.formatPagesAsHtml(file.name.replace(/\.pdf$/i, ''), pages));
        mime = 'text/html;charset=utf-8';
        ext = 'html';
      } else {
        outBytes = encoder.encode(fromSvc.formatPagesAsPlainText(pages));
      }

      setResult({
        bytes: outBytes,
        fileName: buildOutputFileName(file.name, 'extracted', ext),
        mimeType: mime,
        pageCount: pages.length,
        summaryText: `${pages.length} page(s) exported as .${ext.toUpperCase()} · ${(outBytes.byteLength / 1024).toFixed(1)} KB`,
      });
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
    setDocument(file.name, bytes, 1);
    setActiveTool('convert');
    navigate('/editor?tool=convert&mode=text');
  };

  const optionsSlot = file ? (
    <div className="p-3 rounded-lg border border-paper-300 dark:border-paper-700 bg-white dark:bg-paper-900 space-y-2 text-xs">
      <div className="grid grid-cols-5 gap-1">
        {(
          [
            { id: 'txt', label: 'TXT' },
            { id: 'md', label: 'MD' },
            { id: 'html', label: 'HTML' },
            { id: 'docx', label: 'DOCX' },
            { id: 'csv', label: 'CSV' },
          ] as const
        ).map((fmt) => (
          <button
            key={fmt.id}
            type="button"
            onClick={() => setFormat(fmt.id)}
            className={`min-h-[34px] px-2 py-1 rounded border font-semibold ${
              format === fmt.id
                ? 'bg-accent text-white border-accent'
                : 'border-paper-300 dark:border-paper-700'
            }`}
          >
            {fmt.label}
          </button>
        ))}
      </div>
      {(format === 'docx' || format === 'csv') && (
        <p className="text-[11px] text-paper-500">
          Basic fidelity: layout and column spacing may differ from the original PDF.
        </p>
      )}
      {scannedWarning && (
        <p className="text-[11px] text-amber-800 dark:text-amber-300 font-semibold">
          {scannedWarning}
        </p>
      )}
    </div>
  ) : null;

  return (
    <ToolQuickFlow
      accept="application/pdf"
      multiple={false}
      dropLabel={file ? 'Replace PDF' : 'Drop a PDF here to extract text, Markdown, HTML, DOCX, or CSV'}
      dropSublabel="Reading-order extraction runs entirely locally. Zero uploads."
      selectButtonLabel={file ? 'Choose Different PDF' : 'Select PDF File'}
      processButtonLabel={`Export as .${format.toUpperCase()}`}
      canProcess={Boolean(file)}
      isProcessing={isProcessing}
      progressPercent={progressPercent}
      progressStage={progressStage}
      error={error}
      budget={budget}
      result={result}
      nextSteps={[
        { slug: 'pdf-to-image', label: 'PDF to Image' },
        { slug: 'txt-to-pdf', label: 'Text/Word to PDF' },
        { slug: 'compress-pdf', label: 'Compress PDF' },
      ]}
      onFilesSelected={handleFilesSelected}
      onPrefetch={() => {
        void import('../../services/convertFromPdfService');
      }}
      onProcess={handleProcess}
      onCancel={() => abortRef.current?.abort()}
      onReset={() => {
        setFile(null);
        setScannedWarning(null);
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
            <span className="text-paper-500 shrink-0">{(file.size / 1024).toFixed(0)} KB</span>
          </div>
        ) : null
      }
      optionsSlot={optionsSlot}
    />
  );
};
