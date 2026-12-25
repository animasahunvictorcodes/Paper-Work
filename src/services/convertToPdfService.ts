/**
 * Local Convert-to-PDF Service (Round 16 Phase 2)
 *
 * 100% client-side, zero uploads, zero external requests, zero script execution.
 * Converts:
 * - Plain text (.txt) -> selectable PDF
 * - Markdown (.md) -> selectable PDF
 * - Sandboxed HTML (.html) -> selectable PDF (strips scripts/styles/iframes)
 * - CSV (.csv) -> paginated table PDF with gridlines & repeated header row
 * - Word (.docx) basic -> selectable PDF with headings, paragraphs, tables, and Fidelity Report
 */

import JSZip from 'jszip';
import { PDFDocument, StandardFonts, rgb, PDFFont, PDFPage } from 'pdf-lib';

export interface FidelityReport {
  mode: 'basic' | 'parity';
  summary: string;
  unsupportedElements: string[];
  warnings: string[];
}

export interface ConvertPdfResult {
  bytes: Uint8Array;
  pageCount: number;
  fidelity: FidelityReport;
}

export interface TextLayoutOptions {
  title?: string;
  pageSize?: 'a4' | 'letter';
  orientation?: 'portrait' | 'landscape';
  marginPt?: number;
  fontSize?: number;
  gridlines?: boolean;
  repeatHeader?: boolean;
}

function getPageDims(opts: TextLayoutOptions = {}): { width: number; height: number } {
  const base = opts.pageSize === 'letter' ? { width: 612, height: 792 } : { width: 595.28, height: 841.89 };
  return opts.orientation === 'landscape'
    ? { width: base.height, height: base.width }
    : base;
}

/**
 * Replace characters unsupported by WinAnsi StandardFonts so pdf-lib never throws
 * on arbitrary Unicode punctuation or emojis inside user text/HTML/DOCX.
 */
function sanitizeWinAnsi(text: string): string {
  return text
    .replace(/\u2018|\u2019/g, "'")
    .replace(/\u201C|\u201D/g, '"')
    .replace(/\u2013|\u2014/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u2022/g, '*')
    .replace(/\t/g, '  ')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '?');
}

function wrapText(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const clean = sanitizeWinAnsi(text).replace(/\r\n/g, '\n');
  const lines: string[] = [];
  for (const para of clean.split('\n')) {
    if (!para.trim()) {
      lines.push('');
      continue;
    }
    const words = para.split(/\s+/);
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

class SimplePdfWriter {
  doc: PDFDocument;
  regular!: PDFFont;
  bold!: PDFFont;
  mono!: PDFFont;
  page!: PDFPage;
  width: number;
  height: number;
  margin: number;
  y: number;

  private constructor(doc: PDFDocument, opts: TextLayoutOptions) {
    this.doc = doc;
    const dims = getPageDims(opts);
    this.width = dims.width;
    this.height = dims.height;
    this.margin = opts.marginPt ?? 48;
    this.y = this.height - this.margin;
  }

  static async create(opts: TextLayoutOptions = {}): Promise<SimplePdfWriter> {
    const doc = await PDFDocument.create();
    if (opts.title) doc.setTitle(opts.title);
    const writer = new SimplePdfWriter(doc, opts);
    writer.regular = await doc.embedFont(StandardFonts.Helvetica);
    writer.bold = await doc.embedFont(StandardFonts.HelveticaBold);
    writer.mono = await doc.embedFont(StandardFonts.Courier);
    writer.addPage();
    return writer;
  }

  addPage(): void {
    this.page = this.doc.addPage([this.width, this.height]);
    this.y = this.height - this.margin;
  }

  ensureSpace(needed: number): void {
    if (this.y - needed < this.margin) {
      this.addPage();
    }
  }

  get contentWidth(): number {
    return Math.max(80, this.width - this.margin * 2);
  }

  drawParagraph(text: string, size = 11, font: PDFFont = this.regular, indent = 0, gapAfter = 4): void {
    const lineHeight = size * 1.38;
    const lines = wrapText(text, font, size, Math.max(60, this.contentWidth - indent));
    for (const line of lines) {
      this.ensureSpace(lineHeight);
      if (line) {
        this.page.drawText(line, {
          x: this.margin + indent,
          y: this.y - size,
          size,
          font,
          color: rgb(0.12, 0.12, 0.12),
        });
      }
      this.y -= lineHeight;
    }
    this.y -= gapAfter;
  }

  drawTable(rows: string[][], options?: { gridlines?: boolean; repeatHeader?: boolean }): void {
    if (!rows.length) return;
    const colCount = Math.max(...rows.map((r) => r.length), 1);
    const colWidth = this.contentWidth / colCount;
    const fontSize = Math.max(7.5, Math.min(10, colWidth / 12));
    const rowHeight = fontSize * 2.1;
    const showGrid = options?.gridlines ?? true;

    const renderRow = (cells: string[], isHeader: boolean) => {
      this.ensureSpace(rowHeight);
      const topY = this.y;
      if (isHeader) {
        this.page.drawRectangle({
          x: this.margin,
          y: topY - rowHeight,
          width: this.contentWidth,
          height: rowHeight,
          color: rgb(0.93, 0.93, 0.95),
        });
      }
      for (let c = 0; c < colCount; c++) {
        const raw = sanitizeWinAnsi(cells[c] ?? '');
        const maxChars = Math.max(4, Math.floor((colWidth - 8) / (fontSize * 0.55)));
        const clipped = raw.length > maxChars ? `${raw.slice(0, maxChars - 1)}...` : raw;
        const f = isHeader ? this.bold : this.regular;
        this.page.drawText(clipped, {
          x: this.margin + c * colWidth + 4,
          y: topY - rowHeight + (rowHeight - fontSize) / 2,
          size: fontSize,
          font: f,
          color: rgb(0.1, 0.1, 0.1),
        });
        if (showGrid) {
          this.page.drawRectangle({
            x: this.margin + c * colWidth,
            y: topY - rowHeight,
            width: colWidth,
            height: rowHeight,
            borderColor: rgb(0.75, 0.75, 0.78),
            borderWidth: 0.5,
          });
        }
      }
      this.y -= rowHeight;
    };

    const header = rows[0];
    renderRow(header, true);
    for (let i = 1; i < rows.length; i++) {
      if (this.y - rowHeight < this.margin) {
        this.addPage();
        if (options?.repeatHeader) {
          renderRow(header, true);
        }
      }
      renderRow(rows[i], false);
    }
    this.y -= 8;
  }

  async save(): Promise<Uint8Array> {
    return this.doc.save({ useObjectStreams: true });
  }
}

export async function convertTextToPdf(
  text: string,
  options: TextLayoutOptions = {}
): Promise<ConvertPdfResult> {
  const writer = await SimplePdfWriter.create(options);
  writer.drawParagraph(text || ' ', options.fontSize ?? 11, writer.regular, 0, 2);
  const bytes = await writer.save();
  return {
    bytes,
    pageCount: writer.doc.getPageCount(),
    fidelity: {
      mode: 'parity',
      summary: 'Plain text converted to selectable PDF locally.',
      unsupportedElements: [],
      warnings: ['Characters outside WinAnsi Latin-1 are replaced with "?".'],
    },
  };
}

export async function convertMarkdownToPdf(
  markdown: string,
  options: TextLayoutOptions = {}
): Promise<ConvertPdfResult> {
  const writer = await SimplePdfWriter.create(options);
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  let inCode = false;

  for (const rawLine of lines) {
    if (rawLine.trim().startsWith('```')) {
      inCode = !inCode;
      continue;
    }
    if (inCode) {
      writer.drawParagraph(rawLine || ' ', 9.5, writer.mono, 12, 1);
      continue;
    }
    const line = rawLine.trim();
    if (!line) {
      writer.y -= 6;
      continue;
    }
    if (line.startsWith('### ')) {
      writer.drawParagraph(line.slice(4), 13, writer.bold, 0, 4);
    } else if (line.startsWith('## ')) {
      writer.drawParagraph(line.slice(3), 15, writer.bold, 0, 6);
    } else if (line.startsWith('# ')) {
      writer.drawParagraph(line.slice(2), 18, writer.bold, 0, 8);
    } else if (/^[-*]\s+/.test(line)) {
      writer.drawParagraph(`* ${line.slice(2)}`, 11, writer.regular, 14, 3);
    } else if (/^-{3,}$/.test(line)) {
      writer.ensureSpace(12);
      writer.page.drawLine({
        start: { x: writer.margin, y: writer.y - 4 },
        end: { x: writer.width - writer.margin, y: writer.y - 4 },
        thickness: 0.75,
        color: rgb(0.75, 0.75, 0.78),
      });
      writer.y -= 12;
    } else {
      const stripped = line.replace(/\*\*([^*]+)\*\*/g, '$1').replace(/\*([^*]+)\*/g, '$1');
      writer.drawParagraph(stripped, 11, writer.regular, 0, 4);
    }
  }

  const bytes = await writer.save();
  return {
    bytes,
    pageCount: writer.doc.getPageCount(),
    fidelity: {
      mode: 'basic',
      summary: 'Markdown rendered with headings, lists, code blocks, and selectable text.',
      unsupportedElements: ['Complex CSS/HTML embeds', 'Remote images'],
      warnings: ['No external images or scripts are fetched.'],
    },
  };
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ');
}

export async function convertHtmlToPdf(
  html: string,
  options: TextLayoutOptions = {}
): Promise<ConvertPdfResult> {
  // Strictly strip scripts, styles, iframes, and objects (zero execution, zero network egress)
  const sanitized = html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, '')
    .replace(/<object[\s\S]*?<\/object>/gi, '');

  const unsupported: string[] = [];
  if (/<img\b/i.test(sanitized)) unsupported.push('External/inline images');
  if (/<svg\b/i.test(sanitized)) unsupported.push('SVG vector graphics');
  if (/<script\b/i.test(html)) unsupported.push('JavaScript (stripped for safety)');

  const writer = await SimplePdfWriter.create(options);
  const blocks = sanitized
    .replace(/<\/?(h[1-6]|p|li|tr|div|br)\b[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .split('\n')
    .map((b) => decodeHtmlEntities(b).trim())
    .filter(Boolean);

  for (const block of blocks) {
    writer.drawParagraph(block, 11, writer.regular, 0, 4);
  }
  if (blocks.length === 0) {
    writer.drawParagraph(' ', 11);
  }

  const bytes = await writer.save();
  return {
    bytes,
    pageCount: writer.doc.getPageCount(),
    fidelity: {
      mode: 'basic',
      summary: 'Sandboxed HTML converted to selectable text PDF.',
      unsupportedElements: unsupported,
      warnings: ['HTML layout is simplified; CSS positioning and external assets are not loaded.'],
    },
  };
}

export function parseCsvRows(csvText: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const ch = csvText[i];
    if (inQuotes) {
      if (ch === '"' && csvText[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field.trim());
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && csvText[i + 1] === '\n') i++;
      row.push(field.trim());
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  row.push(field.trim());
  if (row.some((c) => c.length > 0)) rows.push(row);
  return rows;
}

export async function convertCsvToPdf(
  csvText: string,
  options: TextLayoutOptions = {}
): Promise<ConvertPdfResult> {
  const rows = parseCsvRows(csvText);
  const writer = await SimplePdfWriter.create({
    orientation: 'landscape',
    gridlines: true,
    repeatHeader: true,
    ...options,
  });
  if (options.title) {
    writer.drawParagraph(options.title, 14, writer.bold, 0, 8);
  }
  writer.drawTable(rows, {
    gridlines: options.gridlines ?? true,
    repeatHeader: options.repeatHeader ?? true,
  });
  const bytes = await writer.save();
  return {
    bytes,
    pageCount: writer.doc.getPageCount(),
    fidelity: {
      mode: 'basic',
      summary: `Converted ${rows.length} CSV row(s) into a paginated table PDF.`,
      unsupportedElements: ['Formulas/charts (CSV is plain data)'],
      warnings: [],
    },
  };
}

function unescapeXml(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

function extractParagraphText(pXml: string): string {
  const texts: string[] = [];
  const regex = /<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(pXml)) !== null) {
    texts.push(unescapeXml(match[1]));
  }
  return texts.join('').trim();
}

export async function convertDocxToPdf(
  docxBytes: Uint8Array,
  options: TextLayoutOptions = {}
): Promise<ConvertPdfResult> {
  const zip = await JSZip.loadAsync(docxBytes);
  const docFile = zip.file('word/document.xml');
  if (!docFile) {
    throw new Error('Not a valid .docx file (missing word/document.xml). If this is a legacy .doc file, save it as .docx first.');
  }

  const xml = await docFile.async('string');
  const unsupported: string[] = [];
  if (/<w:txbxContent\b/.test(xml)) unsupported.push('Text boxes');
  if (/<c:chart\b/.test(xml) || Object.keys(zip.files).some((k) => k.startsWith('word/charts/'))) {
    unsupported.push('Charts');
  }
  if (/<dgm:/.test(xml) || Object.keys(zip.files).some((k) => k.startsWith('word/diagrams/'))) {
    unsupported.push('SmartArt diagrams');
  }
  if (/<m:oMath\b/.test(xml)) unsupported.push('Equations');
  if (/<w:commentRangeStart\b/.test(xml) || zip.file('word/comments.xml')) {
    unsupported.push('Comments (omitted)');
  }
  if (/<w:ins\b|<w:del\b/.test(xml)) {
    unsupported.push('Tracked changes (shown inline)');
  }
  if (zip.file('word/footnotes.xml')) unsupported.push('Footnotes');

  const writer = await SimplePdfWriter.create(options);

  // Extract body-level blocks in document order: tables (<w:tbl>) and paragraphs (<w:p>)
  const blockRegex = /<w:tbl\b[\s\S]*?<\/w:tbl>|<w:p\b[\s\S]*?<\/w:p>/g;
  let blockMatch: RegExpExecArray | null;
  while ((blockMatch = blockRegex.exec(xml)) !== null) {
    const chunk = blockMatch[0];
    if (chunk.startsWith('<w:tbl')) {
      const rows: string[][] = [];
      const trRegex = /<w:tr\b[\s\S]*?<\/w:tr>/g;
      let trMatch: RegExpExecArray | null;
      while ((trMatch = trRegex.exec(chunk)) !== null) {
        const cells: string[] = [];
        const tcRegex = /<w:tc\b[\s\S]*?<\/w:tc>/g;
        let tcMatch: RegExpExecArray | null;
        while ((tcMatch = tcRegex.exec(trMatch[0])) !== null) {
          cells.push(extractParagraphText(tcMatch[0]));
        }
        if (cells.length > 0) rows.push(cells);
      }
      writer.drawTable(rows, { gridlines: true, repeatHeader: false });
    } else {
      const text = extractParagraphText(chunk);
      if (!text) {
        writer.y -= 6;
        continue;
      }
      const isH1 = /w:pStyle\s+w:val="Heading1"/i.test(chunk);
      const isH2 = /w:pStyle\s+w:val="Heading2"/i.test(chunk);
      const isList = /<w:numPr\b/i.test(chunk);
      const hasBoldRun = /<w:b(?:\s*\/|\s+w:val="(?:true|1)")/i.test(chunk) && !/<w:r><w:t/.test(chunk);
      if (isH1) {
        writer.drawParagraph(text, 17, writer.bold, 0, 7);
      } else if (isH2) {
        writer.drawParagraph(text, 14, writer.bold, 0, 5);
      } else if (isList) {
        writer.drawParagraph(`* ${text}`, 11, writer.regular, 14, 3);
      } else {
        writer.drawParagraph(text, 11, hasBoldRun ? writer.bold : writer.regular, 0, 4);
      }
    }
  }

  const bytes = await writer.save();
  return {
    bytes,
    pageCount: writer.doc.getPageCount(),
    fidelity: {
      mode: 'basic',
      summary: 'Word (.docx) converted locally with basic layout (headings, paragraphs, lists, and tables).',
      unsupportedElements: unsupported,
      warnings: ['Layout may differ from Microsoft Word. Fonts are substituted with standard PDF fonts.'],
    },
  };
}
