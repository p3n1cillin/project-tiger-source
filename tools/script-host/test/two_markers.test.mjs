// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// nav_points_activate: an objective with a waypoint on each thing it is about. Chamber of Night has one on each crack, and after the
// first scan on the other alone. Skips without the content export.

import assert from "node:assert/strict";
import { dirname, join, resolve } from "node:path";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";

const W = "act_moon_m5_strength";
const SCRIPTS = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578");
const content = bundlesPathFor(W, process.env);
const skip = !findBullshcript() ? "no built BullShcript checkout" : !content ? "no content export (set D1_BUNDLES_DIR)" : false;
if (skip) console.log(`# two markers skipped: ${skip}`);

for (const scanned of [0, 1]) {
  it(`Chamber of Night marks both cracks, then the one not scanned yet (scans ${scanned} first)`, { skip }, async () => {
    const bs = await loadBullshcript();
    const bundles = readBundlesFile(content);
    const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, join(SCRIPTS, W)), bundles);
    const session = await ActivitySession.create({ activity: W, bs, bundles, scripts, phaseIndex: 0, emit: () => undefined, incidents: IncidentTable.load(), assist: { kinds: new Set(["ready"]), seconds: 1 } });
    const rows = bundles.bundles.flatMap((b) => b.rows.map((r) => ({ ...r, bundle: b.bundle })));
    const name = (ref) => rows.find((r) => r.bundle === ref.bundle && r.typeId === ref.typeId && r.typeIndex === ref.typeIndex).name;
    let marked, areas;
    const take = (out) => {
      for (const c of out.filter((m) => m.type === "rows").flatMap((m) => m.changes)) {
        if (c.kind === "playerObjective" && c.state.navPoints?.length) {
          marked = c.state.navPoints.map((p) => name(p.ref));
          areas = c.state.navPoints.map((p) => p.area);
        }
      }
    };
    let ticks = 0;
    const wait = (s) => { for (const end = ticks + s * session.tickHz; ticks < end;) take(session.handle({ now: ++ticks, type: "tick" })); };
    take(session.handle({ type: "start" }));
    take(session.handle({ key: "0", type: "player_spawned" }));
    wait(60);
    const cracks = ["obj_m5_multi_placement._objects[0]", "obj_m5_multi_placement._objects[1]"];
    assert.deepEqual(marked, cracks);
    assert.deepEqual(areas, [2, 2], "where the cracks' bundle belongs, so both are drawn");
    take(session.handle({ names: [rows.find((r) => r.name === cracks[scanned]).importIdent], type: "interaction" }));
    wait(3);
    assert.deepEqual(marked, [cracks[1 - scanned]]);
  });
}
