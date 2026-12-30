// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
// Wolves' Gambit (quest_safari), offline: "Destroy the Oracles" counts the six Oracles, one after the other, and is done with the sixth,
// whoever is left of their guards; Variks speaks as they come. The lines on the way to the vault are started with the mission.
// It needs the content export (D1_BUNDLES_DIR) and says nothing about the game itself.

import assert from "node:assert/strict";
import { dirname, join, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";

const SCRIPTS = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578");
const WORLD = "quest_safari";
const PHASES = 0x38ad3280;
const BRIDGE = 0xf300fb1f;
const NOTES = ["fa", "re", "do", "mi", "ti", "so"]; // the order one recording of the original shows them in
const GUARDS = ["1_guard_a", "2_guard_a", "3_guard_a", "4_guard_a", "1_guard_b", "2_guard_b", "3_guard_b"].map((n) => `sq_or_${n}`);
const content = bundlesPathFor(WORLD, process.env);
const skip = !findBullshcript() ? "no built BullShcript checkout" : !content ? "no content export (set D1_BUNDLES_DIR)" : false;
if (skip) console.log(`# Wolves' Gambit's Oracles skipped: ${skip}`);

describe("Wolves' Gambit (replay, assist off)", { skip }, () => {
  const open = async (phaseIndex) => {
    const bs = await loadBullshcript();
    const bundles = readBundlesFile(content);
    const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, join(SCRIPTS, WORLD)), bundles);
    const session = await ActivitySession.create({ activity: WORLD, bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex, scripts });
    const rowsOf = (id) => bundles.bundles.find((b) => b.bundle >>> 0 === id).rows;
    const bodies = new Map();
    const objects = new Map();
    const logs = []; // [second, text]
    const phases = [];
    const take = (out) => {
      for (const m of out) {
        if (m.type === "log") logs.push([session.runtime.now, m.text]);
        if (m.type === "phase") phases.push(m.name);
        for (const c of m.type === "rows" ? m.changes : []) {
          const row = c.item.bundle >>> 0 === BRIDGE && rowsOf(BRIDGE).find((r) => r.typeIndex === c.item.typeIndex);
          if (row && c.kind === "squad") bodies.set(row.name, c.state.bodies ?? 0);
          if (row && c.kind === "object") objects.set(row.name, c.state.present === true);
        }
      }
    };
    const tell = (type, name, more, id = BRIDGE) => take(session.handle({ type, bundle: id, type_index: rowsOf(id).find((r) => r.name === name).typeIndex, ...more }));
    const wait = (seconds) => { for (let i = 0; i < seconds * session.tickHz; i++) take(session.handle({ now: session.ticks + 1, type: "tick" })); };
    take(session.handle({ type: "start" }));
    take(session.handle({ key: "0", type: "player_spawned" }));
    const at = (re) => logs.find(([, text]) => re.test(text))?.[0];
    return {
      at, bodies, logs, phases, tell, wait, bundles, session, take,
      up: () => NOTES.filter((n) => objects.get(`vex_security_${n}._destruct`)),
      done: () => at(/kill_captain_generic_objective\._player_objective t32#\d+ player objective complete/) !== undefined,
    };
  };
  // the party at the Oracles: both places of the bridge reached
  const atOracles = async () => {
    const s = await open(2);
    s.wait(3);
    for (const place of ["vault", "trough"]) {
      s.tell("trigger", `phase_raid_bridge.${place}_trigger_volume_objective._player_trigger`, {}, PHASES);
      s.wait(3);
    }
    s.destroy = (note) => {
      assert.deepEqual(s.up(), [note], "one Oracle at a time");
      s.tell("object_alive", `vex_security_${note}._destruct`, { alive: true });
      s.wait(1);
      s.tell("object_alive", `vex_security_${note}._destruct`, { alive: false });
    };
    s.kill = (names) => {
      for (const n of names) s.tell("squad_alive", n, { count: s.bodies.get(n) });
      s.wait(2);
      for (const n of names) s.tell("squad_alive", n, { count: 0 });
      s.wait(6);
    };
    s.wait(25); // the last guards are sent 18 s in
    return s;
  };

  it("the objective holds with every guard dead, until the sixth Oracle is destroyed", async () => {
    const s = await atOracles();
    for (const n of GUARDS) assert.ok(s.bodies.get(n) > 0, `${n} has come`);
    s.kill(GUARDS);
    s.wait(30);
    assert.ok(!s.done(), "no Oracle destroyed yet");
    for (const note of NOTES.slice(0, 5)) {
      s.destroy(note);
      s.wait(8);
    }
    assert.ok(!s.done(), "five of six");
    assert.deepEqual(s.up(), ["so"]);
    s.destroy("so");
    s.wait(8);
    assert.ok(s.done(), "six of six");
  });

  it("the guards left standing belong to the next objective", async () => {
    const s = await atOracles();
    for (const n of GUARDS) s.tell("squad_alive", n, { count: s.bodies.get(n) });
    for (const note of NOTES) {
      s.destroy(note);
      s.wait(8);
    }
    assert.ok(s.done(), "six of six, every guard standing");
    s.wait(20);
    for (const n of ["sq_spear_cap", "sq_cap_left", "sq_cap_right", "sq_intro_cap"]) {
      assert.ok(s.bodies.get(n) > 0, `${n} has come`);
      s.kill([n]);
      s.wait(6);
    }
    assert.ok(!s.phases.includes("phase_raid_bridge_end"), "the guards stand");
    s.kill(GUARDS);
    s.wait(30);
    assert.ok(s.phases.includes("phase_raid_bridge_end"), "all are dead");
    for (const n of ["headlands_exit", "warp_ruins_enter", "warp_ruins_exit", "raid_bridge_enter"]) {
      assert.ok(s.at(new RegExp(`${n}_dialog t5#\\d+ sequence stop`)) !== undefined, `${n} is taken back at the end`);
    }
    assert.equal(s.at(/landing_dialog t5#\d+ sequence stop/), undefined, "no stop of the landing line was recorded");
  });

  it("Variks announces the Oracles", async () => {
    const s = await atOracles();
    const plays = (name) => s.at(new RegExp(`${name} t5#\\d+ sequence play`));
    const gone = [];
    assert.ok(plays("oracle_1_dialog") !== undefined, "with the objective");
    s.wait(15); // the first line is over
    assert.equal(plays("oracle_2_dialog"), undefined, "no Oracle destroyed yet");
    for (const note of NOTES) {
      s.destroy(note);
      gone.push(s.session.runtime.now);
      s.wait(8);
    }
    // the host asks a wait once a second, and there are two of them: the Oracle's own and the line's
    const near = (name, from, after) => assert.ok(plays(name) >= from + after - 0.1 && plays(name) < from + after + 2.5, `${name} at ${plays(name)} s, an Oracle destroyed at ${from} s`);
    near("oracle_2_dialog", gone[0], 0);
    near("oracle_3_dialog", gone[1], 2.8);
    near("oracle_last_dialog", gone[4], 3.1);
  });

  it("the lines on the way to the vault are started at the start: the client holds each back until a player is in its volume", async () => {
    const s = await open(0);
    s.wait(5);
    for (const n of ["landing", "headlands_exit", "warp_ruins_enter", "warp_ruins_exit", "raid_bridge_enter"]) {
      assert.ok(s.at(new RegExp(`${n}_dialog t5#\\d+ sequence play`)) !== undefined, n);
      assert.equal(s.at(new RegExp(`${n}_dialog t5#\\d+ sequence stop`)), undefined, `${n} is not taken back on the way`);
    }
  });

  it("an Oracle nobody destroys stays", async () => {
    const s = await atOracles();
    s.tell("object_alive", "vex_security_fa._destruct", { alive: true });
    s.wait(120);
    assert.deepEqual(s.up(), ["fa"]);
  });
});
