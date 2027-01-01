// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// The missions' looping music as tools/strike-gen/sequences.tsv has it: each mission is replayed from its start to its results. The replay needs the
// private content export (D1_BUNDLES_DIR) and skips without it. Nothing here says how the music sounds in the game.

import assert from "node:assert/strict";
import { join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";
import { openWorld } from "../tools/sandbox.mjs";
import { atTheEnd, variantsOf } from "../tools/strike-gen/sequences.mjs";

const SCRIPTS = fileURLToPath(new URL("../../../ps4/scripts/56578", import.meta.url));

// A mission's looping rows from its start to 20 s after it is complete, as [name, "play" | "stop" | part, second]. `used`: consoles the client
// reports used, as [row, objective]: 2 s after that objective comes up (the synthetic player walks past them).
async function loops(world, used = []) {
  const bs = await loadBullshcript();
  const bundles = readBundlesFile(bundlesPathFor(world, process.env));
  const synth = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, join(SCRIPTS, world)), bundles);
  const session = await ActivitySession.create({
    activity: world, assist: { kinds: new Set(["squad", "trigger", "interactable", "cinematic", "ready"]), seconds: 10 },
    bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex: 0, scripts: synth.scripts,
  });
  const rows = bundles.bundles.flatMap((b) => b.rows.map((r) => ({ ...r, bundle: b.bundle })));
  const sequences = new Map(rows.filter((r) => r.typeId === 5 && r.sequenceDurationSeconds === 0).map((r) => [`${r.bundle}:${r.typeIndex}`, r.name]));
  const objectives = new Map(rows.filter((r) => used.some(([, o]) => r.name === `${o}._player_objective`)).map((r) => [`${r.bundle}:${r.typeIndex}`, r.name]));
  const seen = [];
  const silent = []; // parts given to a row that does not play, as [name, second]
  const playing = new Map();
  const due = [];
  let tick = 0;
  let completeAt;
  const send = (message) => {
    for (const m of session.handle(message)) {
      if (m.type === "activity_complete") completeAt ??= tick / session.tickHz;
      for (const c of m.type === "rows" ? m.changes : []) {
        const key = `${c.item.bundle}:${c.item.typeIndex}`;
        if (c.kind === "playerObjective" && objectives.has(key) && c.state.state === 2) {
          const [console] = used.find(([, o]) => objectives.get(key) === `${o}._player_objective`);
          due.push([tick + 2 * session.tickHz, rows.find((r) => r.name === console)]);
          objectives.delete(key);
        }
        const name = c.kind === "sequence" ? sequences.get(key) : undefined;
        if (!name) continue;
        const at = tick / session.tickHz;
        const id = c.state.playing?.id;
        const part = c.state.pairs?.[0]?.name;
        if (id === undefined) {
          if (playing.delete(key)) seen.push([name, "stop", at]);
          else if (part !== undefined) silent.push([name, at]);
          continue;
        }
        if (playing.get(key)?.id !== id) seen.push([name, "play", at]);
        if (part !== undefined && playing.get(key)?.part !== part) seen.push([name, part, at]);
        playing.set(key, { id, part });
      }
    }
  };
  send({ type: "start" });
  send({ key: "0", type: "player_spawned" });
  for (tick = 1; tick <= 1500 * session.tickHz && !(tick > ((completeAt ?? Infinity) + 20) * session.tickHz); tick++) {
    for (const [when, row] of due) if (when === tick) send({ type: "interactable", bundle: row.bundle, type_index: row.typeIndex, used: true, used_stamp: 1 });
    send({ now: tick, type: "tick" });
  }
  // the part a piece starts with is given in the same moment
  const early = silent.filter(([name, at]) => seen.some((s) => s[0] === name && s[1] === "play" && at < s[2] - 0.05));
  return { seen, early, completeAt };
}

// [mission, its music in order (a looping piece: its parts), the piece over the results, the consoles used]. The parts a replay does not reach
// (a boss that falls at once) are not in it: FOUGHT has those.
const MISSIONS = [
  ["act_cosmo_m0_highway", { seq_m_cue1: [1, 3], seq_m_cue2: [3, 7] }, "seq_m_ascent"],
  ["act_cosmo_m2_dome_c", { seq_m_cue2: [1, 3] }],
  ["act_cosmo_m6_rasputin", { seq_music_rasputin: [1, 9] }, "seq_music_outro"],
  ["act_mars_m03_penthouse", { seq_m_climax_s01: [1, 3, 7] }, "seq_m_ascent_s01"],
  ["act_mars_m05_warbase", {}, "seq_music_ascent"],
  ["act_mars_m07_lowergarden", { seq_music_garden: [1, 3, 7], seq_music_garden_ambience: [1], seq_music_lowergarden: [1, 2, 8] }, "seq_music_outro"],
  ["act_moon_m1_launchtubes", { seq_music_accelerator: [1], seq_music_launchtubes: [1, 3] }, "seq_music_ascent"],
  ["act_moon_m3_lowercitadel", {}, "seq_music_ascent"],
  ["act_moon_m6_reactor", { seq_music_reactor: [1, 7, 15] }, "seq_music_outro", [["sp_placement_button._object", "phase_reactor.sp_objective_button"]]],
  ["act_venus_m02_southern_tides", { seq_act_venus_m2_cue1_music: [1, 3, 7, 15] }, "seq_act_venus_m2_outro_music"],
  ["act_venus_m05_vault", { seq_act_venus_m5_cue2_music: [1, 3, 7, 15] }, "seq_act_venus_m5_outro_music", [
    ["phase_vault_objective02.pf_ia_vault_repair1._object", "phase_vault_objective02.pf_po_vault_repair1"],
    ["phase_vault_objective02.pf_ia_vault_repair2._object", "phase_vault_objective02.pf_po_vault_repair2"],
    ["phase_vault_objective02.pf_ia_vault_terminal._object", "phase_vault_objective02.pf_po_vault_terminal"]]],
  ["cosmo_portal_1", { cue1: [1, 2, 4], cue3: [1] }, "seq_music_ascent", [["sp_placement_array._object", "phase02.obj_s1_phase02_m1"]]],
  ["cosmo_portal_2", { music_cue1: [1], music_cue2: [1] }, "ascent"],
  ["mars_portal_1", { cue1: [1, 3] }, "seq_music_ascent"],
  ["mars_portal_1_com01", { cue1: [1, 3] }, "seq_music_ascent"],
  ["mars_portal_2", { cue1: [2] }, "seq_music_ascent"],
  ["mars_portal_2_com01", { cue1: [2] }, "seq_music_ascent"],
  ["mars_portal_3", { seq_mars_portal3_cue1: [] }, "seq_music_ascent"],
  ["mars_portal_3_com01", { seq_mars_portal3_cue1: [], seq_mars_portal3_cue2: [2] }, "seq_music_ascent"],
  ["mission_pursuit", { music_cue1: [1, 3], music_cue2: [1], music_cue3: [1, 3, 7] }, "music_outro"],
  ["mission_traitor", { music_cue1: [1, 3, 7, 31] }, "music_outro"],
  ["moon_portal_2", { cue1: [2, 6, 14], cue2: [14] }, "seq_music_ascent"],
  ["quest_bonzo_dlc01", { seq_music_bonzo: [1, 3] }, "seq_music_outro"],
  ["quest_infidel", { music_cue1: [1, 3, 7] }, "music_outro"],
  ["quest_safari", { music_cue1: [1, 3, 7] }, "music_outro"],
  ["strike_reliquary", { russian_music_2: [] }],
  ["venus_portal_1", { music01: [1] }, "ascent"],
  ["venus_portal_2", { venus_portal2_music_cue2: [1, 3, 15] }, "venus_portal2_outro_music"],
  ["venus_portal_2_redux", { venus_portal2_music_cue1: [1, 5], venus_portal2_music_cue2: [1, 57] }, "venus_portal2_outro_music"],
];

// The parts that follow a squad, played by the sandbox's own player, whose squads stand, fight and fall: [mission, piece, what it is told, how long
// its boss stands at the least]. The run ends as the mission is complete: a piece that stops with the results still plays then.
const FOUGHT = [
  ["mars_portal_2", "cue1", ["play", 2, 6, "stop"]],
  ["mars_portal_2_com01", "cue1", ["play", 2, 6, "stop"]],
  ["mars_portal_3_com01", "seq_mars_portal3_cue2", ["play", 2, "stop"]],
  ["venus_portal_1", "music01", ["play", 1, 3, 7], 120],
  ["venus_portal_2", "venus_portal2_music_cue2", ["play", 1, 3, 15]],
];

// What a row is told in such a run, from its start to its stop: "play", its parts, "stop".
async function fought(world, name, stands = 0) {
  const client = await openWorld({ world, scripts: SCRIPTS, maps: join(SCRIPTS, "no maps"), auto: true });
  const row = client.session.bundles.flatMap((b) => b.rows.map((r) => ({ ...r, bundle: b.bundle }))).find((r) => r.typeId === 5 && r.name === name);
  const hit = client.hit.bind(client);
  let since;
  client.hit = (key, ...rest) => {
    if (!client.rows.get(key)?.row.name.endsWith("sq_boss") || client.t - (since ??= client.t) >= stands) hit(key, ...rest);
  };
  const told = [];
  let part;
  const handle = client.session.handle.bind(client.session);
  client.session.handle = (message) => {
    const out = handle(message);
    for (const c of out.flatMap((m) => (m.type === "rows" ? m.changes : []))) {
      if (c.kind !== "sequence" || c.item.bundle !== row.bundle || c.item.typeIndex !== row.typeIndex) continue;
      const playing = c.state.playing !== undefined;
      if (playing !== (told.length > 0 && told.at(-1) !== "stop")) told.push(playing ? "play" : "stop");
      const now = c.state.pairs?.[0]?.name;
      if (playing && now !== undefined && now !== part) told.push((part = now));
    }
    return out;
  };
  try {
    return { outcome: client.run(1800), told };
  } finally {
    client.close();
  }
}

describe("the missions' looping music", () => {
  it("a piece needs no stop when it starts with the last objective or the results, and only then", () => {
    const variants = variantsOf(SCRIPTS, "quest_safari");
    const at = (event, event_row) => atTheEnd(variants, { event, event_row });
    assert.equal(at("lifetime6", "lifetime"), true);
    assert.equal(at("objective_done", "phase_raid_bridge_boss.kill_all_generic_objective._player_objective"), true);
    assert.equal(at("objective_done", "phase_raid_bridge.kill_captain_generic_objective._player_objective"), false);
    assert.equal(at("objective_up", "phase_raid_bridge_boss.kill_all_generic_objective._player_objective"), false);
    assert.equal(atTheEnd([], { event: "objective_done", event_row: "x" }), false);
  });

  for (const [world, pieces, closing, used] of MISSIONS) {
    const skip = bundlesPathFor(world, process.env) ? false : "no content export (set D1_BUNDLES_DIR)";
    it(`replay: ${world} plays its music one piece at a time, and stops all but the closing one`, { skip }, async () => {
      const { seen, early, completeAt } = await loops(world, used);
      assert.ok(completeAt, "the mission completes");
      assert.deepEqual(early, [], "a part comes before its piece starts, and is lost");
      const music = seen.filter(([name]) => name in pieces || name === closing || /music|_m_|(^|_)cue|ascent|outro/.test(name));
      const order = Object.keys(pieces);
      const expected = [...order.flatMap((name) => [[name, "play"], ...pieces[name].map((part) => [name, part]), [name, "stop"]]), ...(closing ? [[closing, "play"]] : [])];
      // where one piece gives way to the next in the same moment, either may be written first
      const rank = ([name]) => (name === closing ? order.length : order.indexOf(name));
      const sorted = [...music].sort((a, b) => rank(a) - rank(b) || a[2] - b[2]);
      assert.deepEqual(sorted.map(([name, what]) => [name, what]).filter(([, what]) => what !== undefined), expected);
      let end = 0;
      for (const name of [...order, ...(closing ? [closing] : [])]) {
        const [start] = music.filter((s) => s[0] === name).map((s) => s[2]);
        assert.ok(start >= end - 0.05, `${name} starts at ${start}, the piece before it stops at ${end}`);
        end = music.find((s) => s[0] === name && s[1] === "stop")?.[2] ?? Infinity;
      }
    });
  }

  for (const [world, name, expected, stands] of FOUGHT) {
    const skip = bundlesPathFor(world, process.env) ? false : "no content export (set D1_BUNDLES_DIR)";
    it(`fought: ${world} gives ${name} every part that is written, in turn`, { skip }, async () => {
      const { outcome, told } = await fought(world, name, stands);
      assert.equal(outcome, "complete");
      assert.deepEqual(told, expected);
    });
  }
});
