/**
 * Rival champions on the shared hero rig: each one starts from its class's
 * parts, swaps the class palette for its own, drops a few class pieces and
 * adds a signature accessory or two. The looks themselves are in
 * heroRivalLooks.ts (Grog, Aurelia, Zane) and heroRivalGunners.ts (Pip, Vex).
 */

import {type HeroBone, type HeroParts} from './heroParts';
import {pipLook, vexLook} from './heroRivalGunners';
import {aureliaLook, grogLook, type RivalLook, zaneLook} from './heroRivalLooks';
import {type HeroClassId} from './types';

export type RivalId = 'grog' | 'pip' | 'aurelia' | 'vex' | 'zane';

const LOOKS: Record<RivalId, () => RivalLook> = {grog: grogLook, pip: pipLook, aurelia: aureliaLook, vex: vexLook, zane: zaneLook};

/** Colour of the aura ring under each rival. */
const ACCENTS: Record<RivalId, string> = {grog: '#65a30d', pip: '#fbbf24', aurelia: '#facc15', vex: '#22c55e', zane: '#84cc16'};

const BY_CLASS: Partial<Record<HeroClassId, RivalId>> = {barbarian: 'grog', bard: 'pip', paladin: 'aurelia', wizard: 'vex', rogue: 'zane'};

/** Which rival look to use for a champion's name, falling back to the one built on its class. */
export function rivalFor(name: string | undefined, classId: HeroClassId): RivalId | null {
  if (!name) return null;
  const n = name.toLowerCase();
  for (const id of Object.keys(LOOKS) as RivalId[]) if (n.includes(id)) return id;
  return BY_CLASS[classId] ?? null;
}

/** The class parts dressed as the rival (unchanged for null). */
export function applyRival(id: RivalId | null, parts: HeroParts): HeroParts {
  if (!id) return parts;
  const look = LOOKS[id]();
  const out = {} as HeroParts;
  for (const bone of Object.keys(parts) as HeroBone[]) {
    const kept = parts[bone].filter((p) => !look.drop?.(p, bone));
    out[bone] = kept.map((p) => {
      const c = look.recolor[p.color];
      if (!c) return p;
      return typeof c === 'string' ? {...p, color: c} : {...p, color: c[0], mat: c[1]};
    });
    out[bone].push(...(look.add[bone] ?? []));
  }
  return out;
}

export function rivalAccent(id: RivalId): string {
  return ACCENTS[id];
}
