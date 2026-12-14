// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// Chamber of Night (activity 180, act_moon_m5_strength, build 56578): the whole mission offline, driven by ONLY the messages the activity
// host really sends (player_spawned, the player triggers, the cinematic's end, squad_alive, the button's interaction) and no lab assist.
//   - script text: the phases and their annotations, the objective bindings, the open values labelled, no file of the private
//     reconstruction copied (these need nothing private);
//   - replay (needs the content export, D1_BUNDLES_DIR; skips with the reason without it): with D1_SCRIPTS_KILLS_FROM_ALIVE on (the
//     session option), squad_alive drops credit the wizards' kills and the mission reaches activity_complete; with it off the mission
//     stalls at the kill objective, because the activity host never sends a kill.
// Offline: nothing here says the mission works in game.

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
const W = "act_moon_m5_strength";
const esDir = join(SCRIPTS, W, "es", W, W);
const read = (f) => readFileSync(join(esDir, f), "utf8");

describe("Chamber of Night script text", () => {
  it("annotates the two chamber phases with @hard_wipe and no other", () => {
    const wiped = [];
    for (let i = 1; i <= 8; i++) if (/^@hard_wipe\(\)$/m.test(read(`${W}_mission${i}.esp`))) wiped.push(i);
    assert.deepEqual(wiped, [6, 7]);
  });
  it("binds the kill objective to the wizards' identifier and counts their number", () => {
    const t = read(`${W}_mission7.esp`);
    assert.match(t, /pf_objective_kill\.bind_kill\("0x[0-9A-F]{8}", 3\)/);
    assert.match(t, /tg_moon_m5_climax_so\.activate\(\)/);
    assert.match(t, /tg_moon_m5_climax_so\.deactivate\(\)/);
  });
  it("binds the button's object, flag and listener, and the placement, to one identifier", () => {
    const t = read(`${W}_mission8.esp`);
    const ids = [...t.matchAll(/bind_button\("(0x[0-9A-F]{8})"\)/g)].map((m) => m[1]);
    assert.equal(ids.length, 2);
    assert.equal(ids[0], ids[1]);
    const c = readFileSync(join(SCRIPTS, W, "es", W, `${W}_button_nav.esu`), "utf8");
    for (const v of ["_object.import_only_bind_object(identifier)", "_activity_flag.import_only_bind(identifier)", "_incident_listener.import_only_bind(identifier)"]) assert.ok(c.includes(v), v);
    assert.ok(!read(`${W}_mission8.esp`).includes("sleep(3)"), "the old 3 s stand-in is gone");
  });
  it("keeps the first objective on a game condition, not the capture's 82 s clock", () => {
    const t = read(`${W}_mission1.esp`);
    assert.ok(!t.includes("sleep(82)"));
    assert.match(t, /sleep_until_timeout\(bundle_f385d0ca\.hellmouth_lines_done\(\), \d+\)/);
  });
  it("labels every capture pause an open value", () => {
    for (const f of ["bundle_d53aaa20.es", "bundle_f385d0ca.es", `${W}_mission8.esp`]) {
      for (const l of read(f).split("\n")) {
        if (/^\s*sleep\(\d/.test(l)) assert.match(l, /# open value/, `${f}: ${l.trim()}`);
      }
    }
  });
  it("opens each gate the waves use at a step of the chamber script", () => {
    const t = read("bundle_d53aaa20.es");
    for (const g of ["rush", "intro", "selection", "swords"]) assert.match(t, new RegExp(`o_gate_${g}\\.set_device_position\\(1\\)`));
    assert.match(t, /o_gate_intro\.set_device_position\(0\)/);
    assert.match(t, /sleep_until\(pt_gate_rush\.is_triggered\(\) or ritual_started\)/);
    assert.match(t, /sq_troopers_c\.kill\(\)/);
  });
});

const bundlesPath = bundlesPathFor(W, process.env);
const skip = bundlesPath ? false : "no content export (set D1_BUNDLES_DIR)";
if (skip) console.log(`# skipped: ${skip}`);

// Runs the mission with only the messages the activity host sends. Returns { done, phase, phases, waiting }.
async function play({ kills, maxSeconds }) {
  const bs = await loadBullshcript();
  const bundles = readBundlesFile(bundlesPath);
  const list = bundles.bundles ?? bundles;
  const synth = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, join(SCRIPTS, W)), bundles);
  const session = await ActivitySession.create({
    activity: W, bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), killsFromAlive: kills, phaseIndex: 0, scripts: synth.scripts,
  });
  const rowOf = (name, bundle) => {
    for (const b of list) for (const r of b.rows) if (r.name === name && (bundle === undefined || b.bundle === bundle)) return { bundle: b.bundle, type_index: r.typeIndex, importIdent: r.importIdent };
    throw new Error(`no row ${name}`);
  };
  const buttonIdent = list.flatMap((b) => b.rows).find((r) => r.name === "phase_strength_complete.pf_objective_button_a._object").importIdent;
  const phases = new Map();
  let phase = "", done = false, t = 0;
  const pending = new Map(); // squad key -> { bundle, type_index, n, at, stage }
  const scan = (msgs) => {
    for (const m of msgs) {
      if (m.type === "phase") { phase = m.name; phases.set(m.name, t); }
      if (m.type === "activity_complete") done = true;
      if (m.type !== "rows") continue;
      for (const c of m.changes) {
        if (c.kind === "squad" && c.state?.placedAt !== undefined && c.state.bodies > 0) {
          const k = `${c.item.bundle}:${c.item.typeIndex}`;
          const p = pending.get(k);
          if (!p || p.placedAt !== c.state.placedAt) pending.set(k, { bundle: c.item.bundle, type_index: c.item.typeIndex, n: c.state.bodies, placedAt: c.state.placedAt, at: t, stage: 0, killedByScript: c.state.killed !== undefined });
          else if (c.state.killed !== undefined) p.killedByScript = true;
        }
      }
    }
  };
  const send = (m) => scan(session.handle(m));
  send({ type: "start" });
  send({ key: "0", type: "player_spawned" });
  const once = new Set();
  const trig = (name) => { if (!once.has(name)) { once.add(name); send({ type: "trigger", ...rowOf(name) }); } };
  const hz = session.tickHz;
  const phaseAge = () => t - (phases.get(phase) ?? 0);
  for (let i = 1; i <= maxSeconds * hz && !done; i++) {
    t = i / hz;
    send({ now: i, type: "tick" });
    if (phaseAge() > 8) {
      if (phase === "phase_goto_launchtubes") trig("phase_goto_launchtubes.pf_objective_goto._player_trigger");
      if (phase === "phase_3_launchtubes") trig("phase_3_launchtubes.pf_obj_cine_trigger._player_trigger");
      if (phase === "phase_goto_strength") trig("phase_goto_strength.pf_objective_goto._player_trigger");
      if (phase === "phase_strength_start") { trig("pt_gate_rush"); trig("pt_gate"); trig("phase_strength_start.pf_obj_ritual_trigger._player_trigger"); }
    }
    if (phase === "phase_cinematic" && phaseAge() > 6 && !once.has("cine")) { once.add("cine"); send({ type: "cinematic_finished", ...rowOf("phase_cinematic.pf_cine_110a_mrt._cinematic") }); }
    // the enemy-status reports: a placed squad is seen with its members, then all of them gone in one report
    for (const p of pending.values()) {
      if (p.stage === 0 && t - p.at > 3) { p.stage = 1; send({ type: "squad_alive", bundle: p.bundle, count: p.n, type_index: p.type_index }); }
      else if (p.stage === 1 && t - p.at > 14 && !p.killedByScript) { p.stage = 2; send({ type: "squad_alive", bundle: p.bundle, count: 0, type_index: p.type_index }); }
    }
    if (phase === "phase_strength_complete" && phaseAge() > 5 && !once.has("button")) { once.add("button"); send({ type: "interaction", names: [buttonIdent] }); }
  }
  const waiting = session.runtime.debugSnapshot().threads.filter((x) => x.state !== "dead").map((x) => String(x.waitingOn));
  return { done, phase, phases: [...phases.keys()], waiting };
}

describe("Chamber of Night, played with only the messages the activity host sends", { skip }, () => {
  it("with kills derived from squad_alive it runs every phase to activity_complete", async () => {
    const r = await play({ kills: true, maxSeconds: 3000 });
    assert.ok(r.done, `stopped in ${r.phase}; waiting on ${r.waiting.join(" | ")}`);
    assert.equal(r.phases.length, 8);
    assert.equal(r.phases[7], "phase_strength_complete");
  });
  it("with it off it stalls at the kill objective", async () => {
    const r = await play({ kills: false, maxSeconds: 1500 });
    assert.ok(!r.done);
    assert.equal(r.phase, "phase_4_strength");
    assert.ok(r.waiting.some((w) => /pf_objective_kill\.is_complete\(\)/.test(w)), r.waiting.join(" | "));
  });
});
