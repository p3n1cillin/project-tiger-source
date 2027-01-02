// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// A party that ran through a place before the script waited for it (#2073). A trigger remembers the visit (early_triggers.mjs), but
// a player monitor only says who is inside now. The final of A Ranger Found is replayed on the content export (D1_BUNDLES_DIR; skips without it);
// the other three missions' waits are read as text. Offline: nothing here says a mission works in game.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";

const SCRIPTS = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578");
const W = "mission_marathon_hunter";
const file = bundlesPathFor(W);
const skip = !findBullshcript() ? "no built BullShcript checkout (set D1_BULLSHCRIPT_DIR)" : !file && `D1_BUNDLES_DIR is not set to the content export folder holding ${W}.json`;

const MONITORS = ["pm_final_anchors01_spawn", "pm_final_ambush02_spawn", "pm_final_ambush03_spawn"];
const GROUPS = [
  ["sq_final_tevis_ambush01a", "sq_final_tevis_ambush01b"],
  ["sq_final_anchors01", "sq_final_anchors02"],
  ["sq_final_tevis_ambush02a", "sq_final_tevis_ambush02b"],
  ["sq_final_tevis_ambush03", "sq_final_anchors03_right", "sq_final_anchors03_mid", "sq_final_anchors03_left", "sq_final_anchors04"],
];

// The final, just begun: the first ambush stands and the party is in none of the three places.
async function atTheFinal() {
  const bs = await loadBullshcript();
  const bundles = readBundlesFile(file);
  const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, join(SCRIPTS, W)), bundles);
  const s = await ActivitySession.create({ activity: W, bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex: 2, scripts, assist: { kinds: new Set(["ready"]), seconds: 1 } });
  assert.deepEqual(s.loaded().compile_errors, []);
  const rows = bundles.bundles.flatMap((b) => b.rows.map((r) => ({ ...r, bundle: b.bundle >>> 0 })));
  const row = (name) => rows.find((r) => r.name === name) ?? assert.fail(`a row ${name}`);
  const placed = new Set();
  const take = (out) => {
    for (const c of out.filter((m) => m.type === "rows").flatMap((m) => m.changes)) if (c.kind === "squad" && c.state.bodies > 0) placed.add(`${c.item.bundle >>> 0}:${c.item.typeIndex}`);
  };
  const tell = (type, name, more) => take(s.handle({ type, bundle: row(name).bundle, type_index: row(name).typeIndex, ...more }));
  const w = {
    advance: (seconds) => { for (let i = 0; i < seconds * s.tickHz; i++) take(s.handle({ now: s.ticks + 1, type: "tick" })); },
    stands: (group) => group.every((name) => placed.has(`${row(name).bundle}:${row(name).typeIndex}`)),
    runThrough: (monitor) => { tell("player_monitor", monitor, { count: 1 }); w.advance(1); tell("player_monitor", monitor, { count: 0 }); },
    // the client senses a group, and then it is dead
    kill: (group) => {
      for (const count of [1, 0]) { for (const name of group) tell("squad_alive", name, { count }); w.advance(5); }
      w.advance(10);
    },
  };
  take(s.handle({ type: "start" }));
  take(s.handle({ key: "0", type: "player_spawned" }));
  w.advance(40); // the objective's line may hold it 15 s
  assert.ok(w.stands(GROUPS[0]), "the first ambush stands");
  return w;
}

describe("a place the party ran through before the wait for it", () => {
  it("every group of the final comes when the group before is dead, and none sooner", { skip }, async () => {
    const w = await atTheFinal();
    for (const m of MONITORS) w.runThrough(m);
    w.advance(10);
    for (let i = 1; i < GROUPS.length; i++) {
      assert.ok(!w.stands(GROUPS[i]), `group ${i + 1} waits for the one before`);
      w.kill(GROUPS[i - 1]);
      assert.ok(w.stands(GROUPS[i]), `group ${i + 1} comes`);
    }
  });

  it("a group still waits for a place nobody has been to", { skip }, async () => {
    const w = await atTheFinal();
    w.kill(GROUPS[0]);
    w.advance(60);
    assert.ok(!w.stands(GROUPS[1]));
    w.runThrough(MONITORS[0]);
    w.advance(5);
    assert.ok(w.stands(GROUPS[1]));
  });

  it("the other missions' waits take an earlier visit, and the fight at the place is still waited for", () => {
    for (const [world, name, monitor, next] of [
      ["mission_marathon_warlock", "mission_marathon_warlock_mission1.esp", "pm_meditate_volume_2", /site2_cleared\(\)/],
      ["mission_marathon_warlock", "mission_marathon_warlock_mission1.esp", "pm_meditate_volume_3", /site3_cleared\(\)/],
      ["quest_scissors", "bundle_e33925e9.es", "pm_ambush06_spawn", /fight\(\[sq_ambush06,/],
      ["quest_nightcrawler", "bundle_49082d24.es", "pm_skiff", /sc_fly_sq_skiff_a\.wake\(\)/],
      ["act_venus_m05_vault", "enc_vault_m05.es", "pm_follow_up", /fight\(\[sq_follow_f1,/],
      ["mission_marathon_titan", "mission_marathon_titan_mission1.esp", "pm_enter_forge", /nav_point_clear\(\)/],
      ["quest_rock", "quest_rock_mission4.esp", "pm_apex", /approach_cleared\(\)/],
      ["strike_oath", "strike_oath_mission4.esp", "pm_silo", /nav_point_clear\(\)/],
    ]) {
      const lines = readFileSync(join(SCRIPTS, world, "es", world, world, name), "utf8").split(/\r?\n/);
      const at = lines.findIndex((l) => l.trim().startsWith(`sleep_until(${monitor}.was_entered() or ${monitor}.test_any_inside()`));
      assert.ok(at > 0, `${world} ${monitor}`);
      assert.match(lines[at + 1], next);
    }
  });
});
