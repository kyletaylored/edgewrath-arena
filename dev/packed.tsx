/// <reference types="vite/client" />
/**
 * Local preview of converted code models (model*.ts at the repo root) in the game's own shading,
 * on a sandstone floor, from the game camera's angle. Used to check an export before it ships:
 * colour bands, trim and openings should still read at the exported triangle count.
 *
 *   /packed.html?files=modelPropCrate,modelPropBarrel   which modules to show (default: all)
 *   &h=1.1,1.2                                          heights in metres, in the same order (default 1.2)
 *   &cam=game|close|front                               camera (default game: about 45 degrees down)
 *   &yaw=1.57                                           turn every model (radians)
 *   &status=1                                           show each model's decode / checksum tag
 */
import {Canvas} from '@react-three/fiber';
import React, {useEffect, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {type CodeModelData, PackedModel} from '../packedModel';

const modules = import.meta.glob<Record<string, unknown>>('../model*.ts');
const q = new URLSearchParams(location.search);
const wanted = (q.get('files') ?? '').split(',').filter(Boolean);
const heights = (q.get('h') ?? '').split(',').filter(Boolean).map(Number);
const yaw = Number(q.get('yaw') ?? 0);
const cam = q.get('cam') ?? 'game';
const status = q.get('status') === '1';

function isModel(v: unknown): v is CodeModelData {
  return !!v && typeof v === 'object' && Array.isArray((v as CodeModelData).chunks);
}

function App() {
  const [models, setModels] = useState<{name: string; data: CodeModelData}[]>([]);
  useEffect(() => {
    const rank = (p: string) => wanted.findIndex((w) => p.endsWith(`/${w}.ts`));
    // Keep the order of ?files= so ?h= heights line up with it.
    const paths = Object.keys(modules)
      .filter((p) => !wanted.length || rank(p) >= 0)
      .sort((x, y) => rank(x) - rank(y));
    Promise.all(paths.map(async (p) => Object.entries(await modules[p]()).filter(([, v]) => isModel(v)))).then((lists) =>
      setModels(lists.flat().map(([name, data]) => ({name, data: data as CodeModelData}))),
    );
  }, []);
  // A grid that suits the window's shape, so a narrow pane still shows every model.
  const gap = 3;
  const n = Math.max(1, models.length);
  const cols = Math.max(1, Math.min(n, Math.round(Math.sqrt((n * innerWidth) / innerHeight))));
  const rows = Math.ceil(n / cols);
  const place = (i: number): [number, number, number] => [
    ((i % cols) - (cols - 1) / 2) * gap,
    0,
    (Math.floor(i / cols) - (rows - 1) / 2) * gap,
  ];
  const span = Math.max(cols * gap * Math.max(1, innerHeight / innerWidth), rows * gap);
  const dist = Math.max(7, span * 1.4);
  const camPos: [number, number, number] =
    cam === 'front' ? [0, 1.2, dist] : cam === 'close' ? [0, dist * 0.55, dist * 0.6] : [0, dist, dist];
  return (
    <Canvas key={models.length} shadows camera={{position: camPos, fov: 40}} onCreated={({camera}) => camera.lookAt(0, 0.6, 0)}>
      <color attach="background" args={['#1c1410']} />
      <hemisphereLight args={['#fff3d6', '#8a6a44', 0.9]} />
      <directionalLight position={[6, 10, 6]} intensity={1.6} castShadow />
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[60, 60]} />
        <meshStandardMaterial color="#d8bf94" />
      </mesh>
      {models.map(({name, data}, i) => (
        <PackedModel
          key={name}
          model={data}
          height={heights[i] || 1.2}
          position={place(i)}
          rotation={[0, yaw, 0]}
          showStatus={status}
        />
      ))}
    </Canvas>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
