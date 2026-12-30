// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
//! What a kill pays, by the enemy and by how far the Guardian is above it. The values and the rules are Project Golden Age's,
//! measured in the original game (`data/social/kill-xp.tsv`, its `docs/state/progression.md`).

use std::collections::HashMap;
use std::sync::OnceLock;

use super::husk::Kills;

const BOSS: u32 = 250;
/// A yellow bar pays twice its kind's value, but at least this, and an Ogre, a Hydra or a Cyclops this.
const MAJOR_LEAST: u32 = 55;
const MAJOR_BIG: u32 = 150;

fn values() -> &'static HashMap<&'static str, u32> {
    static V: OnceLock<HashMap<&'static str, u32>> = OnceLock::new();
    V.get_or_init(|| {
        crate::tables::rows(include_str!("../../data/social/kill-xp.tsv")).map(|r| (r[0], r[1].parse().expect("kill-xp.tsv: a number"))).collect()
    })
}

/// Another Guardian defeated, and a Crucible match played to its end.
const GUARDIAN: u32 = 70;
pub const MATCH: u32 = 2200;

/// What one kill whose report says `of` is worth at the enemy's own level; `unnamed` when the report names no kind of enemy.
fn worth(of: &[u32], unnamed: u32) -> u32 {
    let words: Vec<&str> = super::counts::words(of).collect();
    if words.contains(&"ultra") {
        return BOSS;
    }
    let kind = words.iter().filter_map(|w| values().get(w).copied()).max();
    match kind {
        Some(0) => 0,
        Some(100) if words.contains(&"major") => MAJOR_BIG,
        kind if words.contains(&"major") => (2 * kind.unwrap_or(unnamed)).max(MAJOR_LEAST),
        kind => kind.unwrap_or(unnamed),
    }
}

/// The level XP goes by: the Guardian's own or the one its Light stands for, whichever is higher (5 Light a level up to 40, then 10).
fn standing(level: u32, light: u32) -> u32 {
    level.max(if light <= 200 { light / 5 } else { 40 + (light - 200) / 10 })
}

/// Per mille of a kill's worth for a Guardian standing at `standing` in an activity of `level`.
fn share(standing: u32, level: u32) -> u32 {
    const ABOVE: [u32; 10] = [1000, 1000, 940, 860, 736, 631, 568, 482, 377, 285];
    const BELOW: [u32; 6] = [1000, 1090, 1192, 1295, 1397, 1500]; // measured at one level (1090); five is Golden Age's choice
    if standing >= level {
        ABOVE.get((standing - level) as usize).copied().unwrap_or(250)
    } else {
        BELOW[((level - standing) as usize).min(5)]
    }
}

/// `(to the character and its subclass, to the other equipped items)`: the items take the whole worth. A raid's kills pay nothing.
/// `activity` is its level and its type's name; without one nothing is cut.
pub fn pay(kills: &[Kills], unnamed: u32, activity: Option<(u32, &str)>, level: u32, light: u32) -> (u32, u32) {
    if activity.is_some_and(|(_, kind)| kind.contains("Raid")) {
        return (0, 0);
    }
    let share = activity.filter(|a| a.0 > 0).map_or(1000, |a| share(standing(level, light), a.0));
    kills.iter().fold((0u32, 0u32), |(own, items), k| {
        // never cut: in the Crucible nobody is above anybody
        let (one, share) = if k.playlist != 0 { (GUARDIAN, 1000) } else { (worth(&k.of, unnamed), share) };
        (own.saturating_add((one * share / 1000).saturating_mul(k.count)), items.saturating_add(one.saturating_mul(k.count)))
    })
}

/// What a clear worth `xp` pays: less the further the Guardian is above the activity, never more.
pub fn clear(xp: u32, activity: u32, level: u32, light: u32) -> u32 {
    if activity == 0 { xp } else { xp * share(standing(level, light), activity).min(1000) / 1000 }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn kill(count: u32, of: &[u32]) -> Vec<Kills> {
        vec![Kills { count, of: of.to_vec(), playlist: 0 }]
    }

    #[test]
    fn a_kill_pays_by_its_enemy_and_by_the_level_between_them() {
        let patrol = |level| Some((level, "Patrol"));
        assert_eq!(pay(&kill(3, &[1220]), 20, patrol(20), 20, 100), (60, 60), "three Dregs");
        assert_eq!(pay(&kill(1, &[3631]), 20, patrol(20), 20, 0), (55, 55), "a Knight");
        assert_eq!(pay(&kill(1, &[3631, 2793]), 20, patrol(20), 20, 0), (110, 110), "a yellow one");
        assert_eq!(pay(&kill(1, &[153, 2793]), 20, patrol(20), 20, 0).0, 150, "a yellow Ogre");
        assert_eq!(pay(&kill(1, &[1744]), 20, patrol(20), 20, 0).0, 250, "a boss");
        assert_eq!(pay(&kill(1, &[]), 20, patrol(20), 20, 0).0, 20, "a report that names nobody");
        assert_eq!(pay(&kill(1, &[1737]), 20, patrol(20), 20, 0).0, 0, "a Pike");
        // read in the original: a level 21 Guardian with 128 Light and with 99, against a level 17 Legionary
        assert_eq!(pay(&kill(1, &[1157]), 20, patrol(17), 21, 128), (9, 25));
        assert_eq!(pay(&kill(1, &[1157]), 20, patrol(17), 21, 99), (18, 25));
        assert_eq!(pay(&kill(1, &[1220]), 20, patrol(4), 40, 400), (5, 20), "far above it");
        assert_eq!(pay(&kill(1, &[1220]), 20, patrol(21), 20, 0).0, 21, "one level under it");
        assert_eq!(pay(&kill(1, &[1220]), 20, None, 40, 400), (20, 20));
        assert_eq!(pay(&kill(9, &[1220]), 20, Some((30, "Raid")), 30, 0), (0, 0));
        assert_eq!(pay(&[Kills { count: 2, of: vec![653], playlist: 7 }], 20, Some((1, "Clash")), 40, 400), (140, 140), "two Guardians");
    }

    #[test]
    fn every_kind_with_a_value_is_one_a_report_can_name() {
        let named: std::collections::HashSet<&str> =
            crate::tables::rows(include_str!("../../data/social/kill-kinds.tsv")).flat_map(|r| r[1].split(',')).collect();
        // the Hydra's own incident isn't in this build's registry
        let missing: Vec<&&str> = values().keys().filter(|k| !named.contains(*k)).collect();
        assert_eq!(missing, [&"hydra"]);
    }
}
