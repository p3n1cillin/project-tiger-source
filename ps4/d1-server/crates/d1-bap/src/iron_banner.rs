// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later

//! The weeks of the Iron Banner, and what its vendor has in each.
//!
//! The client's own calendar (content 0x80a5e24f) turns the event's flags on for a week about once a month, Tuesday evening to
//! Tuesday 09:00 UTC, up to 8 August 2017. With today's clock they are all off: the Iron Temple never turns to the event's
//! world, where its vendor stands, and she would have nothing to sell. So the server sends the week's flags ([`flags`]).
//!
//! ⚠ OURS: the calendar's last year is played again and again, 52 weeks at a time, as [`crate::trials_weekends`] does.

/// The event itself: the Temple's playlist (397) turns from activity 398 to 399, Lord Saladin offers In Pursuit of Light.
pub const ON: u16 = 3916;

/// `(from, until, flags)` of the calendar's last year, Unix seconds: the match type (3918 Control, 3919 Clash, 3920, 3921, 3922
/// Rift), two kinds of armour (3923 to 3927) and two weapons (3928 to 3937).
const EVENTS: [(u64, u64, [u16; 5]); 11] = [
    (1_471_366_800, 1_471_942_800, [3919, 3924, 3926, 3931, 3932]),
    (1_475_600_400, 1_476_176_400, [3921, 3923, 3925, 3928, 3932]),
    (1_478_628_000, 1_479_200_400, [3918, 3924, 3927, 3929, 3936]),
    (1_481_047_200, 1_481_619_600, [3922, 3925, 3926, 3930, 3934]),
    (1_484_676_000, 1_485_248_400, [3919, 3923, 3924, 3933, 3937]),
    (1_488_304_800, 1_488_877_200, [3921, 3926, 3927, 3931, 3935]),
    (1_491_930_000, 1_492_506_000, [3918, 3923, 3925, 3928, 3932]),
    (1_494_349_200, 1_494_925_200, [3920, 3924, 3927, 3929, 3936]),
    (1_496_768_400, 1_497_344_400, [3921, 3925, 3926, 3930, 3934]),
    (1_499_187_600, 1_499_763_600, [3920, 3923, 3924, 3933, 3937]),
    (1_501_606_800, 1_502_182_800, [3918, 3926, 3927, 3931, 3935]),
];

/// The flags the server sends at `now` (Unix seconds): [`ON`], the match type and the stock in a week of the event, none between two.
pub fn flags(now: u64) -> Vec<u16> {
    let then = now - crate::trials_weekends::years_back(now, EVENTS[EVENTS.len() - 1].1);
    let event = EVENTS.iter().find(|e| (e.0..e.1).contains(&then));
    event.map(|e| [&[ON][..], &e.2].concat()).unwrap_or_default()
}

/// When the newest event that has begun by `now` began: the standing with the Iron Banner is of that one alone.
pub fn began(now: u64) -> u64 {
    let back = crate::trials_weekends::years_back(now, EVENTS[EVENTS.len() - 1].1);
    match EVENTS.iter().rev().find(|e| e.0 <= now - back) {
        Some(e) => e.0 + back,
        None => (EVENTS[EVENTS.len() - 1].0 + back).saturating_sub(crate::trials_weekends::YEAR),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::BTreeSet;

    /// What the client's calendar has for its playlists, out of the same content.
    #[test]
    fn the_weeks_are_the_clients_calendar() {
        let rows = || include_str!("../../../../fixtures/56578/activities/playlist-flags.tsv").lines().filter_map(|l| {
            let f: Vec<&str> = l.split('\t').collect();
            Some((f[0].parse::<u16>().ok()?, f.get(1)?.parse::<u64>().ok()?, f.get(2)?.parse::<u64>().ok()?))
        });
        let ours: Vec<(u64, u64)> = EVENTS.iter().map(|e| (e.0, e.1)).collect();
        assert!(rows().filter(|r| r.0 == ON).map(|r| (r.1, r.2)).collect::<Vec<_>>().ends_with(&ours));
        for (flag, from, _) in rows().filter(|r| [3918, 3919, 3922].contains(&r.0) && r.1 >= EVENTS[0].0) {
            assert!(EVENTS.iter().any(|e| e.0 == from && e.2[0] == flag), "{flag} at {from}");
        }
    }

    #[test]
    fn the_last_year_comes_again_with_every_piece_in_it() {
        assert_eq!(flags(1_475_600_400), [ON, 3921, 3923, 3925, 3928, 3932]);
        let hours = |from: u64| (0..52 * 7 * 24).map(move |h| from + h * 3600);
        let year: Vec<Vec<u16>> = hours(1_798_750_800).map(flags).collect(); // from 31 December 2026, 21:00 UTC
        assert_eq!(hours(1_798_750_800 + 3 * crate::trials_weekends::YEAR).map(flags).collect::<Vec<_>>(), year);
        let all: BTreeSet<u16> = year.iter().flatten().copied().collect();
        assert_eq!(all, [ON].into_iter().chain(3918..=3937).collect());
        // Tuesday 5 January 2027, 18:00 UTC, for a week.
        assert!(flags(1_799_171_999).is_empty());
        assert_eq!(flags(1_799_172_000), [ON, 3919, 3923, 3924, 3933, 3937]);
        assert!(flags(1_799_744_400).is_empty());
        // The event before it, then its own, for all four weeks; and over the years' seam it never goes back.
        assert_eq!([1_799_171_999, 1_799_172_000, 1_799_744_400].map(began), [1_795_543_200, 1_799_172_000, 1_799_172_000]);
        let all: Vec<u64> = hours(1_798_750_800).chain(hours(1_798_750_800 + crate::trials_weekends::YEAR)).map(began).collect();
        assert!(all.is_sorted() && all.iter().collect::<BTreeSet<_>>().len() == 2 * EVENTS.len() + 1);
    }
}
