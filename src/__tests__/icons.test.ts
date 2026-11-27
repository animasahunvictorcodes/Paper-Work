import { describe, it, expect } from 'vitest';
import { iconMap } from '../components/common/iconMap';

describe('P2.3: Icon System & Uniqueness Invariants', () => {
  it('Every toolbar tool has a distinct, unique icon component (no duplicates)', () => {
    const toolbarToolKeys = [
      'organize',
      'annotate',
      'sign',
      'editText',
      'redact',
      'compress',
      'convert',
      'crop',
      'watermark',
      'pageNumbers',
      'unlock',
      'thumbnailsPanel',
      'propertiesPanel',
      'changes',
      'settings',
      'undo',
      'redo',
      'search',
      'help',
      'export',
      'more',
    ] as const;

    const seenComponents = new Map<any, string>();
    const duplicatePairs: string[] = [];

    for (const key of toolbarToolKeys) {
      const comp = iconMap[key];
      expect(comp).toBeDefined();

      if (seenComponents.has(comp)) {
        duplicatePairs.push(`"${key}" shares icon component with "${seenComponents.get(comp)}"`);
      } else {
        seenComponents.set(comp, key);
      }
    }

    expect(duplicatePairs).toEqual([]);
  });

  it('Annotate and Edit Text have completely distinct, meaningful icons', () => {
    expect(iconMap.annotate).not.toBe(iconMap.editText);
    // Annotate uses Highlighter, Edit Text uses TextCursorInput
    expect((iconMap.annotate as any).displayName || iconMap.annotate.name).toContain('Highlighter');
    expect((iconMap.editText as any).displayName || iconMap.editText.name).toContain('TextCursorInput');
  });

  it('Thumbnails panel and Organize have distinct icons (PanelLeft vs LayoutGrid)', () => {
    expect(iconMap.thumbnailsPanel).not.toBe(iconMap.organize);
    expect((iconMap.thumbnailsPanel as any).displayName || iconMap.thumbnailsPanel.name).toContain('PanelLeft');
    expect((iconMap.organize as any).displayName || iconMap.organize.name).toContain('LayoutGrid');
  });

  it('M2.1: Phone bottom nav icons are distinct from central iconMap (Pages, Annotate, Sign, Edit, Redact, More)', () => {
    const bottomNavIcons = [
      iconMap.organize,
      iconMap.annotate,
      iconMap.sign,
      iconMap.editText,
      iconMap.redact,
      iconMap.more,
    ];
    const uniqueIcons = new Set(bottomNavIcons);
    expect(uniqueIcons.size).toBe(6);
    expect((iconMap.organize as any).displayName || iconMap.organize.name).toContain('LayoutGrid');
    expect((iconMap.annotate as any).displayName || iconMap.annotate.name).toContain('Highlighter');
    expect((iconMap.sign as any).displayName || iconMap.sign.name).toContain('PenLine');
    expect((iconMap.editText as any).displayName || iconMap.editText.name).toContain('TextCursorInput');
    expect((iconMap.redact as any).displayName || iconMap.redact.name).toContain('EyeOff');
    expect((iconMap.more as any).displayName || iconMap.more.name).toContain('Ellipsis');
  });
});
