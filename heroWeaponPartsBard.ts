/**
 * Hero weapon parts for the Bard's armory weapons: the rattle drum, the pan
 * pipes and the heartstring harp. Same frame as heroWeaponParts.ts: the grip
 * is at the origin and long pieces run up +Y with flat faces on ±Z.
 */

import {box, capsule, cyl, HALF_PI, type Part, ring, sphere, torus} from './crowdShapes';
import {BRASS, BRASS_DARK, LEATHER, type WeaponParts, WOOD, WOOD_DARK} from './heroWeaponParts';

const PINK = '#ec4899';

/** Thunder Rattle-Drum: a big two-faced drum on a long handle, gold rims, a star on each face, and two beads on cords. */
export function rattleDrum(m: number): WeaponParts {
  const c = 0.62;
  return {
    parts: [
      {geo: cyl(0.036, 0.042, 0.72, 10), color: WOOD, pos: [0, 0.14, 0]},
      {geo: cyl(0.046, 0.046, 0.22, 10), color: LEATHER, pos: [0, -0.06, 0]},
      {geo: sphere(0.055, 10, 8), color: BRASS, mat: 'metal', pos: [0, -0.2, 0]},
      // Drum body across the top of the handle, faces on ±Z.
      {geo: cyl(0.24, 0.24, 0.16, 22), color: '#be185d', pos: [0, c, 0], rot: [HALF_PI, 0, 0]},
      ...[-1, 1].flatMap((s): Part[] => [
        {geo: cyl(0.225, 0.225, 0.01, 22), color: '#fdf1d8', pos: [0, c, 0.082 * s], rot: [HALF_PI, 0, 0]},
        {geo: torus(0.235, 0.024), color: '#f5c21b', mat: 'metal', pos: [0, c, 0.08 * s]},
        {geo: cyl(0.07, 0.07, 0.012, 5), color: s > 0 ? '#38bdf8' : PINK, pos: [0, c, 0.09 * s], rot: [HALF_PI, 0, 0]},
      ]),
      ...ring(8, 0.24, (x, y): Part => ({geo: sphere(0.02, 6, 4), color: BRASS, mat: 'metal', pos: [x, c + y, 0]}), 0.4),
      // Beads that swing round and strike the faces.
      ...[-1, 1].flatMap((s): Part[] => [
        {geo: cyl(0.006, 0.006, 0.2, 4), color: '#f5e6c8', pos: [0.32 * s, c - 0.02, 0], rot: [0, 0, HALF_PI + 0.4 * s]},
        {geo: sphere(0.05, 10, 8), color: '#fde68a', mat: 'glow', pos: [0.42 * s, c - 0.06, 0]},
      ]),
      {geo: box(0.03, 0.18, 0.008), color: m > 0 ? '#f472b6' : '#38bdf8', pos: [0.05 * m, 0.3, 0.05], rot: [0, 0, 0.25 * m]},
    ],
  };
}

/** Piper's Pan Pipes: six bamboo pipes in a row, longest on the outside, bound with two brass bands and a green ribbon. */
export function panPipes(m: number): WeaponParts {
  const lens = [0.62, 0.54, 0.47, 0.4, 0.34, 0.28];
  return {
    parts: [
      {geo: capsule(0.04, 0.1), color: LEATHER, pos: [0, 0.0, 0]},
      ...lens.map((h, i): Part => ({geo: cyl(0.036, 0.036, h, 10), color: i % 2 ? '#c99a52' : '#d9ae66', pos: [(0.2 - i * 0.075) * m, 0.12 + h / 2, 0]})),
      ...lens.map((h, i): Part => ({geo: cyl(0.024, 0.024, 0.005, 8), color: WOOD_DARK, pos: [(0.2 - i * 0.075) * m, 0.12 + h + 0.002, 0]})),
      ...[0.2, 0.34].map((y): Part => ({geo: box(0.5, 0.035, 0.085), color: BRASS, mat: 'metal', pos: [0.012 * m, y, 0]})),
      {geo: box(0.03, 0.22, 0.008), color: '#22c55e', pos: [-0.22 * m, 0.14, 0.05], rot: [0, 0, -0.3 * m]},
      {geo: sphere(0.03, 8, 6), color: '#86efac', mat: 'glow', pos: [0.2 * m, 0.86, 0]},
    ],
  };
}

/** Heartstring Harp: a small wooden harp with a curved neck, a pink soundboard, glowing strings and a heart on top. */
export function heartHarp(m: number): WeaponParts {
  const strings = [0.12, 0.2, 0.28, 0.36];
  return {
    parts: [
      {geo: cyl(0.036, 0.04, 0.26, 10), color: LEATHER, pos: [0, -0.02, 0]},
      // Front pillar straight up from the grip, the curved neck over the top, and the soundboard slanting back down.
      {geo: cyl(0.03, 0.036, 0.72, 10), color: WOOD, pos: [0, 0.46, 0]},
      {geo: torus(0.22, 0.032, Math.PI * 0.9), color: WOOD, pos: [0.22 * m, 0.8, 0], rot: [0, m > 0 ? 0 : Math.PI, 0.1]},
      {geo: box(0.07, 0.72, 0.06), color: '#f9a8d4', pos: [0.4 * m, 0.42, 0], rot: [0, 0, -0.05 * m]},
      {geo: box(0.03, 0.72, 0.065), color: '#f472b6', pos: [0.42 * m, 0.42, 0], rot: [0, 0, -0.05 * m]},
      {geo: box(0.42, 0.05, 0.06), color: WOOD_DARK, pos: [0.2 * m, 0.08, 0]},
      ...strings.map((x, i): Part => ({geo: cyl(0.006, 0.006, 0.6 + i * 0.05, 4), color: '#fdf2f8', mat: 'glow', pos: [x * m, 0.42 + i * 0.03, 0]})),
      // The heart on top of the pillar.
      ...[-1, 1].map((s): Part => ({geo: sphere(0.06, 12, 8), color: PINK, mat: 'glow', pos: [0.04 * s, 0.9, 0], scale: [1, 1, 0.6]})),
      {geo: box(0.09, 0.09, 0.06), color: PINK, mat: 'glow', pos: [0, 0.85, 0], rot: [0, 0, Math.PI / 4]},
      {geo: torus(0.05, 0.012), color: BRASS_DARK, mat: 'metal', pos: [0, 0.12, 0], rot: [HALF_PI, 0, 0]},
    ],
  };
}
