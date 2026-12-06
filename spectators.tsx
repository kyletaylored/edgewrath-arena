/**
 * Spectators: the six bean-shaped team fans from the `spectators` concept
 * sheet, filling the two tiers of stands in components/ColosseumEnvironment.tsx.
 * The front of the arena is cut away for the camera, so they sit only in the
 * back and side stands.
 *
 * Cheap enough for a few hundred: each team's body (with its face and hat) is
 * one instanced mesh, all arms share one, and all flags share another, so
 * the whole crowd is eight draw calls, and the Potato quality tier seats
 * fewer of them. They bob and wave all the time, and
 * Crowd Hype (crowdHype.ts) makes them jump and cheer; when the crowd goes
 * wild a stadium wave runs around the stands.
 */

import {useFrame} from '@react-three/fiber';
import React, {useEffect, useMemo} from 'react';
import * as THREE from 'three';
import {bake} from './crowd';
import {crowdHype} from './crowdHype';
import {useQuality} from './quality';
import {box, cyl, type Part, type Vec3} from './crowdShapes';

const SKIN = '#f2c9a0';
const INK = '#1f1f1f';
const TEAMS = ['#ef4444', '#3b82f6', '#22c55e', '#a855f7', '#facc15', '#f97316'] as const;
const SHOULDER_X = 0.3;
// Low-poly shapes: the stands are far from the camera and there are a few hundred fans.
const capsule = (r: number, len: number) => new THREE.CapsuleGeometry(r, len, 2, 7);
const sphere = (r: number, w = 7, h = 5) => new THREE.SphereGeometry(r, w, h);
const dome = (r: number) => new THREE.SphereGeometry(r, 8, 3, 0, Math.PI * 2, 0, Math.PI * 0.5);
const cone = (r: number, h: number, seg = 6) => new THREE.ConeGeometry(r, h, seg);
const torus = (r: number, tube: number) => new THREE.TorusGeometry(r, tube, 3, 9);
const SHOULDER_Y = 1.02;

/** A fan's body, face and legs in its team colour; hats are added per team. Feet at y = 0, facing -Z. */
function beanParts(color: string): Part[] {
  return [
    {geo: capsule(0.3, 0.55), color, pos: [0, 0.74, 0]},
    {geo: cyl(0.09, 0.1, 0.32, 5), color, pos: [-0.12, 0.16, 0]},
    {geo: cyl(0.09, 0.1, 0.32, 5), color, pos: [0.12, 0.16, 0]},
    {geo: sphere(0.2), color: SKIN, pos: [0, 1.0, -0.2], scale: [1.05, 0.95, 0.55]},
    {geo: box(0.05, 0.06, 0.02), color: INK, pos: [-0.07, 1.04, -0.31]},
    {geo: box(0.05, 0.06, 0.02), color: INK, pos: [0.07, 1.04, -0.31]},
    {geo: box(0.1, 0.025, 0.02), color: INK, pos: [0, 0.95, -0.31]},
  ];
}

/** One hat per team: pointed hood, beanie, horned helmet, jester cap, crown, turban. */
function hatParts(team: number): Part[] {
  const c = TEAMS[team];
  const top = 1.2;
  switch (team) {
    case 0:
      return [{geo: cone(0.31, 0.55, 8), color: c, pos: [0, top + 0.27, 0.02]}];
    case 1:
      return [
        {geo: dome(0.32), color: c, pos: [0, top - 0.04, 0], scale: [1, 0.85, 1]},
        {geo: torus(0.3, 0.05), color: c, pos: [0, top - 0.04, 0], rot: [Math.PI / 2, 0, 0]},
        {geo: sphere(0.08, 5, 3), color: c, pos: [0, top + 0.26, 0]},
      ];
    case 2:
      return [
        {geo: dome(0.33), color: c, pos: [0, top - 0.06, 0], scale: [1, 0.9, 1]},
        {geo: cone(0.07, 0.3, 4), color: '#fef3c7', pos: [-0.31, top + 0.12, 0], rot: [0, 0, 0.7]},
        {geo: cone(0.07, 0.3, 4), color: '#fef3c7', pos: [0.31, top + 0.12, 0], rot: [0, 0, -0.7]},
      ];
    case 3:
      return [
        {geo: dome(0.32), color: c, pos: [0, top - 0.06, 0], scale: [1, 0.7, 1]},
        {geo: cone(0.1, 0.45, 5), color: c, pos: [-0.24, top + 0.18, 0], rot: [0, 0, 0.95]},
        {geo: cone(0.1, 0.45, 5), color: c, pos: [0.24, top + 0.18, 0], rot: [0, 0, -0.95]},
        {geo: sphere(0.06, 4, 3), color: '#facc15', pos: [-0.43, top + 0.32, 0]},
        {geo: sphere(0.06, 4, 3), color: '#facc15', pos: [0.43, top + 0.32, 0]},
      ];
    case 4: {
      const spikes: Part[] = [];
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        spikes.push({geo: cone(0.055, 0.14, 3), color: '#fbbf24', pos: [Math.sin(a) * 0.2, top + 0.2, Math.cos(a) * 0.2]});
      }
      return [{geo: cyl(0.23, 0.22, 0.16, 8), color: '#fbbf24', pos: [0, top + 0.06, 0]}, ...spikes];
    }
    default:
      return [
        {geo: sphere(0.31, 8, 5), color: c, pos: [0, top + 0.06, 0], scale: [1.05, 0.72, 1.05]},
        {geo: torus(0.28, 0.07), color: c, pos: [0, top - 0.02, 0], rot: [Math.PI / 2, 0, 0]},
        {geo: sphere(0.05, 4, 3), color: '#ef4444', pos: [0, top + 0.02, -0.33]},
      ];
  }
}

/** An arm hanging from the shoulder pivot, mitten hand included. White, so the team colour comes from the instance colour. */
function armParts(): Part[] {
  return [
    {geo: cyl(0.07, 0.075, 0.36, 5), color: '#ffffff', pos: [0, -0.2, 0]},
    {geo: sphere(0.1, 5, 4), color: '#ffffff', pos: [0, -0.42, 0]},
  ];
}

/** A pennant held in the right hand: a darker pole and the team-coloured flag. */
function flagParts(): Part[] {
  return [
    {geo: cyl(0.022, 0.022, 0.95, 3), color: '#8a8a8a', pos: [0, -0.8, 0]},
    {geo: box(0.3, 0.2, 0.03), color: '#ffffff', pos: [0.16, -1.15, 0]},
  ];
}

interface Fan {
  team: number;
  x: number;
  y: number;
  z: number;
  rotY: number;
  scale: number;
  /** Angle around the arena, for the stadium wave. */
  around: number;
  phase: number;
  /** Where this fan is in its hop, advanced by its own rate each frame. */
  hop: number;
  /** How easily this fan gets excited, 0.6..1.2. */
  keen: number;
  flag: boolean;
}

export interface StandSegment {
  angle: number;
  x: number;
  z: number;
  segLen: number;
  isFrontCutaway: boolean;
}

/** Seats on the two stand tiers (local z outward from the wall, y the step top). */
const TIERS = [
  {z: 1.9, y: 3.2},
  {z: 4.3, y: 5.0},
];
const SEAT_GAP = 1.05;

/** `gaps` is the share of seats left empty; the Potato quality tier leaves more. */
function seatFans(segments: StandSegment[], gaps: number): Fan[] {
  let seed = 4242;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const fans: Fan[] = [];
  for (const seg of segments) {
    if (seg.isFrontCutaway) continue;
    const cos = Math.cos(seg.angle);
    const sin = Math.sin(seg.angle);
    for (const tier of TIERS) {
      // Keep clear of the column at each segment's edge.
      const half = seg.segLen * 0.5 - 0.85;
      for (let lx = -half; lx <= half; lx += SEAT_GAP) {
        if (rnd() < gaps) continue;
        const jx = lx + (rnd() - 0.5) * 0.3;
        const lz = tier.z + (rnd() - 0.5) * 0.4;
        fans.push({
          team: Math.floor(rnd() * TEAMS.length),
          x: seg.x + jx * cos + lz * sin,
          y: tier.y,
          z: seg.z - jx * sin + lz * cos,
          rotY: seg.angle + (rnd() - 0.5) * 0.4,
          scale: 0.85 + rnd() * 0.17,
          around: seg.angle + (jx / Math.max(1, seg.segLen)) * 0.3,
          phase: rnd() * Math.PI * 2,
          hop: rnd() * Math.PI * 2,
          keen: 0.6 + rnd() * 0.6,
          flag: rnd() < 0.3,
        });
      }
    }
  }
  return fans;
}

const _body = new THREE.Matrix4();
const _local = new THREE.Matrix4();
const _world = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Color();
const _shoulder: Vec3 = [SHOULDER_X, SHOULDER_Y, 0];

function instanced(geo: THREE.BufferGeometry, mat: THREE.Material, count: number) {
  const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, count));
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.count = count;
  return mesh;
}

export function Spectators({segments}: {segments: StandSegment[]}) {
  const potato = useQuality().tier === 'potato';
  const built = useMemo(() => {
    const fans = seatFans(segments, potato ? 0.55 : 0.12);
    const group = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.7, metalness: 0});
    const byTeam = TEAMS.map((_, t) => fans.filter((f) => f.team === t));
    const bodies = TEAMS.map((c, t) => instanced(bake([...beanParts(c), ...hatParts(t)], [0, 0, 0]), mat, byTeam[t].length));
    const arms = instanced(bake(armParts(), [0, 0, 0]), mat, fans.length * 2);
    const flags = instanced(bake(flagParts(), [0, 0, 0]), mat, fans.filter((f) => f.flag).length);
    // Same order as the frame loop below: team by team.
    let arm = 0;
    let flag = 0;
    byTeam.forEach((list, t) => {
      _c.set(TEAMS[t]);
      for (const f of list) {
        arms.setColorAt(arm++, _c);
        arms.setColorAt(arm++, _c);
        if (f.flag) flags.setColorAt(flag++, _c);
      }
    });
    group.add(...bodies, arms, flags);
    return {group, fans, byTeam, bodies, arms, flags, mat};
  }, [segments, potato]);

  useEffect(
    () => () => {
      for (const m of [...built.bodies, built.arms, built.flags]) m.geometry.dispose();
      built.mat.dispose();
    },
    [built],
  );

  // Eased toward the crowd's mood, so a sudden cheer doesn't snap every fan's pose.
  const moodRef = React.useRef(0.12);

  useFrame(({clock}, delta) => {
    const t = clock.getElapsedTime();
    const dt = Math.min(0.1, delta);
    const hype = crowdHype.value / 100;
    const wild = crowdHype.wild > 0;
    const target = Math.min(1, 0.12 + hype * 0.55 + crowdHype.cheer * 0.8 + (wild ? 0.5 : 0));
    moodRef.current += (target - moodRef.current) * Math.min(1, dt * 3);
    const mood = moodRef.current;
    // The stadium wave sweeps around while the crowd is wild (or close to it).
    const waveOn = wild || hype > 0.85;
    let arm = 0;
    let flag = 0;
    for (let team = 0; team < built.byTeam.length; team++) {
      const list = built.byTeam[team];
      const mesh = built.bodies[team];
      for (let i = 0; i < list.length; i++) {
        const f = list[i];
        const e = Math.min(1, mood * f.keen);
        // Advance the hop by its own rate: sin(t * rate) jumps whenever the rate changes.
        f.hop = (f.hop + dt * (4 + e * 5)) % (Math.PI * 2);
        let hop = Math.max(0, Math.sin(f.hop)) * (0.03 + e * 0.28);
        let raise = 0.25 + e * 1.9 + Math.sin(t * 7 + f.phase) * 0.35 * e;
        if (waveOn) {
          const w = Math.cos(f.around - t * 2.4);
          if (w > 0.8) {
            const k = (w - 0.8) / 0.2;
            hop += k * 0.55;
            raise = Math.max(raise, 2.8 * k);
          }
        }
        _e.set(0, f.rotY, Math.sin(t * 2 + f.phase) * 0.06 * (0.4 + e));
        _body.compose(_p.set(f.x, f.y + hop, f.z), _q.setFromEuler(_e), _s.set(f.scale, f.scale, f.scale));
        mesh.setMatrixAt(i, _body);
        for (let side = -1; side <= 1; side += 2) {
          // Flag wavers keep the flag up, clear of the step.
          const lift = side > 0 && f.flag ? Math.max(1.8, raise) : raise + (side < 0 ? Math.sin(t * 6 + f.phase) * 0.15 : 0);
          const a = side * lift;
          _e.set(0, 0, a);
          _local.compose(_p.set(side * _shoulder[0], _shoulder[1], _shoulder[2]), _q.setFromEuler(_e), _s.set(1, 1, 1));
          _world.multiplyMatrices(_body, _local);
          built.arms.setMatrixAt(arm++, _world);
          if (side > 0 && f.flag) built.flags.setMatrixAt(flag++, _world);
        }
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
    built.arms.instanceMatrix.needsUpdate = true;
    built.flags.instanceMatrix.needsUpdate = true;
  });

  return <primitive object={built.group} />;
}