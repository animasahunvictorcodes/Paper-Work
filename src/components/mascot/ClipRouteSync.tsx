import React, { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { initClipSituationObservers, syncClipRoute, updateClipSituation } from '../../clip/situationStore';
import { useMascot } from '../../context/MascotContext';

/**
 * Lightweight route and mascot-state bridge for Layout (zero PDF.js / pdf-lib imports).
 */
export const ClipRouteSync: React.FC = () => {
  const location = useLocation();
  const { hushClip, isTourActive, expression, prop } = useMascot();

  useEffect(() => {
    const cleanup = initClipSituationObservers();
    return cleanup;
  }, []);

  useEffect(() => {
    syncClipRoute(location.pathname, location.search);
  }, [location.pathname, location.search]);

  useEffect(() => {
    updateClipSituation({
      hushClip,
      isTourActive,
      expression,
      prop,
    });
  }, [hushClip, isTourActive, expression, prop]);

  return null;
};
