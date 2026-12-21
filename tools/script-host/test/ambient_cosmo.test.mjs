// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// The Cosmodrome's ambient world (ps4/scripts/56578/ambient_cosmo), region 48: with no player reported, its
// nine squad groups place their twelve squads once, after the script's wait. Offline only; skips without
// BullShcript and the content export.

import assert from "node:assert/strict";
import { dirname, resolve } from "node:path";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";

const FOLDER = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578/ambient_cosmo");
const bundlesFile = bundlesPathFor("ambient_cosmo");
const skip = !findBullshcript()
  ? "no built BullShcript checkout (set D1_BULLSHCRIPT_DIR)"
  : !bundlesFile
    ? "D1_BUNDLES_DIR is not set to the content export folder holding ambient_cosmo.json"
    : false;

it("places region 48's twelve ambient squads once, after the wait", { skip }, async () => {
  const bs = await loadBullshcript();
  const bundles = readBundlesFile(bundlesFile);
  const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, FOLDER), bundles);
  const session = await ActivitySession.create({
    activity: "ambient_cosmo", bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex: 0, scripts,
  });
  assert.deepEqual(session.loaded().compile_errors, []);
  const messages = [...session.handle({ type: "start" })];
  const placed = () =>
    messages.filter((m) => m.type === "rows").flatMap((m) => m.changes).filter((c) => c.kind === "squad" && c.state.bodies > 0);
  for (let tick = 1; tick <= 60 * session.tickHz; tick++) {
    messages.push(...session.handle({ now: tick, type: "tick" }));
    if (tick === 19 * session.tickHz) assert.equal(placed().length, 0, "none before the wait is over");
  }
  assert.deepEqual(messages.find((m) => m.type === "ready").unresolved, []);
  assert.equal(placed().length, 12);
  assert.equal(new Set(placed().map((c) => c.item.typeIndex)).size, 12, "each squad once");
});
