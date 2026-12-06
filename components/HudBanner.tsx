// tslint:disable
/* eslint-disable */
/**
 * The arena announcement: a big swallowtail ribbon in the upper middle of the
 * screen for meaningful status changes (a champion entering or enraged, the
 * horde scattering, tunnel rushes, the crowd's favour). The sim only shows its
 * banner text for a second or two, so this view keeps each message up for at
 * least HOLD_MS (longer for champion news) and queues any that arrive while
 * one is showing. It hides while the level-up cards are open. Styles are in
 * hudStyles.ts.
 */

import React, { useEffect, useRef, useState } from 'react';
import { useSurvivorUi } from '../survivor';
import './hudStyles';

const HOLD_MS = 3000;
const HOLD_CHAMPION_MS = 3500;
const EXIT_MS = 380;
const QUEUE_MAX = 3;

type Announcement = { text: string; accent: string; id: number };

const holdFor = (text: string) => (/ENTERS|ENRAGED|CHAMPION/i.test(text) ? HOLD_CHAMPION_MS : HOLD_MS);

export function HudBanner({ text, accent, visible }: { text: string | null; accent: string; visible: boolean }) {
    const [shown, setShown] = useState<Announcement | null>(null);
    const [leaving, setLeaving] = useState(false);
    const queue = useRef<Announcement[]>([]);
    const lastSeen = useRef<string | null>(null);
    const nextId = useRef(1);
    const cardsOpen = !!useSurvivorUi().offer;

    // Queue each new message the sim raises; the same text held over several frames counts once.
    useEffect(() => {
        if (text === lastSeen.current) return;
        lastSeen.current = text;
        if (!text) return;
        if (shown?.text === text && !leaving) return;
        if (queue.current.some((q) => q.text === text)) return;
        queue.current.push({ text, accent, id: nextId.current++ });
        if (queue.current.length > QUEUE_MAX) queue.current.shift();
        if (!shown) setShown(queue.current.shift() ?? null);
    }, [text, accent, shown, leaving]);

    // Hold, play the exit, then move on to the next queued message.
    useEffect(() => {
        if (!shown) return;
        const hold = window.setTimeout(() => setLeaving(true), holdFor(shown.text));
        return () => window.clearTimeout(hold);
    }, [shown]);
    useEffect(() => {
        if (!leaving) return;
        const done = window.setTimeout(() => {
            setLeaving(false);
            setShown(queue.current.shift() ?? null);
        }, EXIT_MS);
        return () => window.clearTimeout(done);
    }, [leaving]);

    if (!visible || cardsOpen || !shown) return null;
    return (
        <div
            className="ew-hud absolute top-[calc(env(safe-area-inset-top,0px)+11.6em)] sm:top-[calc(env(safe-area-inset-top,0px)+6.4em)] inset-x-0 flex justify-center pointer-events-none z-20 px-3"
            role="status"
            aria-live="polite">
            <div key={shown.id} className={`ew-announce${leaving ? ' ew-announce--out' : ''}`} style={{ ['--a' as string]: shown.accent } as React.CSSProperties}>
                <span>{shown.text}</span>
            </div>
        </div>
    );
}
