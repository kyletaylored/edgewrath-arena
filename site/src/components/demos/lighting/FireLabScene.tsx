import '../../../lib/playgroundConfig';
import {OrbitControls} from '@react-three/drei';
import {Canvas, useFrame} from '@react-three/fiber';
import React, {useEffect, useRef, useState} from 'react';
import * as THREE from 'three';
import {clearFireFx, fireBreath, fireRing, stepFireFx} from '../../../../../fireFxEffects';
import {FIRE, fireBurst, fireLive, FROST, type FireShot, type Palette, SMOKE, smokePuff} from '../../../../../fireFx';
import {FireFlame, FireFxView} from '../../../../../fireFxView';
import {PostEffects, SceneEnvironment} from '../../../../../lookdev';
import {PackedModel} from '../../../../../packedModel';
import {DECOR_BRAZIER} from '../../../../../modelDecorBrazier';
import {getQuality, setQualityPreference, useQuality, type QualityPreference} from '../../../../../quality';
import DemoFrame, {Toggle} from '../DemoFrame';
import {R3FStats} from '../r3fStats';

/**
 * Real game code: the particle pool in fireFx.ts, the lasting effects in fireFxEffects.ts and the one
 * instanced mesh in fireFxView.tsx, set up the way dev/fire.tsx does it: the sandstone floor, the game's
 * SceneEnvironment and PostEffects, and stepFireFx() called once a frame with the shot list (empty here).
 * The Potato toggle sets the game's quality preference, which is what fireFx.ts reads; the page puts your
 * previous choice back when you leave.
 */
const NO_SHOTS: FireShot[] = [];

function Driver({live}: {live: React.MutableRefObject<number>}) {
  useFrame((_, real) => {
    stepFireFx(Math.min(real, 1 / 30), NO_SHOTS);
    live.current = fireLive();
  });
  return null;
}

export default function FireLabScene() {
  const [palette, setPalette] = useState<Palette>(FIRE);
  const [brazier, setBrazier] = useState(true);
  const [bloom, setBloom] = useState(true);
  const [stats, setStats] = useState('');
  const [pieces, setPieces] = useState(0);
  const live = useRef(0);
  const {tier} = useQuality();
  const potato = tier === 'potato';

  // Remember the reader's own quality choice and restore it when the demo goes away.
  useEffect(() => {
    const before: QualityPreference = getQuality().preference;
    return () => {
      setQualityPreference(before);
      clearFireFx();
    };
  }, []);
  useEffect(() => {
    const id = setInterval(() => setPieces(live.current), 250);
    return () => clearInterval(id);
  }, []);

  const burst = () => (palette === SMOKE ? smokePuff(0, 0.8, 1.5, 1.4, 12) : fireBurst(0, 0.8, 1.5, 1.6, 12, palette));
  const ring = () => fireRing(0, 0, 0.5, 4.2, 0.55, palette);
  const wall = () => fireRing(0, 0, 3.2, 3.2, 1.8, palette);
  const breath = () => fireBreath(-3.5, 1.4, 2.5, 1, -0.4, 9, 0.7, 1, palette);

  return (
    <DemoFrame
      title="Fire lab: hundreds of sprites, one draw call"
      badge="real game code"
      height={400}
      stats={stats ? `${stats}\n${pieces} live pieces` : ''}
      controls={
        <>
          <div style={{display: 'flex', flexWrap: 'wrap', gap: '0.35rem', flexBasis: '100%'}}>
            <button className="ew-btn ew-primary" type="button" onClick={burst}>
              Burst
            </button>
            <button className="ew-btn" type="button" onClick={ring}>
              Expanding ring
            </button>
            <button className="ew-btn" type="button" onClick={wall}>
              Standing ring
            </button>
            <button className="ew-btn" type="button" onClick={breath}>
              Breath
            </button>
          </div>
          <div style={{display: 'flex', flexWrap: 'wrap', gap: '0.35rem'}} role="group" aria-label="Palette">
            {(
              [
                [FIRE, 'Fire'],
                [FROST, 'Frost'],
                [SMOKE, 'Smoke'],
              ] as const
            ).map(([p, name]) => (
              <button key={name} className="ew-btn" type="button" aria-pressed={palette === p} onClick={() => setPalette(p)}>
                {name}
              </button>
            ))}
          </div>
          <Toggle label="Brazier (steady flame)" value={brazier} onChange={setBrazier} />
          <Toggle label="Potato tier (40% of the particles, no halos, no post)" value={potato} onChange={(v) => setQualityPreference(v ? 'potato' : 'high')} />
          <Toggle label="Bloom and post effects" value={bloom} onChange={setBloom} />
        </>
      }
      note="Drag to orbit. Fire a few effects at once and watch the draw calls: they don't move, because every flame, spark, halo and floor glow is one instance of a single mesh. (The count also includes the floor, the brazier model and the post-processing passes, which is why it isn't 1; turn bloom off to see it drop.) Steady flames only come in fire or frost, so the brazier stays orange in smoke mode."
    >
      {({resetKey, paused}) => (
        <Canvas
          key={resetKey}
          frameloop={paused ? 'never' : 'always'}
          shadows
          dpr={1}
          camera={{fov: 45, position: [0, 7.5, 9]}}
          gl={{antialias: false}}
          onCreated={({gl}) => {
            gl.toneMapping = THREE.ACESFilmicToneMapping;
            gl.toneMappingExposure = 1.05;
          }}
          aria-label="Particle fire on a sandstone floor, with a brazier">
          <color attach="background" args={['#c9a173']} />
          <ambientLight intensity={0.6} />
          <directionalLight position={[8, 14, 6]} intensity={2.2} castShadow />
          <SceneEnvironment />
          <mesh rotation-x={-Math.PI / 2} receiveShadow>
            <planeGeometry args={[40, 40]} />
            <meshStandardMaterial color="#d8b083" roughness={0.9} />
          </mesh>
          <group position={[3.2, 0, -1.5]}>
            {brazier && (
              <>
                <PackedModel model={DECOR_BRAZIER} height={1.7} />
                <FireFlame position={[0, 1.62, 0]} size={0.95} frost={palette === FROST} />
              </>
            )}
            {/* The light stays mounted and only dims, so turning the brazier off doesn't change the light count (see the four-light rule). */}
            <pointLight position={[0, 2.35, 0]} color={palette === FROST ? '#9fd8ff' : '#ff9933'} intensity={brazier ? 18 : 0} distance={13} decay={1.4} />
          </group>
          <FireFxView />
          <Driver live={live} />
          {bloom && <PostEffects />}
          <OrbitControls target={[0, 0.8, 0]} />
          <R3FStats onText={setStats} />
        </Canvas>
      )}
    </DemoFrame>
  );
}
