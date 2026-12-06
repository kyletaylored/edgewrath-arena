/// <reference types="vite/client" />
/**
 * Local preview of the arena on its own (walls, decor, tunnels and a stage's breakable props)
 * in the game's lighting, from any camera, for checking decor models in place.
 *
 *   /arena.html?cam=0,9,-24&look=0,3,-40   camera position and the point it looks at
 *   &stage=3                               which stage's prop layout to lay out (default 1)
 *   &fov=45
 */
import {Canvas} from '@react-three/fiber';
import {Physics} from '@react-three/rapier';
import React from 'react';
import {createRoot} from 'react-dom/client';
import config from '../playground_config.json';

(globalThis as any).playgroundConfig = config.values;
const q = new URLSearchParams(location.search);
const vec = (s: string | null, d: number[]) => (s ? s.split(',').map(Number) : d) as [number, number, number];
const cam = vec(q.get('cam'), [0, 9, -24]);
const look = vec(q.get('look'), [0, 3, -40]);

async function boot() {
  const {getConfig} = await import('../constants');
  const {ColosseumEnvironment} = await import('../components/ColosseumEnvironment');
  const {BreakablesView} = await import('../breakablesView');
  const {resetBreakables} = await import('../breakables');
  const {TunnelMouths} = await import('../tunnelsView');
  const {SceneEnvironment} = await import('../lookdev');
  const arenaR = getConfig('arenaRadius');
  resetBreakables(arenaR, Number(q.get('stage') ?? 1));
  const bg = getConfig('backgroundColor');
  createRoot(document.getElementById('root')!).render(
    <Canvas shadows camera={{position: cam, fov: Number(q.get('fov') ?? 45), near: 0.1, far: 200}} onCreated={({camera}) => camera.lookAt(...look)}>
      <color attach="background" args={[bg]} />
      <fog attach="fog" args={[bg, 34, 88]} />
      <ambientLight color={getConfig('ambientColor')} intensity={getConfig('ambientIntensity')} />
      <directionalLight position={[look[0] + 18, 32, look[2] + 14]} intensity={getConfig('sunIntensity')} color={getConfig('sunColor')} castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-40} shadow-camera-right={40} shadow-camera-top={40} shadow-camera-bottom={-40} shadow-camera-far={120} />
      <hemisphereLight color={getConfig('hemiSkyColor')} groundColor={getConfig('hemiGroundColor')} intensity={getConfig('hemiIntensity')} />
      <SceneEnvironment />
      <Physics paused>
        <ColosseumEnvironment />
        <BreakablesView version={1} />
        <TunnelMouths arenaR={arenaR} />
      </Physics>
    </Canvas>,
  );
}
boot();
