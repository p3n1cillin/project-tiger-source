// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
//! The Sleeper Simulant: from the four relics enemies leave to the rifle.
//!
//! What the 56578 content says: the Gunsmith's conversations each take one held item (their only condition is a flag, for
//! the relics the one named like the relic's own objective); each transceiver's right inputs are the nodes of its grid that
//! carry a perk, one in a column; each empty place of the core costs one module; The Sleeper Stirs' first step ends with
//! Fallen S.A.B.E.R. and its second at the Gunsmith, whose sale asks for the weapon frame. What gives the next item is
//! from two guides of October 2015 (Kotaku, Shacknews). Neither tells how often a relic drops: ours.
//!
//! shortcut: any public event of the planet gives its module (it was the Warsat's), until the host says which one ended;
//! S.A.B.E.R. counts at any level (the guides: Light 280).

use serde_json::json;

use super::snapshot::{element as el, Snapshot, PROFILE_SLOTS};
use super::{store_io, Refusal, Status};
use crate::rewards::placeholders as ph;

const GUNSMITH: u8 = 25;
/// The Sleeper Stirs, which the Gunsmith offers once all four relics are his.
pub(super) const LINE: u32 = 0x2d64_0e92;
/// The completion byte of the flag that offer asks for (5098).
const OFFER_SUB: usize = 1221;

/// `(the item, the flag that says it is held, the Gunsmith's interaction that takes it)`.
const RELICS: [(u32, u16, i16); 4] = [
    (943_027_711, 5106, 10), // DVALIN-RAS8711-FR002
    (943_027_710, 5107, 1),  // DVALIN-RAS93-FR001
    (943_027_709, 5108, 2),  // DVALIN-RAS30-FR004
    (943_027_708, 5109, 3),  // DVALIN-RAS432-FR003
];
const REASSEMBLED: (u32, u16, i16) = (1_126_665_157, 4768, 4);
/// The attribute with the hashes of what the Gunsmith has taken.
const TAKEN: &str = "investment.sleeper_taken";

/// A Curious Transceiver: its grid, and `(the right input, the wrong one)` of each column.
struct Signal {
    item: u32,
    grid: u32,
    inputs: &'static [(u8, u8)],
}

const SIGNALS: [Signal; 4] = [
    Signal { item: 1_126_665_152, grid: 3_073_939_669, inputs: &[(11, 3), (7, 15), (8, 0), (13, 5), (2, 10), (6, 14), (1, 9), (17, 12), (16, 18)] },
    Signal { item: 1_126_665_153, grid: 3_073_939_668, inputs: &[(11, 3), (7, 15), (8, 0), (13, 5), (2, 10), (6, 14), (9, 1), (16, 12)] },
    Signal { item: 1_126_665_154, grid: 3_073_939_671, inputs: &[(11, 3), (7, 15), (0, 8), (5, 13), (10, 2), (6, 14), (1, 9), (12, 17), (19, 20), (18, 16)] },
    Signal { item: 1_126_665_155, grid: 3_073_939_670, inputs: &[(11, 3), (7, 15), (8, 0), (5, 13), (10, 2), (6, 14), (9, 1), (16, 12)] },
];
/// "Submit Passcode" ("Activate Transceiver" on the last).
const SUBMIT: u8 = 4;
/// The transceiver that shows where Shadow Call is.
const BROADCASTING: u32 = 2_444_987_010;

const CORE: u32 = 1_126_665_156;
const CORE_GRID: u32 = 3_073_939_665;
/// "Reactivate Core".
const REACTIVATE: u8 = 2;
/// `(the core's node, the module it costs)`.
const MODULES: [(u8, u32); 5] = [
    (1, HARMONICS),
    (4, COUPLING),
    (0, 383_385_830),   // Plasma Confinement Control Module 1, Earth
    (5, 2_125_956_559), // 2, the Moon
    (3, 60_366_084),    // 3, Mars
];
const HARMONICS: u32 = 2_315_904_936;
const COUPLING: u32 = 1_363_561_745;
/// The planets' modules, by the activity table's destination.
const PLASMA: [(u32, u32); 3] = [(3_393_213_630, 383_385_830), (4_233_735_899, 2_125_956_559), (4_072_959_335, 60_366_084)];
const FRAME: u32 = 3_774_437_926;

fn content(item: u32) -> Result<u16, String> {
    crate::content::item_index(item).ok_or_else(|| format!("item {item} has no content index"))
}

fn held(s: &Snapshot, item: u32) -> Option<u64> {
    let content = crate::content::item_index(item)?;
    (0..PROFILE_SLOTS).map(|n| s.profile_slot(n)).find(|e| e.0 == content && e.1 != 0).map(|e| e.1)
}

fn has(s: &Snapshot, item: u32) -> bool {
    held(s, item).is_some() || crate::content::item_index(item).is_some_and(|c| s.quantity(c) > 0)
}

fn taken(s: &Snapshot, item: u32) -> bool {
    s.attribute(TAKEN).and_then(|t| t.as_array()).is_some_and(|t| t.contains(&json!(item)))
}

/// Whether the code, the beacon or the core is held, or the core is the Gunsmith's: the First Firewall gives no second transceiver.
fn under_way(s: &Snapshot) -> bool {
    taken(s, REASSEMBLED.0) || SIGNALS.iter().map(|x| x.item).chain([BROADCASTING, CORE, REASSEMBLED.0]).any(|i| has(s, i))
}

fn new_item(s: &mut Snapshot, item: u32, grid: Option<u32>, template: &[u8]) -> Result<String, String> {
    let soid = super::starter_quest::new_step(s, content(item)?, template)?;
    if let Some(grid) = grid {
        let row = crate::content::grid_index(grid).ok_or_else(|| format!("grid {grid} has no content row"))?;
        let mut e = s.elements.get(&soid).cloned().ok_or("the new item has no element")?;
        e[el::GRID..el::GRID + 2].copy_from_slice(&row.to_le_bytes());
        e[el::NODE_STATES..el::NODE_STATES + el::NODE_STATE_COUNT].fill(0);
        s.set_element(soid, e);
    }
    Ok(format!("item {item} given as {soid:#x}"))
}

/// The flags of what is held for the Gunsmith.
pub(crate) fn flags(profile: &[u8]) -> Vec<u16> {
    let s = Snapshot { profile: profile.to_vec(), ..Default::default() };
    RELICS.iter().chain([&REASSEMBLED]).filter(|r| held(&s, r.0).is_some()).map(|r| r.1).collect()
}

/// The Gunsmith takes a relic or the core; `None`: this conversation is another one.
pub(super) fn hand_in(s: &mut Snapshot, vendor: u8, a: i16) -> Option<Result<String, Refusal>> {
    let item = RELICS.iter().chain([&REASSEMBLED]).find(|r| vendor == GUNSMITH && r.2 == a)?.0;
    let Some(instance) = held(s, item) else {
        return Some(Err(Refusal::new(Status::NotAvailable, format!("vendor {vendor} interaction {a}: item {item} is not held"))));
    };
    if let Err(e) = s.remove_instance(instance) {
        return Some(Err(Refusal::new(Status::Invalid, e)));
    }
    let mut all = s.attribute(TAKEN).and_then(|t| t.as_array()).cloned().unwrap_or_default();
    all.push(json!(item));
    s.set_attribute(TAKEN, all.into());
    let mut what = format!("vendor {vendor} interaction {a}: item {item} handed in");
    if item != REASSEMBLED.0 && RELICS.iter().all(|r| taken(s, r.0)) {
        s.set_completion(OFFER_SUB);
        what += ", the last relic: The Sleeper Stirs is offered";
    }
    Some(Ok(what))
}

/// The Gunsmith offers the line while its value is 0, as it also is at the held first step: then the offer's own flag is down.
pub(super) fn offer(s: &mut Snapshot) {
    let want = if super::starter_quest::held_line(s, LINE).is_some_and(|h| h.1 == 0) { 0 } else { 2 };
    let at = crate::progression::layout::COMPLETIONS + OFFER_SUB;
    if RELICS.iter().all(|r| taken(s, r.0)) && s.profile.get(at).is_some_and(|b| *b != want) {
        s.profile[at] = want;
        s.touch(super::snapshot::Touch::Profile);
    }
}

/// A relic the Guardian has neither held nor handed in, unless its quest is under way.
fn relic(s: &Snapshot, rng: &mut crate::rewards::Rng) -> Option<u32> {
    if super::starter_quest::held_line(s, LINE).is_some() || super::starter_quest::is_done(s, LINE) {
        return None;
    }
    let missing: Vec<u32> = RELICS.iter().map(|r| r.0).filter(|r| held(s, *r).is_none() && !taken(s, *r)).collect();
    rng.pick(&missing).copied()
}

/// Whether finishing `activity` may give something of this quest.
pub(super) fn follows(activity: u16) -> bool {
    matches!(name(activity), "The First Firewall" | "Shadow Call" | "The Archive" | "Fallen S.A.B.E.R.")
}

/// The First Firewall at the quest's first step, which ends with another mission: it gives the first transceiver only while the quest
/// is held, and may have been finished before.
pub(super) fn first_mission((line, step): (u32, u32)) -> Option<u16> {
    let all = &crate::tables::tables().activities;
    ((line, step) == (LINE, 0)).then(|| all.values().find(|a| a.name == "The First Firewall").map(|a| a.index)).flatten()
}

fn name(activity: u16) -> &'static str {
    crate::tables::tables().activities.get(&activity).map_or("", |a| a.name.as_ref())
}

/// What finishing `activity` gives; all of it or nothing.
pub(super) fn finished(s: &mut Snapshot, activity: u16, template: &[u8], notes: &mut Vec<String>) {
    let mut after = s.clone();
    match give_for(&mut after, name(activity), template) {
        Ok(Some(what)) => {
            *s = after;
            notes.push(what);
        }
        Ok(None) => {}
        Err(e) => notes.push(format!("the Sleeper Simulant's next item NOT given: {e}")),
    }
}

fn give_for(s: &mut Snapshot, activity: &str, template: &[u8]) -> Result<Option<String>, String> {
    let step = super::starter_quest::held_line(s, LINE);
    Ok(match activity {
        "The First Firewall" if step.is_some() && !under_way(s) => Some(new_item(s, SIGNALS[0].item, Some(SIGNALS[0].grid), template)?),
        "Shadow Call" => match held(s, BROADCASTING) {
            Some(old) => {
                s.remove_instance(old)?;
                Some(new_item(s, CORE, Some(CORE_GRID), template)?)
            }
            None => None,
        },
        "The Archive" => module(s, HARMONICS)?,
        "Fallen S.A.B.E.R." => match step {
            Some((instance, 0)) if taken(s, REASSEMBLED.0) => {
                s.give(content(FRAME)?, 1, 1)?;
                Some(format!("item {FRAME} given; {}", super::starter_quest::swap(s, LINE, instance, 0, template)?))
            }
            _ => None,
        },
        _ => None,
    })
}

/// One `item` for the core that lacks it.
fn module(s: &mut Snapshot, item: u32) -> Result<Option<String>, String> {
    let Some(core) = held(s, CORE) else { return Ok(None) };
    let fitted = MODULES.iter().any(|m| m.1 == item && s.elements.get(&core).is_some_and(|e| e[el::NODE_STATES + usize::from(m.0)] > 0));
    if fitted || has(s, item) {
        return Ok(None);
    }
    s.give(content(item)?, 1, 1)?;
    Ok(Some(format!("module {item} for the core")))
}

/// 801 and 802 on a transceiver or the core; `None`: another item.
pub(super) fn activate(s: &mut Snapshot, instance: u64, node: i8, template: &[u8]) -> Option<Result<String, Refusal>> {
    let item = s.content_of(instance).and_then(crate::content::item_hash)?;
    let signal = SIGNALS.iter().position(|x| x.item == item);
    if signal.is_none() && item != CORE {
        return None;
    }
    let mut after = s.clone();
    let done = match signal {
        Some(n) => input(&mut after, instance, n, node, template),
        None => repair(&mut after, instance, node, template),
    };
    if done.is_ok() {
        *s = after;
    }
    Some(done.map_err(|e| Refusal::new(Status::NotAvailable, format!("item {item} node {node}: {e}"))))
}

fn element(s: &Snapshot, instance: u64) -> Result<Vec<u8>, String> {
    s.elements.get(&instance).cloned().ok_or_else(|| format!("instance {instance:#x} has no element"))
}

fn input(s: &mut Snapshot, instance: u64, n: usize, node: i8, template: &[u8]) -> Result<String, String> {
    let node = u8::try_from(node).map_err(|_| "no such node")?;
    let mut e = element(s, instance)?;
    let at = |i: u8| el::NODE_STATES + usize::from(i);
    if node == SUBMIT {
        if !SIGNALS[n].inputs.iter().all(|(right, wrong)| e[at(*right)] > 0 && e[at(*wrong)] == 0) {
            return Err("the passcode is not right".into());
        }
        s.remove_instance(instance)?;
        return match SIGNALS.get(n + 1) {
            Some(next) => new_item(s, next.item, Some(next.grid), template),
            None => new_item(s, BROADCASTING, None, template),
        };
    }
    let other = SIGNALS[n].inputs.iter().find_map(|(r, w)| if *r == node { Some(*w) } else { (*w == node).then_some(*r) }).ok_or("no such node")?;
    e[at(node)] = 1;
    e[at(other)] = 0;
    s.set_element(instance, e);
    Ok(format!("input {node} of transceiver {}", n + 1))
}

fn repair(s: &mut Snapshot, instance: u64, node: i8, template: &[u8]) -> Result<String, String> {
    let node = u8::try_from(node).map_err(|_| "no such node")?;
    let mut e = element(s, instance)?;
    let at = |i: u8| el::NODE_STATES + usize::from(i);
    if node == REACTIVATE {
        if !MODULES.iter().all(|m| e[at(m.0)] > 0) {
            return Err("modules are missing".into());
        }
        s.remove_instance(instance)?;
        return new_item(s, REASSEMBLED.0, None, template);
    }
    let item = MODULES.iter().find(|m| m.0 == node).ok_or("no such node")?.1;
    if e[at(node)] > 0 {
        return Err("it is in already".into());
    }
    s.take(content(item)?, 1)?;
    e[at(node)] = 1;
    s.set_element(instance, e);
    Ok(format!("module {item} is in the core"))
}

/// The Gunsmith makes the rifle of the frame, at the line's second step.
pub(super) fn pay_frame(s: &mut Snapshot, line: u32, step: u32) -> Result<(), Refusal> {
    if (line, step) != (LINE, 1) {
        return Ok(());
    }
    content(FRAME).and_then(|c| s.take(c, 1)).map_err(|e| Refusal::new(Status::NotAvailable, format!("the weapon frame: {e}")))
}

/// The current player's state changed by `f`, saved and queued for the client. Not on the connection's own thread.
fn change(f: impl FnOnce(&mut Snapshot, &[u8]) -> Result<Option<String>, String>) -> Option<String> {
    let run = || -> anyhow::Result<Option<String>> {
        let _turn = crate::vendor::between_ops();
        let _one = super::starter_quest::LOCK.lock().map_err(|_| anyhow::anyhow!("lock poisoned"))?;
        let core = profile_now().and_then(|profile| held(&Snapshot { profile, ..Default::default() }, CORE));
        let before = store_io::load(&core.into_iter().collect::<Vec<_>>(), 1)?;
        let mut after = before.clone();
        let Some(note) = f(&mut after, &store_io::template()).map_err(anyhow::Error::msg)? else { return Ok(None) };
        let c = store_io::commit(&before, &after, &note)?;
        super::starter_quest::queue(crate::players::current(), c);
        Ok(Some(note))
    };
    run().unwrap_or_else(|e| Some(format!("the Sleeper Simulant's quest NOT changed: {e:#}")))
}

fn profile_now() -> Option<Vec<u8>> {
    crate::player_store::view(|s| s.chr().profile_object.clone()).flatten()
}

fn on() -> bool {
    super::starter_quest::values_enabled()
}

/// An enemy fell: now and then it leaves a relic, whatever level the Guardian is.
pub fn on_kill(rng: &mut crate::rewards::Rng) -> Option<String> {
    if !on() || rng.range(0, 999) >= ph::RELIC_PER_MILLE {
        return None;
    }
    change(|s, template| relic(s, rng).map(|r| new_item(s, r, None, template)).transpose())
}

/// A public event was won on `destination`.
pub fn on_public_event(destination: u32) -> Option<String> {
    let item = PLASMA.iter().find(|p| on() && p.0 == destination)?.1;
    holds_core().then(|| change(|s, _| module(s, item))).flatten()
}

/// An item of this content was dismantled.
pub fn on_dismantled(content: u16) -> Option<String> {
    const HEAVY: u8 = 0x04;
    let legendary = crate::tables::tables().items.get(&content).is_some_and(|i| i.tier >= 5);
    (on() && legendary && crate::content::bucket_of(content) == Some(HEAVY) && holds_core()).then(|| change(|s, _| module(s, COUPLING))).flatten()
}

fn holds_core() -> bool {
    profile_now().is_some_and(|profile| held(&Snapshot { profile, ..Default::default() }, CORE).is_some())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::investment::snapshot::tests::snapshot;
    const T: [u8; el::BYTES] = [0; el::BYTES];

    fn activity(name: &str) -> u16 {
        *crate::tables::tables().activities.iter().filter(|(_, a)| a.name == name).map(|(i, _)| i).min().unwrap()
    }

    fn finish(s: &mut Snapshot, activity_name: &str) -> String {
        let mut notes = Vec::new();
        finished(s, activity(activity_name), &T, &mut notes);
        notes.join("; ")
    }

    #[test]
    fn from_the_first_relic_to_the_frame() {
        let _env = crate::ENV_LOCK.lock().unwrap_or_else(|e| e.into_inner());
        let mut s = snapshot();
        s.minted = (0..40).map(|n| 0x9000 + n).collect();
        let mut rng = crate::rewards::Rng::new(1);
        let mut found = Vec::new();
        while let Some(r) = relic(&s, &mut rng) {
            new_item(&mut s, r, None, &T).unwrap();
            found.push(r);
        }
        found.sort();
        assert_eq!(found, [943_027_708, 943_027_709, 943_027_710, 943_027_711], "each once");
        assert_eq!(flags(&s.profile), [5106, 5107, 5108, 5109]);
        let offered = |s: &Snapshot| s.profile[crate::progression::layout::COMPLETIONS + OFFER_SUB] == 2;
        for (_, _, a) in RELICS {
            assert!(!offered(&s));
            hand_in(&mut s, GUNSMITH, a).unwrap().unwrap();
            assert!(hand_in(&mut s, GUNSMITH, a).unwrap().is_err(), "taken once");
        }
        assert!(offered(&s) && flags(&s.profile).is_empty());
        assert_eq!(relic(&s, &mut rng), None);
        assert!(hand_in(&mut s, GUNSMITH, 5).is_none());

        assert_eq!(finish(&mut s, "The First Firewall"), "", "only with the quest");
        let step = crate::investment::starter_quest::line_step(LINE, 0).unwrap();
        crate::investment::starter_quest::new_step(&mut s, step, &T).unwrap();
        offer(&mut s);
        assert!(!offered(&s), "held, it is not offered again");
        finish(&mut s, "The First Firewall");
        assert_eq!(finish(&mut s, "The First Firewall"), "", "one transceiver");
        for x in &SIGNALS {
            let id = held(&s, x.item).unwrap();
            let go = |s: &mut Snapshot, n: u8| activate(s, id, n as i8, &T).unwrap();
            for (_, wrong) in x.inputs {
                go(&mut s, *wrong).unwrap();
            }
            assert!(go(&mut s, SUBMIT).is_err());
            for (right, _) in x.inputs {
                go(&mut s, *right).unwrap();
            }
            go(&mut s, SUBMIT).unwrap();
            assert_eq!(held(&s, x.item), None);
        }
        finish(&mut s, "Shadow Call");
        let core = held(&s, CORE).unwrap();
        assert_eq!(held(&s, BROADCASTING), None);
        let go = |s: &mut Snapshot, n: u8| activate(s, core, n as i8, &T).unwrap();
        assert!(go(&mut s, 1).is_err(), "no module yet");
        assert!(finish(&mut s, "The Archive").contains("module"));
        go(&mut s, 1).unwrap();
        assert_eq!(finish(&mut s, "The Archive"), "", "it is in the core");
        assert!(go(&mut s, REACTIVATE).is_err());
        for (node, item) in MODULES.into_iter().skip(1) {
            module(&mut s, item).unwrap().unwrap();
            go(&mut s, node).unwrap();
        }
        go(&mut s, REACTIVATE).unwrap();
        assert_eq!(flags(&s.profile), [4768]);
        assert_eq!(finish(&mut s, "Fallen S.A.B.E.R."), "", "the core is not handed in");
        hand_in(&mut s, GUNSMITH, REASSEMBLED.2).unwrap().unwrap();
        assert!(!finish(&mut s, "Fallen S.A.B.E.R.").contains("NOT"));
        assert_eq!(crate::investment::starter_quest::held_line(&s, LINE).unwrap().1, 1);
        pay_frame(&mut s, LINE, 1).unwrap();
        assert!(pay_frame(&mut s, LINE, 1).is_err(), "one rifle for one frame");
    }

    #[test]
    fn every_input_is_in_one_column() {
        for x in &SIGNALS {
            let mut all: Vec<u8> = x.inputs.iter().flat_map(|p| [p.0, p.1]).chain([SUBMIT]).collect();
            all.sort();
            assert_eq!(all, (0..=2 * x.inputs.len() as u8).collect::<Vec<_>>(), "{}", x.item);
            assert!(crate::content::grid_index(x.grid).is_some());
        }
    }
}
