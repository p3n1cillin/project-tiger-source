// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later

//! # What a Crucible mode plays for
//!
//! Every map holds the objects of every mode under the same names (`scripts/crucible-rows.tsv`), and they run by themselves in the
//! console that simulates the match. The match host puts them out, and hears of them: in the objects' own reports (udt 6) and in the
//! incidents (udt 18), whose bodies name the players ([`Heard`]). What the client does and says by itself was read from the 56578
//! executable and packages: notes/ps4-56578-crucible-objectives-2026-12-28.md.

use std::collections::HashMap;

use crate::checkpoints::CharacterId;
use crate::incident_catalog::{fnv1, IncidentCatalog};
use crate::rows::RowKey;
use crate::state::{body_bits, incident_player, incident_victim, kill_credit, kill_facts};

/// One map's rows for the modes that play for something.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct ModeRows {
    /// Control's zones, in their order: A, B, C.
    pub zones: Vec<RowKey>,
    /// The zone that decides a round (`elimination.tiebreaker`): on each map the very object of a Control's zone.
    pub tiebreaker: Option<RowKey>,
}

/// `crucible-rows.tsv` (`world group kind index name`): each world's rows, those of a list by their number.
pub fn rows(text: &str) -> Result<HashMap<String, ModeRows>, String> {
    let mut named: HashMap<String, HashMap<String, RowKey>> = HashMap::new();
    for line in text.lines().map(|l| l.trim_end_matches('\r')).filter(|l| !l.starts_with('#') && !l.starts_with("world\t")) {
        let row = |f: &[&str]| -> Option<(String, String, RowKey)> {
            let [world, group, kind, index, name] = f else { return None };
            let group = u32::from_str_radix(group.strip_prefix("0x")?, 16).ok()?;
            Some((world.to_string(), name.to_string(), RowKey { group, kind: kind.parse().ok()?, index: index.parse().ok()? }))
        };
        let (world, name, key) = row(&line.split('\t').collect::<Vec<_>>()).ok_or_else(|| format!("{line:?}"))?;
        named.entry(world).or_default().insert(name, key);
    }
    Ok(named.into_iter().map(|(world, n)| {
        let list = |name: &str| (0..).map_while(|i| n.get(&format!("{name}[{i}]")).copied()).collect::<Vec<_>>();
        (world, ModeRows {
            zones: list("dominion.zones"),
            // Skyshock's own list calls its script `elimination_mangle`.
            tiebreaker: n.iter().find(|(name, _)| name.ends_with(".tiebreaker")).map(|(_, k)| *k),
        })
    }).collect())
}

/// The names of the two incidents that announce a mode, which the scripts of the original's servers said (none of them has a body): what is
/// played, and that it begins. By our mode's id; the content's names are those of the modes' own scripts.
pub fn announcements(mode: &str) -> Option<(&'static str, &'static str)> {
    Some(match mode {
        "clash" => ("pvp_game_type_deathmatch", "pvp_game_start_deathmatch"),
        "rumble" => ("pvp_game_type_ffa", "pvp_game_start_ffa"),
        "skirmish" => ("pvp_game_type_3v3", "pvp_game_start_3v3"),
        "control" => ("pvp_game_type_dominion", "pvp_game_start_dominion"),
        "zone_control" => ("pvp_game_type_zone_control", "pvp_game_start_zone_control"),
        "combined_arms" => ("pvp_game_type_combined_arms", "pvp_game_start_combined_arms"),
        "salvage" => ("pvp_game_type_salvage", "pvp_game_start_salvage"),
        "rift" => ("pvp_game_type_singularity", "pvp_game_start_singularity"),
        "supremacy" | "supremacy_rumble" => ("pvp_game_type_kill_confirmed", "pvp_game_start_kill_confirmed"),
        "elimination" | "crimson_doubles" => ("pvp_game_type_elimination", "pvp_game_start_elimination"),
        "trials" => ("pvp_game_type_trials", "pvp_game_start_elimination"),
        _ => return None,
    })
}

/// Which kind of body an incident has, by the catalogue: a kill's, the player metadata, a capture's.
const ABOUT_A_KILL: u8 = 1;
const ABOUT_A_PLAYER: u8 = 3;
const ABOUT_A_CAPTURE: u8 = 6;

/// What a client's report (udt 18) says: its incidents' names, and whom its body names.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct Heard {
    pub names: Vec<u32>,
    /// The player it is about; of a zone that was taken, everybody who took it.
    pub players: Vec<CharacterId>,
    /// Of a kill: who made it, and who died.
    pub killer: Option<CharacterId>,
    pub victim: Option<CharacterId>,
    /// What a kill's report says of it, for the bounties ([`kill_facts`]).
    pub of: Vec<u32>,
}

impl Heard {
    /// Read a udt 18 image. One body goes with all of its incidents, and the first of them says which kind it is.
    pub fn read(image: &[u8], catalog: &IncidentCatalog) -> Self {
        let word = |at: usize| image.get(at..at + 4).map(|b| u32::from_le_bytes(b.try_into().unwrap()));
        let types: Vec<u32> = (0..word(0).unwrap_or(0).min(25) as usize).filter_map(|k| word(4 + 4 * k)).collect();
        let names = types.iter().filter_map(|t| catalog.name_hash(*t)).collect();
        let mut heard = Self { names, of: kill_facts(image), ..Self::default() };
        match types.first().and_then(|t| catalog.payload_selector(*t)) {
            Some(ABOUT_A_KILL) => (heard.killer, heard.victim) = (kill_credit(image).map(u64::from_be_bytes), incident_victim(image).map(u64::from_be_bytes)),
            Some(ABOUT_A_PLAYER) => heard.players = incident_player(image).into_iter().map(u64::from_be_bytes).collect(),
            Some(ABOUT_A_CAPTURE) => heard.players = takers(image),
            _ => {}
        }
        heard
    }

    pub fn has(&self, name: &str) -> bool {
        self.names.contains(&fnv1(name))
    }
}

/// Who took a zone (body `0x80802E63`): after the head's 99 bits the side it was and the side it is now (6 bits each), 5 bits how many
/// players there are, and their records, 204 bits each, which begin with the player's key.
fn takers(image: &[u8]) -> Vec<CharacterId> {
    const FIRST: usize = 116;
    const RECORD: usize = 204;
    let bits = image.get(0xD4..0xD8).map_or(0, |b| u32::from_le_bytes(b.try_into().unwrap()) as usize) * 8;
    let n = if bits >= FIRST { body_bits(image, FIRST - 5, 5).unwrap_or(0) as usize } else { 0 };
    (0..n).map(|i| FIRST + RECORD * i).take_while(|at| at + RECORD <= bits).filter_map(|at| body_bits(image, at, 64)).filter(|k| *k != 0).collect()
}

#[cfg(test)]
pub(crate) mod tests {
    use super::*;

    /// A body written bit by bit, as the clients' are.
    #[derive(Default)]
    pub(crate) struct Bits(Vec<bool>);

    impl Bits {
        pub(crate) fn put(mut self, v: u64, n: usize) -> Self {
            self.0.extend((0..n).rev().map(|i| v >> i & 1 == 1));
            self
        }

        /// The head: a counter, the sender's kind and the sender.
        pub(crate) fn head() -> Self {
            Self::default().put(7, 32).put(3, 3).put(0xD1A0_0000_0000_0042, 64)
        }

        /// A player's record: the key, the side (3 more than it is), and the rest of its 204 bits.
        pub(crate) fn player(self, id: u64, side: i8) -> Self {
            self.put(id, 64).put((side + 3) as u64, 6).put(0, 64).put(0, 64).put(0, 6)
        }

        /// The udt 18 image of `types` with this body.
        pub(crate) fn image(self, types: &[u32]) -> Vec<u8> {
            let body: Vec<u8> = self.0.chunks(8).map(|c| c.iter().enumerate().fold(0, |b, (i, set)| b | u8::from(*set) << (7 - i))).collect();
            let mut image = crate::state::incident_image(0, &body);
            image[0..4].copy_from_slice(&(types.len() as u32).to_le_bytes());
            for (k, t) in types.iter().enumerate() {
                image[4 + 4 * k..8 + 4 * k].copy_from_slice(&t.to_le_bytes());
            }
            image
        }
    }

    pub(crate) fn catalog() -> IncidentCatalog {
        IncidentCatalog::load(&std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../../fixtures/56578/incidents-56578.tsv")).unwrap()
    }

    #[test]
    fn every_map_has_every_modes_rows() {
        let path = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../../fixtures/56578/scripts/crucible-rows.tsv");
        let maps = rows(&std::fs::read_to_string(path).unwrap()).unwrap();
        let races = |w: &String| w.starts_with("pvp_srl_");
        assert_eq!(maps.keys().filter(|w| !races(w)).count(), 31);
        for (world, m) in maps.iter().filter(|(w, _)| !races(w)) {
            assert_eq!((m.zones.len(), m.tiebreaker.is_some()), (3, true), "{world}");
        }
        assert!(rows("m\t5\n").is_err());
    }

    #[test]
    fn every_announcement_is_an_incident_without_a_body() {
        let c = catalog();
        for mode in ["clash", "rumble", "skirmish", "control", "zone_control", "combined_arms", "salvage", "rift", "supremacy", "elimination", "crimson_doubles", "trials"] {
            let (played, begins) = announcements(mode).unwrap();
            for name in [played, begins] {
                let i = c.index_of(fnv1(name)).unwrap_or_else(|| panic!("{name}"));
                assert_eq!(c.payload_selector(i), Some(0), "{name}");
            }
        }
        assert_eq!(announcements("sparrow_racing"), None);
    }

    #[test]
    fn a_taken_zones_report_names_all_who_took_it() {
        let c = catalog();
        let body = |n: u64| Bits::head().put(2, 6).put(19, 6).put(n, 5).player(11, 16).player(12, 16);
        let heard = Heard::read(&body(2).put(0, 32).image(&[774, 1338]), &c);
        assert_eq!((heard.players.as_slice(), heard.has("pvp_dominion_zone_captured")), ([11, 12].as_slice(), true));
        // One who says there are more than the body holds.
        assert_eq!(Heard::read(&body(9).image(&[774]), &c).players, [11, 12]);
        assert_eq!(Heard::read(&Bits::head().player(5, 17).image(&[610]), &c).players, [5], "a defender's kill");
        assert_eq!(Heard::read(&crate::state::incident_image(774, &[]), &c).players, Vec::<CharacterId>::new());
    }
}
