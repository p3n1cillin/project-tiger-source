// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// Cerberus Vae III's console and fights, replayed on the content export (D1_BUNDLES_DIR; skips without it) with no lab assist, on
// the script clock: the prompt is offered, a use starts what follows, and the console does not block the strike.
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

async function start(phaseIndex = 0, assist, world = W) {
  const bs = await loadBullshcript();
  const bundles = readBundlesFile(bundlesPathFor(world));
  const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, resolve(FOLDER, "..", world)), bundles);
  const s = await ActivitySession.create({ activity: world, bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex, scripts, assist });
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
  const placed = (squad) => changes(squad).some((c) => c.kind === "squad" && c.state.bodies > 0);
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

describe("Cerberus Vae III's console", { skip: !file && `D1_BUNDLES_DIR is not set to the content export folder holding ${W}.json` }, () => {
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

  for (const world of [W, `${W}_com01`]) it(`${world}: keeps the console usable after the cave has started by itself`, async () => {
    const t = await start(0, undefined, world);
    t.advance(30);
    t.tell("player_monitor", "pm_strike2_mesa_garage", { count: 1 });
    t.advance(300);
    assert.ok(t.placed(FIRST), "the cave is on");
    assert.deepEqual(t.flags(), [true], "the prompt stays");
    t.use("pf_obj_mesa_garage_placement");
    t.advance(5);
    assert.deepEqual(t.flags(), [true, false], "the scan ends");
    assert.ok(t.phases().some((p) => p.startsWith("phase01_gatehouse_outer_goto")), "and the objective with it");
  });

  it("starts 180 s after the announce when the garage's monitor never reports", async () => {
    const t = await start();
    t.advance(177);
    assert.ok(!t.placed(FIRST), "not just before");
    t.advance(6);
    assert.ok(t.placed(FIRST), "just after");
  });

  for (const world of [W, `${W}_com01`]) it(`${world}: ends the garage's objective shortly after the use, with the cave fight behind the next phase`, async () => {
    const t = await start(0, undefined, world);
    t.advance(30);
    t.use("pf_obj_mesa_garage_placement");
    t.advance(2);
    assert.ok(!t.phases().some((p) => p.startsWith("phase01_gatehouse_outer_goto")), "not at once");
    t.advance(3);
    assert.ok(t.phases().some((p) => p.startsWith("phase01_gatehouse_outer_goto")), "3.2 s after the use, with the cave alive");
    for (const name of ["sq_cave_entry_left_anchor", "sq_cave_entry_left_support1"]) {
      t.tell("squad_alive", name, { count: 1 });
      t.advance(1);
      t.tell("squad_tally", name, { tally: [1] });
      t.tell("squad_alive", name, { count: 0 });
      t.advance(6);
    }
    assert.ok(t.placed("sq_cave_entry_center_anchor"), "the cave's next group still comes");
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
});

// The fights (ours, from videos of the original): who is placed when, and what each phase waits for.
describe("Cerberus Vae III's fights", { skip: !file && `D1_BUNDLES_DIR is not set to the content export folder holding ${W}.json` }, () => {
  const KILL = "phase02_gatehouse_outer_outpost.pf_obj_gatehouse_outer_kill_squad._player_objective";
  // A death as the client reports it: the squad alive, then a dead cell in its tally and a count of 0 (a count alone leaves a named
  // member up), which the shared squad wait takes once it has held for 3 s.
  const fell = (t, squad) => {
    t.tell("squad_alive", squad, { count: 1 });
    t.advance(1);
    t.tell("squad_tally", squad, { tally: [1] });
    t.tell("squad_alive", squad, { count: 0 });
    t.advance(6);
  };
  const FLIGHT = 45; // longer than a ship's way in may take
  const counts = (t) => [...new Set(t.changes(KILL).map((c) => JSON.stringify(c.state.progress)).filter(Boolean))].length;

  it("places the outpost's guards one after another, the first as the party comes in", async () => {
    const t = await start(2);
    assert.ok(t.placed("sq_outpost_platform_anchor") && t.placed("sq_outpost_center_anchor"), "they stand before the objective's volume");
    assert.equal(t.changes(KILL).filter((c) => c.state.progress).length, 0, "the objective waits for it");
    t.tell("trigger", "phase02_gatehouse_outer_outpost.pt_phalanx_objective");
    t.advance(1);
    assert.ok(t.changes(KILL).length > 0, "the objective is announced");
    assert.ok(t.placed("sq_outpost_platform_anchor"), "with the first guard");
    t.advance(100);
    assert.ok(!t.placed("sq_outpost_drop_anchor1"), "not before he falls");
    fell(t, "sq_outpost_platform_anchor");
    t.advance(FLIGHT);
    assert.ok(t.placed("sq_outpost_drop_anchor1") && !t.placed("sq_outpost_push_anchor2"));
    fell(t, "sq_outpost_drop_anchor1");
    assert.ok(t.placed("sq_outpost_push_anchor2"));
    assert.ok(!t.phases().includes("phase03_gatehouse_outer_tank"));
    fell(t, "sq_outpost_push_anchor2");
    t.advance(40);
    assert.ok(t.phases().includes("phase03_gatehouse_outer_tank"), "the third guard ends the phase");
    assert.equal(counts(t), 4, "the counter shows 0 to 3");
  });

  it("doesn't count the first guard as fallen while the party is still on its way", async () => {
    const t = await start(2);
    t.tell("squad_alive", "sq_outpost_center_anchor", { count: 1 }); // the game reports squads, only not this one yet
    t.advance(150);
    t.tell("trigger", "phase02_gatehouse_outer_outpost.pt_phalanx_objective");
    t.advance(20);
    assert.ok(!t.placed("sq_outpost_drop_anchor1"), "no wave for a guard nobody has seen");
    fell(t, "sq_outpost_platform_anchor");
    t.advance(FLIGHT);
    assert.ok(t.placed("sq_outpost_drop_anchor1"), "his real death brings it");
  });

  it("counts a first guard who fell before the objective", async () => {
    const t = await start(2);
    fell(t, "sq_outpost_platform_anchor");
    assert.ok(!t.placed("sq_outpost_drop_anchor1"), "the next wave waits for the objective");
    t.tell("trigger", "phase02_gatehouse_outer_outpost.pt_phalanx_objective");
    t.advance(6 + FLIGHT);
    assert.ok(t.placed("sq_outpost_drop_anchor1"));
  });

  it("waits for a guard who stands, with no limit, and takes his squad's count of 0 for his death", async () => {
    const t = await start(2);
    t.tell("trigger", "phase02_gatehouse_outer_outpost.pt_phalanx_objective");
    t.advance(600);
    assert.ok(!t.placed("sq_outpost_drop_anchor1"), "nothing advances with the first guard alive");
    assert.equal(counts(t), 1, "still 0 of 3");
    fell(t, "sq_outpost_platform_anchor");
    t.advance(35);
    t.tell("squad_alive", "sq_outpost_drop_anchor1", { count: 1 });
    t.advance(2);
    t.tell("squad_alive", "sq_outpost_drop_anchor1", { count: 0 });
    t.advance(6);
    assert.ok(t.placed("sq_outpost_push_anchor2"));
    assert.equal(counts(t), 3, "2 of 3");
  });

  it("has the second guard's squads come out of their ship, and does not count him as fallen before", async () => {
    const t = await start(2);
    t.tell("trigger", "phase02_gatehouse_outer_outpost.pt_phalanx_objective");
    t.advance(5);
    fell(t, "sq_outpost_platform_anchor");
    const ship = "sq_outpost_drop_ship__harvester";
    const drops = () => t.changes(ship).findLast((c) => c.state.drop)?.state.drop.squads.length;
    assert.ok(t.changes(ship).some((c) => c.state.placed), "the ship comes at once");
    assert.ok(!t.placed("sq_outpost_drop_anchor1") && !drops(), "with them on board");
    t.advance(FLIGHT);
    assert.equal(drops(), 4);
    for (const name of ["anchor1", "anchor2", "support1", "support2"]) assert.ok(t.placed(`sq_outpost_drop_${name}`), name);
    t.tell("squad_alive", "sq_outpost_drop_anchor1", { count: 1 });
    t.advance(120);
    assert.ok(!t.placed("sq_outpost_push_anchor2"), "he stands");
    assert.equal(t.changes(ship).at(-1).state.placed, false, "the ship has gone");
  });

  // The seat's own changes: who hangs in it, then nobody.
  const seat = (t) => t.changes("harvester_passenger").map((c) => Boolean(c.state.passenger));
  const comes = (t) => new Set(t.changes("sq_arena_major").filter((c) => c.state.bodies > 0).map((c) => c.state.placedAt)).size;

  it("has the Goliath hang under his ship until it lets go of him", async () => {
    const t = await start(3);
    t.advance(3);
    assert.deepEqual(seat(t), [true]);
    t.tell("squad_alive", "sq_arena_major", { count: 1 });
    t.advance(FLIGHT);
    assert.deepEqual(seat(t), [true, false]);
    t.advance(120);
    assert.equal(comes(t), 1, "he is not placed again");
    assert.equal(t.changes("sq_arena_dropship__harvester").at(-1).state.placed, false, "the ship has gone");
    assert.ok(!t.phases().includes("phase04_tank_goto"), "he stands");
    fell(t, "sq_arena_major");
    t.advance(40);
    assert.ok(t.phases().includes("phase04_tank_goto"), "his death ends the phase");
  });

  it("places the Goliath anew when nothing says his ship brought him", async () => {
    const t = await start(3);
    t.advance(FLIGHT + 15);
    assert.equal(comes(t), 2);
    assert.equal(t.changes("sq_arena_major").at(-1).state.bodies, 1);
    t.advance(300);
    assert.ok(!t.phases().includes("phase04_tank_goto"), "and nobody takes him for dead");
  });

  it("has Ta'aurc come once the bay's guards are dead and ends on his death with a wave alive", async () => {
    const t = await start(5);
    t.advance(20);
    for (const name of ["anchor1", "support1", "support2", "support3"]) fell(t, `sq_staging_${name}`);
    t.advance(20);
    assert.ok(!t.placed("sq_repair_ultra_gladiator"), "the bay's own guard still stands");
    fell(t, "sq_repair_resident_anchor1");
    t.advance(20);
    assert.ok(t.placed("sq_repair_ultra_gladiator"));
    assert.ok(!t.placed("sq_repair_ultra_reinf_support3a"));
    t.advance(35);
    assert.ok(t.placed("sq_repair_ultra_reinf_support3a"), "the first group while he fights");
    fell(t, "sq_repair_ultra_gladiator");
    t.advance(40);
    assert.ok(t.phases().includes("phase06_postgame_wrapup"), "his death ends the phase");
    t.advance(60);
    assert.ok(!t.placed("sq_repair_ultra_reinf_support3"), "no further group");
  });
});
