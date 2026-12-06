/**
 * How each weapon's shots look and sound when the hero uses it: the shot's
 * hit radius and drawn size, how many shots fan out per use, whether they pass
 * through foes or burst, the sound, and the camera shake. Game.tsx reads this
 * in fireHandWeapon.
 */

import {WEAPONS} from './constants';
import {type WeaponId} from './types';
import {gameAudio} from './utils/helper';

export type ShotSound = 'gun' | 'magic' | 'punch' | 'clash' | 'shield' | 'click';

export interface ShotStyle {
  radius: number;
  scale: number;
  pierce: boolean;
  explosive: boolean;
  /** Shots fanned out per use, `spread` radians apart. */
  count: number;
  spread: number;
  sound: ShotSound;
  /** Camera shake strength, 0 for none. */
  shake: number;
}

const STYLES: Partial<Record<WeaponId, Partial<ShotStyle>>> = {
  flintlock: {scale: 0.24, sound: 'gun', shake: 0.14},
  dragon_handcannon: {radius: 0.62, scale: 0.48, explosive: true, sound: 'gun', shake: 0.35},
  battle_lute: {radius: 0.72, scale: 0.52, pierce: true},
  sun_mace: {sound: 'punch'},
  chi_glove: {sound: 'punch'},
  // Class signature weapons.
  throwing_axe: {radius: 0.52, scale: 0.36, sound: 'clash', shake: 0.08},
  tambourine: {radius: 0.4, scale: 0.26, count: 3, spread: 0.2},
  sun_shield: {radius: 0.7, scale: 0.46, pierce: true, sound: 'shield'},
  hand_crossbow: {radius: 0.36, scale: 0.2, pierce: true, sound: 'click'},
  chi_ring: {radius: 0.58, scale: 0.34, pierce: true},
};

export function shotStyle(weaponId: WeaponId): ShotStyle {
  const magic = WEAPONS[weaponId].kind === 'magic';
  return {
    radius: 0.42,
    scale: 0.38,
    pierce: false,
    explosive: false,
    count: 1,
    spread: 0,
    sound: magic ? 'magic' : 'clash',
    shake: 0,
    ...STYLES[weaponId],
  };
}

export function playShotSound(sound: ShotSound) {
  if (sound === 'gun') gameAudio.playGunshotBlast();
  else if (sound === 'magic') gameAudio.playArcadeLaser();
  else if (sound === 'punch') gameAudio.playMeleePunch();
  else if (sound === 'shield') gameAudio.playShieldBlock();
  else if (sound === 'click') gameAudio.playCrispClick();
  else gameAudio.playSwordClash();
}
