// tslint:disable
/* eslint-disable */
/** Small building blocks for the in-game HUD in GameHud.tsx. Styles are in hudStyles.ts. */

import React from 'react';
import './hudStyles';

export const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
export const formatTime = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
/** Keeps white text readable over any bar colour. */
export const BAR_TEXT_SHADOW = '0 1px 0 #000, 0 0 4px rgba(0,0,0,.9)';

/** A gem socket on the stage bar at fraction `at` of the way along; it lights up once passed. */
export function Milestone({ at, passed, label, children }: { at: number; passed: boolean; label: string; children: React.ReactNode }) {
    return (
        <div className={`ew-socket${passed ? ' ew-socket--lit' : ''}`} style={{ left: `${at * 100}%` }} aria-label={label}>
            {children}
        </div>
    );
}

/** Shield-shaped hero level badge. Only the number is text, so harness scripts can read it. */
export function LevelShield({ level }: { level: number }) {
    return (
        <div className="ew-shield" aria-label={`Level ${level}`} data-testid="hud-level">
            <svg viewBox="0 0 60 70" aria-hidden="true">
                <defs>
                    <linearGradient id="ew-shield-rim" x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0" stopColor="#fff1b8" />
                        <stop offset=".5" stopColor="#e0b24a" />
                        <stop offset="1" stopColor="#7a5216" />
                    </linearGradient>
                    <linearGradient id="ew-shield-field" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0" stopColor="#5b21b6" />
                        <stop offset="1" stopColor="#1e1b4b" />
                    </linearGradient>
                </defs>
                <path d="M30 2L57 10V33C57 51 45 62 30 68C15 62 3 51 3 33V10Z" fill="url(#ew-shield-rim)" stroke="#2a1605" strokeWidth="1.5" />
                <path d="M30 8L51 14.5V33C51 47 42 56 30 61.5C18 56 9 47 9 33V14.5Z" fill="url(#ew-shield-field)" />
                <path d="M30 8L51 14.5V22C40 18 20 18 9 22V14.5Z" fill="#fff" opacity=".12" />
                <circle cx="30" cy="3.5" r="2.6" fill="#f8dc8c" stroke="#2a1605" strokeWidth=".8" />
            </svg>
            <span>{level}</span>
        </div>
    );
}

/** A leather counter tag with its icon set in a gem socket on the outer end. */
export function Counter({
    accent,
    icon,
    right,
    children,
}: {
    accent: string;
    icon?: React.ReactNode;
    right?: boolean;
    children: React.ReactNode;
}) {
    return (
        <div
            className={`ew-tag${right ? ' ew-tag--r' : ''}${icon ? '' : ' !px-[.7em]'}`}
            style={{ ['--a' as string]: accent } as React.CSSProperties}>
            {icon && <span className="ew-tag-gem">{icon}</span>}
            {children}
        </div>
    );
}

/** One tray slot: an icon in an iron socket over a short label, with an optional charge fill rising from the bottom. */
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
        <div className="ew-tslot">
            <div
                className={`ew-tslot-box${glow ? ' ew-tslot-box--ready' : ''}`}
                style={{ ['--c' as string]: color } as React.CSSProperties}>
                {fill !== undefined && !glow && <div className="ew-tslot-fill" style={{ height: `${fill * 100}%` }} />}
                <span className="relative grid place-items-center">{children}</span>
                {keyHint && <span className="ew-tslot-key">{keyHint}</span>}
            </div>
            <span className="ew-tslot-label">{label}</span>
        </div>
    );
}
