import React, {useState} from 'react';
import {Canvas} from '@react-three/fiber';
import {OrbitControls} from '@react-three/drei';
import DemoFrame, {Toggle} from '../DemoFrame';
import {R3FStats} from '../r3fStats';
import WebGLGuard from './WebGLGuard';

/**
 * Canvas basics. Each checkbox adds or removes one JSX element inside <Canvas>, and the listing beside the
 * scene shows the JSX that is mounted right now, so you can see the scene graph follow the markup. Lowercase
 * tags (<mesh>, <ambientLight>, <gridHelper>) are three.js classes; <OrbitControls> is a drei component.
 */
type Parts = {ambient: boolean; sun: boolean; crate: boolean; orb: boolean; grid: boolean; orbit: boolean};

const LINES: {key: keyof Parts | null; text: string}[] = [
  {key: null, text: '<Canvas camera={{position: [4, 3.5, 6], fov: 45}}>'},
  {key: 'ambient', text: '  <ambientLight intensity={0.35} />'},
  {key: 'sun', text: '  <directionalLight position={[3, 6, 4]} intensity={2.2} />'},
  {key: 'crate', text: '  <mesh position={[-1, 0.5, 0]}>\n    <boxGeometry />\n    <meshStandardMaterial color="#b45309" />\n  </mesh>'},
  {key: 'orb', text: '  <mesh position={[1.2, 0.7, 0]}>\n    <sphereGeometry args={[0.7, 32, 16]} />\n    <meshStandardMaterial color="#f59e0b" metalness={0.6} roughness={0.3} />\n  </mesh>'},
  {key: 'grid', text: '  <gridHelper args={[10, 10]} />'},
  {key: 'orbit', text: '  <OrbitControls makeDefault />'},
  {key: null, text: '</Canvas>'},
];

export default function CanvasBasics() {
  const [parts, setParts] = useState<Parts>({ambient: true, sun: true, crate: true, orb: true, grid: true, orbit: true});
  const [stats, setStats] = useState('');
  const flip = (k: keyof Parts) => (v: boolean) => setParts((p) => ({...p, [k]: v}));

  return (
    <DemoFrame
      title="A Canvas is a scene graph written as JSX"
      badge="standalone"
      height={360}
      stats={stats}
      controls={
        <>
          <Toggle label="ambientLight" value={parts.ambient} onChange={flip('ambient')} />
          <Toggle label="directionalLight" value={parts.sun} onChange={flip('sun')} />
          <Toggle label="crate mesh" value={parts.crate} onChange={flip('crate')} />
          <Toggle label="orb mesh" value={parts.orb} onChange={flip('orb')} />
          <Toggle label="gridHelper" value={parts.grid} onChange={flip('grid')} />
          <Toggle label="OrbitControls" value={parts.orbit} onChange={flip('orbit')} />
        </>
      }
      note="Drag to orbit, pinch or scroll to zoom. Turn both lights off: the standard material goes black, because it only shows light that reaches it. Watch the draw-call count drop as you remove meshes."
    >
      {({resetKey, paused}) => (
        <div key={resetKey} style={{display: 'flex', flexWrap: 'wrap', height: '100%'}}>
          <div style={{flex: '1 1 220px', minHeight: 180, position: 'relative'}}>
            <WebGLGuard>
              <Canvas frameloop={paused ? 'never' : 'always'} camera={{position: [4, 3.5, 6], fov: 45}} aria-label="3D scene with a crate, an orb, a grid and lights" dpr={[1, 2]}>
                <color attach="background" args={['#140e09']} />
                {parts.ambient && <ambientLight intensity={0.35} />}
                {parts.sun && <directionalLight position={[3, 6, 4]} intensity={2.2} />}
                {parts.crate && (
                  <mesh position={[-1, 0.5, 0]}>
                    <boxGeometry />
                    <meshStandardMaterial color="#b45309" />
                  </mesh>
                )}
                {parts.orb && (
                  <mesh position={[1.2, 0.7, 0]}>
                    <sphereGeometry args={[0.7, 32, 16]} />
                    <meshStandardMaterial color="#f59e0b" metalness={0.6} roughness={0.3} />
                  </mesh>
                )}
                {parts.grid && <gridHelper args={[10, 10, '#6e5a47', '#463626']} />}
                {parts.orbit && <OrbitControls makeDefault />}
                <R3FStats onText={setStats} />
              </Canvas>
            </WebGLGuard>
          </div>
          <pre
            aria-label="The JSX currently mounted"
            style={{flex: '1 1 220px', margin: 0, padding: '0.6rem 0.8rem', overflow: 'auto', maxHeight: '100%', font: '500 0.72rem/1.45 ui-monospace, monospace', color: '#f1e6d6', background: 'rgb(0 0 0 / 0.35)'}}
          >
            {LINES.map((l, i) => (
              <div key={i} style={{opacity: l.key && !parts[l.key] ? 0.25 : 1, textDecoration: l.key && !parts[l.key] ? 'line-through' : 'none'}}>
                {l.text}
              </div>
            ))}
          </pre>
        </div>
      )}
    </DemoFrame>
  );
}
