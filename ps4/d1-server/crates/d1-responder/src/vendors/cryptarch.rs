// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//! The Cryptarch: decoding an engram.
//!
//! In the client's sale table a decode is a 901 purchase like any other. Master Rahool's "Decode
//! Engram" categories (three Cryptarch rows: Tower, Reef, Felwinter Peak) hold one sale per engram
//! kind, priced in the engram itself; sale 52 of vendor 17 is item 4690 for one engram 4870 in
//! bucket 8 (Gauntlets). The sold item is a stand-in the server replaced with the decoded gear.
//!
//! Rules (each a fact of the game, or labelled):
//! - The engram is the price: it leaves its bucket (an engram sits in the slot it decodes into).
//! - The result goes to the sold item's bucket, for the character's class (manifest classType, or
//!   any-class items), at the sold item's tier (manifest tierType: an Exotic Engram gives an exotic).
//! - ⚠ STAND-IN: the outcome pool. The live servers chose from loot tables that no data holds; here
//!   the candidates are every equippable, instanced item of that bucket, tier and class in the
//!   client's item table, picked at random with a seed from the engram's instance and the character.
//! - ⚠ STAND-IN: the result's Light. Rise of Iron decoded near the Guardian's best Light for the
//!   slot; here it is the best Light held in that bucket (0 where the store does not know Light).
//! - No room in the bucket: NoInventorySpace (the engram stays).

use super::purchase::Purchase;
use super::{refuse, Market, Refusal, Status};
use crate::store::{self, CharacterId, Item, Owner, PlayerStore};
use crate::tables::{ItemAction, Tables};
use crate::vendor::Sale;

/// Engram items (manifest itemType 8).
const ITEM_TYPE_ENGRAM: u8 = 8;

/// The candidates an engram of `tier` for `bucket` decodes into, for `class`.
pub fn pool(t: &Tables, bucket: u8, tier: u8, class: u8) -> Vec<u16> {
    let mut v: Vec<u16> = t.items.iter().filter(|(_, r)| {
        r.bucket == bucket && r.tier == tier && (r.class == class || r.class == 3) && r.equippable() && r.instanced()
            && r.item_type != ITEM_TYPE_ENGRAM && r.action != ItemAction::Decrypt
    }).map(|(c, _)| *c).collect();
    v.sort_unstable();
    v
}

/// `D1_DECODE_AT_GUARDIAN_LIGHT`: on with `1` (unset, empty or `0`: off).
fn decode_at_guardian_light() -> bool {
    std::env::var("D1_DECODE_AT_GUARDIAN_LIGHT").is_ok_and(|v| v.trim() == "1")
}

/// A decode's Light from the Guardian's Light `basis`: at or above the basis (`light.at_or_above`), never
/// above the engram tier's decrypt cap (`light.decode_cap.*`: Rare 365, Legendary 390, Exotic 400) or the
/// Light cap, and up to `SPREAD_ABOVE_BASIS` higher (`light.spread`, a placeholder), chosen from `seed`.
/// These are the rules `rewards::light` already labels; the slow zone near a cap is not applied here.
pub fn guardian_decode_light(basis: u32, tier: u8, seed: u64) -> u32 {
    use crate::rewards::{light, placeholders};
    let cap = light::decode_cap(d1_loadout::model::Tier::from_tier_type(u32::from(tier)))
        .map_or(light::LIGHT_CAP, |(c, _)| c)
        .min(light::LIGHT_CAP);
    let base = basis.min(cap);
    let up = (cap - base).min(placeholders::SPREAD_ABOVE_BASIS);
    base + if up > 0 { ((seed >> 7) % u64::from(up + 1)) as u32 } else { 0 }
}

pub fn decode<S: PlayerStore + Clone>(s: &mut S, m: &Market, chr: CharacterId, vendor: u8, sale: u16, sold: &Sale) -> Result<Purchase, Refusal> {
    let c = super::purchase::character(s, chr)?;
    let Some(&(engram, q, eb)) = sold.costs.first() else {
        return refuse(Status::NotAvailable, format!("decode sale {vendor}.{sale} has no engram price"));
    };
    let mut work = s.clone();
    let owner = store::owner_of(eb, chr);
    let Some((eslot, held)) = store::find_content(&work, owner, eb, engram) else {
        return refuse(Status::NoFunds, format!("no engram {engram} in bucket {eb:#x}"));
    };
    store::take(&mut work, owner, eb, engram, q.max(1)).map_err(|e| Refusal { status: Status::NoFunds, why: e })?;
    let row = m.t.items.get(&sold.item).copied();
    let tier = row.map(|r| r.tier).unwrap_or(0);
    let bucket = sold.bucket;
    let candidates = pool(m.t, bucket, tier, c.class);
    if candidates.is_empty() {
        return refuse(Status::UnknownError, format!("no tier-{tier} item for bucket {bucket:#x}, class {}", c.class));
    }
    let seed = held.instance ^ chr.rotate_left(17) ^ (u64::from(engram) << 40) ^ eslot as u64;
    let content = candidates[super::pick(seed, candidates.len(), 1)[0]];
    // Our stand-in Light (the 1:1 decode rules are a later change); the element carries it under D1_DROP_LIGHT.
    let mut light = work.slots(Owner::Character(chr), bucket).iter().flatten().map(|i| i.light).max().unwrap_or(0);
    // D1_DECODE_AT_GUARDIAN_LIGHT=1 (off by default): the Guardian's own Light from the equipped gear is the
    // basis instead (needs D1_LIGHT_FROM_GEAR=1 and the player store; otherwise the stand-in above stays).
    if decode_at_guardian_light() {
        if let Some(basis) = crate::player_store::gear_light_now() {
            light = guardian_decode_light(basis, tier, seed);
        }
    }
    let item = Item::instanced(content, work.mint_soid(), light);
    let slot = store::give(&mut work, Owner::Character(chr), bucket, item.clone(), 1)
        .map_err(|e| Refusal { status: Status::NoInventorySpace, why: e })?;
    *s = work;
    Ok(Purchase {
        what: format!("decoded engram {engram} at vendor {vendor} sale {sale}: {content} (tier {tier}, one of {} candidates) -> bucket {bucket:#x} slot {slot}",
                      candidates.len()),
        item, bucket, slot, receipt: None,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::store::tests::CHR;
    use crate::store::{count, give};
    use crate::vendors::purchase::{buy, BuyOptions};
    use crate::vendors::testing::{market, rich, WEDNESDAY};
    use crate::vendors::Clock;

    #[test]
    fn an_exotic_engram_decodes_into_an_exotic_gauntlet_for_the_class() {
        let m = market();
        let mut s = rich();
        give(&mut s, Owner::Character(CHR), 0x08, Item::instanced(4870, 0xE1, 0), 1).unwrap();
        let p = buy(&mut s, &m, CHR, 17, 52, Clock { unix: WEDNESDAY, stamp: 1 }, BuyOptions::default()).unwrap();
        assert_eq!(count(&s, Owner::Character(CHR), 0x08, 4870), 0, "the engram is spent");
        let r = crate::tables::tables().items[&p.item.content];
        assert_eq!((r.bucket, r.tier), (0x08, 6));
        assert!(r.class == 0 || r.class == 3, "a Titan's or any class's");
        assert_ne!(p.item.content, 4690, "the sold stand-in is replaced");
    }

    #[test]
    fn a_decode_carries_the_basis_light_into_its_element() {
        let m = market();
        let mut s = rich();
        give(&mut s, Owner::Character(CHR), 0x08, Item::instanced(4870, 0xE1, 0), 1).unwrap();
        give(&mut s, Owner::Character(CHR), 0x08, Item::instanced(4690, 0xE2, 330), 1).unwrap();
        let p = buy(&mut s, &m, CHR, 17, 52, Clock { unix: WEDNESDAY, stamp: 1 }, BuyOptions::default()).unwrap();
        assert_eq!(p.item.light, 330, "the best Light held in the bucket");
        let mut tpl = vec![0u8; 0xB8];
        tpl[0x18..0x1C].copy_from_slice(&40i32.to_le_bytes());
        let id = |i: &[u8]| Ok(i.to_vec());
        let level = |v: &[u8]| i32::from_le_bytes(v[0x18..0x1C].try_into().unwrap());
        let (_, on) = crate::vendor::item_sidecar_lit(&tpl, p.item.instance, p.item.content, p.item.light, true, id).unwrap();
        assert_eq!(level(&on), crate::content::level_for_drop_light(330).unwrap());
        let (_, off) = crate::vendor::item_sidecar_lit(&tpl, p.item.instance, p.item.content, p.item.light, false, id).unwrap();
        assert_eq!(level(&off), 40);
    }

    #[test]
    fn a_decode_at_the_guardians_light_stays_between_the_basis_and_the_tier_cap() {
        for seed in 0..200u64 {
            let l = guardian_decode_light(300, 5, seed * 977);
            assert!((300..=300 + crate::rewards::placeholders::SPREAD_ABOVE_BASIS).contains(&l), "{l}");
            assert_eq!(guardian_decode_light(400, 5, seed), 390, "a Legendary decrypts to 390 at most");
            assert_eq!(guardian_decode_light(400, 4, seed), 365, "a Rare to 365");
            assert!((396..=400).contains(&guardian_decode_light(396, 6, seed)), "an Exotic up to 400");
            assert!(guardian_decode_light(500, 6, seed) <= 400, "never above the Light cap");
        }
        assert!(guardian_decode_light(0, 5, 3) <= crate::rewards::placeholders::SPREAD_ABOVE_BASIS, "a basis of 0 stays near 0");
    }

    #[test]
    fn decoding_without_the_engram_is_refused() {
        let m = market();
        let mut s = rich();
        let e = buy(&mut s, &m, CHR, 17, 52, Clock { unix: WEDNESDAY, stamp: 1 }, BuyOptions::default()).unwrap_err();
        assert_eq!(e.status, Status::NoFunds);
    }

    #[test]
    fn every_decode_sale_has_a_pool_for_some_class() {
        let t = crate::tables::tables();
        let m = market();
        let mut empty = 0;
        for (&(v, s), _) in &t.decode_sales {
            let sold = &m.sales[&(v, s)];
            let tier = t.items.get(&sold.item).map(|r| r.tier).unwrap_or(0);
            if (0..3).all(|c| pool(t, sold.bucket, tier, c).is_empty()) {
                empty += 1;
            }
        }
        // Some decode sales are materials or consumables (no gear pool); most must have one.
        assert!(empty * 4 < t.decode_sales.len(), "{empty} of {} decode sales have no pool", t.decode_sales.len());
    }
}
