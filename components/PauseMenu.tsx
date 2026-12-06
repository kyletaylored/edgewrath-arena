// tslint:disable
/* eslint-disable */
/**
 * In-game pause menu (status stays PLAYING): resume, retry, leaderboard,
 * how to play, assist, audio, graphics and quit.
 */

import { Bug, Hash, LogOut, Play, RotateCw, ScrollText, Settings, Trophy, Volume2, VolumeX, Zap } from 'lucide-react';
import React from 'react';
import { TOTAL_LEVELS } from '../constants';
import { cycleQualityPreference, qualityLabel, useQuality } from '../quality';
import { setDebugMode, useDebugMode } from '../debugMode';
import { setHitNumbersOn, useHitNumbersOn } from '../hitNumbers';
import type { StageDef } from '../types';
import { gameAudio, type GameState, MenuOverlay } from '../utils/helper';
import { BannerHeader, FantasyButton, FantasyPanel } from './FantasyUi';

export interface PauseMenuProps {
    currentStage: StageDef;
    quality: ReturnType<typeof useQuality>;
    assistOn: boolean;
    setAssistOn: React.Dispatch<React.SetStateAction<boolean>>;
    audioMuted: boolean;
    setAudioMuted: (muted: boolean) => void;
    setIsGameMenuOpen: (open: boolean) => void;
    setIsHowToPlayOpen: (open: boolean) => void;
    setIsLeaderboardOpen: (open: boolean) => void;
    setGameState: React.Dispatch<React.SetStateAction<GameState>>;
    startRun: (level: number, score: number) => void;
    gameStateRef: React.MutableRefObject<GameState>;
    levelStartScoreRef: React.MutableRefObject<number>;
}

export function PauseMenu({
    currentStage,
    quality,
    assistOn,
    setAssistOn,
    audioMuted,
    setAudioMuted,
    setIsGameMenuOpen,
    setIsHowToPlayOpen,
    setIsLeaderboardOpen,
    setGameState,
    startRun,
    gameStateRef,
    levelStartScoreRef,
}: PauseMenuProps) {
    const debugOn = useDebugMode();
    const hitNumbersOn = useHitNumbersOn();
    return (
        <MenuOverlay tone="neutral" zIndex={40}>
            <FantasyPanel className="ew-rise">
                <div className="w-full flex flex-col items-center gap-3 [@media(max-height:450px)]:gap-1.5">
                    <BannerHeader>GAME MENU</BannerHeader>
                    <div className="text-[11px] text-amber-200/75 text-center -mt-1 [@media(max-height:450px)]:hidden">
                        Stage {currentStage.level}/{TOTAL_LEVELS} · {currentStage.name}
                    </div>

                    {/* ONLY Resume is full-width */}
                    <FantasyButton
                        variant="gold"
                        size="lg"
                        autoFocus
                        className="w-full"
                        onClick={() => {
                            gameAudio.playCrispClick();
                            setIsGameMenuOpen(false);
                        }}>
                        <Play size={18} />
                        Resume
                    </FantasyButton>

                    {/* All secondary buttons in a 2-col grid (3 columns on short landscape screens) */}
                    <div className="w-full grid grid-cols-2 gap-2.5 [@media(max-height:450px)]:gap-1.5 [@media(max-height:450px)]:grid-cols-3">
                        <FantasyButton
                            className="text-xs sm:text-sm max-sm:!tracking-normal"
                            onClick={() => {
                                gameAudio.playConfirmSelect();
                                setIsGameMenuOpen(false);
                                startRun(gameStateRef.current.level, levelStartScoreRef.current);
                            }}>
                            <RotateCw size={15} className="text-amber-300" />
                            Try Level Again
                        </FantasyButton>

                        <FantasyButton
                            className="text-xs sm:text-sm max-sm:!tracking-normal"
                            onClick={() => {
                                gameAudio.playCrispClick();
                                setIsLeaderboardOpen(true);
                            }}>
                            <Trophy size={15} className="text-amber-300" />
                            Leaderboard
                        </FantasyButton>

                        <FantasyButton
                            className="text-xs sm:text-sm max-sm:!tracking-normal"
                            onClick={() => {
                                gameAudio.playCrispClick();
                                setIsHowToPlayOpen(true);
                            }}>
                            <ScrollText size={15} className="text-amber-300" />
                            How to Play
                        </FantasyButton>

                        <FantasyButton
                            variant={assistOn ? 'on' : 'stone'}
                            aria-pressed={assistOn}
                            className="text-xs sm:text-sm max-sm:!tracking-normal"
                            onClick={() => {
                                gameAudio.playCrispClick();
                                setAssistOn((v) => !v);
                            }}>
                            <Zap size={15} className={assistOn ? '' : 'text-amber-300'} />
                            Assist: {assistOn ? 'On' : 'Off'}
                        </FantasyButton>

                        <FantasyButton
                            aria-pressed={!audioMuted}
                            className="text-xs sm:text-sm max-sm:!tracking-normal"
                            onClick={() => {
                                const nextMuted = gameAudio.toggleMute();
                                setAudioMuted(nextMuted);
                            }}>
                            {audioMuted ? (
                                <VolumeX size={15} className="text-amber-300" />
                            ) : (
                                <Volume2 size={15} className="text-amber-300" />
                            )}
                            Audio: {audioMuted ? 'Off' : 'On'}
                        </FantasyButton>

                        <FantasyButton
                            className="text-xs sm:text-sm max-sm:!tracking-normal"
                            onClick={() => {
                                gameAudio.playCrispClick();
                                cycleQualityPreference();
                            }}>
                            <Settings size={15} className="text-amber-300" />
                            Graphics: {qualityLabel(quality)}
                        </FantasyButton>

                        {/* Shows diagnostic overlays, such as model load status */}
                        <FantasyButton
                            variant={debugOn ? 'on' : 'stone'}
                            aria-pressed={debugOn}
                            className="text-xs sm:text-sm max-sm:!tracking-normal"
                            onClick={() => {
                                gameAudio.playCrispClick();
                                setDebugMode(!debugOn);
                            }}>
                            <Bug size={15} className={debugOn ? '' : 'text-amber-300'} />
                            Debug: {debugOn ? 'On' : 'Off'}
                        </FantasyButton>

                        {/* Floating numbers over enemies when they take a hit */}
                        <FantasyButton
                            variant={hitNumbersOn ? 'on' : 'stone'}
                            aria-pressed={hitNumbersOn}
                            className="text-xs sm:text-sm max-sm:!tracking-normal"
                            onClick={() => {
                                gameAudio.playCrispClick();
                                setHitNumbersOn(!hitNumbersOn);
                            }}>
                            <Hash size={15} className={hitNumbersOn ? '' : 'text-amber-300'} />
                            Damage numbers: {hitNumbersOn ? 'On' : 'Off'}
                        </FantasyButton>

                        <FantasyButton
                            variant="danger"
                            className="col-span-2 [@media(max-height:450px)]:col-span-1 text-xs sm:text-sm max-sm:!tracking-normal"
                            onClick={() => {
                                gameAudio.playCrispClick();
                                setIsGameMenuOpen(false);
                                setIsHowToPlayOpen(false);
                                setIsLeaderboardOpen(false);
                                setGameState((prev) => ({ ...prev, status: 'START' }));
                            }}>
                            <LogOut size={15} />
                            Quit to Menu
                        </FantasyButton>
                    </div>
                </div>
            </FantasyPanel>
        </MenuOverlay>
    );
}