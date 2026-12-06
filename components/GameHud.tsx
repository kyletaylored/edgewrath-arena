// tslint:disable
/* eslint-disable */
/**
 * In-game HUD, laid out like a horde shooter's:
 * - `GameHudTop`: a thin XP line along the very top, the hero level, the stage
 *   progress bar with its set pieces marked (tunnel rushes, the finale or
 *   champion, the end), which turns into the champion's health bar during a
 *   duel, the pause button, and the gold / score / stage counters.
 * The banner, the equipment tray and the touch controls are in
 * GameHudBottom.tsx, the hero's own health bar floats over the hero
 * (Game.tsx), and the small building blocks are in hudParts.tsx.
 */

import { Coins, Crown, Flag, Pause, Skull, Star, Swords } from 'lucide-react';
import React from 'react';
import { TOTAL_LEVELS, THEME } from '../constants';
import { stageMilestones, useSurvivorUi } from '../survivor';
import type { HeroLoadout, LiveHudSnapshot, StageDef } from '../types';
import { gameAudio, type GameState } from '../utils/helper';
import { BAR_TEXT_SHADOW, clamp01, Counter, formatTime, Milestone } from './hudParts';
import { HypeMeter } from './HypeMeter';

/** HUD values before the first update from Game. */
export const INITIAL_HUD: LiveHudSnapshot = {
    hp: 140,
    maxHp: 140,
    wrath: 0,
    specialReadyRatio: 1,
    enemiesRemaining: 0,
    bossName: null,
    bossHp: 0,
    bossMaxHp: 0,
    allyHp: 0,
    allyMaxHp: 0,
    bannerText: null,
    bannerAccent: '#fbbf24',
    beeAlertCount: 0,
};


export interface GameHudTopProps {
    hud: LiveHudSnapshot;
    loadout: HeroLoadout;
    gameState: GameState;
    currentStage: StageDef;
    setIsGameMenuOpen: (open: boolean) => void;
}

export function GameHudTop({ hud, loadout, gameState, currentStage, setIsGameMenuOpen }: GameHudTopProps) {
    const s = useSurvivorUi();
    const xpRatio = clamp01(s.xp / Math.max(1, s.xpNext));
    const bossUp = !!hud.bossName && hud.bossMaxHp > 0;
    const finaleWave = currentStage.waves[currentStage.waves.length - 1];
    const hasChampion = !!(finaleWave?.rival || finaleWave?.boss);
    const ms = stageMilestones(currentStage.level);
    const progress = s.timeLeft !== null ? clamp01(1 - s.timeLeft / Math.max(1, s.timeTotal)) : 1;
    const hurry = s.timeLeft !== null && s.timeLeft <= 10;

    return (
        <div
            className="absolute inset-x-0 top-0 z-20 pointer-events-none select-none"
            style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}>
            {/* Experience: a thin line along the very top edge */}
            <div className="h-[6px] w-full bg-black/75" role="progressbar" aria-label="Experience" aria-valuenow={Math.round(xpRatio * 100)}>
                <div
                    className="h-full bg-gradient-to-r from-cyan-400 to-sky-300 transition-[width] duration-200"
                    style={{ width: `${xpRatio * 100}%`, boxShadow: '0 0 8px rgba(56,189,248,.8)' }}
                />
            </div>

            <div className="flex items-stretch gap-1.5 px-2 pt-1.5">
                {/* Hero level */}
                <div
                    className="min-w-[36px] h-8 px-1.5 flex items-center justify-center rounded-md border-2 border-cyan-400 bg-stone-950/90 text-cyan-100 text-base font-black tabular-nums"
                    style={{ fontFamily: THEME.fontDisplay }}
                    aria-label={`Level ${s.level}`}
                    data-testid="hud-level">
                    {s.level}
                </div>

                {/* Stage progress, or the champion's health during a duel */}
                <div className="relative flex-1 min-w-0 h-8 rounded-md border-2 border-black bg-stone-900/90 overflow-hidden shadow-[0_2px_6px_rgba(0,0,0,.6)]">
                    {bossUp ? (
                        <>
                            <div
                                className="absolute inset-y-0 left-0 bg-gradient-to-b from-red-500 to-red-700 transition-[width] duration-100"
                                style={{ width: `${clamp01(hud.bossHp / hud.bossMaxHp) * 100}%` }}
                            />
                            <div
                                className="absolute inset-0 flex items-center justify-between gap-2 px-2 text-[11px] sm:text-sm font-extrabold text-white"
                                style={{ textShadow: BAR_TEXT_SHADOW }}>
                                <span className="flex items-center gap-1 min-w-0">
                                    <Crown size={14} className="text-amber-300 shrink-0" />
                                    <span className="truncate">{hud.bossName}</span>
                                </span>
                                <span className="tabular-nums shrink-0">
                                    {hud.bossHp}/{hud.bossMaxHp}
                                </span>
                            </div>
                        </>
                    ) : (
                        <>
                            <div
                                className="absolute inset-y-0 left-0 bg-gradient-to-b from-amber-400 to-orange-600 transition-[width] duration-200"
                                style={{ width: `${progress * 100}%` }}
                            />
                            {ms.rushes.map((f) => (
                                <Milestone key={f} at={f} passed={progress >= f} label="Tunnel rush">
                                    <Skull size={12} />
                                </Milestone>
                            ))}
                            <Milestone at={ms.finale} passed={progress >= ms.finale} label={hasChampion ? 'Champion' : 'Final wave'}>
                                {hasChampion ? <Crown size={13} /> : <Swords size={12} />}
                            </Milestone>
                            <div
                                className={`absolute inset-0 flex items-center justify-center text-[11px] sm:text-sm font-extrabold tabular-nums ${hurry ? 'text-red-100' : 'text-white'}`}
                                style={{ textShadow: BAR_TEXT_SHADOW }}>
                                <span className="px-1.5 rounded bg-black/45">
                                    {s.timeLeft !== null
                                        ? `Survive ${formatTime(s.timeLeft)}`
                                        : `Clear the arena · ${hud.enemiesRemaining} left`}
                                </span>
                            </div>
                            <Flag size={13} className="absolute right-1 top-1/2 -translate-y-1/2 text-amber-100" />
                        </>
                    )}
                </div>

                {/* Pause */}
                <button
                    type="button"
                    onClick={() => {
                        gameAudio.playCrispClick();
                        setIsGameMenuOpen(true);
                    }}
                    data-testid="menu-button"
                    aria-label="Menu"
                    className="pointer-events-auto w-9 h-8 shrink-0 flex items-center justify-center rounded-md border-2 border-amber-400 bg-stone-950/90 text-amber-200 active:translate-y-px">
                    <Pause size={16} />
                    <span className="sr-only">Menu</span>
                </button>
            </div>

            {/* Counters: gold and score on the left, stage and foes on the right */}
            <div className="flex justify-between items-start gap-2 px-2 pt-1.5">
                <div className="flex flex-col gap-1">
                    <Counter accent="#facc15">
                        <Coins size={13} className="text-yellow-300" />
                        {loadout.gold}
                    </Counter>
                    <Counter accent="#fde68a">
                        <Star size={13} className="text-amber-200" />
                        {gameState.score}
                    </Counter>
                    {hud.allyMaxHp > 0 && (
                        <Counter accent="#38bdf8">
                            <span className="text-sky-200 text-[10px] sm:text-xs">Sir Bumbles</span>
                            <span className="inline-block w-10 h-1.5 rounded-full bg-stone-800 overflow-hidden">
                                <span
                                    className="block h-full bg-sky-400"
                                    style={{ width: `${clamp01(hud.allyHp / hud.allyMaxHp) * 100}%` }}
                                />
                            </span>
                        </Counter>
                    )}
                </div>
                <div className="flex flex-col items-end gap-1">
                    <Counter accent="#c084fc" right>
                        Stage {currentStage.level}/{TOTAL_LEVELS}
                    </Counter>
                    <Counter accent="#f87171" right>
                        <Skull size={12} className="text-red-300" />
                        <span data-testid="hud-foes">{hud.enemiesRemaining}</span>
                    </Counter>
                    <HypeMeter />
                </div>
            </div>
        </div>
    );
}