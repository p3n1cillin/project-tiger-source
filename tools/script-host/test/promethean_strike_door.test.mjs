// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
//
// The Promethean Code (mission_turing), offline: the mind's bundle keeps the rows open_strike_door_trigger and
// open_strike_door_volume (content), so the original opened its strike door when a player reached that volume.
// The script ordered the door open only in its fourth step, so a party in the mind's area before that stood at a
// shut door (a server log, #947). Nothing here says a door opens in game.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";

const SCRIPTS = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578");
const world = "mission_turing";
const file = bundlesPathFor(world, process.env);
const skip = !findBullshcript() ? "no built BullShcript checkout" : !file ? "no content export (set D1_BUNDLES_DIR)" : false;
if (skip) console.log(`# promethean_strike_door skipped: ${skip}`);

it("the mind's strike door opens when a player reaches its volume, before the fourth step", { skip }, async () => {
  process.env.D1_AH_SCRIPTS_DEVICE_ROWS = "1";
  const bs = await loadBullshcript();
  const bundles = readBundlesFile(file);
  const { slices } = JSON.parse(readFileSync(file, "utf8"));
  const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, join(SCRIPTS, world)), bundles);
  const session = await ActivitySession.create({ activity: world, bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex: 0, scripts });
  const names = new Map(bundles.bundles.flatMap((b) => b.rows.map((r) => [`${b.bundle >>> 0}:${r.typeId}:${r.typeIndex}`, r.name])));
  const opened = new Set();
  const send = (msg) => {
    for (const m of session.handle(msg)) {
      for (const c of m.type === "rows" ? m.changes : []) {
        const name = names.get(`${c.item.bundle >>> 0}:${c.item.typeId}:${c.item.typeIndex}`);
        if (c.kind === "device" && c.state.position === 1 && name) opened.add(name);
      }
    }
  };
  const run = (seconds) => { for (let i = 0; i < seconds * session.tickHz; i++) send({ type: "tick", now: session.ticks + 1 }); };
  const at = (set) => send({ type: "active_bundles", bundles: slices.find((s) => s.slice_set === set).bundles });
  at(88);
  send({ type: "start" });
  send({ type: "player_spawned", key: "0" });
  run(5);
  at(128); // the party takes the Hive shore into the mind's area; the first step is still on
  run(5);
  const trigger = bundles.bundles.flatMap((b) => b.rows.map((r) => ({ ...r, bundle: b.bundle }))).find((r) => r.name === "open_strike_door_trigger");
  assert.ok(trigger, "the content has open_strike_door_trigger");
  send({ type: "trigger", bundle: trigger.bundle, type_index: trigger.typeIndex, key: "0" });
  run(5);
  assert.ok(opened.has("turing_strikedoor_device"), `the strike door stayed shut: ${[...opened]}`);
});
