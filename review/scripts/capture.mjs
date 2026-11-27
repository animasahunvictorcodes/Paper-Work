import fs from 'node:fs';
import path from 'node:path';
import {
  BASE_URL,
  DATA_DIR,
  FIXTURES_DIR,
  LOGS_DIR,
  REVIEW_DIR,
  SCREENS_DIR,
  buildDeviceProfiles,
  captureSlicesIfTall,
  createDeterministicContext,
  ensureReviewDirs,
  formatShotName,
  injectCaptureCssAndWaitReady,
  launchBrowsers,
  startPreviewServer,
  attachPageLogs,
} from './lib/shared.mjs';

ensureReviewDirs();

const args = new Set(process.argv.slice(2));
const RUN_TIER2 = args.has('--tier2') || args.has('--tier2-only');
const TIER2_ONLY = args.has('--tier2-only');

const manifestPath = path.join(REVIEW_DIR, 'manifest.json');
const existingManifest = TIER2_ONLY && fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : [];
const manifest = [...existingManifest];
const logsStore = {
  console: [],
  pageErrors: [],
  network: [],
  failedRequests: [],
  cspViolations: [],
};
const fontAudit = [];
const captureNotes = [];

let shotCounter = TIER2_ONLY && existingManifest.length ? existingManifest.length + 1 : 1;

async function recordShot(page, dev, {
  area,
  state,
  route,
  theme,
  textScale = 100,
  repro,
  waitCanvas = false,
  sliceTall = false,
}) {
  const nn = shotCounter++;
  const fileName = formatShotName({ nn, area, state, device: dev.name, theme, textScale });
  const outPath = path.join(SCREENS_DIR, fileName);

  const fontStatus = await injectCaptureCssAndWaitReady(page, { waitCanvas });
  fontAudit.push({ id: `${nn}_${area}_${state}`, device: dev.name, theme, textScale, ...fontStatus });

  await page.screenshot({ path: outPath, fullPage: false });

  let slices = [];
  if (sliceTall) {
    slices = await captureSlicesIfTall(page, dev, fileName);
  }

  const record = {
    id: `${String(nn).padStart(2, '0')}_${area}_${state}`,
    file: `screens/${fileName}`,
    slices,
    route,
    state,
    device: dev.name,
    engine: dev.engine,
    viewport: `${dev.viewport.width}x${dev.viewport.height}`,
    dpr: dev.deviceScaleFactor,
    theme,
    textScale,
    reproductionSteps: repro,
    fontsLoaded: fontStatus,
  };
  manifest.push(record);
  console.log(`  [${String(nn).padStart(3, '0')}] ${record.file}${slices.length ? ` (+${slices.length} slices)` : ''}`);
  return record;
}

async function openEditorReady(page, theme, { textScale = 100 } = {}) {
  await page.goto(`${BASE_URL}/editor?review=1`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => Boolean(window.__review), { timeout: 12000 });
  await page.evaluate(async ({ th, ts }) => {
    await window.__review.setTheme(th);
    if (ts !== 100) await window.__review.setTextScale(ts);
  }, { th: theme, ts: textScale });
}

async function seedRestorableSession(page) {
  // First open sample briefly so we get valid PDF bytes, then write directly to idb-keyval store ('keyval-store'/'keyval')
  await page.evaluate(async () => {
    await window.__review.openSample();
    await new Promise((r) => setTimeout(r, 200));
    const req = indexedDB.open('keyval-store');
    await new Promise((resolve, reject) => {
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains('keyval')) {
          req.result.createObjectStore('keyval');
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        const tx = db.transaction('keyval', 'readwrite');
        const store = tx.objectStore('keyval');
        // Grab bytes from zustand store via window? Wait: let's trigger save or write minimal valid PDF bytes
        const minimalPdf = new TextEncoder().encode(
          '%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Count 1/Kids[3 0 R]>>endobj\n3 0 obj<</Type/Page/MediaBox[0 0 595 842]/Parent 2 0 R>>endobj\nxref\n0 4\n0000000000 65535 f \n0000000009 00000 n \n0000000052 00000 n \n0000000101 00000 n \ntrailer<</Size 4/Root 1 0 R>>\nstartxref\n169\n%%EOF'
        );
        store.put(minimalPdf, 'paperwork_orig_doc_restore_1');
        store.put({
          schemaVersion: 1,
          timestamp: Date.now(),
          docId: 'doc_restore_1',
          fileName: 'Q4_Consulting_Draft.pdf',
          pageCount: 2,
          pages: [
            { id: 'doc_restore_1_p0', sourceDocId: 'doc_restore_1', sourcePageIndex: 0, rotation: 0 },
            { id: 'doc_restore_1_p1', sourceDocId: 'doc_restore_1', sourcePageIndex: 1, rotation: 90 },
          ],
          annotations: {},
          redactions: {},
          watermark: { type: 'text', text: '', opacity: 0.2, rotation: -45, fontSize: 48, color: '#000000', applyTo: 'all', pagesList: '' },
          pageNumbers: { format: 'Page 1 of {total}', position: 'bottom-center', startNumber: 1, startPage: 1, fontSize: 10, color: '#333333' },
          formFieldValues: {},
        }, 'paperwork_autosave_edits');
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      };
      req.onerror = () => reject(req.error);
    });
    await window.__review.reset();
  });
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForFunction(() => Boolean(window.__review), { timeout: 12000 });
}

async function runWithDevice(dev, theme, fn, opts = {}) {
  const ctx = await createDeterministicContext(dev, { theme, ...opts });
  const page = await ctx.newPage();
  const stateLabel = `${dev.name}_${theme}_${opts.textScale || 100}`;
  attachPageLogs(page, stateLabel, logsStore);
  try {
    await fn(page, ctx);
  } catch (err) {
    console.error(`ERROR [${stateLabel}]:`, err.message);
    captureNotes.push(`Capture error on ${stateLabel}: ${err.message}`);
  } finally {
    await ctx.close();
  }
}

async function main() {
  console.log('Starting Paper Work Production Preview Capture...');
  const server = await startPreviewServer(4173);
  const { chromiumBrowser, webkitBrowser, realWebKit } = await launchBrowsers();
  const DEVICES = buildDeviceProfiles(chromiumBrowser, webkitBrowser, realWebKit);

  const tier1MarketingDevices = [DEVICES['phone-android'], DEVICES['phone-iphone'], DEVICES['desktop-m']];
  const tier1PhoneDevices = [DEVICES['phone-android'], DEVICES['phone-iphone']];
  const tier1Themes = ['light', 'dark'];

  // =========================================================================
  // 1. MARKETING PAGES (Tier 1: home, merge-pdf, about, 404)
  // =========================================================================
  if (!TIER2_ONLY) {
  console.log('\n=== 1. MARKETING PAGES ===');
  for (const dev of tier1MarketingDevices) {
    for (const theme of tier1Themes) {
      const scales = dev.isMobile ? [100, 200] : [100];
      for (const textScale of scales) {
        await runWithDevice(dev, theme, async (page) => {
          const applyRouteStyle = async () => {
            await page.evaluate(({ th, ts }) => {
              if (th === 'dark') document.documentElement.classList.add('dark');
              else document.documentElement.classList.remove('dark');
              document.documentElement.style.fontSize = ts === 200 ? '200%' : '';
            }, { th: theme, ts: textScale });
          };

          // Home
          await page.goto(`${BASE_URL}/?review=1`, { waitUntil: 'networkidle' });
          await applyRouteStyle();
          await recordShot(page, dev, {
            area: 'marketing', state: 'home', route: '/', theme, textScale,
            sliceTall: textScale === 100,
            repro: `Open / on ${dev.name} (${theme}, ${textScale}%)`,
          });

          // Tool page (merge-pdf)
          await page.goto(`${BASE_URL}/merge-pdf?review=1`, { waitUntil: 'networkidle' });
          await applyRouteStyle();
          await recordShot(page, dev, {
            area: 'marketing', state: 'tool_merge_pdf', route: '/merge-pdf', theme, textScale,
            sliceTall: textScale === 100,
            repro: `Open /merge-pdf on ${dev.name} (${theme}, ${textScale}%)`,
          });

          if (textScale === 100) {
            // About
            await page.goto(`${BASE_URL}/about?review=1`, { waitUntil: 'networkidle' });
            await applyRouteStyle();
            await recordShot(page, dev, {
              area: 'marketing', state: 'about', route: '/about', theme, textScale,
              sliceTall: true,
              repro: `Open /about on ${dev.name} (${theme})`,
            });

            // 404
            await page.goto(`${BASE_URL}/404?review=1`, { waitUntil: 'networkidle' });
            await applyRouteStyle();
            await recordShot(page, dev, {
              area: 'marketing', state: 'not_found_404', route: '/404', theme, textScale,
              repro: `Open /404 on ${dev.name} (${theme})`,
            });
          }
        }, { textScale });
      }
    }
  }

  // =========================================================================
  // 2. EDITOR ON PHONE & DESKTOP-M (Tier 1 Core States)
  // =========================================================================
  console.log('\n=== 2. EDITOR CORE & MOBILE STATES ===');
  for (const dev of [...tier1PhoneDevices, DEVICES['desktop-m']]) {
    for (const theme of tier1Themes) {
      // A. Empty State + Restorable Session
      await runWithDevice(dev, theme, async (page) => {
        await openEditorReady(page, theme);
        await recordShot(page, dev, {
          area: 'editor', state: 'empty', route: '/editor', theme,
          repro: 'Open /editor with no document loaded',
        });

        await seedRestorableSession(page);
        await openEditorReady(page, theme);
        await page.waitForSelector('text=Restore unsaved session', { timeout: 4000 }).catch(() => {});
        await recordShot(page, dev, {
          area: 'editor', state: 'empty_restorable', route: '/editor', theme,
          repro: 'Seed IndexedDB autosave session, reload /editor',
        });
      });

      // B. Sample loaded + Quick Actions + All Tools + Settings + Storage + Export
      await runWithDevice(dev, theme, async (page) => {
        await openEditorReady(page, theme);
        await page.evaluate(() => window.__review.openSample());
        await recordShot(page, dev, {
          area: 'editor', state: 'sample_pages', route: '/editor', theme, waitCanvas: true,
          repro: 'window.__review.openSample() (default Pages tool)',
        });

        // All Tools Launcher
        await page.evaluate(() => window.__review.openSheet('all-tools'));
        await page.waitForTimeout(200);
        await recordShot(page, dev, {
          area: 'editor', state: 'all_tools', route: '/editor', theme,
          repro: 'Open All Tools Launcher modal/sheet',
        });
        await page.keyboard.press('Escape');
        await page.waitForTimeout(150);

        // Quick Actions (empty + query "merge")
        if (dev.isMobile) {
          await page.locator('[data-tour="phone-clip-avatar"] button').first().click();
        } else {
          await page.keyboard.press('Control+k');
        }
        await page.waitForTimeout(250);
        await recordShot(page, dev, {
          area: 'editor', state: 'quick_actions_empty', route: '/editor', theme,
          repro: 'Open Quick Actions with empty query',
        });
        const qaInput = page.locator('input[placeholder*="Search" i], input[placeholder*="action" i], input[role="combobox"]').first();
        if (await qaInput.count()) {
          await qaInput.fill('merge');
          await page.waitForTimeout(150);
        }
        await recordShot(page, dev, {
          area: 'editor', state: 'quick_actions_query', route: '/editor', theme,
          repro: 'Type "merge" into Quick Actions search input',
        });
        await page.keyboard.press('Escape');
        await page.locator('button[aria-label="Close" i], button[aria-label*="Close" i]').first().click({ timeout: 400 }).catch(() => {});
        await page.waitForTimeout(150);

        // Settings (General & Storage tabs)
        if (dev.isMobile) {
          await page.evaluate(() => window.__review.openSheet('settings'));
        } else {
          await page.locator('button[aria-label="Exit to site navigation"]').click();
          await page.waitForTimeout(100);
          await page.locator('button:has-text("Editor Settings")').click();
        }
        await page.waitForTimeout(200);
        await recordShot(page, dev, {
          area: 'editor', state: 'settings_general', route: '/editor', theme,
          repro: 'Open Settings modal (General tab)',
        });
        await page.locator('button:has-text("Storage")').first().click();
        await page.waitForTimeout(200);
        await recordShot(page, dev, {
          area: 'editor', state: 'settings_storage', route: '/editor', theme,
          repro: 'Switch Settings modal to Storage & Data tab',
        });
        await page.locator('button[aria-label="Close settings"]').click().catch(() => {});
        await page.waitForTimeout(150);

        // Export: Summary -> Progress 40% -> Real Export Result -> Size Warning
        await page.evaluate(() => window.__review.setChanges(3));
        await page.evaluate(() => window.__review.openSheet('export'));
        await page.waitForTimeout(200);
        await recordShot(page, dev, {
          area: 'editor', state: 'export_summary', route: '/editor', theme,
          repro: 'Open Export dialog (Summary step)',
        });
        await page.evaluate(() => window.__review.setProgress('Embedding fonts', 40));
        await page.waitForTimeout(150);
        await recordShot(page, dev, {
          area: 'editor', state: 'export_progress_40', route: '/editor', theme,
          repro: 'Export progress at 40%',
        });
        await page.evaluate(() => window.__review.setExportState('summary'));
        await page.waitForTimeout(100);
        // Trigger REAL export by clicking primary Export button in ExportModal
        const exportConfirmBtn = page.locator('[role="dialog"][aria-labelledby="export-dialog-title"] button:has-text("Export")').last();
        await exportConfirmBtn.click();
        await page.waitForSelector('text=Save PDF', { timeout: 10000 }).catch(() => {});
        await recordShot(page, dev, {
          area: 'editor', state: 'export_success', route: '/editor', theme,
          repro: 'Run real Export on sample PDF to reach Result card',
        });
        await page.evaluate(() => window.__review.setExportState('warning'));
        await page.waitForTimeout(150);
        await recordShot(page, dev, {
          area: 'editor', state: 'export_size_warning', route: '/editor', theme,
          repro: 'Export size-warning card after export',
        });
      });

      // C. Errors, Offline, Long Name, Large Doc, Redact 3 boxes, Signature 4 corners
      await runWithDevice(dev, theme, async (page, ctx) => {
        for (const errCode of ['corrupt-file', 'password-prompt', 'unsupported-file', 'memory-error']) {
          await openEditorReady(page, theme);
          await page.evaluate((c) => window.__review.showError(c), errCode);
          await recordShot(page, dev, {
            area: 'errors', state: errCode.replace('-', '_'), route: '/editor', theme,
            repro: `window.__review.showError('${errCode}')`,
          });
        }

        // Large document (1,332 pages)
        await openEditorReady(page, theme);
        await page.evaluate(() => window.__review.openLargeDoc());
        await recordShot(page, dev, {
          area: 'editor', state: 'large_doc_1332', route: '/editor', theme, waitCanvas: true,
          repro: 'window.__review.openLargeDoc() (1,332 pages)',
        });

        // Redact with 3 boxes
        await openEditorReady(page, theme);
        await page.evaluate(async () => {
          await window.__review.openSample();
          await window.__review.setTool('redact');
          await window.__review.seedThreeRedactions();
        });
        await recordShot(page, dev, {
          area: 'tools', state: 'redact_3_boxes', route: '/editor', theme, waitCanvas: true,
          repro: 'Redact tool with 3 redaction boxes on sample document',
        });

        // Signature selected at all 4 page corners (desktop + phone)
        for (const corner of ['top-left', 'top-right', 'bottom-left', 'bottom-right']) {
          await openEditorReady(page, theme);
          await page.evaluate(async (c) => {
            await window.__review.openSample();
            await window.__review.setTool('annotate');
            await window.__review.selectObject('signature', c);
          }, corner);
          await recordShot(page, dev, {
            area: 'tools', state: `sig_corner_${corner.replace('-', '_')}`, route: '/editor', theme, waitCanvas: true,
            repro: `Select signature at ${corner} corner`,
          });
        }

        // Long file name (chip, rename, export)
        await openEditorReady(page, theme);
        await page.evaluate(async () => {
          await window.__review.openSample();
          await window.__review.setLongFileName();
        });
        await recordShot(page, dev, {
          area: 'edge', state: 'long_name_chip', route: '/editor', theme, waitCanvas: true,
          repro: 'Set 113-char filename on loaded sample',
        });
        await page.evaluate(() => window.__review.openSheet('export'));
        await page.waitForTimeout(200);
        await recordShot(page, dev, {
          area: 'edge', state: 'long_name_export', route: '/editor', theme,
          repro: 'Open Export dialog with long filename',
        });
      });

      // D. Diagnostics & Clip Lab
      await runWithDevice(dev, theme, async (page) => {
        await page.goto(`${BASE_URL}/diagnostics?review=1`, { waitUntil: 'networkidle' });
        await page.evaluate((th) => {
          if (th === 'dark') document.documentElement.classList.add('dark');
          else document.documentElement.classList.remove('dark');
        }, theme);
        await page.waitForTimeout(800);
        await recordShot(page, dev, {
          area: 'diagnostics', state: 'diagnostics_run', route: '/diagnostics', theme,
          sliceTall: true,
          repro: 'Open /diagnostics and wait for automated check run',
        });

        await page.goto(`${BASE_URL}/clip-lab?debug=1&review=1`, { waitUntil: 'networkidle' });
        await page.evaluate((th) => {
          if (th === 'dark') document.documentElement.classList.add('dark');
          else document.documentElement.classList.remove('dark');
        }, theme);
        await page.waitForTimeout(300);
        await recordShot(page, dev, {
          area: 'mascot', state: 'clip_lab', route: '/clip-lab?debug=1', theme,
          sliceTall: true,
          repro: 'Open /clip-lab?debug=1',
        });
      });
    }
  }

  // =========================================================================
  // 3. PHONE-SPECIFIC FLOWS (phone-android & phone-iphone, light & dark)
  // =========================================================================
  console.log('\n=== 3. PHONE-SPECIFIC FLOWS ===');
  for (const dev of tier1PhoneDevices) {
    for (const theme of tier1Themes) {
      await runWithDevice(dev, theme, async (page, ctx) => {
        // Real Phone Bottom Nav Tools: Pages (multi-select), Annotate (shape+stroke), Sign (half + full), Edit, Redact
        await openEditorReady(page, theme);
        await page.evaluate(() => window.__review.openSample());
        await page.waitForTimeout(300);

        // Tap each bottom nav tool to see real default state
        for (const [label, stateId] of [
          ['Annotate', 'tool_annotate_default'],
          ['Sign', 'tool_sign_default'],
          ['Edit', 'tool_edit_default'],
          ['Redact', 'tool_redact_default'],
        ]) {
          await openEditorReady(page, theme);
          await page.evaluate(() => window.__review.openSample());
          await page.waitForTimeout(250);
          await page.locator(`nav[aria-label="Mobile Studio Navigation"] button:has-text("${label}")`).click();
          await page.waitForTimeout(250);
          await recordShot(page, dev, {
            area: 'phone_tools', state: stateId, route: '/editor', theme, waitCanvas: true,
            repro: `Tap "${label}" in PhoneBottomNav (real default state)`,
          });
        }

        // Sign sheet half & full (tap drag handle to toggle)
        await openEditorReady(page, theme);
        await page.evaluate(() => window.__review.openSample());
        await page.waitForTimeout(200);
        await page.locator('nav[aria-label="Mobile Studio Navigation"] button:has-text("Sign")').click();
        await page.waitForTimeout(250);
        await recordShot(page, dev, {
          area: 'phone_sheets', state: 'sign_half', route: '/editor', theme,
          repro: 'Tap Sign in bottom nav (default 40dvh half snap)',
        });
        await page.locator('div[role="button"][aria-label*="Toggle sheet height"]').click();
        await page.waitForTimeout(250);
        await recordShot(page, dev, {
          area: 'phone_sheets', state: 'sign_full', route: '/editor', theme,
          repro: 'Tap drag handle to expand Sign sheet to 85dvh full snap',
        });

        // Annotate with shape and stroke + sheet open
        await openEditorReady(page, theme);
        await page.evaluate(async () => {
          await window.__review.openSample();
          await window.__review.seedAnnotateShapeAndStroke();
        });
        await page.locator('nav[aria-label="Mobile Studio Navigation"] button:has-text("Annotate")').click();
        await page.waitForTimeout(250);
        await recordShot(page, dev, {
          area: 'phone_tools', state: 'annotate_shape_stroke', route: '/editor', theme, waitCanvas: true,
          repro: 'Annotate tool sheet with a shape and pen stroke on canvas',
        });

        // Pages sheet with multi-select
        await openEditorReady(page, theme);
        await page.evaluate(() => window.__review.openSample());
        await page.waitForTimeout(200);
        await page.locator('nav[aria-label="Mobile Studio Navigation"] button:has-text("Pages")').click();
        await page.waitForTimeout(300);
        await page.locator('button[aria-label="Select page 1"]').click();
        await page.locator('button[aria-label="Select page 2"]').click();
        await page.waitForTimeout(150);
        await recordShot(page, dev, {
          area: 'phone_sheets', state: 'pages_multiselect', route: '/editor', theme,
          repro: 'Open Pages sheet and select pages 1 & 2',
        });

        // More sheet
        await openEditorReady(page, theme);
        await page.evaluate(() => window.__review.openSample());
        await page.waitForTimeout(200);
        await page.locator('nav[aria-label="Mobile Studio Navigation"] button[aria-label="More tools"]').click();
        await page.waitForTimeout(250);
        await recordShot(page, dev, {
          area: 'phone_sheets', state: 'more_sheet', route: '/editor', theme,
          repro: 'Tap More in PhoneBottomNav',
        });

        // Clip Menu (long-press simulation via hook / 500ms press)
        await openEditorReady(page, theme);
        await page.evaluate(() => window.__review.openSample());
        await page.evaluate(() => window.__review.openSheet('clip-menu'));
        await page.waitForTimeout(200);
        await recordShot(page, dev, {
          area: 'phone_sheets', state: 'clip_menu', route: '/editor', theme,
          repro: 'Open Clip long-press menu on phone',
        });

        // File Menu + Rename Sheet + Long Name Rename
        await openEditorReady(page, theme);
        await page.evaluate(() => window.__review.openSample());
        await page.locator('[data-tour="phone-file-chip"] button').first().click();
        await page.waitForTimeout(200);
        await recordShot(page, dev, {
          area: 'phone_sheets', state: 'file_menu', route: '/editor', theme,
          repro: 'Tap file chip in PhoneTopBar to open File Menu',
        });
        await page.locator('button:has-text("Rename Document")').click();
        await page.waitForTimeout(200);
        await recordShot(page, dev, {
          area: 'phone_sheets', state: 'rename_sheet', route: '/editor', theme,
          repro: 'Open Rename Document modal from File Menu',
        });
        await page.evaluate(async () => {
          await window.__review.setLongFileName();
        });
        await page.locator('button[aria-label="Close rename dialog"]').click();
        await page.locator('button[aria-label="Rename file"]').click();
        await page.waitForTimeout(200);
        await recordShot(page, dev, {
          area: 'edge', state: 'long_name_rename', route: '/editor', theme,
          repro: 'Open Rename dialog with 113-char filename',
        });

        // Edit text with line selected + simulated keyboard
        await openEditorReady(page, theme);
        await page.evaluate(async () => {
          await window.__review.openSample();
          await window.__review.setTool('edit-text');
        });
        await page.waitForTimeout(350);
        await page.locator('div[title*="Tap to edit" i], div.border-dashed').first().click({ timeout: 3000 }).catch(() => {});
        await page.evaluate(() => window.__review.simulateKeyboard(260));
        await page.waitForTimeout(200);
        await recordShot(page, dev, {
          area: 'phone_sheets', state: 'edit_text_keyboard', route: '/editor', theme,
          repro: 'Tap text line in Edit Text tool + 260px simulated keyboard',
        });

        // Offline indicator + Received file + Undo toast + Banner
        await openEditorReady(page, theme);
        await page.evaluate(() => window.__review.openSample());
        await ctx.setOffline(true);
        await page.evaluate(() => window.__review.setOffline(true));
        await page.waitForTimeout(200);
        await recordShot(page, dev, {
          area: 'phone_states', state: 'offline_indicator', route: '/editor', theme, waitCanvas: true,
          repro: 'Go offline and verify Offline Mode badge',
        });
        await ctx.setOffline(false);
        await page.evaluate(() => window.__review.setOffline(false));

        await openEditorReady(page, theme);
        await page.evaluate(async () => {
          await window.__review.openSample();
          await window.__review.showToast('received');
        });
        await recordShot(page, dev, {
          area: 'phone_states', state: 'received_file_toast', route: '/editor', theme, waitCanvas: true,
          repro: 'Share-in "Received 1 file." toast',
        });

        await openEditorReady(page, theme);
        await page.evaluate(async () => {
          await window.__review.openSample();
          await window.__review.showToast('undo');
        });
        await recordShot(page, dev, {
          area: 'phone_states', state: 'undo_toast', route: '/editor', theme, waitCanvas: true,
          repro: 'Undo toast after page deletion',
        });

        await openEditorReady(page, theme);
        await page.evaluate(async () => {
          await window.__review.openSample();
          await window.__review.showToast('banner');
        });
        await recordShot(page, dev, {
          area: 'phone_states', state: 'offline_banner_toast', route: '/editor', theme, waitCanvas: true,
          repro: 'Offline notice banner/toast',
        });

        // Install sheet (Android prompt guide vs iPhone Add to Home Screen)
        await openEditorReady(page, theme);
        await page.evaluate(async () => {
          await window.__review.openSample();
          window.dispatchEvent(new CustomEvent('open-pwa-install'));
        });
        await page.waitForTimeout(200);
        await recordShot(page, dev, {
          area: 'phone_states', state: dev.name === 'phone-iphone' ? 'install_iphone_a2hs' : 'install_sheet',
          route: '/editor', theme,
          repro: 'Trigger open-pwa-install dialog on phone',
        });

        // Changes sheet (6 changes) and 99+ badge (105 changes)
        await openEditorReady(page, theme);
        await page.evaluate(async () => {
          await window.__review.openSample();
          await window.__review.setChanges(6);
          await window.__review.openSheet('changes');
        });
        await page.waitForTimeout(200);
        await recordShot(page, dev, {
          area: 'phone_sheets', state: 'changes_6', route: '/editor', theme,
          repro: 'Open Changes sheet with 6 real changes',
        });
        await page.evaluate(async () => {
          window.dispatchEvent(new CustomEvent('review-shell-action', { detail: { type: 'open-sheet', payload: { id: 'close' } } }));
          await window.__review.setChanges(105);
        });
        await page.waitForTimeout(200);
        await recordShot(page, dev, {
          area: 'phone_states', state: 'changes_badge_105', route: '/editor', theme,
          repro: 'Set 105 changes to inspect badge overflow / 99+ behavior',
        });

        // Clip dragged to left edge, right edge, and near bottom nav
        for (const pos of ['left', 'right', 'bottom']) {
          await openEditorReady(page, theme);
          await page.evaluate(async (p) => {
            await window.__review.openSample();
            await window.__review.setClipPosition(p);
          }, pos);
          await recordShot(page, dev, {
            area: 'mascot', state: `clip_pos_${pos}`, route: '/editor', theme, waitCanvas: true,
            repro: `Clip positioned at ${pos} edge`,
          });
        }
      });

      // Tour steps 1-4 (fresh first-visit context without skipTour)
      await runWithDevice(dev, theme, async (page) => {
        await openEditorReady(page, theme);
        await page.evaluate(() => window.__review.openSample());
        await page.waitForSelector('[data-testid="phone-spotlight-tour"]', { timeout: 3000 }).catch(async () => {
          await page.evaluate(() => window.__review.openSheet('tour'));
        });
        for (let step = 1; step <= 4; step++) {
          await page.evaluate((s) => window.__review.setTourStep(s), step);
          await page.waitForTimeout(200);
          await recordShot(page, dev, {
            area: 'phone_tour', state: `tour_step_${step}`, route: '/editor', theme,
            repro: `Mobile Spotlight Tour step ${step} of 4`,
          });
        }
      }, { skipTour: false });

      // 200% Text Scale on Tier 1 Phone Screens
      await runWithDevice(dev, theme, async (page) => {
        await openEditorReady(page, theme, { textScale: 200 });
        await recordShot(page, dev, {
          area: 'phone_scale200', state: 'empty', route: '/editor', theme, textScale: 200,
          repro: 'Empty editor at 200% text scale',
        });

        await page.evaluate(() => window.__review.openSample());
        await recordShot(page, dev, {
          area: 'phone_scale200', state: 'sample_pages', route: '/editor', theme, textScale: 200, waitCanvas: true,
          repro: 'Sample loaded at 200% text scale',
        });

        await page.evaluate(() => window.__review.openSheet('more'));
        await page.waitForTimeout(200);
        await recordShot(page, dev, {
          area: 'phone_scale200', state: 'more_sheet', route: '/editor', theme, textScale: 200,
          repro: 'More sheet at 200% text scale',
        });
        await page.locator('button[aria-label="Close sheet"]').click().catch(() => {});

        await page.locator('[data-tour="phone-clip-avatar"] button').first().click();
        await page.waitForTimeout(250);
        await recordShot(page, dev, {
          area: 'phone_scale200', state: 'quick_actions', route: '/editor', theme, textScale: 200,
          repro: 'Quick Actions at 200% text scale',
        });
        await page.keyboard.press('Escape');
        await page.locator('button[aria-label*="Close" i]').first().click({ timeout: 400 }).catch(() => {});
        await page.waitForTimeout(150);

        await page.evaluate(() => window.__review.openSheet('export'));
        await page.waitForTimeout(200);
        await recordShot(page, dev, {
          area: 'phone_scale200', state: 'export_summary', route: '/editor', theme, textScale: 200,
          repro: 'Export dialog at 200% text scale',
        });
      }, { textScale: 200 });
    }
  }

  // =========================================================================
  // 4. DESKTOP EDITOR SUITE (desktop-m, desktop-xl, desktop-1310)
  // =========================================================================
  console.log('\n=== 4. DESKTOP EDITOR SUITE ===');
  for (const dev of [DEVICES['desktop-m'], DEVICES['desktop-xl']]) {
    for (const theme of tier1Themes) {
      await runWithDevice(dev, theme, async (page) => {
        await openEditorReady(page, theme);
        await page.evaluate(() => window.__review.openSample());

        // Every tool panel
        for (const tool of ['organize', 'annotate', 'sign', 'edit-text', 'redact', 'compress', 'convert', 'crop', 'watermark', 'page-numbers']) {
          await page.evaluate((t) => window.__review.setTool(t), tool);
          await recordShot(page, dev, {
            area: 'desktop', state: `tool_${tool.replace('-', '_')}`, route: '/editor', theme, waitCanvas: true,
            repro: `Desktop tool panel: ${tool}`,
          });
        }

        // Clip dock expanded and collapsed
        await page.evaluate(async () => {
          await window.__review.setTool('sign');
          await window.__review.setClipDockCollapsed(false);
        });
        await recordShot(page, dev, {
          area: 'desktop', state: 'clip_dock_expanded', route: '/editor', theme, waitCanvas: true,
          repro: 'Right panel with Clip dock expanded',
        });
        await page.evaluate(() => window.__review.setClipDockCollapsed(true));
        await recordShot(page, dev, {
          area: 'desktop', state: 'clip_dock_collapsed', route: '/editor', theme, waitCanvas: true,
          repro: 'Right panel with Clip dock collapsed',
        });

        // Thumbnail sidebar at S, M, L
        for (const sz of ['S', 'M', 'L']) {
          const btn = page.locator(`button[aria-label="${sz === 'S' ? 'Small' : sz === 'M' ? 'Medium' : 'Large'} thumbnails"], button:text-is("${sz}")`).first();
          if (await btn.count()) {
            await btn.click();
            await page.waitForTimeout(200);
          }
          await recordShot(page, dev, {
            area: 'desktop', state: `thumbs_${sz}`, route: '/editor', theme, waitCanvas: true,
            repro: `Thumbnail sidebar at size ${sz}`,
          });
        }

        // Large Doc Banner on desktop
        await page.evaluate(() => window.__review.openLargeDoc());
        await recordShot(page, dev, {
          area: 'desktop', state: 'large_doc_banner', route: '/editor', theme, waitCanvas: true,
          repro: 'Desktop Large Document Banner (1,332 pages)',
        });

        // Export dialog & Quick Actions on desktop
        await page.evaluate(() => window.__review.openSample());
        await page.evaluate(() => window.__review.openSheet('export'));
        await page.waitForTimeout(200);
        await recordShot(page, dev, {
          area: 'desktop', state: 'export_dialog', route: '/editor', theme,
          repro: 'Desktop Export dialog',
        });
        await page.locator('button[aria-label="Close export dialog"]').click().catch(() => {});
        await page.keyboard.press('Control+k');
        await page.waitForTimeout(250);
        await recordShot(page, dev, {
          area: 'desktop', state: 'quick_actions', route: '/editor', theme,
          repro: 'Desktop Quick Actions palette',
        });
      });
    }
  }

  // Top bar at 1310px width
  for (const theme of tier1Themes) {
    await runWithDevice(DEVICES['desktop-1310'], theme, async (page) => {
      await openEditorReady(page, theme);
      await page.evaluate(() => window.__review.openSample());
      await recordShot(page, DEVICES['desktop-1310'], {
        area: 'desktop', state: 'topbar_1310', route: '/editor', theme, waitCanvas: true,
        repro: 'Desktop top bar at 1310px width',
      });
    });
  }

  // Desktop SpotlightTour steps 1-5 on desktop-m
  for (const theme of tier1Themes) {
    await runWithDevice(DEVICES['desktop-m'], theme, async (page) => {
      await openEditorReady(page, theme);
      await page.evaluate(() => window.__review.openSample());
      await page.waitForTimeout(900);
      for (let step = 1; step <= 5; step++) {
        await recordShot(page, DEVICES['desktop-m'], {
          area: 'desktop_tour', state: `tour_step_${step}`, route: '/editor', theme,
          repro: `Desktop Spotlight Tour step ${step} of 5`,
        });
        if (step < 5) {
          await page.keyboard.press('ArrowRight');
          await page.waitForTimeout(200);
        }
      }
    }, { skipTour: false });
  }
  } // end if (!TIER2_ONLY)

  // =========================================================================
  // 5. TIER 2 CAPTURES (if --tier2 flag)
  // =========================================================================
  if (RUN_TIER2) {
    if (TIER2_ONLY) {
      console.log('\n=== REFRESHING FIXED TIER 1 TRIGGERS (Quick Actions & Edit Text Modal) ===');
      const overwriteExisting = async (page, state, deviceName, theme, textScale = 100) => {
        const entry = manifest.find((m) => m.state === state && m.device === deviceName && m.theme === theme && (m.textScale || 100) === textScale);
        if (!entry) return;
        await injectCaptureCssAndWaitReady(page, { waitCanvas: true });
        await page.screenshot({ path: path.join(REVIEW_DIR, entry.file), fullPage: false });
        console.log(`  [REFRESH] ${entry.file}`);
      };
      for (const dev of [...tier1PhoneDevices, DEVICES['desktop-m']]) {
        for (const theme of ['light', 'dark']) {
          await runWithDevice(dev, theme, async (page) => {
            await openEditorReady(page, theme);
            await page.evaluate(() => window.__review.openSample());
            if (dev.isMobile) await page.locator('[data-tour="phone-clip-avatar"] button').first().click();
            else await page.keyboard.press('Control+k');
            await page.waitForTimeout(250);
            await overwriteExisting(page, 'quick_actions_empty', dev.name, theme);
            await overwriteExisting(page, 'quick_actions', dev.name, theme);
            const q = page.locator('input[placeholder*="Search" i], input[placeholder*="action" i], input[role="combobox"]').first();
            if (await q.count()) {
              await q.fill('merge');
              await page.waitForTimeout(150);
            }
            await overwriteExisting(page, 'quick_actions_query', dev.name, theme);

            if (dev.isMobile) {
              await openEditorReady(page, theme);
              await page.evaluate(async () => {
                await window.__review.openSample();
                await window.__review.setTool('edit-text');
              });
              await page.waitForTimeout(350);
              await page.locator('div[title*="Tap to edit" i], div.border-dashed').first().click({ timeout: 3000 }).catch(() => {});
              await page.evaluate(() => window.__review.simulateKeyboard(260));
              await page.waitForTimeout(200);
              await overwriteExisting(page, 'edit_text_keyboard', dev.name, theme);
            }
          });
        }
      }
      // Refresh desktop-xl quick_actions too
      for (const theme of ['light', 'dark']) {
        await runWithDevice(DEVICES['desktop-xl'], theme, async (page) => {
          await openEditorReady(page, theme);
          await page.evaluate(() => window.__review.openSample());
          await page.keyboard.press('Control+k');
          await page.waitForTimeout(250);
          await overwriteExisting(page, 'quick_actions', 'desktop-xl', theme);
        });
      }
    }
    console.log('\n=== 5. TIER 2 CAPTURES ===');
    // Tablet & Landscape + Compact phone-s + phone-android-l
    for (const devKey of ['phone-s', 'phone-android-l', 'phone-landscape', 'tablet']) {
      const dev = DEVICES[devKey];
      for (const theme of ['light', 'dark']) {
        await runWithDevice(dev, theme, async (page) => {
          await openEditorReady(page, theme);
          await page.evaluate(() => window.__review.openSample());
          await recordShot(page, dev, {
            area: 'tier2_layout', state: 'sample_pages', route: '/editor', theme, waitCanvas: true,
            repro: `Tier 2 viewport ${dev.name} (${theme})`,
          });
          await page.evaluate(() => window.__review.setTool('sign'));
          await recordShot(page, dev, {
            area: 'tier2_layout', state: 'tool_sign', route: '/editor', theme, waitCanvas: true,
            repro: `Tier 2 Sign tool on ${dev.name} (${theme})`,
          });
        });
      }
    }

    // Lite mode on phone-android & desktop-m
    for (const dev of [DEVICES['phone-android'], DEVICES['desktop-m']]) {
      await runWithDevice(dev, 'light', async (page) => {
        await openEditorReady(page, 'light');
        await page.evaluate(async () => {
          await window.__review.setTier('lite');
          await window.__review.openSample();
        });
        await recordShot(page, dev, {
          area: 'tier2_lite', state: 'lite_mode_sample', route: '/editor', theme: 'light', waitCanvas: true,
          repro: 'Lite mode enabled on sample doc',
        });
      });
    }

    // Desktop 130% & 200% text scale
    for (const scale of [130, 200]) {
      await runWithDevice(DEVICES['desktop-m'], 'light', async (page) => {
        await openEditorReady(page, 'light', { textScale: scale });
        await page.evaluate(() => window.__review.openSample());
        await recordShot(page, DEVICES['desktop-m'], {
          area: 'tier2_scale', state: 'editor_sample', route: '/editor', theme: 'light', textScale: scale, waitCanvas: true,
          repro: `Desktop at ${scale}% text scale`,
        });
      }, { textScale: scale });
    }

    // Pseudo-localization (+40%) on busiest screens
    for (const dev of [DEVICES['phone-android'], DEVICES['desktop-m']]) {
      await runWithDevice(dev, 'light', async (page) => {
        await openEditorReady(page, 'light');
        await page.evaluate(async () => {
          await window.__review.openSample();
          await window.__review.setPseudoLocale(true);
        });
        await recordShot(page, dev, {
          area: 'tier2_pseudo', state: 'sample_pseudo', route: '/editor', theme: 'light', waitCanvas: true,
          repro: 'Pseudo-locale (+40% text expansion)',
        });
        await page.evaluate(async () => {
          await window.__review.openSheet('export');
          await window.__review.setPseudoLocale(true);
        });
        await page.waitForTimeout(150);
        await recordShot(page, dev, {
          area: 'tier2_pseudo', state: 'export_pseudo', route: '/editor', theme: 'light',
          repro: 'Export dialog with pseudo-locale',
        });
      });
    }

    // Forced colors
    for (const dev of [DEVICES['phone-android'], DEVICES['desktop-m']]) {
      await runWithDevice(dev, 'light', async (page) => {
        await openEditorReady(page, 'light');
        await page.evaluate(() => window.__review.openSample());
        await recordShot(page, dev, {
          area: 'tier2_forced_colors', state: 'editor_forced_colors', route: '/editor', theme: 'light', waitCanvas: true,
          repro: 'Forced colors active mode',
        });
      }, { forcedColors: true });
    }

    // Remaining marketing pages & later-round modal features
    for (const slug of ['how-it-works', 'faq', 'security-model', 'privacy', 'terms', 'licenses', 'contact', 'compress-pdf', 'sign-pdf', 'redact-pdf', 'edit-pdf']) {
      await runWithDevice(DEVICES['desktop-m'], 'light', async (page) => {
        await page.goto(`${BASE_URL}/${slug}?review=1`, { waitUntil: 'networkidle' });
        await recordShot(page, DEVICES['desktop-m'], {
          area: 'tier2_marketing', state: slug.replace(/-/g, '_'), route: `/${slug}`, theme: 'light',
          sliceTall: true,
          repro: `Open /${slug}`,
        });
      });
    }

    for (const [evt, st] of [
      ['open-document-scanner', 'modal_scan'],
      ['open-ocr', 'modal_ocr'],
      ['open-smart-redact', 'modal_smart_redact'],
      ['open-compare', 'modal_compare'],
      ['open-forms', 'modal_forms'],
      ['open-bates', 'modal_bates'],
      ['open-protect', 'modal_protect'],
    ]) {
      await runWithDevice(DEVICES['desktop-m'], 'light', async (page) => {
        await openEditorReady(page, 'light');
        await page.evaluate(async (eventName) => {
          await window.__review.openSample();
          window.dispatchEvent(new CustomEvent(eventName));
        }, evt);
        await page.waitForTimeout(350);
        await recordShot(page, DEVICES['desktop-m'], {
          area: 'tier2_features', state: st, route: '/editor', theme: 'light',
          repro: `Dispatch ${evt} modal`,
        });
      });
    }
  }

  await chromiumBrowser.close();
  if (webkitBrowser !== chromiumBrowser) await webkitBrowser.close();
  server.close();

  // Save manifest, logs, font check summary
  fs.writeFileSync(path.join(REVIEW_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2));
  fs.writeFileSync(path.join(LOGS_DIR, 'console.json'), JSON.stringify(logsStore.console, null, 2));
  fs.writeFileSync(path.join(LOGS_DIR, 'page_errors.json'), JSON.stringify(logsStore.pageErrors, null, 2));
  fs.writeFileSync(path.join(LOGS_DIR, 'network.json'), JSON.stringify(logsStore.network, null, 2));
  fs.writeFileSync(path.join(LOGS_DIR, 'failed_requests.json'), JSON.stringify(logsStore.failedRequests, null, 2));
  fs.writeFileSync(path.join(LOGS_DIR, 'csp_violations.json'), JSON.stringify(logsStore.cspViolations, null, 2));
  fs.writeFileSync(path.join(DATA_DIR, 'fonts_loaded.json'), JSON.stringify(fontAudit, null, 2));
  fs.writeFileSync(path.join(DATA_DIR, 'capture_notes.json'), JSON.stringify({ realWebKit, captureNotes }, null, 2));

  console.log(`\nCapture complete! Total screenshots in manifest: ${manifest.length}`);
  console.log(`Console errors/warnings: ${logsStore.console.length}, Page errors: ${logsStore.pageErrors.length}, Failed requests: ${logsStore.failedRequests.length}, Third-party requests: ${logsStore.network.filter((n) => n.isThirdParty).length}`);
}

main().catch((err) => {
  console.error('Fatal capture error:', err);
  process.exit(1);
});
