// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//! `D1_MESSAGES_SEEN`: a Guardian signs on with the game's one-time messages already seen.
//!
//! The windows a new Guardian closes one after another in orbit ("Crucible Unlocked", "Eververse Grand
//! Opening!") and the vendor banners below them are content (`one-time-messages.tsv`). The client shows a
//! message when its condition over unlock flags holds and its "seen" bit is clear (56578: `0x584DF0`,
//! `0x54DA90`), and sets the bit when it has been shown (`0x54DB30`). The bits are two 128-bit fields of
//! the user data the client saves itself: the account's (701, [`crate::account_user_data`]) and the
//! character's (702, [`crate::character_user_data`]). Kept and served back, each message comes once.
//! The knob also sets the bits in what the client gets at sign-in: `1` for every Guardian, `auto` where
//! they are old news ([`Store::old_news`]).
//!
//! The bits decide only whether a message is shown. The client reads them in three places: these
//! messages, the steps of its prompts, and objects in the world with a first-time state, which use bits
//! that no message has. No unlock flag is touched, so nothing opens or closes.
//!
//! [`Store::old_news`]: crate::player_store::Store::old_news

use d1_bap::{account_instance_type, profile_instance_type, queuez_span_objects, queuez_span_replace_object_payload};

/// Generated from the packages by `tools/ps4_setup/d1-message-table.py`.
const TABLE: &str = include_str!("../../../../fixtures/56578/progression/one-time-messages.tsv");

/// The bits a user-data image has for its messages (both images: `0x808041c3`, four u32).
pub const SEEN_BYTES: usize = 16;

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Scope {
    Account,
    Character,
}

/// Which messages go out as seen.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Marks {
    None,
    /// Only [`NEVER_TRUE`].
    NeverTrue,
    /// Those that wait for nothing: their condition holds with the flags every session serves, so it
    /// did on the Guardian's first day. What a player earns or an event brings still comes, once.
    FirstDay,
    All,
}

/// "Silver Purchased. You now have funds in your account": nobody buys Silver here, and the flag it waits for is on for every Guardian.
const NEVER_TRUE: &str = "silver_purchase";

struct Message {
    scope: Scope,
    bit: usize,
    name: &'static str,
    /// The condition holds with the session's own flags and no progress ([`crate::director::eval`]).
    first_day: bool,
    /// Set by the knob: every window, and the banners shown on arriving somewhere. The other banners
    /// explain what the player just did for the first time (the heavy weapon), so they stay.
    welcome: bool,
}

impl Message {
    fn is_marked(&self, marks: Marks) -> bool {
        marks != Marks::None && self.name == NEVER_TRUE || self.welcome && (marks == Marks::All || marks == Marks::FirstDay && self.first_day)
    }
}

fn messages() -> impl Iterator<Item = Message> {
    let served = crate::player_store::parse_unlock_flags(&std::env::var("D1_UNLOCK_FLAGS").unwrap_or_default()).unwrap_or_default();
    let holds = move |rule: &str| {
        let rule = crate::director::parse_rules(&format!("0 {rule}")).remove(&0).unwrap_or_default();
        rule.iter().all(|e| crate::director::eval(e, &|f| if served.contains(&f) { 2 } else { 0 }, &|_| 0) == Some(true))
    };
    TABLE.lines().filter(|l| !l.starts_with('#')).skip(1).filter_map(move |l| {
        let mut f = l.split('\t');
        let scope = match f.next()? {
            "account" => Scope::Account,
            "character" => Scope::Character,
            _ => return None,
        };
        let bit = f.next()?.parse().ok().filter(|b| *b < SEEN_BYTES * 8)?;
        let (kind, when, name) = (f.nth(1)?, f.next()?, f.next()?);
        Some(Message { scope, bit, name, first_day: holds(f.next()?), welcome: kind == "dialog" || when != "update" })
    })
}

#[cfg(test)]
thread_local! {
    /// A test's value of the knob (the process environment is shared between tests).
    pub(crate) static FORCE: std::cell::Cell<Option<&'static str>> = const { std::cell::Cell::new(None) };
}

/// The messages that go out as seen for the current player. `guardian`: the sign-in carries one.
/// The knob: unset, empty or `0` is off, `auto` asks the player store, anything else is on.
pub fn marks(guardian: bool) -> Marks {
    let knob = std::env::var("D1_MESSAGES_SEEN").unwrap_or_default();
    #[cfg(test)]
    let knob = FORCE.with(std::cell::Cell::get).map_or(knob, String::from);
    match knob.trim() {
        "" | "0" => Marks::None,
        "auto" if guardian => crate::player_store::view(|s| s.old_news()).filter(|m| *m != Marks::None).unwrap_or(Marks::NeverTrue),
        "auto" => Marks::NeverTrue,
        _ => Marks::All,
    }
}

/// Set `scope`'s messages in the image's seen field. A bit the client set stays.
pub fn mark(seen: &mut [u8], scope: Scope, marks: Marks) {
    for m in messages().filter(|m| m.scope == scope && m.is_marked(marks)) {
        seen[m.bit / 8] |= 1 << (m.bit % 8);
    }
}

/// The messages set in `now` and not in `before`, one name a bit: what the client has shown since (or
/// passed over, when the message's own condition says so). Not the ones the knob set.
pub fn newly_seen(before: Option<&[u8]>, now: &[u8], scope: Scope) -> Vec<&'static str> {
    let set = |s: &[u8], bit: usize| s.get(bit / 8).is_some_and(|b| b >> (bit % 8) & 1 == 1);
    let marks = marks(true);
    let mut bits = std::collections::BTreeSet::new();
    messages()
        .filter(|m| m.scope == scope && !m.is_marked(marks) && set(now, m.bit) && !before.is_some_and(|b| set(b, m.bit)))
        .filter(|m| bits.insert(m.bit))
        .map(|m| m.name)
        .collect()
}

/// A family-4 sign-in span with the user data put in: the account's (kept, or marked) and the marks in
/// the profile. Every sign-in goes through here, also the one before a Guardian is made: the client
/// takes the account's user data once per sign-in (`0x57E7F0`), so what is missing there stays missing.
pub fn serve(mut span: Vec<u8>) -> Vec<u8> {
    let kinds: Vec<_> = queuez_span_objects(&span).unwrap_or_default().iter().map(|o| o.instance_type).collect();
    let marks = marks(kinds.contains(&profile_instance_type()));
    for i in 0..kinds.len() {
        let Some(o) = queuez_span_objects(&span).and_then(|o| o.get(i).copied()) else { break };
        let payload = span[o.payload.0..o.payload.1].to_vec();
        let served = if o.instance_type == account_instance_type() {
            crate::account_user_data::serve(payload, marks)
        } else if o.instance_type == profile_instance_type() {
            crate::character_user_data::serve(payload, marks)
        } else {
            continue;
        };
        if let Some(s) = queuez_span_replace_object_payload(&span, i, o.instance_type, &served) {
            span = s;
        }
    }
    span
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{account_user_data as account, character_user_data as character};
    use crate::player_store::{Store, TEST_STORE};

    const ACCT: u64 = 0xD100_0000_0000_0001;
    const PROF: u64 = 0xD100_0000_0000_0201;

    /// Where the seen bits of an image are, by the client's own schemas: the second field of its first struct.
    fn seen_in(image: u32) -> usize {
        let s = d1_rsat::schemas().unwrap();
        let first = &s.get(image).unwrap().fields[0];
        let seen = &s.get(first.child).unwrap().fields[1];
        assert_eq!((seen.child, s.get(seen.child).unwrap().struct_size as usize), (0x8080_41c3, SEEN_BYTES));
        (first.offset + seen.offset) as usize
    }
    fn in_account() -> usize {
        account::ACCOUNT_FIELD_OFFSET + seen_in(account::IMAGE_TAG)
    }
    fn in_profile() -> usize {
        character::PROFILE_OFFSET + seen_in(character::IMAGE_TAG)
    }

    struct Knob;
    impl Knob {
        fn new(on: bool) -> Self {
            FORCE.with(|f| f.set(Some(if on { "1" } else { "" })));
            Knob
        }
    }
    impl Drop for Knob {
        fn drop(&mut self) {
            FORCE.with(|f| f.set(None));
        }
    }

    fn eboot() -> bool {
        let here = std::path::Path::new(&d1_eboot::image::default_eboot()).is_file();
        if !here {
            eprintln!("SKIP: the selected executable is absent; set D1_EBOOT to an owned image");
        }
        here
    }

    fn fixture(name: &str) -> Vec<u8> {
        std::fs::read(std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../../fixtures/56578").join(name)).unwrap()
    }

    fn sign_in(profile: &str) -> Vec<u8> {
        let item = (d1_bap::INVENTORY_INSTANCE_TYPE, 0xD100_0000_0000_0301, vec![1, 2, 3, 4]);
        d1_bap::queuez_family4_baseline_body_raw_account_and_profile(ACCT, PROF, &fixture("vendor/account-currencies.bin"), &fixture(profile), None, &[item])
    }

    fn payloads(span: &[u8]) -> Vec<Vec<u8>> {
        queuez_span_objects(span).unwrap().iter().map(|o| span[o.payload.0..o.payload.1].to_vec()).collect()
    }

    fn all(scope: Scope) -> Vec<u8> {
        let mut m = vec![0; SEEN_BYTES];
        mark(&mut m, scope, Marks::All);
        assert!(m.iter().any(|b| *b != 0));
        m
    }

    fn names(scope: Scope) -> Vec<&'static str> {
        messages().filter(|m| m.welcome && m.scope == scope).map(|m| m.name).collect()
    }

    #[test]
    fn the_table_is_read_whole_and_the_lessons_stay() {
        assert_eq!(messages().count(), TABLE.lines().filter(|l| l.starts_with("account\t") || l.starts_with("character\t")).count());
        let (a, c) = (names(Scope::Account), names(Scope::Character));
        // What a new Guardian's client marked by itself on the way to the Tower (56578, 27 Dec 2026).
        for name in ["crucible_unlock", "eververse_available", "comet_welcome", "d15_spring_start", "d15_fall_start", "d15_v260_start",
                     "d15_v260_d2_upsell", "silver_dust_tower", "eververse_tower"] {
            assert!(a.contains(&name), "{name}");
        }
        for name in ["destination_unlock_venus", "destination_unlock_mars", "director_available"] {
            assert!(c.contains(&name), "{name}");
        }
        for lesson in ["heavy_weapon_swap_training", "strike_unique_chest"] {
            assert!(messages().any(|m| m.name == lesson) && !a.contains(&lesson), "{lesson}");
        }
        // Account bit 10 is also the first-time state of objects in the world: no message has it.
        assert_eq!(all(Scope::Account)[1] & 1 << 2, 0);
    }

    #[test]
    fn a_new_guardians_sign_in_differs_only_in_the_seen_bits() {
        if !eboot() {
            return;
        }
        for profile in ["characters/profile-tutorial-t.bin", "characters/profile-geared-385-director-c.bin"] {
            let plain = sign_in(profile);
            {
                let _k = Knob::new(false);
                assert_eq!(serve(plain.clone()), plain, "off: as before");
            }
            let _k = Knob::new(true);
            let served = serve(plain.clone());
            let (before, after) = (payloads(&plain), payloads(&served));
            assert_eq!((after.len(), &after[2]), (3, &before[2]), "the items are not touched");

            let (was, mut is) = (d1_rsat::decode(character::PROFILE_TAG, &before[1]).unwrap().object, d1_rsat::decode(character::PROFILE_TAG, &after[1]).unwrap().object);
            assert_eq!(is[in_profile()..in_profile() + SEEN_BYTES], all(Scope::Character));
            is[in_profile()..in_profile() + SEEN_BYTES].fill(0);
            assert_eq!(is, was, "{profile}: no completion, unlock or anything else");

            let (was, mut is) = (d1_rsat::decode(account::ACCOUNT_TAG, &before[0]).unwrap().object, d1_rsat::decode(account::ACCOUNT_TAG, &after[0]).unwrap().object);
            assert_eq!(is[in_account()..in_account() + SEEN_BYTES], all(Scope::Account));
            is[in_account()..in_account() + SEEN_BYTES].fill(0);
            // The account had no user data: what the client starts from, or its Settings would all be zero.
            let field = account::ACCOUNT_FIELD_OFFSET..account::ACCOUNT_FIELD_OFFSET + account::IMAGE_LEN;
            let settings = d1_rsat::defaults(account::IMAGE_TAG).unwrap();
            assert!(settings.iter().any(|b| *b != 0));
            assert_eq!(is[field.clone()], settings);
            is[field].fill(0);
            assert_eq!(is, was, "{profile}: no account unlock or anything else");
            assert_eq!(serve(served.clone()), served, "marking twice is marking once");
        }
    }

    /// What the server sends at a sign-in, with a Guardian and before one is made.
    #[test]
    fn every_sign_in_carries_the_marks() {
        if !eboot() {
            return;
        }
        let _env = crate::ENV_LOCK.lock().unwrap_or_else(|e| e.into_inner());
        let folder = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../../fixtures/56578");
        std::env::set_var("D1_ACCOUNT_FILE", folder.join("vendor/account-currencies.bin"));
        std::env::set_var("D1_PROFILE_FILE", folder.join("characters/profile-tutorial-t.bin"));
        let _k = Knob::new(true);
        let sign_in = |character: u64| payloads(&crate::build_family_body(d1_bap::QUEUEZ_FAMILY_ACCOUNT, ACCT, character, ""));
        let (with, without) = (sign_in(0xD100_0000_0000_0101), sign_in(0));
        std::env::remove_var("D1_ACCOUNT_FILE");
        std::env::remove_var("D1_PROFILE_FILE");
        let seen = |tag: u32, wire: &[u8], at: usize| d1_rsat::decode(tag, wire).unwrap().object[at..at + SEEN_BYTES].to_vec();
        assert_eq!(seen(account::ACCOUNT_TAG, &with[0], in_account()), all(Scope::Account));
        assert_eq!(seen(character::PROFILE_TAG, &with[1], in_profile()), all(Scope::Character));
        assert_eq!(without.len(), 1, "no profile before a Guardian is made");
        assert_eq!(seen(account::ACCOUNT_TAG, &without[0], in_account()), all(Scope::Account));
    }

    fn with_store(created: bool, test: impl FnOnce(&std::sync::Mutex<Store>)) {
        let _env = crate::ENV_LOCK.lock().unwrap_or_else(|e| e.into_inner());
        let id = crate::player_store::Identity { account: ACCT, character: 0xD100_0000_0000_0101, profile: PROF };
        let store: &'static std::sync::Mutex<Store> = Box::leak(Box::new(std::sync::Mutex::new(Store::in_memory(id, &Default::default()))));
        TEST_STORE.with(|t| t.set(Some(store)));
        FORCE.with(|f| f.set(Some("auto")));
        std::env::set_var("D1_CREATE_IF_NEW", if created { "1" } else { "" });
        std::env::set_var("D1_UNLOCK_FLAGS", "98,3587,5021,5998,6029,2566"); // of full-game.env's
        test(store);
        std::env::remove_var("D1_UNLOCK_FLAGS");
        std::env::remove_var("D1_CREATE_IF_NEW");
        FORCE.with(|f| f.set(None));
        TEST_STORE.with(|t| t.set(None));
    }

    /// What the client would still show of `scope` after this sign-in, given what the save has seen.
    fn left(kept: &[&str], scope: Scope) -> Vec<&'static str> {
        let mut seen = vec![0; SEEN_BYTES];
        for m in messages().filter(|m| m.scope == scope && kept.contains(&m.name)) {
            seen[m.bit / 8] |= 1 << (m.bit % 8);
        }
        mark(&mut seen, scope, marks(true));
        messages().filter(|m| m.scope == scope && m.welcome && seen[m.bit / 8] >> (m.bit % 8) & 1 == 0).map(|m| m.name).collect()
    }

    /// The ready-made Guardian comes with everything open, in later sessions too, whatever bits the client has saved by then.
    #[test]
    fn a_ready_made_guardian_gets_none_of_them_whatever_is_closed() {
        with_store(false, |store| {
            assert_eq!(marks(false), Marks::NeverTrue, "an account without a Guardian");
            for kept in [&[][..], &["crucible_unlock"], &["crucible_unlock", "eververse_available", "comet_welcome", "d15_spring_start"]] {
                store.lock().unwrap().record.account.account_user_data = (!kept.is_empty()).then(|| vec![0; account::IMAGE_LEN]);
                store.lock().unwrap().chr_mut().played = !kept.is_empty();
                assert!(left(kept, Scope::Account).is_empty() && left(kept, Scope::Character).is_empty(), "{kept:?}");
            }
        });
    }

    /// A new Guardian gets each window once. After a mission beyond the two that lead to the Tower, the
    /// first day's are over, closed or not; what is earned, and what an event brings, still comes.
    #[test]
    fn a_new_guardian_gets_them_and_a_long_played_one_only_what_is_new() {
        with_store(true, |store| {
            let done = |i: u16| store.lock().unwrap().chr_mut().completions.insert(i, Default::default());
            assert_eq!(marks(true), Marks::NeverTrue, "still being made");
            assert!(!left(&[], Scope::Account).contains(&NEVER_TRUE), "nobody bought Silver");
            store.lock().unwrap().mark_created().unwrap();
            assert_eq!(marks(true), Marks::NeverTrue);
            done(164);
            done(165);
            assert!(left(&[], Scope::Account).contains(&"crucible_unlock"), "the first arrival in orbit");
            done(166);
            for kept in [&[][..], &["crucible_unlock"]] {
                let (account, character) = (left(kept, Scope::Account), left(kept, Scope::Character));
                for old in ["crucible_unlock", "eververse_available", "comet_welcome", "d15_spring_start", "d15_fall_start", "d15_v260_start", "d15_v260_d2_upsell"] {
                    assert!(!account.contains(&old), "{old}");
                }
                for new in ["strike_keys", "srl_available", "halloween_available", "triumph_complete"] {
                    assert!(account.contains(&new), "{new}");
                }
                assert_eq!(character, ["destination_unlock_mars", "director_available"], "Venus is open to everyone");
            }
        });
    }

    #[test]
    fn a_profile_with_absent_fields_is_left_alone() {
        if !eboot() {
            return;
        }
        let _k = Knob::new(true);
        let sparse = d1_bap::profile_rsat(PROF);
        assert_eq!(character::serve(sparse.clone(), Marks::All), sparse, "encoding it again would send zero for what is absent");
    }

    #[test]
    fn what_the_client_has_shown_is_named_once() {
        let mut now = vec![0; SEEN_BYTES];
        now[37 / 8] |= 1 << (37 % 8);
        now[64 / 8] |= 1 << (64 % 8);
        now[10 / 8] |= 1 << (10 % 8); // not a message
        assert_eq!(newly_seen(None, &now, Scope::Account), ["crucible_unlock", "eververse_tower"], "one name for a bit that three messages share");
        assert!(newly_seen(Some(&now), &now, Scope::Account).is_empty());
        let _k = Knob::new(true);
        now[25 / 8] |= 1 << (25 % 8);
        assert_eq!(newly_seen(None, &now, Scope::Account), ["heavy_weapon_swap_training"], "the knob's own marks were not shown");
    }
}
