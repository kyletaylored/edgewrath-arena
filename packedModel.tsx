/**
 * Loads a 3D model (a .glb) that has been packed into a PNG image, for hosts
 * that only accept PNG uploads. The PNG is an 8-bit greyscale image whose
 * pixel bytes are, in order: "GLBPNG01", the payload length and its CRC-32
 * (both uint32, little-endian), then the .glb itself. The local packing tool
 * is dev/models-packed/pack-png.py.
 *
 * The PNG is fetched and decoded here byte for byte (inflate and scanline
 * unfiltering), not drawn to a canvas, because browsers can alter canvas
 * pixels for privacy. If the host re-encodes the image the checksum fails and
 * the model reports it instead of showing garbage.
 */

import {Html, useGLTF} from '@react-three/drei';
import React, {Suspense, useEffect, useMemo, useState} from 'react';
import * as THREE from 'three';

const MAGIC = 'GLBPNG01';

let crcTable: Uint32Array | null = null;
function crc32(bytes: Uint8Array) {
  if (!crcTable) {
    crcTable = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      crcTable[n] = c >>> 0;
    }
  }
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) crc = crcTable[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

async function inflate(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** Decodes a non-interlaced 8-bit PNG and returns the first channel of every pixel (palette images give the red of each entry). */
async function pngFirstChannel(png: Uint8Array): Promise<Uint8Array> {
  const sig = [137, 80, 78, 71, 13, 10, 26, 10];
  if (!sig.every((b, i) => png[i] === b)) throw new Error('not a PNG');
  const view = new DataView(png.buffer, png.byteOffset, png.byteLength);
  let width = 0;
  let height = 0;
  let colorType = 0;
  let palette: Uint8Array | null = null;
  const idat: Uint8Array[] = [];
  for (let off = 8; off < png.length; ) {
    const len = view.getUint32(off);
    const type = String.fromCharCode(png[off + 4], png[off + 5], png[off + 6], png[off + 7]);
    const body = png.subarray(off + 8, off + 8 + len);
    if (type === 'IHDR') {
      width = view.getUint32(off + 8);
      height = view.getUint32(off + 12);
      colorType = body[9];
      if (body[8] !== 8) throw new Error(`unsupported PNG bit depth ${body[8]}`);
      if (body[12] !== 0) throw new Error('interlaced PNG');
    } else if (type === 'PLTE') palette = body;
    else if (type === 'IDAT') idat.push(body);
    else if (type === 'IEND') break;
    off += 12 + len;
  }
  const channels = ({0: 1, 2: 3, 3: 1, 4: 2, 6: 4} as Record<number, number>)[colorType];
  if (!channels) throw new Error(`unsupported PNG colour type ${colorType}`);
  const joined = new Uint8Array(idat.reduce((n, c) => n + c.length, 0));
  idat.reduce((o, c) => (joined.set(c, o), o + c.length), 0);
  const raw = await inflate(joined);

  // Undo the per-row filters (None, Sub, Up, Average, Paeth), then keep channel 0.
  const stride = width * channels;
  const out = new Uint8Array(width * height);
  let prev = new Uint8Array(stride);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const row = raw.slice(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let x = 0; x < stride; x++) {
      const a = x >= channels ? row[x - channels] : 0;
      const b = prev[x];
      const c = x >= channels ? prev[x - channels] : 0;
      let add = 0;
      if (filter === 1) add = a;
      else if (filter === 2) add = b;
      else if (filter === 3) add = (a + b) >> 1;
      else if (filter === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        add = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      row[x] = (row[x] + add) & 0xff;
    }
    for (let x = 0; x < width; x++) {
      const v = row[x * channels];
      out[y * width + x] = palette ? palette[v * 3] : v;
    }
    prev = row;
  }
  return out;
}

/** Fetches a packed PNG and returns the .glb inside it, after checking its length and checksum. */
export async function unpackModelPng(url: string): Promise<{glb: ArrayBuffer; bytes: number}> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`could not load ${url} (${res.status})`);
  const pixels = await pngFirstChannel(new Uint8Array(await res.arrayBuffer()));
  const magic = String.fromCharCode(...pixels.subarray(0, 8));
  if (magic !== MAGIC) throw new Error('this image has no packed model in it (it may have been re-encoded)');
  const head = new DataView(pixels.buffer, pixels.byteOffset + 8, 8);
  const length = head.getUint32(0, true);
  const expected = head.getUint32(4, true);
  if (16 + length > pixels.length) throw new Error('packed model is cut short');
  const payload = pixels.slice(16, 16 + length);
  if (crc32(payload) !== expected) throw new Error('checksum mismatch: the image was changed after packing');
  return {glb: payload.buffer as ArrayBuffer, bytes: length};
}

function GltfScene({url, height}: {url: string; height: number}) {
  const {scene} = useGLTF(url);
  // Scale to the requested height and stand it on the ground.
  const fitted = useMemo(() => {
    const box = new THREE.Box3().setFromObject(scene);
    const size = box.getSize(new THREE.Vector3());
    const k = height / Math.max(1e-3, size.y);
    scene.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) o.castShadow = o.receiveShadow = true;
    });
    return {k, x: -(box.min.x + box.max.x) / 2, y: -box.min.y, z: -(box.min.z + box.max.z) / 2};
  }, [scene, height]);
  return (
    <group scale={fitted.k}>
      <primitive object={scene} position={[fitted.x, fitted.y, fitted.z]} />
    </group>
  );
}

/**
 * Shows a model packed into the PNG at `url`, `height` metres tall, with a
 * small status tag above it saying whether it unpacked cleanly.
 */
export function PackedModel({
  url,
  height = 1.2,
  showStatus = true,
  position,
  rotation,
}: {
  url: string;
  height?: number;
  showStatus?: boolean;
  position?: [number, number, number];
  rotation?: [number, number, number];
}) {
  const [state, setState] = useState<{blobUrl?: string; note: string; ok: boolean}>({note: 'Loading packed model…', ok: false});

  useEffect(() => {
    let blobUrl: string | undefined;
    let cancelled = false;
    unpackModelPng(url)
      .then(({glb, bytes}) => {
        if (cancelled) return;
        blobUrl = URL.createObjectURL(new Blob([glb], {type: 'model/gltf-binary'}));
        setState({blobUrl, ok: true, note: `Packed model OK · ${Math.round(bytes / 1024)} KB · checksum ✓`});
        console.info('[packedModel]', url, 'unpacked', bytes, 'bytes');
      })
      .catch((e: Error) => {
        if (cancelled) return;
        setState({ok: false, note: `Packed model failed: ${e.message}`});
        console.warn('[packedModel]', url, e);
      });
    return () => {
      cancelled = true;
      if (blobUrl) URL.revokeObjectURL(blobUrl);
    };
  }, [url]);

  return (
    <group position={position} rotation={rotation}>
      {state.blobUrl && (
        <Suspense fallback={null}>
          <GltfScene url={state.blobUrl} height={height} />
        </Suspense>
      )}
      {showStatus && (
        <Html position={[0, height + 0.6, 0]} center zIndexRange={[10, 0]} style={{pointerEvents: 'none'}}>
          <div
            className="px-2 py-0.5 rounded text-[10px] font-bold whitespace-nowrap"
            style={{background: 'rgba(12,8,6,.85)', color: state.ok ? '#86efac' : '#fca5a5', border: `1px solid ${state.ok ? '#22c55e' : '#ef4444'}`}}>
            {state.note}
          </div>
        </Html>
      )}
    </group>
  );
}
