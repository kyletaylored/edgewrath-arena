// tslint:disable
/* eslint-disable */
/**
 * The Crowd Hype meter: a counter tag under the foe counter in the top HUD.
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
                chipRef.current.style.filter = wild ? 'drop-shadow(0 0 .45em rgba(251,146,60,.95))' : 'none';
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
            className="ew-tag ew-tag--r"
            style={{ ['--a' as string]: '#fb923c' } as React.CSSProperties}
            aria-label="Crowd hype"
            data-testid="hud-hype">
            <span className="ew-tag-gem">
                <Megaphone size="1em" />
            </span>
            <span className="ew-meter sm:!w-[5em]">
                <span ref={fillRef} style={{ width: '0%' }} />
                {HYPE_TIERS.map((tier) => (
                    <span key={tier} className="absolute inset-y-0 !w-px bg-black/70" style={{ left: `${tier}%` }} />
                ))}
            </span>
        </div>
    );
}
