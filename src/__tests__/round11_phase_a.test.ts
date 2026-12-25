import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

describe('Round 11 Phase A: One Clip, Visible and Alive on Touch', () => {
  const logoSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/brand/Logo.tsx'), 'utf8');
  const contextBarSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/phone/PhoneContextBar.tsx'), 'utf8');
  const mascotSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/brand/Mascot.tsx'), 'utf8');
  const avatarSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/phone/PhoneClipAvatar.tsx'), 'utf8');
  const quickActionsSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/phone/PhoneQuickActionsSheet.tsx'), 'utf8');
  const viewportSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/phone/PhoneCanvasViewport.tsx'), 'utf8');
  const phoneShellSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/phone/PhoneShell.tsx'), 'utf8');
  const mascotCtxSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/context/MascotContext.tsx'), 'utf8');
  const appSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');
  const clipLabSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/pages/ClipLabPage.tsx'), 'utf8');

  describe('A1: One Clip Only & Floating Avatar Geometry', () => {
    it('removes red accent dot from brand Logo', () => {
      expect(logoSrc).not.toContain('bg-accent');
      expect(logoSrc).not.toContain('rounded-full');
    });

    it('removes tiny mascots from PhoneContextBar', () => {
      expect(contextBarSrc).not.toContain('<Mascot');
      expect(contextBarSrc).not.toContain("import { Mascot }");
    });

    it('PhoneClipAvatar defines a 52px circle with a minimum 56px touch hit area', () => {
      expect(avatarSrc).toContain('w-[52px] h-[52px]');
      expect(avatarSrc).toContain('min-w-[56px] min-h-[56px]');
      expect(avatarSrc).toContain('rounded-full');
    });

    it('positions avatar inside viewport with 12px margin plus safe-area insets above bottom nav', () => {
      expect(avatarSrc).toContain("bottom: 'calc(3.5rem + env(safe-area-inset-bottom, 0px) + 12px)'");
      expect(avatarSrc).toContain('[clipSide]:');
    });

    it('supports Clip side: Left or Right setting', () => {
      expect(mascotCtxSrc).toContain("clipSide: 'left' | 'right'");
      expect(avatarSrc).toContain('clipSide ===');
      expect(mascotCtxSrc).toContain('paperwork_clip_side');
    });

    it('face readable at 52px: eyeball radius >= 7px, mouth stroke >= 2px', () => {
      // In Mascot.tsx SVG, eyeball radius is r="7"
      expect(mascotSrc).toContain('r="7"');
      // Mouth strokeWidth is 3.8 in viewBox (scaling to >= 2px at 52px diameter)
      expect(mascotSrc).toContain('strokeWidth="3.8"');
    });
  });

  describe('A2: Overlay Layout & Gesture Ghosting', () => {
    it('page indicator is a translucent pill at bottom-left of canvas', () => {
      expect(viewportSrc).toContain('data-testid="page-indicator-pill"');
      expect(viewportSrc).toContain('bottom-3');
      expect(viewportSrc).toContain('backdrop-blur-md');
    });

    it('page indicator auto-fades after 2 seconds of inactivity and returns on page change', () => {
      expect(viewportSrc).toContain('pageFadeTimerRef.current = setTimeout');
      expect(viewportSrc).toContain('setPageIndicatorVisible(false)');
      expect(viewportSrc).toContain('2000');
      expect(viewportSrc).toContain('showPageIndicatorBriefly');
    });

    it('Fit button appears when not fitted, stacked directly above Clip with 8px gap (bottom-[76px])', () => {
      expect(viewportSrc).toContain('data-testid="fit-recovery-btn"');
      expect(viewportSrc).toContain('!isFitted && !isRendering');
      expect(viewportSrc).toContain('bottom-[76px]');
    });

    it('overlays transition to 35% opacity and pointer-events none during gestures, returning 600ms after gesture ends', () => {
      expect(viewportSrc).toContain("isGestureActive ? '!opacity-35 !pointer-events-none'");
      expect(viewportSrc).toContain("isGestureActive ? 'opacity-35 pointer-events-none' : 'opacity-100'");
      expect(avatarSrc).toContain("isGestureActive ? 'opacity-35 pointer-events-none' : 'opacity-100'");
      expect(viewportSrc).toContain('gestureEndTimerRef.current = setTimeout');
      expect(viewportSrc).toContain('setIsGestureActive(false)');
      expect(viewportSrc).toContain('600');
    });
  });

  describe('A3: Tap & Long-Press on Clip', () => {
    it('immediate pressed feedback (<100ms) with scale 0.92 and squint/wince', () => {
      expect(avatarSrc).toContain('scale-[0.92]');
      expect(avatarSrc).toContain('isPressed');
      expect(avatarSrc).toContain("state={isPressed ? 'wince'");
    });

    it('tap (<450ms) triggers hop reaction and opens Clip 2.0 context bubble', () => {
      expect(avatarSrc).toContain('openContextBubble(');
      expect(avatarSrc).toContain('setIsHopping(true)');
      expect(avatarSrc).toContain('450');
    });

    it('long-press (>=450ms) opens unified Clip menu bottom sheet', () => {
      expect(avatarSrc).toContain('openClipMenu(');
      expect(avatarSrc).toContain('longPressTimerRef.current = setTimeout');
    });

    it('Unified Clip menu includes Right here, Help, Clip proactivity/Hush/Move/Reset memory, and App settings', () => {
      const clipMenuSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/mascot/ClipMenu.tsx'), 'utf8');
      const rulesHelpersSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/clip/rules/helpers.ts'), 'utf8');
      const copySrc = fs.readFileSync(path.resolve(process.cwd(), 'src/copy.ts'), 'utf8');
      expect(clipMenuSrc).toContain('clipCopy.labels.menuTitle');
      expect(copySrc).toContain('Clip menu');
      expect(copySrc).toContain('Replay tour');
      expect(copySrc).toContain('Keyboard shortcuts');
      expect(rulesHelpersSrc).toContain('help-tour');
      expect(rulesHelpersSrc).toContain('help-shortcuts');
      expect(rulesHelpersSrc).toContain('app-settings');
      expect(clipMenuSrc).toContain('hushClip');
      expect(clipMenuSrc).toContain('proactivity');
      expect(copySrc).toContain("Reset Clip's memory");
      expect(avatarSrc).not.toContain('Open Clip Assistant & Quick Actions');
      expect(avatarSrc).not.toContain('Close Document');
    });
  });

  describe('A4: Touch-Driven Reactions & Event Bus Ladder', () => {
    it('supports rAF-throttled pointer glance tracking without React state per frame', () => {
      expect(mascotCtxSrc).toContain('requestAnimationFrame');
      expect(mascotCtxSrc).toContain('--clip-pupil-x');
      expect(mascotCtxSrc).toContain('--clip-pupil-y');
      expect(mascotCtxSrc).toContain('handlePointerMove');
    });

    it('event bus maps all A4 life-cycle and action events', () => {
      const requiredEvents = [
        'tool-switch',
        'file-opened',
        'page-change',
        'object-placed',
        'signature-placed',
        'text-edit-applied',
        'redaction-added',
        'delete',
        'undo',
        'error',
        'export-start',
        'export-progress',
        'export-done',
        'offline',
        'online',
        'new-version'
      ];
      for (const ev of requiredEvents) {
        expect(mascotCtxSrc).toContain(`case '${ev}':`);
      }
    });

    it('idle ladder supports natural blink, sleepy at 20s, asleep at 45s, wakes with startle', () => {
      expect(mascotSrc).toContain('scheduleBlink');
      expect(mascotCtxSrc).toContain('elapsed > 45000');
      expect(mascotCtxSrc).toContain('elapsed > 20000');
      expect(mascotCtxSrc).toContain("setEffect('zzz')");
    });

    it('includes all phone expressions: idle, blink, glance, curious, thinking, working, happy, delighted, proud, confused, serious, wince, startled, sleepy, asleep, wave', () => {
      const expressions = [
        'idle', 'blink', 'glance', 'curious', 'thinking', 'working',
        'happy', 'delighted', 'proud', 'confused', 'serious',
        'wince', 'startled', 'sleepy', 'asleep', 'wave'
      ];
      for (const expr of expressions) {
        expect(mascotCtxSrc).toContain(`'${expr}'`);
      }
      expect(mascotSrc).toContain("currentExpression === 'blink'");
      expect(mascotSrc).toContain("currentExpression === 'startled'");
      expect(mascotSrc).toContain("currentExpression === 'wince'");
      expect(mascotSrc).toContain("currentExpression === 'asleep'");
    });

    it('optional haptics (navigator.vibrate) is OFF by default and silenced by Hush Clip', () => {
      expect(mascotCtxSrc).toContain('hapticsEnabled: boolean');
      expect(mascotCtxSrc).toContain("localStorage.getItem('paperwork_clip_haptics') === 'true'");
      expect(mascotCtxSrc).toContain('if (hushClip || !hapticsEnabled) return');
      expect(mascotCtxSrc).toContain('navigator.vibrate(ms)');
    });
  });

  describe('A5: Interactive Poke in Quick Actions Header', () => {
    it('renders a 64px interactive Clip in the Quick Actions sheet header', () => {
      expect(quickActionsSrc).toContain('min-w-[64px] min-h-[64px]');
      expect(quickActionsSrc).toContain('handleClipPoke');
    });

    it('cycling poke reactions with 5 quick taps triggering "Okay, I\'m awake."', () => {
      expect(quickActionsSrc).toContain('handleClipPoke');
      expect(quickActionsSrc).toContain("Okay, I'm awake.");
      expect(quickActionsSrc).toContain('newCount >= 5');
    });

    it('looks at search input and thinks while typing', () => {
      expect(quickActionsSrc).toContain("setHeaderClipExpr('curious')");
      expect(quickActionsSrc).toContain("setHeaderClipExpr('thinking')");
    });
  });

  describe('A6: Quick Actions Bottom Sheet', () => {
    it('mounts at ~60-65% height with drag handle, close button, and back gesture', () => {
      expect(quickActionsSrc).toContain("height: '65vh'");
      expect(quickActionsSrc).toContain('useModalHistory');
      expect(phoneShellSrc).toContain('<PhoneQuickActionsSheet');
    });

    it('search input uses 16px font and is NOT auto-focused to avoid hiding tiles under keyboard', () => {
      expect(quickActionsSrc).toContain('text-base');
      expect(quickActionsSrc).not.toContain('autoFocus');
    });

    it('supports local synonym search ("smaller", "hide", "sign", "merge", "dark") with fallback hint', () => {
      expect(quickActionsSrc).toContain("'smaller'");
      expect(quickActionsSrc).toContain("'hide'");
      expect(quickActionsSrc).toContain("'sign'");
      expect(quickActionsSrc).toContain('No match.');
      expect(quickActionsSrc).toContain('Try merge, sign or compress.');
    });

    it('renders a 2x3 grid of large tiles (>= 56px high) for primary tools', () => {
      expect(quickActionsSrc).toContain('grid grid-cols-3');
      expect(quickActionsSrc).toContain('min-h-[56px]');
      expect(quickActionsSrc).toContain("'organize'");
      expect(quickActionsSrc).toContain("'annotate'");
      expect(quickActionsSrc).toContain("'sign'");
      expect(quickActionsSrc).toContain("'edit-text'");
      expect(quickActionsSrc).toContain("'redact'");
    });

    it('includes collapsed Danger zone with confirmations for Close document and Clear local data', () => {
      expect(quickActionsSrc).toContain('Danger Zone');
      expect(quickActionsSrc).toContain('Close document');
      expect(quickActionsSrc).toContain('Clear local data');
      expect(quickActionsSrc).toContain('ConfirmDialog');
    });
  });

  describe('A7: Tips Bubble', () => {
    it('uses dark token bubble above Clip with max 2 lines and dismiss x', () => {
      expect(avatarSrc).toContain('bg-paper-900');
      expect(avatarSrc).toContain('line-clamp-2');
      expect(avatarSrc).toContain('tipBubbleOpen');
      expect(avatarSrc).toContain('setTipBubbleOpen(false)');
    });

    it('auto-dismisses after delay and throttles repeated tool tips', () => {
      expect(avatarSrc).toContain('tipDismissTimerRef.current = setTimeout');
      expect(avatarSrc).toContain('4000');
    });
  });

  describe('A8: Hush Clip & Reduced Motion', () => {
    it('Clip stays visible and tappable when hushed, but silences ambient behaviors', () => {
      expect(avatarSrc).toContain('if (hushClip) {');
      expect(mascotCtxSrc).toContain('if (hushClip || !hapticsEnabled) return');
      expect(phoneShellSrc).toContain('<PhoneClipAvatar');
    });
  });

  describe('A9: Clip Lab Diagnostic Route', () => {
    it('registers /clip-lab dev route in App.tsx', () => {
      expect(appSrc).toContain('path="/clip-lab"');
      expect(appSrc).toContain('ClipLabPage');
    });

    it('ClipLabPage renders all expressions, props, effects, event bus dispatchers, and last 20 events history', () => {
      expect(clipLabSrc).toContain('ALL_EXPRESSIONS');
      expect(clipLabSrc).toContain('EVENT_TRIGGERS');
      expect(clipLabSrc).toContain('eventHistory');
      expect(clipLabSrc).toContain('52px');
      expect(clipLabSrc).toContain('64px');
      expect(clipLabSrc).toContain('80px');
    });
  });
});
