import React, { useEffect, useMemo, useState } from 'react';
import { Compass, RotateCcw } from 'lucide-react';
import {
  ClipSituation,
  ClipSurface,
  DeviceFormFactor,
  DocState,
  FileCheckKind,
  MarketingSectionId,
  ProactivityLevel,
  SelectedObjectType,
  ToolStep,
} from '../../clip/types';
import { evaluateClipSituation } from '../../clip/rules';
import {
  getDefaultSituation,
  setClipSituationSimulatorOverride,
} from '../../clip/situationStore';
import { Mascot } from '../brand/Mascot';
import { ClipIcon } from './ClipIcon';

export const ClipContextSimulator: React.FC = () => {
  const [sim, setSim] = useState<ClipSituation>(() => ({
    ...getDefaultSituation(),
    surface: 'editor',
    docState: 'small',
    pageCount: 6,
    activeTool: 'sign',
    toolStep: 'configure',
    isDebugMode: true,
    hasExplainableTargets: true,
    hasTourOnSurface: true,
  }));
  const [syncLiveClip, setSyncLiveClip] = useState(false);

  const patchSim = (patch: Partial<ClipSituation>) => {
    setSim((prev) => ({ ...prev, ...patch }));
  };

  useEffect(() => {
    if (syncLiveClip) {
      setClipSituationSimulatorOverride(sim);
    } else {
      setClipSituationSimulatorOverride(null);
    }
    return () => setClipSituationSimulatorOverride(null);
  }, [sim, syncLiveClip]);

  const decision = useMemo(() => evaluateClipSituation(sim, Date.now()), [sim]);

  return (
    <section
      data-testid="clip-context-simulator"
      className="p-4 sm:p-6 rounded-2xl border-2 border-paper-300 dark:border-paper-700 bg-paper-100/50 dark:bg-paper-900/50 space-y-5 font-sans"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-paper-200 dark:border-paper-800 pb-3">
        <div>
          <h2 className="text-base font-bold flex items-center gap-2 text-paper-900 dark:text-paper-100">
            <Compass className="w-4 h-4 text-paper-600 dark:text-paper-400" />
            <span>Clip 2.0 Context Simulator</span>
          </h2>
          <p className="text-xs text-paper-500 mt-0.5">
            Simulate any surface, editor state, device profile, and memory state to inspect Clip&apos;s output and rule trace.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSyncLiveClip((v) => !v)}
            className={`min-h-[44px] px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
              syncLiveClip
                ? 'bg-accent text-white border-accent'
                : 'bg-white dark:bg-paper-950 border-paper-300 dark:border-paper-700 text-paper-800 dark:text-paper-200'
            }`}
          >
            {syncLiveClip ? 'Live Override: ON' : 'Apply to Live Clip'}
          </button>
          <button
            type="button"
            onClick={() => setSim(getDefaultSituation())}
            className="min-h-[44px] px-3 py-1.5 rounded-lg text-xs font-semibold border border-paper-300 dark:border-paper-700 bg-white dark:bg-paper-950 text-paper-700 dark:text-paper-300 flex items-center gap-1"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Sim</span>
          </button>
        </div>
      </div>

      {/* Simulation Controls Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 text-xs">
        {/* 1. Place */}
        <div className="p-3 rounded-xl bg-white dark:bg-paper-950 border border-paper-200 dark:border-paper-800 space-y-2">
          <div className="font-bold text-[11px] uppercase tracking-wider text-paper-500">1. Place</div>
          <label className="block space-y-1">
            <span className="text-paper-700 dark:text-paper-300">Surface</span>
            <select
              aria-label="Sim surface"
              value={sim.surface}
              onChange={(e) => {
                const surface = e.target.value as ClipSurface;
                patchSim({
                  surface,
                  hasTourOnSurface: surface === 'editor',
                });
              }}
              className="w-full py-1.5 px-2 rounded border border-paper-300 dark:border-paper-700 bg-paper-50 dark:bg-paper-900"
            >
              {['landing', 'tool-page', 'editor', 'privacy', 'security-model', 'terms', 'about', 'how-it-works', 'faq', 'contact', 'clip-lab'].map((v) => (
                <option key={v} value={v}>{v}</option>
              ))}
            </select>
          </label>
          <label className="block space-y-1">
            <span className="text-paper-700 dark:text-paper-300">Marketing Section</span>
            <select
              aria-label="Sim marketing section"
              value={sim.marketingSection || ''}
              onChange={(e) => patchSim({ marketingSection: (e.target.value || null) as MarketingSectionId | null })}
              className="w-full py-1.5 px-2 rounded border border-paper-300 dark:border-paper-700 bg-paper-50 dark:bg-paper-900"
            >
              <option value="">(none)</option>
              {['section-hero', 'section-tools', 'section-how-it-works', 'section-what-you-get', 'section-trade-offs', 'section-meet-clip', 'section-faq', 'section-final-cta'].map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </label>
          <label className="block space-y-1">
            <span className="text-paper-700 dark:text-paper-300">Tool Slug (on tool-page or hover)</span>
            <select
              aria-label="Sim tool slug"
              value={sim.toolSlug || ''}
              onChange={(e) => patchSim({ toolSlug: e.target.value || null })}
              className="w-full py-1.5 px-2 rounded border border-paper-300 dark:border-paper-700 bg-paper-50 dark:bg-paper-900"
            >
              <option value="">(none)</option>
              {['merge-pdf', 'compress-pdf', 'sign-pdf', 'redact-pdf', 'unlock-pdf', 'protect-pdf', 'split-pdf', 'image-to-pdf'].map((slug) => (
                <option key={slug} value={slug}>{slug}</option>
              ))}
            </select>
          </label>
          <label className="block space-y-1">
            <span className="text-paper-700 dark:text-paper-300">Scroll Depth ({sim.scrollDepthPct}%)</span>
            <input
              type="range"
              min={0}
              max={100}
              value={sim.scrollDepthPct}
              onChange={(e) => patchSim({ scrollDepthPct: Number(e.target.value) })}
              className="w-full"
            />
          </label>
          <div className="flex flex-wrap gap-2 pt-1">
            <label className="flex items-center gap-1">
              <input type="checkbox" checked={sim.isFirstVisit} onChange={(e) => patchSim({ isFirstVisit: e.target.checked })} />
              <span>First visit</span>
            </label>
            <label className="flex items-center gap-1">
              <input type="checkbox" checked={sim.lingeringOnPrimaryCta} onChange={(e) => patchSim({ lingeringOnPrimaryCta: e.target.checked })} />
              <span>Linger CTA</span>
            </label>
            <label className="flex items-center gap-1">
              <input type="checkbox" checked={sim.hasExplainableTargets} onChange={(e) => patchSim({ hasExplainableTargets: e.target.checked })} />
              <span>Explain targets</span>
            </label>
          </div>
        </div>

        {/* 2. Editor */}
        <div className="p-3 rounded-xl bg-white dark:bg-paper-950 border border-paper-200 dark:border-paper-800 space-y-2">
          <div className="font-bold text-[11px] uppercase tracking-wider text-paper-500">2. Editor</div>
          <label className="block space-y-1">
            <span className="text-paper-700 dark:text-paper-300">Document State</span>
            <select
              aria-label="Sim document state"
              value={sim.docState}
              onChange={(e) => patchSim({ docState: e.target.value as DocState })}
              className="w-full py-1.5 px-2 rounded border border-paper-300 dark:border-paper-700 bg-paper-50 dark:bg-paper-900"
            >
              {['none', 'empty', 'small', 'large', 'locked', 'scanned', 'form'].map((v) => (
                <option key={v} value={v}>{v}</option>
              ))}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="block space-y-1">
              <span className="text-paper-700 dark:text-paper-300">Active Tool</span>
              <select
                aria-label="Sim active tool"
                value={sim.activeTool}
                onChange={(e) => patchSim({ activeTool: e.target.value })}
                className="w-full py-1.5 px-1.5 rounded border border-paper-300 dark:border-paper-700 bg-paper-50 dark:bg-paper-900"
              >
                {['none', 'organize', 'annotate', 'sign', 'edit-text', 'crop', 'watermark', 'page-numbers', 'redact', 'compress', 'convert'].map((v) => (
                  <option key={v} value={v}>{v}</option>
                ))}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-paper-700 dark:text-paper-300">Tool Step</span>
              <select
                aria-label="Sim tool step"
                value={sim.toolStep}
                onChange={(e) => patchSim({ toolStep: e.target.value as ToolStep })}
                className="w-full py-1.5 px-1.5 rounded border border-paper-300 dark:border-paper-700 bg-paper-50 dark:bg-paper-900"
              >
                {['pick', 'configure', 'apply', 'done'].map((v) => (
                  <option key={v} value={v}>{v}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <label className="block space-y-1">
              <span className="text-paper-700 dark:text-paper-300">Export State</span>
              <select
                aria-label="Sim export state"
                value={sim.exportState}
                onChange={(e) => patchSim({ exportState: e.target.value as ClipSituation['exportState'] })}
                className="w-full py-1.5 px-1.5 rounded border border-paper-300 dark:border-paper-700 bg-paper-50 dark:bg-paper-900"
              >
                {['idle', 'running', 'done', 'error'].map((v) => (
                  <option key={v} value={v}>{v}</option>
                ))}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-paper-700 dark:text-paper-300">File Check</span>
              <select
                aria-label="Sim file check"
                value={sim.fileCheck}
                onChange={(e) => patchSim({ fileCheck: e.target.value as FileCheckKind })}
                className="w-full py-1.5 px-1.5 rounded border border-paper-300 dark:border-paper-700 bg-paper-50 dark:bg-paper-900"
              >
                {['none', 'clean', 'form', 'scanned', 'large'].map((v) => (
                  <option key={v} value={v}>{v}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <label className="block space-y-1">
              <span className="text-paper-700 dark:text-paper-300">Zoom</span>
              <select
                value={sim.zoomState}
                onChange={(e) => patchSim({ zoomState: e.target.value as ClipSituation['zoomState'] })}
                className="w-full py-1.5 px-1.5 rounded border border-paper-300 dark:border-paper-700 bg-paper-50 dark:bg-paper-900"
              >
                {['fitted', 'zoomed-in', 'zoomed-out'].map((v) => (
                  <option key={v} value={v}>{v}</option>
                ))}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-paper-700 dark:text-paper-300">Undo Burst</span>
              <input
                type="number"
                min={0}
                max={10}
                value={sim.recentUndoBurstCount}
                onChange={(e) => patchSim({ recentUndoBurstCount: Number(e.target.value) })}
                className="w-full py-1.5 px-2 rounded border border-paper-300 dark:border-paper-700 bg-paper-50 dark:bg-paper-900"
              />
            </label>
          </div>
          <div className="flex flex-wrap gap-2 pt-1">
            <label className="flex items-center gap-1">
              <input type="checkbox" checked={sim.activeGesture} onChange={(e) => patchSim({ activeGesture: e.target.checked })} />
              <span>Gesture</span>
            </label>
            <label className="flex items-center gap-1">
              <input type="checkbox" checked={sim.keyboardOpen} onChange={(e) => patchSim({ keyboardOpen: e.target.checked })} />
              <span>Keyboard</span>
            </label>
            <label className="flex items-center gap-1">
              <input type="checkbox" checked={sim.modalOrSheetOpen} onChange={(e) => patchSim({ modalOrSheetOpen: e.target.checked })} />
              <span>Modal/Sheet</span>
            </label>
            <label className="flex items-center gap-1">
              <input type="checkbox" checked={Boolean(sim.recentError)} onChange={(e) => patchSim({ recentError: e.target.checked ? { message: 'Simulated error' } : null })} />
              <span>Error</span>
            </label>
          </div>
        </div>

        {/* 3. Device / Environment */}
        <div className="p-3 rounded-xl bg-white dark:bg-paper-950 border border-paper-200 dark:border-paper-800 space-y-2">
          <div className="font-bold text-[11px] uppercase tracking-wider text-paper-500">3. Device &amp; Env</div>
          <label className="block space-y-1">
            <span className="text-paper-700 dark:text-paper-300">Form Factor</span>
            <select
              aria-label="Sim form factor"
              value={sim.formFactor}
              onChange={(e) => {
                const formFactor = e.target.value as DeviceFormFactor;
                patchSim({
                  formFactor,
                  pointerType: formFactor === 'phone' ? 'touch' : 'mouse',
                  hardwareKeyboardLikely: formFactor !== 'phone',
                });
              }}
              className="w-full py-1.5 px-2 rounded border border-paper-300 dark:border-paper-700 bg-paper-50 dark:bg-paper-900"
            >
              {['phone', 'tablet', 'desktop'].map((v) => (
                <option key={v} value={v}>{v}</option>
              ))}
            </select>
          </label>
          <label className="block space-y-1">
            <span className="text-paper-700 dark:text-paper-300">Selected Object</span>
            <select
              value={sim.selectedObjectType}
              onChange={(e) => patchSim({ selectedObjectType: e.target.value as SelectedObjectType })}
              className="w-full py-1.5 px-2 rounded border border-paper-300 dark:border-paper-700 bg-paper-50 dark:bg-paper-900"
            >
              {['none', 'signature', 'text', 'shape', 'draw', 'stamp', 'redact'].map((v) => (
                <option key={v} value={v}>{v}</option>
              ))}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-2 pt-1">
            <label className="flex items-center gap-1">
              <input type="checkbox" checked={sim.isStandalone} onChange={(e) => patchSim({ isStandalone: e.target.checked })} />
              <span>Standalone</span>
            </label>
            <label className="flex items-center gap-1">
              <input type="checkbox" checked={sim.isInstallable} onChange={(e) => patchSim({ isInstallable: e.target.checked })} />
              <span>Installable</span>
            </label>
            <label className="flex items-center gap-1">
              <input type="checkbox" checked={sim.isIOS} onChange={(e) => patchSim({ isIOS: e.target.checked })} />
              <span>iOS Safari</span>
            </label>
            <label className="flex items-center gap-1">
              <input type="checkbox" checked={sim.isOnline} onChange={(e) => patchSim({ isOnline: e.target.checked })} />
              <span>Online</span>
            </label>
            <label className="flex items-center gap-1">
              <input type="checkbox" checked={sim.hardwareKeyboardLikely} onChange={(e) => patchSim({ hardwareKeyboardLikely: e.target.checked })} />
              <span>HW Keybd</span>
            </label>
            <label className="flex items-center gap-1">
              <input type="checkbox" checked={sim.isDebugMode} onChange={(e) => patchSim({ isDebugMode: e.target.checked })} />
              <span>?debug=1</span>
            </label>
          </div>
        </div>

        {/* 4. Clip & Memory */}
        <div className="p-3 rounded-xl bg-white dark:bg-paper-950 border border-paper-200 dark:border-paper-800 space-y-2">
          <div className="font-bold text-[11px] uppercase tracking-wider text-paper-500">4. Clip &amp; Memory</div>
          <label className="block space-y-1">
            <span className="text-paper-700 dark:text-paper-300">Proactivity</span>
            <select
              aria-label="Sim proactivity"
              value={sim.proactivity}
              onChange={(e) => patchSim({ proactivity: e.target.value as ProactivityLevel })}
              className="w-full py-1.5 px-2 rounded border border-paper-300 dark:border-paper-700 bg-paper-50 dark:bg-paper-900"
            >
              {['quiet', 'balanced', 'lively'].map((v) => (
                <option key={v} value={v}>{v}</option>
              ))}
            </select>
          </label>
          <label className="block space-y-1">
            <span className="text-paper-700 dark:text-paper-300">Consecutive Dismissals ({sim.consecutiveDismissals})</span>
            <input
              type="range"
              min={0}
              max={5}
              value={sim.consecutiveDismissals}
              onChange={(e) => patchSim({ consecutiveDismissals: Number(e.target.value) })}
              className="w-full"
            />
          </label>
          <div className="flex flex-wrap gap-2 pt-1">
            <label className="flex items-center gap-1">
              <input type="checkbox" checked={sim.hushClip} onChange={(e) => patchSim({ hushClip: e.target.checked })} />
              <span>Hush Clip</span>
            </label>
            <label className="flex items-center gap-1">
              <input type="checkbox" checked={sim.isTourActive} onChange={(e) => patchSim({ isTourActive: e.target.checked })} />
              <span>Tour active</span>
            </label>
            <label className="flex items-center gap-1">
              <input type="checkbox" checked={sim.toastShowing} onChange={(e) => patchSim({ toastShowing: e.target.checked })} />
              <span>Toast open</span>
            </label>
          </div>
          <div className="pt-1 text-[11px] text-paper-500">
            Last remark age:{' '}
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => patchSim({ lastProactiveAt: Date.now() - 2000 })}
                className="underline"
              >
                2s ago
              </button>
              <button
                type="button"
                onClick={() => patchSim({ lastProactiveAt: 0, shownRemarkCounts: {}, recentProactiveTimestamps: [] })}
                className="underline"
              >
                Clear cooldown
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Live Output & "Why did Clip do this?" Panel */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Resulting Pose & Tap Bubble */}
        <div className="p-4 rounded-xl bg-white dark:bg-paper-950 border border-paper-200 dark:border-paper-800 space-y-3">
          <div className="text-xs font-bold uppercase tracking-wider text-paper-500">
            Resulting Pose &amp; Tap Bubble
          </div>
          <div className="flex items-center gap-4">
            <Mascot size={72} state={decision.ambientPose} prop={decision.prop} interactive={false} showSpeech={false} />
            <div className="space-y-1 text-xs">
              <div><span className="text-paper-500">Pose:</span> <strong>{decision.ambientPose}</strong></div>
              <div><span className="text-paper-500">Prop:</span> <strong>{decision.prop}</strong></div>
              <div><span className="text-paper-500">Label:</span> <strong>{decision.contextLabel}</strong></div>
            </div>
          </div>

          <div className="p-2.5 rounded-xl border border-paper-300 dark:border-paper-700 bg-paper-50 dark:bg-paper-900 space-y-2">
            <div className="text-xs font-bold text-paper-900 dark:text-paper-100">{decision.contextLabel}</div>
            {decision.proactiveRemark ? (
              <p className="text-[11px] text-paper-600 dark:text-paper-400">
                Remark ({decision.proactiveRemark.id}): &ldquo;{decision.proactiveRemark.speech}&rdquo;
              </p>
            ) : (
              <p className="text-[11px] text-paper-400 italic">No proactive remark triggered</p>
            )}
            <div className="flex flex-wrap gap-1.5">
              {decision.tapActions.map((c) => (
                <span key={c.id} className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-paper-200 dark:bg-paper-800 text-[11px] font-semibold">
                  {c.icon && <ClipIcon name={c.icon} className="w-3 h-3 text-paper-600 dark:text-paper-400" />}
                  {c.label}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Simulated Menu Items */}
        <div className="p-4 rounded-xl bg-white dark:bg-paper-950 border border-paper-200 dark:border-paper-800 space-y-2">
          <div className="text-xs font-bold uppercase tracking-wider text-paper-500">
            Resulting Clip Menu ({decision.menuItems.length} dynamic entries)
          </div>
          <ul className="space-y-1 text-xs max-h-48 overflow-y-auto">
            {decision.menuItems.map((item) => (
              <li key={item.id} className="flex items-center justify-between px-2 py-1 rounded bg-paper-100 dark:bg-paper-900">
                <span className="flex items-center gap-1.5">
                  <ClipIcon name={item.icon} className="w-3.5 h-3.5 text-paper-600 dark:text-paper-400" />
                  <span className="font-medium">{item.label}</span>
                </span>
                <span className="text-[10px] text-paper-400 uppercase">{item.section}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* "Why did Clip do this?" Panel */}
        <div
          data-testid="why-did-clip-panel"
          className="p-4 rounded-xl bg-white dark:bg-paper-950 border border-paper-200 dark:border-paper-800 space-y-2 text-xs"
        >
          <div className="text-xs font-bold uppercase tracking-wider text-paper-500">
            Why did Clip do this?
          </div>
          <div className="space-y-1.5">
            <div>
              <span className="text-paper-500">Winning Rule:</span>{' '}
              <strong className="text-paper-900 dark:text-paper-100">{decision.trace.winningRuleId}</strong>
            </div>
            <div>
              <span className="text-paper-500">Matched Rules:</span>{' '}
              <span className="text-paper-700 dark:text-paper-300">
                {decision.trace.matchedRuleIds.join(' > ')}
              </span>
            </div>
            <div>
              <span className="text-paper-500">Serious Mode:</span>{' '}
              <strong>{decision.trace.isSeriousMode ? 'Active (Plain/Calm)' : 'Normal'}</strong>
            </div>
            <div>
              <span className="text-paper-500">Rate Limiter / Suppression:</span>{' '}
              <span className="font-semibold text-paper-900 dark:text-paper-100">
                {decision.trace.rateLimitReason}
              </span>
            </div>
            <div>
              <span className="text-paper-500">Rule Eval Time:</span>{' '}
              <strong>{decision.trace.evalDurationMs} ms</strong>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
