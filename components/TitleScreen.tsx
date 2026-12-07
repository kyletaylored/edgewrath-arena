// tslint:disable
/* eslint-disable */
/**
 * Title screen: campaign start, Standings / How to Play, hero name, the six
 * hero classes with a preview of the chosen one (beside the menu on wide
 * screens, inside it on phones) and the mix-and-match starting weapons.
 */


import { Repeat, ScrollText, Swords, Trophy, User } from 'lucide-react';
import React from 'react';
import { HERO_CLASSES, HERO_CLASS_LIST, STARTER_WEAPON_IDS, getConfig } from '../constants';
import type { HeroClassDef, HeroClassId, HeroLoadout, WeaponDef } from '../types';
import { tapTitleForDebug, useDebugMode } from '../debugMode';
import { gameAudio, MenuOverlay } from '../utils/helper';
import { ArenaCrest, FantasyButton, FantasyPanel, Medallion, OrnateDivider } from './FantasyUi';
import { CLASS_ICONS, FallbackIcon, WEAPON_ICONS } from './fantasyIcons';
import { ClassPreview, useWideLayout } from './ClassPreview';

/** Fresh run loadout for a class: its default hands and the starter weapons. */
export function createDefaultLoadout(classId: HeroClassId = 'wizard'): HeroLoadout {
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

export interface TitleScreenProps {
    loadout: HeroLoadout;
    setLoadout: React.Dispatch<React.SetStateAction<HeroLoadout>>;
    username: string;
    saveUsername: (name: string) => void;
    initGame: () => void;
    playerRank: number | null;
    setIsLeaderboardOpen: (open: boolean) => void;
    setIsHowToPlayOpen: (open: boolean) => void;
    currentClass: HeroClassDef;
    leftWep: WeaponDef;
    rightWep: WeaponDef;
}

export function TitleScreen({
    loadout,
    setLoadout,
    username,
    saveUsername,
    initGame,
    playerRank,
    setIsLeaderboardOpen,
    setIsHowToPlayOpen,
    currentClass,
    leftWep,
    rightWep,
}: TitleScreenProps) {
    const wide = useWideLayout();
    const debugOn = useDebugMode();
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

    return (
        <MenuOverlay tone="neutral" zIndex={40}>
            <div className="w-full flex items-center justify-center gap-4">
            {wide && <ClassPreview classId={loadout.classId} leftWeapon={loadout.leftWeapon} rightWeapon={loadout.rightWeapon} />}
            <FantasyPanel className={`ew-rise${wide ? ' shrink-0' : ''}`}>
                <div className="w-full flex flex-col items-center gap-2.5 [@media(max-height:450px)]:gap-1.5">
                    <div className="flex flex-col items-center gap-1 pt-1 [@media(max-height:450px)]:pt-0">
                        <span className="[@media(max-height:450px)]:hidden">
                            <ArenaCrest size={62} />
                        </span>
                        {/* Five quick taps on the title turn Debug mode on or off. */}
                        <h1
                            className="ew-title text-[1.75rem] sm:text-4xl [@media(max-height:450px)]:text-2xl text-center"
                            data-testid="title-heading"
                            onClick={() => {
                                if (tapTitleForDebug()) gameAudio.playPowerupChime();
                            }}>
                            {getConfig('title')}
                        </h1>
                        {debugOn && <span className="text-[10px] font-semibold tracking-wider text-emerald-300 -mt-1">DEBUG ON · test tools in the pause menu</span>}
                    </div>
                    <div className="w-full [@media(max-height:450px)]:hidden">
                        <OrnateDivider label="Ten-Round Campaign" />
                    </div>
                    <p className="text-xs text-amber-100/85 text-center leading-snug line-clamp-2 [@media(max-height:450px)]:hidden">
                        Conquer 10 escalating rounds with 6 hero classes, dual-wield
                        signature weapons, earn gold for silly gear, and climb the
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
                                        className={`ew-slot min-h-[78px] [@media(max-height:450px)]:min-h-[46px] px-2 pt-3 pb-2 [@media(max-height:450px)]:py-1.5 flex flex-col [@media(max-height:450px)]:flex-row items-center justify-center gap-1.5 [@media(max-height:450px)]:gap-2.5 ${selected ? 'ew-slot--active' : ''}`}>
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
                        {!wide && <ClassPreview classId={loadout.classId} leftWeapon={loadout.leftWeapon} rightWeapon={loadout.rightWeapon} compact />}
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
                                    className="ew-slot min-h-[56px] pl-3 pr-2.5 py-2 flex items-center gap-3 text-left">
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
            </div>
        </MenuOverlay>
    );
}