import React, { useEffect, useState, useRef } from 'react';
import { renderScheduler } from '../../services/renderScheduler';
import { thumbnailCache, mainPageCache } from '../../services/lruCache';
import { Activity, X, ChevronDown, ChevronUp } from 'lucide-react';

export const PerfDebugOverlay: React.FC = () => {
  const [isOpen, setIsOpen] = useState(true);
  const [isMinimized, setIsMinimized] = useState(false);
  const [fps, setFps] = useState(60);
  const [longestLongTask, setLongestLongTask] = useState(0);
  const [p95LongTask, setP95LongTask] = useState(0);
  const [longTaskCount, setLongTaskCount] = useState(0);
  const [canvasCount, setCanvasCount] = useState(0);
  const [domNodes, setDomNodes] = useState(0);
  const [heapMb, setHeapMb] = useState<number | null>(null);
  const [queueLength, setQueueLength] = useState(0);
  const [activeTasks, setActiveTasks] = useState(0);
  const [thumbCacheMb, setThumbCacheMb] = useState(0);
  const [mainCacheMb, setMainCacheMb] = useState(0);
  const taskDurations = useRef<number[]>([]);

  // Check URL query param ?perf=1
  const isEnabled = typeof window !== 'undefined' && window.location.search.includes('perf=1');

  useEffect(() => {
    if (!isEnabled) return;

    // 1. Long task observer
    let observer: PerformanceObserver | null = null;
    try {
      if ('PerformanceObserver' in window && PerformanceObserver.supportedEntryTypes?.includes('longtask')) {
        observer = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            const dur = Math.round(entry.duration);
            taskDurations.current.push(dur);
            setLongestLongTask((prev) => Math.max(prev, dur));
            setLongTaskCount((prev) => prev + 1);

            // Compute p95
            const sorted = [...taskDurations.current].sort((a, b) => a - b);
            const p95Idx = Math.floor(sorted.length * 0.95);
            setP95LongTask(sorted[p95Idx] || dur);
          }
        });
        observer.observe({ entryTypes: ['longtask'] });
      }
    } catch (e) {
      console.warn('LongTask observer not supported:', e);
    }

    // 2. FPS Counter loop
    let frameCount = 0;
    let lastTime = performance.now();
    let rAFId: number;

    const fpsLoop = () => {
      frameCount++;
      const now = performance.now();
      if (now - lastTime >= 1000) {
        setFps(Math.round((frameCount * 1000) / (now - lastTime)));
        frameCount = 0;
        lastTime = now;

        // Periodic snapshot of DOM & Memory
        const curCanvases = document.querySelectorAll('canvas').length;
        const curNodes = document.getElementsByTagName('*').length;
        const qLen = renderScheduler.getQueueLength();
        const aTasks = renderScheduler.getActiveCount();
        const tMb = parseFloat((thumbnailCache.getTotalBytes() / (1024 * 1024)).toFixed(2));
        const mMb = parseFloat((mainPageCache.getTotalBytes() / (1024 * 1024)).toFixed(2));

        setCanvasCount(curCanvases);
        setDomNodes(curNodes);
        setQueueLength(qLen);
        setActiveTasks(aTasks);
        setThumbCacheMb(tMb);
        setMainCacheMb(mMb);

        let curHeap: number | null = null;
        if ('memory' in performance && (performance as any).memory) {
          const used = (performance as any).memory.usedJSHeapSize;
          curHeap = parseFloat((used / (1024 * 1024)).toFixed(1));
          setHeapMb(curHeap);
        }

        // Expose globally for automated QA / scripts
        (window as any).__perfMetrics = {
          fps,
          longestLongTask: Math.max(...taskDurations.current, 0),
          p95LongTask: taskDurations.current.length > 0
            ? [...taskDurations.current].sort((a, b) => a - b)[Math.floor(taskDurations.current.length * 0.95)]
            : 0,
          longTaskCount: taskDurations.current.length,
          allLongTasks: [...taskDurations.current],
          domNodes: curNodes,
          canvasCount: curCanvases,
          heapMb: curHeap,
          thumbCacheMb: tMb,
          mainCacheMb: mMb,
          queueLength: qLen,
          activeTasks: aTasks
        };
      }
      rAFId = requestAnimationFrame(fpsLoop);
    };

    rAFId = requestAnimationFrame(fpsLoop);

    return () => {
      cancelAnimationFrame(rAFId);
      if (observer) observer.disconnect();
    };
  }, [isEnabled]);

  if (!isEnabled || !isOpen) return null;

  return (
    <aside
      aria-label="Performance Debug Overlay"
      className="fixed bottom-3 left-3 z-[100] bg-black/90 text-green-400 font-mono text-[11px] p-2.5 rounded-lg border border-green-500/40 shadow-2xl backdrop-blur-md select-none w-64 pointer-events-auto"
    >
      <div className="flex items-center justify-between border-b border-green-500/30 pb-1.5 mb-1.5 text-xs text-white">
        <div className="flex items-center gap-1.5 font-bold">
          <Activity className="w-3.5 h-3.5 text-green-400 animate-pulse" />
          <span>Paper Work Perf HUD</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setIsMinimized(!isMinimized)}
            className="p-0.5 hover:bg-white/10 rounded text-gray-400 hover:text-white"
            title={isMinimized ? 'Expand' : 'Minimize'}
          >
            {isMinimized ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </button>
          <button
            onClick={() => setIsOpen(false)}
            className="p-0.5 hover:bg-white/10 rounded text-gray-400 hover:text-white"
            title="Close overlay"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      </div>

      {!isMinimized && (
        <div className="space-y-1">
          <div className="flex justify-between">
            <span className="text-gray-400">FPS:</span>
            <span className={`font-bold ${fps < 30 ? 'text-red-400' : fps < 50 ? 'text-yellow-400' : 'text-green-400'}`}>
              {fps} fps
            </span>
          </div>

          <div className="flex justify-between">
            <span className="text-gray-400">Longest task:</span>
            <span className={`font-bold ${longestLongTask > 100 ? 'text-red-400' : longestLongTask > 50 ? 'text-yellow-400' : 'text-green-400'}`}>
              {longestLongTask} ms ({longTaskCount})
            </span>
          </div>

          <div className="flex justify-between">
            <span className="text-gray-400">p95 task:</span>
            <span className={`font-bold ${p95LongTask > 80 ? 'text-red-400' : p95LongTask > 50 ? 'text-yellow-400' : 'text-green-400'}`}>
              {p95LongTask} ms
            </span>
          </div>

          <div className="flex justify-between">
            <span className="text-gray-400">DOM nodes:</span>
            <span className={`font-bold ${domNodes > 1500 ? 'text-yellow-400' : 'text-green-400'}`}>
              {domNodes.toLocaleString()}
            </span>
          </div>

          <div className="flex justify-between">
            <span className="text-gray-400">Canvas count:</span>
            <span className="font-bold text-white">{canvasCount}</span>
          </div>

          <div className="flex justify-between">
            <span className="text-gray-400">Render queue:</span>
            <span className="text-white">
              {queueLength} pending / {activeTasks} active
            </span>
          </div>

          <div className="flex justify-between">
            <span className="text-gray-400">Thumb cache:</span>
            <span className="text-white">
              {thumbCacheMb} MB ({thumbnailCache.getCount()})
            </span>
          </div>

          <div className="flex justify-between">
            <span className="text-gray-400">Main cache:</span>
            <span className="text-white">
              {mainCacheMb} MB ({mainPageCache.getCount()})
            </span>
          </div>

          {heapMb !== null && (
            <div className="flex justify-between">
              <span className="text-gray-400">JS Heap:</span>
              <span className="font-bold text-cyan-300">{heapMb} MB</span>
            </div>
          )}
        </div>
      )}
    </aside>
  );
};
