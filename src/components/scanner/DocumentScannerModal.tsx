import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useEditorStore } from '../../store/editorStore';
import { documentScanner, Quad, ScanFilterType } from '../../services/documentScanner';
import { convertImagesToPdf } from '../../services/imageToPdf';
import { searchablePdfService } from '../../services/searchablePdfService';
import {
  Camera,
  X,
  RotateCw,
  Check,
  Upload,
  Sparkles,
  Sliders,
  Maximize2,
  RefreshCw,
  Sun,
  FileCheck,
  Plus,
} from 'lucide-react';

interface DocumentScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddPageToDocument?: (pdfBytes: Uint8Array) => void;
}

export const DocumentScannerModal: React.FC<DocumentScannerModalProps> = ({
  isOpen,
  onClose,
  onAddPageToDocument,
}) => {
  const { addAdditionalDoc, fileName, setDocument } = useEditorStore();

  const [step, setStep] = useState<'camera' | 'crop' | 'filter'>('camera');
  const [capturedCanvas, setCapturedCanvas] = useState<HTMLCanvasElement | null>(null);
  const [quad, setQuad] = useState<Quad>({
    tl: { x: 50, y: 50 },
    tr: { x: 350, y: 50 },
    br: { x: 350, y: 550 },
    bl: { x: 50, y: 550 },
  });
  const [activeCorner, setActiveCorner] = useState<keyof Quad | null>(null);
  const [filterType, setFilterType] = useState<ScanFilterType>('bw');
  const [rectifiedCanvas, setRectifiedCanvas] = useState<HTMLCanvasElement | null>(null);
  const [filteredCanvas, setFilteredCanvas] = useState<HTMLCanvasElement | null>(null);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [scannedImages, setScannedImages] = useState<File[]>([]);
  const [makeSearchable, setMakeSearchable] = useState(true);

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const cropCanvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Stop camera helper
  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  // Start Camera
  const startCameraStream = useCallback(async () => {
    setCameraError(null);
    try {
      stopCamera();
      const stream = await documentScanner.startCamera(facingMode);
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play().catch((e) => console.warn('Camera play notice:', e));
      }
    } catch (err: any) {
      setCameraError('Camera access unavailable. Please grant camera permission or upload a photo.');
    }
  }, [facingMode]);

  useEffect(() => {
    if (isOpen && step === 'camera') {
      startCameraStream();
    } else {
      stopCamera();
    }
    return () => stopCamera();
  }, [isOpen, step, startCameraStream]);

  // Capture frame
  const handleCapture = () => {
    if (!videoRef.current) return;
    const canvas = documentScanner.captureVideoFrame(videoRef.current);
    const detectedQuad = documentScanner.detectDocumentCorners(canvas);
    setCapturedCanvas(canvas);
    setQuad(detectedQuad);
    stopCamera();
    setStep('crop');
  };

  // Upload photo alternative
  const handleUploadPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(img, 0, 0);

      const detectedQuad = documentScanner.detectDocumentCorners(canvas);
      setCapturedCanvas(canvas);
      setQuad(detectedQuad);
      stopCamera();
      setStep('crop');
    };
    img.onerror = () => URL.revokeObjectURL(url);
    img.src = url;
  };

  // Redraw crop overlay
  useEffect(() => {
    if (step !== 'crop' || !capturedCanvas || !cropCanvasRef.current) return;
    const canvas = cropCanvasRef.current;
    const ctx = canvas.getContext('2d')!;

    canvas.width = capturedCanvas.width;
    canvas.height = capturedCanvas.height;

    // Draw base captured photo
    ctx.drawImage(capturedCanvas, 0, 0);

    // Dim background scrim
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Cutout polygon
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.moveTo(quad.tl.x, quad.tl.y);
    ctx.lineTo(quad.tr.x, quad.tr.y);
    ctx.lineTo(quad.br.x, quad.br.y);
    ctx.lineTo(quad.bl.x, quad.bl.y);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Quad border line
    ctx.save();
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = Math.max(3, canvas.width / 250);
    ctx.beginPath();
    ctx.moveTo(quad.tl.x, quad.tl.y);
    ctx.lineTo(quad.tr.x, quad.tr.y);
    ctx.lineTo(quad.br.x, quad.br.y);
    ctx.lineTo(quad.bl.x, quad.bl.y);
    ctx.closePath();
    ctx.stroke();

    // Corner handle circles
    const handleRadius = Math.max(14, canvas.width / 50);
    const corners = [
      { key: 'tl', p: quad.tl },
      { key: 'tr', p: quad.tr },
      { key: 'br', p: quad.br },
      { key: 'bl', p: quad.bl },
    ];

    for (const { p } of corners) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, handleRadius, 0, Math.PI * 2);
      ctx.fillStyle = '#dc2626';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
    }
    ctx.restore();
  }, [step, capturedCanvas, quad]);

  // Pointer interactions for corner pins
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!capturedCanvas || !cropCanvasRef.current) return;
    const canvas = cropCanvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    const clickX = (e.clientX - rect.left) * scaleX;
    const clickY = (e.clientY - rect.top) * scaleY;

    const hitDist = Math.max(35, canvas.width / 20);
    const corners: (keyof Quad)[] = ['tl', 'tr', 'br', 'bl'];

    let closest: keyof Quad | null = null;
    let minDist = Infinity;

    for (const c of corners) {
      const d = Math.hypot(quad[c].x - clickX, quad[c].y - clickY);
      if (d < hitDist && d < minDist) {
        minDist = d;
        closest = c;
      }
    }

    if (closest) {
      setActiveCorner(closest);
      canvas.setPointerCapture(e.pointerId);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!activeCorner || !cropCanvasRef.current) return;
    const canvas = cropCanvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    const curX = Math.max(0, Math.min(canvas.width, (e.clientX - rect.left) * scaleX));
    const curY = Math.max(0, Math.min(canvas.height, (e.clientY - rect.top) * scaleY));

    setQuad((prev) => ({
      ...prev,
      [activeCorner]: { x: curX, y: curY },
    }));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (activeCorner && cropCanvasRef.current) {
      cropCanvasRef.current.releasePointerCapture(e.pointerId);
      setActiveCorner(null);
    }
  };

  // Proceed from crop to perspective warp & filter
  const handleApplyCrop = () => {
    if (!capturedCanvas) return;
    setIsProcessing(true);
    setTimeout(() => {
      const warped = documentScanner.warpPerspective(capturedCanvas, quad);
      setRectifiedCanvas(warped);
      const filtered = documentScanner.applyFilter(warped, filterType);
      setFilteredCanvas(filtered);
      setIsProcessing(false);
      setStep('filter');
    }, 50);
  };

  // Change filter
  const handleFilterChange = (f: ScanFilterType) => {
    setFilterType(f);
    if (rectifiedCanvas) {
      const filtered = documentScanner.applyFilter(rectifiedCanvas, f);
      setFilteredCanvas(filtered);
    }
  };

  // Rotate rectified canvas 90 deg
  const handleRotate90 = () => {
    if (!rectifiedCanvas) return;
    const rot = document.createElement('canvas');
    rot.width = rectifiedCanvas.height;
    rot.height = rectifiedCanvas.width;
    const rctx = rot.getContext('2d')!;
    rctx.translate(rot.width / 2, rot.height / 2);
    rctx.rotate(Math.PI / 2);
    rctx.drawImage(rectifiedCanvas, -rectifiedCanvas.width / 2, -rectifiedCanvas.height / 2);

    setRectifiedCanvas(rot);
    const filtered = documentScanner.applyFilter(rot, filterType);
    setFilteredCanvas(filtered);
  };

  // Queue current scanned page and scan another page
  const handleScanNextPage = async () => {
    if (!filteredCanvas) return;
    setIsProcessing(true);
    try {
      const blob = await new Promise<Blob>((res) =>
        filteredCanvas.toBlob((b) => res(b!), 'image/jpeg', 0.80)
      );
      const file = new File([blob], `scan_p${scannedImages.length + 1}_${Date.now()}.jpg`, {
        type: 'image/jpeg',
      });
      setScannedImages((prev) => [...prev, file]);

      // Reset step to camera
      setCapturedCanvas(null);
      setRectifiedCanvas(null);
      setFilteredCanvas(null);
      setStep('camera');
    } finally {
      setIsProcessing(false);
    }
  };

  // Convert canvas to PDF and add to document
  const handleFinalizeScan = async (asNewDoc = false) => {
    if (!filteredCanvas && scannedImages.length === 0) return;
    setIsProcessing(true);

    try {
      const allFiles = [...scannedImages];
      if (filteredCanvas) {
        const blob = await new Promise<Blob>((res) =>
          filteredCanvas.toBlob((b) => res(b!), 'image/jpeg', 0.92)
        );
        const file = new File([blob], `scan_p${allFiles.length + 1}_${Date.now()}.jpg`, {
          type: 'image/jpeg',
        });
        allFiles.push(file);
      }

      let convertedPdf = await convertImagesToPdf(allFiles);

      // If user enabled OCR searchable PDF, inject text layer
      if (makeSearchable) {
        try {
          const searchable = await searchablePdfService.makeSearchable(convertedPdf.pdfBytes);
          convertedPdf = {
            ...convertedPdf,
            pdfBytes: searchable.searchableBytes,
            pageCount: allFiles.length,
          };
        } catch (ocrErr) {
          console.warn('[DocumentScanner] OCR injection fallback:', ocrErr);
        }
      }

      if (asNewDoc || !fileName) {
        setDocument(
          `Scan_${new Date().toISOString().slice(0, 10)}.pdf`,
          convertedPdf.pdfBytes,
          convertedPdf.pageCount
        );
      } else {
        addAdditionalDoc(`Scan Page`, convertedPdf.pdfBytes, convertedPdf.pageCount);
      }

      // Reset
      setScannedImages([]);
      onClose();
    } catch (err) {
      console.error('[DocumentScanner] Failed to finalize scan:', err);
    } finally {
      setIsProcessing(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Offline Camera Document Scanner"
      className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-4 bg-black/80 backdrop-blur-xs select-none"
    >
      <div className="w-full h-full sm:h-[90dvh] sm:max-w-2xl bg-paper-950 text-white flex flex-col overflow-hidden sm:rounded-2xl border border-paper-800 shadow-2xl font-sans">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-paper-800 bg-paper-900/90 shrink-0">
          <div className="flex items-center gap-2">
            <Camera className="w-5 h-5 text-accent" />
            <span className="font-bold text-sm">
              {step === 'camera' &&
                `Scan Document${scannedImages.length > 0 ? ` (Page ${scannedImages.length + 1})` : ''}`}
              {step === 'crop' && 'Adjust Document Corners'}
              {step === 'filter' &&
                `Enhance Document${scannedImages.length > 0 ? ` (${scannedImages.length + 1} pages)` : ''}`}
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-paper-400 hover:text-white hover:bg-paper-800"
            aria-label="Close Scanner"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* STEP 1: CAMERA VIEWFINDER */}
        {step === 'camera' && (
          <div className="flex-1 relative bg-black flex flex-col items-center justify-center overflow-hidden">
            {cameraError ? (
              <div className="p-6 text-center space-y-3 max-w-sm">
                <div className="w-12 h-12 rounded-full bg-amber-500/20 text-amber-400 mx-auto flex items-center justify-center">
                  <Camera className="w-6 h-6" />
                </div>
                <p className="text-xs text-paper-300">{cameraError}</p>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-4 py-2 bg-accent text-accent-contrast rounded-xl font-bold text-xs shadow-flat-sm"
                >
                  Choose Photo from Device
                </button>
              </div>
            ) : (
              <>
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className="w-full h-full object-cover"
                />

                {/* Document Viewfinder Overlay Guide */}
                <div className="absolute inset-8 sm:inset-12 border-2 border-white/60 border-dashed rounded-xl pointer-events-none flex flex-col justify-between p-4 shadow-2xl">
                  <div className="flex justify-between">
                    <div className="w-6 h-6 border-t-4 border-l-4 border-accent" />
                    <div className="w-6 h-6 border-t-4 border-r-4 border-accent" />
                  </div>
                  <div className="text-center">
                    <span className="bg-black/60 text-white text-[11px] font-sans px-3 py-1 rounded-full">
                      Align document inside frame
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <div className="w-6 h-6 border-b-4 border-l-4 border-accent" />
                    <div className="w-6 h-6 border-b-4 border-r-4 border-accent" />
                  </div>
                </div>
              </>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleUploadPhoto}
            />

            {/* Bottom Controls */}
            <div className="absolute bottom-6 inset-x-0 flex items-center justify-around px-8">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-12 h-12 rounded-full bg-paper-800/80 hover:bg-paper-700 flex items-center justify-center text-white"
                title="Upload Photo"
                aria-label="Upload Photo"
              >
                <Upload className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={handleCapture}
                disabled={Boolean(cameraError)}
                className="w-18 h-18 rounded-full border-4 border-white bg-accent flex items-center justify-center shadow-2xl hover:scale-105 active:scale-95 transition-transform"
                title="Capture Document"
                aria-label="Capture Document"
              >
                <div className="w-14 h-14 rounded-full bg-white/20 flex items-center justify-center">
                  <Camera className="w-7 h-7 text-white" />
                </div>
              </button>

              <button
                type="button"
                onClick={() => setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'))}
                className="w-12 h-12 rounded-full bg-paper-800/80 hover:bg-paper-700 flex items-center justify-center text-white"
                title="Switch Camera"
                aria-label="Switch Camera"
              >
                <RefreshCw className="w-5 h-5" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 2: CORNER ADJUSTMENT & PERSPECTIVE WARP */}
        {step === 'crop' && (
          <div className="flex-1 flex flex-col bg-paper-950 overflow-hidden relative">
            <div className="flex-1 relative flex items-center justify-center p-2 overflow-hidden">
              <canvas
                ref={cropCanvasRef}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                className="max-h-full max-w-full object-contain cursor-crosshair touch-none rounded-lg shadow-xl"
                style={{ touchAction: 'none' }}
              />
            </div>

            <div className="p-3 bg-paper-900 border-t border-paper-800 flex items-center justify-between gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setStep('camera');
                  startCameraStream();
                }}
                className="min-h-[44px] px-3.5 rounded-xl border border-paper-700 hover:bg-paper-800 text-xs font-bold"
              >
                Retake
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (capturedCanvas) {
                      setQuad(documentScanner.detectDocumentCorners(capturedCanvas));
                    }
                  }}
                  className="min-h-[44px] px-3 rounded-xl bg-paper-800 hover:bg-paper-700 text-xs font-bold flex items-center gap-1.5"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>Auto-Detect</span>
                </button>

                <button
                  type="button"
                  onClick={handleApplyCrop}
                  disabled={isProcessing}
                  className="min-h-[44px] px-4 bg-accent text-accent-contrast rounded-xl font-bold text-xs shadow-flat-sm flex items-center gap-1.5 hover:brightness-110"
                >
                  <Check className="w-4 h-4" />
                  <span>Next: Enhance</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* STEP 3: ENHANCE FILTER & FINALIZE */}
        {step === 'filter' && (
          <div className="flex-1 flex flex-col bg-paper-950 overflow-hidden relative">
            <div className="flex-1 relative flex items-center justify-center p-3 overflow-hidden bg-black/40">
              {filteredCanvas && (
                <img
                  src={filteredCanvas.toDataURL('image/jpeg', 0.9)}
                  alt="Enhanced Document Scan"
                  className="max-h-full max-w-full object-contain rounded-lg shadow-2xl border border-paper-800"
                />
              )}
            </div>

            {/* Filter Choice Chips */}
            <div className="p-3 bg-paper-900 border-t border-paper-800 space-y-3 shrink-0">
              <div className="flex items-center justify-between gap-1 overflow-x-auto no-scrollbar">
                {(
                  [
                    { id: 'bw', label: 'Clean B&W', icon: <Sparkles className="w-3.5 h-3.5" /> },
                    { id: 'shadow-remove', label: 'No Shadow', icon: <Sun className="w-3.5 h-3.5" /> },
                    { id: 'color', label: 'Color Boost', icon: <Sun className="w-3.5 h-3.5" /> },
                    { id: 'grayscale', label: 'Grayscale', icon: <Sliders className="w-3.5 h-3.5" /> },
                    { id: 'original', label: 'Original', icon: <Camera className="w-3.5 h-3.5" /> },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => handleFilterChange(f.id)}
                    className={`min-h-[40px] flex-1 px-2.5 py-1 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                      filterType === f.id
                        ? 'bg-accent text-accent-contrast shadow-flat-sm'
                        : 'bg-paper-800 text-paper-300 hover:bg-paper-700'
                    }`}
                  >
                    {f.icon}
                    <span>{f.label}</span>
                  </button>
                ))}

                <button
                  type="button"
                  onClick={handleRotate90}
                  className="min-h-[40px] px-3 rounded-xl bg-paper-800 hover:bg-paper-700 text-paper-300 flex items-center justify-center"
                  title="Rotate 90°"
                  aria-label="Rotate 90 degrees"
                >
                  <RotateCw className="w-4 h-4" />
                </button>
              </div>

              {/* Make Searchable Toggle */}
              <div className="flex items-center gap-2 px-1">
                <input
                  type="checkbox"
                  id="ocrToggle"
                  checked={makeSearchable}
                  onChange={(e) => setMakeSearchable(e.target.checked)}
                  className="w-4 h-4 rounded border-paper-700 bg-paper-800 text-accent focus:ring-accent"
                />
                <label
                  htmlFor="ocrToggle"
                  className="text-xs text-paper-300 font-sans cursor-pointer select-none"
                >
                  Make Searchable (Inject OCR Text Layer)
                </label>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setStep('crop')}
                  className="min-h-[44px] px-3 rounded-xl border border-paper-700 text-paper-300 hover:text-white text-xs font-bold"
                >
                  Back
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleScanNextPage}
                    disabled={isProcessing}
                    className="min-h-[44px] px-3.5 rounded-xl border border-paper-700 hover:bg-paper-800 text-white text-xs font-bold flex items-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5 text-accent" />
                    <span>Scan Next Page</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleFinalizeScan(true)}
                    disabled={isProcessing}
                    className="min-h-[44px] px-3.5 rounded-xl bg-paper-800 hover:bg-paper-700 text-white text-xs font-bold"
                  >
                    Open as PDF
                  </button>

                  <button
                    type="button"
                    onClick={() => handleFinalizeScan(false)}
                    disabled={isProcessing}
                    className="min-h-[44px] px-4 rounded-xl bg-accent text-accent-contrast font-bold text-xs shadow-flat-sm hover:brightness-110 flex items-center gap-1.5"
                  >
                    <FileCheck className="w-4 h-4" />
                    <span>
                      {scannedImages.length > 0
                        ? `Add ${scannedImages.length + 1} Pages`
                        : 'Add to Document'}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
