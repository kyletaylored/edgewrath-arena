// Local Ignis Rex viewer: the rigged dragon on its own, driven like the fight drives it. Not part of the Playground upload.
// Open http://localhost:5199/dragon.html
//   ?act=idle|walk|sweep|stomp|swoop|lanes|meteors|daze|fly|cycle   what it does (default cycle: walk, then every move in turn)
//   ?cam=game|side|front|close   the in-game angle (default), side-on, from the front, or a close view of the head
//   ?look=0.6     turn from its facing to the hero (radians); left out, the hero circles slowly
//   ?speed=2.6    walking speed, which sets the stride rate as in championMoves.ts
//   ?manual=1     deterministic time: nothing moves until window.__advanceTo(seconds) is called (see dev/bench/frames.mjs)
import {OrbitControls} from '@react-three/drei';
import {advance, Canvas, useFrame} from '@react-three/fiber';
import React, {useRef} from 'react';
import {createRoot} from 'react-dom/client';
import * as THREE from 'three';
import {dragonPose} from '../championMoves';
import {IgnisRexModel} from '../ignisRex';
import {PostEffects, SceneEnvironment} from '../lookdev';

const params = new URLSearchParams(location.search);
const act = params.get('act') ?? 'cycle';
const cam = params.get('cam') ?? 'game';
const lookParam = params.get('look');
const speed = Number(params.get('speed') ?? 2.6);
const manual = params.get('manual') === '1';

const CAMERAS: Record<string, {position: [number, number, number]; fov: number; target: [number, number, number]}> = {
  game: {position: [1.5, 12.5, 12.5], fov: 34, target: [0, 1.8, 0]},
  side: {position: [-13, 3, 0.5], fov: 30, target: [0, 2.1, 0]},
  front: {position: [4, 3.4, 10.5], fov: 30, target: [0, 2.1, 0]},
  close: {position: [2.2, 4.2, 5.5], fov: 30, target: [0, 3.2, 0]},
};
const view = CAMERAS[cam] ?? CAMERAS.game;

// Each move: its warning, how long it acts, and the whole-body tilt, lift and squash championMoves.ts gives it.
const MOVES: Record<string, {wind: number; act: number}> = {
  sweep: {wind: 1.0, act: 2.0},
  stomp: {wind: 0.8, act: 0.7},
  swoop: {wind: 1.1, act: 1.3},
  lanes: {wind: 1.0, act: 0.9},
  meteors: {wind: 0.9, act: 2.0},
};
const CYCLE = ['walk', 'sweep', 'walk', 'stomp', 'walk', 'swoop', 'lanes', 'meteors', 'daze'];
const LENGTH: Record<string, number> = {walk: 3, daze: 2, idle: 3, fly: 3};
const lengthOf = (a: string) => (MOVES[a] ? MOVES[a].wind + MOVES[a].act + 0.8 : LENGTH[a] ?? 3);

/** What the dragon is doing at time t, and how far into it. */
function at(t: number): [string, number] {
  if (act !== 'cycle') return [act, t % lengthOf(act)];
  const total = CYCLE.reduce((s, a) => s + lengthOf(a), 0);
  let u = t % total;
  for (const a of CYCLE) {
    if (u < lengthOf(a)) return [a, u];
    u -= lengthOf(a);
  }
  return ['idle', 0];
}

function Dragon() {
  const g = useRef<THREE.Group>(null);
  const clock = useRef({t: 0, phase: 0});
  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.1);
    const c = clock.current;
    c.t += dt;
    const [a, u] = at(c.t);
    const mv = MOVES[a];
    const p = dragonPose;
    p.at = performance.now() / 1000;
    p.look = lookParam !== null ? Number(lookParam) : Math.sin(c.t * 0.5) * 0.8;
    p.move = mv ? (a as typeof p.move) : '';
    p.wind = mv ? Math.min(1, u / mv.wind) : 0;
    p.act = mv ? Math.max(0, u - mv.wind) : 0;
    p.open = a === 'daze' ? 2 - u : 0;
    const walking = a === 'walk';
    p.walk += ((walking ? 1 : 0) - p.walk) * Math.min(1, dt * 6);
    if (walking) c.phase += speed * dt * 1.7;
    p.phase = c.phase;
    const k = p.wind;
    const winding = mv && u < mv.wind;
    let pitch = 0;
    let lift = 0;
    let squash = 1;
    if (a === 'sweep') pitch = winding ? 0.35 * k : 0;
    if (a === 'stomp') pitch = winding ? 0.3 * k : -0.15;
    if (a === 'lanes') pitch = winding ? 0.25 * k : 0;
    if (a === 'meteors') pitch = 0.3 * (winding ? k : 1);
    if (a === 'swoop') {
      if (winding) {
        squash = k < 0.45 ? 1 - 0.25 * (k / 0.45) : 1;
        lift = k >= 0.45 ? 2.2 * ((k - 0.45) / 0.55) : 0;
      } else if (p.act < mv.act) {
        lift = 2.2;
        pitch = -0.25;
      }
    }
    if (a === 'fly') lift = 2.5;
    p.wing = a === 'swoop' ? 1 : a === 'meteors' ? 0.7 : a === 'lanes' && winding ? 0.5 : a === 'sweep' && winding ? 0.4 : Math.max(0, p.wing - dt * 3);
    if (a === 'daze') squash = 0.93 + 0.05 * Math.sin(p.open * 14);
    const grp = g.current;
    if (!grp) return;
    const ph = p.phase;
    grp.position.y = lift + Math.abs(Math.sin(ph)) * 0.22 * p.walk;
    grp.rotation.order = 'YXZ';
    grp.rotation.set(pitch - Math.abs(Math.cos(ph)) * 0.06 * p.walk, cam === 'side' ? 0 : Math.PI, Math.sin(ph) * 0.07 * p.walk);
    grp.scale.set(1 + (1 - squash) * 0.6, squash, 1 + (1 - squash) * 0.6);
    const label = document.getElementById('act-label');
    if (label) label.textContent = `${a}${mv ? (winding ? ' (wind-up)' : ' (act)') : ''}`;
  });
  return (
    <group ref={g}>
      <IgnisRexModel />
    </group>
  );
}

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
    <>
      <Canvas frameloop={manual ? 'never' : 'always'} shadows dpr={[1, 2]} camera={{position: view.position, fov: view.fov}} gl={{toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05}}>
        <color attach="background" args={['#d4d4d4']} />
        <ambientLight color="#ffe7c4" intensity={0.3} />
        <hemisphereLight color="#ffd8a8" groundColor="#7c5233" intensity={0.45} />
        <directionalLight position={[14, 26, 16]} intensity={2.4} color="#fff3d6" castShadow shadow-mapSize={[2048, 2048]} />
        <SceneEnvironment />
        <mesh rotation-x={-Math.PI / 2} receiveShadow>
          <planeGeometry args={[30, 30]} />
          <meshStandardMaterial color="#c9a675" roughness={0.9} />
        </mesh>
        <Dragon />
        <PostEffects />
        <OrbitControls target={view.target} />
      </Canvas>
      <div id="act-label" style={{position: 'fixed', bottom: 8, left: 10, font: '15px monospace', color: '#111'}} />
    </>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
