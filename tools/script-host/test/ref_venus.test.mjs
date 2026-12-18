// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// The Venus missions follow the 56578 reference scripts: order of objectives, lines, objects and squads, and the waits between.
// Offline replays on the private content export (D1_BUNDLES_DIR) with synthetic assists; they skip without it. Nothing here says
// a door opens or a squad stands in game.

import assert from "node:assert/strict";
import { dirname, join, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const SCRIPTS = resolve(HERE, "../../../ps4/scripts/56578");
const skipFor = (world) => (bundlesPathFor(world, process.env) ? false : "no content export (set D1_BUNDLES_DIR)");

export async function replay(world, seconds) {
  const bs = await loadBullshcript();
  const bundles = readBundlesFile(bundlesPathFor(world, process.env));
  const synth = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, join(SCRIPTS, world)), bundles);
  const session = await ActivitySession.create({
    activity: world,
    assist: { kinds: new Set(["squad", "trigger", "interactable", "cinematic", "ready"]), seconds: 20 }, // ours
    bs,
    bundles,
    emit: () => undefined,
    incidents: IncidentTable.load(),
    phaseIndex: 0,
    scripts: synth.scripts,
  });
  const logs = [];
  const record = (list, t) => {
    for (const m of list) if (m.type === "log") logs.push({ t: t / session.tickHz, text: m.text });
  };
  record([...session.handle({ type: "start" }), ...session.handle({ key: "0", type: "player_spawned" })], 0);
  for (let tick = 1; tick <= seconds * session.tickHz; tick++) record(session.handle({ now: tick, type: "tick" }), tick);
  return logs;
}

// first time a log line matches, in script seconds
const at = (logs, re, from = 0) => {
  const l = logs.find((x) => x.t >= from && re.test(x.text));
  assert.ok(l, `a log for ${re}`);
  return l.t;
};
const obj = (name, what) => new RegExp(`${name}\\._player_objective t32#\\d+ player objective ${what}`);
const seq = (name, what) => new RegExp(`^lua ${name} t5#\\d+ sequence ${what}`);
const inOrder = (times, what) => assert.deepEqual(times, [...times].sort((a, b) => a - b), what);
const near = (a, b, what) => assert.ok(Math.abs(a - b) < 0.5, `${what}: ${a} vs ${b}`);

const M07 = "act_venus_m07_northern_tides";
describe("Eye of a Gatelord follows the reference", { skip: skipFor(M07) }, () => {
  it("the node is used before its scan clears, the pillar is held 7 s before the boss, the outro waits 6, 1, 4 s", async () => {
    const logs = await replay(M07, 900);
    const begin = at(logs, obj("pf_vex_node01", "incoming"));
    const lines = [at(logs, seq("md_vn07_010_25", "play")), at(logs, seq("md_vn07_010_30", "play"))];
    const stopped = at(logs, seq("md_vn07_010_25", "stopped"));
    inOrder([begin, ...lines, stopped, at(logs, obj("pf_vex_node01", "complete")), at(logs, seq("md_vn07_010_50", "play"))], "scan: lines run while it is up, stop at the use");
    near(at(logs, seq("md_vn07_010_50", "play")) + 5, at(logs, obj("pf_goto_northern_tides", "incoming")) - 0.3, "5 s after the last line");
    inOrder([at(logs, seq("md_vn07_020_10", "play")), at(logs, obj("pf_goto_northern_tides", "incoming")), at(logs, seq("md_vn07_020_10", "stopped"))], "the line runs while the goto is up");
    assert.ok(at(logs, seq("venus_m07_music_cue2", "play")) <= at(logs, obj("pf_ascend_steps", "incoming")), "the music with the ascent");
    const held = at(logs, /pf_boss_pillar\.held\(\) after/);
    near(at(logs, obj("pf_summon_gatekeeper", "complete")), held + 7, "the summon completes 7 s after the pillar is held");
    inOrder([at(logs, /set_switch_mask\(7\)/), at(logs, obj("pf_summon_gatekeeper", "cleared")), at(logs, seq("md_vn07_020_80", "play")), at(logs, obj("pf_kill_gatekeeper", "incoming"))], "summon, line, kill");
    const kill = at(logs, obj("pf_kill_gatekeeper", "cleared"));
    const stop = at(logs, seq("venus_m07_music_cue2", "stopped"), kill);
    near(stop, kill + 6, "the music stops 6 s after the kill");
    near(at(logs, seq("md_vn07_020_120", "play")), stop + 1, "1 s later the first line");
    near(at(logs, seq("md_vn07_020_130", "play")), stop + 5, "4 s later the second");
    assert.ok(at(logs, /lifetime end_game \(results, 30 s\)/) >= at(logs, seq("md_vn07_020_130", "play")), "the game ends after the lines");
  });
});
if (process.env.REF_DUMP) {
  const logs = await replay(process.env.REF_DUMP, Number(process.env.REF_SECONDS ?? 600));
  for (const l of logs) console.log(`${l.t.toFixed(1)} ${l.text}`);
}
