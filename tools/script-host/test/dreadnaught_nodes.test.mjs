// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// The Dreadnaught's three nodes, replayed on the content export (D1_BUNDLES_DIR; skips without it): each shell goes once
// a Ghost has scanned its own node, whatever the order, and the core falls after the third. A party standing at a node is not enough
// until the limit of ours. Offline: nothing here says a prompt shows or a blight can be damaged in game.
import assert from "node:assert/strict";
import { dirname, join, resolve } from "node:path";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import { loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";

const W = "mission_touchdown";
const SCRIPTS = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578");
const file = process.env.D1_BUNDLES_DIR && bundlesPathFor(W);

const skip = !file && "D1_BUNDLES_DIR is not set";

async function core() {
  const bs = await loadBullshcript();
  const bundles = readBundlesFile(file);
  const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, join(SCRIPTS, W)), bundles);
  const s = await ActivitySession.create({ activity: W, bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex: 2, scripts });
  const sent = [];
  const take = (out) => sent.push(...out);
  take(s.handle({ type: "start" }));
  take(s.handle({ key: "0", type: "player_spawned" }));
  const advance = (seconds) => { for (let i = 0; i < seconds * s.tickHz; i++) take(s.handle({ now: s.ticks + 1, type: "tick" })); };
  const row = (name) => {
    for (const b of bundles.bundles) for (const r of b.rows) if (r.name === `phase_touchdown_disable_core.${name}` || r.name === name) return { bundle: b.bundle, ...r };
    assert.fail(`row ${name}`);
  };
  const reach = (name) => take(s.handle({ type: "trigger", bundle: row(name).bundle, type_index: row(name).typeIndex, players: 1 }));
  // what the host reports of the node's ghost link: its state now, for the scan the script last asked for
  const asked = (node) => sent.filter((m) => m.type === "rows").flatMap((m) => m.changes)
    .filter((c) => c.kind === "ghostLink" && c.item.bundle === row(`${node}_node_ghost_link`).bundle && c.item.typeIndex === row(`${node}_node_ghost_link`).typeIndex).at(-1)?.state;
  const scan = (node, done) => take(s.handle({ type: "ghost_scan", bundle: row(`${node}_node_ghost_link`).bundle, type_index: row(`${node}_node_ghost_link`).typeIndex, done, epoch: asked(node).epoch }));
  const gone = (node) => sent.filter((m) => m.type === "rows").flatMap((m) => m.changes)
    .filter((c) => c.item.bundle === row(`${node}_shell`).bundle && c.item.typeIndex === row(`${node}_shell`).typeIndex).at(-1)?.state.present === false;
  // the row the objective's waypoint hangs on now
  const marked = () => {
    const ref = sent.filter((m) => m.type === "rows").flatMap((m) => m.changes)
      .filter((c) => c.kind === "playerObjective" && c.item.bundle === row("disable_shroud._player_objective").bundle && c.item.typeIndex === row("disable_shroud._player_objective").typeIndex).at(-1)?.state.navPoints?.[0]?.ref;
    return ["passage", "wall", "breech"].find((n) => ref && row(`${n}_node_navpoint`).typeIndex === ref.typeIndex && row(`${n}_node_navpoint`).bundle === ref.bundle);
  };
  // the sections of the mission's score so far
  const music = () => sent.filter((m) => m.type === "rows").flatMap((m) => m.changes).filter((c) => c.kind === "music").map((c) => c.state.sections);
  const nextPhase = () => sent.some((m) => m.type === "phase" && m.name === "phase_touchdown_goto_breech");
  advance(2);
  reach("view_trigger");
  advance(15); // the objective changes first
  return { advance, asked, gone, marked, music, nextPhase, reach, scan };
}

it("takes the Dreadnaught's nodes in any order, each once a Ghost has scanned it", { skip }, async () => {
  const { advance, asked, gone, nextPhase, reach, scan } = await core();
  for (const node of ["breech", "wall", "passage"]) assert.equal(asked(node)?.enabled, true, `${node} can be scanned`);
  for (const [node, seconds] of [["breech", 50], ["wall", 15], ["passage", 20]]) {
    reach(`${node}_node_capture_trigger`);
    scan(node, false); // begun, not full
    advance(60);
    assert.ok(!gone(node) && !nextPhase(), `${node} still stands: being there is not a scan`);
    scan(node, true);
    advance(seconds);
    assert.ok(gone(node), `${node}'s shell goes`);
    assert.equal(asked(node).enabled, false, `${node} is not scanned twice`);
  }
  advance(20);
  assert.ok(nextPhase(), "the breech is next");
});

for (const order of [["breech", "wall", "passage"], ["passage", "breech", "wall"], ["wall", "passage", "breech"]]) {
  it(`the score follows the conduits as they go, whichever is first (${order.join(", ")})`, { skip }, async () => {
    const { advance, music, scan } = await core();
    assert.deepEqual(music(), [0b1]);
    scan(order[0], true);
    advance(50);
    assert.deepEqual(music(), [0b1, 0b11], "first_conduit_destroyed");
    scan(order[1], true);
    advance(50);
    assert.deepEqual(music(), [0b1, 0b11, 0b111], "second_conduit_destroyed");
    scan(order[2], true);
    advance(8);
    assert.deepEqual(music(), [0b1, 0b11, 0b111, 0b1111], "third_conduit_scanned, while its shell still stands");
    advance(60);
    assert.deepEqual(music().slice(4), [0b11111, 0b1111111], "third_conduit_destroyed, then the way to the breach");
  });
}

it("counts a scan where the capture trigger never fired, and goes on by itself where no scan is ever reported", { skip }, async () => {
  const { advance, gone, nextPhase, reach, scan } = await core();
  scan("wall", true);
  advance(15);
  assert.ok(gone("wall"), "scanned from outside the capture volume");
  reach("passage_node_capture_trigger");
  reach("breech_node_capture_trigger");
  advance(290);
  assert.ok(!gone("passage") && !gone("breech"), "the limit of ours is not up");
  advance(80);
  assert.ok(gone("passage") && gone("breech") && nextPhase(), "a scan never reported does not stop the mission");
});

it("shows the way to a node that still stands, one after the other", { skip }, async () => {
  const { advance, marked, scan } = await core();
  assert.equal(marked(), "passage");
  scan("wall", true);
  advance(20);
  assert.equal(marked(), "passage", "the one it shows still stands");
  scan("passage", true);
  advance(25);
  assert.equal(marked(), "breech", "past the wall's, which is gone");
  scan("breech", true);
  advance(55);
  assert.equal(marked(), undefined);
});
