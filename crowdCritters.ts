/**
 * Crowd rigs for the two non-skeleton newcomers: the Bat Imp (a flyer, whose
 * arm bones are its wings) and the Pumpkin Bomber. Same part conventions as
 * crowdRigs.ts (feet at y = 0, facing -Z).
 */

import * as THREE from 'three';
import {box, capsule, cone, cyl, HALF_PI, type Part, type Rig, sphere, torus, type Vec3} from './crowdShapes';

/** A scalloped bat wing in the XY plane, spreading out to `side` (-1 left, 1 right) from the shoulder. */
function wingShape(side: number) {
  const s = new THREE.Shape();
  const p = (x: number, y: number): [number, number] => [x * side, y];
  s.moveTo(...p(0, 0));
  s.quadraticCurveTo(...p(0.22, 0.42), ...p(0.62, 0.46));
  s.lineTo(...p(0.98, 0.34));
  s.quadraticCurveTo(...p(0.8, 0.2), ...p(0.72, 0.0));
  s.quadraticCurveTo(...p(0.56, 0.14), ...p(0.42, -0.08));
  s.quadraticCurveTo(...p(0.26, 0.06), ...p(0.06, -0.14));
  s.lineTo(...p(0, 0));
  const g = new THREE.ExtrudeGeometry(s, {depth: 0.025, bevelEnabled: false, curveSegments: 6});
  g.translate(0, 0, -0.0125);
  return g;
}

/** Wing membrane plus the finger bones along its edges, hinged at the shoulder-back point `at`. */
function wing(side: number, at: Vec3, membrane: string, bone: string): Part[] {
  const [x, y, z] = at;
  const rod = (x1: number, y1: number, x2: number, y2: number, r = 0.022): Part => {
    const len = Math.hypot(x2 - x1, y2 - y1);
    return {
      geo: capsule(r, len),
      color: bone,
      pos: [x + ((x1 + x2) / 2) * side, y + (y1 + y2) / 2, z - 0.005],
      rot: [0, 0, Math.atan2(y2 - y1, (x2 - x1) * side) - HALF_PI],
    };
  };
  return [
    {geo: wingShape(side), color: membrane, pos: at},
    rod(0, 0, 0.62, 0.46, 0.03),
    rod(0.62, 0.46, 0.98, 0.34, 0.025),
    rod(0.62, 0.46, 0.72, 0.0),
    rod(0.42, 0.33, 0.42, -0.08),
    {geo: cone(0.03, 0.12, 6), color: bone, pos: [x + 0.62 * side, y + 0.52, z], rot: [0, 0, -0.4 * side]},
  ];
}

export function batImpRig(): Rig {
  const purple = '#7a3ae8';
  const deep = '#5f28c4';
  const membrane = '#b18cf7';
  const eye = '#ffd21f';
  const limb = (side: number): Part[] => [
    {geo: capsule(0.07, 0.16), color: purple, pos: [0.3 * side, 1.02, -0.04], rot: [0.3, 0, 0.75 * side]},
    {geo: cyl(0.085, 0.085, 0.08, 12), color: deep, pos: [0.39 * side, 0.93, -0.08], rot: [0.3, 0, 0.75 * side]},
    {geo: capsule(0.065, 0.14), color: purple, pos: [0.45 * side, 0.84, -0.12], rot: [0.5, 0, 0.6 * side]},
    {geo: sphere(0.09, 12, 10), color: purple, pos: [0.5 * side, 0.73, -0.18], scale: [0.9, 1, 1.2]},
    ...[-1, 0, 1].map((k): Part => ({geo: capsule(0.025, 0.07), color: purple, pos: [0.5 * side + k * 0.04, 0.65, -0.24], rot: [0.5, 0, 0]})),
  ];
  return {
    scale: 0.7,
    walkRate: 24,
    legSwing: 0.25,
    armSwing: 0,
    bob: 0.06,
    hover: 0.95,
    flap: 0.6,
    bones: {
      root: {
        pivot: [0, 0, 0],
        parts: [
          {geo: sphere(0.28, 18, 14), color: purple, pos: [0, 0.95, 0], scale: [1, 1.22, 0.9]},
          {geo: sphere(0.31, 20, 16), color: purple, pos: [0, 1.5, -0.02]},
          // Pointed ears.
          {geo: cone(0.11, 0.3, 10), color: purple, pos: [-0.3, 1.62, 0.02], rot: [0, 0, 1.05], scale: [1, 1, 0.55]},
          {geo: cone(0.11, 0.3, 10), color: purple, pos: [0.3, 1.62, 0.02], rot: [0, 0, -1.05], scale: [1, 1, 0.55]},
          {geo: cone(0.06, 0.18, 8), color: membrane, pos: [-0.29, 1.62, -0.02], rot: [0, 0, 1.05], scale: [1, 1, 0.4]},
          {geo: cone(0.06, 0.18, 8), color: membrane, pos: [0.29, 1.62, -0.02], rot: [0, 0, -1.05], scale: [1, 1, 0.4]},
          // Glowing eyes under a scowling brow, a grin and two little fangs.
          {geo: sphere(0.075, 12, 10), color: eye, mat: 'glow', pos: [-0.12, 1.54, -0.27], scale: [1.15, 0.8, 0.5]},
          {geo: sphere(0.075, 12, 10), color: eye, mat: 'glow', pos: [0.12, 1.54, -0.27], scale: [1.15, 0.8, 0.5]},
          {geo: box(0.13, 0.035, 0.05), color: deep, pos: [-0.12, 1.62, -0.27], rot: [0, 0, -0.35]},
          {geo: box(0.13, 0.035, 0.05), color: deep, pos: [0.12, 1.62, -0.27], rot: [0, 0, 0.35]},
          {geo: torus(0.08, 0.016, Math.PI * 0.8), color: '#2a0f52', pos: [0, 1.42, -0.29], rot: [0, 0, Math.PI * 1.1]},
          {geo: cone(0.02, 0.05, 6), color: '#ffffff', pos: [-0.045, 1.355, -0.29], rot: [Math.PI, 0, 0]},
          {geo: cone(0.02, 0.05, 6), color: '#ffffff', pos: [0.045, 1.355, -0.29], rot: [Math.PI, 0, 0]},
          // Arms reach forward and down, ready to grab.
          ...limb(-1),
          ...limb(1),
        ],
      },
      leftArm: {pivot: [-0.12, 1.2, 0.18], parts: wing(-1, [-0.12, 1.2, 0.18], membrane, deep)},
      rightArm: {pivot: [0.12, 1.2, 0.18], parts: wing(1, [0.12, 1.2, 0.18], membrane, deep)},
      leftLeg: {pivot: [-0.12, 0.72, 0], parts: batLeg(-0.12, purple, deep)},
      rightLeg: {pivot: [0.12, 0.72, 0], parts: batLeg(0.12, purple, deep)},
    },
  };
}

function batLeg(x: number, purple: string, deep: string): Part[] {
  return [
    {geo: capsule(0.075, 0.2), color: purple, pos: [x, 0.56, 0]},
    {geo: cyl(0.1, 0.11, 0.24, 12), color: deep, pos: [x, 0.28, 0]},
    {geo: sphere(0.11, 12, 10), color: deep, pos: [x, 0.17, -0.06], scale: [1, 0.6, 1.4]},
  ];
}

export function pumpkinBomberRig(): Rig {
  const orange = '#ef6a1a';
  const orangeDeep = '#dc5814';
  const glove = '#e2561a';
  const cuff = '#c94916';
  const dark = '#4a1f08';
  const headY = 1.56;
  return {
    scale: 0.95,
    walkRate: 11,
    legSwing: 0.6,
    armSwing: 0.55,
    bob: 0.07,
    bones: {
      root: {
        pivot: [0, 0, 0],
        parts: [
          {geo: sphere(0.32, 18, 14), color: orange, pos: [0, 0.98, 0], scale: [1, 1.1, 0.95]},
          // Pumpkin head: a core and eight ribbed lobes.
          {geo: sphere(0.4, 20, 16), color: orange, pos: [0, headY, 0], scale: [1.05, 0.88, 1.0]},
          ...Array.from({length: 8}, (_, i): Part => {
            const a = (i / 8) * Math.PI * 2;
            return {
              geo: sphere(0.24, 14, 12),
              color: i % 2 ? orangeDeep : orange,
              pos: [Math.sin(a) * 0.24, headY, -Math.cos(a) * 0.24],
              rot: [0, -a, 0],
              scale: [0.75, 1.42, 1.0],
            };
          }),
          // Big googly eyes, a triangle nose and a toothy jack-o'-lantern grin.
          ...[-1, 1].flatMap((s): Part[] => [
            {geo: sphere(0.095, 14, 12), color: '#fbf6ee', pos: [0.14 * s, headY + 0.07, -0.43], scale: [1, 1.1, 0.55]},
            {geo: sphere(0.05, 10, 8), color: '#2a160c', pos: [0.13 * s, headY + 0.06, -0.48], scale: [1, 1, 0.5]},
            {geo: sphere(0.015, 6, 5), color: '#ffffff', pos: [0.115 * s, headY + 0.085, -0.505]},
          ]),
          {geo: cone(0.04, 0.07, 3), color: dark, pos: [0, headY - 0.04, -0.47], rot: [0, 0, Math.PI], scale: [1, 1, 0.4]},
          {geo: sphere(0.2, 16, 10), color: dark, pos: [0, headY - 0.15, -0.38], scale: [1.15, 0.42, 0.42]},
          {geo: box(0.07, 0.055, 0.05), color: orange, pos: [-0.07, headY - 0.105, -0.455]},
          {geo: box(0.07, 0.055, 0.05), color: orange, pos: [0.08, headY - 0.105, -0.455]},
          {geo: box(0.06, 0.045, 0.05), color: orange, pos: [0, headY - 0.205, -0.445]},
          // Stem, a curly fuse and its fizzing spark.
          {geo: cyl(0.06, 0.085, 0.2, 10), color: '#4d6b1e', pos: [0, headY + 0.42, 0.02], rot: [0.2, 0, -0.15]},
          {geo: torus(0.11, 0.018, Math.PI * 0.9), color: '#d6b46a', pos: [0.13, headY + 0.47, 0.02], rot: [0, 0, 0.2]},
          {geo: sphere(0.06, 10, 8), color: '#ffe34a', mat: 'glow', pos: [0.24, headY + 0.6, 0.02]},
          ...[0, 1, 2, 3].map((i): Part => ({
            geo: cone(0.025, 0.14, 4),
            color: '#ffd23a',
            mat: 'glow',
            pos: [0.24, headY + 0.6, 0.02],
            rot: [0, 0, (i * Math.PI) / 4],
            scale: [1, 1.6, 1],
          })),
        ],
      },
      leftArm: {pivot: [-0.3, 1.18, 0], parts: pumpkinArm(-1, orange, cuff, glove)},
      rightArm: {pivot: [0.3, 1.18, 0], parts: pumpkinArm(1, orange, cuff, glove)},
      leftLeg: {pivot: [-0.14, 0.72, 0], parts: pumpkinLeg(-0.14, orange, cuff)},
      rightLeg: {pivot: [0.14, 0.72, 0], parts: pumpkinLeg(0.14, orange, cuff)},
    },
  };
}

function pumpkinArm(side: number, orange: string, cuff: string, glove: string): Part[] {
  const x = 0.3 * side;
  return [
    {geo: capsule(0.075, 0.36), color: orange, pos: [x + 0.08 * side, 0.98, 0], rot: [0, 0, 0.42 * side]},
    {geo: torus(0.085, 0.035), color: cuff, pos: [x + 0.17 * side, 0.78, 0], rot: [HALF_PI, 0, 0.42 * side]},
    {geo: sphere(0.11, 14, 12), color: glove, pos: [x + 0.2 * side, 0.68, -0.02], scale: [0.95, 1.05, 0.8]},
    ...[-1, 0, 1].map((k): Part => ({geo: capsule(0.032, 0.08), color: glove, pos: [x + 0.2 * side + k * 0.05, 0.57, -0.05], rot: [0.3, 0, 0]})),
    {geo: capsule(0.034, 0.06), color: glove, pos: [x + 0.12 * side, 0.66, -0.08], rot: [0.8, 0, -0.6 * side]},
  ];
}

function pumpkinLeg(x: number, orange: string, boot: string): Part[] {
  return [
    {geo: capsule(0.08, 0.26), color: orange, pos: [x, 0.52, 0]},
    {geo: cyl(0.12, 0.13, 0.26, 14), color: boot, pos: [x, 0.17, 0]},
    {geo: sphere(0.13, 14, 10), color: boot, pos: [x, 0.07, -0.08], scale: [1, 0.55, 1.35]},
  ];
}
