/**
 * Between-stage power-ups: repeatable stat boosts bought with gold in the
 * armory (components/ShopScreen.tsx), in the spirit of Deep Rock Galactic:
 * Survivor's between-stage upgrades. Each has MAX_STAT_LEVEL levels, its
 * price grows by PRICE_GROWTH per level, and the levels last for the rest of
 * the run. They reach the hero through computeHeroStats in Game.tsx when the
 * next stage starts, on the same stat fields the level-up cards in
 * survivorUpgrades.ts raise, so the two stack the same way.
 */

export type StatUpgradeId =
  | 'might'
  | 'haste'
  | 'vigor'
  | 'plate'
  | 'swift'
  | 'focus'
  | 'luck'
  | 'reach'
  | 'greed'
  | 'study';

/** Levels bought so far, by power-up. Missing entries are level 0. */
export type StatLevels = Partial<Record<StatUpgradeId, number>>;

/** The hero stats a power-up can raise (a structural subset of Game.tsx's stats object). */
export interface ShopStats {
  maxHp: number;
  defense: number;
  speed: number;
  damageMult: number;
  critChance: number;
  attackSpeedMult: number;
  specialCooldown: number;
  /** Added to the crystal pickup radius multiplier at the start of a stage (survivor.ts). */
  magnetBonus: number;
  /** Multiplies XP from crystals (survivor.ts). */
  xpMult: number;
}

export interface StatUpgradeDef {
  id: StatUpgradeId;
  name: string;
  /** What one level gives, with `{v}` replaced by the step. */
  desc: string;
  step: number;
  fmt: (v: number) => string;
  /** Price of the first level; later levels cost PRICE_GROWTH times the one before. */
  baseCost: number;
  apply: (v: number, s: ShopStats) => void;
}

export const MAX_STAT_LEVEL = 5;
export const PRICE_GROWTH = 1.5;
/** The featured deal's discount. */
export const DEAL_OFF = 0.3;

const pct = (v: number) => `${Math.round(v * 100)}%`;

export const STAT_UPGRADES: readonly StatUpgradeDef[] = [
  {id: 'might', name: 'Whetstone', desc: '+{v} damage', step: 0.06, fmt: pct, baseCost: 120, apply: (v, s) => void (s.damageMult += v)},
  {id: 'haste', name: 'Quick Draw', desc: '+{v} attack speed', step: 0.05, fmt: pct, baseCost: 120, apply: (v, s) => void (s.attackSpeedMult *= 1 + v)},
  {id: 'vigor', name: 'Hearty Stew', desc: '+{v} max HP', step: 12, fmt: (v) => `${v}`, baseCost: 90, apply: (v, s) => void (s.maxHp += v)},
  {id: 'plate', name: 'Extra Rivets', desc: '+{v} armor', step: 0.04, fmt: pct, baseCost: 110, apply: (v, s) => void (s.defense = Math.min(0.65, s.defense + v))},
  {id: 'swift', name: 'Boot Grease', desc: '+{v} move speed', step: 0.04, fmt: pct, baseCost: 80, apply: (v, s) => void (s.speed *= 1 + v)},
  {id: 'focus', name: 'Calm Bell', desc: '{v} faster special', step: 0.06, fmt: pct, baseCost: 90, apply: (v, s) => void (s.specialCooldown = Math.max(2, s.specialCooldown * (1 - v)))},
  {id: 'luck', name: 'Horseshoe', desc: '+{v} crit chance', step: 0.03, fmt: pct, baseCost: 100, apply: (v, s) => void (s.critChance = Math.min(0.75, s.critChance + v))},
  {id: 'reach', name: 'Lodestone', desc: '+{v} pickup radius', step: 0.15, fmt: pct, baseCost: 60, apply: (v, s) => void (s.magnetBonus += v)},
  {id: 'greed', name: 'Coin Purse', desc: '+{v} gold gain', step: 0.08, fmt: pct, baseCost: 120, apply: () => {}},
  {id: 'study', name: 'Old Tome', desc: '+{v} XP gain', step: 0.08, fmt: pct, baseCost: 80, apply: (v, s) => void (s.xpMult += v)},
];

export function statLevel(levels: StatLevels | undefined, id: StatUpgradeId) {
  return Math.min(MAX_STAT_LEVEL, levels?.[id] ?? 0);
}

/** Price of the next level after `level`, rounded to 5 gold. */
export function statCost(def: StatUpgradeDef, level: number, deal = false) {
  const full = def.baseCost * Math.pow(PRICE_GROWTH, level);
  return Math.max(5, Math.round((deal ? full * (1 - DEAL_OFF) : full) / 5) * 5);
}

/** The power-up on sale after clearing `stageLevel`: a fixed rotation, skipping maxed ones. */
export function featuredStat(stageLevel: number, levels: StatLevels | undefined): StatUpgradeId | null {
  for (let i = 0; i < STAT_UPGRADES.length; i++) {
    const def = STAT_UPGRADES[(stageLevel * 3 + i) % STAT_UPGRADES.length];
    if (statLevel(levels, def.id) < MAX_STAT_LEVEL) return def.id;
  }
  return null;
}

/** Total levels bought and the most there are. */
export function statLevelTotals(levels: StatLevels | undefined) {
  let bought = 0;
  for (const def of STAT_UPGRADES) bought += statLevel(levels, def.id);
  return {bought, max: STAT_UPGRADES.length * MAX_STAT_LEVEL};
}

/** Raises the hero stats by every level bought; returns the same object. */
export function applyShopStats<T extends ShopStats>(stats: T, levels: StatLevels | undefined): T {
  for (const def of STAT_UPGRADES) {
    const n = statLevel(levels, def.id);
    for (let i = 0; i < n; i++) def.apply(def.step, stats);
  }
  return stats;
}

/** Multiplier on all gold picked up, from Coin Purse. */
export function shopGoldMult(levels: StatLevels | undefined) {
  const def = STAT_UPGRADES.find((d) => d.id === 'greed')!;
  return 1 + def.step * statLevel(levels, 'greed');
}
