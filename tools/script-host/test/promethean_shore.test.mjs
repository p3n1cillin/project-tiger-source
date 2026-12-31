// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
//
// The Promethean Code (mission_turing), offline: the mind's area (slice 128) borders the Hive shore (120) as well as the crypt, so a party
// that took the shore stands there at a shut door without having been at Rasputin's. A server log has it so: the first step was then over
// and its waypoint pointed behind that door. The first step waits for Rasputin's hall alone.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";

const SCRIPTS = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578");
const world = "mission_turing";
const file = bundlesPathFor(world, process.env);
const skip = !findBullshcript() ? "no built BullShcript checkout" : !file ? "no content export (set D1_BUNDLES_DIR)" : false;
if (skip) console.log(`# promethean_shore skipped: ${skip}`);

it("the shore's way to the mind does not stand in for Rasputin's hall, and the hall's trigger ends the step", { skip }, async () => {
  const bs = await loadBullshcript();
  const bundles = readBundlesFile(file);
  const { slices } = JSON.parse(readFileSync(file, "utf8"));
  const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, join(SCRIPTS, world)), bundles);
  const session = await ActivitySession.create({ activity: world, bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex: 0, scripts });
  const phases = [];
  const send = (msg) => phases.push(...session.handle(msg).filter((m) => m.type === "phase").map((m) => m.name));
  const run = (seconds) => { for (let i = 0; i < seconds * session.tickHz; i++) send({ type: "tick", now: session.ticks + 1 }); };
  const at = (set) => send({ type: "active_bundles", bundles: slices.find((s) => s.slice_set === set).bundles });
  at(88);
  send({ type: "start" });
  send({ type: "player_spawned", key: "0" });
  run(20);
  for (const set of [120, 128, 120, 128]) {
    at(set);
    run(20);
  }
  assert.ok(!phases.includes("goto_mind_a_phase"), `skipped Rasputin's hall: ${phases}`);
  const hall = bundles.bundles.flatMap((b) => b.rows.map((r) => ({ ...r, bundle: b.bundle }))).find((r) => r.name === "goto_rasputin_phase.goto_rasputin_vendor._player_trigger");
  at(136);
  send({ type: "trigger", bundle: hall.bundle, type_index: hall.typeIndex, key: "0" });
  run(40);
  assert.ok(phases.includes("goto_mind_a_phase"), `${phases}`);
});
