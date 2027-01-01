// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// A Kell Rising (mission_pursuit): Skolas stands twice, on the cliff and again in the thieves' den, each time a squad of its own. The den's
// was placed and never taken away. It goes when the party crosses the den's flee volume, or when the mesa's captain is dead; the ledge's
// skiff flies off by itself. On the cliff he goes at that flee volume, before the party can leave the area. At a flee volume he runs first:
// his flee performance starts, and he is taken away 5 s later. All with and without the row settings, which our servers give every activity
// (D1_AH_HARD_WIPE_EVERYWHERE).
// Offline and synthetic: nothing here says that he leaves in game. Needs BullShcript and the private content export.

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
const CLIFF = 0x53a9d3d7;
const skip = !findBullshcript() ? "no built BullShcript checkout (set D1_BULLSHCRIPT_DIR)" : !bundlesPathFor(W, process.env) ? "no content export (set D1_BUNDLES_DIR)" : false;
if (skip) console.log(`# Skolas leaves the den replay skipped: ${skip}`);

// As the host starts a story mission's scripts: no row settings, but what a script removes leaves the game (#1853).
const ENV = { D1_AH_SCRIPTS_SQUAD_GENERATION: "", D1_AH_SCRIPTS_HOP_ONS: "", D1_AH_SCRIPTS_OBJECT_STATES: "", D1_AH_SCRIPTS_CARRIERS: "",
  D1_AH_SCRIPTS_SQUAD_LEAVES: "1", D1_AH_SCRIPTS_NAMED_SQUADS: "1", D1_AH_SCRIPTS_MEMBER_STATES: "1" };
const ROWS = { ...ENV, D1_AH_SCRIPTS_SQUAD_GENERATION: "1", D1_AH_SCRIPTS_HOP_ONS: "1", D1_AH_SCRIPTS_OBJECT_STATES: "1", D1_AH_SCRIPTS_CARRIERS: "1" };

const SQUAD = "skolas_squad";
const MEMBER = "skolas_squad__skolas";
const PILOT = "ledge_skiff_squad__pilot";
const FLEE = "skolas_flee_performance";
const ESCAPE = 0xd5b8056c; // captain_rifle_ultra_escape in the content
const CAPTAIN = "mesa_captain_spear_squad";

// events: [second, "trigger" | "alive" | "dead", row name in the area's bundle or the mission's own]. Answers, for Skolas and the skiff's
// pilot, the script second each was sent standing (`up`) and then sent away (`gone`).
async function play(events, { env = ENV, seconds = 120, area = DEN, phaseIndex = 2 } = {}) {
  const was = Object.keys(ENV).map((k) => [k, process.env[k]]);
  Object.assign(process.env, env);
  try {
    const bs = await loadBullshcript();
    const bundles = readBundlesFile(bundlesPathFor(W, process.env));
    const synth = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, join(SCRIPTS, W)), bundles);
    const session = await ActivitySession.create({ activity: W, bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex, scripts: synth.scripts });
    const rowsOf = (bundle) => bundles.bundles.find((b) => b.bundle >>> 0 === bundle).rows;
    const rows = rowsOf(area);
    const own = bs.api.fnv1(W) >>> 0;
    const index = (name) => rows.find((r) => r.name === name)?.typeIndex;
    const seen = { [SQUAD]: {}, [MEMBER]: {}, [PILOT]: {}, [FLEE]: {} };
    const take = (out) => {
      for (const c of out.flatMap((m) => (m.type === "rows" ? m.changes : []))) {
        const name = c.item.bundle >>> 0 === area && Object.keys(seen).find((n) => index(n) === c.item.typeIndex);
        if (!name) continue;
        if (c.kind === "machine") {
          if (c.state.performance?.name >>> 0 === ESCAPE) seen[name].at ??= session.runtime.now;
          continue;
        }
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
      for (const [when, what, name] of events) {
        if (tick !== when * session.tickHz) continue;
        const at = index(name);
        const row = at === undefined ? { bundle: own, type_index: rowsOf(own).find((r) => r.name === name).typeIndex } : { bundle: area, type_index: at };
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

for (const [settings, env] of [["", ENV], [", with the row settings", ROWS]]) {
  describe(`A Kell Rising, Skolas leaves (replay, assist off)${settings}`, { skip }, () => {
    it("the den: stands from the intro trigger until the flee volume is crossed, then his squad and he are taken away", async () => {
      const seen = await play([...INTRO, [40, "trigger", "skolas_flee_player_trigger"]], { env });
      for (const n of [SQUAD, MEMBER]) {
        near(seen[n].up, 10, `${n} stands`);
        near(seen[n].gone, 45, `${n} goes`);
      }
      near(seen[FLEE].at, 40, "he runs");
    });
    it("the den: goes when the mesa's captain is dead, for a party that never crosses it", async () => {
      const seen = await play([...INTRO, [15, "alive", CAPTAIN], [50, "dead", CAPTAIN]], { env });
      // the shared wait takes a squad for dead 3 s after its count is 0
      for (const n of [SQUAD, MEMBER]) near(seen[n].gone, 52, `${n} goes`);
      assert.equal(seen[FLEE].at, undefined, "nobody sent him running");
    });
    it("the den: stays while neither has happened", async () => {
      const seen = await play([...INTRO, [15, "alive", CAPTAIN]], { env, seconds: 90 });
      for (const n of [SQUAD, MEMBER]) assert.ok(seen[n].up !== undefined && seen[n].gone === undefined, `${n} still stands`);
    });
    it("the den: the ledge's skiff is taken away after its flight, whatever Skolas does", async () => {
      const seen = await play(INTRO, { env });
      near(seen[PILOT].up, 10, "the skiff comes");
      assert.ok(seen[PILOT].gone > seen[PILOT].up + 12, `the skiff goes (${seen[PILOT].gone})`);
    });
    it("the cliff: his squad and he are taken away as the flee volume there is crossed", async () => {
      const seen = await play([[3, "alive", SQUAD], [10, "trigger", "phase_dock_main.skolas_trigger_volume_objective._player_trigger"], [30, "trigger", "skolas_flee_player_trigger"]],
        { env, area: CLIFF, phaseIndex: 1, seconds: 60 });
      for (const n of [SQUAD, MEMBER]) {
        near(seen[n].up, 0, `${n} stands`);
        near(seen[n].gone, 35, `${n} goes`);
      }
      near(seen[FLEE].at, 30, "he runs");
    });
  });
}
