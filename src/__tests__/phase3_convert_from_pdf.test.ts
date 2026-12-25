import { describe, it, expect } from 'vitest';
import JSZip from 'jszip';
import {
  detectScannedPages,
  formatPagesAsPlainText,
  formatPagesAsMarkdown,
  formatPagesAsHtml,
  generateBasicPptxBytes,
} from '../services/convertFromPdfService';
import { generateDocxBytes } from '../services/docxExporter';
import { convertDocxToPdf } from '../services/convertToPdfService';
import { verifyPdfOutput } from '../services/engine/pdfEngine';

describe('Round 16 Phase 3: Convert from PDF', () => {
  const samplePages = [
    {
      pageNumber: 1,
      lines: [
        { str: 'Quarterly Report', x: 50, y: 40, width: 120, height: 20, fontName: 'Helvetica-Bold' },
        { str: 'Revenue <rose> & stabilized.', x: 50, y: 80, width: 180, height: 11, fontName: 'Helvetica' },
      ],
    },
    {
      pageNumber: 2,
      lines: [], // Simulated scanned/blank page
    },
  ];

  it('detects scanned/empty pages for OCR hand-off', () => {
    expect(detectScannedPages(samplePages)).toEqual([2]);
  });

  it('formats reading-order Plain Text, Markdown headings, and XSS-safe HTML', () => {
    const txt = formatPagesAsPlainText(samplePages);
    expect(txt).toContain('--- Page 1 ---');
    expect(txt).toContain('Quarterly Report');

    const md = formatPagesAsMarkdown(samplePages);
    expect(md).toContain('## Page 1');
    expect(md).toContain('### Quarterly Report');

    const html = formatPagesAsHtml('Report <Draft>', samplePages);
    expect(html).toContain('&lt;Draft&gt;');
    expect(html).toContain('&lt;rose&gt; &amp; stabilized.');
    expect(html).not.toContain('<script');
  });

  it('generates a valid basic OOXML .pptx archive with slide image and speaker notes', async () => {
    const pngBytes = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      'base64'
    );
    const pptxBytes = await generateBasicPptxBytes([
      { pngBytes: new Uint8Array(pngBytes), notesText: 'Slide 1 notes & details' },
    ]);
    const zip = await JSZip.loadAsync(pptxBytes);
    expect(zip.file('[Content_Types].xml')).not.toBeNull();
    expect(zip.file('ppt/presentation.xml')).not.toBeNull();
    expect(zip.file('ppt/slides/slide1.xml')).not.toBeNull();
    expect(zip.file('ppt/media/image1.png')).not.toBeNull();
    const notesXml = await zip.file('ppt/notesSlides/notesSlide1.xml')!.async('string');
    expect(notesXml).toContain('Slide 1 notes &amp; details');
  });

  it('round-trips PDF text -> DOCX (Phase 3) -> PDF (Phase 2) cleanly', async () => {
    const docxBytes = await generateDocxBytes('Quarterly Report', samplePages.slice(0, 1));
    const backToPdf = await convertDocxToPdf(docxBytes);
    expect((await verifyPdfOutput(backToPdf.bytes, backToPdf.pageCount)).ok).toBe(true);
  });
});
