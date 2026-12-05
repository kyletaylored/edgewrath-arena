/**
 * Sir Bumbles body plan (assets/characters/ally_sir_bumbles.png): a short,
 * round squire in plate with an oversized bucket helm and a blue tabard, or
 * the gold and white Golden Squire look once the squire upgrade is owned.
 * Same bones as the hero rig (see heroParts.ts), with joints scaled down to
 * his size: shoulders at (±0.36, 0.9, 0), hips at (±0.14, 0.45, 0), facing
 * -Z, feet at y = 0. He carries his own sword and round shield.
 */

import * as THREE from 'three';
import {box, capsule, cone, cyl, dome, HALF_PI, type Part, sphere, torus, type Vec3} from './crowdShapes';
import {type HeroBone, type HeroParts, PARENT} from './heroParts';

/** Model-space joint positions. Each bone's group sits at its pivot minus its parent's. */
export const ALLY_PIVOTS: Record<HeroBone, Vec3> = {
  root: [0, 0, 0],
  torso: [0, 0.55, 0],
  leftArm: [-0.36, 0.9, 0],
  rightArm: [0.36, 0.9, 0],
  leftForearm: [-0.37, 0.67, 0],
  rightForearm: [0.37, 0.67, 0],
  leftLeg: [-0.14, 0.45, 0],
  rightLeg: [0.14, 0.45, 0],
  leftShin: [-0.14, 0.25, 0],
  rightShin: [0.14, 0.25, 0],
};

/** Position of a bone's group inside its parent's group. */
export function allyOffset(bone: Exclude<HeroBone, 'root'>): Vec3 {
  const a = ALLY_PIVOTS[bone];
  const b = ALLY_PIVOTS[PARENT[bone]];
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

/** The sword hangs forward and down from the fist at rest, so the overhead wind-up lifts it up and back. */
const SWORD_DIR: Vec3 = [0, -0.64, -0.77];
const SWORD_TILT = Math.atan2(SWORD_DIR[2], SWORD_DIR[1]);
/** The shield faces out to the left and a little forward. */
const SHIELD_DIR: Vec3 = [-0.8, 0, -0.6];

const along = (from: Vec3, dir: Vec3, d: number): Vec3 => [from[0] + dir[0] * d, from[1] + dir[1] * d, from[2] + dir[2] * d];

/** Front arc of a cylinder (a wedge, so it reads as solid plate), `width` radians wide. */
function frontArc(r: number, h: number, width: number) {
  return new THREE.CylinderGeometry(r, r, h, 16, 1, false, Math.PI - width / 2, width);
}

/** Front panel of a sphere of radius `r`, `width` radians wide, from polar angle t0 to t1 (0 is the top). */
function frontPatch(r: number, width: number, t0: number, t1: number) {
  return new THREE.SphereGeometry(r, 12, 10, Math.PI * 1.5 - width / 2, width, t0, t1 - t0);
}

export function allyParts(golden: boolean): HeroParts {
  const plate = golden ? '#f2c230' : '#9aa1ab';
  const plateDark = golden ? '#d9a514' : '#80878f';
  const trim = golden ? '#f8fafc' : plateDark;
  const tabard = golden ? '#f7cf2e' : '#1f6fb2';
  const tabardEdge = golden ? '#f8fafc' : '#1a5e97';
  const leather = '#7a4a2a';
  const skin = '#f2c29b';

  // Hips: armored skirt plus the tabard's lower flap, which flares out a little at the hem.
  const root: Part[] = [
    {geo: cyl(0.26, 0.3, 0.2, 18), color: plate, mat: 'metal', pos: [0, 0.5, 0], scale: [1, 1, 0.88]},
    {geo: box(0.3, 0.32, 0.035), color: tabard, pos: [0, 0.44, -0.292], rot: [0.14, 0, 0]},
  ];
  if (golden) {
    root.push(
      {geo: box(0.035, 0.32, 0.04), color: trim, pos: [-0.165, 0.44, -0.292], rot: [0.14, 0, 0]},
      {geo: box(0.035, 0.32, 0.04), color: trim, pos: [0.165, 0.44, -0.292], rot: [0.14, 0, 0]},
      {geo: box(0.36, 0.035, 0.04), color: trim, pos: [0, 0.29, -0.314], rot: [0.14, 0, 0]},
    );
  }

  const torso: Part[] = [
    // Round chest plate with the tabard hugging its front, a raised collar and the belt.
    {geo: sphere(0.3, 20, 16), color: plate, mat: 'metal', pos: [0, 0.72, 0], scale: [1.12, 0.95, 0.9]},
    {geo: frontPatch(0.3, 1.2, 0.55, 2.2), color: tabard, pos: [0, 0.72, 0], scale: [1.14, 0.97, 0.94]},
    {geo: cyl(0.19, 0.27, 0.1, 18), color: plateDark, mat: 'metal', pos: [0, 0.99, 0], scale: [1, 1, 0.9]},
    {geo: torus(0.3, 0.042), color: leather, pos: [0, 0.585, 0], rot: [HALF_PI, 0, 0], scale: [1.04, 0.86, 1]},
    {geo: box(0.09, 0.07, 0.04), color: '#c8962e', mat: 'metal', pos: [0, 0.585, -0.27]},
  ];
  if (golden) {
    // White edging round the tabard: a slightly bigger panel just behind it.
    torso.push({geo: frontPatch(0.3, 1.42, 0.46, 2.3), color: tabardEdge, pos: [0, 0.72, 0], scale: [1.13, 0.965, 0.93]});
  } else {
    // Little shield crest on the chest.
    torso.push(
      {geo: sphere(0.06, 12, 10), color: tabardEdge, pos: [0, 0.82, -0.262], rot: [-0.25, 0, 0], scale: [1, 1.2, 0.25]},
    );
  }

  // Oversized bucket helm with a slot showing his worried eyes, a jutting visor brim and a faceplate.
  torso.push(
    {geo: cyl(0.3, 0.28, 0.5, 22), color: plate, mat: 'metal', pos: [0, 1.27, 0], scale: [1, 1, 0.95]},
    {geo: dome(0.3), color: plate, mat: 'metal', pos: [0, 1.515, 0], scale: [1, 0.22, 0.95]},
    {geo: frontArc(0.3, 0.15, 1.3), color: skin, pos: [0, 1.28, 0], scale: [1, 1, 0.95]},
    {geo: frontArc(0.335, 0.12, 2.3), color: plate, mat: 'metal', pos: [0, 1.41, -0.005], rot: [-0.1, 0, 0], scale: [1, 1, 0.95]},
    {geo: frontArc(0.33, 0.17, 2.2), color: plate, mat: 'metal', pos: [0, 1.125, 0], scale: [1, 1, 0.95]},
    {geo: frontArc(0.333, 0.02, 2.2), color: plateDark, mat: 'metal', pos: [0, 1.2, 0], scale: [1, 1, 0.95]},
    {geo: sphere(0.045, 10, 8), color: plateDark, mat: 'metal', pos: [-0.3, 1.3, 0.02]},
    {geo: sphere(0.045, 10, 8), color: plateDark, mat: 'metal', pos: [0.3, 1.3, 0.02]},
    // Big round eyes with dark pupils and a little shine, brows worried.
    {geo: sphere(0.047, 12, 10), color: '#ffffff', pos: [-0.078, 1.285, -0.295], scale: [1, 1.05, 0.5]},
    {geo: sphere(0.047, 12, 10), color: '#ffffff', pos: [0.078, 1.285, -0.295], scale: [1, 1.05, 0.5]},
    {geo: sphere(0.027, 10, 8), color: '#1f140c', pos: [-0.074, 1.28, -0.315]},
    {geo: sphere(0.027, 10, 8), color: '#1f140c', pos: [0.074, 1.28, -0.315]},
    {geo: sphere(0.008, 6, 4), color: '#ffffff', pos: [-0.066, 1.29, -0.341]},
    {geo: sphere(0.008, 6, 4), color: '#ffffff', pos: [0.082, 1.29, -0.341]},
    {geo: capsule(0.012, 0.05), color: '#3b2416', pos: [-0.08, 1.338, -0.3], rot: [0, 0, HALF_PI + 0.22]},
    {geo: capsule(0.012, 0.05), color: '#3b2416', pos: [0.08, 1.338, -0.3], rot: [0, 0, HALF_PI - 0.22]},
  );
  if (golden) {
    // Gold knob with a white plume.
    torso.push(
      {geo: cyl(0.05, 0.06, 0.06, 10), color: plateDark, mat: 'metal', pos: [0, 1.57, 0]},
      {geo: sphere(0.06, 10, 8), color: '#ffffff', pos: [0, 1.66, 0.02], rot: [0.3, 0, 0], scale: [0.8, 1.6, 0.8]},
      {geo: sphere(0.05, 10, 8), color: '#f1f5f9', pos: [-0.04, 1.64, 0.06], rot: [0.6, 0, 0.4], scale: [0.7, 1.5, 0.7]},
      {geo: sphere(0.05, 10, 8), color: '#f1f5f9', pos: [0.04, 1.64, 0.06], rot: [0.6, 0, -0.4], scale: [0.7, 1.5, 0.7]},
    );
  }

  const [leftArm, leftForearm] = allyArm(-1, plate, plateDark, trim, golden);
  const [rightArm, rightForearm] = allyArm(1, plate, plateDark, trim, golden);

  // Sword in the right fist: brown grip, crossguard, blade and pommel.
  const fist: Vec3 = [0.38, 0.46, -0.01];
  const steel = golden ? '#f5d76e' : '#c9ced6';
  const guard = golden ? plateDark : '#8a9099';
  const tilt: Vec3 = [SWORD_TILT, 0, 0];
  rightForearm.push(
    {geo: cyl(0.026, 0.026, 0.16, 8), color: leather, pos: fist, rot: tilt},
    {geo: sphere(0.04, 10, 8), color: guard, mat: 'metal', pos: along(fist, SWORD_DIR, -0.1)},
    {geo: box(0.22, 0.035, 0.05), color: guard, mat: 'metal', pos: along(fist, SWORD_DIR, 0.09), rot: tilt},
    {geo: box(0.065, 0.46, 0.022), color: steel, mat: 'metal', pos: along(fist, SWORD_DIR, 0.34), rot: tilt},
    {geo: cone(0.046, 0.09, 4), color: steel, mat: 'metal', pos: along(fist, SWORD_DIR, 0.61), rot: tilt, scale: [1, 1, 0.33]},
  );

  // Round shield strapped to the left forearm: bulged face, rim and boss.
  const centre: Vec3 = [-0.49, 0.55, -0.03];
  const face: Vec3 = [0, Math.atan2(SHIELD_DIR[2], -SHIELD_DIR[0]), HALF_PI];
  leftForearm.push(
    {geo: cyl(0.22, 0.22, 0.04, 24), color: plateDark, mat: 'metal', pos: centre, rot: face},
    {geo: dome(0.22), color: plate, mat: 'metal', pos: along(centre, SHIELD_DIR, 0.02), rot: face, scale: [1, 0.3, 1]},
    {geo: torus(0.22, 0.03), color: golden ? trim : '#b8bec6', mat: 'metal', pos: along(centre, SHIELD_DIR, 0.02), rot: [0, Math.atan2(SHIELD_DIR[0], SHIELD_DIR[2]), 0]},
    {geo: sphere(0.065, 12, 10), color: plateDark, mat: 'metal', pos: along(centre, SHIELD_DIR, 0.09)},
  );

  const [leftLeg, leftShin] = allyLeg(-0.14, plate, plateDark, trim, golden);
  const [rightLeg, rightShin] = allyLeg(0.14, plate, plateDark, trim, golden);
  return {root, torso, leftArm, rightArm, leftForearm, rightForearm, leftLeg, rightLeg, leftShin, rightShin};
}

/** Plated arm with a big round pauldron and a mitten gauntlet, as [upper arm, forearm]; `side` is -1 for left. */
function allyArm(side: number, plate: string, dark: string, trim: string, golden: boolean): [Part[], Part[]] {
  const x = 0.38 * side;
  const upper: Part[] = [
    {geo: sphere(0.165, 16, 12), color: plate, mat: 'metal', pos: [x + 0.02 * side, 0.93, 0], scale: [1.05, 0.85, 1]},
    {geo: capsule(0.085, 0.12), color: dark, mat: 'metal', pos: [x, 0.77, 0]},
  ];
  const fore: Part[] = [
    {geo: sphere(0.09, 12, 10), color: dark, mat: 'metal', pos: [x - 0.01 * side, 0.67, 0]},
    {geo: cyl(0.095, 0.115, 0.17, 14), color: plate, mat: 'metal', pos: [x, 0.57, 0]},
    {geo: sphere(0.1, 14, 10), color: plate, mat: 'metal', pos: [x, 0.46, -0.01], scale: [1, 1.1, 1.1]},
  ];
  if (golden) {
    upper.push({geo: torus(0.15, 0.024), color: trim, pos: [x + 0.02 * side, 0.88, 0], rot: [HALF_PI, 0, 0], scale: [1.05, 1, 1]});
    fore.push({geo: torus(0.112, 0.022), color: trim, pos: [x, 0.65, 0], rot: [HALF_PI, 0, 0]});
  }
  return [upper, fore];
}

/** Short plated leg with a round knee cop and a chunky boot, as [thigh, shin]. */
function allyLeg(x: number, plate: string, dark: string, trim: string, golden: boolean): [Part[], Part[]] {
  const thigh: Part[] = [{geo: capsule(0.105, 0.1), color: dark, mat: 'metal', pos: [x, 0.36, 0]}];
  const shin: Part[] = [
    {geo: sphere(0.11, 14, 10), color: plate, mat: 'metal', pos: [x, 0.25, -0.01]},
    {geo: cyl(0.12, 0.13, 0.16, 16), color: plate, mat: 'metal', pos: [x, 0.13, 0]},
    {geo: sphere(0.13, 16, 12), color: plate, mat: 'metal', pos: [x, 0.06, -0.05], scale: [1, 0.55, 1.4]},
  ];
  if (golden) shin.push({geo: torus(0.123, 0.022), color: trim, pos: [x, 0.2, 0], rot: [HALF_PI, 0, 0]});
  return [thigh, shin];
}
