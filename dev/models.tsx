// Local model viewer: old React-mesh enemies (back row) vs new crowd rigs (front row).
// Open http://localhost:5199/models.html. Not part of the Playground upload.
//   ?cam=game     the in-game camera angle (default)
//   ?solo=<kind>  one crowd rig alone at the origin, e.g. ?solo=skeleton
//   ?cam=front    with solo, a close three-quarter view for comparing against concept art
//   ?hero=<class>&armor=<id,id>  the hero rig alone, e.g. ?hero=barbarian&armor=dad_jeans&cam=front
import {OrbitControls} from '@react-three/drei';
import {Canvas, useFrame} from '@react-three/fiber';
import React, {useRef} from 'react';
import {createRoot} from 'react-dom/client';
import * as THREE from 'three';
import {GoblinMesh3D, SkeletonMesh3D} from '../components/ArenaModels';
import {CrowdRenderer, type CrowdEnemy, type CrowdHandle} from '../crowd';
import {HeroModel} from '../heroRig';
import {PostEffects, SceneEnvironment} from '../lookdev';
import type {ArmorId, HeroClassId} from '../types';

const params = new URLSearchParams(location.search);
const hero = params.get('hero') as HeroClassId | null;
const heroArmor = (params.get('armor')?.split(',').filter(Boolean) ?? []) as ArmorId[];
const solo = params.get('solo') ?? (hero ? 'hero' : null);
const cam = params.get('cam') ?? 'game';

const CAMERAS: Record<string, {position: [number, number, number]; fov: number; target: [number, number, number]}> = {
  game: {position: [0.6, 4.2, 4.4], fov: 34, target: [0, 1, 0]},
  front: {position: [-1.6, 1.6, -3.6], fov: 30, target: [0, 1.05, 0]},
};
const baseView = CAMERAS[cam] ?? CAMERAS.game;
// Bigger rigs need the camera further back.
const zoom = solo === 'brute' ? 1.55 : 1;
const view = {
  ...baseView,
  position: baseView.position.map((v, i) => (i === 1 ? v : v * zoom)) as [number, number, number],
  target: baseView.target.map((v, i) => (i === 1 ? v * zoom : v)) as [number, number, number],
};

const kinds = hero ? [] : solo ? [solo] : ['skeleton', 'goblin', 'brute'];
const enemies: CrowdEnemy[] = kinds.map((kind, i) => ({
  kind,
  x: solo ? 0 : (i - 1) * 1.6,
  z: solo ? 0 : 1.2,
  rotY: solo ? 0 : Math.PI * 0.85,
  hitFlash: 0,
  speed: 2,
  alive: true,
}));

function Driver() {
  const crowd = useRef<CrowdHandle>(null);
  const t = useRef(0);
  useFrame((_, dt) => {
    t.current += dt;
    // Nudge x back and forth so the walk cycle runs; flash the middle one every 2 s.
    for (const [i, e] of enemies.entries()) {
      const baseX = solo ? 0 : (i - 1) * 1.6;
      e.x = baseX + (solo ? 0 : Math.sin(t.current * 3) * 0.08);
      e.hitFlash = !solo && i === 1 && t.current % 2 < 0.14 ? 0.14 - (t.current % 2) : 0;
    }
    crowd.current?.sync(enemies, dt);
  });
  return <CrowdRenderer handleRef={crowd} />;
}

const heroAnim = {current: {leftSwing: 0, rightSwing: 0, wrath: 0, shieldTime: 0, hitFlash: 0}};

function HeroPreview({classId, armor}: {classId: HeroClassId; armor: ArmorId[]}) {
  return (
    <HeroModel
      classId={classId}
      leftWeapon={classId === 'barbarian' ? 'battle_axe' : 'magic_staff'}
      rightWeapon={classId === 'barbarian' ? 'sun_mace' : 'flintlock'}
      ownedArmor={armor}
      animRef={heroAnim}
      isMoving={false}
    />
  );
}

function App() {
  return (
    <Canvas shadows dpr={[1, 2]} camera={{position: view.position, fov: view.fov}} gl={{toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05}}>
      <color attach="background" args={[solo ? '#d4d4d4' : '#3a2a1e']} />
      <ambientLight color="#ffe7c4" intensity={0.3} />
      <hemisphereLight color="#ffd8a8" groundColor="#7c5233" intensity={0.45} />
      <directionalLight position={[14, 26, 16]} intensity={2.4} color="#fff3d6" castShadow shadow-mapSize={[2048, 2048]} />
      <SceneEnvironment />
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[20, 20]} />
        <meshStandardMaterial color={solo ? '#bdbdbd' : '#c9a675'} roughness={0.9} />
      </mesh>
      {!solo && (
        <>
          <group position={[-1.6, 0, -1.2]} rotation-y={Math.PI * 0.85}><SkeletonMesh3D /></group>
          <group position={[0, 0, -1.2]} rotation-y={Math.PI * 0.85}><GoblinMesh3D /></group>
          <group position={[1.6, 0, -1.2]} rotation-y={Math.PI * 0.85}><GoblinMesh3D brute /></group>
        </>
      )}
      <Driver />
      {hero && <HeroPreview classId={hero} armor={heroArmor} />}
      <PostEffects />
      <OrbitControls target={view.target} />
    </Canvas>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
