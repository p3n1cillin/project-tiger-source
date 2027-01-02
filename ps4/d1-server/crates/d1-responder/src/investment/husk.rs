// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//! Husk of the Pit, Eidolon Ally, Necrochasm: a weapon that eats its kind, then becomes the next one.
//!
//! What the 56578 content says: a Husk's grid level comes from a progression of its own (500 or 1000 steps), its node
//! "Cannibalism" is free and opens when that is full, and an Eidolon Ally's "Burgeoning Hunger" costs one Crux of Crota
//! (year 1) or one Essence of the Oversoul (year 3). No definition says what the weapon then becomes: the pairs below are
//! read from the items' names and their order in the item list. How often the Husks and the Crux drop is not known: ours.

use super::snapshot::{element as el, Snapshot};
use crate::rewards::{placeholders as ph, tables::tables, Rng};

/// 56578 incidents a kill report lists (`kill ... of=`), by what they were seen with in 30,164 kill reports of hosted
/// sessions: 2414 alone of the races in every Hive-only mission, and never two of the kinds below in one report.
const HIVE: u32 = 2414;
const THRALL: u32 = 3736;
const ACOLYTE: u32 = 1591;
/// Lists a Knight or a Wizard: a Knight is one that is no [`WIZARD`]. The registry's own `hive_knight` is 3631, which a yellow one lacks.
const KNIGHT: u32 = 491;
/// The registry's `hive_wizard`.
const WIZARD: u32 = 3572;
/// Some of the Wizards' kills list this, never a Knight's: a yellow one has it without [`WIZARD`].
const WIZARD_TOO: u32 = 3427;
/// An enemy with a yellow bar.
const MAJOR: u32 = 2793;
const OGRE: u32 = 153;
/// Killed with an auto rifle, which all these weapons are (seen with one in the native client).
const AUTO_RIFLE: u32 = 3056;

fn was(of: &[u32], kind: u32) -> bool {
    let wizard = of.contains(&WIZARD) || of.contains(&WIZARD_TOO);
    if kind == WIZARD { wizard } else { of.contains(&kind) && !(kind == KNIGHT && wizard) }
}

/// The progressions only kills fill (`rewards/tables/progressions.tsv`), and the kills that do.
/// With what one kill is worth: the content has the steps, not what the live service gave for a kill.
const HUNGERS: [(u32, &[u32], u32); 4] = [
    (3_063_842_802, &[HIVE, THRALL, ACOLYTE, KNIGHT, WIZARD, OGRE], 1), // r1_s2_weapons_exotic_auto_rifle0
    (3_260_692_385, &[KNIGHT], ph::HUSK_KNIGHT),                         // d15.v260.auto_rifle0_knight
    (774_953_669, &[THRALL], ph::HUSK_THRALL),                           // d15.v260.auto_rifle0_thrall
    (741_293_903, &[WIZARD], ph::HUSK_WIZARD),                           // d15.v260.auto_rifle0_wizard
];

const HUSK: u32 = 2_168_530_918;
/// The year 3 Husks: of Knights, Thrall, Wizards.
pub(super) const HUSKS_3: [u32; 3] = [2_576_945_954, 1_425_539_750, 3_783_480_580];
pub const CRUX_OF_CROTA: u32 = 398_517_733;

/// `(the weapon, the node that ends it, what it becomes)`.
const BECOMES: [(u32, u16, u32); 8] = [
    (HUSK, 1, 2_168_530_919),
    (2_168_530_919, 3, 2_809_229_973),
    (HUSKS_3[0], 1, 3_037_997_409),
    (HUSKS_3[1], 1, 593_835_141),
    (HUSKS_3[2], 1, 1_261_032_463),
    (3_037_997_409, 1, 2_228_467_481),
    (593_835_141, 1, 2_228_467_481),
    (1_261_032_463, 1, 2_228_467_481),
];

/// `count` kills whose report says `of`.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Kills {
    pub count: u32,
    pub of: Vec<u32>,
    /// Other Guardians, defeated in a Crucible match of this playlist; 0: enemies.
    pub playlist: u32,
}

/// What a grid of `progression` gains: `xp`, or for a weapon that eats, what each of `kills` it made of its kind is worth.
pub fn gain(progression: u32, xp: u32, kills: &[Kills]) -> u32 {
    let Some((_, food, worth)) = HUNGERS.iter().find(|h| h.0 == progression) else { return xp };
    kills.iter().filter(|k| k.of.contains(&AUTO_RIFLE) && food.iter().any(|f| was(&k.of, *f))).map(|k| k.count.saturating_mul(*worth)).sum()
}

/// [`gain`] for an item's element.
pub fn element_gain(e: &[u8], xp: u32, kills: &[Kills]) -> u32 {
    let grid = super::talents::item_def(el::u16_at(e, el::CONTENT)).and_then(|d| tables().grids.get(&d.talent_grid));
    grid.map_or(xp, |g| gain(g.progression, xp, kills))
}

/// What a kill may leave besides an engram: the year 1 Husk from the Blades of Crota (the yellow Knights) of Fist of Crota, a
/// year 3 one from any Ogre, for a Guardian of level 40 and 350 Light.
pub fn drop(rng: &mut Rng, of: &[u32], activity: &str, level: u32, light: impl FnOnce() -> Option<u32>) -> Option<u32> {
    let husk = if was(of, KNIGHT) && of.contains(&MAJOR) && activity == "Fist of Crota" {
        HUSK
    } else if of.contains(&OGRE) && level >= 40 && light().is_some_and(|l| l >= 350) {
        *rng.pick(&HUSKS_3)?
    } else {
        return None;
    };
    (rng.range(0, 99) < ph::HUSK_DROP_PER_CENT).then_some(husk)
}

/// The weapon `instance` becomes, now that `node` is active; `None` for every other item and node.
pub(super) fn next(weapon: u32, node: u16) -> Option<u32> {
    BECOMES.iter().find(|b| (b.0, b.1) == (weapon, node)).map(|b| b.2)
}

/// `instance` becomes `next` where it is: the same instance, so it stays equipped, as a new weapon with its own perks and no
/// experience. Its Attack stays, within what the new weapon can have.
pub(super) fn become_next(s: &mut Snapshot, instance: u64, next: u32) -> Result<(), String> {
    let content = crate::content::item_index(next).ok_or_else(|| format!("item {next} has no content index"))?;
    let def = tables().items.get(&next).ok_or_else(|| format!("item {next} is not in the item table"))?;
    let mut e = s.elements.get(&instance).cloned().ok_or_else(|| format!("instance {instance:#x} has no element"))?;
    let attack = super::infusion::value(&e).and_then(|l| crate::content::level_primary(l.round() as i32)).unwrap_or(0);
    if let Some(level) = crate::content::level_for_drop_light(attack.clamp(def.primary_min, def.primary_max)) {
        el::set_i32(&mut e, el::LEVEL, level);
        e[el::CURVE_OFFSET..el::CURVE_OFFSET + 2].fill(0);
    }
    e[el::CONTENT..el::CONTENT + 2].copy_from_slice(&content.to_le_bytes());
    e[el::GRID..el::GRID + 2].fill(0xFF);
    el::set_i32(&mut e, el::XP, 0);
    e[el::NODE_STATES..el::NODE_STATES + el::NODE_STATE_COUNT].fill(0);
    crate::rewards::item_instance::fill_absent_grid(&mut e, &crate::rewards::item_instance::ExportedIndex)
        .map_err(|e| format!("{e:#}"))?
        .ok_or_else(|| format!("item {next}: no talent grid"))?;
    s.replace_content(instance, content)?;
    s.set_element(instance, e);
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn kills(count: u32, of: &[u32]) -> Kills {
        Kills { count, of: of.to_vec(), playlist: 0 }
    }

    #[test]
    fn every_weapon_becomes_one_of_the_same_slot_and_its_node_exists() {
        for (weapon, node, next) in BECOMES {
            let (a, b) = (&tables().items[&weapon], &tables().items[&next]);
            assert_eq!(a.bucket, b.bucket, "{weapon}");
            assert!(tables().grids[&a.talent_grid].nodes.iter().any(|n| n.index == node), "{weapon}");
            assert!(crate::content::item_index(next).is_some() && b.primary_min >= a.primary_min, "{next}");
        }
        for (progression, ..) in HUNGERS {
            assert_eq!(BECOMES.iter().filter(|b| tables().grids[&tables().items[&b.0].talent_grid].progression == progression).count(), 1);
        }
    }

    #[test]
    fn a_husk_eats_its_own_kind_and_nothing_else_feeds_it() {
        let of = |husk: u32| tables().grids[&tables().items[&husk].talent_grid].progression;
        let some = [kills(2, &[2389, 2512, AUTO_RIFLE, THRALL, HIVE]), kills(1, &[AUTO_RIFLE, KNIGHT, HIVE]), kills(4, &[1261, KNIGHT, HIVE]), kills(8, &[AUTO_RIFLE, 3246, 3856])];
        assert_eq!(gain(of(HUSK), 700, &some), 3, "any Hive, with an auto rifle");
        assert_eq!(gain(of(HUSKS_3[0]), 700, &some), ph::HUSK_KNIGHT);
        assert_eq!(gain(of(HUSKS_3[1]), 700, &some), 2 * ph::HUSK_THRALL);
        assert_eq!(gain(of(HUSKS_3[2]), 700, &some), 0);
        // As a player's game reported one, 2 January; the second is as some others come.
        let wizards = [kills(2, &[2695, 2389, AUTO_RIFLE, 2512, 3572, HIVE, 491, 1864]), kills(1, &[AUTO_RIFLE, KNIGHT, 3427, HIVE])];
        assert_eq!([HUSKS_3[0], HUSKS_3[2]].map(|h| gain(of(h), 700, &wizards)), [0, 3 * ph::HUSK_WIZARD], "a Wizard's kill lists the Knights' number too");
        assert_eq!(gain(of(HUSK), 700, &[]), 0, "experience is no food");
        assert_eq!(gain(of(2_168_530_919), 700, &some), 700, "an Eidolon Ally takes experience");
    }

    #[test]
    fn a_husk_drops_from_the_blades_and_from_ogres_at_350_light() {
        let mut rng = Rng::new(3);
        let mut count = |of: &[u32], at: &str, level, light| (0..2000).filter_map(|_| drop(&mut rng, of, at, level, || Some(light))).collect::<Vec<_>>();
        // As the client reports a Blade of Crota; no plain Knight, and no yellow Wizard.
        const BLADE: [u32; 10] = [2389, 2512, 1261, MAJOR, HIVE, KNIGHT, 1864, 3072, 1395, 2086];
        let blades = count(&BLADE, "Fist of Crota", 10, 0);
        assert!((140..260).contains(&blades.len()) && blades.iter().all(|h| *h == HUSK), "{}", blades.len());
        assert!(count(&BLADE, "The Will of Crota", 40, 400).is_empty() && count(&[KNIGHT, HIVE], "Fist of Crota", 10, 0).is_empty());
        assert!(count(&[MAJOR, HIVE, KNIGHT, WIZARD], "Fist of Crota", 10, 0).is_empty());
        let ogres = count(&[OGRE], "The Will of Crota", 40, 350);
        assert!((140..260).contains(&ogres.len()) && HUSKS_3.iter().all(|h| ogres.contains(h)), "{}", ogres.len());
        assert!(count(&[OGRE], "The Will of Crota", 40, 349).is_empty() && count(&[OGRE], "The Will of Crota", 39, 400).is_empty());
    }
}
