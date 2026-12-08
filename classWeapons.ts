/**
 * The armory's class weapons: three for each class, bought between stages.
 * Each plays differently from the class's two starters (reach, arc, fans,
 * pierce, bursts, healing) rather than only hitting harder. constants.ts adds
 * them to WEAPONS, weaponShots.ts reads their shot shapes, and the Weapons tab
 * in components/ShopScreen.tsx lists a class's starters plus CLASS_SHOP_WEAPONS.
 */

import {type ShotStyle} from './weaponShots';
import {type HeroClassId, type WeaponDef} from './types';

export type ClassWeaponId =
  | 'quake_maul'
  | 'twin_hatchet'
  | 'war_horn'
  | 'spellblade'
  | 'frost_wand'
  | 'comet_staff'
  | 'rattle_drum'
  | 'pan_pipes'
  | 'heart_harp'
  | 'dawn_lance'
  | 'judgement_hammer'
  | 'sanctus_bell'
  | 'quick_rapier'
  | 'knife_fan'
  | 'blowgun'
  | 'bo_staff'
  | 'rope_dart'
  | 'lotus_palm';

type ClassWeaponDef = Omit<WeaponDef, 'id'> & {id: ClassWeaponId};

const def = (
  id: ClassWeaponId,
  name: string,
  shortName: string,
  kind: WeaponDef['kind'],
  [damage, cooldown, range, projectileSpeed, knockback]: [number, number, number, number, number],
  color: string,
  accentColor: string,
  cost: number,
  desc: string,
  beeChance = 0,
): ClassWeaponDef => ({id, name, shortName, kind, damage, cooldown, range, projectileSpeed, knockback, color, accentColor, beeChance, cost, desc});

/** Stats are [damage, cooldown, range, projectile speed, knockback]. */
export const CLASS_WEAPONS: Record<ClassWeaponId, ClassWeaponDef> = {
  // Barbarian: slow, heavy, all around; a pair of thrown hatchets; a horn blast that builds wrath fast.
  quake_maul: def('quake_maul', 'Quake Maul', 'Maul', 'melee', [28, 1.0, 3.3, 0, 10], '#57534e', '#f59e0b', 180, 'Barbarian: a slow stone maul that slams the ground all around you. Huge pushback.'),
  twin_hatchet: def('twin_hatchet', 'Twin Hatchets', 'Hatchets', 'ranged', [11, 0.7, 11, 18, 5], '#cbd5e1', '#fca5a5', 150, 'Barbarian: hurls two spinning hatchets at once. Shorter reach than the tomahawk.'),
  war_horn: def('war_horn', 'Warcry Horn', 'Horn', 'magic', [6, 1.0, 7, 14, 9], '#f5e6c8', '#fb923c', 140, 'Barbarian: a booming blast that rolls through the crowd in front of you. Every hit stokes your wrath.'),
  // Wizard: a close-range blade, a slow piercing frost orb, a slow bursting comet.
  spellblade: def('spellblade', 'Runic Spellblade', 'Spellblade', 'melee', [14, 0.55, 3.2, 0, 4], '#4c1d95', '#c084fc', 160, 'Wizard: a glowing rune sword for foes who get too close.'),
  frost_wand: def('frost_wand', 'Frostbite Wand', 'Frost', 'magic', [18, 0.9, 15, 11, 1.5], '#e0f2fe', '#a5f3fc', 150, 'Wizard: a slow, wide frost orb that drifts through three foes.'),
  comet_staff: def('comet_staff', 'Comet Staff', 'Comet', 'magic', [27, 1.5, 16, 12, 7], '#7c2d12', '#f97316', 210, 'Wizard: calls down a slow comet that bursts in flames. Sometimes bees!', 0.3),
  // Bard: a rattle drum swung all around, fast piercing pipe notes, a harp whose chords heal you and Sir Bumbles.
  rattle_drum: def('rattle_drum', 'Thunder Rattle-Drum', 'Drum', 'melee', [14, 0.6, 3.4, 0, 7.5], '#be185d', '#fde68a', 140, 'Bard: twirl a rattle drum that bonks everything around you.'),
  pan_pipes: def('pan_pipes', 'Piper\'s Pan Pipes', 'Pipes', 'ranged', [7, 0.32, 16, 24, 1.2], '#a16207', '#86efac', 160, 'Bard: a quick trill of little notes that slip through foes. Light hits.'),
  heart_harp: def('heart_harp', 'Heartstring Harp', 'Harp', 'magic', [9, 0.7, 12, 15, 2], '#f9a8d4', '#f472b6', 190, 'Bard: two notes per strum, and each strum heals you and Sir Bumbles a little.'),
  // Paladin: a long narrow thrust, a thrown hammer that bursts, a bell that rings all around and heals.
  dawn_lance: def('dawn_lance', 'Dawn Lance', 'Lance', 'melee', [21, 0.82, 4.4, 0, 8], '#e5e7eb', '#fde047', 170, 'Paladin: a long lance thrust. Great reach, but only straight ahead.'),
  judgement_hammer: def('judgement_hammer', 'Judgement Hammer', 'Hammer', 'ranged', [22, 1.05, 13, 14, 8], '#1d4ed8', '#fde047', 200, 'Paladin: hurls a golden hammer that bursts in holy light.'),
  sanctus_bell: def('sanctus_bell', 'Sanctus Bell', 'Bell', 'magic', [8, 0.95, 6.5, 12, 5], '#d9a53a', '#fef9c3', 150, 'Paladin: each ring sends light out all around you and mends a little health.'),
  // Rogue: a fast narrow rapier, a fan of three knives, a long-range dart.
  quick_rapier: def('quick_rapier', 'Quickfang Rapier', 'Rapier', 'melee', [9, 0.27, 3.1, 0, 1.6], '#cbd5e1', '#34d399', 170, 'Rogue: lightning-fast lunges, but only at what is right in front of you.'),
  knife_fan: def('knife_fan', 'Fan of Knives', 'Knives', 'ranged', [6, 0.55, 12, 26, 2], '#94a3b8', '#e2e8f0', 150, 'Rogue: flicks three knives in a spread. Best up close.'),
  blowgun: def('blowgun', 'Sleepy Blowgun', 'Blowgun', 'ranged', [25, 1.0, 23, 36, 1], '#3f6212', '#bef264', 160, 'Rogue: one slow, sure dart from very far away. Lovely with a lucky crit.'),
  // Monk: a staff spun all around, a long piercing rope dart, a slow wave that pushes the crowd back.
  bo_staff: def('bo_staff', 'Whirlwind Bo', 'Bo', 'melee', [16, 0.62, 3.9, 0, 7], '#92400e', '#fdba74', 160, 'Monk: spins a long staff all around you.'),
  rope_dart: def('rope_dart', 'Rope Dart', 'Rope Dart', 'ranged', [14, 0.62, 16, 28, 3], '#7c2d12', '#fca5a5', 150, 'Monk: a thin dart on a rope that zips through three foes in a line.'),
  lotus_palm: def('lotus_palm', 'Lotus Palm', 'Lotus', 'magic', [13, 0.9, 10, 10, 11], '#fbcfe8', '#fde047', 170, 'Monk: pushes out a slow, wide wave of chi that shoves the crowd back.'),
};

/** How each class weapon's shots look and behave (see ShotStyle). */
export const CLASS_WEAPON_SHOTS: Record<ClassWeaponId, Partial<ShotStyle>> = {
  quake_maul: {arc: -1.01, sound: 'punch', shake: 0.14},
  twin_hatchet: {radius: 0.46, scale: 0.32, count: 2, spread: 0.12, sound: 'clash'},
  war_horn: {radius: 0.55, scale: 0.4, count: 5, spread: 0.24, pierce: true, pierceFoes: 2, sound: 'gun', shake: 0.06},
  spellblade: {sound: 'magic'},
  frost_wand: {radius: 0.62, scale: 0.46, pierce: true, pierceFoes: 2},
  comet_staff: {radius: 0.6, scale: 0.5, explosive: true, sound: 'gun', shake: 0.1},
  rattle_drum: {arc: -1.01, sound: 'punch'},
  pan_pipes: {radius: 0.3, scale: 0.18, pierce: true, sound: 'pop'},
  heart_harp: {radius: 0.42, scale: 0.3, count: 2, spread: 0.1, heal: 1},
  dawn_lance: {arc: 0.75},
  judgement_hammer: {radius: 0.5, scale: 0.4, explosive: true, sound: 'shield', shake: 0.1},
  sanctus_bell: {radius: 0.5, scale: 0.34, count: 8, spread: Math.PI / 4, pierce: true, pierceFoes: 1, sound: 'shield', heal: 1.5},
  quick_rapier: {arc: 0.6},
  knife_fan: {radius: 0.34, scale: 0.2, count: 3, spread: 0.16, sound: 'click'},
  blowgun: {radius: 0.3, scale: 0.18, sound: 'pop'},
  bo_staff: {arc: -1.01, sound: 'punch'},
  rope_dart: {radius: 0.3, scale: 0.22, pierce: true, sound: 'click'},
  lotus_palm: {radius: 1.0, scale: 0.7, pierce: true, pierceFoes: 4},
};

/** The weapons each class can buy in the armory, after its two starters. The old shop weapons go to the class they fit. */
export const CLASS_SHOP_WEAPONS: Record<HeroClassId, readonly (ClassWeaponId | 'duck_wand' | 'greatsword' | 'dragon_handcannon')[]> = {
  barbarian: ['quake_maul', 'twin_hatchet', 'war_horn', 'greatsword'],
  wizard: ['spellblade', 'frost_wand', 'comet_staff', 'duck_wand'],
  bard: ['rattle_drum', 'pan_pipes', 'heart_harp', 'dragon_handcannon'],
  paladin: ['dawn_lance', 'judgement_hammer', 'sanctus_bell'],
  rogue: ['quick_rapier', 'knife_fan', 'blowgun'],
  monk: ['bo_staff', 'rope_dart', 'lotus_palm'],
};
