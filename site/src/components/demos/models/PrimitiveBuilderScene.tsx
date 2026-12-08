import '../../../lib/playgroundConfig';
import {OrbitControls} from '@react-three/drei';
import {Canvas} from '@react-three/fiber';
import React, {useEffect, useMemo, useState} from 'react';
import * as THREE from 'three';
import {bake, createMaterials} from '../../../../../crowd';
import {box, capsule, cone, cyl, sphere, type MaterialKey, type Part, type Vec3} from '../../../../../crowdShapes';
import DemoFrame, {Slider, Toggle} from '../DemoFrame';
import {R3FStats} from '../r3fStats';

/**
 * Real game code: the shape helpers from crowdShapes.ts, and bake() and createMaterials() from crowd.tsx,
 * the same functions every crowd rig and hero goes through. "Separate meshes" draws each part as its own
 * mesh with its own material, the way you'd first write it in JSX; "Baked" merges the parts into one
 * vertex-coloured geometry per material key (body, metal, glow), as crowd.tsx's buildRig does per bone.
 */
type Shape = 'sphere' | 'capsule' | 'box' | 'cone' | 'cylinder';
interface Spec {
  id: number;
  shape: Shape;
  size: number;
  color: string;
  mat: MaterialKey;
  pos: Vec3;
  scale?: Vec3;
}

/** A fresh geometry for a part: bake() disposes the geometries it's given, so each bake needs new ones. */
function geometry(s: Spec) {
  const r = s.size;
  switch (s.shape) {
    case 'sphere':
      return sphere(r);
    case 'capsule':
      return capsule(r * 0.5, r);
    case 'box':
      return box(r, r, r);
    case 'cone':
      return cone(r * 0.6, r * 1.2);
    default:
      return cyl(r * 0.5, r * 0.5, r);
  }
}

// A little goblin-ish figure, facing -Z with its feet at y = 0 like every rig in the game.
let nextId = 1;
const START: Spec[] = [
  {shape: 'capsule', size: 0.5, color: '#5f8f3a', mat: 'body', pos: [0, 0.75, 0], scale: [1, 1.1, 0.85]},
  {shape: 'sphere', size: 0.28, color: '#6ea544', mat: 'body', pos: [0, 1.35, 0]},
  {shape: 'cone', size: 0.2, color: '#6ea544', mat: 'body', pos: [-0.3, 1.42, 0], scale: [1, 1, 0.5]},
  {shape: 'cone', size: 0.2, color: '#6ea544', mat: 'body', pos: [0.3, 1.42, 0], scale: [1, 1, 0.5]},
  {shape: 'cylinder', size: 0.36, color: '#7a4a24', mat: 'body', pos: [0, 0.62, 0], scale: [1.35, 0.3, 1.1]},
  {shape: 'capsule', size: 0.3, color: '#4a6b2a', mat: 'body', pos: [-0.14, 0.2, 0]},
  {shape: 'capsule', size: 0.3, color: '#4a6b2a', mat: 'body', pos: [0.14, 0.2, 0]},
  {shape: 'box', size: 0.22, color: '#a3a9b2', mat: 'metal', pos: [0, 1.58, 0], scale: [1.7, 0.4, 1.5]},
  {shape: 'box', size: 0.5, color: '#a3a9b2', mat: 'metal', pos: [0.36, 0.85, -0.18], scale: [0.12, 1.2, 0.12]},
  {shape: 'sphere', size: 0.05, color: '#ffcc33', mat: 'glow', pos: [-0.1, 1.4, -0.25]},
  {shape: 'sphere', size: 0.05, color: '#ffcc33', mat: 'glow', pos: [0.1, 1.4, -0.25]},
].map((s) => ({...s, id: nextId++}) as Spec);

function toPart(s: Spec): Part {
  return {geo: geometry(s), color: s.color, mat: s.mat, pos: s.pos, scale: s.scale};
}

function Figure({specs, baked, tint}: {specs: Spec[]; baked: boolean; tint: boolean}) {
  const materials = useMemo(createMaterials, []);
  useEffect(() => () => Object.values(materials).forEach((m) => m.dispose()), [materials]);

  // Baked: one geometry per material key, exactly like a bone in buildRig (crowd.tsx).
  const bakedMeshes = useMemo(() => {
    if (!baked) return [];
    return (['body', 'metal', 'glow'] as MaterialKey[]).flatMap((key) => {
      const parts = specs.filter((s) => s.mat === key).map(toPart);
      return parts.length ? [{key, geometry: bake(parts, [0, 0, 0])}] : [];
    });
  }, [specs, baked]);
  // Separate: a geometry and a material per part, as a first JSX version would have it.
  const separate = useMemo(() => {
    if (baked) return [];
    return specs.map((s) => ({
      s,
      geometry: geometry(s),
      material:
        s.mat === 'glow'
          ? new THREE.MeshBasicMaterial({color: s.color, toneMapped: false})
          : new THREE.MeshStandardMaterial({color: s.color, roughness: s.mat === 'metal' ? 0.5 : 0.72, metalness: s.mat === 'metal' ? 0.35 : 0}),
    }));
  }, [specs, baked]);
  useEffect(() => () => bakedMeshes.forEach((m) => m.geometry.dispose()), [bakedMeshes]);
  useEffect(() => () => separate.forEach((m) => (m.geometry.dispose(), m.material.dispose())), [separate]);

  // "Colour each draw call" swaps in one flat colour per mesh, so you can count the meshes by eye.
  const tints = useMemo(() => Array.from({length: 40}, (_, i) => new THREE.MeshBasicMaterial({color: new THREE.Color().setHSL((i * 0.618) % 1, 0.7, 0.55)})), []);
  useEffect(() => () => tints.forEach((m) => m.dispose()), [tints]);

  if (baked)
    return (
      <>
        {bakedMeshes.map((m, i) => (
          <mesh key={m.key} geometry={m.geometry as THREE.BufferGeometry} material={tint ? tints[i] : materials[m.key]} />
        ))}
      </>
    );
  return (
    <>
      {separate.map(({s, geometry: g, material}, i) => (
        <mesh key={s.id} geometry={g} material={tint ? tints[i % tints.length] : material} position={s.pos} scale={s.scale ?? [1, 1, 1]} />
      ))}
    </>
  );
}

export default function PrimitiveBuilderScene({startBaked = false}: {startBaked?: boolean}) {
  const [specs, setSpecs] = useState<Spec[]>(START);
  const [baked, setBaked] = useState(startBaked);
  const [tint, setTint] = useState(false);
  const [stats, setStats] = useState('');
  const [shape, setShape] = useState<Shape>('sphere');
  const [color, setColor] = useState('#f59e0b');
  const [mat, setMat] = useState<MaterialKey>('body');
  const [size, setSize] = useState(0.2);
  const [x, setX] = useState(0);
  const [y, setY] = useState(1.1);
  const [z, setZ] = useState(-0.3);

  const add = () => setSpecs((list) => [...list, {id: nextId++, shape, size, color, mat, pos: [x, y, z]}]);
  const removeLast = () => setSpecs((list) => (list.length > 1 ? list.slice(0, -1) : list));
  const counts = {body: 0, metal: 0, glow: 0};
  for (const s of specs) counts[s.mat]++;

  return (
    <DemoFrame
      title="Primitive builder: parts, then one mesh per material"
      badge="real game code"
      height={420}
      stats={stats}
      controls={
        <>
          <Toggle label="Bake into one geometry per material" value={baked} onChange={setBaked} />
          <Toggle label="Colour each draw call" value={tint} onChange={setTint} />
          <span>
            <output>{specs.length}</output> parts: {counts.body} body, {counts.metal} metal, {counts.glow} glow
          </span>
          <label>
            <span>Shape</span>
            <select value={shape} onChange={(e) => setShape(e.target.value as Shape)}>
              {(['sphere', 'capsule', 'box', 'cone', 'cylinder'] as Shape[]).map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label>
            <span>Material key</span>
            <select value={mat} onChange={(e) => setMat(e.target.value as MaterialKey)}>
              <option value="body">body (painted vinyl)</option>
              <option value="metal">metal</option>
              <option value="glow">glow (unlit, blooms)</option>
            </select>
          </label>
          <label>
            <span>Colour</span>
            <input type="color" value={color} onChange={(e) => setColor(e.target.value)} />
          </label>
          <Slider label="size (m)" value={size} min={0.04} max={0.6} onChange={setSize} format={(v) => v.toFixed(2)} />
          <Slider label="x" value={x} min={-0.8} max={0.8} onChange={setX} format={(v) => v.toFixed(2)} />
          <Slider label="y" value={y} min={0} max={2} onChange={setY} format={(v) => v.toFixed(2)} />
          <Slider label="z (-z is the front)" value={z} min={-0.8} max={0.8} onChange={setZ} format={(v) => v.toFixed(2)} />
          <button className="ew-btn ew-primary" type="button" onClick={add}>
            Add part
          </button>
          <button className="ew-btn" type="button" onClick={removeLast}>
            Remove last
          </button>
        </>
      }
      note="Drag to orbit. One of the draw calls is the floor. Add ten parts with the bake off and watch the count climb; turn it on and it stays at one per material key in use, plus the floor."
    >
      {({resetKey, paused}) => (
        <Canvas key={resetKey} frameloop={paused ? 'never' : 'always'} dpr={[1, 2]} camera={{position: [-1.9, 1.7, -3.4], fov: 32}} gl={{toneMapping: THREE.ACESFilmicToneMapping}} aria-label="A small figure built from primitive shapes">
          <color attach="background" args={['#2a1f17']} />
          <hemisphereLight args={['#ffd8a8', '#7c5233', 0.9]} />
          <directionalLight position={[-4, 6, -5]} intensity={2.2} color="#fff3d6" />
          <mesh rotation-x={-Math.PI / 2}>
            <circleGeometry args={[2.2, 40]} />
            <meshStandardMaterial color="#c9a675" roughness={0.9} />
          </mesh>
          <Figure specs={specs} baked={baked} tint={tint} />
          <OrbitControls target={[0, 0.9, 0]} />
          <R3FStats onText={setStats} />
        </Canvas>
      )}
    </DemoFrame>
  );
}
