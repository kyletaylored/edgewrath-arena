// tslint:disable
/* eslint-disable */
import {
    Info,
    Pause,
    Play,
    RotateCw,
    Settings,
    Trophy,
    Volume2,
    VolumeX,
    Zap,
} from 'lucide-react';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
    ArenaTouchControls,
    createTouchState,
    useTouchMode,
    useTouchReset,
} from './components/TouchControls';
import {
    ARENA_STAGES,
    ARMOR_LIST,
    HERO_CLASSES,
    HERO_CLASS_LIST,
    SHOP_WEAPON_IDS,
    STARTER_WEAPON_IDS,
    THEME,
    TOTAL_LEVELS,
    UPGRADE_LIST,
    WEAPONS,
    getConfig,
} from './constants';
import { Game } from './Game';
import { createInitialInputSnapshot, type InputSnapshot } from './input';
import { cycleQualityPreference, qualityLabel, useQuality } from './quality';
import {
    type ArmorId,
    type HeroClassId,
    type HeroLoadout,
    type LeaderboardEntry,
    type LiveHudSnapshot,
    type UpgradeId,
    type WeaponId,
} from './types';

const USERNAME_STORAGE_KEY = 'edgewrath_username_v1';
const LEADERBOARD_STORAGE_KEY = 'edgewrath_leaderboard_v1';

const SEEDED_LEADERBOARD: LeaderboardEntry[] = [
    {
        id: 'seed-1',
        username: 'IgnisSlayer',
        score: 18500,
        stage: 10,
        classId: 'barbarian',
    },
    {
        id: 'seed-2',
        username: 'BeeWizard99',
        score: 14200,
        stage: 9,
        classId: 'wizard',
    },
    {
        id: 'seed-3',
        username: 'DenimKnight',
        score: 10800,
        stage: 8,
        classId: 'paladin',
    },
    {
        id: 'seed-4',
        username: 'LuteLegend',
        score: 7600,
        stage: 6,
        classId: 'bard',
    },
    {
        id: 'seed-5',
        username: 'ShadowShank',
        score: 4800,
        stage: 4,
        classId: 'rogue',
    },
    {
        id: 'seed-6',
        username: 'SirBumblesFan',
        score: 2400,
        stage: 2,
        classId: 'monk',
    },
];

function loadSavedUsername(): string {
    try {
        const raw = window.localStorage.getItem(USERNAME_STORAGE_KEY);
        if (raw && raw.trim().length > 0) return raw.trim().slice(0, 18);
    } catch { }
    return 'ArenaHero';
}

function loadSavedLeaderboard(): LeaderboardEntry[] {
    try {
        const raw = window.localStorage.getItem(LEADERBOARD_STORAGE_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed) && parsed.length > 0) {
                return parsed;
            }
        }
    } catch { }
    return [...SEEDED_LEADERBOARD];
}

function sortLeaderboard(entries: LeaderboardEntry[]): LeaderboardEntry[] {
    return [...entries].sort((a, b) => b.score - a.score || b.stage - a.stage);
}
import BackgroundMusic from './utils/BackgroundMusic';
import { gameAudio, type GameState, MenuOverlay } from './utils/helper';
import {
    usePlayground,
    usePlaygroundGameLifecycle,
    usePlaygroundResume,
    useRpc,
} from './utils/usePlayground';

function createDefaultLoadout(classId: HeroClassId = 'wizard'): HeroLoadout {
    const cls = HERO_CLASSES[classId];
    return {
        classId,
        leftWeapon: cls.defaultLeft,
        rightWeapon: cls.defaultRight,
        ownedWeapons: [...STARTER_WEAPON_IDS],
        ownedArmor: [],
        ownedUpgrades: [],
        gold: 0,
    };
}

const INITIAL_HUD: LiveHudSnapshot = {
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

export default function App() {
    // Load distinctive fantasy Google Fonts
    useEffect(() => {
        const id = 'edgewrath-google-fonts';
        if (document.getElementById(id)) return;
        const link = document.createElement('link');
        link.id = id;
        link.rel = 'stylesheet';
        link.href =
            'https://fonts.googleapis.com/css2?family=Cinzel:wght@700;900&family=Fredoka:wght@400..700&display=swap';
        document.head.appendChild(link);

        // Fredoka tops out at 700, so the heavier weight classes made the browser fake-bold it,
        // which reads as bloated. Cap body text at 600 and leave the Cinzel headings at 900.
        const style = document.createElement('style');
        style.id = `${id}-weights`;
        style.textContent = `
      body { -webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale; }
      :root .font-bold, :root .font-extrabold, :root .font-black { font-weight: 600; }
      :root [style*="Cinzel"].font-black { font-weight: 900; }
    `;
        document.head.appendChild(style);
    }, []);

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
    const [shopTab, setShopTab] = useState<'armor' | 'weapons' | 'moves'>('armor');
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

    // Select class on Start Screen
    const selectClass = (classId: HeroClassId) => {
        gameAudio.playCrispClick();
        const cls = HERO_CLASSES[classId];
        setLoadout((prev) => ({
            ...prev,
            classId,
            leftWeapon: cls.defaultLeft,
            rightWeapon: cls.defaultRight,
        }));
    };

    // Cycle starter weapon in Left or Right hand on Start Screen
    const cycleStarterWeapon = (hand: 'left' | 'right') => {
        gameAudio.playCrispClick();
        setLoadout((prev) => {
            const current = hand === 'left' ? prev.leftWeapon : prev.rightWeapon;
            const idx = STARTER_WEAPON_IDS.indexOf(current);
            const next = STARTER_WEAPON_IDS[(idx + 1) % STARTER_WEAPON_IDS.length];
            return hand === 'left'
                ? { ...prev, leftWeapon: next }
                : { ...prev, rightWeapon: next };
        });
    };

    // Shop Purchases & Dual-Hand Equipping
    const buyArmor = (armorId: ArmorId, cost: number) => {
        if (loadout.ownedArmor.includes(armorId)) return;
        if (loadout.gold < cost) {
            gameAudio.playErrorBuzz();
            return;
        }
        gameAudio.playPowerupChime();
        setLoadout((prev) => ({
            ...prev,
            gold: prev.gold - cost,
            ownedArmor: [...prev.ownedArmor, armorId],
        }));
    };

    const buyOrEquipWeapon = (weaponId: WeaponId, hand: 'left' | 'right') => {
        const w = WEAPONS[weaponId];
        const owned = loadout.ownedWeapons.includes(weaponId);
        if (!owned) {
            if (loadout.gold < w.cost) {
                gameAudio.playErrorBuzz();
                return;
            }
            gameAudio.playPowerupChime();
            setLoadout((prev) => ({
                ...prev,
                gold: prev.gold - w.cost,
                ownedWeapons: [...prev.ownedWeapons, weaponId],
                leftWeapon: hand === 'left' ? weaponId : prev.leftWeapon,
                rightWeapon: hand === 'right' ? weaponId : prev.rightWeapon,
            }));
        } else {
            gameAudio.playConfirmSelect();
            setLoadout((prev) =>
                hand === 'left'
                    ? { ...prev, leftWeapon: weaponId }
                    : { ...prev, rightWeapon: weaponId },
            );
        }
    };

    const buyUpgrade = (upgradeId: UpgradeId, cost: number) => {
        if (loadout.ownedUpgrades.includes(upgradeId)) return;
        if (loadout.gold < cost) {
            gameAudio.playErrorBuzz();
            return;
        }
        gameAudio.playPowerupChime();
        setLoadout((prev) => ({
            ...prev,
            gold: prev.gold - cost,
            ownedUpgrades: [...prev.ownedUpgrades, upgradeId],
        }));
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
            {gameState.status === 'PLAYING' && (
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
                    <button
                        type="button"
                        onClick={() => {
                            gameAudio.playCrispClick();
                            setIsGameMenuOpen(true);
                        }}
                        data-testid="menu-button"
                        className="shrink-0 min-h-[34px] px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 font-extrabold text-xs flex items-center gap-1 shadow transition-colors">
                        <Pause size={13} />
                        Menu
                    </button>
                </header>
            )}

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
            </div>

            {/* =================================================================== */}
            {/* START SCREEN — 6-Class Hero Creator + Dual-Hand Mix & Match         */}
            {/* =================================================================== */}
            {gameState.status === 'START' && !autoStartPending && (
                <MenuOverlay tone="neutral" zIndex={40}>
                    <div className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-stone-950 border-2 border-amber-500/75 rounded-2xl p-4 [@media(max-height:450px)]:p-3 gap-2.5 [@media(max-height:450px)]:gap-1.5 shadow-2xl">
                        <h1
                            className="text-2xl sm:text-3xl [@media(max-height:450px)]:text-xl font-black text-amber-400 text-center leading-tight tracking-wide"
                            style={{ fontFamily: THEME.fontDisplay }}>
                            {getConfig('title')}
                        </h1>
                        <p className="text-xs text-amber-100/85 text-center line-clamp-2 [@media(max-height:450px)]:hidden">
                            Conquer 10 escalating rounds with 6 hero classes, dual-wield
                            staves &amp; pistols, earn gold for silly gear, and climb the
                            leaderboard!
                        </p>

                        {/* Primary CTA Placed Above Secondary Panels so 800x360 Never Clips It */}
                        <button
                            type="button"
                            onClick={initGame}
                            autoFocus
                            data-testid="start-button"
                            className="w-full min-h-[48px] px-4 py-2.5 [@media(max-height:450px)]:py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-stone-950 font-black text-base sm:text-lg [@media(max-height:450px)]:text-sm flex items-center justify-center gap-2 shadow-lg transition-colors">
                            <Play size={20} />
                            START 10-ROUND CAMPAIGN
                        </button>

                        <div className="w-full grid grid-cols-2 gap-2">
                            <button
                                type="button"
                                onClick={() => {
                                    gameAudio.playCrispClick();
                                    setIsLeaderboardOpen(true);
                                }}
                                className="min-h-[44px] px-3 py-1.5 rounded-xl bg-stone-800 hover:bg-stone-700 border border-amber-400/50 text-amber-300 font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-colors">
                                <Trophy size={15} />
                                Standings{playerRank ? ` (#${playerRank})` : ''}
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    gameAudio.playCrispClick();
                                    setIsHowToPlayOpen(true);
                                }}
                                className="min-h-[44px] px-3 py-1.5 rounded-xl bg-stone-800 hover:bg-stone-700 border border-stone-600 text-amber-100 font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-colors">
                                <Info size={15} />
                                How to Play
                            </button>
                        </div>

                        {/* Saved Hero Username for Leaderboard Tracking */}
                        <div className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-stone-900 border border-stone-700 [@media(max-height:450px)]:hidden">
                            <label
                                htmlFor="hero-username-input"
                                className="text-[11px] font-bold text-amber-300 shrink-0">
                                Hero Name:
                            </label>
                            <input
                                id="hero-username-input"
                                type="text"
                                maxLength={18}
                                value={username}
                                onChange={(e) => saveUsername(e.target.value)}
                                placeholder="ArenaHero"
                                className="flex-1 min-w-0 bg-stone-950 border border-stone-600 focus:border-amber-400 rounded-lg px-2 py-1 text-xs font-bold text-white outline-none"
                            />
                        </div>

                        {/* 6 Playable Hero Classes Selector */}
                        <div className="w-full">
                            <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300/90 mb-1">
                                Choose Your Class (6 Classes)
                            </div>
                            <div className="grid grid-cols-3 gap-1.5">
                                {HERO_CLASS_LIST.map((cls) => {
                                    const selected = loadout.classId === cls.id;
                                    return (
                                        <button
                                            key={cls.id}
                                            type="button"
                                            onClick={() => selectClass(cls.id)}
                                            className={`min-h-[40px] px-2 py-1.5 rounded-lg border text-xs font-bold transition-colors ${selected
                                                    ? 'bg-amber-500/25 border-amber-400 text-amber-200 shadow'
                                                    : 'bg-stone-900 border-stone-700 text-stone-300 hover:border-amber-500/50'
                                                }`}>
                                            {cls.name}
                                        </button>
                                    );
                                })}
                            </div>
                            <div className="mt-1.5 px-2.5 py-1.5 rounded-lg bg-stone-900/90 border border-stone-700 text-[11px] text-stone-200 [@media(max-height:450px)]:hidden">
                                <span className="font-bold text-amber-300">
                                    {currentClass.name}:
                                </span>{' '}
                                {currentClass.tagline}{' '}
                                <span className="text-purple-300 font-semibold">
                                    ({currentClass.specialName})
                                </span>
                            </div>
                        </div>

                        {/* Mix-and-Match Dual-Hand Starting Weapons */}
                        <div className="w-full grid grid-cols-2 gap-2">
                            <button
                                type="button"
                                onClick={() => cycleStarterWeapon('left')}
                                className="min-h-[44px] px-2.5 py-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 border border-orange-500/50 text-left transition-colors">
                                <div className="text-[10px] uppercase font-bold text-orange-300">
                                    Left Hand (Tap Swap)
                                </div>
                                <div className="text-xs font-extrabold text-white truncate">
                                    {leftWep.name}
                                </div>
                            </button>
                            <button
                                type="button"
                                onClick={() => cycleStarterWeapon('right')}
                                className="min-h-[44px] px-2.5 py-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 border border-purple-500/50 text-left transition-colors">
                                <div className="text-[10px] uppercase font-bold text-purple-300">
                                    Right Hand (Tap Swap)
                                </div>
                                <div className="text-xs font-extrabold text-white truncate">
                                    {rightWep.name}
                                </div>
                            </button>
                        </div>
                    </div>
                </MenuOverlay>
            )}

            {/* =================================================================== */}
            {/* BETWEEN-ROUND GOLD ARMORY SHOP (LEVEL_COMPLETE)                     */}
            {/* =================================================================== */}
            {gameState.status === 'LEVEL_COMPLETE' && (
                <MenuOverlay tone="victory" zIndex={40}>
                    <div className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-stone-950 border-2 border-amber-400 rounded-2xl p-4 [@media(max-height:450px)]:p-3 gap-2.5 [@media(max-height:450px)]:gap-1.5 shadow-2xl">
                        <div className="w-full flex items-center justify-between gap-2">
                            <h2
                                className="text-xl sm:text-2xl [@media(max-height:450px)]:text-lg font-black text-amber-400"
                                style={{ fontFamily: THEME.fontDisplay }}>
                                STAGE {currentStage.level} CLEARED!
                            </h2>
                            <span className="px-2.5 py-1 rounded-full bg-yellow-500/20 border border-yellow-400 text-yellow-300 font-black text-xs whitespace-nowrap">
                                Gold: {loadout.gold}g
                            </span>
                        </div>

                        {/* Primary CTA Right Up Front */}
                        <button
                            type="button"
                            onClick={startNextStage}
                            autoFocus
                            className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-stone-950 font-black text-base flex items-center justify-center gap-2 shadow-lg transition-colors">
                            <Play size={18} />
                            NEXT: {ARENA_STAGES[Math.min(TOTAL_LEVELS - 1, currentStage.level)].name}
                        </button>

                        {/* Armory Tabs */}
                        <div className="w-full grid grid-cols-3 gap-1.5">
                            {(
                                [
                                    ['armor', 'Silly Armor'],
                                    ['weapons', 'Dual Hands'],
                                    ['moves', 'Moves'],
                                ] as const
                            ).map(([tabId, label]) => (
                                <button
                                    key={tabId}
                                    type="button"
                                    onClick={() => {
                                        gameAudio.playCrispClick();
                                        setShopTab(tabId);
                                    }}
                                    className={`min-h-[38px] px-2 py-1 rounded-lg text-xs font-extrabold border transition-colors ${shopTab === tabId
                                            ? 'bg-amber-400 text-stone-950 border-amber-300'
                                            : 'bg-stone-900 text-amber-200 border-stone-700'
                                        }`}>
                                    {label}
                                </button>
                            ))}
                        </div>

                        {/* Shop Items List */}
                        <div className="w-full flex flex-col gap-1.5">
                            {shopTab === 'armor' &&
                                ARMOR_LIST.map((a) => {
                                    const owned = loadout.ownedArmor.includes(a.id);
                                    const canAfford = loadout.gold >= a.cost;
                                    return (
                                        <div
                                            key={a.id}
                                            className="flex items-center justify-between gap-2 p-2 rounded-xl bg-stone-900 border border-stone-700">
                                            <div className="min-w-0">
                                                <div className="text-xs font-extrabold text-amber-200 truncate">
                                                    {a.name}
                                                </div>
                                                <div className="text-[11px] text-stone-300 leading-snug">
                                                    {a.desc}
                                                </div>
                                            </div>
                                            <button
                                                type="button"
                                                disabled={owned}
                                                onClick={() => buyArmor(a.id, a.cost)}
                                                className={`shrink-0 min-h-[40px] px-3 py-1 rounded-lg font-extrabold text-xs ${owned
                                                        ? 'bg-emerald-900/60 text-emerald-300 border border-emerald-500/40'
                                                        : canAfford
                                                            ? 'bg-amber-400 hover:bg-amber-300 text-stone-950'
                                                            : 'bg-stone-800 text-stone-400 border border-stone-700'
                                                    }`}>
                                                {owned ? 'WORN' : `${a.cost}g`}
                                            </button>
                                        </div>
                                    );
                                })}

                            {shopTab === 'weapons' &&
                                [...SHOP_WEAPON_IDS, ...STARTER_WEAPON_IDS].map((wId) => {
                                    const w = WEAPONS[wId];
                                    const owned = loadout.ownedWeapons.includes(wId);
                                    const inLeft = loadout.leftWeapon === wId;
                                    const inRight = loadout.rightWeapon === wId;
                                    const canAfford = loadout.gold >= w.cost;
                                    return (
                                        <div
                                            key={wId}
                                            className="flex items-center justify-between gap-2 p-2 rounded-xl bg-stone-900 border border-stone-700">
                                            <div className="min-w-0">
                                                <div className="text-xs font-extrabold text-amber-200 truncate">
                                                    {w.name}{' '}
                                                    {!owned && (
                                                        <span className="text-yellow-400">({w.cost}g)</span>
                                                    )}
                                                </div>
                                                <div className="text-[10px] text-stone-300 leading-snug">
                                                    {w.desc}
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-1 shrink-0">
                                                <button
                                                    type="button"
                                                    onClick={() => buyOrEquipWeapon(wId, 'left')}
                                                    className={`min-h-[38px] px-2 py-1 rounded-lg text-[11px] font-extrabold ${inLeft
                                                            ? 'bg-orange-500 text-stone-950'
                                                            : owned || canAfford
                                                                ? 'bg-stone-800 hover:bg-stone-700 text-orange-300 border border-orange-500/50'
                                                                : 'bg-stone-800 text-stone-500'
                                                        }`}>
                                                    {inLeft ? 'L ✓' : owned ? 'Equip L' : 'Buy L'}
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => buyOrEquipWeapon(wId, 'right')}
                                                    className={`min-h-[38px] px-2 py-1 rounded-lg text-[11px] font-extrabold ${inRight
                                                            ? 'bg-purple-400 text-stone-950'
                                                            : owned || canAfford
                                                                ? 'bg-stone-800 hover:bg-stone-700 text-purple-300 border border-purple-500/50'
                                                                : 'bg-stone-800 text-stone-500'
                                                        }`}>
                                                    {inRight ? 'R ✓' : owned ? 'Equip R' : 'Buy R'}
                                                </button>
                                            </div>
                                        </div>
                                    );
                                })}

                            {shopTab === 'moves' &&
                                UPGRADE_LIST.map((u) => {
                                    const owned = loadout.ownedUpgrades.includes(u.id);
                                    const canAfford = loadout.gold >= u.cost;
                                    return (
                                        <div
                                            key={u.id}
                                            className="flex items-center justify-between gap-2 p-2 rounded-xl bg-stone-900 border border-stone-700">
                                            <div className="min-w-0">
                                                <div className="text-xs font-extrabold text-purple-300 truncate">
                                                    {u.name}
                                                </div>
                                                <div className="text-[11px] text-stone-300 leading-snug">
                                                    {u.desc}
                                                </div>
                                            </div>
                                            <button
                                                type="button"
                                                disabled={owned}
                                                onClick={() => buyUpgrade(u.id, u.cost)}
                                                className={`shrink-0 min-h-[40px] px-3 py-1 rounded-lg font-extrabold text-xs ${owned
                                                        ? 'bg-emerald-900/60 text-emerald-300 border border-emerald-500/40'
                                                        : canAfford
                                                            ? 'bg-purple-400 hover:bg-purple-300 text-stone-950'
                                                            : 'bg-stone-800 text-stone-400 border border-stone-700'
                                                    }`}>
                                                {owned ? 'ACTIVE' : `${u.cost}g`}
                                            </button>
                                        </div>
                                    );
                                })}
                        </div>
                    </div>
                </MenuOverlay>
            )}

            {/* =================================================================== */}
            {/* PAUSE / GAME MENU (Primary status stays PLAYING!)                   */}
            {/* =================================================================== */}
            {isGameMenuOpen && gameState.status === 'PLAYING' && (
                <MenuOverlay tone="neutral" zIndex={40}>
                    <div className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-stone-950 border-2 border-amber-500/80 rounded-2xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5 shadow-2xl">
                        <h2
                            className="text-2xl sm:text-3xl [@media(max-height:450px)]:text-xl font-black text-amber-400 flex items-center gap-2 leading-tight"
                            style={{ fontFamily: THEME.fontDisplay }}>
                            <Settings size={22} />
                            GAME MENU
                        </h2>

                        {/* ONLY Resume is full-width */}
                        <button
                            type="button"
                            autoFocus
                            onClick={() => {
                                gameAudio.playCrispClick();
                                setIsGameMenuOpen(false);
                            }}
                            className="w-full min-h-[48px] px-4 py-2.5 [@media(max-height:450px)]:py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-stone-950 font-black text-base flex items-center justify-center gap-2 shadow transition-colors">
                            <Play size={18} />
                            Resume
                        </button>

                        {/* All secondary buttons in 2-col grid (<= 4 rows total) */}
                        <div className="w-full grid grid-cols-2 gap-2 [@media(max-height:450px)]:gap-1.5">
                            <button
                                type="button"
                                onClick={() => {
                                    gameAudio.playConfirmSelect();
                                    setIsGameMenuOpen(false);
                                    startRun(gameStateRef.current.level, levelStartScoreRef.current);
                                }}
                                className="min-h-[48px] px-3 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 border border-stone-600 text-amber-100 font-bold text-sm flex items-center justify-center gap-1.5">
                                <RotateCw size={15} />
                                Try Level Again
                            </button>

                            <button
                                type="button"
                                onClick={() => {
                                    gameAudio.playCrispClick();
                                    setIsLeaderboardOpen(true);
                                }}
                                className="min-h-[48px] px-3 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 border border-amber-500/50 text-amber-200 font-bold text-sm flex items-center justify-center gap-1.5">
                                <Trophy size={15} />
                                Leaderboard
                            </button>

                            <button
                                type="button"
                                onClick={() => {
                                    gameAudio.playCrispClick();
                                    setIsHowToPlayOpen(true);
                                }}
                                className="min-h-[48px] px-3 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 border border-stone-600 text-amber-100 font-bold text-sm flex items-center justify-center gap-1.5">
                                <Info size={15} />
                                How to Play
                            </button>

                            <button
                                type="button"
                                onClick={() => {
                                    gameAudio.playCrispClick();
                                    setAssistOn((v) => !v);
                                }}
                                className={`min-h-[48px] px-3 py-2 rounded-xl border font-bold text-sm flex items-center justify-center gap-1.5 ${assistOn
                                        ? 'bg-emerald-700/80 border-emerald-400 text-white'
                                        : 'bg-stone-800 hover:bg-stone-700 border-stone-600 text-amber-100'
                                    }`}>
                                <Zap size={15} />
                                Assist: {assistOn ? 'On' : 'Off'}
                            </button>

                            <button
                                type="button"
                                onClick={() => {
                                    const nextMuted = gameAudio.toggleMute();
                                    setAudioMuted(nextMuted);
                                }}
                                className="min-h-[48px] px-3 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 border border-stone-600 text-amber-100 font-bold text-sm flex items-center justify-center gap-1.5">
                                {audioMuted ? <VolumeX size={15} /> : <Volume2 size={15} />}
                                Audio: {audioMuted ? 'Off' : 'On'}
                            </button>

                            <button
                                type="button"
                                onClick={() => {
                                    gameAudio.playCrispClick();
                                    cycleQualityPreference();
                                }}
                                className="min-h-[48px] px-3 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 border border-stone-600 text-amber-100 font-bold text-sm flex items-center justify-center gap-1.5">
                                <Settings size={15} />
                                Graphics: {qualityLabel(quality)}
                            </button>

                            <button
                                type="button"
                                onClick={() => {
                                    gameAudio.playCrispClick();
                                    setIsGameMenuOpen(false);
                                    setIsHowToPlayOpen(false);
                                    setIsLeaderboardOpen(false);
                                    setGameState((prev) => ({ ...prev, status: 'START' }));
                                }}
                                className="min-h-[48px] px-3 py-2 rounded-xl bg-red-900/80 hover:bg-red-800 border border-red-500/60 text-red-100 font-bold text-sm flex items-center justify-center gap-1.5">
                                Quit to Menu
                            </button>
                        </div>
                    </div>
                </MenuOverlay>
            )}

            {/* =================================================================== */}
            {/* HOW TO PLAY OVERLAY (zIndex 50 above Game Menu, returns cleanly)    */}
            {/* =================================================================== */}
            {isHowToPlayOpen && (
                <div
                    className="fixed inset-0 bg-black/90 flex items-center justify-center p-4 overflow-y-auto touch-auto"
                    style={{ zIndex: 50 }}
                    data-playground-modal="true">
                    <div className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col bg-stone-950 border-2 border-amber-400 rounded-2xl p-5 [@media(max-height:450px)]:p-3 gap-3 shadow-2xl">
                        <h2
                            className="text-2xl [@media(max-height:450px)]:text-xl font-black text-amber-400 text-center"
                            style={{ fontFamily: THEME.fontDisplay }}>
                            HOW TO PLAY
                        </h2>
                        <div className="space-y-2 text-xs sm:text-sm text-amber-50/90 leading-relaxed">
                            <p>
                                <strong className="text-amber-300">Move:</strong> WASD / Arrow
                                Keys, or drag the left-thumb stick on touch screens.
                            </p>
                            <p>
                                <strong className="text-orange-300">Left Hand Attack:</strong> J
                                or Left Mouse Click (or hold <strong>L-HAND</strong> on touch).
                            </p>
                            <p>
                                <strong className="text-purple-300">Right Hand Attack:</strong>{' '}
                                K or Right Mouse Click (or tap <strong>R-HAND</strong> on
                                touch).
                            </p>
                            <p>
                                <strong className="text-yellow-300">Hero Special Move:</strong>{' '}
                                Spacebar or E (or tap <strong>MOVE</strong> on touch) to unleash
                                your class&apos;s signature attack!
                            </p>
                            <p>
                                <strong className="text-emerald-300">Win &amp; Loot:</strong>{' '}
                                Defeat skeletons, goblins, 1v1 rival champions, and the Giant
                                Dragon! Spend gold between rounds on Dad Jeans of Fortitude,
                                Bee-Fireball gear, and wild dual-hand combos.
                            </p>
                        </div>
                        <button
                            type="button"
                            autoFocus
                            onClick={() => {
                                gameAudio.playCrispClick();
                                setIsHowToPlayOpen(false);
                            }}
                            className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-stone-950 font-black text-base transition-colors">
                            Close
                        </button>
                    </div>
                </div>
            )}

            {/* =================================================================== */}
            {/* ARENA LEADERBOARD MODAL (Saved Username + Playground Network SDK)   */}
            {/* =================================================================== */}
            {isLeaderboardOpen && (
                <div
                    className="fixed inset-0 bg-black/90 flex items-center justify-center p-4 overflow-y-auto touch-auto"
                    style={{ zIndex: 50 }}
                    data-playground-modal="true">
                    <div className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col bg-stone-950 border-2 border-amber-400 rounded-2xl p-4 [@media(max-height:450px)]:p-3 gap-2.5 shadow-2xl">
                        <div className="flex items-center justify-between gap-2">
                            <h2
                                className="text-xl sm:text-2xl font-black text-amber-400 flex items-center gap-2"
                                style={{ fontFamily: THEME.fontDisplay }}>
                                <Trophy size={20} />
                                ARENA STANDINGS
                            </h2>
                            {playerRank && (
                                <span className="px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-400 text-amber-300 font-extrabold text-xs">
                                    Rank #{playerRank}
                                </span>
                            )}
                        </div>

                        {/* Editable Saved Player Username */}
                        <div className="flex items-center gap-2 p-2 rounded-xl bg-stone-900 border border-stone-700">
                            <label
                                htmlFor="lb-username-input"
                                className="text-xs font-bold text-amber-300 shrink-0">
                                Your Name:
                            </label>
                            <input
                                id="lb-username-input"
                                type="text"
                                maxLength={18}
                                value={username}
                                onChange={(e) => saveUsername(e.target.value)}
                                placeholder="ArenaHero"
                                className="flex-1 min-w-0 bg-stone-950 border border-stone-600 focus:border-amber-400 rounded-lg px-2 py-1 text-xs font-bold text-white outline-none"
                            />
                        </div>

                        {/* Standings List */}
                        <div className="flex flex-col gap-1.5">
                            {leaderboard.map((entry, idx) => (
                                <div
                                    key={entry.id}
                                    className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs ${entry.isPlayer
                                            ? 'bg-amber-500/20 border-amber-400 text-amber-100 font-extrabold'
                                            : 'bg-stone-900 border-stone-800 text-stone-200'
                                        }`}>
                                    <div className="flex items-center gap-2 min-w-0">
                                        <span className="w-6 font-black text-amber-400 shrink-0">
                                            #{idx + 1}
                                        </span>
                                        <span className="truncate">{entry.username}</span>
                                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-stone-800 text-purple-300 shrink-0">
                                            {HERO_CLASSES[entry.classId]?.name ?? 'Hero'} · S
                                            {entry.stage}
                                        </span>
                                    </div>
                                    <span className="font-black text-yellow-300 shrink-0">
                                        {entry.score.toLocaleString()} pts
                                    </span>
                                </div>
                            ))}
                        </div>

                        {networkSyncNote && (
                            <div className="text-[11px] text-center text-emerald-300 font-semibold">
                                {networkSyncNote}
                            </div>
                        )}

                        <div className="grid grid-cols-2 gap-2 pt-1">
                            <button
                                type="button"
                                onClick={() => {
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
                                }}
                                className="min-h-[46px] px-3 py-2 rounded-xl bg-purple-500 hover:bg-purple-400 text-white font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-colors">
                                <Trophy size={15} />
                                Global Board
                            </button>
                            <button
                                type="button"
                                autoFocus
                                onClick={() => {
                                    gameAudio.playCrispClick();
                                    setNetworkSyncNote(null);
                                    setIsLeaderboardOpen(false);
                                }}
                                className="min-h-[46px] px-3 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-stone-950 font-black text-sm transition-colors">
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* =================================================================== */}
            {/* GAME OVER SCREEN                                                    */}
            {/* =================================================================== */}
            {gameState.status === 'GAME_OVER' && (
                <MenuOverlay tone="danger" zIndex={40}>
                    <div className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-stone-950 border-2 border-red-500 rounded-2xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5 shadow-2xl">
                        <h2
                            className="text-3xl sm:text-4xl [@media(max-height:450px)]:text-2xl font-black text-red-400 text-center leading-tight"
                            style={{ fontFamily: THEME.fontDisplay }}>
                            DEFEATED!
                        </h2>
                        <p className="text-sm text-amber-100 text-center">
                            {username.trim() || 'ArenaHero'} fell on Stage{' '}
                            {currentStage.level}/{TOTAL_LEVELS} · {gameState.score} pts
                            {playerRank ? ` · Rank #${playerRank}` : ''}
                        </p>
                        <button
                            type="button"
                            autoFocus
                            onClick={initGame}
                            data-testid="start-button"
                            className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-stone-950 font-black text-base flex items-center justify-center gap-2 shadow">
                            <RotateCw size={18} />
                            TRY AGAIN
                        </button>
                        <div className="w-full grid grid-cols-2 gap-2">
                            <button
                                type="button"
                                onClick={() => {
                                    gameAudio.playCrispClick();
                                    setIsLeaderboardOpen(true);
                                }}
                                className="w-full min-h-[46px] px-3 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 border border-amber-400/50 text-amber-200 font-bold text-sm flex items-center justify-center gap-1.5">
                                <Trophy size={15} />
                                Standings
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    gameAudio.playCrispClick();
                                    setGameState((prev) => ({ ...prev, status: 'START' }));
                                }}
                                className="w-full min-h-[46px] px-3 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 border border-stone-600 text-amber-100 font-bold text-sm">
                                Change Hero
                            </button>
                        </div>
                    </div>
                </MenuOverlay>
            )}

            {/* =================================================================== */}
            {/* VICTORY SCREEN                                                      */}
            {/* =================================================================== */}
            {gameState.status === 'VICTORY' && (
                <MenuOverlay tone="victory" zIndex={40}>
                    <div className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-stone-950 border-2 border-emerald-400 rounded-2xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5 shadow-2xl">
                        <Trophy
                            size={40}
                            className="text-amber-400 [@media(max-height:450px)]:hidden"
                        />
                        <h2
                            className="text-3xl sm:text-4xl [@media(max-height:450px)]:text-2xl font-black text-amber-400 text-center leading-tight"
                            style={{ fontFamily: THEME.fontDisplay }}>
                            ARENA CHAMPION!
                        </h2>
                        <p className="text-sm text-emerald-100 text-center">
                            {username.trim() || 'ArenaHero'} conquered all {TOTAL_LEVELS}{' '}
                            stages! {gameState.score} pts
                            {playerRank ? ` · Rank #${playerRank}` : ''}
                        </p>
                        <button
                            type="button"
                            autoFocus
                            onClick={resetGame}
                            data-testid="start-button"
                            className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-stone-950 font-black text-base flex items-center justify-center gap-2 shadow">
                            <RotateCw size={18} />
                            PLAY AGAIN
                        </button>
                        <div className="w-full grid grid-cols-2 gap-2">
                            <button
                                type="button"
                                onClick={() => {
                                    gameAudio.playCrispClick();
                                    setIsLeaderboardOpen(true);
                                }}
                                className="w-full min-h-[46px] px-3 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 border border-amber-400/50 text-amber-200 font-bold text-sm flex items-center justify-center gap-1.5">
                                <Trophy size={15} />
                                Standings
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    gameAudio.playCrispClick();
                                    setGameState((prev) => ({ ...prev, status: 'START' }));
                                }}
                                className="w-full min-h-[46px] px-3 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 border border-stone-600 text-amber-100 font-bold text-sm">
                                Pick New Class
                            </button>
                        </div>
                    </div>
                </MenuOverlay>
            )}
        </div>
    );
}