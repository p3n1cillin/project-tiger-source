// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// The project's own scripts for four Destiny 1 strikes of the Taken King content (ps4/scripts/56578/
// strike_pandora, strike_reliquary, strike_overlord, strike_kingpin): each compiles on its own, its
// bundle names are the ones the content's group ids are the FNV-1 of (where a bundle's name was found),
// and, against the private content export, it runs offline from phase 0 to activity_complete with the
// lab assist releasing the player-only waits. The compile tests need only BullShcript; the replays
// skip without D1_BUNDLES_DIR (the content export), saying so.
//
// The world's binder (the world group of the activity table) is not in the folders: the script host
// writes it in memory from the content's rows (synthesiseLifetimeBinders).
// Offline: no emulator, no client, no player. The phase order, the start slice and the phase slices are
// the live capture's (Xbox 360, build 51539, the same worlds); the flow inside a phase is read from row
// names only. Nothing here says a strike works in game.

import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, scriptsDirFromEnv, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";
import { NATIVE_ROW_TYPE, STAND_IN_ROW_TYPE, types56578 } from "../src/types56578.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const SCRIPTS = resolve(HERE, "../../../ps4/scripts/56578");

// For each strike: its world, the bundle that holds its phase rows, the phase rows in the
// order the strike plays them (the live capture's, Xbox 360, build 51539; the two wormway phases of kingpin are inferred) with the region each plays in,
// the encounter bundles (`named`: the file name is the FNV-1 preimage of the group id; otherwise
// the file name is ours and the bundle's name was not found) and the slice set each region name
// must be.
const STRIKES = [
  {
    world: "strike_pandora",
    title: "The Sunless Cell",
    phaseBundle: "strike_pandora",
    binder: "0xf29221f5",
    start: ["0x7DB16DB9", "pandora_block_goto_phase"],
    phases: [
      ["pandora_block_goto_phase", "0x7DB16DB9"],
      ["pandora_tower_goto_phase", "block"],
      ["pandora_tower_open_cell_phase", "tower"],
      ["pandora_tower_defeat_taken_phase", "tower"],
      ["pandora_cell_goto_phase", "tower"],
      ["pandora_cell_intro_phase", "cell"],
      ["pandora_cell_boss_phase", "cell"],
      ["pandora_cell_post_boss_phase", "cell"],
    ],
    encounters: [
      { file: "enc_block_pandora", group: 0x62f33e56, named: false },
      { file: "enc_tower_pandora", group: 0x36befb56, named: false },
      { file: "enc_cell_pandora", group: 0xc6b5b997, named: false },
    ],
    doors: {
      pandora_block_goto_phase: ["bow_door_device 1", "tower_door_device 0", "catacomb_gate_device 1"],
      pandora_tower_goto_phase: ["tower_door_device 0.65"],
      pandora_tower_open_cell_phase: ["pandora_tower_arena_door_device 0.1", "pandora_tower_arena_door_device 0.2", "d_scan_left 1"],
      pandora_tower_defeat_taken_phase: ["pandora_tower_arena_door_device 0.3"],
      pandora_cell_goto_phase: ["pandora_cell_door_device 1"],
      pandora_cell_intro_phase: ["cell_left_door_device 1"],
    },
    regions: { "0x7DB16DB9": 152, block: 0, tower: 136, cell: 24 },
    minMembers: 100,
  },
  {
    world: "strike_reliquary",
    title: "Fallen S.A.B.E.R.",
    phaseBundle: "strike_reliquary",
    binder: "0xf29221f5",
    start: ["dry_sea", "goto_drysea_phase"],
    phases: [
      ["goto_drysea_phase", "dry_sea"],
      ["warsat_hiveshore_phase", "hive_shore"],
      ["goto_hiveshore_phase_reliquary", "hive_shore"],
      ["access_minda_phase", "mind_a"],
      ["fodder_crypt_phase", "mind_a"],
      ["kill_crypt_phase", "crypt"],
      ["cleanup_crypt_phase", "crypt"],
    ],
    encounters: [
      { file: "enc_hive_shore_reliquary", group: 0x3e36929d, named: false },
      { file: "enc_mind_a_reliquary", group: 0x31978f1d, named: false },
      { file: "enc_crypt_reliquary", group: 0xd420fc29, named: false },
    ],
    doors: {
      goto_drysea_phase: ["device_hive_shore_door 1"],
      goto_hiveshore_phase_reliquary: ["device_hive_shore_door 0.45", "device_door_rumble 1", "device_door_rumble 0", "device_mind_a_story_door 1"],
      access_minda_phase: ["device_crypt_transition_door 1", "device_mind_a_strikeroom_grenade_blocker 1", "device_mind_a_jeffriestubes_door 1",
        "device_mind_a_exit_2 1", "device_mind_a_strikeroom_specialtube 0.4", "device_mind_a_mainroom_cores_3 1"],
      kill_crypt_phase: ["device_crypt_lights_arenaleft_floor 1", "device_crypt_lights_arenaright_hall 0", "device_crypt_lights_arenaleft_floor 0"],
    },
    regions: { dry_sea: 88, hive_shore: 120, mind_a: 128, crypt: 40 },
    minMembers: 100,
  },
  {
    world: "strike_overlord",
    neverShut: ["arena1_door_device 0"],
    title: "Shield Brothers",
    phaseBundle: "strike_overlord",
    binder: "0xf29221f5",
    start: ["0x7DB16DB9", "overlord_hold_goto_phase"],
    phases: [
      ["overlord_hold_goto_phase", "0x7DB16DB9"],
      ["overlord_hold_door_phase", "hold"],
      ["overlord_hold_tank_phase", "hold"],
      ["overlord_deck_goto_phase", "hold"],
      ["overlord_crux_goto_phase", "deck"],
      ["overlord_crux_boss_phase", "crux"],
      ["overlord_crux_post_boss_phase", "crux"],
    ],
    encounters: [
      { file: "enc_hold_overlord", group: 0xeff1b0c8, named: false },
      { file: "enc_deck_overlord", group: 0xce021118, named: false },
      { file: "enc_crux_overlord", group: 0xfe74a4d7, named: false },
    ],
    doors: {
      overlord_hold_goto_phase: ["bow_door_device 1", "wall_door_device 1", "bay1_door_device 0", "d_vent01 0"],
      overlord_hold_door_phase: ["d_vent01 1", "d_vent06 1", "bay1_door_device 1", "hanger1_door_device 1"],
      overlord_hold_tank_phase: ["d_vent01 0"],
      overlord_deck_goto_phase: ["deck_door_device 1", "hull_door_device 1"],
      overlord_crux_goto_phase: ["crux_door_device 1"],
      overlord_crux_boss_phase: ["arena1_door_device 1", "boss1_door_device 1"],
    },
    regions: { "0x7DB16DB9": 152, hold: 96, deck: 88, crux: 80 },
    minMembers: 100,
  },
  {
    world: "strike_kingpin",
    title: "Blighted Chalice",
    phaseBundle: "strike_kingpin",
    binder: "0x4786c0e0",
    start: ["wormway", "locked_wormway_phase"],
    phases: [
      ["locked_wormway_phase", "wormway"],
      ["scan_wormway_phase", "wormway"],
      ["goto_lowercitadel_phase", "lowercitadel"],
      ["goto_wisdom_phase", "wisdom"],
      ["goto_reactor_phase", "reactor"],
      ["outer_reactor_phase", "reactor"],
      ["boss_reactor_phase", "reactor"],
      ["end_reactor_phase", "reactor"],
    ],
    encounters: [
      { file: "strike_kingpin_lowercitadel", group: 0x6795a4ee, named: true },
      { file: "strike_kingpin_wisdom", group: 0xfd4a8ee2, named: true },
      { file: "strike_kingpin_wormway", group: 0xa773c623, named: true },
      { file: "strike_kingpin_reactor", group: 0x41a5545b, named: true },
    ],
    doors: {
      locked_wormway_phase: ["d_outer_door 1", "d_door_lock[0] 1", "d_door_lock[1] 0.1", "d_inner_door 0"],
      scan_wormway_phase: ["lock[0].lock_device 0.1", "d_door_lock[3] 1", "lock[2].lock_device 1", "d_inner_door 1"],
      goto_lowercitadel_phase: ["d_reactor_door 1"],
      outer_reactor_phase: ["d_darkness_door 0", "d_capacitor[0] 0"],
      boss_reactor_phase: ["d_darkness_door 1", "d_capacitor[1] 0.75", "d_centerpiece 1"],
    },
    regions: { lowercitadel: 40, wisdom: 104, wormway: 112, reactor: 72 },
    minMembers: 100,
  },
];

const ASSIST_SECONDS = 20; // the lab's usual delay (D1_AH_SCRIPTS_ASSIST), ours
const LIMIT_SECONDS = 7200; // ours: a generous replay budget in script seconds

const skipCompile = findBullshcript() ? false : "no built BullShcript checkout (set D1_BULLSHCRIPT_DIR)";

function sourceFiles(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...sourceFiles(path));
    else if (/\.(es|esp|esu|bs)$/.test(entry.name)) out.push(path);
  }
  return out;
}

// Every row-typed member the folder declares, with the names the host looks them up
// by (a phase's members under the phase row's name, a class instance's under its
// own name, an array element as name[i]), must be a row of its bundle with the row
// type of its native type. The replay's own check (unresolved bindings) only sees
// the members a run touches.
function declaredMembersProblems(bs, scripts, activity, content, phaseBundle) {
  const types = types56578(bs.api.ActivityBundleItemType);
  const byGroup = new Map(content.bundles.map((b) => [b.bundle >>> 0, b]));
  const classByName = new Map();
  for (const f of scripts.files) {
    const decl = scripts.schemaOf(f.path);
    if (decl?.name) classByName.set(decl.name, f.path);
  }
  const problems = [];
  let checked = 0;
  const expand = (path, prefix, rows, where) => {
    for (const m of scripts.schemaOf(path).members ?? []) {
      if (["method", "thread", "int", "bool", "real", "handle"].includes(m.kind)) continue;
      const arr = /^static_array<\s*(\w+)\s*,\s*(\d+)\s*>$/.exec(m.type);
      const type = arr ? arr[1] : m.type;
      for (let i = 0; i < (arr ? Number(arr[2]) : 1); i++) {
        const name = `${prefix}${m.name}${arr ? `[${i}]` : ""}`;
        if (classByName.has(type)) {
          expand(classByName.get(type), `${name}.`, rows, where);
          continue;
        }
        // an interactable (or device, capturable) is a host-side handle bound to an object row by the script
        if (STAND_IN_ROW_TYPE[type]) continue;
        // an activity flag is on the players, bound by identifier: no row
        if (type === "activity_flag") continue;
        if (type === "c_command_script") continue; // a ship's flight orders: the script's own
        // what listens for incidents, and a name: no row type of their own
        if (["interactable_incident_listener", "kill_incident_listener", "string_hash"].includes(type)) continue;
        const want = NATIVE_ROW_TYPE[type] ? types[NATIVE_ROW_TYPE[type]] : undefined;
        if (want === undefined) {
          problems.push(`${where}: ${name} has the type ${type}, which has no row type`);
          continue;
        }
        checked += 1;
        const row = rows.get(name);
        if (!row) problems.push(`${where}: ${name} (${type}) is not a row`);
        else if (row.typeId !== want) problems.push(`${where}: ${name} is a ${type} but the row's type is ${row.typeId}`);
      }
    }
  };
  const root = byGroup.get(bs.api.fnv1(phaseBundle) >>> 0);
  const rootRows = new Map(root.rows.map((r) => [r.name, r]));
  for (const m of scripts.schemaOf(activity.root).members.filter((x) => x.kind === "class_instance")) {
    expand(classByName.get(m.type), `${m.name}.`, rootRows, `phase ${m.name}`);
  }
  for (const f of scripts.files) {
    const decl = scripts.schemaOf(f.path);
    if (decl?.activityBundleName === undefined || f.path === activity.root) continue;
    const bundle = byGroup.get(decl.activityBundleName >>> 0);
    if (!bundle) {
      problems.push(`${f.path}: its bundle is not in the content`);
      continue;
    }
    expand(f.path, "", new Map(bundle.rows.map((r) => [r.name, r])), f.path.split("/").pop());
  }
  return { checked, problems };
}

for (const strike of STRIKES) {
  const { world } = strike;
  const FOLDER = join(SCRIPTS, world);
  const bundlesFile = bundlesPathFor(world);
  const skipReplay = skipCompile
    ? skipCompile
    : !bundlesFile
      ? `D1_BUNDLES_DIR is not set to the content export folder holding ${world}.json`
      : false;
  if (skipReplay) {
    console.log(`# ${world} replay skipped: ${skipReplay}`);
  }

  describe(`${strike.title} script folder (${world})`, () => {
    it("carries the licence header in every script", () => {
      const files = sourceFiles(FOLDER);
      assert.ok(files.length >= 10, "the folder has its scripts");
      for (const path of files) {
        const head = readFileSync(path, "utf8").split("\n", 2);
        assert.match(head[0], /^# SPDX-FileCopyrightText: /, path);
        assert.equal(head[1], "# SPDX-License-Identifier: GPL-2.0-or-later", path);
      }
    });

    it(`is what D1_SCRIPTS_DIR_FOR=${world}=<folder> names`, () => {
      assert.equal(scriptsDirFromEnv({ D1_SCRIPTS_DIR_FOR: `${world}=${FOLDER}` }, world), FOLDER);
      assert.ok(existsSync(join(FOLDER, `es/${world}/${world}.es`)));
    });

    it(`compiles with no errors and starts activity ${world} with its phases in order`, { skip: skipCompile }, async () => {
      const bs = await loadBullshcript();
      const scripts = ScriptSet.fromDir(bs.api, FOLDER);
      const activity = scripts.activity(world);
      assert.ok(activity, `a script starts ${world}`);
      assert.deepEqual(activity.phases.map((p) => [p.name, p.slice]), strike.phases);
      assert.equal(activity.start.startSlice, strike.start[0], "the strike starts in the region the activity table names");
      assert.equal(activity.missions.length, strike.phases.length);
      const errors = [...scripts.errorsByPath].flatMap(([path, list]) => list.map((e) => `${path}:${e}`));
      assert.deepEqual(errors, []);
      for (const { file, group, named } of strike.encounters) {
        const path = join(FOLDER, `es/${world}/${world}/${file}.es`);
        assert.ok(existsSync(path), `${file}.es is the encounter's script`);
        if (named) assert.equal(bs.api.fnv1(file) >>> 0, group, `${file} is fnv1 of its bundle's group id`);
        const decl = scripts.schemaOf(scripts.files.find((f) => basename(f.path) === `${file}.es`).path);
        assert.equal(decl.activityBundleName >>> 0, group, `${file} runs in the bundle 0x${group.toString(16)}`);
      }
    });
  });

  describe(`${strike.title}: the replay on the content export`, { skip: skipReplay }, () => {
    it("binds every declared member to a row of its bundle, with the row's type", async () => {
      const bs = await loadBullshcript();
      const scripts = ScriptSet.fromDir(bs.api, FOLDER);
      const { checked, problems } = declaredMembersProblems(bs, scripts, scripts.activity(world), readBundlesFile(bundlesFile), strike.phaseBundle);
      console.log(`# ${world}: ${checked} declared members checked against their rows`);
      assert.ok(checked > strike.minMembers, `the folder declares many members (${checked})`);
      assert.deepEqual(problems, []);
    });

    it(`runs from phase 0 to activity_complete through the ${strike.phases.length} phases in order, every assist logged`, async () => {
      process.env.D1_AH_SCRIPTS_DEVICE_ROWS = "1"; // the doors are device rows
      const bs = await loadBullshcript();
      const bundles = readBundlesFile(bundlesFile);
      const hashOf = new Map((bundles.slices ?? []).map((s) => [s.region_hash >>> 0, s.slice_set]));
      for (const [name, set] of Object.entries(strike.regions)) {
        const hash = /^0x/i.test(name) ? Number(name) >>> 0 : bs.api.fnv1(name) >>> 0; // a public slice set whose name was not found is its region hash
        assert.equal(hashOf.get(hash), set, `${name} is the region of slice set ${set}`);
      }
      const synth = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, FOLDER), bundles);
      assert.deepEqual(synth.notes, [`synthesised a lifetime binder for bundle ${strike.binder}`], "only the world's group needs one");
      const session = await ActivitySession.create({
        activity: world,
        assist: { kinds: new Set(["squad", "trigger", "interactable", "cinematic", "ready", "destructible"]), seconds: ASSIST_SECONDS },
        bs,
        bundles,
        emit: () => undefined,
        incidents: IncidentTable.load(),
        phaseIndex: 0,
        scripts: synth.scripts,
      });
      const loaded = session.loaded();
      assert.equal(loaded.stand_in, false, "on the content's own rows");
      assert.deepEqual(loaded.compile_errors, []);

      const messages = [];
      const take = (out) => messages.push(...out);
      take(session.handle({ type: "start" }));
      take(session.handle({ key: "0", type: "player_spawned" }));
      const ready = messages.find((m) => m.type === "ready");
      assert.deepEqual(ready.unresolved, [], "every member binds to a row of the content");

      let completeAt;
      const phaseAt = [];
      for (let tick = 1; tick <= LIMIT_SECONDS * session.tickHz; tick++) {
        const out = session.handle({ now: tick, type: "tick" });
        take(out);
        for (const m of out) if (m.type === "phase") phaseAt.push(`${m.name} ${Math.round(session.runtime.now)}`);
        if (completeAt === undefined && out.some((m) => m.type === "activity_complete")) {
          completeAt = session.runtime.now;
        }
        if (messages.some((m) => m.type === "ended")) break;
      }

      assert.deepEqual(
        messages.filter((m) => m.type === "phase").map((m) => m.name),
        strike.phases.map(([name]) => name),
        "the phases, once each, in order"
      );
      assert.ok(completeAt !== undefined, "activity_complete");
      assert.ok(completeAt <= LIMIT_SECONDS, `activity_complete within ${LIMIT_SECONDS} script seconds (at ${completeAt})`);
      assert.ok(messages.some((m) => m.type === "ended"), "the lifetime ends the game");
      console.log(`# ${world}: phases began at (script s) ${phaseAt.join(", ")}; activity_complete at ${Math.round(completeAt)} s, ${session.assistList().length} assists`);

      const logs = messages.filter((m) => m.type === "log").map((m) => m.text);
      assert.deepEqual(logs.filter((t) => /thread \S+ failed|is not a row/.test(t)), [], "no script thread failed and no member is an inert handle");
      // each listed door is ordered to that position while that phase is the current one
      let phase;
      const ordered = new Set();
      for (const m of messages) {
        if (m.type === "phase") phase = m.name;
        const order = m.type === "log" && /(\S+) t22#\d+ device position ([\d.]+) stamp/.exec(m.text);
        if (order) ordered.add(`${phase} ${order[1]} ${Math.round(Number(order[2]) * 100) / 100}`); // positions are sent as floats
      }
      const missing = Object.entries(strike.doors ?? {}).flatMap(([name, doors]) => doors.map((d) => `${name} ${d}`)).filter((d) => !ordered.has(d));
      if (missing.length) console.log([...ordered].join("\n"));
      assert.deepEqual(missing, []);
      const shut = (strike.neverShut ?? []).filter((d) => [...ordered].some((o) => o.endsWith(` ${d}`)));
      assert.deepEqual(shut, [], "nobody is shut out: these closing orders of the capture are not written");
      const assists = session.assistList();
      assert.ok(assists.length > 0, "the lab assist released the player-only waits");
      assert.equal(
        logs.filter((t) => t.includes("ASSIST (lab, synthetic)")).length,
        assists.length,
        "every assist is logged"
      );
    });
  });
}

it("Shield Brothers' engine bay and hall squads are placed on the task that has their name", () => {
  const w = "strike_overlord";
  const text = readFileSync(join(SCRIPTS, w, "es", w, w, "enc_hold_overlord.es"), "utf8");
  for (const [squad, task] of [
    ["engine_bay_squad1", "0xFC32A23E"], ["engine_bay_squad2", "0xFC32A23D"], ["engine_bay_squad3", "0xFC32A23C"],
    ["hall_high_squad1", "0xE3762D0D"], ["hall_low_squad1", "0x9F997041"], ["hall_low_squad2", "0x9F997042"],
  ]) {
    const order = text.indexOf(`${squad}.set_task("${task}")`);
    assert.ok(order > 0 && text.includes(`${squad}.set_objective(objective_overlord_door_to_tank)`), `${squad} has its order`);
    assert.ok(text.indexOf(squad, order + squad.length) > 0, `${squad} is used after its order`);
  }
});

it("Blighted Chalice's wormway names the boss safeguard hop-on and ends the knight's fight when he gets away", () => {
  const w = "strike_kingpin";
  const text = readFileSync(join(SCRIPTS, w, "es", w, w, "strike_kingpin_wormway.es"), "utf8");
  assert.match(text, /^hop_on ho_boss_safeguard$/m, "the hop-on is declared");
  assert.match(text, /^object_filter of_boss_safeguard$/m, "the filter is declared");
  assert.match(text, /of_boss_safeguard\.add\(sq_boss\)/, "the filter names the knight");
  assert.match(text, /ho_boss_safeguard\.set_filter\(of_boss_safeguard\)/, "the hop-on reads the filter");
  assert.match(text, /sq_boss__knight\.get_health_fraction\(\) < 0\.05 or group_dead\(\[sq_boss\]\)/, "the fight ends when he gets away, not at his fall");
  assert.match(text, /sq_boss\.remove\(\)/, "he leaves, not killed");
});

const chalice = bundlesPathFor("strike_kingpin", process.env);
const noChalice = !findBullshcript() ? "no built BullShcript checkout" : !chalice ? "no content export (set D1_BUNDLES_DIR)" : false;
if (noChalice) console.log(`# Malok in the wormway skipped: ${noChalice}`);
// The safeguard takes every kind of damage times 0: on him while he fights, his health never falls and nothing ends the fight.
it("Blighted Chalice: Malok can be hurt in the wormway, and only as he gets away is he out of reach, for 8 s (replay)", { skip: noChalice }, async () => {
  const w = "strike_kingpin", WORMWAY = 0xa773c623;
  const bs = await loadBullshcript();
  const bundles = readBundlesFile(chalice);
  const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, join(SCRIPTS, w)), bundles);
  const session = await ActivitySession.create({
    activity: w, assist: { kinds: new Set(["trigger", "ready", "interactable"]), seconds: 2 }, bs, bundles, emit: () => undefined,
    incidents: IncidentTable.load(), phaseIndex: 1, scripts,
  });
  const rows = bundles.bundles.find((b) => b.bundle >>> 0 === WORMWAY).rows;
  const index = (name) => rows.find((r) => r.name === name).typeIndex;
  const phases = [], falls = [], seen = new Set();
  let safeguard = false, there = false;
  const send = (msg) => {
    for (const m of session.handle(msg)) {
      if (m.type === "phase") phases.push(m.name);
      for (const c of m.type === "rows" ? m.changes : []) {
        if (c.item.bundle >>> 0 !== WORMWAY) continue;
        if (c.item.typeId === 24 && c.item.typeIndex === index("ho_boss_safeguard")) safeguard = Boolean(c.state.filter);
        if (c.kind !== "squad") continue;
        if (c.item.typeIndex === index("sq_boss")) there = c.state.bodies > 0;
        else if (c.state.bodies > 0 && !seen.has(c.item.typeIndex)) {
          seen.add(c.item.typeIndex);
          falls.push({ at: session.runtime.now, bodies: c.state.bodies, of: { bundle: c.item.bundle, type_index: c.item.typeIndex } });
        }
      }
    }
  };
  // everybody but him stands for 3 s and falls
  const tick = () => {
    send({ type: "tick", now: session.ticks + 1 });
    for (const f of [...falls]) {
      const age = session.runtime.now - f.at;
      if (!f.up && age > 0.5) { f.up = true; send({ type: "squad_alive", ...f.of, count: f.bodies }); }
      if (age < 3) continue;
      falls.splice(falls.indexOf(f), 1);
      send({ type: "squad_tally", ...f.of, tally: [f.bodies] });
      send({ type: "squad_alive", ...f.of, count: 0 });
    }
  };
  const run = (seconds, until = () => false) => { for (let i = 0; i < seconds * session.tickHz && !until(); i++) tick(); };
  const tell = (type, name, more) => send({ type, bundle: WORMWAY, type_index: index(name), ...more });
  const health = (fraction) => tell("actor_health", "sq_boss__knight", { fraction });
  send({ type: "start" });
  send({ type: "player_spawned", key: "0" });
  run(900, () => there);
  assert.ok(there, "he comes");
  assert.equal(safeguard, false, "he can be hurt as he comes");
  tell("squad_alive", "sq_boss", { count: 1 });
  run(5);
  health(0.2);
  run(5);
  assert.deepEqual([safeguard, there], [false, true], "and as he fights");
  health(0.04);
  run(2);
  assert.deepEqual([safeguard, there], [true, true], "out of reach as he gets away");
  run(8);
  assert.deepEqual([safeguard, there], [false, false], "8 s later he is gone, and the safeguard with him");
  run(30, () => phases.includes("goto_lowercitadel_phase"));
  assert.ok(phases.includes("goto_lowercitadel_phase"), `the strike goes on: ${phases}`);
});

const crux = bundlesPathFor("strike_overlord", process.env);
const noCrux = !findBullshcript() ? "no built BullShcript checkout" : !crux ? "no content export (set D1_BUNDLES_DIR)" : false;
if (noCrux) console.log(`# Shield Brothers' reinforcements skipped: ${noCrux}`);
describe("Shield Brothers: who comes when (replay, assist off)", { skip: noCrux }, () => {
  const open = async (phaseIndex) => {
    const w = "strike_overlord";
    const bs = await loadBullshcript();
    const bundles = readBundlesFile(crux);
    const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, join(SCRIPTS, w)), bundles);
    const session = await ActivitySession.create({ activity: w, bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex, scripts });
    const rows = bundles.bundles.flatMap((b) => b.rows.map((r) => ({ ...r, bundle: b.bundle })));
    const bodies = new Map();
    const orders = new Map();
    const take = (out) => {
      for (const c of out.filter((m) => m.type === "rows").flatMap((m) => m.changes)) {
        const row = rows.find((r) => r.bundle === c.item.bundle && r.typeIndex === c.item.typeIndex);
        if (c.kind !== "squad") continue;
        bodies.set(row.name, c.state.bodies ?? 0);
        if (c.state.objective) orders.set(row.name, rows.find((r) => r.bundle === c.state.objective.bundle && r.typeIndex === c.state.objective.typeIndex).name);
      }
    };
    const tell = (type, name, more) => {
      const r = rows.find((x) => x.name === name);
      take(session.handle({ type, bundle: r.bundle, type_index: r.typeIndex, ...more }));
    };
    const wait = (seconds) => { for (let i = 0; i < seconds * session.tickHz; i++) take(session.handle({ now: session.ticks + 1, type: "tick" })); };
    const alive = (names) => { for (const n of names) tell("squad_alive", n, { count: bodies.get(n) }); wait(2); };
    const fell = (names) => {
      for (const n of names) {
        tell("squad_tally", n, { tally: [bodies.get(n)] });
        tell("squad_alive", n, { count: 0 });
      }
      wait(6);
    };
    take(session.handle({ type: "start" }));
    take(session.handle({ key: "0", type: "player_spawned" }));
    wait(5);
    return { alive, bodies, fell, orders, session, tell, wait, rows, take };
  };

  it("each boss gets his Cabal on the clock and again as he leaves at half his health, and the last fight has its own", async () => {
    const s = await open(5);
    const { alive, bodies, fell, tell, wait } = s;
    const up = (names) => names.every((n) => bodies.get(n) > 0);
    const none = (names) => names.every((n) => !bodies.get(n));
    const used = s.rows.find((r) => r.name.endsWith("pf_interact_boss_placement._object")).importIdent;
    s.take(s.session.handle({ key: "0", type: "interaction", names: [used] }));
    wait(20);
    for (const [boss, member, wave, more, next, pause] of [
      ["sq_boss_melee", "sq_boss_melee__boss_melee", ["sq_psions01", "sq_psions02", "sq_phalanx01"], ["sq_enforcers_lite01", "sq_enforcers_lite02"], ["sq_boss_mortar"], 42],
      ["sq_boss_mortar", "sq_boss_mortar__boss_mortar", ["sq_legionary01", "sq_legionary02", "sq_centurion01"], ["sq_enforcers_heavy01", "sq_enforcers_anchor02"], ["sq_boss_melee", "sq_boss_mortar"], 56],
    ]) {
      assert.ok(up([boss]), `${boss} has come`);
      alive([boss]);
      tell("actor_health", member, { fraction: 0.6 });
      wait(26);
      assert.ok(up(wave) && up([boss]) && none(more), `${boss}: his first group on the clock`);
      alive(wave);
      tell("actor_health", member, { fraction: 0.45 });
      wait(4);
      assert.ok(none([boss]), `${boss} has left`);
      assert.ok(up(more), `${boss}: the second group as he leaves`);
      alive(more);
      tell("squad_alive", boss, { count: 0 });
      wait(pause);
      assert.ok(up(next), `${next} on the clock, whoever still stands`);
    }
    const mixed = ["sq_mixed01", "sq_mixed02", "sq_enforcers_anchor01"];
    alive(["sq_boss_melee", "sq_boss_mortar"]);
    wait(12);
    assert.ok(up(mixed), "with their Cabal");
    assert.ok(none(["sq_enforcers_heavy02", "sq_mixed03"]));
    fell(["sq_boss_melee"]);
    assert.ok(up(["sq_enforcers_heavy02", "sq_mixed03"]), "the last ones once the first boss is down");
  });

  it("the Taken stand on the way to the deck, with the order of that way", async () => {
    const s = await open(3);
    for (const n of ["sq_goto_deck01_taken", "sq_goto_deck02_taken", "sq_goto_deck03_taken", "sq_goto_deck04_taken"]) {
      assert.ok(s.bodies.get(n) > 0, `${n} is there`);
      assert.equal(s.orders.get(n), "objective_overlord_goto_deck", n);
    }
  });
});
