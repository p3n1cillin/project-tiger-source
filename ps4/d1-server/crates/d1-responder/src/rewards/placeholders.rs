// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//! PLACEHOLDERS. Every value here stands in for a rule Bungie's servers held and nobody has
//! published: drop chances, decrypt upgrades, dismantle amounts, the Light spread, costs. Each one
//! NEEDS EVIDENCE (a live capture, a recording with counts, or the original server rules) before it
//! can be called 1:1. They are kept in this one file so that replacing them touches nothing else,
//! and each names its rule in [`super::RULES`].

use d1_loadout::model::Tier;

/// `light.spread`: how far above the basis a Rare or Legendary drop may land.
pub const SPREAD_ABOVE_BASIS: u32 = 4;

/// `light.slow_zone`: the width of the band below a cap where drops climb more slowly, and the
/// chance (per mille) that a drop in it goes above the basis. Patch 2.4.0 described this for
/// Legendary engrams between 350 and 365 ("about half the time"); applying it below every cap is
/// the placeholder.
pub const SLOW_ZONE: u32 = 15;
pub const SLOW_ZONE_UP_PER_MILLE: u32 = 500;

/// `engram.upgrade`: chance (per mille) that an engram decrypts one tier higher.
pub fn engram_upgrade_per_mille(_tier: Tier) -> u32 {
    0
}

/// `engram.uncommon_convert.amount`: materials per converted Uncommon engram.
pub const UNCOMMON_CONVERT_AMOUNT: u32 = 1;

/// `loot.drop_chance`: per-mille chance of an engram of each tier at the end of a completed
/// activity, rolled independently.
pub const ACTIVITY_ENGRAM_PER_MILLE: &[(Tier, u32)] = &[(Tier::Rare, 400), (Tier::Legendary, 100), (Tier::Exotic, 10)];

/// `loot.drop_chance` at level [`super::loot::LOW_LEVEL_MAX`] or below: per-mille chance of one
/// Uncommon engram. ⚠ STAND-IN, ours: the Rare chance above reused; the source of the level rule states no rates.
pub const LOW_LEVEL_ENGRAM_PER_MILLE: u32 = 400;

/// `loot.strike_engrams`: how many Rare items the end of a strike leaves, at least and at most, and how many Legendary engrams at
/// most, each of those at the chance above. The numbers are cryptarch-guide's for every strike playlist ("2-5 Rare Items",
/// "(Possible) 0-3 Legendary Engrams"). ⚠ That 2 to 5 are equally likely is ours.
pub const STRIKE_RARE_ENGRAMS: (u32, u32) = (2, 5);
pub const STRIKE_LEGENDARY_ENGRAMS: usize = 3;

/// `currency.dismantle.marks`: Legendary Marks for dismantling a Year 2/3 Legendary weapon, armour.
/// **Live, not a placeholder** any more: 3 for both, in the 5 November Tower capture's legendary
/// dismantles (`notes/d1-live-captures-patrol-tower-2026-11-06.md`, "Dismantle yields"); the same
/// amounts are `inventory_ops::PLACEHOLDER_YIELDS`' LIVE legendary rows.
pub const DISMANTLE_MARKS_WEAPON: u32 = 3;
pub const DISMANTLE_MARKS_ARMOR: u32 = 3;

/// `grid.xp_share`: per mille of the character's XP each equipped grid item gains.
pub const XP_SHARE_PER_MILLE: u32 = 1000;

/// `reputation.bonus`: how much more reputation a class item's Champion perk gives, and a reputation booster. ⚠ STAND-IN:
/// both texts say "increases" and no number; 10 is what a player remembers of the class items, and is reused for the boosters.
pub const REPUTATION_BONUS_PER_CENT: u32 = 10;

/// `radiant_light`: how much more experience a Guardian gains after the week's Nightfall. ⚠ STAND-IN: the perk's text says "increases" and
/// no number; 25 is Project Golden Age's, from play and the wiki.
pub const RADIANT_LIGHT_PER_CENT: u32 = 25;

/// `kill.xp`: the XP a kill pays whose report names no enemy (`D1_KILL_XP`, set to this in the full-game profile).
/// ⚠ STAND-IN: the commonest amount of 1008 kills in six live captures (build 51539): 20 (353 kills),
/// 35 (104), 55 (36), probably minor, major and ultra enemies. The enemy's rank is not readable from
/// the kill chain yet, so every kill pays the same.
pub const KILL_XP: u32 = 20;

/// Enemy drops (`D1_ENEMY_DROPS`): the engrams one kill leaves, out of [`KILL_DROP_OF`] kills.
/// Counted: 2,046 credited kills in 34 live sessions (build 51539) gave 44 Rare and 2 Legendary
/// engrams; slots look even (Rare: chest 11, head 7, heavy 7, special 6, legs 5, primary 4, class 3,
/// arms 1). Finished gear came 4 times: it is dropped below level 40, where an Uncommon drop is worth its slot (level 40 turns
/// it into materials, `engram.uncommon_convert`). Faction items came 14 times: taken as the four races' consumables (`glimmer_finds`).
pub const KILL_DROP_OF: u32 = 2046;
pub const KILL_DROP_RARE: u32 = 44;
pub const KILL_DROP_LEGENDARY: u32 = 2;
pub const KILL_DROP_UNCOMMON: u32 = 4;
pub const KILL_DROP_FIND: u32 = 14;

/// `find.glimmer`, `kill.glimmer`: what a kill pays, and how often in 1000 one does while its race's consumable is on. ⚠ STAND-INS: recordings
/// of the original have kills that now and then paid 3 to 30; which ones is not in them. One in three is our guess, and that a
/// Major and an Ultra pay the same.
pub const FIND_GLIMMER: (u32, u32) = (3, 30);
pub const FIND_GLIMMER_PER_MILLE: u32 = 333;

/// The same up to level [`super::loot::LOW_LEVEL_MAX`]. ⚠ STAND-INS, ours: no capture has a Guardian of these levels. Common: one
/// kill in 12 (a player remembers one in 10 to 15, #2043). Uncommon: the rate of the engrams above, reused.
pub const LOW_KILL_DROP_COMMON: u32 = KILL_DROP_OF / 12;
pub const LOW_KILL_DROP_UNCOMMON: u32 = KILL_DROP_RARE + KILL_DROP_LEGENDARY;

/// `husk.drop`: the per cent of Blades of Crota (year 1) and of Ogres (year 3) that leave a Husk of the Pit, and
/// `crux.drop`: the per cent of level 33 Crota kills that give the Crux. ⚠ OURS: players' memories, no count.
pub const HUSK_DROP_PER_CENT: u32 = 10;
pub const CRUX_DROP_PER_CENT: u32 = 5;

/// `isenfyre.drop`: the per cent of Aksis kills that give an Isenfyre Token. ⚠ OURS: a wiki calls it a random drop, no count.
pub const ISENFYRE_TOKEN: u32 = 730_655_315;
pub const ISENFYRE_DROP_PER_CENT: u32 = 25;

/// `coins.exotic`: of 1000 Ultras or Crucible matches, those that give an Exotic engram after the first Three of Coins; twice as
/// many after the second in a row that gave none, and so on. ⚠ OURS: it comes to one for 5.3 coins, where players counted about five.
pub const COIN_PER_MILLE: u32 = 50;

/// `husk.kills`: the steps a year 3 Husk gains for a kill of its kind, of 500 (Knights, Wizards) and 1000 (Thrall). ⚠ OURS:
/// players remember about 40 Knights, 20 Wizards and 500 Thrall; no guide read gives a number.
pub const HUSK_KNIGHT: u32 = 13;
pub const HUSK_WIZARD: u32 = 25;
pub const HUSK_THRALL: u32 = 2;

/// `relic.drop`: of 1000 kills, those that leave a relic of the Sleeper Simulant. ⚠ OURS: "pretty common" in a guide.
pub const RELIC_PER_MILLE: u32 = 10;

/// `records.book_points`: Record Book progression per completed record.
pub const BOOK_POINTS_PER_RECORD: u32 = 1000;

/// Every placeholder value, by rule id, for the tests and the note.
pub const ALL: &[(&str, &str)] = &[
    ("light.spread", "SPREAD_ABOVE_BASIS = 4"),
    ("light.slow_zone", "SLOW_ZONE = 15, SLOW_ZONE_UP_PER_MILLE = 500"),
    ("light.common_roll", "uniform between floor and cap"),
    ("engram.upgrade", "0 per mille for every tier"),
    ("engram.pool.fallback", "every matching instanced item, for Rare and higher only those reaching the cap"),
    ("engram.uncommon_convert.amount", "UNCOMMON_CONVERT_AMOUNT = 1"),
    ("loot.drop_chance", "Rare 400, Legendary 100, Exotic 10 per mille; level 15 or below: Uncommon 400 per mille (the Rare chance reused), nothing else"),
    ("loot.weekly_items", "once a week per character and activity"),
    ("arena.prize", "the chances and amounts by tier in rewards/arena.rs"),
    ("grid.random_roll", "uniform over the node's steps"),
    ("grid.xp_share", "XP_SHARE_PER_MILLE = 1000"),
    ("kill.drops_low_level", "Common one kill in 12, Uncommon 46 in 2,046 (the engrams' rate above level 15, reused)"),
    ("kill.xp", "KILL_XP = 20 (D1_KILL_XP; the commonest amount of six live captures, 51539; for a kill whose report names no enemy)"),
    ("item.stat_roll", "uniform between the manifest minimum and maximum"),
    ("husk.drop", "HUSK_DROP_PER_CENT = 10"),
    ("coins.exotic", "COIN_PER_MILLE = 50, times the coins used since the last Exotic"),
    ("husk.kills", "HUSK_KNIGHT = 13, HUSK_WIZARD = 25, HUSK_THRALL = 2"),
    ("relic.drop", "RELIC_PER_MILLE = 10"),
    ("crux.drop", "CRUX_DROP_PER_CENT = 5"),
    ("isenfyre.drop", "ISENFYRE_DROP_PER_CENT = 25"),
    ("reputation.bonus", "REPUTATION_BONUS_PER_CENT = 10"),
    ("radiant_light", "RADIANT_LIGHT_PER_CENT = 25"),
    ("records.book_points", "BOOK_POINTS_PER_RECORD = 1000"),
];
