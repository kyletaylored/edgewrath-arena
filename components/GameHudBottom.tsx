// tslint:disable
/* eslint-disable */
/**
 * The lower half of the in-game HUD (the top is GameHudTop in GameHud.tsx):
 * the callout banner, the equipment tray along the bottom (both hands and the
 * special move with its charge), the desktop controls hint and the one-hand
 * touch controls.
 */

import { Zap } from 'lucide-react';
import React from 'react';
import { THEME } from '../constants';
import type { HeroClassDef, HeroLoadout, LiveHudSnapshot, WeaponDef } from '../types';
import type { GameState } from '../utils/helper';
import { FallbackIcon, WEAPON_ICONS } from './fantasyIcons';
import { clamp01, TraySlot } from './hudParts';
import { OneHandTouchControls } from './OneHandControls';
import type { TouchState } from './TouchControls';

export interface GameHudOverlaysProps {
    gameState: GameState;
    isPaused: boolean;
    hud: LiveHudSnapshot;
    loadout: HeroLoadout;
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
    loadout,
    showTouchControls,
    showDesktopHint,
    leftWep,
    rightWep,
    currentClass,
    touchRef,
}: GameHudOverlaysProps) {
    const playing = gameState.status === 'PLAYING' && !isPaused;
    const isBarbarian = loadout.classId === 'barbarian';
    const charge = isBarbarian ? clamp01(hud.wrath) : clamp01(hud.specialReadyRatio);
    const specialReady = hud.specialReadyRatio >= 0.99;
    const LeftIcon = WEAPON_ICONS[leftWep.id] ?? FallbackIcon;
    const RightIcon = WEAPON_ICONS[rightWep.id] ?? FallbackIcon;
    return (
        <>
            {/* Callout banner, just under the top bars */}
            {playing && hud.bannerText && (
                <div className="absolute top-[136px] sm:top-[92px] inset-x-0 flex justify-center pointer-events-none z-20 px-3">
                    <div
                        className="px-3 py-1 rounded-full bg-stone-950/85 border text-xs sm:text-sm font-extrabold tracking-wide shadow-lg"
                        style={{
                            borderColor: hud.bannerAccent,
                            color: hud.bannerAccent,
                            fontFamily: THEME.fontDisplay,
                        }}>
                        {hud.bannerText}
                    </div>
                </div>
            )}

            {/* Equipment tray: both hands and the special move */}
            {playing && (
                <div
                    className="absolute inset-x-0 flex flex-col items-center gap-1.5 pointer-events-none z-20 px-3"
                    style={{ bottom: 'calc(10px + env(safe-area-inset-bottom, 0px))' }}>
                    {!showTouchControls && showDesktopHint && (
                        <div className="px-3 py-1 rounded-full bg-stone-950/80 border border-amber-400/30 text-[11px] text-amber-100 font-semibold">
                            WASD Move · J / L-Click: {leftWep.shortName} · K / R-Click: {rightWep.shortName} · Space / E:{' '}
                            {currentClass.specialName}
                        </div>
                    )}
                    <div className="flex gap-1.5 p-1.5 rounded-lg bg-black/70 border border-amber-500/40 shadow-lg">
                        <TraySlot label={leftWep.shortName} keyHint={showTouchControls ? null : 'J'} color={leftWep.color}>
                            <LeftIcon size={20} />
                        </TraySlot>
                        <TraySlot label={rightWep.shortName} keyHint={showTouchControls ? null : 'K'} color={rightWep.color}>
                            <RightIcon size={20} />
                        </TraySlot>
                        <TraySlot
                            label={isBarbarian ? `Wrath ${Math.round(charge * 100)}%` : specialReady ? 'Ready!' : 'Charging'}
                            keyHint={showTouchControls ? null : 'Space'}
                            color="#fbbf24"
                            fill={charge}
                            glow={specialReady}>
                            <Zap size={20} />
                        </TraySlot>
                    </div>
                </div>
            )}

            {/* One-hand touch controls: drag anywhere to move, double-tap for the special */}
            {showTouchControls && playing && <OneHandTouchControls touch={touchRef} specialReady={specialReady} />}
        </>
    );
}
