// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
// Bad Blood (mission_word), offline: the nine containers open as their Hive come, not before.

import assert from "node:assert/strict";
import { dirname, join, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";

const SCRIPTS = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578");
const WORLD = "mission_word";
const PHASES = 0x306305f0;
const CLUES = 0x6387377f;
const content = bundlesPathFor(WORLD, process.env);
const skip = !findBullshcript() ? "no built BullShcript checkout" : !content ? "no content export (set D1_BUNDLES_DIR)" : false;
if (skip) console.log(`# Bad Blood's containers skipped: ${skip}`);

const nine = (name) => Array.from({ length: 9 }, (_, i) => `${name}[${i}]`);

describe("Bad Blood: the containers (replay, assist off)", { skip }, () => {
  it("open once the players are near the crate, with the nine Hive squads", async () => {
    process.env.D1_AH_SCRIPTS_DEVICE_ROWS = "1";
    const bs = await loadBullshcript();
    const bundles = readBundlesFile(content);
    const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, join(SCRIPTS, WORLD)), bundles);
    const session = await ActivitySession.create({ activity: WORLD, bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex: 3, scripts });
    const rowsOf = (id) => bundles.bundles.find((b) => b.bundle >>> 0 === id).rows;
    const opened = new Set();
    const come = new Set();
    const take = (out) => {
      for (const c of out.flatMap((m) => (m.type === "rows" ? m.changes : []))) {
        const row = c.item.bundle >>> 0 === CLUES && rowsOf(CLUES).find((r) => r.typeIndex === c.item.typeIndex);
        if (row && c.kind === "device" && c.state.position === 1) opened.add(row.name);
        if (row && c.kind === "squad" && c.state.bodies > 0) come.add(row.name);
      }
    };
    const wait = (seconds) => { for (let i = 0; i < seconds * session.tickHz; i++) take(session.handle({ now: session.ticks + 1, type: "tick" })); };
    take(session.handle({ type: "start" }));
    take(session.handle({ key: "0", type: "player_spawned" }));
    wait(20);
    assert.deepEqual([...opened, ...come], [], "shut and quiet before");
    take(session.handle({ type: "trigger", bundle: PHASES, type_index: rowsOf(PHASES).find((r) => r.name === "phase_tanker_clues.pt_near_crate").typeIndex }));
    wait(20);
    assert.deepEqual([...come].sort(), nine("sq_dock_hive"), "the Hive have come");
    assert.deepEqual([...opened].sort(), nine("d_container_door"), "out of open containers");
  });
});
