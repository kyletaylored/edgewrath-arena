// tslint:disable
/* eslint-disable */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GameOverScreen, VictoryScreen } from './components/EndScreens';
import { GameHudHeader, GameHudOverlays, INITIAL_HUD } from './components/GameHud';
import { HowToPlay } from './components/HowToPlay';
import { PauseMenu } from './components/PauseMenu';
import { ShopScreen, type ShopTab } from './components/ShopScreen';
import { StandingsScreen } from './components/StandingsScreen';
import { createDefaultLoadout, TitleScreen } from './components/TitleScreen';
import { useGameFonts } from './components/useGameFonts';
import {
    createTouchState,
    useTouchMode,
    useTouchReset,
} from './components/TouchControls';
import { useFantasyStyles } from './components/FantasyUi';
import { LoadingScreen } from './components/LoadingScreen';
import {
    ARENA_STAGES,
    HERO_CLASSES,
    THEME,
    TOTAL_LEVELS,
    WEAPONS,
    getConfig,
} from './constants';
import { Game } from './Game';
import { createInitialInputSnapshot, type InputSnapshot } from './input';
import { useQuality } from './quality';
import {
    type HeroClassId,
    type HeroLoadout,
    type LeaderboardEntry,
    type LiveHudSnapshot,
} from './types';
import {
    LEADERBOARD_STORAGE_KEY,
    USERNAME_STORAGE_KEY,
    loadSavedLeaderboard,
    loadSavedUsername,
    sortLeaderboard,
} from './leaderboardStorage';
import BackgroundMusic from './utils/BackgroundMusic';
import { gameAudio, type GameState } from './utils/helper';
import {
    usePlayground,
    usePlaygroundGameLifecycle,
    usePlaygroundResume,
    useRpc,
} from './utils/usePlayground';

export default function App() {
    // Load distinctive fantasy Google Fonts
    useGameFonts();
    useFantasyStyles();

    // --- PLAYGROUND SDK INTEGRATION ---
    const { sdk, isReady, onGameEventRef } = usePlayground();
    const [exitChat] = useRpc<Record<string, unknown>, void>('ExitChat');
    const sharedInputRef = useRef<InputSnapshot>(createInitialInputSnapshot());
    const touchRef = useRef(createTouchState());
    const showTouchControls = useTouchMode(touchRef);

    // Do not remove: Playground save/resume
    const { initialLevel, initialScore, persistenceEnabled, autoStartPending } =
        usePlaygroundResume({
            isReady,
            onAutoStart: () => {
                if (gameStateRef.current.status === 'START') {
                    initGame();
                }
            },
        });

    const startLevel = Math.min(initialLevel, TOTAL_LEVELS);
    const startScore = initialScore;

    const levelStartScoreRef = useRef(startScore);
    const prevLevelRef = useRef(startLevel);
    const runWonRef = useRef(false);

    const [gameState, setGameState] = useState<GameState>({
        status: 'START',
        score: startScore,
        level: startLevel,
    });

    const gameStateRef = useRef(gameState);
    gameStateRef.current = gameState;

    const [gameKey, setGameKey] = useState(0);
    const [isGameMenuOpen, setIsGameMenuOpen] = useState(false);
    const [isHowToPlayOpen, setIsHowToPlayOpen] = useState(false);
    const [isLeaderboardOpen, setIsLeaderboardOpen] = useState(false);
    const [audioMuted, setAudioMuted] = useState(false);
    const quality = useQuality();
    const [assistOn, setAssistOn] = useState(false);
    const assistOnRef = useRef(assistOn);
    assistOnRef.current = assistOn;

    // Saved Player Username & Standings Leaderboard (persisted + synced via Playground SDK)
    const [username, setUsername] = useState<string>(loadSavedUsername);
    const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>(() =>
        sortLeaderboard(loadSavedLeaderboard()),
    );
    const [networkSyncNote, setNetworkSyncNote] = useState<string | null>(null);

    const [loadout, setLoadout] = useState<HeroLoadout>(() =>
        createDefaultLoadout('wizard'),
    );
    const [shopTab, setShopTab] = useState<ShopTab>('armor');
    const [hud, setHud] = useState<LiveHudSnapshot>(INITIAL_HUD);
    const [showDesktopHint, setShowDesktopHint] = useState(false);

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
            if (score <= 0) return;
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

    // Reset touch inputs on status / menu transitions (declared AFTER useState!)
    useTouchReset(
        touchRef,
        gameState.status,
        showTouchControls,
        isGameMenuOpen || isLeaderboardOpen,
    );

    useEffect(() => {
        gameAudio.setVolume(getConfig('defaultSfxVolume'));
    }, []);

    useEffect(() => {
        if (gameState.level !== prevLevelRef.current) {
            prevLevelRef.current = gameState.level;
            levelStartScoreRef.current = gameStateRef.current.score;
        }
    }, [gameState.level]);

    useEffect(() => {
        if (gameState.status === 'VICTORY') {
            runWonRef.current = true;
            gameAudio.playVictoryFanfare();
            recordLeaderboardStanding(
                gameStateRef.current.score,
                gameStateRef.current.level || TOTAL_LEVELS,
                loadout.classId,
            );
        } else if (gameState.status === 'GAME_OVER') {
            gameAudio.playDefeatMotif();
            recordLeaderboardStanding(
                gameStateRef.current.score,
                gameStateRef.current.level || 1,
                loadout.classId,
            );
        } else if (gameState.status === 'LEVEL_COMPLETE') {
            gameAudio.playLevelUpStinger();
            recordLeaderboardStanding(
                gameStateRef.current.score,
                gameStateRef.current.level || 1,
                loadout.classId,
            );
        }
    }, [gameState.status, loadout.classId, recordLeaderboardStanding]);

    // Brief auto-hiding desktop control hint on stage start
    useEffect(() => {
        if (gameState.status === 'PLAYING' && !showTouchControls) {
            setShowDesktopHint(true);
            const tid = window.setTimeout(() => setShowDesktopHint(false), 5000);
            return () => window.clearTimeout(tid);
        }
        setShowDesktopHint(false);
        return undefined;
    }, [gameState.status, gameKey, showTouchControls]);

    useEffect(() => {
        const canHandleBackKey =
            ['PLAYING', 'PAUSED'].includes(gameState.status) || isGameMenuOpen;
        (window as unknown as Record<string, unknown>).canHandleBackKey =
            canHandleBackKey;
        if (window.parent && window.parent !== window) {
            window.parent.postMessage(
                {
                    type: 'PLAYGROUND_CAN_HANDLE_BACK_KEY',
                    value: canHandleBackKey,
                },
                '*',
            );
        }
    }, [gameState.status, isGameMenuOpen]);

    // --- Game Init / Run Control ---
    const startRun = useCallback(
        (level: number, score: number) => {
            const clampedLevel = Math.max(1, Math.min(TOTAL_LEVELS, level));
            levelStartScoreRef.current = score;
            prevLevelRef.current = clampedLevel;
            runWonRef.current = false;
            setIsGameMenuOpen(false);
            setIsHowToPlayOpen(false);
            setIsLeaderboardOpen(false);
            Object.assign(sharedInputRef.current, createInitialInputSnapshot());
            setGameState((prev) => ({
                ...prev,
                status: 'PLAYING',
                level: clampedLevel,
                score,
            }));
            setGameKey((prev) => prev + 1);

            if (sdk) {
                sdk.startGame();
            }
        },
        [sdk],
    );

    // START and TRY AGAIN
    const initGame = useCallback(() => {
        gameAudio.resume();
        gameAudio.playConfirmSelect();
        if (persistenceEnabled && !runWonRef.current) {
            startRun(gameStateRef.current.level, levelStartScoreRef.current);
        } else {
            startRun(1, 0);
        }
    }, [startRun, persistenceEnabled]);

    // PLAY AGAIN after VICTORY
    const resetGame = useCallback(() => {
        gameAudio.resume();
        gameAudio.playConfirmSelect();
        setLoadout((prev) => createDefaultLoadout(prev.classId));
        startRun(1, 0);
    }, [startRun]);

    // Proceed from Armory Shop to Next Stage
    const startNextStage = useCallback(() => {
        gameAudio.playConfirmSelect();
        const nextLevel = Math.min(TOTAL_LEVELS, (gameStateRef.current.level || 1) + 1);
        startRun(nextLevel, gameStateRef.current.score);
    }, [startRun]);

    const handleAddGold = useCallback((amount: number) => {
        if (amount <= 0) return;
        setLoadout((prev) => ({ ...prev, gold: prev.gold + amount }));
    }, []);

    const handleTogglePause = useCallback(() => {
        if (isLeaderboardOpen) {
            setIsLeaderboardOpen(false);
            return;
        }
        if (isHowToPlayOpen) {
            setIsHowToPlayOpen(false);
            return;
        }
        setIsGameMenuOpen((prev) => !prev);
    }, [isHowToPlayOpen, isLeaderboardOpen]);

    // Standings > Global Board: sync with the Playground leaderboard
    const submitToGlobalBoard = () => {
        gameAudio.playConfirmSelect();
        if (sdk) {
            try {
                sdk.scoreUpdated({
                    value: Math.max(
                        gameState.score,
                        leaderboard.find((e) => e.isPlayer)?.score ?? 0,
                    ),
                    level: String(gameState.level || 1),
                    playerName: username.trim() || 'ArenaHero',
                });
                sdk.showLeaderboard();
            } catch { }
        }
        setNetworkSyncNote(
            isReady
                ? 'Synced with Playground Global Leaderboard!'
                : 'Standing saved locally for your hero!',
        );
    };

    // --- PLAYGROUND SDK SCORE & LIFECYCLE REPORTING ---
    usePlaygroundGameLifecycle(gameState, sdk);

    // Auto-start when ?autoplay is in the URL
    const hasAutoplayed = useRef(false);
    useEffect(() => {
        if (
            !hasAutoplayed.current &&
            new URLSearchParams(window.location.search).has('autoplay')
        ) {
            hasAutoplayed.current = true;
            initGame();
        }
    }, [initGame]);

    const currentStage =
        ARENA_STAGES[Math.max(0, Math.min(TOTAL_LEVELS - 1, (gameState.level || 1) - 1))];
    const currentClass = HERO_CLASSES[loadout.classId];
    const leftWep = WEAPONS[loadout.leftWeapon];
    const rightWep = WEAPONS[loadout.rightWeapon];
    const isPaused = isGameMenuOpen || isHowToPlayOpen || isLeaderboardOpen;
    const playerRankIdx = leaderboard.findIndex((e) => e.isPlayer);
    const playerRank = playerRankIdx >= 0 ? playerRankIdx + 1 : null;
    const isMusicPlaying =
        gameState.status === 'PLAYING' || gameState.status === 'LEVEL_COMPLETE';
    const musicUrl =
        currentStage.mode === 'boss'
            ? getConfig('bossMusicUrl')
            : getConfig('backgroundMusicUrl');

    // Props for the screen components in components/ (each takes what it needs).
    const screen = {
        gameState, setGameState, gameStateRef, levelStartScoreRef, hud, isPaused, touchRef,
        loadout, setLoadout, currentStage, currentClass, leftWep, rightWep, showTouchControls, showDesktopHint,
        username, saveUsername, leaderboard, playerRank, networkSyncNote, setNetworkSyncNote,
        initGame, resetGame, startRun, startNextStage, shopTab, setShopTab, quality,
        assistOn, setAssistOn, audioMuted, setAudioMuted, onGlobalBoard: submitToGlobalBoard,
        setIsGameMenuOpen, setIsHowToPlayOpen, setIsLeaderboardOpen,
    };

    return (
        <div
            className="fixed inset-0 overflow-hidden touch-none flex flex-col bg-stone-950 text-amber-50 select-none"
            style={{ fontFamily: THEME.fontBody }}>
            <BackgroundMusic
                url={musicUrl}
                isPlaying={isMusicPlaying}
                isMuted={audioMuted}
                volume={getConfig('defaultMusicVolume')}
            />

            {/* Compact Single-Header Gameplay HUD (fits 360px portrait with zero overflow) */}
            {gameState.status === 'PLAYING' && <GameHudHeader {...screen} />}

            {/* Main 3D Viewport Container */}
            <div className="flex-1 w-full min-h-0 relative overflow-hidden">
                <Game
                    key={gameKey}
                    gameState={gameState}
                    setGameState={setGameState}
                    exitChat={exitChat}
                    gameStateRef={gameStateRef}
                    externalInputRef={sharedInputRef}
                    touchRef={touchRef}
                    loadout={loadout}
                    onAddGold={handleAddGold}
                    onHudUpdate={setHud}
                    isPaused={isPaused}
                    onTogglePause={handleTogglePause}
                    assistOnRef={assistOnRef}
                />

                <GameHudOverlays {...screen} />
            </div>

            {gameState.status === 'START' && !autoStartPending && <TitleScreen {...screen} />}
            {gameState.status === 'LEVEL_COMPLETE' && <ShopScreen {...screen} />}
            {/* Pause menu: primary status stays PLAYING */}
            {isGameMenuOpen && gameState.status === 'PLAYING' && <PauseMenu {...screen} />}
            {isHowToPlayOpen && <HowToPlay {...screen} />}
            {isLeaderboardOpen && <StandingsScreen {...screen} />}
            {gameState.status === 'GAME_OVER' && <GameOverScreen {...screen} />}
            {gameState.status === 'VICTORY' && <VictoryScreen {...screen} />}

            <LoadingScreen title={getConfig('title')} />
        </div>
    );
}
