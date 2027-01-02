// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
//! Resupply Codes, Ether Seeds, Black Wax Idol and Blue Polyphage (#1229, #1185): used, the kills of one race pay Glimmer for ten
//! minutes (their own text). A Major and an Ultra pay without one (Destinypedia, "Glimmer"). Variks and Eris Morn take two of them, with Glimmer, for ammo syntheses and the Court's runes.
//!
//! The end is kept in the profile's row of the cooldown list that the item's definition names, where the client reads it
//! (notes/ps4-56578-cooldowns-2026-12-31.md): it shows the time left and offers no second one before.

use super::husk::Kills;
use super::snapshot::Snapshot;
use super::{counts, start_cooldown, Refusal, Status};
use crate::progression::layout::COOLDOWNS;
use crate::rewards::{placeholders as ph, Rng};

/// Content index (hashes 3446457162, 3783295803, 1043138475, 1772853454), the race as `kill-kinds.tsv` calls it, the row.
const FINDS: [(u16, &str, usize); 4] = [(734, "cabal", 14), (737, "fallen", 15), (740, "hive", 16), (743, "vex", 17)];
pub(super) const SECONDS: i64 = 600;

pub(super) fn row(content: i16) -> Option<usize> {
    FINDS.iter().find(|f| i32::from(f.0) == i32::from(content)).map(|f| f.2)
}

/// `content` is used at `now`.
pub(super) fn used(s: &mut Snapshot, content: i16, now: Option<i64>) -> Result<String, Refusal> {
    let find = FINDS.iter().find(|f| i32::from(f.0) == i32::from(content)).ok_or_else(|| Refusal::new(Status::Invalid, "no such item"))?;
    if now.is_none() {
        return Err(Refusal::new(Status::NotAvailable, "the client has no clock to end it by"));
    }
    start_cooldown(s, find.2, SECONDS, now)?;
    Ok(format!("{} kills pay Glimmer for ten minutes", find.1))
}

/// The Glimmer `kills` pay a Guardian with this profile at `now`: each Major and Ultra, and now and then an enemy whose race's consumable is on.
pub fn pay(profile: &[u8], kills: &[Kills], now: i64, rng: &mut Rng) -> u32 {
    let on = |row: usize| {
        let end = profile.get(COOLDOWNS + 8 * row..COOLDOWNS + 8 * row + 8).map_or(0, |b| i64::from_le_bytes(b.try_into().unwrap()));
        (1..=SECONDS).contains(&(end - now))
    };
    let races: Vec<&str> = FINDS.iter().filter(|f| on(f.2)).map(|f| f.1).collect();
    let mut paid = 0;
    for k in kills.iter().filter(|k| k.playlist == 0) {
        let is = |asked: &[&str]| counts::words(&k.of).any(|w| asked.contains(&w));
        let chance = if is(&["major", "ultra"]) { 1000 } else if is(&races) { ph::FIND_GLIMMER_PER_MILLE } else { continue };
        for _ in 0..k.count.min(200) {
            paid += if rng.chance(chance) { rng.range(ph::FIND_GLIMMER.0, ph::FIND_GLIMMER.1) } else { 0 };
        }
    }
    paid
}

/// What an enemy of these incidents leaves beside gear: now and then its race's.
pub fn drop(rng: &mut Rng, of: &[u32]) -> Option<u32> {
    let find = FINDS.iter().find(|f| counts::words(of).any(|w| w == f.1))?;
    (rng.range(0, ph::KILL_DROP_OF - 1) < ph::KILL_DROP_FIND).then(|| crate::content::item_hash(find.0)).flatten()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::investment::snapshot::tests::snapshot;

    /// A Dreg's, a Goblin's and a Thrall's incidents.
    const FALLEN: u32 = 812;
    const VEX: u32 = 1183;

    #[test]
    fn ether_seeds_make_the_fallen_pay_for_ten_minutes() {
        assert_eq!(FINDS.map(|f| crate::content::item_hash(f.0)), [Some(3_446_457_162), Some(3_783_295_803), Some(1_043_138_475), Some(1_772_853_454)]);
        let mut s = snapshot();
        let kills = |of, playlist| [Kills { count: 100, of: vec![of], playlist }];
        let paid = |s: &Snapshot, k: &[Kills], now| pay(&s.profile, k, now, &mut Rng::new(5));
        assert_eq!(paid(&s, &kills(FALLEN, 0), 5_000), 0, "nothing used");
        assert!(used(&mut s, 737, None).is_err());
        used(&mut s, 737, Some(5_000)).unwrap();
        assert!((300..900).contains(&paid(&s, &kills(FALLEN, 0), 5_001)), "{}", paid(&s, &kills(FALLEN, 0), 5_001));
        assert_eq!([paid(&s, &kills(VEX, 0), 5_001), paid(&s, &kills(FALLEN, 7), 5_001), paid(&s, &kills(FALLEN, 0), 5_600)], [0; 3], "another race, a match, over");
        assert_eq!(used(&mut s, 737, Some(5_300)).unwrap_err().status, Status::NotAvailable, "one at a time");
        used(&mut s, 743, Some(5_300)).unwrap();
    }

    /// A tester had none after all the kills of many missions (2 January 2027).
    #[test]
    fn a_major_and_an_ultra_pay_without_anything_used() {
        let s = snapshot();
        let paid = |of: u32, playlist| pay(&s.profile, &[Kills { count: 2, of: vec![FALLEN, of], playlist }], 5_000, &mut Rng::new(5));
        for of in [2793, 1744] {
            assert!(counts::words(&[of]).any(|w| ["major", "ultra"].contains(&w)), "{of}");
            assert!((6..=60).contains(&paid(of, 0)), "{of}: {}", paid(of, 0));
            assert_eq!(paid(of, 7), 0, "a match");
        }
        assert_eq!(paid(FALLEN, 0), 0);
    }

    #[test]
    fn an_enemy_leaves_its_own_races() {
        let mut rng = Rng::new(3);
        let mut drops = |of: &[u32]| (0..20_460).filter_map(|_| drop(&mut rng, of)).collect::<Vec<_>>();
        let fallen = drops(&[FALLEN]);
        assert!((90..200).contains(&fallen.len()) && fallen.iter().all(|h| *h == 3_783_295_803), "{}", fallen.len());
        assert!(drops(&[]).is_empty());
    }
}
