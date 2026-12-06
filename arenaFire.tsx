/**
 * A themed fire for the themed arenas: a particle flame (fireFxView.tsx, frost-blue in the frost arena) and one real point light.
 * Each arena places four, where the colosseum has its four braziers, so the scene keeps the same number of
 * lights (and the same shaders) whichever arena is showing. The stand under the flame comes in as children.
 */

import {useFrame} from '@react-three/fiber';
import React, {useRef} from 'react';
import * as THREE from 'three';
import {FireFlame} from './fireFxView';

export function ThemeFire({
  position,
  phase,
  flameY,
  light,
  frost = false,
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
  /** Burns in the frost palette (white to cyan to blue). */
  frost?: boolean;
  intensity?: number;
  children?: React.ReactNode;
}) {
  const lightRef = useRef<THREE.PointLight>(null);

  useFrame(({clock}) => {
    const t = clock.getElapsedTime() + phase;
    if (lightRef.current) lightRef.current.intensity = intensity + Math.sin(t * 15) * intensity * 0.22 + Math.sin(t * 27) * intensity * 0.1;
  });

  return (
    <group position={position}>
      {children}
      <FireFlame position={[0, flameY - 0.25, 0]} size={0.95} frost={frost} />
      <pointLight ref={lightRef} position={[0, flameY + 0.45, 0]} color={light} intensity={intensity} distance={13} decay={1.4} castShadow={false} />
    </group>
  );
}

/** Where the four fires go: just inside the wall at the segments the colosseum puts its braziers on. */
export function firePositions(segments: {angle: number; hasBrazier: boolean}[], arenaR: number): [number, number, number][] {
  return segments
    .filter((s) => s.hasBrazier)
    .map((s) => [Math.sin(s.angle) * (arenaR - 0.8), 0, Math.cos(s.angle) * (arenaR - 0.8)]);
}
