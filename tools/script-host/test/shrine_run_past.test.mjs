// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// Shrine of Oryx (act_moon_m6_reactor, activity 182): a party that runs past enemies. A tester's session (16 December 2026) passed the volumes in
// another order than our script waited for them, left two enemies alive behind it, and "find the shrine" never ended. Here the client reports the
// volumes in that session's order, reports each placed squad alive, and kills only the hall's captain (the baron, inferred). The mission must reach
// the reactor. Offline and synthetic: nothing here says the mission works in game. Needs BullShcript and the private content export.

import assert from "node:assert/strict";
import { dirname, join, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";

const SCRIPTS = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578");
const W = "act_moon_m6_reactor";
const skip = !findBullshcript() ? "no built BullShcript checkout (set D1_BULLSHCRIPT_DIR)" : !bundlesPathFor(W, process.env) ? "no content export (set D1_BUNDLES_DIR)" : false;
if (skip) console.log(`# shrine run-past replay skipped: ${skip}`);

// Seconds from the start, as the tester's session reported them (shortened where the party stood still): [time, bundle, row].
const ROUTE = [
  [8, 0x502ef694, "pt_ledge"],
  [11, 0x502ef694, "pt_dropship_ledge"],
  [17, 0x502ef694, "pt_temple"],
  [35, 0x502ef694, "pt_hall"],
  [35.1, 0x32f2a74a, "phase_uppercitadel.sp_objective_goto._player_trigger"],
  [41, 0x502ef694, "pt_window"],
  [60, 0x502ef694, "pt_dropship_window"],
  [80, "captain"],
  [120, 0x32f2a74a, "phase_wisdom.sp_objective_goto._player_trigger"],
  [126, 0xfea07b4b, "pt_bridge"],
  [129, 0xfea07b4b, "pt_neck"],
  [141, 0xfea07b4b, "pt_reactor"],
  [158, 0x32f2a74a, "phase_wisdom.sp_objective_exit._player_trigger"],
];

describe("Shrine of Oryx, a party that runs past enemies (replay, assist off)", { skip }, () => {
  it("reaches the reactor with only the baron killed, and every group on the way was placed", async () => {
    const bs = await loadBullshcript();
    const bundles = readBundlesFile(bundlesPathFor(W, process.env));
    const synth = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, join(SCRIPTS, W)), bundles);
    const session = await ActivitySession.create({ activity: W, bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex: 0, scripts: synth.scripts });
    const index = new Map();
    const names = new Map();
    for (const b of bundles.bundles) for (const r of b.rows) {
      index.set(`${b.bundle >>> 0}:${r.name}`, r.typeIndex);
      names.set(`${b.bundle >>> 0}:${r.typeIndex}`, r.name);
    }
    const phases = [];
    const logs = [];
    const placed = new Set();
    const report = (bundle, name, count) => take(session.handle({ bundle, count, type: "squad_alive", type_index: index.get(`${bundle}:${name}`) }));
    const take = (out) => {
      const fresh = [];
      for (const m of out) {
        if (m.type === "phase") phases.push(m.name);
        if (m.type === "log") logs.push(m.text);
        if (m.type !== "rows") continue;
        for (const c of m.changes) {
          if (c.kind !== "squad" || !(c.state.bodies > 0)) continue;
          const key = `${c.item.bundle >>> 0}:${c.item.typeIndex}`;
          if (placed.has(key)) continue;
          placed.add(key);
          fresh.push([c.item.bundle >>> 0, names.get(key), c.state.bodies]);
        }
      }
      for (const [b, n, count] of fresh) report(b, n, count);
    };
    take(session.handle({ type: "start" }));
    take(session.handle({ key: "0", type: "player_spawned" }));
    const route = [...ROUTE];
    for (let tick = 1; tick <= 300 * session.tickHz && !phases.includes("phase_reactor"); tick++) {
      take(session.handle({ now: tick, type: "tick" }));
      while (route.length && tick >= route[0][0] * session.tickHz) {
        const [, bundle, name] = route.shift();
        if (bundle === "captain") report(0x502ef694, "sq_hall_captain", 0);
        else take(session.handle({ bundle, type: "trigger", type_index: index.get(`${bundle}:${name}`) }));
      }
    }
    assert.ok(phases.includes("phase_reactor"), `the mission went on to the reactor (${phases.join(", ")})`);
    for (const [bundle, name] of [[0x502ef694, "sq_hall_captain"], [0x502ef694, "sq_temple_vandal_a"], [0x502ef694, "sq_ledge_servitor"], [0xfea07b4b, "sq_bridge_anchor"], [0xfea07b4b, "sq_neck_knight"], [0xfea07b4b, "sq_reactor_knight"]])
      assert.ok(placed.has(`${bundle}:${index.get(`${bundle}:${name}`)}`), `${name} was placed`);
    assert.deepEqual(logs.filter((t) => /thread \S+ failed|is not a row/.test(t)), []);
  });
});
