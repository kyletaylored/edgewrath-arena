import '../../../lib/playgroundConfig';
import {OrbitControls} from '@react-three/drei';
import {Canvas, useFrame} from '@react-three/fiber';
import React, {useRef, useState} from 'react';
import * as THREE from 'three';
import {CLASS_SHOP_WEAPONS} from '../../../../../classWeapons';
import {gearForClass} from '../../../../../classGear';
import {HERO_CLASSES, WEAPONS} from '../../../../../constants';
import {HeroModel} from '../../../../../heroRig';
import {PostEffects, SceneEnvironment} from '../../../../../lookdev';
import type {ArmorId, HeroClassId, WeaponId} from '../../../../../types';
import DemoFrame, {Slider, Toggle} from '../DemoFrame';
import {R3FStats} from '../r3fStats';

/**
 * Real game code: the game's own HeroModel (heroRig.tsx) with the same setup as the hero view in
 * dev/models.tsx: the anim ref Game.tsx feeds, its decay rates, the front camera, the lights and the
 * game's SceneEnvironment and PostEffects from lookdev.tsx.
 */
const CLASSES = Object.keys(HERO_CLASSES) as HeroClassId[];

function weaponsFor(id: HeroClassId): WeaponId[] {
  const c = HERO_CLASSES[id];
  return [...new Set<WeaponId>([c.defaultLeft, c.defaultRight, ...(CLASS_SHOP_WEAPONS[id] as readonly WeaponId[])])];
}

type Anim = {leftSwing: number; rightSwing: number; wrath: number; shieldTime: number; hitFlash: number};

/** Mimics Game.tsx, as dev/models.tsx's HeroDriver does: swings jump to 1 and decay at 4.2/s, hitFlash decays at 3/s. */
function HeroDriver({anim, autoAttack}: {anim: React.MutableRefObject<Anim>; autoAttack: boolean}) {
  const t = useRef(0);
  const n = useRef(0);
  useFrame((_, dt) => {
    const prev = t.current;
    t.current += dt;
    const a = anim.current;
    a.leftSwing = Math.max(0, a.leftSwing - dt * 4.2);
    a.rightSwing = Math.max(0, a.rightSwing - dt * 4.2);
    a.hitFlash = Math.max(0, a.hitFlash - dt * 3);
    // dev/models.tsx's ?attack=1: alternate hands every 0.9 s.
    if (autoAttack && Math.floor(t.current / 0.9) !== Math.floor(prev / 0.9)) {
      if (n.current++ % 2 === 0) a.leftSwing = 1;
      else a.rightSwing = 1;
    }
  });
  return null;
}

export default function HeroViewerScene() {
  const [classId, setClassId] = useState<HeroClassId>('barbarian');
  const [slots, setSlots] = useState<Record<string, boolean>>({head: false, body: false, legs: false, feet: false});
  const [left, setLeft] = useState<WeaponId>(HERO_CLASSES.barbarian.defaultLeft);
  const [right, setRight] = useState<WeaponId>(HERO_CLASSES.barbarian.defaultRight);
  const [walk, setWalk] = useState(false);
  const [autoAttack, setAutoAttack] = useState(false);
  const [wrath, setWrath] = useState(0);
  const [post, setPost] = useState(true);
  const [stats, setStats] = useState('');
  const anim = useRef<Anim>({leftSwing: 0, rightSwing: 0, wrath: 0, shieldTime: 0, hitFlash: 0});
  anim.current.wrath = wrath;

  const pick = (id: HeroClassId) => {
    setClassId(id);
    setLeft(HERO_CLASSES[id].defaultLeft);
    setRight(HERO_CLASSES[id].defaultRight);
  };

  const gear = gearForClass(classId);
  const owned: ArmorId[] = gear.filter((g) => slots[g.slot]).map((g) => g.id);
  const weapons = weaponsFor(classId);
  const swing = (side: 'left' | 'right' | 'both') => {
    if (side !== 'right') anim.current.leftSwing = 1;
    if (side !== 'left') anim.current.rightSwing = 1;
  };

  return (
    <DemoFrame
      title="Hero viewer: the game's own HeroModel"
      badge="real game code"
      height={440}
      stats={stats}
      controls={
        <>
          <div style={{display: 'flex', flexWrap: 'wrap', gap: '0.35rem', flexBasis: '100%'}} role="group" aria-label="Hero class">
            {CLASSES.map((id) => (
              <button key={id} className="ew-btn" type="button" aria-pressed={classId === id} onClick={() => pick(id)}>
                {HERO_CLASSES[id].name}
              </button>
            ))}
          </div>
          {gear.map((g) => (
            <Toggle key={g.id} label={`${g.slot}: ${g.name}`} value={!!slots[g.slot]} onChange={(v) => setSlots((s) => ({...s, [g.slot]: v}))} />
          ))}
          <label>
            <span>Left hand</span>
            <select value={left} onChange={(e) => setLeft(e.target.value as WeaponId)}>
              {weapons.map((w) => (
                <option key={w} value={w}>
                  {WEAPONS[w]?.name ?? w}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Right hand</span>
            <select value={right} onChange={(e) => setRight(e.target.value as WeaponId)}>
              {weapons.map((w) => (
                <option key={w} value={w}>
                  {WEAPONS[w]?.name ?? w}
                </option>
              ))}
            </select>
          </label>
          <Slider label="Wrath" value={wrath} min={0} max={1} onChange={setWrath} format={(v) => v.toFixed(2)} />
          <Toggle label="Walk" value={walk} onChange={setWalk} />
          <Toggle label="Attack every 0.9 s" value={autoAttack} onChange={setAutoAttack} />
          <Toggle label="Post effects" value={post} onChange={setPost} />
          <button className="ew-btn" type="button" onClick={() => swing('left')}>
            Swing left
          </button>
          <button className="ew-btn" type="button" onClick={() => swing('right')}>
            Swing right
          </button>
          <button className="ew-btn" type="button" onClick={() => (anim.current.hitFlash = 1)}>
            Take a hit
          </button>
        </>
      }
      note="Drag to orbit. Every bone's parts are baked per material, so a whole hero with weapons stays at a few dozen draw calls. Gear only changes which parts go into the bake."
    >
      {({resetKey, paused}) => (
        <Canvas key={resetKey} frameloop={paused ? 'never' : 'always'} shadows dpr={[1, 2]} camera={{position: [-1.6, 1.6, -3.6], fov: 30}} gl={{toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05}} aria-label="A hero model turning on a stand">
          <color attach="background" args={['#3a2a1e']} />
          <ambientLight color="#ffe7c4" intensity={0.3} />
          <hemisphereLight color="#ffd8a8" groundColor="#7c5233" intensity={0.45} />
          <directionalLight position={[14, 26, 16]} intensity={2.4} color="#fff3d6" castShadow shadow-mapSize={[1024, 1024]} />
          <SceneEnvironment />
          <mesh rotation-x={-Math.PI / 2} receiveShadow>
            <circleGeometry args={[3, 48]} />
            <meshStandardMaterial color="#c9a675" roughness={0.9} />
          </mesh>
          <HeroDriver anim={anim} autoAttack={autoAttack} />
          <HeroModel classId={classId} leftWeapon={left} rightWeapon={right} ownedArmor={owned} animRef={anim} isMoving={walk} />
          {post && <PostEffects />}
          <OrbitControls target={[0, 1.05, 0]} />
          <R3FStats onText={setStats} />
        </Canvas>
      )}
    </DemoFrame>
  );
}
