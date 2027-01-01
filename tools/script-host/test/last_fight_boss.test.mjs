// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
// The Abomination Heist (strike_turtle_dlc03), Sepiks Perfected (strike_starfish) and The Wretched Eye (strike_oath), offline: the strike
// ends with its boss, whoever else still stands, and nobody comes once he is dead.

import assert from "node:assert/strict";
import { dirname, join, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";

const SCRIPTS = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578");
const noBuild = findBullshcript() ? false : "no built BullShcript checkout";

const open = async (world, phase, bundle) => {
  const bs = await loadBullshcript();
  const bundles = readBundlesFile(bundlesPathFor(world, process.env));
  const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, join(SCRIPTS, world)), bundles);
  const session = await ActivitySession.create({ activity: world, bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex: phase, scripts });
  const rows = bundles.bundles.flatMap((b) => b.rows.map((r) => ({ ...r, bundle: b.bundle >>> 0 })));
  const bodies = new Map();
  const done = [];
  const killed = new Set();
  const effects = new Map(); // hop-on and filter row -> its last state
  const take = (out) => {
    for (const m of out) {
      if (m.type === "activity_complete") done.push(m);
      for (const c of m.type === "rows" ? m.changes : []) {
        const row = c.kind === "squad" && c.item.bundle >>> 0 === bundle && rows.find((r) => r.bundle === bundle && r.typeIndex === c.item.typeIndex);
        if (row) bodies.set(row.name, c.state.bodies ?? 0);
        if (row && c.state.killed > 0) killed.add(row.name);
        if (c.kind === "hopOn" || c.kind === "objectFilter") {
          const named = rows.find((r) => r.bundle === bundle && r.typeId === c.item.typeId && r.typeIndex === c.item.typeIndex);
          if (named) effects.set(named.name, c.state);
        }
      }
    }
  };
  const tell = (type, name, more) => {
    const r = rows.find((x) => x.name === name && x.bundle === bundle) ?? rows.find((x) => x.name.endsWith(name));
    take(session.handle({ type, bundle: r.bundle, type_index: r.typeIndex, ...more }));
  };
  const wait = (seconds) => { for (let i = 0; i < seconds * session.tickHz; i++) take(session.handle({ now: session.ticks + 1, type: "tick" })); };
  const stand = (n) => tell("squad_alive", n, { count: bodies.get(n) });
  const kill = (n) => {
    stand(n);
    wait(2);
    tell("squad_tally", n, { tally: [bodies.get(n)] });
    tell("squad_alive", n, { count: 0 });
    wait(6);
  };
  const use = (name) => take(session.handle({ type: "interaction", names: [rows.find((r) => r.name === name).nameHash] }));
  const wipe = () => take([...session.handle({ type: "hard_wipe" }), ...session.handle({ key: "0", type: "player_spawned" })]);
  const here = () => [...bodies].filter(([, n]) => n > 0).map(([name]) => name);
  take(session.handle({ type: "start" }));
  take(session.handle({ key: "0", type: "player_spawned" }));
  wait(20);
  return { done, effect: (name) => effects.get(name), here, kill, killed, stand, tell, use, wait, wipe };
};

describe("The Abomination Heist: the ogre", { skip: noBuild || (bundlesPathFor("strike_turtle_dlc03", process.env) ? false : "no content export (set D1_BUNDLES_DIR)") }, () => {
  it("his death ends the strike, and the waves not yet come stay away", async () => {
    const s = await open("strike_turtle_dlc03", 4, 0xf6337af2);
    for (const t of ["pt_chamber_entrance01", "pt_loadboss01"]) { s.tell("trigger", t); s.wait(5); }
    s.wait(20);
    const first = s.here();
    for (const n of ["sq_bossbattle_boss01", "sq_bossbattle_hive01", "sq_bossbattle_shrieker"]) assert.ok(first.includes(n), `${n} has come`);
    for (const n of first) s.stand(n);
    s.wait(30);
    assert.equal(s.done.length, 0, "not while he stands");
    s.kill("sq_bossbattle_boss01");
    s.wait(30);
    assert.equal(s.done.length, 1, "the strike is complete");
    assert.ok(!s.here().some((n) => /^sq_bossbattle_reinf/.test(n)), "no wave after him");
  });
});

describe("Sepiks Perfected: the servitor", { skip: noBuild || (bundlesPathFor("strike_starfish", process.env) ? false : "no content export (set D1_BUNDLES_DIR)") }, () => {
  it("his death ends the strike before the cannons have come, and they stay away", async () => {
    const s = await open("strike_starfish", 6, 0x7e83354d);
    s.wait(90);
    const first = s.here();
    for (const n of ["sq_bossbattle_boss01", "sq_bossbattle_shanks01", "sq_bossbattle_dropsquad01"]) assert.ok(first.includes(n), `${n} has come`);
    for (const n of first) s.stand(n);
    s.wait(30);
    assert.equal(s.done.length, 0, "not while he stands");
    s.kill("sq_bossbattle_boss01");
    s.wait(30);
    assert.equal(s.done.length, 1, "the strike is complete");
    assert.ok(!s.here().some((n) => /cannon/.test(n)), "no cannon after him");
  });

  it("the cannons come once the transport's squads are down, and do not hold the end", async () => {
    const s = await open("strike_starfish", 6, 0x7e83354d);
    s.wait(90);
    for (const n of s.here()) s.stand(n);
    for (const n of ["sq_bossbattle_dropsquad01", "sq_bossbattle_dropsquad02"]) s.kill(n);
    if (s.here().includes("sq_dropship_fallen01")) s.kill("sq_dropship_fallen01");
    s.wait(10);
    for (const n of ["sq_arc_cannon", "sq_void_cannon_1", "sq_bossbattle_cannon_support_s2"]) { assert.ok(s.here().includes(n), `${n} has come`); s.stand(n); }
    s.wait(30);
    assert.equal(s.done.length, 0, "not while he stands");
    assert.equal(s.killed.size, 0, "nobody is taken while he stands");
    s.kill("sq_bossbattle_boss01");
    s.wait(30);
    assert.equal(s.done.length, 1, "the strike is complete");
    for (const n of ["sq_bossbattle_shanks01", "sq_bossbattle_reinf02", "sq_arc_cannon", "sq_bossbattle_cannon_support_s2"]) assert.ok(s.killed.has(n), `${n} falls with him`);
  });
});

describe("The Wretched Eye: Kovik", { skip: noBuild || (bundlesPathFor("strike_oath", process.env) ? false : "no content export (set D1_BUNDLES_DIR)") }, () => {
  it("his death ends the strike, with the ogre and the adds standing", async () => {
    const s = await open("strike_oath", 6, 0xfa12681a);
    s.use("o_scanogre");
    s.wait(30);
    const first = s.here();
    for (const n of ["sq_oath_boss", "sq_oath_boss_1", "sq_oath_adds[0]"]) assert.ok(first.includes(n), `${n} has come`);
    for (const n of first) s.stand(n);
    s.wait(30);
    assert.equal(s.done.length, 0, "not while he stands");
    s.kill("sq_oath_boss");
    s.wait(30);
    assert.equal(s.done.length, 1, "the strike is complete");
  });

  it("the ogre is invulnerable while the scan waits, and not once it has completed", async () => {
    const s = await open("strike_oath", 6, 0xfa12681a);
    s.wait(5);
    assert.ok(s.effect("ogre_invul")?.filter, "the protection is on while the scan waits");
    assert.equal(s.effect("filter_ogre")?.predicates.length, 1, "on the ogre and nobody else");
    s.use("o_scanogre");
    s.wait(30);
    assert.ok(!s.effect("ogre_invul")?.filter, "it is off once the scan has completed");
    assert.ok(s.here().includes("sq_oath_boss_1"), "the ogre stands, and the fight can hurt it");
  });

  it("after a wipe during the scan, it is on again while the scan waits and off once it has completed", async () => {
    const s = await open("strike_oath", 6, 0xfa12681a);
    s.wait(5);
    assert.ok(s.effect("ogre_invul")?.filter, "on while the scan waits");
    s.wipe();
    s.wait(5);
    assert.ok(s.effect("ogre_invul")?.filter, "on again once the phase has restarted");
    s.use("o_scanogre");
    s.wait(30);
    assert.ok(!s.effect("ogre_invul")?.filter, "and off once the scan has completed again");
  });
});
