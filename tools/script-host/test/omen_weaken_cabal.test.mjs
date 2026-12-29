// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
// Enemy of My Enemy (mission_omen), offline: "weaken the Cabal" counts the Cabal in the ship, not the Hive they fight.

import assert from "node:assert/strict";
import { dirname, join, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";

const SCRIPTS = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578");
const WORLD = "mission_omen";
const SHIP = 0x66bd8c9f;
const content = bundlesPathFor(WORLD, process.env);
const skip = !findBullshcript() ? "no built BullShcript checkout" : !content ? "no content export (set D1_BUNDLES_DIR)" : false;
if (skip) console.log(`# The Cabal ship skipped: ${skip}`);

describe("Enemy of My Enemy: weaken the Cabal (replay, assist off)", { skip }, () => {
  const open = async (phase) => {
    const bs = await loadBullshcript();
    const bundles = readBundlesFile(content);
    const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, join(SCRIPTS, WORLD)), bundles);
    const session = await ActivitySession.create({ activity: WORLD, bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex: phase, scripts });
    const rows = bundles.bundles.flatMap((b) => b.rows.map((r) => ({ ...r, bundle: b.bundle >>> 0 })));
    const ship = rows.filter((r) => r.bundle === SHIP);
    const bodies = new Map();
    const done = [];
    const logs = [];
    const take = (out) => {
      for (const m of out) {
        if (m.type === "activity_complete") done.push(m);
        if (m.type === "log") logs.push(m.text);
        for (const c of m.type === "rows" ? m.changes : []) {
          const row = c.kind === "squad" && c.item.bundle >>> 0 === SHIP && ship.find((r) => r.typeIndex === c.item.typeIndex);
          if (row) bodies.set(row.name, c.state.bodies ?? 0);
        }
      }
    };
    const tell = (type, r, more) => take(session.handle({ type, bundle: r.bundle, type_index: r.typeIndex, ...more }));
    const of = (name) => ship.find((r) => r.name === name);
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
    return { bodies, kill, logs, stand, tell: (type, n) => tell(type, of(n)), wait };
  };

  const said = (s, what) => s.logs.some((l) => l.includes("_pf_obj_weaken_cabal._player_objective") && l.endsWith(`player objective ${what}`));
  const cabal = ["sq_cabal_initial_center", "sq_cabal_initial_center_deep", "sq_cabal_initial_left", "sq_cabal_initial_right"];

  it("is done once the four Cabal squads of the ship are dead, with the Hive standing, and the next ones come", async () => {
    const s = await open(0);
    assert.ok(said(s, "active"), "the objective is up");
    const hive = [...s.bodies].filter(([n, count]) => count > 0 && n.startsWith("sq_hive_")).map(([n]) => n);
    assert.ok(hive.length >= 5, `the Hive has come: ${hive}`);
    for (const n of hive) s.stand(n);
    for (const n of cabal.slice(0, 3)) s.kill(n);
    s.wait(10);
    assert.ok(!said(s, "complete"), "not while one of the four stands");
    assert.ok(!s.bodies.get("sq_cabal_miniboss"));
    s.kill(cabal[3]);
    s.wait(10);
    assert.ok(said(s, "complete"), "done");
    assert.ok(s.bodies.get("sq_cabal_miniboss") > 0, "their leader has come");
  });

  it("killing the Hive alone does not end it", async () => {
    const s = await open(0);
    for (const n of cabal) s.stand(n);
    for (const [n, count] of [...s.bodies]) if (count > 0 && n.startsWith("sq_hive_")) s.kill(n);
    s.wait(10);
    assert.ok(!said(s, "complete"));
  });
});
