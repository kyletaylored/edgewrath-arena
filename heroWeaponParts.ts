/**
 * Hero weapon parts (assets/characters/weapons_sheet.png, plus the weapons on
 * the hero_* sheets): the shared palette and the close-range weapons. The
 * staffs, lute and guns are in heroWeaponPartsRanged.ts. Each builder returns
 * parts in the weapon's own frame: the grip is at the origin, long weapons run
 * up +Y with their flat faces on ±Z, and the two guns point down -Z. `m` is 1
 * in the right hand and -1 in the left, so lopsided pieces (blade edges,
 * locks, fins) face outward. heroWeapons.tsx places and bakes them.
 */

import {box, capsule, cone, cyl, HALF_PI, type Part, ring, sphere, torus} from './crowdShapes';

export interface WeaponParts {
  parts: Part[];
  /** Parts that circle the weapon's spin point (the bees). */
  spin?: Part[];
}

export const STEEL = '#b8c0ca';
export const STEEL_LIGHT = '#dde3ea';
export const BRASS = '#d9a53a';
export const BRASS_DARK = '#b07f22';
export const WOOD = '#8a5530';
export const WOOD_DARK = '#6b3f22';
export const LEATHER = '#4a2c1a';
export const DARK = '#2b2230';

/** Berserker Cleaver: wide steel blade with a hooked spine and a hang hole, riveted wooden grip. */
export function cleaver(m: number): WeaponParts {
  return {
    parts: [
      {geo: cyl(0.04, 0.05, 0.46, 10), color: WOOD, pos: [0, 0.02, 0]},
      {geo: sphere(0.06, 10, 8), color: WOOD_DARK, pos: [0, -0.22, 0], scale: [1, 0.8, 1]},
      {geo: cyl(0.052, 0.052, 0.05, 12), color: BRASS, mat: 'metal', pos: [0, 0.26, 0]},
      // Wooden scales over the tang, with three brass rivets on each face.
      {geo: box(0.13, 0.3, 0.08), color: WOOD, pos: [0, 0.43, 0]},
      ...[0.34, 0.43, 0.52].flatMap((y): Part[] => [
        {geo: sphere(0.018, 8, 6), color: BRASS, mat: 'metal', pos: [0, y, -0.042]},
        {geo: sphere(0.018, 8, 6), color: BRASS, mat: 'metal', pos: [0, y, 0.042]},
      ]),
      {geo: box(0.38, 0.5, 0.045), color: STEEL, mat: 'metal', pos: [0.2 * m, 0.66, 0]},
      {geo: box(0.05, 0.5, 0.05), color: STEEL_LIGHT, mat: 'metal', pos: [0.39 * m, 0.66, 0]},
      // Hooked spine at the top back, and the hang hole.
      {geo: box(0.16, 0.09, 0.045), color: STEEL, mat: 'metal', pos: [-0.03 * m, 0.86, 0], rot: [0, 0, 0.35 * m]},
      {geo: cone(0.05, 0.12, 4), color: STEEL, mat: 'metal', pos: [-0.12 * m, 0.84, 0], rot: [0, 0, 2.1 * m], scale: [1, 1, 0.4]},
      {geo: cyl(0.032, 0.032, 0.05, 12), color: DARK, pos: [0.06 * m, 0.83, 0], rot: [HALF_PI, 0, 0]},
    ],
  };
}

/** Sneaky Shiv: steel blade with a notch on its spine, curled brass guard, wrapped leather grip, brass pommel. */
export function shiv(m: number): WeaponParts {
  return {
    parts: [
      {geo: cyl(0.032, 0.036, 0.22, 10), color: LEATHER, pos: [0, 0, 0]},
      ...[-0.06, 0, 0.06].map((y): Part => ({geo: torus(0.036, 0.008), color: '#6b4226', pos: [0, y, 0], rot: [HALF_PI, 0, 0.3]})),
      {geo: sphere(0.045, 10, 8), color: BRASS, mat: 'metal', pos: [0, -0.13, 0], scale: [1.1, 0.8, 1]},
      {geo: box(0.2, 0.04, 0.06), color: BRASS, mat: 'metal', pos: [0, 0.12, 0]},
      {geo: sphere(0.03, 8, 6), color: BRASS, mat: 'metal', pos: [0.1, 0.14, 0]},
      {geo: sphere(0.03, 8, 6), color: BRASS, mat: 'metal', pos: [-0.1, 0.14, 0]},
      {geo: box(0.12, 0.34, 0.03), color: STEEL, mat: 'metal', pos: [0, 0.31, 0]},
      {geo: box(0.03, 0.34, 0.032), color: STEEL_LIGHT, mat: 'metal', pos: [0.048 * m, 0.31, 0]},
      {geo: cone(0.06, 0.2, 4), color: STEEL, mat: 'metal', pos: [0, 0.58, 0], scale: [1, 1, 0.25]},
      {geo: cone(0.022, 0.05, 4), color: '#8d96a3', mat: 'metal', pos: [-0.062 * m, 0.36, 0], rot: [0, 0, HALF_PI * m], scale: [1, 1, 1.2]},
    ],
  };
}

/** Bonk Mace of Justice: the Paladin's round golden head of stacked rings on a wooden haft with a leather grip. */
export function mace(): WeaponParts {
  const gold = '#f5c21b';
  const head = 0.58;
  return {
    parts: [
      {geo: cyl(0.036, 0.04, 0.86, 10), color: WOOD, pos: [0, 0.02, 0]},
      {geo: cyl(0.045, 0.045, 0.26, 10), color: LEATHER, pos: [0, -0.18, 0]},
      {geo: sphere(0.055, 10, 8), color: STEEL, mat: 'metal', pos: [0, -0.38, 0]},
      {geo: cyl(0.055, 0.055, 0.05, 12), color: STEEL, mat: 'metal', pos: [0, 0.0, 0]},
      {geo: cyl(0.06, 0.05, 0.06, 12), color: STEEL, mat: 'metal', pos: [0, 0.4, 0]},
      {geo: sphere(0.17, 18, 14), color: gold, mat: 'metal', pos: [0, head, 0], scale: [1, 0.95, 1]},
      ...[-0.09, 0, 0.09].map((dy, i): Part => ({geo: torus(i === 1 ? 0.18 : 0.15, 0.04), color: gold, mat: 'metal', pos: [0, head + dy, 0], rot: [HALF_PI, 0, 0]})),
      {geo: cyl(0.08, 0.11, 0.06, 14), color: gold, mat: 'metal', pos: [0, head + 0.17, 0]},
      {geo: sphere(0.05, 10, 8), color: '#ffd84a', mat: 'metal', pos: [0, head + 0.22, 0]},
    ],
  };
}

/** Chi Knuckles: a brass gauntlet fist with steel knuckle spikes, a riveted cuff and a lilac glow ring. */
export function chiKnuckles(m: number): WeaponParts {
  return {
    parts: [
      {geo: sphere(0.13, 14, 12), color: BRASS, mat: 'metal', pos: [0, -0.02, 0], scale: [1, 0.95, 1.05]},
      // Curled fingers across the front of the fist, thumb on the inside.
      ...[-0.07, -0.023, 0.023, 0.07].map((z): Part => ({geo: capsule(0.034, 0.1), color: BRASS, mat: 'metal', pos: [0.02 * m, -0.11, z], rot: [0, 0, HALF_PI]})),
      {geo: capsule(0.035, 0.08), color: BRASS_DARK, mat: 'metal', pos: [-0.1 * m, -0.05, -0.04], rot: [0.5, 0, 0.3 * m]},
      ...[-0.06, 0, 0.06].map((z): Part => ({geo: cone(0.028, 0.08, 6), color: STEEL, mat: 'metal', pos: [0.03 * m, -0.17, z], rot: [Math.PI, 0, 0]})),
      {geo: cyl(0.12, 0.13, 0.1, 16), color: BRASS_DARK, mat: 'metal', pos: [0, 0.11, 0]},
      ...ring(6, 0.125, (x, z): Part => ({geo: sphere(0.016, 6, 4), color: BRASS, mat: 'metal', pos: [x, 0.11, z]})),
      {geo: torus(0.14, 0.014), color: '#c084fc', mat: 'glow', pos: [0, 0.17, 0], rot: [HALF_PI, 0, 0]},
    ],
  };
}

/** Comically Large Blade: a long ridged steel blade, wide brass crossguard, wrapped grip and steel pommel. */
export function greatsword(): WeaponParts {
  // Four-sided cylinders have corners on the axes, so flattening them gives the blade a centre ridge.
  const flat: [number, number, number] = [1, 1, 0.22];
  return {
    parts: [
      {geo: cyl(0.04, 0.04, 0.34, 10), color: LEATHER, pos: [0, -0.08, 0]},
      {geo: cyl(0.05, 0.05, 0.04, 10), color: BRASS, mat: 'metal', pos: [0, -0.24, 0]},
      {geo: sphere(0.065, 12, 10), color: STEEL, mat: 'metal', pos: [0, -0.3, 0]},
      {geo: box(0.48, 0.08, 0.1), color: BRASS, mat: 'metal', pos: [0, 0.12, 0]},
      {geo: sphere(0.055, 10, 8), color: BRASS, mat: 'metal', pos: [-0.24, 0.12, 0]},
      {geo: sphere(0.055, 10, 8), color: BRASS, mat: 'metal', pos: [0.24, 0.12, 0]},
      {geo: cyl(0.16, 0.16, 1.36, 4), color: STEEL, mat: 'metal', pos: [0, 0.84, 0], scale: flat},
      {geo: cone(0.16, 0.26, 4), color: STEEL, mat: 'metal', pos: [0, 1.65, 0], scale: flat},
    ],
  };
}
