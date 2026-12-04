// tslint:disable
/* eslint-disable */
/**
 * Local leaderboard persistence: storage keys, the seeded rivals, and loading
 * and sorting saved standings. components/useLeaderboard.ts owns recording
 * and Playground sync.
 */

import { type LeaderboardEntry } from './types';

export const USERNAME_STORAGE_KEY = 'edgewrath_username_v1';
export const LEADERBOARD_STORAGE_KEY = 'edgewrath_leaderboard_v1';

const SEEDED_LEADERBOARD: LeaderboardEntry[] = [
    {
        id: 'seed-1',
        username: 'IgnisSlayer',
        score: 18500,
        stage: 10,
        classId: 'barbarian',
    },
    {
        id: 'seed-2',
        username: 'BeeWizard99',
        score: 14200,
        stage: 9,
        classId: 'wizard',
    },
    {
        id: 'seed-3',
        username: 'DenimKnight',
        score: 10800,
        stage: 8,
        classId: 'paladin',
    },
    {
        id: 'seed-4',
        username: 'LuteLegend',
        score: 7600,
        stage: 6,
        classId: 'bard',
    },
    {
        id: 'seed-5',
        username: 'ShadowShank',
        score: 4800,
        stage: 4,
        classId: 'rogue',
    },
    {
        id: 'seed-6',
        username: 'SirBumblesFan',
        score: 2400,
        stage: 2,
        classId: 'monk',
    },
];

export function loadSavedUsername(): string {
    try {
        const raw = window.localStorage.getItem(USERNAME_STORAGE_KEY);
        if (raw && raw.trim().length > 0) return raw.trim().slice(0, 18);
    } catch { }
    return 'ArenaHero';
}

export function loadSavedLeaderboard(): LeaderboardEntry[] {
    try {
        const raw = window.localStorage.getItem(LEADERBOARD_STORAGE_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed) && parsed.length > 0) {
                return parsed;
            }
        }
    } catch { }
    return [...SEEDED_LEADERBOARD];
}

export function sortLeaderboard(entries: LeaderboardEntry[]): LeaderboardEntry[] {
    return [...entries].sort((a, b) => b.score - a.score || b.stage - a.stage);
}
