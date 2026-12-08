/**
 * Hero rig body plan: the bones, their joint positions, and the shapes for
 * each hero class (the class gear in each slot is added by heroGear.ts), kept apart from the
 * renderer in heroRig.tsx so each file stays small.
 *
 * Joints match the old model so `WeaponMesh3D` sits in the hands unchanged:
 * shoulders at (±0.38, 1.38, 0), hips at (±0.15, 0.72, 0), facing -Z, feet at
 * y = 0. On top of that the rig has a spine (the torso, head and arms twist
 * and lean around the waist), elbows and knees.
 */




import {box, capsule, cyl, dome, HALF_PI, type Part, ring, sphere, torus, type Vec3} from './crowdShapes';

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

/** Which gear slots the hero has class gear in (classGear.ts). */
export interface Armor {
  head: boolean;
  body: boolean;
  legs: boolean;
  feet: boolean;
}


export type HeroParts = Record<HeroBone, Part[]>;

// ============================================================================
// Barbarian (assets/characters/hero_barbarian.png and the armor_* sheets)
// ============================================================================

export function barbarianParts(a: Armor): HeroParts {
  const skin = '#f0b083';
  const skinDark = '#d9936a';
  const tunic = '#8b1d1d';
  const fur = '#8e2234';
  const leather = '#7a4a2a';
  const pants = a.legs ? '#7f1d1d' : '#3d1f12';
  const helm = '#8a7b75';
  const horn = '#8b6b4e';

  // Hips and belt stay with the root; everything above the waist twists with the torso.
  const hips: Part[] = [
    {geo: cyl(0.27, 0.27, 0.16, 16), color: pants, pos: [0, 0.76, 0]},
    {geo: torus(0.3, 0.055), color: a.legs ? '#7f1d1d' : leather, pos: [0, 0.85, 0], rot: [HALF_PI, 0, 0], scale: [1, 0.85, 1]},
  ];
  const root: Part[] = [
    {geo: capsule(0.3, 0.34), color: a.body ? '#dc2626' : tunic, pos: [0, 1.1, 0], scale: [1.05, 1, 0.85]},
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

  // The Rage Bucket replaces the helm (heroGearHats.ts).
  if (!a.head) {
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

  // The Crimson Singlet brings spiked pads and a title belt (heroGearBodies.ts) in place of the fur and straps.
  if (!a.body) {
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
  // The singlet's title belt has its own buckle.
  if (!a.body) root.push({geo: box(0.16, 0.11, 0.05), color: '#8a8f98', mat: 'metal', pos: [0, 0.85, -0.285]});

  // The kilt shows the knees.
  const [leftArm, leftForearm] = heroArm(-1, skin, leather);
  const [rightArm, rightForearm] = heroArm(1, skin, leather);
  const knee = a.legs ? skin : undefined;
  const [leftLeg, leftShin] = heroLeg(-0.15, pants, a, undefined, knee);
  const [rightLeg, rightShin] = heroLeg(0.15, pants, a, undefined, knee);
  return {root: hips, torso: root, leftArm, rightArm, leftForearm, rightForearm, leftLeg, rightLeg, leftShin, rightShin};
}

/**
 * Bare muscular arm with a leather bracer, as [upper arm, forearm]; `side` is
 * -1 for left, 1 for right. A `sleeve` colour covers the upper arm.
 */
export function heroArm(side: number, skin: string, leather: string, sleeve?: string): [Part[], Part[]] {
  const x = 0.38 * side;
  const upper: Part[] = [
    {geo: sphere(0.12, 14, 10), color: sleeve ?? skin, pos: [x, 1.38, 0]},
    {geo: capsule(0.1, 0.22), color: sleeve ?? skin, pos: [x + 0.01 * side, 1.17, 0]},
  ];
  const fore: Part[] = [
    // Elbow ball so the joint stays closed when it bends.
    {geo: sphere(0.097, 12, 10), color: skin, pos: [x + 0.012 * side, 1.04, 0]},
    {geo: capsule(0.095, 0.14), color: skin, pos: [x + 0.02 * side, 0.92, 0]},
    {geo: sphere(0.11, 14, 10), color: skin, pos: [x + 0.02 * side, 0.77, -0.01], scale: [1, 1.05, 1.1]},
    {geo: cyl(0.118, 0.118, 0.13, 14), color: leather, pos: [x + 0.015 * side, 0.98, 0]},
  ];
  return [upper, fore];
}

/**
 * Leg with pants and big cuffed boots (red unless `boot` says otherwise), as [thigh, shin]. With
 * feet gear the boots go and heroGearBoots.ts adds the class's own pair. A `bareKnee`
 * colour makes the pants shorts that stop above the knee.
 */
export function heroLeg(x: number, pants: string, a: Armor, boot = '#e23b3b', bareKnee?: string): [Part[], Part[]] {
  const thigh: Part[] = bareKnee
    ? [{geo: capsule(0.12, 0.1), color: pants, pos: [x, 0.6, 0]}, {geo: capsule(0.105, 0.12), color: bareKnee, pos: [x, 0.45, 0]}]
    : [{geo: capsule(0.12, 0.2), color: pants, pos: [x, 0.54, 0]}];
  // Knee ball in the pants colour bridges thigh and boot when the knee bends.
  const parts: Part[] = [{geo: sphere(0.118, 14, 10), color: bareKnee ?? pants, pos: [x, 0.4, 0]}];
  if (!a.feet) {
    parts.push(
      {geo: cyl(0.14, 0.14, 0.26, 16), color: boot, pos: [x, 0.2, 0]},
      {geo: torus(0.14, 0.045), color: boot, pos: [x, 0.33, 0], rot: [HALF_PI, 0, 0]},
      {geo: sphere(0.15, 16, 12), color: boot, pos: [x, 0.08, -0.06], scale: [1, 0.6, 1.35]},
    );
  }
  return [thigh, parts];
}