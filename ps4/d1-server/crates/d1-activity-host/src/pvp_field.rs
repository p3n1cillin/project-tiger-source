// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later

//! What a match puts out on its map beside its mode's own objects: the ammunition crates.
//!
//! **What there is** the map's own rows say (`crucible-rows.tsv`: `special_ammo_manager.special_ammo[2]`),
//! **when** the options of the mode's record (`mode-options.tsv`): `special_ammo_initial_respawn_time`, `heavy_ammo_warn_time`.
//! A mode without an option has none of it. The table holds the options' hashes only; the names here were
//! found by trying words against them, and fit by what they are worth in each mode.
//!
//! **What the client does by itself.** The console that simulates the match makes the object, opens it for whoever uses it, gives
//! ammunition to everybody of their side around (the crate's own content has how far). It
//! reports an object that is gone ([`crate::row_encoders::object_stands`]).
//!
//! **What the host does** is this: a crate is put out some seconds early, shut, with a clock on its marker, and said to be coming;
//! then it can be used, and that is said too. ⚠ OURS: the scripts that did it were the server's and are not in the content. All crates of a kind come
//! in one wave, the next one `respawn_time` after the last, and only those that are gone are put out again. The heavy ammunition
//! comes once a round in a mode played in rounds, and once a match where its time is five minutes: recorded matches on the last
//! version have one wave there and several in a Mayhem (notes/crucible-modes), whose time is 90 s.

use std::collections::{BTreeMap, HashMap};

use crate::pvp::{fnv1, MatchPhase, Millis};
use crate::rows::RowKey;

/// The options of the game's mode records (`mode-options.tsv`): record, option, value. Flags are 0 and 1.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct ModeOptions(HashMap<u32, HashMap<u32, f64>>);

impl ModeOptions {
    pub fn parse(text: &str) -> Result<Self, String> {
        let hash = |s: &str| u32::from_str_radix(s.strip_prefix("0x")?, 16).ok();
        let mut out = HashMap::new();
        for line in text.lines().map(str::trim_end).filter(|l| !l.is_empty() && !l.starts_with('#') && !l.starts_with("mode\t")) {
            let (mode, options) = line.split_once('\t').ok_or_else(|| format!("{line:?}: no options"))?;
            let mut of = HashMap::new();
            for o in options.split(',') {
                let mut f = o.splitn(3, ':');
                let (Some(name), Some(kind), Some(value)) = (f.next().and_then(hash), f.next(), f.next()) else {
                    return Err(format!("{mode}: bad option {o:?}"));
                };
                // The rest are names and lists.
                if matches!(kind, "b" | "i" | "f") {
                    of.insert(name, value.parse().map_err(|_| format!("{mode}: bad option {o:?}"))?);
                }
            }
            out.insert(hash(mode).ok_or_else(|| format!("bad mode {mode:?}"))?, of);
        }
        Ok(Self(out))
    }

    /// `name` as the record `mode` has it.
    pub fn get(&self, mode: u32, name: &str) -> Option<f64> {
        self.0.get(&mode)?.get(&fnv1(name)).copied()
    }

    fn on(&self, mode: u32, name: &str) -> bool {
        self.get(mode, name).is_some_and(|v| v != 0.0)
    }

    fn ms(&self, mode: u32, name: &str) -> Option<Millis> {
        self.get(mode, name).filter(|s| *s >= 0.0).map(|s| (s * 1000.0) as Millis)
    }
}

/// Every map's rows, by name: `crucible-rows.tsv` (`world group kind index name`).
pub fn map_rows(text: &str) -> Result<HashMap<String, BTreeMap<String, RowKey>>, String> {
    let mut out: HashMap<String, BTreeMap<String, RowKey>> = HashMap::new();
    for line in text.lines().map(|l| l.trim_end_matches('\r')).filter(|l| !l.is_empty() && !l.starts_with('#') && !l.starts_with("world\t")) {
        let row = |f: &[&str]| -> Option<(String, String, RowKey)> {
            let [world, group, kind, index, name] = f else { return None };
            let group = u32::from_str_radix(group.strip_prefix("0x")?, 16).ok()?;
            Some((world.to_string(), name.to_string(), RowKey { group, kind: kind.parse().ok()?, index: index.parse().ok()? }))
        };
        let (world, name, key) = row(&line.split('\t').collect::<Vec<_>>()).ok_or_else(|| format!("{line:?}"))?;
        out.entry(world).or_default().insert(name, key);
    }
    Ok(out)
}

/// A wave of crates: how long after the start, or the last wave, it is said to be coming, and when it is there.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
struct Wave {
    warn: Millis,
    spawn: Millis,
}

/// The numbers of the mode's record.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct FieldRules {
    special: Option<(Wave, Wave)>,
    heavy: Option<Wave>,
    /// One crate in the middle instead of one for each side.
    neutral_heavy: bool,
    /// Rounds a side must have won before the heavy ammunition comes.
    heavy_wins: u32,
    /// The mode is played in rounds.
    rounds: bool,
}

impl FieldRules {
    pub fn of(options: &ModeOptions, mode: u32, rounds: bool) -> Self {
        let wave = |warn: &str, spawn: &str| {
            let spawn = options.ms(mode, spawn)?;
            Some(Wave { warn: options.ms(mode, warn).unwrap_or(spawn).min(spawn), spawn })
        };
        let special = wave("special_ammo_respawn_warn_time", "special_ammo_respawn_time");
        let first = wave("special_ammo_initial_respawn_warn_time", "special_ammo_initial_respawn_time");
        Self {
            special: special.map(|s| (first.unwrap_or(s), s)),
            heavy: wave("heavy_ammo_warn_time", "heavy_ammo_respawn_time"),
            neutral_heavy: options.on(mode, "neutral_heavy_ammo"),
            heavy_wins: options.get(mode, "heavy_ammo_score_threshold").unwrap_or(0.0) as u32,
            rounds,
        }
    }
}

/// What a row is to hold.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Put {
    /// The `incarnation`th object of the row, there or not. `usable`: whether anybody can use it. `clock`: from when until when
    /// the time on its marker runs.
    Object { incarnation: u32, place: i32, present: bool, usable: Option<bool>, clock: Option<(Millis, Millis)> },
    /// A filter that holds these objects.
    Filter(Vec<RowKey>),
    /// An effect on what the filter holds.
    HopOn { filter: RowKey, trigger: u32 },
}

/// The console that simulates the match picks a free place itself.
const ANY_PLACE: i32 = -1;
/// Heavy ammunition with this time or a longer one does not come again. ⚠ OURS: every record but Mayhem's (90 s) and the rounds' has it.
const HEAVY_ONCE: Millis = 300_000;

/// One row's object.
#[derive(Clone, Copy, Debug, Default)]
struct Thing {
    incarnation: u32,
    place: i32,
    present: bool,
    usable: Option<bool>,
    clock: Option<(Millis, Millis)>,
    /// The simulating console has said it stands, and has said it is gone.
    stood: bool,
    gone: bool,
}

/// The crates of one kind and when their next wave comes.
#[derive(Clone, Debug, Default)]
struct Crates {
    rows: Vec<RowKey>,
    /// The next wave (`None`: no more), counted from `since`.
    next: Option<Wave>,
    since: Millis,
    /// Those of the coming wave, once it was said to be coming.
    coming: Option<Vec<RowKey>>,
}

/// What the incidents of a kind of crate are called.
struct Said {
    warning: &'static str,
    spawn: &'static str,
}

const SPECIAL: Said = Said { warning: "pvp_special_ammo_warning", spawn: "pvp_special_ammo_spawn" };
const HEAVY: Said = Said { warning: "pvp_heavy_ammo_warning", spawn: "pvp_heavy_ammo_spawn" };

/// ⭐ What lies and stands on a match's map.
#[derive(Debug)]
pub struct Field {
    rules: FieldRules,
    things: BTreeMap<RowKey, Thing>,
    /// Who speaks: an object with the announcer's lines, there from the countdown to the end.
    voice: Option<RowKey>,
    special: Crates,
    heavy_sides: Vec<RowKey>,
    heavy_neutral: Vec<RowKey>,
    heavy: Crates,
    /// The lock on the special crates: the effect, the filter of those it is on, and the empty one.
    lock: Option<(RowKey, RowKey, RowKey)>,
    locks: u32,
    round: Option<u32>,
    /// The name hashes of the incidents said to everybody, in order; a connection keeps its own place.
    said: Vec<u32>,
}

impl Field {
    /// The things of a map with these rows, in a mode with these numbers. `there` leaves out what a map's own list has taken away.
    pub fn new(rows: &BTreeMap<String, RowKey>, rules: FieldRules, there: impl Fn(&RowKey) -> bool) -> Self {
        let named = |name: &str| -> Vec<RowKey> {
            let mut v: Vec<(usize, RowKey)> = rows
                .iter()
                .filter_map(|(n, k)| {
                    let i = n.strip_prefix(name)?;
                    let i = if i.is_empty() { 0 } else { i.strip_prefix('[')?.strip_suffix(']')?.parse().ok()? };
                    there(k).then_some((i, *k))
                })
                .collect();
            v.sort_by_key(|(i, _)| *i);
            v.into_iter().map(|(_, k)| k).collect()
        };
        let row = |name: &str| rows.get(name).copied();
        let lock = || Some((row("special_ammo_manager.ho_locked_effect")?, row("special_ammo_manager.of_ammo_filter")?, row("special_ammo_manager.of_empty_filter")?));
        Self {
            special: Crates { rows: if rules.special.is_some() { named("special_ammo_manager.special_ammo") } else { Vec::new() }, ..Default::default() },
            heavy_sides: named("heavy_ammo_manager.heavy_ammo_spawner"),
            heavy_neutral: named("heavy_ammo_manager.neutral_heavy_spawner"),
            heavy: Crates::default(),
            lock: lock(),
            locks: 0,
            round: None,
            things: BTreeMap::new(),
            voice: row("pvp_controller.pvp_announcer_shaxx").filter(|k| there(k)),
            said: Vec::new(),
            rules,
        }
    }

    /// The match's clock and where it stands; `wins`: the most rounds a side has won.
    pub fn tick(&mut self, now: Millis, phase: &MatchPhase, wins: u32) {
        if let Some(voice) = self.voice.filter(|v| *phase != MatchPhase::Lobby && !self.things.contains_key(v)) {
            self.put(voice, 0, None, None);
        }
        match phase {
            MatchPhase::Playing { round, .. } | MatchPhase::SuddenDeath { round } => {
                if self.round != Some(*round) {
                    self.begin(*round, now, wins);
                }
            }
            // Between two rounds nothing lies about; at the end everything stays as it is.
            MatchPhase::RoundOver { .. } => {
                if self.round.take().is_some() {
                    self.clear();
                }
                return;
            }
            _ => return,
        }
        let (later, once) = (self.rules.special.map(|(_, s)| s), self.rules.rounds);
        self.crates(now, true, later);
        let later = self.rules.heavy.filter(|h| !once && h.spawn < HEAVY_ONCE);
        self.crates(now, false, later);
    }

    fn begin(&mut self, round: u32, now: Millis, wins: u32) {
        self.clear();
        self.round = Some(round);
        let first = self.rules.special.map(|(first, _)| first).filter(|_| !self.special.rows.is_empty());
        self.special = Crates { rows: std::mem::take(&mut self.special.rows), next: first, since: now, coming: None };
        let rows = if self.rules.neutral_heavy { &self.heavy_neutral } else { &self.heavy_sides };
        let next = self.rules.heavy.filter(|_| wins >= self.rules.heavy_wins && !rows.is_empty());
        self.heavy = Crates { rows: rows.clone(), next, since: now, coming: None };
        tracing::info!(
            "⭐ crucible: round {round}: {} special crate(s) in {:?} ms, {} heavy in {:?} ms",
            self.special.rows.len(), self.special.next.map(|w| w.spawn), self.heavy.rows.len(), self.heavy.next.map(|w| w.spawn)
        );
    }

    /// Everything is taken away.
    fn clear(&mut self) {
        for (_, t) in self.things.iter_mut().filter(|(k, _)| Some(**k) != self.voice) {
            (t.present, t.usable, t.clock) = (false, None, None);
        }
        (self.special.next, self.heavy.next) = (None, None);
        (self.special.coming, self.heavy.coming) = (None, None);
    }

    /// The crates' waves: shut and with their clock when they are said to be coming, open when they are there.
    fn crates(&mut self, now: Millis, special: bool, later: Option<Wave>) {
        let (said, c) = if special { (SPECIAL, &self.special) } else { (HEAVY, &self.heavy) };
        let Some(wave) = c.next else { return };
        let (since, spawn) = (c.since, c.since + wave.spawn);
        if c.coming.is_none() && now >= since + wave.warn {
            let missing: Vec<RowKey> = c.rows.iter().copied().filter(|k| self.things.get(k).is_none_or(|t| !t.present || t.gone)).collect();
            for k in &missing {
                // A special crate has one place; the two of the sides' heavy ammunition choose among the content's.
                let place = if special || self.rules.neutral_heavy { 0 } else { ANY_PLACE };
                self.put(*k, place, Some(false), Some((now, spawn.max(now))));
            }
            if !missing.is_empty() {
                tracing::info!("⭐ crucible: {} crate(s) are coming: {}", missing.len(), said.warning);
                self.say(said.warning);
            }
            let c = if special { &mut self.special } else { &mut self.heavy };
            c.coming = Some(missing);
        }
        if now < spawn {
            return;
        }
        let c = if special { &mut self.special } else { &mut self.heavy };
        let there = c.coming.take().unwrap_or_default();
        (c.since, c.next) = (spawn, later);
        for k in &there {
            if let Some(t) = self.things.get_mut(k) {
                (t.usable, t.clock) = (Some(true), None);
            }
        }
        if !there.is_empty() {
            tracing::info!("⭐ crucible: {} crate(s) are there: {}", there.len(), said.spawn);
            self.say(said.spawn);
        }
    }

    /// Put a new object out in a row.
    fn put(&mut self, key: RowKey, place: i32, usable: Option<bool>, clock: Option<(Millis, Millis)>) {
        let t = self.things.entry(key).or_default();
        *t = Thing { incarnation: t.incarnation + 1, place, present: true, usable, clock, stood: false, gone: false };
    }

    fn say(&mut self, name: &str) {
        self.said.push(fnv1(name));
    }

    /// The console that simulates the match says whether the `incarnation`th object of a row stands. One it had made and has no
    /// more was used up or destroyed.
    pub fn heard(&mut self, key: &RowKey, incarnation: u32, stands: bool) {
        let Some(t) = self.things.get_mut(key).filter(|t| t.present && !t.gone && t.incarnation == incarnation) else { return };
        if stands {
            if !t.stood {
                tracing::info!("crucible: {key} stands ({incarnation})");
            }
            t.stood = true;
        } else if t.stood {
            t.gone = true;
            tracing::info!("⭐ crucible: {key} is gone ({incarnation})");
        }
    }

    /// What every row is to hold now.
    pub fn puts(&self) -> Vec<(RowKey, Put)> {
        let mut out: Vec<(RowKey, Put)> = self
            .things
            .iter()
            .map(|(k, t)| (*k, Put::Object { incarnation: t.incarnation, place: t.place, present: t.present, usable: t.usable, clock: t.clock }))
            .collect();
        if let Some((effect, filter, empty)) = self.lock.filter(|_| !self.special.rows.is_empty()) {
            let shut = self.special.coming.clone().unwrap_or_default();
            out.push((empty, Put::Filter(Vec::new())));
            out.push((effect, Put::HopOn { filter: if shut.is_empty() { empty } else { filter }, trigger: self.locks }));
            out.push((filter, Put::Filter(shut)));
        }
        out
    }

    /// The incidents said so far, by name hash.
    pub fn said(&self) -> &[u32] {
        &self.said
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const GROUP: u32 = 0x5A5A_0001;
    /// Test numbers, not the game's.
    const CLASH: u32 = 0x11;
    const ROUNDS: u32 = 0x12;

    fn options() -> ModeOptions {
        let line = |mode: u32, all: &[(&str, &str, f64)]| {
            let o: Vec<String> = all.iter().map(|(n, k, v)| format!("{:#010x}:{k}:{v}", fnv1(n))).collect();
            format!("{mode:#010x}\t{}\n", o.join(","))
        };
        let crates = |heavy: f64, warn: f64| {
            vec![
                ("special_ammo_initial_respawn_warn_time", "i", 4.0),
                ("special_ammo_initial_respawn_time", "i", 10.0),
                ("special_ammo_respawn_warn_time", "i", 14.0),
                ("special_ammo_respawn_time", "i", 20.0),
                ("heavy_ammo_warn_time", "i", warn),
                ("heavy_ammo_respawn_time", "i", heavy),
            ]
        };
        let mut rounds = crates(5.0, 1.0);
        rounds.extend([("neutral_heavy_ammo", "b", 1.0), ("heavy_ammo_score_threshold", "i", 2.0)]);
        let text = format!("# c\nmode\toptions\n{}{}0x00000014\t0x942770c1:h:0x39774ee1\n", line(CLASH, &crates(50.0, 40.0)), line(ROUNDS, &rounds));
        ModeOptions::parse(&text).unwrap()
    }

    fn rows() -> BTreeMap<String, RowKey> {
        let names = [
            ("pvp_controller.pvp_announcer_shaxx", 4),
            ("special_ammo_manager.special_ammo[0]", 4),
            ("special_ammo_manager.special_ammo[1]", 4),
            ("heavy_ammo_manager.heavy_ammo_spawner[0]", 4),
            ("heavy_ammo_manager.heavy_ammo_spawner[1]", 4),
            ("heavy_ammo_manager.neutral_heavy_spawner", 4),
            ("special_ammo_manager.ho_locked_effect", 24),
            ("special_ammo_manager.of_ammo_filter", 33),
            ("special_ammo_manager.of_empty_filter", 33),
        ];
        names.iter().enumerate().map(|(i, (n, kind))| (n.to_string(), RowKey { group: GROUP, kind: *kind, index: i as i16 })).collect()
    }

    fn field(mode: u32) -> Field {
        Field::new(&rows(), FieldRules::of(&options(), mode, mode == ROUNDS), |_| true)
    }

    fn play(round: u32) -> MatchPhase {
        MatchPhase::Playing { round, ends_at: None }
    }

    /// `(incarnation, present, usable)` of a row's object.
    fn object(f: &Field, name: &str) -> Option<(u32, bool, Option<bool>)> {
        let key = rows()[name];
        f.puts().into_iter().find_map(|(k, p)| match p {
            Put::Object { incarnation, present, usable, .. } if k == key => Some((incarnation, present, usable)),
            _ => None,
        })
    }

    fn locked(f: &Field) -> usize {
        let (effect, all) = (rows()["special_ammo_manager.ho_locked_effect"], f.puts());
        let Some(Put::HopOn { filter, .. }) = all.iter().find(|(k, _)| *k == effect).map(|(_, p)| p.clone()) else { panic!("no lock") };
        match all.iter().find(|(k, _)| *k == filter) {
            Some((_, Put::Filter(objects))) => objects.len(),
            other => panic!("{other:?}"),
        }
    }

    const VOICE: &str = "pvp_controller.pvp_announcer_shaxx";
    const BOX: &str = "special_ammo_manager.special_ammo[0]";
    const OTHER: &str = "special_ammo_manager.special_ammo[1]";
    const HEAVY_BOX: &str = "heavy_ammo_manager.heavy_ammo_spawner[0]";
    const MIDDLE: &str = "heavy_ammo_manager.neutral_heavy_spawner";

    #[test]
    fn a_crate_is_said_to_come_then_opens_and_only_one_that_is_gone_comes_again() {
        let mut f = field(CLASH);
        f.tick(500, &MatchPhase::Lobby, 0);
        assert_eq!(object(&f, VOICE), None);
        f.tick(700, &MatchPhase::Countdown { starts_at: 1_000 }, 0);
        assert_eq!(object(&f, VOICE), Some((1, true, None)), "there before the first word");
        f.tick(1_000, &play(1), 0);
        assert_eq!((object(&f, BOX), locked(&f), f.said().len()), (None, 0, 0), "nothing before the warning");
        f.tick(5_000, &play(1), 0);
        assert_eq!((object(&f, BOX), locked(&f)), (Some((1, true, Some(false))), 2), "there, shut, with the lock's effect on it");
        let clock = f.puts().into_iter().find_map(|(k, p)| match p {
            Put::Object { clock, .. } if k == rows()[BOX] => clock,
            _ => None,
        });
        assert_eq!(clock, Some((5_000, 11_000)));
        assert_eq!(f.said(), [fnv1("pvp_special_ammo_warning")]);
        f.tick(11_000, &play(1), 0);
        assert_eq!((object(&f, BOX), locked(&f)), (Some((1, true, Some(true))), 0));
        assert_eq!(f.said().last(), Some(&fnv1("pvp_special_ammo_spawn")));
        // One is opened, the other is not.
        let key = rows()[BOX];
        f.heard(&key, 1, false);
        f.heard(&key, 1, true);
        f.heard(&key, 1, false);
        f.tick(24_999, &play(1), 0);
        assert_eq!(object(&f, BOX), Some((1, true, Some(true))));
        f.tick(25_000, &play(1), 0);
        assert_eq!((object(&f, BOX), object(&f, OTHER), locked(&f)), (Some((2, true, Some(false))), Some((1, true, Some(true))), 1), "14 s after the last wave");
        f.tick(31_000, &play(1), 0);
        assert_eq!(object(&f, BOX), Some((2, true, Some(true))));
        // A word about the one before does not take the new one away.
        f.heard(&key, 1, false);
        f.tick(45_000, &play(1), 0);
        let special = f.said().iter().filter(|s| [SPECIAL.warning, SPECIAL.spawn].map(fnv1).contains(s)).count();
        assert_eq!((object(&f, BOX), special), (Some((2, true, Some(true))), 4), "nothing is missing: nothing is said");
    }

    #[test]
    fn the_heavy_ammunition_comes_for_both_sides_and_again() {
        let mut f = field(CLASH);
        f.tick(0, &play(1), 0);
        f.tick(39_999, &play(1), 0);
        assert_eq!(object(&f, HEAVY_BOX), None);
        f.tick(40_000, &play(1), 0);
        f.tick(50_000, &play(1), 0);
        assert_eq!((object(&f, HEAVY_BOX), object(&f, MIDDLE)), (Some((1, true, Some(true))), None));
        assert!(f.puts().iter().any(|(k, p)| *k == rows()[HEAVY_BOX] && matches!(p, Put::Object { place: ANY_PLACE, .. })));
        let key = rows()[HEAVY_BOX];
        f.heard(&key, 1, true);
        f.heard(&key, 1, false);
        f.tick(90_000, &play(1), 0);
        f.tick(100_000, &play(1), 0);
        assert_eq!(object(&f, HEAVY_BOX), Some((2, true, Some(true))));
        f.tick(100_100, &MatchPhase::Ended, 0);
        assert_eq!(object(&f, HEAVY_BOX), Some((2, true, Some(true))), "the end leaves everything as it is");
        // Where it comes after five minutes it comes once.
        let rules = FieldRules { heavy: Some(Wave { warn: 285_000, spawn: 300_000 }), ..FieldRules::of(&options(), CLASH, false) };
        let mut f = Field::new(&rows(), rules, |_| true);
        f.tick(0, &play(1), 0);
        f.tick(285_000, &play(1), 0);
        f.tick(300_000, &play(1), 0);
        f.heard(&key, 1, true);
        f.heard(&key, 1, false);
        f.tick(585_000, &play(1), 0);
        f.tick(600_000, &play(1), 0);
        assert_eq!(object(&f, HEAVY_BOX), Some((1, true, Some(true))));
    }

    #[test]
    fn a_round_has_its_heavy_ammunition_in_the_middle_once_a_side_is_far_enough() {
        let mut f = field(ROUNDS);
        f.tick(0, &play(1), 0);
        f.tick(30_000, &play(1), 0);
        assert_eq!((object(&f, MIDDLE), object(&f, HEAVY_BOX)), (None, None), "nobody has won two");
        assert_eq!(object(&f, BOX), Some((1, true, Some(true))));
        f.tick(31_000, &MatchPhase::RoundOver { round: 1, winner: Some(0), next_at: 40_000 }, 1);
        assert_eq!((object(&f, BOX), object(&f, VOICE)), (Some((1, false, None)), Some((1, true, None))), "between two rounds nothing lies about, and somebody speaks");
        f.tick(40_000, &play(2), 2);
        f.tick(41_000, &play(2), 2);
        assert_eq!(object(&f, MIDDLE), Some((1, true, Some(false))));
        f.tick(45_000, &play(2), 2);
        assert_eq!(object(&f, MIDDLE), Some((1, true, Some(true))));
        let key = rows()[MIDDLE];
        f.heard(&key, 1, true);
        f.heard(&key, 1, false);
        f.tick(80_000, &play(2), 2);
        assert_eq!(object(&f, MIDDLE).map(|o| o.0), Some(1), "once a round");
    }

    #[test]
    fn what_a_map_has_taken_away_stays_away() {
        let gone = rows()[BOX];
        let mut f = Field::new(&rows(), FieldRules::of(&options(), CLASH, false), |k| *k != gone);
        f.tick(0, &play(1), 0);
        f.tick(10_000, &play(1), 0);
        assert_eq!((object(&f, BOX), object(&f, OTHER)), (None, Some((1, true, Some(true)))));
    }

    /// The names above are the content's: every Crucible record has the crates' times.
    #[test]
    fn the_contents_records_have_these_options() {
        let root = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../../fixtures/56578");
        let o = ModeOptions::parse(&std::fs::read_to_string(root.join("activities/mode-options.tsv")).unwrap()).unwrap();
        let data = crate::pvp_driver::tests::data();
        let mut neutral = 0;
        for r in &data.records.rules {
            let f = FieldRules::of(&o, r.hash, false);
            let (first, later) = f.special.unwrap_or_else(|| panic!("{:#010x}: no special ammunition", r.hash));
            let heavy = f.heavy.unwrap();
            for w in [first, later, heavy] {
                assert!(w.warn < w.spawn && w.spawn > 0, "{:#010x}: {w:?}", r.hash);
            }
            // Mayhem's, and a Supremacy with a Mayhem's times.
            assert_eq!(heavy.spawn < HEAVY_ONCE && !f.neutral_heavy, r.time_limit_s == 420, "{:#010x}", r.hash);
            neutral += usize::from(f.neutral_heavy);
            assert_eq!(f.neutral_heavy, f.heavy_wins > 0, "{:#010x}", r.hash);
            assert_eq!(f.neutral_heavy, data.mode_of_record(r.hash).unwrap().rounds.is_some(), "{:#010x}", r.hash);
        }
        assert!(neutral > 0);
        let maps = map_rows(&std::fs::read_to_string(root.join("scripts/crucible-rows.tsv")).unwrap()).unwrap();
        for (world, m) in maps.iter().filter(|(w, _)| !w.starts_with("pvp_srl")) {
            let f = Field::new(m, FieldRules::of(&o, data.records.rules[0].hash, false), |_| true);
            assert!(f.special.rows.len() >= 3 && f.heavy_sides.len() == 2 && f.heavy_neutral.len() == 1 && f.lock.is_some(), "{world}");
            assert!(f.special.rows.len() <= crate::row_encoders::FILTER_CAPACITY, "{world}");
        }
    }
}
