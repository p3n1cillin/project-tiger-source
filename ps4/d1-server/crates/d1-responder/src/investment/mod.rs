// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//! ⭐ Stream P: the investment requests the responder had no answer for, served end to end.
//!
//! | Service | What | Gate | Module |
//! |---|---|---|---|
//! | 406 | the item's state flags (bit 0: the lock) | `D1_SOCIAL=1` | [`item_lock`] |
//! | 402 on a package stack, ammo synthesis or Mote of Light | one taken from the stack, its contents or experience given | `D1_SOCIAL=1` + `D1_STACK_ITEM_USE=1` | [`packages`] |
//! | 402 on a bounty or quest step | finished: the turn-in; unfinished: abandoned (gear's 402 stays the dismantle) | `D1_SOCIAL=1` | [`bounties`] |
//! | 801 | activate a talent node (upgrades) | `D1_REWARDS=1` | [`talents`] |
//! | 802 | change a node's step | `D1_REWARDS=1` | [`talents`] |
//! | 804 | infusion | `D1_REWARDS=1` | [`infusion`] |
//! | 904 | packages, turn-ins and other vendor Rewards sales | `D1_SOCIAL=1` | [`packages`] |
//! | 1801, 1802, 1803 | Record Book rewards and unsealing | `D1_REWARDS=1` | [`record_books`] |
//! | (sign-on, A Guardian Rises) | the starter quest's step 0 and its swap for step 1 | `D1_QUEST_STARTER=1` | [`starter_quest`] |
//!
//! Every one also needs the player store (`D1_STORE=1`) and a family-4 baseline the client
//! accepted. Without them [`serve`] returns `None` and the responder answers as it did before
//! (the defaults are unchanged).
//!
//! **The live order** (the Tower capture, notes/d1-live-captures-patrol-tower-2026-11-06.md): each
//! exchange is the request, then one family-4 push of the changed objects, then the reply, whose
//! `R.value` is the family-4 version after that push (402's is 0). [`serve`] decodes the request
//! (`d1_bap::investment_ops`), reads the player's state ([`store_io::load`]), runs the handler on a
//! [`snapshot::Snapshot`], commits it ([`store_io::commit`]), and hands back the push and the reply
//! for the connection to write in that order.
//!
//! **A refusal** changes nothing and pushes nothing; the reply carries [`REFUSED`] and the version
//! the client already holds. ⚠ `investment.refusal_status`: which status values the client tells
//! apart is open (every live reply was status 0), so one stand-in value is sent for every refusal;
//! the client checks each request itself before sending it, so a refusal should be rare.

pub mod allegiance;
pub mod bounties;
pub mod coins;
pub mod counts;
pub mod elders;
pub mod glimmer_finds;
pub mod hand_ins;
pub mod husk;
pub mod infusion;
pub mod item_lock;
pub mod kill_xp;
pub mod packages;
pub mod radiant_light;
pub mod record_books;
pub mod reputation_boost;
pub mod runes;
pub mod siva;
pub mod sleeper;
pub mod snapshot;
pub mod starter_quest;
pub mod store_io;
pub mod talents;
pub mod telemetry;
pub mod trials;

use d1_bap::investment_ops::{self as ops, Request};

/// Why a request was refused (logged; the wire carries [`REFUSED`]).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Status {
    NotFound,
    Invalid,
    NotAvailable,
    NoFunds,
    NoRoom,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Refusal {
    pub status: Status,
    pub why: String,
}

impl Refusal {
    pub fn new(status: Status, why: impl Into<String>) -> Refusal {
        Refusal { status, why: why.into() }
    }
}

/// The `R.status` of a refusal (stand-in, `investment.refusal_status`).
pub const REFUSED: i8 = 1;

/// Which services this module answers, with their gate on.
pub fn gated(service: u16) -> bool {
    let social = crate::social_hooks::enabled();
    let rewards = crate::rewards::enabled();
    let on = match service {
        // The lock (406) is kept whenever the store is on (D1_ITEM_LOCK=0 opts out): accepting it
        // without keeping it left the item unlocked in game (user, 14 Nov).
        406 => social || std::env::var("D1_ITEM_LOCK").map_or(true, |v| v != "0"),
        402 | 904 => social,
        801 | 802 | 804 | 1801 | 1802 | 1803 => rewards,
        _ => false,
    };
    on && crate::player_store::enabled()
}

/// The instances a request names, and how many new instance SOIDs it may need.
fn wants(r: &Request) -> (Vec<u64>, usize) {
    match *r {
        Request::ItemFlags { item, .. } => (vec![item.instance], 0),
        // A weapon's last node can end a quest step ([`husk`]).
        Request::ActivateNode { item, .. } | Request::ChangeNodeStep { item, .. } => (siva::with_others(item), 1 + starter_quest::STARTS_MAX),
        Request::Infuse { target, source, .. } => (vec![target, source], 0),
        // A quest turn-in gives the next step, a line that starts then, and may give instanced rewards.
        Request::VendorInteract { vendor, a, sale, .. } => {
            let visited = u8::try_from(vendor).ok().and_then(|v| starter_quest::visited_instance(v, a));
            (visited.into_iter().chain(packages::handed_in(vendor, sale)).collect(), if starter_quest::values_enabled() { 6 + starter_quest::STARTS_MAX } else { 1 })
        }
        _ => (Vec::new(), 0),
    }
}

/// Run a decoded request's handler on `s`.
pub fn handle(s: &mut snapshot::Snapshot, r: &Request, template: &[u8]) -> Result<String, Refusal> {
    match *r {
        Request::ItemFlags { item, flags } => item_lock::set_flags(s, item, flags),
        Request::ActivateNode { item, node } => talents::activate(s, item, node, template),
        Request::ChangeNodeStep { item, node } => sleeper::activate(s, item, node, template).or_else(|| siva::activate(s, item, node, template)).unwrap_or_else(|| talents::change_step(s, item, node)),
        Request::Infuse { target, node, source } => infusion::infuse(s, target, node, source),
        Request::VendorInteract { vendor, a, b, sale } => packages::interact(s, vendor, a, b, sale, template),
        Request::RedeemRecordReward { reward } => record_books::redeem(s, reward),
        Request::UnsealBook { book } => record_books::unseal(s, book),
        Request::ClaimTableReward { entry, row, table } => record_books::claim(s, entry, row, table),
    }
}

/// One served exchange: write `push` (if any) as the next family-4 delta, then `reply`; once the
/// push is written, call [`Served::delivered`].
pub struct Served {
    pub push: Option<(u32, Vec<u8>)>,
    pub reply: Vec<u8>,
    pub what: String,
    committed: Option<store_io::Committed>,
}

impl Served {
    pub fn delivered(&self) {
        if let Some(c) = &self.committed {
            store_io::delivered(c);
        }
    }
}

enum Job {
    Request(Request),
    TurnIn(ops::ItemSelector),
    Abandon(ops::ItemSelector),
    /// `D1_STACK_ITEM_USE`: an ammo synthesis, a Mote of Light, a Three of Coins, an item that pays reputation, a package or a stack that is dismantled, one taken from it.
    Consume(ops::ItemSelector),
}

/// `D1_STACK_ITEM_USE` (only `1` is on): a 402 on an ammo synthesis, Mote of Light, Three of Coins, package or stack that can be dismantled takes one from its stack (see [`stack_use`]).
fn stack_use_knob() -> bool {
    std::env::var("D1_STACK_ITEM_USE").is_ok_and(|v| v.trim() == "1")
}

/// The ammo syntheses (content indices 714, 716, 718). Another consumable's effect is not served yet, so
/// using one must not take it.
const SYNTHESES: [i16; 3] = [714, 716, 718];

/// The cooldown the three share, from their definitions' action: 300 seconds (`+0x00`) on row 0 (`+0x46`) of the content's list,
/// `consumable_ammo`. Until it ends the client shows the seconds left and doesn't offer the use.
const SYNTHESIS_ROW: usize = 0;
const SYNTHESIS_SECONDS: i64 = 300;
/// What the client shows by itself, or only raises experience: the heads, the looks of a respawn, a Spark of Light and a Focused
/// Light. Content index, row of that list and seconds, from their definitions' action. The row's effect is what is seen. That the
/// client puts a head on from the Guardian's card, and wears one at a time by itself, was seen in Project Golden Age's runs.
const SHOWN: [(i16, usize, i64); 12] = [
    (721, 19, 1_800),  // Jackolyte
    (722, 21, 7_200),  // Flight of Shadows
    (723, XP_ROW, 1_800), // Spark of Light
    (3620, XP_ROW, 1_800), // Focused Light
    (6476, 39, 7_200), // Stroke of Midnight
    (6477, 38, 7_200), // Crawl of Creeps
    (6478, 40, 7_200), // Whim of Rahool
    (6479, 35, 1_800), // Chromatic Jackolyte
    (6480, 36, 1_800), // Sleepless Gaze
    (6481, 37, 1_800), // Bad Dream
    (6620, 42, 1_800), // Snow Dreg
    (6621, 43, 1_800), // Felwinter Souvenir
];
const XP_ROW: usize = 4;
/// The client's clock was given in whole seconds and travelled: ours, so that no use the client allows is refused.
const CLOCK_SLACK: i64 = 2;

/// Mote of Light (hash 937555249), and the experience one use gives: its definition's action in the 56578 packages pays
/// 1000 on progression 117, `character_level`. That the equipped gear gets it too is the item's own text; that each piece
/// gets all of it is Project Golden Age's.
const MOTE: i16 = 889;
const MOTE_XP: u32 = 1000;

/// Consumables that pay reputation with a faction, and how much: the progression (179 House of Judgment, 124 Vanguard,
/// 125 Crucible) and the amount of their definitions' action in the 56578 packages, as the Mote's.
const REPUTATION: [(i16, &str, u32); 8] = [
    (3256, "r1_s3_factions_fallen", 50),  // Treasure Key
    (3652, "r1_s3_factions_fallen", 50),  // Token of Judgment
    (3653, "r1_s3_factions_fallen", 50),  // Token of Identity
    (3654, "r1_s3_factions_fallen", 50),  // Token of Flight
    (3646, "r1_s3_factions_fallen", 75),  // Armor Core
    (3647, "r1_s3_factions_fallen", 100), // Weapon Core
    (2628, "faction_fotc_vanguard", 250), // Vanguard Commendation
    (2629, "faction_pvp", 250),           // Crucible Commendation
];

fn reputation_of(content: i16) -> Option<(&'static str, u32)> {
    REPUTATION.iter().find(|r| r.0 == content).map(|r| (r.1, r.2))
}

/// A 402 on a STACK item (no instance: `{instanced 0, instance 0, content, n}`) is the use of a consumable, e.g. Heavy
/// Ammo Synthesis, or the opening of a package (seen in a 56578 lab run: a Treasure of Ages sent the synthesis form and
/// its armor piece arrived). `n` is how many the client holds (native runs: 1 held 1, 5 held 5, then 4), not an action. Stock
/// answers it through the dismantle path, which needs an instance: OK, and nothing changes. Off: as before.
///
/// The same form dismantles one of a stack whose own action is that (native run, 31 December 2026: a Flawless Vigil Ornament, ten held).
fn stack_use(item: &ops::ItemSelector, n: i32, on: bool) -> bool {
    let content = item.index as u16;
    let used = || SYNTHESES.contains(&item.index) || [MOTE, coins::COINS].contains(&item.index) || reputation_of(item.index).is_some() || packages::is_bag(content) || dismantles(content) || reputation_boost::faction(item.index).is_some() || telemetry::is_one(item.index) || shown(item.index).is_some() || glimmer_finds::row(item.index).is_some();
    on && !item.instanced && item.instance == 0 && n > 0 && used()
}

/// Whether `content` is a stack the client offers to dismantle.
fn dismantles(content: u16) -> bool {
    use crate::tables::{tables, ItemAction};
    tables().items.get(&content).is_some_and(|r| r.action == ItemAction::Shard && r.max_stack > 1)
}

fn shown(content: i16) -> Option<(usize, i64)> {
    SHOWN.iter().find(|h| h.0 == content).map(|h| (h.1, h.2))
}

/// The row of the content's list and the seconds of every consumable whose effect the Guardian shows while it lasts.
// shortcut: not Crimson Candy (row 24), nothing makes weapons develop faster yet; add it with that
fn timed(content: i16) -> Option<(usize, i64)> {
    let telemetry = telemetry::is_one(content).then(|| (telemetry::row(content), telemetry::SECONDS as i64));
    shown(content).or(telemetry).or_else(|| glimmer_finds::row(content).map(|r| (r, glimmer_finds::SECONDS)))
        .or_else(|| reputation_boost::row(content).map(|r| (r, reputation_boost::SECONDS as i64)))
}

/// Starts the cooldown of `row`, `seconds` long, at `now` (`crate::live_clock`); refused while it runs. Without a clock the client can compare it
/// with there is none.
fn start_cooldown(after: &mut snapshot::Snapshot, row: usize, seconds: i64, now: Option<i64>) -> Result<(), Refusal> {
    let at = crate::progression::layout::COOLDOWNS + 8 * row;
    let (Some(now), Some(end)) = (now, after.profile.get_mut(at..at + 8)) else { return Ok(()) };
    let left = i64::from_le_bytes((&*end).try_into().unwrap()).saturating_sub(now);
    if (CLOCK_SLACK + 1..=seconds).contains(&left) {
        return Err(Refusal::new(Status::NotAvailable, format!("one like it was used: {left} s left")));
    }
    end.copy_from_slice(&(now + seconds).to_le_bytes());
    after.touch(snapshot::Touch::Profile);
    Ok(())
}

/// One of `item`'s content taken from its stack; refused (nothing changes) when the stack is empty.
fn use_one(after: &mut snapshot::Snapshot, item: &ops::ItemSelector) -> Result<String, Refusal> {
    let content = item.index as u16;
    let had = after.quantity(content);
    after.take(content, 1).map_err(|e| Refusal::new(Status::NoFunds, e))?;
    Ok(format!("content {content}: one {} ({had} -> {})", if dismantles(content) { "dismantled" } else { "used" }, had.saturating_sub(1)))
}

fn job(service: u16, body: &[u8]) -> Option<Job> {
    if service == 402 {
        let (item, action) = ops::decode_item_action(body)?;
        if stack_use(&item, action, stack_use_knob()) {
            return Some(Job::Consume(item));
        }
        if !matches!(action, 0 | bounties::TURN_IN) {
            return None;
        }
        // Only a bounty: gear's 402 stays the dismantle (`vendor::on_item_action`).
        let content = crate::player_store::view(|s| {
            let p = s.chr().profile_object.clone()?;
            let snap = snapshot::Snapshot { profile: p, ..Default::default() };
            snap.content_of(item.instance)
        }).flatten()?;
        if !bounties::is_bounty(content) {
            return None;
        }
        return match store_io::element_of(item.instance).and_then(|e| bounties::progress(content, &e)) {
            Some(true) => Some(Job::TurnIn(item)),
            Some(false) => Some(Job::Abandon(item)),
            // Nobody can tell: as before, so that no finished step is lost. What is not taken here is dropped by `vendor::on_item_action`.
            None => {
                let taken = action == bounties::TURN_IN;
                tracing::warn!("402 on {content} ({:#x}): not known here whether it is finished; {}", item.instance, if taken { "taken as finished" } else { "dropped" });
                taken.then_some(Job::TurnIn(item))
            }
        };
    }
    ops::decode(service, body).map(Job::Request)
}

/// Serve `service`'s request `body` for the current player, if this module answers it.
/// `family4` is the family-4 version the client last accepted (`None`: no baseline yet).
pub fn serve(service: u16, body: &[u8], family4: Option<u32>) -> Option<Served> {
    if !gated(service) {
        return None;
    }
    let version = family4?;
    let job = job(service, body)?;
    Some(answer(service, job, version))
}

/// [`serve`] past its gates: read the player's state, run the job, commit it.
fn answer(service: u16, job: Job, version: u32) -> Served {
    let what_req = match &job {
        Job::Request(r) => format!("{r:?}"),
        Job::TurnIn(i) => format!("bounty turn-in {i:?}"),
        Job::Abandon(i) => format!("bounty or quest dropped {i:?}"),
        Job::Consume(i) => format!("use of a stack item {i:?}"),
    };
    // The reply value: the version after the push, except 402's (live: 0).
    let reply_value = |v: u32| if service == 402 { 0 } else { v as i32 };
    let run = || -> Result<(String, Option<store_io::Committed>), Refusal> {
        let (ids, mint) = match &job {
            Job::Request(r) => wants(r),
            // Its gear, a cosmetic item and the questline's next step.
            Job::TurnIn(i) => (vec![i.instance], 3),
            Job::Abandon(i) => (vec![i.instance], 0),
            // A package gives at most three instanced items (a piece for each class).
            Job::Consume(_) => (Vec::new(), 3),
        };
        let before = store_io::load(&ids, mint).map_err(|e| Refusal::new(Status::NotFound, format!("{e:#}")))?;
        let template = store_io::template();
        let mut after = before.clone();
        let what = match &job {
            Job::Request(r) => handle(&mut after, r, &template)?,
            Job::Abandon(item) => bounties::abandon(&mut after, *item)?,
            Job::TurnIn(item) => bounties::turn_in(&mut after, *item, store_io::curves().as_ref(), &template)?,
            Job::Consume(item) if packages::is_bag(item.index as u16) => packages::open(&mut after, item.index as u16, &template)?,
            Job::Consume(item) if reputation_boost::faction(item.index).is_some() => {
                let faction = reputation_boost::faction(item.index).unwrap_or_default();
                let on = reputation_boost::used(&mut after, faction, crate::player_store::unix_now())?;
                start_cooldown(&mut after, reputation_boost::row(item.index).unwrap_or_default(), reputation_boost::SECONDS as i64, crate::live_clock())?;
                format!("{}, {on}", use_one(&mut after, item)?)
            }
            Job::Consume(item) if item.index == MOTE => {
                let used = use_one(&mut after, item)?;
                format!("{used}, {}", bounties::mote_xp(&mut after, store_io::curves().as_ref())?)
            }
            Job::Consume(item) if shown(item.index).is_some() => {
                let now = crate::live_clock().ok_or_else(|| Refusal::new(Status::NotAvailable, "no clock for the effect"))?;
                let (row, seconds) = shown(item.index).unwrap_or_default();
                start_cooldown(&mut after, row, seconds, Some(now))?;
                if row == XP_ROW {
                    after.set_attribute(radiant_light::BOOST, serde_json::json!(crate::player_store::unix_now() + seconds as u64));
                }
                use_one(&mut after, item)?
            }
            Job::Consume(item) if telemetry::is_one(item.index) => {
                // The client shows the time left, and keeps the next one back until then.
                start_cooldown(&mut after, telemetry::row(item.index), telemetry::SECONDS as i64, crate::live_clock())?;
                let used = use_one(&mut after, item)?;
                format!("{used}, {}", telemetry::used(&mut after, item.index, crate::player_store::unix_now()).unwrap_or_default())
            }
            Job::Consume(item) if glimmer_finds::row(item.index).is_some() => {
                let used = use_one(&mut after, item)?;
                format!("{used}, {}", glimmer_finds::used(&mut after, item.index, crate::live_clock())?)
            }
            Job::Consume(item) if item.index == coins::COINS => format!("{}, {}", use_one(&mut after, item)?, coins::used(&mut after)),
            Job::Consume(item) => {
                if SYNTHESES.contains(&item.index) {
                    start_cooldown(&mut after, SYNTHESIS_ROW, SYNTHESIS_SECONDS, crate::live_clock())?;
                }
                let mut used = use_one(&mut after, item)?;
                if let Some((faction, amount)) = reputation_of(item.index) {
                    after.reputation_grants.push((faction.into(), amount));
                    used += &format!(", +{amount} {faction}");
                }
                used
            }
        };
        if after.log.is_empty() && after.attributes == before.attributes {
            return Ok((what, None));
        }
        let c = store_io::commit(&before, &after, &format!("investment {service}: {what}"))
            .map_err(|e| Refusal::new(Status::Invalid, format!("not committed: {e:#}")))?;
        Ok((what, Some(c)))
    };
    let who = crate::players::current();
    let result = tokio::task::block_in_place(|| {
        crate::players::run_as(who, || {
            let turn = crate::vendor::save_turn().map_err(|e| Refusal::new(Status::NotAvailable, format!("{e:#}")))?;
            let level = crate::player_store::level_now();
            let done = run();
            if let Err(e) = crate::player_store::cards_follow_level(level) {
                tracing::warn!("the cards' level not changed: {e:#}");
            }
            if let (Job::Consume(item), true, Some(now)) = (&job, done.is_ok(), crate::live_clock()) {
                if let Some((row, seconds)) = timed(item.index) {
                    if let Err(e) = crate::player_store::card_effect(row as u8, now, now + seconds) {
                        tracing::warn!("the effect is not on the card: {e:#}");
                    }
                }
            }
            drop(turn);
            done
        })
    });
    let account = crate::env_soid("D1_ACCOUNT_SOID", 0xD100_0000_0000_0001);
    if let (Job::TurnIn(item), true) = (&job, result.is_ok()) {
        let content = item.index as u16;
        // on its own thread: counting waits for this push, which waits for this one
        crate::vendor::spawn_as_player(move || {
            if let Some(n) = starter_quest::on_counted(counts::Event::TurnIn(content), 0) {
                tracing::info!("a bounty handed in{n}");
            }
        });
    }
    if let (Job::Request(Request::VendorInteract { .. }), true) = (&job, result.is_ok()) {
        crate::vendor::spawn_as_player(|| {
            if let Some(n) = starter_quest::on_talked() {
                tracing::info!("a step taken where it asks to be{n}");
            }
        });
    }
    if let (Job::Request(Request::Infuse { target, .. }), true) = (&job, result.is_ok()) {
        let target = *target;
        crate::vendor::spawn_as_player(move || {
            if let Some(content) = store_io::load(&[target], 0).ok().and_then(|s| s.content_of(target)) {
                starter_quest::on_counted(counts::Event::Medal(&format!("infused_{content}")), 0);
            }
        });
    }
    if let (Job::Consume(item), true) = (&job, result.is_ok()) {
        if item.index == MOTE {
            crate::vendor::spawn_as_player(|| {
                starter_quest::on_counted(counts::Event::Medal("mote"), 0);
            });
        }
        if let Some(faction) = reputation_boost::faction(item.index) {
            crate::vendor::spawn_as_player(move || reputation_boost::share(faction));
        }
    }
    match result {
        Ok((what, committed)) => {
            let changes = committed.as_ref().map(|c| c.changes.clone()).unwrap_or_default();
            let e = ops::exchange(account, version, 0, &changes);
            let value = e.push.as_ref().map_or(version, |p| p.0);
            Served { push: e.push, reply: ops::result_body(0, reply_value(value)), what: format!("{what_req}: {what}"), committed }
        }
        Err(r) => Served {
            push: None,
            reply: ops::result_body(REFUSED, reply_value(version)),
            what: format!("{what_req}: REFUSED ({:?}) {}", r.status, r.why),
            committed: None,
        },
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use snapshot::tests::{snapshot, with_instance};

    /// The handlers through the one dispatcher, and the live order of what the push would carry.
    #[test]
    fn the_dispatcher_runs_each_request_and_a_refusal_changes_nothing() {
        let mut s = snapshot();
        with_instance(&mut s, 3598, 0x401, vec![0; snapshot::element::BYTES]);
        let lock = Request::ItemFlags { item: ops::ItemSelector { instanced: true, instance: 0x401, index: -1 }, flags: 1 };
        handle(&mut s, &lock, &[]).unwrap();
        assert_eq!(s.log, vec![snapshot::Touch::Profile]);
        let before = s.clone();
        let bad = Request::Infuse { target: 0x401, node: 0, source: 0x401 };
        assert!(handle(&mut s, &bad, &[]).is_err());
        assert_eq!(s, before);
        handle(&mut s, &Request::UnsealBook { book: 1 }, &[]).unwrap();
        assert_eq!(s.log, vec![snapshot::Touch::Profile], "an unseal pushes nothing");
    }

    #[test]
    fn a_stack_items_use_takes_one_only_with_the_knob() {
        let stack = ops::ItemSelector { instanced: false, instance: 0, index: 714 };
        assert!(stack_use(&ops::ItemSelector { index: 4365, ..stack }, 5, true), "Three of Coins");
        let gear = ops::ItemSelector { instanced: true, instance: 0x401, index: -1 };
        // Keep the expected content indices independent of the production allowlist.
        for content in [714_u16, 716, 718] {
            let synthesis = ops::ItemSelector { index: content as i16, ..stack };
            for held in [1, 4, 5] {
                assert!(stack_use(&synthesis, held, true), "synthesis {content}: the last field is the count held, not an action");
            }
            assert!(!stack_use(&synthesis, 0, true));
            assert!(!stack_use(&synthesis, 1, false), "off: as before");
            let mut s = snapshot();
            assert!(use_one(&mut s, &synthesis).is_err(), "an empty stack refuses");
            s.give(content, 3, 99).unwrap();
            use_one(&mut s, &synthesis).unwrap();
            assert_eq!(s.quantity(content), 2, "synthesis {content}");
        }
        assert!(stack_use(&ops::ItemSelector { index: 889, ..stack }, 7, true), "a Mote of Light");
        assert!(!stack_use(&ops::ItemSelector { index: 715, ..stack }, 1, true), "another consumable is left alone");
        // The Flawless Vigil Ornament.
        let ornament = crate::content::item_index(2_601_212_255).unwrap();
        let selected = ops::ItemSelector { index: ornament as i16, ..stack };
        assert!(stack_use(&selected, 10, true), "a stack that can be dismantled");
        let mut s = snapshot();
        s.give(ornament, 3, 10).unwrap();
        assert!(use_one(&mut s, &selected).unwrap().contains("one dismantled (3 -> 2)"));
        assert_eq!(s.quantity(ornament), 2, "one at a time");
        assert!(stack_use(&ops::ItemSelector { index: 7458, ..stack }, 3, true), "a Treasure of Ages");
        assert!(!stack_use(&gear, 1, true), "an instance stays the dismantle path");
    }

    /// This thread's store, with a decoded profile. None without the executable, which the codec needs.
    fn test_store() -> Option<&'static std::sync::Mutex<crate::player_store::Store>> {
        use crate::player_store::{Identity, Sources, Store, TEST_STORE};
        if !std::env::var_os("D1_EBOOT").is_some_and(|p| std::path::Path::new(&p).exists()) {
            eprintln!("SKIP: set D1_EBOOT to the owned build 56578 executable (the codec's schemas)");
            return None;
        }
        let id = Identity { account: 0xD101_0000_0BBB_A001, character: 0xD101_0000_0BBB_A101, profile: 0xD101_0000_0BBB_A201 };
        let mut store = Store::in_memory(id, &Sources::default());
        store.chr_mut().profile_object = Some(snapshot().profile);
        let m: &'static _ = Box::leak(Box::new(std::sync::Mutex::new(store)));
        TEST_STORE.with(|t| t.set(Some(m)));
        Some(m)
    }

    /// A 402 carries the slot's quantity, whatever the player chose: the objectives tell a claim from a drop.
    #[test]
    fn an_unfinished_step_or_bounty_is_dropped_unpaid_and_a_finished_one_is_claimed() {
        let _env = crate::ENV_LOCK.lock().unwrap_or_else(|e| e.into_inner());
        if test_store().is_none() { return }
        let knobs = ["D1_BOUNTY_COUNTS", starter_quest::VALUES_KNOB].map(|k| (k, std::env::var_os(k)));
        knobs.iter().for_each(|k| std::env::set_var(k.0, "1"));
        const LINE: u32 = 0x4057_ab02; // In the Presents of Friends: 8585, 8586, 8587
        let state = || store_io::load(&[], 0).unwrap();
        let line = || starter_quest::held_line(&state(), LINE).map(|h| h.1);
        let seed = |content: u16, full: bool| {
            let before = store_io::load(&[], 1).unwrap();
            let mut after = before.clone();
            let soid = starter_quest::new_step(&mut after, content, &store_io::template()).unwrap();
            let mut e = after.elements[&soid].clone();
            for (i, o) in crate::tables::tables().bounties[&content].objectives.iter().enumerate().filter(|_| full) {
                bounties::set_objective(content, &mut e, i, o.1).unwrap();
            }
            after.set_element(soid, e);
            store_io::commit(&before, &after, "seed").unwrap();
            soid
        };
        let press = |content: u16, soid: u64, number: i32| {
            let item = ops::ItemSelector { instanced: true, instance: soid, index: content as i16 };
            let (_, body) = ops::encode(&Request::ItemFlags { item, flags: number }); // the same layout
            let served = answer(402, job(402, &body).unwrap(), 5);
            assert!(served.push.is_some(), "{}", served.what);
            served.what
        };
        // The second step, its three gifts undelivered: gone, no third one.
        let what = press(8586, seed(8586, false), 1);
        assert_eq!(line(), None, "{what}");
        // Its giver has it again, where it was dropped.
        answer(904, Job::Request(Request::VendorInteract { vendor: 6, a: 17, b: 0, sale: -1 }), 5);
        assert_eq!(line(), Some(1));
        press(8586, starter_quest::held_line(&state(), LINE).unwrap().0, 1);
        let what = press(8586, seed(8586, true), 1);
        assert_eq!(line(), Some(2), "{what}");
        // A Guardian Rises, given once and by nobody: dropped at its second step, the kiosk has that one and no other until it is taken.
        let class = state().class_type;
        let starter = starter_quest::starter_line(class).unwrap();
        let content = starter_quest::line_step(starter, 1).unwrap();
        press(content, seed(content, false), 1);
        assert_eq!(starter_quest::held_line(&state(), starter), None);
        let before = store_io::load(&[], 3).unwrap();
        let mut after = before.clone();
        starter_quest::settle(&mut after, &store_io::template(), &mut Vec::new());
        assert_eq!(starter_quest::held_line(&after, starter), None);
        let first = starter_quest::line_step(starter, 0).unwrap();
        assert!(starter_quest::waits_at_kiosk(content) && !starter_quest::waits_at_kiosk(first));
        let flags = || crate::player_store::view(starter_quest::kiosk_flags);
        assert_eq!(flags().map(|f| f.len()), Some(1));
        let soid = starter_quest::new_step(&mut after, content, &store_io::template()).unwrap();
        store_io::commit(&before, &after, "taken from the kiosk").unwrap();
        assert_eq!((starter_quest::held_line(&state(), starter), flags()), (Some((soid, 1)), Some(vec![])));
        // Quick Drops, 30 precision kills: nothing for it with either number, and its pay when it is done.
        for number in [0, 1] {
            let what = press(7616, seed(7616, false), number);
            assert!(what.contains("nothing paid") && state().instances_of(7616).is_empty(), "{what}");
            let what = press(7616, seed(7616, true), number);
            assert!(what.contains("turned in") && what.contains("XP"), "{what}");
        }
        // Nothing here counts what 7843 asks for: as before.
        assert!(press(7843, seed(7843, false), 1).contains("next step 7844"));
        for (k, v) in knobs {
            v.map_or_else(|| std::env::remove_var(k), |v| std::env::set_var(k, v));
        }
        crate::player_store::TEST_STORE.with(|t| t.set(None));
    }

    /// The whole request: one Mote is gone and its experience is in the save.
    #[test]
    fn a_mote_is_used_and_its_experience_saved() {
        if test_store().is_none() { return }
        let before = store_io::load(&[], 0).unwrap();
        let mut seeded = before.clone();
        seeded.give(MOTE as u16, 2, 99).unwrap();
        store_io::commit(&before, &seeded, "seed").unwrap();
        let served = answer(402, Job::Consume(ops::ItemSelector { instanced: false, instance: 0, index: MOTE }), 5);
        assert!(served.committed.is_some(), "{}", served.what);
        let after = store_io::load(&[], 0).unwrap();
        assert_eq!(after.quantity(MOTE as u16), 1);
        let mut spent = seeded.clone();
        spent.take(MOTE as u16, 1).unwrap();
        assert_ne!(after.profile, spent.profile, "more than the Mote's removal: {}", served.what);
    }

    /// In the Presents of Friends (0x4057ab02), whole: the box on the plaza is in no content, so being in the Tower opens it.
    #[test]
    fn evas_gifts_are_opened_carried_and_answered_once() {
        let _env = crate::ENV_LOCK.lock().unwrap_or_else(|e| e.into_inner());
        if test_store().is_none() { return }
        let was: Vec<_> = [starter_quest::VALUES_KNOB, "D1_BOUNTY_COUNTS"].into_iter().map(|k| (k, std::env::var_os(k))).collect();
        for (k, _) in &was {
            std::env::set_var(k, "1");
        }
        let talk = |vendor, a| {
            let served = answer(904, Job::Request(Request::VendorInteract { vendor, a, b: 0, sale: -1 }), 5);
            starter_quest::on_talked();
            served.what
        };
        let step = || starter_quest::held_line(&store_io::load(&[], 0).unwrap(), 0x4057_ab02).map(|h| h.1);
        let arrive = |line: &str| crate::player_store::run_command(crate::player_store::parse_command(line).unwrap()).unwrap();

        // Taken before the host said where: it waits for the next arrival, and not one on the Reef.
        talk(6, 17);
        assert_eq!(step(), Some(0));
        arrive("medal arrived in=0x52dc2b59");
        assert_eq!(step(), Some(0));
        let what = arrive("medal arrived in=0x352ee663");
        assert_eq!(step(), Some(1), "{what}");
        for (vendor, a) in [(11, 25), (9, 48)] {
            let what = talk(vendor, a);
            assert_eq!(step(), Some(1), "{what}");
        }
        let what = talk(10, 36);
        assert_eq!(step(), Some(2), "{what}");
        let what = talk(6, 6);
        assert_eq!(step(), None, "{what}");
        let what = talk(6, 17);
        assert!(step().is_none() && what.contains("finished"), "{what}");

        // Another Guardian, taking it while in the Tower: the box is open at once.
        test_store();
        talk(6, 17);
        assert_eq!(step(), Some(1));
        for (k, v) in was {
            match v {
                Some(v) => std::env::set_var(k, v),
                None => std::env::remove_var(k),
            }
        }
        crate::player_store::TEST_STORE.with(|t| t.set(None));
    }

    /// Each is gone once used, and its faction has the reputation in the save.
    #[test]
    fn a_reputation_item_is_used_up_and_pays_its_faction() {
        if test_store().is_none() { return }
        for (hash, faction, amount) in [(142_694_124_u32, "r1_s3_factions_fallen", 50), (2_990_972_208, "r1_s3_factions_fallen", 100),
            (2_470_198_233, "faction_fotc_vanguard", 250), (3_204_263_040, "faction_pvp", 250)] {
            let content = crate::content::item_index(hash).unwrap();
            let before = store_io::load(&[], 0).unwrap();
            let mut seeded = before.clone();
            seeded.give(content, 2, 99).unwrap();
            store_io::commit(&before, &seeded, "seed").unwrap();
            let had = crate::player_store::view(|s| s.chr().progress.get(faction).copied().unwrap_or(0)).unwrap();
            let item = ops::ItemSelector { instanced: false, instance: 0, index: content as i16 };
            assert!(stack_use(&item, 2, true));
            let served = answer(402, Job::Consume(item), 5);
            assert!(served.committed.is_some(), "{}", served.what);
            assert_eq!(store_io::load(&[], 0).unwrap().quantity(content), 1, "{hash}");
            let has = crate::player_store::view(|s| s.chr().progress[faction]).unwrap();
            assert_eq!(has, had + amount, "{hash}");
        }
    }

    /// A used synthesis holds back all three for its 300 seconds, in the save and in what the client is sent.
    #[test]
    fn a_synthesis_waits_for_the_cooldown_of_the_last() {
        if test_store().is_none() { return }
        let _env = crate::ENV_LOCK.lock().unwrap_or_else(|e| e.into_inner());
        let was = std::env::var("D1_UNLOCK_CLOCK").ok();
        let before = store_io::load(&[], 0).unwrap();
        let mut seeded = before.clone();
        for content in [714, 718] {
            seeded.give(content, 3, 100).unwrap();
        }
        store_io::commit(&before, &seeded, "seed").unwrap();
        let used = |content: i16| answer(402, Job::Consume(ops::ItemSelector { instanced: false, instance: 0, index: content }), 5);
        let held = || { let s = store_io::load(&[], 0).unwrap(); (s.quantity(714), s.quantity(718)) };
        let ends = |profile: &[u8]| i64::from_le_bytes(profile[0x6DC0..0x6DC8].try_into().unwrap());

        std::env::remove_var("D1_UNLOCK_CLOCK");
        assert!(used(714).push.is_some() && used(714).push.is_some(), "without a clock: as before");
        assert_eq!((held(), ends(&store_io::load(&[], 0).unwrap().profile)), ((1, 3), 0));

        std::env::set_var("D1_UNLOCK_CLOCK", "now");
        let start = crate::live_clock().unwrap();
        let first = used(718);
        let end = ends(&store_io::load(&[], 0).unwrap().profile);
        assert!((start + 300..start + 330).contains(&end), "{}", first.what);
        let sent = first.committed.unwrap().profile.unwrap();
        assert_eq!(ends(&crate::vendor::decode_object(&crate::vendor::oracle_path(), "0x80801743", &sent, "synthesis-cooldown").unwrap()), end);
        for content in [714, 718] {
            let refused = used(content);
            assert!(refused.push.is_none() && refused.what.contains("s left"), "{}", refused.what);
        }
        assert_eq!(held(), (1, 2), "a refused use takes nothing");

        // A Jackolyte and a telemetry hold back the next one the same way, each on its own row.
        let before = store_io::load(&[], 0).unwrap();
        let mut seeded = before.clone();
        for content in [721, 725, 723, 722, 5545] {
            seeded.give(content, 2, 100).unwrap();
        }
        store_io::commit(&before, &seeded, "seed").unwrap();
        for (content, row, seconds) in [(721, 19, 1_800), (725, 6, 1_800), (723, 4, 1_800), (722, 21, 7_200), (5545, 31, 7_200)] {
            assert!(stack_use(&ops::ItemSelector { instanced: false, instance: 0, index: content }, 2, true));
            assert!(used(content).push.is_some() && used(content).push.is_none(), "{content}");
            let now = store_io::load(&[], 0).unwrap();
            let end = i64::from_le_bytes(now.profile[0x6DC0 + 8 * row..][..8].try_into().unwrap());
            assert!((start + seconds..start + seconds + 100).contains(&end) && now.quantity(content as u16) == 1, "{content}: {end}");
        }
        match was {
            Some(v) => std::env::set_var("D1_UNLOCK_CLOCK", v),
            None => std::env::remove_var("D1_UNLOCK_CLOCK"),
        }
        crate::player_store::TEST_STORE.with(|t| t.set(None));
    }

    /// Every consumable whose definition names a row of the content's list is on the Guardian for as long as its action says.
    #[test]
    fn a_consumable_shows_its_effect_for_its_own_time() {
        for (hash, row, seconds) in [
            (2_910_404_660, 4, 1_800), (3_219_669_415, 4, 1_800), (4_159_731_660, 5, 1_800), (729_893_597, 6, 1_800), (846_470_091, 7, 1_800),
            (1_485_751_393, 8, 1_800), (2_610_276_738, 9, 1_800), (3_036_931_873, 10, 1_800), (323_927_027, 11, 1_800), (4_141_501_356, 12, 1_800),
            (927_802_664, 13, 1_800), (3_446_457_162, 14, 600), (3_783_295_803, 15, 600), (1_043_138_475, 16, 600), (1_772_853_454, 17, 600),
            (3_077_260_836, 19, 1_800), (3_077_260_837, 21, 7_200), (2_929_837_733, 25, 1_800), (705_234_570, 26, 1_800), (3_371_478_409, 27, 1_800),
            (2_220_921_114, 31, 7_200), (1_500_229_041, 32, 7_200), (1_603_376_703, 33, 7_200), (1_001_256_553, 35, 1_800), (1_001_256_552, 36, 1_800),
            (1_001_256_555, 37, 1_800), (1_411_992_893, 38, 7_200), (1_411_992_892, 39, 7_200), (1_411_992_894, 40, 7_200), (179_068_201, 42, 1_800),
            (179_068_200, 43, 1_800),
        ] {
            let content = crate::content::item_index(hash).unwrap() as i16;
            assert_eq!(timed(content), Some((row, seconds)), "{hash}");
            assert!(stack_use(&ops::ItemSelector { instanced: false, instance: 0, index: content }, 1, true), "{hash}");
        }
    }

    /// The cooldown by itself: over at its end, and an end the clock can't have meant is no cooldown.
    #[test]
    fn a_cooldown_ends() {
        let mut s = snapshot();
        assert!(start_cooldown(&mut s, SYNTHESIS_ROW, SYNTHESIS_SECONDS, None).is_ok() && s.log.is_empty());
        start_cooldown(&mut s, SYNTHESIS_ROW, SYNTHESIS_SECONDS, Some(1_000)).unwrap();
        assert_eq!(s.log, vec![snapshot::Touch::Profile]);
        let running = s.clone();
        for (now, allowed) in [(1_000, false), (1_297, false), (1_298, true), (1_300, true), (500, true)] {
            let mut s = running.clone();
            assert_eq!(start_cooldown(&mut s, SYNTHESIS_ROW, SYNTHESIS_SECONDS, Some(now)).is_ok(), allowed, "{now}");
            assert_eq!(s != running, allowed, "{now}: a refused one changes nothing");
        }
    }

    /// A purchase, a claim or a kill works on a copy of the save and writes it back: a request that arrives meanwhile
    /// waits for that save and starts from it, and one that can't get its turn changes nothing.
    #[test]
    fn a_request_waits_for_the_save_in_progress() {
        use crate::rewards::enemy_drops;
        let Some(m) = test_store() else { return };
        let before = store_io::load(&[], 0).unwrap();
        let mut seeded = before.clone();
        seeded.give(7458, 2, 99).unwrap();
        store_io::commit(&before, &seeded, "seed").unwrap();
        let open = || answer(402, Job::Consume(ops::ItemSelector { instanced: false, instance: 0, index: 7458 }), 5);
        let (held, go) = (std::sync::Barrier::new(2), std::sync::Barrier::new(2));
        std::thread::scope(|t| {
            t.spawn(|| {
                let op = crate::vendor::between_ops();
                let mut copy = m.lock().unwrap().chr().profile_object.clone().unwrap();
                held.wait();
                std::thread::sleep(std::time::Duration::from_millis(300));
                enemy_drops::add(&mut copy, 7458, 0x8000_0001, 7).unwrap();
                m.lock().unwrap().chr_mut().profile_object = Some(copy);
                crate::vendor::save_turn_over(); // saved: the rest of the op waits for the client
                go.wait();
                drop(op);
            });
            held.wait();
            let ran = open().push.is_some();
            go.wait(); // before the assert: a failed one would leave the other thread waiting for ever
            assert!(ran, "it ran while the op still waited for the client");
        });
        let mut kept = m.lock().unwrap().chr().profile_object.clone().unwrap();
        assert!(enemy_drops::clear(&mut kept), "the op's change is still there");
        assert_eq!(store_io::load(&[], 0).unwrap().quantity(7458), 1, "and so is the request's");

        // As a player of its own: the tests that run beside this one must not wait for the five seconds too.
        let own = Some(crate::player_store::Identity { account: 0xD101_0000_0BBB_B001, character: 0xD101_0000_0BBB_B101, profile: 0xD101_0000_0BBB_B201 });
        std::thread::scope(|t| {
            t.spawn(|| {
                crate::players::run_as(own, || {
                    let _op = crate::vendor::between_ops();
                    held.wait();
                    go.wait();
                })
            });
            held.wait();
            let refused = crate::players::run_as(own, open).push.is_none();
            go.wait();
            assert!(refused, "no turn in five seconds: refused");
        });
        assert_eq!(store_io::load(&[], 0).unwrap().quantity(7458), 1);
        crate::player_store::TEST_STORE.with(|t| t.set(None));
    }

    /// Two opens back to back, each delivered as `serve`'s caller does: the second starts from the
    /// first's profile. The codec needs the executable.
    #[test]
    fn two_quick_opens_keep_both_prizes() {
        use crate::player_store::TEST_STORE;
        if test_store().is_none() {
            return;
        }
        let before = store_io::load(&[], 0).unwrap();
        let mut seeded = before.clone();
        seeded.give(7458, 2, 99).unwrap();
        // Not delivered: a push that fails loses nothing, and pays nothing twice.
        store_io::commit(&before, &seeded, "seed").unwrap();
        assert_eq!(store_io::load(&[], 0).unwrap().quantity(7458), 2);
        let bag = ops::ItemSelector { instanced: false, instance: 0, index: 7458 };
        // What is held besides the bags, by content.
        let held = || {
            let s = store_io::load(&[], 0).unwrap();
            let mut h: std::collections::BTreeMap<u16, u32> = Default::default();
            let profile = (0..snapshot::PROFILE_SLOTS).map(|n| s.profile_slot(n)).map(|e| (e.0, e.2));
            for (c, q) in profile.chain(s.account.values().copied()).filter(|e| e.0 != 0xFFFF && e.0 != 7458) {
                *h.entry(c).or_default() += q;
            }
            (h, s.quantity(7458))
        };
        let open = || {
            let served = answer(402, Job::Consume(bag), 5);
            assert!(served.push.is_some(), "{}", served.what);
            served.delivered();
        };
        open();
        let (first, _) = held();
        open();
        let (second, bags) = held();
        TEST_STORE.with(|t| t.set(None));
        assert!(first.iter().all(|(c, q)| second.get(c).is_some_and(|n| n >= q)), "the first prize stayed: {first:?} {second:?}");
        assert!(second.values().sum::<u32>() > first.values().sum::<u32>(), "the second came too: {first:?} {second:?}");
        assert_eq!(bags, 0);
    }

    #[test]
    fn nothing_is_served_with_the_gates_off() {
        // The test environment sets neither D1_SOCIAL, D1_REWARDS nor D1_STORE.
        for id in [402, 406, 801, 802, 804, 904, 1801, 1802, 1803] {
            assert!(serve(id, &[0; 32], Some(5)).is_none(), "{id}");
        }
    }
}
