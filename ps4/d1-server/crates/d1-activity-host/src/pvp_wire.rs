// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later

//! # Stream R: a Crucible match on each client's udt 5
//!
//! [`crate::pvp_driver`] keeps one match per instance. Each client of the instance has its own
//! activity-host connection and its own udt 5 stream, so each connection has a [`CrucibleConn`]:
//! it feeds the shared driver what its client reports, and sends its client what the driver
//! publishes, in order, through the same row table and wire codec the script bridge uses
//! ([`crate::rows::RowTable`], [`crate::row_encoders::CodecWorker`]):
//!
//! * **the world's full list first** (every row of the map's list, `init = 1`), with the match's
//!   current lifetime and scoreboard in it;
//! * then **one frame per publish**: each lifetime value in its own frame (1, 2, 3, 6, 7, 8), the
//!   final scoreboard in the frame before 6 (the results data `0xAB9B80` reads the UI store at 6,
//!   and the copy into it stops at 7);
//! * scoreboard deltas between lifetimes, collapsed to the latest while a frame is out;
//! * between two rounds the world starts again as after a raid's wipe ([`WorldRestart`]): the reset list of a new generation
//!   (lifetime 0), the same again once this client has loaded its area, lifetime 3; the membership tells the client of it;
//! * heartbeats after 3 s idle.
//!
//! The lifetime row is the map list's own (its group, kind 16, the list's sub), and the
//! scoreboard row is the list's kind-15 row; a list without one sends no scoreboard and says so.
//! `score_to_win` rides in the lifetime value's named-value list when
//! `D1_AH_CRUCIBLE_SCORE_TO_WIN` names the int type's tag ([`crate::scoreboard_rows`]).
//!
//! **Configuration** (all off by default; [`CrucibleConfig::from_env`]):
//!
//! | Knob | Meaning |
//! |---|---|
//! | `D1_AH_CRUCIBLE=1` | Turns it on (and shared instances, for the physics-host election) |
//! | `D1_AH_CRUCIBLE_ACTIVITIES` | The Crucible activity table: the script bridge's line grammar (`INDEX ACTIVITY GROUP LIST [world=W] [start=N] ...`) plus `playlist=HASH`. LIST may be `@generated` with `D1_AH_WORLDS` |
//! | `D1_AH_CRUCIBLE_PLAYLIST` | The playlist for a launch no formed match and no table line names |
//! | `D1_AH_CRUCIBLE_MATCHES` | A file of `crucible-match HOST PLAYLIST MAP PLAYERS [FIRETEAMS]` lines (stream H's `MatchFormed`, across the process boundary), polled |
//! | `D1_AH_CRUCIBLE_COLUMNS` | The scoreboard's column table ([`crate::scoreboard_rows::Columns`]) |
//! | `D1_AH_CRUCIBLE_SCORE_TO_WIN` | The int typed value's tag: send `score_to_win` (needs `D1_RSAT_NATIVE=1`; the client's codec has no int typed value registered) |
//! | `D1_AH_CRUCIBLE_COUNTDOWN_LIFETIME=0`, `_COUNTDOWN_MS`, `_REMATCH_MS`, `_TRIALS_TICKET` | [`crate::pvp_driver::DriverConfig`] |
//! | `D1_AH_CRUCIBLE_ZONES` | `crucible-rows.tsv`, each map's rows by the mode they belong to: what a mode plays for is put out when play starts ([`crate::pvp_objectives`]), and scores by what its objects report. In a mode that plays for zones, the map's own three (`dominion.zones`); in Salvage a Relic, its zone and its probe; in Rift the Spark and both Rifts; in a mode played in rounds the zone that decides one once its time is over (`elimination.tiebreaker`); in every mode the ammo crates. Unset: a map has none |
//! | `D1_AH_CRUCIBLE_ANNOUNCE=1` | The mode's name and its beginning ([`crate::pvp_objectives::announcements`]), who leads, the clock's calls and the end are said to every client |
//! | `D1_AH_CRUCIBLE_FIELD`, `D1_AH_CRUCIBLE_OPTIONS` | `crucible-rows.tsv` and `mode-options.tsv`: the match puts out its map's ammunition crates, at the times of the mode's record ([`crate::pvp_field`]). Either unset: a map has none |
//! | `D1_AH_CRUCIBLE_IS_FFA=1` | A free-for-all launch's activity state sets the client's `is_ffa` option (off by default) |
//! | `D1_AH_CRUCIBLE_PLAYER_TEAM` | One spawn team (player bundle A `+0x38`) for every player; unset: each player's match team |
//! | `D1_AH_PLAYLIST_ACTIVITIES` | Comma-separated activity indices (Private Match game types: Control = 401, ...). When the launched activity is one, the global activity state also names it at `+0x682` (entry 0 at `+0x684`), where the client takes the match mode from ([`crate::messages::GlobalActivityState::set_playlist`]). Unset: those bytes stay as they were |
//! | `D1_AH_OWN_RULES=1` | Any activity not on that list names the strike playlist it was launched from, else none (`0xFFFF` at `+0x682`), so the client takes its own mode, not activity 0's (the Tower's); `missions`: not the raids nor the Crucible |
//! | `D1_AH_WORLD_PERIOD_MS` | (main.rs) Also the rate of the match clock and the timer row; unset: 30 world ticks a second |

use std::collections::{HashMap, VecDeque};
use std::path::PathBuf;
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use crate::checkpoints::CharacterId;
use crate::messages::ClientMessage;
use crate::pvp_driver::{Member, Publish, SharedRegistry};
use crate::pvp_objectives::{self, Ammo, Heard, ModeRows, Said, Shown, Stage};
use crate::pvp_field::{Field, FieldRules, Put};
use crate::row_encoders::{lifetime_image, CodecDone, CodecJob, CodecWorker, KIND_SCOREBOARD, TAG_LIFETIME};
use crate::rows::{FramePlan, Row, RowKey, RowTable};
use crate::script_bridge::{self, ClientRestart, CodecMaker, ScriptedActivity, WorldRestart};
use crate::scoreboard_rows::{self, Columns};

/// A frame that would not encode is planned again after this.
const CODEC_BACKOFF: Duration = Duration::from_secs(3);

/// How many full lists a connection sends on its own timer, 10 s apart ([`FULL_RESEND_EVERY`]).
/// A list sent at the join arrives before the client has built its world and is dropped, and the
/// client sits in `activity:initial_slice_set_loading` (native run 20261213-022535). The client's
/// own cues (udt 17, udt 21) also ask for the full list, so this timer is the fallback. Seven is a
/// cap, not a measured value: 70 s covers the loads we saw (about 30 s), with room to spare, and
/// stops a connection whose client never loads from re-sending forever.
const FULL_RESEND_LIMIT: u64 = 7;
const FULL_RESEND_EVERY: Duration = Duration::from_secs(10);
/// Who first asks this long after play began is still told that it begins (ours).
const JUST_BEGUN_MS: u64 = 10_000;

/// A round's restart in deciseconds after it began: the reset list, its repeat, lifetime 3. The raids' wipe without its countdown.
const RESTART_LISTS: [u32; 3] = {
    let w = script_bridge::WIPE_STEPS;
    [w[1] - w[0], w[2] - w[0], w[3] - w[0]]
};

/// World ticks a second: `1000 / D1_AH_WORLD_PERIOD_MS` (the period main.rs serves in udt 2
/// `world_globals_state`). Unset, 30: the client's rate in one native run (13 Dec 06:20: 700 ticks
/// shown as 23.3 s), not read from its code.
pub(crate) fn world_ticks_per_second() -> f64 {
    let period = std::env::var("D1_AH_WORLD_PERIOD_MS").ok().and_then(|v| v.trim().parse::<f64>().ok()).filter(|p| *p > 0.0);
    period.map_or(30.0, |p| 1000.0 / p)
}

/// The host's udt-5 stamps a second ([`RowTable::tick`] counts in 100 ms).
const STAMPS_PER_SECOND: f64 = 10.0;

/// One Crucible map in the activity table.
#[derive(Clone, Debug)]
pub struct CrucibleActivity {
    /// The map's world list, parsed as the script bridge parses its table.
    pub world: ScriptedActivity,
    /// The playlist a launch of this line plays when no formed match names one.
    pub playlist: Option<u32>,
}

impl CrucibleActivity {
    /// The kind-15 row of the map's list.
    pub fn scoreboard_key(&self) -> Option<RowKey> {
        self.world.rows.iter().map(|(k, _)| *k).find(|k| k.kind == KIND_SCOREBOARD)
    }

    /// Parse a table line: the script bridge's grammar plus `playlist=HASH`.
    pub fn parse(
        line: &str,
        base: &d1_oracle::sensor::SensorPhaseUpdate,
        read: &dyn Fn(&str) -> Result<String, String>,
        worlds: Option<&crate::generated::GeneratedWorlds>,
    ) -> Result<Self, String> {
        let mut playlist = None;
        let mut rest = Vec::new();
        for t in line.split_whitespace() {
            match t.strip_prefix("playlist=") {
                Some(v) => {
                    let n = v.strip_prefix("0x").map_or_else(|| v.parse::<u32>().ok(), |h| u32::from_str_radix(h, 16).ok());
                    playlist = Some(n.ok_or_else(|| format!("{line:?}: bad playlist"))?);
                }
                None => rest.push(t),
            }
        }
        let world = ScriptedActivity::parse_with(&rest.join(" "), base, read, worlds)?;
        Ok(Self { world, playlist })
    }
}

/// Everything `D1_AH_CRUCIBLE` configures; shared by every connection.
pub struct CrucibleConfig {
    pub registry: SharedRegistry,
    pub activities: HashMap<u16, CrucibleActivity>,
    /// The client's activity table (index → hash) for a map with no table line.
    pub hash_of_index: HashMap<u16, u32>,
    pub columns: Columns,
    pub codec: CodecMaker,
    /// Incident index → name hash (the 56578 catalogue).
    pub catalog: Arc<crate::incident_catalog::IncidentCatalog>,
    /// The lifetime image's tail, as the launch parameters give it.
    pub tail: Option<(u32, u32)>,
    pub gen: u8,
    /// `D1_AH_CRUCIBLE_PLAYLIST`.
    pub playlist: Option<u32>,
    /// `D1_AH_CRUCIBLE_MATCHES` and how far it has been read.
    pub matches_file: Option<(PathBuf, Mutex<u64>)>,
    /// The driver's clock starts here.
    pub epoch: Instant,
    /// `D1_AH_CRUCIBLE_ZONES`: each map's rows for what the modes play for.
    pub objects: HashMap<String, ModeRows>,
    /// The columns of the modes played in rounds; [`Self::columns`] for both when a file names them.
    pub round_columns: Columns,
    /// `D1_AH_CRUCIBLE_FIELD` and `_OPTIONS`: each map's rows by name, and the options of the game's mode records.
    pub field: Option<(HashMap<String, std::collections::BTreeMap<String, RowKey>>, crate::pvp_field::ModeOptions)>,
}

impl std::fmt::Debug for CrucibleConfig {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        let mut idx: Vec<_> = self.activities.keys().collect();
        idx.sort();
        f.debug_struct("CrucibleConfig").field("activities", &idx).field("playlist", &self.playlist).finish()
    }
}

impl CrucibleConfig {
    /// `D1_AH_CRUCIBLE=1`: the configuration, from the knobs above. `None` when off. `data` is the
    /// framework's `crucible.json`; `rewards` the host's one rewards trait.
    pub fn from_env(
        base: &d1_oracle::sensor::SensorPhaseUpdate,
        data: Arc<crate::pvp::CrucibleData>,
        rewards: Option<Arc<Mutex<dyn crate::rewards::ActivityRewards + Send>>>,
    ) -> Result<Option<Self>, String> {
        if !crate::pvp_driver::enabled() {
            return Ok(None);
        }
        let var = |k: &str| std::env::var(k).ok().filter(|v| !v.trim().is_empty());
        let mut activities = HashMap::new();
        if let Some(table) = var("D1_AH_CRUCIBLE_ACTIVITIES") {
            let table = table.trim().to_string();
            let text = std::fs::read_to_string(&table).map_err(|e| format!("D1_AH_CRUCIBLE_ACTIVITIES {table}: {e}"))?;
            let read = |entry: &str| {
                let path = crate::sensor_list::listed_path(&table, entry);
                std::fs::read_to_string(&path).map_err(|e| format!("{}: {e}", path.display()))
            };
            // `@generated` lists come from the generated world tables (stream E), as the bridge's.
            let worlds_dir = var("D1_AH_WORLDS").unwrap_or_else(|| "ps4/fixtures/56578/worlds".into());
            let worlds = crate::generated::GeneratedWorlds::load(std::path::Path::new(worlds_dir.trim())).ok();
            for line in text.lines() {
                let line = line.split('#').next().unwrap_or("").trim();
                if line.is_empty() {
                    continue;
                }
                let a = CrucibleActivity::parse(line, base, &read, worlds.as_ref())?;
                activities.insert(a.world.index, a);
            }
        }
        let num = |v: String| {
            let v = v.trim().to_string();
            v.strip_prefix("0x").map_or_else(|| v.parse::<u32>().ok(), |h| u32::from_str_radix(h, 16).ok())
        };
        let config = crate::pvp_driver::DriverConfig::from_vars(var);
        if config.score_to_win_tag.is_some() && !crate::native::enabled() {
            tracing::warn!(
                "⚠ D1_AH_CRUCIBLE_SCORE_TO_WIN without D1_RSAT_NATIVE=1: the client's codec has no int typed value registered, so a lifetime with score_to_win would not encode"
            );
        }
        let catalog = match var("D1_AH_SCRIPTS_INCIDENTS") {
            Some(path) => crate::incident_catalog::IncidentCatalog::load(std::path::Path::new(path.trim()))?,
            None => crate::incident_catalog::IncidentCatalog::built_in()?,
        };
        let shared = crate::pvp_driver::Shared::new(data, config, rewards);
        Ok(Some(Self {
            registry: crate::pvp_driver::MatchRegistry::shared(shared),
            activities,
            hash_of_index: crate::activity_driver::activity_table_from_env(),
            columns: Columns::from_env()?,
            round_columns: if var("D1_AH_CRUCIBLE_COLUMNS").is_some() { Columns::from_env()? } else { Columns::rounds() },
            codec: crate::script_bridge::ScriptConfig::host_codec(),
            catalog: Arc::new(catalog),
            tail: base.tail,
            gen: base.gen,
            playlist: var("D1_AH_CRUCIBLE_PLAYLIST").and_then(num),
            matches_file: var("D1_AH_CRUCIBLE_MATCHES").map(|p| (PathBuf::from(p.trim()), Mutex::new(0))),
            epoch: Instant::now(),
            objects: match var("D1_AH_CRUCIBLE_ZONES") {
                Some(p) => {
                    let text = std::fs::read_to_string(p.trim()).map_err(|e| format!("D1_AH_CRUCIBLE_ZONES {p}: {e}"))?;
                    pvp_objectives::rows(&text).map_err(|e| format!("D1_AH_CRUCIBLE_ZONES {p}: {e}"))?
                }
                None => HashMap::new(),
            },
            field: match (var("D1_AH_CRUCIBLE_FIELD"), var("D1_AH_CRUCIBLE_OPTIONS")) {
                (Some(rows), Some(options)) => {
                    let read = |p: &str| std::fs::read_to_string(p.trim()).map_err(|e| format!("{p}: {e}"));
                    Some((crate::pvp_field::map_rows(&read(&rows)?)?, crate::pvp_field::ModeOptions::parse(&read(&options)?)?))
                }
                _ => None,
            },
        }))
    }

    fn ms(&self, now: Instant) -> u64 {
        u64::try_from(now.saturating_duration_since(self.epoch).as_millis()).unwrap_or(u64::MAX)
    }

    /// The Crucible map an activity index is, if it is one.
    fn activity(&self, index: u16) -> Option<(u32, Option<&CrucibleActivity>)> {
        let a = self.activities.get(&index);
        let hash = a.map(|a| a.world.hash).filter(|h| *h != 0).or_else(|| self.hash_of_index.get(&index).copied())?;
        let reg = self.registry.lock().ok()?;
        let is_map = reg.config().data.maps.iter().any(|m| m.hash == hash);
        (a.is_some() || is_map).then_some((hash, a))
    }
}

/// ⭐ One connection's part in a Crucible match.
pub struct CrucibleConn {
    config: Arc<CrucibleConfig>,
    host: Option<u64>,
    me: Option<CharacterId>,
    activity: Option<CrucibleActivity>,
    scoreboard: Option<RowKey>,
    /// The scoreboard's columns: the configured ones, and those the match's mode has of its own.
    columns: Columns,
    rows: RowTable,
    codec: Option<CodecWorker>,
    in_flight: Option<FramePlan>,
    retry_at: Option<Instant>,
    /// when the match's play (lifetime 3) began, for the HUD clock.
    play_at: Option<Instant>,
    /// when the match itself says play began (this connection may hear of it later).
    play_began: Option<Instant>,
    /// the last scoreboard state, sent again with the clock when play starts.
    last_board: Option<crate::pvp::ScoreboardState>,
    /// the match's map and playlist, for bots joining it.
    match_map: Option<(u32, Option<u32>)>,
    /// the world this connection was served and the activity it launched (state.rs sets both at the join).
    pub joined_world: Option<String>,
    pub launched_hash: Option<u32>,
    /// what the launch says about the match beside the playlist (state.rs, at the join).
    pub launched: crate::pvp::Launched,
    /// the served world's bubble count, for the physics host's authority grant (state.rs, at the join).
    pub world_bubbles: Option<usize>,
    /// the session's udt-5 stamp tick and when it was read.
    pub session_stamp: Option<(u32, Instant)>,
    /// when the full list goes out again (see `sensor_due`).
    full_resend_at: Option<Instant>,
    /// Which match (the driver's serial) and how far into its publishes this connection is.
    cursor: Option<(u64, usize)>,
    queue: VecDeque<Vec<Publish>>,
    identities: HashMap<String, [u8; 8]>,
    /// What the match host has to say to this client, and how many of its incidents went out.
    says: VecDeque<Said>,
    said: u32,
    /// The records of those who may stop the probe that is out.
    probe_users: Vec<RowKey>,
    /// The client has reported from the world (udt 6): what is said before that it does not hear (state.rs).
    pub in_world: bool,
    warned_no_board: bool,
    /// What the match's things were last put in the table as, and how many of its incidents this client has been told.
    field_puts: HashMap<RowKey, (Put, Vec<u8>)>,
    field_said: Option<usize>,
    /// Whether the mode is played in rounds.
    rounds: bool,
    /// How many times the zone that decides a round was put out.
    tiebreaks: u32,
    /// The ammo crates this client has been given.
    ammo: Ammo,
    /// The zones this member's game has said anything of.
    zones_said: std::collections::BTreeSet<usize>,
    /// The match's last lifetime as this connection has it, with `score_to_win`.
    lifetime_now: (i8, Option<(u32, i32)>),
    /// Rounds: the world's last restart for the membership, how many of [`RESTART_LISTS`] have gone out, when this client had
    /// loaded its area again, and whether its game has begun with the restart.
    restart: Option<WorldRestart>,
    lists: usize,
    area_loaded: Option<u32>,
    client_began: bool,
    client_done: bool,
    /// Incidents for this client, and the ones whose body is being encoded.
    incidents: VecDeque<Vec<u8>>,
    encoding: VecDeque<u32>,
    incident_word: u32,
    pub frames_sent: u64,
}

impl std::fmt::Debug for CrucibleConn {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("CrucibleConn").field("host", &self.host).field("me", &self.me).finish()
    }
}

impl CrucibleConn {
    pub fn new(config: Arc<CrucibleConfig>) -> Self {
        let gen = config.gen;
        Self {
            columns: config.columns.clone(),
            config,
            host: None,
            me: None,
            activity: None,
            scoreboard: None,
            rows: RowTable::new(gen),
            codec: None,
            in_flight: None,
            retry_at: None,
            full_resend_at: None,
            play_at: None,
            play_began: None,
            last_board: None,
            match_map: None,
            joined_world: None,
            launched_hash: None,
            launched: Default::default(),
            world_bubbles: None,
            session_stamp: None,
            cursor: None,
            queue: VecDeque::new(),
            identities: HashMap::new(),
            says: VecDeque::new(),
            said: 0,
            probe_users: Vec::new(),
            in_world: false,
            warned_no_board: false,
            field_puts: HashMap::new(),
            field_said: None,
            rounds: false,
            tiebreaks: 0,
            ammo: Ammo::default(),
            zones_said: Default::default(),
            lifetime_now: (0, None),
            restart: None,
            lists: RESTART_LISTS.len(),
            area_loaded: None,
            client_began: false,
            client_done: true,
            incidents: VecDeque::new(),
            encoding: VecDeque::new(),
            incident_word: 0,
            frames_sent: 0,
        }
    }

    /// Whether this connection serves a Crucible match (its udt 5 is this module's).
    pub fn active(&self) -> bool {
        self.host.is_some() && self.activity.is_some()
    }

    pub fn host(&self) -> Option<u64> {
        self.host
    }

    pub fn rows(&self) -> &RowTable {
        &self.rows
    }

    /// The playlist a launch plays, known before its match is joined: the launched hash if it is
    /// one, else (a Crucible map) the map line's or the configured one.
    pub fn launch_playlist(&self, launched: Option<u32>, activity_index: u16) -> Option<u32> {
        let known = |h: &u32| self.config.registry.lock().ok().is_some_and(|r| r.config().data.playlist(*h).is_some());
        launched.filter(known).or_else(|| {
            let (_, line) = self.config.activity(activity_index)?;
            line.and_then(|l| l.playlist).or(self.config.playlist)
        })
    }

    /// What wins a match of `playlist_hash` with this lobby ([`crate::pvp::ModeDef::goal`]), where it is not the mode's own.
    pub fn chosen_goal(&self, playlist_hash: u32, launched: &crate::pvp::Launched) -> Option<i32> {
        let r = self.config.registry.lock().ok()?;
        let data = &r.config().data;
        let playlist = data.playlist(playlist_hash)?;
        let own = data.rules(playlist, &crate::pvp::Launched { record: launched.record, options: Vec::new() })?.goal();
        data.rules(playlist, launched)?.goal().filter(|g| Some(*g) != own)
    }

    /// Whether a launch of `playlist_hash` waits in its lobby for its players' games: in a mode where nobody comes back one that
    /// loads after play began stays down until the next round, which is right only once a round runs ([`MatchDriver::hold`]).
    ///
    /// [`MatchDriver::hold`]: crate::pvp_driver::MatchDriver
    pub fn waits_for_players(&self, host: u64, playlist_hash: u32, launched: &crate::pvp::Launched) -> bool {
        let Ok(r) = self.config.registry.lock() else { return false };
        if let Some(d) = r.get(host).filter(|d| !d.over()) {
            return !d.respawns() && d.lifetime() < 3;
        }
        let data = &r.config().data;
        data.playlist(playlist_hash).and_then(|p| data.rules(p, launched)).is_some_and(|m| m.rounds.is_some_and(|r| !r.respawn))
    }

    pub fn automatic_seats(&self, leader: bool) -> Option<(usize, d1_status::PvpFill)> {
        let registry = self.config.registry.lock().ok()?;
        let game = registry.get(self.host?)?;
        let seats = game.automatic_seats()?;
        let count = game.members().filter(|m| m.present && m.character.identity.starts_with(crate::pvp_driver::BOT)).count();
        Some((seats, d1_status::PvpFill {
            mode: game.mode().id.clone(), leader, round_id: game.serial(),
            count: if seats == 0 { 0 } else { count.min(11) as u8 },
        }))
    }

    /// Whether `playlist_hash` plays a free-for-all mode.
    pub fn launched_is_ffa(&self, playlist_hash: u32) -> bool {
        let Ok(r) = self.config.registry.lock() else { return false };
        let data = &r.config().data;
        data.playlist(playlist_hash).and_then(|p| data.mode(&p.mode)).is_some_and(|m| m.is_ffa())
    }

    /// Every client message, after the instance answered it. `host` is the instance's host id
    /// (the shared instance's, under [`crate::group`]), `slot` this member's slot and
    /// `physics_host` whether this member is the elected physics host.
    pub fn on_client_message(&mut self, msg: &ClientMessage, host: u64, activity_index: u16, slot: Option<usize>, physics_host: bool, now: Instant) {
        let ms = self.config.ms(now);
        match msg {
            ClientMessage::JoinRequest { struct_image } => {
                use d1_oracle::activity_host::replicate_membership::{IDENTITY_SIZE, JOIN_REQUEST_IDENTITY, JOIN_REQUEST_PROPERTIES};
                let Some(id) = struct_image.get(JOIN_REQUEST_IDENTITY..JOIN_REQUEST_IDENTITY + IDENTITY_SIZE) else { return };
                // a Private Match mode has no line of its own: the served world's line
                let found = self.config.activity(activity_index).or_else(|| {
                    let w = self.joined_world.as_deref()?;
                    let i = self.config.activities.iter().filter(|(_, a)| a.world.world == w).map(|(i, _)| *i).min()?;
                    tracing::info!("crucible: activity {activity_index} has no Crucible line; it plays on {w} (line {i})");
                    self.config.activity(i)
                });
                let Some((map, line)) = found else {
                    if self.host.take().is_some() {
                        tracing::info!("crucible: activity {activity_index} is not a Crucible map; this connection leaves its match");
                        self.leave(ms);
                    }
                    return;
                };
                let line = line.cloned();
                let fireteam = struct_image
                    .get(JOIN_REQUEST_PROPERTIES + 0xA0..JOIN_REQUEST_PROPERTIES + 0xA8)
                    .map_or(0, |b| u64::from_le_bytes(b.try_into().unwrap()));
                let character = crate::rewards::CharacterRef { identity: id.to_vec() };
                crate::rewards::remember_identity(&character);
                let member = Member::new(character, slot, fireteam);
                let me = member.id();
                if self.host.is_some_and(|h| h != host) {
                    self.leave(ms);
                }
                // the launched Private Match mode is the playlist when the Crucible data knows it
                let launched_mode = self.launched_hash.filter(|h| {
                    self.config.registry.lock().ok().is_some_and(|r| r.config().data.playlist(*h).is_some())
                });
                if let Some(h) = launched_mode {
                    tracing::info!("crucible: the launched playlist {h:#010x} is the match's mode");
                }
                let playlist = launched_mode.or(line.as_ref().and_then(|l| l.playlist)).or(self.config.playlist);
                self.poll_matches_file();
                let joined = self.config.registry.lock().map_err(|_| "the match registry is poisoned".to_string()).and_then(|mut r| {
                    r.join_as(host, map, playlist, &self.launched, member, launched_mode.is_some(), ms)?;
                    if let Some(d) = r.get_mut(host) {
                        if physics_host {
                            d.set_physics_host(Some(me));
                        }
                        if let Some(m) = line.as_ref().and_then(|l| self.config.objects.get(&l.world.world)) {
                            d.set_places(if d.mode().objective.as_deref() == Some("sparks") { usize::from(m.spark.is_some() && m.rifts.len() == 2) } else { m.relics.len() });
                            d.set_ammo(!m.heavy.is_empty() && !m.special.is_empty());
                        }
                    }
                    Ok(())
                });
                if let Err(e) = joined {
                    tracing::warn!("⚠ crucible: host {host:#018x} activity {activity_index}: no match ({e}); served as before");
                    self.host = None;
                    return;
                }
                self.host = Some(host);
                self.zones_said.clear();
                self.me = Some(me);
                self.match_map = Some((map, playlist));
                let restarts = {
                    let r = self.config.registry.lock().ok();
                    let d = r.as_ref().and_then(|r| r.get(host));
                    self.rounds = d.is_some_and(|d| d.mode().rounds.is_some());
                    d.map_or(0, |d| d.restarts())
                };
                match line {
                    Some(a) => {
                        self.scoreboard = a.scoreboard_key();
                        if self.scoreboard.is_none() && !self.warned_no_board {
                            self.warned_no_board = true;
                            tracing::warn!("crucible: activity {activity_index}'s list names no scoreboard (kind 15) row; the scoreboard is not sent");
                        }
                        let mut rows = a.world.rows.clone();
                        rows.retain(|(k, _)| *k != a.world.lifetime);
                        rows.push((a.world.lifetime, self.lifetime_row(a.world.lifetime_state, None)));
                        self.rows.load_world(rows, a.world.authority.clone().or_else(launch_authority).or_else(|| {
                            // The elected host runs the map; a guest is sent no grant.
                            let machine = crate::row_encoders::machine_of_identity(id).filter(|_| physics_host)?;
                            Some(d1_oracle::sensor::SensorAuthority::join_grant(machine, self.world_bubbles?))
                        }));
                        self.full_resend_at = Some(now + FULL_RESEND_EVERY);
                        // Who comes later loads the world of the round that runs.
                        let epoch = self.config.gen.wrapping_add(restarts);
                        self.rows.restart_generation(epoch);
                        let over = script_bridge::RESTART_STEPS.len() - 1;
                        self.restart = (restarts > 0).then_some(WorldRestart { epoch, step: over, tick: 0, area: None, request: 0 });
                        (self.lists, self.client_done) = (RESTART_LISTS.len(), true);
                        self.activity = Some(a);
                    }
                    None => {
                        tracing::warn!("crucible: activity {activity_index} is a Crucible map with no line in D1_AH_CRUCIBLE_ACTIVITIES (no world list): the match runs, nothing is sent");
                        self.activity = None;
                    }
                }
                self.in_flight = None;
                self.cursor = None;
                self.queue.clear();
                self.says.clear();
                self.in_world = false;
                self.field_puts.clear();
                self.field_said = None;
            }
            // the client's own cues that it (re)built its world: send everything again.
            ClientMessage::RequestStateRefresh { .. } | ClientMessage::ClientAuthoritativeDataUpdate { .. } if self.active() => {
                tracing::info!("crucible: client cue (state refresh / slice update): full list again");
                self.rows.request_full();
            }
            ClientMessage::Other { user_defined_type: 18, struct_image } => {
                let (Some(host), Some(me)) = (self.host, self.me) else { return };
                let heard = Heard::read(struct_image, &self.config.catalog);
                if let Ok(mut r) = self.config.registry.lock() {
                    if heard.names.contains(&crate::pvp_driver::incidents::PLAYER_DIED) {
                        r.death(host, me, &heard, ms);
                    } else {
                        r.heard(host, me, &heard, ms);
                    }
                }
            }
            _ => {}
        }
        if let (Some(host), Some(me), Ok(mut r)) = (self.host, self.me, self.config.registry.lock()) {
            if let Some(d) = r.get_mut(host) {
                if physics_host {
                    d.set_physics_host(Some(me));
                } else if d.physics_host() == Some(me) {
                    d.set_physics_host(None);
                }
            }
        }
    }

    /// This member's own game reported its player bundle (udt 6). `+0x38` is the team the game has
    /// the player on (56578 `0x409C06` writes it there), and the client spawns them only once the
    /// record it is served names the same one.
    pub fn player_rows_sensed(&self, rows: &[crate::script_bridge::PlayerRowSense]) {
        let (Some(host), Some(me), Some(a)) = (self.host, self.me, self.activity.as_ref()) else { return };
        let Ok(mut r) = self.config.registry.lock() else { return };
        let Some(d) = r.get_mut(host) else { return };
        let Some(key) = d.member(me).and_then(|m| player_row(&self.rows, a.world.lifetime.group, m.slot)) else { return };
        let Some(row) = rows.iter().rev().find(|s| (s.group, s.index) == (key.group, key.index)) else { return };
        if let Some(team) = row.image.get(0x38..0x3C) {
            d.set_team(me, i32::from_le_bytes(team.try_into().unwrap()));
        }
        // `+9`: in the world, and on the team the record names (`0x4098E0`).
        if row.image.get(9) == Some(&1) {
            d.arrived(me, self.config.ms(Instant::now()));
        }
    }

    // ── A round's restart of the world: the raids' ([`script_bridge`]), for this connection's client ──

    /// The restart every membership carries from the first one on.
    pub fn world_restart(&self) -> Option<WorldRestart> {
        self.restart
    }

    /// This client's game has loaded the area of restart `epoch`, and has been let out of its black screen.
    pub fn restart_arrived(&mut self, epoch: u8, now: Instant) {
        if self.restart.is_some_and(|r| r.epoch == epoch) {
            self.area_loaded = Some(self.rows.tick(now));
        }
    }

    /// How far this client's own game is with a restart (udt 21): once it is done its player is stood up.
    pub fn client_restart(&mut self, own: ClientRestart, now: Instant) {
        let Some(r) = self.restart.filter(|r| r.epoch == own.epoch && !self.client_done) else { return };
        self.client_began |= own.state != 0;
        if self.client_began && own.state == 0 && self.lists == RESTART_LISTS.len() {
            self.client_done = true;
            if let (Some(host), Some(me), Ok(mut m)) = (self.host, self.me, self.config.registry.lock()) {
                m.world_back(host, me, r.epoch.wrapping_sub(self.config.gen), self.config.ms(now));
            }
        }
    }

    /// Start this client's world again, for the match's `n`th time.
    fn start_again(&mut self, n: u8, now: Instant) {
        let Some(a) = self.activity.as_ref() else { return };
        let area = Some((a.world.start.unwrap_or(0), crate::spawn_transitions::UNNAMED));
        let r = WorldRestart { epoch: self.config.gen.wrapping_add(n), step: 0, tick: self.rows.tick(now), area, request: 0 };
        tracing::info!("crucible: world restart {} for {:#x}: area {area:?}", r.epoch, self.me.unwrap_or(0));
        self.restart = Some(r);
        (self.lists, self.area_loaded) = (0, None);
        (self.client_began, self.client_done) = (false, false);
    }

    /// Move the restart on: the steps the membership carries, and the lists.
    fn restart_due(&mut self, now: Instant) {
        let (Some(mut r), true) = (self.restart, self.rounds) else { return };
        let tick = self.rows.tick(now);
        let mut due = script_bridge::restart_step(tick.saturating_sub(r.tick));
        if self.lists <= 1 {
            due = due.min(1); // state 3 comes with the list's repeat, as in the raids
        }
        r.step = r.step.max(due);
        while let Some(&after) = RESTART_LISTS.get(self.lists).filter(|a| tick >= r.tick + **a) {
            match self.lists {
                0 => self.reset_world(r.epoch),
                1 => {
                    // A game that is changing areas drops the list, and so does one that gets it just as it is let out.
                    let late = tick - r.tick - after;
                    let ready = self.area_loaded.is_some_and(|at| tick >= at + script_bridge::WIPE_LIST_GAP);
                    if !ready && late < script_bridge::WIPE_ARRIVAL_DEADLINE {
                        break;
                    }
                    r.tick += late;
                    self.rows.request_full();
                }
                _ => {
                    if self.lifetime_now.0 < 6 {
                        self.set_lifetime_row(3);
                    }
                }
            }
            self.lists += 1;
            tracing::info!("crucible: world restart {}: list step {} of {}", r.epoch, self.lists, RESTART_LISTS.len());
        }
        self.restart = Some(r);
    }

    /// The reset list: a new generation, every row as at the start, lifetime 0, the round's clock full and standing still.
    fn reset_world(&mut self, epoch: u8) {
        let changed = self.rows.wipe_reset();
        for key in self.zones().to_vec() {
            self.rows.reset(key);
            if self.tiebreaks > 0 {
                self.put_row(key, crate::row_encoders::TAG_OBJECT, crate::row_encoders::tiebreaker_zone(self.tiebreaks, crate::row_encoders::Turn::Gone));
            }
        }
        // The crates of the round that is over are gone with it.
        if let (1.., Some(a)) = (self.ammo.special, self.activity.as_ref()) {
            for key in self.config.objects.get(&a.world.world).map(|m| m.special.clone()).unwrap_or_default() {
                self.put_row(key, crate::row_encoders::TAG_OBJECT, crate::row_encoders::Turn::Gone.object(self.ammo.special, 0));
            }
        }
        self.standing_clock();
        self.set_lifetime_row(0);
        self.rows.restart_generation(epoch);
        self.rows.request_full();
        tracing::info!("⭐ crucible: reset list (generation {epoch}, {changed} rows reset, lifetime 0)");
    }

    /// Whether this client is still between two rounds: the results wait, its game comes out of the black screen only while the
    /// lifetime is 3 (56578 `0x3D97E0`). Not for ever: a client that never says it is done has had its time.
    fn between_rounds(&mut self, now: Instant) -> bool {
        let tick = self.rows.tick(now);
        (self.lists < RESTART_LISTS.len() || !self.client_done) && self.restart.is_some_and(|r| tick < r.tick + script_bridge::WIPE_ARRIVAL_DEADLINE)
    }

    fn set_lifetime_row(&mut self, state: i8) {
        let Some(key) = self.activity.as_ref().map(|a| a.world.lifetime) else { return };
        let row = self.lifetime_row(state, self.lifetime_now.1);
        self.rows.set(key, row);
    }

    /// A round begins, the first too: its clock runs. What a mode puts out for a round goes here ([`Self::reset_world`] took it back).
    fn round_begins(&mut self, now: Instant) {
        self.client_done = true;
        self.match_clock_row(now);
    }

    /// An incident about a side or nobody, for this client.
    fn say(&mut self, index: u32, team: Option<i32>) {
        let Some(host) = self.host else { return };
        let side = team.map(|t| scoreboard_rows::CRUCIBLE_TEAM_BASE + t as i8);
        self.incident_word = self.incident_word.wrapping_add(1);
        let (tag, image) = crate::completion::side_body(self.incident_word, host, side);
        self.encoding.push_back(index);
        self.codec.get_or_insert_with(|| (self.config.codec)()).submit(CodecJob::Object { tag, image });
    }

    fn said(&mut self, body: Result<(u32, Vec<u8>), String>) {
        let Some(index) = self.encoding.pop_front() else { return };
        match body.and_then(|(bits, b)| crate::completion::envelope(&[index], &b, bits)) {
            Ok(image) => self.incidents.push_back(image),
            Err(e) => tracing::warn!("crucible: incident {index} not sent: {e}"),
        }
    }

    /// The next incident for this client, a whole udt 18 image.
    pub fn take_incident(&mut self) -> Option<Vec<u8>> {
        self.incidents.pop_front()
    }

    fn poll_matches_file(&self) {
        let Some((path, offset)) = &self.config.matches_file else { return };
        let (Ok(mut off), Ok(mut r)) = (offset.lock(), self.config.registry.lock()) else { return };
        *off = r.poll_formed_file(path, *off);
    }

    fn leave(&mut self, ms: u64) {
        if let (Some(host), Some(me)) = (self.host, self.me) {
            if let Ok(mut r) = self.config.registry.lock() {
                r.leave(host, me, ms);
            }
        }
        self.activity = None;
    }

    fn lifetime_row(&self, state: i8, score_to_win: Option<(u32, i32)>) -> Row {
        let mut image = lifetime_image(state, self.config.tail, None);
        if let Some((tag, v)) = score_to_win {
            if let Err(e) = scoreboard_rows::lifetime_with_options(&mut image, &[scoreboard_rows::named_int(scoreboard_rows::SCORE_TO_WIN, tag, v)]) {
                tracing::warn!("crucible: score_to_win not written: {e}");
            }
        }
        Row { has_a: true, has_b: false, a: Some((TAG_LIFETIME, image)), b: None }
    }

    /// Take the driver's new publishes into the queue: one group per lifetime, scoreboards
    /// collapsed to the latest in a run.
    fn pull(&mut self, now: Instant) {
        let (Some(host), true) = (self.host, self.activity.is_some()) else { return };
        self.poll_matches_file();
        let ms = self.config.ms(now);
        let Ok(mut r) = self.config.registry.lock() else { return };
        r.tick(host, ms);
        let Some(d) = r.get(host) else { return };
        for m in d.members() {
            if let Some(id) = scoreboard_rows::native_identity(&m.character.identity) {
                self.identities.insert(m.id().to_string(), id);
            }
        }
        if let Some(group) = self.activity.as_ref().map(|a| a.world.lifetime.group) {
            for m in d.members() {
                name_player(&mut self.rows, group, m);
            }
        }
        self.columns = if self.rounds { self.config.round_columns.clone() } else { self.config.columns.with_own(d.mode().board.as_ref()) };
        // Who may stop a probe changes with who is there.
        let mut users: Vec<RowKey> = Vec::new();
        if let (Stage::Probe { side, .. }, Some(group)) = (d.shown().stage, self.activity.as_ref().map(|a| a.world.lifetime.group)) {
            users = d.members().filter(|m| m.present && m.team == Some(1 - side)).filter_map(|m| player_row(&self.rows, group, m.slot)).collect();
        }
        self.play_began = d.playing_since().map(|ms| self.config.epoch + Duration::from_millis(ms));
        let serial = d.serial();
        let new: Vec<Publish> = match self.cursor {
            Some((s, at)) if s == serial => d.published()[at.min(d.published().len())..].to_vec(),
            // A new match, or this connection's first look: the current state, as one group.
            _ => {
                self.queue.clear();
                self.play_at = None;
                self.ammo = Ammo::default();
                // What was said before play began, this client hears once it is in the world. A game that loads longer than the countdown
                // first asks when play has just begun, always so in a match of one: it hears that it begins.
                let said = d.published().iter().filter_map(|p| if let Publish::Say(s) = p { Some(*s) } else { None });
                self.says = match d.playing_since() {
                    None => said.collect(),
                    Some(t) if d.lifetime() == 3 && ms < t + JUST_BEGUN_MS => said.last().into_iter().collect(),
                    Some(_) => VecDeque::new(),
                };
                self.queue.push_back(d.current());
                self.cursor = Some((serial, d.published().len()));
                Vec::new()
            }
        };
        if let Some((_, at)) = self.cursor.as_mut() {
            *at += new.len();
        }
        drop(r);
        if users != self.probe_users {
            self.probe_users = users;
            if let Some(filter) = self.plays_for("relic").and_then(|m| m.probe_users) {
                self.put_probe_users(filter);
            }
        }
        for p in new {
            match p {
                Publish::Scoreboard(_) => match self.queue.back_mut() {
                    Some(g) if g.iter().all(|x| matches!(x, Publish::Scoreboard(_))) => *g = vec![p],
                    _ => self.queue.push_back(vec![p]),
                },
                Publish::Say(said) => self.says.push_back(said),
                _ => self.queue.push_back(vec![p]),
            }
        }
    }

    /// The next incident this client is to be told of (udt 18), once it is in the world: the type and the body.
    pub fn take_said(&mut self) -> Option<(u32, Vec<u8>)> {
        let host = self.host.filter(|_| self.in_world)?;
        let said = self.says.pop_front()?;
        let name = said.name();
        let Some(t) = self.config.catalog.index_of(crate::incident_catalog::fnv1(name)) else {
            tracing::warn!("crucible: no incident of 56578 is named {name}; not said");
            return None;
        };
        self.said += 1;
        tracing::info!("⭐ crucible: the host says {name} ({t})");
        Some((t, said.body(crate::script_bridge::host_incident_head(self.said, host))))
    }

    /// Put one group's rows in the table.
    fn apply(&mut self, group: Vec<Publish>, now: Instant) {
        let Some(a) = self.activity.as_ref() else { return };
        let lifetime = a.world.lifetime;
        for p in group {
            match p {
                Publish::Restart { n } => self.start_again(n, now),
                Publish::Round => self.round_begins(now),
                Publish::Tiebreaker => {
                    self.put_zones();
                    self.match_clock_row(now);
                }
                Publish::Clock => self.match_clock_row(now),
                Publish::Incident { index, team } => self.say(index, team),
                Publish::Lifetime { state, score_to_win } => {
                    self.lifetime_now = (state, score_to_win);
                    if state == 3 && self.play_at.is_none() {
                        self.play_at = self.play_began.or_else(|| Some(Instant::now()));
                        if let (Some(key), Some(s)) = (self.scoreboard, self.last_board.clone()) {
                            let ids = &self.identities;
                            let mut image = scoreboard_rows::image(&s, &self.columns, &|k| ids.get(k).copied());
                            scoreboard_hud(&mut image, match_clock(self.play_at, self.host));
                            let has_b = self.rows.get(&key).is_some_and(|r| r.has_b);
                            let b = self.rows.get(&key).and_then(|r| r.b.clone());
                            self.rows.set(key, Row { has_a: true, has_b, a: Some((scoreboard_rows::TAG, image)), b });
                            tracing::info!("crucible: play started: scoreboard sent again with the match clock (host {:?})", self.host);
                        }
                        self.round_begins(now);
                        if !self.rounds {
                            self.put_zones();
                            self.put_rifts();
                        }
                    }
                    let row = self.lifetime_row(state, score_to_win);
                    self.rows.set(lifetime, row);
                }
                Publish::Say(_) => {}
                Publish::Show(s) => self.show(s),
                Publish::Ammo(a) => self.put_ammo(a),
                Publish::Scoreboard(s) => {
                    let Some(key) = self.scoreboard else { continue };
                    let ids = &self.identities;
                    let mut image = scoreboard_rows::image(&s, &self.columns, &|k| ids.get(k).copied());
                    scoreboard_hud(&mut image, match_clock(self.play_at, self.host));
                    self.last_board = Some(s.clone());
                    let has_b = self.rows.get(&key).is_some_and(|r| r.has_b);
                    let b = self.rows.get(&key).and_then(|r| r.b.clone());
                    self.rows.set(key, Row { has_a: true, has_b, a: Some((scoreboard_rows::TAG, image)), b });
                }
            }
        }
    }

    /// The rows of the map this connection's match is on, if its mode plays for `what` ([`crate::pvp::ModeDef::objective`]).
    fn plays_for(&self, what: &str) -> Option<&ModeRows> {
        let map = self.config.objects.get(&self.activity.as_ref()?.world.world)?;
        let r = self.config.registry.lock().ok()?;
        (r.get(self.host?)?.mode().objective.as_deref() == Some(what)).then_some(map)
    }

    /// The ammo crates: each time they come, another one at each place.
    fn put_ammo(&mut self, a: Ammo) {
        use crate::row_encoders as re;
        let Some(map) = self.activity.as_ref().and_then(|l| self.config.objects.get(&l.world.world)).cloned() else { return };
        let (heavy, special) = (a.heavy.saturating_sub(self.ammo.heavy), a.special.saturating_sub(self.ammo.special));
        self.ammo = a;
        if heavy > 0 {
            let crates = if a.alone { map.heavy_alone.map(|k| (k, 0)).into_iter().collect() } else { map.heavy };
            for (key, place) in crates {
                self.put_row(key, re::TAG_OBJECT, re::Turn::There.object(a.heavy, place));
            }
        }
        if special > 0 {
            for key in map.special {
                self.put_row(key, re::TAG_OBJECT, re::Turn::There.object(a.special, 0));
            }
        }
    }

    /// Put out what the match plays for, as every client is shown it.
    fn show(&mut self, s: Shown) {
        if let Some(map) = self.plays_for("relic").cloned() {
            self.show_salvage(&map, s);
        } else if let Some(spark) = self.plays_for("sparks").and_then(|m| m.spark) {
            self.show_rift(spark, s);
        }
    }

    /// Both Rifts, each its own side's, for the whole match.
    fn put_rifts(&mut self) {
        use crate::row_encoders as re;
        let Some((spark, rifts)) = self.plays_for("sparks").and_then(|m| Some((m.spark?, m.rifts.clone()))) else { return };
        for (side, key) in rifts.iter().enumerate() {
            let mut image = re::object_at(1, 0, true);
            re::push_side_command(&mut image, scoreboard_rows::CRUCIBLE_TEAM_BASE + side as i8, 1);
            if self.put_row(*key, re::TAG_OBJECT, image) {
                tracing::info!("⭐ crucible: Rift {key} is side {side}'s");
            }
        }
        self.put_rift_hud(spark, 0, None);
    }

    fn put_rift_hud(&mut self, spark: RowKey, result: u8, runner: Option<RowKey>) {
        let name = crate::incident_catalog::fnv1;
        let [a, b] = pvp_objectives::HUD_RUNNER_NUMBERS;
        self.put_hud(&[(a, 0.0), (b, 0.0), (name(pvp_objectives::HUD_CARRY_RESULT), f32::from(result))],
            &[(name(pvp_objectives::HUD_RUNNER), runner), (name(pvp_objectives::HUD_SPARK), Some(spark))]);
    }

    /// Rift: the Spark from when its coming shows until somebody has it; then the HUD has them in its place.
    fn show_rift(&mut self, spark: RowKey, s: Shown) {
        use crate::row_encoders as re;
        let now = Instant::now();
        let is = if matches!(s.stage, Stage::SparkComing { .. } | Stage::Spark) { re::Turn::There } else { re::Turn::Gone };
        let mut image = is.object(s.turn, 0);
        let mut runner = None;
        match s.stage {
            Stage::SparkComing { at, wait } => {
                let left = at.saturating_sub(self.config.ms(now)).min(wait);
                let stamp = self.stamp(now);
                re::push_wait_command(&mut image, wait as f64 / 1000.0, (wait - left) as f64 / 1000.0, stamp);
                re::push_users_command(&mut image, re::Users::Nobody, 1);
                re::push_marker_number(&mut image, 0);
            }
            Stage::Spark => {
                re::push_users_command(&mut image, re::Users::Everybody, 2);
                re::push_marker_number(&mut image, 1);
            }
            Stage::Runner { who, .. } => {
                let slot = self.config.registry.lock().ok().and_then(|r| r.get(self.host?)?.member(who).map(|m| m.slot));
                let group = self.activity.as_ref().map(|a| a.world.lifetime.group);
                runner = slot.zip(group).and_then(|(slot, group)| player_row(&self.rows, group, slot));
            }
            _ => {}
        }
        self.put_row(spark, re::TAG_OBJECT, image);
        self.put_rift_hud(spark, s.result, runner);
    }

    /// Salvage: the Relic at its place while it is to be had or a probe works at it; its zone while nobody has it; the probe, of the side
    /// that took it, for the other side to stop.
    fn show_salvage(&mut self, map: &ModeRows, s: Shown) {
        use crate::row_encoders as re;
        let (Some(zone), Some(probe), Some(users)) = (map.capture_zone, map.probe, map.probe_users) else { return };
        let (relic, open, working) = match s.stage {
            Stage::Relic { place } => (Some(place), true, None),
            Stage::Probe { place, side } => (Some(place), false, Some((place, Some(side)))),
            Stage::Over { place } => (None, false, Some((place, None))),
            _ => (None, false, None),
        };
        for (i, key) in map.relics.iter().enumerate() {
            let is = match relic {
                Some(r) if r == i => re::Turn::There,
                Some(_) => re::Turn::ToCome,
                None => re::Turn::Gone,
            };
            self.put_row(*key, re::TAG_OBJECT, is.object(s.turn, 0));
        }
        let at = relic.or(working.map(|w| w.0)).unwrap_or(0) as u32;
        self.put_row(zone, re::TAG_OBJECT, re::relic_zone(s.turn, at, if open { re::Turn::There } else { re::Turn::Gone }));
        match working {
            Some((_, Some(side))) => {
                let mut image = re::Turn::There.object(s.turn, at);
                re::push_side_command(&mut image, scoreboard_rows::CRUCIBLE_TEAM_BASE + side as i8, 1);
                re::push_users_command(&mut image, re::Users::These(re::MappedRef { group: users.group, kind: users.kind, index: users.index }), 1);
                self.put_row(probe, re::TAG_OBJECT, image);
            }
            // It folds itself up: it stays as it is until its time is over.
            Some((_, None)) => {}
            None => {
                let is = if open { re::Turn::ToCome } else { re::Turn::Gone };
                self.put_row(probe, re::TAG_OBJECT, is.object(s.turn, at));
            }
        }
        let name = crate::incident_catalog::fnv1;
        let working = working.is_some_and(|w| w.1.is_some());
        self.put_hud(&[(name(pvp_objectives::HUD_PROBE_RESULT), f32::from(s.result))],
            &[(name(pvp_objectives::HUD_CAPTURE_ZONE), open.then_some(zone)), (name(pvp_objectives::HUD_PROBE), working.then_some(probe))]);
    }

    /// The other side's players in the filter of the probe that is out.
    fn put_probe_users(&mut self, filter: RowKey) {
        use crate::row_encoders as re;
        let who: Vec<_> = self.probe_users.iter().map(|k| re::MappedRef { group: k.group, kind: k.kind, index: k.index }).collect();
        self.put_row(filter, re::TAG_OBJECT_FILTER, re::players_filter(&who));
    }

    /// The zones this connection's match plays for: the map's own, in a mode with zones; in rounds, the one that ends them.
    fn zones(&self) -> &[RowKey] {
        if self.rounds {
            let map = self.activity.as_ref().and_then(|a| self.config.objects.get(&a.world.world));
            return map.map_or(&[], |m| m.tiebreaker.as_slice());
        }
        self.plays_for("zones").map_or(&[], |m| &m.zones)
    }

    /// Give a row of the map's list the value `image` of type `tag`; what the client reports in it stays. False: the list has no such row.
    fn put_row(&mut self, key: RowKey, tag: u32, image: Vec<u8>) -> bool {
        let Some(row) = self.rows.get(&key) else {
            tracing::warn!("crucible: the map's list has no row {key}");
            return false;
        };
        let row = Row { has_a: true, has_b: row.has_b, a: Some((tag, image)), b: row.b.clone() };
        self.rows.set(key, row)
    }

    /// Name the HUD what it draws the mode's own panel from ([`crate::row_encoders::hud_image`]).
    fn put_hud(&mut self, values: &[(u32, f32)], rows: &[(u32, Option<RowKey>)]) {
        use crate::row_encoders as re;
        let Some(group) = self.activity.as_ref().map(|a| a.world.lifetime.group) else { return };
        let Some(key) = self.rows.rows().map(|(k, _)| *k).filter(|k| k.group == group && k.kind == re::KIND_HUD).min_by_key(|k| k.index) else {
            tracing::warn!("crucible: the frame group {group:#x} has no HUD row (kind 8): the mode's own panel stays empty");
            return;
        };
        let rows: Vec<_> = rows.iter().map(|(name, k)| (*name, k.map(|k| re::MappedRef { group: k.group, kind: k.kind, index: k.index }))).collect();
        self.put_row(key, re::TAG_HUD, re::hud_image(values, &rows));
    }

    /// Put the match's zones out, open and nobody's, and on the HUD.
    fn put_zones(&mut self) {
        use crate::row_encoders as re;
        let zones = self.zones().to_vec();
        self.tiebreaks += u32::from(self.rounds);
        for (letter, key) in zones.iter().enumerate() {
            let zone = if self.rounds { re::tiebreaker_zone(self.tiebreaks, re::Turn::There) } else { re::zone_object(letter as u32, 1) };
            if self.put_row(*key, re::TAG_OBJECT, zone) {
                tracing::info!("⭐ crucible: zone {key} is open");
            }
        }
        // The zone that ends a round is no panel's, and is gone with the round.
        if !zones.is_empty() && !self.rounds {
            let no_name = crate::incident_catalog::fnv1("");
            self.put_hud(&[], &zones.iter().map(|z| (no_name, Some(*z))).collect::<Vec<_>>());
        }
    }

    /// Bring the match's crates into this client's table, and tell it what is said of them ([`crate::pvp_field`]).
    fn sync_field(&mut self, now: Instant) {
        let config = Arc::clone(&self.config);
        let (Some((maps, options)), Some(host), Some(a)) = (config.field.as_ref(), self.host, self.activity.as_ref()) else { return };
        let ms = config.ms(now);
        let (puts, said) = {
            let Ok(mut r) = config.registry.lock() else { return };
            let Some(d) = r.get_mut(host) else { return };
            if d.field().is_none() {
                let Some(rows) = maps.get(&a.world.world) else { return };
                let rules = FieldRules::of(options, d.record().unwrap_or(0), d.mode().rounds.is_some());
                // A list that serves a row as taken away has its reason (a map made anew has fewer crates).
                let there = |k: &RowKey| self.rows.get(k).is_some_and(|r| r.a.as_ref().is_none_or(|(_, v)| v.get(8) != Some(&0)));
                d.set_field(Field::new(rows, rules, there));
            }
            let Some(f) = d.field() else { return };
            let from = *self.field_said.get_or_insert(f.said().len());
            (f.puts(), f.said().get(from..).unwrap_or(&[]).to_vec())
        };
        for (key, put) in puts {
            let held = self.rows.get(&key).and_then(|r| r.a.as_ref());
            if self.field_puts.get(&key).is_some_and(|(p, image)| *p == put && held.is_some_and(|(_, v)| v == image)) {
                continue;
            }
            let stamp = |at: u64| self.rows_stamp(now, ms.saturating_sub(at));
            let (tag, image) = match put_image(&put, &stamp) {
                Ok(v) => v,
                Err(e) => {
                    tracing::warn!("crucible: row {key} not put out: {e}");
                    continue;
                }
            };
            let Some(row) = self.rows.get(&key) else { continue };
            let row = Row { has_a: true, has_b: row.has_b, a: Some((tag, image.clone())), b: row.b.clone() };
            self.rows.set(key, row);
            self.field_puts.insert(key, (put, image));
        }
        for name in said {
            self.field_said = self.field_said.map(|n| n + 1);
            self.tell(name);
        }
    }

    /// The host stamp of `ago` milliseconds before `now`.
    fn rows_stamp(&self, now: Instant, ago: u64) -> u32 {
        let t = self.session_stamp.map_or(0, |(t, at)| t + (now.saturating_duration_since(at).as_millis() / 100) as u32);
        t.saturating_sub((ago / 100) as u32)
    }

    /// Say an incident that is about nobody to this client: the head alone, which names this host.
    fn tell(&mut self, name: u32) {
        let (Some(host), Some(id)) = (self.host, self.config.catalog.index_of(name)) else {
            tracing::warn!("crucible: no incident of 56578 is named {name:#010x}; not said");
            return;
        };
        if self.config.catalog.payload_selector(id) != Some(0) {
            tracing::warn!("crucible: incident {id} ({name:#010x}) is about somebody; not said");
            return;
        }
        self.incident_word = self.incident_word.wrapping_add(1);
        let head = crate::script_bridge::host_incident_head(self.incident_word, host);
        self.incidents.push_back(crate::state::incident_image(id, &head));
        tracing::info!("⭐ crucible: incident {id} ({name:#010x}) for {:#x}", self.me.unwrap_or(0));
    }

    /// The console that simulates the match says which of its objects stand.
    fn field_reports(&self, rows: &[crate::sense::RowStateSense], now: Instant) {
        let (Some(host), Some(me), true) = (self.host, self.me, self.config.field.is_some()) else { return };
        let Ok(mut r) = self.config.registry.lock() else { return };
        let Some(d) = r.get_mut(host).filter(|d| d.physics_host().is_none_or(|h| h == me)) else { return };
        for s in rows.iter().filter(|s| s.kind == crate::row_encoders::KIND_OBJECT) {
            if let Some((incarnation, stands)) = crate::row_encoders::object_stands(&s.image) {
                d.object(&RowKey { group: s.group, kind: s.kind, index: s.index }, incarnation, stands, self.config.ms(now));
            }
        }
    }

    /// This member's own game reported rows (udt 6): a zone says whose it is.
    pub fn row_states(&mut self, rows: &[crate::sense::RowStateSense], now: Instant) {
        self.field_reports(rows, now);
        let Some(host) = self.host.filter(|_| !rows.is_empty() && !self.config.objects.is_empty()) else { return };
        let zones = self.zones().to_vec();
        let relic_zone = self.plays_for("relic").and_then(|m| m.capture_zone);
        let side = |owner: i8| (owner >= scoreboard_rows::CRUCIBLE_TEAM_BASE).then(|| i32::from(owner - scoreboard_rows::CRUCIBLE_TEAM_BASE));
        for r in rows {
            let key = RowKey { group: r.group, kind: r.kind, index: r.index };
            if relic_zone == Some(key) {
                if let (Some((owner, _)), Ok(mut m)) = (crate::row_encoders::zone_state(&r.image), self.config.registry.lock()) {
                    m.relic_zone(host, side(owner), self.config.ms(now));
                }
                continue;
            }
            let Some(zone) = zones.iter().position(|z| *z == key) else { continue };
            let Some((owner, _)) = crate::row_encoders::zone_state(&r.image) else { continue };
            let team = side(owner);
            // One who joins later starts with every zone nobody's: that takes none from who has it.
            if self.zones_said.insert(zone) && team.is_none() {
                continue;
            }
            if let Ok(mut m) = self.config.registry.lock() {
                m.zone(host, zone, zones.len(), team, self.config.ms(now));
            }
        }
    }

    /// The next udt 5 frame for a Crucible connection, if one is due: the full list, a delta, or
    /// a heartbeat. Call it on every poll.
    pub fn sensor_due(&mut self, now: Instant) -> Option<Vec<u8>> {
        if !self.active() {
            return None;
        }
        self.pull(now);
        self.restart_due(now);
        self.sync_field(now);
        // a list sent before the client's world is built is dropped: re-send at 10 s steps.
        if self.full_resend_at.is_some_and(|t| now >= t) {
            if self.rows.full_frames < FULL_RESEND_LIMIT {
                self.rows.request_full();
                self.full_resend_at = Some(now + FULL_RESEND_EVERY);
            } else {
                self.full_resend_at = None;
            }
        }
        let mut frame = None;
        while let Some(done) = self.codec.as_mut().and_then(CodecWorker::poll) {
            match done {
                Ok(CodecDone::Frame(r)) => {
                    if let Some(plan) = self.in_flight.take() {
                        frame = frame.or(self.finish(plan, r, now));
                    }
                }
                Ok(CodecDone::Object(r)) => self.said(r),
                Err(e) => {
                    if let Some(plan) = self.in_flight.take() {
                        self.finish(plan, Err(e), now);
                    }
                    self.encoding.clear();
                    self.codec = None;
                    break;
                }
            }
        }
        if frame.is_some() {
            return frame;
        }
        let backing_off = self.retry_at.is_some_and(|t| now < t);
        if self.in_flight.is_none() && !backing_off {
            // Before the world's full list: everything queued is the current state. After it: one
            // group per frame, so each lifetime value lands on its own.
            let results = |g: &Vec<Publish>| g.iter().any(|p| matches!(p, Publish::Lifetime { state, .. } if *state >= 6));
            let held = self.between_rounds(now) && self.queue.front().is_some_and(results);
            if !self.rows.full_delivered() {
                while !(self.between_rounds(now) && self.queue.front().is_some_and(results)) {
                    let Some(g) = self.queue.pop_front() else { break };
                    self.apply(g, now);
                }
            } else if self.rows.dirty_len() == 0 && !held {
                if let Some(g) = self.queue.pop_front() {
                    self.apply(g, now);
                }
            }
            if let Some(plan) = self.rows.plan() {
                let codec = self.codec.get_or_insert_with(|| (self.config.codec)());
                codec.submit(CodecJob::Frame(plan.clone()));
                self.in_flight = Some(plan);
                // An incident submitted just before it is done first.
                while let Some(Ok(done)) = self.codec.as_mut().and_then(CodecWorker::poll) {
                    match done {
                        CodecDone::Object(r) => self.said(r),
                        CodecDone::Frame(r) => {
                            let plan = self.in_flight.take().expect("just set");
                            if let Some(f) = self.finish(plan, r, now) {
                                return Some(f);
                            }
                            break;
                        }
                    }
                }
            }
        }
        self.rows.heartbeat_due(now)
    }

    fn finish(&mut self, plan: FramePlan, result: Result<crate::row_encoders::EncodedFrame, String>, now: Instant) -> Option<Vec<u8>> {
        let fail = |this: &mut Self, plan: FramePlan, e: String| {
            tracing::warn!("crucible udt 5 {} not sent: {e}", if plan.full { "full list" } else { "delta" });
            this.rows.failed(plan);
            this.retry_at = Some(now + CODEC_BACKOFF);
            None
        };
        match result {
            Ok(mut f) => {
                let stamp = self.rows.tick(now);
                match self.rows.stamp_at(&mut f.bytes, f.stamp_bit, plan.init, stamp) {
                    Ok(()) => {
                        self.rows.sent(&plan, now);
                        self.retry_at = None;
                        self.frames_sent += 1;
                        if plan.full { tracing::info!("crucible: udt 5 full list #{} sent ({} rows)", self.rows.full_frames, plan.entries.len()); }
                        Some(f.bytes)
                    }
                    Err(e) => fail(self, plan, e),
                }
            }
            Err(e) => fail(self, plan, e),
        }
    }
}

/// A row's value for what the match wants in it; `stamp` turns a time of the match into this connection's stamps.
fn put_image(put: &Put, stamp: &dyn Fn(u64) -> u32) -> Result<(u32, Vec<u8>), String> {
    use crate::row_encoders as re;
    Ok(match put {
        Put::Object { incarnation, place, present, usable, clock } => {
            // A crate looks as if it is coming while its clock is on, and can be had once it is switched off: not saying
            // anything of it leaves it on (`0x3cb930`, `0x3cb5a0`).
            let off = re::ObjectTimer { active: false, running: false, max: 0, offset: 0, start: 0, rate: 0.0 };
            let clock = clock
                .map(|(from, until)| re::ObjectTimer { active: true, running: true, max: ((until - from) / 100) as u32, offset: 0, start: stamp(from), rate: 1.0 })
                .or(usable.map(|_| off));
            (re::TAG_OBJECT, re::match_object(*incarnation, *place, *present, *usable, clock))
        }
        Put::Filter(objects) => (re::TAG_OBJECT_FILTER, re::objects_filter(objects)?),
        Put::HopOn { filter, trigger } => (re::TAG_HOP_ON, re::hop_on_filter(filter, *trigger)),
    })
}

/// the launch's `D1_AH_SENSOR_AUTHORITY=<machine>[,<seq>[,<applied>]]`, as main.rs does.
fn launch_authority() -> Option<d1_oracle::sensor::SensorAuthority> {
    crate::generated::sensor_authority(None)
}

/// `D1_AH_CRUCIBLE_PLAYER_TEAM`: one spawn team for every player, for a lab run.
pub(crate) fn forced_team() -> Option<i32> {
    std::env::var("D1_AH_CRUCIBLE_PLAYER_TEAM").ok()?.trim().parse().ok()
}

/// The record of the player at `slot`: `group`'s kind-12 rows in order, the lowest sub being slot 0.
fn player_row(rows: &RowTable, group: u32, slot: Option<usize>) -> Option<RowKey> {
    let first = player_rows(rows, group).min()?;
    Some(RowKey { group, kind: crate::row_encoders::KIND_PLAYER_BUNDLE, index: first + slot.unwrap_or(0) as i16 })
}

/// The indices of `group`'s player records: one for each seat of the match.
fn player_rows(rows: &RowTable, group: u32) -> impl Iterator<Item = i16> + '_ {
    rows.rows().map(|(k, _)| k).filter(move |k| k.group == group && k.kind == crate::row_encoders::KIND_PLAYER_BUNDLE).map(|k| k.index)
}

/// The player bundle's A `+0x49` (i8, beside the key): the side the Guardian's body spawns on.
/// 56578 compares two bodies' sides to tell friend from enemy; 0, every mission player's, is one
/// side for all, and the Crucible's are [`scoreboard_rows::CRUCIBLE_TEAM_BASE`] + the team.
const PLAYER_SIDE: usize = 0x49;

/// Name one member on their player bundle, the record the client waits for before it spawns them:
/// [`player_row`] at the member's slot, with the member's match team at A `+0x38`. Every client is sent every member's record; one who left is put back to
/// the default. A list whose own group has no such record is left alone.
/// ⚠ A free-for-all member has no match team and is given their slot as one: a stand-in.
fn name_player(rows: &mut RowTable, group: u32, m: &Member) {
    use crate::row_encoders as re;
    let slot = m.slot.unwrap_or(0);
    let Some(key) = player_row(rows, group, m.slot) else { return };
    let (Some(player), Some(mut row)) = (re::player_key_of_identity(&m.character.identity), rows.get(&key).cloned()) else { return };
    let named = row.a.as_ref().is_some_and(|(_, v)| v.get(0x40..0x48) == Some(&player[..]));
    if !m.present {
        if named {
            rows.reset(key);
        }
        return;
    }
    let mut image = re::player_bundle_image(player, true);
    let team = m.side();
    image[0x38..0x3C].copy_from_slice(&team.to_le_bytes());
    image[PLAYER_SIDE] = (scoreboard_rows::CRUCIBLE_TEAM_BASE + team as i8) as u8;
    row.has_a = true;
    row.a = Some((re::TAG_PLAYER_BUNDLE, image));
    if rows.set(key, row) {
        tracing::info!("crucible: player bundle {key} names the player at slot {slot} (team {team})");
    }
}

/// The match clock's value: world ticks since play started and the host id, once both are known.
fn match_clock(play_at: Option<Instant>, host: Option<u64>) -> Option<(i32, u64)> {
    let (at, h) = (play_at?, host?);
    let ticks = (at.elapsed().as_secs_f64() * world_ticks_per_second()).min(f64::from(i32::MAX)) as i32;
    Some((ticks, h))
}

/// What the top HUD needs from a scoreboard image ([`scoreboard_rows`] has the layout and where
/// each field was read): every team row active, team ids moved to the Crucible ids (16..), and
/// the match clock when `clock` is known. Nothing else in the image changes.
fn scoreboard_hud(b: &mut [u8], clock: Option<(i32, u64)>) {
    use scoreboard_rows as sr;
    if b.len() < sr::SIZE {
        return;
    }
    let n = i32::from_le_bytes(b[sr::TEAM_COUNT..sr::TEAM_COUNT + 4].try_into().unwrap()).clamp(0, sr::TEAM_CAPACITY as i32) as usize;
    for i in 0..n {
        let t = sr::TEAM_ROWS + sr::TEAM_STRIDE * i;
        let id = b[t + sr::TEAM_ID] as i8;
        if (0..sr::CRUCIBLE_TEAM_BASE).contains(&id) {
            b[t + sr::TEAM_ID] = (id + sr::CRUCIBLE_TEAM_BASE) as u8;
        }
        b[t + sr::TEAM_ACTIVE] = 1;
    }
    if let Some((ticks, host)) = clock {
        b[sr::CLOCK_TICKS..sr::CLOCK_TICKS + 4].copy_from_slice(&ticks.to_le_bytes());
        b[sr::CLOCK_HOST..sr::CLOCK_HOST + 8].copy_from_slice(&host.to_le_bytes());
    }
}

/// The timer value (`0x80800AB3`, 36 bytes) of a frame group's kind-17 row. 56578 eboot
/// addresses, unverified; the layout is read from the code that evaluates it, `0x52D2D0`:
/// time left = base + offset - clamp(offset + round((now - start) x rate), min, max), divided by
/// the world rate. The HUD's time text takes it from the activity lifetime's first linked timer
/// (`0x50CA50` -> `0x51E260`; poked once to 125, it showed 2:06). `now` is the client's world-clock
/// tick, set from each udt-5 frame's stamp (`0x6A2910`), so `start` is a host stamp and `rate`
/// turns stamps into world ticks. `+0x1C` (a bool) and `+0x20` (an i32) are left 0: meaning open.
mod timer {
    pub const LEN: usize = 36;
    pub const RUNNING: usize = 0x0;
    pub const MIN: usize = 0x4;
    pub const MAX: usize = 0x8;
    pub const OFFSET: usize = 0xC;
    pub const BASE: usize = 0x10;
    pub const START: usize = 0x14;
    pub const RATE: usize = 0x18;
}

/// The timer image of [`timer_image`] as it stands before it runs: all of its time left.
fn standing_timer(left: i32) -> Vec<u8> {
    let mut img = timer_image(left, 0, 0.0);
    img[timer::RUNNING] = 0;
    img
}

/// A running timer image counting down `left` world ticks from host stamp `start`.
fn timer_image(left: i32, start: u32, rate: f32) -> Vec<u8> {
    let mut img = vec![0u8; timer::LEN];
    img[timer::RUNNING] = 1;
    img[timer::MIN..timer::MIN + 4].copy_from_slice(&0i32.to_le_bytes());
    img[timer::MAX..timer::MAX + 4].copy_from_slice(&left.to_le_bytes());
    img[timer::OFFSET..timer::OFFSET + 4].copy_from_slice(&0i32.to_le_bytes());
    img[timer::BASE..timer::BASE + 4].copy_from_slice(&left.to_le_bytes());
    img[timer::START..timer::START + 4].copy_from_slice(&start.to_le_bytes());
    img[timer::RATE..timer::RATE + 4].copy_from_slice(&rate.to_le_bytes());
    img
}

impl CrucibleConn {
    /// a bot (a lab bot with no console, crucible-bot-join in the control file) joins this connection's match as a member.
    pub fn bot_join(&mut self, character: u64, fireteam: u64, now: Instant) {
        let (Some(host), Some((map, playlist))) = (self.host, self.match_map) else {
            tracing::warn!("crucible: bot {character:#x} cannot join: this connection is in no match");
            return;
        };
        let mut identity = vec![0u8; 40];
        identity[0..8].copy_from_slice(crate::pvp_driver::BOT);
        identity[0x18..0x20].copy_from_slice(&character.to_le_bytes());
        identity[0x20..0x28].copy_from_slice(&fireteam.to_le_bytes());
        // Without a slot of its own every bot was named on the record of slot 0, the player's: their name and team changed there
        // with each list (27 Dec, seen in a Skirmish).
        let seats = self.activity.as_ref().map_or(0, |a| player_rows(&self.rows, a.world.lifetime.group).count());
        let ms = self.config.ms(now);
        let r = self.config.registry.lock().map_err(|_| "the match registry is poisoned".to_string()).and_then(|mut r| {
            let slot = r.seat_for(host, character, seats);
            r.join(host, map, playlist, Member::new(crate::rewards::CharacterRef { identity }, slot, fireteam), ms)
        });
        match r {
            Ok(()) => tracing::info!("crucible: bot {character:#x} joins host {host:#018x} (fireteam {fireteam:#x})"),
            Err(e) => tracing::warn!("crucible: bot {character:#x} could not join: {e}"),
        }
    }

    /// this table's stamps count from the session's stamp origin.
    pub fn align_stamp(&mut self, tick: u32, at: Instant) {
        self.rows.align_to(tick, at);
    }

    /// The host's stamp at `now`, by which the client's clocks count: the session's, else this table's own.
    fn stamp(&mut self, now: Instant) -> u32 {
        match self.session_stamp {
            Some((t, at)) => t + (now.saturating_duration_since(at).as_millis() / 100) as u32,
            None => self.rows.tick(now),
        }
    }

    /// the match's time left on the frame group's timer row.
    fn match_clock_row(&mut self, now: Instant) {
        use crate::row_encoders as re;
        let (Some(host), Some(a)) = (self.host, self.activity.as_ref()) else { return };
        let group = a.world.lifetime.group;
        let Some(key) = self.rows.rows().map(|(k, _)| *k).filter(|k| k.group == group && k.kind == re::KIND_TIMER).min_by_key(|k| k.index) else {
            tracing::warn!("crucible: the frame group {group:#x} has no timer row (kind 17): no match clock on screen");
            return;
        };
        let ms = self.config.ms(now);
        let ends = self.config.registry.lock().ok().and_then(|r| r.get(host)?.ends_at());
        let Some(ends) = ends else {
            tracing::info!("crucible: the match has no time limit: the timer row stays as it is");
            return;
        };
        // base/max are world ticks; start is the host stamp now; rate turns stamps into world ticks.
        // In one native run (13 Dec 07:30) rate 1 ran the countdown at a third of game time and
        // rate 3 at one second a second.
        let per_s = world_ticks_per_second();
        let left = (ends.saturating_sub(ms) as f64 / 1000.0 * per_s).min(f64::from(i32::MAX)) as i32;
        let start = self.stamp(now);
        let rate = (per_s / STAMPS_PER_SECOND) as f32;
        let img = timer_image(left, start, rate);
        self.rows.set(key, Row { has_a: true, has_b: false, a: Some((re::TAG_TIMER, img)), b: None });
        tracing::info!("crucible: match clock: timer row {key} counts down {left} world ticks from stamp {start} at rate {rate}");
    }

    /// A round's clock before the round: the whole of its time, standing still.
    fn standing_clock(&mut self) {
        use crate::row_encoders as re;
        let limit = self.config.registry.lock().ok().and_then(|r| r.get(self.host?)?.mode().rounds.as_ref()?.time_limit_s);
        let (Some(limit), Some(group)) = (limit, self.activity.as_ref().map(|a| a.world.lifetime.group)) else { return };
        let Some(key) = self.rows.rows().map(|(k, _)| *k).filter(|k| k.group == group && k.kind == re::KIND_TIMER).min_by_key(|k| k.index) else { return };
        let img = standing_timer((f64::from(limit) * world_ticks_per_second()) as i32);
        self.rows.set(key, Row { has_a: true, has_b: false, a: Some((re::TAG_TIMER, img)), b: None });
    }

    /// a bot reports incidents (56578 incident indices), as its console's udt 18 would.
    pub fn bot_report(&mut self, character: u64, incidents: &[u32], now: Instant) {
        let Some(host) = self.host else { return };
        let names: Vec<u32> = incidents.iter().filter_map(|t| self.config.catalog.name_hash(*t)).collect();
        let ms = self.config.ms(now);
        if let Ok(mut r) = self.config.registry.lock() {
            r.bot_report(host, character, &names, ms);
        }
        tracing::info!("crucible: bot {character:#x} reports {incidents:?}");
    }
}

impl Drop for CrucibleConn {
    fn drop(&mut self) {
        let ms = self.config.ms(Instant::now());
        self.leave(ms);
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::pvp_driver::tests::{data, identity, playlist_of};
    use crate::pvp_driver::{incidents, DriverConfig, MatchRegistry, Shared};
    use crate::pvp_objectives::tests::Bits;
    use crate::rewards::{ActivityOutcome, ActivityRewards, CharacterRef, RecordingRewards};
    use crate::row_encoders::{EncodedFrame, KIND_LIFETIME};

    const GROUP: u32 = 0x5A5A_0001;
    const LIST: &str = "@authority 13
@phase 0
0x5a5a0001 0xf 0 1 0
0x5a5a0001 0x6 0 1 0
";

    fn base() -> d1_oracle::sensor::SensorPhaseUpdate {
        d1_oracle::sensor::SensorPhaseUpdate { gen: 0, name_hash: GROUP, name_i8: KIND_LIFETIME, name_sub: 3, phase: 0, tail: None, clients: Vec::new(), authority: None }
    }

    #[derive(Default)]
    struct Wire {
        /// Each frame's plan, per connection.
        frames: Vec<(usize, FramePlan)>,
    }

    fn recording(wire: Arc<Mutex<Wire>>, conn: usize) -> CodecMaker {
        Arc::new(move || {
            let wire = wire.clone();
            CodecWorker::inline(Box::new(move |job| match job {
                CodecJob::Frame(plan) => {
                    wire.lock().unwrap().frames.push((conn, plan.clone()));
                    let mut bytes = d1_oracle::sensor::heartbeat_frame(plan.gen, 0);
                    bytes.push(plan.entries.len() as u8);
                    CodecDone::Frame(Ok(EncodedFrame { bytes, stamp_bit: 9 }))
                }
                CodecJob::Object { image, .. } => CodecDone::Object(Ok((image.len() as u32 * 8, image.clone()))),
            }))
        })
    }

    /// A map with its world line, a playlist of `mode`, and a recording codec per connection.
    struct Bench {
        registry: SharedRegistry,
        rewards: Arc<Mutex<RecordingRewards>>,
        wire: Arc<Mutex<Wire>>,
        map: u32,
        epoch: Instant,
        line: CrucibleActivity,
        objects: HashMap<String, ModeRows>,
        field: Option<(HashMap<String, std::collections::BTreeMap<String, RowKey>>, crate::pvp_field::ModeOptions)>,
    }

    impl Bench {
        fn new(mode: &str, flavour: Option<&str>, config: DriverConfig) -> Self {
            // The fake clients say nothing of their worlds; a test that is about them sets the wait again.
            let config = DriverConfig { arrival_ms: if config.arrival_ms == DriverConfig::default().arrival_ms { 0 } else { config.arrival_ms }, ..config };
            let d = data();
            let mut maps: Vec<u32> = d.maps.iter().map(|m| m.hash).collect();
            maps.sort_unstable();
            let map = maps[0];
            let playlist = playlist_of(&d, mode, flavour);
            let rewards = Arc::new(Mutex::new(RecordingRewards::default()));
            let r: Arc<Mutex<dyn ActivityRewards + Send>> = rewards.clone();
            let registry = MatchRegistry::shared(Shared::new(d, config, Some(r)));
            let line = CrucibleActivity::parse(&format!("470 crucible_map {GROUP:#x} list.txt hash={map:#x} playlist={playlist:#x}"), &base(), &|_| Ok(LIST.to_string()), None).unwrap();
            Self { registry, rewards, wire: Arc::new(Mutex::new(Wire::default())), map, epoch: Instant::now(), line, objects: HashMap::new(), field: None }
        }

        fn conn(&self, n: usize) -> CrucibleConn {
            let catalog = crate::incident_catalog::IncidentCatalog::load(
                &std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../../fixtures/56578/incidents-56578.tsv"),
            )
            .unwrap();
            let config = CrucibleConfig {
                registry: self.registry.clone(),
                activities: [(470u16, self.line.clone())].into_iter().collect(),
                hash_of_index: HashMap::new(),
                columns: Columns::crucible(),
                round_columns: Columns::rounds(),
                codec: recording(self.wire.clone(), n),
                catalog: Arc::new(catalog),
                tail: None,
                gen: 0,
                playlist: None,
                matches_file: None,
                epoch: self.epoch,
                objects: self.objects.clone(),
                field: self.field.clone(),
            };
            CrucibleConn::new(Arc::new(config))
        }

        fn at(&self, ms: u64) -> Instant {
            self.epoch + Duration::from_millis(ms)
        }
    }

    fn join_request(c: &CharacterRef, fireteam: u64) -> ClientMessage {
        use d1_oracle::activity_host::replicate_membership::{IDENTITY_SIZE, JOIN_REQUEST_IDENTITY, JOIN_REQUEST_PROPERTIES};
        let mut image = vec![0u8; JOIN_REQUEST_PROPERTIES + 0x100];
        image[JOIN_REQUEST_IDENTITY..JOIN_REQUEST_IDENTITY + IDENTITY_SIZE].copy_from_slice(&c.identity);
        image[JOIN_REQUEST_PROPERTIES + 0xA0..JOIN_REQUEST_PROPERTIES + 0xA8].copy_from_slice(&fireteam.to_le_bytes());
        ClientMessage::JoinRequest { struct_image: image }
    }

    /// A udt 18 naming these incidents by their 56578 index.
    fn incident(indices: &[u32]) -> ClientMessage {
        let mut image = vec![0u8; crate::completion::ENVELOPE_SIZE];
        image[0..4].copy_from_slice(&(indices.len() as u32).to_le_bytes());
        for (k, i) in indices.iter().enumerate() {
            image[4 + 4 * k..8 + 4 * k].copy_from_slice(&i.to_le_bytes());
        }
        ClientMessage::Other { user_defined_type: 18, struct_image: image }
    }

    /// A client's report that `killer` (0: nobody) killed `victim`, with those who helped (see [`Bits::kill`]).
    fn killed(killer: u64, victim: u64, helped: &[(u64, u64)]) -> ClientMessage {
        ClientMessage::Other { user_defined_type: 18, struct_image: Bits::kill(killer, victim, helped).image(&[734, 1825, 2079, 2695]) }
    }

    const KILL_CHAIN: [u32; 2] = [734, 1825];
    const DIED: [u32; 1] = [2079];
    const HOST: u64 = 0xD1A0_0000_0000_0042;

    /// Poll every connection from `from` to `to` ms in 100 ms steps.
    fn run(b: &Bench, conns: &mut [CrucibleConn], from: u64, to: u64) {
        let mut t = from;
        while t <= to {
            for c in conns.iter_mut() {
                c.sensor_due(b.at(t));
            }
            t += 100;
        }
    }

    fn lifetime_of(plan: &FramePlan, key: RowKey) -> Option<i8> {
        plan.entries.iter().find(|(k, _)| *k == key).and_then(|(_, r)| r.a.as_ref()).map(|(_, i)| i[0] as i8)
    }

    /// The lifetimes conn `n`'s frames carried, in order (repeats in a full list dropped).
    fn lifetimes(w: &Wire, n: usize, key: RowKey) -> Vec<i8> {
        let mut v: Vec<i8> = Vec::new();
        for (c, p) in &w.frames {
            if *c == n {
                if let Some(l) = lifetime_of(p, key) {
                    if v.last() != Some(&l) {
                        v.push(l);
                    }
                }
            }
        }
        v
    }

    fn board_of(plan: &FramePlan, key: RowKey) -> Option<Vec<u8>> {
        plan.entries.iter().find(|(k, _)| *k == key).and_then(|(_, r)| r.a.as_ref()).map(|(_, i)| i.clone())
    }

    fn f32_at(b: &[u8], at: usize) -> f32 {
        f32::from_le_bytes(b[at..at + 4].try_into().unwrap())
    }

    fn i32_at(b: &[u8], at: usize) -> i32 {
        i32::from_le_bytes(b[at..at + 4].try_into().unwrap())
    }

    /// ⭐ A whole synthetic Control match through four fake clients: join, countdown, kills and
    /// deaths reported by the consoles, zone captures, the score limit, results, post-game,
    /// rematch; every frame's lifetime in order; the final board before 6; one grant each.
    #[test]
    fn a_whole_control_match_through_fake_clients() {
        let b = Bench::new("control", None, DriverConfig::default());
        let lifetime = b.line.world.lifetime;
        let board = b.line.scoreboard_key().expect("the list's kind-15 row");
        let mut conns: Vec<CrucibleConn> = (0..4).map(|n| b.conn(n)).collect();
        let ids: Vec<CharacterRef> = (1..=4).map(|n| identity(n, if n <= 2 { 11 } else { 22 })).collect();
        // The formed match: four players, two fireteams.
        b.registry.lock().unwrap().formed(crate::pvp_driver::MatchSetup {
            host: HOST,
            map: b.map,
            playlist: b.line.playlist.unwrap(),
            expected_players: Some(4),
            fireteams: vec![11, 22],
        });
        for (n, c) in conns.iter_mut().enumerate() {
            c.on_client_message(&join_request(&ids[n], if n < 2 { 11 } else { 22 }), HOST, 470, Some(n), n == 0, b.at(0));
            assert!(c.active());
        }
        {
            let r = b.registry.lock().unwrap();
            let d = r.get(HOST).unwrap();
            assert_eq!(d.physics_host(), Some(crate::pvp_driver::tests::id(1)), "the first member is the physics host");
            let team = |n: u64| d.member(crate::pvp_driver::tests::id(n)).unwrap().team;
            assert_eq!(team(1), team(2), "a fireteam stays together");
            assert_eq!(team(3), team(4));
            assert_ne!(team(1), team(3));
            assert_eq!(d.lifetime(), 2, "four joined: the countdown");
        }
        run(&b, &mut conns, 0, 9_900);
        run(&b, &mut conns, 10_000, 10_500);
        assert_eq!(b.registry.lock().unwrap().get(HOST).unwrap().lifetime(), 3, "play");
        // Players 1 and 2 (team A) kill 3 and 4 over and over; 3 captures a zone once.
        let mut t = 11_000;
        let mut ended_at = None;
        for k in 0..200u64 {
            let (killer, victim) = if k % 2 == 0 { (0, 2) } else { (1, 3) };
            conns[killer].on_client_message(&incident(&KILL_CHAIN), HOST, 470, Some(killer), killer == 0, b.at(t));
            conns[victim].on_client_message(&incident(&DIED), HOST, 470, Some(victim), false, b.at(t + 200));
            if k == 3 {
                conns[2].on_client_message(&incident(&[774, 1338]), HOST, 470, Some(2), false, b.at(t + 300));
            }
            run(&b, &mut conns, t, t + 900);
            t += 1_000;
            if b.registry.lock().unwrap().get(HOST).unwrap().lifetime() >= 6 {
                ended_at = Some(t);
                break;
            }
        }
        let ended_at = ended_at.expect("the mercy rule ends the match");
        {
            let r = b.registry.lock().unwrap();
            let d = r.get(HOST).unwrap();
            let res = d.result().unwrap();
            let winner = d.member(crate::pvp_driver::tests::id(1)).unwrap().team;
            assert_eq!(res.winning_team, winner);
            let limit = d.mode().score_limit.unwrap();
            assert!(res.mercy && res.team_scores[&winner.unwrap()] >= 0.6 * limit, "75 against 60 % of the limit is no match any more");
            let loser = d.member(crate::pvp_driver::tests::id(3)).unwrap().team.unwrap();
            assert_eq!(res.team_scores[&loser], 75.0, "one zone");
            assert_eq!(d.grants().len(), 4);
        }
        run(&b, &mut conns, ended_at, ended_at + 61_000);
        assert_eq!(b.registry.lock().unwrap().get(HOST).unwrap().lifetime(), 8);
        let w = b.wire.lock().unwrap();
        for n in 0..4 {
            assert_eq!(lifetimes(&w, n, lifetime), vec![2, 3, 6, 7, 8], "conn {n}: the full list carries 2, then one frame each");
            let mine: Vec<&FramePlan> = w.frames.iter().filter(|(c, _)| *c == n).map(|(_, p)| p).collect();
            assert!(mine[0].full && mine[0].init, "the full list first");
            assert_eq!(mine[0].entries.len(), 3, "every row of the map's list");
            // The full list goes out again on the client's cues and at 10 s steps for its first lists (a list
            // sent before the client's world is built is dropped); every other frame is a delta.
            let fulls = mine[1..].iter().filter(|p| p.full).count();
            assert!(fulls <= FULL_RESEND_LIMIT as usize, "conn {n}: {fulls} full lists re-sent");
            for p in mine[1..].iter().filter(|p| !p.full) {
                assert!(p.entries.len() == 1, "one row per delta: {:?}", p.entries.iter().map(|e| e.0).collect::<Vec<_>>());
            }
            // The frame before 6 is the final board, with the winner's score.
            let six = mine.iter().position(|p| lifetime_of(p, lifetime) == Some(6)).unwrap();
            let last_board = mine[..six].iter().rev().find_map(|p| board_of(p, board)).expect("a board before 6");
            assert_eq!(i32_at(&last_board, scoreboard_rows::PLAYER_COUNT), 4, "every player has a row");
            assert_eq!(i32_at(&last_board, scoreboard_rows::TEAM_COUNT), 2);
            let team_scores: Vec<f32> = (0..2).map(|t| f32_at(&last_board, scoreboard_rows::TEAM_ROWS + scoreboard_rows::TEAM_STRIDE * t + scoreboard_rows::TEAM_STATS)).collect();
            assert!(team_scores.iter().any(|s| *s >= 9000.0), "{team_scores:?}");
            assert!(mine[six..].iter().all(|p| board_of(p, board).is_none()), "no board after the results");
        }
        drop(w);
        let r = b.rewards.lock().unwrap();
        assert_eq!(r.grants.len(), 4, "once per player");
        let won = r.grants.iter().filter(|g| matches!(g.2, ActivityOutcome::Crucible(o) if o.won)).count();
        assert_eq!(won, 2);
        assert!(r.grants.iter().all(|g| g.1 == b.line.playlist.unwrap()), "granted for the playlist");
        assert!(r.grants.iter().all(|g| matches!(g.2, ActivityOutcome::Crucible(o) if o.faction == crate::pvp_driver::Faction::Crucible && o.reputation > 0 && o.trials.is_none())));
    }

    /// With `D1_AH_CRUCIBLE_ZONES` a Control's zones are put out when play starts, and a game's word for whose one is reaches the match.
    #[test]
    fn a_controls_zones_are_put_out_at_the_start_and_heard() {
        use crate::row_encoders as re;
        let table = "# c\nworld\tgroup\tkind\tindex\tname\nm\t0x5a5a0001\t4\t6\tdominion.zones[1]\nm\t0x5a5a0001\t4\t5\tdominion.zones[0]\nm\t0x5a5a0001\t32\t1\tdominion.player_objective\n";
        let map = pvp_objectives::rows(table).unwrap().remove("m").unwrap();
        let key = RowKey { group: GROUP, kind: re::KIND_OBJECT, index: 5 };
        assert_eq!(map.zones, [key, RowKey { index: 6, ..key }]);
        let hud = RowKey { group: GROUP, kind: re::KIND_HUD, index: 0 };
        for (mode, put_out) in [("control", true), ("clash", false)] {
            let mut b = Bench::new(mode, None, DriverConfig { countdown_ms: 1_000, announce: true, ..DriverConfig::default() });
            for k in [key, RowKey { index: 6, ..key }, hud] {
                b.line.world.rows.push((k, Row { has_a: true, has_b: true, a: None, b: None }));
            }
            b.objects = HashMap::from([(b.line.world.world.clone(), map.clone())]);
            let mut conns: Vec<CrucibleConn> = (0..2).map(|n| b.conn(n)).collect();
            b.registry.lock().unwrap().formed(crate::pvp_driver::MatchSetup { host: HOST, map: b.map, playlist: b.line.playlist.unwrap(), expected_players: Some(2), fireteams: vec![11, 22] });
            for (n, c) in conns.iter_mut().enumerate() {
                c.on_client_message(&join_request(&identity(n as u64 + 1, 11 * (n as u64 + 1)), 11 * (n as u64 + 1)), HOST, 470, Some(n), n == 0, b.at(0));
            }
            run(&b, &mut conns, 0, 900);
            assert!(conns[0].rows().get(&key).unwrap().a.is_none(), "not before play");
            run(&b, &mut conns, 900, 2_500);
            for c in &conns {
                assert_eq!(c.rows().get(&key).unwrap().a.as_ref().map(|a| a.0), put_out.then_some(re::TAG_OBJECT), "{mode}");
                // The HUD is shown both, A and B.
                let panel = c.rows().get(&hud).unwrap().a.clone();
                assert_eq!(panel.as_ref().map(|a| a.0), put_out.then_some(re::TAG_HUD), "{mode}");
                if let Some((_, i)) = panel {
                    assert_eq!((i[0x48], i[0x56], i[0x62]), (2, 5, 6));
                }
            }
            // Every client is told what is played and that it begins, once each.
            let type_of = |name: &str| conns[0].config.catalog.index_of(crate::incident_catalog::fnv1(name)).unwrap();
            let (played, begins) = pvp_objectives::announcements(mode).unwrap();
            let want = [type_of(played), type_of(begins)];
            for c in &mut conns {
                assert!(c.take_said().is_none(), "nobody is in the world yet");
                c.in_world = true;
                let said: Vec<(u32, Vec<u8>)> = std::iter::from_fn(|| c.take_said()).collect();
                assert_eq!(said.iter().map(|s| s.0).collect::<Vec<_>>(), want, "{mode}");
                assert_eq!(crate::state::incident_sender(&crate::state::incident_image(said[0].0, &said[0].1)), Some(HOST.to_be_bytes()));
            }
            let mut image = vec![0u8; 0x100];
            image[0x20] = 1;
            image[0x30..0x34].copy_from_slice(&0x8080_244Du32.to_le_bytes());
            image[0x40] = 17;
            conns[0].row_states(&[crate::sense::RowStateSense { group: GROUP, kind: 4, index: 5, image: image.clone() }], b.at(3_000));
            image[0x40] = 255;
            let score = |b: &Bench| b.registry.lock().unwrap().get(HOST).unwrap().scoreboard().teams.iter().map(|t| t.stats.iter().map(|s| s.value).sum::<f64>()).collect::<Vec<_>>();
            let before = score(&b);
            conns[1].row_states(&[crate::sense::RowStateSense { group: GROUP, kind: 4, index: 5, image }], b.at(9_000));
            assert_eq!(score(&b), before, "{mode}: a newcomer's game does not take the zone away");
            let board = b.registry.lock().unwrap().get(HOST).unwrap().scoreboard();
            let bravo = board.teams.iter().find(|t| t.team == 1).unwrap().stats.iter().find(|s| s.name_hash == crate::pvp::score_hash()).unwrap().value;
            assert_eq!(bravo > 0.0, put_out, "{mode}: {bravo}");
        }
    }

    /// A match of one begins with its game's first question, after the loading: it is told so. Who comes minutes later is not.
    #[test]
    fn a_game_that_was_loading_is_told_that_play_begins() {
        let b = Bench::new("clash", None, DriverConfig { countdown_ms: 1_000, announce: true, ..DriverConfig::default() });
        b.registry.lock().unwrap().formed(crate::pvp_driver::MatchSetup { host: HOST, map: b.map, playlist: b.line.playlist.unwrap(), expected_players: Some(1), fireteams: vec![11] });
        let told = |n: usize, joins: u64, asks: u64| {
            let mut c = b.conn(n);
            c.on_client_message(&join_request(&identity(n as u64 + 1, 11 * (n as u64 + 1)), 11 * (n as u64 + 1)), HOST, 470, Some(n), n == 0, b.at(joins));
            run(&b, std::slice::from_mut(&mut c), asks, asks + 1_000);
            c.in_world = true;
            std::iter::from_fn(|| c.take_said()).map(|s| s.0).collect::<Vec<_>>()
        };
        let first = told(0, 0, 33_000);
        let begins = b.conn(2).config.catalog.index_of(crate::incident_catalog::fnv1("pvp_game_start_deathmatch"));
        assert_eq!(first, Vec::from_iter(begins));
        assert!(told(1, 200_000, 230_000).is_empty());
    }

    /// Every client has the crates at their places, and the one that simulates them makes a new one each time.
    #[test]
    fn the_ammo_crates_are_put_out() {
        let object = |index| RowKey { group: GROUP, kind: crate::row_encoders::KIND_OBJECT, index };
        let map = ModeRows { heavy: vec![(object(32), 0), (object(33), 1)], heavy_alone: Some(object(34)), special: vec![object(36), object(37)], ..ModeRows::default() };
        let (b, mut conns) = on_a_map_with("mayhem", map);
        let keys = [32, 33, 34, 36, 37].map(object);
        let row = |c: &CrucibleConn, k| Some(a_of(c, k)).filter(|i| !i.is_empty()).map(|i| (i32_at(&i, 0), i32_at(&i, 4), i[8]));
        run(&b, &mut conns, 1_600, 30_500);
        assert!(conns.iter().all(|c| keys.iter().all(|k| row(c, *k).is_none())), "Mayhem's first after 30 s");
        run(&b, &mut conns, 31_000, 91_500);
        for c in &conns {
            assert_eq!(keys.map(|k| row(c, k)), [Some((2, 0, 1)), Some((2, 1, 1)), None, Some((6, 0, 1)), Some((6, 0, 1))]);
        }
        let said: Vec<u32> = std::iter::from_fn(|| conns[0].take_said()).map(|s| s.0).collect();
        assert!(said.ends_with(&[1797, 1202]), "{said:?}");
        run(&b, &mut conns, 91_600, 181_500);
        assert_eq!(row(&conns[1], object(33)), Some((4, 1, 1)), "another one");
    }

    /// A match of `mode` for two on a map that has `map`'s rows, past its countdown: play begins at 1 s.
    fn on_a_map_with(mode: &str, map: ModeRows) -> (Bench, Vec<CrucibleConn>) {
        use crate::row_encoders as re;
        let mut b = Bench::new(mode, None, DriverConfig { countdown_ms: 1_000, announce: true, ..DriverConfig::default() });
        let players = (0..2).map(|index| RowKey { group: GROUP, kind: re::KIND_PLAYER_BUNDLE, index: 7 + index });
        let crates = map.heavy.iter().map(|(k, _)| k).chain(&map.heavy_alone).chain(&map.special);
        let own = map.relics.iter().chain(&map.capture_zone).chain(&map.probe).chain(&map.probe_users).chain(&map.spark).chain(&map.rifts).chain(crates).copied();
        for k in own.chain(players).chain([RowKey { group: GROUP, kind: re::KIND_HUD, index: 0 }]) {
            b.line.world.rows.push((k, Row { has_a: true, has_b: true, a: None, b: None }));
        }
        b.objects = HashMap::from([(b.line.world.world.clone(), map)]);
        let mut conns: Vec<CrucibleConn> = (0..2).map(|n| b.conn(n)).collect();
        b.registry.lock().unwrap().formed(crate::pvp_driver::MatchSetup { host: HOST, map: b.map, playlist: b.line.playlist.unwrap(), expected_players: Some(2), fireteams: vec![11, 22] });
        for (n, c) in conns.iter_mut().enumerate() {
            c.on_client_message(&join_request(&identity(n as u64 + 1, 11 * (n as u64 + 1)), 11 * (n as u64 + 1)), HOST, 470, Some(n), n == 0, b.at(0));
        }
        conns.iter_mut().for_each(|c| c.in_world = true);
        run(&b, &mut conns, 0, 1_500);
        (b, conns)
    }

    fn a_of(c: &CrucibleConn, key: RowKey) -> Vec<u8> {
        c.rows().get(&key).unwrap().a.as_ref().map(|a| a.1.clone()).unwrap_or_default()
    }

    /// What the client that simulates a match makes of object rows (56578 `0x1238f0`, `0x123c70`): each row's last number, the last number
    /// it made something for or was told is not there, and whether something stands.
    #[derive(Default)]
    struct Made(HashMap<RowKey, (i32, i32, bool)>);

    impl Made {
        fn take(&mut self, c: &CrucibleConn, keys: &[RowKey]) {
            for k in keys {
                let image = a_of(c, *k);
                if image.is_empty() {
                    continue;
                }
                let (number, there) = (i32_at(&image, 0), image[8] == 1);
                let (last, used, stands) = self.0.entry(*k).or_insert((-1, 0, false));
                *stands &= number <= *last;
                if !there {
                    *used = number;
                } else if number > *used {
                    (*used, *stands) = (number, true);
                }
                *last = number;
            }
        }

        fn stands(&self, key: RowKey) -> bool {
            self.0.get(&key).is_some_and(|o| o.2)
        }
    }

    /// Everything a match puts out in its turns is really made by the client, and really taken away: twice through a Relic and its probe.
    #[test]
    fn the_client_makes_and_takes_away_what_comes_in_turns() {
        use crate::row_encoders::{relic_zone, Turn};
        let object = |index| RowKey { group: GROUP, kind: crate::row_encoders::KIND_OBJECT, index };
        let (zone, probe, users) = (object(21), object(22), RowKey { group: GROUP, kind: crate::row_encoders::KIND_OBJECT_FILTER, index: 48 });
        let relics = vec![object(23), object(24)];
        let map = ModeRows { relics: relics.clone(), capture_zone: Some(zone), probe: Some(probe), probe_users: Some(users), ..ModeRows::default() };
        let (b, mut conns) = on_a_map_with("salvage", map);
        let keys = [zone, probe, relics[0], relics[1]];
        let mut made = Made::default();
        let mut seen = Vec::new();
        for step in 16..1_000u64 {
            let t = step * 100;
            if [20_000, 75_000].contains(&t) {
                let taken = Bits::head().put(2, 6).put(19, 6).put(1, 5).player(crate::pvp_driver::tests::id(1), 16).put(0, 32).image(&[3245]);
                conns[0].on_client_message(&ClientMessage::Other { user_defined_type: 18, struct_image: taken }, HOST, 470, Some(0), true, b.at(t));
            }
            if t == 50_000 {
                conns[0].on_client_message(&incident(&[2825]), HOST, 470, Some(0), true, b.at(t));
            }
            conns[0].sensor_due(b.at(t));
            made.take(&conns[0], &keys);
            for k in keys {
                assert_eq!(made.stands(k), a_of(&conns[0], k).get(8) == Some(&1), "{k} at {t}");
            }
            let now = (made.stands(relics[0]) || made.stands(relics[1]), made.stands(zone), made.stands(probe));
            if seen.last() != Some(&now) {
                seen.push(now);
            }
        }
        let turn = [(true, true, false), (true, false, true), (false, false, true), (false, false, false)];
        assert_eq!(seen[..7], [&[(false, false, false)], &turn[..], &turn[..2]].concat()[..]);
        for turn in 1..4 {
            assert!(Turn::ToCome.number(turn) < Turn::There.number(turn) && Turn::There.number(turn) < Turn::Gone.number(turn));
            assert_eq!(Turn::Gone.number(turn), Turn::ToCome.number(turn + 1));
            let number = |image: Vec<u8>| i32_at(&image, 0);
            assert_eq!(number(relic_zone(turn, 3, Turn::There)), number(Turn::There.object(turn, 3)));
        }
    }

    /// Salvage on every client: the Relic at its place with its zone, then the probe of the side that took it for the other side to stop,
    /// and the HUD told which is out.
    #[test]
    fn a_salvages_relic_and_probe_are_put_out() {
        use crate::row_encoders as re;
        let object = |index| RowKey { group: GROUP, kind: re::KIND_OBJECT, index };
        let (zone, probe, users) = (object(21), object(22), RowKey { group: GROUP, kind: re::KIND_OBJECT_FILTER, index: 48 });
        let relics = vec![object(23), object(24)];
        let map = ModeRows { relics: relics.clone(), capture_zone: Some(zone), probe: Some(probe), probe_users: Some(users), ..ModeRows::default() };
        let (b, mut conns) = on_a_map_with("salvage", map);
        let there = |c: &CrucibleConn, k| a_of(c, k).get(8) == Some(&1);
        run(&b, &mut conns, 1_600, 10_900);
        assert!(relics.iter().all(|k| !there(&conns[0], *k)), "the first one 10 s after play began");
        run(&b, &mut conns, 11_000, 11_300);
        let place = relics.iter().position(|k| there(&conns[0], *k)).expect("a Relic is out");
        let hud = RowKey { group: GROUP, kind: re::KIND_HUD, index: 0 };
        for c in &conns {
            assert_eq!(relics.iter().filter(|k| there(c, **k)).count(), 1);
            let z = a_of(c, zone);
            assert_eq!((i32_at(&z, 0), i32_at(&z, 4), z[8], i32_at(&z, 0x30) as u32), (2, place as i32, 1, re::TAG_ZONE_COMMAND));
            assert!(!there(c, probe));
            let h = a_of(c, hud);
            assert_eq!((h[4], h[0x48], h[0x56], h[0x60]), (1, 2, 21, 0xFF), "its zone, and no probe");
        }
        // The console that simulates the match says who took it: player 1, of side 0.
        let taken = Bits::head().put(2, 6).put(19, 6).put(1, 5).player(crate::pvp_driver::tests::id(1), 16).put(0, 32).image(&[3245]);
        conns[0].on_client_message(&ClientMessage::Other { user_defined_type: 18, struct_image: taken }, HOST, 470, Some(0), true, b.at(20_000));
        run(&b, &mut conns, 20_000, 20_500);
        for c in &conns {
            assert!(there(c, relics[place]) && !there(c, zone) && there(c, probe));
            let p = a_of(c, probe);
            assert_eq!((i32_at(&p, 4), i32_at(&p, 0x20)), (place as i32, 2));
            assert_eq!((p[0x40], p[0x80], p[0x8A]), (16, 1, 48), "side 0's, and only the filter's may use it");
            let f = a_of(c, users);
            assert_eq!((f[0], f[0x28], f[0x2A]), (1, 12, 8), "player 2, by their own row");
            assert_eq!((a_of(c, hud)[0x54], a_of(c, hud)[0x62]), (0xFF, 22));
        }
        // It is done: everybody is told of the side, and the probe goes after its last seconds.
        conns.iter_mut().for_each(|c| while c.take_said().is_some() {});
        conns[0].on_client_message(&incident(&[2825]), HOST, 470, Some(0), true, b.at(50_000));
        run(&b, &mut conns, 50_000, 50_500);
        for c in &mut conns {
            assert!(!there(c, relics[place]) && there(c, probe));
            assert_eq!(f32_at(&a_of(c, hud), 12), 1.0);
            assert_eq!(c.take_said().map(|i| (i.0, i.1.len())), Some((3805, 14)));
        }
        run(&b, &mut conns, 50_600, 55_500);
        assert!(conns.iter().all(|c| !there(c, probe)));
    }

    /// Rift on every client: both Rifts from the start, the Spark with its clock before anybody can take it, then its runner on the HUD.
    #[test]
    fn a_rifts_spark_and_its_runner_are_shown() {
        use crate::row_encoders as re;
        let object = |index| RowKey { group: GROUP, kind: re::KIND_OBJECT, index };
        let (spark, rifts) = (object(0), vec![object(5), object(6)]);
        let (b, mut conns) = on_a_map_with("rift", ModeRows { spark: Some(spark), rifts: rifts.clone(), ..ModeRows::default() });
        let hud = RowKey { group: GROUP, kind: re::KIND_HUD, index: 0 };
        for c in &conns {
            for (side, k) in rifts.iter().enumerate() {
                let r = a_of(c, *k);
                assert_eq!((r[8], i32_at(&r, 0x20), i32_at(&r, 0x30) as u32, r[0x40]), (1, 1, re::TAG_SIDE_COMMAND, 16 + side as u8));
            }
            let h = a_of(c, hud);
            assert_eq!((h[4], h[0x48], h[0x54], h[0x62]), (3, 2, 0xFF, 0), "nobody runs, and the Spark's row");
        }
        let users = |c: &CrucibleConn| {
            let s = a_of(c, spark);
            (0..i32_at(&s, 0x20) as usize).map(|i| 0x30 + 0x40 * i).find(|at| i32_at(&s, *at) as u32 == re::TAG_INTERACTABLE_COMMAND).map(|at| s[at + 0x10])
        };
        run(&b, &mut conns, 1_600, 11_500);
        assert!(conns.iter().all(|c| a_of(c, spark)[8] == 1 && users(c) == Some(1)), "seen after 10 s, and nobody's to take");
        assert_eq!(i32_at(&a_of(&conns[0], spark), 0x4C), (15.0 * world_ticks_per_second()) as i32);
        run(&b, &mut conns, 11_600, 26_500);
        assert!(conns.iter().all(|c| users(c) == Some(2)), "everybody's after 25 s");
        // Player 2 takes it: the client says so of them, whoever's console it is.
        let about = |n: u64, t: u32| ClientMessage::Other { user_defined_type: 18, struct_image: Bits::head().player(crate::pvp_driver::tests::id(n), 17).image(&[t]) };
        conns[0].on_client_message(&about(2, 2986), HOST, 470, Some(0), true, b.at(30_000));
        run(&b, &mut conns, 30_000, 30_500);
        for c in &conns {
            assert_eq!(a_of(c, spark)[8], 0);
            assert_eq!((a_of(c, hud)[0x54], a_of(c, hud)[0x56]), (12, 8), "their own row");
        }
        conns.iter_mut().for_each(|c| while c.take_said().is_some() {});
        conns[0].on_client_message(&about(2, 1020), HOST, 470, Some(0), true, b.at(40_000));
        run(&b, &mut conns, 40_000, 40_500);
        for c in &mut conns {
            assert_eq!((f32_at(&a_of(c, hud), 0x1C), a_of(c, hud)[0x54]), (1.0, 0xFF), "ignited, and nobody runs");
            let (t, body) = c.take_said().expect("the host says who did it");
            assert_eq!((t, crate::state::incident_player(&crate::state::incident_image(t, &body))), (0, Some(crate::pvp_driver::tests::id(2).to_be_bytes())));
        }
    }


    /// With `D1_AH_CRUCIBLE_FIELD` a map's crate comes shut and with its clock when the mode's record says, every client is told, and
    /// the console that simulates the match says when it is gone.
    #[test]
    fn a_maps_crates_are_put_out_told_and_heard() {
        use crate::row_encoders as re;
        let key = |kind, index| RowKey { group: GROUP, kind, index };
        let (crate_, effect, filter, empty) = (key(re::KIND_OBJECT, 5), key(re::KIND_HOP_ON, 6), key(re::KIND_OBJECT_FILTER, 7), key(re::KIND_OBJECT_FILTER, 8));
        let mut b = Bench::new("clash", None, DriverConfig { countdown_ms: 1_000, ..DriverConfig::default() });
        for k in [crate_, effect, filter, empty] {
            b.line.world.rows.push((k, Row { has_a: true, has_b: k.kind == re::KIND_OBJECT, a: None, b: None }));
        }
        let names = [("special_ammo[0]", crate_), ("ho_locked_effect", effect), ("of_ammo_filter", filter), ("of_empty_filter", empty)];
        let maps = HashMap::from([(b.line.world.world.clone(), names.iter().map(|(n, k)| (format!("special_ammo_manager.{n}"), *k)).collect())]);
        let record = data().playlist(b.line.playlist.unwrap()).unwrap().record.unwrap();
        // Test times: a warning after one second, there after three.
        let h = |n: &str| crate::pvp::fnv1(n);
        let options = format!("{record:#010x}\t{:#010x}:i:1,{:#010x}:i:3\n", h("special_ammo_respawn_warn_time"), h("special_ammo_respawn_time"));
        b.field = Some((maps, crate::pvp_field::ModeOptions::parse(&options).unwrap()));
        let mut conns: Vec<CrucibleConn> = (0..2).map(|n| b.conn(n)).collect();
        b.registry.lock().unwrap().formed(crate::pvp_driver::MatchSetup { host: HOST, map: b.map, playlist: b.line.playlist.unwrap(), expected_players: Some(2), fireteams: vec![11, 22] });
        for (n, c) in conns.iter_mut().enumerate() {
            c.on_client_message(&join_request(&identity(n as u64 + 1, 11 * (n as u64 + 1)), 11 * (n as u64 + 1)), HOST, 470, Some(n), n == 0, b.at(0));
        }
        let word = |b: &[u8], at: usize| u32::from_le_bytes(b[at..at + 4].try_into().unwrap());
        let image = |c: &CrucibleConn, k: RowKey| c.rows().get(&k).unwrap().a.clone().unwrap_or_default().1;
        run(&b, &mut conns, 0, 1_900);
        assert!(image(&conns[0], crate_).is_empty(), "nothing before the warning");
        run(&b, &mut conns, 1_900, 2_500);
        for c in &mut conns {
            let i = image(c, crate_);
            assert_eq!((word(&i, 0), i[8], word(&i, 0x20)), (1, 1, 2), "there, with two commands");
            assert_eq!((word(&i, 0x30), i[0x40]), (re::TAG_INTERACTABLE_COMMAND, 1), "nobody can use it yet");
            assert_eq!((word(&i, 0x70), word(&i, 0x8C), i[0xA0]), (re::TAG_COUNTDOWN_COMMAND, 20, 1), "two seconds on its marker");
            assert_eq!((word(&image(c, filter), 0), word(&image(c, effect), 8), image(c, effect)[0xE]), (1, GROUP, 7), "the lock is on it");
            let told = c.take_incident().expect("the warning");
            assert_eq!(word(&told, 4), c.config.catalog.index_of(h("pvp_special_ammo_warning")).unwrap());
            assert_eq!(crate::state::incident_sender(&told), Some(HOST.to_be_bytes()));
            assert!(c.take_incident().is_none());
        }
        run(&b, &mut conns, 2_500, 4_200);
        for c in &mut conns {
            let i = image(c, crate_);
            assert_eq!((word(&i, 0), word(&i, 0x20), i[0x40]), (1, 2, 2), "the same one, open");
            assert_eq!((word(&i, 0x70), i[0x80], i[0xA0]), (re::TAG_COUNTDOWN_COMMAND, 0, 0), "its clock switched off");
            assert_eq!(image(c, effect)[0xE], 8);
            assert!(c.take_incident().is_some());
        }
        let says = |c: &CrucibleConn, stands: u8, ms| {
            let mut image = vec![0u8; 240];
            (image[0], image[4]) = (1, stands);
            c.row_states(&[crate::sense::RowStateSense { group: GROUP, kind: 4, index: 5, image }], b.at(ms));
        };
        says(&conns[0], 1, 4_300);
        // The other console has not made it yet: only the one that simulates the match is asked.
        says(&conns[1], 0, 4_400);
        run(&b, &mut conns, 4_400, 5_200);
        assert_eq!(word(&image(&conns[0], crate_), 0), 1);
        says(&conns[0], 0, 5_250);
        run(&b, &mut conns, 5_200, 8_200);
        assert_eq!((word(&image(&conns[0], crate_), 0), word(&image(&conns[1], crate_), 0)), (2, 2), "a new one");
    }

    /// ⭐ A whole synthetic Elimination match: three a side, no respawns, rounds from the deaths
    /// alone, revives, first to the round count.
    #[test]
    fn a_whole_elimination_match_through_fake_clients() {
        let b = Bench::new("elimination", None, DriverConfig { countdown_ms: 1_000, round_break_ms: 2_000, ..DriverConfig::default() });
        let lifetime = b.line.world.lifetime;
        let mut conns: Vec<CrucibleConn> = (0..6).map(|n| b.conn(n)).collect();
        let ids: Vec<CharacterRef> = (1..=6).map(|n| identity(n, if n <= 3 { 11 } else { 22 })).collect();
        b.registry.lock().unwrap().formed(crate::pvp_driver::MatchSetup { host: HOST, map: b.map, playlist: b.line.playlist.unwrap(), expected_players: Some(6), fireteams: vec![11, 22] });
        for (n, c) in conns.iter_mut().enumerate() {
            c.on_client_message(&join_request(&ids[n], if n < 3 { 11 } else { 22 }), HOST, 470, Some(n), n == 0, b.at(0));
        }
        run(&b, &mut conns, 0, 1_500);
        let wins_needed = b.registry.lock().unwrap().get(HOST).unwrap().mode().rounds.as_ref().unwrap().wins_needed;
        let mut t = 2_000;
        for round in 0..wins_needed {
            // Team A wipes team B; in round 0 one of B is revived first and dies again.
            for v in 3..6 {
                let k = v - 3;
                conns[k].on_client_message(&incident(&KILL_CHAIN), HOST, 470, Some(k), k == 0, b.at(t));
                conns[v].on_client_message(&incident(&DIED), HOST, 470, Some(v), false, b.at(t + 100));
                run(&b, &mut conns, t, t + 500);
                t += 600;
                if round == 0 && v == 3 {
                    conns[3].on_client_message(&incident(&[3615]), HOST, 470, Some(3), false, b.at(t));
                    conns[0].on_client_message(&incident(&KILL_CHAIN), HOST, 470, Some(0), true, b.at(t + 100));
                    conns[3].on_client_message(&incident(&DIED), HOST, 470, Some(3), false, b.at(t + 200));
                    run(&b, &mut conns, t, t + 500);
                    t += 600;
                }
            }
            let r = b.registry.lock().unwrap();
            let d = r.get(HOST).unwrap();
            let a = d.member(crate::pvp_driver::tests::id(1)).unwrap().team.unwrap();
            assert_eq!(d.round_wins(a), round + 1, "round {round}");
            drop(r);
            // The area is loaded at once, but nobody says their world is back: the wipe (2 s), the screen (15 s) and the wait (2 s).
            run(&b, &mut conns, t, t + 3_000);
            for c in &mut conns {
                if let Some(r) = c.world_restart() {
                    c.restart_arrived(r.epoch, b.at(t + 3_000));
                }
            }
            run(&b, &mut conns, t + 3_100, t + 20_000);
            t += 20_100;
        }
        let r = b.registry.lock().unwrap();
        let d = r.get(HOST).unwrap();
        let res = d.result().expect("the round count ends it");
        let a = d.member(crate::pvp_driver::tests::id(1)).unwrap().team;
        assert_eq!(res.winning_team, a);
        let kills = |n: u64| d.result().unwrap().standings.iter().find(|s| s.player == crate::pvp_driver::tests::id(n)).unwrap().kills;
        assert_eq!(kills(1), f64::from(wins_needed) + 1.0, "player 1 killed in each round, twice in the first");
        assert_eq!(d.lifetime(), 6);
        drop(r);
        let w = b.wire.lock().unwrap();
        assert_eq!(lifetimes(&w, 5, lifetime), vec![2, 3, 0, 3, 0, 3, 0, 3, 0, 3, 6], "each round but the first starts the world again");
        assert_eq!(b.rewards.lock().unwrap().grants.len(), 6);
    }

    /// The client's side of a restart, read from 56578 (`0x3D97E0`, `0x41CAA0`): what it reports in its udt 21, and when.
    #[derive(Default)]
    struct Game {
        sent: Option<WorldRestart>,
        own: ClientRestart,
        since: u64,
        taken: u8,
        busy: u8,
        lifetime: i8,
        /// When its player was stood up, and how the match's messages reached it.
        stood: Vec<u64>,
        incidents: Vec<(u32, Option<i8>)>,
    }

    impl Game {
        fn step(&mut self, c: &mut CrucibleConn, now: Instant, ms: u64) {
            // the instance's part (state.rs)
            let next = c.world_restart().map(|r| r.next_after(self.sent, self.taken, self.busy, self.own));
            let out = next.filter(|r| r.request == 0 && self.sent.is_some_and(|s| s.epoch == r.epoch && s.request != 0));
            self.sent = next;
            if let Some(r) = out {
                c.restart_arrived(r.epoch, now);
            }
            // (this codec puts the image itself in the body)
            while let Some(i) = c.take_incident() {
                let side = (i[0xD4] == 0x20).then(|| i[0xD8 + 0x18] as i8);
                self.incidents.push((u32::from_le_bytes(i[4..8].try_into().unwrap()), side));
            }
            // the client's
            let Some(r) = self.sent else { return };
            match (self.own.state, r.state()) {
                (0, 1..=3) if self.own.epoch != r.epoch => (self.own, self.since) = (ClientRestart { state: 1, epoch: r.epoch }, ms),
                (1..=3, _) if ms >= self.since + 15_000 => self.own.state = 4,
                (4, 4) if matches!(self.lifetime, 3 | 4) => {
                    self.own.state = 0;
                    self.stood.push(ms);
                }
                _ => {}
            }
            match r.request {
                2 if self.taken != r.epoch => (self.taken, self.busy) = (r.epoch, 3),
                3 => self.busy = 0,
                _ => {}
            }
            c.client_restart(self.own, now);
        }
    }

    /// Between two rounds every client's world starts again as after a raid's wipe, and the round begins when all are back.
    #[test]
    fn a_round_ends_with_the_world_starting_again() {
        use crate::row_encoders as re;
        let config = DriverConfig { countdown_ms: 1_000, arrival_ms: 60_000, ..DriverConfig::default() };
        let mut b = Bench::new("elimination", None, config);
        let (life, board) = (b.line.world.lifetime, b.line.scoreboard_key().unwrap());
        let clock = RowKey { group: GROUP, kind: re::KIND_TIMER, index: 2 };
        b.line.world.rows.push((clock, Row { has_a: true, has_b: false, a: None, b: None }));
        for index in 7..11 {
            b.line.world.rows.push((RowKey { group: GROUP, kind: re::KIND_PLAYER_BUNDLE, index }, Row { has_a: true, has_b: true, a: None, b: None }));
        }
        let mut conns: Vec<CrucibleConn> = (0..2).map(|n| b.conn(n)).collect();
        let mut games = [Game::default(), Game::default()];
        for (n, c) in conns.iter_mut().enumerate() {
            c.on_client_message(&join_request(&identity(n as u64 + 1, 11 + n as u64), 11 + n as u64), HOST, 470, Some(n), n == 0, b.at(0));
        }
        let of = |f: &dyn Fn(&crate::pvp_driver::MatchDriver) -> bool| f(b.registry.lock().unwrap().get(HOST).unwrap());
        let mut t = 0;
        let mut play = |conns: &mut [CrucibleConn], games: &mut [Game; 2], ms: u64| {
            for _ in 0..ms / 100 {
                for (n, c) in conns.iter_mut().enumerate() {
                    c.sensor_due(b.at(t));
                    games[n].lifetime = lifetimes(&b.wire.lock().unwrap(), n, life).last().copied().unwrap_or(0);
                    games[n].step(c, b.at(t), t);
                }
                t += 100;
            }
            t
        };
        // The countdown waits for both games to be in the world.
        let sensed = |n: i16, flag: u8, team: i32| {
            let mut image = vec![0u8; re::PLAYER_BUNDLE_LEN];
            (image[8], image[9]) = (1, flag);
            image[0x38..0x3C].copy_from_slice(&team.to_le_bytes());
            [crate::script_bridge::PlayerRowSense { group: GROUP, index: 7 + n, image }]
        };
        play(&mut conns, &mut games, 20_000);
        assert!(of(&|d| d.lifetime() == 1));
        conns[0].player_rows_sensed(&sensed(0, 1, 0));
        conns[1].player_rows_sensed(&sensed(1, 0, 1));
        play(&mut conns, &mut games, 2_000);
        assert!(of(&|d| d.lifetime() == 1), "the second is not in it yet");
        conns[1].player_rows_sensed(&sensed(1, 1, 1));
        let t0 = play(&mut conns, &mut games, 3_000);
        assert!(of(&|d| d.lifetime() == 3));
        // Player 1 takes the round.
        conns[0].on_client_message(&incident(&KILL_CHAIN), HOST, 470, Some(0), true, b.at(t0));
        conns[1].on_client_message(&incident(&DIED), HOST, 470, Some(1), false, b.at(t0));
        play(&mut conns, &mut games, 1_500);
        assert!(of(&|d| matches!(d.phase(), crate::pvp::MatchPhase::RoundOver { round: 1, winner: Some(0), .. }) && d.restarts() == 0));
        let timer = |c: &CrucibleConn| c.rows().get(&clock).unwrap().a.as_ref().unwrap().1.clone();
        play(&mut conns, &mut games, 3_000);
        assert!(of(&|d| d.restarts() == 1));
        assert_eq!((conns[0].rows().generation(), timer(&conns[0])[0]), (1, 0), "a new generation, the clock stands");
        let t1 = play(&mut conns, &mut games, 20_000);
        assert!(of(&|d| matches!(d.phase(), crate::pvp::MatchPhase::Playing { round: 2, .. })), "both are back");
        for g in &games {
            assert_eq!(g.stood.len(), 1, "stood up once");
            assert_eq!(g.incidents, [(2450, Some(16)), (1329, Some(17))], "the round is told: who won, who lost");
            assert!(g.stood[0] < t1 && g.sent.unwrap().state() == 0, "and the restart is over: the client lets nobody stand before");
        }
        let (runs, left) = (timer(&conns[1])[0], i32_at(&timer(&conns[1]), timer::BASE));
        assert!(runs == 1 && (90 * 30 - 30..=90 * 30).contains(&left), "the round's clock runs from its start: {left} ticks");
        assert_eq!(lifetimes(&b.wire.lock().unwrap(), 1, life), [1, 2, 3, 0, 3]);
        // The board says who had won while the screen was dark, and the frames behind the reset list are its generation's.
        let w = b.wire.lock().unwrap();
        let mine: Vec<&FramePlan> = w.frames.iter().filter(|(c, _)| *c == 1).map(|(_, p)| p).collect();
        let reset = mine.iter().position(|p| lifetime_of(p, life) == Some(0)).unwrap();
        assert!(mine[reset].full && mine[reset..].iter().all(|p| p.gen == 1) && mine[..reset].iter().all(|p| p.gen == 0));
        let team = |p: &FramePlan, t: usize, stat: usize| board_of(p, board).map(|i| f32_at(&i, scoreboard_rows::TEAM_ROWS + scoreboard_rows::TEAM_STRIDE * t + scoreboard_rows::TEAM_STATS + 4 * stat));
        assert_eq!((team(mine[reset], 0, 0), team(mine[reset], 0, 9), team(mine[reset], 1, 9)), (Some(1.0), Some(1.0), Some(0.0)));
        assert_eq!(mine.iter().rev().find_map(|p| team(p, 0, 9)), Some(0.0), "and not in the next round");
        drop(w);
        // Somebody who joins now loads the world of this round.
        let mut late = b.conn(2);
        late.on_client_message(&join_request(&identity(9, 33), 33), HOST, 470, Some(2), false, b.at(t1));
        assert_eq!((late.rows().generation(), late.world_restart().map(|r| (r.epoch, r.state()))), (1, Some((1, 0))));
        assert!(!late.waits_for_players(HOST, b.line.playlist.unwrap(), &Default::default()), "and stays down until the next");
        assert!(late.waits_for_players(HOST + 1, b.line.playlist.unwrap(), &Default::default()), "a match of its own would wait");
    }

    /// When a round's time is over the map's own tiebreaker opens, not before, the clock goes back to its 30 s and every client is told; who
    /// takes the zone takes the round. The reset list puts it away.
    #[test]
    fn a_rounds_last_zone_is_put_out_when_its_time_is_over() {
        use crate::row_encoders as re;
        let table = "world\tgroup\tkind\tindex\tname\nm\t0x5a5a0001\t4\t6\telimination.tiebreaker_distance\nm\t0x5a5a0001\t4\t5\telimination.tiebreaker\nm\t0x5a5a0001\t4\t1\tdominion.zones[0]\n";
        let key = RowKey { group: GROUP, kind: re::KIND_OBJECT, index: 5 };
        let map = pvp_objectives::rows(table).unwrap().remove("m").unwrap();
        assert_eq!(map.tiebreaker, Some(key));
        let mut b = Bench::new("elimination", None, DriverConfig { countdown_ms: 1_000, round_break_ms: 2_000, ..DriverConfig::default() });
        b.line.world.rows.push((key, Row { has_a: true, has_b: true, a: None, b: None }));
        let clock = RowKey { group: GROUP, kind: re::KIND_TIMER, index: 2 };
        b.line.world.rows.push((clock, Row { has_a: true, has_b: false, a: None, b: None }));
        b.objects = HashMap::from([(b.line.world.world.clone(), map)]);
        let mut conns: Vec<CrucibleConn> = (0..2).map(|n| b.conn(n)).collect();
        for (n, c) in conns.iter_mut().enumerate() {
            c.on_client_message(&join_request(&identity(n as u64 + 1, 11 + n as u64), 11 + n as u64), HOST, 470, Some(n), n == 0, b.at(0));
        }
        // Whether the clock runs and its seconds, and which incidents the client was told since it was last asked.
        let timer = |c: &CrucibleConn| {
            let image = &c.rows().get(&clock).unwrap().a.as_ref().unwrap().1;
            (image[timer::RUNNING], (i32_at(image, timer::BASE) + 15) / 30)
        };
        let told = |c: &mut CrucibleConn| std::iter::from_fn(|| c.take_incident()).map(|i| i32_at(&i, 4)).collect::<Vec<_>>();
        let mut image = vec![0u8; 0x100];
        image[0x20] = 1;
        image[0x30..0x34].copy_from_slice(&0x8080_244Du32.to_le_bytes());
        image[0x40] = 17;
        let taken = [crate::sense::RowStateSense { group: GROUP, kind: 4, index: 5, image }];
        let out = |c: &CrucibleConn| c.rows().get(&key).unwrap().a.as_ref().map(|a| a.0);
        run(&b, &mut conns, 0, 80_000);
        conns[0].row_states(&taken, b.at(80_100));
        assert_eq!((out(&conns[0]), b.registry.lock().unwrap().get(HOST).unwrap().round_wins(1)), (None, 0), "the round still has its time");
        for c in &mut conns {
            assert_eq!((timer(c), told(c)), ((1, 90), vec![]), "and its own clock");
        }
        run(&b, &mut conns, 80_200, 95_000);
        let there = |c: &CrucibleConn| c.rows().get(&key).unwrap().a.as_ref().map(|(tag, i)| (*tag, i[0], i[8]));
        assert!(conns.iter().all(|c| there(c) == Some((re::TAG_OBJECT, 2, 1))));
        for c in &mut conns {
            assert_eq!((timer(c), told(c)), ((1, 30), vec![2720, 1882]), "the clock runs from 0:30 again, and it is said once");
        }
        conns[0].row_states(&taken, b.at(95_100));
        assert_eq!(b.registry.lock().unwrap().get(HOST).unwrap().round_wins(1), 1);
        run(&b, &mut conns, 95_200, 99_000);
        assert!(conns.iter().all(|c| there(c) == Some((re::TAG_OBJECT, 3, 0)) && c.rows().generation() == 1), "gone with the round, and said so");
        for c in &mut conns {
            assert_eq!((timer(c).1, told(c)), (90, vec![2450, 1329]), "the next round has its own time");
        }
        for turn in 1..4 {
            let number = |image: Vec<u8>| u32::from_le_bytes(image[..4].try_into().unwrap());
            assert!(number(re::tiebreaker_zone(turn, re::Turn::There)) < number(re::tiebreaker_zone(turn, re::Turn::Gone)));
            assert!(number(re::tiebreaker_zone(turn, re::Turn::Gone)) < number(re::tiebreaker_zone(turn + 1, re::Turn::There)));
        }
    }

    /// The modes nobody comes back in are the ones whose record says so, Crimson Doubles too.
    #[test]
    fn crimson_doubles_plays_rounds_of_two() {
        let d = data();
        let crimson = d.playlists.iter().find(|p| p.name == "Crimson Doubles").unwrap();
        let m = d.rules(crimson, &Default::default()).unwrap();
        let r = m.rounds.as_ref().expect("rounds");
        assert_eq!((m.team_size, r.wins_needed, r.time_limit_s, r.respawn, r.wipe_ms(), r.screen_ms()), (2, 5, Some(90), false, 2_000, 15_000));
        assert_eq!(m.tie, crate::pvp::TieRule::Zone, "a zone decides its rounds too");
        assert!(d.playlists.iter().filter(|p| p.name == "Doubles").all(|p| d.rules(p, &Default::default()).unwrap().rounds.is_none()));
        for id in ["elimination", "trials"] {
            let p = d.playlists.iter().find(|p| p.mode == id).unwrap();
            assert_eq!(d.rules(p, &Default::default()).unwrap().rounds.unwrap().wins_needed, 5);
        }
    }

    /// Iron Banner: its faction's reputation, level advantages, and the grant line's `rep=`.
    #[test]
    fn iron_banner_grants_its_faction() {
        let b = Bench::new("control", Some("iron_banner"), DriverConfig { countdown_ms: 0, ..DriverConfig::default() });
        let mut conns: Vec<CrucibleConn> = (0..2).map(|n| b.conn(n)).collect();
        for (n, c) in conns.iter_mut().enumerate() {
            c.on_client_message(&join_request(&identity(n as u64 + 1, 11 + n as u64), 11 + n as u64), HOST, 470, Some(n), n == 0, b.at(0));
        }
        run(&b, &mut conns, 0, 500);
        conns[0].on_client_message(&incident(&KILL_CHAIN), HOST, 470, Some(0), true, b.at(600));
        conns[1].on_client_message(&incident(&DIED), HOST, 470, Some(1), false, b.at(700));
        drop(conns.pop());
        run(&b, &mut conns, 800, 1_000);
        let r = b.rewards.lock().unwrap();
        assert_eq!(r.grants.len(), 1, "the forfeit's winner; the leaver gets nothing");
        let ActivityOutcome::Crucible(o) = r.grants[0].2 else { panic!("{:?}", r.grants[0]) };
        assert!(o.won && o.level_advantages);
        assert_eq!(o.faction, crate::pvp_driver::Faction::IronBanner);
        let rules = &data().rewards;
        assert_eq!(i64::from(o.reputation), rules.reputation_completed["Iron Banner"] + rules.reputation_win_bonus["Iron Banner"]);
        assert_eq!(
            crate::reward_forward::crucible_reputation(&o),
            vec![("faction_event_iron_banner".to_string(), o.reputation)]
        );
    }

    /// Play one Trials match on `host`: whoever `win` says takes every round by kills.
    fn trials_match(b: &Bench, host: u64, win: bool) {
        let mut conns: Vec<CrucibleConn> = (0..2).map(|n| b.conn(n)).collect();
        for (n, c) in conns.iter_mut().enumerate() {
            c.on_client_message(&join_request(&identity(n as u64 + 1, 11 + n as u64), 11 + n as u64), host, 470, Some(n), n == 0, b.at(0));
        }
        run(b, &mut conns, 0, 300);
        let (k, v) = if win { (0, 1) } else { (1, 0) };
        let mut t = 400;
        while b.registry.lock().unwrap().get(host).unwrap().lifetime() < 6 {
            conns[k].on_client_message(&incident(&KILL_CHAIN), host, 470, Some(k), k == 0, b.at(t));
            conns[v].on_client_message(&incident(&DIED), host, 470, Some(v), v == 0, b.at(t + 100));
            run(b, &mut conns, t, t + 33_000);
            t += 33_100;
            assert!(t < 400_000, "the match ends");
        }
    }

    /// A Trials card: Boon counts the first win twice, Mercy forgives the first loss, a flawless
    /// card reaches the Lighthouse at nine wins with the three rewards, and a finished card
    /// starts afresh.
    #[test]
    fn a_trials_card_follows_its_matches() {
        let b = Bench::new("trials", Some("trials"), DriverConfig { countdown_ms: 0, round_break_ms: 1_000, ..DriverConfig::default() });
        let me = crate::pvp_driver::tests::id(1);
        b.registry.lock().unwrap().config().trials.lock().unwrap().set_boons(me, vec![crate::pvp::Boon::Boon, crate::pvp::Boon::Mercy]);
        let mut cards = Vec::new();
        for (k, win) in [true, false, true, true, true, true, true, true, true].into_iter().enumerate() {
            trials_match(&b, HOST + k as u64, win);
            let r = b.rewards.lock().unwrap();
            let o = r.grants.iter().rev().find(|g| g.0 == identity(1, 11).key()).map(|g| g.2).unwrap();
            let ActivityOutcome::Crucible(o) = o else { panic!("{o:?}") };
            assert_eq!(o.won, win, "match {k}");
            cards.push((o, o.trials.expect("a Trials outcome carries the card")));
        }
        assert_eq!((cards[0].1.wins, cards[0].1.wins_added), (2, 2), "Boon: the first win counts twice");
        assert_eq!((cards[1].1.losses, cards[1].1.losses_added), (0, 0), "Mercy: the first loss is forgiven");
        let (last_o, last) = cards[8];
        assert_eq!(last.wins, 9);
        assert_eq!(last.state, crate::pvp_driver::CardState::Complete { flawless: true }, "the Lighthouse");
        assert_eq!(last.rewards_reached, 3, "5, 7 and 9 wins");
        assert!(last_o.level_advantages);
        assert!(crate::reward_forward::crucible_source(&last_o).ends_with(":trials=9-0:flawless"));
        assert!(crate::reward_forward::crucible_reputation(&last_o).contains(&("r1_s4_tickets.pvp.trials_of_osiris.wins".to_string(), 1)));
        // The opponent (no boons) lost eight of nine: its card ended at three losses, twice.
        let ended = b.rewards.lock().unwrap().grants.iter().filter(|g| g.0 == identity(2, 12).key())
            .filter(|g| matches!(g.2, ActivityOutcome::Crucible(o) if o.trials.is_some_and(|t| t.state == crate::pvp_driver::CardState::Ended)))
            .count();
        assert_eq!(ended, 2);
        // The next match starts a fresh card (with the boons again).
        trials_match(&b, HOST + 100, false);
        let r = b.rewards.lock().unwrap();
        let ActivityOutcome::Crucible(o) = r.grants.iter().rev().find(|g| g.0 == identity(1, 11).key()).unwrap().2 else { unreachable!() };
        let fresh = o.trials.unwrap();
        assert_eq!((fresh.wins, fresh.losses, fresh.state), (0, 0, crate::pvp_driver::CardState::Continues), "a fresh card, its Mercy spent on this loss");
    }

    /// The server never simulates combat: nothing it sends is a combat message, only udt 5 frames
    /// of the lifetime and scoreboard rows; the physics host stays a console, and moves when it
    /// leaves.
    #[test]
    fn the_server_only_relays_and_the_physics_host_is_a_console() {
        let b = Bench::new("control", None, DriverConfig { countdown_ms: 0, ..DriverConfig::default() });
        let lifetime = b.line.world.lifetime;
        let board = b.line.scoreboard_key().unwrap();
        let mut conns: Vec<CrucibleConn> = (0..3).map(|n| b.conn(n)).collect();
        for (n, c) in conns.iter_mut().enumerate() {
            c.on_client_message(&join_request(&identity(n as u64 + 1, 11 + n as u64), 11 + n as u64), HOST, 470, Some(n), n == 0, b.at(0));
        }
        run(&b, &mut conns, 0, 500);
        conns[0].on_client_message(&incident(&KILL_CHAIN), HOST, 470, Some(0), true, b.at(600));
        run(&b, &mut conns, 600, 2_000);
        let w = b.wire.lock().unwrap();
        for (_, p) in &w.frames {
            for (k, _) in &p.entries {
                assert!(p.full || *k == lifetime || *k == board, "a delta carries only the match's rows: {k}");
            }
        }
        drop(w);
        // The physics host leaves: the group elects another console (group.rs), which the
        // connection reports on its next message.
        drop(conns.remove(0));
        conns[0].on_client_message(&incident(&[0x1234]), HOST, 470, Some(1), true, b.at(2_100));
        assert_eq!(b.registry.lock().unwrap().get(HOST).unwrap().physics_host(), Some(crate::pvp_driver::tests::id(2)));
    }

    #[test]
    fn a_table_line_takes_its_playlist() {
        let a = CrucibleActivity::parse(&format!("470 m {GROUP:#x} l.txt playlist=0x1234 hash=0x55"), &base(), &|_| Ok(LIST.to_string()), None).unwrap();
        assert_eq!(a.playlist, Some(0x1234));
        assert_eq!(a.world.hash, 0x55);
        assert_eq!(a.scoreboard_key(), Some(RowKey { group: GROUP, kind: KIND_SCOREBOARD, index: 0 }));
        assert!(CrucibleActivity::parse(&format!("470 m {GROUP:#x} l.txt playlist=zz"), &base(), &|_| Ok(LIST.to_string()), None).is_err());
    }

    #[test]
    fn score_to_win_rides_the_lifetime_when_its_tag_is_given() {
        let b = Bench::new("control", None, DriverConfig { score_to_win_tag: Some(0x8080_0007), ..DriverConfig::default() });
        let lifetime = b.line.world.lifetime;
        let mut c = b.conn(0);
        c.on_client_message(&join_request(&identity(1, 11), 11), HOST, 470, Some(0), true, b.at(0));
        c.sensor_due(b.at(0));
        let w = b.wire.lock().unwrap();
        let (_, first) = &w.frames[0];
        let image = first.entries.iter().find(|(k, _)| *k == lifetime).and_then(|(_, r)| r.a.clone()).unwrap().1;
        let limit = b.registry.lock().unwrap().get(HOST).unwrap().mode().score_limit.unwrap();
        assert_eq!(scoreboard_rows::read_option(&image, scoreboard_rows::SCORE_TO_WIN, 0x8080_0007), Some(limit as i32));
        assert_eq!(image[0], 1, "pregame");
    }

    #[test]
    fn a_map_without_a_playlist_starts_no_match() {
        let b = Bench::new("control", None, DriverConfig::default());
        let mut line = b.line.clone();
        line.playlist = None;
        let mut c = b.conn(0);
        Arc::get_mut(&mut c.config).unwrap().activities.insert(470, line);
        c.on_client_message(&join_request(&identity(1, 11), 11), HOST, 470, Some(0), true, b.at(0));
        assert!(!c.active(), "no formed match, no playlist: served as before");
        assert!(c.sensor_due(b.at(0)).is_none());
    }

    #[test]
    fn a_kill_incident_reaches_the_driver_through_the_catalogue() {
        let b = Bench::new("control", None, DriverConfig { countdown_ms: 0, ..DriverConfig::default() });
        let mut conns: Vec<CrucibleConn> = (0..2).map(|n| b.conn(n)).collect();
        for (n, c) in conns.iter_mut().enumerate() {
            c.on_client_message(&join_request(&identity(n as u64 + 1, 11 + n as u64), 11 + n as u64), HOST, 470, Some(n), n == 0, b.at(0));
        }
        run(&b, &mut conns, 0, 200);
        // 1825 is `kill` in the catalogue: the console that killed reports it.
        assert_eq!(conns[0].config.catalog.name_hash(1825), Some(incidents::KILL));
        conns[0].on_client_message(&incident(&KILL_CHAIN), HOST, 470, Some(0), true, b.at(300));
        conns[1].on_client_message(&incident(&DIED), HOST, 470, Some(1), false, b.at(400));
        let r = b.registry.lock().unwrap();
        let d = r.get(HOST).unwrap();
        let s = d.scoreboard();
        let p1 = s.players.iter().find(|p| p.character_key == crate::pvp_driver::tests::id(1).to_string()).unwrap();
        assert!(p1.stats.iter().any(|x| x.name_hash == crate::pvp::fnv1("kills") && x.value == 1.0));
    }

    /// A synthetic scoreboard image with two teams (ids 0 and 1) and one column each.
    fn two_team_image() -> Vec<u8> {
        use crate::pvp::{ScoreboardState, StatEntry, TeamStatsEntry};
        let s = ScoreboardState {
            global: vec![],
            notifications: vec![],
            players: vec![],
            teams: (0..2).map(|t| TeamStatsEntry { stats: vec![StatEntry { name_hash: crate::pvp::fnv1("score"), value: f64::from(100 * t) }], team: t }).collect(),
        };
        scoreboard_rows::image(&s, &Columns::default(), &|_| None)
    }

    #[test]
    fn the_hud_writer_changes_only_the_team_ids_flags_and_clock() {
        use scoreboard_rows as sr;
        let before = two_team_image();
        let mut after = before.clone();
        scoreboard_hud(&mut after, Some((700, 0xD1A0_0000_0000_0001)));
        let mut changed = vec![];
        for (i, (x, y)) in before.iter().zip(&after).enumerate() {
            if x != y {
                changed.push(i);
            }
        }
        let t0 = sr::TEAM_ROWS;
        let t1 = sr::TEAM_ROWS + sr::TEAM_STRIDE;
        let mut want = vec![t0, t0 + 1, t1, t1 + 1];
        want.extend((sr::CLOCK_TICKS..sr::CLOCK_TICKS + 4).filter(|i| 700i32.to_le_bytes()[i - sr::CLOCK_TICKS] != 0));
        want.extend((sr::CLOCK_HOST..sr::CLOCK_HOST + 8).filter(|i| 0xD1A0_0000_0000_0001u64.to_le_bytes()[i - sr::CLOCK_HOST] != 0));
        assert_eq!(changed, want);
        assert_eq!((after[t0] as i8, after[t1] as i8), (16, 17), "Crucible team ids");
        assert_eq!((after[t0 + 1], after[t1 + 1]), (1, 1), "active");
        assert_eq!(i32::from_le_bytes(after[sr::CLOCK_TICKS..sr::CLOCK_TICKS + 4].try_into().unwrap()), 700);
        assert_eq!(u64::from_le_bytes(after[sr::CLOCK_HOST..sr::CLOCK_HOST + 8].try_into().unwrap()), 0xD1A0_0000_0000_0001);
    }

    #[test]
    fn the_hud_writer_leaves_the_clock_alone_before_play_and_is_idempotent() {
        let before = two_team_image();
        let mut once = before.clone();
        scoreboard_hud(&mut once, None);
        let s = scoreboard_rows::CLOCK_TICKS;
        assert_eq!(&once[s..scoreboard_rows::SIZE], &before[s..scoreboard_rows::SIZE], "no clock before play");
        let mut twice = once.clone();
        scoreboard_hud(&mut twice, None);
        assert_eq!(once, twice, "ids already 16+ are not moved again");
        let mut short = vec![0u8; 16];
        scoreboard_hud(&mut short, Some((1, 1)));
        assert_eq!(short, vec![0u8; 16], "a short image is left alone");
    }

    #[test]
    fn the_timer_image_has_the_layout_the_client_evaluates() {
        let img = timer_image(18_000, 6_192, 3.0);
        assert_eq!(img.len(), 36);
        let i = |o: usize| i32::from_le_bytes(img[o..o + 4].try_into().unwrap());
        assert_eq!(img[timer::RUNNING], 1);
        assert_eq!((i(timer::MIN), i(timer::MAX), i(timer::OFFSET), i(timer::BASE)), (0, 18_000, 0, 18_000));
        assert_eq!(u32::from_le_bytes(img[timer::START..timer::START + 4].try_into().unwrap()), 6_192);
        assert_eq!(f32::from_le_bytes(img[timer::RATE..timer::RATE + 4].try_into().unwrap()), 3.0);
        assert!(img[0x1C..].iter().all(|b| *b == 0), "+0x1C and +0x20 untouched");
        // The client's evaluation (0x52D2D0): 10 s of stamps at rate 3 is 30 world ticks gone.
        let left = |now: u32| i(timer::BASE) + i(timer::OFFSET) - (i(timer::OFFSET) + ((now - 6_192) as f32 * 3.0).round() as i32).clamp(i(timer::MIN), i(timer::MAX));
        assert_eq!(left(6_192 + 100), 18_000 - 300);
    }

    const TIMER_LIST: &str = "@authority 13
@phase 0
0x5a5a0001 0xf 0 1 0
0x5a5a0001 0x6 0 1 0
0x5a5a0001 0x11 0 1 0
";

    /// A Control bench whose map list also has the frame group's timer row (kind 17), the epoch
    /// `epoch_ago` before now, and one connection driven into play at driver times near zero.
    fn clock_bench(epoch_ago: Duration) -> (Bench, CrucibleConn, RowKey) {
        let mut b = Bench::new("control", None, DriverConfig::default());
        b.epoch = Instant::now().checked_sub(epoch_ago).unwrap_or_else(Instant::now);
        b.line = CrucibleActivity::parse(&format!("470 crucible_map {GROUP:#x} list.txt hash={:#x} playlist={:#x}", b.map, b.line.playlist.unwrap()), &base(), &|_| Ok(TIMER_LIST.to_string()), None).unwrap();
        let key = RowKey { group: GROUP, kind: crate::row_encoders::KIND_TIMER, index: 0 };
        assert!(b.line.world.rows.iter().any(|(k, _)| *k == key), "the list has its timer row");
        let mut c = b.conn(0);
        b.registry.lock().unwrap().formed(crate::pvp_driver::MatchSetup { host: HOST, map: b.map, playlist: b.line.playlist.unwrap(), expected_players: Some(1), fireteams: vec![11] });
        c.on_client_message(&join_request(&identity(1, 11), 11), HOST, 470, Some(0), true, b.at(0));
        assert!(c.active());
        (b, c, key)
    }

    fn timer_fields(c: &CrucibleConn, key: RowKey) -> Option<(i32, i32, u32, f32)> {
        let (_, img) = c.rows.get(&key)?.a.clone()?;
        let i = |o: usize| i32::from_le_bytes(img[o..o + 4].try_into().unwrap());
        Some((i(timer::MAX), i(timer::BASE), u32::from_le_bytes(img[timer::START..timer::START + 4].try_into().unwrap()), f32::from_le_bytes(img[timer::RATE..timer::RATE + 4].try_into().unwrap())))
    }

    #[test]
    fn the_match_clock_counts_down_the_time_left_at_the_worlds_tick_rate() {
        let (b, mut c, key) = clock_bench(Duration::ZERO);
        c.session_stamp = Some((5_000, Instant::now()));
        run(&b, std::slice::from_mut(&mut c), 0, 10_500);
        let ends = match b.registry.lock().unwrap().get(HOST).unwrap().phase() {
            crate::pvp::MatchPhase::Playing { ends_at: Some(e), .. } => *e,
            p => panic!("the match is not playing with a time limit: {p:?}"),
        };
        let before = c.config.ms(Instant::now());
        c.match_clock_row(Instant::now());
        let after = c.config.ms(Instant::now());
        let per_s = world_ticks_per_second();
        let (max, base, start, rate) = timer_fields(&c, key).expect("the timer row is valued");
        assert_eq!(max, base, "the countdown starts full: max and base are the ticks left");
        // ticks left = (ends - now) seconds at the world rate; now is between the two reads
        let hi = (ends - before) as f64 / 1000.0 * per_s;
        let lo = (ends - after) as f64 / 1000.0 * per_s;
        assert!(f64::from(max) <= hi + 1.0 && f64::from(max) >= lo - 1.0, "{lo} <= {max} <= {hi}");
        assert!(max > 0);
        // The row's stamp is the session stamp plus the time since it was taken (100 ms units).
        assert!((5_000..5_100).contains(&start), "start {start}");
        assert_eq!(rate, (per_s / STAMPS_PER_SECOND) as f32, "the rate turns 10 Hz stamps into world ticks");
    }

    #[test]
    fn an_expired_match_clock_reads_zero_ticks_left() {
        // The driver's clock is near zero but the real clock is an hour on: the limit has passed.
        let (b, mut c, key) = clock_bench(Duration::from_secs(3_600));
        run(&b, std::slice::from_mut(&mut c), 0, 10_500);
        c.match_clock_row(Instant::now());
        let (max, base, _, _) = timer_fields(&c, key).expect("the timer row is valued");
        assert_eq!((max, base), (0, 0), "no time left saturates at zero, not negative");
    }

    #[test]
    fn the_match_clock_leaves_a_list_without_a_timer_row_alone() {
        let b = Bench::new("control", None, DriverConfig::default());
        let mut c = b.conn(0);
        b.registry.lock().unwrap().formed(crate::pvp_driver::MatchSetup { host: HOST, map: b.map, playlist: b.line.playlist.unwrap(), expected_players: Some(1), fireteams: vec![11] });
        c.on_client_message(&join_request(&identity(1, 11), 11), HOST, 470, Some(0), true, b.at(0));
        run(&b, std::slice::from_mut(&mut c), 0, 10_500);
        let rows = c.rows.rows().count();
        c.match_clock_row(Instant::now());
        assert_eq!(c.rows.rows().count(), rows, "no timer row is invented");
        assert!(c.rows.rows().all(|(k, _)| k.kind != crate::row_encoders::KIND_TIMER));
    }

    #[test]
    fn a_player_is_on_the_team_their_own_game_reports() {
        use crate::{row_encoders as re, script_bridge::PlayerRowSense};
        let b = Bench::new("control", None, DriverConfig::default());
        let mut conns = [b.conn(0), b.conn(1)];
        let row = |index| RowKey { group: GROUP, kind: re::KIND_PLAYER_BUNDLE, index };
        for (n, c) in conns.iter_mut().enumerate() {
            c.on_client_message(&join_request(&identity(n as u64 + 1, 11), 11), HOST, 470, Some(n), n == 0, b.at(0));
            let rows = [7, 8].map(|i| (row(i), Row { has_a: true, has_b: true, a: None, b: None }));
            c.rows.load_world(rows.to_vec(), None);
        }
        let team = |n| b.registry.lock().unwrap().get(HOST).unwrap().member(crate::pvp_driver::tests::id(n)).unwrap().team;
        assert_eq!(team(1), team(2), "one fireteam");
        let other = 1 - team(2).unwrap();
        let says = |index, t: i32| {
            let mut image = vec![0u8; re::PLAYER_BUNDLE_LEN];
            image[0x38..0x3C].copy_from_slice(&t.to_le_bytes());
            PlayerRowSense { group: GROUP, index, image }
        };
        conns[1].player_rows_sensed(&[says(7, other)]);
        assert_eq!(team(1), team(2), "another player's record says nothing about this one");
        conns[1].player_rows_sensed(&[says(8, -1)]);
        assert_eq!(team(1), team(2), "no team yet");
        conns[1].player_rows_sensed(&[says(8, other)]);
        assert_eq!((team(1), team(2)), (Some(1 - other), Some(other)));
        conns[0].pull(b.at(100));
        let served = conns[0].rows.get(&row(8)).and_then(|r| r.a.clone()).unwrap().1;
        assert_eq!(i32_at(&served, 0x38), other, "every client is served it");
        assert_eq!(i32::from(served[PLAYER_SIDE]), 16 + other, "their body spawns on that side");
    }

    /// The victim's own report names both players: the other one scores. One naming nobody else is a
    /// misadventure and scores nothing.
    #[test]
    fn the_victims_report_credits_the_killer_it_names() {
        let b = Bench::new("control", None, DriverConfig::default());
        let mut conns = [b.conn(0), b.conn(1)];
        let (one, two) = (crate::pvp_driver::tests::id(1), crate::pvp_driver::tests::id(2));
        b.registry.lock().unwrap().formed(crate::pvp_driver::MatchSetup { host: HOST, map: b.map, playlist: b.line.playlist.unwrap(), expected_players: Some(2), fireteams: vec![11, 22] });
        for (n, c) in conns.iter_mut().enumerate() {
            let fireteam = 11 * (n as u64 + 1);
            c.on_client_message(&join_request(&identity(n as u64 + 1, fireteam), fireteam), HOST, 470, Some(n), n == 0, b.at(0));
        }
        run(&b, &mut conns, 0, 10_500);
        let (one_at, two_at) = (0, 1);
        let stat = |at: usize, name| {
            let board = b.registry.lock().unwrap().get(HOST).unwrap().scoreboard();
            board.players[at].stats.iter().find(|s| s.name_hash == crate::pvp::fnv1(name)).map_or(0.0, |s| s.value)
        };
        conns[1].on_client_message(&killed(one, two, &[]), HOST, 470, Some(1), false, b.at(11_000));
        assert_eq!((stat(one_at, "kills"), stat(two_at, "kills"), stat(two_at, "deaths")), (1.0, 0.0, 1.0));
        assert!(b.rewards.lock().unwrap().guardians[0].2.starts_with(&DIED), "what the report says of the kill goes with it");
        conns[1].on_client_message(&killed(0, two, &[]), HOST, 470, Some(1), false, b.at(12_000));
        assert_eq!((stat(one_at, "kills"), stat(two_at, "kills"), stat(two_at, "deaths")), (1.0, 0.0, 2.0));
    }

    /// In a match with bots the player's game tells of every death. It counts for whom the body names, not for who tells it, and once,
    /// though the bots tell of it as well.
    #[test]
    fn a_death_counts_for_those_its_report_names() {
        let b = Bench::new("clash", None, DriverConfig::default());
        let mut conns = [b.conn(0)];
        const BOT: u64 = 0xCB0B_0000_0000_0000;
        let me = crate::pvp_driver::tests::id(1);
        b.registry.lock().unwrap().formed(crate::pvp_driver::MatchSetup { host: HOST, map: b.map, playlist: b.line.playlist.unwrap(), expected_players: Some(4), fireteams: vec![11, 22] });
        conns[0].on_client_message(&join_request(&identity(1, 11), 11), HOST, 470, Some(0), true, b.at(0));
        for (bot, fireteam) in [(BOT | 1, 11), (BOT | 2, 22), (BOT | 3, 22)] {
            conns[0].bot_join(bot, fireteam, b.at(0));
        }
        run(&b, &mut conns, 0, 10_500);
        let board = || b.registry.lock().unwrap().get(HOST).unwrap().scoreboard();
        // Kills, deaths and assists of the player and the three bots.
        let rows = || {
            [me, BOT | 1, BOT | 2, BOT | 3].map(|who| {
                let p = board().players.into_iter().find(|p| p.character_key == who.to_string());
                ["kills", "deaths", "assists"].map(|n| p.iter().flat_map(|p| &p.stats).find(|s| s.name_hash == crate::pvp::fnv1(n)).map_or(0, |s| s.value as u32))
            })
        };
        let says = |c: &mut CrucibleConn, m: ClientMessage, at: u64| {
            c.on_client_message(&m, HOST, 470, Some(0), true, b.at(at));
        };
        // One bot kills another, which says so before the player's game does; the killer says it later.
        conns[0].bot_report(BOT | 2, &[2079], b.at(10_800));
        says(&mut conns[0], killed(BOT | 1, BOT | 2, &[(0, me), (2, BOT | 3)]), 11_000);
        conns[0].bot_report(BOT | 1, &[1825], b.at(11_500));
        run(&b, &mut conns, 11_500, 13_000);
        assert_eq!(rows(), [[0, 0, 1], [1, 0, 0], [0, 1, 0], [0, 0, 0]], "the player helped, and did not die");
        // The player kills one, which says so afterwards.
        says(&mut conns[0], killed(me, BOT | 3, &[]), 14_000);
        conns[0].bot_report(BOT | 3, &[2079], b.at(14_400));
        run(&b, &mut conns, 14_400, 16_000);
        assert_eq!(rows(), [[1, 0, 1], [1, 0, 0], [0, 1, 0], [0, 1, 0]]);
        assert_eq!(b.rewards.lock().unwrap().guardians.len(), 1, "the player's kill is paid");
        // One who is not in the match, and a bot's death no client tells of.
        says(&mut conns[0], killed(me, 9, &[]), 17_000);
        conns[0].bot_report(BOT | 3, &[2079], b.at(18_000));
        run(&b, &mut conns, 18_000, 20_000);
        assert_eq!(rows(), [[1, 0, 1], [1, 0, 0], [0, 1, 0], [0, 2, 0]]);
        // A kill of one's own side is nobody's.
        says(&mut conns[0], killed(BOT | 1, me, &[(0, BOT | 2)]), 21_000);
        run(&b, &mut conns, 21_000, 23_000);
        assert_eq!(rows(), [[1, 1, 1], [1, 0, 0], [0, 1, 0], [0, 2, 0]]);
        let mut scores: Vec<f64> = board().teams.iter().map(|t| t.stats.iter().find(|s| s.name_hash == crate::pvp::score_hash()).map_or(0.0, |s| s.value)).collect();
        scores.sort_by(f64::total_cmp);
        assert_eq!(scores, [0.0, 250.0], "two kills and an assist, one side");
    }

    #[test]
    fn every_member_is_named_on_the_record_at_their_slot() {
        use crate::row_encoders as re;
        const GROUP: u32 = 0xC2DA_CAF7;
        let key = |group, index| RowKey { group, kind: re::KIND_PLAYER_BUNDLE, index };
        let empty = || Row { has_a: true, has_b: false, a: None, b: None };
        let mut t = RowTable::new(0);
        t.load_world([key(0x4786_C0E0, 5), key(GROUP, 8), key(GROUP, 7)].map(|k| (k, empty())).to_vec(), None);
        let member = |n: u8, slot, team| {
            let mut identity = vec![0u8; 40];
            identity[0x18..0x20].copy_from_slice(&[n, 2, 3, 4, 5, 6, 7, 8]);
            Member { team, ..Member::new(CharacterRef { identity }, slot, 0) }
        };
        let read = |t: &RowTable, i| t.get(&key(GROUP, i)).and_then(|r| r.a.clone()).map(|(_, v)| (v[0x47], i32_at(&v, 0x38)));
        let (a, mut b) = (member(1, Some(0), Some(0)), member(9, Some(1), Some(1)));
        name_player(&mut t, GROUP, &a);
        name_player(&mut t, GROUP, &b);
        assert_eq!((read(&t, 7), read(&t, 8)), (Some((1, 0)), Some((9, 1))));
        assert!(t.get(&key(0x4786_C0E0, 5)).unwrap().a.is_none(), "another group's record is not touched");
        b.present = false;
        name_player(&mut t, GROUP, &b);
        assert_ne!(read(&t, 8), Some((9, 1)), "a member who left is not named any more");
        name_player(&mut t, GROUP, &member(3, Some(9), None)); // more players than records: nothing to name
        assert_eq!(t.rows().count(), 3);
    }
}
