import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileText } from 'lucide-react';
import { ToolQuickFlow, QuickFlowResult } from './ToolQuickFlow';
import { estimateOperationMemory } from '../../services/engine/memoryBudgeter';
import { classifyPdfError, PdfOperationError } from '../../services/engine/errorTaxonomy';
import { buildOutputFileName } from '../../services/engine/fileName';
import { useEditorStore } from '../../store/editorStore';
import type { FidelityReport } from '../../services/convertToPdfService';

type InputKind = 'txt' | 'md' | 'html' | 'csv' | 'docx';

export const TextToPdfQuickFlow: React.FC = () => {
  const navigate = useNavigate();
  const { setDocument, resetEditor, setActiveTool } = useEditorStore();

  const [kind, setKind] = useState<InputKind>('txt');
  const [text, setText] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [fidelity, setFidelity] = useState<FidelityReport | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progressPercent, setProgressPercent] = useState(0);
  const [progressStage, setProgressStage] = useState('');
  const [error, setError] = useState<PdfOperationError | null>(null);
  const [result, setResult] = useState<QuickFlowResult | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const budget = file ? estimateOperationMemory('convert-office', file.size) : null;

  const handleFilesSelected = async (fileList: FileList) => {
    const f = fileList[0];
    if (!f) return;
    setError(null);
    setFidelity(null);
    const lower = f.name.toLowerCase();
    if (lower.endsWith('.doc')) {
      setError(
        classifyPdfError(new Error('Legacy .doc files are not supported. Save as .docx first.'))
      );
      return;
    }
    setFile(f);
    if (lower.endsWith('.docx')) {
      setKind('docx');
    } else if (lower.endsWith('.csv')) {
      setKind('csv');
      setText(await f.text());
    } else if (lower.endsWith('.html') || lower.endsWith('.htm')) {
      setKind('html');
      setText(await f.text());
    } else if (lower.endsWith('.md')) {
      setKind('md');
      setText(await f.text());
    } else {
      setKind('txt');
      setText(await f.text());
    }
  };

  const handleProcess = async () => {
    setError(null);
    setFidelity(null);
    setIsProcessing(true);
    setProgressPercent(25);
    setProgressStage('Converting locally to PDF...');

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const svc = await import('../../services/convertToPdfService');
      const { verifyPdfOutput } = await import('../../services/engine/pdfEngine');

      let out;
      if (kind === 'docx') {
        if (!file) throw new Error('Select a .docx file to convert.');
        out = await svc.convertDocxToPdf(new Uint8Array(await file.arrayBuffer()));
      } else if (kind === 'csv') {
        out = await svc.convertCsvToPdf(text, { title: file?.name });
      } else if (kind === 'html') {
        out = await svc.convertHtmlToPdf(text);
      } else if (kind === 'md') {
        out = await svc.convertMarkdownToPdf(text);
      } else {
        out = await svc.convertTextToPdf(text);
      }

      const verified = await verifyPdfOutput(out.bytes);
      if (!verified.ok) throw new Error(verified.error || 'Verification failed.');
      setFidelity(out.fidelity);

      setResult({
        bytes: out.bytes,
        fileName: buildOutputFileName(file?.name || `document.${kind}`, 'converted', 'pdf'),
        mimeType: 'application/pdf',
        pageCount: verified.pageCount,
        summaryText: `${out.fidelity.mode === 'basic' ? 'Basic fidelity · ' : ''}${verified.pageCount} page(s) · ${(out.bytes.byteLength / 1024).toFixed(1)} KB`,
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

  const optionsSlot = (
    <div className="space-y-2.5 text-xs">
      <div className="grid grid-cols-5 gap-1">
        {(
          [
            { id: 'txt', label: 'Text' },
            { id: 'md', label: 'Markdown' },
            { id: 'html', label: 'HTML' },
            { id: 'csv', label: 'CSV' },
            { id: 'docx', label: 'Word' },
          ] as const
        ).map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setKind(m.id)}
            className={`min-h-[34px] px-2 py-1 rounded border font-semibold ${
              kind === m.id
                ? 'bg-accent text-white border-accent'
                : 'border-paper-300 dark:border-paper-700 text-paper-800 dark:text-paper-200'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      {file && (
        <div className="flex items-center gap-2 px-3 py-2 rounded border border-paper-300 dark:border-paper-700 bg-white dark:bg-paper-900">
          <FileText className="w-4 h-4 text-accent shrink-0" />
          <span className="truncate font-semibold">{file.name}</span>
          <span className="text-paper-500 shrink-0">{(file.size / 1024).toFixed(1)} KB</span>
        </div>
      )}

      {kind !== 'docx' && (
        <textarea
          rows={5}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={`Paste ${kind.toUpperCase()} content here, or drop a file above...`}
          className="w-full p-2.5 rounded border border-paper-300 dark:border-paper-700 bg-white dark:bg-paper-950 text-paper-900 dark:text-paper-100"
        />
      )}

      {fidelity && (
        <div className="p-2.5 rounded border border-paper-300 dark:border-paper-700 bg-paper-100 dark:bg-paper-900 space-y-1">
          <p className="font-semibold">{fidelity.summary}</p>
          {fidelity.unsupportedElements.length > 0 && (
            <p className="text-paper-600 dark:text-paper-400">
              Not converted: {fidelity.unsupportedElements.join(', ')}.
            </p>
          )}
        </div>
      )}
    </div>
  );

  return (
    <ToolQuickFlow
      accept=".txt,.md,.html,.htm,.csv,.docx"
      multiple={false}
      dropLabel="Drop a text, Markdown, HTML, CSV, or .docx file"
      dropSublabel="Local conversion with selectable text and a fidelity report. Scripts and external requests are blocked."
      selectButtonLabel="Select Document"
      processButtonLabel="Convert to PDF"
      canProcess={kind === 'docx' ? Boolean(file) : text.trim().length > 0}
      isProcessing={isProcessing}
      progressPercent={progressPercent}
      progressStage={progressStage}
      error={error}
      budget={budget}
      result={result}
      nextSteps={[
        { slug: 'compress-pdf', label: 'Compress PDF' },
        { slug: 'add-page-numbers', label: 'Add Page Numbers' },
        { slug: 'sign-pdf', label: 'Sign PDF' },
      ]}
      onFilesSelected={handleFilesSelected}
      onPrefetch={() => {
        void import('../../services/convertToPdfService');
      }}
      onProcess={handleProcess}
      onCancel={() => abortRef.current?.abort()}
      onReset={() => {
        setFile(null);
        setText('');
        setFidelity(null);
        setResult(null);
        setError(null);
      }}
      onOpenInEditor={handleOpenInEditor}
      onResultFileNameChange={(name) =>
        setResult((prev) => (prev ? { ...prev, fileName: name } : prev))
      }
      optionsSlot={optionsSlot}
    />
  );
};
