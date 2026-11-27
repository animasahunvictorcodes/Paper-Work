import type { MascotExpression, MascotProp } from '../context/MascotContext';

export type ClipSurface =
  | 'landing'
  | 'tool-page'
  | 'editor'
  | 'privacy'
  | 'security-model'
  | 'terms'
  | 'about'
  | 'how-it-works'
  | 'faq'
  | 'contact'
  | 'diagnostics'
  | '404'
  | 'clip-lab'
  | 'other';

export type ToolPageSectionId =
  | 'overview'
  | 'steps'
  | 'benefits'
  | 'faq'
  | 'related'
  | 'cta';

export type ClipPointDirection = 'left' | 'right' | 'down' | null;

export type MarketingSectionId =
  | 'section-hero'
  | 'section-tools'
  | 'section-how-it-works'
  | 'section-what-you-get'
  | 'section-trade-offs'
  | 'section-meet-clip'
  | 'section-faq'
  | 'section-final-cta';

export type ToolStep = 'pick' | 'configure' | 'apply' | 'done';
export type ProactivityLevel = 'quiet' | 'balanced' | 'lively';
export type DeviceFormFactor = 'phone' | 'tablet' | 'desktop';
export type SelectedObjectType =
  | 'none'
  | 'signature'
  | 'text'
  | 'shape'
  | 'draw'
  | 'stamp'
  | 'sticky-note'
  | 'redact'
  | 'image'
  | 'text-edit';
export type FileCheckKind = 'none' | 'clean' | 'form' | 'scanned' | 'large';
export type DocState = 'none' | 'empty' | 'small' | 'large' | 'locked' | 'scanned' | 'form';
export type IdleLevel = 'active' | 'sleepy' | 'asleep';
export type ScreenCornerOrEdge =
  | 'left'
  | 'right'
  | 'top-left'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-right'
  | 'docked';

export interface ClipErrorInfo {
  code?: string;
  message?: string;
  at?: number;
}

export interface ClipSituation {
  // 1. Place
  surface: ClipSurface;
  route: string;
  toolSlug: string | null;
  marketingSection: MarketingSectionId | null;
  scrollDepthPct: number;
  scrollVelocityPxPerSec: number;
  timeOnPageSec: number;
  lingeringOnPrimaryCta: boolean;
  lingeringOnToolsGrid: boolean;
  hoveredToolCardSlug: string | null;
  activeHowItWorksStep: 0 | 1 | 2 | 3;
  faqItemOpen: boolean;
  lastFaqClosedAt: number;
  ctaHesitationCount: number;
  hasShownHesitationNudge: boolean;
  hasSavedSession: boolean;
  toolPageSection: ToolPageSectionId | null;
  isFirstVisit: boolean;
  hasExplainableTargets: boolean;
  hasTourOnSurface: boolean;

  // 2. Editor
  docState: DocState;
  pageCount: number;
  currentPageIndex: number;
  activeTool: string;
  annotationSubTool: string;
  toolStep: ToolStep;
  selectedObjectType: SelectedObjectType;
  selectedPageCount: number;
  signStep: 'create' | 'place' | 'adjust' | 'done';
  signatureEmptyPadWarnedAt: number;
  signatureOverlapsText: boolean;
  editTextNoTextFound: boolean;
  editTextLastQuality: 'Good' | 'Approximate' | 'Limited' | null;
  redactionBoxCount: number;
  lastCompressBeforeBytes: number;
  lastCompressAfterBytes: number;
  isSignedPdf: boolean;
  stuckOnToolSec: number;
  tinyNudgeCount: number;
  unsavedEditDurationSec: number;
  switchedWithoutApplyingTool: string | null;
  changeCount: number;
  canUndo: boolean;
  canRedo: boolean;
  recentUndoBurstCount: number;
  lastAction: string | null;
  lastActionTimestamp: number;
  exportState: 'idle' | 'running' | 'done' | 'error';
  exportProgressPct: number;
  exportPhase: string | null;
  zoomState: 'fitted' | 'zoomed-in' | 'zoomed-out';
  zoom: number;
  modalOrSheetOpen: boolean;
  keyboardOpen: boolean;
  activeGesture: boolean;
  fileCheck: FileCheckKind;
  recentError: ClipErrorInfo | null;
  toastShowing: boolean;
  isTourActive: boolean;

  // 3. Device / Environment
  formFactor: DeviceFormFactor;
  pointerType: 'touch' | 'mouse';
  hardwareKeyboardLikely: boolean;
  isStandalone: boolean;
  isInstallable: boolean;
  isIOS: boolean;
  isOnline: boolean;
  tier: 'standard' | 'lite';
  theme: 'light' | 'dark';
  textScale: number;
  reducedMotion: boolean;
  isDebugMode: boolean;

  // 4. Clip Itself & Local Memory
  expression: MascotExpression;
  prop: MascotProp;
  screenPosition: ScreenCornerOrEdge;
  idleLevel: IdleLevel;
  proactivity: ProactivityLevel;
  hushClip: boolean;
  shownRemarkCounts: Record<string, number>;
  usedTipIds: Record<string, number>;
  usedChipCounts: Record<string, number>;
  consecutiveDismissals: number;
  dialDownOffered: boolean;
  recentProactiveTimestamps: number[];
  lastProactiveAt: number;
}

export type ClipIconName =
  | 'sparkles'
  | 'search'
  | 'menu'
  | 'pen'
  | 'shield'
  | 'export'
  | 'undo'
  | 'rotate'
  | 'fit'
  | 'help'
  | 'wrench'
  | 'file'
  | 'offline'
  | 'compress'
  | 'scan'
  | 'layers'
  | 'sliders'
  | 'download'
  | 'keyboard'
  | 'trash'
  | 'compass'
  | 'eye';

export interface ClipActionChip {
  id: string;
  label: string;
  icon?: ClipIconName;
  command: string;
  accent?: boolean;
}

export type ClipMenuSection = 'right-here' | 'help' | 'clip' | 'app';

export interface ClipMenuItemSpec {
  id: string;
  section: ClipMenuSection;
  label: string;
  sublabel?: string;
  shortcut?: string;
  icon: ClipIconName;
  command: string;
  active?: boolean;
  badge?: string;
}

export interface ClipRuleBehavior {
  ambientPose?: MascotExpression;
  prop?: MascotProp;
  reaction?: MascotExpression;
  pointDirection?: ClipPointDirection;
  proactiveRemarkId?: string;
  proactiveSpeech?: string;
  contextLabel?: string;
  tapActions?: ClipActionChip[];
  menuItems?: ClipMenuItemSpec[];
  cooldownMs?: number;
  maxShowsPerDevice?: number;
  serious?: boolean;
  explainHint?: string;
  showMeTarget?: string;
}

export interface ClipRule {
  id: string;
  surface: ClipSurface | 'global';
  priority: number;
  when: (situation: ClipSituation, now?: number) => boolean;
  evaluate: (situation: ClipSituation, now?: number) => ClipRuleBehavior;
}

export interface ClipRuleTrace {
  matchedRuleIds: string[];
  winningRuleId: string;
  suppressedProactiveReason: string | null;
  rateLimitAllowed: boolean;
  rateLimitReason: string;
  evalDurationMs: number;
  isSeriousMode: boolean;
}

export interface ClipDecision {
  ambientPose: MascotExpression;
  prop: MascotProp;
  reaction?: MascotExpression;
  pointDirection: ClipPointDirection;
  contextLabel: string;
  showMeTarget?: string | null;
  proactiveRemark: {
    id: string;
    speech: string;
    cooldownMs: number;
    maxShowsPerDevice: number;
  } | null;
  tapActions: ClipActionChip[];
  menuItems: ClipMenuItemSpec[];
  serious: boolean;
  explainHint?: string;
  offerDialItDown: boolean;
  trace: ClipRuleTrace;
}
