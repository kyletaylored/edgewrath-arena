/**
 * Draws the crowd's gifts (crowdGifts.ts): the gift box, drumstick, goblet and
 * tomato, the tomato's splat, and a glowing ring under each gift that shows
 * where it will land and that it can be picked up. Shapes follow the
 * `arena_props` concept sheet. Each kind is one instanced mesh, so all of it
 * costs six draw calls at most.
 */

import {useFrame} from '@react-three/fiber';
import React, {useEffect, useMemo} from 'react';
import * as THREE from 'three';
import {bake} from './crowd';
import {
  crowdGifts,
  GIFT_LIFE,
  type GiftKind,
  MAX_GIFTS,
  MAX_SPLATS,
  SPLAT_LIFE,
  tomatoSplats,
} from './crowdGifts';
import {box, cyl, dome, type Part, ring, sphere, torus} from './crowdShapes';

const RED = '#ef4444';
const GOLD = '#facc15';
const TOMATO = '#e8402a';
const PULP = '#f05a28';
const SEED = '#fde68a';
const LEAF = '#16a34a';

function giftBoxParts(): Part[] {
  return [
    {geo: box(0.7, 0.56, 0.7), color: RED, pos: [0, 0.28, 0]},
    {geo: box(0.78, 0.14, 0.78), color: RED, pos: [0, 0.6, 0]},
    {geo: box(0.74, 0.6, 0.14), color: GOLD, pos: [0, 0.31, 0]},
    {geo: box(0.14, 0.6, 0.74), color: GOLD, pos: [0, 0.31, 0]},
    {geo: box(0.8, 0.16, 0.15), color: GOLD, pos: [0, 0.6, 0]},
    {geo: box(0.15, 0.16, 0.8), color: GOLD, pos: [0, 0.6, 0]},
    {geo: torus(0.13, 0.055), color: GOLD, pos: [-0.13, 0.78, 0], rot: [0, 0, 0.5]},
    {geo: torus(0.13, 0.055), color: GOLD, pos: [0.13, 0.78, 0], rot: [0, 0, -0.5]},
    {geo: sphere(0.08, 8, 6), color: GOLD, pos: [0, 0.72, 0]},
  ];
}

function drumstickParts(): Part[] {
  const MEAT = '#c8643a';
  const BONE = '#f5e6c8';
  return [
    {geo: sphere(0.3, 12, 10), color: MEAT, pos: [0, 0.3, 0.08], scale: [1, 0.85, 1.3]},
    {geo: cyl(0.065, 0.075, 0.42, 8), color: BONE, pos: [0, 0.34, -0.42], rot: [Math.PI / 2 - 0.25, 0, 0]},
    {geo: sphere(0.085, 8, 6), color: BONE, pos: [-0.06, 0.4, -0.64]},
    {geo: sphere(0.085, 8, 6), color: BONE, pos: [0.06, 0.4, -0.64]},
  ];
}

function gobletParts(): Part[] {
  const DRINK = '#b45309';
  return [
    {geo: cyl(0.2, 0.26, 0.07, 14), color: GOLD, pos: [0, 0.035, 0]},
    {geo: cyl(0.06, 0.08, 0.3, 8), color: GOLD, pos: [0, 0.21, 0]},
    {geo: sphere(0.09, 8, 6), color: GOLD, pos: [0, 0.3, 0]},
    {geo: cyl(0.3, 0.13, 0.4, 14), color: GOLD, pos: [0, 0.56, 0]},
    {geo: torus(0.29, 0.035), color: GOLD, pos: [0, 0.76, 0], rot: [Math.PI / 2, 0, 0]},
    {geo: cyl(0.26, 0.26, 0.02, 14), color: DRINK, pos: [0, 0.74, 0]},
  ];
}

/** Five leaves and a stem, for the tomato and its splat. */
function tomatoTop(y: number): Part[] {
  return [
    ...ring(5, 0.13, (x, z) => ({
      geo: sphere(0.16, 8, 5),
      color: LEAF,
      pos: [x, y, z] as [number, number, number],
      rot: [0, Math.atan2(x, z), 0] as [number, number, number],
      scale: [0.4, 0.22, 1] as [number, number, number],
    })),
    {geo: cyl(0.04, 0.05, 0.16, 6), color: LEAF, pos: [0, y + 0.08, 0]},
  ];
}

function tomatoParts(): Part[] {
  return [{geo: sphere(0.38, 14, 10), color: TOMATO, pos: [0, 0.33, 0], scale: [1, 0.86, 1]}, ...tomatoTop(0.62)];
}

/** A squashed tomato, per the regenerated concept: orange pulp, a bouncy outline, seeds and the stem on top. Never a puddle. */
function splatParts(): Part[] {
  const flat = (r: number) => sphere(r, 10, 4);
  const seeds: Part[] = [];
  for (let i = 0; i < 10; i++) {
    const a = i * 2.4;
    const d = 0.22 + (i % 3) * 0.2;
    seeds.push({geo: flat(0.06), color: SEED, pos: [Math.sin(a) * d, 0.08, Math.cos(a) * d], scale: [1, 0.35, 1.6], rot: [0, a, 0]});
  }
  return [
    {geo: cyl(0.72, 0.78, 0.06, 18), color: PULP, pos: [0, 0.03, 0]},
    ...ring(7, 0.78, (x, z) => ({geo: flat(0.3), color: PULP, pos: [x, 0.04, z] as [number, number, number], scale: [1, 0.18, 1] as [number, number, number]})),
    ...ring(5, 1.35, (x, z) => ({geo: flat(0.13), color: PULP, pos: [x, 0.03, z] as [number, number, number], scale: [1, 0.25, 1] as [number, number, number]}), 0.4, 0.4 + Math.PI * 2),
    ...ring(4, 0.5, (x, z) => ({geo: torus(0.12, 0.035, Math.PI), color: TOMATO, pos: [x, 0.09, z] as [number, number, number], rot: [-Math.PI / 2, 0, Math.atan2(x, z)] as [number, number, number]}), 0.8, 0.8 + Math.PI * 2),
    ...seeds,
    {geo: dome(0.14), color: TOMATO, pos: [0, 0.06, 0], scale: [1, 0.5, 1]},
    ...tomatoTop(0.13),
  ];
}


const GIFT_KINDS: GiftKind[] = ['box', 'drumstick', 'goblet', 'tomato'];
// Parsed once: reading a colour from a string every frame allocated garbage.
const MARKER_COLOR: Record<GiftKind, THREE.Color> = {
  box: new THREE.Color('#fde68a'),
  drumstick: new THREE.Color('#86efac'),
  goblet: new THREE.Color('#fde047'),
  tomato: new THREE.Color('#fdba74'),
};

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Color();

function instanced(geo: THREE.BufferGeometry, mat: THREE.Material, count: number) {
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.count = 0;
  mesh.visible = false;
  return mesh;
}

export function CrowdGifts() {
  const built = useMemo(() => {
    const group = new THREE.Group();
    const body = new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.55, metalness: 0});
    const metal = new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.35, metalness: 0.55});
    const glow = new THREE.MeshBasicMaterial({transparent: true, opacity: 0.7, depthWrite: false, toneMapped: false});
    const kinds = {
      box: instanced(bake(giftBoxParts(), [0, 0, 0]), body, MAX_GIFTS),
      drumstick: instanced(bake(drumstickParts(), [0, 0, 0]), body, MAX_GIFTS),
      goblet: instanced(bake(gobletParts(), [0, 0, 0]), metal, MAX_GIFTS),
      tomato: instanced(bake(tomatoParts(), [0, 0, 0]), body, MAX_GIFTS),
    } as Record<GiftKind, THREE.InstancedMesh>;
    const splat = instanced(bake(splatParts(), [0, 0, 0]), body, MAX_SPLATS);
    const markerGeo = new THREE.RingGeometry(0.55, 0.75, 28);
    markerGeo.rotateX(-Math.PI / 2);
    const marker = instanced(markerGeo, glow, MAX_GIFTS);
    for (let i = 0; i < MAX_GIFTS; i++) marker.setColorAt(i, _c.set('#ffffff'));
    for (const k of GIFT_KINDS) kinds[k].castShadow = true;
    group.add(...Object.values(kinds), splat, marker);
    return {group, kinds, splat, marker, materials: [body, metal, glow]};
  }, []);

  useEffect(
    () => () => {
      for (const m of [...Object.values(built.kinds), built.splat, built.marker]) m.geometry.dispose();
      for (const m of built.materials) m.dispose();
    },
    [built],
  );

  useFrame(({clock}) => {
    const t = clock.getElapsedTime();
    const counts: Record<GiftKind, number> = {box: 0, drumstick: 0, goblet: 0, tomato: 0};
    let markers = 0;
    for (const g of crowdGifts) {
      if (!g.active) continue;
      const mesh = built.kinds[g.kind];
      const flying = g.landed < 0;
      // Spins in the air, then settles with a slow turn; blinks out at the end of its wait.
      const rotY = flying ? g.t * g.spin : g.spin + t * 1.2;
      _e.set(flying ? g.t * g.spin * 0.6 : 0, rotY, 0);
      const fade = !flying && g.landed > GIFT_LIFE - 3 && Math.sin(t * 18) > 0 ? 0.001 : 1;
      const s = (g.kind === 'tomato' ? 1 : 1.15) * fade;
      _m.compose(_p.set(g.x, g.y, g.z), _q.setFromEuler(_e), _s.set(s, s, s));
      mesh.setMatrixAt(counts[g.kind]++, _m);
      // Landing ring: shows where it will come down, then pulses while it waits.
      const pulse = flying ? 0.7 + Math.min(1, g.t / g.flight) * 0.5 : 1.15 + Math.sin(t * 6) * 0.12;
      _e.set(0, 0, 0);
      _m.compose(_p.set(flying ? g.tx : g.x, 0.04, flying ? g.tz : g.z), _q.setFromEuler(_e), _s.set(pulse, 1, pulse));
      built.marker.setMatrixAt(markers, _m);
      built.marker.setColorAt(markers++, MARKER_COLOR[g.kind]);
    }
    for (const k of GIFT_KINDS) {
      const mesh = built.kinds[k];
      mesh.count = counts[k];
      mesh.visible = counts[k] > 0;
      mesh.instanceMatrix.needsUpdate = true;
    }
    built.marker.count = markers;
    built.marker.visible = markers > 0;
    built.marker.instanceMatrix.needsUpdate = true;
    if (built.marker.instanceColor) built.marker.instanceColor.needsUpdate = true;

    let n = 0;
    for (const s of tomatoSplats) {
      if (!s.active) continue;
      // Pops out flat on impact and shrinks away at the end.
      const grow = Math.min(1, s.age / 0.12);
      const shrink = Math.min(1, (SPLAT_LIFE - s.age) / 1.2);
      const k = Math.max(0.001, grow * shrink) * 1.1;
      _e.set(0, s.rotY, 0);
      _m.compose(_p.set(s.x, 0.01, s.z), _q.setFromEuler(_e), _s.set(k, 1, k));
      built.splat.setMatrixAt(n++, _m);
    }
    built.splat.count = n;
    built.splat.visible = n > 0;
    built.splat.instanceMatrix.needsUpdate = true;
  });

  return <primitive object={built.group} />;
}