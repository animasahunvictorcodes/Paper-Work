import React, { useEffect, useState, useCallback, useRef } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { useEditorStore, EditorTool } from '../store/editorStore';
import { useTheme } from '../context/ThemeContext';
import { Logo } from '../components/brand/Logo';
import { EditorToolbar } from '../components/editor/EditorToolbar';
import { EditorClipBridge } from '../components/editor/EditorClipBridge';
import { PageThumbnails } from '../components/editor/PageThumbnails';
import { PageCanvas } from '../components/editor/PageCanvas';
import { DropZone } from '../components/editor/DropZone';
import { SignaturePad } from '../components/editor/SignaturePad';
import { StampsPanel } from '../components/editor/StampsPanel';
import { RedactPanel } from '../components/editor/RedactPanel';
import { CompressPanel } from '../components/editor/CompressPanel';
import { ConvertPanel } from '../components/editor/ConvertPanel';
import { OrganizePanel } from '../components/editor/OrganizePanel';
import { PhoneAnnotatePanel } from '../components/phone/PhoneAnnotatePanel';
import { AnnotatePanel } from '../components/editor/AnnotatePanel';
import { EditTextPanel } from '../components/editor/EditTextPanel';
import { CropPanel } from '../components/editor/CropPanel';
import { ExportModal } from '../components/editor/ExportModal';
import { ErrorBoundary } from '../components/common/ErrorBoundary';
import { PerfDebugOverlay } from '../components/common/PerfDebugOverlay';
import { DebugOverlay } from '../components/common/DebugOverlay';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { ToastContainer } from '../components/common/ToastContainer';
import { toastManager } from '../services/toastManager';
import { useActiveShell } from '../hooks/useActiveShell';
const PhoneShell = React.lazy(() =>
  import('../components/phone/PhoneShell').then((m) => ({ default: m.PhoneShell }))
);
const AskClipModal = React.lazy(() =>
  import('../components/ai/AskClipModal').then((m) => ({ default: m.AskClipModal }))
);
const DocumentScannerModal = React.lazy(() =>
  import('../components/scanner/DocumentScannerModal').then((m) => ({ default: m.DocumentScannerModal }))
);
const AllToolsLauncherModal = React.lazy(() =>
  import('../components/common/AllToolsLauncherModal').then((m) => ({ default: m.AllToolsLauncherModal }))
);
const SmartRedactModal = React.lazy(() =>
  import('../components/editor/SmartRedactModal').then((m) => ({ default: m.SmartRedactModal }))
);
const TargetCompressModal = React.lazy(() =>
  import('../components/editor/TargetCompressModal').then((m) => ({ default: m.TargetCompressModal }))
);
const CleanDocumentModal = React.lazy(() =>
  import('../components/editor/CleanDocumentModal').then((m) => ({ default: m.CleanDocumentModal }))
);
const OcrModal = React.lazy(() =>
  import('../components/scanner/OcrModal').then((m) => ({ default: m.OcrModal }))
);
const ComparePdfModal = React.lazy(() =>
  import('../components/editor/ComparePdfModal').then((m) => ({ default: m.ComparePdfModal }))
);
const FormBuilderModal = React.lazy(() =>
  import('../components/editor/FormBuilderModal').then((m) => ({ default: m.FormBuilderModal }))
);
const BatesNumberingModal = React.lazy(() =>
  import('../components/editor/BatesNumberingModal').then((m) => ({ default: m.BatesNumberingModal }))
);
const PasswordProtectModal = React.lazy(() =>
  import('../components/editor/PasswordProtectModal').then((m) => ({ default: m.PasswordProtectModal }))
);
const RecentFilesModal = React.lazy(() =>
  import('../components/editor/RecentFilesModal').then((m) => ({ default: m.RecentFilesModal }))
);
const TextToolsModal = React.lazy(() =>
  import('../components/editor/TextToolsModal').then((m) => ({ default: m.TextToolsModal }))
);
const PdfUtilitiesModal = React.lazy(() =>
  import('../components/editor/PdfUtilitiesModal').then((m) => ({ default: m.PdfUtilitiesModal }))
);
import { UnlockModal } from '../components/editor/UnlockModal';
import { EditorPanelHeader } from '../components/editor/EditorPanelHeader';
import { EditorStatusBar } from '../components/editor/EditorStatusBar';
import { SpotlightTour } from '../components/editor/SpotlightTour';
import { PhoneSpotlightTour } from '../components/phone/PhoneSpotlightTour';
const ShortcutsHelpModal = React.lazy(() =>
  import('../components/editor/ShortcutsHelpModal').then((m) => ({ default: m.ShortcutsHelpModal }))
);
import { PageGridOrganizer } from '../components/editor/PageGridOrganizer';
import { EditorMascotDock } from '../components/editor/EditorMascotDock';
import { Mascot } from '../components/brand/Mascot';
import { StampMoment } from '../components/brand/StampMoment';
import { ExportConfetti } from '../components/brand/ExportConfetti';
import { useMascot } from '../context/MascotContext';
import { sounds } from '../services/soundEffects';
import { copy, clipToolTips, getRandomLoadingQuip } from '../copy';
import { pdfRenderer } from '../services/pdfRenderer';
import { PdfExporter } from '../services/pdfExporter';
import { convertImagesToPdf } from '../services/imageToPdf';
import { generateSamplePdf } from '../services/sampleDoc';
import { FileValidator } from '../services/fileValidator';
import { tabSync, ConflictingTabEvent } from '../services/tabSync';
import { requestPersistentStorage, isSafariStoragePurgeRisk } from '../services/autosave';
import { useModalHistory } from '../services/modalHistory';
import { BrowserFeatureDetector } from '../services/browserCapabilities';
import {
  X,
  LayoutGrid,
  PenLine,
  PenTool,
  Edit3,
  ShieldAlert,
  AlertCircle,
  MoreHorizontal,
  Minimize2,
  FileImage,
  Crop,
  Stamp,
  ListOrdered,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Search,
  Sun,
  Moon,
  ArrowLeft,
  RotateCcw,
} from 'lucide-react';
import {
  saveOriginalDocument,
  saveEditsLog,
  loadSessionFromIndexedDB,
  clearIndexedDBSession,
  clearAllLocalData,
  SavedSession,
} from '../services/autosave';
import { PDFDocument } from 'pdf-lib';
import { pwaShareService } from '../services/pwaShareService';
import { recentFilesService } from '../services/recentFilesService';

export const EditorPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const {
    fileName,
    pdfBytes,
    sourceDocs,
    pages,
    currentPageIndex,
    setCurrentPageIndex,
    zoom,
    setZoom,
    viewMode,
    setViewMode,
    activeTool,
    annotations,
    redactions,
    watermark,
    pageNumbers,
    formFieldValues,
    compressionPreset,
    isLoading,
    loadingMessage,
    isExporting,
    exportSuccess,
    errorMessage,
    passwordRequired,
    setDocument,
    addAdditionalDoc,
    setActiveTool,
    rotatePage,
    setLoading,
    setIsExporting,
    setExportSuccess,
    setError,
    setPasswordRequired,
    setPasswordError,
    undo,
    redo,
    resetEditor,
    isSearchOpen,
    setIsSearchOpen,
    isGridOrganizerOpen,
    setIsGridOrganizerOpen,
    isLargeDocument,
    dismissLargeDocBanner,
    setDismissLargeDocBanner,
    showTextAreas,
    setShowTextAreas,
    historyPast,
  } = useEditorStore();

  const { theme, toggleTheme } = useTheme();
  const { emit, isTourActive, setIsTourActive } = useMascot();
  const activeShell = useActiveShell();
  const [savedSession, setSavedSession] = useState<SavedSession | null>(null);
  const [stampActive, setStampActive] = useState(false);
  const [confettiActive, setConfettiActive] = useState(false);
  const [showLargeDocDisclosure, setShowLargeDocDisclosure] = useState(false);

  // Panel state with persistence (Item 13)
  const [desktopThumbnailsOpen, setDesktopThumbnailsOpen] = useState(() => {
    try {
      const saved = localStorage.getItem('paperwork_left_sidebar_open');
      if (saved !== null) return saved === 'true';
    } catch {}
    return true;
  });

  const [rightPanelOpen, setRightPanelOpen] = useState(() => {
    try {
      const saved = localStorage.getItem('paperwork_right_panel_open');
      if (saved !== null) return saved === 'true';
    } catch {}
    return true;
  });

  const [mobileThumbnailsOpen, setMobileThumbnailsOpen] = useState(false);
  const [sheetSnap, setSheetSnap] = useState<'peek' | 'half' | 'full'>('peek');
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  // Redaction First-Export Confirmation State (Item 2 & 14)
  const [showRedactExportModal, setShowRedactExportModal] = useState(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [isAskClipOpen, setIsAskClipOpen] = useState(false);
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [isAllToolsOpen, setIsAllToolsOpen] = useState(false);
  const [isSmartRedactOpen, setIsSmartRedactOpen] = useState(false);
  const [isTargetCompressOpen, setIsTargetCompressOpen] = useState(false);
  const [isCleanDocOpen, setIsCleanDocOpen] = useState(false);
  const [isOcrOpen, setIsOcrOpen] = useState(false);
  const [isCompareOpen, setIsCompareOpen] = useState(false);
  const [isFormBuilderOpen, setIsFormBuilderOpen] = useState(false);
  const [isBatesOpen, setIsBatesOpen] = useState(false);
  const [isProtectOpen, setIsProtectOpen] = useState(false);
  const [isRecentFilesOpen, setIsRecentFilesOpen] = useState(false);
  const [isTextToolsOpen, setIsTextToolsOpen] = useState(false);
  const [pdfUtilitiesTab, setPdfUtilitiesTab] = useState<'validate-repair' | 'image-tools' | 'html-to-pdf' | null>(null);
  const hasConfirmedRedactExportRef = useRef(false);
  const closedDocBackupRef = useRef<{ fileName: string; pdfBytes: Uint8Array; pageCount: number } | null>(null);
  const lastActivePassword = useRef<string | undefined>(undefined);
  const pendingEncryptedFileRef = useRef<{ fileName: string; bytes: Uint8Array } | null>(null);

  // Multi-tab sync & Feature Warning State (P1.3 & P1.6 & P4.2)
  const [multiTabConflict, setMultiTabConflict] = useState<ConflictingTabEvent | null>(null);
  const [featureWarnings, setFeatureWarnings] = useState<string[]>([]);

  // Intercept Android hardware back button & iOS swipe-back to close active sheets/modals (Requirement P4.1)
  useModalHistory(mobileThumbnailsOpen, () => setMobileThumbnailsOpen(false), 'mobileThumbnails');
  useModalHistory(mobileMoreOpen, () => setMobileMoreOpen(false), 'mobileMore');
  useModalHistory(isExportModalOpen, () => setIsExportModalOpen(false), 'exportModal');
  useModalHistory(showRedactExportModal, () => setShowRedactExportModal(false), 'redactExportModal');
  useModalHistory(isAskClipOpen, () => setIsAskClipOpen(false), 'askClipModal');
  useModalHistory(isScannerOpen, () => setIsScannerOpen(false), 'scannerModal');
  useModalHistory(isAllToolsOpen, () => setIsAllToolsOpen(false), 'allToolsModal');
  useModalHistory(isSmartRedactOpen, () => setIsSmartRedactOpen(false), 'smartRedactModal');
  useModalHistory(isTargetCompressOpen, () => setIsTargetCompressOpen(false), 'targetCompressModal');
  useModalHistory(isCleanDocOpen, () => setIsCleanDocOpen(false), 'cleanDocModal');
  useModalHistory(isOcrOpen, () => setIsOcrOpen(false), 'ocrModal');
  useModalHistory(isCompareOpen, () => setIsCompareOpen(false), 'compareModal');
  useModalHistory(isFormBuilderOpen, () => setIsFormBuilderOpen(false), 'formBuilderModal');
  useModalHistory(isBatesOpen, () => setIsBatesOpen(false), 'batesModal');
  useModalHistory(isProtectOpen, () => setIsProtectOpen(false), 'protectModal');
  useModalHistory(isRecentFilesOpen, () => setIsRecentFilesOpen(false), 'recentFilesModal');
  useModalHistory(isGridOrganizerOpen, () => setIsGridOrganizerOpen(false), 'gridOrganizer');
  useModalHistory(tourOpen, () => setTourOpen(false), 'spotlightTour');
  useModalHistory(helpOpen, () => setHelpOpen(false), 'helpModal');

  // Custom Event Listeners for Ask Clip, Camera Scanner, and All Tools Launcher
  useEffect(() => {
    const handleOpenAskClip = () => setIsAskClipOpen(true);
    const handleOpenScanner = () => setIsScannerOpen(true);
    const handleOpenAllTools = () => setIsAllToolsOpen(true);
    const handleOpenSmartRedact = () => setIsSmartRedactOpen(true);
    const handleOpenTargetCompress = () => setIsTargetCompressOpen(true);
    const handleOpenCleanDoc = () => setIsCleanDocOpen(true);
    const handleOpenOcr = () => setIsOcrOpen(true);
    const handleOpenCompare = () => setIsCompareOpen(true);
    const handleOpenFormBuilder = () => setIsFormBuilderOpen(true);
    const handleOpenBates = () => setIsBatesOpen(true);
    const handleOpenProtect = () => setIsProtectOpen(true);
    const handleOpenRecent = () => setIsRecentFilesOpen(true);
    const handleOpenTextTools = () => setIsTextToolsOpen(true);
    const handleOpenPdfUtilities = (e: Event) => {
      const tab = (e as CustomEvent<{ tab?: 'validate-repair' | 'image-tools' | 'html-to-pdf' }>).detail?.tab;
      setPdfUtilitiesTab(tab || 'validate-repair');
    };

    window.addEventListener('open-ask-clip', handleOpenAskClip);
    window.addEventListener('open-document-scanner', handleOpenScanner);
    window.addEventListener('open-all-tools', handleOpenAllTools);
    window.addEventListener('open-smart-redact', handleOpenSmartRedact);
    window.addEventListener('open-target-compress', handleOpenTargetCompress);
    window.addEventListener('open-clean-doc', handleOpenCleanDoc);
    window.addEventListener('open-ocr', handleOpenOcr);
    window.addEventListener('open-compare', handleOpenCompare);
    window.addEventListener('open-forms', handleOpenFormBuilder);
    window.addEventListener('open-form-builder', handleOpenFormBuilder);
    window.addEventListener('open-bates', handleOpenBates);
    window.addEventListener('open-protect', handleOpenProtect);
    window.addEventListener('open-recent', handleOpenRecent);
    window.addEventListener('open-text-tools', handleOpenTextTools);
    window.addEventListener('open-pdf-utilities', handleOpenPdfUtilities);

    const handleOpenShortcuts = () => setHelpOpen(true);
    const handleOpenSample = async () => {
      try {
        const sample = await generateSamplePdf();
        setDocument(sample.fileName, sample.bytes, sample.pageCount);
      } catch (err) {
        console.warn('Sample open failed:', err);
      }
    };
    const handleSwitchTool = (e: Event) => {
      const tool = (e as CustomEvent<string>).detail as EditorTool | undefined;
      if (tool) setActiveTool(tool);
    };
    const handleTriggerExport = () => setIsExportModalOpen(true);
    const handleRotateCurrent = () => rotatePage(useEditorStore.getState().currentPageIndex, 90);
    const handleRedo = () => redo();
    const handleZoomFit = () => window.dispatchEvent(new CustomEvent('recompute-fit-width'));
    const handleZoomIn = () => {
      const st = useEditorStore.getState();
      st.setZoom(Math.min(2.5, st.zoom + 0.25));
    };
    const handleUndoCmd = () => {
      useEditorStore.getState().undo();
    };
    const handleClearPageMarks = () => {
      const st = useEditorStore.getState();
      const pageAnnots = st.annotations[st.currentPageIndex] || [];
      for (const a of pageAnnots) {
        st.deleteAnnotation(a.id);
      }
    };
    const handleSwitchSubtool = (e: Event) => {
      const sub = (e as CustomEvent<string>).detail as any;
      const st = useEditorStore.getState();
      st.setActiveTool('annotate');
      if (sub) st.setAnnotationSubTool(sub);
    };
    const handleOpenRedactList = () => {
      useEditorStore.getState().setActiveTool('redact');
    };
    const handleAddSignStamp = (kind: 'date' | 'initials') => {
      const st = useEditorStore.getState();
      const text = kind === 'date' ? new Date().toLocaleDateString() : 'A.R.';
      st.addAnnotation({
        type: 'text',
        pageIndex: st.currentPageIndex,
        x: 0.62,
        y: 0.78,
        width: 0.2,
        height: 0.05,
        text,
        color: '#18181b',
        strokeWidth: 1,
        fontSize: 13,
      });
    };
    const handleAddDate = () => handleAddSignStamp('date');
    const handleAddInitials = () => handleAddSignStamp('initials');
    const handleBatchAction = (e: Event) => {
      const action = (e as CustomEvent<string>).detail;
      const st = useEditorStore.getState();
      if (action === 'rotate') st.batchRotateSelected(90);
      else if (action === 'delete') st.batchDeleteSelected();
    };
    const handleJumpPage = () => {
      const el = document.querySelector('[data-clip-target="page-thumbnails"], input[aria-label*="page" i]') as HTMLElement | null;
      el?.focus();
    };
    const handleOpenFilePicker = () => {
      const input = document.querySelector('input[type="file"][accept*="pdf"]') as HTMLInputElement | null;
      input?.click();
    };
    const handleRecover = () => {
      setError(null);
      window.dispatchEvent(new CustomEvent('recompute-fit-width'));
    };

    window.addEventListener('open-shortcuts-modal', handleOpenShortcuts);
    window.addEventListener('open-sample-pdf', handleOpenSample);
    window.addEventListener('editor-switch-tool', handleSwitchTool);
    window.addEventListener('trigger-pdf-export', handleTriggerExport);
    window.addEventListener('editor-rotate-page', handleRotateCurrent);
    window.addEventListener('editor-undo', handleUndoCmd);
    window.addEventListener('editor-redo', handleRedo);
    window.addEventListener('editor-zoom-fit', handleZoomFit);
    window.addEventListener('editor-zoom-in', handleZoomIn);
    window.addEventListener('editor-clear-page-marks', handleClearPageMarks);
    window.addEventListener('editor-switch-subtool', handleSwitchSubtool);
    window.addEventListener('open-redaction-list', handleOpenRedactList);
    window.addEventListener('editor-add-sign-date', handleAddDate);
    window.addEventListener('editor-add-sign-initials', handleAddInitials);
    window.addEventListener('editor-batch-action', handleBatchAction);
    window.addEventListener('open-jump-page', handleJumpPage);
    window.addEventListener('open-file-picker', handleOpenFilePicker);
    window.addEventListener('recover-editor-session', handleRecover);

    return () => {
      window.removeEventListener('open-ask-clip', handleOpenAskClip);
      window.removeEventListener('open-document-scanner', handleOpenScanner);
      window.removeEventListener('open-all-tools', handleOpenAllTools);
      window.removeEventListener('open-smart-redact', handleOpenSmartRedact);
      window.removeEventListener('open-target-compress', handleOpenTargetCompress);
      window.removeEventListener('open-clean-doc', handleOpenCleanDoc);
      window.removeEventListener('open-ocr', handleOpenOcr);
      window.removeEventListener('open-compare', handleOpenCompare);
      window.removeEventListener('open-forms', handleOpenFormBuilder);
      window.removeEventListener('open-form-builder', handleOpenFormBuilder);
      window.removeEventListener('open-bates', handleOpenBates);
      window.removeEventListener('open-protect', handleOpenProtect);
      window.removeEventListener('open-recent', handleOpenRecent);
      window.removeEventListener('open-text-tools', handleOpenTextTools);
      window.removeEventListener('open-pdf-utilities', handleOpenPdfUtilities);
      window.removeEventListener('open-shortcuts-modal', handleOpenShortcuts);
      window.removeEventListener('open-sample-pdf', handleOpenSample);
      window.removeEventListener('editor-switch-tool', handleSwitchTool);
      window.removeEventListener('trigger-pdf-export', handleTriggerExport);
      window.removeEventListener('editor-rotate-page', handleRotateCurrent);
      window.removeEventListener('editor-undo', handleUndoCmd);
      window.removeEventListener('editor-redo', handleRedo);
      window.removeEventListener('editor-zoom-fit', handleZoomFit);
      window.removeEventListener('editor-zoom-in', handleZoomIn);
      window.removeEventListener('editor-clear-page-marks', handleClearPageMarks);
      window.removeEventListener('editor-switch-subtool', handleSwitchSubtool);
      window.removeEventListener('open-redaction-list', handleOpenRedactList);
      window.removeEventListener('editor-add-sign-date', handleAddDate);
      window.removeEventListener('editor-add-sign-initials', handleAddInitials);
      window.removeEventListener('editor-batch-action', handleBatchAction);
      window.removeEventListener('open-jump-page', handleJumpPage);
      window.removeEventListener('open-file-picker', handleOpenFilePicker);
      window.removeEventListener('recover-editor-session', handleRecover);
    };
  }, [redo, rotatePage, setActiveTool, setDocument, setError]);

  useEffect(() => {
    tabSync.init((event) => {
      setMultiTabConflict(event);
    });
    requestPersistentStorage();

    // Feature detection audit (Requirement P4.2 & M0.2)
    const report = BrowserFeatureDetector.audit();
    if (report.criticalErrors.length > 0) {
      setError(report.criticalErrors.join(' '));
    }

    // Insecure context calm notification (Requirement M0.2 & M0.4)
    if (typeof window !== 'undefined' && !window.isSecureContext) {
      const isLocalhost = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
      if (!isLocalhost) {
        toastManager.show({
          id: 'insecure-context',
          message: "This page isn't using HTTPS, so offline mode, camera and session protection are turned off.",
          type: 'warning',
          durationMs: 5000,
          dismissible: true,
        });
      }
    }
  }, []);

  const toggleDesktopThumbnails = () => {
    setDesktopThumbnailsOpen((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('paperwork_left_sidebar_open', String(next));
      } catch {}
      return next;
    });
  };

  const toggleRightPanel = () => {
    setRightPanelOpen((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('paperwork_right_panel_open', String(next));
      } catch {}
      return next;
    });
  };

  // Resizable Sidebar & Right Properties Panel (C4: Sidebar defaults to 240-280px, Right to 300-320px)
  const [sidebarWidth, setSidebarWidth] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('paperwork_sidebar_width');
      if (saved) {
        const val = parseInt(saved, 10);
        if (!isNaN(val) && val >= 200 && val <= 400) return val;
      }
    } catch {}
    return 260; // Default 260px (within 240-280px range)
  });
  const [isResizingSidebar, setIsResizingSidebar] = useState(false);

  const [rightPanelWidth, setRightPanelWidth] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('paperwork_right_panel_width');
      if (saved) {
        const val = parseInt(saved, 10);
        if (!isNaN(val) && val >= 260 && val <= 460) return val;
      }
    } catch {}
    return 320; // Default 320px (within 300-320px range)
  });
  const [isResizingRightPanel, setIsResizingRightPanel] = useState(false);

  // Auto-collapse panels to guarantee minimum canvas width of 560px (C4)
  useEffect(() => {
    const enforceMinCanvasWidth = () => {
      const w = window.innerWidth;
      if (w < 768) return; // Phone shell handles its own layout

      const leftW = desktopThumbnailsOpen ? sidebarWidth : 40;
      const rightW = rightPanelOpen && w >= 1024 ? rightPanelWidth : 0;
      const currentCanvasWidth = w - leftW - rightW;

      if (currentCanvasWidth < 560) {
        if (rightPanelOpen && w >= 1024) {
          // Auto-collapse right panel first
          setRightPanelOpen(false);
          const afterRightClosed = w - leftW;
          if (afterRightClosed < 560 && desktopThumbnailsOpen) {
            // Then auto-collapse left sidebar
            setDesktopThumbnailsOpen(false);
          }
        } else if (desktopThumbnailsOpen) {
          setDesktopThumbnailsOpen(false);
        }
      }
    };

    enforceMinCanvasWidth();
    window.addEventListener('resize', enforceMinCanvasWidth);
    window.addEventListener('orientationchange', enforceMinCanvasWidth);
    return () => {
      window.removeEventListener('resize', enforceMinCanvasWidth);
      window.removeEventListener('orientationchange', enforceMinCanvasWidth);
    };
  }, [desktopThumbnailsOpen, rightPanelOpen, sidebarWidth, rightPanelWidth]);

  // Recompute Fit width whenever a panel opens, closes, or finishes resizing (C4)
  const panelFitSyncInitRef = useRef(false);
  useEffect(() => {
    if (!panelFitSyncInitRef.current) {
      panelFitSyncInitRef.current = true;
      return;
    }
    if (isResizingSidebar || isResizingRightPanel) return;
    const frame = requestAnimationFrame(() => {
      window.dispatchEvent(new CustomEvent('recompute-fit-width'));
    });
    return () => cancelAnimationFrame(frame);
  }, [desktopThumbnailsOpen, rightPanelOpen, sidebarWidth, rightPanelWidth, isResizingSidebar, isResizingRightPanel]);

  const startSidebarResize = (e: React.PointerEvent) => {
    e.preventDefault();
    setIsResizingSidebar(true);
    const startX = e.clientX;
    const startW = sidebarWidth;
    let latestW = startW;
    let rafId = 0;
    const prevCursor = document.body.style.cursor;
    const prevSelect = document.body.style.userSelect;
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';

    const onMove = (ev: PointerEvent) => {
      const maxAllowed = Math.max(200, window.innerWidth - (rightPanelOpen ? rightPanelWidth : 0) - 560);
      latestW = Math.min(maxAllowed, Math.max(200, Math.round(startW + (ev.clientX - startX))));
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        setSidebarWidth(latestW);
      });
    };

    const onUp = () => {
      if (rafId) cancelAnimationFrame(rafId);
      setSidebarWidth(latestW);
      setIsResizingSidebar(false);
      document.body.style.cursor = prevCursor;
      document.body.style.userSelect = prevSelect;
      try {
        localStorage.setItem('paperwork_sidebar_width', String(latestW));
      } catch {}
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const startRightPanelResize = (e: React.PointerEvent) => {
    e.preventDefault();
    setIsResizingRightPanel(true);
    const startX = e.clientX;
    const startW = rightPanelWidth;
    let latestW = startW;
    let rafId = 0;
    const prevCursor = document.body.style.cursor;
    const prevSelect = document.body.style.userSelect;
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';

    const onMove = (ev: PointerEvent) => {
      // Dragging left increases right panel width, ensuring canvas >= 560px
      const maxAllowed = Math.max(260, window.innerWidth - (desktopThumbnailsOpen ? sidebarWidth : 40) - 560);
      latestW = Math.min(maxAllowed, Math.max(260, Math.round(startW - (ev.clientX - startX))));
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        setRightPanelWidth(latestW);
      });
    };

    const onUp = () => {
      if (rafId) cancelAnimationFrame(rafId);
      setRightPanelWidth(latestW);
      setIsResizingRightPanel(false);
      document.body.style.cursor = prevCursor;
      document.body.style.userSelect = prevSelect;
      try {
        localStorage.setItem('paperwork_right_panel_width', String(latestW));
      } catch {}
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  // Comprehensive Desktop-Class Keyboard Shortcuts
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      const isInput =
        ['INPUT', 'TEXTAREA', 'SELECT'].includes(tag) ||
        (e.target as HTMLElement)?.isContentEditable;

      // 1. Help modal toggle ('?')
      if (e.key === '?' && !isInput) {
        e.preventDefault();
        setHelpOpen((prev) => !prev);
        return;
      }

      // 2. Escape to close open overlays
      if (e.key === 'Escape') {
        if (tourOpen) setTourOpen(false);
        if (helpOpen) setHelpOpen(false);
        if (mobileThumbnailsOpen) setMobileThumbnailsOpen(false);
        if (mobileMoreOpen) setMobileMoreOpen(false);
        if (isSearchOpen) setIsSearchOpen(false);
        if (isGridOrganizerOpen) setIsGridOrganizerOpen(false);
        return;
      }

      // 3. Find in Document (Ctrl + F / Cmd + F)
      if ((e.ctrlKey || e.metaKey) && (e.key === 'f' || e.key === 'F')) {
        e.preventDefault();
        setIsSearchOpen(true);
        return;
      }

      // 4. Save / Export (Ctrl + S / Cmd + S)
      if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) {
        e.preventDefault();
        handleExport();
        return;
      }

      // 4. Undo (Ctrl + Z / Cmd + Z)
      if ((e.ctrlKey || e.metaKey) && (e.key === 'z' || e.key === 'Z') && !e.shiftKey) {
        if (!isInput) {
          e.preventDefault();
          undo();
        }
        return;
      }

      // 5. Redo (Ctrl + Y or Ctrl + Shift + Z)
      if (
        ((e.ctrlKey || e.metaKey) && (e.key === 'y' || e.key === 'Y')) ||
        ((e.ctrlKey || e.metaKey) && (e.key === 'z' || e.key === 'Z') && e.shiftKey)
      ) {
        if (!isInput) {
          e.preventDefault();
          redo();
        }
        return;
      }

      // 6. Zoom controls (Ctrl + / Ctrl - / Ctrl 0)
      if (e.ctrlKey || e.metaKey) {
        if (e.key === '=' || e.key === '+') {
          e.preventDefault();
          setZoom(Math.min(2.5, Math.round((zoom + 0.15) * 100) / 100));
          return;
        }
        if (e.key === '-' || e.key === '_') {
          e.preventDefault();
          setZoom(Math.max(0.3, Math.round((zoom - 0.15) * 100) / 100));
          return;
        }
        if (e.key === '0') {
          e.preventDefault();
          setZoom(1.0);
          return;
        }
      }

      // If user is actively typing in a text field, do not trigger single-key actions
      if (isInput) return;

      // 7. Page Navigation (only when no annotation is selected for nudging)
      const selectedAnnoId = useEditorStore.getState().selectedAnnotationId;
      if (pages.length > 0 && !selectedAnnoId) {
        if (e.key === 'ArrowRight' || e.key === 'PageDown') {
          e.preventDefault();
          setCurrentPageIndex(Math.min(pages.length - 1, currentPageIndex + 1));
          return;
        }
        if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
          e.preventDefault();
          setCurrentPageIndex(Math.max(0, currentPageIndex - 1));
          return;
        }
        if (e.key === 'Home') {
          e.preventDefault();
          setCurrentPageIndex(0);
          return;
        }
        if (e.key === 'End') {
          e.preventDefault();
          setCurrentPageIndex(pages.length - 1);
          return;
        }
      }

      // 8. Number keys 1-7 for instant tool switching
      const toolMap: Record<string, EditorTool> = {
        '1': 'organize',
        '2': 'annotate',
        '3': 'sign',
        '4': 'edit-text',
        '5': 'redact',
        '6': 'compress',
        '7': 'convert',
      };
      if (toolMap[e.key]) {
        e.preventDefault();
        setActiveTool(toolMap[e.key]);
        return;
      }

      // 9. Panel toggles ([ and ]) per Requirement 13
      if (e.key === '[') {
        e.preventDefault();
        toggleDesktopThumbnails();
        return;
      }
      if (e.key === ']') {
        e.preventDefault();
        toggleRightPanel();
        return;
      }

      // Rotate page (R key)
      if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        rotatePage(currentPageIndex, 90);
        return;
      }

      // 10. View mode toggle ('m')
      if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        setViewMode(viewMode === 'single' ? 'continuous' : 'single');
        return;
      }
    };

    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [
    pages.length,
    currentPageIndex,
    zoom,
    viewMode,
    tourOpen,
    helpOpen,
    mobileThumbnailsOpen,
    mobileMoreOpen,
    isSearchOpen,
    setIsSearchOpen,
    isGridOrganizerOpen,
    setIsGridOrganizerOpen,
    undo,
    redo,
    setCurrentPageIndex,
    setZoom,
    setViewMode,
    setActiveTool,
    rotatePage,
  ]);

  // Check URL query param ?tool=... on mount or change
  useEffect(() => {
    const toolParam = searchParams.get('tool');
    if (toolParam) {
      if (toolParam === 'protect' || searchParams.get('protect') === 'true') {
        setIsProtectOpen(true);
      } else if (toolParam === 'compare') {
        setIsCompareOpen(true);
      } else if (toolParam === 'make-fillable' || toolParam === 'forms') {
        setIsFormBuilderOpen(true);
      } else if (toolParam === 'bates') {
        setIsBatesOpen(true);
      } else if (toolParam === 'ocr') {
        setIsOcrOpen(true);
      } else if (toolParam === 'smart-redact') {
        setIsSmartRedactOpen(true);
      } else if (toolParam === 'clean-doc' || toolParam === 'sanitize') {
        setIsCleanDocOpen(true);
      } else if (toolParam === 'scan') {
        setIsScannerOpen(true);
      } else if (toolParam === 'target-compress') {
        setIsTargetCompressOpen(true);
      } else if (toolParam === 'pdf-utilities' || toolParam === 'repair' || toolParam === 'validate-repair') {
        setPdfUtilitiesTab('validate-repair');
      } else if (toolParam === 'image-tools') {
        setPdfUtilitiesTab('image-tools');
      } else if (toolParam === 'html-to-pdf') {
        setPdfUtilitiesTab('html-to-pdf');
      } else if (toolParam === 'all') {
        setIsAllToolsOpen(true);
      } else {
        setActiveTool(toolParam as EditorTool);
      }
    }
    if (searchParams.get('sample') === '1' && !pdfBytes) {
      generateSamplePdf()
        .then((sample) => {
          setDocument(sample.fileName, sample.bytes, sample.pageCount);
          const tipEntry = toolParam ? clipToolTips[toolParam] : undefined;
          if (tipEntry) {
            emit('hint', {
              expression: 'happy',
              speech: tipEntry.tip,
              priority: 'hint',
              duration: 4200,
            });
          }
        })
        .catch(() => {});
    }
  }, [searchParams, setActiveTool, pdfBytes, setDocument, emit]);

  // First-time user onboarding tour trigger (Requirement B3: starts only after document has rendered, no banner/modal open, only on first visit)
  useEffect(() => {
    if (pdfBytes && pages.length > 0 && !passwordRequired && !savedSession && !isExporting) {
      try {
        const tourKey = activeShell === 'phone' ? 'paperwork_phone_tour_completed' : 'paperwork_tour_dismissed';
        const dismissed = localStorage.getItem(tourKey);
        if (!dismissed) {
          const timer = setTimeout(() => {
            setTourOpen(true);
          }, 600);
          return () => clearTimeout(timer);
        }
      } catch {
        // LocalStorage unavailable
      }
    }
  }, [pdfBytes, pages.length, activeShell, passwordRequired, savedSession, isExporting]);

  // Check for saved autosave session on mount
  useEffect(() => {
    const checkSaved = async () => {
      const session = await loadSessionFromIndexedDB();
      if (session && (!pdfBytes || pages.length === 0)) {
        setSavedSession(session);
      }
    };
    checkSaved();
  }, [pdfBytes, pages.length]);

  const autosaveDisabledNotified = useRef(false);

  // Save original document once to IndexedDB (Item 11)
  useEffect(() => {
    if (!pdfBytes || pages.length === 0) return;
    const docId = pages[0]?.sourceDocId;
    if (docId) {
      saveOriginalDocument(docId, pdfBytes).then((saved) => {
        if (!saved && !autosaveDisabledNotified.current) {
          autosaveDisabledNotified.current = true;
          emit('hint', {
            expression: 'serious',
            speech: 'Autosave of this large file is off; export often.',
            priority: 'hint',
            duration: 4000,
          });
        }
      });
    }
  }, [pdfBytes, pages[0]?.sourceDocId, emit]);

  // Autosave edits log debounced 3-5 seconds via requestIdleCallback (Item 11)
  useEffect(() => {
    if (!pdfBytes || pages.length === 0) return;
    const docId = pages[0]?.sourceDocId;
    if (!docId) return;

    const idleCallback =
      typeof window !== 'undefined' && 'requestIdleCallback' in window
        ? (window as any).requestIdleCallback
        : (cb: any) => setTimeout(cb, 4000);
    const cancelIdle =
      typeof window !== 'undefined' && 'cancelIdleCallback' in window
        ? (window as any).cancelIdleCallback
        : clearTimeout;

    const idleId = idleCallback(async () => {
      await saveEditsLog({
        timestamp: Date.now(),
        docId,
        fileName,
        pageCount: pages.length,
        pages,
        annotations,
        redactions,
        watermark,
        pageNumbers,
        formFieldValues,
      });
    });

    return () => cancelIdle(idleId);
  }, [
    pdfBytes,
    fileName,
    pages,
    annotations,
    redactions,
    watermark,
    pageNumbers,
    formFieldValues,
  ]);

  // Warn on tab close/reload if there are unsaved edits (Item 20)
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      const hasEdits =
        historyPast.length > 0 ||
        Object.values(annotations).some((list) => list && list.length > 0) ||
        Object.values(redactions).some((list) => list && list.length > 0);

      if (hasEdits) {
        e.preventDefault();
        e.returnValue = '';
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [historyPast.length, annotations, redactions]);

  // Load a PDF file from buffer
  const loadPdfFile = useCallback(
    async (file: File, password?: string) => {
      pdfRenderer.clearCache(); // Clear cached doc so fresh load always works
      setLoading(true, getRandomLoadingQuip());
      try {
        const arrayBuffer = await file.arrayBuffer();
        const bytes = new Uint8Array(arrayBuffer);
        pendingEncryptedFileRef.current = { fileName: file.name, bytes };

        // P1.3: Validate PDF magic bytes
        const magicCheck = FileValidator.validatePdfMagicBytes(bytes);
        if (!magicCheck.isValid) {
          setError(magicCheck.error || copy.errors.fileError);
          setLoading(false);
          return;
        }

        // P1.3: Inspect PDF features (digital signatures, XFA, attachments, PDF/A)
        const featureCheck = FileValidator.inspectPdfFeatures(bytes);
        if (featureCheck.warnings.length > 0) {
          setFeatureWarnings(featureCheck.warnings);
        } else {
          setFeatureWarnings([]);
        }

        // P1.8: Pre-flight memory estimation
        const estimatedPeak = Math.max(bytes.byteLength * 6, 20_000_000);
        const devMemGb = (navigator as any).deviceMemory || 4;
        if (estimatedPeak > devMemGb * 0.4 * 1024 * 1024 * 1024) {
          console.warn(`[Memory] High memory estimate: ${Math.round(estimatedPeak / (1024 * 1024))} MB on ${devMemGb} GB device.`);
        }

        // Test with PDF.js
        const docProxy = await pdfRenderer.loadDocument(bytes, undefined, password);
        const pageCount = docProxy.numPages;

        if (file.size > 50 * 1024 * 1024) {
          // Large file notice
          console.info(copy.errors.largeFileNotice);
        }

        setDocument(file.name, bytes, pageCount);
        pendingEncryptedFileRef.current = null;
        setSavedSession(null);

        // Record in privacy-first Recent Files and Version History (if enabled)
        recentFilesService.recordRecentFile({
          name: file.name,
          pageCount,
          sizeBytes: bytes.byteLength,
          pdfBytes: bytes,
        });
        recentFilesService.recordVersionSnapshot('Opened document', pageCount, bytes);
      } catch (err: any) {
        if (err.name === 'PasswordException') {
          setPasswordRequired(true);
          setPasswordError(password ? copy.unlock.wrongPassword : null);
        } else {
          setError(copy.errors.fileError);
        }
      } finally {
        setLoading(false);
      }
    },
    [setDocument, setLoading, setError, setPasswordRequired, setPasswordError]
  );

  // File drop / select handler
  const handleFilesSelected = useCallback(async (files: FileList) => {
    if (files.length === 0) return;
    const fileListArray = Array.from(files);

    const isImageFile = (f: File) =>
      f.type.startsWith('image/') || /\.(png|jpe?g|webp|avif|bmp|gif)$/i.test(f.name);

    // If files are images, convert them directly to a clean PDF!
    const allImages = fileListArray.every(isImageFile);
    if (allImages) {
      // P1.5 Security: Validate all uploaded images against SVG injection and pixel bombs
      for (const imgFile of fileListArray) {
        const val = await FileValidator.validateImageUpload(imgFile);
        if (!val.isValid) {
          setError(val.error || 'Invalid image file.');
          return;
        }
      }

      setLoading(true, 'Converting images to PDF.');
      try {
        resetEditor();
        pdfRenderer.clearCache();
        const converted = await convertImagesToPdf(fileListArray);
        setDocument(converted.fileName, converted.pdfBytes, converted.pageCount);
        setActiveTool('organize');
      } catch (err: any) {
        console.error('Image to PDF error:', err);
        setError('Could not convert images to PDF. Please try standard JPG or PNG images.');
      } finally {
        setLoading(false);
      }
      return;
    }

    const firstFile = files[0];
    if (firstFile.type !== 'application/pdf' && !firstFile.name.endsWith('.pdf')) {
      setError(copy.errors.fileError);
      return;
    }

    // Always reset state before loading a new file
    resetEditor();
    pdfRenderer.clearCache();

    await loadPdfFile(firstFile);

    // If multiple files were dropped at once, merge them immediately!
    if (files.length > 1) {
      for (let i = 1; i < files.length; i++) {
        const extraFile = files[i];
        if (extraFile.type === 'application/pdf' || extraFile.name.endsWith('.pdf')) {
          try {
            const buffer = await extraFile.arrayBuffer();
            const bytes = new Uint8Array(buffer);
            const proxy = await pdfRenderer.loadDocument(bytes);
            addAdditionalDoc(extraFile.name, bytes, proxy.numPages);
          } catch (e) {
            console.warn(`Could not merge file ${extraFile.name}:`, e);
          }
        } else if (isImageFile(extraFile)) {
          try {
            const imgPdf = await convertImagesToPdf([extraFile]);
            addAdditionalDoc(extraFile.name, imgPdf.pdfBytes, 1);
          } catch (e) {
            console.warn(`Could not merge image ${extraFile.name}:`, e);
          }
        }
      }
    }
  }, [loadPdfFile, resetEditor, setDocument, setActiveTool, setLoading, setError, addAdditionalDoc]);

  // OS Launch Queue Handler (PWA file associations) & Web Share Target API Level 2 (Round 13 Phase 4)
  useEffect(() => {
    if (typeof window !== 'undefined' && 'launchQueue' in window && (window as any).launchQueue) {
      (window as any).launchQueue.setConsumer(async (launchParams: any) => {
        if (launchParams.files && launchParams.files.length > 0) {
          try {
            const openedFiles: File[] = [];
            for (const handle of launchParams.files) {
              const file = await handle.getFile();
              if (file) openedFiles.push(file);
            }
            if (openedFiles.length === 1) {
              loadPdfFile(openedFiles[0]);
            } else if (openedFiles.length > 1) {
              const dt = new DataTransfer();
              openedFiles.forEach((f) => dt.items.add(f));
              handleFilesSelected(dt.files);
            }
          } catch (e) {
            console.warn('LaunchQueue file intake error:', e);
          }
        }
      });
    }

    let isCheckingShares = false;
    const checkIncomingSharedFiles = async (targetShareId?: string) => {
      if (isCheckingShares) return;
      isCheckingShares = true;
      try {
        const shared = await pwaShareService.checkSharedFiles(targetShareId);
        if (!shared || shared.length === 0) return;

        toastManager.show({
          id: 'share-received-status',
          message: `Received ${shared.length} file${shared.length > 1 ? 's' : ''}.`,
          type: 'info',
          durationMs: 5000,
        });

        const files = shared.map((s) => s.file);
        const isImage = (f: File) =>
          f.type.startsWith('image/') || /\.(png|jpe?g|webp|avif|bmp|gif)$/i.test(f.name);
        const isPdf = (f: File) =>
          f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf');

        const allImages = files.every(isImage);
        const pdfFiles = files.filter(isPdf);

        if (allImages) {
          toastManager.show({
            id: 'share-intake-action',
            message: `Received ${files.length} image${files.length > 1 ? 's' : ''}. Creating PDF...`,
            type: 'success',
          });
          const dt = new DataTransfer();
          files.forEach((f) => dt.items.add(f));
          handleFilesSelected(dt.files);
        } else if (pdfFiles.length === 1 && files.length === 1) {
          toastManager.show({
            id: 'share-intake-action',
            message: `Opening ${pdfFiles[0].name}...`,
            type: 'success',
          });
          await loadPdfFile(pdfFiles[0]);
        } else if (pdfFiles.length > 1) {
          toastManager.show({
            id: 'share-intake-action',
            message: `Received ${pdfFiles.length} PDFs. Loading for merge...`,
            type: 'success',
          });
          await loadPdfFile(pdfFiles[0]);
          for (let i = 1; i < pdfFiles.length; i++) {
            try {
              const extra = pdfFiles[i];
              const buf = await extra.arrayBuffer();
              const bytes = new Uint8Array(buf);
              const proxy = await pdfRenderer.loadDocument(bytes);
              addAdditionalDoc(extra.name, bytes, proxy.numPages);
            } catch (e) {
              console.warn(`Could not add extra shared PDF ${pdfFiles[i].name}:`, e);
            }
          }
          setActiveTool('organize');
        } else {
          toastManager.error("Couldn't process shared files. Tap 'Open PDF' to select a valid document.");
        }
      } finally {
        isCheckingShares = false;
      }
    };

    const urlParams = new URLSearchParams(window.location.search);
    const sharedParam = urlParams.get('shared');
    if (sharedParam) {
      checkIncomingSharedFiles(sharedParam === 'true' ? undefined : sharedParam);
    } else {
      checkIncomingSharedFiles();
    }

    // Check again on visibility change (returning to the PWA)
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        checkIncomingSharedFiles();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    // Listen for service worker broadcast message when a shared file is saved to cache
    const handleSwMessage = (e: MessageEvent) => {
      if (e.data?.type === 'SHARED_FILES_READY') {
        checkIncomingSharedFiles(e.data.shareId);
      }
    };
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', handleSwMessage);
    }

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('message', handleSwMessage);
      }
    };
  }, [loadPdfFile, handleFilesSelected, addAdditionalDoc, setActiveTool]);

  // Add more files to merge into the active document
  const handleAddMergeFiles = async (files: FileList) => {
    setLoading(true, 'Merging additional files.');
    try {
      const isImageFile = (f: File) =>
        f.type.startsWith('image/') || /\.(png|jpe?g|webp|avif|bmp|gif)$/i.test(f.name);

      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        if (isImageFile(f)) {
          const imgPdf = await convertImagesToPdf([f]);
          addAdditionalDoc(f.name, imgPdf.pdfBytes, 1);
        } else {
          const buffer = await f.arrayBuffer();
          const bytes = new Uint8Array(buffer);
          const proxy = await pdfRenderer.loadDocument(bytes);
          addAdditionalDoc(f.name, bytes, proxy.numPages);
        }
      }
    } catch (err) {
      setError(copy.errors.fileError);
    } finally {
      setLoading(false);
    }
  };

  // Unlock password handler
  const handleUnlock = async (password: string) => {
    lastActivePassword.current = password;
    const targetBytes = pdfBytes || pendingEncryptedFileRef.current?.bytes;
    const targetName = fileName || pendingEncryptedFileRef.current?.fileName || 'unlocked.pdf';
    if (targetBytes) {
      try {
        const { passwordProtectService } = await import('../services/passwordProtectService');
        const { pdfBytes: unlockedBytes, mode, warning } = await passwordProtectService.unlockPdfDetailed(
          targetBytes,
          password
        );
        const docProxy = await pdfRenderer.loadDocument(unlockedBytes);
        pendingEncryptedFileRef.current = null;
        setPasswordRequired(false);
        setPasswordError(null);
        setDocument(targetName, unlockedBytes, docProxy.numPages);
        if (mode === 'raster-fallback' && warning) {
          console.warn('[Paper Work Unlock]:', warning);
        }
      } catch {
        setPasswordError(copy.unlock.wrongPassword);
      }
    }
  };

  // Restore saved session from IndexedDB
  const handleRestoreSession = () => {
    if (!savedSession) return;
    setDocument(savedSession.fileName, savedSession.pdfBytes, savedSession.pages.length);
    useEditorStore.setState({
      sourceDocs: savedSession.sourceDocs,
      pages: savedSession.pages,
      annotations: savedSession.annotations,
      watermark: savedSession.watermark,
      pageNumbers: savedSession.pageNumbers,
    });
    setSavedSession(null);
  };

  // Discard saved session
  const handleDiscardSession = async () => {
    await clearIndexedDBSession();
    setSavedSession(null);
  };

  // Clear all local data (confirmed via in-app ConfirmDialog)
  const [confirmClearDataOpen, setConfirmClearDataOpen] = useState(false);
  const handleClearAllData = () => {
    setConfirmClearDataOpen(true);
  };
  const executeClearAllData = async () => {
    setConfirmClearDataOpen(false);
    await clearAllLocalData();
    resetEditor();
    setSavedSession(null);
  };

  // Split by range
  const handleSplitRange = async (rangeStr: string) => {
    setIsExporting(true);
    try {
      const parts = rangeStr.split(',');
      const selectedIndices: number[] = [];

      for (const part of parts) {
        const trimmed = part.trim();
        if (trimmed.includes('-')) {
          const [start, end] = trimmed.split('-').map(Number);
          for (let p = start; p <= end; p++) {
            if (p >= 1 && p <= pages.length) selectedIndices.push(p - 1);
          }
        } else {
          const p = Number(trimmed);
          if (p >= 1 && p <= pages.length) selectedIndices.push(p - 1);
        }
      }

      if (selectedIndices.length === 0) {
        toastManager.show({
          id: 'empty-page-selection',
          message: copy.emptyPageSelection,
          type: 'warning',
          durationMs: 4000,
          dismissible: true,
        });
        setIsExporting(false);
        return;
      }

      const extractedPages = selectedIndices.map(idx => pages[idx]);
      const exportedBytes = await PdfExporter.exportPdf({
        pages: extractedPages,
        sourceDocs,
        annotations,
        redactions,
        watermark,
        pageNumbers,
      });

      downloadBytes(exportedBytes, `${fileName.replace('.pdf', '')}_extracted.pdf`);
      triggerExportDoneStamp();
    } catch (err) {
      setError(copy.errors.generic);
    } finally {
      setIsExporting(false);
    }
  };

  // Split every page into a single organized ZIP archive
  const handleSplitAll = async () => {
    setIsExporting(true);
    try {
      if (pages.length <= 1) {
        const exportedBytes = await PdfExporter.exportPdf({
          pages,
          sourceDocs,
          annotations,
          redactions,
        });
        downloadBytes(exportedBytes, `${fileName.replace(/\.pdf$/i, '')}_page_01.pdf`);
        triggerExportDoneStamp();
        return;
      }

      const { default: JSZip } = await import('jszip');
      const zip = new JSZip();
      const baseName = (fileName || 'document').replace(/\.pdf$/i, '');

      for (let i = 0; i < pages.length; i++) {
        const exportedBytes = await PdfExporter.exportPdf({
          pages: [pages[i]],
          sourceDocs,
          annotations: annotations[i] ? { 0: annotations[i] } : {},
          redactions: redactions[i] ? { 0: redactions[i] } : {},
        });
        zip.file(`${baseName}_page_${String(i + 1).padStart(2, '0')}.pdf`, exportedBytes);
      }

      const zipBytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
      downloadBytes(zipBytes, `${baseName}_split_pages.zip`);
      toastManager.show({
        message: `Exported ${pages.length} split PDFs into ${baseName}_split_pages.zip`,
        type: 'success',
      });
      triggerExportDoneStamp();
    } catch (err) {
      setError(copy.errors.generic);
    } finally {
      setIsExporting(false);
    }
  };

  // Split pages into chunks of N pages packaged as a ZIP archive
  const handleSplitEveryN = async (chunkSize: number) => {
    const n = Math.max(1, Math.min(pages.length, Math.floor(chunkSize)));
    setIsExporting(true);
    try {
      const { default: JSZip } = await import('jszip');
      const zip = new JSZip();
      const baseName = (fileName || 'document').replace(/\.pdf$/i, '');

      let partIdx = 1;
      for (let start = 0; start < pages.length; start += n) {
        const end = Math.min(pages.length, start + n);
        const chunkPages = pages.slice(start, end);
        const chunkAnnos: Record<number, any[]> = {};
        const chunkRedacts: Record<number, any[]> = {};
        for (let offset = 0; offset < chunkPages.length; offset++) {
          if (annotations[start + offset]) chunkAnnos[offset] = annotations[start + offset];
          if (redactions[start + offset]) chunkRedacts[offset] = redactions[start + offset];
        }
        const exportedBytes = await PdfExporter.exportPdf({
          pages: chunkPages,
          sourceDocs,
          annotations: chunkAnnos,
          redactions: chunkRedacts,
        });
        zip.file(
          `${baseName}_part_${String(partIdx).padStart(2, '0')}_p${start + 1}-${end}.pdf`,
          exportedBytes
        );
        partIdx++;
      }

      const zipBytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
      downloadBytes(zipBytes, `${baseName}_split_every_${n}.zip`);
      toastManager.show({
        message: `Exported ${partIdx - 1} PDF chunks into ZIP.`,
        type: 'success',
      });
      triggerExportDoneStamp();
    } catch {
      setError(copy.errors.generic);
    } finally {
      setIsExporting(false);
    }
  };

  // Close document handler & Reopen last file (Item 14 & M0.4)
  const handleCloseDocument = () => {
    if (pdfBytes && pages.length > 0) {
      closedDocBackupRef.current = {
        fileName,
        pdfBytes,
        pageCount: pages.length,
      };
      resetEditor();
      pdfRenderer.clearCache();
      toastManager.show({
        id: 'reopen-last-file',
        message: 'Document closed.',
        durationMs: 6000,
        dismissible: true,
        action: {
          label: 'Reopen last file',
          onClick: handleReopenLastFile,
          accent: true,
        },
      });
    } else {
      resetEditor();
    }
  };

  const handleReopenLastFile = () => {
    if (closedDocBackupRef.current) {
      const { fileName: fName, pdfBytes: bytes, pageCount } = closedDocBackupRef.current;
      setDocument(fName, bytes, pageCount);
      toastManager.dismiss('reopen-last-file');
    }
  };

  // Primary PDF Export
  const handleExport = () => {
    if (pages.length === 0) return;
    setIsExportModalOpen(true);
  };

  const downloadBytes = (bytes: Uint8Array, name: string) => {
    const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };

  const triggerExportDoneStamp = () => {
    pwaShareService.recordSuccessfulExport();
    setStampActive(true);
    setExportSuccess(true);
    setConfettiActive(true);
    sounds.playExportChime();
    emit('hint', {
      expression: 'happy',
      prop: 'watermark',
      effect: 'sparkle',
      speech: 'Exported! Fresh off the press.',
      priority: 'success',
      duration: 4500,
    });
    setTimeout(() => {
      setExportSuccess(false);
      setConfettiActive(false);
    }, 4500);
  };

  // If no document is open, show the Empty State / Dropzone with Slim Header (Requirement 4 & 14)
  if (!pdfBytes || pages.length === 0) {
    return (
      <div className="flex-1 flex flex-col h-[100dvh] max-h-[100dvh] overflow-hidden bg-paper-50 dark:bg-paper-950">
        <EditorClipBridge />
        {/* Slim header for mobile and desktop empty state (Item 4) */}
        <header className="h-12 border-b border-paper-300 dark:border-paper-800 bg-paper-100/90 dark:bg-paper-900/90 backdrop-blur-xs flex items-center justify-between px-2 sm:px-4 shrink-0 z-40 min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <Link to="/" className="flex items-center gap-2 group shrink-0" title="Return to Paper Work home">
              <Logo size="sm" />
            </Link>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              onClick={toggleTheme}
              className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] flex items-center justify-center p-2 rounded-xl text-paper-600 dark:text-paper-400 hover:bg-paper-200 dark:hover:bg-paper-800 transition-colors"
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-paper-700" />}
            </button>
            <Link
              to="/"
              className="min-h-[44px] sm:min-h-[36px] px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-sans font-medium text-paper-700 dark:text-paper-300 hover:bg-paper-200 dark:hover:bg-paper-800 border border-paper-300 dark:border-paper-700 transition-colors inline-flex items-center gap-1.5 shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Exit to site</span>
              <span className="sm:hidden">Exit</span>
            </Link>
          </div>
        </header>

        <div className="flex-1 flex flex-col justify-center relative overflow-y-auto">
          {/* Loading overlay */}
          {isLoading && (
            <div className="absolute inset-0 bg-paper-50/90 dark:bg-paper-950/90 z-50 flex flex-col items-center justify-center space-y-4">
              <Mascot state="working" size={90} />
              <div className="text-sm font-sans font-bold text-paper-900 dark:text-paper-100">
                {loadingMessage}
              </div>
            </div>
          )}

          {/* Error overlay */}
          {errorMessage && (
            <div className="absolute top-4 left-1/2 -translate-x-1/2 z-50 p-4 rounded bg-red-50 dark:bg-red-950/80 border-2 border-red-500 text-red-900 dark:text-red-100 flex items-center gap-3 shadow-flat">
              <Mascot state="confused" size={48} />
              <div>
                <div className="font-bold text-sm">Notice</div>
                <div className="text-xs">{errorMessage}</div>
              </div>
              <button
                onClick={() => setError(null)}
                className="px-2 py-1 bg-red-600 text-white text-xs font-sans rounded"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Unlock modal */}
          <UnlockModal onUnlock={handleUnlock} />

          {/* Offline Camera Document Scanner Modal (Instant access on mobile & empty state) */}
          <React.Suspense fallback={null}>
            <DocumentScannerModal isOpen={isScannerOpen} onClose={() => setIsScannerOpen(false)} />
          </React.Suspense>

          {/* Ask Clip Local AI Assistant Modal */}
          <React.Suspense fallback={null}>
            <AskClipModal isOpen={isAskClipOpen} onClose={() => setIsAskClipOpen(false)} />
          </React.Suspense>

          {/* All Tools Launcher Modal */}
          <React.Suspense fallback={null}>
            <AllToolsLauncherModal
              isOpen={isAllToolsOpen}
              onClose={() => setIsAllToolsOpen(false)}
              onSelectTool={(toolId) => {
                setIsAllToolsOpen(false);
                if (toolId === 'ask-clip') {
                  setIsAskClipOpen(true);
                } else if (toolId === 'scan' || toolId === 'scan-doc') {
                  setIsScannerOpen(true);
                } else if (toolId === 'recent') {
                  setIsRecentFilesOpen(true);
                } else {
                  setActiveTool(toolId as any);
                }
              }}
            />
          </React.Suspense>

          {/* Recent Files Modal */}
          <React.Suspense fallback={null}>
            <RecentFilesModal
              isOpen={isRecentFilesOpen}
              onClose={() => setIsRecentFilesOpen(false)}
              onOpenPdf={(fileOrBlob, name) => {
                const file = new File([fileOrBlob], name, { type: 'application/pdf' });
                loadPdfFile(file);
              }}
              onRevertVersion={async (bytes, label) => {
                const proxy = await pdfRenderer.loadDocument(bytes);
                setDocument(label || 'Document.pdf', bytes, proxy.numPages);
              }}
            />
          </React.Suspense>

          <DropZone
            onFilesSelected={handleFilesSelected}
            savedSession={savedSession}
            onRestoreSession={handleRestoreSession}
            onClearSession={handleDiscardSession}
            onClearAllData={handleClearAllData}
            onOpenSample={async () => {
              setLoading(true, 'Generating sample contract...');
              try {
                const sample = await generateSamplePdf();
                setDocument(sample.fileName, sample.bytes, sample.pageCount);
              } catch (err) {
                console.error('Failed to load sample:', err);
              } finally {
                setLoading(false);
              }
            }}
          />
        </div>
      </div>
    );
  }

  const hasActivePanel =
    activeTool === 'sign' ||
    activeTool === 'watermark' ||
    activeTool === 'page-numbers' ||
    activeTool === 'redact' ||
    activeTool === 'compress' ||
    activeTool === 'convert' ||
    activeTool === 'crop' ||
    activeTool === 'edit-text';

  // Active Document Workspace (Phone Shell vs Desktop Shell - Requirement M1.1)
  if (activeShell === 'phone') {
    return (
      <div className="flex-1 flex flex-col h-[100dvh] max-h-[100dvh] overflow-hidden relative bg-paper-50 dark:bg-paper-950">
        <EditorClipBridge />
        <React.Suspense fallback={<div className="h-[100dvh] w-full flex items-center justify-center bg-paper-50 dark:bg-paper-950 font-sans text-xs">Loading editor…</div>}>
          <PhoneShell
            onExport={handleExport}
            onOpenNewFile={handleFilesSelected}
            onCloseDocument={handleCloseDocument}
            onStartTour={() => setTourOpen(true)}
            onOpenHelp={() => setHelpOpen(true)}
            onSplitRange={handleSplitRange}
            onSplitAll={handleSplitAll}
            onUnlock={handleUnlock}
          />
        </React.Suspense>

        {/* Celebratory Paper Confetti */}
        <ExportConfetti active={confettiActive} />

        {/* Signature "DONE" Rubber Stamp Delight Moment */}
        <StampMoment
          show={stampActive}
          text="DONE"
          onAnimationEnd={() => setStampActive(false)}
        />

        {/* Password Modal */}
        <UnlockModal onUnlock={handleUnlock} />

        {/* P1.6 Multi-Tab Mutual Exclusion Dialog */}
        {multiTabConflict && (
          <div className="fixed inset-0 z-[120] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 select-none">
            <div className="max-w-md w-full bg-paper-100 dark:bg-paper-900 border border-paper-300 dark:border-paper-700 rounded-xl p-5 shadow-2xl space-y-4 font-sans animate-float-up">
              <div className="flex items-center gap-2.5 text-accent font-bold text-sm">
                <AlertCircle className="w-5 h-5 shrink-0" />
                <span>Session Open in Another Tab</span>
              </div>
              <p className="text-xs text-paper-700 dark:text-paper-300 leading-relaxed font-sans">
                Paper Work is currently running in another browser tab. Working in multiple tabs simultaneously can cause autosaved edits to overwrite each other.
              </p>
              <div className="flex justify-end gap-2 pt-2 border-t border-paper-200 dark:border-paper-800">
                <button
                  onClick={() => {
                    multiTabConflict.openSeparately();
                    setMultiTabConflict(null);
                  }}
                  className="px-3 py-1.5 rounded-lg border border-paper-300 dark:border-paper-700 text-xs font-sans font-medium hover:bg-paper-200 dark:hover:bg-paper-800 text-paper-800 dark:text-paper-200 transition-colors"
                >
                  Open Separately
                </button>
                <button
                  onClick={() => {
                    multiTabConflict.takeOver();
                    setMultiTabConflict(null);
                  }}
                  className="px-4 py-1.5 rounded-lg bg-accent text-white text-xs font-sans font-bold hover:brightness-110 shadow-flat-sm transition-all"
                >
                  Take Over Session
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Mobile Spotlight Tour for First-Time Users or Replay (Requirement M3.7) */}
        <PhoneSpotlightTour isOpen={tourOpen} onClose={() => setTourOpen(false)} />

        {/* Visual Page Grid Organizer Mode */}
        <PageGridOrganizer onSplitRange={handleSplitRange} />

        {/* Keyboard Shortcuts and Help Modal */}
        <React.Suspense fallback={null}>
          <ShortcutsHelpModal
            isOpen={helpOpen}
            onClose={() => setHelpOpen(false)}
            onStartTour={() => setTourOpen(true)}
          />
        </React.Suspense>

        {/* Export Modal with Summary, Progress, Verification, and Diagnostics */}
        <ExportModal
          isOpen={isExportModalOpen}
          onClose={() => setIsExportModalOpen(false)}
        />

        {/* Ask Clip Local AI Assistant Modal */}
        <React.Suspense fallback={null}>
          <AskClipModal isOpen={isAskClipOpen} onClose={() => setIsAskClipOpen(false)} />
        </React.Suspense>

        {/* Offline Camera Document Scanner Modal */}
        <React.Suspense fallback={null}>
          <DocumentScannerModal isOpen={isScannerOpen} onClose={() => setIsScannerOpen(false)} />
        </React.Suspense>

        {/* All Tools Launcher Modal (Requirement 0.4) */}
        <React.Suspense fallback={null}>
          <AllToolsLauncherModal
            isOpen={isAllToolsOpen}
            onClose={() => setIsAllToolsOpen(false)}
            onSelectTool={(toolId) => {
              setIsAllToolsOpen(false);
              if (toolId === 'ask-clip') {
                setIsAskClipOpen(true);
              } else if (toolId === 'scan' || toolId === 'scan-doc') {
                setIsScannerOpen(true);
              } else if (toolId === 'smart-redact') {
                setIsSmartRedactOpen(true);
              } else if (toolId === 'compress' || toolId === 'compress-target') {
                setIsTargetCompressOpen(true);
              } else if (toolId === 'clean-doc') {
                setIsCleanDocOpen(true);
              } else if (toolId === 'ocr') {
                setIsOcrOpen(true);
              } else if (toolId === 'compare') {
                setIsCompareOpen(true);
              } else if (toolId === 'make-fillable' || toolId === 'forms') {
                setIsFormBuilderOpen(true);
              } else if (toolId === 'bates' || toolId === 'bates-numbering') {
                setIsBatesOpen(true);
              } else if (toolId === 'protect' || toolId === 'protect-pdf') {
                setIsProtectOpen(true);
              } else {
                setActiveTool(toolId as any);
              }
            }}
          />
        </React.Suspense>

        {/* Smart Redact Pattern Modal */}
        <React.Suspense fallback={null}>
          <SmartRedactModal
            isOpen={isSmartRedactOpen}
            onClose={() => setIsSmartRedactOpen(false)}
            onNavigateToOcr={() => setIsOcrOpen(true)}
          />
        </React.Suspense>

        {/* Target Compress Modal */}
        <React.Suspense fallback={null}>
          <TargetCompressModal
            isOpen={isTargetCompressOpen}
            onClose={() => setIsTargetCompressOpen(false)}
          />
        </React.Suspense>

        {/* Clean Document / Sanitizer Modal */}
        <React.Suspense fallback={null}>
          <CleanDocumentModal
            isOpen={isCleanDocOpen}
            onClose={() => setIsCleanDocOpen(false)}
          />
        </React.Suspense>

        {/* OCR & Searchable PDF Modal */}
        <React.Suspense fallback={null}>
          <OcrModal
            isOpen={isOcrOpen}
            onClose={() => setIsOcrOpen(false)}
          />
        </React.Suspense>

        {/* Compare PDFs Modal (Bundle C1) */}
        <React.Suspense fallback={null}>
          <ComparePdfModal
            isOpen={isCompareOpen}
            onClose={() => setIsCompareOpen(false)}
            isMobile={true}
            activePdfBytes={pdfBytes}
            activeFileName={fileName || 'Document.pdf'}
            onNotify={(msg, type) => toastManager.show({ message: msg, type: type || 'info' })}
          />
        </React.Suspense>

        {/* Form Builder / Make Fillable Modal (Bundle C2) */}
        <React.Suspense fallback={null}>
          <FormBuilderModal
            isOpen={isFormBuilderOpen}
            onClose={() => setIsFormBuilderOpen(false)}
            isMobile={true}
            activePdfBytes={pdfBytes}
            activePageIndex={currentPageIndex}
            totalPages={pages.length}
            onApplyFields={async (newBytes, msg) => {
              const proxy = await pdfRenderer.loadDocument(newBytes);
              setDocument(fileName || 'form-document.pdf', newBytes, proxy.numPages);
              toastManager.show({ message: msg, type: 'success' });
            }}
            onNotify={(msg, type) => toastManager.show({ message: msg, type: type || 'info' })}
          />
        </React.Suspense>

        {/* Bates Numbering Modal (Bundle C3) */}
        <React.Suspense fallback={null}>
          <BatesNumberingModal
            isOpen={isBatesOpen}
            onClose={() => setIsBatesOpen(false)}
            isMobile={true}
            activePdfBytes={pdfBytes}
            activeFileName={fileName || 'Document.pdf'}
            totalPages={pages.length}
            onApplyBates={async (newBytes, msg) => {
              const proxy = await pdfRenderer.loadDocument(newBytes);
              setDocument(fileName || 'bates-document.pdf', newBytes, proxy.numPages);
              toastManager.show({ message: msg, type: 'success' });
            }}
            onNotify={(msg, type) => toastManager.show({ message: msg, type: type || 'info' })}
          />
        </React.Suspense>

        {/* Password Protect Modal (Bundle C4) */}
        <React.Suspense fallback={null}>
          <PasswordProtectModal
            isOpen={isProtectOpen}
            onClose={() => setIsProtectOpen(false)}
            isMobile={true}
            activePdfBytes={pdfBytes}
            activeFileName={fileName || 'Document.pdf'}
            onApplyProtection={(_encryptedBytes, msg) => {
              toastManager.show({ message: msg, type: 'success' });
            }}
            onNotify={(msg, type) => toastManager.show({ message: msg, type: type || 'info' })}
          />
        </React.Suspense>

        {/* Recent Files & Storage Modal (Bundle D2) */}
        <React.Suspense fallback={null}>
          <RecentFilesModal
            isOpen={isRecentFilesOpen}
            onClose={() => setIsRecentFilesOpen(false)}
            isMobile={true}
            onOpenPdf={(fileOrBlob, name) => {
              const file = new File([fileOrBlob], name, { type: 'application/pdf' });
              loadPdfFile(file);
            }}
            onRevertVersion={async (bytes, label) => {
              const proxy = await pdfRenderer.loadDocument(bytes);
              setDocument(fileName || 'Document.pdf', bytes, proxy.numPages);
              toastManager.show({ message: `Reverted to: ${label}`, type: 'success' });
            }}
          />
        </React.Suspense>

        {/* Performance Debug HUD (?perf=1) */}
        <PerfDebugOverlay />

        {/* Mobile Diagnostics HUD (?debug=1) */}
        <DebugOverlay />

        {/* Unified Non-Layout-Pushing Toast Container (Requirement M0.4) */}
        <ToastContainer />
      </div>
    );
  }

  // Desktop Shell (Tablets >= 768px and Desktop Monitors)
  return (
    <div className="flex-1 flex flex-col h-[100dvh] max-h-[100dvh] overflow-hidden relative">
      <EditorClipBridge />
      {/* Top Toolbar */}
      <div data-tour="open-drop" className="shrink-0 z-40 relative">
        <EditorToolbar
          onExport={handleExport}
          onOpenNewFile={handleFilesSelected}
          onCloseDocument={handleCloseDocument}
          onToggleThumbnails={() => setMobileThumbnailsOpen(!mobileThumbnailsOpen)}
          thumbnailsOpen={mobileThumbnailsOpen}
          onToggleDesktopThumbnails={toggleDesktopThumbnails}
          desktopThumbnailsOpen={desktopThumbnailsOpen}
          onToggleRightPanel={toggleRightPanel}
          rightPanelOpen={rightPanelOpen}
          onStartTour={() => setTourOpen(true)}
          onOpenHelp={() => setHelpOpen(true)}
        />
      </div>

      {/* Large Document Mode Banner (P2.4: desktop only, once per session, one line, collapses into status-bar chip) */}
      {isLargeDocument && !dismissLargeDocBanner && (
        <div className="hidden md:flex bg-amber-100/90 dark:bg-amber-950/80 border-b border-amber-300 dark:border-amber-800 px-3 py-2 text-xs font-sans text-amber-900 dark:text-amber-100 items-center justify-between gap-2 shrink-0 select-none">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              Large document ({pages.length} {pages.length === 1 ? 'page' : 'pages'}). Some features run in a lighter mode to stay fast.
            </span>
            <button
              onClick={() => setShowLargeDocDisclosure((prev) => !prev)}
              className="underline font-bold text-amber-800 dark:text-amber-200 hover:text-black dark:hover:text-white ml-1"
            >
              {showLargeDocDisclosure ? 'Hide details' : 'What changes?'}
            </button>
          </div>
          <button
            onClick={() => {
              setDismissLargeDocBanner(true);
              try {
                sessionStorage.setItem('paperwork_large_doc_dismissed', 'true');
              } catch {}
            }}
            className="p-1 rounded hover:bg-amber-200 dark:hover:bg-amber-900 text-amber-800 dark:text-amber-200"
            aria-label="Dismiss banner"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
      {showLargeDocDisclosure && isLargeDocument && !dismissLargeDocBanner && (
        <div className="bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-900 px-4 py-2 text-[11px] font-sans text-amber-800 dark:text-amber-300 space-y-1">
          <p>• <strong>Single page view:</strong> Continuous scroll is disabled to conserve GPU canvas memory.</p>
          <p>• <strong>Fast thumbnail queue:</strong> Thumbnails render on-demand with priority for visible cards.</p>
          <p>• <strong>Chunked search &amp; export:</strong> Search and exports yield cooperatively to prevent UI freezing.</p>
          <p>• <strong>Low mascot animation:</strong> Clip switches to lightweight blinking mode.</p>
        </div>
      )}

      {/* P1.3 Document Security Feature Warnings (Digital Signatures, XFA, Attachments, PDF/A) */}
      {featureWarnings.length > 0 && (
        <div className="bg-amber-500/10 border-b border-amber-500/30 px-4 py-2 flex items-center justify-between text-xs text-amber-900 dark:text-amber-200 font-sans">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <span>{featureWarnings[0]}</span>
          </div>
          <button
            onClick={() => setFeatureWarnings([])}
            className="text-paper-500 hover:text-paper-800 dark:hover:text-paper-200 p-0.5"
            aria-label="Dismiss security notice"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Studio Area */}
      <div className="flex-1 flex min-w-0 overflow-hidden relative">
        {/* Desktop Left: Page Thumbnails sidebar */}
        {desktopThumbnailsOpen ? (
          <div
            data-tour="thumbnails"
            className="hidden md:flex flex-shrink-0 h-full relative"
            style={{
              width: `${sidebarWidth}px`,
              transition: isResizingSidebar ? 'none' : 'width 200ms cubic-bezier(0.22, 1, 0.36, 1)',
              willChange: isResizingSidebar ? 'width' : undefined,
            }}
          >
            <PageThumbnails
              width={sidebarWidth}
              onAddFiles={handleAddMergeFiles}
              onSplitRange={handleSplitRange}
              onSplitAll={handleSplitAll}
              onCollapse={toggleDesktopThumbnails}
            />
            {/* Draggable Divider Splitter Handle */}
            <div
              onPointerDown={startSidebarResize}
              onDoubleClick={() => setSidebarWidth(260)}
              className={`absolute top-0 right-0 w-3 h-full cursor-col-resize select-none flex items-center justify-center z-30 transition-colors group ${
                isResizingSidebar ? 'bg-accent/80' : 'hover:bg-accent/25'
              }`}
              title="Drag to resize pages sidebar (double-click to reset to default)"
            >
              <div className="w-0.5 h-8 bg-paper-400 group-hover:bg-accent rounded-full transition-colors" />
            </div>
          </div>
        ) : (
          <div className="hidden md:flex flex-col items-center py-2 px-1 border-r border-paper-300 dark:border-paper-800 bg-paper-100 dark:bg-paper-900 shrink-0 select-none">
            <button
              onClick={toggleDesktopThumbnails}
              className="p-1 rounded hover:bg-paper-200 dark:hover:bg-paper-800 text-paper-600 dark:text-paper-400 hover:text-paper-900 dark:hover:text-paper-100 transition-colors"
              title="Expand page thumbnails ([)"
              aria-label="Expand page thumbnails"
            >
              <ChevronRight className="w-4 h-4 text-accent" />
            </button>
            <span
              className="text-[10px] font-sans text-paper-500 dark:text-paper-400 mt-3 uppercase tracking-wider font-bold"
              style={{ writingMode: 'vertical-rl' }}
            >
              Pages ({pages.length})
            </span>
          </div>
        )}

        {/* Center: Interactive Page Canvas */}
        <PageCanvas />

        {/* Desktop & Tablet Right: Contextual Properties Panel (slide-over drawer on 768-1023px, docked on >=1024px) */}
        {rightPanelOpen ? (
          <>
            <div
              className="hidden md:block lg:hidden fixed inset-0 bg-black/40 z-30"
              onClick={toggleRightPanel}
              aria-hidden="true"
            />
            <div
              data-tour="properties-panel"
              data-clip-target="properties-panel"
              className="hidden md:flex flex-col flex-shrink-0 h-full border-l border-paper-300 dark:border-paper-800 bg-paper-50 dark:bg-paper-900 overflow-hidden max-lg:fixed max-lg:inset-y-0 max-lg:right-0 max-lg:z-40 max-lg:shadow-2xl max-lg:!w-[min(340px,88vw)] lg:relative"
              style={{
                width: `${rightPanelWidth}px`,
                transition: isResizingRightPanel ? 'none' : 'width 200ms cubic-bezier(0.22, 1, 0.36, 1)',
                willChange: isResizingRightPanel ? 'width' : undefined,
              }}
            >
            {/* Draggable Left Divider Splitter Handle */}
            <div
              onPointerDown={startRightPanelResize}
              onDoubleClick={() => setRightPanelWidth(320)}
              className={`absolute top-0 left-0 w-3 h-full cursor-col-resize select-none flex items-center justify-center z-30 transition-colors group ${
                isResizingRightPanel ? 'bg-accent/80' : 'hover:bg-accent/25'
              }`}
              title="Drag to resize tool panel (double-click to reset to default)"
            >
              <div className="w-0.5 h-8 bg-paper-400 group-hover:bg-accent rounded-full transition-colors" />
            </div>

            <EditorPanelHeader onOpenHelp={() => setHelpOpen(true)} onCollapse={toggleRightPanel} />

            {/* Scrollable Tool Body */}
            <div className="flex-1 overflow-y-auto bg-paper-50 dark:bg-paper-900">
              {activeTool === 'sign' && (
                <div data-clip-target="sign-panel">
                  <SignaturePad />
                </div>
              )}
              {(activeTool === 'watermark' || activeTool === 'page-numbers') && (
                <div data-clip-target={activeTool === 'watermark' ? 'watermark-panel' : 'page-numbers-panel'}>
                  <StampsPanel />
                </div>
              )}
              {activeTool === 'redact' && (
                <div data-clip-target="redact-panel">
                  <RedactPanel />
                </div>
              )}
              {activeTool === 'compress' && (
                <div data-clip-target="compress-panel">
                  <CompressPanel />
                </div>
              )}
              {activeTool === 'convert' && (
                <div data-clip-target="convert-panel">
                  <ConvertPanel />
                </div>
              )}
              {activeTool === 'organize' && (
                <div data-clip-target="organize-tools">
                  <OrganizePanel
                    onAddFiles={handleAddMergeFiles}
                    onSplitRange={handleSplitRange}
                    onSplitAll={handleSplitAll}
                    onSplitEveryN={handleSplitEveryN}
                  />
                </div>
              )}
              {activeTool === 'annotate' && (
                <div data-clip-target="annotate-subtools">
                  <AnnotatePanel />
                </div>
              )}
              {activeTool === 'edit-text' && (
                <div data-clip-target="text-edit-canvas">
                  <EditTextPanel onOpenSearch={() => setIsSearchOpen(true)} />
                </div>
              )}
              {activeTool === 'crop' && (
                <div data-clip-target="crop-controls">
                  <CropPanel />
                </div>
              )}
            </div>

            {/* Clip Helper Dock at bottom of right panel (Requirement 12) */}
            <div className="shrink-0 border-t border-paper-200 dark:border-paper-800">
              <EditorMascotDock />
            </div>
          </div>
          </>
        ) : (
          <div className="hidden md:flex flex-col items-center py-2 px-1 border-l border-paper-300 dark:border-paper-800 bg-paper-100 dark:bg-paper-900 shrink-0 select-none">
            <button
              onClick={toggleRightPanel}
              className="p-1 min-w-[28px] min-h-[28px] flex items-center justify-center rounded hover:bg-paper-200 dark:hover:bg-paper-800 text-paper-600 dark:text-paper-400 hover:text-paper-900 dark:hover:text-paper-100 transition-colors"
              title="Expand tools panel (])"
              aria-label="Expand tools panel"
            >
              <ChevronLeft className="w-4 h-4 text-accent" />
            </button>
            <span
              className="text-[10px] font-sans text-paper-500 dark:text-paper-400 mt-3 uppercase tracking-wider font-bold"
              style={{ writingMode: 'vertical-rl' }}
            >
              Tools
            </span>
          </div>
        )}
      </div>

      {/* Mobile Tool Bottom Bar (< md) - Requirement A.6 */}
      <nav
        aria-label="Mobile editor navigation"
        className="md:hidden flex items-center justify-around bg-paper-100 dark:bg-paper-900 border-t border-paper-300 dark:border-paper-800 px-1 py-1 z-30 shrink-0 flex-nowrap overflow-x-hidden pb-[calc(0.5rem+env(safe-area-inset-bottom,0px))]"
      >
        {[
          { id: 'organize' as EditorTool, label: 'Organize', icon: <LayoutGrid className="w-4 h-4 shrink-0" /> },
          { id: 'annotate' as EditorTool, label: 'Annotate', icon: <PenLine className="w-4 h-4 shrink-0" /> },
          { id: 'sign' as EditorTool, label: 'Sign', icon: <PenTool className="w-4 h-4 shrink-0" /> },
          { id: 'edit-text' as EditorTool, label: 'Edit', icon: <Edit3 className="w-4 h-4 shrink-0" /> },
          { id: 'redact' as EditorTool, label: 'Redact', icon: <ShieldAlert className="w-4 h-4 shrink-0" /> },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => {
              setActiveTool(t.id);
            }}
            className={`min-h-[44px] min-w-[44px] flex flex-col items-center justify-center gap-0.5 px-2 py-1 rounded text-[12px] font-sans font-bold transition-colors ${
              activeTool === t.id
                ? 'text-accent bg-accent/15 border-t-2 border-accent'
                : 'text-paper-700 dark:text-paper-300 hover:text-paper-950 dark:hover:text-white'
            }`}
          >
            {t.icon}
            <span className="truncate max-w-[56px] leading-tight">{t.label}</span>
          </button>
        ))}

        {/* Mobile More Tools Sheet Trigger */}
        <button
          onClick={() => setMobileMoreOpen(true)}
          className={`min-h-[44px] min-w-[44px] flex flex-col items-center justify-center gap-0.5 px-2 py-1 rounded text-[12px] font-sans font-bold transition-colors ${
            ['compress', 'convert', 'crop', 'watermark', 'page-numbers'].includes(activeTool)
              ? 'text-accent bg-accent/15 border-t-2 border-accent'
              : 'text-paper-700 dark:text-paper-300 hover:text-paper-950 dark:hover:text-white'
          }`}
          title="More tools"
          aria-label="More tools"
        >
          <MoreHorizontal className="w-4 h-4 shrink-0" />
          <span className="leading-tight">More</span>
        </button>
      </nav>

      {/* Slim Status Bar at Bottom (Desktop / Tablet Only) */}
      <div className="hidden md:block shrink-0">
        <EditorStatusBar
          fileName={fileName}
          pageCount={pages.length}
          fileSizeBytes={pdfBytes?.length || 0}
          zoom={zoom}
          currentPageIndex={currentPageIndex}
          viewMode={viewMode}
          onOpenHelp={() => setHelpOpen(true)}
        />
      </div>

      {/* Mobile "More" Tools Sheet (< md) */}
      {mobileMoreOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex flex-col justify-end animate-fade-in">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={() => setMobileMoreOpen(false)}
          />
          <div className="relative bg-paper-50 dark:bg-paper-900 border-t-2 border-paper-900 dark:border-paper-700 rounded-t-2xl p-4 shadow-2xl z-10 space-y-3.5 animate-float-up max-h-[85dvh] overflow-y-auto">
            <div className="flex items-center justify-between pb-2 border-b border-paper-200 dark:border-paper-800">
              <span className="font-sans font-bold text-xs uppercase tracking-wider text-paper-800 dark:text-paper-200">
                Studio Tools &amp; Options
              </span>
              <button
                onClick={() => setMobileMoreOpen(false)}
                className="p-1 rounded text-paper-400 hover:text-paper-900 dark:hover:text-paper-100"
                aria-label="Close tools menu"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Mobile Document Info & Egress Badge */}
            <div className="p-2.5 rounded-lg bg-paper-100 dark:bg-paper-800/60 border border-paper-300 dark:border-paper-700 space-y-1.5 text-xs font-sans">
              <div className="flex items-center justify-between text-paper-800 dark:text-paper-200 font-semibold truncate">
                <span className="truncate max-w-[190px]">{fileName || 'document.pdf'}</span>
                <span className="text-paper-500">Page {currentPageIndex + 1} of {pages.length}</span>
              </div>
              <div className="flex items-center justify-between pt-1 border-t border-paper-200 dark:border-paper-700/60 text-[11px]">
                <span className="text-paper-500">{pdfBytes ? `${(pdfBytes.length / 1024).toFixed(1)} KB` : ''}</span>
                <span className="inline-flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  0 B sent (100% local)
                </span>
              </div>
            </div>

            {/* Mobile Zoom Controls */}
            <div className="space-y-1.5">
              <div className="text-[10px] font-heading font-bold uppercase tracking-wider text-paper-400">
                Zoom &amp; Canvas Fit
              </div>
              <div className="grid grid-cols-4 gap-1.5 text-xs font-sans">
                <button
                  onClick={() => {
                    const availWidth = window.innerWidth - 32;
                    const target = Math.max(0.4, Math.min(2.0, availWidth / 918));
                    setZoom(parseFloat(target.toFixed(2)));
                    setMobileMoreOpen(false);
                  }}
                  className="px-2 py-1.5 rounded bg-white dark:bg-paper-800 border border-paper-300 dark:border-paper-700 text-center font-bold text-paper-800 dark:text-paper-200"
                >
                  Fit Width
                </button>
                <button
                  onClick={() => {
                    const availHeight = window.innerHeight - 140;
                    const target = Math.max(0.4, Math.min(2.0, availHeight / 1188));
                    setZoom(parseFloat(target.toFixed(2)));
                    setMobileMoreOpen(false);
                  }}
                  className="px-2 py-1.5 rounded bg-white dark:bg-paper-800 border border-paper-300 dark:border-paper-700 text-center font-bold text-paper-800 dark:text-paper-200"
                >
                  Fit Page
                </button>
                <button
                  onClick={() => {
                    setZoom(1.0);
                    setMobileMoreOpen(false);
                  }}
                  className="px-2 py-1.5 rounded bg-white dark:bg-paper-800 border border-paper-300 dark:border-paper-700 text-center font-bold text-paper-800 dark:text-paper-200"
                >
                  100%
                </button>
                <button
                  onClick={() => {
                    setZoom(Math.min(2.5, parseFloat((zoom + 0.15).toFixed(2))));
                  }}
                  className="px-2 py-1.5 rounded bg-white dark:bg-paper-800 border border-paper-300 dark:border-paper-700 text-center font-bold text-paper-800 dark:text-paper-200"
                >
                  +15%
                </button>
              </div>
            </div>

            {/* Additional Tools Grid */}
            <div className="space-y-1.5">
              <div className="text-[10px] font-heading font-bold uppercase tracking-wider text-paper-400">
                Specialized Tools
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => {
                    setIsSearchOpen(true);
                    setMobileMoreOpen(false);
                  }}
                  className="flex items-center gap-2.5 p-3 rounded-lg border text-left text-xs font-sans font-semibold bg-white dark:bg-paper-800 border-paper-300 dark:border-paper-700 text-paper-900 dark:text-paper-100 hover:bg-paper-100"
                >
                  <Search className="w-4 h-4 text-accent" />
                  <span>Find in PDF</span>
                </button>
                <button
                  onClick={() => {
                    setIsGridOrganizerOpen(true);
                    setMobileMoreOpen(false);
                  }}
                  className="flex items-center gap-2.5 p-3 rounded-lg border text-left text-xs font-sans font-semibold bg-white dark:bg-paper-800 border-paper-300 dark:border-paper-700 text-paper-900 dark:text-paper-100 hover:bg-paper-100"
                >
                  <LayoutGrid className="w-4 h-4 text-accent" />
                  <span>Page Organizer</span>
                </button>
                {[
                  { id: 'compress' as EditorTool, label: 'Compress PDF', icon: <Minimize2 className="w-4 h-4 text-accent" /> },
                  { id: 'convert' as EditorTool, label: 'Convert Formats', icon: <FileImage className="w-4 h-4 text-accent" /> },
                  { id: 'crop' as EditorTool, label: 'Crop Pages', icon: <Crop className="w-4 h-4 text-accent" /> },
                  { id: 'watermark' as EditorTool, label: 'Watermark', icon: <Stamp className="w-4 h-4 text-accent" /> },
                  { id: 'page-numbers' as EditorTool, label: 'Page Numbers', icon: <ListOrdered className="w-4 h-4 text-accent" /> },
                ].map((t) => (
                  <button
                    key={t.id}
                    onClick={() => {
                      setActiveTool(t.id);
                      setMobileMoreOpen(false);
                      setSheetSnap('half');
                    }}
                    className={`flex items-center gap-2.5 p-3 rounded-lg border text-left text-xs font-sans font-semibold transition-colors ${
                      activeTool === t.id
                        ? 'bg-accent/15 border-accent text-accent font-bold'
                        : 'bg-white dark:bg-paper-800 border-paper-300 dark:border-paper-700 text-paper-900 dark:text-paper-100 hover:bg-paper-100'
                    }`}
                  >
                    {t.icon}
                    <span>{t.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Page Thumbnails Off-Canvas Drawer */}
      {mobileThumbnailsOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex animate-float-up">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity"
            onClick={() => setMobileThumbnailsOpen(false)}
          />
          <div className="relative w-72 max-w-[calc(100%-32px)] bg-paper-100 dark:bg-paper-900 shadow-2xl flex flex-col h-full z-10">
            <div className="p-3 border-b border-paper-300 dark:border-paper-800 flex items-center justify-between">
              <span className="font-sans font-bold text-xs uppercase tracking-wider text-paper-700 dark:text-paper-300">
                Pages ({pages.length})
              </span>
              <button
                onClick={() => setMobileThumbnailsOpen(false)}
                className="p-1 rounded text-paper-400 hover:text-paper-900 dark:hover:text-paper-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-hidden">
              <PageThumbnails
                onAddFiles={handleAddMergeFiles}
                onSplitRange={handleSplitRange}
                onSplitAll={handleSplitAll}
              />
            </div>
          </div>
        </div>
      )}

      {/* Mobile Contextual Properties Bottom Sheet (< md only; tablets >= md use the slide-over drawer) */}
      {hasActivePanel && (
        <div
          className={`md:hidden fixed inset-x-0 bottom-12 z-40 bg-paper-50 dark:bg-paper-900 border-t-2 border-paper-900 dark:border-paper-700 shadow-2xl rounded-t-2xl flex flex-col transition-all duration-200 ${
            sheetSnap === 'peek'
              ? 'h-[76px]'
              : sheetSnap === 'half'
              ? 'h-[45dvh]'
              : 'h-[85dvh]'
          }`}
        >
          {/* Snap Header / Peek Bar */}
          <div className="flex items-center justify-between border-b border-paper-200 dark:border-paper-800 bg-paper-100 dark:bg-paper-800/80 rounded-t-2xl select-none px-3 py-1.5 shrink-0">
            {activeTool === 'redact' ? (
              <div className="w-full">
                <RedactPanel isPeek={true} />
              </div>
            ) : activeTool === 'edit-text' ? (
              <div className="flex items-center justify-between w-full gap-2">
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="w-5 h-1 bg-paper-400 dark:bg-paper-600 rounded-full" />
                  <span className="font-sans font-bold text-xs text-paper-900 dark:text-paper-100">
                    Tap text to edit.
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      window.dispatchEvent(new CustomEvent('paperwork-add-textbox'));
                    }}
                    className="px-2 py-1 rounded border border-paper-300 dark:border-paper-700 bg-white dark:bg-paper-800 text-paper-800 dark:text-paper-200 hover:bg-paper-100 text-[11px] font-sans font-semibold"
                  >
                    + Add box
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowTextAreas(!showTextAreas)}
                    className="px-2 py-1 rounded border border-paper-300 dark:border-paper-700 bg-white dark:bg-paper-800 text-paper-800 dark:text-paper-200 hover:bg-paper-100 text-[11px] font-sans font-semibold"
                  >
                    {showTextAreas ? 'Hide areas' : 'Show areas'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSheetSnap(sheetSnap === 'peek' ? 'half' : sheetSnap === 'half' ? 'full' : 'peek')}
                    aria-label="Toggle sheet height"
                    className="p-1.5 rounded-lg border border-paper-300 dark:border-paper-700 bg-paper-100 dark:bg-paper-800 text-paper-700 dark:text-paper-300 hover:text-paper-950 dark:hover:text-white"
                  >
                    <ChevronUp className={`w-4 h-4 transition-transform ${sheetSnap !== 'peek' ? 'rotate-180' : ''}`} />
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between w-full">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-1 bg-paper-400 dark:bg-paper-600 rounded-full" />
                  <span className="font-sans font-bold text-xs uppercase tracking-wider text-paper-800 dark:text-paper-200">
                    {activeTool.replace('-', ' ')} tool
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setSheetSnap(sheetSnap === 'peek' ? 'half' : sheetSnap === 'half' ? 'full' : 'peek')}
                  aria-label="Toggle sheet height"
                  className="p-1.5 rounded-lg border border-paper-300 dark:border-paper-700 bg-paper-100 dark:bg-paper-800 text-paper-700 dark:text-paper-300 hover:text-paper-950 dark:hover:text-white"
                >
                  <ChevronUp className={`w-4 h-4 transition-transform ${sheetSnap !== 'peek' ? 'rotate-180' : ''}`} />
                </button>
              </div>
            )}
            {activeTool === 'redact' && (
              <button
                type="button"
                onClick={() => setSheetSnap(sheetSnap === 'peek' ? 'half' : sheetSnap === 'half' ? 'full' : 'peek')}
                aria-label="Toggle sheet height"
                className="p-1.5 rounded-lg border border-paper-300 dark:border-paper-700 bg-paper-100 dark:bg-paper-800 text-paper-700 dark:text-paper-300 hover:text-paper-950 dark:hover:text-white shrink-0 ml-2"
              >
                <ChevronUp className={`w-4 h-4 transition-transform ${sheetSnap !== 'peek' ? 'rotate-180' : ''}`} />
              </button>
            )}
          </div>

          {/* Expanded Sheet Content (Scrolls independently, Requirement A.1) */}
          {sheetSnap !== 'peek' && (
            <div className="flex-1 overflow-y-auto p-3">
              <EditorPanelHeader onOpenHelp={() => setHelpOpen(true)} onCollapse={toggleRightPanel} />
              {activeTool === 'sign' && <SignaturePad />}
              {(activeTool === 'watermark' || activeTool === 'page-numbers') && <StampsPanel />}
              {activeTool === 'redact' && <RedactPanel isPeek={false} />}
              {activeTool === 'compress' && <CompressPanel />}
              {activeTool === 'convert' && <ConvertPanel />}
              {activeTool === 'crop' && <CropPanel />}
            </div>
          )}
        </div>
      )}

      {/* First Export Redaction Serious Confirmation Modal (Item 2) */}
      {showRedactExportModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-paper-50 dark:bg-paper-900 border-2 border-paper-900 dark:border-paper-700 rounded-2xl p-6 max-w-md w-full shadow-2xl space-y-4 font-sans animate-float-up">
            <div className="flex items-center gap-3">
              <Mascot state="serious" prop="redact" size={56} />
              <div>
                <div className="text-xs font-heading font-bold uppercase tracking-wider text-accent">
                  Permanent Redaction
                </div>
                <h3 className="text-base font-bold text-paper-900 dark:text-paper-100">
                  Confirm Permanent Export
                </h3>
              </div>
            </div>

            <p className="text-xs text-paper-700 dark:text-paper-300 leading-relaxed font-sans">
              Pages with redactions become flat images on export. Hidden text can't be recovered.
            </p>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-paper-200 dark:border-paper-800">
              <button
                onClick={() => setShowRedactExportModal(false)}
                className="px-3 py-1.5 rounded-lg border border-paper-300 dark:border-paper-700 text-xs font-sans font-semibold text-paper-700 dark:text-paper-300 hover:bg-paper-200 dark:hover:bg-paper-800"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  hasConfirmedRedactExportRef.current = true;
                  setShowRedactExportModal(false);
                  handleExport();
                }}
                className="px-4 py-1.5 rounded-lg bg-accent text-white text-xs font-sans font-bold hover:brightness-110 shadow-flat-sm"
              >
                Confirm &amp; Export
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Celebratory Paper Confetti */}
      <ExportConfetti active={confettiActive} />

      {/* Signature "DONE" Rubber Stamp Delight Moment */}
      <StampMoment
        show={stampActive}
        text="DONE"
        onAnimationEnd={() => setStampActive(false)}
      />

      {/* Password Modal */}
      <UnlockModal onUnlock={handleUnlock} />

      {/* P1.6 Multi-Tab Mutual Exclusion Dialog */}
      {multiTabConflict && (
        <div className="fixed inset-0 z-[120] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 select-none">
          <div className="max-w-md w-full bg-paper-100 dark:bg-paper-900 border border-paper-300 dark:border-paper-700 rounded-xl p-5 shadow-2xl space-y-4 font-sans animate-float-up">
            <div className="flex items-center gap-2.5 text-accent font-bold text-sm">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <span>Session Open in Another Tab</span>
            </div>
            <p className="text-xs text-paper-700 dark:text-paper-300 leading-relaxed font-sans">
              Paper Work is currently running in another browser tab. Working in multiple tabs simultaneously can cause autosaved edits to overwrite each other.
            </p>
            <div className="flex justify-end gap-2 pt-2 border-t border-paper-200 dark:border-paper-800">
              <button
                onClick={() => {
                  multiTabConflict.openSeparately();
                  setMultiTabConflict(null);
                }}
                className="px-3 py-1.5 rounded-lg border border-paper-300 dark:border-paper-700 text-xs font-sans font-medium hover:bg-paper-200 dark:hover:bg-paper-800 text-paper-800 dark:text-paper-200 transition-colors"
              >
                Open Separately
              </button>
              <button
                onClick={() => {
                  multiTabConflict.takeOver();
                  setMultiTabConflict(null);
                }}
                className="px-4 py-1.5 rounded-lg bg-accent text-white text-xs font-sans font-bold hover:brightness-110 shadow-flat-sm transition-all"
              >
                Take Over Session
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Spotlight Tour for First-Time Users or Replay */}
      <SpotlightTour isOpen={tourOpen} onClose={() => setTourOpen(false)} />

      {/* Visual Page Grid Organizer Mode ("Lightroom for Pages") */}
      <PageGridOrganizer onSplitRange={handleSplitRange} />

      {/* Keyboard Shortcuts and Help Modal */}
      <React.Suspense fallback={null}>
        <ShortcutsHelpModal
          isOpen={helpOpen}
          onClose={() => setHelpOpen(false)}
          onStartTour={() => setTourOpen(true)}
        />
      </React.Suspense>

      {/* Export Modal with Summary, Progress, Verification, and Diagnostics */}
      <ExportModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
      />

      {/* Ask Clip Local AI Assistant Modal */}
      <React.Suspense fallback={null}>
        <AskClipModal isOpen={isAskClipOpen} onClose={() => setIsAskClipOpen(false)} />
      </React.Suspense>

      {/* Offline Camera Document Scanner Modal */}
      <React.Suspense fallback={null}>
        <DocumentScannerModal isOpen={isScannerOpen} onClose={() => setIsScannerOpen(false)} />
      </React.Suspense>

      {/* All Tools Launcher Modal (Requirement 0.4) */}
      <React.Suspense fallback={null}>
        <AllToolsLauncherModal
          isOpen={isAllToolsOpen}
          onClose={() => setIsAllToolsOpen(false)}
          onSelectTool={(toolId) => {
            setIsAllToolsOpen(false);
            if (toolId === 'ask-clip') {
              setIsAskClipOpen(true);
            } else if (toolId === 'scan' || toolId === 'scan-doc') {
              setIsScannerOpen(true);
            } else if (toolId === 'smart-redact') {
              setIsSmartRedactOpen(true);
            } else if (toolId === 'compress' || toolId === 'compress-target') {
              setIsTargetCompressOpen(true);
            } else if (toolId === 'clean-doc') {
              setIsCleanDocOpen(true);
            } else if (toolId === 'ocr') {
              setIsOcrOpen(true);
            } else if (toolId === 'compare') {
              setIsCompareOpen(true);
            } else if (toolId === 'make-fillable' || toolId === 'forms') {
              setIsFormBuilderOpen(true);
            } else if (toolId === 'bates' || toolId === 'bates-numbering') {
              setIsBatesOpen(true);
            } else if (toolId === 'protect' || toolId === 'protect-pdf') {
              setIsProtectOpen(true);
            } else {
              setActiveTool(toolId as any);
            }
          }}
        />
      </React.Suspense>

      {/* Smart Redact Pattern Modal */}
      <React.Suspense fallback={null}>
        <SmartRedactModal
          isOpen={isSmartRedactOpen}
          onClose={() => setIsSmartRedactOpen(false)}
          onNavigateToOcr={() => setIsOcrOpen(true)}
        />
      </React.Suspense>

      {/* Target Compress Modal */}
      <React.Suspense fallback={null}>
        <TargetCompressModal
          isOpen={isTargetCompressOpen}
          onClose={() => setIsTargetCompressOpen(false)}
        />
      </React.Suspense>

      {/* Clean Document / Sanitizer Modal */}
      <React.Suspense fallback={null}>
        <CleanDocumentModal
          isOpen={isCleanDocOpen}
          onClose={() => setIsCleanDocOpen(false)}
        />
      </React.Suspense>

      {/* Text Utilities Modal */}
      <React.Suspense fallback={null}>
        <TextToolsModal
          isOpen={isTextToolsOpen}
          onClose={() => setIsTextToolsOpen(false)}
        />
      </React.Suspense>

      {/* Validate & Repair, Image Compress/Resize, HTML to PDF Modal */}
      <React.Suspense fallback={null}>
        <PdfUtilitiesModal
          isOpen={pdfUtilitiesTab !== null}
          initialTab={pdfUtilitiesTab || 'validate-repair'}
          onClose={() => setPdfUtilitiesTab(null)}
        />
      </React.Suspense>

      {/* OCR & Searchable PDF Modal */}
      <React.Suspense fallback={null}>
        <OcrModal
          isOpen={isOcrOpen}
          onClose={() => setIsOcrOpen(false)}
        />
      </React.Suspense>

      {/* Compare PDFs Modal (Bundle C1) */}
      <React.Suspense fallback={null}>
        <ComparePdfModal
          isOpen={isCompareOpen}
          onClose={() => setIsCompareOpen(false)}
          isMobile={false}
          activePdfBytes={pdfBytes}
          activeFileName={fileName || 'Document.pdf'}
          onNotify={(msg, type) => toastManager.show({ message: msg, type: type || 'info' })}
        />
      </React.Suspense>

      {/* Form Builder / Make Fillable Modal (Bundle C2) */}
      <React.Suspense fallback={null}>
        <FormBuilderModal
          isOpen={isFormBuilderOpen}
          onClose={() => setIsFormBuilderOpen(false)}
          isMobile={false}
          activePdfBytes={pdfBytes}
          activePageIndex={currentPageIndex}
          totalPages={pages.length}
          onApplyFields={async (newBytes, msg) => {
            const proxy = await pdfRenderer.loadDocument(newBytes);
            setDocument(fileName || 'form-document.pdf', newBytes, proxy.numPages);
            toastManager.show({ message: msg, type: 'success' });
          }}
          onNotify={(msg, type) => toastManager.show({ message: msg, type: type || 'info' })}
        />
      </React.Suspense>

      {/* Bates Numbering Modal (Bundle C3) */}
      <React.Suspense fallback={null}>
        <BatesNumberingModal
          isOpen={isBatesOpen}
          onClose={() => setIsBatesOpen(false)}
          isMobile={false}
          activePdfBytes={pdfBytes}
          activeFileName={fileName || 'Document.pdf'}
          totalPages={pages.length}
          onApplyBates={async (newBytes, msg) => {
            const proxy = await pdfRenderer.loadDocument(newBytes);
            setDocument(fileName || 'bates-document.pdf', newBytes, proxy.numPages);
            toastManager.show({ message: msg, type: 'success' });
          }}
          onNotify={(msg, type) => toastManager.show({ message: msg, type: type || 'info' })}
        />
      </React.Suspense>

      {/* Password Protect Modal (Bundle C4) */}
      <React.Suspense fallback={null}>
        <PasswordProtectModal
          isOpen={isProtectOpen}
          onClose={() => setIsProtectOpen(false)}
          isMobile={false}
          activePdfBytes={pdfBytes}
          activeFileName={fileName || 'Document.pdf'}
          onApplyProtection={(_encryptedBytes, msg) => {
            toastManager.show({ message: msg, type: 'success' });
          }}
          onNotify={(msg, type) => toastManager.show({ message: msg, type: type || 'info' })}
        />
      </React.Suspense>

      {/* Recent Files & Storage Modal (Bundle D2) */}
      <React.Suspense fallback={null}>
        <RecentFilesModal
          isOpen={isRecentFilesOpen}
          onClose={() => setIsRecentFilesOpen(false)}
          isMobile={false}
          onOpenPdf={(fileOrBlob, name) => {
            const file = new File([fileOrBlob], name, { type: 'application/pdf' });
            loadPdfFile(file);
          }}
          onRevertVersion={async (bytes, label) => {
            const proxy = await pdfRenderer.loadDocument(bytes);
            setDocument(fileName || 'Document.pdf', bytes, proxy.numPages);
            toastManager.show({ message: `Reverted to: ${label}`, type: 'success' });
          }}
        />
      </React.Suspense>

      {/* Performance Debug HUD (?perf=1) */}
      <PerfDebugOverlay />

      {/* Mobile Diagnostics HUD (?debug=1) */}
      <DebugOverlay />

      {/* Unified Non-Layout-Pushing Toast Container (Requirement M0.4) */}
      <ToastContainer />

      <ConfirmDialog
        isOpen={confirmClearDataOpen}
        title="Clear local data"
        message={copy.clearData.confirmation}
        confirmLabel="Clear all data"
        cancelLabel="Cancel"
        destructive
        historyKey="confirmClearEditorData"
        onConfirm={executeClearAllData}
        onCancel={() => setConfirmClearDataOpen(false)}
      />
    </div>
  );
};
