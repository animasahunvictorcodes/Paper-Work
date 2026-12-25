import { create } from 'zustand';
import { SearchMatch } from '../services/documentSearch';

export interface PageItem {
  id: string;
  sourceDocId: string;
  sourcePageIndex: number;
  rotation: number; // 0, 90, 180, 270
  crop?: { x: number; y: number; width: number; height: number }; // normalized 0..1
}

export type EditorTool =
  | 'organize'
  | 'annotate'
  | 'sign'
  | 'edit-text'
  | 'crop'
  | 'watermark'
  | 'page-numbers'
  | 'redact'
  | 'compress'
  | 'convert';

export type AnnotationType =
  | 'draw'
  | 'highlight'
  | 'underline'
  | 'strikeout'
  | 'text'
  | 'rect'
  | 'circle'
  | 'line'
  | 'arrow'
  | 'image'
  | 'signature'
  | 'stamp'
  | 'sticky-note'
  | 'redact'
  | 'text-edit';

export type AnnotationSubTool =
  | 'select'
  | 'draw'
  | 'highlight'
  | 'underline'
  | 'strikeout'
  | 'eraser'
  | 'text'
  | 'rect'
  | 'circle'
  | 'line'
  | 'arrow'
  | 'sticky-note'
  | 'stamp'
  | 'image';

export interface Annotation {
  id: string;
  type: AnnotationType;
  pageIndex: number;
  x: number;
  y: number;
  width: number;
  height: number;
  points?: { x: number; y: number; pressure?: number }[]; // for draw/highlight
  quadPoints?: number[]; // exact text line boxes for text-aware highlight/underline/strikeout
  color: string;
  fillColor?: string;
  strokeWidth: number;
  lineStyle?: 'solid' | 'dashed' | 'dotted';
  arrowHeadStart?: 'none' | 'arrow';
  arrowHeadEnd?: 'none' | 'arrow';
  fontSize?: number;
  fontFamily?: 'sans-serif' | 'serif' | 'monospace';
  fontWeight?: 'normal' | 'bold';
  fontStyle?: 'normal' | 'italic';
  textAlign?: 'left' | 'center' | 'right';
  textDecoration?: 'none' | 'underline';
  rotation?: number; // degrees
  zIndex?: number;
  isLocked?: boolean;
  comment?: string; // for sticky notes
  stampPreset?: 'APPROVED' | 'DRAFT' | 'CONFIDENTIAL' | 'FINAL' | 'CUSTOM';
  stampText?: string;
  isOriginalPdfAnnot?: boolean;
  pdfSubtype?: string;
  text?: string;
  originalText?: string; // for edit-text
  maskPadding?: number; // extra padding for whiteout mask
  imageDataUrl?: string; // for signature or image
  opacity?: number;
  pdfX?: number; // exact PDF point X baseline
  pdfY?: number; // exact PDF point Y baseline
  pdfWidth?: number; // exact PDF point width
  pdfHeight?: number; // exact PDF point height
  ascentPt?: number;
  descentPt?: number;
  backgroundColor?: string; // sampled background color for tight mask
  fitToWidth?: boolean; // match original line width
  matchQuality?: 'Good' | 'Approximate' | 'Limited';
  qualityReason?: string;
}

export interface WatermarkConfig {
  type?: 'text' | 'image';
  text: string;
  imageDataUrl?: string;
  imageScale?: number;
  opacity: number;
  rotation: number;
  fontSize: number;
  color: string;
  applyTo: 'all' | 'custom';
  pagesList: string;
}

export interface PageNumberConfig {
  enabled?: boolean;
  format: '1' | 'Page 1' | 'Page 1 of {total}' | '1 / {total}';
  position: 'bottom-center' | 'bottom-right' | 'bottom-left' | 'top-center' | 'top-right' | 'top-left';
  startNumber: number;
  startPage: number;
  fontSize: number;
  color: string;
  headerText?: string;
  footerText?: string;
  hasCollision?: boolean;
  confirmedCollision?: boolean;
}

export interface HistoryState {
  pages: PageItem[];
  annotations: Record<number, Annotation[]>;
}

export interface EditorState {
  // Document
  fileName: string;
  pdfBytes: Uint8Array | null;
  sourceDocs: Record<string, Uint8Array>; // For merged documents
  pages: PageItem[];
  currentPageIndex: number;
  zoom: number;
  viewMode: 'single' | 'continuous';

  // Multi-page batch selection
  selectedPageIndices: number[];

  // Tools
  activeTool: EditorTool;
  annotationSubTool: AnnotationSubTool;
  strokeColor: string;
  fillColor: string;
  strokeWidth: number;
  lineStyle: 'solid' | 'dashed' | 'dotted';
  arrowHeadStyle: 'none' | 'arrow';
  fontSize: number;
  opacity: number;
  textAlign: 'left' | 'center' | 'right';
  recentColors: string[];
  snapToGrid: boolean;
  gridSize: number;
  touchMode: 'draw' | 'pan';
  isGestureActive: boolean;
  setIsGestureActive: (active: boolean) => void;
  flattenAnnotationsOnExport: boolean;
  unsupportedAnnotations: { pageIndex: number; subtype: string; rect?: number[] }[];
  clipboardAnnotations: Annotation[];

  // Annotations by page
  annotations: Record<number, Annotation[]>;
  selectedAnnotationId: string | null;
  selectedAnnotationIds: string[];

  // Signatures
  savedSignatures: string[];
  pendingSignature: string | null;
  setPendingSignature: (dataUrl: string | null) => void;
  deleteSavedSignature: (dataUrl: string) => void;

  // Form Field Values (AcroForms)
  formFieldValues: Record<string, string | boolean>;
  formFieldsByPage: Record<number, any[]>;
  setFormFieldValue: (name: string, value: string | boolean) => void;
  setFormFieldsForPage: (pageIndex: number, fields: any[]) => void;

  // Watermark & Numbers
  watermark: WatermarkConfig;
  pageNumbers: PageNumberConfig;

  // Redactions & Whiteout
  redactions: Record<number, { id: string; x: number; y: number; width: number; height: number; color?: string }[]>;
  redactTouchMode: 'draw' | 'pan';
  setRedactTouchMode: (mode: 'draw' | 'pan') => void;
  redactColor: '#000000' | '#ffffff';
  setRedactColor: (color: '#000000' | '#ffffff') => void;

  // Password / Unlock
  isEncrypted: boolean;
  passwordRequired: boolean;
  passwordError: string | null;

  // Compression
  compressionPreset: 'light' | 'balanced' | 'strong';
  compressionResult: { originalMb: string; newMb: string; pct: number } | null;

  // UI & Loading
  isLoading: boolean;
  loadingMessage: string;
  isExporting: boolean;
  exportSuccess: boolean;
  errorMessage: string | null;
  isBusy: boolean;
  setIsBusy: (busy: boolean) => void;

  // Large Document Mode (Item 14)
  isLargeDocument: boolean;
  dismissLargeDocBanner: boolean;
  setDismissLargeDocBanner: (dismissed: boolean) => void;

  // Edit-Text tool helpers (Item 26)
  showTextAreas: boolean;
  setShowTextAreas: (show: boolean) => void;

  // Grid Organizer Mode ("Lightroom for Pages")
  isGridOrganizerOpen: boolean;
  setIsGridOrganizerOpen: (open: boolean) => void;

  // In-Document Search (Ctrl+F)
  isSearchOpen: boolean;
  searchQuery: string;
  isSearchCaseSensitive: boolean;
  searchMatches: SearchMatch[];
  currentSearchMatchIndex: number;
  setIsSearchOpen: (open: boolean) => void;
  setSearchQuery: (query: string) => void;
  setIsSearchCaseSensitive: (caseSensitive: boolean) => void;
  setSearchMatches: (matches: SearchMatch[]) => void;
  setCurrentSearchMatchIndex: (index: number) => void;
  nextSearchMatch: () => void;
  prevSearchMatch: () => void;
  clearSearch: () => void;

  // History for Undo/Redo
  historyPast: HistoryState[];
  historyFuture: HistoryState[];

  // Actions
  setDocument: (fileName: string, bytes: Uint8Array, pageCount: number) => void;
  setFileName: (fileName: string) => void;
  addAdditionalDoc: (fileName: string, bytes: Uint8Array, pageCount: number) => void;
  setCurrentPageIndex: (index: number) => void;
  setZoom: (zoom: number) => void;
  setViewMode: (mode: 'single' | 'continuous') => void;
  setSelectedPageIndices: (indices: number[]) => void;
  togglePageSelection: (index: number) => void;
  selectAllPages: () => void;
  selectOddPages: () => void;
  selectEvenPages: () => void;
  clearPageSelection: () => void;
  batchRotateSelected: (angleDelta: number) => void;
  batchDeleteSelected: () => void;
  batchDuplicateSelected: () => void;
  setActiveTool: (tool: EditorTool) => void;
  setAnnotationSubTool: (subTool: AnnotationSubTool) => void;
  setStrokeColor: (color: string) => void;
  setFillColor: (color: string) => void;
  setStrokeWidth: (width: number) => void;
  setLineStyle: (style: 'solid' | 'dashed' | 'dotted') => void;
  setArrowHeadStyle: (style: 'none' | 'arrow') => void;
  setFontSize: (size: number) => void;
  setOpacity: (opacity: number) => void;
  setTextAlign: (align: 'left' | 'center' | 'right') => void;
  addRecentColor: (color: string) => void;
  setSnapToGrid: (snap: boolean) => void;
  setTouchMode: (mode: 'draw' | 'pan') => void;
  setFlattenAnnotationsOnExport: (flatten: boolean) => void;
  setUnsupportedAnnotations: (annos: { pageIndex: number; subtype: string; rect?: number[] }[]) => void;

  // Page operations
  rotatePage: (index: number, angleDelta: number) => void;
  rotateAllPages: (angleDelta: number) => void;
  deletePage: (index: number) => void;
  duplicatePage: (index: number) => void;
  reorderPages: (fromIndex: number, toIndex: number) => void;
  reorderBatchPages: (indices: number[], targetIndex: number) => void;
  reversePages: () => void;
  insertBlankPage: (afterIndex?: number, preset?: 'match' | 'a4' | 'letter') => Promise<void>;
  setPageCrop: (index: number, crop: { x: number; y: number; width: number; height: number } | undefined) => void;
  setCropAllPages: (crop: { x: number; y: number; width: number; height: number }) => void;

  // Annotation operations
  addAnnotation: (annotation: Omit<Annotation, 'id'>) => void;
  updateAnnotation: (id: string, updates: Partial<Annotation>) => void;
  deleteAnnotation: (id: string) => void;
  selectAnnotation: (id: string | null) => void;
  selectAnnotations: (ids: string[]) => void;
  toggleAnnotationSelection: (id: string, multi?: boolean) => void;
  clearAnnotationSelection: () => void;
  duplicateSelectedAnnotations: () => void;
  copySelectedAnnotations: () => void;
  pasteAnnotations: (targetPageIndex?: number) => void;
  deleteSelectedAnnotations: () => void;
  nudgeSelectedAnnotations: (dx: number, dy: number) => void;
  bringForward: (id: string) => void;
  sendBackward: (id: string) => void;
  bringToFront: (id: string) => void;
  sendToBack: (id: string) => void;
  toggleLockAnnotation: (id: string) => void;

  // Redaction
  addRedaction: (pageIndex: number, box: { x: number; y: number; width: number; height: number; color?: string }) => void;
  replacePageWithSource: (targetIndex: number, docId: string, bytes: Uint8Array, replacementPages: PageItem[]) => void;
  updateRedaction: (pageIndex: number, id: string, updates: Partial<{ x: number; y: number; width: number; height: number }>) => void;
  removeRedaction: (pageIndex: number, id: string) => void;
  clearRedactions: (pageIndex?: number) => void;

  // Signatures
  saveSignature: (dataUrl: string) => void;

  // Config updates
  updateWatermark: (updates: Partial<WatermarkConfig>) => void;
  updatePageNumbers: (updates: Partial<PageNumberConfig>) => void;
  setCompressionPreset: (preset: 'light' | 'balanced' | 'strong') => void;
  setCompressionResult: (result: { originalMb: string; newMb: string; pct: number } | null) => void;

  // Unlock
  setPasswordRequired: (required: boolean) => void;
  setPasswordError: (err: string | null) => void;

  // Undo / Redo
  pushHistory: () => void;
  undo: () => void;
  redo: () => void;

  // Status
  setLoading: (isLoading: boolean, msg?: string) => void;
  setIsExporting: (isExporting: boolean) => void;
  setExportSuccess: (success: boolean) => void;
  setError: (msg: string | null) => void;
  resetEditor: () => void;
}

export const useEditorStore = create<EditorState>((set, get) => ({
  fileName: '',
  pdfBytes: null,
  sourceDocs: {},
  pages: [],
  currentPageIndex: 0,
  zoom: 1.0,
  viewMode: 'continuous',
  selectedPageIndices: [],

  activeTool: 'organize',
  annotationSubTool: 'select',
  strokeColor: '#c53a27', // Default to brand terracotta
  fillColor: 'transparent',
  strokeWidth: 3,
  lineStyle: 'solid',
  arrowHeadStyle: 'arrow',
  fontSize: 16,
  opacity: 1.0,
  textAlign: 'left',
  recentColors: ['#c53a27', '#000000', '#2563eb', '#16a34a', '#d97706', '#9333ea'],
  snapToGrid: false,
  gridSize: 20,
  touchMode: 'draw',
  isGestureActive: false,
  setIsGestureActive: (active) => set({ isGestureActive: active }),
  flattenAnnotationsOnExport: false,
  unsupportedAnnotations: [],
  clipboardAnnotations: [],

  annotations: {},
  selectedAnnotationId: null,
  selectedAnnotationIds: [],

  savedSignatures: [],
  pendingSignature: null,

  formFieldValues: {},
  formFieldsByPage: {},
  setFormFieldValue: (name, value) => {
    set((state) => ({
      formFieldValues: { ...state.formFieldValues, [name]: value },
    }));
  },
  setFormFieldsForPage: (pageIndex, fields) => {
    set((state) => ({
      formFieldsByPage: { ...state.formFieldsByPage, [pageIndex]: fields },
    }));
  },

  watermark: {
    type: 'text',
    text: '',
    opacity: 0.20,
    rotation: -45,
    fontSize: 48,
    color: '#000000',
    applyTo: 'all',
    pagesList: '',
  },

  pageNumbers: {
    enabled: false,
    format: 'Page 1 of {total}',
    position: 'bottom-center',
    startNumber: 1,
    startPage: 1,
    fontSize: 10,
    color: '#333333',
  },

  redactions: {},
  redactTouchMode: 'draw',
  setRedactTouchMode: (mode) => set({ redactTouchMode: mode }),
  redactColor: '#000000',
  setRedactColor: (color) => set({ redactColor: color }),

  isEncrypted: false,
  passwordRequired: false,
  passwordError: null,

  compressionPreset: 'balanced',
  compressionResult: null,

  isLoading: false,
  loadingMessage: 'Reading your pages.',
  isExporting: false,
  exportSuccess: false,
  errorMessage: null,
  isBusy: false,
  setIsBusy: (busy) => set({ isBusy: busy }),

  isLargeDocument: false,
  dismissLargeDocBanner: false,
  setDismissLargeDocBanner: (dismissed) => set({ dismissLargeDocBanner: dismissed }),

  showTextAreas: typeof window !== 'undefined' ? localStorage.getItem('paperwork_text_areas_seen') === null : true,
  setShowTextAreas: (show) => {
    try {
      localStorage.setItem('paperwork_text_areas_seen', '1');
    } catch {}
    set({ showTextAreas: show });
  },

  isGridOrganizerOpen: false,
  setIsGridOrganizerOpen: (open) => set({ isGridOrganizerOpen: open }),

  isSearchOpen: false,
  searchQuery: '',
  isSearchCaseSensitive: false,
  searchMatches: [],
  currentSearchMatchIndex: -1,

  setIsSearchOpen: (open) => {
    if (!open) {
      set({ isSearchOpen: false, searchMatches: [], currentSearchMatchIndex: -1 });
    } else {
      set({ isSearchOpen: true });
    }
  },

  setSearchQuery: (query) => set({ searchQuery: query }),
  setIsSearchCaseSensitive: (isSearchCaseSensitive) => set({ isSearchCaseSensitive }),
  setSearchMatches: (matches) => {
    set({
      searchMatches: matches,
      currentSearchMatchIndex: matches.length > 0 ? 0 : -1,
    });
  },
  setCurrentSearchMatchIndex: (index) => set({ currentSearchMatchIndex: index }),
  nextSearchMatch: () => {
    const { searchMatches, currentSearchMatchIndex, setCurrentPageIndex } = get();
    if (searchMatches.length === 0) return;
    const nextIdx = (currentSearchMatchIndex + 1) % searchMatches.length;
    set({ currentSearchMatchIndex: nextIdx });
    const match = searchMatches[nextIdx];
    if (match) {
      setCurrentPageIndex(match.pageIndex);
    }
  },
  prevSearchMatch: () => {
    const { searchMatches, currentSearchMatchIndex, setCurrentPageIndex } = get();
    if (searchMatches.length === 0) return;
    const prevIdx = (currentSearchMatchIndex - 1 + searchMatches.length) % searchMatches.length;
    set({ currentSearchMatchIndex: prevIdx });
    const match = searchMatches[prevIdx];
    if (match) {
      setCurrentPageIndex(match.pageIndex);
    }
  },
  clearSearch: () => {
    set({
      searchQuery: '',
      searchMatches: [],
      currentSearchMatchIndex: -1,
    });
  },

  historyPast: [],
  historyFuture: [],

  setDocument: (fileName, bytes, pageCount) => {
    const docId = 'doc_' + Date.now();
    const newPages: PageItem[] = Array.from({ length: pageCount }, (_, i) => ({
      id: `${docId}_p${i}`,
      sourceDocId: docId,
      sourcePageIndex: i,
      rotation: 0,
    }));

    const isTouch = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
    const isLowMem =
      typeof navigator !== 'undefined' &&
      'deviceMemory' in navigator &&
      (navigator as any).deviceMemory <= 4;
    const isLarge =
      pageCount > 300 ||
      bytes.byteLength > 50 * 1024 * 1024 ||
      (isLowMem && pageCount > 150) ||
      (isTouch && pageCount > 100);

    set({
      fileName,
      pdfBytes: bytes,
      sourceDocs: { [docId]: bytes },
      pages: newPages,
      currentPageIndex: 0,
      selectedPageIndices: [],
      viewMode: isLarge ? 'single' : 'continuous',
      isLargeDocument: isLarge,
      dismissLargeDocBanner: false,
      annotations: {},
      redactions: {},
      redactTouchMode: 'draw',
      formFieldValues: {},
      formFieldsByPage: {},
      historyPast: [],
      historyFuture: [],
      isLoading: false,
      errorMessage: null,
      passwordRequired: false,
      passwordError: null,
      exportSuccess: false,
      isBusy: false,
    });
  },

  setFileName: (name: string) => {
    let cleanName = name.trim();
    if (!cleanName) return;
    if (!cleanName.toLowerCase().endsWith('.pdf')) {
      cleanName += '.pdf';
    }
    set({ fileName: cleanName });
  },

  addAdditionalDoc: (fileName, bytes, pageCount) => {
    const { pages, sourceDocs } = get();
    get().pushHistory();
    const docId = 'doc_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7);
    const addedPages: PageItem[] = Array.from({ length: pageCount }, (_, i) => ({
      id: `${docId}_p${i}`,
      sourceDocId: docId,
      sourcePageIndex: i,
      rotation: 0,
    }));

    set({
      sourceDocs: { ...sourceDocs, [docId]: bytes },
      pages: [...pages, ...addedPages],
      isLoading: false,
    });
  },

  setCurrentPageIndex: (index) => {
    const { pages } = get();
    if (index >= 0 && index < pages.length) {
      set({ currentPageIndex: index });
    }
  },

  setZoom: (zoom) => {
    const clamped = Math.min(Math.max(zoom, 0.4), 3.0);
    set({ zoom: clamped });
  },

  setViewMode: (mode) => set({ viewMode: mode }),
  setSelectedPageIndices: (indices) => set({ selectedPageIndices: indices }),
  togglePageSelection: (index) => {
    const { selectedPageIndices } = get();
    if (selectedPageIndices.includes(index)) {
      set({ selectedPageIndices: selectedPageIndices.filter(i => i !== index) });
    } else {
      set({ selectedPageIndices: [...selectedPageIndices, index] });
    }
  },
  selectAllPages: () => {
    set({ selectedPageIndices: Array.from({ length: get().pages.length }, (_, i) => i) });
  },
  selectOddPages: () => {
    set({ selectedPageIndices: Array.from({ length: get().pages.length }, (_, i) => i).filter(i => (i + 1) % 2 !== 0) });
  },
  selectEvenPages: () => {
    set({ selectedPageIndices: Array.from({ length: get().pages.length }, (_, i) => i).filter(i => (i + 1) % 2 === 0) });
  },
  clearPageSelection: () => set({ selectedPageIndices: [] }),

  batchRotateSelected: (angleDelta) => {
    const { pages, selectedPageIndices } = get();
    if (selectedPageIndices.length === 0) return;
    get().pushHistory();
    const newPages = pages.map((p, idx) => {
      if (selectedPageIndices.includes(idx)) {
        return {
          ...p,
          rotation: ((p.rotation + angleDelta) % 360 + 360) % 360,
        };
      }
      return p;
    });
    set({ pages: newPages });
  },

  batchDeleteSelected: () => {
    const { pages, selectedPageIndices, currentPageIndex } = get();
    if (selectedPageIndices.length === 0 || selectedPageIndices.length >= pages.length) return;
    get().pushHistory();
    const newPages = pages.filter((_, idx) => !selectedPageIndices.includes(idx));
    const nextIndex = Math.min(currentPageIndex, newPages.length - 1);
    set({ pages: newPages, selectedPageIndices: [], currentPageIndex: nextIndex });
  },

  batchDuplicateSelected: () => {
    const { pages, selectedPageIndices } = get();
    if (selectedPageIndices.length === 0) return;
    get().pushHistory();
    const newPages: PageItem[] = [];
    for (let i = 0; i < pages.length; i++) {
      newPages.push(pages[i]);
      if (selectedPageIndices.includes(i)) {
        const target = pages[i];
        newPages.push({
          ...target,
          id: `${target.sourceDocId}_p${target.sourcePageIndex}_dup_${Date.now()}_${i}`,
        });
      }
    }
    set({ pages: newPages, selectedPageIndices: [] });
  },

  setActiveTool: (tool) => {
    set({ activeTool: tool, selectedAnnotationId: null, selectedAnnotationIds: [] });
  },

  setAnnotationSubTool: (subTool) => {
    set({ annotationSubTool: subTool });
  },

  setStrokeColor: (color) => {
    get().addRecentColor(color);
    set({ strokeColor: color });
  },
  setFillColor: (color) => set({ fillColor: color }),
  setStrokeWidth: (width) => set({ strokeWidth: width }),
  setLineStyle: (style) => set({ lineStyle: style }),
  setArrowHeadStyle: (style) => set({ arrowHeadStyle: style }),
  setFontSize: (size) => set({ fontSize: size }),
  setOpacity: (opacity) => set({ opacity }),
  setTextAlign: (align) => set({ textAlign: align }),
  addRecentColor: (color) => {
    if (!color || color === 'transparent') return;
    const { recentColors } = get();
    const filtered = recentColors.filter((c) => c.toLowerCase() !== color.toLowerCase());
    set({ recentColors: [color, ...filtered].slice(0, 8) });
  },
  setSnapToGrid: (snap) => set({ snapToGrid: snap }),
  setTouchMode: (mode) => set({ touchMode: mode }),
  setFlattenAnnotationsOnExport: (flatten) => set({ flattenAnnotationsOnExport: flatten }),
  setUnsupportedAnnotations: (annos) => set({ unsupportedAnnotations: annos }),

  // Page Operations
  rotatePage: (index, angleDelta) => {
    get().pushHistory();
    const { pages } = get();
    if (!pages[index]) return;
    const newPages = [...pages];
    const newAngle = ((newPages[index].rotation + angleDelta) % 360 + 360) % 360;
    newPages[index] = { ...newPages[index], rotation: newAngle };
    set({ pages: newPages });
  },

  rotateAllPages: (angleDelta) => {
    get().pushHistory();
    const { pages } = get();
    const newPages = pages.map(p => ({
      ...p,
      rotation: ((p.rotation + angleDelta) % 360 + 360) % 360,
    }));
    set({ pages: newPages });
  },

  deletePage: (index) => {
    const { pages, currentPageIndex } = get();
    if (pages.length <= 1) return; // Keep at least one page
    get().pushHistory();
    const newPages = pages.filter((_, i) => i !== index);
    const nextIndex = Math.min(currentPageIndex, newPages.length - 1);
    set({ pages: newPages, currentPageIndex: nextIndex });
  },

  duplicatePage: (index) => {
    const { pages } = get();
    if (!pages[index]) return;
    get().pushHistory();
    const target = pages[index];
    const cloned: PageItem = {
      ...target,
      id: `${target.sourceDocId}_p${target.sourcePageIndex}_dup_${Date.now()}`,
    };
    const newPages = [...pages.slice(0, index + 1), cloned, ...pages.slice(index + 1)];
    set({ pages: newPages, currentPageIndex: index + 1 });
  },

  reorderPages: (fromIndex, toIndex) => {
    const { pages, currentPageIndex } = get();
    if (fromIndex === toIndex || !pages[fromIndex] || !pages[toIndex]) return;
    get().pushHistory();
    const newPages = [...pages];
    const [moved] = newPages.splice(fromIndex, 1);
    newPages.splice(toIndex, 0, moved);

    let nextCurrent = currentPageIndex;
    if (currentPageIndex === fromIndex) {
      nextCurrent = toIndex;
    } else if (fromIndex < currentPageIndex && toIndex >= currentPageIndex) {
      nextCurrent -= 1;
    } else if (fromIndex > currentPageIndex && toIndex <= currentPageIndex) {
      nextCurrent += 1;
    }

    set({ pages: newPages, currentPageIndex: nextCurrent });
  },

  reorderBatchPages: (indices, targetIndex) => {
    const { pages, currentPageIndex } = get();
    if (!indices.length || targetIndex < 0 || targetIndex >= pages.length) return;
    const sortedIndices = [...new Set(indices)].sort((a, b) => a - b);
    get().pushHistory();
    const movingPages = sortedIndices.map((i) => pages[i]);
    const targetPage = pages[targetIndex];
    const remainingPages = pages.filter((_, i) => !sortedIndices.includes(i));

    let insertAt = remainingPages.indexOf(targetPage);
    if (insertAt === -1) {
      insertAt = targetIndex > sortedIndices[sortedIndices.length - 1] ? remainingPages.length : 0;
    }

    remainingPages.splice(insertAt, 0, ...movingPages);

    const curPage = pages[currentPageIndex];
    const newCurIdx = remainingPages.indexOf(curPage);
    const newSelected = movingPages.map((p) => remainingPages.indexOf(p));

    set({
      pages: remainingPages,
      currentPageIndex: newCurIdx !== -1 ? newCurIdx : 0,
      selectedPageIndices: newSelected,
    });
  },

  reversePages: () => {
    const { pages, currentPageIndex, annotations, redactions, selectedPageIndices } = get();
    if (pages.length < 2) return;
    get().pushHistory();
    const len = pages.length;
    const reversed = [...pages].reverse();
    const nextAnnotations: Record<number, Annotation[]> = {};
    for (const [k, list] of Object.entries(annotations)) {
      const idx = Number(k);
      if (idx >= 0 && idx < len) {
        const newIdx = len - 1 - idx;
        nextAnnotations[newIdx] = (list || []).map((a) => ({ ...a, pageIndex: newIdx }));
      }
    }
    const nextRedactions: Record<number, { id: string; x: number; y: number; width: number; height: number; color?: string }[]> = {};
    for (const [k, list] of Object.entries(redactions)) {
      const idx = Number(k);
      if (idx >= 0 && idx < len) {
        nextRedactions[len - 1 - idx] = list || [];
      }
    }
    set({
      pages: reversed,
      annotations: nextAnnotations,
      redactions: nextRedactions,
      currentPageIndex: len - 1 - currentPageIndex,
      selectedPageIndices: selectedPageIndices.map((idx) => len - 1 - idx),
    });
  },

  insertBlankPage: async (afterIndex, preset = 'match') => {
    const { pages, sourceDocs, currentPageIndex, annotations, redactions } = get();
    const { createBlankPdfPageBytes, resolveBlankPageDimensions } = await import('../services/pageAnalysisService');
    const targetAfter = afterIndex !== undefined ? afterIndex : currentPageIndex;
    const insertAt = pages.length === 0 ? 0 : Math.max(0, Math.min(pages.length, targetAfter + 1));
    const refPage = pages[targetAfter] || pages[currentPageIndex] || pages[0];
    const dims = await resolveBlankPageDimensions(preset, sourceDocs, refPage);
    const blankBytes = await createBlankPdfPageBytes(dims.width, dims.height);

    get().pushHistory();
    const latest = get();
    const docId = `blank_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const newPage: PageItem = {
      id: `${docId}_p0`,
      sourceDocId: docId,
      sourcePageIndex: 0,
      rotation: 0,
    };

    const nextPages = [
      ...latest.pages.slice(0, insertAt),
      newPage,
      ...latest.pages.slice(insertAt),
    ];

    const shiftedAnnotations: Record<number, Annotation[]> = {};
    for (const [k, list] of Object.entries(latest.annotations)) {
      const idx = Number(k);
      const nextIdx = idx >= insertAt ? idx + 1 : idx;
      shiftedAnnotations[nextIdx] = (list || []).map((a) => ({ ...a, pageIndex: nextIdx }));
    }

    const shiftedRedactions: Record<number, { id: string; x: number; y: number; width: number; height: number; color?: string }[]> = {};
    for (const [k, list] of Object.entries(latest.redactions)) {
      const idx = Number(k);
      shiftedRedactions[idx >= insertAt ? idx + 1 : idx] = list || [];
    }

    set({
      sourceDocs: { ...latest.sourceDocs, [docId]: blankBytes },
      pages: nextPages,
      annotations: shiftedAnnotations,
      redactions: shiftedRedactions,
      currentPageIndex: insertAt,
      selectedPageIndices: [],
    });
  },

  setPageCrop: (index, crop) => {
    get().pushHistory();
    const { pages } = get();
    if (!pages[index]) return;
    const newPages = [...pages];
    newPages[index] = { ...newPages[index], crop };
    set({ pages: newPages });
  },

  setCropAllPages: (crop) => {
    get().pushHistory();
    const { pages } = get();
    const newPages = pages.map(p => ({ ...p, crop }));
    set({ pages: newPages });
  },

  // Annotation Operations
  addAnnotation: (anno) => {
    get().pushHistory();
    const id = 'anno_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7);
    const newAnnotation: Annotation = { ...anno, id };
    const { annotations } = get();
    const pageAnnos = annotations[anno.pageIndex] || [];
    set({
      annotations: {
        ...annotations,
        [anno.pageIndex]: [...pageAnnos, newAnnotation],
      },
      selectedAnnotationId: id,
      selectedAnnotationIds: [id],
    });
  },

  updateAnnotation: (id, updates) => {
    const { annotations } = get();
    let updated = false;
    const newAnnotations: Record<number, Annotation[]> = {};

    for (const [pageKey, list] of Object.entries(annotations)) {
      const pIdx = Number(pageKey);
      newAnnotations[pIdx] = list.map(item => {
        if (item.id === id) {
          updated = true;
          return { ...item, ...updates };
        }
        return item;
      });
    }

    if (updated) {
      set({ annotations: newAnnotations });
    }
  },

  deleteAnnotation: (id) => {
    get().pushHistory();
    const { annotations, selectedAnnotationIds } = get();
    const newAnnotations: Record<number, Annotation[]> = {};

    for (const [pageKey, list] of Object.entries(annotations)) {
      const pIdx = Number(pageKey);
      newAnnotations[pIdx] = list.filter(item => item.id !== id);
    }

    const nextSelected = selectedAnnotationIds.filter(selId => selId !== id);
    set({
      annotations: newAnnotations,
      selectedAnnotationId: nextSelected[0] || null,
      selectedAnnotationIds: nextSelected,
    });
  },

  selectAnnotation: (id) => {
    set({
      selectedAnnotationId: id,
      selectedAnnotationIds: id ? [id] : [],
    });
  },

  selectAnnotations: (ids) => {
    set({
      selectedAnnotationIds: ids,
      selectedAnnotationId: ids[0] || null,
    });
  },

  toggleAnnotationSelection: (id, multi = false) => {
    const { selectedAnnotationIds } = get();
    if (!multi) {
      set({
        selectedAnnotationId: id,
        selectedAnnotationIds: [id],
      });
      return;
    }
    const exists = selectedAnnotationIds.includes(id);
    const next = exists
      ? selectedAnnotationIds.filter(item => item !== id)
      : [...selectedAnnotationIds, id];
    set({
      selectedAnnotationIds: next,
      selectedAnnotationId: next[0] || null,
    });
  },

  clearAnnotationSelection: () => {
    set({
      selectedAnnotationId: null,
      selectedAnnotationIds: [],
    });
  },

  duplicateSelectedAnnotations: () => {
    const { annotations, selectedAnnotationIds } = get();
    if (selectedAnnotationIds.length === 0) return;
    get().pushHistory();

    const newAnnotations: Record<number, Annotation[]> = { ...annotations };
    const newlyCreatedIds: string[] = [];

    for (const [pageKey, list] of Object.entries(annotations)) {
      const pIdx = Number(pageKey);
      const pageList = [...list];
      for (const item of list) {
        if (selectedAnnotationIds.includes(item.id)) {
          const newId = 'anno_dup_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7);
          newlyCreatedIds.push(newId);
          pageList.push({
            ...item,
            id: newId,
            x: Math.min(0.95, item.x + 0.02),
            y: Math.min(0.95, item.y + 0.02),
            pdfX: item.pdfX !== undefined ? item.pdfX + 10 : undefined,
            pdfY: item.pdfY !== undefined ? item.pdfY - 10 : undefined,
          });
        }
      }
      newAnnotations[pIdx] = pageList;
    }

    set({
      annotations: newAnnotations,
      selectedAnnotationIds: newlyCreatedIds,
      selectedAnnotationId: newlyCreatedIds[0] || null,
    });
  },

  copySelectedAnnotations: () => {
    const { annotations, selectedAnnotationIds } = get();
    const clipboard: Annotation[] = [];
    for (const list of Object.values(annotations)) {
      for (const item of list) {
        if (selectedAnnotationIds.includes(item.id)) {
          clipboard.push(JSON.parse(JSON.stringify(item)));
        }
      }
    }
    set({ clipboardAnnotations: clipboard });
  },

  pasteAnnotations: (targetPageIndex) => {
    const { clipboardAnnotations, annotations, currentPageIndex } = get();
    if (clipboardAnnotations.length === 0) return;
    get().pushHistory();

    const pIdx = targetPageIndex !== undefined ? targetPageIndex : currentPageIndex;
    const currentList = annotations[pIdx] || [];
    const newlyCreatedIds: string[] = [];
    const pasted: Annotation[] = clipboardAnnotations.map(item => {
      const newId = 'anno_paste_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7);
      newlyCreatedIds.push(newId);
      return {
        ...item,
        id: newId,
        pageIndex: pIdx,
        x: Math.min(0.95, item.x + 0.02),
        y: Math.min(0.95, item.y + 0.02),
        pdfX: item.pdfX !== undefined ? item.pdfX + 10 : undefined,
        pdfY: item.pdfY !== undefined ? item.pdfY - 10 : undefined,
      };
    });

    set({
      annotations: {
        ...annotations,
        [pIdx]: [...currentList, ...pasted],
      },
      selectedAnnotationIds: newlyCreatedIds,
      selectedAnnotationId: newlyCreatedIds[0] || null,
    });
  },

  deleteSelectedAnnotations: () => {
    const { annotations, selectedAnnotationIds } = get();
    if (selectedAnnotationIds.length === 0) return;
    get().pushHistory();

    const newAnnotations: Record<number, Annotation[]> = {};
    for (const [pageKey, list] of Object.entries(annotations)) {
      const pIdx = Number(pageKey);
      newAnnotations[pIdx] = list.filter(item => !selectedAnnotationIds.includes(item.id));
    }

    set({
      annotations: newAnnotations,
      selectedAnnotationId: null,
      selectedAnnotationIds: [],
    });
  },

  nudgeSelectedAnnotations: (dx, dy) => {
    const { annotations, selectedAnnotationIds } = get();
    if (selectedAnnotationIds.length === 0) return;

    const newAnnotations: Record<number, Annotation[]> = {};
    for (const [pageKey, list] of Object.entries(annotations)) {
      const pIdx = Number(pageKey);
      newAnnotations[pIdx] = list.map(item => {
        if (selectedAnnotationIds.includes(item.id) && !item.isLocked) {
          return {
            ...item,
            x: Math.max(0, Math.min(0.98, item.x + dx)),
            y: Math.max(0, Math.min(0.98, item.y + dy)),
          };
        }
        return item;
      });
    }

    set({ annotations: newAnnotations });
  },

  bringForward: (id) => {
    get().pushHistory();
    const { annotations } = get();
    const newAnnotations: Record<number, Annotation[]> = {};
    for (const [pageKey, list] of Object.entries(annotations)) {
      const pIdx = Number(pageKey);
      const idx = list.findIndex(a => a.id === id);
      if (idx !== -1 && idx < list.length - 1) {
        const copy = [...list];
        const [item] = copy.splice(idx, 1);
        copy.splice(idx + 1, 0, item);
        newAnnotations[pIdx] = copy;
      } else {
        newAnnotations[pIdx] = list;
      }
    }
    set({ annotations: newAnnotations });
  },

  sendBackward: (id) => {
    get().pushHistory();
    const { annotations } = get();
    const newAnnotations: Record<number, Annotation[]> = {};
    for (const [pageKey, list] of Object.entries(annotations)) {
      const pIdx = Number(pageKey);
      const idx = list.findIndex(a => a.id === id);
      if (idx > 0) {
        const copy = [...list];
        const [item] = copy.splice(idx, 1);
        copy.splice(idx - 1, 0, item);
        newAnnotations[pIdx] = copy;
      } else {
        newAnnotations[pIdx] = list;
      }
    }
    set({ annotations: newAnnotations });
  },

  bringToFront: (id) => {
    get().pushHistory();
    const { annotations } = get();
    const newAnnotations: Record<number, Annotation[]> = {};
    for (const [pageKey, list] of Object.entries(annotations)) {
      const pIdx = Number(pageKey);
      const idx = list.findIndex(a => a.id === id);
      if (idx !== -1 && idx < list.length - 1) {
        const copy = [...list];
        const [item] = copy.splice(idx, 1);
        copy.push(item);
        newAnnotations[pIdx] = copy;
      } else {
        newAnnotations[pIdx] = list;
      }
    }
    set({ annotations: newAnnotations });
  },

  sendToBack: (id) => {
    get().pushHistory();
    const { annotations } = get();
    const newAnnotations: Record<number, Annotation[]> = {};
    for (const [pageKey, list] of Object.entries(annotations)) {
      const pIdx = Number(pageKey);
      const idx = list.findIndex(a => a.id === id);
      if (idx > 0) {
        const copy = [...list];
        const [item] = copy.splice(idx, 1);
        copy.unshift(item);
        newAnnotations[pIdx] = copy;
      } else {
        newAnnotations[pIdx] = list;
      }
    }
    set({ annotations: newAnnotations });
  },

  toggleLockAnnotation: (id) => {
    get().pushHistory();
    const { annotations } = get();
    const newAnnotations: Record<number, Annotation[]> = {};
    for (const [pageKey, list] of Object.entries(annotations)) {
      const pIdx = Number(pageKey);
      newAnnotations[pIdx] = list.map(item =>
        item.id === id ? { ...item, isLocked: !item.isLocked } : item
      );
    }
    set({ annotations: newAnnotations });
  },

  // Redaction Operations
  addRedaction: (pageIndex, box) => {
    get().pushHistory();
    const id = 'redact_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7);
    const { redactions, redactColor } = get();
    const list = redactions[pageIndex] || [];
    set({
      redactions: {
        ...redactions,
        [pageIndex]: [...list, { ...box, color: box.color || redactColor, id }],
      },
    });
  },

  replacePageWithSource: (targetIndex, docId, bytes, replacementPages) => {
    get().pushHistory();
    const { pages, sourceDocs } = get();
    if (targetIndex < 0 || targetIndex >= pages.length || replacementPages.length === 0) return;
    const nextPages = [
      ...pages.slice(0, targetIndex),
      ...replacementPages,
      ...pages.slice(targetIndex + 1),
    ];
    set({
      sourceDocs: { ...sourceDocs, [docId]: bytes },
      pages: nextPages,
      selectedPageIndices: [],
    });
  },

  updateRedaction: (pageIndex, id, updates) => {
    const { redactions } = get();
    const list = redactions[pageIndex] || [];
    set({
      redactions: {
        ...redactions,
        [pageIndex]: list.map(item => item.id === id ? { ...item, ...updates } : item),
      },
    });
  },

  removeRedaction: (pageIndex, id) => {
    get().pushHistory();
    const { redactions } = get();
    const list = redactions[pageIndex] || [];
    set({
      redactions: {
        ...redactions,
        [pageIndex]: list.filter(item => item.id !== id),
      },
    });
  },

  clearRedactions: (pageIndex) => {
    get().pushHistory();
    const { redactions } = get();
    if (pageIndex !== undefined) {
      set({
        redactions: { ...redactions, [pageIndex]: [] },
      });
    } else {
      set({ redactions: {} });
    }
  },

  // Signatures
  saveSignature: (dataUrl) => {
    const { savedSignatures } = get();
    if (!savedSignatures.includes(dataUrl)) {
      const next = [...savedSignatures, dataUrl];
      set({ savedSignatures: next });
      void import('../services/autosave').then((m) => m.persistSavedSignatures(next));
    }
  },
  deleteSavedSignature: (dataUrl) => {
    const { savedSignatures } = get();
    const next = savedSignatures.filter((s) => s !== dataUrl);
    set({ savedSignatures: next });
    void import('../services/autosave').then((m) => m.persistSavedSignatures(next));
  },
  setPendingSignature: (dataUrl) => {
    set({ pendingSignature: dataUrl });
  },

  // Config updates
  updateWatermark: (updates) => {
    set({ watermark: { ...get().watermark, ...updates } });
  },

  updatePageNumbers: (updates) => {
    set({ pageNumbers: { ...get().pageNumbers, ...updates } });
  },

  setCompressionPreset: (preset) => {
    set({ compressionPreset: preset });
  },

  setCompressionResult: (result) => {
    set({ compressionResult: result });
  },

  setPasswordRequired: (required) => {
    set({ passwordRequired: required });
  },

  setPasswordError: (err) => {
    set({ passwordError: err });
  },

  // Undo / Redo
  pushHistory: () => {
    const { pages, annotations, historyPast, isLargeDocument } = get();
    const clone = <T,>(val: T): T =>
      typeof structuredClone === 'function' ? structuredClone(val) : JSON.parse(JSON.stringify(val));
    const snapshot: HistoryState = {
      pages: clone(pages),
      annotations: clone(annotations),
    };
    const maxHistory = isLargeDocument ? 15 : 35;
    set({
      historyPast: [...historyPast.slice(-maxHistory), snapshot],
      historyFuture: [],
    });
  },

  undo: () => {
    const { historyPast, historyFuture, pages, annotations, isLargeDocument } = get();
    if (historyPast.length === 0) return;

    const clone = <T,>(val: T): T =>
      typeof structuredClone === 'function' ? structuredClone(val) : JSON.parse(JSON.stringify(val));
    const previous = historyPast[historyPast.length - 1];
    const currentSnapshot: HistoryState = {
      pages: clone(pages),
      annotations: clone(annotations),
    };
    const maxHistory = isLargeDocument ? 15 : 35;

    set({
      pages: previous.pages,
      annotations: previous.annotations,
      historyPast: historyPast.slice(0, -1),
      historyFuture: [currentSnapshot, ...historyFuture].slice(0, maxHistory),
    });
  },

  redo: () => {
    const { historyPast, historyFuture, pages, annotations, isLargeDocument } = get();
    if (historyFuture.length === 0) return;

    const clone = <T,>(val: T): T =>
      typeof structuredClone === 'function' ? structuredClone(val) : JSON.parse(JSON.stringify(val));
    const next = historyFuture[0];
    const currentSnapshot: HistoryState = {
      pages: clone(pages),
      annotations: clone(annotations),
    };
    const maxHistory = isLargeDocument ? 15 : 35;

    set({
      pages: next.pages,
      annotations: next.annotations,
      historyPast: [...historyPast, currentSnapshot],
      historyFuture: historyFuture.slice(1),
    });
  },

  setLoading: (isLoading, msg) => {
    set({ isLoading, loadingMessage: msg || 'Reading your pages.' });
  },

  setIsExporting: (isExporting) => {
    set({ isExporting });
  },

  setExportSuccess: (exportSuccess) => {
    set({ exportSuccess });
  },

  setError: (msg) => {
    set({ errorMessage: msg, isLoading: false });
  },

  resetEditor: () => {
    set({
      fileName: '',
      pdfBytes: null,
      sourceDocs: {},
      pages: [],
      currentPageIndex: 0,
      selectedPageIndices: [],
      viewMode: 'continuous',
      annotations: {},
      redactions: {},
  redactTouchMode: 'draw',
  setRedactTouchMode: (mode) => set({ redactTouchMode: mode }),
  redactColor: '#000000',
  setRedactColor: (color) => set({ redactColor: color }),
      formFieldValues: {},
      formFieldsByPage: {},
      historyPast: [],
      historyFuture: [],
      isLoading: false,
      errorMessage: null,
      exportSuccess: false,
      isGridOrganizerOpen: false,
      isSearchOpen: false,
      searchQuery: '',
      searchMatches: [],
      currentSearchMatchIndex: -1,
    });
  },
}));

if (typeof window !== 'undefined' && typeof indexedDB !== 'undefined') {
  void import('../services/autosave')
    .then((m) => m.loadSavedSignatures())
    .then((stored) => {
      if (stored.length > 0) {
        const current = useEditorStore.getState().savedSignatures;
        const merged = Array.from(new Set([...current, ...stored]));
        if (merged.length !== current.length) {
          useEditorStore.setState({ savedSignatures: merged });
        }
      }
    })
    .catch(() => {});
}
