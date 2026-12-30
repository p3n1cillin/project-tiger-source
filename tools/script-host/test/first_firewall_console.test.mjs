// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// The First Firewall's console (sp_placement_console), replayed on the content export (D1_BUNDLES_DIR; skips without it) with no
// lab assist: its use brings the fight, and neither a volume that is never reported, a console nobody uses nor a wipe stops the
// mission. Offline: nothing here says a prompt shows in game.
import assert from "node:assert/strict";
import { dirname, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";

const W = "quest_radium";
const FOLDER = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578", W);
const ENTRANCE = "phase_radium_main.sp_objective_goto._player_trigger";
const TERMINAL = "phase_radium_intro.sp_objective_goto_terminal._player_trigger";
const LINES = 45; // the longest the objectives' lines may hold a phase (15 s each, *_goto_nav.esu), with a margin
const DOORS = ["o_door", "o_door_minions01", "o_door_minions02", "o_door_core"];
const file = bundlesPathFor(W);

// A party that has just come through the bunker's entrance.
async function inTheHall() {
  const bs = await loadBullshcript();
  const bundles = readBundlesFile(file);
  const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, FOLDER), bundles);
  const s = await ActivitySession.create({ activity: W, bs, bundles, scripts, phaseIndex: 0, emit: () => undefined, incidents: IncidentTable.load() });
  const rows = bundles.bundles.flatMap((b) => b.rows.map((r) => ({ ...r, bundle: b.bundle >>> 0 })));
  const row = (name) => rows.find((r) => r.name === name) ?? assert.fail(`row ${name}`);
  const ident = row("sp_placement_console._object").importIdent >>> 0;
  const sent = [];
  const take = (out) => sent.push(...out);
  take(s.handle({ type: "start" }));
  take(s.handle({ key: "0", type: "player_spawned" }));
  let tick = 0;
  const advance = (seconds) => { for (let i = 0; i < seconds * s.tickHz; i++) take(s.handle({ now: ++tick, type: "tick" })); };
  // seconds until something holds, looked for every second; undefined if it does not within `most`
  const until = (test, most) => {
    for (let i = 0; i <= most; i++) {
      if (test()) return i;
      advance(1);
    }
    return undefined;
  };
  const position = (name) => {
    const { bundle, typeId, typeIndex } = row(name);
    return sent.filter((m) => m.type === "rows").flatMap((m) => m.changes)
      .filter((c) => c.item.bundle >>> 0 === bundle && c.item.typeId === typeId && c.item.typeIndex === typeIndex)
      .map((c) => (c.kind === "device" ? c.state.position : c.state.device?.position)).findLast((p) => p !== undefined);
  };
  const cross = (name) => take(s.handle({ bundle: row(name).bundle, type: "trigger", type_index: row(name).typeIndex }));
  const t = {
    advance,
    cross,
    fight: () => sent.some((m) => m.type === "phase" && m.name === "phase_radium_boss"),
    // the console's prompt: its activity flag, which has its object's identifier, is up
    offered: () => sent.findLast((m) => m.type === "activity_flag" && m.hash === ident)?.active === true,
    position,
    until,
    use: () => take(s.handle({ names: [ident], type: "interaction" })),
    wipe: () => take(s.handle({ type: "hard_wipe" })),
  };
  advance(20); // the first objective's line
  cross(ENTRANCE);
  assert.ok(until(t.offered, LINES) !== undefined, "the console is offered");
  return t;
}

describe("The First Firewall's console", { skip: !file && `D1_BUNDLES_DIR is not set to the content export folder holding ${W}.json` }, () => {
  for (const reported of [true, false]) {
    it(`brings the fight once it is used, its volume ${reported ? "" : "never "}reported`, async () => {
      const t = await inTheHall();
      if (reported) t.cross(TERMINAL);
      t.advance(60);
      assert.ok(!t.fight(), "the fight waits for the console");
      t.use();
      assert.ok(t.until(t.fight, LINES) !== undefined, "the fight comes");
      assert.ok(!t.offered(), "the prompt ends");
      t.advance(1);
      assert.equal(t.position("o_core_lights"), 0.5);
    });
  }

  // [is the volume reported, the limits that hold]
  for (const [reported, limit] of [[true, 180], [false, 480]]) {
    it(`goes on by itself after ${limit} s, its volume ${reported ? "" : "never "}reported`, async () => {
      const t = await inTheHall();
      if (reported) t.cross(TERMINAL);
      const waited = t.until(t.fight, limit + LINES);
      assert.ok(waited !== undefined, "the fight comes");
      assert.ok(waited >= limit - 1, `not before the limit (${waited} s)`);
      assert.ok(!t.offered(), "the prompt ends");
    });
  }

  it("is offered again after a wipe on the way, with the doors still open", async () => {
    const t = await inTheHall();
    t.cross(TERMINAL);
    t.advance(100);
    t.wipe();
    t.advance(LINES);
    assert.ok(t.offered(), "offered again");
    assert.deepEqual(DOORS.map(t.position), [1, 1, 1, 1], "nobody is shut out");
    t.advance(100);
    assert.ok(!t.fight(), "the volume and the time of before the wipe do not count");
    t.use();
    assert.ok(t.until(t.fight, LINES) !== undefined, "the fight comes");
  });

  it("is not asked for again after a wipe in the fight", async () => {
    const t = await inTheHall();
    t.use();
    assert.ok(t.until(t.fight, LINES) !== undefined, "the fight comes");
    t.advance(30);
    t.wipe();
    t.advance(LINES);
    assert.ok(!t.offered(), "no prompt");
    assert.equal(t.position("o_core_lights"), 0.5);
    assert.deepEqual(DOORS.map(t.position), [1, 1, 1, 1], "nobody is shut out");
  });
});
