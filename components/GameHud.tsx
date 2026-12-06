// tslint:disable
/* eslint-disable */
/**
 * In-game HUD, laid out like a horde shooter's:
 * - `GameHudTop`: the hero's level shield, the stage progress bar with its set
 *   pieces marked as gem sockets (tunnel rushes, the finale or champion, the
 *   end), which turns into the champion's health bar during a duel, the
 *   experience bar under it, the pause button, and the gold / score / stage
 *   counters. Styles are in hudStyles.ts and scale with the screen.
 * The banner, the equipment tray and the touch controls are in
 * GameHudBottom.tsx, the hero's own health bar floats over the hero
 * (Game.tsx), and the small building blocks are in hudParts.tsx.
 */

import { Castle, Coins, Crown, Flag, Pause, Shield, Skull, Star, Swords } from 'lucide-react';
import React from 'react';
import { TOTAL_LEVELS } from '../constants';
import { stageMilestones, useSurvivorUi } from '../survivor';
import type { HeroLoadout, LiveHudSnapshot, StageDef } from '../types';
import { gameAudio, type GameState } from '../utils/helper';
import { clamp01, Counter, formatTime, LevelShield, Milestone } from './hudParts';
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
            className="ew-hud absolute inset-x-0 top-0 z-20 pointer-events-none select-none"
            style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}>
            <div className="flex items-start gap-[.55em] px-[.6em] pt-[.5em]">
                {/* Hero level */}
                <LevelShield level={s.level} />

                {/* Stage progress (or the champion's health during a duel), with the experience bar under it */}
                <div className="flex-1 min-w-0 flex flex-col gap-[.3em] pt-[.3em]">
                    <div className="ew-bar">
                        <span className="ew-cap ew-cap--l" />
                        <span className="ew-cap ew-cap--r" />
                        <div className="ew-bar-track">
                            <div
                                className={`ew-bar-fill${bossUp ? ' ew-bar-fill--boss' : ''}`}
                                style={{ width: `${(bossUp ? clamp01(hud.bossHp / hud.bossMaxHp) : progress) * 100}%` }}
                            />
                        </div>
                        {bossUp ? (
                            <div className="ew-bar-label ew-bar-label--split text-white">
                                <span className="flex items-center gap-[.4em] min-w-0">
                                    <Crown size="1.1em" className="text-amber-300 shrink-0" />
                                    <span className="truncate">{hud.bossName}</span>
                                </span>
                                <span className="tabular-nums shrink-0">
                                    {hud.bossHp}/{hud.bossMaxHp}
                                </span>
                            </div>
                        ) : (
                            <>
                                {ms.rushes.map((f) => (
                                    <Milestone key={f} at={f} passed={progress >= f} label="Tunnel rush">
                                        <Skull size="1em" />
                                    </Milestone>
                                ))}
                                <Milestone at={ms.finale} passed={progress >= ms.finale} label={hasChampion ? 'Champion' : 'Final wave'}>
                                    {hasChampion ? <Crown size="1em" /> : <Swords size="1em" />}
                                </Milestone>
                                <div className={`ew-bar-label tabular-nums ${hurry ? 'text-red-200' : 'text-amber-50'}`}>
                                    <span className="truncate px-[.6em] rounded-[.3em] bg-[rgba(15,9,5,.78)]">
                                        {s.timeLeft !== null
                                            ? `Survive ${formatTime(s.timeLeft)}`
                                            : `Clear the arena · ${hud.enemiesRemaining} left`}
                                    </span>
                                </div>
                                <Flag size="1em" className="absolute right-[.75em] top-1/2 -translate-y-1/2 z-[1] text-amber-200" />
                            </>
                        )}
                    </div>
                    <div className="ew-xpbar" role="progressbar" aria-label="Experience" aria-valuenow={Math.round(xpRatio * 100)}>
                        <div style={{ width: `${xpRatio * 100}%` }} />
                    </div>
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
                    className="ew-orb pointer-events-auto mt-[.05em]">
                    <Pause size="1.15em" />
                    <span className="sr-only">Menu</span>
                </button>
            </div>

            {/* Counters: gold and score on the left, stage and foes on the right */}
            <div className="flex justify-between items-start gap-[.5em] pl-[.75em] pr-[.75em] pt-[.45em]">
                <div className="flex flex-col items-start gap-[.5em]">
                    <Counter accent="#facc15" icon={<Coins size="1.05em" />}>
                        {loadout.gold}
                    </Counter>
                    <Counter accent="#fde68a" icon={<Star size="1.05em" />}>
                        {gameState.score}
                    </Counter>
                    {hud.allyMaxHp > 0 && (
                        <Counter accent="#38bdf8" icon={<Shield size="1em" />}>
                            <span className="ew-tag-label text-sky-100">Sir Bumbles</span>
                            <span className="ew-meter !w-[3.2em]">
                                <span
                                    className="bg-gradient-to-r from-sky-500 to-sky-300"
                                    style={{ width: `${clamp01(hud.allyHp / hud.allyMaxHp) * 100}%` }}
                                />
                            </span>
                        </Counter>
                    )}
                </div>
                <div className="flex flex-col items-end gap-[.5em]">
                    <Counter accent="#c084fc" icon={<Castle size="1em" />} right>
                        <span className="ew-tag-label">
                            Stage {currentStage.level}/{TOTAL_LEVELS}
                        </span>
                    </Counter>
                    <Counter accent="#f87171" icon={<Skull size="1em" />} right>
                        <span data-testid="hud-foes">{hud.enemiesRemaining}</span>
                    </Counter>
                    <HypeMeter />
                </div>
            </div>
        </div>
    );
}
