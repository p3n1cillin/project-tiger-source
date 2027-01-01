// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
//! The SIVA Engines of Channeling the Corruption (Outbreak Prime's quest): its three puzzles.
//!
//! What the 56578 content says (`data/social/siva-engines.tsv`): an engine's charge is the one it starts with and what the lit node
//! of each column adds or takes away. The first engine has to be merged to one of its Binding Circuits; the charged and the
//! unstable ones are labelled with the two other classes, whose engines have to show the same charge, and Shiro-4 has a
//! replica of each.
//!
//! Ours: which of the first engines is whose, that any circuit does, and that the two others' engines are replicas in the player's own
//! inventory, so that it can be done alone.
//! shortcut: a real fireteam's engines are not compared, until its members' inventories can be read together.

use super::snapshot::{element as el, Snapshot, PROFILE_SLOTS};
use super::starter_quest as quest;
use super::{Refusal, Status};

const LINE: u32 = 0x786a_c5ba;

struct Engine {
    item: u32,
    grid: u32,
    /// The player's own, or a replica of another class's.
    replica: u32,
}
const fn engine(item: u32, grid: u32, replica: u32) -> Engine {
    Engine { item, grid, replica }
}

/// `(the quest's step, the Titan's, Hunter's and Warlock's engine)`. The labels (HW), (TW), (HT) say whose the later ones are.
const PUZZLES: [(u32, [Engine; 3]); 3] = [
    (2, [engine(3_176_925_312, 2_362_575_887, 0), engine(1_046_540_373, 3_506_744_198, 0), engine(4_215_682_659, 391_454_370, 0)]),
    (5, [
        engine(1_288_648_420, 580_508_807, 2_196_813_905),
        engine(291_397_688, 837_066_581, 1_518_021_613),
        engine(2_075_659_477, 1_788_415_050, 640_697_284),
    ]),
    (8, [
        engine(3_010_372_651, 3_107_409_408, 562_302_206),
        engine(3_617_248_857, 4_042_969_476, 4_088_336_240),
        engine(2_920_310_798, 2_881_577_153, 2_621_635_855),
    ]),
];

struct Node {
    grid: u32,
    index: u8,
    column: &'static str,
    byte: Option<usize>,
    values: Vec<i32>,
}

fn nodes(grid: u32) -> impl Iterator<Item = &'static Node> {
    static ALL: std::sync::OnceLock<Vec<Node>> = std::sync::OnceLock::new();
    let all = ALL.get_or_init(|| {
        crate::tables::rows(include_str!("../../data/social/siva-engines.tsv")).map(|r| Node {
            grid: r[0].parse().expect("a grid"),
            index: r[1].parse().expect("a node"),
            column: r[2],
            byte: r[3].parse().ok(),
            values: r[4].split(',').map(|v| v.parse().expect("a value")).collect(),
        }).collect()
    });
    all.iter().filter(move |n| n.grid == grid)
}

/// `(instance, item, grid)` of every engine held.
fn engines(s: &Snapshot) -> Vec<(u64, u32, u32)> {
    (0..PROFILE_SLOTS).map(|n| s.profile_slot(n)).filter(|e| e.1 != 0).filter_map(|e| {
        let item = crate::content::item_hash(e.0)?;
        let of = PUZZLES.iter().flat_map(|p| &p.1).find(|x| x.item == item || x.replica == item)?;
        Some((e.1, item, of.grid))
    }).collect()
}

/// The instances a request on `instance` needs: all the engines, if it is one.
pub(super) fn with_others(instance: u64) -> Vec<u64> {
    let profile = crate::player_store::view(|s| s.chr().profile_object.clone()).flatten().unwrap_or_default();
    let all: Vec<u64> = engines(&Snapshot { profile, ..Default::default() }).into_iter().map(|e| e.0).collect();
    if all.contains(&instance) { all } else { vec![instance] }
}

/// The engines of the step held are there, and no others.
pub(super) fn supply(s: &mut Snapshot, template: &[u8]) -> Vec<String> {
    let step = quest::held_line(s, LINE).map(|h| h.1);
    let wanted: Vec<(u32, u32)> = PUZZLES.iter().find(|p| Some(p.0) == step).into_iter().flat_map(|p| p.1.iter().enumerate())
        .map(|(class, e)| (if class == s.class_type as usize { e.item } else { e.replica }, e.grid))
        .filter(|w| w.0 != 0).collect();
    let mut notes = Vec::new();
    for (instance, item, _) in engines(s) {
        if !wanted.iter().any(|w| w.0 == item) {
            notes.push(s.remove_instance(instance).map_or_else(|e| e, |_| format!("SIVA Engine {item} is done with")));
        }
    }
    for (item, grid) in wanted {
        if !engines(s).iter().any(|e| e.1 == item) {
            let mut after = s.clone();
            match give(&mut after, item, grid, template) {
                Ok(what) => {
                    *s = after;
                    notes.push(what);
                }
                Err(e) => notes.push(format!("SIVA Engine {item} NOT given: {e}")),
            }
        }
    }
    notes
}

fn give(s: &mut Snapshot, item: u32, grid: u32, template: &[u8]) -> Result<String, String> {
    let content = crate::content::item_index(item).ok_or("no content index")?;
    let row = crate::content::grid_index(grid).ok_or("its grid has no content row")?;
    let soid = quest::new_step(s, content, template)?;
    let mut e = element(s, soid)?;
    e[el::GRID..el::GRID + 2].copy_from_slice(&row.to_le_bytes());
    e[el::NODE_STATES..el::NODE_STATES + el::NODE_STATE_COUNT].fill(0);
    roll(&mut e, soid);
    s.set_element(soid, e);
    Ok(format!("SIVA Engine {item} given as {soid:#x}"))
}

fn roll(e: &mut [u8], seed: u64) {
    let mut rng = crate::rewards::Rng::new(crate::rewards::seed_from_env(crate::player_store::unix_now()) ^ seed);
    // 60: each number of values a node has (3, 4, 5) is as likely.
    e[el::STEPS..el::STEPS + el::STEP_COUNT].fill_with(|| rng.range(0, 59) as u8);
}

fn element(s: &Snapshot, instance: u64) -> Result<Vec<u8>, String> {
    s.elements.get(&instance).cloned().ok_or_else(|| format!("instance {instance:#x} has no element"))
}

fn lit(e: &[u8], n: &Node) -> bool {
    e[el::NODE_STATES + usize::from(n.index)] > 0
}

/// The charge the engine shows; `None` while a column has no lit node.
fn charge(e: &[u8], grid: u32) -> Option<i32> {
    let worth = |n: &Node| n.values[n.byte.map_or(0, |b| usize::from(e[el::STEPS + b]) % n.values.len())];
    let mut columns = std::collections::BTreeMap::new();
    for n in nodes(grid).filter(|n| n.column == "influx" || n.column.parse::<u8>().is_ok()) {
        let sum = columns.entry(n.column).or_insert(None);
        if n.column == "influx" || lit(e, n) {
            *sum = Some(worth(n));
        }
    }
    columns.into_values().sum()
}

/// 801 and 802 on an engine; `None`: another item.
pub(super) fn activate(s: &mut Snapshot, instance: u64, node: i8, template: &[u8]) -> Option<Result<String, Refusal>> {
    let (_, item, grid) = engines(s).into_iter().find(|e| e.0 == instance)?;
    let mut after = s.clone();
    let done = press(&mut after, instance, grid, node, template);
    if done.is_ok() {
        *s = after;
    }
    Some(done.map_err(|e| Refusal::new(Status::NotAvailable, format!("SIVA Engine {item} node {node}: {e}"))))
}

fn press(s: &mut Snapshot, instance: u64, grid: u32, node: i8, template: &[u8]) -> Result<String, String> {
    let pressed = nodes(grid).find(|n| i16::from(n.index) == i16::from(node)).ok_or("no such node")?;
    if pressed.column == "submit" {
        return submit(s, instance, grid, template);
    }
    let mut e = element(s, instance)?;
    if pressed.column == "random" {
        let before = e[el::STEPS..].iter().take(el::STEP_COUNT).fold(instance, |n, b| (n << 8) ^ u64::from(*b)); // two presses in one second differ
        roll(&mut e, before);
    } else {
        for n in nodes(grid).filter(|n| n.column == pressed.column) {
            e[el::NODE_STATES + usize::from(n.index)] = u8::from(n.index == pressed.index);
        }
    }
    let shown = charge(&e, grid);
    s.set_element(instance, e);
    Ok(format!("SIVA Engine {instance:#x}: node {node}, charge {shown:?}"))
}

fn submit(s: &mut Snapshot, instance: u64, grid: u32, template: &[u8]) -> Result<String, String> {
    let (held, step) = quest::held_line(s, LINE).ok_or("its quest is not held")?;
    let puzzle = PUZZLES.iter().find(|p| p.0 == step).ok_or("the quest is at another step")?;
    if !puzzle.1.iter().any(|e| e.grid == grid) {
        return Err("an engine of another step".into());
    }
    let e = element(s, instance)?;
    let charge_now = charge(&e, grid).ok_or("a column has no lit node")?;
    if nodes(grid).any(|n| n.column == "circuit") {
        if !nodes(grid).any(|n| n.column == "circuit" && lit(&e, n) && n.values[0] == charge_now) {
            return Err(format!("{charge_now} is not the lit circuit's charge"));
        }
    } else {
        for other in &puzzle.1 {
            let (theirs, ..) = engines(s).into_iter().find(|x| x.2 == other.grid).ok_or("an engine is missing")?;
            let shown = charge(&element(s, theirs)?, other.grid);
            if shown != Some(charge_now) {
                return Err(format!("{charge_now} here, {shown:?} on another engine"));
            }
        }
    }
    let mut notes = vec![format!("SIVA Engines at {charge_now}; {}", quest::swap(s, LINE, held, step, template)?)];
    quest::settle(s, template, &mut notes);
    Ok(notes.join("; "))
}

#[cfg(test)]
mod tests {
    use super::*;
    const T: [u8; el::BYTES] = [0; el::BYTES];

    /// For each charge the engine can show, the nodes that do it.
    fn ways(e: &[u8], grid: u32) -> std::collections::BTreeMap<i32, Vec<u8>> {
        let start = charge_of_influx(grid);
        let mut all = std::collections::BTreeMap::from([(start, Vec::new())]);
        let columns: std::collections::BTreeSet<_> = nodes(grid).map(|n| n.column).filter(|c| c.parse::<u8>().is_ok()).collect();
        for column in columns {
            let mut next = std::collections::BTreeMap::new();
            for (sum, by) in &all {
                for n in nodes(grid).filter(|n| n.column == column) {
                    let add = n.values[n.byte.map_or(0, |b| usize::from(e[el::STEPS + b]) % n.values.len())];
                    next.entry(sum + add).or_insert_with(|| by.iter().copied().chain([n.index]).collect::<Vec<_>>());
                }
            }
            all = next;
        }
        all
    }

    fn charge_of_influx(grid: u32) -> i32 {
        nodes(grid).find(|n| n.column == "influx").unwrap().values[0]
    }

    #[test]
    fn each_class_solves_the_three_puzzles_alone() {
        let _env = crate::ENV_LOCK.lock().unwrap_or_else(|e| e.into_inner());
        std::env::set_var("D1_QUEST_VALUES", "1");
        for class in 0..3 {
            for (step, of) in &PUZZLES {
                let mut s = crate::investment::snapshot::tests::snapshot();
                s.class_type = class;
                s.minted = (0x9000..0x9040).collect();
                quest::new_step(&mut s, quest::line_step(LINE, *step).unwrap(), &T).unwrap();
                supply(&mut s, &T);
                let held = engines(&s);
                assert_eq!(held.len(), if *step == 2 { 1 } else { 3 }, "class {class} step {step}");
                assert!(supply(&mut s, &T).is_empty(), "given once");
                let all: Vec<_> = held.iter().map(|h| ways(&s.elements[&h.0], h.2)).collect();
                let goal = match nodes(held[0].2).find(|n| n.column == "circuit") {
                    Some(c) => {
                        activate(&mut s, held[0].0, c.index as i8, &T).unwrap().unwrap();
                        c.values[0]
                    }
                    None => *all[0].keys().find(|t| all.iter().all(|w| w.contains_key(t))).expect("a charge all three can show"),
                };
                let own = held.iter().find(|h| h.1 == of[class as usize].item).unwrap();
                let submit = nodes(own.2).find(|n| n.column == "submit").unwrap().index as i8;
                assert!(activate(&mut s, own.0, submit, &T).unwrap().is_err(), "nothing is lit");
                for (h, w) in held.iter().zip(&all) {
                    for n in &w[&goal] {
                        activate(&mut s, h.0, *n as i8, &T).unwrap().unwrap();
                    }
                }
                activate(&mut s, own.0, submit, &T).unwrap().unwrap();
                assert_eq!(quest::held_line(&s, LINE).unwrap().1, step + 1);
                assert!(engines(&s).is_empty(), "the engines are done with");
            }
        }
        std::env::remove_var("D1_QUEST_VALUES");
    }
}
