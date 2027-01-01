// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
//! The runes of the Court of Oryx: one is taken when it is presented at a statue ([`spend`]), and a victory charges the next
//! ones ([`won`]).
//!
//! From the manifest: a Stolen and an Antiquated Rune come uncharged, "a rune that grows in power as you summon and banish
//! enemies" with the runes of the tier below, and each has one objective of 3 ([`CHARGED`]); the charged ones are items of
//! their own, in stacks. Which rune opens which statue is in the items as well (the flag each gives whoever holds it), so the
//! client offers the statue only to somebody who has one.
//!
//! Known of the original: a Stolen Rune comes from the first tier and an Antiquated one from the second, "a chance". Ours:
//! how good the chance is, and that everybody who took part has their rune charged, not the summoner alone.

use super::snapshot::{element as el, Snapshot};
use super::store_io;

/// The uncharged rune, the charged one it becomes, how many victories it takes, and the tier they are won in.
pub const CHARGED: [(u32, u32, u32, u32); 2] = [(2_620_224_196, 342_707_700, 3, 1), (2_906_158_273, 342_707_703, 3, 2)];
/// Out of 1000 (ours): that somebody without an uncharged rune finds one, and for the summoner.
const FOUND: [u32; 2] = [500, 1000];

fn content(hash: u32) -> Result<u16, String> {
    crate::content::item_index(hash).ok_or_else(|| format!("item {hash} is not in this build"))
}

/// One victory in `tier`, for what the snapshot's character carries. `found`: a rune is given to somebody who has none.
fn charge(s: &mut Snapshot, tier: u32, found: bool, template: &[u8]) -> Result<Option<String>, String> {
    let Some(&(empty, full, need, _)) = CHARGED.iter().find(|r| r.3 == tier) else { return Ok(None) };
    let (empty, full) = (content(empty)?, content(full)?);
    if let Some(&held) = s.instances_of(empty).first() {
        let mut e = s.elements.get(&held).cloned().ok_or("the rune's element was not read")?;
        let victories = el::u32_at(&e, el::OBJECTIVES) + 1;
        if victories < need {
            el::set_i32(&mut e, el::OBJECTIVES, victories as i32);
            s.set_element(held, e);
            return Ok(Some(format!("rune {empty}: {victories} of {need} victories")));
        }
        let cap = crate::tables::tables().items.get(&full).map_or(1, |i| i.max_stack);
        s.give(full, 1, cap)?;
        s.remove_instance(held)?;
        return Ok(Some(format!("rune {empty} is charged: 1 of {full}")));
    }
    if !found {
        return Ok(None);
    }
    super::starter_quest::new_step(s, empty, template)?;
    Ok(Some(format!("an uncharged rune, {empty}")))
}

/// Runs `edit` on what the current player holds, saves it and queues the push, as `starter_quest::on_counted` does. `held`: the
/// items it reads the elements of.
fn change(held: &[u32], edit: impl FnOnce(&mut Snapshot) -> Result<Option<String>, String>) -> anyhow::Result<Option<String>> {
    let _turn = crate::vendor::between_ops();
    let _one = super::starter_quest::LOCK.lock().map_err(|_| anyhow::anyhow!("lock poisoned"))?;
    let own = crate::player_store::view(|s| s.chr().profile_object.clone()).flatten();
    let profile = own.ok_or_else(|| anyhow::anyhow!("the store has no decoded profile"))?;
    let s = Snapshot { profile, ..Default::default() };
    let instances: Vec<u64> = held.iter().filter_map(|h| crate::content::item_index(*h)).flat_map(|c| s.instances_of(c)).collect();
    let before = store_io::load(&instances, 1)?;
    let mut after = before.clone();
    let Some(note) = edit(&mut after).map_err(anyhow::Error::msg)? else { return Ok(None) };
    let committed = store_io::commit(&before, &after, &note)?;
    super::starter_quest::queue(crate::players::current(), committed);
    Ok(Some(note))
}

/// So many of a stack are gone from what the current player carries. Refused, with nothing changed, when they do not have
/// them.
pub fn spend(item: u32, n: u32) -> anyhow::Result<String> {
    let what = content(item).map_err(anyhow::Error::msg)?;
    let note = change(&[], |s| s.take(what, n).map(|()| Some(format!("spent {n} of {what} ({item})"))))?;
    Ok(note.unwrap_or_default())
}

/// The current player took part in a victory of the Court's `tier`.
pub fn won(tier: u32, summoner: bool, rng: &mut crate::rewards::Rng) -> anyhow::Result<Option<String>> {
    let found = rng.chance(FOUND[usize::from(summoner)]);
    let held: Vec<u32> = CHARGED.iter().filter(|r| r.3 == tier).map(|r| r.0).collect();
    if held.is_empty() {
        return Ok(None); // the last tier charges nothing
    }
    change(&held, |s| charge(s, tier, found, &store_io::template()))
}

#[cfg(test)]
mod tests {
    use super::super::snapshot::tests::snapshot;
    use super::*;

    const STOLEN: u32 = CHARGED[0].0;

    fn holds(s: &Snapshot, hash: u32) -> (usize, u32) {
        let c = content(hash).unwrap();
        (s.instances_of(c).len(), s.quantity(c))
    }

    #[test]
    fn the_runes_and_what_charges_them_are_the_builds_own() {
        for (empty, full, need, _) in CHARGED {
            let of = |h| crate::tables::tables().items.get(&content(h).unwrap()).unwrap();
            assert!(of(empty).flags & crate::tables::FLAG_INSTANCED != 0 && of(full).max_stack == 250);
            // Each asks for the rune it becomes: its objective's hash is that item's, and so many of it.
            assert_eq!(crate::tables::tables().bounties.get(&content(empty).unwrap()).map(|b| b.objectives.clone()).unwrap_or(vec![(full, need)]), [(full, need)]);
        }
    }

    #[test]
    fn three_victories_of_the_tier_below_charge_a_rune() {
        let mut s = snapshot();
        s.minted = vec![0xD100_0000_0000_0901];
        let blank = vec![0u8; el::BYTES];
        assert_eq!(charge(&mut s, 1, false, &blank).unwrap(), None, "none held and none found");
        assert!(charge(&mut s, 1, true, &blank).unwrap().is_some());
        assert_eq!((holds(&s, STOLEN), holds(&s, CHARGED[0].1)), ((1, 0), (0, 0)));
        for want in [1, 2] {
            assert_eq!(charge(&mut s, 2, false, &blank).unwrap(), None, "the second tier charges the other rune");
            charge(&mut s, 1, true, &blank).unwrap();
            assert_eq!(el::u32_at(&s.elements[&0xD100_0000_0000_0901], el::OBJECTIVES), want);
        }
        charge(&mut s, 1, true, &blank).unwrap();
        assert_eq!((holds(&s, STOLEN), holds(&s, CHARGED[0].1)), ((0, 0), (0, 1)));
        assert_eq!(charge(&mut s, 3, true, &blank).unwrap(), None);
    }
}
