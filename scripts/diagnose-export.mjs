import fs from 'fs';
import path from 'path';
import { PDFDocument, rgb, StandardFonts, degrees } from 'pdf-lib';

async function diagnose() {
  console.log('=== Starting Export Size Diagnosis ===');
  const testPdfPath = path.resolve(process.cwd(), 'scripts', 'test-1500-pages.pdf');
  if (!fs.existsSync(testPdfPath)) {
    console.error('Test PDF not found at', testPdfPath);
    return;
  }

  const origBytes = fs.readFileSync(testPdfPath);
  console.log(`Original PDF file size: ${(origBytes.length / (1024 * 1024)).toFixed(2)} MB (${origBytes.length} bytes)`);

  const doc = await PDFDocument.load(origBytes);
  const pageCount = doc.getPageCount();
  console.log(`Page count: ${pageCount}`);

  // Test 1: Simulate the OLD export method with 1 annotation on page 0
  // In the old method, hasComplexEdits was true -> created new doc -> copyPages ONE PAGE AT A TIME for all 1500 pages!
  console.log('\n--- Reproducing Old Export Flow (Page-by-Page copyPages) ---');
  const t0 = Date.now();
  const oldOutDoc = await PDFDocument.create();
  
  // To avoid running all 1500 in this quick script if it takes too long, let's test with first 100 pages
  const testSampleCount = 100;
  console.log(`Testing with ${testSampleCount} pages to measure per-page duplication factor...`);
  
  // 1a: Old way - 1 page per copyPages call
  const oldSampleDoc = await PDFDocument.create();
  const tOldStart = Date.now();
  for (let i = 0; i < testSampleCount; i++) {
    const [copied] = await oldSampleDoc.copyPages(doc, [i]);
    oldSampleDoc.addPage(copied);
  }
  const oldSampleBytes = await oldSampleDoc.save({ useObjectStreams: true });
  const tOldEnd = Date.now();
  console.log(`Old page-by-page copyPages for ${testSampleCount} pages: ${(oldSampleBytes.length / 1024).toFixed(1)} KB in ${tOldEnd - tOldStart}ms`);

  // 1b: Batch copyPages - all pages in 1 call
  const batchSampleDoc = await PDFDocument.create();
  const tBatchStart = Date.now();
  const indices = Array.from({ length: testSampleCount }, (_, i) => i);
  const batchCopied = await batchSampleDoc.copyPages(doc, indices);
  for (const p of batchCopied) {
    batchSampleDoc.addPage(p);
  }
  const batchSampleBytes = await batchSampleDoc.save({ useObjectStreams: true });
  const tBatchEnd = Date.now();
  console.log(`Batch copyPages for ${testSampleCount} pages: ${(batchSampleBytes.length / 1024).toFixed(1)} KB in ${tBatchEnd - tBatchStart}ms`);

  // 1c: IN-PLACE export
  const tInPlaceStart = Date.now();
  const inPlaceDoc = await PDFDocument.load(origBytes);
  // Add 1 annotation to page 0 in place
  const p0 = inPlaceDoc.getPage(0);
  const helv = await inPlaceDoc.embedFont(StandardFonts.Helvetica);
  p0.drawText('Edited text overlay', { x: 50, y: 700, size: 12, font: helv, color: rgb(0, 0, 0) });
  const inPlaceBytes = await inPlaceDoc.save({ useObjectStreams: true });
  const tInPlaceEnd = Date.now();
  console.log(`IN-PLACE export for full 1500 pages with 1 edit: ${(inPlaceBytes.length / (1024 * 1024)).toFixed(2)} MB in ${tInPlaceEnd - tInPlaceStart}ms`);
  const deltaBytes = inPlaceBytes.length - origBytes.length;
  console.log(`IN-PLACE size delta: +${deltaBytes} bytes (+${(deltaBytes / 1024).toFixed(1)} KB)`);

  console.log('\n--- Object & Stream Inspection ---');
  console.log(`Original bytes: ${origBytes.length}`);
  console.log(`In-place edited bytes: ${inPlaceBytes.length}`);
  console.log(`Ratio: ${(inPlaceBytes.length / origBytes.length).toFixed(4)}x (Target <= 1.05x)`);
}

diagnose().catch(console.error);
