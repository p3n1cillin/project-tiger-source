// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
//! The reputation boosters: used, one raises what a Guardian and its fireteam earn with one faction for two hours.
//!
//! From the items' own texts in the 56578 content: the two hours, the fireteam, and that each counts for one kind of activity
//! alone: the Vanguard's for strikes, the Crucible's for matches, the House of Judgment's for the Prison of Elders. How much
//! they give is in neither text ([`ph::REPUTATION_BONUS_PER_CENT`]).
//!
//! Who used it shows "INSPIRATION" and the time left, by the row of the cooldown list its definition names; the fireteam shows
//! "AURA" while the flag is on that the client's list of effects has for it ([`flags`]).

use serde_json::{json, Value};

use super::snapshot::Snapshot;
use super::{Refusal, Status};
use crate::player_store::{unix_now, PlayerStore};
use crate::rewards::placeholders as ph;

/// Content index (hashes 2220921114, 1500229041, 1603376703), the faction, the row, and the flag of the fireteam's effect.
const BOOSTERS: [(i16, &str, usize, u16); 3] =
    [(5545, "faction_fotc_vanguard", 31, 5529), (5546, "faction_pvp", 32, 5531), (5547, "r1_s3_factions_fallen", 33, 5533)];
pub(super) const SECONDS: u64 = 2 * 60 * 60;

/// The faction the booster `content` is for.
pub(super) fn faction(content: i16) -> Option<&'static str> {
    BOOSTERS.iter().find(|b| b.0 == content).map(|b| b.1)
}

pub(super) fn row(content: i16) -> Option<usize> {
    BOOSTERS.iter().find(|b| b.0 == content).map(|b| b.2)
}

/// The same for who has it from somebody else of the fireteam.
fn aura(faction: &str) -> String {
    format!("investment.reputation_aura.{faction}")
}

/// The flags of the boosters a Guardian with these attributes has from its fireteam at `now`.
pub(crate) fn flags(attributes: &std::collections::BTreeMap<String, Value>, now: u64) -> Vec<u16> {
    BOOSTERS.iter().filter(|b| end(attributes.get(&aura(b.1))) > now).map(|b| b.3).collect()
}

/// The character attribute with the Unix second the faction's booster ends at.
fn attribute(faction: &str) -> String {
    format!("investment.reputation_boost.{faction}")
}

fn end(v: Option<&Value>) -> u64 {
    v.and_then(Value::as_u64).unwrap_or(0)
}

/// One is used at `now`. Refused while one for the same faction still counts, so that none is wasted.
pub(super) fn used(s: &mut Snapshot, faction: &str, now: u64) -> Result<String, Refusal> {
    let key = attribute(faction);
    let left = end(s.attribute(&key)).saturating_sub(now);
    if left > 0 {
        return Err(Refusal::new(Status::NotAvailable, format!("a booster for {faction} is on: {left} s left")));
    }
    s.set_attribute(&key, json!(now + SECONDS));
    Ok(format!("{faction} +{} % for two hours", ph::REPUTATION_BONUS_PER_CENT))
}

/// The player's fireteam gets the booster too. Takes the others' stores: not to be called with one held.
/// shortcut: who joins later has no part in it, and who leaves keeps it.
pub(super) fn share(faction: &str) {
    let (key, until) = (attribute(faction), unix_now() + SECONDS);
    for id in crate::mp::fireteam_of_current() {
        let Some(mut s) = crate::player_store::store_of(&id).and_then(|m| m.lock().ok()) else { continue };
        if end(s.character_attribute(&key)) < until {
            s.set_character_attribute(&key, json!(until));
            s.set_character_attribute(&aura(faction), json!(until));
            s.save_or_later("a fireteam member's reputation booster");
        }
    }
}

/// `amount` with the bonus.
pub fn raised(amount: u32) -> u32 {
    amount.saturating_add((u64::from(amount) * u64::from(ph::REPUTATION_BONUS_PER_CENT) / 100) as u32)
}

/// What `amount` earned with `faction` in the booster's kind of activity comes to.
pub fn boosted(s: &dyn PlayerStore, faction: &str, amount: u32) -> u32 {
    if end(s.character_attribute(&attribute(faction))) > unix_now() { raised(amount) } else { amount }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::investment::snapshot::tests::snapshot;
    use crate::player_store::{Identity, Sources, Store};

    #[test]
    fn a_booster_counts_for_its_faction_until_it_ends() {
        for (content, hash) in [(5545, 2_220_921_114), (5546, 1_500_229_041), (5547, 1_603_376_703)] {
            assert_eq!(crate::content::item_index(hash), Some(content as u16));
            assert!(faction(content).is_some());
        }
        let now = unix_now();
        let mut snap = snapshot();
        used(&mut snap, "faction_pvp", now).unwrap();
        assert!(used(&mut snap, "faction_pvp", now + SECONDS - 1).is_err(), "one at a time");
        used(&mut snap, "faction_fotc_vanguard", now).unwrap();
        used(&mut snap, "faction_pvp", now + SECONDS).unwrap();

        let mut s = Store::in_memory(Identity::from_env(), &Sources::default());
        assert_eq!(boosted(&s, "faction_pvp", 100), 100);
        s.set_character_attribute(&attribute("faction_pvp"), json!(now + 60));
        assert_eq!((boosted(&s, "faction_pvp", 100), boosted(&s, "faction_fotc_vanguard", 100)), (110, 100));
        s.set_character_attribute(&attribute("faction_pvp"), json!(now));
        assert_eq!(boosted(&s, "faction_pvp", 100), 100, "over");

        let got = std::collections::BTreeMap::from([(aura("faction_pvp"), json!(now + 60))]);
        assert_eq!((flags(&got, now), flags(&got, now + 60)), (vec![5531], vec![]));
    }
}
