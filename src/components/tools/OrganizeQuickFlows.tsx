import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileText } from 'lucide-react';
import { ToolQuickFlow, QuickFlowResult } from './ToolQuickFlow';
import { estimateOperationMemory } from '../../services/engine/memoryBudgeter';
import { classifyPdfError, PdfOperationError } from '../../services/engine/errorTaxonomy';
import { buildOutputFileName } from '../../services/engine/fileName';
import { useEditorStore } from '../../store/editorStore';

export type OrganizeFlowKind =
  | 'delete'
  | 'extract'
  | 'rotate'
  | 'crop'
  | 'page-numbers'
  | 'flatten'
  | 'repair';

export function resolveSelectedPageIndices(
  preset: 'all' | 'odd' | 'even' | 'range',
  totalPages: number,
  rangeStr: string
): number[] {
  if (totalPages <= 0) return [];
  if (preset === 'all') return Array.from({ length: totalPages }, (_, i) => i);
  if (preset === 'odd') {
    return Array.from({ length: totalPages }, (_, i) => i).filter((i) => (i + 1) % 2 === 1);
  }
  if (preset === 'even') {
    return Array.from({ length: totalPages }, (_, i) => i).filter((i) => (i + 1) % 2 === 0);
  }
  const parts = rangeStr.split(',').map((s) => s.trim()).filter(Boolean);
  const out = new Set<number>();
  for (const part of parts) {
    if (part.includes('-')) {
      const [aStr, bStr] = part.split('-');
      const a = Math.max(1, Number(aStr.trim()));
      const b = Math.min(totalPages, Number(bStr.trim()));
      if (!Number.isNaN(a) && !Number.isNaN(b) && a <= b) {
        for (let p = a; p <= b; p++) out.add(p - 1);
      }
    } else {
      const p = Number(part);
      if (!Number.isNaN(p) && p >= 1 && p <= totalPages) out.add(p - 1);
    }
  }
  return Array.from(out).sort((a, b) => a - b);
}

const FLOW_META: Record<
  OrganizeFlowKind,
  {
    dropLabel: string;
    dropSublabel: string;
    buttonLabel: string;
    suffix: string;
    editorTool: string;
  }
> = {
  delete: {
    dropLabel: 'Drop a PDF here to remove pages, or browse',
    dropSublabel: 'Delete specific ranges, odd pages, or even pages locally.',
    buttonLabel: 'Remove Pages',
    suffix: 'pages-removed',
    editorTool: 'organize',
  },
  extract: {
    dropLabel: 'Drop a PDF here to extract pages, or browse',
    dropSublabel: 'Save selected pages as a clean standalone PDF on your device.',
    buttonLabel: 'Extract Pages',
    suffix: 'extracted',
    editorTool: 'organize',
  },
  rotate: {
    dropLabel: 'Drop a PDF here to rotate pages, or browse',
    dropSublabel: 'Rotate all, odd, even, or selected page ranges by 90°, 180°, or 270°.',
    buttonLabel: 'Rotate PDF',
    suffix: 'rotated',
    editorTool: 'organize',
  },
  crop: {
    dropLabel: 'Drop a PDF here to crop margins, or browse',
    dropSublabel: 'Non-destructive PDF CropBox trim applied locally. Cropped margins remain inside the file unless flattened.',
    buttonLabel: 'Crop PDF',
    suffix: 'cropped',
    editorTool: 'crop',
  },
  'page-numbers': {
    dropLabel: 'Drop a PDF here to add page numbers, or browse',
    dropSublabel: 'Stamp numbered footers or headers locally with custom start number and skip-first option.',
    buttonLabel: 'Add Page Numbers',
    suffix: 'numbered',
    editorTool: 'page-numbers',
  },
  flatten: {
    dropLabel: 'Drop a PDF here to flatten, or browse',
    dropSublabel: 'Bake interactive form fields and annotations into static page content.',
    buttonLabel: 'Flatten PDF',
    suffix: 'flattened',
    editorTool: 'organize',
  },
  repair: {
    dropLabel: 'Drop a damaged PDF here to repair, or browse',
    dropSublabel: 'Rebuild readable pages into a clean PDF with a recovery report.',
    buttonLabel: 'Repair PDF',
    suffix: 'repaired',
    editorTool: 'organize',
  },
};

export const OrganizeQuickFlow: React.FC<{ kind: OrganizeFlowKind }> = ({ kind }) => {
  const meta = FLOW_META[kind];
  const navigate = useNavigate();
  const { setDocument, resetEditor, setActiveTool } = useEditorStore();

  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState<number>(0);
  const [preset, setPreset] = useState<'all' | 'odd' | 'even' | 'range'>(
    kind === 'delete' || kind === 'extract' ? 'range' : 'all'
  );
  const [rangeStr, setRangeStr] = useState('1');
  const [angle, setAngle] = useState<number>(90);
  const [margins, setMargins] = useState({ top: 5, bottom: 5, left: 5, right: 5 });
  const [pnPosition, setPnPosition] = useState<'bottom-center' | 'bottom-right' | 'top-right'>('bottom-center');
  const [pnStart, setPnStart] = useState(1);
  const [skipFirst, setSkipFirst] = useState(false);

  const [isProcessing, setIsProcessing] = useState(false);
  const [progressPercent, setProgressPercent] = useState(0);
  const [progressStage, setProgressStage] = useState('');
  const [error, setError] = useState<PdfOperationError | null>(null);
  const [result, setResult] = useState<QuickFlowResult | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const budget = file ? estimateOperationMemory(kind === 'page-numbers' ? 'flatten' : kind, file.size) : null;

  const handleFilesSelected = async (fileList: FileList) => {
    const f = fileList[0];
    if (!f) return;
    setError(null);
    setFile(f);
    try {
      const { defaultPdfEngine } = await import('../../services/engine/pdfEngine');
      const check = await defaultPdfEngine.check(new Uint8Array(await f.arrayBuffer()));
      setPageCount(check.pageCount);
      if (check.pageCount > 1 && (kind === 'delete' || kind === 'extract')) {
        setRangeStr('1');
      }
    } catch (err) {
      setError(classifyPdfError(err));
    }
  };

  const handleProcess = async () => {
    if (!file) return;
    setError(null);
    setIsProcessing(true);
    setProgressPercent(15);
    setProgressStage('Loading PDF locally...');

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const { defaultPdfEngine, verifyPdfOutput } = await import('../../services/engine/pdfEngine');
      const opts = {
        signal: controller.signal,
        onProgress: (p: { percent: number; stage: string }) => {
          setProgressPercent(p.percent);
          setProgressStage(p.stage);
        },
      };

      let outBytes: Uint8Array;
      let summary = '';

      if (kind === 'delete') {
        const targets = resolveSelectedPageIndices(preset, pageCount, rangeStr);
        if (!targets.length || targets.length >= pageCount) {
          throw new Error('Select at least one page to remove while keeping at least one page.');
        }
        outBytes = await defaultPdfEngine.deletePages(bytes, targets, opts);
        summary = `Removed ${targets.length} page(s)`;
      } else if (kind === 'extract') {
        const targets = resolveSelectedPageIndices(preset, pageCount, rangeStr);
        if (!targets.length) throw new Error('Select at least one page to extract.');
        outBytes = await defaultPdfEngine.extract(bytes, targets, opts);
        summary = `Extracted ${targets.length} page(s)`;
      } else if (kind === 'rotate') {
        const targets = resolveSelectedPageIndices(preset, pageCount, rangeStr);
        const rotMap: Record<number, number> = {};
        targets.forEach((idx) => (rotMap[idx] = angle));
        outBytes = await defaultPdfEngine.rotate(bytes, rotMap, opts);
        summary = `Rotated ${targets.length} page(s) by ${angle}°`;
      } else if (kind === 'crop') {
        const { PDFDocument } = await import('pdf-lib');
        const doc = await PDFDocument.load(bytes, { updateMetadata: false });
        const targets = new Set(resolveSelectedPageIndices(preset, doc.getPageCount(), rangeStr));
        doc.getPages().forEach((page, idx) => {
          if (!targets.has(idx)) return;
          const { width, height } = page.getSize();
          const leftPt = (margins.left / 100) * width;
          const rightPt = (margins.right / 100) * width;
          const topPt = (margins.top / 100) * height;
          const bottomPt = (margins.bottom / 100) * height;
          const cropW = Math.max(20, width - leftPt - rightPt);
          const cropH = Math.max(20, height - topPt - bottomPt);
          page.setCropBox(leftPt, bottomPt, cropW, cropH);
        });
        outBytes = await doc.save({ useObjectStreams: true });
        summary = `Applied non-destructive CropBox to ${targets.size} page(s)`;
      } else if (kind === 'page-numbers') {
        const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib');
        const doc = await PDFDocument.load(bytes, { updateMetadata: false });
        const font = await doc.embedFont(StandardFonts.Helvetica);
        const pages = doc.getPages();
        const total = pages.length;
        for (let i = 0; i < total; i++) {
          if (skipFirst && i === 0) continue;
          const page = pages[i];
          const { width, height } = page.getSize();
          const label = `${pnStart + i - (skipFirst ? 1 : 0)} / ${pnStart + total - 1 - (skipFirst ? 1 : 0)}`;
          const tw = font.widthOfTextAtSize(label, 10);
          const x =
            pnPosition === 'bottom-center' ? (width - tw) / 2 : width - tw - 28;
          const y = pnPosition === 'top-right' ? height - 24 : 20;
          page.drawText(label, { x, y, size: 10, font, color: rgb(0.25, 0.25, 0.25) });
        }
        outBytes = await doc.save({ useObjectStreams: true });
        summary = `Added page numbers to ${skipFirst ? Math.max(0, total - 1) : total} page(s)`;
      } else if (kind === 'flatten') {
        outBytes = await defaultPdfEngine.flatten(bytes, opts);
        summary = 'Interactive forms flattened into static page content';
      } else {
        const repaired = await defaultPdfEngine.repair(bytes, opts);
        outBytes = repaired.bytes;
        summary = `Recovered ${repaired.recoveredPages} page(s)${repaired.warnings.length ? ` · ${repaired.warnings.length} warning(s)` : ''}`;
      }

      const verified = await verifyPdfOutput(outBytes);
      if (!verified.ok) throw new Error(verified.error || 'Verification failed.');

      setResult({
        bytes: outBytes,
        fileName: buildOutputFileName(file.name, meta.suffix, 'pdf'),
        mimeType: 'application/pdf',
        pageCount: verified.pageCount,
        summaryText: `${summary} · ${verified.pageCount} pages · ${(outBytes.byteLength / 1024).toFixed(1)} KB`,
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
    setActiveTool(meta.editorTool as any);
    navigate(`/editor?tool=${meta.editorTool}`);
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

  const needsPageSelection =
    kind === 'delete' || kind === 'extract' || kind === 'rotate' || kind === 'crop';

  const optionsSlot = file && kind !== 'flatten' && kind !== 'repair' ? (
    <div className="p-3 rounded-lg border border-paper-300 dark:border-paper-700 bg-white dark:bg-paper-900 space-y-2.5 text-xs">
      {needsPageSelection && (
        <div className="space-y-2">
          <div className="grid grid-cols-4 gap-1">
            {(['all', 'odd', 'even', 'range'] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPreset(p)}
                className={`min-h-[34px] px-2 py-1 rounded border font-semibold ${
                  preset === p
                    ? 'bg-accent text-white border-accent'
                    : 'border-paper-300 dark:border-paper-700 text-paper-800 dark:text-paper-200'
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
              className="w-full px-2.5 py-1.5 rounded border border-paper-300 dark:border-paper-700 bg-paper-50 dark:bg-paper-950 text-paper-900 dark:text-paper-100"
            />
          )}
        </div>
      )}

      {kind === 'rotate' && (
        <div className="grid grid-cols-3 gap-1.5">
          {[90, 180, 270].map((deg) => (
            <button
              key={deg}
              type="button"
              onClick={() => setAngle(deg)}
              className={`min-h-[34px] px-2 py-1 rounded border font-semibold ${
                angle === deg
                  ? 'bg-accent text-white border-accent'
                  : 'border-paper-300 dark:border-paper-700 text-paper-800 dark:text-paper-200'
              }`}
            >
              {deg}&deg;
            </button>
          ))}
        </div>
      )}

      {kind === 'crop' && (
        <div className="space-y-1.5">
          <div className="grid grid-cols-4 gap-1">
            {(['top', 'bottom', 'left', 'right'] as const).map((edge) => (
              <label key={edge} className="block space-y-0.5">
                <span className="text-[10px] text-paper-500 capitalize">{edge} %</span>
                <input
                  type="number"
                  min={0}
                  max={40}
                  value={margins[edge]}
                  onChange={(e) =>
                    setMargins((prev) => ({
                      ...prev,
                      [edge]: Math.max(0, Math.min(40, Number(e.target.value) || 0)),
                    }))
                  }
                  className="w-full px-1.5 py-1 rounded border border-paper-300 dark:border-paper-700 bg-paper-50 dark:bg-paper-950 text-paper-900 dark:text-paper-100"
                />
              </label>
            ))}
          </div>
          <p className="text-[11px] text-paper-500">
            Non-destructive CropBox: trimmed margins are hidden in viewers, though underlying bytes remain inside the file.
          </p>
        </div>
      )}

      {kind === 'page-numbers' && (
        <div className="space-y-2">
          <div className="grid grid-cols-3 gap-1">
            {(
              [
                { id: 'bottom-center', label: 'Bottom center' },
                { id: 'bottom-right', label: 'Bottom right' },
                { id: 'top-right', label: 'Top right' },
              ] as const
            ).map((pos) => (
              <button
                key={pos.id}
                type="button"
                onClick={() => setPnPosition(pos.id)}
                className={`min-h-[34px] px-2 py-1 rounded border font-semibold ${
                  pnPosition === pos.id
                    ? 'bg-accent text-white border-accent'
                    : 'border-paper-300 dark:border-paper-700 text-paper-800 dark:text-paper-200'
                }`}
              >
                {pos.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-1.5">
              <span className="text-paper-600 dark:text-paper-400">Start #</span>
              <input
                type="number"
                min={1}
                value={pnStart}
                onChange={(e) => setPnStart(Math.max(1, Number(e.target.value) || 1))}
                className="w-16 px-2 py-1 rounded border border-paper-300 dark:border-paper-700 bg-paper-50 dark:bg-paper-950"
              />
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={skipFirst}
                onChange={(e) => setSkipFirst(e.target.checked)}
                className="accent-accent"
              />
              <span>Skip first page</span>
            </label>
          </div>
        </div>
      )}
    </div>
  ) : null;

  return (
    <ToolQuickFlow
      accept="application/pdf"
      multiple={false}
      dropLabel={meta.dropLabel}
      dropSublabel={meta.dropSublabel}
      selectButtonLabel={file ? 'Choose Different PDF' : 'Select PDF File'}
      processButtonLabel={meta.buttonLabel}
      canProcess={Boolean(file)}
      isProcessing={isProcessing}
      progressPercent={progressPercent}
      progressStage={progressStage}
      error={error}
      budget={budget}
      result={result}
      nextSteps={[
        { slug: 'compress-pdf', label: 'Compress PDF' },
        { slug: 'merge-pdf', label: 'Merge PDFs' },
        { slug: 'sign-pdf', label: 'Sign PDF' },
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
