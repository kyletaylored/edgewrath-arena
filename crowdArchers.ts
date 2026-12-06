/**
 * Crowd rigs for the two newer skeleton kinds: the hooded Skeleton Archer and
 * the barrel-wearing Shield Bearer. Same body plan and part conventions as the
 * skeleton in crowdRigs.ts (feet at y = 0, facing -Z).
 */

import * as THREE from 'three';
import {
  box,
  capsule,
  cone,
  cyl,
  HALF_PI,
  type Part,
  type Rig,
  ring,
  sphere,
  torus,
  type Vec3,
} from './crowdShapes';

const BONE = '#efe6d2';
const JOINT = '#ddd0b3';
const SOCKET = '#2b2118';
const RIB_ARC = Math.PI * 1.4;
const RIB_ROT: Vec3 = [-HALF_PI, 0, HALF_PI - RIB_ARC / 2];

/** Round skull with big sockets, glowing eyes, nose hole and a toothy jaw, centred at height y. */
function skull(y: number, eye: string): Part[] {
  return [
    {geo: sphere(0.27, 20, 16), color: BONE, pos: [0, y, 0], scale: [1.05, 0.97, 1]},
    {geo: sphere(0.2), color: BONE, pos: [0, y - 0.18, -0.04], scale: [0.92, 0.55, 0.8]},
    {geo: box(0.17, 0.035, 0.03), color: '#5a4636', pos: [0, y - 0.192, -0.178]},
    ...[-2, -1, 0, 1, 2].map((i): Part => ({geo: box(0.032, 0.05, 0.03), color: '#f8f3e6', pos: [i * 0.042, y - 0.195, -0.19 + Math.abs(i) * 0.008]})),
    {geo: sphere(0.105, 16, 12), color: SOCKET, pos: [-0.105, y - 0.02, -0.19], scale: [1, 1.05, 0.65]},
    {geo: sphere(0.105, 16, 12), color: SOCKET, pos: [0.105, y - 0.02, -0.19], scale: [1, 1.05, 0.65]},
    {geo: sphere(0.05, 10, 8), color: eye, mat: 'glow', pos: [-0.1, y - 0.025, -0.24]},
    {geo: sphere(0.05, 10, 8), color: eye, mat: 'glow', pos: [0.1, y - 0.025, -0.24]},
    {geo: cone(0.035, 0.07, 3), color: SOCKET, pos: [0, y - 0.12, -0.25], scale: [1, 1, 0.4]},
  ];
}

/** Pelvis, spine, neck, ribs and collar bar. */
function torso(): Part[] {
  return [
    {geo: sphere(0.17), color: JOINT, pos: [0, 0.84, 0], scale: [1.15, 0.45, 0.75]},
    {geo: cyl(0.04, 0.045, 0.62, 10), color: BONE, pos: [0, 1.15, 0.03]},
    {geo: cyl(0.045, 0.05, 0.14, 10), color: JOINT, pos: [0, 1.5, 0.01]},
    {geo: torus(0.17, 0.034, RIB_ARC), color: BONE, pos: [0, 1.08, 0], rot: RIB_ROT},
    {geo: torus(0.2, 0.036, RIB_ARC), color: BONE, pos: [0, 1.18, 0], rot: RIB_ROT},
    {geo: torus(0.19, 0.034, RIB_ARC), color: BONE, pos: [0, 1.29, 0], rot: RIB_ROT},
    {geo: capsule(0.035, 0.18), color: JOINT, pos: [0, 1.2, -0.19]},
    {geo: capsule(0.042, 0.46), color: BONE, pos: [0, 1.43, 0], rot: [0, 0, HALF_PI]},
  ];
}

/** Upper arm, elbow, forearm and an open cartoon hand; `side` is -1 for left, 1 for right. */
function arm(side: number, x0 = 0.3, y0 = 1.43): Part[] {
  const x = x0 * side;
  return [
    {geo: sphere(0.07, 12, 10), color: JOINT, pos: [x, y0, 0]},
    {geo: capsule(0.055, 0.2), color: BONE, pos: [x + 0.03 * side, y0 - 0.17, 0]},
    {geo: sphere(0.052, 10, 8), color: JOINT, pos: [x + 0.05 * side, y0 - 0.33, 0]},
    {geo: capsule(0.05, 0.16), color: BONE, pos: [x + 0.06 * side, y0 - 0.46, 0]},
    {geo: sphere(0.085, 12, 10), color: BONE, pos: [x + 0.06 * side, y0 - 0.6, 0], scale: [0.8, 1.1, 1.15]},
    {geo: capsule(0.026, 0.06), color: BONE, pos: [x + 0.02 * side, y0 - 0.64, -0.07], rot: [0.6, 0, 0]},
  ];
}

function leg(x: number): Part[] {
  return [
    {geo: sphere(0.06, 10, 8), color: JOINT, pos: [x, 0.8, 0]},
    {geo: capsule(0.058, 0.22), color: BONE, pos: [x, 0.61, 0]},
    {geo: sphere(0.065, 12, 10), color: JOINT, pos: [x, 0.44, 0]},
    {geo: capsule(0.052, 0.18), color: BONE, pos: [x, 0.28, 0]},
    // Rounded clog of a foot, as on the sheets.
    {geo: sphere(0.11, 14, 10), color: BONE, pos: [x, 0.06, -0.04], scale: [1, 0.55, 1.45]},
  ];
}

export function archerRig(): Rig {
  const hood = '#5b5654';
  const hoodDark = '#45403e';
  const wood = '#6e4322';
  const quiver = '#4f4a47';
  const fletch = '#8a817a';
  // Bow: a torus arc in the arm's forward-up plane, gripped at the left hand. It is tilted top-forward at
  // rest so it stands near upright when the arm comes up to shoot.
  const R = 0.5;
  const ARC = 1.7;
  const tilt = -0.45;
  const hand: Vec3 = [-0.36, 0.83, -0.02];
  const bowPos: Vec3 = [hand[0], hand[1] - R * Math.sin(tilt), hand[2] + R * Math.cos(tilt)];
  const rc = R * Math.cos(ARC / 2);
  const stringPos: Vec3 = [bowPos[0], bowPos[1] + rc * Math.sin(tilt), bowPos[2] - rc * Math.cos(tilt)];
  // Hood shell open at the front (-Z), so the skull looks out of it.
  const shell = new THREE.SphereGeometry(0.335, 20, 14, Math.PI * 1.5 + 0.95, Math.PI * 2 - 1.9, 0, Math.PI * 0.8);
  return {
    scale: 1,
    walkRate: 9,
    legSwing: 0.55,
    armSwing: 0.4,
    bob: 0.05,
    bones: {
      root: {
        pivot: [0, 0, 0],
        parts: [
          ...torso(),
          ...skull(1.74, '#ff5a2c'),
          {geo: shell, color: hood, pos: [0, 1.76, 0.04]},
          {geo: torus(0.3, 0.022), color: hood, pos: [0, 1.75, -0.2], scale: [0.95, 1.1, 0.5]},
          {geo: cone(0.24, 0.5, 12), color: hood, pos: [0, 2.12, 0.08], rot: [0.3, 0, 0]},
          {geo: cyl(0.25, 0.24, 0.12, 16), color: hood, pos: [0, 1.5, 0.05]},
          // Quiver across the back with a strap over the ribs, and a bundle of fletched arrows.
          {geo: cyl(0.09, 0.08, 0.62, 12), color: quiver, pos: [0.13, 1.28, 0.22], rot: [0.2, 0, -0.55]},
          {geo: torus(0.1, 0.025), color: hoodDark, pos: [0.3, 1.54, 0.28], rot: [HALF_PI - 0.2, 0, -0.55]},
          ...[0, 1, 2, 3].map((i): Part => ({
            geo: box(0.025, 0.14, 0.07),
            color: fletch,
            pos: [0.3 + (i % 2) * 0.05 - 0.02, 1.66 + (i >> 1) * 0.03, 0.27 + (i % 2) * 0.03],
            rot: [0.2, i * 0.7, -0.55],
          })),
          {geo: box(0.06, 0.66, 0.03), color: hoodDark, pos: [0.02, 1.24, -0.2], rot: [0, 0, 0.62]},
        ],
      },
      leftArm: {
        pivot: [-0.3, 1.43, 0],
        parts: [
          ...arm(-1),
          {geo: torus(R, 0.034, ARC), color: wood, pos: bowPos, rot: [tilt, HALF_PI, -ARC / 2]},
          // Curled tips.
          ...[-1, 1].map((s): Part => {
            const a = (ARC / 2) * s;
            const y = R * Math.sin(a);
            const z = -R * Math.cos(a);
            return {
              geo: sphere(0.04, 8, 6),
              color: wood,
              pos: [bowPos[0], bowPos[1] + y * Math.cos(tilt) - z * Math.sin(tilt), bowPos[2] + y * Math.sin(tilt) + z * Math.cos(tilt)],
            };
          }),
          {geo: cyl(0.008, 0.008, 2 * R * Math.sin(ARC / 2), 4), color: '#e8e0cf', pos: stringPos, rot: [tilt, 0, 0]},
          {geo: cyl(0.045, 0.045, 0.12, 10), color: '#3d2a1a', pos: hand, rot: [tilt, 0, 0]},
        ],
      },
      rightArm: {pivot: [0.3, 1.43, 0], parts: arm(1)},
      leftLeg: {pivot: [-0.12, 0.8, 0], parts: leg(-0.12)},
      rightLeg: {pivot: [0.12, 0.8, 0], parts: leg(0.12)},
    },
  };
}

export function shieldBearerRig(): Rig {
  const wood = '#93592b';
  const woodLight = '#a5683a';
  const iron = '#a3a9b2';
  const ironDark = '#7c818a';
  // Staves wrap the front 220 degrees, leaving the back open (the sheet's top-down view).
  const R = 0.4;
  const staves = 9;
  const wrap = Math.PI * 1.22;
  const front = (a: number): [number, number] => [Math.sin(a) * R, -Math.cos(a) * R];
  const bands = [0.72, 1.38];
  return {
    scale: 1.05,
    walkRate: 8,
    legSwing: 0.5,
    armSwing: 0.3,
    bob: 0.04,
    bones: {
      root: {
        pivot: [0, 0, 0],
        parts: [
          ...torso(),
          ...skull(1.8, '#ff5a3c'),
          ...Array.from({length: staves}, (_, i): Part => {
            const a = -wrap / 2 + (wrap * (i + 0.5)) / staves;
            const [x, z] = front(a);
            return {
              geo: capsule(0.085, 1.06),
              color: i % 2 ? woodLight : wood,
              pos: [x, 1.05, z],
              rot: [0, -a, 0],
              scale: [1.05, 1, 0.55],
            };
          }),
          ...bands.flatMap((y): Part[] => [
            {geo: torus(R + 0.03, 0.045, wrap), color: iron, mat: 'metal', pos: [0, y, 0], rot: [HALF_PI, 0, -HALF_PI - wrap / 2], scale: [1, 1, 0.9]},
            ...ring(5, R + 0.07, (sx, sz) => ({
              geo: sphere(0.03, 8, 6),
              color: ironDark,
              mat: 'metal' as const,
              pos: [sx, y, -sz] as Vec3,
            }), -wrap * 0.38, wrap * 0.38),
          ]),
        ],
      },
      leftArm: {pivot: [-0.42, 1.36, 0.02], parts: arm(-1, 0.42, 1.36)},
      rightArm: {pivot: [0.42, 1.36, 0.02], parts: arm(1, 0.42, 1.36)},
      leftLeg: {pivot: [-0.13, 0.8, 0], parts: leg(-0.13)},
      rightLeg: {pivot: [0.13, 0.8, 0], parts: leg(0.13)},
    },
  };
}
