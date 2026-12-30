// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
// The Echo Chamber (strike_tracker), offline: the first charge brings its boss out, the charges come for as long as he stands, and
// his death alone ends the fight.

import assert from "node:assert/strict";
import { dirname, join, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";

const SCRIPTS = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578");
const WORLD = "strike_tracker";
const content = bundlesPathFor(WORLD, process.env);
const skip = !findBullshcript() ? "no built BullShcript checkout" : !content ? "no content export (set D1_BUNDLES_DIR)" : false;
if (skip) console.log(`# the Echo Chamber's boss skipped: ${skip}`);

describe("the Echo Chamber's boss (replay, assist off)", { skip }, () => {
  it("comes with the first charge, and charges come until he is dead", async () => {
    const bs = await loadBullshcript();
    const bundles = readBundlesFile(content);
    const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, join(SCRIPTS, WORLD)), bundles);
    const s = await ActivitySession.create({ activity: WORLD, bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex: 4, scripts });
    const rows = bundles.bundles.flatMap((b) => b.rows.map((r) => ({ ...r, bundle: b.bundle >>> 0 })));
    const of = (name) => rows.find((r) => r.name === name) ?? rows.find((r) => r.name.endsWith(`.${name}`));
    const bodies = new Map(), made = new Map(), up = new Set(), logs = [];
    const take = (out) => {
      for (const m of out) {
        if (m.type === "log") logs.push(m.text);
        for (const c of m.type === "rows" ? m.changes : []) {
          const row = c.kind === "squad" && rows.find((r) => r.typeId === 1 && r.bundle === c.item.bundle >>> 0 && r.typeIndex === c.item.typeIndex);
          if (row) bodies.set(row.name, c.state.bodies ?? 0);
          const o = c.kind === "object" && rows.find((r) => r.typeId === 4 && r.bundle === c.item.bundle >>> 0 && r.typeIndex === c.item.typeIndex);
          if (o && c.state.present && !up.has(o.name)) { up.add(o.name); made.set(o.name, (made.get(o.name) ?? 0) + 1); } else if (o && c.state.present === false) up.delete(o.name);
        }
      }
    };
    const tell = (type, name, more) => take(s.handle({ type, bundle: of(name).bundle, type_index: of(name).typeIndex, ...more }));
    const wait = (seconds) => { for (let i = 0; i < seconds * s.tickHz; i++) take(s.handle({ now: s.ticks + 1, type: "tick" })); };
    const said = (objective, what) => logs.some((l) => l.includes(`${objective}._player_objective`) && l.endsWith(`player objective ${what}`));
    let placed = 0;
    const deliver = (carry) => {
      for (const o of ["carry_object", "interact_object"]) tell("object_alive", `${carry}.${o}`, { alive: true });
      tell("object_held", `${carry}.carry_object`, { held: true, key: "aaaa" });
      wait(1);
      take(s.handle({ at: [placed++, 0, 0], key: "aaaa", names: [], type: "interaction" }));
      wait(50);
    };
    take(s.handle({ type: "start" }));
    take(s.handle({ key: "aaaa", type: "player_spawned" }));
    wait(5);
    tell("trigger", "pt_reveal_boss", { key: "aaaa" });
    wait(5);
    assert.ok(!bodies.get("sq_boss"), "not before the first charge");
    deliver("pf_carry_initial");
    assert.ok(said("pf_obj_disrupt_power", "complete"));
    assert.equal(bodies.get("sq_boss"), 1);
    tell("squad_alive", "sq_boss", { count: 1 });
    for (const c of ["180_270", "270_90", "90_180", "180_90", "90_180", "180_90"]) deliver(`pf_carry_${c}`);
    assert.ok(!said("pf_obj_kill_boss", "complete"));
    assert.ok(made.get("pf_carry_90_180.carry_object") >= 2 && made.get("pf_carry_180_90.carry_object") >= 2, `the last two in turn: ${JSON.stringify([...made])}`);
    tell("actor_health", "sq_boss__ultra_harpy", { fraction: 0 });
    tell("squad_tally", "sq_boss", { tally: [1] });
    tell("squad_alive", "sq_boss", { count: 0 });
    wait(40); // a named boss who never says so himself is taken for dead 30 s after his squad
    assert.ok(said("pf_obj_kill_boss", "complete"), "whoever else still stands");
  });
});
