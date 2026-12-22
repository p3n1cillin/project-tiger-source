// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// The Last Array (act_cosmo_m4_dome_c): the party can cross the upper floor's monitor before obj_m4_o1a is done, so the
// wait for it has to be armed by then. The replay needs the content export (D1_BUNDLES_DIR). Offline: no emulator, no client.

import assert from "node:assert/strict";
import { dirname, join, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";

const W = "act_cosmo_m4_dome_c";
const FOLDER = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578", W);
const skip = !findBullshcript() ? "no built BullShcript checkout (set D1_BULLSHCRIPT_DIR)" : !bundlesPathFor(W) ? "no content export (set D1_BUNDLES_DIR)" : false;
if (skip) console.log(`# ${W} upper floor replay skipped: ${skip}`);

describe("The Last Array's upper floor on the content export", { skip }, () => {
  it("places the upper squads for a party that crosses the monitor before obj_m4_o1a is done", async () => {
    const bs = await loadBullshcript();
    const bundles = readBundlesFile(bundlesPathFor(W));
    const session = await ActivitySession.create({
      activity: W,
      assist: { kinds: new Set(["ready"]), seconds: 2 }, // the party's monitor and trigger are sent below, not assisted
      bs,
      bundles,
      emit: () => undefined,
      incidents: IncidentTable.load(),
      phaseIndex: 0,
      scripts: synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, FOLDER), bundles).scripts,
    });
    const row = (end) => {
      for (const b of bundles.bundles) {
        const r = b.rows.find((x) => x.name.endsWith(end));
        if (r) return { bundle: b.bundle >>> 0, type_index: r.typeIndex };
      }
      assert.fail(`a row ${end}`);
    };
    const out = [...session.handle({ type: "start" }), ...session.handle({ key: "0", type: "player_spawned" })];
    let tick = 0;
    const run = (seconds) => {
      for (const last = tick + seconds * session.tickHz; tick < last; ) out.push(...session.handle({ now: ++tick, type: "tick" }));
    };
    const monitor = row("pm_players_domea_upper02");
    run(5);
    out.push(...session.handle({ ...monitor, type: "player_monitor", count: 1 }));
    run(4);
    out.push(...session.handle({ ...monitor, type: "player_monitor", count: 0 }));
    run(15);
    out.push(...session.handle({ ...row("obj_m4_o1a._player_trigger"), type: "trigger" }));
    run(5);
    // a placed squad has bodies; the rows sent before that only set it up
    const placed = new Set(out.filter((m) => m.type === "rows").flatMap((m) => m.changes).filter((c) => c.kind === "squad" && c.state.bodies > 0).map((c) => `${c.item.bundle >>> 0}:${c.item.typeIndex}`));
    for (const name of ["sq_hive_upper01", "sq_fallen_upper_front01"]) {
      const { bundle, type_index } = row(name);
      assert.ok(placed.has(`${bundle}:${type_index}`), `${name} is placed`);
    }
  });
});
