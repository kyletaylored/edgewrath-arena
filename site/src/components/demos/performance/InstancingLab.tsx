import React, {useEffect, useMemo, useState} from 'react';
import {Canvas, useFrame} from '@react-three/fiber';
import * as THREE from 'three';
import DemoFrame, {Slider, Toggle} from '../DemoFrame';
import {R3FStats} from '../r3fStats';
import WebGLGuard from './WebGLGuard';

/**
 * Draw calls lab. N little figures, each made of three primitives (body, head, hat), drawn two ways:
 * as 3N separate meshes (three.js issues one draw call per mesh), or as one InstancedMesh per part
 * (three draw calls in total, whatever N is). This is the idea behind crowd.tsx's CrowdRenderer,
 * which draws every bone of every foe kind as one InstancedMesh per material.
 */
const AREA = 30;

const PARTS = [
  {make: () => new THREE.CylinderGeometry(0.28, 0.34, 0.8, 10), y: 0.4, color: '#a8927a'},
  {make: () => new THREE.SphereGeometry(0.24, 12, 8), y: 1.02, color: '#f1e6d6'},
  {make: () => new THREE.ConeGeometry(0.22, 0.42, 10), y: 1.42, color: '#f59e0b'},
];

// Scratch objects reused every frame, so the animation itself allocates nothing.
const _m = new THREE.Matrix4();
const _p = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();

function layout(n: number) {
  const cols = Math.max(1, Math.ceil(Math.sqrt(n)));
  const spacing = AREA / cols;
  return {cols, spacing, scale: Math.min(1, spacing / 1.1)};
}

function Figures({n, instanced}: {n: number; instanced: boolean}) {
  const shared = useMemo(() => PARTS.map((p) => ({geo: p.make(), mat: new THREE.MeshStandardMaterial({color: p.color, roughness: 0.7})})), []);
  useEffect(() => () => shared.forEach((s) => (s.geo.dispose(), s.mat.dispose())), [shared]);

  const built = useMemo(() => {
    const group = new THREE.Group();
    const {cols, spacing, scale} = layout(n);
    const home: {x: number; z: number}[] = [];
    for (let i = 0; i < n; i++) home.push({x: ((i % cols) - (cols - 1) / 2) * spacing, z: (Math.floor(i / cols) - (cols - 1) / 2) * spacing});
    if (instanced) {
      // One InstancedMesh per part: 3 draw calls for the whole crowd.
      const meshes = shared.map((s) => {
        const m = new THREE.InstancedMesh(s.geo, s.mat, Math.max(1, n));
        m.count = n;
        m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        m.frustumCulled = false;
        group.add(m);
        return m;
      });
      return {group, home, scale, meshes, singles: [] as THREE.Mesh[]};
    }
    // One Mesh per part per figure: 3 draw calls per figure.
    const singles: THREE.Mesh[] = [];
    for (let i = 0; i < n; i++) {
      for (const s of shared) {
        const mesh = new THREE.Mesh(s.geo, s.mat);
        mesh.scale.setScalar(scale);
        group.add(mesh);
        singles.push(mesh);
      }
    }
    return {group, home, scale, meshes: [] as THREE.InstancedMesh[], singles};
  }, [n, instanced, shared]);

  useEffect(() => () => built.meshes.forEach((m) => m.dispose()), [built]);

  useFrame(({clock}) => {
    const t = clock.elapsedTime;
    const {home, scale, meshes, singles} = built;
    for (let i = 0; i < home.length; i++) {
      const bob = Math.abs(Math.sin(t * 4 + i * 0.37)) * 0.25 * scale;
      for (let p = 0; p < 3; p++) {
        const y = PARTS[p].y * scale + bob;
        if (meshes.length) {
          _m.compose(_p.set(home[i].x, y, home[i].z), _q, _s.setScalar(scale));
          meshes[p].setMatrixAt(i, _m);
        } else {
          singles[i * 3 + p].position.set(home[i].x, y, home[i].z);
        }
      }
    }
    for (const m of meshes) m.instanceMatrix.needsUpdate = true;
  });

  return <primitive object={built.group} />;
}

export default function InstancingLab() {
  const [n, setN] = useState(300);
  const [instanced, setInstanced] = useState(false);
  const [stats, setStats] = useState('');
  return (
    <DemoFrame
      title="Separate meshes vs instancing"
      badge="standalone"
      height={360}
      stats={stats}
      controls={
        <>
          <Slider label="figures" value={n} min={10} max={2000} step={10} onChange={setN} />
          <Toggle label="draw as one InstancedMesh per part" value={instanced} onChange={setInstanced} />
          <span>
            Expected draw calls: <output>{instanced ? 3 : n * 3}</output> (plus nothing else: no floor, no shadows)
          </span>
        </>
      }
      note="Each figure is a cylinder, a sphere and a cone. With instancing off, three.js asks the GPU to draw 3 × figures times a frame; with it on, three times. Push the slider to 2000 and flip the toggle while watching the fps."
    >
      {({resetKey, paused}) => (
        <WebGLGuard key={resetKey}>
          <Canvas frameloop={paused ? 'never' : 'always'} dpr={[1, 1.5]} camera={{position: [0, 26, 24], fov: 45}} aria-label="A grid of small three-part figures bobbing up and down">
            <color attach="background" args={['#140e09']} />
            <hemisphereLight color="#ffd8a8" groundColor="#3b2416" intensity={1.1} />
            <directionalLight position={[10, 20, 8]} intensity={2} />
            <Figures n={n} instanced={instanced} />
            <R3FStats onText={setStats} />
          </Canvas>
        </WebGLGuard>
      )}
    </DemoFrame>
  );
}
