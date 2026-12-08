import '../../../lib/playgroundConfig';
import {OrbitControls} from '@react-three/drei';
import {Canvas} from '@react-three/fiber';
import React, {useEffect, useMemo, useState} from 'react';
import * as THREE from 'three';
import {type CodeModelData, decodeCodeModel} from '../../../../../packedModel';
import {PROP_CRYSTAL} from '../../../../../modelPropCrystal';
import {TREASURE_CHEST} from '../../../../../modelTreasureChest';
import DemoFrame from '../DemoFrame';
import {R3FStats} from '../r3fStats';

/**
 * Real game code: decodeCodeModel() from packedModel.tsx checks every chunk, joins them, turns hex (or
 * base64) back into bytes, inflates them with DecompressionStream and builds the geometry. The two models
 * are real files from the repo root: the crystal (hex, the default since Playground's 6 Dec 2026 update)
 * and the test treasure chest (base64, from before it). packedModel.tsx doesn't export its crc32(), so the
 * per-chunk ticks use the copy below (same table, same polynomial).
 */
const MODELS: Record<string, {label: string; data: CodeModelData}> = {
  crystal: {label: 'Crystal (hex)', data: PROP_CRYSTAL},
  chest: {label: 'Treasure chest (base64)', data: TREASURE_CHEST},
};

let table: Uint32Array | null = null;
function crc32(text: string) {
  if (!table) {
    table = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      table[n] = c >>> 0;
    }
  }
  let crc = 0xffffffff;
  for (let i = 0; i < text.length; i++) crc = table[(crc ^ text.charCodeAt(i)) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

const HEX = '0123456789abcdef';
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/** One mistyped character in the middle of a chunk's data, the kind of slip a chat agent makes copying it. */
function flip(chunk: string, hex: boolean) {
  const at = 9 + Math.floor((chunk.length - 9) / 2);
  const set = hex ? HEX : B64;
  const next = set[(set.indexOf(chunk[at]) + 1) % set.length];
  return chunk.slice(0, at) + next + chunk.slice(at + 1);
}

type Result = {geo: THREE.BufferGeometry; ms: number} | {error: string};

function ModelMesh({geo}: {geo: THREE.BufferGeometry}) {
  // The same material and fit as PackedModel: flat shading, vertex colours, 1.2 m tall, standing on the floor.
  const material = useMemo(() => new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.75, flatShading: true}), []);
  useEffect(() => () => material.dispose(), [material]);
  const fit = useMemo(() => {
    geo.computeBoundingBox();
    const b = geo.boundingBox!;
    const k = 1.2 / Math.max(1e-6, b.max.y - b.min.y);
    return {k, x: -(b.min.x + b.max.x) / 2, y: -b.min.y, z: -(b.min.z + b.max.z) / 2};
  }, [geo]);
  return (
    <group scale={fit.k}>
      <mesh geometry={geo} material={material} position={[fit.x, fit.y, fit.z]} />
    </group>
  );
}

export default function ChunkDecoderScene() {
  const [which, setWhich] = useState('crystal');
  const source = MODELS[which].data;
  const [chunks, setChunks] = useState<string[]>(source.chunks);
  const [pick, setPick] = useState(1);
  const [result, setResult] = useState<Result | null>(null);
  const [stats, setStats] = useState('');
  const hex = source.encoding === 'hex';

  // Decode whenever the chunks change, with the game's own decoder.
  useEffect(() => {
    let cancelled = false;
    let made: {dispose(): void} | null = null;
    const t0 = performance.now();
    decodeCodeModel({...source, chunks})
      .then((geo) => {
        made = geo;
        if (cancelled) return geo.dispose();
        setResult({geo: geo as THREE.BufferGeometry, ms: performance.now() - t0});
      })
      .catch((e: Error) => !cancelled && setResult({error: e.message}));
    return () => {
      cancelled = true;
      made?.dispose();
    };
  }, [chunks, source]);

  const rows = chunks.map((c, i) => {
    const body = c.slice(9);
    return {i, crc: c.slice(0, 8), len: body.length, ok: parseInt(c.slice(0, 8), 16) === crc32(body), dirty: c !== source.chunks[i]};
  });
  const chars = chunks.reduce((n, c) => n + c.length - 9, 0);
  const packedBytes = hex ? chars / 2 : Math.floor((chars * 3) / 4);
  const geo = result && 'geo' in result ? result.geo : null;
  const vertices = geo?.getAttribute('position').count ?? 0;
  const indices = geo?.getIndex()?.count ?? 0;

  return (
    <DemoFrame
      title="Chunk decoder: a model as checked text"
      badge="real game code"
      height={300}
      stats={stats}
      controls={
        <>
          <div style={{display: 'flex', flexWrap: 'wrap', gap: '0.35rem', flexBasis: '100%'}} role="group" aria-label="Model">
            {Object.entries(MODELS).map(([id, m]) => (
              <button key={id} className="ew-btn" type="button" aria-pressed={which === id} onClick={() => (setWhich(id), setChunks(m.data.chunks), setPick(1))}>
                {m.label}
              </button>
            ))}
          </div>
          <ol aria-label="Chunks and their checksums" style={{display: 'flex', flexWrap: 'wrap', gap: '0.3rem', listStyle: 'none', padding: 0, margin: 0, flexBasis: '100%', font: '600 0.72rem/1.3 ui-monospace, monospace'}}>
            {rows.map((r) => (
              <li key={r.i} style={{margin: 0}}>
                <button
                  type="button"
                  className="ew-btn"
                  aria-pressed={pick === r.i + 1}
                  onClick={() => setPick(r.i + 1)}
                  title={`chunk ${r.i + 1}: ${r.len} characters, CRC-32 ${r.crc}`}
                  style={{minHeight: 32, padding: '0.2rem 0.45rem', borderColor: r.ok ? undefined : '#f87171', color: r.ok ? undefined : '#fca5a5'}}>
                  {r.i + 1} {r.crc} {r.ok ? '✓' : '✗'}
                </button>
              </li>
            ))}
          </ol>
          <button className="ew-btn" type="button" onClick={() => setChunks((list) => list.map((c, i) => (i === pick - 1 ? flip(c, hex) : c)))}>
            Mistype one character in chunk {pick}
          </button>
          <button className="ew-btn" type="button" onClick={() => setChunks(source.chunks)} disabled={!rows.some((r) => r.dirty)}>
            Restore every chunk
          </button>
          <span style={{flexBasis: '100%'}} aria-live="polite">
            {result && 'error' in result ? (
              <strong style={{color: '#fca5a5'}}>Model failed: {result.error}</strong>
            ) : geo ? (
              <>
                <strong style={{color: '#86efac'}}>Model OK · checksums ✓</strong> · {source.triangles} triangles · {vertices} vertices · {chunks.length} chunks of {source.encoding ?? 'base64'}, {chars.toLocaleString()} characters → {packedBytes.toLocaleString()} deflated bytes → {(36 + vertices * 9 + indices * 2).toLocaleString()} raw bytes · decoded in {(result as {ms: number}).ms.toFixed(1)} ms
              </>
            ) : (
              'Decoding…'
            )}
          </span>
        </>
      }
      note="Each chunk is “crc32:data”. Pick a chunk, mistype one character and the decoder refuses the whole model and names the chunk, so only that one needs pasting again. In the game, the old simple shapes stay up instead."
    >
      {({resetKey, paused}) => (
        <Canvas key={resetKey} frameloop={paused ? 'never' : 'always'} dpr={[1, 2]} camera={{position: [0, 1.9, 2.6], fov: 40}} aria-label="The decoded model on a sandstone floor">
          <color attach="background" args={['#1c1410']} />
          <hemisphereLight args={['#fff3d6', '#8a6a44', 0.9]} />
          <directionalLight position={[6, 10, 6]} intensity={1.6} />
          <mesh rotation-x={-Math.PI / 2}>
            <circleGeometry args={[2, 40]} />
            <meshStandardMaterial color="#d8bf94" />
          </mesh>
          {geo && <ModelMesh geo={geo} />}
          <OrbitControls target={[0, 0.55, 0]} autoRotate autoRotateSpeed={1.2} />
          <R3FStats onText={setStats} />
        </Canvas>
      )}
    </DemoFrame>
  );
}
