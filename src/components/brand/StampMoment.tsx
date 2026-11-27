import React, { useEffect, useState } from 'react';
import { sounds } from '../../services/soundEffects';

interface StampMomentProps {
  show: boolean;
  text?: string;
  onAnimationEnd?: () => void;
}

export const StampMoment: React.FC<StampMomentProps> = ({
  show,
  text = 'DONE',
  onAnimationEnd,
}) => {
  const [visible, setVisible] = useState(show);

  useEffect(() => {
    if (show) {
      setVisible(true);
      sounds.playStamp();
      const timer = setTimeout(() => {
        if (onAnimationEnd) onAnimationEnd();
      }, 950);
      return () => clearTimeout(timer);
    } else {
      setVisible(false);
    }
  }, [show, onAnimationEnd]);

  if (!visible) return null;

  return (
    <div
      className="absolute inset-0 flex items-center justify-center pointer-events-none z-50 overflow-hidden"
      aria-hidden="true"
    >
      <div
        className="stamp-thump-animation border-4 border-accent text-accent dark:border-accent-dark dark:text-accent-dark bg-white/90 dark:bg-paper-900/90 font-sans font-black text-3xl sm:text-4xl px-6 py-2 rounded uppercase tracking-widest shadow-flat rotate-[-8deg] select-none"
      >
        {text}
      </div>
    </div>
  );
};
