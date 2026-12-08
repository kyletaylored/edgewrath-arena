/**
 * Hero weapon parts for the Paladin's armory weapons: the dawn lance, the
 * judgement hammer and the sanctus bell. Same frame as heroWeaponParts.ts:
 * the grip is at the origin and long pieces run up +Y with flat faces on ±Z.
 */

import {box, cone, cyl, HALF_PI, type Part, ring, sphere, torus} from './crowdShapes';
import {LEATHER, STEEL, STEEL_LIGHT, type WeaponParts, WOOD, WOOD_DARK} from './heroWeaponParts';

const GOLD = '#f5c21b';
const BLUE = '#1d4ed8';

/** Dawn Lance: a long white-and-gold shaft held near the back, a cone guard over the hand, a steel point and a blue pennant with a sun. */
export function dawnLance(m: number): WeaponParts {
  return {
    parts: [
      {geo: cyl(0.04, 0.045, 0.5, 10), color: '#f1f5f9', pos: [0, -0.16, 0]},
      {geo: cyl(0.048, 0.048, 0.22, 10), color: LEATHER, pos: [0, 0.0, 0]},
      {geo: sphere(0.055, 10, 8), color: GOLD, mat: 'metal', pos: [0, -0.42, 0]},
      // Guard: a gold cone flaring back over the fist.
      {geo: cyl(0.04, 0.16, 0.22, 14), color: GOLD, mat: 'metal', pos: [0, 0.22, 0]},
      {geo: torus(0.16, 0.016), color: '#fde68a', mat: 'metal', pos: [0, 0.11, 0], rot: [HALF_PI, 0, 0]},
      {geo: cyl(0.032, 0.04, 1.1, 10), color: '#f1f5f9', pos: [0, 0.88, 0]},
      ...[0.5, 0.9, 1.3].map((y): Part => ({geo: cyl(0.04, 0.04, 0.04, 10), color: GOLD, mat: 'metal', pos: [0, y, 0]})),
      {geo: cone(0.06, 0.32, 4), color: STEEL_LIGHT, mat: 'metal', pos: [0, 1.58, 0], scale: [1, 1, 0.4]},
      {geo: box(0.16, 0.03, 0.04), color: STEEL, mat: 'metal', pos: [0, 1.42, 0]},
      // Pennant streaming back from under the point.
      {geo: box(0.26, 0.16, 0.008), color: BLUE, pos: [-0.14 * m, 1.3, 0]},
      {geo: cone(0.08, 0.14, 3), color: BLUE, pos: [-0.33 * m, 1.3, 0], rot: [0, 0, HALF_PI * m], scale: [1, 1, 0.06]},
      {geo: cyl(0.045, 0.045, 0.012, 10), color: '#fde047', mat: 'glow', pos: [-0.14 * m, 1.3, 0.008], rot: [HALF_PI, 0, 0]},
    ],
  };
}

/** Judgement Hammer: a short haft, a gold hammer head with blue faces and a glowing sun on each side. */
export function judgementHammer(): WeaponParts {
  const head = 0.6;
  return {
    parts: [
      {geo: cyl(0.036, 0.042, 0.82, 10), color: WOOD, pos: [0, 0.16, 0]},
      {geo: cyl(0.046, 0.046, 0.24, 10), color: LEATHER, pos: [0, -0.06, 0]},
      {geo: sphere(0.055, 10, 8), color: GOLD, mat: 'metal', pos: [0, -0.24, 0]},
      {geo: box(0.46, 0.22, 0.22), color: GOLD, mat: 'metal', pos: [0, head, 0]},
      ...[-1, 1].flatMap((s): Part[] => [
        {geo: box(0.05, 0.25, 0.25), color: BLUE, pos: [0.25 * s, head, 0]},
        {geo: box(0.02, 0.18, 0.18), color: '#fde68a', mat: 'metal', pos: [0.28 * s, head, 0]},
      ]),
      ...[-1, 1].flatMap((z): Part[] => [
        {geo: sphere(0.05, 10, 8), color: '#fff6c2', mat: 'glow', pos: [0, head, 0.11 * z], scale: [1, 1, 0.4]},
        ...ring(6, 0.075, (x, y): Part => ({geo: cone(0.018, 0.05, 4), color: '#fde047', mat: 'glow', pos: [x, head + y, 0.112 * z], rot: [0, 0, -Math.atan2(x, y)], scale: [1, 1, 0.3]})),
      ]),
      {geo: cone(0.05, 0.12, 6), color: GOLD, mat: 'metal', pos: [0, head + 0.17, 0]},
      {geo: cyl(0.06, 0.05, 0.06, 12), color: GOLD, mat: 'metal', pos: [0, head - 0.14, 0]},
    ],
  };
}

/** Sanctus Bell: a wooden handle on top, a bronze bell hanging under the fist, a gold rim, a glowing clapper and a ribbon. */
export function sanctusBell(m: number): WeaponParts {
  return {
    parts: [
      {geo: cyl(0.036, 0.042, 0.24, 10), color: WOOD, pos: [0, 0.04, 0]},
      {geo: sphere(0.05, 10, 8), color: WOOD_DARK, pos: [0, 0.18, 0]},
      {geo: cyl(0.05, 0.05, 0.04, 12), color: GOLD, mat: 'metal', pos: [0, -0.1, 0]},
      // Bell: a domed shoulder and a flared skirt, mouth facing down.
      {geo: sphere(0.1, 16, 10), color: '#d9a53a', mat: 'metal', pos: [0, -0.19, 0], scale: [1, 0.8, 1]},
      {geo: cyl(0.1, 0.2, 0.24, 20), color: '#d9a53a', mat: 'metal', pos: [0, -0.32, 0]},
      {geo: torus(0.2, 0.024), color: GOLD, mat: 'metal', pos: [0, -0.44, 0], rot: [HALF_PI, 0, 0]},
      {geo: cyl(0.17, 0.17, 0.01, 18), color: '#4a3520', pos: [0, -0.445, 0]},
      {geo: sphere(0.05, 10, 8), color: '#fef9c3', mat: 'glow', pos: [0, -0.43, 0]},
      {geo: torus(0.1, 0.012), color: '#fef08a', mat: 'glow', pos: [0, -0.26, 0], rot: [HALF_PI, 0, 0]},
      {geo: box(0.03, 0.2, 0.008), color: BLUE, pos: [0.06 * m, 0.0, 0.05], rot: [0, 0, 0.3 * m]},
    ],
  };
}
