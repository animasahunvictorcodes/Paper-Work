import React, { useEffect, useState, useRef } from 'react';
import { useActiveShell } from '../../hooks/useActiveShell';
import { Bug, X, ChevronDown, ChevronUp, Terminal, Activity } from 'lucide-react';
import { pointerLogger } from '../../services/touchFoundation';

export interface PointerEventLog {
  id: number;
  time: string;
  type: string;
  pointerType: string;
  x: number;
  y: number;
  target: string;
}

export const DebugOverlay: React.FC = () => {
  const [isOpen, setIsOpen] = useState(true);
  const [isMinimized, setIsMinimized] = useState(false);
  const activeShell = useActiveShell();

  const [viewport, setViewport] = useState({ width: 0, height: 0 });
  const [visualVp, setVisualVp] = useState({ width: 0, height: 0, scale: 1 });
  const [dpr, setDpr] = useState(1);
  const [isSecure, setIsSecure] = useState(false);
  const [lastPointerType, setLastPointerType] = useState<string>('none');
  const [insets, setInsets] = useState({ top: 0, right: 0, bottom: 0, left: 0 });
  const [pointerLogs, setPointerLogs] = useState<PointerEventLog[]>([]);

  const logsRef = useRef<PointerEventLog[]>([]);
  const nextLogId = useRef(1);

  // Check URL query param ?debug=1
  const isEnabled = typeof window !== 'undefined' && window.location.search.includes('debug=1');

  useEffect(() => {
    if (!isEnabled) return;

    const measure = () => {
      setViewport({
        width: window.innerWidth,
        height: window.innerHeight,
      });

      if (window.visualViewport) {
        setVisualVp({
          width: Math.round(window.visualViewport.width),
          height: Math.round(window.visualViewport.height),
          scale: Number(window.visualViewport.scale.toFixed(2)),
        });
      } else {
        setVisualVp({
          width: window.innerWidth,
          height: window.innerHeight,
          scale: 1,
        });
      }

      setDpr(Number(window.devicePixelRatio.toFixed(2)));
      setIsSecure(Boolean(window.isSecureContext));

      // Measure safe area insets via computed probe
      try {
        const probe = document.createElement('div');
        probe.style.cssText =
          'position:fixed;top:0;left:0;visibility:hidden;pointer-events:none;padding-top:env(safe-area-inset-top);padding-right:env(safe-area-inset-right);padding-bottom:env(safe-area-inset-bottom);padding-left:env(safe-area-inset-left);';
        document.body.appendChild(probe);
        const style = window.getComputedStyle(probe);
        setInsets({
          top: parseInt(style.paddingTop, 10) || 0,
          right: parseInt(style.paddingRight, 10) || 0,
          bottom: parseInt(style.paddingBottom, 10) || 0,
          left: parseInt(style.paddingLeft, 10) || 0,
        });
        document.body.removeChild(probe);
      } catch {
        // Fallback
      }
    };

    measure();
    window.addEventListener('resize', measure);
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', measure);
      window.visualViewport.addEventListener('scroll', measure);
    }

    // Pointer event ring buffer (Requirement M0.3 & 1.2)
    const handlePointer = (e: PointerEvent) => {
      setLastPointerType(e.pointerType || 'mouse');
      pointerLogger.record(e);

      const targetEl = e.target as HTMLElement | null;
      const targetDesc = targetEl
        ? `${targetEl.tagName.toLowerCase()}${targetEl.id ? '#' + targetEl.id : ''}${
            targetEl.className && typeof targetEl.className === 'string'
              ? '.' + targetEl.className.trim().split(/\s+/)[0]
              : ''
          }`
        : 'unknown';

      const now = new Date();
      const timeStr = `${now.toTimeString().split(' ')[0]}.${String(now.getMilliseconds()).padStart(3, '0')}`;

      const entry: PointerEventLog = {
        id: nextLogId.current++,
        time: timeStr,
        type: e.type,
        pointerType: e.pointerType || 'mouse',
        x: Math.round(e.clientX),
        y: Math.round(e.clientY),
        target: targetDesc.slice(0, 32),
      };

      logsRef.current.push(entry);
      if (logsRef.current.length > 20) {
        logsRef.current.shift();
      }
      setPointerLogs([...logsRef.current]);

      // Expose globally for diagnostics and test verification
      (window as any).__lastPointerEvents = [...logsRef.current];
      (window as any).__debugMetrics = {
        viewport: { width: window.innerWidth, height: window.innerHeight },
        visualViewport: window.visualViewport
          ? { width: window.visualViewport.width, height: window.visualViewport.height, scale: window.visualViewport.scale }
          : null,
        dpr: window.devicePixelRatio,
        isSecureContext: window.isSecureContext,
        lastPointerType: e.pointerType,
        activeShell,
        last20PointerEvents: [...logsRef.current],
      };
    };

    const pointerEvents = ['pointerdown', 'pointerup', 'pointercancel'] as const;
    pointerEvents.forEach((evt) => {
      window.addEventListener(evt, handlePointer, { passive: true, capture: true });
    });

    return () => {
      window.removeEventListener('resize', measure);
      if (window.visualViewport) {
        window.visualViewport.removeEventListener('resize', measure);
        window.visualViewport.removeEventListener('scroll', measure);
      }
      pointerEvents.forEach((evt) => {
        window.removeEventListener(evt, handlePointer, { capture: true });
      });
    };
  }, [isEnabled, activeShell]);

  if (!isEnabled || !isOpen) return null;

  return (
    <aside
      aria-label="Mobile Diagnostics HUD"
      className="fixed top-12 left-2 z-[105] bg-paper-950/95 text-green-400 font-mono text-[11px] p-2.5 rounded-lg border border-green-500/40 shadow-2xl backdrop-blur-md select-none max-w-[340px] w-full pointer-events-auto"
    >
      <div className="flex items-center justify-between border-b border-green-500/30 pb-1.5 mb-1.5 text-xs text-white">
        <div className="flex items-center gap-1.5 font-bold">
          <Bug className="w-3.5 h-3.5 text-green-400 animate-pulse" />
          <span>Mobile Diagnostics (?debug=1)</span>
        </div>
        <div className="flex items-center gap-1">
          <a
            href="/diagnostics"
            target="_blank"
            rel="noreferrer"
            className="p-1 hover:bg-white/10 rounded text-green-400 hover:text-white flex items-center gap-0.5 text-[10px]"
            title="Open Full Self-Test Suite"
            aria-label="Open Full Self-Test Suite"
          >
            <Activity className="w-3 h-3" />
            <span>Test</span>
          </a>
          <button
            type="button"
            onClick={() => setIsMinimized(!isMinimized)}
            className="p-1 hover:bg-white/10 rounded text-paper-400 hover:text-white"
            title={isMinimized ? 'Expand' : 'Minimize'}
            aria-label={isMinimized ? 'Expand' : 'Minimize'}
          >
            {isMinimized ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </button>
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            className="p-1 hover:bg-white/10 rounded text-paper-400 hover:text-white"
            title="Close overlay"
            aria-label="Close overlay"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      </div>

      {!isMinimized && (
        <div className="space-y-1">
          <div className="flex justify-between">
            <span className="text-paper-400">Viewport:</span>
            <span className="font-bold text-white">{viewport.width} x {viewport.height}</span>
          </div>

          <div className="flex justify-between">
            <span className="text-paper-400">visualViewport:</span>
            <span className="text-white">
              {visualVp.width} x {visualVp.height} ({visualVp.scale}x)
            </span>
          </div>

          <div className="flex justify-between">
            <span className="text-paper-400">devicePixelRatio:</span>
            <span className="text-white">{dpr}</span>
          </div>

          <div className="flex justify-between">
            <span className="text-paper-400">isSecureContext:</span>
            <span className={isSecure ? 'text-green-400 font-bold' : 'text-amber-400 font-bold'}>
              {isSecure ? 'true (Secure)' : 'false (Insecure)'}
            </span>
          </div>

          <div className="flex justify-between">
            <span className="text-paper-400">Active Shell:</span>
            <span className="font-bold text-accent uppercase">{activeShell}</span>
          </div>

          <div className="flex justify-between">
            <span className="text-paper-400">Pointer Type:</span>
            <span className="text-cyan-300 font-semibold">{lastPointerType}</span>
          </div>

          <div className="flex justify-between">
            <span className="text-paper-400">Safe-Area Insets:</span>
            <span className="text-white">
              T:{insets.top} R:{insets.right} B:{insets.bottom} L:{insets.left}
            </span>
          </div>

          <div className="pt-1.5 mt-1 border-t border-green-500/20">
            <div className="flex items-center justify-between text-paper-400 text-[10px] pb-1">
              <span className="flex items-center gap-1 font-semibold text-white">
                <Terminal className="w-3 h-3 text-green-400" />
                <span>Last 20 Pointer Events ({pointerLogs.length})</span>
              </span>
            </div>
            <div className="max-h-28 overflow-y-auto space-y-0.5 text-[10px] font-mono bg-black/40 p-1.5 rounded border border-white/5 overscroll-contain">
              {pointerLogs.length === 0 ? (
                <div className="text-paper-500 italic py-1 text-center">Tap / click to log pointer events</div>
              ) : (
                pointerLogs.slice().reverse().map((log) => (
                  <div key={log.id} className="flex items-center justify-between gap-1 text-paper-300 border-b border-white/5 pb-0.5">
                    <span className="text-green-300 shrink-0">{log.type.replace('pointer', '')}</span>
                    <span className="text-paper-400 shrink-0">({log.pointerType})</span>
                    <span className="text-cyan-400 shrink-0">{log.x},{log.y}</span>
                    <span className="truncate text-paper-400 text-right">{log.target}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </aside>
  );
};
