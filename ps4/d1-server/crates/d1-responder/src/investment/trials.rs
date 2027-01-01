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
//! - **Nine wins without a loss** open the Lighthouse: its activities ask for flag [`LIGHTHOUSE`], set for good. Its chest
//!   pays once for each such card ([`Chest`]).
//! - **Vance sells a card** only to who holds none: the greeting that opens that list asks for flag 2815 to be clear.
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

/// The character's flawless cards: `{"cards": how many, "items": how many of them the chest has paid its items for,
/// "stacks": its stacks}`.
pub const FLAWLESS: &str = "investment.trials.lighthouse";
/// The source word of a grant from the Lighthouse's chest (`reward_forward::GrantForwarder::lighthouse_chest`).
pub const CHEST: &str = "lighthouse";
/// The source word of what a completed Trials match pays beside its own rewards ([`Bonus`]).
pub const BONUS: &str = "trials-bonus";
/// The character has had the emblem of its first flawless card.
pub const FIRST_FLAWLESS: &str = "investment.trials.first_flawless";

fn number(v: Option<&Value>, key: &str) -> u64 {
    v.and_then(|v| v.get(key)).and_then(Value::as_u64).unwrap_or(0)
}

/// One more flawless card.
fn flawless_card(v: Option<&Value>) -> Value {
    json!({"cards": number(v, "cards") + 1, "items": number(v, "items"), "stacks": number(v, "stacks")})
}

/// The chest pays in two grants, its items and its stacks; each once for a flawless card.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Chest {
    Items,
    Stacks,
}

/// The record with this grant of the chest taken from it; `None`: every flawless card has had it. The caller writes it
/// only once the grant is paid.
pub fn claimed(v: Option<&Value>, what: Chest) -> Option<Value> {
    let key = match what {
        Chest::Items => "items",
        Chest::Stacks => "stacks",
    };
    let mut out = v.filter(|v| number(Some(v), key) < number(Some(v), "cards"))?.clone();
    out[key] = json!(number(v, key) + 1);
    Some(out)
}

/// `D1_TRIALS_FIRST_FLAWLESS_EMBLEM`, which the chest gives a character once, beside its items, if it has a flawless card
/// and has not had it. The caller writes [`FIRST_FLAWLESS`] once it is paid.
pub fn first_flawless(s: &dyn crate::player_store::PlayerStore) -> Option<u32> {
    let emblem = std::env::var("D1_TRIALS_FIRST_FLAWLESS_EMBLEM").ok()?.trim().parse().ok()?;
    (number(s.character_attribute(FLAWLESS), "cards") > 0 && s.character_attribute(FIRST_FLAWLESS).is_none()).then_some(emblem)
}

/// What a completed Trials match may pay: a weapon, a piece of armour for the class, and from nine wins on an emblem not held
/// yet, each by its own chance. The original's rates are not known, so all of it is a setting (`D1_TRIALS_*`).
#[derive(Debug, Clone, Default)]
pub struct Bonus {
    pub emblems: Vec<u32>,
    pub emblem_per_cent: u32,
    pub weapons: Vec<u32>,
    pub weapon_per_cent: u32,
    pub armour: Vec<u32>,
    pub armour_per_cent: u32,
}

impl Bonus {
    /// The settings for a match, on a card with nine wins or fewer (`nine`).
    pub fn from_env(nine: bool) -> Self {
        let var = |k: &str| std::env::var(k).unwrap_or_default();
        let items = |v: String| v.split(',').filter_map(|h| h.trim().parse().ok()).collect();
        let rate = |v: String| v.trim().parse().unwrap_or(0);
        Self {
            emblems: items(var("D1_TRIALS_NINE_EMBLEMS")),
            emblem_per_cent: if nine { rate(var("D1_TRIALS_NINE_EMBLEMS_PER_CENT")) } else { 0 },
            weapons: items(var("D1_TRIALS_WEAPONS")),
            weapon_per_cent: rate(var(if nine { "D1_TRIALS_NINE_WEAPONS_PER_CENT" } else { "D1_TRIALS_WEAPONS_PER_CENT" })),
            armour: items(var("D1_TRIALS_ARMOUR")),
            armour_per_cent: rate(var(if nine { "D1_TRIALS_NINE_ARMOUR_PER_CENT" } else { "D1_TRIALS_ARMOUR_PER_CENT" })),
        }
    }
}

/// What the Lighthouse's chest adds to its items: a piece of the armour, by `D1_TRIALS_CHEST_ARMOUR_PER_CENT`.
pub fn chest_bonus() -> Bonus {
    let armour_per_cent = std::env::var("D1_TRIALS_CHEST_ARMOUR_PER_CENT").ok().and_then(|v| v.trim().parse().ok()).unwrap_or(0);
    Bonus { armour: Bonus::from_env(false).armour, armour_per_cent, ..Bonus::default() }
}

/// What a match did to the player's Passage.
#[derive(Debug, Default)]
pub struct Played {
    /// For the log, after the grant's own line.
    pub note: String,
    /// The card is over with it, by its wins or its losses.
    pub finished: bool,
    /// The match may pay a [`Bonus`]; `true`: the better one of nine wins.
    pub bonus: Option<bool>,
}

pub(crate) fn weekends_on() -> bool {
    std::env::var("D1_TRIALS_WEEKENDS").is_ok_and(|v| v.trim() == "1")
}

/// `D1_TRIALS_WEEKENDS=1`: `list` with what opens Trials, on a weekend and at no other time ([`d1_bap::trials_weekends`]).
pub(crate) fn with_weekend(list: Vec<u16>, named: &[u16]) -> Vec<u16> {
    if !weekends_on() {
        return list;
    }
    let now = u64::try_from(d1_bap::modifier_weeks::now()).unwrap_or(0);
    with_weekend_flags(list, &d1_bap::trials_weekends::flags(now), named)
}

fn with_weekend_flags(mut list: Vec<u16>, open: &[u16], named: &[u16]) -> Vec<u16> {
    // A Guardian made while the settings named them keeps them in the store.
    list.retain(|f| named.contains(f) || !d1_bap::trials_weekends::is_ours(*f));
    for f in open {
        if !list.contains(f) && list.len() < crate::frontier::LIST_MAX {
            list.push(*f);
        }
    }
    list
}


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

/// Brother Vance's sale: a new card for `costs`. One of his three asks for no card, the others take a finished one; an
/// unfinished card is never taken.
pub(super) fn sell(s: &mut Snapshot, costs: &[(u16, u32)], template: &[u8]) -> Result<String, Refusal> {
    let (cards, price): (Vec<_>, Vec<_>) = costs.iter().copied().partition(|c| c.0 == PASSAGE);
    let held = s.instances_of(PASSAGE);
    let no = |why: String| Err(Refusal::new(Status::NotAvailable, why));
    if cards.is_empty() != held.is_empty() {
        return no(format!("a Trials Passage for {costs:?}, with {} held", held.len()));
    }
    for item in &held {
        let Some(e) = s.elements.get(item) else { return no(format!("Trials Passage {item:#x} has no element")) };
        let (wins, losses) = (count(e, WINS_SLOT), count(e, LOSSES_SLOT));
        if wins < WINS && losses < LOSSES {
            return no(format!("Trials Passage {item:#x} is not finished ({wins}-{losses})"));
        }
    }
    let mut after = s.clone();
    super::talents::charge(&mut after, &price)?;
    for item in &held {
        after.remove_instance(*item).map_err(|e| Refusal::new(Status::NotFound, e))?;
    }
    let mut e = template.to_vec();
    blank(PASSAGE, &mut e);
    let new = after.give_instance(PASSAGE, e).map_err(|e| Refusal::new(Status::NoRoom, e))?;
    *s = after;
    Ok(format!("Trials Passage {new:#x} for {price:?}, {} handed in", held.len()))
}

/// `(matches played on it, whether its first loss was forgiven)`.
fn played(s: &Snapshot, item: u64) -> (u64, bool) {
    let v = s.attributes.get(&key(item));
    let of = |k: &str| v.and_then(|v| v.get(k));
    (of("matches").and_then(Value::as_u64).unwrap_or(0), of("forgiven").and_then(Value::as_bool).unwrap_or(false))
}

/// A new card's element comes from the gear template: give it the perks' grid and clear the perks, rolls and counters it
/// brought. Without the grid the client has nothing to inspect.
pub(crate) fn blank(content: u16, e: &mut [u8]) {
    if [PASSAGE, super::elders::SIGIL].contains(&content) && e.len() >= el::BYTES {
        if let Some(grid) = super::talents::item_def(content).and_then(|d| crate::content::grid_index(d.talent_grid)) {
            e[el::GRID..el::GRID + 2].copy_from_slice(&grid.to_le_bytes());
        }
        e[el::XP..el::XP + 4].fill(0);
        e[el::NODE_STATES..el::NODE_STATES + el::NODE_STATE_COUNT].fill(0);
        e[el::STEPS..el::STEPS + el::STEP_COUNT].fill(0);
        e[el::OBJECTIVES..el::OBJECTIVES + 4 * el::OBJECTIVE_COUNT].fill(0);
    }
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
pub fn on_match(word: &str) -> Option<Played> {
    let mut words = word.split(':').skip(1);
    let won = words.next() == Some("won");
    if !words.any(|w| w.starts_with("trials=")) {
        return None;
    }
    let run = || -> anyhow::Result<Played> {
        let _turn = crate::vendor::between_ops();
        let _one = super::starter_quest::LOCK.lock().map_err(|_| anyhow::anyhow!("lock poisoned"))?;
        let profile = crate::player_store::view(|s| s.chr().profile_object.clone()).flatten();
        let s = Snapshot { profile: profile.unwrap_or_default(), ..Default::default() };
        let held = super::starter_quest::bucket_slots(&s, BUCKET).find(|(c, _)| *c == PASSAGE);
        let Some((_, item)) = held else {
            return Ok(Played { note: "a Trials match without a Trials Passage: nothing to write it on".into(), ..Default::default() });
        };
        let before = store_io::load(&[item], 0)?;
        let mut after = before.clone();
        let nine = |s: &Snapshot| s.elements.get(&item).is_some_and(|e| e.len() == el::BYTES && count(e, WINS_SLOT) >= WINS);
        let Some((note, flawless)) = record(&mut after, item, won) else {
            return Ok(Played { note: "the Trials Passage is complete already".into(), finished: false, bonus: Some(nine(&before)) });
        };
        let finished = after.elements.get(&item).is_some_and(|e| count(e, WINS_SLOT) >= WINS || count(e, LOSSES_SLOT) >= LOSSES);
        if flawless {
            // Saved with the card.
            let v = flawless_card(after.attributes.get(FLAWLESS));
            after.attributes.insert(FLAWLESS.into(), v);
        }
        let bonus = Some(nine(&after));
        let c = store_io::commit(&before, &after, &note)?;
        super::starter_quest::queue(crate::players::current(), c);
        // The card is written; what the client is told of its flags it hears with the next sign-on.
        let open = |s: &mut dyn crate::player_store::PlayerStore| -> anyhow::Result<()> {
            s.change_unlock_flags(&[LIGHTHOUSE], &[])?;
            s.save_or_later("the Lighthouse is open");
            Ok(())
        };
        let note = match flawless.then(|| crate::player_store::with_store(open)) {
            Some(Some(Err(e))) => format!("{note}; its flag {LIGHTHOUSE} was NOT set: {e:#}"),
            Some(None) => format!("{note}; its flag {LIGHTHOUSE} was NOT set: the player store is off"),
            _ => note,
        };
        Ok(Played { note, finished, bonus })
    };
    Some(match run() {
        Ok(p) => Played { note: format!("; {}", p.note), ..p },
        Err(e) => Played { note: format!("; the Trials Passage was NOT written: {e:#}"), ..Default::default() },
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

    /// What Vance's conversation asks for (904): sale 31 without a card, 32 and 33 with a finished one. Whatever is refused
    /// changes nothing.
    #[test]
    fn vances_answer_sells_a_card() {
        use super::super::packages::interact;
        const GLIMMER: u16 = 869;
        let template = vec![1u8; el::BYTES];
        let ask = |s: &mut Snapshot, sale: i32| {
            let before = s.clone();
            let r = interact(s, 35, 1, 0, sale, &template);
            assert!(r.is_ok() || *s == before, "{r:?}");
            r
        };
        let mut s = snapshot();
        s.minted = vec![0x901, 0x902, 0x903];
        assert_eq!(ask(&mut s, 31).unwrap_err().status, Status::NoFunds);
        s.give(GLIMMER, 1_200, 25_000).unwrap();
        assert!(ask(&mut s, 32).is_err(), "no card to hand in");
        ask(&mut s, 31).unwrap();
        assert_eq!((s.instances_of(PASSAGE), s.quantity(GLIMMER)), (vec![0x901], 700));
        let e = &s.elements[&0x901];
        assert_eq!((count(e, WINS_SLOT), count(e, LOSSES_SLOT), has(e, MERCY)), (0, 0, false), "a blank card");
        assert!(ask(&mut s, 31).is_err(), "one is held");
        assert!(ask(&mut s, 32).is_err(), "not finished");
        for _ in 0..3 {
            record(&mut s, 0x901, false);
        }
        ask(&mut s, 32).unwrap();
        assert_eq!((s.instances_of(PASSAGE), s.quantity(GLIMMER)), (vec![0x902], 200));
        assert!(!s.elements.contains_key(&0x901));
        for _ in 0..9 {
            record(&mut s, 0x902, true);
        }
        assert_eq!(ask(&mut s, 33).unwrap_err().status, Status::NoFunds);
        s.give(GLIMMER, 300, 25_000).unwrap();
        ask(&mut s, 33).unwrap();
        assert_eq!(s.instances_of(PASSAGE), vec![0x903]);
    }

    /// The first card asks for level 40 (`vendor-sale-levels.tsv`) in the conversation too: below it nothing is taken or given.
    #[test]
    fn vances_answer_asks_for_level_40() {
        use super::super::packages::interact;
        use crate::progression::{character_level, set_progress, Curves, CHARACTER_LEVEL, CHARACTER_LEVEL_INDEX};
        let at_40: u32 = Curves::load().by_name(CHARACTER_LEVEL).unwrap().steps[..40].iter().sum();
        let mut s = snapshot();
        s.give(869, 1_000, 25_000).unwrap();
        for (xp, level) in [(0, 1), (at_40 - 1, 39)] {
            set_progress(&mut s.profile, CHARACTER_LEVEL_INDEX, xp).unwrap();
            assert_eq!(character_level(&s.profile), Some(level));
            let before = s.clone();
            let e = interact(&mut s, 35, 1, 0, 31, &[1; el::BYTES]).unwrap_err();
            assert!(e.status == Status::NotAvailable && e.why.contains("requires level 40"), "{}", e.why);
            assert_eq!(s, before);
        }
        set_progress(&mut s.profile, CHARACTER_LEVEL_INDEX, at_40).unwrap();
        interact(&mut s, 35, 1, 0, 31, &[1; el::BYTES]).unwrap();
        assert_eq!((s.instances_of(PASSAGE).len(), s.quantity(869)), (1, 500));
    }

    /// The chest pays its items and its stacks once for each flawless card, and nothing without one.
    #[test]
    fn the_chest_pays_once_for_a_flawless_card() {
        assert_eq!(claimed(None, Chest::Items), None);
        let one = flawless_card(None);
        let items = claimed(Some(&one), Chest::Items).unwrap();
        assert_eq!(claimed(Some(&items), Chest::Items), None, "its items once");
        let both = claimed(Some(&items), Chest::Stacks).unwrap();
        assert_eq!(claimed(Some(&both), Chest::Stacks), None);
        let two = flawless_card(Some(&both));
        assert_eq!(two, json!({"cards": 2, "items": 1, "stacks": 1}));
        assert!(claimed(Some(&two), Chest::Items).is_some_and(|v| claimed(Some(&v), Chest::Items).is_none()));
    }

    #[test]
    fn the_weekends_flags_come_and_go_and_the_lighthouse_stays() {
        let weekend = [6831, 397, 5799];
        assert_eq!(with_weekend_flags(vec![98, LIGHTHOUSE, 5787, 397], &weekend, &[]), [98, LIGHTHOUSE, 6831, 397, 5799]);
        assert_eq!(with_weekend_flags(vec![98, LIGHTHOUSE, 6831, 397, 5799], &[], &[98, 397]), [98, LIGHTHOUSE, 397]);
        let full: Vec<u16> = (0..crate::frontier::LIST_MAX as u16).collect();
        assert_eq!(with_weekend_flags(full, &weekend, &[]).len(), crate::frontier::LIST_MAX);
    }

    #[test]
    fn a_new_card_keeps_nothing_of_the_template() {
        let mut e = vec![1; el::BYTES];
        blank(PASSAGE - 1, &mut e);
        assert_eq!(e, vec![1; el::BYTES]);
        blank(PASSAGE, &mut e);
        assert_eq!(Some(el::u16_at(&e, el::GRID)), crate::content::grid_index(4_037_879_877));
        assert!((0..3).all(|n| !has(&e, n)));
        assert_eq!((count(&e, WINS_SLOT), count(&e, LOSSES_SLOT)), (0, 0));
    }

    /// Without `D1_TRIALS_WEEKENDS` (Our servers) the served flags are the list's own.
    #[test]
    fn without_the_knob_no_flag_changes() {
        let _env = crate::ENV_LOCK.lock().unwrap_or_else(|e| e.into_inner());
        std::env::remove_var("D1_TRIALS_WEEKENDS");
        assert_eq!(with_weekend(vec![98, 397, LIGHTHOUSE], &[]), [98, 397, LIGHTHOUSE]);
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
