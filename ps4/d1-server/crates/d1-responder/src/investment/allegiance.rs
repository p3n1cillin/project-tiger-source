// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//! A faction's allegiance (#2345): what its badge says it does. The sale of the badge is [`super::packages`].
//!
//! Known, from the badge's own text: a supporter "gains [the faction's] reputation whenever they earn Vanguard or Crucible
//! reputation" and "can only change allegiances once per week".
//!
//! Known, from the vendors' definitions (56578): a first badge is offered while none is held and neither of the other two factions'
//! flags is on, a change while none of the three is. The flags are 4810 (Dead Orbit), 4811 (Future War Cult) and 4812 (New
//! Monarchy), kind 3: bytes of the character's completion record, which only the server writes. So each says "pledged to this
//! faction this week", and a badge that was given up can be had again from the same faction at once.
//!
//! Ours: the faction gets as much as the Vanguard or the Crucible did (the text names no amount), and the week is the vendors' own,
//! from Tuesday 09:00 UTC; a Guardian who stays signed on over it is offered a change from the next sign-on on.

use serde_json::json;

use super::snapshot::{Snapshot, Touch};
use crate::progression::layout::COMPLETIONS;
use crate::rewards::store::{period_index, Period};

struct Faction {
    vendor: u8,
    badge: u32,
    progression: &'static str,
    /// The completion byte of its flag.
    sub: usize,
}

const FACTIONS: [Faction; 3] = [
    Faction { vendor: 13, badge: 27_411_484, progression: "faction_pvp_dead_orbit", sub: 1066 },
    Faction { vendor: 14, badge: 969_832_704, progression: "faction_pvp_future_war_cult", sub: 1067 },
    Faction { vendor: 15, badge: 2_954_371_221, progression: "faction_pvp_new_monarchy", sub: 1068 },
];

/// The attribute with the week the flags are of.
pub(crate) const WEEK: &str = "investment.allegiance_week";

pub(crate) fn week_of(now: u64) -> u64 {
    period_index(Period::Weekly, now)
}

fn pledged(s: &Snapshot, f: &Faction, week: u64) -> bool {
    s.attribute(WEEK).and_then(|w| w.as_u64()) == Some(week) && s.profile.get(COMPLETIONS + f.sub) == Some(&2)
}

/// Why `vendor` does not sell its badge this week, as its offers have it: the `first` one, or a change.
pub(super) fn held_back(s: &Snapshot, vendor: u8, first: bool, week: u64) -> Option<String> {
    let by = FACTIONS.iter().find(|f| (!first || f.vendor != vendor) && pledged(s, f, week))?;
    Some(format!("already pledged to {} this week", by.progression))
}

/// The badge of `vendor` was taken.
pub(super) fn pledge(s: &mut Snapshot, vendor: u8, week: u64) {
    let Some(f) = FACTIONS.iter().find(|f| f.vendor == vendor) else { return };
    if s.attribute(WEEK).and_then(|w| w.as_u64()) != Some(week) {
        forget(&mut s.profile);
        s.touch(Touch::Profile);
    }
    s.set_completion(f.sub);
    s.set_attribute(WEEK, json!(week));
}

/// A new week: no faction holds a change back.
pub(crate) fn forget(profile: &mut [u8]) {
    for f in &FACTIONS {
        if let Some(b) = profile.get_mut(COMPLETIONS + f.sub) {
            *b = 0;
        }
    }
}

/// The progression that grows with `earned` for the Guardian of `profile`: the faction's whose badge they carry.
pub(crate) fn shares(profile: &[u8], earned: &str) -> Option<&'static str> {
    if !matches!(earned, "faction_fotc_vanguard" | "faction_pvp") {
        return None;
    }
    let s = Snapshot { profile: profile.to_vec(), ..Default::default() };
    FACTIONS.iter().find(|f| crate::content::item_index(f.badge).is_some_and(|i| s.quantity(i) > 0)).map(|f| f.progression)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::investment::snapshot::tests::snapshot;

    #[test]
    fn the_factions_are_the_vendors_own() {
        let t = crate::tables::tables();
        for f in &FACTIONS {
            assert_eq!(t.progressions[&t.vendors[&f.vendor].progression].name, f.progression);
            assert!(crate::content::item_index(f.badge).is_some());
        }
    }

    #[test]
    fn a_change_waits_for_the_next_week() {
        let mut s = snapshot();
        assert!(FACTIONS.iter().all(|f| held_back(&s, f.vendor, true, 7).is_none() && held_back(&s, f.vendor, false, 7).is_none()));
        pledge(&mut s, 13, 7);
        let held = |s: &Snapshot, first, week| FACTIONS.each_ref().map(|f| held_back(s, f.vendor, first, week).is_some());
        assert_eq!(held(&s, true, 7), [false, true, true], "given up, it can be had again from Dead Orbit only");
        assert_eq!(held(&s, false, 7), [true; 3]);
        assert_eq!((held(&s, true, 8), held(&s, false, 8)), ([false; 3], [false; 3]));
        // The next week's change leaves only its own flag on.
        pledge(&mut s, 15, 8);
        assert_eq!(FACTIONS.each_ref().map(|f| s.profile[COMPLETIONS + f.sub]), [0, 0, 2]);
    }

    #[test]
    fn a_badge_shares_what_the_vanguard_and_the_crucible_pay() {
        for f in &FACTIONS {
            let mut s = snapshot();
            assert_eq!(shares(&s.profile, "faction_pvp"), None, "no badge");
            s.give(crate::content::item_index(f.badge).unwrap(), 1, 1).unwrap();
            assert_eq!(["faction_pvp", "faction_fotc_vanguard"].map(|p| shares(&s.profile, p)), [Some(f.progression); 2]);
            assert_eq!([f.progression, "faction_cryptarch"].map(|p| shares(&s.profile, p)), [None; 2]);
        }
        assert_eq!(shares(&[], "faction_pvp"), None);
    }
}
