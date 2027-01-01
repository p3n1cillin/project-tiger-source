// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later

//! # Rewards across the process boundary: the activity host's grant forwarder
//!
//! Stream M's `rewards::grant_activity_rewards` runs in `d1-responder`, beside the player store.
//! The activity host knows when an activity ends. This module carries the one across to the other
//! through the store's command file (`D1_STORE_CONTROL`, polled each second by the responder), one
//! line per character:
//!
//! ```text
//! grant CHARACTER ACTIVITY_HASH OUTCOME [page=PAGE] [engrams=1] [seed=SEED] [items=H1,H2,..] [source=WORD]
//! ```
//!
//! and, for the story arc's hand-off (stream O2; cine_reveal -> the Tower):
//!
//! ```text
//! handoff CHARACTER ACTIVITY_INDEX from=HASH hash=HASH
//! ```
//!
//! The grammar is `d1-responder`'s `rewards::remote` (the reader); both sides test the same lines.
//! `CHARACTER` is the client's 40-byte identity (`id:` + 80 hex digits, `join_request+0x10`,
//! [`d1_mp::identity::MemberIdentity`]: its character SOID is at `+0x18`), or an 8-byte key.
//!
//! **⭐ The function every reward path calls is [`GrantForwarder::forward`]** (stream K's unified
//! `ActivityRewards` trait should call it from its implementation):
//!
//! ```text
//! forwarder.forward(GrantTarget::Identity(identity_bytes), activity_hash, GrantOutcome::Completed, GrantDetails::default())
//! ```
//!
//! It never waits: the line is queued to a writer thread (a disk stall must not hold the
//! connection loop past the client's host-silence limit), so it returns at once. While the command file
//! can't be opened or the disk is full, the lines wait there in their order ([`GIVE_UP`], [`QUEUE`]); one the store may
//! have read a part of is never written again. A line that is lost is an error in the log, whole, to be given by hand. The host's one
//! rewards trait, [`crate::rewards::ActivityRewards`] (stream K), is implemented here over it, for
//! both of its callers: the script bridge (a `CharacterRef` holding the client's 40-byte identity)
//! and stream G's open world (a `CharacterRef::from_key` holding the 8-byte key).
//!
//! **When it is on**: [`GrantForwarder::from_env`] gives one when `D1_REWARDS=1`, `D1_STORE=1` and
//! `D1_STORE_CONTROL` are all set, the same knobs that make the responder apply a grant. Otherwise
//! the hosts keep their stubs (`NoRewards`, `LoggedRewards`) and nothing changes.

use std::io::Write;
use std::path::{Path, PathBuf};
use std::sync::mpsc::{sync_channel, Receiver, SyncSender, TrySendError};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

/// Raid loot as unsolicited pushes (private capture analysis, build 51539: no client claim): encounter loot and the chest go to
/// the store as `items=` grants. Default off.
pub const RAID_LOOT_PUSH_KNOB: &str = "D1_RAID_LOOT_PUSH";

/// How the activity ended for the character.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum GrantOutcome {
    Completed,
    Incomplete,
    Abandoned,
}

impl GrantOutcome {
    pub fn word(self) -> &'static str {
        match self {
            Self::Completed => "completed",
            Self::Incomplete => "incomplete",
            Self::Abandoned => "abandoned",
        }
    }
}

impl From<crate::rewards::ActivityOutcome> for GrantOutcome {
    fn from(o: crate::rewards::ActivityOutcome) -> Self {
        match o {
            crate::rewards::ActivityOutcome::Abandoned => Self::Abandoned,
            o if o.completed() => Self::Completed,
            _ => Self::Incomplete,
        }
    }
}

/// Who the grant is for.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum GrantTarget {
    /// The client's 40-byte identity (preferred: it names the character SOID).
    Identity(Vec<u8>),
    /// An 8-byte key: a character SOID, or the open world's key (the identity's first 8 bytes).
    Key(u64),
}

/// The optional parts of a grant.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct GrantDetails {
    /// The Cryptarch guide page (`rewards::ActivityOutcome::community_page` in the responder).
    pub page: Option<String>,
    /// Roll the placeholder end-of-activity engrams.
    pub engrams: bool,
    pub seed: Option<u64>,
    /// Item hashes to place (`items=H1,H2,...`, decimal): an encounter's loot or a raid chest
    /// (`D1_RAID_LOOT_PUSH`). Empty: no token.
    pub items: Vec<u32>,
    /// One word for the responder's log: `script`, `event:12:gold`, `chest`, ...
    pub source: Option<String>,
    /// ── stream R ── Reputation to add to the character's progressions, `rep=NAME:N` each: a
    /// Crucible match's faction (`faction_pvp`, `faction_event_iron_banner`) and its Trials card's
    /// ticket progressions. Applied by the responder only to the character the grant names.
    pub reputation: Vec<(String, u32)>,
}

pub fn target_word(target: &GrantTarget) -> Result<String, String> {
    Ok(match target {
        GrantTarget::Identity(b) if b.len() == d1_mp::identity::MemberIdentity::SIZE => {
            format!("id:{}", b.iter().map(|x| format!("{x:02x}")).collect::<String>())
        }
        GrantTarget::Identity(b) => return Err(format!("an identity is 40 bytes, got {}", b.len())),
        GrantTarget::Key(k) => format!("{k:#018x}"),
    })
}

/// ⭐ Stream O2: the control line for a story hand-off (`rewards::remote::parse_handoff` in the
/// responder): `handoff CHARACTER ACTIVITY_INDEX from=HASH hash=HASH`. The responder records the
/// completion of `from_hash` in the profile the client selects its next activity from, and the
/// next activity in the record.
/// The control line for a completion recorded at `activity_complete` (run fg2h): `completed TARGET
/// ACTIVITY_HASH`, the responder's `complete` for the player the identity names.
pub fn completed_line(target: &GrantTarget, activity_hash: u32) -> Result<String, String> {
    Ok(format!("completed {} {activity_hash:#010x}", target_word(target)?))
}

/// One of the lifecycle lines (run fg2j): `completed TARGET HASH aside` (the lab's remap stand-in),
/// `started TARGET HASH` (the join), `ended TARGET HASH` (a cinematic's 8).
pub fn lifecycle_line(word: &str, target: &GrantTarget, activity_hash: u32) -> Result<String, String> {
    Ok(match word {
        "aside" => format!("completed {} {activity_hash:#010x} aside", target_word(target)?),
        _ => format!("{word} {} {activity_hash:#010x}", target_word(target)?),
    })
}

pub fn target_of(character: &crate::rewards::CharacterRef) -> GrantTarget {
    if character.identity.len() == d1_mp::identity::MemberIdentity::SIZE {
        GrantTarget::Identity(character.identity.clone())
    } else {
        GrantTarget::Key(character.key())
    }
}

/// `D1_KILL_XP`: XP per enemy kill; unset, empty or 0 is off. The responder reads it too.
pub const KILL_XP_KNOB: &str = "D1_KILL_XP";

pub fn kill_xp_on(var: impl Fn(&str) -> Option<String>) -> bool {
    var(KILL_XP_KNOB).and_then(|v| v.trim().parse::<u32>().ok()).is_some_and(|n| n > 0)
}

/// `D1_ENEMY_DROPS`: kills are offered for a drop (`1`, or `all` in the lab). The responder reads it too.
pub const ENEMY_DROPS_KNOB: &str = "D1_ENEMY_DROPS";

pub fn enemy_drops_on(var: impl Fn(&str) -> Option<String>) -> bool {
    var(ENEMY_DROPS_KNOB).is_some_and(|v| matches!(v.trim(), "1" | "all"))
}

/// ` of=N,N`: the incidents of a kill report ([`crate::state::kill_facts`]); nothing for none.
fn of_word(of: &[u32]) -> String {
    if of.is_empty() { String::new() } else { format!(" of={}", of.iter().map(u32::to_string).collect::<Vec<_>>().join(",")) }
}

/// `drop CHARACTER SERIAL ID [of=N,N]`: one kill's report serial and the killer's u64 in it.
pub fn drop_line(target: &GrantTarget, serial: u32, id: u64, of: &[u32]) -> Result<String, String> {
    Ok(format!("drop {} {serial:#010x} {id:#018x}{}", target_word(target)?, of_word(of)))
}

/// `kill CHARACTER [count=N] [of=N,N]`: the responder pays `D1_KILL_XP` for N (1..=100) enemy kills.
pub fn kill_line(target: &GrantTarget, count: u32, of: &[u32]) -> Result<String, String> {
    if !(1..=100).contains(&count) {
        return Err(format!("a kill line takes 1 to 100 kills, got {count}"));
    }
    let who = target_word(target)?;
    Ok(if count == 1 { format!("kill {who}") } else { format!("kill {who} count={count}") } + &of_word(of))
}

/// `as CHARACTER discovered SUB`: a gold chest opened, or a Calcified Fragment found, for good.
pub fn discovered_line(target: &GrantTarget, sub: u16) -> Result<String, String> {
    Ok(format!("as {} discovered {sub}", target_word(target)?))
}

/// `as CHARACTER found SUB`: what the player's account found, by its byte in the account's field [10].
pub fn found_line(target: &GrantTarget, sub: u16) -> Result<String, String> {
    Ok(format!("as {} found {sub}", target_word(target)?))
}

/// `as CHARACTER medal NAME`: a strike medal or an Orb of Light, for the bounties that count them.
pub fn medal_line(target: &GrantTarget, name: &str, playlist: u32) -> Result<String, String> {
    let at = if playlist == 0 { String::new() } else { format!(" in={playlist:#010x}") };
    Ok(format!("as {} medal {name}{at}", target_word(target)?))
}

/// The words of a kill's incidents, from the responder's table.
pub fn kill_words(of: &[u32]) -> Vec<&'static str> {
    static K: std::sync::OnceLock<std::collections::HashMap<u32, Vec<&'static str>>> = std::sync::OnceLock::new();
    let kinds = K.get_or_init(|| {
        include_str!("../../d1-responder/data/social/kill-kinds.tsv").lines()
            .filter_map(|l| l.split_once('\t')).filter_map(|(i, words)| Some((i.parse().ok()?, words.split(',').collect()))).collect()
    });
    of.iter().filter_map(|i| kinds.get(i)).flatten().copied().collect()
}

/// What no report says of an enemy's defeat, as `of=` numbers beside the match's ([`crate::pvp_driver::kill_facts`]).
pub mod streak_facts {
    pub const THIRTIETH_IN_LIFE: u32 = 100_101;
    /// The last of so many within three seconds, with a weapon of the slot or with anything.
    pub const FIFTH_RAPID_HEAVY: u32 = 100_102;
    pub const THIRD_RAPID_SPECIAL: u32 = 100_103;
    pub const FIFTH_RAPID: u32 = 100_104;
    pub const TENTH_RAPID: u32 = 100_105;
}

/// A player's kills of enemies since they last died, and when the last ones of each rapid streak fell.
#[derive(Default)]
struct Streaks {
    life: u32,
    at: [std::collections::VecDeque<Instant>; 4],
}

impl Streaks {
    /// `(the word it has to have, how many, within so many seconds, the fact)`. The seconds are the bounties' own, but the last:
    /// "within a short duration" is all its text says, and 10 is ours.
    const RAPID: [(&'static str, usize, u64, u32); 4] = [
        ("heavy", 5, 3, streak_facts::FIFTH_RAPID_HEAVY),
        ("special", 3, 3, streak_facts::THIRD_RAPID_SPECIAL),
        ("", 5, 3, streak_facts::FIFTH_RAPID),
        ("", 10, 10, streak_facts::TENTH_RAPID),
    ];

    fn kill(&mut self, count: u32, words: &[&str], now: Instant) -> Vec<u32> {
        let was = self.life;
        self.life = was.saturating_add(count);
        let mut facts = Vec::new();
        if was < 30 && self.life >= 30 {
            facts.push(streak_facts::THIRTIETH_IN_LIFE);
        }
        for (at, (word, many, within, fact)) in self.at.iter_mut().zip(Self::RAPID) {
            if !word.is_empty() && !words.contains(&word) {
                continue;
            }
            at.retain(|t| now.saturating_duration_since(*t).as_secs_f64() <= within as f64);
            at.extend((0..count).map(|_| now));
            if at.len() >= many {
                at.clear();
                facts.push(fact);
            }
        }
        facts
    }
}

/// Every player's [`Streaks`], for all the forwarders of the process.
fn streaks() -> &'static Mutex<std::collections::HashMap<u64, Streaks>> {
    static S: std::sync::OnceLock<Mutex<std::collections::HashMap<u64, Streaks>>> = std::sync::OnceLock::new();
    S.get_or_init(Default::default)
}

/// `kill CHARACTER in=PLAYLIST [of=N,N]`: another Guardian, defeated in a Crucible match.
pub fn guardian_line(target: &GrantTarget, playlist: u32, of: &[u32]) -> Result<String, String> {
    Ok(format!("kill {} in={playlist:#010x}{}", target_word(target)?, of_word(of)))
}

pub fn handoff_line(target: &GrantTarget, next_index: u16, from_hash: u32, next_hash: u32) -> Result<String, String> {
    Ok(format!("handoff {} {next_index} from={from_hash:#010x} hash={next_hash:#010x}", target_word(target)?))
}

/// The control line for one grant.
pub fn grant_line(target: &GrantTarget, activity_hash: u32, outcome: GrantOutcome, d: &GrantDetails) -> Result<String, String> {
    let who = target_word(target)?;
    let word = |w: &str, what: &str| {
        if w.is_empty() || w.chars().any(char::is_whitespace) {
            Err(format!("{what} {w:?} must be one word"))
        } else {
            Ok(())
        }
    };
    let mut line = format!("grant {who} {activity_hash:#010x} {}", outcome.word());
    if let Some(p) = &d.page {
        word(p, "page")?;
        line += &format!(" page={p}");
    }
    if d.engrams {
        line += " engrams=1";
    }
    if let Some(s) = d.seed {
        line += &format!(" seed={s:#x}");
    }
    if !d.items.is_empty() {
        line += &format!(" items={}", d.items.iter().map(u32::to_string).collect::<Vec<_>>().join(","));
    }
    if let Some(s) = &d.source {
        word(s, "source")?;
        line += &format!(" source={s}");
    }
    for (name, n) in &d.reputation {
        word(name, "progression")?;
        if name.contains(':') {
            return Err(format!("progression {name:?} must not hold ':'"));
        }
        line += &format!(" rep={name}:{n}");
    }
    Ok(line)
}

/// `D1_ACTIVITY_ENGRAMS`: on with `1` (unset, empty or anything else: off).
fn activity_engrams_on() -> bool {
    std::env::var("D1_ACTIVITY_ENGRAMS").is_ok_and(|v| v.trim() == "1")
}

/// Whether a grant asks the responder to roll its end-of-activity engrams (`engrams=1`, the
/// responder's `loot.drop_chance` placeholder): with `D1_ACTIVITY_ENGRAMS` on, for a completed
/// activity, public event or patrol mission and a Crucible match played to its results (Private
/// Matches included: the host does not tell them apart yet). An activity ended incomplete or
/// abandoned rolls none, and a chest and a resource node keep their own loot. Off, no grant asks
/// (as before).
pub fn rolls_engrams(on: bool, outcome: &crate::rewards::ActivityOutcome) -> bool {
    use crate::rewards::ActivityOutcome as O;
    on && outcome.completed() && !matches!(outcome, O::Chest { .. } | O::ResourceNode { .. })
}

/// ── stream R ── A Crucible outcome as one log word: `crucible:won` / `crucible:lost`, then
/// `:mercy`, `:ib` (Iron Banner), `:place=N`, `:top=N` (on the own team), `:score=N`, `:assists=N`, `:rounds=N`, `:fireteam`,
/// `:kills=N:deaths=N:primary=N:best=N:podium=N` ([`crate::pvp_driver::CrucibleOutcome`]), in a mode with rounds
/// what its bounties count (`:teamkills=N:revives=N:wlt=WON-LOST-TIED:row=N:streaks=N`, [`crate::pvp_driver::Tally`]) and `:trials=W-L` (with `:flawless`, `:ended`).
pub fn crucible_source(c: &crate::pvp_driver::CrucibleOutcome) -> String {
    use crate::pvp_driver::{CardState, Faction};
    let mut s = format!("crucible:{}", if c.won { "won" } else { "lost" });
    if c.mercy {
        s += ":mercy";
    }
    if c.faction == Faction::IronBanner {
        s += ":ib";
    }
    s += &format!(":place={}:top={}:score={}:assists={}:rounds={}", c.place, c.team_place, c.score, c.assists, c.rounds);
    if c.fireteam {
        s += ":fireteam";
    }
    s += &format!(":kills={}:deaths={}:primary={}:best={}:podium={}", c.kills, c.deaths, c.primary, c.fireteam_place, c.podium);
    if let Some(t) = c.tally {
        s += &format!(":teamkills={}:revives={}:wlt={}-{}-{}:row={}:streaks={}", t.team_kills, t.revives, t.won, t.lost, t.tied, t.row, t.streaks);
    }
    if let Some(t) = c.trials {
        s += &format!(":trials={}-{}", t.wins, t.losses);
        match t.state {
            CardState::Complete { flawless: true } => s += ":flawless",
            CardState::Complete { flawless: false } => s += ":complete",
            CardState::Ended => s += ":ended",
            CardState::Continues => {}
        }
    }
    s
}

/// ── stream R ── The progressions a Crucible outcome adds to: the faction's reputation, and the
/// Trials card's wins and losses on the ticket progressions (`D1_AH_CRUCIBLE_TRIALS_TICKET`'s
/// prefix, `.wins` / `.losses`; the manifest names them `r1_s4_tickets.pvp.trials_of_osiris.*`).
pub fn crucible_reputation(c: &crate::pvp_driver::CrucibleOutcome) -> Vec<(String, u32)> {
    let mut v = Vec::new();
    if c.reputation > 0 {
        v.push((c.faction.progression().to_string(), c.reputation));
    }
    if let Some(t) = c.trials {
        let ticket = crate::pvp_driver::DriverConfig::from_vars(|k| std::env::var(k).ok()).trials_ticket;
        if t.wins_added > 0 {
            v.push((format!("{ticket}.wins"), u32::from(t.wins_added)));
        }
        if t.losses_added > 0 {
            v.push((format!("{ticket}.losses"), u32::from(t.losses_added)));
        }
    }
    v
}

fn open_append(path: &Path) -> std::io::Result<std::fs::File> {
    std::fs::OpenOptions::new().create(true).append(true).open(path)
}

/// How long the lines wait in all while nothing gets through, and how many of them. Both ours: a full disk or a held file
/// can be put right in that time, and a raid's kills fit.
const GIVE_UP: Duration = Duration::from_secs(300);
const QUEUE: usize = 4096;

/// Why a line is not in the command file.
#[derive(Debug)]
pub enum AppendFailure {
    /// Nothing of it is: it can be written again.
    NotWritten(std::io::Error),
    /// A part of it may be, and the store may have read that: written again it could pay twice.
    Unknown(std::io::Error),
}

impl std::fmt::Display for AppendFailure {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            Self::NotWritten(e) => write!(f, "nothing written: {e}"),
            Self::Unknown(e) => write!(f, "perhaps written in part: {e}"),
        }
    }
}

/// Append one line, once.
pub fn append_line(path: &Path, line: &str) -> Result<(), AppendFailure> {
    append_to(|| open_append(path), line)
}

fn append_to<W: Write>(open: impl FnOnce() -> std::io::Result<W>, line: &str) -> Result<(), AppendFailure> {
    use std::io::ErrorKind::{Interrupted, QuotaExceeded, StorageFull, WriteZero};
    let mut file = open().map_err(AppendFailure::NotWritten)?;
    let text = format!("{line}\n");
    let mut left = text.as_bytes();
    while !left.is_empty() {
        let e: std::io::Error = match file.write(left) {
            Ok(n @ 1..) => {
                left = &left[n..];
                continue;
            }
            Ok(0) => WriteZero.into(),
            Err(e) if e.kind() == Interrupted => continue,
            Err(e) => e,
        };
        // A full disk took nothing. Any other failure may have come after some of it was written.
        let nothing = left.len() == text.len() && matches!(e.kind(), StorageFull | QuotaExceeded);
        return Err(if nothing { AppendFailure::NotWritten(e) } else { AppendFailure::Unknown(e) });
    }
    Ok(())
}

/// The writer's thread: each line once, in the order they came. While nothing gets through it tries the oldest again, for
/// [`GIVE_UP`] in all; after that each line has one try, until one gets through.
fn write_lines(lines: Receiver<String>, mut append: impl FnMut(&str) -> Result<(), AppendFailure>, mut wait: impl FnMut(Duration)) {
    let mut waited = Duration::ZERO;
    let mut torn = false;
    for line in lines {
        let mut pause = Duration::from_millis(25);
        loop {
            // After a line that broke off, this one starts on a line of its own.
            let text = if torn { format!("\n{line}") } else { line.clone() };
            match append(&text) {
                Ok(()) => {
                    tracing::info!("⭐ rewards: forwarded to the store: {line}");
                    (waited, torn) = (Duration::ZERO, false);
                    break;
                }
                Err(AppendFailure::NotWritten(e)) if waited < GIVE_UP => {
                    if waited.is_zero() {
                        tracing::warn!("⛔ rewards: the store's command file takes nothing ({e}); trying again: {line}");
                    }
                    wait(pause);
                    waited += pause;
                    pause = (pause * 2).min(Duration::from_secs(1));
                }
                Err(e) => {
                    torn = torn || matches!(e, AppendFailure::Unknown(_));
                    tracing::error!("⛔ rewards: {e}: LOST, to be given by hand: {line}");
                    break;
                }
            }
        }
    }
}

/// ⭐ Forwards grants to the responder's store, off the caller's thread.
#[derive(Clone)]
pub struct GrantForwarder {
    path: PathBuf,
    tx: Arc<Mutex<SyncSender<String>>>,
    /// `D1_KILL_XP` is on: enemy kills are forwarded.
    kill_xp: bool,
    /// `D1_ENEMY_DROPS` is on: kills are offered for a drop.
    drops: bool,
}

impl std::fmt::Debug for GrantForwarder {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("GrantForwarder").field("path", &self.path).finish()
    }
}

impl GrantForwarder {
    /// A forwarder writing to `path` (the responder's `D1_STORE_CONTROL`).
    pub fn new(path: impl Into<PathBuf>) -> Self {
        let path = path.into();
        let (tx, rx) = sync_channel::<String>(QUEUE);
        let at = path.clone();
        std::thread::Builder::new()
            .name("grant-forward".into())
            .spawn(move || write_lines(rx, |line| append_line(&at, line), std::thread::sleep))
            .expect("spawn the grant writer");
        Self { path, tx: Arc::new(Mutex::new(tx)), kill_xp: kill_xp_on(|k| std::env::var(k).ok()), drops: enemy_drops_on(|k| std::env::var(k).ok()) }
    }

    /// `D1_REWARDS=1` with the store on (`D1_STORE=1`) and its command file (`D1_STORE_CONTROL`):
    /// the knobs under which the responder applies a grant. `None` otherwise.
    pub fn from_vars(var: impl Fn(&str) -> Option<String>) -> Option<Self> {
        let on = |k: &str| var(k).is_some_and(|v| v.trim() == "1");
        let control = var("D1_STORE_CONTROL").filter(|p| !p.trim().is_empty())?;
        (on("D1_REWARDS") && on("D1_STORE")).then(|| Self::new(control))
    }

    pub fn from_env() -> Option<Self> {
        Self::from_vars(|k| std::env::var(k).ok())
    }

    /// `D1_RAID_LOOT_PUSH=1` on top of [`Self::from_vars`]: the forwarder that carries a raid's
    /// encounter loot and chest (private capture analysis, build 51539: pushed unsolicited, no client claim). `None` when
    /// the knob is off (the default).
    pub fn loot_push_from_vars(var: impl Fn(&str) -> Option<String>) -> Option<Self> {
        if !var(RAID_LOOT_PUSH_KNOB).is_some_and(|v| v.trim() == "1") {
            return None;
        }
        Self::from_vars(var)
    }

    pub fn loot_push_from_env() -> Option<Self> {
        Self::loot_push_from_vars(|k| std::env::var(k).ok())
    }

    /// Forward one encounter's loot (or, with an empty `encounter`, the raid's chest) to one
    /// character: a completed `grant` with `items=` and `source=encounter:<id>` (`source=chest`
    /// for the chest). Nothing is sent without items.
    pub fn forward_loot(&self, character: &crate::rewards::CharacterRef, activity_hash: u32, encounter: &str, items: &[u32], page: Option<String>) -> Result<(), String> {
        if items.is_empty() {
            return Ok(());
        }
        let source = if encounter.is_empty() { "chest".to_string() } else { format!("encounter:{encounter}") };
        self.forward(
            target_of(character),
            activity_hash,
            GrantOutcome::Completed,
            GrantDetails { page, items: items.to_vec(), source: Some(source), ..GrantDetails::default() },
        )
    }

    /// Tests: replaces the `D1_ENEMY_DROPS` knob.
    pub fn with_enemy_drops(mut self, on: bool) -> Self {
        self.drops = on;
        self
    }

    /// Tests: replaces the `D1_KILL_XP` knob.
    pub fn with_kill_xp(mut self, on: bool) -> Self {
        self.kill_xp = on;
        self
    }

    pub fn path(&self) -> &Path {
        &self.path
    }

    /// ⭐ **The call.** Queue one character's grant for the responder and return at once.
    pub fn forward(&self, target: GrantTarget, activity_hash: u32, outcome: GrantOutcome, details: GrantDetails) -> Result<(), String> {
        let line = grant_line(&target, activity_hash, outcome, &details)?;
        self.send(line)
    }

    /// Queue any control line (a grant, a hand-off) for the store; returns at once, also when the queue is full.
    pub fn send(&self, line: String) -> Result<(), String> {
        let (line, why) = match self.tx.lock().map_err(|_| "the grant writer is poisoned".to_string())?.try_send(line) {
            Ok(()) => return Ok(()),
            Err(TrySendError::Full(line)) => (line, "too many wait for the store's command file"),
            Err(TrySendError::Disconnected(line)) => (line, "the grant writer stopped"),
        };
        tracing::error!("⛔ rewards: {why}: LOST, to be given by hand: {line}");
        Err(why.into())
    }
}

/// The host's one rewards trait. A 40-byte `CharacterRef` (the script bridge's joined client) is
/// sent as the identity; anything else (stream G's 8-byte key) as the key.
impl crate::rewards::ActivityRewards for GrantForwarder {
    fn grant_activity_rewards(
        &mut self,
        character: &crate::rewards::CharacterRef,
        activity_hash: u32,
        outcome: &crate::rewards::ActivityOutcome,
    ) -> Result<(), String> {
        use crate::rewards::ActivityOutcome as O;
        let source = match outcome {
            O::Completed | O::EndedIncomplete | O::Abandoned => "script".to_string(),
            O::PublicEvent { event_id, tier, .. } => match tier {
                Some(t) => format!("event:{event_id}:{}", format!("{t:?}").to_lowercase()),
                None => format!("event:{event_id}"),
            },
            O::PatrolMission { beacon } => format!("patrol:{beacon:#x}"),
            O::Chest { bundle, index } => format!("chest:{bundle:#x}:{index}"),
            O::ResourceNode { bundle, index } => format!("node:{bundle:#x}:{index}"),
            O::Crucible(c) => crucible_source(c),
        };
        let reputation = match outcome {
            O::Crucible(c) => crucible_reputation(c),
            _ => Vec::new(),
        };
        let target = if character.identity.len() == d1_mp::identity::MemberIdentity::SIZE {
            GrantTarget::Identity(character.identity.clone())
        } else {
            GrantTarget::Key(character.key())
        };
        let engrams = rolls_engrams(activity_engrams_on(), outcome);
        self.forward(target, activity_hash, (*outcome).into(), GrantDetails { source: Some(source), reputation, engrams, ..GrantDetails::default() })
    }

    /// ⭐ Stream O2: the hand-off goes out as a `handoff` line, after the activity's grant (the
    /// writer keeps their order), so the responder records the completion and the next activity
    /// before the client reaches the end.
    fn activity_hand_off(
        &mut self,
        character: &crate::rewards::CharacterRef,
        from_hash: u32,
        next_index: u16,
        next_hash: u32,
    ) -> Result<(), String> {
        let target = if character.identity.len() == d1_mp::identity::MemberIdentity::SIZE {
            GrantTarget::Identity(character.identity.clone())
        } else {
            GrantTarget::Key(character.key())
        };
        let line = handoff_line(&target, next_index, from_hash, next_hash)?;
        tracing::info!("rewards: {from_hash:#010x} hands off to activity {next_index} ({next_hash:#010x}) for {character:?}");
        self.send(line)
    }

    /// Run fg2h: the completion goes to the store at `activity_complete`, ahead of the grant.
    fn activity_completed(&mut self, character: &crate::rewards::CharacterRef, activity_hash: u32) -> Result<(), String> {
        let target = if character.identity.len() == d1_mp::identity::MemberIdentity::SIZE {
            GrantTarget::Identity(character.identity.clone())
        } else {
            GrantTarget::Key(character.key())
        };
        let line = completed_line(&target, activity_hash)?;
        tracing::info!("rewards: {activity_hash:#010x} completed for {character:?}: the store records it now");
        self.send(line)
    }

    fn activity_completed_aside(&mut self, character: &crate::rewards::CharacterRef, activity_hash: u32) -> Result<(), String> {
        tracing::info!("rewards: {activity_hash:#010x} completed aside for {character:?} (lab stand-in)");
        self.send(lifecycle_line("aside", &target_of(character), activity_hash)?)
    }

    fn activity_started(&mut self, character: &crate::rewards::CharacterRef, activity_hash: u32) -> Result<(), String> {
        tracing::info!("rewards: {activity_hash:#010x} served to {character:?}: the store names it the current activity");
        self.send(lifecycle_line("started", &target_of(character), activity_hash)?)
    }

    fn activity_ended(&mut self, character: &crate::rewards::CharacterRef, activity_hash: u32) -> Result<(), String> {
        tracing::info!("rewards: {activity_hash:#010x} ended for {character:?}: the store resets the current activity");
        self.send(lifecycle_line("ended", &target_of(character), activity_hash)?)
    }
    fn wrath_cache(&mut self, character: &crate::rewards::CharacterRef, activity_hash: u32) -> Result<(), String> {
        self.send(lifecycle_line("wrath-cache", &target_of(character), activity_hash)?)
    }

    fn subclass_earned(&mut self, character: &crate::rewards::CharacterRef, activity_hash: u32) -> Result<(), String> {
        tracing::info!("rewards: {activity_hash:#010x}: {character:?} has earned the subclass");
        self.send(lifecycle_line("subclass", &target_of(character), activity_hash)?)
    }
    fn tutorial_special_weapon(&mut self, character: &crate::rewards::CharacterRef) -> Result<(), String> {
        tracing::info!("rewards: the loot cache: {character:?}'s class special weapon (F49)");
        self.send(special_weapon_line(&target_of(character))?)
    }
    fn enemy_killed(&mut self, character: &crate::rewards::CharacterRef, count: u32, of: &[u32]) -> Result<(), String> {
        if !self.kill_xp {
            return Ok(());
        }
        let count = count.clamp(1, 100);
        let mut of = of.to_vec();
        if let Ok(mut all) = streaks().lock() {
            of.extend(all.entry(character.key()).or_default().kill(count, &kill_words(&of), Instant::now()));
        }
        self.send(kill_line(&target_of(character), count, &of)?)
    }
    fn discovered(&mut self, character: &crate::rewards::CharacterRef, sub: u16) -> Result<(), String> {
        self.send(discovered_line(&target_of(character), sub)?)
    }
    fn found(&mut self, character: &crate::rewards::CharacterRef, sub: u16) -> Result<(), String> {
        self.send(found_line(&target_of(character), sub)?)
    }
    fn medal(&mut self, character: &crate::rewards::CharacterRef, name: &str, playlist: u32) -> Result<(), String> {
        if !self.kill_xp {
            return Ok(());
        }
        if name == "died" {
            if let Ok(mut all) = streaks().lock() {
                all.remove(&character.key());
            }
        }
        self.send(medal_line(&target_of(character), name, playlist)?)
    }
    fn guardian_defeated(&mut self, character: &crate::rewards::CharacterRef, playlist: u32, of: &[u32]) -> Result<(), String> {
        if !self.kill_xp {
            return Ok(());
        }
        self.send(guardian_line(&target_of(character), playlist, of)?)
    }
    fn enemy_drop(&mut self, character: &crate::rewards::CharacterRef, serial: u32, id: u64, of: &[u32]) -> Result<(), String> {
        if !self.drops {
            return Ok(());
        }
        self.send(drop_line(&target_of(character), serial, id, of)?)
    }
    fn patrol_mission(&mut self, character: &crate::rewards::CharacterRef, reputation: u32, glimmer: u32, xp: u32, coins: u32) -> Result<(), String> {
        self.send(patrol_line(&target_of(character), reputation, glimmer, xp, coins)?)
    }

    fn public_event(&mut self, character: &crate::rewards::CharacterRef, tier: crate::open_world::EventTier, material: Option<u32>) -> Result<(), String> {
        self.send(event_line(&target_of(character), tier, material)?)
    }

    fn item_presented(&mut self, character: &crate::rewards::CharacterRef, item: u32) -> Result<(), String> {
        self.send(spend_line(&target_of(character), item)?)
    }

    fn arena(&mut self, character: &crate::rewards::CharacterRef, prize: &str, caller: bool) -> Result<(), String> {
        self.send(arena_line(&target_of(character), prize, caller)?)
    }

    fn gathered(&mut self, character: &crate::rewards::CharacterRef, stacks: &[(u32, u32)]) -> Result<(), String> {
        if stacks.is_empty() {
            return Ok(());
        }
        self.send(stacks_line(&target_of(character), stacks, "gathered")?)
    }

    fn prison_chest(&mut self, character: &crate::rewards::CharacterRef, activity: u32) -> Result<(), String> {
        self.send(prison_chest_line(&target_of(character), activity)?)
    }

    fn hoard(&mut self, character: &crate::rewards::CharacterRef, world: &str) -> Result<(), String> {
        self.send(hoard_line(&target_of(character), world)?)
    }

    fn gold_chest(&mut self, character: &crate::rewards::CharacterRef, planet: crate::open_world::Destination, sub: u16) -> Result<(), String> {
        gold_chest_line(&target_of(character), planet, sub)?.map_or(Ok(()), |line| self.send(line))
    }

    fn prison_round(&mut self, character: &crate::rewards::CharacterRef, round: u32) -> Result<(), String> {
        self.send(prison_round_line(&target_of(character), round)?)
    }

    fn lighthouse_chest(&mut self, character: &crate::rewards::CharacterRef, items: &[u32], stacks: &[(u32, u32)]) -> Result<(), String> {
        const SOURCE: &str = "lighthouse"; // `investment::trials::CHEST` in the responder
        if !items.is_empty() {
            let details = GrantDetails { items: items.to_vec(), source: Some(SOURCE.into()), ..GrantDetails::default() };
            self.forward(target_of(character), 0, GrantOutcome::Completed, details)?;
        }
        if !stacks.is_empty() {
            self.send(stacks_line(&target_of(character), stacks, SOURCE)?)?;
        }
        Ok(())
    }
}

/// The control line for an opened chest's or node's stacks: `grant CHARACTER 0x00000000 completed stacks=ITEM:N,.. source=SOURCE`.
pub fn stacks_line(target: &GrantTarget, stacks: &[(u32, u32)], source: &str) -> Result<String, String> {
    let list = stacks.iter().map(|(item, n)| format!("{item}:{n}")).collect::<Vec<_>>().join(",");
    Ok(format!("grant {} 0x00000000 completed stacks={list} source={source}", target_word(target)?))
}

/// The control line for the Prison's large chest: `grant CHARACTER ACTIVITY completed source=prison-chest chest=prison`.
pub fn prison_chest_line(target: &GrantTarget, activity: u32) -> Result<String, String> {
    Ok(format!("grant {} {activity:#010x} completed source=prison-chest chest=prison", target_word(target)?))
}

/// The control line for a Strike Hoard: `grant CHARACTER 0x00000000 completed source=strike-hoard chest=hoard:WORLD`.
pub fn hoard_line(target: &GrantTarget, world: &str) -> Result<String, String> {
    Ok(format!("grant {} 0x00000000 completed source=strike-hoard chest=hoard:{world}", target_word(target)?))
}

/// The control line for a gold chest: `grant CHARACTER 0x00000000 completed source=gold-chest chest=gold:PLANET:SUB`. None for a
/// planet without any.
pub fn gold_chest_line(target: &GrantTarget, planet: crate::open_world::Destination, sub: u16) -> Result<Option<String>, String> {
    use crate::open_world::Destination;
    let planet = match planet {
        Destination::Earth => "earth",
        Destination::Moon => "moon",
        Destination::Venus => "venus",
        Destination::Mars => "mars",
        Destination::Dreadnaught | Destination::Plaguelands => return Ok(None),
    };
    Ok(Some(format!("grant {} 0x00000000 completed source=gold-chest chest=gold:{planet}:{sub}", target_word(target)?)))
}

/// The control line for a public event: `grant CHARACTER 0x00000000 completed source=public-event event=TIER:MATERIAL`. What a
/// tier pays is the store's to say (`rewards::public_event` in the responder: the day's first gold one pays more).
pub fn event_line(target: &GrantTarget, tier: crate::open_world::EventTier, material: Option<u32>) -> Result<String, String> {
    use crate::open_world::EventTier;
    let tier = match tier {
        EventTier::Bronze => "bronze",
        EventTier::Silver => "silver",
        EventTier::Gold => "gold",
    };
    let material = material.map_or(String::new(), |m| format!(":{m}"));
    Ok(format!("grant {} 0x00000000 completed source=public-event event={tier}{material}", target_word(target)?))
}

/// The control line for a won round of the Prison of Elders. The experience and Variks' reputation are Project Golden Age's
/// readings of the original (rounds 2 to 5; the first is its own guess), flat for every level. Skolas' level has a sixth
/// round, paid as the fifth: ours.
pub fn prison_round_line(target: &GrantTarget, round: u32) -> Result<String, String> {
    const XP: [u32; 5] = [100, 200, 400, 700, 1200];
    let xp = XP[(round.max(1) as usize - 1).min(4)];
    let reputation = if round >= 5 { 25 } else { 10 };
    Ok(format!("grant {} 0x00000000 completed rep=r1_s3_factions_fallen:{reputation} xp={xp} source=prison-round", target_word(target)?))
}

/// The control line for an item somebody presented: `spend CHARACTER ITEM`.
pub fn spend_line(target: &GrantTarget, item: u32) -> Result<String, String> {
    Ok(format!("spend {} {item}", target_word(target)?))
}

/// The control line for a won fight that was called with an item: `grant CHARACTER 0x00000000 completed source=arena
/// arena=PRIZE[:summoner]` (`rewards::arena` in the responder says what it pays).
pub fn arena_line(target: &GrantTarget, prize: &str, caller: bool) -> Result<String, String> {
    if prize.is_empty() || !prize.bytes().all(|b| b.is_ascii_alphanumeric() || b == b':' || b == b'_') {
        return Err(format!("{prize:?} is no prize"));
    }
    Ok(format!("grant {} 0x00000000 completed source=arena arena={prize}{}", target_word(target)?, if caller { ":summoner" } else { "" }))
}

/// The control line for a finished patrol mission: `grant CHARACTER 0x00000000 completed rep=faction_fotc_vanguard:N
/// stacks=GLIMMER:N[,STRANGE_COIN:N] xp=N source=patrol`.
pub fn patrol_line(target: &GrantTarget, reputation: u32, glimmer: u32, xp: u32, coins: u32) -> Result<String, String> {
    let coins = if coins > 0 { format!(",{}:{coins}", crate::gather::STRANGE_COIN) } else { String::new() };
    Ok(format!(
        "grant {} 0x00000000 completed rep=faction_fotc_vanguard:{reputation} stacks={}:{glimmer}{coins} xp={xp} source=patrol",
        target_word(target)?,
        crate::gather::GLIMMER
    ))
}

/// F49: the loot cache's grant, `grant CHARACTER 0x00000000 completed source=chest
/// item=tutorial-special` (`rewards::remote` in the responder picks the class's weapon).
pub fn special_weapon_line(target: &GrantTarget) -> Result<String, String> {
    Ok(format!("grant {} 0x00000000 completed source=chest item=tutorial-special", target_word(target)?))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_public_events_line_is_the_one_the_responder_reads() {
        use crate::open_world::EventTier::{Bronze, Gold};
        let who = GrantTarget::Key(0xD100_0000_0000_0101);
        // The same line is parsed in the responder's `rewards::remote` tests.
        assert_eq!(event_line(&who, Gold, Some(2_882_093_969)).unwrap(), "grant 0xd100000000000101 0x00000000 completed source=public-event event=gold:2882093969");
        assert_eq!(event_line(&who, Bronze, None).unwrap(), "grant 0xd100000000000101 0x00000000 completed source=public-event event=bronze");
        assert_eq!(prison_chest_line(&who, 0x8aa7_cde7).unwrap(), "grant 0xd100000000000101 0x8aa7cde7 completed source=prison-chest chest=prison");
        assert_eq!(hoard_line(&who, "strike_overlord").unwrap(), "grant 0xd100000000000101 0x00000000 completed source=strike-hoard chest=hoard:strike_overlord");
        let gold = gold_chest_line(&who, crate::open_world::Destination::Earth, 276).unwrap().unwrap();
        assert_eq!(gold, "grant 0xd100000000000101 0x00000000 completed source=gold-chest chest=gold:earth:276");
        assert_eq!(gold_chest_line(&who, crate::open_world::Destination::Dreadnaught, 276).unwrap(), None);
    }

    #[test]
    fn a_prison_round_pays_by_its_number() {
        let line = |round| prison_round_line(&GrantTarget::Key(0xD100_0000_0000_0101), round).unwrap();
        assert_eq!(line(2), "grant 0xd100000000000101 0x00000000 completed rep=r1_s3_factions_fallen:10 xp=200 source=prison-round");
        assert!(line(5).contains("fallen:25 xp=1200 ") && line(6) == line(5) && line(0) == line(1));
    }

    #[test]
    fn an_arenas_lines_are_the_ones_the_responder_reads() {
        let who = GrantTarget::Key(0xD100_0000_0000_0101);
        // The same lines are parsed in the responder's `player_store` and `rewards::remote` tests.
        assert_eq!(spend_line(&who, 342_707_701).unwrap(), "spend 0xd100000000000101 342707701");
        assert_eq!(arena_line(&who, "court:3", true).unwrap(), "grant 0xd100000000000101 0x00000000 completed source=arena arena=court:3:summoner");
        assert_eq!(arena_line(&who, "court:1", false).unwrap(), "grant 0xd100000000000101 0x00000000 completed source=arena arena=court:1");
        assert!(arena_line(&who, "court:1 xp=9", false).is_err());
    }

    #[test]
    fn a_patrol_mission_is_one_grant_line() {
        assert_eq!(
            patrol_line(&GrantTarget::Key(0xD100_0000_0000_0101), 40, 50, 250, 0).unwrap(),
            "grant 0xd100000000000101 0x00000000 completed rep=faction_fotc_vanguard:40 stacks=3159615086:50 xp=250 source=patrol"
        );
        assert!(patrol_line(&GrantTarget::Key(1), 100, 500, 750, 2).unwrap().contains(" stacks=3159615086:500,1738186005:2 xp=750 "));
    }

    /// What the writer does with `lines` when `append` answers them: the tries it made, and how long it waited.
    fn written(lines: &[&str], append: impl FnMut(&str) -> Result<(), AppendFailure>) -> Duration {
        let (tx, rx) = sync_channel(lines.len());
        lines.iter().for_each(|l| tx.send(l.to_string()).unwrap());
        drop(tx);
        let mut waited = Duration::ZERO;
        write_lines(rx, append, |d| waited += d);
        waited
    }

    /// A disk that is full `full` times, then takes what it is given.
    struct Disk<'a> {
        full: &'a mut u32,
        file: &'a mut Vec<u8>,
    }
    impl Write for Disk<'_> {
        fn write(&mut self, b: &[u8]) -> std::io::Result<usize> {
            if *self.full > 0 {
                *self.full -= 1;
                return Err(std::io::ErrorKind::StorageFull.into());
            }
            self.file.write(b)
        }
        fn flush(&mut self) -> std::io::Result<()> {
            Ok(())
        }
    }

    #[test]
    fn a_reward_that_cannot_be_written_the_first_time_arrives_exactly_once() {
        let (mut held, mut full, mut file) = (3, 40, Vec::new());
        written(&["one", "two"], |line| {
            append_to(|| {
                if held > 0 {
                    held -= 1;
                    return Err(std::io::ErrorKind::PermissionDenied.into());
                }
                Ok(Disk { full: &mut full, file: &mut file })
            }, line)
        });
        assert_eq!((held, full), (0, 0), "the file was held by another program, then the disk was full");
        assert_eq!(String::from_utf8(file).unwrap(), "one\ntwo\n");
    }

    /// The same with a real file, and through the forwarder: another program has a folder where the file belongs.
    #[test]
    fn the_forwarder_waits_for_its_file() {
        let dir = std::env::temp_dir().join(format!("d1-forward-late-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        let path = dir.join("store-control.txt");
        std::fs::create_dir_all(&path).unwrap();
        let f = GrantForwarder::new(&path);
        f.send("one".into()).unwrap();
        f.send("two".into()).unwrap();
        std::thread::sleep(Duration::from_millis(200)); // longer than the three quick tries it once had
        std::fs::remove_dir(&path).unwrap();
        assert_eq!(wait_for(&path, 2), "one\ntwo\n");
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn lines_are_given_up_in_the_end_and_the_next_that_gets_through_ends_it() {
        let (mut tries, mut file) = (std::collections::BTreeMap::<String, u32>::new(), Vec::new());
        let waited = written(&["one", "two", "three", "four"], |line| {
            *tries.entry(line.into()).or_default() += 1;
            if matches!(line, "one" | "two") {
                return Err(AppendFailure::NotWritten(std::io::ErrorKind::NotFound.into()));
            }
            append_to(|| Ok(&mut file), line)
        });
        assert!(waited >= GIVE_UP && waited < GIVE_UP + Duration::from_secs(2), "{waited:?}");
        assert!(tries["one"] > 100);
        assert_eq!((tries["two"], tries["three"], tries["four"]), (1, 1, 1), "one try each when it has waited long enough");
        assert_eq!(file, b"three\nfour\n");
    }

    #[test]
    fn a_line_that_broke_off_is_never_written_again() {
        struct Partial<'a>(&'a mut Vec<u8>, bool);
        impl Write for Partial<'_> {
            fn write(&mut self, b: &[u8]) -> std::io::Result<usize> {
                if self.1 {
                    return Err(std::io::ErrorKind::StorageFull.into());
                }
                self.1 = true;
                self.0.write(&b[..2])
            }
            fn flush(&mut self) -> std::io::Result<()> {
                Ok(())
            }
        }
        let (mut opens, mut file) = (0, Vec::new());
        let waited = written(&["one", "two", "three"], |line| {
            opens += 1;
            if opens == 1 { append_to(|| Ok(Partial(&mut file, false)), line) } else { append_to(|| Ok(&mut file), line) }
        });
        assert_eq!((opens, waited), (3, Duration::ZERO));
        assert_eq!(String::from_utf8(file).unwrap(), "on\ntwo\nthree\n", "and the next one is whole");
        // An error that is no full disk says nothing about what was written.
        struct Broken;
        impl Write for Broken {
            fn write(&mut self, _: &[u8]) -> std::io::Result<usize> {
                Err(std::io::ErrorKind::BrokenPipe.into())
            }
            fn flush(&mut self) -> std::io::Result<()> {
                Ok(())
            }
        }
        assert!(matches!(append_to(|| Ok(Broken), "one"), Err(AppendFailure::Unknown(_))));
    }

    #[test]
    fn a_full_queue_refuses_at_once() {
        let (tx, rx) = sync_channel(1);
        let f = GrantForwarder { path: PathBuf::new(), tx: Arc::new(Mutex::new(tx)), kill_xp: false, drops: false };
        f.send("one".into()).unwrap();
        assert!(f.send("two".into()).unwrap_err().contains("too many wait"));
        assert_eq!(rx.recv().unwrap(), "one");
        f.send("three".into()).unwrap();
        drop(rx);
        assert!(f.send("four".into()).unwrap_err().contains("stopped"));
    }

    use crate::rewards::{ActivityOutcome, ActivityRewards, CharacterRef, EventTier};

    #[test]
    fn end_of_activity_engrams_follow_the_switch_and_skip_chests_nodes_and_unfinished_runs() {
        let crucible = ActivityOutcome::Crucible(crate::pvp_driver::CrucibleOutcome {
            playlist: 0, won: false, mercy: false, place: 4, team_place: 1, fireteam: false, fireteam_place: 1, podium: 0, kills: 0, deaths: 0, primary: 0, score: 0, assists: 0, rounds: 0, faction: crate::pvp_driver::Faction::Crucible,
            reputation: 0, level_advantages: false, trials: None, tally: None,
        });
        for o in [ActivityOutcome::Completed, ActivityOutcome::PatrolMission { beacon: 1 }, crucible,
                  ActivityOutcome::PublicEvent { event_id: 1, completed: true, tier: None }] {
            assert!(rolls_engrams(true, &o), "{o:?}");
            assert!(!rolls_engrams(false, &o), "off: {o:?}");
        }
        for o in [ActivityOutcome::EndedIncomplete, ActivityOutcome::Abandoned, ActivityOutcome::Chest { bundle: 1, index: 0 },
                  ActivityOutcome::ResourceNode { bundle: 1, index: 0 }, ActivityOutcome::PublicEvent { event_id: 1, completed: false, tier: None }] {
            assert!(!rolls_engrams(true, &o), "{o:?}");
        }
    }

    fn identity() -> Vec<u8> {
        let mut b = vec![0u8; 40];
        b[..8].copy_from_slice(&[1, 2, 3, 4, 5, 6, 7, 8]);
        b[0x10..0x18].copy_from_slice(&0xD100_0000_0000_0001u64.to_le_bytes());
        b[0x18..0x20].copy_from_slice(&0xD100_0000_0000_0101u64.to_le_bytes());
        b
    }

    /// The lines `d1-responder`'s `rewards::remote` tests read (keep the two in step).
    #[test]
    fn lines_follow_the_responders_grammar() {
        assert_eq!(special_weapon_line(&GrantTarget::Key(0xD100_0000_0000_0101)).unwrap(),
                   "grant 0xd100000000000101 0x00000000 completed source=chest item=tutorial-special",
                   "rewards::remote::tests::an_item_grant_line_round_trips reads it");
        let d = GrantDetails { page: Some("siva-crisis-heroic-strike-playlist".into()), engrams: true, seed: Some(0xD1F0), source: Some("script".into()), items: Vec::new(), reputation: Vec::new() };
        assert_eq!(
            grant_line(&GrantTarget::Key(0xD100_0000_0000_0101), 0x0BBD_0E26, GrantOutcome::Completed, &d).unwrap(),
            "grant 0xd100000000000101 0x0bbd0e26 completed page=siva-crisis-heroic-strike-playlist engrams=1 seed=0xd1f0 source=script"
        );
        let id = grant_line(&GrantTarget::Identity(identity()), 12345, GrantOutcome::Abandoned, &GrantDetails::default()).unwrap();
        assert!(id.starts_with("grant id:0102030405060708") && id.ends_with(" 0x00003039 abandoned"), "{id}");
        assert_eq!(d1_mp::identity::MemberIdentity::parse(&identity()).unwrap().character.0, 0xD100_0000_0000_0101);
        assert!(grant_line(&GrantTarget::Identity(vec![0; 8]), 1, GrantOutcome::Completed, &GrantDetails::default()).is_err());
        assert_eq!(handoff_line(&GrantTarget::Key(0xD100_0000_0000_0101), 0, 0x6EAF_0959, 0x8AE8_DA69).unwrap(),
                   "handoff 0xd100000000000101 0 from=0x6eaf0959 hash=0x8ae8da69", "rewards::remote::tests::handoff_lines_round_trip reads it");
        let spaced = GrantDetails { source: Some("two words".into()), ..GrantDetails::default() };
        assert!(grant_line(&GrantTarget::Key(1), 1, GrantOutcome::Completed, &spaced).is_err());
        // Stream R: reputation tokens (rewards::remote::tests::crucible_lines_carry_reputation reads them).
        let rep = GrantDetails { source: Some("crucible:won:ib:place=1".into()), reputation: vec![("faction_event_iron_banner".into(), 150)], ..GrantDetails::default() };
        assert_eq!(
            grant_line(&GrantTarget::Key(0xD100_0000_0000_0101), 0x0BBD_0E26, GrantOutcome::Completed, &rep).unwrap(),
            "grant 0xd100000000000101 0x0bbd0e26 completed source=crucible:won:ib:place=1 rep=faction_event_iron_banner:150"
        );
        // Raid loot: items= after seed= and before source=, omitted when empty.
        let loot = GrantDetails { items: vec![101, 202, 4_000_000_000], source: Some("encounter:the-abyss".into()), ..GrantDetails::default() };
        assert_eq!(
            grant_line(&GrantTarget::Key(0xD100_0000_0000_0101), 0x0BBD_0E26, GrantOutcome::Completed, &loot).unwrap(),
            "grant 0xd100000000000101 0x0bbd0e26 completed items=101,202,4000000000 source=encounter:the-abyss",
            "rewards::remote::tests::a_loot_line_round_trips reads it"
        );
        let bad = GrantDetails { reputation: vec![("a:b".into(), 1)], ..GrantDetails::default() };
        assert!(grant_line(&GrantTarget::Key(1), 1, GrantOutcome::Completed, &bad).is_err());
    }

    #[test]
    fn a_crucible_outcome_goes_out_with_its_reputation_and_card() {
        use crate::pvp_driver::{CardState, CrucibleOutcome, Faction, TrialsCard};
        let card = TrialsCard { wins: 9, losses: 0, state: CardState::Complete { flawless: true }, wins_added: 1, losses_added: 0, rewards_reached: 3 };
        let o = CrucibleOutcome { playlist: 0x1234, won: true, mercy: false, place: 2, team_place: 1, fireteam: true, fireteam_place: 1, podium: 2, score: 1500, kills: 12, deaths: 3, primary: 9, assists: 4, rounds: 5, faction: Faction::Crucible, reputation: 100, level_advantages: true, trials: Some(card), tally: None };
        let tally = crate::pvp_driver::Tally { team_kills: 15, revives: 1, won: 5, lost: 2, tied: 0, row: 3, streaks: 2 };
        let with = crucible_source(&CrucibleOutcome { tally: Some(tally), ..o });
        assert!(with.ends_with(":rounds=5:fireteam:kills=12:deaths=3:primary=9:best=1:podium=2:teamkills=15:revives=1:wlt=5-2-0:row=3:streaks=2:trials=9-0:flawless"), "{with}");
        assert_eq!(crucible_source(&o), "crucible:won:place=2:top=1:score=1500:assists=4:rounds=5:fireteam:kills=12:deaths=3:primary=9:best=1:podium=2:trials=9-0:flawless");
        assert_eq!(
            crucible_reputation(&o),
            vec![("faction_pvp".to_string(), 100), ("r1_s4_tickets.pvp.trials_of_osiris.wins".to_string(), 1)]
        );
        let lost = CrucibleOutcome { won: false, mercy: true, faction: Faction::IronBanner, reputation: 0, trials: None, ..o };
        assert_eq!(crucible_source(&lost), "crucible:lost:mercy:ib:place=2:top=1:score=1500:assists=4:rounds=5:fireteam:kills=12:deaths=3:primary=9:best=1:podium=2");
        assert!(crucible_reputation(&lost).is_empty());
        assert_eq!(GrantOutcome::from(ActivityOutcome::Crucible(lost)), GrantOutcome::Completed, "played to the results");
    }

    fn wait_for(path: &Path, lines: usize) -> String {
        for _ in 0..200 {
            if let Ok(t) = std::fs::read_to_string(path) {
                if t.lines().count() >= lines {
                    return t;
                }
            }
            std::thread::sleep(std::time::Duration::from_millis(10));
        }
        std::fs::read_to_string(path).unwrap_or_default()
    }

    #[test]
    fn rapid_kills_and_those_of_one_life_are_told() {
        use streak_facts::*;
        let (mut s, t0) = (Streaks::default(), Instant::now());
        let at = |ms: u64| t0 + Duration::from_millis(ms);
        let told: Vec<Vec<u32>> = (0..5).map(|n| s.kill(1, &["heavy"], at(500 * n))).collect();
        assert_eq!((told[..4].concat().len(), &told[4]), (0, &vec![FIFTH_RAPID_HEAVY, FIFTH_RAPID]));
        assert!(s.kill(1, &["heavy"], at(2_600)).is_empty(), "the next five count anew");
        // Two seconds apart: no three within three seconds.
        assert!((0..4).all(|n| s.kill(1, &["special"], at(20_000 + 2_000 * n)).is_empty()));
        assert_eq!(s.kill(3, &["special"], at(60_000)), [THIRD_RAPID_SPECIAL]);
        assert_eq!(s.kill(17, &[], at(90_000)), [THIRTIETH_IN_LIFE, FIFTH_RAPID, TENTH_RAPID]);
        assert!(!s.kill(1, &[], at(120_000)).contains(&THIRTIETH_IN_LIFE), "once in a life");
        assert!(kill_words(&[3549]).contains(&"heavy") && kill_words(&[1]).is_empty());
    }

    #[test]
    fn a_kill_is_one_line_and_only_with_the_knob() {
        let dir = std::env::temp_dir().join(format!("d1-kill-fwd-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let path = dir.join("store-control.txt");
        let _ = std::fs::remove_file(&path);
        let c = CharacterRef { identity: identity() };
        let mut off = GrantForwarder::new(&path).with_kill_xp(false);
        off.enemy_killed(&c, 1, &[]).unwrap();
        let mut on = GrantForwarder::new(&path).with_kill_xp(true);
        on.enemy_killed(&c, 1, &[]).unwrap();
        on.enemy_killed(&c, 3, &[3056, 2414]).unwrap();
        let text = wait_for(&path, 2);
        let lines: Vec<&str> = text.lines().collect();
        assert_eq!(lines.len(), 2, "knob off writes nothing: {text}");
        assert!(lines[0].starts_with("kill id:") && !lines[0].contains("count="), "{}", lines[0]);
        assert!(lines[1].starts_with("kill id:") && lines[1].ends_with(" count=3 of=3056,2414"), "{}", lines[1]);
        assert!(kill_line(&GrantTarget::Key(1), 0, &[]).is_err() && kill_line(&GrantTarget::Key(1), 101, &[]).is_err());
        let vars = |v: &'static str| move |k: &str| (k == KILL_XP_KNOB).then(|| v.to_string());
        assert!(kill_xp_on(vars("20")) && !kill_xp_on(vars("0")) && !kill_xp_on(vars("")) && !kill_xp_on(vars("x")));
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn a_drop_is_one_line_and_only_with_the_knob() {
        let dir = std::env::temp_dir().join(format!("d1-drop-fwd-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let path = dir.join("store-control.txt");
        let _ = std::fs::remove_file(&path);
        let c = CharacterRef { identity: identity() };
        GrantForwarder::new(&path).with_enemy_drops(false).enemy_drop(&c, 1, 2, &[]).unwrap();
        GrantForwarder::new(&path).with_enemy_drops(true).enemy_drop(&c, 0xAB, 0xD100_0000_0000_0101, &[153]).unwrap();
        let text = wait_for(&path, 1);
        assert_eq!(text.lines().count(), 1, "knob off writes nothing: {text}");
        assert!(text.starts_with("drop id:") && text.trim_end().ends_with(" 0x000000ab 0xd100000000000101 of=153"), "{text}");
        let vars = |v: &'static str| move |k: &str| (k == ENEMY_DROPS_KNOB).then(|| v.to_string());
        assert!(enemy_drops_on(vars("1")) && enemy_drops_on(vars("all")) && !enemy_drops_on(vars("0")) && !enemy_drops_on(vars("")));
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn both_callers_of_the_one_trait_write_the_control_file() {
        let dir = std::env::temp_dir().join(format!("d1-grant-fwd-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let path = dir.join("store-control.txt");
        let _ = std::fs::remove_file(&path);
        let mut f = GrantForwarder::new(&path);
        let c = CharacterRef { identity: identity() };
        f.grant_activity_rewards(&c, 0x0BBD_0E26, &ActivityOutcome::Completed).unwrap();
        let event = ActivityOutcome::PublicEvent { event_id: 12, completed: true, tier: Some(EventTier::Gold) };
        f.grant_activity_rewards(&CharacterRef::from_key(0x0102_0304_0506_0708), 0x1111_2222, &event).unwrap();
        let failed = ActivityOutcome::PublicEvent { event_id: 13, completed: false, tier: None };
        f.grant_activity_rewards(&CharacterRef::from_key(7), 0x1111_2222, &failed).unwrap();
        assert!(f.activity_hand_off(&c, 0x6EAF_0959, 0, 0x8AE8_DA69).is_ok());
        assert!(f.activity_completed(&c, 0x6EAF_0959).is_ok());
        assert!(f.activity_completed_aside(&c, 0x6E0D_AE89).is_ok());
        assert!(f.activity_started(&c, 0x6EAF_0959).is_ok());
        assert!(f.activity_ended(&c, 0x6EAF_0959).is_ok());
        f.wrath_cache(&c, 0x0F8A_F752).unwrap();
        f.wrath_cache(&CharacterRef::from_key(0xD100_0000_0000_0101), 0xC80C_4BBF).unwrap();
        let text = wait_for(&path, 10);
        let lines: Vec<&str> = text.lines().collect();
        assert_eq!(lines.len(), 10, "{text}");
        assert_eq!(lines[8], format!("wrath-cache {} 0x0f8af752", target_word(&target_of(&c)).unwrap()));
        assert_eq!(lines[9], "wrath-cache 0xd100000000000101 0xc80c4bbf");
        assert!(lines[4].starts_with("completed id:0102030405060708") && lines[4].ends_with(" 0x6eaf0959"), "{}", lines[4]);
        assert!(lines[5].starts_with("completed id:") && lines[5].ends_with(" 0x6e0dae89 aside"), "{}", lines[5]);
        assert!(lines[6].starts_with("started id:") && lines[6].ends_with(" 0x6eaf0959"), "{}", lines[6]);
        assert!(lines[7].starts_with("ended id:") && lines[7].ends_with(" 0x6eaf0959"), "{}", lines[7]);
        assert!(lines[3].starts_with("handoff id:0102030405060708") && lines[3].ends_with(" 0 from=0x6eaf0959 hash=0x8ae8da69"), "{}", lines[3]);
        assert!(lines[0].starts_with("grant id:") && lines[0].ends_with(" 0x0bbd0e26 completed source=script"));
        assert_eq!(lines[1], "grant 0x0102030405060708 0x11112222 completed source=event:12:gold");
        assert_eq!(lines[2], "grant 0x0000000000000007 0x11112222 incomplete source=event:13");
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn it_is_on_only_with_the_responders_knobs() {
        let vars = |set: &'static [(&'static str, &'static str)]| move |k: &str| set.iter().find(|(n, _)| *n == k).map(|(_, v)| v.to_string());
        assert!(GrantForwarder::from_vars(vars(&[])).is_none());
        assert!(GrantForwarder::from_vars(vars(&[("D1_REWARDS", "1"), ("D1_STORE", "1")])).is_none(), "no control file");
        assert!(GrantForwarder::from_vars(vars(&[("D1_REWARDS", "1"), ("D1_STORE_CONTROL", "c.txt")])).is_none(), "store off");
        let f = GrantForwarder::from_vars(vars(&[("D1_REWARDS", "1"), ("D1_STORE", "1"), ("D1_STORE_CONTROL", "c.txt")])).unwrap();
        assert_eq!(f.path(), Path::new("c.txt"));
    }

    #[test]
    fn raid_loot_is_forwarded_only_with_its_knob() {
        let vars = |set: &'static [(&'static str, &'static str)]| move |k: &str| set.iter().find(|(n, _)| *n == k).map(|(_, v)| v.to_string());
        let base: &[(&str, &str)] = &[("D1_REWARDS", "1"), ("D1_STORE", "1"), ("D1_STORE_CONTROL", "c.txt")];
        assert!(GrantForwarder::loot_push_from_vars(vars(base)).is_none(), "off by default");
        assert!(GrantForwarder::loot_push_from_vars(vars(&[("D1_RAID_LOOT_PUSH", "1")])).is_none(), "needs the store knobs");
        assert!(GrantForwarder::loot_push_from_vars(vars(&[("D1_REWARDS", "1"), ("D1_STORE", "1"), ("D1_STORE_CONTROL", "c.txt"), ("D1_RAID_LOOT_PUSH", "1")])).is_some());
    }

    /// An encounter's loot and the chest become `items=` grants; no items sends nothing.
    #[test]
    fn encounter_loot_and_the_chest_become_items_grants() {
        let dir = std::env::temp_dir().join(format!("d1-raid-loot-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let path = dir.join("control.txt");
        let _ = std::fs::remove_file(&path);
        let f = GrantForwarder::new(&path);
        let c = CharacterRef { identity: identity() };
        f.forward_loot(&c, 0x0BBD_0E26, "the-abyss", &[11, 22], None).unwrap();
        f.forward_loot(&c, 0x0BBD_0E26, "the-abyss", &[], None).unwrap();
        f.forward_loot(&c, 0x0BBD_0E26, "", &[33], Some("a-page".into())).unwrap();
        let text = wait_for(&path, 2);
        let lines: Vec<&str> = text.lines().collect();
        assert_eq!(lines.len(), 2, "{text}");
        assert!(lines[0].starts_with("grant id:0102030405060708") && lines[0].ends_with(" 0x0bbd0e26 completed items=11,22 source=encounter:the-abyss"), "{}", lines[0]);
        assert!(lines[1].ends_with(" 0x0bbd0e26 completed page=a-page items=33 source=chest"), "{}", lines[1]);
        let _ = std::fs::remove_dir_all(&dir);
    }
}
