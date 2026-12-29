// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
// The Wretched Eye (strike_oath), offline: in footage of the original the way to the silos opens as the bunker's Captain falls, with one
// of his adds still alive.
import assert from "node:assert/strict";
import { dirname, join, resolve } from "node:path";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";

const SCRIPTS = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578");
const world = "strike_oath";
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

it("the middle fight ends with its Captain, not with his last add", { skip }, async () => {
  const { phases, placed, run, tell } = await open(2);
  const adds = ["sq_oath_midadds", "sq_oath_midadds_1", "sq_oath_midadds_2"];
  for (const n of ["sq_oath_midboss", ...adds]) {
    assert.ok(placed.has(n), n);
    tell("squad_alive", n, { count: 1 });
  }
  run(30);
  assert.ok(!phases.includes("phase_gotosilo"), "not while he stands");
  tell("squad_tally", "sq_oath_midboss", { tally: [1] });
  tell("squad_alive", "sq_oath_midboss", { count: 0 });
  run(20);
  assert.ok(phases.includes("phase_gotosilo"), `${phases}`);
});
