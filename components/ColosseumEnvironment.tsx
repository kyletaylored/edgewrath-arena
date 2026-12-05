import { useFrame } from '@react-three/fiber';
import { CuboidCollider, RigidBody } from '@react-three/rapier';
import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { getConfig } from '../constants';
import { FlameGlow } from '../lookdev';
import { createSeededRandom } from '../utils';

/** Procedural canvas texture helper for weathered sandstone cobblestone arena. */
function createArenaFloorTexture(arenaR: number): THREE.CanvasTexture {
    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const rng = createSeededRandom(2026);

    // Warm golden sandstone base
    ctx.fillStyle = '#c9a675';
    ctx.fillRect(0, 0, size, size);

    // Subtle sand grain speckles
    for (let i = 0; i < 9000; i++) {
        const x = rng() * size;
        const y = rng() * size;
        const s = 1 + rng() * 2.5;
        const r = rng();
        ctx.fillStyle = r < 0.35 ? '#b38e5c' : r < 0.7 ? '#d9ba8c' : '#9c7849';
        ctx.fillRect(x, y, s, s);
    }

    // Flagstone masonry blocks
    const rows = 8;
    const cols = 8;
    const rh = size / rows;
    const rw = size / cols;
    ctx.strokeStyle = '#7c5d3a';
    ctx.lineWidth = 4;
    for (let r = 0; r <= rows; r++) {
        ctx.beginPath();
        ctx.moveTo(0, r * rh);
        ctx.lineTo(size, r * rh);
        ctx.stroke();
    }
    for (let r = 0; r < rows; r++) {
        const offset = (r % 2) * (rw / 2);
        for (let c = 0; c <= cols + 1; c++) {
            const x = c * rw - offset;
            ctx.beginPath();
            ctx.moveTo(x, r * rh);
            ctx.lineTo(x, (r + 1) * rh);
            ctx.stroke();
        }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    // Keep the flagstones about the same size whatever the arena radius.
    const tiles = Math.round((arenaR + 2.5) * 0.27);
    tex.repeat.set(tiles, tiles);
    return tex;
}

/** Flickering colosseum fire brazier with warm point light. */
function ArenaBrazier({
    position,
    phase,
}: {
    position: [number, number, number];
    phase: number;
    [key: string]: any;
}) {
    const lightRef = useRef<THREE.PointLight>(null);
    const flameRef = useRef<THREE.Mesh>(null);

    useFrame(({ clock }) => {
        const t = clock.getElapsedTime() + phase;
        if (lightRef.current) {
            lightRef.current.intensity = 18 + Math.sin(t * 15) * 4 + Math.sin(t * 27) * 2;
        }
        if (flameRef.current) {
            const s = 0.88 + Math.sin(t * 14) * 0.16;
            flameRef.current.scale.set(s, 1 + Math.sin(t * 19) * 0.22, s);
        }
    });

    return (
        <group position={position}>
            {/* Stone Pedestal */}
            <mesh position={[0, 0.7, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[0.45, 0.58, 1.4, 8]} />
                <meshStandardMaterial color="#8c7355" roughness={0.85} />
            </mesh>
            {/* Iron Bowl */}
            <mesh position={[0, 1.5, 0]} castShadow>
                <cylinderGeometry args={[0.58, 0.35, 0.35, 8]} />
                <meshStandardMaterial color="#334155" metalness={0.7} roughness={0.4} />
            </mesh>
            {/* Glowing Flame */}
            <mesh ref={flameRef} position={[0, 1.9, 0]}>
                <dodecahedronGeometry args={[0.35, 0]} />
                <meshStandardMaterial
                    color="#fb923c"
                    emissive="#f97316"
                    emissiveIntensity={2.0}
                />
            </mesh>
            <pointLight
                ref={lightRef}
                position={[0, 2.35, 0]}
                color="#ff9933"
                intensity={18}
                distance={13}
                decay={1.4}
                castShadow={false}
            />
            <FlameGlow position={[0, 2.0, 0]} groundY={0} size={2.6} poolSize={5.5} />
        </group>
    );
}

/** Atmospheric Haze Wall dissolving outer horizon cleanly into sky color. */
function HazeWall({
    radius = 56,
    height = 24,
    color = '#e3b886',
}: {
    radius?: number;
    height?: number;
    color?: string;
}) {
    const texture = useMemo(() => {
        const c = document.createElement('canvas');
        c.width = 16;
        c.height = 256;
        const ctx = c.getContext('2d')!;
        const gr = ctx.createLinearGradient(0, 256, 0, 0);
        const col = new THREE.Color(color);
        const r = Math.round(col.r * 255);
        const g = Math.round(col.g * 255);
        const b = Math.round(col.b * 255);
        gr.addColorStop(0, `rgba(${r}, ${g}, ${b}, 1)`);
        gr.addColorStop(0.55, `rgba(${r}, ${g}, ${b}, 0.25)`);
        gr.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
        ctx.fillStyle = gr;
        ctx.fillRect(0, 0, 16, 256);
        return new THREE.CanvasTexture(c);
    }, [color]);

    return (
        <mesh position={[0, height * 0.35, 0]}>
            <cylinderGeometry args={[radius, radius, height, 36, 1, true]} />
            <meshBasicMaterial
                map={texture}
                transparent
                side={THREE.DoubleSide}
                fog={false}
                depthWrite={false}
            />
        </mesh>
    );
}

/** Sunlit Golden-Hour Fantasy Colosseum with procedural floor, pillars, banners, braziers & solid boundaries. */
export const ColosseumEnvironment = React.memo(function ColosseumEnvironment() {
    const arenaR = getConfig('arenaRadius');
    const skyColor = getConfig('backgroundColor');
    const floorTex = useMemo(() => createArenaFloorTexture(arenaR), [arenaR]);
    // The canyon rim and horizon haze sit a fixed distance outside the walls.
    const rimOuterR = arenaR + 44;
    const hazeR = arenaR + 38;

    // Surrounding undulating desert/mountain canyon rim outside the colosseum walls
    const outerTerrainGeo = useMemo(() => {
        const geom = new THREE.RingGeometry(arenaR + 2.5, rimOuterR, 48, 10);
        geom.rotateX(-Math.PI / 2);
        const pos = geom.attributes.position;
        const rng = createSeededRandom(9001);
        for (let i = 0; i < pos.count; i++) {
            const x = pos.getX(i);
            const z = pos.getZ(i);
            const d = Math.hypot(x, z);
            const t = Math.max(0, (d - (arenaR + 3)) / 36);
            const hill =
                Math.sin(x * 0.14) * Math.cos(z * 0.14) * 3.8 * t +
                (rng() - 0.5) * 0.6 * t +
                t * 2.2;
            pos.setY(i, hill - 0.5);
        }
        geom.computeVertexNormals();
        return geom;
    }, [arenaR, rimOuterR]);

    const wallSegments = useMemo(() => {
        // About one wall segment every 11 m of wall, so pillars and banners stay evenly spaced.
        const count = Math.max(16, Math.round(arenaR * 0.55));
        const segLen = (2 * Math.PI * (arenaR + 0.6)) / count;
        const bannerColors = ['#dc2626', '#2563eb', '#d97706', '#7c3aed'];
        return Array.from({ length: count }, (_, i) => {
            const angle = (i / count) * Math.PI * 2;
            const x = Math.sin(angle) * (arenaR + 0.7);
            const z = Math.cos(angle) * (arenaR + 0.7);
            // Cut away tall front (south/+Z) arches & stands so camera view of the player is never blocked
            const isFrontCutaway = Math.cos(angle) > 0.22;
            return {
                i,
                angle,
                x,
                z,
                segLen,
                bannerColor: bannerColors[i % bannerColors.length],
                hasBrazier: i % 3 === 0 && !isFrontCutaway,
                isFrontCutaway,
            };
        });
    }, [arenaR]);

    // Ambient floating golden dust motes
    const dustRef = useRef<THREE.InstancedMesh>(null);
    const dustSeeds = useMemo(() => {
        const rng = createSeededRandom(777);
        return Array.from({ length: 64 }, () => ({
            x: (rng() - 0.5) * arenaR * 2,
            y: 0.8 + rng() * 6.5,
            z: (rng() - 0.5) * arenaR * 2,
            speed: 0.4 + rng() * 0.8,
            phase: rng() * Math.PI * 2,
        }));
    }, [arenaR]);

    const dummyObj = useMemo(() => new THREE.Object3D(), []);

    useFrame(({ clock }) => {
        const mesh = dustRef.current;
        if (!mesh) return;
        const t = clock.getElapsedTime();
        for (let i = 0; i < dustSeeds.length; i++) {
            const d = dustSeeds[i];
            dummyObj.position.set(
                d.x + Math.sin(t * d.speed + d.phase) * 0.7,
                d.y + Math.cos(t * d.speed * 0.8 + d.phase) * 0.45,
                d.z + Math.cos(t * d.speed + d.phase) * 0.7,
            );
            const s = 0.06 + Math.sin(t * 2 + d.phase) * 0.025;
            dummyObj.scale.set(s, s, s);
            dummyObj.updateMatrix();
            mesh.setMatrixAt(i, dummyObj.matrix);
        }
        mesh.instanceMatrix.needsUpdate = true;
    });

    return (
        <group>
            {/* Solid Thick Physics Floor & Textured Sandstone Colosseum Deck */}
            <RigidBody type="fixed" friction={1} colliders={false}>
                <CuboidCollider args={[arenaR + 6, 1, arenaR + 6]} position={[0, -1, 0]} />
                <mesh position={[0, -0.5, 0]} receiveShadow>
                    <cylinderGeometry args={[arenaR + 2.5, arenaR + 3.2, 1, 56]} />
                    <meshStandardMaterial
                        map={floorTex}
                        roughness={0.88}
                        metalness={0.05}
                    />
                </mesh>
            </RigidBody>

            {/* Central Arena Golden Medallion & Combat Ring Markings */}
            <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
                <ringGeometry args={[3.4, 3.85, 36]} />
                <meshStandardMaterial
                    color="#d97706"
                    emissive="#b45309"
                    emissiveIntensity={0.25}
                    roughness={0.6}
                />
            </mesh>
            <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
                <ringGeometry args={[arenaR - 1.2, arenaR - 0.85, 72]} />
                <meshStandardMaterial color="#92400e" roughness={0.8} />
            </mesh>

            {/* Outer Undulating Canyon Terrain */}
            <mesh geometry={outerTerrainGeo} receiveShadow>
                <meshStandardMaterial color="#b08354" roughness={0.95} flatShading />
            </mesh>

            {/* Colosseum Perimeter Walls, Pillars, Arches, Banners & Physics Colliders */}
            {wallSegments.map((seg) => (
                <group key={seg.i}>
                    <RigidBody
                        type="fixed"
                        position={[seg.x, 0, seg.z]}
                        rotation={[0, seg.angle, 0]}
                        colliders={false}>
                        {/* Solid barrier collider preventing any fall-off */}
                        <CuboidCollider
                            args={[seg.segLen * 0.55, 4, 0.85]}
                            position={[0, 2, 0]}
                        />
                        {seg.isFrontCutaway ? (
                            /* Sleek low stone rim along the camera-facing front edge so the player is always visible */
                            <mesh position={[0, 0.35, 0.35]} receiveShadow>
                                <boxGeometry args={[seg.segLen * 1.04, 0.7, 1.0]} />
                                <meshStandardMaterial color="#9a7d5e" roughness={0.88} />
                            </mesh>
                        ) : (
                            <>
                                {/* Low Arena Parapet Wall */}
                                <mesh position={[0, 1.15, 0.3]} castShadow receiveShadow>
                                    <boxGeometry args={[seg.segLen * 1.04, 2.3, 1.2]} />
                                    <meshStandardMaterial color="#9a7d5e" roughness={0.88} />
                                </mesh>
                                {/* Tiered Spectator Steps Behind Wall */}
                                <mesh position={[0, 2.5, 2.1]} castShadow receiveShadow>
                                    <boxGeometry args={[seg.segLen * 1.16, 1.4, 2.4]} />
                                    <meshStandardMaterial color="#82674c" roughness={0.9} />
                                </mesh>
                                <mesh position={[0, 4.1, 4.1]} castShadow receiveShadow>
                                    <boxGeometry args={[seg.segLen * 1.28, 1.8, 2.4]} />
                                    <meshStandardMaterial color="#6e5740" roughness={0.92} />
                                </mesh>
                                {/* Tall Colosseum Column */}
                                <mesh
                                    position={[seg.segLen * 0.5, 4.2, 0.6]}
                                    castShadow
                                    receiveShadow>
                                    <cylinderGeometry args={[0.52, 0.62, 8.4, 8]} />
                                    <meshStandardMaterial color="#b89b78" roughness={0.85} />
                                </mesh>
                                {/* Upper Arch Beam */}
                                <mesh position={[0, 8.1, 0.6]} castShadow>
                                    <boxGeometry args={[seg.segLen * 1.1, 0.9, 1.0]} />
                                    <meshStandardMaterial color="#a68967" roughness={0.86} />
                                </mesh>
                                {/* Colorful Hanging Tournament Banner */}
                                <mesh position={[0, 5.5, -0.05]} castShadow>
                                    <boxGeometry args={[1.35, 3.2, 0.08]} />
                                    <meshStandardMaterial
                                        color={seg.bannerColor}
                                        roughness={0.75}
                                    />
                                </mesh>
                                <mesh position={[0, 5.6, -0.1]}>
                                    <octahedronGeometry args={[0.32, 0]} />
                                    <meshStandardMaterial
                                        color="#fbbf24"
                                        metalness={0.8}
                                        roughness={0.25}
                                    />
                                </mesh>
                            </>
                        )}
                    </RigidBody>

                    {/* Alternating Flickering Fire Braziers inside the rim */}
                    {seg.hasBrazier && (
                        <ArenaBrazier
                            position={[
                                Math.sin(seg.angle) * (arenaR - 0.8),
                                0,
                                Math.cos(seg.angle) * (arenaR - 0.8),
                            ]}
                            phase={seg.i * 1.3}
                        />
                    )}
                </group>
            ))}

            {/* Drifting Sunlit Dust Motes */}
            <instancedMesh ref={dustRef} args={[undefined, undefined, dustSeeds.length]}>
                <dodecahedronGeometry args={[1, 0]} />
                <meshBasicMaterial color="#fef3c7" transparent opacity={0.55} />
            </instancedMesh>

            {/* Atmospheric Horizon Haze Wall */}
            <HazeWall radius={hazeR} height={24} color={skyColor} />
        </group>
    );
});