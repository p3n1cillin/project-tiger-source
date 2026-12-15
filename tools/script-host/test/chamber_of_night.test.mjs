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
  it("caps every wait on a squad count, retasks the second wave by the clock and never caps the ogre", () => {
    const t = read("bundle_d53aaa20.es");
    assert.match(t, /def sleep_until_dead\(sq, cap\):/);
    assert.match(t, /sleep_until_timeout\(sq\.alive_count\(\) == 0, cap\)/);
    assert.ok(!/sleep_until_dead\(\w+\)/.test(t), "no call without a cap");
    assert.match(t, /dead_sq_knights_b = sleep_until_dead\(sq_knights_b, \d+\)/);
    assert.match(t, /dead_sq_troopers_b = sleep_until_dead\(sq_troopers_b, \d+\)/);
    assert.ok(t.indexOf("sq_troopers_b.set_task(") < t.indexOf("dead_sq_knights_b = sleep_until_dead(sq_knights_b"), "the retask comes before the wait");
    assert.match(t, /sleep_until_boss_dead\(sq_minibosses\)/);
    const boss = t.slice(t.indexOf("def sleep_until_boss_dead"), t.indexOf("# The four gates"));
    assert.ok(!/sleep_until_timeout\(sq\.alive_count\(\) == 0/.test(boss), "the boss's fall is not capped");
    assert.match(read(`${W}_mission7.esp`), /sleep_until\(pf_objective_kill\.is_complete\(\) or bundle_d53aaa20\.wizards_down\(\)\)/);
  });
  it("takes the ogre as fallen only after its count held at 0, and logs what released each wait of the last fight", () => {
    const t = read("bundle_d53aaa20.es");
    const boss = t.slice(t.indexOf("def sleep_until_boss_dead"), t.indexOf("# The four gates"));
    assert.match(boss, /sleep_until_timeout\(sq\.alive_count\(\) > 0, 3\)/);
    assert.match(boss, /if sq\.alive_count\(\) == 0:\s+break/);
    assert.match(t, /\(count at 0 for 3 s\)/);
    const m = read(`${W}_mission7.esp`);
    for (const l of ["released by the kill objective", "released by the wizards down", "waiting for the first wave", "the last fight wait released"]) assert.ok(m.includes(l), l);
    assert.match(t, /sq_knights_b released by its count at 0/);
    assert.match(t, /sq_troopers_b released by its count at 0/);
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
const RITUAL_ID = 0xd53aaa20;
const skip = bundlesPath ? false : "no content export (set D1_BUNDLES_DIR)";
if (skip) console.log(`# skipped: ${skip}`);

// Runs the mission with only the messages the activity host sends. Returns { done, phase, phases, waiting }.
async function play({ kills, maxSeconds, silent = [], holdOgre = false, flickerOgre = false }) {
  let flickerEnd = 0;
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
  const logs = [];
  const placed = [];
  const silentKeys = new Set(silent.map((n) => { const r = rowOf(n, RITUAL_ID); return `${r.bundle}:${r.type_index}`; }));
  const ogre = rowOf("sq_minibosses", RITUAL_ID);
  const ogreKey = `${ogre.bundle}:${ogre.type_index}`;
  const pending = new Map(); // squad key -> { bundle, type_index, n, at, stage }
  const scan = (msgs) => {
    for (const m of msgs) {
      if (m.type === "phase") { phase = m.name; phases.set(m.name, t); }
      if (m.type === "activity_complete") done = true;
      if (m.type === "log" && typeof m.text === "string" && /chamber:|^sq_/.test(m.text)) logs.push(`${t.toFixed(1)} ${m.text}`);
      if (m.type !== "rows") continue;
      for (const c of m.changes) {
        if (c.kind === "squad" && c.state?.placedAt !== undefined && c.state.bodies > 0) {
          const k = `${c.item.bundle}:${c.item.typeIndex}`;
          const p = pending.get(k);
          if (!p) placed.push(k);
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
      else if (p.stage === 1 && t - p.at > 14 && !p.killedByScript) {
        const key = `${p.bundle}:${p.type_index}`;
        if (silentKeys.has(key) || (holdOgre && key === ogreKey)) continue;
        if (flickerOgre && key === ogreKey) {
          // the count reads 0, then above 0 one second later, then 0 for good: the first 0 is not a death
          p.stage = 3; p.flickerAt = t; send({ type: "squad_alive", bundle: p.bundle, count: 0, type_index: p.type_index }); continue;
        }
        p.stage = 2; send({ type: "squad_alive", bundle: p.bundle, count: 0, type_index: p.type_index }); }
      else if (p.stage === 3 && t - p.flickerAt >= 1) { p.stage = 4; send({ type: "squad_alive", bundle: p.bundle, count: p.n, type_index: p.type_index }); }
      else if (p.stage === 4 && t - p.flickerAt >= 2) { p.stage = 2; flickerEnd = t; send({ type: "squad_alive", bundle: p.bundle, count: 0, type_index: p.type_index }); }
    }
    if (phase === "phase_strength_complete" && phaseAge() > 5 && !once.has("button")) { once.add("button"); send({ type: "interaction", names: [buttonIdent] }); }
  }
  const waiting = session.runtime.debugSnapshot().threads.filter((x) => x.state !== "dead").map((x) => String(x.waitingOn));
  return { done, phase, flickerEnd, phases: [...phases.keys()], waiting, logs, placed, key: (n) => { const r = rowOf(n, RITUAL_ID); return `${r.bundle}:${r.type_index}`; } };
}

describe("Chamber of Night, played with only the messages the activity host sends", { skip }, () => {
  it("with kills derived from squad_alive it runs every phase to activity_complete", async () => {
    const r = await play({ kills: true, maxSeconds: 3000 });
    assert.ok(r.done, `stopped in ${r.phase}; waiting on ${r.waiting.join(" | ")}`);
    assert.equal(r.phases.length, 8);
    assert.equal(r.phases[7], "phase_strength_complete");
  });
  it("with no kill incident at all the wizards leaving the count still starts the waves and the mission completes", async () => {
    const r = await play({ kills: false, maxSeconds: 3000 });
    assert.ok(r.done, `stopped in ${r.phase}; waiting on ${r.waiting.join(" | ")}`);
    assert.ok(r.placed.includes(r.key("sq_thrall_exploders_a1")), "the first wave was placed");
    assert.ok(r.logs.some((l) => /the wizards were seen standing and are gone/.test(l)), r.logs.join(" | "));
  });
  it("with no squad_alive drop ever reported for the second wave it still reaches the ogre wave and door 3, and logs the timeouts", async () => {
    const r = await play({ kills: true, maxSeconds: 3000, silent: ["sq_knights_b", "sq_troopers_b"] });
    assert.ok(r.done, `stopped in ${r.phase}; waiting on ${r.waiting.join(" | ")}`);
    for (const n of ["sq_minibosses", "sq_thrall_miniboss", "sq_troopers_c"]) assert.ok(r.placed.includes(r.key(n)), `${n} was placed`);
    const all = r.logs.join("\n");
    assert.match(all, /sq_knights_b did not fall/);
    assert.match(all, /sq_troopers_b did not fall/);
  });
  it("does not release the ogre wait on a one-tick count flicker, and says so in the log", async () => {
    const r = await play({ kills: true, maxSeconds: 3000, flickerOgre: true });
    assert.ok(r.done, `stopped in ${r.phase}; waiting on ${r.waiting.join(" | ")}`);
    const all = r.logs.join("\n");
    assert.match(all, /count read above 0 again, still waiting/);
    const fell = r.logs.find((l) => /\(the ogre\) has fallen/.test(l));
    assert.ok(fell, all);
    assert.ok(parseFloat(fell) >= r.flickerEnd + 3 - 0.01, `released at ${fell}, flicker ended ${r.flickerEnd}`);
  });
  it("names what released each wait of the last fight in the script log", async () => {
    const r = await play({ kills: true, maxSeconds: 3000, silent: ["sq_knights_b"] });
    assert.ok(r.done);
    const all = r.logs.join("\n");
    for (const re of [/waiting for the wizards/, /released by the (kill objective|wizards down)/, /waiting for sq_troopers_a to be seen/, /sq_troopers_a released by its count at 0/, /sq_knights_b did not fall/, /the last fight wait released/]) assert.match(all, re);
  });
  it("completes only after the ogre squad is reported dead", async () => {
    const held = await play({ kills: true, maxSeconds: 3000, holdOgre: true });
    assert.ok(!held.done, "the mission must not complete while the ogre is reported alive");
    assert.equal(held.phase, "phase_4_strength");
    assert.ok(held.placed.includes(held.key("sq_minibosses")));
    assert.ok(held.waiting.some((w) => /sq_minibosses|alive_count/.test(w)), held.waiting.join(" | "));
    assert.ok(!held.logs.some((l) => /\(the ogre\) has fallen/.test(l)));
  });
});
