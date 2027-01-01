// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
//! What a chest or a material node in the open world pays (`D1_AH_GATHER_REWARDS`, #1321).
//!
//! The client opens them by itself and reports each one opened as an incident chain (udt 18):
//! `gather_material` and one incident that says what was opened. The live host answered with stacks pushed into the
//! inventory 0.2 to 0.5 s later (live captures of the older build, 122 reports; incidents by name hash).

use crate::open_world::Destination;

/// `gather_material` (0x7a0fd954).
const GATHER_MATERIAL: u32 = 1851;
/// Opened with Glimmer and material in the captures (Moon and Cosmodrome 0x7c4067d2, Venus 0x9c385120 and 0xe0b355e5, Mars
/// 0xa618ca58), and the Hive chest of the Dreadnaught (0x567f0bad, 9 of its 11). An object names its incident itself (56578: at +0x674 of the
/// interactable's definition): every chest and node of the six ambient worlds has one of these or of [`NODES`], but the
/// Dreadnaught's nodes: theirs (0xc85133b0) is not in the client's table, so only the place says what was opened (`world_loot.rs`).
const CHESTS: [u32; 5] = [1879, 2402, FALLEN_CHEST, 2545, 1292];
/// 0xe0b355e5 is the name hash of `container_chest_fallen`. The same name with `vex`, `cabal` and `hive` is 2402's, 2545's and 1292's.
const FALLEN_CHEST: u32 = 3451;
/// The twenty gold chests, five a planet: four runs of name hashes, each one number apart (0xcb7fe033..37 the Cosmodrome's,
/// 0x4b782d90..96, 0x37b82862..67, 0x12fc8748..4c), whose counters 352 to 371 stand in one row in the incident table. The
/// next counters are the dead Ghosts' (375 to 460): they pay nothing, and the account keeps them ([`found`]).
const GOLD_CHESTS: [u32; 20] = [
    3119, 3120, 3121, 3122, 3123, 1113, 1114, 1115, 1116, 1117, 826, 827, 828, 829, 830, 268, 269, 270, 271, 272,
];
/// The profile's progress byte (the `completed` field's) that takes a gold chest away for the character who opened it: the chest's
/// own definition names its flag. The flags' bytes 276 to 295 follow the counters 352 to 371, planet by planet and name by name.
pub fn gold_chest_sub(types: &[u32]) -> Option<u16> {
    const BY_COUNTER: [u32; 20] =
        [3123, 3122, 3121, 3120, 3119, 1115, 1116, 1113, 1114, 1117, 829, 830, 827, 828, 826, 268, 269, 270, 271, 272];
    BY_COUNTER.iter().position(|i| types.contains(i)).map(|n| 276 + n as u16)
}
/// The Calcified Fragments that lie on the Dreadnaught's map, 33 of the fifty: where each one lies, and the byte in the profile's `completed` field that takes it
/// away for the character who found it. Both stand in the map's own record of it (`progression/calcified-fragments.tsv`).
fn fragments() -> &'static [(u16, [f32; 3])] {
    static T: std::sync::OnceLock<Vec<(u16, [f32; 3])>> = std::sync::OnceLock::new();
    T.get_or_init(|| {
        include_str!("../../../../fixtures/56578/progression/calcified-fragments.tsv").lines().filter_map(|l| {
            let f: Vec<&str> = l.split('\t').collect();
            let at = |i: usize| f.get(i)?.parse().ok();
            Some((f.get(2)?.parse().ok()?, [at(3)?, at(4)?, at(5)?]))
        }).collect()
    })
}
/// How far from a fragment's place the report may put it. Ours: the two are the same object, and no two lie closer than twenty times this.
const FRAGMENT_REACH: f32 = 1.0;
/// The fragment an `interaction` report at `place` on the Dreadnaught is about. Its object names no incident of its own.
pub fn fragment_sub(place: [f32; 3]) -> Option<u16> {
    let near = |p: &[f32; 3]| p.iter().zip(&place).map(|(a, b)| (a - b).powi(2)).sum::<f32>() <= FRAGMENT_REACH.powi(2);
    fragments().iter().find(|(_, p)| near(p)).map(|(sub, _)| *sub)
}
/// What an account finds once, a dead Ghost for one: the account flag (its byte in the account's field [10]) of the incident that came
/// with `gather_material`. The two carry the same name hash (`progression/found-flags.tsv`), so which belongs to which is read, not inferred.
pub fn found(types: &[u32]) -> Option<u16> {
    static T: std::sync::OnceLock<std::collections::HashMap<u32, u16>> = std::sync::OnceLock::new();
    let table = T.get_or_init(|| {
        include_str!("../../../../fixtures/56578/progression/found-flags.tsv").lines().filter_map(|l| {
            let f: Vec<&str> = l.split('\t').collect();
            Some((f[0].parse().ok()?, f.get(2)?.parse().ok()?))
        }).collect()
    });
    types.iter().find_map(|t| table.get(t).copied()).filter(|_| gathers(types))
}
/// The Prison of Elders' treasure room, seen in a run on 56578: Variks' large chest in the middle (0x73fda074, opened at -1.2, -422.8)
/// and the two small ones beside it (0x73fda075, at -5.0 and 2.6, -421.6).
const PRISON_BIG_CHEST: u32 = 1741;
const PRISON_CHEST: u32 = 1742;
/// The level 28 Prison of Elders (activity 27). Its three chests together always pay 3 to this many Strange Coins; the amounts are ours.
pub const PRISON_28: u32 = 0xca47_5a4c;
const PRISON_28_COINS: u32 = 7;
/// The chest that opens with a Skeleton Key where a strike's boss fell, seen in a run on 56578 (Shield Brothers). All sixteen strikes
/// with one place the same object (0x80aae35e).
const HOARD: u32 = 3755;
/// The tutorial's weapon cache is paid on its own way (F49).
const TUTORIAL_CACHE: u32 = 1131;
/// Paid material and no Glimmer in the captures (Venus, Moon, Mars, Cosmodrome).
const NODES: [u32; 4] = [433, 1432, 2280, 3418];

pub const GLIMMER: u32 = 3_159_615_086;
const HADIUM_FLAKE: u32 = 3_164_836_593;
pub const STRANGE_COIN: u32 = 0x679a_9d15;
const MOTE_OF_LIGHT: u32 = 0x37e1_f531;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Opened {
    Chest,
    Node,
    PrisonChest,
    /// What it pays is the store's to say (`rewards::prison_chest` in the responder).
    PrisonBigChest,
    /// A Strike Hoard, for a Skeleton Key (`rewards::strike_hoard` in the responder).
    Hoard,
}

pub fn knob() -> bool {
    std::env::var("D1_AH_GATHER_REWARDS").is_ok_and(|v| v.trim() == "1")
}

/// Whether the chain says that something was opened, and not the tutorial's cache.
pub fn gathers(types: &[u32]) -> bool {
    types.contains(&GATHER_MATERIAL) && !types.contains(&TUTORIAL_CACHE)
}

/// What the chain says was opened; `Err` with the incidents for a `gather_material` whose second incident is not known.
pub fn opened(types: &[u32]) -> Option<Result<Opened, &[u32]>> {
    let has = |set: &[u32]| types.iter().any(|t| set.contains(t));
    if !gathers(types) {
        return None;
    }
    Some(if has(&CHESTS) || has(&GOLD_CHESTS) {
        Ok(Opened::Chest)
    } else if has(&NODES) {
        Ok(Opened::Node)
    } else if has(&[PRISON_CHEST]) {
        Ok(Opened::PrisonChest)
    } else if has(&[PRISON_BIG_CHEST]) {
        Ok(Opened::PrisonBigChest)
    } else if has(&[HOARD]) {
        Ok(Opened::Hoard)
    } else {
        Err(types)
    })
}

/// The word for what was opened, for the goals that count it (`medal:` in the responder's `objective-counts.tsv`).
pub fn word(opened: Opened, types: &[u32]) -> Option<&'static str> {
    match opened {
        Opened::Node => Some("node"),
        Opened::Chest if types.contains(&FALLEN_CHEST) => Some("chest_fallen"),
        Opened::Chest => Some("chest"),
        _ => None,
    }
}

/// What the Lighthouse's chest pays for each opening; all of it saved to the character. All empty: nothing.
#[derive(Debug, Clone, Default)]
pub struct LighthouseChest {
    /// `D1_AH_LIGHTHOUSE_CHEST_Y<year>`, for each year of `D1_AH_LIGHTHOUSE_YEARS`: one of these each time.
    pub weapons: Vec<u32>,
    /// `D1_AH_LIGHTHOUSE_FIRST`: all of these each time; an emblem already held is not given again by the responder.
    pub first: Vec<u32>,
    /// `D1_AH_LIGHTHOUSE_RARE`: one of these, `D1_AH_LIGHTHOUSE_RARE_PER_CENT` of the times.
    pub rare: Vec<u32>,
    pub rare_per_cent: u64,
    /// `D1_AH_LIGHTHOUSE_STACKS`: `hash:count` or `hash:min-max`, comma-separated.
    pub stacks: Vec<(u32, u32, u32)>,
}

impl LighthouseChest {
    pub fn from_env() -> Self {
        let var = |name| std::env::var(name).unwrap_or_default();
        Self {
            // The names are spelled out: the launcher drops a `?` knob whose name it cannot find in the built host.
            weapons: year_pool(&var("D1_AH_LIGHTHOUSE_YEARS"), |year| match year {
                "2" => var("D1_AH_LIGHTHOUSE_CHEST_Y2"),
                "3" => var("D1_AH_LIGHTHOUSE_CHEST_Y3"),
                _ => String::new(),
            }),
            first: items(&var("D1_AH_LIGHTHOUSE_FIRST")),
            rare: items(&var("D1_AH_LIGHTHOUSE_RARE")),
            rare_per_cent: var("D1_AH_LIGHTHOUSE_RARE_PER_CENT").trim().parse().unwrap_or(0),
            stacks: ranges(&var("D1_AH_LIGHTHOUSE_STACKS")),
        }
    }

    pub fn is_empty(&self) -> bool {
        self.weapons.is_empty() && self.first.is_empty() && self.rare.is_empty() && self.stacks.is_empty()
    }

    /// The items and the `(item, count)` stacks of one opening.
    pub fn pays(&self, mut roll: impl FnMut() -> u64) -> (Vec<u32>, Vec<(u32, u32)>) {
        let mut out = Vec::new();
        if !self.weapons.is_empty() {
            out.push(self.weapons[(roll() % self.weapons.len() as u64) as usize]);
        }
        out.extend(&self.first);
        if !self.rare.is_empty() && roll() % 100 < self.rare_per_cent {
            out.push(self.rare[(roll() % self.rare.len() as u64) as usize]);
        }
        let stacks = self.stacks.iter().map(|&(h, min, max)| (h, min + (roll() % (u64::from(max - min) + 1)) as u32)).collect();
        (out, stacks)
    }
}

/// The weapons of the years named (comma-separated); Year 3 when none is.
fn year_pool(years: &str, list: impl Fn(&str) -> String) -> Vec<u32> {
    let years = if years.trim().is_empty() { "3" } else { years };
    years.split(',').flat_map(|year| items(&list(year.trim()))).collect()
}

fn items(list: &str) -> Vec<u32> {
    list.split(',').filter_map(|h| h.trim().parse().ok()).collect()
}

/// Entries that do not parse, or whose range is empty or starts at 0, are left out.
fn ranges(list: &str) -> Vec<(u32, u32, u32)> {
    list.split(',')
        .filter_map(|entry| {
            let (hash, count) = entry.trim().split_once(':')?;
            let (min, max) = count.split_once('-').unwrap_or((count, count));
            let (min, max) = (min.parse().ok()?, max.parse().ok()?);
            (0 < min && min <= max).then_some((hash.parse().ok()?, min, max))
        })
        .collect()
}

const TREASURE_KEY: u32 = 142_694_124;
/// Judgment, Identity, Flight.
const VARIKS_TOKENS: [u32; 3] = [1_322_081_400, 2_551_875_383, 420_519_466];

/// The report's length in bytes up to the end of the place.
const BODY_MIN: u32 = 70;
/// Places paid for between two joins at most: they come from the player's client, and nobody opens this many in one visit.
/// A client that joins again starts over, so in the end the wallet's and the stacks' own caps bound it.
pub const PLACES_MAX: usize = 256;

/// Who opened it (the player key at body bit 225) and where it stands: three floats, kept as bits, at body bits 460, 492
/// and 524. In all 119 captured reports, raids with six players among them, the opener is the player whose client sent it.
pub fn report(image: &[u8]) -> Option<([u8; 8], [u32; 3])> {
    if u32::from_le_bytes(image.get(0xD4..0xD8)?.try_into().ok()?) < BODY_MIN {
        return None;
    }
    let at = |bit| crate::state::body_bits(image, bit, 32).map(|v| v as u32);
    let place = [at(460)?, at(492)?, at(524)?];
    let real = place.iter().all(|v| f32::from_bits(*v).abs() < 20_000.0); // no world is this wide; not true for NaN
    real.then_some((crate::state::body_bits(image, 225, 64)?.to_be_bytes(), place))
}

/// `(item, count)` stacks. A small chest of the Prison: Glimmer, and by chance Strange Coins, Motes of Light, a material, a Treasure Key and a token. A chest: 37 to 50 Glimmer (the captures' range, 29 chests on three planets) and one of the
/// destination's material, two in a quarter of them; a node: one. Which material belongs to which destination is the items'
/// own naming, seen in the captures for Venus only.
pub fn pays(opened: Opened, destination: Option<Destination>, roll: u64) -> Vec<(u32, u32)> {
    let material = material_of(destination);
    let mut out = Vec::new();
    let mut count = 1;
    if opened != Opened::Node {
        out.push((GLIMMER, 37 + (roll % 14) as u32));
    }
    if opened == Opened::PrisonChest {
        // Project Golden Age's table (its docs/catalogs/raid-chest-loot.tsv): what lies in it is known, the odds are its choice.
        let bits = |at: u32, n: u64| (roll >> at) % n;
        out.extend((bits(8, 2) == 0).then(|| (STRANGE_COIN, 1 + bits(16, 3) as u32)));
        out.extend((bits(9, 2) == 0).then(|| (MOTE_OF_LIGHT, 1 + bits(24, 2) as u32)));
        let any = [Destination::Earth, Destination::Moon, Destination::Venus, Destination::Mars][bits(32, 4) as usize];
        out.extend((bits(10, 2) == 0).then(|| material_of(Some(any))).flatten().map(|m| (m, 2 + bits(40, 3) as u32)));
        // One in ten a Treasure Key, one in twenty a token: both are House of Judgment reputation when used.
        let odds = bits(48, 200);
        out.extend((odds % 10 == 9).then_some((TREASURE_KEY, 1)));
        out.extend((190..).contains(&odds).then(|| (VARIKS_TOKENS[bits(40, 3) as usize], 1)));
        return out;
    }
    if opened == Opened::Chest {
        count += u32::from((roll >> 32) % 4 == 0);
    }
    // The items' own words: "Obtained from Chests in the Dreadnaught", and Wormspore "from Thrall carcasses" there.
    let hadium = opened == Opened::Chest && destination == Some(Destination::Dreadnaught);
    out.extend(if hadium { Some(HADIUM_FLAKE) } else { material }.map(|m| (m, count)));
    out
}

/// The Strange Coins of one chest of [`PRISON_28`], after `paid` from the others of this visit: 1 or 2, the large one 1 to 4.
pub fn prison_28_coins(opened: Opened, paid: u32, roll: u64) -> u32 {
    let most = if opened == Opened::PrisonBigChest { 4 } else { 2 };
    (1 + ((roll >> 16) % most) as u32).min(PRISON_28_COINS.saturating_sub(paid).max(1))
}

/// The planetary material of `destination`. The Plaguelands have the Cosmodrome's: their nodes are its Spinmetal nodes, by
/// name and by the incident they send (3418).
pub fn material_of(destination: Option<Destination>) -> Option<u32> {
    match destination {
        Some(Destination::Earth | Destination::Plaguelands) => Some(2_882_093_969), // Spinmetal
        Some(Destination::Moon) => Some(1_797_491_610),  // Helium Filaments
        Some(Destination::Venus) => Some(2_254_123_540), // Spirit Bloom
        Some(Destination::Mars) => Some(3_242_866_270),  // Relic Iron
        Some(Destination::Dreadnaught) => Some(3_164_836_592), // Wormspore
        None => None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Each gold chest's counter in the client's incident table and its flag's byte run side by side.
    #[test]
    fn every_gold_chest_has_its_own_byte() {
        let table = include_str!("../../../../fixtures/56578/incidents-56578.tsv");
        for chest in GOLD_CHESTS {
            let aux = table.lines().map(|l| l.split('\t').collect::<Vec<_>>()).find(|f| f[0] == chest.to_string()).unwrap()[4];
            let counter: u16 = aux.split(',').nth(1).unwrap().parse().unwrap();
            assert_eq!(gold_chest_sub(&[GATHER_MATERIAL, chest]), Some(276 + counter - 352), "{chest}");
        }
        assert_eq!(gold_chest_sub(&[GATHER_MATERIAL, CHESTS[0]]), None);
    }

    #[test]
    fn a_fragment_is_known_by_its_place() {
        let all = fragments();
        let subs: std::collections::BTreeSet<u16> = all.iter().map(|f| f.0).collect();
        assert_eq!((all.len(), subs.len()), (33, 33), "a byte of its own for each");
        assert!(subs.iter().all(|s| (1081..=1130).contains(s)));
        for (i, (sub, p)) in all.iter().enumerate() {
            assert_eq!(fragment_sub([p[0] + 0.5, p[1], p[2] - 0.5]), Some(*sub));
            assert_eq!(fragment_sub([p[0], p[1], p[2] + 2.0]), None, "{sub}");
            for (other, q) in &all[..i] {
                let d = p.iter().zip(q).map(|(a, b)| (a - b).powi(2)).sum::<f32>().sqrt();
                assert!(d > 20.0 * FRAGMENT_REACH, "{sub} and {other}: {d}");
            }
        }
        assert_eq!(fragment_sub([f32::NAN; 3]), None);
    }

    /// The table against the client's own incidents: each a found thing's (payload selector 2), each with a flag of its own.
    #[test]
    fn a_dead_ghost_is_kept_by_the_account_and_a_chest_is_not() {
        assert_eq!(found(&[GATHER_MATERIAL, 2501]), Some(1225));
        assert_eq!((found(&[2501]), found(&[GATHER_MATERIAL, 3123]), found(&[GATHER_MATERIAL, 9])), (None, None, None));
        let incidents = include_str!("../../../../fixtures/56578/incidents-56578.tsv");
        let picked: std::collections::HashSet<&str> = incidents.lines().map(|l| l.split('\t').collect::<Vec<_>>()).filter(|f| f[3] == "2").map(|f| f[0]).collect();
        let table = include_str!("../../../../fixtures/56578/progression/found-flags.tsv");
        let rows: Vec<Vec<&str>> = table.lines().filter(|l| l.starts_with(|c: char| c.is_ascii_digit())).map(|l| l.split('\t').collect()).collect();
        assert_eq!(rows.len(), 104);
        assert!(rows.iter().all(|r| picked.contains(r[0])));
        assert_eq!(rows.iter().map(|r| r[2]).collect::<std::collections::HashSet<_>>().len(), 104);
        assert!(GOLD_CHESTS.iter().chain(&CHESTS).chain(&NODES).all(|t| found(&[GATHER_MATERIAL, *t]).is_none()));
    }

    #[test]
    fn the_chest_pool_holds_the_named_years_and_year_3_by_default() {
        let list = |year: &str| match year { "2" => "1,2".to_string(), "3" => "3".to_string(), _ => String::new() };
        assert_eq!(year_pool("", list), [3]);
        assert_eq!(year_pool("2", list), [1, 2]);
        assert_eq!(year_pool("2, 3", list), [1, 2, 3]);
    }

    #[test]
    fn chests_pay_glimmer_and_material_and_nodes_material() {
        assert_eq!(opened(&[1851, 3123]), Some(Ok(Opened::Chest)));
        assert_eq!(opened(&[1851, 3418]), Some(Ok(Opened::Node)));
        assert_eq!(opened(&[1851, 529]), Some(Err(&[1851, 529][..])));
        assert_eq!((opened(&[3123]), opened(&[1851, 1131])), (None, None));
        for roll in [0, 13, 14, u64::MAX, 1 << 32] {
            let chest = pays(Opened::Chest, Some(Destination::Earth), roll);
            assert_eq!(chest.iter().map(|s| s.0).collect::<Vec<_>>(), [GLIMMER, 2_882_093_969]);
            assert!((37..=50).contains(&chest[0].1) && (1..=2).contains(&chest[1].1), "{chest:?}");
        }
        assert_eq!(pays(Opened::Node, Some(Destination::Venus), 0), [(2_254_123_540, 1)]);
        let named = |race: &str| format!("container_chest_{race}").bytes().fold(0x811c_9dc5u32, |h, b| h.wrapping_mul(0x0100_0193) ^ u32::from(b));
        let table = include_str!("../../../../fixtures/56578/incidents-56578.tsv");
        for (race, index) in [("fallen", FALLEN_CHEST), ("vex", 2402), ("cabal", 2545), ("hive", 1292)] {
            assert!(table.contains(&format!("\n{index}\t{:#010x}\t", named(race))), "{race}");
        }
        assert_eq!([word(Opened::Chest, &[1851, 3451]), word(Opened::Chest, &[1851, 2402]), word(Opened::Node, &[1851, 433]), word(Opened::Hoard, &[1851, 3755])],
            [Some("chest_fallen"), Some("chest"), Some("node"), None]);
        // #1321: the Dreadnaught's Hive chest, and every destination has a material.
        assert_eq!(opened(&[1851, 1292]), Some(Ok(Opened::Chest)));
        assert_eq!(pays(Opened::Chest, Some(Destination::Dreadnaught), 0).last(), Some(&(HADIUM_FLAKE, 2)));
        assert_eq!(pays(Opened::Node, Some(Destination::Dreadnaught), 0), [(3_164_836_592, 1)], "Wormspore");
        for d in Destination::ALL {
            assert_eq!(pays(Opened::Node, Some(d), 0).len(), 1, "{d:?}");
        }
        assert_eq!(pays(Opened::Node, None, 0), []);
        // a gold chest of each planet, a dead Ghost, an orb of light
        for t in [3119, 1117, 826, 272] {
            assert_eq!(opened(&[1851, t]), Some(Ok(Opened::Chest)), "{t}");
        }
        for t in [2501, 1613] {
            assert_eq!(opened(&[1851, t]), Some(Err(&[1851, t][..])));
        }
        assert_eq!((opened(&[1851, 1742]), opened(&[1851, 1741])), (Some(Ok(Opened::PrisonChest)), Some(Ok(Opened::PrisonBigChest))));
        assert_eq!(opened(&[1851, 3755]), Some(Ok(Opened::Hoard)));
        assert_eq!(pays(Opened::PrisonChest, None, 0), [(GLIMMER, 37), (STRANGE_COIN, 1), (MOTE_OF_LIGHT, 1), (2_882_093_969, 2)]);
        assert_eq!(pays(Opened::PrisonChest, None, 7 << 8).len(), 1, "Glimmer alone");
        assert_eq!(pays(Opened::PrisonChest, None, 199 << 48 | 7 << 8).iter().map(|s| s.0).collect::<Vec<_>>(), [GLIMMER, TREASURE_KEY, VARIKS_TOKENS[(199 << 8) % 3]]);
        assert_eq!(pays(Opened::PrisonChest, None, 9 << 48 | 7 << 8).last(), Some(&(TREASURE_KEY, 1)));
    }

    #[test]
    fn the_level_28_prison_pays_three_to_seven_coins_in_any_order() {
        use Opened::{PrisonBigChest as Big, PrisonChest as Small};
        let mut totals = std::collections::BTreeSet::new();
        for order in [[Big, Small, Small], [Small, Big, Small], [Small, Small, Big]] {
            for rolls in 0..64u64 {
                let mut paid = 0;
                for (k, chest) in order.into_iter().enumerate() {
                    let n = prison_28_coins(chest, paid, (rolls >> (2 * k) & 3) << 16);
                    assert!((1..=if chest == Big { 4 } else { 2 }).contains(&n), "{order:?} {rolls}: {n}");
                    paid += n;
                }
                totals.insert(paid);
            }
        }
        assert_eq!(totals.into_iter().collect::<Vec<_>>(), [3, 4, 5, 6, 7]);
    }
}
