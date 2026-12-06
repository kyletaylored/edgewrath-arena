/**
 * Shared pieces for the themed arenas (arenaForest.tsx, arenaFrost.tsx, arenaDungeon.tsx).
 * - The floor and wall colliders, placed exactly as in components/ColosseumEnvironment.tsx, so every arena plays the same.
 * - `Instances`: one instanced mesh from a list of matrices. Each theme bakes a whole wall segment
 *   (parapet, stands, column, trim) into one vertex-coloured geometry and repeats it round the ring,
 *   so the walls are a draw call or two instead of a hundred.
 * - Canvas textures, the outer terrain ring, the horizon haze, and soft glows (halos and light pools).
 * Everything here is made once per arena and disposed when it unmounts.
 */

import {useFrame} from '@react-three/fiber';
import {CuboidCollider, RigidBody} from '@react-three/rapier';
import React, {useEffect, useMemo, useRef} from 'react';
import * as THREE from 'three';
import type {Geometry} from './crowdShapes';
import {createSeededRandom} from './utils';

export type Mat4 = InstanceType<typeof THREE.Matrix4>;

export interface WallSeg {
  i: number;
  angle: number;
  x: number;
  z: number;
  segLen: number;
  hasBrazier: boolean;
  isFrontCutaway: boolean;
}

/** The same ring of wall segments as the colosseum (one about every 11 m, the front cut away for the camera). */
export function makeWallSegments(arenaR: number): WallSeg[] {
  const count = Math.max(16, Math.round(arenaR * 0.55));
  const segLen = (2 * Math.PI * (arenaR + 0.6)) / count;
  return Array.from({length: count}, (_, i) => {
    const angle = (i / count) * Math.PI * 2;
    const isFrontCutaway = Math.cos(angle) > 0.22;
    return {
      i,
      angle,
      x: Math.sin(angle) * (arenaR + 0.7),
      z: Math.cos(angle) * (arenaR + 0.7),
      segLen,
      hasBrazier: i % 3 === 0 && !isFrontCutaway,
      isFrontCutaway,
    };
  });
}

/** The floor slab and the wall barriers, identical to the colosseum's. */
export function ArenaColliders({arenaR, segments}: {arenaR: number; segments: WallSeg[]}) {
  return (
    <>
      <RigidBody type="fixed" friction={1} colliders={false}>
        <CuboidCollider args={[arenaR + 6, 1, arenaR + 6]} position={[0, -1, 0]} />
      </RigidBody>
      {segments.map((seg) => (
        <RigidBody key={seg.i} type="fixed" position={[seg.x, 0, seg.z]} rotation={[0, seg.angle, 0]} colliders={false}>
          <CuboidCollider args={[seg.segLen * 0.55, 4, 0.85]} position={[0, 2, 0]} />
        </RigidBody>
      ))}
    </>
  );
}

const _o = new THREE.Object3D();
const _seg = new THREE.Matrix4();

/** World matrix for a point in a wall segment's frame (x along the wall, z outward, y up). */
export function segMatrix(
  seg: WallSeg,
  pos: [number, number, number],
  rot: [number, number, number] = [0, 0, 0],
  scale: [number, number, number] = [1, 1, 1],
): Mat4 {
  _seg.makeRotationY(seg.angle).setPosition(seg.x, 0, seg.z);
  _o.position.set(...pos);
  _o.rotation.set(...rot);
  _o.scale.set(...scale);
  _o.updateMatrix();
  return new THREE.Matrix4().multiplyMatrices(_seg, _o.matrix);
}

/** World matrix for a free-standing piece. */
export function placeMatrix(x: number, y: number, z: number, rotY = 0, s = 1, sy = s): Mat4 {
  _o.position.set(x, y, z);
  _o.rotation.set(0, rotY, 0);
  _o.scale.set(s, sy, s);
  _o.updateMatrix();
  return _o.matrix.clone();
}

/** One instanced mesh; it owns and disposes its geometry and material. */
export function Instances({
  geometry,
  material,
  matrices,
  colors,
  castShadow = false,
  receiveShadow = true,
}: {
  geometry: Geometry;
  material: THREE.Material;
  matrices: Mat4[];
  /** Optional per-instance colour, multiplied into the vertex colours. */
  colors?: string[];
  castShadow?: boolean;
  receiveShadow?: boolean;
}) {
  const mesh = useMemo(() => {
    const m = new THREE.InstancedMesh(geometry, material, Math.max(1, matrices.length));
    matrices.forEach((mx, i) => m.setMatrixAt(i, mx));
    if (colors) matrices.forEach((_, i) => m.setColorAt(i, new THREE.Color(colors[i % colors.length])));
    m.count = matrices.length;
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
    return m;
    // colors is fixed per theme.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [geometry, material, matrices]);
  useEffect(() => () => mesh.dispose(), [mesh]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => material.dispose(), [material]);
  return <primitive object={mesh} castShadow={castShadow} receiveShadow={receiveShadow} />;
}

/** A vertex-coloured material for baked kits. */
export function kitMaterial(roughness = 0.88, metalness = 0, emissive = '#000000', emissiveIntensity = 0) {
  return new THREE.MeshStandardMaterial({vertexColors: true, roughness, metalness, emissive, emissiveIntensity});
}

/** A repeating canvas texture drawn by `draw` on a `size` square. */
export function canvasTexture(
  size: number,
  repeat: number,
  draw: (ctx: CanvasRenderingContext2D, rng: () => number, size: number) => void,
  seed = 2026,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, createSeededRandom(seed), size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Sprinkles `count` specks in the given colours. */
export function speckle(ctx: CanvasRenderingContext2D, rng: () => number, size: number, count: number, colors: string[], maxSize = 2.5) {
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = colors[Math.floor(rng() * colors.length)];
    const s = 1 + rng() * maxSize;
    ctx.fillRect(rng() * size, rng() * size, s, s);
  }
}

/** The floor disc under the arena (visual only; ArenaColliders holds the slab). */
export function ArenaFloor({arenaR, texture, roughness = 0.9}: {arenaR: number; texture: THREE.Texture; roughness?: number}) {
  useEffect(() => () => texture.dispose(), [texture]);
  return (
    <mesh position={[0, -0.5, 0]} receiveShadow>
      <cylinderGeometry args={[arenaR + 2.5, arenaR + 3.2, 1, 56]} />
      <meshStandardMaterial map={texture} roughness={roughness} metalness={0} />
    </mesh>
  );
}

/**
 * The ground ring outside the walls, rising into hills (or cave walls) with the distance.
 * `colorAt` gives each vertex a colour from its height (0..1) and a random value.
 */
export function OuterTerrain({
  arenaR,
  rise,
  seed,
  colorAt,
}: {
  arenaR: number;
  rise: number;
  seed: number;
  colorAt: (h: number, r: number, c: THREE.Color) => void;
}) {
  const geom = useMemo(() => {
    const g = new THREE.RingGeometry(arenaR + 2.5, arenaR + 44, 48, 10);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position;
    const rng = createSeededRandom(seed);
    const colors: number[] = [];
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const t = Math.max(0, (Math.hypot(x, z) - (arenaR + 3)) / 36);
      const n = rng();
      const y = (Math.sin(x * 0.14) * Math.cos(z * 0.14) * 3.8 * t + (n - 0.5) * 0.6 * t + t * 2.2) * rise;
      pos.setY(i, y - 0.5);
      colorAt(Math.min(1, t), n, c);
      colors.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    g.computeVertexNormals();
    return g;
    // colorAt is a fixed function per theme.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [arenaR, rise, seed]);
  useEffect(() => () => geom.dispose(), [geom]);
  return (
    <mesh geometry={geom} receiveShadow>
      <meshStandardMaterial vertexColors roughness={0.95} flatShading />
    </mesh>
  );
}

/** Horizon haze: a fading cylinder in the sky colour, so the terrain melts into the background. */
export function HazeRing({radius, height = 24, color}: {radius: number; height?: number; color: string}) {
  const texture = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 16;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    const gr = ctx.createLinearGradient(0, 256, 0, 0);
    const col = new THREE.Color(color);
    const rgb = `${Math.round(col.r * 255)}, ${Math.round(col.g * 255)}, ${Math.round(col.b * 255)}`;
    gr.addColorStop(0, `rgba(${rgb}, 1)`);
    gr.addColorStop(0.55, `rgba(${rgb}, 0.25)`);
    gr.addColorStop(1, `rgba(${rgb}, 0)`);
    ctx.fillStyle = gr;
    ctx.fillRect(0, 0, 16, 256);
    return new THREE.CanvasTexture(c);
  }, [color]);
  useEffect(() => () => texture.dispose(), [texture]);
  return (
    <mesh position={[0, height * 0.35, 0]}>
      <cylinderGeometry args={[radius, radius, height, 36, 1, true]} />
      <meshBasicMaterial map={texture} transparent side={THREE.DoubleSide} fog={false} depthWrite={false} />
    </mesh>
  );
}

let softDot: THREE.CanvasTexture | null = null;

/** A soft white dot shared by every glow (kept for the whole session, like lookdev's). */
export function softDotTexture(): THREE.CanvasTexture {
  if (softDot) return softDot;
  const size = 64;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.3, 'rgba(255,255,255,0.45)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  softDot = new THREE.CanvasTexture(c);
  softDot.colorSpace = THREE.SRGBColorSpace;
  return softDot;
}

export interface GlowSpot {
  x: number;
  y: number;
  z: number;
  /** Halo size; 0 for a light pool only. */
  size: number;
  /** Light pool size on the ground; 0 for none. */
  pool: number;
  phase: number;
}

const _q = new THREE.Quaternion();
const _flat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();

/**
 * Many fake lights in two draw calls: camera-facing additive halos that flicker, and soft pools on the ground.
 * Stands in for real point lights, which are costly on phones.
 */
export function GlowSpots({spots, color, poolOpacity = 0.35, flicker = 0.12}: {spots: GlowSpot[]; color: string; poolOpacity?: number; flicker?: number}) {
  const haloRef = useRef<THREE.InstancedMesh>(null);
  const built = useMemo(() => {
    const plane = new THREE.PlaneGeometry(1, 1);
    const halo = new THREE.MeshBasicMaterial({map: softDotTexture(), color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false});
    const pool = halo.clone();
    pool.opacity = poolOpacity;
    pool.toneMapped = true;
    const halos = spots.filter((s) => s.size > 0);
    const pools = spots.filter((s) => s.pool > 0).map((s) => {
      _p.set(s.x, 0.04, s.z);
      _s.set(s.pool, s.pool, 1);
      return new THREE.Matrix4().compose(_p, _flat, _s);
    });
    return {plane, halo, pool, poolGeo: plane.clone(), halos, pools};
  }, [spots, color, poolOpacity]);
  useEffect(
    () => () => {
      built.plane.dispose();
      built.halo.dispose();
    },
    [built],
  );
  useFrame(({camera, clock}) => {
    const mesh = haloRef.current;
    if (!mesh) return;
    const t = clock.getElapsedTime();
    _q.copy(camera.quaternion);
    built.halos.forEach((s, i) => {
      const k = s.size * (1 + Math.sin(t * 13 + s.phase) * flicker + Math.sin(t * 23 + s.phase * 2) * flicker * 0.5);
      _p.set(s.x, s.y, s.z);
      _s.set(k, k, k);
      _seg.compose(_p, _q, _s);
      mesh.setMatrixAt(i, _seg);
    });
    mesh.instanceMatrix.needsUpdate = true;
  });
  return (
    <>
      {built.halos.length > 0 && (
        <instancedMesh ref={haloRef} args={[built.plane, built.halo, built.halos.length]} renderOrder={10} frustumCulled={false} />
      )}
      {built.pools.length > 0 && (
        <Instances geometry={built.poolGeo} material={built.pool} matrices={built.pools} castShadow={false} receiveShadow={false} />
      )}
    </>
  );
}
