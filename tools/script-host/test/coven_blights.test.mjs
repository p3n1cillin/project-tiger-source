// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
// Blighted Coven (quest_peekaboo), offline: the four blights are in the world and each counts once it is destroyed or its defenders are
// dead, and the last fight ends with its three wizards.

import assert from "node:assert/strict";
import { dirname, join, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";

const SCRIPTS = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578");
const WORLD = "quest_peekaboo";
const PHASES = 0x2f95385a;
const OUTSIDE = 0xfeb5625c;
const DARK = 0x95839a41;
const content = bundlesPathFor(WORLD, process.env);
const skip = !findBullshcript() ? "no built BullShcript checkout" : !content ? "no content export (set D1_BUNDLES_DIR)" : false;
if (skip) console.log(`# Blighted Coven's blights skipped: ${skip}`);

const BLIGHTS = ["a", "b", "c", "d"];
const defenders = (x) => [...["anchor", "reinforcement", "turret"], ...(x === "d" ? ["shadow"] : [])].map((n) => `polyp_${x}_${n}_squad`);
const three = (name) => [0, 1, 2].map((i) => `${name}[${i}]`);

describe("Blighted Coven: its blights and its wizards (replay, assist off)", { skip }, () => {
  const open = async (phaseIndex, bundle) => {
    const bs = await loadBullshcript();
    const bundles = readBundlesFile(content);
    const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, join(SCRIPTS, WORLD)), bundles);
    const session = await ActivitySession.create({ activity: WORLD, bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex, scripts });
    const rowsOf = (id) => bundles.bundles.find((b) => b.bundle >>> 0 === id).rows;
    const bodies = new Map();
    const objects = new Map();
    const phases = [];
    const done = [];
    const take = (out) => {
      for (const m of out) {
        if (m.type === "activity_complete") done.push(m);
        if (m.type === "phase") phases.push(m.name);
        if (m.type !== "rows") continue;
        for (const c of m.changes) {
          const row = c.item.bundle >>> 0 === bundle && rowsOf(bundle).find((r) => r.typeIndex === c.item.typeIndex);
          if (row && c.kind === "squad") bodies.set(row.name, c.state.bodies ?? 0);
          if (row && c.kind === "object") objects.set(row.name, c.state.present === true);
        }
      }
    };
    const tell = (type, name, more, id = bundle) => take(session.handle({ type, bundle: id, type_index: rowsOf(id).find((r) => r.name === name).typeIndex, ...more }));
    const wait = (seconds) => { for (let i = 0; i < seconds * session.tickHz; i++) take(session.handle({ now: session.ticks + 1, type: "tick" })); };
    const kill = (names) => {
      for (const n of names) tell("squad_alive", n, { count: bodies.get(n) });
      wait(2);
      for (const n of names) {
        tell("squad_tally", n, { tally: [bodies.get(n)] });
        tell("squad_alive", n, { count: 0 });
      }
      wait(6);
    };
    take(session.handle({ type: "start" }));
    take(session.handle({ key: "0", type: "player_spawned" }));
    return { bodies, done, kill, objects, phases, tell, wait };
  };
  const outside = async () => {
    const s = await open(0, OUTSIDE);
    s.wait(20);
    for (const x of BLIGHTS) {
      for (const o of ["o_blight", "o_polyp"]) assert.ok(s.objects.get(`polyp_${x}.${o}`), `blight ${x}'s ${o} is in the world`);
      for (const n of defenders(x)) assert.ok(s.bodies.get(n) > 0, `${n} has come`);
      s.tell("object_alive", `polyp_${x}.o_polyp`, { alive: true });
    }
    s.inside = () => s.phases.includes("interior_phase");
    s.destroy = (x) => { s.tell("object_alive", `polyp_${x}.o_polyp`, { alive: false }); s.wait(5); };
    return s;
  };

  it("the step goes on once the fourth blight is destroyed, with every defender standing", async () => {
    const s = await outside();
    for (const x of BLIGHTS) for (const n of defenders(x)) s.tell("squad_alive", n, { count: s.bodies.get(n) });
    for (const x of ["a", "b", "c"]) s.destroy(x);
    s.wait(30);
    assert.ok(!s.inside(), "three of four");
    s.destroy("d");
    s.wait(30);
    assert.ok(s.inside(), "four of four");
  });

  it("a blight never reported destroyed goes with its own defenders", async () => {
    const s = await outside();
    for (const x of ["a", "b", "c"]) s.destroy(x);
    s.kill(defenders("d"));
    s.wait(30);
    assert.ok(s.inside(), "the tunnels");
    assert.equal(s.objects.get("polyp_d.o_blight"), false, "and is taken away");
  });

  it("the wizards' deaths end the mission, with the shadows standing", async () => {
    const s = await open(2, DARK);
    s.wait(20);
    s.tell("trigger", "blackout_phase.quarantine_trigger", {}, PHASES);
    s.wait(5);
    const shadows = three("blackout_shadow_squads");
    const wizards = three("blackout_wizard_squads");
    for (const n of [...shadows, ...wizards]) assert.ok(s.bodies.get(n) > 0, `${n} has come`);
    for (const n of shadows) s.tell("squad_alive", n, { count: s.bodies.get(n) });
    s.kill(wizards.slice(0, 2));
    s.wait(30);
    assert.equal(s.done.length, 0, "two of three");
    s.kill(wizards.slice(2));
    s.wait(30);
    assert.equal(s.done.length, 1, "the mission is complete");
  });
});
