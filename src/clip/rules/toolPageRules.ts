import type { MascotExpression, MascotProp } from '../../context/MascotContext';
import { ClipRule } from '../types';
import { clipCopy } from '../../copy';
import { capTapChips } from './helpers';

interface ToolPageMeta {
  label: string;
  prop: MascotProp;
  editorUrl: string;
  sampleUrl: string;
  serious?: boolean;
  honestNote?: { id: string; text: string };
}

export const TOOL_PAGE_META: Record<string, ToolPageMeta> = {
  'merge-pdf': { label: 'Merge PDF page', prop: 'merge', editorUrl: '/editor?tool=organize', sampleUrl: '/editor?tool=organize&sample=1' },
  'split-pdf': { label: 'Split PDF page', prop: 'split', editorUrl: '/editor?tool=organize', sampleUrl: '/editor?tool=organize&sample=1' },
  'compress-pdf': { label: 'Compress PDF page', prop: 'compress', editorUrl: '/editor?tool=compress', sampleUrl: '/editor?tool=compress&sample=1' },
  'edit-pdf': { label: 'Edit PDF page', prop: 'edit-text', editorUrl: '/editor?tool=edit-text', sampleUrl: '/editor?tool=edit-text&sample=1' },
  'sign-pdf': {
    label: 'Sign PDF page',
    prop: 'sign',
    editorUrl: '/editor?tool=sign',
    sampleUrl: '/editor?tool=sign&sample=1',
    honestNote: { id: clipCopy.remarks.toolPageSignHonest.id, text: clipCopy.remarks.toolPageSignHonest.text },
  },
  'rotate-pdf': { label: 'Rotate PDF page', prop: 'merge', editorUrl: '/editor?tool=organize', sampleUrl: '/editor?tool=organize&sample=1' },
  'crop-pdf': { label: 'Crop PDF page', prop: 'crop', editorUrl: '/editor?tool=crop', sampleUrl: '/editor?tool=crop&sample=1' },
  'watermark-pdf': { label: 'Watermark PDF page', prop: 'watermark', editorUrl: '/editor?tool=watermark', sampleUrl: '/editor?tool=watermark&sample=1' },
  'add-page-numbers': { label: 'Add Page Numbers page', prop: 'page-numbers', editorUrl: '/editor?tool=page-numbers', sampleUrl: '/editor?tool=page-numbers&sample=1' },
  'redact-pdf': { label: 'Redact PDF page', prop: 'redact', editorUrl: '/editor?tool=redact', sampleUrl: '/editor?tool=redact&sample=1', serious: true },
  'unlock-pdf': {
    label: 'Unlock PDF page',
    prop: 'unlock',
    editorUrl: '/editor?tool=unlock',
    sampleUrl: '/editor?tool=unlock&sample=1',
    serious: true,
    honestNote: { id: clipCopy.remarks.toolPageUnlockHonest.id, text: clipCopy.remarks.toolPageUnlockHonest.text },
  },
  'protect-pdf': {
    label: 'Protect PDF page',
    prop: 'unlock',
    editorUrl: '/editor?tool=protect',
    sampleUrl: '/editor?tool=protect&sample=1',
    serious: true,
    honestNote: { id: clipCopy.remarks.toolPageUnlockHonest.id, text: clipCopy.remarks.toolPageUnlockHonest.text },
  },
  'image-to-pdf': { label: 'Image to PDF page', prop: 'image-to-pdf', editorUrl: '/editor?tool=convert&mode=to-pdf', sampleUrl: '/editor?tool=convert&mode=to-pdf&sample=1' },
  'pdf-to-image': { label: 'PDF to Image page', prop: 'image-to-pdf', editorUrl: '/editor?tool=convert&mode=to-image', sampleUrl: '/editor?tool=convert&mode=to-image&sample=1' },
  'organize-pdf': { label: 'Organize PDF page', prop: 'merge', editorUrl: '/editor?tool=organize', sampleUrl: '/editor?tool=organize&sample=1' },
  'flatten-pdf': { label: 'Flatten PDF page', prop: 'merge', editorUrl: '/editor?tool=convert&mode=flatten', sampleUrl: '/editor?tool=convert&mode=flatten&sample=1' },
  'delete-pdf-pages': { label: 'Delete PDF Pages', prop: 'split', editorUrl: '/editor?tool=organize&action=delete', sampleUrl: '/editor?tool=organize&action=delete&sample=1' },
  'extract-pdf-pages': { label: 'Extract PDF Pages', prop: 'split', editorUrl: '/editor?tool=organize&action=extract', sampleUrl: '/editor?tool=organize&action=extract&sample=1' },
  'pdf-to-text': { label: 'PDF to Text page', prop: 'edit-text', editorUrl: '/editor?tool=convert&mode=text', sampleUrl: '/editor?tool=convert&mode=text&sample=1' },
  'txt-to-pdf': { label: 'TXT to PDF page', prop: 'edit-text', editorUrl: '/editor?tool=convert&mode=text', sampleUrl: '/editor?tool=convert&mode=text&sample=1' },
};

export const toolPageRules: ClipRule[] = [
  {
    id: 'tool-page:matched',
    surface: 'tool-page',
    priority: 65,
    when: (s) => s.surface === 'tool-page',
    evaluate: (s, evalNow = Date.now()) => {
      const slug = s.toolSlug || 'merge-pdf';
      const meta = TOOL_PAGE_META[slug] || {
        label: `${slug.replace(/-/g, ' ')} page`,
        prop: 'none' as MascotProp,
        editorUrl: '/editor',
        sampleUrl: '/editor?sample=1',
        serious: false,
      };
      const serious = Boolean(meta.serious);
      const recentlyClosedFaq = s.lastFaqClosedAt > 0 && evalNow - s.lastFaqClosedAt < 3500;

      let pose: MascotExpression = serious ? 'serious' : 'working';
      if (!serious) {
        if (s.faqItemOpen || s.toolPageSection === 'faq') pose = 'thinking';
        else if (recentlyClosedFaq || s.toolPageSection === 'cta') pose = 'happy';
        else if (s.toolPageSection === 'benefits') pose = 'proud';
      }

      const remarkId = meta.honestNote
        ? meta.honestNote.id
        : serious
        ? clipCopy.remarks.toolPageSerious.id
        : clipCopy.remarks.toolPageStandard.id;
      const remarkText = meta.honestNote
        ? meta.honestNote.text
        : serious
        ? clipCopy.remarks.toolPageSerious.text
        : clipCopy.remarks.toolPageStandard.text;

      return {
        ambientPose: pose,
        prop: meta.prop,
        serious,
        contextLabel: meta.label,
        proactiveRemarkId: remarkId,
        proactiveSpeech: remarkText,
        tapActions: capTapChips([
          { id: 'chip-launch-tool', label: clipCopy.labels.openInEditor, icon: 'wrench', command: `navigate:${meta.editorUrl}` },
          { id: 'chip-sample-tool', label: clipCopy.labels.tryWithSample, icon: 'sparkles', command: `navigate:${meta.sampleUrl}` },
          { id: 'chip-how-tool', label: clipCopy.labels.howItWorks, icon: 'help', command: s.toolPageSection === 'steps' ? 'navigate:/how-it-works' : 'scroll-to:tool-steps' },
        ]),
        menuItems: [
          { id: 'rh-launch', section: 'right-here', label: clipCopy.labels.openInEditor, icon: 'wrench', command: `navigate:${meta.editorUrl}` },
          { id: 'rh-sample', section: 'right-here', label: clipCopy.labels.tryWithSample, icon: 'sparkles', command: `navigate:${meta.sampleUrl}` },
          { id: 'rh-how', section: 'right-here', label: clipCopy.labels.howItWorks, icon: 'help', command: 'scroll-to:tool-steps' },
        ],
      };
    },
  },
];
