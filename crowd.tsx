/**
 * Crowd rendering for the horde enemies (skeletons, goblins, brutes).
 *
 * Each enemy kind is a small rig (defined in crowdRigs.ts): a root plus a few bones (legs, arms). Every
 * bone's parts are baked into one vertex-coloured geometry per material and
 * drawn with an InstancedMesh, so a kind costs the same handful of draw calls
 * whether 3 or 150 of them are on screen. Game.tsx calls `sync()` once per
 * frame after the enemy AI step; the renderer animates walk cycles, hit
 * squash and hit flash from the simulation state alone.
 *
 * Also exports SpatialGrid, a uniform-grid neighbour lookup that replaces the
 * all-pairs enemy separation loop.
 */

import React, {useEffect, useImperativeHandle, useMemo} from 'react';
import * as THREE from 'three';
import {
  type BoneName,
  type Geometry,
  goblinRig,
  type MaterialKey,
  type Part,
  type Rig,
  skeletonRig,
  type Vec3,
} from './crowdRigs';

export type CrowdKind = 'skeleton' | 'goblin' | 'brute';

export function isCrowdKind(kind: string): kind is CrowdKind {
  return kind === 'skeleton' || kind === 'goblin' || kind === 'brute';
}

/** The subset of Game.tsx's EnemyRuntime the crowd needs. */
export interface CrowdEnemy {
  kind: string;
  x: number;
  z: number;
  rotY: number;
  hitFlash: number;
  speed: number;
  alive: boolean;
}

export interface CrowdHandle {
  sync: (enemies: ReadonlyArray<CrowdEnemy>, dt: number) => void;
}

/** Max simultaneous enemies drawn per kind. */
const CROWD_CAPACITY = 160;
/** Matches the hitFlash duration Game.tsx sets on a hit. */
const HIT_FLASH_SEC = 0.14;
/** Length of the pop-and-tip-over played when an enemy dies. */
const DEATH_SEC = 0.24;

// ============================================================================
// Spatial grid
// ============================================================================

/** Uniform grid over the XZ plane for neighbour queries. */
export class SpatialGrid {
  private cells = new Map<number, number[]>();
  private pool: number[][] = [];
  private scratch: number[] = [];
  private maxRadius = 0;

  constructor(private cellSize = 2.5) {}

  private key(cx: number, cz: number) {
    return (cx + 4096) * 8192 + (cz + 4096);
  }

  rebuild(items: ReadonlyArray<{x: number; z: number; radius: number; alive: boolean}>) {
    for (const list of this.cells.values()) {
      list.length = 0;
      this.pool.push(list);
    }
    this.cells.clear();
    this.maxRadius = 0;
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (!it.alive) continue;
      const k = this.key(Math.floor(it.x / this.cellSize), Math.floor(it.z / this.cellSize));
      let list = this.cells.get(k);
      if (!list) {
        list = this.pool.pop() ?? [];
        this.cells.set(k, list);
      }
      list.push(i);
      if (it.radius > this.maxRadius) this.maxRadius = it.radius;
    }
  }

  /** Largest radius among the items in the last rebuild. */
  get largestRadius() {
    return this.maxRadius;
  }

  /**
   * Indices of items in cells within `range` of (x, z). A superset, so callers
   * still check distance. The returned array is reused by the next call.
   */
  near(x: number, z: number, range: number): readonly number[] {
    const out = this.scratch;
    out.length = 0;
    const cs = this.cellSize;
    const x0 = Math.floor((x - range) / cs);
    const x1 = Math.floor((x + range) / cs);
    const z0 = Math.floor((z - range) / cs);
    const z1 = Math.floor((z + range) / cs);
    for (let cx = x0; cx <= x1; cx++) {
      for (let cz = z0; cz <= z1; cz++) {
        const list = this.cells.get(this.key(cx, cz));
        if (list) for (let n = 0; n < list.length; n++) out.push(list[n]);
      }
    }
    return out;
  }
}

// ============================================================================
// Geometry baking
// ============================================================================

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _v = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Color();

/** Merge parts into one indexed geometry with per-vertex colour, relative to `pivot`. */
export function bake(parts: Part[], pivot: Vec3): Geometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  for (const part of parts) {
    const g = part.geo.clone();
    const [px, py, pz] = part.pos ?? [0, 0, 0];
    _m.compose(
      _v.set(px - pivot[0], py - pivot[1], pz - pivot[2]),
      _q.setFromEuler(_e.set(...(part.rot ?? [0, 0, 0]))),
      _s.set(...(part.scale ?? [1, 1, 1])),
    );
    g.applyMatrix4(_m);
    const pos = g.getAttribute('position');
    const nor = g.getAttribute('normal');
    const base = positions.length / 3;
    _c.set(part.color);
    for (let i = 0; i < pos.count; i++) {
      positions.push(pos.getX(i), pos.getY(i), pos.getZ(i));
      normals.push(nor.getX(i), nor.getY(i), nor.getZ(i));
      colors.push(_c.r, _c.g, _c.b);
    }
    const idx = g.getIndex();
    if (idx) for (let i = 0; i < idx.count; i++) indices.push(base + idx.getX(i));
    else for (let i = 0; i < pos.count; i++) indices.push(base + i);
    g.dispose();
    part.geo.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  out.setIndex(indices);
  out.computeBoundingSphere();
  return out;
}

interface BuiltBone {
  name: BoneName;
  pivot: THREE.Vector3;
  meshes: THREE.InstancedMesh[];
}

interface BuiltRig {
  rig: Rig;
  bones: BuiltBone[];
  meshes: THREE.InstancedMesh[];
}

export function createMaterials(): Record<MaterialKey, THREE.Material> {
  const glow = new THREE.MeshBasicMaterial({vertexColors: true, toneMapped: false});
  // Push the eyes past the bloom threshold without clipping their hue to white.
  glow.color.setScalar(1.7);
  return {
    body: new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.72, metalness: 0}),
    // Painted-vinyl steel, matching the concept art, rather than mirror chrome.
    metal: new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.5, metalness: 0.35}),
    glow,
  };
}

function buildRig(rig: Rig, materials: Record<MaterialKey, THREE.Material>, group: THREE.Group): BuiltRig {
  const bones: BuiltBone[] = [];
  const meshes: THREE.InstancedMesh[] = [];
  const white = new THREE.Color(1, 1, 1);
  for (const name of Object.keys(rig.bones) as BoneName[]) {
    const bone = rig.bones[name]!;
    const pivot: Vec3 = name === 'root' ? [0, 0, 0] : bone.pivot;
    const built: BuiltBone = {name, pivot: new THREE.Vector3(...pivot), meshes: []};
    for (const key of ['body', 'metal', 'glow'] as MaterialKey[]) {
      const parts = bone.parts.filter((p) => (p.mat ?? 'body') === key);
      if (!parts.length) continue;
      const mesh = new THREE.InstancedMesh(bake(parts, pivot), materials[key], CROWD_CAPACITY);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      for (let i = 0; i < CROWD_CAPACITY; i++) mesh.setColorAt(i, white);
      mesh.castShadow = key !== 'glow';
      mesh.frustumCulled = false;
      mesh.count = 0;
      mesh.visible = false;
      group.add(mesh);
      built.meshes.push(mesh);
      meshes.push(mesh);
    }
    bones.push(built);
  }
  return {rig, bones, meshes};
}

// ============================================================================
// Renderer
// ============================================================================

interface AnimState {
  px: number;
  pz: number;
  phase: number;
  walk: number;
  /** Seconds since death; 0 while alive. */
  dead: number;
}

const _root = new THREE.Matrix4();
const _local = new THREE.Matrix4();
const _world = new THREE.Matrix4();
const _one = new THREE.Vector3(1, 1, 1);
const _flash = new THREE.Color();

export function CrowdRenderer({handleRef}: {handleRef: React.Ref<CrowdHandle>}) {
  const built = useMemo(() => {
    const group = new THREE.Group();
    const materials = createMaterials();
    const rigs: Record<CrowdKind, BuiltRig> = {
      skeleton: buildRig(skeletonRig(), materials, group),
      goblin: buildRig(goblinRig(false), materials, group),
      brute: buildRig(goblinRig(true), materials, group),
    };
    return {group, materials, rigs, states: new WeakMap<CrowdEnemy, AnimState>()};
  }, []);

  useEffect(
    () => () => {
      for (const r of Object.values(built.rigs)) for (const m of r.meshes) m.geometry.dispose();
      for (const m of Object.values(built.materials)) m.dispose();
    },
    [built],
  );

  useImperativeHandle(
    handleRef,
    () => ({
      sync(enemies, dt) {
        const counts: Record<CrowdKind, number> = {skeleton: 0, goblin: 0, brute: 0};
        const safeDt = Math.max(dt, 1e-4);
        for (const e of enemies) {
          if (!isCrowdKind(e.kind)) continue;
          let st = built.states.get(e);
          if (!e.alive) {
            // Play a short death pop, then stop drawing the enemy.
            if (!st || st.dead >= DEATH_SEC) continue;
            st.dead += dt;
          }
          const idx = counts[e.kind];
          if (idx >= CROWD_CAPACITY) continue;
          counts[e.kind] = idx + 1;
          const {rig, bones} = built.rigs[e.kind];

          if (!st) {
            st = {px: e.x, pz: e.z, phase: Math.random() * Math.PI * 2, walk: 0, dead: 0};
            built.states.set(e, st);
          }
          const moved = Math.hypot(e.x - st.px, e.z - st.pz) / safeDt;
          st.px = e.x;
          st.pz = e.z;
          const targetWalk = Math.min(1, moved / Math.max(0.5, e.speed));
          st.walk += (targetWalk - st.walk) * Math.min(1, dt * 10);
          st.phase += dt * rig.walkRate * (0.3 + 0.7 * st.walk);
          const walk = st.walk;
          const swing = Math.sin(st.phase);
          const hit = Math.min(1, Math.max(0, e.hitFlash / HIT_FLASH_SEC));

          // Root: position, facing, walk bob and sway, hit hop and squash, death pop.
          const d = Math.min(1, st.dead / DEATH_SEC);
          const pop = d === 0 ? 1 : d < 0.3 ? 1 + 0.25 * (d / 0.3) : 1.25 * (1 - (d - 0.3) / 0.7);
          const s = rig.scale * pop;
          _root.compose(
            _v.set(e.x, Math.abs(swing) * rig.bob * walk + 0.14 * hit + Math.sin(d * Math.PI) * 0.35, e.z),
            _q.setFromEuler(_e.set(-d * 1.1, e.rotY, swing * 0.05 * walk, 'YXZ')),
            _s.set(s * (1 + 0.08 * hit), s * (1 - 0.12 * hit), s * (1 + 0.08 * hit)),
          );
          _flash.setScalar(1 + 2.2 * hit);

          for (const b of bones) {
            let m = _root;
            if (b.name !== 'root') {
              let rx = 0;
              if (b.name === 'leftLeg') rx = swing * rig.legSwing * walk;
              else if (b.name === 'rightLeg') rx = -swing * rig.legSwing * walk;
              else if (b.name === 'leftArm') rx = -swing * rig.armSwing * walk * 0.6;
              else rx = -0.35 + swing * rig.armSwing * (0.4 + 0.6 * walk);
              _local.compose(b.pivot, _q.setFromEuler(_e.set(rx, 0, 0)), _one);
              m = _world.multiplyMatrices(_root, _local);
            }
            for (const mesh of b.meshes) {
              mesh.setMatrixAt(idx, m);
              mesh.setColorAt(idx, _flash);
            }
          }
        }

        for (const kind of Object.keys(built.rigs) as CrowdKind[]) {
          const n = counts[kind];
          for (const mesh of built.rigs[kind].meshes) {
            mesh.count = n;
            mesh.visible = n > 0;
            if (n > 0) {
              mesh.instanceMatrix.needsUpdate = true;
              if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
            }
          }
        }
      },
    }),
    [built],
  );

  return <primitive object={built.group} />;
}