import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import fs from 'fs';
import path from 'path';

const args = process.argv.slice(2);
let pageCount = 1500;
for (const arg of args) {
  if (arg.startsWith('--pages=')) {
    pageCount = parseInt(arg.split('=')[1], 10) || 1500;
  }
}

async function generateLargePdf() {
  console.log(`Generating synthetic ${pageCount}-page PDF...`);
  const t0 = Date.now();
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const boldFont = await doc.embedFont(StandardFonts.HelveticaBold);

  for (let i = 0; i < pageCount; i++) {
    const pageNum = i + 1;
    // Vary between A4 portrait and US Letter landscape every 100 pages to test orientation
    const isLandscape = pageNum % 75 === 0;
    const page = doc.addPage(isLandscape ? [792, 612] : [595.28, 841.89]);
    const { width, height } = page.getSize();

    // Header
    page.drawText(`Paper Work Test Document — Page ${pageNum} of ${pageCount}`, {
      x: 48,
      y: height - 48,
      size: 10,
      font,
      color: rgb(0.4, 0.4, 0.4),
    });

    // Heading
    page.drawText(`Chapter ${Math.ceil(pageNum / 10)}: Section ${(pageNum % 10) + 1}`, {
      x: 48,
      y: height - 80,
      size: 18,
      font: boldFont,
      color: rgb(0.1, 0.1, 0.1),
    });

    // Paragraph lines
    const paragraphs = [
      `This is synthetic test content generated for page ${pageNum} to benchmark rendering and memory scalability.`,
      `Paper Work (mascot: Clip) processes all PDF documents strictly inside the browser with 0 bytes sent over the network.`,
      `Performance requirements mandate that thousands of pages can be opened, scrolled, edited, and exported without UI freezing.`,
      `Editing text line: Sample contract clause #${pageNum} regarding confidentiality and non-disclosure obligations.`,
      `Financial figures: Q${((pageNum % 4) + 1)} Revenue benchmark estimated at $${(pageNum * 123.45).toFixed(2)} USD.`,
    ];

    let currentY = height - 120;
    for (const p of paragraphs) {
      page.drawText(p, {
        x: 48,
        y: currentY,
        size: 11,
        font,
        color: rgb(0.2, 0.2, 0.2),
      });
      currentY -= 24;
    }

    // A simple visual indicator box
    page.drawRectangle({
      x: 48,
      y: currentY - 30,
      width: width - 96,
      height: 24,
      borderColor: rgb(0.8, 0.8, 0.8),
      borderWidth: 1,
      color: pageNum % 2 === 0 ? rgb(0.96, 0.96, 0.96) : rgb(0.92, 0.95, 0.98),
    });

    page.drawText(`Page Index: ${i} | Rotation: 0° | Checksum: #${pageNum.toString(16).toUpperCase()}`, {
      x: 56,
      y: currentY - 22,
      size: 9,
      font,
      color: rgb(0.3, 0.3, 0.4),
    });

    // Footer
    page.drawText(`Page ${pageNum}`, {
      x: width / 2 - 20,
      y: 28,
      size: 10,
      font,
      color: rgb(0.4, 0.4, 0.4),
    });

    if (pageNum % 300 === 0 || pageNum === pageCount) {
      console.log(`  Added ${pageNum}/${pageCount} pages...`);
    }
  }

  const bytes = await doc.save();
  const outPath = path.resolve(process.cwd(), 'scripts', `test-${pageCount}-pages.pdf`);
  fs.writeFileSync(outPath, bytes);
  const sizeMb = (bytes.length / (1024 * 1024)).toFixed(2);
  console.log(`Successfully generated ${outPath} (${sizeMb} MB) in ${(Date.now() - t0)}ms`);
}

generateLargePdf().catch(console.error);
