/**
 * Ignis Rex, the stage 10 dragon: the 3D model converted into code (modelIgnisRex.ts), split into a skinned
 * skeleton when it loads (ignisRig.ts), with its eyes and brows drawn in code (ignisEyes.tsx) on the head bone.
 * Faces -Z with its feet at y = 0, like the other characters.
 *
 * Every frame it reads `dragonPose` (filled in by championMoves.ts) and poses its parts: a stomping walk with
 * leg lifts and arm swings, a head that follows the hero, a swaying tail, wing beats, and a wind-up for each
 * move (rearing back before its breath, a raised foot before a stomp, wings spread for fire lanes and meteors).
 * If the model data ever fails its checksums, the older shape-built dragon stands in, so the final champion is
 * never invisible.
 */

import {Html} from '@react-three/drei';
import {createPortal, useFrame} from '@react-three/fiber';
import React, {useEffect, useMemo, useRef, useState} from 'react';
import * as THREE from 'three';
import {dragonPose} from './championMoves';
import {DragonBossMesh3D} from './components/ArenaModels';
import {useDebugMode} from './debugMode';
import {IgnisEyes} from './ignisEyes';
import {BONE_NAMES, type BoneName, buildIgnisRig, HEAD_TURN, type IgnisRig} from './ignisRig';
import {IGNIS_REX} from './modelIgnisRex';
import {decodeCodeModel} from './packedModel';

export const IGNIS_REX_HEIGHT = 4.2;

const N = BONE_NAMES.length;
const I = Object.fromEntries(BONE_NAMES.map((n, i) => [n, i])) as Record<BoneName, number>;
const ease = (k: number) => k * k * (3 - 2 * k);

/** The pose being built this frame: a turn about x, y and z and a lift for each bone. */
class Pose {
  x = new Float32Array(N);
  y = new Float32Array(N);
  z = new Float32Array(N);
  up = new Float32Array(N);
  clear() {
    this.x.fill(0);
    this.y.fill(0);
    this.z.fill(0);
    this.up.fill(0);
  }
}

interface Motion {
  aim: Pose;
  now: Pose;
  rest: THREE.Vector3[];
  flapT: number;
  flap: number;
  spread: number;
  walk: number;
  clock: number;
}

/** Sets this frame's held pose for the dragon's move (before the walk, breathing and wing beats are added on top). */
function holdPose(p: Pose, move: string, wind: number, act: number, t: number, flying: boolean) {
  const k = ease(Math.min(1, wind));
  const winding = wind < 1;
  // Standing: arms forward with claws ready.
  p.x[I.armL] = p.x[I.armR] = 0.2;
  p.x[I.foreL] = p.x[I.foreR] = 0.45;
  p.z[I.armL] = -0.08;
  p.z[I.armR] = 0.08;
  if (move === 'sweep') {
    if (winding) {
      // Rears back and draws breath.
      p.x[I.chest] = 0.16 * k;
      p.x[I.neck] = 0.25 * k;
      p.x[I.head] = 0.22 * k;
      p.x[I.armL] = p.x[I.armR] = 0.2 + 0.5 * k;
      p.z[I.armL] = -0.08 - 0.35 * k;
      p.z[I.armR] = 0.08 + 0.35 * k;
    } else {
      // Then thrusts its head forward and low for the breath.
      p.x[I.chest] = -0.08;
      p.x[I.neck] = -0.35;
      p.x[I.head] = -0.3 + Math.sin(t * 28) * 0.03;
      p.x[I.armL] = p.x[I.armR] = 0.6;
    }
  } else if (move === 'stomp') {
    if (winding) {
      // Lifts a foot high, arms up, head back.
      p.x[I.legR] = 0.9 * k;
      p.up[I.legR] = 0.13 * k;
      p.x[I.legL] = -0.15 * k;
      p.x[I.armL] = p.x[I.armR] = 0.2 + 1.2 * k;
      p.x[I.foreL] = p.x[I.foreR] = 0.45 + 0.4 * k;
      p.x[I.neck] = 0.3 * k;
      p.x[I.head] = 0.35 * k;
      p.x[I.tail1] = -0.35 * k;
    } else if (act < 0.5) {
      // Slams it down, head and arms with it.
      p.x[I.legR] = -0.1;
      p.x[I.armL] = p.x[I.armR] = -0.3;
      p.x[I.neck] = -0.35;
      p.x[I.head] = -0.25;
      p.x[I.tail1] = 0.15;
    }
  } else if (move === 'swoop') {
    if (winding && wind < 0.45) {
      // Crouches with its wings drawn up.
      p.x[I.legL] = p.x[I.legR] = 0.25 * k;
      p.x[I.neck] = -0.2 * k;
      p.x[I.armL] = p.x[I.armR] = 0.6 * k;
    }
  } else if (move === 'lanes' || move === 'meteors') {
    const meteors = move === 'meteors';
    if (winding || meteors) {
      // Rears up and roars at the sky with its arms out.
      const r = winding ? k : 1;
      p.x[I.neck] = (meteors ? 0.25 : 0.2) * r;
      p.x[I.head] = (meteors ? 0.3 : 0.25) * r + (winding ? 0 : Math.sin(t * 30) * 0.05);
      p.x[I.armL] = p.x[I.armR] = 0.2 + (meteors ? 1.1 : 0.7) * r;
      p.z[I.armL] = -0.08 - 0.5 * r;
      p.z[I.armR] = 0.08 + 0.5 * r;
      p.x[I.tail1] = -0.2 * r;
    } else {
      p.x[I.neck] = -0.25;
      p.x[I.head] = -0.2;
    }
  }
  if (flying) {
    // In the air: legs and arms tucked back, head stretched forward, tail streaming behind.
    p.x[I.legL] = p.x[I.legR] = -0.75;
    p.up[I.legL] = p.up[I.legR] = 0.04;
    p.x[I.armL] = p.x[I.armR] = 0.9;
    p.x[I.foreL] = p.x[I.foreR] = 0.9;
    p.x[I.neck] = -0.3;
    p.x[I.head] = -0.15;
    p.x[I.tail1] = -0.25;
    p.x[I.tail2] = -0.2;
  }
}

/** Poses the skeleton for one frame. `worldY` is how high the dragon's feet are off the floor. */
function animate(rig: IgnisRig, m: Motion, dt: number, worldY: number) {
  m.clock += dt;
  const t = m.clock;
  const pose = dragonPose;
  // Outside a fight (the entrance, the model viewer without a driver) the pose goes stale: stand idle.
  const fresh = performance.now() / 1000 - pose.at < 0.3;
  const move = fresh ? pose.move : '';
  const dazed = fresh && pose.open > 0;
  const flying = worldY > 0.6 || (move === 'swoop' && pose.wind >= 1);
  const {aim, now} = m;
  aim.clear();
  holdPose(aim, move, pose.wind, pose.act, t, flying);

  // The head turns to the hero, the neck taking part of the turn; the baked-in turn of the head is undone here.
  const look = fresh && !flying ? Math.max(-0.9, Math.min(0.9, pose.look)) : 0;
  aim.y[I.neck] += 0.4 * look;
  aim.y[I.head] += 0.6 * look;
  if (dazed) {
    // Dazed: head drooping and lolling, wings and arms hanging.
    aim.x[I.neck] = -0.45;
    aim.x[I.head] = -0.4;
    aim.y[I.head] += Math.sin(t * 5) * 0.35;
    aim.z[I.head] = Math.sin(t * 3.7) * 0.2;
    aim.x[I.armL] = aim.x[I.armR] = 0;
    aim.x[I.foreL] = aim.x[I.foreR] = 0.1;
  }

  const blend = Math.min(1, dt * (move ? 14 : 9));
  for (let i = 0; i < N; i++) {
    now.x[i] += (aim.x[i] - now.x[i]) * blend;
    now.y[i] += (aim.y[i] - now.y[i]) * blend;
    now.z[i] += (aim.z[i] - now.z[i]) * blend;
    now.up[i] += (aim.up[i] - now.up[i]) * blend;
  }

  // Wing beats: strong in the air and before a swoop, half for breath and fire lanes, a slow stretch at rest.
  const swoopWind = move === 'swoop' && pose.wind < 1;
  const beatAim = flying ? 1 : swoopWind ? (pose.wind < 0.45 ? 0.15 : 1) : fresh ? Math.min(1, pose.wing) : 0;
  const spreadAim = dazed ? -0.35 : swoopWind && pose.wind < 0.45 ? 0.55 : move === 'lanes' && pose.wind < 1 ? 0.7 : move === 'meteors' ? 0.4 : 0;
  m.flap += (beatAim - m.flap) * Math.min(1, dt * 6);
  m.spread += (spreadAim - m.spread) * Math.min(1, dt * 6);
  m.flapT += dt * (2.2 + 9 * m.flap);
  const tremble = move === 'lanes' && pose.wind < 1 ? Math.sin(t * 40) * 0.04 : 0;
  const wing = m.spread + tremble + m.flap * 0.7 * Math.sin(m.flapT) + 0.06 * Math.sin(t * 1.4) * (1 - m.flap);
  const sweep = m.flap * 0.25 * Math.cos(m.flapT);

  // The walk: each foot lifts and swings forward in turn, the arms swing against the legs, the hips twist, the tail swings.
  const walkAim = fresh && !move && !dazed && !flying ? pose.walk : 0;
  m.walk += (walkAim - m.walk) * Math.min(1, dt * 8);
  const w = m.walk;
  const ph = pose.phase;
  const swing = Math.cos(ph) * w;
  const breath = Math.sin(t * 2.2);

  rig.bones.forEach((b, i) => {
    b.rotation.order = 'YXZ';
    b.rotation.set(now.x[i], now.y[i], now.z[i]);
    b.position.copy(m.rest[i]);
    b.position.y += now.up[i];
  });
  const [hips, chest, neck, head, armL, foreL, armR, foreR, wingL, wingR, legL, legR, tail1, tail2] = rig.bones;
  legL.rotation.x -= 0.5 * swing;
  legR.rotation.x += 0.5 * swing;
  // poseChampion lifts the whole body mid-step (0.22 m, 0.05 here); the planted foot reaches down to stay on the floor.
  const bob = 0.05 * Math.abs(Math.sin(ph)) * w;
  legL.position.y += Math.sin(ph) > 0 ? 0.08 * Math.sin(ph) * w : -bob;
  legR.position.y += Math.sin(ph) < 0 ? -0.08 * Math.sin(ph) * w : -bob;
  armL.rotation.x += 0.45 * swing;
  armR.rotation.x -= 0.45 * swing;
  foreL.rotation.x += 0.25 * Math.max(0, swing);
  foreR.rotation.x += 0.25 * Math.max(0, -swing);
  hips.rotation.y += 0.12 * Math.sin(ph) * w;
  chest.rotation.y -= 0.16 * Math.sin(ph) * w;
  chest.rotation.x += 0.025 * breath;
  neck.rotation.x += 0.07 * Math.cos(ph * 2) * w - 0.02 * breath;
  neck.rotation.y += 0.4 * HEAD_TURN;
  head.rotation.y += 0.6 * HEAD_TURN;
  head.rotation.x += 0.03 * Math.sin(t * 1.1);
  // The tail sways all the time, harder while walking, the tip a beat behind.
  const tailT = t * 1.3;
  tail1.rotation.y += 0.2 * Math.sin(tailT) + 0.3 * Math.sin(ph) * w;
  tail2.rotation.y += 0.3 * Math.sin(tailT - 0.9) + 0.35 * Math.sin(ph - 0.9) * w;
  tail2.rotation.x += 0.08 * Math.sin(tailT * 0.7);
  wingL.rotation.z -= wing;
  wingR.rotation.z += wing;
  wingL.rotation.y -= sweep;
  wingR.rotation.y += sweep;
}

export function IgnisRexModel() {
  const debug = useDebugMode();
  const root = useRef<THREE.Group>(null);
  const material = useMemo(() => new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.75, flatShading: true}), []);
  const [state, setState] = useState<{rig?: IgnisRig; failed?: string}>({});
  useEffect(() => {
    let cancelled = false;
    let made: IgnisRig | undefined;
    decodeCodeModel(IGNIS_REX)
      .then((geo) => {
        made = buildIgnisRig(geo, material);
        geo.dispose();
        if (cancelled) made.mesh.geometry.dispose();
        else setState({rig: made});
      })
      .catch((e: Error) => {
        if (!cancelled) setState({failed: e.message});
        console.warn('[ignisRex]', e);
      });
    return () => {
      cancelled = true;
      made?.mesh.geometry.dispose();
      made?.mesh.skeleton.dispose();
    };
  }, [material]);
  useEffect(() => () => material.dispose(), [material]);

  const motion = useMemo<Motion | null>(() => {
    if (!state.rig) return null;
    return {aim: new Pose(), now: new Pose(), rest: state.rig.bones.map((b) => b.position.clone()), flapT: 0, flap: 0, spread: 0, walk: 0, clock: 0};
  }, [state.rig]);
  const feet = useMemo(() => new THREE.Vector3(), []);
  useFrame((_, rawDt) => {
    const g = root.current;
    if (!g || !state.rig || !motion) return;
    const dt = Math.min(rawDt, 0.1);
    // A slow breath, a slight stretch from the feet up.
    const breath = Math.sin(motion.clock * 2.2);
    g.scale.set(1 - breath * 0.01, 1 + breath * 0.02, 1 - breath * 0.01);
    g.getWorldPosition(feet);
    animate(state.rig, motion, dt, feet.y);
  });

  if (state.failed) return <DragonBossMesh3D />;
  const rig = state.rig;
  const k = rig ? IGNIS_REX_HEIGHT / rig.height : 1;
  return (
    <group ref={root}>
      {rig && (
        <group scale={k}>
          <group position={[0, -rig.minY, 0]}>
            <primitive object={rig.mesh} />
            {createPortal(
              <group position={rig.headFrame.position} rotation={[0, rig.headFrame.rotationY, 0]}>
                <IgnisEyes />
              </group>,
              rig.bones[I.head],
            )}
          </group>
        </group>
      )}
      {debug && (
        <Html position={[0, IGNIS_REX_HEIGHT + 0.6, 0]} center zIndexRange={[10, 0]} style={{pointerEvents: 'none'}}>
          <div className="px-2 py-0.5 rounded text-[10px] font-bold whitespace-nowrap" style={{background: 'rgba(12,8,6,.85)', color: rig ? '#86efac' : '#fca5a5'}}>
            {rig ? `Ignis Rex rigged · ${IGNIS_REX.triangles} triangles · checksums ✓` : 'Loading model…'}
          </div>
        </Html>
      )}
    </group>
  );
}
