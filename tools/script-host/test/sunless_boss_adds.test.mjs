// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
// The Sunless Cell (strike_pandora), offline: the last Hive groups come while the boss fights, and his death ends the strike.

import assert from "node:assert/strict";
import { dirname, join, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";

const SCRIPTS = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578");
const WORLD = "strike_pandora";
const CELL = 0xc6b5b997;
const content = bundlesPathFor(WORLD, process.env);
const skip = !findBullshcript() ? "no built BullShcript checkout" : !content ? "no content export (set D1_BUNDLES_DIR)" : false;
if (skip) console.log(`# The Sunless Cell's boss skipped: ${skip}`);

describe("The Sunless Cell: the boss and his adds (replay, assist off)", { skip }, () => {
  const open = async () => {
    const bs = await loadBullshcript();
    const bundles = readBundlesFile(content);
    const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, join(SCRIPTS, WORLD)), bundles);
    const session = await ActivitySession.create({ activity: WORLD, bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex: 6, scripts });
    const rows = bundles.bundles.flatMap((b) => b.rows.map((r) => ({ ...r, bundle: b.bundle >>> 0 })));
    const cell = rows.filter((r) => r.bundle === CELL);
    const bodies = new Map();
    const done = [];
    const take = (out) => {
      for (const m of out) {
        if (m.type === "activity_complete") done.push(m);
        for (const c of m.type === "rows" ? m.changes : []) {
          const row = c.kind === "squad" && c.item.bundle >>> 0 === CELL && cell.find((r) => r.typeIndex === c.item.typeIndex);
          if (row) bodies.set(row.name, c.state.bodies ?? 0);
        }
      }
    };
    const tell = (type, r, more) => take(session.handle({ type, bundle: r.bundle, type_index: r.typeIndex, ...more }));
    const of = (name) => cell.find((r) => r.name === name);
    const wait = (seconds) => { for (let i = 0; i < seconds * session.tickHz; i++) take(session.handle({ now: session.ticks + 1, type: "tick" })); };
    const stand = (n) => tell("squad_alive", of(n), { count: bodies.get(n) });
    const kill = (n) => {
      stand(n);
      wait(2);
      tell("squad_tally", of(n), { tally: [bodies.get(n)] });
      tell("squad_alive", of(n), { count: 0 });
      wait(6);
    };
    const health = (fraction) => { tell("actor_health", of("sq_boss__boss"), { fraction }); wait(3); };
    const up = (n) => (bodies.get(n) ?? 0) > 0;
    take(session.handle({ type: "start" }));
    take(session.handle({ key: "0", type: "player_spawned" }));
    wait(20);
    tell("trigger", rows.find((r) => r.name.endsWith("pt_descended_into_pit01")), {});
    wait(20);
    for (const n of ["sq_adds1", "sq_inconcievable", "sq_adds2"]) assert.ok(up(n), `${n} has come`);
    for (const n of ["sq_adds1", "sq_inconcievable", "sq_adds2"]) kill(n);
    wait(10);
    for (const n of ["sq_boss", "sq_adds3", "sq_adds4"]) { assert.ok(up(n), `${n} has come`); stand(n); }
    wait(3);
    return { done, health, kill, stand, up, wait };
  };

  it("one group at two thirds of his health, one at a third, and his death ends the strike with them standing", async () => {
    const { done, health, kill, stand, up, wait } = await open();
    health(0.9);
    assert.ok(!up("sq_adds5") && !up("sq_adds6"), "neither at 0.9");
    health(0.6);
    assert.ok(up("sq_adds5") && !up("sq_adds6"), "the first at 0.6");
    health(0.3);
    assert.ok(up("sq_adds6"), "the second at 0.3");
    for (const n of ["sq_adds5", "sq_adds6"]) stand(n);
    kill("sq_boss");
    wait(30);
    assert.equal(done.length, 1, "the strike is complete");
  });

  it("a boss killed before the first step brings nobody more", async () => {
    const { done, kill, up, wait } = await open();
    kill("sq_boss");
    wait(30);
    assert.ok(!up("sq_adds5") && !up("sq_adds6"));
    assert.equal(done.length, 1, "the strike is complete");
  });
});
