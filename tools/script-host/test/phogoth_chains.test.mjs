// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
// The Summoning Pits (moon_portal_2), offline: when Phogoth's chains let him go. Needs the content export (D1_BUNDLES_DIR).

import assert from "node:assert/strict";
import { dirname, join, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";

process.env.D1_AH_SCRIPTS_MEMBER_STATES = "1"; // as the servers run it: a seat's orders are counted, a named boss reports his health
const SCRIPTS = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578");
const WORLD = "moon_portal_2";
const FIGHT = 4;
const content = bundlesPathFor(WORLD, process.env);
const skip = !findBullshcript() ? "no built BullShcript checkout" : !content ? "no content export (set D1_BUNDLES_DIR)" : false;
if (skip) console.log(`# Phogoth's chains skipped: ${skip}`);

describe("The Summoning Pits: Phogoth's chains (replay, assist off)", { skip }, () => {
  const open = async () => {
    const bs = await loadBullshcript();
    const bundles = readBundlesFile(content);
    const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, join(SCRIPTS, WORLD)), bundles);
    const session = await ActivitySession.create({ activity: WORLD, bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex: FIGHT, scripts });
    const rows = bundles.bundles.flatMap((b) => b.rows.map((r) => ({ ...r, bundle: b.bundle >>> 0 })));
    const of = (name) => rows.find((r) => r.name === name);
    const seat = of("phogoth_chains_seat");
    const orders = []; // [second, whether the seat is to hold him]
    const take = (out) => {
      for (const c of out.flatMap((m) => (m.type === "rows" ? m.changes : []))) {
        if (c.kind === "passenger" && c.item.bundle >>> 0 === seat.bundle && c.item.typeIndex === seat.typeIndex) orders.push([session.runtime.now, c.state.passenger !== null]);
      }
    };
    const tell = (type, name, more) => take(session.handle({ type, bundle: of(name).bundle, type_index: of(name).typeIndex, ...more }));
    const wait = (seconds) => { for (let i = 0; i < seconds * session.tickHz; i++) take(session.handle({ now: session.ticks + 1, type: "tick" })); };
    take(session.handle({ type: "start" }));
    take(session.handle({ key: "0", type: "player_spawned" }));
    wait(5);
    tell("squad_alive", "sq_bossbattle_boss01", { count: 1 });
    const health = (fraction) => tell("actor_health", "sq_bossbattle_boss01__ogre", { fraction });
    health(1);
    wait(5);
    assert.deepEqual(orders.map(([, held]) => held), [true], "he starts in his chains");
    const wipe = () => take(session.handle({ type: "hard_wipe" }));
    return { free: () => orders.at(-1)[1] === false, health, orders, tell, wait, wipe };
  };

  it("they let go when a player comes close", async () => {
    const s = await open();
    s.tell("trigger", "pt_phogoth_prox", { key: "0" });
    s.wait(4);
    assert.ok(s.free());
  });

  it("they let go once he is hurt from afar, not at the first scratch", async () => {
    const s = await open();
    s.health(0.95);
    s.wait(10);
    assert.ok(!s.free(), "a scratch");
    s.health(0.88);
    s.wait(4);
    assert.ok(s.free(), "hurt");
  });

  it("after a wipe he is in his chains again, and his old wounds don't count", async () => {
    const s = await open();
    s.health(0.4);
    s.wait(4);
    assert.ok(s.free(), "hurt");
    s.wipe();
    s.wait(8);
    s.tell("squad_alive", "sq_bossbattle_boss01", { count: 1 });
    s.wait(12);
    assert.ok(!s.free(), "the next try begins with him in his chains");
    s.health(1);
    s.wait(4);
    s.health(0.88);
    s.wait(4);
    assert.ok(s.free(), "hurt again");
  });

  it("left alone, they let go after a while", async () => {
    const s = await open();
    s.wait(60);
    assert.ok(!s.free(), "not yet");
    s.wait(40);
    assert.ok(s.free());
    assert.equal(s.orders.length, 2, "once");
  });
});
