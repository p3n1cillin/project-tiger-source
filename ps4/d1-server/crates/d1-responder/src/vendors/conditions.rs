// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
//! What a sale asks for beside its price: a rank, a blueprint found, a faction's badge, wins in the Trials (#2055).
//!
//! The client's vendor definitions hold it (`vendor/vendor-sale-conditions.tsv`, from the owned packages): expressions over
//! unlock flags, run by the same machine as the Director's rules ([`crate::director::eval_known`]). By that data the client greys
//! such a sale out by itself (not seen yet). The manifest has words for some of them ("Requires Discovery" for a blueprint,
//! "Already Owned"), for nearly all ranks none. A 901 is always answered "accepted": what the server refuses, the player sees as
//! nothing happening.
//!
//! **Only what is certainly not met is refused.** A flag the server does not know (what an account owns, the character's
//! class, the unlock values) leaves the sale open, as before. Known are:
//! - a flag that a progression's step sets: the character's level, a faction's rank;
//! - an item the account ever had ([`crate::acquired`]): the Exotic blueprints ask for it, "Already Owned" for the opposite;
//! - a flag of the character's completion record: the Trials' wins of the first year, the Gunsmith's tested weapons;
//! - a faction's badge, by holding it;
//! - the flags the server serves itself.

use std::collections::HashMap;
use std::sync::OnceLock;

use super::Status;
use crate::director::{eval_known, Op, Rule, OP_FLAG, OP_NOT};
use crate::rewards::loot::CHARACTER_LEVEL;
use crate::store::{self, Character, PlayerStore};

/// The flag a faction's badge sets while it is held (its definition's list): Dead Orbit, Future War Cult, New Monarchy.
const BADGES: [(u16, u16); 3] = [(2187, 4946), (2188, 4947), (2189, 4948)];
/// The bucket of the badges, with the missions.
const BADGE_BUCKET: u8 = 0x0f;

/// A flag the conditions read (`vendor/vendor-condition-flags.tsv`).
#[derive(Debug)]
struct Flag {
    kind: u8,
    sub: u16,
    /// `(progression, step)`: any of them sets it.
    steps: Vec<(u32, u32)>,
}

fn flags() -> &'static HashMap<u16, Flag> {
    static T: OnceLock<HashMap<u16, Flag>> = OnceLock::new();
    T.get_or_init(|| {
        crate::tables::rows(include_str!("../../../../../fixtures/56578/vendor/vendor-condition-flags.tsv")).filter_map(|r| {
            let steps = r.get(3)?.split(',').filter_map(|s| s.split_once(':')).filter_map(|(p, n)| Some((p.parse().ok()?, n.parse().ok()?))).collect();
            Some((r[0].parse().ok()?, Flag { kind: r[1].parse().ok()?, sub: r[2].parse().ok()?, steps }))
        }).collect()
    })
}

fn sales() -> &'static HashMap<(u8, u16), Rule> {
    static T: OnceLock<HashMap<(u8, u16), Rule>> = OnceLock::new();
    T.get_or_init(|| parse(include_str!("../../../../../fixtures/56578/vendor/vendor-sale-conditions.tsv")))
}

/// A table of `vendor sale condition`.
pub(crate) fn parse(text: &'static str) -> HashMap<(u8, u16), Rule> {
    crate::tables::rows(text).filter_map(|r| {
        let (sale, rule) = crate::director::parse_rules(&format!("{}\t{}", r[1], r.get(2)?)).pop_first()?;
        Some(((r[0].parse().ok()?, sale), rule))
    }).collect()
}

/// The conditions of a sale, all of which must hold; none for most.
pub fn of(vendor: u8, sale: u16) -> &'static [Vec<Op>] {
    sales().get(&(vendor, sale)).map_or(&[], Vec::as_slice)
}

/// The rank of a progression that one condition asks for by itself, `(progression, rank)`.
pub fn rank_of(condition: &[Op]) -> Option<(u32, u32)> {
    let [Op { op: OP_FLAG, operand }] = condition else { return None };
    flags().get(&(*operand as u16))?.steps.first().copied().filter(|s| s.0 != CHARACTER_LEVEL)
}

/// The completion bytes that say "Already Tested" of the Gunsmith's Field Test weapons, by the weapon: the flag its sale must not have.
fn tested() -> impl Iterator<Item = (u16, usize)> {
    let t = crate::tables::tables();
    crate::investment::packages::sales().iter().filter(|(k, s)| k.0 == 25 && t.field_tests.contains_key(&s.item)).filter_map(|(k, s)| {
        let [Op { op: OP_FLAG, operand }, Op { op: OP_NOT, .. }] = of(k.0, k.1).first()?.as_slice() else { return None };
        flags().get(&(*operand as u16)).filter(|f| f.kind == 3).map(|f| (s.item, usize::from(f.sub)))
    })
}

pub(crate) fn tested_sub(weapon: u16) -> Option<usize> {
    tested().find(|t| t.0 == weapon).map(|t| t.1)
}

/// A new week: every weapon can be tested again.
pub(crate) fn forget_tests(profile: &mut [u8]) {
    for (_, sub) in tested() {
        if let Some(b) = profile.get_mut(crate::player_store::layout::COMPLETIONS + sub) {
            *b = 0;
        }
    }
}

/// Whether a flag is set, where the server knows it.
fn known<S: PlayerStore + ?Sized>(s: &S, c: &Character, flag: u16, served: &[u16]) -> Option<bool> {
    if served.contains(&flag) {
        return Some(true);
    }
    if let Some((_, badge)) = BADGES.iter().find(|b| b.0 == flag) {
        return Some(store::count(s, store::owner_of(BADGE_BUCKET, c.id), BADGE_BUCKET, *badge) > 0);
    }
    let f = flags().get(&flag)?;
    if !f.steps.is_empty() {
        let done = |&(progression, step): &(u32, u32)| match progression {
            CHARACTER_LEVEL => Some(c.level >= step),
            _ => s.rank(c.id, progression).map(|r| r >= step),
        };
        let all: Vec<Option<bool>> = f.steps.iter().map(done).collect();
        return if all.contains(&Some(true)) { Some(true) } else { (!all.contains(&None)).then_some(false) };
    }
    match f.kind {
        1 if crate::acquired::is_items(f.sub) => s.acquired(f.sub),
        3 => Some(s.completion(c.id, f.sub) == 2),
        _ => None,
    }
}

/// The first condition of a sale that is certainly not met, with the status that names it.
pub fn unmet<S: PlayerStore + ?Sized>(s: &S, c: &Character, vendor: u8, sale: u16) -> Option<(Status, String)> {
    let rule = of(vendor, sale);
    if rule.is_empty() {
        return None;
    }
    let served = crate::investment::starter_quest::served_flags();
    let flag = |f: u16| known(s, c, f, &served).map(|set| if set { 2 } else { 0 });
    let failed = rule.iter().find(|e| eval_known(e, &flag, &|_| None) == Some(Some(false)))?;
    if let Some((progression, need)) = rank_of(failed) {
        let rank = s.rank(c.id, progression).unwrap_or(0);
        let name = crate::tables::tables().progressions.get(&progression).map_or("?", |p| p.name.as_str());
        return Some((Status::NoProgression, format!("sale {vendor}.{sale} requires rank {need} of {name} (the character's is {rank})")));
    }
    let steps = failed.iter().any(|o| o.op == OP_FLAG && flags().get(&(o.operand as u16)).is_some_and(|f| !f.steps.is_empty()));
    let status = match failed.as_slice() {
        _ if steps => Status::NoProgression,
        [.., Op { op: OP_NOT, .. }] => Status::AlreadyOwned,
        _ => Status::NoUnlock,
    };
    let text = failed.iter().map(|o| format!("{}:{}", o.op, o.operand)).collect::<Vec<_>>().join(",");
    Some((status, format!("sale {vendor}.{sale} asks for {text}, which does not hold")))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::store::tests::{wire, CHR};
    use crate::store::WireStore;
    use crate::vendors::purchase::{buy, BuyOptions};
    use crate::vendors::testing::{market, WEDNESDAY};
    use crate::vendors::{Clock, Market, Refusal};
    use std::collections::{BTreeMap, BTreeSet};

    const CLOCK: Clock = Clock { unix: WEDNESDAY, stamp: 1 };
    const ANY_STOCK: BuyOptions = BuyOptions { check_stock: false, refund_window: None };

    fn ask(s: &mut WireStore, m: &Market, (vendor, sale): (u8, u16)) -> Result<(), Refusal> {
        let before = format!("{s:?}");
        let r = buy(s, m, CHR, vendor, sale, CLOCK, ANY_STOCK).map(|_| ());
        assert!(r.is_ok() || format!("{s:?}") == before, "{vendor}.{sale}: a refused sale changes nothing");
        r
    }

    fn sorted() -> Vec<(&'static (u8, u16), &'static Rule)> {
        let mut all: Vec<_> = sales().iter().collect();
        all.sort_unstable_by_key(|(k, _)| **k);
        all
    }

    #[test]
    fn every_condition_is_read_and_can_be_evaluated() {
        let m = market();
        assert_eq!((sales().len(), flags().len()), (3603, 1064));
        for (k, rule) in sorted() {
            assert!(m.sales.contains_key(k) && !rule.is_empty(), "{k:?}");
            for e in rule {
                assert!(e.iter().filter(|o| o.op == OP_FLAG).all(|o| flags().contains_key(&(o.operand as u16))), "{k:?}");
                assert_eq!(eval_known(e, &|_| None, &|_| None), Some(None), "{k:?}: nothing known, nothing decided");
                assert!(eval_known(e, &|_| Some(0), &|_| Some(0)).flatten().is_some(), "{k:?}");
            }
        }
        // Every sale the manifest gives a failure text has a condition here.
        for (k, _) in m.t.rules.iter().filter(|(k, r)| r.failure_mask != 0 && m.sales.contains_key(k)) {
            assert!(!of(k.0, k.1).is_empty(), "{k:?}");
        }
    }

    /// Every sale that asks for a rank: refused one below it, and not for the rank at it or where the rank is not known.
    #[test]
    fn a_ranks_sale_is_refused_below_the_rank() {
        let (m, mut s) = (market(), wire());
        let mut by_vendor = BTreeMap::new();
        let mut titles = BTreeMap::new();
        for (&(v, k), rule) in sorted() {
            let Some((progression, need)) = rule.iter().find_map(|e| rank_of(e)) else { continue };
            *by_vendor.entry(v).or_insert(0) += 1;
            if let Some(title) = m.t.category_title(v, k).rsplit_once("Rank ").and_then(|t| t.1.parse::<u32>().ok()) {
                *titles.entry(title == need).or_insert(0) += 1;
            }
            if m.vendor(v).is_some_and(|v| v.inhibit_buying) {
                continue;
            }
            // The other conditions of the sale come first or last: only the rank is looked at here.
            s.ranks = [(progression, need - 1)].into();
            let (status, why) = unmet(&s, &s.character.clone(), v, k).unwrap_or_else(|| panic!("{v}.{k}"));
            assert!(status == Status::NoProgression || !why.contains("requires rank"), "{v}.{k}: {why}");
            assert!(ask(&mut s, &m, (v, k)).is_err(), "{v}.{k}");
            for ranks in [[(progression, need)].into(), BTreeMap::new()] {
                s.ranks = ranks;
                assert!(!matches!(ask(&mut s, &m, (v, k)), Err(e) if e.why.contains("requires rank")), "{v}.{k}");
            }
        }
        // The two Quartermasters (16, 24), the factions' whole stock and the Gunsmith's orders among them.
        assert_eq!(by_vendor, [(9, 50), (10, 52), (11, 50), (13, 120), (14, 120), (15, 120), (16, 57), (17, 8), (21, 142), (24, 57), (25, 175),
                               (27, 176), (28, 4), (30, 15), (31, 3), (37, 8), (38, 14), (39, 7), (40, 4), (63, 2), (123, 40)].into());
        // The categories' titles say the same rank, but for four of the Crucible Handler's under "Rank 2" that ask for 3.
        assert_eq!(titles, [(false, 4), (true, 273)].into());
    }

    /// The blueprint kiosks (42 weapons, 43 armour) sell an Exotic the account once had, and nothing it never had.
    #[test]
    fn a_blueprint_is_sold_only_to_who_found_it() {
        let _env = crate::ENV_LOCK.lock().unwrap_or_else(|e| e.into_inner());
        let (m, mut s) = (market(), wire());
        let mut asked = 0;
        for (&(v, k), rule) in sorted().into_iter().filter(|(k, _)| matches!(k.0, 42 | 43)) {
            let subs = crate::acquired::flags([m.sales[&(v, k)].item]);
            let kind = |f: u16| (flags()[&f].kind, flags()[&f].sub);
            let its = |e: &Vec<Op>| e.iter().any(|o| o.op == OP_FLAG && kind(o.operand as u16).0 == 1 && subs.contains(&kind(o.operand as u16).1));
            // Four can be had another way as well (a finished quest, a flag the server does not know): not decided here.
            let needs = |e: &Vec<Op>| its(e) && eval_known(e, &|f| (kind(f).0 == 1).then_some(0), &|_| None) == Some(Some(false));
            if m.sales[&(v, k)].costs.is_empty() || !rule.iter().any(needs) {
                continue;
            }
            asked += 1;
            s.acquired = Some(BTreeSet::new());
            assert_eq!(ask(&mut s, &m, (v, k)).unwrap_err().status, Status::NoUnlock, "{v}.{k}");
            s.acquired = Some(subs);
            assert!(!matches!(ask(&mut s, &m, (v, k)), Err(e) if e.status == Status::NoUnlock), "{v}.{k}: found");
            s.acquired = None;
            assert!(!matches!(ask(&mut s, &m, (v, k)), Err(e) if e.status == Status::NoUnlock), "{v}.{k}: not known without a store");
        }
        assert_eq!(asked, 244);
    }

    /// What the account had holds a sale back ("Already Owned") only when the game is told of it: else it still offers it.
    #[test]
    fn already_owned_counts_only_when_the_game_is_told() {
        let _env = crate::ENV_LOCK.lock().unwrap_or_else(|e| e.into_inner());
        // Eva's Festival masks.
        let (m, mut s) = (market(), wire());
        s.acquired = Some(crate::acquired::flags([m.sales[&(6, 85)].item]));
        for (told, refused) in [(false, false), (true, true)] {
            std::env::set_var("D1_COLLECTIONS", if told { "1" } else { "0" });
            let r = ask(&mut s, &m, (6, 85));
            assert_eq!(matches!(&r, Err(e) if e.status == Status::AlreadyOwned), refused, "{r:?}");
        }
        std::env::remove_var("D1_COLLECTIONS");
    }

    /// Brother Vance's gear of the first year asks for the wins on a Passage of that time, kept in the completion record.
    #[test]
    fn vances_trials_rewards_ask_for_their_wins() {
        let (m, mut s) = (market(), wire());
        for sale in (0..=24).filter(|k| !of(35, *k).is_empty()) {
            let [e] = of(35, sale) else { panic!("35.{sale}") };
            let sub = flags()[&(e[0].operand as u16)].sub;
            assert_eq!(ask(&mut s, &m, (35, sale)).unwrap_err().status, Status::NoUnlock, "35.{sale}");
            s.set_completion(CHR, sub, 2);
            assert!(!matches!(ask(&mut s, &m, (35, sale)), Err(e) if e.status == Status::NoUnlock), "35.{sale}");
            s.set_completion(CHR, sub, 0);
        }
        assert_eq!((0..=24).filter(|k| !of(35, *k).is_empty()).count(), 25);
    }

    /// The factions' donations and Rank gear ask for their badge.
    #[test]
    fn a_factions_stock_asks_for_its_badge() {
        let (m, mut s) = (market(), wire());
        for (vendor, sale) in [(13u8, 101u16), (14, 102), (15, 100)] {
            assert_eq!(ask(&mut s, &m, (vendor, sale)).unwrap_err().status, Status::NoUnlock, "{vendor}.{sale}");
            let badge = BADGES[usize::from(vendor - 13)].1;
            store::give(&mut s, store::owner_of(BADGE_BUCKET, CHR), BADGE_BUCKET, store::Item::stack(badge, 1), 1).unwrap();
            assert_eq!(ask(&mut s, &m, (vendor, sale)).unwrap_err().status, Status::NoFunds, "{vendor}.{sale}: the price is next");
        }
    }
}
