// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// Lost to Light (mission_deja): its secret, Taniks' Ketch. A party that comes aboard clears three rooms within ten minutes, or goes home
// without the mission. A replay with the lab assist; it needs BullShcript and the content export (D1_BUNDLES_DIR).
import assert from "node:assert/strict";
import { dirname, join, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";

const SCRIPTS = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578");
const W = "mission_deja";
const KETCH = [0x96e58c53, 0xd502800f, 0xd1250fdc];
const file = bundlesPathFor(W);
const skip = !findBullshcript() ? "no built BullShcript checkout (set D1_BULLSHCRIPT_DIR)" : !file && "no content export (set D1_BUNDLES_DIR)";

// The last phase for `seconds`: [second, "bundle name", state] of every row, and the second the mission was complete.
async function run({ aboard, kinds, seconds }) {
  process.env.D1_AH_SCRIPTS_DEVICE_ROWS = "1";
  const bs = await loadBullshcript();
  const bundles = readBundlesFile(file);
  const names = new Map(bundles.bundles.flatMap((b) => b.rows.map((r) => [`${b.bundle >>> 0}:${r.typeId}:${r.typeIndex}`, `${(b.bundle >>> 0).toString(16)} ${r.name}`])));
  const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, join(SCRIPTS, W)), bundles);
  const session = await ActivitySession.create({
    activity: W, bs, bundles, scripts, phaseIndex: 10, emit: () => undefined, incidents: IncidentTable.load(), assist: { kinds: new Set(kinds), seconds: 5 },
  });
  const seen = [];
  let complete;
  const take = (messages) => {
    for (const m of messages) {
      if (m.type === "activity_complete") complete ??= session.runtime.now;
      for (const c of m.type === "rows" ? m.changes : []) seen.push([session.runtime.now, names.get(`${c.item.bundle >>> 0}:${c.item.typeId}:${c.item.typeIndex}`), c.state]);
    }
  };
  take(session.handle({ type: "active_bundles", bundles: aboard ? KETCH : [0xf3b33635], passed: [] }));
  take(session.handle({ type: "start" }));
  take(session.handle({ key: "0", type: "player_spawned" }));
  for (let tick = 1; tick <= seconds * session.tickHz; tick++) take(session.handle({ now: tick, type: "tick" }));
  const at = (name, state) => seen.find(([, n, s]) => n === name && state(s))?.[0];
  return { complete, at, placed: (name) => at(name, (s) => s.bodies > 0), open: (name) => at(name, (s) => s.position === 1) };
}
const CLEAR = "ff0bf112 clear_ketch_objective._player_objective";

describe("Lost to Light's secret, Taniks' Ketch (replay)", { skip }, () => {
  it("three rooms, one after the other, then the mission is done", async () => {
    const r = await run({ aboard: true, kinds: ["squad", "trigger"], seconds: 400 });
    const order = [
      r.placed("96e58c53 anchor_squad"), r.open("d502800f entrance_door_device"), r.placed("d502800f anchor_squads[0]"), r.open("d502800f exit_door_device"),
      r.placed("d502800f hallway_squads[0]"), r.open("d1250fdc entrance_door_device"), r.placed("d1250fdc boss_squad"), r.placed("d1250fdc wave_4_squads[0]"),
      r.at(CLEAR, (s) => s.state === 3), r.complete,
    ];
    assert.ok(order.every((t) => t !== undefined), `something never came: ${order}`);
    assert.deepEqual(order, [...order].sort((a, b) => a - b), "out of order");
    assert.equal(r.placed("f3b33635 ambush_f_wizard_squads[0]"), undefined, "the usual ending ran as well");
  });

  it("the time runs out on a party that kills nobody, and the mission is not done", async () => {
    const r = await run({ aboard: true, kinds: ["trigger"], seconds: 700 });
    const failed = r.at(CLEAR, (s) => s.state > 3);
    assert.ok(failed >= 600 && failed < 630, `failed at ${failed} s`);
    assert.equal(r.complete, undefined);
  });

  it("the usual ending is as it was", async () => {
    const r = await run({ aboard: false, kinds: ["squad"], seconds: 90 });
    assert.ok(r.complete !== undefined);
    assert.equal(r.placed("96e58c53 anchor_squad"), undefined);
  });
});
