/**
 * Enemy rig definitions for the crowd renderer in crowd.tsx.
 *
 * Each rig is a root plus a few bones. Parts are authored in model space
 * (feet at y = 0, facing -Z) and baked per bone and material by crowd.tsx.
 * To restyle an enemy, edit its parts here; colours, sizes and extra details
 * cost no extra draw calls.
 */

import * as THREE from 'three';

// ============================================================================
// Rig definitions
// ============================================================================

export type Vec3 = [number, number, number];
/** Playground's injected three typings only partly declare BufferGeometry, so derive the type. */
export type Geometry = InstanceType<typeof THREE.BufferGeometry>;
export type MaterialKey = 'body' | 'metal' | 'glow';
export type BoneName = 'root' | 'leftArm' | 'rightArm' | 'leftLeg' | 'rightLeg';

export interface Part {
  geo: Geometry;
  color: string;
  mat?: MaterialKey;
  /** Model-space position (feet at y = 0, facing -Z). */
  pos?: Vec3;
  rot?: Vec3;
  scale?: Vec3;
}

export interface Bone {
  /** Model-space joint position the bone rotates around. Ignored for root. */
  pivot: Vec3;
  parts: Part[];
}

export interface Rig {
  scale: number;
  /** Walk-cycle radians per second at full speed. */
  walkRate: number;
  legSwing: number;
  armSwing: number;
  bob: number;
  bones: Partial<Record<BoneName, Bone>>;
}

const sphere = (r: number, w = 16, h = 12) => new THREE.SphereGeometry(r, w, h);
const dome = (r: number) => new THREE.SphereGeometry(r, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.5);
const capsule = (r: number, len: number) => new THREE.CapsuleGeometry(r, len, 4, 10);
const cyl = (rt: number, rb: number, h: number, seg = 12) => new THREE.CylinderGeometry(rt, rb, h, seg);
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const cone = (r: number, h: number, seg = 8) => new THREE.ConeGeometry(r, h, seg);
const torus = (r: number, tube: number, arc = Math.PI * 2) => new THREE.TorusGeometry(r, tube, 6, 20, arc);
/** `count` parts evenly spaced on a circle of radius `r` (in the XY plane), from angle a0 to a1. */
function ring(count: number, r: number, make: (x: number, y: number) => Part, a0 = 0, a1 = Math.PI * 2): Part[] {
  const full = Math.abs(a1 - a0 - Math.PI * 2) < 1e-6;
  const steps = full ? count : count - 1;
  return Array.from({length: count}, (_, i) => {
    const a = a0 + ((a1 - a0) * i) / Math.max(1, steps);
    return make(Math.sin(a) * r, Math.cos(a) * r);
  });
}

const HALF_PI = Math.PI / 2;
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

export function goblinRig(brute: boolean): Rig {
  const skin = brute ? '#55731f' : '#6b8f2a';
  const skinDark = brute ? '#3f5716' : '#4f6b1f';
  const tunic = brute ? '#7c2d12' : '#8a5a2b';
  const leather = '#3b2416';
  const wood = '#6b4423';
  const knobR = brute ? 0.16 : 0.09;
  const knob: Vec3 = [0.3, 0.46, -0.44];

  const rightArmParts: Part[] = [
    {geo: capsule(0.06, 0.28), color: skin, pos: [0.3, 0.8, 0]},
    {geo: sphere(0.075, 12, 8), color: skinDark, pos: [0.3, 0.58, 0]},
    {geo: cyl(0.035, 0.03, 0.46, 8), color: wood, pos: [0.3, 0.53, -0.22], rot: [Math.PI * 0.45, 0, 0]},
    {geo: sphere(knobR, 12, 10), color: wood, pos: knob},
  ];
  if (brute) {
    // Iron studs on the brute's club.
    for (const [dx, dy, dz] of [[0.15, 0, 0], [-0.15, 0, 0], [0, 0.15, 0], [0, 0, -0.15], [0, -0.1, 0.1]] as Vec3[]) {
      rightArmParts.push({
        geo: cone(0.035, 0.1, 6),
        color: '#9ca3af',
        mat: 'metal',
        pos: [knob[0] + dx, knob[1] + dy, knob[2] + dz],
        rot: [dz !== 0 ? -Math.sign(dz) * HALF_PI : 0, 0, dx !== 0 ? -Math.sign(dx) * HALF_PI : 0],
      });
    }
  }

  const rootParts: Part[] = [
    {geo: capsule(0.25, 0.3), color: tunic, pos: [0, 0.86, 0.02], rot: [0.25, 0, 0]},
    {geo: torus(0.245, 0.045), color: leather, pos: [0, 0.7, 0.03], rot: [HALF_PI, 0, 0]},
    {geo: box(0.09, 0.07, 0.03), color: '#c8962e', mat: 'metal', pos: [0, 0.7, -0.24]},
    {geo: box(0.26, 0.24, 0.03), color: leather, pos: [0, 0.55, -0.21], rot: [0.12, 0, 0]},
    // Head: skull, nose, ears, brow, mouth, eyes.
    {geo: sphere(0.25), color: skin, pos: [0, 1.3, -0.08], scale: [1.05, 0.92, 1]},
    {geo: cone(0.05, 0.16), color: skinDark, pos: [0, 1.27, -0.33], rot: [-HALF_PI, 0, 0]},
    {geo: cone(0.08, 0.34), color: skin, pos: [-0.29, 1.35, -0.05], rot: [0, 0.25, 1.2]},
    {geo: cone(0.08, 0.34), color: skin, pos: [0.29, 1.35, -0.05], rot: [0, -0.25, -1.2]},
    {geo: box(0.26, 0.04, 0.06), color: skinDark, pos: [0, 1.39, -0.27], rot: [0.2, 0, 0]},
    {geo: box(0.15, 0.025, 0.02), color: '#1f140c', pos: [0, 1.19, -0.3]},
    {geo: sphere(0.042, 8, 6), color: '#ffd34d', mat: 'glow', pos: [-0.085, 1.33, -0.29]},
    {geo: sphere(0.042, 8, 6), color: '#ffd34d', mat: 'glow', pos: [0.085, 1.33, -0.29]},
  ];
  if (brute) {
    rootParts.push(
      {geo: cone(0.025, 0.09, 6), color: '#f5f0e1', pos: [-0.06, 1.22, -0.3]},
      {geo: cone(0.025, 0.09, 6), color: '#f5f0e1', pos: [0.06, 1.22, -0.3]},
      {geo: dome(0.16), color: '#6b7280', mat: 'metal', pos: [0.27, 1.02, 0], rot: [0, 0, -0.5]},
    );
  }

  return {
    scale: brute ? 1.35 : 0.78,
    walkRate: brute ? 8 : 15,
    legSwing: 0.65,
    armSwing: 0.6,
    bob: brute ? 0.04 : 0.06,
    bones: {
      root: {pivot: [0, 0, 0], parts: rootParts},
      leftArm: {
        pivot: [-0.3, 1.02, 0],
        parts: [
          {geo: capsule(0.06, 0.28), color: skin, pos: [-0.3, 0.8, 0]},
          {geo: sphere(0.075, 12, 8), color: skinDark, pos: [-0.3, 0.58, 0]},
        ],
      },
      rightArm: {pivot: [0.3, 1.02, 0], parts: rightArmParts},
      leftLeg: {pivot: [-0.13, 0.52, 0], parts: goblinLeg(-0.13, skin, skinDark)},
      rightLeg: {pivot: [0.13, 0.52, 0], parts: goblinLeg(0.13, skin, skinDark)},
    },
  };
}

function goblinLeg(x: number, skin: string, skinDark: string): Part[] {
  return [
    {geo: capsule(0.07, 0.3), color: skin, pos: [x, 0.3, 0]},
    {geo: sphere(0.08, 12, 8), color: skinDark, pos: [x, 0.05, -0.05], scale: [1, 0.6, 1.4]},
  ];
}