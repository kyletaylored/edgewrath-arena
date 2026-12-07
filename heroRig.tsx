/**
 * Shared hero rig: one body plan for every hero class, built from simple
 * shapes the same way as the crowd rigs (parts baked into one mesh per bone
 * and material), with class-specific heads and outfits and the four gear
 * pieces, each drawn its own way per class (heroGear.ts).
 *
 * `<HeroModel />` is a drop-in for `HeroCharacter3D` (same props, same
 * animations, same weapon placement). Classes that haven't been rebuilt from
 * their concept sheets yet fall back to `HeroCharacter3D`.
 *
 * Joints match the old model so weapons (heroWeapons.tsx) sit in the hands unchanged:
 * shoulders at (±0.38, 1.38, 0), hips at (±0.15, 0.72, 0), facing -Z, feet at
 * y = 0. On top of that the rig has a spine (the torso, head and arms twist
 * and lean around the waist), elbows and knees. Weapons ride the forearm,
 * offset back to the shoulder, and tilt at the wrist during a move.
 */


import {useFrame} from '@react-three/fiber';
import React, {useEffect, useMemo, useRef} from 'react';
import * as THREE from 'three';
import {HeroCharacter3D} from './components/ArenaModels';
import {HERO_CLASSES} from './constants';
import {bake, createMaterials} from './crowd';
import {type Geometry, HALF_PI, type MaterialKey} from './crowdShapes';
import {ATTACK_END, attackStyle, createMotion, easeInOut, easeOut, type Pose, sampleAttack, WALK_RATE} from './heroMotion';
import {type Armor, barbarianParts, type HeroBone, type HeroParts, offset, PIVOTS} from './heroParts';
import {bardParts} from './heroBard';
import {monkParts} from './heroMonk';
import {paladinParts} from './heroPaladin';
import {applyRival, rivalAccent, rivalFor} from './heroRivals';
import {rogueParts} from './heroRogue';
import {addGear} from './heroGear';
import {HeroWeapon, MOUNTS} from './heroWeapons';
import {wizardParts} from './heroWizard';
import {tintMaterial, useArenaTheme} from './arenaThemes';
import {type ArmorId, type HeroClassId, type WeaponId} from './types';


/** The part builder for each class. Any class without one falls back to HeroCharacter3D. */
const PART_BUILDERS: Partial<Record<HeroClassId, (a: Armor) => HeroParts>> = {
  barbarian: barbarianParts,
  wizard: wizardParts,
  bard: bardParts,
  paladin: paladinParts,
  rogue: rogueParts,
  monk: monkParts,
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
  /** Read every frame instead of `isMoving` when given, so starting and stopping doesn't re-render. */
  movingRef?: React.MutableRefObject<boolean>;
  /** A rival champion's name: dresses the class in that rival's own look (heroRivals.ts). */
  rival?: string;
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

function RiggedHero({classId, leftWeapon, rightWeapon, ownedArmor, animRef, isMoving, movingRef, rival}: HeroModelProps) {
  const def = HERO_CLASSES[classId];
  const look = rivalFor(rival, classId);
  const armorKey = [...ownedArmor].sort().join(',');
  const materials = useMemo(createMaterials, []);
  const baked = useMemo(() => {
    const armor: Armor = {
      jeans: ownedArmor.includes('dad_jeans'),
      crown: ownedArmor.includes('tinfoil_crown'),
      sandals: ownedArmor.includes('socks_sandals'),
      robe: ownedArmor.includes('arch_bathrobe'),
    };
    const parts = applyRival(look, addGear(classId, armor, PART_BUILDERS[classId]!(armor)));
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
  }, [classId, armorKey, materials, look]);

  useEffect(
    () => () => {
      for (const list of Object.values(baked)) for (const m of list) m.geometry.dispose();
    },
    [baked],
  );
  useEffect(() => () => Object.values(materials).forEach((m) => m.dispose()), [materials]);
  // Rival champions wear the arena's colours too; the player's hero never does.
  const foeTint = useArenaTheme().foeTint;
  useEffect(() => {
    tintMaterial(materials.body, rival ? foeTint : null);
    tintMaterial(materials.metal, rival ? foeTint : null);
  }, [materials, rival, foeTint]);




  const scaleRef = useRef<THREE.Group>(null);
  const bones = useRef({} as Partial<Record<HeroBone, THREE.Group | null>>);
  const wrists = useRef({} as Partial<Record<'left' | 'right', THREE.Group | null>>);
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
    m.walk += (((movingRef ? movingRef.current : isMoving) ? 1 : 0) - m.walk) * Math.min(1, dt * 8);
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
        wr: 0,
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
      o.wr += (p.wr - o.wr) * k;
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
      wrists.current[side]?.rotation.set(o.wr * (MOUNTS[side === 'left' ? leftWeapon : rightWeapon].wrist ?? 1), 0, 0);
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
            <HeroWeapon
              weaponId={weaponId}
              hand={side}
              wristRef={(g) => {
                wrists.current[side] = g;
              }}
            />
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
          color={look ? rivalAccent(look) : classId === 'barbarian' ? '#ef4444' : def.accentColor}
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