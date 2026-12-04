/**
 * Goblin and Goblin Brute rigs for the crowd renderer, built from
 * assets/characters/goblin.png and goblin_brute.png. See crowdRigs.ts for how
 * rigs work.
 */

import {
  box,
  capsule,
  cone,
  cyl,
  dome,
  HALF_PI,
  type Part,
  type Rig,
  ring,
  sphere,
  torus,
} from './crowdShapes';

/** Goblin or Goblin Brute. They have separate builds; this keeps the call site in crowd.tsx unchanged. */
export function goblinRig(brute: boolean): Rig {
  return brute ? bruteRig() : goblinBaseRig();
}

/** Goblin, built from assets/characters/goblin.png. */
function goblinBaseRig(): Rig {
  const skin = '#7a9a33';
  const skinDark = '#5f7d24';
  const tunic = '#8a5a2b';
  const leather = '#3b2416';
  const wood = '#7a4e2a';
  return {
    scale: 0.78,
    walkRate: 15,
    legSwing: 0.65,
    armSwing: 0.6,
    bob: 0.06,
    bones: {
      root: {
        pivot: [0, 0, 0],
        parts: [
          // Ragged sleeveless tunic with a jagged hem, belt and ring buckle.
          {geo: cyl(0.24, 0.3, 0.46, 16), color: tunic, pos: [0, 0.86, 0]},
          {geo: sphere(0.24, 16, 10), color: tunic, pos: [0, 1.06, 0], scale: [1.05, 0.45, 0.95]},
          ...ring(9, 0.28, (x, z): Part => ({geo: cone(0.07, 0.15, 6), color: tunic, pos: [x, 0.58, z], rot: [Math.PI, 0, 0]})),
          {geo: cone(0.07, 0.16, 6), color: skin, pos: [0, 1.0, -0.225], rot: [Math.PI - 0.25, 0, 0], scale: [1, 1, 0.4]},
          {geo: torus(0.29, 0.045), color: leather, pos: [0, 0.74, 0], rot: [HALF_PI, 0, 0]},
          {geo: torus(0.05, 0.016), color: '#c8962e', mat: 'metal', pos: [0, 0.74, -0.33]},
          {geo: box(0.05, 0.016, 0.02), color: '#c8962e', mat: 'metal', pos: [0.02, 0.74, -0.33]},
          // Neck and the oversized bald head.
          {geo: cyl(0.08, 0.09, 0.14, 10), color: skin, pos: [0, 1.14, -0.02]},
          {geo: sphere(0.36, 22, 16), color: skin, pos: [0, 1.42, -0.04], scale: [1, 1, 0.95]},
          // Huge flat ears angled up and out, with darker insides.
          {geo: cone(0.21, 0.52, 12), color: skin, pos: [-0.5, 1.52, 0.02], rot: [0, -0.25, 1.15], scale: [1, 1, 0.34]},
          {geo: cone(0.21, 0.52, 12), color: skin, pos: [0.5, 1.52, 0.02], rot: [0, 0.25, -1.15], scale: [1, 1, 0.34]},
          {geo: cone(0.14, 0.36, 10), color: skinDark, pos: [-0.48, 1.52, -0.03], rot: [0, -0.25, 1.15], scale: [1, 1, 0.25]},
          {geo: cone(0.14, 0.36, 10), color: skinDark, pos: [0.48, 1.52, -0.03], rot: [0, 0.25, -1.15], scale: [1, 1, 0.25]},
          // Heavy frowning brows over glowing almond eyes, and a long droopy nose.
          {geo: capsule(0.045, 0.12), color: skinDark, pos: [-0.12, 1.47, -0.32], rot: [0, 0, HALF_PI - 0.35]},
          {geo: capsule(0.045, 0.12), color: skinDark, pos: [0.12, 1.47, -0.32], rot: [0, 0, -(HALF_PI - 0.35)]},
          {geo: sphere(0.06, 12, 8), color: '#ffd34d', mat: 'glow', pos: [-0.13, 1.39, -0.33], scale: [1.35, 0.7, 0.5]},
          {geo: sphere(0.06, 12, 8), color: '#ffd34d', mat: 'glow', pos: [0.13, 1.39, -0.33], scale: [1.35, 0.7, 0.5]},
          {geo: cone(0.075, 0.3, 10), color: skin, pos: [0, 1.28, -0.44], rot: [-1.95, 0, 0]},
        ],
      },
      leftArm: {pivot: [-0.28, 1.0, 0], parts: goblinArm(-1, skin, skinDark)},
      rightArm: {
        pivot: [0.28, 1.0, 0],
        parts: [
          ...goblinArm(1, skin, skinDark),
          // Crooked stick club with a branch stub, held forward.
          {geo: cyl(0.065, 0.05, 0.56, 10), color: wood, pos: [0.32, 0.5, -0.26], rot: [-HALF_PI + 0.15, 0, 0]},
          {geo: cyl(0.025, 0.03, 0.13, 8), color: wood, pos: [0.32, 0.58, -0.34], rot: [-0.5, 0, 0]},
          {geo: sphere(0.068, 10, 8), color: wood, pos: [0.32, 0.46, -0.53]},
        ],
      },
      leftLeg: {pivot: [-0.12, 0.52, 0], parts: goblinLeg(-0.12, skin, skinDark)},
      rightLeg: {pivot: [0.12, 0.52, 0], parts: goblinLeg(0.12, skin, skinDark)},
    },
  };
}

/** Thin arm with a big hand; `side` is -1 for left, 1 for right. */
function goblinArm(side: number, skin: string, skinDark: string): Part[] {
  const x = 0.3 * side;
  return [
    {geo: sphere(0.075, 12, 10), color: skin, pos: [x - 0.02 * side, 1.0, 0]},
    {geo: capsule(0.055, 0.22), color: skin, pos: [x, 0.8, 0]},
    {geo: capsule(0.062, 0.16), color: skin, pos: [x + 0.02 * side, 0.62, -0.01]},
    {geo: sphere(0.085, 12, 10), color: skin, pos: [x + 0.02 * side, 0.5, -0.02], scale: [1, 1.1, 1.15]},
    {geo: capsule(0.03, 0.06), color: skinDark, pos: [x - 0.04 * side, 0.52, -0.08], rot: [0.6, 0, 0]},
  ];
}

function goblinLeg(x: number, skin: string, skinDark: string): Part[] {
  return [
    {geo: capsule(0.075, 0.28), color: skin, pos: [x, 0.3, 0]},
    // Big flat bare foot with three toes.
    {geo: sphere(0.1, 14, 10), color: skin, pos: [x, 0.05, -0.06], scale: [1.05, 0.45, 1.5]},
    {geo: sphere(0.035, 8, 6), color: skinDark, pos: [x - 0.05, 0.035, -0.2]},
    {geo: sphere(0.037, 8, 6), color: skinDark, pos: [x, 0.035, -0.215]},
    {geo: sphere(0.035, 8, 6), color: skinDark, pos: [x + 0.05, 0.035, -0.2]},
  ];
}

/** Goblin Brute (an ogre build), built from assets/characters/goblin_brute.png. */
function bruteRig(): Rig {
  const skin = '#6a8f2c';
  const skinDark = '#527222';
  const leather = '#6b2f17';
  const iron = '#8a909a';
  const wood = '#7a4527';
  const tusk = '#f2ead2';
  const clubZ = [-0.42, -0.6];
  return {
    scale: 1.15,
    walkRate: 8,
    legSwing: 0.5,
    armSwing: 0.5,
    bob: 0.04,
    bones: {
      root: {
        pivot: [0, 0, 0],
        parts: [
          // Huge belly and shoulders over short legs.
          {geo: sphere(0.42, 20, 16), color: skin, pos: [0, 0.95, 0], scale: [1.1, 1, 0.88]},
          {geo: capsule(0.3, 0.5), color: skin, pos: [0, 1.32, 0.02], rot: [0, 0, HALF_PI]},
          // Leather belly wrap with a strap over the right shoulder.
          {geo: sphere(0.45, 20, 14), color: leather, pos: [0, 0.9, 0], scale: [1.1, 0.76, 0.9]},
          {geo: capsule(0.065, 0.56), color: leather, pos: [-0.14, 1.24, -0.27], rot: [0.35, 0, 0.92]},
          // Iron shoulder plate on the left shoulder.
          {geo: dome(0.26), color: iron, mat: 'metal', pos: [-0.5, 1.38, 0], rot: [0, 0, 0.55], scale: [1, 0.8, 1.05]},
          // Small hunched head with heavy brows, an underbite and tusks.
          {geo: sphere(0.24, 18, 14), color: skin, pos: [0, 1.66, -0.12]},
          {geo: sphere(0.2, 16, 12), color: skin, pos: [0, 1.52, -0.22], scale: [1.25, 0.72, 0.95]},
          {geo: capsule(0.05, 0.24), color: skinDark, pos: [0, 1.73, -0.3], rot: [0, 0, HALF_PI]},
          {geo: sphere(0.05, 10, 8), color: '#ffd34d', mat: 'glow', pos: [-0.09, 1.68, -0.33], scale: [1.3, 0.7, 0.5]},
          {geo: sphere(0.05, 10, 8), color: '#ffd34d', mat: 'glow', pos: [0.09, 1.68, -0.33], scale: [1.3, 0.7, 0.5]},
          {geo: sphere(0.06, 10, 8), color: skinDark, pos: [0, 1.62, -0.36], scale: [1.2, 0.8, 0.9]},
          {geo: cone(0.04, 0.13, 8), color: tusk, pos: [-0.13, 1.57, -0.38], rot: [0, 0, 0.15]},
          {geo: cone(0.04, 0.13, 8), color: tusk, pos: [0.13, 1.57, -0.38], rot: [0, 0, -0.15]},
          {geo: cone(0.06, 0.16, 8), color: skin, pos: [-0.26, 1.7, -0.08], rot: [0, 0, 1.0], scale: [1, 1, 0.5]},
          {geo: cone(0.06, 0.16, 8), color: skin, pos: [0.26, 1.7, -0.08], rot: [0, 0, -1.0], scale: [1, 1, 0.5]},
        ],
      },
      leftArm: {pivot: [-0.5, 1.3, 0], parts: bruteArm(-1, skin, skinDark)},
      rightArm: {
        pivot: [0.5, 1.3, 0],
        parts: [
          ...bruteArm(1, skin, skinDark),
          // Fat club that widens toward the end, studded with round iron knobs.
          {geo: cyl(0.05, 0.05, 0.3, 10), color: wood, pos: [0.6, 0.48, -0.1], rot: [HALF_PI, 0, 0]},
          {geo: cyl(0.21, 0.1, 0.56, 16), color: wood, pos: [0.6, 0.48, -0.5], rot: [-HALF_PI, 0, 0]},
          {geo: sphere(0.21, 16, 10), color: wood, pos: [0.6, 0.48, -0.78], scale: [1, 1, 0.5]},
          ...clubZ.flatMap((z, k) =>
            ring(6, k === 0 ? 0.15 : 0.19, (x, y): Part => ({
              geo: sphere(0.045, 8, 6),
              color: iron,
              mat: 'metal',
              pos: [0.6 + x, 0.48 + y, z],
            }), k * 0.5, k * 0.5 + Math.PI * 2),
          ),
          {geo: sphere(0.05, 8, 6), color: iron, mat: 'metal', pos: [0.6, 0.48, -0.88]},
        ],
      },
      leftLeg: {pivot: [-0.2, 0.48, 0], parts: bruteLeg(-0.2, skin, skinDark)},
      rightLeg: {pivot: [0.2, 0.48, 0], parts: bruteLeg(0.2, skin, skinDark)},
    },
  };
}

/** Massive arm hanging to the knees; `side` is -1 for left, 1 for right. */
function bruteArm(side: number, skin: string, skinDark: string): Part[] {
  const x = 0.55 * side;
  return [
    {geo: capsule(0.15, 0.28), color: skin, pos: [x, 1.06, 0]},
    {geo: capsule(0.16, 0.24), color: skin, pos: [x + 0.03 * side, 0.74, -0.02]},
    {geo: sphere(0.16, 14, 10), color: skin, pos: [x + 0.04 * side, 0.5, -0.04], scale: [1, 1.05, 1.1]},
    {geo: capsule(0.05, 0.08), color: skinDark, pos: [x - 0.06 * side, 0.52, -0.16], rot: [0.6, 0, 0]},
  ];
}

function bruteLeg(x: number, skin: string, skinDark: string): Part[] {
  return [
    {geo: capsule(0.13, 0.2), color: skin, pos: [x, 0.28, 0]},
    {geo: sphere(0.15, 14, 10), color: skin, pos: [x, 0.07, -0.07], scale: [1.1, 0.5, 1.4]},
    {geo: sphere(0.05, 8, 6), color: skinDark, pos: [x - 0.07, 0.05, -0.27]},
    {geo: sphere(0.055, 8, 6), color: skinDark, pos: [x, 0.05, -0.29]},
    {geo: sphere(0.05, 8, 6), color: skinDark, pos: [x + 0.07, 0.05, -0.27]},
  ];
}
