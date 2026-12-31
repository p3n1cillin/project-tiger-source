// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//! The first campaign's missions give a weapon and a piece of armour the first time a Guardian finishes them
//! (`fixtures/56578/progression/mission-gear.tsv`, where the evidence is).

use d1_loadout::model::{Slot, Tier};

use super::engrams::band_pool;
use super::loot::{grant_item, LOW_LEVEL_MAX};
use super::store::{CharacterId, InstanceId, Owner, Period, RewardStore};
use super::Rng;

const TABLE: &str = include_str!("../../../../../fixtures/56578/progression/mission-gear.tsv");

/// The mission's name and its items: the weapon and each class's armour, or none for a roll.
fn mission(index: u16) -> Option<(&'static str, Vec<u32>)> {
    TABLE.lines().filter(|l| !l.is_empty() && !l.starts_with('#')).find_map(|l| {
        let mut f = l.split('\t');
        let here = f.next()?.split(',').any(|a| a.parse() == Ok(index));
        let items = f.next()?.split(' ').filter_map(|h| u32::from_str_radix(h.strip_prefix("0x")?, 16).ok()).collect();
        here.then_some((f.nth(1)?, items))
    })
}

/// A weapon and a piece of armour for `class` at `level`: Common below level 15, Uncommon from there on.
/// Which piece the original picked is not known, so every one of the level's pool is as likely.
fn roll(class: u32, level: u32, rng: &mut Rng) -> Vec<u32> {
    let tier = if level < LOW_LEVEL_MAX { Tier::Common } else { Tier::Uncommon };
    [&[Slot::Primary, Slot::Special][..], &[Slot::Head, Slot::Arms, Slot::Chest, Slot::Legs]].iter()
        .filter_map(|slots| {
            let pools: Vec<_> = slots.iter().map(|s| band_pool(tier, s.bucket_hash(), class, level)).filter(|p| !p.is_empty()).collect();
            rng.pick(&pools).and_then(|p| rng.pick(p).copied())
        })
        .collect()
}

/// What this Guardian's first clear of `activity` (a hash) gives; none for a later one and for any other activity.
pub fn first_clear(store: &mut dyn RewardStore, character: CharacterId, activity: u32, rng: &mut Rng) -> Vec<InstanceId> {
    let Some((name, items)) = crate::player_store::activity_index_of(activity).and_then(mission) else { return Vec::new() };
    let (me, key) = (Owner::Character(character), format!("mission_gear.{name}"));
    if store.counter(me, &key, Period::Forever) > 0 {
        return Vec::new();
    }
    store.add_counter(me, &key, Period::Forever, 1);
    let class = store.class_type(character);
    let pieces = match items[..] {
        [weapon, ref armour @ ..] => std::iter::once(weapon).chain(armour.get(class as usize).copied()).collect(),
        [] => roll(class, store.character_level(character), rng),
    };
    pieces.into_iter().filter_map(|item| match grant_item(store, character, item, Some(rng.next_u64())) {
        Ok(one) => Some(one.items),
        Err(e) => {
            tracing::warn!("rewards: {name}, {item:#010x}: {e}");
            None
        }
    }).flatten().collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::rewards::store::MemoryStore;
    use crate::rewards::tables::tables;

    #[test]
    fn the_first_clear_gives_a_weapon_and_the_classs_armour_once() {
        let hash = |index: u16| crate::tables::tables().activities[&index].hash;
        for class in 0..3 {
            for level in [3, 14, 15, 27, 40] {
                let mut s = MemoryStore::with_character(7, 8, class, level);
                let mut rng = Rng::new(u64::from(level));
                for line in TABLE.lines().filter(|l| l.starts_with(|c: char| c.is_ascii_digit())) {
                    let activities: Vec<u16> = line.split('\t').next().unwrap().split(',').map(|a| a.parse().unwrap()).collect();
                    let got = first_clear(&mut s, 8, hash(activities[0]), &mut rng);
                    let defs: Vec<_> = got.iter().map(|id| &tables().items[&s.item(*id).unwrap().item_hash]).collect();
                    assert!(defs.len() == 2 && defs.iter().all(|d| d.fits_class(class) && !d.is_engram()), "{line} class {class} level {level}");
                    assert!([Slot::Primary, Slot::Special].iter().any(|s| s.bucket_hash() == defs[0].bucket), "{line}");
                    if line.contains("\troll\t") {
                        assert!(defs.iter().all(|d| d.tier == if level < 15 { Tier::Common } else { Tier::Uncommon }), "{line} level {level}");
                    }
                    assert!(activities.iter().all(|a| first_clear(&mut s, 8, hash(*a), &mut rng).is_empty()), "once, in any of its activities");
                }
                assert!(first_clear(&mut s, 8, hash(164), &mut rng).is_empty(), "A Guardian Rises has its own");
            }
        }
    }
}
