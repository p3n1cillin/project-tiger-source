// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// The Wall's gateway push volumes: a recording of the original has them standing from the moment
// the wall's area loads (recorded_data.mjs AT_AREA); a tester of 27 December 2026 reports that
// touching the rupture throws nobody back and says nothing with ours, which never made them.
// Needs the content export (D1_BUNDLES_DIR); offline: what a script replay sends in its first seconds.

import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import test from "node:test";
import { loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";

const WORLD = "mission_omen";
const PUSHES = [
  "14d44d70:pf_gateway._o_gateway_push_1",
  "14d44d70:pf_gateway._o_gateway_push_2",
  "14d44d70:_o_gateway_extended_push[0]",
  "14d44d70:_o_gateway_extended_push[1]",
  "14d44d70:_o_gateway_extended_push[2]",
  "14d44d70:_o_gateway_extended_push[3]",
];
const SCRIPTS = fileURLToPath(new URL("../../../ps4/scripts/56578", import.meta.url));
const skip = bundlesPathFor(WORLD, process.env) ? false : "no content export (set D1_BUNDLES_DIR)";

test("the Wall's gateway push volumes are made present as the wall's area loads", { skip }, async () => {
  const bs = await loadBullshcript();
  const bundles = readBundlesFile(bundlesPathFor(WORLD, process.env));
  const names = new Map(bundles.bundles.flatMap((b) => b.rows.map((r) => [`${b.bundle >>> 0}:${r.typeId}:${r.typeIndex}`, r.name])));
  const synth = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, join(SCRIPTS, WORLD)), bundles);
  const session = await ActivitySession.create({ activity: WORLD, assist: { kinds: new Set(["ready"]), seconds: 1 }, bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex: 0, scripts: synth.scripts });
  const made = new Map(); // "bundle:name" -> the incarnations it stood with
  const take = (messages) => {
    for (const m of messages) {
      if (m.type !== "rows") continue;
      for (const { item, kind, state } of m.changes) {
        if (kind !== "object" || !state.present) continue;
        const key = `${(item.bundle >>> 0).toString(16).padStart(8, "0")}:${names.get(`${item.bundle >>> 0}:${item.typeId}:${item.typeIndex}`)}`;
        (made.get(key) ?? made.set(key, new Set()).get(key)).add(state.incarnation);
      }
    }
  };
  take(session.handle({ type: "start" }));
  take(session.handle({ key: "0", type: "player_spawned" }));
  for (let tick = 1; tick <= 6 * session.tickHz; tick++) take(session.handle({ now: tick, type: "tick" }));
  for (const way of PUSHES) {
    assert.ok(made.has(way), `not made as the wall's area loads: ${way}`);
    assert.ok(made.get(way).size === 1, `made more than once: ${way}`);
  }
});
