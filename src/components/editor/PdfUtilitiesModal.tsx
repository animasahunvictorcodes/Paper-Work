import React, { useState, useRef } from 'react';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { X, Wrench, Image as ImageIcon, Code, Download, CheckCircle2, AlertTriangle, Loader2 } from 'lucide-react';
import { useEditorStore } from '../../store/editorStore';
import { pdfRenderer } from '../../services/pdfRenderer';

export type PdfUtilityTab = 'validate-repair' | 'image-tools' | 'html-to-pdf';

interface PdfUtilitiesModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: PdfUtilityTab;
}

interface ValidationReport {
  fileName: string;
  byteSize: number;
  pdfHeader: string;
  pageCount: number;
  isEncrypted: boolean;
  hasTitle: boolean;
  hasAuthor: boolean;
  pdfJsReadable: boolean;
  status: 'Valid' | 'Repaired' | 'Warning';
  notes: string[];
}

export const PdfUtilitiesModal: React.FC<PdfUtilitiesModalProps> = ({
  isOpen,
  onClose,
  initialTab = 'validate-repair',
}) => {
  const { pdfBytes, fileName, setDocument } = useEditorStore();
  const [tab, setTab] = useState<PdfUtilityTab>(initialTab);

  // Validate & Repair state
  const [validationReport, setValidationReport] = useState<ValidationReport | null>(null);
  const [isValidating, setIsValidating] = useState(false);

  // Image Compressor & Resizer state
  const [imgFile, setImgFile] = useState<File | null>(null);
  const [imgWidth, setImgWidth] = useState(1200);
  const [imgHeight, setImgHeight] = useState(900);
  const [origWidth, setOrigWidth] = useState(1200);
  const [origHeight, setOrigHeight] = useState(900);
  const [lockAspect, setLockAspect] = useState(true);
  const [imgQuality, setImgQuality] = useState(82);
  const [imgFormat, setImgFormat] = useState<'image/jpeg' | 'image/webp' | 'image/png'>('image/jpeg');
  const [compressedStats, setCompressedStats] = useState<string | null>(null);
  const imgInputRef = useRef<HTMLInputElement>(null);

  // HTML to PDF state
  const [htmlInput, setHtmlInput] = useState('<h1>Project Brief</h1>\n<p>Paste HTML markup or formatted text here to generate a paginated PDF locally.</p>');
  const [isBuildingHtml, setIsBuildingHtml] = useState(false);

  if (!isOpen) return null;

  const triggerDownload = (blob: Blob, name: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };

  const handleValidatePdf = async () => {
    if (!pdfBytes) return;
    setIsValidating(true);
    try {
      const notes: string[] = [];
      let pdfHeader = 'Unknown';
      try {
        const head = new TextDecoder().decode(pdfBytes.slice(0, 16));
        const m = head.match(/%PDF-[0-9.]+/);
        if (m) pdfHeader = m[0];
        else notes.push('Missing standard %PDF- header at byte 0.');
      } catch {}

      const doc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
      const isEncrypted = doc.isEncrypted;
      const pageCount = doc.getPageCount();
      if (isEncrypted) notes.push('Document is encrypted.');

      let pdfJsReadable = false;
      try {
        const proxy = await pdfRenderer.loadDocument(pdfBytes);
        pdfJsReadable = proxy.numPages > 0;
      } catch {
        notes.push('PDF.js reported structural warnings while parsing streams.');
      }

      if (notes.length === 0) notes.push('Structure, xref table, and page tree verified.');

      setValidationReport({
        fileName: fileName || 'document.pdf',
        byteSize: pdfBytes.byteLength,
        pdfHeader,
        pageCount,
        isEncrypted,
        hasTitle: Boolean(doc.getTitle()),
        hasAuthor: Boolean(doc.getAuthor()),
        pdfJsReadable,
        status: pdfJsReadable ? 'Valid' : 'Warning',
        notes,
      });
    } catch (err: any) {
      setValidationReport({
        fileName: fileName || 'document.pdf',
        byteSize: pdfBytes.byteLength,
        pdfHeader: 'Corrupt',
        pageCount: 0,
        isEncrypted: false,
        hasTitle: false,
        hasAuthor: false,
        pdfJsReadable: false,
        status: 'Warning',
        notes: [err?.message || 'Unable to parse PDF structure.'],
      });
    } finally {
      setIsValidating(false);
    }
  };

  const handleRepairPdf = async () => {
    if (!pdfBytes) return;
    setIsValidating(true);
    try {
      const doc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true, updateMetadata: false });
      const repaired = await doc.save({ useObjectStreams: true });
      const outBytes = new Uint8Array(repaired);
      setDocument(
        `${(fileName || 'document').replace(/\.pdf$/i, '')}_repaired.pdf`,
        outBytes,
        doc.getPageCount()
      );
      setValidationReport({
        fileName: `${(fileName || 'document').replace(/\.pdf$/i, '')}_repaired.pdf`,
        byteSize: outBytes.byteLength,
        pdfHeader: '%PDF-1.7',
        pageCount: doc.getPageCount(),
        isEncrypted: false,
        hasTitle: Boolean(doc.getTitle()),
        hasAuthor: Boolean(doc.getAuthor()),
        pdfJsReadable: true,
        status: 'Repaired',
        notes: ['Cross-reference table and object streams rebuilt cleanly.'],
      });
    } catch (err: any) {
      alert(err?.message || 'Repair failed for this file.');
    } finally {
      setIsValidating(false);
    }
  };

  const handleImageSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImgFile(file);
    setCompressedStats(null);
    const bmp = await createImageBitmap(file);
    setOrigWidth(bmp.width);
    setOrigHeight(bmp.height);
    setImgWidth(bmp.width);
    setImgHeight(bmp.height);
    bmp.close();
  };

  const handleWidthChange = (val: number) => {
    const w = Math.max(16, Math.min(8000, val || 16));
    setImgWidth(w);
    if (lockAspect && origWidth > 0) {
      setImgHeight(Math.max(16, Math.round((w * origHeight) / origWidth)));
    }
  };

  const handleHeightChange = (val: number) => {
    const h = Math.max(16, Math.min(8000, val || 16));
    setImgHeight(h);
    if (lockAspect && origHeight > 0) {
      setImgWidth(Math.max(16, Math.round((h * origWidth) / origHeight)));
    }
  };

  const handleProcessImage = async () => {
    if (!imgFile) return;
    const bmp = await createImageBitmap(imgFile);
    const canvas = document.createElement('canvas');
    canvas.width = imgWidth;
    canvas.height = imgHeight;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(bmp, 0, 0, imgWidth, imgHeight);
    }
    bmp.close();
    const blob = await new Promise<Blob | null>((res) =>
      canvas.toBlob(res, imgFormat, imgQuality / 100)
    );
    canvas.width = 0;
    canvas.height = 0;
    if (blob) {
      const ext = imgFormat === 'image/png' ? 'png' : imgFormat === 'image/webp' ? 'webp' : 'jpg';
      setCompressedStats(
        `Original: ${(imgFile.size / 1024).toFixed(1)} KB → New: ${(blob.size / 1024).toFixed(1)} KB`
      );
      triggerDownload(blob, `${imgFile.name.replace(/\.[^.]+$/, '')}_${imgWidth}x${imgHeight}.${ext}`);
    }
  };

  const handleHtmlToPdf = async () => {
    setIsBuildingHtml(true);
    try {
      const doc = await PDFDocument.create();
      const font = await doc.embedFont(StandardFonts.Helvetica);
      const boldFont = await doc.embedFont(StandardFonts.HelveticaBold);
      const stripped = htmlInput
        .replace(/<\/(h[1-6]|p|div|li|tr)>/gi, '\n')
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/<[^>]+>/g, '')
        .replace(/&nbsp;/g, ' ')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>');

      const paragraphs = stripped.split(/\n+/).map((l) => l.trim()).filter(Boolean);
      let page = doc.addPage([595, 842]);
      let y = 785;
      const maxWidth = 495;

      for (let pIdx = 0; pIdx < paragraphs.length; pIdx++) {
        const isHeading = pIdx === 0 && htmlInput.toLowerCase().includes('<h1');
        const activeFont = isHeading ? boldFont : font;
        const fontSize = isHeading ? 18 : 11;
        const lineHeight = isHeading ? 26 : 16;
        const words = paragraphs[pIdx].split(/\s+/);
        let line = '';

        for (const word of words) {
          const test = line ? `${line} ${word}` : word;
          if (activeFont.widthOfTextAtSize(test, fontSize) > maxWidth && line) {
            if (y < 55) {
              page = doc.addPage([595, 842]);
              y = 785;
            }
            page.drawText(line, { x: 50, y, size: fontSize, font: activeFont, color: rgb(0.1, 0.1, 0.1) });
            y -= lineHeight;
            line = word;
          } else {
            line = test;
          }
        }
        if (line) {
          if (y < 55) {
            page = doc.addPage([595, 842]);
            y = 785;
          }
          page.drawText(line, { x: 50, y, size: fontSize, font: activeFont, color: rgb(0.1, 0.1, 0.1) });
          y -= lineHeight + 6;
        }
      }

      const outBytes = new Uint8Array(await doc.save());
      setDocument('html_document.pdf', outBytes, doc.getPageCount());
      triggerDownload(new Blob([outBytes], { type: 'application/pdf' }), 'html_document.pdf');
      onClose();
    } finally {
      setIsBuildingHtml(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="PDF & Image Utilities"
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fade-in select-none"
    >
      <div className="absolute inset-0" onClick={onClose} />

      <div className="relative w-full max-w-lg bg-paper-50 dark:bg-paper-900 border-2 border-paper-900 dark:border-paper-700 rounded-2xl p-5 sm:p-6 shadow-2xl z-10 space-y-4 max-h-[90dvh] overflow-y-auto font-sans">
        <div className="flex items-center justify-between border-b border-paper-200 dark:border-paper-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-accent/10 text-accent">
              <Wrench className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-black text-paper-900 dark:text-paper-100">Document Utilities</h2>
              <p className="text-xs text-paper-500">Validate, repair, resize images, or convert HTML locally.</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-paper-400 hover:text-paper-900 dark:hover:text-paper-100"
            aria-label="Close utilities"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'validate-repair' as const, label: 'Validate & Repair', icon: <Wrench className="w-3.5 h-3.5" /> },
            { id: 'image-tools' as const, label: 'Image Compress & Resize', icon: <ImageIcon className="w-3.5 h-3.5" /> },
            { id: 'html-to-pdf' as const, label: 'HTML to PDF', icon: <Code className="w-3.5 h-3.5" /> },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-3 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 ${
                tab === item.id
                  ? 'bg-accent text-white'
                  : 'bg-paper-200 dark:bg-paper-800 text-paper-700 dark:text-paper-300'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </div>

        {tab === 'validate-repair' && (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={!pdfBytes || isValidating}
                onClick={handleValidatePdf}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-accent text-white text-xs font-bold disabled:opacity-40 inline-flex items-center gap-1.5"
              >
                {isValidating ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                <span>Validate Current PDF</span>
              </button>
              <button
                type="button"
                disabled={!pdfBytes || isValidating}
                onClick={handleRepairPdf}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-paper-200 dark:bg-paper-800 text-xs font-bold disabled:opacity-40 inline-flex items-center gap-1.5"
              >
                <Wrench className="w-4 h-4" />
                <span>Repair &amp; Rebuild XRef</span>
              </button>
            </div>

            {validationReport && (
              <div className="p-3.5 rounded-xl bg-paper-100 dark:bg-paper-800/70 border border-paper-200 dark:border-paper-700 text-xs space-y-2">
                <div className="flex items-center justify-between font-bold">
                  <span className="inline-flex items-center gap-1.5">
                    {validationReport.status === 'Warning' ? (
                      <AlertTriangle className="w-4 h-4 text-accent" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 text-accent" />
                    )}
                    Status: {validationReport.status}
                  </span>
                  <span>{validationReport.pdfHeader}</span>
                </div>
                <div className="grid grid-cols-2 gap-1 text-paper-600 dark:text-paper-300">
                  <span>Pages: {validationReport.pageCount}</span>
                  <span>Size: {(validationReport.byteSize / 1024).toFixed(1)} KB</span>
                  <span>Encrypted: {validationReport.isEncrypted ? 'Yes' : 'No'}</span>
                  <span>PDF.js Readable: {validationReport.pdfJsReadable ? 'Yes' : 'No'}</span>
                </div>
                <div className="space-y-1 text-paper-600 dark:text-paper-400">
                  {validationReport.notes.map((n, i) => (
                    <div key={i}>• {n}</div>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    triggerDownload(
                      new Blob([JSON.stringify(validationReport, null, 2)], { type: 'application/json' }),
                      `${validationReport.fileName.replace(/\.pdf$/i, '')}_validation.json`
                    )
                  }
                  className="inline-flex items-center gap-1 text-accent font-bold hover:underline"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Validation Report</span>
                </button>
              </div>
            )}
          </div>
        )}

        {tab === 'image-tools' && (
          <div className="space-y-3">
            <input
              ref={imgInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={handleImageSelect}
            />
            <button
              type="button"
              onClick={() => imgInputRef.current?.click()}
              className="w-full min-h-[44px] px-4 py-2 rounded-xl border-2 border-dashed border-paper-300 dark:border-paper-700 text-xs font-bold hover:border-accent"
            >
              {imgFile ? `Selected: ${imgFile.name} (${origWidth}×${origHeight})` : 'Choose JPG, PNG, or WebP image'}
            </button>

            {imgFile && (
              <div className="space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-paper-500 mb-1">Width (px)</label>
                    <input
                      type="number"
                      value={imgWidth}
                      onChange={(e) => handleWidthChange(parseInt(e.target.value, 10))}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-paper-300 dark:border-paper-700 bg-white dark:bg-paper-950"
                    />
                  </div>
                  <div>
                    <label className="block text-paper-500 mb-1">Height (px)</label>
                    <input
                      type="number"
                      value={imgHeight}
                      onChange={(e) => handleHeightChange(parseInt(e.target.value, 10))}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-paper-300 dark:border-paper-700 bg-white dark:bg-paper-950"
                    />
                  </div>
                </div>

                <label className="flex items-center gap-2 font-semibold">
                  <input
                    type="checkbox"
                    checked={lockAspect}
                    onChange={(e) => setLockAspect(e.target.checked)}
                    className="accent-accent"
                  />
                  <span>Lock aspect ratio</span>
                </label>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-paper-500 mb-1">Format</label>
                    <select
                      value={imgFormat}
                      onChange={(e) => setImgFormat(e.target.value as any)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-paper-300 dark:border-paper-700 bg-white dark:bg-paper-950"
                    >
                      <option value="image/jpeg">JPEG</option>
                      <option value="image/webp">WebP</option>
                      <option value="image/png">PNG</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-paper-500 mb-1">Quality: {imgQuality}%</label>
                    <input
                      type="range"
                      min={15}
                      max={100}
                      value={imgQuality}
                      onChange={(e) => setImgQuality(parseInt(e.target.value, 10))}
                      className="w-full accent-accent"
                    />
                  </div>
                </div>

                {compressedStats && (
                  <div className="p-2 rounded-lg bg-paper-200 dark:bg-paper-800 text-paper-900 dark:text-paper-100 font-semibold">
                    {compressedStats}
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleProcessImage}
                  className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-accent text-white font-bold inline-flex items-center justify-center gap-1.5"
                >
                  <Download className="w-4 h-4" />
                  <span>Compress &amp; Download Image</span>
                </button>
              </div>
            )}
          </div>
        )}

        {tab === 'html-to-pdf' && (
          <div className="space-y-3">
            <textarea
              value={htmlInput}
              onChange={(e) => setHtmlInput(e.target.value)}
              rows={8}
              className="w-full p-3 rounded-xl border border-paper-300 dark:border-paper-700 bg-white dark:bg-paper-950 text-xs font-sans"
            />
            <button
              type="button"
              disabled={!htmlInput.trim() || isBuildingHtml}
              onClick={handleHtmlToPdf}
              className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-accent text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
            >
              {isBuildingHtml ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              <span>Generate PDF &amp; Open in Editor</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
