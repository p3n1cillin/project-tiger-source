// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// The Ruling House (mission_pact): the refinery's servitor comes, nothing waits on it, and the mission's lines follow the right one of the
// two servitors. Three bundles have a squad named sq_fallen_servitor. Offline and synthetic: nothing here says that it stands or that a
// line is heard in game. Needs BullShcript and the private content export.

import assert from "node:assert/strict";
import { dirname, join, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";

const SCRIPTS = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578");
const W = "mission_pact";
const [MISSION, SHORE, REFINERY, COMMAND] = [0x0f0a7e94, 0x99f4fbfa, 0x61b048de, 0x66c01eb9];
// As the host starts a story mission's scripts: a squad reported alive and then at 0 for 3 s is dead, whatever kill came with it.
process.env.D1_AH_SCRIPTS_SQUAD_COUNTS = "1";
const SERVITOR = "sq_fallen_servitor";
const FIGHT = ["sq_fallen_strike01", "sq_hive_strike01", "sq_hive_strike02", "sq_hive_pod01", "sq_hive_runners01", "sq_fallen_pod01", "sq_hive_guards01", "sq_fallen_guards01"];
const FIRST = ["servitor_a_done_dialog", "refinery_enter_dialog", "refinery_mid_dialog", "servitor_b_approach_dialog"];
const SECOND = ["servitor_b_done_dialog", "refinery_exit_dialog", "rocketyard_enter_dialog", "rocketyard_exit_dialog", "command_enter_dialog", "seq_m_cue3"];
const skip = !findBullshcript() ? "no built BullShcript checkout (set D1_BULLSHCRIPT_DIR)" : !bundlesPathFor(W, process.env) ? "no content export (set D1_BUNDLES_DIR)" : false;
if (skip) console.log(`# The Ruling House replay skipped: ${skip}`);

// events: [second, "trigger" | "alive" | "dead", bundle, row]. Answers the script second each sequence was first played and stopped, the
// refinery's servitor was placed, and each phase began.
async function play(events, { seconds = 60, phaseIndex = 1 } = {}) {
  const bs = await loadBullshcript();
  const bundles = readBundlesFile(bundlesPathFor(W, process.env));
  const synth = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, join(SCRIPTS, W)), bundles);
  const session = await ActivitySession.create({ activity: W, bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex, scripts: synth.scripts });
  const rowsOf = (bundle) => bundles.bundles.find((b) => b.bundle >>> 0 === bundle).rows;
  const seen = { played: {}, stopped: {}, servitor: undefined, phases: {} };
  const take = (out) => {
    for (const m of out) {
      if (m.type === "phase") seen.phases[m.name] ??= session.runtime.now;
      for (const c of m.type === "rows" ? m.changes : []) {
        const bundle = c.item.bundle >>> 0;
        if (c.kind === "sequence" && bundle === MISSION) {
          const name = rowsOf(MISSION).find((r) => r.typeId === 5 && r.typeIndex === c.item.typeIndex).name;
          if (c.state.playing) seen.played[name] ??= session.runtime.now;
          else if (seen.played[name] !== undefined) seen.stopped[name] ??= session.runtime.now;
        }
        if (c.kind === "squad" && bundle === REFINERY && c.state.bodies > 0 && rowsOf(REFINERY).find((r) => r.typeId === 1 && r.typeIndex === c.item.typeIndex)?.name === SERVITOR) seen.servitor ??= session.runtime.now;
      }
    }
  };
  take(session.handle({ type: "start" }));
  take(session.handle({ key: "0", type: "player_spawned" }));
  for (let tick = 1; tick <= seconds * session.tickHz; tick++) {
    take(session.handle({ now: tick, type: "tick" }));
    for (const [at, what, bundle, name] of events) {
      if (tick !== at * session.tickHz) continue;
      const row = { bundle, type_index: rowsOf(bundle).find((r) => r.name === name).typeIndex };
      take(session.handle(what === "trigger" ? { type: "trigger", ...row } : { type: "squad_alive", count: what === "alive" ? 1 : 0, ...row }));
    }
  }
  return seen;
}

const near = (at, want, what) => assert.ok(at >= want && at <= want + 1.5, `${what}: ${at}, not about ${want}`);
const fight = (from, to) => FIGHT.flatMap((n) => [[from, "alive", REFINERY, n], [to, "dead", REFINERY, n]]);

describe("The Ruling House, its servitors (replay, assist off)", { skip }, () => {
  it("the cave's goal is done with its servitor, whoever else still stands", async () => {
    const cave = ["sq_fallen_cave02", "sq_fallen_cave03", "sq_hive_cave_left01", "sq_hive_cave_right01", "sq_fallen_cave04a", "sq_fallen_cave04b"];
    const events = [[5, "trigger", SHORE, "pt_cave_spawn"], ...[SERVITOR, ...cave].map((n) => [12, "alive", SHORE, n])];
    const without = await play(events, { phaseIndex: 0, seconds: 50 });
    assert.equal(without.phases.phase_refinery, undefined, "the servitor still stands");
    const seen = await play([...events, [30, "dead", SHORE, SERVITOR]], { phaseIndex: 0, seconds: 50 });
    assert.ok(seen.phases.phase_refinery > 30, `the refinery's phase: ${seen.phases.phase_refinery}`);
  });

  it("the refinery's servitor stands there from the start", async () => {
    const seen = await play([], { seconds: 30 });
    assert.ok(seen.servitor < 15, `the servitor: ${seen.servitor}`);
  });

  it("its death ends the fight, not the others'", async () => {
    const seen = await play([...fight(10, 20), [10, "alive", REFINERY, SERVITOR], [40, "dead", REFINERY, SERVITOR]], { seconds: 60 });
    near(seen.phases.phase_command, 44, "the next phase");
  });

  it("the first lines follow the shore's servitor, the next ones the refinery's", async () => {
    const seen = await play([
      [10, "alive", SHORE, SERVITOR], [15, "dead", SHORE, SERVITOR], [20, "trigger", REFINERY, "pt_servitor_spawn"],
      [22, "alive", REFINERY, SERVITOR], [40, "dead", REFINERY, SERVITOR],
    ]);
    for (const n of FIRST) near(seen.played[n], 15.7, n);
    near(seen.stopped.grotto_enter_dialog, 15.7, "the grotto's line stops");
    // of a squad placed here, a count of 0 with no kill is taken 3 s later
    for (const n of SECOND) near(seen.played[n], 44.7, n);
    near(seen.stopped.servitor_b_approach_dialog, 44.7, "the approach's line stops");
  });

  it("the command centre's servitor starts none of them", async () => {
    const seen = await play([[10, "alive", COMMAND, SERVITOR], [15, "dead", COMMAND, SERVITOR]], { seconds: 25 });
    assert.deepEqual([...FIRST, ...SECOND].filter((n) => seen.played[n] !== undefined), []);
  });
});
