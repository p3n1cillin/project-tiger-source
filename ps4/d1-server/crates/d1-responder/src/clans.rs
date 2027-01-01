// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
//! Clans: the name under a player's own on the nameplate, the tag, and the roster's Clan page.
//!
//! What the client reads of a clan, and where, is Project Golden Age's finding (`d1-responder/src/clan_roster.rs`, `d1-bap`),
//! written anew for build 56578:
//! - the contact card (`0x808018B7`, families 0/0 and 2/0) has the clan's name at `+0x10` and its tag at `+0x46`, each
//!   with its NUL inside the field;
//! - the account's field [15] is the clan service's state: up to 1 the page says that clans are unavailable;
//! - the account's social groups (family 4/4, `0x8080102E`) name the group of kind 2, the clan, and its members. The client
//!   asks for their online ids with the translation request the other way round (23).
//!
//! `D1_CLANS`: the clans, one a line: `id<TAB>name<TAB>tag<TAB>member,member,...` by online id. It is read each time, so a
//! change is there at the next sign-in. Without it the cards keep what they have, but for the stand-in `D1Guardian`.

use d1_mp::platform_session::same_player;

const CONTACT_TAG: u32 = 0x8080_18B7;
const NAME: std::ops::Range<usize> = 0x10..0x46;
const TAG: std::ops::Range<usize> = 0x46..0x50;
/// The name every card was made with before there were clans.
const STAND_IN: &str = "D1Guardian";

const STATE_FIELD: usize = 15;
/// Clans are available, and the player's own is not a provisional one (4 and 5).
const AVAILABLE: u8 = 2;

const GROUPS_TAG: u32 = 0x8080_102E;
const MEMBERS: usize = 0x08;
const MEMBER: usize = 0x10;
pub const MOST_MEMBERS: usize = 200;
const GROUP_COUNT: usize = 0xC88;
const GROUP: usize = 0xC90;
const CLAN_KIND: u8 = 2;
/// A member that counts (bit 1). What bits 2 and 3 tell apart is not known.
const MEMBER_STATE: u8 = 2;

#[derive(Debug, Clone, PartialEq)]
pub struct Clan {
    pub id: u64,
    pub name: String,
    pub tag: String,
    pub members: Vec<String>,
}

fn parse(text: &str) -> Vec<Clan> {
    text.lines().filter_map(|l| {
        let f: Vec<&str> = l.split('\t').collect();
        let [id, name, tag, members] = f[..] else { return None };
        let members: Vec<String> = members.split(',').filter(|m| !m.is_empty()).take(MOST_MEMBERS).map(str::to_owned).collect();
        Some(Clan { id: id.parse().ok().filter(|i| *i != 0)?, name: name.into(), tag: tag.into(), members })
    }).collect()
}

/// The clans, or `None` without `D1_CLANS`. A file that can't be read has none, and says so.
fn all() -> Option<Vec<Clan>> {
    let path = std::env::var_os("D1_CLANS").filter(|p| !p.is_empty())?;
    Some(std::fs::read_to_string(&path).map(|t| parse(&t)).unwrap_or_else(|e| {
        tracing::warn!("      ⛔ D1_CLANS={}: {e}; nobody is in a clan", path.to_string_lossy());
        Vec::new()
    }))
}

fn clan_of(clans: Vec<Clan>, online_id: &str) -> Option<Clan> {
    clans.into_iter().find(|c| c.members.iter().any(|m| same_player(m, online_id)))
}

fn write(card: &mut [u8], at: std::ops::Range<usize>, text: &str) {
    let most = at.len() / 2 - 1; // its NUL
    card[at.clone()].fill(0);
    for (i, unit) in text.encode_utf16().take(most).enumerate() {
        card[at.start + 2 * i..at.start + 2 * i + 2].copy_from_slice(&unit.to_le_bytes());
    }
}

fn read(card: &[u8], at: std::ops::Range<usize>) -> String {
    let units = card[at].chunks_exact(2).map(|c| u16::from_le_bytes([c[0], c[1]])).take_while(|u| *u != 0);
    char::decode_utf16(units).map(|c| c.unwrap_or('\u{FFFD}')).collect()
}

/// A decoded contact card's clan: `clan`'s, or none for `None`.
fn put(card: &mut [u8], clan: Option<&Clan>) {
    write(card, NAME, clan.map_or("", |c| &c.name));
    write(card, TAG, clan.map_or("", |c| &c.tag));
}

/// `account`'s contact card with its clan on it.
pub fn contact(account: u64, payload: Vec<u8>) -> Vec<u8> {
    let clans = all();
    let made = (|| -> anyhow::Result<Option<Vec<u8>>> {
        let mut card = d1_rsat::decode(CONTACT_TAG, &payload)?.object;
        anyhow::ensure!(card.len() >= TAG.end, "a contact card of {} bytes", card.len());
        let before = card.clone();
        match clans {
            Some(clans) => put(&mut card, crate::mp::name_of(account).and_then(|n| clan_of(clans, &n)).as_ref()),
            None if read(&card, NAME) == STAND_IN => put(&mut card, None),
            None => {}
        }
        Ok(if card == before { None } else { Some(d1_rsat::encode(CONTACT_TAG, &card)?.payload) })
    })();
    match made {
        Ok(new) => new.unwrap_or(payload),
        Err(e) => {
            tracing::warn!("      ⛔ clans: the contact card of {account:#018x} goes out as it was: {e:#}");
            payload
        }
    }
}

/// The account object at sign-on with the clan service there, when there are clans.
pub fn with_service(account: Vec<u8>) -> Vec<u8> {
    if all().is_none() {
        return account;
    }
    crate::account_user_data::splice_small(&account, STATE_FIELD, AVAILABLE).unwrap_or_else(|e| {
        tracing::warn!("      ⛔ clans: the account goes out without their state: {e:#}");
        account
    })
}

/// The clan's members this server knows, under the online ids it has for them. One who never played here is left out: looking
/// them up must not file a Guardian for them.
fn members_here(clan: &Clan, filed: &[(String, u64)]) -> Vec<(u64, String)> {
    clan.members.iter().flat_map(|m| filed.iter().filter(move |(name, _)| same_player(m, name)))
        .map(|(name, account)| (*account, name.clone())).take(MOST_MEMBERS).collect()
}

/// `account`'s social groups with its clan, or `None` when it is in none.
pub fn groups(account: u64) -> Option<Vec<u8>> {
    let clan = clan_of(all()?, &crate::mp::name_of(account)?)?;
    let members: Vec<u64> = members_here(&clan, &crate::player_store::filed_players()).into_iter().map(|(a, _)| a).collect();
    tracing::info!("      clans: {account:#018x} is in clan {} with {} member(s)", clan.id, members.len());
    groups_of(clan.id, &members).map_err(|e| tracing::warn!("      ⛔ clans: the Clan page stays empty: {e:#}")).ok()
}

fn groups_of(clan: u64, members: &[u64]) -> anyhow::Result<Vec<u8>> {
    anyhow::ensure!(members.len() <= MOST_MEMBERS, "{} members", members.len());
    let mut o = vec![0u8; d1_rsat::schemas()?.get(GROUPS_TAG)?.struct_size as usize];
    anyhow::ensure!(o.len() >= GROUP + 0x18, "groups of {} bytes", o.len());
    o[..8].copy_from_slice(&d1_bap::UNLOCKS_OBJECT_KEY.to_le_bytes());
    for (i, m) in members.iter().enumerate() {
        let at = MEMBERS + i * MEMBER;
        o[at..at + 8].copy_from_slice(&m.to_le_bytes());
        o[at + 8] = MEMBER_STATE;
    }
    o[GROUP_COUNT] = 1;
    o[GROUP] = CLAN_KIND;
    o[GROUP + 0x08..GROUP + 0x10].copy_from_slice(&clan.to_le_bytes());
    o[GROUP + 0x12..GROUP + 0x14].copy_from_slice(&(members.len() as u16).to_le_bytes()); // from 0 up to here
    Ok(d1_rsat::encode(GROUPS_TAG, &o)?.payload)
}

/// The answer to a translation the other way round (accounts to online ids) for the connection's player: the members of its
/// own clan have theirs, any other account an empty one. Every account asked for has its row: the client's lists run side by side.
pub fn online_ids(asker: u64, accounts: &[u64]) -> Vec<(u64, [u8; 36])> {
    let clan = all().and_then(|c| clan_of(c, &crate::mp::name_of(asker)?));
    let members = clan.map(|c| members_here(&c, &crate::player_store::filed_players())).unwrap_or_default();
    named(&members, accounts)
}

fn named(members: &[(u64, String)], accounts: &[u64]) -> Vec<(u64, [u8; 36])> {
    accounts.iter().map(|a| {
        (*a, members.iter().find(|(m, _)| m == a).map_or([0; 36], |(_, name)| d1_bap::platform_identifier(name)))
    }).collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    const FILE: &str = "7\tProject Tiger\tTGR\tPanda,Owl_2\nbad line\n0\tNo id\tX\tFox\n9\tÜber\tÜB\tWolf\n";

    #[test]
    fn a_player_is_in_the_clan_that_lists_them() {
        let clans = parse(FILE);
        assert_eq!(clans.iter().map(|c| c.id).collect::<Vec<_>>(), [7, 9], "a line that says nothing is left out");
        assert_eq!(clan_of(clans.clone(), "owl_2").unwrap().id, 7);
        assert_eq!(clan_of(clans.clone(), "Panda-2").unwrap().id, 7, "a tester's second PC");
        let filed = [("Owl_2".to_string(), 5), ("Wolf".into(), 6), ("owl_2-3".into(), 7)];
        assert_eq!(members_here(&clans[0], &filed), [(5, "Owl_2".into()), (7, "owl_2-3".into())], "Panda never played here");
        assert_eq!(clan_of(clans, "Fox"), None);
    }

    #[test]
    fn a_card_takes_the_clan_and_loses_it_and_every_text_ends_inside_its_field() {
        let mut card = vec![7u8; 80];
        put(&mut card, Some(&Clan { id: 1, name: "x".repeat(60), tag: "ABCDEF".into(), members: vec![] }));
        assert_eq!((read(&card, NAME), read(&card, TAG)), ("x".repeat(26), "ABCD".to_string()));
        assert_eq!(card[..0x10], [7; 0x10]);
        put(&mut card, None);
        assert!(card[0x10..].iter().all(|b| *b == 0));
    }

    #[test]
    fn only_clan_mates_are_named_and_no_row_is_left_out() {
        let rows = named(&[(5, "Panda".into())], &[4, 5]);
        assert_eq!(rows, [(4, [0; 36]), (5, d1_bap::platform_identifier("Panda"))]);
        let reply = d1_bap::account_id_reverse_response(3, &rows);
        let body = &reply[d1_bap::REPLY_HEADER_LEN..];
        assert_eq!(body[..4], [0, 2, 0xFF, 7]);
        assert_eq!((body.len(), &body[4..12], &body[12..20]), (4 + 2 * 44, &4u64.to_be_bytes()[..], &5u64.to_be_bytes()[..]));
        assert!(body[20 + 36..].starts_with(b"Panda"));
    }

    #[test]
    fn the_groups_name_the_clan_and_its_members() {
        let Ok(wire) = groups_of(7, &[11, 12]) else { return eprintln!("skip: the game's schemas are not here") };
        let o = d1_rsat::decode(GROUPS_TAG, &wire).unwrap().object;
        assert_eq!((o[GROUP_COUNT], o[GROUP], o[GROUP + 8], o[GROUP + 0x10], o[GROUP + 0x12]), (1, 2, 7, 0, 2));
        assert_eq!((o[MEMBERS], o[MEMBERS + 8], o[MEMBERS + MEMBER]), (11, 2, 12));
    }
}
