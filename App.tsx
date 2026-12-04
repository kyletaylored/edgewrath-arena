// tslint:disable
/* eslint-disable */
import {
    Check,
    Coins,
    Crown,
    Footprints,
    LogOut,
    Pause,
    Play,
    Repeat,
    RotateCw,
    ScrollText,
    Settings,
    ShieldOff,
    Shirt,
    Sparkles,
    Star,
    Sword,
    Swords,
    Trophy,
    User,
    Users,
    Volume2,
    VolumeX,
    Wand,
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
    ArenaCrest,
    BannerHeader,
    FantasyButton,
    FantasyPanel,
    Medallion,
    OrnateDivider,
    useFantasyStyles,
} from './components/FantasyUi';
import {
    ARMOR_ICONS,
    CLASS_ICONS,
    FallbackIcon,
    MOVE_ICONS,
    WEAPON_ICONS,
} from './components/fantasyIcons';
import { LoadingScreen } from './components/LoadingScreen';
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
                    <FantasyPanel className="ew-rise">
                        <div className="w-full flex flex-col items-center gap-2.5 [@media(max-height:450px)]:gap-1.5">
                            <div className="flex flex-col items-center gap-1 pt-1 [@media(max-height:450px)]:pt-0">
                                <span className="[@media(max-height:450px)]:hidden">
                                    <ArenaCrest size={62} />
                                </span>
                                <h1 className="ew-title text-[1.75rem] sm:text-4xl [@media(max-height:450px)]:text-2xl text-center">
                                    {getConfig('title')}
                                </h1>
                            </div>
                            <div className="w-full [@media(max-height:450px)]:hidden">
                                <OrnateDivider label="Ten-Round Campaign" />
                            </div>
                            <p className="text-xs text-amber-100/85 text-center leading-snug line-clamp-2 [@media(max-height:450px)]:hidden">
                                Conquer 10 escalating rounds with 6 hero classes, dual-wield
                                staves &amp; pistols, earn gold for silly gear, and climb the
                                leaderboard!
                            </p>

                            {/* Primary CTA Placed Above Secondary Panels so 800x360 Never Clips It */}
                            <FantasyButton
                                variant="gold"
                                size="lg"
                                onClick={initGame}
                                autoFocus
                                data-testid="start-button"
                                className="w-full max-sm:!text-sm max-sm:!tracking-wide">
                                <Swords size={20} />
                                START 10-ROUND CAMPAIGN
                            </FantasyButton>

                            <div className="w-full grid grid-cols-2 gap-2.5">
                                <FantasyButton
                                    className="text-xs sm:text-sm max-sm:!tracking-normal"
                                    onClick={() => {
                                        gameAudio.playCrispClick();
                                        setIsLeaderboardOpen(true);
                                    }}>
                                    <Trophy size={16} className="text-amber-300" />
                                    Standings{playerRank ? ` (#${playerRank})` : ''}
                                </FantasyButton>
                                <FantasyButton
                                    className="text-xs sm:text-sm max-sm:!tracking-normal"
                                    onClick={() => {
                                        gameAudio.playCrispClick();
                                        setIsHowToPlayOpen(true);
                                    }}>
                                    <ScrollText size={16} className="text-amber-300" />
                                    How to Play
                                </FantasyButton>
                            </div>

                            {/* Saved Hero Username for Leaderboard Tracking */}
                            <div className="ew-slot w-full flex items-center gap-2 px-2.5 py-1.5 [@media(max-height:450px)]:hidden">
                                <User size={15} className="text-amber-300 shrink-0" />
                                <label
                                    htmlFor="hero-username-input"
                                    className="text-[11px] font-bold text-amber-300 shrink-0 uppercase tracking-wider">
                                    Hero Name
                                </label>
                                <input
                                    id="hero-username-input"
                                    type="text"
                                    maxLength={18}
                                    value={username}
                                    onChange={(e) => saveUsername(e.target.value)}
                                    placeholder="ArenaHero"
                                    className="ew-input flex-1 min-w-0 min-h-[36px] px-2.5 py-1 text-sm"
                                />
                            </div>

                            {/* 6 Playable Hero Classes Selector */}
                            <div className="w-full flex flex-col gap-1.5">
                                <OrnateDivider label="Choose Your Class" />
                                <div className="grid grid-cols-3 gap-2">
                                    {HERO_CLASS_LIST.map((cls) => {
                                        const selected = loadout.classId === cls.id;
                                        const ci = CLASS_ICONS[cls.id];
                                        const ClassIcon = ci?.icon ?? FallbackIcon;
                                        return (
                                            <button
                                                key={cls.id}
                                                type="button"
                                                aria-pressed={selected}
                                                onClick={() => selectClass(cls.id)}
                                                className={`ew-slot min-h-[64px] [@media(max-height:450px)]:min-h-[44px] px-1 py-1.5 flex flex-col [@media(max-height:450px)]:flex-row items-center justify-center gap-1 ${selected ? 'ew-slot--active' : ''}`}>
                                                <Medallion
                                                    size={30}
                                                    color={selected ? '#fbbf24' : ci?.color}>
                                                    <ClassIcon size={16} />
                                                </Medallion>
                                                <span
                                                    className={`text-[11px] sm:text-xs font-bold ${selected ? 'text-amber-100' : 'text-stone-300'}`}>
                                                    {cls.name}
                                                </span>
                                            </button>
                                        );
                                    })}
                                </div>
                                <div className="ew-parchment px-3 py-1.5 text-[11px] sm:text-xs leading-snug [@media(max-height:450px)]:hidden">
                                    <span className="font-bold text-red-900">
                                        {currentClass.name}:
                                    </span>{' '}
                                    {currentClass.tagline}{' '}
                                    <span className="text-purple-900 font-semibold">
                                        ({currentClass.specialName})
                                    </span>
                                </div>
                            </div>

                            {/* Mix-and-Match Dual-Hand Starting Weapons */}
                            <div className="w-full grid grid-cols-2 gap-2">
                                {(
                                    [
                                        ['left', 'Left Hand', leftWep, '#fb923c'],
                                        ['right', 'Right Hand', rightWep, '#c084fc'],
                                    ] as const
                                ).map(([hand, label, wep, color]) => {
                                    const WeaponIcon = WEAPON_ICONS[wep.id] ?? FallbackIcon;
                                    return (
                                        <button
                                            key={hand}
                                            type="button"
                                            onClick={() => cycleStarterWeapon(hand)}
                                            className="ew-slot min-h-[52px] px-2 py-1.5 flex items-center gap-2 text-left">
                                            <Medallion size={32} color={color}>
                                                <WeaponIcon size={16} />
                                            </Medallion>
                                            <span className="min-w-0 flex-1">
                                                <span
                                                    className="block text-[10px] uppercase font-bold tracking-wider"
                                                    style={{color}}>
                                                    {label}
                                                </span>
                                                <span className="block text-xs font-bold text-amber-50 leading-tight">
                                                    {wep.name}
                                                </span>
                                            </span>
                                            <Repeat size={14} className="text-amber-300/70 shrink-0 max-[400px]:hidden" aria-label="Tap to swap" />
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    </FantasyPanel>
                </MenuOverlay>
            )}

            {/* =================================================================== */}
            {/* BETWEEN-ROUND GOLD ARMORY SHOP (LEVEL_COMPLETE)                     */}
            {/* =================================================================== */}
            {gameState.status === 'LEVEL_COMPLETE' && (
                <MenuOverlay tone="victory" zIndex={40}>
                    <FantasyPanel tone="victory" className="ew-rise">
                        <div className="w-full flex flex-col items-center gap-2.5 [@media(max-height:450px)]:gap-1.5">
                            <BannerHeader tone="victory" className="!text-base sm:!text-xl">
                                STAGE {currentStage.level} CLEARED!
                            </BannerHeader>
                            <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
                                <span className="ew-chip">
                                    <Coins size={13} className="text-yellow-300" />
                                    Gold: {loadout.gold}g
                                </span>
                                <span className="ew-chip !text-amber-100">
                                    <Star size={13} className="text-amber-300" />
                                    {gameState.score} pts
                                </span>
                            </div>

                            {/* Primary CTA Right Up Front */}
                            <FantasyButton
                                variant="emerald"
                                size="lg"
                                onClick={startNextStage}
                                autoFocus
                                className="w-full !text-sm sm:!text-base">
                                <Play size={18} />
                                NEXT: {ARENA_STAGES[Math.min(TOTAL_LEVELS - 1, currentStage.level)].name}
                            </FantasyButton>

                            {/* Armory Tabs */}
                            <div className="w-full grid grid-cols-3 gap-1.5" role="tablist">
                                {(
                                    [
                                        ['armor', 'Silly Armor', Shirt],
                                        ['weapons', 'Dual Hands', Swords],
                                        ['moves', 'Moves', Sparkles],
                                    ] as const
                                ).map(([tabId, label, TabIcon]) => (
                                    <button
                                        key={tabId}
                                        type="button"
                                        role="tab"
                                        aria-selected={shopTab === tabId}
                                        onClick={() => {
                                            gameAudio.playCrispClick();
                                            setShopTab(tabId);
                                        }}
                                        className={`ew-tab px-1 max-sm:!text-[11px] max-sm:!tracking-normal ${shopTab === tabId ? 'ew-tab--active' : ''}`}>
                                        <TabIcon size={14} className="shrink-0 max-sm:hidden" />
                                        {label}
                                    </button>
                                ))}
                            </div>

                            {/* Shop Items List */}
                            <div className="w-full flex flex-col gap-2">
                                {shopTab === 'armor' &&
                                    ARMOR_LIST.map((a) => {
                                        const owned = loadout.ownedArmor.includes(a.id);
                                        const canAfford = loadout.gold >= a.cost;
                                        const ItemIcon = ARMOR_ICONS[a.id] ?? FallbackIcon;
                                        return (
                                            <div
                                                key={a.id}
                                                className={`ew-slot flex items-center gap-2.5 p-2 ${owned ? 'ew-slot--active' : ''}`}>
                                                <Medallion size={38} color={owned ? '#6ee7b7' : '#fbbf24'}>
                                                    <ItemIcon size={18} />
                                                </Medallion>
                                                <div className="min-w-0 flex-1">
                                                    <div className="text-xs sm:text-sm font-bold text-amber-200 truncate">
                                                        {a.name}
                                                    </div>
                                                    <div className="text-[11px] text-stone-300 leading-snug">
                                                        {a.desc}
                                                    </div>
                                                </div>
                                                <FantasyButton
                                                    size="sm"
                                                    disabled={owned}
                                                    variant={owned ? 'on' : canAfford ? 'gold' : 'stone'}
                                                    onClick={() => buyArmor(a.id, a.cost)}
                                                    className={`shrink-0 min-w-[64px] ${!owned && !canAfford ? 'opacity-60' : ''}`}>
                                                    {owned ? <Check size={14} /> : <Coins size={13} />}
                                                    {owned ? 'WORN' : `${a.cost}g`}
                                                </FantasyButton>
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
                                        const ItemIcon = WEAPON_ICONS[wId] ?? FallbackIcon;
                                        return (
                                            <div
                                                key={wId}
                                                className={`ew-slot flex items-center gap-2 p-2 ${inLeft || inRight ? 'ew-slot--active' : ''}`}>
                                                <Medallion size={36} color={owned ? '#fbbf24' : '#a8a29e'}>
                                                    <ItemIcon size={17} />
                                                </Medallion>
                                                <div className="min-w-0 flex-1">
                                                    <div className="text-xs sm:text-sm font-bold text-amber-200 leading-tight">
                                                        {w.name}{' '}
                                                        {!owned && (
                                                            <span className="text-yellow-400">({w.cost}g)</span>
                                                        )}
                                                    </div>
                                                    <div className="text-[10px] sm:text-[11px] text-stone-300 leading-snug">
                                                        {w.desc}
                                                    </div>
                                                </div>
                                                <div className="flex max-sm:flex-col items-stretch gap-1.5 shrink-0">
                                                    <FantasyButton
                                                        size="sm"
                                                        onClick={() => buyOrEquipWeapon(wId, 'left')}
                                                        variant={inLeft ? 'gold' : 'stone'}
                                                        className={`!px-2 !text-[11px] ${!inLeft && !owned && !canAfford ? 'opacity-50' : ''}`}
                                                        style={inLeft ? undefined : {color: '#fdba74'}}>
                                                        {inLeft ? 'L ✓' : owned ? 'Equip L' : 'Buy L'}
                                                    </FantasyButton>
                                                    <FantasyButton
                                                        size="sm"
                                                        onClick={() => buyOrEquipWeapon(wId, 'right')}
                                                        variant={inRight ? 'arcane' : 'stone'}
                                                        className={`!px-2 !text-[11px] ${!inRight && !owned && !canAfford ? 'opacity-50' : ''}`}
                                                        style={inRight ? undefined : {color: '#d8b4fe'}}>
                                                        {inRight ? 'R ✓' : owned ? 'Equip R' : 'Buy R'}
                                                    </FantasyButton>
                                                </div>
                                            </div>
                                        );
                                    })}

                                {shopTab === 'moves' &&
                                    UPGRADE_LIST.map((u) => {
                                        const owned = loadout.ownedUpgrades.includes(u.id);
                                        const canAfford = loadout.gold >= u.cost;
                                        const ItemIcon = MOVE_ICONS[u.id] ?? FallbackIcon;
                                        return (
                                            <div
                                                key={u.id}
                                                className={`ew-slot flex items-center gap-2.5 p-2 ${owned ? 'ew-slot--active' : ''}`}>
                                                <Medallion size={38} color={owned ? '#6ee7b7' : '#c084fc'}>
                                                    <ItemIcon size={18} />
                                                </Medallion>
                                                <div className="min-w-0 flex-1">
                                                    <div className="text-xs sm:text-sm font-bold text-purple-300 truncate">
                                                        {u.name}
                                                    </div>
                                                    <div className="text-[11px] text-stone-300 leading-snug">
                                                        {u.desc}
                                                    </div>
                                                </div>
                                                <FantasyButton
                                                    size="sm"
                                                    disabled={owned}
                                                    variant={owned ? 'on' : canAfford ? 'arcane' : 'stone'}
                                                    onClick={() => buyUpgrade(u.id, u.cost)}
                                                    className={`shrink-0 min-w-[64px] ${!owned && !canAfford ? 'opacity-60' : ''}`}>
                                                    {owned ? <Check size={14} /> : <Coins size={13} />}
                                                    {owned ? 'ACTIVE' : `${u.cost}g`}
                                                </FantasyButton>
                                            </div>
                                        );
                                    })}
                            </div>
                        </div>
                    </FantasyPanel>
                </MenuOverlay>
            )}

            {/* =================================================================== */}
            {/* PAUSE / GAME MENU (Primary status stays PLAYING!)                   */}
            {/* =================================================================== */}
            {isGameMenuOpen && gameState.status === 'PLAYING' && (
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

                            {/* All secondary buttons in 2-col grid (<= 4 rows total) */}
                            <div className="w-full grid grid-cols-2 gap-2.5 [@media(max-height:450px)]:gap-1.5">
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

                                <FantasyButton
                                    variant="danger"
                                    className="text-xs sm:text-sm max-sm:!tracking-normal col-span-2"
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
            )}

            {/* =================================================================== */}
            {/* HOW TO PLAY OVERLAY (zIndex 50 above Game Menu, returns cleanly)    */}
            {/* =================================================================== */}
            {isHowToPlayOpen && (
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
            )}

            {/* =================================================================== */}
            {/* ARENA LEADERBOARD MODAL (Saved Username + Playground Network SDK)   */}
            {/* =================================================================== */}
            {isLeaderboardOpen && (
                <div
                    className="fixed inset-0 bg-black/85 flex items-center justify-center p-4 overflow-y-auto touch-auto"
                    style={{ zIndex: 50 }}
                    data-playground-modal="true">
                    <FantasyPanel className="ew-rise">
                        <div className="w-full flex flex-col gap-2.5">
                            <BannerHeader>ARENA STANDINGS</BannerHeader>
                            {playerRank && (
                                <div className="flex justify-center -mt-1">
                                    <span className="ew-chip text-xs">
                                        <Crown size={13} />
                                        Your Rank #{playerRank}
                                    </span>
                                </div>
                            )}

                            {/* Editable Saved Player Username */}
                            <div className="ew-slot flex items-center gap-2 px-2.5 py-1.5">
                                <User size={15} className="text-amber-300 shrink-0" />
                                <label
                                    htmlFor="lb-username-input"
                                    className="text-[11px] font-bold text-amber-300 shrink-0 uppercase tracking-wider">
                                    Your Name
                                </label>
                                <input
                                    id="lb-username-input"
                                    type="text"
                                    maxLength={18}
                                    value={username}
                                    onChange={(e) => saveUsername(e.target.value)}
                                    placeholder="ArenaHero"
                                    className="ew-input flex-1 min-w-0 min-h-[36px] px-2.5 py-1 text-sm"
                                />
                            </div>

                            {/* Standings List */}
                            <div className="flex flex-col gap-1.5">
                                {leaderboard.map((entry, idx) => {
                                    const medal = ['#fbbf24', '#d1d5db', '#d97706'][idx];
                                    const ci = CLASS_ICONS[entry.classId];
                                    const ClassIcon = ci?.icon ?? FallbackIcon;
                                    return (
                                        <div
                                            key={entry.id}
                                            className={`ew-slot flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs ${entry.isPlayer ? 'ew-slot--active text-amber-50 font-bold' : 'text-stone-200'}`}>
                                            <div className="flex items-center gap-2 min-w-0">
                                                <span
                                                    className="grid place-items-center w-7 h-7 rounded-full shrink-0 text-[11px] font-bold"
                                                    style={{
                                                        fontFamily: THEME.fontDisplay,
                                                        background: medal
                                                            ? `radial-gradient(circle at 40% 35%, #fff8dc, ${medal} 55%, #3b2208)`
                                                            : '#1a120c',
                                                        color: medal ? '#2a1605' : '#fcd34d',
                                                        boxShadow: `0 0 0 1.5px ${medal ?? '#6b4c1e'}`,
                                                    }}>
                                                    {idx + 1}
                                                </span>
                                                <span className="truncate">{entry.username}</span>
                                                <span
                                                    className="flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded bg-black/40 shrink-0"
                                                    style={{ color: ci?.color ?? '#d8b4fe' }}>
                                                    <ClassIcon size={11} />
                                                    <span className="max-[380px]:hidden">
                                                        {HERO_CLASSES[entry.classId]?.name ?? 'Hero'}
                                                    </span>{' '}
                                                    · S{entry.stage}
                                                </span>
                                            </div>
                                            <span className="font-bold text-yellow-300 shrink-0 tabular-nums">
                                                {entry.score.toLocaleString()} pts
                                            </span>
                                        </div>
                                    );
                                })}
                            </div>

                            {networkSyncNote && (
                                <div className="text-[11px] text-center text-emerald-300 font-semibold">
                                    {networkSyncNote}
                                </div>
                            )}

                            <div className="grid grid-cols-2 gap-2.5 pt-1">
                                <FantasyButton
                                    variant="arcane"
                                    className="text-xs sm:text-sm max-sm:!tracking-normal"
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
                                    }}>
                                    <Trophy size={15} />
                                    Global Board
                                </FantasyButton>
                                <FantasyButton
                                    variant="gold"
                                    autoFocus
                                    onClick={() => {
                                        gameAudio.playCrispClick();
                                        setNetworkSyncNote(null);
                                        setIsLeaderboardOpen(false);
                                    }}>
                                    Close
                                </FantasyButton>
                            </div>
                        </div>
                    </FantasyPanel>
                </div>
            )}

            {/* =================================================================== */}
            {/* GAME OVER SCREEN                                                    */}
            {/* =================================================================== */}
            {gameState.status === 'GAME_OVER' && (
                <MenuOverlay tone="danger" zIndex={40}>
                    <FantasyPanel tone="danger" className="ew-rise">
                        <div className="w-full flex flex-col items-center gap-3 [@media(max-height:450px)]:gap-1.5">
                            <Medallion size={64} color="#f87171" className="mt-1 [@media(max-height:450px)]:!hidden">
                                <ShieldOff size={30} />
                            </Medallion>
                            <h2 className="ew-title ew-title--danger text-4xl sm:text-5xl [@media(max-height:450px)]:text-2xl text-center">
                                DEFEATED!
                            </h2>
                            <OrnateDivider />
                            <p className="text-sm text-amber-100 text-center">
                                {username.trim() || 'ArenaHero'} fell on Stage{' '}
                                {currentStage.level}/{TOTAL_LEVELS} · {gameState.score} pts
                                {playerRank ? ` · Rank #${playerRank}` : ''}
                            </p>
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
            )}

            {/* =================================================================== */}
            {/* VICTORY SCREEN                                                      */}
            {/* =================================================================== */}
            {gameState.status === 'VICTORY' && (
                <MenuOverlay tone="victory" zIndex={40}>
                    <FantasyPanel tone="victory" className="ew-rise">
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
                                {username.trim() || 'ArenaHero'} conquered all {TOTAL_LEVELS}{' '}
                                stages! {gameState.score} pts
                                {playerRank ? ` · Rank #${playerRank}` : ''}
                            </p>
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
                                    Pick New Class
                                </FantasyButton>
                            </div>
                        </div>
                    </FantasyPanel>
                </MenuOverlay>
            )}

            <LoadingScreen title={getConfig('title')} />
        </div>
    );
}
