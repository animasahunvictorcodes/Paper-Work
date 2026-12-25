/**
 * Round 16 Benchmark Harness (A6)
 *
 * Measures p50 and p95 durations (ms) for structural PDF operations in Node
 * using the self-generated corpus under test/corpus/.
 * Writes JSON report to bench/baseline.json and prints a Markdown table.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { performance } from 'node:perf_hooks';
import { PDFDocument, degrees } from 'pdf-lib';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const corpusDir = path.join(rootDir, 'test', 'corpus');

function readCorpus(name) {
  return new Uint8Array(fs.readFileSync(path.join(corpusDir, name)));
}

function percentile(values, p) {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return Number(sorted[idx].toFixed(1));
}

async function measureOp(name, runs, fn) {
  const times = [];
  let lastBytes = 0;
  for (let i = 0; i < runs; i++) {
    const start = performance.now();
    const out = await fn();
    times.push(performance.now() - start);
    if (out && typeof out.byteLength === 'number') {
      lastBytes = out.byteLength;
    }
  }
  return {
    operation: name,
    runs,
    p50Ms: percentile(times, 50),
    p95Ms: percentile(times, 95),
    outputKb: Number((lastBytes / 1024).toFixed(1)),
  };
}

async function run() {
  const pdf20A = readCorpus('text_20p.pdf');
  const pdf20B = readCorpus('text_20p_b.pdf');
  const pdf30Img = readCorpus('image_heavy_30p.pdf');
  const pdf1332 = readCorpus('large_1332p.pdf');

  // Pre-build a 200-page slice for split-to-single benchmark
  const src1332 = await PDFDocument.load(pdf1332);
  const doc200 = await PDFDocument.create();
  const idx200 = Array.from({ length: 200 }, (_, i) => i);
  (await doc200.copyPages(src1332, idx200)).forEach((p) => doc200.addPage(p));
  const pdf200 = await doc200.save({ useObjectStreams: true });

  const results = [];

  results.push(
    await measureOp('merge_2x20p', 5, async () => {
      const merged = await PDFDocument.create();
      for (const bytes of [pdf20A, pdf20B]) {
        const doc = await PDFDocument.load(bytes);
        const copied = await merged.copyPages(doc, doc.getPageIndices());
        copied.forEach((p) => merged.addPage(p));
      }
      return merged.save({ useObjectStreams: true });
    })
  );

  results.push(
    await measureOp('split_200p_to_single', 3, async () => {
      const doc = await PDFDocument.load(pdf200);
      let totalBytes = 0;
      for (let i = 0; i < doc.getPageCount(); i++) {
        const part = await PDFDocument.create();
        const [p] = await part.copyPages(doc, [i]);
        part.addPage(p);
        totalBytes += (await part.save()).byteLength;
      }
      return { byteLength: totalBytes };
    })
  );

  results.push(
    await measureOp('rotate_1332p', 3, async () => {
      const doc = await PDFDocument.load(pdf1332);
      for (const p of doc.getPages()) {
        p.setRotation(degrees(90));
      }
      return doc.save({ useObjectStreams: true });
    })
  );

  results.push(
    await measureOp('delete_10p_from_1332p', 3, async () => {
      const doc = await PDFDocument.load(pdf1332);
      for (let i = 9; i >= 0; i--) {
        doc.removePage(i);
      }
      return doc.save({ useObjectStreams: true });
    })
  );

  results.push(
    await measureOp('optimize_save_30p_images', 5, async () => {
      const doc = await PDFDocument.load(pdf30Img);
      return doc.save({ useObjectStreams: true });
    })
  );

  const report = {
    timestamp: new Date().toISOString(),
    nodeVersion: process.version,
    platform: process.platform,
    engine: 'pdf-lib 1.17.1 (host Node baseline)',
    results,
  };

  fs.writeFileSync(path.join(__dirname, 'baseline.json'), JSON.stringify(report, null, 2));

  console.log('\n| Operation | Runs | p50 (ms) | p95 (ms) | Output (KB) |');
  console.log('| :--- | ---: | ---: | ---: | ---: |');
  for (const r of results) {
    console.log(`| ${r.operation} | ${r.runs} | ${r.p50Ms} | ${r.p95Ms} | ${r.outputKb} |`);
  }
  console.log('\n✓ Wrote bench/baseline.json');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
