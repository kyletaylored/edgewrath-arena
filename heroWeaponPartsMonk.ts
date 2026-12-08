/**
 * Hero weapon parts for the Monk's armory weapons: the whirlwind bo, the
 * rope dart and the lotus palm. Same frame as heroWeaponParts.ts: the grip is
 * at the origin and long pieces run up +Y with flat faces on ±Z.
 */

import {capsule, cone, cyl, HALF_PI, type Part, ring, sphere, torus} from './crowdShapes';
import {BRASS, STEEL, STEEL_LIGHT, type WeaponParts, WOOD} from './heroWeaponParts';

const RED = '#b91c1c';

/** Whirlwind Bo: a long wooden staff held in the middle, red wraps at the grip and near each end, brass caps. */
export function boStaff(): WeaponParts {
  const half = 0.92;
  return {
    parts: [
      {geo: cyl(0.04, 0.04, half * 2, 10), color: WOOD, pos: [0, 0, 0]},
      {geo: cyl(0.048, 0.048, 0.26, 10), color: RED, pos: [0, 0, 0]},
      ...[-1, 1].flatMap((s): Part[] => [
        {geo: cyl(0.046, 0.046, 0.12, 10), color: RED, pos: [0, (half - 0.22) * s, 0]},
        {geo: cyl(0.05, 0.05, 0.06, 12), color: BRASS, mat: 'metal', pos: [0, (half - 0.02) * s, 0]},
        {geo: sphere(0.045, 10, 8), color: BRASS, mat: 'metal', pos: [0, (half + 0.02) * s, 0]},
      ]),
      ...[-0.1, 0.1].map((y): Part => ({geo: torus(0.05, 0.01), color: '#fde047', mat: 'metal', pos: [0, y, 0], rot: [HALF_PI, 0, 0]})),
    ],
  };
}

/** Rope Dart: a coil of rope in the fist, a steel dart pointing up on a short length of rope, and a red tassel. */
export function ropeDart(m: number): WeaponParts {
  const tip = 0.62;
  return {
    parts: [
      ...[-0.05, 0, 0.05].map((y, i): Part => ({geo: torus(0.075 - i * 0.008, 0.02), color: i % 2 ? '#d6b98a' : '#c9a66b', pos: [0, y, 0], rot: [HALF_PI, 0, 0]})),
      {geo: capsule(0.03, 0.08), color: '#8b5a2b', pos: [0, 0.02, 0]},
      // Rope rising from the coil in a gentle S to the dart.
      {geo: cyl(0.012, 0.012, 0.24, 6), color: '#c9a66b', pos: [0.03 * m, 0.2, 0], rot: [0, 0, -0.25 * m]},
      {geo: cyl(0.012, 0.012, 0.22, 6), color: '#c9a66b', pos: [0.03 * m, 0.41, 0], rot: [0, 0, 0.25 * m]},
      {geo: torus(0.03, 0.01), color: BRASS, mat: 'metal', pos: [0, tip - 0.1, 0]},
      {geo: cyl(0.03, 0.04, 0.08, 4), color: STEEL, mat: 'metal', pos: [0, tip - 0.04, 0]},
      {geo: cone(0.05, 0.26, 4), color: STEEL_LIGHT, mat: 'metal', pos: [0, tip + 0.13, 0], scale: [1, 1, 0.45]},
      // Tassel hanging off the dart's ring.
      ...[-1, 0, 1].map((s): Part => ({geo: capsule(0.014, 0.1), color: RED, pos: [0.025 * s - 0.03 * m, tip - 0.2, 0.02], rot: [0, 0, 0.15 * s]})),
    ],
  };
}

/** Lotus Palm: a wrapped grip with a brass cup, and a glowing pink lotus with a golden chi core turning above it. */
export function lotusPalm(): WeaponParts {
  return {
    parts: [
      {geo: capsule(0.035, 0.1), color: '#7c2d12', pos: [0, 0.02, 0]},
      {geo: cyl(0.1, 0.04, 0.1, 12), color: BRASS, mat: 'metal', pos: [0, 0.14, 0]},
    ],
    spin: [
      ...ring(8, 0.2, (x, z): Part => ({geo: sphere(0.13, 10, 8), color: '#f9a8d4', pos: [x, 0, z], rot: [0, Math.atan2(x, z), 0], scale: [0.55, 0.35, 1]})),
      ...ring(6, 0.12, (x, z): Part => ({geo: sphere(0.1, 10, 8), color: '#fbcfe8', pos: [x, 0.07, z], rot: [-0.6, Math.atan2(x, z), 0], scale: [0.6, 0.4, 1]}), 0.5),
      {geo: sphere(0.09, 12, 8), color: '#fde047', mat: 'glow', pos: [0, 0.12, 0]},
      {geo: torus(0.28, 0.014), color: '#fde047', mat: 'glow', rot: [HALF_PI, 0, 0]},
    ],
  };
}
