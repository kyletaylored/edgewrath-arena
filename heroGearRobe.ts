/**
 * Cozy Bathrobe of Doom, drawn its own way for each class (per bone, model
 * space). The class files recolour the pieces the robe covers and hide the
 * ones it replaces.
 */

import {box, capsule, cone, cyl, HALF_PI, type Part, ring, sphere, torus} from './crowdShapes';
import {type HeroParts} from './heroParts';
import {type HeroClassId} from './types';

export const ROBE = '#f9c6d9';
export const FLUFF = '#fbd5e3';
const SASH = '#c084fc';

/** A sash round the waist with a knot at `knotX` on the front. */
const sash = (r: number, y: number, knotX: number): Part[] => [
  {geo: torus(r, 0.045), color: SASH, pos: [0, y, 0], rot: [HALF_PI, 0, 0]},
  {geo: sphere(0.062, 10, 8), color: SASH, pos: [knotX, y, -r]},
  {geo: capsule(0.025, 0.12), color: SASH, pos: [knotX - 0.02, y - 0.1, -r - 0.01], rot: [0, 0, 0.2]},
  {geo: capsule(0.025, 0.1), color: SASH, pos: [knotX + 0.03, y - 0.09, -r - 0.01], rot: [0, 0, -0.3]},
];

/** A fluffy rim round the bottom of a skirt. */
const hem = (r: number, y: number): Part => ({geo: torus(r, 0.04), color: FLUFF, pos: [0, y, 0], rot: [HALF_PI, 0, 0]});

const ROBES: Record<HeroClassId, () => Partial<HeroParts>> = {
  // A short leopard-spotted robe worn sleeveless, with a fluffy mantle in place of the fur.
  barbarian: () => ({
    root: [
      {geo: cyl(0.32, 0.36, 0.3, 18), color: ROBE, pos: [0, 0.7, 0]},
      hem(0.36, 0.55),
      ...ring(9, 0.35, (x, z): Part => ({geo: sphere(0.045, 8, 6), color: '#ec4899', pos: [x, 0.64, z], scale: [1, 0.8, 1]})),
      ...ring(9, 0.33, (x, z): Part => ({geo: sphere(0.04, 8, 6), color: '#ec4899', pos: [x, 0.77, z], scale: [1, 0.8, 1]}), 0.35, Math.PI * 2 + 0.35),
      ...sash(0.31, 0.88, -0.13),
    ],
    torso: [
      ...ring(14, 0.27, (x, z): Part => ({geo: sphere(0.1, 12, 10), color: FLUFF, pos: [x, 1.44 + Math.abs(x) * 0.12, z]})),
      {geo: sphere(0.16, 14, 10), color: FLUFF, pos: [-0.32, 1.45, 0.02]},
      {geo: sphere(0.16, 14, 10), color: FLUFF, pos: [0.32, 1.45, 0.02]},
      {geo: capsule(0.04, 0.5), color: FLUFF, pos: [-0.07, 1.15, -0.27], rot: [0, 0, -0.3], scale: [1, 1, 0.5]},
      {geo: capsule(0.04, 0.5), color: FLUFF, pos: [0.07, 1.15, -0.27], rot: [0, 0, 0.3], scale: [1, 1, 0.5]},
    ],
  }),
  // The coat turned into a starry pink robe, with a big fluffy collar, a hood down the back and fluffy cuffs.
  wizard: () => ({
    torso: [
      {geo: torus(0.2, 0.07), color: FLUFF, pos: [0, 1.45, -0.01], rot: [HALF_PI + 0.15, 0, 0]},
      {geo: sphere(0.2, 14, 10), color: ROBE, pos: [0, 1.38, 0.27], scale: [1.1, 0.8, 0.7]},
      {geo: torus(0.14, 0.04), color: FLUFF, pos: [0, 1.42, 0.33], rot: [0.4, 0, 0]},
    ],
    leftForearm: [{geo: torus(0.15, 0.05), color: FLUFF, pos: [-0.4, 0.83, 0], rot: [HALF_PI, 0, 0]}],
    rightForearm: [{geo: torus(0.15, 0.05), color: FLUFF, pos: [0.4, 0.83, 0], rot: [HALF_PI, 0, 0]}],
  }),
  // Worn over the plate: a pink cape with a fluffy collar, a pink tabard and a sash.
  paladin: () => ({
    root: [
      {geo: box(0.31, 0.3, 0.025), color: FLUFF, pos: [0, 0.66, -0.305]},
      {geo: box(0.22, 0.22, 0.025), color: FLUFF, pos: [0, 0.51, -0.305], rot: [0, 0, Math.PI / 4]},
      {geo: box(0.25, 0.28, 0.03), color: ROBE, pos: [0, 0.67, -0.32]},
      {geo: box(0.177, 0.177, 0.03), color: ROBE, pos: [0, 0.53, -0.32], rot: [0, 0, Math.PI / 4]},
      ...sash(0.335, 0.85, 0.13),
    ],
    torso: [
      {geo: box(0.64, 1.0, 0.04), color: ROBE, pos: [0, 1.0, 0.34], rot: [-0.1, 0, 0]},
      {geo: capsule(0.05, 0.6), color: FLUFF, pos: [0, 0.5, 0.39], rot: [0, 0, HALF_PI]},
      {geo: torus(0.27, 0.075), color: FLUFF, pos: [0, 1.43, 0], rot: [HALF_PI, 0, 0]},
    ],
  }),
  // A short pink robe under the (pink) hood, with a fluffy hem and a side knot.
  rogue: () => ({
    root: [
      {geo: cyl(0.285, 0.33, 0.24, 18), color: ROBE, pos: [0, 0.66, 0]},
      hem(0.33, 0.54),
      {geo: sphere(0.06, 10, 8), color: SASH, pos: [-0.3, 0.86, -0.06]},
      {geo: capsule(0.025, 0.12), color: SASH, pos: [-0.32, 0.76, -0.07], rot: [0, 0, -0.2]},
    ],
  }),
  // A flared pink robe with fluffy ruffs under the puffed shoulders and a heart-shaped knot.
  bard: () => ({
    root: [
      {geo: cyl(0.3, 0.4, 0.3, 18), color: ROBE, pos: [0, 0.66, 0]},
      hem(0.4, 0.51),
    ],
    torso: [
      {geo: torus(0.3, 0.05), color: SASH, pos: [0, 0.9, 0], rot: [HALF_PI, 0, 0], scale: [1.08, 0.92, 1]},
      {geo: sphere(0.05, 10, 8), color: '#ef4444', pos: [-0.035, 0.91, -0.31], scale: [1, 1, 0.6]},
      {geo: sphere(0.05, 10, 8), color: '#ef4444', pos: [0.035, 0.91, -0.31], scale: [1, 1, 0.6]},
      {geo: cone(0.07, 0.08, 10), color: '#ef4444', pos: [0, 0.86, -0.31], rot: [0, 0, Math.PI], scale: [1, 1, 0.6]},
      {geo: torus(0.2, 0.06), color: FLUFF, pos: [0, 1.49, 0], rot: [HALF_PI, 0, 0]},
    ],
    leftArm: [{geo: torus(0.12, 0.05), color: FLUFF, pos: [-0.39, 1.17, 0], rot: [HALF_PI, 0, 0]}],
    rightArm: [{geo: torus(0.12, 0.05), color: FLUFF, pos: [0.39, 1.17, 0], rot: [HALF_PI, 0, 0]}],
  }),
  // A long one-shoulder robe: a sash from the left shoulder to the right hip and a fluffy drape on the left shoulder.
  monk: () => ({
    root: [
      {geo: cyl(0.33, 0.42, 0.5, 18), color: ROBE, pos: [0, 0.6, 0]},
      hem(0.42, 0.35),
    ],
    torso: [
      {geo: capsule(0.05, 0.62), color: SASH, pos: [0, 1.12, -0.27], rot: [0, 0, 0.75], scale: [1, 1, 0.5]},
      {geo: capsule(0.05, 0.56), color: SASH, pos: [0, 1.1, 0.26], rot: [0, 0, 0.75], scale: [1, 1, 0.5]},
      {geo: sphere(0.17, 14, 10), color: FLUFF, pos: [-0.3, 1.44, 0.01], scale: [1, 0.8, 1]},
    ],
  }),
};

export function robeGear(classId: HeroClassId): Partial<HeroParts> {
  return ROBES[classId]();
}
