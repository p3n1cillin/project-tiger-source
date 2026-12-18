// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// Restoration, The Dark Within and The Last Array follow the 56578 reference script: the order of the objects, tasks and waits in our
// generated scripts. Offline text checks of the committed scripts; nothing here says a squad moves in game.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const SCRIPTS = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578");
const text = (w, file) => readFileSync(join(SCRIPTS, w, "es", w, w, file), "utf8");
const inOrder = (t, parts) => {
  let at = -1;
  for (const p of parts) {
    const i = t.indexOf(p, at + 1);
    assert.ok(i > at, `${p} follows the one before it`);
    at = i;
  }
};

describe("Restoration", () => {
  it("serves the second placement with the first, and arms its flag when its objective begins", () => {
    const m = text("act_cosmo_m0_5_hangar", "act_cosmo_m0_5_hangar_mission1.esp");
    inOrder(m, ["stage_second()", "obj_m0_5_o1.announce()", "arm_first()", "obj_m0_5_o2.announce()", "arm_second()"]);
  });
});

describe("The Dark Within", () => {
  const e = text("act_cosmo_m1_dome_a", "enc_dome_a_m1.es");
  it("points the squads at the bundle's objective and tasks them from the intro triggers", () => {
    assert.match(e, /sq\.set_objective\(obj_hive_dome_a01\)/);
    inOrder(e, ['sleep_until(pt_spawn_hive_intro01.is_triggered())', 'set_task("0xC0A49850")', 'sleep_until(pt_spawn_hive_intro02_force.is_triggered())', 'set_task("0x8F0587DE")']);
  });
  it("tasks the wizard before it is placed and the rush after it falls", () => {
    const u = e.slice(e.indexOf("script sc_upper():"));
    inOrder(u, ['sq_hive_upper_wizard01.set_task("0x8F0587D6")', "place_squads([sq_hive_upper_front02", 'set_task("0x8F0587D9")', 'sq_hive_upper_rush01.set_task("0x185D6C4D")', 'sq_hive_upper_rush02.set_task("0x8F0587DA")', "place_squads([sq_hive_upper_rush02"]);
  });
});

describe("The Last Array", () => {
  const w = "act_cosmo_m4_dome_c";
  it("tasks every Fallen and Hive squad before placing it", () => {
    const c = text(w, "enc_dome_c_m4.es");
    assert.match(c, /sq\.set_objective\(obj_dome_c_m4_fallen\)/);
    assert.match(c, /sq\.set_objective\(obj_dome_c_m4_hive\)/);
    inOrder(c, ["place_on_task(sq_fallen_corridor01a", "sleep_until(pm_refresh_corridor01", "place_on_task(sq_fallen_corridor01c1", "place_on_task(sq_fallen_flank01", "place_on_task(sq_fallen_ctrlambush01", "place_on_task(sq_hive_assault_thrall_first1", "place_on_task(sq_hive_assault_heavy03a"]);
    const a = text(w, "enc_dome_a_m4.es");
    inOrder(a, ["sleep_until(pm_players_domea_upper02.test_any_inside())", "place_on_task(sq_hive_upper01", "place_on_task(sq_fallen_upper_anchors01"]);
  });
  it("lets the console be used without clearing the corridors first", () => {
    const m = text(w, `${w}_mission2.esp`);
    inOrder(m, ["begin_corridors()", "arm_o2()"]);
    assert.doesNotMatch(m, /corridors_cleared/);
  });
});
