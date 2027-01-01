// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later

//! The Queen's Wrath: the Tower with the Queen's banners, her ship and Petra Venj at her table.
//!
//! Known, from the content: the Tower has a world of its own for the event (activity 2, `city_tower_queen`), with the same
//! people in its three areas and one more group, Petra's (`0x80C7A053`). The Tower's own list
//! (`playlist-entries.tsv`, playlist 0) offers it while flag 382 or 383 is set, and no calendar sets either. That a launch
//! of the everyday Tower can be served as this one is from Project Golden Age, which saw it in the game.
//!
//! ⚠ OURS: the event ran once, 23 September to 6 October 2014. It comes back on the same days of every year, from and to
//! 09:00 UTC. At any other time `D1_AH_ACTIVITY_REMAP=1:2` shows it.

pub const WORLD: &str = "city_tower_queen";
const INDEX: u16 = 2;
/// The Tower's two activities: its list and the everyday Tower.
const TOWER: [u16; 2] = [0, 1];

/// Whether the event is on at `unix` seconds.
fn on(unix: u64) -> bool {
    let leap = |y: u64| u64::from(y % 4 == 0 && (y % 100 != 0 || y % 400 == 0));
    let (mut day, mut year) = (unix.saturating_sub(9 * 3600) / 86_400, 1970);
    while day >= 365 + leap(year) {
        day -= 365 + leap(year);
        year += 1;
    }
    (265 + leap(year)..=278 + leap(year)).contains(&day)
}

/// The activity the Tower `index` is served as at `unix` seconds.
pub fn served(index: u16, unix: u64) -> u16 {
    if TOWER.contains(&index) && on(unix) { INDEX } else { index }
}

/// The world table's row for the event's Tower, from the everyday Tower's `line`: the same list and start.
pub fn row(line: &str) -> Option<String> {
    let rest = line.strip_prefix("1 ")?.trim_start().strip_prefix("city_tower_default1 ")?;
    Some(format!("{INDEX} {WORLD} {rest}"))
}

/// The everyday Tower's list with Petra's group: her squad with one person in it, as `d1-tower-npcs.py` fills every place.
pub fn list(tower: &str) -> String {
    let squad: String = crate::generated::reef_squad_image().iter().map(|b| format!("{b:02x}")).collect();
    let tag = crate::row_encoders::TAG_SQUAD;
    format!("{}\n0x83105ee7 0x1 0 1 1 0x{tag:08X} {squad}\n0x83105ee7 0x2 1 1 1\n0x83105ee7 0x28 2 1 0\n", tower.trim_end())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn it_is_on_from_23_september_to_6_october_of_every_year() {
        // 23 September 2014, 2027 and 2028 (a leap year), 09:00 UTC.
        for start in [1_411_462_800, 1_821_690_000, 1_853_312_400] {
            let day = 86_400;
            assert_eq!([start - 1, start, start + 14 * day - 1, start + 14 * day].map(on), [false, true, true, false], "{start}");
            assert_eq!([0, 1, 2, 5, 164].map(|i| served(i, start)), [2, 2, 2, 5, 164]);
        }
        assert_eq!(served(1, 1_798_761_600), 1, "1 January 2027");
    }

    /// Every group the list names is one of the event world's own, and Petra's records are the content's.
    #[test]
    fn its_list_is_the_towers_and_petras() {
        let fixture = |name: &str| std::fs::read_to_string(format!("{}/../../../fixtures/56578/{name}", env!("CARGO_MANIFEST_DIR"))).unwrap();
        let (sets, bundles) = (fixture("worlds/slice-sets.tsv"), fixture("worlds/bundles.tsv"));
        let own: Vec<&str> = sets.lines().filter(|l| l.starts_with("city_tower_queen\t")).flat_map(|l| l.split(['\t', ','])).collect();
        let groups: Vec<&str> = bundles.lines().map(|l| l.split('\t').collect::<Vec<_>>()).filter(|f| own.contains(&f[0])).map(|f| f[1]).collect();
        let list = list(&fixture("mission/sensor-clients-city_tower_default1-squads.txt"));
        for l in list.lines().filter(|l| !l.starts_with('#') && !l.is_empty()) {
            assert!(groups.contains(&l.split(' ').next().unwrap()), "{l}");
        }
        assert!(bundles.contains("\t0x83105ee7\t3\t1:0:11 2:1:11 40:2:10"));
        let table = fixture("mission/world-table-cine-live.txt");
        let rows: Vec<String> = table.lines().filter_map(|l| row(&l.split_whitespace().collect::<Vec<_>>().join(" "))).collect();
        assert_eq!(rows.len(), 1, "{rows:?}");
        assert!(crate::worlds::lookup(WORLD).is_some());
    }
}
