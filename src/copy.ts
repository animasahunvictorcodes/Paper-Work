/**
 * Centralized microcopy for Paper Work.
 * Voice: Dry, confident, a little cheeky. Plain English.
 * Serious tone when handling errors, security, redactions, legal, and destructive actions.
 * No emojis anywhere.
 */

export const copy = {
  brand: {
    name: 'Paper Work',
    tagline: 'PDF tools that mind their own business.',
    subheading: 'Everything runs directly in your browser. No accounts, no uploads, no servers seeing your documents.',
    footerNote: 'Your files stay in your browser. We never see them.',
  },

  badges: {
    staysOnDevice: 'Stays on your device',
    noAccount: 'No account needed',
    worksOffline: 'Works offline',
    noWatermarks: 'No watermarks',
    noLimits: 'No daily limits',
  },

  dropzone: {
    idle: 'Drop a PDF here, or click to choose one. It never leaves your device.',
    dragOver: 'Release to open. Still completely private.',
    multiIdle: 'Drop one or more PDFs here, or click to browse.',
    imageIdle: 'Drop JPG, PNG, or WebP images here to turn them into a PDF.',
  },

  loading: [
    'Reading your pages.',
    'Counting every page.',
    'Almost there.',
    'Still going. Big file.',
  ],

  exportDone: 'Done. Your PDF is ready.',
  exporting: 'Building your PDF...',

  emptyPageSelection: 'Pick a page first. I can\'t read minds.',

  organize: {
    rotateLeft: 'Rotate left',
    rotateRight: 'Rotate right',
    deletePage: 'Delete page',
    duplicatePage: 'Duplicate page',
    extractPage: 'Extract page',
    cropPage: 'Crop page',
    splitRange: 'Split by range',
    splitAll: 'Split every page',
    mergePrompt: 'Add more PDFs to combine with this document.',
    mergeDone: 'Merged. They\'re one file now.',
    reorderHint: 'Drag thumbnails to reorder pages.',
  },

  crop: {
    instruction: 'Drag handles to set the crop box.',
    applyCurrent: 'Apply to this page',
    applyAll: 'Apply to all pages',
    reset: 'Reset crop',
  },

  annotate: {
    freehand: 'Draw',
    highlighter: 'Highlight',
    text: 'Add text',
    rectangle: 'Rectangle',
    line: 'Line',
    arrow: 'Arrow',
    image: 'Insert image',
    color: 'Color',
    strokeWidth: 'Thickness',
    fontSize: 'Size',
    undo: 'Undo (Ctrl+Z)',
    redo: 'Redo (Ctrl+Y)',
    deleteSelected: 'Delete (Del)',
  },

  formsAndSignatures: {
    title: 'Sign & Fill',
    signaturePanel: 'Sign here. No pen, no printer.',
    drawTab: 'Draw',
    typeTab: 'Type',
    uploadTab: 'Upload',
    clearSignature: 'Clear',
    saveSignature: 'Save signature',
    savedSignatures: 'Saved signatures',
    placeSignature: 'Place on page',
    addDate: 'Add today\'s date',
    addInitials: 'Add initials',
    formFieldsFound: 'AcroForm fields detected. Click any field to fill it directly.',
    noFormFields: 'No interactive form fields found in this PDF. You can still add text and signatures manually.',
  },

  textEdit: {
    title: 'Edit existing text',
    hint: 'Click text in the document to edit it.',
    disclaimer: 'Note: Edited text is overlaid to match font size and color. Original fonts may not match with 100% precision.',
    placeholder: 'New text...',
  },

  stampsAndMarks: {
    watermarkTitle: 'Watermark',
    watermarkTextPrompt: 'Watermark text',
    opacity: 'Opacity',
    rotation: 'Rotation',
    pageNumbersTitle: 'Page numbers',
    formatStandard: 'Page 1',
    formatOfTotal: 'Page 1 of {total}',
    formatSimple: '1 / {total}',
    position: 'Position',
    startAt: 'Start numbering at',
    previewNote: 'Live preview enabled.',
  },

  rename: {
    title: 'Rename document',
    inputLabel: 'Document name',
    previewLabel: 'Will save as',
    saveButton: 'Save name',
    cancelButton: 'Cancel',
    invalidChars: 'Removed illegal characters from file name.',
    emptyWarning: 'File name cannot be empty.',
  },

  shareIn: {
    receivedSingle: 'Received 1 file from share. Opening document now.',
    receivedMultiple: (count: number) => `Received ${count} files from share. Opening in editor.`,
    promptMerge: 'Multiple PDFs received. Combine them into one document?',
    unsupportedType: 'Shared file format not supported. Please share PDFs or images.',
  },

  install: {
    androidPrompt: 'Install Paper Work for instant offline access directly from your home screen.',
    iosStep1: 'Tap the Share icon in Safari’s navigation bar.',
    iosStep2: 'Scroll down and select "Add to Home Screen".',
    installedSuccess: 'Installed. Paper Work now runs directly from your home screen.',
  },

  redact: {
    title: 'True Redaction',
    seriousNotice: 'Pages containing redactions will be converted to flat images on export. The redacted text is permanently removed and cannot be searched, selected, or recovered.',
    seriousConfirmTitle: 'Confirm Permanent Redaction',
    seriousConfirmBody: 'What will happen: All marked content will be completely removed from the PDF stream. Why: Redactions are irreversible to ensure confidentiality. What to do: Review your markings carefully before exporting.',
    drawHint: 'Draw black boxes over any sensitive numbers, names, or sections.',
    clearRedactions: 'Remove redactions',
  },

  compress: {
    title: 'Compress PDF',
    presetLight: 'Light (best quality, removes unneeded metadata)',
    presetBalanced: 'Balanced (recompresses images, good for sharing)',
    presetStrong: 'Strong (maximum compression; may rasterize dense pages)',
    strongWarning: 'Strong mode rasterizes pages. Text will become non-selectable.',
    result: (originalMb: string, newMb: string, pct: number) =>
      `Went from ${originalMb} MB to ${newMb} MB (${pct}% saved). Your inbox will be pleased.`,
    noReduction: 'This PDF is already tightly compressed. No further reduction possible without ruining quality.',
  },

  convert: {
    imageToPdf: 'Images to PDF',
    pdfToImage: 'PDF to images',
    fitImage: 'Fit page to image',
    a4: 'A4 format',
    letter: 'US Letter format',
    margins: 'Margins',
    dpiHigh: 'High resolution (300 DPI)',
    dpiStandard: 'Standard resolution (150 DPI)',
    dpiScreen: 'Screen resolution (72 DPI)',
    downloadZip: 'Download all pages as ZIP',
    downloadSingle: 'Download current page',
  },

  unlock: {
    prompt: 'This one\'s locked. Enter the password to continue.',
    placeholder: 'PDF password',
    button: 'Unlock PDF',
    wrongPassword: 'That password didn\'t work. Check it and try again.',
    unsupported: 'This PDF uses an unsupported encryption format.',
    unlockedSuccess: 'PDF unlocked. You can now edit and export an unprotected copy.',
  },

  offline: {
    notice: 'You\'re offline. Everything still works. That\'s the point.',
    onlineAgain: 'Back online. Not that it matters to your documents.',
  },

  clearData: {
    button: 'Clear local data',
    confirmation: 'This removes your saved session and cached documents from this browser. This can\'t be undone. Are you sure?',
    success: 'Local workspace cleared.',
  },

  restoreSession: {
    prompt: 'Found your previous unsaved work.',
    restoreButton: 'Restore previous session',
    discardButton: 'Start fresh',
  },

  errors: {
    fileError: 'What happened: Unable to open file. Why: The document appears damaged or incomplete. What to do: Choose a valid PDF or verify the file source.',
    largeFileNotice: 'What happened: Large file loaded (over 50 MB). Why: Extensive vector data requires higher memory. What to do: Processing continues locally in background.',
    generic: 'What happened: Operation could not complete. Why: An unexpected error occurred in the local worker. What to do: Undo your last action or try saving again.',
    unsupportedImage: 'What happened: Unsupported image type. Why: Only standard web graphics are recognized. What to do: Please select JPG, PNG, or WebP files.',
  },

  notFound: {
    title: '404 - Not Found',
    message: 'This page wandered off. Here\'s where you probably wanted to go.',
    openEditor: 'Open the Editor',
    popularTools: 'Popular Tools',
  },
};

export const verifiedPdfFacts: string[] = [
  'PDF stands for Portable Document Format.',
  'PDF became an open ISO standard (ISO 32000-1) in 2008.',
  'The PDF 1.0 specification was released by Adobe in 1993.',
  'PDF was born out of John Warnock\'s 1991 paper "The Camelot Project".',
  'PostScript is the page-description language that preceded and shaped PDF.',
  'A standard PDF coordinate system places origin (0, 0) at the bottom-left corner of the page.',
  'PDF/A is the ISO-standardized version designed specifically for long-term digital preservation.',
  'PDF documents use an xref (cross-reference) table to quickly locate objects without parsing the whole file.',
];

export const clipToolTips: Record<string, { tip: string; targetId?: string }> = {
  organize: { tip: 'Drag thumbnails to reorder pages, or click Split to extract specific ranges.', targetId: 'organize-tools' },
  annotate: { tip: 'Draw, highlight, add text notes, and insert shapes onto any page.', targetId: 'annotate-subtools' },
  sign: { tip: 'Draw or type your signature once, then stamp it wherever needed.', targetId: 'sign-panel' },
  'edit-text': { tip: 'Click any detected text line to edit words directly in-place.', targetId: 'text-edit-canvas' },
  crop: { tip: 'Adjust the bounding box to trim margins on one page or all pages.', targetId: 'crop-controls' },
  watermark: { tip: 'Stamp custom text or image watermarks at your preferred angle and opacity.', targetId: 'watermark-panel' },
  'page-numbers': { tip: 'Insert clean page numbers with custom offset and formatting.', targetId: 'page-numbers-panel' },
  redact: { tip: 'Cover sensitive information. Redacted pages are permanently rasterized.', targetId: 'redact-panel' },
  compress: { tip: 'Select a compression preset to shrink file size for easy sharing.', targetId: 'compress-panel' },
  convert: { tip: 'Turn your PDF pages into images or convert photos into a single PDF.', targetId: 'convert-panel' },
};

export const explainDescriptions: Record<string, string> = {
  'nav-tools': 'Browse and launch any of the 14 standalone PDF tools.',
  'nav-how-it-works': 'Read about our 3-step client-side processing pipeline.',
  'nav-security': 'Learn how our zero-network, local WebAssembly sandbox operates.',
  'theme-toggle': 'Switch between light and dark visual themes.',
  'quick-actions-btn': 'Open the keyboard-driven quick actions command palette (Ctrl+K).',
  'clip-mascot': 'Resident companion Clip: tap for quick tools, right-click or hold for menu.',
  'open-editor-btn': 'Launch the full studio editor to organize, edit, annotate, and export.',
  'try-sample-btn': 'Generate and open a private sample contract in the editor.',
  'page-thumbnails': 'Scroll through all document pages. Drag to reorder, click to jump.',
  'zoom-controls': 'Zoom in or out on the current page canvas.',
  'export-btn': 'Compile and download your final PDF. Processed entirely on your device.',
  'undo-btn': 'Undo the most recent document modification (Ctrl+Z).',
  'redo-btn': 'Redo the most recent undone modification (Ctrl+Y).',
};

export interface ClipCopyEntry {
  id: string;
  text: string;
  serious?: boolean;
}

export const clipCopy = {
  contextLabels: {
    homeHero: { id: 'clip.ctx.home_hero', text: 'Home, overview' },
    homeTools: { id: 'clip.ctx.home_tools', text: 'Home, tools' },
    homeHowItWorks: { id: 'clip.ctx.home_how', text: 'Home, how it works' },
    homeWhatYouGet: { id: 'clip.ctx.home_features', text: 'Home, features' },
    homeTradeOffs: { id: 'clip.ctx.home_tradeoffs', text: 'Home, honest limits', serious: true },
    homeMeetClip: { id: 'clip.ctx.home_meet_clip', text: 'Home, meet Clip' },
    homeFaq: { id: 'clip.ctx.home_faq', text: 'Home, FAQ' },
    homeFinalCta: { id: 'clip.ctx.home_cta', text: 'Home, open editor' },
    toolPagePrefix: { id: 'clip.ctx.tool_page', text: 'Tool' },
    editorEmpty: { id: 'clip.ctx.editor_empty', text: 'Editor, no file open' },
    editorLocked: { id: 'clip.ctx.editor_locked', text: 'Password required', serious: true },
    editorRedact: { id: 'clip.ctx.editor_redact', text: 'Redaction mode', serious: true },
    editorExporting: { id: 'clip.ctx.editor_exporting', text: 'Exporting PDF' },
    editorExportDone: { id: 'clip.ctx.editor_export_done', text: 'Export ready' },
    editorError: { id: 'clip.ctx.editor_error', text: 'Action paused', serious: true },
    editorOffline: { id: 'clip.ctx.editor_offline', text: 'Offline, local tools ready' },
    privacy: { id: 'clip.ctx.privacy', text: 'Privacy policy', serious: true },
    securityModel: { id: 'clip.ctx.security_model', text: 'Security model', serious: true },
    terms: { id: 'clip.ctx.terms', text: 'Terms of use', serious: true },
    about: { id: 'clip.ctx.about', text: 'About Paper Work' },
    howItWorks: { id: 'clip.ctx.how_it_works', text: 'How it works' },
    faq: { id: 'clip.ctx.faq', text: 'Frequently asked questions' },
    contact: { id: 'clip.ctx.contact', text: 'Contact and support' },
    clipLab: { id: 'clip.ctx.clip_lab', text: 'Clip developer lab' },
    notFound: { id: 'clip.ctx.not_found', text: 'Page not found' },
    diagnostics: { id: 'clip.ctx.diagnostics', text: 'Device diagnostics' },
    savedSession: { id: 'clip.ctx.saved_session', text: 'Saved session found' },
  },
  remarks: {
    landingFirstHero: { id: 'clip.rmk.landing_first_hero', text: 'No uploads here. Everything stays in your browser.' },
    landingReturnHero: { id: 'clip.rmk.landing_return_hero', text: 'Back for more paperwork? Drop any file to start.' },
    landingSavedSession: { id: 'clip.rmk.landing_saved_session', text: 'Your last session is waiting.' },
    landingTools: { id: 'clip.rmk.landing_tools', text: 'Fourteen tools, zero server round-trips.' },
    landingToolsLinger: { id: 'clip.rmk.landing_tools_linger', text: "Pick one. I'll set it up." },
    landingHow: { id: 'clip.rmk.landing_how', text: 'Three steps, all inside browser memory.' },
    landingTradeOffs: { id: 'clip.rmk.landing_tradeoffs', text: 'Redaction flattens pages permanently so data cannot recover.', serious: true },
    landingCtaLinger: { id: 'clip.rmk.landing_cta_linger', text: 'Still deciding? Try the built-in sample PDF.' },
    landingCtaHesitate: { id: 'clip.rmk.landing_cta_hesitate', text: 'Need a test file first? Try the built-in sample.' },
    landingFinalCta: { id: 'clip.rmk.landing_final_cta', text: 'Ready when you are.' },
    toolHovered: { id: 'clip.rmk.tool_hovered', text: 'That tool runs locally with zero upload delay.' },
    toolPageStandard: { id: 'clip.rmk.tool_page_std', text: 'Drop a file below or try with the sample.' },
    toolPageSignHonest: { id: 'clip.rmk.tool_page_sign', text: 'A visual signature, not a certificate one.' },
    toolPageUnlockHonest: { id: 'clip.rmk.tool_page_unlock', text: 'For PDFs you have the password for.', serious: true },
    toolPageSerious: { id: 'clip.rmk.tool_page_serious', text: 'Sensitive operations process strictly inside local browser memory.', serious: true },
    editorEmpty: { id: 'clip.rmk.editor_empty', text: 'Drop a PDF or test with the sample file.' },
    editorFormFound: { id: 'clip.rmk.editor_form', text: 'Fillable fields found. Ready in Sign mode.' },
    editorScannedFound: { id: 'clip.rmk.editor_scanned', text: 'Scanned pages detected. Use Annotate or OCR.' },
    editorLargeDoc: { id: 'clip.rmk.editor_large', text: "Big file. I'll keep things light." },
    editorUndoBurst: { id: 'clip.rmk.editor_undo_burst', text: 'Rewinding a lot. Fresh start?' },
    editorZoomedOut: { id: 'clip.rmk.editor_zoom_out', text: 'Zoomed out far. Snap back to page width?' },
    editorZoomedIn: { id: 'clip.rmk.editor_zoom_in', text: 'Lost? Fit brings you back.' },
    editorTinyNudges: { id: 'clip.rmk.editor_tiny_nudges', text: 'Lots of small nudges. Zoom in for precision.' },
    editorLongUnsaved: { id: 'clip.rmk.editor_long_unsaved', text: 'Thirty minutes of unsaved changes. Export a copy?', serious: true },
    editorUnappliedSwitch: { id: 'clip.rmk.editor_unapplied_switch', text: 'Switched tools without applying changes.' },
    editorStuck: { id: 'clip.rmk.editor_stuck', text: 'Still deciding? Tap Show me to highlight the control.' },
    editorSignedPdf: { id: 'clip.rmk.editor_signed_pdf', text: 'Editing this document breaks existing digital signatures.', serious: true },
    editorManyPages: { id: 'clip.rmk.editor_many_pages', text: 'Long document. Jump straight to any page.' },
    editorOrganizeCoach: { id: 'clip.rmk.editor_organize', text: 'Drag to reorder. Long-press to select.' },
    editorPagesSelected: { id: 'clip.rmk.editor_pages_sel', text: 'Selection ready. Rotate, extract, or delete pages.' },
    editorAnnotateHighlight: { id: 'clip.rmk.editor_ann_hl', text: 'Select text on the page to highlight it.' },
    editorAnnotatePen: { id: 'clip.rmk.editor_ann_pen', text: 'Draw directly. Use two fingers to move the page.' },
    editorAnnotateShape: { id: 'clip.rmk.editor_ann_shape', text: 'Drag across the page to size your shape.' },
    editorAnnotateText: { id: 'clip.rmk.editor_ann_text', text: 'Tap anywhere on the page to place a text box.' },
    editorAnnotateMarked: { id: 'clip.rmk.editor_ann_marked', text: 'Mark placed. Undo or switch color anytime.' },
    editorSignCreate: { id: 'clip.rmk.editor_sign_create', text: 'Draw, type, or upload a signature first.' },
    editorSignPlace: { id: 'clip.rmk.editor_sign_place', text: 'Tap the page where your signature belongs.' },
    editorSignAdjust: { id: 'clip.rmk.editor_sign_adjust', text: 'Drag corners to resize. Top handle rotates.' },
    editorSignDone: { id: 'clip.rmk.editor_sign_done', text: 'Signature placed. Need a date or initials too?' },
    editorSignEmptyPad: { id: 'clip.rmk.editor_sign_empty', text: "Pad's empty." },
    editorSignOverlap: { id: 'clip.rmk.editor_sign_overlap', text: "That's covering text. Nudge it?" },
    editorEditTextCoach: { id: 'clip.rmk.editor_edit_text', text: 'Tap a line to edit it.' },
    editorEditTextNoText: { id: 'clip.rmk.editor_edit_no_text', text: 'This page may be scanned. Try Add text box.' },
    editorEditTextApplied: { id: 'clip.rmk.editor_edit_applied', text: 'Text updated. Compare before and after anytime.' },
    editorRedactCoach: { id: 'clip.rmk.editor_redact_coach', text: 'Draw boxes over what to hide. Export flattens those pages.', serious: true },
    editorCompressCoach: { id: 'clip.rmk.editor_compress', text: 'Pick a preset to shrink streams locally.' },
    editorConvertCoach: { id: 'clip.rmk.editor_convert', text: 'Export pages as images or pack photos into PDF.' },
    editorCropCoach: { id: 'clip.rmk.editor_crop', text: 'Drag handles to trim page margins.' },
    editorWatermarkCoach: { id: 'clip.rmk.editor_watermark', text: 'Set watermark text, angle, and opacity.' },
    editorPageNumbersCoach: { id: 'clip.rmk.editor_page_numbers', text: 'Choose format and corner for page numbers.' },
    editorUnlockCoach: { id: 'clip.rmk.editor_unlock', text: 'Enter the password to decrypt locally.', serious: true },
    editorFindCoach: { id: 'clip.rmk.editor_find', text: 'Type a word to highlight matches across pages.' },
    editorExportDone: { id: 'clip.rmk.editor_export_done', text: 'Compiled locally. Your download is ready.' },
    editorOffline: { id: 'clip.rmk.editor_offline', text: 'Offline right now. All cached tools still work.' },
    editorLocked: { id: 'clip.rmk.editor_locked', text: 'Enter the document password to decrypt pages locally.', serious: true },
    editorRedact: { id: 'clip.rmk.editor_redact', text: 'Redactions permanently remove underlying text and pixels on export.', serious: true },
    infoPrivacy: { id: 'clip.rmk.info_privacy', text: 'No document bytes or Clip logs leave your browser.', serious: true },
  },
  labels: {
    menuTitle: 'Clip menu',
    menuFooter: 'Runs on your device',
    sectionRightHere: 'Right here',
    sectionHelp: 'Help',
    sectionClip: 'Clip',
    sectionApp: 'App',
    searchTools: 'Search tools',
    more: 'More...',
    dialItDown: 'Dial it down?',
    dialItDownDone: 'Switched Clip to Balanced for this session.',
    proactivityLabel: 'Proactivity',
    proactivityQuiet: 'Quiet',
    proactivityBalanced: 'Balanced',
    proactivityLively: 'Lively',
    hushClip: 'Hush Clip',
    moveClip: 'Move Clip',
    moveUp: 'Up',
    moveDown: 'Down',
    moveLeft: 'Left',
    moveRight: 'Right',
    moveReset: 'Reset',
    resetMemory: "Reset Clip's memory",
    memoryResetDone: "Clip's local memory cleared.",
    explainMode: 'Explain mode',
    replayTour: 'Replay tour',
    keyboardShortcuts: 'Keyboard shortcuts',
    quickActions: 'Quick actions',
    installApp: 'Install Paper Work',
    iosInstallSteps: 'Add to Home Screen',
    iosInstallHint: 'Open Safari Share and tap Add to Home Screen.',
    settings: 'Settings',
    diagnostics: 'Diagnostics',
    cancelExport: 'Cancel export',
    whatHappened: 'What happened',
    recoverReset: 'Recover session',
    fitToScreen: 'Fit to screen',
    openSample: 'Try a sample',
    tryWithSample: 'Try with sample',
    openInEditor: 'Open in editor',
    howItWorks: 'How it works',
    openEditor: 'Open editor',
    restoreSession: 'Restore',
    startFresh: 'Start fresh',
    privacyCheck: 'Privacy check',
    runPrivacyCheck: 'Run the privacy check',
    seeLimits: 'See limits',
    jumpFullFaq: 'Jump to full FAQ',
    openChanges: 'View changes',
    findInDoc: 'Find in document',
    checkStorage: 'Check offline storage',
    closeBubble: 'Dismiss suggestion',
    showMe: 'Show me',
    jumpToPage: 'Jump to page',
    fitShort: 'Fit',
    zoomIn: 'Zoom in',
    reviewList: 'Review the list',
    clearPageMarks: "Clear this page's marks",
    keepGoing: 'Keep going',
    addDate: 'Add date',
    addInitials: 'Add initials',
    nudgeIt: 'Nudge it',
    addTextBox: 'Add text box',
    compareBeforeAfter: 'Compare before and after',
    rotate: 'Rotate',
    extract: 'Extract',
    delete: 'Delete',
    changeColor: 'Change color',
    undo: 'Undo',
  },
} as const;

let lastQuipIndex = -1;

export function getRandomLoadingQuip(): string {
  const quips = copy.loading;
  let nextIndex: number;
  do {
    nextIndex = Math.floor(Math.random() * quips.length);
  } while (nextIndex === lastQuipIndex && quips.length > 1);
  lastQuipIndex = nextIndex;
  return quips[nextIndex];
}
