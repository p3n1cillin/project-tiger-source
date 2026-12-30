// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// Kings of Decay's way into the command centre has the mission's own two groups (0x47a9fe94), and the lookout's waves wait until the party is
// there. Played with a stand-in client from the second phase on: with the fight fought, run past, never reported, and after a team wipe.
// Offline: nothing here says how it plays in game.

import assert from "node:assert/strict";
import { dirname, join, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";
import { clientReporter } from "../tools/test-support/client_reports.mjs";

const SCRIPTS = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578");
const WORLD = "quest_sightline";
const ENTRANCE = 0x47a9fe94;
const LOOKOUT = 0x41a7d88d;
const content = bundlesPathFor(WORLD, process.env);
const skip = !findBullshcript() ? "no built BullShcript checkout" : !content ? "no content export (set D1_BUNDLES_DIR)" : false;

// steps: { second: trigger name or "hard_wipe" }
async function play({ steps = {}, only, seconds = 900 }) {
  const bs = await loadBullshcript();
  const bundles = readBundlesFile(content);
  const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, join(SCRIPTS, WORLD)), bundles);
  const session = await ActivitySession.create({ activity: WORLD, bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex: 1, scripts });
  const client = clientReporter(session, bundles, { fall: 15, ...(only ? { only } : {}) });
  const own = bundles.bundles.find((b) => b.rows.some((r) => r.name === "command_entrance_phase.end_trigger"));
  const trigger = (leaf) => ({ bundle: own.bundle, type: "trigger", type_index: own.rows.find((r) => r.name === `command_entrance_phase.${leaf}`).typeIndex });
  const placed = []; // { at, bundle, name }
  let now = 0;
  const run = { lookoutAt: undefined, doneAt: undefined, placed };
  const take = (out) => {
    for (const m of out) {
      if (m.type === "phase" && m.name === "command_lookout_phase") run.lookoutAt ??= now;
      if (m.type === "activity_complete" || m.type === "ended") run.doneAt ??= now;
      for (const c of m.type === "rows" ? m.changes : []) {
        if (c.kind !== "squad" || !(c.state.bodies > 0) || c.state.placedAt === undefined) continue;
        const name = bundles.bundles.find((b) => b.bundle >>> 0 === c.item.bundle >>> 0).rows.find((r) => r.typeId === 1 && r.typeIndex === c.item.typeIndex).name;
        if (!placed.some((p) => p.name === name && p.placedAt === c.state.placedAt)) placed.push({ at: now, bundle: c.item.bundle >>> 0, name, placedAt: c.state.placedAt });
      }
    }
    client.observe(out);
  };
  take(session.handle({ type: "start" }));
  take(session.handle({ key: "0", type: "player_spawned" }));
  const hz = session.tickHz ?? 10;
  for (let i = 1; i <= seconds * hz && run.doneAt === undefined; i++) {
    now = i / hz;
    take(session.handle({ now: i, type: "tick" }));
    const step = steps[now];
    if (step === "hard_wipe") take([...session.handle({ type: "hard_wipe" }), ...session.handle({ key: "0", type: "player_spawned" })]);
    else if (step) take(session.handle(trigger(step)));
  }
  return run;
}
const of = (run, bundle) => run.placed.filter((p) => p.bundle === bundle);

describe("Kings of Decay's way into the command centre", { skip }, () => {
  it("both groups come as the party enters, and the lookout only once the party is there", async () => {
    const run = await play({ steps: { 10: "command_trigger", 20: "end_trigger" } });
    const names = new Set(of(run, ENTRANCE).map((p) => p.name));
    for (const [row, n] of [["encounter_a_primary_squads", 3], ["encounter_a_secondary_squads", 2], ["encounter_a_anchor_squads", 2], ["encounter_a_turret_squads", 3], ["encounter_b_primary_squads", 3], ["encounter_b_anchor_squads", 3]])
      for (let i = 0; i < n; i++) assert.ok(names.has(`${row}[${i}]`), `${row}[${i}] is placed`);
    assert.ok(of(run, ENTRANCE).every((p) => p.at >= 10 && p.at < 12), "as the party comes in");
    assert.ok(of(run, LOOKOUT).length > 0 && of(run, LOOKOUT).every((p) => p.at >= 20), "no lookout squad before the party is at it");
    assert.ok(run.doneAt, "the mission ends");
  });

  it("a spot that is never reported does not hold the mission once both groups are dead", async () => {
    const run = await play({ steps: { 10: "command_trigger" } });
    assert.ok(run.lookoutAt > 25 && run.lookoutAt < 60, `the lookout at ${run.lookoutAt}`);
    assert.ok(run.doneAt, "the mission ends");
  });

  it("a fight the client never reports does not hold it at the spot, and only the squads of the lookout end it", async () => {
    const run = await play({ steps: { 10: "command_trigger", 40: "end_trigger" }, only: (_, key) => key.startsWith(`${LOOKOUT}:`) });
    assert.ok(run.lookoutAt >= 40 && run.lookoutAt < 42, `the lookout at ${run.lookoutAt}`);
    assert.ok(run.doneAt, "the mission ends");
  });

  it("after a team wipe both groups come again and the mission ends", async () => {
    const run = await play({ steps: { 10: "command_trigger", 14: "hard_wipe", 24: "command_trigger", 34: "end_trigger" } });
    const turret = of(run, ENTRANCE).filter((p) => p.name === "encounter_a_turret_squads[2]");
    assert.equal(turret.length, 2, "placed again after the wipe");
    assert.ok(turret[1].at >= 24, "as the party comes in again");
    assert.ok(run.lookoutAt >= 34 && run.doneAt, "the mission ends");
  });
});
