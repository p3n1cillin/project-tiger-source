// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later

//! The jukebox of the Tower's hangar lounge (#1860): whoever uses it hears a track there, and so does everybody else in that Tower.
//!
//! Known (56578 content): the object `o_jukebox` can be used by itself, no row turns it on or off. It has no identifier, so the
//! client's `interaction` report names none and only its place tells which object it was. Beside it the bundle has eleven
//! sequences, `track[0]` to `track[10]`, each 25 s long, and the point `ap_jukebox`. The client puts a sequence's sound where the
//! row it names as its target stands (`0x40C970`, `0x109880`); without one it has no place.
//!
//! Inferred: the point is the tracks' target. Nothing else in the bundle could name it.
//!
//! Ours: which track comes next (any but the last one; one recording has track 6 and later track 5), that a use while one
//! plays starts another, [`REACH`] and [`AGAIN`].

use std::collections::HashMap;
use std::sync::{Arc, Mutex, OnceLock, Weak};
use std::time::{Duration, Instant};

use serde_json::json;

use d1_oracle::sensor::SensorClientRef;

use crate::row_encoders::{EncodeContext, Encoded, MappedRef, RowEncoders, KIND_SEQUENCE};
use crate::rows::RowKey;

const KIND_POINT: u8 = 0x2C;
/// The rows of `track[0]` to `track[10]`, the same in every Tower.
const FIRST_TRACK: i16 = 43;
const TRACKS: usize = 11;
const LENGTH: Duration = Duration::from_secs(25);
/// Where the content places the object, the same in every Tower.
const PLACE: [f32; 3] = [120.63, 106.08, -11.23];
/// Ours: how far from it, in metres, a report may be and still mean it.
const REACH: f32 = 3.0;
/// Ours: a use this soon after the last one is the same one, told by another client.
const AGAIN: Duration = Duration::from_secs(1);

/// The hangar's bundle in `world`, and the row of its `ap_jukebox`.
fn hangar(world: &str) -> Option<(u32, i16)> {
    Some(match world {
        "city_tower_default1" | "city_tower_queen" | "city_tower_fol" | "city_tower_crimson" => (0x19D4_3443, 79),
        "city_tower_srl" | "city_tower_chalice" => (0x228F_7337, 79),
        "city_tower_harvest" => (0x88AB_9421, 103),
        _ => return None,
    })
}

/// What plays in one Tower: the same for everybody in it.
#[derive(Debug, Default)]
struct Music {
    /// How many tracks were started: the step their sequence goes out with, a new one each time.
    plays: u32,
    track: usize,
    since: Option<Instant>,
}

impl Music {
    fn next(&mut self, any: u64, now: Instant) -> bool {
        if self.since.is_some_and(|t| now.saturating_duration_since(t) < AGAIN) {
            return false;
        }
        let on = 1 + (any % (TRACKS as u64 - 1)) as usize;
        self.track = if self.plays == 0 { any as usize % TRACKS } else { (self.track + on) % TRACKS };
        self.plays += 1;
        self.since = Some(now);
        true
    }

    /// The track that plays: its number, its play and its start.
    fn playing(&self, now: Instant) -> Option<(usize, u32, Instant)> {
        self.since.filter(|t| now.saturating_duration_since(*t) < LENGTH).map(|t| (self.track, self.plays, t))
    }
}

/// The music of the Tower with this host id; it ends with its last connection.
fn music(host: u64) -> Arc<Mutex<Music>> {
    static TOWERS: OnceLock<Mutex<HashMap<u64, Weak<Mutex<Music>>>>> = OnceLock::new();
    let mut all = TOWERS.get_or_init(Default::default).lock().unwrap_or_else(|e| e.into_inner());
    all.retain(|_, w| w.strong_count() > 0);
    if let Some(m) = all.get(&host).and_then(Weak::upgrade) {
        return m;
    }
    let m = Arc::new(Mutex::new(Music::default()));
    all.insert(host, Arc::downgrade(&m));
    m
}

/// One connection's view of its Tower's jukebox.
pub struct Jukebox {
    group: u32,
    point: i16,
    /// Its Tower's; asked for late, as a guest takes the shared Tower's host id only at the end of the join.
    music: Option<Arc<Mutex<Music>>>,
    /// The track and play this client was last told of; `None` once it was told that it is over.
    told: Option<(usize, u32)>,
    encoders: RowEncoders,
}

impl std::fmt::Debug for Jukebox {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("Jukebox").field("told", &self.told).finish()
    }
}

impl Jukebox {
    /// The jukebox of `world`; `None` where there is none.
    pub fn for_world(world: &str) -> Option<Self> {
        let (group, point) = hangar(world)?;
        Some(Self { group, point, music: None, told: None, encoders: RowEncoders::new() })
    }

    fn music(&mut self, host: u64) -> std::sync::MutexGuard<'_, Music> {
        self.music.get_or_insert_with(|| music(host)).lock().unwrap_or_else(|e| e.into_inner())
    }

    /// The client reports the use of an object standing at `at`, in the Tower `host`. Whether it was the jukebox and a track starts.
    pub fn used(&mut self, host: u64, at: Option<[f32; 3]>, any: u64, now: Instant) -> bool {
        let near = at.is_some_and(|p| p.iter().zip(PLACE).map(|(a, b)| (a - b).powi(2)).sum::<f32>() <= REACH * REACH);
        near && self.music(host).next(any, now)
    }

    /// This client was told of a track that is not over: a full list now would stop it.
    pub fn playing(&self) -> bool {
        self.told.is_some()
    }

    /// A full list went out, or the last rows did not: what plays is told again.
    pub fn tell_again(&mut self) {
        self.told = None;
    }

    /// The rows this client is to be told now: the track that is over, the one that began.
    pub fn due(&mut self, host: u64, now: Instant, stamp_tick: u32) -> Vec<SensorClientRef> {
        let plays = self.music(host).playing(now);
        if self.told == plays.map(|(track, play, _)| (track, play)) {
            return Vec::new();
        }
        let before = self.told.take().filter(|b| plays.is_none_or(|p| p.0 != b.0));
        let over = before.map(|(track, _)| (track, json!({"playing": null})));
        let begun = plays.map(|(track, play, since)| {
            // In this client's own clock; whoever came later hears it from where it is.
            let gone = (now.saturating_duration_since(since).as_secs_f64() * f64::from(crate::script_bridge::TICK_HZ)) as u32;
            self.told = Some((track, play));
            (track, json!({"playing": {"id": play, "startedAt": stamp_tick.saturating_sub(gone)}, "target": self.point}))
        });
        over.into_iter().chain(begun).filter_map(|(track, state)| self.encode(track, &state, stamp_tick)).collect()
    }

    fn encode(&mut self, track: usize, state: &serde_json::Value, stamp_tick: u32) -> Option<SensorClientRef> {
        let key = RowKey { group: self.group, kind: KIND_SEQUENCE, index: FIRST_TRACK + track as i16 };
        let group = self.group;
        let point = |v: &serde_json::Value| Some(MappedRef { group, kind: KIND_POINT, index: v.as_i64()? as i16 });
        match self.encoders.encode(key, "sequence", state, None, EncodeContext { stamp_tick, machine: 0 }, &point) {
            Encoded::Row(row) => Some(row.to_client(key)),
            other => {
                tracing::warn!("jukebox: {key} not encoded: {other:?}");
                None
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const TOWER: &str = "city_tower_default1";

    /// `(row, start, step, target)` of each sequence row.
    fn rows(due: &[SensorClientRef]) -> Vec<(i16, u32, u8, (u32, u8, i16))> {
        due.iter()
            .map(|c| {
                let (tag, i) = c.a_value.as_ref().unwrap();
                assert_eq!((*tag, i.len(), c.name_i8), (crate::row_encoders::TAG_SEQUENCE, 32, KIND_SEQUENCE));
                let word = |at: usize| u32::from_le_bytes(i[at..at + 4].try_into().unwrap());
                (c.name_sub, word(0), i[4], (word(0x18), i[0x1C], i16::from_le_bytes([i[0x1E], i[0x1F]])))
            })
            .collect()
    }

    #[test]
    fn a_use_plays_a_track_at_the_jukebox_and_the_next_use_another() {
        let t0 = Instant::now();
        const HOST: u64 = 0xD1A0_0000_0000_1860;
        let mut a = Jukebox::for_world(TOWER).unwrap();
        assert!(a.due(HOST, t0, 100).is_empty(), "silent until somebody uses it");
        assert!(!a.used(HOST, Some([0.0; 3]), 6, t0) && !a.used(HOST, None, 6, t0), "another object, and a report without a place");
        assert!(a.used(HOST, Some([120.6, 106.1, -11.2]), 6, t0));
        let at = (0x19D4_3443, KIND_POINT, 79);
        assert_eq!(rows(&a.due(HOST, t0, 100)), [(49, 100, 1, at)]);
        assert!(a.playing() && a.due(HOST, t0 + Duration::from_secs(9), 190).is_empty(), "told once");
        assert!(!a.used(HOST, Some(PLACE), 3, t0 + Duration::from_millis(300)), "the same use, from another client");

        // Another one before the first is over: that one stops.
        let t1 = t0 + Duration::from_secs(10);
        assert!(a.used(HOST, Some(PLACE), 9, t1));
        let none = (crate::row_encoders::NONE_HASH, 0xFF, -1);
        assert_eq!(rows(&a.due(HOST, t1, 200)), [(49, u32::MAX, 0xFF, none), (48, 200, 2, at)]);
        // It ends by itself.
        assert!(a.due(HOST, t1 + Duration::from_secs(24), 440).is_empty());
        assert_eq!(rows(&a.due(HOST, t1 + LENGTH, 450)), [(48, u32::MAX, 0xFF, none)]);
        assert!(!a.playing() && a.due(HOST, t1 + LENGTH, 451).is_empty());
    }

    #[test]
    fn everybody_in_one_tower_hears_the_same_and_a_newcomer_from_where_it_is() {
        let (t0, host) = (Instant::now(), 0xD1A0_0000_0000_1861);
        let mut a = Jukebox::for_world(TOWER).unwrap();
        let mut b = Jukebox::for_world(TOWER).unwrap();
        let mut elsewhere = Jukebox::for_world(TOWER).unwrap();
        assert!(b.used(host, Some(PLACE), 0, t0));
        let t = t0 + Duration::from_secs(5);
        assert_eq!(rows(&a.due(host, t, 900))[0].1, 850);
        assert_eq!(rows(&b.due(host, t, 70))[0].1, 20);
        assert_eq!(rows(&a.due(host, t, 900)).len(), 0);
        a.tell_again();
        assert_eq!(rows(&a.due(host, t, 900))[0].1, 850, "after a full list, from where it is");
        assert!(elsewhere.due(host + 1, t, 900).is_empty());
    }

    #[test]
    fn a_track_never_follows_itself_and_every_one_can_come() {
        let now = Instant::now();
        for last in 0..TRACKS {
            let after = |any| {
                let mut m = Music { plays: 1, track: last, since: Some(now) };
                assert!(m.next(any, now + AGAIN));
                m.track
            };
            let mut next: Vec<usize> = (0..10).map(after).collect();
            next.sort_unstable();
            assert_eq!(next, (0..TRACKS).filter(|t| *t != last).collect::<Vec<_>>(), "after track {last}");
        }
    }

    #[test]
    fn the_towers_have_one_and_nothing_else_does() {
        for world in ["city_tower_default1", "city_tower_queen", "city_tower_harvest", "city_tower_srl", "city_tower_fol", "city_tower_crimson", "city_tower_chalice"] {
            assert!(Jukebox::for_world(world).is_some(), "{world}");
        }
        assert!(Jukebox::for_world("social_landing").is_none() && Jukebox::for_world("ambient_city_tower").is_none());
    }
}
