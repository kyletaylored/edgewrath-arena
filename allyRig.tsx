/**
 * Sir Bumbles, the AI ally squire, on the shared hero rig: parts from
 * allyParts.ts baked into one mesh per bone and material, the hero's arm move
 * timing for his sword swing, and the hero's hit recoil.
 *
 * He works out from his own position whether he's walking (Game.tsx moves his
 * group directly), eases in and out of the stride, and sways a little when he
 * stands still. Game.tsx sets `animRef.current.swing` to 1 when he strikes and
 * `hitFlash` to 1 when he's hit; both decay back to 0.
 */

import {useFrame} from '@react-three/fiber';
import React, {useEffect, useMemo, useRef} from 'react';
import * as THREE from 'three';
import {allyOffset, ALLY_PIVOTS, allyParts} from './allyParts';
import {bake, createMaterials} from './crowd';
import {type Geometry, type MaterialKey} from './crowdShapes';
import {ATTACK_END, attackStyle, easeInOut, easeOut, type Pose, sampleAttack} from './heroMotion';
import {type HeroBone} from './heroParts';

export interface AllyAnim {
  swing: number;
  hitFlash: number;
}

interface BakedMesh {
  geometry: Geometry;
  material: THREE.Material;
}

/** Short legs take quicker steps than the hero's. */
const ALLY_WALK_RATE = 13;
const SWORD_STYLE = attackStyle('battle_axe');
const _pos = new THREE.Vector3();

export function SquireAllyModel({upgraded, animRef}: {upgraded: boolean; animRef: React.MutableRefObject<AllyAnim>}) {
  const materials = useMemo(createMaterials, []);
  const baked = useMemo(() => {
    const parts = allyParts(upgraded);
    const out = {} as Record<HeroBone, BakedMesh[]>;
    for (const bone of Object.keys(ALLY_PIVOTS) as HeroBone[]) {
      out[bone] = [];
      for (const key of ['body', 'metal'] as MaterialKey[]) {
        const list = parts[bone].filter((p) => (p.mat ?? 'body') === key);
        if (list.length) out[bone].push({geometry: bake(list, ALLY_PIVOTS[bone]), material: materials[key]});
      }
    }
    return out;
  }, [upgraded, materials]);

  useEffect(
    () => () => {
      for (const list of Object.values(baked)) for (const m of list) m.geometry.dispose();
    },
    [baked],
  );
  useEffect(() => () => Object.values(materials).forEach((m) => m.dispose()), [materials]);

  const bones = useRef({} as Partial<Record<HeroBone, THREE.Group | null>>);
  const motion = useRef({
    x: 0,
    z: 0,
    placed: false,
    walk: 0,
    phase: 0,
    prevSwing: 0,
    time: ATTACK_END,
    prevHit: 0,
    hitSide: 1,
    smooth: {pitch: 0, yaw: 0, sx: 0, sz: 0, el: 0},
    init: false,
  });

  useFrame(({clock}, rawDt) => {
    const t = clock.getElapsedTime();
    const dt = Math.min(rawDt, 0.1);
    const anim = animRef.current;
    const m = motion.current;
    const b = bones.current;
    if (!b.root || dt <= 0) return;

    // Walk only while actually moving: measure how far he went this frame.
    // Jumps of several metres are respawns or the intro hiding him, not steps.
    b.root.getWorldPosition(_pos);
    const moved = m.placed ? Math.hypot(_pos.x - m.x, _pos.z - m.z) : 0;
    m.placed = true;
    m.x = _pos.x;
    m.z = _pos.z;
    const moving = moved / dt > 0.6 && moved < 3;
    m.walk += ((moving ? 1 : 0) - m.walk) * Math.min(1, dt * 8);
    m.phase += dt * ALLY_WALK_RATE * (0.35 + 0.65 * m.walk);
    const wb = m.walk;
    const ph = m.phase;
    const sinP = Math.sin(ph);
    const idle = 1 - wb;

    // A new strike sets the swing back to 1; restart the timeline.
    if (anim.swing > m.prevSwing + 0.05) m.time = 0;
    m.prevSwing = anim.swing;
    if (m.time < ATTACK_END) m.time += dt;

    // Hit recoil: a sharp snap back, then a slower settle (hitFlash decays 1 -> 0).
    if (anim.hitFlash > m.prevHit + 0.05) m.hitSide = Math.random() < 0.5 ? -1 : 1;
    m.prevHit = anim.hitFlash;
    const hk = 1 - anim.hitFlash;
    const hit = anim.hitFlash <= 0 ? 0 : hk < 0.12 ? easeOut(hk / 0.12) : 1 - easeInOut((hk - 0.12) / 0.88);

    const sway = Math.sin(t * 1.6);
    // Arms swing against the leg on the same side.
    const armWalk = -sinP * 0.5 * wb;
    // Asserted rather than annotated so it type-checks whether or not Pose has the wrist field `wr`.
    const base = {
      sx: -0.1 - armWalk - 0.3 * hit + 0.04 * sway * idle,
      sz: 0.1 + 0.3 * hit,
      el: 0.15 + 0.25 * hit + Math.max(0, -armWalk) * 0.5,
      yaw: 0,
      pitch: 0,
      dip: 0,
      wr: 0,
    } as Pose;
    const sword = sampleAttack(SWORD_STYLE, m.time, base, 1);
    const pitch = -0.1 * wb + 0.4 * hit + sword.pitch + 0.015 * sway * idle;
    const yaw = 0.2 * sinP * wb + 0.12 * m.hitSide * hit + sword.yaw + 0.05 * sway * idle;

    // Smooth the upper body so a re-triggered swing or a hit blends instead of popping.
    const k = m.init ? Math.min(1, dt * 40) : 1;
    m.init = true;
    const sm = m.smooth;
    sm.pitch += (pitch - sm.pitch) * k;
    sm.yaw += (yaw - sm.yaw) * k;
    sm.sx += (sword.sx - sm.sx) * k;
    sm.sz += (sword.sz - sm.sz) * k;
    sm.el += (sword.el - sm.el) * k;

    // Bouncy little steps; the strike drops his hips.
    b.root.position.y = wb * (0.05 * (0.5 + 0.5 * Math.cos(2 * ph)) - 0.03) - 0.025 * hit - sword.dip;
    b.root.position.z = 0.08 * hit;
    b.root.rotation.set(0, -0.12 * sinP * wb, 0.06 * sinP * wb);
    b.torso?.rotation.set(sm.pitch, sm.yaw, -0.05 * sinP * wb);
    b.rightArm?.rotation.set(sm.sx, 0, sm.sz);
    b.rightForearm?.rotation.set(sm.el, 0, 0);
    // Shield arm holds the shield up in front, swinging a little with the stride and lifting on a hit.
    b.leftArm?.rotation.set(0.3 + armWalk * 0.6 + 0.2 * hit, 0, -0.12 - 0.15 * hit);
    b.leftForearm?.rotation.set(0.55 + 0.2 * hit, 0, 0);
    for (const side of ['left', 'right'] as const) {
      // Stride with a knee that folds on the swing-through; the strike bends both knees.
      const legPh = side === 'left' ? ph : ph + Math.PI;
      b[`${side}Leg`]?.rotation.set(Math.sin(legPh) * 0.6 * wb + 1.2 * sword.dip, 0, (side === 'left' ? -1 : 1) * 0.04);
      b[`${side}Shin`]?.rotation.set(-(0.1 * wb + 0.8 * wb * Math.max(0, Math.cos(legPh))) - 2.4 * sword.dip, 0, 0);
    }
  });

  const meshes = (bone: HeroBone) => baked[bone].map((mesh, i) => <mesh key={i} geometry={mesh.geometry} material={mesh.material} castShadow />);
  const setBone = (bone: HeroBone) => (g: THREE.Group | null) => {
    bones.current[bone] = g;
  };
  const limb = (upper: Exclude<HeroBone, 'root' | 'torso'>, lower: Exclude<HeroBone, 'root' | 'torso'>) => (
    <group ref={setBone(upper)} position={allyOffset(upper)}>
      {meshes(upper)}
      <group ref={setBone(lower)} position={allyOffset(lower)}>
        {meshes(lower)}
      </group>
    </group>
  );

  return (
    <group ref={setBone('root')}>
      {meshes('root')}
      <group ref={setBone('torso')} position={allyOffset('torso')}>
        {meshes('torso')}
        {limb('leftArm', 'leftForearm')}
        {limb('rightArm', 'rightForearm')}
      </group>
      {limb('leftLeg', 'leftShin')}
      {limb('rightLeg', 'rightShin')}
    </group>
  );
}
