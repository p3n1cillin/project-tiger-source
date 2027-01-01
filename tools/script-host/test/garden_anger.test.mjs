// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// Blood in the Garden's fight: every Vex that falls fills the objective's bar, a pause drains it, the Groundskeeper comes at 100% and his
// death ends the mission. Offline: a made-up client reports each squad alive a second after it was placed and dead when the test says so.
// Needs the content export (D1_BUNDLES_DIR).
import assert from "node:assert/strict";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";

// as the servers run it
process.env.D1_AH_SCRIPTS_MEMBER_STATES = "1";
process.env.D1_AH_SCRIPTS_SQUAD_COUNTS = "1";
const WORLD = "quest_nitrogen";
const GARDEN = 0x1e92ac86;
const BOSS = "sq_final_boss";
const SCRIPTS = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578", WORLD);
const skip = !bundlesPathFor(WORLD) && "no content export";

// falls(name, seconds it has stood, now, the bar) -> it dies now; shown(name) -> the client reports it at all
async function fight(seconds, falls, shown = () => true) {
  const bs = await loadBullshcript();
  const bundles = readBundlesFile(bundlesPathFor(WORLD));
  const rows = bundles.bundles.find((b) => b.bundle >>> 0 === GARDEN).rows;
  const names = new Map(rows.map((r) => [r.typeIndex, r.name]));
  const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, SCRIPTS), bundles);
  const session = await ActivitySession.create({ activity: WORLD, bs, bundles, scripts, phaseIndex: 1, emit: () => undefined, incidents: IncidentTable.load(), assist: { kinds: new Set(["ready"]), seconds: 1 } });
  const run = { came: [], bar: [], most: 0, tasks: new Map(), complete: undefined, errors: [] };
  const out = new Map(); // squad -> { item, at, up }
  const now = () => session.runtime.now;
  const tell = (item, count) => take(session.handle({ type: "squad_alive", bundle: item.bundle, type_index: item.typeIndex, count }));
  const member = (name, failed) => {
    for (const r of rows) if (r.typeId === 2 && r.name.startsWith(`${name}__`)) take(session.handle({ type: "actor_state", bundle: GARDEN, type_index: r.typeIndex, generation: 1, cookie: 0, failed, pc: 0, heartbeat: 1 }));
  };
  const take = (messages) => {
    for (const m of messages) {
      if (m.type === "activity_complete") run.complete ??= now();
      if (m.type === "log" && /thread \S+ failed/.test(m.text)) run.errors.push(m.text);
      for (const c of m.type === "rows" ? m.changes : []) {
        if (c.kind === "playerObjective" && c.state.progress && c.state.progress.min !== run.bar.at(-1)?.[1]) run.bar.push([now(), c.state.progress.min]);
        if (c.kind !== "squad" || c.item.bundle >>> 0 !== GARDEN) continue;
        const name = names.get(c.item.typeIndex);
        if (c.state.bodies > 0) run.tasks.set(name, c.state.task);
        if (!(c.state.bodies > 0)) out.delete(name);
        else if (!out.has(name)) {
          out.set(name, { item: c.item, at: now() });
          run.came.push([now(), name]);
          run.most = Math.max(run.most, out.size);
        }
      }
    }
  };
  take(session.handle({ type: "start" }));
  take(session.handle({ type: "player_spawned", key: "0" }));
  for (let tick = 1; tick <= seconds * session.tickHz && run.complete === undefined; tick++) {
    take(session.handle({ type: "tick", now: tick }));
    for (const [name, s] of [...out]) {
      if (!shown(name)) continue;
      if (!s.up && now() >= s.at + 1) { s.up = true; tell(s.item, 1); member(name, false); }
      if (s.up && falls(name, now() - s.at, now(), run.bar.at(-1)?.[1] ?? 0)) { out.delete(name); tell(s.item, 0); member(name, true); }
    }
  }
  run.at = (name) => run.came.find(([, n]) => n === name)?.[0];
  run.levels = run.bar.map(([, n]) => n);
  return run;
}
const boss = (name) => name === BOSS;

test("kills fill the bar, the Groundskeeper comes at 100% and his death ends the mission", { skip }, async () => {
  const run = await fight(600, (name, stood) => stood >= (boss(name) ? 60 : 12));
  assert.deepEqual(run.errors, []);
  assert.equal(Math.max(...run.levels), 100);
  const full = run.bar.find(([, n]) => n === 100)[0];
  assert.ok(Math.abs(run.at(BOSS) - full) <= 2, `he comes as it is full (${run.at(BOSS)}, ${full})`);
  assert.ok(run.complete >= run.at(BOSS) + 60, "only his death ends it");
  assert.ok(run.came.some(([t, n]) => !boss(n) && t > run.at(BOSS)), "Vex go on coming beside him");
  assert.ok(new Set(run.came.map(([, n]) => n)).size < run.came.length, "a squad comes again");
  for (const [name, task] of run.tasks) if (!name.startsWith("sq_goblin")) assert.equal(task, 5, `${name} has the whole garden to fight in`);
  assert.ok(run.came.every(([, n]) => !n.startsWith("sq_vip")), "nobody has to kill the vip squads");
});

test("more Minotaurs come later, and never more Vex at once than before", { skip }, async () => {
  const run = await fight(200, (name, stood, now, bar) => !boss(name) && name.startsWith("sq_goblin") && stood >= 10);
  const bar = (t) => run.bar.filter(([at]) => at <= t).at(-1)?.[1] ?? 0;
  const minotaurs = run.came.filter(([, n]) => n.startsWith("sq_praetorians"));
  assert.deepEqual(minotaurs.map(([t]) => bar(t) >= 38), [false, false, true, true, true]);
  assert.ok(run.most <= 16, `${run.most} at once`);
});

test("without a kill the bar drains, and it fills again", { skip }, async () => {
  const run = await fight(400, (name, stood, now) => !boss(name) && stood >= 10 && (now < 25 || now > 95));
  const top = run.levels.findIndex((n, i) => run.levels[i + 1] < n);
  assert.ok(top > 0, `it goes down (${run.levels})`);
  const low = run.levels.findIndex((n, i) => i > top && run.levels[i + 1] > n);
  const lost = run.levels[top] - run.levels[low];
  assert.ok(lost >= 8 && lost <= 16, `a minute without a kill costs about 12% (${lost})`);
  assert.equal(run.levels.at(-1), 100);
  assert.ok(run.at(BOSS) > 95);
});

test("the bar stays full and he stays, however long he takes", { skip }, async () => {
  const run = await fight(600, (name, stood, now, bar) => (boss(name) ? stood >= 300 : bar < 100 && stood >= 10));
  assert.equal(run.levels.at(-1), 100);
  assert.equal(run.came.filter(([, n]) => boss(n)).length, 1);
  assert.ok(run.complete >= run.at(BOSS) + 300);
});

test("Vex nobody can kill, or the game never shows, hold nothing", { skip }, async () => {
  for (const shown of [() => true, boss]) {
    const run = await fight(500, (name, stood) => boss(name) && stood >= 30, shown);
    assert.ok(run.at(BOSS) >= 180 && run.at(BOSS) < 260, `he comes after 180 s without a kill (${run.at(BOSS)})`);
    assert.ok(run.complete, "and the mission ends");
  }
});
