import JSZip from 'jszip';

export interface DocxTextRun {
  str: string;
  x: number;
  y: number;
  width?: number;
  height?: number;
  fontName?: string;
}

export interface DocxPageInput {
  pageNumber: number;
  lines: DocxTextRun[];
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
    // Strip illegal XML 1.0 control characters while preserving tabs/newlines
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
}

interface GroupedLine {
  y: number;
  avgHeight: number;
  text: string;
  isBoldHint: boolean;
}

function groupPageItemsIntoLines(items: DocxTextRun[]): GroupedLine[] {
  if (!items || items.length === 0) return [];
  const sorted = [...items].sort((a, b) => a.y - b.y || a.x - b.x);
  const lines: GroupedLine[] = [];

  let currentY = sorted[0].y;
  let currentRuns: DocxTextRun[] = [];

  const flush = () => {
    if (currentRuns.length === 0) return;
    currentRuns.sort((a, b) => a.x - b.x);
    let assembled = '';
    let prevEnd = -1;
    let heightSum = 0;
    let heightCount = 0;
    let boldVotes = 0;

    for (const run of currentRuns) {
      const piece = run.str;
      if (!piece) continue;
      if (prevEnd >= 0 && run.x - prevEnd > 3 && !assembled.endsWith(' ') && !piece.startsWith(' ')) {
        assembled += ' ';
      }
      assembled += piece;
      prevEnd = run.x + (run.width || piece.length * 4);
      if (run.height && run.height > 0) {
        heightSum += run.height;
        heightCount += 1;
      }
      if (run.fontName && /bold|black|heavy|demi/i.test(run.fontName)) {
        boldVotes += 1;
      }
    }

    const trimmed = assembled.trim();
    if (trimmed) {
      lines.push({
        y: currentY,
        avgHeight: heightCount > 0 ? heightSum / heightCount : 11,
        text: trimmed,
        isBoldHint: boldVotes > currentRuns.length / 2,
      });
    }
    currentRuns = [];
  };

  for (const item of sorted) {
    if (Math.abs(item.y - currentY) > 6) {
      flush();
      currentY = item.y;
    }
    currentRuns.push(item);
  }
  flush();

  return lines;
}

/**
 * Generates a valid OOXML (.docx) ZIP package from extracted PDF pages & text runs.
 */
export async function generateDocxBytes(
  title: string,
  pages: DocxPageInput[]
): Promise<Uint8Array> {
  const zip = new JSZip();

  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
</Types>`
  );

  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`
  );

  zip.file(
    'word/_rels/document.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`
  );

  zip.file(
    'word/styles.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:style w:type="paragraph" w:default="1" w:styleId="Normal">
    <w:name w:val="Normal"/>
    <w:rPr>
      <w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/>
      <w:sz w:val="22"/>
    </w:rPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Heading1">
    <w:name w:val="heading 1"/>
    <w:basedOn w:val="Normal"/>
    <w:pPr><w:spacing w:before="240" w:after="120"/></w:pPr>
    <w:rPr><w:b/><w:sz w:val="34"/><w:color w:val="111827"/></w:rPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Heading2">
    <w:name w:val="heading 2"/>
    <w:basedOn w:val="Normal"/>
    <w:pPr><w:spacing w:before="180" w:after="80"/></w:pPr>
    <w:rPr><w:b/><w:sz w:val="28"/><w:color w:val="1E293B"/></w:rPr>
  </w:style>
</w:styles>`
  );

  // Estimate body font baseline height across document for heading detection
  const allHeights = pages
    .flatMap((p) => p.lines.map((l) => l.height || 0))
    .filter((h) => h > 0)
    .sort((a, b) => a - b);
  const medianH = allHeights.length > 0 ? allHeights[Math.floor(allHeights.length / 2)] : 11;

  const bodyParts: string[] = [];
  if (title.trim()) {
    bodyParts.push(
      `<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t xml:space="preserve">${escapeXml(title.trim())}</w:t></w:r></w:p>`
    );
  }

  pages.forEach((pg, pageIdx) => {
    const grouped = groupPageItemsIntoLines(pg.lines);
    if (grouped.length === 0) {
      bodyParts.push(
        `<w:p><w:r><w:rPr><w:i/><w:color w:val="94A3B8"/></w:rPr><w:t>[Page ${pg.pageNumber}: No selectable text]</w:t></w:r></w:p>`
      );
    } else {
      let paraBuffer: string[] = [];
      let prevY = grouped[0].y;
      let prevStyle: 'Heading1' | 'Heading2' | 'Normal' = 'Normal';

      const flushPara = () => {
        if (paraBuffer.length === 0) return;
        const text = escapeXml(paraBuffer.join(' '));
        const styleTag =
          prevStyle !== 'Normal'
            ? `<w:pPr><w:pStyle w:val="${prevStyle}"/></w:pPr>`
            : '<w:pPr><w:spacing w:after="120"/></w:pPr>';
        bodyParts.push(
          `<w:p>${styleTag}<w:r><w:t xml:space="preserve">${text}</w:t></w:r></w:p>`
        );
        paraBuffer = [];
      };

      for (const line of grouped) {
        const isH1 = line.avgHeight >= medianH * 1.45 && line.text.length < 90;
        const isH2 = !isH1 && ((line.avgHeight >= medianH * 1.2 || line.isBoldHint) && line.text.length < 100);
        const curStyle: 'Heading1' | 'Heading2' | 'Normal' = isH1
          ? 'Heading1'
          : isH2
          ? 'Heading2'
          : 'Normal';
        const bigGap = Math.abs(line.y - prevY) > Math.max(16, medianH * 1.8);

        if (paraBuffer.length > 0 && (bigGap || curStyle !== 'Normal' || prevStyle !== curStyle)) {
          flushPara();
        }
        prevStyle = curStyle;
        prevY = line.y;
        paraBuffer.push(line.text);
        if (curStyle !== 'Normal') {
          flushPara();
        }
      }
      flushPara();
    }

    if (pageIdx < pages.length - 1) {
      bodyParts.push(`<w:p><w:r><w:br w:type="page"/></w:r></w:p>`);
    }
  });

  zip.file(
    'word/document.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${bodyParts.join('\n    ')}
    <w:sectPr>
      <w:pgSz w:w="11906" w:h="16838"/>
      <w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/>
    </w:sectPr>
  </w:body>
</w:document>`
  );

  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
}

export interface PositionedCsvItem {
  str: string;
  x: number;
  y: number;
  width?: number;
}

/**
 * Aligns PDF text items by horizontal column anchors so sparse tables keep empty columns intact.
 */
export function buildColumnAlignedCsv(pagesItems: PositionedCsvItem[][]): string {
  const rows: string[] = [];

  for (const items of pagesItems) {
    if (!items || items.length === 0) continue;

    // Group horizontally aligned items by Y-band
    const rowMap = new Map<number, PositionedCsvItem[]>();
    for (const item of items) {
      if (!item.str.trim()) continue;
      const snappedY = Math.round(item.y / 6) * 6;
      const bucket = rowMap.get(snappedY) || [];
      bucket.push(item);
      rowMap.set(snappedY, bucket);
    }

    const sortedYs = Array.from(rowMap.keys()).sort((a, b) => a - b);
    const parsedRows = sortedYs.map((y) =>
      rowMap.get(y)!.sort((a, b) => a.x - b.x)
    );

    // Cluster unique column start X positions across this page (18pt bucket tolerance)
    const anchors: number[] = [];
    for (const rowCells of parsedRows) {
      for (const cell of rowCells) {
        if (!anchors.some((ax) => Math.abs(ax - cell.x) <= 18)) {
          anchors.push(cell.x);
        }
      }
    }
    anchors.sort((a, b) => a - b);

    if (anchors.length === 0) continue;

    for (const rowCells of parsedRows) {
      const colSlots = new Array<string>(anchors.length).fill('');
      for (const cell of rowCells) {
        let bestIdx = 0;
        let bestDist = Infinity;
        for (let i = 0; i < anchors.length; i++) {
          const d = Math.abs(cell.x - anchors[i]);
          if (d < bestDist) {
            bestDist = d;
            bestIdx = i;
          }
        }
        colSlots[bestIdx] = colSlots[bestIdx]
          ? `${colSlots[bestIdx]} ${cell.str.trim()}`
          : cell.str.trim();
      }
      // Trim trailing empty slots on row
      let lastNonEmpty = colSlots.length - 1;
      while (lastNonEmpty > 0 && !colSlots[lastNonEmpty]) {
        lastNonEmpty--;
      }
      const csvRow = colSlots
        .slice(0, lastNonEmpty + 1)
        .map((v) => `"${v.replace(/"/g, '""')}"`)
        .join(',');
      rows.push(csvRow);
    }
  }

  return rows.join('\n');
}
