// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//! 904 `vendor_interact`: claim a rank-up or faction package at its vendor, and the vendors' other "Rewards" sales.
//!
//! **The request** (`0x808019EE`): `{vendor, a, b, sale}`. The item request handler (`0xA29D30`,
//! action 10) fills them from its `+0x60` (the vendor row), `+0x70`, `+0x72` and `+0x54` (the sale
//! index, as for a 901). The live Tower capture (#328) sent `{13, 5, 0, 114}` (Dead Orbit's
//! package), `{11, 19, 0, 211}` (the Warlock Vanguard's rank-up package), `{25, 2, 0, 242}` (a
//! relic of the Sleeper Simulant's quest, at the Gunsmith) and `{22, 20, 0, -1}` (a Shipwright freebie). `a` is the
//! interaction and `b` the reply picked in it: a quest offer has two, and a decline sent 1 (#1392).
//!
//! **The sale** is the vendor's own (`vendor-sales.tsv`): Dead Orbit's 114 and the Warlock
//! Vanguard's 211 are their faction's **Package** item (client bucket `0x13`, free; in the
//! manifest a "Rewards" category hidden from purchase, `tooltipStyle` package), the Gunsmith's 242
//! a "Turn in" reward (bucket `0x12`).
//!
//! **A package** opens straight into the inventory, never the Postmaster (#328):
//! - eligibility: the vendor's progression rank, as the player store keeps it
//!   (`PlayerStore::reputation`), less the packages of that progression already claimed
//!   (`investment.packages.<progression>`): one package a rank;
//! - a faction offers up to four (its Package, Armor, Chroma and Weapons), and each package item names the vendor that lists
//!   what it holds (`packages.tsv`);
//! - contents ([`package_contents`]): **500 Glimmer** (both live packages; `package.glimmer`
//!   stand-in), **one item** of that list's "Guaranteed Item", of those its conditions give the character's class
//!   ([`in_stock`]), seeded by character, progression and rank
//!   (`package.pick`, stand-in: the live servers rolled it), by chance up to two of its "Possible Items" that the account
//!   does not have (`package.possible`), and **4 Motes of Light and 4 Strange Coins** (`package.motes`, `package.coins`):
//!   a player's video of April 2017 opens twenty packages, of the Vanguard, the Crucible and New Monarchy among others, and a
//!   tester reads both in each; the guides of 2015 to 2017 say four of each, since update 2.0.1. The Dead Orbit package of the
//!   capture has the Motes and "+4 of material slot 6", most likely the Coins; its notes name neither for the Vanguard's;
//! - the push, as live: account (Glimmer), profile (Motes, the item's slot), the new item.
//!
//! - the offer: the client shows a package's interaction only while its vendor's flag is on ([`OFFERS`]).
//!
//! The **Gunsmith's package** names no contents: one of his "Armsday Delivery" weapons
//! (a community guide's list, by way of Project Golden Age).
//!
//! **Any other Rewards sale** (the Gunsmith's relics) gives its item into its bucket. ⚠ What the live push deleted
//! with it is open, so nothing is taken.
//! **An allegiance** (the factions' badges) is a hidden sale with a price, sold in the vendor's conversation: see [`pledge`].
//! **`sale = -1`** (the Shipwright's freebie): which item it gives is open; refused.

use serde_json::json;

use super::snapshot::{Snapshot, Touch};
use super::{Refusal, Status};
use crate::rewards::currencies::{GLIMMER, MOTE_OF_LIGHT, STRANGE_COIN};

/// Stand-ins, labelled (see the module note).
pub const PACKAGE_GLIMMER: u32 = 500;
pub const PACKAGE_MOTES: u32 = 4;
pub const PACKAGE_COINS: u32 = 4;
/// `package.possible`: at most so many of a package's "Possible Items", and the chance in 1000 of each. Both are Project Golden
/// Age's: the items' texts only say "up to 2" of Eververse's boxes, and the chance is its estimate.
pub const PACKAGE_POSSIBLE: u32 = 2;
pub const PACKAGE_POSSIBLE_PER_MILLE: u32 = 250;
/// The package token's client bucket: reward pseudo-items, granted and never kept.
const TEMPORARY: u8 = 0x13;
/// The bucket of a "Turn in" reward.
const TURN_IN: u8 = 0x12;
const QUEST_ITEMS: u8 = 0x0f;
#[cfg(test)]
pub(crate) const GEAR_BUCKETS: [u8; 8] = [0x02, 0x03, 0x04, 0x07, 0x08, 0x09, 0x0a, 0x0b];

pub(crate) fn sales() -> &'static std::collections::HashMap<(u8, u16), crate::vendor::Sale> {
    static S: std::sync::OnceLock<std::collections::HashMap<(u8, u16), crate::vendor::Sale>> = std::sync::OnceLock::new();
    S.get_or_init(|| crate::vendor::parse_sales(include_str!("../../../../../fixtures/56578/vendor/vendor-sales.tsv")))
}

/// The vendor's quest offers (`vendor-quests.tsv`): `(vendor, interaction)` -> questline item hash.
fn offers() -> &'static std::collections::HashMap<(u8, i16), u32> {
    static S: std::sync::OnceLock<std::collections::HashMap<(u8, i16), u32>> = std::sync::OnceLock::new();
    S.get_or_init(|| {
        include_str!("../../../../../fixtures/56578/vendor/vendor-quests.tsv").lines()
            .filter(|l| !l.starts_with('#') && !l.starts_with("vendor"))
            .filter_map(|l| {
                let mut f = l.split('\t');
                let (v, a, h) = (f.next()?.parse().ok()?, f.next()?.parse().ok()?, f.next()?);
                Some(((v, a), u32::from_str_radix(h.trim_start_matches("0x"), 16).ok()?))
            })
            .collect()
    })
}

/// Whether a character of `class` may take the sale (a package has no class of its own, nor has any other item of its bucket:
/// the item table doesn't know the one a quest's hand-in of materials names).
pub(super) fn sale_fits(vendor: u8, sale: u16, class: u32) -> bool {
    sales().get(&(vendor, sale)).is_some_and(|r| r.bucket == TEMPORARY || !r.instanced || class_fits(r.item, class))
}

/// What a quest's hand-in costs with the sale it names, `(content, amount)`.
pub(super) fn sale_costs(vendor: u8, sale: i32) -> Vec<(u16, u32)> {
    u16::try_from(sale).ok().and_then(|n| sales().get(&(vendor, n)))
        .map(|r| r.costs.iter().filter(|c| c.2 != QUEST_ITEMS).map(|c| (c.0, c.1)).collect()).unwrap_or_default()
}

/// The three packages of the starter quest: Titan's Field Issue, Hunter's Cache, Warlock's Initiation.
const STARTER_PACKAGES: [u16; 3] = [3437, 3438, 3439];

/// For [`at_level`]: no vendor's sale, so no level on a screen.
pub(super) const NO_SALE: i32 = -1;

/// The item template at the level the sale shows (`D1_DROP_LIGHT`), as a purchase sets it. A sale with level 0 shows the item's
/// own (56578 `0x2706d0`): its least Light, as with a purchase. [`NO_SALE`], or an item with no Light of its own: the template's.
/// shortcut: the item's own level (definition `+0x30` -> `+0`) is in no table of ours, and the least Light is the same only where
/// an item has one value; export it with the curve offset when a wide-banded item is seen to differ.
pub(super) fn at_level(template: &[u8], content: u16, level: i32) -> Vec<u8> {
    use super::snapshot::element as el;
    let mut e = template.to_vec();
    let at = match level {
        1.. => Some((level, crate::content::curve_offset(content))),
        0 => crate::content::level_for_drop_light(crate::content::least_light(content)).map(|l| (l, 0)),
        _ => None,
    };
    if let Some((level, offset)) = at.filter(|_| e.len() == el::BYTES && crate::content::drop_light_enabled()) {
        el::set_i32(&mut e, el::LEVEL, level);
        e[el::CURVE_OFFSET..el::CURVE_OFFSET + 2].copy_from_slice(&offset.to_le_bytes());
    }
    e
}

/// What a quest's sale puts in the bag, `(content, amount, level shown)`: its item, or what is in the package.
/// shortcut: a package's contents are in no game file. The starter's "set of plate, and a stash of Glimmer"
/// is the cheapest of each armour piece the same vendor sells the class; any other package gives nothing.
fn quest_gifts(vendor: u8, sale: u16, class: u32) -> Vec<(u16, u32, i32)> {
    let Some(row) = sales().get(&(vendor, sale)) else { return Vec::new() };
    if row.bucket != TEMPORARY {
        return vec![(row.item, u32::from(!row.instanced), row.item_level)];
    }
    if !STARTER_PACKAGES.contains(&row.item) {
        return Vec::new();
    }
    let piece = |bucket: u8| {
        sales().iter().filter(|(k, r)| k.0 == vendor && r.bucket == bucket && r.instanced && class_fits(r.item, class))
            .min_by_key(|(k, r)| (r.costs.first().map_or(u32::MAX, |c| c.1), k.1)).map(|(_, r)| (r.item, 0, r.item_level))
    };
    (0x07..=0x0a).filter_map(piece).chain(crate::content::item_index(GLIMMER).map(|g| (g, PACKAGE_GLIMMER, 0))).collect()
}

/// Whether a vendor gives `line`.
pub(super) fn offered(line: u32) -> bool {
    offers().values().any(|l| *l == line)
}

/// Accepting a quest in a vendor's conversation: the questline's first step, once.
fn accept_quest(s: &mut Snapshot, vendor: u8, a: i16, line: u32, template: &[u8]) -> Result<String, Refusal> {
    use super::starter_quest as q;
    if let Some((instance, step)) = q::held_line(s, line) {
        return Ok(format!("vendor {vendor} interaction {a}: questline {line:#x} already held (step {step}, {instance:#x}); nothing given"));
    }
    if q::is_done(s, line) {
        return Ok(format!("vendor {vendor} interaction {a}: questline {line:#x} is finished; nothing given"));
    }
    let from = q::dropped_at(s, line);
    let step = if q::values_enabled() { q::next_open(s, line, from) } else { from };
    let content = match q::line_step(line, step) {
        Ok(c) => c,
        Err(e) => return Ok(format!("vendor {vendor} interaction {a}: questline {line:#x} not given: {e}")),
    };
    let soid = q::new_step(s, content, template).map_err(|e| Refusal::new(Status::NoRoom, e))?;
    // The line's value goes along: by it the next vendor offers the step's turn-in.
    let mut notes = vec![format!("vendor {vendor} interaction {a}: questline {line:#x} step {step} ({content}) given as {soid:#x}")];
    q::settle(s, template, &mut notes);
    super::bounties::live_order(&mut s.log);
    Ok(notes.join("; "))
}

/// What a package gives: `(content, amount)` stacks, the guaranteed item, and the possible ones that came.
#[derive(Debug, Clone, PartialEq, Eq, Default)]
pub struct Contents {
    pub stacks: Vec<(u16, u32)>,
    pub items: Vec<Prize>,
    pub extras: Vec<Prize>,
    pub rules: Vec<&'static str>,
}

fn class_fits(content: u16, class: u32) -> bool {
    super::talents::item_def(content).is_some_and(|d| d.class_type == 3 || d.class_type == class)
}

/// The contents of `vendor`'s package `token` for a character of `class` at `rank`. `owned`: what the account has or had.
pub fn package_contents(vendor: u8, token: u16, rank: u32, character: u64, class: u32, owned: &dyn Fn(u16) -> bool) -> Contents {
    let t = crate::tables::tables();
    let mut c = Contents::default();
    let Some(v) = t.vendors.get(&vendor) else { return c };
    for (hash, n, rule) in [(GLIMMER, PACKAGE_GLIMMER, "package.glimmer"), (STRANGE_COIN, PACKAGE_COINS, "package.coins"), (MOTE_OF_LIGHT, PACKAGE_MOTES, "package.motes")] {
        if let Some(item) = crate::content::item_index(hash) {
            c.stacks.push((item, n));
            c.rules.push(rule);
        }
    }
    let list = t.packages.get(&token).and_then(|p| t.vendors.get(&p.0));
    let gunsmith = list.is_none() && crate::vendors::Market::new(t, sales()).kind(vendor) == crate::vendors::Kind::Gunsmith;
    let seed = character ^ (u64::from(v.progression) << 20) ^ u64::from(rank);
    let titled = |title: &str| -> Vec<(u16, Prize)> {
        let Some(l) = list else { return Vec::new() };
        (0..l.sales).filter(|n| t.category_title(l.index, *n).starts_with(title)).filter_map(|n| Some((n, prize(l.index, n, class)?))).collect()
    };
    let mut pool: Vec<Prize> = titled("Guaranteed").into_iter().map(|p| p.1).collect();
    if gunsmith {
        pool = sales().iter().filter(|((sv, n), s)| *sv == vendor && s.instanced && t.category_title(vendor, *n) == crate::vendors::armsday::ARMSDAY_DELIVERY)
            .map(|(_, s)| (s.item, 1, true, s.item_level)).collect();
        pool.sort();
        pool.dedup_by_key(|i| i.0);
    }
    if !pool.is_empty() {
        c.items.push(pool[crate::vendors::pick(seed, pool.len(), 1)[0]]);
        c.rules.push("package.pick");
    }
    // A condition of a possible item is "not owned yet".
    let asks = |n: u16| list.is_some_and(|l| !crate::vendors::conditions::of(l.index, n).is_empty());
    let mut possible: Vec<Prize> = titled("Possible").into_iter().filter(|(n, p)| !asks(*n) || !owned(p.0)).map(|p| p.1).collect();
    let mut rng = crate::rewards::Rng::new(!seed);
    for _ in 0..PACKAGE_POSSIBLE {
        if rng.chance(PACKAGE_POSSIBLE_PER_MILLE) && !possible.is_empty() {
            c.extras.push(possible.swap_remove(rng.range(0, possible.len() as u32 - 1) as usize));
            c.rules.push("package.possible");
        }
    }
    c
}

/// Whether `content` is a package opened from the inventory (a "Mystery Bag", or a weapon and ornament bundle).
pub fn is_bag(content: u16) -> bool {
    let t = crate::tables::tables();
    t.bundles.contains_key(&content) || t.packages.get(&content).is_some_and(|p| p.1)
}

/// One thing a package can give: `(content, quantity, instanced, level shown)`.
type Prize = (u16, u32, bool, i32);

/// Whether the contents vendor `vendor` has its sale `n` for a character of `class`, by the sale's own conditions
/// (`vendor/package-stock.tsv`): of a faction's two sets of armour and weapons the Rise of Iron one, not the Taken King's.
/// Every Guardian here has both releases; any other flag (an event's, a book's second copy) is taken as not set.
fn in_stock(vendor: u8, n: u16, class: u32) -> bool {
    type Stock = std::collections::HashMap<(u8, u16), crate::director::Rule>;
    static S: std::sync::OnceLock<Stock> = std::sync::OnceLock::new();
    const RELEASED: [u16; 2] = [5998, 6029];
    /// Titan, Hunter, Warlock.
    const CLASSES: [u16; 3] = [2509, 2487, 2516];
    let stock = S.get_or_init(|| crate::vendors::conditions::parse(include_str!("../../../../../fixtures/56578/vendor/package-stock.tsv")));
    let flag = |f: u16| if RELEASED.contains(&f) || CLASSES.get(class as usize) == Some(&f) { 2 } else { 0 };
    stock.get(&(vendor, n)).is_none_or(|rule| rule.iter().all(|e| crate::director::eval(e, &flag, &|_| 0) == Some(true)))
}

/// The sale `n` of `vendor` as a prize, if a character of `class` can use it.
fn prize(vendor: u8, n: u16, class: u32) -> Option<Prize> {
    let t = crate::tables::tables();
    let s = sales().get(&(vendor, n))?;
    let fits = in_stock(vendor, n, class) && t.items.get(&s.item).is_none_or(|i| i.class == 3 || u32::from(i.class) == class);
    fits.then(|| (s.item, t.rules.get(&(vendor, n)).map_or(1, |r| r.quantity), s.instanced, s.item_level))
}

/// What opening the bag `content` gives, from its preview vendor's categories: everything under a
/// "Guaranteed ... (All)" title, and one pick from each other "Guaranteed" list (a "continued" one is the
/// rest of the first list): a Treasure of Ages has two such lists, so it gives two items. A vendor
/// with neither "Guaranteed" nor "Possible" titles (the emote bags) is one list. A sale that is a group ("Armor of Ages") is picked, then one of its own.
/// A weapon and ornament bundle gives both of its items (`bundles.tsv`).
/// "Possible" extras are not given: their odds are unknown. Picks are uniform and seeded
/// (`package.pick`, stand-in: the live servers rolled it). Empty: nothing is guaranteed.
fn bag_contents(content: u16, class: u32, seed: u64) -> Vec<Prize> {
    let t = crate::tables::tables();
    if let Some(&(weapon, ornament)) = t.bundles.get(&content) {
        return vec![(weapon, 1, true, 0), (ornament, 1, false, 0)];
    }
    let Some(&(v, true)) = t.packages.get(&content) else { return Vec::new() };
    let listed: Vec<(u16, &str)> = (0..t.vendors.get(&v).map_or(0, |v| v.sales)).map(|n| (n, t.category_title(v, n))).collect();
    let guaranteed = listed.iter().any(|(_, c)| c.starts_with("Guaranteed"));
    if !guaranteed && listed.iter().any(|(_, c)| c.starts_with("Possible")) {
        return Vec::new();
    }
    let mut out = Vec::new();
    // One entry a list, each its choices; the list of a sale's category.
    let mut lists: Vec<Vec<Vec<Prize>>> = Vec::new();
    let mut list_of = std::collections::HashMap::new();
    for &(n, title) in &listed {
        if guaranteed && !title.starts_with("Guaranteed") {
            continue;
        }
        if title.contains("(All)") {
            out.extend(prize(v, n, class));
            continue;
        }
        // A box of the Rise of Iron book: "three pieces [...] (one per class)".
        if title == "Guaranteed Items (3)" {
            out.extend((0..3).find_map(|class| prize(v, n, class)));
            continue;
        }
        let group = sales().get(&(v, n)).and_then(|s| t.packages.get(&s.item));
        let of_this: Vec<Prize> = match group {
            Some(&(g, false)) => (0..t.vendors.get(&g).map_or(0, |g| g.sales)).filter_map(|k| prize(g, k, class)).collect(),
            _ => prize(v, n, class).into_iter().collect(),
        };
        let continues = !guaranteed || title.to_lowercase().contains("(cont");
        let k = *list_of.entry(t.rules.get(&(v, n)).map(|r| r.category)).or_insert_with(|| {
            if lists.is_empty() || !continues {
                lists.push(Vec::new());
            }
            if continues { 0 } else { lists.len() - 1 }
        });
        if !of_this.is_empty() {
            lists[k].push(of_this);
        }
    }
    for (k, choices) in lists.iter().enumerate().filter(|(_, c)| !c.is_empty()) {
        let seed = seed ^ ((k as u64) << 56);
        let list = &choices[crate::vendors::pick(seed, choices.len(), 1)[0]];
        out.push(list[crate::vendors::pick(!seed, list.len(), 1)[0]]);
    }
    out
}

/// Open one of the stack of bags `content`. Nothing is taken unless everything it gives has a
/// place: an `Err` leaves `s` as it was.
pub fn open(s: &mut Snapshot, content: u16, template: &[u8]) -> Result<String, Refusal> {
    let mut after = s.clone();
    let what = open_in(&mut after, content, template)?;
    *s = after;
    Ok(what)
}

fn give_prize(s: &mut Snapshot, (item, quantity, instanced, level): Prize, template: &[u8]) -> Result<String, Refusal> {
    if instanced {
        let soid = s.give_reward(item, at_level(template, item, level)).map_err(|e| Refusal::new(Status::NoRoom, e))?;
        return Ok(format!("{item} as {soid:#x}"));
    }
    let cap = crate::content::item_hash(item).map_or(u32::MAX, crate::rewards::currencies::cap);
    let cap = crate::tables::tables().items.get(&item).map_or(cap, |i| cap.min(i.max_stack));
    let n = s.give(item, quantity, cap).map_err(|e| Refusal::new(Status::NoRoom, e))?;
    if n < quantity {
        return Err(Refusal::new(Status::NoRoom, format!("content {item}: the stack is full")));
    }
    Ok(format!("{n} of {item}"))
}

fn open_in(s: &mut Snapshot, content: u16, template: &[u8]) -> Result<String, Refusal> {
    let key = format!("investment.opened.{content}");
    let opened = s.attribute(&key).and_then(|x| x.as_u64()).unwrap_or(0);
    let prizes = bag_contents(content, s.class_type, s.character ^ (u64::from(content) << 20) ^ opened);
    if prizes.is_empty() {
        return Err(Refusal::new(Status::NotAvailable, format!("package {content}: nothing is listed as guaranteed")));
    }
    // Taken first: the last of a stack frees the slot its contents may need.
    s.take(content, 1).map_err(|e| Refusal::new(Status::NoFunds, e))?;
    let mut given = Vec::new();
    for p in prizes {
        given.push(give_prize(s, p, template)?);
    }
    s.set_attribute(&key, json!(opened + 1));
    Ok(format!("package {content} opened: {} [package.pick]", given.join(", ")))
}

/// The progressions whose packages a vendor hands over, and the completion byte of the flag his offer asks for: 4915 to 4922 in
/// this order (56578, the vendors' definitions: each is the only condition of an interaction that gives the free Package
/// sales; the live claim `{13, 5, 0, 114}` is Dead Orbit's). Kind 3: only the server writes them.
const OFFERS: [(u32, usize); 8] = [
    (529_303_302, 1170),   // Cryptarch
    (2_778_795_080, 1171), // Dead Orbit
    (174_528_503, 1172),   // Eris Morn
    (1_424_722_124, 1173), // Future War Cult
    (2_335_631_936, 1174), // Gunsmith
    (3_871_980_777, 1175), // New Monarchy
    (3_233_510_749, 1176), // Vanguard
    (1_357_277_120, 1177), // Crucible
];

/// The same for the two whose flag is none of the character's: Variks (Judgment's Tribute, vendor 38's interaction 3) and Petra
/// (the Queen's Blessing, 39's 6). They go in the account's list ([`crate::vendors::listed`]).
const LISTED: [(u32, u16); 2] = [(3_641_985_238, 5602), (807_090_922, 3223)];

/// The completion byte of flag 303. The Tower's node on the Director has its rewards marker while flag 2820 is on or 303 is off
/// (56578, the Director's books), and nothing but the server writes 303: left off, everybody was told of rewards (#2173).
/// Ours: what the original set it for is not known, so it is on for everybody.
const TOLD_OF_REWARDS: usize = 154;

/// The completion bytes the vendors' offers and the Director's note read, `(byte, on)`: whether a package waits at each vendor of
/// [`OFFERS`], by the rank and what `attributes` says is claimed.
pub(crate) fn waiting(attributes: &Attributes, rank: impl Fn(&str) -> Option<u32>) -> Vec<(usize, bool)> {
    OFFERS.iter().map(|&(progression, sub)| (sub, waits(attributes, &rank, progression))).chain([(TOLD_OF_REWARDS, true)]).collect()
}

/// The flags of [`LISTED`] with a package waiting.
pub(crate) fn waiting_flags(attributes: &Attributes, rank: impl Fn(&str) -> Option<u32>) -> Vec<u16> {
    LISTED.iter().filter(|o| waits(attributes, &rank, o.0)).map(|o| o.1).collect()
}

type Attributes = std::collections::BTreeMap<String, serde_json::Value>;

fn waits(attributes: &Attributes, rank: impl Fn(&str) -> Option<u32>, progression: u32) -> bool {
    let claimed = attributes.get(&claimed_key(progression)).and_then(|x| x.as_u64()).unwrap_or(0);
    let rank = crate::tables::tables().progressions.get(&progression).and_then(|p| rank(&p.name)).unwrap_or(0);
    u64::from(rank) > claimed
}

/// Turn the offers on and off in a profile. Whether one changed.
pub(crate) fn offer(profile: &mut [u8], waiting: &[(usize, bool)]) -> bool {
    let mut changed = false;
    for &(sub, waits) in waiting {
        if let Some(b) = profile.get_mut(crate::progression::layout::COMPLETIONS + sub) {
            let to = if waits { 2 } else { 0 };
            changed |= std::mem::replace(b, to) != to;
        }
    }
    changed
}

fn claimed_key(progression: u32) -> String {
    format!("investment.packages.{progression}")
}

/// Whether the sale is a faction's badge: its vendor's "Faction Allegiance" (the first one) or "Change Allegiance" sales.
fn is_allegiance(vendor: u8, sale: u16) -> bool {
    matches!(crate::tables::tables().category_title(vendor, sale), "Faction Allegiance" | "Change Allegiance")
}

/// Accept a faction's allegiance: its price for its badge. The client's offers (interactions of vendors 13, 14 and 15) hide
/// these sales from the stock and sell them by a 904: 2,500 Glimmer for the first badge, another faction's badge to change.
/// The badge is the allegiance: while it is held the client sets the flags its definition lists (2187 Dead Orbit, 2188
/// Future War Cult, 2189 New Monarchy), which the factions' stock asks for.
/// The offers' other flags, once a week: [`super::allegiance`].
fn pledge(s: &mut Snapshot, vendor: u8, sale: u16, row: &crate::vendor::Sale) -> Result<String, Refusal> {
    let first = crate::tables::tables().category_title(vendor, sale) == "Faction Allegiance";
    if first {
        // The offer's own condition: none of the three flags.
        let held = sales().iter().filter(|(k, _)| is_allegiance(k.0, k.1)).map(|(_, r)| r.item).find(|i| s.quantity(*i) > 0);
        if let Some(badge) = held {
            return Err(Refusal::new(Status::NotAvailable, format!("vendor {vendor} sale {sale}: badge {badge} is already held")));
        }
    }
    let week = super::allegiance::week_of(crate::player_store::unix_now());
    if let Some(why) = super::allegiance::held_back(s, vendor, first, week) {
        return Err(Refusal::new(Status::NotAvailable, format!("vendor {vendor} sale {sale}: {why}")));
    }
    let mut after = s.clone();
    let costs: Vec<(u16, u32)> = row.costs.iter().map(|c| (c.0, c.1)).collect();
    super::talents::charge(&mut after, &costs)?;
    after.give(row.item, 1, 1).map_err(|e| Refusal::new(Status::NoRoom, e))?;
    super::allegiance::pledge(&mut after, vendor, week);
    *s = after;
    Ok(format!("vendor {vendor} sale {sale}: allegiance, badge {} for {costs:?}", row.item))
}

/// The Trials Passages an answer hands in: what is on them decides whether they are taken.
pub(super) fn handed_in(vendor: i8, sale: i32) -> Vec<u64> {
    let row = u8::try_from(vendor).ok().zip(u16::try_from(sale).ok()).and_then(|k| sales().get(&k));
    if row.is_none_or(|r| r.item != super::trials::PASSAGE) {
        return Vec::new();
    }
    let profile = crate::player_store::view(|s| s.chr().profile_object.clone()).flatten().unwrap_or_default();
    Snapshot { profile, ..Default::default() }.instances_of(super::trials::PASSAGE)
}

/// Refuses a sale the character is too low for, by the rule a purchase (901) goes by. A profile that names no level is not held back.
fn held_to_level(s: &Snapshot, vendor: u8, sale: u16, row: &crate::vendor::Sale) -> Result<(), Refusal> {
    let Some(level) = crate::progression::character_level(&s.profile) else { return Ok(()) };
    match crate::vendors::purchase::short_of_level(crate::tables::tables(), vendor, sale, row, level) {
        Some(need) => Err(Refusal::new(Status::NotAvailable, format!("vendor {vendor} sale {sale} requires level {need} (the character is {level})"))),
        None => Ok(()),
    }
}

/// `D1_DECLINE_PUSH=1`: a declined quest offer sends the profile again (its own content, at a new
/// version), as an Accept does. The profiles switch it on; that it closes the offer is a guess (#1502).
fn decline_push() -> bool {
    std::env::var("D1_DECLINE_PUSH").is_ok_and(|v| v.trim() == "1")
}

/// A vendor's conversation: the answer `b` to `a`, with the sale it names. Brother Vance sells the Trials Passage this way
/// (56578, seen in game 30 December 2026: 904 for vendor 35, sale 32), not by a 901.
pub fn interact(s: &mut Snapshot, vendor: i8, a: i16, b: i16, sale: i32, template: &[u8]) -> Result<String, Refusal> {
    let t = crate::tables::tables();
    let v = u8::try_from(vendor).ok().and_then(|v| t.vendors.get(&v))
        .ok_or_else(|| Refusal::new(Status::Invalid, format!("no vendor row {vendor}")))?;
    // An answer in a vendor's conversation that sells nothing (the reply's sale flag is 0 in the
    // vendor's definition): the live server acknowledged it. shortcut: a gift it may carry (one did,
    // live) is not given, until the item is known.
    use super::starter_quest as q;
    if let Some(done) = (b == 0 && q::values_enabled()).then(|| super::sleeper::hand_in(s, v.index, a)).flatten() {
        return done;
    }
    // A quest step's turn-in; the sale it names is its reward, and has a price for some: 25 Hadium Flakes and 10 Motes of Light
    // for Lord Shaxx, 25 of a planet's material for a sword. A quest's own item (bucket 0x0f) goes with the quest.
    // Seen live (1 January 2027): the Speaker's 25 Motes of Light, the only reward on the screen, came back as no sale.
    let sale = if b == 0 && sale == -1 && q::values_enabled() { q::only_reward(v.index, a).unwrap_or(sale) } else { sale };
    let turn_in = q::values_enabled() && q::turn_in_offers(v.index, a, sale);
    if b == 0 && turn_in {
        let gifts = match u16::try_from(sale) {
            Ok(n) if !sale_fits(v.index, n, s.class_type) => {
                return Err(Refusal::new(Status::NotAvailable, format!("vendor {} sale {sale} is another class's", v.index)));
            }
            Ok(n) => quest_gifts(v.index, n, s.class_type),
            Err(_) => Vec::new(),
        };
        let mut after = s.clone();
        if let Some(what) = q::turn_in(&mut after, v.index, a, &gifts, template)? {
            super::talents::charge(&mut after, &sale_costs(v.index, sale))?;
            *s = after;
            return Ok(format!("vendor {} interaction {a}: {what}", v.index));
        }
    }
    if turn_in && sale >= 0 {
        return Err(Refusal::new(Status::NotAvailable, format!("vendor {} sale {sale} is the reward of a quest step that is not turned in (interaction {a}/{b})", v.index)));
    }
    if let Some(sale) = super::hand_ins::sale_of(v.index, a, b, sale) {
        let row = sales().get(&(v.index, sale)).ok_or_else(|| Refusal::new(Status::Invalid, format!("vendor {} has no sale {sale}", v.index)))?;
        held_to_level(s, v.index, sale, row)?;
        let mut after = s.clone();
        let taken = super::hand_ins::take(&mut after, v.index, sale)?;
        // The Cult Ghost's own sale is a stand-in the client shows (a package's bucket): what it opens is the quest.
        let what = if matches!(row.bucket, TEMPORARY | TURN_IN) {
            "nothing to carry".into()
        } else {
            let n = t.rules.get(&(v.index, sale)).map_or(1, |r| r.quantity.max(1));
            give_prize(&mut after, (row.item, n, row.instanced, row.item_level), template)?
        };
        *s = after;
        return Ok(format!("vendor {} sale {sale} (interaction {a}/{b}): {taken} handed in for {what}", v.index));
    }
    if sale == -1 {
        if let Some(&line) = offers().get(&(v.index, a)) {
            // The offer's first reply accepts; any other gives nothing.
            if b != 0 {
                // #1502: the offer stayed open after a Decline (13 declines in 6 s, one log). Every
                // reply that closes its offer pushes the profile and bumps the version; a Decline
                // pushed nothing, so the reply repeated the version. D1_DECLINE_PUSH sends the
                // profile again, as an Accept does: the guess is that the newer version closes it.
                if decline_push() {
                    s.touch(Touch::Profile);
                }
                return Ok(format!("vendor {} interaction {a}: questline {line:#x} declined (reply {b}); nothing given", v.index));
            }
            return accept_quest(s, v.index, a, line, template);
        }
        return Ok(format!("vendor {} answer {a}/{b}: no sale", v.index));
    }
    let Ok(sale) = u16::try_from(sale) else {
        return Err(Refusal::new(Status::Invalid, format!("vendor {} interaction {a}/{b} with no sale: its table is open", v.index)));
    };
    let row = sales().get(&(v.index, sale)).ok_or_else(|| Refusal::new(Status::Invalid, format!("vendor {} has no sale {sale}", v.index)))?;
    if v.inhibit_buying {
        return Err(Refusal::new(Status::NotAvailable, format!("vendor {} is a package or preview: it gives nothing itself", v.index)));
    }
    if is_allegiance(v.index, sale) {
        return pledge(s, v.index, sale, row);
    }
    if row.item == super::trials::PASSAGE {
        held_to_level(s, v.index, sale, row)?;
        let costs: Vec<(u16, u32)> = row.costs.iter().map(|c| (c.0, c.1)).collect();
        return super::trials::sell(s, &costs, template).map(|w| format!("vendor {} sale {sale} (interaction {a}/{b}): {w}", v.index));
    }
    if !row.costs.is_empty() {
        return Err(Refusal::new(Status::Invalid, format!("vendor {} sale {sale} has a price: a purchase is a 901", v.index)));
    }
    if let Some(done) = super::elders::claim(s, v.index, sale, template) {
        return done;
    }
    if row.bucket == TEMPORARY && !row.instanced {
        // A package: one a rank of the vendor's progression.
        let name = t.progressions.get(&v.progression).map(|p| p.name.clone())
            .ok_or_else(|| Refusal::new(Status::Invalid, format!("vendor {} has no progression", v.index)))?;
        let rank = s.reputation.get(&name).map_or(0, |r| r.1);
        let claimed = s.attribute(&claimed_key(v.progression)).and_then(|x| x.as_u64()).unwrap_or(0) as u32;
        if rank <= claimed {
            return Err(Refusal::new(Status::NotAvailable, format!("{name}: rank {rank}, {claimed} package(s) claimed")));
        }
        let had = crate::player_store::view(|p| p.acquired().clone()).unwrap_or_default();
        let owned = |content: u16| s.quantity(content) > 0 || !crate::acquired::flags([content]).is_disjoint(&had);
        let c = package_contents(v.index, row.item, claimed + 1, s.character, s.class_type, &owned);
        let mut given = Vec::new();
        for &(content, n) in &c.stacks {
            let cap = crate::content::item_hash(content).map_or(u32::MAX, crate::rewards::currencies::cap);
            let g = s.give(content, n, cap).map_err(|e| Refusal::new(Status::NoRoom, e))?;
            given.push(format!("{g} of {content}"));
        }
        for &p in &c.items {
            given.push(give_prize(s, p, template)?);
        }
        for &p in &c.extras {
            // No room for an extra must not hold the package back.
            given.push(give_prize(s, p, template).unwrap_or_else(|e| format!("not {}: {}", p.0, e.why)));
        }
        s.set_attribute(&claimed_key(v.progression), json!(claimed + 1));
        let now = waiting(&s.attributes, |name| s.reputation.get(name).map(|r| r.1));
        if offer(&mut s.profile, &now) {
            s.touch(Touch::Profile);
        }
        return Ok(format!("{name} package {} (rank {rank}, interaction {a}/{b}): {} [{}]", claimed + 1, given.join(", "), c.rules.join(", ")));
    }
    // Any other free sale: its item, at its level (rewards are not held back).
    held_to_level(s, v.index, sale, row)?;
    // What adds up is given once a character, by the same record as a purchase.
    let once = crate::vendors::purchase::pays_out(row).then(|| crate::vendors::purchase::free_key(v.index, sale));
    if once.as_ref().is_some_and(|k| s.attribute(k).is_some()) {
        return Err(Refusal::new(Status::NotAvailable, format!("vendor {} sale {sale} costs nothing and was given already", v.index)));
    }
    let what = if row.instanced {
        format!("{:#x}", s.give_instance(row.item, at_level(template, row.item, row.item_level)).map_err(|e| Refusal::new(Status::NoRoom, e))?)
    } else {
        let cap = crate::content::item_hash(row.item).map_or(u32::MAX, crate::rewards::currencies::cap);
        format!("{}", s.give(row.item, 1, cap).map_err(|e| Refusal::new(Status::NoRoom, e))?)
    };
    if let Some(key) = once {
        s.set_attribute(&key, json!(true));
    }
    Ok(format!("vendor {} sale {sale} (interaction {a}/{b}): item {} ({what}); the turned-in item is open", v.index, row.item))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::investment::snapshot::tests::snapshot;
    const T: [u8; crate::investment::snapshot::element::BYTES] = [0; crate::investment::snapshot::element::BYTES];

    #[test]
    fn a_quest_turn_in_needs_the_knob_and_the_first_reply() {
        use super::super::starter_quest as q;
        let _env = crate::ENV_LOCK.lock().unwrap_or_else(|e| e.into_inner());
        let mut s = snapshot();
        s.class_type = 0;
        s.minted = vec![0xD100_0000_0000_0901, 0xD100_0000_0000_0902];
        q::grant_first(&mut s, &T, true).unwrap();
        let before = s.clone();
        // The knob is off: the answer sells nothing, as before.
        interact(&mut s, 9, 31, 0, -1, &T).unwrap();
        assert_eq!(s, before);
        std::env::set_var(q::VALUES_KNOB, "1");
        interact(&mut s, 9, 31, 1, -1, &T).unwrap();
        assert_eq!(s, before, "another reply");
        let what = interact(&mut s, 9, 31, 0, -1, &T).unwrap();
        std::env::remove_var(q::VALUES_KNOB);
        assert_eq!(q::held(&s, 0).map(|h| h.1), Some(2), "{what}");
    }

    #[test]
    fn a_turn_in_with_one_reward_gives_it_when_the_answer_names_none() {
        use super::super::starter_quest as q;
        let _env = crate::ENV_LOCK.lock().unwrap_or_else(|e| e.into_inner());
        std::env::set_var(q::VALUES_KNOB, "1");
        let mut s = snapshot();
        s.minted = vec![0xD100_0000_0000_0901, 0xD100_0000_0000_0902, 0xD100_0000_0000_0903];
        // The Crux of Darkness, "The Speaker Knows" (8593): its turn-in names sale 148, Motes of Light (889).
        let (step, motes) = (s.give_instance(8593, T.to_vec()).unwrap(), s.quantity(889));
        let got = interact(&mut s, 29, 12, 0, -1, &T);
        let again = interact(&mut s.clone(), 29, 12, 0, -1, &T);
        std::env::remove_var(q::VALUES_KNOB);
        let what = got.unwrap();
        assert_eq!(s.content_of(step), None, "{what}");
        assert_eq!(s.instances_of(8594).len(), 1, "{what}");
        assert!(s.quantity(889) > motes, "{what}");
        assert_eq!(again.unwrap_err().status, Status::NotAvailable, "once");
    }

    /// Every sale without a price that quests give as a reward: with no such quest held, neither the turn-in's own
    /// answer nor a purchase gives it, once or again.
    #[test]
    fn a_quests_reward_is_not_given_without_the_quest() {
        use super::super::starter_quest as q;
        let _env = crate::ENV_LOCK.lock().unwrap_or_else(|e| e.into_inner());
        std::env::set_var(q::VALUES_KNOB, "1");
        let mut s = snapshot();
        s.minted = (0..64).map(|i| 0xD100_0000_0000_0901 + i).collect();
        let before = s.clone();
        let mut given = Vec::new();
        let mut answers = 0;
        for (&(vendor, sale), _) in sales().iter().filter(|(_, r)| r.costs.is_empty()) {
            for a in (0..=i16::from(u8::MAX) * 2).filter(|a| q::turn_in_offers(vendor, *a, sale.into())) {
                for b in 0..2 {
                    answers += 1;
                    match interact(&mut s, vendor as i8, a, b, sale.into(), &T) {
                        Err(e) if e.status == Status::NotAvailable && s == before => {}
                        r => given.push((vendor, sale, a, b, r.map_err(|e| e.why))),
                    }
                    s = before.clone();
                }
            }
        }
        std::env::remove_var(q::VALUES_KNOB);
        assert!(answers > 400, "{answers}");
        assert!(given.is_empty(), "{} of {answers} answers: {:?}", given.len(), &given[..given.len().min(3)]);
    }

    /// Every sale without a price, asked for in the vendor's conversation: what adds up is given once, a preview's is not given.
    #[test]
    fn no_free_answer_can_be_repeated_for_materials() {
        let _env = crate::ENV_LOCK.lock().unwrap_or_else(|e| e.into_inner());
        std::env::remove_var(super::super::starter_quest::VALUES_KNOB);
        let t = crate::tables::tables();
        let (mut once, mut previews) = (0, 0);
        for (&(vendor, sale), row) in sales().iter().filter(|(_, r)| r.costs.iter().all(|c| c.1 == 0)) {
            let Some(v) = t.vendors.get(&vendor) else { continue };
            let mut s = snapshot();
            let first = interact(&mut s, vendor as i8, 0, 0, sale.into(), &T);
            if v.inhibit_buying {
                previews += 1;
                assert_eq!(first.map_err(|e| e.status), Err(Status::NotAvailable), "{vendor}.{sale}");
            } else if first.is_ok() && crate::vendors::purchase::pays_out(row) {
                once += 1;
                let before = s.clone();
                let e = interact(&mut s, vendor as i8, 0, 0, sale.into(), &T).unwrap_err();
                assert!(e.why.contains("given already") && s == before, "{vendor}.{sale}: {}", e.why);
            }
        }
        assert_eq!((once, previews), (191, 1659), "given once, in previews");
    }

    /// A reward comes at the level the vendor shows, not the template's.
    #[test]
    fn a_reward_has_the_level_its_sale_shows() {
        let _env = crate::ENV_LOCK.lock().unwrap_or_else(|e| e.into_inner());
        let was = std::env::var("D1_DROP_LIGHT").ok();
        std::env::set_var("D1_DROP_LIGHT", "1");
        let gifts = quest_gifts(9, 124, 0);
        let (item, _, level) = gifts[0];
        assert_eq!((gifts.len(), level), (1, 5));
        use crate::investment::snapshot::element as el;
        assert_eq!(el::u32_at(&at_level(&T, item, level), el::LEVEL), 5);
        assert_eq!(at_level(&T, item, NO_SALE), T, "from no sale");
        // What is in a package is often sold at level 0, the item's own: each comes at what the screen shows, not at level 40.
        let mut template = T;
        el::set_i32(&mut template, el::LEVEL, 40);
        let of_one_value = |s: &crate::vendor::Sale| {
            let d = crate::content::item_hash(s.item).and_then(|h| crate::rewards::tables::tables().items.get(&h))?;
            (d.primary_min > 0 && d.primary_min == d.primary_max).then_some(d.primary_min)
        };
        let listed: Vec<u8> = crate::tables::tables().packages.values().map(|p| p.0).collect();
        let (mut seen, mut lights) = (0, std::collections::BTreeSet::new());
        for (_, s) in sales().iter().filter(|(k, s)| listed.contains(&k.0) && s.instanced && s.item_level == 0) {
            let Some(light) = of_one_value(s) else { continue };
            let level = el::i32_at(&at_level(&template, s.item, s.item_level), el::LEVEL);
            assert_eq!(crate::content::level_primary(level), Some(light), "item {}", s.item);
            seen += 1;
            lights.insert(light);
        }
        assert!(seen > 100 && lights.contains(&3) && lights.contains(&140), "{seen} {lights:?}");
        match was {
            Some(v) => std::env::set_var("D1_DROP_LIGHT", v),
            None => std::env::remove_var("D1_DROP_LIGHT"),
        }
    }

/// A free sale from stock is held to its level; a reward hidden from purchase is not.
    #[test]
    fn a_free_sale_is_refused_below_its_level_but_a_reward_is_not() {
        let mut s = snapshot();
        s.minted = vec![0xD100_0000_0000_0901, 0xD100_0000_0000_0902];
        crate::progression::set_progress(&mut s.profile, crate::progression::CHARACTER_LEVEL_INDEX, 0).unwrap();
        let e = interact(&mut s, 42, 0, 0, 149, &T).unwrap_err();
        assert!(e.why.contains("requires level 40"), "{}", e.why);
        interact(&mut s, 9, 0, 0, 121, &T).unwrap();
    }

    fn dead_orbit() -> Snapshot {
        let mut s = snapshot();
        s.class_type = 2;
        let name = crate::tables::tables().progressions[&crate::tables::tables().vendors[&13].progression].name.clone();
        s.reputation.insert(name, (1_500, 1));
        s
    }

    #[test]
    fn the_dead_orbit_package_opens_into_the_inventory() {
        let mut s = dead_orbit();
        let what = interact(&mut s, 13, 5, 0, 114, &[0; 0xB8]).unwrap();
        assert_eq!(s.quantity(crate::content::item_index(GLIMMER).unwrap()), 500, "{what}");
        assert_eq!(s.quantity(crate::content::item_index(MOTE_OF_LIGHT).unwrap()), 4);
        let gear = s.given[0];
        assert!(matches!(s.locate(gear), Some(super::super::snapshot::Place::Profile { .. })), "the inventory, not the Postmaster");
        assert_ne!(super::super::snapshot::profile_bucket(match s.locate(gear) { Some(super::super::snapshot::Place::Profile { slot, .. }) => slot, _ => 0 }), Some(0x10));
        let order: Vec<Touch> = [Touch::Account, Touch::Profile].into_iter().chain(s.given.iter().map(|i| Touch::Item(*i))).collect();
        assert_eq!(s.log, order, "the live order; a possible item comes after the guaranteed one");
        // One package a rank.
        assert_eq!(interact(&mut s, 13, 5, 0, 114, &[0; 0xB8]).unwrap_err().status, Status::NotAvailable);
    }

    #[test]
    fn a_package_is_offered_while_one_waits() {
        let offered = |s: &Snapshot| s.profile[crate::progression::layout::COMPLETIONS + 1171];
        let mut s = dead_orbit();
        s.reputation.values_mut().for_each(|r| r.1 = 2);
        let now = waiting(&s.attributes, |n| s.reputation.get(n).map(|r| r.1));
        assert_eq!(now.iter().filter(|w| w.1).map(|w| w.0).collect::<Vec<_>>(), [1171, TOLD_OF_REWARDS], "Dead Orbit's alone");
        assert!(offer(&mut s.profile, &now) && !offer(&mut s.profile, &now), "changed once");
        assert_eq!(offered(&s), 2);
        interact(&mut s, 13, 5, 0, 114, &[0; 0xB8]).unwrap();
        assert_eq!(offered(&s), 2, "a second rank's still waits");
        s.minted = vec![0xD100_0000_0000_0903];
        interact(&mut s, 13, 5, 0, 114, &[0; 0xB8]).unwrap();
        assert_eq!(offered(&s), 0);
    }

    /// Variks (38) and Petra (39): offered while one waits, one a rank.
    #[test]
    fn the_reefs_rank_packages_are_offered_and_open() {
        let t = crate::tables::tables();
        for (vendor, a, sale, flag) in [(38, 3, 28, 5602), (39, 6, 8, 3223)] {
            let mut s = snapshot();
            s.class_type = 1;
            s.reputation.insert(t.progressions[&t.vendors[&vendor].progression].name.clone(), (1_500, 1));
            let now = |s: &Snapshot| waiting_flags(&s.attributes, |n| s.reputation.get(n).map(|r| r.1));
            assert_eq!(now(&s), [flag]);
            let what = interact(&mut s, vendor as i8, a, 0, sale, &T).unwrap();
            assert!(!s.given.is_empty() && s.quantity(crate::content::item_index(GLIMMER).unwrap()) == 500, "{what}");
            assert!(now(&s).is_empty(), "{what}");
            assert_eq!(interact(&mut s, vendor as i8, a, 0, sale, &T).unwrap_err().status, Status::NotAvailable);
        }
    }

    #[test]
    fn every_vendor_with_a_package_has_an_offer() {
        let t = crate::tables::tables();
        let packages: std::collections::BTreeSet<u32> = sales().iter().filter(|(_, r)| r.bucket == TEMPORARY && !r.instanced && r.costs.is_empty())
            .filter_map(|(k, _)| t.vendors.get(&k.0)).filter(|v| OFFERS.iter().any(|o| o.0 == v.progression)).map(|v| v.progression).collect();
        assert_eq!(packages.len(), OFFERS.len());
        assert!(OFFERS.iter().all(|o| t.progressions.contains_key(&o.0)));
    }

    #[test]
    fn the_gunsmiths_package_has_a_delivery_weapon_motes_and_coins() {
        let t = crate::tables::tables();
        let package = |rank| package_contents(25, 4802, rank, 7, 1, &|_| false);
        let c = package(1);
        let count = |hash| c.stacks.iter().find(|s| Some(s.0) == crate::content::item_index(hash)).map(|s| s.1);
        assert_eq!((count(GLIMMER), count(MOTE_OF_LIGHT), count(STRANGE_COIN)), (Some(500), Some(4), Some(4)));
        assert!(matches!(c.items[..], [(gun, 1, true, level)] if sales().iter().any(|((v, n), s)| *v == 25 && (s.item, s.item_level) == (gun, level)
            && t.category_title(25, *n) == "Armsday Delivery") && t.items[&gun].tier == 5), "{:?}", c.items);
        assert!((2..40).any(|rank| package(rank).items != c.items), "not always the same one");
    }

    /// Every package a vendor hands out for a rank: its own list, the Rise of Iron set, the class's.
    #[test]
    fn each_package_gives_what_its_own_list_has_for_the_class() {
        let t = crate::tables::tables();
        let tokens: Vec<(u8, u16)> = sales().iter().filter(|(k, r)| r.bucket == TEMPORARY && t.packages.contains_key(&r.item) && !t.vendors[&k.0].inhibit_buying).map(|(k, r)| (k.0, r.item)).collect();
        assert!(tokens.len() >= 24, "{tokens:?}");
        for &(vendor, token) in &tokens {
            let (list, mut extras) = (t.packages[&token].0, 0);
            let guaranteed = |p: &Prize| (0..t.vendors[&list].sales).any(|n| sales()[&(list, n)].item == p.0 && t.category_title(list, n).starts_with("Guaranteed"));
            for (rank, class) in (0..120).flat_map(|r| (0..3).map(move |c| (r, c))) {
                let c = package_contents(vendor, token, rank, 7, class, &|_| false);
                assert!([(GLIMMER, 500), (STRANGE_COIN, 4), (MOTE_OF_LIGHT, 4)].iter().all(|w| c.stacks.contains(&(crate::content::item_index(w.0).unwrap(), w.1))), "{token}: {c:?}");
                assert!(c.items.len() == 1 && guaranteed(&c.items[0]), "{token}: {c:?}");
                assert!(c.items.iter().chain(&c.extras).all(|p| class_fits(p.0, class) || t.items[&p.0].class == 3), "{token}, class {class}: {c:?}");
                extras += c.extras.len();
            }
            assert!((120..240).contains(&extras), "{token}: {extras} in 360, two chances of a quarter each");
        }
        // Dead Orbit's Armor is armour, its Weapons are weapons, and neither is of the Taken King's sets.
        let item = |token, rank| package_contents(13, token, rank, 7, 1, &|_| false).items[0].0;
        assert!((0..60).all(|r| matches!(t.items[&item(4781, r)].bucket, 0x07..=0x0b) && matches!(t.items[&item(4782, r)].bucket, 0x02..=0x04)));
        assert!((0..200).all(|r| !matches!(item(4780, r), 5417..=5421 | 5093..=5098)));
        // A shader that is owned does not come again.
        let owned = |c: u16| t.items[&c].bucket == 0x1b;
        assert!((0..200).all(|r| package_contents(13, 4780, r, 7, 1, &owned).extras.iter().all(|p| !owned(p.0))));
    }

    #[test]
    fn a_rise_of_iron_box_has_a_piece_for_each_class() {
        for bag in 6391..=6395 {
            let mut classes: Vec<u8> = bag_contents(bag, 0, 3).iter().map(|p| crate::tables::tables().items[&p.0].class).collect();
            classes.sort();
            assert_eq!(classes, [0, 1, 2], "{bag}");
        }
    }

    #[test]
    fn the_vanguard_package_has_motes_and_coins_and_a_rank_is_needed() {
        let mut s = snapshot();
        assert_eq!(interact(&mut s, 11, 19, 0, 211, &[0; 0xB8]).unwrap_err().status, Status::NotAvailable);
        let t = crate::tables::tables();
        s.reputation.insert(t.progressions[&t.vendors[&11].progression].name.clone(), (2_000, 1));
        interact(&mut s, 11, 19, 0, 211, &[0; 0xB8]).unwrap();
        assert_eq!([MOTE_OF_LIGHT, STRANGE_COIN].map(|h| s.quantity(crate::content::item_index(h).unwrap())), [4, 4]);
        assert_eq!(s.quantity(crate::content::item_index(GLIMMER).unwrap()), 500);
    }

    #[test]
    fn accepting_a_vendor_quest_gives_its_first_step_once() {
        let mut s = snapshot();
        let step = crate::content::item_index(368_163_321).expect("variations on a theme, step 0");
        let line = crate::rewards::tables::tables().quests[&368_163_321].questline;
        let declined = interact(&mut s, 9, 55, 1, -1, &[0; 0xB8]).unwrap();
        assert!(declined.contains("declined") && s.elements.is_empty(), "{declined}");
        let what = interact(&mut s, 9, 55, 0, -1, &[0; 0xB8]).unwrap();
        assert!(what.contains("given as"), "{what}");
        assert!(s.elements.len() == 1 && super::super::starter_quest::line_step(line, 0) == Ok(step), "{what}");
        assert!(super::super::starter_quest::held_line(&s, line).is_some(), "{what}");
        let before = s.log.clone();
        let again = interact(&mut s, 9, 55, 0, -1, &[0; 0xB8]).unwrap();
        assert!(again.contains("already held"), "{again}");
        assert_eq!(s.log, before);
        assert!(interact(&mut s, 9, 500, 0, -1, &[0; 0xB8]).unwrap().contains("no sale"));
    }

    #[test]
    fn a_declined_offer_sends_the_profile_again_when_the_knob_is_on() {
        let _env = crate::ENV_LOCK.lock().unwrap_or_else(|e| e.into_inner());
        let mut s = snapshot();
        let declined = interact(&mut s, 9, 55, 1, -1, &[0; 0xB8]).unwrap();
        assert!(declined.contains("declined") && s.log.is_empty(), "the knob is off: no push, as before: {declined}");
        std::env::set_var("D1_DECLINE_PUSH", "1");
        let declined = interact(&mut s, 9, 55, 1, -1, &[0; 0xB8]).unwrap();
        std::env::remove_var("D1_DECLINE_PUSH");
        assert!(declined.contains("declined") && s.elements.is_empty(), "a Decline gives nothing: {declined}");
        assert_eq!(s.log, vec![Touch::Profile], "the profile again, as an Accept pushes: {declined}");
    }

    #[test]
    fn every_weapon_bundle_gives_its_exotic_and_its_ornament() {
        let t = crate::tables::tables();
        assert_eq!(t.bundles.len(), 27);
        for (&bundle, &(weapon, ornament)) in &t.bundles {
            let (w, o) = (&t.items[&weapon], &t.items[&ornament]);
            assert!(w.tier == 6 && w.instanced() && GEAR_BUCKETS.contains(&w.bucket), "{bundle}: weapon {weapon}");
            assert!(o.bucket == 0x1d && !o.instanced(), "{bundle}: ornament {ornament}");
            let mut s = snapshot();
            assert_eq!(open(&mut s, bundle, &T).unwrap_err().status, Status::NoFunds, "no bundle held");
            s.give(bundle, 1, 1).unwrap();
            s.minted = vec![0xD100_0000_0000_0901];
            let what = open(&mut s, bundle, &T).unwrap();
            assert_eq!((s.quantity(bundle), s.quantity(ornament)), (0, 1), "{what}");
            assert_eq!(s.content_of(0xD100_0000_0000_0901), Some(weapon), "{what}");
        }
    }

    #[test]
    fn a_treasure_of_ages_gives_an_item_of_each_guaranteed_list_and_takes_one_from_its_stack() {
        const TREASURE: u16 = 7458;
        assert!(is_bag(TREASURE) && !is_bag(7174), "a group inside a bag is not one itself");
        let mut s = snapshot();
        s.class_type = 2;
        assert_eq!(open(&mut s, TREASURE, &T).unwrap_err().status, Status::NoFunds, "an empty stack");
        s.give(TREASURE, 2, 99).unwrap();
        s.minted = vec![0xD100_0000_0000_0901]; // one, as a use reserves
        let prizes = bag_contents(TREASURE, 2, s.character ^ (u64::from(TREASURE) << 20));
        assert_eq!(prizes.len(), 2);
        let had: Vec<u32> = prizes.iter().map(|p| s.quantity(p.0)).collect();
        let what = open(&mut s, TREASURE, &T).unwrap();
        assert_eq!(s.quantity(TREASURE), 1, "{what}");
        for (&(item, quantity, instanced, _), had) in prizes.iter().zip(had) {
            if instanced {
                assert_eq!(s.content_of(0xD100_0000_0000_0901), Some(item), "{what}");
            } else {
                assert_eq!(s.quantity(item), had + quantity, "{what}");
            }
        }
    }

    #[test]
    fn every_bag_gives_something_or_is_refused_whole() {
        let t = crate::tables::tables();
        for (&bag, _) in t.packages.iter().filter(|(_, p)| p.1) {
            for seed in 0..64 {
                let prizes = bag_contents(bag, seed as u32 % 3, seed);
                // Eva's Festival Treasures lists only "Possible" items.
                assert_eq!(prizes.is_empty(), t.packages[&bag].0 == 98, "bag {bag}");
                for (item, quantity, _, _) in prizes {
                    assert!(quantity > 0 && crate::content::bucket_of(item).and_then(crate::vendor::bucket).is_some(), "bag {bag}: {item}");
                }
            }
        }
    }

    #[test]
    fn a_continued_list_is_one_pick_and_separate_lists_are_one_each() {
        // Radiant Treasure and Treasures of the Dawning: a list and its continuation. Gifts of the Lost: two lists.
        for (bag, items) in [(6438, 1), (6622, 1), (6533, 2), (7458, 2), (4855, 1), (6396, 5)] {
            for seed in 0..64 {
                assert_eq!(bag_contents(bag, 1, seed).len(), items, "bag {bag}");
            }
        }
    }

    #[test]
    fn a_bag_with_no_room_for_its_contents_is_refused() {
        // Sparrow Toolkit: one of five instanced Sparrows (bucket 0x0d).
        let mut s = snapshot();
        s.give(5333, 1, 99).unwrap();
        let (_, count, _) = crate::vendor::bucket(0x0d).unwrap();
        for k in 0..count {
            s.minted = vec![0xD100_0000_0000_0A00 + u64::from(k)];
            s.give_instance(bag_contents(5333, 0, 0)[0].0, T.to_vec()).unwrap();
        }
        s.minted = vec![0xD100_0000_0000_0B00];
        let before = s.clone();
        assert_eq!(open(&mut s, 5333, &T).unwrap_err().status, Status::NoRoom);
        assert_eq!(s, before);
    }

    #[test]
    fn a_full_prize_stack_refuses_and_takes_nothing() {
        const TREASURE: u16 = 7458;
        let mut s = snapshot();
        s.class_type = 0;
        let (opened, item) = (0..2000u64)
            .find_map(|n| {
                let p = bag_contents(TREASURE, 0, s.character ^ (u64::from(TREASURE) << 20) ^ n)[0];
                (!p.2).then_some((n, p.0))
            })
            .expect("a stacked prize");
        s.set_attribute(&format!("investment.opened.{TREASURE}"), json!(opened));
        s.give(TREASURE, 1, 99).unwrap();
        let max = crate::tables::tables().items[&item].max_stack;
        s.give(item, max, max).unwrap();
        let before = s.clone();
        assert_eq!(open(&mut s, TREASURE, &T).unwrap_err().status, Status::NoRoom);
        assert_eq!(s, before);
    }

    #[test]
    fn a_titan_gets_no_hunter_item_from_a_group() {
        let classes = |class: u32| -> std::collections::BTreeSet<u8> {
            let t = crate::tables::tables();
            (0..3000).flat_map(|seed| bag_contents(7458, class, seed)).filter_map(|p| t.items.get(&p.0).map(|i| i.class)).collect()
        };
        assert_eq!(classes(0).into_iter().collect::<Vec<_>>(), [0, 3], "Titan and any-class only");
        assert!(classes(1).contains(&1), "a Hunter does get Hunter items");
    }

    /// `(vendor, first sale, badge)`, and the interaction that offers it: Dead Orbit, Future War Cult, New Monarchy.
    const FACTIONS: [(u8, i32, u16, i16); 3] = [(13, 98, 4946, 6), (14, 99, 4947, 4), (15, 97, 4948, 6)];

    #[test]
    fn a_first_allegiance_costs_glimmer_and_gives_the_badge_once() {
        for (vendor, sale, badge, a) in FACTIONS {
            let mut s = snapshot();
            let poor = s.clone();
            assert_eq!(interact(&mut s, vendor as i8, a, 0, sale, &T).unwrap_err().status, Status::NoFunds);
            assert_eq!(s, poor);
            s.give(869, 3_000, 25_000).unwrap();
            interact(&mut s, vendor as i8, a, 0, sale, &T).unwrap();
            assert_eq!((s.quantity(869), s.quantity(badge)), (500, 1));
            s.give(869, 3_000, 25_000).unwrap();
            let before = s.clone();
            for (other, sale, _, a) in FACTIONS {
                assert_eq!(interact(&mut s, other as i8, a, 0, sale, &T).unwrap_err().status, Status::NotAvailable);
                assert_eq!(s, before, "one allegiance at a time");
            }
        }
    }

    #[test]
    fn a_change_of_allegiance_takes_the_other_badge() {
        let (mut s, mut changes) = (snapshot(), 0);
        s.give(4946, 1, 1).unwrap();
        // Dead Orbit to New Monarchy: the sale priced one 4946. The one priced a Future War Cult badge is refused.
        for (sale, ok) in [(98, false), (99, true)] {
            assert_eq!(interact(&mut s, 15, 4, 0, sale, &T).is_ok(), ok, "sale {sale}");
            changes += u32::from(ok);
            assert_eq!((s.quantity(4946), s.quantity(4948)), (1 - changes, changes));
        }
        // And back in the same week: the badge's text allows one change.
        let before = s.clone();
        let back = (0..200).filter(|n| is_allegiance(13, *n) && sales()[&(13, *n)].costs.iter().any(|c| c.0 == 4948)).collect::<Vec<_>>();
        assert_eq!(back.len(), 1);
        assert_eq!(interact(&mut s, 13, 4, 0, back[0].into(), &T).unwrap_err().status, Status::NotAvailable);
        assert_eq!(s, before);
    }

    #[test]
    fn a_badge_with_no_room_is_refused_and_takes_nothing() {
        let mut s = snapshot();
        s.give(869, 3_000, 25_000).unwrap();
        let (_, count, _) = crate::vendor::bucket(0x0f).unwrap();
        for k in 0..count {
            s.minted = vec![0xD100_0000_0000_0A00 + u64::from(k)];
            s.give_instance(super::super::trials::PASSAGE, T.to_vec()).unwrap();
        }
        let before = s.clone();
        assert_eq!(interact(&mut s, 15, 6, 0, 97, &T).unwrap_err().status, Status::NoRoom);
        assert_eq!(s, before);
    }

    #[test]
    fn a_turn_in_gives_its_sale_and_unknown_selectors_are_refused() {
        // `interact` reads the quests' knob.
        let _env = crate::ENV_LOCK.lock().unwrap_or_else(|e| e.into_inner());
        let mut s = snapshot();
        interact(&mut s, 25, 2, 0, 242, &[0; 0xB8]).unwrap();
        assert_eq!(s.quantity(4563), 1);
        let before = s.log.clone();
        interact(&mut s, 22, 20, 0, -1, &[0; 0xB8]).expect("an answer without a sale is acknowledged");
        assert_eq!(s.log, before, "and changes nothing");
        assert_eq!(interact(&mut s, 22, 20, 0, -2, &[0; 0xB8]).unwrap_err().status, Status::Invalid);
        assert_eq!(interact(&mut s, 25, 0, 0, 374, &[0; 0xB8]).unwrap_err().status, Status::Invalid, "a priced sale is a 901");
    }
}
