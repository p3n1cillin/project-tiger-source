// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
//! Radiant Light: who cleared the Nightfall gains more experience until the weekly reset.
//!
//! The 56578 content has its text (perk 1578005732): "Increases all XP gains. Lasts until weekly refresh." How much is in no text
//! ([`ph::RADIANT_LIGHT_PER_CENT`]). The clear that lights it is paid before, and one in the same week after it has the bonus.
//!
//! The character screen shows it while unlock flag 2211 is on, a byte of the character's completion record ([`SUB`]). Which flag
//! it is comes from Project Golden Age: the client's list of effects has a row with that flag alone, and the flag is the condition
//! of the quarter more on 73 progressions.

use serde_json::{json, Value};

use super::allegiance::week_of;
use crate::player_store::unix_now;
use crate::progression::layout::COMPLETIONS;
use crate::rewards::placeholders as ph;

/// The character attribute with the week it is lit in.
pub(crate) const WEEK: &str = "investment.radiant_light_week";

/// The character attribute with the Unix second a Spark of Light or a Focused Light ends at. "Increases your experience gain" is all
/// their texts say: ours, as much as Radiant Light.
pub(crate) const BOOST: &str = "investment.xp_boost";

/// The completion byte of flag 2211.
pub(crate) const SUB: usize = 464;

/// Shows it on the character screen, or with a new week no longer.
pub(crate) fn show(profile: &mut [u8], on: bool) {
    if let Some(b) = profile.get_mut(COMPLETIONS + SUB) {
        *b = if on { 2 } else { 0 };
    }
}

/// The attribute a clear of a Nightfall at `now` sets.
pub(crate) fn lit(now: u64) -> (&'static str, Value) {
    (WEEK, json!(week_of(now)))
}

/// What is added to experience now, in per cent; `of` reads an attribute of the character.
pub(crate) fn per_cent<'a>(of: impl Fn(&str) -> Option<&'a Value>) -> u32 {
    let lit = of(WEEK).and_then(Value::as_u64) == Some(week_of(unix_now()));
    let boost = of(BOOST).and_then(Value::as_u64).is_some_and(|until| until > unix_now());
    (u32::from(lit) + u32::from(boost)) * ph::RADIANT_LIGHT_PER_CENT
}

pub(crate) fn raised(amount: u32, per_cent: u32) -> u32 {
    amount.saturating_add((u64::from(amount) * u64::from(per_cent) / 100) as u32)
}
