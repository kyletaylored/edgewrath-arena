/**
 * What the champion entrance from bossIntro.ts looks like over the canvas: letterbox bars, a name card that slams in
 * once the champion lands, and the champion's taunt underneath. It can't be skipped; the overlay soaks up taps so
 * nothing reaches the game underneath while it plays.
 */

import React from 'react';
import {THEME} from './constants';
import {LAND_AT, RETURN_AT, useBossIntroUi} from './bossIntro';

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export function BossIntroOverlay() {
  const s = useBossIntroUi();
  if (!s.running) return null;
  const t = s.t;
  const bars = Math.min(clamp01(t / 0.3), 1 - clamp01((t - RETURN_AT) / 0.4));
  // The card slams in big just after the landing, settles, then fades as the camera returns.
  const since = t - LAND_AT - 0.08;
  const card = since < 0 ? 0 : Math.min(1, 1 - clamp01((t - RETURN_AT + 0.15) / 0.3));
  const slam = since < 0 ? 1.6 : 1 + 0.6 * Math.max(0, 1 - since / 0.16);
  // The taunt types itself out after the name has landed.
  const taunt = since < 0.55 ? '' : s.taunt.slice(0, Math.ceil(clamp01((since - 0.55) / 0.9) * s.taunt.length));

  return (
    <div
      data-testid="boss-intro"
      className="absolute inset-0 z-30 select-none overflow-hidden"
      style={{pointerEvents: t < RETURN_AT ? 'auto' : 'none'}}>
      <div className="absolute left-0 right-0 top-0 bg-black" style={{height: '14%', transform: `translateY(${(bars - 1) * 100}%)`}} />
      <div className="absolute left-0 right-0 bottom-0 bg-black" style={{height: '14%', transform: `translateY(${(1 - bars) * 100}%)`}} />

      {card > 0 && (
        <div className="absolute inset-x-0 top-[22%] flex flex-col items-center px-4 text-center" style={{opacity: card}}>
          <div
            className="text-xs sm:text-sm uppercase tracking-[.35em] font-bold"
            style={{color: s.accent, textShadow: '0 2px 6px #000'}}>
            {s.title}
          </div>
          <div
            className="ew-title text-4xl sm:text-6xl leading-tight"
            style={{transform: `scale(${slam})`, fontFamily: THEME.fontDisplay}}>
            {s.name}
          </div>
          <div className="mt-1 h-[3px] w-48 sm:w-80" style={{background: `linear-gradient(90deg, transparent, ${s.accent}, transparent)`}} />
          <div
            className="mt-3 min-h-[1.5em] max-w-xl text-base sm:text-xl italic font-semibold text-amber-50"
            style={{textShadow: '0 2px 8px #000, 0 0 2px #000'}}>
            {taunt}
          </div>
        </div>
      )}
    </div>
  );
}
