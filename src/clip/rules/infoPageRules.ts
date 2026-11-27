import { ClipRule } from '../types';
import { clipCopy } from '../../copy';
import { capTapChips } from './helpers';

export const infoPageRules: ClipRule[] = [
  {
    id: 'info:serious-legal',
    surface: 'privacy',
    priority: 75,
    when: (s) => s.surface === 'privacy' || s.surface === 'security-model' || s.surface === 'terms',
    evaluate: (s) => {
      const label =
        s.surface === 'privacy'
          ? clipCopy.contextLabels.privacy.text
          : s.surface === 'security-model'
          ? clipCopy.contextLabels.securityModel.text
          : clipCopy.contextLabels.terms.text;
      return {
        ambientPose: 'serious',
        prop: 'none',
        serious: true,
        contextLabel: label,
        proactiveRemarkId: s.surface === 'privacy' ? clipCopy.remarks.infoPrivacy.id : undefined,
        proactiveSpeech: s.surface === 'privacy' ? clipCopy.remarks.infoPrivacy.text : undefined,
        tapActions: capTapChips([
          { id: 'chip-run-priv-check', label: clipCopy.labels.runPrivacyCheck, icon: 'shield', command: 'open-privacy-check' },
          { id: 'chip-ed', label: clipCopy.labels.openEditor, icon: 'file', command: 'navigate:/editor' },
          { id: 'chip-more', label: clipCopy.labels.more, icon: 'menu', command: 'open-clip-menu' },
        ]),
        menuItems: [
          { id: 'rh-priv-chk', section: 'right-here', label: clipCopy.labels.runPrivacyCheck, icon: 'shield', command: 'open-privacy-check' },
          { id: 'rh-sec', section: 'right-here', label: 'Security model', icon: 'shield', command: 'navigate:/security-model' },
          { id: 'rh-ed', section: 'right-here', label: clipCopy.labels.openEditor, icon: 'file', command: 'navigate:/editor' },
        ],
      };
    },
  },
  {
    id: 'info:404',
    surface: '404',
    priority: 62,
    when: (s) => s.surface === '404',
    evaluate: () => ({
      ambientPose: 'confused',
      prop: 'none',
      contextLabel: clipCopy.contextLabels.notFound.text,
      tapActions: capTapChips([
        { id: 'chip-ed', label: clipCopy.labels.openEditor, icon: 'file', command: 'navigate:/editor' },
        { id: 'chip-home', label: 'Home page', icon: 'compass', command: 'navigate:/' },
        { id: 'chip-search', label: clipCopy.labels.searchTools, icon: 'search', command: 'open-quick-actions' },
      ]),
      menuItems: [
        { id: 'rh-ed', section: 'right-here', label: clipCopy.labels.openEditor, icon: 'file', command: 'navigate:/editor' },
        { id: 'rh-home', section: 'right-here', label: 'Return Home', icon: 'compass', command: 'navigate:/' },
      ],
    }),
  },
  {
    id: 'info:diagnostics',
    surface: 'diagnostics',
    priority: 60,
    when: (s) => s.surface === 'diagnostics',
    evaluate: () => ({
      ambientPose: 'idle',
      prop: 'none',
      contextLabel: clipCopy.contextLabels.diagnostics.text,
      tapActions: capTapChips([
        { id: 'chip-priv-chk', label: clipCopy.labels.privacyCheck, icon: 'shield', command: 'open-privacy-check' },
        { id: 'chip-ed', label: clipCopy.labels.openEditor, icon: 'file', command: 'navigate:/editor' },
        { id: 'chip-more', label: clipCopy.labels.more, icon: 'menu', command: 'open-clip-menu' },
      ]),
      menuItems: [
        { id: 'rh-priv', section: 'right-here', label: clipCopy.labels.privacyCheck, icon: 'shield', command: 'open-privacy-check' },
        { id: 'rh-lab', section: 'right-here', label: 'Clip Lab', icon: 'compass', command: 'navigate:/clip-lab?debug=1' },
      ],
    }),
  },
  {
    id: 'info:standard',
    surface: 'about',
    priority: 55,
    when: (s) =>
      s.surface === 'about' ||
      s.surface === 'how-it-works' ||
      s.surface === 'faq' ||
      s.surface === 'contact' ||
      s.surface === 'clip-lab' ||
      s.surface === 'other',
    evaluate: (s, evalNow = Date.now()) => {
      const recentlyClosedFaq = s.lastFaqClosedAt > 0 && evalNow - s.lastFaqClosedAt < 3500;
      const map: Record<string, { label: string; pose: 'wave' | 'working' | 'thinking' | 'curious' | 'happy' }> = {
        about: { label: clipCopy.contextLabels.about.text, pose: 'wave' },
        'how-it-works': { label: clipCopy.contextLabels.howItWorks.text, pose: 'working' },
        faq: { label: clipCopy.contextLabels.faq.text, pose: s.faqItemOpen ? 'thinking' : recentlyClosedFaq ? 'happy' : 'thinking' },
        contact: { label: clipCopy.contextLabels.contact.text, pose: 'wave' },
        'clip-lab': { label: clipCopy.contextLabels.clipLab.text, pose: 'curious' },
      };
      const entry = map[s.surface] || { label: 'Paper Work', pose: 'idle' as const };
      return {
        ambientPose: entry.pose,
        contextLabel: entry.label,
        tapActions: capTapChips([
          { id: 'chip-ed', label: clipCopy.labels.openEditor, icon: 'file', command: 'navigate:/editor' },
          { id: 'chip-search', label: clipCopy.labels.searchTools, icon: 'search', command: 'open-quick-actions' },
          { id: 'chip-more', label: clipCopy.labels.more, icon: 'menu', command: 'open-clip-menu' },
        ]),
        menuItems: [
          { id: 'rh-ed', section: 'right-here', label: clipCopy.labels.openEditor, icon: 'file', command: 'navigate:/editor' },
          { id: 'rh-home', section: 'right-here', label: 'Home page', icon: 'compass', command: 'navigate:/' },
        ],
      };
    },
  },
];
