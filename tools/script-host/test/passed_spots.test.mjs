// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// "Objectives take a minute": an objective whose waypoint lies outside the volume it waits for went on only after its 180 s when the party
// walked on without touching that volume (#1995). It now also ends once a spot further on was passed. The phases are replayed on the
// content export (D1_BUNDLES_DIR; skips without it). Offline: nothing here says a mission works in game.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";

const SCRIPTS = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578");
const noExport = (world) => !findBullshcript() ? "no built BullShcript checkout (set D1_BULLSHCRIPT_DIR)" : !bundlesPathFor(world) && `D1_BUNDLES_DIR is not set to the content export folder holding ${world}.json`;

async function play(world, phase) {
  const bs = await loadBullshcript();
  const bundles = readBundlesFile(bundlesPathFor(world));
  const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, join(SCRIPTS, world)), bundles);
  const s = await ActivitySession.create({ activity: world, bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex: phase - 1, scripts, assist: { kinds: new Set(["ready"]), seconds: 1 } });
  assert.deepEqual(s.loaded().compile_errors, []);
  const rows = bundles.bundles.flatMap((b) => b.rows.map((r) => ({ ...r, bundle: b.bundle })));
  s.handle({ type: "start" });
  s.handle({ key: "0", type: "player_spawned" });
  return {
    main: () => s.runtime.debugSnapshot().threads.find((t) => t.name === "main")?.waitingOn ?? "",
    run: (seconds) => { for (let i = 0; i < seconds * s.tickHz; i++) s.handle({ now: s.ticks + 1, type: "tick" }); },
    tell: (type, name, more) => {
      const r = rows.find((x) => x.name === name) ?? assert.fail(`a row ${name}`);
      s.handle({ type, bundle: r.bundle, type_index: r.typeIndex, ...more });
    },
  };
}

describe("a spot passed by further on ends the objective", () => {
  // world, phase, what its script waits for, the row that tells of a spot further on
  for (const [world, phase, waits, row] of [
    ["mission_pact", 1, /obj_m7_o1a/, "phase_hive_shore.pm_obj_m7_o1a_fallback"],
    ["mission_pact", 1, /obj_m7_o1a/, "pt_cave_spawn"],
    ["act_mars_m07_lowergarden", 4, /past_pit/, "pt_stair"],
    ["act_mars_m01_valley", 2, /pt_dunes/, "phase_plains_intro.pt_control_near"],
    ["act_mars_m06_subway", 6, /at_first_gate/, "pt_warpgate1"],
    ["mission_omen", 4, /wall_entered/, "pt_start_rocksteady_retreat"],
    ["strike_oath", 6, /pt_bossdoor/, "phase_gotoboss.pm_bossroom"],
  ]) {
    it(`${world} phase ${phase}: ${row}`, { skip: noExport(world) }, async () => {
      const w = await play(world, phase);
      w.run(25);
      assert.match(w.main(), waits, "held while nobody got anywhere");
      const monitor = /(^|\.)pm_/.test(row);
      w.tell(monitor ? "player_monitor" : "trigger", row, monitor ? { count: 1 } : { key: "0" });
      if (monitor) w.tell("player_monitor", row, { count: 0 });
      w.run(3);
      assert.doesNotMatch(w.main(), waits);
    });
  }

  it("every objective whose waypoint is outside its volume has such a spot, or is listed here", () => {
    const LEFT = [
      "act_cosmo_m1_dome_a_mission1.esp obj_m1_o1a", // behind it is a door only the next step opens
      "quest_screw_dlc01_mission2.esp trigger_volume_objective", // nothing says which of the temple's spots lies behind it
    ];
    const bare = [];
    for (const f of readdirSync(SCRIPTS, { recursive: true }).filter((x) => /\.(es|esp)$/.test(x))) {
      for (const [, spot] of readFileSync(join(SCRIPTS, f), "utf8").matchAll(/sleep_until_timeout\(([\w.]+)\(\), 180\)  # ours: the waypoint is outside/g)) bare.push(`${f.split(/[\\/]/).at(-1)} ${spot.split(".")[0]}`);
    }
    assert.deepEqual(bare.sort(), LEFT);
  });
});

describe("The lines of the rupture", () => {
  it("come when the thrall stop pouring out, not at the first group that falls", () => {
    const text = readFileSync(join(SCRIPTS, "mission_omen/es/mission_omen/mission_omen/bundle_14d44d70.es"), "utf8");
    const mark = /contain_done = true\n    (seq_at_\w+) = true/.exec(text)?.[1] ?? assert.fail("no mark at the end of the pouring");
    for (const line of ["_seq_forget_about_thrall", "_seq_get_through_reminder"]) assert.match(text, new RegExp(`sleep_until\\(${mark}\\)\\n    sleep\\([\\d.]+\\)\\n    \\w+\\.${line}\\.cue_start`));
  });
});
