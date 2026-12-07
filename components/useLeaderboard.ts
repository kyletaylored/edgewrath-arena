// tslint:disable
/* eslint-disable */
/**
 * Standings state for App.tsx: the saved username, the local leaderboard,
 * recording a finished run (locally and to the Playground SDK), and merging
 * scores other players broadcast over the SDK.
 */

import { useCallback, useEffect, useState } from 'react';
import {
    LEADERBOARD_STORAGE_KEY,
    USERNAME_STORAGE_KEY,
    loadSavedLeaderboard,
    loadSavedUsername,
    sortLeaderboard,
} from '../leaderboardStorage';
import { isDebugRun } from '../debugMode';
import { type HeroClassId, type LeaderboardEntry } from '../types';
import { usePlayground } from '../utils/usePlayground';

type Playground = ReturnType<typeof usePlayground>;

export function useLeaderboard(sdk: Playground['sdk'], onGameEventRef: Playground['onGameEventRef']) {
    const [username, setUsername] = useState<string>(loadSavedUsername);
    const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>(() =>
        sortLeaderboard(loadSavedLeaderboard()),
    );

    const saveUsername = useCallback((nextRaw: string) => {
        const cleaned = nextRaw.slice(0, 18);
        setUsername(cleaned);
        const trimmed = cleaned.trim() || 'ArenaHero';
        try {
            window.localStorage.setItem(USERNAME_STORAGE_KEY, trimmed);
        } catch { }
        setLeaderboard((prev) => {
            const updated = prev.map((entry) =>
                entry.isPlayer ? { ...entry, username: trimmed } : entry,
            );
            try {
                window.localStorage.setItem(
                    LEADERBOARD_STORAGE_KEY,
                    JSON.stringify(updated),
                );
            } catch { }
            return updated;
        });
    }, []);

    const recordLeaderboardStanding = useCallback(
        (score: number, stage: number, classId: HeroClassId) => {
            // Debug runs (a stage jump or champion skip) stay off the boards.
            if (score <= 0 || isDebugRun()) return;
            const cleanName = username.trim() || 'ArenaHero';
            setLeaderboard((prev) => {
                const existingIdx = prev.findIndex((e) => e.isPlayer);
                const next = [...prev];
                if (existingIdx >= 0) {
                    const cur = next[existingIdx];
                    next[existingIdx] = {
                        ...cur,
                        username: cleanName,
                        score: Math.max(cur.score, score),
                        stage: score >= cur.score ? stage : Math.max(cur.stage, stage),
                        classId: score >= cur.score ? classId : cur.classId,
                    };
                } else {
                    next.push({
                        id: 'local-player',
                        username: cleanName,
                        score,
                        stage,
                        classId,
                        isPlayer: true,
                    });
                }
                const sorted = sortLeaderboard(next).slice(0, 12);
                try {
                    window.localStorage.setItem(
                        LEADERBOARD_STORAGE_KEY,
                        JSON.stringify(sorted),
                    );
                } catch { }
                return sorted;
            });
            if (sdk) {
                try {
                    sdk.scoreUpdated({
                        value: score,
                        level: String(stage),
                        playerName: cleanName,
                    });
                    sdk.sendGameEvent({
                        type: 'LEADERBOARD_SCORE',
                        username: cleanName,
                        score,
                        stage,
                        classId,
                    });
                } catch { }
            }
        },
        [sdk, username],
    );

    // Until the player picks a hero name, use their Playground display name if the SDK has one.
    // It isn't saved, so it follows the Playground name; typing a name saves that instead.
    useEffect(() => {
        if (!sdk) return;
        let saved: string | null = null;
        try {
            saved = window.localStorage.getItem(USERNAME_STORAGE_KEY);
        } catch { }
        if (saved && saved.trim() && saved.trim() !== 'ArenaHero') return;
        let cancelled = false;
        const adopt = (lobby: any) => {
            if (cancelled) return;
            const me = Array.isArray(lobby?.players) ? lobby.players.find((p: any) => p?.isCurrentPlayer) : null;
            const name = typeof me?.displayName === 'string' ? me.displayName.trim() : '';
            // Skip placeholder names such as "Player 1 (Host)".
            if (!name || /^player\s*\d/i.test(name)) return;
            setUsername((cur) => (cur.trim() === '' || cur.trim() === 'ArenaHero' ? name.slice(0, 18) : cur));
        };
        try {
            const result = sdk.getLobby(adopt);
            if (result && typeof result.then === 'function') result.then(adopt, () => { });
        } catch { }
        return () => {
            cancelled = true;
        };
    }, [sdk]);

    // Merge any leaderboard scores broadcast over the Playground SDK network API
    useEffect(() => {
        onGameEventRef.current = (event: any) => {
            if (event?.type === 'LEADERBOARD_SCORE' && typeof event.score === 'number') {
                const name = String(event.username || 'Challenger').slice(0, 18);
                setLeaderboard((prev) => {
                    const id = `net-${name.toLowerCase()}`;
                    const next = [...prev];
                    const idx = next.findIndex((e) => e.id === id);
                    const entry: LeaderboardEntry = {
                        id,
                        username: name,
                        score: event.score,
                        stage: Number(event.stage) || 1,
                        classId: (event.classId as HeroClassId) || 'barbarian',
                    };
                    if (idx >= 0) {
                        if (event.score > next[idx].score) next[idx] = entry;
                    } else {
                        next.push(entry);
                    }
                    return sortLeaderboard(next).slice(0, 12);
                });
            }
        };
    }, [onGameEventRef]);

    return { username, saveUsername, leaderboard, recordLeaderboardStanding };
}