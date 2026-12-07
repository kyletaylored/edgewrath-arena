// tslint:disable
/* eslint-disable */
/**
 * In-game pause menu (status stays PLAYING): resume, retry, leaderboard,
 * how to play and quit, then a settings box of checkboxes (audio, damage
 * numbers, assist, debug) and the graphics tier. With Debug on it also shows
 * test tools: jump to any stage (through the armory, with gold to spend) and
 * skip the horde timer to the stage's champion.
 */

import { Bug, Check, FastForward, Hash, HeartHandshake, LogOut, Play, RotateCw, ScrollText, Settings, Trophy, Volume2, VolumeX } from 'lucide-react';
import React from 'react';
import { ARENA_STAGES, TOTAL_LEVELS } from '../constants';
import { type QualityPreference, setQualityPreference, useQuality } from '../quality';
import { markDebugRun, setDebugMode, useDebugMode, useDebugRun } from '../debugMode';
import { resetRunStats } from '../runStats';
import { skipToFinale } from '../survivor';
import { setHitNumbersOn, useHitNumbersOn } from '../hitNumbers';
import type { HeroLoadout, StageDef } from '../types';
import { gameAudio, type GameState, MenuOverlay } from '../utils/helper';
import { BannerHeader, FantasyButton, FantasyPanel, OrnateDivider } from './FantasyUi';

/** Gold a jump hands over per stage skipped, about what a player picks up and earns by then. */
const JUMP_GOLD_PER_STAGE = 120;

const GRAPHICS_CHOICES: [QualityPreference, string][] = [
    ['auto', 'Auto'],
    ['potato', 'Low'],
    ['balanced', 'Mid'],
    ['high', 'High'],
];

/** One settings row: a gold-rimmed checkbox, a short label and an optional one-line explanation. */
function SettingToggle({
    label,
    hint,
    on,
    icon: Icon,
    onToggle,
}: {
    label: string;
    hint?: string;
    on: boolean;
    icon: typeof Bug;
    onToggle: () => void;
}) {
    return (
        <button
            type="button"
            role="switch"
            aria-checked={on}
            onClick={() => {
                gameAudio.playCrispClick();
                onToggle();
            }}
            className="flex items-center gap-2 min-h-[44px] py-1 text-left rounded-md hover:bg-amber-200/5 active:translate-y-px">
            <span
                className={`w-5 h-5 shrink-0 grid place-items-center rounded-[5px] ${on ? 'bg-gradient-to-b from-emerald-300 to-emerald-600 text-emerald-950' : 'bg-stone-950'}`}
                style={{ boxShadow: '0 0 0 1px #140d07, 0 0 0 2.5px #c9962f, inset 0 1px 3px rgba(0,0,0,.6)' }}>
                {on && <Check size={14} strokeWidth={3.5} />}
            </span>
            <Icon size={15} className="text-amber-300 shrink-0" />
            <span className="min-w-0">
                <span className="block text-xs sm:text-sm font-semibold text-amber-100 whitespace-nowrap">{label}</span>
                {hint && <span className="block text-[10px] sm:text-[11px] text-stone-400 leading-tight truncate">{hint}</span>}
            </span>
        </button>
    );
}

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
    setLoadout: React.Dispatch<React.SetStateAction<HeroLoadout>>;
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
    setLoadout,
    startRun,
    gameStateRef,
    levelStartScoreRef,
}: PauseMenuProps) {
    const debugOn = useDebugMode();
    const debugRun = useDebugRun();
    const finale = currentStage.waves[currentStage.waves.length - 1];
    const skipLabel = finale?.boss || finale?.rival ? 'Skip to champion' : 'Skip to finale';
    // Stage 1 starts fresh; a later stage opens the armory after the one before it, with gold to spend, and NEXT goes in.
    const jumpTo = (level: number) => {
        gameAudio.playConfirmSelect();
        setIsGameMenuOpen(false);
        // The end screens then show only the stages played since the jump.
        resetRunStats();
        if (level <= 1) {
            startRun(1, 0);
            markDebugRun();
            return;
        }
        markDebugRun();
        setLoadout((prev) => ({ ...prev, gold: Math.max(prev.gold, (level - 1) * JUMP_GOLD_PER_STAGE) }));
        setGameState((prev) => ({ ...prev, status: 'LEVEL_COMPLETE', level: level - 1 }));
    };
    const hitNumbersOn = useHitNumbersOn();
    return (
        <MenuOverlay tone="neutral" zIndex={40}>
            <FantasyPanel className="ew-rise">
                <div className="w-full flex flex-col items-center gap-3 [@media(max-height:450px)]:gap-1.5">
                    <BannerHeader>GAME MENU</BannerHeader>
                    <div className="max-w-full truncate text-[11px] text-amber-200/75 text-center -mt-1 [@media(max-height:450px)]:hidden">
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

                    {/* Secondary actions in a 2-col grid (3 columns on short landscape screens) */}
                    <div className="w-full grid grid-cols-2 gap-2.5 [@media(max-height:450px)]:gap-1.5 [@media(max-height:450px)]:grid-cols-3">
                        <FantasyButton
                            className="text-xs sm:text-sm max-sm:!tracking-normal whitespace-nowrap"
                            onClick={() => {
                                gameAudio.playConfirmSelect();
                                setIsGameMenuOpen(false);
                                startRun(gameStateRef.current.level, levelStartScoreRef.current);
                            }}>
                            <RotateCw size={15} className="text-amber-300 shrink-0" />
                            Retry Stage
                        </FantasyButton>

                        <FantasyButton
                            className="text-xs sm:text-sm max-sm:!tracking-normal whitespace-nowrap"
                            onClick={() => {
                                gameAudio.playCrispClick();
                                setIsLeaderboardOpen(true);
                            }}>
                            <Trophy size={15} className="text-amber-300 shrink-0" />
                            Leaderboard
                        </FantasyButton>

                        <FantasyButton
                            className="text-xs sm:text-sm max-sm:!tracking-normal whitespace-nowrap"
                            onClick={() => {
                                gameAudio.playCrispClick();
                                setIsHowToPlayOpen(true);
                            }}>
                            <ScrollText size={15} className="text-amber-300 shrink-0" />
                            How to Play
                        </FantasyButton>

                        <FantasyButton
                            variant="danger"
                            className="text-xs sm:text-sm max-sm:!tracking-normal whitespace-nowrap"
                            onClick={() => {
                                gameAudio.playCrispClick();
                                setIsGameMenuOpen(false);
                                setIsHowToPlayOpen(false);
                                setIsLeaderboardOpen(false);
                                setGameState((prev) => ({ ...prev, status: 'START' }));
                            }}>
                            <LogOut size={15} className="shrink-0" />
                            Quit
                        </FantasyButton>
                    </div>

                    {/* Settings: on/off checkboxes and the graphics tier */}
                    <OrnateDivider label="Settings" />
                    <div className="ew-slot w-full px-2 py-1.5 grid grid-cols-1 gap-x-2 [@media(max-height:450px)]:grid-cols-2">
                        <SettingToggle
                            label="Audio"
                            on={!audioMuted}
                            icon={audioMuted ? VolumeX : Volume2}
                            onToggle={() => setAudioMuted(gameAudio.toggleMute())}
                        />
                        <SettingToggle
                            label="Damage numbers"
                            on={hitNumbersOn}
                            icon={Hash}
                            onToggle={() => setHitNumbersOn(!hitNumbersOn)}
                        />
                        <SettingToggle
                            label="Assist"
                            hint="Slower foes, longer warnings, softer hits"
                            on={assistOn}
                            icon={HeartHandshake}
                            onToggle={() => setAssistOn((v) => !v)}
                        />
                        <SettingToggle
                            label="Debug"
                            hint="Model load tags and test tools"
                            on={debugOn}
                            icon={Bug}
                            onToggle={() => setDebugMode(!debugOn)}
                        />
                        {debugOn && (
                            <div className="[@media(max-height:450px)]:col-span-2 flex flex-col gap-1.5 py-1.5 border-t border-amber-700/30 mt-0.5">
                                <span className="text-xs font-semibold text-amber-100">
                                    Jump to stage
                                    <span className="block text-[10px] font-normal text-stone-400 leading-tight">
                                        {debugRun ? 'Debug run: scores are not submitted' : 'Test runs skip the leaderboard'}
                                    </span>
                                </span>
                                <div className="grid grid-cols-10 gap-1" data-testid="debug-stages">
                                    {ARENA_STAGES.map((s) => (
                                        <button
                                            key={s.level}
                                            type="button"
                                            title={s.name}
                                            data-testid={`debug-stage-${s.level}`}
                                            onClick={() => jumpTo(s.level)}
                                            className={`ew-tab !rounded-md !min-h-[34px] !px-0 !text-[11px] !tracking-normal ${s.level === currentStage.level ? 'ew-tab--active' : ''}`}>
                                            {s.level}
                                        </button>
                                    ))}
                                </div>
                                <FantasyButton
                                    className="w-full text-xs sm:text-sm max-sm:!tracking-normal whitespace-nowrap"
                                    data-testid="debug-skip"
                                    onClick={() => {
                                        gameAudio.playConfirmSelect();
                                        if (skipToFinale()) markDebugRun();
                                        setIsGameMenuOpen(false);
                                    }}>
                                    <FastForward size={15} className="text-amber-300 shrink-0" />
                                    {skipLabel}
                                </FantasyButton>
                            </div>
                        )}
                        <div className="[@media(max-height:450px)]:col-span-2 flex items-center gap-2 py-1.5 border-t border-amber-700/30 mt-0.5">
                            <Settings size={15} className="text-amber-300 shrink-0" />
                            <span className="text-xs font-semibold text-amber-100 whitespace-nowrap">
                                Graphics
                                {quality.preference === 'auto' && (
                                    <span className="block text-[10px] font-normal text-stone-400">now {quality.preset.label}</span>
                                )}
                            </span>
                            <div className="ml-auto grid grid-cols-4 gap-1" role="radiogroup" aria-label="Graphics">
                                {GRAPHICS_CHOICES.map(([pref, label]) => (
                                    <button
                                        key={pref}
                                        type="button"
                                        role="radio"
                                        aria-checked={quality.preference === pref}
                                        onClick={() => {
                                            gameAudio.playCrispClick();
                                            setQualityPreference(pref);
                                        }}
                                        className={`ew-tab !rounded-md !min-h-[34px] px-2 !text-[11px] !tracking-normal ${quality.preference === pref ? 'ew-tab--active' : ''}`}>
                                        {label}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            </FantasyPanel>
        </MenuOverlay>
    );
}