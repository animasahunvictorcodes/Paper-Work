import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import JSZip from 'jszip';
import {
  convertTextToPdf,
  convertMarkdownToPdf,
  convertHtmlToPdf,
  convertCsvToPdf,
  convertDocxToPdf,
  parseCsvRows,
} from '../services/convertToPdfService';
import { verifyPdfOutput } from '../services/engine/pdfEngine';

const corpusDir = path.resolve(process.cwd(), 'test', 'corpus');
const readCorpus = (name: string) => new Uint8Array(fs.readFileSync(path.join(corpusDir, name)));

describe('Round 16 Phase 2: Convert to PDF', () => {
  it('converts plain text and Markdown into verified selectable PDFs', async () => {
    const txtRes = await convertTextToPdf('Hello Paper Work\nLine two with — smart punctuation.');
    expect((await verifyPdfOutput(txtRes.bytes, txtRes.pageCount)).ok).toBe(true);
    expect(txtRes.fidelity.mode).toBe('parity');

    const mdRes = await convertMarkdownToPdf(
      '# Title\n\n## Subtitle\n\n- Bullet one\n- Bullet two\n\n---\n\n```ts\nconst x = 1;\n```'
    );
    expect((await verifyPdfOutput(mdRes.bytes, mdRes.pageCount)).ok).toBe(true);
    expect(mdRes.fidelity.mode).toBe('basic');
  });

  it('strips scripts/iframes in sandboxed HTML conversion and reports unsupported tags', async () => {
    const htmlRes = await convertHtmlToPdf(
      '<h1>Safe Title</h1><script>alert("xss")</script><p>Body text</p><img src="https://example.com/a.png" />'
    );
    expect((await verifyPdfOutput(htmlRes.bytes, htmlRes.pageCount)).ok).toBe(true);
    expect(htmlRes.fidelity.unsupportedElements).toContain('JavaScript (stripped for safety)');
    expect(htmlRes.fidelity.unsupportedElements).toContain('External/inline images');
  });

  it('parses quoted CSV rows and produces a paginated landscape table PDF', async () => {
    const csvText = fs.readFileSync(path.join(corpusDir, 'sample_basic.csv'), 'utf-8');
    expect(parseCsvRows('A,"B, C",D\n1,2,3')).toEqual([
      ['A', 'B, C', 'D'],
      ['1', '2', '3'],
    ]);
    const res = await convertCsvToPdf(csvText, { title: 'Sample CSV' });
    expect((await verifyPdfOutput(res.bytes, res.pageCount)).ok).toBe(true);
  });

  it('converts corpus sample_basic.docx into a valid PDF with fidelity report', async () => {
    const docxBytes = readCorpus('sample_basic.docx');
    const res = await convertDocxToPdf(docxBytes);
    expect((await verifyPdfOutput(res.bytes, res.pageCount)).ok).toBe(true);
    expect(res.fidelity.mode).toBe('basic');
  });

  it('accurately reports unsupported DOCX features (text boxes, charts, equations)', async () => {
    const zip = new JSZip();
    zip.folder('word')?.file(
      'document.xml',
      `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math">
        <w:body>
          <w:p><w:r><w:t>Hello</w:t></w:r></w:p>
          <w:p><w:txbxContent><w:p><w:r><w:t>Box</w:t></w:r></w:p></w:txbxContent></w:p>
          <w:p><c:chart /></w:p>
          <w:p><m:oMath /></w:p>
        </w:body>
      </w:document>`
    );
    const bytes = await zip.generateAsync({ type: 'uint8array' });
    const res = await convertDocxToPdf(bytes);
    expect((await verifyPdfOutput(res.bytes, res.pageCount)).ok).toBe(true);
    expect(res.fidelity.unsupportedElements).toContain('Text boxes');
    expect(res.fidelity.unsupportedElements).toContain('Charts');
    expect(res.fidelity.unsupportedElements).toContain('Equations');
  });
});
