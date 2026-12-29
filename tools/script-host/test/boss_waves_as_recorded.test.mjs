// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// Bosses whose reinforcements come while they fight, as recorded: the Nexus Mind, Phogoth, the Psion Flayers. A replay with the lab
// assist, which kills everything but the boss; it needs the content export (D1_BUNDLES_DIR).
import assert from "node:assert/strict";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";

const SCRIPTS = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578");

// -> [[second, squad]] of every placement and drop, and the phase's end if the boss is killed at `dies`
async function fight(world, phaseIndex, boss, dies, seconds) {
  const ends = typeof boss === "string" ? { [boss]: dies } : boss;
  const bs = await loadBullshcript();
  const bundles = readBundlesFile(bundlesPathFor(world));
  const rows = new Map(bundles.bundles.flatMap((b) => b.rows.map((r) => [`${b.bundle >>> 0}:${r.typeId}:${r.typeIndex}`, r.name.split(".").pop()])));
  const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, join(SCRIPTS, world)), bundles);
  const session = await ActivitySession.create({ activity: world, bs, bundles, scripts, phaseIndex, emit: () => undefined, incidents: IncidentTable.load(), assist: { kinds: new Set(["trigger", "ready"]), seconds: 1 } });
  const came = [], phases = [], alive = new Map();
  const tell = (item, count) => take(session.handle({ type: "squad_alive", bundle: item.bundle, type_index: item.typeIndex, count }));
  const take = (messages) => {
    for (const m of messages) {
      if (m.type === "phase") phases.push([session.runtime.now, m.name]);
      for (const c of m.type === "rows" ? m.changes : []) {
        const name = rows.get(`${c.item.bundle >>> 0}:${c.item.typeId}:${c.item.typeIndex}`);
        if (c.item.typeId === 1 && c.state.bodies > 0 && !alive.has(name)) {
          alive.set(name, { item: c.item, at: session.runtime.now });
          came.push([Math.round(session.runtime.now), name]);
        }
      }
    }
  };
  take(session.handle({ type: "start" }));
  take(session.handle({ type: "player_spawned", key: "0" }));
  for (let tick = 1; tick <= seconds * session.tickHz; tick++) {
    take(session.handle({ type: "tick", now: tick }));
    for (const [name, s] of alive) {
      if (!s.up && session.runtime.now >= s.at + 1) { s.up = true; tell(s.item, 1); }
      if (s.up && !s.down && session.runtime.now >= (ends[name] ?? s.at + 10)) { s.down = true; tell(s.item, 0); }
    }
  }
  return { came, phases, at: (name) => came.find(([, n]) => n === name)?.[0] };
}

test("the Nexus Mind stands there from the start, and the waves come while he fights", { skip: !bundlesPathFor("venus_portal_1") && "no content export" }, async () => {
  const run = await fight("venus_portal_1", 3, "sq_boss", 700, 740);
  const waves = ["sq_strike03_4", "sq_strike03_6", "sq_strike03_8"].map(run.at);
  assert.ok(run.at("sq_boss") <= 2 && run.at("sq_boss_guard01") <= 2, "the boss and his guards are there");
  assert.ok(waves[0] >= 45, `the first wave after the way opened (${waves})`);
  assert.ok(waves[1] - waves[0] >= 157 && waves[2] - waves[1] >= 103, `the recorded pauses (${waves})`);
  assert.deepEqual(run.phases.filter(([, n]) => n === "end_phase").map(([t]) => t >= 700), [true], "his death alone ends it");
});

test("the Nexus Mind can fall before the waves are through", { skip: !bundlesPathFor("venus_portal_1") && "no content export" }, async () => {
  const run = await fight("venus_portal_1", 3, "sq_boss", 120, 400);
  assert.ok(run.phases.some(([t, n]) => n === "end_phase" && t < 160));
  assert.equal(run.at("sq_strike03_8"), undefined, "no wave after him");
});

test("Phogoth's reinforcements come in the recorded order", { skip: !bundlesPathFor("moon_portal_2") && "no content export" }, async () => {
  const run = await fight("moon_portal_2", 4, "sq_bossbattle_boss01", 700, 640);
  const start = run.at("sq_bossbattle_hive01");
  const want = { snipers_reinf01: 80, reinf01_2nd: 190, reinf01_3rd: 217, ground01: 312, reinf02_3rd: 376, reinf02_1st: 405, reinf03_3rd: 534, reinf03_1st: 561 };
  for (const [name, t] of Object.entries(want)) {
    const at = run.at(`sq_bossbattle_${name}`) - start;
    assert.ok(Math.abs(at - t) <= 12, `${name}: ${at} s, recorded ${t}`);
  }
});

for (const world of ["mars_portal_1", "mars_portal_1_com01"]) {
  test(`${world}: the three Flayers fight at once, and each death brings the next guards`, { skip: !bundlesPathFor(world) && "no content export" }, async () => {
    const run = await fight(world, 7, { sq_gate04_flayer3: 60, sq_gate04_flayer1: 200, sq_gate04_flayer2: 400 }, 0, 460);
    const flayers = [1, 2, 3].map((n) => run.at(`sq_gate04_flayer${n}`));
    assert.ok(Math.max(...flayers) - Math.min(...flayers) <= 1 && flayers[0] < 20, `together (${flayers})`);
    const [first, second, third] = ["sq_reinf_cabal01", "sq_reinf_cabal02", "sq_reinf_cabal03"].map(run.at);
    assert.ok(first < 60 && second > 70 && second < 180 && third > 210 && third < 310, `a ship for each stage (${[first, second, third]})`);
    assert.ok(run.at("sq_gate04_flayer3_minions") > 200, "the last guards after the second death");
    assert.deepEqual(run.phases.filter(([, n]) => n === "phase08").map(([t]) => t >= 400), [true], "the third death ends it");
  });
}
