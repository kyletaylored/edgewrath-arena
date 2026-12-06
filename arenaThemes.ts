/**
 * Arena themes: the run travels through four arenas.
 * - colosseum: the sun-baked sandstone colosseum (components/ColosseumEnvironment.tsx), lit from the Game Editor settings.
 * - forest: a grass clearing inside a log palisade (arenaForest.tsx).
 * - frost: a snowbound stone ring with icicles and falling snow (arenaFrost.tsx).
 * - dungeon: a torch-lit crypt under the city, with chains and iron gates (arenaDungeon.tsx).
 *
 * Every theme keeps the same arena shape, wall colliders, tunnels and front cutaway, so only the look changes.
 * The stage-to-theme table lives here rather than on the stage definitions in constants.ts.
 * `setArenaTheme` / `useArenaTheme` share the current theme with parts that can't take it as a prop
 * (the horde renderer and the rival champions tint themselves to match).
 */

import {useSyncExternalStore} from 'react';
import * as THREE from 'three';
import {getConfig} from './constants';

export type ArenaThemeId = 'colosseum' | 'forest' | 'frost' | 'dungeon';

/** A colour multiplied into a material plus a glow added on top (for a frosty or mossy sheen). */
export interface ThemeTint {
  color: string;
  emissive: string;
  emissiveIntensity: number;
}

export interface ArenaLighting {
  sky: string;
  fogNear: number;
  fogFar: number;
  ambientColor: string;
  ambientIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  sunColor: string;
  sunIntensity: number;
}

export interface ArenaTheme {
  id: ArenaThemeId;
  /** Shown on the stage card and the round intro. */
  name: string;
  /** Colour for the theme's name on the menus. */
  accent: string;
  /** Horde and rival champions; null leaves them as they are. */
  foeTint: ThemeTint | null;
  /** Breakable props and tunnel rims. */
  propTint: ThemeTint | null;
}

export const ARENA_THEMES: Record<ArenaThemeId, ArenaTheme> = {
  colosseum: {id: 'colosseum', name: 'The Sunfire Colosseum', accent: '#fbbf24', foeTint: null, propTint: null},
  forest: {
    id: 'forest',
    name: 'Whisperwood Clearing',
    accent: '#86efac',
    foeTint: {color: '#c8e6a8', emissive: '#1f3d12', emissiveIntensity: 0.35},
    propTint: {color: '#c9d9a6', emissive: '#16300c', emissiveIntensity: 0.2},
  },
  frost: {
    id: 'frost',
    name: 'Frostpeak Ring',
    accent: '#bae6fd',
    foeTint: {color: '#a9cdf5', emissive: '#27507d', emissiveIntensity: 0.3},
    propTint: {color: '#dde9f7', emissive: '#7d9cc4', emissiveIntensity: 0.28},
  },
  dungeon: {
    id: 'dungeon',
    name: 'The Undercroft',
    accent: '#fdba74',
    foeTint: {color: '#b4b0aa', emissive: '#1a1612', emissiveIntensity: 0.15},
    propTint: {color: '#a8a29a', emissive: '#000000', emissiveIntensity: 0},
  },
};

/**
 * Which arena each stage is fought in (stage 1 first). The run starts in the colosseum, heads out to the
 * forest, up into the snow, down into the crypts, and comes home to the colosseum for the last champions
 * and Ignis Rex.
 */
export const STAGE_THEMES: readonly ArenaThemeId[] = [
  'colosseum',
  'colosseum',
  'forest',
  'forest',
  'frost',
  'frost',
  'dungeon',
  'dungeon',
  'colosseum',
  'colosseum',
];

export function themeIdForLevel(level: number): ArenaThemeId {
  const i = Math.max(0, Math.min(STAGE_THEMES.length - 1, (level || 1) - 1));
  return STAGE_THEMES[i];
}

export function themeForLevel(level: number): ArenaTheme {
  return ARENA_THEMES[themeIdForLevel(level)];
}

const FIXED_LIGHTING: Record<Exclude<ArenaThemeId, 'colosseum'>, ArenaLighting> = {
  forest: {
    sky: '#9fc79a',
    fogNear: 30,
    fogFar: 82,
    ambientColor: '#e6f5d0',
    ambientIntensity: 0.32,
    hemiSky: '#d9f2b8',
    hemiGround: '#4a5a24',
    hemiIntensity: 0.62,
    sunColor: '#fff1c4',
    sunIntensity: 2.3,
  },
  frost: {
    sky: '#c9dbee',
    fogNear: 26,
    fogFar: 76,
    ambientColor: '#e3efff',
    ambientIntensity: 0.36,
    hemiSky: '#eaf4ff',
    hemiGround: '#7d93b0',
    hemiIntensity: 0.6,
    sunColor: '#eef5ff',
    sunIntensity: 2.0,
  },
  dungeon: {
    sky: '#0d0b0a',
    fogNear: 24,
    fogFar: 64,
    ambientColor: '#c9b8a6',
    ambientIntensity: 0.5,
    hemiSky: '#a08a74',
    hemiGround: '#231b14',
    hemiIntensity: 0.52,
    sunColor: '#ffd9a8',
    sunIntensity: 1.15,
  },
};

/** The light, sky and fog for a theme. The colosseum reads the Game Editor settings, as before. */
export function themeLighting(id: ArenaThemeId): ArenaLighting {
  if (id !== 'colosseum') return FIXED_LIGHTING[id];
  const sky = getConfig('backgroundColor');
  return {
    sky,
    fogNear: 34,
    fogFar: 88,
    ambientColor: getConfig('ambientColor'),
    ambientIntensity: getConfig('ambientIntensity'),
    hemiSky: getConfig('hemiSkyColor'),
    hemiGround: getConfig('hemiGroundColor'),
    hemiIntensity: getConfig('hemiIntensity'),
    sunColor: getConfig('sunColor'),
    sunIntensity: getConfig('sunIntensity'),
  };
}

// --- The current theme, shared with the horde and rival renderers ---

let current: ArenaThemeId = 'colosseum';
const listeners = new Set<() => void>();

export function setArenaTheme(id: ArenaThemeId): void {
  if (id === current) return;
  current = id;
  listeners.forEach((l) => l());
}

export function getArenaTheme(): ArenaTheme {
  return ARENA_THEMES[current];
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

export function useArenaTheme(): ArenaTheme {
  return ARENA_THEMES[useSyncExternalStore(subscribe, () => current, () => current)];
}

// --- Tinting existing materials ---

interface TintBase {
  color: THREE.Color;
  emissive: THREE.Color | null;
  emissiveIntensity: number;
}

/**
 * Tints a material from its original colours (saved on first use), so a later theme or null puts it back.
 * Only colour and emissive change, so no shader recompiles.
 */
export function tintMaterial(m: THREE.Material, tint: ThemeTint | null): void {
  const mat = m as THREE.MeshStandardMaterial;
  if (!mat.color) return;
  let base = mat.userData.themeBase as TintBase | undefined;
  if (!base) {
    base = {color: mat.color.clone(), emissive: mat.emissive ? mat.emissive.clone() : null, emissiveIntensity: mat.emissiveIntensity ?? 1};
    mat.userData.themeBase = base;
  }
  mat.userData.themeTint = tint;
  mat.color.copy(base.color);
  if (tint) mat.color.multiply(_tint.set(tint.color));
  if (mat.emissive && base.emissive) {
    // Only materials that don't glow already get the sheen, so eyes and flames keep their colour.
    const glows = base.emissive.r + base.emissive.g + base.emissive.b > 0.01;
    if (tint && !glows) {
      mat.emissive.set(tint.emissive);
      mat.emissiveIntensity = tint.emissiveIntensity;
    } else {
      mat.emissive.copy(base.emissive);
      mat.emissiveIntensity = base.emissiveIntensity;
    }
  }
}

const _tint = new THREE.Color();
