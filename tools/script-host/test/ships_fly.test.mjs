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
import { SHIPS, flyShips } from "../tools/strike-gen/ships.mjs";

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

test("the waits on the squads beside these ships are as they were", () => {
  const read = (world, script) => fs.readFileSync(path.join(SCRIPTS, world, "es", world, world, `${script}.es`), "utf8");
  // two squads and a ship are no big group: the last two enemies still hold back the next ship (waves.mjs)
  assert.doesNotMatch(read("strike_dolphin_dlc03", "enc_dolphin_dome_c_dlc03"), /squads_low/);
  // a ship that sets off is the next group: the two eased waits in front of the skiffs stay eased
  assert.equal(read("strike_starfish", "enc_blast_starfish").match(/ or squads_low\(.*\)\n    sc_fly_/g)?.length, 2);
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
