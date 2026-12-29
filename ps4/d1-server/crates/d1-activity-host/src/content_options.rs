// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later

//! `D1_AH_CONTENT_OPTIONS=1`: the options the game's content gives an activity, its modifiers among them (#2148).
//!
//! An activity definition names a tag of options and a list of option sets, each with a requirement on unlock flags
//! (`+0x88` and `+0x78`; exported as `activity-options.json` and `activity-rule-programs.json`). Arc Burn is two floats of
//! 2.0, Epic an enumeration and two numbers of the level rule, and so on. The client reads these tags for the Director's
//! list of modifiers only (56578 `0x9D90D0`). What it plays by is the option table it builds as an activity starts
//! (`0x417B00`), from its game mode's options and from the list in the server's global activity state: so the host has
//! to send them there. The rest is the client's: damage, recharge, ammunition, shields, radar and enemy ranks all look
//! their option up in that table (`0x118870`).
//!
//! A strike launched from a playlist has the playlist's options too: only the playlist has the Nightfall's modifiers.
//! Which sets the week picks says [`d1_bap::modifier_weeks`].

use std::collections::HashMap;
use std::sync::OnceLock;

use crate::messages::OptionValue;

const OPTIONS: &str = include_str!("../../../../fixtures/56578/activities/activity-options.json");
const PROGRAMS: &str = include_str!("../../../../fixtures/56578/characters/activity-rule-programs.json");

/// The rules of a darkness zone: respawn there alone and in a fireteam, revival there, and the mark where one died.
/// They hold the dead down until the host's wipe, and go with the activity's own rules (`D1_AH_OWN_RULES`): without
/// those nobody stands up again after a wipe (#1784).
const DARKNESS: [u32; 4] = [0x11FE_C628, 0x7C28_580C, 0xD0FB_01B3, 0x6FE1_4F01];

#[derive(serde::Deserialize)]
struct Table<T> {
    data: Vec<T>,
}

#[derive(serde::Deserialize)]
struct Tag {
    tag: u32,
    options: Vec<Entry>,
}

#[derive(serde::Deserialize)]
struct Entry {
    name_hash: u32,
    #[serde(rename = "type")]
    class: u32,
    value: serde_json::Value,
}

#[derive(serde::Deserialize)]
struct Activity {
    index: u16,
    hash: u32,
    /// `0xFFFFFFFF`: none.
    options: u32,
    option_sets: Vec<Set>,
}

#[derive(serde::Deserialize)]
struct Set {
    /// `(opcode, operand)`: 1 reads a flag, 2 turns the result round.
    requirement: Vec<(u8, u32)>,
    tag: u32,
}

impl Set {
    /// Whether the week's flags pick it. The other flags are a player's own, which the host does not know: a set that
    /// asks for one (or for its absence) stays out.
    fn holds(&self, week: &[u16]) -> bool {
        match self.requirement[..] {
            [] => true,
            [(1, flag)] => week.iter().any(|f| u32::from(*f) == flag),
            _ => false,
        }
    }
}

struct Content {
    tags: HashMap<u32, Vec<(u32, OptionValue)>>,
    activities: HashMap<u16, Activity>,
}

fn content() -> &'static Content {
    static CONTENT: OnceLock<Content> = OnceLock::new();
    CONTENT.get_or_init(|| {
        let tags: Table<Tag> = serde_json::from_str(OPTIONS).expect("the committed activity options");
        let activities: Table<Activity> = serde_json::from_str(PROGRAMS).expect("the committed activity rules");
        let value = |e: Entry| OptionValue::of_content(e.class, &e.value).map(|v| (e.name_hash, v));
        Content {
            tags: tags.data.into_iter().map(|t| (t.tag, t.options.into_iter().filter_map(value).collect())).collect(),
            activities: activities.data.into_iter().map(|a| (a.index, a)).collect(),
        }
    })
}

/// `D1_AH_CONTENT_OPTIONS=1`.
pub fn enabled() -> bool {
    std::env::var("D1_AH_CONTENT_OPTIONS").is_ok_and(|v| v.trim() == "1")
}

/// The options of `activity`, launched from the activity with the hash `launched` (a playlist, or itself), at `now`
/// (Unix seconds). The playlist's follow the activity's, a set follows the definition's own tag, and a later value of an
/// option replaces an earlier one, as in the client's table. `own_rules`: with those of [`DARKNESS`].
pub fn of(activity: u16, launched: Option<u32>, now: i64, own_rules: bool) -> Vec<(u32, OptionValue)> {
    let c = content();
    let week: Vec<u16> = d1_bap::modifier_weeks::groups().iter().flat_map(|g| g.flags(now)).copied().collect();
    let playlist = launched.and_then(|h| c.activities.values().find(|a| a.hash == h)).filter(|a| a.index != activity);
    let mut out: Vec<(u32, OptionValue)> = Vec::new();
    for a in c.activities.get(&activity).into_iter().chain(playlist) {
        let sets = a.option_sets.iter().filter(|s| s.holds(&week)).map(|s| s.tag);
        for &(name, value) in std::iter::once(a.options).chain(sets).filter_map(|t| c.tags.get(&t)).flatten() {
            if DARKNESS.contains(&name) && !own_rules {
                continue;
            }
            match out.iter_mut().find(|o| o.0 == name) {
                Some(o) => o.1 = value,
                None => out.push((name, value)),
            }
        }
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    const NIGHTFALL: u32 = 0xA085_18F5; // 627, the Age of Triumph's
    /// The five weeks of the Nightfall's calendar, from 28 March 2017.
    const FIRST: i64 = 1_490_691_600;
    const WEEK: i64 = 7 * 86_400;

    fn value(options: &[(u32, OptionValue)], name: u32) -> Option<OptionValue> {
        options.iter().find(|o| o.0 == name).map(|o| o.1)
    }

    #[test]
    fn a_nightfall_strike_has_the_weeks_modifiers() {
        // Week 1: Arc, Solar and Void Burn, Ironclad, and Daybreak (everything recharges seven times as fast).
        let o = of(564, Some(NIGHTFALL), FIRST, false);
        for burn in [0x31D4_78B4, 0xAD7C_4580, 0x5ECF_50CF, 0xBB76_79EB, 0x1914_E2D4, 0xCF60_62E0] {
            assert_eq!(value(&o, burn), Some(OptionValue::Float(2.0)), "{burn:#x}");
        }
        assert_eq!(value(&o, 0x554E_F48C), Some(OptionValue::Enum(0x8080_4651, 2)), "Ironclad");
        for charge in [0x4CD5_F555, 0x3814_D76E, 0x871D_2FE8] {
            assert_eq!(value(&o, charge), Some(OptionValue::Float(7.0)), "{charge:#x}");
        }
        // Week 2: Juggler and Specialist, no Solar Burn.
        let o = of(564, Some(NIGHTFALL), FIRST + WEEK, false);
        assert_eq!(value(&o, 0x4A89_4792), Some(OptionValue::Float(0.0)), "Juggler");
        assert_eq!(value(&o, 0x8EDB_7194), Some(OptionValue::Bool(false)), "Juggler");
        assert_eq!(value(&o, 0xE294_AAF0), Some(OptionValue::Float(2.0)), "Specialist");
        assert_eq!((value(&o, 0x5ECF_50CF), value(&o, 0x4CD5_F555)), (None, None));
        assert_eq!(o, of(564, Some(NIGHTFALL), FIRST + 6 * WEEK, false), "the five weeks start over");
    }

    #[test]
    fn a_strike_alone_and_a_story_mission_have_their_own_options() {
        let alone = of(564, None, FIRST, false);
        assert!(!alone.is_empty() && value(&alone, 0x31D4_78B4).is_none(), "{alone:x?}");
        assert_eq!(alone, of(564, Some(content().activities[&564].hash), FIRST, false), "launched by itself");
        // The Dark Within at its Heroic level: the rule for a player above the level, and fresh enemies.
        let heroic = of(169, None, FIRST, false);
        assert_eq!(value(&heroic, 0x0DFE_D454), Some(OptionValue::Float(-4.0)));
        assert_eq!(value(&heroic, 0xF3BC_4081), Some(OptionValue::Enum(0x8080_443F, 1)));
        assert!(value(&of(168, None, FIRST, false), 0x0DFE_D454).is_none(), "the normal mission has none");
    }

    #[test]
    fn the_darkness_zones_rules_go_with_the_activitys_own_rules() {
        let (without, with) = (of(564, Some(NIGHTFALL), FIRST, false), of(564, Some(NIGHTFALL), FIRST, true));
        assert!(DARKNESS.iter().all(|n| value(&without, *n).is_none() && value(&with, *n).is_some()));
        assert_eq!(with.len(), without.len() + DARKNESS.len());
    }

    /// Every activity's options, with the week's modifiers of each playlist, fit the client's list of 50, and they and
    /// every single tag go through the client's own codec and ours bit for bit.
    #[test]
    fn every_activitys_options_fit_the_list_and_go_over_the_wire() {
        use crate::codec::AhWireCodec;
        use crate::messages::{AhMessage, GlobalActivityState};
        use crate::native::NativeCodec;
        let mut seen: Vec<Vec<(u32, OptionValue)>> = Vec::new();
        for a in content().activities.values() {
            for w in 0..5 {
                // 564 stands for the strikes: a playlist's sets are the same for each.
                for o in [of(a.index, None, FIRST + w * WEEK, true), of(564, Some(a.hash), FIRST + w * WEEK, true)] {
                    if !seen.contains(&o) {
                        seen.push(o);
                    }
                }
            }
        }
        assert!(seen.len() > 100);
        // The modifiers no week has today.
        seen.extend(content().tags.values().cloned());
        let mut kinds = std::collections::BTreeSet::new();
        let mut client = std::env::var_os("D1_EBOOT").map(|_| d1_oracle::activity_host::AhCodec::new());
        if client.is_none() {
            eprintln!("SKIP the client's codec: set D1_EBOOT to the owned 56578 executable");
        }
        for options in &seen {
            let mut s = GlobalActivityState::for_activity("strike_oyster").unwrap();
            for &(name, value) in options {
                s.set_option(name, value).expect("the list has room");
                kinds.insert(value.wire().0);
            }
            let image = s.struct_bytes().expect("every type has an encoding");
            if let Some(codec) = &mut client {
                let wire = codec.encode(1, &image).expect("the client's encoder takes them").payload;
                assert_eq!(codec.decode(1, &wire).expect("and decodes them").object, image, "{options:x?}");
                let ours = NativeCodec.encode(&AhMessage::GlobalActivityState(s)).expect("ours too");
                assert_eq!(ours, wire, "{options:x?}");
            }
        }
        assert_eq!(kinds, d1_oracle::sensor::OPTION_TYPES.iter().copied().collect(), "all the types are in use");
    }
}
