// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// Tenebrous Tunnels' line at the way into the catacombs (dialog_40_10). The replay needs the
// private content export (D1_BUNDLES_DIR) and skips without it. Nothing here says a line is
// heard in game.

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";

const SCRIPTS = fileURLToPath(new URL("../../../ps4/scripts/56578", import.meta.url));

// The same replay as recorded_sequences.test.mjs, with synthetic assists.
async function replay(world, { seconds, assist = true, phaseIndex = 0 }) {
  const bs = await loadBullshcript();
  const bundles = readBundlesFile(bundlesPathFor(world, process.env));
  const synth = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, join(SCRIPTS, world)), bundles);
  const session = await ActivitySession.create({
    activity: world,
    assist: assist ? { kinds: new Set(["squad", "trigger", "interactable", "cinematic", "ready"]), seconds: 10 } : undefined,
    bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex, scripts: synth.scripts,
  });
  const rows = new Map(); // "bundle:typeIndex" -> row
  for (const b of bundles.bundles ?? bundles) {
    for (const r of b.rows ?? []) {
      if (r.typeId === 5) rows.set(`${b.bundle}:${r.typeIndex}`, r);
    }
  }
  const seen = [];
  const playing = new Map(); // row -> the playing id: a part change keeps it
  let tick = 0;
  const send = (message) => {
    for (const m of session.handle(message)) {
      if (m.type !== "rows") continue;
      for (const c of m.changes) {
        if (c.kind !== "sequence") continue;
        const key = `${c.item.bundle}:${c.item.typeIndex}`;
        const id = c.state.playing?.id;
        const what = id === undefined ? (playing.has(key) ? "stop" : undefined) : playing.get(key) === id ? undefined : "play";
        if (what) seen.push([rows.get(key)?.name, what, tick / session.tickHz]);
        if (id === undefined) playing.delete(key);
        else playing.set(key, id);
      }
    }
  };
  send({ type: "start" });
  send({ key: "0", type: "player_spawned" });
  for (tick = 1; tick <= seconds * session.tickHz; tick++) send({ now: tick, type: "tick" });
  return { plays: (name) => seen.filter((s) => s[0] === name && s[1] === "play") };
}

const world = "quest_apollo";
const skip = bundlesPathFor(world, process.env) ? false : "no content export (set D1_BUNDLES_DIR)";
if (skip) console.log(`# skipped: ${skip}`);

describe("Tenebrous Tunnels' line at the way into the catacombs", { skip }, () => {
  // On the old script the line waited for the chase's objective to be done, so it came after the
  // whole chase (the first chase group is up seconds into the phase, the last one minutes later).
  it("is started as the chase begins, before its first squad is up", async () => {
    const { plays } = await replay(world, { seconds: 70 });
    const line = plays("dialog_40_10_sequence")[0];
    const chase = plays("dialog_40_20_sequence")[0]; // the first chase squad, up seconds into the phase
    assert.ok(line, "the line plays in the catacombs phase");
    assert.ok(chase, "the chase begins");
    assert.ok(line[2] <= chase[2], `the line at ${line[2]} s, the chase's first squad up at ${chase[2]} s`);
  });
});
