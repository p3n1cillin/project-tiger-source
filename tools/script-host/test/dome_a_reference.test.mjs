// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// The Dark Within (act_cosmo_m1_dome_a): the Hive squads are given their objective and their task by the script (no default task or
// default objective knob is on), the intro and upper-floor waits are player triggers with no timeout, and the objectives and
// the road placements follow the reference's shape. The text checks run anywhere; the replay needs the private content export
// (D1_BUNDLES_DIR) and skips without it. Offline, synthetic assists: nothing here says a squad moves in game.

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
const world = "act_cosmo_m1_dome_a";
const DIR = join(SCRIPTS, world, "es", world, world);
const text = (f) => readFileSync(join(DIR, f), "utf8");

// the player triggers the mission now waits on: the lab run watches for each
const TRIGGERS = ["pt_spawn_hive_intro01", "pt_spawn_hive_intro02", "pt_spawn_hive_intro02_force", "pt_thrall_unfreeze", "pt_upper_rush01_spawn", "pt_upper_wizard_fallback_disable", "pt_upper_rush02_spawn"];

describe("The Dark Within follows the reference's squad flow (script text)", () => {
  const enc = text("enc_dome_a_m1.es");
  it("waits on each trigger with no timeout", () => {
    for (const t of TRIGGERS) assert.match(enc, new RegExp(`player_trigger ${t} bind\\(tv_`), `${t} is declared with its volume`);
    assert.ok(!/sleep_until_timeout/.test(enc.slice(enc.indexOf("script sc_basement"))), "no timeout in the encounter's threads");
    for (const t of TRIGGERS.slice(0, 4)) assert.ok(enc.includes(`sleep_until(${t}.is_triggered())`), `${t} is waited on`);
  });
  it("points every squad at the objective and never places troopers02 on the basement being dead", () => {
    assert.match(enc, /for sq in \[[^\]]*sq_hive_upper_rush02\]:\n {8}sq\.set_objective\(obj_hive_dome_a01\)/);
    assert.ok(!enc.includes("basement_done") && !/squads_dead\(\[sq_hive_basement/.test(enc));
    assert.match(enc, /sleep_until\(pt_spawn_hive_intro02_force\.is_triggered\(\)\)\n {4}place_on_task\(sq_hive_basement_troopers02, "0x8F0587DE"\)\n {4}sleep\(3\.4\)/);
  });
  it("the upper floor waits for pt_thrall_unfreeze, with the reference's waits", () => {
    const u = enc.slice(enc.indexOf("script sc_upper():"), enc.indexOf("script sc_line_wizard"));
    const at = ["pt_thrall_unfreeze", "sleep(0.4)", "sleep(0.8)", "sleep(1.8)", "sleep(3.5)", "sleep(0.1)", "sleep(0.7)"].map((s) => {
      const i = u.indexOf(s);
      assert.ok(i >= 0, `has ${s}`);
      return i;
    });
    assert.deepEqual(at, [...at].sort((a, b) => a - b));
  });
  it("the first phase has no road or tank placement (ours; the host holds those rows back), hard wipe on phases 1 and 2", () => {
    const m1 = text(`${world}_mission1.esp`);
    assert.ok(!/place_tank|place_road/.test(m1));
    assert.ok(m1.includes("@hard_wipe()") && text(`${world}_mission2.esp`).includes("@hard_wipe()"));
    assert.ok(!text(`${world}_mission3.esp`).includes("@hard_wipe()"));
  });
  it("objective o1b begins at once, holds 6.9 s, ends silently, then 5 s before o1c; o2 ends silently", () => {
    const m1 = text(`${world}_mission1.esp`);
    const main = m1.indexOf("script main()");
    const order = [];
    let from = main;
    for (const s of ["obj_m1_o1b.announce_now()", "obj_m1_o1b.complete_now()", "sleep(6.9)", "obj_m1_o1b.end_silent()", "sleep(5)", "obj_m1_o1c.announce()"]) {
      from = m1.indexOf(s, from);
      order.push(from);
    }
    assert.ok(order.every((i) => i >= 0));
    assert.deepEqual(order, [...order].sort((a, b) => a - b));
    assert.ok(!m1.includes("obj_m1_o1b.finish()"));
  });
});

const skip = bundlesPathFor(world, process.env) ? false : "no content export (set D1_BUNDLES_DIR)";
if (skip) console.log(`# skipped: ${skip}`);

describe("The Dark Within's squads on the content export", { skip }, () => {
  it("every task is a task of the objective; every placed squad has its objective and (but the first front squad) a task from the script", async () => {
    const bs = await loadBullshcript();
    const bundles = readBundlesFile(bundlesPathFor(world, process.env));
    const hive = bundles.bundles.find((b) => (b.bundle >>> 0) === (bs.api.fnv1("enc_dome_a_m1") >>> 0));
    const objective = hive.rows.find((r) => r.name === "obj_hive_dome_a01");
    const names = new Set(objective.tasks.map((t) => (t.name >>> 0).toString(16).toUpperCase().padStart(8, "0")));
    const e = text("enc_dome_a_m1.es");
    let literals = 0;
    for (const m of e.matchAll(/set_task\("0x([0-9A-F]{8})"\)|place_on_task\([^,]+, "0x([0-9A-F]{8})"\)/g)) {
      assert.ok(names.has(m[1] ?? m[2]), `${m[1] ?? m[2]} is a task of obj_hive_dome_a01`);
      literals++;
    }
    assert.ok(literals >= 15, `${literals} task literals`);

    const synth = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, join(SCRIPTS, world)), bundles);
    const session = await ActivitySession.create({
      activity: world,
      assist: { kinds: new Set(["squad", "trigger", "interactable", "cinematic", "ready"]), seconds: 20 },
      bs,
      bundles,
      emit: () => undefined,
      incidents: IncidentTable.load(),
      phaseIndex: 0,
      scripts: synth.scripts,
    });
    const squadRows = new Map();
    for (const b of bundles.bundles) for (const r of b.rows ?? []) if (r.typeId === 1) squadRows.set(`${b.bundle}:${r.typeIndex}`, r.name);
    const placed = new Map(); // name -> { objective, task } the first time bodies > 0
    const triggers = new Set();
    const messages = [...session.handle({ type: "start" }), ...session.handle({ key: "0", type: "player_spawned" })];
    const record = (list) => {
      for (const m of list) {
        if (m.type !== "rows") continue;
        for (const c of m.changes) {
          if (c.kind !== "squad") continue;
          const name = squadRows.get(`${c.item.bundle}:${c.item.typeIndex}`);
          if (name && (c.state?.bodies ?? 0) > 0 && !placed.has(name)) placed.set(name, { objective: c.state.objective, task: c.state.task });
        }
      }
    };
    record(messages);
    let complete = false;
    for (let tick = 1; tick <= 600 * session.tickHz && !complete; tick++) {
      const out = session.handle({ now: tick, type: "tick" });
      record(out);
      messages.push(...out);
      complete = out.some((m) => m.type === "activity_complete");
    }

    assert.ok(complete, "the mission replays to activity complete");
    assert.ok(!messages.some((m) => m.type === "log" && /error/i.test(m.text) && /script|dome/i.test(m.text)), "no script error in the log");
    // rush02 and back02 wait for the wizard to be seen alive and then dead, as the reference does: an assisted replay kills it before that wait begins
    for (const n of ["sq_hive_basement_thrall01", "sq_hive_basement_troopers01", "sq_hive_basement_troopers02", "sq_hive_upper_wizard01", "sq_hive_upper_rush01"]) {
      assert.ok(placed.has(n), `${n} is placed`);
    }
    for (const [n, s] of placed) {
      if (!n.startsWith("sq_hive_") || n.includes("__")) continue;
      assert.ok(s.objective, `${n} has an objective`);
      if (n === "sq_hive_upper_front01" || /scare02/.test(n)) continue; // the reference gives these no task
      assert.ok(typeof s.task === "number" && s.task >= 0, `${n} has a task from the script`);
    }
  });
});
