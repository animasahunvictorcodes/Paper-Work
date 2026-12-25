/**
 * Local Convert-from-PDF Service (Round 16 Phase 3)
 *
 * Produces:
 * - Reading-order Plain Text (.txt)
 * - Structured Markdown (.md) with heading heuristics
 * - Escaped semantic HTML (.html) with zero scripts
 * - Basic OOXML PowerPoint (.pptx) with one page image per slide + extracted text in speaker notes
 * - Scanned-page detection helper for OCR hand-off
 */

import JSZip from 'jszip';
import type { DocxPageInput } from './docxExporter';

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeXml(str: string): string {
  return escapeHtml(str).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
}

export function detectScannedPages(pages: DocxPageInput[]): number[] {
  const scanned: number[] = [];
  for (const page of pages) {
    const charCount = page.lines.reduce((sum, run) => sum + (run.str?.trim().length || 0), 0);
    if (charCount < 10) {
      scanned.push(page.pageNumber);
    }
  }
  return scanned;
}

export function formatPagesAsPlainText(pages: DocxPageInput[]): string {
  return pages
    .map((p) => {
      const sorted = [...p.lines].sort((a, b) => a.y - b.y || a.x - b.x);
      const body = sorted.map((l) => l.str).join(' ').replace(/\s+/g, ' ').trim();
      return `--- Page ${p.pageNumber} ---\n${body}`;
    })
    .join('\n\n');
}

export function formatPagesAsMarkdown(pages: DocxPageInput[]): string {
  const out: string[] = [];
  for (const page of pages) {
    out.push(`## Page ${page.pageNumber}`);
    const sorted = [...page.lines].sort((a, b) => a.y - b.y || a.x - b.x);
    let currentY: number | null = null;
    let buf: string[] = [];
    let maxH = 11;

    const flush = () => {
      const text = buf.join(' ').replace(/\s+/g, ' ').trim();
      if (text) {
        if (maxH >= 16) out.push(`### ${text}`);
        else out.push(text);
      }
      buf = [];
      maxH = 11;
    };

    for (const run of sorted) {
      if (currentY !== null && Math.abs(run.y - currentY) > 6) {
        flush();
      }
      currentY = run.y;
      if (run.str) buf.push(run.str);
      if (run.height && run.height > maxH) maxH = run.height;
    }
    flush();
    out.push('');
  }
  return out.join('\n');
}

export function formatPagesAsHtml(title: string, pages: DocxPageInput[]): string {
  const sections = pages
    .map((page) => {
      const sorted = [...page.lines].sort((a, b) => a.y - b.y || a.x - b.x);
      const text = escapeHtml(sorted.map((l) => l.str).join(' ').replace(/\s+/g, ' ').trim());
      return `<section><h2>Page ${page.pageNumber}</h2><p>${text}</p></section>`;
    })
    .join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>${escapeHtml(title)}</title>
</head>
<body>
<h1>${escapeHtml(title)}</h1>
${sections}
</body>
</html>`;
}

export interface PptxSlideInput {
  pngBytes: Uint8Array;
  notesText: string;
}

/**
 * Generates a valid basic OOXML .pptx archive:
 * one full-bleed slide image per PDF page with extracted text placed in speaker notes.
 */
export async function generateBasicPptxBytes(slides: PptxSlideInput[]): Promise<Uint8Array> {
  if (!slides.length) {
    throw new Error('At least one slide is required to generate a .pptx file.');
  }

  const zip = new JSZip();
  const contentTypeOverrides: string[] = [
    '<Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>',
  ];
  const presRels: string[] = [];
  const slideIds: string[] = [];

  for (let i = 0; i < slides.length; i++) {
    const n = i + 1;
    const rId = `rId${n}`;
    contentTypeOverrides.push(
      `<Override PartName="/ppt/slides/slide${n}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`
    );
    contentTypeOverrides.push(
      `<Override PartName="/ppt/notesSlides/notesSlide${n}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.notesSlide+xml"/>`
    );
    presRels.push(
      `<Relationship Id="${rId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${n}.xml"/>`
    );
    slideIds.push(`<p:sldId id="${255 + n}" r:id="${rId}"/>`);

    zip.file(`ppt/media/image${n}.png`, slides[i].pngBytes);
    zip.file(
      `ppt/slides/slide${n}.xml`,
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld>
    <p:spTree>
      <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
      <p:grpSpPr/>
      <p:pic>
        <p:nvPicPr><p:cNvPr id="2" name="Page ${n}"/><p:cNvPicPr/><p:nvPr/></p:nvPicPr>
        <p:blipFill><a:blip r:embed="rIdImg"/><a:stretch><a:fillRect/></a:stretch></p:blipFill>
        <p:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="9144000" cy="6858000"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr>
      </p:pic>
    </p:spTree>
  </p:cSld>
</p:sld>`
    );
    zip.file(
      `ppt/slides/_rels/slide${n}.xml.rels`,
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rIdImg" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/image${n}.png"/>
  <Relationship Id="rIdNotes" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/notesSlide" Target="../notesSlides/notesSlide${n}.xml"/>
</Relationships>`
    );
    zip.file(
      `ppt/notesSlides/notesSlide${n}.xml`,
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:notes xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld>
    <p:spTree>
      <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
      <p:grpSpPr/>
      <p:sp>
        <p:nvSpPr><p:cNvPr id="2" name="Notes"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr>
        <p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:t>${escapeXml(slides[i].notesText || '')}</a:t></a:r></a:p></p:txBody>
      </p:sp>
    </p:spTree>
  </p:cSld>
</p:notes>`
    );
  }

  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Default Extension="png" ContentType="image/png"/>
  ${contentTypeOverrides.join('\n  ')}
</Types>`
  );
  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>
</Relationships>`
  );
  zip.file(
    'ppt/presentation.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:sldIdLst>${slideIds.join('')}</p:sldIdLst>
  <p:sldSz cx="9144000" cy="6858000"/>
</p:presentation>`
  );
  zip.file(
    'ppt/_rels/presentation.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${presRels.join('\n  ')}
</Relationships>`
  );

  return zip.generateAsync({ type: 'uint8array' });
}
