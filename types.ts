// tslint:disable
/* eslint-disable */
/** 3D Vector. */
export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/** 3D Position as a tuple. */
export type Position3D = [number, number, number];

/** Represents an object in the 3D scene. */
export interface Entity3D {
  id: string | number;
  type?: string;
  position: Vec3 | Position3D;
  rotation?: Vec3 | Position3D;
  scale?: Vec3 | Position3D;
  velocity?: Vec3;
  active?: boolean;
  [key: string]: any;
}

/** Represents a particle in a particle system. */
export interface Particle {
  id: string | number;
  position: Vec3 | Position3D;
  velocity?: Vec3 | Position3D;
  life: number;
  maxLife: number;
  color?: string;
  size?: number;
  [key: string]: any;
}

import {type ClassWeaponId} from './classWeapons';

// ============================================================================
// EdgeWrath Arena RPG Types
// ============================================================================

export type HeroClassId =
  | 'barbarian'
  | 'bard'
  | 'paladin'
  | 'rogue'
  | 'wizard'
  | 'monk';

export type WeaponId =
  | 'battle_axe'
  | 'magic_staff'
  | 'flintlock'
  | 'battle_lute'
  | 'twin_dagger'
  | 'sun_mace'
  | 'chi_glove'
  | 'duck_wand'
  | 'dragon_handcannon'
  | 'greatsword'
  | 'throwing_axe'
  | 'tambourine'
  | 'sun_shield'
  | 'hand_crossbow'
  | 'chi_ring'
  | ClassWeaponId;

export type ArmorId =
  | 'dad_jeans'
  | 'tinfoil_crown'
  | 'socks_sandals'
  | 'arch_bathrobe';

export type UpgradeId = 'bees_everywhere' | 'hyper_wrath' | 'squire_upgrade';

export interface HeroClassDef {
  id: HeroClassId;
  name: string;
  tagline: string;
  passiveName: string;
  passiveDesc: string;
  specialName: string;
  specialDesc: string;
  baseHp: number;
  speedMult: number;
  damageMult: number;
  defenseBonus: number;
  critChance: number;
  attackSpeedMult: number;
  defaultLeft: WeaponId;
  defaultRight: WeaponId;
  skinColor: string;
  clothesColor: string;
  pantsColor: string;
  accentColor: string;
}

export type WeaponKind = 'melee' | 'ranged' | 'magic';

export interface WeaponDef {
  id: WeaponId;
  name: string;
  shortName: string;
  kind: WeaponKind;
  damage: number;
  cooldown: number;
  range: number;
  projectileSpeed: number;
  knockback: number;
  color: string;
  accentColor: string;
  beeChance: number;
  cost: number;
  desc: string;
  starter?: boolean;
}

export interface ArmorDef {
  id: ArmorId;
  name: string;
  cost: number;
  hpBonus: number;
  defenseBonus: number;
  speedBonus: number;
  damageBonus: number;
  specialRechargeBonus: number;
  desc: string;
}

export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  cost: number;
  desc: string;
}

export interface HeroLoadout {
  classId: HeroClassId;
  leftWeapon: WeaponId;
  rightWeapon: WeaponId;
  ownedWeapons: WeaponId[];
  ownedArmor: ArmorId[];
  ownedUpgrades: UpgradeId[];
  gold: number;
  /** Power-up levels bought in the armory (shopUpgrades.ts), keyed by power-up id. */
  shopLevels?: Partial<Record<string, number>>;
}

export interface StageDef {
  level: number;
  name: string;
  subtitle: string;
  mode: 'horde' | 'duel' | 'boss';
  hasAlly: boolean;
  rewardGold: number;
  waves: Array<{
    skeletons: number;
    goblins: number;
    brutes: number;
    rival?: {
      name: string;
      classId: HeroClassId;
      leftWeapon: WeaponId;
      rightWeapon: WeaponId;
      hp: number;
    };
    /** A second champion who fights alongside the rival as a pair (championMoves.ts). */
    partner?: {
      name: string;
      classId: HeroClassId;
      leftWeapon: WeaponId;
      rightWeapon: WeaponId;
      hp: number;
    };
    boss?: {
      name: string;
      hp: number;
    };
  }>;
}

export interface LiveHudSnapshot {
  hp: number;
  maxHp: number;
  wrath: number;
  specialReadyRatio: number;
  enemiesRemaining: number;
  bossName: string | null;
  bossHp: number;
  bossMaxHp: number;
  allyHp: number;
  allyMaxHp: number;
  bannerText: string | null;
  bannerAccent: string;
  beeAlertCount: number;
}

export interface LeaderboardEntry {
  id: string;
  username: string;
  score: number;
  stage: number;
  classId: HeroClassId;
  isPlayer?: boolean;
}
