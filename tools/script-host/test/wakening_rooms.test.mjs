// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// The Wakening (act_moon_m7_selection, activity 211): the launch tubes' gates open and their room squads are watched for from
// the first phase (the goto to the launch tubes), not from the second (the way through Strength). A tester reported the doors
// staying shut and the rooms empty until the objective after the first one began. Stand-ins, ours: the volume of each room
// stands for the original's trigger, which the rows do not give. The text tests need nothing private; the replay needs the
// content export (D1_BUNDLES_DIR) and skips without it. Offline: the lab assist in a script replay. Not seen in game.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const SCRIPTS = resolve(HERE, "../../../ps4/scripts/56578");
const W = "act_moon_m7_selection";
const read = (f) => readFileSync(join(SCRIPTS, W, "es", W, W, f), "utf8");
const FIRST = "moon_m7_phase_launchtubes";
const SECOND = "moon_m7_phase_selection";

describe("script text", () => {
  it("the first phase opens the launch tubes' gates and starts the room watch before it waits on its goto", () => {
    const p = read(`${W}_mission1.esp`);
    const open = p.indexOf("enc_launchtubes_m7.open_doors()");
    const begin = p.indexOf("enc_launchtubes_m7.begin_tubes()");
    const wait = p.indexOf("sleep_until(sp_objective_goto.reached()");
    assert.ok(open > 0 && begin > open && wait > begin, "doors, then the watch, then the wait");
  });
  it("the second phase leaves the launch tubes alone and keeps Strength's gates and exploders", () => {
    const p = read(`${W}_mission2.esp`);
    assert.doesNotMatch(p, /^(encounter_handle enc_launchtubes_m7|\s+enc_launchtubes_m7\.)/m);
    assert.match(p, /enc_strength_m7\.open_doors\(\)/);
    assert.match(p, /enc_strength_m7\.place_exploders\(\)/);
  });
  it("the stand-in is labelled in the encounter header", () => {
    assert.match(read("enc_launchtubes_m7.es").replace(/\n# /g, " "), /Stand-in \(ours\): the volume of each room/);
  });
});

const exportPath = bundlesPathFor(W, process.env);
const skip = exportPath ? false : "no content export (set D1_BUNDLES_DIR)";
if (skip) console.log(`# skipped: ${skip}`);

describe("The Wakening on the content export", { skip }, () => {
  it("opens the launch tubes' gates and places the first room's squads before the second phase begins", async () => {
    const bs = await loadBullshcript();
    const bundles = readBundlesFile(exportPath);
    const names = new Map();
    for (const b of bundles.bundles) for (const r of b.rows) names.set(`${b.bundle}:${r.typeIndex}`, r.name);
    const synth = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, join(SCRIPTS, W)), bundles);
    const session = await ActivitySession.create({
      activity: W,
      assist: { kinds: new Set(["squad", "trigger", "interactable", "cinematic", "ready"]), seconds: 20 }, // ours
      bs,
      bundles,
      emit: () => undefined,
      incidents: IncidentTable.load(),
      phaseIndex: 0,
      scripts: synth.scripts,
    });
    const events = []; // in order: "phase:<name>", "door:<row>", "squad:<row>"
    const take = (out) => {
      for (const m of out) {
        if (m.type === "phase") events.push(`phase:${m.name}`);
        if (m.type !== "rows") continue;
        for (const c of m.changes) {
          const n = names.get(`${c.item.bundle}:${c.item.typeIndex}`);
          if (c.kind === "object" && c.state?.device?.position === 1) events.push(`door:${n}`);
          if (c.kind === "squad" && c.state?.objective) events.push(`squad:${n}`);
        }
      }
    };
    take(session.handle({ type: "start" }));
    take(session.handle({ key: "0", type: "player_spawned" }));
    for (let tick = 1; tick <= 1500 * session.tickHz; tick++) {
      const out = session.handle({ now: tick, type: "tick" });
      take(out);
      if (out.some((m) => m.type === "activity_complete")) break;
    }
    const at = (e) => events.indexOf(e);
    const second = at(`phase:${SECOND}`);
    assert.ok(at(`phase:${FIRST}`) >= 0 && second > at(`phase:${FIRST}`), "both phases begin, in order");
    for (const door of ["o_gate_intro", "o_gate_blocker", "o_gate_exit"]) {
      // o_gate_intro is also a Strength door; the launch tubes' own three are all sent before the second phase
      assert.ok(events.slice(0, second).includes(`door:${door}`), `${door} is opened before ${SECOND} begins`);
    }
    assert.ok(events.slice(0, second).includes("squad:sq_bowl_wizard_a"), "the first room's squads are placed before the second phase begins");
    // Strength's gates are open from the area load in a recording of the original
    assert.ok(!events.slice(0, second).some((e) => /sq_m7_exploder/.test(e)), "Strength's exploders still wait for the second phase");
    assert.ok(events.slice(second).some((e) => e === "door:o_gate_rush"), "Strength's gates open with the second phase");
  });
});

describe("The Wakening's Soul of Crota", () => {
  it("is placed as the boss phase starts and waited on only after the arena squads, by a reported death", () => {
    const p = read(`${W}_mission4.esp`);
    const place = p.indexOf("enc_selection_m7.place_soul()");
    assert.ok(place > 0 && place < p.indexOf("sleep_until(pt_crota.is_triggered())"));
    const arena = read("enc_selection_m7.es").split("script sc_arena():")[1].split("def arena_cleared")[0];
    assert.doesNotMatch(arena, /place_oversoul/);
    const wizard = arena.indexOf("sq_arena_a_wizard_a");
    assert.ok(wizard >= 0 && wizard < arena.indexOf("oversoul_dead()"));
    assert.match(readFileSync(join(SCRIPTS, W, "es", W, `${W}_oversoul.esu`), "utf8"), /return sq_oversoul\.was_reported_alive\(\) and sq_oversoul\.alive_count\(\) == 0/);
  });

  it("replays with him standing before the arena squads and the mission still completing, with no row settings", { skip }, async () => {
    const bs = await loadBullshcript();
    const bundles = readBundlesFile(exportPath);
    const names = new Map();
    for (const b of bundles.bundles) for (const r of b.rows) names.set(`${b.bundle}:${r.typeIndex}`, r.name);
    const synth = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, join(SCRIPTS, W)), bundles);
    const session = await ActivitySession.create({
      activity: W,
      assist: { kinds: new Set(["squad", "trigger", "interactable", "cinematic", "ready"]), seconds: 20 }, // ours
      bs,
      bundles,
      emit: () => undefined,
      incidents: IncidentTable.load(),
      phaseIndex: 0,
      scripts: synth.scripts,
    });
    const squads = [];
    let done = false;
    const take = (out) => {
      for (const m of out) {
        if (m.type === "activity_complete") done = true;
        if (m.type === "rows") for (const c of m.changes) if (c.kind === "squad") squads.push(names.get(`${c.item.bundle}:${c.item.typeIndex}`));
      }
    };
    take(session.handle({ type: "start" }));
    take(session.handle({ key: "0", type: "player_spawned" }));
    for (let tick = 1; tick <= 1500 * session.tickHz && !done; tick++) take(session.handle({ now: tick, type: "tick" }));
    const soul = squads.indexOf("sp_specops_oversoul.sq_oversoul");
    assert.ok(soul >= 0 && soul < squads.indexOf("sq_arena_a_wizard_a"), "he is placed before the Wakers");
    assert.ok(done, "the mission completes");
  });
});
