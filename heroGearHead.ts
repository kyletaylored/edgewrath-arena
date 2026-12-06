/**
 * Tin Foil Crown of Focus, drawn its own way for each class (torso bone,
 * model space). The class files hide whatever headgear the foil replaces.
 */

import {box, cone, cyl, dome, HALF_PI, type Part, ring, sphere, torus, type Vec3} from './crowdShapes';
import {type HeroClassId} from './types';

export const FOIL = '#d4d8de';
export const FOIL_HI = '#eef0f3';
export const FOIL_LO = '#a9b0ba';

/** Little low-poly lumps spread over the top of a dome, so the foil looks scrunched. */
function crinkle(c: Vec3, r: number, n: number, size = 0.06): Part[] {
  return Array.from({length: n}, (_, i) => {
    const up = 0.25 + (0.7 * i) / n;
    const a = i * 2.4;
    const s = Math.sqrt(1 - up * up) * r;
    return {geo: sphere(size, 5, 4), color: i % 2 ? FOIL_HI : FOIL, mat: 'metal', pos: [c[0] + Math.sin(a) * s, c[1] + up * r, c[2] + Math.cos(a) * s]};
  });
}

/** A thin rod from `from` along the XY direction at `tilt` (0 is straight up), with a ball on the end. */
function antenna(from: Vec3, tilt: number, len: number, tip: string): Part[] {
  const d: Vec3 = [-Math.sin(tilt), Math.cos(tilt), 0];
  const at = (k: number): Vec3 => [from[0] + d[0] * k, from[1] + d[1] * k, from[2]];
  return [
    {geo: cyl(0.013, 0.013, len, 6), color: FOIL_LO, mat: 'metal', pos: at(len / 2), rot: [0, 0, tilt]},
    {geo: torus(0.028, 0.009), color: FOIL, mat: 'metal', pos: at(len * 0.35), rot: [HALF_PI, 0, tilt]},
    {geo: torus(0.028, 0.009), color: FOIL, mat: 'metal', pos: at(len * 0.6), rot: [HALF_PI, 0, tilt]},
    {geo: sphere(0.045, 10, 8), color: tip, mat: 'glow', pos: at(len + 0.03)},
  ];
}

/** Barbarian: the horned helm wrapped in scrunched foil, with a foil ball on top. */
function barbarianCrown(): Part[] {
  return [
    {geo: dome(0.31), color: FOIL, mat: 'metal', pos: [0, 1.84, 0]},
    ...crinkle([0, 1.84, 0], 0.3, 9),
    {geo: torus(0.305, 0.04), color: FOIL_LO, mat: 'metal', pos: [0, 1.85, 0], rot: [HALF_PI, 0, 0]},
    {geo: box(0.06, 0.16, 0.04), color: FOIL, mat: 'metal', pos: [0, 1.79, -0.31]},
    {geo: torus(0.18, 0.065, Math.PI * 0.6), color: FOIL_HI, mat: 'metal', pos: [0.31, 2.05, 0], rot: [0, 0, -HALF_PI]},
    {geo: torus(0.18, 0.065, Math.PI * 0.6), color: FOIL_HI, mat: 'metal', pos: [-0.31, 2.05, 0], rot: [0, 0, Math.PI * 0.95]},
    {geo: sphere(0.1, 6, 5), color: FOIL_HI, mat: 'metal', pos: [0, 2.17, 0]},
  ];
}

/** Wizard: a foil band round the hat with two springy antennas. */
function wizardCrown(): Part[] {
  return [
    {geo: cyl(0.285, 0.325, 0.13, 18), color: FOIL, mat: 'metal', pos: [0, 1.985, 0]},
    ...ring(8, 0.3, (x, z): Part => ({geo: sphere(0.035, 5, 4), color: FOIL_HI, mat: 'metal', pos: [x, 1.99, z]})),
    ...antenna([-0.2, 2.03, -0.06], 0.35, 0.36, '#7dd3fc'),
    ...antenna([0.2, 2.03, -0.06], -0.35, 0.36, '#7dd3fc'),
  ];
}

/** Paladin: a spiky foil halo standing behind the great helm. */
function paladinCrown(): Part[] {
  const c: Vec3 = [0, 1.98, 0.34];
  return [
    {geo: torus(0.36, 0.035), color: FOIL, mat: 'metal', pos: c},
    {geo: torus(0.3, 0.016), color: '#fde68a', mat: 'glow', pos: c},
    ...ring(12, 0.44, (x, y): Part => ({
      geo: cone(0.035, 0.12, 4),
      color: FOIL_HI,
      mat: 'metal',
      pos: [x, c[1] + y, c[2]],
      rot: [0, 0, -Math.atan2(x, y)],
    })),
  ];
}

/** Rogue: the hood itself in crinkly foil, with a ball on its point. */
function rogueCrown(): Part[] {
  return [
    {geo: sphere(0.335, 9, 7), color: FOIL, mat: 'metal', pos: [0, 1.78, 0.09]},
    {geo: torus(0.25, 0.065), color: FOIL_HI, mat: 'metal', pos: [0, 1.77, -0.19], scale: [0.95, 1.1, 1]},
    {geo: cone(0.17, 0.32, 7), color: FOIL, mat: 'metal', pos: [0, 2.04, 0.16], rot: [0.55, 0, 0]},
    {geo: sphere(0.05, 6, 5), color: FOIL_HI, mat: 'metal', pos: [0, 2.18, 0.245]},
  ];
}

/** Bard: a foil headband with two floppy jester points, each with a gold bell. */
function bardCrown(): Part[] {
  const parts: Part[] = [
    {geo: torus(0.275, 0.04), color: FOIL, mat: 'metal', pos: [0, 1.9, 0], rot: [HALF_PI, 0, 0]},
    {geo: sphere(0.05, 6, 4), color: FOIL_HI, mat: 'metal', pos: [0, 1.92, -0.27]},
  ];
  for (const s of [-1, 1]) {
    parts.push(
      {geo: cone(0.085, 0.34, 7), color: s < 0 ? FOIL : FOIL_HI, mat: 'metal', pos: [s * 0.36, 2.0, 0.02], rot: [0, 0, -s * 1.1]},
      {geo: sphere(0.055, 10, 8), color: '#fbbf24', mat: 'metal', pos: [s * 0.53, 2.03, 0.02]},
      {geo: box(0.05, 0.012, 0.012), color: '#6b4a12', pos: [s * 0.53, 2.0, -0.02]},
    );
  }
  return parts;
}

/** Monk: the topknot wrapped in foil, a thin foil circlet and a little spike on top. */
function monkCrown(): Part[] {
  return [
    {geo: sphere(0.108, 7, 5), color: FOIL, mat: 'metal', pos: [0, 2.08, 0.04]},
    {geo: torus(0.07, 0.03), color: FOIL_HI, mat: 'metal', pos: [0, 2.0, 0.04], rot: [HALF_PI, 0, 0]},
    {geo: torus(0.25, 0.022), color: FOIL, mat: 'metal', pos: [0, 1.87, -0.01], rot: [HALF_PI, 0, 0], scale: [1, 0.95, 1]},
    {geo: sphere(0.035, 6, 4), color: '#7dd3fc', mat: 'glow', pos: [0, 1.88, -0.25]},
    {geo: cone(0.025, 0.16, 5), color: FOIL_HI, mat: 'metal', pos: [0, 2.25, 0.04]},
  ];
}

export const CROWNS: Record<HeroClassId, () => Part[]> = {
  barbarian: barbarianCrown,
  wizard: wizardCrown,
  paladin: paladinCrown,
  rogue: rogueCrown,
  bard: bardCrown,
  monk: monkCrown,
};
