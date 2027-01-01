// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// The step a run begins with can be a darkness zone from the content (darkness-zones.tsv): a raid's checkpoint, for one. Its row has to
// say so from the start on. The client shows the zone and keeps the dead down by that row alone. Needs the private content export
// (D1_BUNDLES_DIR) and skips without it.

import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";

const SCRIPTS = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578");
const WORLD = "moon_raid_1";
const path = findBullshcript() && bundlesPathFor(WORLD, process.env);
const skip = path && existsSync(path) ? false : "no built BullShcript checkout or no content export (D1_BULLSHCRIPT_DIR, D1_BUNDLES_DIR)";

// What the darkness row and the arming say as a run begins at `phase`.
async function begin(phase, zones) {
  process.env.D1_SCRIPTS_DARKNESS_ZONES = zones;
  const bs = await loadBullshcript();
  const bundles = readBundlesFile(path);
  const synth = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, join(SCRIPTS, WORLD)), bundles);
  const session = await ActivitySession.create({
    activity: WORLD, bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex: phase, scripts: synth.scripts,
  });
  const out = session.handle({ type: "start" });
  const rows = out.filter((m) => m.type === "rows").flatMap((m) => m.changes).filter((c) => c.kind === "hardWipeGlobals");
  return { armed: out.filter((m) => m.type === "hard_wipe_armed").map((m) => m.armed), rows: rows.map((c) => c.state.enabled) };
}

describe("the step a run begins with", { skip }, () => {
  it("is a darkness zone from the start on where the content makes it one", async () => {
    assert.deepEqual(await begin(1, "1"), { armed: [true], rows: [true] }); // the Abyss: only the content says so
    assert.deepEqual(await begin(2, "1"), { armed: [true], rows: [true] }); // the bridge: its script says so too
  });
  it("is none where the content has none, or without the knob", async () => {
    assert.deepEqual(await begin(0, "1"), { armed: [], rows: [] });
    assert.deepEqual(await begin(1, "0"), { armed: [], rows: [] });
  });
});
