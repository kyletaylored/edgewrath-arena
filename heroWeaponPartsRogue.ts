/**
 * Hero weapon parts for the Rogue's armory weapons: the quickfang rapier, the
 * fan of knives and the blowgun. Same frame as heroWeaponParts.ts: the grip is
 * at the origin, long pieces run up +Y with flat faces on ±Z, and the blowgun
 * points down -Z like the guns.
 */

import {box, cone, cyl, HALF_PI, type Part, sphere, torus} from './crowdShapes';
import {BRASS, DARK, LEATHER, STEEL, STEEL_LIGHT, type WeaponParts, WOOD_DARK} from './heroWeaponParts';

const GREEN = '#10b981';

/** Quickfang Rapier: a long thin blade, a swept guard of steel loops, a green-wrapped grip and a round pommel. */
export function quickRapier(m: number): WeaponParts {
  return {
    parts: [
      {geo: cyl(0.03, 0.034, 0.24, 10), color: '#065f46', pos: [0, -0.01, 0]},
      {geo: sphere(0.05, 10, 8), color: STEEL, mat: 'metal', pos: [0, -0.16, 0]},
      {geo: box(0.3, 0.03, 0.04), color: STEEL, mat: 'metal', pos: [0, 0.13, 0]},
      ...[-1, 1].map((s): Part => ({geo: sphere(0.024, 8, 6), color: STEEL, mat: 'metal', pos: [0.15 * s, 0.13, 0]})),
      // Swept loops round the hand, opening outward.
      {geo: torus(0.11, 0.012, Math.PI), color: STEEL, mat: 'metal', pos: [0.02 * m, 0.02, 0], rot: [0, 0, -HALF_PI * m]},
      {geo: torus(0.08, 0.01, Math.PI), color: STEEL_LIGHT, mat: 'metal', pos: [0.02 * m, 0.04, 0], rot: [HALF_PI, 0, -HALF_PI * m]},
      {geo: cyl(0.05, 0.03, 0.04, 12), color: BRASS, mat: 'metal', pos: [0, 0.16, 0]},
      {geo: cyl(0.016, 0.022, 0.86, 4), color: STEEL_LIGHT, mat: 'metal', pos: [0, 0.6, 0], scale: [1, 1, 0.5]},
      {geo: cone(0.016, 0.08, 4), color: STEEL_LIGHT, mat: 'metal', pos: [0, 1.07, 0], scale: [1, 1, 0.5]},
      {geo: sphere(0.018, 6, 4), color: '#34d399', mat: 'glow', pos: [0, 0.16, -0.04]},
    ],
  };
}

/** Fan of Knives: three throwing knives fanned out from the fist, steel blades with green-wrapped handles and ring pommels. */
export function knifeFan(m: number): WeaponParts {
  const knife = (a: number, len: number): Part[] => {
    const at = (r: number): [number, number, number] => [-Math.sin(a) * r * m, Math.cos(a) * r, 0];
    const rot: [number, number, number] = [0, 0, a * m];
    return [
      {geo: cyl(0.022, 0.022, 0.12, 8), color: GREEN, pos: at(0.06), rot},
      {geo: torus(0.03, 0.008), color: STEEL, mat: 'metal', pos: at(-0.02), rot},
      {geo: box(0.07, 0.02, 0.03), color: STEEL, mat: 'metal', pos: at(0.13), rot},
      {geo: cone(0.05, len, 4), color: STEEL_LIGHT, mat: 'metal', pos: at(0.14 + len / 2), rot, scale: [1, 1, 0.25]},
    ];
  };
  return {
    parts: [
      {geo: sphere(0.05, 10, 8), color: LEATHER, pos: [0, -0.02, 0], scale: [1, 0.8, 0.8]},
      ...knife(0.42, 0.34),
      ...knife(0, 0.4),
      ...knife(-0.42, 0.34),
    ],
  };
}

/** Sleepy Blowgun: a long dark tube pointing -Z with brass bands, a mouthpiece at the back, a dart with lime fluff and a hanging charm. */
export function blowgun(m: number): WeaponParts {
  const y = 0.06;
  return {
    parts: [
      {geo: cyl(0.03, 0.036, 0.95, 10), color: WOOD_DARK, pos: [0, y, -0.32], rot: [HALF_PI, 0, 0]},
      {geo: cyl(0.045, 0.034, 0.08, 12), color: BRASS, mat: 'metal', pos: [0, y, 0.18], rot: [HALF_PI, 0, 0]},
      ...[-0.1, -0.45, -0.72].map((z): Part => ({geo: cyl(0.042, 0.042, 0.04, 12), color: BRASS, mat: 'metal', pos: [0, y, z], rot: [HALF_PI, 0, 0]})),
      {geo: cyl(0.044, 0.044, 0.16, 12), color: LEATHER, pos: [0, y, 0.02], rot: [HALF_PI, 0, 0]},
      {geo: cyl(0.025, 0.025, 0.005, 10), color: DARK, pos: [0, y, -0.8], rot: [HALF_PI, 0, 0]},
      // A dart peeking from the muzzle.
      {geo: cone(0.012, 0.08, 4), color: STEEL_LIGHT, mat: 'metal', pos: [0, y, -0.84], rot: [-HALF_PI, 0, 0]},
      {geo: sphere(0.03, 8, 6), color: '#bef264', mat: 'glow', pos: [0, y, -0.79]},
      // A little charm on a cord under the barrel.
      {geo: cyl(0.005, 0.005, 0.12, 4), color: '#f5e6c8', pos: [0.02 * m, y - 0.08, -0.45]},
      {geo: box(0.04, 0.05, 0.012), color: GREEN, pos: [0.02 * m, y - 0.16, -0.45], rot: [0, 0, Math.PI / 4]},
    ],
  };
}
