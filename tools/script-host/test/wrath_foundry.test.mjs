// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// Wrath of the Machine's first encounter: Vosik cannot be killed there. He leaves after the party has filled the foundries and broken his
// shield three times; without a single charge thrown it takes six fillings.

import assert from "node:assert/strict";
import { dirname, resolve } from "node:path";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import { loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";

const FOLDER = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578/raid_promise");
const DELIVERY = 0x06fbb745;
const THROWN = 0x7f697195;
const file = bundlesPathFor("raid_promise");

// How often all three foundries stood full until he was gone; the party throws `thrown` charges each time.
async function play(thrown) {
  process.env.D1_AH_SCRIPTS_DEVICE_ROWS = "1";
  const bs = await loadBullshcript();
  const bundles = readBundlesFile(file);
  const session = await ActivitySession.create({
    activity: "raid_promise", bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex: 0,
    scripts: synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, FOLDER), bundles).scripts,
  });
  const rows = bundles.bundles.find((b) => b.bundle >>> 0 === 0x9248431d).rows;
  const row = (name) => rows.find((r) => r.name === name).typeIndex;
  const last = row("d_station2");
  const vosik = row("sq_machine");
  let full = false, fills = 0, gone = false, now = 0;
  const say = (m) => {
    for (const out of session.handle(m)) {
      for (const c of out.type === "rows" ? out.changes : []) {
        if (c.item.bundle >>> 0 !== 0x9248431d) continue;
        if (c.kind === "device" && c.item.typeIndex === last) {
          if (c.state.position === 1 && !full) fills++;
          full = c.state.position === 1;
        }
        if (c.kind === "squad" && c.item.typeIndex === vosik && c.state.placedAt && c.state.bodies === 0) gone = true;
      }
    }
  };
  const wait = (seconds) => { for (let i = 0; i < seconds * session.tickHz; i++) say({ now: ++now, type: "tick" }); };
  say({ type: "start" });
  say({ key: "0", type: "player_spawned" });
  wait(5);
  while (!gone && now < 3600 * session.tickHz) {
    if (full) {
      for (let i = 0; i < thrown; i++) say({ type: "incident", name_hash: THROWN });
      while (full && !gone && now < 3600 * session.tickHz) wait(1);
      wait(2);
    } else {
      say({ type: "incident", name_hash: DELIVERY });
      wait(2);
    }
  }
  return { fills, gone };
}

it("Vosik leaves after three windows the party opened, and after six without a charge", { skip: file ? false : "no content export" }, async () => {
  assert.deepEqual(await play(3), { fills: 3, gone: true });
  assert.deepEqual(await play(0), { fills: 6, gone: true });
});
