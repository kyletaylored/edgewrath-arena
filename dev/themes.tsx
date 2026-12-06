/// <reference types="vite/client" />
/**
 * Local preview of the themed arenas (arenaThemes.ts) with a stage's props and tunnels, in the theme's lighting.
 *   /themes.html?theme=frost          colosseum | forest | frost | dungeon
 *   &hero=0,-28                       where an imaginary hero stands; the camera sits where the game's would
 *   &cam=0,9,-24&look=0,3,-40         or any camera position and look point
 *   &stage=5&tier=potato
 */
import {Canvas} from '@react-three/fiber';
import {Physics} from '@react-three/rapier';
import React from 'react';
import {createRoot} from 'react-dom/client';
import config from '../playground_config.json';
import {installPerfOverlay} from './perf-overlay';

installPerfOverlay();

(globalThis as any).playgroundConfig = config.values;
const q = new URLSearchParams(location.search);
const vec = (s: string | null, d: number[]) => (s ? s.split(',').map(Number) : d) as [number, number, number];
if (q.get('tier')) localStorage.setItem('edgewrath_quality_v1', q.get('tier')!);

async function boot() {
  const {getConfig} = await import('../constants');
  const {ArenaEnvironment, ThemeTintGroup} = await import('../components/ArenaEnvironment');
  const {setArenaTheme, themeLighting} = await import('../arenaThemes');
  const {BreakablesView} = await import('../breakablesView');
  const {resetBreakables} = await import('../breakables');
  const {TunnelMouths} = await import('../tunnelsView');
  const {SceneEnvironment, PostEffects} = await import('../lookdev');
  const theme = (q.get('theme') ?? 'frost') as any;
  setArenaTheme(theme);
  const L = themeLighting(theme);
  const arenaR = getConfig('arenaRadius');
  resetBreakables(arenaR, Number(q.get('stage') ?? 1));
  const hz = (q.get('hero') ?? '0,-28').split(',').map(Number);
  const hero = [hz[0], 0, hz[1]];
  const cam = q.get('cam') ? vec(q.get('cam'), []) : ([hero[0], 11.6, hero[2] + 12.4] as [number, number, number]);
  const look = q.get('look') ? vec(q.get('look'), []) : ([hero[0], 1.2, hero[2] - 1.2] as [number, number, number]);
  createRoot(document.getElementById('root')!).render(
    <Canvas shadows camera={{position: cam, fov: Number(q.get('fov') ?? 52), near: 0.1, far: 200}} onCreated={({camera}) => camera.lookAt(...look)}>
      <color attach="background" args={[L.sky]} />
      <fog attach="fog" args={[L.sky, L.fogNear, L.fogFar]} />
      <ambientLight color={L.ambientColor} intensity={L.ambientIntensity} />
      <directionalLight position={[look[0] + 14, 26, look[2] + 16]} intensity={L.sunIntensity} color={L.sunColor} castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-26} shadow-camera-right={26} shadow-camera-top={26} shadow-camera-bottom={-26} shadow-camera-far={90} shadow-bias={-0.0005} />
      <hemisphereLight color={L.hemiSky} groundColor={L.hemiGround} intensity={L.hemiIntensity} />
      <pointLight position={[hero[0], 2.2, hero[2]]} color="#ffe4b5" intensity={12} distance={10} decay={1.4} />
      <SceneEnvironment />
      <Physics paused>
        <ArenaEnvironment level={1} theme={theme} />
        <ThemeTintGroup>
          <BreakablesView version={1} />
          <TunnelMouths arenaR={arenaR} />
        </ThemeTintGroup>
      </Physics>
      {q.get('post') !== '0' && <PostEffects />}
    </Canvas>,
  );
}
boot();
