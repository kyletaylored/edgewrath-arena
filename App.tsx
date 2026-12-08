// tslint:disable
/* eslint-disable */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GameOverScreen, VictoryScreen } from './components/EndScreens';
import { GameHudTop, INITIAL_HUD } from './components/GameHud';
import { GameHudOverlays } from './components/GameHudBottom';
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
import { useLeaderboard } from './components/useLeaderboard';
import {
    ARENA_STAGES,
    HERO_CLASSES,
    STARTER_WEAPON_IDS,
    THEME,
    TOTAL_LEVELS,
    WEAPONS,
    getConfig,
} from './constants';
import { Game } from './Game';
import { shopGoldMult } from './shopUpgrades';
import { statGold } from './runStats';
import { useIntroUi } from './intro';
import { useBossIntroRunning } from './bossIntro';
import { createInitialInputSnapshot, type InputSnapshot } from './input';
import { useQuality } from './quality';
import { clearDebugRun, isDebugRun, useDebugRun } from './debugMode';
import { type HeroLoadout, type LiveHudSnapshot } from './types';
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
    // The class the current run was started with (null before the first run), and whether
    // the player has left that run for the title screen. Either one makes the next Start a fresh run.
    const runClassRef = useRef<string | null>(null);
    const runEndedRef = useRef(false);

    const [gameState, setGameState] = useState<GameState>({
        status: 'START',
        score: startScore,
        level: startLevel,
    });

    const gameStateRef = useRef(gameState);
    gameStateRef.current = gameState;

    
    const [gameKey, setGameKey] = useState(0);
    const introUi = useIntroUi();
    const bossIntroRunning = useBossIntroRunning();
    // The HUD steps aside for the round intro and for a champion's entrance.
    const cinematic = introUi.running || bossIntroRunning;
    const [isGameMenuOpen, setIsGameMenuOpen] = useState(false);
    const [isHowToPlayOpen, setIsHowToPlayOpen] = useState(false);
    const [isLeaderboardOpen, setIsLeaderboardOpen] = useState(false);
    const [audioMuted, setAudioMuted] = useState(false);
    const quality = useQuality();
    const [assistOn, setAssistOn] = useState(false);
    const assistOnRef = useRef(assistOn);
    assistOnRef.current = assistOn;

    // Saved Player Username & Standings Leaderboard (persisted + synced via Playground SDK)
    const { username, saveUsername, leaderboard, recordLeaderboardStanding } = useLeaderboard(sdk, onGameEventRef);
    const [networkSyncNote, setNetworkSyncNote] = useState<string | null>(null);

    const [loadout, setLoadout] = useState<HeroLoadout>(() =>
        createDefaultLoadout('wizard'),
    );
    const [shopTab, setShopTab] = useState<ShopTab>('stats');
    const [hud, setHud] = useState<LiveHudSnapshot>(INITIAL_HUD);
    const [showDesktopHint, setShowDesktopHint] = useState(false);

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
        if (gameState.status === 'START' && runClassRef.current !== null) runEndedRef.current = true;
    }, [gameState.status]);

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

    // Coin Purse power-ups raise every pickup; the fraction carries over to the next one.
    const goldCarryRef = useRef(0);
    const loadoutRef = useRef(loadout);
    loadoutRef.current = loadout;

    // --- Game Init / Run Control ---
    const startRun = useCallback(
        (level: number, score: number) => {
            const clampedLevel = Math.max(1, Math.min(TOTAL_LEVELS, level));
            levelStartScoreRef.current = score;
            prevLevelRef.current = clampedLevel;
            runWonRef.current = false;
            runEndedRef.current = false;
            runClassRef.current = loadoutRef.current.classId;
            if (clampedLevel === 1) {
                clearDebugRun();
                // A run from stage 1 starts fresh: no gear, moves, power-ups or gold from an
                // earlier run. Only the class and the starting hands picked on the title screen stay.
                goldCarryRef.current = 0;
                setShopTab('stats');
                setLoadout((prev) => {
                    const fresh = createDefaultLoadout(prev.classId);
                    const keep = (w: typeof prev.leftWeapon, def: typeof prev.leftWeapon) =>
                        STARTER_WEAPON_IDS.includes(w) || w === def ? w : def;
                    return {
                        ...fresh,
                        leftWeapon: keep(prev.leftWeapon, fresh.leftWeapon),
                        rightWeapon: keep(prev.rightWeapon, fresh.rightWeapon),
                    };
                });
            }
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
        const sameRun =
            !runWonRef.current &&
            !runEndedRef.current &&
            (runClassRef.current === null || runClassRef.current === loadoutRef.current.classId);
        if (persistenceEnabled && sameRun) {
            startRun(gameStateRef.current.level, levelStartScoreRef.current);
        } else {
            startRun(1, 0);
        }
    }, [startRun, persistenceEnabled]);

    // PLAY AGAIN after VICTORY
    const resetGame = useCallback(() => {
        gameAudio.resume();
        gameAudio.playConfirmSelect();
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
        const raw = amount * shopGoldMult(loadoutRef.current.shopLevels) + goldCarryRef.current;
        const gain = Math.floor(raw);
        goldCarryRef.current = raw - gain;
        statGold(gain);
        if (gain > 0) setLoadout((prev) => ({ ...prev, gold: prev.gold + gain }));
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
        if (isDebugRun()) {
            setNetworkSyncNote('Debug run: score not submitted.');
            return;
        }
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
    // A debug run (stage jump or champion skip) reports no score or progress to Playground.
    const debugRun = useDebugRun();
    usePlaygroundGameLifecycle(debugRun ? { ...gameState, score: 0, level: 1 } : gameState, sdk);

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

                {/* Top HUD over the view: XP, stage progress (or the champion's health), counters; hidden during the round intro */}
                {gameState.status === 'PLAYING' && (
                    <div className="absolute inset-0 pointer-events-none" style={{ opacity: cinematic ? 0 : 1, transition: 'opacity .3s' }}>
                        <GameHudTop {...screen} />
                    </div>
                )}
                {!cinematic && <GameHudOverlays {...screen} />}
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