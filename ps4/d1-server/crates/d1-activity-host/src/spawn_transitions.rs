// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later

//! The spawn point a mission names for its start and for the areas the host moves the party to.
//!
//! An area holds several named sets of spawn points (`insertion-points.tsv`, from the packages). The client picks the set
//! whose name the server sends: beside the start region in `global_activity_state`, and in the group's slice-set request.
//! Without a name it takes `default`, which in an area several missions share can be another mission's place (King of the
//! Mountain started at the summit, where its last fight is). `spawn-transitions.tsv` holds the names we know.

use std::collections::HashMap;
use std::sync::OnceLock;

/// FNV-1 of the empty name: the client takes the area's default spawn points.
pub const UNNAMED: u32 = 0x811C_9DC5;

const TABLE: &str = include_str!("../../../../fixtures/56578/worlds/spawn-transitions.tsv");

fn table() -> &'static HashMap<(&'static str, &'static str), u32> {
    static T: OnceLock<HashMap<(&'static str, &'static str), u32>> = OnceLock::new();
    T.get_or_init(|| {
        TABLE
            .lines()
            .filter(|l| !l.starts_with('#'))
            .filter_map(|l| {
                let mut f = l.split('\t');
                let key = (f.next()?, f.next()?);
                Some((key, u32::from_str_radix(f.next()?.strip_prefix("0x")?, 16).ok()?))
            })
            .collect()
    })
}

/// The spawn point the mission starts at.
pub fn start(world: &str) -> Option<u32> {
    table().get(&(world, "start")).copied()
}

/// The spawn point the mission starts at, if slice set `region` is where it starts.
pub fn start_area(world: &str, region: u32) -> Option<u32> {
    let region = region.to_string();
    let starts_there = |l: &str| {
        let mut f = l.split('\t').skip(4);
        f.next() == Some(world) && f.next() == Some(region.as_str())
    };
    start(world).filter(|_| ACTIVITIES.lines().any(starts_there))
}

/// The spawn point a script phase names for its move, by the FNV-1 of the phase's name. Two phases of one area can name
/// different points (the Heart's arena in The Black Garden, after its cutscene).
pub fn phase(world: &str, name_hash: u32) -> Option<u32> {
    table().iter().find(|((w, p), _)| *w == world && p.starts_with("phase:") && fnv1(&p[6..]) == name_hash).map(|(_, h)| *h)
}

/// `D1_AH_SCRIPTS_START_POINT=INDEX:HASH[,...]` (lab, beside `D1_AH_SCRIPTS_START_PHASE`): the spawn point a run that starts
/// at a later script phase lands on, by its name's hash. Each checkpoint of a raid has its own in one and the same area
/// (the Gorgons' start and their exit in Vault of Glass), and the area's first or unnamed set is whichever comes.
/// It holds for the activity's landing with or without a later start phase, and only with `D1_AH_SPAWN_TRANSITIONS=1`.
pub fn start_point(activity: u16) -> Option<u32> {
    static T: OnceLock<HashMap<u16, u32>> = OnceLock::new();
    T.get_or_init(|| parse_start_points(&std::env::var("D1_AH_SCRIPTS_START_POINT").unwrap_or_default())).get(&activity).copied()
}

fn parse_start_point(pair: &str) -> Option<(u16, u32)> {
    let (index, hash) = pair.split_once(':')?;
    let hash = hash.trim();
    let hash = hash.strip_prefix("0x").or_else(|| hash.strip_prefix("0X")).unwrap_or(hash);
    Some((index.trim().parse().ok()?, u32::from_str_radix(hash, 16).ok()?))
}

fn parse_start_points(text: &str) -> HashMap<u16, u32> {
    text.split(',')
        .map(str::trim)
        .filter(|pair| !pair.is_empty())
        .filter_map(|pair| {
            let entry = parse_start_point(pair);
            if entry.is_none() {
                tracing::warn!("D1_AH_SCRIPTS_START_POINT: {pair:?} is not ACTIVITY:HASH (a spawn point's name hash, hexadecimal): left out");
            }
            entry
        })
        .collect()
}

fn fnv1(name: &str) -> u32 {
    name.bytes().fold(UNNAMED, |h, b| h.wrapping_mul(0x0100_0193) ^ u32::from(b))
}

/// The spawn point for a host move into slice set `region`.
pub fn area(world: &str, region: u32) -> Option<u32> {
    table().get(&(world, region.to_string().as_str())).copied()
}

const ACTIVITIES: &str = include_str!("../../../../fixtures/56578/worlds/activities.tsv");
const POINTS: &str = include_str!("../../../../fixtures/56578/worlds/insertion-points.tsv");
const SETS: &str = include_str!("../../../../fixtures/56578/worlds/slice-sets.tsv");
const DEFAULT: &str = "0x2ea8fb98"; // FNV-1 of `default`

/// Whether slice set `region` has no spawn point of the name `point` and does have a `default`, which the client then has to
/// be sent to unnamed: with the unknown name it picks another set (the bunker of Fallen S.A.B.E.R., entered as `0x1a528d50`:
/// after a wipe at the boss the team stood outside his shut door, lab 1 Jan 2027). False for an area the packages don't list.
pub fn is_no_point(world: &str, region: u32, point: u32) -> bool {
    let rows = |t: &'static str| t.lines().filter(|l| !l.starts_with('#')).map(|l| l.split('\t').collect::<Vec<_>>());
    let region = region.to_string();
    let Some(set) = rows(SETS).find(|s| s.len() > 8 && s[0] == world && s[1] == region) else { return false };
    let Some(area) = rows(POINTS).find(|p| p.len() > 2 && p[0] == set[7] && p[1] == set[8]) else { return false };
    let has = |name: &str| area[2].split(',').any(|h| h.starts_with(name));
    has(DEFAULT) && !has(&format!("{point:#010x}"))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn an_entrance_without_a_spawn_point_is_known() {
        assert_eq!(format!("{:#010x}", fnv1("default")), DEFAULT);
        assert!(is_no_point("strike_reliquary", 40, 0x1a52_8d50));
        assert!(!is_no_point("strike_reliquary", 128, 0x63a8_0d62), "the way into Mind A is a spawn point");
        assert!(!is_no_point("no_such_world", 40, 0x1a52_8d50));
    }

    #[test]
    fn a_later_start_names_its_own_point() {
        let t = parse_start_points("12:0xF8658987, 13:e2207c3b,14,x:1,15:zz");
        assert_eq!((t.len(), t.get(&12), t.get(&13)), (2, Some(&0xF865_8987), Some(&0xE220_7C3B)));
        assert!(parse_start_points("").is_empty());
    }

    fn rows(t: &'static str) -> impl Iterator<Item = Vec<&'static str>> {
        t.lines().filter(|l| !l.starts_with('#')).map(|l| l.split('\t').collect())
    }

    /// Every name is a spawn point the packages hold in the very area it is sent for, and a known name hashes to its value.
    #[test]
    fn every_name_is_a_spawn_point_of_its_area() {
        let mut n = 0;
        for r in rows(TABLE).skip(1).filter(|r| r.len() == 5) {
            let (world, set, hash, name) = (r[0], r[1], r[2], r[3]);
            let set = if set == "start" {
                rows(ACTIVITIES).find(|a| a[4] == world).unwrap_or_else(|| panic!("{world}: no activity"))[5]
            } else {
                set
            };
            // A phase's area is its script's `@phase(name, area)`.
            let area = set.strip_prefix("phase:").map(|p| script_area(world, p));
            let holds = |s: &Vec<&str>| rows(POINTS).any(|p| p[0] == s[7] && p[1] == s[8] && p[2].split(',').any(|h| h.starts_with(hash)));
            let mut sets = rows(SETS).filter(|s| s[0] == world && area.map_or(s[1] == set, |a| u32::from_str_radix(&s[5][2..], 16) == Ok(a)));
            assert!(sets.any(|s| holds(&s)), "{world} {set}: {hash} is not a spawn point there");
            if name != "-" {
                assert_eq!(format!("0x{:08x}", fnv1(name)), hash, "{name}");
            }
            n += 1;
        }
        assert_eq!(n, table().len(), "a malformed or doubled row");
    }

    /// An area with neither an unnamed nor a `default` set puts the party at whichever set comes (The Iron Tomb's coast), so a
    /// mission that starts in one has to name its point. Left: two whose recorded start is a film (slice set 161, 25).
    #[test]
    fn a_start_without_a_default_point_is_named() {
        let mut left: Vec<&str> = rows(ACTIVITIES)
            .skip(1)
            .filter(|a| start(a[4]).or_else(|| area(a[4], a[5].parse().ok()?)).is_none())
            .filter(|a| {
                let Some(set) = rows(SETS).find(|s| s[0] == a[4] && s[1] == a[5]) else { return false };
                let Some(p) = rows(POINTS).find(|p| p[0] == set[7] && p[1] == set[8]) else { return false };
                p[2] != "-" && !p[2].contains(DEFAULT) && !p[2].contains("0x811c9dc5")
            })
            .map(|a| a[4])
            .collect();
        left.sort_unstable();
        left.dedup();
        assert_eq!(left, ["act_venus_m01_engineering", "mission_darksnow"]);
    }

    /// The region hash of the area the script plays `phase` in.
    fn script_area(world: &str, phase: &str) -> u32 {
        let f = format!("{}/../../../scripts/56578/{world}/es/{world}/{world}.es", env!("CARGO_MANIFEST_DIR"));
        let es = std::fs::read_to_string(&f).unwrap_or_else(|e| panic!("{f}: {e}"));
        let line = es.lines().find(|l| l.starts_with(&format!("@phase(\"{phase}\""))).unwrap_or_else(|| panic!("{world}: no phase {phase}"));
        let area = line.split([',', ')']).nth(1).unwrap_or_else(|| panic!("{line}")).trim().trim_matches('"');
        area.strip_prefix("0x").map_or_else(|| fnv1(area), |h| u32::from_str_radix(h, 16).unwrap())
    }

    #[test]
    fn a_phase_names_its_own_spawn_point() {
        let hopdown = fnv1("phase_lowergarden_hopdown");
        assert_eq!(phase("act_mars_m07_lowergarden", hopdown), Some(fnv1("m07_hopdown")));
        assert_eq!(phase("mission_pug", hopdown), None);
    }

    /// #1991, #2000: after the film the party stands at the temple's gate, not on the hill, where the area's `default` is.
    #[test]
    fn the_film_at_the_temples_gate_leaves_the_party_there() {
        assert_eq!(phase("act_moon_m5_strength", fnv1("phase_goto_strength")), Some(fnv1("moon_m5_post_cutscene")));
        assert_eq!(phase("act_moon_m1_launchtubes", fnv1("phase_door_launchtubes")), Some(0x8787_515c), "the recording's");
    }

    #[test]
    fn a_mission_without_a_name_has_none() {
        assert!(start("mission_pug").is_some());
        assert_eq!(area("mission_pug", 8), start("mission_pug"));
        assert_eq!(start("city_tower_default1"), None);
        assert_eq!(area("mission_pug", 0), None);
        // A wipe in the first area goes back to the start (Blighted Chalice: the platform, not behind the first door).
        assert_eq!(start_area("strike_kingpin", 112), start("strike_kingpin"));
        assert_eq!(start_area("strike_kingpin", 8), None);
    }
}
