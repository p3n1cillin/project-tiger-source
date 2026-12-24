// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// A phase that waited only for a spot on the way out also ends when the party is in the next phase's area: the next area's own bundle is
// active only for a client in it (sq.area_entered(), natives56578.mjs), so a party that fell, jumped or ran past the spot is not held.
// SITES is every such phase in the strikes and raids (test/arrival_waits.test.mjs walks them all and fails on a new one without this).
// Each generator calls applyArrival() after writing; running it again changes nothing. It also edits the hand-written worlds.

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// world, phase number, the next area's encounter file, one of its squads, a text of each wait of that phase that also takes arrival
export const SITES = [
  ["cosmo_portal_1", 1, "enc_refinery_portal1", "sq_trash01_hive01", "obj_s1_phase00_m1.reached"],
  ["cosmo_portal_1", 4, "enc_blast_portal1", "sq_tank", "obj_s1_phase03_m1.reached"],
  ["cosmo_portal_2", 1, "enc_dome_c_portal2", "sq_fallen_initial01", "obj_r1_s2_strike2_phase00_m1.reached"],
  ["mars_portal_3", 1, "enc_uppergarden_portal3", "sq_hypo", "pf_objective_upper.reached"],
  ["moon_portal_2", 4, "enc_wormway_portal2", "sq_bossbattle_boss01", "pf_tv_wormway_entrance.reached"],
  ["moon_raid_1", 2, "raid1_lens_bridge", "sq_red_knight", "pt_phase_complete.is_triggered"],
  ["raid_epiphany", 1, "raid_epiphany_platforming", "sq_mid_boomer", "pm_rob_complete.test"],
  ["raid_epiphany", 2, "raid_epiphany_control", "sq_light_top", "pm_encounter_complete.test"],
  ["raid_epiphany", 7, "raid_epiphany_scepter", "sq_twin1", "pm_door_to_scepter_complete.test"],
  ["raid_promise", 1, "raid_promise_nest_boss", "sq_machine", "pt_complete_phase.is_triggered"],
  ["raid_promise", 4, "raid_promise_horizon", "sq_p1_final_wave", "pt_complete_phase.is_triggered"],
  ["raid_promise", 8, "raid_promise_guard", "sq_intro", "pm_air_lock_1.test", "pm_air_lock_2.test", "pm_air_lock_3.test"],
  ["strike_dolphin_dlc03", 1, "enc_dolphin_dome_c_dlc03", "sq_fallen_initial01", "obj_r1_s2_strike2_phase00_m1.reached"],
  ["strike_dolphin_dlc03", 4, "enc_dolphin_array_dlc03", "sq_fallen_overwatch", "obj_r1_s2_strike2_phase03_m2.reached"],
  ["strike_kingpin", 3, "strike_kingpin_wisdom", "sq_reactor_revenant", "pf_obj_fight_taken.reached"],
  ["strike_kingpin", 4, "strike_kingpin_reactor", "sq_kingpin_boss", "pf_obj_fight_taken.reached"],
  ["strike_oath", 1, "enc_oath_bunker", "sq_oath_outside", "pt_talkytalky.is_triggered"],
  ["strike_oyster", 1, "bundle_cc212d95", "sq_captain", ".exit_reached()"],
  ["strike_overlord", 5, "enc_crux_overlord", "sq_boss_mortar", "pf_enter_crux.reached"],
  ["strike_pandora", 2, "enc_tower_pandora", "sq_right_shrieker", "pf_goto_tower.reached"],
  ["strike_pandora", 5, "enc_cell_pandora", "sq_boss", "pf_goto_cell.reached"],
  ["strike_reliquary", 1, "enc_hive_shore_reliquary", "sq_warsat_wave1", "goto_drysea.reached", "trigger_bubble_objective_hive_shore.reached"],
  ["strike_reliquary", 3, "enc_mind_a_reliquary", "sq_mind_a_fodder", "trigger_bubble_objective_mind_a.reached"],
  ["strike_starfish", 1, "enc_refinery_starfish", "sq_trash01_hive01", "obj_s1_phase00_m1.reached"],
  ["strike_starfish", 5, "enc_ship_starfish", "sq_bossbattle_fallen01", "pt_d9_ship_entry.is_triggered"],
  ["strike_tracker", 1, "strike_tracker_southerntides", "sq_skiff_campus", "pf_obj_goto_southerntides.reached"],
  ["strike_tracker", 4, "strike_tracker_tracker", "sq_initial_pickup_adds", "pf_obj_goto_tracker.reached"],
  ["strike_vampire", 1, "bundle_b4046ff3", "sq_captain", ".exit_reached()"],
  ["venus_portal_2", 1, "enc_fallen_dock_portal2", "sq_fallen01", "pt_thieves_den.is_triggered"],
  ["venus_portal_2_redux", 1, "enc_fallen_dock_portal2_redux", "sq_taken01", "pt_thieves_den.is_triggered"],
  ["venus_raid_1", 2, "enc_raid_bridge_boss", "sq_ultra_hydra", "somebody_there()"],
  ["venus_raid_1", 7, "enc_raid_throne", "sq_p_past_minotaur", "enc_raid_blocks.at_the_edge"],
];

// The Abyss already asked its encounter; its answer was one spot (the cheese monitor) alone.
const ABYSS = ["moon_raid_1", "raid1_abyss_maze", "def entered():\n    return pm_check_for_cheese_message.was_entered()",
  "# The host makes a bundle active only for a slice set the client is in; the monitor is the second sign.\ndef entered():\n    return sq_thrall_bridge.area_entered() or pm_check_for_cheese_message.was_entered()"];

const WHY = "# or the next area: its bundle is active only for a client in it, so a spot on the way that was passed by holds nothing (ours)";
const ENTERED = (ref) => `# The host makes a bundle active only for a slice set the client is in: this one answers that the party is here.\ndef entered():\n    return ${ref}.area_entered()\n`;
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
      const array = new RegExp(`^static_array<squad, \\d+> ${squad}$`, "m").test(text);
      if (!array && !new RegExp(`^squad ${squad}$`, "m").test(text)) throw new Error(`${world}: ${enc} has no ${squad}`);
      return `${text.replace(/\n+$/, "")}\n\n${ENTERED(array ? `${squad}[0]` : squad)}`;
    });
  }
  const [world, enc, was, now] = ABYSS;
  const file = `${out}/${world}/es/${world}/${world}/${enc}.es`;
  if (existsSync(file)) edit(file, (text) => text.replace(was, () => now));
}
