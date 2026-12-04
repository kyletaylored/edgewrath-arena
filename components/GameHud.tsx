// tslint:disable
/* eslint-disable */
/**
 * In-game HUD: the compact top header (HP, wrath, gold, stage, Menu button)
 * and the overlays drawn over the 3D viewport (callout banner, boss bar,
 * desktop controls hint, touch controls).
 */

import { Pause, Zap } from 'lucide-react';
import React from 'react';
import { TOTAL_LEVELS, THEME } from '../constants';
import type { HeroClassDef, HeroLoadout, LiveHudSnapshot, StageDef, WeaponDef } from '../types';
import { gameAudio, type GameState } from '../utils/helper';
import { FantasyButton } from './FantasyUi';
import { ArenaTouchControls, type TouchState } from './TouchControls';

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

export interface GameHudHeaderProps {
    hud: LiveHudSnapshot;
    loadout: HeroLoadout;
    gameState: GameState;
    currentStage: StageDef;
    setIsGameMenuOpen: (open: boolean) => void;
}

export function GameHudHeader({
    hud,
    loadout,
    gameState,
    currentStage,
    setIsGameMenuOpen,
}: GameHudHeaderProps) {
    return (
        <header className="w-full max-w-full overflow-x-hidden flex flex-wrap items-center justify-between gap-x-1.5 gap-y-1 px-2 sm:px-3 py-1.5 bg-stone-950/90 border-b border-amber-500/35 shrink-0 z-20">
            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                {/* HP Pill */}
                <div className="flex items-center gap-1.5 px-1.5 py-0.5 rounded bg-stone-900 border border-red-500/50 text-[10px] sm:text-xs font-bold whitespace-nowrap">
                    <span className="text-red-400">HP</span>
                    <div className="w-14 sm:w-20 h-2 bg-stone-800 rounded-full overflow-hidden">
                        <div
                            className="h-full bg-gradient-to-r from-red-600 to-rose-400 transition-all duration-100"
                            style={{
                                width: `${Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100))}%`,
                            }}
                        />
                    </div>
                    <span className="text-amber-100">
                        {hud.hp}/{hud.maxHp}
                    </span>
                </div>

                {/* Wrath / Special Pill */}
                <div className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-stone-900 border border-amber-500/45 text-[10px] sm:text-xs font-bold whitespace-nowrap">
                    <Zap size={12} className="text-amber-400 shrink-0" />
                    <span className="text-amber-300">
                        {loadout.classId === 'barbarian'
                            ? `Wrath ${Math.round(hud.wrath * 100)}%`
                            : hud.specialReadyRatio >= 0.99
                                ? 'Move Ready'
                                : `${Math.round(hud.specialReadyRatio * 100)}%`}
                    </span>
                </div>

                {/* Gold & Score Pill */}
                <div className="flex items-center gap-1.5 px-1.5 py-0.5 rounded bg-stone-900 border border-yellow-500/45 text-[10px] sm:text-xs font-bold whitespace-nowrap">
                    <span className="text-yellow-300">{loadout.gold}g</span>
                    <span className="text-stone-400 max-[400px]:hidden">|</span>
                    <span className="text-amber-100 max-[400px]:hidden">
                        {gameState.score} pts
                    </span>
                </div>

                {/* Stage & Foes Pill */}
                <div className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-stone-900 border border-purple-400/40 text-[10px] sm:text-xs font-bold whitespace-nowrap">
                    <span className="text-purple-300">
                        S{currentStage.level}/{TOTAL_LEVELS}
                    </span>
                    <span className="text-stone-300">Foes: {hud.enemiesRemaining}</span>
                </div>
            </div>

            {/* Exclusively Reserved Top-Right Menu Trigger */}
            <FantasyButton
                variant="gold"
                size="sm"
                onClick={() => {
                    gameAudio.playCrispClick();
                    setIsGameMenuOpen(true);
                }}
                data-testid="menu-button"
                className="shrink-0 !min-h-[34px] !py-1 !px-2.5 !gap-1 !text-[11px]">
                <Pause size={13} />
                Menu
            </FantasyButton>
        </header>
    );
}

export interface GameHudOverlaysProps {
    gameState: GameState;
    isPaused: boolean;
    hud: LiveHudSnapshot;
    showTouchControls: boolean;
    showDesktopHint: boolean;
    leftWep: WeaponDef;
    rightWep: WeaponDef;
    currentClass: HeroClassDef;
    touchRef: React.MutableRefObject<TouchState>;
}

export function GameHudOverlays({
    gameState,
    isPaused,
    hud,
    showTouchControls,
    showDesktopHint,
    leftWep,
    rightWep,
    currentClass,
    touchRef,
}: GameHudOverlaysProps) {
    return (
        <>
            {/* Slim Non-Blocking Stage / Bee Chaos Callout Banner */}
            {gameState.status === 'PLAYING' && !isPaused && hud.bannerText && (
                <div className="absolute top-3 inset-x-0 flex justify-center pointer-events-none z-20 px-3">
                    <div
                        className="px-3 py-1 rounded-full bg-stone-950/85 border text-xs font-extrabold tracking-wide shadow-lg"
                        style={{
                            borderColor: hud.bannerAccent,
                            color: hud.bannerAccent,
                            fontFamily: THEME.fontDisplay,
                        }}>
                        {hud.bannerText}
                    </div>
                </div>
            )}

            {/* Slim Boss Health Bar (Top-Center under header, never overlapping touch corners) */}
            {gameState.status === 'PLAYING' &&
                !isPaused &&
                hud.bossName &&
                hud.bossMaxHp > 0 && (
                    <div className="absolute top-11 inset-x-0 flex justify-center pointer-events-none z-20 px-4">
                        <div className="w-full max-w-xs bg-stone-950/85 border border-red-500/70 rounded-lg px-2.5 py-1 shadow">
                            <div className="flex justify-between items-center text-[10px] font-bold text-red-300">
                                <span className="truncate">{hud.bossName}</span>
                                <span>
                                    {hud.bossHp}/{hud.bossMaxHp}
                                </span>
                            </div>
                            <div className="w-full h-1.5 bg-stone-800 rounded-full overflow-hidden mt-0.5">
                                <div
                                    className="h-full bg-gradient-to-r from-red-600 to-orange-400 transition-all duration-100"
                                    style={{
                                        width: `${Math.max(0, Math.min(100, (hud.bossHp / hud.bossMaxHp) * 100))}%`,
                                    }}
                                />
                            </div>
                        </div>
                    </div>
                )}

            {/* Transient Desktop Controls Hint (Strictly hidden on touch & auto-hides after 5s) */}
            {gameState.status === 'PLAYING' &&
                !isPaused &&
                !showTouchControls &&
                showDesktopHint && (
                    <div className="absolute bottom-3 inset-x-0 flex justify-center pointer-events-none z-20 px-3">
                        <div className="px-3 py-1 rounded-full bg-stone-950/80 border border-amber-400/30 text-[11px] text-amber-100 font-semibold">
                            WASD Move · J / L-Click: {leftWep.shortName} · K / R-Click:{' '}
                            {rightWep.shortName} · Space / E: {currentClass.specialName}
                        </div>
                    </div>
                )}

            {/* Mobile Two-Thumb Virtual Touch Controls (DOM Sibling outside Game/Canvas) */}
            {showTouchControls && gameState.status === 'PLAYING' && !isPaused && (
                <ArenaTouchControls
                    touch={touchRef}
                    leftLabel={leftWep.shortName}
                    rightLabel={rightWep.shortName}
                    specialReady={hud.specialReadyRatio >= 0.99}
                />
            )}
        </>
    );
}
