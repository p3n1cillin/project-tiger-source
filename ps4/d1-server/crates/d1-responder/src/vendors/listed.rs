// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
//! The unlock flags only vendors read, served in the account's own list (#2173).
//!
//! The list of the 503 and 205 holds 50 and is full, the profile's holds 20 and is full. The account object has one of its own:
//! field [12] of `0x808018c7`, a list of 64 `{i16 flag, u8 state}`. The client lays it over its flags in pass 5 of the full
//! build (`0x28BC60`, 56578), whatever kind the flag is. The short build leaves it out, but a vendor's stock reads the class
//! and the character's level too, which only the full one has. **Not seen in the game yet.**
//!
//! What goes in, by the vendors' own definitions:
//! - **5602** and **3223**: the rank packages of Variks (Judgment's Tribute) and Petra (the Queen's Blessing), while one waits;
//! - **5600** and **5601**: Variks' two packages for the Challenge of the Elders, while one waits ([`crate::investment::elders`]);
//! - **4923** while a Three of Coins waits, **5529**, **5531**, **5533** while a fireteam member's reputation booster is on: the
//!   effects the character screen shows by them (`0x9A7F91`; not a vendor's);
//! - always, ours, as what the original asked for is in no data: **3285**, Petra takes Etheric Light as a donation; **6691 to
//!   6694**, Zavala's SIVA Crisis bounties, and **5804**, **5810**, **5842**, **5871**, Lord Shaxx's four of one match type each (the
//!   manifest says both lists offer all four at a time); **6929**, two Perfected Ornaments for an Age of Triumph one at Shiro-4;
//! - always too, what came with an edition or an order nobody can buy any more (#1990), ours to give to everybody: **5022**, The Taken
//!   King's Collector's Edition (three emotes, three shaders, three class items); **6032** to **6034**, the Rise of Iron orders' Iron
//!   Gjallarwing, Gjallar Horn and Iron Gjallarhorn. The collections offer them by these flags;
//! - one flag for each of Tyra Karn's three lists of Iron Lord artifacts, a new one every week. Which ones is ours. 5987 is on
//!   for everybody already, so Memory of Felwinter is always there;
//! - **776** and one flag for each of Xûr's Exotic Gear lists, on his weekend: a weapon, a piece of armour for each class, an
//!   Exotic engram and a Legacy engram. Without 776 he lists all of them. Which ones is ours: what he had is in no data;
//! - the quests [`crate::investment::starter_quest::late_offers`] and `offer_flags` open, added by the store;
//! - the week's modifiers (`D1_MODIFIER_FLAGS`), for the Director's cards, added by the store. Not seen in the game yet;
//! - in the Iron Banner's week what [`d1_bap::iron_banner`] says: the event, and what its vendor sells;
//! - while a seasonal event is on what [`d1_bap::seasons`] says: the event's quests and goods at Eva Levante, Amanda Holliday and
//!   Lord Shaxx, and the Festival's at a dozen others.

use std::collections::BTreeMap;

use serde_json::Value;

/// The list: its field in the account, and where it is in the field's struct.
pub const FIELD: usize = 12;
const COUNT: usize = 8;
pub(crate) const PLACES: usize = 64;

const ALWAYS: [u16; 14] = [3285, 5022, 5804, 5810, 5842, 5871, 6691, 6692, 6693, 6694, 6929, 6032, 6033, 6034];
const TYRAS_ARTIFACTS: [&[u16]; 3] = [&[5986, 5990, 5992], &[5988, 5989], &[5985, 5991]];
const XUR_PICKS: u16 = 776;
const XUR: u8 = 5;
/// The weekly vendors' offset: Tuesday 09:00 UTC.
const WEEKLY_RESET: i64 = 2340;

/// The flags of Xûr's lists in the final year (vendor 5, sales 382 to 471), one of each at a time.
fn xur_lists() -> [Vec<u16>; 6] {
    [
        (4608..=4610).collect(), // Exotic engrams
        (4611..=4617).collect(), // Legacy engrams
        (4618..=4635).collect(), // Hunter
        (4636..=4653).collect(), // Titan
        (4654..=4671).collect(), // Warlock
        (4672..=4698).filter(|f| ![4674, 4675, 4677].contains(f)).chain([6303, 6304]).collect(), // weapons; no sale reads the three
    ]
}

/// The flags for a character with these attributes and ranks, at `now` (Unix seconds).
pub fn flags(attributes: &BTreeMap<String, Value>, rank: impl Fn(&str) -> Option<u32>, now: i64) -> Vec<u16> {
    let t = crate::tables::tables();
    let mut out = crate::investment::packages::waiting_flags(attributes, rank);
    out.extend(crate::investment::elders::flags(attributes));
    out.extend(crate::investment::coins::flag(attributes));
    out.extend(crate::investment::reputation_boost::flags(attributes, u64::try_from(now).unwrap_or(0)));
    out.extend(ALWAYS);
    if super::schedule::xur_present(t, now / 60) {
        out.push(XUR_PICKS);
        let period = super::schedule::vendor_period(t, XUR, now / 60) as u64;
        out.extend(xur_lists().iter().enumerate().map(|(n, list)| list[super::pick(((n as u64) << 48) ^ period, list.len(), 1)[0]]));
    }
    let week = super::schedule::period(now / 60, 7 * 1440, WEEKLY_RESET);
    out.extend(TYRAS_ARTIFACTS.iter().map(|list| list[week.rem_euclid(list.len() as i64) as usize]));
    let unix = u64::try_from(now).unwrap_or(0);
    out.extend(d1_bap::iron_banner::flags(unix).into_iter().chain(d1_bap::seasons::flags(unix)));
    out
}

/// The field's struct with `flags` in its list.
pub fn image(flags: &[u16]) -> anyhow::Result<Vec<u8>> {
    let mut out = crate::acquired::empty_field(FIELD)?;
    anyhow::ensure!(flags.len() <= PLACES && out.len() >= COUNT + 4 + 4 * PLACES, "{} flags do not fit the account's list", flags.len());
    out[COUNT] = flags.len() as u8;
    for (at, f) in out[COUNT + 4..].chunks_exact_mut(4).zip(flags) {
        at[..2].copy_from_slice(&f.to_le_bytes());
        at[2] = 2;
    }
    Ok(out)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::vendors::testing::{SATURDAY, WEDNESDAY};

    const WEEK: i64 = 7 * 86_400;
    fn at(now: i64) -> Vec<u16> {
        flags(&BTreeMap::new(), |_| None, now)
    }

    #[test]
    fn xur_picks_one_of_each_list_for_the_weekend() {
        assert!(!at(WEDNESDAY).contains(&XUR_PICKS));
        for week in 0..60 {
            let now = at(SATURDAY + week * WEEK);
            assert!(now.contains(&XUR_PICKS) && now.len() < PLACES, "{now:?}");
            assert!(xur_lists().iter().all(|l| l.iter().filter(|f| now.contains(f)).count() == 1), "{now:?}");
        }
        assert_eq!(at(SATURDAY), at(SATURDAY + 36_000));
        assert_ne!(at(SATURDAY), at(SATURDAY + WEEK));
    }

    #[test]
    fn tyra_karn_has_one_artifact_of_each_list_a_week() {
        let week = |w| at(WEDNESDAY + w * WEEK)[ALWAYS.len()..][..3].to_vec();
        assert!((0..6).all(|w| TYRAS_ARTIFACTS.iter().zip(week(w)).all(|(list, f)| list.contains(&f))));
        assert_eq!((0..6).flat_map(week).collect::<std::collections::BTreeSet<u16>>().len(), 7, "every one has its week");
    }

    /// Needs the owned eboot (`D1_EBOOT`) for the native codec's schemas.
    #[test]
    fn the_account_carries_the_list_and_nothing_else_changes() {
        if d1_rsat::schemas().is_err() {
            eprintln!("SKIP: the selected executable is absent; set D1_EBOOT to an owned image");
            return;
        }
        /// Field [12] of the account (`ps4/fixtures/56578/rtti/fields.tsv`).
        const OFFSET: usize = 19136;
        let object = |a: &[u8]| d1_rsat::decode(crate::account_user_data::ACCOUNT_TAG, a).unwrap().object;
        let account = std::fs::read(concat!(env!("CARGO_MANIFEST_DIR"), "/../../../fixtures/56578/vendor/account-currencies.bin")).unwrap();
        let list = at(SATURDAY);
        let (before, after) = (object(&account), object(&crate::acquired::serve(account, FIELD, image(&list))));
        let size = image(&[]).unwrap().len();
        assert!(before[OFFSET..OFFSET + size].iter().all(|b| *b == 0), "a stored account has an empty one");
        assert_eq!(after[OFFSET..OFFSET + size], image(&list).unwrap());
        assert_eq!((&after[..OFFSET], &after[OFFSET + size..]), (&before[..OFFSET], &before[OFFSET + size..]));
        let only = object(&crate::acquired::delta(0xD100_0000_0000_0001, &[(FIELD, image(&list).unwrap())]).unwrap());
        assert_eq!(only[OFFSET..OFFSET + size], after[OFFSET..OFFSET + size]);
        assert!(only[8..OFFSET].iter().chain(&only[OFFSET + size..]).all(|b| *b == 0), "a delta says this field alone");
        assert!(image(&[1; 65]).is_err());
    }
}
