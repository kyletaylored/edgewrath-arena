/**
 * A themed fire for the themed arenas: a flickering flame, one real point light and a FlameGlow halo and pool.
 * Each arena places four, where the colosseum has its four braziers, so the scene keeps the same number of
 * lights (and the same shaders) whichever arena is showing. The stand under the flame comes in as children.
 */

import {useFrame} from '@react-three/fiber';
import React, {useRef} from 'react';
import * as THREE from 'three';
import {FlameGlow} from './lookdev';

export function ThemeFire({
  position,
  phase,
  flameY,
  flame,
  glow,
  light,
  intensity = 18,
  children,
}: {
  position: [number, number, number];
  phase: number;
  /** Height of the flame above the stand's base. */
  flameY: number;
  flame: string;
  glow: string;
  light: string;
  intensity?: number;
  children?: React.ReactNode;
}) {
  const lightRef = useRef<THREE.PointLight>(null);
  const flameRef = useRef<THREE.Mesh>(null);

  useFrame(({clock}) => {
    const t = clock.getElapsedTime() + phase;
    if (lightRef.current) lightRef.current.intensity = intensity + Math.sin(t * 15) * intensity * 0.22 + Math.sin(t * 27) * intensity * 0.1;
    if (flameRef.current) {
      const s = 0.88 + Math.sin(t * 14) * 0.16;
      flameRef.current.scale.set(s, 1 + Math.sin(t * 19) * 0.22, s);
    }
  });

  return (
    <group position={position}>
      {children}
      <mesh ref={flameRef} position={[0, flameY, 0]}>
        <dodecahedronGeometry args={[0.35, 0]} />
        <meshStandardMaterial color={flame} emissive={glow} emissiveIntensity={2.0} />
      </mesh>
      <pointLight ref={lightRef} position={[0, flameY + 0.45, 0]} color={light} intensity={intensity} distance={13} decay={1.4} castShadow={false} />
      <FlameGlow position={[0, flameY + 0.1, 0]} groundY={0} color={light} size={2.6} poolSize={5.5} />
    </group>
  );
}

/** Where the four fires go: just inside the wall at the segments the colosseum puts its braziers on. */
export function firePositions(segments: {angle: number; hasBrazier: boolean}[], arenaR: number): [number, number, number][] {
  return segments
    .filter((s) => s.hasBrazier)
    .map((s) => [Math.sin(s.angle) * (arenaR - 0.8), 0, Math.cos(s.angle) * (arenaR - 0.8)]);
}
