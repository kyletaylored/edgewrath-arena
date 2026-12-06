/** Types shared by the champion moves (championKit.ts, championKitExtra.ts) and championMoves.ts. */

import {type FxOwner} from './fxPool';

export type MoveId = 'leap' | 'dash' | 'fan' | 'ring' | 'zones' | 'slam' | 'swoop' | 'sweep' | 'stomp' | 'crack' | 'spiral' | 'volley' | 'runes' | 'shadow' | 'lanes' | 'meteors';

export interface ChampEnemy {
  id: string;
  kind: string;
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
  stunTimer: number;
  alive: boolean;
}

export interface ChampCtx {
  dt: number;
  /** The hero's position and velocity. */
  px: number;
  pz: number;
  pvx: number;
  pvz: number;
  arenaR: number;
  /** The stage number: early stages hold champions back from their harshest moves. */
  level: number;
  /** Assist multipliers: longer warnings, slower champions. */
  telegraph: number;
  speed: number;
  enemies: readonly ChampEnemy[];
  /** Hits the hero and Sir Bumbles within `r` of (x, z). */
  blast: (x: number, z: number, r: number, dmg: number) => void;
  shot: (x: number, z: number, vx: number, vz: number, dmg: number, color: string, size: number, life: number) => void;
  ring: (x: number, z: number, r: number, color: string, sec: number, danger: boolean) => void;
  puff: (x: number, y: number, z: number, color: string, count: number, speed: number, size: number) => void;
  shake: (sec: number, amp: number) => void;
  banner: (text: string, accent: string) => void;
}

export interface Kit {
  moves: MoveId[];
  /** Moves added at the second and third tier of health. */
  later?: MoveId[][];
  /** Multiplier on the rest between moves. */
  rest?: number;
  /** Its move when the hero is right on top of it. */
  close: MoveId;
  /** Distance it likes to keep from the hero. */
  keep: number;
  ranged: boolean;
  shot: string;
}

export interface Move {
  id: MoveId;
  t: number;
  wind: number;
  act: number;
  /** Repeats still to come (leaps, charges, swoops). */
  chain: number;
  x0: number;
  z0: number;
  /** The target; for a sweep, the start and end angles of its arc. */
  x1: number;
  z1: number;
  dx: number;
  dz: number;
  len: number;
  /** A charge or swoop that stops at the wall. */
  wall: boolean;
  hit: boolean;
  fired: number;
  /** Zone centres as x, z pairs; shot angles for a fan, ring or sweep. */
  spots: number[];
  tele: FxOwner;
  /** A second warning that ends later (the rune field's second half). */
  tele2?: FxOwner;
}

export interface ChampState {
  move: Move | null;
  open: number;
  recover: number;
  last: MoveId | null;
  tierBonus: number;
  strafe: number;
  strafeT: number;
  lift: number;
  squash: number;
  /** Tilt for the moves: pitch above 0 rears back, below 0 leans in; roll sways side to side. */
  pitch: number;
  roll: number;
  /** Wing beat strength, 0 to 1 (the dragon). */
  wing: number;
  queued: MoveId | null;
  puffT: number;
  hadPartner: boolean;
}
