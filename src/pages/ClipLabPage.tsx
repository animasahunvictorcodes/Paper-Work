import React, { useState } from 'react';
import { useMascot, MascotExpression, MascotProp, MascotEffect } from '../context/MascotContext';
import { Mascot } from '../components/brand/Mascot';
import { Vibrate, ArrowLeftRight, BellOff, Sparkles, Activity } from 'lucide-react';
import { ClipContextSimulator } from '../components/mascot/ClipContextSimulator';

const ALL_EXPRESSIONS: MascotExpression[] = [
  'idle', 'blink', 'glance', 'curious', 'thinking', 'working',
  'happy', 'delighted', 'proud', 'confused', 'serious',
  'wince', 'startled', 'sleepy', 'asleep', 'wave'
];

const ALL_PROPS: MascotProp[] = [
  'none', 'merge', 'split', 'sign', 'edit-text', 'redact',
  'compress', 'crop', 'unlock', 'watermark', 'image-to-pdf',
  'page-numbers', 'offline'
];

const ALL_EFFECTS: MascotEffect[] = [
  'none', 'zzz', 'sparkle', 'sweat', 'motion'
];

const EVENT_TRIGGERS: { event: string; label: string }[] = [
  { event: 'tool-switch', label: 'Tool Switch' },
  { event: 'file-opened', label: 'File Opened' },
  { event: 'page-change', label: 'Page Change' },
  { event: 'object-placed', label: 'Object Placed' },
  { event: 'signature-placed', label: 'Signature Placed' },
  { event: 'text-edit-applied', label: 'Text Edit Applied' },
  { event: 'redaction-added', label: 'Redaction Added' },
  { event: 'delete', label: 'Delete Item' },
  { event: 'undo', label: 'Undo' },
  { event: 'error', label: 'Error' },
  { event: 'export-start', label: 'Export Start' },
  { event: 'export-progress', label: 'Export Progress' },
  { event: 'export-done', label: 'Export Done' },
  { event: 'offline', label: 'Go Offline' },
  { event: 'online', label: 'Go Online' },
  { event: 'new-version', label: 'New Version' },
];

export const ClipLabPage: React.FC = () => {
  const {
    expression,
    prop,
    effect,
    speech,
    emit,
    clipSide,
    toggleClipSide,
    hapticsEnabled,
    toggleHaptics,
    triggerHaptic,
    hushClip,
    setHushClip,
    eventHistory,
  } = useMascot();

  const [previewExpr, setPreviewExpr] = useState<MascotExpression>(expression);
  const [previewProp, setPreviewProp] = useState<MascotProp>(prop);
  const [previewEffect, setPreviewEffect] = useState<MascotEffect>(effect);

  const isDev = import.meta.env.DEV;
  const isDebug = typeof window !== 'undefined' && window.location.search.includes('debug=1');

  if (!isDev && !isDebug) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 text-center">
        <div className="space-y-2">
          <h1 className="text-xl font-sans font-bold text-paper-900 dark:text-paper-100">Clip Lab Disabled</h1>
          <p className="text-sm font-sans text-paper-500">
            Clip Lab is available in development mode or with <code className="bg-paper-200 dark:bg-paper-800 px-1 py-0.5 rounded">?debug=1</code>.
          </p>
        </div>
      </div>
    );
  }

  const handleSelectExpression = (expr: MascotExpression) => {
    setPreviewExpr(expr);
    emit(`manual-expr-${expr}`, {
      expression: expr,
      duration: 10000,
      priority: 'error',
    });
  };

  const handleSelectProp = (p: MascotProp) => {
    setPreviewProp(p);
    emit(`manual-prop-${p}`, {
      prop: p,
      duration: 10000,
      priority: 'error',
    });
  };

  const handleSelectEffect = (eff: MascotEffect) => {
    setPreviewEffect(eff);
    emit(`manual-effect-${eff}`, {
      effect: eff,
      duration: 10000,
      priority: 'error',
    });
  };

  return (
    <div className="min-h-screen bg-paper-50 dark:bg-paper-950 text-paper-900 dark:text-paper-100 p-4 md:p-8 font-sans space-y-8">
      {/* Header */}
      <div className="border-b border-paper-200 dark:border-paper-800 pb-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <span>📎 Clip Lab</span>
            <span className="text-xs px-2 py-0.5 rounded-full bg-accent/10 text-accent border border-accent/20">
              Dev Diagnostic
            </span>
          </h1>
          <p className="text-xs text-paper-500 mt-1">
            Requirement A9: Interactive test bench for all Mascot states, expressions, props, haptics, and event bus dispatchers.
          </p>
        </div>

        {/* Global Controls */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={toggleClipSide}
            className="px-3 py-1.5 rounded-lg border border-paper-300 dark:border-paper-700 bg-paper-100 dark:bg-paper-900 flex items-center gap-1.5 hover:bg-paper-200 dark:hover:bg-paper-800"
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
            <span>Side: {clipSide.toUpperCase()}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              toggleHaptics();
              triggerHaptic(20);
            }}
            className={`px-3 py-1.5 rounded-lg border flex items-center gap-1.5 ${
              hapticsEnabled
                ? 'border-accent text-accent bg-accent/10'
                : 'border-paper-300 dark:border-paper-700 bg-paper-100 dark:bg-paper-900'
            }`}
          >
            <Vibrate className="w-3.5 h-3.5" />
            <span>Haptics: {hapticsEnabled ? 'ON' : 'OFF'}</span>
          </button>

          <button
            type="button"
            onClick={() => setHushClip(!hushClip)}
            className={`px-3 py-1.5 rounded-lg border flex items-center gap-1.5 ${
              hushClip
                ? 'border-amber-500 text-amber-500 bg-amber-500/10'
                : 'border-paper-300 dark:border-paper-700 bg-paper-100 dark:bg-paper-900'
            }`}
          >
            <BellOff className="w-3.5 h-3.5" />
            <span>Hush Clip: {hushClip ? 'ON' : 'OFF'}</span>
          </button>
        </div>
      </div>

      {/* Visual Live Benches */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Bench 1: 52px Phone Avatar */}
        <div className="p-4 rounded-xl border border-paper-200 dark:border-paper-800 bg-paper-100/50 dark:bg-paper-900/50 flex flex-col items-center justify-center space-y-3">
          <span className="text-xs font-bold text-paper-500">Phone Avatar (52px / 56px Hit Area)</span>
          <div className="w-14 h-14 rounded-full bg-paper-100 dark:bg-paper-800 shadow-md border border-paper-300 dark:border-paper-700 flex items-center justify-center">
            <Mascot
              size={52}
              state={previewExpr}
              prop={previewProp}
              effect={previewEffect}
              interactive={true}
            />
          </div>
          <span className="text-[11px] text-paper-400">Eyes: 7px, Mouth: 2px</span>
        </div>

        {/* Bench 2: 64px Quick Actions Header */}
        <div className="p-4 rounded-xl border border-paper-200 dark:border-paper-800 bg-paper-100/50 dark:bg-paper-900/50 flex flex-col items-center justify-center space-y-3">
          <span className="text-xs font-bold text-paper-500">Quick Actions Header (64px)</span>
          <div className="w-20 h-20 rounded-full bg-paper-100 dark:bg-paper-800 shadow-md border border-paper-300 dark:border-paper-700 flex items-center justify-center">
            <Mascot
              size={64}
              state={previewExpr}
              prop={previewProp}
              effect={previewEffect}
              interactive={true}
            />
          </div>
          <span className="text-[11px] text-paper-400">Interactive Poke Target</span>
        </div>

        {/* Bench 3: 80px Desktop Standard */}
        <div className="p-4 rounded-xl border border-paper-200 dark:border-paper-800 bg-paper-100/50 dark:bg-paper-900/50 flex flex-col items-center justify-center space-y-3">
          <span className="text-xs font-bold text-paper-500">Desktop Standard (80px)</span>
          <div className="w-24 h-24 rounded-2xl bg-paper-100 dark:bg-paper-800 shadow-md border border-paper-300 dark:border-paper-700 flex items-center justify-center">
            <Mascot
              size={80}
              state={previewExpr}
              prop={previewProp}
              effect={previewEffect}
              interactive={true}
            />
          </div>
          <span className="text-[11px] text-paper-400">Active: {previewExpr} | {previewProp}</span>
        </div>
      </div>

      {/* Grid of Triggers */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Expressions */}
        <div className="p-4 rounded-xl border border-paper-200 dark:border-paper-800 bg-paper-100/30 dark:bg-paper-900/30 space-y-3">
          <h2 className="text-sm font-bold flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-accent" />
            <span>Expressions ({ALL_EXPRESSIONS.length})</span>
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {ALL_EXPRESSIONS.map((expr) => (
              <button
                key={expr}
                type="button"
                onClick={() => handleSelectExpression(expr)}
                className={`px-2.5 py-1.5 rounded text-xs text-left truncate font-sans transition-colors ${
                  previewExpr === expr
                    ? 'bg-accent text-white font-bold'
                    : 'bg-paper-200/80 dark:bg-paper-800/80 hover:bg-paper-300 dark:hover:bg-paper-700'
                }`}
              >
                {expr}
              </button>
            ))}
          </div>
        </div>

        {/* Event Bus Dispatchers */}
        <div className="p-4 rounded-xl border border-paper-200 dark:border-paper-800 bg-paper-100/30 dark:bg-paper-900/30 space-y-3">
          <h2 className="text-sm font-bold flex items-center gap-1.5">
            <Activity className="w-4 h-4 text-emerald-500" />
            <span>Event Bus Emits (A4 Mappings)</span>
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {EVENT_TRIGGERS.map(({ event, label }) => (
              <button
                key={event}
                type="button"
                onClick={() => {
                  emit(event as any);
                  triggerHaptic(10);
                }}
                className="px-2.5 py-1.5 rounded text-xs text-left truncate bg-paper-200/80 dark:bg-paper-800/80 hover:bg-emerald-500/20 hover:text-emerald-400 dark:hover:text-emerald-300 font-sans transition-colors"
                title={`Emit "${event}"`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Props */}
        <div className="p-4 rounded-xl border border-paper-200 dark:border-paper-800 bg-paper-100/30 dark:bg-paper-900/30 space-y-3">
          <h2 className="text-sm font-bold">Tools / Props ({ALL_PROPS.length})</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {ALL_PROPS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => handleSelectProp(p)}
                className={`px-2.5 py-1.5 rounded text-xs text-left truncate font-sans transition-colors ${
                  previewProp === p
                    ? 'bg-accent text-white font-bold'
                    : 'bg-paper-200/80 dark:bg-paper-800/80 hover:bg-paper-300 dark:hover:bg-paper-700'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        {/* Effects & Speech */}
        <div className="p-4 rounded-xl border border-paper-200 dark:border-paper-800 bg-paper-100/30 dark:bg-paper-900/30 space-y-3">
          <h2 className="text-sm font-bold">Effects & Speech</h2>
          <div className="flex flex-wrap gap-2">
            {ALL_EFFECTS.map((eff) => (
              <button
                key={eff}
                type="button"
                onClick={() => handleSelectEffect(eff)}
                className={`px-2.5 py-1.5 rounded text-xs font-sans transition-colors ${
                  previewEffect === eff
                    ? 'bg-accent text-white font-bold'
                    : 'bg-paper-200/80 dark:bg-paper-800/80 hover:bg-paper-300 dark:hover:bg-paper-700'
                }`}
              >
                Effect: {eff}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                emit('test-speech', {
                  speech: 'Hello from Clip Lab! 📎',
                  duration: 4000,
                  priority: 'hint',
                });
              }}
              className="px-3 py-1.5 rounded text-xs bg-paper-200 dark:bg-paper-800 hover:bg-paper-300 dark:hover:bg-paper-700"
            >
              Trigger Test Speech
            </button>
            {speech && (
              <span className="text-xs text-paper-500 italic truncate max-w-[200px]">
                "{speech}"
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Live Event Log (Requirement A9: last 20 events) */}
      <div className="p-4 rounded-xl border border-paper-200 dark:border-paper-800 bg-paper-100/40 dark:bg-paper-900/40 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold flex items-center gap-2">
            <span>Recent Event Bus History (Last 20)</span>
            <span className="text-xs px-2 py-0.5 rounded bg-paper-200 dark:bg-paper-800 text-paper-500">
              {eventHistory.length} events
            </span>
          </h2>
        </div>

        {eventHistory.length === 0 ? (
          <div className="text-xs text-paper-400 py-6 text-center">
            No events recorded yet. Click any Event Bus button above to dispatch.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-paper-200 dark:border-paper-800 text-paper-400">
                  <th className="py-2 px-3">Time</th>
                  <th className="py-2 px-3">Event Name</th>
                  <th className="py-2 px-3">Mascot Reaction</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-paper-200/60 dark:divide-paper-800/60">
                {eventHistory.map((item, idx) => (
                  <tr key={`${item.timestamp}-${idx}`} className="hover:bg-paper-200/40 dark:hover:bg-paper-800/40">
                    <td className="py-1.5 px-3 font-sans text-paper-400">
                      {new Date(item.timestamp).toLocaleTimeString()}
                    </td>
                    <td className="py-1.5 px-3 font-sans font-bold text-accent">
                      {item.event}
                    </td>
                    <td className="py-1.5 px-3 font-sans">
                      <span className="px-1.5 py-0.5 rounded bg-paper-200 dark:bg-paper-800">
                        {item.expression}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Round 15 Context Simulator & "Why did Clip do this?" */}
      <ClipContextSimulator />
    </div>
  );
};
