// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//! End-of-activity rewards: the one entry point activities call.
//!
//! ```text
//! rewards::grant_activity_rewards(&mut store, character, activity_hash, &outcome) -> Result<RewardGrant>
//! ```
//!
//! For streams J (strikes, raids, Crucible) and A2 (the host script bridge): call it once per
//! fireteam member when the activity ends (`activity_complete`, incident 965 in 56578's content),
//! with that member's character id, the activity's manifest hash (the hash the client launched, as
//! the activity host logs it) and an [`ActivityOutcome`]. Each member is rolled separately
//! (`loot.per_player`). Check [`super::enabled`] first; with `D1_REWARDS` unset, do not call it.
//! The grant changes the store and returns what changed; pushing it to the client (profile and
//! account deltas) is the caller's, through the existing push paths.
//!
//! What it grants:
//! - the activity's own reward list from the manifest (`loot.activity_rewards`): Legendary Marks,
//!   Strange Coins and the other stackables at the values the list states, through the wallet and
//!   weekly caps; Experience as character XP (to the store's character-level progression) and to
//!   the equipped grids; the rest (reputation and display-only lines) returned in
//!   [`RewardGrant::for_progression`] ([`super::remote::execute`] adds the reputations
//!   [`reputation_of`] names);
//! - the items the list names as themselves (Armor Core, Etheric Light, ...), once a week per
//!   character and activity (`loot.weekly_items`);
//! - a `(Weekly Bonus Remaining: N)` marker in the list limits those rewards to N a week
//!   (`loot.weekly_bonus`), and with it a Treasure of Ages line is paid as the item itself;
//! - with [`ActivityOutcome::community_page`], the community guide's Legendary Mark grants and
//!   limits for that activity instead of the list's marks (`loot.mark_limits`);
//! - the Legendary engram the Challenge of the Elders gives for certain once a week (`loot.elders_engram`);
//! - on a Guardian's first clear of a campaign mission a weapon and a piece of armour ([`super::mission_gear`]), else,
//!   with [`ActivityOutcome::roll_engrams`], end-of-activity engrams at PLACEHOLDER chances
//!   (`loot.drop_chance`): up to level [`LOW_LEVEL_MAX`] only Uncommon (the original also dropped Common, which
//!   no Cryptarch sale we have opens), above it only Rare and higher, none of those whose gear all states a required level above the Guardian's;
//!   a strike leaves more of them, its Rare ones as finished items (`loot.strike_engrams`).
//!   Their Light is rolled when they are decrypted ([`super::engrams::decrypt`]).

use anyhow::{bail, Result};
use d1_loadout::model::{Slot, Tier};

use super::currencies::{self, Granted, Source, LEGENDARY_MARKS};
use super::engrams::{band_light, candidate_pool, dropped_gear, engram_for};
use super::item_instance::ItemInstance;
use super::light::given_light;
use super::placeholders as ph;
use super::store::{CharacterId, InstanceId, Owner, Period, RewardStore};
use super::tables::tables;
use super::talent_grid::share_xp;
use super::{seed_from_env, Rng};

/// The last level before Rare and better engrams drop (community: Destinypedia "Engram").
pub const LOW_LEVEL_MAX: u32 = 15;

/// The reward display item "Experience" (its value is XP).
pub const EXPERIENCE: u32 = 3_006_793_116;
/// Treasure of Ages: a reward line that names the stackable item itself, not a display stand-in.
pub const TREASURE_OF_AGES: u32 = 2_807_593_482;
/// The reward display item "House of Judgment" and its progression (`r1_s3_factions_fallen`, the
/// vendor's in the manifest).
const HOUSE_OF_JUDGMENT: (u32, u32) = (2_759_745_988, 3_641_985_238);

/// The progression a reputation line of a reward list adds to, by its identifier.
pub fn reputation_of(display: u32) -> Option<&'static str> {
    let (shown, progression) = HOUSE_OF_JUDGMENT;
    (display == shown).then(|| tables().progressions.get(&progression).map(|p| p.identifier.as_str()))?
}

/// The `character_level` progression.
pub const CHARACTER_LEVEL: u32 = 1_716_568_313;

/// How the activity ended for one player.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct ActivityOutcome {
    /// Completed (the activity's completion, not a wipe or a quit).
    pub completed: bool,
    /// The cryptarch-guide page for this activity (e.g. `siva-crisis-heroic-strike-playlist`), when
    /// the caller knows it. Selects the community Legendary Mark grants and limits.
    pub community_page: Option<String>,
    /// Roll end-of-activity engrams at the placeholder chances.
    pub roll_engrams: bool,
    /// A fixed seed for this grant; otherwise `D1_REWARDS_SEED` or the time.
    pub seed: Option<u64>,
}

/// What a grant changed.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct RewardGrant {
    pub activity: u32,
    pub character: CharacterId,
    pub seed: u64,
    pub currencies: Vec<Granted>,
    pub items: Vec<InstanceId>,
    /// `(progression hash, amount)` added to the store.
    pub progressions: Vec<(u32, u32)>,
    /// `(display item, value)` lines this module does not apply (reputation, markers): for stream C.
    pub for_progression: Vec<(u32, u32)>,
    /// Grid items that gained XP: `(instance, levels gained)`.
    pub item_xp: Vec<(InstanceId, u32)>,
    /// Weekly bonus left after this grant, when the activity has a weekly bonus marker.
    pub weekly_bonus_left: Option<u32>,
    pub rules: Vec<&'static str>,
}

fn note(rules: &mut Vec<&'static str>, r: &'static str) {
    if !rules.contains(&r) {
        rules.push(r);
    }
}

/// F49: the class's special weapon from A Guardian Rises' loot cache (Fight through the Wall), the
/// quality-0 tutorial items beside the Khvostov 7G-02 (content 3598) in 56578's item table:
/// Titan the Preacher Mk. 20 shotgun (3605), Hunter the Calcutta-LR2 sniper rifle (3606), both seen
/// in launch-day recordings (notes/a-guardian-rises-timeline.md, row 5c). The Warlock's Tengoku FR2
/// fusion rifle (3599) is the set's remaining special weapon: INFERRED, no recording yet.
pub fn tutorial_special_weapon(class_type: u32) -> Option<u32> {
    match class_type {
        0 => Some(0xC941_04A0),
        1 => Some(0x3DDE_17F4),
        2 => Some(0x4C9E_B9C3),
        _ => None,
    }
}

/// The item level a tutorial grant takes from `D1_STARTER_ITEM_LEVEL` (`knob`): below level 40 only.
pub(crate) fn tutorial_starter_level(item_hash: u32, character_level: u32, knob: Option<i32>) -> Option<i32> {
    knob.filter(|_| character_level < 40 && (0..3).any(|class| tutorial_special_weapon(class) == Some(item_hash)))
}

/// `D1_ITEM_LIGHT_BANDS` (`hash:min-max`, comma-separated): the Light range of an item the manifest gives none.
fn light_band(list: &str, item_hash: u32) -> Option<(u32, u32)> {
    list.split(',').find_map(|entry| {
        let (hash, band) = entry.trim().split_once(':')?;
        let (min, max) = band.split_once('-')?;
        let (min, max) = (min.parse().ok()?, max.parse().ok()?);
        (hash.parse() == Ok(item_hash) && 0 < min && min <= max).then_some((min, max))
    })
}

/// F49: one named item, as the live host's push answered the client's `tutorial_weapon_special` (live capture, 685 s). At the
/// item's own lowest Light (`ItemInstance::roll` clamps); with `D1_DROP_LIGHT` at the Guardian's: below level 40 at what its
/// level gives, from there at the Light of the equipped gear or a little above ([`given_light`]).
pub fn grant_item(store: &mut dyn RewardStore, character: CharacterId, item_hash: u32, seed: Option<u64>) -> Result<RewardGrant> {
    let seed = seed.unwrap_or_else(|| super::seed_from_env(store.now()));
    let id = store.new_instance_id();
    let mut rng = Rng::new(seed);
    let mut item = ItemInstance::roll(id, item_hash, 0, &mut rng)?;
    let level = store.character_level(character);
    let band = std::env::var("D1_ITEM_LIGHT_BANDS").ok().and_then(|list| light_band(&list, item_hash));
    if let Some((min, max)) = band {
        item.primary = Rng::new(seed.rotate_left(32) ^ u64::from(item_hash)).range(min, max);
    } else if let Some(starter) = tutorial_starter_level(item_hash, level, crate::content::starter_item_level()) {
        // The Light whose element level is the starter level.
        item.primary = crate::content::level_primary(starter).unwrap_or(item.primary);
    } else if crate::content::drop_light_enabled() {
        if let Some(content) = crate::content::item_index(item_hash) {
            // Below level 40 what drops at the Guardian's level drops with that level's Attack or Defense (`engram.level_band`).
            let band = if level < 40 { crate::content::level_primary(level as i32).and_then(|l| band_light(item_hash, l, level)) } else { None };
            // What the Guardian wears carries it further, as far as the item itself goes: a first white one stops at 30 or 35.
            let worn = |b: u32| b.max(store.gear_light().unwrap_or(0).min(tables().items.get(&item_hash).map_or(0, |d| d.primary_max)));
            item.primary = band.map(worn).unwrap_or_else(|| crate::content::band_drop_light(content, item.primary, level, || store.gear_light()));
            let def = tables().items.get(&item_hash).filter(|d| level >= 40 && d.primary_max > 0);
            if let Some((def, basis)) = def.zip(store.gear_light()) {
                item.primary = given_light(&mut rng, basis, def);
            }
        }
    }
    store.put_item(character, item);
    Ok(RewardGrant { character, seed, items: vec![id], rules: vec!["item.named"], ..Default::default() })
}

/// The Challenge of the Elders' two playlist entries `(without a reward list, with it)`: name, level and rules are the same, and
/// which one the client launches depends on the week.
const CHALLENGE_OF_THE_ELDERS: (u32, u32) = (0xf790_34a8, 0x63c6_2a1a);

/// The two strike playlists of Rise of Iron, SIVA Crisis and its Heroic: a playlist's grant goes under its own hash.
const SIVA_CRISIS: [u32; 2] = [0x5A75_F57D, 0x33E4_854F];
const SKELETON_KEY: u32 = 614_056_762;
/// `loot.strike_key`: two players' counts put together, see the rule.
const STRIKE_KEY_PER_MILLE: u32 = 235;

/// Grant one player's rewards for an activity. See the module documentation.
pub fn grant_activity_rewards(store: &mut dyn RewardStore, character: CharacterId, activity_hash: u32, outcome: &ActivityOutcome) -> Result<RewardGrant> {
    let t = tables();
    let (bare, listed) = CHALLENGE_OF_THE_ELDERS;
    let activity_hash = if activity_hash == bare { listed } else { activity_hash };
    let Some(activity) = t.activities.get(&activity_hash) else { bail!("activity {activity_hash} is not in the manifest table") };
    let seed = outcome.seed.unwrap_or_else(|| seed_from_env(store.now()));
    let mut rng = Rng::new(seed ^ u64::from(activity_hash) ^ character.rotate_left(17));
    let mut g = RewardGrant { activity: activity_hash, character, seed, ..RewardGrant::default() };
    if !outcome.completed {
        return Ok(g);
    }
    note(&mut g.rules, "loot.per_player");
    note(&mut g.rules, "loot.activity_rewards");

    let account = Owner::Account(store.account_of(character));
    let bonus_key = format!("activity.{activity_hash}.bonus");
    let bonus_limit = activity.rewards.iter().find_map(|(h, _)| t.weekly_bonus.get(h).copied());
    let bonus_open = match bonus_limit {
        Some(n) => {
            note(&mut g.rules, "loot.weekly_bonus");
            let used = store.counter(account, &bonus_key, Period::Weekly);
            if used < n {
                store.add_counter(account, &bonus_key, Period::Weekly, 1);
            }
            g.weekly_bonus_left = Some(n.saturating_sub(used + 1).min(n));
            used < n
        }
        None => true,
    };

    let community: Vec<_> = outcome
        .community_page
        .as_deref()
        .map(|p| t.mark_limits.iter().filter(|m| m.activity == p).collect())
        .unwrap_or_default();

    // #1887: a list that names the item itself has no weekly marker, and paid on every clear it
    // would over-pay.
    // Once a week is our choice, not the game's data: most of its other repeat limits are
    // weekly (the '(Weekly Bonus Remaining: N)' markers, the raid loot lockouts); some Mark limits are daily.
    // The week is used by any item placed: one that found its stack full then is not paid later that week.
    let items_key = format!("activity.{activity_hash}.items");
    let items_open = store.counter(Owner::Character(character), &items_key, Period::Weekly) == 0;
    let mut items_paid = false;

    for (display, value) in &activity.rewards {
        if t.weekly_bonus.contains_key(display) {
            continue;
        }
        if *display == EXPERIENCE {
            if *value > 0 {
                store.add_progression(character, CHARACTER_LEVEL, *value);
                g.progressions.push((CHARACTER_LEVEL, *value));
                note(&mut g.rules, "grid.xp_share");
                for (id, levels, _) in share_xp(store, character, *value)? {
                    g.item_xp.push((id, levels));
                }
            }
            continue;
        }
        // #1285: with a weekly marker, as part of that bonus. The lists without one (the week's Crucible
        // playlist, Iron Banner) pay it once a week, as they do the other items they name.
        let treasure = (*display == TREASURE_OF_AGES && bonus_limit.is_some()).then_some(display);
        match t.reward_display.get(display).or(treasure) {
            Some(item) if *value > 0 => {
                note(&mut g.rules, "loot.display_map");
                if *item == LEGENDARY_MARKS && !community.is_empty() {
                    continue;
                }
                if !bonus_open {
                    continue;
                }
                let r = currencies::grant(store, character, *item, *value, &Source::Activity);
                for x in &r.rules {
                    note(&mut g.rules, x);
                }
                g.currencies.push(r);
            }
            _ if *value > 0 && t.items.get(display).is_some_and(|d| !d.instanced) => {
                note(&mut g.rules, "loot.weekly_items");
                if !items_open {
                    continue;
                }
                let r = currencies::grant(store, character, *display, *value, &Source::Activity);
                for x in &r.rules {
                    note(&mut g.rules, x);
                }
                items_paid |= r.granted > 0;
                g.currencies.push(r);
            }
            _ => g.for_progression.push((*display, *value)),
        }
    }

    if items_paid {
        store.add_counter(Owner::Character(character), &items_key, Period::Weekly, 1);
    }

    for m in community {
        note(&mut g.rules, "loot.mark_limits");
        let owner = if m.account { account } else { Owner::Character(character) };
        let (period, key) = match m.period.as_str() {
            "daily" => (Period::Daily, format!("marks.{}.{}.daily", m.activity, m.marks)),
            "weekly" => (Period::Weekly, format!("marks.{}.{}.weekly", m.activity, m.marks)),
            _ => (Period::Forever, String::new()),
        };
        if let Some(limit) = m.limit {
            if store.counter(owner, &key, period) >= limit {
                continue;
            }
            store.add_counter(owner, &key, period, 1);
        }
        let r = currencies::grant(store, character, LEGENDARY_MARKS, m.marks, &Source::Activity);
        for x in &r.rules {
            note(&mut g.rules, x);
        }
        g.currencies.push(r);
    }

    g.items = super::mission_gear::first_clear(store, character, activity_hash, &mut rng);
    if !g.items.is_empty() {
        note(&mut g.rules, "loot.mission_gear");
    } else if outcome.roll_engrams {
        note(&mut g.rules, "loot.drop_chance");
        let slots = [Slot::Primary, Slot::Special, Slot::Heavy, Slot::Head, Slot::Arms, Slot::Chest, Slot::Legs, Slot::ClassItem];
        let level = store.character_level(character);
        // #1395: the level split (Destinypedia "Engram", see `loot.drop_chance`).
        let low = level <= LOW_LEVEL_MAX;
        let mut rolls = if low { vec![(Tier::Uncommon, ph::LOW_LEVEL_ENGRAM_PER_MILLE)] } else { ph::ACTIVITY_ENGRAM_PER_MILLE.to_vec() };
        if activity.is_strike() {
            note(&mut g.rules, "loot.strike_engrams");
            let certain = rng.range(ph::STRIKE_RARE_ENGRAMS.0, ph::STRIKE_RARE_ENGRAMS.1);
            let of = |(tier, chance): (Tier, u32)| match tier {
                Tier::Uncommon | Tier::Rare => vec![(tier, 1000); certain as usize],
                Tier::Legendary => vec![(tier, chance); ph::STRIKE_LEGENDARY_ENGRAMS],
                _ => vec![(tier, chance)],
            };
            rolls = rolls.into_iter().flat_map(of).collect();
        }
        for (tier, chance) in &rolls {
            if !rng.chance(*chance) {
                continue;
            }
            if *tier == Tier::Rare && activity.is_strike() {
                if let Some(item) = dropped_gear(&mut rng, *tier, store.class_type(character), level) {
                    let seed = rng.next_u64();
                    g.items.extend(grant_item(store, character, item, Some(seed))?.items);
                }
                continue;
            }
            let slot = *rng.pick(&slots).expect("slots");
            let Some(engram) = engram_for(*tier, slot.bucket_hash()) else { continue };
            // #1395: checked after the draws, so a level that passes rolls what it always did.
            if !low {
                let (pool, _) = candidate_pool(*tier, slot.bucket_hash(), store.class_type(character));
                // No pool, or no stated level (the Rare engrams), holds nothing back.
                if pool.iter().map(|h| t.items[h].required_level).filter(|n| *n > 0).min().is_some_and(|n| n > level) {
                    continue;
                }
            }
            let id = store.new_instance_id();
            store.put_item(character, ItemInstance::roll(id, engram, 0, &mut rng)?);
            g.items.push(id);
        }
        // #1887: beside what the roll gave.
        let week = "elders.engram";
        if activity_hash == listed && store.counter(account, week, Period::Weekly) == 0 {
            if let Some(engram) = super::enemy_drops::engram(&mut rng, Tier::Legendary) {
                note(&mut g.rules, "loot.elders_engram");
                store.add_counter(account, week, Period::Weekly, 1);
                let id = store.new_instance_id();
                store.put_item(character, ItemInstance::roll(id, engram, 0, &mut rng)?);
                g.items.push(id);
            }
        }
    }
    if SIVA_CRISIS.contains(&activity_hash) {
        note(&mut g.rules, "loot.strike_key");
        if rng.chance(STRIKE_KEY_PER_MILLE) {
            g.currencies.push(currencies::grant(store, character, SKELETON_KEY, 1, &Source::Activity));
        }
    }
    Ok(g)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::rewards::store::MemoryStore;

    #[test]
    fn a_listed_light_band_is_read_for_its_item_only() {
        let list = "7:310-400, 8:5-5,9:0-4,10:9-2";
        assert_eq!(light_band(list, 7), Some((310, 400)));
        assert_eq!(light_band(list, 8), Some((5, 5)));
        assert_eq!([light_band(list, 9), light_band(list, 10), light_band(list, 11)], [None; 3]);
    }
    use d1_loadout::model::Tier;

    const ACCOUNT: u64 = 0xD100_0000_0000_0001;
    const CHARACTER: u64 = 0xD100_0000_0000_0101;
    /// A Guardian Rises (the manifest's row for the story mission: reward list "XP Bonus" only).
    const AGR: u32 = 1_846_390_409;

    fn store() -> MemoryStore {
        let mut s = MemoryStore::with_character(ACCOUNT, CHARACTER, 0, 40);
        s.now = 1_477_990_800;
        s
    }

    fn activity_with(display: u32) -> u32 {
        let mut v: Vec<_> = tables().activities.values().filter(|a| a.rewards.iter().any(|(h, v)| *h == display && *v > 0)).map(|a| a.hash).collect();
        v.sort();
        v[0]
    }

    #[test]
    fn the_starter_level_is_for_tutorial_grants_below_40() {
        let tutorial = tutorial_special_weapon(1).unwrap();
        assert_eq!(tutorial_starter_level(tutorial, 3, Some(1)), Some(1));
        assert_eq!(tutorial_starter_level(tutorial, 40, Some(1)), None);
        assert_eq!(tutorial_starter_level(tutorial, 3, None), None);
        assert_eq!(tutorial_starter_level(crate::rewards::ARCADIA_CLASS_JUMPSHIP, 3, Some(1)), None);
    }

    /// What `item` comes with when it is given by name to a Guardian of `level` in gear of `gear_light`, over 50 seeds.
    fn given(level: u32, item: u32, gear_light: Option<u32>) -> Vec<u32> {
        let _env = crate::ENV_LOCK.lock().unwrap_or_else(|e| e.into_inner());
        let saved = std::env::var_os("D1_DROP_LIGHT");
        std::env::set_var("D1_DROP_LIGHT", "1");
        let light = |seed| {
            let mut s = MemoryStore { gear_light, ..MemoryStore::with_character(ACCOUNT, CHARACTER, 0, level) };
            let g = grant_item(&mut s, CHARACTER, item, Some(seed)).unwrap();
            s.item(g.items[0]).unwrap().primary
        };
        let got: std::collections::BTreeSet<u32> = (0..50).map(light).collect();
        match saved {
            Some(v) => std::env::set_var("D1_DROP_LIGHT", v),
            None => std::env::remove_var("D1_DROP_LIGHT"),
        }
        got.into_iter().collect()
    }

    /// `D1_DROP_LIGHT`: a finished item comes at the Light of a level 40 Guardian's gear or up to 4 above, within its own range.
    #[test]
    fn a_named_item_follows_the_guardians_light() {
        const IMAGO_LOOP: u32 = 3_052_681_344; // 300 to 400
        const OVERSOUL_EDICT: u32 = 868_574_327; // year 1's: 140
        assert_eq!(given(40, IMAGO_LOOP, Some(350)), [350, 351, 352, 353, 354]);
        assert_eq!(given(40, IMAGO_LOOP, Some(290)), [300, 301, 302, 303, 304]);
        assert_eq!(given(40, IMAGO_LOOP, None), [300]);
        assert_eq!(given(40, OVERSOUL_EDICT, Some(350)), [140]);
    }

    /// Below level 40 it has what its level gives, or what the Guardian wears where that is more, up to the item's own limit (a level 4
    /// Hunter in gear of 26 got white gear of 10: a tester's report, 2 January 2027).
    #[test]
    fn a_named_item_below_level_40_has_its_bands_attack() {
        const RARE_WEAPON: u32 = 12_469_152; // from level 27 on 160 to 270, from 36 on 210 to 360
        let of_level = |level: i32, min, max| [crate::content::level_primary(level).unwrap().clamp(min, max)];
        assert_eq!(given(27, RARE_WEAPON, Some(100)), of_level(27, 160, 270));
        assert_eq!(given(36, RARE_WEAPON, Some(100)), of_level(36, 210, 360));
        const WHITE_ARMOUR: u32 = 656_915_329; // 10 to 30, at level 4 20
        assert_eq!([26, 90].map(|gear| given(4, WHITE_ARMOUR, Some(gear))), [[26], [30]]);
        assert_eq!(given(4, WHITE_ARMOUR, Some(8)), [20]);
    }

    #[test]
    fn the_loot_cache_grants_the_classs_tutorial_special_weapon() {
        // F49: Titan the Preacher Mk. 20, Hunter the Calcutta-LR2, Warlock the Tengoku FR2 (inferred).
        assert_eq!(
            (0..4).map(tutorial_special_weapon).collect::<Vec<_>>(),
            vec![Some(0xC941_04A0), Some(0x3DDE_17F4), Some(0x4C9E_B9C3), None]
        );
        for class in 0..3 {
            let mut s = store();
            let item = tutorial_special_weapon(class).unwrap();
            let g = grant_item(&mut s, CHARACTER, item, Some(1)).unwrap();
            assert_eq!(g.items.len(), 1, "class {class}");
            let inst = s.item(g.items[0]).unwrap();
            assert_eq!(inst.item_hash, item);
            assert!(s.items_of(CHARACTER).contains(&g.items[0]));
        }
    }

    #[test]
    fn an_unfinished_activity_grants_nothing() {
        let mut s = store();
        let g = grant_activity_rewards(&mut s, CHARACTER, AGR, &ActivityOutcome::default()).unwrap();
        assert!(g.currencies.is_empty() && g.items.is_empty() && g.progressions.is_empty());
        assert!(grant_activity_rewards(&mut s, CHARACTER, 1, &ActivityOutcome::default()).is_err());
    }

    #[test]
    fn the_manifest_reward_list_is_granted() {
        let mut s = store();
        let a = activity_with(3_510_203_897); // a "Legendary Marks" line
        let want: u32 = tables().activities[&a].rewards.iter().filter(|(h, _)| *h == 3_510_203_897).map(|(_, v)| v).sum();
        let done = ActivityOutcome { completed: true, seed: Some(1), ..Default::default() };
        let g = grant_activity_rewards(&mut s, CHARACTER, a, &done).unwrap();
        assert_eq!(s.quantity(Owner::Account(ACCOUNT), LEGENDARY_MARKS), want);
        assert!(g.rules.contains(&"loot.display_map"));
    }

    #[test]
    fn listed_items_are_paid_again_after_the_weekly_reset() {
        let mut s = store();
        let core = 1_904_384_474; // Armor Core
        let a = activity_with(core);
        let done = ActivityOutcome { completed: true, seed: Some(1), ..Default::default() };
        let mut have = Vec::new();
        for wait in [0, 0, 7 * 86_400] {
            s.now += wait;
            grant_activity_rewards(&mut s, CHARACTER, a, &done).unwrap();
            have.push(s.quantity(Owner::Character(CHARACTER), core));
        }
        assert_eq!(have, [1, 1, 2]);
    }

    #[test]
    fn a_siva_crisis_strike_gives_a_skeleton_key_now_and_then() {
        let keys = |activity: u32| {
            (0..1000)
                .filter(|seed| {
                    let mut s = store();
                    grant_activity_rewards(&mut s, CHARACTER, activity, &ActivityOutcome { completed: true, seed: Some(*seed), ..Default::default() }).unwrap();
                    s.quantity(Owner::Character(CHARACTER), SKELETON_KEY) == 1
                })
                .count()
        };
        for playlist in SIVA_CRISIS {
            assert!((190..280).contains(&keys(playlist)), "{playlist:#x}");
        }
        assert_eq!(keys(AGR), 0);
    }

    #[test]
    fn a_full_stack_does_not_use_up_the_week() {
        let mut s = store();
        let key = SKELETON_KEY;
        let a = activity_with(key);
        let me = Owner::Character(CHARACTER);
        let full = tables().items[&key].max_stack;
        s.set_quantity(me, key, full);
        let done = ActivityOutcome { completed: true, seed: Some(1), ..Default::default() };
        grant_activity_rewards(&mut s, CHARACTER, a, &done).unwrap();
        s.set_quantity(me, key, full - 1);
        grant_activity_rewards(&mut s, CHARACTER, a, &done).unwrap();
        assert_eq!(s.quantity(me, key), full);
    }

    #[test]
    fn experience_feeds_the_character_and_the_equipped_grids() {
        let mut s = store();
        let a = activity_with(EXPERIENCE);
        let xp: u32 = tables().activities[&a].rewards.iter().filter(|(h, _)| *h == EXPERIENCE).map(|(_, v)| v).sum();
        let rifle = tables().items.values().filter(|d| d.talent_grid != 0 && d.instanced && Slot::from_bucket_hash(d.bucket) == Some(Slot::Primary)).map(|d| d.hash).min().unwrap();
        let id = s.new_instance_id();
        s.put_item(CHARACTER, ItemInstance::roll(id, rifle, 300, &mut Rng::new(2)).unwrap());
        s.equip(CHARACTER, id);
        let g = grant_activity_rewards(&mut s, CHARACTER, a, &ActivityOutcome { completed: true, seed: Some(2), ..Default::default() }).unwrap();
        assert_eq!(s.progression(CHARACTER, CHARACTER_LEVEL), xp);
        assert_eq!(s.item(id).unwrap().grid.as_ref().unwrap().xp, xp * ph::XP_SHARE_PER_MILLE / 1000);
        assert_eq!(g.item_xp.len(), 1);
    }

    #[test]
    fn both_entries_of_the_challenge_of_the_elders_share_one_weekly_bonus() {
        let (mut s, (bare, listed)) = (store(), CHALLENGE_OF_THE_ELDERS);
        let done = ActivityOutcome { completed: true, seed: Some(3), ..Default::default() };
        let mut left = |a| grant_activity_rewards(&mut s, CHARACTER, a, &done).unwrap().weekly_bonus_left;
        assert_eq!([left(bare), left(listed), left(bare), left(bare)], [Some(2), Some(1), Some(0), Some(0)]);
    }

    /// #1887: whichever of its two entries is played, and in the next week again.
    #[test]
    fn the_challenge_of_the_elders_gives_a_legendary_engram_once_a_week() {
        let (mut s, (bare, listed)) = (store(), CHALLENGE_OF_THE_ELDERS);
        let mut certain = |a, seed, wait| {
            s.now += wait;
            let g = grant_activity_rewards(&mut s, CHARACTER, a, &ActivityOutcome { completed: true, roll_engrams: true, seed: Some(seed), ..Default::default() }).unwrap();
            let legendary = g.items.iter().map(|id| &tables().items[&s.item(*id).unwrap().item_hash]).any(|d| d.is_engram() && d.tier == Tier::Legendary);
            let named = g.rules.contains(&"loot.elders_engram");
            assert!(legendary || !named);
            named
        };
        assert_eq!([certain(bare, 1, 0), certain(listed, 2, 0), certain(bare, 3, 0)], [true, false, false]);
        assert_eq!([certain(listed, 4, 7 * 86_400), certain(bare, 5, 0)], [true, false]);
        assert!((0..40).all(|seed| !certain(AGR, seed, 7 * 86_400)), "no other activity");
    }

    #[test]
    fn a_weekly_bonus_runs_out() {
        let t = tables();
        let (a, n) = t
            .activities
            .values()
            .filter_map(|a| {
                let n = a.rewards.iter().find_map(|(h, _)| t.weekly_bonus.get(h).copied())?;
                a.rewards.iter().any(|(h, v)| *v > 0 && t.reward_display.contains_key(h)).then_some((a.hash, n))
            })
            .min()
            .unwrap();
        let mut s = store();
        let done = ActivityOutcome { completed: true, seed: Some(3), ..Default::default() };
        let mut granted_runs = 0;
        for _ in 0..n + 2 {
            let g = grant_activity_rewards(&mut s, CHARACTER, a, &done).unwrap();
            if g.currencies.iter().any(|c| c.requested > 0) {
                granted_runs += 1;
            }
        }
        assert_eq!(granted_runs, n, "activity {a}: bonus limit {n}");
        s.now += 7 * 86_400;
        let g = grant_activity_rewards(&mut s, CHARACTER, a, &done).unwrap();
        assert!(g.currencies.iter().any(|c| c.requested > 0), "a new week reopens the bonus");
    }

    #[test]
    fn a_treasure_of_ages_comes_once_a_week() {
        // #1285: the Earth and Moon weekly story playlist.
        let mut s = store();
        let done = ActivityOutcome { completed: true, seed: Some(1), ..Default::default() };
        let held = |s: &MemoryStore| (s.quantity(Owner::Account(ACCOUNT), LEGENDARY_MARKS), s.quantity(Owner::Character(CHARACTER), TREASURE_OF_AGES));
        grant_activity_rewards(&mut s, CHARACTER, 24_471_899, &done).unwrap();
        assert_eq!(held(&s), (20, 1));
        let g = grant_activity_rewards(&mut s, CHARACTER, 24_471_899, &done).unwrap();
        assert!(g.currencies.is_empty());
        assert_eq!(held(&s), (20, 1));
        // Combined Arms and Mayhem Rumble as the week's Crucible playlist: no marker, once a week each.
        for (playlist, n) in [(468_325_937, 2), (468_325_937, 2), (2_877_811_433, 3), (2_877_811_433, 3)] {
            grant_activity_rewards(&mut s, CHARACTER, playlist, &done).unwrap();
            assert_eq!(held(&s).1, n, "{playlist}");
        }
        s.now += 7 * 86_400;
        grant_activity_rewards(&mut s, CHARACTER, 2_877_811_433, &done).unwrap();
        assert_eq!(held(&s).1, 4, "a new week");
        // The client has a place for it, so the adapter delivers it rather than keeping it.
        assert!(crate::content::item_index(TREASURE_OF_AGES).and_then(crate::content::bucket_of).is_some());
    }

    #[test]
    fn community_mark_limits_apply_per_period() {
        let mut s = store();
        let a = activity_with(3_510_203_897);
        let page = "siva-crisis-heroic-strike-playlist";
        let row = tables().mark_limits.iter().find(|m| m.activity == page).unwrap();
        let done = ActivityOutcome { completed: true, community_page: Some(page.into()), seed: Some(4), ..Default::default() };
        let mut marks = 0;
        for _ in 0..row.limit.unwrap() + 3 {
            let g = grant_activity_rewards(&mut s, CHARACTER, a, &done).unwrap();
            marks += g.currencies.iter().filter(|c| c.item == LEGENDARY_MARKS).map(|c| c.granted).sum::<u32>();
        }
        assert_eq!(marks, row.marks * row.limit.unwrap());
    }

    #[test]
    fn engram_drops_are_seeded_and_per_player() {
        let a = activity_with(3_510_203_897);
        let roll = |seed: u64, character: u64| {
            let mut s = MemoryStore::with_character(ACCOUNT, character, 1, 40);
            crate::rewards::mission_gear::first_clear(&mut s, character, a, &mut Rng::new(0)); // a later clear
            let o = ActivityOutcome { completed: true, roll_engrams: true, seed: Some(seed), ..Default::default() };
            let g = grant_activity_rewards(&mut s, character, a, &o).unwrap();
            g.items.iter().map(|id| s.item(*id).unwrap().item_hash).collect::<Vec<_>>()
        };
        assert_eq!(roll(9, CHARACTER), roll(9, CHARACTER), "same seed, same drops");
        let mut differs = false;
        let mut any = 0;
        for seed in 0..64 {
            let a = roll(seed, CHARACTER);
            any += a.len();
            differs |= a != roll(seed, CHARACTER + 1);
            for h in a {
                assert!(tables().items[&h].is_engram());
            }
        }
        assert!(any > 0 && differs, "drops never varied between players");
    }

    /// #1395: what comes at the end depends on the kind of activity too: a strike's boss leaves 2 to 5 Rare items, finished ones, with Ghosts and artifacts among them.
    #[test]
    fn a_strike_leaves_more_engrams_than_a_story_mission() {
        let tiers = |activity: u32, level: u32, seed: u64| {
            let mut s = MemoryStore::with_character(ACCOUNT, CHARACTER, 0, level);
            crate::rewards::mission_gear::first_clear(&mut s, CHARACTER, activity, &mut Rng::new(0)); // a later clear
            let o = ActivityOutcome { completed: true, roll_engrams: true, seed: Some(seed), ..Default::default() };
            let g = grant_activity_rewards(&mut s, CHARACTER, activity, &o).unwrap();
            g.items.iter().map(|id| tables().items[&s.item(*id).unwrap().item_hash].tier).collect::<Vec<_>>()
        };
        let siva_crisis = 1_517_679_997;
        let mut numbers = std::collections::BTreeSet::new();
        let mut buckets = std::collections::BTreeSet::new();
        for seed in 0..200 {
            let mut s = MemoryStore::with_character(ACCOUNT, CHARACTER, 0, 40);
            let o = ActivityOutcome { completed: true, roll_engrams: true, seed: Some(seed), ..Default::default() };
            for id in grant_activity_rewards(&mut s, CHARACTER, siva_crisis, &o).unwrap().items {
                let d = &tables().items[&s.item(id).unwrap().item_hash];
                if d.tier == Tier::Rare {
                    assert!(!d.is_engram() && d.fits_class(0), "{d:?}");
                    buckets.insert(d.bucket);
                }
            }
            let of = |v: &[Tier], t: Tier| v.iter().filter(|x| **x == t).count();
            let strike = tiers(siva_crisis, 40, seed);
            numbers.insert(of(&strike, Tier::Rare));
            assert!(of(&strike, Tier::Legendary) <= 3 && of(&strike, Tier::Uncommon) == 0, "{strike:?}");
            let low = tiers(siva_crisis, 10, seed);
            assert!((2..=5).contains(&low.len()) && low.iter().all(|t| *t == Tier::Uncommon), "{low:?}");
            assert!(tiers(AGR, 2, seed).len() <= 1, "a story mission");
        }
        assert_eq!(numbers.into_iter().collect::<Vec<_>>(), [2, 3, 4, 5]);
        assert_eq!(buckets.len(), 10, "three weapons, five of armour, a Ghost, an artifact");
    }

    #[test]
    fn engram_tiers_follow_the_guardians_level() {
        // #1395
        let a = activity_with(3_510_203_897);
        let slots = [Slot::Primary, Slot::Special, Slot::Heavy, Slot::Head, Slot::Arms, Slot::Chest, Slot::Legs, Slot::ClassItem];
        let (mut low, mut high) = (Vec::new(), Vec::new());
        for seed in 0..512 {
            let drops = |level: u32| {
                let mut s = MemoryStore::with_character(ACCOUNT, CHARACTER, 0, level);
                crate::rewards::mission_gear::first_clear(&mut s, CHARACTER, a, &mut Rng::new(0)); // a later clear
                let o = ActivityOutcome { completed: true, roll_engrams: true, seed: Some(seed), ..Default::default() };
                let g = grant_activity_rewards(&mut s, CHARACTER, a, &o).unwrap();
                g.items.iter().map(|id| s.item(*id).unwrap().item_hash).collect::<Vec<_>>()
            };
            // The draws from before the level rule.
            let mut rng = Rng::new(seed ^ u64::from(a) ^ CHARACTER.rotate_left(17));
            let mut ungated = Vec::new();
            for (tier, chance) in ph::ACTIVITY_ENGRAM_PER_MILLE {
                if !rng.chance(*chance) {
                    continue;
                }
                let slot = *rng.pick(&slots).unwrap();
                if let Some(engram) = engram_for(*tier, slot.bucket_hash()) {
                    ItemInstance::roll(1, engram, 0, &mut rng).unwrap();
                    ungated.push(engram);
                }
            }
            assert_eq!(drops(40), ungated, "seed {seed}");
            for level in [1, 15] {
                let d = drops(level);
                assert!(d.len() <= 1, "seed {seed}");
                low.extend(d);
            }
            high.extend(drops(16));
        }
        let tier = |h: &u32| tables().items[h].tier;
        assert!(!low.is_empty() && low.iter().all(|h| matches!(tier(h), Tier::Common | Tier::Uncommon)));
        assert!(!high.is_empty() && high.iter().all(|h| !matches!(tier(h), Tier::Common | Tier::Uncommon)));
    }
}
