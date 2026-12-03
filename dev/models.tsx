// Local model viewer: old React-mesh enemies (back row) vs new crowd rigs (front row).
// Open http://localhost:5199/models.html. Not part of the Playground upload.
import {OrbitControls} from '@react-three/drei';
import {Canvas, useFrame} from '@react-three/fiber';
import React, {useRef} from 'react';
import {createRoot} from 'react-dom/client';
import * as THREE from 'three';
import {GoblinMesh3D, SkeletonMesh3D} from '../components/ArenaModels';
import {CrowdRenderer, type CrowdEnemy, type CrowdHandle} from '../crowd';
import {PostEffects, SceneEnvironment} from '../lookdev';

const kinds = ['skeleton', 'goblin', 'brute'] as const;
const enemies: CrowdEnemy[] = kinds.map((kind, i) => ({kind, x: (i - 1) * 1.6, z: 1.2, rotY: Math.PI * 0.85, hitFlash: 0, speed: 2, alive: true}));

function Driver() {
  const crowd = useRef<CrowdHandle>(null);
  const t = useRef(0);
  useFrame((_, dt) => {
    t.current += dt;
    // Walk in place by nudging x back and forth so the walk cycle runs; flash the middle one every 2 s.
    for (const [i, e] of enemies.entries()) {
      e.x = (i - 1) * 1.6 + Math.sin(t.current * 3) * 0.08;
      e.hitFlash = i === 1 && t.current % 2 < 0.14 ? 0.14 - (t.current % 2) : 0;
    }
    crowd.current?.sync(enemies, dt);
  });
  return <CrowdRenderer handleRef={crowd} />;
}

function App() {
  return (
    <Canvas shadows dpr={[1, 2]} camera={{position: [0.6, 4.2, 4.4], fov: 34}} gl={{toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05}}>
      <color attach="background" args={['#3a2a1e']} />
      <ambientLight color="#ffe7c4" intensity={0.3} />
      <hemisphereLight color="#ffd8a8" groundColor="#7c5233" intensity={0.45} />
      <directionalLight position={[14, 26, 16]} intensity={2.4} color="#fff3d6" castShadow shadow-mapSize={[2048, 2048]} />
      <SceneEnvironment />
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[20, 20]} />
        <meshStandardMaterial color="#c9a675" roughness={0.9} />
      </mesh>
      <group position={[-1.6, 0, -1.2]} rotation-y={Math.PI * 0.85}><SkeletonMesh3D /></group>
      <group position={[0, 0, -1.2]} rotation-y={Math.PI * 0.85}><GoblinMesh3D /></group>
      <group position={[1.6, 0, -1.2]} rotation-y={Math.PI * 0.85}><GoblinMesh3D brute /></group>
      <Driver />
      <PostEffects />
      <OrbitControls target={[0, 1, 0]} />
    </Canvas>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
