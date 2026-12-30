// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
// The Abomination Heist (strike_turtle_dlc03), offline: the gate to the lower citadel stands shut and loses one lock per fight, as in The
// Summoning Pits, and no enemy keeps a party locked in.

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";

const world = "strike_turtle_dlc03";
const folder = fileURLToPath(new URL(`../../../ps4/scripts/56578/${world}/`, import.meta.url));
const skip = !findBullshcript() ? "no built BullShcript checkout" : bundlesPathFor(world) ? false : "no content export (set D1_BUNDLES_DIR)";
const UPPER = 0xa576c04e;
const LOCKS = ["o_gate_lock01", "o_gate_lock02", "o_gate_lock03"];

const open = async (phaseIndex) => {
  const bs = await loadBullshcript();
  const bundles = readBundlesFile(bundlesPathFor(world));
  const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, folder), bundles);
  const s = await ActivitySession.create({ activity: world, bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex, scripts });
  assert.deepEqual(s.loaded().compile_errors, []);
  const rows = bundles.bundles.flatMap((b) => b.rows.map((r) => ({ ...r, bundle: b.bundle >>> 0 })));
  const objects = new Map();
  const up = new Map();
  const phases = [];
  const send = (msg) => {
    for (const m of s.handle(msg)) {
      if (m.type === "phase") phases.push(m.name);
      for (const c of m.type === "rows" ? m.changes : []) {
        if (c.item.bundle >>> 0 !== UPPER) continue;
        const row = rows.find((r) => r.bundle === UPPER && r.typeIndex === c.item.typeIndex && r.typeId === (c.kind === "squad" ? 1 : 4));
        if (c.kind === "squad") up.set(row.name, c.state.bodies ?? 0);
        else if (c.kind === "object" && row) objects.set(row.name, c.state);
      }
    }
  };
  let now = 0;
  const wait = (seconds) => { for (let i = 0; i < seconds * s.tickHz; i++) send({ type: "tick", now: ++now }); };
  const report = (name, count) => send({ type: "squad_alive", bundle: UPPER, type_index: rows.find((r) => r.bundle === UPPER && r.name === name).typeIndex, count });
  const trigger = (name) => { const r = rows.find((x) => x.name === name || x.name === `phase00.${name}`); send({ type: "trigger", bundle: r.bundle, type_index: r.typeIndex }); };
  const here = () => [...up].filter(([, n]) => n > 0).map(([n]) => n);
  const clear = () => { const l = here(); for (const n of l) report(n, up.get(n)); wait(2); for (const n of l) { report(n, 0); up.set(n, 0); } };
  const shut = () => LOCKS.filter((n) => objects.get(n)?.present && objects.get(n).device?.position === 0);
  send({ type: "start" });
  send({ type: "player_spawned", key: "0" });
  wait(10);
  return { clear, here, objects, phases, report, shut, trigger, up, wait };
};

describe("The Abomination Heist: the gate to the lower citadel", { skip }, () => {
  it("is shut from the citadel's entrance on", async () => {
    const t = await open(0);
    t.trigger("pf_tv_uppercitadel_entrance._player_trigger");
    t.wait(5);
    assert.deepEqual(t.shut(), LOCKS);
    assert.ok(t.here().includes("sq_overlook_hive01a"));
  });

  it("loses a lock with each of the first two rounds and the last with the wave boss", async () => {
    const t = await open(1);
    assert.deepEqual(t.shut(), LOCKS, "all shut, and the round does not wait for the hall");
    assert.ok(t.here().includes("sq_wave_left01"));
    t.clear();
    t.wait(10);
    assert.deepEqual(t.shut(), LOCKS.slice(1));
    t.clear();
    t.wait(10);
    assert.deepEqual(t.shut(), LOCKS.slice(2));
    t.clear();
    t.wait(10);
    assert.deepEqual(t.shut(), LOCKS.slice(2), "the wave boss is still to fall");
    assert.ok(t.here().includes("sq_wave_boss_ogre"));
    t.clear();
    t.wait(10);
    assert.deepEqual(t.shut(), []);
    assert.equal(t.objects.get("o_door_dummy").device.position, 1);
    assert.equal(t.phases.at(-1), "phase02");
  });

  it("opens in the end when an enemy is stuck, and when the game reports nobody", async () => {
    const stuck = await open(1);
    const silent = await open(1);
    for (let i = 0; i < 4; i++) {
      for (const n of stuck.here()) stuck.report(n, stuck.up.get(n));
      stuck.wait(620);
      silent.wait(620);
    }
    for (const t of [stuck, silent]) {
      assert.deepEqual(t.shut(), []);
      assert.equal(t.phases.at(-1), "phase02");
    }
  });
});
