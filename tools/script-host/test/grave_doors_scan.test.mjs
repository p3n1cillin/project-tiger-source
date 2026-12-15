// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// The World's Grave (act_moon_m3_lowercitadel): the door object o_m3_doors is moved with the four gates, and the scan console
// o_m3_console_scan goes out as a device (position 0 when it is placed, 1 once the placement object is used). Stand-ins, ours:
// which door and which actor of the original these are is not in our data. The text tests need nothing private; the replay needs
// the content export (D1_BUNDLES_DIR) and skips without it. Offline: the host's object rows in a script replay with the lab
// assist. Nothing here says a door opens or a console shows in game.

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
const W = "act_moon_m3_lowercitadel";
const DIR = resolve(HERE, "../../../ps4/scripts/56578", W);
const read = (f) => readFileSync(join(DIR, "es", W, W, f), "utf8");
const ENC = "enc_strength_m3";

describe("script text", () => {
  it("o_m3_doors is created and then moved by open_doors(), and not created again by the interaction", () => {
    const t = read(`${ENC}.es`);
    const open = t.slice(t.indexOf("def open_doors():"), t.indexOf("def begin_kill():"));
    assert.ok(open.indexOf("o_m3_doors.create()") >= 0, "created in open_doors");
    assert.ok(open.indexOf("o_m3_doors.set_device_position(1)") > open.indexOf("o_m3_doors.create()"), "moved after the create");
    const interact = t.slice(t.indexOf("def begin_interact():"), t.indexOf("script sc_rear():"));
    assert.ok(!interact.includes("o_m3_doors"), "the interaction leaves the door alone");
  });
  it("the scan console is created at rest and driven to 1 by the scan script, begun once the placement object is used", () => {
    const t = read(`${ENC}.es`);
    const i = t.indexOf("def begin_interact():");
    const body = t.slice(i, t.indexOf("script sc_rear():"));
    assert.ok(body.indexOf("o_m3_console_scan.set_device_position(0)") > body.indexOf("o_m3_console_scan.create()"));
    assert.match(t, /def begin_defend\(\):\n    sc_scan\.wake\(\)/);
    assert.match(t, /script sc_scan\(\):[\s\S]*\n    o_m3_console_scan\.set_device_position\(1\)\n    print\("grave: scan complete/);
    const p = read(`${W}_mission4.esp`);
    assert.ok(p.indexOf(`${ENC}.begin_defend()`) > p.indexOf("pf_obj_strength_interact_place.used()"), "after the use");
    assert.ok(p.indexOf(`${ENC}.begin_defend()`) > p.indexOf("pf_obj_strength_interact.finish()"));
  });
  it("the first phase that lists the encounter still calls open_doors() once", () => {
    const p = read(`${W}_mission3.esp`);
    assert.equal(p.split(`${ENC}.open_doors()`).length, 2);
  });
});

const exportPath = bundlesPathFor(W, process.env);
const skip = exportPath ? false : "no content export (set D1_BUNDLES_DIR)";
if (skip) console.log(`# skipped: ${skip}`);

describe("The World's Grave on the content export", { skip }, () => {
  it("sends o_m3_doors at position 1 and the scan console at position 0 then 1, and still completes", async () => {
    const bs = await loadBullshcript();
    const bundles = readBundlesFile(exportPath);
    const index = new Map(); // "bundle:typeIndex" -> row name
    for (const b of bundles.bundles) for (const r of b.rows) if (r.typeId === 4) index.set(`${b.bundle}:${r.typeIndex}`, r.name);
    const synth = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, DIR), bundles);
    const session = await ActivitySession.create({
      activity: W,
      assist: { kinds: new Set(["squad", "trigger", "interactable", "cinematic", "ready"]), seconds: 20 }, // ours
      bs,
      bundles,
      emit: () => undefined,
      incidents: IncidentTable.load(),
      phaseIndex: 0,
      scripts: synth.scripts,
    });
    const out = [...session.handle({ type: "start" }), ...session.handle({ key: "0", type: "player_spawned" })];
    for (let tick = 1; tick <= 1500 * session.tickHz; tick++) {
      const o = session.handle({ now: tick, type: "tick" });
      out.push(...o);
      if (o.some((m) => m.type === "activity_complete")) break;
    }
    const positions = new Map(); // row name -> device positions in the order sent
    for (const m of out) {
      if (m.type !== "rows") continue;
      for (const c of m.changes) {
        if (c.kind !== "object" || c.state?.device === undefined) continue;
        const n = index.get(`${c.item.bundle}:${c.item.typeIndex}`);
        if (!positions.has(n)) positions.set(n, []);
        positions.get(n).push(c.state.device.position);
      }
    }
    assert.deepEqual(positions.get("o_m3_doors"), [1], "the door object is moved");
    const scan = positions.get("o_m3_console_scan");
    assert.equal(scan[0], 0, "the scan console is placed at rest");
    assert.equal(scan.at(-1), 1, "and ends scanned");
    assert.deepEqual(scan, [...scan].sort((x, y) => x - y), "its position only rises");
    for (const g of ["rush", "intro", "selection", "selection_b"]) assert.deepEqual(positions.get(`o_gate_${g}`), [1], `gate ${g}`);
    assert.ok(out.some((m) => m.type === "activity_complete"), "activity_complete");
  });
});
