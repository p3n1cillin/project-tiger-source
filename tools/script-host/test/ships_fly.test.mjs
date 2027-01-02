// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// A mission's ship flies in, lets its squads out and leaves (strike-gen/ships.mjs); one that is only placed hangs where it appears.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { fnv1 } from "../tools/strike-gen/h.mjs";
import { PREFAB_SHIPS, SHIPS, flyShips } from "../tools/strike-gen/ships.mjs";

const SCRIPTS = fileURLToPath(new URL("../../../ps4/scripts/56578/", import.meta.url));

test("a placed ship and what it brings become one flight", () => {
  const rows = [];
  const enc = { member: (n) => rows.push(n), decl: (_t, n) => rows.push(n) };
  const out = flyShips(enc, 0x66bd8c9f, "script sc():\n    place_squads([sq_a, sq_cabal_drop_troops], [])\n    fight([sq_cabal_dropship, sq_b], [])\n");
  assert.match(out, /^script sc\(\):\n {4}place_squads\(\[sq_a\], \[\]\)\n {4}sc_fly_sq_cabal_dropship\.wake\(\)\n {4}place_squads\(\[sq_b\], \[\]\)\n {4}sleep_until\(squads_dead\(\[sq_cabal_dropship, sq_b\], \[\]\)\)\n/);
  const order = ["__pilot.place()", "_entry, 0)", "_entry, 3, true)", "drop_squad(sq_cabal_drop_troops)", "is_dropping()", "_exit, 2, false)", "__pilot.remove()"].map((s) => out.indexOf(s));
  assert.ok(order.every((at, i) => at > (order[i - 1] ?? 0)), order.join(" "));
  assert.deepEqual(rows, ["sq_cabal_dropship__pilot", "_seq_cabal_dropship_entry", "_seq_cabal_dropship_exit"]);
  assert.equal(flyShips(enc, 1, "same"), "same");
});

// world, script, ship, its member, [way in, its last marker], [way out, its last marker]
const FLOWN = [
  ...[["campus", "campus_skiff"], ["charge0", "charge_skiff_0"], ["charge1", "charge_skiff_1"], ["charge2", "charge_skiff_2"]].map(([n, way]) =>
    ["strike_tracker", "strike_tracker_southerntides", `sq_skiff_${n}`, "pilot", [`ps_${way}_enter`, 0], [`ps_${way}_exit`, 0]]),
  ...[["trench", 2, 0], ["steps", 2, 2], ["tank", 4, 1]].map(([n, last, out]) =>
    ["strike_tracker", "strike_tracker_northerntides", `sq_skiff_${n}`, "pilot", [`ps_${n}_enter`, last], [`ps_${n}_exit`, out]]),
  ...[["01", 0], ["02", 3], ["03", 3]].map(([n, out]) =>
    ["strike_dolphin_dlc03", "enc_dolphin_dome_c_dlc03", `sq_dropship_fallen${n}`, "pilot", [`cp_dropship_fallen${n}_enter`, 0], [`cp_dropship_fallen${n}_exit`, out]]),
  ["strike_dolphin_dlc03", "enc_dolphin_dome_c_dlc03", "sq_array_hive_ship", "pilot", ["cmd_hive_ship_enter", 0], ["cmd_hive_ship_exit", 0]],
  ["strike_starfish", "enc_blast_starfish", "sq_dropship_turret", "dropship", ["dropship_entry_path_turret", 2], ["dropship_exit_path_turret", 1]],
  ["strike_starfish", "enc_blast_starfish", "sq_dropship_tank", "dropship", ["dropship_entry_path", 2], ["dropship_exit_path", 1]],
  ["act_venus_m06_ketch", "bundle_3a9ab084", "sq_skiff", "pilot", ["cps_skiff_enter", 3], ["cps_skiff_exit", 2]],
  ...["act_cosmo_m1_dome_a", "act_cosmo_m2_dome_c", "act_cosmo_m6_rasputin"].map((world) =>
    [world, "bundle_51f665ba", "sq_dropship_tank", "dropship", ["dropship_entry_path", 2], ["dropship_exit_path", 1]]),
  ...[["01", 1], ["02", 3]].map(([n, out]) =>
    ["mission_traitor", "bundle_8a595800", `sq_boss_skiff${n}`, "skiff", [`cps_enter_boss_skiff${n}`, 1], [`cps_exit_boss_skiff${n}`, out]]),
  ["mission_beagle", "bundle_e5211e7b", "dropship", "skiff", ["skiff_enter", 0], ["skiff_exit", 0]],
  ["strike_oath", "enc_oath_bridge", "sq_oath_bridge_drop", "skiff", ["oath_skiff_enter", 1], ["oath_skiff_exit", 1]],
  ...[["strike_oyster", "bundle_6e792092"], ["strike_vampire", "bundle_d733da5c"]].map(([world, script]) =>
    [world, script, "sq_gateway_hive_drop", "pilot", ["cps_enter", 0], ["cps_exit", 0]]),
  ["strike_kingpin", "strike_kingpin_wormway", "sq_harvester", "pilot", ["ps_dropship_enter_path_1", 7], ["ps_dropship_exit_path", 7]],
  ["strike_kingpin", "strike_kingpin_wormway", "sq_harvester_tank", "pilot", ["ps_tank_dropoff", 3], ["ps_tank_exit", 1]],
  ["mission_mutt", "bundle_87934d52", "waiting_dropship01_squad", "dropship", ["waiting_dropship01_enter_command", 0], ["waiting_dropship01_exit_command", 0]],
  ["cosmo_portal_2", "enc_dome_c_portal2", "sq_dropship_fallen01", "pilot", ["cp_dropship_fallen01_enter", 0], ["cp_dropship_fallen01_exit", 0]],
  ...[["venus_portal_2", "", "01"], ["venus_portal_2_redux", "_redux", "01"], ["venus_portal_2_redux", "_redux", "02"]].map(([world, more, n]) =>
    [world, `enc_technogod_portal2${more}`, `sq_skiff${n}`, "skiff", [`cps_enter_skiff${n}`, 2], [`cps_exit_skiff${n}`, 2]]),
];
for (const [world, script, ship, member, [enter, last], [exit, out]] of FLOWN) {
  test(`${world}: ${ship} comes, waits and leaves`, () => {
    const text = fs.readFileSync(path.join(SCRIPTS, world, "es", world, world, `${script}.es`), "utf8");
    assert.match(text, new RegExp(`^ +sc_fly_${ship}\\.wake\\(\\)`, "m"), "its flight is started");
    const flight = text.split(`script sc_fly_${ship}():`)[1].split("\nscript ")[0];
    const pilot = `${ship}__${member}`;
    const steps = [`${pilot}.place()`, `snap_to(${enter}, 0)`, ...(last ? [`move_to(${enter}, ${last}, true)`] : []), `${pilot}.execute(__cs)`,
      `move_to(${exit}, 0, false)`, ...(out ? [`move_to(${exit}, ${out}, false)`] : []), `${pilot}.remove()`].map((s) => flight.indexOf(s));
    assert.ok(steps.every((at, i) => at > (steps[i - 1] ?? -1)), steps.join(" "));
    // nothing waits without a limit on the ship, and a wait that names it skips it
    assert.doesNotMatch(flight, /sleep_until\(/);
    if (new RegExp(`(?:squads_dead|squads_low)\\([^\\n]*\\b${ship}\\b`).test(text)) assert.match(text, new RegExp(`return cw_\\d+\\.skip\\("${ship}"\\)`));
  });
}

test("mission_mutt: the three fleeing ships only leave", () => {
  const text = fs.readFileSync(path.join(SCRIPTS, "mission_mutt", "es", "mission_mutt", "mission_mutt", "bundle_87934d52.es"), "utf8");
  for (const n of [1, 2, 3]) {
    const ship = `fleeing_dropship0${n}_squad`;
    assert.match(text, new RegExp(`^ +sc_fly_${ship}\\.wake\\(\\)`, "m"), "its flight is started");
    const flight = text.split(`script sc_fly_${ship}():`)[1].split("\nscript ")[0];
    const steps = [".place()", `snap_to(fleeing_dropship0${n}_command, 0)`, 'ability("dropship"', ".execute(__cs)", "sleep_until_timeout(", ".remove()"].map((s) => flight.indexOf(s));
    assert.ok(steps.every((at, i) => at > (steps[i - 1] ?? -1)), steps.join(" "));
    assert.equal(flight.match(/\.execute\(/g).length, 1, "one flight: it does not come first");
    assert.doesNotMatch(flight, /sleep_until\(|sleep\(12\)/);
  }
});

// The flight of a ship in a script's text, with the parts it must have in their order; `ways` are [way, last marker], undefined for a way it has not.
function flies(text, ship, pilot, enter, exit) {
  assert.match(text, new RegExp(`^ +sc_fly_${ship}\\.wake\\(\\)`, "m"), `${ship}: its flight is started`);
  const flight = text.split(`script sc_fly_${ship}():`)[1].split(/\n(?:script|def|@)/)[0];
  const steps = [`${pilot}.place()`, `snap_to(${enter[0]}, 0)`, 'ability("dropship", "enter_', ...(enter[1] ? [`move_to(${enter[0]}, ${enter[1]}, true)`] : []), `${pilot}.execute(__cs)`, "sleep(12)",
    ...(exit ? [`move_to(${exit[0]}, ${exit[1]}, false)`] : []), `${pilot}.remove()`].map((s) => flight.indexOf(s));
  assert.ok(steps.every((at, i) => at > (steps[i - 1] ?? -1)), `${ship}: ${steps.join(" ")}`);
  assert.equal(flight.match(/\.execute\(/g).length, 2, `${ship}: in and out`);
  assert.doesNotMatch(text, new RegExp(`place_group\\(\\[[^\\]]*\\b${ship}\\b`), `${ship}: it is not also placed`);
  assert.doesNotMatch(flight, /sleep_until\(/);
  return flight;
}
const scriptText = (world, file) => fs.readFileSync(path.join(SCRIPTS, world, "es", world, ...(file.endsWith(".esu") ? [] : [world]), file), "utf8");

test("ships with one way, or in a phase script, come, wait and leave", () => {
  const research = scriptText("mission_research", "bundle_c7ffb218.es");
  for (const n of [1, 2]) {
    const flight = flies(research, `sq_hawk_${n}`, `sq_hawk_${n}__pilot`, [`cps_hawk_${n}`, 2]);
    assert.match(flight, /"exit_45"/);
    assert.doesNotMatch(flight, /doors/, "a hawk has no doors");
  }
  assert.match(research, /return cw_\d+\.skip\("sq_hawk_1"\)/, "the ambush still does not wait for its hawk");
  flies(scriptText("strike_dolphin_dlc03", "enc_dolphin_dome_hive_dlc03.es"), "sq_hill_fallen_skiff", "sq_hill_fallen_skiff__pilot", ["cmd_skiff_idle", 0], ["cmd_skiff_exit", 0]);
  const top = scriptText("mission_pug", "mission_pug_mission5.esp");
  for (const n of [1, 2, 3, 4]) {
    flies(top, `sq_dropship_top_${n}`, `sq_dropship_top_${n}__pilot`, [`cps_mountain_top_${n}`, n === 1 ? 2 : 0], [`cps_mountain_top_exit_${n}`, 0]);
    assert.match(top, new RegExp(`return cw_\\d+\\.skip\\("sq_dropship_top_${n}"\\)`));
  }
});

test("raid_promise: the first stage's two skiffs fly, and nothing else of the fight changed", () => {
  const raid = scriptText("raid_promise", "raid_promise_horizon.es");
  for (const [side, last] of [["left", 3], ["right", 4]]) {
    const ship = `sq_p1_skiff_${side}`;
    assert.match(flies(raid, ship, `${ship}__pilot`, [`cps_p1_skiff_${side}`, last]), new RegExp(`${ship}\\.set_objective\\(obj_p1\\)`));
  }
  assert.match(raid, /if step == 3:\n +place_group\(\[sq_p1_vandal_snipers\[1\]\], obj_p1\)\n +sc_fly_sq_p1_skiff_left\.wake\(\)\n +sc_fly_sq_p1_skiff_right\.wake\(\)\n +if step == 6:/);
  assert.match(raid, /sleep_until\(group_dead\(\[sq_p1_final_wave\]\)\)\n {4}first_stage_done = true/);
  assert.equal(raid.match(/^script sc_fly_/gm).length, 2, "the second stage's skiffs are placed as before");
});

test("the ships of the prefabs fly on the prefab's own ways, beside its squads", () => {
  let n = 0;
  for (const [world, ships] of Object.entries(PREFAB_SHIPS)) {
    for (const [kind, { enter, exit }] of Object.entries(ships)) {
      const text = scriptText(world, `${world}_${kind}_ship.esu`);
      flies(text, "_dropship_squad", "_dropship_squad__pilot", enter, exit);
      assert.doesNotMatch(text, /_dropship_squad\.place\(\)/, "it is not also placed");
      if (kind.startsWith("prefab")) {
        assert.match(text, /def place_all\(\):\n(?: {4}cw_\d+\.mark\(\)\n {4}_squad\[\d+\]\.place\(\)\n)+ {4}sc_fly__dropship_squad\.wake\(\)\n/);
        assert.match(text, /cw_\d+\.skip\("[^"]*_dropship_squad"\)/, "and not waited on");
      }
      n++;
    }
  }
  assert.equal(n, 8);
  // the wormway's two are Hive ships, the deck's two are skiffs, and Blighted Chalice's lower citadel keeps its two in prefabs of its own
  const wormway = scriptText("quest_nightcrawler", "bundle_94725a35.es");
  assert.equal(wormway.match(/^quest_nightcrawler_prefab1_hive_ship sp_drop_[ab]$/gm)?.length, 2);
  assert.match(scriptText("quest_nightcrawler", "quest_nightcrawler_prefab1_hive_ship.esu"), /"enter_1"/);
  assert.equal(scriptText("quest_nightcrawler", "bundle_49082d24.es").match(/^quest_nightcrawler_prefab1_ship sp_drop_[ab]$/gm).length, 2);
  const citadel = scriptText("strike_kingpin", "strike_kingpin_lowercitadel.es");
  assert.match(citadel, /^static_array<strike_kingpin_fallen_dropship_ship, 2> pf_fallen_dropship$/m);
  assert.match(citadel, /sleep_until\(pt_lc_enter\.is_triggered\(\)\)\n +pf_fallen_dropship\[0\]\.fly\(\)\n +pf_fallen_dropship\[1\]\.fly\(\)/);
});

test("quest_infidel: the three skiffs of one squad each leave on their own way", () => {
  const text = scriptText("quest_infidel", "bundle_bd3354e6.es");
  assert.match(text, /^ +sc_fly_sq_skiffs\.wake\(\)/m);
  const flight = text.split("script sc_fly_sq_skiffs():")[1].split("\nscript ")[0];
  for (const n of ["a", "b", "c"]) {
    const pilot = `sq_skiffs__pilot_${n}`;
    const steps = [`${pilot}.place()`, `snap_to(skiff_${n}, 0)`, `move_to(skiff_${n}, 2, false)`, `${pilot}.execute(__cs)`, "sleep_until_timeout(", `${pilot}.remove()`].map((s) => flight.indexOf(s));
    assert.ok(steps.every((at, i) => at > (steps[i - 1] ?? -1)), steps.join(" "));
  }
  assert.equal(flight.match(/\.execute\(/g).length, 3, "they do not come first");
});

test("the waits on the squads beside these ships are as they were", () => {
  const read = (world, script) => fs.readFileSync(path.join(SCRIPTS, world, "es", world, world, `${script}.es`), "utf8");
  // two squads and a ship are no big group: the last two enemies still hold back the next ship (waves.mjs)
  assert.doesNotMatch(read("strike_dolphin_dlc03", "enc_dolphin_dome_c_dlc03"), /squads_low/);
  // a ship that sets off is the next group: the eased wait in front of the turret's skiff stays eased (the walker's comes first)
  assert.equal(read("strike_starfish", "enc_blast_starfish").match(/ or squads_low\(.*\)\n    sc_fly_/g)?.length, 1);
  // the squads a ship stood beside are still placed with it, and waited for where they were
  assert.match(read("strike_oath", "enc_oath_bridge"), /sc_fly_sq_oath_bridge_drop\.wake\(\)\n    place_squads\(\[\], \[sq_oath_bridgereinf\]\)\n    sleep_until\(squads_dead\(\[sq_oath_bridge_drop\], \[sq_oath_bridgereinf\]\)\)\n/);
  assert.match(read("mission_beagle", "bundle_e5211e7b"), /sc_fly_dropship\.wake\(\)\n    place_squads\(\[dropship_dudes\], \[\]\)\n/);
  assert.match(read("strike_kingpin", "strike_kingpin_wormway"), /    place_group\(\[sq_goliath\]\)\n    sc_fly_sq_harvester\.wake\(\)\n    sc_fly_sq_harvester_tank\.wake\(\)\n    wait_fall\(sq_goliath__tank\)\n    sleep_until\(group_dead\(\[sq_harvester, sq_harvester_tank\]\)\)\n/);
  assert.match(read("mission_mutt", "bundle_87934d52"), /sc_fly_waiting_dropship01_squad\.wake\(\)\n    place_squads\(\[entrance_sniper01_squad\], \[\]\)\n    fortress_done = true\n/);
  assert.match(read("cosmo_portal_2", "enc_dome_c_portal2"), /sc_fly_sq_dropship_fallen01\.wake\(\)\n    place_group\(\[sq_objective_dropsquad01, sq_objective_dropsquad02\]\)\n/);
  assert.match(read("venus_portal_2", "enc_technogod_portal2"), /sc_fly_sq_skiff01\.wake\(\).*\n    place_group\(\[sq_drop01\]\)\n    place_group\(\[sq_drop02\]\)\n/);
  for (const [world, script] of [["strike_oyster", "bundle_6e792092"], ["strike_vampire", "bundle_d733da5c"]]) {
    assert.match(read(world, script), /sc_fly_sq_gateway_hive_drop\.wake\(\)\n    place_squads\(\[sq_gateway_turret, sq_gateway_ranged01, sq_gateway_thrall01, sq_gateway_thrall02(?:, sq_gateway_hive_melee)?\], \[\]\)\n/);
  }
  for (const world of ["act_cosmo_m1_dome_a", "act_cosmo_m2_dome_c", "act_cosmo_m6_rasputin"]) {
    assert.match(read(world, "bundle_51f665ba"), /sc_fly_sq_dropship_tank\.wake\(\)\n(?:    .*\n)*?    (?:place_squads\(\[sq_tank\], \[\]\)|sq_tank\.place\(\))\n/);
  }
});

test("no script also places a ship it flies, or what that ship brings", () => {
  const only = [];
  const flown = new Set();
  const lost = [];
  for (const file of fs.readdirSync(SCRIPTS, { recursive: true }).filter((f) => f.endsWith(".es"))) {
    const text = fs.readFileSync(path.join(SCRIPTS, file), "utf8");
    const id = /^@activity_bundle\((?:"(\w+)"|(0x\w+))\)/m.exec(text);
    for (const [bundle, ships] of Object.entries(SHIPS)) {
      if (!id || (id[1] ? fnv1(id[1]) : Number(id[2])) !== parseInt(bundle, 16)) continue;
      for (const ship of Object.keys(ships)) {
        if (!text.includes(`script sc_fly_${ship}():`)) continue;
        flown.add(`${bundle} ${ship}`);
        // its flight goes to the last marker of each way and lets out what the table says, also where a script is written by hand
        const flight = text.split(`script sc_fly_${ship}():`)[1].split("\nscript ")[0];
        const { enter, exit, cargo } = ships[ship];
        const same = enter && exit && enter[0] === exit[0];
        for (const [way, last] of same ? [] : [enter, exit].filter(Boolean)) {
          const to = [...flight.matchAll(new RegExp(`(?:move|snap)_to\\(${way}, (\\d+)`, "g"))].map((m) => Number(m[1]));
          if (Math.max(-1, ...to) !== last) lost.push(`${path.basename(file)}: ${way} to ${Math.max(-1, ...to)}, not ${last}`);
        }
        for (const n of cargo) if (!flight.includes(`.drop_squad(${n})`)) lost.push(`${path.basename(file)}: ${ship} without ${n}`);
        for (const n of [ship, ...ships[ship].cargo]) {
          if (new RegExp(`(place_squads|fight)\\(\\[[^\\]]*\\b${n}\\b|^\\s*${n}\\.place\\(\\)`, "m").test(text)) only.push(`${path.basename(file)}: ${n}`);
        }
      }
    }
  }
  assert.deepEqual(only, []);
  assert.deepEqual(lost, []);
  assert.deepEqual(Object.entries(SHIPS).flatMap(([b, ships]) => Object.keys(ships).map((s) => `${b} ${s}`)).filter((s) => !flown.has(s)), []);
});

test("The Garden's Spire: its three ships come and leave by the warbase's three ways", () => {
  const text = fs.readFileSync(path.join(SCRIPTS, "act_mars_m05_warbase/es/act_mars_m05_warbase/act_mars_m05_warbase/enc_warbase_m05.es"), "utf8");
  for (const [ship, way] of [["sq_dropship", "cps_colossus"], ["sq_dropship_c1", "cps_boss_a"], ["sq_dropship_c2", "cps_boss_b"]]) {
    assert.doesNotMatch(text, new RegExp(`^ *${ship}\\.place\\(\\)`, "m"), `${ship} is not only placed`);
    assert.match(text, new RegExp(`^ +sc_fly_${ship}\\.wake\\(\\)`, "m"), `${ship}'s flight is started`);
    const flight = text.split(`script sc_fly_${ship}():`)[1].split("\nscript ")[0];
    const steps = [`${ship}__pilot.place()`, `snap_to(${way}_enter, 0)`, `move_to(${way}_exit, 0, false)`, `${ship}__pilot.remove()`].map((s) => flight.indexOf(s));
    assert.ok(steps.every((at, i) => at > (steps[i - 1] ?? -1)), `${ship}: ${steps.join(" ")}`);
  }
});
