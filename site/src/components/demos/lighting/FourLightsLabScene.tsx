import {Canvas, useFrame, useThree} from '@react-three/fiber';
import React, {useEffect, useImperativeHandle, useMemo, useRef, useState} from 'react';
import * as THREE from 'three';
import DemoFrame from '../DemoFrame';
import {R3FStats} from '../r3fStats';

/**
 * Standalone: why every EdgeWrath arena has exactly four fire lights (arenaFire.tsx's ThemeFire, the
 * colosseum's braziers). three.js builds each lit material's shader for a given number of lights, so a
 * light added or removed at runtime recompiles every lit material on the next frame. Changing a light's
 * intensity is just a uniform. Each action here renders one frame on the spot and times it, and counts
 * renderer.info.programs (the compiled shader programs three.js holds).
 */
const MAX_EXTRA = 12;
const FIXED: [number, number, number][] = [
  [-4, 2.2, -4],
  [4, 2.2, -4],
  [-4, 2.2, 4],
  [4, 2.2, 4],
];
const COLORS = ['#ff9933', '#ff8a33', '#ffb366', '#ff7a1a'];

interface Entry {
  what: string;
  lights: number;
  programs: number;
  ms: number;
}
export interface LabApi {
  run: (kind: 'add' | 'remove' | 'dim' | 'hide') => Entry | null;
}

/** Six different lit materials, so a recompile has real work to do (each type is its own program). */
function Props() {
  const mats = useMemo(
    () => [
      new THREE.MeshStandardMaterial({color: '#c9a675', roughness: 0.8}),
      new THREE.MeshPhysicalMaterial({color: '#94a3b8', metalness: 0.6, roughness: 0.3, clearcoat: 1}),
      new THREE.MeshLambertMaterial({color: '#b45309'}),
      new THREE.MeshPhongMaterial({color: '#60a5fa', shininess: 60}),
      new THREE.MeshToonMaterial({color: '#86efac'}),
      new THREE.MeshStandardMaterial({color: '#f472b6', flatShading: true}),
    ],
    [],
  );
  useEffect(() => () => mats.forEach((m) => m.dispose()), [mats]);
  return (
    <>
      <mesh rotation-x={-Math.PI / 2} material={mats[0]}>
        <planeGeometry args={[14, 14]} />
      </mesh>
      {mats.slice(1).map((m, i) => (
        <mesh key={i} material={m} position={[(i - 2) * 1.7, 0.6, 0]}>
          {i % 2 ? <boxGeometry args={[0.9, 0.9, 0.9]} /> : <sphereGeometry args={[0.55, 32, 20]} />}
        </mesh>
      ))}
    </>
  );
}

function Lab({apiRef}: {apiRef: React.Ref<LabApi>}) {
  const {gl, scene, camera} = useThree();
  const fixed = useRef<THREE.PointLight[]>([]);
  const extra = useRef<THREE.PointLight[]>([]);
  const dimmed = useRef(false);
  useFrame(({clock}) => {
    // A gentle flicker by intensity only, as ThemeFire does: no recompiles.
    const t = clock.getElapsedTime();
    fixed.current.forEach((l, i) => (l.intensity = (dimmed.current && i === 0 ? 0 : 14) + Math.sin(t * 15 + i) * 2));
  });
  useImperativeHandle(apiRef, () => ({
    run(kind) {
      let what = '';
      if (kind === 'add') {
        if (extra.current.length >= MAX_EXTRA) return null;
        const l = new THREE.PointLight('#ffd9a3', 10, 9, 1.4);
        const a = extra.current.length * 2.4;
        l.position.set(Math.cos(a) * 3, 1.6, Math.sin(a) * 3);
        scene.add(l);
        extra.current.push(l);
        what = 'added a light';
      } else if (kind === 'remove') {
        const l = extra.current.pop();
        if (!l) return null;
        scene.remove(l);
        l.dispose();
        what = 'removed a light';
      } else if (kind === 'dim') {
        dimmed.current = !dimmed.current;
        what = dimmed.current ? 'fire 1 to intensity 0' : 'fire 1 back on';
      } else {
        const l = fixed.current[1];
        l.visible = !l.visible;
        what = l.visible ? 'fire 2 visible again' : 'fire 2 visible = false';
      }
      // Render now and time it: with three's shader-error checks on (the default), compiling happens inside this call.
      const t0 = performance.now();
      gl.render(scene, camera);
      const ms = performance.now() - t0;
      const lights = fixed.current.filter((l) => l.visible).length + extra.current.length;
      return {what, lights, programs: gl.info.programs?.length ?? 0, ms};
    },
  }));
  return (
    <>
      <ambientLight intensity={0.25} />
      {FIXED.map((p, i) => (
        <pointLight key={i} ref={(l) => void (l && (fixed.current[i] = l))} position={p} color={COLORS[i]} intensity={14} distance={11} decay={1.4} />
      ))}
      <Props />
    </>
  );
}

export default function FourLightsLabScene() {
  const api = useRef<LabApi>(null);
  const [log, setLog] = useState<Entry[]>([]);
  const [stats, setStats] = useState('');
  const run = (kind: 'add' | 'remove' | 'dim' | 'hide') => {
    const e = api.current?.run(kind);
    if (e) setLog((l) => [e, ...l].slice(0, 6));
  };
  return (
    <DemoFrame
      title="The four-light rule: add a light, pay a recompile"
      badge="standalone"
      height={300}
      stats={stats}
      controls={
        <>
          <div style={{display: 'flex', flexWrap: 'wrap', gap: '0.35rem', flexBasis: '100%'}}>
            <button className="ew-btn" type="button" onClick={() => run('add')}>
              Add a point light
            </button>
            <button className="ew-btn" type="button" onClick={() => run('remove')}>
              Remove a point light
            </button>
            <button className="ew-btn ew-primary" type="button" onClick={() => run('dim')}>
              Dim fire 1 (intensity only)
            </button>
            <button className="ew-btn" type="button" onClick={() => run('hide')}>
              Hide fire 2 (visible = false)
            </button>
          </div>
          <table style={{flexBasis: '100%', fontSize: '0.8rem', margin: 0}} aria-live="polite">
            <thead>
              <tr>
                <th>action</th>
                <th>lights</th>
                <th>programs</th>
                <th>that frame</th>
              </tr>
            </thead>
            <tbody>
              {log.length === 0 && (
                <tr>
                  <td colSpan={4}>Press a button. Each one renders a frame straight away and times it.</td>
                </tr>
              )}
              {log.map((e, i) => (
                <tr key={log.length - i}>
                  <td>{e.what}</td>
                  <td>{e.lights}</td>
                  <td>{e.programs}</td>
                  <td style={{color: e.ms > 8 ? '#fca5a5' : '#86efac'}}>{e.ms.toFixed(1)} ms</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      }
      note="The first time a new light count appears, every lit material compiles again (the programs count jumps and the frame takes far longer). Going back to a count three.js has already seen reuses its cached programs, so press Reset to start with a fresh renderer. Dimming never recompiles; hiding a light does, because three.js skips invisible lights when it counts them."
    >
      {({resetKey, paused}) => (
        <Canvas key={resetKey} frameloop={paused ? 'never' : 'always'} dpr={[1, 1.5]} camera={{position: [0, 5.5, 7.5], fov: 40}} onCreated={({camera}) => camera.lookAt(0, 0.4, 0)} aria-label="Five shapes in different materials lit by four point lights">
          <color attach="background" args={['#1c1410']} />
          <Lab apiRef={api} />
          <R3FStats onText={setStats} />
        </Canvas>
      )}
    </DemoFrame>
  );
}
