import React, {useMemo, useRef, useState} from 'react';
import {Canvas, useFrame, useThree} from '@react-three/fiber';
import * as THREE from 'three';
import DemoFrame, {Slider, Toggle} from '../DemoFrame';
import {R3FStats} from '../r3fStats';
import WebGLGuard from './WebGLGuard';

/**
 * The game's follow camera on its own. Defaults are the Game Editor values in constants.ts (fov 52, cameraY
 * 11.6, cameraZ 12.4, arenaRadius 40). The placement mirrors followCameraTarget in Game.tsx: a fixed offset
 * from the hero, pulled back on portrait screens, looking at a point just ahead of the hero; the smoothing is
 * Game.tsx's `1 - Math.exp(-CAMERA_FOLLOW_RATE * dt)` with CAMERA_FOLLOW_RATE = 9, and the portrait field of
 * view is the formula from the frame loop's "Responsive Portrait Camera FOV" block.
 */
const CAMERA_FOLLOW_RATE = 9;
const ARENA_R = 40;
const PHONE_ASPECT = 0.46;

const _focus = new THREE.Vector3();
const _look = new THREE.Vector3();

export default function CameraLab() {
  const [fov, setFov] = useState(52);
  const [camY, setCamY] = useState(11.6);
  const [camZ, setCamZ] = useState(12.4);
  const [phone, setPhone] = useState(false);
  const [walk, setWalk] = useState(true);
  const [smooth, setSmooth] = useState(true);
  const [stats, setStats] = useState('');
  const pullback = phone ? Math.min(1.5, 1 / Math.sqrt(Math.max(PHONE_ASPECT, 0.45))) : 1;
  const shownFov = phone ? Math.min(80, fov / Math.pow(Math.max(PHONE_ASPECT, 0.45), 0.42)) : fov;

  return (
    <DemoFrame
      title="The follow camera"
      badge="standalone"
      height={380}
      stats={stats}
      controls={
        <>
          <Slider label="field of view (°)" value={fov} min={35} max={90} step={1} onChange={setFov} format={(v) => (phone ? `${v} → ${shownFov.toFixed(0)} on the phone` : String(v))} />
          <Slider label="cameraY (height)" value={camY} min={3} max={24} step={0.1} onChange={setCamY} format={(v) => (phone ? `${v.toFixed(1)} ×${pullback.toFixed(2)}` : v.toFixed(1))} />
          <Slider label="cameraZ (behind)" value={camZ} min={0} max={24} step={0.1} onChange={setCamZ} format={(v) => (phone ? `${v.toFixed(1)} ×${pullback.toFixed(2)}` : v.toFixed(1))} />
          <Toggle label={`portrait phone (aspect ${PHONE_ASPECT})`} value={phone} onChange={setPhone} />
          <Toggle label="hero walks" value={walk} onChange={setWalk} />
          <Toggle label="smoothed follow" value={smooth} onChange={setSmooth} />
        </>
      }
      note="The gold capsule is the hero, walking a loop through a ring of foes. Lower the camera or narrow the field of view and see how much of the crowd you lose; tick the phone box to see the portrait pull-back."
    >
      {({resetKey, paused}) => (
        <div style={{height: '100%', margin: '0 auto', aspectRatio: phone ? String(PHONE_ASPECT) : undefined, maxWidth: '100%'}}>
          <WebGLGuard>
            <Canvas key={`${resetKey}-${phone}`} frameloop={paused ? 'never' : 'always'} dpr={[1, 2]} camera={{fov: 52, near: 0.1, far: 200, position: [0, 11.6, 12.4]}} aria-label="The arena seen from the game's follow camera">
              <CameraScene {...{fov: shownFov, camY: camY * pullback, camZ: camZ * pullback, walk, smooth}} />
              <R3FStats onText={setStats} />
            </Canvas>
          </WebGLGuard>
        </div>
      )}
    </DemoFrame>
  );
}

function CameraScene({fov, camY, camZ, walk, smooth}: {fov: number; camY: number; camZ: number; walk: boolean; smooth: boolean}) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const hero = useRef<THREE.Mesh>(null);
  const t = useRef(0);
  const foes = useMemo(() => {
    const out: [number, number][] = [];
    for (let i = 0; i < 60; i++) {
      const a = i * 2.39996;
      const r = 5 + ((i * 37) % 23);
      out.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
    return out;
  }, []);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.08);
    if (walk) t.current += dt;
    const hx = Math.sin(t.current * 0.35) * 12;
    const hz = Math.sin(t.current * 0.7) * 7;
    hero.current?.position.set(hx, 0.9, hz);
    if (Math.abs(camera.fov - fov) > 0.01) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    // Ease the focus toward the hero at a rate that doesn't depend on the frame rate.
    const follow = smooth ? 1 - Math.exp(-CAMERA_FOLLOW_RATE * dt) : 1;
    _focus.x += (hx - _focus.x) * follow;
    _focus.z += (hz - _focus.z) * follow;
    camera.position.set(_focus.x, camY, _focus.z + camZ);
    _look.set(_focus.x, 1.2, _focus.z - 1.2);
    camera.lookAt(_look);
  });

  return (
    <>
      <color attach="background" args={['#e3b886']} />
      <fog attach="fog" args={['#e3b886', 30, 80]} />
      <ambientLight color="#ffe7c4" intensity={0.3} />
      <hemisphereLight color="#ffd8a8" groundColor="#7c5233" intensity={0.45} />
      <directionalLight color="#fff3d6" intensity={2.4} position={[8, 14, 6]} />
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[ARENA_R, 64]} />
        <meshStandardMaterial color="#d8b480" roughness={0.9} />
      </mesh>
      <gridHelper args={[ARENA_R * 2, 40, '#a0703f', '#c79a64']} position={[0, 0.01, 0]} />
      <mesh position={[0, 1.2, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <torusGeometry args={[ARENA_R, 1.2, 8, 64]} />
        <meshStandardMaterial color="#a0703f" />
      </mesh>
      <mesh ref={hero}>
        <capsuleGeometry args={[0.4, 1, 6, 12]} />
        <meshStandardMaterial color="#fbbf24" />
      </mesh>
      {foes.map(([x, z], i) => (
        <mesh key={i} position={[x, 0.6, z]}>
          <coneGeometry args={[0.5, 1.2, 8]} />
          <meshStandardMaterial color="#6e5a47" />
        </mesh>
      ))}
    </>
  );
}
