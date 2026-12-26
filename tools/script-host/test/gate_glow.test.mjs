// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// Every Vex warp gate of every world is given its channel as its squad is placed (src/gate_glow.mjs). The replays need the
// content export (D1_BUNDLES_DIR) and skip without it. Offline: nothing here says anything is seen in game.

import assert from "node:assert/strict";
import { existsSync, readdirSync } from "node:fs";
import { describe, it } from "node:test";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadBullshcript } from "../src/bullshcript.mjs";
import { GateGlow, glowOf } from "../src/gate_glow.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";
import { overlaySet } from "../tools/replay-generated.mjs";

const SCRIPTS = fileURLToPath(new URL("../../../ps4/scripts/56578", import.meta.url));
const TYPES = { Squad: 1, Actor: 2 };
const value = (w) => Math.round(w.state.behaviour.channels[0].values[0] * 100) / 100;

it("writes a gate's member once as its squad is placed, a ramp two seconds apart, and again after the row is gone", () => {
  const rows = [{ name: "g._squad", typeId: 1, typeIndex: 26 }, { name: "g._squad__gate", typeId: 2, typeIndex: 27, importIdent: 1121922920 }];
  const glow = new GateGlow([{ bundle: 0x0b2207ec, rows }], TYPES);
  const placed = { kind: "squad", item: { bundle: 0x0b2207ec, typeId: 1, typeIndex: 26 }, state: { bodies: 1 } };
  glow.saw({ ...placed, state: { bodies: 0 } }, 10);
  assert.deepEqual(glow.due(10), []);
  glow.saw(placed, 10);
  glow.saw(placed, 11);
  const first = glow.due(10);
  assert.deepEqual([first.map(value), first[0].item.typeIndex, first[0].state.behaviour.incarnation], [[0.1], 27, 1]);
  assert.deepEqual(glow.due(11.9), []);
  const then = glow.due(12);
  assert.deepEqual([then.map(value), then[0].state.behaviour.incarnation], [[0.2], 2]);
  glow.forget(placed.item);
  glow.saw(placed, 20);
  assert.equal(glow.due(20)[0].state.behaviour.incarnation, 3, "a new number each time");
});

const dir = process.env.D1_BUNDLES_DIR;

describe("every world's gates", { skip: dir ? false : "D1_BUNDLES_DIR is not set (the content export)" }, () => {
  it("each gate row has its squad and a channel, but for the three the recordings leave without", () => {
    let gates = 0;
    const without = [];
    // every world of the export, scripted or not
    for (const world of readdirSync(dir).filter((f) => /^[a-z0-9_]+\.json$/.test(f)).map((f) => f.slice(0, -5)).filter((w) => existsSync(bundlesPathFor(w, process.env) ?? ""))) {
      const { bundles = [] } = readBundlesFile(bundlesPathFor(world, process.env));
      const found = new GateGlow(bundles, TYPES).gates;
      for (const { bundle, rows } of bundles) {
        for (const row of rows.filter((r) => r.typeId === 2 && r.importIdent === 1121922920)) {
          gates++;
          assert.ok([...found].some(([squad, member]) => squad.startsWith(`${bundle >>> 0}:`) && member === row.typeIndex), `${world} ${row.name}: no squad`);
          if (!glowOf(bundle, row.typeIndex).length) without.push(`${world} ${row.name}`);
        }
      }
    }
    assert.ok(gates >= 49, `${gates} gates`);
    assert.deepEqual(without.sort(), [
      "strike_tracker vex_mega_warpgate.sq_vex_warpgate_large__gate",
      "venus_raid_1 future_warpgate__gate",
      "venus_raid_1 past_warpgate__gate",
    ]);
  });

  it("A Rising Tide's five gates are sent 0.2 as they are placed", async () => {
    const bs = await loadBullshcript();
    const W = "act_mars_m06_subway";
    const bundles = readBundlesFile(bundlesPathFor(W, process.env));
    const top = join(SCRIPTS, W);
    const session = await ActivitySession.create({ activity: W, bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex: 6, scripts: overlaySet(bs.api, top, top) });
    const names = new Map(bundles.bundles.flatMap((b) => b.rows.map((r) => [`${b.bundle >>> 0}:${r.typeId}:${r.typeIndex}`, r.name])));
    const sent = [];
    const take = (messages) => sent.push(...messages.filter((m) => m.type === "rows").flatMap((m) => m.changes).filter((c) => c.kind === "actor" && c.state.behaviour?.channels.length)
      .map((c) => `${names.get(`${c.item.bundle >>> 0}:${c.item.typeId}:${c.item.typeIndex}`)} ${value(c)}`));
    take(session.handle({ type: "start" }));
    take(session.handle({ key: "0", type: "player_spawned" }));
    const run = (seconds) => { for (let i = 0; i < seconds * session.tickHz; i++) take(session.handle({ now: session.ticks + 1, type: "tick" })); };
    run(2);
    for (const name of ["pt_warpgate1", "pt_warpgate2", "pt_warpgate3and4and5resident", "pt_warpgate3and4and5"]) {
      const [bundle, row] = bundles.bundles.flatMap((b) => b.rows.filter((r) => r.name === name).map((r) => [b.bundle, r]))[0];
      take(session.handle({ type: "trigger", bundle, type_index: row.typeIndex }));
    }
    run(5);
    assert.deepEqual(sent.sort(), [1, 2, 3, 4, 5].map((n) => `pf_warp_gate${n}._squad__gate 0.2`));
  });
});
