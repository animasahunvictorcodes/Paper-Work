import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileText } from 'lucide-react';
import { ToolQuickFlow, QuickFlowResult } from './ToolQuickFlow';
import { estimateOperationMemory } from '../../services/engine/memoryBudgeter';
import { classifyPdfError, PdfOperationError } from '../../services/engine/errorTaxonomy';
import { buildOutputFileName } from '../../services/engine/fileName';
import { resolveSelectedPageIndices } from './OrganizeQuickFlows';
import { useEditorStore } from '../../store/editorStore';

export const WatermarkQuickFlow: React.FC = () => {
  const navigate = useNavigate();
  const { setDocument, resetEditor, setActiveTool } = useEditorStore();

  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [text, setText] = useState('CONFIDENTIAL');
  const [opacity, setOpacity] = useState(0.22);
  const [rotation, setRotation] = useState(-45);
  const [fontSize, setFontSize] = useState(48);
  const [preset, setPreset] = useState<'all' | 'odd' | 'even' | 'range'>('all');
  const [rangeStr, setRangeStr] = useState('1');
  const [isProcessing, setIsProcessing] = useState(false);
  const [progressPercent, setProgressPercent] = useState(0);
  const [progressStage, setProgressStage] = useState('');
  const [error, setError] = useState<PdfOperationError | null>(null);
  const [result, setResult] = useState<QuickFlowResult | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const budget = file ? estimateOperationMemory('flatten', file.size) : null;

  const handleFilesSelected = async (fileList: FileList) => {
    const f = fileList[0];
    if (!f) return;
    setError(null);
    setFile(f);
    try {
      const { defaultPdfEngine } = await import('../../services/engine/pdfEngine');
      const check = await defaultPdfEngine.check(new Uint8Array(await f.arrayBuffer()));
      setPageCount(check.pageCount);
    } catch (err) {
      setError(classifyPdfError(err));
    }
  };

  const handleProcess = async () => {
    if (!file || !text.trim()) return;
    setError(null);
    setIsProcessing(true);
    setProgressPercent(20);
    setProgressStage('Applying watermark locally...');

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const { PDFDocument, StandardFonts, degrees, rgb } = await import('pdf-lib');
      const { verifyPdfOutput } = await import('../../services/engine/pdfEngine');

      const doc = await PDFDocument.load(bytes, { updateMetadata: false });
      const font = await doc.embedFont(StandardFonts.HelveticaBold);
      const targets = new Set(resolveSelectedPageIndices(preset, doc.getPageCount(), rangeStr));
      const label = text.trim();

      doc.getPages().forEach((page, idx) => {
        if (!targets.has(idx)) return;
        const { width, height } = page.getSize();
        const tw = font.widthOfTextAtSize(label, fontSize);
        page.drawText(label, {
          x: Math.max(12, (width - tw * Math.cos((rotation * Math.PI) / 180)) / 2),
          y: height / 2,
          size: fontSize,
          font,
          color: rgb(0.45, 0.45, 0.48),
          opacity,
          rotate: degrees(rotation),
        });
      });

      const outBytes = await doc.save({ useObjectStreams: true });
      const verified = await verifyPdfOutput(outBytes, doc.getPageCount());
      if (!verified.ok) throw new Error(verified.error || 'Verification failed.');

      setResult({
        bytes: outBytes,
        fileName: buildOutputFileName(file.name, 'watermarked', 'pdf'),
        mimeType: 'application/pdf',
        pageCount: verified.pageCount,
        summaryText: `Watermark applied to ${targets.size} page(s) · ${(outBytes.byteLength / 1024).toFixed(1)} KB`,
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
    setActiveTool('watermark');
    navigate('/editor?tool=watermark');
  };

  const optionsSlot = file ? (
    <div className="p-3 rounded-lg border border-paper-300 dark:border-paper-700 bg-white dark:bg-paper-900 space-y-2 text-xs">
      <label className="block space-y-1">
        <span className="font-semibold text-paper-600 dark:text-paper-400">Watermark text</span>
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="w-full px-2.5 py-1.5 rounded border border-paper-300 dark:border-paper-700 bg-paper-50 dark:bg-paper-950"
        />
      </label>
      <div className="grid grid-cols-3 gap-2">
        <label className="block space-y-0.5">
          <span className="text-[10px] text-paper-500">Opacity</span>
          <input
            type="number"
            min={0.05}
            max={1}
            step={0.05}
            value={opacity}
            onChange={(e) => setOpacity(Math.max(0.05, Math.min(1, Number(e.target.value) || 0.22)))}
            className="w-full px-2 py-1 rounded border border-paper-300 dark:border-paper-700 bg-paper-50 dark:bg-paper-950"
          />
        </label>
        <label className="block space-y-0.5">
          <span className="text-[10px] text-paper-500">Angle (&deg;)</span>
          <input
            type="number"
            min={-90}
            max={90}
            value={rotation}
            onChange={(e) => setRotation(Math.max(-90, Math.min(90, Number(e.target.value) || 0)))}
            className="w-full px-2 py-1 rounded border border-paper-300 dark:border-paper-700 bg-paper-50 dark:bg-paper-950"
          />
        </label>
        <label className="block space-y-0.5">
          <span className="text-[10px] text-paper-500">Size (pt)</span>
          <input
            type="number"
            min={12}
            max={120}
            value={fontSize}
            onChange={(e) => setFontSize(Math.max(12, Math.min(120, Number(e.target.value) || 48)))}
            className="w-full px-2 py-1 rounded border border-paper-300 dark:border-paper-700 bg-paper-50 dark:bg-paper-950"
          />
        </label>
      </div>
      <div className="grid grid-cols-4 gap-1">
        {(['all', 'odd', 'even', 'range'] as const).map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => setPreset(p)}
            className={`min-h-[34px] px-2 py-1 rounded border font-semibold ${
              preset === p
                ? 'bg-accent text-white border-accent'
                : 'border-paper-300 dark:border-paper-700'
            }`}
          >
            {p === 'all' ? 'All' : p === 'odd' ? 'Odd' : p === 'even' ? 'Even' : 'Range'}
          </button>
        ))}
      </div>
      {preset === 'range' && (
        <input
          type="text"
          value={rangeStr}
          onChange={(e) => setRangeStr(e.target.value)}
          placeholder="e.g. 1-3, 5"
          className="w-full px-2.5 py-1.5 rounded border border-paper-300 dark:border-paper-700 bg-paper-50 dark:bg-paper-950"
        />
      )}
    </div>
  ) : null;

  return (
    <ToolQuickFlow
      accept="application/pdf"
      multiple={false}
      dropLabel={file ? 'Replace PDF' : 'Drop a PDF here to add a watermark'}
      dropSublabel="Stamp semi-transparent text across all, odd, even, or selected pages locally."
      selectButtonLabel={file ? 'Choose Different PDF' : 'Select PDF File'}
      processButtonLabel="Apply Watermark"
      canProcess={Boolean(file) && text.trim().length > 0}
      isProcessing={isProcessing}
      progressPercent={progressPercent}
      progressStage={progressStage}
      error={error}
      budget={budget}
      result={result}
      nextSteps={[
        { slug: 'add-page-numbers', label: 'Add Page Numbers' },
        { slug: 'protect-pdf', label: 'Protect PDF' },
        { slug: 'compress-pdf', label: 'Compress PDF' },
      ]}
      onFilesSelected={handleFilesSelected}
      onPrefetch={() => {
        void import('pdf-lib');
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
