// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
//! Three of Coins: used, it waits for the next Ultra the Guardian defeats or the next Crucible match it finishes, which may
//! then give an Exotic engram.
//!
//! What the 56578 content says is the item's own text: "Stackable effect that increases the chances the next Ultra you defeat
//! or Crucible match you complete will award an Exotic Engram", that Xûr sells five for seven Strange Coins, and that its
//! action, unlike an ammo synthesis's, names no cooldown.
//! What players of the time wrote: that Ultra ends the effect whether it gives one or not, the coin after a miss raises the
//! chance further, and an Exotic starts it over (PlayStation Universe's guide, 2015). Counted by them: one Exotic for about
//! five coins used a day apart (GreenLego), for about ten used minutes apart (1,660 coins of 33 players, May 2016).
//!
//! ⚠ OURS: the chance ([`ph::COIN_PER_MILLE`]), made to give one for about five coins. That a coin used while another still
//! waits counts like any other. Coins used minutes apart are worth as much as any.

use serde_json::{json, Value};

use super::snapshot::Snapshot;
use crate::rewards::engrams::{engram_for, wearable_at, SLOTS};
use crate::rewards::{placeholders as ph, Rng};

/// Three of Coins (hash 417308266).
pub(super) const COINS: i16 = 4365;

/// `[the coins used since one gave an Exotic, whether the last of them still waits]`.
const ATTR: &str = "investment.three_of_coins";

fn state(v: Option<&Value>) -> (u32, bool) {
    v.and_then(|v| serde_json::from_value(v.clone()).ok()).unwrap_or_default()
}

/// The flag the client shows "Exotic Particles" by (its list of effects, 56578: the perk 1380004402 while flag 4923 is on). The coin's
/// own action names no time: it is on until the coin is spent.
pub(crate) fn flag(attributes: &std::collections::BTreeMap<String, Value>) -> Option<u16> {
    state(attributes.get(ATTR)).1.then_some(4923)
}

/// One is used.
pub(super) fn used(s: &mut Snapshot) -> String {
    let coins = state(s.attribute(ATTR)).0 + 1;
    s.set_attribute(ATTR, json!([coins, true]));
    format!("an Exotic engram from the next Ultra or Crucible match: {} in 1000", ph::COIN_PER_MILLE * coins)
}

/// An Ultra fell to a Guardian of `class_type` at `level`, or its Crucible match ended. `None`: no coin waits, or no Exotic
/// can be worn yet (it goes on waiting). Else what the coin gives.
pub fn spend(s: &mut dyn crate::player_store::PlayerStore, class_type: u32, level: u32, rng: &mut Rng) -> Option<Option<u32>> {
    use d1_loadout::model::Tier::Exotic;
    let (coins, true) = state(s.character_attribute(ATTR)) else { return None };
    let buckets = SLOTS.iter().map(|slot| slot.bucket_hash()).filter(|b| wearable_at(Exotic, *b, class_type, level));
    let engrams: Vec<u32> = buckets.filter_map(|b| engram_for(Exotic, b)).collect();
    let engram = *rng.pick(&engrams)?;
    let given = rng.chance(ph::COIN_PER_MILLE * coins).then_some(engram);
    s.set_character_attribute(ATTR, json!([if given.is_some() { 0 } else { coins }, false]));
    s.mark_dirty("a Three of Coins spent");
    Some(given)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::investment::snapshot::tests::snapshot;
    use crate::player_store::{Identity, PlayerStore as _, Sources, Store};

    #[test]
    fn a_used_coin_waits_and_each_miss_raises_the_next() {
        let mut snap = snapshot();
        used(&mut snap);
        used(&mut snap);
        assert_eq!(snap.attribute(ATTR), Some(&json!([2, true])));
        assert_eq!(flag(&snap.attributes), Some(4923));

        let mut s = Store::in_memory(Identity::from_env(), &Sources::default());
        let mut rng = Rng::new(16);
        assert_eq!(spend(&mut s, 0, 40, &mut rng), None, "no coin was used");
        // Coins one after the other, each with an Ultra of its own.
        let (mut exotics, mut row) = (0, 0);
        for _ in 0..20_000 {
            let coins = state(s.character_attribute(ATTR)).0 + 1;
            s.set_character_attribute(ATTR, json!([coins, true]));
            let engram = spend(&mut s, 0, 40, &mut rng).expect("the coin is spent");
            assert_eq!(spend(&mut s, 0, 40, &mut rng), None, "by one Ultra alone");
            row = if engram.is_some() { 0 } else { row + 1 };
            assert_eq!(state(s.character_attribute(ATTR)), (row, false));
            if let Some(hash) = engram {
                exotics += 1;
                let d = &crate::rewards::tables::tables().items[&hash];
                assert!(d.is_engram() && d.tier == d1_loadout::model::Tier::Exotic);
            }
        }
        assert!((3_400..4_200).contains(&exotics), "one for about 5.3 coins: {exotics}");
        // Below the level of any Exotic the coin is kept.
        s.set_character_attribute(ATTR, json!([20, true]));
        assert_eq!(spend(&mut s, 0, 5, &mut rng), None);
        assert_eq!(state(s.character_attribute(ATTR)), (20, true));
    }
}
