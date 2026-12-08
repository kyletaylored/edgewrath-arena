import React, {useMemo, useRef, useState} from 'react';
import {Canvas, useFrame} from '@react-three/fiber';
import {OrbitControls} from '@react-three/drei';
import * as THREE from 'three';
import DemoFrame, {Slider, Toggle} from '../DemoFrame';
import {R3FStats} from '../r3fStats';
import WebGLGuard from './WebGLGuard';

/**
 * Three materials on the same vertex-coloured shape, lit by one point light you can move. The standard
 * material uses the crowd's body settings (createMaterials in crowd.tsx: vertexColors, roughness 0.72,
 * metalness 0); the point light uses the arena fires' distance 13 and decay 1.4 (ThemeFire in arenaFire.tsx).
 */
const TOP = new THREE.Color('#fbbf24');
const BOTTOM = new THREE.Color('#b91c1c');

function useVertexColouredSphere() {
  return useMemo(() => {
    const geo = new THREE.SphereGeometry(0.75, 40, 24);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      // Paint by height: gold on top, crimson below, with a hard-ish band like a baked part's colours.
      const t = THREE.MathUtils.smoothstep(pos.getY(i), -0.15, 0.15);
      c.copy(BOTTOM).lerp(TOP, t);
      colors.set([c.r, c.g, c.b], i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return geo;
  }, []);
}

function useToonGradient() {
  return useMemo(() => {
    // Three bands of light: shadow, mid, lit. Nearest filtering keeps the steps hard.
    const tex = new THREE.DataTexture(new Uint8Array([70, 160, 255]), 3, 1, THREE.RedFormat);
    tex.minFilter = THREE.NearestFilter;
    tex.magFilter = THREE.NearestFilter;
    tex.needsUpdate = true;
    return tex;
  }, []);
}

export default function MaterialLab() {
  const [lx, setLx] = useState(1.2);
  const [ly, setLy] = useState(1.6);
  const [lz, setLz] = useState(1.8);
  const [power, setPower] = useState(18);
  const [orbit, setOrbit] = useState(false);
  const [vertexColors, setVertexColors] = useState(true);
  const [flat, setFlat] = useState(false);
  const [ambient, setAmbient] = useState(true);
  const [stats, setStats] = useState('');

  return (
    <DemoFrame
      title="Materials and a point light"
      badge="standalone"
      height={380}
      stats={stats}
      controls={
        <>
          <Slider label="light x" value={lx} min={-3} max={3} onChange={setLx} format={(v) => v.toFixed(1)} />
          <Slider label="light height" value={ly} min={0.2} max={4} onChange={setLy} format={(v) => v.toFixed(1)} />
          <Slider label="light z" value={lz} min={-3} max={3} onChange={setLz} format={(v) => v.toFixed(1)} />
          <Slider label="intensity" value={power} min={0} max={40} step={1} onChange={setPower} format={(v) => String(v)} />
          <Toggle label="orbit the light" value={orbit} onChange={setOrbit} />
          <Toggle label="vertex colours" value={vertexColors} onChange={setVertexColors} />
          <Toggle label="flat shading" value={flat} onChange={setFlat} />
          <Toggle label="ambient + hemisphere light" value={ambient} onChange={setAmbient} />
        </>
      }
      note="Left to right: MeshStandardMaterial (lit, physically based), MeshBasicMaterial (ignores every light) and MeshToonMaterial (light snapped into three bands). The small yellow ball is the point light."
    >
      {({resetKey, paused}) => (
        <WebGLGuard>
          <Canvas key={resetKey} frameloop={paused ? 'never' : 'always'} dpr={[1, 2]} camera={{position: [0, 1.6, 5.2], fov: 45}} aria-label="Three spheres with different materials lit by a movable point light">
            <MaterialScene {...{lx, ly, lz, power, orbit, vertexColors, flat, ambient}} />
            <R3FStats onText={setStats} />
          </Canvas>
        </WebGLGuard>
      )}
    </DemoFrame>
  );
}

function MaterialScene({lx, ly, lz, power, orbit, vertexColors, flat, ambient}: any) {
  const geo = useVertexColouredSphere();
  const gradient = useToonGradient();
  const lightRef = useRef<THREE.PointLight>(null);
  const markerRef = useRef<THREE.Mesh>(null);

  useFrame(({clock}) => {
    const light = lightRef.current;
    if (!light) return;
    if (orbit) {
      const t = clock.getElapsedTime() * 0.8;
      light.position.set(Math.sin(t) * 2.6, ly, Math.cos(t) * 2.6);
    } else light.position.set(lx, ly, lz);
    markerRef.current?.position.copy(light.position);
  });

  // Changing vertexColors or flatShading changes the shader, so remount the materials when they change.
  const k = `${vertexColors}-${flat}`;
  const base = vertexColors ? '#ffffff' : '#d8b480';
  return (
    <>
      <color attach="background" args={['#1c1410']} />
      {ambient && <ambientLight color="#ffe7c4" intensity={0.3} />}
      {ambient && <hemisphereLight color="#ffd8a8" groundColor="#7c5233" intensity={0.45} />}
      <pointLight ref={lightRef} color="#ffb36b" intensity={power} distance={13} decay={1.4} />
      <mesh ref={markerRef}>
        <sphereGeometry args={[0.07, 12, 8]} />
        <meshBasicMaterial color="#fde68a" />
      </mesh>
      <mesh geometry={geo} position={[-1.8, 0.8, 0]}>
        <meshStandardMaterial key={k} color={base} vertexColors={vertexColors} flatShading={flat} roughness={0.72} metalness={0} />
      </mesh>
      <mesh geometry={geo} position={[0, 0.8, 0]}>
        <meshBasicMaterial key={k} color={base} vertexColors={vertexColors} />
      </mesh>
      <mesh geometry={geo} position={[1.8, 0.8, 0]}>
        <meshToonMaterial key={k} color={base} vertexColors={vertexColors} gradientMap={gradient} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[4, 48]} />
        <meshStandardMaterial color="#d8b480" roughness={0.9} />
      </mesh>
      <OrbitControls target={[0, 0.8, 0]} enablePan={false} minDistance={2.5} maxDistance={10} />
    </>
  );
}
