/**
 * lucide-react icons for hero classes, weapons, armor, shop moves and
 * survivor level-up upgrades, so every menu row and card has a symbol.
 */

import {
  Axe,
  Bell,
  Bird,
  BowArrow,
  Bug,
  CircleDot,
  Clover,
  Crosshair,
  Crown,
  Drum,
  Flame,
  FlameKindling,
  Flower2,
  Footprints,
  Gavel,
  Guitar,
  Hammer,
  Hand,
  HandFist,
  Heart,
  HeartPulse,
  Magnet,
  Megaphone,
  Music,
  Music4,
  Shield,
  ShieldHalf,
  ShieldPlus,
  Slice,
  Snowflake,
  Sparkles,
  Spline,
  Sun,
  Sword,
  Swords,
  Target,
  Users,
  VenetianMask,
  Wand,
  WandSparkles,
  Wind,
  Zap,
} from 'lucide-react';

type LucideIcon = typeof Axe;

export const CLASS_ICONS: Record<string, {icon: LucideIcon; color: string}> = {
  barbarian: {icon: Axe, color: '#f87171'},
  wizard: {icon: WandSparkles, color: '#c084fc'},
  bard: {icon: Guitar, color: '#f9a8d4'},
  paladin: {icon: ShieldHalf, color: '#fcd34d'},
  rogue: {icon: VenetianMask, color: '#94a3b8'},
  monk: {icon: HandFist, color: '#fdba74'},
};

export const WEAPON_ICONS: Record<string, LucideIcon> = {
  battle_axe: Axe,
  magic_staff: Wand,
  flintlock: Crosshair,
  battle_lute: Music,
  twin_dagger: Swords,
  sun_mace: Sun,
  chi_glove: HandFist,
  duck_wand: Bird,
  dragon_handcannon: Flame,
  greatsword: Sword,
  throwing_axe: Axe,
  tambourine: Drum,
  sun_shield: Shield,
  hand_crossbow: BowArrow,
  chi_ring: CircleDot,
  quake_maul: Hammer,
  twin_hatchet: Axe,
  war_horn: Megaphone,
  spellblade: Sword,
  frost_wand: Snowflake,
  comet_staff: Flame,
  rattle_drum: Drum,
  pan_pipes: Music4,
  heart_harp: Heart,
  dawn_lance: Swords,
  judgement_hammer: Gavel,
  sanctus_bell: Bell,
  quick_rapier: Sword,
  knife_fan: Slice,
  blowgun: Target,
  bo_staff: Wind,
  rope_dart: Spline,
  lotus_palm: Flower2,
};





/** Class gear icons by slot (classGear.ts). */
export const ARMOR_ICONS: Record<string, LucideIcon> = {
  head: Crown,
  body: ShieldPlus,
  legs: Shield,
  feet: Footprints,
};


export const MOVE_ICONS: Record<string, LucideIcon> = {
  bees_everywhere: Bug,
  hyper_wrath: Zap,
  squire_upgrade: Users,
};

/** Survivor level-up upgrades from survivorUpgrades.ts. */
export const UPGRADE_ICONS: Record<string, LucideIcon> = {
  sharp: Sword,
  quick: Hand,
  fleet: Wind,
  lucky: Clover,
  regen: HeartPulse,
  wrath: FlameKindling,
  bees: Bug,
  hide: ShieldPlus,
  magnet: Magnet,
};

export const FallbackIcon = Sparkles;