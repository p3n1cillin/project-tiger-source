// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//! The Gunsmith (Banshee-44) and Armsday.
//!
//! From the manifest: the Gunsmith resets on Wednesday 09:00 UTC (10080 / 900, Armsday). His
//! "Foundry Orders" category offers 5 of 25 weapon orders a week, each 2,500 Glimmer, with the
//! failure strings "Already Tested" and "Max Orders Placed". His "Armsday Delivery" categories sell
//! the finished weapon for the order item (sale 421: Arminius-D for one Häkke Arminius-D order).
//!
//! Rules:
//! - An order is a purchase (the order item goes to the weapon's bucket, as the client's sale table
//!   says). The week it was placed is kept on the character's record (`investment.armsday.ITEM`), so a restart forgets none.
//! - A delivery is a purchase priced in the order; it opens only after the next Armsday reset (an
//!   order placed this week is delivered next Armsday): OutsidePurchaseWindow before then. An order that is
//!   held without a record (from before the record was kept) is delivered.
//! - As many orders a week as the Gunsmith's rank, three at most: community guides of the time, and the data has a
//!   delivery for each of the ranks 1 to 3.
//! - The client lists the orders while flag 4146 is on, in its calendar from Wednesday to Sunday 09:00 UTC until 2016
//!   ([`open`]), and the deliveries while its unlock value 10 is 1 or more; it takes an order while value 9 <= value 11.
//!   ⚠ OURS: what the three values count is read from those conditions alone ([`serve_values`]).

use super::schedule::period;
use super::{refuse, Clock, Market, Refusal, Status};
use crate::store::{CharacterId, PlayerStore};
use crate::tables::Tables;

const GUNSMITH: u8 = 25;
/// `r1_s4_factions_gunsmith`.
const REPUTATION: u32 = 2_335_631_936;
pub const FOUNDRY_ORDERS: &str = "Foundry Orders";
pub const ARMSDAY_DELIVERY: &str = "Armsday Delivery";
/// The flag the client lists the "Foundry Orders" by.
const ORDERS_OPEN: u16 = 4146;
/// The record of a placed order: this and its item, the week + 1 as the value.
pub(crate) const ORDER_KEY: &str = "investment.armsday.";

/// The Gunsmith's week, from Wednesday 09:00 UTC.
pub(crate) fn week(t: &Tables, unix: i64) -> u64 {
    t.vendors.get(&GUNSMITH).map_or(0, |v| period(unix.div_euclid(60), v.reset_interval, v.reset_offset)).max(0) as u64
}

/// The order items, each once.
fn orders(t: &Tables) -> std::collections::BTreeSet<u16> {
    crate::investment::packages::sales().iter().filter(|(k, _)| k.0 == GUNSMITH && t.category_title(k.0, k.1) == FOUNDRY_ORDERS).map(|(_, s)| s.item).collect()
}

fn most(rank: Option<u32>) -> u64 {
    u64::from(rank.unwrap_or(1).clamp(1, 3))
}

/// Refuse what Armsday's rules refuse.
pub fn check<S: PlayerStore + ?Sized>(s: &S, m: &Market, chr: CharacterId, vendor: u8, sale: u16, title: &str, clock: Clock) -> Result<(), Refusal> {
    let now = week(m.t, clock.unix) + 1;
    let placed = |item: u16| s.counter(chr, &format!("{ORDER_KEY}{item}"));
    let Some(sold) = m.sales.get(&(vendor, sale)) else { return Ok(()) };
    if title == FOUNDRY_ORDERS {
        let of_week = orders(m.t).into_iter().filter(|o| placed(*o) == now).count() as u64;
        if placed(sold.item) == now || of_week >= most(s.rank(chr, REPUTATION)) {
            return refuse(Status::NoQuantity, "Max Orders Placed");
        }
    } else if title == ARMSDAY_DELIVERY {
        let order = sold.costs.first().map_or(0, |c| c.0);
        if placed(order) >= now {
            return refuse(Status::OutsidePurchaseWindow, format!("order {order} arrives next Armsday"));
        }
    }
    Ok(())
}

/// Record an order (after it was paid for).
pub fn record<S: PlayerStore + ?Sized>(s: &mut S, m: &Market, chr: CharacterId, vendor: u8, sale: u16, title: &str, clock: Clock) {
    if let Some(sold) = m.sales.get(&(vendor, sale)).filter(|_| title == FOUNDRY_ORDERS) {
        // The week it was placed, + 1 so that 0 means "none".
        s.set_counter(chr, &format!("{ORDER_KEY}{}", sold.item), week(m.t, clock.unix) + 1);
    }
}

/// Whether the Gunsmith takes orders now, as the client's calendar had it: from Wednesday, for four days.
pub(crate) fn open(t: &Tables, unix: i64) -> Option<u16> {
    let into = |v: &crate::tables::VendorRow| (unix.div_euclid(60) + v.reset_offset).rem_euclid(v.reset_interval.max(1));
    t.vendors.get(&GUNSMITH).is_some_and(|v| into(v) < 4 * 1440).then_some(ORDERS_OPEN)
}

/// The values the client lists orders and deliveries by: 9 and 11, so that 9 <= 11 while another order is taken this week, and
/// 10, how many held orders have arrived. `placed`: the record of an order's item; `held`: whether it is in the inventory.
fn values(t: &Tables, unix: i64, rank: Option<u32>, placed: impl Fn(u16) -> u64, held: impl Fn(u16) -> bool) -> [(u16, u32); 3] {
    let now = week(t, unix) + 1;
    let (mut of_week, mut arrived) = (0, 0);
    for o in orders(t) {
        if placed(o) == now {
            of_week += 1;
        } else if held(o) {
            arrived += 1;
        }
    }
    [(9, of_week), (10, arrived), (11, most(rank) as u32 - 1)]
}

/// Adds the playing character's [`values`] to those of 503 and 205 (which hold 50), with `D1_SOCIAL=1`.
pub(crate) fn serve_values(out: &mut Vec<(u16, u32)>) {
    if !crate::social_hooks::enabled() || out.len() + 3 > crate::frontier::LIST_MAX {
        return;
    }
    let more = crate::player_store::view(|s| {
        let c = s.chr();
        let profile = c.profile_object.clone()?;
        let rank = s.ranks(&profile).get(&REPUTATION).copied();
        let bag = crate::investment::snapshot::Snapshot { profile, ..Default::default() };
        let placed = |o: u16| c.attributes.get(&format!("{ORDER_KEY}{o}")).and_then(|v| v.as_u64()).unwrap_or(0);
        Some(values(crate::tables::tables(), d1_bap::modifier_weeks::now(), rank, placed, |o| bag.quantity(o) > 0))
    }).flatten();
    out.extend(more.into_iter().flatten().filter(|v| !out.iter().any(|h| h.0 == v.0)).collect::<Vec<_>>());
    out.sort_unstable();
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::store::tests::CHR;
    use crate::store::{count, Owner};
    use crate::vendors::purchase::{buy, BuyOptions};
    use crate::vendors::testing::{market, rich, WEDNESDAY};

    #[test]
    fn an_order_is_delivered_the_next_armsday() {
        let m = market();
        let mut s = rich();
        let now = Clock { unix: WEDNESDAY, stamp: 1 };
        let free = BuyOptions { check_stock: false, refund_window: None };
        buy(&mut s, &m, CHR, 25, 396, now, free).unwrap();
        assert_eq!(count(&s, Owner::Character(CHR), 0x02, 4630), 1, "the order");
        assert_eq!(buy(&mut s, &m, CHR, 25, 397, now, free).unwrap_err().why, "Max Orders Placed");
        assert_eq!(buy(&mut s, &m, CHR, 25, 421, now, free).unwrap_err().status, Status::OutsidePurchaseWindow);
        let next = Clock { unix: WEDNESDAY + 7 * 86_400, stamp: 2 };
        let p = buy(&mut s, &m, CHR, 25, 421, next, free).unwrap();
        assert_eq!(p.item.content, 4964, "Arminius-D");
        assert_eq!(count(&s, Owner::Character(CHR), 0x02, 4630), 0, "the order is handed in");
        assert_eq!(buy(&mut s, &m, CHR, 25, 421, next, free).unwrap_err().status, Status::NoFunds, "once");
    }

    /// The client's own conditions hold exactly while the server takes an order or hands one over.
    #[test]
    fn the_client_is_told_what_the_gunsmith_takes() {
        let t = crate::tables::tables();
        let now = week(t, WEDNESDAY) + 1;
        let told = |rank, placed: &[(u16, u64)], held: &[u16]| {
            let at = |o: u16| placed.iter().find(|p| p.0 == o).map_or(0, |p| p.1);
            values(t, WEDNESDAY, rank, at, |o| held.contains(&o)).map(|v| v.1)
        };
        assert_eq!(orders(t).len(), 25);
        assert_eq!(told(Some(1), &[], &[]), [0, 0, 0], "0 <= 0: one order");
        assert_eq!(told(Some(1), &[(4630, now)], &[4630]), [1, 0, 0], "no more, and not here yet");
        assert_eq!(told(Some(7), &[(4630, now)], &[4630]), [1, 0, 2], "three from rank 3");
        assert_eq!(told(Some(1), &[(4630, now - 1)], &[4630]), [0, 1, 0], "arrived");
        assert_eq!(told(Some(1), &[(4630, now - 1)], &[]), [0, 0, 0], "and handed over");
        assert_eq!(told(None, &[], &[4630]), [0, 1, 0], "one from before the record");
        let day = 86_400;
        assert_eq!([0, 3, 4, 6, 7].map(|d| open(t, WEDNESDAY + d * day).is_some()), [true, true, false, false, true]);
    }
}
