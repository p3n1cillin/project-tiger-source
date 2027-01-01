// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
//! What Variks' large chest in the Prison of Elders' treasure room pays (`grant .. chest=prison`). Since update 2.2.0 it opens
//! without a Treasure Key (destinypedia.com "Treasure Key", destinygamewiki.com "The Prison of Elders").
//!
//! What lies in it: Project Golden Age's table (its docs/catalogs/raid-chest-loot.tsv), and from the wiki page that a week's
//! first one has "a very high chance" of an Exotic and later ones a far smaller one, and that the first one after Skolas's
//! Revenge at level 35 has the ship, the shader and the emblem. The odds are not known: Golden Age's choice, and [`FIRST_EXOTIC`] ours.
//!
//! The level 41 Prison ("Prison of Elders: Taken") has a list of its own: [`draw_taken`].

use d1_loadout::model::Tier;

use super::currencies::{self, Source, MOTE_OF_LIGHT, STRANGE_COIN};
use super::loot::{grant_item, RewardGrant};
use super::store::{Owner, Period, RewardStore};
use super::tables::tables;
use super::{enemy_drops, engrams, Rng};

/// The Queen's and the Fallen's weapons.
const WEAPONS: [u32; 18] = [
    0xece6_4cb4, 0x433f_9a77, 0xda9b_10c1, 0xeffb_d1e3, 0x0401_db36, 0x4553_a863, 0x3e00_0359, 0x5ffa_5b54, 0x50d3_d0e8, 0x8542_4448,
    0xa4be_5cb3, 0x1026_4a9d, 0x5408_5a9f, 0x5c52_0332, 0xe0d4_eed7, 0xb865_bab5, 0x1755_1690, 0x0b5e_5544,
];
/// Their second versions, from Skolas's Revenge alone.
const WEAPONS_II: [u32; 4] = [0x8542_4449, 0x1026_4a9c, 0x5c52_0333, 0xb865_bab4];
/// The Kell armour with its class item: Titan, Hunter, Warlock.
const ARMOUR: [[u32; 5]; 3] = [
    [0x4579_269a, 0xeed6_c7ee, 0xabf3_e2ab, 0xac22_eed4, 0x1b17_a6b7],
    [0x9eac_7866, 0xda40_7d0a, 0x8952_711f, 0x8465_5d60, 0x0035_8e1b],
    [0xda29_8309, 0xef31_a40f, 0xd7d2_b6b8, 0xe917_5adb, 0x3c02_2e9e],
];
const EXOTICS: [u32; 20] = [
    0x071f_2860, 0x071f_2861, 0x071f_2862, 0x14a6_504b, 0xbca0_36d5, 0xbca0_36d7, 0xbe3e_f847, 0x0819_179b, 0x4bf4_be3f, 0x4bf4_be3e,
    0xd00c_98fd, 0x52d7_4f29, 0xb9e3_450c, 0xb9e3_450d, 0xdcd8_d7c0, 0x9fd0_0f0d, 0x9bbc_aee3, 0x8bbe_267e, 0x8bbe_267f, 0x5cd4_629f,
];
/// Hildian Seeker, The Queen's Web, Kellbreaker.
const SKOLAS_FIRST: [u32; 3] = [0x370b_7c3b, 0xf06e_0b95, 0xd9ec_6fc4];
const ETHERIC_LIGHT: u32 = 0xb95d_20b0;
/// Variks takes it for one of three Exotic weapons (`investment/hand_ins.rs`). From levels 32, 34 and 35 (destinygamewiki.com "Elder
/// cipher"); it was the first of five steps there, of which the final build has only the last.
const ELDER_CIPHER: u32 = 2_564_323_623;

/// Out of 1000.
const ARMOUR_CHANCE: u32 = 250;
const EXOTIC: u32 = 70;
const FIRST_EXOTIC: u32 = 900;
const HALF: u32 = 500;
const TAKEN_ENGRAM: u32 = 250;
/// Ours, like the others: no source has a count.
const CIPHER: u32 = 30;

/// The level 28 Prison: the activity host pays its Strange Coins, over all three chests (`gather::prison_28_coins` there).
const LEVEL_28: u32 = 0xca47_5a4c;

const THIS_WEEK: &str = "prison.big_chest";
const SKOLAS: &str = "prison.skolas";

fn one(rng: &mut Rng, of: &[u32]) -> u32 {
    of[rng.range(0, of.len() as u32 - 1) as usize]
}

/// The pieces and the stacks. `level`: the activity's; `first`: the character's first one of the week.
fn draw(class: u32, level: u32, first: bool, rng: &mut Rng) -> (Vec<u32>, Vec<(u32, u32)>) {
    let weapon = rng.range(0, if level == 35 { 21 } else { 17 }) as usize;
    let mut pieces = vec![WEAPONS.iter().chain(&WEAPONS_II).copied().nth(weapon).unwrap_or(WEAPONS[0])];
    if let Some(armour) = ARMOUR.get(class as usize).filter(|_| rng.chance(ARMOUR_CHANCE)) {
        pieces.push(one(rng, armour));
    }
    if rng.chance(if first { FIRST_EXOTIC } else { EXOTIC }) {
        pieces.push(one(rng, &EXOTICS));
    }
    if (32..=35).contains(&level) && rng.chance(CIPHER) {
        pieces.push(ELDER_CIPHER);
    }
    let mut stacks = Vec::new();
    for (item, most, here) in [(STRANGE_COIN, 3, true), (MOTE_OF_LIGHT, 2, true), (ETHERIC_LIGHT, 1, (32..=35).contains(&level))] {
        if here && rng.chance(HALF) {
            stacks.push((item, rng.range(1, most)));
        }
    }
    (pieces, stacks)
}

/// The same at level 41, for a Guardian of level `guardian`: Rare items and by chance one or two Legendary engrams, Strange Coins
/// and Motes of Light, no year 1 gear (cryptarch-guide, "Prison of Elders: Taken", Chest Rewards). The guide counts all three
/// chests together: that one or two Rare items lie in this one, and the odds, are ours.
fn draw_taken(class: u32, guardian: u32, rng: &mut Rng) -> (Vec<u32>, Vec<(u32, u32)>) {
    let mut pieces: Vec<u32> = Vec::new();
    for _ in 0..rng.range(1, 2) {
        // A slot, by its engram; then what drops for it at the Guardian's level.
        let slot = enemy_drops::engram(rng, Tier::Rare).and_then(|e| tables().items.get(&e)).map_or(0, |d| d.bucket);
        pieces.extend(rng.pick(&engrams::band_pool(Tier::Rare, slot, class, guardian)));
    }
    for _ in 0..2 {
        if rng.chance(TAKEN_ENGRAM) {
            pieces.extend(enemy_drops::engram(rng, Tier::Legendary));
        }
    }
    let mut stacks = Vec::new();
    for (item, most) in [(STRANGE_COIN, 2), (MOTE_OF_LIGHT, 2)] {
        if rng.chance(HALF) {
            stacks.push((item, rng.range(1, most)));
        }
    }
    (pieces, stacks)
}

pub fn grant(store: &mut dyn RewardStore, character: u64, class: u32, activity: u32, seed: Option<u64>) -> RewardGrant {
    let me = Owner::Character(character);
    let level = tables().activities.get(&activity).map_or(0, |a| a.level);
    let seed = seed.unwrap_or_else(|| std::hash::BuildHasher::hash_one(&std::collections::hash_map::RandomState::new(), store.now()));
    let mut rng = Rng::new(seed);
    let (mut pieces, stacks) = if level >= 40 {
        draw_taken(class, store.character_level(character), &mut rng)
    } else {
        let first = store.counter(me, THIS_WEEK, Period::Weekly) == 0;
        store.add_counter(me, THIS_WEEK, Period::Weekly, 1);
        draw(class, level, first, &mut rng)
    };
    if level == 35 && store.counter(me, SKOLAS, Period::Forever) == 0 {
        store.add_counter(me, SKOLAS, Period::Forever, 1);
        pieces.extend(SKOLAS_FIRST);
    }
    let mut g = RewardGrant { character, seed, rules: vec!["prison.big_chest"], ..Default::default() };
    for item in pieces {
        match grant_item(store, character, item, Some(rng.next_u64())) {
            Ok(one) => g.items.extend(one.items),
            Err(e) => tracing::warn!("rewards: the Prison's chest, {item:#010x}: {e}"),
        }
    }
    for (item, n) in stacks.into_iter().filter(|s| !(activity == LEVEL_28 && s.0 == STRANGE_COIN)) {
        g.currencies.push(currencies::grant(store, character, item, n, &Source::Activity));
    }
    g
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_piece_is_known_and_fits_the_class_that_draws_it() {
        let t = tables();
        for class in 0..3 {
            for (level, seeds) in [(28, 0..400), (35, 0..400)] {
                let mut exotics = [0; 2];
                for seed in seeds {
                    for first in [false, true] {
                        let (pieces, stacks) = draw(class, level, first, &mut Rng::new(seed));
                        assert!(pieces.iter().all(|h| t.items.get(h).is_some_and(|d| d.instanced && d.fits_class(class))), "{pieces:x?}");
                        assert!(stacks.iter().all(|(h, n)| *n > 0 && t.items.get(h).is_some_and(|d| !d.instanced)), "{stacks:x?}");
                        assert!(level == 35 || !(WEAPONS_II.contains(&pieces[0]) || stacks.iter().any(|s| s.0 == ETHERIC_LIGHT)));
                        exotics[usize::from(first)] += pieces.iter().filter(|h| EXOTICS.contains(h)).count();
                    }
                }
                assert!(exotics[0] < 60 && exotics[1] > 320, "{exotics:?}");
            }
        }
        assert!(SKOLAS_FIRST.iter().all(|h| t.items.contains_key(h)));
    }

    #[test]
    fn the_level_41_prison_pays_its_own_list() {
        use crate::rewards::store::MemoryStore;
        const TAKEN: u32 = 604_017_503;
        let t = tables();
        for class in 0..3 {
            let mut s = MemoryStore::with_character(1, 2, class, 40);
            let (mut rare, mut engrams) = (0, 0);
            for seed in 0..200 {
                let g = grant(&mut s, 2, class, TAKEN, Some(seed));
                let defs: Vec<_> = g.items.iter().map(|id| &t.items[&s.item(*id).unwrap().item_hash]).collect();
                for d in &defs {
                    let gear = d.tier == Tier::Rare && !d.is_engram() && d.primary_max == 360;
                    assert!(d.fits_class(class) && (gear || d.tier == Tier::Legendary && d.is_engram()), "{}", d.hash);
                }
                let of = defs.iter().filter(|d| d.is_engram()).count();
                assert!((1..=2).contains(&(defs.len() - of)) && of <= 2, "{defs:?}");
                (rare, engrams) = (rare + defs.len() - of, engrams + of);
            }
            assert!((250..350).contains(&rare) && (60..140).contains(&engrams), "class {class}: {rare} Rare items, {engrams} engrams");
            assert_eq!(s.counter(Owner::Character(2), THIS_WEEK, Period::Weekly), 0, "the week's first chest, with its Exotic, is still to come");
            grant(&mut s, 2, class, LEVEL_28, Some(1));
            assert_eq!(s.counter(Owner::Character(2), THIS_WEEK, Period::Weekly), 1);
            let coins = |s: &mut MemoryStore, of: u32| (0..20).any(|seed| grant(s, 2, class, of, Some(seed)).currencies.iter().any(|c| c.item == STRANGE_COIN));
            assert!(!coins(&mut s, LEVEL_28) && coins(&mut s, 0x8aa7_cde7), "the host pays the level 28 coins");
        }
    }
}
