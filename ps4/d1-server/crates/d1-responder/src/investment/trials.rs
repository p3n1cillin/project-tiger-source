// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//! The Trials Passage: the card of the Trials of Osiris, an item the character holds.
//!
//! Read from build 56578's content (item [`PASSAGE`], tag `0x80A63BEB`; Brother Vance is vendor 35):
//!
//! - **Held, it sets unlock flag 2815** (its list at `+0x190`), which both Trials playlists ask for: `flag 2815 and value 57 < 3`.
//! - **Six counters** in the element, where a bounty has its objectives, which the client reads as unlock values 58, 59, 57, 54,
//!   55, 56 in that order (its list at `+0x140`). Vance greets a player with `value 59 >= 9` with one category and one with
//!   `value 57 >= 3` with another: so the second counts the wins and the third the losses. What the other four count is not
//!   known; they stay at 0.
//! - **Three perks**, bought on the card for Passage Coins, "only before your first match" (talent grid 4037879877): Mercy
//!   forgives the first loss, Favor starts with a win, Boldness counts a won first match twice.
//! - **Nine wins without a loss** open the Lighthouse: its activities ask for flag [`LIGHTHOUSE`].
//!
//! What was played and forgiven is not on the card itself; the store keeps it beside the character
//! (`investment.trials.<instance>`).

use serde_json::{json, Value};

use super::snapshot::{element as el, Snapshot};
use super::{store_io, Refusal, Status};

/// The content index of the Trials Passage (hash 491180618). 3214 and 3215 are the first year's, which counted by progressions.
pub const PASSAGE: u16 = 4867;
/// The bucket it is kept in, with the missions.
const BUCKET: u8 = 0x0f;
const WINS_SLOT: usize = 1;
const LOSSES_SLOT: usize = 2;
pub const WINS: u32 = 9;
pub const LOSSES: u32 = 3;
const MERCY: usize = 0;
const FAVOR: usize = 1;
const BOLDNESS: usize = 2;
/// The Lighthouse's own gate (activities 162, 551 and 554).
pub const LIGHTHOUSE: u16 = 3914;

fn key(item: u64) -> String {
    format!("investment.trials.{item:#x}")
}

fn has(e: &[u8], node: usize) -> bool {
    e.get(el::NODE_STATES + node).is_some_and(|b| *b > 0)
}

fn count(e: &[u8], slot: usize) -> u32 {
    el::u32_at(e, el::OBJECTIVES + 4 * slot)
}

fn set(e: &mut [u8], slot: usize, n: u32) {
    el::set_i32(e, el::OBJECTIVES + 4 * slot, n as i32);
}

/// `(matches played on it, whether its first loss was forgiven)`.
fn played(s: &Snapshot, item: u64) -> (u64, bool) {
    let v = s.attributes.get(&key(item));
    let of = |k: &str| v.and_then(|v| v.get(k));
    (of("matches").and_then(Value::as_u64).unwrap_or(0), of("forgiven").and_then(Value::as_bool).unwrap_or(false))
}

/// Whether a perk may still be bought on `item`: only before its first match. Anything but a Passage may.
pub(super) fn may_buy(s: &Snapshot, item: u64, content: u16) -> Result<(), Refusal> {
    if content == PASSAGE && played(s, item).0 > 0 {
        return Err(Refusal::new(Status::NotAvailable, "a Trials Passage takes its perks only before its first match".to_string()));
    }
    Ok(())
}

/// A perk was bought on a card: Favor's win is there at once.
pub(super) fn bought(content: u16, node: u16, e: &mut [u8]) {
    if content == PASSAGE && usize::from(node) == FAVOR {
        let wins = count(e, WINS_SLOT);
        set(e, WINS_SLOT, (wins + 1).min(WINS));
    }
}

/// Write one match on the card `item`. Returns what it says now and whether it is a flawless one; `None`: it is over already.
fn record(s: &mut Snapshot, item: u64, won: bool) -> Option<(String, bool)> {
    let mut e = s.elements.get(&item).filter(|e| e.len() == el::BYTES)?.clone();
    let (matches, mut forgiven) = played(s, item);
    let (mut wins, mut losses) = (count(&e, WINS_SLOT), count(&e, LOSSES_SLOT));
    if wins >= WINS || losses >= LOSSES {
        return None;
    }
    let mercy = !won && !forgiven && has(&e, MERCY);
    if won {
        wins = (wins + if matches == 0 && has(&e, BOLDNESS) { 2 } else { 1 }).min(WINS);
    } else if mercy {
        forgiven = true;
    } else {
        losses += 1;
    }
    set(&mut e, WINS_SLOT, wins);
    set(&mut e, LOSSES_SLOT, losses);
    s.set_element(item, e);
    s.attributes.insert(key(item), json!({"matches": matches + 1, "forgiven": forgiven}));
    let flawless = wins >= WINS && losses == 0;
    let state = if flawless { ", flawless: the Lighthouse" } else if wins >= WINS || losses >= LOSSES { ", complete" } else if mercy { ", the loss forgiven" } else { "" };
    Some((format!("Trials Passage {wins}-{losses}{state}"), flawless))
}

/// The current player's match, by the host's outcome word (`crucible:won:place=1:trials=1-0`): written on the Passage they hold
/// and queued for the client. `None`: it was no Trials match.
pub fn on_match(word: &str) -> Option<String> {
    let mut words = word.split(':').skip(1);
    let won = words.next() == Some("won");
    if !words.any(|w| w.starts_with("trials=")) {
        return None;
    }
    let run = || -> anyhow::Result<String> {
        let _turn = crate::vendor::between_ops();
        let _one = super::starter_quest::LOCK.lock().map_err(|_| anyhow::anyhow!("lock poisoned"))?;
        let profile = crate::player_store::view(|s| s.chr().profile_object.clone()).flatten();
        let s = Snapshot { profile: profile.unwrap_or_default(), ..Default::default() };
        let held = super::starter_quest::bucket_slots(&s, BUCKET).find(|(c, _)| *c == PASSAGE);
        let Some((_, item)) = held else { return Ok("a Trials match without a Trials Passage: nothing to write it on".into()) };
        let before = store_io::load(&[item], 0)?;
        let mut after = before.clone();
        let Some((note, flawless)) = record(&mut after, item, won) else { return Ok("the Trials Passage is complete already".into()) };
        let c = store_io::commit(&before, &after, &note)?;
        super::starter_quest::queue(crate::players::current(), c);
        // The card is written; what the client is told of its flags it hears with the next sign-on.
        let open = |s: &mut dyn crate::player_store::PlayerStore| -> anyhow::Result<()> {
            s.change_unlock_flags(&[LIGHTHOUSE], &[])?;
            s.save_now("the Lighthouse is open")
        };
        Ok(match flawless.then(|| crate::player_store::with_store(open)) {
            Some(Some(Err(e))) => format!("{note}; its flag {LIGHTHOUSE} was NOT set: {e:#}"),
            Some(None) => format!("{note}; its flag {LIGHTHOUSE} was NOT set: the player store is off"),
            _ => note,
        })
    };
    Some(match run() {
        Ok(note) => format!("; {note}"),
        Err(e) => format!("; the Trials Passage was NOT written: {e:#}"),
    })
}

#[cfg(test)]
mod tests {
    use super::super::snapshot::tests::{snapshot, with_instance};
    use super::*;

    const CARD: u64 = 0x4867;

    fn card(perks: &[usize]) -> Snapshot {
        let mut s = snapshot();
        let mut e = vec![0; el::BYTES];
        for p in perks {
            e[el::NODE_STATES + p] = 1;
            bought(PASSAGE, *p as u16, &mut e);
        }
        with_instance(&mut s, PASSAGE, CARD, e);
        s
    }

    fn says(s: &Snapshot) -> (u32, u32) {
        (count(&s.elements[&CARD], WINS_SLOT), count(&s.elements[&CARD], LOSSES_SLOT))
    }

    fn play(s: &mut Snapshot, matches: &str) -> (u32, u32) {
        matches.chars().for_each(|m| {
            record(s, CARD, m == 'w');
        });
        says(s)
    }

    /// The wins are the second counter and the losses the third: at 9 and at 3 the card is over, and takes no more.
    #[test]
    fn a_card_counts_to_nine_wins_or_three_losses() {
        let mut s = card(&[]);
        assert_eq!(play(&mut s, "wlwl"), (2, 2));
        let e = &s.elements[&CARD];
        assert_eq!([0, 1, 2, 3, 4, 5].map(|i| count(e, i)), [0, 2, 2, 0, 0, 0], "nothing but those two");
        assert_eq!(play(&mut s, "lww"), (2, 3), "over with the third loss");
        let mut s = card(&[]);
        assert_eq!(play(&mut s, "wwwwwwww"), (8, 0));
        assert_eq!(record(&mut s, CARD, true), Some(("Trials Passage 9-0, flawless: the Lighthouse".into(), true)));
        assert_eq!(record(&mut s, CARD, false), None);
        let mut s = card(&[]);
        play(&mut s, "wwwwlwwww");
        assert_eq!(record(&mut s, CARD, true).unwrap().1, false, "nine wins and a loss are no Lighthouse");
    }

    #[test]
    fn the_three_perks_bend_it() {
        assert_eq!(says(&card(&[FAVOR])), (1, 0), "a win already awarded");
        assert_eq!(play(&mut card(&[MERCY]), "wll"), (1, 1), "the first loss is forgiven, not the second");
        assert_eq!(play(&mut card(&[BOLDNESS]), "ww"), (3, 0));
        assert_eq!(play(&mut card(&[BOLDNESS]), "lw"), (1, 1), "only the first match, and only won");
        let mut all = card(&[MERCY, FAVOR, BOLDNESS]);
        assert_eq!(play(&mut all, "wwlwwww"), (8, 0));
        assert!(record(&mut all, CARD, true).unwrap().1, "seven matches won, one forgiven, and still flawless");
    }

    /// The perks are sold before the first match only.
    #[test]
    fn a_card_that_was_played_takes_no_perk() {
        let mut s = card(&[]);
        assert!(may_buy(&s, CARD, PASSAGE).is_ok());
        record(&mut s, CARD, false);
        assert!(may_buy(&s, CARD, PASSAGE).is_err());
        assert!(may_buy(&s, CARD, PASSAGE - 1).is_ok(), "nothing else asks");
        let mut e = vec![0; el::BYTES];
        bought(PASSAGE - 1, FAVOR as u16, &mut e);
        assert_eq!(e, vec![0; el::BYTES]);
    }

    /// What the module says of the card, against the tables: an instanced item of the missions' bucket with the three perks'
    /// grid, which Vance sells.
    #[test]
    fn the_card_is_the_one_vance_sells() {
        let def = super::super::talents::item_def(PASSAGE).expect("in the item table");
        assert_eq!((def.hash, def.instanced, def.talent_grid), (491_180_618, true, 4_037_879_877));
        assert_eq!(crate::content::bucket_of(PASSAGE), Some(BUCKET));
        assert_eq!(crate::rewards::tables::tables().grids[&def.talent_grid].nodes.len(), 3);
        assert!(on_match("crucible:won:place=1").is_none(), "no Trials match");
    }
}
