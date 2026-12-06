// tslint:disable
/* eslint-disable */
/**
 * The run summary on the end screens (batch 49): the score as a big gold
 * number that counts up, rank and class badges, a grid of stat tiles from
 * runStats.ts, the power-ups bought and the time per stage. Tiles that beat
 * the class's local best get a gold rim and a BEST tag.
 */

import {
    ChevronsUp,
    Coins,
    Crown,
    Flame,
    Gem,
    HeartCrack,
    Hourglass,
    Package,
    Sparkles,
    Star,
    Swords,
    Target,
    TrendingUp,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { HERO_CLASSES } from '../constants';
import { type BestKey, formatCount, formatDuration, type RunSummary } from '../runStats';
import type { HeroClassId } from '../types';
import { CLASS_ICONS, FallbackIcon } from './fantasyIcons';
import { OrnateDivider } from './FantasyUi';

const SUMMARY_CSS = `
.ew-score { font-size: clamp(2.6rem, 11vw, 4.2rem); font-variant-numeric: tabular-nums lining-nums; letter-spacing: .02em; }
.ew-score-label { font-family: 'Cinzel','Georgia',serif; font-weight: 800; font-size: .7rem; letter-spacing: .32em; color: #e9c46a; }
.ew-stats { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: .45rem; width: 100%; }
@media (min-width: 640px) { .ew-stats { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: .55rem; } }
.ew-stat { position: relative; display: flex; flex-direction: column; align-items: center; gap: .1rem; padding: .5rem .25rem .45rem; min-width: 0;
  border-radius: 12px; text-align: center; background: linear-gradient(180deg, rgba(64,48,36,.85), rgba(30,22,16,.92));
  box-shadow: inset 0 1px 0 rgba(255,236,180,.14), inset 0 0 0 1px rgba(201,150,47,.38), 0 2px 0 rgba(0,0,0,.5);
  animation: ew-rise .36s cubic-bezier(.2,.9,.3,1.2) both; }
.ew-stat--best { background: linear-gradient(180deg, rgba(120,80,25,.6), rgba(45,30,14,.95));
  box-shadow: inset 0 1px 0 rgba(255,236,180,.3), inset 0 0 0 2px #f5c542, 0 0 14px rgba(251,191,36,.4); }
.ew-stat-v { font-family: 'Cinzel','Georgia',serif; font-weight: 900; font-size: clamp(.95rem, 4.2vw, 1.2rem); line-height: 1.1; color: #fff3c4;
  font-variant-numeric: tabular-nums lining-nums; text-shadow: 0 1px 0 #2a1605; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ew-stat-l { font-size: .62rem; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: #e7cf9a; line-height: 1.15; }
.ew-stat-s { font-size: .62rem; color: #a8a29e; line-height: 1.1; white-space: nowrap; }
.ew-best { position: absolute; top: -7px; right: 6px; padding: 0 6px; border-radius: 4px; font-size: 9px; font-weight: 800; letter-spacing: .08em;
  color: #2a1605; background: linear-gradient(180deg,#fff1b8,#f5c542 60%,#d39a24); box-shadow: 0 0 0 1px #fde68a, 0 2px 4px rgba(0,0,0,.5); }
.ew-chip--best { color: #2a1605; background: linear-gradient(180deg,#fff1b8,#f5c542 60%,#d39a24); box-shadow: 0 0 0 1px #fde68a, 0 0 12px rgba(251,191,36,.55); }
.ew-split { display: inline-flex; align-items: baseline; gap: .3rem; padding: .15rem .5rem; border-radius: 8px; font-size: .68rem; color: #e7e5e4;
  background: rgba(0,0,0,.35); box-shadow: inset 0 0 0 1px rgba(201,150,47,.3); font-variant-numeric: tabular-nums; }
.ew-split b { font-family: 'Cinzel','Georgia',serif; color: #fcd34d; font-weight: 800; }
@media (max-height: 450px) { .ew-score { font-size: 2.2rem; } .ew-stat { padding: .3rem .2rem; } .ew-stat svg { display: none; } }
@media (prefers-reduced-motion: reduce) { .ew-stat { animation: none; } }
`;

/** Counts from 0 up to `target` over about a second, easing out. Shows the final number at once if motion is reduced. */
function useCountUp(target: number, ms = 1200) {
    const [value, setValue] = useState(0);
    useEffect(() => {
        let reduce = false;
        try {
            reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        } catch { }
        if (reduce || target <= 0) {
            setValue(target);
            return;
        }
        let raf = 0;
        const t0 = performance.now();
        const step = (now: number) => {
            const k = Math.min(1, (now - t0) / ms);
            setValue(Math.round(target * (1 - Math.pow(1 - k, 3))));
            if (k < 1) raf = requestAnimationFrame(step);
        };
        raf = requestAnimationFrame(step);
        return () => cancelAnimationFrame(raf);
    }, [target, ms]);
    return value;
}

interface Tile {
    icon: typeof Swords;
    color: string;
    label: string;
    value: string;
    sub?: string;
    best?: BestKey;
}

function tilesFor(s: RunSummary): Tile[] {
    const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString()} ${n === 1 ? one : many}`;
    return [
        { icon: Swords, color: '#f87171', label: 'Foes defeated', value: formatCount(s.foes), best: 'foes' },
        { icon: Crown, color: '#fcd34d', label: 'Champions', value: formatCount(s.champions), sub: s.won && s.champions > 0 ? 'all bested' : undefined },
        { icon: Flame, color: '#fb923c', label: 'Damage dealt', value: formatCount(s.dealt), sub: plural(s.hits, 'hit'), best: 'dealt' },
        { icon: Target, color: '#fde047', label: 'Highest hit', value: formatCount(s.highestHit), sub: plural(s.crits, 'crit'), best: 'highestHit' },
        { icon: Hourglass, color: '#67e8f9', label: 'Time', value: formatDuration(s.seconds), sub: s.won ? 'full clear' : plural(s.splits.length, 'stage'), best: 'fastest' },
        { icon: HeartCrack, color: '#f472b6', label: 'Damage taken', value: formatCount(s.taken) },
        { icon: Coins, color: '#fbbf24', label: 'Gold earned', value: formatCount(s.gold), sub: `${formatCount(s.goldSpent)} spent` },
        { icon: TrendingUp, color: '#6ee7b7', label: 'Power-ups', value: formatCount(s.powerUps), sub: 'levels bought' },
        { icon: Gem, color: '#a5b4fc', label: 'Crystals', value: formatCount(s.crystals), sub: `${formatCount(s.xp)} XP` },
        { icon: ChevronsUp, color: '#86efac', label: 'Level-ups', value: formatCount(s.levelUps), sub: plural(s.cards, 'card') },
        { icon: Sparkles, color: '#c084fc', label: 'Specials', value: formatCount(s.specials) },
        { icon: Package, color: '#d6a35c', label: 'Props broken', value: formatCount(s.props) },
    ];
}

export interface RunSummaryViewProps {
    summary: RunSummary;
    rank: number | null;
}

export function RunSummaryView({ summary, rank }: RunSummaryViewProps) {
    const shown = useCountUp(summary.score);
    const cls = HERO_CLASSES[summary.classId as HeroClassId];
    const ci = CLASS_ICONS[summary.classId];
    const ClassIcon = ci?.icon ?? FallbackIcon;
    const bests = new Set(summary.newBests);
    const tiles = tilesFor(summary);
    return (
        <div className="w-full flex flex-col items-center gap-2.5 [@media(max-height:450px)]:gap-1.5" data-testid="run-summary">
            <style>{SUMMARY_CSS}</style>
            <div className="flex flex-col items-center">
                <span className="ew-score-label">FINAL SCORE</span>
                <span className="ew-title ew-score" data-testid="run-score" aria-label={`${summary.score} points`}>
                    {shown.toLocaleString()}
                </span>
            </div>
            <div className="flex flex-wrap justify-center gap-1.5 text-xs">
                {rank && (
                    <span className="ew-chip">
                        <Crown size={13} />
                        Rank #{rank}
                    </span>
                )}
                <span className="ew-chip" style={{ color: ci?.color ?? '#d8b4fe' }}>
                    <ClassIcon size={13} />
                    {cls?.name ?? 'Hero'}
                </span>
                <span className="ew-chip">Stage {summary.stage}</span>
                {bests.has('score') && (
                    <span className="ew-chip ew-chip--best">
                        <Star size={13} />
                        New best for {cls?.name ?? 'this hero'}!
                    </span>
                )}
            </div>
            <div className="ew-stats pt-1.5">
                {tiles.map((t, i) => {
                    const Icon = t.icon;
                    const best = t.best && bests.has(t.best);
                    return (
                        <div
                            key={t.label}
                            className={`ew-stat${best ? ' ew-stat--best' : ''}`}
                            style={{ animationDelay: `${0.15 + i * 0.04}s` }}>
                            {best && <span className="ew-best">BEST</span>}
                            <Icon size={16} style={{ color: t.color }} aria-hidden="true" />
                            <span className="ew-stat-v">{t.value}</span>
                            <span className="ew-stat-l">{t.label}</span>
                            {t.sub && <span className="ew-stat-s">{t.sub}</span>}
                        </div>
                    );
                })}
            </div>
            {summary.gains.length > 0 && (
                <div className="w-full flex flex-col items-center gap-1.5 [@media(max-height:450px)]:hidden">
                    <OrnateDivider label="Stats raised" />
                    <div className="flex flex-wrap justify-center gap-1.5">
                        {summary.gains.map((g) => (
                            <span key={g.name} className="ew-split" title={`${g.name} x${g.levels}`}>
                                <b>{g.text}</b>
                                {g.name}
                            </span>
                        ))}
                    </div>
                </div>
            )}
            {summary.splits.length > 1 && (
                <div className="w-full flex flex-col items-center gap-1.5 [@media(max-height:450px)]:hidden">
                    <OrnateDivider label="Stage times" />
                    <div className="flex flex-wrap justify-center gap-1.5">
                        {summary.splits.map((s) => (
                            <span key={s.level} className="ew-split">
                                <b>S{s.level}</b>
                                {formatDuration(s.seconds)}
                            </span>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}
