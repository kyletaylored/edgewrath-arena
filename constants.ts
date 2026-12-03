import {
    type ArmorDef,
    type ArmorId,
    type HeroClassDef,
    type HeroClassId,
    type StageDef,
    type UpgradeDef,
    type UpgradeId,
    type WeaponDef,
    type WeaponId,
} from './types';
import { type MusicTrack } from './utils/helper';

/** Visual theme palette & typography for EdgeWrath Arena. */
export const THEME = {
    fontDisplay: "'Cinzel', 'Georgia', serif",
    fontBody: "'Fredoka', 'Trebuchet MS', sans-serif",
    bgDark: '#1c1410',
    panelBg: '#241a15',
    panelBorder: '#d99b38',
    gold: '#fbbf24',
    crimson: '#ef4444',
    arcane: '#a855f7',
    emerald: '#22c55e',
    sandstone: '#d8b480',
    denim: '#3b6ea5',
} as const;

/** Game configuration schema. */
export const CONFIG = {
    // --- Game ---
    title: {
        value: 'EdgeWrath Arena',
        type: 'string',
        label: 'Game Title',
        group: 'GAME',
    },
    baseCanvasWidth: {
        value: 1280,
        type: 'number',
        label: 'Base Canvas Width',
        group: 'GAME',
    },
    baseCanvasHeight: {
        value: 720,
        type: 'number',
        label: 'Base Canvas Height',
        group: 'GAME',
    },

    // --- Rules & Combat Tuning ---
    playerBaseHealth: {
        value: 135,
        type: 'number',
        label: 'Hero Base Health',
        group: 'Rules',
        min: 80,
        max: 260,
        step: 10,
    },
    playerMoveSpeed: {
        value: 5.8,
        type: 'number',
        label: 'Hero Move Speed',
        group: 'Rules',
        min: 4.0,
        max: 10.5,
        step: 0.4,
    },
    enemyDamageScale: {
        value: 1.15,
        type: 'number',
        label: 'Enemy Damage Scale',
        group: 'Rules',
        min: 0.5,
        max: 2.0,
        step: 0.1,
    },
    goldMultiplier: {
        value: 1.0,
        type: 'number',
        label: 'Gold Reward Multiplier',
        group: 'Rules',
        min: 0.5,
        max: 3.0,
        step: 0.25,
    },
    beeChaosChance: {
        value: 0.45,
        type: 'number',
        label: 'Fireball-to-Bees Chance',
        group: 'Rules',
        min: 0.1,
        max: 1.0,
        step: 0.05,
    },
    specialCooldownSec: {
        value: 8.5,
        type: 'number',
        label: 'Special Move Cooldown (s)',
        group: 'Rules',
        min: 4.0,
        max: 14.0,
        step: 0.5,
    },
    wrathDamageBonus: {
        value: 0.55,
        type: 'number',
        label: 'Max Wrath Damage Bonus',
        group: 'Rules',
        min: 0.2,
        max: 1.2,
        step: 0.05,
    },
    enableAllyCompanion: {
        value: true,
        type: 'boolean',
        label: 'AI Ally in Horde & Boss Stages',
        group: 'Rules',
    },

    // --- Camera ---
    fov: {
        value: 52,
        type: 'number',
        label: 'Field of View',
        group: 'Camera',
        min: 35,
        max: 90,
        step: 2,
    },
    cameraX: {
        value: 0,
        type: 'number',
        label: 'Camera X',
        group: 'Camera',
    },
    cameraY: {
        value: 12.6,
        type: 'number',
        label: 'Camera Y',
        group: 'Camera',
    },
    cameraZ: {
        value: 13.2,
        type: 'number',
        label: 'Camera Z',
        group: 'Camera',
    },

    // --- Visuals & Theme ---
    backgroundColor: {
        value: '#e3b886',
        type: 'color',
        label: 'Background Sky Color',
        group: 'THEME',
    },
    primaryColor: {
        value: '#fbbf24',
        type: 'color',
        label: 'Primary Gold Color',
        group: 'THEME',
    },
    fontFamily: {
        value: THEME.fontBody,
        type: 'string',
        label: 'Font Family',
        group: 'THEME',
    },
    ambientColor: {
        value: '#ffe7c4',
        type: 'color',
        label: 'Ambient Light Color',
        group: 'Visuals',
    },
    ambientIntensity: {
        value: 0.3,
        type: 'number',
        label: 'Ambient Intensity',
        group: 'Visuals',
        min: 1.5,
        max: 5,
        step: 0.1,
    },
    sunColor: {
        value: '#fff3d6',
        type: 'color',
        label: 'Sun Color',
        group: 'Visuals',
    },
    sunIntensity: {
        value: 2.4,
        type: 'number',
        label: 'Sun Intensity',
        group: 'Visuals',
        min: 2.0,
        max: 10,
        step: 0.2,
    },
    hemiSkyColor: {
        value: '#ffd8a8',
        type: 'color',
        label: 'Hemisphere Sky Color',
        group: 'Visuals',
    },
    hemiGroundColor: {
        value: '#7c5233',
        type: 'color',
        label: 'Hemisphere Ground Color',
        group: 'Visuals',
    },
    hemiIntensity: {
        value: 0.45,
        type: 'number',
        label: 'Hemisphere Intensity',
        group: 'Visuals',
        min: 0.5,
        max: 2.5,
        step: 0.1,
    },

    // --- Physics ---
    gravity: {
        value: -18,
        type: 'number',
        label: 'Gravity',
        group: 'Physics',
        min: -30,
        max: -5,
        step: 1,
    },
    arenaRadius: {
        value: 17.5,
        type: 'number',
        label: 'Arena Radius',
        group: 'Physics',
        min: 12,
        max: 26,
        step: 0.5,
    },

    // --- Controls ---
    touchDeadZone: {
        value: 0.14,
        type: 'number',
        label: 'Touch Stick Dead Zone',
        group: 'CONTROLS',
    },
    touchSteerExpo: {
        value: 1.5,
        type: 'number',
        label: 'Touch Stick Response Curve',
        group: 'CONTROLS',
    },
    stickRadiusPx: {
        value: 56,
        type: 'number',
        label: 'Touch Stick Travel Radius',
        group: 'CONTROLS',
    },
    moveSmoothRate: {
        value: 14,
        type: 'number',
        label: 'Movement Smoothing Rate',
        group: 'CONTROLS',
    },
    aimAssistDegrees: {
        value: 28,
        type: 'number',
        label: 'Aim Assist Cone (deg)',
        group: 'CONTROLS',
    },
    touchAimAssistDegrees: {
        value: 52,
        type: 'number',
        label: 'Touch Aim Assist Cone (deg)',
        group: 'CONTROLS',
    },

    // --- System ---
    targetFPS: {
        value: 60,
        type: 'number',
        label: 'Target FPS',
        group: 'SYSTEM',
    },
    stepMs: {
        value: 1000 / 60,
        type: 'number',
        label: 'Step MS',
        group: 'SYSTEM',
    },
    maxSubSteps: {
        value: 5,
        type: 'number',
        label: 'Max Sub Steps',
        group: 'SYSTEM',
    },

    // --- Audio ---
    defaultMusicVolume: {
        value: 0.2,
        type: 'number',
        label: 'Default Music Volume',
        group: 'AUDIO',
        min: 0,
        max: 1,
        step: 0.05,
    },
    defaultSfxVolume: {
        value: 0.65,
        type: 'number',
        label: 'Default SFX Volume',
        group: 'AUDIO',
        min: 0,
        max: 1,
        step: 0.05,
    },
    backgroundMusicUrl: {
        value:
            'https://storage.googleapis.com/assets-gen-playground/musiclibrary/heroes_journey.mp3',
        type: 'string',
        label: 'Background Music URL',
        group: 'AUDIO',
    },
    bossMusicUrl: {
        value:
            'https://storage.googleapis.com/assets-gen-playground/musiclibrary/titan_clash.mp3',
        type: 'string',
        label: 'Boss Music URL',
        group: 'AUDIO',
    },

    // --- Graphics ---
    defaultQuality: {
        value: 'Auto',
        type: 'select',
        label: 'Default Graphics Quality',
        group: 'GRAPHICS',
        options: ['Auto', 'Potato', 'Balanced', 'High'],
    },
};

// Merge customized config values if present (injected by Playground)
const { playgroundConfig } = globalThis as {
    playgroundConfig?: Record<string, unknown>;
};
if (playgroundConfig) {
    for (const [key, value] of Object.entries(playgroundConfig)) {
        if (key in CONFIG) {
            Object.assign(CONFIG[key as keyof typeof CONFIG], { value });
        }
    }
}

/** Type helper for reading values in game code. */
export type ConfigKey = keyof typeof CONFIG;

/**
 * Gets a configuration value by key.
 * @param key The configuration key.
 * @return The configuration value.
 */
export function getConfig<K extends ConfigKey>(
    key: K,
): (typeof CONFIG)[K]['value'] {
    return CONFIG[key].value;
}

export const PRESETS = {};

export const TOTAL_LEVELS = 10;

// ============================================================================
// 6 Playable Hero Classes
// ============================================================================

export const HERO_CLASSES: Record<HeroClassId, HeroClassDef> = {
    barbarian: {
        id: 'barbarian',
        name: 'Barbarian',
        tagline: 'Madder = Bigger & Stronger!',
        passiveName: 'EdgeWrath',
        passiveDesc: 'Hits & damage build Wrath, scaling size & damage up to +75%.',
        specialName: 'Rage Slam',
        specialDesc: 'Smashes ground for huge shockwave damage & knockback.',
        baseHp: 175,
        speedMult: 0.98,
        damageMult: 1.15,
        defenseBonus: 0.1,
        critChance: 0.15,
        attackSpeedMult: 0.95,
        defaultLeft: 'battle_axe',
        defaultRight: 'flintlock',
        skinColor: '#e8b48a',
        clothesColor: '#991b1b',
        pantsColor: '#451a03',
        accentColor: '#ef4444',
    },
    wizard: {
        id: 'wizard',
        name: 'Wizard',
        tagline: 'Staff, Pistol & Bee-Fireballs!',
        passiveName: 'Wild Bee-Magic',
        passiveDesc: 'Fireballs frequently morph into angry homing 3D bees!',
        specialName: 'Bee-Fireball Nova',
        specialDesc: 'Launches 6 fireballs that explode into swarming bees.',
        baseHp: 125,
        speedMult: 1.0,
        damageMult: 1.15,
        defenseBonus: 0.0,
        critChance: 0.18,
        attackSpeedMult: 1.05,
        defaultLeft: 'magic_staff',
        defaultRight: 'flintlock',
        skinColor: '#f5cfa8',
        clothesColor: '#4c1d95',
        pantsColor: '#1e1b4b',
        accentColor: '#c084fc',
    },
    bard: {
        id: 'bard',
        name: 'Bard',
        tagline: 'Shred Lutes & Buff Allies!',
        passiveName: 'Battle Encore',
        passiveDesc: 'Combos heal you & your AI ally while boosting tempo.',
        specialName: 'Sonic Encore',
        specialDesc: 'Blasts a golden chord ring that stuns foes & heals +28 HP.',
        baseHp: 140,
        speedMult: 1.08,
        damageMult: 1.0,
        defenseBonus: 0.05,
        critChance: 0.2,
        attackSpeedMult: 1.12,
        defaultLeft: 'battle_lute',
        defaultRight: 'flintlock',
        skinColor: '#f3c6a5',
        clothesColor: '#be185d',
        pantsColor: '#312e81',
        accentColor: '#f472b6',
    },
    paladin: {
        id: 'paladin',
        name: 'Paladin',
        tagline: 'Shiny Tank of Radiant Bonks!',
        passiveName: 'Aegis Faith',
        passiveDesc: 'Heavy golden armor cuts incoming damage by 25%.',
        specialName: 'Smite Shield',
        specialDesc: 'Grants 2.5s radiant shield & smites nearby foes.',
        baseHp: 185,
        speedMult: 0.94,
        damageMult: 1.05,
        defenseBonus: 0.25,
        critChance: 0.12,
        attackSpeedMult: 0.95,
        defaultLeft: 'sun_mace',
        defaultRight: 'magic_staff',
        skinColor: '#e5b893',
        clothesColor: '#1d4ed8',
        pantsColor: '#1e293b',
        accentColor: '#facc15',
    },
    rogue: {
        id: 'rogue',
        name: 'Rogue',
        tagline: 'Zoom Fast, Crit Hard!',
        passiveName: 'Quickstep Crit',
        passiveDesc: '+22% move speed and 35% double-damage critical strikes.',
        specialName: 'Shadow Blink',
        specialDesc: 'Dashes forward & fans out 5 piercing throwing blades.',
        baseHp: 130,
        speedMult: 1.22,
        damageMult: 1.05,
        defenseBonus: 0.05,
        critChance: 0.35,
        attackSpeedMult: 1.2,
        defaultLeft: 'twin_dagger',
        defaultRight: 'flintlock',
        skinColor: '#d9a47c',
        clothesColor: '#065f46',
        pantsColor: '#0f172a',
        accentColor: '#34d399',
    },
    monk: {
        id: 'monk',
        name: 'Monk',
        tagline: 'Turbo Chi Flurry & Knockback!',
        passiveName: 'Iron Chi Flow',
        passiveDesc: '+25% attack speed & heavy knockback punches.',
        specialName: 'Chi Hurricane',
        specialDesc: 'Unleashes a sweeping golden chi vortex blasting enemies away.',
        baseHp: 150,
        speedMult: 1.15,
        damageMult: 1.08,
        defenseBonus: 0.12,
        critChance: 0.22,
        attackSpeedMult: 1.25,
        defaultLeft: 'chi_glove',
        defaultRight: 'magic_staff',
        skinColor: '#e0ad82',
        clothesColor: '#ea580c',
        pantsColor: '#7c2d12',
        accentColor: '#fb923c',
    },
};

export const HERO_CLASS_LIST: readonly HeroClassDef[] = [
    HERO_CLASSES.barbarian,
    HERO_CLASSES.wizard,
    HERO_CLASSES.bard,
    HERO_CLASSES.paladin,
    HERO_CLASSES.rogue,
    HERO_CLASSES.monk,
];

// ============================================================================
// Dual-Hand Mix-and-Match Weapons (Hold ANYTHING in Left or Right Hand!)
// ============================================================================

export const WEAPONS: Record<WeaponId, WeaponDef> = {
    battle_axe: {
        id: 'battle_axe',
        name: 'Berserker Cleaver',
        shortName: 'Axe',
        kind: 'melee',
        damage: 16,
        cooldown: 0.68,
        range: 3.0,
        projectileSpeed: 0,
        knockback: 6.2,
        color: '#cbd5e1',
        accentColor: '#b91c1c',
        beeChance: 0,
        cost: 0,
        starter: true,
        desc: 'Heavy sweeping melee axe with chunky knockback.',
    },
    magic_staff: {
        id: 'magic_staff',
        name: 'Bee-Fireball Staff',
        shortName: 'Staff',
        kind: 'magic',
        damage: 14,
        cooldown: 0.74,
        range: 17,
        projectileSpeed: 14,
        knockback: 2.6,
        color: '#7c3aed',
        accentColor: '#f97316',
        beeChance: 0.45,
        cost: 0,
        starter: true,
        desc: 'Launches spicy fireballs that can turn into homing bees!',
    },
    flintlock: {
        id: 'flintlock',
        name: 'Boomstick Pistol',
        shortName: 'Pistol',
        kind: 'ranged',
        damage: 13,
        cooldown: 0.58,
        range: 18,
        projectileSpeed: 23,
        knockback: 3.2,
        color: '#78350f',
        accentColor: '#fbbf24',
        beeChance: 0,
        cost: 0,
        starter: true,
        desc: 'Snappy fantasy flintlock. Pairs hilariously with a wizard staff!',
    },
    battle_lute: {
        id: 'battle_lute',
        name: 'Shredder Lute',
        shortName: 'Lute',
        kind: 'magic',
        damage: 12,
        cooldown: 0.64,
        range: 14,
        projectileSpeed: 15,
        knockback: 3.6,
        color: '#d97706',
        accentColor: '#f472b6',
        beeChance: 0.15,
        cost: 0,
        starter: true,
        desc: 'Fires wide acoustic chord waves that rattle foes.',
    },
    twin_dagger: {
        id: 'twin_dagger',
        name: 'Sneaky Shiv',
        shortName: 'Dagger',
        kind: 'melee',
        damage: 11,
        cooldown: 0.42,
        range: 2.5,
        projectileSpeed: 0,
        knockback: 2.4,
        color: '#94a3b8',
        accentColor: '#10b981',
        beeChance: 0,
        cost: 0,
        starter: true,
        desc: 'Quick melee stabber with crisp follow-ups.',
    },
    sun_mace: {
        id: 'sun_mace',
        name: 'Bonk Mace of Justice',
        shortName: 'Mace',
        kind: 'melee',
        damage: 18,
        cooldown: 0.74,
        range: 2.9,
        projectileSpeed: 0,
        knockback: 6.8,
        color: '#facc15',
        accentColor: '#fef08a',
        beeChance: 0,
        cost: 0,
        starter: true,
        desc: 'Gleaming golden hammer that bonks enemies across the ring.',
    },
    chi_glove: {
        id: 'chi_glove',
        name: 'Chi Knuckles',
        shortName: 'Fists',
        kind: 'melee',
        damage: 12,
        cooldown: 0.45,
        range: 3.0,
        projectileSpeed: 0,
        knockback: 5.5,
        color: '#f97316',
        accentColor: '#fde047',
        beeChance: 0,
        cost: 0,
        starter: true,
        desc: 'Glowing martial punches with steady pushback.',
    },
    duck_wand: {
        id: 'duck_wand',
        name: 'Swarm Scepter of Bees',
        shortName: 'BeeWand',
        kind: 'magic',
        damage: 19,
        cooldown: 0.58,
        range: 19,
        projectileSpeed: 16,
        knockback: 3.0,
        color: '#facc15',
        accentColor: '#eab308',
        beeChance: 1.0,
        cost: 145,
        desc: '100% Bee-Fireballs! Every cast spawns angry buzzing bees.',
    },
    dragon_handcannon: {
        id: 'dragon_handcannon',
        name: 'Pocket Dragon Cannon',
        shortName: 'Cannon',
        kind: 'ranged',
        damage: 28,
        cooldown: 0.86,
        range: 20,
        projectileSpeed: 20,
        knockback: 8.5,
        color: '#334155',
        accentColor: '#ef4444',
        beeChance: 0.25,
        cost: 195,
        desc: 'One-handed hand-cannon firing explosive cannonballs!',
    },
    greatsword: {
        id: 'greatsword',
        name: 'Comically Large Blade',
        shortName: 'BigBlade',
        kind: 'melee',
        damage: 25,
        cooldown: 0.72,
        range: 3.9,
        projectileSpeed: 0,
        knockback: 8.2,
        color: '#e2e8f0',
        accentColor: '#38bdf8',
        beeChance: 0,
        cost: 165,
        desc: 'Absurdly huge sword swung effortlessly in ONE hand.',
    },
};

export const STARTER_WEAPON_IDS: readonly WeaponId[] = [
    'battle_axe',
    'magic_staff',
    'flintlock',
    'battle_lute',
    'twin_dagger',
    'sun_mace',
    'chi_glove',
];

export const SHOP_WEAPON_IDS: readonly WeaponId[] = [
    'duck_wand',
    'dragon_handcannon',
    'greatsword',
];

// ============================================================================
// Silly Armor (Visibly Rendered on Your 3D Hero!)
// ============================================================================

export const ARMORS: Record<ArmorId, ArmorDef> = {
    dad_jeans: {
        id: 'dad_jeans',
        name: 'Dad Jeans of Fortitude',
        cost: 115,
        hpBonus: 55,
        defenseBonus: 0.16,
        speedBonus: 0,
        damageBonus: 0,
        specialRechargeBonus: 0,
        desc: 'Stonewashed denim & brass belt! +55 Max HP & +16% armor.',
    },
    tinfoil_crown: {
        id: 'tinfoil_crown',
        name: 'Tin Foil Crown of Focus',
        cost: 135,
        hpBonus: 15,
        defenseBonus: 0.05,
        speedBonus: 0,
        damageBonus: 0.12,
        specialRechargeBonus: 0.28,
        desc: 'Blocks dragon mind-rays! +28% faster special & +12% dmg.',
    },
    socks_sandals: {
        id: 'socks_sandals',
        name: 'Socks & Sandals of Speed',
        cost: 95,
        hpBonus: 15,
        defenseBonus: 0,
        speedBonus: 0.2,
        damageBonus: 0.06,
        specialRechargeBonus: 0.1,
        desc: 'Peak dad footwear! +20% move speed & stylish white socks.',
    },
    arch_bathrobe: {
        id: 'arch_bathrobe',
        name: 'Cozy Bathrobe of Doom',
        cost: 180,
        hpBonus: 35,
        defenseBonus: 0.1,
        speedBonus: 0.05,
        damageBonus: 0.22,
        specialRechargeBonus: 0.15,
        desc: 'Fluffy arcane comfort! +22% ALL damage & gentle HP regen.',
    },
};

export const ARMOR_LIST: readonly ArmorDef[] = [
    ARMORS.dad_jeans,
    ARMORS.tinfoil_crown,
    ARMORS.socks_sandals,
    ARMORS.arch_bathrobe,
];

// ============================================================================
// Bonus Move Upgrades
// ============================================================================

export const UPGRADES: Record<UpgradeId, UpgradeDef> = {
    bees_everywhere: {
        id: 'bees_everywhere',
        name: 'Bees Everywhere! Tome',
        cost: 140,
        desc: 'Even pistol bullets & lutes have a 45% chance to morph into bees!',
    },
    hyper_wrath: {
        id: 'hyper_wrath',
        name: 'Hyper-EdgeWrath Move',
        cost: 165,
        desc: '+45% Special Move damage & 22% shorter cooldown.',
    },
    squire_upgrade: {
        id: 'squire_upgrade',
        name: 'Golden Squire Buddy',
        cost: 105,
        desc: 'Gives your AI Ally golden armor & +55% attack power!',
    },
};

export const UPGRADE_LIST: readonly UpgradeDef[] = [
    UPGRADES.bees_everywhere,
    UPGRADES.hyper_wrath,
    UPGRADES.squire_upgrade,
];

// ============================================================================
// 10 Escalating Arena Stages (Horde Team-Ups, 1v1 Duels, Giant Dragon Boss)
// ============================================================================

export const ARENA_STAGES: readonly StageDef[] = [
    {
        level: 1,
        name: 'Goblin & Bone Skirmish',
        subtitle: 'Team up with Sir Bumbles vs Skeletons & Goblins',
        mode: 'horde',
        hasAlly: true,
        rewardGold: 22,
        waves: [
            { skeletons: 3, goblins: 2, brutes: 0 },
            { skeletons: 3, goblins: 4, brutes: 0 },
        ],
    },
    {
        level: 2,
        name: '1v1 Duel: Sir Grog',
        subtitle: 'One-on-One Arena Clash vs Rival Barbarian',
        mode: 'duel',
        hasAlly: false,
        rewardGold: 28,
        waves: [
            {
                skeletons: 0,
                goblins: 0,
                brutes: 0,
                rival: {
                    name: 'Sir Grog the Grumpy',
                    classId: 'barbarian',
                    leftWeapon: 'battle_axe',
                    rightWeapon: 'sun_mace',
                    hp: 310,
                },
            },
        ],
    },
    {
        level: 3,
        name: 'Crypt Ambush',
        subtitle: 'Team up with Sir Bumbles vs Bone Guards & Bruiser',
        mode: 'horde',
        hasAlly: true,
        rewardGold: 32,
        waves: [
            { skeletons: 4, goblins: 3, brutes: 0 },
            { skeletons: 3, goblins: 4, brutes: 1 },
        ],
    },
    {
        level: 4,
        name: '1v1 Duel: Lute-Lord Pip',
        subtitle: 'One-on-One Showdown vs Rival Bard Gunslinger',
        mode: 'duel',
        hasAlly: false,
        rewardGold: 36,
        waves: [
            {
                skeletons: 0,
                goblins: 0,
                brutes: 0,
                rival: {
                    name: 'Lute-Lord Pip',
                    classId: 'bard',
                    leftWeapon: 'battle_lute',
                    rightWeapon: 'flintlock',
                    hp: 390,
                },
            },
        ],
    },
    {
        level: 5,
        name: 'Siege of the Bruisers',
        subtitle: '3-Wave Horde Survival with Sir Bumbles',
        mode: 'horde',
        hasAlly: true,
        rewardGold: 42,
        waves: [
            { skeletons: 3, goblins: 4, brutes: 1 },
            { skeletons: 4, goblins: 4, brutes: 1 },
            { skeletons: 3, goblins: 5, brutes: 2 },
        ],
    },
    {
        level: 6,
        name: '1v1 Duel: Dame Aurelia',
        subtitle: 'One-on-One Duel vs Armored Rival Paladin',
        mode: 'duel',
        hasAlly: false,
        rewardGold: 46,
        waves: [
            {
                skeletons: 0,
                goblins: 0,
                brutes: 0,
                rival: {
                    name: 'Dame Aurelia the Gleaming',
                    classId: 'paladin',
                    leftWeapon: 'sun_mace',
                    rightWeapon: 'magic_staff',
                    hp: 480,
                },
            },
        ],
    },
    {
        level: 7,
        name: 'Shadow & Bone Stampede',
        subtitle: 'Relentless 3-Wave Colosseum Swarm',
        mode: 'horde',
        hasAlly: true,
        rewardGold: 52,
        waves: [
            { skeletons: 5, goblins: 4, brutes: 1 },
            { skeletons: 4, goblins: 6, brutes: 2 },
            { skeletons: 5, goblins: 5, brutes: 2 },
        ],
    },
    {
        level: 8,
        name: '1v1 Duel: Arch-Vex',
        subtitle: 'One-on-One Showdown vs Staff-and-Pistol Wizard',
        mode: 'duel',
        hasAlly: false,
        rewardGold: 58,
        waves: [
            {
                skeletons: 0,
                goblins: 0,
                brutes: 0,
                rival: {
                    name: 'Arch-Vex the Gun-Mage',
                    classId: 'wizard',
                    leftWeapon: 'magic_staff',
                    rightWeapon: 'flintlock',
                    hp: 560,
                },
            },
        ],
    },
    {
        level: 9,
        name: "Champion's Gauntlet",
        subtitle: 'Survive Goblin Bruisers & Rival Shadow Rogue!',
        mode: 'horde',
        hasAlly: true,
        rewardGold: 66,
        waves: [
            { skeletons: 4, goblins: 5, brutes: 2 },
            {
                skeletons: 2,
                goblins: 3,
                brutes: 1,
                rival: {
                    name: 'Viper-Step Zane',
                    classId: 'rogue',
                    leftWeapon: 'twin_dagger',
                    rightWeapon: 'flintlock',
                    hp: 460,
                },
            },
        ],
    },
    {
        level: 10,
        name: 'Giant Ember Dragon',
        subtitle: 'Final Boss Raid with Sir Bumbles vs Ignis Rex!',
        mode: 'boss',
        hasAlly: true,
        rewardGold: 85,
        waves: [
            {
                skeletons: 2,
                goblins: 3,
                brutes: 1,
                boss: {
                    name: 'Ignis Rex, Giant Dragon',
                    hp: 960,
                },
            },
        ],
    },
];

/** Background music tracks available for the game to use. */
export const AVAILABLE_MUSIC_TRACKS: readonly MusicTrack[] = [
    {
        name: 'heroes_journey',
        url: 'https://storage.googleapis.com/assets-gen-playground/musiclibrary/heroes_journey.mp3',
        description:
            'Uplifting orchestral adventure with horns, flute and harp. Great for fantasy RPG battles.',
    },
    {
        name: 'titan_clash',
        url: 'https://storage.googleapis.com/assets-gen-playground/musiclibrary/titan_clash.mp3',
        description:
            'Epic orchestral battle music with war drums and brass for boss raids.',
    },
    {
        name: 'tavern_tales',
        url: 'https://storage.googleapis.com/assets-gen-playground/musiclibrary/tavern_tales.mp3',
        description: 'Lively medieval folk dance with lute and hurdy-gurdy.',
    },
];