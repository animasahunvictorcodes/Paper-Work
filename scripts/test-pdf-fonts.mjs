import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import fs from 'fs';
import path from 'path';

async function testPdfJsText() {
  const bytes = fs.readFileSync(path.resolve(process.cwd(), 'scripts', 'test-1500-pages.pdf'));
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(bytes) });
  const doc = await loadingTask.promise;
  const page = await doc.getPage(1);
  const textContent = await page.getTextContent();

  console.log('Styles count:', Object.keys(textContent.styles).length);
  for (const [key, val] of Object.entries(textContent.styles)) {
    console.log(`Style key: ${key} ->`, val);
  }

  console.log('\nFirst 3 items:');
  for (let i = 0; i < Math.min(3, textContent.items.length); i++) {
    const it = textContent.items[i];
    console.log(`Item ${i}: str="${it.str}", fontName=${it.fontName}, transform=${JSON.stringify(it.transform)}, width=${it.width}, height=${it.height}`);
  }
}

testPdfJsText().catch(console.error);
