// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
// Steps that ended by themselves after a short time, whatever the players did (#914, #930, #1316): they wait for the players' act,
// and a limit still lets the mission go on when the game never reports it.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";

const SCRIPTS = fileURLToPath(new URL("../../../ps4/scripts/56578/", import.meta.url));
const phase = (world, n) => readFileSync(`${SCRIPTS}${world}/es/${world}/${world}/${world}_mission${n}.esp`, "utf8");

describe("steps that wait for the players' act", () => {
  for (const [world, n, act, what] of [
    ["act_moon_m4_uppercitadel", 4, "enc_uppercitadel_m4.relic_held()", "the sword is taken"],
    ["act_moon_m6_reactor", 6, "enc_reactor_m6.core_destroyed()", "the reactor's core is broken"],
    ["mission_touchdown", 4, "deploy_link_placement.used()", "the link is deployed"],
  ]) {
    it(`${world}: until ${what}, 180 s at most`, () => {
      assert.ok(phase(world, n).includes(`sleep_until_timeout(${act}, 180)`));
    });
  }
});

const W = "act_venus_m02_southern_tides";
const HEAD = 0xb9d50318;
const CORE = 0x8c52c41d;
const skip = !findBullshcript() ? "no built BullShcript checkout" : bundlesPathFor(W) ? false : "no content export (set D1_BUNDLES_DIR)";

const open = async () => {
  const bs = await loadBullshcript();
  const bundles = readBundlesFile(bundlesPathFor(W));
  const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, `${SCRIPTS}${W}`), bundles);
  const s = await ActivitySession.create({ activity: W, bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), scripts });
  assert.deepEqual(s.loaded().compile_errors, []);
  const rows = bundles.bundles.flatMap((b) => b.rows.map((r) => ({ ...r, bundle: b.bundle >>> 0 })));
  const cyclops = rows.find((r) => r.bundle === HEAD && r.name === "vex_dropship_m2_cyclops._squad[0]");
  const changes = [];
  const phases = [];
  const send = (msg) => {
    for (const m of s.handle(msg)) {
      if (m.type === "phase") phases.push(m.name);
      if (m.type === "rows") changes.push(...m.changes);
    }
  };
  let now = 0;
  const wait = (seconds) => { for (let i = 0; i < seconds * s.tickHz; i++) send({ type: "tick", now: ++now }); };
  const enter = (slice) => send({ type: "active_bundles", bundles: bundles.slices.find((x) => x.slice_set === slice).bundles });
  enter(24);
  send({ type: "start" });
  send({ type: "player_spawned", key: "0" });
  wait(20);
  const bubble = rows.find((r) => r.name === "phase00.ch2m2_enter_bubble._player_trigger");
  enter(80);
  const arrive = () => send({ type: "trigger", bundle: bubble.bundle, type_index: bubble.typeIndex });
  arrive();
  return {
    arrive, changes, cyclops, enter, phases, wait,
    alive: (count) => send({ type: "squad_alive", bundle: HEAD, type_index: cyclops.typeIndex, count }),
    done: () => phases.includes("phase_goto_tides"),
    pickup: (material) => send({ type: "loot", materials: [material] }),
    wipe: () => send({ type: "hard_wipe" }),
  };
};

describe("The Ishtar Collective: find a mind core", { skip }, () => {
  it("the objective's loot row and the Cyclops carry one identifier in the content", () => {
    const rows = readBundlesFile(bundlesPathFor(W)).bundles.flatMap((b) => b.rows);
    assert.deepEqual(rows.filter((r) => r.importIdent >>> 0 === CORE).map((r) => r.name).sort(), ["phase00.ch2m2_collect_loot._squad", "vex_dropship_m2_cyclops._squad[0]"]);
  });

  it("does not end by itself, and ends when the core is picked up", async () => {
    const t = await open();
    t.wait(70);
    const loot = t.changes.find((c) => c.kind === "loot" && c.state.enabled);
    assert.deepEqual(loot?.wire, { material: CORE });
    assert.ok(t.changes.some((c) => c.kind === "squad" && c.item.bundle >>> 0 === HEAD && c.item.typeIndex === t.cyclops.typeIndex), "the Cyclops is ordered");
    t.alive(1);
    t.wait(60);
    assert.ok(!t.done(), "the Cyclops stands");
    t.pickup(1);
    t.wait(5);
    assert.ok(!t.done(), "another pickup");
    t.pickup(CORE);
    t.wait(20);
    assert.ok(t.done());
  });

  it("goes on 30 s after the Cyclops has fallen when no pickup is reported, also after a wipe", async () => {
    const t = await open();
    t.wait(70);
    t.alive(1);
    t.wait(5);
    t.wipe();
    t.wait(10);
    t.arrive(); // the phase starts again, and the party is still in the headlands
    t.wait(70);
    assert.ok(!t.done(), "the wipe does not count as its fall");
    t.alive(1);
    t.wait(5);
    t.alive(0);
    t.wait(20);
    assert.ok(!t.done(), "time to pick it up");
    t.wait(40);
    assert.ok(t.done());
  });

  it("goes on after 300 s when the game reports nothing", async () => {
    const t = await open();
    t.wait(200);
    assert.ok(!t.done());
    t.wait(160);
    assert.ok(t.done());
  });

  it("goes on when a player is already in Southern Tides", async () => {
    const t = await open();
    t.wait(20);
    t.enter(168);
    t.wait(60);
    assert.ok(t.done());
  });
});

// A dropped thing the objective asks for: its loot row takes the identifier that the squads which drop it carry in the content.
describe("steps that wait for a pickup", () => {
  for (const [world, n, objective, ident, dropped] of [
    ["act_mars_m01_valley", 5, "sp_objective_loot", 0x0cd4d5f7, /boss/],
    ["mission_destroyer", 2, "collect_loot", 0xd4bc9e62, /summoner/],
    ["act_cosmo_m0_5_hangar", 2, "obj_m0_5_loot", 0x243999a0, undefined],
    ["mars_portal_2_com01", 3, "pf_obj_gatehouse_outer_loot", 0x2195c3b5, /outpost/],
  ]) {
    it(`${world}: the pickup of what the squads drop`, { skip: bundlesPathFor(world) ? false : "no content export (set D1_BUNDLES_DIR)" }, () => {
      const text = phase(world, n);
      const bound = /(\w+)\.bind_loot\("0x([0-9a-f]+)"\)/i.exec(text);
      assert.deepEqual([bound?.[1], Number.parseInt(bound?.[2], 16)], [objective, ident]);
      assert.match(text, /sleep_until_timeout\(.*, 30\)/, "and goes on when it isn't reported");
      const rows = readBundlesFile(bundlesPathFor(world)).bundles.flatMap((b) => b.rows).filter((r) => r.importIdent >>> 0 === ident);
      assert.ok(rows.some((r) => r.name.includes(`.${objective}.`)), "the objective's own");
      if (dropped) assert.ok(rows.some((r) => dropped.test(r.name) && !r.name.includes(`.${objective}.`)), "and a squad's");
    });
  }
});
