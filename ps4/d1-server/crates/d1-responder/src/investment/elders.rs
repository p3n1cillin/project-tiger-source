// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
//! The Elders' Sigil (Variks, 100 Glimmer): what a Guardian's fireteam scores in the Challenge of the Elders, and the week's two
//! rewards for it at Variks.
//!
//! From the game's own data: the card's two goals, a high score of 30,000 in one run and 90,000 over the week; Variks' two
//! interactions with their flags ([`FLAGS`]) and packages ("Elders' Weapon", "Elders' Armor"); and what is in those: the packages
//! name one reward source, and the Legendary gear that names that source alone is ten weapons of the Queen's and the House of
//! Judgment's and one set of armour for each class.
//!
//! Ours: that a flag is on while its package waits; that the card starts again at the weekly reset (the original gave an "Expired
//! Elders' Sigil" and sold a new one) and that a package earned by then still waits; the points (`elders_score.rs` of the activity host). Not seen in the game yet.

use std::sync::OnceLock;

use serde_json::{json, Value};

use super::snapshot::{element as el, Snapshot};
use super::{Refusal, Status};

pub(crate) const SIGIL: u16 = 5552;
/// The card's objective that keeps the best run; the other one adds up.
pub(super) const HIGH_SCORE: usize = 0;
const VARIKS: u8 = 38;
/// By the objective that earns it: the flag that offers the package, and its sale.
const FLAGS: [u16; 2] = [5600, 5601];
const SALES: [u16; 2] = [26, 27];
/// The reward source of both packages.
const SOURCE: u32 = 1_537_575_125;
/// `[week, weapon packages waiting, armour packages waiting]`.
const STATE: &str = "investment.elders";

/// The card's goals, `(objective, completion value)`, in its definition's order.
pub(super) fn objectives() -> &'static Vec<(u32, u32)> {
    static O: OnceLock<Vec<(u32, u32)>> = OnceLock::new();
    O.get_or_init(|| vec![(2_457_231_571, 30_000), (3_899_342_402, 90_000)])
}

fn state(v: Option<&Value>) -> [u64; 3] {
    let at = |n: usize| v.and_then(|v| v.get(n)).and_then(Value::as_u64).unwrap_or(0);
    [at(0), at(1), at(2)]
}

/// The flags of the packages that wait.
pub(crate) fn flags(attributes: &std::collections::BTreeMap<String, Value>) -> impl Iterator<Item = u16> {
    let s = state(attributes.get(STATE));
    (0..2).filter(move |n| s[n + 1] > 0).map(|n| FLAGS[n])
}

/// The first score of a week: the card `e` starts again.
pub(super) fn new_week(s: &mut Snapshot, e: &mut [u8], week: u64) {
    let mut now = state(s.attribute(STATE));
    if now[0] != week {
        e[el::OBJECTIVES..el::OBJECTIVES + 8].fill(0);
        now[0] = week;
        s.set_attribute(STATE, json!(now));
    }
}

/// An objective of the card is full.
pub(super) fn earned(s: &mut Snapshot, objective: usize) {
    let mut now = state(s.attribute(STATE));
    now[objective + 1] += 1;
    s.set_attribute(STATE, json!(now));
}

/// What a package can hold for `class`, by content index.
fn pool(package: usize, class: u32) -> Vec<u16> {
    let t = crate::tables::tables();
    let gear = |c: &u16| super::talents::item_def(*c).is_some_and(|d| d.is_gear() && d.fits_class(class));
    let armour = |c: &u16| t.items.get(c).is_some_and(|i| (0x07..=0x0a).contains(&i.bucket));
    let mut out: Vec<u16> = t.sources.iter().filter(|(c, of)| of[..] == [SOURCE] && gear(c) && armour(c) == (package == 1)).map(|(c, _)| *c).collect();
    out.sort_unstable();
    out
}

/// Claim a package at Variks. `None`: the sale is none of the two.
pub(super) fn claim(s: &mut Snapshot, vendor: u8, sale: u16, template: &[u8]) -> Option<Result<String, Refusal>> {
    let package = SALES.iter().position(|n| vendor == VARIKS && *n == sale)?;
    let mut now = state(s.attribute(STATE));
    if now[package + 1] == 0 {
        return Some(Err(Refusal::new(Status::NotAvailable, format!("vendor {vendor} sale {sale}: no Elders' package waits"))));
    }
    let seed = crate::rewards::remote::clock_seed();
    let item = *crate::rewards::Rng::new(seed).pick(&pool(package, s.class_type))?;
    Some(s.give_instance(item, template.to_vec()).map_err(|e| Refusal::new(Status::NoRoom, e)).map(|soid| {
        now[package + 1] -= 1;
        s.set_attribute(STATE, json!(now));
        format!("vendor {vendor} sale {sale}: the Elders' package, {item} as {soid:#x}")
    }))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::investment::packages::{interact, sales};
    use crate::investment::snapshot::tests::snapshot;
    use crate::investment::starter_quest::counted;
    const T: [u8; el::BYTES] = [0; el::BYTES];

    #[test]
    fn the_packages_hold_the_gear_of_their_own_source() {
        let t = crate::tables::tables();
        for (package, sale) in SALES.into_iter().enumerate() {
            let content = sales()[&(VARIKS, sale)].item;
            assert_eq!(t.sources[&content], [SOURCE]);
            for class in 0..3 {
                assert_eq!(pool(package, class).len(), [10, 4][package], "class {class}");
            }
        }
        assert_eq!(sales()[&(VARIKS, 23)].item, SIGIL);
        for (o, need) in objectives() {
            assert!(include_str!("../rewards/tables/objectives.tsv").contains(&format!("\n{o}\t{need}\t")), "{o}");
        }
    }

    /// Two runs of 32,000 and 20,000, then one that fills the week, then the next week's.
    #[test]
    fn the_sigil_keeps_the_best_run_and_the_weeks_sum_and_pays_each_once() {
        let mut s = snapshot();
        s.minted = (0..8).map(|i| 0xD100_0000_0000_0901 + i).collect();
        let sigil = s.give_instance(SIGIL, T.to_vec()).unwrap();
        let held = |s: &Snapshot| [0, 1].map(|n| el::u32_at(&s.elements[&sigil], el::OBJECTIVES + 4 * n));
        let on = |s: &Snapshot| flags(&s.attributes).collect::<Vec<_>>();
        let here = [&crate::tables::tables().activities[&337]];
        let score = |s: &mut Snapshot, gain: u32, total: u32| {
            let word = format!("points:{gain}:{total}");
            let gains = crate::investment::counts::counts(SIGIL, crate::investment::counts::Event::Medal(&word), &here);
            counted(s, &[(sigil, SIGIL, gains)], &T).unwrap();
        };
        score(&mut s, 12_000, 12_000);
        score(&mut s, 9_000, 21_000);
        assert_eq!((held(&s), on(&s)), ([21_000, 21_000], vec![]));
        score(&mut s, 11_000, 32_000);
        score(&mut s, 20_000, 20_000);
        assert_eq!((held(&s), on(&s)), ([30_000, 52_000], vec![5600]), "a worse run takes nothing away");
        score(&mut s, 50_000, 50_000);
        assert_eq!((held(&s), on(&s)), ([30_000, 90_000], vec![5600, 5601]), "each once");
        for (answer, sale) in [(1, 26), (2, 27)] {
            let what = interact(&mut s, VARIKS as i8, answer, 0, sale, &T).unwrap_or_else(|e| panic!("{}", e.why));
            assert!(interact(&mut s, VARIKS as i8, answer, 0, sale, &T).is_err(), "{what}: once");
        }
        assert!(on(&s).is_empty());
        score(&mut s, 1_000, 1_000);
        assert_eq!((held(&s), on(&s)), ([30_000, 90_000], vec![]), "the week's are paid");
        s.set_attribute(STATE, json!([1, 0, 0]));
        score(&mut s, 1_000, 1_000);
        assert_eq!(held(&s), [1_000, 1_000], "a new week");
    }
}
