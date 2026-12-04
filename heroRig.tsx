/**
 * Shared hero rig: one body plan for every hero class, built from simple
 * shapes the same way as the crowd rigs (parts baked into one mesh per bone
 * and material), with class-specific heads and outfits and the four comedy
 * armor overlays.
 *
 * `<HeroModel />` is a drop-in for `HeroCharacter3D` (same props, same
 * animations, same weapon placement). Classes that haven't been rebuilt from
 * their concept sheets yet fall back to `HeroCharacter3D`.
 *
 * Joints match the old model so `WeaponMesh3D` sits in the hands unchanged:
 * shoulders at (±0.38, 1.38, 0), hips at (±0.15, 0.72, 0), facing -Z, feet at
 * y = 0. On top of that the rig has a spine (the torso, head and arms twist
 * and lean around the waist), elbows and knees. Weapons ride the forearm,
 * offset back to the shoulder so their rest pose is the same as before.
 */

import {useFrame} from '@react-three/fiber';
import React, {useEffect, useMemo, useRef} from 'react';
import * as THREE from 'three';
import {HeroCharacter3D, WeaponMesh3D} from './components/ArenaModels';
import {HERO_CLASSES, WEAPONS} from './constants';
import {bake, createMaterials} from './crowd';
import {
  box,
  capsule,
  cone,
  cyl,
  dome,
  type Geometry,
  HALF_PI,
  type MaterialKey,
  type Part,
  ring,
  sphere,
  torus,
  type Vec3,
} from './crowdShapes';
import {type ArmorId, type HeroClassId, type WeaponId} from './types';

type HeroBone =
  | 'root'
  | 'torso'
  | 'leftArm'
  | 'rightArm'
  | 'leftForearm'
  | 'rightForearm'
  | 'leftLeg'
  | 'rightLeg'
  | 'leftShin'
  | 'rightShin';

/** Model-space joint positions. Each bone's group sits at its pivot minus its parent's. */
const PIVOTS: Record<HeroBone, Vec3> = {
  root: [0, 0, 0],
  torso: [0, 0.85, 0],
  leftArm: [-0.38, 1.38, 0],
  rightArm: [0.38, 1.38, 0],
  leftForearm: [-0.39, 1.04, 0],
  rightForearm: [0.39, 1.04, 0],
  leftLeg: [-0.15, 0.72, 0],
  rightLeg: [0.15, 0.72, 0],
  leftShin: [-0.15, 0.4, 0],
  rightShin: [0.15, 0.4, 0],
};

const PARENT: Record<Exclude<HeroBone, 'root'>, HeroBone> = {
  torso: 'root',
  leftArm: 'torso',
  rightArm: 'torso',
  leftForearm: 'leftArm',
  rightForearm: 'rightArm',
  leftLeg: 'root',
  rightLeg: 'root',
  leftShin: 'leftLeg',
  rightShin: 'rightLeg',
};

/** Position of a bone's group inside its parent's group. */
function offset(bone: Exclude<HeroBone, 'root'>, from: HeroBone = PARENT[bone]): Vec3 {
  const a = PIVOTS[bone];
  const b = PIVOTS[from];
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

interface Armor {
  jeans: boolean;
  crown: boolean;
  sandals: boolean;
  robe: boolean;
}

type HeroParts = Record<HeroBone, Part[]>;

// ============================================================================
// Barbarian (assets/characters/hero_barbarian.png and the armor_* sheets)
// ============================================================================

function barbarianParts(a: Armor): HeroParts {
  const skin = '#f0b083';
  const skinDark = '#d9936a';
  const tunic = '#8b1d1d';
  const fur = '#8e2234';
  const leather = '#7a4a2a';
  const pants = a.jeans ? '#3b6ea5' : '#3d1f12';
  const helm = '#8a7b75';
  const horn = '#8b6b4e';

  // Hips and belt stay with the root; everything above the waist twists with the torso.
  const hips: Part[] = [
    {geo: cyl(0.27, 0.27, 0.16, 16), color: pants, pos: [0, 0.76, 0]},
    {geo: torus(0.3, 0.055), color: a.jeans ? '#6b3a1c' : leather, pos: [0, 0.85, 0], rot: [HALF_PI, 0, 0], scale: [1, 0.85, 1]},
  ];
  const root: Part[] = [
    {geo: capsule(0.3, 0.34), color: a.robe ? '#f9c6d9' : tunic, pos: [0, 1.1, 0], scale: [1.05, 1, 0.85]},
    // Neck and head with ears.
    {geo: cyl(0.11, 0.12, 0.14, 12), color: skin, pos: [0, 1.5, 0]},
    {geo: sphere(0.275, 20, 16), color: skin, pos: [0, 1.74, -0.01], scale: [1, 1.05, 0.95]},
    {geo: sphere(0.06, 10, 8), color: skinDark, pos: [-0.26, 1.72, 0.02]},
    {geo: sphere(0.06, 10, 8), color: skinDark, pos: [0.26, 1.72, 0.02]},
    // Face: big eyes, angry brows, round nose and a toothy grin.
    {geo: sphere(0.058, 12, 10), color: '#ffffff', pos: [-0.088, 1.78, -0.247], scale: [1, 1.15, 0.5]},
    {geo: sphere(0.058, 12, 10), color: '#ffffff', pos: [0.088, 1.78, -0.247], scale: [1, 1.15, 0.5]},
    {geo: sphere(0.03, 10, 8), color: '#1f140c', pos: [-0.085, 1.78, -0.278]},
    {geo: sphere(0.03, 10, 8), color: '#1f140c', pos: [0.085, 1.78, -0.278]},
    {geo: capsule(0.02, 0.08), color: '#4a2510', pos: [-0.09, 1.86, -0.270], rot: [0, 0, HALF_PI + 0.35]},
    {geo: capsule(0.02, 0.08), color: '#4a2510', pos: [0.09, 1.86, -0.270], rot: [0, 0, HALF_PI - 0.35]},
    {geo: sphere(0.05, 12, 10), color: skinDark, pos: [0, 1.71, -0.297], scale: [1.1, 0.9, 0.9]},
    {geo: box(0.22, 0.09, 0.03), color: '#5b1414', pos: [0, 1.62, -0.257]},
    {geo: box(0.2, 0.07, 0.03), color: '#ffffff', pos: [0, 1.62, -0.267]},
    {geo: box(0.2, 0.008, 0.02), color: '#9a8a80', pos: [0, 1.62, -0.285]},
  ];

  if (a.crown) {
    // Tin Foil Crown of Focus replaces the horned helm.
    root.push(
      {geo: cyl(0.27, 0.25, 0.13, 9), color: '#d4d8de', mat: 'metal', pos: [0, 1.9, 0]},
      {geo: torus(0.262, 0.03), color: '#fbbf24', mat: 'metal', pos: [0, 1.85, 0], rot: [HALF_PI, 0, 0]},
      ...ring(7, 0.22, (x, z): Part => ({geo: cone(0.07, 0.17, 4), color: '#e8ebef', mat: 'metal', pos: [x, 2.04, z]})),
    );
  } else {
    // Horned helm: dome, brow band, nose guard, cheek guards and curved horns.
    root.push(
      {geo: dome(0.3), color: helm, mat: 'metal', pos: [0, 1.84, 0]},
      {geo: torus(0.297, 0.035), color: '#77695f', mat: 'metal', pos: [0, 1.85, 0], rot: [HALF_PI, 0, 0]},
      {geo: torus(0.3, 0.018, Math.PI), color: '#77695f', mat: 'metal', pos: [0, 1.84, 0], rot: [0, HALF_PI, 0]},
      {geo: box(0.05, 0.15, 0.035), color: '#77695f', mat: 'metal', pos: [0, 1.8, -0.3]},
      {geo: box(0.05, 0.17, 0.08), color: helm, mat: 'metal', pos: [-0.23, 1.72, -0.15], rot: [0, -0.6, 0]},
      {geo: box(0.05, 0.17, 0.08), color: helm, mat: 'metal', pos: [0.23, 1.72, -0.15], rot: [0, 0.6, 0]},
      {geo: torus(0.17, 0.055, Math.PI * 0.55), color: horn, pos: [0.31, 2.05, 0], rot: [0, 0, -HALF_PI]},
      {geo: torus(0.17, 0.055, Math.PI * 0.55), color: horn, pos: [-0.31, 2.05, 0], rot: [0, 0, Math.PI * 0.95]},
    );
  }

  if (a.robe) {
    // Cozy Bathrobe of Doom: fluffy collar, long skirt and a belt with a knot.
    hips.push(
      {geo: cyl(0.33, 0.37, 0.36, 18), color: '#f9c6d9', pos: [0, 0.68, 0]},
      {geo: torus(0.31, 0.045), color: '#c084fc', pos: [0, 0.92, 0], rot: [HALF_PI, 0, 0]},
      {geo: sphere(0.06, 10, 8), color: '#c084fc', pos: [0.12, 0.92, -0.3]},
    );
    root.push({geo: torus(0.27, 0.08), color: '#fbd5e3', pos: [0, 1.42, 0], rot: [HALF_PI, 0, 0]});
  } else {
    // Red fur collar and crossed leather straps.
    root.push(
      ...ring(14, 0.27, (x, z): Part => ({geo: sphere(0.095, 12, 10), color: fur, pos: [x, 1.44 + Math.abs(x) * 0.12, z]})),
      ...ring(8, 0.2, (x, z): Part => ({geo: sphere(0.08, 10, 8), color: '#7a1c2c', pos: [x * 1.6, 1.5, z]}), 0.4, Math.PI * 2 + 0.4),
      {geo: sphere(0.15, 14, 10), color: fur, pos: [-0.32, 1.45, 0.02]},
      {geo: sphere(0.15, 14, 10), color: fur, pos: [0.32, 1.45, 0.02]},
      {geo: capsule(0.035, 0.56), color: leather, pos: [0, 1.12, -0.262], rot: [0, 0, 0.75], scale: [1, 1, 0.5]},
      {geo: capsule(0.035, 0.56), color: leather, pos: [0, 1.12, -0.262], rot: [0, 0, -0.75], scale: [1, 1, 0.5]},
    );
  }

  // The buckle rides the torso so the hips need no metal mesh (one less draw call); it sits at the waist pivot anyway.
  root.push(
    a.jeans
      ? {geo: torus(0.065, 0.024), color: '#c8962e', mat: 'metal', pos: [0, 0.85, -0.29]}
      : {geo: box(0.16, 0.11, 0.05), color: '#8a8f98', mat: 'metal', pos: [0, 0.85, -0.285]},
  );

  const [leftArm, leftForearm] = heroArm(-1, skin, leather, a.robe);
  const [rightArm, rightForearm] = heroArm(1, skin, leather, a.robe);
  const [leftLeg, leftShin] = heroLeg(-0.15, pants, a);
  const [rightLeg, rightShin] = heroLeg(0.15, pants, a);
  return {root: hips, torso: root, leftArm, rightArm, leftForearm, rightForearm, leftLeg, rightLeg, leftShin, rightShin};
}

/**
 * Bare muscular arm with a leather bracer, as [upper arm, forearm]; `side` is
 * -1 for left, 1 for right.
 */
function heroArm(side: number, skin: string, leather: string, robe: boolean): [Part[], Part[]] {
  const x = 0.38 * side;
  const upper: Part[] = [
    {geo: sphere(0.12, 14, 10), color: robe ? '#f9c6d9' : skin, pos: [x, 1.38, 0]},
    {geo: capsule(0.1, 0.22), color: robe ? '#f9c6d9' : skin, pos: [x + 0.01 * side, 1.17, 0]},
  ];
  const fore: Part[] = [
    // Elbow ball so the joint stays closed when it bends.
    {geo: sphere(0.097, 12, 10), color: skin, pos: [x + 0.012 * side, 1.04, 0]},
    {geo: capsule(0.095, 0.14), color: skin, pos: [x + 0.02 * side, 0.92, 0]},
    {geo: sphere(0.11, 14, 10), color: skin, pos: [x + 0.02 * side, 0.77, -0.01], scale: [1, 1.05, 1.1]},
  ];
  fore.push(
    robe
      ? {geo: torus(0.11, 0.03), color: '#7dd3fc', mat: 'glow', pos: [x + 0.015 * side, 0.99, 0], rot: [HALF_PI, 0, 0]}
      : {geo: cyl(0.118, 0.118, 0.13, 14), color: leather, pos: [x + 0.015 * side, 0.98, 0]},
  );
  return [upper, fore];
}

/** Leg with pants and either big cuffed boots or socks and sandals, as [thigh, shin]. */
function heroLeg(x: number, pants: string, a: Armor): [Part[], Part[]] {
  const thigh: Part[] = [{geo: capsule(0.12, 0.2), color: pants, pos: [x, 0.54, 0]}];
  // Knee ball in the pants colour bridges thigh and boot when the knee bends.
  const parts: Part[] = [{geo: sphere(0.118, 14, 10), color: pants, pos: [x, 0.4, 0]}];
  if (a.sandals) {
    parts.push(
      {geo: cyl(0.115, 0.11, 0.3, 14), color: '#f8fafc', pos: [x, 0.2, 0]},
      {geo: sphere(0.13, 14, 10), color: '#f8fafc', pos: [x, 0.07, -0.06], scale: [1, 0.55, 1.35]},
      {geo: box(0.25, 0.04, 0.4), color: '#6b4423', pos: [x, 0.02, -0.06]},
      {geo: box(0.27, 0.03, 0.05), color: '#3b2416', pos: [x, 0.1, -0.13]},
      {geo: box(0.25, 0.03, 0.05), color: '#3b2416', pos: [x, 0.09, 0.05]},
    );
  } else {
    const boot = '#e23b3b';
    parts.push(
      {geo: cyl(0.14, 0.14, 0.26, 16), color: boot, pos: [x, 0.2, 0]},
      {geo: torus(0.14, 0.045), color: a.jeans ? '#8fb3d9' : boot, pos: [x, 0.33, 0], rot: [HALF_PI, 0, 0]},
      {geo: sphere(0.15, 16, 12), color: boot, pos: [x, 0.08, -0.06], scale: [1, 0.6, 1.35]},
    );
  }
  return [thigh, parts];
}

const PART_BUILDERS: Partial<Record<HeroClassId, (a: Armor) => HeroParts>> = {
  barbarian: barbarianParts,
};

// ============================================================================
// Component
// ============================================================================

interface HeroModelProps {
  classId: HeroClassId;
  leftWeapon: WeaponId;
  rightWeapon: WeaponId;
  ownedArmor: ArmorId[];
  animRef: React.MutableRefObject<{
    leftSwing: number;
    rightSwing: number;
    wrath: number;
    shieldTime: number;
    hitFlash: number;
  }>;
  isMoving: boolean;
}

export function HeroModel(props: HeroModelProps) {
  if (!PART_BUILDERS[props.classId]) return <HeroCharacter3D {...props} />;
  return <RiggedHero {...props} />;
}

interface BakedMesh {
  geometry: Geometry;
  material: THREE.Material;
  castShadow: boolean;
}

function RiggedHero({classId, leftWeapon, rightWeapon, ownedArmor, animRef, isMoving}: HeroModelProps) {
  const def = HERO_CLASSES[classId];
  const armorKey = [...ownedArmor].sort().join(',');
  const materials = useMemo(createMaterials, []);
  const baked = useMemo(() => {
    const armor: Armor = {
      jeans: ownedArmor.includes('dad_jeans'),
      crown: ownedArmor.includes('tinfoil_crown'),
      sandals: ownedArmor.includes('socks_sandals'),
      robe: ownedArmor.includes('arch_bathrobe'),
    };
    const parts = PART_BUILDERS[classId]!(armor);
    const out = {} as Record<HeroBone, BakedMesh[]>;
    for (const bone of Object.keys(PIVOTS) as HeroBone[]) {
      out[bone] = [];
      for (const key of ['body', 'metal', 'glow'] as MaterialKey[]) {
        const list = parts[bone].filter((p) => (p.mat ?? 'body') === key);
        if (list.length) {
          out[bone].push({geometry: bake(list, PIVOTS[bone]), material: materials[key], castShadow: key !== 'glow'});
        }
      }
    }
    return out;
    // armorKey stands in for ownedArmor so a new array with the same items doesn't rebuild.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classId, armorKey, materials]);

  useEffect(
    () => () => {
      for (const list of Object.values(baked)) for (const m of list) m.geometry.dispose();
    },
    [baked],
  );
  useEffect(() => () => Object.values(materials).forEach((m) => m.dispose()), [materials]);


  const scaleRef = useRef<THREE.Group>(null);
  const bones = useRef({} as Partial<Record<HeroBone, THREE.Group | null>>);
  const auraRef = useRef<THREE.Mesh>(null);
  const shieldRef = useRef<THREE.Mesh>(null);
  const motion = useRef(createMotion());
  const styles = {left: attackStyle(leftWeapon), right: attackStyle(rightWeapon)};

  useFrame(({clock}, rawDt) => {
    const t = clock.getElapsedTime();
    const dt = Math.min(rawDt, 0.1);
    const anim = animRef.current;
    const m = motion.current;
    const b = bones.current;

    // Ease in and out of the walk instead of snapping, and keep the phase running while it blends.
    m.walk += ((isMoving ? 1 : 0) - m.walk) * Math.min(1, dt * 8);
    m.phase += dt * WALK_RATE * (0.35 + 0.65 * m.walk);
    const wb = m.walk;
    const ph = m.phase;
    const sinP = Math.sin(ph);
    const w = Math.min(1, Math.max(0, anim.wrath));

    // Hit recoil: a sharp snap back, then a slower settle (hitFlash decays 1 -> 0).
    if (anim.hitFlash > m.prevHit + 0.05) m.hitSide = Math.random() < 0.5 ? -1 : 1;
    m.prevHit = anim.hitFlash;
    const hk = 1 - anim.hitFlash;
    const hit = anim.hitFlash <= 0 ? 0 : hk < 0.12 ? easeOut(hk / 0.12) : 1 - easeInOut((hk - 0.12) / 0.88);

    // Breathing gets faster and heavier as Wrath builds.
    const breath = Math.sin(t * (2 + 3 * w)) * (1 + w);

    // Torso and hip pose from walking, Wrath stance, breathing and recoil.
    let torsoPitch = -0.13 * wb - 0.2 * w + 0.015 * breath + 0.42 * hit;
    let torsoYaw = 0.24 * sinP * wb + 0.12 * m.hitSide * hit;
    let dip = 0;

    const arms = {} as Record<'left' | 'right', Pose>;
    for (const side of ['left', 'right'] as const) {
      const s = side === 'left' ? -1 : 1;
      const arm = m.arms[side];
      const swing = side === 'left' ? anim.leftSwing : anim.rightSwing;
      // A new attack sets the swing back to 1; restart the timeline.
      if (swing > arm.prevSwing + 0.05) arm.time = 0;
      arm.prevSwing = swing;
      if (arm.time < ATTACK_END) arm.time += dt;

      const armWalk = -s * sinP * 0.55 * wb;
      const base: Pose = {
        sx: -0.12 + armWalk - 0.35 * hit + 0.02 * breath,
        sz: s * (0.08 + 0.3 * w + 0.4 * hit + 0.02 * breath),
        el: 0.1 + 0.35 * w + 0.3 * hit + Math.max(0, armWalk) * 0.6,
        yaw: 0,
        pitch: 0,
        dip: 0,
      };
      const pose = sampleAttack(styles[side], arm.time, base, s);
      arms[side] = pose;
      torsoYaw += pose.yaw;
      torsoPitch += pose.pitch;
      dip += pose.dip;
    }

    // Smooth the upper body so a re-triggered swing or a hit blends instead of popping.
    const k = m.init ? Math.min(1, dt * 40) : 1;
    m.init = true;
    const sm = m.smooth;
    sm.torsoPitch += (torsoPitch - sm.torsoPitch) * k;
    sm.torsoYaw += (torsoYaw - sm.torsoYaw) * k;
    for (const side of ['left', 'right'] as const) {
      const p = arms[side];
      const o = sm[side];
      o.sx += (p.sx - o.sx) * k;
      o.sz += (p.sz - o.sz) * k;
      o.el += (p.el - o.el) * k;
    }

    if (b.root) {
      // Bounce peaks at mid-stride, dips on each footfall; Wrath crouches and attacks drop the hips.
      b.root.position.y = wb * (0.055 * (0.5 + 0.5 * Math.cos(2 * ph)) - 0.035) - 0.064 * w - 0.03 * hit - dip + 0.006 * breath;
      b.root.position.z = 0.09 * hit;
      b.root.rotation.set(0, -0.14 * sinP * wb, 0.05 * sinP * wb);
    }
    if (b.torso) b.torso.rotation.set(sm.torsoPitch, sm.torsoYaw, -0.04 * sinP * wb);
    for (const side of ['left', 'right'] as const) {
      const s = side === 'left' ? -1 : 1;
      const o = sm[side];
      b[`${side}Arm`]?.rotation.set(o.sx, 0, o.sz);
      b[`${side}Forearm`]?.rotation.set(o.el, 0, 0);
      // Legs: stride with a knee that folds on the swing-through, plus a wide, bent Wrath stance.
      const legPh = side === 'left' ? ph : ph + Math.PI;
      const thigh = Math.sin(legPh) * 0.6 * wb + 0.45 * w + 1.2 * dip;
      const shin = -(0.12 * wb + 0.85 * wb * Math.max(0, Math.cos(legPh))) - 0.85 * w - 2.4 * dip;
      b[`${side}Leg`]?.rotation.set(thigh, 0, s * (0.03 + 0.1 * w));
      b[`${side}Shin`]?.rotation.set(shin, 0, 0);
    }

    if (scaleRef.current) {
      const rageScale = classId === 'barbarian' ? 1 + anim.wrath * 0.28 : 1 + anim.wrath * 0.08;
      scaleRef.current.scale.setScalar(rageScale);
    }
    if (auraRef.current) {
      const showAura = anim.wrath > 0.18;
      auraRef.current.visible = showAura;
      if (showAura) {
        const pulse = 1 + Math.sin(t * 10) * 0.08 + anim.wrath * 0.35;
        auraRef.current.scale.set(pulse, pulse, 1);
      }
    }
    if (shieldRef.current) {
      shieldRef.current.visible = anim.shieldTime > 0;
      if (anim.shieldTime > 0) shieldRef.current.rotation.y = t * 2.5;
    }
  });

  const meshes = (bone: HeroBone) =>
    baked[bone].map((m, i) => (
      <mesh key={i} geometry={m.geometry} material={m.material} castShadow={m.castShadow} />
    ));
  const setBone = (bone: HeroBone) => (g: THREE.Group | null) => {
    bones.current[bone] = g;
  };
  const arm = (side: 'left' | 'right', weaponId: WeaponId) => {
    const upper = `${side}Arm` as const;
    const fore = `${side}Forearm` as const;
    return (
      <group ref={setBone(upper)} position={offset(upper)}>
        {meshes(upper)}
        <group ref={setBone(fore)} position={offset(fore)}>
          {meshes(fore)}
          {/* Weapons are authored relative to the shoulder; shift them back so they sit in the fist. */}
          <group position={offset(upper, fore)}>
            <WeaponMesh3D weaponId={weaponId} hand={side} />
          </group>
        </group>
      </group>
    );
  };
  const leg = (side: 'left' | 'right') => {
    const thigh = `${side}Leg` as const;
    const shin = `${side}Shin` as const;
    return (
      <group ref={setBone(thigh)} position={offset(thigh)}>
        {meshes(thigh)}
        <group ref={setBone(shin)} position={offset(shin)}>
          {meshes(shin)}
        </group>
      </group>
    );
  };

  return (
    <group ref={scaleRef}>
      {/* Wrath / class aura ring */}
      <mesh ref={auraRef} position={[0, 0.06, 0]} rotation={[-HALF_PI, 0, 0]} visible={false}>
        <ringGeometry args={[0.68, 0.96, 24]} />
        <meshBasicMaterial
          color={classId === 'barbarian' ? '#ef4444' : def.accentColor}
          transparent
          opacity={0.75}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Paladin radiant shield bubble */}
      <mesh ref={shieldRef} position={[0, 1.05, 0]} visible={false}>
        <icosahedronGeometry args={[1.15, 1]} />
        <meshStandardMaterial color="#facc15" emissive="#facc15" emissiveIntensity={0.8} transparent opacity={0.28} wireframe />
      </mesh>

      <group ref={setBone('root')}>
        {meshes('root')}
        <group ref={setBone('torso')} position={offset('torso')}>
          {meshes('torso')}
          {arm('left', leftWeapon)}
          {arm('right', rightWeapon)}
        </group>
        {leg('left')}
        {leg('right')}
      </group>
    </group>
  );
}

// ============================================================================
// Procedural motion
// ============================================================================

/** Walk-cycle radians per second, matching HeroCharacter3D's stride. */
const WALK_RATE = 12;

/** One arm's pose plus what it adds to the torso: shoulder pitch and roll, elbow bend, torso twist, lean and hip drop. */
interface Pose {
  sx: number;
  sz: number;
  el: number;
  yaw: number;
  pitch: number;
  dip: number;
}

/**
 * An attack is wind-up, strike and follow-through poses with the time each is
 * reached, then a recovery back to the base pose. The simulation fires the hit
 * when the swing starts, so the wind-up is a short snap rather than a long
 * telegraph. Poses are for the right arm; yaw and roll mirror for the left.
 */
interface AttackStyle {
  windup: Pose;
  strike: Pose;
  follow: Pose;
  /** Seconds at which the wind-up, strike and follow-through poses are reached. */
  times: [number, number, number];
  /** Strike easing: melee accelerates into the hit, ranged kicks out fast. */
  strikeEase: (u: number) => number;
}

/** Seconds after the swing starts when the arm is back at rest. */
const ATTACK_END = 0.48;

/** Overhead chop: arm cocked behind the head, torso twisted back, then a whip down and across. */
const MELEE: AttackStyle = {
  windup: {sx: 2.75, sz: 0.65, el: 1.9, yaw: -0.38, pitch: 0.12, dip: 0},
  strike: {sx: 0.8, sz: -0.12, el: 0.12, yaw: 0.36, pitch: -0.24, dip: 0.05},
  follow: {sx: 0.4, sz: -0.18, el: 0.28, yaw: 0.42, pitch: -0.27, dip: 0.06},
  times: [0.075, 0.15, 0.22],
  strikeEase: easeIn,
};

/** Aim, recoil kick, settle: for weapons that fire projectiles. */
const RANGED: AttackStyle = {
  windup: {sx: 1.5, sz: -0.05, el: 0.1, yaw: 0.25, pitch: -0.05, dip: 0},
  strike: {sx: 1.95, sz: 0, el: 0.38, yaw: 0.12, pitch: 0.1, dip: 0},
  follow: {sx: 1.4, sz: -0.05, el: 0.15, yaw: 0.2, pitch: 0, dip: 0.02},
  times: [0.06, 0.11, 0.24],
  strikeEase: easeOut,
};

function attackStyle(weaponId: WeaponId): AttackStyle {
  const w = WEAPONS[weaponId];
  return w && w.projectileSpeed > 0 ? RANGED : MELEE;
}

function sampleAttack(style: AttackStyle, time: number, base: Pose, side: number): Pose {
  const [tw, ts, tf] = style.times;
  if (time >= ATTACK_END) return base;
  let from: Pose;
  let to: Pose;
  let u: number;
  if (time < tw) {
    from = base;
    to = mirror(style.windup, side);
    u = easeOut(time / tw);
  } else if (time < ts) {
    from = mirror(style.windup, side);
    to = mirror(style.strike, side);
    u = style.strikeEase((time - tw) / (ts - tw));
  } else if (time < tf) {
    from = mirror(style.strike, side);
    to = mirror(style.follow, side);
    u = easeOut((time - ts) / (tf - ts));
  } else {
    from = mirror(style.follow, side);
    to = base;
    u = easeInOut((time - tf) / (ATTACK_END - tf));
  }
  return {
    sx: lerp(from.sx, to.sx, u),
    sz: lerp(from.sz, to.sz, u),
    el: lerp(from.el, to.el, u),
    yaw: lerp(from.yaw, to.yaw, u),
    pitch: lerp(from.pitch, to.pitch, u),
    dip: lerp(from.dip, to.dip, u),
  };
}

function mirror(p: Pose, side: number): Pose {
  return {...p, sz: p.sz * side, yaw: p.yaw * side};
}

interface ArmMotion {
  prevSwing: number;
  /** Seconds since this arm's current attack started. */
  time: number;
}

function createMotion() {
  const arm = (): ArmMotion => ({prevSwing: 0, time: ATTACK_END});
  const smooth = () => ({sx: 0, sz: 0, el: 0});
  return {
    walk: 0,
    phase: 0,
    prevHit: 0,
    hitSide: 1,
    init: false,
    arms: {left: arm(), right: arm()},
    smooth: {torsoPitch: 0, torsoYaw: 0, left: smooth(), right: smooth()},
  };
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
