// SPDX-FileCopyrightText: Copyright 2027 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// Regicide's Dead King (mission_topknot), replayed on the content export (D1_BUNDLES_DIR; skips without it): the veil
// (Oryx's wings) is made present as the veil stage of the closing fight begins and gone once the king is dead
// (a tester: his wings did not block the outside). Offline: nothing here says what the wings do in game.
import assert from "node:assert/strict";
import { dirname, join, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";

const W = "mission_topknot";
const SCRIPTS = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578");
const file = bundlesPathFor(W, process.env);
const skip = !file && "no content export (set D1_BUNDLES_DIR)";
const ORB = 0xd07a6888;
const OPENING = 7; // phase_topknot_deadking_opening_orb

describe("Regicide's veil (replay)", { skip }, () => {
  it("the veil stands as the veil stage begins and goes once the king is dead", async () => {
    const bs = await loadBullshcript();
    const bundles = readBundlesFile(file);
    const rows = bundles.bundles.flatMap((b) => b.rows.map((r) => ({ ...r, bundle: b.bundle >>> 0 })));
    const row = (name) => rows.find((r) => r.name === name);
    const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, join(SCRIPTS, W)), bundles);
    const s = await ActivitySession.create({ activity: W, bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex: OPENING, scripts });
    let veilPresent;
    const phases = [];
    const take = (out) => {
      for (const m of out) {
        if (m.type === "phase") phases.push(m.name);
        for (const c of m.type === "rows" ? m.changes : []) {
          if (c.kind === "object" && c.item.bundle >>> 0 === ORB && c.item.typeIndex === row("veil").typeIndex) {
            veilPresent = c.state.present;
          }
        }
      }
    };
    const send = (message) => take(s.handle(message));
    const wait = (seconds) => {
      for (let i = 0; i < seconds * s.tickHz; i++) send({ now: s.ticks + 1, type: "tick" });
    };
    const been = new Set();
    for (const b of bundles.slices.find((x) => x.slice_set === 104).bundles) been.add(b >>> 0);
    process.env.D1_AH_SCRIPTS_DEVICE_ROWS = "1";
    send({ type: "active_bundles", bundles: [...been] });
    send({ type: "start" });
    send({ key: "0", type: "player_spawned" });
    wait(2);
    send({ type: "trigger", bundle: row("deadking_kickoff_trigger").bundle, type_index: row("deadking_kickoff_trigger").typeIndex, players: 1 });
    send({ type: "squad_alive", bundle: ORB, type_index: row("deadking_squad").typeIndex, count: 1 });
    wait(2);
    for (const fraction of [0.7, 0.45, 0.2]) {
      send({ type: "actor_health", bundle: ORB, type_index: row("deadking_squad__deadking").typeIndex, fraction });
      wait(2);
    }
    wait(10); // the last of his words and the move to the veil stage
    assert.equal(veilPresent, true, `the veil never stood as the veil stage began; phases ${phases.join(", ")}`);
    send({ type: "squad_alive", bundle: ORB, type_index: row("deadking_squad").typeIndex, count: 0 });
    wait(6); // his death has to hold for 3 s before the script takes it
    assert.equal(veilPresent, false, "the veil did not go once the king was dead");
  });
});
