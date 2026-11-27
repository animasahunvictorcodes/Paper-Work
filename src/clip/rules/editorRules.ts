import type { MascotProp } from '../../context/MascotContext';
import { ClipRule, ToolStep } from '../types';
import { clipCopy } from '../../copy';
import { capTapChips } from './helpers';

function stepNumber(step: ToolStep): string {
  switch (step) {
    case 'pick':
      return 'step 1 of 3';
    case 'configure':
      return 'step 2 of 3';
    case 'apply':
    case 'done':
      return 'step 3 of 3';
  }
}

function propForTool(tool: string): MascotProp {
  switch (tool) {
    case 'organize':
      return 'merge';
    case 'annotate':
    case 'sign':
      return 'sign';
    case 'edit-text':
      return 'edit-text';
    case 'crop':
      return 'crop';
    case 'watermark':
      return 'watermark';
    case 'page-numbers':
      return 'page-numbers';
    case 'redact':
      return 'redact';
    case 'compress':
      return 'compress';
    case 'convert':
      return 'image-to-pdf';
    case 'unlock':
    case 'protect':
      return 'unlock';
    default:
      return 'none';
  }
}

function formatToolName(tool: string): string {
  switch (tool) {
    case 'edit-text':
      return 'Edit text';
    case 'page-numbers':
      return 'Page numbers';
    case 'organize':
      return 'Organize';
    default:
      return tool.charAt(0).toUpperCase() + tool.slice(1);
  }
}

export const editorRules: ClipRule[] = [
  {
    id: 'editor:export-running',
    surface: 'editor',
    priority: 95,
    when: (s) => s.surface === 'editor' && s.exportState === 'running',
    evaluate: (s) => ({
      ambientPose: 'working',
      prop: propForTool(s.activeTool),
      contextLabel: `Exporting (${Math.round(s.exportProgressPct)}%)`,
      tapActions: capTapChips([
        { id: 'chip-cancel-export', label: clipCopy.labels.cancelExport, icon: 'trash', command: 'cancel-export' },
        { id: 'chip-more', label: clipCopy.labels.more, icon: 'menu', command: 'open-clip-menu' },
      ]),
      menuItems: [
        { id: 'rh-cancel-exp', section: 'right-here', label: clipCopy.labels.cancelExport, icon: 'trash', command: 'cancel-export' },
      ],
    }),
  },
  {
    id: 'editor:export-done',
    surface: 'editor',
    priority: 90,
    when: (s) => s.surface === 'editor' && s.exportState === 'done',
    evaluate: () => ({
      ambientPose: 'delighted',
      contextLabel: clipCopy.contextLabels.editorExportDone.text,
      proactiveRemarkId: clipCopy.remarks.editorExportDone.id,
      proactiveSpeech: clipCopy.remarks.editorExportDone.text,
      tapActions: capTapChips([
        { id: 'chip-changes', label: clipCopy.labels.openChanges, icon: 'layers', command: 'open-changes' },
        { id: 'chip-open-file', label: 'Open another PDF', icon: 'file', command: 'open-file-picker' },
        { id: 'chip-more', label: clipCopy.labels.more, icon: 'menu', command: 'open-clip-menu' },
      ]),
      menuItems: [
        { id: 'rh-changes', section: 'right-here', label: clipCopy.labels.openChanges, icon: 'layers', command: 'open-changes' },
        { id: 'rh-open', section: 'right-here', label: 'Open another PDF', icon: 'file', command: 'open-file-picker' },
      ],
    }),
  },
  {
    id: 'editor:locked',
    surface: 'editor',
    priority: 88,
    when: (s) => s.surface === 'editor' && s.docState === 'locked',
    evaluate: () => ({
      ambientPose: 'serious',
      prop: 'unlock',
      serious: true,
      contextLabel: clipCopy.contextLabels.editorLocked.text,
      proactiveRemarkId: clipCopy.remarks.editorLocked.id,
      proactiveSpeech: clipCopy.remarks.editorLocked.text,
      tapActions: capTapChips([
        { id: 'chip-open-file', label: 'Open another PDF', icon: 'file', command: 'open-file-picker' },
        { id: 'chip-security', label: 'Security model', icon: 'shield', command: 'navigate:/security-model' },
        { id: 'chip-more', label: clipCopy.labels.more, icon: 'menu', command: 'open-clip-menu' },
      ]),
      menuItems: [
        { id: 'rh-open', section: 'right-here', label: 'Choose different PDF', icon: 'file', command: 'open-file-picker' },
        { id: 'rh-sec', section: 'right-here', label: 'Security model', icon: 'shield', command: 'navigate:/security-model' },
      ],
    }),
  },
  {
    id: 'editor:signed-pdf-warning',
    surface: 'editor',
    priority: 86,
    when: (s) => s.surface === 'editor' && s.isSignedPdf && s.docState !== 'none',
    evaluate: (s) => ({
      ambientPose: 'serious',
      prop: propForTool(s.activeTool),
      serious: true,
      contextLabel: 'Signed PDF',
      proactiveRemarkId: clipCopy.remarks.editorSignedPdf.id,
      proactiveSpeech: clipCopy.remarks.editorSignedPdf.text,
      maxShowsPerDevice: 2,
      tapActions: capTapChips([
        { id: 'chip-changes', label: clipCopy.labels.openChanges, icon: 'layers', command: 'open-changes' },
        { id: 'chip-export', label: 'Export PDF', icon: 'export', command: 'trigger-export', accent: true },
        { id: 'chip-more', label: clipCopy.labels.more, icon: 'menu', command: 'open-clip-menu' },
      ]),
      menuItems: [
        { id: 'rh-changes', section: 'right-here', label: clipCopy.labels.openChanges, icon: 'layers', command: 'open-changes' },
      ],
    }),
  },
  {
    id: 'editor:redact',
    surface: 'editor',
    priority: 85,
    when: (s) => s.surface === 'editor' && s.activeTool === 'redact',
    evaluate: (s) => ({
      ambientPose: 'serious',
      prop: 'redact',
      serious: true,
      contextLabel: `${clipCopy.contextLabels.editorRedact.text}, ${stepNumber(s.toolStep)}`,
      showMeTarget: 'redact-panel',
      proactiveRemarkId: clipCopy.remarks.editorRedactCoach.id,
      proactiveSpeech: clipCopy.remarks.editorRedactCoach.text,
      maxShowsPerDevice: 2,
      tapActions: capTapChips([
        s.redactionBoxCount >= 1
          ? { id: 'chip-redact-list', label: clipCopy.labels.reviewList, icon: 'shield', command: 'open-redaction-list' }
          : { id: 'chip-show-redact', label: clipCopy.labels.showMe, icon: 'help', command: 'show-me:redact-panel' },
        { id: 'chip-export', label: 'Export PDF', icon: 'export', command: 'trigger-export', accent: true },
        { id: 'chip-more', label: clipCopy.labels.more, icon: 'menu', command: 'open-clip-menu' },
      ]),
      menuItems: [
        { id: 'rh-redact-list', section: 'right-here', label: clipCopy.labels.reviewList, icon: 'shield', command: 'open-redaction-list' },
        { id: 'rh-find', section: 'right-here', label: clipCopy.labels.findInDoc, icon: 'search', command: 'open-find-doc' },
        { id: 'rh-changes', section: 'right-here', label: clipCopy.labels.openChanges, icon: 'layers', command: 'open-changes' },
      ],
    }),
  },
  {
    id: 'editor:sign-empty-pad',
    surface: 'editor',
    priority: 83,
    when: (s, evalNow = Date.now()) =>
      s.surface === 'editor' &&
      s.activeTool === 'sign' &&
      s.signatureEmptyPadWarnedAt > 0 &&
      evalNow - s.signatureEmptyPadWarnedAt < 4500,
    evaluate: () => ({
      ambientPose: 'confused',
      prop: 'sign',
      contextLabel: 'Sign, pad empty',
      proactiveRemarkId: clipCopy.remarks.editorSignEmptyPad.id,
      proactiveSpeech: clipCopy.remarks.editorSignEmptyPad.text,
      showMeTarget: 'sign-panel',
      tapActions: capTapChips([
        { id: 'chip-show-sign', label: clipCopy.labels.showMe, icon: 'pen', command: 'show-me:sign-panel' },
        { id: 'chip-more', label: clipCopy.labels.more, icon: 'menu', command: 'open-clip-menu' },
      ]),
      menuItems: [
        { id: 'rh-show-sign', section: 'right-here', label: clipCopy.labels.showMe, icon: 'pen', command: 'show-me:sign-panel' },
      ],
    }),
  },
  {
    id: 'editor:undo-burst',
    surface: 'editor',
    priority: 82,
    when: (s) => s.surface === 'editor' && s.recentUndoBurstCount >= 3 && s.docState !== 'none',
    evaluate: (s) => ({
      ambientPose: 'thinking',
      prop: propForTool(s.activeTool),
      contextLabel: `${formatToolName(s.activeTool)}, ${s.changeCount} edits`,
      proactiveRemarkId: clipCopy.remarks.editorUndoBurst.id,
      proactiveSpeech: clipCopy.remarks.editorUndoBurst.text,
      tapActions: capTapChips([
        { id: 'chip-clear-marks', label: clipCopy.labels.clearPageMarks, icon: 'trash', command: 'clear-page-marks' },
        { id: 'chip-keep-going', label: clipCopy.labels.keepGoing, icon: 'undo', command: 'dismiss-remark' },
        { id: 'chip-more', label: clipCopy.labels.more, icon: 'menu', command: 'open-clip-menu' },
      ]),
      menuItems: [
        { id: 'rh-clear-marks', section: 'right-here', label: clipCopy.labels.clearPageMarks, icon: 'trash', command: 'clear-page-marks' },
        { id: 'rh-changes', section: 'right-here', label: clipCopy.labels.openChanges, icon: 'layers', command: 'open-changes' },
        { id: 'rh-redo', section: 'right-here', label: 'Redo step', icon: 'undo', command: 'trigger-redo' },
      ],
    }),
  },
  {
    id: 'editor:long-unsaved',
    surface: 'editor',
    priority: 80,
    when: (s) => s.surface === 'editor' && s.unsavedEditDurationSec >= 1800 && s.changeCount > 0,
    evaluate: (s) => ({
      ambientPose: 'serious',
      prop: propForTool(s.activeTool),
      serious: true,
      contextLabel: `${s.changeCount} unsaved edits`,
      proactiveRemarkId: clipCopy.remarks.editorLongUnsaved.id,
      proactiveSpeech: clipCopy.remarks.editorLongUnsaved.text,
      tapActions: capTapChips([
        { id: 'chip-export', label: 'Export PDF', icon: 'export', command: 'trigger-export', accent: true },
        { id: 'chip-changes', label: clipCopy.labels.openChanges, icon: 'layers', command: 'open-changes' },
        { id: 'chip-more', label: clipCopy.labels.more, icon: 'menu', command: 'open-clip-menu' },
      ]),
      menuItems: [
        { id: 'rh-exp', section: 'right-here', label: 'Export PDF', icon: 'export', command: 'trigger-export' },
      ],
    }),
  },
  {
    id: 'editor:zoomed-in',
    surface: 'editor',
    priority: 79,
    when: (s) => s.surface === 'editor' && s.docState !== 'none' && s.zoomState === 'zoomed-in' && s.zoom >= 1.5,
    evaluate: (s) => ({
      ambientPose: 'curious',
      prop: propForTool(s.activeTool),
      contextLabel: `${formatToolName(s.activeTool)}, zoomed in`,
      proactiveRemarkId: clipCopy.remarks.editorZoomedIn.id,
      proactiveSpeech: clipCopy.remarks.editorZoomedIn.text,
      tapActions: capTapChips([
        { id: 'chip-fit', label: clipCopy.labels.fitShort, icon: 'fit', command: 'zoom-fit' },
        { id: 'chip-search', label: clipCopy.labels.searchTools, icon: 'search', command: 'open-quick-actions' },
        { id: 'chip-more', label: clipCopy.labels.more, icon: 'menu', command: 'open-clip-menu' },
      ]),
      menuItems: [
        { id: 'rh-fit', section: 'right-here', label: clipCopy.labels.fitToScreen, icon: 'fit', command: 'zoom-fit' },
      ],
    }),
  },
  {
    id: 'editor:zoomed-out',
    surface: 'editor',
    priority: 78,
    when: (s) => s.surface === 'editor' && s.docState !== 'none' && s.zoomState === 'zoomed-out',
    evaluate: (s) => ({
      ambientPose: 'curious',
      prop: propForTool(s.activeTool),
      contextLabel: `${formatToolName(s.activeTool)}, zoomed out`,
      proactiveRemarkId: clipCopy.remarks.editorZoomedOut.id,
      proactiveSpeech: clipCopy.remarks.editorZoomedOut.text,
      tapActions: capTapChips([
        { id: 'chip-fit', label: clipCopy.labels.fitToScreen, icon: 'fit', command: 'zoom-fit' },
        { id: 'chip-search', label: clipCopy.labels.searchTools, icon: 'search', command: 'open-quick-actions' },
        { id: 'chip-more', label: clipCopy.labels.more, icon: 'menu', command: 'open-clip-menu' },
      ]),
      menuItems: [
        { id: 'rh-fit', section: 'right-here', label: clipCopy.labels.fitToScreen, icon: 'fit', command: 'zoom-fit' },
        { id: 'rh-find', section: 'right-here', label: clipCopy.labels.findInDoc, icon: 'search', command: 'open-find-doc' },
      ],
    }),
  },
  {
    id: 'editor:sign-overlap-text',
    surface: 'editor',
    priority: 77,
    when: (s) => s.surface === 'editor' && s.activeTool === 'sign' && s.signatureOverlapsText,
    evaluate: () => ({
      ambientPose: 'curious',
      prop: 'sign',
      contextLabel: 'Signature overlaps text',
      proactiveRemarkId: clipCopy.remarks.editorSignOverlap.id,
      proactiveSpeech: clipCopy.remarks.editorSignOverlap.text,
      tapActions: capTapChips([
        { id: 'chip-nudge-sig', label: clipCopy.labels.nudgeIt, icon: 'pen', command: 'nudge-signature' },
        { id: 'chip-more', label: clipCopy.labels.more, icon: 'menu', command: 'open-clip-menu' },
      ]),
      menuItems: [
        { id: 'rh-nudge-sig', section: 'right-here', label: clipCopy.labels.nudgeIt, icon: 'pen', command: 'nudge-signature' },
      ],
    }),
  },
  {
    id: 'editor:edit-text-no-text',
    surface: 'editor',
    priority: 76,
    when: (s) => s.surface === 'editor' && s.activeTool === 'edit-text' && s.editTextNoTextFound,
    evaluate: () => ({
      ambientPose: 'thinking',
      prop: 'edit-text',
      contextLabel: 'No editable text found',
      proactiveRemarkId: clipCopy.remarks.editorEditTextNoText.id,
      proactiveSpeech: clipCopy.remarks.editorEditTextNoText.text,
      tapActions: capTapChips([
        { id: 'chip-add-textbox', label: clipCopy.labels.addTextBox, icon: 'pen', command: 'switch-subtool:text' },
        { id: 'chip-ocr', label: 'Run OCR', icon: 'scan', command: 'open-ocr' },
        { id: 'chip-more', label: clipCopy.labels.more, icon: 'menu', command: 'open-clip-menu' },
      ]),
      menuItems: [
        { id: 'rh-add-tb', section: 'right-here', label: clipCopy.labels.addTextBox, icon: 'pen', command: 'switch-subtool:text' },
        { id: 'rh-ocr', section: 'right-here', label: 'Run OCR', icon: 'scan', command: 'open-ocr' },
      ],
    }),
  },
  {
    id: 'editor:edit-text-applied',
    surface: 'editor',
    priority: 75,
    when: (s) => s.surface === 'editor' && s.activeTool === 'edit-text' && s.editTextLastQuality !== null,
    evaluate: (s) => ({
      ambientPose: 'proud',
      prop: 'edit-text',
      contextLabel: `Edit applied (${s.editTextLastQuality} match)`,
      proactiveRemarkId: clipCopy.remarks.editorEditTextApplied.id,
      proactiveSpeech: clipCopy.remarks.editorEditTextApplied.text,
      maxShowsPerDevice: 2,
      tapActions: capTapChips([
        { id: 'chip-compare', label: clipCopy.labels.compareBeforeAfter, icon: 'layers', command: 'open-compare' },
        { id: 'chip-export', label: 'Export PDF', icon: 'export', command: 'trigger-export', accent: true },
        { id: 'chip-more', label: clipCopy.labels.more, icon: 'menu', command: 'open-clip-menu' },
      ]),
      menuItems: [
        { id: 'rh-compare', section: 'right-here', label: clipCopy.labels.compareBeforeAfter, icon: 'layers', command: 'open-compare' },
      ],
    }),
  },
  {
    id: 'editor:file-check-form',
    surface: 'editor',
    priority: 74,
    when: (s) => s.surface === 'editor' && s.fileCheck === 'form' && s.activeTool !== 'sign',
    evaluate: () => ({
      ambientPose: 'curious',
      prop: 'sign',
      contextLabel: 'Fillable form detected',
      proactiveRemarkId: clipCopy.remarks.editorFormFound.id,
      proactiveSpeech: clipCopy.remarks.editorFormFound.text,
      tapActions: capTapChips([
        { id: 'chip-sign', label: 'Switch to Sign', icon: 'pen', command: 'switch-tool:sign' },
        { id: 'chip-search', label: clipCopy.labels.searchTools, icon: 'search', command: 'open-quick-actions' },
        { id: 'chip-more', label: clipCopy.labels.more, icon: 'menu', command: 'open-clip-menu' },
      ]),
      menuItems: [
        { id: 'rh-sign', section: 'right-here', label: 'Fill & Sign form', icon: 'pen', command: 'switch-tool:sign' },
        { id: 'rh-find', section: 'right-here', label: clipCopy.labels.findInDoc, icon: 'search', command: 'open-find-doc' },
      ],
    }),
  },
  {
    id: 'editor:file-check-scanned',
    surface: 'editor',
    priority: 73,
    when: (s) => s.surface === 'editor' && s.fileCheck === 'scanned' && s.activeTool !== 'annotate',
    evaluate: () => ({
      ambientPose: 'thinking',
      prop: 'sign',
      contextLabel: 'Scanned pages detected',
      proactiveRemarkId: clipCopy.remarks.editorScannedFound.id,
      proactiveSpeech: clipCopy.remarks.editorScannedFound.text,
      tapActions: capTapChips([
        { id: 'chip-annotate', label: 'Annotate', icon: 'pen', command: 'switch-tool:annotate' },
        { id: 'chip-ocr', label: 'Run OCR', icon: 'scan', command: 'open-ocr' },
        { id: 'chip-more', label: clipCopy.labels.more, icon: 'menu', command: 'open-clip-menu' },
      ]),
      menuItems: [
        { id: 'rh-ann', section: 'right-here', label: 'Switch to Annotate', icon: 'pen', command: 'switch-tool:annotate' },
        { id: 'rh-ocr', section: 'right-here', label: 'Extract text with OCR', icon: 'scan', command: 'open-ocr' },
      ],
    }),
  },
  {
    id: 'editor:tiny-nudges',
    surface: 'editor',
    priority: 72,
    when: (s) => s.surface === 'editor' && s.tinyNudgeCount >= 5 && s.docState !== 'none',
    evaluate: (s) => ({
      ambientPose: 'curious',
      prop: propForTool(s.activeTool),
      contextLabel: `${formatToolName(s.activeTool)}, fine nudges`,
      proactiveRemarkId: clipCopy.remarks.editorTinyNudges.id,
      proactiveSpeech: clipCopy.remarks.editorTinyNudges.text,
      tapActions: capTapChips([
        { id: 'chip-zoom-in', label: clipCopy.labels.zoomIn, icon: 'fit', command: 'zoom-in' },
        { id: 'chip-more', label: clipCopy.labels.more, icon: 'menu', command: 'open-clip-menu' },
      ]),
      menuItems: [
        { id: 'rh-zoom-in', section: 'right-here', label: clipCopy.labels.zoomIn, icon: 'fit', command: 'zoom-in' },
      ],
    }),
  },
  {
    id: 'editor:file-check-large',
    surface: 'editor',
    priority: 71,
    when: (s) =>
      s.surface === 'editor' &&
      (s.fileCheck === 'large' || s.docState === 'large') &&
      s.activeTool !== 'compress',
    evaluate: (s) => ({
      ambientPose: 'working',
      prop: 'compress',
      contextLabel: `${formatToolName(s.activeTool)}, ${s.pageCount} pages`,
      proactiveRemarkId: clipCopy.remarks.editorLargeDoc.id,
      proactiveSpeech: clipCopy.remarks.editorLargeDoc.text,
      tapActions: capTapChips([
        { id: 'chip-compress', label: 'Compress PDF', icon: 'compress', command: 'switch-tool:compress' },
        { id: 'chip-search', label: clipCopy.labels.searchTools, icon: 'search', command: 'open-quick-actions' },
        { id: 'chip-more', label: clipCopy.labels.more, icon: 'menu', command: 'open-clip-menu' },
      ]),
      menuItems: [
        { id: 'rh-comp', section: 'right-here', label: 'Compress PDF size', icon: 'compress', command: 'switch-tool:compress' },
        { id: 'rh-find', section: 'right-here', label: clipCopy.labels.findInDoc, icon: 'search', command: 'open-find-doc' },
      ],
    }),
  },
  {
    id: 'editor:stuck-tool',
    surface: 'editor',
    priority: 70,
    when: (s) => s.surface === 'editor' && s.stuckOnToolSec >= 20 && s.docState !== 'none' && s.activeTool !== 'none',
    evaluate: (s) => {
      const targetId = s.activeTool === 'sign' ? 'sign-panel' : s.activeTool === 'compress' ? 'compress-panel' : 'organize-tools';
      return {
        ambientPose: 'curious',
        prop: propForTool(s.activeTool),
        contextLabel: `${formatToolName(s.activeTool)}, ${stepNumber(s.toolStep)}`,
        showMeTarget: targetId,
        proactiveRemarkId: clipCopy.remarks.editorStuck.id,
        proactiveSpeech: clipCopy.remarks.editorStuck.text,
        maxShowsPerDevice: 2,
        tapActions: capTapChips([
          { id: 'chip-show-me', label: clipCopy.labels.showMe, icon: 'help', command: `show-me:${targetId}` },
          { id: 'chip-search', label: clipCopy.labels.searchTools, icon: 'search', command: 'open-quick-actions' },
          { id: 'chip-more', label: clipCopy.labels.more, icon: 'menu', command: 'open-clip-menu' },
        ]),
        menuItems: [
          { id: 'rh-show', section: 'right-here', label: clipCopy.labels.showMe, icon: 'help', command: `show-me:${targetId}` },
        ],
      };
    },
  },
  {
    id: 'editor:unapplied-switch',
    surface: 'editor',
    priority: 69,
    when: (s) => s.surface === 'editor' && Boolean(s.switchedWithoutApplyingTool) && s.docState !== 'none',
    evaluate: (s) => ({
      ambientPose: 'idle',
      prop: propForTool(s.activeTool),
      contextLabel: `${formatToolName(s.activeTool)}, ${stepNumber(s.toolStep)}`,
      proactiveRemarkId: clipCopy.remarks.editorUnappliedSwitch.id,
      proactiveSpeech: clipCopy.remarks.editorUnappliedSwitch.text,
      maxShowsPerDevice: 2,
      tapActions: capTapChips([
        { id: 'chip-search', label: clipCopy.labels.searchTools, icon: 'search', command: 'open-quick-actions' },
        { id: 'chip-more', label: clipCopy.labels.more, icon: 'menu', command: 'open-clip-menu' },
      ]),
      menuItems: [
        { id: 'rh-changes', section: 'right-here', label: clipCopy.labels.openChanges, icon: 'layers', command: 'open-changes' },
      ],
    }),
  },
  {
    id: 'editor:empty',
    surface: 'editor',
    priority: 68,
    when: (s) => s.surface === 'editor' && (s.docState === 'none' || s.docState === 'empty'),
    evaluate: () => ({
      ambientPose: 'wave',
      prop: 'none',
      contextLabel: clipCopy.contextLabels.editorEmpty.text,
      proactiveRemarkId: clipCopy.remarks.editorEmpty.id,
      proactiveSpeech: clipCopy.remarks.editorEmpty.text,
      tapActions: capTapChips([
        { id: 'chip-open-file', label: 'Open PDF', icon: 'file', command: 'open-file-picker' },
        { id: 'chip-sample', label: clipCopy.labels.openSample, icon: 'sparkles', command: 'open-sample' },
        { id: 'chip-more', label: clipCopy.labels.more, icon: 'menu', command: 'open-clip-menu' },
      ]),
      menuItems: [
        { id: 'rh-open', section: 'right-here', label: 'Open PDF file', icon: 'file', command: 'open-file-picker' },
        { id: 'rh-sample', section: 'right-here', label: clipCopy.labels.openSample, icon: 'sparkles', command: 'open-sample' },
      ],
    }),
  },
  {
    id: 'editor:pages-multi-selected',
    surface: 'editor',
    priority: 66,
    when: (s) => s.surface === 'editor' && s.activeTool === 'organize' && s.selectedPageCount >= 2,
    evaluate: (s) => ({
      ambientPose: 'happy',
      prop: 'merge',
      contextLabel: `${s.selectedPageCount} pages selected`,
      proactiveRemarkId: clipCopy.remarks.editorPagesSelected.id,
      proactiveSpeech: clipCopy.remarks.editorPagesSelected.text,
      maxShowsPerDevice: 2,
      tapActions: capTapChips([
        { id: 'chip-b-rot', label: clipCopy.labels.rotate, icon: 'rotate', command: 'batch-rotate' },
        { id: 'chip-b-ext', label: clipCopy.labels.extract, icon: 'layers', command: 'batch-extract' },
        { id: 'chip-b-del', label: clipCopy.labels.delete, icon: 'trash', command: 'batch-delete' },
      ]),
      menuItems: [
        { id: 'rh-b-rot', section: 'right-here', label: clipCopy.labels.rotate, icon: 'rotate', command: 'batch-rotate' },
        { id: 'rh-b-ext', section: 'right-here', label: clipCopy.labels.extract, icon: 'layers', command: 'batch-extract' },
        { id: 'rh-b-del', section: 'right-here', label: clipCopy.labels.delete, icon: 'trash', command: 'batch-delete' },
      ],
    }),
  },
  {
    id: 'editor:many-pages-nav',
    surface: 'editor',
    priority: 65,
    when: (s) =>
      s.surface === 'editor' &&
      s.pageCount >= 12 &&
      (s.currentPageIndex === 0 || s.currentPageIndex === s.pageCount - 1),
    evaluate: (s) => ({
      ambientPose: 'idle',
      prop: propForTool(s.activeTool),
      contextLabel: `Page ${s.currentPageIndex + 1} of ${s.pageCount}`,
      proactiveRemarkId: clipCopy.remarks.editorManyPages.id,
      proactiveSpeech: clipCopy.remarks.editorManyPages.text,
      maxShowsPerDevice: 2,
      tapActions: capTapChips([
        { id: 'chip-jump-page', label: clipCopy.labels.jumpToPage, icon: 'search', command: 'open-jump-page' },
        { id: 'chip-more', label: clipCopy.labels.more, icon: 'menu', command: 'open-clip-menu' },
      ]),
      menuItems: [
        { id: 'rh-jump', section: 'right-here', label: clipCopy.labels.jumpToPage, icon: 'search', command: 'open-jump-page' },
      ],
    }),
  },
  {
    id: 'editor:sign-coach',
    surface: 'editor',
    priority: 62,
    when: (s) => s.surface === 'editor' && s.activeTool === 'sign' && s.docState !== 'none',
    evaluate: (s) => {
      const remark =
        s.signStep === 'done'
          ? clipCopy.remarks.editorSignDone
          : s.signStep === 'adjust'
          ? clipCopy.remarks.editorSignAdjust
          : s.signStep === 'place'
          ? clipCopy.remarks.editorSignPlace
          : clipCopy.remarks.editorSignCreate;
      return {
        ambientPose: s.signStep === 'done' ? 'proud' : 'working',
        prop: 'sign',
        contextLabel: `Sign, ${stepNumber(s.toolStep)}`,
        showMeTarget: 'sign-panel',
        proactiveRemarkId: remark.id,
        proactiveSpeech: remark.text,
        maxShowsPerDevice: 2,
        tapActions: capTapChips(
          s.signStep === 'done'
            ? [
                { id: 'chip-add-date', label: clipCopy.labels.addDate, icon: 'pen', command: 'add-sign-date' },
                { id: 'chip-add-initials', label: clipCopy.labels.addInitials, icon: 'pen', command: 'add-sign-initials' },
                { id: 'chip-more', label: clipCopy.labels.more, icon: 'menu', command: 'open-clip-menu' },
              ]
            : [
                { id: 'chip-show-sign', label: clipCopy.labels.showMe, icon: 'help', command: 'show-me:sign-panel' },
                { id: 'chip-export', label: 'Export PDF', icon: 'export', command: 'trigger-export', accent: true },
                { id: 'chip-more', label: clipCopy.labels.more, icon: 'menu', command: 'open-clip-menu' },
              ]
        ),
        menuItems: [
          { id: 'rh-sign-show', section: 'right-here', label: clipCopy.labels.showMe, icon: 'help', command: 'show-me:sign-panel' },
          { id: 'rh-sign-date', section: 'right-here', label: clipCopy.labels.addDate, icon: 'pen', command: 'add-sign-date' },
        ],
      };
    },
  },
  {
    id: 'editor:annotate-coach',
    surface: 'editor',
    priority: 61,
    when: (s) => s.surface === 'editor' && s.activeTool === 'annotate' && s.docState !== 'none',
    evaluate: (s) => {
      const subRemark =
        s.changeCount > 0
          ? clipCopy.remarks.editorAnnotateMarked
          : s.annotationSubTool === 'highlight'
          ? clipCopy.remarks.editorAnnotateHighlight
          : s.annotationSubTool === 'shape'
          ? clipCopy.remarks.editorAnnotateShape
          : s.annotationSubTool === 'text'
          ? clipCopy.remarks.editorAnnotateText
          : clipCopy.remarks.editorAnnotatePen;
      return {
        ambientPose: s.changeCount > 0 ? 'happy' : 'working',
        prop: 'sign',
        contextLabel: `Annotate, ${stepNumber(s.toolStep)}`,
        showMeTarget: 'annotate-subtools',
        proactiveRemarkId: subRemark.id,
        proactiveSpeech: subRemark.text,
        maxShowsPerDevice: 2,
        tapActions: capTapChips(
          s.changeCount > 0
            ? [
                { id: 'chip-undo', label: clipCopy.labels.undo, icon: 'undo', command: 'trigger-undo' },
                { id: 'chip-color', label: clipCopy.labels.changeColor, icon: 'pen', command: 'show-me:annotate-subtools' },
                { id: 'chip-more', label: clipCopy.labels.more, icon: 'menu', command: 'open-clip-menu' },
              ]
            : [
                { id: 'chip-show-ann', label: clipCopy.labels.showMe, icon: 'help', command: 'show-me:annotate-subtools' },
                { id: 'chip-search', label: clipCopy.labels.searchTools, icon: 'search', command: 'open-quick-actions' },
                { id: 'chip-more', label: clipCopy.labels.more, icon: 'menu', command: 'open-clip-menu' },
              ]
        ),
        menuItems: [
          { id: 'rh-ann-show', section: 'right-here', label: clipCopy.labels.showMe, icon: 'help', command: 'show-me:annotate-subtools' },
          { id: 'rh-ann-changes', section: 'right-here', label: clipCopy.labels.openChanges, icon: 'layers', command: 'open-changes' },
        ],
      };
    },
  },
  {
    id: 'editor:compress-coach',
    surface: 'editor',
    priority: 60,
    when: (s) => s.surface === 'editor' && s.activeTool === 'compress' && s.docState !== 'none',
    evaluate: (s) => {
      const hasStats = s.lastCompressBeforeBytes > 0 && s.lastCompressAfterBytes > 0;
      const beforeMb = (s.lastCompressBeforeBytes / (1024 * 1024)).toFixed(2);
      const afterMb = (s.lastCompressAfterBytes / (1024 * 1024)).toFixed(2);
      return {
        ambientPose: hasStats ? 'proud' : 'idle',
        prop: 'compress',
        contextLabel: hasStats ? `${beforeMb} MB -> ${afterMb} MB` : `Compress, ${stepNumber(s.toolStep)}`,
        showMeTarget: 'compress-panel',
        proactiveRemarkId: clipCopy.remarks.editorCompressCoach.id,
        proactiveSpeech: clipCopy.remarks.editorCompressCoach.text,
        maxShowsPerDevice: 2,
        tapActions: capTapChips([
          { id: 'chip-show-comp', label: clipCopy.labels.showMe, icon: 'compress', command: 'show-me:compress-panel' },
          { id: 'chip-export', label: 'Export PDF', icon: 'export', command: 'trigger-export', accent: true },
          { id: 'chip-more', label: clipCopy.labels.more, icon: 'menu', command: 'open-clip-menu' },
        ]),
        menuItems: [
          { id: 'rh-comp-show', section: 'right-here', label: clipCopy.labels.showMe, icon: 'compress', command: 'show-me:compress-panel' },
        ],
      };
    },
  },
  {
    id: 'editor:tool-coach',
    surface: 'editor',
    priority: 58,
    when: (s) =>
      s.surface === 'editor' &&
      s.docState !== 'none' &&
      ['organize', 'edit-text', 'convert', 'crop', 'watermark', 'page-numbers', 'unlock', 'protect'].includes(s.activeTool),
    evaluate: (s) => {
      const map: Record<string, { remark: { id: string; text: string }; target: string; serious?: boolean }> = {
        organize: { remark: clipCopy.remarks.editorOrganizeCoach, target: 'organize-tools' },
        'edit-text': { remark: clipCopy.remarks.editorEditTextCoach, target: 'text-edit-canvas' },
        convert: { remark: clipCopy.remarks.editorConvertCoach, target: 'convert-panel' },
        crop: { remark: clipCopy.remarks.editorCropCoach, target: 'crop-controls' },
        watermark: { remark: clipCopy.remarks.editorWatermarkCoach, target: 'watermark-panel' },
        'page-numbers': { remark: clipCopy.remarks.editorPageNumbersCoach, target: 'page-numbers-panel' },
        unlock: { remark: clipCopy.remarks.editorUnlockCoach, target: 'open-editor-btn', serious: true },
        protect: { remark: clipCopy.remarks.editorUnlockCoach, target: 'open-editor-btn', serious: true },
      };
      const entry = map[s.activeTool];
      const toolLabel = formatToolName(s.activeTool);
      return {
        ambientPose: entry.serious ? 'serious' : 'idle',
        prop: propForTool(s.activeTool),
        serious: Boolean(entry.serious),
        contextLabel: `${toolLabel}, ${stepNumber(s.toolStep)}`,
        showMeTarget: entry.target,
        proactiveRemarkId: entry.remark.id,
        proactiveSpeech: entry.remark.text,
        maxShowsPerDevice: 2,
        tapActions: capTapChips([
          { id: 'chip-show-tool', label: clipCopy.labels.showMe, icon: 'help', command: `show-me:${entry.target}` },
          { id: 'chip-search', label: clipCopy.labels.searchTools, icon: 'search', command: 'open-quick-actions' },
          { id: 'chip-more', label: clipCopy.labels.more, icon: 'menu', command: 'open-clip-menu' },
        ]),
        menuItems: [
          { id: 'rh-show-t', section: 'right-here', label: clipCopy.labels.showMe, icon: 'help', command: `show-me:${entry.target}` },
          { id: 'rh-find', section: 'right-here', label: clipCopy.labels.findInDoc, icon: 'search', command: 'open-find-doc' },
          { id: 'rh-changes', section: 'right-here', label: clipCopy.labels.openChanges, icon: 'layers', command: 'open-changes' },
        ],
      };
    },
  },
  {
    id: 'editor:active-tool',
    surface: 'editor',
    priority: 50,
    when: (s) => s.surface === 'editor',
    evaluate: (s) => {
      const toolLabel = formatToolName(s.activeTool === 'none' ? 'organize' : s.activeTool);
      const stepLabel = stepNumber(s.toolStep);
      const firstAction =
        s.activeTool === 'organize'
          ? { id: 'chip-rotate', label: 'Rotate page', icon: 'rotate' as const, command: 'rotate-current-page' }
          : s.changeCount > 0
          ? { id: 'chip-export', label: 'Export PDF', icon: 'export' as const, command: 'trigger-export', accent: true }
          : { id: 'chip-find', label: clipCopy.labels.findInDoc, icon: 'search' as const, command: 'open-find-doc' };

      return {
        ambientPose: 'idle',
        prop: propForTool(s.activeTool),
        contextLabel: `${toolLabel}, ${stepLabel}`,
        tapActions: capTapChips([
          firstAction,
          { id: 'chip-search', label: clipCopy.labels.searchTools, icon: 'search', command: 'open-quick-actions' },
          { id: 'chip-more', label: clipCopy.labels.more, icon: 'menu', command: 'open-clip-menu' },
        ]),
        menuItems: [
          { id: 'rh-find', section: 'right-here', label: clipCopy.labels.findInDoc, icon: 'search', command: 'open-find-doc' },
          { id: 'rh-changes', section: 'right-here', label: clipCopy.labels.openChanges, icon: 'layers', command: 'open-changes' },
          ...(s.zoomState !== 'fitted'
            ? [{ id: 'rh-fit', section: 'right-here' as const, label: clipCopy.labels.fitToScreen, icon: 'fit' as const, command: 'zoom-fit' }]
            : []),
        ],
      };
    },
  },
];
