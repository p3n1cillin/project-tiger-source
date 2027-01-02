// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// Fallen S.A.B.E.R. (strike_reliquary, activity 288) with the lab assist OFF. The bunker's door opens when a player's Ghost has scanned it, at
// the one or the other side (two ghost links). Its device stands at 1 while it is shut and goes to 0.45 when it opens, as recorded.
// The script text test needs nothing private. The replay needs BullShcript and the private content export (D1_BUNDLES_DIR) and skips without
// them, saying so. The "client" is synthetic (client_reports.mjs for squads; triggers and uses are sent by the test). Offline: nothing here
// says the strike works in game.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";
import { FALL_AFTER, clientReporter } from "../tools/test-support/client_reports.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const SCRIPTS = resolve(HERE, "../../../ps4/scripts/56578");
const SAB = "strike_reliquary";
const text = (w, f) => readFileSync(join(SCRIPTS, w, "es", w, w, f), "utf8");

describe("script text", () => {
  it("S.A.B.E.R. shuts the bunker's door, waits for a scan of either side and only then lowers it", () => {
    assert.match(text(SAB, `${SAB}_mission3.esp`), /shut_shore_door\(\)[^]*il_door_r\.start_scan\(\)\n {4}il_door_l\.start_scan\(\)[^]*sleep_until\(scanned\(\)[^]*lower_shore_door\(\)/);
  });
});

describe("the servers in the shaft", () => {
  it("are made before their destruction is waited on", () => {
    const servers = readFileSync(join(SCRIPTS, SAB, "es", SAB, `${SAB}_servers.esu`), "utf8");
    assert.match(servers, /def arm\(\):\n {4}_object\.create\(\)[^]*_activity_flag\.activate\(\)/);
  });
});

describe("the bunker's hallway", () => {
  const mind = text(SAB, "enc_mind_a_reliquary.es");
  it("places the vents' Shanks and never waits for them", () => {
    assert.match(mind, /place_group\(\[sq_mind_a_vents/);
    assert.doesNotMatch(mind, /(fight|group_dead|squads_dead)\([^\n]*sq_mind_a_vents/);
  });
  it("switches every arc on and off until the core is placed, and leaves none on", () => {
    const arcs = /script sc_arcs\(\):\n {4}while not core_placed\(\):\n([^]*?)\n\n/.exec(mind)[1];
    const after = arcs.split("\n").filter((l) => /^ {4}\S/.test(l)).join("\n");
    for (const n of ["r_a", "r_b", "r_c", "l_a", "l_b", "l_c"]) {
      assert.match(arcs, new RegExp(`^ {8}o_arc_hallway_${n}\\.create\\(\\)$`, "m"));
      assert.match(after, new RegExp(`o_arc_hallway_${n}\\.delete_object\\(\\)`));
    }
  });
});

const skip = !findBullshcript() ? "no built BullShcript checkout (set D1_BULLSHCRIPT_DIR)" : !bundlesPathFor(SAB, process.env) ? "no content export (set D1_BUNDLES_DIR)" : false;
if (skip) console.log(`# saber pod door replay skipped: ${skip}`);

// A replay with no assist. The client reports squads (client_reports.mjs), fires every armed trigger and uses every enabled interactable,
// except what `hold(name, now)` withholds. Returns what it saw.
async function run(world, { hold = () => false, until = () => false, seconds = 3000 }) {
  const bs = await loadBullshcript();
  const bundles = readBundlesFile(bundlesPathFor(world, process.env));
  const names = new Map();
  for (const b of bundles.bundles) for (const r of b.rows) names.set(`${b.bundle >>> 0}:${r.typeIndex}`, r.name);
  const synth = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, join(SCRIPTS, world)), bundles);
  const session = await ActivitySession.create({ activity: world, bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex: 0, scripts: synth.scripts });
  // Every squad is reported, transports too, and a named member (a boss) is reported spent below.
  const reporter = clientReporter(session, bundles, { skip: () => false });
  const seen = { door: [], scan: new Map(), phases: [], present: new Map(), open: new Map(), interactable: new Map(), complete: undefined, logs: [], armed: new Map(), assists: 0 };
  // A named member (a boss, row <squad>__<member>) is standing until the client reports its own death edge (actor_bound, flag7), whatever its squad's
  // count says, and a kill is on its squad's tally; the replay's client sends both FALL_AFTER + 2 s after it reported the squad.
  const members = new Map();
  for (const b of bundles.bundles) for (const r of b.rows) if (r.typeId === 2 && r.name.includes("__") && !members.has(r.name)) members.set(r.name, { bundle: b.bundle, type_index: r.typeIndex });
  const squadRows = new Map();
  for (const b of bundles.bundles) for (const r of b.rows) if (r.typeId === 1 && !squadRows.has(r.name)) squadRows.set(r.name, { bundle: b.bundle, type_index: r.typeIndex });
  const spent = new Set();
  const fired = new Set();
  const used = new Set();
  const pending = new Map(); // key -> message: reports the test is holding back, resent as soon as it stops holding
  const take = (out) => {
    const now = session.runtime.now;
    for (const m of out) {
      if (m.type === "phase") seen.phases.push(m.name);
      if (m.type === "activity_complete" && seen.complete === undefined) seen.complete = now;
      if (m.type === "log") seen.logs.push(m.text);
      const door = m.type === "log" && /device_hive_shore_door .*device position ([\d.]+) stamp/.exec(m.text);
      if (door) seen.door.push([now, Math.round(Number(door[1]) * 100) / 100]); // positions are sent as floats
      if (m.type !== "rows") continue;
      for (const c of m.changes) {
        const key = `${c.item.bundle >>> 0}:${c.item.typeIndex}`;
        const name = names.get(key);
        if (c.kind === "playerTrigger" && c.state.enabled) {
          seen.armed.set(name, (seen.armed.get(name) ?? now));
          const id = `${key}:${c.state.armedAt}`;
          if (!fired.has(id)) {
            fired.add(id);
            pending.set(`t${id}`, { name, msg: { bundle: c.item.bundle, type: "trigger", type_index: c.item.typeIndex } });
          }
        } else if (c.kind === "ghostLink" && c.state.enabled) {
          if (!seen.scan.has(name)) seen.scan.set(name, now);
          pending.set(`g${key}`, { name, msg: { bundle: c.item.bundle, done: true, epoch: c.state.epoch, type: "ghost_scan", type_index: c.item.typeIndex } });
        } else if (c.kind === "object") {
          if (c.state.present && !seen.present.has(name)) seen.present.set(name, now);
          if (c.state.device?.position === 1 && !seen.open.has(name)) seen.open.set(name, now);
          if (c.state.interactable && c.state.interactable.disabled !== true) { // enabled for all, or for a filter
            if (!seen.interactable.has(name)) seen.interactable.set(name, now);
            if (!used.has(key)) {
              used.add(key);
              pending.set(`i${key}`, { name, msg: { bundle: c.item.bundle, type: "interactable", type_index: c.item.typeIndex, used: true, used_stamp: 1000 } });
            }
          }
        }
      }
    }
  };
  take(session.handle({ type: "start" }));
  take(session.handle({ key: "0", type: "player_spawned" }));
  for (let tick = 1; tick <= seconds * session.tickHz; tick++) {
    const out = session.handle({ now: tick, type: "tick" });
    reporter.observe(out);
    take(out);
    for (const { at, name } of reporter.reported) {
      if (spent.has(name) || session.runtime.now - at < FALL_AFTER + 2) continue;
      spent.add(name);
      if (squadRows.has(name)) take(session.handle({ ...squadRows.get(name), tally: [1], type: "squad_tally" }));
      for (const [member, row] of members) if (member.startsWith(`${name}__`)) take(session.handle({ ...row, flag7: true, flag8: false, type: "actor_bound" }));
    }
    for (const [k, { name, msg }] of pending) {
      if (hold(name, session.runtime.now)) continue;
      pending.delete(k);
      take(session.handle(msg));
    }
    if (out.some((m) => m.type === "ended") || until(seen, session.runtime.now)) break;
  }

  seen.assists = session.assistList().length;
  seen.now = session.runtime.now;
  return seen;
}

describe("Fallen S.A.B.E.R. with the assist off", { skip }, () => {
  it("holds at the shut door until a Ghost has scanned one side, then opens it and completes", async () => {
    const WITHHOLD = 700; // (the Warsat before it takes 240 s here: this client never reports its bar full) script seconds the scan is held back (ours, a replay value)
    const LEFT = "goto_hiveshore_phase_reliquary.gl_hive_door_l", RIGHT = "goto_hiveshore_phase_reliquary.gl_hive_door_r";
    const whole = await run(SAB, { hold: (name, now) => name === LEFT || ((name === RIGHT || name === "pt_door_entry") && now < WITHHOLD) });
    assert.ok(whole.scan.get(RIGHT) < WITHHOLD - 100 && whole.scan.has(LEFT), "both sides can be scanned well before the report");
    const lowered = whole.door.find(([, position]) => position === 0.45);
    assert.ok(whole.door.every(([t, position]) => position === 1 || t >= WITHHOLD), "shut before the scan");
    assert.ok(lowered && lowered[0] >= WITHHOLD && lowered[0] < WITHHOLD + 5, "open right after it");
    assert.deepEqual(whole.phases, ["goto_drysea_phase", "warsat_hiveshore_phase", "goto_hiveshore_phase_reliquary", "access_minda_phase", "fodder_crypt_phase", "kill_crypt_phase", "cleanup_crypt_phase"]);
    assert.ok(whole.complete !== undefined, "activity_complete with the assist off");
    assert.equal(whole.assists, 0);
    assert.deepEqual(whole.logs.filter((t) => /thread \S+ failed|is not a row/.test(t)), []);
  });
});

describe("the bunker's door when no Ghost can scan it", { skip }, () => {
  it("opens by itself 45 s after somebody is at it, and not before", async () => {
    const AT = 700;
    const r = await run(SAB, { hold: (name, now) => /gl_hive_door/.test(name) || (name === "pt_door_entry" && now < AT), until: (s) => s.phases.includes("access_minda_phase") });
    const lowered = r.door.find(([, position]) => position === 0.45)?.[0];
    assert.ok(lowered >= AT + 44 && lowered < AT + 50, `lowered at ${lowered}`);
    assert.ok(r.phases.includes("access_minda_phase"));
  });
});

// The reported bad run: the client was already in the next area (128) when the door's scans were offered, so the offer went out
// while it was still taking the area's rows and the client never scanned. With the client silent, the offer goes out once more a
// cushion after the arrival (the host's D1_AH_SCRIPTS_ARRIVAL_CUSHION, script_bridge.rs DEFAULT_ARRIVAL_CUSHION_S) and never a
// third time. The "client" sends only its area report and nothing else.
describe("the door's scans offered while the client changes area", { skip }, () => {
  it("go out once more after the arrival cushion when the client says nothing of the number", async () => {
    const bs = await loadBullshcript();
    const bundles = readBundlesFile(bundlesPathFor(SAB, process.env));
    const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, join(SCRIPTS, SAB)), bundles);
    const session = await ActivitySession.create({ activity: SAB, bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex: 2, scripts });
    const sent = [];
    const take = (out) => {
      for (const m of out) if (m.type === "rows") for (const c of m.changes) if (c.kind === "ghostLink") sent.push([c.item.typeIndex, c.state.enabled, c.state.epoch]);
    };
    // As the host does at an area report (the sidecar's arrived() has no area of its own): the door's bundle before the start,
    // and the offer the phase script makes as soon as it runs.
    take(session.handle({ type: "active_bundles", bundles: [...new Set(bundles.bundles.filter((b) => b.rows.some((r) => /gl_hive_door_[rl]$/.test(r.name))).map((b) => b.bundle))] }));
    take(session.handle({ type: "start" }));
    take(session.handle({ key: "0", type: "player_spawned" }));
    for (let tick = 1; tick <= 30 * session.tickHz; tick++) take(session.handle({ now: tick, type: "tick" }));
    const byLink = new Map();
    for (const [typeIndex, enabled, epoch] of sent) byLink.set(typeIndex, [...(byLink.get(typeIndex) ?? []), [enabled, epoch]]);
    assert.deepEqual([...byLink.values()], [[[true, 1], [true, 2]], [[true, 1], [true, 2]]], `the offer and one repeat per side: ${JSON.stringify(sent)}`);
  });
});
