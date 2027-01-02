// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
// Bad Blood (mission_word), offline: the two places where a player of Our servers stood with nothing left to shoot (2 January 2027).

import assert from "node:assert/strict";
import { dirname, join, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";
import { ALONG, alongTheWay } from "../tools/strike-gen/arrival.mjs";
import { readFileSync } from "node:fs";

const SCRIPTS = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578");
const WORLD = "mission_word";
const [PHASES, KEY, DOCK] = [0x306305f0, 0xd1b72768, 0xead3eaca];
const content = bundlesPathFor(WORLD, process.env);
const skip = !findBullshcript() ? "no built BullShcript checkout" : !content ? "no content export (set D1_BUNDLES_DIR)" : false;
if (skip) console.log(`# Bad Blood's stalls skipped: ${skip}`);

async function play(phaseIndex) {
  const bs = await loadBullshcript();
  const bundles = readBundlesFile(content);
  const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, join(SCRIPTS, WORLD)), bundles);
  const session = await ActivitySession.create({ activity: WORLD, bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex, scripts });
  const rows = (id) => bundles.bundles.find((b) => b.bundle >>> 0 === id).rows;
  const come = new Set();
  const take = (out) => {
    for (const c of out.flatMap((m) => (m.type === "rows" ? m.changes : []))) {
      const row = c.kind === "squad" && c.state.bodies > 0 && rows(c.item.bundle >>> 0)?.find((r) => r.typeIndex === c.item.typeIndex);
      if (row) come.add(row.name);
    }
  };
  const send = (event) => take(session.handle(event));
  const wait = (seconds) => { for (let i = 0; i < seconds * session.tickHz; i++) send({ now: session.ticks + 1, type: "tick" }); };
  const cross = (id, name) => { send({ type: "trigger", bundle: id, type_index: rows(id).find((r) => r.name === name).typeIndex }); wait(5); };
  const count = (name, n) => send({ bundle: KEY, count: n, type: "squad_alive", type_index: rows(KEY).find((r) => r.name === name).typeIndex });
  send({ type: "start" });
  send({ key: "0", type: "player_spawned" });
  wait(5);
  return { come, count, cross, wait };
}

describe("Bad Blood goes on (replay, assist off)", { skip }, () => {
  it("the yard: the Fallen come once its first enemies are dead, also if nobody climbs the dock", async () => {
    const g = await play(1);
    g.cross(PHASES, "phase_tanker_key.pt_tanker_skrimish");
    for (const [name, n] of [["sq_tanker_sniper", 5], ["sq_tanker_hive", 3]]) {
      const all = Array.from({ length: n }, (_, i) => `${name}[${i}]`);
      assert.ok(all.every((s) => g.come.has(s)), `${name} came`);
      assert.ok(![...g.come].some((s) => s.startsWith("sq_underdock")), "not before");
      all.forEach((s) => g.count(s, 2));
      g.wait(3);
      all.forEach((s) => g.count(s, 0));
      g.wait(10);
    }
    assert.ok(g.come.has("sq_underdock_fallen[0]"));
  });

  it("the dock: its Fallen also come for a party that climbed in past the first spot", async () => {
    const g = await play(2);
    g.cross(PHASES, "phase_tanker_lock.pt_goto_dock");
    assert.ok(!g.come.has("sq_dock_fallen[0]"));
    g.cross(DOCK, "pt_back_dock");
    assert.ok(g.come.has("sq_dock_fallen[0]"));
  });
});

it("every scene along one way takes the later spots for the earlier (running the pass again changes nothing)", () => {
  for (const [world, enc, scene] of ALONG) {
    const text = readFileSync(join(SCRIPTS, world, "es", world, world, `${enc}.es`), "utf8");
    const body = new RegExp(`(?<=^script ${scene}\\(\\):\\n)(?: .*\\n|\\n)+`, "m").exec(text)?.[0];
    assert.match(body ?? "", /is_triggered\(\) or /, `${world} ${scene}`);
    assert.equal(alongTheWay(body), body);
  }
});
