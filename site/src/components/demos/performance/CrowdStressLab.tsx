import '../../../lib/playgroundConfig';
import React, {useMemo, useRef, useState} from 'react';
import {Canvas, useFrame} from '@react-three/fiber';
import {OrbitControls} from '@react-three/drei';
import * as THREE from 'three';
import {CrowdRenderer, type CrowdEnemy, type CrowdHandle} from '../../../../../crowd';
import {SceneEnvironment} from '../../../../../lookdev';
import DemoFrame, {Slider} from '../DemoFrame';
import {R3FStats} from '../r3fStats';
import WebGLGuard from './WebGLGuard';

/**
 * The game's own CrowdRenderer under load. This copies the `?crowd=150` stress test in dev/models.tsx:
 * foes in concentric rings of 30 circling the origin, every third one stopped to swing, with staggered
 * action and hit timers. CrowdRenderer keeps one InstancedMesh per bone per material per kind (capacity 160
 * per kind), so the draw calls only grow when a new kind appears, never with the number of foes.
 */
const KINDS = ['skeleton', 'goblin', 'brute', 'archer', 'bat', 'bomber', 'shield'];
/** Seconds between scripted hits, as in dev/models.tsx. */
const HIT_EVERY = 2.5;

type Foe = CrowdEnemy & {attackCd: number; angle: number; radius: number};

function makeCrowd(perKind: number, kinds: number): Foe[] {
  const out: Foe[] = [];
  const total = perKind * kinds;
  for (let i = 0; i < total; i++) {
    const ringIdx = Math.floor(i / 30);
    out.push({
      kind: KINDS[i % kinds],
      x: 0,
      z: 0,
      rotY: 0,
      hitFlash: 0,
      speed: 2.5,
      alive: true,
      attackCd: (i * 0.37) % 1.45,
      angle: ((i % 30) / 30) * Math.PI * 2 + ringIdx * 0.3,
      radius: 3 + ringIdx * 1.6,
    });
  }
  return out;
}

/** The Driver from dev/models.tsx, crowd branch only. */
function Driver({enemies}: {enemies: Foe[]}) {
  const crowd = useRef<CrowdHandle>(null);
  const t = useRef(0);
  useFrame((_, dt) => {
    const prev = t.current;
    t.current += dt;
    const now = t.current;
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      const stopped = i % 3 === 0;
      if (!stopped) e.angle += (dt * e.speed) / e.radius;
      e.x = Math.cos(e.angle) * e.radius;
      e.z = Math.sin(e.angle) * e.radius;
      e.rotY = stopped ? Math.atan2(e.x, e.z) : Math.atan2(-Math.sin(e.angle), Math.cos(e.angle)) + Math.PI;
      e.attackCd -= dt;
      if (e.attackCd <= 0) e.attackCd = e.kind === 'goblin' ? 1.15 : 1.45;
      const offset = (i * 0.53) % HIT_EVERY;
      if (Math.floor((now - offset) / HIT_EVERY) !== Math.floor((prev - offset) / HIT_EVERY)) e.hitFlash = 0.14;
      else e.hitFlash = Math.max(0, e.hitFlash - dt);
    }
    crowd.current?.sync(enemies, dt);
  });
  return <CrowdRenderer handleRef={crowd} />;
}

export default function CrowdStressLab() {
  const [perKind, setPerKind] = useState(50);
  const [kinds, setKinds] = useState(3);
  const [stats, setStats] = useState('');
  const enemies = useMemo(() => makeCrowd(perKind, kinds), [perKind, kinds]);
  // Rings grow outwards, so pull the camera back as the crowd gets bigger.
  const far = 3 + Math.ceil(enemies.length / 30) * 1.6;
  const dist = Math.max(15, far * 1.1);
  return (
    <DemoFrame
      title="The real crowd renderer under load"
      badge="real game code"
      height={400}
      stats={stats}
      controls={
        <>
          <Slider label="foes per kind" value={perKind} min={0} max={160} step={10} onChange={setPerKind} />
          <Slider label="kinds" value={kinds} min={1} max={7} step={1} onChange={setKinds} format={(v) => KINDS.slice(0, v).join(', ')} />
          <span>
            Foes on screen: <output>{enemies.length}</output>
          </span>
        </>
      }
      note="This is crowd.tsx's CrowdRenderer, fed the same circling crowd as dev/models.html?crowd=150. Drag to orbit. Watch the draw calls stay put as you add foes, and jump only when you add a kind. Shadows and post-processing are off here, so the counts are the crowd's alone."
    >
      {({resetKey, paused}) => (
        <WebGLGuard key={`${resetKey}`}>
          <Canvas
            frameloop={paused ? 'never' : 'always'}
            dpr={[1, 1.5]}
            camera={{position: [0, 15, 15], fov: 40}}
            gl={{toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05}}
            aria-label="Rings of skeletons, goblins and brutes circling the centre of a sandy floor"
          >
            <CameraDistance dist={dist} />
            <color attach="background" args={['#3a2a1e']} />
            <ambientLight color="#ffe7c4" intensity={0.3} />
            <hemisphereLight color="#ffd8a8" groundColor="#7c5233" intensity={0.45} />
            <directionalLight position={[14, 26, 16]} intensity={2.4} color="#fff3d6" />
            <SceneEnvironment />
            <mesh rotation-x={-Math.PI / 2}>
              <planeGeometry args={[120, 120]} />
              <meshStandardMaterial color="#c9a675" roughness={0.9} />
            </mesh>
            <Driver enemies={enemies} />
            <OrbitControls target={[0, 0, 0]} />
            <R3FStats onText={setStats} />
          </Canvas>
        </WebGLGuard>
      )}
    </DemoFrame>
  );
}

/** Moves the camera out along its current direction when the crowd grows, keeping the reader's orbit angle. */
function CameraDistance({dist}: {dist: number}) {
  const last = useRef(0);
  useFrame(({camera}) => {
    if (Math.abs(last.current - dist) < 0.01) return;
    last.current = dist;
    camera.position.setLength(dist * Math.SQRT2);
  });
  return null;
}
