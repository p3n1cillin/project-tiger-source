// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
// Paradox (mission_paradox), offline: "destroy the blighted mind" is up as the boss is there, while his waves still come, and he is behind his shield in his fourth place.

import assert from "node:assert/strict";
import { dirname, join, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";

const SCRIPTS = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578");
const WORLD = "mission_paradox";
const PIT = 0xf9440ab9;
const content = bundlesPathFor(WORLD, process.env);
const skip = !findBullshcript() ? "no built BullShcript checkout" : !content ? "no content export (set D1_BUNDLES_DIR)" : false;
if (skip) console.log(`# Paradox's boss skipped: ${skip}`);

describe("Paradox: the boss (replay, assist off)", { skip }, () => {
  const open = async (phase) => {
    const bs = await loadBullshcript();
    const bundles = readBundlesFile(content);
    const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, join(SCRIPTS, WORLD)), bundles);
    const session = await ActivitySession.create({ activity: WORLD, bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex: phase, scripts });
    const rows = bundles.bundles.flatMap((b) => b.rows.map((r) => ({ ...r, bundle: b.bundle >>> 0 })));
    const pit = rows.filter((r) => r.bundle === PIT);
    const bodies = new Map();
    const done = [];
    const logs = [];
    const lights = new Set();
    let shield = false;
    const take = (out) => {
      for (const m of out) {
        if (m.type === "activity_complete") done.push(m);
        if (m.type === "log") logs.push(m.text);
        for (const c of m.type === "rows" ? m.changes : []) {
          const row = c.kind === "squad" && c.item.bundle >>> 0 === PIT && pit.find((r) => r.typeIndex === c.item.typeIndex);
          if (row) bodies.set(row.name, c.state.bodies ?? 0);
          if (c.item.bundle >>> 0 !== PIT) continue;
          const name = pit.find((r) => r.typeIndex === c.item.typeIndex)?.name ?? "";
          if (/^shield_generator_objects/.test(name) && c.state.exists !== false) lights.add(name);
          if (name === "wave_4_shield_hop_on") shield = JSON.stringify(c.state);
        }
      }
    };
    const tell = (type, r, more) => take(session.handle({ type, bundle: r.bundle, type_index: r.typeIndex, ...more }));
    const of = (name) => pit.find((r) => r.name === name);
    const wait = (seconds) => { for (let i = 0; i < seconds * session.tickHz; i++) take(session.handle({ now: session.ticks + 1, type: "tick" })); };
    const stand = (n) => tell("squad_alive", of(n), { count: bodies.get(n) });
    const kill = (n) => {
      stand(n);
      wait(2);
      tell("squad_tally", of(n), { tally: [bodies.get(n)] });
      tell("squad_alive", of(n), { count: 0 });
      wait(6);
    };
    const up = (n) => (bodies.get(n) ?? 0) > 0;
    take(session.handle({ type: "start" }));
    take(session.handle({ key: "0", type: "player_spawned" }));
    wait(20);
    return { bodies, kill, lights, logs, shield: () => shield, stand, tell: (type, n, more) => tell(type, of(n), more), wait, wipe: () => take(session.handle({ type: "hard_wipe" })) };
  };

  const said = (s, what) => s.logs.some((l) => l.includes("kill_boss_objective._player_objective") && l.endsWith(`player objective ${what}`));

  it("the objective is up as the boss is there, with his first enemies standing, and done once he is dead", async () => {
    const s = await open(4);
    assert.ok(s.bodies.get("boss_squad") > 0, "the boss has come");
    assert.ok(!said(s, "active"), "not before he is reported");
    s.stand("boss_squad");
    for (const n of ["wave_1_forward_squads[0]", "wave_1_forward_squads[1]", "wave_1_rear_squads[0]", "wave_1_rear_squads[1]"]) s.stand(n);
    s.wait(8);
    assert.ok(said(s, "active"), "up while the first wave stands");
    const fallen = new Set();
    for (let round = 0; round < 12; round++) {
      for (const [n, count] of [...s.bodies]) if (count > 0 && /^wave_/.test(n) && !fallen.has(n)) { s.kill(n); fallen.add(n); }
      s.tell("trigger", "wave_4_chase_trigger");
      s.wait(20);
    }
    assert.ok([...fallen].some((n) => /^wave_4_/.test(n)), "all four waves have come");
    assert.ok(!said(s, "complete"), "not while the boss stands");
    s.kill("boss_squad");
    s.wait(20);
    assert.ok(said(s, "complete"), "done");
  });

  it("he alone ends it, and what is left of his waves comes no more", async () => {
    const s = await open(4);
    s.stand("boss_squad");
    s.stand("wave_1_forward_squads[0]");
    s.wait(8);
    s.kill("boss_squad");
    s.wait(20);
    assert.ok(said(s, "complete"));
    for (const n of ["wave_1_forward_squads[0]", "wave_1_forward_squads[1]", "wave_1_rear_squads[0]", "wave_1_rear_squads[1]"]) s.kill(n);
    s.wait(20);
    assert.ok(!(s.bodies.get("wave_2_forward_assault_squad") > 0), "no second wave");
  });

  it("hurt three times he is behind his shield, until his four lights are out", async () => {
    const s = await open(4);
    s.stand("boss_squad");
    s.wait(8);
    for (const fraction of [0.7, 0.45]) { s.tell("actor_health", "boss_squad__boss", { fraction }); s.wait(8); }
    assert.equal(s.lights.size, 0, "no lights in his second and third place");
    const before = s.shield();
    s.tell("actor_health", "boss_squad__boss", { fraction: 0.2 });
    s.wait(8);
    assert.equal(s.lights.size, 4);
    const up = s.shield();
    assert.notEqual(up, before, "the shield is up");
    for (const n of s.lights) s.tell("object_alive", n, { alive: true });
    s.wait(4);
    for (const n of [...s.lights].slice(0, 3)) s.tell("object_alive", n, { alive: false });
    s.wait(25);
    assert.equal(s.shield(), up, "one light is left");
    s.tell("object_alive", [...s.lights][3], { alive: false });
    s.wait(4);
    assert.notEqual(s.shield(), up, "the shield is gone");
  });

  it("a boss nobody reports does not hold the objective back", async () => {
    const s = await open(4);
    s.wait(20);
    assert.ok(said(s, "active"));
  });

  it("a wipe while the objective is up brings the waves back, and the fight can still be won", async () => {
    for (const early of [true, false]) {
      const s = await open(4);
      s.stand("boss_squad");
      s.wait(8);
      assert.ok(said(s, "active"));
      const clear = () => {
        for (const [n, count] of [...s.bodies]) if (count > 0 && /^wave_/.test(n)) s.kill(n);
        s.tell("trigger", "wave_4_chase_trigger");
        s.wait(20);
      };
      if (!early) clear();
      const second = () => (s.bodies.get("wave_2_forward_assault_squad") ?? 0) > 0;
      assert.equal(second(), !early);
      s.wipe();
      s.wait(5);
      assert.ok(s.bodies.get("wave_1_forward_squads[0]") > 0, "the first wave is there");
      assert.ok(!second(), "and not the second");
      s.stand("boss_squad");
      for (let round = 0; round < 12; round++) clear();
      assert.ok(!said(s, "complete"), "not while the boss stands");
      s.kill("boss_squad");
      s.wait(20);
      assert.ok(said(s, "complete"), `won after a wipe (${early ? "first" : "second"} wave)`);
    }
  });
});
