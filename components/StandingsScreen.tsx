// tslint:disable
/* eslint-disable */
/**
 * Arena Standings modal: editable hero name, the local leaderboard, the
 * player's local bests per hero class (runStats.ts) and the Playground global
 * board button (its SDK call is passed in from App). Playground's board takes
 * one number per player, the score, so the per-class bests stay on this device.
 */

import { Crown, Hourglass, Swords, Target, Trophy, User } from 'lucide-react';
import React from 'react';
import { HERO_CLASSES, THEME } from '../constants';
import { formatCount, formatDuration, loadClassBests } from '../runStats';
import type { LeaderboardEntry } from '../types';
import { gameAudio } from '../utils/helper';
import { BannerHeader, FantasyButton, FantasyPanel, OrnateDivider } from './FantasyUi';
import { CLASS_ICONS, FallbackIcon } from './fantasyIcons';

export interface StandingsScreenProps {
    leaderboard: LeaderboardEntry[];
    playerRank: number | null;
    username: string;
    saveUsername: (name: string) => void;
    networkSyncNote: string | null;
    setNetworkSyncNote: (note: string | null) => void;
    setIsLeaderboardOpen: (open: boolean) => void;
    onGlobalBoard: () => void;
}

export function StandingsScreen({
    leaderboard,
    playerRank,
    username,
    saveUsername,
    networkSyncNote,
    setNetworkSyncNote,
    setIsLeaderboardOpen,
    onGlobalBoard,
}: StandingsScreenProps) {
    const [classBests] = React.useState(() =>
        Object.entries(loadClassBests())
            .filter(([id]) => HERO_CLASSES[id as keyof typeof HERO_CLASSES])
            .sort((a, b) => b[1].score - a[1].score),
    );
    return (
        <div
            className="fixed inset-0 bg-black/85 flex items-center justify-center p-4 overflow-y-auto touch-auto"
            style={{ zIndex: 50 }}
            data-playground-modal="true">
            <FantasyPanel className="ew-rise">
                <div className="w-full flex flex-col gap-2.5">
                    <BannerHeader>ARENA STANDINGS</BannerHeader>
                    {playerRank && (
                        <div className="flex justify-center -mt-1">
                            <span className="ew-chip text-xs">
                                <Crown size={13} />
                                Your Rank #{playerRank}
                            </span>
                        </div>
                    )}

                    {/* Editable Saved Player Username */}
                    <div className="ew-slot flex items-center gap-2 px-2.5 py-1.5">
                        <User size={15} className="text-amber-300 shrink-0" />
                        <label
                            htmlFor="lb-username-input"
                            className="text-[11px] font-bold text-amber-300 shrink-0 uppercase tracking-wider">
                            Your Name
                        </label>
                        <input
                            id="lb-username-input"
                            type="text"
                            maxLength={18}
                            value={username}
                            onChange={(e) => saveUsername(e.target.value)}
                            placeholder="ArenaHero"
                            className="ew-input flex-1 min-w-0 min-h-[36px] px-2.5 py-1 text-sm"
                        />
                    </div>

                    {/* Standings List */}
                    <div className="flex flex-col gap-1.5">
                        {leaderboard.map((entry, idx) => {
                            const medal = ['#fbbf24', '#d1d5db', '#d97706'][idx];
                            const ci = CLASS_ICONS[entry.classId];
                            const ClassIcon = ci?.icon ?? FallbackIcon;
                            return (
                                <div
                                    key={entry.id}
                                    className={`ew-slot flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs ${entry.isPlayer ? 'ew-slot--active text-amber-50 font-bold' : 'text-stone-200'}`}>
                                    <div className="flex items-center gap-2 min-w-0">
                                        <span
                                            className="grid place-items-center w-7 h-7 rounded-full shrink-0 text-[11px] font-bold"
                                            style={{
                                                fontFamily: THEME.fontDisplay,
                                                background: medal
                                                    ? `radial-gradient(circle at 40% 35%, #fff8dc, ${medal} 55%, #3b2208)`
                                                    : '#1a120c',
                                                color: medal ? '#2a1605' : '#fcd34d',
                                                boxShadow: `0 0 0 1.5px ${medal ?? '#6b4c1e'}`,
                                            }}>
                                            {idx + 1}
                                        </span>
                                        <span className="truncate">{entry.username}</span>
                                        <span
                                            className="flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded bg-black/40 shrink-0"
                                            style={{ color: ci?.color ?? '#d8b4fe' }}>
                                            <ClassIcon size={11} />
                                            <span className="max-[380px]:hidden">
                                                {HERO_CLASSES[entry.classId]?.name ?? 'Hero'}
                                            </span>{' '}
                                            · S{entry.stage}
                                        </span>
                                    </div>
                                    <span className="font-bold text-yellow-300 shrink-0 tabular-nums">
                                        {entry.score.toLocaleString()} pts
                                    </span>
                                </div>
                            );
                        })}
                    </div>

                    {classBests.length > 0 && (
                        <div className="flex flex-col gap-1.5 pt-1" data-testid="class-bests">
                            <OrnateDivider label="Your bests by class" />
                            {classBests.map(([id, b]) => {
                                const ci = CLASS_ICONS[id];
                                const ClassIcon = ci?.icon ?? FallbackIcon;
                                return (
                                    <div key={id} className="ew-slot flex flex-col gap-1 px-2.5 py-1.5 text-xs text-stone-200">
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="flex items-center gap-1.5 min-w-0 font-bold" style={{ color: ci?.color ?? '#d8b4fe' }}>
                                                <ClassIcon size={13} />
                                                <span className="truncate">{HERO_CLASSES[id as keyof typeof HERO_CLASSES].name}</span>
                                                <span className="text-[10px] font-semibold text-stone-400 shrink-0">
                                                    {b.runs} {b.runs === 1 ? 'run' : 'runs'}
                                                </span>
                                            </span>
                                            <span className="font-bold text-yellow-300 shrink-0 tabular-nums">
                                                {b.score.toLocaleString()} pts
                                            </span>
                                        </div>
                                        <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[10.5px] text-stone-300 tabular-nums">
                                            <span>Stage {b.stage}</span>
                                            <span className="flex items-center gap-1"><Swords size={11} className="text-red-300" />{formatCount(b.foes)} foes</span>
                                            <span className="flex items-center gap-1"><Target size={11} className="text-yellow-300" />{formatCount(b.highestHit)} top hit</span>
                                            {b.fastest > 0 && (
                                                <span className="flex items-center gap-1"><Hourglass size={11} className="text-cyan-300" />{formatDuration(b.fastest)} clear</span>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}

                    {networkSyncNote && (
                        <div className="text-[11px] text-center text-emerald-300 font-semibold">
                            {networkSyncNote}
                        </div>
                    )}

                    <div className="grid grid-cols-2 gap-2.5 pt-1">
                        <FantasyButton
                            variant="arcane"
                            className="text-xs sm:text-sm max-sm:!tracking-normal"
                            onClick={onGlobalBoard}>
                            <Trophy size={15} />
                            Global Board
                        </FantasyButton>
                        <FantasyButton
                            variant="gold"
                            autoFocus
                            onClick={() => {
                                gameAudio.playCrispClick();
                                setNetworkSyncNote(null);
                                setIsLeaderboardOpen(false);
                            }}>
                            Close
                        </FantasyButton>
                    </div>
                </div>
            </FantasyPanel>
        </div>
    );
}