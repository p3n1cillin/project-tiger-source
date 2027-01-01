// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// Blighted Chalice (strike_kingpin), offline: the way out of the first room is open while its fights go on, so a party that walks on
// to the lower citadel must not be held by a beacon, a goliath or a knight it left behind.
import assert from "node:assert/strict";
import { dirname, join, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";
import { transportTest } from "../tools/strike-gen/carry.mjs";

const W = "strike_kingpin";
const [WORMWAY, LOWER_CITADEL] = [112, 40]; // slice sets
const SCRIPTS = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578");
const content = bundlesPathFor(W, process.env);
const skip = !findBullshcript() ? "no built BullShcript checkout" : !content ? "no content export (set D1_BUNDLES_DIR)" : false;
if (skip) console.log(`# Blighted Chalice's way on skipped: ${skip}`);

// The strike from its start; the party stands in the first room. Every enemy but a ship is reported alive and falls 3 s later.
async function start() {
  process.env.D1_AH_SCRIPTS_DEVICE_ROWS = "1"; // the doors are device rows
  const bs = await loadBullshcript();
  const bundles = readBundlesFile(content);
  const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, join(SCRIPTS, W)), bundles);
  const session = await ActivitySession.create({ activity: W, bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex: 0, scripts });
  const rows = bundles.bundles.flatMap((b) => b.rows.map((r) => ({ ...r, bundle: b.bundle })));
  const isShip = transportTest();
  const phases = [], placed = [], doors = new Map(), falls = [], objects = new Map(), orders = new Map();
  const send = (msg) => {
    for (const m of session.handle(msg)) {
      if (m.type === "phase") phases.push(m.name);
      for (const c of m.type === "rows" ? m.changes : []) {
        const row = rows.find((r) => r.bundle === c.item.bundle && r.typeId === c.item.typeId && r.typeIndex === c.item.typeIndex);
        if (row?.typeId === 4 && row.name.includes("pf_fotc_turret")) objects.set(row.name.split(".").at(-1), c.state);
        if (c.kind === "device") doors.set(row.name, c.state.position);
        if (c.kind === "squad" && c.state.bodies > 0) orders.set(row.name, c.state);
        if (c.kind !== "squad" || !(c.state.bodies > 0) || isShip(row) || placed.includes(row.name)) continue;
        placed.push(row.name);
        falls.push({ at: session.runtime.now, row, bodies: c.state.bodies, up: false });
      }
    }
  };
  const of = (row) => ({ bundle: row.bundle, type_index: row.typeIndex });
  const tick = () => {
    send({ type: "tick", now: session.ticks + 1 });
    for (const f of [...falls]) {
      const age = session.runtime.now - f.at;
      if (!f.up && age > 0.5) { f.up = true; send({ type: "squad_alive", ...of(f.row), count: f.bodies }); }
      if (age < 3) continue;
      falls.splice(falls.indexOf(f), 1);
      send({ type: "squad_tally", ...of(f.row), tally: [f.bodies] });
      send({ type: "squad_alive", ...of(f.row), count: 0 });
    }
  };
  const run = (seconds, until = () => false) => { for (let i = 0; i < seconds * session.tickHz && !until(); i++) tick(); };
  const at = (set) => send({ type: "active_bundles", bundles: bundles.slices.find((s) => s.slice_set === set).bundles });
  const tell = (type, name, more = {}) => send({ type, ...of(rows.find((r) => r.name === name)), ...more });
  at(WORMWAY);
  send({ type: "start" });
  send({ type: "player_spawned", key: "0" });
  run(5);
  tell("trigger", "locked_wormway_phase.pf_obj_goto_wormway_exit._player_trigger");
  run(20, () => phases.includes("scan_wormway_phase"));
  assert.ok(phases.includes("scan_wormway_phase"), `${phases}`);
  run(5);
  return { at, doors, objects, orders, phases, placed, run, tell };
}
const NEXT = "goto_lowercitadel_phase";
const useBeacon = (s) => s.tell("interactable", "scan_wormway_phase.pf_fotc_turret.o_beacon", { used: true, used_stamp: 1 });

describe("Blighted Chalice's first room (replay, assist off)", { skip }, () => {
  it("does not hold a party that walks on without the beacon", async () => {
    const s = await start();
    assert.deepEqual([s.doors.get("d_outer_door"), s.doors.get("d_inner_door")], [1, 1], "the way out is open");
    s.at(LOWER_CITADEL);
    s.run(150, () => s.phases.includes(NEXT));
    assert.ok(s.phases.includes(NEXT), `${s.phases}`);
  });

  it("does not hold a party that walks on after the goliath: the knight comes only near the start, and no objective names him", async () => {
    const s = await start();
    useBeacon(s);
    s.run(600, () => s.placed.includes("sq_goliath"));
    assert.ok(s.placed.includes("sq_goliath"), `${s.placed}`);
    s.run(120);
    assert.ok(!s.phases.includes(NEXT) && !s.placed.includes("sq_boss"), "he waits for the party to come near");
    s.at(LOWER_CITADEL);
    s.run(150, () => s.phases.includes(NEXT));
    assert.ok(s.phases.includes(NEXT), `${s.phases}`);
  });

  it("has the beacon to use, and the turret only after it: on one spot with it, the game offers a seat in the turret and never the beacon", async () => {
    const s = await start();
    const there = () => [...s.objects].filter(([, state]) => state.present).map(([name]) => name).sort();
    s.run(20);
    assert.deepEqual(there(), ["o_beacon"]);
    assert.equal(s.objects.get("o_beacon").interactable?.enabled, true, "it is what they use");
    useBeacon(s);
    s.run(2);
    assert.deepEqual(there(), ["o_beacon"]);
    s.run(4);
    assert.deepEqual(there(), ["o_turret"]);
  });

  it("sends all six squads of the first wave to the party: the one without a recorded order stayed in its corner", async () => {
    const s = await start();
    const given = [0, 1, 2, 3, 4, 5].map((i) => s.orders.get(`sq_thrall[${i}]`)?.task);
    assert.deepEqual(given, [undefined, undefined, undefined, undefined, undefined, 6], "five have the record's order (task 6, default_task.mjs), the sixth the same from here");
    assert.ok(s.orders.get("sq_thrall[5]").objective, "a task counts only with its objective");
  });

  it("still waits for a party that stays", async () => {
    const s = await start();
    s.run(400);
    assert.ok(!s.phases.includes(NEXT), "not without the beacon");
    useBeacon(s);
    s.run(600, () => s.placed.includes("sq_goliath"));
    s.run(60);
    s.tell("trigger", "pt_boss_intro");
    s.run(30, () => s.phases.includes(NEXT));
    assert.ok(s.placed.includes("sq_boss") && s.phases.includes(NEXT), `${s.placed.at(-1)} ${s.phases}`);
  });
});
