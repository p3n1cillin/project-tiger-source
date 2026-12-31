// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// The Iron Tomb's axe, replayed on the content export (D1_BUNDLES_DIR; skips without it): the step ended 10 s after it began, whatever
// the players did, and the axes were not made as something that can be carried, so the client never said who has one.
import assert from "node:assert/strict";
import { dirname, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";

const W = "mission_mutt";
const FOLDER = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578", W);
const file = bundlesPathFor(W);
const skip = !findBullshcript() ? "no built BullShcript checkout (set D1_BULLSHCRIPT_DIR)" : !file && `D1_BUNDLES_DIR is not set to the content export folder holding ${W}.json`;
for (const k of ["DEVICE_ROWS", "OBJECT_STATES", "CARRIERS"]) process.env[`D1_AH_SCRIPTS_${k}`] = "1"; // as in ps4/profiles/full-game.env

const LIMIT = 180; // ours, as in the script
const LINES = 32; // an objective's two lines may hold it 15 s each
const AXES = ["axe_artifact_object", "axe_artifact2_object", "axe_artifact3_object", "axe_artifact4_object"];
const PHASE = "mission_mutt_tomb_boss_phase";

// The boss phase, up to the axes: the replicator has been scanned.
async function atTheAxes() {
  const bs = await loadBullshcript();
  const bundles = readBundlesFile(file);
  const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, FOLDER), bundles);
  const s = await ActivitySession.create({ activity: W, bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex: 6, scripts, assist: { kinds: new Set(["ready"]), seconds: 1 } });
  assert.deepEqual(s.loaded().compile_errors, []);
  const rows = bundles.bundles.flatMap((b) => b.rows.map((r) => ({ ...r, bundle: b.bundle })));
  const row = (name) => rows.find((r) => r.name === name) ?? assert.fail(`a row ${name}`);
  const id = (r) => `${r.bundle >>> 0}:${r.typeId}:${r.typeIndex}`;
  const seen = new Map();
  const take = (out) => {
    for (const c of out.filter((m) => m.type === "rows").flatMap((m) => m.changes)) seen.set(id(c.item), [...(seen.get(id(c.item)) ?? []), structuredClone(c.state)]);
  };
  const w = {
    advance: (seconds) => { for (let i = 0; i < seconds * s.tickHz; i++) take(s.handle({ now: s.ticks + 1, type: "tick" })); },
    states: (name) => seen.get(id(row(name))) ?? [],
    tell: (type, name, more) => take(s.handle({ type, bundle: row(name).bundle, type_index: row(name).typeIndex, ...more })),
    // the boss' objective is up: the step with the axe is over
    over: () => w.states(`${PHASE}.mutt_tomb_boss_generic_objective._player_objective`).some((c) => c.state > 0),
  };
  take(s.handle({ type: "start" }));
  take(s.handle({ key: "0", type: "player_spawned" }));
  w.advance(20);
  w.tell("ghost_scan", `${PHASE}.replicator_ghost_link`, { done: true, epoch: 1 });
  w.advance(LINES);
  for (const axe of AXES) assert.ok(w.states(axe).some((c) => c.present), `${axe} is made`);
  return w;
}

describe("The Iron Tomb: pick up an axe", { skip }, () => {
  it("the six urns that light a burnt-out axe again stand there with the axes", async () => {
    const w = await atTheAxes();
    for (let i = 0; i < 6; i++) assert.ok(w.states(`urn_object[${i}]`).some((c) => c.present), `urn_object[${i}]`);
  });

  it("every axe is made as one that can be carried", async () => {
    const w = await atTheAxes();
    for (const axe of AXES) assert.ok(w.states(axe).filter((c) => c.present).every((c) => c.commands?.some((x) => x.carry)), axe);
  });

  it("the step waits for somebody to take one, whichever it is", async () => {
    const w = await atTheAxes();
    for (const axe of AXES) w.tell("object_alive", axe, { alive: true });
    w.advance(60);
    assert.ok(!w.over(), "nobody has one");
    w.tell("object_held", AXES[2], { held: true, key: "0" });
    w.advance(LINES);
    assert.ok(w.over());
  });

  it("the fight begins after three minutes when no pickup is reported", async () => {
    const w = await atTheAxes();
    w.advance(LIMIT - LINES - 20);
    assert.ok(!w.over());
    w.advance(20 + 2 * LINES);
    assert.ok(w.over());
  });

  it("an axe that was used up is made again as one that can be carried", async () => {
    const w = await atTheAxes();
    for (const axe of AXES) w.tell("object_alive", axe, { alive: true });
    w.tell("object_held", AXES[0], { held: true, key: "0" });
    w.advance(LINES);
    const before = w.states(AXES[0]).length;
    w.advance(30);
    assert.equal(w.states(AXES[0]).length, before, "somebody still has it");
    w.tell("object_held", AXES[0], { held: false });
    w.tell("object_alive", AXES[0], { alive: false });
    w.advance(30);
    const again = w.states(AXES[0]).slice(before).filter((c) => c.present);
    assert.ok(again.length > 0 && again.every((c) => c.commands?.some((x) => x.carry)));
  });
});
