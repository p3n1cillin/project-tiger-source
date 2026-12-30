// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// A Kell Rising (mission_pursuit): Skolas stands twice, on the cliff and again in the thieves' den, each time a squad of its own. The den's
// was placed and never taken away. It goes when the party crosses the den's flee volume, or when the mesa's captain is dead; the ledge's
// skiff flies off by itself. Offline and synthetic: nothing here says that he leaves in game. Needs BullShcript and the private content export.

import assert from "node:assert/strict";
import { dirname, join, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";

const SCRIPTS = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578");
const W = "mission_pursuit";
const DEN = 0xa4930efa;
const skip = !findBullshcript() ? "no built BullShcript checkout (set D1_BULLSHCRIPT_DIR)" : !bundlesPathFor(W, process.env) ? "no content export (set D1_BUNDLES_DIR)" : false;
if (skip) console.log(`# Skolas leaves the den replay skipped: ${skip}`);

// As the host starts a story mission's scripts: no row settings, but what a script removes leaves the game (#1853).
const ENV = { D1_AH_SCRIPTS_SQUAD_GENERATION: "", D1_AH_SCRIPTS_HOP_ONS: "", D1_AH_SCRIPTS_OBJECT_STATES: "", D1_AH_SCRIPTS_CARRIERS: "",
  D1_AH_SCRIPTS_SQUAD_LEAVES: "1", D1_AH_SCRIPTS_NAMED_SQUADS: "1", D1_AH_SCRIPTS_MEMBER_STATES: "1" };

const SQUAD = "skolas_squad";
const MEMBER = "skolas_squad__skolas";
const PILOT = "ledge_skiff_squad__pilot";
const CAPTAIN = "mesa_captain_spear_squad";

// events: [second, "trigger" | "alive" | "dead", row name in the den]. Answers, for Skolas and the skiff's pilot, the script second each was
// sent standing (`up`) and then sent away (`gone`).
async function play(events, seconds = 120) {
  const was = Object.keys(ENV).map((k) => [k, process.env[k]]);
  Object.assign(process.env, ENV);
  try {
    const bs = await loadBullshcript();
    const bundles = readBundlesFile(bundlesPathFor(W, process.env));
    const synth = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, join(SCRIPTS, W)), bundles);
    const session = await ActivitySession.create({ activity: W, bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex: 2, scripts: synth.scripts });
    const rows = bundles.bundles.find((b) => b.bundle >>> 0 === DEN).rows;
    const index = (name) => rows.find((r) => r.name === name).typeIndex;
    const seen = { [SQUAD]: {}, [MEMBER]: {}, [PILOT]: {} };
    const take = (out) => {
      for (const c of out.flatMap((m) => (m.type === "rows" ? m.changes : []))) {
        const name = c.item.bundle >>> 0 === DEN && Object.keys(seen).find((n) => index(n) === c.item.typeIndex);
        if (!name) continue;
        const stands = c.kind === "squad" ? c.state.named === true || c.state.bodies > 0 : c.state.placed === true;
        const at = seen[name];
        if (stands) Object.assign(at, { up: at.up ?? session.runtime.now, gone: undefined });
        else if (at.up !== undefined) at.gone ??= session.runtime.now;
      }
    };
    take(session.handle({ type: "start" }));
    take(session.handle({ key: "0", type: "player_spawned" }));
    for (let tick = 1; tick <= seconds * session.tickHz; tick++) {
      take(session.handle({ now: tick, type: "tick" }));
      for (const [at, what, name] of events) {
        if (tick !== at * session.tickHz) continue;
        const row = { bundle: DEN, type_index: index(name) };
        take(session.handle(what === "trigger" ? { type: "trigger", ...row } : { type: "squad_alive", count: what === "alive" ? 1 : 0, ...row }));
      }
    }
    return seen;
  } finally {
    was.forEach(([k, v]) => (v === undefined ? delete process.env[k] : (process.env[k] = v)));
  }
}

const INTRO = [[10, "trigger", "intro_spawn_player_trigger"], [12, "alive", SQUAD]];
const near = (at, want, what) => assert.ok(at >= want && at <= want + 3, `${what}: ${at}, not about ${want}`);

describe("A Kell Rising, Skolas leaves the den (replay, assist off)", { skip }, () => {
  it("stands from the intro trigger until the flee volume is crossed, then his squad and he are taken away", async () => {
    const seen = await play([...INTRO, [40, "trigger", "skolas_flee_player_trigger"]]);
    for (const n of [SQUAD, MEMBER]) {
      near(seen[n].up, 10, `${n} stands`);
      near(seen[n].gone, 40, `${n} goes`);
    }
  });
  it("goes when the mesa's captain is dead, for a party that never crosses it", async () => {
    const seen = await play([...INTRO, [15, "alive", CAPTAIN], [50, "dead", CAPTAIN]]);
    // the shared wait takes a squad for dead 3 s after its count is 0
    for (const n of [SQUAD, MEMBER]) near(seen[n].gone, 52, `${n} goes`);
  });
  it("stays while neither has happened", async () => {
    const seen = await play([...INTRO, [15, "alive", CAPTAIN]], 90);
    for (const n of [SQUAD, MEMBER]) assert.ok(seen[n].up !== undefined && seen[n].gone === undefined, `${n} still stands`);
  });
  it("the ledge's skiff is taken away after its flight, whatever Skolas does", async () => {
    const seen = await play(INTRO);
    near(seen[PILOT].up, 10, "the skiff comes");
    assert.ok(seen[PILOT].gone > seen[PILOT].up + 12, `the skiff goes (${seen[PILOT].gone})`);
  });
});
