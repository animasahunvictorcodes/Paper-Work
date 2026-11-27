import React, { useEffect, useState } from 'react';

interface ConfettiPiece {
  id: number;
  x: number; // 0 - 100%
  size: number;
  delay: number;
  duration: number;
  color: string;
  shape: 'rect' | 'sheet' | 'clip' | 'circle';
  rot: number;
}

const COLORS = [
  '#c53a27', // Brand terracotta accent
  '#e06b30', // Warm amber
  '#18181b', // Ink black
  '#f5f2eb', // Cream paper
  '#10b981', // Emerald green
  '#3b82f6', // Blueprint blue
];

export const ExportConfetti: React.FC<{ active: boolean }> = ({ active }) => {
  const [pieces, setPieces] = useState<ConfettiPiece[]>([]);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!active) {
      setVisible(false);
      setPieces([]);
      return;
    }

    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }

    // Generate 36 confetti pieces
    const newPieces: ConfettiPiece[] = Array.from({ length: 36 }, (_, i) => ({
      id: i,
      x: 5 + Math.random() * 90,
      size: 8 + Math.random() * 12,
      delay: Math.random() * 0.4,
      duration: 1.8 + Math.random() * 1.4,
      color: COLORS[i % COLORS.length],
      shape: (['rect', 'sheet', 'clip', 'circle'] as const)[i % 4],
      rot: Math.floor(Math.random() * 360),
    }));

    setPieces(newPieces);
    setVisible(true);

    const timer = setTimeout(() => {
      setVisible(false);
      setPieces([]);
    }, 3800);

    return () => clearTimeout(timer);
  }, [active]);

  if (!visible || pieces.length === 0) return null;

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-50 overflow-hidden select-none"
    >
      {pieces.map((p) => (
        <div
          key={p.id}
          className="absolute top-0 confetti-fall"
          style={{
            left: `${p.x}%`,
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.duration}s`,
          }}
        >
          {p.shape === 'rect' && (
            <div
              style={{
                width: `${p.size}px`,
                height: `${p.size * 0.45}px`,
                backgroundColor: p.color,
                transform: `rotate(${p.rot}deg)`,
              }}
              className="rounded-xs shadow-xs"
            />
          )}

          {p.shape === 'sheet' && (
            <svg
              width={p.size}
              height={p.size * 1.25}
              viewBox="0 0 20 25"
              fill="none"
              style={{ transform: `rotate(${p.rot}deg)` }}
            >
              <path
                d="M3 2 H13 L17 6 V23 H3 Z"
                fill={p.color}
                stroke="#18181b"
                strokeWidth="1.2"
              />
              <path d="M13 2 V6 H17 Z" fill="#ffffff" stroke="#18181b" strokeWidth="1.2" />
            </svg>
          )}

          {p.shape === 'clip' && (
            <svg
              width={p.size * 0.8}
              height={p.size * 1.3}
              viewBox="0 0 16 26"
              fill="none"
              style={{ transform: `rotate(${p.rot}deg)` }}
            >
              <path
                d="M5 8 V19 A3 3 0 0 0 11 19 V6 A5 5 0 0 0 1 6 V19 A7 7 0 0 0 15 19"
                stroke={p.color}
                strokeWidth="2.2"
                strokeLinecap="round"
              />
            </svg>
          )}

          {p.shape === 'circle' && (
            <div
              style={{
                width: `${p.size * 0.65}px`,
                height: `${p.size * 0.65}px`,
                backgroundColor: p.color,
              }}
              className="rounded-full shadow-xs"
            />
          )}
        </div>
      ))}
    </div>
  );
};
