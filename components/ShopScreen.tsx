// tslint:disable
/* eslint-disable */
/**
 * Between-stage armory shop (LEVEL_COMPLETE): next-stage button and the
 * Power-ups / Gear / Dual Hands / Moves tabs with their purchases.
 * Power-ups (repeatable stat boosts) are in ShopStatsGrid.tsx.
 */

import { Check, ChevronsUp, Coins, Play, Shirt, Sparkles, Star, Swords } from 'lucide-react';
import React from 'react';
import {
    ARENA_STAGES,
    ARMOR_LIST,
    HERO_CLASSES,
    TOTAL_LEVELS,
    UPGRADE_LIST,
    WEAPONS,
} from '../constants';
import type { ArmorId, HeroClassId, HeroLoadout, StageDef, UpgradeId, WeaponId } from '../types';
import { CLASS_SHOP_WEAPONS } from '../classWeapons';
import { gameAudio, type GameState, MenuOverlay } from '../utils/helper';
import { BannerHeader, FantasyButton, FantasyPanel, Medallion } from './FantasyUi';
import { ARMOR_ICONS, FallbackIcon, MOVE_ICONS, WEAPON_ICONS } from './fantasyIcons';
import { ShopStatsGrid } from './ShopStatsGrid';
import { themeForLevel } from '../arenaThemes';


export type ShopTab = 'stats' | 'armor' | 'weapons' | 'moves';

/** The Weapons tab lists the class's two starters, then the weapons it can buy (classWeapons.ts). */
function classWeaponIds(classId: HeroClassId): WeaponId[] {
    const cls = HERO_CLASSES[classId];
    return [cls.defaultLeft, cls.defaultRight, ...CLASS_SHOP_WEAPONS[classId]];
}

export interface ShopScreenProps {
    loadout: HeroLoadout;
    setLoadout: React.Dispatch<React.SetStateAction<HeroLoadout>>;
    gameState: GameState;
    currentStage: StageDef;
    startNextStage: () => void;
    shopTab: ShopTab;
    setShopTab: (tab: ShopTab) => void;
}

export function ShopScreen({
    loadout,
    setLoadout,
    gameState,
    currentStage,
    startNextStage,
    shopTab,
    setShopTab,
}: ShopScreenProps) {
    // The featured power-up deal can be taken once per visit.
    const [dealUsed, setDealUsed] = React.useState(false);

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

    const nextStage = ARENA_STAGES[Math.min(TOTAL_LEVELS - 1, currentStage.level)];

    return (
        <MenuOverlay tone="victory" zIndex={40}>
            <FantasyPanel tone="victory" className="ew-rise !max-w-none !w-[calc(100vw-2rem)] sm:!w-[min(42rem,calc(100vw-2rem))] lg:!w-[min(64rem,calc(100vw-2rem))]">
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
                        className="w-full sm:w-auto sm:min-w-[24rem] !text-sm sm:!text-base">
                        <Play size={18} className="shrink-0" />
                        <span className="min-w-0 flex flex-col items-center leading-tight">
                            <span className="whitespace-nowrap">NEXT: STAGE {nextStage.level}</span>
                            <span className="max-w-full truncate text-[11px] sm:text-xs tracking-normal opacity-80">
                                {nextStage.name}
                            </span>
                            <span className="max-w-full truncate text-[10px] sm:text-[11px] tracking-normal font-semibold flex items-center gap-1">
                                <span className="inline-block w-2 h-2 rounded-full border border-black/60 shrink-0" style={{background: themeForLevel(nextStage.level).accent}} />
                                {themeForLevel(nextStage.level).name}
                            </span>
                        </span>
                    </FantasyButton>

                    
                    {/* Armory Tabs */}
                    <div className="w-full grid grid-cols-4 gap-1.5" role="tablist">
                        {(
                            [
                                ['stats', '', 'Power-ups', ChevronsUp],
                                ['armor', '', 'Gear', Shirt],
                                ['weapons', 'Dual ', 'Hands', Swords],
                                ['moves', '', 'Moves', Sparkles],
                            ] as const
                        ).map(([tabId, wide, label, TabIcon]) => (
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
                                <span className="max-sm:hidden">{wide}</span>
                                {label}
                            </button>
                        ))}
                    </div>

                    {shopTab === 'stats' && (
                        <ShopStatsGrid
                            loadout={loadout}
                            setLoadout={setLoadout}
                            stageLevel={currentStage.level}
                            dealUsed={dealUsed}
                            onDealUsed={() => setDealUsed(true)}
                        />
                    )}

                    {/* Shop Items List */}
                    <div className="w-full grid grid-cols-1 lg:grid-cols-2 gap-2">
                        {/* Gear: the hero's own class pieces, one per slot */}
                        {shopTab === 'armor' &&
                            ARMOR_LIST.filter((a) => a.classId === loadout.classId).map((a) => {
                                const owned = loadout.ownedArmor.includes(a.id);
                                const canAfford = loadout.gold >= a.cost;
                                const ItemIcon = ARMOR_ICONS[a.slot] ?? FallbackIcon;
                                return (
                                    <div
                                        key={a.id}
                                        className={`ew-slot flex items-center gap-3 py-2.5 pl-3 pr-2.5 ${owned ? 'ew-slot--active' : ''}`}>
                                        <Medallion size={38} color={owned ? '#6ee7b7' : '#fbbf24'}>
                                            <ItemIcon size={18} />
                                        </Medallion>
                                        <div className="min-w-0 flex-1">
                                            <div className="text-xs sm:text-sm font-bold text-amber-200 truncate">
                                                <span className="mr-1.5 text-[10px] uppercase tracking-wider text-stone-400">{a.slot}</span>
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
                            classWeaponIds(loadout.classId).map((wId) => {
                                const w = WEAPONS[wId];
                                const owned = loadout.ownedWeapons.includes(wId);
                                const inLeft = loadout.leftWeapon === wId;
                                const inRight = loadout.rightWeapon === wId;
                                const canAfford = loadout.gold >= w.cost;
                                const ItemIcon = WEAPON_ICONS[wId] ?? FallbackIcon;
                                return (
                                    <div
                                        key={wId}
                                        className={`ew-slot flex items-center gap-3 py-2.5 pl-3 pr-2.5 ${inLeft || inRight ? 'ew-slot--active' : ''}`}>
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
                                        className={`ew-slot flex items-center gap-3 py-2.5 pl-3 pr-2.5 ${owned ? 'ew-slot--active' : ''}`}>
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
    );
}