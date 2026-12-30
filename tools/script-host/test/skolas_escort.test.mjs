// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// The Awoken ship at Skolas' capture in Queen's Ransom (mission_traitor, bundle 0x8a595800, #1290), offline on the content export:
// its two objects come with the capture and go to their recorded positions; with the capture off, or before it, there is no ship.
// Skips without D1_BUNDLES_DIR or a built BullShcript. Nothing here says the ship is seen in game.
import assert from "node:assert/strict";
import { dirname, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";
import { clientReporter } from "../tools/test-support/client_reports.mjs";

const SCRIPTS = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578/mission_traitor");
const TOWER = 0x8a595800;
const SHIP = ["awoken_escort_prefab.o_escort_c", "awoken_escort_prefab.o_scanline"];
const bundlesFile = bundlesPathFor("mission_traitor", process.env);
const skip = !findBullshcript() ? "no built BullShcript checkout (set D1_BULLSHCRIPT_DIR)" : !bundlesFile ? "no content export (set D1_BUNDLES_DIR)" : false;
if (skip) console.log(`# skolas_escort skipped: ${skip}`);

// Plays to Skolas' fight with the lab assist (20 s, ours), reports his health low 20 s after he is placed, while he stands (never, with `low` off) and
// stops 60 s after that. Returns each change of the ship's rows as [seconds, row, present, position], and when the health was sent.
async function play({ capture, low = true }) {
  const old = process.env.D1_SCRIPTS_SKOLAS_CAPTURE;
  if (capture) process.env.D1_SCRIPTS_SKOLAS_CAPTURE = "1";
  else delete process.env.D1_SCRIPTS_SKOLAS_CAPTURE;
  try {
    const bs = await loadBullshcript();
    const bundles = readBundlesFile(bundlesFile);
    const rows = bundles.bundles.find((b) => b.bundle >>> 0 === TOWER).rows;
    const row = (name) => rows.find((r) => r.name === name);
    const session = await ActivitySession.create({
      activity: "mission_traitor",
      assist: { kinds: new Set(["trigger", "interactable", "cinematic", "ready"]), seconds: 20 },
      bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex: 0,
      scripts: synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, SCRIPTS), bundles).scripts,
    });
    const reporter = clientReporter(session, bundles);
    const ship = [];
    let placed, sent;
    const take = (out) => {
      for (const m of out) {
        if (m.type === "log") assert.doesNotMatch(m.text, /thread \S+ failed|is not a row/);
        for (const { item, kind, state } of m.type === "rows" ? m.changes : []) {
          if (item.bundle >>> 0 !== TOWER) continue;
          if (kind === "squad" && item.typeIndex === row("sq_boss").typeIndex && state.bodies > 0) placed ??= session.runtime.now;
          const name = SHIP.find((n) => kind === "object" && row(n).typeIndex === item.typeIndex);
          if (name) ship.push([session.runtime.now, name, state.present, state.device?.position ?? 0]);
        }
      }
      reporter.observe(out);
    };
    take([...session.handle({ type: "start" }), ...session.handle({ key: "0", type: "player_spawned" })]);
    for (let tick = 1; tick <= 1800 * session.tickHz; tick++) {
      take(session.handle({ now: tick, type: "tick" }));
      const now = session.runtime.now;
      if (placed !== undefined && sent === undefined && now >= placed + 20) {
        sent = now;
        const boss = row("sq_boss__ultra_captain");
        if (low) take(session.handle({ bundle: TOWER, fraction: 0.04, type: "actor_health", type_index: boss.typeIndex }));
      }
      if (sent !== undefined && now >= sent + 60) break;
    }
    assert.ok(sent !== undefined, "Skolas is placed");
    return { sent, ship };
  } finally {
    if (old === undefined) delete process.env.D1_SCRIPTS_SKOLAS_CAPTURE;
    else process.env.D1_SCRIPTS_SKOLAS_CAPTURE = old;
  }
}

describe("the Awoken ship at Skolas' capture", { skip }, () => {
  it("is made at position 0 as the capture starts, then goes to its recorded positions and stays", async () => {
    const { sent, ship } = await play({ capture: true });
    for (const [name, position] of [[SHIP[0], Math.fround(0.3)], [SHIP[1], 1]]) {
      const mine = ship.filter(([, n]) => n === name);
      assert.deepEqual(mine.map(([, , present, at]) => [present, at]), [[true, 0], [true, position]], name);
      assert.ok(mine[0][0] >= sent && mine[1][0] <= sent + 2, `${name} comes with the capture`);
      assert.ok(mine[1][0] > mine[0][0], `${name} stands at 0 first`);
    }
  });
  it("does not come while his health is not low", async () => assert.deepEqual((await play({ capture: true, low: false })).ship, []));
  it("does not come with the capture off", async () => assert.deepEqual((await play({ capture: false })).ship, []));
});
