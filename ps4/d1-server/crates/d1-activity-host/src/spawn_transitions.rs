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

/// The spawn point for a host move into slice set `region`.
pub fn area(world: &str, region: u32) -> Option<u32> {
    table().get(&(world, region.to_string().as_str())).copied()
}

#[cfg(test)]
mod tests {
    use super::*;

    const POINTS: &str = include_str!("../../../../fixtures/56578/worlds/insertion-points.tsv");
    const SETS: &str = include_str!("../../../../fixtures/56578/worlds/slice-sets.tsv");
    const ACTIVITIES: &str = include_str!("../../../../fixtures/56578/worlds/activities.tsv");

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
            let s = rows(SETS).find(|s| s[0] == world && s[1] == set).unwrap_or_else(|| panic!("{world}: no slice set {set}"));
            let p = rows(POINTS).find(|p| p[0] == s[7] && p[1] == s[8]).unwrap_or_else(|| panic!("{world} {set}: no spawn points"));
            assert!(p[2].split(',').any(|h| h.starts_with(hash)), "{world} {set}: {hash} is not in {}", p[2]);
            if name != "-" {
                let fnv = name.bytes().fold(UNNAMED, |h, b| h.wrapping_mul(0x0100_0193) ^ u32::from(b));
                assert_eq!(format!("0x{fnv:08x}"), hash, "{name}");
            }
            n += 1;
        }
        assert_eq!(n, table().len(), "a malformed or doubled row");
    }

    #[test]
    fn a_mission_without_a_name_has_none() {
        assert!(start("mission_pug").is_some());
        assert_eq!(area("mission_pug", 8), start("mission_pug"));
        assert_eq!(start("city_tower_default1"), None);
        assert_eq!(area("mission_pug", 0), None);
    }
}
