import React, {memo, useEffect, useRef, useState} from 'react';
import {Canvas, useFrame} from '@react-three/fiber';
import * as THREE from 'three';
import DemoFrame from '../DemoFrame';
import {R3FStats} from '../r3fStats';
import WebGLGuard from './WebGLGuard';

/**
 * The same 200 bobbing, spinning cubes driven three ways:
 *  - state: useFrame calls setState every frame, so React re-renders the component and diffs 200 meshes.
 *  - refs: useFrame writes straight into each mesh's position and rotation. React renders once.
 *  - instanced: one InstancedMesh, useFrame writes 200 matrices into it (one draw call). This is how
 *    Game.tsx moves its particles, shots and bees (stepParticlesAndRings, stepShots, stepBees).
 * The counter shows how many times React rendered the cubes component in the last second.
 */
const COUNT = 200;
type Mode = 'state' | 'refs' | 'instanced';

// Where each cube sits on a 20 x 10 grid, and its own phase so they don't move in lockstep.
const SLOTS = Array.from({length: COUNT}, (_, i) => ({x: (i % 20) - 9.5, z: Math.floor(i / 20) - 4.5, phase: i * 0.37}));
const bob = (t: number, phase: number) => 0.5 + Math.sin(t * 2 + phase) * 0.4;

/** Counts renders of the cube component; read and reset once a second by the HUD. */
const renders = {count: 0};

// memo() so the HUD's own re-renders (twice a second) don't count as cube renders.
const StateCubes = memo(function StateCubes() {
  renders.count++;
  const [t, setT] = useState(0);
  // The anti-pattern: a React state update on every frame.
  useFrame((_, delta) => setT((v) => v + delta));
  return (
    <>
      {SLOTS.map((s, i) => (
        <mesh key={i} position={[s.x, bob(t, s.phase), s.z]} rotation={[0, t + s.phase, 0]}>
          <boxGeometry args={[0.6, 0.6, 0.6]} />
          <meshStandardMaterial color="#f59e0b" />
        </mesh>
      ))}
    </>
  );
});

const RefCubes = memo(function RefCubes() {
  renders.count++;
  const meshes = useRef<(THREE.Mesh | null)[]>([]);
  const time = useRef(0);
  useFrame((_, delta) => {
    const t = (time.current += delta);
    for (let i = 0; i < COUNT; i++) {
      const m = meshes.current[i];
      if (!m) continue;
      m.position.y = bob(t, SLOTS[i].phase);
      m.rotation.y = t + SLOTS[i].phase;
    }
  });
  return (
    <>
      {SLOTS.map((s, i) => (
        <mesh key={i} ref={(el) => void (meshes.current[i] = el)} position={[s.x, 0.5, s.z]}>
          <boxGeometry args={[0.6, 0.6, 0.6]} />
          <meshStandardMaterial color="#34d399" />
        </mesh>
      ))}
    </>
  );
});

// Reused every frame, like Game.tsx's module-scope _dummyObj: no allocations in the loop.
const _dummy = new THREE.Object3D();

const InstancedCubes = memo(function InstancedCubes() {
  renders.count++;
  const ref = useRef<THREE.InstancedMesh>(null);
  const time = useRef(0);
  useFrame((_, delta) => {
    const mesh = ref.current;
    if (!mesh) return;
    const t = (time.current += delta);
    for (let i = 0; i < COUNT; i++) {
      const s = SLOTS[i];
      _dummy.position.set(s.x, bob(t, s.phase), s.z);
      _dummy.rotation.set(0, t + s.phase, 0);
      _dummy.updateMatrix();
      mesh.setMatrixAt(i, _dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, COUNT]} frustumCulled={false}>
      <boxGeometry args={[0.6, 0.6, 0.6]} />
      <meshStandardMaterial color="#60a5fa" />
    </instancedMesh>
  );
});

const MODES: {id: Mode; label: string}[] = [
  {id: 'state', label: 'React state (setState each frame)'},
  {id: 'refs', label: 'Refs (200 meshes)'},
  {id: 'instanced', label: 'Instanced (1 mesh)'},
];

export default function StateVsRefs() {
  const [mode, setMode] = useState<Mode>('state');
  const [gpu, setGpu] = useState('');
  const [rps, setRps] = useState(0);
  const [frames, setFrames] = useState(0);
  const counter = useRef({frames: 0});

  // Once a second, read how many renders and frames happened.
  useEffect(() => {
    renders.count = 0;
    counter.current.frames = 0;
    const id = window.setInterval(() => {
      setRps(renders.count);
      setFrames(counter.current.frames);
      renders.count = 0;
      counter.current.frames = 0;
    }, 1000);
    return () => window.clearInterval(id);
  }, [mode]);

  return (
    <DemoFrame
      title="200 cubes: React state vs refs"
      badge="standalone"
      height={340}
      stats={`${gpu}\n${rps} React renders/s\n${frames} frames/s`}
      controls={
        <div role="radiogroup" aria-label="How the cubes are driven" style={{display: 'flex', flexWrap: 'wrap', gap: '0.5rem'}}>
          {MODES.map((m) => (
            <button key={m.id} type="button" className="ew-btn" role="radio" aria-checked={mode === m.id} onClick={() => setMode(m.id)} style={mode === m.id ? {borderColor: 'var(--sl-color-accent)', color: 'var(--sl-color-accent-high)'} : undefined}>
              {m.label}
            </button>
          ))}
        </div>
      }
      note="All three look the same. With React state, React renders the cube component once per frame and compares 200 meshes' props each time; with refs it renders once and the frame loop writes the numbers directly. Instancing also drops the draw calls from about 200 to 1."
    >
      {({resetKey, paused}) => (
        <WebGLGuard key={resetKey}>
          <Canvas frameloop={paused ? 'never' : 'always'} camera={{position: [0, 9, 13], fov: 45}} dpr={[1, 2]} aria-label="200 cubes bobbing on a grid">
            <color attach="background" args={['#140e09']} />
            <ambientLight intensity={0.5} />
            <directionalLight position={[4, 8, 5]} intensity={2} />
            <FrameCounter counter={counter} />
            {mode === 'state' && <StateCubes />}
            {mode === 'refs' && <RefCubes />}
            {mode === 'instanced' && <InstancedCubes />}
            <R3FStats onText={setGpu} />
          </Canvas>
        </WebGLGuard>
      )}
    </DemoFrame>
  );
}

function FrameCounter({counter}: {counter: React.MutableRefObject<{frames: number}>}) {
  useFrame(() => void counter.current.frames++);
  return null;
}
