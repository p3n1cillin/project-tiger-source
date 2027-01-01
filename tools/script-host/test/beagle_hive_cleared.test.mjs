// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// Issue #2147: The Walls Come Down never reached "Reach the sensor grid". The rocketyard's four
// Hive squads (bundle 0x9cf102d4, rows 5 to 8: sq_hive[0..1] and sq_initial_hive[0..1], the two
// arrays sc_hive waits on) were reported by the client and were all dead, and the mission's first
// squad wait (phase_rocketyard_boss's hive_cleared()) held. This replays the reported run on the
// content export with only the messages the activity host sends (no lab assist): each placed squad
// of the rocketyard bundle is seen alive 3 s after its placement, then all gone in one report 14 s
// in, except what zeroOnly names. Offline replay, no emulator, no client, no player:
// nothing here says the mission works in game.

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const WORLD = "mission_beagle";
const FOLDER = resolve(HERE, "../../../ps4/scripts/56578", WORLD);
const ROCKETYARD = 0x9cf102d4;

const skip = findBullshcript() && process.env.D1_BUNDLES_DIR ? false
  : "needs a built BullShcript checkout (D1_BULLSHCRIPT_DIR) and the content export (D1_BUNDLES_DIR)";

// Runs phase_rocketyard_boss only. Returns { phases, logs }.
async function play({ maxSeconds = 200, zeroOnly = [] } = {}) {
  const bs = await loadBullshcript();
  const bundles = readBundlesFile(bundlesPathFor(WORLD, process.env));
  const synth = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, FOLDER), bundles);
  const session = await ActivitySession.create({
    activity: WORLD, bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex: 5, scripts: synth.scripts,
  });
  const phases = [];
  const logs = [];
  const placed = new Map(); // squad key -> { bundle, type_index, n, at, stage }
  const zeroKeys = new Set(zeroOnly.map((n) => `${ROCKETYARD}:${n}`));
  const scan = (msgs, t) => {
    for (const m of msgs) {
      if (m.type === "phase") phases.push(m.name);
      if (m.type === "log" && typeof m.text === "string" && /mission_beagle:/.test(m.text)) logs.push(`${t.toFixed(0)} ${m.text}`);
      if (m.type !== "rows") continue;
      for (const c of m.changes) {
        if (c.item.bundle >>> 0 !== ROCKETYARD || c.kind !== "squad") continue;
        if (c.state?.placedAt === undefined || !(c.state.bodies > 0)) continue;
        const k = `${c.item.bundle >>> 0}:${c.item.typeIndex}`;
        const p = placed.get(k);
        if (!p || p.placedAt !== c.state.placedAt) placed.set(k, { bundle: c.item.bundle, type_index: c.item.typeIndex, n: c.state.bodies, at: t, stage: 0 });
      }
    }
  };
  const send = (m, t) => scan(session.handle(m), t);
  send({ type: "start" }, 0);
  send({ key: "0", type: "player_spawned" }, 0);
  const hz = session.tickHz;
  const keyOf = (row) => `${row.bundle}:${row.typeIndex}`;
  for (let i = 1; i <= maxSeconds * hz; i++) {
    const t = i / hz;
    send({ now: i, type: "tick" }, t);
    for (const p of placed.values()) {
      const k = keyOf(p);
      if (p.stage === 0 && t - p.at > 3) {
        p.stage = 1;
        send({ type: "squad_alive", bundle: p.bundle, count: zeroKeys.has(k) ? 0 : p.n, type_index: p.type_index }, t);
      } else if (p.stage === 1 && t - p.at > 14) {
        p.stage = 9;
        send({ type: "squad_alive", bundle: p.bundle, count: 0, type_index: p.type_index }, t);
      }
    }
    if (phases.includes("phase_siva_reveal")) break;
  }
  return { phases, logs, placed: placed.size };
}

describe("mission_beagle's rocketyard wait (issue #2147)", { skip }, () => {
  it("reaches the reveal when the four Hive squads are counted alive, then dead, as the tester's run had it", async () => {
    const { phases, logs, placed } = await play();
    assert.ok(placed >= 4, `only ${placed} rocketyard squads placed; the reports must reach the four Hive rows`);
    assert.ok(phases.includes("phase_siva_reveal"), `phases: ${phases.join(",")}; logs: ${logs.join(" | ").slice(0, 500)}`);
  });

  it("does not hold the reveal on a squad reported dead and never alive", async () => {
    const { phases, logs } = await play({ zeroOnly: [5, 6, 7, 8] });
    assert.ok(phases.includes("phase_siva_reveal"), `phases: ${phases.join(",")}; logs: ${logs.join(" | ").slice(0, 500)}`);
  });
});
