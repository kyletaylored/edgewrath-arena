/**
 * Class entrances for the round intro. `entrance` returns the hero's pose for
 * a moment of the entrance (0 at the cut to the close-up) and fires that
 * moment's sparkles, rings and sounds into introFx.ts.
 */

import {burst, introBeam, ring} from './introFx';
import type {HeroClassId} from './types';
import {gameAudio} from './utils/helper';

/** Seconds from the cut to the close-up until the countdown starts. */
export const ENTRANCE_LENGTH = 1.6;


export interface HeroPose {
  visible: boolean;
  /** Offset from the hero's standing spot. */
  x: number;
  y: number;
  z: number;
  /** Extra spins on top of the hero's facing. */
  rotX: number;
  rotY: number;
  scale: number;
  /** 1 = normal; below 1 squashes down on landing. */
  squash: number;
  /** Whether the walk cycle should play. */
  walking: boolean;
  /** Whether Sir Bumbles shows: kept out of the close-up so the hero has the shot. */
  allyVisible: boolean;
  /** Set for one frame to swing a hand, or show the Paladin's shield. */
  swingLeft: boolean;
  swingRight: boolean;
  shield: boolean;
  /** Camera shake requested this frame, in seconds (0 for none). */
  shake: number;
}

const pose: HeroPose = {
  visible: true,
  x: 0,
  y: 0,
  z: 0,
  rotX: 0,
  rotY: 0,
  scale: 1,
  squash: 1,
  walking: false,
  allyVisible: true,
  swingLeft: false,
  swingRight: false,
  shield: false,
  shake: 0,
};

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const easeOut = (v: number) => 1 - (1 - v) * (1 - v);
const easeIn = (v: number) => v * v;
const easeInOut = (v: number) => (v < 0.5 ? 2 * v * v : 1 - 2 * (1 - v) * (1 - v));
/** Squash that snaps down at `at` and springs back over `len` seconds. */
const landSquash = (u: number, at: number, len = 0.35) =>
  u < at || u > at + len ? 1 : 1 - 0.28 * Math.sin(((u - at) / len) * Math.PI) * (1 - (u - at) / len);

/** True on the frame `u` crosses `at`. */
const crossed = (prev: number, u: number, at: number) => prev < at && u >= at;

export function resetPose() {
  pose.visible = true;
  pose.x = 0;
  pose.y = 0;
  pose.z = 0;
  pose.rotX = 0;
  pose.rotY = 0;
  pose.scale = 1;
  pose.squash = 1;
  pose.walking = false;
  pose.allyVisible = true;
  pose.swingLeft = false;
  pose.swingRight = false;
  pose.shield = false;
  pose.shake = 0;
}

/** Sets `pose` for entrance time `u` (0 at the cut) and fires that entrance's effects. */
export function entrance(classId: HeroClassId, u: number, prev: number, X: number, Z: number): HeroPose {
  resetPose();
  // Off screen until the cut; standing ready once the countdown starts.
  if (u < 0) {
    pose.visible = false;
    return pose;
  }
  if (u >= ENTRANCE_LENGTH) return pose;

  switch (classId) {
    case 'barbarian': {
      // A huge leap in from behind the camera, landing with a big dusty thump.
      const k = clamp01(u / 0.7);
      pose.y = u < 0.7 ? 10 * (1 - easeIn(k)) : 0;
      pose.z = u < 0.7 ? 6 * (1 - k) : 0;
      pose.rotX = u < 0.7 ? -0.5 * (1 - k) : 0;
      pose.squash = landSquash(u, 0.7, 0.4);
      if (crossed(prev, u, 0.7)) {
        burst(X, 0.3, Z, '#c9a675', 26, 7, 0.28);
        burst(X, 0.6, Z, '#fb923c', 12, 5, 0.2);
        ring(X, Z, 6, '#ef4444', 0.55);
        pose.shake = 0.35;
        gameAudio.playChiptuneExplosion();
      }
      if (crossed(prev, u, 1.05)) pose.swingLeft = true;
      break;
    }
    case 'wizard': {
      // Sparkles gather, then the Wizard pops out of a spinning burst and floats down.
      if (u < 0.55) {
        pose.visible = false;
        if (Math.floor(prev * 20) !== Math.floor(u * 20)) {
          const a = u * 18;
          burst(X + Math.sin(a) * 1.4, 0.4 + u * 2, Z + Math.cos(a) * 1.4, '#c4b5fd', 2, 0.6, 0.14, true);
        }
      } else {
        const k = clamp01((u - 0.55) / 0.5);
        pose.scale = k < 1 ? easeOut(k) * 1.12 : 1;
        pose.rotY = (1 - easeOut(k)) * Math.PI * 4;
        pose.y = 1.1 * (1 - easeInOut(clamp01((u - 0.55) / 0.8)));
      }
      if (crossed(prev, u, 0.55)) {
        burst(X, 1.2, Z, '#a78bfa', 28, 5, 0.2, true);
        burst(X, 1.2, Z, '#facc15', 14, 4, 0.14, true);
        ring(X, Z, 4, '#8b5cf6', 0.5);
        gameAudio.playPowerupChime();
      }
      if (crossed(prev, u, 1.25)) pose.swingLeft = true;
      break;
    }
    case 'bard': {
      // Struts in from the side, hopping to the beat, then plays a big chord.
      const k = clamp01(u / 1.0);
      const hops = 4;
      pose.x = -7 * (1 - k);
      pose.y = u < 1.0 ? Math.abs(Math.sin(k * hops * Math.PI)) * 0.45 : 0;
      pose.rotY = u < 1.0 ? -Math.PI / 2 : u < 1.2 ? -Math.PI / 2 * (1 - easeOut((u - 1.0) / 0.2)) : 0;
      pose.walking = u < 1.0;
      for (let h = 1; h <= hops; h++) {
        if (crossed(prev, u, h / hops)) {
          const notes = [523, 659, 784, 1047];
          gameAudio.playTone({type: 'triangle', freq: notes[h - 1], dur: 0.16, gain: 0.07});
          burst(X + pose.x, 1.6, Z, '#f472b6', 4, 1.2, 0.14, true);
        }
      }
      if (crossed(prev, u, 1.25)) {
        pose.swingRight = true;
        ring(X, Z, 3.5, '#f472b6', 0.5);
        burst(X, 1.5, Z, '#f9a8d4', 14, 3, 0.16, true);
        gameAudio.playTone({type: 'triangle', freq: 784, freqTo: 1568, dur: 0.3, gain: 0.08});
      }
      break;
    }
    case 'paladin': {
      // Descends slowly in a column of light and lands behind a raised shield.
      if (crossed(prev, u, 0.001) || u < 0.05) {
        introBeam.strength = 1;
        introBeam.x = X;
        introBeam.z = Z;
      }
      if (u < 1.0) introBeam.strength = Math.max(introBeam.strength, 0.9);
      const k = clamp01(u / 1.0);
      pose.y = 7 * (1 - easeOut(k));
      pose.squash = landSquash(u, 1.0, 0.3);
      if (Math.floor(prev * 12) !== Math.floor(u * 12) && u < 1.0) {
        burst(X + (Math.random() - 0.5) * 1.2, pose.y + 0.5, Z + (Math.random() - 0.5) * 1.2, '#fde68a', 2, 0.4, 0.12, true);
      }
      if (crossed(prev, u, 1.0)) {
        ring(X, Z, 4.5, '#facc15', 0.6);
        burst(X, 0.6, Z, '#fde047', 18, 4, 0.18, true);
        gameAudio.playShieldBlock();
      }
      pose.shield = u > 1.0 && u < 1.5;
      break;
    }
    case 'rogue': {
      // A puff of smoke, and the Rogue is simply there, twirling a dagger.
      if (crossed(prev, u, 0.35)) {
        burst(X, 0.8, Z, '#4b5563', 26, 2.8, 0.42, true);
        burst(X, 0.8, Z, '#a78bfa', 10, 2.2, 0.22, true);
        gameAudio.playTone({type: 'sawtooth', freq: 900, freqTo: 120, dur: 0.35, gain: 0.05});
      }
      pose.visible = u >= 0.45;
      if (u >= 0.45) {
        const k = clamp01((u - 0.45) / 0.35);
        pose.squash = 0.78 + 0.22 * easeOut(k);
      }
      if (crossed(prev, u, 0.85)) {
        pose.swingLeft = true;
        gameAudio.playSwordClash();
      }
      if (crossed(prev, u, 1.15)) pose.swingRight = true;
      break;
    }
    case 'monk': {
      // Flips in from high to one side, lands soft, then pushes out a chi palm.
      const k = clamp01(u / 0.8);
      pose.x = 5 * (1 - k);
      pose.z = 2 * (1 - k);
      pose.y = u < 0.8 ? Math.sin(k * Math.PI) * 3.5 + 3 * (1 - k) * (1 - k) : 0;
      pose.rotX = u < 0.8 ? -easeInOut(k) * Math.PI * 2 : 0;
      pose.squash = landSquash(u, 0.8, 0.3);
      if (crossed(prev, u, 0.8)) {
        ring(X, Z, 3.5, '#fb923c', 0.45);
        burst(X, 0.3, Z, '#c9a675', 12, 4, 0.2);
        gameAudio.playMeleePunch();
      }
      if (crossed(prev, u, 1.15)) {
        pose.swingRight = true;
        ring(X, Z - 1, 4.5, '#fdba74', 0.4);
        gameAudio.playMeleePunch();
      }
      break;
    }
    default:
      break;
  }
  return pose;
}
