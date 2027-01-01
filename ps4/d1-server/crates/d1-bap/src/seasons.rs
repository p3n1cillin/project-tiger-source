// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later

//! The seasonal events: the Festival of the Lost, the Sparrow Racing League, the Dawning and the Crimson Days.
//!
//! The client's own calendar (content 0x80a5e24f) turned each event's flags on once, from October 2015 to January 2017. With
//! today's clock they are all off: the Tower is never decorated, Eva Levante, Amanda Holliday and Lord Shaxx offer none of the
//! events' quests and goods. So the server sends the flags of an event that is on ([`flags`]).
//!
//! ⚠ OURS: every event comes again each year, whole weeks later, in the week nearest to its old date. (52 weeks at a time, as
//! [`crate::trials_weekends`] goes, would have moved the Dawning into the first days of December by now.)
//!
//! In no calendar, so not here: 360 (the Tower `city_tower_fol`; its only date is one week of January 2025), and 382 and 383
//! (`city_tower_queen`; the activity host gives the queen's Tower by the clock, `queens_tower.rs`). 6515 (most of the Dawning's goods) is on for good since 13 December 2016, in the client itself.

/// `(from, until, flags)`, Unix seconds.
type Event = (u64, u64, &'static [u16]);

const EVENTS: [Event; 8] = [
    (1_445_878_800, 1_447_142_400, &[361]),              // Festival of the Lost 2015: its quests and masks
    (1_449_597_600, 1_451_379_600, &[392, 3880]),        // Sparrow Racing 2015: the Tower 4, Amanda Holliday's quests
    (1_449_597_600, 1_450_170_000, &[393]),              // its three weeks; nothing we found reads them
    (1_450_170_000, 1_450_774_800, &[394]),
    (1_450_774_800, 1_451_379_600, &[395]),
    (1_455_040_800, 1_455_613_200, &[4147, 4098, 4099]), // Crimson Days 2016: the Tower 6, Crimson Doubles, Lord Shaxx's quest
    (1_477_386_000, 1_478_595_600, &[6733]),             // Festival of the Lost 2016: the Tower 3, the Iron Temple 552
    (1_481_648_400, 1_483_434_000, &[6516, 5777, 6707]), // the Dawning 2016: the Tower 7, Sparrow Racing with four tracks
];

/// Those a playlist or a launch rule asks for (which Tower, activities 3, 4, 6 and 7; Crimson Doubles, 115; Sparrow Racing, 370): the
/// game reads these in its short flag build, which leaves the account's own list out. On 1 January 2027 every player of Our servers
/// launched the ordinary Tower (1) with 6516 in that list only.
pub const PLAYLISTS: [u16; 5] = [392, 4147, 5777, 6516, 6733];

fn is_on(&(from, until, _): &Event, now: u64) -> bool {
    const WEEK: u64 = 7 * 86_400;
    const YEAR: u64 = 31_556_952; // 365.2425 days
    let years = now.saturating_sub(from) / YEAR;
    // The nearest week can be up to half a week before the year is full.
    [years, years + 1].map(|y| (y * YEAR + WEEK / 2) / WEEK * WEEK).iter().any(|later| (from + later..until + later).contains(&now))
}

/// The flags the server sends at `now` (Unix seconds), none outside the events.
pub fn flags(now: u64) -> Vec<u16> {
    EVENTS.iter().filter(|e| is_on(e, now)).flat_map(|e| e.2).copied().collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    const DAY: u64 = 86_400;

    #[test]
    fn the_dates_are_the_clients_calendar() {
        let calendar = include_str!("../../../../fixtures/56578/activities/playlist-flags.tsv");
        for flag in [392, 4147, 5777, 6516, 6733u16] {
            let e = EVENTS.iter().find(|e| e.2.contains(&flag)).unwrap();
            let row = format!("{flag}\t{}\t{}", e.0, e.1);
            // 5777 is a launch rule's, not a playlist entry's: it has the Dawning's dates.
            assert!(flag == 5777 || calendar.lines().any(|l| l.trim_end() == row), "{row}");
            assert!(flags(e.0).contains(&flag) && !flags(e.0 - 1).contains(&flag) && !flags(e.1).contains(&flag));
        }
    }

    #[test]
    fn the_dawning_is_on_at_new_year_and_ends_on_a_tuesday() {
        // Tuesday 15 December 2026, 17:00 UTC, to Tuesday 5 January 2027, 09:00 UTC.
        let (from, until) = (1_797_354_000, 1_799_139_600);
        let dawning = |now| flags(now).contains(&6516);
        assert!(!dawning(from - 1) && dawning(from) && dawning(until - 1) && !dawning(until));
        assert!(flags(until).is_empty());
    }

    #[test]
    fn every_event_comes_once_a_year_near_its_date() {
        for e in &EVENTS {
            for year in 1..40 {
                let about = e.0 + year * 31_556_952;
                let hours: Vec<u64> = (0..365 * 24).map(|h| about - 180 * DAY + h * 3600).filter(|&t| is_on(e, t)).collect();
                assert!(hours.len() as u64 * 3600 == e.1 - e.0 || hours.len() as u64 * 3600 == e.1 - e.0 + 3600, "{e:?} {year}");
                assert!(hours[0].abs_diff(about) <= 4 * DAY && hours[hours.len() - 1] - hours[0] < e.1 - e.0 + 3600, "{e:?} {year}");
            }
        }
    }
}
