/**
 * Crowd Hype: how excited the colosseum crowd is, from 0 to 100.
 *
 * Knockouts, combos, broken props, special moves and hits on a champion raise
 * it, and it settles back down over time. Each time it climbs past a
 * threshold the crowd throws a gift (crowdGifts.ts); at 100 the crowd goes
 * wild and throws a handful. A crowd left bored for a while throws a tomato
 * instead, just for laughs.
 *
 * Nothing here touches React: the spectators (spectators.tsx) and the HUD
 * meter (components/HypeMeter.tsx) read `crowdHype` every frame.
 */

export const HYPE_MAX = 100;
/** Hype levels that make the crowd throw a gift on the way up. */
export const HYPE_TIERS = [35, 65] as const;
/** After the crowd goes wild, hype drops back to this. */
const WILD_DROP_TO = 62;
/** A tier can throw again once hype has fallen this far below it. */
const TIER_REARM = 14;
/** Seconds within which knockouts count as one combo. */
const COMBO_WINDOW = 2;
/** Seconds without any excitement before the crowd starts to cool off faster. */
const IDLE_AFTER = 2;
/** Seconds of low hype in a fight before someone throws a tomato. */
const BORED_AFTER = 13;
const BORED_BELOW = 8;

export type HypeEvent = 'gift' | 'bigGift' | 'wild' | 'tomato';

export const crowdHype = {
  value: 0,
  /** Short 0..1 pulse that makes the stands jump on big moments. */
  cheer: 0,
  /** Seconds left of the crowd going wild (stadium wave, constant cheering). */
  wild: 0,
  combo: 0,
  comboTimer: 0,
  idle: 0,
  bored: 0,
  armed: HYPE_TIERS.map(() => true),
  /** Things the crowd wants to throw, taken by crowdGifts.ts each frame. */
  events: [] as HypeEvent[],
};

export function resetCrowdHype() {
  const h = crowdHype;
  h.value = 0;
  h.cheer = 0;
  h.wild = 0;
  h.combo = 0;
  h.comboTimer = 0;
  h.idle = 0;
  h.bored = 0;
  h.armed = HYPE_TIERS.map(() => true);
  h.events.length = 0;
}

/** Raises hype by `amount`, with an optional cheer pulse for the stands. */
export function addHype(amount: number, cheer = 0) {
  const h = crowdHype;
  const before = h.value;
  h.value = Math.min(HYPE_MAX, h.value + amount);
  h.idle = 0;
  h.cheer = Math.max(h.cheer, cheer);
  HYPE_TIERS.forEach((tier, i) => {
    if (h.armed[i] && before < tier && h.value >= tier) {
      h.armed[i] = false;
      h.events.push(i === 0 ? 'gift' : 'bigGift');
      h.cheer = 1;
    }
  });
  if (h.value >= HYPE_MAX) {
    h.events.push('wild');
    h.value = WILD_DROP_TO;
    h.wild = 6;
    h.cheer = 1;
  }
}

/** One knockout; `kind` is the enemy kind. Combos make each one worth more. */
export function hypeOnKnockout(kind: string) {
  const h = crowdHype;
  h.combo = h.comboTimer > 0 ? h.combo + 1 : 1;
  h.comboTimer = COMBO_WINDOW;
  const comboBonus = Math.min(h.combo, 30) * 0.05;
  if (kind === 'rival' || kind === 'dragon') addHype(45, 1);
  else if (kind === 'brute') addHype(3 + comboBonus, 0.5);
  else addHype(0.9 + comboBonus, h.combo >= 10 ? 0.35 : 0.12);
}

export function hypeOnProp(big: boolean) {
  addHype(big ? 5 : 2.5, big ? 0.6 : 0.3);
}

export function hypeOnSpecial() {
  addHype(7, 0.7);
}

/** A hit on a champion that took `fraction` of its health. */
export function hypeOnChampionHit(fraction: number) {
  addHype(Math.min(10, 45 * fraction), 0.25);
}

/** Cools the crowd down; `fighting` is false while nothing is going on (no bored tomatoes then). */
export function updateCrowdHype(dt: number, fighting: boolean) {
  const h = crowdHype;
  h.comboTimer = Math.max(0, h.comboTimer - dt);
  if (h.comboTimer === 0) h.combo = 0;
  h.idle += dt;
  h.wild = Math.max(0, h.wild - dt);
  h.cheer = Math.max(0, h.cheer - dt * 1.4);
  const decay = 1.1 + h.value * 0.022 + (h.idle > IDLE_AFTER ? 2.5 : 0);
  h.value = Math.max(0, h.value - decay * dt);
  HYPE_TIERS.forEach((tier, i) => {
    if (!h.armed[i] && h.value < tier - TIER_REARM) h.armed[i] = true;
  });
  if (fighting && h.value < BORED_BELOW) {
    h.bored += dt;
    if (h.bored >= BORED_AFTER) {
      h.bored = 0;
      h.events.push('tomato');
    }
  } else {
    h.bored = 0;
  }
}
