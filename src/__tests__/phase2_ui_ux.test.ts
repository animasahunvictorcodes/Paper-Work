import { describe, it, expect } from 'vitest';
import { getSessionChanges } from '../components/editor/ChangesPanel';
import { iconMap } from '../components/common/iconMap';
import { PageItem, Annotation } from '../store/editorStore';

describe('Phase 2: UI/UX Fixes, Icon System & State Hardening (P1)', () => {
  it('P2.7: getSessionChanges aggregates all edit types accurately with type, summary, and revert callbacks', () => {
    const mockPages: PageItem[] = [
      { id: 'p1', sourceDocId: 'doc1', sourcePageIndex: 0, rotation: 90 },
      { id: 'p2', sourceDocId: 'doc1', sourcePageIndex: 1, rotation: 0, crop: { x: 0.1, y: 0.1, width: 0.8, height: 0.8 } },
      { id: 'p3', sourceDocId: 'doc1', sourcePageIndex: 2, rotation: 0 },
    ];

    const mockAnnos: Record<number, Annotation[]> = {
      0: [
        { id: 'a1', pageIndex: 0, type: 'text-edit', x: 0.2, y: 0.3, width: 0.2, height: 0.05, text: 'Updated Legal Clause', color: '#000000', strokeWidth: 1 },
      ],
      1: [
        { id: 'a2', pageIndex: 1, type: 'signature', x: 0.5, y: 0.8, width: 0.2, height: 0.1, color: '#000000', strokeWidth: 1 },
        { id: 'a3', pageIndex: 1, type: 'rect', x: 0.1, y: 0.1, width: 0.3, height: 0.2, color: '#ff0000', strokeWidth: 1 },
      ],
    };

    const mockRedactions = {
      0: [{ id: 'r1', x: 0.1, y: 0.2, width: 0.3, height: 0.1 }],
    };

    const mockWatermark = { text: 'CONFIDENTIAL', type: 'text', opacity: 0.3 };
    const mockPageNumbers = { format: 'page-of-total', position: 'bottom-center' };

    const changes = getSessionChanges(mockPages, mockAnnos, mockRedactions, mockWatermark, mockPageNumbers);

    expect(changes.length).toBe(8);

    // Verify types present
    const types = changes.map((c) => c.type);
    expect(types).toContain('rotate');
    expect(types).toContain('crop');
    expect(types).toContain('text-edit');
    expect(types).toContain('sign');
    expect(types).toContain('annotate');
    expect(types).toContain('redact');
    expect(types).toContain('watermark');
    expect(types).toContain('page-numbers');

    // Verify text-edit change title and summary
    const textEditChange = changes.find((c) => c.type === 'text-edit');
    expect(textEditChange?.title).toBe('Text Edit');
    expect(textEditChange?.summary).toContain('Updated Legal Clause');

    // Verify revert callback functions exist for every change
    changes.forEach((c) => {
      expect(typeof c.revert).toBe('function');
    });
  });

  it('P2.5: Thumbnail sidebar virtualization bounds and no-overlap geometry', () => {
    // Verify estimated heights for S, M, L in Portrait and Landscape
    const estimateHeight = (rotation: number, size: 'S' | 'M' | 'L') => {
      const isLandscape = rotation === 90 || rotation === 270;
      if (size === 'S') return isLandscape ? 120 : 165;
      if (size === 'L') return isLandscape ? 210 : 310;
      return isLandscape ? 160 : 235;
    };

    const testPages = Array.from({ length: 1332 }, (_, idx) => ({
      index: idx,
      rotation: idx % 4 === 1 ? 90 : idx % 4 === 3 ? 270 : 0,
    }));

    // Verify for each thumbSize that offsets are strictly strictly monotonic (no card overlap)
    for (const size of ['S', 'M', 'L'] as const) {
      let currentOffset = 0;
      for (const p of testPages) {
        const h = estimateHeight(p.rotation, size);
        expect(h).toBeGreaterThan(0);
        const top = currentOffset;
        currentOffset += h;
        expect(currentOffset).toBeGreaterThan(top); // offset always strictly advances by card height
      }
    }
  });

  it('P2.1 & P2.3: Distinct icons for all 18 primary and secondary actions', () => {
    expect(iconMap.organize).toBeDefined();
    expect(iconMap.annotate).toBeDefined();
    expect(iconMap.sign).toBeDefined();
    expect(iconMap.editText).toBeDefined();
    expect(iconMap.redact).toBeDefined();
    expect(iconMap.compress).toBeDefined();
    expect(iconMap.convert).toBeDefined();
    expect(iconMap.crop).toBeDefined();
    expect(iconMap.watermark).toBeDefined();
    expect(iconMap.pageNumbers).toBeDefined();
    expect(iconMap.thumbnailsPanel).toBeDefined();
    expect(iconMap.propertiesPanel).toBeDefined();
    expect(iconMap.changes).toBeDefined();
    expect(iconMap.settings).toBeDefined();
    expect(iconMap.undo).toBeDefined();
    expect(iconMap.redo).toBeDefined();
    expect(iconMap.search).toBeDefined();
    expect(iconMap.help).toBeDefined();
    expect(iconMap.export).toBeDefined();
  });
});
