/**
 * Enemy rig definitions for the crowd renderer in crowd.tsx.
 *
 * Each rig is a root plus a few bones. Parts are authored in model space
 * (feet at y = 0, facing -Z) and baked per bone and material by crowd.tsx.
 * To restyle an enemy, edit its parts; colours, sizes and extra details cost
 * no extra draw calls. The skeleton lives here, goblins and brutes in
 * crowdGoblins.ts, and the shape helpers in crowdShapes.ts.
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
  type Vec3,
} from './crowdShapes';

export type {Bone, BoneName, Geometry, MaterialKey, Part, Rig, Vec3} from './crowdShapes';
export {goblinRig} from './crowdGoblins';

/** Rib arcs wrap the front and sides; this rotation centres a torus arc on -Z. */
const RIB_ARC = Math.PI * 1.4;
const RIB_ROT: Vec3 = [-HALF_PI, 0, HALF_PI - RIB_ARC / 2];

export function skeletonRig(): Rig {
  const bone = '#efe6d2';
  const joint = '#ddd0b3';
  const socket = '#2b2118';
  const iron = '#a3a9b2';
  const ironDark = '#7c818a';
  const wood = '#7a4a24';
  const woodDark = '#5a3418';
  const grip = '#6b3a1c';
  return {
    scale: 1,
    walkRate: 10,
    legSwing: 0.6,
    armSwing: 0.45,
    bob: 0.05,
    bones: {
      root: {
        pivot: [0, 0, 0],
        parts: [
          // Pelvis, spine and neck.
          {geo: sphere(0.17), color: joint, pos: [0, 0.84, 0], scale: [1.15, 0.45, 0.75]},
          {geo: cyl(0.04, 0.045, 0.62, 10), color: bone, pos: [0, 1.15, 0.03]},
          {geo: sphere(0.055, 10, 8), color: joint, pos: [0, 0.95, 0.03]},
          {geo: cyl(0.045, 0.05, 0.14, 10), color: joint, pos: [0, 1.5, 0.01]},
          // Four chunky rib arcs, a breastbone and the collar bar.
          {geo: torus(0.17, 0.034, RIB_ARC), color: bone, pos: [0, 1.06, 0], rot: RIB_ROT},
          {geo: torus(0.2, 0.036, RIB_ARC), color: bone, pos: [0, 1.15, 0], rot: RIB_ROT},
          {geo: torus(0.21, 0.036, RIB_ARC), color: bone, pos: [0, 1.25, 0], rot: RIB_ROT},
          {geo: torus(0.18, 0.034, RIB_ARC), color: bone, pos: [0, 1.34, 0], rot: RIB_ROT},
          {geo: capsule(0.035, 0.2), color: joint, pos: [0, 1.22, -0.2]},
          {geo: capsule(0.042, 0.46), color: bone, pos: [0, 1.43, 0], rot: [0, 0, HALF_PI]},
          // Big skull, jaw with a row of teeth, eye sockets, nose hole.
          {geo: sphere(0.27, 20, 16), color: bone, pos: [0, 1.74, 0], scale: [1.05, 0.97, 1]},
          {geo: sphere(0.2), color: bone, pos: [0, 1.56, -0.04], scale: [0.92, 0.55, 0.8]},
          {geo: box(0.17, 0.035, 0.03), color: '#5a4636', pos: [0, 1.548, -0.178]},
          ...[-2, -1, 0, 1, 2].map((i): Part => ({geo: box(0.032, 0.05, 0.03), color: '#f8f3e6', pos: [i * 0.042, 1.545, -0.19 + Math.abs(i) * 0.008]})),
          {geo: sphere(0.1, 16, 12), color: socket, pos: [-0.105, 1.72, -0.19], scale: [1, 1.05, 0.65]},
          {geo: sphere(0.1, 16, 12), color: socket, pos: [0.105, 1.72, -0.19], scale: [1, 1.05, 0.65]},
          {geo: sphere(0.03, 8, 6), color: '#ff2a14', mat: 'glow', pos: [-0.1, 1.715, -0.245]},
          {geo: sphere(0.03, 8, 6), color: '#ff2a14', mat: 'glow', pos: [0.1, 1.715, -0.245]},
          {geo: cone(0.035, 0.07, 3), color: socket, pos: [0, 1.62, -0.25], scale: [1, 1, 0.4]},
          // Riveted iron kettle helm with a rim band.
          {geo: dome(0.29), color: iron, mat: 'metal', pos: [0, 1.82, 0.01], rot: [-0.1, 0, 0]},
          {geo: torus(0.29, 0.04), color: iron, mat: 'metal', pos: [0, 1.82, 0.01], rot: [HALF_PI - 0.1, 0, 0]},
          ...ring(6, 0.3, (x, z) => ({
            geo: sphere(0.022, 8, 6),
            color: ironDark,
            mat: 'metal' as const,
            // Front of the rim faces -Z.
            pos: [x, 1.82, -z] as Vec3,
          }), -Math.PI * 0.85, Math.PI * 0.85),
        ],
      },
      leftArm: {
        pivot: [-0.3, 1.43, 0],
        parts: [
          ...skeletonArm(-1, bone, joint),
          // Round planked shield with an iron rim, rivets and a center boss.
          {geo: cyl(0.3, 0.3, 0.06, 24), color: wood, pos: [-0.43, 1.0, -0.12], rot: [HALF_PI, 0, 0]},
          {geo: box(0.012, 0.52, 0.01), color: woodDark, pos: [-0.53, 1.0, -0.156]},
          {geo: box(0.012, 0.58, 0.01), color: woodDark, pos: [-0.43, 1.0, -0.156]},
          {geo: box(0.012, 0.52, 0.01), color: woodDark, pos: [-0.33, 1.0, -0.156]},
          {geo: torus(0.3, 0.035), color: iron, mat: 'metal', pos: [-0.43, 1.0, -0.12]},
          {geo: sphere(0.08, 14, 10), color: iron, mat: 'metal', pos: [-0.43, 1.0, -0.16], scale: [1, 1, 0.6]},
          ...ring(8, 0.25, (x, y) => ({
            geo: sphere(0.016, 6, 5),
            color: ironDark,
            mat: 'metal' as const,
            pos: [-0.43 + x, 1.0 + y, -0.158] as Vec3,
          })),
        ],
      },
      rightArm: {
        pivot: [0.3, 1.43, 0],
        parts: [
          ...skeletonArm(1, bone, joint),
          // Short broad sword with a chunky crossguard, pointing forward.
          {geo: cyl(0.032, 0.032, 0.16, 10), color: grip, pos: [0.36, 0.84, -0.03], rot: [HALF_PI, 0, 0]},
          {geo: box(0.22, 0.05, 0.06), color: grip, pos: [0.36, 0.84, -0.13]},
          {geo: box(0.13, 0.03, 0.42), color: '#b8bec7', mat: 'metal', pos: [0.36, 0.84, -0.37]},
          // A square turned 45 degrees closes the blade into a point.
          {geo: box(0.092, 0.03, 0.092), color: '#b8bec7', mat: 'metal', pos: [0.36, 0.84, -0.58], rot: [0, Math.PI / 4, 0]},
        ],
      },
      leftLeg: {pivot: [-0.12, 0.8, 0], parts: skeletonLeg(-0.12, bone, joint)},
      rightLeg: {pivot: [0.12, 0.8, 0], parts: skeletonLeg(0.12, bone, joint)},
    },
  };
}

/** Upper arm, elbow, forearm and fist; `side` is -1 for left, 1 for right. */
function skeletonArm(side: number, bone: string, joint: string): Part[] {
  const x = 0.3 * side;
  return [
    {geo: sphere(0.07, 12, 10), color: joint, pos: [x, 1.43, 0]},
    {geo: capsule(0.055, 0.2), color: bone, pos: [x + 0.03 * side, 1.26, 0]},
    {geo: sphere(0.052, 10, 8), color: joint, pos: [x + 0.05 * side, 1.1, 0]},
    {geo: capsule(0.05, 0.16), color: bone, pos: [x + 0.06 * side, 0.97, 0]},
    {geo: sphere(0.085, 12, 10), color: bone, pos: [x + 0.06 * side, 0.83, 0], scale: [1, 1.05, 1.15]},
  ];
}

function skeletonLeg(x: number, bone: string, joint: string): Part[] {
  return [
    {geo: sphere(0.06, 10, 8), color: joint, pos: [x, 0.8, 0]},
    {geo: capsule(0.058, 0.22), color: bone, pos: [x, 0.61, 0]},
    {geo: sphere(0.065, 12, 10), color: joint, pos: [x, 0.44, 0]},
    {geo: capsule(0.052, 0.18), color: bone, pos: [x, 0.28, 0]},
    {geo: sphere(0.045, 10, 8), color: joint, pos: [x, 0.13, 0]},
    // Big cartoon foot with three toes.
    {geo: sphere(0.09, 14, 10), color: bone, pos: [x, 0.05, -0.05], scale: [1, 0.45, 1.6]},
    {geo: sphere(0.032, 8, 6), color: bone, pos: [x - 0.045, 0.035, -0.18]},
    {geo: sphere(0.034, 8, 6), color: bone, pos: [x, 0.035, -0.19]},
    {geo: sphere(0.032, 8, 6), color: bone, pos: [x + 0.045, 0.035, -0.18]},
  ];
}
