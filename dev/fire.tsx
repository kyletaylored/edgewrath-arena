/// <reference types="vite/client" />
/**
 * Local preview of the fire effects (fireFx.ts / fireFxView.tsx) on the sandstone floor, in the game's
 * post effects, from the game camera's angle. Loops one effect so frame sequences can be captured.
 *
 *   /fire.html?fx=brazier|shot|cannon|nova|breath|lane|ring|wall|frost|all   (default all)
 *   &cam=game|close                                              (default game)
 *   &q=potato|balanced|high                                      quality tier (default high)
 *   &t=1.25                                                      freeze the loop at this time (seconds)
 */
import {Canvas, useFrame, useThree} from '@react-three/fiber';
import React, {useEffect} from 'react';
import {createRoot} from 'react-dom/client';
import * as THREE from 'three';
import config from '../playground_config.json';

(globalThis as any).playgroundConfig = config.values;
const q = new URLSearchParams(location.search);
const fx = q.get('fx') ?? 'all';
const cam = q.get('cam') ?? 'game';
const freeze = q.get('t');
localStorage.setItem('edgewrath_quality_v1', q.get('q') ?? 'high');

const [{FireFxView, FireFlame}, fireBase, fireEffects, {PostEffects, SceneEnvironment}, {PackedModel}, {DECOR_BRAZIER}, {setQualityPreference}] = await Promise.all([
  import('../fireFxView'),
  import('../fireFx'),
  import('../fireFxEffects'),
  import('../lookdev'),
  import('../packedModel'),
  import('../modelDecorBrazier'),
  import('../quality'),
]);
setQualityPreference((q.get('q') ?? 'high') as 'high');
const fire = {...fireBase, ...fireEffects};

const shots = Array.from({length: 8}, () => ({active: false, fromPlayer: true, x: 0, y: 1.18, z: 0, vx: 0, vz: 0, life: 0, scale: 0.38, color: fire.FIRE_ORANGE, explosive: false}));
// ?period= sets how often the effect replays (seconds).
const PERIOD = Number(q.get('period') ?? 2.2);
let loopT = 0;
let fired = -1;

function Driver() {
  const {camera} = useThree();
  useEffect(() => {
    if (cam === 'close') camera.position.set(0, 3.2, 6.5);
    else camera.position.set(0, 13, 11);
    camera.lookAt(0, cam === 'close' ? 1.2 : 0.6, 0);
  }, [camera]);
  useFrame((_, real) => {
    const dt = freeze ? 1 / 60 : Math.min(real, 1 / 30);
    loopT += dt;
    const cycle = Math.floor(loopT / PERIOD);
    const t = loopT - cycle * PERIOD;
    if (cycle !== fired) {
      fired = cycle;
      if (fx === 'shot' || fx === 'cannon' || fx === 'all') {
        const s = shots[0];
        Object.assign(s, {active: true, x: -6, z: 0.5, vx: 14, vz: -1, life: 0.9, scale: fx === 'cannon' ? 0.48 : 0.38, color: fx === 'cannon' ? '#ef4444' : fire.FIRE_ORANGE, explosive: fx === 'cannon'});
      }
      if (fx === 'nova' || fx === 'all') {
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          Object.assign(shots[1 + i], {active: true, x: Math.sin(a) * 0.9, z: Math.cos(a) * 0.9 + (fx === 'all' ? 4 : 0), vx: Math.sin(a) * 13, vz: Math.cos(a) * 13, life: 0.5, scale: 0.4, color: fire.FIRE_ORANGE, explosive: false});
        }
        fire.fireRing(0, fx === 'all' ? 4 : 0, 0.8, 4.5, 0.45);
      }
      if (fx === 'ring') fire.fireRing(0, 0, 0.5, 5.4, 0.55), fire.fireBurst(0, 0.6, 0, 1.6, 12);
      if (fx === 'wall') fire.fireRing(0, 0, 3.5, 3.5, 1.8);
      if (fx === 'frost') {
        fire.fireRing(-3, 0, 2.5, 2.5, 1.8, fire.FROST);
        fire.fireBreath(1.5, 1.4, 2, 1, -0.4, 9, 0.7, 1, fire.FROST);
        Object.assign(shots[0], {active: true, x: -6, z: -3, vx: 14, vz: 0, life: 0.9, scale: 0.38, color: fire.FROST_BLUE, explosive: false});
      }
      if (fx === 'breath' || fx === 'all') fire.fireBreath(-4, 1.5, -3, 1, 0.3, 13, 0.9, 0.6);
      if (fx === 'lane' || fx === 'all') fire.fireLane(-6, fx === 'all' ? -5 : 0, 1, 0, 12, 1.6, 1.4);
    }
    for (const s of shots) {
      if (!s.active) continue;
      s.x += s.vx * dt;
      s.z += s.vz * dt;
      s.life -= dt;
      // The single shot hits something halfway across.
      if (s.life <= 0 || (s === shots[0] && s.x > 1.5 && fx !== 'frost')) s.active = false;
    }
    fire.stepFireFx(dt, shots);
    void t;
  });
  return null;
}

function App() {
  return (
    <Canvas shadows dpr={1} camera={{fov: 45, position: [0, 13, 11]}} gl={{antialias: false}} onCreated={({gl}) => {
      gl.toneMapping = THREE.ACESFilmicToneMapping;
      gl.toneMappingExposure = 1.05;
    }}>
      <color attach="background" args={['#c9a173']} />
      <ambientLight intensity={0.6} />
      <directionalLight position={[8, 14, 6]} intensity={2.2} castShadow />
      <SceneEnvironment />
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[60, 60]} />
        <meshStandardMaterial color="#d8b083" roughness={0.9} />
      </mesh>
      {(fx === 'brazier' || fx === 'all') && (
        <group position={fx === 'all' ? [5, 0, -2] : [0, 0, 0]}>
          <PackedModel model={DECOR_BRAZIER} height={1.7} />
          <FireFlame position={[0, 1.62, 0]} size={0.95} />
          <pointLight position={[0, 2.35, 0]} color="#ff9933" intensity={18} distance={13} decay={1.4} />
        </group>
      )}
      <FireFxView />
      <Driver />
      <PostEffects />
    </Canvas>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
