// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// Kings of Decay's lookout has its lure and its Taken effects, the follow-up squads come after Tsugoth, and the mission's three lines are said.
// Played with a stand-in client: with the lure's spot reported, never reported, and after a team wipe.
// Offline: nothing here says how it plays in game.

import assert from "node:assert/strict";
import { dirname, join, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";
import { clientReporter } from "../tools/test-support/client_reports.mjs";

const SCRIPTS = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578");
const WORLD = "quest_sightline";
const content = bundlesPathFor(WORLD, process.env);
const skip = !findBullshcript() ? "no built BullShcript checkout" : !content ? "no content export (set D1_BUNDLES_DIR)" : false;

// steps: { second: trigger row name or "hard_wipe" }. The run's events: [second, row name, what], what = "placed", "said", a position, or "gone".
async function play({ phaseIndex, steps = {}, only, seconds = 900 }) {
  const bs = await loadBullshcript();
  const bundles = readBundlesFile(content);
  const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, join(SCRIPTS, WORLD)), bundles);
  const session = await ActivitySession.create({ activity: WORLD, bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex, scripts });
  const client = clientReporter(session, bundles, { fall: 15, ...(only ? { only } : {}) });
  const rows = bundles.bundles.flatMap((b) => b.rows.map((r) => ({ ...r, bundle: b.bundle })));
  const nameOf = (item, typeId) => rows.find((r) => r.bundle >>> 0 === item.bundle >>> 0 && r.typeId === typeId && r.typeIndex === item.typeIndex)?.name;
  const events = [];
  const phases = {};
  const last = new Map();
  let now = 0, doneAt;
  const note = (name, what, id = what) => {
    if (last.get(name) === id) return;
    last.set(name, id);
    events.push([now, name, what]);
  };
  const take = (out) => {
    for (const m of out) {
      if (m.type === "phase") phases[m.name] ??= now;
      if (m.type === "activity_complete" || m.type === "ended") doneAt ??= now;
      for (const c of m.type === "rows" ? m.changes : []) {
        if (c.kind === "squad" && c.state.bodies > 0 && c.state.placedAt !== undefined) note(nameOf(c.item, 1), "placed", c.state.placedAt);
        if (c.kind === "sequence" && c.state.playing) note(nameOf(c.item, 5), "said", c.state.playing.id);
        if (c.kind === "object" && c.state.present === false) note(nameOf(c.item, 4), "gone");
        else if (c.kind === "object" && c.state.device) note(nameOf(c.item, 4), Math.round(c.state.device.position * 100) / 100);
      }
    }
    client.observe(out);
  };
  take(session.handle({ type: "start" }));
  take(session.handle({ key: "0", type: "player_spawned" }));
  const hz = session.tickHz ?? 10;
  for (let i = 1; i <= seconds * hz && doneAt === undefined; i++) {
    now = i / hz;
    take(session.handle({ now: i, type: "tick" }));
    const step = steps[now];
    if (step === "hard_wipe") take([...session.handle({ type: "hard_wipe" }), ...session.handle({ key: "0", type: "player_spawned" })]);
    else if (step) {
      const row = rows.find((r) => r.name === step);
      take(session.handle({ bundle: row.bundle, type: "trigger", type_index: row.typeIndex }));
    }
  }
  const at = (name, what) => events.filter((e) => e[1] === name && e[2] === what).map((e) => e[0]);
  return { at, doneAt, events, phases };
}
// Up to 1.5 s late: the party is ready about a second after the start, and a phase looks at its conditions in steps.
const near = (a, b, text) => assert.ok(a >= b - 0.01 && a <= b + 2.5, `${text}: ${a}, not about ${b}`);
const LURE = "command_lookout_phase.lure_object";
const SPOT = "command_lookout_phase.lure_trigger";

describe("Kings of Decay's lookout and lines", { skip }, () => {
  it("the fight starts as the party comes near the lure, which leaves", async () => {
    const run = await play({ phaseIndex: 2, steps: { 20: SPOT } });
    near(run.at("wave_1_squads[0]", "placed")[0], 20, "the first wave");
    near(run.at(LURE, 1)[0], 20, "the lure leaves");
    near(run.at(LURE, "gone").at(-1), 23.5, "the lure is taken away");
    assert.ok(run.doneAt, "the mission ends");
  });

  it("a spot that is never reported holds the fight for 60 s and no longer", async () => {
    const run = await play({ phaseIndex: 2 });
    near(run.at("wave_1_squads[0]", "placed")[0], 60, "the first wave");
    assert.ok(run.doneAt, "the mission ends");
  });

  it("after a team wipe the lure and the waves come again and the mission ends", async () => {
    const run = await play({ phaseIndex: 2, steps: { 20: SPOT, 30: "hard_wipe", 45: SPOT } });
    const waves = run.at("wave_1_squads[0]", "placed");
    assert.equal(waves.length, 2, "placed again after the wipe");
    near(waves[1], 45, "the first wave, again");
    assert.equal(run.at(LURE, 1).length, 2, "the lure leaves again");
    assert.ok(run.doneAt, "the mission ends");
  });

  it("the Taken effect stands during the fight and goes out with the Echo, and the last line follows", async () => {
    const run = await play({ phaseIndex: 2, steps: { 20: SPOT } });
    near(run.at("taken_fx_object", 0.9)[0], 20, "the effect");
    const boss = run.at("boss_squad", "placed")[0];
    near(run.at("shade_spawner_object", 1)[0], boss, "his spawner");
    const out = run.at("taken_fx_object", 0)[0];
    assert.ok(out >= boss + 15, "not before the Echo is dead");
    near(run.at("dialog_30_10_sequence", "said")[0], out + 1.8, "the last line");
  });

  it("the first line is said 2.9 s after the start, the second after Tsugoth, and then the follow-up squads come", async () => {
    const run = await play({ phaseIndex: 0, steps: { 5: "command_entrance_phase.command_trigger" } });
    near(run.at("dialog_20_10_sequence", "said")[0], 2.9, "the first line");
    const dead = run.at("taken_fx_objects[1]", 0)[0];
    assert.ok(dead >= 15, "Tsugoth's effect goes out with him");
    near(run.at("dialog_20_15_sequence", "said")[0], dead, "the second line");
    for (const name of ["followup_turret_squad", "followup_encounter._squad[0]", "followup_encounter._squad[1]"]) near(run.at(name, "placed")[0], dead, name);
    assert.ok(run.at("taken_fx_objects[0]", 0)[0] >= dead + 15, "their effect goes out with them");
    for (const line of ["dialog_20_10_sequence", "dialog_20_15_sequence"]) assert.equal(run.at(line, "said").length, 1, `${line} once`);
  });

  it("follow-up squads the client never reports do not hold the step", async () => {
    const run = await play({ phaseIndex: 0, only: (row) => !row.name.startsWith("followup_"), seconds: 200 });
    assert.ok(run.phases.command_entrance_phase < 100, `the next step at ${run.phases.command_entrance_phase}`);
  });
});
