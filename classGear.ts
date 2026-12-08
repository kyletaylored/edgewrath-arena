/**
 * Class gear: four pieces for each hero (head, body, legs and feet), sold in
 * the armory's Gear tab and drawn on the hero in the class's own bold colours
 * (heroGear.ts). Each set leans on its class's weak side: speed for the
 * Barbarian and Paladin, toughness for the Wizard and Rogue, power for the Bard.
 */

import {type HeroClassId} from './types';

export type GearSlot = 'head' | 'body' | 'legs' | 'feet';

export const GEAR_SLOTS: readonly GearSlot[] = ['head', 'body', 'legs', 'feet'];

export const SLOT_LABELS: Record<GearSlot, string> = {head: 'Head', body: 'Body', legs: 'Legs', feet: 'Feet'};

export type GearId =
  | 'barb_rage_bucket'
  | 'barb_champ_singlet'
  | 'barb_stomp_kilt'
  | 'barb_hotrod_boots'
  | 'wiz_planet_hat'
  | 'wiz_puffer_robe'
  | 'wiz_galaxy_tails'
  | 'wiz_comet_slippers'
  | 'bard_glam_mohawk'
  | 'bard_sequin_jacket'
  | 'bard_bell_bottoms'
  | 'bard_disco_platforms'
  | 'pal_halo_crown'
  | 'pal_parade_cape'
  | 'pal_parade_skirt'
  | 'pal_winged_sabatons'
  | 'rogue_frog_hood'
  | 'rogue_bush_cloak'
  | 'rogue_cargo_pants'
  | 'rogue_sneaky_sneakers'
  | 'monk_sunrise_band'
  | 'monk_tangerine_gi'
  | 'monk_pumpkin_pants'
  | 'monk_cloud_sandals';

export interface GearDef {
  id: GearId;
  classId: HeroClassId;
  slot: GearSlot;
  name: string;
  cost: number;
  hpBonus: number;
  defenseBonus: number;
  speedBonus: number;
  damageBonus: number;
  specialRechargeBonus: number;
  /** At most one small perk per piece: health back per second, bee chance, crit chance, attack speed or pickup radius. */
  regen?: number;
  beeChance?: number;
  critBonus?: number;
  attackSpeedBonus?: number;
  magnetBonus?: number;
  desc: string;
}

type Stats = Omit<GearDef, 'id' | 'classId' | 'slot' | 'name' | 'cost' | 'desc'>;
const piece = (id: GearId, classId: HeroClassId, slot: GearSlot, name: string, cost: number, desc: string, s: Partial<Stats>): GearDef => ({
  id,
  classId,
  slot,
  name,
  cost,
  hpBonus: 0,
  defenseBonus: 0,
  speedBonus: 0,
  damageBonus: 0,
  specialRechargeBonus: 0,
  ...s,
  desc,
});

export const GEAR_LIST: readonly GearDef[] = [
  // Barbarian: big and strong already, so the set adds pace and swing speed.
  piece('barb_rage_bucket', 'barbarian', 'head', 'Big Red Rage Bucket', 140, 'A red bucket with golden horns. +12% dmg & +25% faster special.', {hpBonus: 10, damageBonus: 0.12, specialRechargeBonus: 0.25}),
  piece('barb_champ_singlet', 'barbarian', 'body', "Champion's Crimson Singlet", 165, 'Spiked gold pads & a title belt! +35 HP, +8% armor, +12% attack speed.', {hpBonus: 35, defenseBonus: 0.08, attackSpeedBonus: 0.12}),
  piece('barb_stomp_kilt', 'barbarian', 'legs', 'Tartan Kilt of Stomping', 120, 'Breezy and bold. +25 HP, +6% armor & +6% move speed.', {hpBonus: 25, defenseBonus: 0.06, speedBonus: 0.06}),
  piece('barb_hotrod_boots', 'barbarian', 'feet', 'Hot Rod Stompers', 100, 'Painted flames go faster! +12% move speed & +5% dmg.', {speedBonus: 0.12, damageBonus: 0.05}),
  // Wizard: hits hard but folds fast, so the set is mostly padding.
  piece('wiz_planet_hat', 'wizard', 'head', 'Hat of Tiny Planets', 145, 'Three moons on a ring! +12% dmg, +20% faster special & more bees.', {damageBonus: 0.12, specialRechargeBonus: 0.2, beeChance: 0.15}),
  piece('wiz_puffer_robe', 'wizard', 'body', 'Puffy Purple Parka', 170, 'Quilted for spell safety. +45 HP, +12% armor & slow HP regen.', {hpBonus: 45, defenseBonus: 0.12, regen: 1.2}),
  piece('wiz_galaxy_tails', 'wizard', 'legs', 'Galaxy Coat-Tails', 115, 'Twinkly stars on the hem. +30 HP, +6% armor & +5% move speed.', {hpBonus: 30, defenseBonus: 0.06, speedBonus: 0.05}),
  piece('wiz_comet_slippers', 'wizard', 'feet', 'Comet Slippers', 100, 'Curly toes leave a sparkle trail. +10% move speed & +10% faster special.', {speedBonus: 0.1, specialRechargeBonus: 0.1}),
  // Bard: quick and lucky but light on power, so the set adds damage.
  piece('bard_glam_mohawk', 'bard', 'head', 'Glam Rock Mohawk', 140, 'Hot pink spikes & star shades. +12% dmg, +20% faster special, +5% crit.', {damageBonus: 0.12, specialRechargeBonus: 0.2, critBonus: 0.05}),
  piece('bard_sequin_jacket', 'bard', 'body', 'Sequin Showstopper Jacket', 160, 'Blinding gold sequins! +30 HP, +6% armor & +12% dmg.', {hpBonus: 30, defenseBonus: 0.06, damageBonus: 0.12}),
  piece('bard_bell_bottoms', 'bard', 'legs', 'Bell-Bottom Bonanza', 115, 'Flares with gold stars. +20 HP, +6% move speed & +8% dmg.', {hpBonus: 20, speedBonus: 0.06, damageBonus: 0.08}),
  piece('bard_disco_platforms', 'bard', 'feet', 'Disco Platform Boots', 110, 'Taller means louder. +5% move speed, +5% dmg & +8% attack speed.', {speedBonus: 0.05, damageBonus: 0.05, attackSpeedBonus: 0.08}),
  // Paladin: the toughest and slowest, so the set adds pace and punch.
  piece('pal_halo_crown', 'paladin', 'head', 'Sunburst Halo Crown', 145, 'A crown with its own halo. +12% dmg & +25% faster special.', {hpBonus: 10, damageBonus: 0.12, specialRechargeBonus: 0.25}),
  piece('pal_parade_cape', 'paladin', 'body', 'Gilded Parade Cape', 160, 'Gold plate & a royal blue cape. +30 HP, +5% armor & +10% dmg.', {hpBonus: 30, defenseBonus: 0.05, damageBonus: 0.1}),
  piece('pal_parade_skirt', 'paladin', 'legs', 'Pleated Parade Skirt', 115, 'Golden plates that swish. +20 HP, +8% move speed & +4% dmg.', {hpBonus: 20, speedBonus: 0.08, damageBonus: 0.04}),
  piece('pal_winged_sabatons', 'paladin', 'feet', 'Winged Sabatons', 105, 'Little blue wings on golden boots. +14% move speed & +5% dmg.', {speedBonus: 0.14, damageBonus: 0.05}),
  // Rogue: fast and critical but fragile, so the set adds health and armor.
  piece('rogue_frog_hood', 'rogue', 'head', 'Frog Prince Hood', 135, 'Big eyes, tiny crown. +15 HP, +6% armor & +20% faster special.', {hpBonus: 15, defenseBonus: 0.06, specialRechargeBonus: 0.2}),
  piece('rogue_bush_cloak', 'rogue', 'body', 'Leafy Bush Cloak', 165, "Nobody suspects a bush. +40 HP, +10% armor & slow HP regen.", {hpBonus: 40, defenseBonus: 0.1, regen: 1.0}),
  piece('rogue_cargo_pants', 'rogue', 'legs', 'Cargo Pants of Many Pockets', 115, 'Room for every coin. +25 HP, +6% armor & +30% pickup radius.', {hpBonus: 25, defenseBonus: 0.06, magnetBonus: 0.3}),
  piece('rogue_sneaky_sneakers', 'rogue', 'feet', 'Sneaky Sneakers', 100, 'Neon green and totally silent. +6% move speed & +10% dmg.', {speedBonus: 0.06, damageBonus: 0.1}),
  // Monk: an even all-rounder, so the set spreads health, power and recharge.
  piece('monk_sunrise_band', 'monk', 'head', 'Sunrise Headband', 140, 'A glowing sun gem & long tails. +12% dmg & +25% faster special.', {hpBonus: 10, damageBonus: 0.12, specialRechargeBonus: 0.25}),
  piece('monk_tangerine_gi', 'monk', 'body', 'Tangerine Gi of Calm', 165, 'Orange gi & golden prayer beads. +40 HP, +8% armor & slow HP regen.', {hpBonus: 40, defenseBonus: 0.08, regen: 1.0}),
  piece('monk_pumpkin_pants', 'monk', 'legs', 'Pumpkin Pants', 120, 'Extremely baggy. +25 HP, +6% armor & +6% dmg.', {hpBonus: 25, defenseBonus: 0.06, damageBonus: 0.06}),
  piece('monk_cloud_sandals', 'monk', 'feet', 'Cloud-Step Sandals', 100, 'Walk on little glowing clouds. +10% move speed & +10% faster special.', {speedBonus: 0.1, specialRechargeBonus: 0.1}),
];

export const GEAR = Object.fromEntries(GEAR_LIST.map((g) => [g.id, g])) as Record<GearId, GearDef>;

/** A class's four pieces, in slot order. */
export function gearForClass(classId: HeroClassId): GearDef[] {
  return GEAR_SLOTS.map((slot) => GEAR_LIST.find((g) => g.classId === classId && g.slot === slot)!);
}

/** Which slots the class has gear in, from the owned piece ids (another class's pieces don't show). */
export function gearSlots(classId: HeroClassId, owned: readonly string[]): Record<GearSlot, boolean> {
  const worn = {head: false, body: false, legs: false, feet: false};
  for (const id of owned) {
    const g = GEAR[id as GearId];
    if (g && g.classId === classId) worn[g.slot] = true;
  }
  return worn;
}
