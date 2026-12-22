// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// Cerberus Vae III's two consoles, replayed on the content export (D1_BUNDLES_DIR; skips without it) with no lab assist, on
// the script clock: the prompt is offered, a use starts what follows, and neither a console nor a squad blocks the strike.
// Offline: nothing here says a prompt shows or the strike works in game.
import assert from "node:assert/strict";
import { dirname, join, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";

const W = "mars_portal_2";
const FOLDER = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578", W);
const file = bundlesPathFor(W);

async function start(phaseIndex = 0, assist) {
  const bs = await loadBullshcript();
  const bundles = readBundlesFile(file);
  const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, FOLDER), bundles);
  const s = await ActivitySession.create({ activity: W, bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex, scripts, assist });
  const sent = [];
  const take = (out) => sent.push(...out);
  take(s.handle({ type: "start" }));
  take(s.handle({ key: "0", type: "player_spawned" }));
  const advance = (seconds) => { for (let i = 0; i < seconds * s.tickHz; i++) take(s.handle({ now: s.ticks + 1, type: "tick" })); };
  advance(1);
  const rows = bundles.bundles.flatMap((b) => b.rows.map((r) => ({ ...r, bundle: b.bundle })));
  const row = (name) => {
    const r = rows.find((x) => x.name === name);
    assert.ok(r, `row ${name}`);
    return r;
  };
  const changes = (name) => sent.filter((m) => m.type === "rows").flatMap((m) => m.changes)
    .filter((c) => c.item.bundle === row(name).bundle && c.item.typeIndex === row(name).typeIndex);
  const placed = (squad) => changes(squad).some((c) => c.kind === "squad");
  const tell = (type, name, more) => take(s.handle({ type, bundle: row(name).bundle, type_index: row(name).typeIndex, ...more }));
  const use = (name) => take(s.handle({ names: [row(`${name}._object`).importIdent], type: "interaction" }));
  // the placement's activity flag, on and then cleared, is what the scan prompt is offered with
  const flags = () => sent.filter((m) => m.type === "activity_flag").map((m) => m.active);
  const phases = () => sent.filter((m) => m.type === "phase").map((m) => m.name);
  return { advance, changes, flags, phases, placed, tell, use };
}

const DOOR = "o_mesa_gatehouse_door";
const FIRST = "sq_cave_entry_left_anchor";
const LAST = "sq_cave_exit_back_anchor";

describe("Cerberus Vae III's consoles", { skip: !file && `D1_BUNDLES_DIR is not set to the content export folder holding ${W}.json` }, () => {
  it("offers the mesa garage's console under the objective's identifier and holds the cave until it is used", async () => {
    const t = await start();
    t.advance(30);
    assert.ok(t.changes("pf_obj_mesa_garage_placement._object").length > 0, "the console is created");
    assert.ok(t.changes("pf_obj_mesa_garage_placement._object_filter").length > 0, "with its player filter");
    assert.deepEqual(t.flags(), [true]);
    assert.ok(!t.placed(FIRST));
    const before = t.changes(DOOR).length;
    t.use("pf_obj_mesa_garage_placement");
    t.advance(5);
    assert.deepEqual(t.flags(), [true, false], "the scan ends");
    assert.ok(t.changes(DOOR).length > before, "the door goes");
    assert.ok(t.placed(FIRST), "the cave starts");
  });

  it("starts by itself 45 s after the party is at the garage", async () => {
    const t = await start();
    t.advance(30);
    t.tell("player_monitor", "pm_strike2_mesa_garage", { count: 1 });
    t.advance(42);
    assert.ok(!t.placed(FIRST), "not just before");
    t.advance(6);
    assert.ok(t.placed(FIRST), "just after");
  });

  it("starts 60 s after the announce when the garage's monitor never reports", async () => {
    const t = await start();
    t.advance(57);
    assert.ok(!t.placed(FIRST), "not just before");
    t.advance(6);
    assert.ok(t.placed(FIRST), "just after");
  });

  it("never starts the next wave on a live fight", async () => {
    const t = await start();
    t.advance(30);
    t.use("pf_obj_mesa_garage_placement");
    t.advance(5);
    t.tell("squad_alive", FIRST, { count: 1 });
    t.advance(1800);
    assert.ok(!t.placed(LAST));
  });

  it("offers the outpost's console after its fight, and goes on with or without a use", async () => {
    for (const used of [true, false]) {
      const t = await start(2, { kinds: new Set(["squad"]), seconds: 5 });
      t.tell("trigger", "phase02_gatehouse_outer_outpost.pt_phalanx_objective");
      t.advance(3);
      assert.deepEqual(t.flags(), [], "not during the fight");
      t.advance(60); // the lab assist releases the three groups
      assert.deepEqual(t.flags().slice(0, 1), [true]);
      assert.ok(t.changes("pf_obj_gatehouse_outer_outpost_placement._object_filter").length > 0);
      if (used) t.use("pf_obj_gatehouse_outer_outpost_placement");
      t.advance(used ? 5 : 185);
      assert.deepEqual(t.flags(), [true, false]);
    }
  });
});
