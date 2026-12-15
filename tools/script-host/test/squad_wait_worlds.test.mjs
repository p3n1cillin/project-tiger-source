// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// The shared wait on a squad (tools/strike-gen/carry.mjs) on the content export, in the pattern of real tester sessions that stopped early:
// the client reported none of the squads the script waited on (only sense-state lines reached the server, no counts). Offline and synthetic:
// the replay has no emulator and no client; its "client" sends nothing for a squad unless the test says it does. Triggers, interactions and
// cinematics are answered by the lab assist (seconds below, ours); the assist is NOT asked about squads, so what moves a mission past a squad
// wait is the wait's own rule: never reported and 60 s after the squad's own placement, or reported alive and fallen.

import assert from "node:assert/strict";
import { join, resolve, dirname } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";

const SCRIPTS = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578");
const skip = !findBullshcript() ? "no built BullShcript checkout (set D1_BULLSHCRIPT_DIR)" : !bundlesPathFor("mission_traitor", process.env) ? "no content export (set D1_BUNDLES_DIR)" : false;
if (skip) console.log(`# squad_wait_worlds skipped: ${skip}`);

// opts.kinds: the assist's kinds (never "squad"); opts.fire: [[seconds, row name]] triggers the "client" sends; opts.report: { squad name: [count at placement, then
// [after s, count] ...] }; opts.stop: stop once this many phases have started
async function replay(world, seconds, opts = {}) {
  const bs = await loadBullshcript();
  const bundles = readBundlesFile(bundlesPathFor(world, process.env));
  const synth = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, join(SCRIPTS, world)), bundles);
  const kinds = opts.kinds ?? ["trigger", "interactable", "cinematic", "ready"];
  const session = await ActivitySession.create({
    activity: world, assist: { kinds: new Set(kinds), seconds: 20 }, bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex: 0, scripts: synth.scripts,
  });
  const byKey = new Map();
  const byName = new Map();
  for (const b of bundles.bundles) for (const r of b.rows) { byKey.set(`${b.bundle >>> 0}:${r.typeIndex}`, { bundle: b.bundle, ...r }); if (!byName.has(r.name)) byName.set(r.name, { bundle: b.bundle, ...r }); }
  const logs = [];
  const phases = [];
  const placedAt = new Map();
  const plans = new Map(); // squad key -> [{ at, count }] still to send
  let complete;
  const t = () => session.runtime.now;
  const take = (out) => {
    for (const m of out) {
      if (m.type === "log") logs.push({ t: t(), text: m.text });
      if (m.type === "phase") phases.push({ t: t(), name: m.name });
      if (m.type === "activity_complete" && complete === undefined) complete = t();
      if (m.type !== "rows") continue;
      for (const c of m.changes) {
        if (c.kind !== "squad" || !(c.state.bodies > 0)) continue;
        const key = `${c.item.bundle >>> 0}:${c.item.typeIndex}`;
        const row = byKey.get(key);
        if (!placedAt.has(row.name)) placedAt.set(row.name, t());
        const plan = opts.report?.[row.name];
        if (plan && !plans.has(key)) {
          plans.set(key, plan.slice(1).map(([after, count]) => ({ at: t() + after, count })));
          take(session.handle({ bundle: c.item.bundle, count: plan[0], type: "squad_alive", type_index: c.item.typeIndex }));
        }
      }
    }
  };
  take([...session.handle({ type: "start" }), ...session.handle({ key: "0", type: "player_spawned" })]);
  const fires = [...(opts.fire ?? [])];
  for (let tick = 1; tick <= seconds * session.tickHz; tick++) {
    while (fires.length && fires[0][0] * session.tickHz <= tick) {
      const [, name] = fires.shift();
      const row = byName.get(name);
      assert.ok(row, `a row ${name}`);
      take(session.handle({ bundle: row.bundle, type: "trigger", type_index: row.typeIndex }));
    }
    take(session.handle({ now: tick, type: "tick" }));
    for (const [key, steps] of plans) {
      while (steps.length && steps[0].at <= t()) {
        const [bundle, typeIndex] = key.split(":").map(Number);
        take(session.handle({ bundle, count: steps.shift().count, type: "squad_alive", type_index: typeIndex }));
      }
    }
    if (complete !== undefined && opts.untilComplete) break;
  }
  const carried = (name) => logs.filter((l) => new RegExp(`: the client never reported ${name} alive within 60 s of placing it, carrying on$`).test(l.text));
  return { carried, complete, logs, phases, placedAt, phaseNames: phases.map((p) => p.name), phaseAt: (n) => phases.find((p) => p.name === n)?.t };
}

// until: only lines before this time (a name can be a squad of two bundles of one world, the Pact's sq_fallen_servitor is)
const carriedOk = (r, ...names) => carriedBefore(r, Infinity, ...names);
const carriedBefore = (r, until, ...names) => {
  for (const name of names) {
    const lines = r.carried(name).filter((l) => l.t < until);
    assert.equal(lines.length, 1, `${name} is carried on once`);
    assert.ok(r.placedAt.has(name), `${name} was placed`);
    const after = lines[0].t - r.placedAt.get(name);
    assert.ok(after >= 60 && after < 70, `${name} carried ${after} s after its own placement`);
  }
};

describe("squad waits on the content export, no counts from the client (offline, synthetic)", { skip }, () => {
  it("Queen's Ransom (mission_traitor): the vanguard squads are carried on 60 s after their placement and the mission moves past the lower tower; its boss is not", async () => {
    const r = await replay("mission_traitor", 1500);
    const names = r.phaseNames;
    assert.ok(names.includes("phase_lower_tower_elevator") && names.includes("phase_tower_cross"), `past the vanguard and the elevator: ${names}`);
    carriedOk(r, "sq_vex_btm02", "sq_fallen_sniper", "sq_fallen_reinf_left", "sq_fallen_reinf_right");
    assert.ok(r.phaseAt("phase_tower_cross") > r.carried("sq_fallen_reinf_right")[0].t, "the vanguard objective waited for the last carry-on");
    // sq_boss is a boss (one member, named so): never carried on, so the last phase holds and says what it waits for every 60 s
    assert.equal(r.carried("sq_boss").length, 0);
    assert.ok(r.logs.filter((l) => /sq_boss has not been reported alive yet \(a boss: no carry-on/.test(l.text)).length >= 3, "a line every 60 s");
    assert.equal(r.complete, undefined, "no clock completes the mission");
    // once the client reports it alive and then down to 0, the mission ends
    const done = await replay("mission_traitor", 2500, { report: { sq_boss: [1, [30, 0]] }, untilComplete: true });
    assert.ok(done.complete !== undefined, "the mission completes once the boss was reported alive and fell");
  });

  it("Ishtar Collective (act_venus_m02_southern_tides): sq_fallen01, sq_fallen02 and the dropship are carried on, then the mission completes; a reported squad holds it", async () => {
    const r = await replay("act_venus_m02_southern_tides", 1500, { untilComplete: true });
    carriedOk(r, "sq_fallen01", "sq_fallen02", "sq_fallen_dropship1");
    assert.ok(r.complete !== undefined, "the mission completes");
    // sq_fallen01 reported alive and left standing 400 s: no release at all, no carry-on
    const held = await replay("act_venus_m02_southern_tides", 1200, { report: { sq_fallen01: [2] } });
    assert.equal(held.carried("sq_fallen01").length, 0, "reported alive: never carried on");
    assert.equal(held.complete, undefined, "400 s and more of a standing squad does not release it");
    assert.ok(held.phaseNames.every((n) => n !== "phase_southern_tides_outro"));
    // reported alive, then 0 and held 3 s: it has fallen and the mission goes on
    const fell = await replay("act_venus_m02_southern_tides", 1500, { report: { sq_fallen01: [2, [60, 0]] }, untilComplete: true });
    assert.ok(fell.logs.some((l) => /sq_fallen01 fell \(reported alive, its count held at 0 for 3 s\)/.test(l.text)));
    assert.ok(fell.complete !== undefined);
  });

  it("The Archive/Vault (act_venus_m05_vault): sq_wave0_f1 is carried on and the mission completes", async () => {
    const r = await replay("act_venus_m05_vault", 1500, { untilComplete: true });
    carriedOk(r, "sq_wave0_f1");
    assert.ok(r.complete !== undefined);
    const zero = await replay("act_venus_m05_vault", 1500, { report: { sq_wave0_f1: [0] }, untilComplete: true });
    carriedOk(zero, "sq_wave0_f1"); // a first 0 is not a spawn and not a kill
    assert.ok(zero.complete !== undefined);
  });

  it("The Coming War (mission_darksnow): the Taken knight is carried on when the client never reports it, and a trigger fired before its phase is kept", async () => {
    const r = await replay("mission_darksnow", 1500, { untilComplete: true });
    carriedOk(r, "taken_knight_squad");
    assert.ok(r.complete !== undefined, "the mission goes on past the reveal");
    // The knight is a plain `knight` archetype (the same one as hall_anchor_squad01/02 and bridge_anchor_squad) with no boss mark in the
    // content, so the wait treats it like any squad. Reported alive and left standing, it holds the reveal for ever:
    const held = await replay("mission_darksnow", 900, { report: { taken_knight_squad: [1] } });
    assert.equal(held.carried("taken_knight_squad").length, 0);
    assert.ok(!held.phaseNames.includes("goto_airfield_phase"));
    // A player trigger the client sent before its phase was active is kept: the enter-base trigger fired at 1 s (before the phase that
    // waits on it starts, about 21 s) still ends that phase as it starts.
    const early = await replay("mission_darksnow", 120, { kinds: ["interactable", "cinematic", "ready"], fire: [[1, "kill_cabal_stronghold_phase.enter_base_trigger_volume_objective._player_trigger"]] });
    const start = early.phaseAt("kill_cabal_stronghold_phase");
    const next = early.phaseAt("enter_base_phase");
    assert.ok(start !== undefined && next !== undefined && next - start < 10, `the early fire is kept (${start} -> ${next})`);
  });

  it("Pact (mission_pact): the last two Fallen cave squads are placed only once their spawn trigger has fired", async () => {
    const o1a = "phase_hive_shore.obj_m7_o1a._player_trigger";
    const trig = "pt_fallen_cave_04_spawn";
    const r = await replay("mission_pact", 500, { kinds: ["interactable", "cinematic", "ready"], fire: [[5, o1a], [300, trig]] });
    for (const n of ["sq_fallen_servitor", "sq_fallen_cave02", "sq_fallen_cave03", "sq_hive_cave_left01", "sq_hive_cave_right01"]) assert.ok(r.placedAt.has(n), `${n} is placed with the cave`);
    assert.ok(r.placedAt.get("sq_fallen_cave04a") >= 300 && r.placedAt.get("sq_fallen_cave04b") >= 300, "04a and 04b only once the trigger fired");
    carriedBefore(r, r.phaseAt("phase_refinery"), "sq_fallen_servitor", "sq_fallen_cave02", "sq_fallen_cave03", "sq_hive_cave_left01", "sq_hive_cave_right01", "sq_fallen_cave04a", "sq_fallen_cave04b");
    assert.ok(r.phaseAt("phase_refinery") > r.carried("sq_fallen_cave04b")[0].t, "the cave objective waited for 04a and 04b");
    // never crossing the trigger: nothing but that trigger completes the cave
    const never = await replay("mission_pact", 500, { kinds: ["interactable", "cinematic", "ready"], fire: [[5, o1a]] });
    assert.ok(!never.placedAt.has("sq_fallen_cave04a"));
    assert.ok(!never.phaseNames.includes("phase_refinery"));
    // the five cave squads of the session were reported alive and stayed: no clock ends it
    const stand = await replay("mission_pact", 500, { kinds: ["interactable", "cinematic", "ready"], fire: [[5, o1a], [30, trig]], report: { sq_fallen_cave02: [2] } });
    assert.ok(!stand.phaseNames.includes("phase_refinery"), "a squad reported alive and standing holds the cave");
  });

  it("The Silent Fang (quest_infidel): the first drop's squads fall as the client reports and its dropship, never reported, is carried on 60 s after its own placement", async () => {
    const drop = (i) => `enc_fa_drop_a._squad[${i}]`;
    const report = Object.fromEntries([0, 1, 2, 3].map((i) => [drop(i), [2, [8, 0]]]));
    const r = await replay("quest_infidel", 900, { report });
    const ship = r.logs.filter((l) => /prefab\d_ship\._dropship_squad alive within 60 s of placing it, carrying on$/.test(l.text));
    assert.ok(ship.length >= 1, "a dropship is carried on");
    assert.ok(r.logs.some((l) => /prefab4_ship\._squad\[0\] fell \(reported alive, its count held at 0 for 3 s\)/.test(l.text)), "the reported squads fell by their counts");
    assert.ok(!r.logs.some((l) => /prefab4_ship\._squad\[\d\] alive within 60 s/.test(l.text)), "a reported squad is not carried on");
    const placed = r.placedAt.get("enc_fa_drop_a._dropship_squad");
    const carried = ship.find((l) => l.t > placed);
    assert.ok(carried.t - placed >= 60 && carried.t - placed < 70, `the dropship is carried ${carried.t - placed} s after its placement`);
    assert.ok(r.phaseNames.includes("phase_highway_end"), "the mission goes on past the drops");
  });

  it("Omen (mission_omen): with no counts at all every squad is carried on and the mission completes", async () => {
    const r = await replay("mission_omen", 2500, { untilComplete: true });
    assert.ok(r.complete !== undefined, "completes");
    const carried = r.logs.filter((l) => /: the client never reported \S+ alive within 60 s of placing it, carrying on$/.test(l.text));
    assert.ok(carried.length >= 15, `${carried.length} squads carried on`);
    for (const l of carried) {
      const name = /reported (\S+) alive/.exec(l.text)[1];
      const after = l.t - r.placedAt.get(name);
      assert.ok(after >= 60 && after < 70, `${name} carried ${after} s after its placement`);
    }
  });
});
