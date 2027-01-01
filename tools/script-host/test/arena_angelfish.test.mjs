// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// The project's own script for the Challenge of the Elders (ps4/scripts/56578/arena_angelfish, written by tools/arena-gen/elders.mjs):
// it compiles on its own, and against the private content export a made-up party plays it through: the film, then three rounds with the
// faction and the boss one of the client's 26 weeks names, whose squads keep coming until he falls. The compile tests need only
// BullShcript; the replays skip without D1_BUNDLES_DIR (the content export), saying so.
//
// Offline: no emulator, no client, no player. Nothing here says the activity works in game.

import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";
import { Sidecar } from "../src/sidecar.mjs";
import { FACTIONS, OURS, PHASES, WORLD } from "../tools/arena-gen/elders.mjs";
import { weeks } from "../tools/arena-gen/elder-weeks.mjs";
import { fnv1 } from "../tools/strike-gen/h.mjs";

const FOLDER = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578", WORLD);
const skipCompile = findBullshcript() ? false : "no built BullShcript checkout (set D1_BULLSHCRIPT_DIR)";
const bundlesFile = bundlesPathFor(WORLD);
const skipReplay = skipCompile || (!bundlesFile ? `D1_BUNDLES_DIR is not set to the content export folder holding ${WORLD}.json` : false);
if (skipReplay) console.log(`# ${WORLD} replay skipped: ${skipReplay}`);

const BOSS_LIVES = 45; // s after he is placed, the party's; the film is over long before
const ADD_LIVES = 6;

// One run. The party stands in the airlock 5 s after it is asked to, watches every film for `film` seconds (Infinity: the client never
// says it is over), kills a boss 45 s and any other squad 6 s after the client has it alive. wipe: seconds after round 2's boss came.
async function play({ seed = 1, film = 12, week, wipe } = {}) {
  const bs = await loadBullshcript();
  const bundles = readBundlesFile(bundlesFile);
  const name = new Map(), at = new Map();
  for (const b of bundles.bundles) for (const r of b.rows) {
    name.set(`${b.bundle >>> 0}:${r.typeId}:${r.typeIndex}`, r.name);
    at.set(r.name, { bundle: b.bundle, type_index: r.typeIndex });
  }
  const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, FOLDER), bundles);
  const session = await ActivitySession.create({ activity: WORLD, bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex: 0, scripts, seed, week });
  assert.deepEqual(session.loaded().compile_errors, []);
  const run = { phases: [], events: [], logs: [], completeAt: undefined, ended: false, wipedAt: undefined };
  const due = [];
  const later = (s, msg, squad) => due.push({ at: session.runtime.now + s, msg, squad });
  const placement = new Map(); // squad -> its latest placement
  const playing = new Map();
  const take = (out) => {
    const now = session.runtime.now;
    for (const m of out) {
      if (m.type === "phase") run.phases.push(m.name);
      if (m.type === "log") run.logs.push(m.text);
      if (m.type === "activity_complete") run.completeAt ??= now;
      if (m.type === "ended") run.ended = true;
      for (const c of m.type === "rows" ? m.changes : []) {
        const row = name.get(`${c.item.bundle >>> 0}:${c.item.typeId}:${c.item.typeIndex}`);
        const key = `${c.item.bundle}:${c.item.typeIndex}`;
        const item = { bundle: c.item.bundle, type_index: c.item.typeIndex };
        const say = (what, more) => run.events.push({ at: now, what, row, bundle: c.item.bundle >>> 0, ...more });
        if (c.kind === "cinematic" && c.state.playing) {
          say("film");
          if (film !== Infinity) later(film, { type: "cinematic_finished", ...item });
        } else if (c.kind === "sequence" && c.state.playing && playing.get(key) !== c.state.playing.id) {
          playing.set(key, c.state.playing.id);
          say("line");
        } else if (c.kind === "playerObjective" && c.state.state === 2) {
          say("objective");
          if (row.includes(".airlock_objective.")) later(5, { type: "player_monitor", ...at.get(`${row.split(".")[0]}.airlock_player_monitor`), count: 1 });
        } else if (c.kind === "squad" && c.state.placedAt !== undefined && placement.get(key) !== `${c.state.placedAt}/${c.state.wave}`) {
          placement.set(key, `${c.state.placedAt}/${c.state.wave}`);
          say("squad", { objective: c.state.objective, task: c.state.task });
          const it = { key, of: placement.get(key) };
          later(1, { type: "squad_alive", ...item, count: 1 }, it);
          later(1 + (/^sq_boss_/.test(row) ? BOSS_LIVES : ADD_LIVES), { type: "squad_alive", ...item, count: 0 }, it);
        }
        if (c.kind === "squad" && c.state.temperaments) say("temper", { temperaments: c.state.temperaments.map((t) => t >>> 0) });
      }
    }
  };
  take(session.handle({ type: "start" }));
  take(session.handle({ key: "0", type: "player_spawned" }));
  for (let tick = 1; tick <= 1800 * session.tickHz && !run.ended; tick++) {
    const second = run.events.filter((e) => e.what === "squad" && /^sq_boss_/.test(e.row))[1];
    if (wipe !== undefined && run.wipedAt === undefined && second && session.runtime.now >= second.at + wipe) {
      run.wipedAt = session.runtime.now;
      due.length = 0;
      placement.clear();
      playing.clear();
      take(session.handle({ type: "hard_wipe" }));
    }
    for (const d of due.splice(0)) {
      if (d.at > session.runtime.now) due.push(d);
      else if (!d.squad || placement.get(d.squad.key) === d.squad.of) take(session.handle(d.msg));
    }
    take(session.handle({ now: tick, type: "tick" }));
  }
  const failed = run.logs.filter((t) => /failed|is not a row/.test(t));
  assert.deepEqual(failed, [], "no script thread failed and every member is a row");
  run.bosses = run.events.filter((e) => e.what === "squad" && /^sq_boss_/.test(e.row));
  return run;
}

const BUNDLE_OF = { fallen: 0x5636f5a1, vex: 0x4ef583cc, hive: 0x2df6c231, cabal: 0xc30f23ec };
const factionOf = (bundle) => Number(Object.keys(FACTIONS).find((n) => BUNDLE_OF[FACTIONS[n]] === bundle));

describe("the weeks of the Challenge of the Elders", () => {
  it("are 26, each with a boss of the round's own pair in every round", () => {
    const all = weeks();
    assert.deepEqual(all.map((w) => w.week), Array.from({ length: 26 }, (_, i) => i));
    for (const w of all) {
      assert.ok(w.factions.length === 3 && w.factions.every((f) => FACTIONS[f]), `week ${w.week}: ${w.factions}`);
      assert.deepEqual(w.bosses.map((b) => Math.ceil(b / 2)), [1, 2, 3], `week ${w.week}: ${w.bosses}`);
    }
    assert.equal(new Set(all.map((w) => `${w.factions} ${w.bosses}`)).size, 26, "no two alike");
  });
});

describe("Challenge of the Elders (337, 338): the script folder", () => {
  it("carries the licence header in every script", () => {
    const files = readdirSync(join(FOLDER, "es"), { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => join(e.parentPath, e.name));
    assert.equal(files.length, 13);
    for (const f of files) assert.match(readFileSync(f, "utf8"), /^# SPDX-FileCopyrightText: .*\n# SPDX-License-Identifier: GPL-2\.0-or-later\n/, f);
  });

  it("compiles and starts its activity with the film and the three rounds in order", { skip: skipCompile }, async () => {
    const bs = await loadBullshcript();
    const scripts = ScriptSet.fromDir(bs.api, FOLDER);
    assert.deepEqual([...scripts.errorsByPath], []);
    const activity = scripts.activity(WORLD);
    assert.deepEqual(activity.phases.map((p) => [p.name, p.slice]), PHASES.map((p) => [p, "prison"]));
    assert.equal(activity.start.startSlice, "prison");
    assert.equal(bs.api.fnv1(WORLD) >>> 0, 0x1f2f56ba, "its name is the group id of the phases' bundle");
  });
});

describe("Challenge of the Elders: a party plays it", { skip: skipReplay }, () => {
  it("through one of the client's weeks, from the film to the end, and another week with another seed", async () => {
    const seen = new Set();
    for (const seed of [1, 7, 23, 99, 1234, 55555]) {
      const run = await play({ seed });
      assert.deepEqual(run.phases, PHASES);
      assert.ok(run.completeAt && run.ended, `seed ${seed}: it ends`);
      const picked = run.bosses.map((b) => [factionOf(b.bundle), Number(b.row.at(-1))]);
      const week = weeks().find((w) => String(w.factions.map((f, i) => [f, w.bosses[i]])) === String(picked));
      assert.ok(week, `seed ${seed}: ${JSON.stringify(picked)} is a week of the client's`);
      seen.add(week.week);

      // Round by round: objective, line, film and the boss's line, the boss, his squads.
      const ends = run.events.filter((e) => e.row === "seq_round_end").map((e) => e.at);
      assert.equal(ends.length, 3);
      let from = run.events.find((e) => e.row === "phase_prison_angelfish_round1.round_1_objective._player_objective").at;
      run.bosses.forEach((boss, i) => {
        const fac = FACTIONS[picked[i][0]], n = picked[i][1];
        const round = run.events.filter((e) => e.at >= from && e.at <= ends[i]);
        const first = (row) => round.find((e) => e.row === row)?.at ?? assert.fail(`round ${i + 1}: no ${row}`);
        const line = n % 2 ? `seq_${fac}_boss` : `seq_${fac}_taken_boss`;
        const order = [`phase_prison_angelfish_round${i + 1}.round_${i + 1}_objective._player_objective`, i === 2 ? "seq_round_final" : `seq_round_${i + 1}`, `${fac}_intro._cinematic`, line, `sq_boss_${n}`, "seq_fade_in", "seq_roar"].map(first);
        assert.deepEqual(order, [...order].sort((a, b) => a - b), `round ${i + 1}: ${order}`);
        const held = round.find((e) => e.what === "temper" && e.row === boss.row);
        assert.deepEqual(held.temperaments, [fnv1("temper_freeze") >>> 0], "held still while the film runs");

        const others = round.filter((e) => e.what === "squad" && e !== boss);
        assert.ok(others.length && others.every((e) => new RegExp(`_squads_${n}\\[\\d+\\]$`).test(e.row) && e.bundle === boss.bundle), `round ${i + 1}: only his squads`);
        const times = Map.groupBy(others, (e) => e.row);
        assert.ok([...times.values()].every((t) => t.length >= 2), "they come again while he stands");
        const waves = [...new Set(others.map((e) => e.at))];
        assert.ok(waves[0] >= first("seq_fade_in"), "never before the film is over");
        assert.ok(waves.at(-1) <= boss.at + 1 + BOSS_LIVES + 4, "none once he has fallen");
        for (const e of [boss, ...others]) assert.ok(e.objective !== undefined && e.task >= 0, `${e.row} has orders`);
        from = ends[i];
      });
      const airlocks = run.events.filter((e) => /airlock_objective\._player_objective$/.test(e.row)).map((e) => e.row.split(".")[0]);
      assert.deepEqual([...new Set(airlocks)], PHASES.slice(2), "an airlock before rounds 2 and 3");
      assert.ok(run.events.some((e) => e.row === "seq_victory"));
    }
    assert.ok(seen.size >= 4, `weeks ${[...seen]}`);
  });

  it("with the week the host names, whatever the seed", async () => {
    for (const [week, seed] of [[0, 1], [5, 7], [15, 7]]) {
      const run = await play({ seed, week });
      assert.ok(run.completeAt && run.ended, `week ${week}: it ends`);
      const { factions, bosses } = weeks()[week];
      assert.deepEqual(run.bosses.map((b) => [factionOf(b.bundle), Number(b.row.at(-1))]), factions.map((f, i) => [f, bosses[i]]), `week ${week}`);
    }
  });

  it("the week comes with the host's hello", async () => {
    const said = [];
    const sidecar = new Sidecar({ write: (m) => said.push(m), logLua: true });
    const say = (m) => sidecar.line(JSON.stringify(m));
    await say({ type: "hello", proto: 1, build: "56578", activity: WORLD, bundles_path: bundlesFile, scripts_dir: FOLDER, tick_hz: 10, phase_index: 1, seed: 1, week: 5 });
    await say({ type: "start" });
    await say({ type: "player_spawned", key: "0" });
    for (let now = 1; now <= 100; now++) await say({ type: "tick", now });
    const weeksSaid = said.filter((m) => m.type === "log" && /arena_angelfish: week/.test(m.text)).map((m) => Number(m.text.match(/week\D+(\d+)/)[1]));
    assert.deepEqual(weeksSaid, [5]);
  });

  it("also when the client never says that a film is over, or it is skipped at once", async () => {
    for (const film of [Infinity, 0]) {
      const run = await play({ film });
      assert.ok(run.completeAt && run.ended, `film ${film}`);
      assert.equal(run.bosses.length, 3);
    }
    assert.ok(OURS.filmLimit > BOSS_LIVES, "the boss outlives no such film here: he may fall before it is given up on");
  });

  it("and a wipe in round 2 starts that round again with the same boss and no airlock", async () => {
    for (const wipe of [2, 30]) {
      const run = await play({ wipe });
      assert.ok(run.wipedAt && run.completeAt && run.ended);
      const again = run.bosses.map((b) => `${b.bundle}/${b.row}`);
      assert.equal(again.length, 4);
      assert.equal(again[1], again[2], "the same boss");
      const after = run.events.filter((e) => e.at >= run.wipedAt && e.at < run.bosses[2].at);
      assert.ok(!after.some((e) => /airlock/.test(e.row)), "the party is in the arena already");
    }
  });
});
