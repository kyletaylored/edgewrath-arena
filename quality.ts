// tslint:disable
/* eslint-disable */
/**
 * @fileoverview Graphics quality tiers for EdgeWrath Arena.
 *
 * - Three tiers: Potato, Balanced, High. Each sets resolution, shadows, bloom and anti-aliasing.
 * - "Auto" picks a starting tier from device hints, then steps down if the frame rate stays low.
 * - A player's manual choice is saved in localStorage and turns automatic changes off.
 * - The creator's default comes from the `defaultQuality` Game Editor setting.
 *
 * Usage: read the active preset with `useQuality()` in React, and mount `<QualityMonitor />`
 * inside the R3F <Canvas> so Auto mode can watch the frame rate.
 */

import { useFrame } from '@react-three/fiber';
import { useRef, useSyncExternalStore } from 'react';
import { getConfig } from './constants';

export type QualityTier = 'potato' | 'balanced' | 'high';
export type QualityPreference = 'auto' | QualityTier;

export interface QualityPreset {
    tier: QualityTier;
    label: string;
    /** Canvas pixel-ratio range, clamped to the device's own pixel ratio by R3F. */
    dpr: [number, number];
    shadows: boolean;
    shadowMapSize: number;
    bloom: boolean;
    /** EffectComposer multisampling (MSAA samples). Only used when bloom is on. */
    multisampling: number;
}

export const QUALITY_PRESETS: Record<QualityTier, QualityPreset> = {
    potato: {
        tier: 'potato',
        label: 'Potato',
        dpr: [0.6, 0.8],
        shadows: false,
        shadowMapSize: 512,
        bloom: false,
        multisampling: 0,
    },
    balanced: {
        tier: 'balanced',
        label: 'Balanced',
        dpr: [0.85, 1.1],
        shadows: true,
        shadowMapSize: 1024,
        bloom: true,
        multisampling: 2,
    },
    high: {
        tier: 'high',
        label: 'High',
        dpr: [1, 1.5],
        shadows: true,
        shadowMapSize: 2048,
        bloom: true,
        multisampling: 4,
    },
};

const TIER_ORDER: readonly QualityTier[] = ['potato', 'balanced', 'high'];
const PREFERENCE_ORDER: readonly QualityPreference[] = ['auto', 'potato', 'balanced', 'high'];
const STORAGE_KEY = 'edgewrath_quality_v1';

// Auto mode steps down one tier when the average frame time over a window is slower than this.
const AUTO_WINDOW_SEC = 4;
const AUTO_SLOW_FRAME_MS = 1000 / 42;
// Frames longer than this are tab switches or loading hitches, not rendering cost.
const AUTO_IGNORE_FRAME_MS = 250;
// Skip measuring right after a change, while shaders recompile.
const AUTO_SETTLE_SEC = 3;

export interface QualityState {
    preference: QualityPreference;
    /** Tier Auto mode is currently using (starts from device hints, can only step down). */
    autoTier: QualityTier;
    /** Tier actually in use. */
    tier: QualityTier;
    preset: QualityPreset;
}

function isPreference(value: unknown): value is QualityPreference {
    return typeof value === 'string' && (PREFERENCE_ORDER as readonly string[]).includes(value);
}

/** Maps the Game Editor value ("Auto", "Potato", ...) to a preference. */
function creatorDefault(): QualityPreference {
    const raw = String(getConfig('defaultQuality') ?? 'Auto').trim().toLowerCase();
    return isPreference(raw) ? raw : 'auto';
}

function loadSavedPreference(): QualityPreference | null {
    try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        return isPreference(raw) ? raw : null;
    } catch {
        return null;
    }
}

function savePreference(preference: QualityPreference): void {
    try {
        window.localStorage.setItem(STORAGE_KEY, preference);
    } catch { }
}

function readGpuName(): string {
    try {
        const canvas = document.createElement('canvas');
        const gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl');
        if (!gl) return '';
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const name = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return String(name ?? '').toLowerCase();
    } catch {
        return '';
    }
}

/** Picks a starting tier from device hints. Errs low: Auto can only step down, never up. */
export function detectQualityTier(): QualityTier {
    if (typeof window === 'undefined') return 'balanced';
    const nav = navigator as Navigator & { deviceMemory?: number };
    const memoryGb = nav.deviceMemory ?? 8;
    const cores = nav.hardwareConcurrency ?? 8;
    const isTouch = window.matchMedia?.('(pointer: coarse)').matches ?? false;
    const gpu = readGpuName();

    if (/swiftshader|llvmpipe|software|basic render/.test(gpu)) return 'potato';
    if (memoryGb <= 2 || cores <= 2) return 'potato';

    if (isTouch) {
        if (memoryGb <= 4 || cores <= 4) return 'potato';
        if (/apple gpu|adreno \(tm\) 7|adreno \(tm\) 8|mali-g7[1-9]|mali-g[89]|immortalis|xclipse/.test(gpu)) {
            return 'balanced';
        }
        return memoryGb >= 8 ? 'balanced' : 'potato';
    }

    if (/intel|mali|adreno|powervr/.test(gpu)) return 'balanced';
    if (/apple m\d|nvidia|geforce|rtx|radeon|amd/.test(gpu)) return 'high';
    return 'balanced';
}

function buildState(preference: QualityPreference, autoTier: QualityTier): QualityState {
    const tier = preference === 'auto' ? autoTier : preference;
    return { preference, autoTier, tier, preset: QUALITY_PRESETS[tier] };
}

let state: QualityState | null = null;
const listeners = new Set<() => void>();

function getState(): QualityState {
    if (!state) {
        state = buildState(loadSavedPreference() ?? creatorDefault(), detectQualityTier());
    }
    return state;
}

function setState(next: QualityState): void {
    state = next;
    for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
}

export function getQuality(): QualityState {
    return getState();
}

/** Sets and saves the player's choice. Picking Auto restarts detection from device hints. */
export function setQualityPreference(preference: QualityPreference): void {
    const autoTier = preference === 'auto' ? detectQualityTier() : getState().autoTier;
    savePreference(preference);
    setState(buildState(preference, autoTier));
}

/** Advances Auto → Potato → Balanced → High → Auto, for a single cycling menu button. */
export function cycleQualityPreference(): QualityPreference {
    const current = getState().preference;
    const next = PREFERENCE_ORDER[(PREFERENCE_ORDER.indexOf(current) + 1) % PREFERENCE_ORDER.length];
    setQualityPreference(next);
    return next;
}

/** Short menu label, e.g. "Auto (Balanced)" or "High". */
export function qualityLabel(q: QualityState = getState()): string {
    return q.preference === 'auto' ? `Auto (${q.preset.label})` : q.preset.label;
}

/** React hook: re-renders when the tier or preference changes. */
export function useQuality(): QualityState {
    return useSyncExternalStore(subscribe, getState, getState);
}

/**
 * Mount once inside <Canvas>. In Auto mode, steps down one tier when frames stay slow.
 * Renders nothing.
 */
export function QualityMonitor(): null {
    const windowRef = useRef({ tier: '' as QualityTier | '', settle: AUTO_SETTLE_SEC, elapsed: 0, frames: 0 });

    useFrame((_, delta) => {
        const q = getState();
        if (q.preference !== 'auto') return;
        const w = windowRef.current;
        if (w.tier !== q.tier) {
            w.tier = q.tier;
            w.settle = AUTO_SETTLE_SEC;
            w.elapsed = 0;
            w.frames = 0;
        }
        const ms = delta * 1000;
        if (ms > AUTO_IGNORE_FRAME_MS) return;
        if (w.settle > 0) {
            w.settle -= delta;
            return;
        }
        w.elapsed += delta;
        w.frames += 1;
        if (w.elapsed < AUTO_WINDOW_SEC) return;

        const avgMs = (w.elapsed * 1000) / w.frames;
        w.elapsed = 0;
        w.frames = 0;
        const index = TIER_ORDER.indexOf(q.autoTier);
        if (avgMs > AUTO_SLOW_FRAME_MS && index > 0) {
            const lower = TIER_ORDER[index - 1];
            console.info(`[quality] Avg frame ${avgMs.toFixed(1)} ms, stepping down to ${lower}.`);
            setState(buildState('auto', lower));
        }
    });

    return null;
}