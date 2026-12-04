/**
 * Hero rig body plan: the bones, their joint positions, and the shapes for
 * each hero class (plus the four comedy armor overlays), kept apart from the
 * renderer in heroRig.tsx so each file stays small.
 *
 * Joints match the old model so `WeaponMesh3D` sits in the hands unchanged:
 * shoulders at (±0.38, 1.38, 0), hips at (±0.15, 0.72, 0), facing -Z, feet at
 * y = 0. On top of that the rig has a spine (the torso, head and arms twist
 * and lean around the waist), elbows and knees.
 */

import {box, capsule, cone, cyl, dome, HALF_PI, type Part, ring, sphere, torus, type Vec3} from './crowdShapes';
import {type HeroClassId} from './types';

export type HeroBone =
  | 'root'
  | 'torso'
  | 'leftArm'
  | 'rightArm'
  | 'leftForearm'
  | 'rightForearm'
  | 'leftLeg'
  | 'rightLeg'
  | 'leftShin'
  | 'rightShin';

/** Model-space joint positions. Each bone's group sits at its pivot minus its parent's. */
export const PIVOTS: Record<HeroBone, Vec3> = {
  root: [0, 0, 0],
  torso: [0, 0.85, 0],
  leftArm: [-0.38, 1.38, 0],
  rightArm: [0.38, 1.38, 0],
  leftForearm: [-0.39, 1.04, 0],
  rightForearm: [0.39, 1.04, 0],
  leftLeg: [-0.15, 0.72, 0],
  rightLeg: [0.15, 0.72, 0],
  leftShin: [-0.15, 0.4, 0],
  rightShin: [0.15, 0.4, 0],
};

export const PARENT: Record<Exclude<HeroBone, 'root'>, HeroBone> = {
  torso: 'root',
  leftArm: 'torso',
  rightArm: 'torso',
  leftForearm: 'leftArm',
  rightForearm: 'rightArm',
  leftLeg: 'root',
  rightLeg: 'root',
  leftShin: 'leftLeg',
  rightShin: 'rightLeg',
};

/** Position of a bone's group inside its parent's group. */
export function offset(bone: Exclude<HeroBone, 'root'>, from: HeroBone = PARENT[bone]): Vec3 {
  const a = PIVOTS[bone];
  const b = PIVOTS[from];
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

export interface Armor {
  jeans: boolean;
  crown: boolean;
  sandals: boolean;
  robe: boolean;
}

export type HeroParts = Record<HeroBone, Part[]>;

// ============================================================================
// Barbarian (assets/characters/hero_barbarian.png and the armor_* sheets)
// ============================================================================

function barbarianParts(a: Armor): HeroParts {
  const skin = '#f0b083';
  const skinDark = '#d9936a';
  const tunic = '#8b1d1d';
  const fur = '#8e2234';
  const leather = '#7a4a2a';
  const pants = a.jeans ? '#3b6ea5' : '#3d1f12';
  const helm = '#8a7b75';
  const horn = '#8b6b4e';

  // Hips and belt stay with the root; everything above the waist twists with the torso.
  const hips: Part[] = [
    {geo: cyl(0.27, 0.27, 0.16, 16), color: pants, pos: [0, 0.76, 0]},
    {geo: torus(0.3, 0.055), color: a.jeans ? '#6b3a1c' : leather, pos: [0, 0.85, 0], rot: [HALF_PI, 0, 0], scale: [1, 0.85, 1]},
  ];
  const root: Part[] = [
    {geo: capsule(0.3, 0.34), color: a.robe ? '#f9c6d9' : tunic, pos: [0, 1.1, 0], scale: [1.05, 1, 0.85]},
    // Neck and head with ears.
    {geo: cyl(0.11, 0.12, 0.14, 12), color: skin, pos: [0, 1.5, 0]},
    {geo: sphere(0.275, 20, 16), color: skin, pos: [0, 1.74, -0.01], scale: [1, 1.05, 0.95]},
    {geo: sphere(0.06, 10, 8), color: skinDark, pos: [-0.26, 1.72, 0.02]},
    {geo: sphere(0.06, 10, 8), color: skinDark, pos: [0.26, 1.72, 0.02]},
    // Face: big eyes, angry brows, round nose and a toothy grin.
    {geo: sphere(0.058, 12, 10), color: '#ffffff', pos: [-0.088, 1.78, -0.247], scale: [1, 1.15, 0.5]},
    {geo: sphere(0.058, 12, 10), color: '#ffffff', pos: [0.088, 1.78, -0.247], scale: [1, 1.15, 0.5]},
    {geo: sphere(0.03, 10, 8), color: '#1f140c', pos: [-0.085, 1.78, -0.278]},
    {geo: sphere(0.03, 10, 8), color: '#1f140c', pos: [0.085, 1.78, -0.278]},
    {geo: capsule(0.02, 0.08), color: '#4a2510', pos: [-0.09, 1.86, -0.270], rot: [0, 0, HALF_PI + 0.35]},
    {geo: capsule(0.02, 0.08), color: '#4a2510', pos: [0.09, 1.86, -0.270], rot: [0, 0, HALF_PI - 0.35]},
    {geo: sphere(0.05, 12, 10), color: skinDark, pos: [0, 1.71, -0.297], scale: [1.1, 0.9, 0.9]},
    {geo: box(0.22, 0.09, 0.03), color: '#5b1414', pos: [0, 1.62, -0.257]},
    {geo: box(0.2, 0.07, 0.03), color: '#ffffff', pos: [0, 1.62, -0.267]},
    {geo: box(0.2, 0.008, 0.02), color: '#9a8a80', pos: [0, 1.62, -0.285]},
  ];

  if (a.crown) {
    // Tin Foil Crown of Focus replaces the horned helm.
    root.push(
      {geo: cyl(0.27, 0.25, 0.13, 9), color: '#d4d8de', mat: 'metal', pos: [0, 1.9, 0]},
      {geo: torus(0.262, 0.03), color: '#fbbf24', mat: 'metal', pos: [0, 1.85, 0], rot: [HALF_PI, 0, 0]},
      ...ring(7, 0.22, (x, z): Part => ({geo: cone(0.07, 0.17, 4), color: '#e8ebef', mat: 'metal', pos: [x, 2.04, z]})),
    );
  } else {
    // Horned helm: dome, brow band, nose guard, cheek guards and curved horns.
    root.push(
      {geo: dome(0.3), color: helm, mat: 'metal', pos: [0, 1.84, 0]},
      {geo: torus(0.297, 0.035), color: '#77695f', mat: 'metal', pos: [0, 1.85, 0], rot: [HALF_PI, 0, 0]},
      {geo: torus(0.3, 0.018, Math.PI), color: '#77695f', mat: 'metal', pos: [0, 1.84, 0], rot: [0, HALF_PI, 0]},
      {geo: box(0.05, 0.15, 0.035), color: '#77695f', mat: 'metal', pos: [0, 1.8, -0.3]},
      {geo: box(0.05, 0.17, 0.08), color: helm, mat: 'metal', pos: [-0.23, 1.72, -0.15], rot: [0, -0.6, 0]},
      {geo: box(0.05, 0.17, 0.08), color: helm, mat: 'metal', pos: [0.23, 1.72, -0.15], rot: [0, 0.6, 0]},
      {geo: torus(0.17, 0.055, Math.PI * 0.55), color: horn, pos: [0.31, 2.05, 0], rot: [0, 0, -HALF_PI]},
      {geo: torus(0.17, 0.055, Math.PI * 0.55), color: horn, pos: [-0.31, 2.05, 0], rot: [0, 0, Math.PI * 0.95]},
    );
  }

  if (a.robe) {
    // Cozy Bathrobe of Doom: fluffy collar, long skirt and a belt with a knot.
    hips.push(
      {geo: cyl(0.33, 0.37, 0.36, 18), color: '#f9c6d9', pos: [0, 0.68, 0]},
      {geo: torus(0.31, 0.045), color: '#c084fc', pos: [0, 0.92, 0], rot: [HALF_PI, 0, 0]},
      {geo: sphere(0.06, 10, 8), color: '#c084fc', pos: [0.12, 0.92, -0.3]},
    );
    root.push({geo: torus(0.27, 0.08), color: '#fbd5e3', pos: [0, 1.42, 0], rot: [HALF_PI, 0, 0]});
  } else {
    // Red fur collar and crossed leather straps.
    root.push(
      ...ring(14, 0.27, (x, z): Part => ({geo: sphere(0.095, 12, 10), color: fur, pos: [x, 1.44 + Math.abs(x) * 0.12, z]})),
      ...ring(8, 0.2, (x, z): Part => ({geo: sphere(0.08, 10, 8), color: '#7a1c2c', pos: [x * 1.6, 1.5, z]}), 0.4, Math.PI * 2 + 0.4),
      {geo: sphere(0.15, 14, 10), color: fur, pos: [-0.32, 1.45, 0.02]},
      {geo: sphere(0.15, 14, 10), color: fur, pos: [0.32, 1.45, 0.02]},
      {geo: capsule(0.035, 0.56), color: leather, pos: [0, 1.12, -0.262], rot: [0, 0, 0.75], scale: [1, 1, 0.5]},
      {geo: capsule(0.035, 0.56), color: leather, pos: [0, 1.12, -0.262], rot: [0, 0, -0.75], scale: [1, 1, 0.5]},
    );
  }

  // The buckle rides the torso so the hips need no metal mesh (one less draw call); it sits at the waist pivot anyway.
  root.push(
    a.jeans
      ? {geo: torus(0.065, 0.024), color: '#c8962e', mat: 'metal', pos: [0, 0.85, -0.29]}
      : {geo: box(0.16, 0.11, 0.05), color: '#8a8f98', mat: 'metal', pos: [0, 0.85, -0.285]},
  );

  const [leftArm, leftForearm] = heroArm(-1, skin, leather, a.robe);
  const [rightArm, rightForearm] = heroArm(1, skin, leather, a.robe);
  const [leftLeg, leftShin] = heroLeg(-0.15, pants, a);
  const [rightLeg, rightShin] = heroLeg(0.15, pants, a);
  return {root: hips, torso: root, leftArm, rightArm, leftForearm, rightForearm, leftLeg, rightLeg, leftShin, rightShin};
}

/**
 * Bare muscular arm with a leather bracer, as [upper arm, forearm]; `side` is
 * -1 for left, 1 for right.
 */
function heroArm(side: number, skin: string, leather: string, robe: boolean): [Part[], Part[]] {
  const x = 0.38 * side;
  const upper: Part[] = [
    {geo: sphere(0.12, 14, 10), color: robe ? '#f9c6d9' : skin, pos: [x, 1.38, 0]},
    {geo: capsule(0.1, 0.22), color: robe ? '#f9c6d9' : skin, pos: [x + 0.01 * side, 1.17, 0]},
  ];
  const fore: Part[] = [
    // Elbow ball so the joint stays closed when it bends.
    {geo: sphere(0.097, 12, 10), color: skin, pos: [x + 0.012 * side, 1.04, 0]},
    {geo: capsule(0.095, 0.14), color: skin, pos: [x + 0.02 * side, 0.92, 0]},
    {geo: sphere(0.11, 14, 10), color: skin, pos: [x + 0.02 * side, 0.77, -0.01], scale: [1, 1.05, 1.1]},
  ];
  fore.push(
    robe
      ? {geo: torus(0.11, 0.03), color: '#7dd3fc', mat: 'glow', pos: [x + 0.015 * side, 0.99, 0], rot: [HALF_PI, 0, 0]}
      : {geo: cyl(0.118, 0.118, 0.13, 14), color: leather, pos: [x + 0.015 * side, 0.98, 0]},
  );
  return [upper, fore];
}

/** Leg with pants and either big cuffed boots or socks and sandals, as [thigh, shin]. */
function heroLeg(x: number, pants: string, a: Armor): [Part[], Part[]] {
  const thigh: Part[] = [{geo: capsule(0.12, 0.2), color: pants, pos: [x, 0.54, 0]}];
  // Knee ball in the pants colour bridges thigh and boot when the knee bends.
  const parts: Part[] = [{geo: sphere(0.118, 14, 10), color: pants, pos: [x, 0.4, 0]}];
  if (a.sandals) {
    parts.push(
      {geo: cyl(0.115, 0.11, 0.3, 14), color: '#f8fafc', pos: [x, 0.2, 0]},
      {geo: sphere(0.13, 14, 10), color: '#f8fafc', pos: [x, 0.07, -0.06], scale: [1, 0.55, 1.35]},
      {geo: box(0.25, 0.04, 0.4), color: '#6b4423', pos: [x, 0.02, -0.06]},
      {geo: box(0.27, 0.03, 0.05), color: '#3b2416', pos: [x, 0.1, -0.13]},
      {geo: box(0.25, 0.03, 0.05), color: '#3b2416', pos: [x, 0.09, 0.05]},
    );
  } else {
    const boot = '#e23b3b';
    parts.push(
      {geo: cyl(0.14, 0.14, 0.26, 16), color: boot, pos: [x, 0.2, 0]},
      {geo: torus(0.14, 0.045), color: a.jeans ? '#8fb3d9' : boot, pos: [x, 0.33, 0], rot: [HALF_PI, 0, 0]},
      {geo: sphere(0.15, 16, 12), color: boot, pos: [x, 0.08, -0.06], scale: [1, 0.6, 1.35]},
    );
  }
  return [thigh, parts];
}

export const PART_BUILDERS: Partial<Record<HeroClassId, (a: Armor) => HeroParts>> = {
  barbarian: barbarianParts,
};
