// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// The project's own Crota's End scripts (ps4/scripts/56578/moon_raid_1): they
// compile on their own, their bundle names are the ones the content's group ids
// are the FNV-1 of, and, against the private content export, a made-up client and
// party (raid_client.mjs, moon_raid_1_parties.mjs) play them from the bridge to
// activity_complete, wipes included. The compile test needs only BullShcript;
// the replay skips without D1_BUNDLES_DIR (the content export), saying so.
//
// The world's binder (bundle "raid_common") is not in the folder: the script
// host writes it in memory from the content's rows (synthesiseLifetimeBinders).
// Offline: no emulator, no client, no player. Nothing here says
// the raid works in game.

import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, scriptsDirFromEnv, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const FOLDER = resolve(HERE, "../../../ps4/scripts/56578/moon_raid_1");

// The phase rows in the order the raid plays them.
const PHASES = [
  "raid1_hellmouth_descent_phase",
  "raid1_abyss_maze_phase",
  "raid1_lens_bridge_phase",
  "raid1_lens_hall_phase",
  "raid1_lens_council_phase",
  "raid1_lens_finale_phase",
];

// The encounter bundles and the group ids the content gives them (FNV-1 of the name).
const ENCOUNTERS = {
  raid1_abyss_maze: 0xf72adf7f,
  raid1_lens_bridge: 0x94b164df,
  raid1_lens_hall: 0xd60047f1,
  raid1_lens_council: 0x51d22aa9,
  raid1_lens_finale: 0xcbf226c5,
  moon_raid_1: 0xf8b8a075,
  raid_common: 0x24c67333,
};

const LIMIT_SECONDS = 3600;

const skipCompile = findBullshcript() ? false : "no built BullShcript checkout (set D1_BULLSHCRIPT_DIR)";
const bundlesFile = bundlesPathFor("moon_raid_1");
const skipReplay = skipCompile
  ? skipCompile
  : !bundlesFile
    ? "D1_BUNDLES_DIR is not set to the content export folder holding moon_raid_1.json"
    : false;
if (skipReplay) {
  console.log(`# moon_raid_1 replay skipped: ${skipReplay}`);
}

function sourceFiles(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...sourceFiles(path));
    else if (/\.(es|esp|esu|bs)$/.test(entry.name)) out.push(path);
  }
  return out;
}

describe("the Crota's End script folder", () => {
  it("carries the licence header in every script", () => {
    const files = sourceFiles(FOLDER);
    assert.ok(files.length >= 15, "the folder has its scripts");
    for (const path of files) {
      const head = readFileSync(path, "utf8").split("\n", 2);
      assert.match(head[0], /^# SPDX-FileCopyrightText: /, path);
      assert.equal(head[1], "# SPDX-License-Identifier: GPL-2.0-or-later", path);
    }
  });

  it("is what D1_SCRIPTS_DIR_FOR=moon_raid_1=<folder> names", () => {
    assert.equal(scriptsDirFromEnv({ D1_SCRIPTS_DIR_FOR: `moon_raid_1=${FOLDER}` }, "moon_raid_1"), FOLDER);
    assert.ok(existsSync(join(FOLDER, "es/moon_raid_1/moon_raid_1.es")));
  });

  it("compiles with no errors and starts activity moon_raid_1 with six phases in order", { skip: skipCompile }, async () => {
    const bs = await loadBullshcript();
    const scripts = ScriptSet.fromDir(bs.api, FOLDER);
    const activity = scripts.activity("moon_raid_1");
    assert.ok(activity, "a script starts moon_raid_1");
    assert.deepEqual(activity.phases.map((p) => p.name), PHASES);
    assert.equal(activity.missions.length, 6);
    const errors = [...scripts.errorsByPath].flatMap(([path, list]) => list.map((e) => `${path}:${e}`));
    assert.deepEqual(errors, []);
    for (const [name, group] of Object.entries(ENCOUNTERS)) {
      assert.equal(bs.api.fnv1(name) >>> 0, group, `${name} is fnv1 of its bundle's group id`);
    }
  });
});

// Only opening and raising orders: a bridge or door that drops again could end the raid for everyone.
describe("Crota's End's recorded doors and bridges", () => {
  const read = (f) => readFileSync(join(FOLDER, "es/moon_raid_1", f), "utf8");
  for (const [file, before, ...orders] of [
    ["moon_raid_1_hellmouth_bridge.esu", "o_bridge_end.create()", "o_bridge_segment_a.set_device_position(1)", "o_bridge_end.set_device_position(1)"],
    ["moon_raid_1_abyss_bridge.esu", "segment.create()", "segment.set_device_position(1)"],
    ["moon_raid_1_abyss_sigil.esu", "o_sigil_controller.create()", "o_sigil_controller.set_device_position(1)"],
    ["moon_raid_1/moon_raid_1_mission1.esp", "invis_device_controller_sigil.create()", "invis_device_controller_sigil.set_device_position(1)"],
    ["moon_raid_1/raid1_abyss_maze.es", "o_door_device_controller.create()", "o_door_device_controller.set_device_position(1)"],
  ]) {
    it(`${file} orders ${orders.at(-1)} and never position 0`, () => {
      const t = read(file);
      let at = t.indexOf(before);
      assert.ok(at >= 0, before);
      for (const order of orders) {
        const next = t.indexOf(order, at + 1);
        assert.ok(next > at, order);
        at = next;
      }
      assert.doesNotMatch(t, /set_device_position\(0\)/);
    });
  }
});

// One phase with no assist: the test is the client and reports only what it says.
async function phaseRun(phaseIndex) {
  const bs = await loadBullshcript();
  const bundles = readBundlesFile(bundlesFile);
  const rows = new Map();
  const names = new Map();
  for (const b of bundles.bundles) {
    for (const r of b.rows) {
      rows.set(r.name, { bundle: b.bundle, type_index: r.typeIndex });
      names.set(`${b.bundle >>> 0}:${r.typeIndex}`, r.name);
    }
  }
  const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, FOLDER), bundles);
  const session = await ActivitySession.create({ activity: "moon_raid_1", bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex, scripts });
  const seen = { phases: [], placed: new Set(), present: new Set(), raised: new Set(), logs: [] };
  const take = (out) => {
    for (const m of out) {
      if (m.type === "phase") seen.phases.push(m.name);
      if (m.type === "log") seen.logs.push(m.text);
      for (const c of m.type === "rows" ? m.changes : []) {
        const name = names.get(`${c.item.bundle >>> 0}:${c.item.typeIndex}`);
        if (c.kind === "squad" && c.state.placedAt != null) seen.placed.add(name);
        if (c.kind === "object" && c.state.present) seen.present.add(name);
        if (c.kind === "object" && c.state.device?.position === 1) seen.raised.add(name);
      }
    }
  };
  let tick = 0;
  const wait = (seconds) => {
    for (const end = tick + seconds * session.tickHz; tick < end; ) take(session.handle({ now: ++tick, type: "tick" }));
  };
  const send = (type, name, more = {}) => {
    assert.ok(rows.has(name), `the content has row ${name}`);
    take(session.handle({ ...rows.get(name), ...more, type }));
    wait(2);
  };
  take(session.handle({ type: "start" }));
  take(session.handle({ key: "0", type: "player_spawned" }));
  wait(30); // past the objective's incoming line
  return { seen, send, wait };
}

const failures = (seen) => seen.logs.filter((t) => /thread \S+ failed|is not a row/.test(t));

describe("Crota's End's plates with the assist off", { skip: skipReplay }, () => {
  it("the Abyss: levels out of order and thrall alive, the plate builds the bridge in 60 s and the party's walk ends the phase", async () => {
    const { seen, send, wait } = await phaseRun(1);
    const segments = [0, 1, 2, 3, 4, 5, 6].map((i) => `finale_sigil.specops_abyss_bridge.o_bridge_segment[${i}]`);
    assert.ok(seen.raised.has("o_door_device_controller"), "the door is open from the start");
    assert.ok(seen.placed.has("sq_thrall[0]") && seen.placed.has("sq_knights[1]"));
    send("trigger", "pt_grid_level_2");
    assert.ok(seen.placed.has("sq_thrall[2]") && !seen.placed.has("sq_thrall[1]"), "level 2 before level 1");
    send("trigger", "pt_grid_level_1");
    send("trigger", "pt_grid_level_3");
    send("trigger", "pt_thrall_trigger[4]");
    assert.ok(seen.placed.has("sq_thrall_triggered[4]"), "no order between the thrall triggers");
    for (const i of [0, 1, 2, 3]) send("squad_alive", `sq_thrall[${i}]`, { count: 1 });
    assert.ok(segments.every((s) => !seen.present.has(s)), "no bridge before the plate");
    send("trigger", "finale_sigil.pt_sigil");
    assert.ok(seen.placed.has("sq_ogres"));
    assert.ok(seen.present.has(segments[0]) && !seen.present.has(segments[1]), "one segment at a time");
    wait(45);
    assert.ok(segments.every((s) => !seen.raised.has(s)), "not raised before 60 s");
    assert.ok(!seen.placed.has("sq_thrall_bridge"));
    wait(15); // the client reports nothing more: the build finishes by itself
    for (const segment of segments) assert.ok(seen.present.has(segment) && seen.raised.has(segment), segment);
    assert.ok(seen.placed.has("sq_thrall_bridge"), "the bridge's thrall come once it has risen");
    const never = ["sq_shrieker[0]", "sq_shrieker_finale", "sq_knights_finale", "sq_ogre_farside", "sq_thrall_bridge_farside"];
    assert.deepEqual(never.filter((s) => seen.placed.has(s)), [], "what the recorded run never places");
    send("trigger", "pt_finale_finished");
    send("trigger", "raid1_abyss_maze_phase.pt_phase_complete");
    wait(30);
    assert.deepEqual(seen.phases.at(-1), "raid1_lens_bridge_phase");
    assert.deepEqual(failures(seen), []);
  });
});

describe("Crota's End's hall", () => {
  it("leaves the door to its chest open", () => {
    const t = readFileSync(join(FOLDER, "es/moon_raid_1/moon_raid_1/raid1_lens_hall.es"), "utf8");
    assert.deepEqual(t.match(/no_door_device\.set_device_position\(\d\)/g), ["no_door_device.set_device_position(1)"]);
  });
});

describe("the Crota's End replay on the content export", { skip: skipReplay }, () => {
  it("binds to the content's rows, and only the world's group needs a binder", async () => {
    const bs = await loadBullshcript();
    const bundles = readBundlesFile(bundlesFile);
    const { notes, scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, FOLDER), bundles);
    assert.deepEqual(notes, ["synthesised a lifetime binder for bundle 0x24c67333"]);
    const session = await ActivitySession.create({
      activity: "moon_raid_1", bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex: 0, scripts,
    });
    const loaded = session.loaded();
    assert.equal(loaded.stand_in, false, "on the content's own rows");
    assert.deepEqual(loaded.compile_errors, []);
    const messages = [...session.handle({ type: "start" }), ...session.handle({ key: "0", type: "player_spawned" })];
    assert.deepEqual(messages.find((m) => m.type === "ready").unresolved, [], "every member binds to a row of the content");
  });

  // The raid asks for six; a smaller party must get over too, and nobody may be killed by a totem there is nobody for.
  for (const hands of [1, 2, 3, 4, 5]) {
    it(`the bridge can be crossed by a party of ${hands}`, async () => {
      const { World } = await import("./raid_client.mjs");
      const P = await import("./moon_raid_1_parties.mjs");
      const w = new World({ activity: "moon_raid_1", file: bundlesFile, seed: 1 });
      await w.start(PHASES.indexOf("raid1_lens_bridge_phase"));
      await w.run(LIMIT_SECONDS, P.bridge({ hands }), (world) => world.phase === "raid1_lens_hall_phase" || world.errors.length > 0 || world.wiped > 0);
      assert.deepEqual([w.errors, w.wiped, w.phase], [[], 0, "raid1_lens_hall_phase"], `at ${w.now / 10} s`);
    });
  }

  // The party is lost once where a totem is left alone, and once more by the end of Ir Yut's song.
  // The Hellmouth and the Abyss are not played here: the party begins at the bridge.
  it("is played from the bridge to its end by a made-up party, through two wipes", async () => {
    const { World } = await import("./raid_client.mjs");
    const P = await import("./moon_raid_1_parties.mjs");
    const w = new World({ activity: "moon_raid_1", file: bundlesFile, seed: 1 });
    const stats = {};
    const parts = [P.bridge({ leave: 1 }), P.hall(), P.council({ slow: 1, stats }), P.crota({ stats })];
    const phases = [];
    const party = (world) => {
      if (world.phase !== phases.at(-1)) phases.push(world.phase);
      for (const part of parts) part(world);
    };
    await w.start(PHASES.indexOf("raid1_lens_bridge_phase"));
    await w.run(LIMIT_SECONDS, party, (world) => world.complete || world.errors.length > 0 || world.wiped > 9);
    assert.deepEqual(w.errors, [], "no script thread failed");
    assert.ok(w.complete, `activity_complete (phase ${w.phase}, ${w.wiped} wipes, at ${w.now / 10} s)`);
    assert.deepEqual(phases, PHASES.slice(2), "the four phases from the bridge on, once each, in order");
    assert.deepEqual([w.wiped, stats.songs], [2, 1], "the totem's wipe and the song's");
    assert.ok(stats.shot >= 1, "the Oversoul was called when somebody fell, and shot down");
    const line = (what, text, from = 0) => w.lines.findIndex((l, i) => i >= from && l.includes(` ${what} `) && l.includes(text));
    const stands = line("specops_lens_bridge.o_bridge6", "DEV 1.00");
    const falls = line("specops_lens_bridge.o_bridge6", "DEV 0.00", stands);
    assert.ok(stands > 0 && falls > stands, `the bridge stands, and falls again when the Gatekeeper is dead (${stands}, ${falls})`);
  });
});
