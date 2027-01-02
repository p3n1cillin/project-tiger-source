// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
//! What the gold chests give beside their Glimmer and material (`grant .. chest=gold:PLANET:CHEST`): five things a planet, in a
//! fixed order whichever chest is opened first, once for each Guardian.
//!
//! Known, from players' lists of September 2014 that we read (Chapter Cheats, GosuNoob): the Moon's five, the Cosmodrome's first,
//! second and fifth, and the fifth of Venus and Mars. The other ten are from the Destiny wiki's "Golden Loot Chests", which we
//! have only as a search engine quotes it: it agrees with those but for the Cosmodrome, where Chapter Cheats has nothing third and
//! the chest armour fourth. Inferred: where a list names a class's armour for one or two classes, the others get the same piece of
//! the set at the same place in the game's own item list, as the named ones are. The wiki has a Hunter's chest armour third and
//! gauntlets fifth on Venus; not followed. Ours: that
//! the engram on Mars is Uncommon, for any slot.

use d1_loadout::model::Tier;

use super::currencies::{self, Source};
use super::loot::{grant_item, RewardGrant};
use super::store::{Owner, Period, RewardStore};
use super::Rng;

#[derive(Debug, Clone, Copy)]
enum Gives {
    /// The same for everybody.
    One(u32),
    /// The Titan's, the Hunter's and the Warlock's.
    Each([u32; 3]),
    Stack(u32, u32),
    Engram,
}
use Gives::{Each, Engram, One, Stack};

/// The planets by the activity host's word for them (`reward_forward::gold_chest_line`), and what their first to fifth chest gives.
static PLANETS: [(&str, [Gives; 5]); 4] = [
    ("earth", [
        Each([0xAC28_B9D8, 0xAB8F_3BFE, 0x6E6C_F695]), // gauntlets: Gatewatch, Forester 2.1, Vector Oath
        One(0x103B_A35C),                              // Baron RS/2a, a rocket launcher
        Each([0xFF0E_9C48, 0x8152_89BE, 0x4B7D_7639]), // chest: Agema Type 0 (inferred), Sinaa Jaguar 2.1, Enigma Burn
        One(0xF5D3_32A7),                              // Psi Tempus III, a pulse rifle
        Each([0xDA77_20A8, 0x6BCD_8AEC, 0x0EE8_6C43]), // Sparrows: S-22 Cavalier, S-22 Nomad, S-22 Seeker
    ]),
    ("moon", [
        One(0xACE6_5C9C),                              // Nox Cantor III, a fusion rifle
        One(0x83D5_A7C4),                              // the emblem Jade Rabbit Insignia
        Each([0x936A_E016, 0xD650_A28C, 0xB648_6A01]), // helmet: Gwalior Type 0, Komarov 3.1 (inferred), Chroma Vow
        Each([0xB51E_02B0, 0xEC4F_18F2, 0xF991_21BB]), // Mark of the Chosen, Brawler's Cloak, "Trained Chaos"
        Each([0x5DF9_D87D, 0x376D_BEDB, 0xD39C_10AA]), // chest: Arihant Type 1, Cryptid 4.6 (inferred), Tengu Operant
    ]),
    ("venus", [
        One(0xA87A_5097),                              // Cydonia-AR3, an auto rifle
        Stack(0x0CA0_BF5F, 2),                         // Heavy Ammo Synthesis
        Each([0x603B_0653, 0x1E42_B905, 0x8177_7E06]), // gauntlets: Arihant Type 1, Cryptid 4.6 (inferred), Tengu Operant
        One(0x8FF1_A423),                              // Hieracon-LR5, a sniper rifle
        Each([0x5FE4_980A, 0x50AB_1D4C, 0x8568_993F]), // helmet: Arihant Type 1, Cryptid 4.6 and Tengu Operant I (inferred)
    ]),
    ("mars", [
        One(0xB7F0_4534),                              // Trax Mallus III, a scout rifle
        Engram,
        Each([0x3720_76A5, 0x19A9_D887, 0x672E_D000]), // legs, of the same sets (inferred: the list says "leg armor")
        Stack(0x679A_9D15, 1),                         // a Strange Coin
        One(0x9923_9D06),                              // Red River Mk. 40, a machine gun
    ]),
];

/// `PLANET:CHEST` as [`grant`] takes it; the chest is its progress byte in the profile (276 to 295).
pub fn parse(word: &str) -> Option<(&'static str, u16)> {
    let (planet, chest) = word.split_once(':')?;
    let (name, _) = PLANETS.iter().find(|(name, _)| *name == planet)?;
    Some((*name, chest.parse().ok().filter(|c| (276..=295).contains(c))?))
}

/// Each chest counts once for a character. One that was opened before this was here is gone for good: what it would have given
/// comes with the next of its planet.
pub fn grant(store: &mut dyn RewardStore, character: u64, class: u32, (planet, chest): (&str, u16), seed: Option<u64>) -> RewardGrant {
    let seed = seed.unwrap_or_else(|| std::hash::BuildHasher::hash_one(&std::collections::hash_map::RandomState::new(), store.now()));
    let mut g = RewardGrant { character, seed, rules: vec!["gold.chest"], ..Default::default() };
    let mut rng = Rng::new(seed);
    let first = chest - (chest - 276) % 5;
    for owed in (first..first + 5).filter(|c| *c == chest || store.discovered(*c)).collect::<Vec<_>>() {
        one(store, (character, class), (planet, owed), &mut rng, &mut g);
    }
    g
}

fn one(store: &mut dyn RewardStore, (character, class): (u64, u32), (planet, chest): (&str, u16), rng: &mut Rng, g: &mut RewardGrant) {
    let me = Owner::Character(character);
    let (this, found) = (format!("gold_chest.{chest}"), format!("gold_chests.{planet}"));
    let nth = store.counter(me, &found, Period::Forever) as usize;
    let gives = PLANETS.iter().find(|(name, _)| *name == planet).and_then(|(_, five)| five.get(nth).copied());
    let (0, Some(gives)) = (store.counter(me, &this, Period::Forever), gives) else { return };
    store.add_counter(me, &this, Period::Forever, 1);
    store.add_counter(me, &found, Period::Forever, 1);
    let item = match gives {
        One(item) => Some(item),
        Each(items) => items.get(class as usize).copied(),
        Engram => super::enemy_drops::engram(rng, Tier::Uncommon),
        Stack(item, n) => {
            g.currencies.push(currencies::grant(store, character, item, n, &Source::Other));
            None
        }
    };
    match item.map(|item| grant_item(store, character, item, Some(rng.next_u64()))) {
        Some(Ok(one)) => g.items.extend(one.items),
        Some(Err(e)) => tracing::warn!("rewards: gold chest {chest} ({planet}, number {}): {e}", nth + 1),
        None => {}
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::rewards::store::MemoryStore;
    use crate::rewards::tables::tables;
    use d1_loadout::model::Slot;

    #[test]
    fn five_chests_a_planet_give_five_things_in_order_whichever_comes_first() {
        let t = tables();
        for class in 0..3 {
            for (p, (planet, five)) in PLANETS.iter().enumerate() {
                let mut s = MemoryStore::with_character(7, 8, class, 20);
                for (n, gives) in five.iter().enumerate() {
                    let chest = 276 + 5 * p as u16 + 4 - n as u16; // from the last to the first
                    let g = grant(&mut s, 8, class, parse(&format!("{planet}:{chest}")).unwrap(), Some(n as u64));
                    let got = g.items.iter().map(|id| &t.items[&s.item(*id).unwrap().item_hash]).collect::<Vec<_>>();
                    match gives {
                        One(h) => assert_eq!(got.iter().map(|d| d.hash).collect::<Vec<_>>(), [*h]),
                        Each(h) => assert_eq!(got.iter().map(|d| d.hash).collect::<Vec<_>>(), [h[class as usize]]),
                        Engram => assert!(got.len() == 1 && got[0].is_engram() && got[0].tier == Tier::Uncommon),
                        Stack(h, n) => assert_eq!((got.len(), g.currencies[0].item, g.currencies[0].granted), (0, *h, *n)),
                    }
                    assert!(got.iter().all(|d| d.fits_class(class)), "{planet} {n} for class {class}");
                    let again = grant(&mut s, 8, class, (planet, chest), Some(1));
                    assert!(again.items.is_empty() && again.currencies.is_empty(), "a chest gives once");
                }
            }
        }
    }

    /// Each class gets the same kind of piece, of the same rarity: so a hash is not one of a neighbour's.
    #[test]
    fn a_planets_armour_is_the_same_piece_for_every_class() {
        let t = tables();
        let of = |h: &u32| (t.items[h].bucket, t.items[h].tier);
        let pieces: Vec<_> = PLANETS.iter().flat_map(|(_, five)| five).filter_map(|g| if let Each(h) = g { Some(h) } else { None }).collect();
        assert!(pieces.iter().all(|h| of(&h[0]) == of(&h[1]) && of(&h[1]) == of(&h[2])));
        let slots: Vec<_> = pieces.iter().map(|h| Slot::from_bucket_hash(of(&h[0]).0)).collect();
        use Slot::{Arms, Chest, ClassItem, Head, Legs, Vehicle};
        assert_eq!(slots, [Arms, Chest, Vehicle, Head, ClassItem, Chest, Arms, Head, Legs].map(Some));
        assert_eq!([parse("earth"), parse("reef:276"), parse("moon:275"), parse("moon:296")], [None; 4]);
    }
}
