import React, {useRef, useState} from 'react';
import {Canvas, useFrame} from '@react-three/fiber';
import {OrbitControls} from '@react-three/drei';
import * as THREE from 'three';
import DemoFrame, {Slider, Toggle} from '../DemoFrame';
import WebGLGuard from './WebGLGuard';

/**
 * Parent and child transforms, using the hero rig's body plan from heroParts.ts: the torso bone pivots at the
 * waist (0, 0.85, 0) and the right arm's shoulder joint sits at (0.38, 1.38, 0) in model space, so inside the
 * torso's group the arm's local position is (0.38, 1.38 - 0.85, 0) = (0.38, 0.53, 0). heroRig.tsx nests the
 * bone groups the same way, using offset() from heroParts.ts.
 */
const TORSO_PIVOT: [number, number, number] = [0, 0.85, 0];
const SHOULDER_LOCAL = {x: 0.38, y: 1.38 - 0.85};

// Scratch vectors for the readout, reused so the frame loop allocates nothing.
const _arm = new THREE.Vector3();
const _hand = new THREE.Vector3();

const f = (v: number) => (Math.abs(v) < 0.005 ? '0.00' : v.toFixed(2));
const v3 = (v: THREE.Vector3) => `(${f(v.x)}, ${f(v.y)}, ${f(v.z)})`;

export default function TransformPlayground() {
  const [turn, setTurn] = useState(0);
  const [lean, setLean] = useState(0);
  const [armX, setArmX] = useState(SHOULDER_LOCAL.x);
  const [armY, setArmY] = useState(SHOULDER_LOCAL.y);
  const [swing, setSwing] = useState(0);
  const [scale, setScale] = useState(1);
  const [parented, setParented] = useState(true);
  const [readout, setReadout] = useState('');

  return (
    <DemoFrame
      title="Transforms: a torso and its arm"
      badge="standalone"
      height={400}
      stats={readout}
      controls={
        <>
          <Slider label="torso turn (rotation.y)" value={turn} min={-3.14} max={3.14} onChange={setTurn} format={(v) => `${v.toFixed(2)} rad`} />
          <Slider label="torso lean (rotation.z)" value={lean} min={-0.6} max={0.6} onChange={setLean} format={(v) => `${v.toFixed(2)} rad`} />
          <Slider label="arm local x" value={armX} min={0} max={0.8} onChange={setArmX} format={f} />
          <Slider label="arm local y" value={armY} min={-0.2} max={0.9} onChange={setArmY} format={f} />
          <Slider label="arm swing (rotation.x)" value={swing} min={-3.14} max={3.14} onChange={setSwing} format={(v) => `${v.toFixed(2)} rad`} />
          <Slider label="arm scale" value={scale} min={0.5} max={2} onChange={setScale} format={(v) => `×${v.toFixed(2)}`} />
          <Toggle label="arm is a child of the torso" value={parented} onChange={setParented} />
        </>
      }
      note="Drag to orbit. The readout shows the arm group's local position (what you set) and its world position (where three.js actually draws it). Untick the parent box to see the same local numbers measured from the world origin instead."
    >
      {({resetKey, paused}) => (
        <WebGLGuard>
          <Canvas key={resetKey} frameloop={paused ? 'never' : 'always'} dpr={[1, 2]} camera={{position: [2.3, 1.8, -3.4], fov: 45}} aria-label="3D view of a torso with one arm, with axes on each group">
            <TransformScene {...{turn, lean, armX, armY, swing, scale, parented, setReadout}} />
          </Canvas>
        </WebGLGuard>
      )}
    </DemoFrame>
  );
}

function TransformScene({turn, lean, armX, armY, swing, scale, parented, setReadout}: any) {
  const armRef = useRef<THREE.Group>(null);
  const handRef = useRef<THREE.Mesh>(null);
  const acc = useRef(0);

  useFrame((_, delta) => {
    acc.current += delta;
    if (acc.current < 0.2 || !armRef.current || !handRef.current) return;
    acc.current = 0;
    armRef.current.getWorldPosition(_arm);
    handRef.current.getWorldPosition(_hand);
    const p = armRef.current.position;
    setReadout(`arm local  (${f(p.x)}, ${f(p.y)}, ${f(p.z)})\narm world  ${v3(_arm)}\nhand world ${v3(_hand)}`);
  });

  const arm = (
    <group ref={armRef} position={[armX, armY, 0]} rotation={[swing, 0, 0]} scale={scale}>
      <axesHelper args={[0.35]} />
      <mesh>
        <sphereGeometry args={[0.12, 20, 14]} />
        <meshStandardMaterial color="#e0ad82" roughness={0.72} />
      </mesh>
      <mesh position={[0, -0.24, 0]}>
        <capsuleGeometry args={[0.095, 0.3, 6, 14]} />
        <meshStandardMaterial color="#e0ad82" roughness={0.72} />
      </mesh>
      <mesh ref={handRef} position={[0, -0.55, 0]}>
        <sphereGeometry args={[0.11, 16, 12]} />
        <meshStandardMaterial color="#fbbf24" roughness={0.5} />
      </mesh>
    </group>
  );

  return (
    <>
      <color attach="background" args={['#1c1410']} />
      <ambientLight intensity={0.5} />
      <directionalLight position={[3, 6, -4]} intensity={2.2} />
      <gridHelper args={[6, 12, '#7c5a32', '#3a2a1c']} />
      <axesHelper args={[0.6]} />
      {/* Legs stay on the root, like the rig's thigh bones. */}
      {[-0.15, 0.15].map((x) => (
        <mesh key={x} position={[x, 0.38, 0]}>
          <capsuleGeometry args={[0.11, 0.5, 6, 12]} />
          <meshStandardMaterial color="#7c2d12" roughness={0.72} />
        </mesh>
      ))}
      <group position={TORSO_PIVOT} rotation={[0, turn, lean]}>
        <axesHelper args={[0.45]} />
        <mesh position={[0, 0.3, 0]}>
          <capsuleGeometry args={[0.28, 0.36, 6, 16]} />
          <meshStandardMaterial color="#ea580c" roughness={0.72} />
        </mesh>
        <mesh position={[0, 0.82, 0]}>
          <sphereGeometry args={[0.24, 24, 16]} />
          <meshStandardMaterial color="#e0ad82" roughness={0.72} />
        </mesh>
        {/* A nose, so you can tell which way is front (-Z, like the game's heroes). */}
        <mesh position={[0, 0.82, -0.24]}>
          <sphereGeometry args={[0.05, 10, 8]} />
          <meshStandardMaterial color="#c2410c" />
        </mesh>
        {parented && arm}
      </group>
      {!parented && arm}
      <OrbitControls target={[0, 1, 0]} enablePan={false} minDistance={1.5} maxDistance={8} />
    </>
  );
}
