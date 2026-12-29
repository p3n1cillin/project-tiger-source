// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
// Fallen S.A.B.E.R. (strike_reliquary), offline: S.A.B.E.R.-2 calls its own kind of Shanks in for each third of its health, none of
// them stands in the hallway before it, and its death ends the strike with them standing.

import assert from "node:assert/strict";
import { dirname, join, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";

const SCRIPTS = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578");
const WORLD = "strike_reliquary";
const CRYPT = 0xd420fc29;
const content = bundlesPathFor(WORLD, process.env);
const skip = !findBullshcript() ? "no built BullShcript checkout" : !content ? "no content export (set D1_BUNDLES_DIR)" : false;
if (skip) console.log(`# S.A.B.E.R.'s boss skipped: ${skip}`);

describe("Fallen S.A.B.E.R.: the hallway and the boss (replay, assist off)", { skip }, () => {
  const open = async (phase) => {
    const bs = await loadBullshcript();
    const bundles = readBundlesFile(content);
    const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, join(SCRIPTS, WORLD)), bundles);
    const session = await ActivitySession.create({ activity: WORLD, bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex: phase, scripts });
    const rows = bundles.bundles.flatMap((b) => b.rows.map((r) => ({ ...r, bundle: b.bundle >>> 0 })));
    const crypt = rows.filter((r) => r.bundle === CRYPT);
    const bodies = new Map();
    const done = [];
    const take = (out) => {
      for (const m of out) {
        if (m.type === "activity_complete") done.push(m);
        for (const c of m.type === "rows" ? m.changes : []) {
          const row = c.kind === "squad" && c.item.bundle >>> 0 === CRYPT && crypt.find((r) => r.typeIndex === c.item.typeIndex);
          if (row) bodies.set(row.name, c.state.bodies ?? 0);
        }
      }
    };
    const tell = (type, r, more) => take(session.handle({ type, bundle: r.bundle, type_index: r.typeIndex, ...more }));
    const of = (name) => crypt.find((r) => r.name === name);
    const wait = (seconds) => { for (let i = 0; i < seconds * session.tickHz; i++) take(session.handle({ now: session.ticks + 1, type: "tick" })); };
    const stand = (n) => tell("squad_alive", of(n), { count: bodies.get(n) });
    const kill = (n) => {
      stand(n);
      wait(2);
      tell("squad_tally", of(n), { tally: [bodies.get(n)] });
      tell("squad_alive", of(n), { count: 0 });
      wait(6);
    };
    const health = (fraction) => { tell("actor_health", of("test_squad_anchor__ultra"), { fraction }); wait(3); };
    const up = (n) => (bodies.get(n) ?? 0) > 0;
    const come = () => [...bodies].filter(([, n]) => n > 0).map(([name]) => name);
    // how many squads of one stage have come
    const stage = (n) => come().filter((name) => name.startsWith(`sq_stage${n}_`)).length;
    take(session.handle({ type: "start" }));
    take(session.handle({ key: "0", type: "player_spawned" }));
    wait(20);
    return { come, done, health, kill, stage, stand, up, wait };
  };

  it("the hallway before the boss holds its own Fallen, and no Shank of the boss", async () => {
    const { stage, up } = await open(4);
    for (const n of ["sq_fallen_variable", "sq_fallen_variable_1", "sq_fallen_variable_2", "sq_fallen_variable_2a"]) assert.ok(up(n), `${n} has come`);
    for (const n of [1, 2, 3]) assert.equal(stage(n), 0, `stage ${n}`);
  });

  const boss = async () => {
    const s = await open(5);
    for (const n of ["sq_intro_servitor_1", "sq_intro_servitor_2"]) s.kill(n);
    s.wait(10);
    assert.ok(s.up("test_squad_anchor"), "the boss comes once the Servitors are down");
    s.stand("test_squad_anchor");
    return s;
  };

  it("each third of its health calls its own Shanks, and its death ends the strike with them standing", async () => {
    const { come, done, health, kill, stage, stand, wait } = await boss();
    health(1);
    wait(50);
    assert.deepEqual([stage(1) > 0, stage(2), stage(3)], [true, 0, 0], "stage 1 comes in calls");
    wait(120);
    assert.deepEqual([stage(2), stage(3)], [0, 0], "time alone does not bring the next stage");
    const first = stage(1);
    health(0.6);
    assert.deepEqual([stage(1), stage(2) > 0, stage(3)], [first, true, 0], "stage 2 as it starts");
    const second = stage(2);
    wait(35);
    assert.ok(stage(2) > second, "and a call again");
    health(0.3);
    assert.ok(stage(3) > 0, "stage 3 as it starts");
    for (const n of come()) if (n.startsWith("sq_stage")) stand(n);
    kill("test_squad_anchor");
    wait(30);
    assert.equal(done.length, 1, "the strike is complete");
  });

  it("a boss that dies at once calls nobody more", async () => {
    const { done, kill, stage, wait } = await boss();
    kill("test_squad_anchor");
    wait(60);
    assert.deepEqual([stage(1), stage(2), stage(3)], [0, 0, 0]);
    assert.equal(done.length, 1, "the strike is complete");
  });
});
