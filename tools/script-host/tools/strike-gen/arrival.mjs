// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// A phase that waited only for a spot on the way out also ends when the party is in a later area that lies past the spot: that area's own
// bundle is active only for a client in it (sq.area_entered(), natives56578.mjs), so a party that fell, jumped or ran past the spot is not held.
// SITES is every such phase (test/arrival_waits.test.mjs walks them all and fails on a new one without this).
// Each generator calls applyArrival() after writing; running it again changes nothing. It also edits the hand-written worlds.

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// Where the recording shows the goto still active after the party entered a later slice set, the spot lies there, and arrival in that
// area is no proof of being past it (the phase's own script header says so). "world phase": [the first phase whose area counts, the
// slice set the spot lies in (a bundle it loads proves nothing)].
export const SPOT_IN = {
  "act_cosmo_m0_highway 3": [5, 24],
  "act_cosmo_m0_highway 4": [6, 96],
  "act_cosmo_m6_rasputin 2": [5, 136],
  "act_mars_m05_warbase 4": [7, 72],
  "act_mars_m05_warbase 6": [10, 224],
  "act_mars_m06_subway 1": [4, 8],
  "act_mars_m06_subway 3": [7, 96],
  "act_mars_m06_subway 6": [9, 176],
  "act_mars_m07_lowergarden 2": [4, 208],
  "act_mars_m07_lowergarden 3": [5, 32],
  "act_moon_m3_lowercitadel 1": [4, 40],
  "act_moon_m5_strength 2": [6, 24],
  "act_moon_m5_strength 5": [9, 88],
  "act_moon_m7_selection 1": [2, 24],
  "act_venus_m01_engineering 3": [7, 64],
  "act_venus_m07_northern_tides 2": [4, 168],
  "act_venus_m07_northern_tides 3": [6, 104],
  "mission_darksnow 3": [6, 8],
  "mission_darksnow 5": [8, 0],
  "mission_deja 1": [2, 88],
  "mission_deja 5": [9, 88],
  "mission_destroyer 1": [6, 0],
  "mission_pact 3": [6, 32],
  "mission_pursuit 3": [6, 184],
  "mission_toaster 3": [6, 88],
  "mission_topknot 1": [3, 152],
  "mission_topknot 3": [8, 136],
  "mission_topknot 7": [8, 128],
  "mission_traitor 3": [7, 192],
  "quest_bonzo_dlc01 1": [3, 120],
  "venus_portal_2 1": [2, 184],
  "venus_portal_2_redux 1": [2, 184],
  "venus_raid_1 2": [6, 128],
};

// world, phase number, the later area's encounter file, one of its squads, a text of each wait of that phase that also takes arrival
export const SITES = [
  // the dig site's door is open from the start, as recorded: a party in the ruins is not held by the dig site's fight
  ["venus_portal_1", 3, "enc_ruins_strike1", "sq_ruins_ledge01", "trigger_volume_dig_site.reached", "enc_dig_site_strike1.door_open"],
  // the basement door likewise, and its end fight
  ["cosmo_portal_2", 5, "enc_dome_hive_portal2", "sq_ground_hive01", "enc_dome_c_portal2.end_cleared"],
  ["cosmo_portal_1", 1, "enc_refinery_portal1", "sq_trash01_hive01", "obj_s1_phase00_m1.reached"],
  ["cosmo_portal_1", 2, "enc_blast_portal1", "sq_tank", "pt_wake_trash01.is_triggered() or obj_s1_phase01_m1.reached()", "pt_wake_playfight01.is_triggered() or obj_s1_phase01_m1.reached()", "obj_s1_phase01_m1.reached()", "pt_refinery_central01.is_triggered()"],
  ["cosmo_portal_1", 4, "enc_blast_portal1", "sq_tank", "obj_s1_phase03_m1.reached"],
  ["cosmo_portal_2", 1, "enc_dome_c_portal2", "sq_fallen_initial01", "obj_r1_s2_strike2_phase00_m1.reached"],
  ["cosmo_portal_2", 4, "enc_dome_hive_portal2", "sq_ground_hive01", "obj_r1_s2_strike2_phase03_m2.reached()"],
  ["mars_portal_1", 1, "enc_penthouse_portal1", "sq_foyer_psion01", "pf_tv_entrance.reached()"],
  ["mars_portal_1", 3, "enc_penthouse_portal1", "sq_foyer_psion01", "pt_atrium_door_hack02.is_triggered()"],
  ["mars_portal_1", 5, "enc_courtyard_portal1", "sq_courtyard_cabal01a", "pt_penthouse_entrance01.is_triggered()", "pt_penthouse_door_hack03.is_triggered()", "pt_mars_portal1_dialogue11.is_triggered()"],
  ["mars_portal_1_com01", 1, "enc_penthouse_portal1_com01", "sq_foyer_psion01", "pf_tv_entrance.reached()"],
  ["mars_portal_1_com01", 3, "enc_penthouse_portal1_com01", "sq_foyer_psion01", "pt_atrium_door_hack02.is_triggered()"],
  ["mars_portal_1_com01", 5, "enc_courtyard_portal1_com01", "sq_courtyard_cabal01a", "pt_penthouse_entrance01.is_triggered()", "pt_penthouse_door_hack03.is_triggered()", "pt_mars_portal1_dialogue11.is_triggered()"],
  ["mars_portal_2", 2, "enc_tank_portal2", "sq_staging_anchor1", "pf_obj_gatehouse_outer_goto.reached()"],
  ["mars_portal_2_com01", 2, "enc_tank_portal2_com01", "sq_tank_taken_upper", "pf_obj_gatehouse_outer_goto.reached()"],
  ["mars_portal_3", 1, "enc_uppergarden_portal3", "sq_hypo", "pf_objective_upper.reached"],
  ["mars_portal_3_com01", 1, "enc_uppergarden_portal3_com01", "sq_hypo", "pf_objective_upper.reached()"],
  ["moon_portal_2", 3, "enc_wormway_portal2", "sq_bossbattle_boss01", "enc_uppercitadel_portal2.first_roar() or enc_uppercitadel_portal2.second_roar() or pf_tv_lowercitadel_entrance.reached()", "enc_uppercitadel_portal2.second_roar() or pf_tv_lowercitadel_entrance.reached()"],
  ["moon_raid_1", 2, "raid1_lens_bridge", "sq_red_knight", "pt_phase_complete.is_triggered"],
  ["raid_epiphany", 1, "raid_epiphany_platforming", "sq_mid_boomer", "pm_rob_complete.test"],
  ["raid_epiphany", 2, "raid_epiphany_control", "sq_light_top", "pm_encounter_complete.test"],
  ["raid_epiphany", 5, "raid_epiphany_traps", "o_notch_boss", "plate.test_any_inside()", "pm_chamber_end.test_any_inside()"],
  ["raid_epiphany", 7, "raid_epiphany_scepter", "sq_twin1", "pm_door_to_scepter_complete.test"],
  ["raid_promise", 1, "raid_promise_nest_boss", "sq_machine", "pt_complete_phase.is_triggered"],
  ["raid_promise", 2, "raid_promise_horizon", "sq_p1_final_wave", "pm_complete_phase.test_any_inside()"],
  ["raid_promise", 3, "raid_promise_horizon", "sq_p1_final_wave", "pt_complete_phase.is_triggered()"],
  ["raid_promise", 4, "raid_promise_horizon", "sq_p1_final_wave", "pt_complete_phase.is_triggered"],
  ["raid_promise", 6, "raid_promise_guard", "sq_intro", "pm_spawn_loot.test_any_inside()"],
  ["raid_promise", 7, "raid_promise_guard", "sq_intro", "pt_complete_phase.is_triggered()"],
  ["raid_promise", 8, "raid_promise_guard", "sq_intro", "pm_air_lock_1.test", "pm_air_lock_2.test", "pm_air_lock_3.test"],
  ["strike_dolphin_dlc03", 1, "enc_dolphin_dome_c_dlc03", "sq_fallen_initial01", "obj_r1_s2_strike2_phase00_m1.reached"],
  ["strike_dolphin_dlc03", 4, "enc_dolphin_array_dlc03", "sq_fallen_overwatch", "obj_r1_s2_strike2_phase03_m2.reached"],
  ["strike_kingpin", 1, "strike_kingpin_lowercitadel", "sq_taken", "pf_obj_goto_wormway_exit.reached()"],
  ["strike_kingpin", 3, "strike_kingpin_reactor", "sq_kingpin_boss", "pf_obj_fight_taken.reached()"],
  ["strike_kingpin", 4, "strike_kingpin_reactor", "sq_kingpin_boss", "pf_obj_fight_taken.reached"],
  ["strike_oath", 1, "enc_oath_bunker", "sq_oath_outside", "pt_talkytalky.is_triggered"],
  ["strike_oath", 2, "enc_oath_silo", "sq_oath_silo1", "enc_oath_bunker.at_inner_door()"],
  ["strike_overlord", 2, "enc_deck_overlord", "sq_performance01", "pf_hold_door.reached()"],
  ["strike_oyster", 1, "bundle_cc212d95", "sq_captain", ".exit_reached()"],
  ["strike_pandora", 2, "enc_tower_pandora", "sq_right_shrieker", "pf_goto_tower.reached"],
  ["strike_reliquary", 1, "enc_mind_a_reliquary", "sq_mind_a_fodder", "goto_drysea.reached()", "trigger_bubble_objective_hive_shore.reached()"],
  ["strike_reliquary", 3, "enc_crypt_reliquary", "sq_stage1_minigunners", "trigger_bubble_objective_mind_a.reached()"],
  ["strike_starfish", 1, "enc_refinery_starfish", "sq_trash01_hive01", "obj_s1_phase00_m1.reached"],
  ["strike_starfish", 2, "enc_blast_starfish", "sq_fallen_left01", "pt_refinery_central01.is_triggered()"],
  ["strike_starfish", 4, "enc_ship_starfish", "sq_bossbattle_fallen01", "obj_s1_phase03_m1.reached()"],
  ["strike_starfish", 5, "enc_ship_starfish", "sq_bossbattle_fallen01", "pt_d9_ship_entry.is_triggered"],
  ["strike_tracker", 1, "strike_tracker_southerntides", "sq_skiff_campus", "pf_obj_goto_southerntides.reached"],
  ["strike_tracker", 3, "strike_tracker_tracker", "sq_initial_pickup_adds", "strike_tracker_northerntides.at_gate()"],
  ["strike_tracker", 4, "strike_tracker_tracker", "sq_initial_pickup_adds", "pf_obj_goto_tracker.reached"],
  ["strike_vampire", 1, "bundle_b4046ff3", "sq_captain", ".exit_reached()"],
  ["venus_portal_2", 1, "enc_fallen_dock_portal2", "sq_fallen01", "pt_thieves_den.is_triggered"],
  ["venus_portal_2_redux", 1, "enc_fallen_dock_portal2_redux", "sq_taken01", "pt_thieves_den.is_triggered"],
  ["venus_raid_1", 2, "enc_raid_cavern", "reward_vault", "somebody_there()"],
  // story and quest worlds. A name with a dot is a row of a class instance (a bundle with no squad of its own).
  ["act_cosmo_m0_highway", 2, "bundle_fc0e45a3", "sq_fallen_first_vandal", "obj_m0_phase00_m1.reached()"],
  ["act_cosmo_m0_highway", 3, "bundle_9243dffb", "sq_fallen_m0_drop_1", "obj_investigate_wall.reached()"],
  ["act_cosmo_m0_highway", 4, "bundle_062dd95d", "sq_m0_fallen_gating", "obj_goto_graveyard.reached()"],
  ["act_cosmo_m2_dome_c", 2, "enc_dome_c_m2", "sq_fallen_piperoom01a", "obj_m2_o2a.reached()"],
  ["act_cosmo_m6_rasputin", 1, "bundle_bc9a36c7", "o_door", "sp_objective_goto.reached()"],
  ["act_mars_m03_penthouse", 1, "bundle_4b13d95c", "pf_placement_m03_button._object", "pf_objective_downtown_goto.reached()"],
  ["act_mars_m03_penthouse", 2, "enc_atrium_m03", "sq_office_cabal_support1", "pf_objective_downtown_trigger.reached()"],
  ["act_mars_m03_penthouse", 3, "enc_penthouse_m03", "sq_room0_support1", "pf_objective_atrium_goto.reached()"],
  ["act_mars_m03_penthouse", 4, "enc_penthouse_m03", "sq_room0_support1", "pf_objective_atrium_trigger.reached()"],
  ["act_mars_m05_warbase", 1, "enc_rubicon_amb1", "sq_second_floor_rear", "pf_objective_goto.reached()"],
  ["act_mars_m05_warbase", 2, "bundle_77e0c26a", "pf_placement_button._object", "pf_objective_goto.reached()"],
  ["act_mars_m05_warbase", 4, "enc_warbase_m05", "sq_bridge_a_a", "pf_objective_goto.reached()"],
  ["act_mars_m06_subway", 1, "enc_lobby_m06", "sq_s_cloud1_support1", "pf_objective_battleground_goto.reached()"],
  ["act_mars_m06_subway", 3, "enc_subway_m06", "sq_plat_wide_support1", "pf_objective_lobby_goto.reached()"],
  ["act_mars_m06_subway", 4, "enc_subway_m06", "sq_plat_wide_support1", "pf_objective_lobby_s_trigger.reached()"],
  ["act_mars_m06_subway", 5, "enc_subway_m06", "sq_plat_wide_support1", "pf_objective_lobby_n_trigger.reached()"],
  ["act_mars_m07_lowergarden", 2, "enc_catacombs_m07", "sq_hall_goblin_a", "sp_objective_gate.reached()"],
  ["act_mars_m07_lowergarden", 3, "enc_uppergarden_m07", "sq_overlook_hobgoblin", "sp_objective_goto.reached()"],
  ["act_moon_m1_launchtubes", 4, "bundle_43f9e8c0", "sq_gate_knights", "pf_objective_goto.reached()"],
  ["act_moon_m3_lowercitadel", 1, "enc_strength_m3", "sq_m3_guard_front", "pf_objective_goto.reached()"],
  ["act_moon_m4_uppercitadel", 1, "enc_hellmouth_amb1", "pf_encounter_simple_henge_wave1_a._squad[0]", "pf_objective_hellmouth_goto.reached()"],
  ["act_moon_m5_strength", 2, "bundle_d53aaa20", "sq_dark_ritual", "pf_objective_goto.reached()"],
  ["act_moon_m5_strength", 3, "bundle_d53aaa20", "sq_dark_ritual", "pf_obj_cine_trigger.reached()"],
  ["act_moon_m6_reactor", 3, "enc_reactor_m6", "sq_entry_trooper_a", "sp_objective_exit.reached()", "sp_objective_goto.reached()"],
  ["act_moon_m7_selection", 1, "enc_selection_m7", "sq_twist_left_trooper", "sp_objective_goto.reached()"],
  ["act_venus_m02_southern_tides", 1, "enc_southern_tides_m02", "sq_vexcloud_gate1", "ch2m2_enter_bubble.reached()"],
  ["act_venus_m05_vault", 1, "enc_archive_m05", "sq_downstairs_shanks", "pf_po_enter_bubble.reached()"],
  ["act_venus_m06_ketch", 2, "enc_ketch_m06", "sq_equipment01", "pt_ketch.is_triggered()"],
  ["act_venus_m07_northern_tides", 2, "enc_north_tides_m07", "sq_transition_front", "pf_goto_northern_tides.reached()"],
  ["mission_beagle", 2, "bundle_e5211e7b", "dropship", "obj_goto_breach.reached()"],
  ["mission_beagle", 3, "bundle_2abcc44b", "sq_cutter_1", "obj_goto_graveyard.reached()"],
  ["mission_beagle", 4, "bundle_9cf102d4", "sq_initial_hive", "pt_scan_body.is_triggered()"],
  ["mission_beagle", 5, "bundle_9cf102d4", "sq_initial_hive", "obj_goto_rocketyard.reached()"],
  ["mission_darksnow", 2, "bundle_0e747941", "init_psion_squad01", "enter_base_trigger_volume_objective.reached()"],
  ["mission_darksnow", 3, "bundle_15823806", "cabal_playfight_squad", "investigate_base_trigger_volume_objective.reached()"],
  ["mission_deja", 1, "bundle_72133705", "ambient_squads", "selection_trigger.is_triggered()"],
  ["mission_deja", 2, "bundle_f3b33635", "ambush_d_wave_1_anchor_squads", "destination_trigger.is_triggered()"],
  ["mission_deja", 5, "bundle_f3b33635", "ambush_d_wave_1_anchor_squads", "strength_trigger.is_triggered()"],
  ["mission_deja", 6, "bundle_f3b33635", "ambush_d_wave_1_anchor_squads", "quarantine_trigger.is_triggered()"],
  ["mission_elevator", 1, "bundle_9d6d5f70", "elevator_squad", "goto_ship_trigger_volume_objective.reached()"],
  ["mission_hound", 1, "bundle_9d3694b6", "hound_foundry_skiff_1_squad", "rocketyard_goto_foundry_obj.reached()"],
  ["mission_hound", 2, "bundle_d8f569fa", "hound_bluff_ext_vandal_2_squad", "foundry_goto_bluff_obj.reached()"],
  ["mission_hound", 3, "bundle_7aae6008", "hound_bunker_ext_vandal_1_squad", "bluff_goto_bunker_objective.reached()"],
  ["mission_hound", 4, "bundle_56182075", "hound_trench_1_dreg_squad", "bunker_go_to_trenches_obj.reached()"],
  ["mission_memory", 4, "bundle_3d46de1e", "sq_snowpit", "pt_breach_treasure.is_triggered()"],
  ["mission_mutt", 1, "bundle_5ea85051", "exterior_ground_inf01_squad", "mutt_tanker_goto_trigger.is_triggered()"],
  ["mission_mutt", 3, "bundle_eff29b22", "hvac_dropdown_inf01_squad", "mutt_fortress_goto_trigger.is_triggered()"],
  ["mission_omen", 1, "bundle_1c988963", "_sq_front_room_floor_fodder", "pt_start_next_phase_trigger.is_triggered()"],
  ["mission_paradox", 1, "bundle_f93d2241", "wave_1_skirmisher_squads", "bundle_795379bc.gate_reached() or baby_ruins_trigger.is_triggered()", "baby_ruins_trigger.is_triggered()"],
  ["mission_paradox", 2, "bundle_f9440ab9", "sniper_squad", "destination_trigger.is_triggered()"],
  ["mission_paradox", 3, "bundle_f9440ab9", "sniper_squad", "gate_trigger.is_triggered()"],
  ["mission_paradox", 4, "bundle_f9440ab9", "sniper_squad", "raid_pit_trigger.is_triggered()"],
  ["mission_pitbull", 1, "bundle_88fb49f0", "breadcrumbs_inf01_squad", "penthouse_monitor.test_any_inside()"],
  ["mission_souvenir", 1, "bundle_04c4619a", "taken_right_sniper_squad", "exit_trigger.is_triggered()"],
  ["mission_topknot", 1, "bundle_9e35e180", "summoner1_squad", "goto_volume_wall.reached()"],
  ["mission_topknot", 2, "bundle_9caeadd0", "door_minion1_squad", "gateway_activate_trigger.is_triggered() or enter_gateway.reached()", "enter_gateway.reached()"],
  ["mission_topknot", 3, "bundle_d07a6888", "stage1_minion1_squad", "goto_volume_tower.reached()"],
  ["mission_topknot", 6, "bundle_d07a6888", "stage1_minion1_squad", "goto_volume_shroud.reached()"],
  ["mission_touchdown", 2, "bundle_9e7d3c02", "intro_minion1_squad", "goto_core_fallback.reached()", "find_path.reached()", "objective_fallback_trigger.is_triggered()"],
  ["mission_traitor", 1, "bundle_253d3c66", "sq_fallen_btm01", "pf_enter_lower_tower.reached()"],
  ["mission_turing", 1, "bundle_5e50029c", "entry_upper_sniper_squad", "goto_rasputin_vendor.reached()"],
  ["mission_word", 1, "bundle_6387377f", "sq_dock_hive", "pt_foundry_to_tanker.is_triggered()"],
  ["mission_word", 3, "bundle_7af7ed6c", "sq_fallen_defense", "pt_near_lock.is_triggered()"],
  ["quest_hydrogen", 1, "bundle_c16fc9ec", "wave00_primary_squads", "hydrogen_goto_gatehouse_objective.reached()"],
  ["quest_hydrogen", 3, "bundle_c16fc9ec", "wave00_primary_squads", "hydrogen_main_warbase_objective.reached()"],
  ["quest_infidel", 2, "bundle_bd3354e6", "sq_skiffs", "cliff_trigger_volume_objective.reached()"],
  ["quest_lithium", 1, "bundle_75bb76f0", "sq_spider_boss", "lithium_goto_rubicon_objective.reached()"],
  ["quest_lithium", 2, "bundle_75bb76f0", "sq_spider_boss", "lithium_goto_mesa_objective.reached()"],
  ["quest_nitrogen", 1, "bundle_1e92ac86", "sq_praetorians", "nitrogen_goto_lower_garden_objective.reached()"],
  ["quest_oxygen", 1, "bundle_5b08155e", "boss", "oxygen_goto_gatehouse_outer_objective.reached()"],
  ["quest_oxygen", 3, "bundle_844f6b71", "boss", "oxygen_goto_gatehouse_objective.reached()"],
  ["quest_radium", 1, "bundle_8cde803a", "sq_gantry_support1", "sp_objective_goto_terminal.reached()"],
  ["quest_rock", 2, "bundle_ff87b71e", "sq_hallways01", "pt_engineering.is_triggered()"],
  ["quest_safari", 2, "bundle_f300fb1f", "sq_or_1_guard_a", "trough_trigger_volume_objective.reached()"],
];

// The Abyss already asked its encounter; its answer was one spot (the cheese monitor) alone.
const ABYSS = ["moon_raid_1", "raid1_abyss_maze", "def entered():\n    return pm_check_for_cheese_message.was_entered()",
  "# The host makes a bundle active only for a slice set the client is in; the monitor is the second sign.\ndef entered():\n    return sq_thrall_bridge.area_entered() or pm_check_for_cheese_message.was_entered()"];

const WHY = "# or a later area: its bundle is active only for a client in it, so a spot on the way that was passed by holds nothing (ours)";
const ENTERED = (ref) => `# The host makes a bundle active only for a slice set the client is in: this one answers that the party is here.\ndef entered():\n    return ${ref}.area_entered()\n`;
const ARRIVAL_HEAD = "## A party already past the spot (ours)";
const arrivalNote = (phases) =>
  `Ours: ${phases.length === 1 ? `phase ${phases[0]}` : `phases ${phases.join(", ")}`} ended on a spot on the way out. That wait now also ends when the client reports a later area past the spot (the host says which area bundles are active), so a party that ran or fell past the spot is not held. No timer, and no earlier fight or console wait is touched. Only waits in the phase scripts are covered, not those inside the encounter files. Offline results only: nothing here says how it plays in game.`;
const SCRIPTS = fileURLToPath(new URL("../../../../ps4/scripts/56578", import.meta.url));

function edit(file, change) {
  const raw = readFileSync(file, "utf8");
  const crlf = raw.includes("\r\n");
  const out = change(raw.replace(/\r\n/g, "\n"));
  const text = crlf ? out.replace(/\n/g, "\r\n") : out;
  if (text !== raw) writeFileSync(file, text);
}

export function applyArrival(out = process.env.D1_STRIKE_GEN_OUT ?? SCRIPTS) {
  for (const [world, phase, enc, squad, ...waits] of SITES) {
    const dir = `${out}/${world}/es/${world}`;
    if (!existsSync(`${dir}/${world}.es`)) continue;
    const missions = [...readFileSync(`${dir}/${world}.es`, "utf8").matchAll(/^(\w+) \w+\r?$/gm)].map((m) => m[1]).filter((m) => m.startsWith(world));
    edit(`${dir}/${world}/${missions[phase - 1]}.esp`, (text) => {
      let [head, main] = text.split("script main():");
      const lines = main.split("\n");
      let first = true;
      for (const wait of waits) {
        const at = lines.flatMap((l, k) => (l.trim().startsWith("sleep_until(") && l.includes(wait) ? [k] : []));
        if (!at.length) throw new Error(`${world} phase ${phase}: no wait with ${wait}`);
        for (const k of at) {
          const [code, ...note] = lines[k].split("  #");
          if (!code.includes(`${enc}.entered()`)) lines[k] = [code.trimEnd().replace(/\)$/, ` or ${enc}.entered())`), ...note].join("  #");
        }
        if (first && !lines.some((l) => l.trim() === WHY)) lines.splice(at[0], 0, /^\s*/.exec(lines[at[0]])[0] + WHY);
        first = false;
      }
      if (!new RegExp(`^encounter_handle ${enc}$`, "m").test(head)) {
        const handles = [...head.matchAll(/^encounter_handle \w+$/gm)];
        const at = handles.length ? handles.at(-1).index + handles.at(-1)[0].length : -1;
        head = at >= 0 ? `${head.slice(0, at)}\nencounter_handle ${enc}${head.slice(at)}`
          : head.replace(/\n*(?=(@hard_wipe\(\)\n)?[^\n]*script init\(\))/, `\nencounter_handle ${enc}\n\n`);
      }
      return `${head}script main():${lines.join("\n")}`;
    });
    edit(`${dir}/${world}/${enc}.es`, (text) => {
      if (/^def entered\(\):/m.test(text)) return text;
      const name = squad.split(".")[0]; // a squad, an object, or a row of a class instance
      const array = new RegExp(`^static_array<squad, \\d+> ${name}$`, "m").test(text);
      if (!array && !new RegExp(`^\\w+ ${name}$`, "m").test(text)) throw new Error(`${world}: ${enc} has no ${name}`);
      return `${text.replace(/\n+$/, "")}\n\n${ENTERED(array ? `${squad}[0]` : squad)}`;
    });
  }
  for (const [world, sites] of Map.groupBy(SITES, (s) => s[0])) {
    const readme = `${out}/${world}/README.md`;
    if (!existsSync(readme)) continue;
    edit(readme, (text) => (text.includes(ARRIVAL_HEAD) ? text : `${text.replace(/\n+$/, "")}\n\n${ARRIVAL_HEAD}\n\n${arrivalNote(sites.map((s) => s[1]))}\n`));
  }
  const [world, enc, was, now] = ABYSS;
  const file = `${out}/${world}/es/${world}/${world}/${enc}.es`;
  if (existsSync(file)) edit(file, (text) => text.replace(was, () => now));
}
