// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later

//! What each playlist can launch, from the client's own playlist definitions.
//!
//! Every playlist activity of build 56578 carries a list (`d1-oracle content-tables` writes them all to
//! `ps4/fixtures/56578/activities/playlist-entries.tsv`): an activity, how often it comes up against the others (0: never), the
//! mode it is played in, and which unlock flags it waits for. The client is told which one it is: the global activity state
//! names the playlist and the entry's place in the list, and 56578 `0x3DD170` takes the mode from there (respawns, scoreboard,
//! announcer). A playlist of several modes (Freelance, Classic, Inferno 3v3) is right only with that place.
//!
//! **Flags.** An entry that waits for a flag is offered while the flag is set: one the server serves (`D1_UNLOCK_FLAGS`), one the
//! content's calendar (`playlist-flags.tsv`) set for good, or the week's. Trials of Osiris has one flag for each map and the
//! calendar one weekend for each flag, up to October 2017. ⚠ OURS: that calendar's last year is played again and again, 52
//! weeks at a time, so that every week has the map its week had; between two weekends the next one's is on.

use std::collections::{HashMap, HashSet};
use std::path::Path;
use std::sync::OnceLock;

const TABLE: &str = include_str!("../../../../fixtures/56578/activities/playlist-entries.tsv");
const FLAGS: &str = include_str!("../../../../fixtures/56578/activities/playlist-flags.tsv");

/// One entry of a playlist.
#[derive(Clone, Debug, PartialEq)]
struct Entry {
    place: i32,
    weight: f32,
    activity: u16,
    activity_hash: u32,
    mode: u32,
    /// The unlock expression it waits for, in the content's own order (`{op, operand}`; 1 flag, 2 not, 3 or, 4 and).
    needs: Vec<(u8, u32)>,
}

/// What a launched playlist became.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash)]
pub struct Picked {
    /// The playlist's own activity index and the entry's place in its list, as the client looks them up.
    pub playlist: u16,
    pub entry: i32,
    /// The map.
    pub activity: u16,
    /// The mode's name hash.
    pub mode: u32,
}

/// The playlists' entries and the calendar of the flags they wait for.
#[derive(Debug, Default)]
pub struct PlaylistEntries {
    lists: HashMap<u32, (u16, Vec<Entry>)>,
    /// When each flag is set, by the content's calendar; no end: for good.
    dates: HashMap<u16, Vec<(u64, Option<u64>)>>,
    /// The flags the server serves as set.
    set: HashSet<u16>,
}


fn rows(text: &str) -> impl Iterator<Item = Vec<&str>> {
    text.lines().filter(|l| l.starts_with(|c: char| c.is_ascii_digit())).map(|l| l.trim_end_matches('\r').split('\t').collect())
}

/// Whether an unlock expression (postfix, the client's machine: `director::eval` in d1-responder) holds with the flags `on` says
/// are set; no expression always does. `None`: an op the playlists of build 56578 do not use.
fn holds(needs: &[(u8, u32)], on: &dyn Fn(u16) -> bool) -> Option<bool> {
    let mut st: Vec<i64> = Vec::new();
    for &(op, n) in needs {
        let v = match op {
            1 => i64::from(u16::try_from(n).is_ok_and(on)),
            2 => i64::from(st.pop()? == 0),
            11 => i64::from(n as i32),
            3 | 4 | 12 => {
                let (b, a) = (st.pop()?, st.pop()?);
                i64::from(match op {
                    3 => a != 0 || b != 0,
                    4 => a != 0 && b != 0,
                    _ => a > b,
                })
            }
            _ => return None,
        };
        st.push(v);
    }
    match st[..] {
        [] if needs.is_empty() => Some(true),
        [v] => Some(v != 0),
        _ => None,
    }
}

/// Every playlist of the client's table.
fn committed() -> &'static PlaylistEntries {
    static ALL: OnceLock<PlaylistEntries> = OnceLock::new();
    ALL.get_or_init(|| PlaylistEntries::parse(TABLE, FLAGS, &|_| true, HashSet::new()).expect("the committed playlist table"))
}

/// The hashes of the activities `playlist` can launch, in its order; none if it is no playlist.
pub fn members(playlist: u32) -> Vec<u32> {
    committed().lists.get(&playlist).map(|(_, list)| list.iter().map(|e| e.activity_hash).collect()).unwrap_or_default()
}

/// The flags the responder serves at this moment: `D1_UNLOCK_FLAGS`, the Iron Banner's and the seasonal events'.
fn served_flags() -> HashSet<u16> {
    let mut set: HashSet<u16> = std::env::var("D1_UNLOCK_FLAGS").unwrap_or_default().split(',').filter_map(|f| f.trim().parse().ok()).collect();
    // shortcut: as the responder serves them at this moment; a host that stays up into or out of the Iron Banner's week or a
    // seasonal event keeps the Iron Temple and the Tower it started with.
    let now = u64::try_from(d1_bap::modifier_weeks::now()).unwrap_or(0);
    set.extend(d1_bap::iron_banner::flags(now).into_iter().chain(d1_bap::seasons::flags(now)));
    set
}

/// The activities of `playlist` whose flags the server serves now.
pub fn served_now(playlist: u32) -> Vec<u16> {
    let set = served_flags();
    let list = committed().lists.get(&playlist).map(|(_, list)| &list[..]).unwrap_or_default();
    list.iter().filter(|e| holds(&e.needs, &|f| set.contains(&f)) == Some(true)).map(|e| e.activity).collect()
}

/// The week of `activity` at `now` (unix seconds), where its playlist lists it alone, once for each week: the place of the entry the
/// content's calendar has on. The Challenge of the Elders (337, 338) is the only one: which bosses it has, and beside them its
/// modifiers ([`d1_bap::modifier_weeks`]), go by it. The calendar has sixteen weeks; after them it starts over, as a player's guide to
/// the sixteenth says it did, and as the modifiers do.
pub fn week(activity: u16, now: i64) -> Option<u32> {
    let all = committed();
    let (_, list) = all.lists.values().find(|(_, list)| list.len() > 1 && list.iter().all(|e| e.activity == activity))?;
    let dated: Vec<(i32, i64, i64)> = list.iter()
        .filter_map(|e| match e.needs[..] {
            [(1, flag)] => {
                let &(from, until) = all.dates.get(&u16::try_from(flag).ok()?)?.first()?;
                Some((e.place, from as i64, until? as i64))
            }
            _ => None,
        })
        .collect();
    let (first, last) = (dated.iter().map(|d| d.1).min()?, dated.iter().map(|d| d.2).max()?);
    let then = first + (now - first).rem_euclid(last - first);
    dated.iter().find(|(_, from, until)| (*from..*until).contains(&then)).and_then(|d| u32::try_from(d.0).ok())
}

impl PlaylistEntries {
    /// The lists of the playlists `wanted` says yes to; `set` are the flags the server serves.
    pub fn parse(entries: &str, flags: &str, wanted: &dyn Fn(u32) -> bool, set: HashSet<u16>) -> Result<Self, String> {
        let hash = |s: &str| u32::from_str_radix(s.trim_start_matches("0x"), 16).map_err(|_| format!("bad hash {s:?}"));
        let mut out = Self { set, ..Self::default() };
        for f in rows(entries) {
            let bad = || format!("playlist entry {f:?}");
            let [playlist, id, place, weight, activity, activity_hash, mode, needs] = f[..] else { return Err(bad()) };
            let id = hash(id)?;
            if !wanted(id) {
                continue;
            }
            let needs = needs.split(',').filter(|o| *o != "-").map(|o| {
                let (op, n) = o.split_once(':').ok_or_else(bad)?;
                Ok((op.parse().map_err(|_| bad())?, n.parse().map_err(|_| bad())?))
            });
            let list = out.lists.entry(id).or_insert((playlist.parse().map_err(|_| bad())?, Vec::new()));
            list.1.push(Entry {
                place: place.parse().map_err(|_| bad())?,
                weight: weight.parse().map_err(|_| bad())?,
                activity: activity.parse().map_err(|_| bad())?,
                activity_hash: hash(activity_hash)?,
                mode: hash(mode)?,
                needs: needs.collect::<Result<_, String>>()?,
            });
        }
        for f in rows(flags) {
            let bad = || format!("playlist flag {f:?}");
            let [flag, from, until] = f[..] else { return Err(bad()) };
            let until = if until == "-" { None } else { Some(until.parse().map_err(|_| bad())?) };
            out.dates.entry(flag.parse().map_err(|_| bad())?).or_default().push((from.parse().map_err(|_| bad())?, until));
        }
        Ok(out)
    }

    /// `playlist-entries.tsv` and `playlist-flags.tsv` in `dir` (the activity framework's folder).
    pub fn load(dir: &Path, wanted: &dyn Fn(u32) -> bool) -> Result<Self, String> {
        let read = |name: &str| {
            let p = dir.join(name);
            std::fs::read_to_string(&p).map_err(|e| format!("{}: {e}", p.display()))
        };
        Self::parse(&read("playlist-entries.tsv")?, &read("playlist-flags.tsv")?, wanted, served_flags())
    }

    /// Every list: the playlist's hash and index, and for each entry in the client's order its activity, its weight and whether
    /// what it waits for holds with the flags the server serves.
    #[allow(clippy::type_complexity)]
    pub fn lists(&self) -> impl Iterator<Item = (u32, u16, Vec<(u16, f32, bool)>)> + '_ {
        let on = |f: u16| self.set.contains(&f);
        self.lists.iter().map(move |(hash, (index, list))| {
            (*hash, *index, list.iter().map(|e| (e.activity, e.weight, holds(&e.needs, &on).unwrap_or(false))).collect())
        })
    }

    pub fn len(&self) -> usize {
        self.lists.len()
    }

    pub fn is_empty(&self) -> bool {
        self.lists.is_empty()
    }

    /// The flags of the week `now` is in, out of those `list` waits for: the calendar's last year over again.
    fn weeks_flags(&self, list: &[Entry], now: u64) -> HashSet<u16> {
        let flags: HashSet<u16> = list.iter().flat_map(|e| &e.needs).filter(|(op, _)| *op == 1).map(|(_, n)| *n as u16).collect();
        let dates = || flags.iter().flat_map(|f| self.dates.get(f).into_iter().flatten().filter_map(|&(from, until)| Some((*f, from, until?))));
        let Some(last) = dates().map(|(_, _, until)| until).max() else { return HashSet::new() };
        let then = now - d1_bap::trials_weekends::years_back(now, last);
        let Some(end) = dates().map(|(_, _, until)| until).filter(|until| *until > then).min() else { return HashSet::new() };
        dates().filter(|(_, _, until)| *until == end).map(|(f, _, _)| f).collect()
    }

    /// What `playlist` plays on the host that `salt` stands for, at `now` (unix seconds): the same for everybody who joins it.
    pub fn pick(&self, playlist: u32, salt: u64, now: u64) -> Option<Picked> {
        let (index, list) = self.lists.get(&playlist)?;
        let week = self.weeks_flags(list, now);
        let on = |f: u16| {
            self.set.contains(&f) || week.contains(&f) || self.dates.get(&f).is_some_and(|d| d.iter().any(|(from, until)| until.is_none() && *from <= now))
        };
        let offered: Vec<&Entry> = list.iter().filter(|e| e.weight > 0.0 && holds(&e.needs, &on) == Some(true)).collect();
        let all: f64 = offered.iter().map(|e| f64::from(e.weight)).sum();
        let mut at = (salt.wrapping_mul(0x9E37_79B9_7F4A_7C15) >> 32) as f64 / f64::from(u32::MAX) * all;
        let e = offered.iter().find(|e| {
            at -= f64::from(e.weight);
            at <= 0.0
        });
        e.or(offered.last()).map(|e| Picked { playlist: *index, entry: e.place, activity: e.activity, mode: e.mode })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    use d1_bap::trials_weekends::YEAR;

    const DAY: u64 = 24 * 3600;
    const NIGHTFALL: u32 = 0xA085_18F5; // 627, the Age of Triumph's

    #[test]
    fn conditions_are_postfix() {
        let of = |s: &str| s.split(',').map(|o| o.split_once(':').unwrap()).map(|(o, n)| (o.parse().unwrap(), n.parse().unwrap())).collect::<Vec<(u8, u32)>>();
        let on = |s: &str| holds(&of(s), &|f| f < 10);
        assert_eq!((holds(&[], &|_| false), on("1:3"), on("1:3,2:0")), (Some(true), Some(true), Some(false)));
        assert_eq!((on("1:3,1:30,3:4294967295"), on("1:3,1:30,4:4294967295")), (Some(true), Some(false)));
        assert_eq!((on("1:3,11:0,12:4294967295"), on("1:30,11:0,12:4294967295")), (Some(true), Some(false)), "a flag above 0");
        assert_eq!((on("4:0"), on("9:1"), on("1:3,1:4")), (None, None, None));
    }

    #[test]
    fn a_playlists_members_are_its_entries_in_order() {
        let nightfall = members(NIGHTFALL);
        assert_eq!((nightfall.len(), nightfall[0]), (16, 0x0C0C_D45D));
        assert!(members(1).is_empty(), "no playlist");
    }

    /// The Challenge of the Elders: the weeks that reports of 2016 name, then the same again, always with that week's modifiers.
    #[test]
    fn the_elders_week_is_the_calendars_and_its_modifiers_are_the_same_weeks() {
        const FIRST: i64 = 1_460_451_600; // 12 April 2016, 09:00 UTC
        const WEEK: i64 = 7 * DAY as i64;
        // 19 April, 17 May and 26 July 2016 (tools/script-host/tools/arena-gen/elder-weeks.mjs)
        assert_eq!([1_461_056_400, 1_463_475_600, 1_469_523_600].map(|t| week(337, t)), [Some(1), Some(5), Some(15)]);
        assert_eq!((week(337, FIRST - 1), week(337, FIRST + 16 * WEEK - 1), week(337, FIRST + 16 * WEEK)), (Some(15), Some(15), Some(0)));
        let modifiers = d1_bap::modifier_weeks::groups().iter().find(|g| g.activities.contains(&333)).expect("its modifiers");
        for day in 0..2 * 16 * 7 {
            let now = FIRST + 550 * WEEK + day * DAY as i64 + 3600;
            let w = week(338, now).expect("a week");
            assert_eq!(week(337, now), Some(w));
            assert_eq!(modifiers.flags(now), modifiers.flags(FIRST + i64::from(w) * WEEK), "week {w}");
        }
        assert_eq!((week(131, FIRST), week(275, FIRST)), (None, None), "nothing else has its weeks this way");
    }

    #[test]
    fn a_list_says_which_entries_hold() {
        let e = "7\t0x10\t0\t1\t131\t0xa\t0xc1\t1:5\n7\t0x10\t1\t0.5\t132\t0xb\t0xc1\t1:6\n7\t0x10\t2\t0\t133\t0xc\t0xc1\t-\n";
        let p = PlaylistEntries::parse(e, "", &|_| true, HashSet::from([5])).unwrap();
        assert_eq!(p.lists().collect::<Vec<_>>(), [(0x10, 7, vec![(131, 1.0, true), (132, 0.5, false), (133, 0.0, true)])]);
        assert_eq!(committed(&[]).lists().count(), 84);
    }

    fn fixtures() -> std::path::PathBuf {
        Path::new(env!("CARGO_MANIFEST_DIR")).join("../../../fixtures/56578")
    }

    fn committed(set: &[u16]) -> PlaylistEntries {
        let read = |n: &str| std::fs::read_to_string(fixtures().join("activities").join(n)).unwrap();
        PlaylistEntries::parse(&read("playlist-entries.tsv"), &read("playlist-flags.tsv"), &|_| true, set.iter().copied().collect()).unwrap()
    }

    #[test]
    fn an_entry_comes_up_by_its_weight_and_never_with_none() {
        let e = "7\t0x10\t0\t1\t131\t0xa\t0xc1\t-\n7\t0x10\t1\t0\t132\t0xb\t0xc1\t-\n7\t0x10\t2\t3\t133\t0xc\t0xc2\t-\n8\t0x20\t0\t1\t9\t0xd\t0xc3\t-\n";
        let p = PlaylistEntries::parse(e, "", &|h| h == 0x10, HashSet::new()).unwrap();
        assert_eq!((p.len(), p.pick(0x20, 1, 0)), (1, None), "only what is wanted");
        let mut n = HashMap::new();
        for salt in 0..4000u64 {
            *n.entry(p.pick(0x10, salt, 0).unwrap()).or_insert(0) += 1;
        }
        let of = |entry, activity, mode| n.get(&Picked { playlist: 7, entry, activity, mode }).copied().unwrap_or(0);
        assert_eq!(n.len(), 2, "{n:?}");
        assert!((900..1100).contains(&of(0, 131, 0xc1)) && (2900..3100).contains(&of(2, 133, 0xc2)), "{n:?}");
        assert_eq!(p.pick(0x10, 77, 0), p.pick(0x10, 77, 5), "everybody on one host gets the same");
    }

    #[test]
    fn an_entry_waits_for_its_flags() {
        let e = "7\t0x10\t0\t1\t1\t0xa\t0xc1\t1:5,1:6,4:4294967295\n7\t0x10\t1\t1\t2\t0xb\t0xc1\t1:5,1:7,3:4294967295\n7\t0x10\t2\t1\t3\t0xb\t0xc1\t1:5,2:0\n";
        let maps = |set: &[u16], now| {
            let p = PlaylistEntries::parse(e, "7\t100\t-\n", &|_| true, set.iter().copied().collect()).unwrap();
            let mut v: Vec<u16> = (0..200).filter_map(|s| p.pick(0x10, s, now)).map(|p| p.activity).collect();
            v.sort_unstable();
            v.dedup();
            v
        };
        assert_eq!(maps(&[], 50), [3]);
        assert_eq!(maps(&[], 100), [2, 3], "the calendar set 7 for good");
        assert_eq!(maps(&[5], 50), [2]);
        assert_eq!(maps(&[5, 6], 50), [1, 2]);
    }

    /// Trials: one map at a time, the one its weekend had, a year of weeks later again.
    #[test]
    fn trials_plays_the_weekends_of_its_last_year_again() {
        let p = committed(&[]);
        const TRIALS: u32 = 0xC0C6_E343;
        // Friday 14 October 2016, 18:00 UTC: Skyline.
        let friday = 1_476_468_000;
        let maps = |now| (0..50).map(|s| p.pick(TRIALS, s, now).unwrap().activity).collect::<HashSet<u16>>();
        let map = |now| {
            let v = maps(now);
            assert_eq!(v.len(), 1, "{v:?}");
            v.into_iter().next().unwrap()
        };
        assert_eq!(map(friday), 375);
        assert_eq!(map(friday - 2 * DAY), 375, "the Wednesday before");
        assert_ne!(map(friday + 5 * DAY), 375);
        for years in 1..12 {
            assert_eq!(map(friday + years * YEAR), 375, "{years} years on");
        }
        // The responder shows what the host plays, at any time.
        for hour in (0..52 * 7 * 24u64).step_by(5) {
            let now = friday + 10 * YEAR + hour * 3600;
            let shown: HashSet<u16> = d1_bap::trials_weekends::at(now).maps.into_iter().collect();
            assert_eq!(maps(now), shown, "{now}");
        }
        // Two weekends of that year had several maps: six at the end of April, three in June.
        let several: Vec<(u64, usize)> = (0..52).map(|w| (w, maps(friday + 10 * YEAR + w * 7 * DAY).len())).filter(|(_, n)| *n > 1).collect();
        assert_eq!(several, [(27, 6), (34, 3)]);
    }

    /// Every Crucible playlist of the committed tables becomes a map that is served, in a mode the match host has.
    #[test]
    fn every_crucible_playlist_finds_its_maps_and_modes() {
        let data: crate::pvp::CrucibleData = serde_json::from_str(&std::fs::read_to_string(fixtures().join("activities/crucible.json")).unwrap()).unwrap();
        let maps: HashSet<u16> = std::fs::read_to_string(fixtures().join("scripts/crucible-activities.txt")).unwrap()
            .lines().filter(|l| !l.starts_with('#')).map(|l| l.split(' ').next().unwrap().parse().unwrap()).collect();
        let p = committed(&[833]);
        let mut seen = 0;
        for d in &data.playlists {
            let Some((index, list)) = p.lists.get(&d.hash) else { continue };
            seen += 1;
            assert!((98..=129).contains(index) || (343..=373).contains(index), "{index}");
            for e in list {
                assert!(maps.contains(&e.activity) && data.mode_of_record(e.mode).is_some(), "{} {e:?}", d.name);
            }
            for salt in 0..200 {
                let got = p.pick(d.hash, salt, 1_798_000_000 + salt * 40_000).unwrap_or_else(|| panic!("{}: nothing to play", d.name));
                let e = &list[got.entry as usize];
                assert_eq!((got.playlist, got.activity, got.mode, e.weight > 0.0), (*index, e.activity, e.mode, true));
            }
        }
        assert_eq!(seen, 62, "the Director's Crucible playlists of its last two years");
    }
}
