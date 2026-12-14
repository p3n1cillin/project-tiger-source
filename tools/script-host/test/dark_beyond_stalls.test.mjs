// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// The Dark Beyond (act_moon_m1_launchtubes, activity 174): the first objectives showed no way point and the accelerator's squads had no
// AI objective (the bundle holds three, so none was chosen); the second and third buttons were waited on through a placement row that
// carries no import identifier. Stand-ins, ours: which action point goes with which plain objective, and that obj_accelerator_ch1 is the
// accelerator fight's objective. Text tests need nothing private; the replay needs the content export (D1_BUNDLES_DIR) and skips without
// it. Offline: nothing here says a way point shows or a button works in game.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { bundlesPathFor } from "../src/session.mjs";
import { hostPlay } from "./host_play.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const SCRIPTS = resolve(HERE, "../../../ps4/scripts/56578");
const W = "act_moon_m1_launchtubes";
const read = (f) => readFileSync(join(SCRIPTS, W, "es", W, W, f), "utf8");

describe("The Dark Beyond script text", () => {
  it("points each plain objective at an action point while it is active and clears it before it finishes", () => {
    const pairs = [["mission2", "pf_gen_obj_explore", "ap_obj_1"], ["mission2", "pf_gen_obj_defend", "ap_obj_2"], ["mission5", "pf_gen_obj_find_guardian", "ap_find_guardian"], ["mission6", "pf_gen_obj_kill_all", "ap_kill_all"]];
    for (const [m, obj, ap] of pairs) {
      const t = read(`${W}_${m}.esp`);
      const a = t.indexOf(`${obj}._player_objective.nav_point_activate(${ap})`);
      const c = t.indexOf(`${obj}._player_objective.nav_point_clear()`);
      assert.ok(t.indexOf(`${obj}.announce()`) >= 0 && a > t.indexOf(`${obj}.announce()`), `${obj} activates ${ap} after announce`);
      assert.ok(c > a && c < t.indexOf(`${obj}.finish()`), `${obj} clears before finish`);
      assert.match(t, new RegExp(`^nav_point ${ap}$`, "m"));
    }
  });
  it("points the accelerator's squads at obj_accelerator_ch1 and gives the ones named for a task that task", () => {
    const t = read("bundle_2495f541.es");
    assert.match(t, /^objective obj_accelerator_ch1$/m);
    assert.match(t, /sq\.set_objective\(obj_accelerator_ch1\)/);
    assert.match(t, /sq_interior_melee\.set_task\("0x89055BCC"\)/);
  });
  it("binds the second and third button by their objective's identifier and waits on the objective", () => {
    for (const [m, b] of [["mission5", "false"], ["mission9", "ghost"]]) {
      const t = read(`${W}_${m}.esp`);
      const ids = [...t.matchAll(new RegExp(`pf_(?:objective|placement)_button_${b}\\.bind_button\\("(0x[0-9A-F]{8})"\\)`, "g"))].map((x) => x[1]);
      assert.equal(ids.length, 2, `${b}: objective and placement bound`);
      assert.equal(ids[0], ids[1]);
      assert.match(t, new RegExp(`sleep_until\\(pf_objective_button_${b}\\.is_complete\\(\\)\\)`));
      assert.ok(!t.includes(`pf_placement_button_${b}.used()`));
    }
  });
});

const exportPath = bundlesPathFor(W, process.env);
const skip = exportPath ? false : "no content export (set D1_BUNDLES_DIR)";
if (skip) console.log(`# skipped: ${skip}`);

describe("The Dark Beyond, played with only the messages the activity host sends", { skip }, () => {
  it("places every squad with an objective and runs every phase to activity_complete", async () => {
    const r = await hostPlay({ exportPath, maxSeconds: 1500, scripts: SCRIPTS, world: W });
    assert.ok(r.done, `stopped in ${r.phase}; waiting on ${r.waiting.join(" | ")}`);
    assert.equal(r.phases.length, 9);
    assert.equal(r.placed.filter((p) => !p.objective).length, 0, r.placed.filter((p) => !p.objective).map((p) => p.name).join(","));
  });
});
