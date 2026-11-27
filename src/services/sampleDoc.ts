import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

export async function generateSamplePdf(): Promise<{ fileName: string; bytes: Uint8Array; pageCount: number }> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const boldFont = await doc.embedFont(StandardFonts.HelveticaBold);
  const serifFont = await doc.embedFont(StandardFonts.TimesRoman);

  // Page 1: Services Agreement
  const page1 = doc.addPage([595, 842]); // A4
  const { width, height } = page1.getSize();

  // Header banner
  page1.drawRectangle({
    x: 40,
    y: height - 100,
    width: width - 80,
    height: 3,
    color: rgb(0.77, 0.23, 0.15), // #c53a27
  });

  page1.drawText('CONSULTING SERVICES AGREEMENT', {
    x: 40,
    y: height - 85,
    size: 16,
    font: boldFont,
    color: rgb(0.1, 0.1, 0.1),
  });

  page1.drawText('Document ID: PW-2026-DEMO  |  Status: Draft / Pending Review', {
    x: 40,
    y: height - 120,
    size: 10,
    font: font,
    color: rgb(0.45, 0.45, 0.45),
  });

  const introText = [
    'This Agreement is entered into by and between Paper Work Studios ("Client")',
    'and the Consultant designated below. Both parties agree to the following terms:',
    '',
    '1. SCOPE OF SERVICES',
    'The Consultant shall provide document processing and review services as requested.',
    'All intellectual property generated during this project remains the sole property',
    'of the Client upon completion of payment.',
    '',
    '2. PRIVACY AND LOCAL PROCESSING',
    'Neither party shall disclose proprietary information, source code, financial details,',
    'or personal data to any external server or third party without prior written consent.',
    'All processing must occur locally within private sandboxed environments.',
    '',
    '3. COMPENSATION AND TIMELINE',
    'Payment shall be rendered in full within thirty (30) business days of invoice receipt.',
    'Total contract value: $12,500.00 USD (net of taxes).',
  ];

  let currentY = height - 160;
  for (const line of introText) {
    if (line.startsWith('1.') || line.startsWith('2.') || line.startsWith('3.')) {
      page1.drawText(line, { x: 40, y: currentY, size: 12, font: boldFont, color: rgb(0.15, 0.15, 0.15) });
    } else {
      page1.drawText(line, { x: 40, y: currentY, size: 11, font: font, color: rgb(0.25, 0.25, 0.25) });
    }
    currentY -= 20;
  }

  // Signature lines
  page1.drawText('AUTHORIZED SIGNATURES', {
    x: 40,
    y: 180,
    size: 12,
    font: boldFont,
    color: rgb(0.15, 0.15, 0.15),
  });

  page1.drawLine({
    start: { x: 40, y: 120 },
    end: { x: 260, y: 120 },
    thickness: 1,
    color: rgb(0.6, 0.6, 0.6),
  });
  page1.drawText('Client Signature / Date', { x: 40, y: 102, size: 10, font, color: rgb(0.5, 0.5, 0.5) });

  page1.drawLine({
    start: { x: 320, y: 120 },
    end: { x: 540, y: 120 },
    thickness: 1,
    color: rgb(0.6, 0.6, 0.6),
  });
  page1.drawText('Consultant Signature / Date', { x: 320, y: 102, size: 10, font, color: rgb(0.5, 0.5, 0.5) });

  page1.drawText('Page 1 of 2', { x: width / 2 - 20, y: 40, size: 10, font, color: rgb(0.6, 0.6, 0.6) });

  // Page 2: Schedule A
  const page2 = doc.addPage([595, 842]);
  page2.drawText('SCHEDULE A: DELIVERABLES & MILESTONES', {
    x: 40,
    y: height - 85,
    size: 14,
    font: boldFont,
    color: rgb(0.1, 0.1, 0.1),
  });

  page2.drawLine({
    start: { x: 40, y: height - 100 },
    end: { x: width - 40, y: height - 100 },
    thickness: 1.5,
    color: rgb(0.77, 0.23, 0.15),
  });

  const tableHeaders = ['Milestone', 'Deliverable', 'Target Date', 'Amount'];
  const colX = [40, 160, 360, 480];

  let tableY = height - 130;
  tableHeaders.forEach((h, i) => {
    page2.drawText(h, { x: colX[i], y: tableY, size: 11, font: boldFont, color: rgb(0.2, 0.2, 0.2) });
  });

  page2.drawLine({
    start: { x: 40, y: tableY - 8 },
    end: { x: width - 40, y: tableY - 8 },
    thickness: 1,
    color: rgb(0.8, 0.8, 0.8),
  });

  const rows = [
    ['Phase 1', 'Architectural Specification', 'Jan 15, 2026', '$4,000.00'],
    ['Phase 2', 'Client-side Engine Delivery', 'Feb 20, 2026', '$5,000.00'],
    ['Phase 3', 'Verification & Final Audit', 'Mar 10, 2026', '$3,500.00'],
  ];

  tableY -= 30;
  for (const r of rows) {
    r.forEach((val, i) => {
      page2.drawText(val, { x: colX[i], y: tableY, size: 10, font, color: rgb(0.3, 0.3, 0.3) });
    });
    tableY -= 25;
  }

  page2.drawText('This sample document is created in-browser for immediate testing.', {
    x: 40,
    y: 80,
    size: 10,
    font: serifFont,
    color: rgb(0.5, 0.5, 0.5),
  });

  page2.drawText('Page 2 of 2', { x: width / 2 - 20, y: 40, size: 10, font, color: rgb(0.6, 0.6, 0.6) });

  const bytes = await doc.save();
  return {
    fileName: 'sample_contract.pdf',
    bytes,
    pageCount: doc.getPageCount(),
  };
}
