/**
 * Procedural hero motion: arm move timing and poses (wind-up, swing and
 * follow-through), and the per-hero state the renderer in heroRig.tsx keeps
 * between frames.
 */

import {WEAPONS} from './constants';
import {type WeaponId} from './types';

/** Walk-cycle radians per second, matching HeroCharacter3D's stride. */
export const WALK_RATE = 12;

/** One arm's pose plus what it adds to the torso: shoulder pitch and roll, elbow bend, wrist tilt, torso twist, lean and hip drop. */
export interface Pose {
  sx: number;
  sz: number;
  el: number;
  /** Tilts the weapon in the fist (negative tips it forward), so heads lead the swing and guns stay level when the arm comes up. */
  wr: number;
  yaw: number;
  pitch: number;
  dip: number;
}

/**
 * An arm move is three key poses (wind-up, swing, follow-through) with the
 * time each is reached, then an ease back to the base pose. The game logic
 * resolves the move as soon as it starts, so the wind-up is short. Poses are
 * for the right arm; yaw and roll mirror for the left.
 */
interface AttackStyle {
  windup: Pose;
  strike: Pose;
  follow: Pose;
  /** Seconds at which the three key poses are reached. */
  times: [number, number, number];
  /** Easing for the middle pose: close-range moves speed up, long-range moves start fast. */
  strikeEase: (u: number) => number;
}

/** Seconds after the swing starts when the arm is back at rest. */
export const ATTACK_END = 0.48;

/** Close-range move: arm raised overhead, torso turned back, then a fast sweep down and across. */
const MELEE: AttackStyle = {
  windup: {sx: 2.75, sz: 0.65, el: 1.9, wr: -1.1, yaw: -0.38, pitch: 0.12, dip: 0},
  strike: {sx: 0.8, sz: -0.12, el: 0.12, wr: -2.27, yaw: 0.36, pitch: -0.24, dip: 0.05},
  follow: {sx: 0.4, sz: -0.18, el: 0.28, wr: -2.23, yaw: 0.42, pitch: -0.27, dip: 0.06},
  times: [0.075, 0.15, 0.22],
  strikeEase: easeIn,
};

/** Long-range move: point, small bounce back, settle. */
const RANGED: AttackStyle = {
  windup: {sx: 1.5, sz: -0.05, el: 0.1, wr: -1.6, yaw: 0.25, pitch: -0.05, dip: 0},
  strike: {sx: 1.95, sz: 0, el: 0.38, wr: -2.0, yaw: 0.12, pitch: 0.1, dip: 0},
  follow: {sx: 1.4, sz: -0.05, el: 0.15, wr: -1.55, yaw: 0.2, pitch: 0, dip: 0.02},
  times: [0.06, 0.11, 0.24],
  strikeEase: easeOut,
};

/** Lunge: elbow drawn back, then the arm shoots straight out with the point leading (the lance and the rapier). */
const THRUST: AttackStyle = {
  windup: {sx: 0.7, sz: 0.2, el: 1.5, wr: -1.2, yaw: -0.3, pitch: 0.05, dip: 0},
  strike: {sx: 1.55, sz: -0.05, el: 0.05, wr: -1.9, yaw: 0.3, pitch: -0.2, dip: 0.06},
  follow: {sx: 1.45, sz: -0.05, el: 0.1, wr: -1.85, yaw: 0.28, pitch: -0.18, dip: 0.05},
  times: [0.07, 0.12, 0.22],
  strikeEase: easeOut,
};

/** Thrown weapons and the lute's bonk use the overarm close-range swing even though they fire a shot. */
const OVERARM = new Set<WeaponId>(['throwing_axe', 'battle_lute', 'twin_hatchet', 'judgement_hammer', 'rope_dart']);
const THRUSTS = new Set<WeaponId>(['dawn_lance', 'quick_rapier']);

export function attackStyle(weaponId: WeaponId): AttackStyle {
  const w = WEAPONS[weaponId];
  if (THRUSTS.has(weaponId)) return THRUST;
  return w && w.projectileSpeed > 0 && !OVERARM.has(weaponId) ? RANGED : MELEE;
}

export function sampleAttack(style: AttackStyle, time: number, base: Pose, side: number): Pose {
  const [tw, ts, tf] = style.times;
  if (time >= ATTACK_END) return base;
  let from: Pose;
  let to: Pose;
  let u: number;
  if (time < tw) {
    from = base;
    to = mirror(style.windup, side);
    u = easeOut(time / tw);
  } else if (time < ts) {
    from = mirror(style.windup, side);
    to = mirror(style.strike, side);
    u = style.strikeEase((time - tw) / (ts - tw));
  } else if (time < tf) {
    from = mirror(style.strike, side);
    to = mirror(style.follow, side);
    u = easeOut((time - ts) / (tf - ts));
  } else {
    from = mirror(style.follow, side);
    to = base;
    u = easeInOut((time - tf) / (ATTACK_END - tf));
  }
  return {
    sx: lerp(from.sx, to.sx, u),
    sz: lerp(from.sz, to.sz, u),
    el: lerp(from.el, to.el, u),
    wr: lerp(from.wr, to.wr, u),
    yaw: lerp(from.yaw, to.yaw, u),
    pitch: lerp(from.pitch, to.pitch, u),
    dip: lerp(from.dip, to.dip, u),
  };
}

function mirror(p: Pose, side: number): Pose {
  return {...p, sz: p.sz * side, yaw: p.yaw * side};
}

interface ArmMotion {
  prevSwing: number;
  /** Seconds since this arm's current move started. */
  time: number;
}

export function createMotion() {
  const arm = (): ArmMotion => ({prevSwing: 0, time: ATTACK_END});
  const smooth = () => ({sx: 0, sz: 0, el: 0, wr: 0});
  return {
    walk: 0,
    phase: 0,
    prevHit: 0,
    hitSide: 1,
    init: false,
    arms: {left: arm(), right: arm()},
    smooth: {torsoPitch: 0, torsoYaw: 0, left: smooth(), right: smooth()},
  };
}

const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
const clamp01 = (u: number) => Math.min(1, Math.max(0, u));
function easeIn(u: number) {
  u = clamp01(u);
  return u * u * u;
}
export function easeOut(u: number) {
  u = 1 - clamp01(u);
  return 1 - u * u * u;
}
export function easeInOut(u: number) {
  u = clamp01(u);
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
}