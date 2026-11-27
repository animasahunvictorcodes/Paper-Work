import { useEditorStore, EditorTool, Annotation } from '../store/editorStore';
import { generateSamplePdf } from './sampleDoc';
import { toastManager } from './toastManager';
import { mascotEventBus, MascotExpression } from '../context/MascotContext';
import { deviceTierService } from './deviceTier';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

export interface ReviewHooks {
  reset: () => Promise<void>;
  openSample: () => Promise<void>;
  openLargeDoc: () => Promise<void>;
  setTool: (id: string) => Promise<void>;
  openSheet: (id: string, snap?: 'peek' | 'half' | 'full') => Promise<void>;
  setProgress: (phase: string, percent: number) => Promise<void>;
  showError: (code: string) => Promise<void>;
  showToast: (kind: string) => Promise<void>;
  setClip: (expression: string) => Promise<void>;
  setTheme: (theme: 'light' | 'dark') => Promise<void>;
  setTextScale: (scale: 100 | 130 | 200) => Promise<void>;
  setTier: (tier: 'standard' | 'lite') => Promise<void>;
  setOffline: (offline: boolean) => Promise<void>;
  selectObject: (
    type: 'signature' | 'text' | 'shape',
    corner: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'
  ) => Promise<void>;
  setLongFileName: () => Promise<void>;
  setChanges: (n: number) => Promise<void>;
  simulateKeyboard: (heightPx: number) => Promise<void>;
  setPseudoLocale: (enable: boolean) => Promise<void>;
  setExportState: (
    step: 'summary' | 'exporting' | 'result' | 'warning',
    progress?: number
  ) => Promise<void>;
  setTourStep: (step: number) => Promise<void>;
  setClipPosition: (pos: 'left' | 'right' | 'bottom') => Promise<void>;
  setClipDockCollapsed: (collapsed: boolean) => Promise<void>;
  seedThreeRedactions: () => Promise<void>;
  seedAnnotateShapeAndStroke: () => Promise<void>;
}

declare global {
  interface Window {
    __review?: ReviewHooks;
    __openQuickActions?: () => void;
  }
}

function resolveWhenIdle(minDelay = 80): Promise<void> {
  document.documentElement.removeAttribute('data-review-ready');
  return new Promise((resolve) => {
    const start = async () => {
      try {
        if (document.fonts && document.fonts.ready) {
          await document.fonts.ready;
        }
      } catch {}
      setTimeout(() => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            document.documentElement.setAttribute('data-review-ready', 'true');
            resolve();
          });
        });
      }, minDelay);
    };
    start();
  });
}

let cachedLargeDocBytes: Uint8Array | null = null;

async function generateLargeDoc1332(): Promise<Uint8Array> {
  if (cachedLargeDocBytes) return cachedLargeDocBytes;
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  const p1 = doc.addPage([595, 842]);
  p1.drawText('CORPORATE MASTER ARCHIVE (1,332 PAGES)', {
    x: 40,
    y: 780,
    size: 16,
    font: bold,
    color: rgb(0.1, 0.1, 0.1),
  });
  p1.drawText('Large Document Performance & Virtualization Test Corpus', {
    x: 40,
    y: 755,
    size: 11,
    font,
    color: rgb(0.35, 0.35, 0.35),
  });
  p1.drawText('Page 1 of 1332', {
    x: 260,
    y: 40,
    size: 10,
    font,
    color: rgb(0.5, 0.5, 0.5),
  });

  // Add remaining 1,331 lightweight pages quickly
  for (let i = 1; i < 1332; i++) {
    doc.addPage([595, 842]);
  }
  cachedLargeDocBytes = await doc.save();
  return cachedLargeDocBytes;
}

export function initReviewHooks(): void {
  if (typeof window === 'undefined') return;

  const review: ReviewHooks = {
    async reset() {
      const store = useEditorStore.getState();
      store.resetEditor();
      useEditorStore.setState({
        selectedAnnotationId: null,
        selectedAnnotationIds: [],
        selectedPageIndices: [],
        historyPast: [],
        historyFuture: [],
        isExporting: false,
        exportSuccess: false,
        errorMessage: null,
        passwordRequired: false,
        isSearchOpen: false,
        isLargeDocument: false,
        dismissLargeDocBanner: false,
      });

      window.dispatchEvent(
        new CustomEvent('review-shell-action', {
          detail: { type: 'open-sheet', payload: { id: 'close' } },
        })
      );
      window.dispatchEvent(
        new CustomEvent('review-clip-avatar', {
          detail: { openMenu: false, pos: null },
        })
      );

      const kb = document.getElementById('review-simulated-keyboard');
      if (kb) kb.remove();
      document.documentElement.style.removeProperty('--virtual-keyboard-height');
      document.documentElement.style.fontSize = '';
      document.documentElement.removeAttribute('data-pseudo-locale');

      return resolveWhenIdle(100);
    },

    async openSample() {
      const store = useEditorStore.getState();
      const sample = await generateSamplePdf();
      store.setDocument(sample.fileName, sample.bytes, sample.pageCount);
      store.setActiveTool('organize');
      return resolveWhenIdle(500);
    },

    async openLargeDoc() {
      const store = useEditorStore.getState();
      const bytes = await generateLargeDoc1332();
      store.setDocument('Corporate_Master_Archive_1332_Pages.pdf', bytes, 1332);
      store.setActiveTool('organize');
      return resolveWhenIdle(500);
    },

    async setTool(id: string) {
      const normalizedId = (id === 'edit' ? 'edit-text' : id === 'pages' ? 'organize' : id) as EditorTool;
      const store = useEditorStore.getState();
      store.setActiveTool(normalizedId);
      window.dispatchEvent(
        new CustomEvent('review-shell-action', {
          detail: { type: 'open-sheet', payload: { id: 'close' } },
        })
      );
      return resolveWhenIdle(200);
    },

    async openSheet(id: string, snap?: 'peek' | 'half' | 'full') {
      if (id === 'all-tools') {
        window.dispatchEvent(new CustomEvent('open-all-tools'));
      } else if (id === 'recent') {
        window.dispatchEvent(new CustomEvent('open-recent'));
      } else if (id === 'export') {
        const exportBtn = document.querySelector<HTMLButtonElement>(
          '#btn-export-pdf, button[aria-label="Export PDF"]'
        );
        if (exportBtn) {
          exportBtn.click();
        } else {
          window.dispatchEvent(new CustomEvent('open-export'));
        }
      } else if (id === 'quick-actions') {
        if (window.__openQuickActions) {
          window.__openQuickActions();
        } else {
          const mascotAvatar = document.querySelector<HTMLElement>(
            '[data-tour="phone-clip-avatar"] button'
          );
          if (mascotAvatar) mascotAvatar.click();
        }
      } else if (id === 'clip-menu') {
        window.dispatchEvent(
          new CustomEvent('review-clip-avatar', { detail: { openMenu: true } })
        );
      } else if (id === 'rename') {
        window.dispatchEvent(new CustomEvent('open-rename-file'));
      } else if (id === 'tour') {
        // Trigger real UI replay tour if available in phone app menu
        const appMenuBtn = document.querySelector<HTMLButtonElement>('button[aria-label="Open application menu"]');
        if (appMenuBtn) {
          appMenuBtn.click();
          await resolveWhenIdle(120);
          const replayBtn = Array.from(document.querySelectorAll('button')).find((b) =>
            /replay tour/i.test(b.textContent || '')
          );
          if (replayBtn) replayBtn.click();
        }
      } else {
        window.dispatchEvent(
          new CustomEvent('review-shell-action', {
            detail: { type: 'open-sheet', payload: { id, snap } },
          })
        );
      }

      // Note: PhoneBottomSheet supports 'half' and 'full' snaps natively (no CSS override for 'peek').
      // If snap === 'full' or 'half', click drag handle if current aria-label differs.
      if (snap === 'full' || snap === 'half') {
        await resolveWhenIdle(150);
        const handle = document.querySelector<HTMLElement>(
          'div[role="button"][aria-label*="Toggle sheet height"]'
        );
        if (handle) {
          const label = handle.getAttribute('aria-label') || '';
          const wantPct = snap === 'full' ? '85%' : '40%';
          if (!label.includes(`Currently ${wantPct}`)) {
            handle.click();
          }
        }
      }

      return resolveWhenIdle(250);
    },

    async setProgress(phase: string, percent: number) {
      useEditorStore.setState({
        isExporting: true,
        loadingMessage: `${phase} (${percent}%)`,
      });
      window.dispatchEvent(
        new CustomEvent('review-export-state', {
          detail: { step: 'exporting', pct: percent },
        })
      );
      return resolveWhenIdle(150);
    },

    async showError(code: string) {
      if (code === 'corrupt-file') {
        useEditorStore.setState({
          errorMessage:
            'What happened: Unable to open file. Why: The document appears damaged or incomplete. What to do: Choose a valid PDF or verify the file source.',
        });
      } else if (code === 'password-prompt') {
        useEditorStore.setState({ passwordRequired: true });
      } else if (code === 'unsupported-file') {
        useEditorStore.setState({
          errorMessage:
            'What happened: Unsupported file format. Why: Only valid PDF documents or standard web images are supported. What to do: Choose a standard PDF, JPG, PNG, or WebP file.',
        });
      } else if (code === 'memory-error') {
        useEditorStore.setState({
          errorMessage:
            'What happened: Memory limit reached while rendering. Why: High-resolution pages exceeded browser memory limits. What to do: Switch to Lite Mode in Settings or reopen fewer pages.',
        });
      } else {
        useEditorStore.setState({ errorMessage: code });
      }
      return resolveWhenIdle(200);
    },

    async showToast(kind: string) {
      if (kind === 'undo') {
        toastManager.show({
          id: 'review-undo-toast',
          type: 'info',
          message: 'Deleted page 2.',
          action: { label: 'Undo', onClick: () => {}, accent: true },
          durationMs: 60000,
        });
      } else if (kind === 'banner') {
        toastManager.show({
          id: 'review-banner-toast',
          type: 'info',
          message: "You're offline. Everything still works. That's the point.",
          durationMs: 60000,
        });
      } else if (kind === 'received') {
        toastManager.show({
          id: 'review-received-toast',
          type: 'info',
          message: 'Received 1 file.',
          durationMs: 60000,
        });
      } else if (kind === 'success') {
        toastManager.success('Export completed! sample_contract-edited.pdf ready.');
      } else if (kind === 'error') {
        toastManager.error('Could not save file: local storage quota limit reached.');
      }
      return resolveWhenIdle(150);
    },

    async setClip(expression: string) {
      mascotEventBus.emit('review-clip', {
        expression: expression as MascotExpression,
        priority: 'error',
        duration: 999999,
      });
      return resolveWhenIdle(100);
    },

    async setTheme(theme: 'light' | 'dark') {
      if (theme === 'dark') {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
      try {
        localStorage.setItem('pw_theme', theme);
      } catch {}
      return resolveWhenIdle(100);
    },

    async setTextScale(scale: 100 | 130 | 200) {
      document.documentElement.style.fontSize =
        scale === 200 ? '200%' : scale === 130 ? '130%' : '';
      return resolveWhenIdle(150);
    },

    async setTier(tier: 'standard' | 'lite') {
      deviceTierService.setPreference(tier);
      return resolveWhenIdle(100);
    },

    async setOffline(offline: boolean) {
      window.dispatchEvent(new Event(offline ? 'offline' : 'online'));
      return resolveWhenIdle(100);
    },

    async selectObject(
      type: 'signature' | 'text' | 'shape',
      corner: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'
    ) {
      const coords = {
        'top-left': { x: 0.06, y: 0.06, width: 0.28, height: 0.08 },
        'top-right': { x: 0.66, y: 0.06, width: 0.28, height: 0.08 },
        'bottom-left': { x: 0.06, y: 0.84, width: 0.28, height: 0.08 },
        'bottom-right': { x: 0.66, y: 0.84, width: 0.28, height: 0.08 },
      }[corner];

      const annoId = `review-anno-${type}-${corner}`;
      const annotation: Annotation = {
        id: annoId,
        type: type === 'signature' ? 'signature' : type === 'text' ? 'text' : 'rect',
        pageIndex: 0,
        x: coords.x,
        y: coords.y,
        width: coords.width,
        height: coords.height,
        color: '#c53a27',
        strokeWidth: 2,
        text: type === 'text' ? 'Approved & Reviewed' : undefined,
        imageDataUrl:
          type === 'signature'
            ? 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="200" height="60"><path d="M 10 40 Q 50 10 90 40 T 170 30" stroke="%2318181b" stroke-width="3" fill="none"/></svg>'
            : undefined,
      };

      const store = useEditorStore.getState();
      store.addAnnotation(annotation);
      // addAnnotation generates its own id in store; find the newly added annotation
      const latest = useEditorStore.getState().annotations[0] || [];
      const created = latest[latest.length - 1];
      if (created) {
        useEditorStore.setState({
          selectedAnnotationId: created.id,
          selectedAnnotationIds: [created.id],
        });
      }
      return resolveWhenIdle(250);
    },

    async setLongFileName() {
      const store = useEditorStore.getState();
      store.setFileName(
        'Financial_Audit_Report_FY2026_Q4_Consolidated_Confidential_Signed_Final_Version_Very_Long_Name_Testing_Truncation.pdf'
      );
      return resolveWhenIdle(100);
    },

    async setChanges(n: number) {
      const store = useEditorStore.getState();
      const pageCount = Math.max(1, store.pages.length);
      const annotations: Record<number, Annotation[]> = {};
      for (let i = 0; i < n; i++) {
        const pIdx = i % pageCount;
        if (!annotations[pIdx]) annotations[pIdx] = [];
        annotations[pIdx].push({
          id: `review-change-${i + 1}`,
          type: i % 3 === 0 ? 'signature' : i % 3 === 1 ? 'text' : 'rect',
          pageIndex: pIdx,
          x: 0.1 + ((i % 4) * 0.15),
          y: 0.15 + ((i % 5) * 0.1),
          width: 0.2,
          height: 0.06,
          color: '#c53a27',
          strokeWidth: 2,
          text: i % 3 === 1 ? `Note #${i + 1}` : undefined,
        });
      }
      const syntheticHistory = Array.from({ length: n }, () => ({
        pages: store.pages,
        annotations,
      }));
      useEditorStore.setState({ annotations, historyPast: syntheticHistory });
      return resolveWhenIdle(150);
    },

    async simulateKeyboard(heightPx: number) {
      let kb = document.getElementById('review-simulated-keyboard');
      if (heightPx > 0) {
        if (!kb) {
          kb = document.createElement('div');
          kb.id = 'review-simulated-keyboard';
          document.body.appendChild(kb);
        }
        kb.style.position = 'fixed';
        kb.style.bottom = '0';
        kb.style.left = '0';
        kb.style.right = '0';
        kb.style.height = `${heightPx}px`;
        kb.style.backgroundColor = '#d1d5db';
        kb.style.borderTop = '1px solid #9ca3af';
        kb.style.zIndex = '99999';
        kb.style.display = 'flex';
        kb.style.alignItems = 'center';
        kb.style.justifyContent = 'center';
        kb.style.fontSize = '12px';
        kb.style.color = '#4b5563';
        kb.style.fontFamily = 'sans-serif';
        kb.textContent = `[Virtual Keyboard Emulation — ${heightPx}px]`;

        document.documentElement.style.setProperty(
          '--virtual-keyboard-height',
          `${heightPx}px`
        );
      } else {
        if (kb) kb.remove();
        document.documentElement.style.removeProperty('--virtual-keyboard-height');
      }
      return resolveWhenIdle(150);
    },

    async setPseudoLocale(enable: boolean) {
      const map: Record<string, string> = {
        a: 'à', b: 'ƀ', c: 'ç', d: 'đ', e: 'é', f: 'ƒ', g: 'ğ', h: 'ĥ', i: 'î', j: 'ĵ',
        k: 'ķ', l: 'ľ', m: 'ɱ', n: 'ñ', o: 'ô', p: 'ƥ', q: 'ʠ', r: 'ř', s: 'š', t: 'ţ',
        u: 'û', v: 'ṽ', w: 'ŵ', x: 'ẋ', y: 'ý', z: 'ž',
        A: 'À', B: 'Ɓ', C: 'Ç', D: 'Đ', E: 'É', F: 'Ƒ', G: 'Ğ', H: 'Ĥ', I: 'Î', J: 'Ĵ',
        K: 'Ķ', L: 'Ľ', M: 'Ṁ', N: 'Ñ', O: 'Ô', P: 'Ƥ', Q: 'Ǫ', R: 'Ř', S: 'Š', T: 'Ţ',
        U: 'Û', V: 'Ṽ', W: 'Ŵ', X: 'Ẋ', Y: 'Ý', Z: 'Ž',
      };
      const pseudoMap = (window as any).__originalTextMap || new WeakMap();
      (window as any).__originalTextMap = pseudoMap;

      function walk(node: Node) {
        if (node.nodeType === Node.TEXT_NODE) {
          const text = node.textContent;
          if (text && text.trim().length > 1) {
            if (enable) {
              if (!pseudoMap.has(node)) {
                pseudoMap.set(node, text);
              }
              const transformed = text.replace(/[a-zA-Z]/g, (c) => map[c] || c);
              node.textContent = `[¡¡ ${transformed} ţéxţ !!]`;
            } else if (pseudoMap.has(node)) {
              node.textContent = pseudoMap.get(node);
            }
          }
          return;
        }
        const tag = (node as Element).tagName;
        if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'CANVAS' || tag === 'SVG') return;
        for (let child = node.firstChild; child; child = child.nextSibling) {
          walk(child);
        }
      }

      if (enable) {
        document.documentElement.setAttribute('data-pseudo-locale', 'true');
        walk(document.body);
      } else {
        document.documentElement.removeAttribute('data-pseudo-locale');
        walk(document.body);
      }
      return resolveWhenIdle(100);
    },

    async setExportState(
      step: 'summary' | 'exporting' | 'result' | 'warning',
      progress = 40
    ) {
      window.dispatchEvent(
        new CustomEvent('review-export-state', {
          detail: {
            step,
            pct: progress,
            diag:
              step === 'warning'
                ? {
                    pipeline: 'in-place',
                    timing: { totalMs: 120 },
                    originalSize: 500000,
                    finalSize: 1800000,
                    ratio: 3.6,
                    rasterizedPageCount: 0,
                    exceededBudget: true,
                    pageCount: 2,
                    breakdown: { fontCount: 3, fontBytes: 120000, imageCount: 0, imageBytes: 0 },
                    duplicates: { duplicateObjectCount: 0, wastedBytes: 0 },
                  }
                : undefined,
          },
        })
      );
      return resolveWhenIdle(200);
    },

    async setTourStep(step: number) {
      window.dispatchEvent(
        new CustomEvent('review-tour-step', {
          detail: { step: step - 1 },
        })
      );
      return resolveWhenIdle(150);
    },

    async setClipPosition(pos: 'left' | 'right' | 'bottom') {
      const winW = window.innerWidth || 360;
      const winH = window.innerHeight || 800;
      const coord =
        pos === 'left'
          ? { x: 12, y: Math.round(winH * 0.45) }
          : pos === 'right'
          ? { x: Math.max(8, winW - 68), y: Math.round(winH * 0.45) }
          : { x: Math.max(8, winW - 68), y: Math.max(56, winH - 120) };

      try {
        localStorage.setItem('paperwork_phone_clip_pos', JSON.stringify(coord));
      } catch {}
      window.dispatchEvent(
        new CustomEvent('review-clip-avatar', { detail: { pos: coord } })
      );
      return resolveWhenIdle(150);
    },

    async setClipDockCollapsed(collapsed: boolean) {
      try {
        localStorage.setItem('paperwork_dock_seen', collapsed ? 'true' : 'false');
      } catch {}
      window.dispatchEvent(
        new CustomEvent('review-dock-collapse', { detail: { collapsed } })
      );
      return resolveWhenIdle(150);
    },

    async seedThreeRedactions() {
      const store = useEditorStore.getState();
      store.clearRedactions(0);
      store.addRedaction(0, { x: 0.07, y: 0.13, width: 0.45, height: 0.03 });
      store.addRedaction(0, { x: 0.07, y: 0.42, width: 0.62, height: 0.04 });
      store.addRedaction(0, { x: 0.07, y: 0.65, width: 0.38, height: 0.03 });
      return resolveWhenIdle(150);
    },

    async seedAnnotateShapeAndStroke() {
      const store = useEditorStore.getState();
      store.addAnnotation({
        type: 'rect',
        pageIndex: 0,
        x: 0.12,
        y: 0.25,
        width: 0.35,
        height: 0.12,
        color: '#c53a27',
        strokeWidth: 3,
      });
      store.addAnnotation({
        type: 'draw',
        pageIndex: 0,
        x: 0.1,
        y: 0.45,
        width: 0.6,
        height: 0.15,
        color: '#2563eb',
        strokeWidth: 4,
        points: [
          { x: 0.12, y: 0.5 },
          { x: 0.28, y: 0.47 },
          { x: 0.45, y: 0.55 },
          { x: 0.65, y: 0.49 },
        ],
      });
      return resolveWhenIdle(150);
    },
  };

  window.__review = review;
}
