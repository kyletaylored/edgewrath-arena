/**
 * Level-up upgrade cards for the survivor loop in survivor.ts: the upgrade
 * list, rarity rolls, and building a choose-1-of-3 offer. Values scale with
 * rarity; edit `base` or the rarity multipliers here to rebalance.
 */

import type {SurvivorSim, SurvivorStats} from './survivor';

/** Survivor-only bonuses that live outside the hero stats object. */
export interface SurvivorBonus {
  magnetMult: number;
}

export type Rarity = 'common' | 'rare' | 'epic';
export const RARITY: Record<Rarity, {mult: number; label: string; color: string; weight: number}> = {
  common: {mult: 1, label: 'Common', color: '#cbd5e1', weight: 70},
  rare: {mult: 1.6, label: 'Rare', color: '#60a5fa', weight: 24},
  epic: {mult: 2.4, label: 'Epic', color: '#c084fc', weight: 6},
};

// ============================================================================
// Upgrade cards
// ============================================================================

export interface UpgradeDef {
  id: string;
  name: string;
  /** Description with `{v}` replaced by the rarity-scaled amount. */
  desc: string;
  base: number;
  /** Formats the scaled amount for the card. */
  fmt: (v: number) => string;
  apply: (v: number, live: SurvivorStats, sim: SurvivorSim, bonus: SurvivorBonus) => void;
}

const pct = (v: number) => `${Math.round(v * 100)}%`;

export const UPGRADES: UpgradeDef[] = [
  {id: 'sharp', name: 'Sharpened Steel', desc: '+{v} damage', base: 0.12, fmt: pct, apply: (v, s) => void (s.damageMult += v)},
  {id: 'quick', name: 'Quick Hands', desc: '+{v} attack speed', base: 0.1, fmt: pct, apply: (v, s) => void (s.attackSpeedMult *= 1 + v)},
  {id: 'fleet', name: 'Fleet Feet', desc: '+{v} move speed', base: 0.07, fmt: pct, apply: (v, s) => void (s.speed *= 1 + v)},
  {id: 'lucky', name: 'Lucky Strikes', desc: '+{v} crit chance', base: 0.05, fmt: pct, apply: (v, s) => void (s.critChance = Math.min(0.75, s.critChance + v))},
  {id: 'regen', name: 'Second Wind', desc: '+{v} HP per second', base: 1.2, fmt: (v) => v.toFixed(1), apply: (v, s) => void (s.hpRegen += v)},
  {id: 'wrath', name: 'Short Fuse', desc: '{v} faster special move', base: 0.08, fmt: pct, apply: (v, s) => void (s.specialCooldown = Math.max(2, s.specialCooldown * (1 - v)))},
  {id: 'bees', name: 'Bee Whisperer', desc: '+{v} chance shots turn into bees', base: 0.08, fmt: pct, apply: (v, s) => void (s.extraBeeChance += v)},
  {
    id: 'hide',
    name: 'Thick Hide',
    desc: '+{v} max HP and heal it now',
    base: 18,
    fmt: (v) => `${Math.round(v)}`,
    apply: (v, _s, sim) => {
      sim.maxHp += Math.round(v);
      sim.hp = Math.min(sim.maxHp, sim.hp + Math.round(v));
    },
  },
  {id: 'magnet', name: 'Crystal Magnet', desc: '+{v} pickup radius', base: 0.35, fmt: pct, apply: (v, _s, _sim, bonus) => void (bonus.magnetMult += v)},
];

export interface UpgradeOffer {
  id: string;
  name: string;
  text: string;
  rarity: Rarity;
  rarityLabel: string;
  color: string;
}

function rollRarity(): Rarity {
  let r = Math.random() * 100;
  for (const key of ['epic', 'rare', 'common'] as Rarity[]) {
    r -= RARITY[key].weight;
    if (r <= 0) return key;
  }
  return 'common';
}

export function makeOffer(): UpgradeOffer[] {
  const pool = [...UPGRADES];
  const picks: UpgradeOffer[] = [];
  while (picks.length < 3 && pool.length) {
    const def = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
    const rarity = rollRarity();
    const v = def.base * RARITY[rarity].mult;
    picks.push({
      id: def.id,
      name: def.name,
      text: def.desc.replace('{v}', def.fmt(v)),
      rarity,
      rarityLabel: RARITY[rarity].label,
      color: RARITY[rarity].color,
    });
  }
  return picks;
}