// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//! Enemy drops (`D1_ENEMY_DROPS`): what one kill leaves, and its pending-loot record in the killer's
//! profile object. The client draws the item of a record where the enemy of the record's kill report
//! died, and claims it (601, source kind 5) when the Guardian walks onto it. The item is an engram or
//! finished gear: the captured sessions had both in these records.

use d1_loadout::model::Tier;

use super::{engrams::{dropped_gear, engram_for, wearable_at, SLOTS}, loot::LOW_LEVEL_MAX, placeholders as ph, Rng};

/// The record's source kind of a kill's drop.
pub const SOURCE_KIND: u8 = 5;

// Source of the table: notes/ps4-56578-blockers-2026-10-26.md ("Pending loot lives in the profile at +0x3E98":
// 64 x 56-byte slots). Source kind 5, the kill report's serial as key and the word that counts up from +0x3E90
// were seen in captured live sessions of build 51539 (68 records after 58 kills); 56578 kill reports have the
// serial at the same place.
/// 56578 profile object: the next record's word (u32), then the records.
const COUNTER: usize = 0x3E90;
const RECORDS: usize = 0x3E98;
/// One record: `+0x00` i16 content index (-1 empty), `+0x04` u32 quantity, `+0x08` u8 source kind,
/// `+0x10` u32 key (the kill report's serial), `+0x18` u64 id (the killer), `+0x20` u32 word.
const RECORD: usize = 56;
const COUNT: usize = 64;

fn records(obj: &mut [u8]) -> Option<std::slice::ChunksExactMut<'_, u8>> {
    Some(obj.get_mut(RECORDS..RECORDS + COUNT * RECORD)?.chunks_exact_mut(RECORD))
}

/// Kind 0 covers the all-zero records a stored object may hold.
fn free(r: &[u8]) -> bool {
    r[8] == 0 || r[..2] == [0xFF, 0xFF]
}

fn empty(r: &mut [u8]) {
    r.fill(0);
    r[..2].fill(0xFF);
}

/// Leave a record for the kill `serial` by `id`; its word, or `None` when that kill has one already (reported
/// twice), all are taken or the object is too short.
// shortcut: a full table drops nothing until the next sign-on clears it; evict the oldest if 64 unclaimed drops happen in play.
pub fn add(obj: &mut [u8], content: u16, serial: u32, id: u64) -> Option<u32> {
    let word = u32::from_le_bytes(obj.get(COUNTER..COUNTER + 4)?.try_into().unwrap());
    let same = |r: &[u8]| !free(r) && r[8] == SOURCE_KIND && r[0x10..0x14] == serial.to_le_bytes() && r[0x18..0x20] == id.to_le_bytes();
    if records(obj)?.any(|r| same(r)) {
        return None;
    }
    records(obj)?.filter(|r| free(r)).for_each(empty);
    let r = records(obj)?.find(|r| free(r))?;
    r[..2].copy_from_slice(&content.to_le_bytes());
    r[4..8].copy_from_slice(&1u32.to_le_bytes());
    r[8] = SOURCE_KIND;
    r[0x10..0x14].copy_from_slice(&serial.to_le_bytes());
    r[0x18..0x20].copy_from_slice(&id.to_le_bytes());
    r[0x20..0x24].copy_from_slice(&word.to_le_bytes());
    obj[COUNTER..COUNTER + 4].copy_from_slice(&word.wrapping_add(1).to_le_bytes());
    Some(word)
}

/// Empty the record a claim names; its content index.
pub fn take(obj: &mut [u8], serial: u32, id: u64, word: u32) -> Option<u16> {
    let r = records(obj)?.find(|r| {
        !free(r)
            && r[8] == SOURCE_KIND
            && r[0x10..0x14] == serial.to_le_bytes()
            && r[0x18..0x20] == id.to_le_bytes()
            && r[0x20..0x24] == word.to_le_bytes()
    })?;
    let content = u16::from_le_bytes([r[0], r[1]]);
    empty(r);
    Some(content)
}

/// Remove every kill's drop (the counter stays); true when there was one.
pub fn clear(obj: &mut [u8]) -> bool {
    let mut any = false;
    for r in records(obj).into_iter().flatten().filter(|r| !free(r) && r[8] == SOURCE_KIND) {
        empty(r);
        any = true;
    }
    any
}

/// An engram of `tier` for one of the eight gear slots.
pub fn engram(rng: &mut Rng, tier: Tier) -> Option<u32> {
    engram_for(tier, rng.pick(&SLOTS)?.bucket_hash())
}

/// `D1_ENEMY_GEAR_DROPS`: on with `1` (unset, empty or `0`: off).
pub fn gear_on() -> bool {
    std::env::var("D1_ENEMY_GEAR_DROPS").is_ok_and(|v| v.trim() == "1")
}

/// What one kill of a Guardian of `class_type` at `level` drops (`kill.drops`, `kill.drops_low_level`: counts out of
/// [`ph::KILL_DROP_OF`]). `gear`: finished weapons and armour too, not only engrams ([`gear_on`]). `certain` (the lab's
/// `all`): something, in the same shares.
pub fn roll(rng: &mut Rng, level: u32, class_type: u32, gear: bool, certain: bool) -> Option<u32> {
    let counts: &[(Tier, u32)] = match level {
        ..=LOW_LEVEL_MAX => &[(Tier::Uncommon, ph::LOW_KILL_DROP_UNCOMMON), (Tier::Common, ph::LOW_KILL_DROP_COMMON)],
        level if level < 40 => &[(Tier::Legendary, ph::KILL_DROP_LEGENDARY), (Tier::Rare, ph::KILL_DROP_RARE), (Tier::Uncommon, ph::KILL_DROP_UNCOMMON)],
        _ => &[(Tier::Legendary, ph::KILL_DROP_LEGENDARY), (Tier::Rare, ph::KILL_DROP_RARE)],
    };
    // No Cryptarch opens a white engram, and above level 15 a green one opens as it is picked up.
    let finished = |tier| tier == Tier::Common || tier == Tier::Uncommon && level > LOW_LEVEL_MAX;
    let drops = || counts.iter().filter(|d| gear || !finished(d.0));
    let of = if certain { drops().map(|d| d.1).sum() } else { ph::KILL_DROP_OF };
    let mut n = rng.range(0, of - 1);
    let tier = drops().find(|(_, count)| { let hit = n < *count; n = n.saturating_sub(*count); hit })?.0;
    if finished(tier) {
        return dropped_gear(rng, tier, class_type, level);
    }
    let slot = rng.pick(&SLOTS)?.bucket_hash();
    // #1395: no Legendary one whose gear all needs a higher level.
    let tier = if tier == Tier::Legendary && !wearable_at(tier, slot, class_type, level) { Tier::Rare } else { tier };
    engram_for(tier, slot)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::rewards::tables::tables;

    const BYTES: usize = 29_560;

    fn object() -> Vec<u8> {
        vec![0; BYTES]
    }

    fn record(o: &[u8], i: usize) -> &[u8] {
        &o[RECORDS + i * RECORD..][..RECORD]
    }

    #[test]
    fn a_record_is_added_claimed_once_and_cleared() {
        // As a stored object may come: every record all zero.
        let mut o = object();
        assert_eq!(add(&mut o, 0x1234, 0x8000_00AB, 0xD100_0000_0000_0201), Some(0));
        assert_eq!(add(&mut o, 7, 0x8000_00AB, 0xD100_0000_0000_0201), None, "the same kill reported twice");
        assert_eq!(add(&mut o, 7, 0x8000_00AC, 0xD100_0000_0000_0201), Some(1), "two records, two words");
        let mut want = [0u8; RECORD];
        want[..2].copy_from_slice(&[0x34, 0x12]);
        want[4] = 1;
        want[8] = 5;
        want[0x10..0x14].copy_from_slice(&[0xAB, 0, 0, 0x80]);
        want[0x18..0x20].copy_from_slice(&0xD100_0000_0000_0201u64.to_le_bytes());
        assert_eq!(record(&o, 0), want);
        assert_eq!(record(&o, 2)[..3], [0xFF, 0xFF, 0], "the other free records are emptied");
        assert_eq!(o[COUNTER..COUNTER + 4], 2u32.to_le_bytes());

        assert_eq!(take(&mut o, 0x8000_00AC, 0xD100_0000_0000_0201, 9), None, "a wrong word");
        assert_eq!(take(&mut o, 0x8000_00AC, 0xD100_0000_0000_0201, 1), Some(7));
        assert_eq!(take(&mut o, 0x8000_00AC, 0xD100_0000_0000_0201, 1), None, "only once");
        assert_eq!(record(&o, 1)[..3], [0xFF, 0xFF, 0]);
        assert_eq!(o[COUNTER..COUNTER + 4], 2u32.to_le_bytes(), "the counter stays");

        // Another source's record (a world drop, kind 3) is neither claimed nor cleared.
        o[RECORDS + 5 * RECORD..][..2].copy_from_slice(&[1, 0]);
        o[RECORDS + 5 * RECORD + 8] = 3;
        assert!(clear(&mut o));
        assert!(!clear(&mut o));
        assert_eq!(record(&o, 0)[..3], [0xFF, 0xFF, 0]);
        assert_eq!(record(&o, 5)[8], 3);
    }

    #[test]
    fn a_full_table_or_a_short_object_takes_nothing() {
        let mut o = object();
        for i in 0..COUNT as u32 {
            assert_eq!(add(&mut o, 1, i, 2), Some(i));
        }
        assert_eq!(add(&mut o, 1, 64, 2), None);
        assert_eq!(add(&mut vec![0; RECORDS + 10], 1, 1, 2), None);
    }

    #[test]
    fn kills_drop_at_the_counted_rate_and_by_level() {
        let mut rng = Rng::new(1);
        // (rarity, whether it is an engram) -> how many, out of 20 times the counted kills.
        let mut of = |level: u32, gear: bool| {
            let mut n = std::collections::BTreeMap::new();
            for i in 0..2046 * 20u32 {
                let class = i % 3;
                let Some(h) = roll(&mut rng, level, class, gear, false) else { continue };
                let d = &tables().items[&h];
                assert!(d.fits_class(class) && crate::content::item_index(h).and_then(crate::content::bucket_of).is_some(), "{h}");
                if !d.is_engram() {
                    let band = |b: &&crate::rewards::tables::DropBand| b.strike && b.required_level <= level;
                    assert!(tables().drop_bands[&h].iter().any(|b| band(&b)), "level {level}: {h} does not drop yet");
                }
                *n.entry((d.tier as u32, d.is_engram())).or_insert(0u32) += 1;
            }
            n
        };
        let (common, uncommon, rare, legendary) = (Tier::Common as u32, Tier::Uncommon as u32, Tier::Rare as u32, Tier::Legendary as u32);
        let near = |n: Option<&u32>, count: u32| n.is_some_and(|n| n.abs_diff(count * 20) < count * 3 + 30);
        let high = of(40, true);
        assert!(high.len() == 2 && near(high.get(&(rare, true)), 44) && near(high.get(&(legendary, true)), 2), "{high:?}");
        let middle = of(39, true);
        assert!(middle.len() == 3 && near(middle.get(&(uncommon, false)), 4) && near(middle.get(&(legendary, true)), 2), "{middle:?}");
        // #1395: what a Legendary engram opens into needs level 20 at the least.
        let early = of(19, true);
        assert!(!early.contains_key(&(legendary, true)) && near(early.get(&(rare, true)), 46), "{early:?}");
        let twenty = of(20, true);
        assert!(near(twenty.get(&(legendary, true)), 2) && twenty[&(legendary, true)] > 15 && near(twenty.get(&(rare, true)), 44), "{twenty:?}");
        // #2043: white drops come as the item, green ones as an engram.
        for level in [2, 8, LOW_LEVEL_MAX] {
            let low = of(level, true);
            assert!(low.len() == 2 && near(low.get(&(common, false)), 170) && near(low.get(&(uncommon, true)), 46), "level {level}: {low:?}");
        }
        for (level, engrams) in [(LOW_LEVEL_MAX, 1), (39, 2), (40, 2)] {
            let without = of(level, false);
            assert!(without.len() == engrams && without.keys().all(|k| k.1), "without D1_ENEMY_GEAR_DROPS, level {level}: {without:?}");
        }
        assert!(tables().items.values().filter(|d| d.tier == Tier::Common).any(|d| d.is_engram()), "the game has white engrams");
        for _ in 0..100 {
            assert!([(40, false), (5, true), (5, false), (20, true)].iter().all(|(level, gear)| roll(&mut rng, *level, 2, *gear, true).is_some()), "the lab's `all`");
        }
    }
}
