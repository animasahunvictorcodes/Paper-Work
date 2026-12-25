/**
 * Round 16 Test Corpus Generator (A7)
 *
 * Self-generates all PDF, Office (.docx), and CSV fixtures under test/corpus/
 * with zero third-party copyrighted files.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PDFDocument, StandardFonts, rgb, degrees, PDFName } from 'pdf-lib';
import JSZip from 'jszip';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const corpusDir = __dirname;

function writeFixture(name, bytes) {
  fs.writeFileSync(path.join(corpusDir, name), bytes);
  console.log(`✓ ${name} (${(bytes.byteLength / 1024).toFixed(1)} KB)`);
}

async function generateTextPdf(pageCount, title, labelPrefix) {
  const doc = await PDFDocument.create();
  doc.setTitle(title);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  for (let i = 0; i < pageCount; i++) {
    const page = doc.addPage([595.28, 841.89]);
    page.drawText(`${labelPrefix} — Page ${i + 1} of ${pageCount}`, {
      x: 50,
      y: 780,
      size: 18,
      font: bold,
      color: rgb(0.1, 0.1, 0.1),
    });
    page.drawText(`Sample paragraph for ${labelPrefix}. Generated locally for Paper Work corpus tests.`, {
      x: 50,
      y: 740,
      size: 11,
      font,
      color: rgb(0.2, 0.2, 0.2),
    });
  }
  return doc.save({ useObjectStreams: true });
}

async function generateImageHeavyPdf(pageCount) {
  const doc = await PDFDocument.create();
  // 4x4 valid PNG repeated cleanly so fixture stays compact in repo while exercising image stream handling
  const pngBase64 =
    'iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAIAAAAmkwkpAAAADklEQVR42mP8z8AARMAgABkC/0G66e0AAAAASUVORK5CYII=';
  const imgBytes = Buffer.from(pngBase64, 'base64');
  const font = await doc.embedFont(StandardFonts.Helvetica);

  for (let i = 0; i < pageCount; i++) {
    const page = doc.addPage([595.28, 841.89]);
    const embedded = await doc.embedPng(imgBytes);
    page.drawImage(embedded, { x: 40, y: 200, width: 515, height: 515 });
    page.drawText(`Image Page ${i + 1}`, { x: 40, y: 760, size: 16, font });
  }
  return doc.save({ useObjectStreams: true });
}

async function generateMinimalDocx() {
  const zip = new JSZip();
  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`
  );
  zip.folder('_rels')?.file(
    '.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`
  );
  zip.folder('word')?.file(
    'document.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    <w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>Paper Work Sample Heading</w:t></w:r></w:p>
    <w:p><w:r><w:t>Self-generated DOCX fixture with </w:t></w:r><w:r><w:rPr><w:b/></w:rPr><w:t>bold</w:t></w:r><w:r><w:t> and </w:t></w:r><w:r><w:rPr><w:i/></w:rPr><w:t>italic</w:t></w:r><w:r><w:t> text.</w:t></w:r></w:p>
    <w:tbl>
      <w:tr><w:tc><w:p><w:r><w:t>Col A</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>Col B</w:t></w:r></w:p></w:tc></w:tr>
      <w:tr><w:tc><w:p><w:r><w:t>Row 1</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>42</w:t></w:r></w:p></w:tc></w:tr>
    </w:tbl>
    <w:sectPr><w:pgSz w:w="11906" w:h="16838"/></w:sectPr>
  </w:body>
</w:document>`
  );
  return zip.generateAsync({ type: 'uint8array' });
}

async function main() {
  console.log('--- Generating Round 16 Test Corpus ---');

  writeFixture('text_20p.pdf', await generateTextPdf(20, 'Text 20p Fixture', 'Section'));
  writeFixture('text_20p_b.pdf', await generateTextPdf(20, 'Text 20p B Fixture', 'Appendix'));
  writeFixture('image_heavy_30p.pdf', await generateImageHeavyPdf(30));

  // Large 1,332-page PDF (A6 target)
  const docLarge = await PDFDocument.create();
  for (let i = 0; i < 1332; i++) {
    docLarge.addPage([595.28, 841.89]);
  }
  writeFixture('large_1332p.pdf', await docLarge.save({ useObjectStreams: true }));

  // Rotated (0/90/180/270)
  const docRot = await PDFDocument.create();
  const fHelv = await docRot.embedFont(StandardFonts.Helvetica);
  for (const rot of [0, 90, 180, 270]) {
    const p = docRot.addPage([400, 600]);
    p.setRotation(degrees(rot));
    p.drawText(`Rotated ${rot}`, { x: 40, y: 500, size: 16, font: fHelv });
  }
  writeFixture('rotated.pdf', await docRot.save());

  // CropBox offset
  const docCrop = await PDFDocument.create();
  const cp = docCrop.addPage([500, 700]);
  cp.drawText('CropBox Offset Fixture', { x: 90, y: 550, size: 16, font: await docCrop.embedFont(StandardFonts.Helvetica) });
  cp.node.set(PDFName.of('CropBox'), docCrop.context.obj([50, 50, 450, 650]));
  writeFixture('cropbox.pdf', await docCrop.save());

  // AcroForm
  const docForm = await PDFDocument.create();
  const fp = docForm.addPage([500, 600]);
  const form = docForm.getForm();
  const tf = form.createTextField('applicant_name');
  tf.setText('Jane Doe');
  tf.addToPage(fp, { x: 50, y: 460, width: 220, height: 26 });
  const cb = form.createCheckBox('agree_terms');
  cb.check();
  cb.addToPage(fp, { x: 50, y: 410, width: 16, height: 16 });
  writeFixture('forms.pdf', await docForm.save());

  // Signed marker
  const docSigned = await PDFDocument.create();
  docSigned.addPage([400, 500]);
  const sigDict = docSigned.context.obj({
    Type: PDFName.of('Sig'),
    Filter: PDFName.of('Adobe.PPKLite'),
    SubFilter: PDFName.of('adbe.pkcs7.detached'),
    ByteRange: docSigned.context.obj([0, 100, 200, 100]),
  });
  docSigned.catalog.set(PDFName.of('AcroForm'), docSigned.context.obj({
    SigFlags: 3,
    Fields: docSigned.context.obj([docSigned.context.register(sigDict)]),
  }));
  writeFixture('signed.pdf', await docSigned.save({ useObjectStreams: false }));

  // Huge page (10,000 x 10,000 pt)
  const docHuge = await PDFDocument.create();
  docHuge.addPage([10000, 10000]);
  writeFixture('huge_page.pdf', await docHuge.save());

  // Non-Latin metadata
  const docNonLatin = await PDFDocument.create();
  docNonLatin.setTitle('مرحبا - שלום - 日本語 - Тест');
  docNonLatin.addPage([400, 500]);
  writeFixture('non_latin.pdf', await docNonLatin.save());

  // Corrupt fixtures
  const validBuf = await generateTextPdf(2, 'Valid', 'T');
  writeFixture('corrupt_truncated.pdf', validBuf.slice(0, 40));
  writeFixture(
    'corrupt_bad_xref.pdf',
    Buffer.from('%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\nxref\n0 2\nBAD_XREF_ENTRY\ntrailer << /Root 1 0 R >>\nstartxref\n50\n%%EOF')
  );
  writeFixture('corrupt_garbage.bin', Buffer.from('RANDOM_NON_PDF_BINARY\x00\xff\xfe\x12'));

  // Office + CSV samples
  writeFixture('sample_basic.docx', await generateMinimalDocx());
  writeFixture('sample_basic.csv', Buffer.from('Item,Qty,Price\nNotebook,3,12.50\nPen,10,1.75\nFolder,5,4.00\n'));

  console.log('--- Corpus Generation Complete ---');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
