import fs from 'fs';
import path from 'path';
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';

async function testDuplicationExplosion() {
  console.log('=== Demonstrating Resource Duplication on Page-by-Page copyPages ===');
  
  // Create a document with an embedded 200KB image on every page (shared XObject)
  const masterDoc = await PDFDocument.create();
  // Let's create a 50-page doc where each page references a shared embedded font
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  for (let i = 0; i < 50; i++) {
    const page = doc.addPage([600, 800]);
    page.drawText(`Page ${i + 1} with shared font`, { x: 50, y: 750, size: 14, font });
  }
  const baseBytes = await doc.save();
  console.log(`Base 50-page doc: ${baseBytes.length} bytes`);

  // Now let's test copyPages: 1 page at a time vs batch
  const docToCopy = await PDFDocument.load(baseBytes);
  
  const singlePageCopyDoc = await PDFDocument.create();
  for (let i = 0; i < 50; i++) {
    const [p] = await singlePageCopyDoc.copyPages(docToCopy, [i]);
    singlePageCopyDoc.addPage(p);
  }
  const singlePageBytes = await singlePageCopyDoc.save({ useObjectStreams: false });
  console.log(`Single-page copyPages for 50 pages: ${singlePageBytes.length} bytes`);

  const batchCopyDoc = await PDFDocument.create();
  const allCopied = await batchCopyDoc.copyPages(docToCopy, Array.from({ length: 50 }, (_, i) => i));
  for (const p of allCopied) batchCopyDoc.addPage(p);
  const batchBytes = await batchCopyDoc.save({ useObjectStreams: false });
  console.log(`Batch copyPages for 50 pages: ${batchBytes.length} bytes`);

  // Count indirect objects in each PDF!
  const countObjects = (str) => (str.match(/ \d+ 0 obj/g) || []).length;
  console.log(`Objects in Base: ${countObjects(baseBytes.toString('binary'))}`);
  console.log(`Objects in Single-page Copy: ${countObjects(singlePageBytes.toString('binary'))}`);
  console.log(`Objects in Batch Copy: ${countObjects(batchBytes.toString('binary'))}`);
}

testDuplicationExplosion().catch(console.error);
