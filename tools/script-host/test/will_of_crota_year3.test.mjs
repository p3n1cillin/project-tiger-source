// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// The Will of Crota, year 3 version (strike_dolphin_dlc03): what four_strikes.test.mjs checks for the year 1 version (cosmo_portal_2).
import assert from "node:assert/strict";
import { dirname, join, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";

const W = "strike_dolphin_dlc03";
const SCRIPTS = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578");
const content = bundlesPathFor(W, process.env);
const skip = !findBullshcript() ? "no built BullShcript checkout" : !content ? "no content export (set D1_BUNDLES_DIR)" : false;
if (skip) console.log(`# The Will of Crota, year 3 version skipped: ${skip}`);

// A replay from one phase on: every trigger the script switches on is passed at once (not with `walks` false), enemies only do what a test tells.
async function replay(phaseIndex, walks = true) {
  const bs = await loadBullshcript();
  const bundles = readBundlesFile(content);
  const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, join(SCRIPTS, W)), bundles);
  const session = await ActivitySession.create({ activity: W, bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex, scripts });
  const rows = bundles.bundles.flatMap((b) => b.rows.map((r) => ({ ...r, bundle: b.bundle })));
  const bodies = new Map();
  const orders = new Map();
  const doors = new Map();
  const take = (out) => {
    for (const c of out.filter((m) => m.type === "rows").flatMap((m) => m.changes)) {
      const row = rows.find((r) => r.bundle === c.item.bundle && r.typeIndex === c.item.typeIndex);
      if (c.kind === "squad") bodies.set(row.name, c.state.bodies ?? 0);
      if (c.kind === "object" && c.state.device) doors.set(row.name, c.state.device.position);
      const o = c.kind === "squad" && c.state.objective;
      if (o) orders.set(row.name, rows.find((r) => r.bundle === o.bundle && r.typeId === o.typeId && r.typeIndex === o.typeIndex).name);
      if (walks && c.kind === "playerTrigger" && c.state.enabled) take(session.handle({ type: "trigger", bundle: c.item.bundle, type_index: c.item.typeIndex }));
    }
  };
  const tell = (type, name, more) => {
    const r = rows.find((x) => x.name === name);
    take(session.handle({ type, bundle: r.bundle, type_index: r.typeIndex, ...more }));
  };
  const wait = (seconds) => { for (let i = 0; i < seconds * session.tickHz; i++) take(session.handle({ now: session.ticks + 1, type: "tick" })); };
  const stand = (names) => names.forEach((n) => tell("squad_alive", n, { count: bodies.get(n) }));
  const fall = (names) => {
    for (const n of names) {
      tell("squad_tally", n, { tally: [bodies.get(n)] });
      tell("squad_alive", n, { count: 0 });
    }
  };
  take(session.handle({ type: "start" }));
  take(session.handle({ key: "0", type: "player_spawned" }));
  return { bodies, doors, fall, orders, stand, tell, wait };
}

describe("The Will of Crota, year 3 version (replay, assist off)", { skip }, () => {
  it("the door into the Terrestrial Complex stands open before anybody is through it", async () => {
    const { bodies, doors, wait } = await replay(1, false); // the first trigger of this step lies behind the door
    wait(5);
    assert.equal(doors.get("o_basement_door01"), 1);
    assert.ok(!bodies.get("sq_fallen_initial01"), "the first fight has not begun");
  });

  it("Omnigul stays above half health, leaves at it, and fights alone in her room while the waves come", async () => {
    const { bodies, fall, orders, stand, tell, wait } = await replay(7);
    wait(5);
    assert.equal(bodies.get("sq_bossbattle_boss01"), 1, "she comes first");
    stand(["sq_bossbattle_boss01"]);
    tell("actor_alive", "sq_bossbattle_boss01__wizard01", { alive: true });
    wait(5);
    tell("actor_health", "sq_bossbattle_boss01__wizard01", { fraction: 0.6 });
    wait(60);
    assert.equal(bodies.get("sq_bossbattle_boss01"), 1, "still there at 0.6");
    assert.ok(!bodies.get("sq_finalboss"), "not in her room yet");
    tell("actor_health", "sq_bossbattle_boss01__wizard01", { fraction: 0.45 });
    wait(3);
    assert.equal(bodies.get("sq_bossbattle_boss01"), 0, "gone below half");
    assert.equal(bodies.get("sq_finalboss"), 1, "in her room");
    assert.equal(orders.get("sq_acolytes1"), "obj_witch_battle");
    stand(["sq_finalboss", "sq_acolytes1"]);
    tell("actor_alive", "sq_finalboss__boss", { alive: true });
    wait(5);
    assert.ok(!bodies.get("sq_boss_add_wave1"), "no wave yet");
    tell("actor_health", "sq_finalboss__boss", { fraction: 0.7 });
    wait(3);
    assert.ok(bodies.get("sq_boss_add_wave1") > 0, "the first wave with the Acolytes still alive");
    assert.ok(!bodies.get("sq_boss_add_wave2"));
    wait(250);
    assert.ok(bodies.get("sq_boss_add_wave2") > 0, "the second after the recorded time");
  });

  it("nothing waits for the captain and the Servitor of the later room", async () => {
    const { bodies, fall, stand, wait } = await replay(2);
    const fight = (names) => {
      for (const n of names) assert.ok(bodies.get(n) > 0, `${n} is placed`);
      stand(names);
      wait(3);
      fall(names);
      wait(10);
    };
    wait(65);
    fight(["sq_phase02_initial01", "sq_phase02_initial02", "sq_phase02_initial03", "sq_phase02_initial04"]);
    fight(["sq_objective_major00", "sq_objective_major00_adds", "sq_phase02_reinforce01", "sq_phase02_reinforce01_1"]);
    const later = ["sq_objective_major01", "sq_objective_major01_adds"];
    for (const n of later) assert.ok(bodies.get(n) > 0, `${n} is placed`);
    stand(later);
    fight(["sq_phase02_reinforce02", "sq_phase02_reinforce02_1"]);
    wait(20);
    assert.ok(bodies.get("sq_objective_dropsquad01") > 0, "the next fight comes with both of them alive");
  });
});
