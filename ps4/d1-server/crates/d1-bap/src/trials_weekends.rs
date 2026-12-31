// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later

//! The Trials of Osiris weekends: when they are open and which map each one has.
//!
//! The client's playlist (activity 350, `playlist-entries.tsv`) waits for one unlock flag for each map, and its calendar
//! (`playlist-flags.tsv`) sets one a weekend, Friday 17:00 to Tuesday 09:00 UTC, up to 3 October 2017. With today's clock all
//! of them are off and the Director shows no Trials, so the server has to send the weekend's flag ([`flags`]). The match
//! host takes the map from here as well, so both always mean the same one.
//!
//! ⚠ OURS: the calendar's last year is played again and again, 52 weeks at a time, so every weekend has the map its week had.
//! Two weekends of it have several maps (six in April, three in June); the host draws one of them for each match.

use std::sync::OnceLock;

const ENTRIES: &str = include_str!("../../../../fixtures/56578/activities/playlist-entries.tsv");
const CALENDAR: &str = include_str!("../../../../fixtures/56578/activities/playlist-flags.tsv");
/// The current Trials of Osiris playlist. The other one (104) has the maps of the calendar before October 2016.
const PLAYLIST: &str = "350";
const WEEK: u64 = 7 * 86_400;
/// 52 whole weeks: the same weekday a year on.
pub const YEAR: u64 = 52 * WEEK;
/// What Brother Vance asks for besides, before he sells a Passage: 397 was the weekend in the calendar up to September 2016,
/// 6831 is in no calendar.
pub const VANCE: [u16; 2] = [6831, 397];

/// One weekend, the one that is on or the next.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Weekend {
    /// Unix seconds.
    pub from: u64,
    pub until: u64,
    /// The maps' activity indexes.
    pub maps: Vec<u16>,
}

fn rows(text: &'static str) -> impl Iterator<Item = Vec<&'static str>> {
    text.lines().filter(|l| l.starts_with(|c: char| c.is_ascii_digit())).map(|l| l.trim_end_matches('\r').split('\t').collect())
}

/// `(flag, map)` of the playlist's entries, in its order.
fn maps() -> &'static [(u16, u16)] {
    static ALL: OnceLock<Vec<(u16, u16)>> = OnceLock::new();
    ALL.get_or_init(|| {
        rows(ENTRIES).filter(|r| r[0] == PLAYLIST).filter_map(|r| Some((r[7].strip_prefix("1:")?.parse().ok()?, r[4].parse().ok()?))).collect()
    })
}

/// `(from, until, map)` of every weekend of the calendar.
fn calendar() -> &'static [(u64, u64, u16)] {
    static ALL: OnceLock<Vec<(u64, u64, u16)>> = OnceLock::new();
    ALL.get_or_init(|| {
        rows(CALENDAR).filter_map(|r| {
            let map = maps().iter().find(|m| r[0].parse() == Ok(m.0))?.1;
            Some((r[1].parse().ok()?, r[2].parse().ok()?, map))
        }).collect()
    })
}

/// How far to go back from `now` to be in a calendar that ends at `last`: whole years, none before its end.
pub fn years_back(now: u64, last: u64) -> u64 {
    if now < last { 0 } else { ((now - last) / YEAR + 1) * YEAR }
}

/// The weekend `now` (Unix seconds) is in, or the next one.
pub fn at(now: u64) -> Weekend {
    let last = calendar().iter().map(|w| w.1).max().unwrap_or(0);
    let back = years_back(now, last);
    let end = calendar().iter().map(|w| w.1).filter(|until| *until > now - back).min().unwrap_or(last);
    let same: Vec<_> = calendar().iter().filter(|w| w.1 == end).collect();
    let from = same.iter().map(|w| w.0).min().unwrap_or(end) + back;
    let maps = same.iter().map(|w| w.2).collect();
    Weekend { from, until: end + back, maps }
}

/// The unlock flags the server sends for Trials at `now`: Vance's and the maps' on a weekend, none between two.
pub fn flags(now: u64) -> Vec<u16> {
    let w = at(now);
    if now < w.from {
        return Vec::new();
    }
    VANCE.into_iter().chain(maps().iter().filter(|m| w.maps.contains(&m.1)).map(|m| m.0)).collect()
}

/// Every flag [`flags`] may name.
pub fn is_ours(flag: u16) -> bool {
    VANCE.contains(&flag) || maps().iter().any(|m| m.0 == flag)
}

#[cfg(test)]
mod tests {
    use super::*;

    const HOUR: u64 = 3600;
    /// Friday 14 October 2016, 17:00 UTC: Skyline.
    const SKYLINE: u64 = 1_476_464_400;

    #[test]
    fn a_weekend_opens_on_friday_and_closes_on_tuesday_every_week_from_now_on() {
        assert_eq!((maps().len(), calendar().len()), (24, 60));
        assert_eq!(at(SKYLINE), Weekend { from: SKYLINE, until: SKYLINE + 88 * HOUR, maps: vec![375] });
        // Ten years from the calendar's end: 1 January 1970 was a Thursday.
        let mut from = 0;
        for week in 0..520u64 {
            let now = 1_507_021_200 + week * WEEK;
            let w = at(now);
            assert!(!w.maps.is_empty() && now < w.from && w.from - now < WEEK, "{week}: {w:?}");
            assert_eq!(((w.from / HOUR) % 168, w.until - w.from), (24 + 17, 88 * HOUR), "{week}: Friday 17:00 to Tuesday 09:00");
            assert!(from == 0 || w.from == from + WEEK, "{week}: no weekend is left out");
            from = w.from;
            let n = flags(w.from).len();
            assert!(n == 2 + w.maps.len() && flags(w.until - 1).len() == n, "{week}");
            assert!(flags(w.from - 1).is_empty() && flags(w.until).is_empty(), "{week}: closed between two");
        }
    }

    #[test]
    fn the_flags_are_the_maps_own() {
        assert_eq!(flags(SKYLINE + 5 * YEAR), [6831, 397, 5799]);
        assert!(flags(SKYLINE).into_iter().all(is_ours) && !is_ours(3914));
    }
}
