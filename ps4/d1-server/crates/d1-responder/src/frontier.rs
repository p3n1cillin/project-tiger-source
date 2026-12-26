// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//! `D1_STORY_FRONTIER`: the Director opens the next mission once the one before it is finished.
//!
//! A Director node opens on unlock flags and unlock values the server serves
//! (`story-nodes.tsv`), and finishing a mission only records its completion. So what to serve is
//! worked out from the Guardian's completions each time 503/205 are built
//! (`story-frontier.tsv`): nothing is saved, and finished Guardians are right at once.

use std::collections::{BTreeMap, BTreeSet};
use std::sync::OnceLock;

use crate::player_store::Store;

pub const KNOB: &str = "D1_STORY_FRONTIER";
/// The 503/205 pair list holds 50 (`d1_bap::unlock_flag_bodies`).
const LIST_MAX: usize = 50;
const TABLE: &str = include_str!("../../../../fixtures/56578/progression/story-frontier.tsv");

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Need {
    Done(u16),
    Level(u32),
}

struct Row {
    name: &'static str,
    /// Flags that mark the row done; any one of them.
    done: Vec<u16>,
    /// Every clause must hold; any one of a clause's needs.
    after: Vec<Vec<Need>>,
    class: Option<u8>,
    open: Vec<u16>,
    open_values: Vec<(u16, u32)>,
    done_values: Vec<(u16, u32)>,
}

fn list(field: &str, sep: char) -> impl Iterator<Item = &str> {
    field.split(sep).filter(|x| !x.is_empty() && *x != "-")
}

fn flags(field: &str, sep: char) -> Vec<u16> {
    list(field, sep).map(|x| x.parse().expect("story-frontier.tsv: a flag row")).collect()
}

/// `index=value`, the value signed (the client reads it as s32; -1 is a finished quest line).
fn values(field: &str) -> Vec<(u16, u32)> {
    list(field, ',')
        .map(|x| {
            let (i, v) = x.split_once('=').expect("story-frontier.tsv: index=value");
            (i.parse().expect("value index"), v.parse::<i32>().expect("value") as u32)
        })
        .collect()
}

fn rows() -> &'static [Row] {
    static ROWS: OnceLock<Vec<Row>> = OnceLock::new();
    ROWS.get_or_init(|| {
        TABLE
            .lines()
            .filter(|l| !l.starts_with('#') && !l.starts_with("name\t") && !l.is_empty())
            .map(|l| {
                let f: Vec<&'static str> = l.split('\t').collect();
                assert_eq!(f.len(), 9, "story-frontier.tsv: {l}");
                let need = |x: &str| match x.strip_prefix('L') {
                    Some(level) => Need::Level(level.parse().expect("level")),
                    None => Need::Done(x.parse().expect("done flag")),
                };
                Row {
                    name: f[0],
                    done: flags(f[2], '|'),
                    after: list(f[3], ',').map(|c| c.split('|').map(need).collect()).collect(),
                    class: f[4].parse().ok(),
                    open: flags(f[5], ','),
                    open_values: values(f[6]),
                    done_values: values(f[7]),
                }
            })
            .collect()
    })
}

/// What the table reads of a Guardian.
#[derive(Debug, Clone, Default)]
pub struct Progress {
    /// Completion flags (master flag-table rows) of the finished activities.
    pub done: BTreeSet<u16>,
    /// None when not known: a level need is then not met.
    pub level: Option<u32>,
    /// 0 Titan, 1 Hunter, 2 Warlock; None skips the class rows.
    pub class: Option<u8>,
}

impl Row {
    fn is_done(&self, p: &Progress) -> bool {
        self.done.iter().any(|f| p.done.contains(f))
    }

    fn unlocked(&self, p: &Progress) -> bool {
        self.class.is_none_or(|c| p.class == Some(c))
            && self.after.iter().all(|clause| {
                clause.iter().any(|n| match n {
                    Need::Done(f) => p.done.contains(f),
                    Need::Level(l) => p.level.is_some_and(|have| have >= *l),
                })
            })
    }
}

/// `base` with the open flags of the unlocked, unfinished rows, never past [`LIST_MAX`]: a row
/// that does not fit whole waits (its name is returned), later rows of the table first. `base`
/// itself is never cut.
pub fn open_flags(mut base: Vec<u16>, p: &Progress) -> (Vec<u16>, Vec<&'static str>) {
    let mut dropped = Vec::new();
    for r in rows().iter().filter(|r| !r.is_done(p) && r.unlocked(p)) {
        let new: Vec<u16> = r.open.iter().copied().filter(|f| !base.contains(f)).collect();
        if base.len() + new.len() > LIST_MAX {
            dropped.push(r.name);
        } else {
            base.extend(new);
        }
    }
    (base, dropped)
}

/// The unlock values of the finished quest lines and of the quest steps now open.
pub fn open_values(p: &Progress) -> Vec<(u16, u32)> {
    let mut out = BTreeMap::new();
    for r in rows() {
        if r.is_done(p) {
            out.extend(r.done_values.iter().copied());
        } else if r.unlocked(p) {
            out.extend(r.open_values.iter().copied());
        }
    }
    out.into_iter().collect()
}

fn enabled() -> bool {
    std::env::var(KNOB).is_ok_and(|v| v.trim() == "1")
}

/// The current character's progress: the completion record of its profile, and the completions
/// the store noted.
fn progress(s: &Store) -> Progress {
    let c = s.chr();
    let subs = c.summary.as_ref().map(|m| &m.completion_subs);
    let done = crate::tables::tables()
        .activities
        .values()
        .filter_map(|a| match a.completion {
            Some((row, 3, sub)) => (c.completions.contains_key(&a.index) || subs.is_some_and(|m| m.get(&sub) == Some(&2))).then_some(row),
            _ => None,
        })
        .collect();
    Progress {
        done,
        level: c.summary.as_ref().map(|m| m.level),
        class: crate::player_store::guardian_class(c.profile_object.as_deref()),
    }
}

/// The served unlock list of `s`'s character; `list` unchanged with the knob off.
pub fn serve_flags(s: &Store, list: Vec<u16>) -> Vec<u16> {
    if !enabled() {
        return list;
    }
    let (out, dropped) = open_flags(list, &progress(s));
    if !dropped.is_empty() {
        tracing::warn!("      ⛔ {KNOB}: the unlock list is full ({LIST_MAX}); not yet open: {}", dropped.join(", "));
    }
    out
}

/// Add the frontier's unlock values for the playing character to `values`; a value already there
/// (a held quest's step) stands.
pub fn add_values(values: &mut Vec<(u16, u32)>) {
    if !enabled() {
        return;
    }
    for v in crate::player_store::view(|s| open_values(&progress(s))).unwrap_or_default() {
        if !values.iter().any(|have| have.0 == v.0) {
            values.push(v);
        }
    }
    values.sort_unstable();
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::director::{eval, rules, Op, Rule};

    const NODES: &str = include_str!("../../../../fixtures/56578/progression/story-nodes.tsv");
    const PROFILE: &str = include_str!("../../../../profiles/lab-base.env");
    const BLACK_GARDEN: u16 = 156;

    struct Node {
        hash: u32,
        states: Vec<(u8, Vec<Op>)>,
    }

    fn nodes() -> Vec<Node> {
        NODES
            .lines()
            .filter(|l| !l.starts_with('#') && !l.starts_with("map\t"))
            .map(|l| {
                let f: Vec<&str> = l.split('\t').collect();
                let states = f[2]
                    .split(';')
                    .map(|e| {
                        let (state, ops) = e.split_once('=').unwrap();
                        let ops = list(ops, ',').map(|o| {
                            let (op, operand) = o.split_once(':').unwrap();
                            Op { op: op.parse().unwrap(), operand: operand.parse().unwrap() }
                        });
                        (state.parse().unwrap(), ops.collect())
                    })
                    .collect();
                Node { hash: u32::from_str_radix(f[1], 16).unwrap(), states }
            })
            .collect()
    }

    /// The node hashes each table row names, in row order.
    fn row_nodes() -> Vec<Vec<u32>> {
        TABLE
            .lines()
            .filter(|l| !l.starts_with('#') && !l.starts_with("name\t") && !l.is_empty())
            .map(|l| list(l.split('\t').nth(1).unwrap(), ',').map(|h| u32::from_str_radix(h, 16).unwrap()).collect())
            .collect()
    }

    fn base() -> Vec<u16> {
        let line = PROFILE.lines().find_map(|l| l.strip_prefix("D1_UNLOCK_FLAGS=")).unwrap();
        flags(line.trim(), ',')
    }

    /// What the client would read: served flags and completions, and the values.
    struct World {
        flags: BTreeSet<u16>,
        values: Vec<(u16, u32)>,
    }

    impl World {
        fn of(p: &Progress, on: bool) -> World {
            let (served, values) = if on { (open_flags(base(), p).0, open_values(p)) } else { (base(), Vec::new()) };
            assert!(served.len() <= LIST_MAX, "{} flags", served.len());
            World { flags: served.into_iter().chain(p.done.iter().copied()).collect(), values }
        }
        fn eval(&self, ops: &[Op]) -> bool {
            let flag = |r: u16| if self.flags.contains(&r) { 2 } else { 0 };
            let value = |i: u16| self.values.iter().find(|v| v.0 == i).map_or(0, |v| i64::from(v.1 as i32));
            ops.is_empty() || eval(ops, &flag, &value).expect("a well formed expression")
        }
        fn state(&self, n: &Node) -> u8 {
            n.states.iter().filter(|s| self.eval(&s.1)).map(|s| s.0).last().unwrap_or(0)
        }
        fn selectable(&self, nodes: &[Node], hash: &[u32]) -> bool {
            nodes.iter().any(|n| hash.contains(&n.hash) && matches!(self.state(n), 3 | 4))
        }
        fn launches(&self, rule: &Rule) -> bool {
            rule.iter().all(|e| self.eval(e))
        }
    }

    /// Nothing selectable or launchable with the knob off stops being so with it on.
    fn nothing_closes(p: &Progress, nodes: &[Node], rules: &BTreeMap<u16, Rule>) {
        let (off, on) = (World::of(p, false), World::of(p, true));
        for n in nodes {
            assert!(!matches!(off.state(n), 3 | 4) || matches!(on.state(n), 3 | 4), "node {:08x} closed at {:?}", n.hash, p.done);
        }
        for (index, rule) in rules {
            assert!(!off.launches(rule) || on.launches(rule), "activity {index} closed at {:?}", p.done);
        }
    }

    /// Plays every mission the Director offers, one at a time. Returns the longest served list.
    fn walk(class: u8) -> usize {
        let (nodes, row_nodes, rules) = (nodes(), row_nodes(), rules());
        let mut p = Progress { done: BTreeSet::new(), level: Some(1), class: Some(class) };
        assert_eq!(open_flags(base(), &p).0, base(), "a new Guardian is served the list as it is");
        assert!(open_values(&p).is_empty());
        p.done.insert(BLACK_GARDEN);
        let (mut longest, mut order) = (0, Vec::new());
        loop {
            let w = World::of(&p, true);
            longest = longest.max(open_flags(base(), &p).0.len());
            nothing_closes(&p, &nodes, &rules);
            let mut next = None;
            for (r, hash) in rows().iter().zip(&row_nodes).filter(|(r, _)| !r.done.is_empty()) {
                if r.is_done(&p) {
                    continue;
                }
                if !r.unlocked(&p) {
                    assert!(!w.selectable(&nodes, hash), "{} is selectable too early", r.name);
                } else if next.is_none() && (hash.is_empty() || w.selectable(&nodes, hash)) {
                    let launches = crate::tables::tables().activities.values().any(|a| {
                        a.completion.is_some_and(|c| r.done.contains(&c.0)) && rules.get(&a.index).is_some_and(|rule| w.launches(rule))
                    });
                    assert!(launches, "{} shows but its launch rule fails", r.name);
                    next = Some(r);
                }
            }
            let Some(r) = next else { break };
            order.push(r.name);
            p.done.insert(r.done[0]);
        }
        for r in rows().iter().filter(|r| !r.done.is_empty() && r.class.is_none_or(|c| c == class)) {
            assert!(r.is_done(&p), "{} is never reached (played {order:?})", r.name);
        }
        longest
    }

    #[test]
    fn a_new_guardian_reaches_every_story_node_in_turn() {
        for class in 0..3 {
            eprintln!("class {class}: longest served list {}", walk(class));
        }
    }

    #[test]
    fn a_mission_finished_out_of_order_opens_what_follows_it() {
        let (nodes, rules) = (nodes(), rules());
        // The Dreadnaught picked from the launcher, nothing before it.
        let p = Progress { done: [3850].into(), level: Some(10), class: Some(1) };
        let w = World::of(&p, true);
        assert!(w.selectable(&nodes, &[0x13bc_934c]), "The Coming War");
        assert!(w.selectable(&nodes, &[0xbb66_2928]), "Enemy of My Enemy");
        assert!(w.selectable(&nodes, &[0x92cd_1476]), "Dread Patrol");
        assert!(!w.selectable(&nodes, &[0x5bf0_aa06]), "Cayde's Stash waits for The Coming War");
        nothing_closes(&p, &nodes, &rules);
    }

    #[test]
    fn finished_quest_lines_are_served_as_minus_one() {
        let p = Progress { done: [3849, 3825, 5715].into(), level: Some(40), class: None };
        let v = open_values(&p);
        for index in [951, 982, 1473] {
            assert!(v.contains(&(index, u32::MAX)), "{index}: {v:?}");
        }
        let w = World::of(&p, true);
        let nodes = nodes();
        for (node, name) in [(0xacae_59ea, "King's Fall"), (0x2bb1_d9fe, "Patrol the Dreadnaught"), (0x410a_07b3, "Patrol the Plaguelands")] {
            assert!(w.selectable(&nodes, &[node]), "{name}");
        }
    }

    #[test]
    fn a_full_list_drops_the_last_rows_and_never_the_base() {
        let p = Progress { done: [3824, 3849].into(), level: Some(40), class: Some(0) };
        let (served, dropped) = open_flags(base(), &p);
        assert!(served.len() <= LIST_MAX && served.starts_with(&base()));
        assert!(!dropped.is_empty() && served.contains(&435));
        let full: Vec<u16> = (1..=LIST_MAX as u16).collect();
        assert_eq!(open_flags(full.clone(), &p).0, full);
    }

    #[test]
    fn the_knob_off_serves_the_list_unchanged() {
        assert!(!enabled(), "no test sets {KNOB}");
        let mut v = vec![(7, 100)];
        add_values(&mut v);
        assert_eq!(v, [(7, 100)]);
    }

    /// Every node that opens on a per-mission flag or a quest value has a row (opened or not).
    #[test]
    fn every_gated_story_node_has_a_row() {
        let named: BTreeSet<u32> = row_nodes().into_iter().flatten().collect();
        let all = nodes();
        for n in &all {
            let gated = n.states.iter().filter(|s| s.0 == 3).flat_map(|s| &s.1).any(|o| match o.op {
                crate::director::OP_FLAG => matches!(o.operand, 3400..=3699 | 4821 | 5445 | 5701..=5704),
                crate::director::OP_UNLOCK_VALUE => matches!(o.operand, 951 | 982 | 1448 | 1473 | 1493 | 1499),
                _ => false,
            });
            assert!(!gated || named.contains(&n.hash), "node {:08x} has no row in story-frontier.tsv", n.hash);
        }
        for hash in named {
            assert!(all.iter().any(|n| n.hash == hash), "node {hash:08x} is not in story-nodes.tsv");
        }
    }
}
