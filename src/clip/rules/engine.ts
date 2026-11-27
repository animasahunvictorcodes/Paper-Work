import { ClipDecision, ClipRule, ClipSituation } from '../types';
import { evaluateProactiveAllowance, isSeriousSituation } from '../rateLimiter';
import { buildMenuForSituation, capTapChips } from './helpers';
import { globalRules } from './globalRules';
import { landingRules } from './landingRules';
import { toolPageRules } from './toolPageRules';
import { editorRules } from './editorRules';
import { infoPageRules } from './infoPageRules';

export const ALL_CLIP_RULES: ClipRule[] = [
  ...globalRules,
  ...landingRules,
  ...toolPageRules,
  ...editorRules,
  ...infoPageRules,
].sort((a, b) => b.priority - a.priority);

function nowMs(): number {
  return typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now();
}

export function evaluateClipSituation(
  situation: ClipSituation,
  now = Date.now(),
  rules: ClipRule[] = ALL_CLIP_RULES
): ClipDecision {
  const start = nowMs();
  const matched = rules.filter((r) => r.when(situation, now));
  const winningRule = matched[0] || rules[rules.length - 1];
  const primary = winningRule.evaluate(situation, now);
  const serious = Boolean(primary.serious) || isSeriousSituation(situation);

  const proactiveCandidate =
    primary.proactiveRemarkId && primary.proactiveSpeech
      ? {
          remarkId: primary.proactiveRemarkId,
          speech: primary.proactiveSpeech,
          cooldownMs: primary.cooldownMs ?? 0,
          maxShowsPerDevice: primary.maxShowsPerDevice ?? 2,
          serious: primary.serious,
        }
      : null;

  const rateDecision = evaluateProactiveAllowance(situation, proactiveCandidate, now);

  const tapActions = capTapChips(primary.tapActions || []);
  const menuItems = buildMenuForSituation(situation, primary.menuItems || []);
  const evalDurationMs = Math.max(0, Number((nowMs() - start).toFixed(3)));

  return {
    ambientPose: primary.ambientPose || 'idle',
    prop: primary.prop || 'none',
    reaction: primary.reaction,
    pointDirection: primary.pointDirection ?? null,
    contextLabel: primary.contextLabel || 'Paper Work',
    showMeTarget: primary.showMeTarget ?? null,
    proactiveRemark:
      rateDecision.allowed && proactiveCandidate
        ? {
            id: proactiveCandidate.remarkId,
            speech: proactiveCandidate.speech,
            cooldownMs: proactiveCandidate.cooldownMs,
            maxShowsPerDevice: proactiveCandidate.maxShowsPerDevice,
          }
        : null,
    tapActions,
    menuItems,
    serious,
    explainHint: primary.explainHint,
    offerDialItDown:
      situation.consecutiveDismissals >= 3 && situation.proactivity === 'lively',
    trace: {
      matchedRuleIds: matched.map((m) => m.id),
      winningRuleId: winningRule.id,
      suppressedProactiveReason: rateDecision.allowed ? null : rateDecision.reason,
      rateLimitAllowed: rateDecision.allowed,
      rateLimitReason: rateDecision.reason,
      evalDurationMs,
      isSeriousMode: serious,
    },
  };
}
