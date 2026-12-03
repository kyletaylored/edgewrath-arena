/**
 * Look-development layer: image-based lighting, post effects and cheap glow
 * sprites. Everything here scales with the active graphics tier from
 * quality.ts, so Potato stays light enough for older phones.
 *
 * - <SceneEnvironment /> renders a procedural studio once into an environment
 *   map, so metal and lacquered surfaces pick up real reflections. No HDR
 *   download is needed; the "studio" is a handful of glowing panels.
 * - <PostEffects /> owns the EffectComposer: ambient occlusion, bloom,
 *   vignette and ACES tone mapping (the composer turns the renderer's own tone
 *   mapping off, so it must be re-applied as the last effect).
 * - <FlameGlow /> is an additive billboard halo for torches and braziers that
 *   reads as glow even when bloom is off.
 */

import { Billboard, Environment, Lightformer } from '@react-three/drei';
import {
    Bloom,
    EffectComposer,
    N8AO,
    ToneMapping,
    Vignette,
} from '@react-three/postprocessing';
import React, { useMemo } from 'react';
import * as THREE from 'three';
import { useQuality } from './quality';

/** postprocessing's ToneMappingMode.ACES_FILMIC, matching the renderer's ACES setup. */
const ACES_FILMIC = 6;

/** Environment-map cube size per tier. It renders once, so this only costs memory. */
const ENV_RESOLUTION = { potato: 32, balanced: 64, high: 128 } as const;

export function SceneEnvironment() {
    const { preset } = useQuality();
    return (
        <Environment
            // Remount so a tier change rebuilds the cube map at the new size.
            key={preset.tier}
            frames={1}
            resolution={ENV_RESOLUTION[preset.tier]}
            environmentIntensity={0.85}>
            {/* Warm key panel, roughly where the sun sits. */}
            <Lightformer
                form="rect"
                color="#ffd9a3"
                intensity={4}
                position={[8, 10, 6]}
                scale={[12, 8, 1]}
                target={[0, 0, 0]}
            />
            {/* Cool rim from behind so silhouettes separate from the warm floor. */}
            <Lightformer
                form="rect"
                color="#9db8ff"
                intensity={2.2}
                position={[-10, 5, -8]}
                scale={[10, 6, 1]}
                target={[0, 0, 0]}
            />
            {/* Ember ring low on the horizon, echoing the braziers. */}
            <Lightformer
                form="ring"
                color="#ff9a4d"
                intensity={2.5}
                position={[0, 3, -12]}
                scale={5}
                target={[0, 0, 0]}
            />
            {/* Sandstone bounce from below. */}
            <Lightformer
                form="rect"
                color="#a0703f"
                intensity={0.8}
                position={[0, -4, 0]}
                rotation-x={Math.PI / 2}
                scale={[40, 40, 1]}
            />
        </Environment>
    );
}

export function PostEffects() {
    const { preset } = useQuality();
    if (!preset.bloom) return null;
    const high = preset.tier === 'high';
    return (
        // Keyed so a tier change rebuilds the composer's render targets.
        <EffectComposer
            key={`${preset.tier}-${preset.multisampling}`}
            multisampling={preset.multisampling}>
            <N8AO
                quality={high ? 'medium' : 'performance'}
                halfRes={!high}
                aoRadius={1.4}
                distanceFalloff={0.6}
                intensity={high ? 2.4 : 2}
                color="#2a1608"
            />
            <Bloom
                luminanceThreshold={1.15}
                luminanceSmoothing={0.85}
                intensity={0.42}
                mipmapBlur
            />
            <Vignette offset={0.32} darkness={0.55} />
            <ToneMapping mode={ACES_FILMIC} />
        </EffectComposer>
    );
}

let glowTexture: THREE.CanvasTexture | null = null;

/** Shared soft radial gradient used by every FlameGlow. */
function getGlowTexture(): THREE.CanvasTexture {
    if (glowTexture) return glowTexture;
    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.25, 'rgba(255,255,255,0.45)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    glowTexture = new THREE.CanvasTexture(canvas);
    glowTexture.colorSpace = THREE.SRGBColorSpace;
    return glowTexture;
}

/** Additive halo plus a warm light pool on the ground beneath it. */
export function FlameGlow({
    position = [0, 0, 0],
    groundY = 0,
    color = '#ff9933',
    size = 2.4,
    poolSize = 5,
}: {
    position?: [number, number, number];
    /** Ground height relative to the glow's parent group. */
    groundY?: number;
    color?: string;
    size?: number;
    poolSize?: number;
}) {
    const texture = getGlowTexture();
    const material = useMemo(
        () =>
            new THREE.MeshBasicMaterial({
                map: texture,
                color,
                transparent: true,
                depthWrite: false,
                blending: THREE.AdditiveBlending,
                toneMapped: false,
                fog: false,
            }),
        [texture, color],
    );
    const poolMaterial = useMemo(() => {
        const m = material.clone();
        m.opacity = 0.35;
        m.toneMapped = true;
        return m;
    }, [material]);

    return (
        <>
            <Billboard position={position}>
                <mesh material={material} renderOrder={10}>
                    <planeGeometry args={[size, size]} />
                </mesh>
            </Billboard>
            <mesh
                material={poolMaterial}
                position={[position[0], groundY + 0.03, position[2]]}
                rotation-x={-Math.PI / 2}
                renderOrder={9}>
                <planeGeometry args={[poolSize, poolSize]} />
            </mesh>
        </>
    );
}