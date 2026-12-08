import {Html} from '@react-three/drei';
import {Canvas, useFrame, useThree} from '@react-three/fiber';
import {
  CapsuleCollider,
  Physics,
  type RapierRigidBody,
  RigidBody,
} from '@react-three/rapier';
import type {MutableRefObject} from 'react';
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
  GoblinMesh3D,
  HeroCharacter3D,
  SkeletonMesh3D,
} from './components/ArenaModels';
import {SquireAllyModel} from './allyRig';
import {ArenaEnvironment, ThemeTintGroup} from './components/ArenaEnvironment';
import {setArenaTheme, themeForLevel, themeLighting} from './arenaThemes';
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
import {type InputSnapshot, useInput} from './input';
import {CrowdRenderer, type CrowdHandle, isCrowdKind, SpatialGrid} from './crowd';
import {type KindFx, type NewKind, SHIELD_CHIP, shieldBlocks, soundCueDue, updateEnemyKind} from './enemyKinds';
import {PostEffects, SceneEnvironment} from './lookdev';
import {
  dropSurvivorXp,
  onSurvivorKill,
  resetSurvivor,
  survivorAutoAim,
  survivorDamageScale,
  survivorHoldsWaves,
  survivorLevel,
  survivorWaveDue,
  updateSurvivor,
  useSurvivorOfferOpen,
  withSurvivorStats,
} from './survivor';
import {SurvivorOverlay, SurvivorPickups} from './survivorUi';
import {SceneReadySignal} from './components/LoadingScreen';
import {
  BREAKABLES,
  breakableBlocks,
  breakablesLayoutVersion,
  hitBreakableAt,
  hitBreakablesInArc,
  hitBreakablesInRadius,
  pushOutOfBreakables,
  resetBreakables,
  takeBrokenProps,
  updateBreakables,
} from './breakables';
import {BreakablesView} from './breakablesView';
import {SteadyShaderVariants} from './steadyShaderVariants';
import {introActive, startIntro, stopIntro, updateIntro, useIntroUi} from './intro';
import {IntroFx, IntroOverlay} from './introView';
import {bossIntroActive, bossIntroTargetId, startBossIntro, stopBossIntro, updateBossIntro, useBossIntroRunning} from './bossIntro';
import {BossIntroOverlay} from './bossIntroView';
import {pickTunnels, tunnelExit} from './tunnels';
import {TunnelMouths} from './tunnelsView';
import {resetArenaLife, updateArenaLife} from './crowdGifts';
import {CrowdGifts} from './crowdGiftsView';
import {clearSpecialFx, heroSpecialFx, stepSpecialFx} from './specialFx';
import {type ChampCtx, championHud, championOpenMult, championShortName, driveChampion, entranceGroup, poseChampion} from './championMoves';
import {SpecialFxView} from './specialFxView';
import {fireSparks, FIRE_ORANGE, isFireShot, smokePuff} from './fireFx';
import {clearFireFx, stepFireFx} from './fireFxEffects';
import {FireFxView} from './fireFxView';
import {ChestFx, clearChestFx, openChest} from './chestFx';
import {clearEnemyArrows, EnemyArrows, spawnEnemyArrow, stepEnemyArrows} from './enemyArrows';
import {isTomahawkShot, TomahawkShots} from './tomahawkShots';
import {BLINK_BLADE, isRogueShot, RogueShots} from './rogueShots';
import {CHI_WAVE, ChiRingShots, isChiRingShot} from './chiRingShots';
import {IgnisRexModel} from './ignisRex';
import {HeroModel} from './heroRig';
import {cameraLead, FeelOverlay, feelOnKill, feelOnPlayerHit, feelTimeScale, hitStop} from './feel';
import {pushHitNumber} from './hitNumbers';
import {HitNumbersView} from './hitNumbersView';
import {QualityMonitor, useQuality} from './quality';
import {
  type HeroClassId,
  type HeroLoadout,
  type LiveHudSnapshot,
  type WeaponId,
} from './types';
import {isBodyAlive, toVec3} from './utils';
import {applyShopStats} from './shopUpgrades';
import {statHit, statHurt, statSpecial, statStageStart} from './runStats';
import {gameAudio, type GameState} from './utils/helper';
import {playShotSound, shotStyle} from './weaponShots';

// ============================================================================
// Module-scope allocation-free scratch variables for useFrame
// ============================================================================
const _moveDir = new THREE.Vector3();
/** The way the hero last walked or was steered (unit length), which Shadow Blink jumps towards. */
const _lastMoveDir = new THREE.Vector3(0, 0, -1);
const _camDesired = new THREE.Vector3();
const _camLookAt = new THREE.Vector3();
/** The point the follow camera tracks: the hero plus a little lead, smoothed. */
const _camFocus = new THREE.Vector3();
const _sunFocus = new THREE.Vector3();
const _sunForward = new THREE.Vector3();
const _dummyObj = new THREE.Object3D();
// Colours parsed once per distinct string; parsing one every frame allocated garbage.
const _colorCache = new Map<string, THREE.Color>();
function cachedColor(c: string) {
  let col = _colorCache.get(c);
  if (!col) {
    col = new THREE.Color(c);
    _colorCache.set(c, col);
  }
  return col;
}
const _sparkTarget = new THREE.Vector3();
/** Gameplay camera target and the camera the round intro asks for, both reused each frame. */
const _introGame = {pos: new THREE.Vector3(), look: new THREE.Vector3()};
const _introCam = {pos: new THREE.Vector3(), look: new THREE.Vector3()};
/** Neighbour lookup for enemy separation, rebuilt every frame. */
const _enemyGrid = new SpatialGrid(2.5);

const PLAYER_SPAWN_POS: [number, number, number] = [0, 0, 8];
const SUN_FOCUS_DISTANCE = 10;
const SUN_OFFSET: readonly [number, number, number] = [14, 26, 16];
const SUN_SHADOW_EXTENT = 26;
/** Seconds the hero keeps facing a target after each shot before turning back to walk. */
const AIM_HOLD_SEC = 0.55;
/** How quickly the hero eases toward the target (aiming) or the walking direction (per second). */
const AIM_TURN_RATE = 16;
const MOVE_TURN_RATE = 9;
/** Fastest the hero can turn, in radians per second. */
const TURN_MAX_SPEED = 14;
/** Champions get this much more health than their listed HP, plus CHAMPION_HP_PER_LEVEL for every hero level gained this stage, so a levelled-up hero still has a fight on their hands. The dragon's listed HP is already large, so it gets less. */
const CHAMPION_HP_MULT = 1.7;
const DRAGON_HP_MULT = 1.25;
const CHAMPION_HP_PER_LEVEL = 0.1;
/** Share of damage Sir Bumbles takes (on top of the horde's own damage scaling), so he can hold his own in a crowd. */
const ALLY_DAMAGE_TAKEN = 0.25;
/** Most foes that go for Sir Bumbles at once; the rest go for the hero. */
const ALLY_MAX_ATTACKERS = 2;
/** Sir Bumbles gets his breath back at this many HP per second once he's gone ALLY_CALM_SEC without a hit. */
const ALLY_REGEN = 8;
const ALLY_CALM_SEC = 2.5;

/** How quickly the follow camera catches up with the hero (per second); higher is tighter. */
const CAMERA_FOLLOW_RATE = 9;

/**
 * Where the follow camera sits and looks for a hero at (px, pz), before shake.
 * Shared by the fight and the round intro, which pulls back to this view.
 */
function followCameraTarget(
  px: number,
  pz: number,
  leadX: number,
  leadZ: number,
  aspect: number,
  bossZoom: number,
  pos: THREE.Vector3,
  look: THREE.Vector3,
) {
  const portraitPullback =
    aspect < 1 ? Math.min(1.5, 1 / Math.sqrt(Math.max(aspect, 0.45))) : 1.0;
  // A fixed offset from the hero, so the view angle never changes and the hero stays centred.
  pos.set(
    px + leadX + getConfig('cameraX'),
    getConfig('cameraY') * portraitPullback * bossZoom,
    pz + leadZ + getConfig('cameraZ') * portraitPullback * bossZoom,
  );
  look.set(px + leadX, 1.2, pz + leadZ - 1.2);
}
const MAX_PROJ = 200;
const MAX_BEES = 48;
const MAX_PARTICLES = 320;
const MAX_RINGS = 10;

// ============================================================================
// Internal Runtime Interfaces
// ============================================================================
type EnemyKind = 'skeleton' | 'goblin' | 'brute' | 'rival' | 'dragon' | NewKind;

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
  /** Horde enemies heading back down a tunnel at (exitX, exitZ); see survivor.ts. */
  fleeing?: boolean;
  exitX?: number;
  exitZ?: number;
  fleeTimer?: number;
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
  /** How many more foes a piercing shot can pass through. */
  pierceLeft: number;
  /** Foes this shot has already hit, so a piercing shot hits each one only once. */
  hitIds: string[];
}

/** Foes a piercing shot passes through unless it says otherwise, and the power it keeps after each one. */
const PIERCE_FOES = 2;
const PIERCE_FALLOFF = 0.8;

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

/** Computes aggregate hero stats from class + class gear + upgrades. */
function computeHeroStats(loadout: HeroLoadout) {
  const cls = HERO_CLASSES[loadout.classId];
  const baseHealthScale = getConfig('playerBaseHealth') / 140;
  let maxHp = Math.round(cls.baseHp * baseHealthScale);
  let defense = cls.defenseBonus;
  let speedMult = cls.speedMult;
  let damageMult = cls.damageMult;
  let specialRecharge = 1.0;
  let hpRegen = 0;
  let critChance = cls.critChance;
  let attackSpeedMult = cls.attackSpeedMult;
  let extraBeeChance = loadout.classId === 'wizard' ? 0.25 : 0;
  let magnetBonus = 0;

  for (const armorId of loadout.ownedArmor) {
    const a = ARMORS[armorId];
    // Only the hero's own class gear counts (and shows).
    if (!a || a.classId !== loadout.classId) continue;
    maxHp += a.hpBonus;
    defense += a.defenseBonus;
    speedMult += a.speedBonus;
    damageMult += a.damageBonus;
    specialRecharge += a.specialRechargeBonus;
    hpRegen += a.regen ?? 0;
    extraBeeChance += a.beeChance ?? 0;
    critChance += a.critBonus ?? 0;
    attackSpeedMult *= 1 + (a.attackSpeedBonus ?? 0);
    magnetBonus += a.magnetBonus ?? 0;
  }



  const hasBeesEverywhere = loadout.ownedUpgrades.includes('bees_everywhere');
  const hasHyperWrath = loadout.ownedUpgrades.includes('hyper_wrath');
  const hasSquireUpgrade = loadout.ownedUpgrades.includes('squire_upgrade');

  return applyShopStats({
    cls,
    maxHp,
    defense: Math.min(0.65, defense),
    speed: getConfig('playerMoveSpeed') * speedMult,
    damageMult,
    critChance,
    attackSpeedMult,
    specialCooldown:
      (getConfig('specialCooldownSec') / specialRecharge) *
      (hasHyperWrath ? 0.75 : 1.0),
    specialPowerMult: hasHyperWrath ? 1.5 : 1.0,
    hpRegen,
    hasBeesEverywhere,
    hasSquireUpgrade,
    extraBeeChance,
    magnetBonus,
    xpMult: 1,
  }, loadout.shopLevels);
}


/**
 * Where Shadow Blink lands: of the spots 7 to 10 units away within about 35 degrees of the way
 * the hero is steering (dirX, dirZ), the one with the least danger close by. Big foes count three
 * times, a spot against the wall a little extra, since it leaves nowhere to run, and turning away
 * from the steered way a little too, so a clear path straight ahead wins.
 */
function safestBlinkSpot(enemies: EnemyRuntime[], px: number, pz: number, maxR: number, dirX: number, dirZ: number) {
  let bestX = px;
  let bestZ = pz;
  let best = Infinity;
  const ahead = Math.atan2(dirX, dirZ);
  for (const reach of [10, 8.5, 7]) {
    for (let i = -3; i <= 3; i++) {
      const a = ahead + i * 0.2;
      let x = px + Math.sin(a) * reach;
      let z = pz + Math.cos(a) * reach;
      const d = Math.hypot(x, z);
      let danger = Math.abs(i) * 0.01 + (10 - reach) * 0.004;
      if (d > maxR) {
        x = (x / d) * maxR;
        z = (z / d) * maxR;
        danger += 0.04;
      }
      for (const e of enemies) {
        if (!e.alive) continue;
        const big = e.kind === 'rival' || e.kind === 'dragon' || e.kind === 'brute' ? 3 : 1;
        danger += big / (1 + (e.x - x) ** 2 + (e.z - z) ** 2);
      }
      if (danger < best) {
        best = danger;
        bestX = x;
        bestZ = z;
      }
    }
  }
  return {x: bestX, z: bestZ};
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

  const groupRef = useRef<THREE.Group | null>(null);
  const setRef = useCallback(
    (node: THREE.Group | null) => {
      groupRef.current = node;
      registerRef(desc.id, node);
    },
    [desc.id, registerRef],
  );

  // A rival walks only while it's actually covering ground: not while it stands to shoot,
  // and not while it drops in during its entrance. The walk switches after a short hold so it doesn't flicker.
  // A ref, not state, so switching the walk doesn't re-render the champion.
  const rivalMovingRef = useRef(false);
  const rivalMotion = useRef({x: 0, z: 0, init: false, hold: 0, moving: false, air: false});
  useFrame((_, rawDt) => {
    const g = groupRef.current;
    if (desc.kind !== 'rival' || !g) return;
    const dt = Math.min(rawDt, 0.1);
    const m = rivalMotion.current;
    const moved = m.init ? Math.hypot(g.position.x - m.x, g.position.z - m.z) : 0;
    m.init = true;
    m.x = g.position.x;
    m.z = g.position.z;
    const airborne = g.position.y > 0.3;
    // Lands from its entrance with both weapons slammed down and a flare of wrath.
    const anim = rivalAnimRef.current;
    if (m.air && !airborne) {
      anim.leftSwing = 1;
      anim.rightSwing = 1;
      anim.wrath = 1;
    }
    m.air = airborne;
    anim.leftSwing = Math.max(0, anim.leftSwing - dt * 2.4);
    anim.rightSwing = Math.max(0, anim.rightSwing - dt * 2.4);
    anim.wrath = Math.max(0.4, anim.wrath - dt * 0.5);
    const want = !airborne && dt > 0 && moved / dt > 0.8 && moved < 3;
    m.hold = want === m.moving ? 0 : m.hold + dt;
    if (m.hold > 0.12) {
      m.moving = want;
      m.hold = 0;
      rivalMovingRef.current = want;
    }
  });

  return (
    <group ref={setRef}>
      {desc.kind === 'skeleton' && <SkeletonMesh3D seed={desc.seed} />}
      {desc.kind === 'goblin' && <GoblinMesh3D brute={false} seed={desc.seed} />}
      {desc.kind === 'brute' && <GoblinMesh3D brute={true} seed={desc.seed} />}
      {desc.kind === 'rival' && (
        <group scale={[1.18, 1.18, 1.18]}>
          <HeroModel
            classId={desc.classId ?? 'barbarian'}
            leftWeapon={desc.leftWeapon ?? 'battle_axe'}
            rightWeapon={desc.rightWeapon ?? 'flintlock'}
            ownedArmor={[]}
            animRef={rivalAnimRef}
            isMoving={false}
            movingRef={rivalMovingRef}
            rival={desc.name}
          />
        </group>
      )}
      {desc.kind === 'dragon' && <IgnisRexModel />}

      {/* World-Space HP Bar strictly for Rivals & Dragon Boss, gated cleanly with zIndexRange */}
      {showLabel && (desc.kind === 'rival' || desc.kind === 'dragon') && (
        <Html
          position={[0, desc.kind === 'dragon' ? 4.8 : 2.85, 0]}
          center
          zIndexRange={[10, 0]}>
          <div className="pointer-events-none select-none px-2 py-0.5 rounded bg-stone-950/85 border border-amber-400/70 text-center whitespace-nowrap shadow">
            <div className="text-[10px] font-bold text-amber-300 leading-tight">
              {desc.name}
            </div>
            <div className="w-24 h-1.5 bg-stone-800 rounded-full overflow-hidden mt-0.5">
              <div
                className="h-full bg-red-500 transition-all duration-100"
                style={{width: `${Math.max(0, Math.min(100, hpRatio * 100))}%`}}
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
  const {camera, size} = useThree();
  const arenaR = getConfig('arenaRadius');
  const stageIdx = Math.max(
    0,
    Math.min(ARENA_STAGES.length - 1, (gameState.level || 1) - 1),
  );
  const stageDef = ARENA_STAGES[stageIdx];
  // Gold changes on every pickup, so the stats key leaves it out: rebuilding them mid-stage would drop the level-up cards.
  const gearKey = JSON.stringify({...loadout, gold: 0});
  const heroStats = useMemo(() => withSurvivorStats(computeHeroStats(loadout)), [gearKey]);

  // Player RigidBody + Visual Group Refs
  const playerBodyRef = useRef<RapierRigidBody>(null);
  const playerGroupRef = useRef<THREE.Group>(null);
  const heroHpRef = useRef<HTMLDivElement>(null);
  const heroHpFillRef = useRef<HTMLDivElement>(null);
  // A ref, not state: as state, every start and stop re-rendered the whole scene.
  const playerMovingRef = useRef(false);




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
  // Sir Bumbles' sword swing and hit recoil (both decay 1 -> 0), plus the HP he had last frame.
  const allyAnimRef = useRef({swing: 0, hitFlash: 0, hp: 0});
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
    /** Seconds since he was last hit. */
    calm: 0,
  });


  // Discrete React enemy list (updated ONLY on wave spawn or enemy death)
  const [enemyDescs, setEnemyDescs] = useState<EnemyDescriptor[]>([]);
  // Bumped when a stage lays out a new set of breakable props, so the renderer rebuilds.
  const [breakablesVersion, setBreakablesVersion] = useState(0);
  const [bossHpRatio, setBossHpRatio] = useState(1);
  const bossHpRef = useRef(1);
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
  // Built once by useState: as a useRef argument, this object and all its pools
  // were built again and thrown away on every render.
  const [simStart] = useState(() => ({
    playerPos: new THREE.Vector3(0, 0, 8),
    velX: 0,
    velZ: 0,
    rotY: 0,
    // Facing the hero turns toward after each shot, and how long it holds it.
    aimRotY: 0,
    aimHold: 0,
    hp: heroStats.maxHp,
    maxHp: heroStats.maxHp,
    wrath: 0,
    leftCd: 0,
    rightCd: 0,
    specialCd: 0,
    invulnTimer: 0.6,
    hitCount: 0,
    // Seconds until the Bard's combo heal can fire again.
    healCd: 0,
    shakeTime: 0,
    shakeAmp: 0,
    waveIndex: 0,
    waveTransitionTimer: 0,
    // True until the stage init effect spawns wave 0. The first frames can run before that effect,
    // and an empty enemy list would otherwise read as a cleared stage.
    stageDone: true,
    bannerText: `STAGE ${stageDef.level}: ${stageDef.name.toUpperCase()}` as
      | string
      | null,
    bannerTimer: 2.6,
    bannerAccent: '#fbbf24',
    beeAlertCount: 0,
    hudTimer: 0,
    // Gold and score earned since the last flush to React (see flushRewards).
    pendingGold: 0,
    pendingScore: 0,
    rewardTimer: 0,
    enemies: [] as EnemyRuntime[],
    projectiles: Array.from({length: MAX_PROJ}, (): ProjectileRuntime => ({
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
      pierceLeft: 0,
      hitIds: [],
    })),
    bees: Array.from({length: MAX_BEES}, (): BeeRuntime => ({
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
    particles: Array.from({length: MAX_PARTICLES}, (): ParticleRuntime => ({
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
    rings: Array.from({length: MAX_RINGS}, (): RingRuntime => ({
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
  }));
  const simRef = useRef(simStart);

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
      // Fire-coloured sparks become licks of flame and embers (fireFx.ts).
      if (color === FIRE_ORANGE) {
        fireSparks(x, y, z, count, speed, size);
        return;
      }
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
      }
    },
    [],
  );

  // Helper: spawn projectile
  const spawnProjectile = useCallback(
    (opts: Omit<ProjectileRuntime, 'active' | 'pierceLeft' | 'hitIds'> & {pierceLeft?: number}) => {
      const pool = simRef.current.projectiles;
      for (let i = 0; i < pool.length; i++) {
        if (!pool[i].active) {
          const p = pool[i];
          Object.assign(p, opts, {active: true});
          p.pierceLeft = opts.pierce ? (opts.pierceLeft ?? PIERCE_FOES) : 0;
          p.hitIds.length = 0;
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
      // Minions come up from off-screen tunnels near the hero; champions enter on the
      // arena-centre side of the hero.
      const origin = simRef.current.playerPos;
      const towardCentre = Math.atan2(-origin.x, -origin.z);
      const waveTunnels = pickTunnels(origin.x, origin.z, getConfig('arenaRadius'), 3);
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
        const x = origin.x + Math.sin(angle) * dist;
        const z = origin.z + Math.cos(angle) * dist;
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

      // Each minion's spot is a tunnel mouth, given as an angle and distance from the hero.
      let mIdx = 0;
      const minionSpot = () => {
        const p = tunnelExit(waveTunnels[mIdx++ % waveTunnels.length], 1.8);
        return {angle: Math.atan2(p.x - origin.x, p.z - origin.z), dist: Math.hypot(p.x - origin.x, p.z - origin.z)};
      };


      for (let i = 0; i < wave.skeletons; i++) {
        const p = minionSpot();
        addEnemy('skeleton', 'Rattlebone Skeleton', 78 + stageDef.level * 15, p.angle, p.dist);
      }
      for (let i = 0; i < wave.goblins; i++) {
        const p = minionSpot();
        addEnemy('goblin', 'Sneaky Goblin', 58 + stageDef.level * 12, p.angle, p.dist);
      }
      for (let i = 0; i < wave.brutes; i++) {
        const p = minionSpot();
        addEnemy('brute', 'Goblin Bruiser', 165 + stageDef.level * 26, p.angle, p.dist);
      }


      

      // Bosses enter on the arena-centre side of the hero, tougher the more the hero has levelled up.
      const bossAngle = towardCentre;
      const championHp = (hp: number, mult = CHAMPION_HP_MULT) => Math.round(hp * mult * (1 + CHAMPION_HP_PER_LEVEL * (survivorLevel() - 1)));
      if (wave.rival) {
        addEnemy('rival', wave.rival.name, championHp(wave.rival.hp), bossAngle, 15, {
          classId: wave.rival.classId,
          leftWeapon: wave.rival.leftWeapon,
          rightWeapon: wave.rival.rightWeapon,
        });
      }
      if (wave.partner) {
        // The pair lands side by side, a few steps apart.
        addEnemy('rival', wave.partner.name, championHp(wave.partner.hp), bossAngle + 0.22, 15, {
          classId: wave.partner.classId,
          leftWeapon: wave.partner.leftWeapon,
          rightWeapon: wave.partner.rightWeapon,
        });
      }

      
      
      
      if (wave.boss) {
        addEnemy('dragon', wave.boss.name, championHp(wave.boss.hp, DRAGON_HP_MULT), bossAngle, 15);
      }






      // Later waves join the horde already in the arena.
      const sim = simRef.current;
      sim.enemies = waveIdx === 0 ? nextRuntime : [...sim.enemies.filter((e) => e.alive), ...nextRuntime];
      setEnemyDescs((prev) => (waveIdx === 0 ? nextDescs : [...prev, ...nextDescs]));

      // A champion joining mid-stage gets a cinematic entrance (one in the first wave is covered by the round intro).
      const champ = nextRuntime.find((e) => e.kind === 'rival' || e.kind === 'dragon');
      if (champ && waveIdx > 0) {
        startBossIntro({
          id: champ.id,
          name: wave.partner ? `${championShortName(champ.name)} & ${championShortName(wave.partner.name)}` : champ.name,
          title: champ.kind === 'dragon' ? 'The Final Boss' : wave.partner ? 'Rival Champions' : 'Rival Champion',
          accent: champ.kind === 'dragon' ? '#f97316' : '#ef4444',
          x: champ.x,
          z: champ.z,
          heroX: origin.x,
          heroZ: origin.z,
          big: champ.kind === 'dragon',
        });
        // The crowd parts round the landing spot (during the opening cut) so nothing blocks the shot.
        const clear = champ.kind === 'dragon' ? 14 : 9.5;
        for (const e of sim.enemies) {
          if (!e.alive || e.kind === 'rival' || e.kind === 'dragon') continue;
          const dx = e.x - champ.x;
          const dz = e.z - champ.z;
          const d = Math.hypot(dx, dz) || 0.01;
          if (d < clear) {
            e.x = champ.x + (dx / d) * clear;
            e.z = champ.z + (dz / d) * clear;
          }
        }
      }
      setBossHpRatio(1);
      bossHpRef.current = 1;




      

      const champion = wave.rival && wave.partner ? `${championShortName(wave.rival.name)} & ${championShortName(wave.partner.name)}` : wave.rival?.name ?? wave.boss?.name;
      if (waveIdx > 0) {
        simRef.current.bannerText = champion ? `${champion.toUpperCase()} ${wave.partner ? 'ENTER' : 'ENTERS'} THE ARENA!` : `WAVE ${waveIdx + 1} INCOMING!`;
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
    // The round intro's title card names the stage, so no banner here.
    sim.bannerText = null;
    sim.bannerTimer = 0;
    sim.rotY = 0;
    sim.aimHold = 0;
    sim.pendingGold = 0;
    sim.pendingScore = 0;
    sim.rewardTimer = 0;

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
    clearEnemyArrows();
    clearChestFx();

    // Reset Ally
    allyRef.current.active = allyEnabled;
    allyRef.current.x = -3.0;
    allyRef.current.z = 8.2;
    allyRef.current.maxHp = heroStats.hasSquireUpgrade ? 190 : 125;
    allyRef.current.hp = allyRef.current.maxHp;
    allyRef.current.respawnTimer = 0;

    
    
    
    resetSurvivor(stageDef);
    statStageStart(stageDef.level, loadout.classId, loadout.gold, loadout.shopLevels, sim);
    resetArenaLife();
    clearSpecialFx();
    clearFireFx();
    resetBreakables(arenaR, stageDef.level);
    setBreakablesVersion(breakablesLayoutVersion());
    spawnWave(0);
    startIntro(loadout.classId, PLAYER_SPAWN_POS[0], PLAYER_SPAWN_POS[2]);
    return () => {
      stopIntro();
      stopBossIntro();
    };
  }, [allyEnabled, heroStats.hasSquireUpgrade, heroStats.maxHp, loadout.classId, spawnWave, stageDef]);


  // Hands the gold and score earned since the last call to React in one update each.
  const flushRewards = useCallback(() => {
    const sim = simRef.current;
    if (sim.pendingGold > 0) {
      onAddGold(sim.pendingGold);
      sim.pendingGold = 0;
    }
    if (sim.pendingScore > 0) {
      const add = sim.pendingScore;
      sim.pendingScore = 0;
      setGameState((prev) => ({...prev, score: prev.score + add}));
    }
  }, [onAddGold, setGameState]);

  // Helper: damage an enemy and handle death / score / gold / wrath
  const damageEnemy = useCallback(
    (
      e: EnemyRuntime,
      rawDamage: number,
      knockX: number,
      knockZ: number,
      knockStrength: number,
      isFromPlayer: boolean,
      source?: 'bee',
    ) => {
      if (!e.alive) return;
      // A Shield Bearer's barrel soaks up most of a hit from the front, and isn't pushed back by it.
      if (isFromPlayer && shieldBlocks(e, knockX, knockZ)) {
        spawnParticles(e.x - Math.sin(e.rotY) * 0.55, 1.1, e.z - Math.cos(e.rotY) * 0.55, '#e5e7eb', 4, 4, 0.1);
        if (soundCueDue()) gameAudio.playShieldBlock();
        rawDamage *= SHIELD_CHIP;
        knockStrength = 0;
      }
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
        // Bard passive: every 4th hit heals +4 HP, at most once a second, so piercing chords through a crowd can't heal non-stop.
        if (loadout.classId === 'bard' && sim.hitCount % 4 === 0 && sim.healCd <= 0) {
          sim.healCd = 1.0;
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

      dmg *= championOpenMult(e);
      e.hp -= Math.round(dmg);
      e.hitFlash = 0.14;
      statHit(Math.round(dmg), isCrit, e.hp + Math.round(dmg));
      pushHitNumber(
        e.x,
        e.kind === 'dragon' ? 3.6 : e.kind === 'rival' || e.kind === 'brute' ? 2.7 : 2.1,
        e.z,
        Math.round(dmg),
        isCrit ? 'crit' : source === 'bee' ? 'bee' : isFromPlayer ? 'hit' : 'ally',
        e.id,
      );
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

      if (e.hp <= 0) {
        e.alive = false;
        e.hp = 0;
        // Added up here and handed to React a couple of times a second (flushRewards):
        // a state update per knockout re-rendered the whole scene dozens of times a second.
        sim.pendingGold += Math.round(e.goldValue * getConfig('goldMultiplier'));
        sim.pendingScore += e.scoreValue;
        gameAudio.playCoinPickup();
        spawnParticles(e.x, 1.3, e.z, '#fbbf24', 16, 6.5, 0.24);
        onSurvivorKill(e);
        feelOnKill(e.kind);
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
    [heroStats.critChance, heroStats.damageMult, loadout.classId, spawnParticles, spawnRing],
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
          // Rivals and the dragon win over nearby horde unless an add is right on top of the hero.
          const bossWeight = e.kind === 'rival' || e.kind === 'dragon' ? 0.4 : 1;
          const score = dist * (1.35 - Math.max(0, dot) * 0.5) * bossWeight;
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
      return {dirX: fwdX, dirZ: fwdZ, rotY: fallbackRotY};
    },
    [assistOnRef],
  );

  // Helper: perform a Left or Right hand weapon attack
  const fireHandWeapon = useCallback(
    (hand: 'left' | 'right', weaponId: WeaponId, usingTouch: boolean) => {
      const sim = simRef.current;
      const w = WEAPONS[weaponId];
      // Auto-fire has just pointed the aim at its target; manual fire aims from the current facing.
      const aimFrom = sim.aimHold > 0 ? sim.aimRotY : sim.rotY;
      const aim = computeAimDirection(aimFrom, Math.max(w.range + 4, 15), usingTouch);
      sim.aimRotY = aim.rotY;
      sim.aimHold = AIM_HOLD_SEC;

      if (hand === 'left') {
        heroAnimRef.current.leftSwing = 1.0;
        sim.leftCd = w.cooldown / heroStats.attackSpeedMult;
      } else {
        heroAnimRef.current.rightSwing = 1.0;
        sim.rightCd = w.cooldown / heroStats.attackSpeedMult;
      }

      // Each weapon's own sound, shake and shot shape (weaponShots.ts)
      const shot = shotStyle(weaponId);
      playShotSound(shot.sound);
      if (shot.shake > 0) {
        sim.shakeTime = Math.max(sim.shakeTime, 0.1);
        sim.shakeAmp = Math.max(sim.shakeAmp, shot.shake);
      }
      // Healing weapons (the Bard's harp, the Paladin's bell) mend the hero, and Sir Bumbles twice as much.
      if (shot.heal > 0) {
        sim.hp = Math.min(sim.maxHp, sim.hp + shot.heal);
        const ally = allyRef.current;
        if (ally.active && ally.hp > 0) ally.hp = Math.min(ally.maxHp, ally.hp + shot.heal * 2);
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
        const kbMult = loadout.classId === 'monk' ? 1.15 : 1.0;
        for (const e of sim.enemies) {
          if (!e.alive) continue;
          const dx = e.x - sim.playerPos.x;
          const dz = e.z - sim.playerPos.z;
          const dist = Math.hypot(dx, dz);
          if (dist <= w.range + e.radius) {
            const dot = dist > 0.01 ? (dx * aim.dirX + dz * aim.dirZ) / dist : 1;
            if (dot > shot.arc || (dist < 1.8 && shot.arc < 0.5)) {
              damageEnemy(e, w.damage, dx, dz, w.knockback * kbMult, true);
            }
          }
        }
        hitBreakablesInArc(sim.playerPos.x, sim.playerPos.z, aim.dirX, aim.dirZ, w.range, w.damage * heroStats.damageMult);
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
            damage: w.damage * 0.45,
            knockback: 3.5,
            life: 0.42,
            color: CHI_WAVE,
            scale: 0.42,
            beeChance: heroStats.hasBeesEverywhere ? 0.45 : 0,
            pierce: true,
            pierceLeft: 1,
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

        // Fan the weapon's shots out around the aim (most weapons fire one).
        for (let k = 0; k < shot.count; k++) {
          const a = (k - (shot.count - 1) / 2) * shot.spread;
          const dirX = aim.dirX * Math.cos(a) - aim.dirZ * Math.sin(a);
          const dirZ = aim.dirX * Math.sin(a) + aim.dirZ * Math.cos(a);
          spawnProjectile({
            fromPlayer: true,
            x: originX,
            y: 1.18,
            z: originZ,
            vx: dirX * w.projectileSpeed,
            vz: dirZ * w.projectileSpeed,
            radius: shot.radius,
            damage: w.damage,
            knockback: w.knockback,
            life: w.range / Math.max(1, w.projectileSpeed),
            color: w.accentColor,
            scale: shot.scale,
            beeChance: beeChance / shot.count,
            pierce: shot.pierce,
            pierceLeft: shot.pierceFoes,
            explosive: shot.explosive,
          });
        }

        spawnParticles(originX, 1.15, originZ, w.accentColor, 5, 4, 0.14);
      }
    },
    [
      computeAimDirection,
      damageEnemy,
      heroStats.attackSpeedMult,
      heroStats.damageMult,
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
      statSpecial();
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
        spawnParticles(px, 0.6, pz, '#fb923c', 22, 8, 0.25);
        hitStop(0.07);
        for (const e of sim.enemies) {
          if (!e.alive) continue;
          const dx = e.x - px;
          const dz = e.z - pz;
          if (Math.hypot(dx, dz) <= 6.8 + e.radius) {
            damageEnemy(e, 44 * mult, dx, dz, 12, true);
            e.stunTimer = 0.65;
          }
        }
        hitBreakablesInRadius(px, pz, 6.8, 44 * mult);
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
      } else if (cls === 'bard') {
        gameAudio.playPowerupChime();
        sim.hp = Math.min(sim.maxHp, sim.hp + Math.round(16 * mult));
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
            damageEnemy(e, 30 * mult, dx, dz, 6, true);
            e.stunTimer = 0.7;
          }
        }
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
      } else if (cls === 'rogue') {
        gameAudio.playSwordClash();
        // Vanish in a puff of smoke with a small blast that shoves the nearest foes back.
        smokePuff(px, 1.0, pz, 1.6, 12);
        spawnRing(px, pz, 3.4, '#94a3b8', 0.3, false);
        for (const e of sim.enemies) {
          if (!e.alive) continue;
          const dx = e.x - px;
          const dz = e.z - pz;
          if (Math.hypot(dx, dz) <= 3.4 + e.radius) {
            damageEnemy(e, 16 * mult, dx, dz, 8, true);
            e.stunTimer = Math.max(e.stunTimer, 0.5);
          }
        }
        hitBreakablesInRadius(px, pz, 3.4, 16 * mult);
        // Blink the way the player is steering, to the quietest spot that way, then throw the blades back at the crowd.
        const body = playerBodyRef.current;
        if (body && isBodyAlive(body)) {
          const spot = safestBlinkSpot(sim.enemies, px, pz, arenaR - 1.6, _lastMoveDir.x, _lastMoveDir.z);
          body.setTranslation({x: spot.x, y: 0.1, z: spot.z}, true);
          sim.playerPos.set(spot.x, 0.1, spot.z);
          smokePuff(spot.x, 1.0, spot.z, 1.0, 7);
        }
        const aim = computeAimDirection(sim.rotY, 20, usingTouch);
        sim.aimRotY = aim.rotY;
        sim.aimHold = AIM_HOLD_SEC;
        sim.invulnTimer = Math.max(sim.invulnTimer, 0.9);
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
            life: 0.8,
            color: BLINK_BLADE,
            scale: 0.34,
            beeChance: heroStats.hasBeesEverywhere ? 0.45 : 0,
            pierce: true,
            pierceLeft: 3,
            explosive: false,
          });
        }
      } else {
        // Monk: Chi Hurricane Palm
        gameAudio.playChiptuneExplosion();
        const aim = computeAimDirection(sim.rotY, 16, usingTouch);
        sim.aimRotY = aim.rotY;
        sim.aimHold = AIM_HOLD_SEC;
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
            color: CHI_WAVE,
            scale: 0.62,
            beeChance: heroStats.hasBeesEverywhere ? 0.45 : 0,
            pierce: true,
            pierceLeft: 5,
            explosive: false,
          });
        }
      }
      // The move's own look: a shockwave, sound rings, a pillar of light, a tornado... (specialFx.ts)
      heroSpecialFx(cls, px, pz, sim.playerPos.x, sim.playerPos.z, sim.aimRotY);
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
      statHurt(dmg);
      sim.invulnTimer = 0.42;
      heroAnimRef.current.hitFlash = 1;
      // Getting hit makes the Barbarian MADDER!
      sim.wrath = Math.min(
        1,
        sim.wrath + (loadout.classId === 'barbarian' ? 0.24 : 0.1),
      );
      heroAnimRef.current.wrath = sim.wrath;
      sim.shakeTime = 0.18;
      sim.shakeAmp = 0.28;
      gameAudio.playGeneralDamage();
      spawnParticles(sim.playerPos.x, 1.3, sim.playerPos.z, '#fde68a', 9, 5, 0.18);
      feelOnPlayerHit();

      if (sim.hp <= 0) {
        sim.stageDone = true;
        flushRewards();
        setGameState((prev) => ({...prev, status: 'GAME_OVER'}));
      }
    },
    [assistOnRef, heroStats.defense, loadout.classId, setGameState, spawnParticles, flushRewards],
  );

  // Edge-trigger Escape key for pausing cleanly without changing primary gameState.status
  const lastCancelRef = useRef(false);
  const lastSpecialKeyRef = useRef(false);

  // Main Per-Frame Simulation Loop
  useFrame(({clock}, delta) => {
    const input = inputRef.current;
    if (input) {
      const cancelPressed = input.actions.cancel;
      if (cancelPressed && !lastCancelRef.current) {
        const currentStatus = gameStateRef.current.status;
        if (currentStatus === 'PLAYING') {
          onTogglePause();
        } else if (currentStatus === 'START') {
          exitChat({}).catch(() => {});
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
    const dt = feelTimeScale(Math.min(delta, 0.08));

    // Idle scenic orbit on START / Armory / Victory / Game Over
    if (gameState.status !== 'PLAYING' || isPaused) {
      if (gameState.status === 'START') {
        const t = clock.getElapsedTime() * 0.25;
        camera.position.set(Math.sin(t) * 14, 9.5, Math.cos(t) * 14);
        camera.lookAt(0, 1.4, 2);
      }
      return;
    }

    // Round intro: the cinematic and countdown run instead of the fight until GO.
    if (introActive()) {
      const introBody = playerBodyRef.current;
      if (introBody && isBodyAlive(introBody)) {
        introBody.setLinvel({x: 0, y: introBody.linvel().y, z: 0}, true);
      }
      followCameraTarget(
        sim.playerPos.x,
        sim.playerPos.z,
        0,
        0,
        aspect,
        stageDef.mode === 'boss' ? 1.15 : 1.0,
        _introGame.pos,
        _introGame.look,
      );
      const pose = updateIntro(dt, _introGame, _introCam);
      // The shot, bee and spark meshes only update in the fight, so shots fired just before the intro hung frozen beside the hero.
      for (const p of sim.projectiles) p.active = false;
      for (const b of sim.bees) b.active = false;
      for (const p of sim.particles) p.active = false;
      if (projMeshRef.current) projMeshRef.current.visible = false;
      if (beeMeshRef.current) beeMeshRef.current.visible = false;
      if (partMeshRef.current) partMeshRef.current.visible = false;
      _camFocus.set(sim.playerPos.x, 0, sim.playerPos.z);
      if (heroHpRef.current) heroHpRef.current.style.opacity = '0';
      camera.position.copy(_introCam.pos);
      camera.lookAt(_introCam.look);
      const anim = heroAnimRef.current;
      anim.leftSwing = Math.max(0, anim.leftSwing - dt * 4.2);
      anim.rightSwing = Math.max(0, anim.rightSwing - dt * 4.2);
      anim.shieldTime = Math.max(0, anim.shieldTime - dt);
      const introGroup = playerGroupRef.current;
      if (introGroup) {
        if (pose) {
          // Squash keeps the volume roughly the same: shorter and wider.
          const wide = pose.scale * (1 + (1 - pose.squash) * 0.6);
          introGroup.visible = pose.visible;
          introGroup.position.set(pose.x, pose.y, pose.z);
          introGroup.rotation.set(pose.rotX, sim.rotY + pose.rotY, 0);
          introGroup.scale.set(wide, pose.scale * pose.squash, wide);
          if (pose.swingLeft) anim.leftSwing = 1;
          if (pose.swingRight) anim.rightSwing = 1;
          if (pose.shield) anim.shieldTime = Math.max(anim.shieldTime, 0.3);
          playerMovingRef.current = pose.walking;
        } else {
          // GO: hand the hero back to the fight.
          introGroup.visible = true;
          introGroup.position.set(0, 0, 0);
          introGroup.rotation.set(0, sim.rotY, 0);
          introGroup.scale.set(1, 1, 1);
          playerMovingRef.current = false;
        }
      }
      // The waiting horde turns to watch the hero arrive.
      for (const e of sim.enemies) {
        if (e.alive) e.rotY = Math.atan2(sim.playerPos.x - e.x, sim.playerPos.z - e.z) + Math.PI;
      }
      crowdRef.current?.sync(sim.enemies, dt);
      const introAlly = allyRef.current;
      if (allyGroupRef.current) {
        // Out of the close-up: dropped below the floor, so its name tag leaves the shot too.
        const allyShown = pose?.allyVisible ?? true;
        allyGroupRef.current.visible = introAlly.active && allyShown;
        allyGroupRef.current.position.set(introAlly.x, allyShown ? 0 : -60, introAlly.z);
      }
      return;
    }
    // Lets the GO fade out and the last intro sparkles settle.
    updateIntro(dt, _introGame, _introCam);

    // Champion entrance: the cinematic runs instead of the fight until the camera is back on the hero.
    if (bossIntroActive()) {
      const body = playerBodyRef.current;
      if (body && isBodyAlive(body)) body.setLinvel({x: 0, y: body.linvel().y, z: 0}, true);
      sim.velX = 0;
      sim.velZ = 0;
      followCameraTarget(_camFocus.x, _camFocus.z, 0, 0, aspect, stageDef.mode === 'boss' ? 1.15 : 1.0, _introGame.pos, _introGame.look);
      const shot = updateBossIntro(dt, _introGame, _introCam);
      camera.position.copy(_introCam.pos);
      camera.lookAt(_introCam.look);
      // A pair makes its entrance together.
      const entrance = entranceGroup(sim.enemies, bossIntroTargetId());
      const champ = entrance[0];
      for (const champ of entrance) {
        const champGroup = enemyGroupsRef.current.get(champ.id);
        if (!champGroup) continue;
        const squash = shot?.squash ?? 1;
        // Faces the camera for its entrance (the shot is from the far side, so facing the hero showed its back),
        // spinning down and leaning into the landing, then turns to the hero as the camera swings back.
        const faceCam = Math.atan2(camera.position.x - champ.x, camera.position.z - champ.z) + Math.PI;
        const faceHero = Math.atan2(sim.playerPos.x - champ.x, sim.playerPos.z - champ.z) + Math.PI;
        const turn = ((((faceHero - faceCam) % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
        champ.rotY = faceCam + turn * (shot?.faceHero ?? 1);
        champGroup.position.set(champ.x + (shot?.dx ?? 0), shot?.bossY ?? 0, champ.z + (shot?.dz ?? 0));
        champGroup.rotation.order = 'YXZ';
        champGroup.rotation.set(shot?.lean ?? 0, champ.rotY + (shot?.spin ?? 0), 0);
        champGroup.scale.set(1 + (1 - squash) * 0.6, squash, 1 + (1 - squash) * 0.6);
      }
      // Everyone stops to look at the champion.
      if (champ) {
        for (const e of sim.enemies) {
          if (e.alive && !entrance.includes(e)) e.rotY = Math.atan2(champ.x - e.x, champ.z - e.z) + Math.PI;
        }
      }
      crowdRef.current?.sync(sim.enemies, dt);
      playerMovingRef.current = false;
      return;
    }

    // Survivor loop: crystals, spawning, and a full stop while the upgrade card is open.
    if (updateSurvivor(sim, dt, arenaR)) return;

    // Timers & cooldowns
    sim.leftCd = Math.max(0, sim.leftCd - dt);
    sim.rightCd = Math.max(0, sim.rightCd - dt);
    sim.specialCd = Math.max(0, sim.specialCd - dt);
    sim.invulnTimer = Math.max(0, sim.invulnTimer - dt);
    sim.healCd = Math.max(0, sim.healCd - dt);
    sim.wrath = Math.max(0, sim.wrath - dt * 0.035);
    heroAnimRef.current.wrath = sim.wrath;
    heroAnimRef.current.leftSwing = Math.max(0, heroAnimRef.current.leftSwing - dt * 4.2);
    heroAnimRef.current.rightSwing = Math.max(0, heroAnimRef.current.rightSwing - dt * 4.2);
    heroAnimRef.current.shieldTime = Math.max(0, heroAnimRef.current.shieldTime - dt);
    heroAnimRef.current.hitFlash = Math.max(0, heroAnimRef.current.hitFlash - dt * 3);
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
    // Its own function so the browser can optimize it: the whole frame loop is too big to optimize as one.
    const stepHeroMovement = () => {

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
    if (moveLenSq > 0.04) _lastMoveDir.copy(_moveDir).normalize();

    // Face the last target for a moment after each shot, otherwise face the way
    // the hero is walking. Both turns ease in, so the hero never snaps round.
    sim.aimHold = Math.max(0, sim.aimHold - dt);
    const aiming = sim.aimHold > 0;
    if (aiming || isMovingNow) {
      const targetRotY = aiming
        ? sim.aimRotY
        : Math.atan2(_moveDir.x, _moveDir.z) + Math.PI;
      const turn =
        THREE.MathUtils.euclideanModulo(
          targetRotY - sim.rotY + Math.PI,
          Math.PI * 2,
        ) - Math.PI;
      const rate = aiming ? AIM_TURN_RATE : MOVE_TURN_RATE;
      const maxTurn = TURN_MAX_SPEED * dt;
      sim.rotY += THREE.MathUtils.clamp(turn * Math.min(1, rate * dt), -maxTurn, maxTurn);
    }
    playerMovingRef.current = isMovingNow;

    const smoothRate = getConfig('moveSmoothRate');
    sim.velX = approach(sim.velX, _moveDir.x * heroStats.speed, smoothRate, dt);
    sim.velZ = approach(sim.velZ, _moveDir.z * heroStats.speed, smoothRate, dt);

    if (body && pGroup && isBodyAlive(body)) {
      const curVel = body.linvel();
      body.setLinvel(toVec3({x: sim.velX, y: curVel.y, z: sim.velZ}), true);
      const t = body.translation();
      // Keep cleanly within colosseum bounds
      const dist = Math.hypot(t.x, t.z);
      if (dist > arenaR - 1.0) {
        const clampedX = (t.x / dist) * (arenaR - 1.0);
        const clampedZ = (t.z / dist) * (arenaR - 1.0);
        body.setTranslation({x: clampedX, y: Math.max(0, t.y), z: clampedZ}, true);
        sim.playerPos.set(clampedX, Math.max(0, t.y), clampedZ);
      } else {
        sim.playerPos.set(t.x, Math.max(0, t.y), t.z);
      }
      // Props are solid: slide the hero round them.
      if (pushOutOfBreakables(sim.playerPos, 0.6)) {
        body.setTranslation({x: sim.playerPos.x, y: sim.playerPos.y, z: sim.playerPos.z}, true);
      }
      pGroup.rotation.y = sim.rotY;
    }

    };
    stepHeroMovement();

    // -----------------------------------------------------------------------
    // 2. Dual-Hand Combat & Special Move Inputs (Keyboard + Mouse + Touch)
    // -----------------------------------------------------------------------
    const stepHands = () => {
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

    // Auto-fire each hand at the nearest enemy in its weapon's range.
    const autoLeft =
      !wantLeft && sim.leftCd <= 0 && survivorAutoAim(sim, WEAPONS[loadout.leftWeapon].range + 0.5);
    const autoRight =
      !wantRight && sim.rightCd <= 0 && survivorAutoAim(sim, WEAPONS[loadout.rightWeapon].range + 0.5);
    if ((wantLeft || autoLeft) && sim.leftCd <= 0) {
      fireHandWeapon('left', loadout.leftWeapon, touch.usingTouch);
    }
    if ((wantRight || autoRight) && sim.rightCd <= 0) {
      fireHandWeapon('right', loadout.rightWeapon, touch.usingTouch);
    }
    if (wantSpecial) {
      triggerSpecialMove(touch.usingTouch);
    }

    };
    stepHands();

    // -----------------------------------------------------------------------
    // 3. AI Ally Companion (Sir Bumbles)
    // -----------------------------------------------------------------------
    const ally = allyRef.current;
    const stepAlly = () => {
    if (ally.active && allyGroupRef.current) {
      // Any HP he lost since last frame plays a hit; respawns and heals only go up.
      const allyAnim = allyAnimRef.current;
      allyAnim.swing = Math.max(0, allyAnim.swing - dt * 4.2);
      allyAnim.hitFlash = Math.max(0, allyAnim.hitFlash - dt * 3);
      if (ally.hp < allyAnim.hp && ally.hp > 0) allyAnim.hitFlash = 1;
      allyAnim.hp = ally.hp;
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
            allyAnim.swing = 1;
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
        pushOutOfBreakables(ally, 0.5);
        allyGroupRef.current.position.set(ally.x, 0, ally.z);
        allyGroupRef.current.rotation.y = ally.rotY;
      }
    }

    };
    stepAlly();

    // -----------------------------------------------------------------------
    // 4. Enemy AI, Telegraphed Attacks & Boss Patterns
    // -----------------------------------------------------------------------
    const assistSpeedMult = assistOnRef.current ? 0.85 : 1.0;
    const assistTelegraphMult = assistOnRef.current ? 1.22 : 1.0;
    let aliveCount = 0;
    const stepEnemies = () => {
    _enemyGrid.rebuild(sim.enemies);
    // Damage and effects for the newer horde kinds' moves (enemyKinds.ts).
    const hurtAlly = (dmg: number) => {
      ally.hp = Math.max(0, ally.hp - dmg * ALLY_DAMAGE_TAKEN);
      ally.calm = 0;
      if (ally.hp <= 0) ally.respawnTimer = 6.0;
    };
    const kindFx: KindFx = {
      telegraph: assistTelegraphMult,
      speed: assistSpeedMult,
      scale: survivorDamageScale,
      hitTarget: (dmg, toAlly) => (toAlly && ally.hp > 0 ? hurtAlly(dmg) : damagePlayer(dmg)),
      blast: (x, z, r, dmg) => {
        if (Math.hypot(sim.playerPos.x - x, sim.playerPos.z - z) <= r + 0.45) damagePlayer(dmg);
        if (ally.active && ally.hp > 0 && Math.hypot(ally.x - x, ally.z - z) <= r + 0.45) hurtAlly(dmg);
      },
      hurtFoes: (src, x, z, r, dmg) => {
        for (const o of sim.enemies) {
          if (o.alive && o !== src && Math.hypot(o.x - x, o.z - z) <= r + o.radius) damageEnemy(o, dmg, o.x - x, o.z - z, 6, false);
        }
      },
      arrow: spawnEnemyArrow,
      ring: spawnRing,
      puff: spawnParticles,
      burstSound: () => gameAudio.playChiptuneExplosion(),
      shootSound: () => gameAudio.playCrispClick(),
    };
    // The champions' moves (championMoves.ts). They hit softer on early stages and harder towards the dragon.
    const champHit = 0.75 + 0.05 * stageDef.level;
    const champCtx: ChampCtx = {
      dt,
      px: sim.playerPos.x,
      pz: sim.playerPos.z,
      pvx: sim.velX,
      pvz: sim.velZ,
      arenaR,
      level: stageDef.level,
      telegraph: assistTelegraphMult,
      speed: assistSpeedMult,
      enemies: sim.enemies,
      blast: (x, z, r, dmg) => kindFx.blast(x, z, r, dmg * champHit),
      shot: (x, z, vx, vz, dmg, color, size, life) =>
        spawnProjectile({fromPlayer: false, x, y: 1.2, z, vx, vz, radius: size, damage: dmg * champHit, knockback: 3, life, color, scale: size, beeChance: 0, pierce: false, explosive: false}),
      ring: spawnRing,
      puff: spawnParticles,
      shake: (sec, amp) => {
        sim.shakeTime = Math.max(sim.shakeTime, sec);
        sim.shakeAmp = Math.max(sim.shakeAmp, amp);
      },
      banner: (text, accent) => {
        sim.bannerText = text;
        sim.bannerAccent = accent;
        sim.bannerTimer = 2.2;
      },
    };
    // Sir Bumbles only draws a few foes at a time, and recovers between scrapes.
    let allyAttackers = 0;
    ally.calm += dt;
    if (ally.active && ally.hp > 0 && ally.calm > ALLY_CALM_SEC) ally.hp = Math.min(ally.maxHp, ally.hp + ALLY_REGEN * dt);

    for (let i = 0; i < sim.enemies.length; i++) {
      const e = sim.enemies[i];
      if (!e.alive) continue;

      if (e.fleeing) {
        // Scattering: run to the tunnel without attacking, and leave the arena down it.
        const fx = (e.exitX ?? e.x) - e.x;
        const fz = (e.exitZ ?? e.z) - e.z;
        const fd = Math.hypot(fx, fz);
        e.fleeTimer = (e.fleeTimer ?? 6) - dt;
        if (fd < 0.9 || e.fleeTimer <= 0) {
          e.alive = false;
          spawnParticles(e.x, 0.4, e.z, '#a8a29e', 5, 3, 0.16);
          continue;
        }
        e.x += (fx / fd) * e.speed * 1.35 * dt + e.vx * dt;
        e.z += (fz / fd) * e.speed * 1.35 * dt + e.vz * dt;
        e.vx *= Math.exp(-9 * dt);
        e.vz *= Math.exp(-9 * dt);
        e.rotY = Math.atan2(fx, fz) + Math.PI;
        e.hitFlash = Math.max(0, e.hitFlash - dt);
        continue;
      }
      aliveCount++;


      // Knockback velocity decay
      e.x += e.vx * dt;
      e.z += e.vz * dt;
      // Props are solid for enemies too; they slide round them.
      pushOutOfBreakables(e, e.radius * 0.8);
      e.vx *= Math.exp(-9 * dt);
      e.vz *= Math.exp(-9 * dt);
      e.hitFlash = Math.max(0, e.hitFlash - dt);
      e.attackCd = Math.max(0, e.attackCd - dt);

      const champ = e.kind === 'rival' || e.kind === 'dragon';
      if (champ) {
        driveChampion(e, champCtx);
      } else if (e.stunTimer > 0) {
        e.stunTimer -= dt;
      } else {
        // Choose target (Player or AI Ally if closer)
        let targetX = sim.playerPos.x;
        let targetZ = sim.playerPos.z;
        let targetingAlly = false;
        const distPlayer = Math.hypot(targetX - e.x, targetZ - e.z);
        if (ally.active && ally.hp > 0 && e.kind !== 'rival') {
          const distAlly = Math.hypot(ally.x - e.x, ally.z - e.z);
          if (distAlly < distPlayer * 0.85 && allyAttackers < ALLY_MAX_ATTACKERS) {
            allyAttackers++;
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

        // The newer horde kinds (archers, bats, bombers, shield bearers) move and attack in enemyKinds.ts.
        const kindDone = updateEnemyKind(e, dx, dz, dist, sepX, sepZ, targetingAlly, kindFx, dt);

        const desiredDist = e.radius + 0.95;

        if (kindDone) {
          // Already moved.
        } else if (dist > desiredDist) {
          // Cap the step at the enemy's own speed, so a crowd pushing from behind can't
          // carry the front runners faster than the hero can run.
          const top = e.speed * assistSpeedMult;
          let mx = (dx / dist) * top + sepX;
          let mz = (dz / dist) * top + sepZ;
          const m = Math.hypot(mx, mz);
          if (m > top) {
            mx *= top / m;
            mz *= top / m;
          }
          e.x += mx * dt;
          e.z += mz * dt;
        } else {
          e.x += sepX * dt;
          e.z += sepZ * dt;
        }

        
        // Trigger Attacks
        if (!kindDone && e.attackCd <= 0) {
          if (dist <= e.radius + 1.55) {
            e.attackCd = e.kind === 'goblin' ? 1.15 : 1.45;
            const dmg = e.kind === 'brute' ? 23 : e.kind === 'skeleton' ? 15 : 12;
            if (targetingAlly && ally.hp > 0) {
              ally.hp = Math.max(0, ally.hp - dmg * survivorDamageScale(e) * ALLY_DAMAGE_TAKEN);
              ally.calm = 0;
              if (ally.hp <= 0) ally.respawnTimer = 6.0;
            } else {
              damagePlayer(dmg * survivorDamageScale(e));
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
        if (champ) poseChampion(e, g);
      }
    }

    crowdRef.current?.sync(sim.enemies, dt);

    };
    stepEnemies();

    // -----------------------------------------------------------------------
    // 5. Update Projectiles + Bee-Morphing Magic!
    // -----------------------------------------------------------------------
    const stepShots = () => {
    const projMesh = projMeshRef.current;
    if (projMesh) projMesh.visible = true;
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
            if (p.pierce && p.hitIds.includes(e.id)) continue;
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
            if (!p.pierce || p.pierceLeft <= 0) {
              p.active = false;
              break;
            }
            p.pierceLeft -= 1;
            p.damage *= PIERCE_FALLOFF;
            p.hitIds.push(e.id);
          }
        }
        // Shots that miss every enemy can still break a prop.
        if (p.active && hitBreakableAt(p.x, p.z, p.radius, p.damage * heroStats.damageMult)) {
          if (p.explosive) hitBreakablesInRadius(p.x, p.z, 3.6, p.damage * 0.55);
          spawnParticles(p.x, 1.0, p.z, p.color, 4, 3.5, 0.13);
          p.active = false;
        }
      } else {
        // Enemy projectile vs Player / Ally; props in the way soak it up, so pillars work as cover.
        if (breakableBlocks(p.x, p.z, p.radius, p.damage)) {
          spawnParticles(p.x, 1.0, p.z, '#e7d3b1', 4, 3, 0.13);
          p.active = false;
        } else if (Math.hypot(sim.playerPos.x - p.x, sim.playerPos.z - p.z) <= p.radius + 0.6) {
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
          // Fire shots are drawn as flames instead (fireFx.ts), tomahawks as spinning tomahawks (tomahawkShots.tsx), and the Rogue's blades and bolts as daggers and bolts (rogueShots.tsx), and chi rings as three trailing rings (chiRingShots.tsx).
          const ps = isFireShot(p) || isTomahawkShot(p) || isRogueShot(p) || isChiRingShot(p) ? 0 : p.scale;
          _dummyObj.position.set(p.x, p.y, p.z);
          _dummyObj.scale.set(ps, ps, ps);
          _dummyObj.rotation.set(0, Math.atan2(p.vx, p.vz), 0);
          _dummyObj.updateMatrix();
          projMesh.setMatrixAt(i, _dummyObj.matrix);
          projMesh.setColorAt(i, cachedColor(p.color));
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
    stepEnemyArrows(dt, arenaR, sim.playerPos, ally, damagePlayer, (dmg) => {
      ally.hp = Math.max(0, ally.hp - dmg * 0.7);
      if (ally.hp <= 0) ally.respawnTimer = 6.0;
    }, spawnParticles);

    // Pay out props that broke this frame and puff out their debris.
    updateBreakables(dt);
    for (const b of takeBrokenProps()) {
      const def = BREAKABLES[b.kind];
      const big = b.kind === 'pillar' || b.kind === 'goldVein' || b.kind === 'crystal';
      spawnParticles(b.x, 0.8, b.z, def.debris[0], big ? 16 : 9, big ? 6 : 4.5, big ? 0.3 : 0.22);
      spawnParticles(b.x, 0.6, b.z, def.debris[1], big ? 10 : 6, 3.5, 0.2);
      spawnRing(b.x, b.z, b.radius + 1.4, '#f5e6c8', 0.35, false);
      if (def.gold > 0) {
        sim.pendingGold += Math.round(def.gold * getConfig('goldMultiplier'));
        gameAudio.playCoinPickup();
      }
      if (def.xp > 0) dropSurvivorXp(b.x, b.z, def.xp);
      if (b.kind === 'chest') openChest(b.x, b.z, sim, spawnParticles, spawnRing);
      if (def.heal > 0 && sim.hp > 0) {
        sim.hp = Math.min(sim.maxHp, sim.hp + def.heal);
        spawnParticles(sim.playerPos.x, 1.4, sim.playerPos.z, '#4ade80', 8, 3, 0.16);
      }
      if (big) {
        gameAudio.playChiptuneExplosion();
        // Only shakes when it's close: a pillar crumbling across the arena shouldn't rattle the camera.
        const near = Math.max(0, 1 - Math.hypot(b.x - sim.playerPos.x, b.z - sim.playerPos.z) / 12);
        if (near > 0) {
          sim.shakeTime = Math.max(sim.shakeTime, 0.2);
          sim.shakeAmp = Math.max(sim.shakeAmp, 0.25 * near);
        }
      }
    }


    };
    stepShots();

    // -----------------------------------------------------------------------
    // 6. Update Buzzing Homing 3D Bees!
    // -----------------------------------------------------------------------
    const stepBees = () => {
    const beeMesh = beeMeshRef.current;
    if (beeMesh) beeMesh.visible = true;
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
            damageEnemy(target, b.damage, dx, dz, 1.8, true, 'bee');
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
          beeMesh.setColorAt(i, cachedColor(i % 2 === 0 ? '#facc15' : '#eab308'));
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

    };
    stepBees();

    // -----------------------------------------------------------------------
    // 7. Update Particles & Telegraph / Shockwave Rings
    // -----------------------------------------------------------------------
    const stepParticlesAndRings = () => {
    const partMesh = partMeshRef.current;
    if (partMesh) partMesh.visible = true;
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
          // Stretch each particle along its velocity so impacts read as sparks.
          _dummyObj.scale.set(s * 0.5, s * 0.5, s * 2.2);
          _sparkTarget.set(p.x + p.vx, p.y + p.vy, p.z + p.vz);
          _dummyObj.lookAt(_sparkTarget);
          _dummyObj.updateMatrix();
          partMesh.setMatrixAt(i, _dummyObj.matrix);
          partMesh.setColorAt(i, cachedColor(p.color));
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
      // Only when it changes: reading a colour from a string allocates.
      if (mesh.userData.color !== r.color) {
        mat.color.set(r.color);
        mesh.userData.color = r.color;
      }
      mat.opacity = r.isDanger ? 0.35 + progress * 0.45 : (1 - progress) * 0.8;
    }

    };
    stepParticlesAndRings();

    // -----------------------------------------------------------------------
    // 8. Check Wave / Stage Completion
    // -----------------------------------------------------------------------
    const stepStageProgress = () => {
    // The survivor timer decides when the next hand-placed wave (and the finale's boss) joins the horde.
    if (!sim.stageDone && sim.waveIndex + 1 < stageDef.waves.length && survivorWaveDue(sim.waveIndex + 1, stageDef.waves.length)) {
      sim.waveIndex += 1;
      spawnWave(sim.waveIndex);
    }
    if (aliveCount === 0 && !sim.stageDone && !survivorHoldsWaves()) {
      if (sim.waveIndex + 1 < stageDef.waves.length) {
        sim.waveTransitionTimer += dt;
        if (sim.waveTransitionTimer >= 1.1) {
          sim.waveTransitionTimer = 0;
          sim.waveIndex += 1;
          spawnWave(sim.waveIndex);
        }
      } else {
        sim.stageDone = true;
        flushRewards();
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

    // Crowd Hype and the gifts the stands throw down (crowdGifts.ts).
    updateArenaLife(dt, sim, arenaR, onAddGold, spawnParticles, spawnRing);
    // Special-move effects, and the champions' telegraphs and strikes (specialFx.ts).
    stepSpecialFx(dt, sim.enemies);
    // Flames on fire shots, and the fire effects' pool (fireFx.ts).
    stepFireFx(dt, sim.projectiles);

    };
    stepStageProgress();

    // -----------------------------------------------------------------------
    // 9. Third-Person Arena Follow Camera (with Portrait Pullback + Shake)
    // -----------------------------------------------------------------------
    const stepCamera = () => {
    const bossZoom = stageDef.mode === 'boss' ? 1.15 : 1.0;
    let shakeX = 0;
    let shakeY = 0;
    if (sim.shakeTime > 0) {
      sim.shakeTime -= dt;
      // Tapers off over the last quarter second, and the strength resets once it's over,
      // so one big shake doesn't make every later small one big too.
      const fade = Math.min(1, Math.max(0, sim.shakeTime) / 0.25);
      shakeX = (Math.random() - 0.5) * sim.shakeAmp * fade;
      shakeY = (Math.random() - 0.5) * sim.shakeAmp * fade;
      if (sim.shakeTime <= 0) sim.shakeAmp = 0;
    }
    // Track a smoothed focus point (hero plus a short lead toward where they're heading) and
    // place the camera and its look point at fixed offsets from it, so nothing swings or drifts.
    const lead = cameraLead(sim.velX, sim.velZ, dt);
    const follow = 1 - Math.exp(-CAMERA_FOLLOW_RATE * dt);
    _camFocus.x += (sim.playerPos.x + lead.x - _camFocus.x) * follow;
    _camFocus.z += (sim.playerPos.z + lead.z - _camFocus.z) * follow;
    followCameraTarget(_camFocus.x, _camFocus.z, 0, 0, aspect, bossZoom, _camDesired, _camLookAt);
    camera.position.set(_camDesired.x + shakeX, _camDesired.y + shakeY, _camDesired.z);
    camera.lookAt(_camLookAt);




    };
    stepCamera();

    // -----------------------------------------------------------------------
    // 10. Throttled HUD Telemetry Push (~12 Hz)
    // -----------------------------------------------------------------------
    const pushHud = () => {
    sim.rewardTimer += dt;
    if (sim.rewardTimer >= 0.5) {
      sim.rewardTimer = 0;
      flushRewards();
    }
    sim.hudTimer += dt;
    if (sim.hudTimer >= 0.085) {
      sim.hudTimer = 0;
      if (heroHpRef.current) {
        heroHpRef.current.style.opacity = '1';
        heroHpRef.current.dataset.hp = `${Math.max(0, Math.ceil(sim.hp))}/${sim.maxHp}`;
      }
      if (heroHpFillRef.current) {
        heroHpFillRef.current.style.width = `${Math.max(0, Math.min(100, (sim.hp / Math.max(1, sim.maxHp)) * 100))}%`;
      }
      const bossOrRival = championHud(sim.enemies);
      // The champions' name-tag bar (a pair shares one pool), updated only when it moves by a percent (it re-renders the scene).
      const bossRatio = bossOrRival ? Math.max(0, bossOrRival.hp / Math.max(1, bossOrRival.maxHp)) : 0;
      if (bossOrRival && Math.abs(bossRatio - bossHpRef.current) >= 0.01) {
        bossHpRef.current = bossRatio;
        setBossHpRatio(bossHpRef.current);
      }
      onHudUpdate({
        hp: Math.ceil(sim.hp),
        maxHp: sim.maxHp,
        wrath: sim.wrath,
        specialReadyRatio:
          1 - Math.min(1, sim.specialCd / Math.max(0.1, heroStats.specialCooldown)),
        enemiesRemaining: aliveCount,
        bossName: bossOrRival ? bossOrRival.name : null,
        bossHp: bossOrRival ? bossOrRival.hp : 0,
        bossMaxHp: bossOrRival ? bossOrRival.maxHp : 0,
        allyHp: ally.active ? Math.max(0, Math.ceil(ally.hp)) : 0,
        allyMaxHp: ally.active ? ally.maxHp : 0,
        bannerText: sim.bannerText,
        bannerAccent: sim.bannerAccent,
        beeAlertCount: sim.beeAlertCount,
      });
    }
    };
    pushHud();
  });

  // Name tags hide while a champion makes its entrance, so they don't clutter the shot.
  const bossIntroOn = useBossIntroRunning();
  const showWorldLabels = gameState.status === 'PLAYING' && !isPaused && !bossIntroOn;

  return (
    <group>
      {/* The stage's arena (arenaThemes.ts): the colosseum, the forest, the frost ring or the crypt */}
      <ArenaEnvironment level={stageDef.level} />
      <ThemeTintGroup>
        <BreakablesView version={breakablesVersion} />
        <TunnelMouths arenaR={arenaR} />
      </ThemeTintGroup>
      <SteadyShaderVariants />
      <CrowdGifts />
      <SpecialFxView />
      <FireFxView />
      <EnemyArrows />
      <TomahawkShots shots={simRef.current.projectiles} />
      <RogueShots shots={simRef.current.projectiles} />
      <ChiRingShots shots={simRef.current.projectiles} />
      <ChestFx />
      <IntroFx />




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
          <HeroModel
            classId={loadout.classId}
            leftWeapon={loadout.leftWeapon}
            rightWeapon={loadout.rightWeapon}
            ownedArmor={loadout.ownedArmor}
            animRef={heroAnimRef}
            isMoving={false}
            movingRef={playerMovingRef}
          />
          {/* The hero's health bar, floating overhead; Game's HUD push keeps it current. */}
          <Html position={[0, 2.45, 0]} center zIndexRange={[12, 0]} style={{pointerEvents: 'none'}}>
            <div ref={heroHpRef} data-hero-hp className="w-16 select-none" style={{opacity: 0}}>
              <div className="h-2 rounded-full bg-stone-950/85 border border-black overflow-hidden">
                <div ref={heroHpFillRef} className="h-full bg-gradient-to-r from-red-600 to-rose-400" style={{width: '100%'}} />
              </div>
            </div>
          </Html>
          {/* Subtle Warm Player Aura Light, held well above the head so hats and hoods aren't lit from up close */}
          <pointLight
            position={[0, 3.3, 0]}
            color="#ffe4b5"
            intensity={16}
            distance={10}
            decay={1.4}
            castShadow={false}
          />
        </group>
      </RigidBody>

      {/* AI Ally Squire Companion (Stages 1, 3, 5) */}
      {allyEnabled && (
        <group ref={allyGroupRef} position={[-3, 0, 8.2]}>
          <SquireAllyModel upgraded={heroStats.hasSquireUpgrade} animRef={allyAnimRef} />
          {showWorldLabels && (
            <Html position={[0, 2.05, 0]} center zIndexRange={[10, 0]}>
              <div className="pointer-events-none select-none px-1.5 py-0.5 rounded bg-sky-950/85 border border-sky-400/70 text-[9px] font-bold text-sky-200 whitespace-nowrap">
                Sir Bumbles
              </div>
            </Html>
          )}
        </group>
      )}

      {/* Enemies (Skeletons, Goblins, Brutes, 1v1 Rival Champions, Giant Dragon Boss) */}
      <CrowdRenderer handleRef={crowdRef} />
      <SurvivorPickups />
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
        {/* Over-bright and untoned so sparks glow under bloom. */}
        <meshBasicMaterial color={[1.7, 1.7, 1.7]} toneMapped={false} />
      </instancedMesh>

      {/* Pre-Allocated Shockwave & Hazard Telegraph Ground Rings */}
      {Array.from({length: MAX_RINGS}, (_, i) => (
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
function SunLight({color, intensity}: {color: string; intensity: number}) {
  const lightRef = useRef<THREE.DirectionalLight>(null);
  const {camera} = useThree();
  const {preset} = useQuality();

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
      intensity={intensity}
      color={color}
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
  {readonly children: React.ReactNode},
  {readonly error: Error | null}
> {
  state: {readonly error: Error | null} = {error: null};

  static getDerivedStateFromError(error: Error) {
    return {error};
  }

  componentDidCatch(error: Error): void {
    if (WEBGL_CONTEXT_ERROR_RE.test(error?.message ?? '')) {
      console.error(error);
    }
  }

  render(): React.ReactNode {
    const {error} = this.state;
    if (error) {
      if (!WEBGL_CONTEXT_ERROR_RE.test(error.message ?? '')) {
        throw error;
      }
      return <WebGlUnavailableFallback />;
    }
    return this.props.children;
  }
}

/**
 * Main Game Component mounting the R3F Canvas, Lighting, Physics, and Arena Scene.
 * Memoized: App re-renders about 12 times a second for the HUD, and none of that should reach the scene.
 */
export const Game = React.memo(function Game({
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
  const inputRef = useInput(containerRef, {enabled: true, externalInputRef});
  const [webGlAvailable, setWebGlAvailable] = useState(canCreateWebGLContext);
  const {preset: quality} = useQuality();
  // Each stage's arena sets the light, sky and fog; the horde and rivals pick up its tint from setArenaTheme.
  const arenaTheme = themeForLevel(gameState.level);
  const lighting = themeLighting(arenaTheme.id);
  const bgColor = lighting.sky;
  useEffect(() => setArenaTheme(arenaTheme.id), [arenaTheme.id]);
  // Only whether the cards are open: the whole survivor UI changes 10 times a second, and re-rendered the scene with it.
  const offerOpen = useSurvivorOfferOpen();
  const intro = useIntroUi();
  const bossIntroRunning = useBossIntroRunning();
  const introStage = ARENA_STAGES[Math.max(0, Math.min(ARENA_STAGES.length - 1, (gameState.level || 1) - 1))];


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
          ...(context ? {context} : {}),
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
        return new Promise<never>(() => {});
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
            style={{width: '100%', height: '100%'}}>
            <color attach="background" args={[bgColor]} />
            <fog attach="fog" args={[bgColor, lighting.fogNear, lighting.fogFar]} />
            <Suspense fallback={null}>
              {/* Physically Bright 3-Point Lighting Rig from constants.ts */}
              <ambientLight color={lighting.ambientColor} intensity={lighting.ambientIntensity} />
              <SunLight color={lighting.sunColor} intensity={lighting.sunIntensity} />
              <hemisphereLight color={lighting.hemiSky} groundColor={lighting.hemiGround} intensity={lighting.hemiIntensity} />
              <SceneEnvironment />


              <Physics
                gravity={[0, getConfig('gravity'), 0]}
                timeStep={1 / 60}
                interpolate={false}
                paused={isPaused || gameState.status !== 'PLAYING' || offerOpen}>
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
              <HitNumbersView
                active={gameState.status === 'PLAYING'}
                paused={isPaused || offerOpen}
              />
              <QualityMonitor />
              <SceneReadySignal />
            </Suspense>
          </Canvas>
        </CanvasErrorBoundary>
      ) : (
        <WebGlUnavailableFallback />
      )}
      <FeelOverlay />
      <SurvivorOverlay visible={gameState.status === 'PLAYING' && !isPaused && !intro.running && !bossIntroRunning} />
      {gameState.status === 'PLAYING' && (
        <IntroOverlay stageLevel={introStage.level} stageName={introStage.name} stageCount={ARENA_STAGES.length} arenaName={arenaTheme.name} arenaAccent={arenaTheme.accent} />
      )}
      {gameState.status === 'PLAYING' && <BossIntroOverlay />}
    </div>
  );
});
