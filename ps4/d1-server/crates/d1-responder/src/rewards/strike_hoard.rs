// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//! What a Strike Hoard pays (`grant .. chest=hoard:WORLD`): the chest that stands where a strike's boss fell and opens with a
//! Skeleton Key. One item of that strike's own, and one class item or artifact of the hoards'.
//!
//! The lists are Project Golden Age's (its `d1-state/src/strike_hoard.rs`), taken there from the Destiny wiki's "Strike Hoard" and
//! "Strike-Specific Loot". The odds are not known: every item of a list is as likely as the next, and so are class item and artifact.

use super::loot::{grant_item, RewardGrant};
use super::store::{Owner, RewardStore};
use super::Rng;

const SKELETON_KEY: u32 = 0x2499_c33a;

/// One strike's hoard: the worlds it is played in (the Rise of Iron remakes and their redux rows
/// included) and its strike-unique items.
struct HoardTable {
    name: &'static str,
    worlds: &'static [&'static str],
    items: &'static [u32],
}

const BARONS_AMBITION: u32 = 0xD3FE_6248;
const DEVILS_DAWN: u32 = 0x52AE_2A20;
const IMAGO_LOOP: u32 = 0xB5F4_3880;
const TREADS_UPON_STARS: u32 = 0xF15D_7014;
const HOOD_OF_MALOK: u32 = 0xE6D6_DF40;

/// The strike-unique items by strike (Destiny 1 wiki "Strike-Specific Loot").
const HOARDS: &[HoardTable] = &[
    HoardTable { name: "Fallen S.A.B.E.R.", worlds: &["strike_reliquary"], items: &[BARONS_AMBITION, 0xA982_E647] },
    HoardTable { name: "The Shadow Thief", worlds: &["strike_vampire", "strike_oyster"], items: &[BARONS_AMBITION, 0xF579_7AF7, 0x9C2D_EFD6] },
    HoardTable { name: "The Sunless Cell", worlds: &["strike_pandora"], items: &[0x6F35_00FC, 0xE564_BEA6] },
    HoardTable { name: "Sepiks Perfected", worlds: &["strike_starfish"], items: &[DEVILS_DAWN, 0x9179_42F9] },
    HoardTable { name: "The Abomination Heist", worlds: &["strike_turtle_dlc03"], items: &[DEVILS_DAWN, 0x4800_72F5] },
    HoardTable { name: "The Wretched Eye", worlds: &["strike_oath"], items: &[DEVILS_DAWN, 0x08E2_7BD0, HOOD_OF_MALOK] },
    HoardTable { name: "Echo Chamber", worlds: &["strike_tracker"], items: &[IMAGO_LOOP, 0x2F20_0FCE] },
    HoardTable { name: "The Undying Mind", worlds: &["mars_portal_3", "mars_portal_3_com01"], items: &[IMAGO_LOOP, 0x4A14_181C] },
    HoardTable { name: "Winter's Run", worlds: &["venus_portal_2", "venus_portal_2_redux"], items: &[0x76E5_5BA8] },
    HoardTable { name: "Cerberus Vae III", worlds: &["mars_portal_2", "mars_portal_2_com01"], items: &[TREADS_UPON_STARS] },
    HoardTable { name: "Dust Palace", worlds: &["mars_portal_1", "mars_portal_1_com01"], items: &[TREADS_UPON_STARS, 0x9C2D_EFD7] },
    HoardTable { name: "Shield Brothers", worlds: &["strike_overlord"], items: &[TREADS_UPON_STARS, 0xAA9E_F777] },
    HoardTable { name: "Blighted Chalice", worlds: &["strike_kingpin"], items: &[HOOD_OF_MALOK] },
    HoardTable { name: "The Will of Crota", worlds: &["cosmo_portal_2", "strike_dolphin_dlc03"], items: &[0xF281_9087, 0x1157_4233] },
    HoardTable { name: "The Nexus", worlds: &["venus_portal_1", "strike_lobster"], items: &[0x8F5B_A87C] },
];

/// The class items a hoard gives instead of an artifact.
const CLASS_ITEMS: &[u32] = &[
    0xACCB_46DC, // Bond of Polarity
    0xDC00_8630, // Mystic Drain
    0xDF00_8AF5, // Paradox and Truth
    0xE100_8DD0, // The Unconquerable
    0xDC00_863B, // Trained Chaos
    0x7981_FACA, // Cloak of Atropos
    0x7381_F1B7, // Cloak of Hidden Agendas
    0x7481_F323, // Cloak of the Leopard
    0x7981_FAC3, // Hood of the Night Sun
    0x7481_F321, // Octopus Cloak
    0x1DD3_388C, // Rustworn Cloak
    0xD5BD_146C, // Mark of Resolve
    0xD2BD_0F91, // Mark of the First Pillar
    0xD9BD_1A95, // Mark of the New Sun
];

/// The artifacts, for every class.
const ARTIFACTS: &[u32] = &[
    0x9F45_2014, // Memory of Felwinter
    0x9F45_201F, // Memory of Gheleon
    0x9F45_2016, // Memory of Jolder
    0x9F45_2011, // Memory of Perun
    0x9F45_2010, // Memory of Radegast
    0x9F45_2015, // Memory of Silimar
    0x9F45_2012, // Memory of Skorri
    0x9F45_2013, // Memory of Timur
    0x3C76_913A, // Azure Lens
    0x3C76_913B, // Golden Age Lens
    0x3C76_9139, // Grayscale Lens
    0x3C76_9138, // Topsy-Turvy Lens
];

fn draw(world: &str, class: u32, rng: &mut Rng) -> Option<Vec<u32>> {
    let fits = |list: &[u32]| -> Vec<u32> {
        let items = &super::tables::tables().items;
        list.iter().copied().filter(|h| items.get(h).is_some_and(|d| d.fits_class(class))).collect()
    };
    let mut one = |of: &[u32]| of.get(rng.range(0, (of.len() as u32).max(1) - 1) as usize).copied();
    let own = one(&fits(HOARDS.iter().find(|h| h.worlds.contains(&world))?.items)); // none for some classes
    let more = [fits(CLASS_ITEMS), ARTIFACTS.to_vec()];
    let list = one(&[0, 1])? as usize;
    Some(own.into_iter().chain(one(&more[list])).collect())
}

/// Nothing without a key.
pub fn grant(store: &mut dyn RewardStore, character: u64, class: u32, world: &str, seed: Option<u64>) -> RewardGrant {
    let me = Owner::Character(character);
    let seed = seed.unwrap_or_else(|| std::hash::BuildHasher::hash_one(&std::collections::hash_map::RandomState::new(), store.now()));
    let mut g = RewardGrant { character, seed, rules: vec!["strike.hoard"], ..Default::default() };
    let mut rng = Rng::new(seed);
    let keys = store.quantity(me, SKELETON_KEY);
    let (true, Some(items)) = (keys > 0, draw(world, class, &mut rng)) else {
        tracing::info!("rewards: the hoard of {world} stays shut for class {class} with {keys} Skeleton Keys");
        return g;
    };
    store.set_quantity(me, SKELETON_KEY, keys - 1);
    for item in items {
        match grant_item(store, character, item, Some(rng.next_u64())) {
            Ok(one) => g.items.extend(one.items),
            Err(e) => tracing::warn!("rewards: the hoard of {world}, {item:#010x}: {e}"),
        }
    }
    g
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_strike_gives_its_own_and_only_what_the_class_can_hold() {
        let t = super::super::tables::tables();
        for h in HOARDS {
            assert!(h.items.iter().chain(CLASS_ITEMS).chain(ARTIFACTS).all(|i| t.items.get(i).is_some_and(|d| d.instanced)), "{}", h.name);
            for class in 0..3 {
                let mut seen = std::collections::BTreeSet::new();
                for seed in 0..200 {
                    let drawn = draw(h.worlds[0], class, &mut Rng::new(seed)).unwrap();
                    let more = *drawn.last().unwrap();
                    let own = drawn[0];
                    if drawn.len() == 1 {
                        assert!(CLASS_ITEMS.contains(&more) || ARTIFACTS.contains(&more));
                        continue;
                    }
                    assert!(h.items.contains(&own) && (CLASS_ITEMS.contains(&more) || ARTIFACTS.contains(&more)));
                    assert!(t.items[&own].fits_class(class) && t.items[&more].fits_class(class));
                    seen.insert(own);
                }
                assert_eq!(seen.len(), h.items.iter().filter(|i| t.items[i].fits_class(class)).count(), "{} {class}", h.name);
            }
        }
        assert_eq!(draw("act_cosmo_m1_dome_a", 0, &mut Rng::new(1)), None);
    }
}
