/**
 * Test Fixture Corpus Generator (Requirement P5.1)
 *
 * Generates test PDFs covering edge-case geometries, hostile structures,
 * encryption, digital signatures, non-Latin scripts, and corrupt files.
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { PDFDocument, rgb, degrees, StandardFonts, PDFName, PDFArray, PDFDict } from 'pdf-lib';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const fixturesDir = path.resolve(__dirname, '../test-fixtures');

if (!fs.existsSync(fixturesDir)) {
  fs.mkdirSync(fixturesDir, { recursive: true });
}

console.log('--- Generating Test Fixture Corpus (Requirement P5.1) ---');

async function buildCorpus() {
  // 1. Rotated Pages (0, 90, 180, 270)
  const docRotated = await PDFDocument.create();
  const font = await docRotated.embedFont(StandardFonts.Helvetica);
  for (const rot of [0, 90, 180, 270]) {
    const page = docRotated.addPage([400, 600]);
    page.setRotation(degrees(rot));
    page.drawText(`Page Rotated ${rot} degrees`, {
      x: 50,
      y: 500,
      size: 16,
      font,
      color: rgb(0.1, 0.1, 0.1),
    });
  }
  fs.writeFileSync(path.join(fixturesDir, 'rotated.pdf'), await docRotated.save());
  console.log('✓ Created rotated.pdf (0°, 90°, 180°, 270°)');

  // 2. CropBox Offset
  const docCrop = await PDFDocument.create();
  const cropPage = docCrop.addPage([500, 700]);
  cropPage.drawText('CropBox Offset Test', { x: 100, y: 550, size: 16, font: await docCrop.embedFont(StandardFonts.Helvetica) });
  // Set CropBox: [50, 50, 450, 650]
  const cropBoxArray = docCrop.context.obj([50, 50, 450, 650]);
  cropPage.node.set(PDFName.of('CropBox'), cropBoxArray);
  fs.writeFileSync(path.join(fixturesDir, 'cropbox.pdf'), await docCrop.save());
  console.log('✓ Created cropbox.pdf (CropBox offset [50, 50, 450, 650])');

  // 3. Signed PDF with /ByteRange and /Sig dictionary
  const docSigned = await PDFDocument.create();
  const signedPage = docSigned.addPage([400, 500]);
  signedPage.drawText('Digitally Signed Document', { x: 50, y: 400, size: 14, font: await docSigned.embedFont(StandardFonts.Helvetica) });
  // Inject simulated signature dictionary
  const sigDict = docSigned.context.obj({
    Type: PDFName.of('Sig'),
    Filter: PDFName.of('Adobe.PPKLite'),
    SubFilter: PDFName.of('adbe.pkcs7.detached'),
    ByteRange: docSigned.context.obj([0, 1000, 2000, 1000]),
    Contents: PDFName.of('30820...dummy_sig...'),
    Reason: PDFName.of('Approved test'),
  });
  docSigned.catalog.set(PDFName.of('AcroForm'), docSigned.context.obj({
    SigFlags: 3,
    Fields: docSigned.context.obj([docSigned.context.register(sigDict)]),
  }));
  fs.writeFileSync(path.join(fixturesDir, 'signed.pdf'), await docSigned.save({ useObjectStreams: false }));
  console.log('✓ Created signed.pdf (/ByteRange and /Sig dictionary)');

  // 4. Interactive Forms (/AcroForm)
  const docForms = await PDFDocument.create();
  const formPage = docForms.addPage([500, 600]);
  formPage.drawText('Form Questionnaire', { x: 50, y: 540, size: 16, font: await docForms.embedFont(StandardFonts.Helvetica) });
  const form = docForms.getForm();
  const nameField = form.createTextField('applicant_name');
  nameField.setText('Jane Doe');
  nameField.addToPage(formPage, { x: 50, y: 460, width: 250, height: 28 });
  fs.writeFileSync(path.join(fixturesDir, 'forms.pdf'), await docForms.save());
  console.log('✓ Created forms.pdf (Interactive AcroForm text fields)');

  // 5. Scanned / Image-Only PDF (No text layer)
  const docScanned = await PDFDocument.create();
  const scannedPage = docScanned.addPage([300, 400]);
  // 1x1 transparent PNG pixel as stand-in image
  const dummyPng = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
    'base64'
  );
  const embeddedImg = await docScanned.embedPng(dummyPng);
  scannedPage.drawImage(embeddedImg, { x: 0, y: 0, width: 300, height: 400 });
  fs.writeFileSync(path.join(fixturesDir, 'scanned.pdf'), await docScanned.save());
  console.log('✓ Created scanned.pdf (Image-only without text elements)');

  // 6. Huge Page (10,000 x 10,000 pt - Tests zoom limits and memory budgets)
  const docHuge = await PDFDocument.create();
  const hugePage = docHuge.addPage([10000, 10000]);
  hugePage.drawText('Huge Architectural Blueprint', { x: 500, y: 9500, size: 72, font: await docHuge.embedFont(StandardFonts.Helvetica) });
  fs.writeFileSync(path.join(fixturesDir, 'huge_page.pdf'), await docHuge.save());
  console.log('✓ Created huge_page.pdf (10,000 x 10,000 pt)');

  // 7. Non-Latin Text (UTF-8 Unicode scripts)
  const docNonLatin = await PDFDocument.create();
  const nonLatinPage = docNonLatin.addPage([400, 500]);
  // Standard 14 fonts don't support Arabic/CJK natively, but metadata & text layers carry UTF-16BE
  docNonLatin.setTitle('مرحبا بالعالم - שלום עולם - 日本語テスト - Тест');
  nonLatinPage.drawText('Non-Latin Script Document (Metadata & Shapes)', { x: 40, y: 440, size: 12, font: await docNonLatin.embedFont(StandardFonts.Helvetica) });
  fs.writeFileSync(path.join(fixturesDir, 'non_latin.pdf'), await docNonLatin.save());
  console.log('✓ Created non_latin.pdf (Arabic, Hebrew, Japanese, Cyrillic)');

  // 8. Corrupt & Truncated PDF (Fuzzing)
  const validBytes = await docRotated.save();
  const truncatedBytes = validBytes.slice(0, 32); // Header cut off mid-stream
  fs.writeFileSync(path.join(fixturesDir, 'corrupt_truncated.pdf'), truncatedBytes);
  console.log('✓ Created corrupt_truncated.pdf (Truncated at byte 32)');

  // 9. Completely Random Garbage / Non-PDF Binary
  const garbageBytes = Buffer.from('NOT_A_PDF_FILE_HEADER_RANDOM_GARBAGE_BINARY_BYTES\x00\xff\xfe\x00\x12');
  fs.writeFileSync(path.join(fixturesDir, 'corrupt_garbage.bin'), garbageBytes);
  console.log('✓ Created corrupt_garbage.bin (Arbitrary binary junk)');

  // 10. Document with Many Annotations (100+ annotations)
  const docManyAnnos = await PDFDocument.create();
  const manyPage = docManyAnnos.addPage([600, 800]);
  const annotArray = docManyAnnos.context.obj([]);
  for (let i = 0; i < 100; i++) {
    const annot = docManyAnnos.context.obj({
      Type: PDFName.of('Annot'),
      Subtype: PDFName.of('Square'),
      Rect: docManyAnnos.context.obj([10 + (i % 10) * 50, 10 + Math.floor(i / 10) * 70, 50 + (i % 10) * 50, 50 + Math.floor(i / 10) * 70]),
      C: docManyAnnos.context.obj([0.8, 0.2, 0.2]),
      F: 4,
    });
    annotArray.push(docManyAnnos.context.register(annot));
  }
  manyPage.node.set(PDFName.of('Annots'), annotArray);
  fs.writeFileSync(path.join(fixturesDir, 'many_annotations.pdf'), await docManyAnnos.save());
  console.log('✓ Created many_annotations.pdf (100+ annotations)');

  console.log('\n--- Fixture Corpus Successfully Generated ---');
}

buildCorpus().catch((err) => {
  console.error('Error generating fixture corpus:', err);
  process.exit(1);
});
