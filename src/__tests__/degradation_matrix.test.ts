import { describe, it, expect } from 'vitest';
import { BrowserFeatureDetector } from '../services/browserCapabilities';

describe('Requirement 0.6: Graceful Degradation Matrix & Fallback Tests', () => {
  it('0.6a: Verifies all 11 optional capabilities are tracked in degradation matrix', () => {
    const matrix = BrowserFeatureDetector.getDegradationMatrix();
    expect(matrix).toHaveLength(11);

    const requiredIds = [
      'webgpu_ai',
      'camera',
      'wasm',
      'worker',
      'persistent_storage',
      'web_share',
      'clipboard',
      'orientation_lock',
      'fullscreen',
      'pwa_install',
      'wake_lock',
    ];

    const actualIds = matrix.map((item) => item.id);
    for (const id of requiredIds) {
      expect(actualIds).toContain(id);
    }
  });

  it('0.6b: Every capability provides a non-empty fallback description and human-friendly user message', () => {
    const matrix = BrowserFeatureDetector.getDegradationMatrix();
    for (const item of matrix) {
      expect(item.name.length).toBeGreaterThan(0);
      expect(item.fallbackDescription.length).toBeGreaterThan(10);
      expect(item.userMessage.length).toBeGreaterThan(10);

      // Verify no raw code or developer exceptions leak into user messages
      expect(item.userMessage).not.toMatch(/TypeError|undefined|null|Error:|throw/);
    }
  });

  it('0.6c: Audit report includes degradationMatrix alongside core browser capabilities', () => {
    const report = BrowserFeatureDetector.audit();
    expect(report.degradationMatrix).toBeDefined();
    expect(Array.isArray(report.degradationMatrix)).toBe(true);
    expect(report.degradationMatrix.length).toBe(11);
  });
});
