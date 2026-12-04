// tslint:disable
/* eslint-disable */
/**
 * How to Play modal (zIndex 50, above the pause menu).
 */

import { Coins, Footprints, Sparkles, Sword, Wand } from 'lucide-react';
import React from 'react';
import { gameAudio } from '../utils/helper';
import { BannerHeader, FantasyButton, FantasyPanel } from './FantasyUi';

export interface HowToPlayProps {
    setIsHowToPlayOpen: (open: boolean) => void;
}

export function HowToPlay({
    setIsHowToPlayOpen,
}: HowToPlayProps) {
    return (
        <div
            className="fixed inset-0 bg-black/85 flex items-center justify-center p-4 overflow-y-auto touch-auto"
            style={{ zIndex: 50 }}
            data-playground-modal="true">
            <FantasyPanel className="ew-rise">
                <div className="w-full flex flex-col gap-3 [@media(max-height:450px)]:gap-2">
                    <BannerHeader>HOW TO PLAY</BannerHeader>
                    <div className="ew-parchment px-3.5 py-3 flex flex-col gap-2.5 text-xs sm:text-sm leading-snug">
                        {(
                            [
                                [Footprints, '#78350f', 'Move:', 'WASD / Arrow Keys, or drag the left-thumb stick on touch screens.'],
                                [Sword, '#9a3412', 'Left Hand Attack:', 'J or Left Mouse Click (or hold L-HAND on touch).'],
                                [Wand, '#6b21a8', 'Right Hand Attack:', 'K or Right Mouse Click (or tap R-HAND on touch).'],
                                [Sparkles, '#a16207', 'Hero Special Move:', "Spacebar or E (or tap MOVE on touch) to unleash your class's signature attack!"],
                                [Coins, '#166534', 'Win & Loot:', 'Defeat skeletons, goblins, 1v1 rival champions, and the Giant Dragon! Spend gold between rounds on Dad Jeans of Fortitude, Bee-Fireball gear, and wild dual-hand combos.'],
                            ] as const
                        ).map(([RowIcon, color, label, text]) => (
                            <p key={label} className="flex items-start gap-2.5">
                                <span
                                    className="mt-0.5 grid place-items-center w-6 h-6 rounded-full shrink-0"
                                    style={{ background: color, color: '#fef3c7', boxShadow: '0 0 0 1.5px #3a2312' }}>
                                    <RowIcon size={13} />
                                </span>
                                <span>
                                    <strong className="font-bold" style={{ color }}>
                                        {label}
                                    </strong>{' '}
                                    {text}
                                </span>
                            </p>
                        ))}
                    </div>
                    <FantasyButton
                        variant="gold"
                        autoFocus
                        className="w-full"
                        onClick={() => {
                            gameAudio.playCrispClick();
                            setIsHowToPlayOpen(false);
                        }}>
                        Close
                    </FantasyButton>
                </div>
            </FantasyPanel>
        </div>
    );
}
