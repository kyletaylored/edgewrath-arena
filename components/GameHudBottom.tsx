// tslint:disable
/* eslint-disable */
/**
 * The lower half of the in-game HUD (the top is GameHudTop in GameHud.tsx):
 * the arena announcement (HudBanner.tsx), the equipment tray along the bottom (both hands and the
 * special move with its charge), the desktop controls hint and the one-hand
 * touch controls.
 */

import { Zap } from 'lucide-react';
import React from 'react';
import type { HeroClassDef, HeroLoadout, LiveHudSnapshot, WeaponDef } from '../types';
import type { GameState } from '../utils/helper';
import { FallbackIcon, WEAPON_ICONS } from './fantasyIcons';
import { HudBanner } from './HudBanner';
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
            {/* Arena announcement for status changes, held and queued so each one can be read */}
            <HudBanner text={hud.bannerText} accent={hud.bannerAccent} visible={playing} />

            {/* Equipment tray: both hands and the special move */}
            {playing && (
                <div
                    className="ew-hud absolute inset-x-0 flex flex-col items-center gap-[.5em] pointer-events-none z-20 px-3"
                    style={{ bottom: 'calc(.7em + env(safe-area-inset-bottom, 0px))' }}>
                    {!showTouchControls && showDesktopHint && (
                        <div className="ew-hint">
                            WASD Move · J / L-Click: {leftWep.shortName} · K / R-Click: {rightWep.shortName} · Space / E:{' '}
                            {currentClass.specialName}
                        </div>
                    )}
                    <div className="ew-tray">
                        <TraySlot label={leftWep.shortName} keyHint={showTouchControls ? null : 'J'} color={leftWep.color}>
                            <LeftIcon size="1.6em" />
                        </TraySlot>
                        <TraySlot label={rightWep.shortName} keyHint={showTouchControls ? null : 'K'} color={rightWep.color}>
                            <RightIcon size="1.6em" />
                        </TraySlot>
                        <TraySlot
                            label={isBarbarian ? `Wrath ${Math.round(charge * 100)}%` : specialReady ? 'Ready!' : 'Charging'}
                            keyHint={showTouchControls ? null : 'Space'}
                            color="#fbbf24"
                            fill={charge}
                            glow={specialReady}>
                            <Zap size="1.6em" />
                        </TraySlot>
                    </div>
                </div>
            )}

            {/* One-hand touch controls: drag anywhere to move, double-tap for the special */}
            {showTouchControls && playing && <OneHandTouchControls touch={touchRef} specialReady={specialReady} />}
        </>
    );
}