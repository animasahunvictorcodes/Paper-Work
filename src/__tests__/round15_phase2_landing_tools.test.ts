import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'fs';
import path from 'path';
import {
  evaluateClipSituation,
  evaluateProactiveAllowance,
  getDefaultSituation,
  markProactiveRemarkShown,
  clearAllClipMemory,
  resolveSurfaceFromPath,
  setSessionProactivityOverride,
} from '../clip/rules';
import { toolsData } from '../data/tools';

const NOW = 1_750_000_000_000;

function makeMemoryStorageMock() {
  const store = new Map<string, string>();
  return {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
    clear: () => {
      store.clear();
    },
  };
}

describe('Round 15 Phase 2: Landing Page, Tool Pages & Info Surface Clip Awareness', () => {
  beforeEach(() => {
    (globalThis as unknown as { window?: Record<string, unknown> }).window = {
      localStorage: makeMemoryStorageMock(),
    };
    clearAllClipMemory();
    setSessionProactivityOverride(null);
  });

  describe('2.1 Landing Page Scenarios', () => {
    it('greets first-time visitors on hero and recognizes returning visitors with a saved session', () => {
      const base = { ...getDefaultSituation(), surface: 'landing' as const, marketingSection: 'section-hero' as const };
      const firstHero = evaluateClipSituation({ ...base, isFirstVisit: true }, NOW);
      expect(firstHero.contextLabel).toBe('Home, overview');
      expect(firstHero.proactiveRemark?.id).toBe('clip.rmk.landing_first_hero');
      expect(firstHero.tapActions.some((c) => c.command === 'open-sample')).toBe(true);

      const returnHero = evaluateClipSituation({ ...base, isFirstVisit: false }, NOW);
      expect(returnHero.proactiveRemark?.id).toBe('clip.rmk.landing_return_hero');

      const savedHero = evaluateClipSituation({ ...base, isFirstVisit: false, hasSavedSession: true }, NOW);
      expect(savedHero.contextLabel).toBe('Saved session found');
      expect(savedHero.proactiveRemark?.id).toBe('clip.rmk.landing_saved_session');
      expect(savedHero.tapActions.map((c) => c.command)).toEqual(
        expect.arrayContaining(['navigate:/editor', 'clear-saved-session'])
      );
    });

    it('reacts to hovered tool cards, 6s tools linger, and 6s hero CTA linger', () => {
      const base = { ...getDefaultSituation(), surface: 'landing' as const };
      const hovered = evaluateClipSituation(
        { ...base, marketingSection: 'section-tools', hoveredToolCardSlug: 'compress-pdf' },
        NOW
      );
      expect(hovered.prop).toBe('compress');
      expect(hovered.tapActions[0].command).toBe('navigate:/editor?tool=compress&sample=1');

      const lingeringTools = evaluateClipSituation(
        { ...base, marketingSection: 'section-tools', lingeringOnToolsGrid: true, hoveredToolCardSlug: null },
        NOW
      );
      expect(lingeringTools.proactiveRemark?.id).toBe('clip.rmk.landing_tools_linger');
      expect(lingeringTools.tapActions.length).toBe(3);

      const heroLinger = evaluateClipSituation(
        { ...base, marketingSection: 'section-hero', lingeringOnPrimaryCta: true },
        NOW
      );
      expect(heroLinger.pointDirection).toBe('left');
      expect(heroLinger.proactiveRemark?.id).toBe('clip.rmk.landing_cta_linger');
    });

    it('points sequentially through How It Works steps 1 to 3 and holds calm serious mode on Trade-offs', () => {
      const base = { ...getDefaultSituation(), surface: 'landing' as const };
      const s1 = evaluateClipSituation(
        { ...base, marketingSection: 'section-how-it-works', activeHowItWorksStep: 1 },
        NOW
      );
      const s2 = evaluateClipSituation(
        { ...base, marketingSection: 'section-how-it-works', activeHowItWorksStep: 2 },
        NOW
      );
      const s3 = evaluateClipSituation(
        { ...base, marketingSection: 'section-how-it-works', activeHowItWorksStep: 3 },
        NOW
      );
      expect(s1.pointDirection).toBe('left');
      expect(s1.contextLabel).toBe('Step 1: Drop PDF');
      expect(s2.contextLabel).toBe('Step 2: Edit locally');
      expect(s3.contextLabel).toBe('Step 3: Export');

      const tradeOffs = evaluateClipSituation({ ...base, marketingSection: 'section-trade-offs' }, NOW);
      expect(tradeOffs.serious).toBe(true);
      expect(tradeOffs.ambientPose).toBe('serious');
      expect(tradeOffs.tapActions.some((c) => c.command === 'open-privacy-check')).toBe(true);
    });

    it('reacts to FAQ open/close, Final CTA hesitation once max, and suppresses fast scrolling > 900 px/s', () => {
      const base = { ...getDefaultSituation(), surface: 'landing' as const };

      const faqOpen = evaluateClipSituation(
        { ...base, marketingSection: 'section-faq', faqItemOpen: true },
        NOW
      );
      expect(faqOpen.ambientPose).toBe('thinking');

      const faqClosed = evaluateClipSituation(
        { ...base, marketingSection: 'section-faq', faqItemOpen: false, lastFaqClosedAt: NOW - 500 },
        NOW
      );
      expect(faqClosed.ambientPose).toBe('happy');
      expect(faqClosed.tapActions.some((c) => c.command === 'navigate:/faq')).toBe(true);

      const hesitate1 = evaluateClipSituation(
        { ...base, marketingSection: 'section-final-cta', ctaHesitationCount: 2, hasShownHesitationNudge: false },
        NOW
      );
      expect(hesitate1.proactiveRemark?.id).toBe('clip.rmk.landing_cta_hesitate');
      markProactiveRemarkShown('landing:cta-hesitate');
      const afterHesitation = getDefaultSituation();
      const hesitate2 = evaluateClipSituation(
        {
          ...afterHesitation,
          surface: 'landing',
          marketingSection: 'section-final-cta',
          ctaHesitationCount: 3,
          hasShownHesitationNudge: true,
        },
        NOW + 10_000
      );
      expect(hesitate2.proactiveRemark?.id).not.toBe('clip.rmk.landing_cta_hesitate');

      const fastScrollCheck = evaluateProactiveAllowance(
        { ...base, scrollVelocityPxPerSec: 1200 },
        { remarkId: 'landing:section-tools', speech: 'Fourteen tools ready.' },
        NOW
      );
      expect(fastScrollCheck.allowed).toBe(false);
      expect(fastScrollCheck.reason).toBe('Suppressed while scrolling quickly');
    });
  });

  describe('2.2 Tool Pages & Honest Notes (All 20 Real Slugs)', () => {
    it('maps every tool slug in src/data/tools.ts to a distinct tool-page Clip rule with sample chip', () => {
      expect(toolsData.length).toBe(20);
      for (const tool of toolsData) {
        const resolved = resolveSurfaceFromPath(`/${tool.slug}`);
        expect(resolved.surface).toBe('tool-page');
        expect(resolved.toolSlug).toBe(tool.slug);

        const decision = evaluateClipSituation(
          { ...getDefaultSituation(), surface: 'tool-page', toolSlug: tool.slug },
          NOW
        );
        expect(decision.contextLabel).toContain(tool.name);
        expect(decision.tapActions.length).toBeGreaterThanOrEqual(2);
        expect(decision.tapActions.some((c) => c.command.includes('sample=1'))).toBe(true);
        expect(decision.tapActions.some((c) => c.command === 'scroll-to:tool-steps')).toBe(true);
      }
    });

    it('shows honest non-jokey disclosures on sign-pdf, unlock-pdf, protect-pdf, and redact-pdf', () => {
      const sign = evaluateClipSituation(
        { ...getDefaultSituation(), surface: 'tool-page', toolSlug: 'sign-pdf' },
        NOW
      );
      expect(sign.proactiveRemark?.id).toBe('clip.rmk.tool_page_sign');
      expect(sign.proactiveRemark?.speech).toContain('visual signature');

      const unlock = evaluateClipSituation(
        { ...getDefaultSituation(), surface: 'tool-page', toolSlug: 'unlock-pdf' },
        NOW
      );
      expect(unlock.serious).toBe(true);
      expect(unlock.proactiveRemark?.id).toBe('clip.rmk.tool_page_unlock');

      const protect = evaluateClipSituation(
        { ...getDefaultSituation(), surface: 'tool-page', toolSlug: 'protect-pdf' },
        NOW
      );
      expect(protect.serious).toBe(true);
      expect(protect.proactiveRemark?.id).toBe('clip.rmk.tool_page_unlock');

      const redact = evaluateClipSituation(
        { ...getDefaultSituation(), surface: 'tool-page', toolSlug: 'redact-pdf' },
        NOW
      );
      expect(redact.serious).toBe(true);
      expect(redact.ambientPose).toBe('serious');
      expect(redact.proactiveRemark?.id).toBe('clip.rmk.tool_page_serious');
    });

    it('reacts to FAQ open/close on tool pages', () => {
      const faqOpen = evaluateClipSituation(
        { ...getDefaultSituation(), surface: 'tool-page', toolSlug: 'merge-pdf', faqItemOpen: true },
        NOW
      );
      expect(faqOpen.ambientPose).toBe('thinking');

      const faqClosed = evaluateClipSituation(
        {
          ...getDefaultSituation(),
          surface: 'tool-page',
          toolSlug: 'merge-pdf',
          faqItemOpen: false,
          lastFaqClosedAt: NOW - 400,
        },
        NOW
      );
      expect(faqClosed.ambientPose).toBe('happy');
    });
  });

  describe('2.3 Other Pages & Performance / Isolation', () => {
    it('routes /privacy, /terms, /security-model, /about, /contact, /diagnostics, and /404 appropriately', () => {
      for (const pathName of ['/privacy', '/terms', '/security-model']) {
        const res = resolveSurfaceFromPath(pathName);
        const dec = evaluateClipSituation({ ...getDefaultSituation(), surface: res.surface }, NOW);
        expect(dec.serious).toBe(true);
        expect(dec.ambientPose).toBe('serious');
        expect(dec.tapActions.some((c) => c.command === 'open-privacy-check')).toBe(true);
      }

      const about = evaluateClipSituation({ ...getDefaultSituation(), surface: 'about' }, NOW);
      expect(about.ambientPose).toBe('wave');

      const contact = evaluateClipSituation({ ...getDefaultSituation(), surface: 'contact' }, NOW);
      expect(contact.ambientPose).toBe('wave');

      const notFoundRes = resolveSurfaceFromPath('/does-not-exist-anywhere');
      expect(notFoundRes.surface).toBe('404');
      const notFoundDec = evaluateClipSituation({ ...getDefaultSituation(), surface: '404' }, NOW);
      expect(notFoundDec.ambientPose).toBe('confused');

      const diagRes = resolveSurfaceFromPath('/diagnostics');
      expect(diagRes.surface).toBe('diagnostics');
      const diagDec = evaluateClipSituation({ ...getDefaultSituation(), surface: 'diagnostics' }, NOW);
      expect(diagDec.ambientPose).toBe('idle');
    });

    it('keeps rule evaluation under 1ms and loads zero PDF.js / pdf-lib inside marketing Clip components', () => {
      const s = { ...getDefaultSituation(), surface: 'landing' as const, marketingSection: 'section-tools' as const };
      const t0 = performance.now();
      for (let i = 0; i < 500; i++) {
        evaluateClipSituation(s, NOW + i);
      }
      const perEvalMs = (performance.now() - t0) / 500;
      expect(perEvalMs).toBeLessThan(1.0);

      for (const rel of [
        'src/components/brand/ToolMiniDemo.tsx',
        'src/components/brand/ScrollCompanionClip.tsx',
        'src/clip/situationStore.ts',
        'src/clip/rules/landingRules.ts',
        'src/clip/rules/toolPageRules.ts',
        'src/clip/rules/infoPageRules.ts',
      ]) {
        const src = fs.readFileSync(path.join(process.cwd(), rel), 'utf8');
        expect(src).not.toContain('pdfjs-dist');
        expect(src).not.toContain('pdf-lib');
      }
    });
  });
});
