// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// The First Firewall's console (sp_placement_console), replayed on the content export (D1_BUNDLES_DIR; skips without it) with no
// lab assist: coming near it brings the fight, no prompt asks for a Ghost, it runs by itself, and the Hive Knights come 5 s after
// their cloud. Neither a volume that is never reported nor a wipe stops the mission. Offline: nothing here is seen in game.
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
  let wiped = 0;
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
  // placed since the last wipe
  const placed = (name) => {
    const { bundle, typeId, typeIndex } = row(name);
    return sent.slice(wiped).some((m) => m.type === "rows" && m.changes.some((c) => c.kind === "squad" && c.state?.bodies > 0
      && c.item.bundle >>> 0 === bundle && c.item.typeId === typeId && c.item.typeIndex === typeIndex));
  };
  const cross = (name) => take(s.handle({ bundle: row(name).bundle, type: "trigger", type_index: row(name).typeIndex }));
  const t = {
    advance,
    cross,
    fight: () => sent.some((m) => m.type === "phase" && m.name === "phase_radium_boss"),
    // the console's prompt: its activity flag, which has its object's identifier, is up
    offered: () => sent.findLast((m) => m.type === "activity_flag" && m.hash === ident)?.active === true,
    placed,
    position,
    until,
    wipe: () => { wiped = sent.length; take(s.handle({ type: "hard_wipe" })); },
  };
  advance(20); // the first objective's line
  cross(ENTRANCE);
  advance(LINES);
  return t;
}

describe("The First Firewall's console", { skip: !file && `D1_BUNDLES_DIR is not set to the content export folder holding ${W}.json` }, () => {
  it("brings the fight as somebody comes near, and nobody is asked for a Ghost", async () => {
    const t = await inTheHall();
    t.advance(60);
    assert.ok(!t.fight(), "not before somebody is there");
    t.cross(TERMINAL);
    assert.ok(t.until(t.fight, LINES) !== undefined, "the fight comes");
    assert.ok(!t.offered(), "no prompt");
    assert.ok(t.until(() => t.position("sp_placement_console._object") === 1, LINES) !== undefined, "the console runs by itself");
    assert.equal(t.position("o_rasputin_controls"), 1);
    assert.ok(t.until(() => t.position("o_spawn0") === 1, 10) !== undefined, "the first cloud");
    assert.equal(t.position("o_core_lights"), 0.5);
    assert.deepEqual(["sq_minions_a0", "sq_minions_a2", "sq_minions_a3", "sq_minions_a7"].map(t.placed), [false, false, false, false], "the cloud is first");
    assert.ok(t.placed("sq_minions_a1"), "a Taken Knight needs none");
    t.advance(6);
    assert.deepEqual(["sq_minions_a0", "sq_minions_a2", "sq_minions_a3", "sq_minions_a7"].map(t.placed), [true, true, true, true]);
  });

  it("goes on by itself when its volume is never reported", async () => {
    const t = await inTheHall();
    const waited = t.until(t.fight, 300 + LINES);
    assert.ok(waited !== undefined && waited >= 300 - LINES - 1, `the fight comes, not before the limit (${waited} s)`);
  });

  it("waits for somebody near it again after a wipe on the way, with the doors still open", async () => {
    const t = await inTheHall();
    t.advance(100);
    t.wipe();
    t.advance(100);
    assert.ok(!t.fight(), "the time of before the wipe does not count");
    assert.deepEqual(DOORS.map(t.position), [1, 1, 1, 1], "nobody is shut out");
    t.cross(TERMINAL);
    assert.ok(t.until(t.fight, LINES) !== undefined, "the fight comes");
  });

  it("starts the fight again after a wipe in it", async () => {
    const t = await inTheHall();
    t.cross(TERMINAL);
    assert.ok(t.until(t.fight, LINES) !== undefined, "the fight comes");
    t.advance(30);
    t.wipe();
    assert.ok(t.until(() => t.placed("sq_minions_a0"), LINES) !== undefined, "the first wave");
    assert.equal(t.position("o_core_lights"), 0.5);
    assert.deepEqual(DOORS.map(t.position), [1, 1, 1, 1], "nobody is shut out");
  });
});
