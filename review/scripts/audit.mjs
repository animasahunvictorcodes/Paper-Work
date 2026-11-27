import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import {
  BASE_URL,
  DATA_DIR,
  FIXTURES_DIR,
  LOGS_DIR,
  REVIEW_DIR,
  ROOT_DIR,
  attachPageLogs,
  buildDeviceProfiles,
  createDeterministicContext,
  ensureReviewDirs,
  injectCaptureCssAndWaitReady,
  launchBrowsers,
  startPreviewServer,
} from './lib/shared.mjs';

const require = createRequire(import.meta.url);
const AXE_PATH = require.resolve('axe-core/axe.min.js');

ensureReviewDirs();

const logsStore = {
  console: [],
  pageErrors: [],
  network: [],
  failedRequests: [],
  cspViolations: [],
};

// Audit accumulators A1-A7
const a1Results = [];
const a2Results = [];
const a3Results = [];
const a4Results = [];
const a5Results = [];
const a6Results = [];

async function openEditorReady(page, theme, { textScale = 100 } = {}) {
  await page.goto(`${BASE_URL}/editor?review=1`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => Boolean(window.__review), { timeout: 12000 });
  await page.evaluate(async ({ th, ts }) => {
    await window.__review.setTheme(th);
    if (ts !== 100) await window.__review.setTextScale(ts);
  }, { th: theme, ts: textScale });
}

/**
 * Runs A1-A6 in-browser DOM/style/contrast/icon/axe measurements on the active page.
 */
async function inspectState(page, dev, stateMeta) {
  const { id: stateId, route, theme, textScale = 100, waitCanvas = false } = stateMeta;
  const fontStatus = await injectCaptureCssAndWaitReady(page, { waitCanvas });

  // Inject axe-core if not already loaded
  const hasAxe = await page.evaluate(() => Boolean(window.axe));
  if (!hasAxe) {
    await page.addScriptTag({ path: AXE_PATH });
  }

  const domAudit = await page.evaluate(() => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    function getSelector(el) {
      if (!el || el.nodeType !== 1) return '';
      if (el.id) return `#${el.id}`;
      const parts = [];
      let cur = el;
      let depth = 0;
      while (cur && cur.nodeType === 1 && depth < 4) {
        let part = cur.tagName.toLowerCase();
        const cls = typeof cur.className === 'string' ? cur.className.trim().split(/\s+/).filter(Boolean).slice(0, 2) : [];
        if (cls.length) part += '.' + cls.join('.');
        const testId = cur.getAttribute('data-testid') || cur.getAttribute('data-tour');
        if (testId) part += `[data=${testId}]`;
        parts.unshift(part);
        cur = cur.parentElement;
        depth++;
      }
      return parts.join(' > ');
    }

    function isVisible(el) {
      if (!el) return false;
      const st = getComputedStyle(el);
      if (st.display === 'none' || st.visibility === 'hidden' || parseFloat(st.opacity) === 0) return false;
      const r = el.getBoundingClientRect();
      if (r.width <= 0.5 || r.height <= 0.5) return false;
      return true;
    }

    function parseRgba(str) {
      if (!str || str === 'transparent') return [0, 0, 0, 0];
      const m = str.match(/rgba?\(([^)]+)\)/);
      if (!m) return null;
      const parts = m[1].split(/[,\s/]+/).filter(Boolean).map(Number);
      return [parts[0] || 0, parts[1] || 0, parts[2] || 0, parts.length > 3 && !isNaN(parts[3]) ? parts[3] : 1];
    }

    function blendOver(fg, bg) {
      const a = fg[3];
      return [
        Math.round(fg[0] * a + bg[0] * (1 - a)),
        Math.round(fg[1] * a + bg[1] * (1 - a)),
        Math.round(fg[2] * a + bg[2] * (1 - a)),
        1,
      ];
    }

    function getEffectiveBg(el) {
      const layers = [];
      let cur = el;
      while (cur && cur.nodeType === 1) {
        const bg = parseRgba(getComputedStyle(cur).backgroundColor);
        if (bg && bg[3] > 0) {
          layers.push(bg);
          if (bg[3] >= 0.999) break;
        }
        cur = cur.parentElement;
      }
      const isDark = document.documentElement.classList.contains('dark');
      let acc = isDark ? [14, 13, 12, 1] : [250, 249, 246, 1];
      for (let i = layers.length - 1; i >= 0; i--) {
        acc = blendOver(layers[i], acc);
      }
      return acc;
    }

    function relLum(rgb) {
      const s = [rgb[0], rgb[1], rgb[2]].map((c) => {
        const v = c / 255;
        return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
      });
      return 0.2126 * s[0] + 0.7152 * s[1] + 0.0722 * s[2];
    }

    function contrastRatio(rgb1, rgb2) {
      const l1 = relLum(rgb1);
      const l2 = relLum(rgb2);
      const hi = Math.max(l1, l2);
      const lo = Math.min(l1, l2);
      return Number(((hi + 0.05) / (lo + 0.05)).toFixed(2));
    }

    function isRedAccent(rgb) {
      if (!rgb || rgb[3] < 0.2) return false;
      const [r, g, b] = rgb;
      return r >= 170 && r > g * 1.75 && r > b * 1.85;
    }

    const allEls = Array.from(document.querySelectorAll('body *'));
    const interactiveSel = 'button, a[href], input, select, textarea, [role="button"], [role="tab"], [role="menuitem"], [role="checkbox"], [role="switch"]';
    const interactiveEls = Array.from(document.querySelectorAll(interactiveSel)).filter(isVisible);

    // ---------------------------------------------------------
    // A1: LAYOUT INTEGRITY
    // ---------------------------------------------------------
    const horizOverflow = Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) > vw + 1;
    const outOfBounds = [];
    const clippedContent = [];
    const truncatedText = [];
    const oversizedElements = [];
    const unreachableControls = [];
    const overlappingInteractive = [];

    for (const el of allEls) {
      if (!isVisible(el)) continue;
      const r = el.getBoundingClientRect();
      const st = getComputedStyle(el);

      // Out of bounds horizontally on viewport (when ancestor isn't horizontally scrollable)
      if ((r.left < -2 || r.right > vw + 2) && r.width < vw * 1.5) {
        let insideScrollX = false;
        let p = el.parentElement;
        while (p) {
          const pst = getComputedStyle(p);
          if (pst.overflowX === 'auto' || pst.overflowX === 'scroll') {
            insideScrollX = true;
            break;
          }
          p = p.parentElement;
        }
        if (!insideScrollX) {
          outOfBounds.push({
            selector: getSelector(el),
            rect: { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) },
            vw,
          });
        }
      }

      // Clipped content: overflow hidden/clip where scrollWidth/Height exceeds clientWidth/Height
      if ((st.overflowX === 'hidden' || st.overflowX === 'clip' || st.overflowY === 'hidden' || st.overflowY === 'clip')) {
        const clipX = (st.overflowX === 'hidden' || st.overflowX === 'clip') && el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 3;
        const clipY = (st.overflowY === 'hidden' || st.overflowY === 'clip') && el.clientHeight > 0 && el.scrollHeight > el.clientHeight + 3;
        const isIntentionalEllipsis = st.textOverflow === 'ellipsis' && st.whiteSpace === 'nowrap';
        if ((clipX || clipY) && !isIntentionalEllipsis && el.tagName !== 'HTML' && el.tagName !== 'BODY') {
          clippedContent.push({
            selector: getSelector(el),
            text: (el.innerText || '').trim().slice(0, 60),
            client: `${el.clientWidth}x${el.clientHeight}`,
            scroll: `${el.scrollWidth}x${el.scrollHeight}`,
            overflow: `${st.overflowX}/${st.overflowY}`,
          });
        }
        if (isIntentionalEllipsis && clipX) {
          const hasTooltip = Boolean(el.getAttribute('title') || el.getAttribute('aria-label') || el.closest('[title]'));
          truncatedText.push({
            selector: getSelector(el),
            text: (el.innerText || '').trim().slice(0, 60),
            hasTooltip,
            clientW: el.clientWidth,
            scrollW: el.scrollWidth,
          });
        }
      }

      // Elements > 85% of viewport that are not canvas/stage/full-screen modal/tour/overlay/root
      const role = el.getAttribute('role') || '';
      const areaFrac = (r.width * r.height) / (vw * vh);
      const isRootOrStage = ['HTML', 'BODY', 'MAIN', 'HEADER', 'SECTION', 'DIV'].includes(el.tagName) && (
        el.id === 'root' ||
        el.classList.contains('min-h-screen') ||
        role === 'dialog' ||
        el.closest('[data-testid="phone-spotlight-tour"]') ||
        el.querySelector('canvas') ||
        st.position === 'fixed'
      );
      if (areaFrac > 0.85 && !isRootOrStage && el.tagName !== 'CANVAS') {
        oversizedElements.push({
          selector: getSelector(el),
          tag: el.tagName,
          size: `${Math.round(r.width)}x${Math.round(r.height)}`,
          areaPct: Math.round(areaFrac * 100),
        });
      }
    }

    // Unreachable controls + overlapping interactive controls
    const inViewInteractive = [];
    for (const el of interactiveEls) {
      const r = el.getBoundingClientRect();
      if (r.bottom > 0 && r.top < vh && r.right > 0 && r.left < vw) {
        inViewInteractive.push({ el, r });
        const cx = Math.min(vw - 1, Math.max(1, r.left + r.width / 2));
        const cy = Math.min(vh - 1, Math.max(1, r.top + r.height / 2));
        const hit = document.elementFromPoint(cx, cy);
        const reachable = hit && (hit === el || el.contains(hit) || hit.contains(el));
        if (!reachable && !el.disabled) {
          unreachableControls.push({
            selector: getSelector(el),
            label: (el.getAttribute('aria-label') || el.innerText || '').trim().slice(0, 50),
            rect: { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) },
            hitSelector: getSelector(hit),
          });
        }
      }
    }

    for (let i = 0; i < inViewInteractive.length; i++) {
      for (let j = i + 1; j < inViewInteractive.length; j++) {
        const a = inViewInteractive[i];
        const b = inViewInteractive[j];
        if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
        const ix = Math.max(0, Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left));
        const iy = Math.max(0, Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top));
        if (ix > 4 && iy > 4) {
          overlappingInteractive.push({
            a: getSelector(a.el),
            b: getSelector(b.el),
            overlapPx: `${Math.round(ix)}x${Math.round(iy)}`,
          });
        }
      }
    }

    // ---------------------------------------------------------
    // A2: SIZE AND TARGETS
    // ---------------------------------------------------------
    const isPhone = vw < 640;
    const minTarget = isPhone ? 44 : 32;
    const undersizedTargets = [];
    const tightSpacing = [];
    const tallControls = [];
    const wideFloating = [];

    for (const item of inViewInteractive) {
      const { el, r } = item;
      const isInlineLink = el.tagName === 'A' && Boolean(el.closest('p, li, td'));
      const isHiddenFileInput = el.tagName === 'INPUT' && (el.type === 'file' || el.className?.includes('sr-only'));
      if (isHiddenFileInput) continue;

      if ((r.width < minTarget || r.height < minTarget) && !isInlineLink) {
        undersizedTargets.push({
          selector: getSelector(el),
          label: (el.getAttribute('aria-label') || el.innerText || el.getAttribute('title') || '').trim().slice(0, 50),
          width: Number(r.width.toFixed(1)),
          height: Number(r.height.toFixed(1)),
          requiredMin: minTarget,
          tag: el.tagName,
        });
      }

      const isHeroOrCard = r.width > vw * 0.45 && (el.closest('section') || el.tagName === 'A');
      if (r.height > 64 && !isHeroOrCard && el.tagName !== 'TEXTAREA' && !el.closest('[data-testid*="dropzone"]')) {
        tallControls.push({
          selector: getSelector(el),
          label: (el.getAttribute('aria-label') || el.innerText || '').trim().slice(0, 50),
          height: Math.round(r.height),
        });
      }
    }

    // Pairwise spacing < 8px among nearby targets in same horizontal row or vertical stack
    for (let i = 0; i < inViewInteractive.length; i++) {
      for (let j = i + 1; j < inViewInteractive.length; j++) {
        const a = inViewInteractive[i];
        const b = inViewInteractive[j];
        if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
        const dx = Math.max(0, b.r.left - a.r.right, a.r.left - b.r.right);
        const dy = Math.max(0, b.r.top - a.r.bottom, a.r.top - b.r.bottom);
        const vertOverlap = Math.min(a.r.bottom, b.r.bottom) > Math.max(a.r.top, b.r.top) + 4;
        const horizOverlap = Math.min(a.r.right, b.r.right) > Math.max(a.r.left, b.r.left) + 4;
        if (vertOverlap && dx > 0 && dx < 8) {
          tightSpacing.push({
            axis: 'x',
            gapPx: Number(dx.toFixed(1)),
            a: getSelector(a.el),
            b: getSelector(b.el),
          });
        } else if (horizOverlap && dy > 0 && dy < 8) {
          tightSpacing.push({
            axis: 'y',
            gapPx: Number(dy.toFixed(1)),
            a: getSelector(a.el),
            b: getSelector(b.el),
          });
        }
      }
    }

    // Floating elements wider than vw - 16px (excluding full-screen backdrops/shells/bottom sheets intentionally full-width)
    for (const el of allEls) {
      if (!isVisible(el)) continue;
      const st = getComputedStyle(el);
      if (st.position === 'fixed') {
        const r = el.getBoundingClientRect();
        const isBackdropOrFullSheet =
          (r.height >= vh - 10 && r.width >= vw - 2) ||
          el.tagName === 'HEADER' ||
          el.tagName === 'NAV' ||
          el.getAttribute('role') === 'dialog' && r.height > vh * 0.35;
        if (r.width > vw - 16 && r.height < vh * 0.85 && !isBackdropOrFullSheet) {
          wideFloating.push({
            selector: getSelector(el),
            width: Math.round(r.width),
            maxAllowed: vw - 16,
            height: Math.round(r.height),
          });
        }
      }
    }

    // ---------------------------------------------------------
    // A3: TYPOGRAPHY
    // ---------------------------------------------------------
    const monospaceElements = [];
    const smallFonts = [];
    const allCapsElements = [];
    const counterMetrics = [];
    const fallbackFonts = [];

    for (const el of allEls) {
      if (!isVisible(el)) continue;
      const directText = Array.from(el.childNodes)
        .filter((n) => n.nodeType === 3)
        .map((n) => n.textContent.trim())
        .join(' ')
        .trim();
      if (!directText) continue;

      const st = getComputedStyle(el);
      const ff = st.fontFamily || '';
      const fSize = parseFloat(st.fontSize);

      if (/mono|courier|consolas|menlo/i.test(ff)) {
        const isAllowedMono =
          el.tagName === 'KBD' ||
          Boolean(el.closest('kbd, code, pre')) ||
          (el.tagName === 'INPUT' && /regex|pattern/i.test(el.placeholder || el.getAttribute('aria-label') || '')) ||
          window.location.pathname.includes('diagnostics') ||
          window.location.pathname.includes('clip-lab');
        monospaceElements.push({
          selector: getSelector(el),
          text: directText.slice(0, 60),
          fontFamily: ff,
          fontSize: fSize,
          allowedCategory: isAllowedMono,
        });
      } else if (!/Inter|Bricolage/i.test(ff)) {
        fallbackFonts.push({
          selector: getSelector(el),
          fontFamily: ff,
          text: directText.slice(0, 40),
        });
      }

      // Font size minimums: 16px body prose, 14px secondary UI, 12px micro labels
      const isParagraph = ['P', 'LI', 'BLOCKQUOTE'].includes(el.tagName);
      const isLabelOrBadge = fSize < 12;
      if (isLabelOrBadge || (isParagraph && fSize < 16) || (!isParagraph && fSize < 14 && el.closest('main, [role="dialog"]'))) {
        if (fSize < 12 || (isParagraph && fSize < 15.5)) {
          smallFonts.push({
            selector: getSelector(el),
            tag: el.tagName,
            text: directText.slice(0, 50),
            fontSize: Number(fSize.toFixed(1)),
            expectedMin: isParagraph ? 16 : 12,
          });
        }
      }

      if (st.textTransform === 'uppercase' && directText.length > 1) {
        allCapsElements.push({
          selector: getSelector(el),
          text: directText.slice(0, 50),
          fontSize: fSize,
          letterSpacing: st.letterSpacing,
        });
      }

      // Tabular numerals check on pure numeric badges / counters / page counters / zoom %
      if (/^(\d+|\d+\/\d+|\d+%|99\+|\d{1,3}(,\d{3})+(\s+pages)?)$/.test(directText)) {
        const fvn = st.fontVariantNumeric || '';
        const ffSett = st.fontFeatureSettings || '';
        const hasTabular = fvn.includes('tabular-nums') || ffSett.includes('tnum');
        counterMetrics.push({
          selector: getSelector(el),
          text: directText,
          hasTabularNums: hasTabular,
          fontVariantNumeric: fvn,
        });
      }
    }

    // ---------------------------------------------------------
    // A4: COLOR, CONTRAST & RED ACCENT DISCIPLINE
    // ---------------------------------------------------------
    const contrastFailures = [];
    const disabledLowContrast = [];
    const redAccentUses = [];

    for (const el of allEls) {
      if (!isVisible(el)) continue;
      const st = getComputedStyle(el);
      const bg = getEffectiveBg(el);
      const fg = parseRgba(st.color);
      const borderTop = parseRgba(st.borderTopColor);
      const bgParsed = parseRgba(st.backgroundColor);

      const directText = Array.from(el.childNodes)
        .filter((n) => n.nodeType === 3)
        .map((n) => n.textContent.trim())
        .join(' ')
        .trim();

      if (directText && fg) {
        const compFg = fg[3] < 1 ? blendOver(fg, bg) : fg;
        const opacity = parseFloat(st.opacity) || 1;
        const finalFg = opacity < 1 ? blendOver([compFg[0], compFg[1], compFg[2], opacity], bg) : compFg;
        const ratio = contrastRatio(finalFg, bg);
        const fSize = parseFloat(st.fontSize);
        const fWeight = parseInt(st.fontWeight, 10) || 400;
        const isLarge = fSize >= 24 || (fSize >= 18.66 && fWeight >= 700);
        const threshold = isLarge ? 3.0 : 4.5;
        const isDisabled = Boolean(el.disabled || el.closest('[disabled], [aria-disabled="true"], .opacity-50, .opacity-40'));

        if (isDisabled) {
          if (ratio < 3.0) {
            disabledLowContrast.push({
              selector: getSelector(el),
              text: directText.slice(0, 40),
              ratio,
              fg: `rgb(${finalFg.slice(0, 3).join(',')})`,
              bg: `rgb(${bg.slice(0, 3).join(',')})`,
            });
          }
        } else if (ratio < threshold) {
          contrastFailures.push({
            kind: 'text',
            selector: getSelector(el),
            text: directText.slice(0, 40),
            ratio,
            required: threshold,
            fontSize: fSize,
            fontWeight: fWeight,
            fg: `rgb(${finalFg.slice(0, 3).join(',')})`,
            bg: `rgb(${bg.slice(0, 3).join(',')})`,
          });
        }
      }

      // Check SVG icon inside interactive button for >= 3:1
      if (el.tagName === 'svg' && el.closest('button, a, [role="button"]')) {
        const stroke = parseRgba(st.stroke) || parseRgba(st.color);
        if (stroke && stroke[3] > 0.2) {
          const btnDisabled = Boolean(el.closest('[disabled], [aria-disabled="true"]'));
          if (!btnDisabled) {
            const ratio = contrastRatio(stroke[3] < 1 ? blendOver(stroke, bg) : stroke, bg);
            if (ratio < 3.0) {
              contrastFailures.push({
                kind: 'icon',
                selector: getSelector(el.closest('button, a, [role="button"]')),
                label: (el.closest('button, a, [role="button"]')?.getAttribute('aria-label') || '').slice(0, 40),
                ratio,
                required: 3.0,
                fg: `rgb(${stroke.slice(0, 3).join(',')})`,
                bg: `rgb(${bg.slice(0, 3).join(',')})`,
              });
            }
          }
        }
      }

      // Count red accent usage
      const redInBg = bgParsed && isRedAccent(bgParsed);
      const redInFg = fg && isRedAccent(fg) && Boolean(directText);
      const redInBorder = borderTop && isRedAccent(borderTop) && parseFloat(st.borderTopWidth) > 0;
      if (redInBg || redInFg || redInBorder) {
        const text = (el.getAttribute('aria-label') || el.innerText || '').trim().slice(0, 45);
        const clsStr = typeof el.className === 'string' ? el.className : '';
        let classification = 'OTHER_CHECK';
        if (/export/i.test(text) || el.closest('[data-tour="export-pdf"]')) classification = 'Export';
        else if (/delete|remove|clear|redact|erase|discard|reset/i.test(text)) classification = 'Destructive/Redact';
        else if (el.getAttribute('aria-pressed') === 'true' || el.getAttribute('aria-selected') === 'true' || /bg-accent/.test(clsStr) && /button|tab/i.test(el.tagName)) classification = 'Active/Selected';
        else if (el.closest('[aria-label="Mobile Studio Navigation"], [data-tour="tool-tabs"]')) classification = 'Active Tool';
        redAccentUses.push({
          selector: getSelector(el),
          text,
          classification,
          where: [redInBg && 'bg', redInFg && 'fg', redInBorder && 'border'].filter(Boolean).join('+'),
        });
      }
    }

    // ---------------------------------------------------------
    // A5: ICONS PER TOOLBAR / GROUP
    // ---------------------------------------------------------
    const iconGroups = {};
    const iconMismatches = [];
    const iconDuplicates = [];
    const svgs = Array.from(document.querySelectorAll('svg')).filter(isVisible);
    for (const svg of svgs) {
      if (svg.closest('[data-testid="mascot-svg"], .paperwork-clip-svg')) continue;
      const r = svg.getBoundingClientRect();
      if (r.width > 48 || r.height > 48) continue; // Skip large hero illustrations / Clip mascot
      const container = svg.closest('nav, header, [role="toolbar"], [role="dialog"], aside, footer, section') || document.body;
      const groupKey = getSelector(container);
      if (!iconGroups[groupKey]) iconGroups[groupKey] = [];
      const geom = Array.from(svg.querySelectorAll('path, circle, rect, line, polyline, polygon'))
        .map((n) => n.tagName + ':' + (n.getAttribute('d') || n.getAttribute('cx') || n.getAttribute('x1') || n.getAttribute('x') || ''))
        .join('|');
      const ownerBtn = svg.closest('button, a, [role="button"]');
      const label = ownerBtn ? (ownerBtn.getAttribute('aria-label') || ownerBtn.getAttribute('title') || ownerBtn.innerText || '').trim().slice(0, 40) : '';
      const st = getComputedStyle(svg);
      const sw = svg.getAttribute('stroke-width') || st.strokeWidth || '';
      iconGroups[groupKey].push({
        label,
        w: Math.round(r.width),
        h: Math.round(r.height),
        strokeWidth: sw,
        geomHash: geom.slice(0, 120),
      });
    }

    for (const [group, list] of Object.entries(iconGroups)) {
      if (list.length < 2) continue;
      const byGeom = new Map();
      const sizes = new Set();
      const strokes = new Set();
      for (const ic of list) {
        if (ic.geomHash) {
          if (!byGeom.has(ic.geomHash)) byGeom.set(ic.geomHash, []);
          byGeom.get(ic.geomHash).push(ic.label || '(unlabeled)');
        }
        sizes.add(`${ic.w}x${ic.h}`);
        if (ic.strokeWidth) strokes.add(String(ic.strokeWidth));
      }
      for (const [hash, labels] of byGeom.entries()) {
        const distinctLabels = Array.from(new Set(labels));
        if (distinctLabels.length > 1) {
          iconDuplicates.push({ group, labels: distinctLabels, geomHash: hash.slice(0, 60) });
        }
      }
      if (sizes.size > 2 || strokes.size > 1) {
        iconMismatches.push({ group, sizes: Array.from(sizes), strokeWidths: Array.from(strokes) });
      }
    }

    // ---------------------------------------------------------
    // A6: ACCESSIBILITY CHECKS (names, headings, landmarks)
    // ---------------------------------------------------------
    const iconButtonsMissingName = [];
    for (const item of inViewInteractive) {
      const el = item.el;
      if (!['BUTTON', 'A'].includes(el.tagName) && el.getAttribute('role') !== 'button') continue;
      const aria = (el.getAttribute('aria-label') || '').trim();
      const ariaBy = el.getAttribute('aria-labelledby');
      const text = (el.innerText || '').trim();
      const title = (el.getAttribute('title') || '').trim();
      if (!aria && !ariaBy && !text && !title) {
        iconButtonsMissingName.push({ selector: getSelector(el), html: el.outerHTML.slice(0, 120) });
      }
    }

    const headings = Array.from(document.querySelectorAll('h1,h2,h3,h4,h5,h6')).filter(isVisible).map((h) => ({
      level: parseInt(h.tagName.slice(1), 10),
      text: (h.innerText || '').trim().slice(0, 50),
    }));
    const headingSkips = [];
    for (let i = 1; i < headings.length; i++) {
      if (headings[i].level > headings[i - 1].level + 1) {
        headingSkips.push({ from: headings[i - 1], to: headings[i] });
      }
    }

    const landmarks = {
      main: document.querySelectorAll('main').length,
      nav: document.querySelectorAll('nav').length,
      header: document.querySelectorAll('header').length,
      footer: document.querySelectorAll('footer').length,
    };

    return {
      a1: {
        horizOverflow,
        outOfBounds: outOfBounds.slice(0, 30),
        clippedContent: clippedContent.slice(0, 30),
        truncatedText: truncatedText.slice(0, 30),
        oversizedElements: oversizedElements.slice(0, 20),
        unreachableControls: unreachableControls.slice(0, 30),
        overlappingInteractive: overlappingInteractive.slice(0, 30),
      },
      a2: {
        undersizedCount: undersizedTargets.length,
        undersizedTargets: undersizedTargets.slice(0, 50),
        tightSpacingCount: tightSpacing.length,
        tightSpacing: tightSpacing.slice(0, 40),
        tallControls: tallControls.slice(0, 20),
        wideFloating: wideFloating.slice(0, 20),
      },
      a3: {
        monospaceCount: monospaceElements.length,
        disallowedMonospace: monospaceElements.filter((m) => !m.allowedCategory),
        allMonospace: monospaceElements.slice(0, 40),
        fallbackFonts: fallbackFonts.slice(0, 20),
        smallFonts: smallFonts.slice(0, 30),
        allCapsElements: allCapsElements.slice(0, 30),
        counterMetrics: counterMetrics.slice(0, 30),
      },
      a4: {
        contrastFailureCount: contrastFailures.length,
        contrastFailures: contrastFailures.slice(0, 50),
        disabledLowContrast: disabledLowContrast.slice(0, 30),
        redAccentCount: redAccentUses.length,
        redAccentUses: redAccentUses.slice(0, 40),
      },
      a5: {
        iconDuplicates,
        iconMismatches,
        groupCount: Object.keys(iconGroups).length,
      },
      a6_dom: {
        iconButtonsMissingName,
        headings,
        headingSkips,
        h1Count: headings.filter((h) => h.level === 1).length,
        landmarks,
      },
    };
  });

  // Run axe-core
  const axeResult = await page.evaluate(async () => {
    try {
      const res = await window.axe.run(document, {
        runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'] },
      });
      return {
        violationCount: res.violations.length,
        violations: res.violations.map((v) => ({
          id: v.id,
          impact: v.impact,
          help: v.help,
          nodeCount: v.nodes.length,
          sampleTarget: v.nodes[0]?.target?.join(' ') || '',
        })),
      };
    } catch (e) {
      return { error: String(e) };
    }
  });

  const meta = { stateId, device: dev.name, engine: dev.engine, route, theme, textScale };
  a1Results.push({ ...meta, ...domAudit.a1 });
  a2Results.push({ ...meta, ...domAudit.a2 });
  a3Results.push({ ...meta, fontsLoaded: fontStatus, ...domAudit.a3 });
  a4Results.push({ ...meta, ...domAudit.a4 });
  a5Results.push({ ...meta, ...domAudit.a5 });
  a6Results.push({ ...meta, ...domAudit.a6_dom, axe: axeResult });
}

/**
 * Tab-through focus ring + focus obscured behind sticky layers check on representative states
 */
async function runKeyboardFocusAudit(page, dev, stateId) {
  const focusSteps = [];
  for (let i = 0; i < 20; i++) {
    await page.keyboard.press('Tab');
    const step = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return null;
      const st = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      const cx = Math.min(window.innerWidth - 1, Math.max(1, r.left + r.width / 2));
      const cy = Math.min(window.innerHeight - 1, Math.max(1, r.top + r.height / 2));
      const hit = document.elementFromPoint(cx, cy);
      const obscured = !(hit && (hit === el || el.contains(hit) || hit.contains(el)));
      const hasOutline = st.outlineStyle !== 'none' && parseFloat(st.outlineWidth) > 0 && st.outlineColor !== 'rgba(0, 0, 0, 0)';
      const hasShadow = st.boxShadow !== 'none';
      return {
        tag: el.tagName,
        label: (el.getAttribute('aria-label') || el.innerText || el.id || '').trim().slice(0, 40),
        hasVisibleFocusSignal: hasOutline || hasShadow,
        outline: `${st.outlineWidth} ${st.outlineStyle} ${st.outlineColor}`,
        boxShadow: st.boxShadow === 'none' ? 'none' : 'present',
        obscuredBySticky: obscured,
      };
    });
    if (step) focusSteps.push(step);
  }
  return { stateId, device: dev.name, stepsChecked: focusSteps.length, missingRing: focusSteps.filter((s) => !s.hasVisibleFocusSignal), obscured: focusSteps.filter((s) => s.obscuredBySticky) };
}

/**
 * A8: Fluidity & gesture performance via CDP CPU throttling (4x Standard, 6x Lite)
 */
async function runFluidityAudit(chromiumBrowser, devPhone, devDesktop) {
  const sessions = [];

  async function measureWindow(page, label, fn) {
    await page.evaluate(() => {
      window.__perfData = { frames: [], longTasks: [], lastTs: performance.now(), active: true };
      if (!window.__ltObserver) {
        try {
          window.__ltObserver = new PerformanceObserver((list) => {
            for (const entry of list.getEntries()) {
              if (window.__perfData?.active) {
                window.__perfData.longTasks.push(entry.duration);
              }
            }
          });
          window.__ltObserver.observe({ type: 'longtask', buffered: false });
        } catch {}
      }
      function tick(now) {
        if (!window.__perfData || !window.__perfData.active) return;
        const dt = now - window.__perfData.lastTs;
        window.__perfData.lastTs = now;
        if (dt > 0 && dt < 2000) window.__perfData.frames.push(dt);
        requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    });

    const t0 = Date.now();
    const extra = await fn();
    const elapsedMs = Date.now() - t0;

    const metrics = await page.evaluate(() => {
      window.__perfData.active = false;
      const frames = window.__perfData.frames.slice(1).sort((a, b) => a - b);
      const lt = window.__perfData.longTasks;
      const pct = (p) => (frames.length ? frames[Math.min(frames.length - 1, Math.floor(frames.length * p))] : 0);
      const dropped16 = frames.filter((f) => f > 20).length;
      const dropped33 = frames.filter((f) => f > 33.4).length;
      return {
        frameCount: frames.length,
        p50Ms: Number(pct(0.5).toFixed(2)),
        p95Ms: Number(pct(0.95).toFixed(2)),
        maxFrameMs: frames.length ? Number(frames[frames.length - 1].toFixed(2)) : 0,
        droppedOver20msPct: frames.length ? Number(((dropped16 / frames.length) * 100).toFixed(1)) : 0,
        droppedOver33msPct: frames.length ? Number(((dropped33 / frames.length) * 100).toFixed(1)) : 0,
        longTaskCount: lt.length,
        longestTaskMs: lt.length ? Number(Math.max(...lt).toFixed(2)) : 0,
      };
    });
    sessions.push({ session: label, elapsedMs, ...metrics, ...(extra || {}) });
    console.log(`  [A8] ${label}: p50=${metrics.p50Ms}ms p95=${metrics.p95Ms}ms dropped>33ms=${metrics.droppedOver33msPct}% longestTask=${metrics.longestTaskMs}ms`);
  }

  for (const pass of [
    { tier: 'standard', cpuThrottle: 4 },
    { tier: 'lite', cpuThrottle: 6 },
  ]) {
    const ctx = await chromiumBrowser.newContext({
      viewport: devPhone.viewport,
      deviceScaleFactor: devPhone.deviceScaleFactor,
      isMobile: true,
      hasTouch: true,
      serviceWorkers: 'block',
    });
    const page = await ctx.newPage();
    attachPageLogs(page, `a8_${pass.tier}`, logsStore);

    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: pass.cpuThrottle });

    await page.addInitScript(() => {
      localStorage.setItem('paperwork_phone_tour_completed', 'true');
      localStorage.setItem('paperwork_tour_dismissed', 'true');
    });
    await openEditorReady(page, 'light');
    await page.evaluate(async (t) => {
      await window.__review.setTier(t);
      await window.__review.openSample();
    }, pass.tier);
    await page.waitForTimeout(300);

    // 1. Drag an object for 10 seconds (only full 10s on 4x Standard; 4s on 6x Lite to manage runtime)
    await page.evaluate(async () => {
      await window.__review.setTool('annotate');
      await window.__review.selectObject('signature', 'top-left');
    });
    const dragDurationMs = pass.tier === 'standard' ? 10000 : 4000;
    await measureWindow(page, `drag_object_${pass.tier}_${pass.cpuThrottle}x`, async () => {
      const box = await page.locator('canvas').first().boundingBox();
      if (!box) return { error: 'no canvas' };
      const sx = box.x + box.width * 0.25;
      const sy = box.y + box.height * 0.25;
      await page.mouse.move(sx, sy);
      await page.mouse.down();
      const start = Date.now();
      let step = 0;
      while (Date.now() - start < dragDurationMs) {
        const ang = (step++ * 12 * Math.PI) / 180;
        await page.mouse.move(sx + Math.cos(ang) * 40, sy + Math.sin(ang) * 40);
        await page.waitForTimeout(16);
      }
      await page.mouse.up();
      return { durationTargetMs: dragDurationMs };
    });

    // 2. Pinch & Pan via CDP multi-touch + single-finger pan
    await measureWindow(page, `pinch_and_pan_${pass.tier}_${pass.cpuThrottle}x`, async () => {
      const box = await page.locator('canvas').first().boundingBox();
      if (!box) return { error: 'no canvas' };
      const cx = Math.round(box.x + box.width / 2);
      const cy = Math.round(box.y + box.height / 2);
      try {
        await cdp.send('Input.dispatchTouchEvent', {
          type: 'touchStart',
          touchPoints: [
            { x: cx - 20, y: cy, id: 1 },
            { x: cx + 20, y: cy, id: 2 },
          ],
        });
        for (let k = 1; k <= 12; k++) {
          await cdp.send('Input.dispatchTouchEvent', {
            type: 'touchMove',
            touchPoints: [
              { x: cx - 20 - k * 5, y: cy, id: 1 },
              { x: cx + 20 + k * 5, y: cy, id: 2 },
            ],
          });
          await page.waitForTimeout(20);
        }
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      } catch (e) {
        return { pinchError: String(e) };
      }
      return { pinchSteps: 12 };
    });

    // 3. Scroll thumbnail list of 1,332-page document
    await page.evaluate(async () => {
      await window.__review.openLargeDoc();
    });
    await page.locator('nav[aria-label="Mobile Studio Navigation"] button:has-text("Pages")').click();
    await page.waitForTimeout(250);
    await measureWindow(page, `scroll_large_thumbs_${pass.tier}_${pass.cpuThrottle}x`, async () => {
      const scrolled = await page.evaluate(async () => {
        const scroller = Array.from(document.querySelectorAll('div')).find((d) => d.scrollHeight > d.clientHeight + 200 && getComputedStyle(d).overflowY !== 'visible');
        if (!scroller) return { found: false };
        for (let i = 0; i < 20; i++) {
          scroller.scrollTop += 240;
          await new Promise((r) => setTimeout(r, 30));
        }
        return { found: true, finalScrollTop: scroller.scrollTop, scrollHeight: scroller.scrollHeight };
      });
      return scrolled;
    });

    // 4. Drag bottom sheet handle (and test tap toggle)
    await page.locator('button[aria-label="Close sheet"]').click().catch(() => {});
    await page.evaluate(() => window.__review.openSample());
    await page.locator('nav[aria-label="Mobile Studio Navigation"] button:has-text("Sign")').click();
    await page.waitForTimeout(200);
    await measureWindow(page, `drag_sheet_${pass.tier}_${pass.cpuThrottle}x`, async () => {
      const handle = page.locator('div[role="button"][aria-label*="Toggle sheet height"]').first();
      const hb = await handle.boundingBox();
      const sheetBefore = await handle.locator('..').boundingBox();
      if (hb) {
        await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2);
        await page.mouse.down();
        await page.mouse.move(hb.x + hb.width / 2, hb.y - 220, { steps: 10 });
        await page.mouse.up();
        await page.waitForTimeout(100);
      }
      const sheetAfterDrag = await handle.locator('..').boundingBox();
      await handle.click().catch(() => {});
      await page.waitForTimeout(150);
      const sheetAfterTap = await handle.locator('..').boundingBox();
      return {
        heightBefore: sheetBefore ? Math.round(sheetBefore.height) : 0,
        heightAfterPointerDrag: sheetAfterDrag ? Math.round(sheetAfterDrag.height) : 0,
        heightAfterTap: sheetAfterTap ? Math.round(sheetAfterTap.height) : 0,
      };
    });

    // 5. Switch tools 30 times
    await page.locator('button[aria-label="Close sheet"]').click().catch(() => {});
    await measureWindow(page, `switch_tools_30_${pass.tier}_${pass.cpuThrottle}x`, async () => {
      const tools = ['Pages', 'Annotate', 'Sign', 'Edit', 'Redact'];
      for (let i = 0; i < 30; i++) {
        await page.locator('button[aria-label="Close sheet"]').click({ timeout: 500 }).catch(() => {});
        await page.locator(`nav[aria-label="Mobile Studio Navigation"] button:has-text("${tools[i % tools.length]}")`).click({ timeout: 2000 }).catch(() => {});
        await page.waitForTimeout(25);
      }
      return { switches: 30 };
    });
    await page.locator('button[aria-label="Close sheet"]').click().catch(() => {});

    // 6. Draw a long stroke
    await page.evaluate(async () => {
      await window.__review.setTool('annotate');
    });
    await page.locator('nav[aria-label="Mobile Studio Navigation"] button:has-text("Annotate")').click();
    await page.locator('button:has-text("Draw")').first().click().catch(() => {});
    await page.locator('button[aria-label="Close sheet"]').click().catch(() => {});
    await measureWindow(page, `draw_long_stroke_${pass.tier}_${pass.cpuThrottle}x`, async () => {
      const box = await page.locator('canvas').first().boundingBox();
      if (!box) return { error: 'no canvas' };
      await page.mouse.move(box.x + 30, box.y + 80);
      await page.mouse.down();
      for (let i = 0; i < 40; i++) {
        await page.mouse.move(box.x + 30 + (i / 40) * (box.width - 60), box.y + 80 + Math.sin(i * 0.4) * 50);
        await page.waitForTimeout(12);
      }
      await page.mouse.up();
      return { points: 40 };
    });

    // 7. Drag Clip avatar across viewport
    await measureWindow(page, `drag_clip_${pass.tier}_${pass.cpuThrottle}x`, async () => {
      const clipBtn = page.locator('[data-tour="phone-clip-avatar"]').first();
      const cb = await clipBtn.boundingBox();
      if (!cb) return { error: 'no clip' };
      await page.mouse.move(cb.x + cb.width / 2, cb.y + cb.height / 2);
      await page.mouse.down();
      for (let i = 1; i <= 15; i++) {
        await page.mouse.move(cb.x + cb.width / 2 - i * 16, cb.y + cb.height / 2 - i * 10);
        await page.waitForTimeout(16);
      }
      await page.mouse.up();
      await page.waitForTimeout(150);
      const after = await clipBtn.boundingBox();
      return {
        before: { x: Math.round(cb.x), y: Math.round(cb.y) },
        after: after ? { x: Math.round(after.x), y: Math.round(after.y) } : null,
      };
    });

    await ctx.close();
  }

  return { sessions };
}

/**
 * A9: Real Service Worker offline reload + edit + export, manifest installability, real corrupt upload
 */
async function runOfflineAndInstallAudit(chromiumBrowser, devPhone) {
  const manifestRes = await fetch(`${BASE_URL}/manifest.json`);
  const manifestJson = await manifestRes.json().catch(() => null);
  const iconChecks = [];
  if (manifestJson?.icons) {
    for (const ic of manifestJson.icons) {
      const url = ic.src.startsWith('/') ? `${BASE_URL}${ic.src}` : `${BASE_URL}/${ic.src}`;
      const r = await fetch(url).catch(() => null);
      iconChecks.push({ src: ic.src, sizes: ic.sizes, purpose: ic.purpose || 'any', ok: Boolean(r?.ok), status: r?.status || 0 });
    }
  }

  const ctx = await chromiumBrowser.newContext({
    viewport: devPhone.viewport,
    deviceScaleFactor: devPhone.deviceScaleFactor,
    isMobile: true,
    hasTouch: true,
    serviceWorkers: 'allow',
  });
  const page = await ctx.newPage();
  const offlineFailedRequests = [];
  page.on('requestfailed', (req) => {
    offlineFailedRequests.push({ url: req.url(), failure: req.failure()?.errorText || 'failed' });
  });
  attachPageLogs(page, 'a9_offline_pwa', logsStore);

  await page.addInitScript(() => {
    localStorage.setItem('paperwork_phone_tour_completed', 'true');
    localStorage.setItem('paperwork_tour_dismissed', 'true');
  });

  await page.goto(`${BASE_URL}/editor?review=1`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);

  const swOnlineStatus = await page.evaluate(async () => {
    if (!('serviceWorker' in navigator)) return { supported: false };
    const reg = await navigator.serviceWorker.getRegistration();
    const cacheNames = await caches.keys();
    const cachedUrls = [];
    for (const name of cacheNames) {
      const cache = await caches.open(name);
      const keys = await cache.keys();
      for (const k of keys) cachedUrls.push(new URL(k.url).pathname);
    }
    return {
      supported: true,
      hasRegistration: Boolean(reg),
      activeScript: reg?.active?.scriptURL || null,
      state: reg?.active?.state || null,
      controller: Boolean(navigator.serviceWorker.controller),
      cacheNames,
      cachedCount: cachedUrls.length,
      hasCmapsCached: cachedUrls.some((u) => u.includes('/cmaps/')),
      hasStandardFontsCached: cachedUrls.some((u) => u.includes('/standard_fonts/')),
      hasFontsCached: cachedUrls.some((u) => u.includes('.woff2')),
      sampleCachedUrls: cachedUrls.slice(0, 25),
    };
  });

  // Reload to ensure SW controls page, then go offline
  await page.reload({ waitUntil: 'networkidle' });
  await ctx.setOffline(true);

  let offlineEditorOpened = false;
  let offlineSampleLoaded = false;
  let offlineExportSucceeded = false;
  let offlineExportError = null;
  const countBeforeOfflineNav = offlineFailedRequests.length;

  try {
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 10000 });
    await page.waitForFunction(() => Boolean(window.__review), { timeout: 8000 });
    offlineEditorOpened = true;
    await page.evaluate(() => window.__review.openSample());
    await page.waitForTimeout(400);
    offlineSampleLoaded = await page.evaluate(() => document.querySelectorAll('canvas').length > 0);
    await page.evaluate(async () => {
      await window.__review.seedAnnotateShapeAndStroke();
      await window.__review.openSheet('export');
    });
    await page.waitForTimeout(200);
    const btn = page.locator('[role="dialog"][aria-labelledby="export-dialog-title"] button:has-text("Export")').last();
    await btn.click();
    await page.waitForSelector('text=Save PDF', { timeout: 8000 });
    offlineExportSucceeded = true;
  } catch (err) {
    offlineExportError = String(err.message || err);
  }

  // Test real corrupt file upload via File Input while back online
  await ctx.setOffline(false);
  let realCorruptFileBanner = '';
  try {
    await page.goto(`${BASE_URL}/editor?review=1`, { waitUntil: 'networkidle' });
    const fileInput = page.locator('input[type="file"]').first();
    await fileInput.setInputFiles(path.join(FIXTURES_DIR, 'corrupt_truncated.pdf'));
    await page.waitForTimeout(700);
    realCorruptFileBanner = await page.evaluate(() => document.body.innerText.slice(0, 400));
  } catch (err) {
    realCorruptFileBanner = `Upload test err: ${err.message}`;
  }

  await ctx.close();

  const checklist = {
    hasName: Boolean(manifestJson?.name),
    hasShortName: Boolean(manifestJson?.short_name),
    hasStartUrl: Boolean(manifestJson?.start_url),
    hasDisplayStandalone: manifestJson?.display === 'standalone' || manifestJson?.display === 'fullscreen' || manifestJson?.display === 'minimal-ui',
    has192Icon: Boolean(iconChecks.find((i) => i.sizes?.includes('192x192') && i.ok)),
    has512Icon: Boolean(iconChecks.find((i) => i.sizes?.includes('512x512') && i.ok)),
    hasMaskableIcon: Boolean(iconChecks.find((i) => i.purpose?.includes('maskable') && i.ok)),
    hasThemeColor: Boolean(manifestJson?.theme_color),
    hasBackgroundColor: Boolean(manifestJson?.background_color),
    allIconsReachable: iconChecks.length > 0 && iconChecks.every((i) => i.ok),
  };

  return {
    swOnlineStatus,
    offlineReload: {
      offlineEditorOpened,
      offlineSampleLoaded,
      offlineExportSucceeded,
      offlineExportError,
      failedRequestsDuringOffline: offlineFailedRequests.slice(countBeforeOfflineNav),
    },
    realCorruptUploadSample: realCorruptFileBanner,
    manifestChecklist: checklist,
    iconChecks,
  };
}

async function main() {
  console.log('Starting Paper Work Programmatic Audits A1-A9...');
  const server = await startPreviewServer(4173);
  const { chromiumBrowser, webkitBrowser, realWebKit } = await launchBrowsers();
  const DEVICES = buildDeviceProfiles(chromiumBrowser, webkitBrowser, realWebKit);

  const keyboardAudits = [];

  // Run A1-A6 across all Tier 1 states on phone-android, phone-iphone, desktop-m, desktop-xl, desktop-1310
  for (const theme of ['light', 'dark']) {
    for (const dev of [DEVICES['phone-android'], DEVICES['phone-iphone'], DEVICES['desktop-m']]) {
      const ctx = await createDeterministicContext(dev, { theme });
      const page = await ctx.newPage();
      attachPageLogs(page, `audit_${dev.name}_${theme}`, logsStore);

      const applyTheme = async () => {
        await page.evaluate((th) => {
          if (th === 'dark') document.documentElement.classList.add('dark');
          else document.documentElement.classList.remove('dark');
        }, theme);
      };

      // Marketing
      await page.goto(`${BASE_URL}/?review=1`, { waitUntil: 'networkidle' });
      await applyTheme();
      await inspectState(page, dev, { id: 'marketing_home', route: '/', theme });
      keyboardAudits.push(await runKeyboardFocusAudit(page, dev, `marketing_home_${theme}`));

      await page.goto(`${BASE_URL}/merge-pdf?review=1`, { waitUntil: 'networkidle' });
      await applyTheme();
      await inspectState(page, dev, { id: 'marketing_merge_pdf', route: '/merge-pdf', theme });

      await page.goto(`${BASE_URL}/about?review=1`, { waitUntil: 'networkidle' });
      await applyTheme();
      await inspectState(page, dev, { id: 'marketing_about', route: '/about', theme });

      await page.goto(`${BASE_URL}/404?review=1`, { waitUntil: 'networkidle' });
      await applyTheme();
      await inspectState(page, dev, { id: 'marketing_404', route: '/404', theme });

      // Diagnostics & Clip Lab
      await page.goto(`${BASE_URL}/diagnostics?review=1`, { waitUntil: 'networkidle' });
      await applyTheme();
      await page.waitForTimeout(700);
      await inspectState(page, dev, { id: 'diagnostics', route: '/diagnostics', theme });

      await page.goto(`${BASE_URL}/clip-lab?debug=1&review=1`, { waitUntil: 'networkidle' });
      await applyTheme();
      await page.waitForTimeout(200);
      await inspectState(page, dev, { id: 'clip_lab', route: '/clip-lab?debug=1', theme });

      // Editor empty + sample + modals + errors + long name + large doc
      await openEditorReady(page, theme);
      await inspectState(page, dev, { id: 'editor_empty', route: '/editor', theme });

      await page.evaluate(() => window.__review.openSample());
      await inspectState(page, dev, { id: 'editor_sample_pages', route: '/editor', theme, waitCanvas: true });
      keyboardAudits.push(await runKeyboardFocusAudit(page, dev, `editor_sample_${theme}`));

      await page.evaluate(() => window.__review.openSheet('export'));
      await inspectState(page, dev, { id: 'editor_export', route: '/editor', theme });
      keyboardAudits.push(await runKeyboardFocusAudit(page, dev, `editor_export_${theme}`));
      await page.keyboard.press('Escape');

      await page.evaluate(() => window.__review.openSheet('quick-actions'));
      await inspectState(page, dev, { id: 'editor_quick_actions', route: '/editor', theme });
      await page.keyboard.press('Escape');

      await page.evaluate(() => window.__review.openSheet('all-tools'));
      await inspectState(page, dev, { id: 'editor_all_tools', route: '/editor', theme });
      await page.keyboard.press('Escape');

      await page.evaluate(() => window.__review.showError('corrupt-file'));
      await inspectState(page, dev, { id: 'error_corrupt', route: '/editor', theme });

      await openEditorReady(page, theme);
      await page.evaluate(async () => {
        await window.__review.openLargeDoc();
      });
      await inspectState(page, dev, { id: 'editor_large_1332', route: '/editor', theme, waitCanvas: true });

      if (dev.isMobile) {
        await openEditorReady(page, theme);
        await page.evaluate(async () => {
          await window.__review.openSample();
          await window.__review.setChanges(105);
        });
        await inspectState(page, dev, { id: 'phone_changes_105', route: '/editor', theme, waitCanvas: true });

        await page.locator('nav[aria-label="Mobile Studio Navigation"] button:has-text("Annotate")').click();
        await inspectState(page, dev, { id: 'phone_sheet_annotate', route: '/editor', theme });
        await page.locator('button[aria-label="Close sheet"]').click({ timeout: 1000 }).catch(() => {});

        await page.locator('nav[aria-label="Mobile Studio Navigation"] button:has-text("Sign")').click();
        await inspectState(page, dev, { id: 'phone_sheet_sign', route: '/editor', theme });
        await page.locator('button[aria-label="Close sheet"]').click({ timeout: 1000 }).catch(() => {});

        await page.locator('nav[aria-label="Mobile Studio Navigation"] button:has-text("Redact")').click();
        await inspectState(page, dev, { id: 'phone_tool_redact', route: '/editor', theme });

        await page.locator('nav[aria-label="Mobile Studio Navigation"] button[aria-label="More tools"]').click();
        await inspectState(page, dev, { id: 'phone_sheet_more', route: '/editor', theme });
        await page.locator('button[aria-label="Close sheet"]').click({ timeout: 1000 }).catch(() => {});

        await page.evaluate(() => window.__review.openSheet('settings'));
        await inspectState(page, dev, { id: 'phone_settings', route: '/editor', theme });
      }

      await ctx.close();
    }

    // Phone 200% text scale audit + Forced Colors audit
    for (const dev of [DEVICES['phone-android'], DEVICES['phone-iphone']]) {
      const ctx200 = await createDeterministicContext(dev, { theme });
      const p200 = await ctx200.newPage();
      await openEditorReady(p200, theme, { textScale: 200 });
      await p200.evaluate(() => window.__review.openSample());
      await inspectState(p200, dev, { id: 'phone_sample_200', route: '/editor', theme, textScale: 200, waitCanvas: true });
      await p200.evaluate(() => window.__review.openSheet('export'));
      await inspectState(p200, dev, { id: 'phone_export_200', route: '/editor', theme, textScale: 200 });
      await ctx200.close();
    }
  }

  // Desktop 1310px and XL + Forced Colors + Spotlight Tour keyboard checks
  const ctx1310 = await createDeterministicContext(DEVICES['desktop-1310'], { theme: 'light' });
  const p1310 = await ctx1310.newPage();
  await openEditorReady(p1310, 'light');
  await p1310.evaluate(() => window.__review.openSample());
  await inspectState(p1310, DEVICES['desktop-1310'], { id: 'desktop_topbar_1310', route: '/editor', theme: 'light', waitCanvas: true });
  await ctx1310.close();

  const ctxXL = await createDeterministicContext(DEVICES['desktop-xl'], { theme: 'dark' });
  const pXL = await ctxXL.newPage();
  await openEditorReady(pXL, 'dark');
  await pXL.evaluate(() => window.__review.openSample());
  await inspectState(pXL, DEVICES['desktop-xl'], { id: 'desktop_xl_dark', route: '/editor', theme: 'dark', waitCanvas: true });
  await ctxXL.close();

  const ctxFC = await createDeterministicContext(DEVICES['desktop-m'], { theme: 'light', forcedColors: true });
  const pFC = await ctxFC.newPage();
  await openEditorReady(pFC, 'light');
  await pFC.evaluate(() => window.__review.openSample());
  await inspectState(pFC, DEVICES['desktop-m'], { id: 'desktop_forced_colors', route: '/editor', theme: 'light', waitCanvas: true });
  await ctxFC.close();

  // A8: Fluidity
  console.log('\n=== A8: FLUIDITY (4x Standard & 6x Lite CPU Throttle) ===');
  const a8Result = await runFluidityAudit(chromiumBrowser, DEVICES['phone-android'], DEVICES['desktop-m']);

  // A9: Offline & Install
  console.log('\n=== A9: OFFLINE & INSTALLABILITY ===');
  const a9Result = await runOfflineAndInstallAudit(chromiumBrowser, DEVICES['phone-android']);

  await chromiumBrowser.close();
  if (webkitBrowser !== chromiumBrowser) await webkitBrowser.close();
  server.close();

  // Merge A7 logs from capture if present
  const captureConsolePath = path.join(LOGS_DIR, 'console.json');
  const capturePageErrPath = path.join(LOGS_DIR, 'page_errors.json');
  const captureNetPath = path.join(LOGS_DIR, 'network.json');
  const captureFailPath = path.join(LOGS_DIR, 'failed_requests.json');
  const captureCspPath = path.join(LOGS_DIR, 'csp_violations.json');
  const readJson = (p) => (fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : []);

  const a7Result = {
    auditLogs: logsStore,
    captureLogsSummary: {
      consoleCount: readJson(captureConsolePath).length,
      pageErrorCount: readJson(capturePageErrPath).length,
      nonGetOrThirdPartyCount: readJson(captureNetPath).length,
      thirdPartyCount: readJson(captureNetPath).filter((x) => x.isThirdParty).length,
      failedRequestCount: readJson(captureFailPath).length,
      cspViolationCount: readJson(captureCspPath).length,
    },
  };

  fs.writeFileSync(path.join(DATA_DIR, 'a1_layout.json'), JSON.stringify(a1Results, null, 2));
  fs.writeFileSync(path.join(DATA_DIR, 'a2_targets.json'), JSON.stringify(a2Results, null, 2));
  fs.writeFileSync(path.join(DATA_DIR, 'a3_typography.json'), JSON.stringify(a3Results, null, 2));
  fs.writeFileSync(path.join(DATA_DIR, 'a4_contrast.json'), JSON.stringify({ states: a4Results, keyboardFocus: keyboardAudits }, null, 2));
  fs.writeFileSync(path.join(DATA_DIR, 'a5_icons.json'), JSON.stringify(a5Results, null, 2));
  fs.writeFileSync(path.join(DATA_DIR, 'a6_accessibility.json'), JSON.stringify(a6Results, null, 2));
  fs.writeFileSync(path.join(DATA_DIR, 'a7_network_console.json'), JSON.stringify(a7Result, null, 2));
  fs.writeFileSync(path.join(DATA_DIR, 'a8_fluidity.json'), JSON.stringify(a8Result, null, 2));
  fs.writeFileSync(path.join(DATA_DIR, 'a9_offline_pwa.json'), JSON.stringify(a9Result, null, 2));

  // Print concise summary
  const totalUndersized = a2Results.reduce((acc, r) => acc + r.undersizedCount, 0);
  const totalContrastFails = a4Results.reduce((acc, r) => acc + r.contrastFailureCount, 0);
  const totalAxeViolations = a6Results.reduce((acc, r) => acc + (r.axe?.violationCount || 0), 0);
  const totalDisallowedMono = a3Results.reduce((acc, r) => acc + r.disallowedMonospace.length, 0);

  console.log('\nProgrammatic Audits Complete! Written review/data/a1..a9 JSON files.');
  console.log(`States audited: ${a1Results.length}`);
  console.log(`Aggregate hits -> undersized targets: ${totalUndersized}, contrast failures: ${totalContrastFails}, disallowed monospace: ${totalDisallowedMono}, axe violations: ${totalAxeViolations}`);
  console.log(`A9 Offline -> SW registered: ${a9Result.swOnlineStatus.hasRegistration}, offline editor: ${a9Result.offlineReload.offlineEditorOpened}, offline sample+export: ${a9Result.offlineReload.offlineExportSucceeded}`);
}

main().catch((err) => {
  console.error('Fatal audit error:', err);
  process.exit(1);
});
