// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// Lost to Light's doors, replayed on the content export (D1_BUNDLES_DIR; skips without it): the client says that a lock was used, not
// which, so a relic already placed must not take the use of the next one.
import assert from "node:assert/strict";
import { dirname, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";

const W = "mission_deja";
const FOLDER = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578", W);
const file = bundlesPathFor(W);
for (const k of ["DEVICE_ROWS", "OBJECT_STATES", "CARRIERS"]) process.env[`D1_AH_SCRIPTS_${k}`] = "1"; // as in ps4/profiles/full-game.env

describe("Lost to Light's relics", { skip: !file && `D1_BUNDLES_DIR is not set to the content export folder holding ${W}.json` }, () => {
  const play = async () => {
    const bs = await loadBullshcript();
    const bundles = readBundlesFile(file);
    const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, FOLDER), bundles);
    const s = await ActivitySession.create({ activity: W, bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex: 5, scripts, assist: { kinds: new Set(["ready", "cinematic"]), seconds: 1 } });
    const rows = bundles.bundles.flatMap((b) => b.rows.map((r) => ({ ...r, bundle: b.bundle })));
    const row = (name) => rows.find((r) => r.name === name);
    const last = new Map();
    const take = (out) => { for (const c of out.filter((m) => m.type === "rows").flatMap((m) => m.changes)) if (c.kind === "device") last.set(`${c.item.bundle}:${c.item.typeId}:${c.item.typeIndex}`, c.state.position); };
    const advance = (seconds) => { for (let i = 0; i < seconds * s.tickHz; i++) take(s.handle({ now: s.ticks + 1, type: "tick" })); };
    const at = (name) => { const r = row(name); return last.get(`${r.bundle}:${r.typeId}:${r.typeIndex}`); };
    const tell = (type, name, more) => take(s.handle({ type, bundle: row(name).bundle, type_index: row(name).typeIndex, ...more }));
    take(s.handle({ type: "start" }));
    take(s.handle({ key: "0", type: "player_spawned" }));
    return { s, at, tell, take, advance, row };
  };
  it("each opens its own lock, one bearer after the other door", async () => {
    const { s, at, tell, take, advance } = await play();
    advance(40);
    const locks = ["first_door_locks[0]", "second_door_locks[0]", "second_door_locks[1]"];
    for (const lock of locks) tell("object_alive", `${lock}.key_object`, { alive: true });
    for (const lock of locks) {
      assert.equal(at(`${lock}.lock_device`), Math.fround(0.1), `${lock} is shut`);
      tell("object_held", `${lock}.key_object`, { held: true, key: "0" });
      advance(2);
      take(s.handle({ key: "0", names: [], type: "interaction" }));
      advance(4);
      assert.equal(at(`${lock}.lock_device`), 1, `${lock} is open`);
    }
    advance(5);
    assert.equal(at("second_door_device"), 1);
  });

  // The tester's run: one relic placed, then on through the steps. Each step arms the doors again, and that must not open one.
  it("no later door opens without its relics when the next steps begin", async () => {
    const { s, at, tell, take, advance, row } = await play();
    advance(40);
    tell("object_alive", "first_door_locks[0].key_object", { alive: true });
    tell("object_held", "first_door_locks[0].key_object", { held: true, key: "0" });
    advance(2);
    take(s.handle({ key: "0", names: [], type: "interaction" }));
    advance(10);
    assert.equal(at("first_door_device"), 1);
    take(s.handle({ type: "active_bundles", bundles: [row("third_door_device").bundle], passed: [] }));
    advance(120);
    assert.notEqual(at("second_door_device"), 1, "the second door");
    assert.notEqual(at("third_door_device"), 1, "the third door");
  });
});
