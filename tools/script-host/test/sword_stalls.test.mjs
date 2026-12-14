// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// The Sword of Crota (act_moon_m4_uppercitadel, activity 178): the encounter bundle holds five AI objectives, so none of the 35 squads
// was pointed at one and they stood at their spawn; the chain room's two groups waited on one volume each with no way round. Stand-ins,
// ours: which objective a squad has is read from its name (the wave number), and the 45 s caps are open values. The first objective
// (the Hellmouth goto) is a location-bound trigger the script cannot make fire; see the report of this change. Text tests need nothing
// private; the replay needs the content export (D1_BUNDLES_DIR) and skips without it. Offline: nothing here says a squad moves in game.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { bundlesPathFor } from "../src/session.mjs";
import { hostPlay } from "./host_play.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const SCRIPTS = resolve(HERE, "../../../ps4/scripts/56578");
const W = "act_moon_m4_uppercitadel";
const read = (f) => readFileSync(join(SCRIPTS, W, "es", W, W, f), "utf8");

describe("The Sword of Crota script text", () => {
  it("gives every placed squad its own objective: the room's, or the wave's by its number", () => {
    const t = read("enc_uppercitadel_m4.es");
    for (const n of [0, 1, 2, 3]) {
      const lines = t.split("\n").filter((l) => new RegExp(`^\\s+sq_chainroom_wave${n}_\\w+\\.set_objective\\(`).test(l));
      assert.ok(lines.length > 0);
      for (const l of lines) assert.match(l, new RegExp(`set_objective\\(obj_uppercitadel_m4_w${n}\\)`));
    }
    assert.match(t, /sq_overlook_anchor1\.set_objective\(obj_uppercitadel_m4\)/);
    assert.match(t, /sq_chainroom_support4\.set_objective\(obj_uppercitadel_m4\)/);
  });
  it("caps the two chain room waits and labels the caps open values", () => {
    const t = read("enc_uppercitadel_m4.es");
    for (const v of ["pt_chainroom_enter", "pt_chainroom_pool_approach"]) assert.match(t, new RegExp(`sleep_until_timeout\\(${v}\\.is_triggered\\(\\), 45\\)  # open value: ours`));
  });
});

const exportPath = bundlesPathFor(W, process.env);
const skip = exportPath ? false : "no content export (set D1_BUNDLES_DIR)";
if (skip) console.log(`# skipped: ${skip}`);

describe("The Sword of Crota, played with only the messages the activity host sends", { skip }, () => {
  it("places all 35 squads with an objective and reaches activity_complete", async () => {
    const r = await hostPlay({ exportPath, maxSeconds: 1500, scripts: SCRIPTS, world: W });
    assert.ok(r.done, `stopped in ${r.phase}; waiting on ${r.waiting.join(" | ")}`);
    assert.equal(r.placed.length, 35);
    assert.equal(r.placed.filter((p) => !p.objective).length, 0);
  });
  it("still places the chain room's squads when none of its volumes is ever entered", async () => {
    const r = await hostPlay({ exportPath, fire: (n) => !n.startsWith("pt_chainroom"), maxSeconds: 1500, scripts: SCRIPTS, world: W });
    assert.ok(r.done, `stopped in ${r.phase}; waiting on ${r.waiting.join(" | ")}`);
    assert.equal(r.placed.length, 35);
  });
});
