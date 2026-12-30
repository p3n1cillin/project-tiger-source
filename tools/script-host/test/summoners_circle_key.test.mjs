// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// Summoner's Circle's key, replayed on the content export (D1_BUNDLES_DIR; skips without it): its two objectives wait for a bearer, a lost
// key comes back, and a client that never reports the key does not hold the mission. Offline: nothing here says how it plays in game.
import assert from "node:assert/strict";
import { dirname, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";

const W = "mission_destroyer";
const FOLDER = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578", W);
const file = bundlesPathFor(W);
const skip = !findBullshcript() ? "no built BullShcript checkout (set D1_BULLSHCRIPT_DIR)" : !file && `D1_BUNDLES_DIR is not set to the content export folder holding ${W}.json`;
for (const k of ["DEVICE_ROWS", "OBJECT_STATES", "CARRIERS"]) process.env[`D1_AH_SCRIPTS_${k}`] = "1"; // as in ps4/profiles/full-game.env

const LIMIT = 300; // ours, as in the script
const LINES = 32; // an objective's two lines may hold it 15 s each
const KEY = "specops_carry_hive.carry_object";
const START = "specops_carry_hive.o_receptacle_start";
const END = "specops_carry_hive.o_receptacle_end";

// The phase of the key, up to get_key: the party has reached the carry volume.
async function atTheKey() {
  const bs = await loadBullshcript();
  const bundles = readBundlesFile(file);
  const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, FOLDER), bundles);
  const s = await ActivitySession.create({ activity: W, bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex: 2, scripts, assist: { kinds: new Set(["ready", "cinematic"]), seconds: 1 } });
  const rows = bundles.bundles.flatMap((b) => b.rows.map((r) => ({ ...r, bundle: b.bundle })));
  const row = (name) => rows.find((r) => r.name === name) ?? assert.fail(`a row ${name}`);
  const id = (r) => `${r.bundle >>> 0}:${r.typeId}:${r.typeIndex}`;
  const seen = new Map();
  const take = (out) => {
    for (const c of out.filter((m) => m.type === "rows").flatMap((m) => m.changes)) {
      const k = id(c.item);
      if (!seen.has(k)) seen.set(k, []);
      seen.get(k).push(structuredClone(c.state));
    }
  };
  const w = {
    advance: (seconds) => { for (let i = 0; i < seconds * s.tickHz; i++) take(s.handle({ now: s.ticks + 1, type: "tick" })); },
    states: (name) => seen.get(id(row(name))) ?? [],
    tell: (type, name, more) => take(s.handle({ type, bundle: row(name).bundle, type_index: row(name).typeIndex, ...more })),
    use: () => take(s.handle({ key: "0", names: [], type: "interaction" })),
  };
  take(s.handle({ type: "start" }));
  take(s.handle({ key: "0", type: "player_spawned" }));
  w.advance(40);
  w.tell("trigger", rows.find((r) => /^contain_block_phase\.goto_carry\..*trigger/.test(r.name)).name);
  w.advance(LINES);
  return w;
}

const ACTIVE = 2;
const DONE = 3;
const objective = (w, name) => w.states(`contain_block_phase.${name}._player_objective`).map((c) => c.state);
const position = (w, name) => w.states(name).findLast((c) => c.device)?.device.position;
const active = (w, name) => objective(w, name).includes(ACTIVE) && !objective(w, name).includes(DONE);
const done = (w, name) => objective(w, name).includes(DONE);

describe("Summoner's Circle's key", { skip }, () => {
  it("is taken and placed by a player, not by the clock", async () => {
    const w = await atTheKey();
    assert.ok(w.states(KEY).some((c) => c.present), "the key is laid out");
    assert.equal(position(w, START), 0.5);
    w.tell("object_alive", KEY, { alive: true });
    w.advance(60);
    w.use(); // nobody carries it
    w.advance(60);
    assert.ok(active(w, "get_key"), "nobody has the key");

    w.tell("object_held", KEY, { held: true, key: "0" });
    w.advance(LINES);
    assert.ok(done(w, "get_key"), "somebody took it");
    assert.equal(position(w, START), Math.fround(0.1));
    w.advance(60);
    assert.ok(active(w, "place_key"), "it is still carried");
    assert.equal(position(w, END), 0);

    w.use();
    w.advance(2);
    assert.ok(done(w, "place_key"), "its bearer placed it");
    assert.equal(position(w, END), 1);
  });

  it("comes back when it is lost", async () => {
    const w = await atTheKey();
    w.tell("object_alive", KEY, { alive: true });
    w.tell("object_held", KEY, { held: true, key: "0" });
    w.advance(LINES);
    const before = Math.max(...w.states(KEY).map((c) => c.incarnation));
    w.tell("object_held", KEY, { held: false, key: "0" });
    w.tell("object_alive", KEY, { alive: false });
    w.advance(5);
    const last = w.states(KEY).at(-1);
    assert.ok(last.present && last.incarnation > before, "laid out again");
    assert.equal(position(w, START), 0.5);
    assert.ok(active(w, "place_key"), "a lost key is not a placed one");

    w.tell("object_alive", KEY, { alive: true });
    w.tell("object_held", KEY, { held: true, key: "0" });
    w.advance(2);
    w.use();
    w.advance(2);
    assert.ok(done(w, "place_key"), "the second one is placed");
  });

  it("does not hold the mission when the client never reports it", async () => {
    const w = await atTheKey();
    w.advance(LIMIT - LINES);
    assert.ok(active(w, "get_key"), "not before the limit");
    w.advance(2 * LINES);
    assert.ok(done(w, "get_key"), "the limit ends the first wait");
    assert.ok(active(w, "place_key"));
    w.advance(LIMIT);
    assert.ok(done(w, "place_key"), "and the second");
  });
});
