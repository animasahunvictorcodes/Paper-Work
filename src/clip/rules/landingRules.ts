import { ClipRule } from '../types';
import { clipCopy } from '../../copy';
import { capTapChips } from './helpers';
import type { MascotProp } from '../../context/MascotContext';

const TOOL_SLUG_PROP_KEY: Record<string, { label: string; prop: MascotProp; toolQuery: string }> = {
  'merge-pdf': { label: 'Merge PDF', prop: 'merge', toolQuery: 'organize' },
  'split-pdf': { label: 'Split PDF', prop: 'split', toolQuery: 'organize' },
  'compress-pdf': { label: 'Compress PDF', prop: 'compress', toolQuery: 'compress' },
  'edit-pdf': { label: 'Edit PDF', prop: 'edit-text', toolQuery: 'edit-text' },
  'sign-pdf': { label: 'Sign PDF', prop: 'sign', toolQuery: 'sign' },
  'rotate-pdf': { label: 'Rotate PDF', prop: 'merge', toolQuery: 'organize' },
  'crop-pdf': { label: 'Crop PDF', prop: 'crop', toolQuery: 'crop' },
  'redact-pdf': { label: 'Redact PDF', prop: 'redact', toolQuery: 'redact' },
  'watermark-pdf': { label: 'Watermark PDF', prop: 'watermark', toolQuery: 'watermark' },
  'add-page-numbers': { label: 'Page Numbers', prop: 'page-numbers', toolQuery: 'page-numbers' },
  'unlock-pdf': { label: 'Unlock PDF', prop: 'unlock', toolQuery: 'unlock' },
  'protect-pdf': { label: 'Protect PDF', prop: 'unlock', toolQuery: 'protect' },
  'image-to-pdf': { label: 'Image to PDF', prop: 'image-to-pdf', toolQuery: 'convert&mode=to-pdf' },
  'pdf-to-image': { label: 'PDF to Image', prop: 'image-to-pdf', toolQuery: 'convert&mode=to-image' },
  'organize-pdf': { label: 'Organize PDF', prop: 'merge', toolQuery: 'organize' },
  'flatten-pdf': { label: 'Flatten PDF', prop: 'merge', toolQuery: 'convert&mode=flatten' },
  'delete-pdf-pages': { label: 'Delete Pages', prop: 'split', toolQuery: 'organize&action=delete' },
  'extract-pdf-pages': { label: 'Extract Pages', prop: 'split', toolQuery: 'organize&action=extract' },
  'pdf-to-text': { label: 'PDF to Text', prop: 'edit-text', toolQuery: 'convert&mode=text' },
  'txt-to-pdf': { label: 'Text to PDF', prop: 'edit-text', toolQuery: 'convert&mode=text' },
};

export const landingRules: ClipRule[] = [
  {
    id: 'landing:trade-offs',
    surface: 'landing',
    priority: 79,
    when: (s) => s.surface === 'landing' && s.marketingSection === 'section-trade-offs',
    evaluate: () => ({
      ambientPose: 'serious',
      prop: 'redact',
      serious: true,
      contextLabel: clipCopy.contextLabels.homeTradeOffs.text,
      proactiveRemarkId: clipCopy.remarks.landingTradeOffs.id,
      proactiveSpeech: clipCopy.remarks.landingTradeOffs.text,
      tapActions: capTapChips([
        { id: 'chip-priv-check', label: clipCopy.labels.privacyCheck, icon: 'shield', command: 'open-privacy-check' },
        { id: 'chip-limits', label: clipCopy.labels.seeLimits, icon: 'help', command: 'scroll-to:section-trade-offs' },
        { id: 'chip-more', label: clipCopy.labels.more, icon: 'menu', command: 'open-clip-menu' },
      ]),
      menuItems: [
        { id: 'rh-priv-chk', section: 'right-here', label: clipCopy.labels.privacyCheck, icon: 'shield', command: 'open-privacy-check' },
        { id: 'rh-sec', section: 'right-here', label: 'Security model', icon: 'shield', command: 'navigate:/security-model' },
      ],
    }),
  },
  {
    id: 'landing:hovered-tool',
    surface: 'landing',
    priority: 76,
    when: (s) => s.surface === 'landing' && Boolean(s.hoveredToolCardSlug),
    evaluate: (s) => {
      const slug = s.hoveredToolCardSlug || 'merge-pdf';
      const meta = TOOL_SLUG_PROP_KEY[slug] || {
        label: slug.replace(/-/g, ' '),
        prop: 'none' as MascotProp,
        toolQuery: 'organize',
      };
      return {
        ambientPose: 'curious',
        prop: meta.prop,
        contextLabel: `Home, ${meta.label}`,
        proactiveRemarkId: clipCopy.remarks.toolHovered.id,
        proactiveSpeech: clipCopy.remarks.toolHovered.text,
        tapActions: capTapChips([
          {
            id: 'chip-tool-sample',
            label: `${meta.label} sample`,
            icon: 'sparkles',
            command: `navigate:/editor?tool=${meta.toolQuery}&sample=1`,
          },
          { id: 'chip-open-tool', label: 'Tool guide', icon: 'wrench', command: `navigate:/${slug}` },
          { id: 'chip-more', label: clipCopy.labels.more, icon: 'menu', command: 'open-clip-menu' },
        ]),
        menuItems: [
          {
            id: 'rh-tool-sample',
            section: 'right-here',
            label: `Try ${meta.label} with sample`,
            icon: 'sparkles',
            command: `navigate:/editor?tool=${meta.toolQuery}&sample=1`,
          },
          { id: 'rh-tool', section: 'right-here', label: `Open ${meta.label} page`, icon: 'wrench', command: `navigate:/${slug}` },
        ],
      };
    },
  },
  {
    id: 'landing:cta-hesitate',
    surface: 'landing',
    priority: 74,
    when: (s) =>
      s.surface === 'landing' &&
      s.ctaHesitationCount >= 2 &&
      !s.hasShownHesitationNudge &&
      (s.marketingSection === 'section-hero' || s.marketingSection === 'section-final-cta'),
    evaluate: () => ({
      ambientPose: 'curious',
      pointDirection: 'left',
      contextLabel: clipCopy.contextLabels.homeFinalCta.text,
      proactiveRemarkId: clipCopy.remarks.landingCtaHesitate.id,
      proactiveSpeech: clipCopy.remarks.landingCtaHesitate.text,
      maxShowsPerDevice: 1,
      tapActions: capTapChips([
        { id: 'chip-sample', label: clipCopy.labels.openSample, icon: 'sparkles', command: 'open-sample' },
        { id: 'chip-editor', label: clipCopy.labels.openEditor, icon: 'file', command: 'navigate:/editor' },
        { id: 'chip-more', label: clipCopy.labels.more, icon: 'menu', command: 'open-clip-menu' },
      ]),
      menuItems: [
        { id: 'rh-sample', section: 'right-here', label: clipCopy.labels.openSample, icon: 'sparkles', command: 'open-sample' },
        { id: 'rh-ed', section: 'right-here', label: clipCopy.labels.openEditor, icon: 'file', command: 'navigate:/editor' },
      ],
    }),
  },
  {
    id: 'landing:cta-linger',
    surface: 'landing',
    priority: 71,
    when: (s) => s.surface === 'landing' && s.lingeringOnPrimaryCta,
    evaluate: () => ({
      ambientPose: 'happy',
      pointDirection: 'left',
      contextLabel: clipCopy.contextLabels.homeHero.text,
      proactiveRemarkId: clipCopy.remarks.landingCtaLinger.id,
      proactiveSpeech: clipCopy.remarks.landingCtaLinger.text,
      tapActions: capTapChips([
        { id: 'chip-sample', label: clipCopy.labels.openSample, icon: 'sparkles', command: 'open-sample' },
        { id: 'chip-editor', label: clipCopy.labels.openEditor, icon: 'file', command: 'navigate:/editor' },
        { id: 'chip-more', label: clipCopy.labels.more, icon: 'menu', command: 'open-clip-menu' },
      ]),
      menuItems: [
        { id: 'rh-sample', section: 'right-here', label: clipCopy.labels.openSample, icon: 'sparkles', command: 'open-sample' },
        { id: 'rh-ed', section: 'right-here', label: clipCopy.labels.openEditor, icon: 'file', command: 'navigate:/editor' },
      ],
    }),
  },
  {
    id: 'landing:saved-session',
    surface: 'landing',
    priority: 70,
    when: (s) =>
      s.surface === 'landing' &&
      s.hasSavedSession &&
      (!s.marketingSection || s.marketingSection === 'section-hero'),
    evaluate: () => ({
      ambientPose: 'wave',
      prop: 'sign',
      contextLabel: clipCopy.contextLabels.savedSession.text,
      proactiveRemarkId: clipCopy.remarks.landingSavedSession.id,
      proactiveSpeech: clipCopy.remarks.landingSavedSession.text,
      tapActions: capTapChips([
        { id: 'chip-restore', label: clipCopy.labels.restoreSession, icon: 'undo', command: 'navigate:/editor' },
        { id: 'chip-fresh', label: clipCopy.labels.startFresh, icon: 'file', command: 'clear-saved-session' },
        { id: 'chip-more', label: clipCopy.labels.more, icon: 'menu', command: 'open-clip-menu' },
      ]),
      menuItems: [
        { id: 'rh-restore', section: 'right-here', label: 'Restore last session', icon: 'undo', command: 'navigate:/editor' },
        { id: 'rh-fresh', section: 'right-here', label: 'Start fresh in editor', icon: 'file', command: 'clear-saved-session' },
      ],
    }),
  },
  {
    id: 'landing:tools-linger',
    surface: 'landing',
    priority: 64,
    when: (s) =>
      s.surface === 'landing' &&
      s.marketingSection === 'section-tools' &&
      s.lingeringOnToolsGrid &&
      !s.hoveredToolCardSlug,
    evaluate: () => ({
      ambientPose: 'curious',
      prop: 'merge',
      contextLabel: clipCopy.contextLabels.homeTools.text,
      proactiveRemarkId: clipCopy.remarks.landingToolsLinger.id,
      proactiveSpeech: clipCopy.remarks.landingToolsLinger.text,
      tapActions: capTapChips([
        { id: 'chip-merge', label: 'Merge PDF', icon: 'layers', command: 'navigate:/editor?tool=organize&sample=1' },
        { id: 'chip-sign', label: 'Sign PDF', icon: 'pen', command: 'navigate:/editor?tool=sign&sample=1' },
        { id: 'chip-compress', label: 'Compress PDF', icon: 'compress', command: 'navigate:/editor?tool=compress&sample=1' },
      ]),
      menuItems: [
        { id: 'rh-merge', section: 'right-here', label: 'Merge PDF with sample', icon: 'layers', command: 'navigate:/editor?tool=organize&sample=1' },
        { id: 'rh-sign', section: 'right-here', label: 'Sign PDF with sample', icon: 'pen', command: 'navigate:/editor?tool=sign&sample=1' },
        { id: 'rh-compress', section: 'right-here', label: 'Compress PDF with sample', icon: 'compress', command: 'navigate:/editor?tool=compress&sample=1' },
      ],
    }),
  },
  {
    id: 'landing:section-tools',
    surface: 'landing',
    priority: 60,
    when: (s) => s.surface === 'landing' && s.marketingSection === 'section-tools',
    evaluate: () => ({
      ambientPose: 'working',
      prop: 'merge',
      contextLabel: clipCopy.contextLabels.homeTools.text,
      proactiveRemarkId: clipCopy.remarks.landingTools.id,
      proactiveSpeech: clipCopy.remarks.landingTools.text,
      tapActions: capTapChips([
        { id: 'chip-merge', label: 'Merge PDF', icon: 'layers', command: 'navigate:/merge-pdf' },
        { id: 'chip-sign', label: 'Sign PDF', icon: 'pen', command: 'navigate:/sign-pdf' },
        { id: 'chip-search', label: clipCopy.labels.searchTools, icon: 'search', command: 'open-quick-actions' },
      ]),
      menuItems: [
        { id: 'rh-merge', section: 'right-here', label: 'Open Merge PDF', icon: 'layers', command: 'navigate:/merge-pdf' },
        { id: 'rh-sign', section: 'right-here', label: 'Open Sign PDF', icon: 'pen', command: 'navigate:/sign-pdf' },
        { id: 'rh-search', section: 'right-here', label: clipCopy.labels.searchTools, icon: 'search', command: 'open-quick-actions' },
      ],
    }),
  },
  {
    id: 'landing:section-how-it-works',
    surface: 'landing',
    priority: 58,
    when: (s) => s.surface === 'landing' && s.marketingSection === 'section-how-it-works',
    evaluate: (s) => {
      const stepLabels: Record<number, string> = {
        1: 'Step 1: Drop PDF',
        2: 'Step 2: Edit locally',
        3: 'Step 3: Export',
      };
      const stepNum = s.activeHowItWorksStep;
      return {
        ambientPose: stepNum > 0 ? 'working' : 'happy',
        pointDirection: stepNum > 0 ? 'left' : null,
        contextLabel: stepLabels[stepNum] || clipCopy.contextLabels.homeHowItWorks.text,
        proactiveRemarkId: clipCopy.remarks.landingHow.id,
        proactiveSpeech: clipCopy.remarks.landingHow.text,
        tapActions: capTapChips([
          { id: 'chip-how', label: 'Full pipeline', icon: 'compass', command: 'navigate:/how-it-works' },
          { id: 'chip-editor', label: clipCopy.labels.openEditor, icon: 'file', command: 'navigate:/editor' },
          { id: 'chip-more', label: clipCopy.labels.more, icon: 'menu', command: 'open-clip-menu' },
        ]),
        menuItems: [
          { id: 'rh-how', section: 'right-here', label: 'Read How it works', icon: 'compass', command: 'navigate:/how-it-works' },
          { id: 'rh-ed', section: 'right-here', label: clipCopy.labels.openEditor, icon: 'file', command: 'navigate:/editor' },
        ],
      };
    },
  },
  {
    id: 'landing:section-faq',
    surface: 'landing',
    priority: 56,
    when: (s) => s.surface === 'landing' && s.marketingSection === 'section-faq',
    evaluate: (s, evalNow = Date.now()) => {
      const recentlyClosed = s.lastFaqClosedAt > 0 && evalNow - s.lastFaqClosedAt < 3500;
      return {
        ambientPose: s.faqItemOpen ? 'thinking' : recentlyClosed ? 'happy' : 'thinking',
        contextLabel: clipCopy.contextLabels.homeFaq.text,
        tapActions: capTapChips([
          { id: 'chip-faq', label: clipCopy.labels.jumpFullFaq, icon: 'help', command: 'navigate:/faq' },
          { id: 'chip-editor', label: clipCopy.labels.openEditor, icon: 'file', command: 'navigate:/editor' },
          { id: 'chip-more', label: clipCopy.labels.more, icon: 'menu', command: 'open-clip-menu' },
        ]),
        menuItems: [
          { id: 'rh-faq', section: 'right-here', label: clipCopy.labels.jumpFullFaq, icon: 'help', command: 'navigate:/faq' },
          { id: 'rh-ed', section: 'right-here', label: clipCopy.labels.openEditor, icon: 'file', command: 'navigate:/editor' },
        ],
      };
    },
  },
  {
    id: 'landing:section-final-cta',
    surface: 'landing',
    priority: 55,
    when: (s) => s.surface === 'landing' && s.marketingSection === 'section-final-cta',
    evaluate: () => ({
      ambientPose: 'delighted',
      pointDirection: 'left',
      contextLabel: clipCopy.contextLabels.homeFinalCta.text,
      proactiveRemarkId: clipCopy.remarks.landingFinalCta.id,
      proactiveSpeech: clipCopy.remarks.landingFinalCta.text,
      tapActions: capTapChips([
        { id: 'chip-editor', label: clipCopy.labels.openEditor, icon: 'file', command: 'navigate:/editor' },
        { id: 'chip-sample', label: clipCopy.labels.openSample, icon: 'sparkles', command: 'open-sample' },
        { id: 'chip-more', label: clipCopy.labels.more, icon: 'menu', command: 'open-clip-menu' },
      ]),
      menuItems: [
        { id: 'rh-ed', section: 'right-here', label: clipCopy.labels.openEditor, icon: 'file', command: 'navigate:/editor' },
        { id: 'rh-sample', section: 'right-here', label: clipCopy.labels.openSample, icon: 'sparkles', command: 'open-sample' },
      ],
    }),
  },
  {
    id: 'landing:section-other',
    surface: 'landing',
    priority: 52,
    when: (s) =>
      s.surface === 'landing' &&
      (s.marketingSection === 'section-what-you-get' || s.marketingSection === 'section-meet-clip'),
    evaluate: (s) => {
      const isMeet = s.marketingSection === 'section-meet-clip';
      return {
        ambientPose: isMeet ? 'wave' : 'proud',
        contextLabel: isMeet
          ? clipCopy.contextLabels.homeMeetClip.text
          : clipCopy.contextLabels.homeWhatYouGet.text,
        tapActions: capTapChips([
          { id: 'chip-editor', label: clipCopy.labels.openEditor, icon: 'file', command: 'navigate:/editor' },
          { id: 'chip-sample', label: clipCopy.labels.openSample, icon: 'sparkles', command: 'open-sample' },
          { id: 'chip-more', label: clipCopy.labels.more, icon: 'menu', command: 'open-clip-menu' },
        ]),
        menuItems: [
          { id: 'rh-ed', section: 'right-here', label: clipCopy.labels.openEditor, icon: 'file', command: 'navigate:/editor' },
          { id: 'rh-faq', section: 'right-here', label: clipCopy.labels.jumpFullFaq, icon: 'help', command: 'navigate:/faq' },
        ],
      };
    },
  },
  {
    id: 'landing:hero-default',
    surface: 'landing',
    priority: 40,
    when: (s) => s.surface === 'landing',
    evaluate: (s) => ({
      ambientPose: s.isFirstVisit ? 'wave' : 'idle',
      prop: 'sign',
      contextLabel: clipCopy.contextLabels.homeHero.text,
      proactiveRemarkId: s.isFirstVisit
        ? clipCopy.remarks.landingFirstHero.id
        : clipCopy.remarks.landingReturnHero.id,
      proactiveSpeech: s.isFirstVisit
        ? clipCopy.remarks.landingFirstHero.text
        : clipCopy.remarks.landingReturnHero.text,
      tapActions: capTapChips([
        { id: 'chip-sample', label: clipCopy.labels.openSample, icon: 'sparkles', command: 'open-sample' },
        { id: 'chip-editor', label: clipCopy.labels.openEditor, icon: 'file', command: 'navigate:/editor' },
        { id: 'chip-more', label: clipCopy.labels.more, icon: 'menu', command: 'open-clip-menu' },
      ]),
      menuItems: [
        { id: 'rh-ed', section: 'right-here', label: clipCopy.labels.openEditor, icon: 'file', command: 'navigate:/editor' },
        { id: 'rh-sample', section: 'right-here', label: clipCopy.labels.openSample, icon: 'sparkles', command: 'open-sample' },
        { id: 'rh-tools', section: 'right-here', label: 'Browse tools', icon: 'layers', command: 'scroll-to:section-tools' },
      ],
    }),
  },
];
