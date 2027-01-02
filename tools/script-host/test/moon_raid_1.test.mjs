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
  // What the host sets for the activities of D1_AH_SCRIPTS_ROWS_ACTIVITIES: the row verbs (set_device_power among them).
  const knob = process.env.D1_AH_SCRIPTS_OBJECT_STATES;
  process.env.D1_AH_SCRIPTS_OBJECT_STATES = "1";
  const session = await ActivitySession.create({ activity: "moon_raid_1", bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex, scripts });
  if (knob === undefined) delete process.env.D1_AH_SCRIPTS_OBJECT_STATES;
  const seen = { phases: [], placed: new Set(), present: new Set(), raised: new Set(), power: new Map(), squads: new Map(), zones: [], logs: [] };
  const take = (out) => {
    for (const m of out) {
      if (m.type === "phase") seen.phases.push(m.name);
      if (m.type === "log") seen.logs.push(m.text);
      if (m.type === "activity_complete") seen.complete = true;
      for (const c of m.type === "rows" ? m.changes : []) {
        const name = names.get(`${c.item.bundle >>> 0}:${c.item.typeIndex}`);
        if (c.kind === "squad" && c.state.placedAt != null) seen.placed.add(name);
        if (c.kind === "squad") seen.squads.set(name, c.state);
        if (c.kind === "object" && c.state.present) seen.present.add(name);
        if (name === "o_health_chalice") seen.chalice = c.state;
        if (name === "ho_darkness_snare") seen.snare = names.get(`${c.state.filter?.bundle >>> 0}:${c.state.filter?.typeIndex}`);
        if (c.kind === "triggerGroup") seen.zones.push([name, c.state.state, names.get(`${c.state.volume?.bundle >>> 0}:${c.state.volume?.typeIndex}`)]);
        if (c.kind === "object" && c.state.device?.position === 1) seen.raised.add(name);
        // The device command's first channel: its counter and whether the object is there.
        const [stamp, , value] = (c.kind === "object" && c.state.commands?.find((d) => d.device)?.device.channels[0]) || [0];
        if (stamp > 0) seen.power.set(name, value);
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
  return { seen, send, wait, take, session, row: (name) => rows.get(name) };
}

const failures = (seen) => seen.logs.filter((t) => /thread \S+ failed|is not a row/.test(t) && !/lua feed is not a row/.test(t)); // the feed only speaks

describe("Crota's End's plates with the assist off", { skip: skipReplay }, () => {
  it("the Hellmouth: the pieces are hidden at the descent, powered one every 4 s from the plate and then raised", async () => {
    const { seen, send, wait } = await phaseRun(0);
    const pieces = ["a", "b", "c", "d", "e", "f", "g"].map((l) => `raid1_hellmouth_descent_phase.hellmouth_bridge.o_bridge_segment_${l}`);
    pieces.push("raid1_hellmouth_descent_phase.hellmouth_bridge.o_bridge_end");
    assert.ok(pieces.every((p) => seen.present.has(p) && !seen.power.has(p)), "made as the phase starts");
    send("trigger", "raid1_hellmouth_descent_phase.pt_raid1_hellmouth_descent");
    assert.ok(pieces.every((p) => seen.power.get(p) === 0), "hidden");
    wait(20);
    assert.ok(pieces.every((p) => seen.power.get(p) === 0), "nothing before the plate");
    const pit = (state) => ["raid1_hellmouth_descent_phase.t_kill_volume", state, "raid1_hellmouth_descent_phase.kv_toggleable"];
    assert.deepEqual(seen.zones, [], "the pit's kill zone is left as it is until the plate");
    send("player_monitor", "raid1_hellmouth_descent_phase.pm_raid1_hellmouth_descent", { count: 1 });
    assert.deepEqual(pieces.map((p) => seen.power.get(p)), [1, 0, 0, 0, 0, 0, 0, 0]);
    send("player_monitor", "raid1_hellmouth_descent_phase.pm_raid1_hellmouth_descent", { count: 0 });
    wait(26);
    assert.deepEqual(pieces.map((p) => seen.power.get(p)), [1, 1, 1, 1, 1, 1, 1, 1]);
    assert.ok(!seen.raised.has(pieces[0]), "not raised before the last has had its 4 s");
    assert.deepEqual(seen.zones, [pit(1)], "on from the plate, with its volume");
    wait(5);
    assert.ok(pieces.every((p) => seen.raised.has(p)));
    assert.deepEqual(seen.zones, [pit(1), pit(0)], "off once the bridge stands, so a fall into the right place no longer kills");
    assert.deepEqual(failures(seen), []);
  });

  it("the Abyss: levels out of order and thrall alive, the plate builds the bridge in 80 s and the party's walk ends the phase", async () => {
    const { seen, send, wait } = await phaseRun(1);
    const segments = [0, 1, 2, 3, 4, 5, 6].map((i) => `finale_sigil.specops_abyss_bridge.o_bridge_segment[${i}]`);
    assert.ok(!seen.raised.has("o_door_device_controller"), "shut until somebody is at the finale");
    assert.ok(seen.placed.has("sq_thrall[0]") && !seen.placed.has("sq_knights[1]"));
    assert.ok(segments.every((s) => seen.present.has(s) && seen.power.get(s) === 0), "the bridge is there, unpowered");
    assert.ok(seen.present.has("o_darkness_snare_protection_bridge[5]"), "the lamps are there from the start");
    wait(45);
    assert.ok(seen.placed.has("sq_knights[0]") && !seen.placed.has("sq_knights[1]"));
    wait(50);
    assert.ok(seen.placed.has("sq_knights[1]"));
    send("trigger", "pt_grid_level_2");
    assert.ok(seen.placed.has("sq_thrall[2]") && !seen.placed.has("sq_thrall[1]"), "level 2 before level 1");
    send("trigger", "pt_grid_level_1");
    send("trigger", "pt_grid_level_3");
    send("trigger", "pt_thrall_trigger[4]");
    assert.ok(seen.placed.has("sq_thrall_triggered[4]"), "no order between the thrall triggers");
    for (const i of [0, 1, 2, 3]) send("squad_alive", `sq_thrall[${i}]`, { count: 1 });
    assert.ok(!seen.raised.has("finale_sigil.o_sigil_controller"), "the plate takes the 80 s to fill: not before somebody stands on it");
    send("trigger", "finale_sigil.pt_sigil");
    assert.ok(seen.placed.has("sq_ogres") && seen.raised.has("o_door_device_controller") && seen.raised.has("finale_sigil.o_sigil_controller"));
    assert.equal(seen.squads.get("sq_ogres").task, 0, "the ogre goes for the plate, not for the far side");
    assert.equal(seen.power.get(segments[0]), 0, "the first segment 20 s after the plate");
    wait(19);
    assert.deepEqual([seen.power.get(segments[0]), seen.power.get(segments[1])], [1, 0], "one segment at a time");
    wait(5);
    assert.ok(seen.placed.has("sq_knights_finale") && seen.placed.has("sq_thrall_triggered[3]"), "sword knights and thrall fight the party at the plate");
    wait(40);
    assert.ok(segments.every((s) => !seen.raised.has(s)), "not raised before 60 s");
    assert.equal(seen.snare, "of_darkness_snare", "the darkness lasts until the bridge stands");
    assert.ok(!seen.placed.has("sq_thrall_bridge"));
    wait(15); // the client reports nothing more: the build finishes by itself
    for (const segment of segments) assert.ok(seen.power.get(segment) === 1 && seen.raised.has(segment), segment);
    assert.ok(seen.placed.has("sq_thrall_bridge"), "the bridge's thrall come once it has risen");
    assert.equal(seen.snare, "of_cleared", "no darkness once the bridge stands");
    const never = ["sq_shrieker[0]", "sq_shrieker_finale", "sq_ogre_farside", "sq_thrall_bridge_farside"];
    assert.deepEqual(never.filter((s) => seen.placed.has(s)), [], "what the recorded run never places");
    send("trigger", "pt_finale_finished");
    send("trigger", "raid1_abyss_maze_phase.pt_phase_complete");
    wait(30);
    assert.deepEqual(seen.phases.at(-1), "raid1_lens_bridge_phase");
    assert.deepEqual(failures(seen), []);
  });

  it("the Abyss: every thrall that falls is made up for at once, while the others stand", async () => {
    const { seen, send, wait } = await phaseRun(1);
    send("trigger", "pt_grid_level_2");
    const own = { bundle: 0xf72adf7f, type_index: 29 }; // two other bundles have a row of this name
    const bodies = () => seen.squads.get("sq_thrall[2]").bodies;
    send("squad_alive", "sq_thrall[2]", { ...own, count: 8 });
    const asked = bodies();
    send("squad_tally", "sq_thrall[2]", { ...own, tally: [1, 0] });
    wait(3);
    assert.equal(bodies(), asked + 1, "one fell, one more comes");
    send("trigger", "pt_thrall_trigger[4]");
    send("squad_tally", "sq_thrall[2]", { ...own, tally: [3, 1] });
    wait(3);
    assert.equal(bodies(), asked + 4, "the level's own go on beside those of a hole");
    send("squad_alive", "sq_thrall[2]", { ...own, count: 0 });
    send("squad_alive", "sq_thrall[2]", { ...own, count: 8 });
    wait(3);
    assert.equal(bodies(), asked + 4, "a count that falls to 0 for a moment is nobody dead");
    assert.deepEqual(failures(seen), []);
  });

  it("the Abyss says its own line, and none of another encounter's", () => {
    const text = readFileSync(`${FOLDER}/es/moon_raid_1/moon_raid_1/raid1_abyss_maze.es`, "utf8");
    assert.deepEqual(text.match(/announce\("0x\w+"\)/g), ['announce("0xF3F82210")']);
  });
});

// The knobs of the sessions on Our servers that decide how a squad of named members is read.
async function crotaPlaced(body) {
  const knobs = ["D1_AH_SCRIPTS_SQUAD_COUNTS", "D1_AH_SCRIPTS_NAMED_SQUADS", "D1_AH_SCRIPTS_MEMBER_STATES"];
  const before = knobs.map((k) => process.env[k]);
  for (const k of knobs) process.env[k] = "1";
  try {
    const run = await phaseRun(5);
    run.send("player_monitor", "pm_start_encounter_glyph", { count: 1 });
    for (let s = 0; s < 90 && !run.seen.placed.has("sq_ultra_knight"); s += 1) run.wait(1);
    assert.ok(run.seen.placed.has("sq_ultra_knight"), "he is placed");
    assert.ok(!run.seen.present.has("o_health_chalice"), "the room is still shut");
    await body(run);
    assert.deepEqual(failures(run.seen), []);
  } finally {
    knobs.forEach((k, i) => (before[i] === undefined ? delete process.env[k] : (process.env[k] = before[i])));
  }
}

describe("Crota's End's finale when the client does not count him", { skip: skipReplay }, () => {
  it("only his own report: the room opens at the limit, and his report that he is gone ends the fight", async () => {
    await crotaPlaced(async ({ seen, send, wait }) => {
      send("actor_state", "sq_ultra_knight__boss", { generation: 1, cookie: 0, pc: 0, failed: false });
      wait(10);
      assert.ok(!seen.present.has("o_health_chalice"), "his own report is not his squad's count");
      wait(15);
      assert.ok(seen.present.has("o_health_chalice"));
      assert.ok(!seen.complete);
      send("actor_state", "sq_ultra_knight__boss", { generation: 1, cookie: 0, pc: 0, failed: true });
      wait(5);
      assert.ok(seen.complete, "the fight is over");
    });
  });

  it("the chalice stays the raid's while it is carried, and a wipe takes it away wherever it lies", async () => {
    await crotaPlaced(async ({ seen, send, session, wait, take }) => {
      wait(27);
      assert.deepEqual(seen.chalice.commands.filter((c) => c.carry), [{ carry: true }]);
      const { incarnation } = seen.chalice;
      send("object_held", "o_health_chalice", { held: true, key: "0" });
      send("object_held", "o_health_chalice", { held: false });
      take(session.handle({ type: "hard_wipe" }));
      wait(2);
      assert.equal(seen.chalice.present, false);
      send("player_monitor", "pm_start_encounter_glyph", { count: 0 });
      send("player_monitor", "pm_start_encounter_glyph", { count: 1 });
      for (let s = 0; s < 150 && !seen.chalice.present; s += 1) wait(1);
      assert.ok(seen.chalice.present && seen.chalice.incarnation > incarnation, "a new one for the next try");
    });
  });

  it("with no report of him at all the room opens after a wait of ours, and he is not dead", async () => {
    await crotaPlaced(async ({ seen, wait }) => {
      wait(15);
      assert.ok(!seen.present.has("o_health_chalice"), "not at once");
      wait(12);
      assert.ok(seen.present.has("o_health_chalice"), "never left in the shut room");
      wait(60);
      assert.ok(seen.placed.has("sq_knights_red_center"), "the Swordbearer comes");
      assert.ok(!seen.complete, "nobody killed him");
    });
  });
});

describe("Crota's End's hall", () => {
  it("shuts the door to its chest after a while", () => {
    const t = readFileSync(join(FOLDER, "es/moon_raid_1/moon_raid_1/raid1_lens_hall.es"), "utf8");
    assert.deepEqual(t.match(/no_door_device\.\w+_device_position\(\d\)/g), ["no_door_device.snap_device_position(1)", "no_door_device.set_device_position(0)"]);
    assert.match(t, /script sc_chest_door\(\):\n {4}sleep\(chest_seconds\)\n {4}no_door_device\.set_device_position\(0\)/);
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

  // A run on our servers, 28 Dec: one of three was over, the other two lay dead for 26 s, and no plate answered them again.
  it("those who fell while somebody was over still get their bridge", async () => {
    const { World } = await import("./raid_client.mjs");
    const P = await import("./moon_raid_1_parties.mjs");
    const w = new World({ activity: "moon_raid_1", file: bundlesFile, seed: 1 });
    await w.start(PHASES.indexOf("raid1_lens_bridge_phase"));
    await w.run(LIMIT_SECONDS, P.bridge({ hands: 3, down: 26 }), (world) => world.phase === "raid1_lens_hall_phase" || world.errors.length > 0 || world.wiped > 0);
    assert.deepEqual([w.errors, w.wiped, w.phase], [[], 0, "raid1_lens_hall_phase"], `at ${w.now / 10} s`);
  });

  // A tester, 28 Dec: the party died of a totem although the plate had been left, and the bridge went all at once.
  it("a totem's harm ends as the plate is left, and the bridge falls piece by piece", async () => {
    const { World } = await import("./raid_client.mjs");
    const w = new World({ activity: "moon_raid_1", file: bundlesFile, seed: 1 });
    await w.start(PHASES.indexOf("raid1_lens_bridge_phase"));
    const harm = () => [...w.hopOns.values()].some((h) => /sentinel_1\.ho_wipe$/.test(h.row.name) && h.state?.players);
    const piece = (i) => w.up(`specops_lens_bridge.o_bridge${i}`)?.dev ?? 0;
    let harmed, off, stood; const fell = [];
    const party = () => {
      if (harm()) harmed ??= w.now;
      if (harmed && !harm()) off ??= w.now;
      if (off && piece(6) === 1) stood ??= w.now;
      if (stood) for (let i = 0; i < 7; i += 1) if (piece(i) === 0) fell[i] ??= w.now;
      w.monitor("pm_near_side", 3);
      w.monitor("specops_lens_sigil.pm_sigil", (harmed && !off) || stood ? 0 : 1);
      w.monitor("specops_bridge_sentinel_1.pm_sentinel", off ? 1 : 0);   // left alone the first time
    };
    await w.run(LIMIT_SECONDS, party, (world) => fell.filter(Boolean).length === 7 || world.errors.length > 0);
    assert.deepEqual(w.errors, []);
    assert.ok(off - harmed <= 15, `off ${(off - harmed) / 10} s after it came, the plate left at once`);
    assert.deepEqual(fell.slice().sort((x, y) => y - x), fell, "from the far end");
    assert.ok(fell[0] - fell[6] >= 25 && fell[0] - fell[6] <= 60, `in ${(fell[0] - fell[6]) / 10} s`);
  });

  it("one Guardian alone meets both totems, and the Swordbearer before the bridge is whole", async () => {
    const { World } = await import("./raid_client.mjs");
    const w = new World({ activity: "moon_raid_1", file: bundlesFile, seed: 1 });
    await w.start(PHASES.indexOf("raid1_lens_bridge_phase"));
    const harm = () => [...w.hopOns.values()].filter((h) => /sentinel_[12]\.ho_wipe$/.test(h.row.name) && h.state?.players).length;
    const came = [], whole = () => (w.up("specops_lens_bridge.o_bridge6")?.dev ?? 0) === 1;
    let on, off, taken, knight, stood;
    const party = () => {
      if (w.now < 100) return; // the phase begins
      on ??= taken ??= w.now;
      if (off === undefined && harm() === 2) { came.push((w.now - on) / 10); off = w.now; }
      if (off !== undefined && w.now - off >= 15) { on = w.now; off = undefined; }
      if ([...w.squads.values()].some((s) => s.row.name === "sq_red_knight" && s.alive.length)) knight ??= (w.now - taken) / 10;
      if (whole()) stood ??= (w.now - taken) / 10;
      w.monitor("pm_near_side", 1);
      w.monitor("specops_lens_sigil.pm_sigil", off === undefined ? 1 : 0);
    };
    await w.run(LIMIT_SECONDS, party, (world) => stood !== undefined || world.errors.length > 0 || world.now > 1200);
    assert.deepEqual(w.errors, []);
    assert.ok(came[0] >= 10 && came[0] <= 12 && came.slice(1).every((s) => s >= 3 && s <= 5), `the harm after ${came} s on the plate`);
    assert.ok(knight >= 11 && knight <= 16, `the Swordbearer after ${knight} s`);
    assert.ok(stood >= 24 && stood <= 40, `the bridge after ${stood} s`);
  });

  // The parts (switch masks) are those one run of the original sends; the party is lost once more in Crota's room.
  it("the raid's cues send the original's parts, and the glass stays up while he is fought", async () => {
    const { World } = await import("./raid_client.mjs");
    const P = await import("./moon_raid_1_parties.mjs");
    const w = new World({ activity: "moon_raid_1", file: bundlesFile, seed: 1 });
    const parts = [P.bridge({ leave: 1 }), P.hall({ kps: 0.1 }), P.council({ kps: 0.1, slow: 1, stats: {} }), P.crota({ stats: {} })];
    let since, wipedAt, sealedAt, crowd;
    const leftBehind = new Set([ENCOUNTERS.raid1_lens_bridge, ENCOUNTERS.raid1_lens_hall, ENCOUNTERS.raid1_lens_council]);
    await w.start(PHASES.indexOf("raid1_lens_bridge_phase"));
    await w.run(LIMIT_SECONDS, (world) => {
      for (const part of parts) part(world);
      if (world.phase !== "raid1_lens_finale_phase") return;
      since ??= world.now;
      const standing = [...world.squads.values()].filter((s) => s.alive.length > 0);
      if (standing.some((s) => s.row.name === "sq_ultra_knight")) crowd ??= standing.filter((s) => leftBehind.has(s.row.bundle >>> 0)).map((s) => s.row.name);
      if (wipedAt === undefined && world.now - since > 1000) { sealedAt = since; wipedAt = world.lines.length; world.dead = true; }
    }, (world) => world.complete || world.errors.length > 0 || world.wiped > 9);
    assert.deepEqual([w.errors, w.complete], [[], true]);
    assert.deepEqual(crowd, [], "nobody of the fights before stands when Crota comes");
    const tokens = (name) => w.cues.filter((c) => c.name === name)
      .map((c) => ({ part: c.id === undefined ? "-" : String(c.mask), id: c.id }))
      .filter((c, i, all) => c.part !== all[i - 1]?.part);
    const played = (name) => tokens(name).map((c) => c.part).join(" ").replace(/^- /, "");
    assert.match(played("cue2"), /^1( - 1)* -$/);
    assert.match(played("cue3"), /^1 3 11 - 1 3 11 27( 59 27)*( 59)?( 11)? - 16( 48 16)*( 48)? -$/);
    const cue3 = tokens("cue3");
    const crota = cue3.findIndex((c) => c.part === "27");
    assert.equal(cue3[crota].id, cue3[crota - 1].id, "Crota's fight goes on with the council's cue: no new start");
    // the first try: the doors to the halls open again, the glass toward the arena does not
    const fight = w.lines.slice(0, wipedAt).filter((l) => l.includes("barriers.o_") && Number.parseFloat(l) * 10 >= sealedAt);
    const sealed = fight.findIndex((l) => l.includes("o_window_barrier") && l.includes("DEV 1.00"));
    assert.ok(sealed >= 0 && fight.slice(sealed).some((l) => l.includes("o_side_barrier") && l.includes("DEV 0.00")), fight.join(" | "));
    assert.ok(!fight.slice(sealed).some((l) => l.includes("o_window_barrier") && l.includes("DEV 0.00")), fight.join(" | "));
    assert.ok(w.lines.some((l) => l.includes("crystal.o_crystal") && l.includes("DEV 0.75")), "the crystal waits at 0.75");
    assert.ok(w.lines.some((l) => l.includes("sq_ultra_knight__boss") && l.includes("1(edc289e1")), "Crota is given his entrance");
    // his behaviour has the knee only while temper_shield_stun is on: from his placing in every try, and never taken off
    const orders = w.lines.filter((l) => /\ssq_ultra_knight\s/.test(l));
    const placings = orders.filter((l) => l.includes("-> obj_ultra_knight"));
    assert.ok(placings.length >= 2, `he is placed again after the wipe: ${orders.join(" | ")}`);
    const temper = `temps ${((await loadBullshcript()).api.fnv1("temper_shield_stun") >>> 0).toString(16)}`;
    assert.ok(placings.every((l) => l.includes(temper)), placings.join(" | "));
    assert.ok(!orders.some((l) => l.includes("temps none")), orders.join(" | "));
  });

  // The client's own list of units has 40 places, and who has none waits until somebody falls: nobody can find the Wizard who
  // keeps the crystal room shut, or Crota does not come. A party that kills everybody never meets that; this one passes most by.
  it("whoever a fight cannot go on without has room in the client, however few of the others the party kills", async () => {
    const { World } = await import("./raid_client.mjs");
    const P = await import("./moon_raid_1_parties.mjs");
    const w = new World({ activity: "moon_raid_1", file: bundlesFile, seed: 1 });
    const kps = 0.2;
    const parts = [P.bridge({ kps }), P.hall({ kps }), P.council({ kps, stats: {} }), P.crota({ kps, stats: {} })];
    const units = () => [...w.squads.values()].reduce((n, s) => n + s.alive.length, 0);
    const asked = new Map(["sq_left_wizard__cell_1", "sq_right_wizard__cell_1", "sq_ultra_knight__boss"].map((name) => [name, undefined]));
    await w.start(PHASES.indexOf("raid1_lens_bridge_phase"));
    await w.run(LIMIT_SECONDS, (world) => {
      for (const part of parts) part(world);
      for (const [name, n] of asked) if (n === undefined && world.actors.get(world.row(2, name).key)?.placed) asked.set(name, units());
    }, (world) => world.complete || world.errors.length > 0 || world.wiped > 0);
    assert.deepEqual([w.errors, w.complete], [[], true], `phase ${w.phase}, ${w.wiped} wipes, at ${w.now / 10} s`);
    for (const [name, n] of asked) assert.ok(n <= 40, `${name} is number ${n}`);
  });

  // In play, 29 and 30 Dec: after a wipe at Crota Ir Yut's room stood again, first the dead, then whoever the party had passed by.
  for (const [party, council_] of [["killed them all", {}], ["passed most by and falls before the crystal", { kps: 0.2, stats: {} }]]) it(`a wipe at Crota brings nobody of Ir Yut's fight back (the party ${party})`, async () => {
    const { World } = await import("./raid_client.mjs");
    const P = await import("./moon_raid_1_parties.mjs");
    const w = new World({ activity: "moon_raid_1", file: bundlesFile, seed: 1 });
    const parts = [P.council(council_), ...(council_.kps ? [] : [P.crota({ shot: 99 })])], council = 0x51d22aa9;
    const standing = () => [
      ...[...w.squads.values()].filter((s) => s.row.bundle === council && s.alive.length).map((s) => s.row.name),
      ...[...w.actors.values()].filter((a) => a.row?.bundle === council && a.placed && !a.dead).map((a) => a.row.name)];
    const seen = new Set(); let before = 0, wipedAt;
    // The host's own list keeps every row as the scripts last sent it, and goes out again in full after a wipe.
    const list = new Map(), onOut = w.onOut.bind(w);
    w.onOut = (m) => {
      for (const c of m.type === "rows" ? m.changes : []) if (c.kind === "squad" && c.item.bundle >>> 0 === council) list.set(c.item.typeIndex, c.state.bodies ?? 0);
      for (const i of m.type === "rows_cleared" ? m.items : []) if (i.bundle >>> 0 === council && i.typeId === 1) list.delete(i.typeIndex);
      onOut(m);
    };
    await w.start(PHASES.indexOf("raid1_lens_council_phase"));
    let crotaAt;
    await w.run(LIMIT_SECONDS, (world) => { for (const part of parts) part(world); }, () => {
      if (w.phase === "raid1_lens_finale_phase") crotaAt ??= w.now;
      if (council_.kps && !w.wiped && w.now === crotaAt + 140) w.dead = true; // her room is cleared at the crystal
      if (w.phase === "raid1_lens_council_phase") before = Math.max(before, standing().length);
      if (w.wiped) { wipedAt ??= w.now; for (const n of standing()) seen.add(n); }
      return w.errors.length > 0 || w.now > wipedAt + 300;
    });
    assert.deepEqual(w.errors, []);
    assert.deepEqual([w.phase, w.wiped], ["raid1_lens_finale_phase", 1]);
    assert.ok(before > 5, `her room was full (${before})`);
    assert.deepEqual([...seen], []);
    assert.deepEqual([...list].filter(([, bodies]) => bodies > 0), []);
  });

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
