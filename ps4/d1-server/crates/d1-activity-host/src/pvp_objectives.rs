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
use crate::pvp::Millis;
use crate::state::{body_bits, incident_orbs, incident_player, incident_player_record, incident_spawned, incident_victim, kill_credit, kill_facts, player_incident_body, PlayerRecord};

/// One map's rows for the modes that play for something.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct ModeRows {
    /// Control's zones, in their order: A, B, C.
    pub zones: Vec<RowKey>,
    /// The zone that decides a round (`elimination.tiebreaker`): on each map the very object of a Control's zone.
    pub tiebreaker: Option<RowKey>,
    /// Salvage's Relics, one at each of its places; the zone that takes one and the probe that works at it stand at the same places,
    /// by the same numbers; and the filter that says who may use the probe.
    pub relics: Vec<RowKey>,
    pub capture_zone: Option<RowKey>,
    pub probe: Option<RowKey>,
    pub probe_users: Option<RowKey>,
    /// Rift's Spark, and the two Rifts: each lies where the side of its number lands, and the other side ignites it (on all 31 maps).
    pub spark: Option<RowKey>,
    pub rifts: Vec<RowKey>,
    /// The heavy ammo crates: one for each side, and the one in the middle.
    pub heavy: Vec<RowKey>,
    pub heavy_alone: Option<RowKey>,
    /// The special ammo crates: every one of the map, each at its only place.
    pub special: Vec<RowKey>,
    /// The lock on the special crates: the effect, the filter of those it is on, and the empty one.
    pub special_lock: Option<(RowKey, RowKey, RowKey)>,
    /// Who speaks: an object with the announcer's lines.
    pub announcer: Option<RowKey>,
}

/// What is out on the map now.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum Stage {
    #[default]
    Nothing,
    /// A Relic lies at `place`, and a side takes it by filling its zone.
    Relic { place: usize },
    /// `side` took it, and its probe works there: the client counts its time, says when it is done, and lets the other side stop it.
    Probe { place: usize, side: i32 },
    /// The probe is done, or was stopped: the Relic is gone, and the probe folds itself up.
    Over { place: usize },
    /// A Spark is on its way and is there `at`, `wait` after it was first seen: nobody can take it yet.
    SparkComing { at: Millis, wait: Millis },
    /// It can be taken.
    Spark,
    /// `who` of `side` has it: the client gives them its strength and their time, says when they drop it, and ignites the Rift they reach.
    Runner { who: CharacterId, side: i32 },
}

/// What every client is shown of what the match plays for.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Shown {
    /// Rises with every new thing that is put out: its rows' incarnation.
    pub turn: u32,
    pub stage: Stage,
    /// How the last one ended, as the HUD has it until the next is out: 1 the side that held it was done, 2 it lost it.
    pub result: u8,
}

/// An incident the match host says itself, by its name, with the body its kind has.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Said {
    Plain(&'static str),
    /// About a side (the catalogue's selector 4).
    Side(&'static str, i32),
    /// About a player (selector 3), by the record of them in a client's report.
    Player(&'static str, PlayerRecord),
}

impl Said {
    pub fn name(self) -> &'static str {
        let (Self::Plain(name) | Self::Side(name, _) | Self::Player(name, _)) = self;
        name
    }

    /// Its body after `head`, the head's 99 bits: nothing, the side's id in 6 bits, 3 more than it is (`0x80800DD4`), or the player's record.
    pub fn body(self, mut head: Vec<u8>) -> Vec<u8> {
        match self {
            Self::Plain(_) => head,
            Self::Side(_, side) => {
                let id = (side + i32::from(crate::scoreboard_rows::CRUCIBLE_TEAM_BASE) + 3) as u8 & 0x3F;
                head.resize(14, 0);
                head[12] = head[12] & 0xE0 | id >> 1;
                head[13] = id << 7;
                head
            }
            Self::Player(_, record) => player_incident_body(&head, &record, record[..8].try_into().expect("a record begins with the key")),
        }
    }
}

/// The names the HUD's row has for what Salvage plays for (56578 `0x3dba15`): the probe's result, its Relic's zone and the probe.
pub const HUD_PROBE_RESULT: &str = "hud_salvage_probe_result";
pub const HUD_CAPTURE_ZONE: &str = "hud_salvage_capture_zone";
pub const HUD_PROBE: &str = "hud_salvage_probe";

/// The same for a Rift (56578 `0x3db8b8`): the last run's result, who has the Spark, by their own row, and the Spark. Two numbers stand
/// before the result, which the HUD keeps while somebody runs; their names were not found, and they are sent as 0.
pub const HUD_RUNNER_NUMBERS: [u32; 2] = [0x34F7_8D5B, 0x22F8_282B];
pub const HUD_CARRY_RESULT: &str = "hud_carry_result";
pub const HUD_RUNNER: &str = "hud_energized_player";
pub const HUD_SPARK: &str = "hud_flag_object";

/// Somebody took the Spark (index 2986, its name not found): the client says it of a player with the pattern the Spark gives
/// (`energized`), and the scoreboard definition of Rift counts it for them.
pub const SPARK_TAKEN: u32 = 0xC164_FA96;
/// How long after a Spark was dropped its runner's reaching the Rift still counts: the client says both when it takes the pattern off,
/// in no order known. ⚠ OURS.
pub const SCORED_AFTER_DROP_MS: Millis = 2_000;

/// How long a probe that is done or was stopped stays, for its own end to be seen. ⚠ OURS: the content does not say it.
pub const PROBE_LINGERS_MS: u64 = 5_000;
/// After how many times the longest time its record names the host gives something up whose end nobody has said: the console that
/// simulated it is gone. ⚠ OURS.
pub const GIVEN_UP_AFTER: u64 = 2;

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
        let one = |name: &str| n.get(name).copied();
        (world, ModeRows {
            zones: list("dominion.zones"),
            // Skyshock's own list calls its script `elimination_mangle`.
            tiebreaker: n.iter().find(|(name, _)| name.ends_with(".tiebreaker")).map(|(_, k)| *k),
            relics: list("salvage.relics"),
            capture_zone: one("salvage.capture_zone"),
            probe: one("salvage.probe"),
            probe_users: one("salvage.probe_interaction_filter"),
            spark: one("singularity.flag_object"),
            rifts: list("singularity.flag_capture_zones"),
            heavy: list("heavy_ammo_manager.heavy_ammo_spawner"),
            heavy_alone: one("heavy_ammo_manager.neutral_heavy_spawner"),
            special: list("special_ammo_manager.special_ammo"),
            special_lock: one("special_ammo_manager.ho_locked_effect").zip(one("special_ammo_manager.of_ammo_filter")).zip(one("special_ammo_manager.of_empty_filter")).map(|((e, f), none)| (e, f, none)),
            announcer: one("pvp_controller.pvp_announcer_shaxx"),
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

/// The enemy's Crest is taken: what a mode that plays for Crests counts, and every other word of a Crest is beside it. The client says it of
/// a Crest whose owner is on another side than the one who takes it (56578 `0x53b2f0`), so in a Rumble of everybody's but one's own.
pub const CREST_SECURED: &str = "kill_confirmed_kill_secured";

/// Which kind of body an incident has, by the catalogue: a kill's, the player metadata, a capture's, an object's that somebody used (it
/// begins as the player's), a Crest's.
const ABOUT_A_KILL: u8 = 1;
const ABOUT_A_PLAYER: u8 = 3;
const ABOUT_A_USE: u8 = 15;
const ABOUT_A_CAPTURE: u8 = 6;
const ABOUT_A_SPAWN: u8 = 13;
const ABOUT_ORBS: u8 = 30;
const ABOUT_A_CREST: u8 = 37;

/// What a client's report (udt 18) says: its incidents' names, and whom its body names.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct Heard {
    pub names: Vec<u32>,
    /// The player it is about; of a zone that was taken, everybody who took it; of a Crest, who picked it up.
    pub players: Vec<CharacterId>,
    /// The record of the one player it is about, to say something of them ourselves.
    pub record: Option<PlayerRecord>,
    /// Of a kill, and of the one a Crest is left from: who made it, and who died.
    pub killer: Option<CharacterId>,
    pub victim: Option<CharacterId>,
    /// Who had hurt the one who died, besides the killer.
    pub assists: Vec<CharacterId>,
    /// What a kill's report says of it, for the bounties ([`kill_facts`]).
    pub of: Vec<u32>,
    /// How many Orbs of Light the player made.
    pub orbs: u32,
}

impl Heard {
    /// Read a udt 18 image. One body goes with all of its incidents, and the first of them says which kind it is.
    pub fn read(image: &[u8], catalog: &IncidentCatalog) -> Self {
        let word = |at: usize| image.get(at..at + 4).map(|b| u32::from_le_bytes(b.try_into().unwrap()));
        let types: Vec<u32> = (0..word(0).unwrap_or(0).min(25) as usize).filter_map(|k| word(4 + 4 * k)).collect();
        let names = types.iter().filter_map(|t| catalog.name_hash(*t)).collect();
        let mut heard = Self { names, of: kill_facts(image), ..Self::default() };
        match types.first().and_then(|t| catalog.payload_selector(*t)) {
            Some(ABOUT_A_KILL) => {
                (heard.killer, heard.victim) = (kill_credit(image).map(u64::from_be_bytes), incident_victim(image).map(u64::from_be_bytes));
                heard.assists = helpers(image);
            }
            Some(ABOUT_A_PLAYER | ABOUT_A_USE) => {
                heard.players = incident_player(image).into_iter().map(u64::from_be_bytes).collect();
                heard.record = incident_player_record(image);
            }
            Some(ABOUT_A_SPAWN) => heard.players = incident_spawned(image).into_iter().map(u64::from_be_bytes).collect(),
            Some(ABOUT_A_CAPTURE) => heard.players = takers(image),
            Some(ABOUT_ORBS) => {
                heard.players = incident_player(image).into_iter().map(u64::from_be_bytes).collect();
                heard.orbs = incident_orbs(image);
            }
            Some(ABOUT_A_CREST) => [heard.killer, heard.victim] = crest(image, &mut heard.players),
            _ => {}
        }
        heard
    }

    pub fn has(&self, name: &str) -> bool {
        self.names.contains(&fnv1(name))
    }
}

/// A Crest that was picked up (body `0x808010A5`, 443 bits): after the head's 99 bits the keys of who killed and of who died, 64 each (0:
/// nobody), their sides, 6 each, and the record of who took it. Written by 56578 `0x3ed170`.
fn crest(image: &[u8], picker: &mut Vec<CharacterId>) -> [Option<CharacterId>; 2] {
    let bits = image.get(0xD4..0xD8).map_or(0, |b| u32::from_le_bytes(b.try_into().unwrap()) as usize) * 8;
    if bits < 443 {
        return [None; 2];
    }
    let key = |at| body_bits(image, at, 64).filter(|k| *k != 0);
    picker.extend(key(239));
    [key(99), key(163)]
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

/// Who helped with a kill (body `0x80800B8C`, the list `0x80804076` in it): 4 bits how many they are, and 215 bits each, which begin
/// with what the help was (3 bits, 1 more than it is) and the player's key. In two recorded matches 0 is there just when the report
/// says `assist_damage` and 2 when it says `assist_proximity_killer`. Only the first counts: the board's stat is `damage_assists`.
fn helpers(image: &[u8]) -> Vec<CharacterId> {
    const COUNT: usize = 1131;
    const RECORD: usize = 215;
    const HURT_THEM: u64 = 1;
    let bits = image.get(0xD4..0xD8).map_or(0, |b| u32::from_le_bytes(b.try_into().unwrap()) as usize) * 8;
    let n = if bits >= COUNT + 4 { body_bits(image, COUNT, 4).unwrap_or(0) as usize } else { 0 };
    let records = (0..n).map(|i| COUNT + 4 + RECORD * i).take_while(|at| at + RECORD <= bits);
    records.filter(|at| body_bits(image, *at, 3) == Some(HURT_THEM)).filter_map(|at| body_bits(image, at + 3, 64)).filter(|k| *k != 0).collect()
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

        /// Nothing up to bit `at`.
        fn to(mut self, at: usize) -> Self {
            self.0.resize(at, false);
            self
        }

        /// A kill's body: who made it, who died, and who helped (0: hurt them, 2: stood beside the killer).
        pub(crate) fn kill(killer: u64, victim: u64, helped: &[(u64, u64)]) -> Self {
            let both = Self::head().to(627).put(killer, 64).to(937).put(victim, 64).to(1131).put(helped.len() as u64, 4);
            helped.iter().fold(both, |b, (how, who)| b.put(how + 1, 3).player(*who, 16).put(0, 8))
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
            assert_eq!((m.zones.len(), m.relics.len(), m.tiebreaker.is_some()), (3, 7, true), "{world}");
            assert!(m.capture_zone.is_some() && m.probe.is_some() && m.probe_users.is_some(), "{world}");
            assert_eq!((m.spark.is_some(), m.rifts.len()), (true, 2), "{world}");
            assert!(m.heavy.len() == 2 && m.heavy_alone.is_some() && (3..=5).contains(&m.special.len()), "{world}");
        }
        assert!(rows("m\t5\n").is_err());
    }

    #[test]
    fn a_word_about_a_side_names_it_after_the_head() {
        let head = crate::script_bridge::host_incident_head(9, 0xD1A0_0000_0000_0042);
        let body = Said::Side("pvp_salvage_probe_success", 1).body(head.clone());
        let image = crate::state::incident_image(3805, &body);
        assert_eq!((body.len(), body_bits(&image, 99, 6), crate::state::incident_sender(&image)), (14, Some(20), Some(0xD1A0_0000_0000_0042u64.to_be_bytes())));
        assert_eq!(Said::Plain("pvp_game_start").body(head.clone()), head);
        let c = catalog();
        // The Orbs of one blow: the record, then the number with its sign bit the other way round.
        let orbs = |n: u64| Heard::read(&Bits::head().player(5, 17).put(1 << 31 | n, 32).image(&[563, 2777, 227, 315]), &c);
        assert_eq!([orbs(1), orbs(3), orbs(7)].map(|h| (h.players, h.orbs)), [(vec![5], 1), (vec![5], 3), (vec![5], 7)]);
        // A player's: the record of the client's report, behind the host's own head.
        let heard = Heard::read(&Bits::head().player(0x0102_0304_0506_0708, 17).image(&[1020]), &c);
        let said = Said::Player("pvp_singularity_flag_capture", heard.record.unwrap());
        let image = crate::state::incident_image(0, &said.body(head.clone()));
        assert_eq!((incident_player(&image), body_bits(&image, 163, 6)), (Some([1, 2, 3, 4, 5, 6, 7, 8]), Some(20)));
        assert_eq!(c.index_of(fnv1(said.name())).and_then(|i| c.payload_selector(i)), Some(3));
        assert_eq!(c.index_of(fnv1("pvp_salvage_probe_success")).and_then(|i| c.payload_selector(i)), Some(4));
    }

    #[test]
    fn the_clients_words_of_a_spark_are_about_a_player() {
        let c = catalog();
        assert_eq!((c.index_of(SPARK_TAKEN), c.payload_selector(2986)), (Some(2986), Some(ABOUT_A_PLAYER)));
        assert_eq!(c.index_of(fnv1("pvp_singularity_flag_in_zone")).and_then(|i| c.payload_selector(i)), Some(ABOUT_A_PLAYER));
        assert_eq!(c.index_of(fnv1("pvp_singularity_flag_drop")).and_then(|i| c.payload_selector(i)), Some(0));
        assert_eq!(c.index_of(fnv1("pvp_singularity_flag_available")).and_then(|i| c.payload_selector(i)), Some(0));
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

    /// A Crest's udt 18: `picker` takes what `victim` left when `killer` killed them.
    pub(crate) fn crest_image(types: &[u32], killer: u64, victim: u64, picker: u64) -> Vec<u8> {
        Bits::head().put(killer, 64).put(victim, 64).put(19, 6).put(20, 6).player(picker, 16).image(types)
    }

    #[test]
    fn a_crests_report_names_all_three() {
        let c = catalog();
        // The Crest's own incident first, and what the client makes of it.
        let heard = Heard::read(&crest_image(&[1200, 2807, 617], 11, 22, 12), &c);
        assert_eq!((heard.players.as_slice(), heard.killer, heard.victim), ([12].as_slice(), Some(11), Some(22)));
        assert!(heard.has(CREST_SECURED));
        let fell = Heard::read(&crest_image(&[1200, 1653], 0, 22, 12), &c);
        assert_eq!((fell.killer, fell.victim), (None, Some(22)), "nobody killed them");
        assert_eq!(Heard::read(&crate::state::incident_image(1200, &[0xFF; 20]), &c).killer, None, "a body cut short");
    }

    #[test]
    fn a_kills_report_names_who_helped() {
        let c = catalog();
        let read = |bits: Bits| Heard::read(&bits.image(&[734, 1825, 2079, 2695, 3337]), &c);
        let heard = read(Bits::kill(11, 22, &[(0, 12), (2, 13), (0, 14)]));
        assert_eq!((heard.killer, heard.victim, heard.assists.as_slice()), (Some(11), Some(22), [12, 14].as_slice()), "13 only stood there");
        assert!(read(Bits::kill(11, 22, &[])).assists.is_empty());
        // One who says there are more than the body holds.
        assert!(read(Bits::head().to(1131).put(15, 4)).assists.is_empty());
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
