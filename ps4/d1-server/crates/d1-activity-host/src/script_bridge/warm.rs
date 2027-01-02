// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later

//! The replay before anybody is back: for each fresh record a new host starts the scripts at once and tells them all they were
//! told. The run that goes on with the record ([`super::going_on`]) then finds the answers ready.

use super::*;
use crate::goes_on::{Head, Record, Step};
use std::path::{Path, PathBuf};

/// Script processes kept waiting for their players at most.
// shortcut: the missions beyond it are replayed when their players come; more when a host has the memory (some 100 MB each).
const MOST: usize = 8;

/// A sidecar told everything ahead. To the bridge it is one that answers at once: what the bridge tells it again is dropped.
pub(super) struct Warm {
    inner: Box<dyn SidecarLink>,
    steps: std::vec::IntoIter<Step>,
    next: Option<Step>,
    loaded: bool,
    /// Ticks sent and not answered yet.
    waiting: u64,
    /// The answers, up to each hard wipe: the bridge does its own part of one between them.
    answers: VecDeque<VecDeque<LinkEvent>>,
    /// The lines the bridge will tell again: the hello and every step.
    again: u64,
    closed: bool,
}

impl Warm {
    pub(super) fn new(mut inner: Box<dyn SidecarLink>, hello: &HostMsg, steps: Vec<Step>) -> Result<Self, String> {
        inner.send(hello)?;
        let again = 1 + steps.iter().map(|s| if let Step::Ticks(a, b) = s { b - a + 1 } else { 1 }).sum::<u64>();
        Ok(Self { inner, steps: steps.into_iter(), next: None, loaded: false, waiting: 0, answers: VecDeque::from([VecDeque::new()]), again, closed: false })
    }

    fn done(&self) -> bool {
        self.closed || (self.loaded && self.waiting == 0 && self.next.is_none() && self.steps.len() == 0)
    }

    fn pump(&mut self) -> Result<(), String> {
        while !self.closed {
            let Some(e) = self.inner.poll() else { break };
            match &e {
                LinkEvent::Msg(SidecarMsg::Loaded { .. }) => self.loaded = true,
                LinkEvent::Msg(SidecarMsg::TickDone { .. }) => self.waiting = self.waiting.saturating_sub(1),
                LinkEvent::Closed(_) => self.closed = true,
                _ => {}
            }
            self.answers.back_mut().expect("there is always one").push_back(e);
        }
        while self.loaded && !self.closed {
            let Some(step) = self.next.take().or_else(|| self.steps.next()) else { break };
            match step {
                Step::Msg(HostMsg::HardWipe) if self.waiting > 0 => {
                    self.next = Some(step);
                    break;
                }
                Step::Ticks(a, b) => {
                    for now in a..=b {
                        self.waiting += 1;
                        self.inner.send(&HostMsg::Tick { now })?;
                    }
                }
                Step::Msg(m) => {
                    if m == HostMsg::HardWipe {
                        self.answers.push_back(VecDeque::new());
                    }
                    self.inner.send(&m)?;
                }
            }
        }
        Ok(())
    }
}

impl SidecarLink for Warm {
    fn send(&mut self, msg: &HostMsg) -> Result<(), String> {
        if self.again == 0 {
            return self.inner.send(msg);
        }
        self.again -= 1;
        if *msg == HostMsg::HardWipe {
            // Every tick before it was answered, here as there. What else was not read yet is read after it, as from a process.
            self.pump()?;
            let mut rest = self.answers.pop_front().unwrap_or_default();
            rest.extend(self.answers.pop_front().unwrap_or_default());
            self.answers.push_front(rest);
        }
        Ok(())
    }

    fn poll(&mut self) -> Option<LinkEvent> {
        if let Err(e) = self.pump() {
            return Some(LinkEvent::Closed(e));
        }
        self.answers.front_mut()?.pop_front()
    }
}

type Slot = Arc<Mutex<Option<Warm>>>;
/// By the record's file; empty once somebody goes on with it.
static WARM: Mutex<BTreeMap<PathBuf, Slot>> = Mutex::new(BTreeMap::new());

fn lock<T>(m: &Mutex<T>) -> std::sync::MutexGuard<'_, T> {
    m.lock().unwrap_or_else(|e| e.into_inner())
}

/// The scripts of this record, if they were started ahead and still run.
pub(super) fn take(record: &Path) -> Option<Box<dyn SidecarLink>> {
    let slot = lock(&WARM).get(record)?.clone();
    let warm = lock(&slot).take().filter(|w| !w.closed)?;
    tracing::info!("⭐ the mission goes on: its scripts were started ahead{}", if warm.done() { " and are ready" } else { "" });
    Some(Box::new(warm))
}

/// Starts the scripts of every record somebody may come back to, the newest first. Each record once.
pub(crate) fn start(config: &Arc<ScriptConfig>, records: Vec<Record>) {
    let mut met = std::collections::BTreeSet::new();
    for r in records {
        // A player goes on with the newest only.
        let new: Vec<bool> = r.seats().map(|s| met.insert(s.identity.clone())).collect();
        let Some(a) = config.scripted(r.head.activity).filter(|_| new.contains(&true)) else { continue };
        let mut all = lock(&WARM);
        if all.contains_key(r.path()) || all.values().filter(|s| lock(s).is_some()).count() >= MOST {
            continue;
        }
        let launched = (ScriptBridge::process_launcher(config))(a);
        let warm = launched.and_then(|link| Warm::new(link, &hello(config, a, &r.head), r.steps.clone()));
        let path = r.path().to_owned();
        match warm {
            Ok(warm) => {
                let slot = Arc::new(Mutex::new(Some(warm)));
                all.insert(path.clone(), slot.clone());
                std::thread::spawn(move || pump_until_taken(&slot, &path));
            }
            Err(e) => tracing::warn!("the mission goes on: {} not started ahead ({e})", a.activity),
        }
    }
}

fn pump_until_taken(slot: &Slot, record: &Path) {
    let since = Instant::now();
    let mut told = false;
    loop {
        let wait = {
            let mut held = lock(slot);
            let Some(warm) = held.as_mut() else { return };
            if warm.pump().is_err() || warm.closed || !record.exists() {
                *held = None; // the bridge starts its own, or nobody comes any more
                return;
            }
            if warm.done() && !told {
                told = true;
                tracing::info!("⭐ the mission goes on: {} is ready after {:.1} s", record.display(), since.elapsed().as_secs_f64());
            }
            if told { 500 } else { 5 }
        };
        std::thread::sleep(Duration::from_millis(wait));
    }
}

/// How the scripts of `a` are started.
pub(super) fn hello(config: &ScriptConfig, a: &ScriptedActivity, head: &Head) -> HostMsg {
    HostMsg::Hello {
        proto: PROTO,
        build: "56578".into(),
        activity: a.activity.clone(),
        activity_hash: (a.hash != 0).then_some(a.hash),
        wrath_cache: (a.activity == "raid_promise" && a.hash != 0).then_some(true),
        bundles_path: a.bundles_path.clone(),
        incidents_path: config.incidents_path.clone(),
        tick_hz: TICK_HZ,
        phase_index: head.phase_index,
        seed: Some(head.seed),
        week: head.week,
    }
}
