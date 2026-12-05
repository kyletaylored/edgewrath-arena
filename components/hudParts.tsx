// tslint:disable
/* eslint-disable */
/** Small building blocks for the in-game HUD in GameHud.tsx. */

import React from 'react';

export const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
export const formatTime = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
/** Keeps white text readable over any bar colour. */
export const BAR_TEXT_SHADOW = '0 1px 0 #000, 0 0 4px rgba(0,0,0,.9)';

/** An icon on the stage bar at fraction `at` of the way along; it lights up once passed. */
export function Milestone({ at, passed, label, children }: { at: number; passed: boolean; label: string; children: React.ReactNode }) {
    return (
        <div
            className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-5 h-5 rounded-full flex items-center justify-center border ${passed ? 'bg-amber-200 text-stone-900 border-amber-50' : 'bg-stone-950/85 text-amber-200 border-amber-400/60'}`}
            style={{ left: `${at * 100}%` }}
            aria-label={label}>
            {children}
        </div>
    );
}

/** A dark counter chip with a coloured edge on the outer side. */
export function Counter({ accent, right, children }: { accent: string; right?: boolean; children: React.ReactNode }) {
    return (
        <div
            className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-black/70 text-xs sm:text-sm font-bold text-amber-50 tabular-nums whitespace-nowrap"
            style={right ? { borderRight: `2px solid ${accent}` } : { borderLeft: `2px solid ${accent}` }}>
            {children}
        </div>
    );
}

/** One tray slot: an icon over a short label, with an optional charge fill rising from the bottom. */
export function TraySlot({
    label,
    keyHint,
    color,
    fill,
    glow,
    children,
}: {
    label: string;
    keyHint: string | null;
    color: string;
    fill?: number;
    glow?: boolean;
    children: React.ReactNode;
}) {
    return (
        <div className="flex flex-col items-center gap-0.5 w-[62px] sm:w-[70px]">
            <div
                className="relative w-11 h-11 rounded-md border-2 bg-stone-900 flex items-center justify-center overflow-hidden"
                style={{
                    borderColor: glow ? '#fde68a' : `${color}aa`,
                    color: glow ? '#fff7d6' : color,
                    boxShadow: glow ? '0 0 12px rgba(251,191,36,.85)' : undefined,
                }}>
                {fill !== undefined && (
                    <div className="absolute inset-x-0 bottom-0 bg-amber-500/45" style={{ height: `${fill * 100}%` }} />
                )}
                <span className="relative">{children}</span>
                {keyHint && (
                    <span className="absolute top-0 left-0.5 text-[8px] font-bold text-stone-300 leading-none">{keyHint}</span>
                )}
            </div>
            <span className="max-w-full truncate text-[9px] sm:text-[10px] font-bold text-amber-100 leading-tight">{label}</span>
        </div>
    );
}
