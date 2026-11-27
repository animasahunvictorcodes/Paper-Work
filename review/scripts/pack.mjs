import fs from 'node:fs';
import path from 'node:path';
import { DATA_DIR, REVIEW_DIR } from './lib/shared.mjs';

function readJsonSafe(filePath, fallback) {
  try {
    if (fs.existsSync(filePath)) return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {}
  return fallback;
}

function escapeHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Extracts findings `{ id, severity, area, title, evidenceIds }` from REVIEW_REPORT.md if it exists.
 */
function parseFindingsFromReport() {
  const reportPath = path.join(REVIEW_DIR, 'REVIEW_REPORT.md');
  if (!fs.existsSync(reportPath)) return [];
  const text = fs.readFileSync(reportPath, 'utf8');
  const findings = [];
  const lines = text.split(/\r?\n/);
  let cur = null;
  for (const line of lines) {
    const hdr = line.match(/^#{2,4}\s+\[(UX-\d+)\]\s+\[(S[0-3])\]\s+(.+)$/);
    if (hdr) {
      if (cur) findings.push(cur);
      cur = { id: hdr[1], severity: hdr[2], title: hdr[3].trim(), body: '', evidenceRefs: [] };
      continue;
    }
    if (cur) {
      cur.body += line + '\n';
      const refs = line.match(/\b\d{2,3}_[a-z0-9_]+(?:_[a-z0-9-]+)?(?:_(?:light|dark))(?:_\d{3})?(?:_slice\d+)?/g);
      if (refs) cur.evidenceRefs.push(...refs);
    }
  }
  if (cur) findings.push(cur);
  return findings;
}

function main() {
  const manifest = readJsonSafe(path.join(REVIEW_DIR, 'manifest.json'), []);
  const findings = parseFindingsFromReport();
  const a2 = readJsonSafe(path.join(DATA_DIR, 'a2_targets.json'), []);
  const a4 = readJsonSafe(path.join(DATA_DIR, 'a4_contrast.json'), { states: [] });
  const a6 = readJsonSafe(path.join(DATA_DIR, 'a6_accessibility.json'), []);

  const devices = Array.from(new Set(manifest.map((m) => m.device))).sort();
  const themes = Array.from(new Set(manifest.map((m) => m.theme))).sort();
  const areas = Array.from(new Set(manifest.map((m) => m.area))).sort();
  const scales = Array.from(new Set(manifest.map((m) => String(m.textScale || 100)))).sort();

  // Map finding badges to matching screenshot IDs
  const cardsHtml = manifest
    .map((item) => {
      const baseName = item.file.replace(/^screens\//, '').replace(/\.png$/, '');
      const relatedFindings = findings.filter(
        (f) => f.evidenceRefs.some((r) => baseName.includes(r) || r.includes(item.id)) || f.body.includes(baseName) || f.body.includes(item.id)
      );
      const badges = relatedFindings
        .map((f) => `<a class="sev sev-${f.severity}" href="REVIEW_REPORT.md#${f.id}" title="${escapeHtml(f.title)}">${f.id} (${f.severity})</a>`)
        .join('');

      const sliceLinks = (item.slices || [])
        .map((s, idx) => `<a class="slice-link" href="${escapeHtml(s)}" target="_blank">Slice ${idx + 1}</a>`)
        .join('');

      return `
        <article class="card" data-device="${escapeHtml(item.device)}" data-theme="${escapeHtml(item.theme)}" data-area="${escapeHtml(item.area)}" data-scale="${escapeHtml(item.textScale || 100)}" data-search="${escapeHtml(`${item.id} ${item.state} ${item.route} ${item.device} ${item.reproductionSteps}`.toLowerCase())}">
          <a class="thumb-wrap" href="${escapeHtml(item.file)}" target="_blank">
            <img loading="lazy" src="${escapeHtml(item.file)}" alt="${escapeHtml(item.id)}" />
          </a>
          <div class="meta">
            <div class="meta-top">
              <span class="shot-id">${escapeHtml(baseName)}</span>
              <span class="chip">${escapeHtml(item.device)} · ${escapeHtml(item.theme)} · ${escapeHtml(item.textScale || 100)}%</span>
            </div>
            <p class="caption">${escapeHtml(item.reproductionSteps)} <span class="muted">(${escapeHtml(item.route)} · ${escapeHtml(item.viewport)} · ${escapeHtml(item.engine)})</span></p>
            ${sliceLinks ? `<div class="slices">${sliceLinks}</div>` : ''}
            ${badges ? `<div class="badges">${badges}</div>` : ''}
          </div>
        </article>`;
    })
    .join('\n');

  const findingsSummaryHtml = findings.length
    ? findings
        .map(
          (f) => `<li><span class="sev sev-${f.severity}">${f.severity}</span> <strong>${escapeHtml(f.id)}</strong>: ${escapeHtml(f.title)}</li>`
        )
        .join('')
    : '<li><em>No parsed findings yet — run review:pack after writing REVIEW_REPORT.md to link badges.</em></li>';

  const summaryStats = {
    totalShots: manifest.length,
    totalSlices: manifest.reduce((n, m) => n + (m.slices?.length || 0), 0),
    findingsCount: findings.length,
    s0Count: findings.filter((f) => f.severity === 'S0').length,
    s1Count: findings.filter((f) => f.severity === 'S1').length,
    auditTargetsHits: a2.reduce((n, r) => n + (r.undersizedCount || 0), 0),
    auditContrastHits: (a4.states || []).reduce((n, r) => n + (r.contrastFailureCount || 0), 0),
    auditAxeHits: a6.reduce((n, r) => n + (r.axe?.violationCount || 0), 0),
  };

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Paper Work — Independent UI/UX Review Gallery</title>
<style>
  :root { --bg:#faf9f6; --card:#fff; --ink:#171614; --muted:#5c5448; --line:#e3ded4; --accent:#c53a27; }
  * { box-sizing:border-box; }
  body { margin:0; font-family:system-ui,-apple-system,sans-serif; background:var(--bg); color:var(--ink); line-height:1.45; }
  header { position:sticky; top:0; z-index:20; background:rgba(250,249,246,0.96); backdrop-filter:blur(8px); border-bottom:1px solid var(--line); padding:14px 20px; }
  h1 { margin:0 0 6px; font-size:20px; }
  .stats { display:flex; flex-wrap:wrap; gap:10px; font-size:13px; color:var(--muted); margin-bottom:10px; }
  .stats b { color:var(--ink); }
  .filters { display:flex; flex-wrap:wrap; gap:10px; align-items:center; }
  select, input[type="search"] { padding:6px 10px; border:1px solid var(--line); border-radius:8px; background:#fff; color:var(--ink); font-size:13px; }
  main { max-width:1600px; margin:0 auto; padding:20px; }
  details.findings-box { background:#fff; border:1px solid var(--line); border-radius:10px; padding:12px 16px; margin-bottom:18px; }
  details.findings-box summary { cursor:pointer; font-weight:600; font-size:14px; }
  details.findings-box ul { margin:10px 0 0; padding-left:18px; font-size:13px; display:grid; gap:6px; }
  .grid { display:grid; grid-template-columns:repeat(auto-fill, minmax(310px, 1fr)); gap:16px; }
  .card { background:var(--card); border:1px solid var(--line); border-radius:10px; overflow:hidden; display:flex; flex-direction:column; }
  .card.hidden { display:none; }
  .thumb-wrap { display:block; background:#efece6; border-bottom:1px solid var(--line); height:280px; overflow:hidden; text-align:center; }
  .thumb-wrap img { max-width:100%; max-height:100%; width:auto; height:100%; object-fit:contain; }
  .meta { padding:10px 12px; display:flex; flex-direction:column; gap:6px; }
  .meta-top { display:flex; justify-content:space-between; gap:8px; align-items:flex-start; flex-wrap:wrap; }
  .shot-id { font-family:ui-monospace,Consolas,monospace; font-size:11px; font-weight:600; color:var(--ink); word-break:break-all; }
  .chip { font-size:11px; background:#f2efe8; padding:2px 7px; border-radius:99px; white-space:nowrap; }
  .caption { margin:0; font-size:12px; color:#2b2722; }
  .muted { color:var(--muted); }
  .slices, .badges { display:flex; flex-wrap:wrap; gap:6px; }
  .slice-link { font-size:11px; color:var(--accent); text-decoration:underline; }
  .sev { display:inline-block; font-size:11px; font-weight:700; padding:2px 7px; border-radius:6px; text-decoration:none; }
  .sev-S0 { background:#7f1d1d; color:#fff; }
  .sev-S1 { background:#c53a27; color:#fff; }
  .sev-S2 { background:#b45309; color:#fff; }
  .sev-S3 { background:#e7e2d8; color:#171614; }
  .doc-links { margin-left:auto; display:flex; gap:10px; font-size:13px; }
  .doc-links a { color:var(--accent); font-weight:600; text-decoration:none; }
</style>
</head>
<body>
<header>
  <h1>Paper Work — Independent UI/UX Review Gallery</h1>
  <div class="stats">
    <span>Screenshots: <b>${summaryStats.totalShots}</b> (+${summaryStats.totalSlices} tall slices)</span>
    <span>Findings: <b>${summaryStats.findingsCount}</b> (${summaryStats.s0Count} S0, ${summaryStats.s1Count} S1)</span>
    <span>A2 Target Hits: <b>${summaryStats.auditTargetsHits}</b></span>
    <span>A4 Contrast Hits: <b>${summaryStats.auditContrastHits}</b></span>
    <span>A6 Axe Hits: <b>${summaryStats.auditAxeHits}</b></span>
    <span id="visible-count">Showing: <b>${summaryStats.totalShots}</b></span>
    <div class="doc-links">
      <a href="REVIEW_REPORT.md" target="_blank">REVIEW_REPORT.md</a>
      <a href="PASTE_BACK_SUMMARY.md" target="_blank">PASTE_BACK_SUMMARY.md</a>
      <a href="MISSING.md" target="_blank">MISSING.md</a>
    </div>
  </div>
  <div class="filters">
    <select id="f-device"><option value="">All devices</option>${devices.map((d) => `<option value="${escapeHtml(d)}">${escapeHtml(d)}</option>`).join('')}</select>
    <select id="f-theme"><option value="">All themes</option>${themes.map((t) => `<option value="${escapeHtml(t)}">${escapeHtml(t)}</option>`).join('')}</select>
    <select id="f-area"><option value="">All areas</option>${areas.map((a) => `<option value="${escapeHtml(a)}">${escapeHtml(a)}</option>`).join('')}</select>
    <select id="f-scale"><option value="">All text scales</option>${scales.map((s) => `<option value="${escapeHtml(s)}">${escapeHtml(s)}%</option>`).join('')}</select>
    <input id="f-search" type="search" placeholder="Filter by state, route, ID..." />
  </div>
</header>
<main>
  <details class="findings-box">
    <summary>Linked Findings Index (${findings.length})</summary>
    <ul>${findingsSummaryHtml}</ul>
  </details>
  <section class="grid" id="grid">
    ${cardsHtml}
  </section>
</main>
<script>
  const cards = Array.from(document.querySelectorAll('.card'));
  const els = ['f-device','f-theme','f-area','f-scale','f-search'].map((id) => document.getElementById(id));
  function applyFilters() {
    const [dev, th, ar, sc, q] = els.map((e) => e.value.trim().toLowerCase());
    let shown = 0;
    for (const c of cards) {
      const ok =
        (!dev || c.dataset.device.toLowerCase() === dev) &&
        (!th || c.dataset.theme.toLowerCase() === th) &&
        (!ar || c.dataset.area.toLowerCase() === ar) &&
        (!sc || c.dataset.scale === sc) &&
        (!q || c.dataset.search.includes(q));
      c.classList.toggle('hidden', !ok);
      if (ok) shown++;
    }
    document.getElementById('visible-count').innerHTML = 'Showing: <b>' + shown + '</b>';
  }
  els.forEach((e) => e.addEventListener('input', applyFilters));
  els.forEach((e) => e.addEventListener('change', applyFilters));
</script>
</body>
</html>`;

  const outPath = path.join(REVIEW_DIR, 'gallery.html');
  fs.writeFileSync(outPath, html, 'utf8');
  console.log(`Built ${outPath} with ${manifest.length} screenshots and ${findings.length} linked findings.`);
}

main();
