/**
 * How each weapon's shots look and sound when the hero uses it: the shot's
 * hit radius and drawn size, how many shots fan out per use, whether they pass
 * through foes or burst, the sound, and the camera shake. Game.tsx reads this
 * in fireHandWeapon.
 */

import {CLASS_WEAPON_SHOTS} from './classWeapons';
import {WEAPONS} from './constants';
import {type WeaponId} from './types';
import {gameAudio} from './utils/helper';

export type ShotSound = 'gun' | 'pop' | 'magic' | 'punch' | 'clash' | 'shield' | 'click';

export interface ShotStyle {
  radius: number;
  scale: number;
  pierce: boolean;
  /** How many foes a piercing shot passes through before it stops. */
  pierceFoes: number;
  explosive: boolean;
  /** Shots fanned out per use, `spread` radians apart. */
  count: number;
  spread: number;
  sound: ShotSound;
  /** Camera shake strength, 0 for none. */
  shake: number;
  /** Melee only: how far round the swing reaches, as the lowest dot product with the aim (-1.01 hits all around, 0.75 only straight ahead). */
  arc: number;
  /** Health restored to the hero on each use (Sir Bumbles gets twice as much). */
  heal: number;
}



const STYLES: Partial<Record<WeaponId, Partial<ShotStyle>>> = {
  // Auto-fire weapons don't shake the camera, and the pistol pops instead of booming, since it fires constantly.
  flintlock: {scale: 0.24, sound: 'pop', shake: 0},
  dragon_handcannon: {radius: 0.62, scale: 0.48, explosive: true, sound: 'gun', shake: 0.12},
  // Wide chords that pass through one foe, not two, so the Bard can't hold a spot by sweeping the whole crowd.
  battle_lute: {radius: 0.72, scale: 0.52, pierce: true, pierceFoes: 1},
  sun_mace: {sound: 'punch'},
  // A jab, not a sweep: only what is in front of the fist, so the Monk can't hold a spot by punching all round.
  chi_glove: {sound: 'punch', arc: 0.42},
  // Class signature weapons.
  throwing_axe: {radius: 0.52, scale: 0.36, sound: 'clash', shake: 0},
  tambourine: {radius: 0.4, scale: 0.26, count: 3, spread: 0.2},
  sun_shield: {radius: 0.7, scale: 0.46, pierce: true, pierceFoes: 3, sound: 'shield'},
  hand_crossbow: {radius: 0.36, scale: 0.2, pierce: true, sound: 'click'},
  chi_ring: {radius: 0.58, scale: 0.34, pierce: true},
  // Each class's armory weapons (classWeapons.ts).
  ...CLASS_WEAPON_SHOTS,
};


export function shotStyle(weaponId: WeaponId): ShotStyle {
  const magic = WEAPONS[weaponId].kind === 'magic';
  return {
    radius: 0.42,
    scale: 0.38,
    pierce: false,
    pierceFoes: 2,
    explosive: false,
    count: 1,
    spread: 0,
    sound: magic ? 'magic' : 'clash',
    shake: 0,
    arc: -0.15,
    heal: 0,
    ...STYLES[weaponId],
  };
}

export function playShotSound(sound: ShotSound) {
  if (sound === 'gun') gameAudio.playGunshotBlast();
  else if (sound === 'pop') gameAudio.playTone({type: 'square', freq: 620, freqTo: 220, dur: 0.06, gain: 0.035});
  else if (sound === 'magic') gameAudio.playArcadeLaser();
  else if (sound === 'punch') gameAudio.playMeleePunch();
  else if (sound === 'shield') gameAudio.playShieldBlock();
  else if (sound === 'click') gameAudio.playCrispClick();
  else gameAudio.playSwordClash();
}