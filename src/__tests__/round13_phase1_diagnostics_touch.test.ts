import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'fs';
import path from 'path';
import {
  pointerLogger,
  isTapGesture,
  isDragGesture,
  TOUCH_CONSTANTS,
  getVisualViewportState,
} from '../services/touchFoundation';
import { frameSampler } from '../services/frameSampler';

describe('Round 13 — Phase 1: On-Device Diagnostics & Touch Foundation', () => {
  beforeEach(() => {
    pointerLogger.clear();
    frameSampler.reset();
  });

  // -------------------------------------------------------------
  // 1.1 Touch Foundation & Gesture Arbitration
  // -------------------------------------------------------------
  describe('Touch Foundation & Gesture Arbitration (Requirement 1.2)', () => {
    it('accurately distinguishes tap vs drag using 8px and 250ms thresholds', () => {
      // Tap: < 8px and <= 250ms
      expect(isTapGesture(3, 4, 150)).toBe(true); // dist = 5px
      expect(isTapGesture(0, 0, 50)).toBe(true);

      // Drag: >= 8px
      expect(isDragGesture(8, 0)).toBe(true);
      expect(isDragGesture(6, 6)).toBe(true); // dist = ~8.48px
      expect(isTapGesture(6, 6, 150)).toBe(false);

      // Timeout: > 250ms is not a tap
      expect(isTapGesture(2, 2, 300)).toBe(false);
      expect(TOUCH_CONSTANTS.DRAG_THRESHOLD_PX).toBe(8);
      expect(TOUCH_CONSTANTS.TAP_MAX_DURATION_MS).toBe(250);
      expect(TOUCH_CONSTANTS.MIN_TOUCH_TARGET_PX).toBe(44);
    });

    it('ring buffer records pointer events up to 50 capacity and provides retrieval', () => {
      expect(pointerLogger.getEvents()).toHaveLength(0);

      // Simulate 60 pointer events
      for (let i = 1; i <= 60; i++) {
        pointerLogger.record({
          type: 'pointermove',
          clientX: i * 5,
          clientY: i * 5,
          pointerId: 1,
          pointerType: 'touch',
          isPrimary: true,
          defaultPrevented: true,
          target: { tagName: 'DIV', id: `target-${i}`, className: 'canvas-layer' },
        } as unknown as PointerEvent);
      }

      const events = pointerLogger.getEvents();
      expect(events).toHaveLength(50); // Capped at 50
      expect(events[events.length - 1].x).toBe(300); // 60 * 5
      expect(events[0].id).toBe(11); // Oldest kept event is #11

      pointerLogger.clear();
      expect(pointerLogger.getEvents()).toHaveLength(0);
    });

    it('visualViewport state helper computes dimensions and keyboard detection', () => {
      const state = getVisualViewportState();
      expect(state).toHaveProperty('width');
      expect(state).toHaveProperty('height');
      expect(state).toHaveProperty('keyboardOpen');
      expect(typeof state.keyboardOpen).toBe('boolean');
    });
  });

  // -------------------------------------------------------------
  // 1.2 Frame Sampler & Fluidity Ratings
  // -------------------------------------------------------------
  describe('Frame Sampler & Fluidity Harness (Requirements 1.3 & F8)', () => {
    it('initializes and provides clean baseline metrics', () => {
      frameSampler.reset();
      const metrics = frameSampler.getMetrics();
      expect(metrics.fps).toBe(0);
      expect(metrics.totalFrames).toBe(0);
      expect(metrics.rating).toBe('OK');
    });

    it('rates performance as Smooth when >= 55 FPS and <= 5% dropped frames', () => {
      frameSampler.startSampling('test-smooth');

      // Inject simulated 60Hz frames (16.6ms intervals)
      const durations = (frameSampler as any).frameDurations;
      for (let i = 0; i < 60; i++) {
        durations.push(16.6);
      }
      (frameSampler as any).startTime = performance.now() - 1000;

      const metrics = frameSampler.stopSampling();
      expect(metrics.fps).toBeGreaterThanOrEqual(55);
      expect(metrics.droppedFramePct).toBeLessThanOrEqual(5);
      expect(metrics.rating).toBe('Smooth');
    });
  });

  // -------------------------------------------------------------
  // 1.3 Mobile Root Causes & Documentation
  // -------------------------------------------------------------
  describe('Mobile Root Causes & Documentation (Requirement 1.4)', () => {
    it('docs/MOBILE_ROOT_CAUSES.md exists and contains all required defect entries', () => {
      const filePath = path.resolve(process.cwd(), 'docs/MOBILE_ROOT_CAUSES.md');
      expect(fs.existsSync(filePath)).toBe(true);

      const content = fs.readFileSync(filePath, 'utf8');
      expect(content).toContain('Mascot (Clip) Drag Failure');
      expect(content).toContain('Inability to Rename Documents on Mobile');
      expect(content).toContain('Viewport Panning Swallowing Object Placement');
      expect(content).toContain('Unreliable Page Reordering');
      expect(content).toContain('Mobile Export Blocked');
      expect(content).toContain('PWA Web Share Target');
      expect(content).toContain('Heavy Monospace Typography');

      // Verifies structure: Symptom, Root Cause, Fix Applied, Evidence
      expect(content).toContain('Symptom');
      expect(content).toContain('Root Cause');
      expect(content).toContain('Fix Applied');
      expect(content).toContain('Evidence');
    });

    it('docs/PROCESSES.md defines standard contracts for all 18 processes', () => {
      const filePath = path.resolve(process.cwd(), 'docs/PROCESSES.md');
      expect(fs.existsSync(filePath)).toBe(true);

      const content = fs.readFileSync(filePath, 'utf8');
      expect(content).toContain('Production Definition of Done (P1)');
      expect(content).toContain('Process: Open File');
      expect(content).toContain('Process: Render & Navigate');
      expect(content).toContain('Process: Organize Pages');
      expect(content).toContain('Process: Annotate');
      expect(content).toContain('Process: Sign and Fill');
      expect(content).toContain('Process: Edit Text');
      expect(content).toContain('Process: Redact');
      expect(content).toContain('Process: Compress');
      expect(content).toContain('Process: Convert');
      expect(content).toContain('Process: Scan & OCR');
      expect(content).toContain('Process: Export');
      expect(content).toContain('Process: Rename');
      expect(content).toContain('Process: Download or Share');
      expect(content).toContain('Process: Install (PWA)');
      expect(content).toContain('Process: Offline Launch');
      expect(content).toContain('Process: Share-In');
      expect(content).toContain('Process: Settings & Storage');
      expect(content).toContain('Process: Error Recovery');
    });
  });
});
