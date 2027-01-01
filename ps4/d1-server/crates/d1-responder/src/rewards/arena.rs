// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
//! What a fight somebody calls with an item of theirs pays each player who took part (`grant .. arena=PRIZE[:summoner]`): the
//! Court of Oryx (`court:TIER`). The activity host's scripts say which it was, the host who took part.
//!
//! Known of the original (Destinypedia and guides of 2015): the first tier pays Reciprocal Runes, now and then an uncharged
//! Stolen Rune, Rare artifacts and what drops everywhere; the second the same and now and then an uncharged Antiquated Rune;
//! the third at least one Legendary artifact; whoever brought the rune gets the most, and everybody gets something. Every
//! number here is ours, and so are the chances (out of 1000).

use anyhow::{bail, Result};
use d1_loadout::model::Tier as Quality;

use super::currencies::{self, Source, GLIMMER};
use super::loot::{RewardGrant, LOW_LEVEL_MAX};
use super::store::RewardStore;
use super::tables::tables;
use super::Rng;

pub const RECIPROCAL_RUNE: u32 = 342_707_701;
/// The manifest's bucket of artifacts.
const ARTIFACTS: u32 = 434_908_299;
/// The manifest's source the runes have themselves: of the artifacts, those of the Dreadnaught's year.
const DREADNAUGHT_YEAR: u32 = 2_659_839_637;

/// Out of 1000 (open values, ours): by tier, for somebody who took part, and for the summoner.
const RECIPROCAL: [[u32; 2]; 3] = [[500, 1000], [500, 1000], [500, 1000]];
const RARE_ARTIFACT: [[u32; 2]; 3] = [[200, 400], [300, 600], [0, 0]];
const LEGENDARY_ARTIFACT: [[u32; 2]; 3] = [[0, 0], [0, 0], [500, 1000]];
const ENGRAM: [[u32; 2]; 3] = [[500, 1000], [600, 1000], [1000, 1000]];
/// Of the engrams, how many are Legendary.
const LEGENDARY_ENGRAM: [u32; 3] = [50, 100, 300];
const GLIMMER_BY_TIER: [u32; 3] = [200, 300, 500];
const XP: [u32; 3] = [1500, 2500, 4000];

/// Which fight was won.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Fight {
    Court,
}

/// `court:TIER[:summoner]`, a tier from 1 to 3.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Prize {
    pub fight: Fight,
    pub tier: u32,
    /// This player brought the item it took.
    pub summoner: bool,
}

impl Prize {
    pub fn parse(word: &str) -> Result<Prize> {
        let (won, summoner) = word.strip_suffix(":summoner").map_or((word, false), |w| (w, true));
        let tier = match won.split_once(':') {
            Some(("court", t)) => t.parse().ok().filter(|t| (1..=3).contains(t)),
            _ => None,
        };
        let Some(tier) = tier else { bail!("{word:?} is no prize (court:1 to court:3, and :summoner)") };
        Ok(Prize { fight: Fight::Court, tier, summoner })
    }

    /// The fight itself, as `investment::counts` reads it: `court:2`.
    pub fn won(&self) -> String {
        match self.fight {
            Fight::Court => format!("court:{}", self.tier),
        }
    }

    pub fn word(&self) -> String {
        self.won() + if self.summoner { ":summoner" } else { "" }
    }
}

/// Everything one player gets, but for what their runes gain (`investment::runes`).
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct Payout {
    pub stacks: Vec<(u32, u32)>,
    pub items: Vec<u32>,
    pub xp: u32,
}

/// The artifacts of this quality a class can wear at this level.
fn artifacts(quality: Quality, class: u32, level: u32) -> Vec<u32> {
    let of_the_source = |hash: u32| {
        crate::content::item_index(hash).and_then(|c| crate::tables::tables().sources.get(&c)).is_some_and(|s| s.contains(&DREADNAUGHT_YEAR))
    };
    let mut all: Vec<u32> = tables()
        .items
        .values()
        .filter(|i| i.bucket == ARTIFACTS && i.tier == quality && [class, 3].contains(&i.class_type) && i.required_level <= level && of_the_source(i.hash))
        .map(|i| i.hash)
        .collect();
    all.sort_unstable();
    all
}

pub fn payout(prize: Prize, class: u32, level: u32, rng: &mut Rng) -> Payout {
    let (t, who) = (prize.tier as usize - 1, usize::from(prize.summoner));
    let mut p = Payout { stacks: vec![(GLIMMER, GLIMMER_BY_TIER[t])], items: Vec::new(), xp: XP[t] };
    if rng.chance(RECIPROCAL[t][who]) {
        p.stacks.push((RECIPROCAL_RUNE, 1));
    }
    for (quality, chance) in [(Quality::Rare, RARE_ARTIFACT[t][who]), (Quality::Legendary, LEGENDARY_ARTIFACT[t][who])] {
        if rng.chance(chance) {
            p.items.extend(rng.pick(&artifacts(quality, class, level)));
        }
    }
    if rng.chance(ENGRAM[t][who]) {
        // Up to level 15 no better one, as everywhere (`loot.drop_chance`).
        let quality = if level <= LOW_LEVEL_MAX { Quality::Uncommon } else if rng.chance(LEGENDARY_ENGRAM[t]) { Quality::Legendary } else { Quality::Rare };
        p.items.extend(super::enemy_drops::engram(rng, quality));
    }
    p
}

/// A lot of one's own: two players paid in the same second do not draw alike.
pub fn lot(now: u64) -> u64 {
    std::hash::BuildHasher::hash_one(&std::collections::hash_map::RandomState::new(), now)
}

/// Pay `character`; the XP is returned, the store itself adds it.
pub fn grant(store: &mut dyn RewardStore, character: u64, prize: Prize, class: u32, seed: Option<u64>) -> (RewardGrant, u32) {
    let seed = seed.unwrap_or_else(|| lot(store.now()));
    let mut rng = Rng::new(seed);
    let pays = payout(prize, class, store.character_level(character), &mut rng);
    let mut g = RewardGrant { character, seed, rules: vec!["arena.prize"], ..Default::default() };
    for &(item, n) in &pays.stacks {
        g.currencies.push(currencies::grant(store, character, item, n, &Source::Activity));
    }
    for &item in &pays.items {
        match super::loot::grant_item(store, character, item, Some(rng.next_u64())) {
            Ok(one) => g.items.extend(one.items),
            Err(e) => tracing::warn!("rewards: {}'s item {item}: {e}", prize.word()),
        }
    }
    (g, pays.xp)
}

#[cfg(test)]
mod tests {
    use super::*;

    const LEVEL: u32 = 40;

    fn court(tier: u32, summoner: bool) -> Prize {
        Prize { fight: Fight::Court, tier, summoner }
    }

    fn artifacts_of(p: &Payout) -> Vec<&'static crate::rewards::tables::ItemDef> {
        p.items.iter().map(|h| &tables().items[h]).filter(|d| d.bucket == ARTIFACTS).collect()
    }

    #[test]
    fn a_prize_is_a_fight_its_tier_and_who_called_it() {
        for (word, is) in [("court:2", court(2, false)), ("court:3:summoner", court(3, true))] {
            assert_eq!((Prize::parse(word).unwrap(), is.word()), (is, word.to_string()));
        }
        assert_eq!(court(3, true).won(), "court:3");
        for bad in ["", "court", "court:0", "court:4", "court:1:2", "duel:1", ":summoner"] {
            assert!(Prize::parse(bad).is_err(), "{bad}");
        }
    }

    #[test]
    fn the_summoner_of_the_third_tier_always_has_a_legendary_artifact_of_their_class() {
        for class in 0..3 {
            for seed in 0..60 {
                let p = payout(court(3, true), class, LEVEL, &mut Rng::new(seed));
                let got = artifacts_of(&p);
                assert_eq!(got.len(), 1, "{p:?}");
                assert!(got[0].tier == Quality::Legendary && [class, 3].contains(&got[0].class_type));
                assert!(p.stacks.contains(&(RECIPROCAL_RUNE, 1)));
            }
        }
    }

    #[test]
    fn everybody_gets_something_and_the_higher_tier_and_the_summoner_more() {
        let all = |tier, summoner| (0..400).map(|s| payout(court(tier, summoner), 1, LEVEL, &mut Rng::new(s))).collect::<Vec<_>>();
        let sum = |tier, summoner| {
            let all = all(tier, summoner);
            assert!(all.iter().all(|p| p.xp > 0 && p.stacks[0].0 == GLIMMER));
            all.iter().map(|p| p.items.len() + p.stacks.len()).sum::<usize>()
        };
        for tier in 1..=3 {
            assert!(sum(tier, true) > sum(tier, false), "{tier}");
        }
        assert!(sum(3, false) > sum(1, false));
        for tier in 1..=2 {
            assert!(all(tier, true).iter().flat_map(artifacts_of).all(|a| a.tier == Quality::Rare), "{tier}");
        }
    }

    #[test]
    fn a_low_level_player_gets_nothing_they_cannot_use() {
        for seed in 0..100 {
            let p = payout(court(3, false), 0, 10, &mut Rng::new(seed));
            assert!(artifacts_of(&p).iter().all(|a| a.required_level <= 10), "{p:?}");
            assert!(p.items.iter().all(|h| tables().items[h].tier == Quality::Uncommon), "{p:?}");
        }
    }
}
