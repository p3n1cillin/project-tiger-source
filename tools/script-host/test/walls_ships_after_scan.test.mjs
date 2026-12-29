// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
// The Walls Come Down (mission_beagle), offline: in footage of the original the graveyard is empty until the scan is done, and the
// Hive ships come after it.
import assert from "node:assert/strict";
import { dirname, join, resolve } from "node:path";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";

const SCRIPTS = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578");
const world = "mission_beagle";
const file = bundlesPathFor(world, process.env);
const skip = !findBullshcript() ? "no built BullShcript checkout" : !file ? "no content export (set D1_BUNDLES_DIR)" : false;

async function open(phaseIndex) {
  const bs = await loadBullshcript();
  const bundles = readBundlesFile(file);
  const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, join(SCRIPTS, world)), bundles);
  const session = await ActivitySession.create({ activity: world, bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex, scripts });
  const rows = bundles.bundles.flatMap((b) => b.rows.map((r) => ({ ...r, bundle: b.bundle })));
  const placed = new Set();
  const phases = [];
  const send = (msg) => {
    for (const m of session.handle(msg)) {
      if (m.type === "phase") phases.push(m.name);
      for (const c of m.type === "rows" ? m.changes : []) {
        if (c.kind === "squad" && c.state.bodies > 0) placed.add(rows.find((r) => r.bundle === c.item.bundle && r.typeIndex === c.item.typeIndex).name);
      }
    }
  };
  const tell = (type, name, more = {}, typeId = undefined) => {
    const r = rows.find((x) => x.name === name && (typeId === undefined || x.typeId === typeId));
    assert.ok(r, name);
    send({ type, bundle: r.bundle, type_index: r.typeIndex, ...more });
  };
  const run = (seconds) => { for (let i = 0; i < seconds * session.tickHz; i++) send({ type: "tick", now: session.ticks + 1 }); };
  send({ type: "start" });
  send({ type: "player_spawned", key: "0" });
  run(5);
  return { phases, placed, run, tell };
}

it("the graveyard's ships come once the scan is done, not before", { skip }, async () => {
  const { phases, placed, run, tell } = await open(3);
  const ships = () => [...placed].filter((n) => n.startsWith("sq_cutter_"));
  run(30);
  assert.deepEqual(ships(), [], "nobody as the party arrives");
  tell("trigger", "phase_scan_graveyard.pt_scan_body");
  run(10);
  assert.deepEqual(ships(), [], "nobody before the scan is done");
  tell("ghost_scan", "phase_scan_graveyard.gl_siva_stalk", { done: true, epoch: 1 }, 63);
  run(90);
  assert.ok(phases.includes("phase_goto_rocketyard"), `${phases}`);
  for (const n of [1, 2, 3]) assert.ok(ships().includes(`sq_cutter_${n}_dudes`), `cutter ${n}: ${ships()}`);
});
