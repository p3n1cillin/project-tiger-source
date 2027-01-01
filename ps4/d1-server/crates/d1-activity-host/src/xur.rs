// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later

//! Xûr's weekend, and which of his places he stands at.
//!
//! Known, from the game's own rows: he has seven places. The Tower's three areas each have a squad of his with two
//! members, and a member is a place (`sq_boulevard_vendor_black_market__vendor_door`); the Reef's cast has one squad.
//! Known, from the recordings of the original: a squad of his that is not there still counts its two places, with
//! nobody at either (`mission/tower-people.tsv`), so a place is one of the squad value's body-count cells.
//! Players' word for it (Destinypedia, "Xûr"): "randomly at one of six locations in the Tower or one location in the
//! Vestian Outpost".
//!
//! ⚠ STAND-IN: which place a weekend had was the original servers' choice and is in no data. Here each weekend moves
//! him on to another one, all alike in chance, the same on every server of ours.

use crate::event_times::Dice;
use crate::row_encoders::TAG_SQUAD;

/// One of his places: member `cell` of squad `squad` in the cast group `group`.
#[derive(Debug, PartialEq, Eq)]
pub struct Place {
    pub name: &'static str,
    group: u32,
    squad: i16,
    cell: usize,
}

/// The Reef's: `xur_squad` of its cast, which `social_ambient` places. Its second member has no name in the rows.
pub static REEF: Place = Place { name: "reef", group: crate::social_ambient::REEF_GROUP, squad: REEF_SQUAD, cell: 0 };
pub const REEF_SQUAD: i16 = 19;

/// The Tower's six in the order of the rows: Tower North, the plaza's level, the hangar's.
pub static TOWER: [Place; 6] = [
    Place { name: "door", group: 0x8d3f_1166, squad: 38, cell: 0 },
    Place { name: "rail", group: 0x8d3f_1166, squad: 38, cell: 1 },
    Place { name: "mentors", group: 0x8cc3_1436, squad: 41, cell: 0 },
    Place { name: "shaxx", group: 0x8cc3_1436, squad: 41, cell: 1 },
    Place { name: "hunter", group: 0x19d4_3443, squad: 38, cell: 0 },
    Place { name: "hangar", group: 0x19d4_3443, squad: 38, cell: 1 },
];

impl Place {
    /// The value of his squad with him at this place: the stand-in squad (`generated::reef_squad_image`) with both of its
    /// cells counted, as the original's were.
    pub fn value(&self) -> Vec<u8> {
        let mut image = crate::generated::reef_squad_image();
        image[0x2C..0x30].copy_from_slice(&2u32.to_le_bytes());
        image[0x30..0x34].fill(0);
        image[0x30 + 2 * self.cell] = 1;
        image
    }

    /// A sensor list with him at this place. `None`: the list has no row for it.
    pub fn stand(&self, list: &str) -> Option<String> {
        let row = format!("{:#010x} 0x1 {} ", self.group, self.squad);
        list.lines().any(|l| l.starts_with(&row)).then(|| {
            let value: String = self.value().iter().map(|b| format!("{b:02x}")).collect();
            let him = format!("{row}1 1 0x{TAG_SQUAD:08X} {value}");
            list.lines().map(|l| if l.starts_with(&row) { him.as_str() } else { l }).collect::<Vec<_>>().join("\n")
        })
    }
}

/// The number of the weekend `unix_seconds` falls in, Friday to Sunday 09:00 UTC. The same hours as d1-responder's
/// `vendors::schedule`, which reads the Friday from the game's own tables.
fn weekend(unix_seconds: u64) -> Option<u64> {
    const HOUR: u64 = 3600;
    const WEEK: u64 = 7 * 24 * HOUR;
    // 1 January 1970 was a Thursday: its Friday 09:00 is hour 33.
    let since = unix_seconds + WEEK - 33 * HOUR;
    (since % WEEK < 48 * HOUR).then_some(since / WEEK)
}

/// Where he stands then, `None` outside his weekend. Never the same place on two weekends in a row. `reef`: the Reef is
/// one of his places.
fn place(unix_seconds: u64, reef: bool) -> Option<&'static Place> {
    let places = TOWER.len() + usize::from(reef);
    let on = |at: usize, week: u64| (at + 1 + Dice(week).below(places as u64 - 1) as usize) % places;
    let at = (0..=weekend(unix_seconds)?).fold(0, on);
    Some(TOWER.get(at).unwrap_or(&REEF))
}

/// Where he stands now. The Reef counts only where its people are served (`D1_AH_REEF_AMBIENT`).
/// `D1_AH_XUR_PLACE=<a place's name>` puts him there on any day, to look at it; he sells on his weekend alone.
pub fn now() -> Option<&'static Place> {
    let reef = crate::social_ambient::enabled();
    if let Some(asked) = std::env::var("D1_AH_XUR_PLACE").ok().filter(|v| !v.trim().is_empty()) {
        let found = TOWER.iter().chain(reef.then_some(&REEF)).find(|p| p.name == asked.trim());
        if found.is_none() {
            tracing::warn!("D1_AH_XUR_PLACE={asked}: no such place of Xûr's here");
        }
        return found;
    }
    let now = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).ok()?;
    place(now.as_secs(), reef)
}

#[cfg(test)]
mod tests {
    use super::*;

    const WEEK: u64 = 7 * 24 * 3600;
    /// Saturday 7 November 2026, 12:00 UTC.
    const SATURDAY: u64 = (20764 * 24 + 12) * 3600;

    fn fixture(name: &str) -> String {
        let dir = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../../fixtures/56578");
        std::fs::read_to_string(dir.join(name)).unwrap_or_else(|e| panic!("{name}: {e}"))
    }

    #[test]
    fn he_is_there_from_friday_to_sunday() {
        // Friday 6 November 2026. The recordings have nobody there on the Thursday before, and him on the Saturday.
        let at = |day: u64, hour: u64| place(((20763 + day) * 24 + hour) * 3600, true).is_some();
        assert_eq!([at(0, 8), at(0, 9), at(1, 13), at(2, 8), at(2, 9), at(6, 16)], [false, true, true, true, false, false]);
    }

    #[test]
    fn he_moves_every_weekend_and_comes_to_every_place() {
        for reef in [true, false] {
            let year: Vec<&Place> = (0..52).map(|w| place(SATURDAY + w * WEEK, reef).unwrap()).collect();
            assert!(year.windows(2).all(|w| w[0] != w[1]), "the same place twice running");
            assert!(TOWER.iter().all(|p| year.contains(&p)), "a place he never comes to");
            assert_eq!(year.contains(&&REEF), reef);
            // All weekend long at the one place.
            assert_eq!(place(SATURDAY - 24 * 3600, reef), place(SATURDAY + 20 * 3600, reef));
        }
    }

    /// A place is the squad's member of that number: the member rows follow their squad's in the cell's order.
    #[test]
    fn the_places_are_the_ones_the_rows_name() {
        let people = fixture("mission/tower-people.tsv");
        let name = |group: u32, kind: u8, index: i16| -> Option<&str> {
            let row = format!("{group:#010x}\t{kind:#x}\t{index}\t");
            people.lines().find_map(|l| l.strip_prefix(&row)).and_then(|l| l.split('\t').next())
        };
        // Tower North's door is the one member without a recorded row.
        for p in &TOWER[1..] {
            let member = name(p.group, 2, p.squad + 1 + p.cell as i16).expect("a recorded member");
            assert!(member.ends_with(&format!("vendor_black_market__vendor_{}", p.name)), "{}: {member}", p.name);
        }
        // Where the recordings have nobody, the value counts both places and nobody at either.
        for p in &TOWER[2..] {
            let row = format!("{:#010x}\t0x1\t{}\t", p.group, p.squad);
            let empty = people.lines().find(|l| l.starts_with(&row)).unwrap().split('\t').nth(5).unwrap();
            assert_eq!(&empty[2 * 0x2C..2 * 0x34], "0200000000000000");
        }
    }

    #[test]
    fn he_stands_at_one_place_of_the_tower_and_nowhere_else() {
        // The list the Tower is served with: Tower North's by hand, and his rows of the other two areas.
        let hand = fixture("mission/sensor-clients-city_tower_default1-squads.txt");
        let list = format!("{hand}0x8cc31436 0x1 41 1 1 0x8080071E 00\n0x19d43443 0x1 38 1 1 0x8080071E 00\n0x19d43443 0x1 3 1 1\n");
        let his = |list: &str| -> Vec<(u32, i16, Vec<u8>)> {
            list.lines()
                .filter_map(|l| d1_oracle::sensor::SensorClientRef::parse_line(l.split('#').next().unwrap()))
                .filter(|c| c.name_i8 == 1 && TOWER.iter().any(|p| (p.group, p.squad) == (c.name_hash, c.name_sub)))
                .filter_map(|c| Some((c.name_hash, c.name_sub, c.a_value?.1)))
                .filter(|(_, _, v)| v.len() > 0x34)
                .collect()
        };
        assert!(his(&list).is_empty(), "nobody in the week");
        for p in &TOWER {
            let there = p.stand(&list).expect("the Tower has the place");
            let found = his(&there);
            let [(group, squad, value)] = &found[..] else { panic!("{}: not one of him", p.name) };
            assert_eq!((*group, *squad), (p.group, p.squad));
            let cells = [u16::from_le_bytes([value[0x30], value[0x31]]), u16::from_le_bytes([value[0x32], value[0x33]])];
            assert_eq!((value[0x2C], cells[p.cell], cells[1 - p.cell]), (2, 1, 0), "{}", p.name);
            // Every other row is as it was.
            assert_eq!(there.lines().zip(list.lines()).filter(|(a, b)| a != b).count(), 1);
            assert_eq!(there.lines().count(), list.lines().count());
        }
        assert_eq!(REEF.stand(&list), None, "the Reef's row is not in the Tower");
    }
}
