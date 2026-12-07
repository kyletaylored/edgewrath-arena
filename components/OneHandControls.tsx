/**
 * One-hand touch controls for phones (see OneHandTouchControls below). The
 * touch state, joystick shaping and touch-mode detection they share with the
 * game are in TouchControls.tsx.
 */

import React, {useEffect, useRef, useState} from 'react';
import {getConfig} from '../constants';
import {useSurvivorUi} from '../survivor';
import type {TouchState} from './TouchControls';

/**
 * One-hand touch controls. Both weapons fire on their own at the nearest
 * target, so the only inputs are moving and the special move:
 * - Touch anywhere and drag: a joystick appears under the thumb and moves the hero.
 * - Double-tap anywhere: the class special. The joystick ring glows gold while it's charged.
 * Hidden while an upgrade card is up, so the cards get the taps. Any new touch takes control,
 * and every way a touch can end (or be lost) lets go of the stick, so the controls can't get stuck.
 */
export function OneHandTouchControls({
  touch,
  specialReady,
}: {
  touch: React.MutableRefObject<TouchState>;
  specialReady: boolean;
}) {
  const radius = getConfig('stickRadiusPx');
  const offer = useSurvivorUi().offer;
  const pointerId = useRef<number | null>(null);
  const origin = useRef({x: 0, y: 0});
  const press = useRef({t: 0, x: 0, y: 0, moved: false});
  const lastTap = useRef({t: 0, x: 0, y: 0});
  const baseRef = useRef<HTMLDivElement>(null);
  const knobRef = useRef<HTMLDivElement>(null);
  const flashRef = useRef<HTMLDivElement>(null);
  const [usedOnce, setUsedOnce] = useState(false);

  const centre = () => {
    Object.assign(touch.current, {stickX: 0, stickY: 0, stickActive: false});
    if (knobRef.current) knobRef.current.style.transform = 'translate(0px, 0px)';
  };
  // Lets go of the current finger, if any, and puts the stick back to rest.
  const drop = () => {
    pointerId.current = null;
    centre();
    if (baseRef.current) baseRef.current.style.display = 'none';
  };
  // The cards cover this layer, so a finger still down when they open never reports its end here.
  useEffect(() => drop(), [offer]);
  // A finger's end can also land on another element, or never arrive at all (focus lost,
  // the phone rotated, full screen toggled), so those all let go of it too. The window
  // listeners run after this layer's own handlers, so taps still count first.
  useEffect(() => {
    const onEnd = (e: PointerEvent) => {
      if (e.pointerId === pointerId.current) drop();
    };
    const onHidden = () => {
      if (document.hidden) drop();
    };
    window.addEventListener('pointerup', onEnd);
    window.addEventListener('pointercancel', onEnd);
    window.addEventListener('blur', drop);
    window.addEventListener('orientationchange', drop);
    document.addEventListener('fullscreenchange', drop);
    document.addEventListener('webkitfullscreenchange', drop);
    document.addEventListener('visibilitychange', onHidden);
    return () => {
      window.removeEventListener('pointerup', onEnd);
      window.removeEventListener('pointercancel', onEnd);
      window.removeEventListener('blur', drop);
      window.removeEventListener('orientationchange', drop);
      document.removeEventListener('fullscreenchange', drop);
      document.removeEventListener('webkitfullscreenchange', drop);
      document.removeEventListener('visibilitychange', onHidden);
      drop();
    };
  }, [touch]);

  const release = (e: React.PointerEvent) => {
    if (e.pointerId !== pointerId.current) return;
    drop();
    // A short, still touch is a tap; two of them close together make a double-tap.
    const now = performance.now();
    const p = press.current;
    if (!p.moved && now - p.t < 260) {
      const last = lastTap.current;
      if (now - last.t < 340 && Math.hypot(p.x - last.x, p.y - last.y) < 70) {
        touch.current.taps.special = (touch.current.taps.special ?? 0) + 1;
        lastTap.current = {t: 0, x: 0, y: 0};
        const f = flashRef.current;
        if (f) {
          Object.assign(f.style, {left: `${p.x}px`, top: `${p.y}px`});
          f.animate(
            [
              {transform: 'translate(-50%, -50%) scale(0.4)', opacity: 0.95},
              {transform: 'translate(-50%, -50%) scale(1.6)', opacity: 0},
            ],
            {duration: 380, easing: 'ease-out'},
          );
        }
      } else {
        lastTap.current = {t: now, x: p.x, y: p.y};
      }
    }
  };

  if (offer) return null;
  return (
    <div
      aria-label="Touch controls: drag to move, double-tap for the special move"
      data-testid="mobile-joystick"
      className="absolute inset-0 z-[15] touch-none select-none pointer-events-auto"
      style={{WebkitTouchCallout: 'none'}}
      onContextMenu={(e) => e.preventDefault()}
      onPointerDown={(e) => {
        // A new touch always takes over, even if an earlier finger never reported its end.
        pointerId.current = e.pointerId;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {}
        const rect = e.currentTarget.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        origin.current = {x: e.clientX, y: e.clientY};
        press.current = {t: performance.now(), x, y, moved: false};
        if (baseRef.current) Object.assign(baseRef.current.style, {display: 'block', left: `${x}px`, top: `${y}px`});
        centre();
        touch.current.stickActive = true;
        if (!usedOnce) setUsedOnce(true);
      }}
      onPointerMove={(e) => {
        if (e.pointerId !== pointerId.current) return;
        const dx = e.clientX - origin.current.x;
        const dy = e.clientY - origin.current.y;
        const len = Math.hypot(dx, dy);
        if (len > 12) press.current.moved = true;
        const k = len > radius ? radius / len : 1;
        touch.current.stickX = (dx * k) / radius;
        touch.current.stickY = (dy * k) / radius;
        if (knobRef.current) knobRef.current.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}>
      <div
        ref={baseRef}
        className="absolute -translate-x-1/2 -translate-y-1/2 w-28 h-28 rounded-full border-[3px] bg-stone-950/35"
        style={{
          display: 'none',
          borderColor: specialReady ? '#fbbf24' : 'rgba(253,230,138,.6)',
          boxShadow: specialReady ? '0 0 18px rgba(251,191,36,.75)' : undefined,
        }}>
        <div
          ref={knobRef}
          className="absolute left-1/2 top-1/2 -ml-6 -mt-6 w-12 h-12 rounded-full bg-amber-300/85 border-2 border-white/80 shadow-md"
        />
      </div>
      <div
        ref={flashRef}
        className="absolute w-24 h-24 rounded-full border-4 border-amber-300 pointer-events-none"
        style={{opacity: 0, transform: 'translate(-50%, -50%)'}}
      />
      {!usedOnce && (
        <div
          className="absolute inset-x-0 flex justify-center pointer-events-none"
          style={{bottom: 'calc(96px + env(safe-area-inset-bottom, 0px))'}}>
          <div className="px-3 py-1.5 rounded-full bg-stone-950/80 border border-amber-400/40 text-[12px] font-semibold text-amber-100 text-center">
            Drag anywhere to move · Double-tap for your special
          </div>
        </div>
      )}
    </div>
  );
}