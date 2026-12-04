/**
 * Game feel: hit-stop, a camera that leads the hero's movement, and a red
 * screen-edge pulse when the hero is hurt (feedback without any blood).
 *
 * Game.tsx calls:
 * - `feelTimeScale(dt)` on the frame's delta, which slows time to a near stop
 *   while a hit-stop is active.
 * - `feelOnKill(kind)` and `feelOnPlayerHit()` from its damage handlers.
 * - `hitStop(seconds)` directly for other big moments (special moves).
 * - `cameraLead(velX, velZ, dt)` for the follow camera's look-ahead offset.
 * - `<FeelOverlay />` once, outside the Canvas, for the hurt pulse.
 */

import React, {useEffect, useRef} from 'react';

/** Time scale during a hit-stop. Not zero, so motion never fully freezes. */
const HIT_STOP_SCALE = 0.06;
/** Seconds of look-ahead the camera adds per unit of hero velocity. */
const CAMERA_LEAD_SEC = 0.32;
const CAMERA_LEAD_MAX = 2.2;
/** How fast the camera lead catches up to the target, per second. */
const CAMERA_LEAD_RATE = 3;

const feel = {
  freeze: 0,
  hurt: 0,
  lead: {x: 0, z: 0},
};

/** Starts (or extends) a hit-stop of `seconds` real time. */
export function hitStop(seconds: number) {
  feel.freeze = Math.max(feel.freeze, seconds);
}

/** Returns the simulation delta for this frame, slowed during a hit-stop. */
export function feelTimeScale(dt: number) {
  if (feel.freeze <= 0) return dt;
  feel.freeze -= dt;
  return dt * HIT_STOP_SCALE;
}

/** Big kills get a beat of hit-stop; horde fodder doesn't, so crowds stay smooth. */
export function feelOnKill(kind: string) {
  if (kind === 'dragon' || kind === 'rival') hitStop(0.22);
  else if (kind === 'brute') hitStop(0.05);
}

export function feelOnPlayerHit() {
  hitStop(0.06);
  feel.hurt = 1;
}

/** Smoothed look-ahead offset in the hero's direction of travel. */
export function cameraLead(velX: number, velZ: number, dt: number) {
  let tx = velX * CAMERA_LEAD_SEC;
  let tz = velZ * CAMERA_LEAD_SEC;
  const len = Math.hypot(tx, tz);
  if (len > CAMERA_LEAD_MAX) {
    tx *= CAMERA_LEAD_MAX / len;
    tz *= CAMERA_LEAD_MAX / len;
  }
  const k = Math.min(1, CAMERA_LEAD_RATE * dt);
  feel.lead.x += (tx - feel.lead.x) * k;
  feel.lead.z += (tz - feel.lead.z) * k;
  return feel.lead;
}

/** Red vignette that flashes when the hero is hit and fades out. */
export function FeelOverlay() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      feel.hurt = Math.max(0, feel.hurt - dt * 2.8);
      if (ref.current) ref.current.style.opacity = String(feel.hurt * 0.85);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div
      ref={ref}
      className="absolute inset-0 pointer-events-none z-10"
      style={{
        opacity: 0,
        background: 'radial-gradient(ellipse at center, rgba(220,38,38,0) 55%, rgba(220,38,38,0.55) 100%)',
      }}
    />
  );
}