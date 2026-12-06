// tslint:disable
/* eslint-disable */
/**
 * The armory's Power-ups tab: a grid of repeatable stat boosts from
 * shopUpgrades.ts. Each tile shows its level as pips, what the next level
 * gives and its price; one tile per visit is the featured deal.
 */

import { BookOpen, Coins, Footprints, Hand, Magnet, Bell, Clover, Shield, Soup, Sword } from 'lucide-react';
import React from 'react';
import {
    featuredStat,
    MAX_STAT_LEVEL,
    statCost,
    statLevel,
    statLevelTotals,
    STAT_UPGRADES,
    DEAL_OFF,
    type StatUpgradeDef,
    type StatUpgradeId,
} from '../shopUpgrades';
import type { HeroLoadout } from '../types';
import { gameAudio } from '../utils/helper';
import { Medallion, OrnateDivider } from './FantasyUi';

const STAT_LOOK: Record<StatUpgradeId, { icon: typeof Sword; color: string }> = {
    might: { icon: Sword, color: '#f87171' },
    haste: { icon: Hand, color: '#fb923c' },
    vigor: { icon: Soup, color: '#f472b6' },
    plate: { icon: Shield, color: '#93c5fd' },
    swift: { icon: Footprints, color: '#6ee7b7' },
    focus: { icon: Bell, color: '#c084fc' },
    luck: { icon: Clover, color: '#86efac' },
    reach: { icon: Magnet, color: '#67e8f9' },
    greed: { icon: Coins, color: '#fcd34d' },
    study: { icon: BookOpen, color: '#a5b4fc' },
};

const GRID_CSS = `
.ew-pip { width: 9px; height: 9px; transform: rotate(45deg); border-radius: 2px; flex: none;
  background: #1a120c; box-shadow: inset 0 0 0 1px rgba(201,150,47,.55); }
.ew-pip--on { background: linear-gradient(135deg, #fff1b8, #f5c542 55%, #b7791f); box-shadow: 0 0 6px rgba(251,191,36,.55), inset 0 0 0 1px #fde68a; }
.ew-price { display: flex; align-items: center; justify-content: center; gap: .25rem; min-height: 30px; border-radius: 8px;
  font-family: 'Cinzel','Georgia',serif; font-weight: 800; font-size: .78rem; letter-spacing: .03em;
  color: #2a1605; background: linear-gradient(180deg,#fde68a,#f5c542 55%,#d39a24); box-shadow: inset 0 0 0 1px #fff1b8, 0 2px 0 #6b4513; }
.ew-price--off { color: #a8a29e; background: linear-gradient(180deg,#3b2f26,#261d16); box-shadow: inset 0 0 0 1px rgba(201,150,47,.35); }
.ew-price--max { color: #052e1a; background: linear-gradient(180deg,#a7f3d0,#34d399 60%,#059669); box-shadow: inset 0 0 0 1px #d1fae5, 0 2px 0 #064e3b; }
.ew-deal { position: absolute; top: -8px; right: 8px; padding: 1px 7px; white-space: nowrap; border-radius: 4px; font-size: 10px; font-weight: 800;
  letter-spacing: .06em; color: #fff7ed; background: linear-gradient(180deg,#dc2626,#991b1b); box-shadow: 0 0 0 1px #fca5a5, 0 2px 6px rgba(0,0,0,.5); }
button.ew-slot:disabled { cursor: default; }
button.ew-slot:disabled:hover { filter: none; }
button.ew-slot:disabled:active { transform: none; }
`;

export interface ShopStatsGridProps {
    loadout: HeroLoadout;
    setLoadout: React.Dispatch<React.SetStateAction<HeroLoadout>>;
    /** The stage just cleared, which picks the featured deal. */
    stageLevel: number;
    dealUsed: boolean;
    onDealUsed: () => void;
}

export function ShopStatsGrid({ loadout, setLoadout, stageLevel, dealUsed, onDealUsed }: ShopStatsGridProps) {
    const levels = loadout.shopLevels;
    const dealId = dealUsed ? null : featuredStat(stageLevel, levels);
    const { bought, max } = statLevelTotals(levels);

    const buy = (def: StatUpgradeDef, level: number, cost: number, deal: boolean) => {
        if (level >= MAX_STAT_LEVEL) return;
        if (loadout.gold < cost) {
            gameAudio.playErrorBuzz();
            return;
        }
        gameAudio.playPowerupChime();
        if (deal) onDealUsed();
        setLoadout((prev) => {
            if (prev.gold < cost || statLevel(prev.shopLevels, def.id) !== level) return prev;
            return { ...prev, gold: prev.gold - cost, shopLevels: { ...prev.shopLevels, [def.id]: level + 1 } };
        });
    };

    return (
        <div className="w-full flex flex-col gap-2.5">
            <style>{GRID_CSS}</style>
            <OrnateDivider label={`Power-ups ${bought}/${max}`} />
            <p className="text-center text-[11px] sm:text-xs text-stone-300 leading-snug -mt-1">
                Each level lasts the whole run and starts working next stage.
            </p>
            <div className="w-full grid grid-cols-2 lg:grid-cols-5 gap-2.5 pt-1">
                {STAT_UPGRADES.map((def) => {
                    const level = statLevel(levels, def.id);
                    const maxed = level >= MAX_STAT_LEVEL;
                    const deal = def.id === dealId && !maxed;
                    const cost = statCost(def, level, deal);
                    const full = statCost(def, level);
                    const canAfford = loadout.gold >= cost;
                    const look = STAT_LOOK[def.id];
                    const Icon = look.icon;
                    return (
                        <button
                            key={def.id}
                            type="button"
                            disabled={maxed || !canAfford}
                            onClick={() => buy(def, level, cost, deal)}
                            aria-label={`${def.name}, level ${level} of ${MAX_STAT_LEVEL}${maxed ? ', maxed' : `, next ${def.desc.replace('{v}', def.fmt(def.step))}, ${cost} gold`}`}
                            className={`ew-slot flex flex-col items-stretch gap-1.5 p-2.5 text-left ${maxed ? 'ew-slot--active' : ''} ${deal ? '!shadow-[inset_0_0_0_2px_#f87171,0_0_14px_rgba(248,113,113,.35)]' : ''}`}>
                            {deal && <span className="ew-deal">DEAL −{Math.round(DEAL_OFF * 100)}%</span>}
                            <div className={`flex items-center gap-2 ${!maxed && !canAfford ? 'opacity-60' : ''}`}>
                                <Medallion size={32} color={look.color}>
                                    <Icon size={16} />
                                </Medallion>
                                <div className="min-w-0">
                                    <div className="text-xs sm:text-[13px] font-bold text-amber-200 leading-tight truncate">
                                        {def.name}
                                    </div>
                                    <div className="text-[10px] text-stone-400 font-semibold">
                                        Lv {level}/{MAX_STAT_LEVEL}
                                    </div>
                                </div>
                            </div>
                            <div className="flex items-center gap-[5px] pl-1" aria-hidden="true">
                                {Array.from({ length: MAX_STAT_LEVEL }, (_, i) => (
                                    <span key={i} className={`ew-pip ${i < level ? 'ew-pip--on' : ''}`} />
                                ))}
                            </div>
                            <div className={`text-[11px] leading-snug min-h-[2.6em] ${!maxed && !canAfford ? 'text-stone-400' : 'text-stone-200'}`}>
                                {maxed ? 'Maxed: ' : 'Next: '}
                                <span className="font-bold text-amber-100">
                                    {def.desc.replace('{v}', def.fmt(maxed ? def.step * level : def.step))}
                                </span>
                                {level > 0 && !maxed && (
                                    <span className="block text-[10px] text-stone-400">
                                        Now {def.desc.replace('{v}', def.fmt(def.step * level))}
                                    </span>
                                )}
                            </div>
                            <span className={`ew-price ${maxed ? 'ew-price--max' : canAfford ? '' : 'ew-price--off'}`}>
                                {maxed ? (
                                    'MAX'
                                ) : (
                                    <>
                                        <Coins size={13} />
                                        {cost}g
                                        {deal && <s className="text-[10px] opacity-70 font-semibold">{full}g</s>}
                                    </>
                                )}
                            </span>
                        </button>
                    );
                })}
            </div>
        </div>
    );
}
