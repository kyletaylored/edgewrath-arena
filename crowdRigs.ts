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

const HALF_PI = Math.PI / 2;
/** Rib arcs wrap the front and sides; this rotation centres a torus arc on -Z. */
const RIB_ARC = Math.PI * 1.4;
const RIB_ROT: Vec3 = [-HALF_PI, 0, HALF_PI - RIB_ARC / 2];

export function skeletonRig(): Rig {
  const bone = '#efe6d2';
  const joint = '#d6c9ab';
  const socket = '#2b2118';
  const iron = '#a3a9b2';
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
          {geo: capsule(0.07, 0.24), color: joint, pos: [0, 0.74, 0], rot: [0, 0, HALF_PI]},
          {geo: cyl(0.045, 0.05, 0.7, 8), color: bone, pos: [0, 1.1, 0.03]},
          {geo: torus(0.17, 0.026, RIB_ARC), color: bone, pos: [0, 1.14, 0], rot: RIB_ROT},
          {geo: torus(0.19, 0.026, RIB_ARC), color: bone, pos: [0, 1.24, 0], rot: RIB_ROT},
          {geo: torus(0.17, 0.026, RIB_ARC), color: bone, pos: [0, 1.34, 0], rot: RIB_ROT},
          {geo: capsule(0.04, 0.46), color: bone, pos: [0, 1.44, 0], rot: [0, 0, HALF_PI]},
          // Skull, jaw and eye sockets.
          {geo: sphere(0.21), color: bone, pos: [0, 1.7, 0], scale: [1, 1.05, 1.08]},
          {geo: sphere(0.16), color: joint, pos: [0, 1.57, -0.05], scale: [0.78, 0.45, 0.9]},
          {geo: sphere(0.055, 10, 8), color: socket, pos: [-0.075, 1.7, -0.17]},
          {geo: sphere(0.055, 10, 8), color: socket, pos: [0.075, 1.7, -0.17]},
          {geo: sphere(0.03, 8, 6), color: '#ff5a3c', mat: 'glow', pos: [-0.075, 1.7, -0.2]},
          {geo: sphere(0.03, 8, 6), color: '#ff5a3c', mat: 'glow', pos: [0.075, 1.7, -0.2]},
          // Dented iron half-helm.
          {geo: dome(0.225), color: iron, mat: 'metal', pos: [0, 1.74, 0.01], rot: [-0.12, 0, 0]},
          {geo: torus(0.222, 0.02), color: '#5d626b', mat: 'metal', pos: [0, 1.745, 0.01], rot: [HALF_PI - 0.12, 0, 0]},
        ],
      },
      leftArm: {
        pivot: [-0.27, 1.43, 0],
        parts: [
          {geo: capsule(0.035, 0.42), color: bone, pos: [-0.29, 1.17, 0]},
          {geo: cyl(0.27, 0.27, 0.05, 20), color: '#7a4a24', pos: [-0.33, 1.02, -0.14], rot: [HALF_PI, 0, 0]},
          {geo: torus(0.27, 0.03), color: '#8a8f98', mat: 'metal', pos: [-0.33, 1.02, -0.14]},
          {geo: sphere(0.07, 12, 8), color: '#a3a8b0', mat: 'metal', pos: [-0.33, 1.02, -0.17]},
        ],
      },
      rightArm: {
        pivot: [0.27, 1.43, 0],
        parts: [
          {geo: capsule(0.035, 0.42), color: bone, pos: [0.29, 1.17, 0]},
          {geo: sphere(0.05, 10, 8), color: joint, pos: [0.29, 0.92, 0]},
          {geo: cyl(0.025, 0.025, 0.18, 8), color: '#4a2e1a', pos: [0.29, 0.9, -0.05], rot: [HALF_PI, 0, 0]},
          {geo: box(0.24, 0.04, 0.05), color: '#a8772e', mat: 'metal', pos: [0.29, 0.9, -0.15]},
          {geo: box(0.07, 0.62, 0.02), color: '#c7ccd4', mat: 'metal', pos: [0.29, 0.9, -0.47], rot: [HALF_PI, 0, 0]},
          {geo: sphere(0.035, 10, 8), color: '#a8772e', mat: 'metal', pos: [0.29, 0.9, 0.05]},
        ],
      },
      leftLeg: {pivot: [-0.12, 0.74, 0], parts: skeletonLeg(-0.12, bone, joint)},
      rightLeg: {pivot: [0.12, 0.74, 0], parts: skeletonLeg(0.12, bone, joint)},
    },
  };
}

function skeletonLeg(x: number, bone: string, joint: string): Part[] {
  return [
    {geo: capsule(0.04, 0.3), color: bone, pos: [x, 0.55, 0]},
    {geo: sphere(0.05, 10, 8), color: joint, pos: [x, 0.37, 0]},
    {geo: capsule(0.035, 0.26), color: bone, pos: [x, 0.2, 0]},
    {geo: box(0.1, 0.05, 0.2), color: joint, pos: [x, 0.03, -0.04]},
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
