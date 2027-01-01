// SPDX-FileCopyrightText: Copyright 2027 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
// Missions of The Taken King and Rise of Iron, offline: steps that held the party or ended for the wrong reason.

import assert from "node:assert/strict";
import { dirname, join, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";

const SCRIPTS = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578");
const skip = !findBullshcript() ? "no built BullShcript checkout" : !bundlesPathFor("mission_paradox", process.env) ? "no content export (set D1_BUNDLES_DIR)" : false;
if (skip) console.log(`# later missions skipped: ${skip}`);

// A mission from one of its phases on, with a client that says only what the test says.
async function play(world, phase) {
  const bs = await loadBullshcript();
  const bundles = readBundlesFile(bundlesPathFor(world, process.env));
  const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, join(SCRIPTS, world)), bundles);
  const session = await ActivitySession.create({ activity: world, bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex: phase, scripts });
  const rows = bundles.bundles.flatMap((b) => b.rows.map((r) => ({ ...r, bundle: b.bundle >>> 0 })));
  const state = new Map();
  const logs = [];
  const take = (out) => {
    for (const m of out) {
      if (m.type === "log") logs.push(m.text);
      for (const c of m.type === "rows" ? m.changes : []) {
        const row = rows.find((r) => r.bundle === c.item.bundle >>> 0 && r.typeId === c.item.typeId && r.typeIndex === c.item.typeIndex);
        if (row) state.set(row.name, { ...c.state, kind: c.kind });
      }
    }
  };
  const send = (message) => take(session.handle(message));
  const tell = (type, name, more) => {
    const r = rows.find((x) => x.name === name);
    send({ type, bundle: r.bundle, type_index: r.typeIndex, ...more });
  };
  const wait = (seconds) => { for (let i = 0; i < seconds * session.tickHz; i++) send({ now: session.ticks + 1, type: "tick" }); };
  const kill = (name) => {
    tell("squad_alive", name, { count: state.get(name).bodies });
    wait(1);
    tell("squad_tally", name, { tally: [state.get(name).bodies] });
    tell("squad_alive", name, { count: 0 });
    wait(5);
  };
  send({ type: "start" });
  send({ key: "0", type: "player_spawned" });
  return { kill, logs, send, state, tell, wait, said: (objective, what) => logs.some((l) => l.includes(`${objective}._player_objective`) && l.endsWith(`player objective ${what}`)) };
}

describe("missions of The Taken King and Rise of Iron (replay, assist off)", { skip }, () => {
  it("Paradox: the walls stand for the Taken fight only, and wait for the last of the party", async () => {
    const s = await play("mission_paradox", 2);
    const at = () => ["wall_object", "alt_wall_object"].map((n) => s.state.get(n)?.device?.position);
    s.wait(30);
    assert.deepEqual(at(), [0, 0], "somebody is still on the way");
    s.send({ type: "active_bundles", bundles: [0xf93d2241], passed: [0xf93d2241] });
    s.wait(2);
    assert.deepEqual(at(), [1, 1]);
    for (let round = 0; round < 30 && !s.said("destroy_taken_objective", "complete"); round++) {
      for (const [name, v] of [...s.state]) if (v.kind === "squad" && v.bodies > 0) { s.kill(name); s.state.set(name, { ...v, bodies: 0 }); }
      s.wait(12);
    }
    s.wait(2);
    assert.deepEqual(at(), [0, 0], "down with the last of them");
  });

  it("The Plaguelands: the shield's generators come while the bunker is still held, and only they end their step", async () => {
    const s = await play("mission_hound", 3);
    s.wait(25);
    s.tell("trigger", "phase_bunker_takedown.bunker_go_to_gun_obj._player_trigger");
    s.wait(40);
    const step = "bunker_destroy_generators_generic_obj";
    assert.ok(s.said(step, "active"), "with every enemy of the bunker standing");
    const lights = [1, 2].map((n) => `bunker_int_destruct_${n}.o_siva_tendril_cloud`);
    for (const l of lights) s.tell("object_alive", l, { alive: true });
    s.wait(3);
    s.tell("object_alive", lights[0], { alive: false });
    s.wait(5);
    assert.ok(!s.said(step, "complete"));
    s.tell("object_alive", lights[1], { alive: false });
    s.wait(20);
    assert.ok(s.said(step, "complete"));
  });

  it("The Plaguelands: the waypoint stands at a gun that is still up, and the three guns end their step", async () => {
    const s = await play("mission_hound", 4);
    s.wait(5);
    const guns = [1, 2, 3].map((n) => `turret_aagun_destruct_${n}.o_siva_tendril_cloud`);
    for (const g of guns) s.tell("object_alive", g, { alive: true });
    s.tell("trigger", "phase_trenches_infiltrate.trenches_go_to_exterior_obj._player_trigger");
    s.wait(5);
    const step = "trenches_destroy_aaguns_generic_obj";
    assert.ok(s.said(step, "active"));
    const points = () => s.logs.filter((l) => l.includes("turret_aagun_polip_")).map((l) => /polip_(\d)/.exec(l)[1]).join("");
    assert.equal(points(), "1");
    for (const [i, seen] of [[0, "12"], [2, "122"]]) {
      s.tell("object_alive", guns[i], { alive: false });
      s.wait(5);
      assert.equal(points(), seen);
    }
    assert.ok(!s.said(step, "complete"));
    s.tell("object_alive", guns[1], { alive: false });
    s.wait(150);
    assert.ok(s.said(step, "complete"));
  });
});
