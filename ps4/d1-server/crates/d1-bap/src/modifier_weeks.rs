// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later

//! The week's modifiers: the unlock flags that pick the option sets of the Nightfall, the Heroic strikes, the weekly
//! story lists and the arenas (`ps4/fixtures/56578/activities/modifier-weeks.tsv`, written by `d1-oracle content-tables`).
//!
//! The client turns these flags on by itself from a dated schedule that ends in May 2017. The live game's weeks since are in a
//! table of their own (`live-weeks.tsv`), which goes before the schedule's: the Nightfall's sixty weeks with their strikes, the
//! week's story list, featured raid and Crucible playlist, all of which repeat, and single weeks of what does not. A group of
//! activities starts its weeks over after the last. The responder serves the week's flags, so the Director lists the modifiers;
//! the activity host sends their options and plays the week's strike. Both ask here, and so agree.

/// The committed table.
const TABLE: &str = include_str!("../../../../fixtures/56578/activities/modifier-weeks.tsv");
const LIVE: &str = include_str!("../../../../fixtures/56578/activities/live-weeks.tsv");
const WEEK: i64 = 7 * 86_400;

/// How often `D1_LIVE_WEEKS` is read again.
const REREAD: std::time::Duration = std::time::Duration::from_secs(60);

/// Activities that change together.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Group {
    /// Their indices in the client's activity table.
    pub activities: Vec<u16>,
    /// The first week's reset, in Unix seconds.
    start: i64,
    weeks: Vec<Vec<u16>>,
    /// The live game's own weeks, by their reset; they go before the others.
    seen: Vec<(i64, Vec<u16>)>,
}

impl Group {
    /// The flags that are on at `now` (Unix seconds).
    pub fn flags(&self, now: i64) -> &[u16] {
        let week = (now - self.start).div_euclid(WEEK);
        let seen = self.seen.iter().find(|s| s.0 == self.start + week * WEEK);
        seen.map_or(&self.weeks[week.rem_euclid(self.weeks.len() as i64) as usize], |s| &s.1)
    }
}

/// The flags the client's schedule leaves on for good, and the time of its last entry.
struct Settled {
    since: i64,
    flags: Vec<u16>,
}

fn list(s: &str) -> Vec<u16> {
    s.split(',').filter_map(|v| v.parse().ok()).collect()
}

fn parse(text: &str) -> (Settled, Vec<Group>) {
    let mut settled = Settled { since: i64::MAX, flags: Vec::new() };
    let mut groups: Vec<Group> = Vec::new();
    for line in text.lines() {
        // Comments and the column names have no number in the second column.
        let f: Vec<&str> = line.trim_end().split('\t').collect();
        let &[activities, start, flags] = &f[..] else { continue };
        let Ok(start) = start.parse() else { continue };
        if activities == "*" {
            settled = Settled { since: start, flags: list(flags) };
            continue;
        }
        let activities = list(activities);
        match groups.last_mut().filter(|g| g.activities == activities) {
            Some(g) => g.weeks.push(list(flags)),
            None => groups.push(Group { activities, start, weeks: vec![list(flags)], seen: Vec::new() }),
        }
    }
    (settled, groups)
}

/// The live game's weeks (the kinds are in the table's head) over the schedule's `groups`.
fn with_live(mut groups: Vec<Group>, text: &str) -> Vec<Group> {
    // The groups whose weeks are the table's: those a `cycle` replaced, and the `list`s (true).
    let mut own: Vec<(Vec<u16>, bool, usize)> = Vec::new();
    for line in text.lines() {
        let f: Vec<&str> = line.trim_end().split('\t').collect();
        let &[activities, kind, reset, flags, _] = &f[..] else { continue };
        let Ok(start) = reset.parse() else { continue };
        let (activities, flags, separate) = (list(activities), list(flags), kind == "list");
        let at = own.iter().find(|o| o.0 == activities && o.1 == separate).map(|o| o.2);
        match (kind, at) {
            ("week", Some(at)) => groups[at].seen.push((start, flags)),
            ("cycle" | "list", Some(at)) => groups[at].weeks.push(flags),
            ("cycle" | "list", None) => {
                let new = Group { activities: activities.clone(), start, weeks: vec![flags], seen: Vec::new() };
                let old = groups.iter().position(|g| g.activities == activities).filter(|_| !separate);
                match old {
                    Some(at) => groups[at] = new,
                    None => groups.push(new),
                }
                own.push((activities, separate, old.unwrap_or(groups.len() - 1)));
            }
            _ => panic!("live-weeks.tsv: a week of a group without a cycle before it, or an unknown kind: {line:?}"),
        }
    }
    groups
}

/// `groups` with the `week` lines of a newer live-weeks.tsv before their own. `None` if any line is not as it should be.
fn with_weeks(mut groups: Vec<Group>, text: &str) -> Option<Vec<Group>> {
    let mut any = false;
    for line in text.lines().filter(|l| !l.starts_with('#') && !l.starts_with("activities\t")) {
        let f: Vec<&str> = line.trim_end().split('\t').collect();
        let &[activities, kind, reset, flags, _] = &f[..] else { return None };
        match kind {
            "cycle" | "list" => continue,
            "week" => {}
            _ => return None,
        }
        let (activities, flags, reset) = (list(activities), list(flags), reset.parse::<i64>().ok()?);
        // A group's cycle comes before its list.
        let g = groups.iter_mut().find(|g| g.activities == activities)?;
        let known = g.weeks.iter().flatten().min()?..=g.weeks.iter().flatten().max()?;
        let good = flags.len() == g.weeks[0].len() && flags.is_sorted_by(|a, b| a < b) && flags.iter().all(|f| known.contains(&f));
        if !good || reset.checked_sub(g.start)? % WEEK != 0 {
            return None;
        }
        g.seen.insert(0, (reset, flags));
        any = true;
    }
    any.then_some(groups)
}

type Table = (Settled, Vec<Group>);

fn built_in() -> Table {
    let (settled, groups) = parse(TABLE);
    (settled, with_live(groups, LIVE))
}

/// The committed tables, with the weeks of the file `D1_LIVE_WEEKS` names: a running server takes up a new week from it. A file
/// that is missing or not valid changes nothing.
fn table() -> &'static Table {
    static PARSED: std::sync::OnceLock<Table> = std::sync::OnceLock::new();
    static FILE: std::sync::Mutex<Option<(Option<std::time::Instant>, String, &'static Table)>> = std::sync::Mutex::new(None);
    let Some(path) = std::env::var_os("D1_LIVE_WEEKS").filter(|p| !p.is_empty()) else { return PARSED.get_or_init(built_in) };
    let mut file = FILE.lock().unwrap_or_else(|e| e.into_inner());
    let (read, text, table) = file.get_or_insert_with(|| (None, String::new(), PARSED.get_or_init(built_in)));
    if read.is_none_or(|r| r.elapsed() >= REREAD) {
        *read = Some(std::time::Instant::now());
        if let Some(new) = std::fs::read_to_string(&path).ok().filter(|new| new != text) {
            let (settled, groups) = built_in();
            match with_weeks(groups, &new) {
                // Kept for good: callers hold on to the groups, and the file changes once a week.
                Some(groups) => *table = Box::leak(Box::new((settled, groups))),
                None => println!("D1_LIVE_WEEKS: not a valid table of weeks, the weeks stay as they were"),
            }
            *text = new;
        }
    }
    table
}

/// Every group of the tables, the newest calendar first, then the lists.
pub fn groups() -> &'static [Group] {
    &table().1
}

/// Every flag that is on in the week of `now`.
pub fn flags(now: i64) -> impl Iterator<Item = u16> {
    groups().iter().flat_map(move |g| g.flags(now)).copied()
}

/// The time the week is taken from: a fixed `D1_UNLOCK_CLOCK` (the client's schedule runs on it), else now.
pub fn now() -> i64 {
    let fixed = std::env::var("D1_UNLOCK_CLOCK").ok().and_then(|v| v.trim().parse().ok()).filter(|v| *v != 0);
    fixed.unwrap_or_else(|| {
        std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map_or(0, |d| d.as_secs() as i64)
    })
}

/// The flags the client's schedule leaves on for good.
pub fn always() -> &'static [u16] {
    &table().0.flags
}

/// [`always`] for a client that is served a clock past the schedule's last entry (`D1_UNLOCK_CLOCK`), none for another: these need
/// no place in a list, [`with_week`] leaves them out of a full one.
pub fn settled() -> &'static [u16] {
    let clock = std::env::var("D1_UNLOCK_CLOCK").is_ok_and(|v| !matches!(v.trim(), "" | "0"));
    if clock && now() >= table().0.since { always() } else { &[] }
}

/// `flags` with the week's flags of every group that still fits into `room` entries, whole groups only (half a list
/// would name the wrong modifiers), and the groups left out. Where they don't all fit and the schedule's clock is served
/// as well (`clock`), the flags it turns on by itself need no entry and make room.
pub fn with_week(flags: &[u16], room: usize, now: i64, clock: Option<i64>) -> (Vec<u16>, Vec<&'static Group>) {
    let settled = &table().0;
    let by_itself = |f: &u16| clock.is_some_and(|c| c >= settled.since) && settled.flags.contains(f);
    let whole = fill(flags.to_vec(), room, now);
    if whole.1.is_empty() {
        return whole;
    }
    fill(flags.iter().copied().filter(|f| !by_itself(f)).collect(), room, now)
}

fn fill(mut out: Vec<u16>, room: usize, now: i64) -> (Vec<u16>, Vec<&'static Group>) {
    let mut left = Vec::new();
    for g in groups() {
        let new: Vec<u16> = g.flags(now).iter().copied().filter(|f| !out.contains(f)).collect();
        if out.len() + new.len() <= room {
            out.extend(new);
        } else {
            left.push(g);
        }
    }
    (out, left)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_groups_weeks_start_over_and_its_reset_changes_them() {
        let g = &parse("# x\nactivities\tstart\tflags\n*\t50\t5\n7,8\t1000\t1,2\n7,8\t1000\t3\n9\t1000\t4\n").1[..];
        assert_eq!((g.len(), &g[0].activities[..], &g[1].activities[..]), (2, &[7, 8][..], &[9][..]));
        assert_eq!(g[0].flags(1000), [1, 2]);
        assert_eq!(g[0].flags(1000 + WEEK - 1), [1, 2]);
        assert_eq!(g[0].flags(1000 + WEEK), [3]);
        assert_eq!(g[0].flags(1000 + 2 * WEEK), [1, 2]);
        assert_eq!(g[0].flags(999), [3], "before the first week");
    }

    #[test]
    fn a_live_week_goes_before_its_cycle_and_a_list_beside_it() {
        let (_, old) = parse("7,8\t1000\t1\n9\t1000\t4\n");
        let g = with_live(old, &format!("7,8\tcycle\t2000\t2\tx\n7,8\tcycle\t2000\t3\tx\n7,8\tweek\t{}\t5,6\tx\n7,8\tlist\t2000\t9\tx\n", 2000 + 2 * WEEK));
        assert_eq!(g.len(), 3);
        assert_eq!([0, 1, 2, 3, 4].map(|w| g[0].flags(2000 + w * WEEK).to_vec()), [vec![2], vec![3], vec![5, 6], vec![3], vec![2]]);
        assert_eq!((g[1].flags(2000), g[2].flags(2000)), (&[4][..], &[9][..]));
    }

    /// A later file's weeks are played, its other lines are not needed, and one bad line turns all of it down. With no new week at
    /// all (the source is gone), every later week still plays one of the cycle's.
    #[test]
    fn a_newer_file_adds_weeks_and_a_bad_one_nothing() {
        let next = 1_798_534_800 + WEEK;
        let row = |reset: i64, flags: &str| format!("# x\nactivities\tkind\treset\tflags\twhat\n320,505\tweek\t{reset}\t{flags}\tx\n");
        let of = |groups: &[Group], now| groups.iter().find(|g| g.activities == [320, 505]).unwrap().flags(now).to_vec();
        let old = built_in().1;
        assert_eq!(with_weeks(built_in().1, LIVE).map(|g| of(&g, next - 1)), Some(vec![3438, 3441, 3449]), "the committed file is valid");
        let new = with_weeks(built_in().1, &row(next, "3436,3444,3448")).expect("valid");
        assert_eq!((of(&new, next), of(&new, next - 1), of(&new, next + WEEK)), (vec![3436, 3444, 3448], of(&old, next - 1), of(&old, next + WEEK)));
        for bad in [row(next + 1, "3436,3444,3448"), row(next, "3436,3444"), row(next, "3436,3436,3448"), row(next, "3436,3444,9999"),
            row(next, "3436,x,3448"), row(next, "3436,3444,3448").replace("320,505", "320"), row(next, "3436,3444,3448") + "<html>\n", LIVE.replace("\tweek\t", "\tx\t"), String::new()]
        {
            assert!(with_weeks(built_in().1, &bad).is_none(), "{bad:.200}");
        }
        for g in &old {
            for w in 1..600 {
                let now = 1_798_534_800 + w * WEEK;
                assert!(g.weeks.iter().chain(g.seen.iter().map(|s| &s.1)).any(|f| f == g.flags(now)), "week {w}");
            }
        }
    }

    /// The week of 29 December 2026 as the live game had it, and every week's number of modifiers: five on the Nightfall with its
    /// strike, three besides Heroic on the Heroic strikes, two on the stories, two and a bonus with the bosses at the Elders'.
    #[test]
    fn the_weeks_are_the_live_games() {
        let of = |activity: u16, now| groups().iter().filter(|g| g.activities.contains(&activity)).flat_map(|g| g.flags(now).to_vec()).collect::<Vec<_>>();
        let reset = 1_798_534_800; // 29 December 2026, 09:00 UTC
        for now in [reset, reset + WEEK - 1] {
            assert_eq!(of(627, now), [3418, 3424, 3430, 3431, 6551, 7161], "The Nexus: Berserk, Fresh Troops, Match Game, Small Arms, Epic");
            assert_eq!(of(505, now), [3438, 3441, 3449], "Arc Burn, Catapult, Exposure");
            assert_eq!(of(577, now), [6846, 6848, 6856], "Match Game, Airborne, The Iron Lords");
            assert_eq!(of(333, now), [5465, 5479, 5487, 5490], "the bosses, Berserk, Super Kill Bonus, Juggler");
            assert_eq!((of(623, now), of(361, now)), (vec![6921], vec![5862]), "Vault of Glass, Mayhem Rumble");
        }
        // Dated weekly lists of other years: 13 November 2018 (the lists), 4 July 2017 (The Nexus, with Specialist).
        assert_eq!((of(623, 1_542_099_600), of(366, 1_542_099_600), of(573, 1_542_099_600)[2]), (vec![6921], vec![5806], 6852));
        assert!(of(627, 1_499_158_800).starts_with(&[3423]) && [3432, 6551].iter().all(|f| of(627, 1_499_158_800).contains(f)));
        for w in 0..240 {
            let now = reset + w * WEEK;
            let count = |a, of_these: std::ops::RangeInclusive<u16>| of(a, now).iter().filter(|f| of_these.contains(f)).count();
            assert_eq!((of(627, now).len(), count(627, 3417..=3435) + count(627, 7161..=7162)), (6, 5), "week {w}");
            assert_eq!((of(505, now).len(), of(573, now).len(), count(573, 6832..=6849)), (3, 3, 2), "week {w}");
            assert_eq!((of(333, now).len(), count(333, 5484..=5487), count(333, 5452..=5477)), (4, 1, 1), "week {w}");
        }
    }

    #[test]
    fn a_group_goes_in_whole_or_not_at_all() {
        let now = 1_490_691_600;
        let first = groups()[0].flags(now).len();
        let base = [1u16, 2, 3];
        let (all, left) = with_week(&base, 1000, now, None);
        assert!(left.is_empty());
        assert_eq!(all.len(), 3 + groups().iter().map(|g| g.flags(now).len()).sum::<usize>());
        let (some, left) = with_week(&base, 3 + first, now, None);
        assert_eq!((some.len(), &some[..3]), (3 + first, &base[..]));
        assert_eq!(left.len(), groups().len() - 1);
    }

    /// The default list (`ps4/profiles/lab-base.env`) and the week: what the schedule sets by itself makes room.
    #[test]
    fn with_the_clock_the_default_list_has_room_for_the_strikes_and_the_stories() {
        let profile = include_str!("../../../../profiles/lab-base.env");
        let line = profile.lines().find_map(|l| l.strip_prefix("D1_UNLOCK_FLAGS=")).expect("the default list");
        let base: Vec<u16> = line.split(',').map(|f| f.trim().parse().unwrap()).collect();
        let now = 1_798_450_000; // 28 December 2026
        for w in 0..5 {
            let (out, left) = with_week(&base, 50, now + w * WEEK, Some(now));
            assert!(out.len() <= 50);
            assert!(left.iter().all(|g| !g.activities.iter().any(|a| [627, 505, 573].contains(a))), "week {w}: {left:?}");
            assert!(!out.contains(&419) && out.contains(&98), "419 is the schedule's, 98 is not");
        }
        assert!(with_week(&base, 50, now, None).0.contains(&419), "no clock, no schedule");
        let (out, left) = with_week(&base[..10], 50, now, Some(now));
        assert!(left.is_empty() && out[..10] == base[..10], "with room for all, nothing is left to the schedule");
    }
}
