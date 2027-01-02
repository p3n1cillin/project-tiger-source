// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later

//! # Stream R: a Crucible match driven by the clients' own reports
//!
//! [`crate::pvp`] (#313) has the match: lobby, countdown, play, rounds, sudden death, mercy,
//! forfeits and results, the BullShcript-shaped scoreboard, and the Trials and Iron Banner rules.
//! Nothing fed it. [`MatchDriver`] does, for one matchmade instance, and [`MatchRegistry`] keeps one
//! driver per instance (activity host id) for every connection in it:
//!
//! * **It starts** when a Crucible map's instance forms: stream H's
//!   [`d1_mp::matchmaking::MatchFormed`] (its `match_id` is the instance's host id) names the
//!   playlist, the map and the fireteams; without one, the launch's activity table names the
//!   playlist (`playlist=` in `D1_AH_CRUCIBLE_ACTIVITIES`, else `D1_AH_CRUCIBLE_PLAYLIST`).
//! * **It advances on the clients' incidents** (udt 18), read by name hash through the 56578
//!   catalogue ([`incidents`]). The PvE captures show what a client reports about combat: every
//!   kill goes out as one chain led by `any_kill` (734) and `kill` (1825), all selector 1, with one
//!   metadata body; the dying player's `player_died` (2079); `player_resurrected` (3615). The
//!   Crucible adds `suicide`, `betrayal`, `assist_damage` and the zone captures, which the
//!   catalogue names. [`classify`] turns one udt 18 into [`Report`]s.
//! * **Who did it** is in the report of a death ([`MatchDriver::death`]): its body names who died, by
//!   whose hand and who helped ([`Heard`]). Who sends it says nothing: a player's own game tells of
//!   their death, and the game that simulates a match tells of every bot's as well (two recorded
//!   matches, 104 deaths). A report that names nobody counts for **the reporting connection**: a
//!   `kill` chain for the reporter as killer, a `player_died` for the reporter as victim, and a kill
//!   is paired with a death from another team inside [`DriverConfig::pair_window_ms`].
//! * **Rounds** (Elimination, Trials) end from the deaths themselves: the clients report no round
//!   end, so [`crate::pvp`]'s alive count decides.
//! * **The lifetime** goes 1 (pregame) at the instance's start, 2 (countdown, BullShcript's mapping,
//!   never seen in PvE; [`DriverConfig::countdown_lifetime`]), 3 (play), 6 (results: the final
//!   scoreboard first, in its own frame), 7 (post-game, 30 s after 6 as in 36 of 39 live
//!   activities) and 8 (the client's own end-of-activity transition: for a playlist, the rematch
//!   decision `0x75E600`), after [`DriverConfig::rematch_ms`], a stand-in.
//! * **Rewards** are granted once per player present at the results, through the host's one
//!   rewards trait ([`ActivityRewards`]; the forwarder under `D1_REWARDS=1`), as
//!   [`ActivityOutcome::Crucible`] with the Iron Banner faction and the Trials card applied.
//! * **The physics host.** Combat is peer-to-peer and the server simulates none of it: this module
//!   only reads reports. The instance's physics host is elected by [`crate::group`] (the listener
//!   turns shared instances on under `D1_AH_CRUCIBLE`); the driver records who holds it and logs a
//!   migration.
//!
//! **Placeholders.** Score and time limits, round counts and most points are the content's ([`pvp::RecordRules`]). Every
//! reputation amount, the countdown, the round break, the pairing window and the rematch delay is
//! a labelled stand-in (`crucible.json`'s evidence, [`DriverConfig`]). The notes say what a captured
//! match would settle (notes/ps4-56578-crucible-wire-2026-11-06.md).

use std::collections::{BTreeMap, BTreeSet, HashMap, VecDeque};
use std::sync::{Arc, Mutex};

use crate::checkpoints::CharacterId;
use crate::pvp_objectives::{self, Heard, Said, Shown, Stage};
use crate::pvp::{
    self, Boon, CountsFor, CrucibleData, CrucibleMatch, Launched, MatchEffect, MatchEvent, MatchPhase, MatchResult, Millis, ModeDef, PassageOutcome,
    PlaylistDef, PlayerStatsEntry, ScoreboardState, StatEntry, TeamStatsEntry, Timings, TrialsPassage,
};
use crate::rewards::{ActivityOutcome, ActivityRewards, CharacterRef};

/// Turns the driver on (`1`). Off by default: nothing changes with it unset.
pub const KNOB: &str = "D1_AH_CRUCIBLE";

/// Whether [`KNOB`] is set.
pub fn enabled() -> bool {
    std::env::var(KNOB).is_ok_and(|v| v.trim() == "1")
}

/// The client incidents the driver reads, by FNV-1 name hash (the 56578 catalogue's names; a test
/// checks each against `ps4/fixtures/56578/incidents-56578.tsv`).
pub mod incidents {
    /// 734, selector 1: leads every kill chain.
    pub const ANY_KILL: u32 = 0x324E_9A20;
    /// 1825, selector 1.
    pub const KILL: u32 = 0x790C_2A95;
    /// 2079, selector 1: the dying player's console.
    pub const PLAYER_DIED: u32 = 0x88CD_EB67;
    /// 3615, selector 13.
    pub const PLAYER_RESURRECTED: u32 = 0xEB1F_EE95;
    /// 643, selector 1.
    pub const SUICIDE: u32 = 0x2CF1_784F;
    /// 1435, selector 1: a kill of a teammate.
    pub const BETRAYAL: u32 = 0x6255_08BD;
    /// 2695, selector 1.
    pub const ASSIST_DAMAGE: u32 = 0xAFF7_735C;
    /// Control's captures, selector 6: `pvp_dominion_zone_captured` (774), `capture` (1338),
    /// `pvp_zone_captured_a` / `_b` / `_c` (2378, 2376, 2377).
    pub const ZONE_CAPTURED: [u32; 5] = [0x34FD_8483, 0x5AA6_AA6D, 0x9AB1_702B, 0x9AB1_7028, 0x9AB1_7029];
    /// What a round's end is told with, by index: `pvp_round_won` and `pvp_round_lost` name a side (body selector 4),
    /// `pvp_round_tied` nobody (0). The catalogue has no names for them; the hashes are the FNV-1 of these.
    pub const ROUND_WON: (u32, u32) = (2450, 0x9EDC_1669);
    pub const ROUND_LOST: (u32, u32) = (1329, 0x5A55_5365);
    pub const ROUND_TIED: (u32, u32) = (164, 0x09FC_74E1);
    /// What is said when a round's time is over and a zone decides it, both about nobody (0): `pvp_sudden_death`, whose text in the content
    /// is "Overtime!", and one the catalogue has no name for, "Capture the Zone!".
    pub const OVERTIME: (u32, u32) = (2720, 0xB1A2_03CA);
    pub const CAPTURE_THE_ZONE: (u32, u32) = (1882, 0x7C85_275A);
    /// "Mercy Rule Active", about nobody (0). The catalogue has no name for it; which it is was found by Project Golden Age.
    pub const MERCY_RULE: (u32, u32) = (2401, 0x9C36_D571);
}

/// How long the members' games may differ on whose a zone is (ours; a capture takes longer).
const ZONE_REPORTS_SETTLE_MS: Millis = 1_500;

/// What one client report says about the match.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Report {
    /// The reporter killed someone.
    Kill,
    /// The reporter died.
    Died,
    /// The reporter killed themselves.
    Suicide,
    /// The reporter killed a teammate.
    Betrayal,
    /// The reporter assisted a kill.
    Assist,
    /// The reporter was revived.
    Revived,
    /// The reporter captured a zone.
    ZoneCaptured,
}

/// One udt 18 (an incident chain, by name hash) as reports. A chain is one event: a suicide or a
/// betrayal replaces the plain kill its chain also names; a zone capture counts once.
pub fn classify(names: &[u32]) -> Vec<Report> {
    use incidents::*;
    let has = |h: u32| names.contains(&h);
    let mut out = Vec::new();
    // A kill and the reporter's own death in one chain is a fall or their own grenade.
    if has(SUICIDE) || (has(PLAYER_DIED) && (has(KILL) || has(ANY_KILL)) && !has(BETRAYAL)) {
        out.push(Report::Suicide);
    } else if has(BETRAYAL) {
        out.push(Report::Betrayal);
    } else if has(KILL) || has(ANY_KILL) {
        out.push(Report::Kill);
    }
    if has(PLAYER_DIED) {
        out.push(Report::Died);
    }
    if has(ASSIST_DAMAGE) {
        out.push(Report::Assist);
    }
    if has(PLAYER_RESURRECTED) {
        out.push(Report::Revived);
    }
    if names.iter().any(|h| ZONE_CAPTURED.contains(h)) {
        out.push(Report::ZoneCaptured);
    }
    out
}

/// The kills a zone's own object reports for its defenders and attackers, and what they are in the mode record's points.
const ZONE_KILLS: [(&str, &str); 2] = [("pvp_dominion_zone_defense_kill", "zone_defense_kill"), ("pvp_dominion_zone_offense_kill", "zone_offense_kill")];

/// The kinds of a kill, by the incidents its report lists: a precision kill with a heavy weapon is both.
fn kinds_of(of: &[u32]) -> Vec<&'static str> {
    pvp::KILL_KINDS.iter().filter(|(_, rows)| rows.iter().any(|r| of.contains(r))).map(|(name, _)| *name).collect()
}

/// The faction a match's reputation goes to, with its progression name in the manifest
/// (`ps4/fixtures/56578/progression/progression-curves.tsv`).
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Faction {
    Crucible,
    IronBanner,
}

impl Faction {
    /// The name `crucible.json`'s reward rules use.
    pub fn name(self) -> &'static str {
        match self {
            Self::Crucible => "Crucible",
            Self::IronBanner => "Iron Banner",
        }
    }

    /// The progression the store adds the reputation to.
    pub fn progression(self) -> &'static str {
        match self {
            Self::Crucible => "faction_pvp",
            Self::IronBanner => "faction_event_iron_banner",
        }
    }
}

/// Where a Trials card stands after a match.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum CardState {
    Continues,
    /// Nine wins; `flawless`: no loss, the Lighthouse.
    Complete { flawless: bool },
    /// Three losses.
    Ended,
}

/// A Trials card after a match, and what this match changed on it.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct TrialsCard {
    pub wins: u8,
    pub losses: u8,
    pub state: CardState,
    /// Wins and losses this match added (a Boon win adds two; a Mercy loss adds none).
    pub wins_added: u8,
    pub losses_added: u8,
    /// Reward thresholds (5, 7, 9 wins) the card has reached.
    pub rewards_reached: u8,
}

/// ⭐ A Crucible match's outcome for one player, as [`ActivityOutcome::Crucible`] carries it.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct CrucibleOutcome {
    /// The playlist's manifest hash (the activity the grant names: rewards belong to the playlist).
    pub playlist: u32,
    pub won: bool,
    pub mercy: bool,
    /// 1-based place on the scoreboard.
    pub place: u8,
    /// The place on the own team (without teams: [`Self::place`]); 0 with fewer than four players on it.
    pub team_place: u8,
    /// Another member of the player's fireteam played too.
    pub fireteam: bool,
    /// The best place any of the fireteam has, the player's own with nobody else.
    pub fireteam_place: u8,
    /// How many of the fireteam are among the first three of the player's team; 0 if the player isn't.
    pub podium: u8,
    pub score: u32,
    pub kills: u32,
    pub deaths: u32,
    /// Of the kills, those with a primary weapon.
    pub primary: u32,
    pub assists: u32,
    /// The rounds the player's team won, in a mode that has them.
    pub rounds: u32,
    pub faction: Faction,
    /// Reputation for [`Self::faction`] (stand-in amounts, `crucible.json`).
    pub reputation: u32,
    /// Iron Banner and Trials: Light and level count in combat. The physics host applies it; the
    /// server only records it.
    pub level_advantages: bool,
    pub trials: Option<TrialsCard>,
    /// What the Trials bounties count, of a match in rounds.
    pub tally: Option<Tally>,
}

/// What a player and their team did in a match, as the Trials bounties count it (their own kills are counted as they happen).
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Tally {
    pub team_kills: u32,
    /// Teammates they revived.
    pub revives: u32,
    pub won: u32,
    pub lost: u32,
    pub tied: u32,
    /// The most rounds won in a row.
    pub row: u32,
    /// How often the team defeated three without a death of its own.
    pub streaks: u32,
}

/// A team's side of the [`Tally`], as the match goes on.
#[derive(Clone, Copy, Debug, Default)]
struct TeamRun {
    all: Tally,
    /// Rounds won since the last one not won.
    rounds: u32,
    /// Kills since the team's last death.
    kills: u32,
}

/// Every player's Trials card (in memory: the player store has no card field yet). A card that is
/// over is replaced by a fresh one at the next match (stand-in for buying a new card).
#[derive(Debug, Default)]
pub struct TrialsCards {
    cards: HashMap<CharacterId, TrialsPassage>,
    boons: HashMap<CharacterId, Vec<Boon>>,
}

impl TrialsCards {
    /// The boons the next fresh card for `who` starts with (the vendor's sale).
    pub fn set_boons(&mut self, who: CharacterId, boons: Vec<Boon>) {
        self.boons.insert(who, boons);
    }

    pub fn card(&self, who: CharacterId) -> Option<&TrialsPassage> {
        self.cards.get(&who)
    }

    /// Record one match on `who`'s card.
    pub fn record(&mut self, who: CharacterId, won: bool, rules: &pvp::TrialsRules) -> TrialsCard {
        let boons = self.boons.get(&who).cloned().unwrap_or_default();
        let card = self.cards.entry(who).or_insert_with(|| TrialsPassage::new(boons.clone()));
        if card.is_over(rules) {
            tracing::info!("crucible: {who:#x}'s Trials card is over; a fresh card starts (stand-in for a new card)");
            *card = TrialsPassage::new(boons);
        }
        let (w0, l0) = (card.wins, card.losses);
        let state = match card.record(won, rules) {
            PassageOutcome::Continues => CardState::Continues,
            PassageOutcome::Complete { flawless } => CardState::Complete { flawless },
            PassageOutcome::Ended => CardState::Ended,
        };
        let small = |n: u32| u8::try_from(n).unwrap_or(u8::MAX);
        TrialsCard {
            wins: small(card.wins),
            losses: small(card.losses),
            state,
            wins_added: small(card.wins - w0),
            losses_added: small(card.losses - l0),
            rewards_reached: small(card.rewards_unlocked(rules).len() as u32),
        }
    }
}

/// Stand-in timings and the knobs of the driver.
#[derive(Clone, Debug)]
pub struct DriverConfig {
    /// The countdown before play (stand-in: the client's pregame timer is content).
    pub countdown_ms: Millis,
    /// How long past the mode's own wipe and screen a round waits for a game that never says its world is back (ours).
    pub round_break_ms: Millis,
    /// Where nobody comes back: how long the countdown waits for every player's game to be in the world and for a second
    /// side (ours: a load took about 30 s, the full lists are sent again for 70).
    pub arrival_ms: Millis,
    /// How long the zone that decides a round stays open ([`Timings::tiebreaker_ms`]); 0 without `D1_AH_CRUCIBLE_ZONES`: no map has one then.
    pub tiebreaker_ms: Millis,
    /// A kill and a death reported this close together are one kill (stand-in).
    pub pair_window_ms: Millis,
    /// 6 → 7: 30 s, as 36 of the 39 live activities that reached 7.
    pub postgame_ms: Millis,
    /// 7 → 8 (stand-in: no live PvP capture).
    pub rematch_ms: Millis,
    /// Serve 2 for the countdown (BullShcript's mapping; never seen in PvE). Off: 1 holds.
    pub countdown_lifetime: bool,
    /// The int typed value's tag for `score_to_win` (`scoreboard_rows`: a candidate, not a
    /// binding). `None`: no option is sent.
    pub score_to_win_tag: Option<u32>,
    /// Say what is played and that it begins, as the original's scripts did ([`pvp_objectives::announcements`]).
    pub announce: bool,
    /// The Trials ticket progressions' prefix (`.wins`, `.losses`), the manifest's names.
    pub trials_ticket: String,
}

impl Default for DriverConfig {
    fn default() -> Self {
        Self {
            countdown_ms: 10_000,
            round_break_ms: 15_000,
            arrival_ms: 70_000,
            tiebreaker_ms: Timings::default().tiebreaker_ms,
            pair_window_ms: 1_000,
            postgame_ms: 30_000,
            rematch_ms: 30_000,
            countdown_lifetime: true,
            score_to_win_tag: None,
            announce: false,
            trials_ticket: "r1_s4_tickets.pvp.trials_of_osiris".into(),
        }
    }
}

impl DriverConfig {
    /// `D1_AH_CRUCIBLE_COUNTDOWN_LIFETIME=0` keeps 1 through the countdown;
    /// `D1_AH_CRUCIBLE_SCORE_TO_WIN=TAG` sends `score_to_win` with that int type tag;
    /// `D1_AH_CRUCIBLE_ANNOUNCE=1` says the mode and its beginning, who leads, the clock's calls and the end;
    /// `D1_AH_CRUCIBLE_REMATCH_MS`, `D1_AH_CRUCIBLE_COUNTDOWN_MS`, `D1_AH_CRUCIBLE_TRIALS_TICKET`.
    pub fn from_vars(var: impl Fn(&str) -> Option<String>) -> Self {
        let mut c = Self::default();
        let num = |v: &str| {
            let v = v.trim();
            v.strip_prefix("0x").map_or_else(|| v.parse::<u64>().ok(), |h| u64::from_str_radix(h, 16).ok())
        };
        if var("D1_AH_CRUCIBLE_COUNTDOWN_LIFETIME").is_some_and(|v| v.trim() == "0") {
            c.countdown_lifetime = false;
        }
        c.announce = var("D1_AH_CRUCIBLE_ANNOUNCE").is_some_and(|v| v.trim() == "1");
        c.score_to_win_tag = var("D1_AH_CRUCIBLE_SCORE_TO_WIN").and_then(|v| num(&v)).and_then(|v| u32::try_from(v).ok());
        if let Some(v) = var("D1_AH_CRUCIBLE_REMATCH_MS").and_then(|v| num(&v)) {
            c.rematch_ms = v;
        }
        if let Some(v) = var("D1_AH_CRUCIBLE_COUNTDOWN_MS").and_then(|v| num(&v)) {
            c.countdown_ms = v;
        }
        if var("D1_AH_CRUCIBLE_ZONES").is_none_or(|v| v.trim().is_empty()) {
            c.tiebreaker_ms = 0;
        }
        if let Some(v) = var("D1_AH_CRUCIBLE_TRIALS_TICKET").filter(|v| !v.trim().is_empty()) {
            c.trials_ticket = v.trim().to_string();
        }
        c
    }
}

/// What forms an instance's match.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct MatchSetup {
    /// The instance's activity host id.
    pub host: u64,
    /// The map (the activity the clients launched).
    pub map: u32,
    pub playlist: u32,
    /// Players the match waits for before its countdown (`MatchFormed::players`); `None`: two.
    pub expected_players: Option<usize>,
    /// The fireteams in arrival order (`MatchFormed::fireteams`).
    pub fireteams: Vec<u64>,
}

impl MatchSetup {
    pub fn from_formed(f: &d1_mp::matchmaking::MatchFormed) -> Self {
        Self {
            host: f.match_id,
            map: f.activity_hash,
            playlist: f.playlist,
            expected_players: Some(f.players),
            fireteams: f.fireteams.iter().map(|t| t.0).collect(),
        }
    }
}

/// `crucible-match HOST PLAYLIST MAP PLAYERS [FIRETEAM,...]`: a formed match handed across the
/// process boundary (the responder runs stream H's matchmaker), one line per match in
/// `D1_AH_CRUCIBLE_MATCHES`.
pub fn parse_match_line(line: &str) -> Result<MatchSetup, String> {
    let f: Vec<&str> = line.split_whitespace().collect();
    let num = |s: &str| {
        s.strip_prefix("0x").map_or_else(|| s.parse::<u64>().ok(), |h| u64::from_str_radix(h, 16).ok()).ok_or_else(|| format!("{line:?}: {s:?} is not a number"))
    };
    let ["crucible-match", host, playlist, map, players, rest @ ..] = f.as_slice() else {
        return Err(format!("{line:?}: want `crucible-match HOST PLAYLIST MAP PLAYERS [FIRETEAM,...]`"));
    };
    let u32_of = |s: &str| num(s).and_then(|v| u32::try_from(v).map_err(|_| format!("{line:?}: {s} is not 32-bit")));
    let fireteams = match rest {
        [] => Vec::new(),
        [list] => list.split(',').map(&num).collect::<Result<_, _>>()?,
        _ => return Err(format!("{line:?}: the fireteams are one comma-separated field")),
    };
    Ok(MatchSetup {
        host: num(host)?,
        playlist: u32_of(playlist)?,
        map: u32_of(map)?,
        expected_players: Some(usize::try_from(num(players)?).map_err(|e| e.to_string())?),
        fireteams,
    })
}

/// The machine id a lab bot joins with (`crucible-bot-join`): it has no console and no account.
pub const BOT: &[u8; 8] = b"cbbot\0\0\0";

/// One player of the match.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Member {
    pub character: CharacterRef,
    /// The membership slot ([`crate::group`]), when the instance is shared.
    pub slot: Option<usize>,
    /// The fireteam its join names (`join_request` properties `+0xA0`).
    pub fireteam: u64,
    pub team: Option<i32>,
    pub present: bool,
}

impl Member {
    pub fn new(character: CharacterRef, slot: Option<usize>, fireteam: u64) -> Self {
        Self { character, slot, fireteam, team: None, present: true }
    }

    pub fn id(&self) -> CharacterId {
        crate::activity_driver::character_id(&self.character)
    }

    /// The team the client puts this player on: the lab's forced team, the match's, else their slot
    /// (so each free-for-all player is a team of one).
    pub fn side(&self) -> i32 {
        crate::pvp_wire::forced_team().or(self.team).unwrap_or(self.slot.unwrap_or(0) as i32)
    }
}

/// What the driver publishes for every connection of the instance to put on its udt 5, in order.
#[derive(Clone, Debug, PartialEq)]
pub enum Publish {
    /// The lifetime value, and `score_to_win` when it is sent.
    Lifetime { state: i8, score_to_win: Option<(u32, i32)> },
    Scoreboard(ScoreboardState),
    /// A round is over: the world starts again, for the `n`th time in this match.
    Restart { n: u8 },
    /// The next round begins: everybody stands, its clock runs.
    Round,
    /// The round's time is over: the zone that decides it opens, and the clock has its time.
    Tiebreaker,
    /// The clock has another time left than it had.
    Clock,
    /// An incident of the game's by its index, and the side it names.
    Incident { index: u32, team: Option<i32> },
    /// An incident the match host says itself.
    Say(Said),
    /// What is out on the map now.
    Show(Shown),
}

#[derive(Clone, Debug)]
struct PendingKill {
    killer: CharacterId,
    kind: Report,
    /// What the report says of it (`crate::state::kill_facts`).
    of: Vec<u32>,
    at: Millis,
}

/// What the match knows of a kill and no report says, as `of=` numbers above every incident (`d1-responder`'s `investment/counts.rs`).
pub mod kill_facts {
    pub const FIRST_BLOOD: u32 = 100_001;
    /// Of the Guardian who defeated the killer last.
    pub const PAYBACK: u32 = 100_002;
    pub const LEADING: u32 = 100_003;
    /// The third in quick succession: each within [`RAPID_MS`](super::RAPID_MS) of the one before.
    pub const THIRD_RAPID: u32 = 100_004;
    pub const SECOND_IN_LIFE: u32 = 100_005;
    /// Another player had hurt the one defeated.
    pub const ASSISTED: u32 = 100_006;
    pub const FIFTH_IN_LIFE: u32 = 100_007;
    pub const THIRD_PRECISION_IN_LIFE: u32 = 100_008;
    pub const SECOND_HEAVY_IN_LIFE: u32 = 100_009;
    /// Two or more teammates, and every one of them alive.
    pub const MATES_ALIVE: u32 = 100_011;
    /// The killer's side holds two zones or more.
    pub const ADVANTAGE: u32 = 100_012;
    /// Rift: the one defeated carried the Spark; the killer or a teammate does.
    pub const RUNNER_STOPPED: u32 = 100_013;
    pub const WITH_RUNNER: u32 = 100_014;
    /// The second Super kill within [`SUPER_MS`](super::SUPER_MS) of the one before.
    pub const SUPER_MULTI: u32 = 100_015;
    /// The sixth of the match with this type of weapon.
    pub const SIXTH_WITH_TYPE: u32 = 100_016;
    /// Another of the killer's fireteam had hurt the one defeated.
    pub const FIRETEAM_ASSISTED: u32 = 100_017;
    /// Every fifth of a fireteam while none of it dies.
    pub const FIRETEAM_FIFTH: u32 = 100_018;
}
/// Project Golden Age's choice: the game's own time isn't known.
const RAPID_MS: Millis = 5_000;
/// How long after a Super kill another counts as the same Super's: Project Golden Age's choice, as no report says when one began.
const SUPER_MS: Millis = 10_000;

/// What a client reports of its player's part in a mode, and the word a goal knows it by (`medal:` in the responder's
/// objective-counts.tsv).
const DEEDS: [(&str, &str); 8] = [
    ("pvp_dominion_zone_defense_kill", "zone_defense"),
    ("pvp_singularity_flag_capture", "spark"),
    ("pvp_singularity_dunk_complete", "rift_ignited"),
    ("pvp_salvage_zone_captured", "probe"),
    ("pvp_salvage_probe_complete", "relic"),
    ("pvp_salvage_probe_canceled", "probe_disabled"),
    ("zone_planted_probe_defended", "probe_defended"),
    ("pvp_heavy_picked_up", "heavy_ammo"),
];
/// Where the Spark leaves its Runner's hands ([`DEEDS`] has where it comes into them).
const SPARK_GONE: [&str; 2] = ["pvp_singularity_flag_drop", "pvp_singularity_dunk_complete"];
/// A Crest of one's own side taken (incident 2956, no name known; the board's column `0x470B8BA5` counts it).
const CREST_DENIED: u32 = 0xBFC5_D739;
const ZONE_B: u32 = 0x9AB1_7028;

/// The words of a kill that [`kill_facts::SIXTH_WITH_TYPE`] and the match's own count go by.
const WEAPON_TYPES: [&str; 5] = ["primary", "auto_rifle", "pulse_rifle", "scout_rifle", "hand_cannon"];
/// The Supers a report names without the word `super`.
const SUPERS: [&str; 8] = ["golden_gun", "arc_blade", "void_bow", "fist_of_havoc", "thermal_hammer", "nova_bomb", "radiance", "arc_lightning"];

/// A player's kills since they last died.
#[derive(Clone, Copy, Debug, Default)]
struct Life {
    kills: u32,
    precision: u32,
    heavy: u32,
    /// Super kills, each within [`SUPER_MS`] of the one before, and when the last was.
    supers: u32,
    super_at: Millis,
    rapid: u32,
    last: Millis,
    by: Option<CharacterId>,
}

/// What every driver in the process shares.
pub struct Shared {
    pub data: Arc<CrucibleData>,
    pub config: DriverConfig,
    pub rewards: Option<Arc<Mutex<dyn ActivityRewards + Send>>>,
    pub trials: Mutex<TrialsCards>,
}

impl Shared {
    pub fn new(data: Arc<CrucibleData>, config: DriverConfig, rewards: Option<Arc<Mutex<dyn ActivityRewards + Send>>>) -> Arc<Self> {
        Arc::new(Self { data, config, rewards, trials: Mutex::new(TrialsCards::default()) })
    }
}

/// ⭐ One instance's match.
pub struct MatchDriver {
    /// When bots get the empty seats; `None`: they get none.
    fill_at: Option<Millis>,
    /// Launched from the lobby of a Private Match.
    private: bool,
    /// [`Self::goals`] as the log has them.
    goals_told: Vec<i8>,
    pub setup: MatchSetup,
    shared: Arc<Shared>,
    playlist: PlaylistDef,
    mode: Arc<ModeDef>,
    m: CrucibleMatch,
    members: BTreeMap<CharacterId, Member>,
    now: Millis,
    lifetime: i8,
    playing_since: Option<Millis>,
    results_at: Option<Millis>,
    postgame_at: Option<Millis>,
    kills: VecDeque<PendingKill>,
    lives: HashMap<CharacterId, Life>,
    runs: HashMap<i32, TeamRun>,
    revives: HashMap<CharacterId, u32>,
    first_blood: bool,
    /// How many of the clock's four calls are behind it, the side that led last, and whether a side was said to be about to win.
    clock_calls: usize,
    led: Option<i32>,
    imminent: bool,
    /// Of a free-for-all: who led last, and the records of its players as clients sent them, to name one.
    first: Option<CharacterId>,
    records: BTreeMap<CharacterId, crate::state::PlayerRecord>,
    /// Who waits to stand again, each player's kills by weapon type, each fireteam's since its last death, who carries the
    /// Spark, and whether a zone was taken.
    down: BTreeSet<CharacterId>,
    with_type: HashMap<(CharacterId, &'static str), u32>,
    fireteam_runs: HashMap<u64, u32>,
    runner: Option<CharacterId>,
    zone_taken: bool,
    deaths: VecDeque<(CharacterId, Millis)>,
    assists: VecDeque<(CharacterId, Millis)>,
    /// When a client last told of somebody's death.
    told: HashMap<CharacterId, Millis>,
    published: Vec<Publish>,
    last_board: Option<ScoreboardState>,
    grants: Vec<(CharacterId, CrucibleOutcome)>,
    physics_host: Option<CharacterId>,
    serial: u64,
    /// Whose each zone is, once its object has said so ([`Self::zone`]), and when holding them last counted.
    zones: BTreeMap<usize, Option<i32>>,
    /// What a zone was before, and when that ended ([`MatchDriver::zone`]).
    zones_before: BTreeMap<usize, (Option<i32>, Millis)>,
    held_at: Millis,
    /// Rounds: whose own game has said it is in the world, and until when the countdown waits for the others.
    arrived: BTreeSet<CharacterId>,
    hold_until: Option<Millis>,
    /// Rounds: when the world starts again, how often it has, and which players' games are still at it.
    wipe_at: Option<Millis>,
    restarts: u8,
    away: BTreeSet<CharacterId>,
    /// What the match plays for, where the host puts it out itself; how many places the map has for it, and when something is due.
    shown: Shown,
    /// Whose the Relic's zone was by its own last word.
    relic_owner: Option<i32>,
    places: usize,
    last_place: Option<usize>,
    due: Option<Millis>,
    /// When the next Spark is there; and the last runner, their side and when they were last seen to have it.
    spark_at: Millis,
    spark_runner: Option<(CharacterId, i32, Millis)>,
    /// The crates, once a connection has said what its map has ([`crate::pvp_field`]).
    field: Option<crate::pvp_field::Field>,
}

/// Each match gets its own number, so a connection can tell a rematch on the same host.
static SERIAL: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(1);

impl std::fmt::Debug for MatchDriver {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("MatchDriver").field("host", &self.setup.host).field("mode", &self.mode.id).field("phase", self.m.phase()).finish()
    }
}

impl MatchDriver {
    /// A match of `setup`'s playlist, in its lobby (lifetime 1, pregame).
    pub fn new(setup: MatchSetup, shared: Arc<Shared>, now: Millis) -> Result<Self, String> {
        Self::launched(setup, &Launched::default(), shared, now)
    }

    /// [`Self::new`] with what the launch says beside the playlist ([`CrucibleData::rules`]).
    pub fn launched(setup: MatchSetup, launched: &Launched, shared: Arc<Shared>, now: Millis) -> Result<Self, String> {
        Self::configured(setup, launched, shared, now, false)
    }

    fn configured(setup: MatchSetup, launched: &Launched, shared: Arc<Shared>, now: Millis, fill: bool) -> Result<Self, String> {
        let playlist = shared.data.playlist(setup.playlist).cloned().ok_or_else(|| format!("{:#010x} is not a Crucible playlist", setup.playlist))?;
        let mode = Arc::new(shared.data.rules(&playlist, launched).ok_or_else(|| format!("playlist {} plays unknown mode {}", playlist.name, playlist.mode))?);
        if !shared.data.maps.iter().any(|m| m.hash == setup.map) {
            tracing::warn!("crucible: {:#010x} is not one of the Crucible maps; the match runs anyway", setup.map);
        }
        let private = !launched.options.is_empty();
        let min_players = if fill { usize::from(mode.max_players) } else { setup.expected_players.unwrap_or(2).clamp(1, usize::from(mode.max_players).max(1)) };
        let wipe_ms = mode.rounds.as_ref().map_or(0, |r| r.wipe_ms() + r.screen_ms());
        let timings = Timings { min_players, countdown_ms: shared.config.countdown_ms, round_break_ms: wipe_ms + shared.config.round_break_ms, tiebreaker_ms: shared.config.tiebreaker_ms };
        let mut m = CrucibleMatch::new(Arc::clone(&mode), timings, now);
        if mode.rounds.as_ref().is_some_and(|r| !r.respawn) {
            m.hold(true); // until [`Self::hold`] lets it go
        }
        tracing::info!(
            "⭐ crucible: host {:#018x} plays {} ({}) on {:#010x}; waits for {min_players} player(s); up to {}, to {:?} in {:?} s",
            setup.host, playlist.name, mode.name, setup.map, mode.max_players, mode.goal(),
            mode.rounds.as_ref().map_or(mode.time_limit_s, |r| r.time_limit_s)
        );
        let mut d = Self {
            fill_at: fill.then(|| now.saturating_add(60_000)),
            private,
            goals_told: Vec::new(),
            setup,
            shared,
            playlist,
            mode,
            m,
            members: BTreeMap::new(),
            now,
            lifetime: 0,
            playing_since: None,
            results_at: None,
            postgame_at: None,
            kills: VecDeque::new(),
            lives: HashMap::new(),
            runs: HashMap::new(),
            revives: HashMap::new(),
            first_blood: false,
            clock_calls: 0,
            led: None,
            imminent: false,
            first: None,
            records: BTreeMap::new(),
            down: BTreeSet::new(),
            with_type: HashMap::new(),
            fireteam_runs: HashMap::new(),
            runner: None,
            zone_taken: false,
            deaths: VecDeque::new(),
            assists: VecDeque::new(),
            told: HashMap::new(),
            published: Vec::new(),
            last_board: None,
            grants: Vec::new(),
            physics_host: None,
            serial: SERIAL.fetch_add(1, std::sync::atomic::Ordering::Relaxed),
            zones: BTreeMap::new(),
            zones_before: BTreeMap::new(),
            held_at: 0,
            arrived: BTreeSet::new(),
            hold_until: None,
            wipe_at: None,
            restarts: 0,
            away: BTreeSet::new(),
            shown: Shown::default(),
            relic_owner: None,
            places: 0,
            last_place: None,
            due: None,
            spark_at: 0,
            spark_runner: None,
            field: None,
        };
        d.set_lifetime(1);
        Ok(d)
    }

    pub fn mode(&self) -> &ModeDef {
        &self.mode
    }

    pub fn playlist(&self) -> &PlaylistDef {
        &self.playlist
    }

    pub fn phase(&self) -> &MatchPhase {
        self.m.phase()
    }

    pub fn lifetime(&self) -> i8 {
        self.lifetime
    }

    /// This match's number (a rematch on the same host has a new one).
    pub fn serial(&self) -> u64 {
        self.serial
    }

    /// Rounds `team` has won.
    pub fn round_wins(&self, team: i32) -> u32 {
        self.m.round_wins(team)
    }

    pub fn result(&self) -> Option<&MatchResult> {
        self.m.result()
    }

    pub fn members(&self) -> impl Iterator<Item = &Member> {
        self.members.values()
    }

    pub fn member(&self, id: CharacterId) -> Option<&Member> {
        self.members.get(&id)
    }

    /// Every grant made at the results: `(character, outcome)`.
    pub fn grants(&self) -> &[(CharacterId, CrucibleOutcome)] {
        &self.grants
    }

    pub fn field(&self) -> Option<&crate::pvp_field::Field> {
        self.field.as_ref()
    }

    pub fn set_field(&mut self, field: crate::pvp_field::Field) {
        self.field = Some(field);
    }

    /// An object of the match's stands, or does no more, says the console that simulates it.
    pub fn object(&mut self, key: &crate::rows::RowKey, incarnation: u32, stands: bool, now: Millis) {
        self.advance_clock(now);
        if let Some(f) = self.field.as_mut() {
            f.heard(key, incarnation, stands);
        }
    }

    /// Everything published so far, in order; a connection keeps its own cursor.
    pub fn published(&self) -> &[Publish] {
        &self.published
    }

    /// The last lifetime and scoreboard published: what a connection joining now must be sent.
    pub fn current(&self) -> Vec<Publish> {
        let mut v = Vec::new();
        if let Some(b) = &self.last_board {
            v.push(Publish::Scoreboard(b.clone()));
        }
        v.push(self.lifetime_publish(self.lifetime));
        // After the lifetime: with play the map's own things go out, and this says how they are now.
        if self.shown != Shown::default() {
            v.push(Publish::Show(self.shown));
        }
        v
    }

    /// The match has run its course (8 published).
    pub fn over(&self) -> bool {
        self.lifetime == 8
    }

    /// When the clock on the clients' screens is at 0:00 ([`CrucibleMatch::ends_at`]).
    pub fn ends_at(&self) -> Option<Millis> {
        self.m.ends_at()
    }

    /// Somebody came in: the race ends with [`Self::ends_at`].
    pub fn race_won(&self) -> bool {
        self.m.race_won()
    }

    /// When play started: every client's clock counts from here.
    pub fn playing_since(&self) -> Option<Millis> {
        self.playing_since
    }

    pub fn physics_host(&self) -> Option<CharacterId> {
        self.physics_host
    }

    /// Whether the dead come back by themselves.
    pub fn respawns(&self) -> bool {
        self.mode.rounds.as_ref().is_none_or(|r| r.respawn)
    }

    /// Rounds: how often the world has started again.
    pub fn restarts(&self) -> u8 {
        self.restarts
    }

    /// Who is there and has a game of their own.
    fn people(&self) -> impl Iterator<Item = CharacterId> + '_ {
        self.members.values().filter(|m| m.present && !m.character.identity.starts_with(BOT)).map(Member::id)
    }

    /// `id`'s own game says it is in the world and has its team.
    pub fn arrived(&mut self, id: CharacterId, now: Millis) {
        self.advance_clock(now);
        if self.members.contains_key(&id) && self.arrived.insert(id) {
            tracing::info!("crucible: {id:#x} is in the world of host {:#018x}", self.setup.host);
            self.hold();
        }
    }

    /// Where nobody comes back the countdown waits for everybody: a game that loads into play already begun leaves its player
    /// down (option `0x62DA8B8A`, 56578 `0x412800`), and a side of nobody is no match.
    fn hold(&mut self) {
        if self.respawns() || self.lifetime != 1 || self.people().next().is_none() {
            return;
        }
        let until = *self.hold_until.get_or_insert(self.now + self.shared.config.arrival_ms);
        let sided = (0..i32::from(self.mode.teams)).all(|t| self.members.values().any(|m| m.present && m.team == Some(t)));
        let waits = !sided || self.people().any(|p| !self.arrived.contains(&p));
        if waits && self.now >= until {
            tracing::warn!("crucible: host {:#018x} starts without everybody in it", self.setup.host);
        }
        let fx = self.m.hold(waits && self.now < until);
        self.apply(fx);
    }

    /// `id`'s own game has started its world again, for the `n`th time, and stands its player up.
    pub fn world_back(&mut self, id: CharacterId, n: u8, now: Millis) {
        self.advance_clock(now);
        if n == self.restarts && self.away.remove(&id) {
            tracing::info!("crucible: {id:#x}'s world is back (restart {n})");
        }
    }

    /// The round is decided: it is told, and the world starts again once the mode's `quick_wipe_timer` has run.
    /// What a mode takes away at a round's end belongs here; what it puts out again, in [`Self::round_begins`].
    fn round_ends(&mut self, round: u32, winner: Option<i32>) {
        use incidents::{ROUND_LOST, ROUND_TIED, ROUND_WON};
        let told = |i: (u32, u32), team| Publish::Incident { index: i.0, team };
        match winner {
            Some(t) => {
                self.published.push(told(ROUND_WON, Some(t)));
                self.published.extend((0..i32::from(self.mode.teams)).filter(|o| *o != t).map(|o| told(ROUND_LOST, Some(o))));
            }
            None => self.published.push(told(ROUND_TIED, None)),
        }
        for t in 0..i32::from(self.mode.teams) {
            let run = self.runs.entry(t).or_default();
            match winner {
                Some(w) if w == t => run.all.won += 1,
                Some(_) => run.all.lost += 1,
                None => run.all.tied += 1,
            }
            run.rounds = if winner == Some(t) { run.rounds + 1 } else { 0 };
            run.all.row = run.all.row.max(run.rounds);
        }
        tracing::info!("⭐ crucible: host {:#018x} round {round} to {winner:?}", self.setup.host);
    }

    /// Round `round` begins, the first too: everybody stands at their side's place.
    fn round_begins(&mut self, round: u32) {
        tracing::info!("⭐ crucible: host {:#018x} round {round} begins", self.setup.host);
        (self.wipe_at, self.away) = (None, BTreeSet::new());
        self.kills.clear();
        self.deaths.clear();
        self.assists.clear();
        self.told.clear();
        self.zones_before.clear();
        self.zones.clear();
        self.down.clear();
        self.runner = None;
        if round > 1 {
            self.published.push(Publish::Round);
        }
    }

    /// Rounds: start the world again when its time has come, and the next round when everybody is back in it.
    fn restart_due(&mut self) {
        if self.wipe_at.is_some_and(|at| self.now >= at) {
            self.wipe_at = None;
            self.restarts = self.restarts.wrapping_add(1);
            self.away = self.people().collect();
            tracing::info!("⭐ crucible: host {:#018x} the world starts again ({}), {} player(s) to come back", self.setup.host, self.restarts, self.away.len());
            self.published.push(Publish::Restart { n: self.restarts });
        } else if self.wipe_at.is_none() && matches!(self.phase(), MatchPhase::RoundOver { .. }) {
            let present: BTreeSet<CharacterId> = self.people().collect();
            if !present.is_empty() && self.away.is_disjoint(&present) {
                let fx = self.m.handle(MatchEvent::WorldBack);
                self.apply(fx);
            }
        }
    }

    fn score_to_win(&self) -> Option<(u32, i32)> {
        let tag = self.shared.config.score_to_win_tag?;
        Some((tag, self.mode.goal()?))
    }

    fn lifetime_publish(&self, state: i8) -> Publish {
        Publish::Lifetime { state, score_to_win: self.score_to_win() }
    }

    fn set_lifetime(&mut self, state: i8) {
        if self.lifetime == state {
            return;
        }
        tracing::info!("⭐ crucible: host {:#018x} lifetime {} -> {state}", self.setup.host, self.lifetime);
        self.lifetime = state;
        if state == 3 {
            self.playing_since.get_or_insert(self.now);
        }
        let p = self.lifetime_publish(state);
        self.published.push(p);
        if let Some((played, begins)) = pvp_objectives::announcements(&self.mode.id).filter(|_| self.shared.config.announce) {
            match state {
                2 => self.published.push(Publish::Say(Said::Plain(played))),
                3 => self.published.push(Publish::Say(Said::Plain(begins))),
                _ => {}
            }
        }
    }

    /// The scoreboard as the clients are sent it: every player and every team of the mode, each
    /// with a row, whether or not they have scored (BullShcript's state lists only those with a
    /// stat).
    pub fn scoreboard(&self) -> ScoreboardState {
        let mut s = self.m.scoreboard.state();
        for m in self.members.values() {
            let key = m.id().to_string();
            if !s.players.iter().any(|p| p.character_key == key) {
                s.players.push(PlayerStatsEntry { character_key: key, stats: Vec::new(), team: m.team });
            }
        }
        for p in &mut s.players {
            if p.stats.is_empty() {
                p.stats = vec![StatEntry { name_hash: pvp::score_hash(), value: 0.0 }];
            }
        }
        let ffa_teams = self.members.values().filter(|_| self.mode.is_ffa()).map(Member::side);
        for t in (0..i32::from(self.mode.teams)).chain(ffa_teams) {
            if !s.teams.iter().any(|e| e.team == t) {
                s.teams.push(TeamStatsEntry { stats: vec![StatEntry { name_hash: pvp::score_hash(), value: 0.0 }], team: t });
            }
        }
        s.teams.sort_by_key(|t| t.team);
        s
    }

    fn publish_board(&mut self) {
        let b = self.scoreboard();
        if self.last_board.as_ref() != Some(&b) {
            let top = b.players.iter().flat_map(|p| &p.stats).map(|s| s.value).fold(0.0, f64::max);
            tracing::info!("scoreboard: players={} teams={} top={top}", b.players.len(), b.teams.len());
            self.last_board = Some(b.clone());
            self.published.push(Publish::Scoreboard(b));
        }
    }

    /// A team for `fireteam`: its fireteam-mates' team, else the team with fewest players.
    /// ⚠ Teams are the client's `team_picker`'s, peer-side (stream H); this keeps fireteams
    /// together the way the matchmaker grouped them, and the scoreboard rows carry it.
    fn team_for(&self, fireteam: u64) -> Option<i32> {
        if self.mode.is_ffa() {
            return None;
        }
        if fireteam != 0 {
            if let Some(t) = self.members.values().find(|m| m.fireteam == fireteam && m.team.is_some()).and_then(|m| m.team) {
                return Some(t);
            }
        }
        (0..i32::from(self.mode.teams)).min_by_key(|t| self.members.values().filter(|m| m.present && m.team == Some(*t)).count())
    }

    /// How many players bots fill a match up to; whoever comes then takes a bot's place.
    // shortcut: only 3 v 3, as one player's PC plays them all; raise it once eleven brains run smoothly there.
    const FILL_TO: usize = 6;

    /// Match the shared instance's bot identities. Never pay a simulated player.
    fn fill_lobby(&mut self, now: Millis) {
        let Some(at) = self.fill_at else { return };
        // Ours: friends in a Private Match play among themselves, and no bot can race: these begin with who is there.
        let race = self.mode.objective.as_deref() == Some("race");
        if race && now >= at || self.private && now < at && self.people().count() > 1 {
            self.fill_at = None;
            let fx = self.m.open(1);
            return self.apply(fx);
        }
        if now < at || self.lifetime >= 6 { return; }
        let capacity = usize::from(self.mode.max_players);
        let humans = self.members().filter(|m| m.present && !m.character.identity.starts_with(BOT)).count();
        if humans == 0 { return; }
        for n in 0..capacity.min(Self::FILL_TO).saturating_sub(humans) {
            let ids = d1_mp::identity::bot_ids(n);
            if self.member(ids[2]).is_some_and(|m| m.present) { continue; }
            let Some(slot) = (0..capacity).rev().find(|s| !self.members().any(|m| m.present && m.slot == Some(*s))) else { break };
            let mut identity = vec![0; 40];
            identity[..8].copy_from_slice(BOT);
            for (i, id) in ids.into_iter().enumerate() {
                identity[8 + 8*i..16 + 8*i].copy_from_slice(&id.to_le_bytes());
            }
            self.join(Member::new(CharacterRef { identity }, Some(slot), 0), now);
        }
        self.even_bots();
        // That is enough to begin, also where the mode has more places.
        let fx = self.m.open(capacity.min(Self::FILL_TO));
        self.apply(fx);
    }

    /// Who came late or changed sides leaves them uneven: the last bots of the bigger one go over.
    fn even_bots(&mut self) {
        loop {
            let on = |t: i32| self.members.values().filter(move |m| m.present && m.team == Some(t));
            let Some(small) = (0..i32::from(self.mode.teams)).min_by_key(|t| on(*t).count()) else { return };
            let Some(big) = (0..i32::from(self.mode.teams)).max_by_key(|t| on(*t).count()) else { return };
            let bot = on(big).filter(|m| m.character.identity.starts_with(BOT)).map(Member::id).max();
            let Some(bot) = bot.filter(|_| on(big).count() > on(small).count() + 1) else { return };
            self.set_team(bot, small);
        }
    }

    /// What there is to play for, by its place: the side it is, -1: nobody's, -2: not in play now. Control has its zones, Salvage its Relics'
    /// places, Rift the Spark and then the two Rifts, a mode of rounds the zone that decides one.
    fn goals(&self) -> Vec<i8> {
        let only = |n: usize, at: usize, side: i32| (0..n).map(|k| if k == at { side as i8 } else { -2 }).collect();
        let zone = |z: usize| self.zones.get(&z).copied().flatten().map_or(-1, |t| t as i8);
        match self.shown.stage {
            Stage::Relic { place } => only(self.places, place, -1),
            Stage::Probe { place, side } => only(self.places, place, side),
            Stage::SparkComing { .. } | Stage::Spark => only(3, 0, -1),
            // The Rift where the other side lands is the one the runner ignites.
            Stage::Runner { side, .. } => only(3, usize::from(side == 0) + 1, -1),
            _ if self.plays_for("relic") => vec![-2; self.places],
            _ if self.plays_for("sparks") => vec![-2; 3],
            _ if self.mode.rounds.is_some() => vec![if matches!(self.phase(), MatchPhase::SuddenDeath { .. }) { zone(0) } else { -2 }],
            _ => (0..self.zones.last_key_value().map_or(0, |(last, _)| last + 1)).map(zone).collect(),
        }
    }

    /// What the program that plays the bots on `me`'s console has to know of the match, added to `told`: it has no log of this host.
    pub fn tell_bots(&self, me: CharacterId, mut told: d1_status::PvpFill) -> d1_status::PvpFill {
        let mine = self.member(me).and_then(|m| m.team);
        let side = |team: Option<i32>| u8::from(team != mine);
        if !self.mode.is_ffa() {
            told.sides = self.members.values().filter(|m| m.present && m.character.identity.starts_with(BOT)).map(|m| side(m.team)).collect();
            told.goals = self.goals().into_iter().map(|g| if g < 0 { g } else { side(Some(i32::from(g))) as i8 }).collect();
        }
        if self.mode.rounds.is_some() {
            (told.round, told.playing) = match *self.phase() {
                MatchPhase::Playing { round, .. } | MatchPhase::SuddenDeath { round } => (round, true),
                MatchPhase::RoundOver { round, .. } => (round, false),
                _ => (0, false),
            };
        }
        told
    }

    pub fn automatic_seats(&self) -> Option<usize> {
        self.fill_at.map(|at| if self.now >= at && self.lifetime < 6 { usize::from(self.mode.max_players) } else { 0 })
    }

    /// A player joined the instance (or joined again).
    pub fn join(&mut self, mut member: Member, now: Millis) {
        self.advance_clock(now);
        let id = member.id();
        if self.fill_at.is_some() && !member.character.identity.starts_with(BOT)
            && !self.member(id).is_some_and(|m| m.present)
            && self.members().filter(|m| m.present).count() >= usize::from(self.mode.max_players).min(Self::FILL_TO) {
            let last = self.members().filter(|m| m.present && m.character.identity.starts_with(BOT)).map(Member::id).max();
            if let Some(bot) = last { self.leave(bot, now); }
        }
        if let Some(m) = self.members.get_mut(&id) {
            m.present = true;
            m.slot = member.slot.or(m.slot);
            tracing::info!("crucible: {id:#x} is back in host {:#018x}", self.setup.host);
            let fx = self.m.handle(MatchEvent::Join { player: id, team: m.team });
            self.apply(fx);
            self.score_ffa_teams();
            self.publish_board();
            return;
        }
        member.team = self.team_for(member.fireteam);
        tracing::info!("crucible: {id:#x} joins host {:#018x} on team {:?}", self.setup.host, member.team);
        let team = member.team;
        self.members.insert(id, member);
        let fx = self.m.handle(MatchEvent::Join { player: id, team });
        // The match may have put a full mode's player elsewhere; keep what it decided.
        if let Some(m) = self.members.get_mut(&id) {
            m.team = self.m.team_of(id).or(team);
        }
        self.apply(fx);
        self.score_ffa_teams();
        self.publish_board();
    }

    /// Free-for-all players have no match team; they score on the team the client shows them on.
    fn score_ffa_teams(&mut self) {
        if self.mode.is_ffa() {
            for m in self.members.values() {
                self.m.set_score_team(m.id(), m.side());
            }
        }
    }

    /// The team a member's own game says they are on (picked in the lobby): the match follows it.
    pub fn set_team(&mut self, id: CharacterId, team: i32) {
        if self.mode.is_ffa() || !(0..i32::from(self.mode.teams)).contains(&team) {
            return;
        }
        let Some(m) = self.members.get_mut(&id).filter(|m| m.present && m.team != Some(team)) else { return };
        tracing::info!("crucible: {id:#x}'s game puts them on team {team} (was {:?})", m.team);
        m.team = Some(team);
        let fx = self.m.handle(MatchEvent::Join { player: id, team: Some(team) });
        self.apply(fx);
        self.publish_board();
    }

    /// A player left (its connection closed). A match in play may end by forfeit.
    pub fn leave(&mut self, id: CharacterId, now: Millis) {
        self.advance_clock(now);
        let Some(m) = self.members.get_mut(&id) else { return };
        if !m.present {
            return;
        }
        m.present = false;
        tracing::info!("crucible: {id:#x} left host {:#018x}", self.setup.host);
        if self.physics_host == Some(id) {
            self.physics_host = None;
        }
        if self.spark_runner.is_some_and(|r| r.0 == id) {
            self.spark_dropped();
        }
        if self.lifetime < 6 {
            let fx = self.m.handle(MatchEvent::Leave(id));
            self.apply(fx);
        }
    }

    /// The instance's physics host ([`crate::group`]'s election), as a member's character.
    pub fn set_physics_host(&mut self, id: Option<CharacterId>) {
        if self.physics_host != id {
            tracing::info!("⭐ crucible: host {:#018x} physics host {:?} -> {:?} (combat runs on that console; the server simulates none)", self.setup.host, self.physics_host, id);
            self.physics_host = id;
        }
    }

    /// One udt 18 from `reporter`'s connection, as name hashes.
    pub fn report(&mut self, reporter: CharacterId, names: &[u32], now: Millis) {
        self.report_kill(reporter, names, &[], now);
    }

    /// [`Self::report`], with what a kill's report says of it (`crate::state::kill_facts`).
    pub fn report_kill(&mut self, reporter: CharacterId, names: &[u32], of: &[u32], now: Millis) {
        self.heard(reporter, &Heard { names: names.to_vec(), of: of.to_vec(), ..Heard::default() }, now);
    }

    /// One udt 18 from `reporter`'s connection, with whom its body names.
    pub fn heard(&mut self, reporter: CharacterId, heard: &Heard, now: Millis) {
        self.advance_clock(now);
        if !self.members.contains_key(&reporter) {
            tracing::warn!("crucible: a report from {reporter:#x}, who is not in host {:#018x}; dropped", self.setup.host);
            return;
        }
        if let (Some(record), [who]) = (heard.record, &heard.players[..]) {
            if self.members.contains_key(who) {
                self.records.insert(*who, record);
            }
        }
        let about = self.about(reporter, heard);
        // Of a bot that plays in the reporter's game and is not in the match.
        let Some(&who) = about.first() else { return };
        if ["player_spawned", "player_spawned_initial"].iter().any(|n| heard.has(n)) {
            self.down.remove(&about[0]);
        }
        for r in classify(&heard.names) {
            match r {
                Report::Kill | Report::Suicide | Report::Betrayal => {
                    let named = heard.killer.filter(|_| r != Report::Suicide);
                    let Some(killer) = named.map_or(Some(reporter), |k| self.whose(k, reporter)) else { continue };
                    self.kills.push_back(PendingKill { killer, kind: r, of: heard.of.clone(), at: now });
                }
                Report::Died => self.deaths.push_back((reporter, now)),
                Report::Assist => self.assists.push_back((reporter, now)),
                Report::Revived => {
                    // Whoever stands again can die again at once.
                    self.told.remove(&who);
                    self.down.remove(&who);
                    // shortcut: a revive goes to the only living teammate, with two alive to nobody; read who it was from the
                    // reviver's own report if the bounty must count those. A round's spawn reports this too: only the dead count.
                    // A bot is put back on its feet by its own program.
                    if let Some(by) = self.m.only_living_mate(who).filter(|_| !self.is_bot(who)) {
                        *self.revives.entry(by).or_default() += 1;
                        self.deed(by, "revive");
                        if self.fireteam_of(by).contains(&who) {
                            self.fireteam_of(by).into_iter().for_each(|p| self.deed(p, "fireteam_revive"));
                        }
                    }
                    let fx = self.m.handle(MatchEvent::Revive(who));
                    self.apply(fx);
                }
                // The zone's own object says whose it is now: the team has its points from that.
                Report::ZoneCaptured if !self.zones.is_empty() => {
                    for p in &about {
                        self.m.credit("zone_captured", *p);
                    }
                }
                // The capture of a Relic's zone is a Relic's ([`Self::salvage_heard`]).
                Report::ZoneCaptured if self.plays_for("relic") => {}
                Report::ZoneCaptured => {
                    let team = self.members.get(&about[0]).and_then(|m| m.team);
                    let fx = self.m.handle(MatchEvent::Incident { name: "zone_captured".into(), player: Some(about[0]), team });
                    self.apply(fx);
                    for p in &about[1..] {
                        self.m.credit("zone_captured", *p);
                    }
                }
            }
        }
        for (_, incident) in ZONE_KILLS.iter().filter(|(name, _)| heard.has(name)) {
            for p in &about {
                self.m.credit(incident, *p);
            }
        }
        if self.lifetime == 3 {
            self.deeds(&about, heard);
        }
        if self.mode.is_race() && heard.has(pvp::RACE_LAP) {
            tracing::info!("⭐ crucible: host {:#018x}: a lap of {:#x}", self.setup.host, about[0]);
            let fx = self.m.handle(MatchEvent::Incident { name: pvp::RACE_LAP.into(), player: Some(about[0]), team: None });
            self.apply(fx);
        }
        // A Crest falls, is seen and is taken in the clients: this is all there is to do for one.
        if self.mode.objective.as_deref() == Some("crests") && heard.has(pvp_objectives::CREST_SECURED) {
            tracing::info!("⭐ crucible: host {:#018x}: {:#x} has a Crest of {:x?}, killed by {:x?}", self.setup.host, about[0], heard.victim, heard.killer);
            // One for who takes it and one for who made the kill, who may be the same.
            let killer = heard.killer.filter(|k| self.members.contains_key(k));
            for player in std::iter::once(about[0]).chain(killer) {
                let fx = self.m.handle(MatchEvent::Incident { name: "crest_collected".into(), player: Some(player), team: None });
                self.apply(fx);
            }
        }
        self.count(reporter, heard);
        self.pair();
        if self.lifetime == 3 && self.plays_for("relic") {
            self.salvage_heard(&about, heard);
        }
        if self.lifetime == 3 && self.plays_for("sparks") {
            self.rift_heard(&about, heard);
        }
        if self.lifetime == 3 {
            self.publish_board();
        }
    }

    /// What a report says that only a goal counts.
    fn deeds(&mut self, about: &[CharacterId], heard: &Heard) {
        for (_, deed) in DEEDS.iter().filter(|(name, _)| heard.has(name)) {
            about.iter().for_each(|p| self.deed(*p, deed));
        }
        if heard.orbs > 0 {
            about.iter().for_each(|p| self.deed(*p, &format!("orb:{}", heard.orbs)));
        }
        if incidents::ZONE_CAPTURED.iter().any(|z| heard.names.contains(z)) {
            let first = !std::mem::replace(&mut self.zone_taken, true) && heard.names.contains(&ZONE_B);
            for p in about {
                self.deed(*p, "zone_captured");
                if first {
                    self.deed(*p, "zone_b_first");
                }
            }
        }
        if heard.has("pvp_singularity_flag_capture") {
            self.runner = Some(about[0]);
        } else if SPARK_GONE.iter().any(|n| heard.has(n)) {
            self.runner = None;
        }
        // Whoever of the side takes it, the one who made the kill has the credit.
        if let Some(k) = heard.killer.filter(|_| heard.has(pvp_objectives::CREST_SECURED)) {
            self.deed(k, "crest");
        }
        if heard.names.contains(&CREST_DENIED) {
            self.deed(about[0], "crest_denied");
        }
    }

    /// A goal's word for `who`, in this match's playlist; a bot has no store.
    fn deed(&self, who: CharacterId, word: &str) {
        let Some(m) = self.members.get(&who).filter(|m| !m.character.identity.starts_with(BOT)) else { return };
        let Some(Ok(mut rewards)) = self.shared.rewards.as_ref().map(|r| r.lock()) else { return };
        if let Err(e) = rewards.medal(&m.character, word, self.playlist.hash) {
            tracing::warn!("crucible: {word} for {:?}: {e}", m.character);
        }
    }

    /// Every person here of `who`'s fireteam, and nobody for a player without another.
    fn fireteam_of(&self, who: CharacterId) -> Vec<CharacterId> {
        let Some(team) = self.members.get(&who).map(|m| m.fireteam).filter(|f| *f != 0) else { return Vec::new() };
        let all: Vec<_> = self.members.iter().filter(|(id, m)| m.present && m.fireteam == team && !self.is_bot(**id)).map(|(id, _)| *id).collect();
        if all.len() > 1 { all } else { Vec::new() }
    }

    /// Somebody died, says `reporter`'s game: whoever its body names, else the reporter. Told again within the window it is the same
    /// death, if nobody got them up in between. A kill of one's own side is a betrayal, and one that names no killer who plays here a misadventure.
    pub fn death(&mut self, reporter: CharacterId, heard: &Heard, now: Millis) {
        self.advance_clock(now);
        let here = |id: &CharacterId| self.members.contains_key(id);
        let Some(victim) = heard.victim.or(Some(reporter)).filter(here) else { return };
        let killer = heard.killer.filter(|k| *k != victim && here(k));
        let helped: Vec<_> = heard.assists.iter().copied().filter(here).map(|a| (a, now)).collect();
        self.deaths.retain(|d| d.0 != victim);
        if self.told.insert(victim, now).is_some_and(|at| now.saturating_sub(at) < self.shared.config.pair_window_ms) {
            return;
        }
        let Some(killer) = killer else { return self.heard(victim, heard, now) };
        tracing::info!("crucible: {victim:#x} was killed by {killer:#x}");
        self.count(victim, heard);
        let team = |id| self.members.get(&id).and_then(|m| m.team);
        let friendly = !self.mode.is_ffa() && team(killer) == team(victim);
        if !friendly && self.m.playing().is_some() {
            self.assists.extend(helped);
            for stat in crate::scoreboard_rows::made_with(&heard.names, &heard.of) {
                self.m.count(killer, stat);
            }
        }
        let kind = if friendly { Report::Betrayal } else { Report::Kill };
        self.defeated(PendingKill { killer, kind, of: heard.of.clone(), at: now }, victim);
        if self.lifetime == 3 {
            self.publish_board();
        }
    }

    /// What a bot tells of itself. A client tells of its kills and deaths too ([`Self::death`]), and only a client says who else had a
    /// part in them: so the bot's kill doesn't count, and its death does if no client tells of it.
    pub fn bot_report(&mut self, bot: CharacterId, names: &[u32], now: Millis) {
        let told = self.told.get(&bot).is_some_and(|at| now.saturating_sub(*at) < self.shared.config.pair_window_ms);
        let names: Vec<u32> = names.iter().copied().filter(|n| ![incidents::ANY_KILL, incidents::KILL].contains(n) && !(told && *n == incidents::PLAYER_DIED)).collect();
        if !names.is_empty() {
            self.report(bot, &names, now);
        }
    }

    fn is_bot(&self, who: CharacterId) -> bool {
        self.members.get(&who).is_some_and(|m| m.character.identity.starts_with(BOT))
    }

    /// Whose a report is that names `named`: theirs if they are here, nobody's if it is a bot that is not, else who sent it.
    fn whose(&self, named: CharacterId, reporter: CharacterId) -> Option<CharacterId> {
        if self.members.contains_key(&named) { Some(named) } else { (!d1_mp::identity::is_bot_key(named.to_be_bytes())).then_some(reporter) }
    }

    /// The members a report is about: whom its body names, else who sent it. Nobody, if it names only bots that are not here.
    fn about(&self, reporter: CharacterId, heard: &Heard) -> Vec<CharacterId> {
        let named: Vec<CharacterId> = heard.players.iter().copied().filter(|p| self.members.contains_key(p)).collect();
        let bots = !heard.players.is_empty() && heard.players.iter().all(|p| self.whose(*p, reporter).is_none());
        if named.is_empty() && !bots { vec![reporter] } else { named }
    }

    /// Count a report in the columns the mode's scoreboard has of its own, by the content's rules ([`pvp::Board`]).
    pub fn count(&mut self, reporter: CharacterId, heard: &Heard) {
        let mode = Arc::clone(&self.mode);
        let Some(board) = mode.board.as_ref().filter(|_| self.lifetime == 3) else { return };
        let about = self.about(reporter, heard);
        for c in board.counts.iter().filter(|c| heard.names.contains(&c.incident)) {
            let whose = match c.of {
                CountsFor::Player | CountsFor::Picker => about.clone(),
                CountsFor::Killer => heard.killer.into_iter().collect(),
                CountsFor::Victim => heard.victim.into_iter().collect(),
            };
            for p in whose.into_iter().filter(|p| self.members.contains_key(p)) {
                for _ in 0..if c.incident == pvp::fnv1("player_created_orb") { heard.orbs.max(1) } else { 1 } {
                    self.m.count(p, c.stat);
                }
            }
        }
    }

    /// The object of zone `zone`, one of `of`, says whose it is (`None`: nobody's). Taking one is the team's `zone_captured`.
    pub fn zone(&mut self, zone: usize, of: usize, owner: Option<i32>, now: Millis) {
        self.advance_clock(now);
        let was = self.zones.get(&zone).copied().flatten();
        // Every member's game reports the zones: one that is a moment behind does not take the change back.
        let late = self.zones_before.get(&zone).is_some_and(|(before, at)| *before == owner && now < at + ZONE_REPORTS_SETTLE_MS);
        if owner != was && late {
            return;
        }
        self.zones.insert(zone, owner);
        if owner == was {
            return;
        }
        self.zones_before.insert(zone, (was, now));
        tracing::info!("⭐ crucible: host {:#018x} zone {zone}: {was:?} -> {owner:?}", self.setup.host);
        match (owner, was) {
            (Some(t), _) => {
                self.zone_incident("zone_captured", t);
                if self.zones.len() == of && self.zones.values().all(|z| *z == owner) {
                    self.zone_incident("zones_all", t);
                }
            }
            // Only the other side takes a zone from one.
            (None, Some(t)) if self.mode.teams == 2 => self.zone_incident("zone_neutralized", 1 - t),
            _ => {}
        }
    }

    /// The match's map has the rows of what its mode plays for: `places` for a Relic, or one for a Spark. Without it nothing is put out.
    pub fn set_places(&mut self, places: usize) {
        self.places = places;
    }

    /// What the announcer says of the clock and of who leads, where a match is not in rounds. No client says these itself (Project Golden
    /// Age's reading of the game). In a free-for-all only a player some client
    /// has reported on can be named.
    fn lines_tick(&mut self) {
        const CALLS: [(Millis, &str); 4] =
            [(300, "pvp_five_minutes_remaining"), (60, "pvp_one_minute_remaining"), (30, "pvp_thirty_seconds_remaining"), (10, "pvp_ten_seconds_remaining")];
        if self.lifetime != 3 || self.mode.rounds.is_some() {
            return;
        }
        if let Some(end) = self.ends_at() {
            let behind = CALLS.iter().filter(|(s, _)| self.now + s * 1000 >= end).count();
            if behind > self.clock_calls {
                self.clock_calls = behind;
                // A match no longer than a call's time does not begin with it.
                if self.playing_since.is_some_and(|t| self.now > t + 5_000) {
                    self.say(Said::Plain(CALLS[behind - 1].1));
                }
            }
        }
        let near = self.mode.delays.get("imminent_within").copied().unwrap_or(0.0);
        let goal = self.mode.goal().map_or(0.0, f64::from);
        let imminent = |score: f64| near > 0.0 && score + near >= goal && score < goal;
        if self.mode.is_ffa() {
            let mut scores: Vec<(f64, CharacterId)> = self.members.values().map(|m| (self.m.scoreboard.player_stat(m.id(), pvp::score_hash()), m.id())).collect();
            scores.sort_by(|a, b| b.0.total_cmp(&a.0));
            let [(score, who), (second, _), ..] = scores[..] else { return };
            let Some(record) = self.records.get(&who).copied().filter(|_| score > second) else { return };
            if self.first.replace(who) != Some(who) {
                self.say(Said::Player("pvp_ffa_gained_the_lead", record));
            }
            if imminent(score) && !std::mem::replace(&mut self.imminent, true) {
                self.say(Said::Player("pvp_victory_imminent_ffa", record));
            }
            return;
        }
        let mut scores: Vec<(f64, i32)> = (0..i32::from(self.mode.teams)).map(|t| (self.m.scoreboard.team_score(t), t)).collect();
        scores.sort_by(|a, b| b.0.total_cmp(&a.0));
        let [(first, side), (second, _), ..] = scores[..] else { return };
        if first <= second {
            return;
        }
        if self.led != Some(side) {
            // Both lines are about the side that leads now: each client says the one that is true for its player.
            self.say(Said::Side("pvp_team_gained_the_lead", side));
            if self.led.replace(side).is_some() {
                self.say(Said::Side("pvp_team_lost_the_lead", side));
            }
        }
        if imminent(first) && !std::mem::replace(&mut self.imminent, true) {
            self.say(Said::Side("pvp_victory_imminent", side));
        }
    }

    /// What is out on the map now.
    pub fn shown(&self) -> Shown {
        self.shown
    }

    fn plays_for(&self, what: &str) -> bool {
        self.mode.objective.as_deref() == Some(what)
    }

    /// `wait` of the mode record's, in our clock.
    fn delay(&self, wait: &str) -> Millis {
        (self.mode.delays.get(wait).copied().unwrap_or(0.0).max(0.0) * 1000.0) as Millis
    }

    /// Put out `stage`; what was out before is gone. A new thing has a new turn.
    fn show(&mut self, stage: Stage, result: u8, due: Option<Millis>) {
        let turn = self.shown.turn + u32::from(matches!(stage, Stage::Relic { .. } | Stage::SparkComing { .. }));
        self.shown = Shown { turn, stage, result };
        self.due = due;
        tracing::info!("⭐ crucible: host {:#018x} turn {turn}: {stage:?}{}", self.setup.host, match result { 1 => ", the last one was done", 2 => ", the last one was lost", _ => "" });
        self.published.push(Publish::Show(self.shown));
    }

    fn say(&mut self, said: Said) {
        if self.shared.config.announce {
            self.published.push(Publish::Say(said));
        }
    }

    /// An incident of `team`'s that `players` made: their side has its points once, each of them their own.
    fn side_incident(&mut self, name: &str, players: &[CharacterId], team: i32) {
        let fx = self.m.handle(MatchEvent::Incident { name: name.into(), player: players.first().copied(), team: Some(team) });
        self.apply(fx);
        for p in players.iter().skip(1) {
            self.m.credit(name, *p);
        }
    }

    /// When the host gives up on something its record has the longest time of, `longest`.
    fn given_up(&self, longest: &str) -> Millis {
        match self.delay(longest) {
            0 => Millis::MAX,
            ms => self.now + ms * pvp_objectives::GIVEN_UP_AFTER,
        }
    }

    /// Salvage by the clock: the first Relic, the next one, and the end of a probe that is over.
    fn salvage_tick(&mut self) {
        let Some(since) = self.playing_since.filter(|_| self.lifetime == 3 && self.places > 0 && self.plays_for("relic")) else { return };
        let due = *self.due.get_or_insert(since + self.delay("relic_first"));
        if self.now < due {
            return;
        }
        match self.shown.stage {
            Stage::Nothing => {
                // ⚠ OURS: the content does not say which Relic is next. Any but the last one, the same for a match however often it is asked.
                let last = self.last_place;
                let turn = u64::from(self.shown.turn) + 1;
                let n = (self.setup.host ^ self.serial).wrapping_add(turn).wrapping_mul(0x9E37_79B9_7F4A_7C15) >> 32;
                let others: Vec<usize> = (0..self.places).filter(|p| Some(*p) != last || self.places == 1).collect();
                let place = others[(n % others.len() as u64) as usize];
                self.last_place = Some(place);
                self.show(Stage::Relic { place }, 0, Some(Millis::MAX));
            }
            Stage::Over { .. } => {
                let due = self.now + self.delay("relic_next").saturating_sub(pvp_objectives::PROBE_LINGERS_MS);
                self.show(Stage::Nothing, self.shown.result, Some(due));
            }
            Stage::Probe { place, .. } => {
                tracing::warn!("crucible: host {:#018x}: nobody has said how the probe ended; it is nobody's", self.setup.host);
                self.show(Stage::Over { place }, 2, Some(self.now + pvp_objectives::PROBE_LINGERS_MS));
            }
            _ => {}
        }
    }

    /// Rift by the clock: a Spark's coming shows some time before it can be taken.
    fn rift_tick(&mut self) {
        let Some(since) = self.playing_since.filter(|_| self.lifetime == 3 && self.places > 0 && self.plays_for("sparks")) else { return };
        if self.due.is_none() {
            self.next_spark(since, "spark_first", "spark_first_shows");
        }
        if let Some(r) = self.spark_runner.as_mut().filter(|_| matches!(self.shown.stage, Stage::Runner { .. })) {
            r.2 = self.now;
        }
        if self.due.is_none_or(|due| self.now < due) {
            return;
        }
        match self.shown.stage {
            Stage::Nothing => {
                let (at, now) = (self.spark_at, self.now);
                self.show(Stage::SparkComing { at, wait: at.saturating_sub(now) }, 0, Some(at));
            }
            Stage::SparkComing { .. } => {
                self.show(Stage::Spark, 0, Some(Millis::MAX));
                self.say(Said::Plain("pvp_singularity_flag_available"));
            }
            Stage::Runner { who, .. } => {
                tracing::warn!("crucible: host {:#018x}: nobody has said what became of {who:#x}'s Spark; the next one comes", self.setup.host);
                self.spark_dropped();
            }
            _ => {}
        }
    }

    /// The next Spark comes by these two waits of the mode record's, from `since` on: when it can be taken and when its coming shows.
    fn next_spark(&mut self, since: Millis, comes: &str, shows: &str) {
        self.spark_at = since + self.delay(comes);
        self.due = Some((since + self.delay(shows)).min(self.spark_at));
    }

    /// The runner has lost the Spark, or its time was up: the next one is on its way.
    fn spark_dropped(&mut self) {
        if matches!(self.shown.stage, Stage::Runner { .. }) {
            self.next_spark(self.now, "spark_dropped", "spark_dropped_shows");
            self.show(Stage::Nothing, 2, self.due);
        }
    }

    /// What the clients say of a Spark and its runner.
    fn rift_heard(&mut self, about: &[CharacterId], heard: &Heard) {
        let who = about[0];
        let Some(side) = self.members.get(&who).and_then(|m| m.team) else { return };
        if heard.names.contains(&pvp_objectives::SPARK_TAKEN) && matches!(self.shown.stage, Stage::Spark | Stage::SparkComing { .. }) {
            self.spark_runner = Some((who, side, self.now));
            self.show(Stage::Runner { who, side }, 0, Some(self.given_up("runner_longest")));
            self.m.credit("spark_taken", who);
        }
        // The Rift they reach ignites by itself, and takes the Spark from them: what is said of that second is no drop.
        if heard.has("pvp_singularity_flag_in_zone") {
            let running = matches!(self.shown.stage, Stage::Runner { .. } | Stage::Spark);
            let just_now = self.shown.result == 2 && self.spark_runner.is_some_and(|r| r.0 == who && self.now <= r.2 + pvp_objectives::SCORED_AFTER_DROP_MS);
            if running || just_now {
                tracing::info!("⭐ crucible: host {:#018x}: {who:#x} ignites the Rift for side {side}", self.setup.host);
                self.spark_runner = None;
                self.next_spark(self.now, "spark_scored", "spark_scored_shows");
                self.show(Stage::Nothing, 1, self.due);
                let capture = "pvp_singularity_flag_capture";
                if let Some(record) = heard.record {
                    self.say(Said::Player(capture, record));
                }
                self.count(who, &Heard { names: vec![pvp::fnv1(capture)], players: vec![who], ..Heard::default() });
                self.side_incident("spark_scored", &[who], side);
            }
        } else if heard.has("pvp_singularity_flag_drop") {
            self.spark_dropped();
        }
    }

    /// A kill in a Rift: the runner's death is worth more, and so is what they do before it. Whoever has the Spark loses it with their life.
    fn runner_in_kill(&mut self, killer: Option<CharacterId>, victim: CharacterId) {
        let Some((who, _, seen)) = self.spark_runner else { return };
        let running = matches!(self.shown.stage, Stage::Runner { .. });
        if killer == Some(who) && running {
            self.m.credit("runner_kill", who);
        }
        if victim == who && (running || self.now <= seen + pvp_objectives::SCORED_AFTER_DROP_MS) {
            if let Some(killer) = killer {
                self.m.credit("runner_killed", killer);
            }
            self.spark_dropped();
        }
    }

    /// A side has taken the Relic that is out: its probe is put to work. `by`: who took it, as far as it is known.
    fn relic_taken(&mut self, side: i32, by: &[CharacterId]) {
        let Stage::Relic { place } = self.shown.stage else { return };
        self.show(Stage::Probe { place, side }, 0, Some(self.given_up("probe_longest")));
        self.side_incident("relic_captured", by, side);
    }

    /// What the clients say of a Relic and its probe.
    fn salvage_heard(&mut self, about: &[CharacterId], heard: &Heard) {
        let side = |s: &Self, p: CharacterId| s.members.get(&p).and_then(|m| m.team);
        if heard.has("pvp_salvage_zone_captured") {
            if let Some(team) = side(self, about[0]) {
                self.relic_taken(team, about);
            }
        }
        for (name, incident) in [("pvp_salvage_probe_defense_kill", "probe_defense_kill"), ("pvp_salvage_probe_offense_kill", "probe_offense_kill")] {
            if heard.has(name) {
                self.m.credit(incident, about[0]);
            }
        }
        let Stage::Probe { place, side: owner } = self.shown.stage else { return };
        if heard.has("pvp_salvage_probe_canceled") {
            // Only the other side can: the one who did it is named, else it is any of them.
            let by = about.first().copied().filter(|p| side(self, *p).is_some_and(|t| t != owner));
            let team = by.and_then(|p| side(self, p)).unwrap_or(1 - owner);
            self.show(Stage::Over { place }, 2, Some(self.now + pvp_objectives::PROBE_LINGERS_MS));
            self.side_incident("probe_canceled", by.as_slice(), team);
        } else if heard.has("pvp_salvage_probe_complete") {
            self.show(Stage::Over { place }, 1, Some(self.now + pvp_objectives::PROBE_LINGERS_MS));
            self.say(Said::Side("pvp_salvage_probe_success", owner));
            self.side_incident("relic_salvaged", &[], owner);
        }
    }

    /// The object of a Relic's zone says whose it is: for a report of its capture that did not come. The same word again is the last
    /// Relic's.
    pub fn relic_zone(&mut self, owner: Option<i32>, now: Millis) {
        self.advance_clock(now);
        if let Some(team) = owner.filter(|_| owner != self.relic_owner) {
            self.relic_taken(team, &[]);
        }
        self.relic_owner = owner;
    }

    fn zone_incident(&mut self, name: &str, team: i32) {
        let fx = self.m.handle(MatchEvent::Incident { name: name.into(), player: None, team: Some(team) });
        self.apply(fx);
    }

    /// `zone_held` for every zone a side has, as often as the mode counts it ([`pvp::RecordRules::zone_interval_s`]).
    fn hold_zones(&mut self) {
        let every = Millis::from(self.mode.zone_interval_s) * 1000;
        let Some(since) = self.playing_since.filter(|_| every > 0) else { return };
        while self.lifetime == 3 && self.now >= self.held_at.max(since) + every {
            self.held_at = self.held_at.max(since) + every;
            for team in self.zones.values().flatten().copied().collect::<Vec<_>>() {
                self.zone_incident("zone_held", team);
            }
        }
    }

    /// A death ends the run of kills of the victim's team and fireteam, and the run with the Spark; a bot's only the last.
    fn streak_ends(&mut self, victim: CharacterId) {
        self.down.insert(victim);
        self.runner = self.runner.filter(|r| *r != victim);
        if self.is_bot(victim) {
            return;
        }
        if let Some(m) = self.members.get(&victim) {
            self.fireteam_runs.remove(&m.fireteam);
        }
        if let Some(t) = self.members.get(&victim).and_then(|m| m.team) {
            self.runs.entry(t).or_default().kills = 0;
        }
    }

    /// Pair pending kills with pending deaths.
    fn pair(&mut self) {
        let team = |s: &Self, id: CharacterId| s.members.get(&id).and_then(|m| m.team);
        let mut i = 0;
        while i < self.deaths.len() {
            let (victim, _) = self.deaths[i];
            let found = self.kills.iter().position(|k| match k.kind {
                Report::Suicide => k.killer == victim,
                Report::Betrayal => k.killer != victim && team(self, k.killer) == team(self, victim),
                _ => k.killer != victim && (self.mode.is_ffa() || team(self, k.killer) != team(self, victim)),
            });
            match found {
                Some(k) => {
                    let k = self.kills.remove(k).expect("found");
                    self.deaths.remove(i);
                    self.defeated(k, victim);
                }
                None => i += 1,
            }
        }
    }

    /// `victim` died of this kill; it is the killer's if it was an enemy's.
    fn defeated(&mut self, k: PendingKill, victim: CharacterId) {
        let killer = (k.kind == Report::Kill).then_some(k.killer);
        let kinds = kinds_of(&k.of);
        if let Some(killer) = killer {
            self.pay_kill(killer, Some(victim), k.of);
        }
        self.lives.insert(victim, Life { by: killer, ..Life::default() });
        self.streak_ends(victim);
        self.kill(killer, victim);
        self.kind_points(killer, kinds);
    }

    /// Whose waiting assists are for `killer`'s defeat of `victim`.
    fn assists_of(&self, killer: CharacterId, victim: CharacterId) -> Vec<CharacterId> {
        let team = |id: CharacterId| self.members.get(&id).and_then(|m| m.team);
        self.assists.iter().map(|a| a.0).filter(|a| *a != killer && *a != victim && (self.mode.is_ffa() || team(*a) == team(killer))).collect()
    }

    fn kill(&mut self, killer: Option<CharacterId>, victim: CharacterId) {
        let assists: Vec<CharacterId> = match killer {
            Some(k) => {
                let mine = self.assists_of(k, victim);
                self.assists.retain(|a| !mine.contains(&a.0));
                mine
            }
            None => Vec::new(),
        };
        self.runner_in_kill(killer, victim);
        let fx = self.m.handle(MatchEvent::Kill { killer, victim, assists });
        self.apply(fx);
        self.zone_kill(killer);
    }

    /// A Guardian defeated in the match, for the killer's XP and bounties; a bot has no store.
    fn pay_kill(&mut self, killer: CharacterId, victim: Option<CharacterId>, mut of: Vec<u32>) {
        let helpers = victim.map_or_else(Vec::new, |v| self.assists_of(killer, v));
        let fireteam = self.fireteam_of(killer);
        let words = crate::reward_forward::kill_words(&of);
        let has = |w: &str| words.contains(&w);
        let held = |t: i32| self.zones.values().filter(|z| **z == Some(t)).count();
        let Some(m) = self.members.get(&killer).filter(|_| self.m.playing().is_some()) else { return };
        let mates: Vec<CharacterId> = self.members.values().filter(|o| o.present && m.team.is_some() && o.team == m.team && o.id() != killer).map(Member::id).collect();
        self.down.remove(&killer);
        if self.is_bot(killer) {
            self.first_blood = true;
            return; // what it does is no goal's of its team
        }
        // (`primary` and the like are words of a kill too)
        let sixth = WEAPON_TYPES.iter().filter(|t| has(t)).fold(false, |sixth, t| {
            let n = self.with_type.entry((killer, *t)).or_default();
            *n += 1;
            sixth || *n == 6
        });
        let fireteam_fifth = !fireteam.is_empty() && {
            let run = self.fireteam_runs.entry(m.fireteam).or_default();
            *run += 1;
            *run % 5 == 0
        };
        if let Some(t) = m.team {
            let run = self.runs.entry(t).or_default();
            run.all.team_kills += 1;
            run.kills += 1;
            run.all.streaks += u32::from(run.kills % 3 == 0);
        }
        let life = self.lives.entry(killer).or_default();
        life.kills += 1;
        life.precision += u32::from(has("precision"));
        life.heavy += u32::from(has("heavy"));
        if has("super") || SUPERS.iter().any(|s| has(s)) {
            life.supers = if life.supers > 0 && self.now.saturating_sub(life.super_at) <= SUPER_MS { life.supers + 1 } else { 1 };
            life.super_at = self.now;
        }
        let super_multi = life.supers == 2 && life.super_at == self.now;
        life.rapid = if life.rapid > 0 && self.now.saturating_sub(life.last) <= RAPID_MS { life.rapid + 1 } else { 1 };
        life.last = self.now;
        let payback = victim.is_some() && life.by == victim;
        if payback {
            life.by = None;
        }
        use kill_facts::*;
        let leading = m.team.is_some() && !self.mode.is_ffa() && self.m.scoreboard.leading_team().map(|t| t.0) == m.team;
        for (is, fact) in [
            (!std::mem::replace(&mut self.first_blood, true), FIRST_BLOOD),
            (payback, PAYBACK),
            (leading, LEADING),
            (life.rapid == 3, THIRD_RAPID),
            (life.kills == 2, SECOND_IN_LIFE),
            (!helpers.is_empty(), ASSISTED),
            (life.kills == 5, FIFTH_IN_LIFE),
            (life.precision == 3 && has("precision"), THIRD_PRECISION_IN_LIFE),
            (life.heavy == 2 && has("heavy"), SECOND_HEAVY_IN_LIFE),
            (mates.len() > 1 && mates.iter().all(|p| !self.down.contains(p)), MATES_ALIVE),
            (m.team.is_some_and(|t| held(t) > 1), ADVANTAGE),
            (victim.is_some() && self.runner == victim, RUNNER_STOPPED),
            (self.runner.is_some_and(|r| r == killer || mates.contains(&r)), WITH_RUNNER),
            (super_multi, SUPER_MULTI),
            (sixth, SIXTH_WITH_TYPE),
            (helpers.iter().any(|h| fireteam.contains(h)), FIRETEAM_ASSISTED),
            (fireteam_fifth, FIRETEAM_FIFTH),
        ] {
            if is {
                of.push(fact);
            }
        }
        self.share_kill(killer, &of);
        let Some(m) = self.members.get(&killer) else { return };
        let Some(rewards) = self.shared.rewards.as_ref() else { return };
        if let Ok(mut rewards) = rewards.lock() {
            if let Err(e) = rewards.guardian_defeated(&m.character, self.playlist.hash, &of) {
                tracing::warn!("a Guardian's defeat for {:?}: {e}", m.character);
            }
        }
    }

    /// Goals a fireteam, or in Doubles a team, has together: each of it has the kill, with what is known of it behind the word.
    fn share_kill(&self, killer: CharacterId, of: &[u32]) {
        let of = of.iter().map(u32::to_string).collect::<Vec<_>>().join(",");
        for p in self.fireteam_of(killer) {
            self.deed(p, &format!("fireteam_kill:{of}"));
        }
        if self.mode.teams > 1 && self.mode.team_size == 2 {
            let team = self.members.get(&killer).and_then(|m| m.team);
            for m in self.members.values().filter(|m| m.present && team.is_some() && m.team == team) {
                self.deed(m.id(), &format!("team_kill:{of}"));
            }
        }
    }

    /// Control: a kill is worth more with each zone the killer's side holds.
    fn zone_kill(&mut self, killer: Option<CharacterId>) {
        let Some((id, team)) = killer.and_then(|k| Some((k, self.members.get(&k)?.team?))) else { return };
        let held = self.zones.values().filter(|z| **z == Some(team)).count();
        if let Some(name) = held.checked_sub(1).and_then(|n| crate::pvp::ZONE_KILLS.get(n)) {
            let fx = self.m.handle(MatchEvent::Incident { name: (*name).into(), player: Some(id), team: None });
            self.apply(fx);
        }
    }

    /// What the kinds of a kill bring on top ([`pvp::KILL_KINDS`]).
    fn kind_points(&mut self, killer: Option<CharacterId>, kinds: Vec<&'static str>) {
        for name in kinds.into_iter().filter(|_| killer.is_some()) {
            let fx = self.m.handle(MatchEvent::Incident { name: name.into(), player: killer, team: None });
            self.apply(fx);
        }
    }

    /// Unpaired reports past the window: a kill nobody died for still scores the kill; a death
    /// nobody claimed is a death with no killer.
    fn flush(&mut self, now: Millis) {
        let window = self.shared.config.pair_window_ms;
        while self.kills.front().is_some_and(|k| now.saturating_sub(k.at) >= window) {
            let Some(k) = self.kills.pop_front() else { break };
            if k.kind == Report::Kill {
                let fx = self.m.handle(MatchEvent::Incident { name: "player_kill".into(), player: Some(k.killer), team: None });
                self.apply(fx);
                self.zone_kill(Some(k.killer));
                self.kind_points(Some(k.killer), kinds_of(&k.of));
                self.pay_kill(k.killer, None, k.of);
            }
        }
        while let Some((victim, _)) = self.deaths.front().copied().filter(|d| now.saturating_sub(d.1) >= window) {
            self.deaths.pop_front();
            self.streak_ends(victim);
            self.runner_in_kill(None, victim);
            let fx = self.m.handle(MatchEvent::Kill { killer: None, victim, assists: Vec::new() });
            self.apply(fx);
        }
        self.assists.retain(|a| now.saturating_sub(a.1) < window);
    }

    fn advance_clock(&mut self, now: Millis) {
        self.now = self.now.max(now);
    }

    /// The clock: pairing, the match's own timers, and the end's phases.
    pub fn tick(&mut self, now: Millis) {
        self.fill_lobby(now);
        self.advance_clock(now);
        let now = self.now;
        self.flush(now);
        self.hold_zones();
        self.hold();
        self.restart_due();
        self.salvage_tick();
        self.rift_tick();
        let fx = self.m.handle(MatchEvent::Tick(now));
        self.apply(fx);
        let goals = self.goals();
        if goals != self.goals_told {
            tracing::info!("crucible: host {:#018x} goals {goals:?}", self.setup.host);
            self.goals_told = goals;
        }
        let wins = (0..i32::from(self.mode.teams)).map(|t| self.m.round_wins(t)).max().unwrap_or(0);
        if let Some(f) = self.field.as_mut() {
            f.tick(now, self.m.phase(), wins);
            self.published.extend(f.take_said().into_iter().map(|name| Publish::Say(Said::Plain(name))));
        }
        self.lines_tick();
        if let (Some(at), 6) = (self.results_at, self.lifetime) {
            if now >= at + self.shared.config.postgame_ms {
                self.set_lifetime(7);
                self.postgame_at = Some(now);
            }
        }
        if let (Some(at), 7) = (self.postgame_at, self.lifetime) {
            if now >= at + self.shared.config.rematch_ms {
                self.set_lifetime(8);
            }
        }
    }

    fn apply(&mut self, fx: Vec<MatchEffect>) {
        let mut board = false;
        for e in fx {
            match e {
                MatchEffect::Phase(p) => match p {
                    MatchPhase::Lobby => self.set_lifetime(1),
                    MatchPhase::Countdown { .. } => self.set_lifetime(if self.shared.config.countdown_lifetime { 2 } else { 1 }),
                    MatchPhase::Playing { .. } | MatchPhase::RoundOver { .. } | MatchPhase::SuddenDeath { .. } => {
                        if board {
                            self.publish_board();
                            board = false;
                        }
                        match p {
                            MatchPhase::Playing { round, .. } if self.mode.rounds.is_some() => self.round_begins(round),
                            MatchPhase::RoundOver { .. } => {
                                self.wipe_at = self.mode.rounds.as_ref().map(|r| self.now + r.wipe_ms());
                            }
                            MatchPhase::SuddenDeath { round } if self.mode.rounds.is_some() => {
                                tracing::info!("⭐ crucible: host {:#018x} round {round}: its time is over, the zone decides", self.setup.host);
                                self.zones_before.clear();
                                self.zones.clear(); // what it said before it was open does not count
                                self.published.push(Publish::Tiebreaker);
                                for (index, _) in [incidents::OVERTIME, incidents::CAPTURE_THE_ZONE] {
                                    self.published.push(Publish::Incident { index, team: None });
                                }
                            }
                            _ => {}
                        }
                        self.set_lifetime(3)
                    }
                    MatchPhase::Ended => {}
                },
                MatchEffect::Scoreboard(_) => board = true,
                MatchEffect::RoundWon { round, team } => self.round_ends(round, team),
                MatchEffect::RaceWon => self.published.push(Publish::Clock),
                MatchEffect::Mercy => {
                    tracing::info!("⭐ crucible: host {:#018x}: the mercy rule is active", self.setup.host);
                    self.published.push(Publish::Clock);
                    self.published.push(Publish::Incident { index: incidents::MERCY_RULE.0, team: None });
                }
                MatchEffect::Ended(r) => {
                    // The final board goes out before the results: 0xAB9B80 reads the UI store at 6.
                    self.publish_board();
                    board = false;
                    self.finish(&r);
                }
            }
        }
        if board {
            self.publish_board();
        }
    }

    /// The results: lifetime 6, and each present player's grant, once.
    fn finish(&mut self, r: &MatchResult) {
        if self.results_at.is_some() {
            return;
        }
        tracing::info!(
            "⭐ crucible: host {:#018x} ends: winner {:?}, scores {:?}, rounds {:?}{}",
            self.setup.host, r.winning_team, r.team_scores, r.round_wins, if r.mercy { ", mercy" } else { "" }
        );
        self.results_at = Some(self.now);
        if let Some(t) = r.winning_team.filter(|_| !self.mode.is_ffa()) {
            self.say(Said::Side("pvp_game_over", t));
        }
        self.set_lifetime(6);
        self.grant(r);
    }

    fn grant(&mut self, r: &MatchResult) {
        let data = Arc::clone(&self.shared.data);
        let faction = if self.playlist.flavours.iter().any(|f| f == "iron_banner") || data.iron_banner.playlists.contains(&self.playlist.hash) {
            Faction::IronBanner
        } else {
            Faction::Crucible
        };
        let trials = self.playlist.flavours.iter().any(|f| f == "trials") || data.trials.playlists.contains(&self.playlist.hash);
        // A match that had server bots in it counts towards no Passage (#2497): they would make a flawless card easy.
        let bots = self.members.values().any(|m| m.character.identity.starts_with(BOT));
        // A bot has no store to pay into.
        let present: Vec<Member> = self.members.values().filter(|m| m.present && !m.character.identity.starts_with(BOT)).cloned().collect();
        for m in &present {
            let id = m.id();
            let pr = pvp::rewards_for(r, id, &self.playlist, &data.rewards);
            let rep = pr.reputation.get(faction.name()).copied().unwrap_or(0).max(0);
            let standing = r.standings.iter().find(|s| s.player == id);
            // the standings of the player and the rest of the fireteam
            let own = |which: &dyn Fn(&pvp::Standing) -> bool| -> Vec<&pvp::Standing> {
                let mates = self.fireteam_of(id);
                r.standings.iter().filter(|s| (s.player == id || mates.contains(&s.player)) && which(s)).collect()
            };
            let count = |of: fn(&pvp::Standing) -> f64| standing.map_or(0, |s| of(s).max(0.0) as u32);
            let card = (trials && !bots).then(|| self.shared.trials.lock().map(|mut t| t.record(id, pr.won, &data.trials)).ok()).flatten();
            let o = CrucibleOutcome {
                playlist: self.playlist.hash,
                won: pr.won,
                mercy: r.mercy,
                place: u8::try_from(standing.map_or(0, |s| s.place)).unwrap_or(u8::MAX),
                team_place: standing.map_or(0, |s| {
                    let own: Vec<u32> = r.standings.iter().filter(|o| o.team == s.team || self.mode.is_ffa()).map(|o| o.place).collect();
                    if own.len() < 4 { 0 } else { 1 + own.iter().filter(|p| **p < s.place).count() as u8 }
                }),
                fireteam: m.fireteam != 0 && present.iter().any(|o| o.id() != id && o.fireteam == m.fireteam),
                fireteam_place: u8::try_from(own(&|_| true).iter().map(|s| s.place).min().unwrap_or(0)).unwrap_or(u8::MAX),
                podium: {
                    let first = own(&|s| r.standings.iter().filter(|o| o.team == s.team && o.place < s.place).count() < 3);
                    if first.iter().any(|s| s.player == id) { first.len() as u8 } else { 0 }
                },
                score: count(|s| s.score),
                kills: count(|s| s.kills),
                deaths: count(|s| s.deaths),
                primary: self.with_type.get(&(id, "primary")).copied().unwrap_or(0),
                assists: count(|s| s.assists),
                rounds: standing.and_then(|s| r.round_wins.get(&s.team?).copied()).unwrap_or(0),
                faction,
                reputation: u32::try_from(rep).unwrap_or(0),
                level_advantages: self.playlist.level_advantages,
                trials: card,
                tally: self.mode.rounds.as_ref().map(|_| Tally {
                    revives: self.revives.get(&id).copied().unwrap_or(0),
                    ..m.team.and_then(|t| self.runs.get(&t)).map(|r| r.all).unwrap_or_default()
                }),
            };
            self.grants.push((id, o));
        }
        let Some(rewards) = self.shared.rewards.clone() else {
            tracing::info!("crucible: host {:#018x}: {} outcome(s), no rewards service; nothing granted", self.setup.host, self.grants.len());
            return;
        };
        let Ok(mut rw) = rewards.lock() else {
            tracing::warn!("crucible: the rewards service lock is poisoned");
            return;
        };
        for (m, (_, o)) in present.iter().zip(self.grants.iter()) {
            if let Err(e) = rw.grant_activity_rewards(&m.character, self.playlist.hash, &ActivityOutcome::Crucible(*o)) {
                tracing::warn!("crucible: rewards for {:?}: {e}", m.character);
            }
        }
        tracing::info!("⭐ crucible: host {:#018x}: granted {} player(s)", self.setup.host, self.grants.len());
    }
}

/// ⭐ Every Crucible instance in the process, by activity host id.
pub struct MatchRegistry {
    shared: Arc<Shared>,
    matches: HashMap<u64, MatchDriver>,
    formed: HashMap<u64, MatchSetup>,
}

pub type SharedRegistry = Arc<Mutex<MatchRegistry>>;

impl MatchRegistry {
    pub fn new(shared: Arc<Shared>) -> Self {
        Self { shared, matches: HashMap::new(), formed: HashMap::new() }
    }

    pub fn shared(shared: Arc<Shared>) -> SharedRegistry {
        Arc::new(Mutex::new(Self::new(shared)))
    }

    pub fn config(&self) -> &Shared {
        &self.shared
    }

    /// Stream H formed a match: its instance (`match_id`, the host id) plays this.
    pub fn formed(&mut self, setup: MatchSetup) {
        tracing::info!("crucible: match formed for host {:#018x}: playlist {:#010x} on {:#010x}", setup.host, setup.playlist, setup.map);
        self.formed.insert(setup.host, setup);
    }

    pub fn get(&self, host: u64) -> Option<&MatchDriver> {
        self.matches.get(&host)
    }

    pub fn get_mut(&mut self, host: u64) -> Option<&mut MatchDriver> {
        self.matches.get_mut(&host)
    }

    /// `member` joined `host`, an instance of Crucible map `map`. The first join starts the match:
    /// from the formed match if one names the host, else `playlist` (the launch's). A join after a
    /// finished match (8) starts the next one on the same host (a rematch).
    pub fn join(&mut self, host: u64, map: u32, playlist: Option<u32>, member: Member, now: Millis) -> Result<(), String> {
        self.join_as(host, map, playlist, &Launched::default(), member, false, now)
    }

    /// [`Self::join`]; `private` when the launch is a Private Match, which starts with whoever is
    /// in it. Teams are the lobby's own, as each game reports them ([`MatchDriver::set_team`]).
    /// `launched`: what the launch says beside the playlist ([`CrucibleData::rules`]).
    #[allow(clippy::too_many_arguments)]
    pub fn join_as(&mut self, host: u64, map: u32, playlist: Option<u32>, launched: &Launched, member: Member, private: bool, now: Millis) -> Result<(), String> {
        if self.matches.get(&host).is_some_and(|d| d.over()) {
            self.matches.remove(&host);
        }
        if !self.matches.contains_key(&host) {
            let setup = match self.formed.get(&host) {
                Some(s) => s.clone(),
                None => MatchSetup {
                    host,
                    map,
                    playlist: playlist.ok_or_else(|| format!("host {host:#018x}: no formed match and no playlist for map {map:#010x}"))?,
                    expected_players: private.then_some(1),
                    fireteams: Vec::new(),
                },
            };
            let fill = ["D1_AH_SHARED_INSTANCES", "D1_PVP_BOT_FILL"].iter()
                .all(|key| std::env::var(key).as_deref() == Ok("1"));
            let d = MatchDriver::configured(setup, launched, Arc::clone(&self.shared), now, fill)?;
            self.matches.insert(host, d);
        }
        self.matches.get_mut(&host).expect("just made").join(member, now);
        Ok(())
    }

    /// See [`MatchDriver::heard`].
    pub fn heard(&mut self, host: u64, reporter: CharacterId, heard: &Heard, now: Millis) {
        if let Some(d) = self.matches.get_mut(&host) {
            d.heard(reporter, heard, now);
        }
    }

    /// A seat (membership slot, below `seats`) in `host`'s match for a player no console sent, who comes without one: the one they
    /// have, else the last that is free. The first ones stay for consoles, whose slots count from 0.
    pub fn seat_for(&self, host: u64, who: CharacterId, seats: usize) -> Option<usize> {
        let d = self.matches.get(&host)?;
        d.member(who).and_then(|m| m.slot).or_else(|| {
            (0..seats).rev().find(|s| !d.members().any(|m| m.present && m.slot.unwrap_or(0) == *s))
        })
    }

    /// See [`MatchDriver::death`].
    pub fn death(&mut self, host: u64, reporter: CharacterId, heard: &Heard, now: Millis) {
        if let Some(d) = self.matches.get_mut(&host) {
            d.death(reporter, heard, now);
        }
    }

    /// See [`MatchDriver::bot_report`].
    pub fn bot_report(&mut self, host: u64, bot: CharacterId, names: &[u32], now: Millis) {
        if let Some(d) = self.matches.get_mut(&host) {
            d.bot_report(bot, names, now);
        }
    }

    /// See [`MatchDriver::zone`].
    pub fn zone(&mut self, host: u64, zone: usize, of: usize, owner: Option<i32>, now: Millis) {
        if let Some(d) = self.matches.get_mut(&host) {
            d.zone(zone, of, owner, now);
        }
    }

    /// See [`MatchDriver::world_back`].
    pub fn world_back(&mut self, host: u64, who: CharacterId, n: u8, now: Millis) {
        if let Some(d) = self.get_mut(host) {
            d.world_back(who, n, now);
        }
    }

    /// See [`MatchDriver::relic_zone`].
    pub fn relic_zone(&mut self, host: u64, owner: Option<i32>, now: Millis) {
        if let Some(d) = self.matches.get_mut(&host) {
            d.relic_zone(owner, now);
        }
    }

    pub fn leave(&mut self, host: u64, who: CharacterId, now: Millis) {
        if let Some(d) = self.matches.get_mut(&host) {
            d.leave(who, now);
            if d.fill_at.is_some() && d.members().all(|m| !m.present || m.character.identity.starts_with(BOT)) {
                self.matches.remove(&host);
                return;
            }
            if d.members().all(|m| !m.present) && (d.over() || d.lifetime() < 3) {
                tracing::info!("crucible: host {host:#018x} is empty; its match is dropped");
                self.matches.remove(&host);
            }
        }
    }

    pub fn tick(&mut self, host: u64, now: Millis) {
        if let Some(d) = self.matches.get_mut(&host) {
            d.tick(now);
        }
    }

    /// Read new `crucible-match` lines from `path` past byte `offset`; returns the new offset.
    pub fn poll_formed_file(&mut self, path: &std::path::Path, offset: u64) -> u64 {
        let Ok(text) = std::fs::read(path) else { return offset };
        let start = usize::try_from(offset).unwrap_or(usize::MAX).min(text.len());
        let end = text[start..].iter().rposition(|b| *b == b'\n').map_or(start, |p| start + p + 1);
        for line in String::from_utf8_lossy(&text[start..end]).lines() {
            let line = line.split('#').next().unwrap_or("").trim();
            if line.is_empty() {
                continue;
            }
            match parse_match_line(line) {
                Ok(s) => self.formed(s),
                Err(e) => tracing::warn!("crucible: {}: {e}", path.display()),
            }
        }
        end as u64
    }
}

#[cfg(test)]
pub(crate) mod tests {
    use super::*;
    use crate::rewards::RecordingRewards;

    pub(crate) fn data() -> Arc<CrucibleData> {
        let p = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../../fixtures/56578/activities/crucible.json");
        Arc::new(serde_json::from_str(&std::fs::read_to_string(p).expect("crucible.json")).expect("crucible.json parses"))
    }

    /// A match plays by the numbers of the game's own mode record, a playlist's entry by its own, and a Private Match by what
    /// was chosen in its lobby.
    #[test]
    fn a_match_plays_by_the_contents_numbers() {
        let d = data();
        let rules = |playlist: u32, launched: &Launched| d.rules(d.playlist(playlist).unwrap(), launched).unwrap();
        let points = |m: &ModeDef, incident: &str| m.scoring.iter().find(|s| s.stat == "score" && s.incident == incident).map(|s| (s.points, s.credit));
        use crate::pvp::Credit::{Both, Player};
        // Control and Elimination, the Director's and the Private Match's.
        for (control, players) in [(0x8431_E527, 12), (0xD94C_9686, 12)] {
            let m = rules(control, &Launched::default());
            assert_eq!((m.goal(), m.time_limit_s, m.max_players, m.team_size), (Some(20000), Some(720), players, 6));
            assert_eq!((points(&m, "player_kill"), points(&m, "zone_captured"), points(&m, "player_assist")), (Some((100.0, Both)), Some((75.0, Both)), Some((50.0, Both))));
            assert_eq!((points(&m, "precision_kill"), points(&m, "super_kill"), points(&m, "player_revive"), m.mercy), (Some((10.0, Both)), Some((25.0, Both)), Some((50.0, Player)), Some([0.6, 0.2])));
        }
        let m = rules(0x5459_EC33, &Launched::default());
        let r = m.rounds.as_ref().unwrap();
        assert_eq!((r.wins_needed, r.time_limit_s, r.respawn, m.max_players), (5, Some(90), false, 6));
        assert_eq!((points(&m, "player_kill"), points(&m, "precision_kill"), m.mercy), (None, None, None), "a round is won, not a score");
        // Crimson Doubles is played in rounds, two a side; Freelance plays the entry's mode, a Salvage here.
        let crimson = rules(0x5606_93E9, &Launched { record: Some(0xE432_E9B9), ..Default::default() });
        assert_eq!((crimson.id.as_str(), crimson.max_players, crimson.team_size, crimson.goal()), ("crimson_doubles", 4, 2, Some(5)));
        let salvage = rules(0x9D97_917F, &Launched { record: Some(0x5ACD_E7CF), ..Default::default() });
        assert_eq!((salvage.id.as_str(), salvage.goal(), salvage.team_size), ("salvage", Some(7500), 3));
        // A private Skirmish holds twelve; the lobby asked for 2500 in 300 s (its lists' first values), and a value it has not.
        let lobby = Launched { options: vec![(4, 0), (17, 0), (4, 99), (999, 0)], ..Default::default() };
        let m = rules(0xFB5D_13A3, &lobby);
        assert_eq!((m.max_players, m.team_size, m.goal(), m.time_limit_s), (12, 6, Some(2500), Some(300)));
        let lobby = Launched { options: vec![(11, 1), (12, 0), (4, 0)], ..Default::default() };
        let m = rules(0x6D71_4C3A, &lobby);
        assert_eq!(m.rounds.map(|r| (r.wins_needed, r.time_limit_s)), Some((5, Some(60))));
        // Every playlist has its record, and each has numbers.
        for p in &d.playlists {
            let r = d.records.rules.iter().find(|r| Some(r.hash) == p.record).unwrap_or_else(|| panic!("{}", p.name));
            assert!(r.score_to_win > 0.0 && r.time_limit_s > 0, "{}", p.name);
        }
    }

    /// A playlist of `mode` with no event flavour (lowest hash, for a stable choice).
    pub(crate) fn playlist_of(d: &CrucibleData, mode: &str, flavour: Option<&str>) -> u32 {
        let mut v: Vec<&PlaylistDef> = d
            .playlists
            .iter()
            .filter(|p| p.mode == mode)
            .filter(|p| match flavour {
                Some(f) => p.flavours.iter().any(|x| x == f),
                None => !p.flavours.iter().any(|x| x == "iron_banner" || x == "trials"),
            })
            .collect();
        v.sort_by_key(|p| p.hash);
        v.first().unwrap_or_else(|| panic!("a {mode} playlist ({flavour:?})")).hash
    }

    pub(crate) fn identity(n: u64, fireteam: u64) -> CharacterRef {
        let mut b = vec![0u8; 40];
        b[..8].copy_from_slice(&(0x1000 + n).to_le_bytes());
        b[8..16].copy_from_slice(&(0x5000 + n).to_le_bytes());
        b[0x10..0x18].copy_from_slice(&(0xD101_0000_0000_0001 + (n << 12)).to_le_bytes());
        b[0x18..0x20].copy_from_slice(&(0xD100_0000_0000_0100 + n).to_le_bytes());
        b[0x20..0x28].copy_from_slice(&fireteam.to_le_bytes());
        CharacterRef { identity: b }
    }

    pub(crate) fn id(n: u64) -> CharacterId {
        0xD100_0000_0000_0100 + n
    }

    fn shared(rewards: &Arc<Mutex<RecordingRewards>>) -> Arc<Shared> {
        let r: Arc<Mutex<dyn ActivityRewards + Send>> = rewards.clone();
        Shared::new(data(), DriverConfig::default(), Some(r))
    }

    fn map(d: &CrucibleData) -> u32 {
        let mut m: Vec<u32> = d.maps.iter().map(|m| m.hash).collect();
        m.sort_unstable();
        m[0]
    }

    fn lifetimes(d: &MatchDriver) -> Vec<i8> {
        d.published().iter().filter_map(|p| if let Publish::Lifetime { state, .. } = p { Some(*state) } else { None }).collect()
    }

    #[test]
    fn a_player_without_a_slot_gets_a_seat_of_their_own_from_the_back() {
        let rewards = Arc::new(Mutex::new(RecordingRewards::default()));
        let shared = shared(&rewards);
        let (map, playlist) = (map(&shared.data), playlist_of(&shared.data, "skirmish", None));
        let mut r = MatchRegistry::new(shared);
        assert_eq!(r.seat_for(1, id(1), 12), None, "no match yet");
        r.join(1, map, Some(playlist), Member::new(identity(1, 1), Some(0), 1), 0).unwrap();
        for n in 2..=6u64 {
            let seat = r.seat_for(1, id(n), 12);
            assert_eq!(seat, Some(13 - n as usize), "bot {n}");
            r.join(1, map, Some(playlist), Member::new(identity(n, 2), seat, 2), 0).unwrap();
        }
        assert_eq!(r.seat_for(1, id(4), 12), Some(9), "who joins again keeps the seat");
        r.leave(1, id(4), 0);
        assert_eq!(r.seat_for(1, id(9), 12), Some(9), "one who left gives it back");
        assert_eq!(r.seat_for(1, id(9), 0), None, "a list without player records");
        assert_eq!(r.seat_for(1, id(9), 1), None, "the only seat is taken");
    }

    #[test]
    fn the_incidents_are_the_catalogues() {
        let cat = crate::incident_catalog::IncidentCatalog::load(
            &std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../../fixtures/56578/incidents-56578.tsv"),
        )
        .expect("the committed catalogue");
        use incidents::*;
        for (name, hash, index) in [
            ("any_kill", ANY_KILL, 734),
            ("kill", KILL, 1825),
            ("player_died", PLAYER_DIED, 2079),
            ("player_resurrected", PLAYER_RESURRECTED, 3615),
            ("suicide", SUICIDE, 643),
            ("betrayal", BETRAYAL, 1435),
            ("assist_damage", ASSIST_DAMAGE, 2695),
            ("pvp_dominion_zone_captured", ZONE_CAPTURED[0], 774),
            ("capture", ZONE_CAPTURED[1], 1338),
            ("pvp_zone_captured_a", ZONE_CAPTURED[2], 2378),
            ("pvp_zone_captured_b", ZONE_CAPTURED[3], 2376),
            ("pvp_zone_captured_c", ZONE_CAPTURED[4], 2377),
        ] {
            assert_eq!(crate::pvp::fnv1(name), hash, "{name}");
            assert_eq!(cat.index_of_name(name), Some(index), "{name}");
            assert_eq!(cat.name_hash(index), Some(hash), "{name}");
        }
        assert_eq!(crate::pvp::fnv1("pvp_sudden_death"), OVERTIME.1);
        for (index, hash) in [OVERTIME, CAPTURE_THE_ZONE] {
            assert_eq!((cat.name_hash(index), cat.payload_selector(index)), (Some(hash), Some(0)), "{index}: about nobody");
        }
    }

    #[test]
    fn a_chain_is_one_event() {
        use incidents::*;
        // The live PvE kill chain: any_kill, kill, then qualifiers.
        assert_eq!(classify(&[ANY_KILL, KILL, 0x9B60_AB3F, 0xA3B5_012E]), vec![Report::Kill]);
        assert_eq!(classify(&[PLAYER_DIED]), vec![Report::Died]);
        assert_eq!(classify(&[ANY_KILL, SUICIDE, PLAYER_DIED]), vec![Report::Suicide, Report::Died]);
        assert_eq!(classify(&[ANY_KILL, KILL, PLAYER_DIED]), vec![Report::Suicide, Report::Died], "nobody scores a misadventure");
        assert_eq!(classify(&[ANY_KILL, KILL, BETRAYAL]), vec![Report::Betrayal]);
        assert_eq!(classify(&[ZONE_CAPTURED[0], ZONE_CAPTURED[1], ZONE_CAPTURED[2]]), vec![Report::ZoneCaptured]);
        assert_eq!(classify(&[ASSIST_DAMAGE]), vec![Report::Assist]);
        assert_eq!(classify(&[PLAYER_RESURRECTED]), vec![Report::Revived]);
        assert!(classify(&[0x1234_5678]).is_empty());
    }

    #[test]
    fn a_free_for_all_kill_scores_on_the_killers_own_team_row() {
        let rewards = Arc::new(Mutex::new(RecordingRewards::default()));
        let d = data();
        let mut m = MatchDriver::new(
            MatchSetup { host: 7, map: map(&d), playlist: playlist_of(&d, "rumble", None), expected_players: Some(3), fireteams: vec![] },
            shared(&rewards),
            0,
        )
        .unwrap();
        for n in 1..=3u64 {
            m.join(Member::new(identity(n, 0), Some(n as usize - 1), 0), 0);
        }
        m.tick(10_000);
        use incidents::*;
        m.report(id(2), &[ANY_KILL, KILL], 10_100);
        m.report(id(3), &[PLAYER_DIED], 10_300);
        let sb = m.scoreboard();
        let score = |t: i32| sb.teams.iter().find(|e| e.team == t).map(|e| e.stats[0].value);
        assert_eq!((score(0), score(1), score(2)), (Some(0.0), Some(100.0), Some(0.0)), "{sb:?}");
        let ids = |_: &str| Some([0u8; 8]);
        let img = crate::scoreboard_rows::image(&sb, &crate::scoreboard_rows::Columns::default(), &ids);
        let at = crate::scoreboard_rows::TEAM_COUNT;
        assert_eq!(i32::from_le_bytes(img[at..at + 4].try_into().unwrap()), 3);
    }

    #[test]
    fn a_kill_and_a_death_pair_and_the_rest_flush_alone() {
        let rewards = Arc::new(Mutex::new(RecordingRewards::default()));
        let d = data();
        let mut m = MatchDriver::new(
            MatchSetup { host: 7, map: map(&d), playlist: playlist_of(&d, "control", None), expected_players: Some(2), fireteams: vec![] },
            shared(&rewards),
            0,
        )
        .unwrap();
        m.join(Member::new(identity(1, 11), Some(0), 11), 0);
        m.join(Member::new(identity(2, 22), Some(1), 22), 0);
        assert_ne!(m.member(id(1)).unwrap().team, m.member(id(2)).unwrap().team, "two fireteams, two teams");
        m.tick(10_000);
        assert_eq!(m.lifetime(), 3);
        use incidents::*;
        m.report(id(1), &[ANY_KILL, KILL], 10_100);
        m.report(id(2), &[PLAYER_DIED], 10_300);
        let sb = &m.m.scoreboard;
        assert_eq!(sb.player_stat(id(1), pvp::fnv1("kills")), 1.0);
        assert_eq!(sb.player_stat(id(2), pvp::fnv1("deaths")), 1.0);
        // A kill with no death: scored at the window's end; a death alone: a death, no killer.
        m.report(id(2), &[ANY_KILL, KILL], 11_000);
        m.tick(11_500);
        assert_eq!(m.m.scoreboard.player_stat(id(2), pvp::fnv1("kills")), 0.0, "still pairing");
        m.tick(12_100);
        assert_eq!(m.m.scoreboard.player_stat(id(2), pvp::fnv1("kills")), 1.0);
        m.report(id(1), &[PLAYER_DIED], 13_000);
        m.tick(14_100);
        assert_eq!(m.m.scoreboard.player_stat(id(1), pvp::fnv1("deaths")), 1.0);
        assert_eq!(m.m.scoreboard.player_stat(id(2), pvp::fnv1("kills")), 1.0, "nobody claimed it");
        // A suicide is a death with no killer.
        m.report(id(1), &[SUICIDE, PLAYER_DIED], 15_000);
        assert_eq!(m.m.scoreboard.player_stat(id(1), pvp::fnv1("deaths")), 2.0);
        assert_eq!(m.m.scoreboard.player_stat(id(1), pvp::fnv1("kills")), 1.0, "the suicide scores no kill");
        // What the match says of each kill.
        m.report_kill(id(1), &[KILL], &[653], 16_000);
        m.report(id(2), &[PLAYER_DIED], 16_100);
        let told: Vec<Vec<u32>> = rewards.lock().unwrap().guardians.iter().map(|g| g.2.clone()).collect();
        use kill_facts::*;
        assert_eq!((told.len(), &told[0], &told[1]), (3, &vec![FIRST_BLOOD], &vec![]), "{told:?}");
        assert!(told[2].starts_with(&[653]) && !told[2].contains(&SECOND_IN_LIFE) && !told[2].contains(&PAYBACK), "{told:?}");
        m.report(id(2), &[ANY_KILL, KILL], 17_000);
        m.report(id(1), &[PLAYER_DIED], 17_100);
        assert!(rewards.lock().unwrap().guardians[3].2.contains(&PAYBACK), "2 was last defeated by 1");
        // A report from outside the instance is dropped.
        m.report(id(9), &[ANY_KILL, KILL], 15_500);
    }

    /// What the goals ask of a match beside a kill's own words: lives, zones, and what a fireteam has together.
    #[test]
    fn a_match_tells_the_goals_what_was_done_in_it() {
        use incidents::*;
        use kill_facts::*;
        let rewards = Arc::new(Mutex::new(RecordingRewards::default()));
        let d = data();
        let mut m = MatchDriver::new(
            MatchSetup { host: 7, map: map(&d), playlist: playlist_of(&d, "control", None), expected_players: Some(4), fireteams: vec![] }, shared(&rewards), 0).unwrap();
        for (n, fireteam) in [(1, 11), (2, 11), (3, 11), (4, 22)] {
            m.join(Member::new(identity(n, fireteam), Some(n as usize - 1), fireteam), 0);
        }
        m.tick(10_000);
        let defeat = |m: &mut MatchDriver, killer: u64, victim: u64, of: &[u32], at: u64| {
            m.report_kill(id(killer), &[ANY_KILL, KILL], of, at);
            m.report(id(victim), &[PLAYER_DIED], at + 10);
            rewards.lock().unwrap().guardians.last().unwrap().2.clone()
        };
        m.zones = [(0, m.member(id(1)).unwrap().team), (1, m.member(id(1)).unwrap().team)].into();
        // 2260.. are not known here; 3549 and 1423 are a heavy weapon's and a Super's kill of a Guardian (kill-kinds.tsv)
        let told: Vec<Vec<u32>> = (0..5).map(|n| defeat(&mut m, 1, 4, if n < 2 { &[3549] } else { &[1423] }, 20_000 + 20_000 * n + if n > 2 { 0 } else { n })).collect();
        assert!(told.iter().all(|t| t.contains(&ADVANTAGE) && t.contains(&MATES_ALIVE)), "{told:?}");
        let with = |fact: u32| told.iter().map(|t| t.contains(&fact)).collect::<Vec<_>>();
        assert_eq!((with(SECOND_HEAVY_IN_LIFE), with(FIFTH_IN_LIFE)), (vec![false, true, false, false, false], vec![false, false, false, false, true]));
        assert_eq!((with(SUPER_MULTI), with(FIRETEAM_FIFTH)), (vec![false; 5], vec![false, false, false, false, true]), "20 s apart");
        assert!(defeat(&mut m, 1, 4, &[1423], 101_000).contains(&SUPER_MULTI));
        defeat(&mut m, 4, 2, &[], 110_000);
        let after = defeat(&mut m, 1, 4, &[], 111_000);
        assert!(!after.contains(&MATES_ALIVE) && !after.contains(&FIRETEAM_FIFTH), "2 is down: {after:?}");
        m.heard(id(2), &Heard { names: vec![pvp::fnv1("player_spawned")], ..Heard::default() }, 112_000);
        assert!(defeat(&mut m, 1, 4, &[], 113_000).contains(&MATES_ALIVE), "and stands again");
        // B is the first zone taken; the fireteam's kills are everybody's in it, the lone player's nobody's.
        for zone in [ZONE_B, ZONE_B, 0x9AB1_702B] {
            m.report(id(3), &[zone], 114_000);
        }
        m.heard(id(3), &Heard { names: vec![pvp::fnv1("player_created_orb")], players: vec![id(3)], orbs: 4, ..Heard::default() }, 115_000);
        let medals = rewards.lock().unwrap().medals.clone();
        let of = |n: u64, word: &str| medals.iter().filter(|e| e.0 == identity(n, if n == 4 { 22 } else { 11 }) && e.1.starts_with(word)).count();
        assert_eq!([of(3, "zone_captured"), of(3, "zone_b_first"), of(1, "zone_captured")], [3, 1, 0]);
        assert_eq!([of(3, "orb:4"), of(3, "orb:")], [1, 1]);
        assert_eq!([of(1, "fireteam_kill:"), of(2, "fireteam_kill:"), of(4, "fireteam_kill:"), of(1, "team_kill:")], [8, 8, 0, 0]);
        assert!(medals.iter().all(|e| e.2 == m.playlist.hash) && medals.iter().any(|e| e.1.starts_with("fireteam_kill:3549,")));
    }

    /// Kills by deaths on the board of a mode with sides, of one without, and of one played in rounds, where it is another list.
    #[test]
    fn the_board_has_the_ratio_and_the_sprees_in_every_kind_of_mode() {
        use crate::scoreboard_rows::{image, Columns, PLAYER_ROWS, PLAYER_STRIDE, ROW_STATS};
        for mode in ["clash", "rumble", "elimination"] {
            let rewards = Arc::new(Mutex::new(RecordingRewards::default()));
            let d = data();
            let setup = MatchSetup { host: 7, map: map(&d), playlist: playlist_of(&d, mode, None), expected_players: Some(4), fireteams: vec![11, 22] };
            let mut m = MatchDriver::new(setup, shared(&rewards), 0).unwrap();
            for n in 1..=4u64 {
                let fireteam = if n < 3 { 11 } else { 22 };
                m.join(Member::new(identity(n, fireteam), Some(n as usize - 1), fireteam), 0);
                m.arrived(id(n), 0);
            }
            m.tick(0);
            m.tick(10_500);
            assert_eq!(m.lifetime(), 3, "{mode}");
            let primary = 0xA0AD_4E14;
            let killed = |m: &mut MatchDriver, killer: u64, victim: u64, now: Millis| {
                let names = vec![incidents::ANY_KILL, incidents::KILL, incidents::PLAYER_DIED, primary];
                m.death(id(victim), &Heard { names, killer: Some(id(killer)), victim: Some(id(victim)), ..Heard::default() }, now);
            };
            let stands = |m: &mut MatchDriver, who: u64, now: Millis| m.report(id(who), &[incidents::PLAYER_RESURRECTED], now);
            killed(&mut m, 1, 3, 11_000);
            stands(&mut m, 3, 12_500);
            killed(&mut m, 1, 3, 14_000);
            killed(&mut m, 4, 1, 15_000);
            stands(&mut m, 1, 16_500);
            killed(&mut m, 4, 1, 18_000);
            let columns = if m.mode().rounds.is_some() { Columns::rounds() } else { Columns::crucible() };
            let keys: Vec<String> = (1..=4).map(|n| id(n).to_string()).collect();
            let b = image(&m.scoreboard(), &columns, &|k| keys.iter().position(|x| x == k).map(|i| [i as u8; 8]));
            let row = |n: usize| (0..4).map(|i| PLAYER_ROWS + PLAYER_STRIDE * i).find(|at| b[*at] == n as u8 - 1).unwrap();
            let column = |n: usize, c: usize| f32::from_le_bytes(b[row(n) + ROW_STATS + 4 * c..][..4].try_into().unwrap());
            // Kills less deaths, kills by deaths, this life's kills, the most in one, and the share made with a primary weapon.
            let of = |n: usize| [23, 24, 22, 26, 9].map(|c| column(n, c));
            assert_eq!(of(1), [0.0, 1.0, 0.0, 2.0, 1.0], "{mode}: two kills, two deaths");
            assert_eq!(of(2), [0.0; 5], "{mode}");
            assert_eq!(of(3), [-2.0, 0.0, 0.0, 0.0, 0.0], "{mode}: two deaths");
            assert_eq!(of(4), [2.0, 2.0, 2.0, 2.0, 1.0], "{mode}: two kills, and no death");
        }
    }

    /// Control's records alone give a kill more for the zones its side holds: 50, 100 and 200 on top of the 100. Player and side both have it.
    #[test]
    fn a_kill_in_control_is_worth_more_with_zones_held() {
        let play = |playlist: u32| {
            let d = data();
            let rewards = Arc::new(Mutex::new(RecordingRewards::default()));
            let mut m = MatchDriver::new(MatchSetup { host: 7, map: map(&d), playlist, expected_players: Some(2), fireteams: vec![] }, shared(&rewards), 0).unwrap();
            m.join(Member::new(identity(1, 11), Some(0), 11), 0);
            m.join(Member::new(identity(2, 22), Some(1), 22), 0);
            m.tick(10_000);
            m
        };
        let worth = |m: &mut MatchDriver, killer: u64, victim: u64| {
            let score = |m: &MatchDriver| (m.m.scoreboard.player_stat(id(killer), pvp::score_hash()), m.m.scoreboard.team_score(killer as i32 - 1));
            let was = score(m);
            m.kill(Some(id(killer)), id(victim));
            let is = score(m);
            assert_eq!(is.0 - was.0, is.1 - was.1, "the side has what the player has");
            is.0 - was.0
        };
        let mut m = play(0xD94C_9686);
        assert_eq!(worth(&mut m, 1, 2), 100.0, "no zone");
        for (z, more) in [(0, 150.0), (1, 200.0), (2, 300.0)] {
            m.zone(z, 3, Some(0), 11_000 + z as Millis);
            assert_eq!(worth(&mut m, 1, 2), more, "{} zones", z + 1);
            assert_eq!(worth(&mut m, 2, 1), 100.0, "the other side holds none");
        }
        m.zone(1, 3, None, 13_000);
        assert_eq!(worth(&mut m, 1, 2), 200.0, "a zone nobody has is nobody's");
        // Zone Control pays nothing for a kill, with zones or without.
        let mut m = play(0x5DBE_3FC3);
        m.zone(0, 3, Some(0), 10_100);
        assert_eq!(worth(&mut m, 1, 2), 0.0);
    }

    /// A kind of kill brings its points on top, for the side too; where a kill is worth nothing, so is its kind.
    #[test]
    fn a_kind_of_kill_brings_its_points() {
        let c = pvp_objectives::tests::catalog();
        // The bounties' table of what a kill was (`d1_kill_kinds.py`) says the same of every incident it has.
        let table = include_str!("../../d1-responder/data/social/kill-kinds.tsv");
        for (kind, rows) in pvp::KILL_KINDS {
            for r in rows {
                assert_eq!(c.payload_selector(*r), Some(1), "{r} is of a kill");
                let Some(words) = table.lines().find_map(|l| l.strip_prefix(&format!("{r}\t"))) else { continue };
                let melee = ["throwing_knife", "shoulder_charge", "burning_punch", "blink_strike", "scorch", "smoke_bomb"];
                let said = |w: &str| words.split(',').any(|x| x == w);
                assert!(if kind == "melee_kill" { melee.into_iter().any(said) } else { said(kind.trim_end_matches("_kill")) }, "{kind} {r}: {words}");
            }
        }
        for (mode, flavour, each) in [("clash", None, [100.0, 110.0, 120.0, 125.0, 125.0]), ("mayhem", Some("mayhem"), [1000.0, 1100.0, 1200.0, 1250.0, 1250.0]), ("zone_control", None, [0.0; 5]), ("supremacy", None, [0.0; 5])] {
            let d = data();
            let rewards = Arc::new(Mutex::new(RecordingRewards::default()));
            let mut m = MatchDriver::new(MatchSetup { host: 7, map: map(&d), playlist: playlist_of(&d, mode, flavour), expected_players: Some(2), fireteams: vec![] }, shared(&rewards), 0).unwrap();
            m.join(Member::new(identity(1, 11), Some(0), 11), 0);
            m.join(Member::new(identity(2, 22), Some(1), 22), 0);
            m.tick(10_000);
            // Plain, a headshot, a thrown knife to the head, a Super, a heavy weapon's headshot.
            for (n, of) in [&[][..], &[3193, 665], &[2333, 428], &[1707], &[3549, 3193]].into_iter().enumerate() {
                let was = (m.m.scoreboard.player_stat(id(1), pvp::score_hash()), m.m.scoreboard.team_score(0));
                m.defeated(PendingKill { killer: id(1), kind: Report::Kill, of: of.to_vec(), at: 11_000 }, id(2));
                let is = (m.m.scoreboard.player_stat(id(1), pvp::score_hash()), m.m.scoreboard.team_score(0));
                assert_eq!((is.0 - was.0, is.1 - was.1), (each[n], each[n]), "{mode}: {of:?}");
            }
        }
        assert_eq!(c.index_of(incidents::MERCY_RULE.1), Some(incidents::MERCY_RULE.0));
        assert_eq!(c.payload_selector(incidents::MERCY_RULE.0), Some(0));
    }

    /// Zones score for the side whose they are, by the numbers of the mode's record.
    #[test]
    fn zones_score_for_the_side_that_has_them() {
        let play = |playlist: u32| {
            let d = data();
            let rewards = Arc::new(Mutex::new(RecordingRewards::default()));
            let mut m = MatchDriver::new(MatchSetup { host: 7, map: map(&d), playlist, expected_players: Some(2), fireteams: vec![] }, shared(&rewards), 0).unwrap();
            m.join(Member::new(identity(1, 11), Some(0), 11), 0);
            m.join(Member::new(identity(2, 22), Some(1), 22), 0);
            m.tick(10_000);
            m
        };
        let score = |m: &MatchDriver| (m.m.scoreboard.team_score(0), m.m.scoreboard.team_score(1));
        // Control: 75 for taking a zone, 25 for taking it from the others; holding them is worth nothing by itself.
        let mut m = play(0xD94C_9686);
        for z in 0..3 {
            m.zone(z, 3, None, 10_000);
        }
        m.zone(0, 3, Some(0), 11_000);
        m.zone(0, 3, Some(0), 11_500);
        m.zone(0, 3, None, 11_600); // another member's game, a moment behind
        m.zone(0, 3, Some(0), 11_700);
        assert_eq!(score(&m), (75.0, 0.0));
        m.zone(0, 3, None, 20_000);
        m.zone(0, 3, Some(1), 22_000);
        m.tick(60_000);
        assert_eq!(score(&m), (75.0, 100.0));
        // The console's own word for it is the player's, not the side's a second time.
        m.report(id(1), &[incidents::ZONE_CAPTURED[0]], 60_100);
        assert_eq!(score(&m), (75.0, 100.0));
        assert_eq!(m.m.scoreboard.player_stat(id(1), pvp::score_hash()), 75.0);
        // Zone Control: 10 for each zone every five seconds, 300 for all three, nothing for taking one.
        let mut m = play(0x5DBE_3FC3);
        m.zone(0, 3, Some(1), 10_100);
        m.zone(1, 3, Some(1), 10_100);
        m.zone(2, 3, None, 10_100);
        m.tick(14_900);
        assert_eq!(score(&m), (0.0, 0.0));
        m.tick(20_000);
        assert_eq!(score(&m), (0.0, 40.0), "two zones, twice");
        m.zone(2, 3, Some(1), 20_100);
        assert_eq!(score(&m), (0.0, 340.0));
    }

    /// A zone's report names all who took it: the side has its points once and each of them their own, and a kill for or against a zone is
    /// worth something to who made it. The mode's own columns count them by the content's rules.
    #[test]
    fn a_zones_takers_and_defenders_have_their_own() {
        let d = data();
        let rewards = Arc::new(Mutex::new(RecordingRewards::default()));
        let mut m = MatchDriver::new(MatchSetup { host: 7, map: map(&d), playlist: 0xD94C_9686, expected_players: Some(3), fireteams: vec![] }, shared(&rewards), 0).unwrap();
        for (n, fireteam) in [(1, 11), (2, 11), (3, 33)] {
            m.join(Member::new(identity(n, fireteam), Some(n as usize - 1), fireteam), 0);
        }
        m.tick(10_000);
        let heard = |names: &[&str], who: &[u64]| Heard { names: names.iter().map(|n| pvp::fnv1(n)).collect(), players: who.iter().map(|n| id(*n)).collect(), ..Heard::default() };
        let own = |m: &MatchDriver, n: u64, stat: u32| m.m.scoreboard.player_stat(id(n), stat);
        m.zone(0, 3, Some(0), 11_000);
        // Player 3's console simulates the match; somebody it names who is not in it does not count.
        m.heard(id(3), &heard(&["pvp_dominion_zone_captured"], &[1, 2, 9]), 11_000);
        assert_eq!((own(&m, 1, pvp::score_hash()), own(&m, 2, pvp::score_hash()), own(&m, 3, pvp::score_hash())), (75.0, 75.0, 0.0));
        assert_eq!(m.m.scoreboard.team_score(0), 75.0, "once");
        assert_eq!((own(&m, 1, pvp::fnv1("captures")), own(&m, 3, pvp::fnv1("captures"))), (1.0, 0.0));
        m.heard(id(3), &heard(&["pvp_dominion_zone_defense_kill"], &[2]), 12_000);
        m.heard(id(3), &heard(&["pvp_dominion_zone_offense_kill"], &[]), 12_500);
        assert_eq!((own(&m, 2, pvp::score_hash()), own(&m, 3, pvp::score_hash()), m.m.scoreboard.team_score(0)), (100.0, 25.0, 75.0));
    }

    /// In a Supremacy a kill is worth nothing and an enemy's Crest one to whoever takes it and one to whoever made the kill, and so two to
    /// their side; one's own side's is denied.
    #[test]
    fn a_supremacy_counts_the_crests() {
        use crate::pvp_objectives::tests::{catalog, crest_image};
        let c = catalog();
        let taken = |types: &[u32], killer, victim, picker| Heard::read(&crest_image(types, id(killer), id(victim), id(picker)), &c);
        for mode in ["supremacy", "supremacy_rumble"] {
            let d = data();
            let rewards = Arc::new(Mutex::new(RecordingRewards::default()));
            let mut m = MatchDriver::new(MatchSetup { host: 7, map: map(&d), playlist: playlist_of(&d, mode, None), expected_players: Some(3), fireteams: vec![] }, shared(&rewards), 0).unwrap();
            for (n, fireteam) in [(1, 11), (2, 11), (3, 33)] {
                m.join(Member::new(identity(n, fireteam), Some(n as usize - 1), fireteam), 0);
            }
            m.heard(id(1), &taken(&[1200, 2807], 1, 3, 2), 5_000);
            m.tick(10_000);
            let score = |m: &MatchDriver, n: u64| m.m.scoreboard.player_stat(id(n), pvp::score_hash());
            let own = |m: &MatchDriver, n: u64, name_hash: u32| m.m.scoreboard.player_stat(id(n), name_hash);
            assert_eq!(score(&m, 2), 0.0, "not before play");
            m.report(id(1), &[incidents::KILL], 11_000);
            m.report(id(3), &[incidents::PLAYER_DIED], 11_100);
            assert_eq!(score(&m, 1), 0.0, "{mode}: a kill is worth nothing");
            // 1 killed 3, and 2 takes the Crest: the simulating console says so of everybody.
            m.heard(id(1), &taken(&[1200, 2807, 617], 1, 3, 2), 12_000);
            assert_eq!((score(&m, 2), score(&m, 1)), (1.0, 1.0), "{mode}: who takes it and who made the kill");
            let team = m.member(id(2)).unwrap().side();
            assert_eq!(m.m.scoreboard.team_score(team), if mode == "supremacy" { 2.0 } else { 1.0 }, "{mode}: {team}");
            // The mode's own columns: taken by 2, confirmed for 1, lost by 3.
            assert_eq!((own(&m, 2, 0x4F37_72E3), own(&m, 1, 0x0A5C_E9A5), own(&m, 3, 0xCD68_51B5)), (1.0, 1.0, 1.0));
            // 3 killed 1, and 2 saves the Crest of their own side.
            m.heard(id(1), &taken(&[1200, 2956], 3, 1, 2), 13_000);
            assert_eq!((score(&m, 2), own(&m, 2, 0x470B_8BA5)), (1.0, 1.0), "denied: no point");
        }
    }

    /// A match of `mode` for two, a side each, in play from 10 s on, on a map with `places` for a Relic.
    fn two_sides(mode: &str, places: usize) -> MatchDriver {
        let m = for_two(mode, places);
        assert_eq!((m.lifetime(), m.member(id(1)).unwrap().team, m.member(id(2)).unwrap().team), (3, Some(0), Some(1)));
        m
    }

    fn for_two(mode: &str, places: usize) -> MatchDriver {
        let d = data();
        let rewards = Arc::new(Mutex::new(RecordingRewards::default()));
        let mut m = MatchDriver::new(MatchSetup { host: 7, map: map(&d), playlist: playlist_of(&d, mode, None), expected_players: Some(2), fireteams: vec![] }, shared(&rewards), 0).unwrap();
        m.set_places(places);
        m.join(Member::new(identity(1, 11), Some(0), 11), 0);
        m.join(Member::new(identity(2, 22), Some(1), 22), 0);
        m.tick(10_000);
        m
    }

    /// The announcer's lines of a Clash: who leads, that one is about to win, and the clock's calls, each once.
    #[test]
    fn the_announcer_says_who_leads_and_how_long_there_is() {
        let mut m = for_two("clash", 0);
        Arc::get_mut(&mut m.shared).unwrap().config.announce = true;
        let mut from = m.published().len();
        let mut said = |m: &mut MatchDriver, t: u64| {
            m.tick(t * 1000);
            let new: Vec<(String, Option<i32>)> = m.published()[from..].iter().filter_map(|p| match p {
                Publish::Say(Said::Side(n, t)) => Some((n.to_string(), Some(*t))),
                Publish::Say(Said::Plain(n)) => Some((n.to_string(), None)),
                _ => None,
            }).collect();
            from = m.published().len();
            new
        };
        let line = |n: &str, t| (n.to_string(), t);
        let (gained, lost) = ("pvp_team_gained_the_lead", "pvp_team_lost_the_lead");
        assert!(said(&mut m, 20).is_empty(), "nobody leads");
        let goal = f64::from(m.mode.goal().unwrap());
        let has = |m: &mut MatchDriver, t, points| m.m.scoreboard.set_team_stat(t, pvp::score_hash(), points);
        has(&mut m, 1, goal / 2.0);
        assert_eq!(said(&mut m, 21), [line(gained, Some(1))]);
        has(&mut m, 0, goal / 2.0);
        assert!(said(&mut m, 22).is_empty(), "level");
        has(&mut m, 0, goal - 1_000.0);
        assert_eq!(said(&mut m, 23), [line(gained, Some(0)), line(lost, Some(0)), line("pvp_victory_imminent", Some(0))], "1000 before the limit");
        let end = m.ends_at().unwrap() / 1000;
        assert!(said(&mut m, end - 301).is_empty());
        for (left, name) in [(300, "pvp_five_minutes_remaining"), (60, "pvp_one_minute_remaining"), (30, "pvp_thirty_seconds_remaining"), (10, "pvp_ten_seconds_remaining")] {
            assert_eq!(said(&mut m, end - left), [line(name, None)]);
        }
        assert_eq!(said(&mut m, end), [line("pvp_game_over", Some(0))]);
    }

    /// In a free-for-all it names the player, once a client's report had their record.
    #[test]
    fn the_announcer_names_who_leads_a_free_for_all() {
        let mut m = for_two("rumble", 0);
        Arc::get_mut(&mut m.shared).unwrap().config.announce = true;
        let goal = f64::from(m.mode.goal().unwrap());
        let said = |m: &mut MatchDriver, t: u64, points: f64| {
            let from = m.published().len();
            m.m.scoreboard.set_player_stat(id(1), pvp::score_hash(), points);
            m.tick(t);
            m.published()[from..].iter().filter_map(|p| if let Publish::Say(Said::Player(n, r)) = p { Some((*n, r[0])) } else { None }).collect::<Vec<_>>()
        };
        assert!(said(&mut m, 20_000, 100.0).is_empty(), "nobody has reported on them");
        m.heard(id(1), &Heard { players: vec![id(1)], record: Some([7; 26]), ..Heard::default() }, 20_100);
        assert_eq!(said(&mut m, 21_000, 100.0), [("pvp_ffa_gained_the_lead", 7)]);
        assert_eq!(said(&mut m, 22_000, goal - 250.0), [("pvp_victory_imminent_ffa", 7)]);
        assert!(said(&mut m, 23_000, goal - 200.0).is_empty());
    }

    fn says(names: &[&str], who: Option<u64>) -> Heard {
        Heard { names: names.iter().map(|n| crate::incident_catalog::fnv1(n)).collect(), players: who.map(id).into_iter().collect(), ..Heard::default() }
    }

    /// Salvage: Relics come one at a time by the content's clock; a side takes one, its probe works, and is done or stopped.
    #[test]
    fn a_salvage_plays_its_relics() {
        let mut m = two_sides("salvage", 7);
        let score = |m: &MatchDriver| (m.m.scoreboard.team_score(0), m.m.scoreboard.team_score(1));
        m.tick(19_900);
        assert_eq!(m.shown.stage, Stage::Nothing, "the first Relic after 10 s");
        m.tick(20_000);
        let Stage::Relic { place } = m.shown.stage else { panic!("{:?}", m.shown) };
        assert!(place < 7 && m.shown.turn == 1);
        // Side 0 takes it: 100, and the console's second word and the object's own report change nothing.
        m.heard(id(1), &says(&["pvp_salvage_zone_captured", "capture"], Some(1)), 30_000);
        m.relic_zone(Some(0), 30_100);
        assert_eq!((m.shown, score(&m)), (Shown { turn: 1, stage: Stage::Probe { place, side: 0 }, result: 0 }, (100.0, 0.0)));
        assert_eq!(m.m.scoreboard.player_stat(id(1), pvp::score_hash()), 100.0);
        m.heard(id(1), &says(&["pvp_salvage_probe_defense_kill"], Some(1)), 40_000);
        assert_eq!((m.m.scoreboard.player_stat(id(1), pvp::score_hash()), score(&m)), (125.0, (100.0, 0.0)), "the defender's own");
        // The probe is done, which no report names anybody for.
        m.heard(id(2), &says(&["pvp_salvage_probe_complete"], None), 60_000);
        assert_eq!((m.shown.stage, m.shown.result, score(&m)), (Stage::Over { place }, 1, (300.0, 0.0)));
        m.tick(65_000);
        assert_eq!((m.shown.stage, m.shown.result), (Stage::Nothing, 1));
        m.tick(74_900);
        assert_eq!(m.shown.stage, Stage::Nothing, "15 s between two");
        m.tick(75_000);
        let Stage::Relic { place: second } = m.shown.stage else { panic!("{:?}", m.shown) };
        assert!(second != place && m.shown.turn == 2 && m.shown.result == 0);
        m.relic_zone(Some(0), 75_100);
        assert_eq!(m.shown.stage, Stage::Relic { place: second }, "the last one's owner, said once more");
        // Side 1 takes it, by its object's word alone, and side 0 stops the probe.
        m.relic_zone(Some(1), 80_000);
        assert_eq!(score(&m), (300.0, 100.0));
        m.heard(id(1), &says(&["pvp_salvage_probe_canceled"], Some(1)), 90_000);
        assert_eq!((m.shown.stage, m.shown.result, score(&m)), (Stage::Over { place: second }, 2, (500.0, 100.0)));
        m.heard(id(1), &says(&["pvp_salvage_probe_complete"], None), 90_100);
        assert_eq!(score(&m), (500.0, 100.0), "it is over");
        // The mode's own columns: one put to work by 1, one stopped by 1.
        let own = |stat: &str| m.m.scoreboard.player_stat(id(1), crate::incident_catalog::fnv1(stat));
        assert_eq!((own("deploys"), own("cancels")), (1.0, 1.0));
        // The console that has a probe leaves, and nobody says its end: after twice 45 s it is nobody's, and the next Relic comes.
        m.tick(95_100);
        m.tick(105_100);
        assert!(matches!(m.shown.stage, Stage::Relic { .. }));
        m.heard(id(1), &says(&["pvp_salvage_zone_captured"], Some(1)), 120_000);
        m.tick(209_900);
        assert!(matches!(m.shown.stage, Stage::Probe { .. }));
        m.tick(210_000);
        assert!(matches!(m.shown.stage, Stage::Over { .. }));
        assert_eq!((m.shown.result, score(&m)), (2, (600.0, 100.0)), "the Relic's 100 alone");
        m.tick(215_000);
        m.tick(225_000);
        assert!(matches!(m.shown.stage, Stage::Relic { .. }));
        // A map without the rows puts nothing out, and other modes have no Relics.
        for (mode, places) in [("salvage", 0), ("clash", 7)] {
            let mut m = two_sides(mode, places);
            m.tick(60_000);
            assert_eq!(m.shown, Shown::default(), "{mode}");
        }
    }

    /// Rift: a Spark comes to the middle by the content's clock, somebody runs with it, and it is ignited, dropped or taken with their life.
    #[test]
    fn a_rift_plays_its_sparks() {
        let mut m = two_sides("rift", 1);
        let score = |m: &MatchDriver| (m.m.scoreboard.team_score(0), m.m.scoreboard.team_score(1));
        let own = |m: &MatchDriver, n: u64, stat: u32| m.m.scoreboard.player_stat(id(n), stat);
        let taken = |n: u64| Heard { names: vec![pvp_objectives::SPARK_TAKEN], players: vec![id(n)], ..Heard::default() };
        m.tick(19_900);
        assert_eq!(m.shown.stage, Stage::Nothing);
        m.tick(20_000);
        assert_eq!(m.shown, Shown { turn: 1, stage: Stage::SparkComing { at: 35_000, wait: 15_000 }, result: 0 }, "seen after 10 s, there after 25");
        m.tick(35_000);
        assert_eq!((m.shown.turn, m.shown.stage), (1, Stage::Spark));
        // Player 1 takes it and reaches the Rift: the console says they lost it in the same breath, before or after.
        for (t, dropped_first) in [(40_000, false), (90_000, true)] {
            let before = score(&m).0;
            m.heard(id(2), &taken(1), t);
            assert_eq!(m.shown.stage, Stage::Runner { who: id(1), side: 0 });
            m.tick(t + 9_900);
            let [first, second] = if dropped_first { ["pvp_singularity_flag_drop", "pvp_singularity_flag_in_zone"] } else { ["pvp_singularity_flag_in_zone", "pvp_singularity_flag_drop"] };
            m.heard(id(1), &says(&[first], (!dropped_first).then_some(1)), t + 10_000);
            m.heard(id(1), &says(&[second], dropped_first.then_some(1)), t + 10_100);
            assert_eq!((m.shown.stage, m.shown.result, score(&m).0), (Stage::Nothing, 1, before + 800.0), "{dropped_first}");
            let scored = t + if dropped_first { 10_100 } else { 10_000 };
            m.tick(scored + 15_000);
            assert_eq!(m.shown.stage, Stage::SparkComing { at: scored + 30_000, wait: 15_000 });
            m.tick(scored + 30_000);
            assert_eq!(m.shown.stage, Stage::Spark);
        }
        assert_eq!((own(&m, 1, 0x63D3_BB97), own(&m, 1, 0xA635_2613)), (2.0, 2.0), "two ignited, two taken");
        assert_eq!(own(&m, 1, pvp::score_hash()), 2200.0, "300 for each it took, 800 for each it ignited");
        // Player 2 takes the next one and dies by player 1's hand: 100 and 200, and it comes again.
        m.heard(id(1), &taken(2), 140_000);
        m.report(id(1), &[incidents::KILL], 145_000);
        m.report(id(2), &[incidents::PLAYER_DIED], 145_000);
        assert_eq!((m.shown.stage, m.shown.result), (Stage::Nothing, 2));
        assert_eq!((own(&m, 1, pvp::score_hash()), score(&m)), (2500.0, (1700.0, 0.0)));
        m.tick(160_000);
        assert_eq!(m.shown.stage, Stage::SparkComing { at: 175_000, wait: 15_000 });
        // Whoever is not running ignites nothing.
        m.heard(id(2), &says(&["pvp_singularity_flag_in_zone"], Some(2)), 161_000);
        assert_eq!(score(&m).1, 0.0);
        // Gone with the player who had it.
        m.tick(175_000);
        m.heard(id(1), &taken(2), 176_000);
        m.leave(id(2), 177_000);
        assert_eq!(m.shown.result, 2);
        // Nobody says what became of it: after twice 45 s the next one is on its way.
        let mut m = two_sides("rift", 1);
        m.tick(20_000);
        m.tick(35_000);
        m.heard(id(1), &taken(1), 40_000);
        m.tick(129_900);
        assert_eq!(m.shown.stage, Stage::Runner { who: id(1), side: 0 });
        m.tick(130_000);
        assert_eq!((m.shown.stage, m.shown.result), (Stage::Nothing, 2));
        m.tick(145_000);
        assert_eq!(m.shown.stage, Stage::SparkComing { at: 160_000, wait: 15_000 });
    }

    #[test]
    fn a_race_is_won_by_its_laps_and_ends_half_a_minute_after_the_first_came_in() {
        let mut m = for_two("sparrow_racing", 1);
        assert_eq!(m.mode().goal(), Some(3), "laps, whatever the mode's record says of points");
        let lap = |m: &mut MatchDriver, by: u64, who: u64, at| {
            m.tick(at);
            m.heard(id(by), &says(&[pvp::RACE_LAP], Some(who)), at);
        };
        for (n, at) in [(1, 110_000), (2, 120_000), (1, 200_000), (2, 205_000)] {
            lap(&mut m, n, n, at);
            lap(&mut m, 3 - n, n, at + 200); // the other racer's game tells it too
        }
        m.death(id(1), &Heard { names: vec![pvp::fnv1("player_died")], killer: Some(id(2)), victim: Some(id(1)), ..Heard::default() }, 210_000);
        assert!(!m.race_won() && m.ends_at().unwrap() > 600_000);
        lap(&mut m, 2, 2, 290_000);
        assert!(m.race_won());
        assert_eq!(m.ends_at(), Some(320_000));
        lap(&mut m, 1, 1, 300_000);
        lap(&mut m, 2, 2, 310_000);
        m.tick(319_900);
        assert_eq!((m.ends_at(), m.lifetime()), (Some(320_000), 3), "the second does not put it off");
        m.tick(320_000);
        assert!(m.over() || m.lifetime() > 3);
        let r = m.m.result().unwrap();
        assert_eq!(r.standings.iter().map(|s| (s.player, s.score)).collect::<Vec<_>>(), [(id(2), 3.0), (id(1), 3.0)], "who came in first is first");
    }

    #[test]
    fn public_lobby_fills_each_playlist_after_one_minute() {
        let rewards = Arc::new(Mutex::new(RecordingRewards::default()));
        let d = data();
        let shared = shared(&rewards);
        assert!(d.playlists.iter().any(|p| p.mode == "trials"));
        assert!(d.playlists.iter().any(|p| p.flavours.iter().any(|f| f == "iron_banner")));
        for p in &d.playlists {
            let setup = MatchSetup { host: 7, map: map(&d), playlist: p.hash, expected_players: None, fireteams: vec![] };
            let mut m = MatchDriver::configured(setup, &Launched::default(), shared.clone(), 500, true).unwrap();
            let capacity = usize::from(m.mode().max_players);
            assert!((2..=12).contains(&capacity));
            m.join(Member::new(identity(1, 11), Some(0), 11), 500);
            m.arrived(id(1), 501);
            m.tick(60_499);
            assert_eq!(m.members().count(), 1);
            m.tick(60_500);
            assert_eq!(m.lifetime(), 2, "{}", p.name);
            if p.mode == "sparrow_racing" {
                assert_eq!((m.members().count(), m.automatic_seats()), (1, None), "nobody of the bots can race");
                continue;
            }
            let filled = capacity.min(6);
            assert_eq!(m.members().filter(|m| m.present).count(), filled, "{}", p.name);
            m.join(Member::new(identity(2, 22), Some(1), 22), 60_501);
            m.tick(60_502);
            assert_eq!(m.members().filter(|m| m.present).count(), filled);
            assert!(m.member(id(2)).unwrap().present);
        }
    }

    /// The sides stay even whoever comes, and the program that plays the bots is told who is with its player, the round and the zones.
    #[test]
    fn the_bots_go_where_people_are_missing() {
        let d = data();
        let start = |mode: &str, options: Vec<(u16, u16)>| {
            let setup = MatchSetup { host: 7, map: map(&d), playlist: playlist_of(&d, mode, (mode == "trials").then_some("trials")), expected_players: Some(1), fireteams: vec![] };
            MatchDriver::configured(setup, &Launched { options, ..Default::default() }, shared(&Arc::default()), 0, true).unwrap()
        };
        let on = |m: &MatchDriver, t| m.members().filter(|m| m.present && m.team == Some(t)).count();
        let told = |m: &MatchDriver, n| m.tell_bots(id(n), Default::default());
        let mut m = start("trials", vec![]);
        m.join(Member::new(identity(1, 11), Some(0), 11), 0);
        m.join(Member::new(identity(2, 11), Some(1), 11), 0);
        m.arrived(id(1), 1);
        m.arrived(id(2), 1);
        m.tick(60_000);
        assert_eq!((on(&m, 0), on(&m, 1)), (3, 3));
        assert_eq!(told(&m, 1).sides.iter().map(|s| u32::from(*s)).sum::<u32>(), 3, "one is with the two, three are against them");
        m.join(Member::new(identity(3, 11), Some(2), 11), 60_001);
        m.tick(60_002);
        assert_eq!((on(&m, 0), on(&m, 1), told(&m, 3).sides), (3, 3, vec![1, 1, 1]), "a third friend: the bots are the other side");
        m.arrived(id(3), 60_003);
        m.tick(70_100);
        assert_eq!((told(&m, 1).round, told(&m, 1).playing, told(&m, 1).goals), (1, true, vec![-2]));
        m.shown.stage = Stage::Probe { place: 1, side: 1 };
        m.places = 3;
        assert_eq!(told(&m, 1).goals, [-2, 1, -2]);
        m.shown.stage = Stage::Runner { who: id(1), side: 0 };
        assert_eq!(told(&m, 1).goals, [-2, -2, -1], "the Rift of side 1");

        let mut m = start("control", vec![]);
        m.join(Member::new(identity(1, 11), Some(0), 11), 0);
        m.tick(60_000);
        m.zone(1, 3, Some(1), 60_001);
        m.zone(2, 3, Some(0), 60_002);
        assert_eq!((told(&m, 1).goals, told(&m, 1).round), (vec![-1, 1, 0], 0));

        // Two friends in a Private Match are left alone; somebody alone in one is not.
        let mut m = start("clash", vec![(4, 1)]);
        m.join(Member::new(identity(1, 11), Some(0), 11), 0);
        m.tick(1_000);
        assert_eq!(m.lifetime(), 1);
        m.join(Member::new(identity(2, 22), Some(1), 22), 2_000);
        m.tick(2_001);
        m.tick(70_000);
        assert_eq!((m.lifetime(), m.members().count()), (3, 2));
    }

    #[test]
    fn a_bot_is_paid_nothing() {
        let rewards = Arc::new(Mutex::new(RecordingRewards::default()));
        let d = data();
        let mut m = MatchDriver::new(MatchSetup { host: 7, map: map(&d), playlist: playlist_of(&d, "clash", None), expected_players: Some(2), fireteams: vec![] }, shared(&rewards), 0).unwrap();
        let mut bot = identity(2, 22);
        bot.identity[..8].copy_from_slice(BOT);
        m.join(Member::new(identity(1, 11), Some(0), 11), 0);
        m.join(Member::new(bot, Some(1), 22), 0);
        m.tick(10_000);
        m.leave(id(2), 11_000);
        assert_eq!((m.lifetime(), rewards.lock().unwrap().grants.len()), (6, 1));
        let mut m = MatchDriver::new(MatchSetup { host: 8, map: map(&d), playlist: playlist_of(&d, "clash", None), expected_players: Some(2), fireteams: vec![] }, shared(&rewards), 0).unwrap();
        let mut bot = identity(2, 22);
        bot.identity[..8].copy_from_slice(BOT);
        m.join(Member::new(bot, Some(1), 22), 0);
        m.join(Member::new(identity(1, 11), Some(0), 11), 0);
        m.tick(10_000);
        m.tick(10_000 + 3_600_000);
        assert_eq!((m.lifetime() >= 6, rewards.lock().unwrap().grants.len()), (true, 2), "the clock ran out with both there: one is paid");
    }

    /// What a bot beside a player does is not the player's, whoever tells of it, and its death ends no run of theirs.
    #[test]
    fn what_a_bot_does_is_not_the_players() {
        use incidents::*;
        let rewards = Arc::new(Mutex::new(RecordingRewards::default()));
        let d = data();
        let mut m = MatchDriver::new(MatchSetup { host: 7, map: map(&d), playlist: playlist_of(&d, "control", None), expected_players: Some(3), fireteams: vec![] }, shared(&rewards), 0).unwrap();
        let mut bot = identity(2, 11);
        bot.identity[..8].copy_from_slice(BOT);
        m.join(Member::new(identity(1, 11), Some(0), 11), 0);
        m.join(Member::new(bot, Some(1), 11), 0);
        m.join(Member::new(identity(3, 22), Some(2), 22), 0);
        m.tick(10_000);
        m.set_team(id(2), m.member(id(1)).unwrap().team.unwrap());
        let defeat = |m: &mut MatchDriver, killer, victim, at| {
            m.death(id(1), &Heard { names: vec![ANY_KILL, KILL, PLAYER_DIED], killer: Some(killer), victim: Some(victim), ..Heard::default() }, at);
        };
        defeat(&mut m, id(1), id(3), 20_000);
        defeat(&mut m, id(1), id(3), 30_000);
        let told = { let r = rewards.lock().unwrap(); (r.guardians.len(), r.medals.len()) };
        defeat(&mut m, id(2), id(3), 40_000);
        defeat(&mut m, id(3), id(2), 50_000);
        // The player's game tells of a bot's kill, zone and return too, also of one that is not in the match.
        for bot in [id(2), 0xCB0B_0000_0000_0005] {
            m.heard(id(1), &Heard { names: vec![ANY_KILL, KILL], killer: Some(bot), ..Heard::default() }, 60_000);
            m.heard(id(1), &Heard { names: vec![ZONE_B, PLAYER_RESURRECTED], players: vec![bot], ..Heard::default() }, 60_000);
        }
        m.tick(70_000);
        let now = rewards.lock().unwrap();
        assert_eq!((now.guardians.iter().filter(|g| g.0 == identity(1, 11)).count(), now.medals.len()), (told.0, told.1), "{:?}", now.medals);
        drop(now);
        assert_eq!(m.m.scoreboard.player_stat(id(1), pvp::fnv1("kills")), 2.0);
        assert_eq!(m.m.scoreboard.player_stat(id(1), pvp::fnv1("deaths")), 0.0);
        let team = m.member(id(1)).unwrap().team.unwrap();
        assert_eq!((m.runs[&team].kills, m.runs[&team].all.team_kills), (2, 2), "their run goes on");
    }

    /// A match with a server bot in it goes on no card, so no flawless Passage can be had from bots (#2497).
    #[test]
    fn a_match_with_bots_counts_towards_no_passage() {
        // the bot: none, one on the other side, one that left before the end
        for (bot, left) in [(false, false), (true, false), (true, true)] {
            for won in [true, false] {
                let rewards = Arc::new(Mutex::new(RecordingRewards::default()));
                let d = data();
                let setup = MatchSetup { host: 7, map: map(&d), playlist: playlist_of(&d, "trials", Some("trials")), expected_players: Some(3), fireteams: vec![] };
                let mut m = MatchDriver::new(setup, shared(&rewards), 0).unwrap();
                let mut third = identity(3, 33);
                if bot {
                    third.identity[..8].copy_from_slice(BOT);
                }
                m.join(Member::new(identity(1, 11), Some(0), 11), 0);
                m.join(Member::new(identity(2, 22), Some(1), 22), 0);
                m.join(Member::new(third, Some(1), 33), 0);
                if left {
                    m.leave(id(3), 0);
                }
                m.finish(&pvp::MatchResult { winning_team: Some(u8::from(!won).into()), team_scores: Default::default(), round_wins: Default::default(), standings: Vec::new(), mercy: false });
                let grants = &rewards.lock().unwrap().grants;
                for g in grants {
                    let ActivityOutcome::Crucible(o) = &g.2 else { panic!("{grants:?}") };
                    assert_eq!(o.trials.is_some(), !bot, "bot: {bot}, left: {left}, won: {won}");
                }
                assert!(grants.len() >= 2);
                let cards = m.shared.trials.lock().unwrap();
                for who in [1, 2] {
                    assert_eq!(cards.card(id(who)).is_some(), !bot, "bot: {bot}, left: {left}, won: {won}");
                }
            }
        }
    }

    /// The team's rounds and its kills without a death, as the Trials bounties count them.
    #[test]
    fn a_trials_tally_follows_rounds_and_streaks() {
        let rewards = Arc::new(Mutex::new(RecordingRewards::default()));
        let d = data();
        let setup = MatchSetup { host: 7, map: map(&d), playlist: playlist_of(&d, "trials", Some("trials")), expected_players: Some(2), fireteams: vec![] };
        let mut m = MatchDriver::new(setup, shared(&rewards), 0).unwrap();
        for (round, winner) in [Some(0), Some(0), None, Some(1)].into_iter().enumerate() {
            m.round_ends(round as u32 + 1, winner);
        }
        let of = |t| m.runs[&t].all;
        assert_eq!((of(0).won, of(0).lost, of(0).tied, of(0).row), (2, 1, 1, 2));
        assert_eq!((of(1).won, of(1).lost, of(1).tied, of(1).row), (1, 2, 1, 1));
        m.join(Member::new(identity(1, 11), Some(0), 11), 0);
        let team = m.members[&id(1)].team.unwrap();
        m.runs.get_mut(&team).unwrap().kills = 2;
        m.streak_ends(id(1));
        assert_eq!(m.runs[&team].kills, 0);
    }

    #[test]
    fn a_formed_match_line_round_trips() {
        let s = parse_match_line("crucible-match 0xd1a0000000000042 0x1234 0x5678 12 0x11,0x22").unwrap();
        assert_eq!(s, MatchSetup { host: 0xD1A0_0000_0000_0042, playlist: 0x1234, map: 0x5678, expected_players: Some(12), fireteams: vec![0x11, 0x22] });
        assert!(parse_match_line("crucible-match 1 2").is_err());
        let f = d1_mp::matchmaking::MatchFormed {
            playlist: 1,
            activity_hash: 2,
            match_id: 3,
            fireteams: vec![d1_mp::identity::FireteamId(4)],
            players: 6,
            joined_in_progress: false,
        };
        assert_eq!(MatchSetup::from_formed(&f), MatchSetup { host: 3, map: 2, playlist: 1, expected_players: Some(6), fireteams: vec![4] });
    }

    #[test]
    fn the_end_runs_6_then_7_then_8_and_grants_once() {
        let rewards = Arc::new(Mutex::new(RecordingRewards::default()));
        let d = data();
        let mut m = MatchDriver::new(
            MatchSetup { host: 7, map: map(&d), playlist: playlist_of(&d, "control", None), expected_players: Some(2), fireteams: vec![] },
            shared(&rewards),
            0,
        )
        .unwrap();
        m.join(Member::new(identity(1, 11), Some(0), 11), 0);
        m.join(Member::new(identity(2, 22), Some(1), 22), 0);
        m.tick(10_000);
        // A forfeit ends it: the other team leaves.
        m.leave(id(2), 20_000);
        assert_eq!(m.lifetime(), 6);
        assert_eq!(rewards.lock().unwrap().grants.len(), 1, "only the player present");
        m.tick(49_999);
        assert_eq!(m.lifetime(), 6);
        m.tick(50_000);
        assert_eq!(m.lifetime(), 7);
        m.tick(80_000);
        assert_eq!(m.lifetime(), 8);
        assert_eq!(lifetimes(&m), vec![1, 2, 3, 6, 7, 8]);
        assert_eq!(rewards.lock().unwrap().grants.len(), 1, "once");
    }
}
