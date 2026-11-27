import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  applyDialItDownToBalanced,
  clearAllClipMemory,
  markClipChipUsed,
  triggerPwaInstallPrompt,
  updateClipSituation,
  useClipSituation,
} from './situationStore';
import { useMascot } from '../context/MascotContext';
import { clipCopy } from '../copy';

export function useClipCommandRunner() {
  const navigate = useNavigate();
  const situation = useClipSituation();
  const {
    closeContextBubble,
    closeClipMenu,
    openClipMenu,
    openQuickActions,
    toggleExplainMode,
    replayTour,
    toggleHushClip,
    triggerShowMe,
    emit,
  } = useMascot();

  return useCallback(
    (command: string, chipId?: string) => {
      if (chipId) {
        markClipChipUsed(chipId, chipId);
      }

      if (command === 'open-clip-menu') {
        closeContextBubble();
        openClipMenu();
        return;
      }

      closeContextBubble();

      if (command.startsWith('navigate:')) {
        closeClipMenu();
        navigate(command.slice('navigate:'.length));
        return;
      }

      if (command.startsWith('scroll-to:')) {
        closeClipMenu();
        const id = command.slice('scroll-to:'.length);
        const target = document.getElementById(id);
        if (target) {
          target.scrollIntoView({
            behavior: situation.reducedMotion ? 'auto' : 'smooth',
            block: 'start',
          });
        }
        return;
      }

      if (command.startsWith('switch-tool:')) {
        closeClipMenu();
        const tool = command.slice('switch-tool:'.length);
        window.dispatchEvent(new CustomEvent('editor-switch-tool', { detail: tool }));
        return;
      }

      if (command.startsWith('switch-subtool:')) {
        closeClipMenu();
        const subtool = command.slice('switch-subtool:'.length);
        window.dispatchEvent(new CustomEvent('editor-switch-subtool', { detail: subtool }));
        return;
      }

      if (command.startsWith('show-me:')) {
        closeClipMenu();
        const targetId = command.slice('show-me:'.length);
        triggerShowMe(targetId);
        return;
      }

      if (command === 'clear-saved-session') {
        closeClipMenu();
        import('idb-keyval')
          .then(({ clear }) => clear())
          .catch(() => {})
          .finally(() => {
            navigate('/editor');
          });
        return;
      }

      if (command === 'open-privacy-check') {
        closeClipMenu();
        window.dispatchEvent(new CustomEvent('open-privacy-inspector'));
        return;
      }

      switch (command) {
        case 'dial-down-balanced':
          applyDialItDownToBalanced();
          emit('dial_down', {
            expression: 'happy',
            speech: clipCopy.labels.dialItDownDone,
            priority: 'hint',
            duration: 3000,
          });
          return;
        case 'open-quick-actions':
          closeClipMenu();
          openQuickActions();
          return;
        case 'toggle-explain':
          closeClipMenu();
          toggleExplainMode();
          return;
        case 'replay-tour':
          closeClipMenu();
          replayTour();
          return;
        case 'open-shortcuts':
          closeClipMenu();
          window.dispatchEvent(new CustomEvent('open-shortcuts-modal'));
          return;
        case 'toggle-hush':
          toggleHushClip();
          return;
        case 'reset-memory':
          clearAllClipMemory();
          emit('memory_reset', {
            expression: 'idle',
            speech: clipCopy.labels.memoryResetDone,
            priority: 'hint',
            duration: 2800,
          });
          return;
        case 'install-app':
          closeClipMenu();
          triggerPwaInstallPrompt();
          return;
        case 'ios-install-help':
          emit('ios_install_hint', {
            expression: 'curious',
            speech: clipCopy.labels.iosInstallHint,
            priority: 'hint',
            duration: 5000,
          });
          return;
        case 'open-settings':
          closeClipMenu();
          window.dispatchEvent(new CustomEvent('open-settings-modal'));
          return;
        case 'open-storage-settings':
          closeClipMenu();
          window.dispatchEvent(new CustomEvent('open-settings-modal', { detail: { tab: 'storage' } }));
          return;
        case 'open-diagnostics':
          closeClipMenu();
          navigate('/diagnostics');
          return;
        case 'open-sample':
          closeClipMenu();
          if (situation.surface === 'editor') {
            window.dispatchEvent(new CustomEvent('open-sample-pdf'));
          } else {
            navigate('/editor?sample=1');
          }
          return;
        case 'open-file-picker':
          closeClipMenu();
          window.dispatchEvent(new CustomEvent('open-file-picker'));
          return;
        case 'open-find-doc':
          closeClipMenu();
          window.dispatchEvent(new CustomEvent('open-ask-clip'));
          return;
        case 'open-ocr':
          closeClipMenu();
          window.dispatchEvent(new CustomEvent('open-ocr-modal'));
          return;
        case 'open-changes':
          closeClipMenu();
          window.dispatchEvent(new CustomEvent('open-changes-modal'));
          return;
        case 'trigger-export':
          closeClipMenu();
          window.dispatchEvent(new CustomEvent('trigger-pdf-export'));
          return;
        case 'cancel-export':
          closeClipMenu();
          window.dispatchEvent(new CustomEvent('cancel-pdf-export'));
          return;
        case 'zoom-fit':
          closeClipMenu();
          window.dispatchEvent(new CustomEvent('editor-zoom-fit'));
          return;
        case 'zoom-in':
          closeClipMenu();
          window.dispatchEvent(new CustomEvent('editor-zoom-in'));
          return;
        case 'open-jump-page':
          closeClipMenu();
          window.dispatchEvent(new CustomEvent('open-jump-page'));
          return;
        case 'clear-page-marks':
          closeClipMenu();
          window.dispatchEvent(new CustomEvent('editor-clear-page-marks'));
          return;
        case 'dismiss-remark':
          updateClipSituation({ recentUndoBurstCount: 0 });
          closeClipMenu();
          return;
        case 'nudge-signature':
          closeClipMenu();
          window.dispatchEvent(new CustomEvent('editor-nudge-signature'));
          return;
        case 'open-compare':
          closeClipMenu();
          window.dispatchEvent(new CustomEvent('open-compare'));
          return;
        case 'open-redaction-list':
          closeClipMenu();
          window.dispatchEvent(new CustomEvent('open-redaction-list'));
          return;
        case 'add-sign-date':
          closeClipMenu();
          window.dispatchEvent(new CustomEvent('editor-add-sign-date'));
          return;
        case 'add-sign-initials':
          closeClipMenu();
          window.dispatchEvent(new CustomEvent('editor-add-sign-initials'));
          return;
        case 'batch-rotate':
          closeClipMenu();
          window.dispatchEvent(new CustomEvent('editor-batch-action', { detail: 'rotate' }));
          return;
        case 'batch-extract':
          closeClipMenu();
          window.dispatchEvent(new CustomEvent('editor-batch-action', { detail: 'extract' }));
          return;
        case 'batch-delete':
          closeClipMenu();
          window.dispatchEvent(new CustomEvent('editor-batch-action', { detail: 'delete' }));
          return;
        case 'trigger-undo':
          closeClipMenu();
          window.dispatchEvent(new CustomEvent('editor-undo'));
          return;
        case 'trigger-redo':
          closeClipMenu();
          window.dispatchEvent(new CustomEvent('editor-redo'));
          return;
        case 'rotate-current-page':
          closeClipMenu();
          window.dispatchEvent(new CustomEvent('editor-rotate-page'));
          return;
        case 'show-error-details':
          closeClipMenu();
          window.dispatchEvent(new CustomEvent('show-last-error-details'));
          return;
        case 'recover-session':
          closeClipMenu();
          window.dispatchEvent(new CustomEvent('recover-editor-session'));
          return;
        default:
          closeClipMenu();
      }
    },
    [
      closeClipMenu,
      closeContextBubble,
      emit,
      navigate,
      openClipMenu,
      openQuickActions,
      replayTour,
      situation.reducedMotion,
      situation.surface,
      toggleExplainMode,
      toggleHushClip,
      triggerShowMe,
    ]
  );
}
