// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// Regicide's way from the second gateway to Oryx, replayed on the content export (D1_BUNDLES_DIR; skips without it): the bridge
// rises, the outer door opens and the inner door opens as the party comes to each, at the places the content has for them, and none of
// them before the area with the bridge is loaded. Offline: nothing here says what a bridge or a door does in game.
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
const file = process.env.D1_BUNDLES_DIR && bundlesPathFor(W);
const skip = !file && "D1_BUNDLES_DIR is not set";
const BRIDGE = [0, 1, 2, 3, 4].map((i) => `bridge0${i}`);
const TOWER = 136; // the slice sets of the tower and of the bridge
const SHROUD = 128;

// From the start of the walk (phase 6 of the mission) on. `walk`: [second, a trigger's name or a slice set the party enters].
async function play(walk, seconds) {
  process.env.D1_AH_SCRIPTS_DEVICE_ROWS = "1";
  const bs = await loadBullshcript();
  const bundles = readBundlesFile(file);
  const rows = bundles.bundles.flatMap((b) => b.rows.map((r) => ({ ...r, bundle: b.bundle >>> 0 })));
  const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, join(SCRIPTS, W)), bundles);
  const s = await ActivitySession.create({ activity: W, bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex: 5, scripts });
  const now = () => s.ticks / s.tickHz;
  const been = new Set();
  const first = {}; // "<row> <what>" -> the second it was first ordered
  const note = (what) => { first[what] ??= now(); };
  const send = (message) => {
    for (const m of s.handle(message)) {
      if (m.type === "phase") note(m.name);
      for (const c of m.type === "rows" ? m.changes : []) {
        const name = rows.find((r) => r.bundle === c.item.bundle >>> 0 && r.typeId === c.item.typeId && r.typeIndex === c.item.typeIndex)?.name;
        if (c.kind === "device" && c.state.position > 0) note(`${name} moves`);
        if (c.kind === "object" && c.state.present) note(`${name} is there`);
        if (c.kind === "object" && c.state.device?.position > 0) note(`${name} moves`);
        if (c.kind === "squad" && c.state.bodies > 0) note(`${name} comes`);
        if (c.kind === "sequence" && c.state.playing) note(`${name} is said`);
      }
    }
  };
  const enter = (set) => {
    for (const b of bundles.slices.find((x) => x.slice_set === set).bundles) been.add(b >>> 0);
    send({ type: "active_bundles", bundles: [...been] });
  };
  enter(TOWER);
  send({ type: "start" });
  send({ key: "0", type: "player_spawned" });
  const due = [...walk];
  while (now() < seconds) {
    send({ now: s.ticks + 1, type: "tick" });
    while (due.length && due[0][0] <= now()) {
      const [, what] = due.shift();
      if (typeof what === "number") enter(what);
      else {
        const row = rows.find((r) => r.name === what);
        send({ type: "trigger", bundle: row.bundle, type_index: row.typeIndex, players: 1 });
      }
    }
  }
  return first;
}

const LOADED = 20; // the party comes out of the gateway
const AT = { shroud: 24, bridge: 40, door: 55, orb: 75 };
const WALK = [
  [LOADED, SHROUD],
  [AT.shroud, "phase_topknot_goto_shroud.goto_volume_shroud._player_trigger"],
  [AT.bridge, "phase_topknot_goto_orb.bridge_kickoff_trigger"],
  [AT.door, "door_platform_trigger"],
  [AT.orb, "phase_topknot_goto_orb.goto_volume_orb._player_trigger"],
];

describe("Regicide's way to Oryx (replay)", { skip }, () => {
  it("the bridge and the two doors move as the party comes to each", async () => {
    const first = await play(WALK, 90);
    const near = (what, at, within) => assert.ok(first[what] >= at && first[what] < at + within, `${what} at ${first[what]} s, the party is there at ${at} s`);
    for (const b of BRIDGE) {
      near(`${b} is there`, LOADED, 1);
      near(`${b} moves`, AT.bridge, 3);
    }
    near("orb_outter_door_device moves", AT.door, 1);
    for (const i of [1, 2, 3]) near(`door_minion${i}_squad comes`, AT.door, 1);
    near("orb_inner_door_device moves", AT.orb, 1);
    near("phase_topknot_deadking_opening_orb", AT.orb, 5);
  });

  it("a party that walks past the bridge's own volume still gets the bridge", async () => {
    const first = await play(WALK.map(([at, what]) => [at, what === "phase_topknot_goto_orb.bridge_kickoff_trigger" ? "door_fallback_trigger" : what]), 60);
    for (const b of BRIDGE) assert.ok(first[`${b} moves`] >= AT.bridge && first[`${b} moves`] < AT.bridge + 3, `${b} at ${first[`${b} moves`]} s`);
    assert.ok(first["orb_outter_door_device moves"] >= AT.door, "the door waits for the platform");
  });

  it("Oryx calls at his door, not over the Ghost at the gateway", async () => {
    const first = await play(WALK, 90);
    assert.ok(first["top0110_dialogue is said"] < LOADED);
    assert.ok(first["top0145_dialogue is said"] >= AT.door + 2 && first["top0145_dialogue is said"] < AT.door + 4, `${first["top0145_dialogue is said"]} s`);
  });

  it("the way opens by itself in the end where the game never reports the party at the bridge or the door", async () => {
    const first = await play(WALK.filter(([at]) => at !== AT.bridge && at !== AT.door && at !== AT.orb), 160);
    for (const b of BRIDGE) assert.ok(first[`${b} moves`] >= AT.shroud + 59 && first[`${b} moves`] < AT.shroud + 70, `${b} at ${first[`${b} moves`]} s`);
    assert.ok(first["orb_outter_door_device moves"] >= AT.shroud + 119 && first["orb_outter_door_device moves"] < AT.shroud + 130);
  });
});
