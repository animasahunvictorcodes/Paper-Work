import React, { useRef, useState, useEffect } from 'react';
import { useEditorStore } from '../../store/editorStore';
import {
  Pen,
  Type,
  Upload,
  Calendar,
  User,
  Trash2,
  Camera,
  Undo2,
  Info,
  X,
  Check,
} from 'lucide-react';
import { sounds } from '../../services/soundEffects';
import { toastManager } from '../../services/toastManager';

interface SignaturePadProps {
  onClose?: () => void;
  onSelectPending?: (dataUrl: string) => void;
}

export const SignaturePad: React.FC<SignaturePadProps> = ({
  onClose,
  onSelectPending,
}) => {
  const {
    saveSignature,
    deleteSavedSignature,
    savedSignatures,
    setPendingSignature,
    addAnnotation,
    currentPageIndex,
    selectAnnotation,
    setActiveTool,
    setAnnotationSubTool,
  } = useEditorStore();

  const [tab, setTab] = useState<'draw' | 'type' | 'upload' | 'camera'>('draw');
  const [typedName, setTypedName] = useState('');
  const [typedFont, setTypedFont] = useState<'cursive' | 'serif' | 'sans'>('cursive');
  const [penColor, setPenColor] = useState('#18181b');
  const [penWidth, setPenWidth] = useState(2.5);
  const [rememberOnDevice, setRememberOnDevice] = useState(false); // OFF by default (Requirement M3.3)
  const [showLearnMore, setShowLearnMore] = useState(false);
  const [showInitialsInput, setShowInitialsInput] = useState(false);
  const [initialsValue, setInitialsValue] = useState('JD');

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const isDrawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const lastMidRef = useRef<{ x: number; y: number } | null>(null);
  const strokesRef = useRef<ImageData[]>([]);

  // Stop camera stream helper
  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => {
    if (tab === 'camera') {
      setCameraError(null);
      navigator.mediaDevices
        ?.getUserMedia({ video: { facingMode: 'environment' } })
        .then((stream) => {
          streamRef.current = stream;
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
            videoRef.current.play();
          }
        })
        .catch(() => {
          setCameraError('Camera access unavailable. Use Upload or Draw tab.');
        });
    } else {
      stopCamera();
    }
    return () => stopCamera();
  }, [tab]);

  // Initialize canvas
  useEffect(() => {
    if (tab === 'draw' && canvasRef.current) {
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.strokeStyle = penColor;
        ctx.lineWidth = penWidth;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
      }
    }
  }, [tab, penColor, penWidth]);

  const saveStrokeState = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    strokesRef.current.push(ctx.getImageData(0, 0, canvas.width, canvas.height));
  };

  const undoStroke = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (strokesRef.current.length > 0) {
      strokesRef.current.pop();
      if (strokesRef.current.length > 0) {
        const last = strokesRef.current[strokesRef.current.length - 1];
        ctx.putImageData(last, 0, 0);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    } else {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  };

  const clearCanvas = () => {
    if (canvasRef.current) {
      const ctx = canvasRef.current.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
      }
    }
    strokesRef.current = [];
  };

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>, canvas: HTMLCanvasElement) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = rect.width > 0 ? canvas.width / rect.width : 1;
    const scaleY = rect.height > 0 ? canvas.height / rect.height : 1;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    e.preventDefault();
    saveStrokeState();
    const pt = getCanvasPoint(e, canvas);

    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // ignore if synthetic event
    }
    isDrawingRef.current = true;
    setIsDrawing(true);
    lastPointRef.current = pt;
    lastMidRef.current = pt;

    // Draw initial dot for crisp single-tap or stroke start
    ctx.fillStyle = penColor;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, penWidth / 2, 0, Math.PI * 2);
    ctx.fill();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const pt = getCanvasPoint(e, canvas);
    const last = lastPointRef.current ?? pt;
    const lastMid = lastMidRef.current ?? last;
    const mid = { x: (last.x + pt.x) / 2, y: (last.y + pt.y) / 2 };

    ctx.strokeStyle = penColor;
    ctx.lineWidth = penWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(lastMid.x, lastMid.y);
    ctx.quadraticCurveTo(last.x, last.y, mid.x, mid.y);
    ctx.stroke();

    lastPointRef.current = pt;
    lastMidRef.current = mid;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (ctx && lastPointRef.current && lastMidRef.current) {
      ctx.strokeStyle = penColor;
      ctx.lineWidth = penWidth;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(lastMidRef.current.x, lastMidRef.current.y);
      ctx.lineTo(lastPointRef.current.x, lastPointRef.current.y);
      ctx.stroke();
    }
    try {
      canvas.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    isDrawingRef.current = false;
    lastPointRef.current = null;
    lastMidRef.current = null;
    setIsDrawing(false);
  };

  // Pipeline for placing signature / mark onto document
  const proceedToPlacement = (dataUrl: string, tapToPlace = false) => {
    if (rememberOnDevice) {
      saveSignature(dataUrl);
    }

    if (!tapToPlace) {
      // Clear any stale pendingSignature first so clicking/dragging on canvas won't drop a duplicate
      setPendingSignature(null);
      // Directly place signature annotation onto the active page center
      addAnnotation({
        type: 'signature',
        pageIndex: currentPageIndex,
        x: 0.35,
        y: 0.40,
        width: 0.30,
        height: 0.12,
        color: '#000000',
        strokeWidth: 1,
        imageDataUrl: dataUrl,
      });

      toastManager.show({
        message: 'Signature placed! Drag to move, handles to resize.',
        type: 'success',
        durationMs: 4000,
      });
    } else {
      setPendingSignature(dataUrl);
      onSelectPending?.(dataUrl);
      toastManager.show({
        message: 'Tap anywhere on the page to drop your signature.',
        type: 'info',
        durationMs: 4000,
      });
    }

    // Switch to annotate tool in select mode so user can immediately move/scale/rotate it
    setActiveTool('annotate');
    setAnnotationSubTool('select');

    sounds.playStamp();

    if (onClose) onClose();
  };

  const handleCreateSignature = () => {
    let dataUrl = '';
    if (tab === 'draw' && canvasRef.current) {
      dataUrl = canvasRef.current.toDataURL('image/png');
    } else if (tab === 'type' && typedName.trim()) {
      const offCanvas = document.createElement('canvas');
      offCanvas.width = 400;
      offCanvas.height = 120;
      const ctx = offCanvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = penColor;
        ctx.font = typedFont === 'cursive'
          ? 'italic 38px "Caveat", "Dancing Script", cursive, Georgia'
          : typedFont === 'serif'
          ? 'italic 36px Georgia, serif'
          : '34px sans-serif';
        ctx.textBaseline = 'middle';
        ctx.fillText(typedName, 20, 60);
        dataUrl = offCanvas.toDataURL('image/png');
      }
    }

    if (dataUrl) {
      proceedToPlacement(dataUrl);
    }
  };

  const handleUploadImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const url = reader.result as string;
      proceedToPlacement(url);
    };
    reader.readAsDataURL(file);
  };

  const handleCaptureCamera = () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const offCanvas = document.createElement('canvas');
    offCanvas.width = 400;
    offCanvas.height = 180;
    const ctx = offCanvas.getContext('2d');
    if (!ctx) return;

    const sx = Math.max(0, (video.videoWidth - 400) / 2);
    const sy = Math.max(0, (video.videoHeight - 180) / 2);
    ctx.drawImage(video, sx, sy, Math.min(video.videoWidth, 400), Math.min(video.videoHeight, 180), 0, 0, 400, 180);

    const imgData = ctx.getImageData(0, 0, 400, 180);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      const brightness = (d[i] + d[i + 1] + d[i + 2]) / 3;
      if (brightness > 135) {
        d[i + 3] = 0;
      } else {
        d[i] = 24;
        d[i + 1] = 24;
        d[i + 2] = 27;
        d[i + 3] = 255;
      }
    }
    ctx.putImageData(imgData, 0, 0);
    const dataUrl = offCanvas.toDataURL('image/png');
    stopCamera();
    proceedToPlacement(dataUrl);
  };

  // Add Date uses the exact same pipeline (Requirement M3.3)
  const handleAddDateStamp = () => {
    const today = new Date().toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
    const offCanvas = document.createElement('canvas');
    offCanvas.width = 240;
    offCanvas.height = 60;
    const ctx = offCanvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = penColor;
      ctx.font = 'bold 22px sans-serif';
      ctx.textBaseline = 'middle';
      ctx.fillText(today, 10, 30);
      proceedToPlacement(offCanvas.toDataURL('image/png'));
    }
  };

  // Add Initials uses the exact same pipeline without native prompt (Requirement M3.3)
  const handleAddInitialsStamp = (rawInitials?: string) => {
    const initials = (rawInitials ?? initialsValue).trim() || 'JD';
    const offCanvas = document.createElement('canvas');
    offCanvas.width = 140;
    offCanvas.height = 80;
    const ctx = offCanvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = penColor;
      ctx.font = 'italic bold 36px "Caveat", cursive, Georgia';
      ctx.textBaseline = 'middle';
      ctx.fillText(initials.toUpperCase().slice(0, 5), 15, 40);
      setShowInitialsInput(false);
      proceedToPlacement(offCanvas.toDataURL('image/png'));
    }
  };

  // Quick Form Marks (Checkmark, Cross, Bullet Dot)
  const handleAddQuickMark = (symbol: 'check' | 'cross' | 'dot') => {
    const offCanvas = document.createElement('canvas');
    offCanvas.width = 80;
    offCanvas.height = 80;
    const ctx = offCanvas.getContext('2d');
    if (!ctx) return;
    ctx.strokeStyle = penColor;
    ctx.fillStyle = penColor;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 8;

    if (symbol === 'check') {
      ctx.beginPath();
      ctx.moveTo(16, 44);
      ctx.lineTo(34, 62);
      ctx.lineTo(66, 20);
      ctx.stroke();
    } else if (symbol === 'cross') {
      ctx.beginPath();
      ctx.moveTo(20, 20);
      ctx.lineTo(60, 60);
      ctx.moveTo(60, 20);
      ctx.lineTo(20, 60);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(40, 40, 14, 0, Math.PI * 2);
      ctx.fill();
    }
    proceedToPlacement(offCanvas.toDataURL('image/png'), true);
  };

  return (
    <div className="space-y-3.5 font-sans text-paper-900 dark:text-paper-100 select-none pb-2">
      {/* Honest note with single short line & disclosure (Requirement M3.3, C3: Contrast >= 4.5:1) */}
      <div className="flex items-center justify-between p-2 rounded-xl bg-paper-100 dark:bg-paper-800/80 border border-paper-200 dark:border-paper-700 text-xs">
        <span className="text-paper-800 dark:text-paper-200 truncate">
          Electronic visual mark, not a certificate-based digital signature.
        </span>
        <button
          type="button"
          onClick={() => setShowLearnMore(true)}
          className="text-accent font-bold hover:underline shrink-0 ml-1.5 flex items-center gap-0.5"
        >
          <Info className="w-3.5 h-3.5" />
          <span>Learn more</span>
        </button>
      </div>

      {/* Date, Initials & Quick Form Marks */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={handleAddDateStamp}
          className="min-h-[44px] flex items-center justify-center gap-1.5 p-2 bg-paper-100 dark:bg-paper-800 hover:bg-paper-200 dark:hover:bg-paper-700 text-xs font-bold rounded-xl border border-paper-200 dark:border-paper-700"
        >
          <Calendar className="w-4 h-4 text-accent" />
          <span>Add Date</span>
        </button>
        <button
          type="button"
          onClick={() => setShowInitialsInput((v) => !v)}
          className={`min-h-[44px] flex items-center justify-center gap-1.5 p-2 text-xs font-bold rounded-xl border ${
            showInitialsInput
              ? 'bg-accent/15 border-accent text-accent'
              : 'bg-paper-100 dark:bg-paper-800 hover:bg-paper-200 dark:hover:bg-paper-700 border-paper-200 dark:border-paper-700'
          }`}
        >
          <User className="w-4 h-4 text-accent" />
          <span>Add Initials</span>
        </button>
      </div>

      {showInitialsInput && (
        <div className="p-2.5 rounded-xl bg-paper-100 dark:bg-paper-800 border border-paper-300 dark:border-paper-700 flex items-center gap-2">
          <input
            type="text"
            value={initialsValue}
            onChange={(e) => setInitialsValue(e.target.value.slice(0, 5))}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleAddInitialsStamp();
            }}
            placeholder="JD"
            maxLength={5}
            aria-label="Enter your initials"
            className="px-2.5 py-1.5 text-xs font-bold uppercase rounded-lg border border-paper-300 dark:border-paper-600 bg-white dark:bg-paper-900"
            style={{ width: '76px' }}
          />
          <button
            type="button"
            onClick={() => handleAddInitialsStamp()}
            className="flex-1 py-1.5 px-3 rounded-lg bg-accent hover:bg-accent-hover text-white text-xs font-bold"
          >
            Place Initials
          </button>
        </div>
      )}

      <div className="grid grid-cols-3 gap-1.5">
        <button
          type="button"
          onClick={() => handleAddQuickMark('check')}
          className="py-1.5 px-2 bg-paper-50 dark:bg-paper-900 hover:border-accent border border-paper-200 dark:border-paper-700 rounded-lg text-xs font-bold flex items-center justify-center gap-1"
          title="Tap anywhere on page to place a Checkmark"
        >
          <Check className="w-3.5 h-3.5 text-emerald-600" />
          <span>Check</span>
        </button>
        <button
          type="button"
          onClick={() => handleAddQuickMark('cross')}
          className="py-1.5 px-2 bg-paper-50 dark:bg-paper-900 hover:border-accent border border-paper-200 dark:border-paper-700 rounded-lg text-xs font-bold flex items-center justify-center gap-1"
          title="Tap anywhere on page to place an X Mark"
        >
          <X className="w-3.5 h-3.5 text-red-600" />
          <span>Cross</span>
        </button>
        <button
          type="button"
          onClick={() => handleAddQuickMark('dot')}
          className="py-1.5 px-2 bg-paper-50 dark:bg-paper-900 hover:border-accent border border-paper-200 dark:border-paper-700 rounded-lg text-xs font-bold flex items-center justify-center gap-1"
          title="Tap anywhere on page to place a Bullet Dot"
        >
          <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ backgroundColor: 'currentColor' }} />
          <span>Dot</span>
        </button>
      </div>

      {/* Mode Tabs: Draw, Type, Upload, Camera */}
      <div className="flex border-b border-paper-300 dark:border-paper-700">
        {(['draw', 'type', 'upload', 'camera'] as const).map((t) => {
          const isCamera = t === 'camera';
          const hasCameraSupport = typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia);
          return (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`flex-1 min-h-[44px] text-xs font-bold capitalize transition-colors border-b-2 -mb-[2px] ${
                tab === t
                  ? 'border-accent text-accent'
                  : isCamera && !hasCameraSupport
                  ? 'border-transparent text-paper-500 dark:text-paper-400 hover:text-paper-700 dark:hover:text-paper-200'
                  : 'border-transparent text-paper-700 dark:text-paper-300 hover:text-paper-900 dark:hover:text-paper-100'
              }`}
              data-testid={`sig-tab-${t}`}
            >
              {t}
              {isCamera && !hasCameraSupport ? ' (off)' : ''}
            </button>
          );
        })}
      </div>

      {/* Tab 1: Draw Pad with Light Paper Background, Baseline Guide, "Sign here" Placeholder, Color & Width (C3) */}
      {tab === 'draw' && (
        <div className="space-y-3" data-testid="sig-draw-panel">
          <div className="relative border-2 border-paper-300 dark:border-paper-600 rounded-xl bg-[#faf8f5] dark:bg-[#f5f0e6] overflow-hidden shadow-inner">
            {/* "Sign here" Placeholder & Baseline Guide (C3: Light paper bg in both themes so all ink colors stay visible) */}
            <div className="absolute inset-0 flex flex-col justify-end pb-7 px-6 pointer-events-none select-none">
              <span className="text-paper-600 text-sm font-sans font-bold tracking-wider mb-1 opacity-70">
                Sign here
              </span>
              <div className="w-full border-b-2 border-dashed border-paper-400/80" />
            </div>

            <canvas
              ref={canvasRef}
              width={340}
              height={140}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className="w-full h-36 block cursor-crosshair touch-none relative z-10"
              style={{ touchAction: 'none' }}
              data-testid="signature-canvas"
            />
          </div>

          {/* Color & Stroke Thickness Controls */}
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-1.5">
              {['#18181b', '#1d4ed8', '#b91c1c'].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setPenColor(c)}
                  className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg"
                  aria-label={`Pen color ${c}`}
                >
                  <span
                    className={`w-5 h-5 rounded-full border-2 ${
                      penColor === c ? 'border-accent scale-110 shadow-sm' : 'border-paper-300 dark:border-paper-600'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1">
              {[1.5, 2.5, 4].map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => setPenWidth(w)}
                  className={`min-h-[36px] px-2.5 rounded-lg border text-xs font-sans font-bold ${
                    penWidth === w
                      ? 'bg-accent text-accent-contrast border-accent'
                      : 'bg-paper-100 dark:bg-paper-800 border-paper-300 dark:border-paper-700 text-paper-700 dark:text-paper-300'
                  }`}
                >
                  {w}px
                </button>
              ))}
            </div>
          </div>

          {/* Undo stroke & Clear actions */}
          <div className="flex items-center justify-between pt-1">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={undoStroke}
                className="min-h-[44px] px-3 py-1.5 rounded-xl border border-paper-300 dark:border-paper-700 text-xs font-bold text-paper-700 dark:text-paper-300 hover:bg-paper-200 dark:hover:bg-paper-800 flex items-center gap-1"
              >
                <Undo2 className="w-3.5 h-3.5" />
                <span>Undo</span>
              </button>
              <button
                type="button"
                onClick={clearCanvas}
                className="min-h-[44px] px-3 py-1.5 text-xs font-bold text-paper-600 dark:text-paper-400 hover:text-paper-900"
              >
                Clear
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  let dataUrl = '';
                  if (tab === 'draw' && canvasRef.current) {
                    dataUrl = canvasRef.current.toDataURL('image/png');
                  }
                  if (dataUrl) proceedToPlacement(dataUrl, true);
                }}
                className="min-h-[44px] px-3 py-2 bg-paper-200 dark:bg-paper-800 text-paper-900 dark:text-paper-100 font-bold text-xs rounded-xl hover:bg-paper-300 dark:hover:bg-paper-700 flex items-center gap-1"
                title="Tap anywhere on the document to place signature"
              >
                <span>Tap to Place</span>
              </button>
              <button
                type="button"
                onClick={handleCreateSignature}
                className="min-h-[44px] px-4 py-2 bg-accent text-accent-contrast font-bold text-xs rounded-xl shadow-flat-sm hover:brightness-110 flex items-center gap-1.5"
              >
                <Check className="w-4 h-4" />
                <span>Place in Center</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Type Signature */}
      {tab === 'type' && (
        <div className="space-y-3">
          <input
            type="text"
            placeholder="Type your name"
            value={typedName}
            onChange={(e) => setTypedName(e.target.value)}
            className="w-full px-3 py-2 text-base rounded-xl border border-paper-300 dark:border-paper-700 bg-white dark:bg-paper-950 font-serif"
          />

          <div className="flex items-center gap-2">
            {(['cursive', 'serif', 'sans'] as const).map((font) => (
              <button
                key={font}
                type="button"
                onClick={() => setTypedFont(font)}
                className={`min-h-[44px] flex-1 rounded-xl border text-xs capitalize ${
                  typedFont === font
                    ? 'bg-accent text-accent-contrast border-accent font-bold'
                    : 'bg-paper-100 dark:bg-paper-800 border-paper-300 dark:border-paper-700'
                }`}
              >
                {font}
              </button>
            ))}
          </div>

          {typedName && (
            <div
              className={`p-4 rounded-xl border border-paper-300 dark:border-paper-700 bg-white dark:bg-paper-950 text-center text-2xl ${
                typedFont === 'cursive' ? 'italic font-serif' : typedFont === 'serif' ? 'font-serif' : 'font-sans'
              }`}
              style={{ color: penColor }}
            >
              {typedName}
            </div>
          )}

          <button
            type="button"
            onClick={handleCreateSignature}
            disabled={!typedName.trim()}
            className="w-full min-h-[44px] bg-accent text-accent-contrast font-bold text-xs rounded-xl shadow-flat-sm disabled:opacity-40"
          >
            Place Typed Signature
          </button>
        </div>
      )}

      {/* Tab 3: Upload Image */}
      {tab === 'upload' && (
        <div className="space-y-3">
          <label className="flex flex-col items-center justify-center border-2 border-dashed border-paper-300 dark:border-paper-700 hover:border-accent rounded-xl p-6 cursor-pointer">
            <Upload className="w-6 h-6 text-paper-400 mb-1" />
            <span className="text-xs font-bold text-paper-700 dark:text-paper-300">
              Select PNG, JPG, or WebP signature
            </span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={handleUploadImage}
            />
          </label>
        </div>
      )}

      {/* Tab 4: Camera (C3: Camera notice appears ONLY when tapping camera tab; contrast >= 4.5:1) */}
      {tab === 'camera' && (
        <div className="space-y-3" data-testid="sig-camera-panel">
          {typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia ? (
            <div className="p-3.5 text-xs bg-amber-50 dark:bg-amber-950/40 text-amber-950 dark:text-amber-100 border border-amber-300 dark:border-amber-700 rounded-xl font-medium leading-relaxed">
              Camera capture is unavailable because this page is not using HTTPS or lacks camera permission. Use the Draw or Upload tab instead.
            </div>
          ) : cameraError ? (
            <div className="p-3.5 text-xs bg-amber-50 dark:bg-amber-950/40 text-amber-950 dark:text-amber-100 border border-amber-300 dark:border-amber-700 rounded-xl font-medium leading-relaxed">
              {cameraError}
            </div>
          ) : (
            <div className="relative border border-paper-300 dark:border-paper-700 rounded-xl overflow-hidden bg-black aspect-video flex items-center justify-center">
              <video ref={videoRef} playsInline muted className="w-full h-full object-cover" />
              <div className="absolute inset-4 border-2 border-dashed border-white/60 pointer-events-none rounded flex items-end justify-center pb-2">
                <span className="bg-black/60 text-white text-[10px] font-sans px-2 py-0.5 rounded">
                  Hold signed paper inside frame
                </span>
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={handleCaptureCamera}
            disabled={typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia || !!cameraError}
            className="w-full min-h-[44px] bg-accent text-accent-contrast font-bold text-xs rounded-xl shadow-flat-sm flex items-center justify-center gap-1.5 disabled:opacity-40"
          >
            <Camera className="w-4 h-4" />
            <span>Capture & Extract Ink</span>
          </button>
        </div>
      )}

      {/* "Remember on this device" Toggle (OFF by default, Requirement M3.3) */}
      <div className="flex items-center justify-between pt-2 border-t border-paper-200 dark:border-paper-800 px-1">
        <label className="flex items-center gap-2 cursor-pointer text-xs font-medium text-paper-800 dark:text-paper-200">
          <input
            type="checkbox"
            checked={rememberOnDevice}
            onChange={(e) => setRememberOnDevice(e.target.checked)}
            className="w-4 h-4 rounded accent-accent"
          />
          <span>Remember on this device</span>
        </label>
      </div>

      {/* Honest Disclosure (C3: Contrast >= 4.5:1) */}
      <div className="flex items-center justify-between text-[11px] text-paper-700 dark:text-paper-300 font-sans px-1">
        <span>Your signature never leaves your device.</span>
        <button
          type="button"
          onClick={() => setShowLearnMore(true)}
          className="text-accent underline font-semibold hover:text-accent-hover"
        >
          Learn more
        </button>
      </div>

      {/* Saved Signatures List with Delete Button (Requirement M3.3) */}
      {savedSignatures.length > 0 && (
        <div className="space-y-2 pt-2 border-t border-paper-200 dark:border-paper-800">
          <span className="text-[11px] font-sans font-bold text-paper-500 uppercase tracking-wider px-1">
            Saved Signatures
          </span>
          <div className="space-y-1.5 max-h-36 overflow-y-auto">
            {savedSignatures.map((sig, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between p-2 rounded-xl border border-paper-200 dark:border-paper-700 bg-white dark:bg-paper-950"
              >
                <img
                  src={sig}
                  alt="Saved signature"
                  className="h-8 max-w-[140px] object-contain cursor-pointer"
                  onClick={() => proceedToPlacement(sig)}
                />
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => proceedToPlacement(sig, true)}
                    className="min-h-[36px] px-2 text-xs font-bold text-paper-700 dark:text-paper-300 hover:text-accent"
                    title="Tap on page to drop signature"
                  >
                    Tap-to-place
                  </button>
                  <button
                    type="button"
                    onClick={() => proceedToPlacement(sig)}
                    className="min-h-[36px] px-2.5 text-xs font-bold text-accent hover:underline"
                  >
                    Center
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteSavedSignature(sig)}
                    className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded text-paper-500 hover:text-accent"
                    aria-label="Delete saved signature"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* "Learn More" Legal Notice Disclosure Dialog */}
      {showLearnMore && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Digital Signature Disclosure"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
        >
          <div className="w-full max-w-sm bg-paper-100 dark:bg-paper-900 border border-paper-300 dark:border-paper-700 rounded-2xl p-5 shadow-2xl space-y-3 font-sans text-xs">
            <div className="flex items-center justify-between border-b border-paper-200 dark:border-paper-800 pb-2">
              <h4 className="font-bold text-sm text-paper-900 dark:text-paper-100">
                Signature Notice & Disclosure
              </h4>
              <button
                type="button"
                onClick={() => setShowLearnMore(false)}
                className="p-1 text-paper-500 hover:text-paper-900"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-paper-700 dark:text-paper-300 leading-relaxed">
              Paper Work stamps an electronic visual mark into the PDF page raster. It does not generate cryptographic PKI X.509 certificate-based digital signatures or cryptographic timestamp tokens.
            </p>
            <p className="text-paper-700 dark:text-paper-300 leading-relaxed font-sans text-[11px]">
              If you check "Remember on this device", your signature is saved exclusively in your browser's private IndexedDB storage. It is never uploaded to any server or cloud service.
            </p>
            <p className="text-paper-700 dark:text-paper-300 leading-relaxed">
              Under US ESIGN and EU eIDAS regulations, electronic visual marks are widely accepted for standard agreements, invoices, and acknowledgments.
            </p>
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setShowLearnMore(false)}
                className="min-h-[44px] px-4 bg-accent text-accent-contrast rounded-xl font-bold"
              >
                Understood
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
