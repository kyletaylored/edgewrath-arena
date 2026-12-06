/**
 * Crowd rendering for the horde enemies (skeletons, goblins, brutes, and the newer kinds in enemyKinds.ts).
 *
 * Each enemy kind is a small rig (defined in crowdRigs.ts): a root plus a few bones (legs, arms). Every
 * bone's parts are baked into one vertex-coloured geometry per material and
 * drawn with an InstancedMesh, so a kind costs the same handful of draw calls
 * whether 3 or 150 of them are on screen. Game.tsx calls `sync()` once per
 * frame after the enemy AI step; the renderer animates walk cycles, action moves,
 * recoil and hit flash from the simulation state alone. Action moves are read
 * from `attackCd`: a wind-up as it runs out while the enemy stands in reach,
 * and the move itself when it jumps back up (the moment the simulation scores).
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
import {archerRig, shieldBearerRig} from './crowdArchers';
import {batImpRig, pumpkinBomberRig} from './crowdCritters';
import {isNewKind, type NewKind} from './enemyKinds';
import {ArcherAimLines} from './enemyKindsView';
import {tintMaterial, useArenaTheme} from './arenaThemes';

export type CrowdKind = 'skeleton' | 'goblin' | 'brute' | NewKind;

export function isCrowdKind(kind: string): kind is CrowdKind {
  return kind === 'skeleton' || kind === 'goblin' || kind === 'brute' || isNewKind(kind);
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
  /** Seconds until the next attack; optional so callers without attacks still type-check. */
  attackCd?: number;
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
/** Length of an action move, from wind-up to back at rest. */
const ATTACK_SEC = 0.42;
/** Length of the recoil after being bumped. */
const STAGGER_SEC = 0.4;

/**
 * Per-kind action poses (main-arm pitch in radians; positive lifts the arm
 * forward and up) and body motion: how far the whole body steps in, how much it
 * leans into the move, and how long before the move the wind-up starts.
 */
interface AttackMotion {
  windupArm: number;
  strikeArm: number;
  /** Other-arm pitch during the move: shield up for the skeleton, a balancing arm for the others. */
  offArm: number;
  lunge: number;
  lean: number;
  windupSec: number;
  /** Extra squash at the end of the move, for the big enemy. */
  impact: number;
}

const ATTACKS: Record<CrowdKind, AttackMotion> = {
  // Arm drawn back, then a quick step in behind the raised shield.
  skeleton: {windupArm: -0.75, strikeArm: 0.5, offArm: 0.7, lunge: 0.24, lean: -0.2, windupSec: 0.3, impact: 0},
  // Arm raised over the shoulder, then a quick overhead swing.
  goblin: {windupArm: 2.2, strikeArm: -0.25, offArm: 0.5, lunge: 0.16, lean: -0.22, windupSec: 0.28, impact: 0.04},
  // Slow, obvious arm raise, then a big downward swing with a squash at the end.
  brute: {windupArm: 2.5, strikeArm: -0.45, offArm: 0.6, lunge: 0.1, lean: -0.3, windupSec: 0.55, impact: 0.1},
  // Bow arm up and the string hand drawn to the chest over the whole draw, then the release.
  archer: {windupArm: 1.25, strikeArm: 0.4, offArm: 0.95, lunge: 0, lean: 0.08, windupSec: 0.8, impact: 0},
  // A quick dive at the target.
  bat: {windupArm: 0.3, strikeArm: -0.3, offArm: 0.3, lunge: 0.4, lean: -0.45, windupSec: 0.2, impact: 0},
  // Both arms thrown up while the fuse burns.
  bomber: {windupArm: 2.6, strikeArm: 2.6, offArm: 2.6, lunge: 0, lean: 0.12, windupSec: 0.9, impact: 0.12},
  // A shove forward with the barrel.
  shield: {windupArm: 0.5, strikeArm: -0.2, offArm: 0.5, lunge: 0.3, lean: -0.22, windupSec: 0.35, impact: 0.06},
};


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
  prevCd: number;
  /** Smoothed 0..1 wind-up amount while the attack cooldown runs out. */
  ready: number;
  /** Seconds since the current move started (ATTACK_SEC when idle) and the wind-up amount it started from. */
  atk: number;
  atkFrom: number;
  prevHit: number;
  /** Seconds since the last bump (STAGGER_SEC when idle) and which way it twisted the body. */
  stagger: number;
  staggerSide: number;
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
      archer: buildRig(archerRig(), materials, group),
      bat: buildRig(batImpRig(), materials, group),
      bomber: buildRig(pumpkinBomberRig(), materials, group),
      shield: buildRig(shieldBearerRig(), materials, group),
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

  // The horde takes on the arena's colours (frosty in the snow, mossy in the forest, ash-grey in the crypt).
  const foeTint = useArenaTheme().foeTint;
  useEffect(() => {
    tintMaterial(built.materials.body, foeTint);
    tintMaterial(built.materials.metal, foeTint);
  }, [built, foeTint]);

  useImperativeHandle(
    handleRef,
    () => ({
      sync(enemies, dt) {
        const counts: Record<CrowdKind, number> = {skeleton: 0, goblin: 0, brute: 0, archer: 0, bat: 0, bomber: 0, shield: 0};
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
            st = {
              px: e.x,
              pz: e.z,
              phase: Math.random() * Math.PI * 2,
              walk: 0,
              dead: 0,
              prevCd: e.attackCd ?? 0,
              ready: 0,
              atk: ATTACK_SEC,
              atkFrom: 0,
              prevHit: 0,
              stagger: STAGGER_SEC,
              staggerSide: 1,
            };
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
          const am = ATTACKS[e.kind];

          // Action: wind up as the cooldown runs out while standing in reach, play the move when it resets.
          const cd = e.attackCd ?? 0;
          const alive = st.dead === 0;
          if (alive && cd > st.prevCd + 0.2) {
            st.atk = 0;
            st.atkFrom = st.ready;
          }
          st.prevCd = cd;
          const readyTarget = alive && cd > 0 && cd < am.windupSec ? (1 - cd / am.windupSec) * Math.max(0, 1 - walk * 1.6) : 0;
          st.ready += (readyTarget - st.ready) * Math.min(1, dt * 12);
          if (st.atk < ATTACK_SEC) st.atk += dt;
          // Move timeline: finish any missing wind-up, snap to the move pose, hold, then recover.
          const tw = 0.06 * (1 - st.atkFrom);
          const ta = st.atk;
          let windup = st.ready;
          let strike = 0;
          let recover = 0;
          if (ta < ATTACK_SEC) {
            windup = ta < tw ? lerp(st.atkFrom, 1, easeOut(ta / tw)) : 1;
            strike = ta < tw ? 0 : easeIn((ta - tw) / 0.08);
            recover = ta < tw + 0.15 ? 0 : easeInOut((ta - tw - 0.15) / (ATTACK_SEC - tw - 0.15));
          }
          // How far into the move the body is: rises with the move, falls with the recovery.
          const blow = strike * (1 - recover);
          const landed = ta < ATTACK_SEC && ta > tw + 0.06 ? 1 - recover : 0;

          // Recoil: a snap back and twist on each bump, settling with a small wobble.
          if (alive && e.hitFlash > st.prevHit + 0.01) {
            st.stagger = 0;
            st.staggerSide = Math.random() < 0.5 ? -1 : 1;
          }
          st.prevHit = e.hitFlash;
          if (st.stagger < STAGGER_SEC) st.stagger += dt;
          const sg = st.stagger;
          const stag = sg >= STAGGER_SEC ? 0 : sg < 0.06 ? easeOut(sg / 0.06) : Math.exp(-(sg - 0.06) * 9) * Math.cos((sg - 0.06) * 14);
          // A move in progress wins over the recoil for the arms, so a bump doesn't cancel it visually.
          const armStag = stag * (1 - blow);

          // Root: position, facing, walk bob, lean and sway, step-in, recoil, hit hop and squash, death pop.
          const d = Math.min(1, st.dead / DEATH_SEC);
          const pop = d === 0 ? 1 : d < 0.3 ? 1 + 0.25 * (d / 0.3) : 1.25 * (1 - (d - 0.3) / 0.7);
          const s = rig.scale * pop;
          // Positive forward moves along the facing (-Z in model space); the recoil pushes back.
          const fwd = (am.lunge * blow - 0.12 * stag) * rig.scale;
          const fx = -Math.sin(e.rotY) * fwd;
          const fz = -Math.cos(e.rotY) * fwd;
          const squash = 0.12 * hit + am.impact * landed;
          _root.compose(
            _v.set(
              e.x + fx,
              Math.abs(swing) * rig.bob * walk + 0.14 * hit + Math.sin(d * Math.PI) * 0.35 + (rig.hover ?? 0) * (1 - d) * (1 + 0.08 * Math.sin(st.phase * 0.25)),
              e.z + fz,
            ),
            _q.setFromEuler(
              _e.set(
                -d * 1.1 - 0.07 * walk + am.lean * blow + 0.12 * windup * (1 - strike) + 0.32 * stag,
                e.rotY + 0.25 * st.staggerSide * stag - 0.15 * windup * (1 - strike) + 0.12 * blow,
                swing * 0.05 * walk + 0.12 * st.staggerSide * stag,
                'YXZ',
              ),
            ),
            _s.set(s * (1 + squash * 0.66), s * (1 - squash), s * (1 + squash * 0.66)),
          );
          _flash.setScalar(1 + 2.2 * hit);

          for (const b of bones) {
            let m = _root;
            if (b.name !== 'root') {
              let rx = 0;
              let rz = 0;
              if (b.name === 'leftLeg') rx = swing * rig.legSwing * walk + 0.35 * blow - 0.2 * stag;
              else if (b.name === 'rightLeg') rx = -swing * rig.legSwing * walk - 0.25 * blow + 0.15 * stag;
              else if (b.name === 'leftArm') {
                const base = -swing * rig.armSwing * walk * 0.6;
                rx = lerp(base, am.offArm, Math.max(windup * (1 - recover), blow)) - 0.6 * armStag;
                rz = -0.45 * armStag;
              } else {
                const base = -0.35 + swing * rig.armSwing * (0.4 + 0.6 * walk);
                const posed = lerp(lerp(base, am.windupArm, windup), am.strikeArm, strike);
                rx = lerp(posed, base, recover) - 0.6 * armStag;
                rz = 0.45 * armStag;
              }
              // Flyers beat their wings (the arm bones) up and down in the body's plane.
              if (rig.flap && (b.name === 'leftArm' || b.name === 'rightArm')) rz += (b.name === 'leftArm' ? -1 : 1) * Math.sin(st.phase) * rig.flap;
              _local.compose(b.pivot, _q.setFromEuler(_e.set(rx, 0, rz)), _one);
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

  return (
    <>
      <primitive object={built.group} />
      <ArcherAimLines />
    </>
  );
}


const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
const clamp01 = (u: number) => Math.min(1, Math.max(0, u));
function easeIn(u: number) {
  u = clamp01(u);
  return u * u * u;
}
function easeOut(u: number) {
  u = 1 - clamp01(u);
  return 1 - u * u * u;
}
function easeInOut(u: number) {
  u = clamp01(u);
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
}