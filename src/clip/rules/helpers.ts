import { ClipActionChip, ClipMenuItemSpec, ClipSituation } from '../types';
import { clipCopy } from '../../copy';

export function buildMenuForSituation(
  s: ClipSituation,
  rightHereItems: ClipMenuItemSpec[]
): ClipMenuItemSpec[] {
  const items: ClipMenuItemSpec[] = [];

  // 1. Right here (up to 3 context items)
  items.push(...rightHereItems.slice(0, 3));

  // 2. Help
  if (s.hasExplainableTargets) {
    items.push({
      id: 'help-explain',
      section: 'help',
      label: clipCopy.labels.explainMode,
      icon: 'compass',
      command: 'toggle-explain',
    });
  }

  if (s.hasTourOnSurface) {
    items.push({
      id: 'help-tour',
      section: 'help',
      label: clipCopy.labels.replayTour,
      icon: 'help',
      command: 'replay-tour',
    });
  }

  if (s.hardwareKeyboardLikely && s.formFactor !== 'phone') {
    items.push({
      id: 'help-shortcuts',
      section: 'help',
      label: clipCopy.labels.keyboardShortcuts,
      shortcut: '?',
      icon: 'keyboard',
      command: 'open-shortcuts',
    });
  }

  items.push({
    id: 'help-quick-actions',
    section: 'help',
    label: clipCopy.labels.quickActions,
    shortcut: s.hardwareKeyboardLikely && s.formFactor !== 'phone' ? 'Ctrl+K' : undefined,
    icon: 'search',
    command: 'open-quick-actions',
  });

  // 3. Clip controls (proactivity, hush, move, memory are rendered as structured controls too, plus items if needed)
  items.push({
    id: 'clip-hush',
    section: 'clip',
    label: clipCopy.labels.hushClip,
    sublabel: s.hushClip ? 'Muted' : 'Active',
    icon: 'eye',
    command: 'toggle-hush',
    active: s.hushClip,
  });

  items.push({
    id: 'clip-reset-memory',
    section: 'clip',
    label: clipCopy.labels.resetMemory,
    icon: 'trash',
    command: 'reset-memory',
  });

  // 4. App
  if (!s.isStandalone) {
    if (s.isInstallable) {
      items.push({
        id: 'app-install',
        section: 'app',
        label: clipCopy.labels.installApp,
        icon: 'download',
        command: 'install-app',
      });
    } else if (s.isIOS) {
      items.push({
        id: 'app-ios-install',
        section: 'app',
        label: clipCopy.labels.iosInstallSteps,
        sublabel: clipCopy.labels.iosInstallHint,
        icon: 'download',
        command: 'ios-install-help',
      });
    }
  }

  items.push({
    id: 'app-settings',
    section: 'app',
    label: clipCopy.labels.settings,
    icon: 'sliders',
    command: 'open-settings',
  });

  if (s.isDebugMode) {
    items.push({
      id: 'app-diagnostics',
      section: 'app',
      label: clipCopy.labels.diagnostics,
      icon: 'wrench',
      command: 'open-diagnostics',
    });
  }

  return items;
}

export function capTapChips(chips: ClipActionChip[]): ClipActionChip[] {
  return chips.slice(0, 3);
}
