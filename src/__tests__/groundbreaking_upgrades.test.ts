import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { askClipAI, ExtractedPageText } from '../services/askClipAI';
import { documentScanner } from '../services/documentScanner';

describe('Ground-Breaking Upgrades: Ask Clip Local AI & Offline Camera Document Scanner', () => {
  const askClipAiSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/services/askClipAI.ts'), 'utf8');
  const askClipModalSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/ai/AskClipModal.tsx'), 'utf8');
  const docScannerSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/services/documentScanner.ts'), 'utf8');
  const docScannerModalSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/scanner/DocumentScannerModal.tsx'), 'utf8');
  const editorPageSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/pages/EditorPage.tsx'), 'utf8');
  const quickActionsSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/phone/PhoneQuickActionsSheet.tsx'), 'utf8');
  const phoneTopBarSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/phone/PhoneTopBar.tsx'), 'utf8');
  const editorToolbarSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/editor/EditorToolbar.tsx'), 'utf8');
  const dropZoneSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/editor/DropZone.tsx'), 'utf8');
  const pageCanvasSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/editor/PageCanvas.tsx'), 'utf8');

  const sampleContext: ExtractedPageText[] = [
    {
      pageIndex: 0,
      fullText:
        'Master Services Agreement.\nTotal contract fee is $12,500.00 payable upon delivery. Monthly recurring fee: $450/month.\nThe agreement starts on January 15, 2027.\nSection 8: Termination for Convenience. Either party may cancel this contract upon 30 days advance written notice.',
      paragraphs: [
        {
          text: 'Master Services Agreement.',
          items: [],
          box: { x: 0.1, y: 0.1, width: 0.8, height: 0.05 },
        },
        {
          text: 'Total contract fee is $12,500.00 payable upon delivery. Monthly recurring fee: $450/month.',
          items: [],
          box: { x: 0.1, y: 0.2, width: 0.8, height: 0.08 },
        },
        {
          text: 'The agreement starts on January 15, 2027.',
          items: [],
          box: { x: 0.1, y: 0.3, width: 0.8, height: 0.05 },
        },
        {
          text: 'Section 8: Termination for Convenience. Either party may cancel this contract upon 30 days advance written notice.',
          items: [],
          box: { x: 0.1, y: 0.4, width: 0.8, height: 0.08 },
        },
      ],
    },
  ];

  describe('Feature 1: Ask Clip Local AI Assistant (window.ai + Local Neural Fallback)', () => {
    it('detects Chrome window.ai / window.model availability gracefully', async () => {
      const status = await askClipAI.checkBuiltInAIAvailability();
      expect(['readily', 'after-download', 'unavailable']).toContain(status);
    });

    it('extracts financial amounts and payment terms with citations', () => {
      const res = askClipAI.queryLocalEngine('What are the fees and amounts?', sampleContext);
      expect(res.content).toMatch(/\$12,500|\$450/);
      expect(res.citations?.length).toBeGreaterThan(0);
      expect(res.citations?.[0].pageIndex).toBe(0);
    });

    it('extracts key dates and deadlines with citations', () => {
      const res = askClipAI.queryLocalEngine('What are the key dates and deadlines?', sampleContext);
      expect(res.content).toMatch(/January 15, 2027|30 days/);
      expect(res.citations?.length).toBeGreaterThan(0);
      expect(res.citations?.[0].pageIndex).toBe(0);
    });

    it('identifies termination and renewal clauses with citations', () => {
      const res = askClipAI.queryLocalEngine('What is the termination clause?', sampleContext);
      expect(res.content.toLowerCase()).toMatch(/termination|cancel|notice/);
      expect(res.citations?.length).toBeGreaterThan(0);
    });

    it('generates executive document summary with page citations', () => {
      const res = askClipAI.queryLocalEngine('Summarize this document', sampleContext);
      expect(res.content).toContain('Document Overview');
      expect(res.citations?.length).toBeGreaterThan(0);
    });

    it('AskClipModal component provides accessible dialog and prompt suggestion chips', () => {
      expect(askClipModalSrc).toContain('role="dialog"');
      expect(askClipModalSrc).toContain('aria-label="Clip Document Finder"');
      expect(askClipModalSrc).toContain('Summarize document');
      expect(askClipModalSrc).toContain('Find amounts & fees');
      expect(askClipModalSrc).toContain('Key dates & deadlines');
      expect(askClipModalSrc).toContain('Termination & renewal');
      expect(askClipModalSrc).toContain('highlight-citation');
    });

    it('AskClipModal dispatches citation highlighting event with pageIndex and bounding box', () => {
      expect(askClipModalSrc).toContain("'highlight-citation'");
      expect(askClipModalSrc).toContain('window.dispatchEvent');
      expect(askClipModalSrc).toContain('setCurrentPageIndex(citation.pageIndex)');
    });
  });

  describe('Feature 2: Offline Camera Document Scanner (Perspective Correction & Filters)', () => {
    it('detects 4-corner document boundaries with inset fallback in any environment', () => {
      const mockCanvas = { width: 400, height: 600 } as HTMLCanvasElement;
      const quad = documentScanner.detectDocumentCorners(mockCanvas);
      expect(quad).toHaveProperty('tl');
      expect(quad).toHaveProperty('tr');
      expect(quad).toHaveProperty('br');
      expect(quad).toHaveProperty('bl');
      expect(quad.tr.x).toBeGreaterThan(quad.tl.x);
      expect(quad.br.y).toBeGreaterThan(quad.tr.y);
    });

    it('DocumentScannerModal supports 3-step capture workflow: camera -> crop -> filter', () => {
      expect(docScannerModalSrc).toContain("const [step, setStep] = useState<'camera' | 'crop' | 'filter'>('camera')");
      expect(docScannerModalSrc).toContain('Adjust Document Corners');
      expect(docScannerModalSrc).toContain('Enhance Document');
    });

    it('DocumentScannerModal supports 4 enhancement filters: Clean B&W, Color Boost, Grayscale, Original', () => {
      expect(docScannerModalSrc).toContain("'bw'");
      expect(docScannerModalSrc).toContain("'color'");
      expect(docScannerModalSrc).toContain("'grayscale'");
      expect(docScannerModalSrc).toContain("'original'");
    });

    it('DocumentScannerModal allows 90-degree page rotation and converting rectified photo to PDF', () => {
      expect(docScannerModalSrc).toContain('handleRotate90');
      expect(docScannerModalSrc).toContain('convertImagesToPdf');
    });
  });

  describe('Integration & Shell Entry Points', () => {
    it('EditorPage lazy-loads AskClipModal and DocumentScannerModal to preserve strict bundle budgets', () => {
      expect(editorPageSrc).toContain("const AskClipModal = React.lazy");
      expect(editorPageSrc).toContain("const DocumentScannerModal = React.lazy");
      expect(editorPageSrc).toContain("<AskClipModal");
      expect(editorPageSrc).toContain("<DocumentScannerModal");
    });

    it('EditorPage integrates browser back-button history management for both modals', () => {
      expect(editorPageSrc).toContain("useModalHistory(isAskClipOpen, () => setIsAskClipOpen(false), 'askClipModal')");
      expect(editorPageSrc).toContain("useModalHistory(isScannerOpen, () => setIsScannerOpen(false), 'scannerModal')");
    });

    it('EditorPage listens to open-ask-clip and open-document-scanner window events', () => {
      expect(editorPageSrc).toContain("window.addEventListener('open-ask-clip'");
      expect(editorPageSrc).toContain("window.addEventListener('open-document-scanner'");
    });

    it('PhoneQuickActionsSheet includes searchable entries for Find in Document and Scan Document', () => {
      expect(quickActionsSrc).toContain("'act-ask-clip'");
      expect(quickActionsSrc).toContain("'act-scan-doc'");
      expect(quickActionsSrc).toContain("Find in Document (Smart Search)");
      expect(quickActionsSrc).toContain("Scan Document (Camera)");
    });

    it('PhoneTopBar includes Find in Document in App Menu and Scan Document in File Menu', () => {
      expect(phoneTopBarSrc).toContain("Find in Document");
      expect(phoneTopBarSrc).toContain("Scan Document");
      expect(phoneTopBarSrc).toContain("open-ask-clip");
      expect(phoneTopBarSrc).toContain("open-document-scanner");
    });

    it('EditorToolbar includes Find in Document button on desktop', () => {
      expect(editorToolbarSrc).toContain("title=\"Find in Document (100% On-Device Search)\"");
      expect(editorToolbarSrc).toContain("aria-label=\"Find in Document\"");
      expect(editorToolbarSrc).toContain("open-ask-clip");
    });

    it('DropZone includes direct camera scan button', () => {
      expect(dropZoneSrc).toContain("Scan with camera");
      expect(dropZoneSrc).toContain("open-document-scanner");
    });

    it('PageCanvas includes document match beacon overlay with pulse animation', () => {
      expect(pageCanvasSrc).toContain("highlight-citation");
      expect(pageCanvasSrc).toContain("Matched in document");
      expect(pageCanvasSrc).toContain("animate-pulse");
    });
  });
});
