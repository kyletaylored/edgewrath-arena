/**
 * Hero weapon parts for each class's signature off-hand weapon: the
 * Barbarian's tomahawk, the Bard's tambourine, the Paladin's sun shield, the
 * Rogue's hand crossbow and the Monk's chi ring. Same frame as
 * heroWeaponParts.ts: the grip is at the origin, long pieces run up +Y with
 * flat faces on ±Z, and the crossbow points down -Z like the guns.
 */

import {box, capsule, cone, cyl, HALF_PI, type Part, ring, sphere, torus} from './crowdShapes';
import {BRASS, BRASS_DARK, DARK, LEATHER, STEEL, STEEL_LIGHT, type WeaponParts, WOOD, WOOD_DARK} from './heroWeaponParts';

/** Tomahawk: a short wooden haft with a leather wrap, a bearded steel head facing out and red feathers under it. */
export function tomahawk(m: number): WeaponParts {
  return {
    parts: [
      {geo: cyl(0.04, 0.05, 0.92, 10), color: WOOD, pos: [0, 0.26, 0]},
      {geo: cyl(0.054, 0.054, 0.24, 10), color: LEATHER, pos: [0, -0.04, 0]},
      ...[-0.15, 0.07].map((y): Part => ({geo: torus(0.056, 0.012), color: '#7a4a2a', pos: [0, y, 0], rot: [HALF_PI, 0, 0]})),
      {geo: sphere(0.062, 10, 8), color: WOOD_DARK, pos: [0, -0.21, 0], scale: [1, 0.8, 1]},
      // Head: a socket round the haft, a neck, and a wide bearded blade with a bright edge.
      {geo: box(0.13, 0.18, 0.1), color: STEEL, mat: 'metal', pos: [0, 0.64, 0]},
      {geo: box(0.18, 0.1, 0.05), color: STEEL, mat: 'metal', pos: [0.13 * m, 0.64, 0]},
      {geo: box(0.13, 0.32, 0.045), color: STEEL, mat: 'metal', pos: [0.26 * m, 0.62, 0], rot: [0, 0, -0.12 * m]},
      {geo: box(0.045, 0.36, 0.05), color: STEEL_LIGHT, mat: 'metal', pos: [0.34 * m, 0.61, 0], rot: [0, 0, -0.12 * m]},
      {geo: cone(0.065, 0.13, 4), color: STEEL, mat: 'metal', pos: [0.27 * m, 0.41, 0], rot: [Math.PI, 0, 0.3 * m], scale: [1, 1, 0.35]},
      {geo: cone(0.05, 0.11, 4), color: DARK, pos: [-0.1 * m, 0.64, 0], rot: [0, 0, HALF_PI * m], scale: [1, 1, 0.5]},
      // Feathers hanging from the head on a cord.
      {geo: cyl(0.007, 0.007, 0.18, 4), color: LEATHER, pos: [0.04 * m, 0.48, 0.04]},
      ...[-0.04, 0.04].map((dz, i): Part => ({geo: capsule(0.028, 0.13), color: i ? '#ef4444' : '#f5e6c8', pos: [0.04 * m + dz, 0.33, 0.04], rot: [0, 0, dz * 4], scale: [1, 1, 0.35]})),
    ],
  };
}

/** Jingle Tambourine: a wooden hoop with a cream drum head, a pink star in the middle, brass jingles round the rim and ribbons. */
export function tambourine(m: number): WeaponParts {
  const c = 0.26;
  return {
    parts: [
      {geo: capsule(0.036, 0.1), color: LEATHER, pos: [0, 0.02, 0]},
      {geo: torus(0.2, 0.034), color: '#b45309', pos: [0, c, 0]},
      {geo: cyl(0.19, 0.19, 0.012, 22), color: '#fdf1d8', pos: [0, c, 0], rot: [HALF_PI, 0, 0]},
      {geo: cyl(0.06, 0.06, 0.016, 5), color: '#ec4899', pos: [0, c, 0], rot: [HALF_PI, 0, 0]},
      ...ring(6, 0.2, (x, y): Part => ({geo: cyl(0.04, 0.04, 0.014, 10), color: BRASS, mat: 'metal', pos: [x, c + y, 0.028], rot: [HALF_PI, 0, 0]}), 0.5),
      ...ring(6, 0.2, (x, y): Part => ({geo: cyl(0.04, 0.04, 0.014, 10), color: BRASS_DARK, mat: 'metal', pos: [x, c + y, -0.028], rot: [HALF_PI, 0, 0]}), 0.5),
      // Ribbons trailing from the bottom of the hoop.
      ...[-1, 1].map((s): Part => ({geo: box(0.03, 0.2, 0.008), color: s > 0 ? '#f472b6' : '#38bdf8', pos: [0.05 * s * m, -0.06, 0.03], rot: [0, 0, 0.25 * s]})),
    ],
  };
}

/** Sun Shield: a round blue shield with a gold rim, a gold sun boss and rays, held by a grip behind it. */
export function sunShield(m: number): WeaponParts {
  const gold = '#f5c21b';
  const c = 0.14;
  const face = -0.06;
  return {
    parts: [
      {geo: box(0.06, 0.16, 0.05), color: LEATHER, pos: [0, 0.02, 0.02]},
      {geo: cyl(0.34, 0.34, 0.06, 26), color: '#1d4ed8', pos: [0.04 * m, c, -0.02], rot: [HALF_PI, 0, 0]},
      {geo: torus(0.34, 0.028), color: gold, mat: 'metal', pos: [0.04 * m, c, -0.02]},
      {geo: sphere(0.1, 16, 12), color: gold, mat: 'metal', pos: [0.04 * m, c, face], scale: [1, 1, 0.55]},
      {geo: sphere(0.05, 10, 8), color: '#fff6c2', mat: 'glow', pos: [0.04 * m, c, face - 0.045], scale: [1, 1, 0.5]},
      ...ring(8, 0.2, (x, y): Part => ({geo: cone(0.04, 0.12, 4), color: gold, mat: 'metal', pos: [0.04 * m + x, c + y, face + 0.005], rot: [0, 0, -Math.atan2(x, y)], scale: [1, 1, 0.3]})),
    ],
  };
}

/** Hand Crossbow: a dark wooden stock pointing -Z, curved steel limbs with a string, a bolt with green fletching. */
export function handCrossbow(m: number): WeaponParts {
  const y = 0.07;
  return {
    parts: [
      {geo: box(0.07, 0.07, 0.5), color: WOOD_DARK, pos: [0, y, -0.18]},
      {geo: box(0.075, 0.22, 0.1), color: WOOD, pos: [0, -0.05, 0.06], rot: [-0.45, 0, 0]},
      {geo: sphere(0.055, 10, 8), color: BRASS, mat: 'metal', pos: [0, -0.14, 0.12], scale: [0.8, 0.6, 1]},
      // Limbs: a steel arc across the front, string back to the nut.
      {geo: torus(0.26, 0.024, Math.PI * 0.8), color: STEEL, mat: 'metal', pos: [0, y, -0.14], rot: [-HALF_PI, 0, Math.PI * 0.1]},
      {geo: box(0.08, 0.05, 0.06), color: BRASS, mat: 'metal', pos: [0, y, -0.4]},
      ...[-1, 1].map((s): Part => ({geo: cyl(0.005, 0.005, 0.32, 4), color: '#f5e6c8', pos: [0.124 * s, y, -0.12], rot: [HALF_PI, 0, -0.89 * s]})),
      // Bolt resting in the groove.
      {geo: cyl(0.01, 0.01, 0.46, 6), color: '#d6c4a0', pos: [0, y + 0.045, -0.2], rot: [HALF_PI, 0, 0]},
      {geo: cone(0.022, 0.07, 4), color: STEEL_LIGHT, mat: 'metal', pos: [0, y + 0.045, -0.46], rot: [-HALF_PI, 0, 0]},
      ...[-1, 1].map((s): Part => ({geo: box(0.004, 0.035, 0.07), color: '#10b981', pos: [0.012 * s, y + 0.06, 0.0], rot: [0, 0, 0.5 * s]})),
      {geo: torus(0.04, 0.009, Math.PI), color: STEEL, mat: 'metal', pos: [0, 0.0, -0.02], rot: [Math.PI, HALF_PI, 0]},
      {geo: box(0.02, 0.05, 0.08), color: STEEL, mat: 'metal', pos: [0.04 * m, y, 0.02]},
    ],
  };
}

/**
 * Chi Rings: three gold rings worn round the forearm like bracelets, a little apart from the arm,
 * each tipped a different way and studded so their turning round the arm shows. A thin glowing
 * band inside each one. Built round the forearm's axis (+Y, up towards the elbow).
 */
export function chiRing(): WeaponParts {
  const tiers: [number, number, number][] = [
    // [height up the forearm, radius, tilt]
    [0, 0.158, 0.12],
    [0.095, 0.15, -0.1],
    [0.19, 0.143, 0.08],
  ];
  return {
    parts: [],
    spin: tiers.flatMap(([y, r, tilt], k): Part[] => [
      {geo: torus(r, 0.024), color: BRASS, mat: 'metal', pos: [0, y, 0], rot: [HALF_PI + tilt, 0, 0]},
      {geo: torus(r - 0.022, 0.008), color: '#fde047', mat: 'glow', pos: [0, y, 0], rot: [HALF_PI + tilt, 0, 0]},
      ...ring(4, r, (x, z): Part => ({geo: sphere(0.026, 8, 6), color: k === 1 ? '#fde047' : BRASS_DARK, mat: k === 1 ? 'glow' : 'metal', pos: [x, y - z * Math.sin(tilt), z * Math.cos(tilt)]}), k * 0.4, k * 0.4 + Math.PI * 2),
    ]),
  };
}