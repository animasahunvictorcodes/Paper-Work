import React, { useState, useRef, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useEditorStore } from '../../store/editorStore';
import { copy } from '../../copy';
import {
  FileImage,
  Upload,
  Download,
  Loader2,
  Archive,
  FolderOpen,
  FileText,
  Layers,
  ShieldCheck,
  Check,
  Table,
} from 'lucide-react';
import JSZip from 'jszip';
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import { pdfRenderer } from '../../services/pdfRenderer';
import { convertImagesToPdf } from '../../services/imageToPdf';
import { generateDocxBytes, buildColumnAlignedCsv, DocxPageInput, PositionedCsvItem } from '../../services/docxExporter';
import { parsePageRangeExpression } from '../../services/pageAnalysisService';
import { toastManager } from '../../services/toastManager';

const triggerBlobDownload = (blob: Blob, downloadName: string) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = downloadName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
};

const escapeHtml = (text: string): string =>
  text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

export const ConvertPanel: React.FC = () => {
  const {
    pages,
    currentPageIndex,
    sourceDocs,
    setDocument,
    fileName,
  } = useEditorStore();

  const [searchParams] = useSearchParams();
  const [mode, setMode] = useState<'to-image' | 'to-pdf' | 'text' | 'csv' | 'flatten'>('to-image');
  const [imageFormat, setImageFormat] = useState<'png' | 'jpeg'>('png');
  const [imageRangeInput, setImageRangeInput] = useState<string>('');
  const [dpi, setDpi] = useState<number>(150);
  const [pageSize, setPageSize] = useState<'fit' | 'a4' | 'letter'>('fit');
  const [margin, setMargin] = useState<number>(0);
  const [csvDelimiter, setCsvDelimiter] = useState<',' | ';' | '\t'>(',');
  const [csvOrientation, setCsvOrientation] = useState<'portrait' | 'landscape'>('landscape');
  const [isProcessing, setIsProcessing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const pdfInputRef = useRef<HTMLInputElement>(null);
  const txtInputRef = useRef<HTMLInputElement>(null);
  const csvInputRef = useRef<HTMLInputElement>(null);

  // Sync mode with URL search params (e.g. ?tool=convert&mode=flatten)
  useEffect(() => {
    const m = searchParams.get('mode');
    if (m === 'flatten' || m === 'to-image' || m === 'to-pdf' || m === 'text' || m === 'csv') {
      setMode(m as any);
    }
  }, [searchParams]);

  const handleSwitchPdf = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;
    const file = e.target.files[0];
    try {
      const buffer = await file.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      const proxy = await pdfRenderer.loadDocument(bytes);
      setDocument(file.name, bytes, proxy.numPages);
    } catch (err) {
      console.warn('Could not switch PDF:', err);
    }
  };

  // Convert current page to single image
  const handleExportSingleImage = async () => {
    const page = pages[currentPageIndex];
    if (!page) return;
    setIsProcessing(true);
    setStatusMessage('Rendering page image...');
    try {
      const bytes = sourceDocs[page.sourceDocId];
      const docProxy = await pdfRenderer.loadDocument(bytes, page.sourceDocId);
      const scale = dpi / 72;

      const canvas = document.createElement('canvas');
      await pdfRenderer.renderPageToCanvas(
        docProxy,
        page.sourcePageIndex + 1,
        canvas,
        scale,
        page.rotation
      );

      const mime = imageFormat === 'png' ? 'image/png' : 'image/jpeg';
      const dataUrl = canvas.toDataURL(mime, 0.95);

      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `page_${currentPageIndex + 1}.${imageFormat === 'png' ? 'png' : 'jpg'}`;
      a.click();
    } catch (err) {
      console.warn('Export single image error:', err);
    } finally {
      setIsProcessing(false);
      setStatusMessage(null);
    }
  };

  // Convert all (or custom range) pages to ZIP of images
  const handleExportAllImagesZip = async () => {
    const trimmedRange = imageRangeInput.trim();
    const targetIndices = trimmedRange
      ? parsePageRangeExpression(trimmedRange, pages.length)
      : pages.map((_, i) => i);

    if (targetIndices.length === 0) {
      toastManager.show({
        message: `Enter valid page numbers between 1 and ${pages.length} (e.g. 1-3, 5).`,
        type: 'warning',
      });
      return;
    }

    setIsProcessing(true);
    setStatusMessage(`Converting ${targetIndices.length} ${targetIndices.length === 1 ? 'page' : 'pages'}...`);
    try {
      const zip = new JSZip();
      const scale = dpi / 72;

      for (const i of targetIndices) {
        const page = pages[i];
        const bytes = sourceDocs[page.sourceDocId];
        const docProxy = await pdfRenderer.loadDocument(bytes, page.sourceDocId);

        const canvas = document.createElement('canvas');
        await pdfRenderer.renderPageToCanvas(
          docProxy,
          page.sourcePageIndex + 1,
          canvas,
          scale,
          page.rotation
        );

        const mime = imageFormat === 'png' ? 'image/png' : 'image/jpeg';
        const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, mime, 0.95));
        canvas.width = 0;
        canvas.height = 0;
        if (blob) {
          zip.file(`page_${String(i + 1).padStart(2, '0')}.${imageFormat === 'png' ? 'png' : 'jpg'}`, blob);
        }
      }

      setStatusMessage('Creating ZIP archive...');
      const zipBlob = await zip.generateAsync({ type: 'blob' });
      triggerBlobDownload(zipBlob, `${fileName ? fileName.replace('.pdf', '') : 'document'}_images.zip`);
    } catch (err) {
      console.warn('Export all images zip error:', err);
    } finally {
      setIsProcessing(false);
      setStatusMessage(null);
    }
  };

  // Images to PDF handler
  const handleImagesToPdf = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setIsProcessing(true);
    setStatusMessage('Compiling images into PDF...');

    try {
      const converted = await convertImagesToPdf(files, { pageSize, margin });
      setDocument(converted.fileName, converted.pdfBytes, converted.pageCount);
    } catch (err) {
      console.warn('Image to PDF conversion error:', err);
    } finally {
      setIsProcessing(false);
      setStatusMessage(null);
    }
  };

  // PDF to Text (.txt export)
  const handleExportText = async () => {
    if (pages.length === 0) return;
    setIsProcessing(true);
    setStatusMessage('Extracting text content...');
    try {
      let fullText = '';
      for (let i = 0; i < pages.length; i++) {
        const page = pages[i];
        const bytes = sourceDocs[page.sourceDocId];
        const docProxy = await pdfRenderer.loadDocument(bytes, page.sourceDocId);
        const textItems = await pdfRenderer.extractTextLayer(docProxy, page.sourcePageIndex + 1, 1.0, page.rotation);
        const pageText = textItems.map((t) => t.str).join(' ');
        fullText += `--- PAGE ${i + 1} ---\n\n${pageText}\n\n`;
      }
      const blob = new Blob([fullText], { type: 'text/plain;charset=utf-8' });
      triggerBlobDownload(blob, `${fileName ? fileName.replace('.pdf', '') : 'document'}_text.txt`);
    } catch (err) {
      console.warn('Export text error:', err);
    } finally {
      setIsProcessing(false);
      setStatusMessage(null);
    }
  };

  // Real OOXML Word (.docx) Exporter
  const handleExportDocx = async () => {
    if (pages.length === 0) return;
    setIsProcessing(true);
    setStatusMessage('Building Office Word (.docx) package...');
    try {
      const docxPages: DocxPageInput[] = [];
      for (let i = 0; i < pages.length; i++) {
        const page = pages[i];
        const bytes = sourceDocs[page.sourceDocId];
        const docProxy = await pdfRenderer.loadDocument(bytes, page.sourceDocId);
        const textItems = await pdfRenderer.extractTextLayer(
          docProxy,
          page.sourcePageIndex + 1,
          1.0,
          page.rotation
        );
        docxPages.push({
          pageNumber: i + 1,
          lines: textItems.map((it) => ({
            str: it.str,
            x: it.x,
            y: it.y,
            width: it.width,
            height: it.height,
            fontName: it.fontName,
          })),
        });
      }

      const cleanTitle = (fileName || 'Document').replace(/\.pdf$/i, '');
      const docxBytes = await generateDocxBytes(cleanTitle, docxPages);
      const blob = new Blob([docxBytes as unknown as BlobPart], {
        type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      });
      triggerBlobDownload(blob, `${cleanTitle}.docx`);
      toastManager.show({
        message: 'Exported editable Word (.docx) document.',
        type: 'success',
      });
    } catch (err) {
      console.warn('Export DOCX error:', err);
    } finally {
      setIsProcessing(false);
      setStatusMessage(null);
    }
  };

  // PDF to Word (.doc) Converter (100% In-Browser, Zero Network Egress)
  const handleExportWord = async () => {
    if (pages.length === 0) return;
    setIsProcessing(true);
    setStatusMessage('Extracting document structure for Word...');
    try {
      let docHtml = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${escapeHtml(fileName || 'Document')}</title>
<style>
  body { font-family: 'Calibri', 'Segoe UI', Arial, sans-serif; font-size: 11pt; line-height: 1.5; color: #111; margin: 1in; }
  h1 { font-size: 18pt; margin-bottom: 12pt; color: #0f172a; border-bottom: 2px solid #e2e8f0; padding-bottom: 4pt; }
  h2 { font-size: 14pt; margin-top: 16pt; margin-bottom: 8pt; color: #1e293b; }
  p { margin: 0 0 8pt 0; text-align: justify; }
  .page-divider { page-break-after: always; margin: 24pt 0; border-top: 1px dashed #cbd5e1; }
  .page-num { font-size: 9pt; color: #94a3b8; font-family: 'Inter', system-ui, sans-serif; font-variant-numeric: tabular-nums; margin-bottom: 8pt; }
</style></head><body>`;

      for (let i = 0; i < pages.length; i++) {
        const page = pages[i];
        const bytes = sourceDocs[page.sourceDocId];
        const docProxy = await pdfRenderer.loadDocument(bytes, page.sourceDocId);
        const textItems = await pdfRenderer.extractTextLayer(docProxy, page.sourcePageIndex + 1, 1.0, page.rotation);
        
        docHtml += `<div class="page-container"><div class="page-num">Page ${i + 1} of ${pages.length}</div>`;
        
        // Group text items by vertical position into lines and paragraphs
        let currentY = -999;
        let currentLine: string[] = [];
        const lines: string[] = [];

        for (const item of textItems) {
          if (Math.abs(item.y - currentY) > 6) {
            if (currentLine.length > 0) {
              lines.push(currentLine.join(' '));
              currentLine = [];
            }
            currentY = item.y;
          }
          currentLine.push(item.str);
        }
        if (currentLine.length > 0) {
          lines.push(currentLine.join(' '));
        }

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed) continue;
          if (trimmed.length < 50 && (trimmed.toUpperCase() === trimmed || /^[0-9]+\.\s+[A-Z]/.test(trimmed))) {
            docHtml += `<h2>${escapeHtml(trimmed)}</h2>`;
          } else {
            docHtml += `<p>${escapeHtml(trimmed)}</p>`;
          }
        }
        docHtml += `</div>`;
        if (i < pages.length - 1) {
          docHtml += `<div class="page-divider"></div>`;
        }
      }

      docHtml += `</body></html>`;
      const blob = new Blob([docHtml], { type: 'application/msword;charset=utf-8' });
      triggerBlobDownload(blob, `${fileName ? fileName.replace('.pdf', '') : 'document'}_word.doc`);
    } catch (err) {
      console.warn('Export Word error:', err);
    } finally {
      setIsProcessing(false);
      setStatusMessage(null);
    }
  };

  // PDF to Markdown (.md) Converter
  const handleExportMarkdown = async () => {
    if (pages.length === 0) return;
    setIsProcessing(true);
    setStatusMessage('Formatting Markdown structure...');
    try {
      let md = `# ${fileName ? fileName.replace('.pdf', '') : 'Document'}\n\n`;

      for (let i = 0; i < pages.length; i++) {
        const page = pages[i];
        const bytes = sourceDocs[page.sourceDocId];
        const docProxy = await pdfRenderer.loadDocument(bytes, page.sourceDocId);
        const textItems = await pdfRenderer.extractTextLayer(docProxy, page.sourcePageIndex + 1, 1.0, page.rotation);
        
        md += `\n---\n*Page ${i + 1} of ${pages.length}*\n\n`;
        let currentY = -999;
        let line: string[] = [];
        for (const item of textItems) {
          if (Math.abs(item.y - currentY) > 6) {
            if (line.length > 0) {
              md += `${line.join(' ')}\n\n`;
              line = [];
            }
            currentY = item.y;
          }
          line.push(item.str);
        }
        if (line.length > 0) {
          md += `${line.join(' ')}\n\n`;
        }
      }

      const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
      triggerBlobDownload(blob, `${fileName ? fileName.replace('.pdf', '') : 'document'}.md`);
    } catch (err) {
      console.warn('Export Markdown error:', err);
    } finally {
      setIsProcessing(false);
      setStatusMessage(null);
    }
  };

  // PDF to CSV Table Extractor
  const handleExportPdfTablesToCsv = async () => {
    if (pages.length === 0) return;
    setIsProcessing(true);
    setStatusMessage('Aligning tabular columns across PDF pages...');
    try {
      const pagesItems: PositionedCsvItem[][] = [];
      for (let i = 0; i < pages.length; i++) {
        const page = pages[i];
        const bytes = sourceDocs[page.sourceDocId];
        const docProxy = await pdfRenderer.loadDocument(bytes, page.sourceDocId);
        const textItems = await pdfRenderer.extractTextLayer(docProxy, page.sourcePageIndex + 1, 1.0, page.rotation);
        pagesItems.push(
          textItems.map((t) => ({
            str: t.str,
            x: t.x,
            y: t.y,
            width: t.width,
          }))
        );
      }

      const csvContent = buildColumnAlignedCsv(pagesItems);
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8' });
      triggerBlobDownload(blob, `${fileName ? fileName.replace('.pdf', '') : 'document'}_data.csv`);
    } catch (err) {
      console.warn('Export CSV error:', err);
    } finally {
      setIsProcessing(false);
      setStatusMessage(null);
    }
  };

  // TXT to PDF converter
  const handleTxtToPdf = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsProcessing(true);
    setStatusMessage('Converting text file to PDF...');
    try {
      const text = await file.text();
      const pdfDoc = await PDFDocument.create();
      const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
      const fontSize = 11;
      const lineHeight = 15;
      const marginPt = 54; // 0.75 in
      const pageWidth = 612; // US Letter
      const pageHeight = 792;
      const maxLineWidth = pageWidth - marginPt * 2;
      const linesPerPage = Math.floor((pageHeight - marginPt * 2) / lineHeight);

      const rawLines = text.split(/\r?\n/);
      const wrappedLines: string[] = [];
      for (const raw of rawLines) {
        if (!raw) {
          wrappedLines.push('');
          continue;
        }
        const words = raw.split(' ');
        let current = '';
        for (const w of words) {
          const test = current ? `${current} ${w}` : w;
          const width = font.widthOfTextAtSize(test, fontSize);
          if (width < maxLineWidth) {
            current = test;
          } else {
            wrappedLines.push(current);
            current = w;
          }
        }
        if (current) wrappedLines.push(current);
      }

      for (let i = 0; i < wrappedLines.length; i += linesPerPage) {
        const page = pdfDoc.addPage([pageWidth, pageHeight]);
        const chunk = wrappedLines.slice(i, i + linesPerPage);
        for (let j = 0; j < chunk.length; j++) {
          page.drawText(chunk[j], {
            x: marginPt,
            y: pageHeight - marginPt - (j + 1) * lineHeight,
            size: fontSize,
            font,
            color: rgb(0.1, 0.1, 0.1),
          });
        }
      }

      const pdfBytes = await pdfDoc.save();
      const outName = `${file.name.replace(/\.txt$/i, '')}.pdf`;
      setDocument(outName, pdfBytes, pdfDoc.getPageCount());
    } catch (err) {
      console.warn('TXT to PDF error:', err);
    } finally {
      setIsProcessing(false);
      setStatusMessage(null);
    }
  };

  // CSV to PDF Table Converter (100% In-Browser, Zero Network Egress)
  const handleCsvToPdf = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsProcessing(true);
    setStatusMessage('Parsing CSV and formatting PDF table...');

    try {
      const text = await file.text();
      // RFC 4180 CSV parser
      const rows: string[][] = [];
      let row: string[] = [];
      let inQuotes = false;
      let cell = '';

      for (let i = 0; i < text.length; i++) {
        const c = text[i];
        const next = text[i + 1];

        if (c === '"') {
          if (inQuotes && next === '"') {
            cell += '"';
            i++;
          } else {
            inQuotes = !inQuotes;
          }
        } else if (c === csvDelimiter && !inQuotes) {
          row.push(cell.trim());
          cell = '';
        } else if ((c === '\r' || c === '\n') && !inQuotes) {
          if (c === '\r' && next === '\n') i++;
          row.push(cell.trim());
          if (row.length > 0 && row.some((c) => c.length > 0)) {
            rows.push(row);
          }
          row = [];
          cell = '';
        } else {
          cell += c;
        }
      }
      if (cell || row.length > 0) {
        row.push(cell.trim());
        if (row.some((c) => c.length > 0)) rows.push(row);
      }

      if (rows.length === 0) {
        throw new Error('CSV file contains no data rows.');
      }

      const pdfDoc = await PDFDocument.create();
      const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
      const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

      const isLandscape = csvOrientation === 'landscape';
      const pageWidth = isLandscape ? 792 : 612; // US Letter pt
      const pageHeight = isLandscape ? 612 : 792;
      const margin = 36; // 0.5 in
      const contentWidth = pageWidth - margin * 2;
      const contentHeight = pageHeight - margin * 2;

      // Determine column count & max widths
      const colCount = Math.max(...rows.map((r) => r.length));
      const colWidth = contentWidth / colCount;
      const rowHeight = 22;
      const fontSize = Math.max(7, Math.min(10, Math.floor(colWidth / 8)));
      const headerFontSize = fontSize;

      const rowsPerPage = Math.floor((contentHeight - 40) / rowHeight);
      const totalPages = Math.ceil((rows.length - 1) / rowsPerPage) || 1;

      const headers = rows[0];
      const dataRows = rows.slice(1);

      let dataRowIdx = 0;
      for (let p = 0; p < totalPages; p++) {
        const page = pdfDoc.addPage([pageWidth, pageHeight]);
        let y = pageHeight - margin;

        // Draw Document Title on Page 1
        if (p === 0) {
          page.drawText(file.name.replace(/\.csv$/i, ''), {
            x: margin,
            y: y - 14,
            size: 14,
            font: boldFont,
            color: rgb(0.12, 0.12, 0.12),
          });
          y -= 26;
        }

        // Draw Table Header
        page.drawRectangle({
          x: margin,
          y: y - rowHeight,
          width: contentWidth,
          height: rowHeight,
          color: rgb(0.18, 0.18, 0.18),
        });

        for (let c = 0; c < colCount; c++) {
          const text = headers[c] || `Col ${c + 1}`;
          const maxChars = Math.floor(colWidth / (headerFontSize * 0.55));
          const truncated = text.length > maxChars ? text.slice(0, maxChars - 1) + '…' : text;
          page.drawText(truncated, {
            x: margin + c * colWidth + 6,
            y: y - rowHeight + 6,
            size: headerFontSize,
            font: boldFont,
            color: rgb(1, 1, 1),
          });
        }
        y -= rowHeight;

        // Draw Data Rows for this page
        const pageRows = dataRows.slice(dataRowIdx, dataRowIdx + rowsPerPage);
        for (let r = 0; r < pageRows.length; r++) {
          const rowData = pageRows[r];
          const isEven = r % 2 === 0;

          // Alternate row shading
          page.drawRectangle({
            x: margin,
            y: y - rowHeight,
            width: contentWidth,
            height: rowHeight,
            color: isEven ? rgb(0.97, 0.97, 0.97) : rgb(1, 1, 1),
            borderColor: rgb(0.88, 0.88, 0.88),
            borderWidth: 0.5,
          });

          for (let c = 0; c < colCount; c++) {
            const val = rowData[c] || '';
            const maxChars = Math.floor(colWidth / (fontSize * 0.55));
            const truncated = val.length > maxChars ? val.slice(0, maxChars - 1) + '…' : val;
            page.drawText(truncated, {
              x: margin + c * colWidth + 6,
              y: y - rowHeight + 6,
              size: fontSize,
              font,
              color: rgb(0.15, 0.15, 0.15),
            });
          }
          y -= rowHeight;
        }
        dataRowIdx += pageRows.length;

        // Footer: Page number & Paper Work badge
        page.drawText(`Page ${p + 1} of ${totalPages}`, {
          x: pageWidth - margin - 80,
          y: margin - 14,
          size: 8,
          font,
          color: rgb(0.5, 0.5, 0.5),
        });
        page.drawText('Paper Work • 100% In-Browser Private Export', {
          x: margin,
          y: margin - 14,
          size: 8,
          font,
          color: rgb(0.5, 0.5, 0.5),
        });
      }

      const pdfBytes = await pdfDoc.save();
      const outName = `${file.name.replace(/\.csv$/i, '')}.pdf`;
      setDocument(outName, pdfBytes, pdfDoc.getPageCount());
      setStatusMessage('CSV converted to PDF table!');
    } catch (err: any) {
      console.warn('CSV to PDF error:', err);
      setStatusMessage(err.message || 'Could not parse CSV.');
    } finally {
      setIsProcessing(false);
    }
  };

  // Flatten PDF (bakes all annotations and form fields into static high-res images)
  const handleFlattenPdf = async () => {
    if (pages.length === 0) return;
    setIsProcessing(true);
    setStatusMessage('Flattening all pages into static layers...');
    try {
      const outPdf = await PDFDocument.create();
      const scale = 2.0;

      for (let i = 0; i < pages.length; i++) {
        const page = pages[i];
        const bytes = sourceDocs[page.sourceDocId];
        const docProxy = await pdfRenderer.loadDocument(bytes, page.sourceDocId);

        const canvas = document.createElement('canvas');
        await pdfRenderer.renderPageToCanvas(
          docProxy,
          page.sourcePageIndex + 1,
          canvas,
          scale,
          page.rotation
        );

        const imgData = canvas.toDataURL('image/jpeg', 0.92);
        canvas.width = 0;
        canvas.height = 0;
        const embedded = await outPdf.embedJpg(imgData);
        const newPage = outPdf.addPage([embedded.width / scale, embedded.height / scale]);
        newPage.drawImage(embedded, {
          x: 0,
          y: 0,
          width: newPage.getWidth(),
          height: newPage.getHeight(),
        });
      }

      const bytes = await outPdf.save();
      const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' });
      triggerBlobDownload(blob, `${fileName ? fileName.replace('.pdf', '') : 'document'}_flattened.pdf`);
    } catch (err) {
      console.warn('Flatten PDF error:', err);
    } finally {
      setIsProcessing(false);
      setStatusMessage(null);
    }
  };

  return (
    <div className="p-4 bg-paper-50 dark:bg-paper-900 border-l border-paper-300 dark:border-paper-800 w-full lg:w-80 flex flex-col h-full text-sm select-none space-y-4 overflow-y-auto">
      <div className="flex items-center gap-2 font-bold text-paper-900 dark:text-paper-100">
        <FileImage className="w-4 h-4 text-accent" />
        <span>Convert &amp; Transform</span>
      </div>

      {/* 5 Mode Tabs */}
      <div className="grid grid-cols-5 border-b border-paper-300 dark:border-paper-700 text-center">
        <button
          onClick={() => setMode('to-image')}
          className={`py-1.5 px-0.5 truncate text-[10px] font-sans transition-colors border-b-2 ${
            mode === 'to-image'
              ? 'border-accent text-accent font-bold'
              : 'border-transparent text-paper-500 hover:text-paper-800'
          }`}
          title="Convert PDF to JPG/PNG images"
        >
          To Img
        </button>
        <button
          onClick={() => setMode('to-pdf')}
          className={`py-1.5 px-0.5 truncate text-[10px] font-sans transition-colors border-b-2 ${
            mode === 'to-pdf'
              ? 'border-accent text-accent font-bold'
              : 'border-transparent text-paper-500 hover:text-paper-800'
          }`}
          title="Convert images to PDF"
        >
          From Img
        </button>
        <button
          onClick={() => setMode('text')}
          className={`py-1.5 px-0.5 truncate text-[10px] font-sans transition-colors border-b-2 ${
            mode === 'text'
              ? 'border-accent text-accent font-bold'
              : 'border-transparent text-paper-500 hover:text-paper-800'
          }`}
          title="PDF to Text or TXT to PDF"
        >
          Text
        </button>
        <button
          onClick={() => setMode('csv')}
          className={`py-1.5 px-0.5 truncate text-[10px] font-sans transition-colors border-b-2 ${
            mode === 'csv'
              ? 'border-accent text-accent font-bold'
              : 'border-transparent text-paper-500 hover:text-paper-800'
          }`}
          title="Convert CSV tabular data to PDF table"
        >
          CSV
        </button>
        <button
          onClick={() => setMode('flatten')}
          className={`py-1.5 px-0.5 truncate text-[10px] font-sans transition-colors border-b-2 ${
            mode === 'flatten'
              ? 'border-accent text-accent font-bold'
              : 'border-transparent text-paper-500 hover:text-paper-800'
          }`}
          title="Flatten PDF pages into static non-editable layers"
        >
          Flatten
        </button>
      </div>

      {/* Processing Status Banner */}
      {isProcessing && statusMessage && (
        <div className="p-2.5 rounded bg-accent/10 border border-accent/30 text-accent text-xs font-sans flex items-center gap-2 animate-pulse">
          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      {/* Mode 1: PDF to Image */}
      {mode === 'to-image' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs font-sans pb-1 border-b border-paper-200 dark:border-paper-800">
            <span className="text-paper-500 truncate max-w-[170px]" title={fileName}>
              {fileName || 'Current PDF'}
            </span>
            <button
              onClick={() => pdfInputRef.current?.click()}
              className="flex items-center gap-1 text-[11px] text-accent hover:underline font-bold"
              title="Convert a different PDF"
            >
              <FolderOpen className="w-3 h-3" />
              <span>Switch PDF</span>
            </button>
          </div>

          <input
            ref={pdfInputRef}
            type="file"
            accept="application/pdf"
            className="hidden"
            onChange={handleSwitchPdf}
          />

          <div>
            <label className="block text-xs font-sans text-paper-500 mb-1">Image Format</label>
            <div className="flex gap-2">
              <button
                onClick={() => setImageFormat('png')}
                className={`flex-1 py-1 text-xs font-medium rounded border ${
                  imageFormat === 'png'
                    ? 'border-accent bg-accent text-white font-bold'
                    : 'border-paper-300 dark:border-paper-700'
                }`}
              >
                PNG (Lossless)
              </button>
              <button
                onClick={() => setImageFormat('jpeg')}
                className={`flex-1 py-1 text-xs font-medium rounded border ${
                  imageFormat === 'jpeg'
                    ? 'border-accent bg-accent text-white font-bold'
                    : 'border-paper-300 dark:border-paper-700'
                }`}
              >
                JPG (Smaller)
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-sans text-paper-500 mb-1">Resolution</label>
            <select
              value={dpi}
              onChange={(e) => setDpi(Number(e.target.value))}
              className="w-full px-2.5 py-1.5 text-xs rounded border border-paper-300 dark:border-paper-700 bg-white dark:bg-paper-950 font-sans"
            >
              <option value={72}>{copy.convert.dpiScreen}</option>
              <option value={150}>{copy.convert.dpiStandard}</option>
              <option value={300}>{copy.convert.dpiHigh}</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-sans text-paper-500 mb-1">
              Page Range (optional)
            </label>
            <input
              type="text"
              value={imageRangeInput}
              onChange={(e) => setImageRangeInput(e.target.value)}
              placeholder={`All (${pages.length} pages) e.g. 1-3, 5`}
              className="w-full px-2.5 py-1.5 text-xs rounded border border-paper-300 dark:border-paper-700 bg-white dark:bg-paper-950 font-sans"
            />
          </div>

          <div className="space-y-2 pt-2">
            <button
              onClick={handleExportSingleImage}
              disabled={isProcessing || pages.length === 0}
              className="w-full py-2 bg-paper-200 dark:bg-paper-800 hover:bg-paper-300 dark:hover:bg-paper-700 text-xs font-bold font-sans rounded border border-paper-300 dark:border-paper-700 flex items-center justify-center gap-1.5 disabled:opacity-40"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{copy.convert.downloadSingle}</span>
            </button>

            <button
              onClick={handleExportAllImagesZip}
              disabled={isProcessing || pages.length === 0}
              className="w-full py-2 bg-accent hover:bg-accent-hover text-white text-xs font-bold font-sans rounded shadow-flat-sm flex items-center justify-center gap-1.5 disabled:opacity-40"
            >
              <Archive className="w-3.5 h-3.5" />
              <span>{copy.convert.downloadZip}</span>
            </button>
          </div>
        </div>
      )}

      {/* Mode 2: Images to PDF */}
      {mode === 'to-pdf' && (
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-sans text-paper-500 mb-1">Page Format</label>
            <select
              value={pageSize}
              onChange={(e) => setPageSize(e.target.value as any)}
              className="w-full px-2.5 py-1.5 text-xs rounded border border-paper-300 dark:border-paper-700 bg-white dark:bg-paper-950 font-sans"
            >
              <option value="fit">{copy.convert.fitImage}</option>
              <option value="a4">{copy.convert.a4}</option>
              <option value="letter">{copy.convert.letter}</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-sans text-paper-500 mb-1">
              {copy.convert.margins}: {margin}px
            </label>
            <input
              type="range"
              min="0"
              max="40"
              value={margin}
              onChange={(e) => setMargin(Number(e.target.value))}
              className="w-full accent-accent"
            />
          </div>

          <label className="flex flex-col items-center justify-center border-2 border-dashed border-paper-300 dark:border-paper-700 hover:border-paper-500 rounded p-4 cursor-pointer">
            <Upload className="w-5 h-5 text-accent mb-1" />
            <span className="text-xs text-paper-700 dark:text-paper-300 font-bold">Select Images</span>
            <span className="text-[11px] text-paper-400">JPG, PNG, WebP</span>
            <input
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={handleImagesToPdf}
            />
          </label>
        </div>
      )}

      {/* Mode 3: Text & Office Tools (PDF to Text / Word / Markdown / TXT to PDF) */}
      {mode === 'text' && (
        <div className="space-y-4">
          <div className="p-3 rounded-lg border border-paper-300 dark:border-paper-700 bg-white dark:bg-paper-950 space-y-2">
            <div className="flex items-center gap-1.5 font-bold text-xs text-paper-900 dark:text-paper-100">
              <FileText className="w-4 h-4 text-accent" />
              <span>Export Document Text</span>
            </div>
            <p className="text-[11px] text-paper-500 leading-relaxed">
              Extracts all text across all {pages.length} pages into editable Office Word, Markdown, or clean plain text.
            </p>
            <div className="space-y-1.5">
              <button
                onClick={handleExportDocx}
                disabled={isProcessing || pages.length === 0}
                className="w-full py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold font-sans rounded shadow-flat-sm flex items-center justify-center gap-1.5 disabled:opacity-40"
                title="Export genuine Office Open XML (.docx) document"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export Word (.docx)</span>
              </button>
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  onClick={handleExportWord}
                  disabled={isProcessing || pages.length === 0}
                  className="w-full py-1.5 bg-paper-200 dark:bg-paper-800 hover:bg-paper-300 dark:hover:bg-paper-700 text-paper-900 dark:text-paper-100 text-[11px] font-bold font-sans rounded border border-paper-300 dark:border-paper-700 flex items-center justify-center gap-1 disabled:opacity-40"
                  title="Legacy Word HTML (.doc)"
                >
                  <span>.doc</span>
                </button>
                <button
                  onClick={handleExportText}
                  disabled={isProcessing || pages.length === 0}
                  className="w-full py-1.5 bg-paper-200 dark:bg-paper-800 hover:bg-paper-300 dark:hover:bg-paper-700 text-paper-900 dark:text-paper-100 text-[11px] font-bold font-sans rounded border border-paper-300 dark:border-paper-700 flex items-center justify-center gap-1 disabled:opacity-40"
                >
                  <span>.txt</span>
                </button>
                <button
                  onClick={handleExportMarkdown}
                  disabled={isProcessing || pages.length === 0}
                  className="w-full py-1.5 bg-paper-200 dark:bg-paper-800 hover:bg-paper-300 dark:hover:bg-paper-700 text-paper-900 dark:text-paper-100 text-[11px] font-bold font-sans rounded border border-paper-300 dark:border-paper-700 flex items-center justify-center gap-1 disabled:opacity-40"
                >
                  <span>.md</span>
                </button>
              </div>
            </div>
          </div>

          <div className="p-3 rounded-lg border border-paper-300 dark:border-paper-700 bg-white dark:bg-paper-950 space-y-2">
            <div className="flex items-center gap-1.5 font-bold text-xs text-paper-900 dark:text-paper-100">
              <Upload className="w-4 h-4 text-accent" />
              <span>Convert Text / Markdown to PDF</span>
            </div>
            <p className="text-[11px] text-paper-500 leading-relaxed">
              Convert any plain text or Markdown document (.txt, .md) into cleanly formatted, printable PDF pages.
            </p>
            <label className="w-full py-2 bg-accent hover:bg-accent-hover text-white text-xs font-bold font-sans rounded shadow-flat-sm flex items-center justify-center gap-1.5 cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>Choose .txt or .md File</span>
              <input
                ref={txtInputRef}
                type="file"
                accept=".txt,.md,text/plain,text/markdown"
                className="hidden"
                onChange={handleTxtToPdf}
              />
            </label>
          </div>
        </div>
      )}

      {/* Mode 4: CSV & Spreadsheet Tools */}
      {mode === 'csv' && (
        <div className="space-y-4">
          <div className="p-3 rounded-lg border border-paper-300 dark:border-paper-700 bg-white dark:bg-paper-950 space-y-2">
            <div className="flex items-center gap-1.5 font-bold text-xs text-paper-900 dark:text-paper-100">
              <Table className="w-4 h-4 text-accent" />
              <span>Extract PDF Tables to CSV</span>
            </div>
            <p className="text-[11px] text-paper-500 leading-relaxed">
              Scans all {pages.length} pages for horizontal tabular rows and exports them as a clean comma-separated values file (.csv).
            </p>
            <button
              onClick={handleExportPdfTablesToCsv}
              disabled={isProcessing || pages.length === 0}
              className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold font-sans rounded shadow-flat-sm flex items-center justify-center gap-1.5 disabled:opacity-40"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download CSV Spreadsheet</span>
            </button>
          </div>

          <div className="p-3.5 rounded-lg border border-paper-300 dark:border-paper-700 bg-white dark:bg-paper-950 space-y-3">
            <div className="flex items-center gap-2 font-bold text-xs text-paper-900 dark:text-paper-100">
              <Table className="w-4 h-4 text-accent" />
              <span>Convert CSV to PDF Table</span>
            </div>
            <p className="text-[11px] text-paper-600 dark:text-paper-400 leading-relaxed">
              Transforms raw spreadsheet data into a styled vector table with alternating row shading, headers, and pagination.
            </p>

            <div className="space-y-2 pt-1 border-t border-paper-200 dark:border-paper-800 text-xs font-sans">
              <div>
                <label className="block text-[11px] text-paper-500 mb-1">Delimiter</label>
                <div className="grid grid-cols-3 gap-1">
                  {[
                    { id: ',' as const, label: 'Comma (,)' },
                    { id: ';' as const, label: 'Semicolon (;)' },
                    { id: '\t' as const, label: 'Tab' },
                  ].map((d) => (
                    <button
                      key={d.id}
                      onClick={() => setCsvDelimiter(d.id)}
                      className={`py-1 text-[10px] rounded border text-center ${
                        csvDelimiter === d.id
                          ? 'border-accent bg-accent text-white font-bold'
                          : 'border-paper-300 dark:border-paper-700 text-paper-700 dark:text-paper-300'
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-paper-500 mb-1">Page Orientation</label>
                <div className="grid grid-cols-2 gap-1">
                  <button
                    onClick={() => setCsvOrientation('landscape')}
                    className={`py-1 text-[10px] rounded border text-center ${
                      csvOrientation === 'landscape'
                        ? 'border-accent bg-accent text-white font-bold'
                        : 'border-paper-300 dark:border-paper-700 text-paper-700 dark:text-paper-300'
                    }`}
                  >
                    Landscape (Wide)
                  </button>
                  <button
                    onClick={() => setCsvOrientation('portrait')}
                    className={`py-1 text-[10px] rounded border text-center ${
                      csvOrientation === 'portrait'
                        ? 'border-accent bg-accent text-white font-bold'
                        : 'border-paper-300 dark:border-paper-700 text-paper-700 dark:text-paper-300'
                    }`}
                  >
                    Portrait (Tall)
                  </button>
                </div>
              </div>
            </div>

            <label className="w-full py-2.5 bg-accent hover:bg-accent-hover text-white text-xs font-bold font-sans rounded shadow-flat-sm flex items-center justify-center gap-1.5 cursor-pointer mt-2">
              <Upload className="w-3.5 h-3.5" />
              <span>Choose .csv File</span>
              <input
                ref={csvInputRef}
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={handleCsvToPdf}
              />
            </label>
          </div>
        </div>
      )}

      {/* Mode 5: Flatten PDF */}
      {mode === 'flatten' && (
        <div className="space-y-4">
          <div className="p-3.5 rounded-lg border border-paper-300 dark:border-paper-700 bg-white dark:bg-paper-950 space-y-2.5">
            <div className="flex items-center gap-2 font-bold text-xs text-paper-900 dark:text-paper-100">
              <Layers className="w-4 h-4 text-accent" />
              <span>Flatten PDF Layers</span>
            </div>
            <p className="text-[11px] text-paper-600 dark:text-paper-400 leading-relaxed">
              Bakes all annotations, signatures, form fields, and redactions directly into the document's page raster.
            </p>
            <ul className="text-[11px] text-paper-500 space-y-1 font-sans list-disc list-inside">
              <li>Form fields cannot be filled or modified</li>
              <li>Signatures cannot be selected or copied</li>
              <li>Permanent rendering on all devices</li>
            </ul>
            <button
              onClick={handleFlattenPdf}
              disabled={isProcessing || pages.length === 0}
              className="w-full py-2 bg-accent hover:bg-accent-hover text-white text-xs font-bold font-sans rounded shadow-flat-sm flex items-center justify-center gap-1.5 disabled:opacity-40"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Export Flattened PDF</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
