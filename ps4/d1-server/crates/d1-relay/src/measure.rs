// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
//! How well each player was connected, one log line per activity: what a "laggy" can be held against.

use crate::direct::LinkWord;
use std::sync::Mutex;
use std::time::{Duration, Instant};

#[derive(Default)]
struct State {
    activity: String,
    since: Option<Instant>,
    /// Round trips to the player's PC in ms, through the queue everything else waits in.
    trips: Vec<u32>,
    /// The longest this session's loop was late, and the longest the activity host took to answer.
    late: Duration,
    host: Duration,
    links: std::collections::BTreeMap<u8, LinkWord>,
}

#[derive(Default)]
pub struct Measure(Mutex<State>, std::sync::OnceLock<String>);

impl State {
    /// None: nothing worth a line.
    fn line(&self) -> Option<String> {
        let (since, mut t) = (self.since?, self.trips.clone());
        t.sort_unstable();
        let at = |p: usize| t.get((t.len() * p / 100).min(t.len().saturating_sub(1)));
        let (half, most, max) = (at(50)?, at(90)?, t.last()?);
        let links: Vec<String> = self
            .links
            .values()
            .map(|LinkWord(n, trip, all, direct, first)| {
                let of = |x: &u32| u64::from(*x) * 100 / u64::from((*all).max(1));
                match trip {
                    Some(ms) => format!("{n}:direct {ms} ms, first {}%, lost {}%", of(first), 100u64.saturating_sub(of(direct))),
                    None => format!("{n}:server"),
                }
            })
            .collect();
        Some(format!(
            "activity={:?} seconds={} trip_ms={half}/{most}/{max} late_ms={} host_ms={} players=[{}]",
            self.activity,
            since.elapsed().as_secs(),
            self.late.as_millis(),
            self.host.as_millis(),
            links.join("; ")
        ))
    }
}

impl Measure {
    pub fn trip(&self, ms: u64) {
        self.0.lock().unwrap().trips.push(ms.min(60_000) as u32);
    }

    pub fn late(&self, d: Duration) {
        let mut s = self.0.lock().unwrap();
        s.late = s.late.max(d);
    }

    pub fn host(&self, d: Duration) {
        let mut s = self.0.lock().unwrap();
        s.host = s.host.max(d);
    }

    /// The client's word on its direct connections (`LinkWord`s); anything else counts for nothing.
    pub fn links(&self, v: &serde_json::Value) {
        let Ok(words) = serde_json::from_value::<Vec<LinkWord>>(v.clone()) else { return };
        let mut s = self.0.lock().unwrap();
        for w in words.into_iter().filter(|w| (1..=crate::peer::MAX_PEERS).contains(&w.0)) {
            let e = s.links.entry(w.0).or_insert(LinkWord(w.0, None, 0, 0, 0));
            let sum = |a: u32, b: u32| a.saturating_add(b);
            *e = LinkWord(w.0, w.1.or(e.1), sum(e.2, w.2), sum(e.3, w.3), sum(e.4, w.4));
        }
    }

    /// What the player does now; the line of what they did before is logged when that changes.
    pub fn activity(&self, now: &str) {
        let mut s = self.0.lock().unwrap();
        if s.since.is_some() && s.activity == now {
            return;
        }
        let was = std::mem::replace(&mut *s, State { activity: now.into(), since: Some(Instant::now()), ..State::default() });
        drop(s);
        self.say(&was);
    }

    pub fn end(&self) {
        let was = std::mem::take(&mut *self.0.lock().unwrap());
        self.say(&was);
    }

    /// The session's id, for the lines.
    pub fn name(&self, session: &str) {
        let _ = self.1.set(session.into());
    }

    fn say(&self, s: &State) {
        if let Some(line) = s.line() {
            tracing::info!(session = self.1.get().map_or("?", |s| s), "connection: {line}");
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_line_says_how_each_activity_went() {
        let m = Measure::default();
        m.activity("Orbit");
        assert!(m.0.lock().unwrap().line().is_none(), "no round trip yet");
        for t in [40, 50, 60, 400] {
            m.trip(t);
        }
        m.late(Duration::from_millis(7));
        m.links(&serde_json::json!([[2, 30, 100, 95, 90], [3, null, 10, 0, 0], [99, 1, 1, 1, 1]]));
        m.links(&serde_json::json!([[2, 31, 100, 95, 90]]));
        m.links(&serde_json::json!("nonsense"));
        let l = m.0.lock().unwrap().line().unwrap();
        assert!(l.ends_with("trip_ms=60/400/400 late_ms=7 host_ms=0 players=[2:direct 31 ms, first 90%, lost 5%; 3:server]"), "{l}");
        m.activity("Strike");
        assert!(m.0.lock().unwrap().trips.is_empty(), "the next one starts anew");
    }
}
