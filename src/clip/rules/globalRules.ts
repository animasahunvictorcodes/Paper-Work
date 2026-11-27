import { ClipRule } from '../types';
import { clipCopy } from '../../copy';
import { capTapChips } from './helpers';

export const globalRules: ClipRule[] = [
  {
    id: 'global:error',
    surface: 'global',
    priority: 100,
    when: (s) => s.recentError !== null || s.exportState === 'error',
    evaluate: () => ({
      ambientPose: 'confused',
      prop: 'none',
      serious: true,
      contextLabel: clipCopy.contextLabels.editorError.text,
      tapActions: capTapChips([
        { id: 'chip-what-happened', label: clipCopy.labels.whatHappened, icon: 'help', command: 'show-error-details' },
        { id: 'chip-recover', label: clipCopy.labels.recoverReset, icon: 'wrench', command: 'recover-session' },
        { id: 'chip-more', label: clipCopy.labels.more, icon: 'menu', command: 'open-clip-menu' },
      ]),
      menuItems: [
        { id: 'rh-what', section: 'right-here', label: clipCopy.labels.whatHappened, icon: 'help', command: 'show-error-details' },
        { id: 'rh-rec', section: 'right-here', label: clipCopy.labels.recoverReset, icon: 'wrench', command: 'recover-session' },
      ],
    }),
  },
  {
    id: 'global:offline',
    surface: 'global',
    priority: 86,
    when: (s) => !s.isOnline,
    evaluate: () => ({
      ambientPose: 'curious',
      prop: 'offline',
      contextLabel: clipCopy.contextLabels.editorOffline.text,
      proactiveRemarkId: clipCopy.remarks.editorOffline.id,
      proactiveSpeech: clipCopy.remarks.editorOffline.text,
      tapActions: capTapChips([
        { id: 'chip-storage', label: clipCopy.labels.checkStorage, icon: 'offline', command: 'open-storage-settings' },
        { id: 'chip-search', label: clipCopy.labels.searchTools, icon: 'search', command: 'open-quick-actions' },
        { id: 'chip-more', label: clipCopy.labels.more, icon: 'menu', command: 'open-clip-menu' },
      ]),
      menuItems: [
        { id: 'rh-offline', section: 'right-here', label: clipCopy.labels.checkStorage, icon: 'offline', command: 'open-storage-settings' },
        { id: 'rh-search', section: 'right-here', label: clipCopy.labels.searchTools, icon: 'search', command: 'open-quick-actions' },
      ],
    }),
  },
  {
    id: 'global:fallback',
    surface: 'global',
    priority: 1,
    when: () => true,
    evaluate: () => ({
      ambientPose: 'idle',
      prop: 'none',
      contextLabel: 'Paper Work',
      tapActions: capTapChips([
        { id: 'chip-ed', label: clipCopy.labels.openEditor, icon: 'file', command: 'navigate:/editor' },
        { id: 'chip-search', label: clipCopy.labels.searchTools, icon: 'search', command: 'open-quick-actions' },
        { id: 'chip-more', label: clipCopy.labels.more, icon: 'menu', command: 'open-clip-menu' },
      ]),
      menuItems: [
        { id: 'rh-ed', section: 'right-here', label: clipCopy.labels.openEditor, icon: 'file', command: 'navigate:/editor' },
      ],
    }),
  },
];
