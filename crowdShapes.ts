/**
 * Shared building blocks for crowd rigs: the rig types used by crowd.tsx and
 * the primitive shape helpers that crowdRigs.ts and crowdGoblins.ts build
 * enemies from.
 */

import * as THREE from 'three';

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
  /** Flyers only: height the body floats at, and how far the arm bones (wings) flap up and down. */
  hover?: number;
  flap?: number;
  bones: Partial<Record<BoneName, Bone>>;
}

export const sphere = (r: number, w = 16, h = 12) => new THREE.SphereGeometry(r, w, h);
export const dome = (r: number) => new THREE.SphereGeometry(r, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.5);
export const capsule = (r: number, len: number) => new THREE.CapsuleGeometry(r, len, 4, 10);
export const cyl = (rt: number, rb: number, h: number, seg = 12) => new THREE.CylinderGeometry(rt, rb, h, seg);
export const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
export const cone = (r: number, h: number, seg = 8) => new THREE.ConeGeometry(r, h, seg);
export const torus = (r: number, tube: number, arc = Math.PI * 2) => new THREE.TorusGeometry(r, tube, 6, 20, arc);
/** `count` parts evenly spaced on a circle of radius `r` (in the XY plane), from angle a0 to a1. */
export function ring(count: number, r: number, make: (x: number, y: number) => Part, a0 = 0, a1 = Math.PI * 2): Part[] {
  const full = Math.abs(a1 - a0 - Math.PI * 2) < 1e-6;
  const steps = full ? count : count - 1;
  return Array.from({length: count}, (_, i) => {
    const a = a0 + ((a1 - a0) * i) / Math.max(1, steps);
    return make(Math.sin(a) * r, Math.cos(a) * r);
  });
}

export const HALF_PI = Math.PI / 2;