// SPDX-FileCopyrightText: Copyright 2027 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
// Entropy's Pinnacle (quest_catalyst), offline: the Echo of Oryx goes from place to place as it is hurt (testers: it never moved).

import assert from "node:assert/strict";
import { dirname, join, resolve } from "node:path";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { taskName } from "../src/default_objective.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";

const WORLD = "quest_catalyst";
const SCRIPTS = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578", WORLD);
const content = bundlesPathFor(WORLD, process.env);
const skip = !findBullshcript() ? "no built BullShcript checkout" : !content ? "no content export (set D1_BUNDLES_DIR)" : false;

it("the Echo's task changes with its health, through all six places", { skip }, async () => {
  const bs = await loadBullshcript();
  const bundles = readBundlesFile(content);
  const tower = bundles.bundles.find((b) => b.bundle >>> 0 === 0xc6348bb7);
  const row = (name) => tower.rows.find((r) => r.name === name);
  const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, SCRIPTS), bundles);
  const session = await ActivitySession.create({ activity: WORLD, bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex: 4, scripts });
  const tasks = [];
  const take = (out) => {
    for (const m of out) for (const c of m.type === "rows" ? m.changes : []) {
      if (c.kind === "squad" && c.item.bundle >>> 0 === 0xc6348bb7 && c.item.typeIndex === row("shade_squad").typeIndex && tasks.at(-1) !== c.state.task) tasks.push(c.state.task);
    }
  };
  const tell = (type, name, more) => take(session.handle({ type, bundle: tower.bundle, type_index: row(name).typeIndex, ...more }));
  const wait = (seconds) => { for (let i = 0; i < seconds * session.tickHz; i++) take(session.handle({ now: session.ticks + 1, type: "tick" })); };
  take(session.handle({ type: "start" }));
  take(session.handle({ key: "0", type: "player_spawned" }));
  wait(20);
  tell("squad_alive", "shade_squad", { count: 1 });
  wait(8);
  for (const fraction of [0.8, 0.6, 0.45, 0.3, 0.1]) {
    tell("actor_health", "shade_squad__shade", { fraction });
    wait(8);
  }
  const names = tasks.slice(-6).map((i) => taskName(row("ai_objective").tasks, i) >>> 0);
  assert.deepEqual(names, [0, 1, 2, 3, 4, 5].map((n) => bs.api.fnv1(`teleport_${n}`) >>> 0));
});
