// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// The Summoning Pits: Hive stand in the Circle of Bones as the party crosses it, and nothing waits on them. Offline.
import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";

const world = "moon_portal_2";
const BONES = 0x651ac41f;
const folder = fileURLToPath(new URL("../../../ps4/scripts/56578/moon_portal_2/", import.meta.url));
const skip = !findBullshcript() ? "built compiler unavailable" : !bundlesPathFor(world) ? "world content export unavailable" : false;

async function crossing() {
  const bs = await loadBullshcript();
  const bundles = readBundlesFile(bundlesPathFor(world));
  const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, folder), bundles);
  const s = await ActivitySession.create({ activity: world, phaseIndex: 3, bs, bundles, scripts, emit: () => {}, incidents: IncidentTable.load() });
  assert.deepEqual(s.loaded().compile_errors, []);
  const rows = bundles.bundles.flatMap((b) => b.rows.map((r) => ({ ...r, bundle: b.bundle })));
  const at = new Map();
  const phases = [];
  const take = (out) => {
    for (const m of out) {
      if (m.type === "phase") phases.push(m.name);
      if (m.type !== "rows") continue;
      for (const c of m.changes) if (c.kind === "squad" && c.item.bundle === BONES) at.set(rows.find((r) => r.bundle === BONES && r.typeIndex === c.item.typeIndex).name, c.state);
    }
  };
  const wait = (seconds) => { for (let i = 0; i < seconds * s.tickHz; i++) take(s.handle({ now: s.ticks + 1, type: "tick" })); };
  const count = (name, n) => take(s.handle({ type: "squad_alive", bundle: BONES, type_index: rows.find((r) => r.bundle === BONES && r.name === name).typeIndex, count: n }));
  const reach = () => {
    const r = rows.find((x) => x.typeId === s.types.PlayerTrigger && x.name.includes("pf_tv_wormway_entrance"));
    take(s.handle({ type: "trigger", bundle: r.bundle, type_index: r.typeIndex }));
  };
  take(s.handle({ type: "start" }));
  take(s.handle({ key: "0", type: "player_spawned" }));
  wait(5);
  return { at, count, phases, reach, wait };
}

test("Hive stand in the Circle of Bones, and more come once one of the first is left", { skip }, async () => {
  const s = await crossing();
  const up = (n) => (s.at.get(n)?.bodies ?? 0) > 0;
  assert.ok(up("sq_arena_minions") && up("sq_wormway"), "there as the party crosses");
  s.wait(30);
  assert.ok(!up("sq_arena_minions_2"), "a group the game has not reported yet does not count as down");
  s.count("sq_arena_minions", 3);
  s.wait(5);
  assert.ok(!up("sq_arena_minions_2"), "not while the first stand");
  s.count("sq_arena_minions", 1);
  s.wait(5);
  assert.ok(up("sq_arena_minions_2"), "the second group");
  assert.ok(!up("sq_arena"), "the ultra is another mission's");
});

test("the party may run past them", { skip }, async () => {
  const s = await crossing();
  s.count("sq_arena_minions", 3);
  s.reach();
  s.wait(40);
  assert.ok(s.phases.includes("phase04"), `the fight with Phogoth follows (${s.phases})`);
});
