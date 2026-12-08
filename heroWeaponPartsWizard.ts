/**
 * Hero weapon parts for the Wizard's armory weapons: the runic spellblade,
 * the frostbite wand and the comet staff. Same frame as heroWeaponParts.ts:
 * the grip is at the origin and long pieces run up +Y with flat faces on ±Z.
 */

import {box, cone, cyl, HALF_PI, type Part, ring, sphere, torus} from './crowdShapes';
import {BRASS, BRASS_DARK, DARK, LEATHER, type WeaponParts, WOOD, WOOD_DARK} from './heroWeaponParts';

const VIOLET = '#6d28d9';
const ICE = '#bae6fd';

/** Runic Spellblade: a dark violet blade with a glowing rune line, a crescent guard with a gem, and a wrapped grip. */
export function spellblade(m: number): WeaponParts {
  const flat: [number, number, number] = [1, 1, 0.24];
  return {
    parts: [
      {geo: cyl(0.034, 0.038, 0.26, 10), color: LEATHER, pos: [0, -0.02, 0]},
      {geo: sphere(0.055, 10, 8), color: BRASS, mat: 'metal', pos: [0, -0.18, 0]},
      {geo: torus(0.13, 0.03, Math.PI), color: BRASS, mat: 'metal', pos: [0, 0.1, 0], rot: [0, 0, Math.PI]},
      {geo: sphere(0.05, 10, 8), color: '#c084fc', mat: 'glow', pos: [0, 0.14, 0], scale: [1, 1, 0.7]},
      {geo: cyl(0.1, 0.1, 0.66, 4), color: VIOLET, mat: 'metal', pos: [0, 0.48, 0], scale: flat},
      {geo: cone(0.1, 0.22, 4), color: VIOLET, mat: 'metal', pos: [0, 0.92, 0], scale: flat},
      // The rune line down the middle of each face, with little glowing marks beside it.
      ...[-0.028, 0.028].flatMap((z): Part[] => [
        {geo: box(0.016, 0.58, 0.006), color: '#e9d5ff', mat: 'glow', pos: [0, 0.47, z]},
        ...[0.3, 0.5, 0.7].map((y, i): Part => ({geo: box(0.05, 0.016, 0.006), color: '#c084fc', mat: 'glow', pos: [0.03 * m * (i % 2 ? -1 : 1), y, z], rot: [0, 0, 0.6]})),
      ]),
    ],
  };
}

/** Frostbite Wand: a pale birch wand with a silver cap and a cluster of glowing ice crystals, with a frosty halo. */
export function frostWand(): WeaponParts {
  const top = 0.6;
  const crystal = (h: number, x: number, z: number, tilt: number, glow = false): Part => ({
    geo: cone(0.07, h, 6),
    color: glow ? ICE : '#e0f2fe',
    mat: glow ? 'glow' : 'metal',
    pos: [x, top + h / 2, z],
    rot: [tilt * 0.6, 0, -tilt],
  });
  return {
    parts: [
      {geo: cyl(0.026, 0.034, 0.74, 10), color: '#e7e5e4', pos: [0, 0.18, 0]},
      ...[-0.05, 0.2, 0.4].map((y): Part => ({geo: box(0.03, 0.012, 0.062), color: '#57534e', pos: [0, y, 0], rot: [0, y * 4, 0]})),
      {geo: sphere(0.04, 10, 8), color: '#cbd5e1', mat: 'metal', pos: [0, -0.2, 0]},
      {geo: cyl(0.05, 0.034, 0.08, 12), color: '#cbd5e1', mat: 'metal', pos: [0, top - 0.04, 0]},
      crystal(0.36, 0, 0, 0, true),
      crystal(0.24, 0.07, 0.02, 0.45),
      crystal(0.22, -0.07, -0.02, -0.5, true),
      crystal(0.18, 0.01, 0.07, 0.2),
      {geo: torus(0.16, 0.012), color: ICE, mat: 'glow', pos: [0, top + 0.14, 0], rot: [HALF_PI, 0, 0]},
    ],
  };
}

/** Comet Staff: a tall dark staff whose forked top holds a glowing fire orb, with little rocks circling it. */
export function cometStaff(m: number): WeaponParts {
  const orb = 1.0;
  return {
    parts: [
      {geo: cyl(0.034, 0.044, 1.3, 10), color: WOOD_DARK, pos: [0, 0.2, 0]},
      ...[-0.1, 0.5].map((y): Part => ({geo: cyl(0.05, 0.05, 0.05, 12), color: BRASS, mat: 'metal', pos: [0, y, 0]})),
      {geo: cone(0.045, 0.14, 10), color: BRASS_DARK, mat: 'metal', pos: [0, -0.52, 0], rot: [Math.PI, 0, 0]},
      // Three prongs curling up round the orb.
      ...ring(3, 0.1, (x, z): Part => ({geo: cone(0.03, 0.34, 6), color: WOOD, pos: [x, orb - 0.06, z], rot: [z * 2.4, 0, -x * 2.4]})),
      {geo: sphere(0.14, 16, 12), color: '#f97316', mat: 'glow', pos: [0, orb, 0]},
      {geo: sphere(0.09, 12, 8), color: '#fde68a', mat: 'glow', pos: [0, orb, 0]},
      {geo: cone(0.1, 0.24, 10), color: '#fb923c', mat: 'glow', pos: [0.02 * m, orb + 0.18, 0.04], rot: [0.3, 0, -0.3 * m], scale: [1, 1, 0.7]},
      {geo: torus(0.06, 0.015), color: DARK, pos: [0, orb - 0.19, 0], rot: [HALF_PI, 0, 0]},
      {geo: cyl(0.06, 0.04, 0.1, 10), color: WOOD, pos: [0, orb - 0.22, 0]},
    ],
    spin: ring(3, 0.24, (x, z): Part => ({geo: sphere(0.04, 7, 5), color: '#78716c', pos: [x, 0, z], scale: [1, 0.8, 1.1]})),
  };
}
