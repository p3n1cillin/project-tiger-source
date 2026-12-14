// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// Shrine of Oryx (act_moon_m6_reactor, activity 182): every group of the route, and Frigoris's room, was placed only once its player
// trigger reported, one after the other. With one volume that never reports the route has no enemies and the boss never comes: the
// replay below, with none of the route's volumes reporting, placed 2 of 76 squads and waited on pt_hall forever. Each of those waits is
// now capped (45 s, an open value, ours). Text tests need nothing private; the replay needs the content export (D1_BUNDLES_DIR) and
// skips without it. Offline: nothing here says a trigger fails to report in game, or that the boss spawns.

import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { bundlesPathFor } from "../src/session.mjs";
import { hostPlay } from "./host_play.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const SCRIPTS = resolve(HERE, "../../../ps4/scripts/56578");
const W = "act_moon_m6_reactor";
const dir = join(SCRIPTS, W, "es", W, W);

describe("Shrine of Oryx script text", () => {
  it("waits on no encounter volume without a cap, and labels every cap an open value", () => {
    for (const f of readdirSync(dir).filter((x) => x.startsWith("enc_"))) {
      for (const l of readFileSync(join(dir, f), "utf8").split("\n")) {
        assert.ok(!/sleep_until\(pt_\w+\.is_triggered\(\)\)/.test(l), `${f}: ${l.trim()}`);
        if (/sleep_until_timeout\(pt_/.test(l)) assert.match(l, /, 45\)  # open value: ours/);
      }
    }
  });
  it("keeps Frigoris's room behind two capped volumes", () => {
    const t = readFileSync(join(dir, "enc_reactor_m6.es"), "utf8");
    assert.match(t, /sleep_until_timeout\(pt_chamber_approach\.is_triggered\(\), 45\)/);
    assert.match(t, /sleep_until_timeout\(pt_chamber\.is_triggered\(\), 45\)/);
  });
});

const exportPath = bundlesPathFor(W, process.env);
const skip = exportPath ? false : "no content export (set D1_BUNDLES_DIR)";
if (skip) console.log(`# skipped: ${skip}`);

describe("Shrine of Oryx, played with only the messages the activity host sends", { skip }, () => {
  it("places all 76 squads and completes with every volume of the route reporting", async () => {
    const r = await hostPlay({ exportPath, maxSeconds: 1500, scripts: SCRIPTS, world: W });
    assert.ok(r.done, `stopped in ${r.phase}; waiting on ${r.waiting.join(" | ")}`);
    assert.equal(r.placed.length, 76);
  });
  it("places all 76 squads, the boss's among them, and completes with none of those volumes reporting", async () => {
    const r = await hostPlay({ exportPath, fire: (n) => !n.startsWith("pt_"), maxSeconds: 1500, scripts: SCRIPTS, world: W });
    assert.ok(r.done, `stopped in ${r.phase}; waiting on ${r.waiting.join(" | ")}`);
    assert.equal(r.placed.length, 76);
    assert.ok(r.placed.some((p) => p.name === "sq_boss"));
  });
});
