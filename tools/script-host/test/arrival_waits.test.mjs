// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// No activity (strike, raid, story, quest) waits only for a spot when the party may already be past it: the wait also takes entered() of
// an encounter whose bundle only a later area past the spot loads (tools/strike-gen/arrival.mjs). The walk (arrival_walk.mjs) finds every
// spot wait in the main() of every phase script (not the waits inside the encounter .es files), so a new one without a way on fails unless it is listed here with why. Offline: nothing here says it works
// in game.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";
import { SITES, SPOT_IN } from "../tools/strike-gen/arrival.mjs";
import { SCRIPTS, fnv, phasesOf, worlds } from "./arrival_walk.mjs";

const skip = !bundlesPathFor("moon_raid_1") ? "no content export (set D1_BUNDLES_DIR)" : false;
if (skip) console.log(`# arrival_waits skipped: ${skip}`);

// Left as they are: why, then per world "phase spot, phase spot". A spot is named by the trigger or predicate the wait asks.
const LEFT = [
  ["a fight, console or other step follows the wait in this phase: a later area must not stand in for the walk to it", {
    act_cosmo_m0_5_hangar: "2 obj_m0_5_goto_hangar",
    act_cosmo_m0_highway: "6 obj_m0_m04a",
    act_cosmo_m1_dome_a: "1 obj_m1_o1a",
    act_cosmo_m4_dome_c: "1 obj_m4_o1a",
    act_mars_m01_valley: "2 pt_dunes, 2 pt_control_near, 4 sp_objective_goto",
    act_mars_m03_penthouse: "7 pt_penthouse_major_spawn",
    act_mars_m05_warbase: "5 pf_trigger_wall, 7 pf_trigger_ascend",
    act_mars_m07_lowergarden: "2 sp_objective_goto, 4 sp_objective_pit, 5 sp_objective_goto, 5 sp_objective_heart_goto, 8 pt_boss",
    act_moon_m1_launchtubes: "2 bundle_2495f541.objective_volume_reached(), 2 bundle_2495f541.accelerator_entered(), 8 pf_trigger_ghost",
    act_moon_m3_lowercitadel: "2 pf_obj_ultra_trigger, 3 pf_objective_goto",
    act_moon_m4_uppercitadel: "2 pf_objective_hellmouth_henge_goto, 4 pf_objective_uppercitadel_trigger",
    act_moon_m6_reactor: "2 sp_objective_goto, 4 sp_objective_goto",
    act_moon_m7_selection: "4 pt_crota",
    act_venus_m02_southern_tides: "3 southern_tides_objective01, 4 pt_dome",
    act_venus_m06_ketch: "1 enc_thieves_den_m06.arrived(), 2 pt_goto_dock",
    arena_champion: "2 airlock_player_monitor",
    cosmo_portal_1: "6 obj_s1_phase05_m1",
    cosmo_portal_2: "2 pt_md_10_40, 2 pt_cue3_start, 2 pt_objective_start01, 3 pt_dialog_70, 5 pt_dialog_30, 6 enc_dome_hive_portal2.arrived(), 6 obj_r1_s2_strike2_phase05_m1, 7 pt_awaken_boss01",
    mars_portal_1: "4 pt_mars_portal1_dialogue07, 7 pt_courtyard_entrance01, 7 pt_courtyard_objectives",
    mars_portal_1_com01: "4 pt_mars_portal1_dialogue07, 7 pt_courtyard_entrance01, 7 pt_courtyard_objectives",
    mars_portal_2: "3 pt_phalanx_objective, 6 enc_tank_portal2.in_repair()",
    mars_portal_2_com01: "3 pt_phalanx_objective, 3 pt_cabal_outpost, 6 enc_tank_portal2_com01.in_repair()",
    mars_portal_3_com01: "3 pf_objective_taken_int",
    mission_darksnow: "4 reveal_trigger",
    mission_elevator: "2 goto_ball, 2 goto_bridge",
    mission_fireworks: "1 pt_approach, 2 pt_locate",
    mission_hound: "4 bunker_go_to_gun_obj, 5 trenches_go_to_exterior_obj",
    mission_marathon_warlock: "1 pm_meditate_volume_1, 1 pm_meditate_volume_2, 1 pm_meditate_volume_3",
    mission_memory: "3 pt_breach_room, 3 pt_breach_blood, 3 pt_breach_bosstrigger, 5 pt_rail",
    mission_microwave: "2 arena_trigger, 3 lure_trigger",
    mission_mutt: "6 mutt_tomb_enter_chamber_trigger_objective",
    mission_omen: "5 pt_gate",
    mission_pact: "1 obj_m7_o1a",
    mission_pug: "2 pt_gondola_approach, 5 obj_sepiks_investigate",
    mission_pursuit: "1 pike_trigger_volume_objective, 1 pool_trigger_volume_objective, 2 skolas_trigger_volume_objective, 2 summit_trigger_volume_objective",
    mission_research: "1 pt_library, 1 pt_ambush, 2 pt_bomb1",
    mission_souvenir: "2 interior_trigger+bridge_trigger",
    mission_toaster: "2 goto_volume_hold",
    mission_topknot: "5 bundle_a8d24bcb.oryx_line_crossed()",
    mission_word: "2 pt_tanker_skrimish, 3 pt_goto_dock, 4 pt_near_crate, 5 pt_fortress, 5 pt_near_lab",
    moon_portal_2: "1 pf_tv_uppercitadel_entrance, 1 pf_tv_objective_entrance",
    quest_bonzo_dlc01: "2 pt_grotto",
    quest_infidel: "3 cliff_trigger_volume_objective",
    quest_nightcrawler: "1 turret_trigger_volume_objective, 2 ledge_trigger_volume_objective",
    quest_peekaboo: "3 quarantine_trigger",
    quest_rock: "4 pm_apex",
    quest_safari: "3 vault_trigger_volume_objective+trough_trigger_volume_objective",
    raid_epiphany: "1 pt_enc_start, 3 pm_door_to_control, 3 pm_quarantine_control, 3 raid_epiphany_control.light_brand_held(), 3 raid_epiphany_control.dark_brand_held(), 8 pt_quarantine_traps",
    strike_dolphin_dlc03: "2 pt_md_10_40, 2 pt_cue3_start, 2 pt_objective_start01, 3 pt_dialog_70, 6 pt_dialog_30, 7 obj_r1_s2_strike2_phase05_m1, 8 pt_awaken_boss01",
    strike_kingpin: "3 pf_obj_goto_lowercitadel, 4 pf_obj_goto_wisdom",
    strike_lobster: "1 pt_engineering_entrance01, 4 trigger_volume_ruins",
    strike_overlord: "3 pt_tank, 6 pt_open_arena",
    strike_oyster: "2 pt_to_moonthrone, 2 ketch_trigger_volume_objective",
    strike_pandora: "6 pt_bridge01, 7 pt_descended_into_pit01",
    strike_reliquary: "4 goto_carry_mind_a, 4 pt_dialog_roomentry",
    strike_starfish: "2 pt_wake_trash01, 6 obj_s1_phase05_m1",
    strike_tracker: "2 pf_find_charge, 5 strike_tracker_tracker.revealed()",
    strike_turtle_dlc03: "1 pf_tv_uppercitadel_entrance, 1 pt_spawn_gate_guards, 1 pf_tv_objective_entrance, 4 pf_tv_wormway_entrance, 5 pt_chamber_entrance01, 5 pt_loadboss01",
    strike_vampire: "2 pt_to_moonthrone+bundle_b4046ff3.ketch_reached(), 3 eye_trigger_volume_objective, 4 bay_trigger_volume_objective, 6 depot_trigger_volume_objective",
    venus_portal_1: "1 engineering_bubble_objective, 4 trigger_volume_ruins",
    venus_portal_2: "7 enc_technogod_portal2.at_coffin()",
    venus_portal_2_redux: "7 enc_technogod_portal2_redux.at_coffin()",
  }],
  ["no area past the spot (the last one of an activity included) loads a bundle that proves it: one no earlier phase loads and the party's scripts have not already reached", {
    act_cosmo_m1_dome_a: "1 obj_m1_o1c",
    act_cosmo_m4_dome_c: "4 obj_m4_finish",
    act_cosmo_m6_rasputin: "2 sp_objective_goto_terminal",
    act_mars_m03_penthouse: "5 pf_objective_penthouse_goto, 6 pf_objective_penthouse_trigger",
    act_mars_m05_warbase: "6 pf_objective_goto",
    act_mars_m06_subway: "6 pf_objective_subway_goto",
    act_moon_m1_launchtubes: "5 pt_guardian_down, 7 bundle_43f9e8c0.court_interior_reached()",
    act_moon_m4_uppercitadel: "3 pf_objective_uppercitadel_goto",
    act_moon_m5_strength: "5 pf_objective_goto, 6 pf_obj_ritual_trigger",
    act_moon_m7_selection: "2 sp_objective_goto, 3 sp_objective_goto",
    act_venus_m01_engineering: "3 pt_entrance",
    act_venus_m02_southern_tides: "2 southern_tides_objective, 4 pf_po_return",
    act_venus_m06_ketch: "3 pt_goto_throne",
    act_venus_m07_northern_tides: "3 pt_top_stairs",
    cosmo_portal_2: "6 enc_dome_hive_portal2.in_boss_arena()",
    mars_portal_2: "5 pf_obj_tank_goto",
    mars_portal_2_com01: "5 pf_obj_tank_goto",
    mission_darksnow: "5 goto_airfield_trigger_volume_objective, 6 ship_fly_in_trigger, 6 exfil_trigger_volume_objective",
    mission_deja: "7 destination_trigger, 8 launchtubes_trigger, 9 destination_trigger, 10 destination_trigger",
    mission_destroyer: "1 goto_bubble_block, 3 goto_carry",
    mission_elevator: "3 goto_boss_trigger_volume_objective",
    mission_marathon_titan: "1 pm_enter_forge",
    mission_marathon_warlock: "2 pm_cutscene_trigger",
    mission_microwave: "1 base_trigger",
    mission_mutt: "5 mutt_tomb_enter_elevator_trigger_objective",
    mission_omen: "4 bundle_14d44d70.wall_entered(), 4 bundle_14d44d70.retreat_started(), 4 pt_scan_first_statue, 5 pt_enter_gate",
    mission_pact: "3 obj_m7_o3b",
    mission_pitbull: "3 pitbull_atrium_drop_down_objective",
    mission_pug: "3 obj_escape_gondola, 4 obj_ascend_mountain",
    mission_pursuit: "3 ledge_trigger_volume_objective",
    mission_souvenir: "2 bridge_trigger, 2 end_trigger, 3 end_trigger",
    mission_toaster: "3 goto_volume_deck",
    mission_topknot: "7 goto_volume_orb",
    mission_touchdown: "4 investigate_cabal",
    mission_traitor: "3 pf_ascend_tower, 3 pf_cross_chasm, 4 pf_find_boss",
    mission_turing: "2 goto_mind_a, 3 goto_checkpoint, 4 goto_door_charge, 6 goto_elevator",
    mission_word: "5 bundle_7af7ed6c.hideout_reached()",
    moon_raid_1: "3 pt_raid1_lens_bridge_complete, 4 pt_raid1_lens_hall_complete",
    quest_bonzo_dlc01: "1 pf_goto_grotto",
    quest_scissors: "2 pf_obj_northerntides_goto, 3 pf_obj_northerntides_tvo",
    quest_screw_dlc01: "1 pf_goto_temple, 2 trigger_volume_objective",
    raid_epiphany: "8 pm_door_to_scepter_complete",
    raid_promise: "9 pt_boss_start",
    strike_kingpin: "5 pf_obj_goto_reactor, 6 pf_obj_goto_boss",
    strike_oath: "4 pm_silo, 5 pt_oath_locked_boss, 6 pt_bossdoor",
    strike_pandora: "5 pf_goto_cell, 6 pt_enter_bosspit",
    strike_reliquary: "4 goto_mind_a",
    venus_raid_1: "7 enc_raid_blocks.at_the_edge(), 8 pm_chasm_end",
  }],
  ["the spot's name puts it at or inside the edge of the area that would prove arrival: not shown to lie before it", {
    moon_portal_2: "4 pf_tv_wormway_entrance",
    strike_overlord: "5 pf_enter_crux",
  }],
  ["a node capture that opens the way onward: a step to do, not a spot passed by", {
    mission_touchdown: "3 view_trigger+fallback_trigger, 3 passage_node_capture_trigger, 3 wall_node_capture_trigger, 3 breech_node_capture_trigger",
  }],
];
const LEFT_OUT = new Set(LEFT.flatMap(([, list]) => Object.entries(list).flatMap(([world, keys]) => keys.split(", ").map((k) => `${world} ${k}`))));

describe("a party already past a spot is not held by it", { skip }, () => {
  it("every spot wait also takes a later area's arrival, or is listed with why not", () => {
    const missing = [];
    const used = new Set();
    let seen = 0;
    for (const world of worlds) {
      for (const phase of phasesOf(world)) {
        for (const wait of phase.waits) {
          seen += 1;
          const key = `${world} ${phase.phase} ${wait.key}`;
          const areas = [...wait.cond.matchAll(/(\w+)\.entered\(\)/g)].map((m) => m[1]);
          // an area that counts: one past the spot (phasesOf() reads SPOT_IN)
          for (const enc of areas) if (!phase.proof.includes(enc)) missing.push(`${key}: ${enc}.entered() is not an area past the spot`);
          if (areas.length === 0 && LEFT_OUT.has(key)) used.add(key);
          else if (areas.length === 0) missing.push(`${key}: ${wait.cond} (${phase.proof.join(", ") || "nothing"} would prove arrival)`);
        }
      }
    }
    assert.deepEqual(missing, []);
    assert.deepEqual([...LEFT_OUT].filter((k) => !used.has(k)), [], "a place left out is gone or covered");
    assert.ok(seen > 350, `found ${seen}`);
  });

  it("asks an encounter whose bundle only a later area past the spot loads", () => {
    const phases = new Map();
    for (const [world, phase, enc, squad] of SITES) {
      if (!phases.has(world)) phases.set(world, phasesOf(world));
      const found = phases.get(world).find((p) => p.phase === phase);
      assert.ok(found?.proof.includes(enc), `${world} phase ${phase}: ${enc}`);
      assert.match(found.own.get(enc).text, new RegExp(`def entered\\(\\):\\r?\\n    return ${squad.replace(/[.[\]]/g, "\\$&")}(\\[0\\])?\\.area_entered\\(\\)`), `${world} ${enc}`);
    }
    const sites = new Set(SITES.map(([world, phase]) => `${world} ${phase}`));
    for (const key of Object.keys(SPOT_IN)) {
      const [world, phase] = key.split(" ");
      assert.ok(sites.has(key) || phasesOf(world).some((p) => p.phase === Number(phase) && p.proof.length === 0), `${key}: unused`);
    }
  });

  it("ends Crota's End's first phase for a party that is in the Abyss, without either spot", { skip: !findBullshcript() && "no built BullShcript checkout" }, async () => {
    const bs = await loadBullshcript();
    const file = bundlesPathFor("moon_raid_1");
    const bundles = readBundlesFile(file);
    const { slices } = JSON.parse(readFileSync(file, "utf8"));
    const active = (set) => ({ type: "active_bundles", bundles: slices.find((s) => s.slice_set === set).bundles });
    const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, join(SCRIPTS, "moon_raid_1")), bundles);
    const session = await ActivitySession.create({ activity: "moon_raid_1", bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex: 0, scripts });
    const phases = [];
    const send = (msg) => phases.push(...session.handle(msg).filter((m) => m.type === "phase").map((m) => m.name));
    const run = (seconds) => { for (let i = 0; i < seconds * 10; i++) send({ type: "tick", now: session.ticks + 1 }); };
    // As the host does: the start slice set's bundles before start (region 16, which does not load the Abyss).
    send(active(16));
    send({ type: "start" });
    send({ type: "player_spawned", key: "0" });
    const trigger = bundles.bundles.flatMap((b) => b.rows.map((r) => ({ ...r, bundle: b.bundle }))).find((r) => r.name === "raid1_hellmouth_descent_phase.pt_raid1_hellmouth_descent");
    run(5);
    send({ type: "trigger", bundle: trigger.bundle, type_index: trigger.typeIndex });
    run(120);
    assert.ok(!phases.includes("raid1_abyss_maze_phase"), `held on the Hellmouth: ${phases}`);
    send(active(0));
    run(5);
    assert.ok(phases.includes("raid1_abyss_maze_phase"), `${phases}`);
    // after a hard wipe everyone respawns behind: an area counts again only when the host reports it
    send({ type: "hard_wipe" });
    assert.equal(session.areas.size, 0);
    assert.equal(session.passed.size, 0);
  });

  it("moves A Rising Tide on for a party already past the spot, and not in the area the spot lies in", { skip: !findBullshcript() && "no built BullShcript checkout" }, async () => {
    const bs = await loadBullshcript();
    const file = bundlesPathFor("act_mars_m06_subway");
    const bundles = readBundlesFile(file);
    const { slices } = JSON.parse(readFileSync(file, "utf8"));
    const root = readFileSync(join(SCRIPTS, "act_mars_m06_subway", "es", "act_mars_m06_subway", "act_mars_m06_subway.es"), "utf8");
    const regions = [...root.matchAll(/^@phase\("(\w+)",\s*"(\w+)"/gm)].map((m) => fnv(m[2]));
    const active = (i) => ({ type: "active_bundles", bundles: slices.find((s) => s.region_hash === regions[i]).bundles });
    const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, join(SCRIPTS, "act_mars_m06_subway")), bundles);
    // [the phase, the area its spot lies in, the first area past it]: the start and the way to the lobby
    for (const [i, spot, past] of [[0, 1, 3], [2, 3, 6]]) {
      const session = await ActivitySession.create({ activity: "act_mars_m06_subway", bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex: i, scripts });
      const phases = [];
      const send = (msg) => phases.push(...session.handle(msg).filter((m) => m.type === "phase").map((m) => m.name));
      const run = (seconds) => { for (let k = 0; k < seconds * 10; k++) send({ type: "tick", now: session.ticks + 1 }); };
      send(active(i));
      send({ type: "start" });
      send({ type: "player_spawned", key: "0" });
      run(90);
      const before = phases.length;
      send(active(spot));
      run(90);
      assert.equal(phases.length, before, `phase ${i + 1} ended short of its spot: ${phases}`);
      send(active(past));
      run(90);
      assert.ok(phases.length > before, `phase ${i + 1} held: ${phases}`);
    }
  });
});
