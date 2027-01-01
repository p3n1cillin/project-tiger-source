// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//! The exported rule programs must satisfy the existing scoreboard consumer's contract.

use d1_activity_host::pvp::{self, fnv1, PlayerStatsEntry, ScoreRule, ScoreboardState, StatEntry};
use d1_activity_host::scoreboard_rows::{self, Columns};
use serde_json::Value;

/// The definitions the Crucible's modes play by (Sparrow Racing's is another): kills by deaths in column 24.
fn crucible_definitions() -> Vec<Value> {
    let doc: Value = serde_json::from_str(include_str!("../../../../fixtures/56578/activities/scoreboard-definitions.json")).unwrap();
    let ratio = Some(u64::from(fnv1("kd_ratio")));
    let own: Vec<Value> = doc["data"].as_array().unwrap().iter().filter(|d| d["player_stats"][24].as_u64() == ratio).cloned().collect();
    assert_eq!(own.len(), 12);
    own
}

/// What column `stat` shows for a player with these stats.
fn shown(stat: u32, stats: &[(u32, f64)]) -> f64 {
    let stats = stats.iter().map(|&(name_hash, value)| StatEntry { name_hash, value }).collect();
    let state = ScoreboardState { players: vec![PlayerStatsEntry { character_key: "1".into(), stats, team: None }], ..Default::default() };
    let image = scoreboard_rows::image(&state, &Columns { player: vec![Some(stat)], team: vec![], global: vec![] }, &|_| Some([1; 8]));
    let at = scoreboard_rows::PLAYER_ROWS + scoreboard_rows::ROW_STATS;
    f64::from(f32::from_le_bytes(image[at..at + 4].try_into().unwrap()))
}

#[test]
fn the_worked_out_columns_are_the_definitions_own_programs() {
    let ours = scoreboard_rows::RATIOS.iter().copied().chain([("kd_spread", "kills", "deaths")]);
    for d in crucible_definitions() {
        let programs = d["derived_stats"].as_array().unwrap();
        let of = |stat: u32| programs.iter().filter(move |p| p["stat_name"].as_u64() == Some(u64::from(stat)));
        for (name, x, y) in ours.clone() {
            // Zone Control's has no score by kills or by lives.
            assert!(name.starts_with("score_per_") || of(fnv1(name)).count() > 0, "{name}");
            for p in of(fnv1(name)) {
                assert_eq!(p["vars"], serde_json::json!([fnv1(x), fnv1(y)]), "{name}");
                let code: Vec<u8> = serde_json::from_value(p["bytecode"].clone()).unwrap();
                let consts: Vec<f64> = serde_json::from_value(p["consts"].clone()).unwrap();
                for (a, b) in [(6.0, 0.0), (6.0, 1.0), (6.0, 4.0), (0.0, 3.0), (0.0, 0.0)] {
                    let want = pvp::run_bytecode(&code, &consts, |i| [a, b][usize::from(i)]);
                    assert_eq!(shown(fnv1(name), &[(fnv1(x), a), (fnv1(y), b)]), want, "{name} of {a} and {b}");
                }
            }
        }
        let best = of(pvp::BEST_SPREE).next().unwrap();
        assert_eq!(best["vars"], serde_json::json!([pvp::BEST_SPREE, fnv1(pvp::KILLING_SPREE)]));
        assert_eq!(best["bytecode"], serde_json::json!([pvp::OP_PUSH_VAR, 0, pvp::OP_PUSH_VAR, 1, pvp::OP_MAX, pvp::OP_END, 0]));
    }
}

#[test]
fn the_columns_and_the_kinds_of_kills_are_the_definitions() {
    let kinds: std::collections::BTreeSet<u32> = scoreboard_rows::KILLS_WITH.iter().map(|(_, s)| fnv1(s)).collect();
    let mut ours: Vec<(u32, u32)> = scoreboard_rows::KILLS_WITH.iter().map(|(i, s)| (*i, fnv1(s))).collect();
    ours.sort_unstable();
    // The host's own names for two of them.
    let host = |h: u32| if h == fnv1("damage_assists") { fnv1("assists") } else if h == fnv1("player_deaths") { fnv1("deaths") } else { h };
    for d in crucible_definitions() {
        let stats: Vec<u32> = serde_json::from_value(d["player_stats"].clone()).unwrap();
        for (i, c) in Columns::crucible().player.iter().enumerate() {
            assert!(c.is_none_or(|c| c == host(stats[i])), "column {i}");
        }
        let rules: Vec<ScoreRule> = serde_json::from_value(d["rules"].clone()).unwrap();
        let mut theirs: Vec<(u32, u32)> = rules.iter().filter(|r| kinds.contains(&r.stat_name)).map(|r| {
            assert_eq!((r.audience, r.consts.as_slice()), (fnv1("killing_player"), [1.0].as_slice()));
            (r.incident_name, r.stat_name)
        }).collect();
        theirs.sort_unstable();
        assert_eq!(ours, theirs);
    }
}

#[test]
fn owned_content_rules_have_the_existing_scoreboard_shape() {
    let doc: Value = serde_json::from_str(include_str!(
        "../../../../fixtures/56578/activities/scoreboard-definitions.json"
    ))
    .unwrap();
    let definitions = doc["data"].as_array().unwrap();
    assert_eq!(definitions.len(), 23);
    let mut count = 0;
    for definition in definitions {
        for row in definition["rules"].as_array().unwrap() {
            let rule: ScoreRule = serde_json::from_value(row.clone()).unwrap();
            assert!(!rule.bytecode.is_empty());
            assert!(!rule.consts.is_empty());
            assert!(rule.consts.iter().all(|n| n.is_finite()));
            assert_eq!(rule.flags & !7, 0, "scope mask");
            count += 1;
        }
    }
    assert_eq!(count, 1064);
}
