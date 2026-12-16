// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// The Black Garden (act_mars_m07_lowergarden, activity 204), phase 2, the valley. The kill waits on two psion squads we place in a public area. A client
// that loads no enemies there never reports them, and the kill then held the mission for ever. The wait now has a limit (30 s, ours). The text test needs
// nothing private; the replay needs BullShcript and the private content export (D1_BUNDLES_DIR) and skips without them, saying so. The replay is offline
// and synthetic: its client reports no squad at all and fires every armed trigger. Nothing here says the mission works in game.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";

const SCRIPTS = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578");
const W = "act_mars_m07_lowergarden";
const phase2 = readFileSync(join(SCRIPTS, W, "es", W, W, `${W}_mission2.esp`), "utf8");

describe("The Black Garden, the valley (script text)", () => {
  it("the kill waits on the psions with a limit", () => {
    assert.match(phase2, /sp_objective_kill\.announce\(\)\n {4}sleep_until_timeout\(enc_checkpoint_amb1\.bunker_cleared\(\), 30\)/);
  });
});

const skip = !findBullshcript() ? "no built BullShcript checkout (set D1_BULLSHCRIPT_DIR)" : !bundlesPathFor(W, process.env) ? "no content export (set D1_BUNDLES_DIR)" : false;
if (skip) console.log(`# black garden valley replay skipped: ${skip}`);

describe("The Black Garden, the valley (replay, assist off)", { skip }, () => {
  it("passes the kill on the limit with no squad reported, and the phase goes on once the gate's volume is reported", async () => {
    const bs = await loadBullshcript();
    const bundles = readBundlesFile(bundlesPathFor(W, process.env));
    const synth = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, join(SCRIPTS, W)), bundles);
    const session = await ActivitySession.create({ activity: W, bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex: 0, scripts: synth.scripts });
    const names = new Map();
    for (const b of bundles.bundles) for (const r of b.rows) names.set(`${b.bundle >>> 0}:${r.typeIndex}`, r.name);
    const phases = [];
    const logs = [];
    const fired = new Set();
    let killDoneAt;
    let gateActiveAt;
    const take = (out) => {
      for (const m of out) {
        if (m.type === "phase") phases.push(m.name);
        if (m.type === "log") logs.push(m.text);
        if (m.type !== "rows") continue;
        for (const c of m.changes) {
          if (c.kind !== "playerTrigger" || !c.state.enabled) continue;
          const id = `${c.item.bundle}:${c.item.typeIndex}:${c.state.armedAt}`;
          if (fired.has(id)) continue;
          fired.add(id);
          session.handle({ bundle: c.item.bundle, type: "trigger", type_index: c.item.typeIndex });
        }
      }
    };
    take(session.handle({ type: "start" }));
    take(session.handle({ key: "0", type: "player_spawned" }));
    for (let tick = 1; tick <= 400 * session.tickHz && !phases.includes("phase_catacombs"); tick++) {
      take(session.handle({ now: tick, type: "tick" }));
      if (killDoneAt === undefined && logs.some((t) => /sp_objective_gate.*player objective incoming/.test(t))) killDoneAt = session.runtime.now;
    }
    assert.ok(killDoneAt !== undefined, "the gate objective began although no squad was ever reported");
    assert.ok(phases.includes("phase_valley") && phases.includes("phase_catacombs"), `the valley phase ended on the gate (${phases.join(", ")})`);
    assert.deepEqual(logs.filter((t) => /thread \S+ failed|is not a row/.test(t)), []);
  });
});
