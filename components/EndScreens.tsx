// tslint:disable
/* eslint-disable */
/**
 * End-of-run screens: Defeated (GAME_OVER) and Arena Champion (VICTORY),
 * each with the run summary from runStats.ts (components/RunSummary.tsx).
 */

import { RotateCw, ShieldOff, Trophy, Users } from 'lucide-react';
import React, { useState } from 'react';
import { TOTAL_LEVELS } from '../constants';
import { finishRun } from '../runStats';
import type { HeroLoadout, StageDef } from '../types';
import { gameAudio, type GameState, MenuOverlay } from '../utils/helper';
import { FantasyButton, FantasyPanel, Medallion, OrnateDivider } from './FantasyUi';
import { RunSummaryView } from './RunSummary';

export interface GameOverScreenProps {
    username: string;
    gameState: GameState;
    playerRank: number | null;
    setIsLeaderboardOpen: (open: boolean) => void;
    setGameState: React.Dispatch<React.SetStateAction<GameState>>;
    currentStage: StageDef;
    loadout: HeroLoadout;
    initGame: () => void;
}

export function GameOverScreen({
    username,
    gameState,
    playerRank,
    setIsLeaderboardOpen,
    setGameState,
    currentStage,
    loadout,
    initGame,
}: GameOverScreenProps) {
    // Read once when the screen opens; the counters stay put until the next run starts.
    const [summary] = useState(() => finishRun(gameState.score, currentStage.level, false, loadout.shopLevels));
    return (
        <MenuOverlay tone="danger" zIndex={40}>
            <FantasyPanel tone="danger" className="ew-rise sm:!max-w-xl">
                <div className="w-full flex flex-col items-center gap-3 [@media(max-height:450px)]:gap-1.5">
                    <Medallion size={64} color="#f87171" className="mt-1 [@media(max-height:450px)]:!hidden">
                        <ShieldOff size={30} />
                    </Medallion>
                    <h2 className="ew-title ew-title--danger text-4xl sm:text-5xl [@media(max-height:450px)]:text-2xl text-center">
                        DEFEATED!
                    </h2>
                    <OrnateDivider />
                    <p className="text-sm text-amber-100 text-center">
                        {username.trim() || 'ArenaHero'} fell on Stage {currentStage.level} of {TOTAL_LEVELS}
                    </p>
                    <RunSummaryView summary={summary} rank={playerRank} />
                    <FantasyButton
                        variant="gold"
                        size="lg"
                        autoFocus
                        onClick={initGame}
                        data-testid="start-button"
                        className="w-full">
                        <RotateCw size={18} />
                        TRY AGAIN
                    </FantasyButton>
                    <div className="w-full grid grid-cols-2 gap-2.5">
                        <FantasyButton
                            className="text-xs sm:text-sm max-sm:!tracking-normal"
                            onClick={() => {
                                gameAudio.playCrispClick();
                                setIsLeaderboardOpen(true);
                            }}>
                            <Trophy size={15} className="text-amber-300" />
                            Standings
                        </FantasyButton>
                        <FantasyButton
                            className="text-xs sm:text-sm max-sm:!tracking-normal"
                            onClick={() => {
                                gameAudio.playCrispClick();
                                setGameState((prev) => ({ ...prev, status: 'START' }));
                            }}>
                            <Users size={15} className="text-amber-300" />
                            Change Hero
                        </FantasyButton>
                    </div>
                </div>
            </FantasyPanel>
        </MenuOverlay>
    );
}

export interface VictoryScreenProps {
    username: string;
    gameState: GameState;
    playerRank: number | null;
    setIsLeaderboardOpen: (open: boolean) => void;
    setGameState: React.Dispatch<React.SetStateAction<GameState>>;
    loadout: HeroLoadout;
    resetGame: () => void;
}

export function VictoryScreen({
    username,
    gameState,
    playerRank,
    setIsLeaderboardOpen,
    setGameState,
    loadout,
    resetGame,
}: VictoryScreenProps) {
    const [summary] = useState(() => finishRun(gameState.score, TOTAL_LEVELS, true, loadout.shopLevels));
    return (
        <MenuOverlay tone="victory" zIndex={40}>
            <FantasyPanel tone="victory" className="ew-rise sm:!max-w-xl">
                <div className="w-full flex flex-col items-center gap-3 [@media(max-height:450px)]:gap-1.5">
                    <div className="relative mt-1 [@media(max-height:450px)]:hidden">
                        <div
                            className="ew-anim absolute -inset-5 rounded-full"
                            style={{ background: 'radial-gradient(circle, rgba(251,191,36,.45), transparent 65%)', animation: 'ew-pulse 2.2s ease-in-out infinite' }}
                        />
                        <Medallion size={72} color="#fbbf24">
                            <Trophy size={36} />
                        </Medallion>
                    </div>
                    <h2 className="ew-title text-4xl sm:text-5xl [@media(max-height:450px)]:text-2xl text-center">
                        ARENA CHAMPION!
                    </h2>
                    <OrnateDivider />
                    <p className="text-sm text-emerald-100 text-center">
                        {username.trim() || 'ArenaHero'} conquered all {TOTAL_LEVELS} stages!
                    </p>
                    <RunSummaryView summary={summary} rank={playerRank} />
                    <FantasyButton
                        variant="emerald"
                        size="lg"
                        autoFocus
                        onClick={resetGame}
                        data-testid="start-button"
                        className="w-full">
                        <RotateCw size={18} />
                        PLAY AGAIN
                    </FantasyButton>
                    <div className="w-full grid grid-cols-2 gap-2.5">
                        <FantasyButton
                            className="text-xs sm:text-sm max-sm:!tracking-normal"
                            onClick={() => {
                                gameAudio.playCrispClick();
                                setIsLeaderboardOpen(true);
                            }}>
                            <Trophy size={15} className="text-amber-300" />
                            Standings
                        </FantasyButton>
                        <FantasyButton
                            className="text-xs sm:text-sm max-sm:!tracking-normal"
                            onClick={() => {
                                gameAudio.playCrispClick();
                                setGameState((prev) => ({ ...prev, status: 'START' }));
                            }}>
                            <Users size={15} className="text-amber-300" />
                            Change Hero
                        </FantasyButton>
                    </div>
                </div>
            </FantasyPanel>
        </MenuOverlay>
    );
}
