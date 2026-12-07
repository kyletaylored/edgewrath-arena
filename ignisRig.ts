/**
 * Ignis Rex's skeleton. The converted model (modelIgnisRex.ts) is one solid mesh, so this splits it into moving
 * parts when it loads: each vertex is sorted into a part by where it sits (legs, arms, wings, neck, head, tail),
 * then the weights are blended over the triangles next to each border so the joints bend instead of tearing.
 * The result is a skinned mesh with 14 bones that ignisRex.tsx poses every frame.
 *
 * Everything here is in the body's own frame: the model turned so its body faces -Z (the game's forward), with
 * +X on its right, +Y up, and its feet at the source model's lowest point.
 */

import * as THREE from 'three';
import {type Geometry} from './crowdShapes';

type Bone = InstanceType<typeof THREE.Bone>;

export const BONE_NAMES = ['hips', 'chest', 'neck', 'head', 'armL', 'foreL', 'armR', 'foreR', 'wingL', 'wingR', 'legL', 'legR', 'tail1', 'tail2'] as const;
export type BoneName = (typeof BONE_NAMES)[number];
const B = Object.fromEntries(BONE_NAMES.map((n, i) => [n, i])) as Record<BoneName, number>;
const PARENT: number[] = [-1, B.hips, B.chest, B.neck, B.chest, B.armL, B.chest, B.armR, B.chest, B.chest, B.hips, B.hips, B.hips, B.tail1];
/** Joint positions in the body frame, measured on the model. */
const PIVOT: [number, number, number][] = [
  [0, -0.2, -0.08],
  [0, -0.02, -0.07],
  [0.01, 0.15, -0.1],
  [0.02, 0.23, -0.13],
  [-0.19, 0.04, -0.17],
  [-0.245, -0.1, -0.23],
  [0.2, 0.04, -0.05],
  [0.245, -0.09, -0.05],
  [-0.15, 0.21, -0.01],
  [0.14, 0.19, -0.01],
  [-0.08, -0.27, -0.12],
  [0.1, -0.27, -0.07],
  [-0.08, -0.3, 0.1],
  [-0.2, -0.33, 0.25],
];
/** The source model faces +X; this turn points its body down -Z. Its head is turned a further HEAD_TURN to the side. */
export const BODY_TURN = 1.742;
export const HEAD_TURN = 0.458;

/** Which part a vertex belongs to, before blending. */
function partOf(x: number, y: number, z: number): number {
  const ax = Math.abs(x);
  const head = y > 0.2 && ax < 0.16 && z < 0.06;
  if (head) return B.head;
  if (y > 0.13 && y <= 0.2 && ax < 0.16 && z < 0.05) return B.neck;
  if (y > 0.08 && ax > 0.13 && z > -0.08) return x < 0 ? B.wingL : B.wingR;
  if (ax > 0.165 && y < 0.09 && y > -0.32 && z < 0.08) {
    if (x < 0) return y < -0.1 ? B.foreL : B.armL;
    return y < -0.09 ? B.foreR : B.armR;
  }
  if (z > 0.1 && y < -0.18) return z > 0.25 ? B.tail2 : B.tail1;
  if (y < -0.26 && z < 0.1) return x < 0 ? B.legL : B.legR;
  return y < -0.12 ? B.hips : B.chest;
}

/** Blends one-part weights with the neighbouring vertices `rounds` times, so each joint bends over a band of triangles. */
function blendWeights(n: number, index: ArrayLike<number>, w: Float32Array, rounds: number) {
  const nb: number[][] = Array.from({length: n}, () => []);
  for (let i = 0; i < index.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      const a = index[i + k];
      const b = index[i + ((k + 1) % 3)];
      nb[a].push(b);
      nb[b].push(a);
    }
  }
  const nbones = BONE_NAMES.length;
  let cur = w;
  for (let r = 0; r < rounds; r++) {
    const next = new Float32Array(cur.length);
    for (let v = 0; v < n; v++) {
      const list = nb[v];
      for (let j = 0; j < nbones; j++) {
        let sum = 0;
        for (const u of list) sum += cur[u * nbones + j];
        next[v * nbones + j] = 0.5 * cur[v * nbones + j] + (0.5 * sum) / Math.max(1, list.length);
      }
    }
    cur = next;
  }
  return cur;
}

export interface IgnisRig {
  mesh: InstanceType<typeof THREE.SkinnedMesh>;
  bones: Bone[];
  /** Model height (feet to horns) and how far the feet sit below the body frame's origin. */
  height: number;
  minY: number;
  /** Turns a point of the source model into the head bone's frame (for the eyes). */
  headFrame: {position: THREE.Vector3; rotationY: number};
}

/** Turns the decoded model (in its source frame) into Ignis Rex's skinned mesh and skeleton. */
export function buildIgnisRig(source: Geometry, material: THREE.Material): IgnisRig {
  const geo = source.clone();
  geo.computeBoundingBox();
  const box = geo.boundingBox!;
  const centre = new THREE.Vector3((box.min.x + box.max.x) / 2, 0, (box.min.z + box.max.z) / 2);
  geo.translate(-centre.x, 0, -centre.z);
  geo.rotateY(BODY_TURN);
  geo.computeVertexNormals();
  const pos = geo.getAttribute('position');
  const n = pos.count;
  const nbones = BONE_NAMES.length;
  const one = new Float32Array(n * nbones);
  for (let v = 0; v < n; v++) one[v * nbones + partOf(pos.getX(v), pos.getY(v), pos.getZ(v))] = 1;
  const w = blendWeights(n, geo.getIndex()!.array, one, 2);

  // Keep each vertex's four strongest bones.
  const skinIndex = new Uint16Array(n * 4);
  const skinWeight = new Float32Array(n * 4);
  for (let v = 0; v < n; v++) {
    const order = Array.from({length: nbones}, (_, j) => j).sort((a, b) => w[v * nbones + b] - w[v * nbones + a]);
    let total = 0;
    for (let k = 0; k < 4; k++) total += w[v * nbones + order[k]];
    for (let k = 0; k < 4; k++) {
      skinIndex[v * 4 + k] = order[k];
      skinWeight[v * 4 + k] = w[v * nbones + order[k]] / (total || 1);
    }
  }
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndex, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeight, 4));

  const bones = BONE_NAMES.map((name) => {
    const b = new THREE.Bone();
    b.name = name;
    return b;
  });
  bones.forEach((b, i) => {
    const p = PIVOT[i];
    const q = PARENT[i] >= 0 ? PIVOT[PARENT[i]] : [0, 0, 0];
    b.position.set(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
    if (PARENT[i] >= 0) bones[PARENT[i]].add(b);
  });
  const mesh = new THREE.SkinnedMesh(geo, material);
  mesh.add(bones[0]);
  mesh.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(bones));
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  mesh.receiveShadow = true;

  // The eyes are placed in the source model's coordinates: centre, turn, then measure from the head joint.
  const head = new THREE.Vector3(...PIVOT[B.head]);
  const shift = centre.clone().negate().applyAxisAngle(new THREE.Vector3(0, 1, 0), BODY_TURN).sub(head);
  return {mesh, bones, height: box.max.y - box.min.y, minY: box.min.y, headFrame: {position: shift, rotationY: BODY_TURN}};
}
