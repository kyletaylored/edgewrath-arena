import '../../../lib/playgroundConfig';
import {Environment, Lightformer, OrbitControls} from '@react-three/drei';
import {Canvas, useFrame} from '@react-three/fiber';
import {Bloom, EffectComposer, N8AO, ToneMapping, Vignette} from '@react-three/postprocessing';
import React, {useRef, useState} from 'react';
import * as THREE from 'three';
import {ARENA_THEMES, themeLighting, type ArenaThemeId} from '../../../../../arenaThemes';
import {HeroModel} from '../../../../../heroRig';
import {PostEffects, SceneEnvironment} from '../../../../../lookdev';
import DemoFrame, {Slider, Toggle} from '../DemoFrame';
import {R3FStats} from '../r3fStats';

/**
 * The game's light rig, taken apart. lookdev.tsx's SceneEnvironment and PostEffects take no props, so the
 * "editable copy" below repeats them with the same values (four Lightformers, then N8AO, Bloom, Vignette
 * and ACES ToneMapping) and lets you switch each piece off; "use lookdev.tsx" swaps the game's own
 * components back in. The direct lights and the sky come from arenaThemes.ts's themeLighting(), the same
 * call Game.tsx makes, and the hero is the game's HeroModel.
 */
const ACES_FILMIC = 6;
const THEMES = Object.keys(ARENA_THEMES) as ArenaThemeId[];
const FORMERS = [
  {key: 'key', label: 'warm key panel'},
  {key: 'rim', label: 'cool rim'},
  {key: 'ring', label: 'ember ring'},
  {key: 'bounce', label: 'sand bounce'},
] as const;
type FormerKey = (typeof FORMERS)[number]['key'];

/** A copy of SceneEnvironment (lookdev.tsx) with each Lightformer optional. Keyed by the parent so a change re-renders the one-frame cube map. */
function EditableEnvironment({on, intensity}: {on: Record<FormerKey, boolean>; intensity: number}) {
  return (
    <Environment frames={1} resolution={64} environmentIntensity={intensity}>
      {on.key && <Lightformer form="rect" color="#ffd9a3" intensity={4} position={[8, 10, 6]} scale={[12, 8, 1]} target={[0, 0, 0]} />}
      {on.rim && <Lightformer form="rect" color="#9db8ff" intensity={2.2} position={[-10, 5, -8]} scale={[10, 6, 1]} target={[0, 0, 0]} />}
      {on.ring && <Lightformer form="ring" color="#ff9a4d" intensity={2.5} position={[0, 3, -12]} scale={5} target={[0, 0, 0]} />}
      {on.bounce && <Lightformer form="rect" color="#a0703f" intensity={0.8} position={[0, -4, 0]} rotation-x={Math.PI / 2} scale={[40, 40, 1]} />}
    </Environment>
  );
}

/** N8AO's transparency mode would draw the scene twice more; the game turns it off (lookdev.tsx's skipTransparencyPass). */
function skipTransparencyPass(pass: unknown) {
  const p = pass as {autoDetectTransparency: boolean; configuration: {transparencyAware: boolean}} | null;
  if (!p) return;
  p.autoDetectTransparency = false;
  p.configuration.transparencyAware = false;
}

/** A copy of PostEffects (lookdev.tsx, High tier values) with each effect optional. ToneMapping always stays last. */
function EditablePost({ao, bloom, vignette}: {ao: boolean; bloom: boolean; vignette: boolean}) {
  return (
    <EffectComposer key={`${ao}${bloom}${vignette}`} multisampling={4}>
      <>{ao && <N8AO ref={skipTransparencyPass} quality="medium" aoRadius={1.4} distanceFalloff={0.6} intensity={2.4} color="#2a1608" />}</>
      <>{bloom && <Bloom luminanceThreshold={1.15} luminanceSmoothing={0.85} intensity={0.42} mipmapBlur />}</>
      <>{vignette && <Vignette offset={0.32} darkness={0.55} />}</>
      <ToneMapping mode={ACES_FILMIC} />
    </EffectComposer>
  );
}

type Anim = {leftSwing: number; rightSwing: number; wrath: number; shieldTime: number; hitFlash: number};

/** Swings every 1.2 s so the metal catches the light from different angles (decay as in Game.tsx). */
function Swinger({anim}: {anim: React.MutableRefObject<Anim>}) {
  const t = useRef(0);
  useFrame((_, dt) => {
    const prev = t.current;
    t.current += dt;
    anim.current.leftSwing = Math.max(0, anim.current.leftSwing - dt * 4.2);
    if (Math.floor(t.current / 1.2) !== Math.floor(prev / 1.2)) anim.current.leftSwing = 1;
  });
  return null;
}

export default function LightRigLabScene() {
  const [theme, setTheme] = useState<ArenaThemeId>('colosseum');
  const [real, setReal] = useState(false);
  const [on, setOn] = useState<Record<FormerKey, boolean>>({key: true, rim: true, ring: true, bounce: true});
  const [envI, setEnvI] = useState(0.85);
  const [direct, setDirect] = useState(true);
  const [ao, setAo] = useState(true);
  const [bloom, setBloom] = useState(true);
  const [vignette, setVignette] = useState(true);
  const [post, setPost] = useState(true);
  const [stats, setStats] = useState('');
  const anim = useRef<Anim>({leftSwing: 0, rightSwing: 0, wrath: 0, shieldTime: 0, hitFlash: 0});
  const light = themeLighting(theme);
  const envKey = `${on.key}${on.rim}${on.ring}${on.bounce}${envI}`;

  return (
    <DemoFrame
      title="Light rig lab: environment, direct light and post"
      badge="real game code"
      height={420}
      stats={stats}
      controls={
        <>
          <div style={{display: 'flex', flexWrap: 'wrap', gap: '0.35rem', flexBasis: '100%'}} role="group" aria-label="Arena theme">
            {THEMES.map((id) => (
              <button key={id} className="ew-btn" type="button" aria-pressed={theme === id} onClick={() => setTheme(id)} style={{borderColor: ARENA_THEMES[id].accent}}>
                {ARENA_THEMES[id].name}
              </button>
            ))}
          </div>
          <Toggle label="Use lookdev.tsx's own SceneEnvironment and PostEffects" value={real} onChange={setReal} />
          {!real &&
            FORMERS.map((f) => <Toggle key={f.key} label={`Lightformer: ${f.label}`} value={on[f.key]} onChange={(v) => setOn((o) => ({...o, [f.key]: v}))} />)}
          {!real && <Slider label="environmentIntensity" value={envI} min={0} max={2} onChange={setEnvI} format={(v) => v.toFixed(2)} />}
          <Toggle label="Direct lights (ambient, hemisphere, sun)" value={direct} onChange={setDirect} />
          <Toggle label="Post-processing" value={post} onChange={setPost} />
          {!real && post && (
            <>
              <Toggle label="Ambient occlusion (N8AO)" value={ao} onChange={setAo} />
              <Toggle label="Bloom" value={bloom} onChange={setBloom} />
              <Toggle label="Vignette" value={vignette} onChange={setVignette} />
            </>
          )}
        </>
      }
      note="Drag to orbit. The chrome ball shows the environment map directly; the glowing gem is brighter than white, which is what bloom picks up. With post-processing off, the renderer's own ACES tone mapping takes over."
    >
      {({resetKey, paused}) => (
        <Canvas key={resetKey} frameloop={paused ? 'never' : 'always'} shadows dpr={[1, 1.5]} camera={{position: [-2.6, 2.4, -4.6], fov: 34}} gl={{toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05, antialias: false}} aria-label="A hero, a chrome ball, a matte ball and a glowing gem on sand, lit by the arena's light rig">
          <color attach="background" args={[light.sky]} />
          <fog attach="fog" args={[light.sky, light.fogNear, light.fogFar]} />
          {direct && (
            <>
              <ambientLight color={light.ambientColor} intensity={light.ambientIntensity} />
              <hemisphereLight color={light.hemiSky} groundColor={light.hemiGround} intensity={light.hemiIntensity} />
              <directionalLight position={[14, 26, 16]} color={light.sunColor} intensity={light.sunIntensity} castShadow shadow-mapSize={[1024, 1024]} />
            </>
          )}
          {real ? <SceneEnvironment /> : <EditableEnvironment key={envKey} on={on} intensity={envI} />}
          <mesh rotation-x={-Math.PI / 2} receiveShadow>
            <circleGeometry args={[6, 48]} />
            <meshStandardMaterial color="#d8b083" roughness={0.9} />
          </mesh>
          <Swinger anim={anim} />
          <HeroModel classId="paladin" leftWeapon="sun_mace" rightWeapon="magic_staff" ownedArmor={[]} animRef={anim} isMoving={false} />
          <mesh position={[1.4, 0.45, 0.4]} castShadow>
            <sphereGeometry args={[0.45, 48, 32]} />
            <meshStandardMaterial color="#e5e7eb" metalness={1} roughness={0.12} />
          </mesh>
          <mesh position={[-1.4, 0.4, 0.5]} castShadow receiveShadow>
            <sphereGeometry args={[0.4, 40, 28]} />
            <meshStandardMaterial color="#b45309" roughness={0.8} />
          </mesh>
          {/* Colour above 1.0 and no tone mapping, like the crowd's glow material (crowd.tsx's createMaterials). */}
          <mesh position={[0, 0.35, 1.5]}>
            <octahedronGeometry args={[0.28]} />
            <meshBasicMaterial color={[2.6, 1.3, 0.35]} toneMapped={false} />
          </mesh>
          {post && (real ? <PostEffects /> : <EditablePost ao={ao} bloom={bloom} vignette={vignette} />)}
          <OrbitControls target={[0, 0.9, 0]} />
          <R3FStats onText={setStats} />
        </Canvas>
      )}
    </DemoFrame>
  );
}
