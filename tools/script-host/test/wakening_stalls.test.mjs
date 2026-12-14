// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// The Wakening (act_moon_m7_selection, activity 211): only the twist's two troopers and the arena were ever placed (the cave, hall and
// deck squads of the selection bundle never were: "few enemies before the boss room"); the 19 arena squads had no AI objective; the
// soul fight ended the moment the soul was placed (alive_count() is 0 until the host reports a body); the three Crota thrall spawns
// were never placed. Crota himself and "the Wakers" are in no squad row of the world (see the report of this change). Stand-ins, ours:
// which volume goes with which squads (read from the names), the caps and the thrall spawn gaps (open values), the boss objective for
// the arena. Text tests need nothing private; the replay needs the content export (D1_BUNDLES_DIR) and skips without it. Offline:
// nothing here says a squad spawns or moves in game.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { bundlesPathFor } from "../src/session.mjs";
import { hostPlay } from "./host_play.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const SCRIPTS = resolve(HERE, "../../../ps4/scripts/56578");
const W = "act_moon_m7_selection";
const read = (f) => readFileSync(join(SCRIPTS, W, "es", W, ...(f.endsWith(".esu") ? [] : [W]), f), "utf8");

describe("The Wakening script text", () => {
  it("places the route's squads from threads of their own, each with a capped wait", () => {
    const t = read("enc_selection_m7.es");
    for (const [v, cap] of [["pt_twist", 30], ["pt_cave", 60], ["pt_hall", 90], ["pt_deck", 120], ["pt_deck_ogre", 150]]) {
      assert.match(t, new RegExp(`sleep_until_timeout\\(${v}\\.is_triggered\\(\\), ${cap}\\)  # open value: ours`));
    }
    assert.match(read(`${W}_mission2.esp`), /enc_selection_m7\.begin_route\(\)/);
  });
  it("points the arena squads at the boss objective and the route's at the other", () => {
    const t = read("enc_selection_m7.es");
    assert.match(t, /sq_arena_a_wizard_a\.set_objective\(obj_selection_m7_boss\)/);
    assert.match(t, /sq_cave_wizard\.set_objective\(obj_selection_m7\)/);
    assert.match(t, /sq_deck_ogre\.set_objective\(obj_selection_m7\)/);
  });
  it("waits for the soul to stand before it waits for it to fall, and places the three thrall spawns", () => {
    const o = read(`${W}_oversoul.esu`);
    assert.ok(o.indexOf("sleep_until_timeout(sq_oversoul.alive_count() > 0, 30)") < o.indexOf("sleep_until(sq_oversoul.alive_count() == 0)"));
    const t = read("enc_selection_m7.es");
    for (const n of [1, 2, 3]) assert.match(t, new RegExp(`hive_crota_thrall_spawn_${n}\\.place_all\\(\\)`));
    assert.match(t, /sp_specops_oversoul\.wait_oversoul\(\)/);
  });
});

const exportPath = bundlesPathFor(W, process.env);
const skip = exportPath ? false : "no content export (set D1_BUNDLES_DIR)";
if (skip) console.log(`# skipped: ${skip}`);

describe("The Wakening, played with only the messages the activity host sends", { skip }, () => {
  const names = (r) => new Set(r.placed.map((p) => p.name));
  it("places the route, the arena, the soul and the thrall spawns, and completes", async () => {
    const r = await hostPlay({ exportPath, maxSeconds: 1500, scripts: SCRIPTS, world: W });
    assert.ok(r.done, `stopped in ${r.phase}; waiting on ${r.waiting.join(" | ")}`);
    const n = names(r);
    for (const sq of ["sq_cave_wizard", "sq_hall_knight", "sq_deck_ogre", "sq_arena_a_wizard_a", "sp_specops_oversoul.sq_oversoul", "hive_crota_thrall_spawn_1.t05"]) assert.ok(n.has(sq), sq);
    assert.equal(r.placed.filter((p) => p.name?.startsWith("sq_arena_") && !p.objective).length, 0);
  });
  // The replay's kills are instant, so the mission ends before the longer caps (60 to 150 s): the twist's 30 s is the one it shows.
  it("places the twist by its cap when none of the route's volumes reports", async () => {
    const r = await hostPlay({ exportPath, fire: (x) => !/^pt_(twist|cave|hall|deck)/.test(x), maxSeconds: 1500, scripts: SCRIPTS, world: W });
    assert.ok(r.done, `stopped in ${r.phase}; waiting on ${r.waiting.join(" | ")}`);
    for (const sq of ["sq_twist_knight_a"]) assert.ok(names(r).has(sq), sq);
  });
  it("does not end the soul fight before the soul has stood: with no report of a body it waits the cap", async () => {
    const r = await hostPlay({ exportPath, maxSeconds: 1500, scripts: SCRIPTS, world: W });
    const at = (n) => r.placed.find((p) => p.name === n).t;
    const fin = r.phases.find(([n]) => n === "moon_m7_phase_selection_final")[1];
    assert.ok(fin > at("sp_specops_oversoul.sq_oversoul"), "the end comes after the soul is placed");
  });
});
