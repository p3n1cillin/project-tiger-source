// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// The Moon story missions follow the 56578 reference script (and, where 56578 has none, the older build's): the squads of The World's
// Grave (act_moon_m3_lowercitadel) and Chamber of Night (act_moon_m5_strength) are placed on the tasks the reference names, in its
// order and with its waits, the Strength console follows the reference's scan timeline and the cutters drop their squads. Text checks
// always run; the replays need the private content export (D1_BUNDLES_DIR) and skip without it. Offline: synthetic assisted squads and
// triggers in the host's own script run. Nothing here says a squad moves, or a cutter flies, in game.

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
const M3 = "act_moon_m3_lowercitadel";
const M5 = "act_moon_m5_strength";
const text = (w, file) => readFileSync(join(SCRIPTS, w, "es", w, w, file), "utf8");
const inOrder = (src, steps, from = 0) => {
  let at = from;
  for (const s of steps) {
    const i = src.indexOf(s, at);
    assert.ok(i >= 0, `${s} follows the one before it`);
    at = i + s.length;
  }
};

describe("script text", () => {
  it("Chamber of Night's approach places its squads on the reference's tasks around the cutter's drop", () => {
    const s = text(M5, "enc_strength_m5.es");
    inOrder(s, [
      'place_on_task(sq_cave_ledge, "0xD9AB9511")', 'place_on_task(sq_hall, "0xD8DFEE1D")', 'place_on_task(sq_annex_troopers, "0x5CD5B2D1")', "cutter_enter()", "sleep(8)",
      'sq_cave_floor.set_task("0x8231A2B3")', "sleep(2)", "sq_cutter__pilot.drop_squad(sq_cave_floor)", "sleep(3)", "cutter_leave()", "sleep_until(sq_cutter.alive_count() == 0)",
      'place_on_task(sq_tower, "0x0F2672E5")', 'place_on_task(sq_bridge, "0x5DDC569C")', "seq_wave_announce1.start()",
    ], s.indexOf("script sc_bubble"));
    assert.match(s, /script sc_thrall_rush\(\):\n(?: {4}pt_thrall_rush\.reset\(\)\n)? {4}sleep_until\(pt_thrall_rush\.is_triggered\(\)\)\n {4}sleep\(1\)\n {4}place_on_task\(sq_m5_thrall_a, "0x9156048B"\)/);
    assert.match(s, /script sc_thrall_rush_b\(\):\n(?: {4}pt_thrall_rush_b\.reset\(\)\n)? {4}sleep_until\(pt_thrall_rush_b\.is_triggered\(\)\)\n {4}sleep\(1\)\n {4}place_on_task\(sq_m5_thrall_b, "0x9156048B"\)/);
  });
  it("The World's Grave's Strength squads go in on the reference's tasks and the scan runs its timeline", () => {
    const s = text(M3, "enc_strength_m3.es");
    inOrder(s, [
      'place_on_task(sq_m3_guard_front, "0xE44052CC")', 'place_on_task(sq_m3_guard_rear, "0xE44052CC")', "o_m3_doors.create()", "o_m3_doors.set_device_position(1)",
    ], s.indexOf("script sc_kill"));
    inOrder(s, ['place_on_task(sq_m3_thrall_intro, "0x384EF6E2")', 'place_on_task(sq_m3_guard_entry, "0x90642075")'], s.indexOf("script sc_intro_thrall"));
    inOrder(s, ["sleep(3)", 'place_on_task(sq_m3_thrall_stairs, "0xC951DCDD")', "sleep(3)", 'place_on_task(sq_m3_trooper_stairs, "0x36135323")'], s.indexOf("script sc_stairs"));
    inOrder(s, [
      "o_m3_console_cage.create()", "sleep(1)", "o_m3_console_scan.set_device_position(0.3)", "sleep(5)", "o_m3_spec_ops.create()", "sleep(1)", "sleep(2)", "o_m3_doors.create()", "sleep(2)",
      'place_on_task(sq_m3_rear, "0x4EA73E1E")', 'place_on_task(sq_m3_thrall_a, "0xF705539D")', "sleep(9)", 'place_on_task(sq_m3_push_a_a, "0x07FDAD6B")', "sleep(22)",
      'place_on_task(sq_m3_exploder1, "0xF705539D")', "sleep(3)", 'place_on_task(sq_m3_exploder2, "0xF705539D")', "sleep(13)", 'place_on_task(sq_m3_push_b_a, "0x07FDAD6B")', "sleep(19)",
      "o_m3_console_scan.set_device_position(1)", "o_m3_console_cage.set_device_position(1)", "sleep(1)", "o_m3_console_cage.delete_object()",
    ], s.indexOf("script sc_defend"));
  });
  it("The Lower Citadel and the Hall of Wisdom place each group on the reference's task at its own volume", () => {
    const l = text(M3, "enc_lowercitadel_amb1.es");
    for (const [sq, task] of [
      ["sq_strength_wave1", "0xE60B0F71"], ["sq_strength_trans", "0xF25CEA8D"], ["sq_wisdom_trans", "0x3C18FBCE"], ["sq_wisdom_wave1", "0xDE76F79F"], ["sq_hall_wisdom", "0xDE76F79F"],
      ["sq_hall_strength", "0xE60B0F71"], ["sq_arena", "0x91D0E73E"], ["sq_arena_minions", "0xF071D9A4"], ["sq_arena_minions_2", "0xF071D9A4"],
    ]) assert.ok(l.includes(`place_on_task(${sq}, "${task}")`), `${sq} on ${task}`);
    assert.ok(l.includes('cutter_drop_wisdom("0x288BE48A")'), "the wisdom Knights are dropped on their task");
    assert.ok(!/ours \(name match\)/.test(l), "no squad is left to the name-match stand-in");
    const w = text(M3, "enc_wisdom_amb1.es");
    inOrder(w, ['place_on_task(sq_landing_trooper, "0x97E383DA")', 'place_on_task(sq_hub_trooper, "0x268AB802")', 'place_on_task(sq_hub_wizard, "0xCEA4A494")', 'place_on_task(sq_bridge_trooper, "0x7B4421FA")']);
  });
});

const skip = bundlesPathFor(M3, process.env) ? false : "no content export (set D1_BUNDLES_DIR)";
if (skip) console.log(`# skipped: ${skip}`);

async function replay(world, seconds) {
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

const M6 = "act_moon_m6_reactor";
describe("Shrine of Oryx's Wisdom side", () => {
  it("each Wisdom group goes in at its own volume on the reference's task, the cutter drops the Knights", () => {
    const l = text(M6, "enc_lowercitadel_amb1.es");
    for (const [sq, task] of [["sq_wisdom_trans", "0x3C18FBCE"], ["sq_wisdom_wave1", "0xDE76F79F"], ["sq_wisdom_wave2", "0xDE76F79F"], ["sq_hall_wisdom", "0xDE76F79F"]]) {
      assert.ok(l.includes(`place_on_task(${sq}, "${task}")`), `${sq} on ${task}`);
    }
    assert.ok(l.includes('sq_drop_wisdom.set_task("0x288BE48A")'), "the Knights have the drop task");
    assert.ok(l.indexOf("sq_drop_wisdom_cutter__pilot.drop_squad(sq_drop_wisdom)") > l.indexOf("sq_drop_wisdom_cutter__pilot.execute(__cs)"), "dropped after the cutter comes in");
    for (const [thread, trigger] of [["sc_strike_front", "pt_strike_front"], ["sc_wisdom_wave", "pt_wisdom_wave"], ["sc_wisdom_hall", "pt_wisdom_hall"], ["sc_dropship_wisdom", "pt_dropship_wisdom"]]) {
      assert.match(l, new RegExp(`script ${thread}\\(\\):\\n(?: {4}${trigger}\\.reset\\(\\)\\n)? {4}sleep_until\\(${trigger}\\.is_triggered\\(\\)\\)\\n {4}sleep\\(1\\)`));
    }
    assert.ok(!/ours \(name match\)/.test(l), "no squad is left to the name-match stand-in");
  });
});

const M1 = "act_moon_m1_launchtubes";
const ACC = "bundle_2495f541.es";
const LT = "bundle_43f9e8c0.es";
describe("The Dark Beyond's script text", () => {
  it("the accelerator's two dropships drop the reference's squads on its tasks, in its order", () => {
    const a = text(M1, ACC);
    inOrder(a, ['sq_interior_back.set_task("0x437C398D")', 'sq_interior_melee.set_task("0x89055BCC")'], a.indexOf("script sc_false_start"));
    inOrder(a, ["ship_enter_west()", "pt_drop_exit.reset()", 'sq_interior_front.set_task("0x437C398D")', "sleep(2)", 'sq_drop_initial.set_task("0x81B1F773")', "drop_squad(sq_drop_initial)", "sleep(5)", "ship_leave_west()"], a.indexOf("script sc_west_ship"));
    inOrder(a, [
      "sleep(1)", "seq_accel_audio_true_start.start()", "sleep(5)", "ship_enter_east_1()", "sleep(8)", 'sq_drop_a.set_task("0x6D32C3A5")', "drop_squad(sq_drop_a)", "drop_squad(sq_drop_c)", "sleep(5)", "ship_leave_east_1()",
      "sleep(15)", "ship_enter_east_2()", "sleep_until(pt_accel_exit.is_triggered())", 'sq_drop_d.set_task("0x6D32C3A5")', "drop_squad(sq_drop_d)", "sleep(5)", "ship_leave_east_2()",
    ], a.indexOf("script sc_east_ship_first"));
    inOrder(a, ['sq_drop_d.set_task("0xA66A1E64")', "sleep(9)", 'sq_north_dome', '"0xAA129FDF"', '"0xF27BDC30"', '"0x095E0E9E"', '"0x407B9797"', '"0xCFC8F72A"', 'sq_pike_a.set_task("0x02BB4AA3")'], a.indexOf("script sc_after_wave"));
  });
  it("the gate's locks are deleted before its squads go in, and the court's groups come in on their tasks", () => {
    const l = text(M1, LT);
    inOrder(l, ["o_gate_lock01.delete_object()", "o_gate_lock02.delete_object()", "o_gate_lock03.delete_object()", "sleep(2)", 'sq_gate_knights.set_task("0x08537110")', 'sq_gate_thrall_intro.set_task("0xEC99A71D")', "sleep(2)", 'sq_gate_thrall_intro.set_task("0xA422EB12")'], l.indexOf("script sc_gate"));
    assert.ok(!/o_gate_lock0\d\.create\(\)/.test(l.slice(l.indexOf("def begin_gate"))), "no lock is created by the gate");
    for (const [sq, task] of [["sq_court_low_a", "0x229BBEA8"], ["sq_court_high_a", "0x9F6DB313"], ["sq_court_high_a_b", "0x9F6DB313"], ["sq_court_high_b", "0x5DC1A5B7"]]) assert.ok(l.includes(`${sq}.set_task("${task}")`), `${sq} on ${task}`);
  });
  it("the cinematic phase comes before the door phase, as the reference orders them", () => {
    const root = readFileSync(join(SCRIPTS, M1, "es", M1, `${M1}.es`), "utf8");
    assert.ok(root.indexOf("@phase(\"phase_4_launchtubes\"") < root.indexOf("@phase(\"phase_door_launchtubes\""));
    const door = text(M1, `${M1}_mission7.esp`);
    assert.match(door, /sleep\(4\)\n {4}tg_moon_m1_door_so\.activate\(\)\n {4}seq_wave_announce\.start\(\)\n {4}sleep\(3\)\n {4}pf_gen_obj_kill_all\.announce\(\)/);
    assert.match(door, /sleep_until\(bundle_43f9e8c0\.court_interior_reached\(\)\)\n {4}sleep\(2\)\n {4}pf_gen_obj_kill_all\.finish\(\)/);
    assert.ok(!/sleep\(3\)\n {4}set_activity_complete/.test(text(M1, `${M1}_mission9.esp`)), "the activity completes on the pickup");
  });
});

describe("The Dark Beyond on the content export", { skip }, () => {
  it("the gate opens after the cinematic and the door phase's waits follow the reference", async () => {
    const logs = await replay(M1, 500);
    const at = (re) => {
      const l = logs.find((x) => re.test(x.text));
      assert.ok(l, `a log for ${re}`);
      return l.t;
    };
    const m6 = at(/mission act_moon_m1_launchtubes_mission6 main finished/);
    const m7 = at(/mission act_moon_m1_launchtubes_mission7 starting/);
    assert.ok(m7 >= m6, "the door phase follows the cinematic phase");
    const locks = at(/^lua o_gate_lock01 t4#\d+ object absent .*delete_object/);
    assert.ok(locks >= m7 && locks < m7 + 1, "the locks go as the door phase starts");
    near(at(/^lua sq_gate_knights:set_task\(0x08537110\)/), locks + 2, "the Knights go in 2 s after the locks");
    near(at(/door_so t30#\d+ trigger group activate/), m7 + 4, "the trigger group comes on 4 s in");
    near(at(/^lua sq_drop_initial:set_task\(0x81B1F773\)/) - at(/^lua sq_interior_front:set_task\(0x437C398D\)/), 2, "the first drop is 2 s after the front Fallen");
  });
});

function near(a, b, what) {
  assert.ok(Math.abs(a - b) < 0.5, `${what}: ${a} vs ${b}`);
}
