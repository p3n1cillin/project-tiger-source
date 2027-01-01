// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later

//! The seasonal events' Towers (activities 2 to 7), with the ordinary Tower's people in them.
//!
//! Known (56578 content): an event's Tower is a world of its own with the same five areas, and its bundles name the same
//! vendors, civilians, performances and objectives, most of them in the same rows. Some bundles are copies under another group:
//! the hangar of the Sparrow Racing League's and the Dawning's, and all three areas of the Festival of the Lost's. There the
//! performances' rows come later, and the plaza has a squad more before Eris Morn.
//!
//! Inferred: everybody does there what the recordings of the ordinary Tower show ([`list`] gives each row the value of the one
//! with its name). The Festival's extra squad (`sq_plaza_temp`) stays empty, as it is in the recordings of a build that had it.
//!
//! ⚠ OURS: the Dawning's own objects on the plaza (six lanterns, four sweeper bots) all stand, at their first place. What the
//! original had for its snow (`fx_snow`), its tree and dumpling devices (`ds_tree`, `dumpling_enable_device`) and the Festival's
//! smoke (`ho_smoke`) is in no data, so those rows carry no value.

use std::collections::HashMap;

use crate::generated::{Client, GeneratedWorlds};
use crate::row_encoders::{object_at, KIND_OBJECT, TAG_OBJECT};

/// The Tower's playlist (activity 0): which Tower it is depends on the events' flags.
pub const PLAYLIST: u32 = 0x8AE8_DA69;

/// The world whose people the others have.
pub const ORDINARY: &str = "city_tower_default1";

const NORTH: u32 = 0x8d3f_1166;
const PLAZA: u32 = 0x8cc3_1436;
const HANGAR: u32 = 0x19d4_3443;
const DAWNING_OBJECTS: u32 = 0x12d7_ceb6;
const PERFORMANCE: u8 = 0x28;

/// Whether `world` is a Tower of an event.
pub fn is_variant(world: &str) -> bool {
    world.starts_with("city_tower_") && world != ORDINARY
}

/// The ordinary Tower's row with the name that row `index` has in a variant's `group`. `None`: it has no such row.
fn ordinary(group: u32, kind: u8, index: i16) -> Option<(u32, i16)> {
    let (own, performances) = match group {
        0xd339_3a72 => (NORTH, 76),
        0x88ab_9421 => (HANGAR, 14),
        0x228f_7337 => (HANGAR, 0),
        0x37e3_6902 => (PLAZA, 67),
        _ => return Some((group, index)),
    };
    let back = match (own, kind, index) {
        (_, PERFORMANCE, _) => performances,
        (PLAZA, 1 | 2, 44..=46) => return None,
        (PLAZA, _, 47..) => 3,
        _ => 0,
    };
    Some((own, index - back))
}

/// The rows of a world: `(group, row)`.
pub type Rows = Vec<(u32, Client)>;

/// The rows of all areas of `world`.
pub fn rows(worlds: &GeneratedWorlds, world: &str) -> Rows {
    let mut rows = Rows::new();
    for (group, c) in worlds.slice_sets(world).into_iter().flat_map(|s| worlds.sensor_clients(world, s)) {
        if !rows.iter().any(|(g, o)| (*g, o.kind, o.index) == (group, c.kind, c.index)) {
            rows.push((group, c));
        }
    }
    rows
}

/// The sensor list of the variant with these [`rows`], those the ordinary Tower's list `tower` has with their values.
pub fn list(rows: &[(u32, Client)], tower: &str) -> String {
    let mut values: HashMap<(u32, u8, i16), &str> = HashMap::new();
    for line in tower.lines().map(|l| l.split('#').next().unwrap_or("").trim()) {
        if let (Some(c), Some((at, _))) = (d1_oracle::sensor::SensorClientRef::parse_line(line), line.match_indices(' ').nth(4)) {
            values.insert((c.name_hash, c.name_i8, c.name_sub), &line[at..]);
        }
    }
    let mut out = format!("# generated, with the people of {ORDINARY}\n");
    for &(group, c) in rows {
        let held = ordinary(group, c.kind, c.index).and_then(|(g, i)| values.get(&(g, c.kind, i))).map(|v| v.to_string());
        let stands = || {
            let image: String = object_at(1, 0, true).iter().map(|b| format!("{b:02x}")).collect();
            format!(" {TAG_OBJECT:#010x} {image}")
        };
        let value = held.or_else(|| ((group, c.kind) == (DAWNING_OBJECTS, KIND_OBJECT)).then(stands)).unwrap_or_default();
        let has_a = u8::from(c.has_a || !value.is_empty());
        out += &format!("{group:#010x} {:#x} {} {has_a} {}{value}\n", c.kind, c.index, u8::from(c.has_b));
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;
    use d1_oracle::sensor::SensorClientRef;

    fn clients(list: &str) -> HashMap<(u32, u8, i16), SensorClientRef> {
        list.lines().filter_map(SensorClientRef::parse_line).map(|c| ((c.name_hash, c.name_i8, c.name_sub), c)).collect()
    }

    /// The list the servers give the ordinary Tower, out of the same fixtures (`tools/ps4_setup/d1-tower-npcs.py`): the hand
    /// list of Tower North, and what the recordings have for everybody.
    fn tower(root: &std::path::Path) -> String {
        let read = |name: &str| std::fs::read_to_string(root.join("mission").join(name)).unwrap();
        let people: String = read("tower-people.tsv").lines().filter(|l| l.starts_with("0x"))
            .map(|l| l.split('\t').collect::<Vec<_>>())
            .map(|f| format!("{} {} {} 1 1 {} {}\n", f[0], f[1], f[2], f[4], f[5]))
            .collect();
        read("sensor-clients-city_tower_default1-squads.txt") + &people
    }

    #[test]
    fn every_event_has_everybody_of_the_ordinary_tower() {
        let root = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../../fixtures/56578");
        let worlds = GeneratedWorlds::load(&root.join("worlds")).unwrap();
        let tower = tower(&root);
        let ours = clients(&tower);
        let own = clients(&list(&rows(&worlds, ORDINARY), &tower));
        let valued = |r: &HashMap<(u32, u8, i16), SensorClientRef>, kind: u8| {
            let mut v: Vec<Vec<u8>> = r.values().filter(|c| c.name_i8 == kind).filter_map(|c| Some(c.a_value.clone()?.1)).collect();
            v.sort();
            v
        };
        assert!(ours.iter().all(|(k, c)| own[k].a_value == c.a_value), "the ordinary Tower's own rows are all in the world table");
        for world in ["queen", "harvest", "srl", "fol", "crimson", "chalice"].map(|w| format!("city_tower_{w}")) {
            assert!(is_variant(&world));
            let there = clients(&list(&rows(&worlds, &world), &tower));
            for kind in [1, 2, 3, 12, PERFORMANCE] {
                assert_eq!(valued(&there, kind), valued(&own, kind), "{world}: rows of kind {kind}");
            }
            let objects = valued(&there, KIND_OBJECT).len() - valued(&own, KIND_OBJECT).len();
            assert_eq!(objects, if world.ends_with("chalice") { 10 } else { 0 }, "{world}");
        }
        let festival = clients(&list(&rows(&worlds, "city_tower_harvest"), &tower));
        assert_eq!(festival[&(0x37e3_6902, 1, 47)].a_value, own[&(PLAZA, 1, 44)].a_value, "Eris Morn");
        assert!(festival[&(0x37e3_6902, 1, 44)].a_value.is_none(), "nobody in the extra squad");
    }

    #[test]
    fn xur_has_his_places_in_every_event() {
        let root = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../../fixtures/56578");
        let worlds = GeneratedWorlds::load(&root.join("worlds")).unwrap();
        let tower = tower(&root);
        for place in &crate::xur::TOWER {
            let with_him = place.stand(&tower).unwrap();
            for world in ["city_tower_harvest", "city_tower_chalice"] {
                let changed = list(&rows(&worlds, world), &with_him).lines().zip(list(&rows(&worlds, world), &tower).lines()).filter(|(a, b)| a != b).count();
                assert_eq!(changed, 1, "{world}: {}", place.name);
            }
        }
    }
}
