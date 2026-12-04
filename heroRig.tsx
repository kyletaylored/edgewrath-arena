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
 * y = 0.
 */

import {useFrame} from '@react-three/fiber';
import React, {useEffect, useMemo, useRef} from 'react';
import * as THREE from 'three';
import {HeroCharacter3D, WeaponMesh3D} from './components/ArenaModels';
import {HERO_CLASSES} from './constants';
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

type HeroBone = 'root' | 'leftArm' | 'rightArm' | 'leftLeg' | 'rightLeg';

const PIVOTS: Record<HeroBone, Vec3> = {
  root: [0, 0, 0],
  leftArm: [-0.38, 1.38, 0],
  rightArm: [0.38, 1.38, 0],
  leftLeg: [-0.15, 0.72, 0],
  rightLeg: [0.15, 0.72, 0],
};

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

  const root: Part[] = [
    // Hips, torso and belt.
    {geo: cyl(0.27, 0.27, 0.16, 16), color: pants, pos: [0, 0.76, 0]},
    {geo: capsule(0.3, 0.34), color: a.robe ? '#f9c6d9' : tunic, pos: [0, 1.1, 0], scale: [1.05, 1, 0.85]},
    {geo: torus(0.3, 0.055), color: a.jeans ? '#6b3a1c' : leather, pos: [0, 0.85, 0], rot: [HALF_PI, 0, 0], scale: [1, 0.85, 1]},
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
    root.push(
      {geo: cyl(0.33, 0.37, 0.36, 18), color: '#f9c6d9', pos: [0, 0.68, 0]},
      {geo: torus(0.27, 0.08), color: '#fbd5e3', pos: [0, 1.42, 0], rot: [HALF_PI, 0, 0]},
      {geo: torus(0.31, 0.045), color: '#c084fc', pos: [0, 0.92, 0], rot: [HALF_PI, 0, 0]},
      {geo: sphere(0.06, 10, 8), color: '#c084fc', pos: [0.12, 0.92, -0.3]},
    );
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

  root.push(
    a.jeans
      ? {geo: torus(0.065, 0.024), color: '#c8962e', mat: 'metal', pos: [0, 0.85, -0.29]}
      : {geo: box(0.16, 0.11, 0.05), color: '#8a8f98', mat: 'metal', pos: [0, 0.85, -0.285]},
  );

  return {
    root,
    leftArm: heroArm(-1, skin, leather, a.robe),
    rightArm: heroArm(1, skin, leather, a.robe),
    leftLeg: heroLeg(-0.15, pants, a),
    rightLeg: heroLeg(0.15, pants, a),
  };
}

/** Bare muscular arm with a leather bracer; `side` is -1 for left, 1 for right. */
function heroArm(side: number, skin: string, leather: string, robe: boolean): Part[] {
  const x = 0.38 * side;
  const parts: Part[] = [
    {geo: sphere(0.12, 14, 10), color: robe ? '#f9c6d9' : skin, pos: [x, 1.38, 0]},
    {geo: capsule(0.1, 0.22), color: robe ? '#f9c6d9' : skin, pos: [x + 0.01 * side, 1.17, 0]},
    {geo: capsule(0.095, 0.14), color: skin, pos: [x + 0.02 * side, 0.92, 0]},
    {geo: sphere(0.11, 14, 10), color: skin, pos: [x + 0.02 * side, 0.77, -0.01], scale: [1, 1.05, 1.1]},
  ];
  parts.push(
    robe
      ? {geo: torus(0.11, 0.03), color: '#7dd3fc', mat: 'glow', pos: [x + 0.015 * side, 0.99, 0], rot: [HALF_PI, 0, 0]}
      : {geo: cyl(0.118, 0.118, 0.13, 14), color: leather, pos: [x + 0.015 * side, 0.98, 0]},
  );
  return parts;
}

/** Leg with pants and either big cuffed boots or socks and sandals. */
function heroLeg(x: number, pants: string, a: Armor): Part[] {
  const parts: Part[] = [{geo: capsule(0.12, 0.28), color: pants, pos: [x, 0.5, 0]}];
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
  return parts;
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

  const rootRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const auraRef = useRef<THREE.Mesh>(null);
  const shieldRef = useRef<THREE.Mesh>(null);

  // Same animation as HeroCharacter3D, so gameplay timing and feel don't change.
  useFrame(({clock}) => {
    const t = clock.getElapsedTime();
    const anim = animRef.current;
    const walkFreq = 12;
    const legAmp = isMoving ? 0.65 : 0;
    if (leftLegRef.current && rightLegRef.current) {
      leftLegRef.current.rotation.x = Math.sin(t * walkFreq) * legAmp;
      rightLegRef.current.rotation.x = Math.sin(t * walkFreq + Math.PI) * legAmp;
    }
    if (leftArmRef.current) {
      const swing = anim.leftSwing > 0 ? -Math.sin(anim.leftSwing * Math.PI) * 1.9 : 0;
      leftArmRef.current.rotation.x = swing + (isMoving ? Math.sin(t * walkFreq + Math.PI) * 0.45 : -0.15);
    }
    if (rightArmRef.current) {
      const swing = anim.rightSwing > 0 ? -Math.sin(anim.rightSwing * Math.PI) * 1.9 : 0;
      rightArmRef.current.rotation.x = swing + (isMoving ? Math.sin(t * walkFreq) * 0.45 : -0.15);
    }
    if (rootRef.current) {
      const rageScale = classId === 'barbarian' ? 1 + anim.wrath * 0.28 : 1 + anim.wrath * 0.08;
      rootRef.current.scale.setScalar(rageScale);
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

  return (
    <group ref={rootRef}>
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

      {meshes('root')}
      <group ref={leftArmRef} position={PIVOTS.leftArm}>
        {meshes('leftArm')}
        <WeaponMesh3D weaponId={leftWeapon} hand="left" />
      </group>
      <group ref={rightArmRef} position={PIVOTS.rightArm}>
        {meshes('rightArm')}
        <WeaponMesh3D weaponId={rightWeapon} hand="right" />
      </group>
      <group ref={leftLegRef} position={PIVOTS.leftLeg}>
        {meshes('leftLeg')}
      </group>
      <group ref={rightLegRef} position={PIVOTS.rightLeg}>
        {meshes('rightLeg')}
      </group>
    </group>
  );
}
