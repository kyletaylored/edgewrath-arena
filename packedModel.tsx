/**
 * Loads a 3D model that has been converted into code. Playground's 3D games
 * can't take uploaded model files, so dev/models-packed/glb-to-ts.py turns a
 * .glb into a small TypeScript module: the mesh simplified, its textures
 * baked into vertex colours, positions quantized, and the bytes deflated and
 * base64-encoded in short chunks that each carry a CRC-32.
 *
 * This file checks every chunk, inflates the data, builds the geometry and
 * shows it with the game's usual flat, toy-like shading. If a chunk was
 * mistyped on its way in, the status tag names it instead of showing a
 * broken model.
 */

import {Html} from '@react-three/drei';
import React, {useEffect, useMemo, useState} from 'react';
import * as THREE from 'three';
import {type Geometry} from './crowdShapes';
import {useDebugMode} from './debugMode';

export interface CodeModelData {
  triangles: number;
  /** "crc32hex:data" strings, in order. */
  chunks: string[];
  /** How the data is written: 'hex', or base64 when left out. */
  encoding?: string;
}

let crcTable: Uint32Array | null = null;
function crc32(text: string) {
  if (!crcTable) {
    crcTable = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      crcTable[n] = c >>> 0;
    }
  }
  let crc = 0xffffffff;
  for (let i = 0; i < text.length; i++) crc = crcTable[(crc ^ text.charCodeAt(i)) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

async function inflate(data: Uint8Array): Promise<ArrayBuffer> {
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate'));
  return new Response(stream).arrayBuffer();
}

/** Checks and decodes a converted model into an indexed geometry with vertex colours. */
export async function decodeCodeModel(model: CodeModelData): Promise<Geometry> {
  let b64 = '';
  model.chunks.forEach((chunk, i) => {
    const sep = chunk.indexOf(':');
    const body = chunk.slice(sep + 1);
    if (sep !== 8 || parseInt(chunk.slice(0, 8), 16) !== crc32(body)) {
      throw new Error(`chunk ${i + 1} of ${model.chunks.length} doesn't match its checksum`);
    }
    b64 += body;
  });
  let packed: Uint8Array;
  if (model.encoding === 'hex') {
    packed = new Uint8Array(b64.length / 2);
    for (let i = 0; i < packed.length; i++) packed[i] = parseInt(b64.substr(i * 2, 2), 16);
  } else {
    const bin = atob(b64);
    packed = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) packed[i] = bin.charCodeAt(i);
  }
  const raw = await inflate(packed);
  const view = new DataView(raw);
  const magic = String.fromCharCode(view.getUint8(0), view.getUint8(1), view.getUint8(2), view.getUint8(3));
  if (magic !== 'EWM1') throw new Error('not a converted model');
  const vertexCount = view.getUint32(4, true);
  const indexCount = view.getUint32(8, true);
  const lo = [0, 1, 2].map((k) => view.getFloat32(12 + k * 4, true));
  const hi = [0, 1, 2].map((k) => view.getFloat32(24 + k * 4, true));
  const q = new Uint16Array(raw.slice(36, 36 + vertexCount * 6));
  const rgb = new Uint8Array(raw, 36 + vertexCount * 6, vertexCount * 3);
  const index = new Uint16Array(raw.slice(36 + vertexCount * 9, 36 + vertexCount * 9 + indexCount * 2));

  const positions = new Float32Array(vertexCount * 3);
  const colors = new Float32Array(vertexCount * 3);
  const c = new THREE.Color();
  for (let i = 0; i < vertexCount; i++) {
    for (let k = 0; k < 3; k++) positions[i * 3 + k] = lo[k] + (q[i * 3 + k] / 65535) * (hi[k] - lo[k]);
    // Colours were sampled from sRGB textures; convert them so they match the rest of the scene.
    c.setRGB(rgb[i * 3] / 255, rgb[i * 3 + 1] / 255, rgb[i * 3 + 2] / 255, THREE.SRGBColorSpace);
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  const geo: Geometry = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setIndex(new THREE.BufferAttribute(index, 1));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Shows a converted model `height` metres tall, standing on the ground at its
 * group's origin. In debug mode (pause menu) a tag over it says whether it
 * decoded, and names the bad chunk if it didn't; `showStatus` forces the tag on.
 */
export function PackedModel({
  model,
  height = 1.2,
  showStatus = false,
  position,
  rotation,
  children,
  fallback,
}: {
  model: CodeModelData;
  height?: number;
  showStatus?: boolean;
  position?: [number, number, number];
  rotation?: [number, number, number];
  /** Extra parts (eyes, glows) placed in the source model's own coordinates, so they scale and move with it. */
  children?: React.ReactNode;
  /** Shown instead if the model fails its checks, at `position` but not turned by `rotation`. */
  fallback?: React.ReactNode;
}) {
  const debug = useDebugMode();
  const [state, setState] = useState<{geo?: Geometry; note: string; ok: boolean; failed?: boolean}>({note: 'Loading model…', ok: false});
  const material = useMemo(() => new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.75, flatShading: true}), []);


  useEffect(() => {
    let cancelled = false;
    let made: Geometry | undefined;
    decodeCodeModel(model)
      .then((geo) => {
        made = geo;
        if (cancelled) return geo.dispose();
        setState({geo, ok: true, note: `Model OK · ${model.triangles} triangles · checksums ✓`});
      })
      .catch((e: Error) => {
        if (!cancelled) setState({ok: false, failed: true, note: `Model failed: ${e.message}`});
        console.warn('[packedModel]', e);
      });
    return () => {
      cancelled = true;
      made?.dispose();
    };
  }, [model]);
  useEffect(() => () => material.dispose(), [material]);

  // Scale to the requested height and stand it on the ground, centred.
  const fit = useMemo(() => {
    if (!state.geo) return null;
    state.geo.computeBoundingBox();
    const box = state.geo.boundingBox!;
    const k = height / Math.max(1e-6, box.max.y - box.min.y);
    return {k, x: -(box.min.x + box.max.x) / 2, y: -box.min.y, z: -(box.min.z + box.max.z) / 2};
  }, [state.geo, height]);

  
  return (
    <>
    {state.failed && fallback && <group position={position}>{fallback}</group>}
    <group position={position} rotation={rotation}>
      {state.geo && fit && (
        <group scale={fit.k}>
          <group position={[fit.x, fit.y, fit.z]}>
            <mesh geometry={state.geo} material={material} castShadow receiveShadow />
            {children}
          </group>
        </group>
      )}
      {(showStatus || debug) && (
        <Html position={[0, height + 0.6, 0]} center zIndexRange={[10, 0]} style={{pointerEvents: 'none'}}>
          <div
            className="px-2 py-0.5 rounded text-[10px] font-bold whitespace-nowrap"
            style={{background: 'rgba(12,8,6,.85)', color: state.ok ? '#86efac' : '#fca5a5', border: `1px solid ${state.ok ? '#22c55e' : '#ef4444'}`}}>
            {state.note}
          </div>
        </Html>
      )}
    </group>
    </>
  );
}