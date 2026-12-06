// tslint:disable
/* eslint-disable */
/**
 * The Crowd Hype meter: a small chip under the foe counter in the top HUD.
 * The ticks mark where the crowd throws a gift; at the end the crowd goes
 * wild. It reads crowdHype.ts in its own animation loop, so the HUD doesn't
 * re-render for it.
 */

import { Megaphone } from 'lucide-react';
import React, { useEffect, useRef } from 'react';
import { crowdHype, HYPE_MAX, HYPE_TIERS } from '../crowdHype';

export function HypeMeter() {
    const chipRef = useRef<HTMLDivElement>(null);
    const fillRef = useRef<HTMLSpanElement>(null);

    useEffect(() => {
        let raf = 0;
        let shown = -1;
        const tick = () => {
            const v = crowdHype.value / HYPE_MAX;
            const wild = crowdHype.wild > 0;
            const level = wild ? 1 : Math.round(v * 100) / 100;
            if (level !== shown && fillRef.current && chipRef.current) {
                shown = level;
                fillRef.current.style.width = `${level * 100}%`;
                fillRef.current.style.background = wild
                    ? 'linear-gradient(90deg,#f472b6,#fb923c,#fde047)'
                    : v >= HYPE_TIERS[1] / HYPE_MAX
                        ? 'linear-gradient(90deg,#fb923c,#f472b6)'
                        : 'linear-gradient(90deg,#fbbf24,#fb923c)';
                chipRef.current.style.boxShadow = wild ? '0 0 10px rgba(251,146,60,.9)' : 'none';
                chipRef.current.dataset.hype = String(Math.round(crowdHype.value));
            }
            raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(raf);
    }, []);

    return (
        <div
            ref={chipRef}
            className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-black/70 text-xs sm:text-sm font-bold text-amber-50 whitespace-nowrap"
            style={{ borderRight: '2px solid #fb923c' }}
            aria-label="Crowd hype"
            data-testid="hud-hype">
            <Megaphone size={12} className="text-orange-300" />
            <span className="relative inline-block w-12 sm:w-16 h-1.5 rounded-full bg-stone-800 overflow-hidden">
                <span ref={fillRef} className="block h-full" style={{ width: '0%' }} />
                {HYPE_TIERS.map((tier) => (
                    <span key={tier} className="absolute inset-y-0 w-px bg-black/70" style={{ left: `${tier}%` }} />
                ))}
            </span>
        </div>
    );
}
