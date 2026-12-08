import '../../../lib/playgroundConfig';
import {Canvas, useFrame} from '@react-three/fiber';
import React, {useEffect, useMemo, useRef, useState} from 'react';
import * as THREE from 'three';
import {CHI_WAVE, ChiRingShots, isChiRingShot} from '../../../../../chiRingShots';
import {WEAPONS} from '../../../../../constants';
import {BLINK_BLADE, isRogueShot, RogueShots} from '../../../../../rogueShots';
import DemoFrame, {Toggle} from '../DemoFrame';
import {R3FStats} from '../r3fStats';
import WebGLGuard from '../WebGLGuard';

/**
 * One shared pool of shots, drawn by the game's own shot renderers. Like Game.tsx, every shot goes into one
 * array (the projectile pool) and nothing records what kind it is except its colour. The round-shot mesh
 * draws them all, scaled to zero for the ones a special renderer claims; <ChiRingShots> and <RogueShots>
 * (chiRingShots.tsx, rogueShots.tsx) walk the same array each frame and pick out their own by colour.
 */
const MAX_PROJ = 120;
const KINDS = [
  {name: 'round (flintlock)', color: WEAPONS.flintlock.accentColor, scale: 0.38},
  {name: 'chi ring', color: WEAPONS.chi_ring.accentColor, scale: 0.34},
  {name: 'crossbow bolt', color: WEAPONS.hand_crossbow.accentColor, scale: 0.2},
  {name: 'blink blade', color: BLINK_BLADE, scale: 0.3},
  {name: 'chi wave', color: CHI_WAVE, scale: 0.6},
];

interface Shot {
  active: boolean;
  fromPlayer: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  life: number;
  scale: number;
  color: string;
}

export default function ShotsByColourLab() {
  const [chi, setChi] = useState(true);
  const [rogue, setRogue] = useState(true);
  const [hide, setHide] = useState(true);
  const [stats, setStats] = useState('');
  return (
    <DemoFrame
      title="One pool, drawn by colour"
      badge="real game code"
      height={360}
      stats={stats}
      controls={
        <>
          <Toggle label="<ChiRingShots>" value={chi} onChange={setChi} />
          <Toggle label="<RogueShots>" value={rogue} onChange={setRogue} />
          <Toggle label="hide claimed shots in the round-shot mesh" value={hide} onChange={setHide} />
        </>
      }
      note="Five kinds of shot share one array of 120. Turn a renderer off and its shots fall back to plain round shots (if they're not hidden) or vanish (if they are). The draw-call count barely moves with the number of shots: each renderer is an instanced mesh or two."
    >
      {({resetKey, paused}) => (
        <WebGLGuard version={2}>
          <Canvas key={resetKey} frameloop={paused ? 'never' : 'always'} camera={{position: [0, 13, 11], fov: 45}} dpr={[1, 2]} aria-label="Shots of five kinds flying across a floor, each drawn by its own renderer">
            <Scene chi={chi} rogue={rogue} hide={hide} />
            <R3FStats onText={setStats} />
          </Canvas>
        </WebGLGuard>
      )}
    </DemoFrame>
  );
}

function Scene({chi, rogue, hide}: {chi: boolean; rogue: boolean; hide: boolean}) {
  const shots = useMemo<Shot[]>(() => Array.from({length: MAX_PROJ}, () => ({active: false, fromPlayer: true, x: 0, y: 1.18, z: 0, vx: 0, vz: 0, life: 0, scale: 0.38, color: KINDS[0].color})), []);
  const spawn = useRef({acc: 0, n: 0});
  const round = useRef<THREE.InstancedMesh>(null);
  const res = useMemo(() => ({geometry: new THREE.SphereGeometry(1, 12, 8), material: new THREE.MeshBasicMaterial({toneMapped: false}), obj: new THREE.Object3D(), col: new THREE.Color()}), []);
  useEffect(() => () => (res.geometry.dispose(), res.material.dispose()), [res]);
  const camLook = useRef(false);

  useFrame(({camera}, delta) => {
    if (!camLook.current) (camera.lookAt(0, 0.6, 0), (camLook.current = true));
    const dt = Math.min(delta, 0.08);
    // Fire about 40 shots a second into the first free entries, cycling through the kinds.
    spawn.current.acc += dt * 40;
    while (spawn.current.acc >= 1) {
      spawn.current.acc -= 1;
      let p: Shot | undefined;
      for (let i = 0; i < shots.length && !p; i++) if (!shots[i].active) p = shots[i];
      if (!p) break;
      const k = KINDS[spawn.current.n++ % KINDS.length];
      const a = (Math.random() - 0.5) * 1.2;
      Object.assign(p, {active: true, x: -9, z: (Math.random() - 0.5) * 4, vx: Math.cos(a) * 12, vz: Math.sin(a) * 12, life: 1.6, scale: k.scale, color: k.color});
    }
    const mesh = round.current;
    for (let i = 0; i < shots.length; i++) {
      const p = shots[i];
      if (p.active) {
        p.x += p.vx * dt;
        p.z += p.vz * dt;
        p.life -= dt;
        if (p.life <= 0) p.active = false;
      }
      if (!mesh) continue;
      // Like stepShots in Game.tsx: a claimed shot gets scale 0 in the round mesh instead of being removed.
      const claimed = (chi && isChiRingShot(p)) || (rogue && isRogueShot(p));
      const s = p.active && !(hide && claimed) ? p.scale : 0;
      res.obj.position.set(p.x, p.y, p.z);
      res.obj.scale.setScalar(s);
      res.obj.updateMatrix();
      mesh.setMatrixAt(i, res.obj.matrix);
      mesh.setColorAt(i, res.col.set(p.color));
    }
    if (mesh) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  });

  return (
    <>
      <color attach="background" args={['#140e09']} />
      <ambientLight intensity={0.8} />
      <directionalLight position={[4, 10, 6]} intensity={2.2} />
      <mesh rotation-x={-Math.PI / 2}>
        <planeGeometry args={[30, 20]} />
        <meshStandardMaterial color="#6b5236" roughness={1} />
      </mesh>
      <instancedMesh ref={round} args={[res.geometry, res.material, MAX_PROJ]} frustumCulled={false} />
      {chi && <ChiRingShots shots={shots} />}
      {rogue && <RogueShots shots={shots} />}
    </>
  );
}

