// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later

//! What a match puts out on its map beside its mode's own objects: the ammunition crates.
//!
//! **What there is** the map's own rows say (`crucible-rows.tsv`, [`ModeRows`]), **when** and how often the options of the mode's
//! record ([`crate::pvp::ModeDef::delays`]; `d1-activities-defs.py` has their names). A mode without an option has none of it.
//!
//! **What the client does by itself.** The console that simulates the match makes the object, opens it for whoever uses it, gives
//! ammunition to everybody of their side around (the crate's own content has how far). It
//! reports an object that is gone ([`crate::row_encoders::object_stands`]).
//!
//! **What the host does** is this: a crate is put out some seconds early, shut, with a clock on its marker, and said to be coming;
//! then it can be used, and that is said too. ⚠ OURS: the scripts that did it were the server's and are not in the content. All crates of a kind come
//! in one wave, the next one `respawn_time` after the last, and only those that are gone are put out again.

use std::collections::BTreeMap;

use crate::pvp::{MatchPhase, Millis};
use crate::pvp_objectives::ModeRows;
use crate::rows::RowKey;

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
    /// How often the heavy ammunition comes, in a match or a round.
    heavy_most: u32,
}

impl FieldRules {
    pub fn of(delays: &BTreeMap<String, f64>) -> Self {
        let get = |name: &str| delays.get(name).copied();
        let ms = |name: &str| get(name).filter(|s| *s > 0.0).map(|s| (s * 1000.0) as Millis);
        let wave = |warn: &str, spawn: &str| ms(spawn).map(|spawn| Wave { warn: ms(warn).unwrap_or(spawn).min(spawn), spawn });
        let special = wave("special_warned", "special_every");
        Self {
            special: special.map(|s| (wave("special_first_warned", "special_first").unwrap_or(s), s)),
            heavy: wave("heavy_warned", "heavy_every"),
            neutral_heavy: get("heavy_middle").is_some_and(|v| v != 0.0),
            heavy_wins: get("heavy_wins").unwrap_or(0.0) as u32,
            heavy_most: get("heavy_most").unwrap_or(0.0) as u32,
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
    /// How many waves of it are left.
    heavy_left: u32,
    /// The lock on the special crates: the effect, the filter of those it is on, and the empty one.
    lock: Option<(RowKey, RowKey, RowKey)>,
    locks: u32,
    round: Option<u32>,
    /// The incidents to be said to everybody, by name.
    said: Vec<&'static str>,
}

impl Field {
    /// The things of a map with these rows, in a mode with these numbers. `there` leaves out what a map's own list has taken away.
    pub fn new(rows: &ModeRows, rules: FieldRules, there: impl Fn(&RowKey) -> bool) -> Self {
        let kept = |rows: &[RowKey]| rows.iter().copied().filter(|k| there(k)).collect::<Vec<_>>();
        Self {
            special: Crates { rows: if rules.special.is_some() { kept(&rows.special) } else { Vec::new() }, ..Default::default() },
            heavy_sides: kept(&rows.heavy),
            heavy_neutral: kept(rows.heavy_alone.as_slice()),
            heavy: Crates::default(),
            heavy_left: 0,
            lock: rows.special_lock,
            locks: 0,
            round: None,
            things: BTreeMap::new(),
            voice: rows.announcer.filter(|k| there(k)),
            said: Vec::new(),
            rules,
        }
    }

    /// The match's clock and where it stands; `wins`: the most rounds a side has won.
    pub fn tick(&mut self, now: Millis, phase: &MatchPhase, wins: u32) {
        if let Some(voice) = self.voice.filter(|v| *phase != MatchPhase::Lobby && !self.things.contains_key(v)) {
            self.put(voice, 0, None, None);
        }
        let ends_at = match phase {
            MatchPhase::Playing { round, ends_at } => {
                if self.round != Some(*round) {
                    self.begin(*round, now, wins);
                }
                *ends_at
            }
            MatchPhase::SuddenDeath { round } => {
                if self.round != Some(*round) {
                    self.begin(*round, now, wins);
                }
                None
            }
            // Between two rounds nothing lies about; at the end everything stays as it is.
            MatchPhase::RoundOver { .. } => {
                if self.round.take().is_some() {
                    self.clear();
                }
                return;
            }
            _ => return,
        };
        self.crates(now, true, self.rules.special.map(|(_, s)| s), ends_at);
        self.crates(now, false, self.rules.heavy.filter(|_| self.heavy_left > 1), ends_at);
    }

    fn begin(&mut self, round: u32, now: Millis, wins: u32) {
        self.clear();
        self.round = Some(round);
        let first = self.rules.special.map(|(first, _)| first).filter(|_| !self.special.rows.is_empty());
        self.special = Crates { rows: std::mem::take(&mut self.special.rows), next: first, since: now, coming: None };
        let rows = if self.rules.neutral_heavy { &self.heavy_neutral } else { &self.heavy_sides };
        let next = self.rules.heavy.filter(|_| wins >= self.rules.heavy_wins && self.rules.heavy_most > 0 && !rows.is_empty());
        self.heavy_left = self.rules.heavy_most;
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
    fn crates(&mut self, now: Millis, special: bool, later: Option<Wave>, ends_at: Option<Millis>) {
        let (said, c) = if special { (SPECIAL, &self.special) } else { (HEAVY, &self.heavy) };
        let Some(wave) = c.next else { return };
        let (since, spawn) = (c.since, c.since + wave.spawn);
        // What would come as the time is over is not said to be coming.
        if c.coming.is_none() && ends_at.is_some_and(|end| spawn >= end) {
            return;
        }
        if c.coming.is_none() && now >= since + wave.warn {
            let missing: Vec<RowKey> = c.rows.iter().copied().filter(|k| self.things.get(k).is_none_or(|t| !t.present || t.gone)).collect();
            for k in &missing {
                // A special crate has one place; the two of the sides' heavy ammunition choose among the content's.
                let place = if special || self.rules.neutral_heavy { 0 } else { ANY_PLACE };
                self.put(*k, place, Some(false), Some((now, spawn.max(now))));
            }
            if !missing.is_empty() {
                tracing::info!("⭐ crucible: {} crate(s) are coming: {}", missing.len(), said.warning);
                self.said.push(said.warning);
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
        if !special {
            self.heavy_left = self.heavy_left.saturating_sub(1);
        }
        for k in &there {
            if let Some(t) = self.things.get_mut(k) {
                (t.usable, t.clock) = (Some(true), None);
            }
        }
        if !there.is_empty() {
            tracing::info!("⭐ crucible: {} crate(s) are there: {}", there.len(), said.spawn);
            self.said.push(said.spawn);
        }
    }

    /// Put a new object out in a row.
    fn put(&mut self, key: RowKey, place: i32, usable: Option<bool>, clock: Option<(Millis, Millis)>) {
        let t = self.things.entry(key).or_default();
        *t = Thing { incarnation: t.incarnation + 1, place, present: true, usable, clock, stood: false, gone: false };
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

    /// The incidents to be said since the last time.
    pub fn take_said(&mut self) -> Vec<&'static str> {
        std::mem::take(&mut self.said)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const GROUP: u32 = 0x5A5A_0001;

    /// Test numbers, not the game's.
    fn clash(heavy_most: f64) -> FieldRules {
        let delays = [
            ("special_first_warned", 4.0), ("special_first", 10.0), ("special_warned", 14.0), ("special_every", 20.0),
            ("heavy_warned", 40.0), ("heavy_every", 50.0), ("heavy_most", heavy_most),
        ];
        FieldRules::of(&delays.map(|(n, v)| (n.to_string(), v)).into())
    }

    fn rounds() -> FieldRules {
        FieldRules { heavy: Some(Wave { warn: 1_000, spawn: 5_000 }), neutral_heavy: true, heavy_wins: 2, ..clash(1.0) }
    }

    fn object_row(index: i16) -> RowKey {
        RowKey { group: GROUP, kind: 4, index }
    }

    const VOICE: i16 = 0;
    const BOX: i16 = 1;
    const OTHER: i16 = 2;
    const HEAVY_BOX: i16 = 3;
    const MIDDLE: i16 = 5;

    fn rows() -> ModeRows {
        let [effect, filter, empty] = [(24, 6), (33, 7), (33, 8)].map(|(kind, index)| RowKey { kind, ..object_row(index) });
        ModeRows {
            announcer: Some(object_row(VOICE)),
            special: vec![object_row(BOX), object_row(OTHER)],
            heavy: vec![object_row(HEAVY_BOX), object_row(HEAVY_BOX + 1)],
            heavy_alone: Some(object_row(MIDDLE)),
            special_lock: Some((effect, filter, empty)),
            ..ModeRows::default()
        }
    }

    fn field(rules: FieldRules) -> Field {
        Field::new(&rows(), rules, |_| true)
    }

    fn play(round: u32) -> MatchPhase {
        MatchPhase::Playing { round, ends_at: None }
    }

    /// `(incarnation, present, usable)` of a row's object.
    fn object(f: &Field, index: i16) -> Option<(u32, bool, Option<bool>)> {
        let key = object_row(index);
        f.puts().into_iter().find_map(|(k, p)| match p {
            Put::Object { incarnation, present, usable, .. } if k == key => Some((incarnation, present, usable)),
            _ => None,
        })
    }

    fn locked(f: &Field) -> usize {
        let (effect, all) = (rows().special_lock.unwrap().0, f.puts());
        let Some(Put::HopOn { filter, .. }) = all.iter().find(|(k, _)| *k == effect).map(|(_, p)| p.clone()) else { panic!("no lock") };
        match all.iter().find(|(k, _)| *k == filter) {
            Some((_, Put::Filter(objects))) => objects.len(),
            other => panic!("{other:?}"),
        }
    }

    #[test]
    fn a_crate_is_said_to_come_then_opens_and_only_one_that_is_gone_comes_again() {
        let mut f = field(clash(2.0));
        f.tick(500, &MatchPhase::Lobby, 0);
        assert_eq!(object(&f, VOICE), None);
        f.tick(700, &MatchPhase::Countdown { starts_at: 1_000 }, 0);
        assert_eq!(object(&f, VOICE), Some((1, true, None)), "there before the first word");
        f.tick(1_000, &play(1), 0);
        assert_eq!((object(&f, BOX), locked(&f), f.take_said().len()), (None, 0, 0), "nothing before the warning");
        f.tick(5_000, &play(1), 0);
        assert_eq!((object(&f, BOX), locked(&f)), (Some((1, true, Some(false))), 2), "there, shut, with the lock's effect on it");
        let clock = f.puts().into_iter().find_map(|(k, p)| match p {
            Put::Object { clock, .. } if k == object_row(BOX) => clock,
            _ => None,
        });
        assert_eq!(clock, Some((5_000, 11_000)));
        assert_eq!(f.take_said(), ["pvp_special_ammo_warning"]);
        f.tick(11_000, &play(1), 0);
        assert_eq!((object(&f, BOX), locked(&f)), (Some((1, true, Some(true))), 0));
        assert_eq!(f.take_said(), ["pvp_special_ammo_spawn"]);
        // One is opened, the other is not.
        let key = object_row(BOX);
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
        let special = f.take_said().iter().filter(|s| [SPECIAL.warning, SPECIAL.spawn].contains(s)).count();
        assert_eq!((object(&f, BOX), special), (Some((2, true, Some(true))), 2), "nothing is missing: nothing is said");
    }

    #[test]
    fn the_heavy_ammunition_comes_for_both_sides_and_again() {
        let mut f = field(clash(2.0));
        f.tick(0, &play(1), 0);
        f.tick(39_999, &play(1), 0);
        assert_eq!(object(&f, HEAVY_BOX), None);
        f.tick(40_000, &play(1), 0);
        f.tick(50_000, &play(1), 0);
        assert_eq!((object(&f, HEAVY_BOX), object(&f, MIDDLE)), (Some((1, true, Some(true))), None));
        assert!(f.puts().iter().any(|(k, p)| *k == object_row(HEAVY_BOX) && matches!(p, Put::Object { place: ANY_PLACE, .. })));
        let key = object_row(HEAVY_BOX);
        f.heard(&key, 1, true);
        f.heard(&key, 1, false);
        f.tick(90_000, &play(1), 0);
        f.tick(100_000, &play(1), 0);
        assert_eq!(object(&f, HEAVY_BOX), Some((2, true, Some(true))));
        f.tick(100_100, &MatchPhase::Ended, 0);
        assert_eq!(object(&f, HEAVY_BOX), Some((2, true, Some(true))), "the end leaves everything as it is");
        // Two was its most.
        f.heard(&key, 2, true);
        f.heard(&key, 2, false);
        f.tick(140_000, &play(1), 0);
        f.tick(150_000, &play(1), 0);
        assert_eq!(object(&f, HEAVY_BOX).map(|o| o.0), Some(2));
    }

    #[test]
    fn what_would_come_as_the_time_is_over_is_not_said_to_be_coming() {
        let said = |ends_at| {
            let mut f = field(clash(1.0));
            for now in [0, 40_000, 50_000] {
                f.tick(now, &MatchPhase::Playing { round: 1, ends_at: Some(ends_at) }, 0);
            }
            f.take_said().into_iter().filter(|s| s.starts_with("pvp_heavy")).count()
        };
        assert_eq!([said(50_000), said(50_001)], [0, 2]);
    }

    #[test]
    fn a_round_has_its_heavy_ammunition_in_the_middle_once_a_side_is_far_enough() {
        let mut f = field(rounds());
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
        let key = object_row(MIDDLE);
        f.heard(&key, 1, true);
        f.heard(&key, 1, false);
        f.tick(80_000, &play(2), 2);
        assert_eq!(object(&f, MIDDLE).map(|o| o.0), Some(1), "once a round");
    }

    #[test]
    fn what_a_map_has_taken_away_stays_away() {
        let gone = object_row(BOX);
        let mut f = Field::new(&rows(), clash(1.0), |k| *k != gone);
        f.tick(0, &play(1), 0);
        f.tick(10_000, &play(1), 0);
        assert_eq!((object(&f, BOX), object(&f, OTHER)), (None, Some((1, true, Some(true)))));
    }

    /// Every Crucible record has the crates' times, and every map the crates.
    #[test]
    fn the_contents_records_have_these_options() {
        let data = crate::pvp_driver::tests::data();
        let (mut neutral, mut none) = (0, 0);
        for r in &data.records.rules {
            let f = FieldRules::of(&r.delays);
            let (first, later) = f.special.unwrap_or_else(|| panic!("{:#010x}: no special ammunition", r.hash));
            let heavy = f.heavy.unwrap();
            for w in [first, later, heavy] {
                assert!(w.warn < w.spawn && w.spawn > 0, "{:#010x}: {w:?}", r.hash);
            }
            // Mayhem's, and a Supremacy with a Mayhem's times.
            assert_eq!(f.heavy_most > 1, r.time_limit_s == 420, "{:#010x}", r.hash);
            none += usize::from(f.heavy_most == 0);
            neutral += usize::from(f.neutral_heavy);
            assert_eq!(f.neutral_heavy, f.heavy_wins > 0, "{:#010x}", r.hash);
            assert_eq!(f.neutral_heavy, data.mode_of_record(r.hash).unwrap().rounds.is_some(), "{:#010x}", r.hash);
        }
        assert!(neutral > 0 && none > 0);
        let text = std::fs::read_to_string(std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../../fixtures/56578/scripts/crucible-rows.tsv")).unwrap();
        for (world, m) in crate::pvp_objectives::rows(&text).unwrap().iter().filter(|(w, _)| !w.starts_with("pvp_srl")) {
            let f = Field::new(m, FieldRules::of(&data.records.rules[0].delays), |_| true);
            assert!(f.special.rows.len() >= 3 && f.heavy_sides.len() == 2 && f.heavy_neutral.len() == 1 && f.lock.is_some() && f.voice.is_some(), "{world}");
            assert!(f.special.rows.len() <= crate::row_encoders::FILTER_CAPACITY, "{world}");
        }
    }
}
