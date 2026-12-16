// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// Arming player triggers in generated scripts: the generators' shared pass puts the arm (reset()) before the first
// wait on a trigger, the host writes the trigger row armed, and only the client's trigger report releases the wait.
// Synthetic scripts; skips when no built BullShcript checkout is found.

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet } from "../src/scripts.mjs";
import { ActivitySession } from "../src/session.mjs";
import { armPolledWaits, armTriggerWaits } from "../tools/strike-gen/arm.mjs";
import { objectiveClass } from "../tools/strike-gen/lib.mjs";
import { SYNTHETIC_FILES } from "./synthetic.mjs";

const skip = findBullshcript() ? false : "no built BullShcript checkout (set D1_BULLSHCRIPT_DIR)";

describe("armTriggerWaits", () => {
  it("arms before the first wait on a declared trigger, once, and only there", () => {
    const text = [
      "player_trigger pt_a",
      "player_trigger pt_b bind(tv_b)",
      "player_trigger pt_c",
      "def polled():",
      "    return pt_c.is_triggered()",
      "script main():",
      "    sleep_until(pt_a.is_triggered())",
      "    sleep_until_timeout(pt_a.is_triggered() or pt_b.is_triggered(), 60)",
      "    sleep_until(other.is_triggered())",
      "",
    ].join("\n");
    assert.equal(
      armTriggerWaits(text),
      [
        "player_trigger pt_a",
        "player_trigger pt_b bind(tv_b)",
        "player_trigger pt_c",
        "def polled():",
        "    return pt_c.is_triggered()",
        "script main():",
        "    pt_a.reset()",
        "    sleep_until(pt_a.is_triggered())",
        "    pt_b.reset()",
        "    sleep_until_timeout(pt_a.is_triggered() or pt_b.is_triggered(), 60)",
        "    sleep_until(other.is_triggered())",
        "",
      ].join("\n")
    );
  });

  it("leaves a script that arms the trigger itself, and one with no trigger, alone", () => {
    const own = "player_trigger pt_a\nscript main():\n    pt_a.reset()\n    sleep_until(pt_a.is_triggered())\n";
    assert.equal(armTriggerWaits(own), own);
    const none = "script main():\n    sleep_until(x.is_triggered())\n";
    assert.equal(armTriggerWaits(none), none);
  });

  it("the shared objective class arms its trigger as the objective goes active", () => {
    for (const vol of [false, true]) {
      const { text } = objectiveClass("w", { comp: true, inc: true, trig: true, vol });
      assert.match(text, /set_active\(\)\n    _player_trigger\.reset\(\)\n\ndef reached\(\)/);
    }
    assert.doesNotMatch(objectiveClass("w", { comp: true, inc: true, trig: false, vol: false }).text, /reset\(\)/);
  });
});

const GATE = `player_trigger pt_gate

script init():
    pass

script complete():
    pass

script main():
    sleep_until(pt_gate.is_triggered())
    set_activity_complete()
`;

async function gateSession(esp) {
  const files = SYNTHETIC_FILES.filter((f) => f.path.includes("story_common") || f.path.includes("test_cine/test_cine.es")).map((f) =>
    f.path.endsWith("test_cine.es") ? { ...f, text: f.text.replace(/test_cine_mission2 test_phase_b\n/, "").replace(/@phase\("test_phase_b".*\n/, "") } : f
  );
  files.push({ path: "es/testland/test_cine/test_cine_mission1.esp", text: esp });
  const bs = await loadBullshcript();
  return ActivitySession.create({ activity: "test_cine", bs, emit: () => undefined, incidents: new IncidentTable(), scripts: new ScriptSet(bs.api, files) });
}

const tickAll = (s, n) => {
  const all = [];
  for (let i = 0; i < n; i++) all.push(...s.handle({ now: s.ticks + 1, type: "tick" }));
  return all;
};
const rowsOf = (msgs, kind) => msgs.filter((m) => m.type === "rows").flatMap((m) => m.changes).filter((c) => c.kind === kind);

describe("armPolledWaits", () => {
  const DEF = [
    "encounter_handle enc_x",
    "player_trigger pt_a",
    "player_trigger pt_b",
    "player_trigger pt_own",
    "bool kill_done = false",
    "def arrived():",
    "    return pt_a.is_triggered()",
    "# a comment at column 0 does not end the body",
    "def either():",
    "    return kill_done or pt_b.is_triggered()",
    "def blocking():",
    "    pt_own.reset()",
    "    sleep_until(pt_own.is_triggered())",
    "def own_poll():",
    "    return pt_own.is_triggered()",
    "",
  ].join("\n");
  const files = new Map([["enc_x", DEF]]);
  const MISSION = (...waits) => ["encounter_handle enc_x", "script main():", ...waits.map((w) => `    ${w}`), ""].join("\n");

  it("arms the trigger a polled def reads, on the line before the wait, once", () => {
    const text = MISSION("sleep_until(enc_x.arrived())", "sleep_until_timeout(enc_x.arrived(), 5)");
    assert.equal(
      armPolledWaits(text, files),
      MISSION("enc_x.pt_a.reset()", "sleep_until(enc_x.arrived())", "sleep_until_timeout(enc_x.arrived(), 5)")
    );
  });

  it("arms a combined predicate, and a def in the waiting file's own text", () => {
    assert.match(armPolledWaits(MISSION("sleep_until(enc_x.either() and other.f())"), files), /    enc_x\.pt_b\.reset\(\)\n    sleep_until/);
    const same = new Map();
    const text = DEF + "script main():\n    sleep_until(arrived())\n";
    assert.match(armPolledWaits(text, same), /    pt_a\.reset\(\)\n    sleep_until\(arrived\(\)\)/);
  });

  it("leaves alone a trigger its file resets, a wait that already arms it, and a def nothing waits on", () => {
    for (const text of [MISSION("sleep_until(enc_x.own_poll())"), MISSION("enc_x.pt_a.reset()", "sleep_until(enc_x.arrived())"), MISSION("x = enc_x.arrived()")]) {
      assert.equal(armPolledWaits(text, files), text);
    }
  });

  it("is a no-op on text it has already armed", () => {
    const once = armPolledWaits(MISSION("sleep_until(enc_x.arrived())"), files);
    assert.equal(armPolledWaits(once, files), once);
  });
});

const POLLED_ENC = `@activity_bundle("enc_gate")

player_trigger pt_bottom

def arrived():
    return pt_bottom.is_triggered()
`;

const POLLED_PHASE = `encounter_handle enc_gate

script init():
    pass

script complete():
    pass

script main():
    sleep_until(enc_gate.arrived())
    set_activity_complete()
`;

async function polledSession(esp) {
  const files = SYNTHETIC_FILES.filter((f) => f.path.includes("story_common") || f.path.includes("test_cine/test_cine.es")).map((f) =>
    f.path.endsWith("test_cine.es") ? { ...f, text: f.text.replace(/test_cine_mission2 test_phase_b\n/, "").replace(/@phase\("test_phase_b".*\n/, "") } : f
  );
  files.push({ path: "es/testland/test_cine/test_cine_mission1.esp", text: esp });
  files.push({ path: "es/testland/test_cine/enc_gate.es", text: POLLED_ENC });
  const bs = await loadBullshcript();
  return ActivitySession.create({ activity: "test_cine", bs, emit: () => undefined, incidents: new IncidentTable(), scripts: new ScriptSet(bs.api, files) });
}

describe("a trigger waited on through a polled def (the ketch den's pt_bottom shape)", { skip }, () => {
  it("holds unarmed, arms through the world pass, and releases on the client's trigger message", async () => {
    let s = await polledSession(POLLED_PHASE);
    s.handle({ type: "start" });
    s.handle({ key: "7", type: "player_spawned" });
    let out = tickAll(s, 60);
    assert.equal(rowsOf(out, "playerTrigger").length, 0, "unarmed: no trigger row for the client to fire");
    assert.equal(out.some((m) => m.type === "activity_complete"), false);

    const armedText = armPolledWaits(POLLED_PHASE, new Map([["enc_gate", POLLED_ENC]]));
    assert.match(armedText, /    enc_gate\.pt_bottom\.reset\(\)\n    sleep_until\(enc_gate\.arrived\(\)\)/);
    s = await polledSession(armedText);
    s.handle({ type: "start" });
    s.handle({ key: "7", type: "player_spawned" });
    out = tickAll(s, 60);
    const armed = rowsOf(out, "playerTrigger");
    assert.ok(armed.length > 0, "the arm row is written");
    assert.equal(armed.at(-1).state.enabled, true);
    assert.equal(out.some((m) => m.type === "activity_complete"), false, "holds until the client reports");
    const c = armed.at(-1);
    s.handle({ bundle: c.item.bundle, type: "trigger", type_index: c.item.typeIndex });
    out = tickAll(s, 60);
    assert.ok(out.some((m) => m.type === "activity_complete"), "advances after the trigger report");
  });
});

describe("a trigger wait on synthetic scripts", { skip }, () => {
  it("holds unarmed, writes the arm row once armed, and the client's report releases it", async () => {
    // unarmed: the wait holds and no trigger row is ever written, so the client has nothing to fire
    let s = await gateSession(GATE);
    s.handle({ type: "start" });
    s.handle({ key: "7", type: "player_spawned" });
    let out = tickAll(s, 60);
    assert.equal(rowsOf(out, "playerTrigger").length, 0);
    assert.equal(out.some((m) => m.type === "activity_complete"), false);

    // armed by the shared pass: the row is written armed, the wait still holds, then the report advances it
    s = await gateSession(armTriggerWaits(GATE));
    s.handle({ type: "start" });
    s.handle({ key: "7", type: "player_spawned" });
    out = tickAll(s, 60);
    const armed = rowsOf(out, "playerTrigger");
    assert.ok(armed.length > 0, "the arm row is written");
    assert.equal(armed.at(-1).state.enabled, true);
    assert.equal(out.some((m) => m.type === "activity_complete"), false, "holds until the client reports");
    const c = armed.at(-1);
    s.handle({ bundle: c.item.bundle, type: "trigger", type_index: c.item.typeIndex });
    out = tickAll(s, 60);
    assert.ok(out.some((m) => m.type === "activity_complete"), "advances after the trigger report");
  });
});
