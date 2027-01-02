// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
//! The telemetries: used, one is on for thirty minutes (its own text). The Gunsmith's quests count only kills made with one on.
//!
//! shortcut: the faster development of the weapon is not done.

use serde_json::json;

use super::snapshot::Snapshot;
use crate::player_store::Store;

/// Content index (hashes 705234570, 3371478409, 4159731660, 729893597, 846470091, 4141501356, 323927027, 927802664) and the fact
/// a kill gets while it is on (`counts.rs`). No quest asks for the last four (hashes 2610276738, 1485751393, 3036931873, 2929837733).
const TELEMETRIES: [(i16, u32); 12] =
    [(4367, 100_201), (4368, 100_202), (724, 100_203), (725, 100_204), (726, 100_205), (730, 100_206), (731, 100_207), (732, 100_208),
     (727, 100_209), (728, 100_210), (729, 100_211), (4366, 100_212)];
pub(super) const SECONDS: u64 = 30 * 60;

fn attribute(fact: u32) -> String {
    format!("investment.telemetry.{fact}")
}

pub(super) fn is_one(content: i16) -> bool {
    TELEMETRIES.iter().any(|t| t.0 == content)
}

/// Its row of the content's cooldown list, from its definition (notes/ps4-56578-cooldowns-2026-12-31.md): the machine gun's and the
/// pulse rifle's, and the shotgun's and the scout rifle's, are the other way round than the items.
pub(super) fn row(content: i16) -> usize {
    (match content {
        727 => 9,
        728 => 8,
        730 => 12,
        731 => 11,
        ..4366 => content - 724 + 5,
        _ => content - 4366 + 25,
    }) as usize
}

/// `content` is used at `now`; `None`: it is no such telemetry. With a clock the cooldown keeps a second one back.
pub(super) fn used(s: &mut Snapshot, content: i16, now: u64) -> Option<String> {
    let fact = TELEMETRIES.iter().find(|t| t.0 == content)?.1;
    s.set_attribute(&attribute(fact), json!(now + SECONDS));
    Some("telemetry on for thirty minutes".into())
}

/// The facts of the telemetries that are on.
pub(super) fn facts(s: &Store, now: u64) -> Vec<u32> {
    TELEMETRIES.iter().map(|t| t.1).filter(|f| s.chr().attributes.get(&attribute(*f)).and_then(|v| v.as_u64()).is_some_and(|until| until > now)).collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::investment::counts::{counts, Event};
    use crate::investment::husk::Kills;
    use crate::player_store::PlayerStore as _;

    /// "Gather Weapon Data" counts a hand cannon's kill with the telemetry on, and none without it.
    #[test]
    fn a_kill_counts_only_while_the_telemetry_is_on() {
        assert_eq!(crate::content::item_index(705_234_570), Some(4367));
        assert_eq!(crate::content::item_index(846_470_091), Some(726));
        let mut snap = crate::investment::snapshot::tests::snapshot();
        used(&mut snap, 4367, 1000).unwrap();
        assert_eq!(used(&mut snap, 889, 1000), None);
        let mut s = Store::in_memory(crate::player_store::Identity::from_env(), &crate::player_store::Sources::default());
        s.set_character_attribute(&attribute(100_201), snap.attribute(&attribute(100_201)).unwrap().clone());
        assert_eq!(facts(&s, 1000 + SECONDS - 1), [100_201]);
        assert!(facts(&s, 1000 + SECONDS).is_empty());
        let hand_cannon = crate::tables::rows(include_str!("../../data/social/kill-kinds.tsv")).find(|r| r[1] == "hand_cannon").unwrap()[0].parse().unwrap();
        let kill = |of: Vec<u32>| counts(7921, Event::Kills(&[Kills { count: 1, of, playlist: 0 }]), &[]);
        assert_eq!(kill(vec![hand_cannon, 100_201]), [(0, 1)]);
        assert!(kill(vec![hand_cannon]).is_empty() && kill(vec![100_201]).is_empty());
    }
}
