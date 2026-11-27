import fs from 'fs';
import path from 'path';
import { PDFDocument, rgb, degrees, StandardFonts } from 'pdf-lib';
import { PdfFontManager } from '../src/services/fontManager.ts';
import { analyzePdfBytes } from '../src/services/exportDiagnostics.ts';

async function testInPlaceExport() {
  console.log('=== Testing In-Place Export with 1,500 Pages ===');
  const pdfPath = path.resolve(process.cwd(), 'scripts', 'test-1500-pages.pdf');
  const inputBytes = fs.readFileSync(pdfPath);
  console.log(`Original file size: ${(inputBytes.length / (1024 * 1024)).toFixed(2)} MB (${inputBytes.length} bytes)`);

  const t0 = Date.now();
  const directDoc = await PDFDocument.load(inputBytes, { ignoreEncryption: true });
  const fontManager = new PdfFontManager(directDoc);
  const totalPages = directDoc.getPageCount();
  console.log(`Loaded ${totalPages} pages in ${Date.now() - t0}ms`);

  // Simulate test scenarios from Item 15:
  // (a) unmodified: <= 105% of input
  // (b) rotate and delete a few pages: <= 105%
  // (c) 20 text edits: tiny delta (tens of KB)
  
  // Apply 20 text edits across pages
  for (let i = 0; i < 20; i++) {
    const page = directDoc.getPage(i);
    const font = await fontManager.getFont('sans-serif', 'bold', 'normal');
    
    // Tight 1-2 pt mask
    page.drawRectangle({
      x: 48 - 1,
      y: 760 - 2,
      width: 200 + 2,
      height: 18 + 4,
      color: rgb(1, 1, 1),
    });
    
    // Exact baseline text
    page.drawText(`Chapter 1: Section ${i + 2} (Edited In-Place)`, {
      x: 48,
      y: 761.89,
      size: 18,
      font,
      color: rgb(0.1, 0.1, 0.1),
    });
  }

  // Rotate 3 pages
  directDoc.getPage(2).setRotation(degrees(90));
  directDoc.getPage(5).setRotation(degrees(180));
  directDoc.getPage(10).setRotation(degrees(270));

  // Delete 2 pages (in descending order)
  directDoc.removePage(100);
  directDoc.removePage(50);

  const tSave = Date.now();
  const outputBytes = await directDoc.save({ useObjectStreams: true });
  const saveDuration = Date.now() - tSave;
  console.log(`Saved output in ${saveDuration}ms. Output size: ${(outputBytes.length / (1024 * 1024)).toFixed(2)} MB (${outputBytes.length} bytes)`);

  const delta = outputBytes.length - inputBytes.length;
  const ratio = outputBytes.length / inputBytes.length;
  console.log(`Delta: ${delta > 0 ? '+' : ''}${(delta / 1024).toFixed(1)} KB`);
  console.log(`Ratio: ${(ratio * 100).toFixed(2)}% (Target: <= 105%)`);

  if (ratio <= 1.05) {
    console.log('✅ PASS: Output is within 105% budget!');
  } else {
    console.error('❌ FAIL: Output exceeds budget!');
  }
}

testInPlaceExport().catch(console.error);
