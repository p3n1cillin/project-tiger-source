// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
// The Nexus, later version (strike_lobster), offline: the dig site's door and the way to the boss open as in the earlier version
// (venus_portal_1), and also when an enemy never falls.

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";

const world = "strike_lobster";
const folder = fileURLToPath(new URL(`../../../ps4/scripts/56578/${world}/`, import.meta.url));
const skip = !findBullshcript() ? "no built BullShcript checkout" : bundlesPathFor(world) ? false : "no content export (set D1_BUNDLES_DIR)";
const DIG_SITE = 0xf9e63eee, RUINS = 0x0f9ce1f1;

const open = async (phaseIndex, bundle) => {
  const bs = await loadBullshcript();
  const bundles = readBundlesFile(bundlesPathFor(world));
  const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, folder), bundles);
  const s = await ActivitySession.create({ activity: world, bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex, scripts });
  assert.deepEqual(s.loaded().compile_errors, []);
  const rows = bundles.bundles.flatMap((b) => b.rows.map((r) => ({ ...r, bundle: b.bundle >>> 0 })));
  const objects = new Map();
  const up = new Map();
  const send = (msg) => {
    for (const m of s.handle(msg)) {
      for (const c of m.type === "rows" ? m.changes : []) {
        if (c.item.bundle >>> 0 !== bundle) continue;
        const row = rows.find((r) => r.bundle === bundle && r.typeIndex === c.item.typeIndex && r.typeId === (c.kind === "squad" ? 1 : 4));
        if (c.kind === "squad") up.set(row.name, c.state.bodies ?? 0);
        else if (c.kind === "object" && row) objects.set(row.name, c.state);
      }
    }
  };
  let now = 0;
  const wait = (seconds) => { for (let i = 0; i < seconds * s.tickHz; i++) send({ type: "tick", now: ++now }); };
  const report = (name, count) => send({ type: "squad_alive", bundle: bundle, type_index: rows.find((r) => r.bundle === bundle && r.name === name).typeIndex, count });
  const trigger = (name) => { const r = rows.find((x) => x.name === name && x.bundle === bundle || x.name.endsWith(`.${name}`)); send({ type: "trigger", bundle: r.bundle, type_index: r.typeIndex }); };
  const here = () => [...up].filter(([, n]) => n > 0).map(([n]) => n);
  const clear = () => { const l = here(); for (const n of l) report(n, up.get(n)); wait(2); for (const n of l) { report(n, 0); up.set(n, 0); } };
  const at = (name) => objects.get(name)?.device?.position;
  send({ type: "start" });
  send({ type: "player_spawned", key: "0" });
  wait(10);
  return { at, clear, here, objects, report, trigger, up, wait };
};

describe("The Nexus, later version", { skip }, () => {
  const digSite = async () => {
    const t = await open(2, DIG_SITE);
    t.trigger("pt_dig_site_suicide");
    t.trigger("pt_dig_site_hydra");
    t.wait(5);
    assert.ok(t.here().includes("sq_strike10"));
    assert.equal(t.at("strike_door_device"), 0, "shut");
    return t;
  };

  it("the dig site's door opens when its squads are down", async () => {
    const t = await digSite();
    t.clear();
    t.wait(10);
    assert.equal(t.at("strike_door_device"), 1);
  });

  it("the door also opens when one never falls", async () => {
    const t = await digSite();
    for (const n of t.here()) t.report(n, t.up.get(n));
    t.wait(60);
    assert.equal(t.at("strike_door_device"), 0);
    t.wait(560);
    assert.equal(t.at("strike_door_device"), 1);
  });

  const boss = async () => {
    const t = await open(3, RUINS);
    t.trigger("trigger_volume_ruins._player_trigger");
    t.wait(3);
    t.trigger("pt_ledge");
    t.wait(5);
    assert.equal(t.at("o_steps") ?? 0, 0);
    for (let i = 0; i < 12 && !t.here().includes("sq_boss"); i++) { t.clear(); t.wait(5); t.trigger("pt_kickoff"); t.wait(5); }
    assert.ok(t.here().includes("sq_boss"));
    return t;
  };
  const WAY = ["o_steps", "o_aperture", "o_rings"];

  it("the way to the boss opens once his guards are down", async () => {
    const t = await boss();
    for (const n of t.here()) t.report(n, t.up.get(n));
    t.wait(2);
    for (let i = 1; i <= 6; i++) t.report(`sq_boss_guard0${i}`, 0);
    t.wait(10);
    assert.deepEqual(WAY.map((n) => t.at(n) ?? 0), [0, 0, 0]);
    t.wait(15);
    assert.deepEqual(WAY.map(t.at), [1, 1, 1]);
    assert.ok(t.objects.get("o_titan_stim")?.present);
  });

  it("the way also opens when a guard never falls", async () => {
    const t = await boss();
    for (const n of t.here()) t.report(n, t.up.get(n));
    t.wait(320);
    assert.deepEqual(WAY.map(t.at), [1, 1, 1]);
  });
});
