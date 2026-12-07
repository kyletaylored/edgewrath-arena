/**
 * Run stats for the end screens (batch 49): plain counters bumped from the
 * existing code paths (damageEnemy, damagePlayer, survivor pickups and
 * level-ups, broken props, specials, gold from App), read once when an end
 * screen opens. Nothing here touches React, so counting costs nothing per
 * frame. Local bests per hero class are kept in localStorage.
 */

import {isDebugRun} from './debugMode';
import {STAT_UPGRADES, type StatLevels} from './shopUpgrades';

/** Running totals; each stage keeps a copy of them from when it began. */
interface Totals {
  seconds: number;
  foes: number;
  champions: number;
  dealt: number;
  taken: number;
  gold: number;
}

interface StageMark {
  level: number;
  at: Totals;
  goldHeld: number;
}

const zero = (): Totals => ({seconds: 0, foes: 0, champions: 0, dealt: 0, taken: 0, gold: 0});

const run = {
  classId: 'wizard',
  t: zero(),
  highestHit: 0,
  hits: 0,
  crits: 0,
  goldSpent: 0,
  crystals: 0,
  xp: 0,
  levelUps: 0,
  cards: 0,
  specials: 0,
  props: 0,
  stages: [] as StageMark[],
  shopStart: {} as StatLevels,
  result: null as RunSummary | null,
  /** The sim object of the Game that set up the current stage. */
  owner: null as object | null,
};

/** Starts a fresh run. statStageStart calls it when a stage at or below the last one sets up. */
export function resetRunStats() {
  run.t = zero();
  run.highestHit = run.hits = run.crits = run.goldSpent = 0;
  run.crystals = run.xp = run.levelUps = run.cards = run.specials = run.props = 0;
  run.stages = [];
  run.shopStart = {};
  run.result = null;
}

/**
 * Called when a stage sets up, with the Game's sim object. Every stage gets a
 * fresh Game, so a new sim on a stage at or below the last one is a new run
 * (START, TRY AGAIN, PLAY AGAIN), and the same sim on the same stage is the
 * setup running again (a power-up bought in the armory changes the hero's
 * stats), which keeps the stage's first mark. Gold spent in the armory is
 * what went missing since the last stage ended.
 */
export function statStageStart(level: number, classId: string, goldHeld: number, shopLevels: StatLevels | undefined, owner: object) {
  let last: StageMark | undefined = run.stages[run.stages.length - 1];
  if (last && owner === run.owner && last.level === level) return;
  if (last && owner !== run.owner && level <= last.level) {
    resetRunStats();
    last = undefined;
  }
  run.owner = owner;
  if (last) run.goldSpent += Math.max(0, last.goldHeld + run.t.gold - last.at.gold - goldHeld);
  if (!run.stages.length) run.shopStart = {...(shopLevels || {})};
  run.classId = classId;
  run.result = null;
  run.stages.push({level, at: {...run.t}, goldHeld});
}

export function statTick(dt: number) {
  run.t.seconds += dt;
}

/** `amount` is the hit as shown; only the health it actually removed counts as damage dealt. */
export function statHit(amount: number, crit: boolean, hpBefore: number) {
  if (amount <= 0) return;
  run.t.dealt += Math.min(amount, Math.max(0, hpBefore));
  run.hits++;
  if (crit) run.crits++;
  if (amount > run.highestHit) run.highestHit = amount;
}

export function statHurt(amount: number) {
  run.t.taken += amount;
}

export function statKnockout(kind: string) {
  run.t.foes++;
  if (kind === 'rival' || kind === 'dragon') run.t.champions++;
}

export function statGold(amount: number) {
  run.t.gold += amount;
}

export function statCrystal(xp: number) {
  run.crystals++;
  run.xp += xp;
}

export function statLevelUp() {
  run.levelUps++;
}

export function statCard() {
  run.cards++;
}

export function statSpecial() {
  run.specials++;
}

export function statProp() {
  run.props++;
}

export interface StageSplit {
  level: number;
  seconds: number;
  foes: number;
}

export interface PowerUpGain {
  name: string;
  levels: number;
  /** For example "+18% damage". */
  text: string;
}

export interface RunSummary {
  classId: string;
  score: number;
  stage: number;
  won: boolean;
  seconds: number;
  foes: number;
  champions: number;
  dealt: number;
  taken: number;
  highestHit: number;
  hits: number;
  crits: number;
  gold: number;
  goldSpent: number;
  crystals: number;
  xp: number;
  levelUps: number;
  cards: number;
  specials: number;
  props: number;
  powerUps: number;
  gains: PowerUpGain[];
  splits: StageSplit[];
  /** Which of BEST_KEYS this run set a new local best for its class. */
  newBests: BestKey[];
}

/** Best per class, kept in localStorage. `fastest` is the quickest full clear in seconds (0 = none yet). */
export interface ClassBest {
  runs: number;
  score: number;
  stage: number;
  foes: number;
  dealt: number;
  highestHit: number;
  fastest: number;
}

export type BestKey = 'score' | 'stage' | 'foes' | 'dealt' | 'highestHit' | 'fastest';
const BEST_KEYS: BestKey[] = ['score', 'stage', 'foes', 'dealt', 'highestHit', 'fastest'];
export const BESTS_STORAGE_KEY = 'edgewrath_class_bests_v1';

export function loadClassBests(): Record<string, ClassBest> {
  try {
    const raw = window.localStorage.getItem(BESTS_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function gainsSince(start: StatLevels, now: StatLevels | undefined): PowerUpGain[] {
  const out: PowerUpGain[] = [];
  for (const def of STAT_UPGRADES) {
    const levels = Math.max(0, (now?.[def.id] ?? 0) - (start[def.id] ?? 0));
    if (levels > 0) out.push({name: def.name, levels, text: def.desc.replace('{v}', def.fmt(def.step * levels))});
  }
  return out;
}

/**
 * Totals the run and records it against the class's local bests. Safe to
 * call more than once: later calls return the first result until the next
 * stage starts or the run resets.
 */
export function finishRun(score: number, stage: number, won: boolean, shopLevels?: StatLevels): RunSummary {
  if (run.result && run.result.won === won) return run.result;
  const t = run.t;
  const splits: StageSplit[] = run.stages.map((s, i) => {
    const next = run.stages[i + 1]?.at ?? t;
    return {level: s.level, seconds: next.seconds - s.at.seconds, foes: next.foes - s.at.foes};
  });
  const gains = gainsSince(run.shopStart, shopLevels);
  const summary: RunSummary = {
    classId: run.classId,
    score,
    stage,
    won,
    seconds: t.seconds,
    foes: t.foes,
    champions: t.champions,
    dealt: t.dealt,
    taken: t.taken,
    highestHit: run.highestHit,
    hits: run.hits,
    crits: run.crits,
    gold: t.gold,
    goldSpent: run.goldSpent,
    crystals: run.crystals,
    xp: Math.round(run.xp),
    levelUps: run.levelUps,
    cards: run.cards,
    specials: run.specials,
    props: run.props,
    powerUps: gains.reduce((n, g) => n + g.levels, 0),
    gains,
    splits,
    newBests: [],
  };
  // A run that never got going (quit on the first seconds) doesn't count, and nor does a debug run.
  if ((score > 0 || t.foes > 0) && !isDebugRun()) {
    const all = loadClassBests();
    const prev = all[run.classId];
    const best: ClassBest = prev ? {...prev} : {runs: 0, score: 0, stage: 0, foes: 0, dealt: 0, highestHit: 0, fastest: 0};
    best.runs++;
    const values: Record<BestKey, number> = {
      score,
      stage,
      foes: t.foes,
      dealt: t.dealt,
      highestHit: run.highestHit,
      fastest: won ? Math.round(t.seconds) : 0,
    };
    for (const key of BEST_KEYS) {
      const v = values[key];
      if (v <= 0) continue;
      const better = key === 'fastest' ? !best.fastest || v < best.fastest : v > best[key];
      if (better) {
        // The first run of a class sets every best; only call it out from the second run on.
        if (prev && prev.runs > 0) summary.newBests.push(key);
        best[key] = v;
      }
    }
    all[run.classId] = best;
    try {
      window.localStorage.setItem(BESTS_STORAGE_KEY, JSON.stringify(all));
    } catch {}
  }
  run.result = summary;
  return summary;
}

/** 83 -> "1:23", 3725 -> "1:02:05". */
export function formatDuration(seconds: number) {
  const s = Math.max(0, Math.round(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

/** 1234 -> "1,234", 123456 -> "123k", 2.4M stays short on phones. */
export function formatCount(n: number) {
  const v = Math.round(n);
  if (v >= 10000000) return `${(v / 1000000).toFixed(1)}M`;
  if (v >= 1000000) return `${(v / 1000000).toFixed(2)}M`;
  if (v >= 100000) return `${Math.round(v / 1000)}k`;
  return v.toLocaleString();
}