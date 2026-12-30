// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// The Black Garden's two glyphs (sp_placement_glyphs), replayed on the content export (D1_BUNDLES_DIR; skips without it) from the
// lower garden's phase: both can be scanned in either order, each scan moves its own side, and neither a glyph nobody scans nor a
// wipe stops the mission. The lab assist answers the triggers and the squads, never a scan.
// Offline: nothing here says a prompt shows in game.
import assert from "node:assert/strict";
import { dirname, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";

const W = "act_mars_m07_lowergarden";
const SCRIPTS = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578", W);
const PHASE = 4; // phase_lowergarden
const WEST = 0;
const EAST = 1;
const file = bundlesPathFor(W);

async function start() {
  const bs = await loadBullshcript();
  const bundles = readBundlesFile(file);
  const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, SCRIPTS), bundles);
  const s = await ActivitySession.create({
    activity: W, bs, bundles, scripts, phaseIndex: PHASE, emit: () => undefined, incidents: IncidentTable.load(),
    assist: { kinds: new Set(["squad", "trigger", "cinematic", "ready"]), seconds: 5 },
  });
  const rows = bundles.bundles.flatMap((b) => b.rows.map((r) => ({ ...r, bundle: b.bundle >>> 0 })));
  const row = (name) => rows.find((r) => r.name === name) ?? assert.fail(`row ${name}`);
  const idents = [WEST, EAST].map((i) => row(`sp_placement_glyphs._objects[${i}]`).importIdent >>> 0);
  let sent = []; // { t, m }
  const take = (out) => sent.push(...out.map((m) => ({ t: s.runtime.now, m })));
  take(s.handle({ type: "start" }));
  take(s.handle({ key: "0", type: "player_spawned" }));
  let tick = 0;
  const advance = (seconds) => { for (let i = 0; i < seconds * s.tickHz; i++) take(s.handle({ now: ++tick, type: "tick" })); };
  // the first time something holds, looked for every second; undefined if it does not within `seconds`
  const until = (test, seconds) => {
    for (let i = 0; i <= seconds; i++) {
      const found = test();
      if (found !== undefined && found !== false) return found;
      advance(1);
    }
    return undefined;
  };
  const changes = (name) => {
    const { bundle, typeId, typeIndex } = row(name);
    return sent.flatMap(({ t, m }) => (m.type === "rows" ? m.changes.map((c) => ({ ...c, t })) : []))
      .filter((c) => c.item.bundle >>> 0 === bundle && c.item.typeId === typeId && c.item.typeIndex === typeIndex);
  };
  const position = (name) => changes(name).map((c) => (c.kind === "device" ? c.state.position : c.state.device?.position)).findLast((p) => p !== undefined);
  return {
    advance,
    control: (side) => position(`o_device_control_${side === WEST ? "west" : "east"}`),
    // when the glyph objective was done
    done: () => sent.find(({ m }) => m.type === "log" && /sp_objective_glyphs\._player_objective t32#\d+ player objective complete/.test(m.text))?.t,
    // when both can be scanned: the activity flag of each, which has its object's identifier, is up
    offered: () => {
      const up = new Map();
      for (const { t, m } of sent) if (m.type === "activity_flag" && idents.includes(m.hash)) (m.active ? up.set(m.hash, t) : up.delete(m.hash));
      return up.size === 2 ? Math.max(...up.values()) : undefined;
    },
    glyph: (side) => position(`sp_placement_glyphs._objects[${side}]`),
    scan: (side) => take(s.handle({ names: [row(`sp_placement_glyphs._objects[${side}]`).importIdent], type: "interaction" })),
    until,
    wipe: () => {
      take(s.handle({ type: "hard_wipe" }));
      sent = [];
    },
  };
}

describe("The Black Garden's two glyphs", { skip: !file && `D1_BUNDLES_DIR is not set to the content export folder holding ${W}.json` }, () => {
  for (const [first, second, order] of [[WEST, EAST, "west first"], [EAST, WEST, "east first"]]) {
    it(`${order}: each scan moves its own side, and the second ends the objective`, async () => {
      const t = await start();
      assert.ok(t.until(t.offered, 120) !== undefined, "both are offered");
      t.scan(first);
      t.advance(15);
      assert.deepEqual([t.control(first), t.glyph(first)], [1, 1], "the scanned side moves");
      assert.equal(t.control(second), 0, "the other does not");
      assert.equal(t.done(), undefined, "one scan is not enough");
      t.scan(second);
      t.advance(15);
      assert.deepEqual([t.control(second), t.glyph(second)], [1, 1]);
      assert.ok(t.until(t.done, 120) !== undefined, "done without the time limit");
    });
  }

  for (const scanned of [[], [EAST]]) {
    it(`goes on by itself with ${scanned.length} of 2 scanned, its devices moved all the same`, async () => {
      const t = await start();
      const offered = t.until(t.offered, 120);
      assert.ok(offered !== undefined, "both are offered");
      for (const side of scanned) t.scan(side);
      const done = t.until(t.done, 600);
      assert.ok(done !== undefined, "the objective ends");
      assert.ok(done - offered >= 180, `not before the limit (${done - offered} s)`);
      t.advance(15);
      for (const side of [WEST, EAST]) assert.equal(t.control(side), 1, "the way on opens");
    });
  }

  it("offers both again after a wipe with one scanned", async () => {
    const t = await start();
    assert.ok(t.until(t.offered, 120) !== undefined, "both are offered");
    t.scan(WEST);
    t.advance(15);
    assert.equal(t.control(WEST), 1);
    t.wipe();
    assert.ok(t.until(t.offered, 120) !== undefined, "both are offered again");
    t.advance(15);
    assert.deepEqual([t.control(WEST), t.control(EAST)], [0, 0], "the scan before the wipe does not count");
    for (const side of [WEST, EAST]) t.scan(side);
    assert.ok(t.until(t.done, 150) !== undefined, "and the objective can be done");
  });
});
