// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// Lost to Light (mission_deja): Oryx's squad is not in the fight with Baxx. It comes once the crystal is taken and the lines that follow
// it have been said, and before the ambush of the escape. A replay with the lab assist; it needs BullShcript and the content export
// (D1_BUNDLES_DIR) and says nothing about the game itself.
import assert from "node:assert/strict";
import { dirname, join, resolve } from "node:path";
import { before, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";

const SCRIPTS = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578");
const W = "mission_deja";
const file = bundlesPathFor(W);
const skip = !findBullshcript() ? "no built BullShcript checkout (set D1_BULLSHCRIPT_DIR)" : !file && "no content export (set D1_BUNDLES_DIR)";

describe("Lost to Light, from Baxx to the escape (replay)", { skip }, () => {
  const seen = []; // [second, name, state]
  let rows;
  before(async () => {
    const bs = await loadBullshcript();
    const bundles = readBundlesFile(file);
    rows = bundles.bundles.flatMap((b) => b.rows.map((r) => ({ ...r, bundle: b.bundle >>> 0 })));
    const names = new Map(rows.map((r) => [`${r.bundle}:${r.typeId}:${r.typeIndex}`, r.name]));
    const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, join(SCRIPTS, W)), bundles);
    const session = await ActivitySession.create({
      activity: W, bs, bundles, scripts, phaseIndex: 2, emit: () => undefined, incidents: IncidentTable.load(), assist: { kinds: new Set(["squad", "trigger", "ready"]), seconds: 20 },
    });
    const take = (messages) => {
      for (const m of messages) for (const c of m.type === "rows" ? m.changes : []) seen.push([session.runtime.now, names.get(`${c.item.bundle >>> 0}:${c.item.typeId}:${c.item.typeIndex}`), c.state]);
    };
    take(session.handle({ type: "start" }));
    take(session.handle({ key: "0", type: "player_spawned" }));
    for (let tick = 1; tick <= 120 * session.tickHz; tick++) take(session.handle({ now: tick, type: "tick" }));
  });
  const placed = (name) => seen.find(([, n, s]) => n === name && s.bodies > 0)?.[0];
  const plays = (name) => seen.find(([, n, s]) => n === name && s.playing)?.[0];
  const objective = (name, state) => seen.find(([, n, s]) => n === name && s.state === state)?.[0];
  const SHARD = "gather_shard_objective._player_objective";

  it("Baxx fights without Oryx, who comes after the crystal", () => {
    assert.ok(placed("boss_squad") !== undefined, "Baxx never came");
    assert.ok(objective(SHARD, 3) !== undefined, "the crystal was never taken");
    assert.ok(placed("oryx_squad") > objective(SHARD, 3), `Oryx at ${placed("oryx_squad")} s, the crystal at ${objective(SHARD, 3)} s`);
  });

  it("the lines after the crystal are said before he comes", () => {
    const lines = rows.find((r) => r.name === "dialog_40_sequence").sequenceDurationSeconds;
    assert.ok(placed("oryx_squad") >= plays("dialog_40_sequence") + lines, `Oryx at ${placed("oryx_squad")} s, the lines from ${plays("dialog_40_sequence")} s for ${lines} s`);
  });

  it("the ambush of the escape comes after him", () => {
    assert.ok(placed("taken_boss_squad") > placed("oryx_squad"), `the ambush at ${placed("taken_boss_squad")} s, Oryx at ${placed("oryx_squad")} s`);
    // The recording: the first squads, and the ambush's own boss 3.6 s later.
    const later = placed("taken_boss_squad") - placed("ambush_forward_a_squads[0]");
    assert.ok(later >= 3 && later <= 5, `the ambush's boss ${later} s after its first squads`);
  });
});
