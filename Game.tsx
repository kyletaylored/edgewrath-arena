import { Html } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import {
    CapsuleCollider,
    Physics,
    type RapierRigidBody,
    RigidBody,
} from '@react-three/rapier';
import type { MutableRefObject } from 'react';
import React, {
    Component,
    Suspense,
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
} from 'react';
import * as THREE from 'three';
import {
    DragonBossMesh3D,
    GoblinMesh3D,
    HeroCharacter3D,
    SkeletonMesh3D,
    SquireAllyMesh3D,
} from './components/ArenaModels';
import { ColosseumEnvironment } from './components/ColosseumEnvironment';
import {
    approach,
    shapeStick,
    type TouchState,
} from './components/TouchControls';
import {
    ARENA_STAGES,
    ARMORS,
    HERO_CLASSES,
    TOTAL_LEVELS,
    WEAPONS,
    getConfig,
} from './constants';
import { type InputSnapshot, useInput } from './input';
import { CrowdRenderer, type CrowdHandle, isCrowdKind, SpatialGrid } from './crowd';
import { PostEffects, SceneEnvironment } from './lookdev';
import { QualityMonitor, useQuality } from './quality';
import {
    type HeroClassId,
    type HeroLoadout,
    type LiveHudSnapshot,
    type WeaponId,
} from './types';
import { isBodyAlive, toVec3 } from './utils';
import { gameAudio, type GameState } from './utils/helper';

// ============================================================================
// Module-scope allocation-free scratch variables for useFrame
// ============================================================================
const _moveDir = new THREE.Vector3();
const _camDesired = new THREE.Vector3();
const _camLookAt = new THREE.Vector3();
const _sunFocus = new THREE.Vector3();
const _sunForward = new THREE.Vector3();
const _dummyObj = new THREE.Object3D();
const _tmpColor = new THREE.Color();
/** Neighbour lookup for enemy separation, rebuilt every frame. */
const _enemyGrid = new SpatialGrid(2.5);

const PLAYER_SPAWN_POS: [number, number, number] = [0, 0, 8];
const SUN_FOCUS_DISTANCE = 10;
const SUN_OFFSET: readonly [number, number, number] = [14, 26, 16];
const SUN_SHADOW_EXTENT = 26;
const MAX_PROJ = 200;
const MAX_BEES = 48;
const MAX_PARTICLES = 320;
const MAX_RINGS = 10;

// ============================================================================
// Internal Runtime Interfaces
// ============================================================================
type EnemyKind = 'skeleton' | 'goblin' | 'brute' | 'rival' | 'dragon';

interface EnemyDescriptor {
    id: string;
    kind: EnemyKind;
    name: string;
    maxHp: number;
    seed: number;
    classId?: HeroClassId;
    leftWeapon?: WeaponId;
    rightWeapon?: WeaponId;
}

interface EnemyRuntime {
    id: string;
    kind: EnemyKind;
    name: string;
    x: number;
    z: number;
    vx: number;
    vz: number;
    rotY: number;
    hp: number;
    maxHp: number;
    radius: number;
    speed: number;
    attackCd: number;
    telegraphTimer: number;
    telegraphMax: number;
    telegraphX: number;
    telegraphZ: number;
    telegraphRadius: number;
    telegraphKind: 'slam' | 'breath' | 'ranged';
    hitFlash: number;
    stunTimer: number;
    goldValue: number;
    scoreValue: number;
    leftWeapon?: WeaponId;
    rightWeapon?: WeaponId;
    alive: boolean;
}

interface ProjectileRuntime {
    active: boolean;
    fromPlayer: boolean;
    x: number;
    y: number;
    z: number;
    vx: number;
    vz: number;
    radius: number;
    damage: number;
    knockback: number;
    life: number;
    color: string;
    scale: number;
    beeChance: number;
    pierce: boolean;
    explosive: boolean;
}

interface BeeRuntime {
    active: boolean;
    x: number;
    y: number;
    z: number;
    vx: number;
    vz: number;
    damage: number;
    life: number;
    phase: number;
}

interface ParticleRuntime {
    active: boolean;
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    life: number;
    maxLife: number;
    size: number;
    color: string;
}

interface RingRuntime {
    active: boolean;
    x: number;
    z: number;
    radius: number;
    maxRadius: number;
    life: number;
    maxLife: number;
    color: string;
    isDanger: boolean;
}

interface SceneProps {
    gameState: GameState;
    setGameState: React.Dispatch<React.SetStateAction<GameState>>;
    inputRef: MutableRefObject<InputSnapshot>;
    touchRef: MutableRefObject<TouchState>;
    exitChat: (payload: Record<string, unknown>) => Promise<void>;
    gameStateRef: MutableRefObject<GameState>;
    loadout: HeroLoadout;
    onAddGold: (amount: number) => void;
    onHudUpdate: (snapshot: LiveHudSnapshot) => void;
    isPaused: boolean;
    onTogglePause: () => void;
    assistOnRef: MutableRefObject<boolean>;
}

/** Computes aggregate hero stats from class + silly armor + upgrades. */
function computeHeroStats(loadout: HeroLoadout) {
    const cls = HERO_CLASSES[loadout.classId];
    const baseHealthScale = getConfig('playerBaseHealth') / 140;
    let maxHp = Math.round(cls.baseHp * baseHealthScale);
    let defense = cls.defenseBonus;
    let speedMult = cls.speedMult;
    let damageMult = cls.damageMult;
    let specialRecharge = 1.0;
    let hpRegen = 0;

    for (const armorId of loadout.ownedArmor) {
        const a = ARMORS[armorId];
        if (!a) continue;
        maxHp += a.hpBonus;
        defense += a.defenseBonus;
        speedMult += a.speedBonus;
        damageMult += a.damageBonus;
        specialRecharge += a.specialRechargeBonus;
        if (armorId === 'arch_bathrobe') hpRegen += 2.6;
    }

    const hasBeesEverywhere = loadout.ownedUpgrades.includes('bees_everywhere');
    const hasHyperWrath = loadout.ownedUpgrades.includes('hyper_wrath');
    const hasSquireUpgrade = loadout.ownedUpgrades.includes('squire_upgrade');

    return {
        cls,
        maxHp,
        defense: Math.min(0.65, defense),
        speed: getConfig('playerMoveSpeed') * speedMult,
        damageMult,
        critChance: cls.critChance,
        attackSpeedMult: cls.attackSpeedMult,
        specialCooldown:
            (getConfig('specialCooldownSec') / specialRecharge) *
            (hasHyperWrath ? 0.75 : 1.0),
        specialPowerMult: hasHyperWrath ? 1.5 : 1.0,
        hpRegen,
        hasBeesEverywhere,
        hasSquireUpgrade,
        extraBeeChance:
            (loadout.classId === 'wizard' ? 0.25 : 0) +
            (loadout.ownedArmor.includes('tinfoil_crown') ? 0.2 : 0),
    };
}

/** Enemy visual wrapper whose transform is driven imperatively via ref map. */
const EnemyVisual = React.memo(function EnemyVisual({
    desc,
    registerRef,
    showLabel,
    hpRatio,
}: {
    desc: EnemyDescriptor;
    registerRef: (id: string, group: THREE.Group | null) => void;
    showLabel: boolean;
    hpRatio: number;
    [key: string]: any;
}) {
    const rivalAnimRef = useRef({
        leftSwing: 0,
        rightSwing: 0,
        wrath: 0.4,
        shieldTime: 0,
        hitFlash: 0,
    });

    const setRef = useCallback(
        (node: THREE.Group | null) => {
            registerRef(desc.id, node);
        },
        [desc.id, registerRef],
    );

    return (
        <group ref={setRef}>
            {desc.kind === 'skeleton' && <SkeletonMesh3D seed={desc.seed} />}
            {desc.kind === 'goblin' && <GoblinMesh3D brute={false} seed={desc.seed} />}
            {desc.kind === 'brute' && <GoblinMesh3D brute={true} seed={desc.seed} />}
            {desc.kind === 'rival' && (
                <group scale={[1.18, 1.18, 1.18]}>
                    <HeroCharacter3D
                        classId={desc.classId ?? 'barbarian'}
                        leftWeapon={desc.leftWeapon ?? 'battle_axe'}
                        rightWeapon={desc.rightWeapon ?? 'flintlock'}
                        ownedArmor={[]}
                        animRef={rivalAnimRef}
                        isMoving={true}
                    />
                </group>
            )}
            {desc.kind === 'dragon' && <DragonBossMesh3D />}

            {/* World-Space HP Bar strictly for Rivals & Dragon Boss, gated cleanly with zIndexRange */}
            {showLabel && (desc.kind === 'rival' || desc.kind === 'dragon') && (
                <Html
                    position={[0, desc.kind === 'dragon' ? 4.4 : 2.85, 0]}
                    center
                    zIndexRange={[10, 0]}>
                    <div className="pointer-events-none select-none px-2 py-0.5 rounded bg-stone-950/85 border border-amber-400/70 text-center whitespace-nowrap shadow">
                        <div className="text-[10px] font-bold text-amber-300 leading-tight">
                            {desc.name}
                        </div>
                        <div className="w-24 h-1.5 bg-stone-800 rounded-full overflow-hidden mt-0.5">
                            <div
                                className="h-full bg-red-500 transition-all duration-100"
                                style={{ width: `${Math.max(0, Math.min(100, hpRatio * 100))}%` }}
                            />
                        </div>
                    </div>
                </Html>
            )}
        </group>
    );
});

/** Main 3D Arena Combat Scene. */
function Scene({
    gameState,
    setGameState,
    inputRef,
    touchRef,
    exitChat,
    gameStateRef,
    loadout,
    onAddGold,
    onHudUpdate,
    isPaused,
    onTogglePause,
    assistOnRef,
}: SceneProps) {
    const { camera, size } = useThree();
    const arenaR = getConfig('arenaRadius');
    const stageIdx = Math.max(
        0,
        Math.min(ARENA_STAGES.length - 1, (gameState.level || 1) - 1),
    );
    const stageDef = ARENA_STAGES[stageIdx];
    const heroStats = useMemo(() => computeHeroStats(loadout), [loadout]);

    // Player RigidBody + Visual Group Refs
    const playerBodyRef = useRef<RapierRigidBody>(null);
    const playerGroupRef = useRef<THREE.Group>(null);
    const [playerMoving, setPlayerMoving] = useState(false);

    // Hero animation ref (no React re-renders)
    const heroAnimRef = useRef({
        leftSwing: 0,
        rightSwing: 0,
        wrath: 0,
        shieldTime: 0,
        hitFlash: 0,
    });

    // Ally Companion Ref
    const allyGroupRef = useRef<THREE.Group>(null);
    const allyEnabled =
        stageDef.hasAlly && Boolean(getConfig('enableAllyCompanion'));
    const allyRef = useRef({
        active: allyEnabled,
        x: -3.2,
        z: 8.2,
        rotY: 0,
        hp: heroStats.hasSquireUpgrade ? 190 : 125,
        maxHp: heroStats.hasSquireUpgrade ? 190 : 125,
        attackCd: 0,
        respawnTimer: 0,
    });

    // Discrete React enemy list (updated ONLY on wave spawn or enemy death)
    const [enemyDescs, setEnemyDescs] = useState<EnemyDescriptor[]>([]);
    const [bossHpRatio, setBossHpRatio] = useState(1);
    const enemyGroupsRef = useRef<Map<string, THREE.Group>>(new Map());
    const registerEnemyRef = useCallback(
        (id: string, group: THREE.Group | null) => {
            if (group) {
                enemyGroupsRef.current.set(id, group);
            } else {
                enemyGroupsRef.current.delete(id);
            }
        },
        [],
    );

    // Instanced meshes for Projectiles, 3D Bees, Particles, and Telegraph Rings
    const projMeshRef = useRef<THREE.InstancedMesh>(null);
    const beeMeshRef = useRef<THREE.InstancedMesh>(null);
    const partMeshRef = useRef<THREE.InstancedMesh>(null);
    const ringRefs = useRef<Array<THREE.Mesh | null>>([]);
    const crowdRef = useRef<CrowdHandle>(null);

    // Central Mutable Simulation State (zero React re-renders in useFrame!)
    const simRef = useRef({
        playerPos: new THREE.Vector3(0, 0, 8),
        velX: 0,
        velZ: 0,
        rotY: 0,
        hp: heroStats.maxHp,
        maxHp: heroStats.maxHp,
        wrath: 0,
        leftCd: 0,
        rightCd: 0,
        specialCd: 0,
        invulnTimer: 0.6,
        hitCount: 0,
        shakeTime: 0,
        shakeAmp: 0,
        waveIndex: 0,
        waveTransitionTimer: 0,
        stageDone: false,
        bannerText: `STAGE ${stageDef.level}: ${stageDef.name.toUpperCase()}` as
            | string
            | null,
        bannerTimer: 2.6,
        bannerAccent: '#fbbf24',
        beeAlertCount: 0,
        hudTimer: 0,
        enemies: [] as EnemyRuntime[],
        projectiles: Array.from({ length: MAX_PROJ }, (): ProjectileRuntime => ({
            active: false,
            fromPlayer: true,
            x: 0,
            y: 1,
            z: 0,
            vx: 0,
            vz: 0,
            radius: 0.35,
            damage: 10,
            knockback: 2,
            life: 0,
            color: '#f97316',
            scale: 0.35,
            beeChance: 0,
            pierce: false,
            explosive: false,
        })),
        bees: Array.from({ length: MAX_BEES }, (): BeeRuntime => ({
            active: false,
            x: 0,
            y: 1.2,
            z: 0,
            vx: 0,
            vz: 0,
            damage: 9,
            life: 0,
            phase: 0,
        })),
        particles: Array.from({ length: MAX_PARTICLES }, (): ParticleRuntime => ({
            active: false,
            x: 0,
            y: 1,
            z: 0,
            vx: 0,
            vy: 0,
            vz: 0,
            life: 0,
            maxLife: 0.5,
            size: 0.2,
            color: '#fbbf24',
        })),
        rings: Array.from({ length: MAX_RINGS }, (): RingRuntime => ({
            active: false,
            x: 0,
            z: 0,
            radius: 0.5,
            maxRadius: 4,
            life: 0,
            maxLife: 0.6,
            color: '#ef4444',
            isDanger: false,
        })),
    });

    // Helper: spawn particle burst
    const spawnParticles = useCallback(
        (
            x: number,
            y: number,
            z: number,
            color: string,
            count: number,
            speed = 5,
            size = 0.2,
        ) => {
            const pool = simRef.current.particles;
            let spawned = 0;
            for (let i = 0; i < pool.length && spawned < count; i++) {
                const p = pool[i];
                if (!p.active) {
                    const ang = Math.random() * Math.PI * 2;
                    const sp = speed * (0.4 + Math.random() * 0.8);
                    p.active = true;
                    p.x = x;
                    p.y = y;
                    p.z = z;
                    p.vx = Math.cos(ang) * sp;
                    p.vy = 2.5 + Math.random() * 4.5;
                    p.vz = Math.sin(ang) * sp;
                    p.maxLife = 0.35 + Math.random() * 0.35;
                    p.life = p.maxLife;
                    p.size = size * (0.7 + Math.random() * 0.6);
                    p.color = color;
                    spawned++;
                }
            }
        },
        [],
    );

    // Helper: spawn shockwave / telegraph ring
    const spawnRing = useCallback(
        (
            x: number,
            z: number,
            maxRadius: number,
            color: string,
            duration = 0.45,
            isDanger = false,
        ) => {
            const pool = simRef.current.rings;
            for (let i = 0; i < pool.length; i++) {
                const r = pool[i];
                if (!r.active) {
                    r.active = true;
                    r.x = x;
                    r.z = z;
                    r.radius = isDanger ? maxRadius : 0.4;
                    r.maxRadius = maxRadius;
                    r.maxLife = duration;
                    r.life = duration;
                    r.color = color;
                    r.isDanger = isDanger;
                    return;
                }
            }
        },
        [],
    );

    // Helper: spawn angry buzzing 3D bees!
    const spawnBees = useCallback(
        (x: number, z: number, count: number, damage: number) => {
            const pool = simRef.current.bees;
            let spawned = 0;
            for (let i = 0; i < pool.length && spawned < count; i++) {
                const b = pool[i];
                if (!b.active) {
                    const ang = (spawned / Math.max(1, count)) * Math.PI * 2 + Math.random();
                    b.active = true;
                    b.x = x + Math.cos(ang) * 0.5;
                    b.y = 1.2 + Math.random() * 0.5;
                    b.z = z + Math.sin(ang) * 0.5;
                    b.vx = Math.cos(ang) * 5;
                    b.vz = Math.sin(ang) * 5;
                    b.damage = damage;
                    b.life = 4.2;
                    b.phase = Math.random() * Math.PI * 2;
                    spawned++;
                }
            }
            if (spawned > 0) {
                simRef.current.beeAlertCount += spawned;
                if (simRef.current.bannerTimer <= 0.1) {
                    simRef.current.bannerText = 'BZZZ! FIREBALL TURNED INTO BEES!';
                    simRef.current.bannerAccent = '#facc15';
                    simRef.current.bannerTimer = 1.45;
                }
            }
        },
        [],
    );

    // Helper: spawn projectile
    const spawnProjectile = useCallback(
        (opts: Omit<ProjectileRuntime, 'active'>) => {
            const pool = simRef.current.projectiles;
            for (let i = 0; i < pool.length; i++) {
                if (!pool[i].active) {
                    Object.assign(pool[i], opts, { active: true });
                    return;
                }
            }
        },
        [],
    );

    // Spawn a wave of enemies for the current stage
    const spawnWave = useCallback(
        (waveIdx: number) => {
            const wave = stageDef.waves[waveIdx];
            if (!wave) return;

            const nextRuntime: EnemyRuntime[] = [];
            const nextDescs: EnemyDescriptor[] = [];
            const spawnDist = Math.min(arenaR - 3.0, 12.5);
            let idxCounter = 0;

            const addEnemy = (
                kind: EnemyKind,
                name: string,
                hp: number,
                angle: number,
                dist: number,
                extra?: Partial<EnemyRuntime> & {
                    classId?: HeroClassId;
                    leftWeapon?: WeaponId;
                    rightWeapon?: WeaponId;
                },
            ) => {
                const id = `s${stageDef.level}-w${waveIdx}-${kind}-${idxCounter++}`;
                const x = Math.sin(angle) * dist;
                const z = Math.cos(angle) * dist - 2.5;
                const clampedDist = Math.hypot(x, z);
                const fx =
                    clampedDist > arenaR - 2.2 ? (x / clampedDist) * (arenaR - 2.2) : x;
                const fz =
                    clampedDist > arenaR - 2.2 ? (z / clampedDist) * (arenaR - 2.2) : z;

                nextRuntime.push({
                    id,
                    kind,
                    name,
                    x: fx,
                    z: fz,
                    vx: 0,
                    vz: 0,
                    rotY: 0,
                    hp,
                    maxHp: hp,
                    radius:
                        kind === 'dragon'
                            ? 2.5
                            : kind === 'brute'
                                ? 1.15
                                : kind === 'rival'
                                    ? 0.95
                                    : 0.78,
                    speed:
                        kind === 'goblin'
                            ? 4.4
                            : kind === 'rival'
                                ? 4.2
                                : kind === 'dragon'
                                    ? 3.1
                                    : kind === 'brute'
                                        ? 2.9
                                        : 3.3,
                    attackCd: 1.0 + Math.random() * 0.9,
                    telegraphTimer: 0,
                    telegraphMax: 0.78,
                    telegraphX: fx,
                    telegraphZ: fz,
                    telegraphRadius: 2.3,
                    telegraphKind: 'slam',
                    hitFlash: 0,
                    stunTimer: 0,
                    goldValue:
                        kind === 'dragon'
                            ? 60
                            : kind === 'rival'
                                ? 28
                                : kind === 'brute'
                                    ? 8
                                    : 3,
                    scoreValue:
                        kind === 'dragon'
                            ? 2000
                            : kind === 'rival'
                                ? 650
                                : kind === 'brute'
                                    ? 250
                                    : 110,
                    leftWeapon: extra?.leftWeapon,
                    rightWeapon: extra?.rightWeapon,
                    alive: true,
                });
                nextDescs.push({
                    id,
                    kind,
                    name,
                    maxHp: hp,
                    seed: idxCounter * 1.7,
                    classId: extra?.classId,
                    leftWeapon: extra?.leftWeapon,
                    rightWeapon: extra?.rightWeapon,
                });
            };

            const totalMinions = wave.skeletons + wave.goblins + wave.brutes;
            let mIdx = 0;
            const minionAngle = () => {
                const a =
                    -Math.PI * 0.65 +
                    ((mIdx + 0.5) / Math.max(1, totalMinions)) * Math.PI * 1.3;
                mIdx++;
                return a + Math.PI;
            };

            for (let i = 0; i < wave.skeletons; i++) {
                addEnemy(
                    'skeleton',
                    'Rattlebone Skeleton',
                    78 + stageDef.level * 15,
                    minionAngle(),
                    spawnDist,
                );
            }
            for (let i = 0; i < wave.goblins; i++) {
                addEnemy(
                    'goblin',
                    'Sneaky Goblin',
                    58 + stageDef.level * 12,
                    minionAngle(),
                    spawnDist - 1.2,
                );
            }
            for (let i = 0; i < wave.brutes; i++) {
                addEnemy(
                    'brute',
                    'Goblin Bruiser',
                    165 + stageDef.level * 26,
                    minionAngle(),
                    spawnDist - 2.0,
                );
            }

            if (wave.rival) {
                addEnemy('rival', wave.rival.name, wave.rival.hp, Math.PI, 9.5, {
                    classId: wave.rival.classId,
                    leftWeapon: wave.rival.leftWeapon,
                    rightWeapon: wave.rival.rightWeapon,
                });
            }

            if (wave.boss) {
                addEnemy('dragon', wave.boss.name, wave.boss.hp, Math.PI, 8.5);
            }

            simRef.current.enemies = nextRuntime;
            setEnemyDescs(nextDescs);
            setBossHpRatio(1);

            if (waveIdx > 0) {
                simRef.current.bannerText = `WAVE ${waveIdx + 1} INCOMING!`;
                simRef.current.bannerAccent = '#fb923c';
                simRef.current.bannerTimer = 2.0;
                gameAudio.playPowerupChime();
            }
        },
        [arenaR, stageDef],
    );

    // Initialize stage on mount / stage change
    useEffect(() => {
        const sim = simRef.current;
        sim.hp = heroStats.maxHp;
        sim.maxHp = heroStats.maxHp;
        sim.wrath = 0;
        sim.leftCd = 0;
        sim.rightCd = 0;
        sim.specialCd = 0;
        sim.invulnTimer = 0.7;
        sim.waveIndex = 0;
        sim.stageDone = false;
        sim.bannerText = `STAGE ${stageDef.level}: ${stageDef.name.toUpperCase()}`;
        sim.bannerAccent = '#fbbf24';
        sim.bannerTimer = 2.4;

        // Reset pools
        sim.projectiles.forEach((p) => {
            p.active = false;
        });
        sim.bees.forEach((b) => {
            b.active = false;
        });
        sim.particles.forEach((p) => {
            p.active = false;
        });
        sim.rings.forEach((r) => {
            r.active = false;
        });

        // Reset Ally
        allyRef.current.active = allyEnabled;
        allyRef.current.x = -3.0;
        allyRef.current.z = 8.2;
        allyRef.current.maxHp = heroStats.hasSquireUpgrade ? 190 : 125;
        allyRef.current.hp = allyRef.current.maxHp;
        allyRef.current.respawnTimer = 0;

        spawnWave(0);
    }, [allyEnabled, heroStats.hasSquireUpgrade, heroStats.maxHp, spawnWave, stageDef]);

    // Helper: damage an enemy and handle death / score / gold / wrath
    const damageEnemy = useCallback(
        (
            e: EnemyRuntime,
            rawDamage: number,
            knockX: number,
            knockZ: number,
            knockStrength: number,
            isFromPlayer: boolean,
        ) => {
            if (!e.alive) return;
            const sim = simRef.current;
            let dmg = rawDamage;
            let isCrit = false;
            if (isFromPlayer) {
                const wrathMult =
                    loadout.classId === 'barbarian'
                        ? 1 + sim.wrath * getConfig('wrathDamageBonus')
                        : 1 + sim.wrath * 0.25;
                dmg *= heroStats.damageMult * wrathMult;
                if (Math.random() < heroStats.critChance) {
                    dmg *= 1.6;
                    isCrit = true;
                }
                // Build Wrath on hit
                sim.wrath = Math.min(1, sim.wrath + (loadout.classId === 'barbarian' ? 0.14 : 0.08));
                heroAnimRef.current.wrath = sim.wrath;
                sim.hitCount += 1;
                // Bard passive: every 4th hit heals +4 HP
                if (loadout.classId === 'bard' && sim.hitCount % 4 === 0) {
                    sim.hp = Math.min(sim.maxHp, sim.hp + 4);
                    if (allyRef.current.active && allyRef.current.hp > 0) {
                        allyRef.current.hp = Math.min(
                            allyRef.current.maxHp,
                            allyRef.current.hp + 6,
                        );
                    }
                    spawnRing(sim.playerPos.x, sim.playerPos.z, 2.8, '#f472b6', 0.35, false);
                }
            }

            e.hp -= Math.round(dmg);
            e.hitFlash = 0.14;
            const kbResistance = e.kind === 'dragon' ? 0.12 : e.kind === 'brute' ? 0.45 : 1.0;
            const len = Math.hypot(knockX, knockZ) || 1;
            e.vx += (knockX / len) * knockStrength * kbResistance;
            e.vz += (knockZ / len) * knockStrength * kbResistance;

            spawnParticles(
                e.x,
                e.kind === 'dragon' ? 2.1 : 1.2,
                e.z,
                isCrit ? '#fde047' : '#fb923c',
                isCrit ? 10 : 5,
                isCrit ? 7 : 4.5,
                isCrit ? 0.22 : 0.15,
            );

            if (e.kind === 'dragon' || e.kind === 'rival') {
                setBossHpRatio(Math.max(0, e.hp / e.maxHp));
            }

            if (e.hp <= 0) {
                e.alive = false;
                e.hp = 0;
                const goldGain = Math.round(e.goldValue * getConfig('goldMultiplier'));
                onAddGold(goldGain);
                setGameState((prev) => ({ ...prev, score: prev.score + e.scoreValue }));
                gameAudio.playCoinPickup();
                spawnParticles(e.x, 1.3, e.z, '#fbbf24', 16, 6.5, 0.24);
                if (e.kind === 'dragon' || e.kind === 'rival') {
                    sim.shakeTime = 0.4;
                    sim.shakeAmp = 0.55;
                    gameAudio.playChiptuneExplosion();
                    spawnRing(e.x, e.z, 7.5, '#fbbf24', 0.65, false);
                }
                // Remove dead enemy from React descriptors (crowd enemies aren't React-rendered)
                if (!isCrowdKind(e.kind)) {
                    setEnemyDescs((prev) => prev.filter((item) => item.id !== e.id));
                }
            }
        },
        [heroStats.critChance, heroStats.damageMult, loadout.classId, onAddGold, setGameState, spawnParticles, spawnRing],
    );

    // Helper: find aim direction with soft directional auto-aim
    const computeAimDirection = useCallback(
        (fallbackRotY: number, maxRange: number, usingTouch: boolean) => {
            const sim = simRef.current;
            const fwdX = -Math.sin(fallbackRotY);
            const fwdZ = -Math.cos(fallbackRotY);
            const baseDeg = usingTouch
                ? getConfig('touchAimAssistDegrees')
                : getConfig('aimAssistDegrees');
            const coneDeg = assistOnRef.current ? Math.min(95, baseDeg + 25) : baseDeg;
            const minDot = Math.cos((coneDeg * Math.PI) / 180);

            let bestEnemy: EnemyRuntime | null = null;
            let bestScore = Infinity;

            for (const e of sim.enemies) {
                if (!e.alive) continue;
                const dx = e.x - sim.playerPos.x;
                const dz = e.z - sim.playerPos.z;
                const dist = Math.hypot(dx, dz);
                if (dist > maxRange || dist < 0.05) continue;
                const dot = (dx * fwdX + dz * fwdZ) / dist;
                if (dot >= minDot || dist < 4.5) {
                    const score = dist * (1.35 - Math.max(0, dot) * 0.5);
                    if (score < bestScore) {
                        bestScore = score;
                        bestEnemy = e;
                    }
                }
            }

            if (bestEnemy) {
                const dx = bestEnemy.x - sim.playerPos.x;
                const dz = bestEnemy.z - sim.playerPos.z;
                const len = Math.hypot(dx, dz) || 1;
                return {
                    dirX: dx / len,
                    dirZ: dz / len,
                    rotY: Math.atan2(dx, dz) + Math.PI,
                };
            }
            return { dirX: fwdX, dirZ: fwdZ, rotY: fallbackRotY };
        },
        [assistOnRef],
    );

    // Helper: perform a Left or Right hand weapon attack
    const fireHandWeapon = useCallback(
        (hand: 'left' | 'right', weaponId: WeaponId, usingTouch: boolean) => {
            const sim = simRef.current;
            const w = WEAPONS[weaponId];
            const aim = computeAimDirection(sim.rotY, Math.max(w.range + 4, 15), usingTouch);
            sim.rotY = aim.rotY;

            if (hand === 'left') {
                heroAnimRef.current.leftSwing = 1.0;
                sim.leftCd = w.cooldown / heroStats.attackSpeedMult;
            } else {
                heroAnimRef.current.rightSwing = 1.0;
                sim.rightCd = w.cooldown / heroStats.attackSpeedMult;
            }

            // Play authentic weapon SFX
            if (weaponId === 'flintlock' || weaponId === 'dragon_handcannon') {
                gameAudio.playGunshotBlast();
                sim.shakeTime = Math.max(sim.shakeTime, 0.1);
                sim.shakeAmp = Math.max(
                    sim.shakeAmp,
                    weaponId === 'dragon_handcannon' ? 0.35 : 0.14,
                );
            } else if (w.kind === 'magic') {
                gameAudio.playArcadeLaser();
            } else if (weaponId === 'sun_mace' || weaponId === 'chi_glove') {
                gameAudio.playMeleePunch();
            } else {
                gameAudio.playSwordClash();
            }

            const handOffset = hand === 'left' ? -0.45 : 0.45;
            const sideX = Math.cos(aim.rotY) * handOffset;
            const sideZ = -Math.sin(aim.rotY) * handOffset;
            const originX = sim.playerPos.x + sideX + aim.dirX * 0.7;
            const originZ = sim.playerPos.z + sideZ + aim.dirZ * 0.7;

            if (w.kind === 'melee') {
                // Sweeping melee cleave arc + Monk chi bonus knockback
                spawnRing(
                    sim.playerPos.x + aim.dirX * 1.1,
                    sim.playerPos.z + aim.dirZ * 1.1,
                    w.range * 0.72,
                    w.accentColor,
                    0.22,
                    false,
                );
                spawnParticles(originX, 1.1, originZ, w.accentColor, 6, 4.5, 0.16);
                const kbMult = loadout.classId === 'monk' ? 1.45 : 1.0;
                for (const e of sim.enemies) {
                    if (!e.alive) continue;
                    const dx = e.x - sim.playerPos.x;
                    const dz = e.z - sim.playerPos.z;
                    const dist = Math.hypot(dx, dz);
                    if (dist <= w.range + e.radius) {
                        const dot = dist > 0.01 ? (dx * aim.dirX + dz * aim.dirZ) / dist : 1;
                        if (dot > -0.15 || dist < 1.8) {
                            damageEnemy(e, w.damage, dx, dz, w.knockback * kbMult, true);
                        }
                    }
                }
                // Monk Chi Glove also throws a short chi wave!
                if (weaponId === 'chi_glove') {
                    spawnProjectile({
                        fromPlayer: true,
                        x: originX,
                        y: 1.1,
                        z: originZ,
                        vx: aim.dirX * 16,
                        vz: aim.dirZ * 16,
                        radius: 0.48,
                        damage: w.damage * 0.65,
                        knockback: 7,
                        life: 0.42,
                        color: '#fb923c',
                        scale: 0.42,
                        beeChance: heroStats.hasBeesEverywhere ? 0.45 : 0,
                        pierce: true,
                        explosive: false,
                    });
                }
            } else {
                // Ranged or Magic Projectile (Staff Fireballs, Flintlock Bullets, Lute Waves, Pocket Cannon!)
                let beeChance = w.beeChance;
                if (w.id === 'magic_staff') {
                    beeChance = Math.min(1, getConfig('beeChaosChance') + heroStats.extraBeeChance);
                } else if (heroStats.hasBeesEverywhere) {
                    beeChance = Math.max(beeChance, 0.5);
                }

                spawnProjectile({
                    fromPlayer: true,
                    x: originX,
                    y: 1.18,
                    z: originZ,
                    vx: aim.dirX * w.projectileSpeed,
                    vz: aim.dirZ * w.projectileSpeed,
                    radius:
                        weaponId === 'battle_lute'
                            ? 0.72
                            : weaponId === 'dragon_handcannon'
                                ? 0.62
                                : 0.42,
                    damage: w.damage,
                    knockback: w.knockback,
                    life: w.range / Math.max(1, w.projectileSpeed),
                    color: w.accentColor,
                    scale:
                        weaponId === 'dragon_handcannon'
                            ? 0.48
                            : weaponId === 'battle_lute'
                                ? 0.52
                                : weaponId === 'flintlock'
                                    ? 0.24
                                    : 0.38,
                    beeChance,
                    pierce: weaponId === 'battle_lute',
                    explosive: weaponId === 'dragon_handcannon',
                });

                spawnParticles(originX, 1.15, originZ, w.accentColor, 5, 4, 0.14);
            }
        },
        [
            computeAimDirection,
            damageEnemy,
            heroStats.attackSpeedMult,
            heroStats.extraBeeChance,
            heroStats.hasBeesEverywhere,
            loadout.classId,
            spawnParticles,
            spawnProjectile,
            spawnRing,
        ],
    );

    // Helper: trigger Class Signature Special Move!
    const triggerSpecialMove = useCallback(
        (usingTouch: boolean) => {
            const sim = simRef.current;
            if (sim.specialCd > 0) {
                gameAudio.playErrorBuzz();
                return;
            }
            sim.specialCd = heroStats.specialCooldown;
            const mult = heroStats.specialPowerMult;
            const cls = loadout.classId;
            const px = sim.playerPos.x;
            const pz = sim.playerPos.z;

            if (cls === 'barbarian') {
                gameAudio.playChiptuneExplosion();
                sim.shakeTime = 0.35;
                sim.shakeAmp = 0.5;
                sim.wrath = Math.min(1, sim.wrath + 0.45);
                heroAnimRef.current.wrath = sim.wrath;
                spawnRing(px, pz, 6.8, '#ef4444', 0.5, false);
                spawnParticles(px, 0.6, pz, '#ef4444', 22, 8, 0.25);
                for (const e of sim.enemies) {
                    if (!e.alive) continue;
                    const dx = e.x - px;
                    const dz = e.z - pz;
                    if (Math.hypot(dx, dz) <= 6.8 + e.radius) {
                        damageEnemy(e, 44 * mult, dx, dz, 12, true);
                        e.stunTimer = 0.65;
                    }
                }
                sim.bannerText = 'RAGE SLAM!';
                sim.bannerAccent = '#ef4444';
                sim.bannerTimer = 1.2;
            } else if (cls === 'wizard') {
                gameAudio.playPowerupChime();
                spawnRing(px, pz, 4.5, '#c084fc', 0.45, false);
                for (let i = 0; i < 6; i++) {
                    const ang = (i / 6) * Math.PI * 2 + sim.rotY;
                    spawnProjectile({
                        fromPlayer: true,
                        x: px + Math.sin(ang) * 0.9,
                        y: 1.2,
                        z: pz + Math.cos(ang) * 0.9,
                        vx: Math.sin(ang) * 13,
                        vz: Math.cos(ang) * 13,
                        radius: 0.46,
                        damage: 22 * mult,
                        knockback: 3.5,
                        life: 1.2,
                        color: '#f97316',
                        scale: 0.4,
                        beeChance: 1.0,
                        pierce: false,
                        explosive: false,
                    });
                }
                spawnBees(px, pz, 4, 8 * mult);
                sim.bannerText = 'BEE-FIREBALL NOVA!';
                sim.bannerAccent = '#facc15';
                sim.bannerTimer = 1.3;
            } else if (cls === 'bard') {
                gameAudio.playPowerupChime();
                sim.hp = Math.min(sim.maxHp, sim.hp + Math.round(24 * mult));
                if (allyRef.current.active && allyRef.current.hp > 0) {
                    allyRef.current.hp = Math.min(
                        allyRef.current.maxHp,
                        allyRef.current.hp + 30,
                    );
                }
                spawnRing(px, pz, 7.0, '#f472b6', 0.55, false);
                spawnParticles(px, 1.2, pz, '#fde047', 18, 6, 0.22);
                for (const e of sim.enemies) {
                    if (!e.alive) continue;
                    const dx = e.x - px;
                    const dz = e.z - pz;
                    if (Math.hypot(dx, dz) <= 7.2 + e.radius) {
                        damageEnemy(e, 30 * mult, dx, dz, 9, true);
                        e.stunTimer = 1.1;
                    }
                }
                sim.bannerText = 'SONIC ENCORE! +HP';
                sim.bannerAccent = '#f472b6';
                sim.bannerTimer = 1.2;
            } else if (cls === 'paladin') {
                gameAudio.playShieldBlock();
                heroAnimRef.current.shieldTime = 2.4 * mult;
                sim.invulnTimer = Math.max(sim.invulnTimer, 2.2);
                spawnRing(px, pz, 6.0, '#facc15', 0.5, false);
                spawnParticles(px, 1.4, pz, '#fef08a', 20, 6.5, 0.22);
                for (const e of sim.enemies) {
                    if (!e.alive) continue;
                    const dx = e.x - px;
                    const dz = e.z - pz;
                    if (Math.hypot(dx, dz) <= 6.2 + e.radius) {
                        damageEnemy(e, 36 * mult, dx, dz, 10, true);
                    }
                }
                sim.bannerText = 'RADIANT SMITE SHIELD!';
                sim.bannerAccent = '#facc15';
                sim.bannerTimer = 1.2;
            } else if (cls === 'rogue') {
                gameAudio.playSwordClash();
                const aim = computeAimDirection(sim.rotY, 16, usingTouch);
                sim.rotY = aim.rotY;
                // Blink dash forward safely inside arena
                const body = playerBodyRef.current;
                if (body && isBodyAlive(body)) {
                    let nx = px + aim.dirX * 4.2;
                    let nz = pz + aim.dirZ * 4.2;
                    const d = Math.hypot(nx, nz);
                    if (d > arenaR - 1.6) {
                        nx = (nx / d) * (arenaR - 1.6);
                        nz = (nz / d) * (arenaR - 1.6);
                    }
                    body.setTranslation({ x: nx, y: 0.1, z: nz }, true);
                    sim.playerPos.set(nx, 0.1, nz);
                }
                sim.invulnTimer = Math.max(sim.invulnTimer, 0.5);
                spawnParticles(px, 1.1, pz, '#34d399', 14, 6, 0.2);
                // Fan of 5 piercing throwing blades
                for (let i = -2; i <= 2; i++) {
                    const fanAng = aim.rotY + i * 0.22;
                    const dx = -Math.sin(fanAng);
                    const dz = -Math.cos(fanAng);
                    spawnProjectile({
                        fromPlayer: true,
                        x: sim.playerPos.x + dx * 0.7,
                        y: 1.15,
                        z: sim.playerPos.z + dz * 0.7,
                        vx: dx * 21,
                        vz: dz * 21,
                        radius: 0.4,
                        damage: 21 * mult,
                        knockback: 3.5,
                        life: 0.68,
                        color: '#34d399',
                        scale: 0.34,
                        beeChance: heroStats.hasBeesEverywhere ? 0.45 : 0,
                        pierce: true,
                        explosive: false,
                    });
                }
                sim.bannerText = 'SHADOW BLINK!';
                sim.bannerAccent = '#34d399';
                sim.bannerTimer = 1.1;
            } else {
                // Monk: Chi Hurricane Palm
                gameAudio.playChiptuneExplosion();
                const aim = computeAimDirection(sim.rotY, 16, usingTouch);
                sim.rotY = aim.rotY;
                spawnRing(px, pz, 6.8, '#fb923c', 0.48, false);
                for (let i = -1; i <= 1; i++) {
                    const ang = aim.rotY + i * 0.32;
                    const dx = -Math.sin(ang);
                    const dz = -Math.cos(ang);
                    spawnProjectile({
                        fromPlayer: true,
                        x: px + dx * 0.9,
                        y: 1.2,
                        z: pz + dz * 0.9,
                        vx: dx * 17,
                        vz: dz * 17,
                        radius: 0.82,
                        damage: 28 * mult,
                        knockback: 13,
                        life: 0.72,
                        color: '#fb923c',
                        scale: 0.62,
                        beeChance: heroStats.hasBeesEverywhere ? 0.45 : 0,
                        pierce: true,
                        explosive: false,
                    });
                }
                sim.bannerText = 'CHI HURRICANE PALM!';
                sim.bannerAccent = '#fb923c';
                sim.bannerTimer = 1.2;
            }
        },
        [
            arenaR,
            computeAimDirection,
            damageEnemy,
            heroStats.hasBeesEverywhere,
            heroStats.specialCooldown,
            heroStats.specialPowerMult,
            loadout.classId,
            spawnBees,
            spawnParticles,
            spawnProjectile,
            spawnRing,
        ],
    );

    // Helper: damage the player hero
    const damagePlayer = useCallback(
        (rawAmount: number) => {
            const sim = simRef.current;
            if (sim.invulnTimer > 0 || heroAnimRef.current.shieldTime > 0 || sim.stageDone) {
                if (heroAnimRef.current.shieldTime > 0) {
                    gameAudio.playShieldBlock();
                }
                return;
            }
            const assistScale = assistOnRef.current ? 0.82 : 1.0;
            const dmg = Math.max(
                3,
                Math.round(
                    rawAmount *
                    getConfig('enemyDamageScale') *
                    assistScale *
                    (1 - heroStats.defense),
                ),
            );
            sim.hp = Math.max(0, sim.hp - dmg);
            sim.invulnTimer = 0.42;
            // Getting hit makes the Barbarian MADDER!
            sim.wrath = Math.min(
                1,
                sim.wrath + (loadout.classId === 'barbarian' ? 0.24 : 0.1),
            );
            heroAnimRef.current.wrath = sim.wrath;
            sim.shakeTime = 0.18;
            sim.shakeAmp = 0.28;
            gameAudio.playGeneralDamage();
            spawnParticles(sim.playerPos.x, 1.3, sim.playerPos.z, '#ef4444', 9, 5, 0.18);

            if (sim.hp <= 0) {
                sim.stageDone = true;
                setGameState((prev) => ({ ...prev, status: 'GAME_OVER' }));
            }
        },
        [assistOnRef, heroStats.defense, loadout.classId, setGameState, spawnParticles],
    );

    // Edge-trigger Escape key for pausing cleanly without changing primary gameState.status
    const lastCancelRef = useRef(false);
    const lastSpecialKeyRef = useRef(false);

    // Main Per-Frame Simulation Loop
    useFrame(({ clock }, delta) => {
        const input = inputRef.current;
        if (input) {
            const cancelPressed = input.actions.cancel;
            if (cancelPressed && !lastCancelRef.current) {
                const currentStatus = gameStateRef.current.status;
                if (currentStatus === 'PLAYING') {
                    onTogglePause();
                } else if (currentStatus === 'START') {
                    exitChat({}).catch(() => { });
                }
            }
            lastCancelRef.current = cancelPressed;
        }

        // Responsive Portrait Camera FOV & Pullback (works on all statuses)
        const aspect = size.width / Math.max(1, size.height);
        const baseFov = getConfig('fov');
        if (camera instanceof THREE.PerspectiveCamera) {
            const targetFov =
                aspect < 1
                    ? Math.min(80, baseFov / Math.pow(Math.max(aspect, 0.45), 0.42))
                    : baseFov;
            if (Math.abs(camera.fov - targetFov) > 0.2) {
                camera.fov = targetFov;
                camera.updateProjectionMatrix();
            }
        }

        const sim = simRef.current;
        const dt = Math.min(delta, 0.08);

        // Idle scenic orbit on START / Armory / Victory / Game Over
        if (gameState.status !== 'PLAYING' || isPaused) {
            if (gameState.status === 'START') {
                const t = clock.getElapsedTime() * 0.25;
                camera.position.set(Math.sin(t) * 14, 9.5, Math.cos(t) * 14);
                camera.lookAt(0, 1.4, 2);
            }
            return;
        }

        // Timers & cooldowns
        sim.leftCd = Math.max(0, sim.leftCd - dt);
        sim.rightCd = Math.max(0, sim.rightCd - dt);
        sim.specialCd = Math.max(0, sim.specialCd - dt);
        sim.invulnTimer = Math.max(0, sim.invulnTimer - dt);
        sim.wrath = Math.max(0, sim.wrath - dt * 0.035);
        heroAnimRef.current.wrath = sim.wrath;
        heroAnimRef.current.leftSwing = Math.max(0, heroAnimRef.current.leftSwing - dt * 4.2);
        heroAnimRef.current.rightSwing = Math.max(0, heroAnimRef.current.rightSwing - dt * 4.2);
        heroAnimRef.current.shieldTime = Math.max(0, heroAnimRef.current.shieldTime - dt);
        if (sim.bannerTimer > 0) {
            sim.bannerTimer -= dt;
            if (sim.bannerTimer <= 0) sim.bannerText = null;
        }
        if (heroStats.hpRegen > 0 && sim.hp > 0 && sim.hp < sim.maxHp) {
            sim.hp = Math.min(sim.maxHp, sim.hp + heroStats.hpRegen * dt);
        }

        // -----------------------------------------------------------------------
        // 1. Player Movement (Keyboard WASD/Arrows + Analog Touch Stick)
        // -----------------------------------------------------------------------
        const body = playerBodyRef.current;
        const pGroup = playerGroupRef.current;
        const touch = touchRef.current;
        const actions = input?.actions;

        _moveDir.set(0, 0, 0);
        if (actions) {
            if (actions.left) _moveDir.x -= 1;
            if (actions.right) _moveDir.x += 1;
            if (actions.up) _moveDir.z -= 1;
            if (actions.down) _moveDir.z += 1;
        }
        if (touch.stickActive) {
            const shaped = shapeStick(
                touch.stickX,
                touch.stickY,
                getConfig('touchDeadZone'),
                getConfig('touchSteerExpo'),
            );
            _moveDir.x += shaped.x;
            _moveDir.z += shaped.y;
        }

        const moveLenSq = _moveDir.lengthSq();
        const isMovingNow = moveLenSq > 0.002;
        if (moveLenSq > 1) _moveDir.normalize();

        if (isMovingNow) {
            const targetRotY = Math.atan2(_moveDir.x, _moveDir.z) + Math.PI;
            const turn =
                THREE.MathUtils.euclideanModulo(
                    targetRotY - sim.rotY + Math.PI,
                    Math.PI * 2,
                ) - Math.PI;
            const maxTurn = 11 * dt;
            sim.rotY += THREE.MathUtils.clamp(turn, -maxTurn, maxTurn);
        }
        if (isMovingNow !== playerMoving) setPlayerMoving(isMovingNow);

        const smoothRate = getConfig('moveSmoothRate');
        sim.velX = approach(sim.velX, _moveDir.x * heroStats.speed, smoothRate, dt);
        sim.velZ = approach(sim.velZ, _moveDir.z * heroStats.speed, smoothRate, dt);

        if (body && pGroup && isBodyAlive(body)) {
            const curVel = body.linvel();
            body.setLinvel(toVec3({ x: sim.velX, y: curVel.y, z: sim.velZ }), true);
            const t = body.translation();
            // Keep cleanly within colosseum bounds
            const dist = Math.hypot(t.x, t.z);
            if (dist > arenaR - 1.0) {
                const clampedX = (t.x / dist) * (arenaR - 1.0);
                const clampedZ = (t.z / dist) * (arenaR - 1.0);
                body.setTranslation({ x: clampedX, y: Math.max(0, t.y), z: clampedZ }, true);
                sim.playerPos.set(clampedX, Math.max(0, t.y), clampedZ);
            } else {
                sim.playerPos.set(t.x, Math.max(0, t.y), t.z);
            }
            pGroup.rotation.y = sim.rotY;
        }

        // -----------------------------------------------------------------------
        // 2. Dual-Hand Combat & Special Move Inputs (Keyboard + Mouse + Touch)
        // -----------------------------------------------------------------------
        const wantLeft =
            Boolean(actions?.attackLeft) ||
            Boolean(touch.held.attackLeft) ||
            (touch.taps.attackLeft ?? 0) > 0;
        if ((touch.taps.attackLeft ?? 0) > 0) touch.taps.attackLeft = 0;

        const wantRight =
            Boolean(actions?.attackRight) || (touch.taps.attackRight ?? 0) > 0;
        if ((touch.taps.attackRight ?? 0) > 0) touch.taps.attackRight = 0;

        const specialKeyNow = Boolean(actions?.special);
        const specialEdge = specialKeyNow && !lastSpecialKeyRef.current;
        lastSpecialKeyRef.current = specialKeyNow;
        const wantSpecial = specialEdge || (touch.taps.special ?? 0) > 0;
        if ((touch.taps.special ?? 0) > 0) touch.taps.special = 0;

        if (wantLeft && sim.leftCd <= 0) {
            fireHandWeapon('left', loadout.leftWeapon, touch.usingTouch);
        }
        if (wantRight && sim.rightCd <= 0) {
            fireHandWeapon('right', loadout.rightWeapon, touch.usingTouch);
        }
        if (wantSpecial) {
            triggerSpecialMove(touch.usingTouch);
        }

        // -----------------------------------------------------------------------
        // 3. AI Ally Companion (Sir Bumbles)
        // -----------------------------------------------------------------------
        const ally = allyRef.current;
        if (ally.active && allyGroupRef.current) {
            if (ally.hp <= 0) {
                allyGroupRef.current.visible = false;
                ally.respawnTimer -= dt;
                if (ally.respawnTimer <= 0) {
                    ally.hp = ally.maxHp;
                    ally.x = sim.playerPos.x - 2.0;
                    ally.z = sim.playerPos.z + 1.5;
                    allyGroupRef.current.visible = true;
                    spawnRing(ally.x, ally.z, 2.5, '#38bdf8', 0.4, false);
                }
            } else {
                allyGroupRef.current.visible = true;
                ally.attackCd = Math.max(0, ally.attackCd - dt);
                // Find nearest enemy
                let nearest: EnemyRuntime | null = null;
                let minDist = Infinity;
                for (const e of sim.enemies) {
                    if (!e.alive) continue;
                    const d = Math.hypot(e.x - ally.x, e.z - ally.z);
                    if (d < minDist) {
                        minDist = d;
                        nearest = e;
                    }
                }
                if (nearest) {
                    const dx = nearest.x - ally.x;
                    const dz = nearest.z - ally.z;
                    const dist = Math.hypot(dx, dz) || 1;
                    ally.rotY = Math.atan2(dx, dz) + Math.PI;
                    if (dist > nearest.radius + 1.45) {
                        const sp = heroStats.hasSquireUpgrade ? 5.0 : 4.2;
                        ally.x += (dx / dist) * sp * dt;
                        ally.z += (dz / dist) * sp * dt;
                    } else if (ally.attackCd <= 0) {
                        ally.attackCd = heroStats.hasSquireUpgrade ? 0.88 : 1.15;
                        const allyDmg = heroStats.hasSquireUpgrade ? 17 : 10;
                        damageEnemy(nearest, allyDmg, dx, dz, 4.5, false);
                        spawnParticles(nearest.x, 1.1, nearest.z, '#38bdf8', 4, 4, 0.14);
                    }
                } else {
                    // Follow near player
                    const dx = sim.playerPos.x - 2.2 - ally.x;
                    const dz = sim.playerPos.z + 1.4 - ally.z;
                    const dist = Math.hypot(dx, dz);
                    if (dist > 1.2) {
                        ally.rotY = Math.atan2(dx, dz) + Math.PI;
                        ally.x += (dx / dist) * 5.2 * dt;
                        ally.z += (dz / dist) * 5.2 * dt;
                    }
                }
                const ad = Math.hypot(ally.x, ally.z);
                if (ad > arenaR - 1.3) {
                    ally.x = (ally.x / ad) * (arenaR - 1.3);
                    ally.z = (ally.z / ad) * (arenaR - 1.3);
                }
                allyGroupRef.current.position.set(ally.x, 0, ally.z);
                allyGroupRef.current.rotation.y = ally.rotY;
            }
        }

        // -----------------------------------------------------------------------
        // 4. Enemy AI, Telegraphed Attacks & Boss Patterns
        // -----------------------------------------------------------------------
        const assistSpeedMult = assistOnRef.current ? 0.85 : 1.0;
        const assistTelegraphMult = assistOnRef.current ? 1.22 : 1.0;
        let aliveCount = 0;
        _enemyGrid.rebuild(sim.enemies);

        for (let i = 0; i < sim.enemies.length; i++) {
            const e = sim.enemies[i];
            if (!e.alive) continue;
            aliveCount++;

            // Knockback velocity decay
            e.x += e.vx * dt;
            e.z += e.vz * dt;
            e.vx *= Math.exp(-9 * dt);
            e.vz *= Math.exp(-9 * dt);
            e.hitFlash = Math.max(0, e.hitFlash - dt);
            e.attackCd = Math.max(0, e.attackCd - dt);

            if (e.stunTimer > 0) {
                e.stunTimer -= dt;
            } else if (e.telegraphTimer > 0) {
                // Executing a telegraphed heavy attack!
                e.telegraphTimer -= dt;
                if (e.telegraphTimer <= 0) {
                    if (e.telegraphKind === 'slam') {
                        gameAudio.playChiptuneExplosion();
                        sim.shakeTime = 0.25;
                        sim.shakeAmp = e.kind === 'dragon' ? 0.5 : 0.28;
                        spawnRing(
                            e.telegraphX,
                            e.telegraphZ,
                            e.telegraphRadius,
                            '#f97316',
                            0.4,
                            false,
                        );
                        spawnParticles(
                            e.telegraphX,
                            0.6,
                            e.telegraphZ,
                            '#f97316',
                            16,
                            7,
                            0.24,
                        );
                        const pDist = Math.hypot(
                            sim.playerPos.x - e.telegraphX,
                            sim.playerPos.z - e.telegraphZ,
                        );
                        if (pDist <= e.telegraphRadius + 0.45) {
                            damagePlayer(e.kind === 'dragon' ? 34 : 25);
                        }
                        if (ally.active && ally.hp > 0) {
                            const aDist = Math.hypot(
                                ally.x - e.telegraphX,
                                ally.z - e.telegraphZ,
                            );
                            if (aDist <= e.telegraphRadius + 0.45) {
                                ally.hp = Math.max(0, ally.hp - 18);
                                if (ally.hp <= 0) ally.respawnTimer = 6.0;
                            }
                        }
                    } else if (e.telegraphKind === 'breath') {
                        // Dragon fire-breath fan!
                        gameAudio.playChiptuneExplosion();
                        sim.shakeTime = 0.22;
                        sim.shakeAmp = 0.35;
                        for (let k = -2; k <= 2; k++) {
                            const ang = e.rotY + k * 0.22;
                            const bx = -Math.sin(ang);
                            const bz = -Math.cos(ang);
                            spawnProjectile({
                                fromPlayer: false,
                                x: e.x + bx * 2.5,
                                y: 1.5,
                                z: e.z + bz * 2.5,
                                vx: bx * 12.5,
                                vz: bz * 12.5,
                                radius: 0.65,
                                damage: 24,
                                knockback: 5,
                                life: 1.45,
                                color: '#f97316',
                                scale: 0.52,
                                beeChance: 0,
                                pierce: false,
                                explosive: false,
                            });
                        }
                    } else {
                        // Rival Gun-Mage ranged burst!
                        gameAudio.playGunshotBlast();
                        const dx = sim.playerPos.x - e.x;
                        const dz = sim.playerPos.z - e.z;
                        const dist = Math.hypot(dx, dz) || 1;
                        for (let k = -1; k <= 1; k++) {
                            const baseAng = Math.atan2(dx, dz);
                            const ang = baseAng + k * 0.16;
                            spawnProjectile({
                                fromPlayer: false,
                                x: e.x + Math.sin(ang) * 0.9,
                                y: 1.2,
                                z: e.z + Math.cos(ang) * 0.9,
                                vx: Math.sin(ang) * 14,
                                vz: Math.cos(ang) * 14,
                                radius: 0.44,
                                damage: 18,
                                knockback: 3,
                                life: 1.55,
                                color: k === 0 ? '#fbbf24' : '#a855f7',
                                scale: 0.36,
                                beeChance: 0,
                                pierce: false,
                                explosive: false,
                            });
                        }
                    }
                }
            } else {
                // Choose target (Player or AI Ally if closer)
                let targetX = sim.playerPos.x;
                let targetZ = sim.playerPos.z;
                let targetingAlly = false;
                const distPlayer = Math.hypot(targetX - e.x, targetZ - e.z);
                if (ally.active && ally.hp > 0 && e.kind !== 'rival') {
                    const distAlly = Math.hypot(ally.x - e.x, ally.z - e.z);
                    if (distAlly < distPlayer * 0.85) {
                        targetX = ally.x;
                        targetZ = ally.z;
                        targetingAlly = true;
                    }
                }

                const dx = targetX - e.x;
                const dz = targetZ - e.z;
                const dist = Math.hypot(dx, dz) || 1;
                e.rotY = Math.atan2(dx, dz) + Math.PI;

                // Soft separation from other enemies
                let sepX = 0;
                let sepZ = 0;
                const near = _enemyGrid.near(e.x, e.z, e.radius + _enemyGrid.largestRadius + 0.35);
                for (let n = 0; n < near.length; n++) {
                    const j = near[n];
                    if (i === j || !sim.enemies[j].alive) continue;
                    const o = sim.enemies[j];
                    const sx = e.x - o.x;
                    const sz = e.z - o.z;
                    const sd = Math.hypot(sx, sz);
                    const minSep = e.radius + o.radius + 0.35;
                    if (sd > 0.01 && sd < minSep) {
                        sepX += (sx / sd) * (minSep - sd) * 3.0;
                        sepZ += (sz / sd) * (minSep - sd) * 3.0;
                    }
                }

                const rivalHasRanged =
                    e.kind === 'rival' &&
                    (e.rightWeapon === 'flintlock' ||
                        e.rightWeapon === 'magic_staff' ||
                        e.leftWeapon === 'battle_lute');
                const desiredDist = rivalHasRanged
                    ? 6.2
                    : e.kind === 'dragon'
                        ? 4.6
                        : e.radius + 0.95;

                if (dist > desiredDist) {
                    e.x += ((dx / dist) * e.speed * assistSpeedMult + sepX) * dt;
                    e.z += ((dz / dist) * e.speed * assistSpeedMult + sepZ) * dt;
                } else {
                    e.x += sepX * dt;
                    e.z += sepZ * dt;
                }

                // Trigger Attacks
                if (e.attackCd <= 0) {
                    if (e.kind === 'dragon') {
                        if (dist < 6.2) {
                            // Telegraphed Dragon Stomp Slam!
                            e.telegraphKind = 'slam';
                            e.telegraphMax = 0.95 * assistTelegraphMult;
                            e.telegraphTimer = e.telegraphMax;
                            e.telegraphX = e.x;
                            e.telegraphZ = e.z;
                            e.telegraphRadius = 5.4;
                            e.attackCd = 3.2;
                            spawnRing(e.x, e.z, 5.4, '#ef4444', e.telegraphMax, true);
                        } else {
                            // Telegraphed Dragon Fire Breath!
                            e.telegraphKind = 'breath';
                            e.telegraphMax = 0.85 * assistTelegraphMult;
                            e.telegraphTimer = e.telegraphMax;
                            e.telegraphX = e.x - Math.sin(e.rotY) * 4.5;
                            e.telegraphZ = e.z - Math.cos(e.rotY) * 4.5;
                            e.telegraphRadius = 3.2;
                            e.attackCd = 2.9;
                            spawnRing(
                                e.telegraphX,
                                e.telegraphZ,
                                3.2,
                                '#f97316',
                                e.telegraphMax,
                                true,
                            );
                        }
                    } else if (e.kind === 'rival') {
                        if (rivalHasRanged && dist > 4.0) {
                            e.telegraphKind = 'ranged';
                            e.telegraphMax = 0.72 * assistTelegraphMult;
                            e.telegraphTimer = e.telegraphMax;
                            e.attackCd = 2.1;
                            spawnRing(e.x, e.z, 1.9, '#a855f7', e.telegraphMax, true);
                        } else if (dist < 4.5) {
                            e.telegraphKind = 'slam';
                            e.telegraphMax = 0.78 * assistTelegraphMult;
                            e.telegraphTimer = e.telegraphMax;
                            e.telegraphX = targetX;
                            e.telegraphZ = targetZ;
                            e.telegraphRadius = 3.2;
                            e.attackCd = 2.3;
                            spawnRing(
                                targetX,
                                targetZ,
                                3.2,
                                '#ef4444',
                                e.telegraphMax,
                                true,
                            );
                        }
                    } else if (dist <= e.radius + 1.55) {
                        e.attackCd = e.kind === 'goblin' ? 1.15 : 1.45;
                        const dmg = e.kind === 'brute' ? 23 : e.kind === 'skeleton' ? 15 : 12;
                        if (targetingAlly && ally.hp > 0) {
                            ally.hp = Math.max(0, ally.hp - dmg);
                            if (ally.hp <= 0) ally.respawnTimer = 6.0;
                        } else {
                            damagePlayer(dmg);
                        }
                    }
                }
            }

            // Clamp enemy inside colosseum
            const ed = Math.hypot(e.x, e.z);
            const maxR = arenaR - e.radius - 0.6;
            if (ed > maxR) {
                e.x = (e.x / ed) * maxR;
                e.z = (e.z / ed) * maxR;
            }

            // Apply transform imperatively to EnemyVisual group ref
            const g = enemyGroupsRef.current.get(e.id);
            if (g) {
                g.position.set(e.x, e.hitFlash > 0 ? 0.14 : 0, e.z);
                g.rotation.y = e.rotY;
            }
        }

        crowdRef.current?.sync(sim.enemies, dt);

        // -----------------------------------------------------------------------
        // 5. Update Projectiles + Bee-Morphing Magic!
        // -----------------------------------------------------------------------
        const projMesh = projMeshRef.current;
        for (let i = 0; i < MAX_PROJ; i++) {
            const p = sim.projectiles[i];
            if (!p.active) {
                if (projMesh) {
                    _dummyObj.position.set(0, -50, 0);
                    _dummyObj.scale.set(0, 0, 0);
                    _dummyObj.updateMatrix();
                    projMesh.setMatrixAt(i, _dummyObj.matrix);
                }
                continue;
            }

            p.x += p.vx * dt;
            p.z += p.vz * dt;
            p.life -= dt;

            const outOfBounds = Math.hypot(p.x, p.z) > arenaR + 0.5;
            if (p.life <= 0 || outOfBounds) {
                if (p.fromPlayer && p.beeChance > 0 && Math.random() < p.beeChance) {
                    spawnBees(p.x, p.z, 2, Math.max(5, p.damage * 0.32));
                    spawnParticles(p.x, 1.2, p.z, '#facc15', 7, 4, 0.16);
                }
                p.active = false;
            } else if (p.fromPlayer) {
                for (const e of sim.enemies) {
                    if (!e.alive) continue;
                    const dist = Math.hypot(e.x - p.x, e.z - p.z);
                    if (dist <= e.radius + p.radius) {
                        damageEnemy(e, p.damage, p.vx, p.vz, p.knockback, true);
                        if (p.explosive) {
                            gameAudio.playChiptuneExplosion();
                            spawnRing(p.x, p.z, 3.6, '#ef4444', 0.35, false);
                            for (const other of sim.enemies) {
                                if (!other.alive || other.id === e.id) continue;
                                if (Math.hypot(other.x - p.x, other.z - p.z) <= 3.6 + other.radius) {
                                    damageEnemy(
                                        other,
                                        p.damage * 0.55,
                                        other.x - p.x,
                                        other.z - p.z,
                                        p.knockback * 0.6,
                                        true,
                                    );
                                }
                            }
                        }
                        if (p.beeChance > 0 && Math.random() < p.beeChance) {
                            spawnBees(p.x, p.z, 2, Math.max(5, p.damage * 0.34));
                            spawnParticles(p.x, 1.2, p.z, '#facc15', 8, 5, 0.18);
                        }
                        if (!p.pierce) {
                            p.active = false;
                            break;
                        }
                    }
                }
            } else {
                // Enemy projectile vs Player / Ally
                if (Math.hypot(sim.playerPos.x - p.x, sim.playerPos.z - p.z) <= p.radius + 0.6) {
                    damagePlayer(p.damage);
                    p.active = false;
                } else if (
                    ally.active &&
                    ally.hp > 0 &&
                    Math.hypot(ally.x - p.x, ally.z - p.z) <= p.radius + 0.6
                ) {
                    ally.hp = Math.max(0, ally.hp - p.damage * 0.7);
                    if (ally.hp <= 0) ally.respawnTimer = 6.0;
                    p.active = false;
                }
            }

            if (projMesh) {
                if (p.active) {
                    _dummyObj.position.set(p.x, p.y, p.z);
                    _dummyObj.scale.set(p.scale, p.scale, p.scale);
                    _dummyObj.rotation.set(0, Math.atan2(p.vx, p.vz), 0);
                    _dummyObj.updateMatrix();
                    projMesh.setMatrixAt(i, _dummyObj.matrix);
                    _tmpColor.set(p.color);
                    projMesh.setColorAt(i, _tmpColor);
                } else {
                    _dummyObj.position.set(0, -50, 0);
                    _dummyObj.scale.set(0, 0, 0);
                    _dummyObj.updateMatrix();
                    projMesh.setMatrixAt(i, _dummyObj.matrix);
                }
            }
        }
        if (projMesh) {
            projMesh.instanceMatrix.needsUpdate = true;
            if (projMesh.instanceColor) projMesh.instanceColor.needsUpdate = true;
        }

        // -----------------------------------------------------------------------
        // 6. Update Buzzing Homing 3D Bees!
        // -----------------------------------------------------------------------
        const beeMesh = beeMeshRef.current;
        const elapsed = clock.getElapsedTime();
        for (let i = 0; i < MAX_BEES; i++) {
            const b = sim.bees[i];
            if (!b.active) {
                if (beeMesh) {
                    _dummyObj.position.set(0, -50, 0);
                    _dummyObj.scale.set(0, 0, 0);
                    _dummyObj.updateMatrix();
                    beeMesh.setMatrixAt(i, _dummyObj.matrix);
                }
                continue;
            }

            b.life -= dt;
            if (b.life <= 0) {
                b.active = false;
            } else {
                // Home onto closest living enemy
                let target: EnemyRuntime | null = null;
                let minDist = Infinity;
                for (const e of sim.enemies) {
                    if (!e.alive) continue;
                    const d = Math.hypot(e.x - b.x, e.z - b.z);
                    if (d < minDist) {
                        minDist = d;
                        target = e;
                    }
                }
                if (target) {
                    const dx = target.x - b.x;
                    const dz = target.z - b.z;
                    const len = Math.hypot(dx, dz) || 1;
                    b.vx = approach(b.vx, (dx / len) * 9.5, 5, dt);
                    b.vz = approach(b.vz, (dz / len) * 9.5, 5, dt);
                    if (len <= target.radius + 0.55) {
                        damageEnemy(target, b.damage, dx, dz, 1.8, true);
                        gameAudio.playCrispClick();
                        spawnParticles(b.x, b.y, b.z, '#facc15', 4, 3.5, 0.14);
                        b.active = false;
                    }
                }
                b.x += b.vx * dt;
                b.z += b.vz * dt;
                b.y = 1.25 + Math.sin(elapsed * 22 + b.phase) * 0.25;
            }

            if (beeMesh) {
                if (b.active) {
                    _dummyObj.position.set(b.x, b.y, b.z);
                    _dummyObj.rotation.set(0, Math.atan2(b.vx, b.vz), 0);
                    _dummyObj.scale.set(0.24, 0.2, 0.34);
                    _dummyObj.updateMatrix();
                    beeMesh.setMatrixAt(i, _dummyObj.matrix);
                    _tmpColor.set(i % 2 === 0 ? '#facc15' : '#eab308');
                    beeMesh.setColorAt(i, _tmpColor);
                } else {
                    _dummyObj.position.set(0, -50, 0);
                    _dummyObj.scale.set(0, 0, 0);
                    _dummyObj.updateMatrix();
                    beeMesh.setMatrixAt(i, _dummyObj.matrix);
                }
            }
        }
        if (beeMesh) {
            beeMesh.instanceMatrix.needsUpdate = true;
            if (beeMesh.instanceColor) beeMesh.instanceColor.needsUpdate = true;
        }

        // -----------------------------------------------------------------------
        // 7. Update Particles & Telegraph / Shockwave Rings
        // -----------------------------------------------------------------------
        const partMesh = partMeshRef.current;
        for (let i = 0; i < MAX_PARTICLES; i++) {
            const p = sim.particles[i];
            if (!p.active) {
                if (partMesh) {
                    _dummyObj.position.set(0, -50, 0);
                    _dummyObj.scale.set(0, 0, 0);
                    _dummyObj.updateMatrix();
                    partMesh.setMatrixAt(i, _dummyObj.matrix);
                }
                continue;
            }
            p.life -= dt;
            if (p.life <= 0) {
                p.active = false;
            } else {
                p.vy -= 14 * dt;
                p.x += p.vx * dt;
                p.y = Math.max(0.1, p.y + p.vy * dt);
                p.z += p.vz * dt;
            }
            if (partMesh) {
                if (p.active) {
                    const s = p.size * (p.life / p.maxLife);
                    _dummyObj.position.set(p.x, p.y, p.z);
                    _dummyObj.scale.set(s, s, s);
                    _dummyObj.rotation.set(p.life * 6, p.life * 4, 0);
                    _dummyObj.updateMatrix();
                    partMesh.setMatrixAt(i, _dummyObj.matrix);
                    _tmpColor.set(p.color);
                    partMesh.setColorAt(i, _tmpColor);
                } else {
                    _dummyObj.position.set(0, -50, 0);
                    _dummyObj.scale.set(0, 0, 0);
                    _dummyObj.updateMatrix();
                    partMesh.setMatrixAt(i, _dummyObj.matrix);
                }
            }
        }
        if (partMesh) {
            partMesh.instanceMatrix.needsUpdate = true;
            if (partMesh.instanceColor) partMesh.instanceColor.needsUpdate = true;
        }

        for (let i = 0; i < MAX_RINGS; i++) {
            const r = sim.rings[i];
            const mesh = ringRefs.current[i];
            if (!mesh) continue;
            if (!r.active) {
                mesh.visible = false;
                continue;
            }
            r.life -= dt;
            if (r.life <= 0) {
                r.active = false;
                mesh.visible = false;
                continue;
            }
            mesh.visible = true;
            const progress = 1 - r.life / r.maxLife;
            const rad = r.isDanger
                ? r.maxRadius * (0.35 + progress * 0.65)
                : 0.4 + progress * r.maxRadius;
            mesh.position.set(r.x, 0.08 + i * 0.005, r.z);
            mesh.scale.set(rad, rad, 1);
            const mat = mesh.material as THREE.MeshBasicMaterial;
            mat.color.set(r.color);
            mat.opacity = r.isDanger ? 0.35 + progress * 0.45 : (1 - progress) * 0.8;
        }

        // -----------------------------------------------------------------------
        // 8. Check Wave / Stage Completion
        // -----------------------------------------------------------------------
        if (aliveCount === 0 && !sim.stageDone) {
            if (sim.waveIndex + 1 < stageDef.waves.length) {
                sim.waveTransitionTimer += dt;
                if (sim.waveTransitionTimer >= 1.1) {
                    sim.waveTransitionTimer = 0;
                    sim.waveIndex += 1;
                    spawnWave(sim.waveIndex);
                }
            } else {
                sim.stageDone = true;
                const stageGold = Math.round(
                    stageDef.rewardGold * getConfig('goldMultiplier'),
                );
                onAddGold(stageGold);
                const stageBonus = stageDef.level * 300;
                if (stageDef.level >= TOTAL_LEVELS) {
                    // Final level ends directly in VICTORY (never LEVEL_COMPLETE first!)
                    setGameState((prev) => ({
                        ...prev,
                        score: prev.score + stageBonus + 1000,
                        status: 'VICTORY',
                    }));
                } else {
                    setGameState((prev) => ({
                        ...prev,
                        score: prev.score + stageBonus,
                        status: 'LEVEL_COMPLETE',
                    }));
                }
            }
        }

        // -----------------------------------------------------------------------
        // 9. Third-Person Arena Follow Camera (with Portrait Pullback + Shake)
        // -----------------------------------------------------------------------
        const portraitPullback =
            aspect < 1 ? Math.min(1.5, 1 / Math.sqrt(Math.max(aspect, 0.45))) : 1.0;
        const bossZoom = stageDef.mode === 'boss' ? 1.15 : 1.0;
        let shakeX = 0;
        let shakeY = 0;
        if (sim.shakeTime > 0) {
            sim.shakeTime -= dt;
            shakeX = (Math.random() - 0.5) * sim.shakeAmp;
            shakeY = (Math.random() - 0.5) * sim.shakeAmp;
        }
        _camDesired.set(
            sim.playerPos.x * 0.72 + getConfig('cameraX') + shakeX,
            getConfig('cameraY') * portraitPullback * bossZoom + shakeY,
            sim.playerPos.z * 0.72 + getConfig('cameraZ') * portraitPullback * bossZoom,
        );
        camera.position.lerp(_camDesired, Math.min(1, 5.5 * dt));
        _camLookAt.set(sim.playerPos.x * 0.65, 1.2, sim.playerPos.z * 0.65 - 1.2);
        camera.lookAt(_camLookAt);

        // -----------------------------------------------------------------------
        // 10. Throttled HUD Telemetry Push (~12 Hz)
        // -----------------------------------------------------------------------
        sim.hudTimer += dt;
        if (sim.hudTimer >= 0.085) {
            sim.hudTimer = 0;
            const bossOrRival = sim.enemies.find(
                (e) => e.alive && (e.kind === 'dragon' || e.kind === 'rival'),
            );
            onHudUpdate({
                hp: Math.ceil(sim.hp),
                maxHp: sim.maxHp,
                wrath: sim.wrath,
                specialReadyRatio:
                    1 - Math.min(1, sim.specialCd / Math.max(0.1, heroStats.specialCooldown)),
                enemiesRemaining: aliveCount,
                bossName: bossOrRival ? bossOrRival.name : null,
                bossHp: bossOrRival ? Math.max(0, Math.ceil(bossOrRival.hp)) : 0,
                bossMaxHp: bossOrRival ? bossOrRival.maxHp : 0,
                allyHp: ally.active ? Math.max(0, Math.ceil(ally.hp)) : 0,
                allyMaxHp: ally.active ? ally.maxHp : 0,
                bannerText: sim.bannerText,
                bannerAccent: sim.bannerAccent,
                beeAlertCount: sim.beeAlertCount,
            });
        }
    });

    const showWorldLabels = gameState.status === 'PLAYING' && !isPaused;

    return (
        <group>
            {/* Golden-Hour Colosseum Environment */}
            <ColosseumEnvironment />

            {/* Player Hero RigidBody Rig */}
            <RigidBody
                ref={playerBodyRef}
                colliders={false}
                mass={1}
                type="dynamic"
                position={PLAYER_SPAWN_POS}
                lockRotations>
                <CapsuleCollider
                    args={[0.45, 0.4]}
                    position={[0, 0.85, 0]}
                    friction={0}
                />
                <group ref={playerGroupRef}>
                    <HeroCharacter3D
                        classId={loadout.classId}
                        leftWeapon={loadout.leftWeapon}
                        rightWeapon={loadout.rightWeapon}
                        ownedArmor={loadout.ownedArmor}
                        animRef={heroAnimRef}
                        isMoving={playerMoving}
                    />
                    {/* Subtle Warm Player Aura Light */}
                    <pointLight
                        position={[0, 2.2, 0]}
                        color="#ffe4b5"
                        intensity={12}
                        distance={10}
                        decay={1.4}
                        castShadow={false}
                    />
                </group>
            </RigidBody>

            {/* AI Ally Squire Companion (Stages 1, 3, 5) */}
            {allyEnabled && (
                <group ref={allyGroupRef} position={[-3, 0, 8.2]}>
                    <SquireAllyMesh3D upgraded={heroStats.hasSquireUpgrade} />
                    {showWorldLabels && (
                        <Html position={[0, 2.3, 0]} center zIndexRange={[10, 0]}>
                            <div className="pointer-events-none select-none px-1.5 py-0.5 rounded bg-sky-950/85 border border-sky-400/70 text-[9px] font-bold text-sky-200 whitespace-nowrap">
                                Sir Bumbles
                            </div>
                        </Html>
                    )}
                </group>
            )}

            {/* Enemies (Skeletons, Goblins, Brutes, 1v1 Rival Champions, Giant Dragon Boss) */}
            <CrowdRenderer handleRef={crowdRef} />
            {enemyDescs.filter((desc) => !isCrowdKind(desc.kind)).map((desc) => (
                <EnemyVisual
                    key={desc.id}
                    desc={desc}
                    registerRef={registerEnemyRef}
                    showLabel={showWorldLabels}
                    hpRatio={bossHpRatio}
                />
            ))}

            {/* Instanced Projectiles (Fireballs, Pistol Shots, Lute Notes, Daggers, Dragon Fire) */}
            <instancedMesh
                ref={projMeshRef}
                args={[undefined, undefined, MAX_PROJ]}
                frustumCulled={false}>
                <icosahedronGeometry args={[1, 0]} />
                <meshStandardMaterial
                    color="#ffffff"
                    emissive="#ffaa44"
                    emissiveIntensity={0.65}
                    roughness={0.3}
                />
            </instancedMesh>

            {/* Instanced 3D Homing Bees! */}
            <instancedMesh
                ref={beeMeshRef}
                args={[undefined, undefined, MAX_BEES]}
                frustumCulled={false}>
                <sphereGeometry args={[1, 8, 8]} />
                <meshStandardMaterial
                    color="#facc15"
                    emissive="#f59e0b"
                    emissiveIntensity={0.95}
                    roughness={0.25}
                />
            </instancedMesh>

            {/* Instanced Impact & Gold Burst Particles */}
            <instancedMesh
                ref={partMeshRef}
                args={[undefined, undefined, MAX_PARTICLES]}
                frustumCulled={false}>
                <boxGeometry args={[1, 1, 1]} />
                <meshBasicMaterial color="#ffffff" />
            </instancedMesh>

            {/* Pre-Allocated Shockwave & Hazard Telegraph Ground Rings */}
            {Array.from({ length: MAX_RINGS }, (_, i) => (
                <mesh
                    key={i}
                    ref={(el) => {
                        ringRefs.current[i] = el;
                    }}
                    rotation={[-Math.PI / 2, 0, 0]}
                    visible={false}>
                    <ringGeometry args={[0.72, 1.0, 28]} />
                    <meshBasicMaterial
                        color="#ef4444"
                        transparent
                        opacity={0.7}
                        side={THREE.DoubleSide}
                    />
                </mesh>
            ))}
        </group>
    );
}

/** Sun directional light with bounded shadow frustum following the camera. */
function SunLight() {
    const lightRef = useRef<THREE.DirectionalLight>(null);
    const { camera } = useThree();
    const { preset } = useQuality();

    useFrame(() => {
        const light = lightRef.current;
        if (!light) return;
        camera.getWorldDirection(_sunForward);
        _sunFocus
            .copy(camera.position)
            .addScaledVector(_sunForward, SUN_FOCUS_DISTANCE);
        _sunFocus.y = 0;

        light.position.set(
            _sunFocus.x + SUN_OFFSET[0],
            _sunFocus.y + SUN_OFFSET[1],
            _sunFocus.z + SUN_OFFSET[2],
        );
        light.target.position.copy(_sunFocus);
        light.target.updateMatrixWorld();
    });

    return (
        <directionalLight
            // Remount when the shadow map size changes so Three.js allocates a new map.
            key={preset.shadowMapSize}
            ref={lightRef}
            intensity={getConfig('sunIntensity')}
            color={getConfig('sunColor')}
            castShadow={preset.shadows}
            shadow-mapSize={[preset.shadowMapSize, preset.shadowMapSize]}
            shadow-camera-near={0.5}
            shadow-camera-far={90}
            shadow-camera-left={-SUN_SHADOW_EXTENT}
            shadow-camera-right={SUN_SHADOW_EXTENT}
            shadow-camera-top={SUN_SHADOW_EXTENT}
            shadow-camera-bottom={-SUN_SHADOW_EXTENT}
            shadow-bias={-0.0005}
            shadow-normalBias={0.02}
        />
    );
}

/** Static camera config object outside component render to prevent R3F camera resets. */
const INITIAL_CAMERA_CONFIG = {
    fov: getConfig('fov'),
    near: 0.1,
    far: 200,
    position: [
        getConfig('cameraX'),
        getConfig('cameraY'),
        getConfig('cameraZ'),
    ] as [number, number, number],
};

function canCreateWebGLContext(): boolean {
    if (typeof document === 'undefined') return true;
    try {
        const probeCanvas = document.createElement('canvas');
        probeCanvas.width = 1;
        probeCanvas.height = 1;
        const gl = probeCanvas.getContext('webgl2');
        if (!gl) return false;
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        probeCanvas.width = 0;
        probeCanvas.height = 0;
        return true;
    } catch {
        return false;
    }
}

function WebGlUnavailableFallback() {
    return (
        <div
            role="alert"
            className="w-full h-full flex items-center justify-center bg-stone-950 text-amber-200 p-6 text-center text-sm">
            3D graphics unavailable on this device or browser tab.
        </div>
    );
}

const WEBGL_CONTEXT_ERROR_RE = /webgl2? context/i;

class CanvasErrorBoundary extends Component<
    { readonly children: React.ReactNode },
    { readonly error: Error | null }
> {
    state: { readonly error: Error | null } = { error: null };

    static getDerivedStateFromError(error: Error) {
        return { error };
    }

    componentDidCatch(error: Error): void {
        if (WEBGL_CONTEXT_ERROR_RE.test(error?.message ?? '')) {
            console.error(error);
        }
    }

    render(): React.ReactNode {
        const { error } = this.state;
        if (error) {
            if (!WEBGL_CONTEXT_ERROR_RE.test(error.message ?? '')) {
                throw error;
            }
            return <WebGlUnavailableFallback />;
        }
        return this.props.children;
    }
}

/** Main Game Component mounting the R3F Canvas, Lighting, Physics, and Arena Scene. */
export function Game({
    gameState,
    setGameState,
    exitChat,
    gameStateRef,
    externalInputRef,
    touchRef,
    loadout,
    onAddGold,
    onHudUpdate,
    isPaused,
    onTogglePause,
    assistOnRef,
}: {
    gameState: GameState;
    setGameState: React.Dispatch<React.SetStateAction<GameState>>;
    exitChat: (payload: Record<string, unknown>) => Promise<void>;
    gameStateRef: MutableRefObject<GameState>;
    externalInputRef?: MutableRefObject<InputSnapshot>;
    touchRef: MutableRefObject<TouchState>;
    loadout: HeroLoadout;
    onAddGold: (amount: number) => void;
    onHudUpdate: (snapshot: LiveHudSnapshot) => void;
    isPaused: boolean;
    onTogglePause: () => void;
    assistOnRef: MutableRefObject<boolean>;
}) {
    const containerRef = useRef<HTMLDivElement>(null);
    const inputRef = useInput(containerRef, { enabled: true, externalInputRef });
    const [webGlAvailable, setWebGlAvailable] = useState(canCreateWebGLContext);
    const bgColor = getConfig('backgroundColor');
    const { preset: quality } = useQuality();

    const createGlRenderer = useCallback(
        (defaultProps: Record<string, unknown>) => {
            try {
                const context =
                    !defaultProps.context &&
                        defaultProps.canvas instanceof HTMLCanvasElement
                        ? (defaultProps.canvas.getContext('webgl2', {
                            alpha: false,
                            antialias: false,
                            powerPreference: 'high-performance',
                            preserveDrawingBuffer: false,
                        }) ?? undefined)
                        : undefined;
                const renderer = new THREE.WebGLRenderer({
                    ...defaultProps,
                    ...(context ? { context } : {}),
                    alpha: false,
                    antialias: false,
                    powerPreference: 'high-performance',
                    preserveDrawingBuffer: false,
                });
                renderer.toneMapping = THREE.ACESFilmicToneMapping;
                renderer.toneMappingExposure = 1.05;
                return renderer;
            } catch (err) {
                console.error(err);
                setWebGlAvailable(false);
                return new Promise<never>(() => { });
            }
        },
        [],
    );

    return (
        <div ref={containerRef} className="w-full h-full canvas-wrapper">
            {webGlAvailable ? (
                <CanvasErrorBoundary>
                    <Canvas
                        shadows
                        dpr={quality.dpr}
                        camera={INITIAL_CAMERA_CONFIG}
                        gl={createGlRenderer}
                        style={{ width: '100%', height: '100%' }}>
                        <color attach="background" args={[bgColor]} />
                        <fog attach="fog" args={[bgColor, 34, 88]} />
                        <Suspense fallback={null}>
                            {/* Physically Bright 3-Point Lighting Rig from constants.ts */}
                            <ambientLight
                                color={getConfig('ambientColor')}
                                intensity={getConfig('ambientIntensity')}
                            />
                            <SunLight />
                            <hemisphereLight
                                color={getConfig('hemiSkyColor')}
                                groundColor={getConfig('hemiGroundColor')}
                                intensity={getConfig('hemiIntensity')}
                            />
                            <SceneEnvironment />

                            <Physics
                                gravity={[0, getConfig('gravity'), 0]}
                                timeStep={1 / 60}
                                interpolate={false}
                                paused={isPaused || gameState.status !== 'PLAYING'}>
                                <Scene
                                    gameState={gameState}
                                    setGameState={setGameState}
                                    inputRef={inputRef}
                                    touchRef={touchRef}
                                    exitChat={exitChat}
                                    gameStateRef={gameStateRef}
                                    loadout={loadout}
                                    onAddGold={onAddGold}
                                    onHudUpdate={onHudUpdate}
                                    isPaused={isPaused}
                                    onTogglePause={onTogglePause}
                                    assistOnRef={assistOnRef}
                                />
                            </Physics>

                            <PostEffects />
                            <QualityMonitor />
                        </Suspense>
                    </Canvas>
                </CanvasErrorBoundary>
            ) : (
                <WebGlUnavailableFallback />
            )}
        </div>
    );
}