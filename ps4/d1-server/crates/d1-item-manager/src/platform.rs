//! SPDX-License-Identifier: GPL-2.0-or-later
//!
//! The stored Guardian in the shape of the original Destiny 1 web service, so a page written for
//! that service (TIM, tools/tim/) can show and change it. A port of d1_platform.py: `state` plays
//! the Python module `m` — its item table, store reader, codec and equip checks are the only
//! source of items and the only way to change them. Nothing here gives or deletes an item.

use std::collections::HashMap;
use std::rc::Rc;

use serde_json::{json, Value};

use crate::codec;
use crate::error::{BadRequest, Fail, Refused, Result, RouteResult};
use crate::state::{self, b64, State, SLOTS, SLOT_STRIDE};
use crate::tables::{self, Manifest};

// Error codes of the original service (bungie-api-ts PlatformErrorCodes).
const SUCCESS: i64 = 1;
const ITEM_NOT_FOUND: i64 = 1623;
const ACTION_FORBIDDEN: i64 = 1641;
const NOT_AVAILABLE_CODE: i64 = 1664;

const MEMBERSHIP_TYPE: i64 = 2; // the service's PlayStation platform number
// account bucket -> the vault bucket hash (responder store.rs VAULT_*)
const VAULT: &[(u32, u64)] = &[(0x16, 3003523923), (0x17, 138197802), (0x18, 4046403665)];
const MARK_SLOTS: [usize; 2] = [278, 279]; // currencies: character profile slots
const ACCOUNT_SLOTS: [u32; 3] = [308, 309, 310]; // account slots
const LOCK_AT: usize = 0x18; // profile slot entry: bit 0 is the lock
const ATTACK_STAT: u64 = 368428387; // the primary stat of weapons
const LIGHT_STAT: u64 = 2391494160; // listed at 0: the copy's own number is its primary stat
const ROLL_AT: usize = 0x7E;
const ROLL_BYTES: usize = 8;
const NODES_AT: usize = 0x5A;
const NODE_COUNT: usize = 36;

const PREFIX: &str = "/D1/Platform/Destiny/";

fn answer(data: Value) -> Value {
    json!({"Response": data, "ErrorCode": SUCCESS, "ThrottleSeconds": 0,
           "ErrorStatus": "Success", "Message": "Ok", "MessageData": {}})
}

fn failure(message: &str, code: i64) -> Value {
    json!({"ErrorCode": code, "ThrottleSeconds": 0, "ErrorStatus": "DestinyItemManagerRefused",
           "Message": message, "MessageData": {}})
}

// ── tables ──────────────────────────────────────────────────────────────────────────────────
/// `tables(m)`: the public definitions (manifest) and the game's bucket and progression numbers.
/// The manifest archive must be downloaded; the numbers come from the committed tables the
/// catalog already parsed (Manifest). Rc so callers can decode while holding it.
fn tables(state: &State) -> Result<Rc<Manifest>> {
    if !state.manifest_dir.join("d1-manifest-base.json.gz").is_file() {
        return Err(Refused::new("the item names are not downloaded yet (open the item manager's first page)"));
    }
    state
        .manifest
        .clone()
        .ok_or_else(|| Refused::new("the item names are not downloaded yet (open the item manager's first page)"))
}

/// `definition(t, table, key)`: the raw manifest definition, or Null.
fn definition(m: &Manifest, table: &str, key: u64) -> Value {
    m.base.entry(table, &key.to_string()).unwrap_or(Value::Null)
}

fn json_u64(v: &Value) -> Option<u64> {
    v.as_u64().or_else(|| v.as_str().and_then(|s| u64::from_str_radix(s.trim_start_matches("0x"), 16).ok()))
}

fn interpolate(points: &[(f64, f64)], x: f64) -> f64 {
    if points.is_empty() {
        return 0.0;
    }
    if x <= points[0].0 {
        return points[0].1;
    }
    for w in points.windows(2) {
        let ((x0, y0), (x1, y1)) = (w[0], w[1]);
        if x <= x1 {
            return y0 + (y1 - y0) * (x - x0) / (x1 - x0);
        }
    }
    points[points.len() - 1].1
}

fn curve_points(c: &tables::StatCurve) -> &[(f64, f64)] {
    &c.points
}

/// `primary_stat`: Attack / Defense of this copy: the game's curve at its level plus its quality
/// offset (+0x20). The quality an active "Upgrade Damage/Defense" node adds is left out.
fn primary_stat(m: &Manifest, stat_hash: u64, element: &[u8]) -> Option<Value> {
    let curve = m.stat_curves.get(&stat_hash)?;
    if curve.points.is_empty() {
        return None;
    }
    let mut level = state::ri32(element, 0x18) as f64;
    if !curve.quality_points.is_empty() {
        let offset = i16::from_le_bytes([element[0x20], element[0x21]]) as f64;
        level += interpolate(&curve.quality_points, offset);
    }
    Some(json!({"statHash": stat_hash,
                "value": interpolate(curve_points(curve), level).round_ties_even() as i64,
                "maximumValue": 0}))
}

/// `steps_reached`: (level, xp into it, xp the next one takes) along a progression's steps.
fn steps_reached(prog: &Value, xp: u64) -> (u64, i64, u64) {
    let steps: Vec<u64> = prog
        .get("steps")
        .and_then(|s| s.as_array())
        .map(|a| a.iter().map(|s| s.get("progressTotal").and_then(|x| x.as_u64()).unwrap_or(0)).collect())
        .unwrap_or_default();
    let (mut level, mut total) = (0u64, 0i64);
    for need in &steps {
        if (xp as i64) < total + *need as i64 {
            return (level, xp as i64 - total, *need);
        }
        total += *need as i64;
        level += 1;
    }
    (level, 0, steps.last().copied().unwrap_or(0))
}

fn progress(progression_hash: u64, prog: &Value, xp: u64) -> Value {
    let (level, into, need) = steps_reached(prog, xp);
    json!({"progressionHash": progression_hash, "currentProgress": xp, "level": level, "step": 0,
           "progressToNextLevel": into, "nextLevelAt": need, "dailyProgress": 0, "weeklyProgress": 0})
}

/// `talent`: (talentGridHash, nodes, progression, damageTypeHash) of one copy.
fn talent(m: &Manifest, item_def: &Value, element: Option<&[u8]>) -> (u64, Vec<Value>, Option<Value>, u64) {
    let grid_hash = item_def.get("talentGridHash").and_then(|x| x.as_u64()).unwrap_or(0);
    let grid = definition(m, "DestinyTalentGridDefinition", grid_hash);
    let Some(el) = element else {
        return (grid_hash, Vec::new(), None, 0);
    };
    if grid.is_null() || state::ru16(el, 0x58) == 0xFFFF {
        return (grid_hash, Vec::new(), None, 0);
    }
    let rolls = &el[ROLL_AT..ROLL_AT + ROLL_BYTES];
    let mut nodes = Vec::new();
    let mut damage = 0u64;
    if let Some(arr) = grid.get("nodes").and_then(|n| n.as_array()) {
        for (i, n) in arr.iter().enumerate() {
            let steps = n.get("steps").and_then(|s| s.as_array()).cloned().unwrap_or_default();
            let index = n.get("nodeIndex").and_then(|x| x.as_i64()).unwrap_or(i as i64);
            let mut step: i64 = 0;
            if n.get("isRandom").and_then(|x| x.as_bool()).unwrap_or(false) && steps.len() > 1 {
                step = if rolls.iter().all(|&b| b == rolls[0]) {
                    (rolls[0] as usize % steps.len()) as i64
                } else {
                    -1
                };
            }
            let active = index >= 0 && (index as usize) < NODE_COUNT && el[NODES_AT + index as usize] != 0;
            if active && step >= 0 && (step as usize) < steps.len() {
                damage = steps[step as usize]
                    .get("damageTypeHash")
                    .and_then(|x| x.as_u64())
                    .filter(|&d| d != 0)
                    .unwrap_or(damage);
            }
            nodes.push(json!({
                "nodeHash": i,
                "stepIndex": step,
                "isActivated": active,
                "state": 0,
                "hidden": n.get("column").and_then(|x| x.as_i64()).unwrap_or(-1) < 0,
            }));
        }
    }
    let prog_hash = grid.get("progressionHash").and_then(|x| x.as_u64()).unwrap_or(0);
    let prog = definition(m, "DestinyProgressionDefinition", prog_hash);
    let xp = state::ru32(el, 0x38) as u64;
    let prog_val = if prog.is_null() { None } else { Some(progress(prog_hash, &prog, xp)) };
    (grid_hash, nodes, prog_val, damage)
}

/// `item_row`: one item as the service lists it, or None for an entry with no public hash.
#[allow(clippy::too_many_arguments)]
fn item_row(
    state: &State,
    m: &Manifest,
    content: u16,
    soid: u64,
    quantity: u32,
    element: Option<Vec<u8>>,
    equipped: bool,
    vault: bool,
    locked: bool,
    can_equip: bool,
) -> Option<Value> {
    let known = state.items.get(&(content as u32))?;
    if known.hash.is_empty() {
        return None;
    }
    let item_hash = u64::from_str_radix(known.hash.trim_start_matches("0x"), 16).ok()?;
    let d = definition(m, "DestinyInventoryItemDefinition", item_hash);
    let el_ref = element.as_deref();
    let (grid_hash, nodes, progression, damage_hash) = talent(m, &d, el_ref);
    let mut damage_hash = damage_hash;
    if damage_hash == 0 {
        if let Some(kinds) = d.get("damageTypes").and_then(|x| x.as_array()) {
            for k in kinds.iter().filter_map(|x| x.as_u64()) {
                if k == 0 {
                    continue;
                }
                m.base.each_entry("DestinyDamageTypeDefinition", |_, x| {
                    if damage_hash == 0
                        && x.get("enumValue").and_then(|e| e.as_u64()) == Some(k)
                    {
                        damage_hash = json_u64(&x["hash"]).unwrap_or(0);
                    }
                });
                if damage_hash != 0 {
                    break;
                }
            }
        }
    }
    let damage = definition(m, "DestinyDamageTypeDefinition", damage_hash)
        .get("enumValue")
        .and_then(|x| x.as_u64())
        .unwrap_or(0);
    let primary_hash = d.get("primaryBaseStatHash").and_then(|x| x.as_u64()).unwrap_or(0);
    let primary = el_ref.and_then(|el| primary_stat(m, primary_hash, el));
    let mut stats = Vec::new();
    if let Some(p) = &primary {
        if p.get("statHash").and_then(|x| x.as_u64()) == Some(ATTACK_STAT) {
            // A weapon's base stats are its definition's; armour's rolled stats are not claimed.
            if let Some(smap) = d.get("stats").and_then(|x| x.as_object()) {
                for s in smap.values() {
                    let sh = s.get("statHash").and_then(|x| x.as_u64()).unwrap_or(0);
                    if sh == ATTACK_STAT || sh == LIGHT_STAT {
                        continue;
                    }
                    stats.push(json!({"statHash": sh,
                                      "value": s.get("value").and_then(|x| x.as_i64()).unwrap_or(0),
                                      "maximumValue": 100}));
                }
            }
        }
    }
    let non_transferrable = d.get("nonTransferrable").and_then(|x| x.as_bool()).unwrap_or(false);
    let mut row = json!({
        "itemHash": item_hash,
        "itemInstanceId": if soid != 0 { soid.to_string() } else { "0".into() },
        "isEquipped": equipped,
        "stackSize": quantity.max(1),
        "location": if vault { 2 } else { 1 },
        "bindStatus": 0, "itemLevel": 0, "qualityLevel": 0,
        "stats": stats,
        "canEquip": can_equip,
        "equipRequiredLevel": 0, "unlockFlagHashRequiredToEquip": 0,
        "cannotEquipReason": 0,
        "damageType": damage, "damageTypeHash": damage_hash,
        "damageTypeNodeIndex": -1, "damageTypeStepIndex": -1,
        "talentGridHash": grid_hash, "nodes": nodes, "perks": [],
        "useCustomDyes": false,
        "isEquipment": known.equippable,
        "isGridComplete": false,
        "transferStatus": if non_transferrable { 2 } else if equipped { 1 } else { 0 },
        "locked": locked,
        "lockable": soid != 0 && known.equippable && !vault,
        "objectives": [],
        "state": if locked { 1 } else { 0 },
    });
    if let Some(p) = primary {
        row["primaryStat"] = p;
    }
    if let Some(p) = progression {
        row["progression"] = p;
    }
    Some(row)
}

// ── reading the store ───────────────────────────────────────────────────────────────────────
fn character_of<'a>(_state: &mut State, rec: &'a Value, key: &str) -> Result<&'a Value> {
    let c = rec
        .get("characters")
        .and_then(|c| c.get(key))
        .ok_or_else(|| Refused::new("no such character"))?;
    if c.get("profile").is_none() {
        return Err(Refused::new("the store has no profile for that character yet: sign in first"));
    }
    Ok(c)
}

/// `element_lookup`: soid -> first stored item, every element decoded once up front (the codec
/// cache makes repeats free; the Python decoded lazily but every held row asks for its element).
fn elements(state: &mut State, rec: &Value) -> HashMap<u64, Option<Vec<u8>>> {
    let mut by_soid: HashMap<u64, &Value> = HashMap::new();
    if let Some(chars) = rec.get("characters").and_then(|c| c.as_object()) {
        for c in chars.values() {
            if let Some(items) = c.get("items").and_then(|x| x.as_array()) {
                for it in items {
                    if let Some(s) = it.get("soid").and_then(|x| x.as_str()) {
                        if let Ok(v) = u64::from_str_radix(s.trim_start_matches("0x"), 16) {
                            by_soid.entry(v).or_insert(it);
                        }
                    }
                }
            }
        }
    }
    let mut out = HashMap::new();
    for (soid, it) in by_soid {
        let el = it
            .get("element")
            .and_then(|x| x.as_str())
            .and_then(|s| b64(s).ok())
            .and_then(|payload| state.decode(codec::ITEM_TAG, &payload, "item", codec::ELEMENT_BYTES).ok());
        out.insert(soid, el);
    }
    out
}

fn currencies(state: &State, rec: &Value, obj: &[u8]) -> Vec<Value> {
    let mut out: Vec<(u32, u32)> = MARK_SLOTS
        .iter()
        .map(|&s| {
            let (c, _, q) = State::entry(obj, s);
            (u32::from(c), q)
        })
        .collect();
    if let Some(slots) = rec.get("account").and_then(|a| a.get("slots")).and_then(|s| s.as_object()) {
        for s in ACCOUNT_SLOTS {
            if let Some(pair) = slots.get(&s.to_string()).and_then(|x| x.as_array()) {
                if pair.len() >= 2 {
                    out.push((pair[0].as_u64().unwrap_or(0) as u32, pair[1].as_u64().unwrap_or(0) as u32));
                }
            }
        }
    }
    out.iter()
        .filter_map(|(c, q)| {
            let h = state.items.get(c).map(|d| d.hash.clone()).filter(|h| !h.is_empty())?;
            Some(json!({"itemHash": u64::from_str_radix(h.trim_start_matches("0x"), 16).unwrap_or(0), "value": q}))
        })
        .collect()
}

/// `by_bucket`: [(bucket hash, row)] -> [{bucketHash, items}].
fn by_bucket_list(rows: Vec<(u64, Option<Value>)>) -> Vec<Value> {
    // Python's dict keeps first-seen order: rows arrive in BUCKETS order, so buckets emit in that order.
    let mut out: Vec<(u64, Vec<Value>)> = Vec::new();
    for (bucket, row) in rows {
        if let Some(r) = row {
            match out.iter_mut().find(|(b, _)| *b == bucket) {
                Some((_, items)) => items.push(r),
                None => out.push((bucket, vec![r])),
            }
        }
    }
    out.into_iter().map(|(b, items)| json!({"bucketHash": b, "items": items})).collect()
}

fn character_inventory(state: &mut State, rec: &Value, key: &str) -> RouteResult<Value> {
    let m = tables(state)?;
    let c = character_of(state, rec, key)?;
    let profile_b64 = c.get("profile").and_then(|x| x.as_str()).unwrap_or("");
    let payload = b64(profile_b64)?;
    let obj = state.decode(codec::PROFILE_TAG, &payload, "profile", codec::PROFILE_BYTES)?;
    let elements = elements(state, rec);
    let worn: std::collections::HashSet<u64> = State::equipped(&obj).into_iter().filter(|&i| i != 0).collect();
    let mine = state.guardian_class(&obj);
    let mut equippable: Vec<(u64, Option<Value>)> = Vec::new();
    let mut other: Vec<(u64, Option<Value>)> = Vec::new();
    for &(bucket, (first, count, scope)) in tables::BUCKETS {
        if scope != 0 {
            continue;
        }
        let Some(&bucket_hash) = m.bucket_hashes.get(&bucket) else { continue };
        for slot in first..first + count {
            let (content, inst, qty) = State::entry(&obj, slot as usize);
            if content == 0xFFFF {
                continue;
            }
            let can = state.check_equip(&obj, slot as usize, mine.as_deref()).is_ok();
            let locked = obj[SLOTS + SLOT_STRIDE * slot as usize + LOCK_AT] & 1 != 0;
            let el = elements.get(&inst).cloned().flatten();
            let row = item_row(state, &m, content, inst, qty, el, worn.contains(&inst), false, locked, can);
            if tables::EQUIP_INDEX.iter().any(|(b, _)| *b == bucket) {
                equippable.push((bucket_hash, row));
            } else {
                other.push((bucket_hash, row));
            }
        }
    }
    Ok(json!({
        "buckets": {
            "Invisible": [],
            "Item": by_bucket_list(other),
            "Equippable": by_bucket_list(equippable),
        },
        "currencies": currencies(state, rec, &obj),
    }))
}

fn vault(state: &mut State, rec: &Value) -> RouteResult<Value> {
    let m = tables(state)?;
    let account = rec.get("account").cloned().unwrap_or(json!({}));
    let slots = account.get("slots").cloned().unwrap_or(json!({}));
    let instances = account.get("slot_instances").cloned().unwrap_or(json!({}));
    let elements = elements(state, rec);
    let mut rows: Vec<(u64, Option<Value>)> = Vec::new();
    for &(bucket, bucket_hash) in VAULT {
        let Some((first, count, _)) = tables::bucket_range(bucket) else { continue };
        for slot in first..first + count {
            let held = slots.get(slot.to_string());
            let Some(pair) = held.and_then(|x| x.as_array()) else { continue };
            if pair.is_empty() || pair[0].as_u64() == Some(0xFFFF) {
                continue;
            }
            let content = pair[0].as_u64().unwrap_or(0) as u16;
            let qty = pair.get(1).and_then(|x| x.as_u64()).unwrap_or(0) as u32;
            let inst = instances
                .get(slot.to_string())
                .and_then(|x| x.as_u64())
                .unwrap_or(0);
            let el = elements.get(&inst).cloned().flatten();
            rows.push((bucket_hash, item_row(state, &m, content, inst, qty, el, false, true, false, false)));
        }
    }
    Ok(json!({"buckets": by_bucket_list(rows)}))
}

fn class_hashes(m: &Manifest, table: &str, type_field: &str, hash_field: &str) -> HashMap<u64, u64> {
    let mut out = HashMap::new();
    m.base.each_entry(table, |_, x| {
        if let (Some(t), Some(h)) = (
            x.get(type_field).and_then(|v| v.as_u64()),
            x.get(hash_field).and_then(|v| v.as_u64()),
        ) {
            out.insert(t, h);
        }
    });
    out
}

fn account(state: &mut State, membership_id: &str) -> RouteResult<Value> {
    let m = tables(state)?;
    let rec = state.read_store()?;
    let classes = class_hashes(&m, "DestinyClassDefinition", "classType", "classHash");
    let races = class_hashes(&m, "DestinyRaceDefinition", "raceType", "raceHash");
    let on = state.signed_in();
    let chars = state.characters()?;
    let mut out = Vec::new();
    let mut coins: Vec<Value> = Vec::new();
    if let Some(rows) = chars.get("characters").and_then(|c| c.as_array()) {
        for row in rows {
            let key = row.get("key").and_then(|x| x.as_str()).unwrap_or("");
            let Ok(c) = character_of(state, &rec, key) else { continue };
            let profile_b64 = c.get("profile").and_then(|x| x.as_str()).unwrap_or("");
            let Ok(payload) = b64(profile_b64) else { continue };
            let Ok(obj) = state.decode(codec::PROFILE_TAG, &payload, "profile", codec::PROFILE_BYTES) else { continue };
            let row_cls = row.get("cls").and_then(|x| x.as_str()).unwrap_or("");
            let cls = if tables::CLASS_NAMES.contains(&row_cls) {
                row_cls.to_string()
            } else {
                state.guardian_class(&obj).unwrap_or_default()
            };
            if !tables::CLASS_NAMES.contains(&cls.as_str()) {
                continue;
            }
            let class_type = tables::CLASS_NAMES.iter().position(|&c| c == cls).unwrap_or(0) as u64;
            let row_race = row.get("race").and_then(|x| x.as_str()).unwrap_or("");
            let race_type = tables::RACES
                .iter()
                .find(|(_, s)| *s == row_race)
                .map(|(r, _)| *r as u64)
                .unwrap_or(0);
            let emblem = state.items.get(&(row.get("emblem").and_then(|x| x.as_u64()).unwrap_or(0) as u32));
            let emblem_hash = emblem.map(|e| e.hash.clone()).filter(|h| !h.is_empty()).unwrap_or_default();
            let emblem_hash = u64::from_str_radix(emblem_hash.trim_start_matches("0x"), 16).unwrap_or(0);
            let emblem_def = definition(&m, "DestinyInventoryItemDefinition", emblem_hash);
            let level = row.get("level").and_then(|x| x.as_u64()).unwrap_or(0);
            let current = on.as_ref().map(|o| key.to_lowercase() == *o).unwrap_or(false);
            out.push(json!({
                "characterBase": {
                    "membershipId": membership_id,
                    "membershipType": MEMBERSHIP_TYPE,
                    "characterId": key,
                    "dateLastPlayed": if current { "2000-01-02T00:00:00Z" } else { "2000-01-01T00:00:00Z" },
                    "powerLevel": row.get("light").and_then(|x| x.as_u64()).unwrap_or(0),
                    "classHash": classes.get(&class_type).copied().unwrap_or(0),
                    "raceHash": races.get(&race_type).copied().unwrap_or(0),
                    "genderHash": 0,
                    "genderType": if row.get("gender").and_then(|x| x.as_str()) == Some("Female") { 1 } else { 0 },
                    "classType": class_type,
                    "stats": {},
                },
                "levelProgression": {"level": level, "currentProgress": 0, "progressToNextLevel": 0,
                                     "nextLevelAt": 0, "step": 0, "progressionHash": 0,
                                     "dailyProgress": 0, "weeklyProgress": 0},
                "characterLevel": level, "baseCharacterLevel": level, "percentToNextLevel": 0,
                "isPrestigeLevel": false,
                "emblemHash": emblem_hash,
                "emblemPath": emblem_def.get("icon").and_then(|x| x.as_str()).unwrap_or(""),
                "backgroundPath": emblem_def.get("secondaryIcon").and_then(|x| x.as_str()).unwrap_or(""),
            }));
            if current || coins.is_empty() {
                coins = currencies(state, &rec, &obj);
            }
        }
    }
    if out.is_empty() {
        return Err(Refused::new("the store has no Guardian with a profile yet: sign in to the game once first").into());
    }
    let grimoire: u64 = rec
        .get("account")
        .and_then(|a| a.get("grimoire"))
        .and_then(|g| g.as_object())
        .map(|m| m.values().filter_map(|x| x.as_u64()).sum())
        .unwrap_or(0);
    Ok(json!({
        "membershipId": membership_id,
        "membershipType": MEMBERSHIP_TYPE,
        "characters": out,
        "inventory": {"buckets": {"Invisible": [], "Item": [], "Currency": []}, "currencies": coins},
        "grimoireScore": grimoire,
        "vendorReceipts": [],
        "versions": 0,
    }))
}

fn progression(state: &mut State, rec: &Value, key: &str) -> RouteResult<Value> {
    let m = tables(state)?;
    let c = character_of(state, rec, key)?;
    let profile_b64 = c.get("profile").and_then(|x| x.as_str()).unwrap_or("");
    let payload = b64(profile_b64)?;
    let obj = state.decode(codec::PROFILE_TAG, &payload, "profile", codec::PROFILE_BYTES)?;
    let n = (state::ru32(&obj, state::PROG_COUNT) & 0x7F) as usize;
    let mut rows = Vec::new();
    for k in 0..n {
        let at = state::PROG_AT + state::PROG_STRIDE * k;
        let idx = state::ru16(&obj, at + 12) as u32;
        let Some(&prog_hash) = m.prog_index_to_hash.get(&idx) else { continue };
        let prog = definition(&m, "DestinyProgressionDefinition", prog_hash);
        if prog.is_null() {
            continue;
        }
        rows.push(progress(prog_hash, &prog, state::ru32(&obj, at) as u64));
    }
    let level_hash = m.prog_index_to_hash.get(&u32::from(state::LEVEL_PROGRESSION)).copied();
    let level = rows
        .iter()
        .find(|r| r.get("progressionHash").and_then(|x| x.as_u64()) == level_hash)
        .cloned()
        .unwrap_or_else(|| progress(0, &Value::Null, 0));
    Ok(json!({
        "progressions": rows,
        "levelProgression": level,
        "baseCharacterLevel": level.get("level").cloned().unwrap_or(json!(0)),
        "isPrestigeLevel": false,
        "factionProgressionHash": 0,
        "percentToNextLevel": 0,
    }))
}

// ── routing ─────────────────────────────────────────────────────────────────────────────────
pub fn handles(path: &str) -> bool {
    path.starts_with("/D1/Platform/")
}

fn account_re() -> regex::Regex {
    regex::Regex::new(r"^\d+/Account/([A-Za-z0-9_-]{1,32})/(?:Character/([A-Za-z0-9_.-]{1,64})/(Inventory|Progression|Advisors/V2)/)?$").unwrap()
}

fn vault_re() -> regex::Regex {
    regex::Regex::new(r"^\d+/MyAccount/Vault/$").unwrap()
}

/// `get(m, path)`: the answer for one GET under /D1/Platform/.
pub fn get(state: &mut State, path: &str) -> Value {
    let path = path.split('?').next().unwrap_or(path);
    let rest = path.strip_prefix(PREFIX).unwrap_or("");
    let result: RouteResult<Value> = (|| {
        if let Some(m) = account_re().captures(rest) {
            let membership = m.get(1).map(|x| x.as_str()).unwrap_or("");
            let key = m.get(2).map(|x| x.as_str());
            let what = m.get(3).map(|x| x.as_str());
            return match (key, what) {
                (None, _) => account(state, membership).map(|d| answer(json!({"data": d}))),
                (Some(k), Some("Inventory")) => {
                    let rec = state.read_store()?;
                    character_inventory(state, &rec, k).map(|d| answer(json!({"data": d})))
                }
                (Some(k), Some("Progression")) => {
                    let rec = state.read_store()?;
                    progression(state, &rec, k).map(|d| answer(json!({"data": d})))
                }
                (Some(_), _) => Ok(answer(json!({"data": json!({
                    "activities": {}, "activityCategories": {}, "bounties": {},
                    "quests": {}, "progressions": {}, "recordBooks": {},
                })}))),
            };
        }
        if vault_re().is_match(rest) {
            let rec = state.read_store()?;
            return vault(state, &rec).map(|d| answer(json!({"data": d})));
        }
        Ok(failure("Not available on this server.", NOT_AVAILABLE_CODE))
    })();
    match result {
        Ok(v) => v,
        Err(Fail::Refused(e)) => failure(&state.say(&e.to_string()), ITEM_NOT_FOUND),
        Err(e) => {
            eprintln!("item manager: GET {path}: {e:?}");
            failure("internal error", NOT_AVAILABLE_CODE)
        }
    }
}

// ── changes ─────────────────────────────────────────────────────────────────────────────────
fn text_field(body: &Value, name: &str) -> std::result::Result<String, ()> {
    match body.get(name).and_then(|x| x.as_str()) {
        Some(s) if s.len() <= 64 => Ok(s.to_string()),
        _ => Err(()),
    }
}

fn find_slot(state: &mut State, key: &str, item_id: &str) -> Result<(Vec<u8>, usize)> {
    let rec = state.read_store()?;
    let c = character_of(state, &rec, key)?;
    let profile_b64 = c.get("profile").and_then(|x| x.as_str()).unwrap_or("");
    let payload = b64(profile_b64)?;
    let obj = state.decode(codec::PROFILE_TAG, &payload, "profile", codec::PROFILE_BYTES)?;
    let inst = if !item_id.is_empty() && item_id.bytes().all(|b| b.is_ascii_digit()) {
        item_id.parse::<u64>().unwrap_or(0)
    } else {
        0
    };
    let slot = if inst != 0 { State::instance_slot(&obj, inst) } else { None };
    match slot {
        Some(s) if State::bucket_of_slot(s).is_some() => Ok((obj, s)),
        _ => Err(Refused::new("that item is not on this Guardian (an item in the vault: take it out first)")),
    }
}

fn equip_one(state: &mut State, key: &str, item_id: &str) -> RouteResult<()> {
    let (_obj, slot) = find_slot(state, key, item_id)?;
    let item = state.audit_slot_item(slot as i64);
    let out = state.audited("equip", item, |s| s.equip(slot))?;
    if out.get("ok").and_then(|x| x.as_bool()) != Some(true) {
        return Err(Refused::new(
            out.get("error").and_then(|x| x.as_str()).unwrap_or("not equipped").to_string(),
        )
        .into());
    }
    Ok(())
}

fn set_lock(state: &mut State, key: &str, item_id: &str, locked: bool) -> RouteResult<()> {
    let rec = state.read_store()?;
    platform_signed_in(state, &rec)?;
    let (mut obj, slot) = find_slot(state, key, item_id)?;
    let at = SLOTS + SLOT_STRIDE * slot + LOCK_AT;
    obj[at] = (obj[at] & !1) | locked as u8;
    let item = state.audit_slot_item(slot as i64);
    let what = if locked { "item locked" } else { "item unlocked" };
    state.audited(if locked { "lock" } else { "unlock" }, item, |s| {
        s.backup_store("pre-lock")?;
        Ok(s.push(&obj, None, what)?)
    })?;
    Ok(())
}

/// `signed_in(m, rec)`: refuses a change to a Guardian that is not the one in the game.
fn platform_signed_in(state: &State, rec: &Value) -> RouteResult<()> {
    state.require_signed_in(rec)?;
    if state.signed_in().is_none() {
        return Err(Refused::new("no Guardian is signed in to the game").into());
    }
    Ok(())
}

/// `stored`: how many of an item the account's vault holds.
fn stored(_state: &State, rec: &Value, inst: u64, content: u32) -> i64 {
    let account = rec.get("account").cloned().unwrap_or(json!({}));
    let slots = account.get("slots").and_then(|x| x.as_object());
    let instances = account.get("slot_instances").and_then(|x| x.as_object());
    let mut total = 0i64;
    for &(bucket, _) in VAULT {
        let Some((first, count, _)) = tables::bucket_range(bucket) else { continue };
        for slot in first..first + count {
            let key = slot.to_string();
            let Some(held) = slots.and_then(|s| s.get(&key)).and_then(|x| x.as_array()) else { continue };
            if held.is_empty() || held[0].as_u64() == Some(0xFFFF) {
                continue;
            }
            let inst_here = instances
                .and_then(|i| i.get(&key))
                .and_then(|x| x.as_u64())
                .unwrap_or(0);
            let matches = if inst != 0 {
                inst_here == inst
            } else {
                held[0].as_u64() == Some(content as u64)
            };
            if matches {
                total += if inst != 0 { 1 } else { held.get(1).and_then(|x| x.as_i64()).unwrap_or(0) };
            }
        }
    }
    total
}

/// `transfer`: between the signed-in Guardian and the vault, by the store's own command.
fn transfer(state: &mut State, item_id: &str, body: &Value) -> RouteResult<()> {
    let to_vault = body.get("transferToVault").and_then(|x| x.as_bool());
    let Some(to_vault) = to_vault else {
        return Err(BadRequest("transfer".into()).into());
    };
    if item_id.is_empty() || !item_id.bytes().all(|b| b.is_ascii_digit()) {
        return Err(BadRequest("transfer".into()).into());
    }
    let inst: u64 = item_id.parse().unwrap_or(0);
    let mut content: u32 = 0;
    let mut quantity: i64 = 1;
    let what: String;
    if inst != 0 {
        what = format!("{inst:#x}");
    } else {
        let item_hash = body.get("itemReferenceHash").and_then(|x| x.as_i64());
        let stack = body.get("stackSize").and_then(|x| x.as_i64()).unwrap_or(1);
        let (Some(h), true) = (item_hash, (1..=0xFFFFFF).contains(&stack)) else {
            return Err(BadRequest("stack".into()).into());
        };
        quantity = stack;
        let h = h as u64;
        let Some(c) = state
            .items
            .iter()
            .find(|(_, x)| {
                !x.hash.is_empty()
                    && u64::from_str_radix(x.hash.trim_start_matches("0x"), 16).unwrap_or(0) == h
            })
            .map(|(c, _)| *c)
        else {
            return Err(Refused::new("no such item").into());
        };
        content = c;
        what = c.to_string();
    }
    {
        let rec = state.read_store()?;
        platform_signed_in(state, &rec)?;
    }
    let mut left = quantity;
    while left > 0 {
        state.run_files.fresh();
        // one command moves from one stack at most; after the first, our own move before this
        // one reaches the game within seconds, so wait longer for the push file to clear.
        for _ in 0..if left == quantity { 1 } else { 20 } {
            let waiting = state.push_path();
            if waiting.as_os_str().is_empty() || !waiting.exists() {
                break;
            }
            std::thread::sleep(std::time::Duration::from_millis(500));
        }
        let waiting = state.push_path();
        if !waiting.as_os_str().is_empty() && waiting.exists() {
            return Err(Refused::new(if left == quantity {
                "the last change is still waiting for the game. Try again in a moment".into()
            } else {
                format!("{} of {quantity} were moved, then the game stopped taking changes. Try the rest again in a moment", quantity - left)
            })
            .into());
        }
        let before = stored(state, &state.read_store()?, inst, content);
        let command = format!(
            "transfer {what} {}{}",
            if to_vault { "to-vault" } else { "from-vault" },
            if inst == 0 { format!(" {left}") } else { String::new() }
        );
        state.control(&command)?;
        let mut moved = 0i64;
        for _ in 0..40 {
            let after = stored(state, &state.read_store()?, inst, content);
            moved = (after - before) * if to_vault { 1 } else { -1 };
            if moved > 0 {
                break;
            }
            std::thread::sleep(std::time::Duration::from_millis(250));
        }
        if moved <= 0 {
            if state.withdraw(&command) {
                return Err(Refused::new(format!(
                    "the game's server did not answer; {} of {quantity} were moved",
                    quantity - left
                ))
                .into());
            }
            return Err(Refused::new(if left < quantity {
                format!("only {} of {quantity} were moved so far: no more here, no room there, or the server is slow", quantity - left)
            } else {
                "not moved so far: no room there, the item is equipped or cannot be moved, or the server is slow. Look again in a moment".into()
            })
            .into());
        }
        left -= moved;
    }
    Ok(())
}

/// `post(m, path, body)`: the answer for one POST under /D1/Platform/.
pub fn post(state: &mut State, path: &str, body: &Value) -> Value {
    let action = path
        .strip_prefix(PREFIX)
        .unwrap_or("")
        .trim_end_matches('/')
        .to_string();
    let result: RouteResult<Value> = (|| {
        if !matches!(action.as_str(), "EquipItem" | "EquipItems" | "SetLockState" | "TransferItem") {
            return Ok(failure("Not available on this server.", NOT_AVAILABLE_CODE));
        }
        if !body.is_object() {
            return Err(BadRequest("body".into()).into());
        }
        state.run_files.fresh();
        let key = text_field(body, "characterId").map_err(|_| Fail::from(BadRequest("characterId".into())))?;
        {
            let rec = state.read_store()?;
            if rec
                .get("characters")
                .and_then(|c| c.as_object())
                .map(|m| !m.contains_key(&key))
                .unwrap_or(true)
            {
                return Err(Refused::new("no such character").into());
            }
        }
        let selected = state.selected.clone();
        state.selected = Some(key.clone());
        let out = (|| -> RouteResult<Value> {
            match action.as_str() {
                "EquipItem" => {
                    let item_id = text_field(body, "itemId").map_err(|_| Fail::from(BadRequest("itemId".into())))?;
                    equip_one(state, &key, &item_id)?;
                    Ok(answer(json!(0)))
                }
                "TransferItem" => {
                    let item_id = text_field(body, "itemId").map_err(|_| Fail::from(BadRequest("itemId".into())))?;
                    let hash_txt = body.get("itemReferenceHash").map(|x| x.to_string()).unwrap_or_default();
                    let item = format!("item:{item_id} hash:{hash_txt}");
                    state.audited("transfer", item, |s| {
                        transfer(s, &item_id, body)?;
                        Ok(json!(null))
                    })?;
                    Ok(answer(json!(0)))
                }
                "SetLockState" => {
                    let locked = body.get("state").and_then(|x| x.as_bool());
                    let Some(locked) = locked else {
                        return Err(BadRequest("state".into()).into());
                    };
                    let item_id = text_field(body, "itemId").map_err(|_| Fail::from(BadRequest("itemId".into())))?;
                    set_lock(state, &key, &item_id, locked)?;
                    Ok(answer(json!(0)))
                }
                _ => {
                    // EquipItems
                    let ids = body.get("itemIds").and_then(|x| x.as_array());
                    let Some(ids) = ids else {
                        return Err(BadRequest("itemIds".into()).into());
                    };
                    if ids.len() > 20
                        || !ids.iter().all(|i| i.as_str().map(|s| s.len() <= 24).unwrap_or(false))
                    {
                        return Err(BadRequest("itemIds".into()).into());
                    }
                    let mut results = Vec::new();
                    for i in ids {
                        let item_id = i.as_str().unwrap_or("");
                        match equip_one(state, &key, item_id) {
                            Ok(()) => results.push(json!({"itemInstanceId": item_id, "equipStatus": SUCCESS})),
                            Err(Fail::Refused(_)) => {
                                results.push(json!({"itemInstanceId": item_id, "equipStatus": ACTION_FORBIDDEN}))
                            }
                            Err(e) => return Err(e),
                        }
                    }
                    Ok(answer(json!({"equipResults": results})))
                }
            }
        })();
        state.selected = selected;
        out
    })();
    match result {
        Ok(v) => v,
        Err(Fail::Refused(e)) => failure(&state.say(&e.to_string()), ACTION_FORBIDDEN),
        Err(Fail::BadRequest(_)) => failure("bad request", ACTION_FORBIDDEN),
        Err(e) => {
            eprintln!("item manager: POST {path}: {e:?}");
            failure("internal error", ACTION_FORBIDDEN)
        }
    }
}


