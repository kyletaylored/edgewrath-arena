// Local model viewer: old React-mesh enemies (back row) vs new crowd rigs (front row).
// Open http://localhost:5199/models.html. Not part of the Playground upload.
//   ?cam=game     the in-game camera angle (default)
//   ?solo=<kind>  one crowd rig alone at the origin, e.g. ?solo=skeleton (also goblin, brute, archer, bat, bomber, shield)
//   ?cam=front    with solo, a close three-quarter view for comparing against concept art
//   ?hero=<class>&armor=<id|slot,...>  the hero rig alone, e.g. ?hero=barbarian&armor=head,feet&cam=front (armor=all for the full set)
//   ?rival=<grog|pip|aurelia|vex|zane>  a rival champion alone, with its stage's weapons (weapons= still overrides)
//   ?ally=1 | ?ally=golden  Sir Bumbles alone (standard or Golden Squire); attack=1 swings every 1.15 s, walk=1 walks him forward on a loop
//   ?zoom=1.4     pull the camera back (e.g. to fit a tall hat)
//   ?cam=side     with solo or hero, a side-on view for reading swings and lean
//   Animation triggers, for solo rigs and the hero:
//     ?attack=1   enemies count down attackCd and attack every 1.45 s (hero: alternates hands; or left|right|both)
//     ?hit=1      a hit every 2.5 s
//     ?walk=1     walk in place
//     ?wrath=0.8  (hero) Wrath level
//     ?weapons=battle_axe,flintlock  (hero) left and right weapons
//     ?turn=2.4   (hero) turn the hero this many radians, as when it faces an aim in a round (2.4 shows its front to the game camera)
//   ?crowd=150    stress test: that many crowd enemies circling, attacking and getting hit, with the perf overlay
//   ?manual=1     deterministic time: nothing moves until window.__advanceTo(seconds) is called (see dev/bench/frames.mjs)
import {OrbitControls} from '@react-three/drei';
import {advance, Canvas, useFrame} from '@react-three/fiber';
import React, {useRef} from 'react';
import {createRoot} from 'react-dom/client';
import * as THREE from 'three';
import {GoblinMesh3D, SkeletonMesh3D} from '../components/ArenaModels';
import {CrowdRenderer, type CrowdEnemy, type CrowdHandle} from '../crowd';
import {type AllyAnim, SquireAllyModel} from '../allyRig';
import {gearForClass} from '../classGear';
import {HeroModel} from '../heroRig';
import {PostEffects, SceneEnvironment} from '../lookdev';
import type {ArmorId, HeroClassId, WeaponId} from '../types';
import {installPerfOverlay} from './perf-overlay';

const params = new URLSearchParams(location.search);
// Rival champions: class, stage weapons and name (as in constants.ts), for ?rival=<id>.
const RIVALS: Record<string, [HeroClassId, WeaponId, WeaponId, string]> = {
  grog: ['barbarian', 'battle_axe', 'sun_mace', 'Sir Grog the Grumpy'],
  pip: ['bard', 'battle_lute', 'flintlock', 'Lute-Lord Pip'],
  aurelia: ['paladin', 'sun_mace', 'magic_staff', 'Dame Aurelia the Gleaming'],
  vex: ['wizard', 'magic_staff', 'flintlock', 'Arch-Vex the Gun-Mage'],
  zane: ['rogue', 'twin_dagger', 'flintlock', 'Viper-Step Zane'],
};
const rival = RIVALS[params.get('rival') ?? ''];
const hero = (params.get('hero') as HeroClassId | null) ?? rival?.[0] ?? null;
// Gear by id, or by slot name (head, body, legs, feet, all) for the hero's own class pieces.
const heroArmor = (params.get('armor')?.split(',').filter(Boolean) ?? []).flatMap((a): ArmorId[] => {
  const own = hero ? gearForClass(hero) : [];
  if (a === 'all') return own.map((g) => g.id);
  const bySlot = own.find((g) => g.slot === a);
  return [bySlot ? bySlot.id : (a as ArmorId)];
});
const ally = params.get('ally');
const solo = params.get('solo') ?? (hero ? 'hero' : ally ? 'ally' : null);
const cam = params.get('cam') ?? 'game';
const attack = params.get('attack');
const hitOn = params.get('hit') === '1';
const walkOn = params.get('walk') === '1';
const wrath = Number(params.get('wrath') ?? 0);
const weapons = (params.get('weapons')?.split(',') as WeaponId[] | undefined) ?? (rival ? [rival[1], rival[2]] : undefined);
const crowdCount = Number(params.get('crowd') ?? 0);
const manual = params.get('manual') === '1';
const turn = Number(params.get('turn') ?? 0);
if (crowdCount || params.get('perf') === '1') installPerfOverlay();

const CAMERAS: Record<string, {position: [number, number, number]; fov: number; target: [number, number, number]}> = {
  game: {position: [0.6, 4.2, 4.4], fov: 34, target: [0, 1, 0]},
  front: {position: [-1.6, 1.6, -3.6], fov: 30, target: [0, 1.05, 0]},
  side: {position: [-4.2, 1.5, -0.6], fov: 30, target: [0, 1.05, 0]},
  crowd: {position: [0, 15, 15], fov: 40, target: [0, 0, 0]},
};
const baseView = CAMERAS[crowdCount ? 'crowd' : cam] ?? CAMERAS.game;
// Bigger rigs need the camera further back.
const zoom = solo === 'brute' ? 1.55 : Number(params.get('zoom') ?? 1);
const view = {
  ...baseView,
  position: baseView.position.map((v, i) => (i === 1 ? v : v * zoom)) as [number, number, number],
  target: baseView.target.map((v, i) => (i === 1 ? v * zoom : v)) as [number, number, number],
};

const kinds = hero || ally ? [] : crowdCount ? [] : solo ? [solo] : ['skeleton', 'goblin', 'brute'];
const enemies: (CrowdEnemy & {attackCd: number; baseX: number; angle: number; radius: number})[] = kinds.map((kind, i) => ({
  kind,
  x: solo ? 0 : (i - 1) * 1.6,
  z: solo ? 0 : 1.2,
  rotY: solo ? 0 : Math.PI * 0.85,
  hitFlash: 0,
  speed: 2,
  alive: true,
  attackCd: 1.45,
  baseX: solo ? 0 : (i - 1) * 1.6,
  angle: 0,
  radius: 0,
}));
// Stress crowd: concentric rings circling the origin, staggered attack and hit timers.
for (let i = 0; i < crowdCount; i++) {
  const ringIdx = Math.floor(i / 30);
  const angle = ((i % 30) / 30) * Math.PI * 2 + ringIdx * 0.3;
  enemies.push({
    kind: ['skeleton', 'goblin', 'brute'][i % 3],
    x: 0,
    z: 0,
    rotY: 0,
    hitFlash: 0,
    speed: 2.5,
    alive: true,
    attackCd: (i * 0.37) % 1.45,
    baseX: 0,
    angle,
    radius: 3 + ringIdx * 1.6,
  });
}

/** Seconds between scripted hits. */
const HIT_EVERY = 2.5;

function Driver() {
  const crowd = useRef<CrowdHandle>(null);
  const t = useRef(0);
  useFrame((_, dt) => {
    const prev = t.current;
    t.current += dt;
    const now = t.current;
    for (const [i, e] of enemies.entries()) {
      if (crowdCount) {
        // Circle the origin; every third enemy stops to attack, so wind-ups and swings show in the crowd.
        const stopped = i % 3 === 0;
        if (!stopped) e.angle += (dt * e.speed) / e.radius;
        e.x = Math.cos(e.angle) * e.radius;
        e.z = Math.sin(e.angle) * e.radius;
        e.rotY = stopped ? Math.atan2(e.x, e.z) : Math.atan2(-Math.sin(e.angle), Math.cos(e.angle)) + Math.PI;
      } else {
        // Nudge x back and forth so the walk cycle runs; flash the middle one every 2 s.
        e.x = e.baseX + (solo && !walkOn ? 0 : Math.sin(now * 3) * 0.08);
        if (!solo) e.hitFlash = i === 1 && now % 2 < 0.14 ? 0.14 - (now % 2) : 0;
      }
      if (attack || crowdCount) {
        e.attackCd -= dt;
        if (e.attackCd <= 0) e.attackCd = e.kind === 'goblin' ? 1.15 : 1.45;
      }
      if ((hitOn && solo) || crowdCount) {
        const offset = crowdCount ? (i * 0.53) % HIT_EVERY : 0.7;
        if (Math.floor((now - offset) / HIT_EVERY) !== Math.floor((prev - offset) / HIT_EVERY)) e.hitFlash = 0.14;
        else e.hitFlash = Math.max(0, e.hitFlash - dt);
      }
    }
    crowd.current?.sync(enemies, dt);
  });
  return <CrowdRenderer handleRef={crowd} />;
}

const heroAnim = {current: {leftSwing: 0, rightSwing: 0, wrath, shieldTime: 0, hitFlash: 0}};

/** Mimics Game.tsx: swings jump to 1 and decay at 4.2/s, hitFlash decays at 3/s. */
function HeroDriver() {
  const t = useRef(0);
  const swings = useRef(0);
  useFrame((_, dt) => {
    const prev = t.current;
    t.current += dt;
    const a = heroAnim.current;
    a.leftSwing = Math.max(0, a.leftSwing - dt * 4.2);
    a.rightSwing = Math.max(0, a.rightSwing - dt * 4.2);
    a.hitFlash = Math.max(0, a.hitFlash - dt * 3);
    if (attack && Math.floor(t.current / 0.9) !== Math.floor(prev / 0.9)) {
      const n = swings.current++;
      if (attack === 'left' || attack === 'both' || (attack !== 'right' && n % 2 === 0)) a.leftSwing = 1;
      if (attack === 'right' || attack === 'both' || (attack !== 'left' && n % 2 === 1)) a.rightSwing = 1;
    }
    if (hitOn && Math.floor((t.current - 0.45) / HIT_EVERY) !== Math.floor((prev - 0.45) / HIT_EVERY)) a.hitFlash = 1;
  });
  return null;
}

function HeroPreview({classId, armor}: {classId: HeroClassId; armor: ArmorId[]}) {
  return (
    <>
      <HeroDriver />
      <group rotation-y={turn}>
      <HeroModel
        classId={classId}
        leftWeapon={weapons?.[0] ?? (classId === 'barbarian' ? 'battle_axe' : 'magic_staff')}
        rightWeapon={weapons?.[1] ?? (classId === 'barbarian' ? 'sun_mace' : 'flintlock')}
        ownedArmor={armor}
        animRef={heroAnim}
        isMoving={walkOn}
        rival={rival?.[3]}
      />
      </group>
    </>
  );
}

const allyAnim: {current: AllyAnim} = {current: {swing: 0, hitFlash: 0}};

/** Mimics Game.tsx's ally block: swing jumps to 1 on a strike and decays at 4.2/s, hitFlash decays at 3/s. Walking moves him forward and loops back. */
function AllyPreview({golden}: {golden: boolean}) {
  const group = useRef<THREE.Group>(null);
  const t = useRef(0);
  useFrame((_, dt) => {
    const prev = t.current;
    t.current += dt;
    const a = allyAnim.current;
    a.swing = Math.max(0, a.swing - dt * 4.2);
    a.hitFlash = Math.max(0, a.hitFlash - dt * 3);
    if (attack && Math.floor(t.current / 1.15) !== Math.floor(prev / 1.15)) a.swing = 1;
    if (hitOn && Math.floor((t.current - 0.6) / HIT_EVERY) !== Math.floor((prev - 0.6) / HIT_EVERY)) a.hitFlash = 1;
    if (walkOn && group.current) group.current.position.z = 1.6 - ((t.current * 1.6) % 3.2);
  });
  return (
    <group ref={group}>
      <SquireAllyModel upgraded={golden} animRef={allyAnim} />
    </group>
  );
}

// Deterministic stepping for frame captures: advance in 1/60 s steps up to the requested time.
let manualTime = 0;
(window as any).__advanceTo = (target: number) => {
  while (manualTime + 1e-6 < target) {
    manualTime = Math.min(target, manualTime + 1 / 60);
    advance(manualTime);
  }
  return manualTime;
};

function App() {
  return (
    <Canvas frameloop={manual ? 'never' : 'always'} shadows dpr={[1, 2]} camera={{position: view.position, fov: view.fov}} gl={{toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05}}>
      <color attach="background" args={[solo ? '#d4d4d4' : '#3a2a1e']} />
      <ambientLight color="#ffe7c4" intensity={0.3} />
      <hemisphereLight color="#ffd8a8" groundColor="#7c5233" intensity={0.45} />
      <directionalLight position={[14, 26, 16]} intensity={2.4} color="#fff3d6" castShadow shadow-mapSize={[2048, 2048]} />
      <SceneEnvironment />
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[crowdCount ? 60 : 20, crowdCount ? 60 : 20]} />
        <meshStandardMaterial color={solo ? '#bdbdbd' : '#c9a675'} roughness={0.9} />
      </mesh>
      {!solo && !crowdCount && (
        <>
          <group position={[-1.6, 0, -1.2]} rotation-y={Math.PI * 0.85}><SkeletonMesh3D /></group>
          <group position={[0, 0, -1.2]} rotation-y={Math.PI * 0.85}><GoblinMesh3D /></group>
          <group position={[1.6, 0, -1.2]} rotation-y={Math.PI * 0.85}><GoblinMesh3D brute /></group>
        </>
      )}
      <Driver />
      {hero && <HeroPreview classId={hero} armor={heroArmor} />}
      {ally && <AllyPreview golden={ally === 'golden'} />}
      <PostEffects />
      <OrbitControls target={view.target} />
    </Canvas>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
