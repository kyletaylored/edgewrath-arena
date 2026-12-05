// tslint:disable
/* eslint-disable */
/**
 * Class preview for the title screen: the chosen hero on a slowly turning
 * pedestal, cycling through its moves, with its backstory, stats, passive,
 * special and starting weapons. `ClassPreviewCard` is the side panel on wide
 * screens; `compact` is the smaller version that sits inside the menu on
 * phones. Only one is mounted at a time (see `useWideLayout`), so there's
 * never a second 3D view running for nothing.
 */

import { Canvas, useFrame } from '@react-three/fiber';
import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { HERO_CLASS_LIST, HERO_CLASSES, WEAPONS } from '../constants';
import { HeroModel } from '../heroRig';
import type { HeroClassId, WeaponId } from '../types';
import { FallbackIcon, WEAPON_ICONS } from './fantasyIcons';

/** A few lines of story per class, shown under the preview. */
const CLASS_LORE: Record<HeroClassId, string> = {
    barbarian: 'Raised in the Frostfang hills arm-wrestling yaks for fun. The angrier he gets, the bigger he gets, and almost everything makes him angry, especially being asked to use a coaster.',
    wizard: 'Expelled from the Arcane Academy after a fireball experiment turned the library into a beehive. The bees stayed loyal. So did the pistol, which the Academy also asks about.',
    bard: 'Toured every tavern in the realm until the lute got louder than the crowds. Now plays arena gigs, where the hecklers are skeletons and the encores are mandatory.',
    paladin: 'Swore an oath to protect the innocent, polish the armor daily, and never, ever stop talking about the oath. Shines so brightly that goblins need sunglasses.',
    rogue: 'Nobody has ever seen the face under the hood, and nobody has ever kept a coin purse within arm\'s reach. Fast, smug, and somehow always behind you.',
    monk: 'Spent twenty years meditating on a mountain, then one afternoon learning to punch so fast his fists glow. He is very calm about it.',
};

/** Picks the wide layout (preview beside the menu) on screens at least 1024px wide. */
export function useWideLayout() {
    const query = '(min-width: 1024px) and (min-height: 600px)';
    const [wide, setWide] = useState(() => typeof window !== 'undefined' && window.matchMedia?.(query).matches);
    useEffect(() => {
        const mq = window.matchMedia?.(query);
        if (!mq) return;
        const on = () => setWide(mq.matches);
        mq.addEventListener('change', on);
        return () => mq.removeEventListener('change', on);
    }, []);
    return wide;
}

/** Turns the hero slowly and runs its moves on a loop: left hand, right hand, both, then a breather. */
function PreviewHero({ classId, leftWeapon, rightWeapon }: { classId: HeroClassId; leftWeapon: WeaponId; rightWeapon: WeaponId }) {
    const spin = useRef<THREE.Group>(null);
    const anim = useRef({ leftSwing: 0, rightSwing: 0, wrath: 0, shieldTime: 0, hitFlash: 0 });
    const clock = useRef({ t: 0, step: 0 });
    useEffect(() => {
        clock.current = { t: 0, step: 0 };
        anim.current.wrath = classId === 'barbarian' ? 0.35 : 0;
    }, [classId]);
    useFrame((_, rawDt) => {
        const dt = Math.min(rawDt, 0.1);
        const c = clock.current;
        const a = anim.current;
        c.t += dt;
        a.leftSwing = Math.max(0, a.leftSwing - dt * 4.2);
        a.rightSwing = Math.max(0, a.rightSwing - dt * 4.2);
        a.shieldTime = Math.max(0, a.shieldTime - dt);
        if (c.t > 1.1) {
            c.t = 0;
            const s = c.step++ % 4;
            if (s === 0) a.leftSwing = 1;
            if (s === 1) a.rightSwing = 1;
            if (s === 2) {
                a.leftSwing = 1;
                a.rightSwing = 1;
                if (classId === 'paladin') a.shieldTime = 0.9;
            }
        }
        if (spin.current) spin.current.rotation.y = Math.sin(performance.now() / 2200) * 0.6;
    });
    return (
        <group ref={spin}>
            <HeroModel classId={classId} leftWeapon={leftWeapon} rightWeapon={rightWeapon} ownedArmor={[]} animRef={anim} isMoving={false} />
        </group>
    );
}

function PreviewStage({ classId, leftWeapon, rightWeapon, className }: { classId: HeroClassId; leftWeapon: WeaponId; rightWeapon: WeaponId; className: string }) {
    const accent = HERO_CLASSES[classId].accentColor;
    return (
        <div className={`relative rounded-lg overflow-hidden ${className}`} style={{ background: `radial-gradient(70% 65% at 50% 60%, ${accent}33, rgba(10,7,5,.65))` }}>
            <Canvas dpr={[1, 1.5]} camera={{ position: [0, 1.5, -4.9], fov: 34 }} gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, alpha: true }} onCreated={({ camera }) => camera.lookAt(0, 1.15, 0)}>
                <ambientLight intensity={0.55} color="#ffe7c4" />
                <hemisphereLight intensity={0.6} color="#ffd8a8" groundColor="#5a3a22" />
                <directionalLight position={[-3, 5, -4]} intensity={2.2} color="#fff3d6" />
                <directionalLight position={[3, 2, 3]} intensity={0.7} color={accent} />
                <PreviewHero classId={classId} leftWeapon={leftWeapon} rightWeapon={rightWeapon} />
                {/* Pedestal */}
                <mesh position={[0, -0.06, 0]}>
                    <cylinderGeometry args={[0.95, 1.05, 0.12, 40]} />
                    <meshStandardMaterial color="#6b5236" roughness={0.85} />
                </mesh>
                <mesh position={[0, 0.005, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                    <ringGeometry args={[0.8, 0.92, 40]} />
                    <meshBasicMaterial color={accent} />
                </mesh>
            </Canvas>
        </div>
    );
}

/** Stat bars, each scaled between the weakest and strongest class so differences are easy to see. */
function StatBars({ classId }: { classId: HeroClassId }) {
    const cls = HERO_CLASSES[classId];
    const stats: [string, (c: typeof cls) => number][] = [
        ['Health', (c) => c.baseHp],
        ['Power', (c) => c.damageMult],
        ['Speed', (c) => c.speedMult],
        ['Attack rate', (c) => c.attackSpeedMult],
        ['Toughness', (c) => c.defenseBonus],
        ['Crit chance', (c) => c.critChance],
    ];
    return (
        <div className="grid grid-cols-[auto_1fr] items-center gap-x-2 gap-y-1">
            {stats.map(([label, get]) => {
                const values = HERO_CLASS_LIST.map(get);
                const lo = Math.min(...values);
                const hi = Math.max(...values);
                const k = hi > lo ? (get(cls) - lo) / (hi - lo) : 1;
                return (
                    <React.Fragment key={label}>
                        <span className="text-[10px] uppercase tracking-wider font-bold text-amber-200/80">{label}</span>
                        <span className="h-1.5 rounded-full bg-stone-800 overflow-hidden">
                            <span className="block h-full rounded-full" style={{ width: `${25 + k * 75}%`, background: cls.accentColor }} />
                        </span>
                    </React.Fragment>
                );
            })}
        </div>
    );
}

function WeaponChip({ id, hand }: { id: WeaponId; hand: string }) {
    const w = WEAPONS[id];
    const Icon = WEAPON_ICONS[id] ?? FallbackIcon;
    return (
        <div className="flex items-center gap-1.5 min-w-0 px-2 py-1 rounded bg-black/40 border border-amber-500/25">
            <Icon size={14} className="shrink-0" style={{ color: w.color }} />
            <span className="min-w-0">
                <span className="block text-[9px] uppercase tracking-wider text-amber-200/70 leading-none">{hand}</span>
                <span className="block text-[11px] font-bold text-amber-50 truncate">{w.name}</span>
            </span>
        </div>
    );
}

export interface ClassPreviewProps {
    classId: HeroClassId;
    leftWeapon: WeaponId;
    rightWeapon: WeaponId;
    compact?: boolean;
}

/** The full preview: hero, story, stats, passive and special, starting weapons. */
export function ClassPreview({ classId, leftWeapon, rightWeapon, compact }: ClassPreviewProps) {
    const cls = HERO_CLASSES[classId];
    const moves = (
        <div className="flex flex-col gap-1.5 text-[11px] leading-snug text-amber-50/90">
            <div>
                <span className="font-bold" style={{ color: cls.accentColor }}>Passive · {cls.passiveName}:</span> {cls.passiveDesc}
            </div>
            <div>
                <span className="font-bold text-amber-300">Special · {cls.specialName}:</span> {cls.specialDesc}
            </div>
        </div>
    );
    const weapons = (
        <div className="grid grid-cols-2 gap-1.5">
            <WeaponChip id={leftWeapon} hand="Left hand" />
            <WeaponChip id={rightWeapon} hand="Right hand" />
        </div>
    );

    if (compact) {
        return (
            <div className="w-full flex flex-col gap-2 p-2 rounded-lg bg-black/35 border border-amber-500/25">
                <div className="flex gap-2.5 items-stretch">
                    <PreviewStage classId={classId} leftWeapon={leftWeapon} rightWeapon={rightWeapon} className="w-[120px] h-[150px] shrink-0 [@media(max-height:450px)]:hidden" />
                    <div className="flex-1 min-w-0 flex flex-col gap-1.5">
                        <div>
                            <div className="ew-title text-xl leading-tight">{cls.name}</div>
                            <div className="text-[11px] italic text-amber-100/80 leading-snug">{cls.tagline}</div>
                        </div>
                        <StatBars classId={classId} />
                    </div>
                </div>
                {moves}
                <details className="text-[11px] text-amber-100/80 leading-snug">
                    <summary className="cursor-pointer font-bold text-amber-200">Backstory</summary>
                    <p className="mt-1">{CLASS_LORE[classId]}</p>
                </details>
            </div>
        );
    }

    return (
        <div className="ew-panel w-[340px] max-h-[calc(100dvh-24px)] flex flex-col ew-rise">
            <div className="relative overflow-y-auto overscroll-contain flex flex-col gap-3 px-4 pt-4 pb-4">
                <PreviewStage classId={classId} leftWeapon={leftWeapon} rightWeapon={rightWeapon} className="w-full h-[250px]" />
                <div className="text-center">
                    <div className="ew-title text-3xl leading-tight">{cls.name}</div>
                    <div className="text-xs italic text-amber-100/85">{cls.tagline}</div>
                </div>
                <p className="text-[11px] leading-snug text-amber-100/85">{CLASS_LORE[classId]}</p>
                <StatBars classId={classId} />
                {moves}
                <div>
                    <div className="text-[10px] uppercase tracking-wider font-bold text-amber-200/80 mb-1">Starting weapons</div>
                    {weapons}
                </div>
            </div>
        </div>
    );
}
