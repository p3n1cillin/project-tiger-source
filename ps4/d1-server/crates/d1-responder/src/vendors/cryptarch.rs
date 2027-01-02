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
//! - The outcome pool ([`pool_for_engram`]): a Common, Uncommon or Rare engram gives what the manifest's own item
//!   sources drop at the Guardian's level, a Legendary or Exotic one what the Cryptarch Guide lists. ⚠ STAND-IN:
//!   every item of it is equally likely (a seed from the engram's instance and the character).
//! - ⚠ STAND-IN: the result's Light. Rise of Iron decoded near the Guardian's best Light for the
//!   slot; here it is the best Light held in that bucket (0 where the store does not know Light).
//!   With `D1_DECODE_AT_GUARDIAN_LIGHT`, a Guardian below level 40 gets the Light curve's value for its
//!   level, and from level 40 the basis is the equipped gear's Light.
//! - No room in the bucket: NoInventorySpace (the engram stays).

use super::purchase::Purchase;
use super::{refuse, Market, Refusal, Status};
use crate::rewards::engrams;
use crate::store::{self, CharacterId, Item, Owner, PlayerStore};
use crate::tables::{ItemAction, Tables};
use crate::vendor::Sale;

/// Engram items (manifest itemType 8).
pub(crate) const ITEM_TYPE_ENGRAM: u8 = 8;

/// The candidates an engram of `tier` for `bucket` decodes into, for `class`.
pub fn pool(t: &Tables, bucket: u8, tier: u8, class: u8) -> Vec<u16> {
    let mut v: Vec<u16> = t.items.iter().filter(|(_, r)| {
        r.bucket == bucket && r.tier == tier && (r.class == class || r.class == 3) && r.equippable() && r.instanced()
            && r.item_type != ITEM_TYPE_ENGRAM && r.action != ItemAction::Decrypt
    }).map(|(c, _)| *c).collect();
    v.sort_unstable();
    v
}

/// `D1_ENGRAM_SOURCES`: on with `1` (unset, empty or `0`: off).
pub fn engram_sources_on() -> bool {
    std::env::var("D1_ENGRAM_SOURCES").is_ok_and(|v| v.trim() == "1")
}

/// [`pool`] limited to what the engram could give in the original (`D1_ENGRAM_SOURCES`): the Cryptarch Guide's
/// list for a Legendary or Exotic engram ([`engrams::guide_pool`]); for the others what the game's own item sources
/// drop at the Guardian's `level` ([`engrams::band_pool`]: no vendor's item, no Year 1 item from level 27, no sidearm
/// before it). An engram of no gear slot keeps the plain [`pool`].
pub fn pool_for_engram(t: &Tables, engram: u16, bucket: u8, tier: u8, class: u8, level: u32) -> Vec<u16> {
    let Some(hash) = crate::content::item_hash(engram) else { return pool(t, bucket, tier, class) };
    let Some(slot) = crate::rewards::tables::tables().items.get(&hash).map(|d| d.bucket) else { return pool(t, bucket, tier, class) };
    let (rarity, class_type) = (d1_loadout::model::Tier::from_tier_type(u32::from(tier)), u32::from(class));
    let guide = engrams::guide_pool(hash, rarity, slot, class_type);
    let listed = guide.is_some();
    let items = guide.unwrap_or_else(|| engrams::band_pool(rarity, slot, class_type, level));
    let index = |items: Vec<u32>| -> Vec<u16> { items.into_iter().filter_map(crate::content::item_index).collect() };
    let mut v = index(items);
    // Ours: a list with nothing the Guardian can wear yet gives way to the slot's Year 1 list, where that has something.
    if listed && !v.is_empty() && !v.iter().any(|c| crate::content::level_to_wear(*c) <= level) {
        let old = index(engrams::year_one_pool(rarity, slot, class_type));
        if old.iter().any(|c| crate::content::level_to_wear(*c) <= level) {
            v = old;
        }
    }
    v.sort_unstable();
    v.dedup();
    if v.is_empty() && !listed { pool(t, bucket, tier, class) } else { v }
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

/// `faction_cryptarch`.
const CRYPTARCH: u32 = 529_303_302;

/// The Cryptarch's reputation for a decoded engram of a client tier: Project Golden Age's amounts, stand-ins from its notes.
fn decode_reputation(tier: u8) -> Option<u32> {
    [None, None, Some(5), Some(30), Some(75), Some(250)].get(usize::from(tier)).copied().flatten()
}

/// The Iron Engrams, held and opened: "Contains an Iron Banner armor piece."
const IRON_ENGRAMS: [u32; 5] = [2_357_712_540, 2_357_712_541, 2_642_036_107, 3_199_063_640, 3_199_063_641];
/// Lord Saladin in the Iron Temple.
const IRON_BANNER: u8 = 123;

/// What an Iron Engram holds for `class`. ⚠ OURS: the armour the Iron Banner's own vendor sells; the engram's list is in no data.
fn iron_armour(t: &Tables, class: u8) -> Vec<u16> {
    let sold = crate::investment::packages::sales().iter().filter(|(k, _)| k.0 == IRON_BANNER).map(|(_, s)| s.item);
    let all: std::collections::BTreeSet<u16> = sold.filter(|c| t.items.get(c).is_some_and(|r| r.class == class && r.equippable())).collect();
    all.into_iter().collect()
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
    let mut p = open(&mut work, m, &c, engram, sold.item, sold.bucket, Some((held.instance, eslot as u64)))?;
    // The game builds an item's card anew only for another owner or place (56578 0xA07CB0): in the engram's own place the gear was
    // shown with the engram's text and the Light from before.
    let free = work.slots(owner, eb).iter().enumerate().position(|(i, s)| i != eslot && s.is_none());
    if let (true, Some(free)) = ((p.bucket, p.slot) == (eb, eslot), free) {
        let moved = work.set_slot(owner, eb, eslot, None).and_then(|()| work.set_slot(owner, eb, free, Some(p.item.clone())));
        moved.map_err(|e| Refusal { status: Status::UnknownError, why: e.to_string() })?;
        p.slot = free;
    }
    if let Some(points) = decode_reputation(m.t.items.get(&sold.item).map_or(0, |r| r.tier)) {
        work.add_progression(chr, CRYPTARCH, points);
    }
    *s = work;
    Ok(Purchase { what: format!("decoded at vendor {vendor} sale {sale}: {}", p.what), ..p })
}

/// `pool` without the gear that requires a level above `level`; unchanged when nothing else is in it.
fn wearable(pool: Vec<u16>, level: u32) -> Vec<u16> {
    let items = &crate::rewards::tables::tables().items;
    let requires = |c: &u16| crate::content::item_hash(*c).and_then(|h| items.get(&h)).map_or(0, |r| r.required_level);
    let keep: Vec<u16> = pool.iter().copied().filter(|c| requires(c) <= level).collect();
    if keep.is_empty() { pool } else { keep }
}

/// What opening the sealed `engram` gives: `opened` (the manifest's "decrypt" item) names the tier, and the
/// rolled item goes into `bucket`. `held` is the instance and slot of an engram that was held; None for
/// one a Cryptarch sells, which opens as it is bought.
pub fn open<S: PlayerStore + Clone>(
    work: &mut S, m: &Market, c: &store::Character, engram: u16, opened: u16, bucket: u8, held: Option<(u64, u64)>,
) -> Result<Purchase, Refusal> {
    let chr = c.id;
    let soid = work.mint_soid();
    let (instance, eslot) = held.unwrap_or((soid, 0));
    let tier = m.t.items.get(&opened).map(|r| r.tier).unwrap_or(0);
    let level = crate::player_store::level_now().unwrap_or(c.level);
    let iron = crate::content::item_hash(opened).is_some_and(|h| IRON_ENGRAMS.contains(&h));
    let candidates = if iron {
        iron_armour(m.t, c.class)
    } else if engram_sources_on() { pool_for_engram(m.t, engram, bucket, tier, c.class, level) } else { pool(m.t, bucket, tier, c.class) };
    let candidates = wearable(candidates, level);
    if candidates.is_empty() {
        return refuse(Status::UnknownError, format!("no tier-{tier} item for bucket {bucket:#x}, class {}", c.class));
    }
    let seed = instance ^ chr.rotate_left(17) ^ (u64::from(engram) << 40) ^ eslot;
    let content = candidates[super::pick(seed, candidates.len(), 1)[0]];
    let bucket = if iron { m.t.items[&content].bucket } else { bucket };
    // Our stand-in Light (the 1:1 decode rules are a later change); the element carries it under D1_DROP_LIGHT.
    let mut light = work.slots(Owner::Character(chr), bucket).iter().flatten().map(|i| i.light).max().unwrap_or(0);
    // D1_DECODE_AT_GUARDIAN_LIGHT=1 (off by default): below level 40 the Light is the curve's value for the
    // Guardian's level, whatever it wears (over-levelled gear would raise every later decode, #1679). From
    // level 40 the equipped gear's Light is the basis (needs D1_LIGHT_FROM_GEAR=1 and the player store;
    // otherwise the stand-in above stays).
    if decode_at_guardian_light() {
        if level < 40 {
            light = crate::content::level_primary(level as i32).unwrap_or(light);
        } else if let Some(basis) = crate::player_store::gear_light_now() {
            light = guardian_decode_light(basis, tier, seed);
        }
    }
    if crate::content::drop_light_enabled() {
        let band = || engrams::band_light(crate::content::item_hash(content)?, light, level);
        light = band().filter(|_| engram_sources_on() && level < 40)
            .unwrap_or_else(|| crate::content::band_drop_light(content, light, level, crate::player_store::gear_light_now));
    }
    let item = Item::instanced(content, soid, light);
    let slot = store::give(work, Owner::Character(chr), bucket, item.clone(), 1)
        .map_err(|e| Refusal { status: Status::NoInventorySpace, why: e })?;
    Ok(Purchase {
        what: format!("engram {engram} opened into {content} (tier {tier}, one of {} candidates) -> bucket {bucket:#x} slot {slot}", candidates.len()),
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

    /// The Cryptarch's engrams for Legendary Marks open as they are bought: 4739 itself can never be decrypted.
    #[test]
    fn a_bought_engram_opens_at_once() {
        let m = market();
        let mut s = rich();
        give(&mut s, Owner::Account, 0x23, Item::stack(4548, 0), 200).unwrap();
        let before = count(&s, Owner::Account, 0x23, 4548);
        let p = buy(&mut s, &m, CHR, 17, 46, Clock { unix: WEDNESDAY, stamp: 1 }, BuyOptions { check_stock: false, ..Default::default() }).unwrap();
        assert_eq!(before - count(&s, Owner::Account, 0x23, 4548), 135, "the price is paid");
        let r = crate::tables::tables().items[&p.item.content];
        assert_eq!((r.bucket, r.tier), (0x03, 5), "a Legendary special weapon");
        assert_ne!(r.item_type, 8, "not an engram");
        assert_eq!(count(&s, Owner::Character(CHR), 0x03, 4739), 0);
    }

    #[test]
    fn an_iron_engram_holds_the_iron_banners_armour() {
        let m = market();
        let mut s = crate::store::tests::memory();
        give(&mut s, Owner::Character(CHR), 0x01, Item::stack(6470, 1), 0).unwrap();
        let options = BuyOptions { check_stock: false, ..Default::default() };
        let p = buy(&mut s, &m, CHR, 17, 51, Clock { unix: WEDNESDAY, stamp: 1 }, options).unwrap();
        assert!(iron_armour(m.t, 0).contains(&p.item.content), "{}", p.what);
        assert_eq!((p.bucket, count(&s, Owner::Character(CHR), 0x01, 6470)), (m.t.items[&p.item.content].bucket, 0));
        for class in 0..3 {
            let slots: std::collections::BTreeSet<u8> = iron_armour(m.t, class).iter().map(|c| m.t.items[c].bucket).collect();
            assert_eq!(slots.len(), 5, "class {class}: {slots:?}");
        }
    }

    /// #1513: no vendor sells an engram that can then not be decrypted: it opens as it is bought, or a Cryptarch takes it.
    #[test]
    fn every_engram_a_vendor_sells_can_be_opened() {
        use crate::store::owner_of;
        let m = market();
        let engram = |c: u16| m.t.items.get(&c).is_some_and(|r| r.item_type == ITEM_TYPE_ENGRAM);
        let (mut opened, mut sealed) = (0, 0);
        for (&(vendor, sale), sold) in m.sales.iter().filter(|(_, s)| engram(s.item) && !s.costs.iter().any(|c| engram(c.0))) {
            if m.vendor(vendor).is_some_and(|v| v.inhibit_buying) {
                continue; // a package's contents, not a sale
            }
            let mut s = crate::store::tests::memory();
            for &(cost, n, bucket) in sold.costs.iter().filter(|c| c.1 > 0) {
                give(&mut s, owner_of(bucket, CHR), bucket, Item::stack(cost, n), 0).unwrap();
            }
            let options = BuyOptions { check_stock: false, ..Default::default() };
            let p = buy(&mut s, &m, CHR, vendor, sale, Clock { unix: WEDNESDAY, stamp: 1 }, options).unwrap_or_else(|e| panic!("sale {vendor}.{sale}: {}", e.why));
            if engram(p.item.content) {
                assert!(m.t.sealed_engrams.values().any(|c| *c == p.item.content), "sale {vendor}.{sale}: engram {} opens nowhere", p.item.content);
                sealed += 1;
            } else {
                assert_eq!(p.bucket, sold.bucket, "sale {vendor}.{sale}");
                opened += 1;
            }
        }
        assert!(opened > 24 && sealed > 0, "{opened} opened (three Cryptarchs' eight for Legendary Marks among them), {sealed} sealed (Xûr's)");
    }

    #[test]
    fn a_decode_carries_the_basis_light_into_its_element() {
        let _env = crate::ENV_LOCK.lock().unwrap_or_else(|e| e.into_inner());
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
    fn a_decoded_item_does_not_take_the_engrams_place() {
        let m = market();
        let (engram, bucket, sale) = m.sales.iter().filter(|(k, _)| k.0 == 17 && m.t.decode_sales.contains_key(k))
            .filter_map(|(k, s)| s.costs.first().filter(|c| c.2 == s.bucket).map(|c| (c.0, c.2, k.1))).min().unwrap();
        let owner = store::owner_of(bucket, CHR);
        let clock = Clock { unix: WEDNESDAY, stamp: 1 };
        for full in [false, true] {
            let mut s = rich();
            let places = s.slots(owner, bucket).len();
            for i in 0..places {
                s.set_slot(owner, bucket, i, (i == 0 || full).then(|| Item::instanced(if i == 0 { engram } else { 1 }, 0x77 + i as u64, 0))).unwrap();
            }
            let p = buy(&mut s, &m, CHR, 17, sale, clock, BuyOptions::default()).unwrap();
            assert_eq!(p.slot, usize::from(!full), "its own only when there is no other");
            assert_eq!(s.slots(owner, bucket)[p.slot], Some(p.item));
            assert_eq!(s.slots(owner, bucket)[0].is_some(), full);
        }
    }

    #[test]
    fn decoding_without_the_engram_is_refused() {
        let m = market();
        let mut s = rich();
        let e = buy(&mut s, &m, CHR, 17, 52, Clock { unix: WEDNESDAY, stamp: 1 }, BuyOptions::default()).unwrap_err();
        assert_eq!(e.status, Status::NoFunds);
    }

    /// #1395: a low-level Guardian's green engram opens into gear it can equip.
    #[test]
    fn an_engram_opens_into_gear_the_guardian_can_equip() {
        let requires = |c: &u16| crate::rewards::tables::tables().items[&crate::content::item_hash(*c).unwrap()].required_level;
        let all = pool(crate::tables::tables(), 2, 3, 0);
        let low = wearable(all.clone(), 2);
        assert!(!low.is_empty() && low.len() < all.len() && low.iter().all(|c| requires(c) <= 2));
        assert_eq!(wearable(all.clone(), 40), all, "level 40: every one");
        let high: Vec<u16> = all.into_iter().filter(|c| requires(c) > 2).collect();
        assert_eq!(wearable(high.clone(), 2), high, "nothing to equip: the pool as it was");
    }

    /// #1679: below level 40 a decode follows the Guardian's level, not the Light of the gear it wears. The
    /// worn gear needs the executable's codec; without `D1_EBOOT` the 215 is only held in the bucket.
    #[test]
    fn a_decode_below_level_40_follows_the_guardians_level_not_the_worn_light() {
        use crate::player_store::{Sources, Store, Summary, TEST_STORE};
        const HELMET: u8 = 0x07;
        let _env = crate::ENV_LOCK.lock().unwrap_or_else(|e| e.into_inner());
        let knobs = ["D1_DECODE_AT_GUARDIAN_LIGHT", "D1_DROP_LIGHT", "D1_LIGHT_FROM_GEAR"];
        let saved = knobs.map(std::env::var_os);
        knobs.iter().for_each(|k| std::env::set_var(k, "1"));

        let id = crate::player_store::Identity { account: 1, character: 2, profile: 3 };
        let mut worn = Store::in_memory(id, &Sources::default());
        let gear = std::env::var_os("D1_EBOOT").is_some_and(|p| std::path::Path::new(&p).exists());
        if gear {
            // One element of Light 215 in every slot that weighs into the gear Light.
            let soid = 0xD100_0000_0000_0215u64;
            let mut element = vec![0u8; 0xB8];
            // No whole level is 215 on the Light curve: take a level and curve offset that are.
            let curve = &crate::content::stat_curves()[0];
            let mut pairs = (0..=60i32).flat_map(|l| (0..=60i16).map(move |o| (l, o)));
            let (level, offset) = pairs.find(|&(l, o)| curve.primary(l, o) == Some(215)).unwrap();
            element[0x18..0x1C].copy_from_slice(&level.to_le_bytes());
            element[0x20..0x22].copy_from_slice(&offset.to_le_bytes());
            worn.put_item(soid, &d1_rsat::encode(0x8080_1732, &element).unwrap().payload);
            let mut profile = vec![0u8; crate::progression::layout::EQUIPPED + 8 * 256];
            for [key, _] in &crate::content::stat_curves()[0].slot_weights {
                let at = crate::progression::layout::EQUIPPED + 8 * usize::from(key >> 8);
                profile[at..at + 8].copy_from_slice(&soid.to_le_bytes());
            }
            worn.chr_mut().profile_object = Some(profile);
        } else {
            eprintln!("SKIP (worn gear only): set D1_EBOOT to the owned build 56578 executable");
        }
        let worn: &'static _ = Box::leak(Box::new(std::sync::Mutex::new(worn)));
        TEST_STORE.with(|t| t.set(Some(worn)));

        let m = market();
        let mut base = rich();
        let c = super::super::purchase::character(&base, CHR).unwrap();
        let items = &crate::rewards::tables::tables().items;
        let def = |content: u16| &items[&crate::content::item_hash(content).unwrap()];
        for tier in [3u8, 4] {
            let opened = pool(m.t, HELMET, tier, c.class)[0];
            give(&mut base, Owner::Character(CHR), HELMET, Item::instanced(opened, 0xE200 + u64::from(tier), 215), 1).unwrap();
        }
        for level in [9u32, 40] {
            worn.lock().unwrap().chr_mut().summary = Some(Summary { level, ..Default::default() });
            assert_eq!(crate::player_store::gear_light_now(), gear.then_some(215));
            let curve = crate::content::level_primary(level as i32).unwrap();
            for tier in [3u8, 4] {
                let opened = pool(m.t, HELMET, tier, c.class)[0];
                let candidates = pool(m.t, HELMET, tier, c.class);
                for instance in 0..200u64 {
                    let p = open(&mut base.clone(), &m, &c, 0, opened, HELMET, Some((instance, 0))).unwrap();
                    let d = def(p.item.content);
                    if level < 40 {
                        assert!(d.required_level <= level, "{} needs level {}", p.item.content, d.required_level);
                        // The curve's value for the level, held to the item's own band where it has one.
                        let want = if d.primary_max > 0 { curve.clamp(d.primary_min.min(d.primary_max), d.primary_max) } else { curve };
                        assert_eq!(p.item.light, want, "item {}", p.item.content);
                    } else {
                        // Level 40: the whole pool and the worn (else held) Light, as before.
                        let seed = instance ^ CHR.rotate_left(17);
                        assert_eq!(p.item.content, candidates[super::super::pick(seed, candidates.len(), 1)[0]]);
                        let light = if gear { guardian_decode_light(215, tier, seed) } else { 215 };
                        assert_eq!(p.item.light, if d.primary_max > 0 { light.clamp(d.primary_min, d.primary_max) } else { light });
                    }
                }
            }
        }

        TEST_STORE.with(|t| t.set(None));
        for (k, v) in knobs.iter().zip(saved) {
            match v {
                Some(v) => std::env::set_var(k, v),
                None => std::env::remove_var(k),
            }
        }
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

    /// Legacy and Sublime engrams (their content indexes, from the manifest) open their own boxes, and an Exotic
    /// class item engram nothing (a tester decoded the Mark of Oblivion, 20 December).
    #[test]
    fn named_engrams_open_their_own_pools_and_exotic_class_items_never_come() {
        let t = crate::tables::tables();
        let pools = &crate::rewards::tables::tables().engram_pools;
        let mut named = 0;
        for p in pools.iter().filter(|p| !p.engrams.is_empty()) {
            for engram in p.engrams.iter().filter_map(|h| crate::content::item_index(*h)) {
                let r = &t.items[&engram];
                for class in 0..3 {
                    for c in pool_for_engram(t, engram, r.bucket, r.tier, class, 40) {
                        assert!(p.items.contains(&crate::content::item_hash(c).unwrap()), "{} gave {c}", p.slug);
                        named += 1;
                    }
                }
            }
        }
        assert!(named > 0);
        let marks = d1_loadout::model::Slot::ClassItem.bucket_hash();
        let exotic = crate::rewards::tables::tables().items.values().filter(|d| d.is_engram() && d.bucket == marks && d.tier == d1_loadout::model::Tier::Exotic);
        for e in exotic.filter_map(|d| crate::content::item_index(d.hash)) {
            assert!((0..3).all(|c| pool_for_engram(t, e, t.items[&e].bucket, 6, c, 40).is_empty()));
        }
    }

    /// A Legendary primary-weapon engram (manifest hash 197430987, from the manifest, a test target).
    #[test]
    fn a_legendary_primary_engram_decodes_only_into_the_guides_pool_with_a_grid() {
        use crate::rewards::item_instance::{fill_absent_grid, ExportedIndex, ELEMENT_BYTES};
        let t = crate::tables::tables();
        let engram = crate::content::item_index(197430987).expect("the engram is in the item table");
        let guide = &crate::rewards::tables::tables().engram_pools.iter().find(|p| p.slug == "legendary-primary-engram").expect("its pool").items;
        let crota = crate::content::item_index(437329200);
        for class in 0..3 {
            let old = pool(t, 2, 5, class);
            let new = pool_for_engram(t, engram, 2, 5, class, 40);
            assert!(!new.is_empty() && new.len() < old.len(), "class {class}: {} of {}", new.len(), old.len());
            assert!(crota.is_none_or(|c| !new.contains(&c)), "Word of Crota is not an engram drop");
            for c in &new {
                assert!(crate::content::item_hash(*c).is_some_and(|h| guide.contains(&h)), "{c} is not in the guide's pool");
                let mut e = vec![0u8; ELEMENT_BYTES];
                e[0x24..0x26].copy_from_slice(&c.to_le_bytes());
                e[0x44..0x46].copy_from_slice(&0xFFFFu16.to_le_bytes());
                e[0x58..0x5A].copy_from_slice(&0xFFFFu16.to_le_bytes());
                assert!(fill_absent_grid(&mut e, &ExportedIndex).unwrap().is_some(), "{c} has no talent grid to give");
            }
        }
        // Knob off: the stand-in pool is the old one, raid weapons included.
        assert!(crota.is_some_and(|c| pool(t, 2, 5, 0).contains(&c) || pool(t, 2, 5, 1).contains(&c) || pool(t, 2, 5, 2).contains(&c)));
    }

    /// #2063, #2159, #1679: what a Common, Uncommon or Rare engram gives a Guardian of each level, by the game's own item sources.
    #[test]
    fn an_engram_opens_into_the_gear_of_the_guardians_level() {
        use crate::rewards::tables::{tables, ItemDef};
        use d1_loadout::model::{Slot, Tier};
        const TAKEN_KING: u32 = 2_659_839_637; // the source every item since Year 2 names
        // Sidearms have no type of their own in the tables: two Rare ones and the Vanguard Quartermaster's Uncommon one.
        let sidearms = [2_080_150_147u32, 3_098_274_658, 3_952_413_339];
        let t = crate::tables::tables();
        let slots = [Slot::Primary, Slot::Special, Slot::Heavy, Slot::Head, Slot::Arms, Slot::Chest, Slot::Legs, Slot::ClassItem];
        let mut seen = std::collections::BTreeSet::new();
        for (tier, levels) in [(Tier::Common, 2..=15u32), (Tier::Uncommon, 4..=39), (Tier::Rare, 11..=40)] {
            for slot in slots {
                let engram = crate::rewards::engrams::engram_for(tier, slot.bucket_hash()).and_then(crate::content::item_index);
                for (level, class) in levels.clone().flat_map(|l| (0..3u8).map(move |c| (l, c))) {
                    let hashes = match engram {
                        Some(e) => pool_for_engram(t, e, t.items[&e].bucket, tier as u8, class, level).iter().map(|c| crate::content::item_hash(*c).unwrap()).collect(),
                        None => engrams::band_pool(tier, slot.bucket_hash(), class.into(), level),
                    };
                    let what = format!("{tier:?} {slot:?} class {class} level {level}");
                    assert!(!hashes.is_empty(), "{what}");
                    for h in hashes {
                        let d: &ItemDef = &tables().items[&h];
                        assert!(d.tier == tier && d.bucket == slot.bucket_hash() && d.fits_class(class.into()), "{what}: {h}");
                        // A class item states no level in some rows, and no Uncommon weapon has a row below 4: those are the lowest.
                        assert!(tables().drop_bands[&h].iter().any(|b| b.required_level <= level), "{what}: {h} drops later");
                        if tier == Tier::Rare && level >= 27 {
                            assert!(t.sources[&crate::content::item_index(h).unwrap()].contains(&TAKEN_KING), "{what}: {h} is a Year 1 item");
                        }
                        if sidearms.contains(&h) {
                            assert!(tier == Tier::Rare && level >= 27, "{what}: sidearm {h}");
                            seen.insert(h);
                        }
                        // #1679: the Light follows the level: what a Rare drops with from each band's level on.
                        let light = engrams::band_light(h, crate::content::level_primary(level as i32).unwrap(), level);
                        if let (Tier::Rare, Some(light)) = (tier, light) {
                            let least = [(11, 80), (16, 105), (20, 125), (27, 160), (36, 210)].iter().rev().find(|b| b.0 <= level).unwrap().1;
                            assert!((least..=d.primary_max).contains(&light), "{what}: {h} at {light}");
                        }
                    }
                }
            }
        }
        assert_eq!(seen.into_iter().collect::<Vec<_>>(), sidearms[..2], "Rare sidearms from level 27, the vendor's Uncommon one never");
    }

    /// #2159: no decode is above the item's own highest Attack or Defense, whatever Light the Guardian has.
    #[test]
    fn a_decode_is_never_above_the_items_own_maximum() {
        for d in crate::rewards::tables::tables().items.values().filter(|d| d.is_gear() && d.primary_max > 0) {
            let Some(c) = crate::content::item_index(d.hash) else { continue };
            for level in [30, 40] {
                assert!(crate::content::band_drop_light(c, 390, level, || None) <= d.primary_max.max(d.primary_min), "{} at level {level}", d.hash);
            }
        }
    }

    #[test]
    fn a_legendary_engram_opens_into_what_a_level_20_guardian_can_wear() {
        let t = crate::tables::tables();
        let mut old = 0;
        for (engram, r) in t.items.iter().filter(|(_, r)| r.item_type == ITEM_TYPE_ENGRAM && r.tier == 5) {
            for class in 0..3 {
                let now = pool_for_engram(t, *engram, r.bucket, 5, class, 20);
                let later = pool_for_engram(t, *engram, r.bucket, 5, class, 40);
                let worn = |v: &[u16], l: u32| v.iter().any(|c| crate::content::level_to_wear(*c) <= l);
                if worn(&later, 40) && !worn(&later, 20) && now != later {
                    assert!(worn(&now, 20), "engram {engram}, class {class}");
                    old += 1;
                }
            }
        }
        assert!(old >= 8 * 3, "{old}: at least the eight gear slots, each class");
    }

    #[test]
    fn no_rare_or_legendary_engram_gives_word_of_crota() {
        let t = crate::tables::tables();
        let crota = crate::content::item_index(437329200).expect("Word of Crota is in the item table");
        let mut checked = 0;
        // Every decode sale of a Rare or Legendary engram, as decode() pools it (the sale's bucket and tier).
        for r in t.engrams.values().filter(|r| r.tier == 4 || r.tier == 5) {
            let Some(bucket) = r.bucket else { continue };
            for class in 0..3 {
                let p = pool_for_engram(t, r.engram, bucket, r.tier, class, 40);
                assert!(!p.contains(&crota), "engram {} class {class}", r.engram);
                checked += usize::from(!p.is_empty());
            }
        }
        assert!(checked > 0);
    }
}
